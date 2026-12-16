export type HeroEventThemePreset =
  | 'carnival'
  | 'awards'
  | 'competition'
  | 'festival'
  | 'announcement';

export type HeroEventPublishStatus = 'draft' | 'published';

export type HeroEventComputedPhase =
  | 'disabled'
  | 'draft'
  | 'scheduled'
  | 'live'
  | 'expired';

export interface HeroEventRecord {
  id: string;
  enabled: boolean;
  publish_status: HeroEventPublishStatus;
  title_ar: string;
  title_en?: string | null;
  announcement_badge?: string | null;
  description_ar?: string | null;
  theme_preset: HeroEventThemePreset;
  poster_url?: string | null;
  mobile_poster_url?: string | null;
  start_at: string;
  end_at: string;
  cta_label: string;
  destination_url: string;
  linked_event_id?: string | null;
  updated_at: string;
  updated_by?: string | null;
}

export interface PublicHeroEventPayload {
  active: boolean;
  phase: 'none' | 'scheduled' | 'live' | 'expired';
  serverNow: string;
  msUntilStart: number;
  msUntilEnd: number;
  event: {
    id: string;
    title_ar: string;
    title_en: string | null;
    announcement_badge: string | null;
    description_ar: string | null;
    theme_preset: HeroEventThemePreset;
    poster_url: string | null;
    mobile_poster_url: string | null;
    start_at: string;
    end_at: string;
    cta_label: string;
    destination_url: string;
    linked_event_id: string | null;
  } | null;
}

const VALID_THEMES = new Set<HeroEventThemePreset>([
  'carnival',
  'awards',
  'competition',
  'festival',
  'announcement',
]);

export function sanitizeSafeHeroUrl(raw: unknown, allowRelative = true): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Block javascript:, data:, vbscript:, etc.
  if (trimmed.startsWith('//')) return null;
  if (allowRelative && trimmed.startsWith('/')) {
    return trimmed.slice(0, 500);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 800);
    }
    return null;
  } catch {
    return null;
  }
}

export function validateAndNormalizeHeroInput(body: any, existingId?: string): {
  valid: boolean;
  error?: string;
  normalized?: Omit<HeroEventRecord, 'updated_by'>;
} {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'بيانات الإعلان غير صالحة.' };
  }

  const titleAr = String(body.title_ar || '').trim();
  if (!titleAr || titleAr.length < 2) {
    return { valid: false, error: 'عنوان الحدث بالعربية مطلوب (حرفان على الأقل).' };
  }

  const startRaw = body.start_at;
  const endRaw = body.end_at;
  const startMs = Date.parse(String(startRaw || ''));
  const endMs = Date.parse(String(endRaw || ''));

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return { valid: false, error: 'تاريخ ووقت بداية ونهاية الحدث غير صالحين.' };
  }
  if (endMs <= startMs) {
    return { valid: false, error: 'يجب أن يكون موعد انتهاء الحدث بعد موعد بدايته.' };
  }

  const rawTheme = String(body.theme_preset || 'carnival').toLowerCase() as HeroEventThemePreset;
  const themePreset: HeroEventThemePreset = VALID_THEMES.has(rawTheme) ? rawTheme : 'carnival';

  const publishStatus: HeroEventPublishStatus =
    body.publish_status === 'published' ? 'published' : 'draft';

  const posterRaw = body.poster_url ? String(body.poster_url).trim() : '';
  const posterUrl = posterRaw ? sanitizeSafeHeroUrl(posterRaw, true) : null;
  if (posterRaw && !posterUrl) {
    return { valid: false, error: 'رابط صورة الخلفية/البوستر غير صالح.' };
  }

  const mobileRaw = body.mobile_poster_url ? String(body.mobile_poster_url).trim() : '';
  const mobilePosterUrl = mobileRaw ? sanitizeSafeHeroUrl(mobileRaw, true) : null;
  if (mobileRaw && !mobilePosterUrl) {
    return { valid: false, error: 'رابط صورة الموبايل غير صالح.' };
  }

  const destRaw = String(body.destination_url || '/events').trim();
  const destUrl = sanitizeSafeHeroUrl(destRaw, true);
  if (!destUrl) {
    return { valid: false, error: 'رابط الوجهة غير صالح.' };
  }

  const id =
    (existingId && String(existingId).trim()) ||
    (body.id && String(body.id).trim()) ||
    `hero-${Date.now()}`;

  return {
    valid: true,
    normalized: {
      id,
      enabled: Boolean(body.enabled),
      publish_status: publishStatus,
      title_ar: titleAr.slice(0, 140),
      title_en: body.title_en ? String(body.title_en).trim().slice(0, 140) : null,
      announcement_badge: body.announcement_badge
        ? String(body.announcement_badge).trim().slice(0, 60)
        : null,
      description_ar: body.description_ar
        ? String(body.description_ar).trim().slice(0, 450)
        : null,
      theme_preset: themePreset,
      poster_url: posterUrl,
      mobile_poster_url: mobilePosterUrl,
      start_at: new Date(startMs).toISOString(),
      end_at: new Date(endMs).toISOString(),
      cta_label: String(body.cta_label || 'اكتشف الفعالية').trim().slice(0, 60) || 'اكتشف الفعالية',
      destination_url: destUrl,
      linked_event_id: body.linked_event_id ? String(body.linked_event_id).trim().slice(0, 120) : null,
      updated_at: new Date().toISOString(),
    },
  };
}

export function computeHeroEventPhase(
  record: HeroEventRecord,
  serverNowMs: number
): HeroEventComputedPhase {
  if (!record.enabled) return 'disabled';
  if (record.publish_status !== 'published') return 'draft';

  const startMs = Date.parse(record.start_at);
  const endMs = Date.parse(record.end_at);

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return 'expired';
  }
  if (serverNowMs >= endMs) return 'expired';
  if (serverNowMs < startMs) return 'scheduled';
  return 'live';
}

export function selectAuthoritativeHeroEvent(
  records: HeroEventRecord[],
  serverNowMs: number = Date.now()
): PublicHeroEventPayload {
  const serverNow = new Date(serverNowMs).toISOString();

  // Only consider enabled + published records; pick newest updated_at deterministically
  const candidates = (records || [])
    .filter((r) => r && r.enabled && r.publish_status === 'published')
    .sort((a, b) => {
      const ta = Date.parse(b.updated_at || '') || 0;
      const tb = Date.parse(a.updated_at || '') || 0;
      if (ta !== tb) return ta - tb;
      return String(b.id).localeCompare(String(a.id));
    });

  for (const candidate of candidates) {
    const phase = computeHeroEventPhase(candidate, serverNowMs);
    if (phase === 'scheduled' || phase === 'live') {
      const startMs = Date.parse(candidate.start_at);
      const endMs = Date.parse(candidate.end_at);
      return {
        active: true,
        phase,
        serverNow,
        msUntilStart: Math.max(0, startMs - serverNowMs),
        msUntilEnd: Math.max(0, endMs - serverNowMs),
        event: {
          id: candidate.id,
          title_ar: candidate.title_ar,
          title_en: candidate.title_en || null,
          announcement_badge: candidate.announcement_badge || null,
          description_ar: candidate.description_ar || null,
          theme_preset: candidate.theme_preset || 'carnival',
          poster_url: candidate.poster_url || null,
          mobile_poster_url: candidate.mobile_poster_url || null,
          start_at: candidate.start_at,
          end_at: candidate.end_at,
          cta_label: candidate.cta_label || 'اكتشف الفعالية',
          destination_url: candidate.destination_url || '/events',
          linked_event_id: candidate.linked_event_id || null,
        },
      };
    }
  }

  return {
    active: false,
    phase: candidates.length > 0 ? 'expired' : 'none',
    serverNow,
    msUntilStart: 0,
    msUntilEnd: 0,
    event: null,
  };
}
