-- ============================================================================
-- HEKAYATY GRAND CARNIVAL HOMEPAGE HERO EVENTS
-- Dedicated relational store with strict single-active constraint & RLS.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.homepage_hero_events (
  id TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT false,
  publish_status TEXT NOT NULL DEFAULT 'draft' CHECK (publish_status IN ('draft', 'published')),
  title_ar TEXT NOT NULL,
  title_en TEXT,
  announcement_badge TEXT,
  description_ar TEXT,
  theme_preset TEXT NOT NULL DEFAULT 'carnival'
    CHECK (theme_preset IN ('carnival', 'awards', 'competition', 'festival', 'announcement')),
  poster_url TEXT,
  mobile_poster_url TEXT,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  cta_label TEXT NOT NULL DEFAULT 'اكتشف الفعالية',
  destination_url TEXT NOT NULL DEFAULT '/events',
  linked_event_id TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT chk_hero_event_window CHECK (end_at > start_at)
);

-- Enforce at most ONE enabled + published hero announcement at any time
CREATE UNIQUE INDEX IF NOT EXISTS idx_homepage_hero_single_active
  ON public.homepage_hero_events ((1))
  WHERE enabled = true AND publish_status = 'published';

CREATE INDEX IF NOT EXISTS idx_homepage_hero_updated
  ON public.homepage_hero_events (updated_at DESC, id DESC);

ALTER TABLE public.homepage_hero_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active published hero event" ON public.homepage_hero_events;
CREATE POLICY "Public can view active published hero event"
  ON public.homepage_hero_events
  FOR SELECT
  USING (
    enabled = true
    AND publish_status = 'published'
    AND end_at > timezone('utc'::text, now())
  );

DROP POLICY IF EXISTS "Admins manage homepage hero events" ON public.homepage_hero_events;
CREATE POLICY "Admins manage homepage hero events"
  ON public.homepage_hero_events
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );
