-- ==============================================================================
-- CAMPUS CONNECT — FXEC Autonomous Event Management System
-- Migration: 014_profiles_nickname.sql (Idempotent & Re-runnable)
-- Description: S-GREET Greeting + Nickname on profiles
--   - profiles.nickname TEXT NULLABLE
--   - 2-20 chars after trim
--   - Letters of any script (Tamil included), spaces, dot, hyphen, apostrophe
--   - No digits, emoji, URLs, or HTML
--   - Only the owner can edit nickname; role and is_active stay non-editable
-- ==============================================================================

-- 1. Add nullable nickname column to public.profiles
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS nickname TEXT;

-- 2. Drop existing constraint if re-running, then add strict CHECK constraint
ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS profiles_nickname_check;

ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_nickname_check
    CHECK (
        nickname IS NULL OR (
            char_length(btrim(nickname)) BETWEEN 2 AND 20
            -- Disallow ASCII and localized digits (including Tamil/Arabic-Indic)
            AND btrim(nickname) !~ '[[:digit:]0-9\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u0BE6-\u0BEF]'
            -- Disallow HTML tags/entities and disallowed punctuation/URL delimiters
            AND btrim(nickname) !~ E'[<>{}\\[\\]()\\\\/|@#$%^&*_+=~`"?!,;:]'
            AND btrim(nickname) !~ '&[a-zA-Z0-9#]+;'
            -- Disallow URLs without protocol as well
            AND btrim(nickname) !~* '(https?://|www\.|\.(com|org|net|edu|gov|in|io|co|uk|dev|app|xyz|info|biz)(\s|$))'
            -- Disallow emoji, variation selectors, ZWJ, arrows, dingbats, and misc symbols
            AND btrim(nickname) !~ E'[\\U00010000-\\U0010FFFF\\u200D\\u20E3\\u2190-\\u2BFF\\uFE00-\\uFE0F\\u00A9\\u00AE\\u203C\\u2049\\u3030\\u303D\\u3297\\u3299]'
            -- Must contain at least one letter (cannot be solely spaces/dots/hyphens/apostrophes)
            AND btrim(nickname) !~ '^[ .''\-]+$'
        )
    );

-- 3. Normalize blank nickname to NULL and trim outer whitespace
CREATE OR REPLACE FUNCTION public.normalize_profile_nickname()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.nickname IS NOT NULL THEN
        NEW.nickname := NULLIF(btrim(NEW.nickname), '');
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_profile_nickname ON public.profiles;
CREATE TRIGGER trg_normalize_profile_nickname
    BEFORE INSERT OR UPDATE OF nickname ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.normalize_profile_nickname();

-- 4. Enforce owner-only editing of nickname (role and is_active stay non-editable)
CREATE OR REPLACE FUNCTION public.enforce_profile_owner_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Only the profile owner can modify nickname
    IF OLD.nickname IS DISTINCT FROM NEW.nickname THEN
        IF auth.uid() IS DISTINCT FROM OLD.id THEN
            RAISE EXCEPTION 'Unauthorized: Only the profile owner can edit nickname.';
        END IF;
    END IF;

    -- Keep role and is_active strictly non-editable unless authorized by SECURITY DEFINER RPC
    IF (OLD.role IS DISTINCT FROM NEW.role) OR (OLD.is_active IS DISTINCT FROM NEW.is_active) THEN
        IF CURRENT_SETTING('app.role_change_authorized', true) IS DISTINCT FROM 'true' THEN
            RAISE EXCEPTION 'Unauthorized: Modification of role or active status is strictly forbidden.';
        END IF;
    END IF;

    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_profile_owner_fields ON public.profiles;
CREATE TRIGGER trg_enforce_profile_owner_fields
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_profile_owner_fields();

-- Tighten RLS update policy so only the owner can update their profile row directly
-- (Admin changes to role/is_active go through SECURITY DEFINER RPCs)
DROP POLICY IF EXISTS "profiles_update_self_policy" ON public.profiles;
CREATE POLICY "profiles_update_self_policy"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);
