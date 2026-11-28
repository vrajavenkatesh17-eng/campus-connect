-- ==============================================================================
-- CAMPUS CONNECT — FXEC Autonomous Event Management System
-- Migration: 011_speakers_consent_and_public_speakers.sql
-- Description: S-C2 Speaker consent tracking & public_speakers RPC
-- ==============================================================================

-- 1. Add speaker_consent boolean flag to speakers and events tables
ALTER TABLE public.speakers
ADD COLUMN IF NOT EXISTS speaker_consent BOOLEAN DEFAULT false;

ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS speaker_consent BOOLEAN DEFAULT false;

-- 2. PUBLIC SPEAKERS RPC
-- Returns distinguished speakers from completed events who provided consent for showcase
CREATE OR REPLACE FUNCTION public.public_speakers(limit_count INT DEFAULT 12)
RETURNS TABLE (
    id UUID,
    name TEXT,
    designation TEXT,
    company TEXT,
    photo_url TEXT,
    linkedin_url TEXT,
    experience_years INT,
    event_id UUID,
    event_title TEXT,
    event_date DATE
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT
        s.id,
        s.name,
        s.designation,
        s.company,
        s.photo_url,
        s.linkedin_url,
        s.experience_years,
        e.id AS event_id,
        e.title AS event_title,
        COALESCE(e.event_date, (e.start_time AT TIME ZONE 'Asia/Kolkata')::date) AS event_date
    FROM public.speakers s
    JOIN public.events e ON e.speaker_id = s.id
    WHERE e.status = 'completed'
      AND (s.speaker_consent = true OR e.speaker_consent = true)
    ORDER BY COALESCE(e.event_date, (e.start_time AT TIME ZONE 'Asia/Kolkata')::date) DESC, e.start_time DESC
    LIMIT LEAST(GREATEST(COALESCE(limit_count, 12), 1), 24);
$$;

-- Grant execution to public anon, authenticated, and service_role
GRANT EXECUTE ON FUNCTION public.public_speakers(INT) TO anon, authenticated, service_role;

COMMENT ON FUNCTION public.public_speakers(INT) IS
'Public endpoint returning guest speakers of completed events who granted public display consent. Zero student PII.';
