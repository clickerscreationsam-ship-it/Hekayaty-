-- =============================================================================
-- HEKAYATY (حكاياتي) — COMMUNITY DISCOVERY & PUBLIC PROFILES MIGRATION
-- Migration: 20261212000008_community_discovery.sql
-- Description: Extends public.profiles with username, cover, interests,
--              social links, publishing info, privacy settings, and moderation
--              flags; expands content_follows for reader/member following.
-- =============================================================================

-- 1. EXTEND PUBLIC PROFILES WITH COMMUNITY DISCOVERY & PRIVACY COLUMNS
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS username TEXT,
    ADD COLUMN IF NOT EXISTS cover_url TEXT,
    ADD COLUMN IF NOT EXISTS interests JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS favorite_genres JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS publishing_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS privacy_settings JSONB NOT NULL DEFAULT '{
        "isPublicProfile": true,
        "showBio": true,
        "showSocialLinks": true,
        "showReadingLists": true,
        "showCollections": true,
        "showFavoriteGenres": true,
        "showFollowers": true
    }'::jsonb,
    ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS is_approved BOOLEAN NOT NULL DEFAULT true;

-- Backfill unique usernames for existing rows where username is NULL
UPDATE public.profiles
SET username = lower(
    regexp_replace(
        coalesce(nullif(trim(display_name), ''), 'member'),
        '[^a-zA-Z0-9_-]+',
        '-',
        'g'
    )
) || '-' || substr(replace(id::text, '-', ''), 1, 6)
WHERE username IS NULL OR trim(username) = '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower
    ON public.profiles (lower(username))
    WHERE username IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_discovery_role
    ON public.profiles (role, is_active, is_approved, is_featured, created_at DESC);

-- 2. EXPAND CONTENT FOLLOWS CHECK CONSTRAINT FOR READER/MEMBER FOLLOWS
ALTER TABLE public.content_follows
    DROP CONSTRAINT IF EXISTS content_follows_content_type_check;

ALTER TABLE public.content_follows
    ADD CONSTRAINT content_follows_content_type_check
    CHECK (
        content_type IN (
            'novel',
            'story',
            'comic',
            'series',
            'episode',
            'chapter',
            'author',
            'publisher',
            'reader',
            'user'
        )
    );

-- Prevent users from following their own profile ID directly
ALTER TABLE public.content_follows
    DROP CONSTRAINT IF EXISTS content_follows_no_self_follow;

ALTER TABLE public.content_follows
    ADD CONSTRAINT content_follows_no_self_follow
    CHECK (user_id::text <> content_id);

-- 3. RLS UPDATE FOR PUBLIC PROFILE DISCOVERY (RESPECTING VISIBILITY & APPROVAL)
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Profiles are viewable by everyone"
    ON public.profiles FOR SELECT
    USING (
        auth.uid() = id
        OR public.is_admin()
        OR (
            is_active = true
            AND is_approved = true
            AND (
                (role IN ('writer', 'publishing_house') AND coalesce((privacy_settings->>'isPublicProfile')::boolean, true) = true)
                OR (role = 'reader' AND coalesce((privacy_settings->>'isPublicProfile')::boolean, false) = true)
            )
        )
    );
