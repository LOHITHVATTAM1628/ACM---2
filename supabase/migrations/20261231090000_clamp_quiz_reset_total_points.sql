-- Quiz-day reset never aborts on low balances: total_points is clamped at 0
-- (GREATEST(0, COALESCE(total_points, 0) - day_quiz_xp)) instead of raising 23514.
-- Only the selected day's quiz_attempts are deleted; other days and challenge points are untouched.
-- Reset only quiz attempts and quiz XP for one contest day.
-- The function is SECURITY DEFINER so an authorized admin can perform the
-- cross-user delete/update even when quiz_attempts and profiles use RLS.

CREATE OR REPLACE FUNCTION public.reset_quiz_for_day(p_day integer)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_caller_id          uuid := auth.uid();
    v_user_id            uuid;
    v_day_points         bigint;
    v_current_points     bigint;
    v_actual_deduction   bigint;
    v_deleted_attempts   bigint := 0;
    v_affected_students  bigint := 0;
    v_deducted_points    bigint := 0;
BEGIN
    IF v_caller_id IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Authentication is required to reset quiz attempts';
    END IF;

    IF p_day IS NULL OR p_day < 1 THEN
        RAISE EXCEPTION USING
            ERRCODE = '22023',
            MESSAGE = 'p_day must be a positive integer';
    END IF;

    -- Authorize inside the elevated function before taking reset locks.
    PERFORM 1
    FROM public.profiles AS caller
    WHERE caller.id = v_caller_id
      AND caller.role = 'admin';

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Only an authenticated admin may reset quiz attempts';
    END IF;

    -- Keep the day-to-challenge mapping and selected attempt set stable until
    -- the points have been deducted and those exact rows have been deleted.
    -- Ordinary reads remain available while this short transaction runs.
    LOCK TABLE public.challenges IN SHARE MODE;
    LOCK TABLE public.quiz_attempts IN SHARE ROW EXCLUSIVE MODE;

    IF NOT EXISTS (
        SELECT 1
        FROM public.challenges AS challenge
        WHERE challenge.day_number = p_day
    ) THEN
        RAISE EXCEPTION 'No challenge exists for Day %', p_day
            USING ERRCODE = '22023';
    END IF;

    -- Calculate points from attempts belonging only to challenges for p_day.
    -- score_xp and points_earned store the same award in the current client, so
    -- choose the first populated value rather than adding both columns.
    FOR v_user_id, v_day_points IN
        SELECT
            attempt.user_id,
            SUM(
                GREATEST(
                    COALESCE(
                        attempt.score_xp::bigint,
                        attempt.points_earned::bigint,
                        attempt.score::bigint * 20,
                        0::bigint
                    ),
                    0::bigint
                )
            )::bigint AS day_points
        FROM public.quiz_attempts AS attempt
        INNER JOIN public.challenges AS challenge
            ON challenge.id = attempt.challenge_id
        WHERE challenge.day_number = p_day
        GROUP BY attempt.user_id
    LOOP
        v_affected_students := v_affected_students + 1;
        v_current_points := NULL;

        SELECT GREATEST(COALESCE(profile.total_points, 0)::bigint, 0::bigint)
        INTO v_current_points
        FROM public.profiles AS profile
        WHERE profile.id = v_user_id
        FOR UPDATE;

        -- An orphaned attempt has no profile to update, but it is still safe to
        -- remove that selected-day attempt below.
        IF FOUND THEN
            v_actual_deduction := LEAST(v_current_points, v_day_points);

            UPDATE public.profiles AS profile
            SET total_points = GREATEST(
                0::bigint,
                COALESCE(profile.total_points, 0)::bigint - v_day_points
            )
            WHERE profile.id = v_user_id;

            v_deducted_points := v_deducted_points + v_actual_deduction;
        END IF;
    END LOOP;

    -- Use the same selected-day predicate as the points calculation. No
    -- challenge submissions, attempts for other days, or profile fields are
    -- touched by this function.
    DELETE FROM public.quiz_attempts AS attempt
    USING public.challenges AS challenge
    WHERE challenge.id = attempt.challenge_id
      AND challenge.day_number = p_day;

    GET DIAGNOSTICS v_deleted_attempts = ROW_COUNT;

    RETURN pg_catalog.jsonb_build_object(
        'deleted_attempts',  v_deleted_attempts,
        'affected_students', v_affected_students,
        'deducted_points',   v_deducted_points
    );
END;
$function$;

ALTER FUNCTION public.reset_quiz_for_day(integer) OWNER TO postgres;

-- Functions are executable by PUBLIC by default. Restrict invocation to signed-in
-- users, then rely on the role check above to admit only administrators.
REVOKE ALL ON FUNCTION public.reset_quiz_for_day(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reset_quiz_for_day(integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.reset_quiz_for_day(integer) TO authenticated;

NOTIFY pgrst, 'reload schema';
