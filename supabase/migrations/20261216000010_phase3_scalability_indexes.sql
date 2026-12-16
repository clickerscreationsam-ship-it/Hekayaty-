-- ============================================================================
-- HEKAYATY PHASE 3: PERFORMANCE & SCALABILITY INDEXES (MED-1)
-- Safe, idempotent composite & trigram indexes for audit_logs, profiles,
-- event_votes, engagement tables, notifications, and subscription codes.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. audit_logs composite indexes (events, voting, community overlays, editorial, expenses)
CREATE INDEX IF NOT EXISTS idx_audit_logs_type_created_id
  ON public.audit_logs (resource_type, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_type_res_created
  ON public.audit_logs (resource_type, resource_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created_id
  ON public.audit_logs (action, created_at DESC, id DESC);

-- 2. profiles composite & trigram search indexes (community discovery + username resolution)
CREATE INDEX IF NOT EXISTS idx_profiles_community_active
  ON public.profiles (role, is_active, created_at DESC, id);

CREATE INDEX IF NOT EXISTS idx_profiles_display_name_trgm
  ON public.profiles USING gin (display_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_profiles_username_trgm
  ON public.profiles USING gin (username gin_trgm_ops);

-- 3. Dedicated event_votes indexes (if table created by migration 000009)
DO $$
BEGIN
  IF to_regclass('public.event_votes') IS NOT NULL THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_event_votes_round_option ON public.event_votes (round_id, option_id)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_event_votes_user_round ON public.event_votes (user_id, round_id)';
  END IF;
END $$;

-- 4. Engagement, notifications & subscription indexes
CREATE INDEX IF NOT EXISTS idx_content_follows_type_id
  ON public.content_follows (content_type, content_id, user_id);

CREATE INDEX IF NOT EXISTS idx_content_likes_type_id
  ON public.content_likes (content_type, content_id, user_id);

CREATE INDEX IF NOT EXISTS idx_content_views_type_id_created
  ON public.content_view_events (content_type, content_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created_id
  ON public.notifications (user_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_subscription_codes_status_created
  ON public.subscription_codes (is_active, is_redeemed, created_at DESC);
