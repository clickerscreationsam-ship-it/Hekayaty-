-- =============================================================================
-- HEKAYATY (حكاياتي) — PHASE 1: READER PRIVACY & ATOMIC EVENT VOTES MIGRATION
-- Migration: 20261216000009_phase1_privacy_and_event_votes.sql
-- Safe & non-destructive:
--   - Preserves any explicit reader opt-ins in audit_logs (profile_community)
--   - Sets untouched reader profiles to isPublicProfile = false by default
--   - Creates normalized public.event_votes with UNIQUE(round_id, user_id)
--   - Backfills historical votes from audit_logs without deleting/altering audit_logs
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. CRIT-1: SAFE BACKFILL OF READER PRIVACY SETTINGS
-- -----------------------------------------------------------------------------
UPDATE public.profiles p
SET privacy_settings = jsonb_set(
    COALESCE(p.privacy_settings, '{}'::jsonb),
    '{isPublicProfile}',
    'false'::jsonb,
    true
)
WHERE p.role = 'reader'
  AND NOT EXISTS (
      SELECT 1
      FROM public.audit_logs al
      WHERE al.resource_type = 'profile_community'
        AND al.resource_id = p.id::text
        AND (al.metadata->'privacySettings'->>'isPublicProfile')::boolean IS TRUE
  );

-- Update signup trigger so new reader accounts default to private profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_role public.user_role := COALESCE((NEW.raw_user_meta_data->>'role')::public.user_role, 'reader'::public.user_role);
    v_is_public BOOLEAN := v_role IN ('writer', 'publishing_house');
BEGIN
    INSERT INTO public.profiles (id, email, display_name, role, privacy_settings)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
        v_role,
        jsonb_build_object(
            'isPublicProfile', v_is_public,
            'showBio', true,
            'showSocialLinks', true,
            'showReadingLists', true,
            'showCollections', true,
            'showFavoriteGenres', true,
            'showFollowers', true
        )
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        display_name = COALESCE(EXCLUDED.display_name, public.profiles.display_name);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enforce reader privacy at RLS level as well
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
                (role IN ('writer', 'publishing_house') AND COALESCE((privacy_settings->>'isPublicProfile')::boolean, true) = true)
                OR (role = 'reader' AND COALESCE((privacy_settings->>'isPublicProfile')::boolean, false) = true)
            )
        )
    );

-- -----------------------------------------------------------------------------
-- 2. HIGH-4: DEDICATED ATOMIC EVENT VOTES TABLE + RECONCILIATION
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_votes (
    id BIGSERIAL PRIMARY KEY,
    round_id TEXT NOT NULL,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    option_id TEXT NOT NULL,
    is_vote_change BOOLEAN NOT NULL DEFAULT false,
    previous_option_id TEXT,
    ip_hint TEXT,
    voted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    changed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unique_event_votes_round_user UNIQUE (round_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_event_votes_round_option
    ON public.event_votes (round_id, option_id);

CREATE INDEX IF NOT EXISTS idx_event_votes_user_id
    ON public.event_votes (user_id);

-- Backfill latest valid vote per (round_id, user_id) from historical audit_logs
-- Keeps all historical audit_logs untouched for forensic/audit integrity.
INSERT INTO public.event_votes (
    round_id,
    user_id,
    option_id,
    is_vote_change,
    previous_option_id,
    ip_hint,
    voted_at,
    changed_at,
    created_at
)
SELECT DISTINCT ON (COALESCE(resource_id, metadata->>'roundId'), user_id)
    COALESCE(resource_id, metadata->>'roundId') AS round_id,
    user_id,
    COALESCE(metadata->>'optionId', '') AS option_id,
    COALESCE((metadata->>'isVoteChange')::boolean, false) AS is_vote_change,
    metadata->>'previousOptionId' AS previous_option_id,
    metadata->>'ipHint' AS ip_hint,
    COALESCE((metadata->>'votedAt')::timestamptz, created_at) AS voted_at,
    (metadata->>'changedAt')::timestamptz AS changed_at,
    created_at
FROM public.audit_logs
WHERE resource_type = 'vote'
  AND user_id IS NOT NULL
  AND COALESCE(resource_id, metadata->>'roundId') IS NOT NULL
  AND COALESCE(metadata->>'optionId', '') <> ''
ORDER BY COALESCE(resource_id, metadata->>'roundId'), user_id, created_at DESC, id DESC
ON CONFLICT (round_id, user_id) DO NOTHING;

ALTER TABLE public.event_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own event votes" ON public.event_votes;
CREATE POLICY "Users can view own event votes"
    ON public.event_votes FOR SELECT
    USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage event votes" ON public.event_votes;
CREATE POLICY "Admins manage event votes"
    ON public.event_votes FOR ALL
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

GRANT ALL ON public.event_votes TO service_role;
GRANT SELECT ON public.event_votes TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.event_votes_id_seq TO service_role;

-- Atomic transactional vote cast / vote change RPC
CREATE OR REPLACE FUNCTION public.cast_event_vote(
    p_round_id TEXT,
    p_user_id UUID,
    p_option_id TEXT,
    p_ip_hint TEXT DEFAULT 'secure-client'
)
RETURNS JSONB AS $$
DECLARE
    v_existing RECORD;
BEGIN
    SELECT id, option_id INTO v_existing
    FROM public.event_votes
    WHERE round_id = p_round_id AND user_id = p_user_id
    FOR UPDATE;

    IF FOUND THEN
        IF v_existing.option_id = p_option_id THEN
            RETURN jsonb_build_object(
                'status', 'same_option',
                'current_option_id', v_existing.option_id
            );
        END IF;

        UPDATE public.event_votes
        SET option_id = p_option_id,
            previous_option_id = v_existing.option_id,
            is_vote_change = true,
            ip_hint = p_ip_hint,
            changed_at = timezone('utc'::text, now())
        WHERE id = v_existing.id;

        RETURN jsonb_build_object(
            'status', 'changed',
            'previous_option_id', v_existing.option_id,
            'option_id', p_option_id
        );
    END IF;

    INSERT INTO public.event_votes (
        round_id,
        user_id,
        option_id,
        is_vote_change,
        ip_hint,
        voted_at
    ) VALUES (
        p_round_id,
        p_user_id,
        p_option_id,
        false,
        p_ip_hint,
        timezone('utc'::text, now())
    );

    RETURN jsonb_build_object(
        'status', 'created',
        'option_id', p_option_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.cast_event_vote(TEXT, UUID, TEXT, TEXT) TO service_role, authenticated;
