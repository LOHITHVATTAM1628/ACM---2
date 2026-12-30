-- Keep all admin reset operations atomic and publish their affected tables so
-- signed-in student clients can refresh attempt locks and profile totals.

-- Preserve a Commit2Query award while allowing an administrator to unlock a
-- retry. Retrying reactivates the row but does not award the same XP twice.
ALTER TABLE public.challenge_submissions
    ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE public.challenge_submissions
    ADD COLUMN IF NOT EXISTS points_awarded integer NOT NULL DEFAULT 0;

UPDATE public.challenge_submissions AS submission
SET points_awarded = COALESCE(challenge.points, 100)
FROM public.challenges AS challenge
WHERE challenge.id = submission.challenge_id
  AND submission.points_awarded = 0;

-- Record a quiz attempt and award its XP in the same transaction. This makes
-- quiz_attempts an authoritative ledger that reset_quiz_for_day can reverse.
CREATE OR REPLACE FUNCTION public.submit_quiz_attempt(
    p_challenge_id uuid,
    p_answers jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id          uuid := auth.uid();
    v_attempt          public.quiz_attempts%ROWTYPE;
    v_total_questions  integer := 0;
    v_score            integer := 0;
    v_points_earned    integer := 0;
    v_updated_profiles bigint := 0;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Authentication is required to submit a quiz attempt';
    END IF;

    IF p_challenge_id IS NULL
       OR p_answers IS NULL
       OR pg_catalog.jsonb_typeof(p_answers) <> 'object' THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'p_challenge_id and an answers object are required';
    END IF;

    -- Use the same lock order as reset_quiz_for_day so submit and reset cannot
    -- interleave an attempt insert with its corresponding profile XP update.
    LOCK TABLE public.challenges IN SHARE MODE;
    LOCK TABLE public.quiz_attempts IN SHARE ROW EXCLUSIVE MODE;

    IF NOT EXISTS (
        SELECT 1
        FROM public.challenges AS challenge
        WHERE challenge.id = p_challenge_id
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = '23503',
            MESSAGE = 'The selected challenge does not exist';
    END IF;

    SELECT attempt.*
    INTO v_attempt
    FROM public.quiz_attempts AS attempt
    WHERE attempt.user_id = v_user_id
      AND attempt.challenge_id = p_challenge_id
    LIMIT 1;

    IF FOUND THEN
        RETURN pg_catalog.jsonb_build_object(
            'attempt', pg_catalog.to_jsonb(v_attempt),
            'already_submitted', true,
            'points_awarded', 0
        );
    END IF;

    -- Grade against the database question set. The client cannot choose its
    -- score, question count, or XP award.
    SELECT
        COUNT(*)::integer,
        COUNT(*) FILTER (
            WHERE pg_catalog.jsonb_typeof(p_answers -> question.id::text) = 'number'
              AND (p_answers ->> question.id::text)::integer = question.correct_answer
        )::integer
    INTO v_total_questions, v_score
    FROM public.quiz_questions AS question
    WHERE question.challenge_id = p_challenge_id;

    IF v_total_questions < 1 THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'The selected challenge has no quiz questions';
    END IF;

    v_points_earned := v_score * 20;

    INSERT INTO public.quiz_attempts (
        user_id,
        challenge_id,
        score,
        score_xp,
        points_earned,
        total_questions
    )
    VALUES (
        v_user_id,
        p_challenge_id,
        v_score,
        v_points_earned,
        v_points_earned,
        v_total_questions
    )
    RETURNING * INTO v_attempt;

    UPDATE public.profiles AS profile
    SET total_points = COALESCE(profile.total_points, 0) + v_points_earned
    WHERE profile.id = v_user_id;
    GET DIAGNOSTICS v_updated_profiles = ROW_COUNT;

    IF v_updated_profiles <> 1 THEN
        RAISE EXCEPTION 'Student profile % was not found', v_user_id
            USING ERRCODE = 'P0002';
    END IF;

    RETURN pg_catalog.jsonb_build_object(
        'attempt', pg_catalog.to_jsonb(v_attempt),
        'already_submitted', false,
        'points_awarded', v_points_earned
    );
END;
$function$;

ALTER FUNCTION public.submit_quiz_attempt(uuid, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.submit_quiz_attempt(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_quiz_attempt(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, jsonb) TO authenticated;

-- Confirm a Commit2Query submission and award its challenge XP atomically.
-- A row unlocked by an admin is reactivated without granting duplicate XP.
CREATE OR REPLACE FUNCTION public.submit_challenge_solution(p_challenge_id uuid)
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
    v_submission       public.challenge_submissions%ROWTYPE;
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

    LOCK TABLE public.challenges IN SHARE MODE;
    LOCK TABLE public.challenge_submissions IN SHARE ROW EXCLUSIVE MODE;

    SELECT COALESCE(challenge.points, 100), challenge.day_number
    INTO v_challenge_points, v_challenge_day
    FROM public.challenges AS challenge
    WHERE challenge.id = p_challenge_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '23503',
            MESSAGE = 'The selected challenge does not exist';
    END IF;

    SELECT submission.*
    INTO v_submission
    FROM public.challenge_submissions AS submission
    WHERE submission.user_id = v_user_id
      AND submission.challenge_id = p_challenge_id
    LIMIT 1;

    IF FOUND THEN
        IF v_submission.is_active THEN
            RETURN pg_catalog.jsonb_build_object(
                'submission', pg_catalog.to_jsonb(v_submission),
                'already_submitted', true,
                'points_awarded', 0
            );
        END IF;

        UPDATE public.challenge_submissions AS submission
        SET is_active = true
        WHERE submission.id = v_submission.id
        RETURNING * INTO v_submission;

        RETURN pg_catalog.jsonb_build_object(
            'submission', pg_catalog.to_jsonb(v_submission),
            'already_submitted', false,
            'points_awarded', 0
        );
    END IF;

    INSERT INTO public.challenge_submissions (
        user_id,
        challenge_id,
        is_active,
        points_awarded
    )
    VALUES (
        v_user_id,
        p_challenge_id,
        true,
        v_challenge_points
    )
    RETURNING * INTO v_submission;

    UPDATE public.profiles AS profile
    SET total_points = COALESCE(profile.total_points, 0) + v_challenge_points,
        streak_count = GREATEST(COALESCE(profile.streak_count, 0), v_challenge_day)
    WHERE profile.id = v_user_id;
    GET DIAGNOSTICS v_updated_profiles = ROW_COUNT;

    IF v_updated_profiles <> 1 THEN
        RAISE EXCEPTION 'Student profile % was not found', v_user_id
            USING ERRCODE = 'P0002';
    END IF;

    RETURN pg_catalog.jsonb_build_object(
        'submission', pg_catalog.to_jsonb(v_submission),
        'already_submitted', false,
        'points_awarded', v_challenge_points
    );
END;
$function$;

ALTER FUNCTION public.submit_challenge_solution(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.submit_challenge_solution(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_challenge_solution(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_challenge_solution(uuid) TO authenticated;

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

    RETURN pg_catalog.jsonb_build_object(
        'reset_submissions', v_reset_submissions
    );
END;
$function$;

ALTER FUNCTION public.reset_challenge_submission(uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.reset_challenge_submission(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reset_challenge_submission(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.reset_challenge_submission(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.reset_student_progress(p_student_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_deleted_attempts     bigint := 0;
    v_deleted_submissions  bigint := 0;
    v_updated_profiles     bigint := 0;
BEGIN
    IF auth.uid() IS NULL OR NOT EXISTS (
        SELECT 1
        FROM public.profiles AS caller
        WHERE caller.id = auth.uid()
          AND caller.role = 'admin'
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Only an authenticated admin may reset student progress';
    END IF;

    IF p_student_id IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'p_student_id is required';
    END IF;

    -- Serialize this reset with attempt/submission writes for the target tables.
    LOCK TABLE public.quiz_attempts IN SHARE ROW EXCLUSIVE MODE;
    LOCK TABLE public.challenge_submissions IN SHARE ROW EXCLUSIVE MODE;

    DELETE FROM public.quiz_attempts AS attempt
    WHERE attempt.user_id = p_student_id;
    GET DIAGNOSTICS v_deleted_attempts = ROW_COUNT;

    DELETE FROM public.challenge_submissions AS submission
    WHERE submission.user_id = p_student_id;
    GET DIAGNOSTICS v_deleted_submissions = ROW_COUNT;

    -- Updating the profile last emits a Realtime UPDATE after all attempt rows
    -- have been removed. No identity, role, or other profile field is changed.
    UPDATE public.profiles AS profile
    SET total_points = 0,
        streak_count = 0
    WHERE profile.id = p_student_id;
    GET DIAGNOSTICS v_updated_profiles = ROW_COUNT;

    IF v_updated_profiles <> 1 THEN
        RAISE EXCEPTION 'Student profile % was not found', p_student_id
            USING ERRCODE = 'P0002';
    END IF;

    RETURN pg_catalog.jsonb_build_object(
        'deleted_attempts', v_deleted_attempts,
        'deleted_submissions', v_deleted_submissions,
        'updated_profiles', v_updated_profiles
    );
END;
$function$;

ALTER FUNCTION public.reset_student_progress(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.reset_student_progress(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reset_student_progress(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.reset_student_progress(uuid) TO authenticated;

-- Supabase Postgres Changes only emits events for tables in its publication.
-- Add the reset-related tables idempotently when the standard publication exists.
DO $block$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_publication
        WHERE pubname = 'supabase_realtime'
          AND NOT puballtables
    ) THEN
        IF NOT EXISTS (
            SELECT 1
            FROM pg_catalog.pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = 'profiles'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM pg_catalog.pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = 'quiz_attempts'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.quiz_attempts;
        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM pg_catalog.pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = 'challenge_submissions'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.challenge_submissions;
        END IF;
    END IF;
END;
$block$;

NOTIFY pgrst, 'reload schema';
