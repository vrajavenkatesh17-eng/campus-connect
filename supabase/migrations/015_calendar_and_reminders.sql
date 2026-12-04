-- ==============================================================================
-- CAMPUS CONNECT — FXEC Autonomous Event Management System
-- Migration: 015_calendar_and_reminders.sql (Idempotent & Re-runnable)
-- Description: S-CAL Calendar, Draft Event Status Support, Indexes,
--              calendar_range RPC, student_attended_history RPC,
--              and hardened idempotent process_event_reminders().
-- ==============================================================================

-- 1. Ensure events.status CHECK constraint supports 'draft' (fixes S-X draft/resume & S-CAL drafts)
DO $$
DECLARE
    v_con_name TEXT;
BEGIN
    SELECT conname INTO v_con_name
    FROM pg_constraint
    WHERE conrelid = 'public.events'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%status%pending%approved%';

    IF v_con_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.events DROP CONSTRAINT %I', v_con_name);
    END IF;
END $$;

ALTER TABLE public.events
    DROP CONSTRAINT IF EXISTS events_status_check;

ALTER TABLE public.events
    ADD CONSTRAINT events_status_check
    CHECK (status IN ('draft', 'pending', 'approved', 'rejected', 'cancelled', 'completed'));

ALTER TABLE public.events
    ADD COLUMN IF NOT EXISTS registration_deadline TIMESTAMPTZ;

-- Enforce registration_deadline in register_for_event()
CREATE OR REPLACE FUNCTION public.register_for_event(p_event_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_caller_id UUID := auth.uid();
    v_user_role TEXT;
    v_user_dept UUID;
    v_event RECORD;
    v_dept_eligible BOOLEAN := false;
    v_existing_status TEXT;
    v_next_queue_pos INT;
BEGIN
    IF v_caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required to register for events.';
    END IF;

    SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Event not found.';
    END IF;

    IF v_event.status <> 'approved' THEN
        RAISE EXCEPTION 'Registration is not available. This event is %.', v_event.status;
    END IF;

    IF v_event.start_time <= now() THEN
        RAISE EXCEPTION 'Registration has closed as this event has already started.';
    END IF;

    IF v_event.registration_deadline IS NOT NULL AND now() > v_event.registration_deadline THEN
        RAISE EXCEPTION 'Registration deadline has passed for this event.';
    END IF;

    SELECT role, department_id INTO v_user_role, v_user_dept
    FROM public.profiles WHERE id = v_caller_id;

    v_dept_eligible := public.can_student_view_event(p_event_id, v_event.is_all_departments);
    IF NOT v_dept_eligible THEN
        RAISE EXCEPTION 'This event is restricted to specific departments. Your department is not eligible.';
    END IF;

    SELECT status INTO v_existing_status FROM public.registrations
    WHERE event_id = p_event_id AND student_id = v_caller_id;

    IF v_existing_status IN ('registered', 'waitlisted') THEN
        RAISE EXCEPTION 'You are already % for this event.', v_existing_status;
    END IF;

    IF v_event.registered_count < v_event.seat_capacity THEN
        IF v_existing_status = 'cancelled' THEN
            UPDATE public.registrations
            SET status = 'registered',
                queue_position = NULL,
                registered_at = now(),
                cancelled_at = NULL
            WHERE event_id = p_event_id AND student_id = v_caller_id;
        ELSE
            INSERT INTO public.registrations (event_id, student_id, status, queue_position, registered_at)
            VALUES (p_event_id, v_caller_id, 'registered', NULL, now());
        END IF;

        UPDATE public.events
        SET registered_count = registered_count + 1,
            updated_at = now()
        WHERE id = p_event_id;

        INSERT INTO public.notifications (user_id, title, message, type, event_id)
        VALUES (
            v_caller_id,
            'Registration Confirmed!',
            'Your seat for "' || v_event.title || '" is confirmed.',
            'registration_confirmed',
            p_event_id
        );

        RETURN jsonb_build_object(
            'success', true,
            'status', 'registered',
            'message', 'Your seat has been successfully confirmed!'
        );
    ELSE
        SELECT COALESCE(MAX(queue_position), 0) + 1 INTO v_next_queue_pos
        FROM public.registrations
        WHERE event_id = p_event_id AND status = 'waitlisted';

        IF v_existing_status = 'cancelled' THEN
            UPDATE public.registrations
            SET status = 'waitlisted',
                queue_position = v_next_queue_pos,
                registered_at = now(),
                cancelled_at = NULL
            WHERE event_id = p_event_id AND student_id = v_caller_id;
        ELSE
            INSERT INTO public.registrations (event_id, student_id, status, queue_position, registered_at)
            VALUES (p_event_id, v_caller_id, 'waitlisted', v_next_queue_pos, now());
        END IF;

        UPDATE public.events
        SET waiting_count = waiting_count + 1,
            updated_at = now()
        WHERE id = p_event_id;

        INSERT INTO public.notifications (user_id, title, message, type, event_id)
        VALUES (
            v_caller_id,
            'Added to Waiting List',
            'Seats are full for "' || v_event.title || '". You are in position #' || v_next_queue_pos || ' on the waiting list.',
            'waitlist_added',
            p_event_id
        );

        RETURN jsonb_build_object(
            'success', true,
            'status', 'waitlisted',
            'queue_position', v_next_queue_pos,
            'message', 'Capacity reached. You have been placed on the waiting list at position #' || v_next_queue_pos || '.'
        );
    END IF;
END;
$$;

-- 2. Performance indexes for calendar_range and registrations lookups
CREATE INDEX IF NOT EXISTS idx_events_start_time ON public.events(start_time);
CREATE INDEX IF NOT EXISTS idx_events_end_time ON public.events(end_time);
CREATE INDEX IF NOT EXISTS idx_reg_student_event ON public.registrations(student_id, event_id);

-- 3. RPC: calendar_range(p_from, p_to, p_scope) SECURITY DEFINER
--    p_scope: 'mine' | 'all'
--    - 'mine':
--        student     -> registered, waitlisted, attended, or cancelled events with my_status
--        coordinator -> own events (draft/pending/approved/completed/cancelled) with counts
--        admin       -> all events incl. pending
--    - 'all':
--        approved and completed discovery events (plus user's own status if signed in)
--    Multi-day and midnight-crossing events match via overlap (start_time <= p_to AND end_time >= p_from).
CREATE OR REPLACE FUNCTION public.calendar_range(
    p_from TIMESTAMPTZ,
    p_to TIMESTAMPTZ,
    p_scope TEXT DEFAULT 'mine'
)
RETURNS TABLE (
    id UUID,
    title TEXT,
    description TEXT,
    category TEXT,
    status TEXT,
    start_time TIMESTAMPTZ,
    end_time TIMESTAMPTZ,
    venue_id UUID,
    venue_name TEXT,
    venue_building TEXT,
    poster_url TEXT,
    seat_capacity INT,
    registered_count INT,
    waiting_count INT,
    coordinator_id UUID,
    speaker_name TEXT,
    speaker_designation TEXT,
    speaker_company TEXT,
    my_status TEXT,
    waitlist_position INT,
    certificate_code TEXT,
    points_earned INT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_role TEXT := 'visitor';
    v_scope TEXT := LOWER(COALESCE(NULLIF(TRIM(p_scope), ''), 'mine'));
    v_now TIMESTAMPTZ := now();
BEGIN
    IF v_uid IS NOT NULL THEN
        SELECT COALESCE(p.role, 'student') INTO v_role
        FROM public.profiles p
        WHERE p.id = v_uid
        LIMIT 1;
    END IF;

    IF v_scope NOT IN ('mine', 'all') THEN
        v_scope := 'mine';
    END IF;

    -- Signed-out visitors in 'mine' scope see no personal events
    IF v_scope = 'mine' AND v_uid IS NULL THEN
        RETURN;
    END IF;

    RETURN QUERY
    WITH user_regs AS (
        SELECT DISTINCT ON (r.event_id)
            r.event_id,
            r.status AS reg_status,
            r.queue_position
        FROM public.registrations r
        WHERE v_uid IS NOT NULL AND r.student_id = v_uid
        ORDER BY r.event_id, r.registered_at DESC
    ),
    user_att AS (
        SELECT DISTINCT a.event_id
        FROM public.attendance a
        WHERE v_uid IS NOT NULL AND a.student_id = v_uid
    ),
    user_certs AS (
        SELECT c.event_id, c.certificate_code
        FROM public.certificates c
        WHERE v_uid IS NOT NULL AND c.student_id = v_uid
    ),
    user_pts AS (
        SELECT pl.event_id, COALESCE(SUM(pl.points), 0)::INT AS pts
        FROM public.points_ledger pl
        WHERE v_uid IS NOT NULL AND pl.student_id = v_uid
        GROUP BY pl.event_id
    )
    SELECT
        e.id,
        e.title,
        e.description,
        e.category,
        CASE
            WHEN e.status = 'approved' AND e.end_time <= v_now THEN 'completed'
            ELSE e.status
        END AS status,
        e.start_time,
        e.end_time,
        e.venue_id,
        COALESCE(v.name, e.custom_venue, 'FXEC Campus') AS venue_name,
        v.building AS venue_building,
        e.poster_url,
        e.seat_capacity,
        e.registered_count,
        e.waiting_count,
        e.coordinator_id,
        s.name AS speaker_name,
        s.designation AS speaker_designation,
        s.company AS speaker_company,
        CASE
            WHEN ua.event_id IS NOT NULL THEN 'attended'
            WHEN e.status = 'cancelled' OR ur.reg_status = 'cancelled' THEN 'cancelled'
            WHEN e.status IN ('pending', 'draft') THEN 'pending_approval'
            WHEN ur.reg_status = 'waitlisted' THEN 'waitlisted'
            WHEN ur.reg_status = 'registered' THEN
                CASE
                    WHEN e.status = 'completed' OR e.end_time <= v_now THEN 'missed'
                    ELSE 'registered'
                END
            WHEN v_role IN ('coordinator', 'admin') AND e.coordinator_id = v_uid THEN 'coordinator_own'
            ELSE NULL
        END AS my_status,
        ur.queue_position AS waitlist_position,
        uc.certificate_code,
        COALESCE(up.pts, 0) AS points_earned
    FROM public.events e
    LEFT JOIN public.venues v ON v.id = e.venue_id
    LEFT JOIN public.speakers s ON s.id = e.speaker_id
    LEFT JOIN user_regs ur ON ur.event_id = e.id
    LEFT JOIN user_att ua ON ua.event_id = e.id
    LEFT JOIN user_certs uc ON uc.event_id = e.id
    LEFT JOIN user_pts up ON up.event_id = e.id
    WHERE
        e.start_time <= p_to
        AND e.end_time >= p_from
        AND (
            (
                v_scope = 'mine' AND (
                    (v_role = 'student' AND (ur.event_id IS NOT NULL OR ua.event_id IS NOT NULL))
                    OR (v_role = 'coordinator' AND (e.coordinator_id = v_uid OR ur.event_id IS NOT NULL OR ua.event_id IS NOT NULL))
                    OR (v_role = 'admin' AND e.status <> 'draft')
                )
            )
            OR (
                v_scope = 'all'
                AND e.status IN ('approved', 'completed')
                AND (
                    v_uid IS NULL
                    OR v_role IN ('admin', 'coordinator')
                    OR ur.event_id IS NOT NULL
                    OR ua.event_id IS NOT NULL
                    OR public.can_student_view_event(e.id, e.is_all_departments)
                )
            )
        )
    ORDER BY e.start_time ASC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.calendar_range(TIMESTAMPTZ, TIMESTAMPTZ, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.calendar_range(TIMESTAMPTZ, TIMESTAMPTZ, TEXT) TO anon, authenticated, service_role;

-- 4. RPC: student_attended_history() SECURITY DEFINER
--    Returns verified attended events grouped cleanly for History & Activity Statement PDF.
CREATE OR REPLACE FUNCTION public.student_attended_history()
RETURNS TABLE (
    attendance_id UUID,
    event_id UUID,
    title TEXT,
    category TEXT,
    start_time TIMESTAMPTZ,
    end_time TIMESTAMPTZ,
    verified_at TIMESTAMPTZ,
    method TEXT,
    venue_name TEXT,
    speaker_name TEXT,
    speaker_company TEXT,
    certificate_code TEXT,
    points_earned INT,
    academic_year TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_start_month INT := 6;
BEGIN
    IF v_uid IS NULL THEN
        RETURN;
    END IF;

    SELECT COALESCE((value)::int, 6) INTO v_start_month
    FROM public.app_settings
    WHERE key = 'academic_year_start_month'
    LIMIT 1;

    RETURN QUERY
    SELECT
        a.id AS attendance_id,
        e.id AS event_id,
        e.title,
        e.category,
        e.start_time,
        e.end_time,
        a.verified_at,
        a.method,
        COALESCE(v.name, e.custom_venue, 'FXEC Campus') AS venue_name,
        s.name AS speaker_name,
        s.company AS speaker_company,
        c.certificate_code,
        COALESCE((
            SELECT SUM(pl.points)::INT
            FROM public.points_ledger pl
            WHERE pl.event_id = e.id AND pl.student_id = v_uid
        ), 0) AS points_earned,
        public.academic_year((e.start_time AT TIME ZONE 'Asia/Kolkata')::date, v_start_month) AS academic_year
    FROM public.attendance a
    INNER JOIN public.events e ON e.id = a.event_id
    LEFT JOIN public.venues v ON v.id = e.venue_id
    LEFT JOIN public.speakers s ON s.id = e.speaker_id
    LEFT JOIN public.certificates c ON c.event_id = e.id AND c.student_id = v_uid
    WHERE a.student_id = v_uid
    ORDER BY e.start_time DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.student_attended_history() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_attended_history() TO authenticated, service_role;

-- 5. Harden process_event_reminders() for per-student idempotency & cron jitter resilience
CREATE OR REPLACE FUNCTION public.process_event_reminders()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_now TIMESTAMPTZ := now();
    v_event RECORD;
    v_reg RECORD;
    v_24h_count INT := 0;
    v_1h_count INT := 0;
BEGIN
    -- 1. 24-Hour Reminders (Starts in 22h to 25h30m; idempotent per student+event+type)
    FOR v_event IN
        SELECT * FROM public.events
        WHERE status = 'approved'
          AND start_time BETWEEN (v_now + INTERVAL '22 hours') AND (v_now + INTERVAL '25 hours 30 minutes')
    LOOP
        FOR v_reg IN
            SELECT r.student_id
            FROM public.registrations r
            WHERE r.event_id = v_event.id
              AND r.status = 'registered'
              AND NOT EXISTS (
                  SELECT 1 FROM public.notifications n
                  WHERE n.user_id = r.student_id
                    AND n.event_id = v_event.id
                    AND n.type = 'reminder_24h'
              )
        LOOP
            INSERT INTO public.notifications (user_id, title, message, type, event_id)
            VALUES (
                v_reg.student_id,
                'Reminder: 24h to ' || v_event.title,
                'Your registered event begins tomorrow at ' || to_char(v_event.start_time AT TIME ZONE 'Asia/Kolkata', 'HH:MI AM') || '.',
                'reminder_24h',
                v_event.id
            );
            v_24h_count := v_24h_count + 1;
        END LOOP;

        UPDATE public.events SET reminder_24h_sent = true WHERE id = v_event.id AND reminder_24h_sent = false;
    END LOOP;

    -- 2. 1-Hour Reminders (Starts in 15m to 75m; idempotent per student+event+type)
    FOR v_event IN
        SELECT * FROM public.events
        WHERE status = 'approved'
          AND start_time BETWEEN (v_now + INTERVAL '15 minutes') AND (v_now + INTERVAL '75 minutes')
    LOOP
        FOR v_reg IN
            SELECT r.student_id
            FROM public.registrations r
            WHERE r.event_id = v_event.id
              AND r.status = 'registered'
              AND NOT EXISTS (
                  SELECT 1 FROM public.notifications n
                  WHERE n.user_id = r.student_id
                    AND n.event_id = v_event.id
                    AND n.type = 'reminder_1h'
              )
        LOOP
            INSERT INTO public.notifications (user_id, title, message, type, event_id)
            VALUES (
                v_reg.student_id,
                'Starting in 1 Hour: ' || v_event.title,
                'The session is starting shortly. Please arrive at the venue to scan the attendance QR code.',
                'reminder_1h',
                v_event.id
            );
            v_1h_count := v_1h_count + 1;
        END LOOP;

        UPDATE public.events SET reminder_1h_sent = true WHERE id = v_event.id AND reminder_1h_sent = false;
    END LOOP;

    RETURN jsonb_build_object(
        'success', true,
        'reminders_24h_sent', v_24h_count,
        'reminders_1h_sent', v_1h_count,
        'executed_at', v_now
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.process_event_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_event_reminders() TO service_role;
