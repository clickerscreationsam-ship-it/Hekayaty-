-- ============================================================================
-- HEKAYATY CARNIVAL: OFFICIAL TOP 10 WRITERS PUBLICATION SNAPSHOT
-- Persists the verified Top 10 snapshot with strict public/admin RLS.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.carnival_top10_publications (
  id TEXT PRIMARY KEY DEFAULT 'official-top-10',
  event_id TEXT NOT NULL,
  round_id TEXT NOT NULL,
  event_title TEXT,
  round_title TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  unpublished_at TIMESTAMPTZ,
  published_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  total_votes INTEGER NOT NULL DEFAULT 0,
  snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_carnival_top10_published
  ON public.carnival_top10_publications (is_published, published_at DESC);

ALTER TABLE public.carnival_top10_publications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view published Top 10 writers" ON public.carnival_top10_publications;
CREATE POLICY "Public can view published Top 10 writers"
  ON public.carnival_top10_publications
  FOR SELECT
  USING (is_published = true);

DROP POLICY IF EXISTS "Admins manage Top 10 writers publication" ON public.carnival_top10_publications;
CREATE POLICY "Admins manage Top 10 writers publication"
  ON public.carnival_top10_publications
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
