-- Strict one-time Commit2Query (SQL) access, enforced by the database.
--
-- Row lifecycle in public.challenge_submissions, one row per (user_id, challenge_id):
--   * start_challenge_session() creates the row when the student opens the SQL
--     workspace and stores started_at. The SQL timer is computed from that
--     server-side value, so reloads, logout/login, cleared storage, or another
--     device cannot restart it.
--   * submit_challenge_solution() records the single final submission (correct or
--     not) by setting submitted_at. Any further submit returns already_submitted.
--   * reset_challenge_submission() (admin only) sets is_active = false. The next
--     start_challenge_session() call gives the student a fresh one-time attempt.
--     XP already awarded for the challenge is never awarded twice.
--
-- Students can only SELECT their own rows. All writes go through the
-- SECURITY DEFINER functions below.

-- 1. Columns -----------------------------------------------------------------
ALTER TABLE public.challenge_submissions
    ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.challenge_submissions
    ADD COLUMN IF NOT EXISTS points_awarded integer NOT NULL DEFAULT 0;
ALTER TABLE public.challenge_submissions
    ADD COLUMN IF NOT EXISTS started_at timestamptz;
ALTER TABLE public.challenge_submissions
    ADD COLUMN IF NOT EXISTS is_correct boolean;
ALTER TABLE public.challenge_submissions
    ADD COLUMN IF NOT EXISTS submitted_query text;

-- submitted_at is added once. Rows that existed before this migration were all
-- correct, already-awarded submissions, so they are backfilled as submitted.
DO $block$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'challenge_submissions'
          AND column_name = 'submitted_at'
    ) THEN
        ALTER TABLE public.challenge_submissions ADD COLUMN submitted_at timestamptz;

        UPDATE public.challenge_submissions AS submission
        SET submitted_at   = pg_catalog.now(),
            started_at     = COALESCE(submission.started_at, pg_catalog.now()),
            is_correct     = true,
            points_awarded = CASE
                WHEN submission.points_awarded > 0 THEN submission.points_awarded
                ELSE COALESCE(
                    (SELECT challenge.points FROM public.challenges AS challenge
                     WHERE challenge.id = submission.challenge_id),
                    100
                )
            END;
    END IF;
END;
$block$;

-- 2. One row per student and challenge -----------------------------------------
DO $block$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_index AS idx
        WHERE idx.indrelid = 'public.challenge_submissions'::regclass
          AND idx.indisunique
          AND idx.indpred IS NULL
          AND idx.indnkeyatts = 2
          AND (
              SELECT pg_catalog.array_agg(att.attname::text ORDER BY att.attname::text)
              FROM pg_catalog.pg_attribute AS att
              WHERE att.attrelid = idx.indrelid
                AND att.attnum = ANY (idx.indkey)
          ) = ARRAY['challenge_id', 'user_id']
    ) THEN
        IF EXISTS (
            SELECT 1
            FROM public.challenge_submissions
            GROUP BY user_id, challenge_id
            HAVING COUNT(*) > 1
        ) THEN
            RAISE EXCEPTION USING
                ERRCODE = '23505',
                MESSAGE = 'challenge_submissions has duplicate (user_id, challenge_id) rows',
                HINT = 'List them with: SELECT user_id, challenge_id, COUNT(*) FROM public.challenge_submissions GROUP BY 1, 2 HAVING COUNT(*) > 1; then remove the extra rows and rerun.';
        END IF;

        ALTER TABLE public.challenge_submissions
            ADD CONSTRAINT challenge_submissions_user_challenge_key UNIQUE (user_id, challenge_id);
    END IF;
END;
$block$;

-- 3. Row Level Security: students read only their own rows; no direct writes ----
ALTER TABLE public.challenge_submissions ENABLE ROW LEVEL SECURITY;

DO $block$
DECLARE
    v_policy record;
BEGIN
    FOR v_policy IN
        SELECT policyname
        FROM pg_catalog.pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'challenge_submissions'
    LOOP
        EXECUTE pg_catalog.format(
            'DROP POLICY %I ON public.challenge_submissions',
            v_policy.policyname
        );
    END LOOP;
END;
$block$;

CREATE POLICY challenge_submissions_select_own_or_admin
    ON public.challenge_submissions
    FOR SELECT
    TO authenticated
    USING (
        user_id = (SELECT auth.uid())
        OR EXISTS (
            SELECT 1
            FROM public.profiles AS caller
            WHERE caller.id = (SELECT auth.uid())
              AND caller.role = 'admin'
        )
    );

-- Admins may delete rows (used when an admin deletes a student account).
CREATE POLICY challenge_submissions_admin_delete
    ON public.challenge_submissions
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1
            FROM public.profiles AS caller
            WHERE caller.id = (SELECT auth.uid())
              AND caller.role = 'admin'
        )
    );

-- 4. Start (or resume) the one-time SQL session --------------------------------
CREATE OR REPLACE FUNCTION public.start_challenge_session(p_challenge_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id       uuid := auth.uid();
    v_timer_seconds integer;
    v_submission    public.challenge_submissions%ROWTYPE;
    v_remaining     integer;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Authentication is required to open the SQL workspace';
    END IF;

    IF p_challenge_id IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'p_challenge_id is required';
    END IF;

    SELECT COALESCE(NULLIF(challenge.sql_timer_seconds, 0), 300)
    INTO v_timer_seconds
    FROM public.challenges AS challenge
    WHERE challenge.id = p_challenge_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '23503',
            MESSAGE = 'The selected challenge does not exist';
    END IF;

    INSERT INTO public.challenge_submissions (user_id, challenge_id, is_active, started_at, points_awarded)
    VALUES (v_user_id, p_challenge_id, true, pg_catalog.now(), 0)
    ON CONFLICT (user_id, challenge_id) DO NOTHING;

    SELECT submission.*
    INTO v_submission
    FROM public.challenge_submissions AS submission
    WHERE submission.user_id = v_user_id
      AND submission.challenge_id = p_challenge_id
    FOR UPDATE;

    IF NOT v_submission.is_active THEN
        -- An admin reset this attempt: open a fresh one-time session.
        UPDATE public.challenge_submissions AS submission
        SET is_active       = true,
            started_at      = pg_catalog.now(),
            submitted_at    = NULL,
            is_correct      = NULL,
            submitted_query = NULL
        WHERE submission.id = v_submission.id
        RETURNING * INTO v_submission;
    ELSIF v_submission.started_at IS NULL THEN
        UPDATE public.challenge_submissions AS submission
        SET started_at = pg_catalog.now()
        WHERE submission.id = v_submission.id
        RETURNING * INTO v_submission;
    END IF;

    v_remaining := GREATEST(
        0,
        CEIL(EXTRACT(EPOCH FROM (
            v_submission.started_at
            + pg_catalog.make_interval(secs => v_timer_seconds)
            - pg_catalog.now()
        )))::integer
    );

    RETURN pg_catalog.jsonb_build_object(
        'submission',        pg_catalog.to_jsonb(v_submission),
        'submitted',         v_submission.submitted_at IS NOT NULL,
        'remaining_seconds', v_remaining,
        'timer_seconds',     v_timer_seconds
    );
END;
$function$;

ALTER FUNCTION public.start_challenge_session(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.start_challenge_session(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.start_challenge_session(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.start_challenge_session(uuid) TO authenticated;

-- 5. Record the single final submission (pass or fail) -------------------------
-- The SQL is graded in the browser (WASM SQLite), so p_is_correct comes from the
-- client. The database still enforces one submission, the time limit, and
-- one-time XP.
DROP FUNCTION IF EXISTS public.submit_challenge_solution(uuid);

CREATE OR REPLACE FUNCTION public.submit_challenge_solution(
    p_challenge_id uuid,
    p_is_correct boolean,
    p_query text
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id          uuid := auth.uid();
    v_challenge_points integer;
    v_challenge_day    integer;
    v_timer_seconds    integer;
    v_submission       public.challenge_submissions%ROWTYPE;
    v_on_time          boolean;
    v_award            integer := 0;
    v_updated_profiles bigint := 0;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Authentication is required to submit a challenge solution';
    END IF;

    IF p_challenge_id IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'p_challenge_id is required';
    END IF;

    SELECT COALESCE(challenge.points, 100),
           challenge.day_number,
           COALESCE(NULLIF(challenge.sql_timer_seconds, 0), 300)
    INTO v_challenge_points, v_challenge_day, v_timer_seconds
    FROM public.challenges AS challenge
    WHERE challenge.id = p_challenge_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '23503',
            MESSAGE = 'The selected challenge does not exist';
    END IF;

    INSERT INTO public.challenge_submissions (user_id, challenge_id, is_active, started_at, points_awarded)
    VALUES (v_user_id, p_challenge_id, true, pg_catalog.now(), 0)
    ON CONFLICT (user_id, challenge_id) DO NOTHING;

    SELECT submission.*
    INTO v_submission
    FROM public.challenge_submissions AS submission
    WHERE submission.user_id = v_user_id
      AND submission.challenge_id = p_challenge_id
    FOR UPDATE;

    IF NOT v_submission.is_active THEN
        -- Submitted after an admin reset without reopening the workspace.
        UPDATE public.challenge_submissions AS submission
        SET is_active = true,
            started_at = pg_catalog.now(),
            submitted_at = NULL,
            is_correct = NULL,
            submitted_query = NULL
        WHERE submission.id = v_submission.id
        RETURNING * INTO v_submission;
    END IF;

    IF v_submission.submitted_at IS NOT NULL THEN
        RETURN pg_catalog.jsonb_build_object(
            'submission',        pg_catalog.to_jsonb(v_submission),
            'already_submitted', true,
            'points_awarded',    0
        );
    END IF;

    -- 30 seconds of grace covers network latency on an auto-submit at time-up.
    v_on_time := pg_catalog.now() <= COALESCE(v_submission.started_at, pg_catalog.now())
        + pg_catalog.make_interval(secs => v_timer_seconds + 30);

    IF COALESCE(p_is_correct, false) AND v_on_time AND v_submission.points_awarded = 0 THEN
        v_award := v_challenge_points;
    END IF;

    UPDATE public.challenge_submissions AS submission
    SET submitted_at    = pg_catalog.now(),
        is_correct      = COALESCE(p_is_correct, false) AND v_on_time,
        submitted_query = pg_catalog.left(COALESCE(p_query, ''), 20000),
        points_awarded  = submission.points_awarded + v_award
    WHERE submission.id = v_submission.id
    RETURNING * INTO v_submission;

    IF v_award > 0 THEN
        UPDATE public.profiles AS profile
        SET total_points = COALESCE(profile.total_points, 0) + v_award,
            streak_count = GREATEST(COALESCE(profile.streak_count, 0), v_challenge_day)
        WHERE profile.id = v_user_id;
        GET DIAGNOSTICS v_updated_profiles = ROW_COUNT;

        IF v_updated_profiles <> 1 THEN
            RAISE EXCEPTION 'Student profile % was not found', v_user_id
                USING ERRCODE = 'P0002';
        END IF;
    END IF;

    RETURN pg_catalog.jsonb_build_object(
        'submission',        pg_catalog.to_jsonb(v_submission),
        'already_submitted', false,
        'points_awarded',    v_award
    );
END;
$function$;

ALTER FUNCTION public.submit_challenge_solution(uuid, boolean, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.submit_challenge_solution(uuid, boolean, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_challenge_solution(uuid, boolean, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_challenge_solution(uuid, boolean, text) TO authenticated;

-- 6. Admin reset: reopen one student's one-time attempt -------------------------
CREATE OR REPLACE FUNCTION public.reset_challenge_submission(
    p_student_id uuid,
    p_challenge_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_reset_submissions bigint := 0;
BEGIN
    IF auth.uid() IS NULL OR NOT EXISTS (
        SELECT 1
        FROM public.profiles AS caller
        WHERE caller.id = auth.uid()
          AND caller.role = 'admin'
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Only an authenticated admin may reset challenge submissions';
    END IF;

    IF p_student_id IS NULL OR p_challenge_id IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'p_student_id and p_challenge_id are required';
    END IF;

    UPDATE public.challenge_submissions AS submission
    SET is_active = false
    WHERE submission.user_id = p_student_id
      AND submission.challenge_id = p_challenge_id
      AND submission.is_active;

    GET DIAGNOSTICS v_reset_submissions = ROW_COUNT;

    RETURN pg_catalog.jsonb_build_object('reset_submissions', v_reset_submissions);
END;
$function$;

ALTER FUNCTION public.reset_challenge_submission(uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.reset_challenge_submission(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reset_challenge_submission(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.reset_challenge_submission(uuid, uuid) TO authenticated;

-- 7. Realtime: let open student pages see admin resets immediately ---------------
DO $block$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_catalog.pg_publication
        WHERE pubname = 'supabase_realtime' AND NOT puballtables
    ) AND NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'challenge_submissions'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.challenge_submissions;
    END IF;
END;
$block$;

NOTIFY pgrst, 'reload schema';
