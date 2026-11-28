-- ==============================================================================
-- CAMPUS CONNECT — FXEC Autonomous Event Management System
-- Migration: 013_gallery_v2_and_automation.sql
-- Description: S-Q2 Public Moments Gallery v2, Storage Analytics, and Photo Moderation
-- ==============================================================================

-- 1. APP SETTINGS: Academic year start month (Default: June = 6)
INSERT INTO public.app_settings (key, value, description)
VALUES ('academic_year_start_month', '6'::jsonb, 'Institutional academic year start month (1-12, default 6 = June)')
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    description = EXCLUDED.description;

-- 2. ACADEMIC YEAR SQL HELPER FUNCTION
CREATE OR REPLACE FUNCTION public.academic_year(p_date DATE, p_start_month INT DEFAULT 6)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
    v_year INT;
    v_month INT;
    v_start_year INT;
    v_end_year_short TEXT;
BEGIN
    IF p_date IS NULL THEN
        RETURN NULL;
    END IF;

    v_year := EXTRACT(YEAR FROM p_date)::INT;
    v_month := EXTRACT(MONTH FROM p_date)::INT;

    IF v_month >= p_start_month THEN
        v_start_year := v_year;
    ELSE
        v_start_year := v_year - 1;
    END IF;

    v_end_year_short := LPAD((MOD(v_start_year + 1, 100))::TEXT, 2, '0');
    RETURN v_start_year::TEXT || '-' || v_end_year_short;
END;
$$;

GRANT EXECUTE ON FUNCTION public.academic_year(DATE, INT) TO anon, authenticated, service_role;

-- 3. GALLERY PHOTOS TABLE
CREATE TABLE IF NOT EXISTS public.gallery_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NULL REFERENCES public.events(id) ON DELETE SET NULL,
    storage_path TEXT NOT NULL,
    caption TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'hidden', 'under_review')),
    featured BOOLEAN NOT NULL DEFAULT false,
    taken_on DATE NULL,
    content_hash TEXT UNIQUE,
    created_by UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gallery_photos_status ON public.gallery_photos(status);
CREATE INDEX IF NOT EXISTS idx_gallery_photos_event_id ON public.gallery_photos(event_id);
CREATE INDEX IF NOT EXISTS idx_gallery_photos_created_at ON public.gallery_photos(created_at DESC);

-- Migrate rows from legacy event_photos if present
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'event_photos') THEN
        INSERT INTO public.gallery_photos (id, event_id, storage_path, caption, status, created_by, created_at)
        SELECT 
            id, 
            event_id, 
            storage_path, 
            caption,
            CASE 
                WHEN status = 'rejected' THEN 'hidden'
                WHEN status IN ('approved', 'pending') THEN status
                ELSE 'pending'
            END,
            uploaded_by, 
            created_at
        FROM public.event_photos
        ON CONFLICT (id) DO NOTHING;
    END IF;
END $$;

ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;

-- Anonymous users can only read approved photos
DROP POLICY IF EXISTS "Public can view approved gallery photos" ON public.gallery_photos;
CREATE POLICY "Public can view approved gallery photos"
    ON public.gallery_photos FOR SELECT
    USING (status = 'approved');

-- Coordinators can upload photos and view own uploads
DROP POLICY IF EXISTS "Coordinators can manage own gallery uploads" ON public.gallery_photos;
CREATE POLICY "Coordinators can manage own gallery uploads"
    ON public.gallery_photos FOR ALL
    USING (
        auth.uid() = created_by OR
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role IN ('admin', 'coordinator')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role IN ('admin', 'coordinator')
        )
    );

-- Admins have full access
DROP POLICY IF EXISTS "Admins have full access to gallery photos" ON public.gallery_photos;
CREATE POLICY "Admins have full access to gallery photos"
    ON public.gallery_photos FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role = 'admin'
        )
    );

-- 4. PHOTO REMOVAL REQUESTS TABLE
CREATE TABLE IF NOT EXISTS public.photo_removal_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    photo_id UUID NOT NULL REFERENCES public.gallery_photos(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    contact_email TEXT NULL,
    ip_address TEXT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved', 'rejected')),
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_photo_removal_requests_photo ON public.photo_removal_requests(photo_id);
CREATE INDEX IF NOT EXISTS idx_photo_removal_requests_created ON public.photo_removal_requests(created_at DESC);

ALTER TABLE public.photo_removal_requests ENABLE ROW LEVEL SECURITY;

-- Admins can view and manage removal requests
CREATE POLICY "Admins manage removal requests"
    ON public.photo_removal_requests FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role = 'admin'
        )
    );

-- 5. RATE-LIMITED PHOTO REMOVAL RPC (Sets photo to under_review, hiding it immediately)
CREATE OR REPLACE FUNCTION public.request_photo_removal(
    p_photo_id UUID,
    p_reason TEXT,
    p_contact_email TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_recent_count INT;
    v_start_month INT;
BEGIN
    IF p_photo_id IS NULL OR TRIM(COALESCE(p_reason, '')) = '' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Photo ID and reason are required.');
    END IF;

    -- Rate limit check: max 5 requests per photo in last 1 hour
    SELECT COUNT(*) INTO v_recent_count
    FROM public.photo_removal_requests
    WHERE photo_id = p_photo_id
      AND created_at >= (now() - INTERVAL '1 hour');

    IF v_recent_count >= 5 THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'A review request has already been recently logged for this photo.'
        );
    END IF;

    -- Insert removal request
    INSERT INTO public.photo_removal_requests (photo_id, reason, contact_email)
    VALUES (p_photo_id, TRIM(p_reason), NULLIF(TRIM(COALESCE(p_contact_email, '')), ''));

    -- Set photo status to under_review (immediately hidden from public)
    UPDATE public.gallery_photos
    SET status = 'under_review'
    WHERE id = p_photo_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Removal request submitted successfully. The photo is placed under administrative review and temporarily hidden.'
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.request_photo_removal(UUID, TEXT, TEXT) TO anon, authenticated, service_role;

-- 6. PUBLIC GALLERY PERIODS RPC (Lists academic years with photo counts)
CREATE OR REPLACE FUNCTION public.public_gallery_periods()
RETURNS TABLE (
    period TEXT,
    photo_count BIGINT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    WITH photo_dates AS (
        SELECT 
            gp.id,
            COALESCE(
                e.event_date,
                (e.start_time AT TIME ZONE 'Asia/Kolkata')::date,
                gp.taken_on,
                (gp.created_at AT TIME ZONE 'Asia/Kolkata')::date
            ) AS p_date
        FROM public.gallery_photos gp
        LEFT JOIN public.events e ON e.id = gp.event_id
        WHERE gp.status = 'approved'
    ),
    periods AS (
        SELECT 
            public.academic_year(pd.p_date, COALESCE((SELECT (value->>0)::int FROM public.app_settings WHERE key = 'academic_year_start_month'), 6)) AS acad_year
        FROM photo_dates pd
        WHERE pd.p_date IS NOT NULL
    )
    SELECT 
        acad_year AS period,
        COUNT(*)::BIGINT AS photo_count
    FROM periods
    WHERE acad_year IS NOT NULL
    GROUP BY acad_year
    ORDER BY acad_year DESC;
$$;

GRANT EXECUTE ON FUNCTION public.public_gallery_periods() TO anon, authenticated, service_role;

-- 7. PUBLIC GALLERY CAROUSEL RPC (For MomentsSection)
CREATE OR REPLACE FUNCTION public.public_gallery_carousel(
    p_period TEXT DEFAULT NULL,
    p_per_event_cap INT DEFAULT 4,
    p_limit INT DEFAULT 24
)
RETURNS TABLE (
    id UUID,
    src TEXT,
    caption TEXT,
    title TEXT,
    subtitle TEXT,
    event_id UUID,
    photo_date DATE,
    featured BOOLEAN,
    is_new BOOLEAN
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    WITH base AS (
        SELECT 
            gp.id,
            gp.storage_path AS src,
            gp.caption,
            COALESCE(e.title, 'FXEC Campus Moment') AS title,
            COALESCE(
                TO_CHAR(COALESCE(e.event_date, (e.start_time AT TIME ZONE 'Asia/Kolkata')::date, gp.taken_on, (gp.created_at AT TIME ZONE 'Asia/Kolkata')::date), 'DD Mon YYYY') || 
                ' · ' || 
                COALESCE(v.name, e.custom_venue, 'FXEC Campus'),
                'FXEC Campus'
            ) AS subtitle,
            gp.event_id,
            COALESCE(
                e.event_date,
                (e.start_time AT TIME ZONE 'Asia/Kolkata')::date,
                gp.taken_on,
                (gp.created_at AT TIME ZONE 'Asia/Kolkata')::date
            ) AS photo_date,
            gp.featured,
            (gp.created_at >= (now() - INTERVAL '14 days')) AS is_new,
            public.academic_year(
                COALESCE(e.event_date, (e.start_time AT TIME ZONE 'Asia/Kolkata')::date, gp.taken_on, (gp.created_at AT TIME ZONE 'Asia/Kolkata')::date),
                COALESCE((SELECT (value->>0)::int FROM public.app_settings WHERE key = 'academic_year_start_month'), 6)
            ) AS acad_period,
            ROW_NUMBER() OVER (
                PARTITION BY COALESCE(gp.event_id, gp.id)
                ORDER BY gp.featured DESC, gp.created_at DESC
            ) AS event_rank
        FROM public.gallery_photos gp
        LEFT JOIN public.events e ON e.id = gp.event_id
        LEFT JOIN public.venues v ON v.id = e.venue_id
        WHERE gp.status = 'approved'
    )
    SELECT 
        b.id,
        b.src,
        b.caption,
        b.title,
        b.subtitle,
        b.event_id,
        b.photo_date,
        b.featured,
        b.is_new
    FROM base b
    WHERE (p_period IS NULL OR b.acad_period = p_period)
      AND b.event_rank <= COALESCE(p_per_event_cap, 4)
    ORDER BY b.photo_date DESC NULLS LAST, b.featured DESC, b.id
    LIMIT COALESCE(p_limit, 24);
$$;

GRANT EXECUTE ON FUNCTION public.public_gallery_carousel(TEXT, INT, INT) TO anon, authenticated, service_role;

-- 8. PUBLIC GALLERY PAGINATED RPC (For /gallery Masonry)
CREATE OR REPLACE FUNCTION public.public_gallery(
    p_period TEXT DEFAULT NULL,
    p_event_id UUID DEFAULT NULL,
    p_month INT DEFAULT NULL,
    p_limit INT DEFAULT 24,
    p_offset INT DEFAULT 0
)
RETURNS TABLE (
    id UUID,
    src TEXT,
    caption TEXT,
    title TEXT,
    subtitle TEXT,
    event_id UUID,
    photo_date DATE,
    period TEXT,
    featured BOOLEAN,
    is_new BOOLEAN,
    created_at TIMESTAMPTZ,
    total_count BIGINT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    WITH base AS (
        SELECT 
            gp.id,
            gp.storage_path AS src,
            gp.caption,
            COALESCE(e.title, 'FXEC Campus Moment') AS title,
            COALESCE(
                TO_CHAR(COALESCE(e.event_date, (e.start_time AT TIME ZONE 'Asia/Kolkata')::date, gp.taken_on, (gp.created_at AT TIME ZONE 'Asia/Kolkata')::date), 'DD Mon YYYY') || 
                ' · ' || 
                COALESCE(v.name, e.custom_venue, 'FXEC Campus'),
                'FXEC Campus'
            ) AS subtitle,
            gp.event_id,
            COALESCE(
                e.event_date,
                (e.start_time AT TIME ZONE 'Asia/Kolkata')::date,
                gp.taken_on,
                (gp.created_at AT TIME ZONE 'Asia/Kolkata')::date
            ) AS photo_date,
            public.academic_year(
                COALESCE(e.event_date, (e.start_time AT TIME ZONE 'Asia/Kolkata')::date, gp.taken_on, (gp.created_at AT TIME ZONE 'Asia/Kolkata')::date),
                COALESCE((SELECT (value->>0)::int FROM public.app_settings WHERE key = 'academic_year_start_month'), 6)
            ) AS period,
            gp.featured,
            (gp.created_at >= (now() - INTERVAL '14 days')) AS is_new,
            gp.created_at
        FROM public.gallery_photos gp
        LEFT JOIN public.events e ON e.id = gp.event_id
        LEFT JOIN public.venues v ON v.id = e.venue_id
        WHERE gp.status = 'approved'
          AND (p_event_id IS NULL OR gp.event_id = p_event_id)
    ),
    filtered AS (
        SELECT *
        FROM base b
        WHERE (p_period IS NULL OR b.period = p_period)
          AND (p_month IS NULL OR EXTRACT(MONTH FROM b.photo_date)::INT = p_month)
    ),
    counted AS (
        SELECT COUNT(*)::BIGINT AS total FROM filtered
    )
    SELECT 
        f.id,
        f.src,
        f.caption,
        f.title,
        f.subtitle,
        f.event_id,
        f.photo_date,
        f.period,
        f.featured,
        f.is_new,
        f.created_at,
        c.total AS total_count
    FROM filtered f
    CROSS JOIN counted c
    ORDER BY f.featured DESC, f.photo_date DESC NULLS LAST, f.created_at DESC
    LIMIT COALESCE(p_limit, 24)
    OFFSET COALESCE(p_offset, 0);
$$;

GRANT EXECUTE ON FUNCTION public.public_gallery(TEXT, UUID, INT, INT, INT) TO anon, authenticated, service_role;

-- 9. ADMIN STORAGE USAGE RPC (Admin only, sums storage objects in event-photos bucket)
CREATE OR REPLACE FUNCTION public.admin_storage_usage()
RETURNS TABLE (
    used_bytes BIGINT,
    limit_bytes BIGINT,
    usage_pct NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
    v_used BIGINT := 0;
    v_limit BIGINT := 1073741824; -- 1 GB
BEGIN
    -- Check caller is admin
    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    ) THEN
        RAISE EXCEPTION 'Access denied: Admin role required.';
    END IF;

    SELECT COALESCE(SUM((metadata->>'size')::BIGINT), 0) INTO v_used
    FROM storage.objects
    WHERE bucket_id = 'event-photos';

    RETURN QUERY
    SELECT 
        v_used,
        v_limit,
        ROUND((v_used::NUMERIC / v_limit::NUMERIC) * 100, 2);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_storage_usage() TO authenticated, service_role;
