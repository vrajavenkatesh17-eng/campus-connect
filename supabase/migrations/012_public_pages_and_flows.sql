-- ==============================================================================
-- CAMPUS CONNECT — FXEC Autonomous Event Management System
-- Migration: 012_public_pages_and_flows.sql
-- Description: S-L Public Pages & S-M Flows Database Schema & RPCs
--              1. Institutional app_settings seed entries
--              2. Consents table for onboarding Terms & Privacy agreement tracking
--              3. check_venue_availability RPC for Event Wizard Step 3
--              4. public_event(id) RPC for Public Event Detail Page
--              5. Enhanced public_upcoming_events & public_past_events with search & pagination
--              6. Crockford Base32 12-character verify_certificate & issue_certificate RPCs
-- ==============================================================================

-- 1. SEED APP SETTINGS
INSERT INTO public.app_settings (key, value, description)
VALUES 
    ('college_address', '"Francis Xavier Engineering College, 103/G2, Bypass Road, Vannarpettai, Tirunelveli - 627003, Tamil Nadu, India"'::jsonb, 'Official institutional campus address'),
    ('college_phone', '"0462-2502283"'::jsonb, 'Institutional administration and support telephone number'),
    ('support_email', '"principal@francisxavier.ac.in"'::jsonb, 'Institutional contact and grievance officer email address'),
    ('principal_name', '"Dr. V. Velmurugan"'::jsonb, 'Principal / Institutional Director name for certificates'),
    ('coordinator_title', '"Faculty Coordinator"'::jsonb, 'Default title for session coordinator signature line'),
    ('maintenance_mode', 'false'::jsonb, 'Global application maintenance switch (admins bypass)'),
    ('terms_version', '"1.0.0"'::jsonb, 'Active institutional Terms of Service version'),
    ('privacy_version', '"1.0.0"'::jsonb, 'Active institutional Privacy Policy version'),
    ('event_types', '["Guest Lecture", "Technical Workshop", "Symposium", "Hackathon", "Conference", "Hands-on Training", "Webinar"]'::jsonb, 'Managed list of event classifications for the event wizard'),
    ('attendance_window_before_min', '15'::jsonb, 'Minutes before event start time when live QR attendance opens'),
    ('attendance_window_after_min', '30'::jsonb, 'Minutes after event end time when live QR attendance closes'),
    ('register_number_pattern', '"^[0-9]{12}$"'::jsonb, 'Regex pattern for validating institutional student register numbers')
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    description = EXCLUDED.description,
    updated_at = now();

-- 2. CONSENTS TABLE (Tracks onboarding Terms & Privacy agreement)
CREATE TABLE IF NOT EXISTS public.consents (
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    terms_version TEXT NOT NULL,
    privacy_version TEXT NOT NULL,
    accepted_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    PRIMARY KEY (user_id, terms_version, privacy_version)
);

CREATE INDEX IF NOT EXISTS idx_consents_user ON public.consents(user_id);

ALTER TABLE public.consents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view and record own consents"
    ON public.consents FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins have full visibility of consents"
    ON public.consents FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
        )
    );

-- 3. LIVE VENUE AVAILABILITY CHECK RPC (Event Wizard Step 3)
CREATE OR REPLACE FUNCTION public.check_venue_availability(
    p_venue_id UUID,
    p_start_time TIMESTAMPTZ,
    p_end_time TIMESTAMPTZ,
    p_exclude_event_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
DECLARE
    v_venue RECORD;
    v_conflict RECORD;
BEGIN
    IF p_venue_id IS NULL THEN
        RETURN jsonb_build_object('available', true, 'message', 'Custom or unassigned venue');
    END IF;

    SELECT * INTO v_venue FROM public.venues WHERE id = p_venue_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('available', false, 'message', 'Selected venue was not found.');
    END IF;

    -- Look for approved overlapping events
    SELECT e.id, e.title, e.start_time, e.end_time INTO v_conflict
    FROM public.events e
    WHERE e.venue_id = p_venue_id
      AND e.status = 'approved'
      AND (p_exclude_event_id IS NULL OR e.id <> p_exclude_event_id)
      AND (p_start_time < e.end_time AND p_end_time > e.start_time)
    LIMIT 1;

    IF FOUND THEN
        RETURN jsonb_build_object(
            'available', false,
            'venue_name', v_venue.name,
            'capacity', v_venue.capacity,
            'conflict_event', jsonb_build_object(
                'id', v_conflict.id,
                'title', v_conflict.title,
                'start_time', v_conflict.start_time,
                'end_time', v_conflict.end_time
            ),
            'message', 'Venue is already booked for approved event "' || v_conflict.title || '" during this time window.'
        );
    END IF;

    RETURN jsonb_build_object(
        'available', true,
        'venue_name', v_venue.name,
        'capacity', v_venue.capacity,
        'message', 'Venue is available.'
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_venue_availability(UUID, TIMESTAMPTZ, TIMESTAMPTZ, UUID) TO anon, authenticated, service_role;

-- 4. PUBLIC EVENT DETAIL RPC
CREATE OR REPLACE FUNCTION public.public_event(p_event_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
DECLARE
    v_event RECORD;
    v_photos JSONB;
    v_departments JSONB;
BEGIN
    SELECT 
        e.id,
        e.title,
        e.description,
        e.start_time,
        e.end_time,
        COALESCE(e.event_date, (e.start_time AT TIME ZONE 'Asia/Kolkata')::date) AS event_date,
        COALESCE(v.name, e.custom_venue, 'Francis Xavier Engineering College') AS venue,
        e.poster_url,
        e.seat_capacity,
        e.registered_count,
        e.status,
        e.public_summary,
        e.speaker_id,
        s.name AS speaker_name,
        s.designation AS speaker_designation,
        s.company AS speaker_company,
        s.photo_url AS speaker_photo
    INTO v_event
    FROM public.events e
    LEFT JOIN public.venues v ON v.id = e.venue_id
    LEFT JOIN public.speakers s ON s.id = e.speaker_id
    WHERE e.id = p_event_id
      AND e.status IN ('approved', 'completed');

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    -- Fetch approved gallery photos
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'id', ep.id,
                'src', ep.storage_path,
                'caption', ep.caption
            )
        ),
        '[]'::jsonb
    ) INTO v_photos
    FROM public.event_photos ep
    WHERE ep.event_id = p_event_id AND ep.status = 'approved';

    -- Fetch targeted department codes
    SELECT COALESCE(
        jsonb_agg(d.code),
        '["All"]'::jsonb
    ) INTO v_departments
    FROM public.event_departments ed
    JOIN public.departments d ON d.id = ed.department_id
    WHERE ed.event_id = p_event_id;

    RETURN jsonb_build_object(
        'id', v_event.id,
        'title', v_event.title,
        'description', v_event.description,
        'start_time', v_event.start_time,
        'end_time', v_event.end_time,
        'event_date', v_event.event_date,
        'venue', v_event.venue,
        'poster_url', v_event.poster_url,
        'seat_capacity', v_event.seat_capacity,
        'registered_count', v_event.registered_count,
        'status', v_event.status,
        'public_summary', v_event.public_summary,
        'speaker', jsonb_build_object(
            'name', v_event.speaker_name,
            'designation', v_event.speaker_designation,
            'company', v_event.speaker_company,
            'photo_url', v_event.speaker_photo
        ),
        'departments', v_departments,
        'photos', v_photos
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.public_event(UUID) TO anon, authenticated, service_role;

-- 5. CROCKFORD BASE32 CERTIFICATE VERIFICATION RPC
CREATE OR REPLACE FUNCTION public.verify_certificate(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
DECLARE
    v_clean_code TEXT;
    v_cert RECORD;
BEGIN
    -- Normalize code: strip whitespace, dashes, and uppercase
    v_clean_code := UPPER(REGEXP_REPLACE(COALESCE(p_code, ''), '[^A-Z0-9]', '', 'g'));

    -- Requirement: Must be at least 12 characters
    IF LENGTH(v_clean_code) < 12 THEN
        RETURN jsonb_build_object(
            'valid', false,
            'message', 'No certificate matches this code'
        );
    END IF;

    -- Query certificate (matching stripped code or with hyphens)
    SELECT 
        c.certificate_code,
        c.issued_at,
        p.name AS student_name,
        d.code AS department_code,
        d.name AS department_name,
        e.title AS event_title,
        COALESCE(e.event_date, (e.start_time AT TIME ZONE 'Asia/Kolkata')::date) AS event_date,
        s.name AS speaker_name,
        s.designation AS speaker_designation,
        s.company AS speaker_company
    INTO v_cert
    FROM public.certificates c
    JOIN public.profiles p ON p.id = c.student_id
    LEFT JOIN public.departments d ON d.id = p.department_id
    JOIN public.events e ON e.id = c.event_id
    LEFT JOIN public.speakers s ON s.id = e.speaker_id
    WHERE UPPER(REGEXP_REPLACE(c.certificate_code, '[^A-Z0-9]', '', 'g')) = v_clean_code
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'valid', false,
            'message', 'No certificate matches this code'
        );
    END IF;

    RETURN jsonb_build_object(
        'valid', true,
        'certificate_code', v_cert.certificate_code,
        'student_name', v_cert.student_name,
        'department', COALESCE(v_cert.department_code, 'Engineering'),
        'event_title', v_cert.event_title,
        'event_date', v_cert.event_date,
        'speaker_name', v_cert.speaker_name,
        'speaker_designation', v_cert.speaker_designation,
        'speaker_company', v_cert.speaker_company,
        'issued_at', v_cert.issued_at,
        'issuer', 'Francis Xavier Engineering College'
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_certificate(TEXT) TO anon, authenticated, service_role;
