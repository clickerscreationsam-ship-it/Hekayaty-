import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Link } from 'wouter';
import {
  Sparkles,
  Calendar,
  ArrowUpRight,
  Crown,
  Trophy,
  Flame,
  Megaphone,
  Radio,
  Clock,
} from 'lucide-react';

export type HeroThemePreset = 'carnival' | 'awards' | 'competition' | 'festival' | 'announcement';

export interface HeroEventPublicData {
  id: string;
  title_ar: string;
  title_en?: string | null;
  announcement_badge?: string | null;
  description_ar?: string | null;
  theme_preset?: HeroThemePreset;
  poster_url?: string | null;
  mobile_poster_url?: string | null;
  start_at: string;
  end_at: string;
  cta_label: string;
  destination_url: string;
  linked_event_id?: string | null;
}

interface GrandCarnivalHeroProps {
  event: HeroEventPublicData;
  serverNow: string;
  onExpired?: () => void;
  previewMode?: boolean;
  forcedPreviewPhase?: 'scheduled' | 'live';
}

const THEME_CONFIG: Record<
  HeroThemePreset,
  {
    labelAr: string;
    defaultBadgeAr: string;
    defaultBadgeEn: string;
    Icon: React.ElementType;
  }
> = {
  carnival: {
    labelAr: 'كرنفال حكاياتي',
    defaultBadgeAr: 'قريباً في حكاياتي',
    defaultBadgeEn: 'COMING SOON',
    Icon: Crown,
  },
  awards: {
    labelAr: 'حفل الجوائز',
    defaultBadgeAr: 'ليلة التتويج',
    defaultBadgeEn: 'AWARDS NIGHT',
    Icon: Trophy,
  },
  competition: {
    labelAr: 'مسابقة كبرى',
    defaultBadgeAr: 'منافسة مرتقبة',
    defaultBadgeEn: 'CONTEST',
    Icon: Flame,
  },
  festival: {
    labelAr: 'مهرجان ثقافي',
    defaultBadgeAr: 'موسم احتفالي',
    defaultBadgeEn: 'FESTIVAL',
    Icon: Sparkles,
  },
  announcement: {
    labelAr: 'إعلان خاص',
    defaultBadgeAr: 'حدث مرتقب',
    defaultBadgeEn: 'SPECIAL',
    Icon: Megaphone,
  },
};

const DEFAULT_CARNIVAL_ARTWORK =
  'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80';

function splitRemaining(ms: number) {
  const safe = Math.max(0, ms);
  const days = Math.floor(safe / 86_400_000);
  const hours = Math.floor((safe % 86_400_000) / 3_600_000);
  const minutes = Math.floor((safe % 3_600_000) / 60_000);
  const seconds = Math.floor((safe % 60_000) / 1000);
  return { days, hours, minutes, seconds };
}

function padTwo(n: number) {
  return String(n).padStart(2, '0');
}

function MiniCardSparklesCanvas({ disabled }: { disabled: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = (canvas.width = canvas.offsetWidth || 380);
    let height = (canvas.height = canvas.offsetHeight || 420);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth || 380;
      height = canvas.height = canvas.offsetHeight || 420;
    };
    window.addEventListener('resize', handleResize);

    // Lightweight <= 14 golden dust motes inside card
    const particles = Array.from({ length: 14 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.22,
      vy: i % 3 === 0 ? 0.2 : -0.2 - Math.random() * 0.2,
      size: 1 + Math.random() * 1.7,
      alpha: 0.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      color: i % 2 === 0 ? '#F5B942' : '#E1C58B',
    }));

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.phase += 0.03;
        p.x += p.vx + Math.sin(p.phase * 0.7) * 0.1;
        p.y += p.vy;
        if (p.y < -8) p.y = height + 6;
        if (p.y > height + 8) p.y = -6;
        if (p.x < -8) p.x = width + 6;
        if (p.x > width + 8) p.x = -6;

        ctx.save();
        ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(p.phase));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.shadowBlur = 8;
        ctx.shadowColor = p.color;
        ctx.fill();
        ctx.restore();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [disabled]);

  if (disabled) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none z-[1]"
    />
  );
}

function CompactCountdownCell({
  value,
  label,
  highlight = false,
  reducedMotion = false,
}: {
  value: number;
  label: string;
  highlight?: boolean;
  reducedMotion?: boolean;
}) {
  const formatted = padTwo(value);
  return (
    <div
      className={`rounded-xl py-2 px-1.5 text-center border backdrop-blur-md overflow-hidden ${
        highlight
          ? 'bg-gradient-to-b from-[#5A1224]/85 to-[#0A1324]/95 border-[#F5B942]/60 shadow-[0_0_16px_rgba(217,138,43,0.3)]'
          : 'bg-[#081020]/90 border-[#C5A15B]/30'
      }`}
    >
      <div className="h-6 flex items-center justify-center overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={formatted}
            initial={reducedMotion ? false : { y: -8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reducedMotion ? undefined : { y: 8, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="text-lg sm:text-xl font-black tabular-nums bg-gradient-to-b from-[#FFF4D6] via-[#E1C58B] to-[#C5A15B] bg-clip-text text-transparent"
            dir="ltr"
          >
            {formatted}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="block text-[9px] font-bold text-[#D9C7A6]/85 mt-0.5">{label}</span>
    </div>
  );
}

export function GrandCarnivalHero({
  event,
  serverNow,
  onExpired,
  previewMode = false,
  forcedPreviewPhase,
}: GrandCarnivalHeroProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const serverEpochAnchor = useMemo(() => {
    const parsed = Date.parse(serverNow);
    return Number.isFinite(parsed) ? parsed : Date.now();
  }, [serverNow]);
  const perfAnchorRef = useRef<number>(typeof performance !== 'undefined' ? performance.now() : 0);

  useEffect(() => {
    perfAnchorRef.current = typeof performance !== 'undefined' ? performance.now() : 0;
  }, [serverEpochAnchor]);

  const [authoritativeNowMs, setAuthoritativeNowMs] = useState<number>(serverEpochAnchor);
  const expiredNotifiedRef = useRef(false);

  useEffect(() => {
    expiredNotifiedRef.current = false;
    setAuthoritativeNowMs(serverEpochAnchor);

    const tick = () => {
      const elapsed =
        typeof performance !== 'undefined' ? Math.max(0, performance.now() - perfAnchorRef.current) : 0;
      const nowMs = serverEpochAnchor + elapsed;
      setAuthoritativeNowMs(nowMs);

      const endMs = Date.parse(event.end_at);
      if (!previewMode && Number.isFinite(endMs) && nowMs >= endMs && !expiredNotifiedRef.current) {
        expiredNotifiedRef.current = true;
        onExpired?.();
      }
    };

    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [serverEpochAnchor, event.end_at, event.id, previewMode, onExpired]);

  const startMs = Date.parse(event.start_at);
  const endMs = Date.parse(event.end_at);

  const phase: 'scheduled' | 'live' = forcedPreviewPhase
    ? forcedPreviewPhase
    : Number.isFinite(startMs) && authoritativeNowMs < startMs
    ? 'scheduled'
    : 'live';

  const msRemainingToStart =
    forcedPreviewPhase === 'scheduled'
      ? Math.max(120_000, Number.isFinite(startMs) ? startMs - authoritativeNowMs : 86_400_000)
      : Math.max(0, startMs - authoritativeNowMs);
  const msRemainingToEnd =
    forcedPreviewPhase === 'live'
      ? Math.max(3600_000, Number.isFinite(endMs) ? endMs - authoritativeNowMs : 7200_000)
      : Math.max(0, endMs - authoritativeNowMs);

  const countdownToStart = splitRemaining(msRemainingToStart);
  const countdownToEnd = splitRemaining(msRemainingToEnd);

  const themeKey: HeroThemePreset =
    event.theme_preset && THEME_CONFIG[event.theme_preset] ? event.theme_preset : 'carnival';
  const theme = THEME_CONFIG[themeKey];
  const ThemeIcon = theme.Icon;

  const badgeLabel =
    phase === 'live'
      ? 'مباشر الآن'
      : event.announcement_badge?.trim() || theme.defaultBadgeAr;
  const subEnglishBadge =
    phase === 'live' ? 'LIVE' : event.title_en?.trim() || theme.defaultBadgeEn;

  const posterSrc = event.poster_url || DEFAULT_CARNIVAL_ARTWORK;
  const formattedDate = Number.isFinite(startMs)
    ? new Date(startMs).toLocaleDateString('ar-EG', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const isExternalDest = /^https?:\/\//i.test(event.destination_url || '');

  return (
    <motion.aside
      key={`grand-hero-card-${event.id}`}
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.96 }}
      transition={{ duration: 0.55, ease: 'easeOut' }}
      className="relative w-full max-w-[380px] rounded-[1.5rem] p-[1.5px] bg-gradient-to-br from-[#F5DFB0]/85 via-[#C5A15B]/55 to-[#5C1124]/90 shadow-[0_18px_55px_rgba(0,0,0,0.82)] text-right"
      dir="rtl"
    >
      {/* Subtle Golden Ambient Halo Behind Card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 rounded-[2rem] blur-2xl opacity-45"
        style={{
          background:
            'radial-gradient(circle at 50% 25%, rgba(217,138,43,0.45), rgba(92,17,36,0.35) 60%, transparent 80%)',
        }}
      />

      <div className="relative rounded-[1.4rem] overflow-hidden bg-gradient-to-b from-[#130C1A]/95 via-[#091224]/95 to-[#060D1A]/98 backdrop-blur-xl">
        <MiniCardSparklesCanvas disabled={prefersReducedMotion} />

        {/* Ornamental Corner Hairlines */}
        <div className="pointer-events-none absolute top-2 right-2 w-4 h-4 border-t border-r border-[#E1C58B]/70 rounded-tr-md z-10" />
        <div className="pointer-events-none absolute top-2 left-2 w-4 h-4 border-t border-l border-[#E1C58B]/70 rounded-tl-md z-10" />

        {/* Compact Poster Header */}
        <div className="relative h-32 sm:h-36 overflow-hidden">
          <picture>
            {event.mobile_poster_url && (
              <source media="(max-width: 640px)" srcSet={event.mobile_poster_url} />
            )}
            <img
              src={posterSrc}
              alt={event.title_ar}
              className="w-full h-full object-cover object-center"
            />
          </picture>
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1221] via-[#0B1221]/40 to-[#4E0D1E]/35" />

          {/* Floating Status Pill & Category */}
          <div className="absolute top-2.5 right-3 left-3 flex items-center justify-between gap-2 z-10">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black border shadow-lg backdrop-blur-md ${
                phase === 'live'
                  ? 'bg-[#7A162E]/90 border-[#F5B942]/80 text-[#FFF5DD]'
                  : 'bg-[#091224]/85 border-[#E1C58B]/60 text-[#F5DFB0]'
              }`}
            >
              {phase === 'live' ? (
                <Radio className={`w-3 h-3 text-[#F5B942] ${prefersReducedMotion ? '' : 'animate-pulse'}`} />
              ) : (
                <Sparkles className={`w-3 h-3 text-[#F5B942] ${prefersReducedMotion ? '' : 'animate-pulse'}`} />
              )}
              <span>{badgeLabel}</span>
              <span className="text-[9px] font-mono uppercase opacity-80 border-r border-white/25 pr-1.5">
                {subEnglishBadge}
              </span>
            </span>

            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 border border-[#C5A15B]/35 text-[#E1C58B] text-[10px] font-bold backdrop-blur-md">
              <ThemeIcon className="w-3 h-3 text-[#D98A2B]" />
              <span>{theme.labelAr}</span>
            </span>
          </div>
        </div>

        {/* Card Body */}
        <div className="relative z-10 p-4 sm:p-5 space-y-3.5">
          <div className="space-y-1.5">
            <h2 className="text-lg sm:text-xl font-black leading-snug bg-gradient-to-l from-[#FFF8E6] via-[#F3DFB2] to-[#C5A15B] bg-clip-text text-transparent">
              {event.title_ar}
            </h2>

            {event.description_ar && (
              <p className="text-xs text-[#E5D7BF]/85 leading-relaxed line-clamp-2">
                {event.description_ar}
              </p>
            )}
          </div>

          {/* Date Stamp */}
          {formattedDate && (
            <div className="flex items-center gap-1.5 text-[11px] text-[#D9C7A6]/90">
              <Calendar className="w-3.5 h-3.5 text-[#E1C58B] shrink-0" />
              <span>
                {phase === 'live' ? 'بدأ:' : 'ينطلق:'}{' '}
                <strong className="text-white">{formattedDate}</strong>
              </span>
            </div>
          )}

          {/* Countdown OR Live Indicator */}
          <AnimatePresence mode="wait">
            {phase === 'scheduled' ? (
              <motion.div
                key="mini-countdown"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.3 }}
                className="space-y-2"
              >
                <div className="flex items-center justify-between text-[10px] font-bold text-[#E1C58B]/90">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#F5B942]" />
                    <span>العد التنازلي للانطلاق</span>
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  <CompactCountdownCell value={countdownToStart.days} label="يوم" reducedMotion={prefersReducedMotion} />
                  <CompactCountdownCell value={countdownToStart.hours} label="ساعة" reducedMotion={prefersReducedMotion} />
                  <CompactCountdownCell value={countdownToStart.minutes} label="دقيقة" reducedMotion={prefersReducedMotion} />
                  <CompactCountdownCell
                    value={countdownToStart.seconds}
                    label="ثانية"
                    highlight
                    reducedMotion={prefersReducedMotion}
                  />
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="mini-live"
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.35 }}
                className="rounded-xl bg-gradient-to-r from-[#5A1123]/85 via-[#181B30]/90 to-[#0B1324] border border-[#F5B942]/55 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full bg-[#F5B942] shrink-0 ${
                      prefersReducedMotion ? '' : 'animate-ping'
                    }`}
                  />
                  <span className="text-xs font-black text-[#FFF3D6]">الحدث مباشر الآن!</span>
                </div>
                <span className="text-[11px] font-mono text-[#F5B942]" dir="ltr">
                  {countdownToEnd.days > 0 ? `${countdownToEnd.days}d ` : ''}
                  {padTwo(countdownToEnd.hours)}:{padTwo(countdownToEnd.minutes)}:{padTwo(countdownToEnd.seconds)}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Compact Primary Gold CTA */}
          {isExternalDest ? (
            <a
              href={event.destination_url}
              target="_blank"
              rel="noopener noreferrer"
              className="group w-full py-2.5 px-4 rounded-xl font-black text-xs sm:text-sm text-[#1A0E07] bg-gradient-to-r from-[#C5A15B] via-[#F3DFB2] to-[#D98A2B] shadow-[0_6px_22px_rgba(217,138,43,0.4)] hover:brightness-110 transition-all flex items-center justify-center gap-1.5"
            >
              <span>{event.cta_label || 'اكتشف الفعالية'}</span>
              <ArrowUpRight className="w-4 h-4 stroke-[2.5] group-hover:-translate-y-0.5 transition-transform" />
            </a>
          ) : (
            <Link
              href={event.destination_url || '/events'}
              className="group w-full py-2.5 px-4 rounded-xl font-black text-xs sm:text-sm text-[#1A0E07] bg-gradient-to-r from-[#C5A15B] via-[#F3DFB2] to-[#D98A2B] shadow-[0_6px_22px_rgba(217,138,43,0.4)] hover:brightness-110 transition-all flex items-center justify-center gap-1.5"
            >
              <span>{event.cta_label || 'اكتشف الفعالية'}</span>
              <ArrowUpRight className="w-4 h-4 stroke-[2.5] group-hover:-translate-y-0.5 transition-transform" />
            </Link>
          )}
        </div>
      </div>
    </motion.aside>
  );
}
