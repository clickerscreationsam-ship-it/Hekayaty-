import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Link } from 'wouter';
import {
  Sparkles,
  Calendar,
  ArrowUpRight,
  BookOpen,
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
    burgundyWash: string;
    rayColor: string;
    Icon: React.ElementType;
  }
> = {
  carnival: {
    labelAr: 'الكرنفال السنوي الكبير',
    defaultBadgeAr: 'قريباً في حكاياتي',
    defaultBadgeEn: 'COMING SOON',
    burgundyWash: 'from-[#4E0D1E]/75 via-[#091224]/85 to-[#060D1A]',
    rayColor: 'rgba(217, 138, 43, 0.24)',
    Icon: Crown,
  },
  awards: {
    labelAr: 'حفل جوائز حكاياتي',
    defaultBadgeAr: 'ليلة التتويج الكبرى',
    defaultBadgeEn: 'AWARDS NIGHT',
    burgundyWash: 'from-[#5A1220]/75 via-[#0A1326]/85 to-[#060D1A]',
    rayColor: 'rgba(225, 197, 139, 0.28)',
    Icon: Trophy,
  },
  competition: {
    labelAr: 'المسابقة الأدبية الكبرى',
    defaultBadgeAr: 'منافسة مرتقبة',
    defaultBadgeEn: 'GRAND CONTEST',
    burgundyWash: 'from-[#44101E]/70 via-[#081526]/85 to-[#060D1A]',
    rayColor: 'rgba(245, 185, 66, 0.22)',
    Icon: Flame,
  },
  festival: {
    labelAr: 'مهرجان حكاياتي الثقافي',
    defaultBadgeAr: 'موسم احتفالي خاص',
    defaultBadgeEn: 'GRAND FESTIVAL',
    burgundyWash: 'from-[#521426]/70 via-[#0B1629]/85 to-[#060D1A]',
    rayColor: 'rgba(197, 161, 91, 0.26)',
    Icon: Sparkles,
  },
  announcement: {
    labelAr: 'إعلان رسمي هام',
    defaultBadgeAr: 'إعلان استثنائي',
    defaultBadgeEn: 'SPECIAL EVENT',
    burgundyWash: 'from-[#3B101B]/65 via-[#091529]/85 to-[#060D1A]',
    rayColor: 'rgba(225, 197, 139, 0.22)',
    Icon: Megaphone,
  },
};

const DEFAULT_CARNIVAL_ARTWORK =
  'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1600&q=80';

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

function GoldenParticlesCanvas({ disabled }: { disabled: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = (canvas.width = canvas.offsetWidth || 1200);
    let height = (canvas.height = canvas.offsetHeight || 680);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth || window.innerWidth;
      height = canvas.height = canvas.offsetHeight || 640;
    };
    window.addEventListener('resize', handleResize);

    // Subtle luxury gold dust + slow ceremonial gold-leaf confetti (capped at 26 particles for smooth GPU/CPU)
    const particles = Array.from({ length: 26 }, (_, i) => {
      const isFoil = i % 4 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.28,
        vy: isFoil ? 0.22 + Math.random() * 0.35 : -0.18 - Math.random() * 0.28,
        size: isFoil ? 2.4 + Math.random() * 2.4 : 1.1 + Math.random() * 1.9,
        alpha: 0.22 + Math.random() * 0.52,
        phase: Math.random() * Math.PI * 2,
        isFoil,
        color: i % 3 === 0 ? '#F5B942' : i % 2 === 0 ? '#E1C58B' : '#C5A15B',
      };
    });

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.phase += 0.025;
        p.x += p.vx + Math.sin(p.phase * 0.7) * 0.14;
        p.y += p.vy;

        if (p.y < -12) p.y = height + 10;
        if (p.y > height + 12) p.y = -10;
        if (p.x < -12) p.x = width + 10;
        if (p.x > width + 12) p.x = -10;

        const twinkle = 0.65 + 0.35 * Math.sin(p.phase);
        ctx.save();
        ctx.globalAlpha = p.alpha * twinkle;
        ctx.fillStyle = p.color;

        if (p.isFoil) {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.phase * 0.8);
          ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.shadowBlur = 10;
          ctx.shadowColor = p.color;
          ctx.fill();
        }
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
      className="absolute inset-0 w-full h-full pointer-events-none z-[2]"
    />
  );
}

function CountdownUnit({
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
      className={`relative rounded-2xl px-2.5 py-3 sm:px-3.5 sm:py-4 text-center border backdrop-blur-xl transition-all overflow-hidden ${
        highlight
          ? 'bg-gradient-to-b from-[#521222]/80 to-[#0B1426]/95 border-[#E1C58B]/55 shadow-[0_0_24px_rgba(217,138,43,0.3)]'
          : 'bg-[#091224]/85 border-[#C5A15B]/30 shadow-[0_10px_28px_rgba(0,0,0,0.55)]'
      }`}
    >
      {/* Top metallic hairline */}
      <div className="absolute inset-x-3 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#F5DFB0]/70 to-transparent" />
      <div className="relative h-8 sm:h-10 flex items-center justify-center overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={formatted}
            initial={reducedMotion ? false : { y: -12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reducedMotion ? undefined : { y: 12, opacity: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight tabular-nums bg-gradient-to-b from-[#FFF3D6] via-[#E1C58B] to-[#C5A15B] bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(197,161,91,0.35)]"
            dir="ltr"
          >
            {formatted}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="mt-1 block text-[10px] sm:text-xs font-bold text-[#D9C7A6]/85">
        {label}
      </span>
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

  // Anchor authoritative server timestamp using monotonic performance.now()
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
      ? 'الحدث مباشر الآن • احتفال حكاياتي'
      : event.announcement_badge?.trim() || theme.defaultBadgeAr;
  const subEnglishBadge =
    phase === 'live' ? 'LIVE NOW' : event.title_en?.trim() || theme.defaultBadgeEn;

  const posterSrc = event.poster_url || DEFAULT_CARNIVAL_ARTWORK;
  const formattedStartDate = Number.isFinite(startMs)
    ? new Date(startMs).toLocaleString('ar-EG', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const isExternalDest = /^https?:\/\//i.test(event.destination_url || '');

  return (
    <motion.div
      key={`grand-hero-${event.id}`}
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
      className="relative w-full min-h-[calc(100vh-5rem)] flex items-center overflow-hidden py-10 sm:py-16 lg:py-20 bg-[#060D1A]"
    >
      {/* 1. Layered Atmospheric Background Poster */}
      <div className="absolute inset-0 z-0">
        <picture>
          {event.mobile_poster_url && (
            <source media="(max-width: 640px)" srcSet={event.mobile_poster_url} />
          )}
          <img
            src={posterSrc}
            alt={event.title_ar}
            className="w-full h-full object-cover object-center opacity-50 scale-[1.03]"
          />
        </picture>

        {/* Royal Burgundy + Midnight Navy Cinematic Vignette */}
        <div className={`absolute inset-0 bg-gradient-to-br ${theme.burgundyWash}`} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060D1A] via-[#060D1A]/55 to-[#060D1A]/70" />

        {/* Dramatic Dual Golden Spotlights */}
        <motion.div
          aria-hidden="true"
          animate={
            prefersReducedMotion
              ? undefined
              : { opacity: [0.35, 0.58, 0.35], rotate: [-18, -14, -18] }
          }
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-44 right-[8%] w-[360px] sm:w-[520px] h-[900px] pointer-events-none blur-3xl origin-top"
          style={{
            background: `linear-gradient(180deg, ${theme.rayColor} 0%, rgba(197,161,91,0.06) 55%, transparent 100%)`,
          }}
        />
        <motion.div
          aria-hidden="true"
          animate={
            prefersReducedMotion
              ? undefined
              : { opacity: [0.28, 0.5, 0.28], rotate: [20, 16, 20] }
          }
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-44 left-[10%] w-[320px] sm:w-[460px] h-[860px] pointer-events-none blur-3xl origin-top"
          style={{
            background: `linear-gradient(180deg, rgba(139,26,53,0.34) 0%, ${theme.rayColor} 45%, transparent 100%)`,
          }}
        />

        {/* Ambient Golden Center Halo */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 68% 55% at 50% 42%, rgba(217,138,43,0.14) 0%, rgba(92,17,36,0.12) 48%, transparent 78%)',
          }}
        />
      </div>

      {/* 2. Golden Floating Motes & Confetti */}
      <GoldenParticlesCanvas disabled={prefersReducedMotion} />

      {/* 3. Main Ceremonial Stage Container */}
      <div className="relative z-10 w-full max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-[2rem] border border-[#C5A15B]/35 bg-[#060D1A]/50 backdrop-blur-xl p-6 sm:p-10 lg:p-14 shadow-[0_25px_90px_rgba(0,0,0,0.82)] overflow-hidden">
          {/* Ornamental Antique-Gold Corner Filigree */}
          <div className="pointer-events-none absolute top-3 right-3 w-7 h-7 border-t-2 border-r-2 border-[#E1C58B]/70 rounded-tr-xl" />
          <div className="pointer-events-none absolute top-3 left-3 w-7 h-7 border-t-2 border-l-2 border-[#E1C58B]/70 rounded-tl-xl" />
          <div className="pointer-events-none absolute bottom-3 right-3 w-7 h-7 border-b-2 border-r-2 border-[#E1C58B]/70 rounded-br-xl" />
          <div className="pointer-events-none absolute bottom-3 left-3 w-7 h-7 border-b-2 border-l-2 border-[#E1C58B]/70 rounded-bl-xl" />
          <div className="pointer-events-none absolute inset-x-12 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#F5DFB0]/70 to-transparent" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* RIGHT COLUMN IN RTL: Monumental Typography, Badge, Schedule, CTA */}
            <div className="lg:col-span-7 space-y-6 text-right">
              {/* Top Pill Badges */}
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm font-black tracking-wide border shadow-lg ${
                    phase === 'live'
                      ? 'bg-gradient-to-r from-[#7A162E] to-[#9E213C] border-[#F5B942]/80 text-[#FFF5DD] shadow-[0_0_24px_rgba(158,33,60,0.6)]'
                      : 'bg-gradient-to-r from-[#4A0E1C]/90 to-[#141F35]/90 border-[#E1C58B]/60 text-[#F5DFB0]'
                  }`}
                >
                  {phase === 'live' ? (
                    <Radio className={`w-3.5 h-3.5 text-[#F5B942] ${prefersReducedMotion ? '' : 'animate-pulse'}`} />
                  ) : (
                    <Sparkles className={`w-3.5 h-3.5 text-[#F5B942] ${prefersReducedMotion ? '' : 'animate-pulse'}`} />
                  )}
                  <span>{badgeLabel}</span>
                  <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-[0.18em] text-[#E1C58B]/85 border-r border-[#E1C58B]/30 pr-2 mr-1">
                    {subEnglishBadge}
                  </span>
                </span>

                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/50 border border-[#C5A15B]/30 text-[#E1C58B] text-xs font-bold">
                  <ThemeIcon className="w-3.5 h-3.5 text-[#D98A2B]" />
                  <span>{theme.labelAr}</span>
                </span>
              </div>

              {/* Monumental Event Title */}
              <h1 className="text-3xl sm:text-5xl lg:text-[3.55rem] font-black leading-[1.16] tracking-tight text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.95)]">
                <span className="bg-gradient-to-l from-[#FFF8E6] via-[#F3DFB2] to-[#C5A15B] bg-clip-text text-transparent">
                  {event.title_ar}
                </span>
              </h1>

              {/* Description */}
              {event.description_ar && (
                <p className="text-sm sm:text-lg text-[#EAE2D3]/90 max-w-2xl leading-relaxed font-medium drop-shadow">
                  {event.description_ar}
                </p>
              )}

              {/* Authoritative Date Pill */}
              {formattedStartDate && (
                <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#D9C7A6]">
                  <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0A1324]/85 border border-[#C5A15B]/25">
                    <Calendar className="w-4 h-4 text-[#E1C58B]" />
                    <span>
                      {phase === 'live' ? 'انطلقت الفعالية في:' : 'الموعد الرسمي للانطلاق:'}{' '}
                      <strong className="text-white">{formattedStartDate}</strong>
                    </span>
                  </span>
                </div>
              )}

              {/* Primary CTA + Secondary Normal Escape */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                {isExternalDest ? (
                  <a
                    href={event.destination_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative inline-flex items-center gap-2.5 px-7 py-4 rounded-2xl font-black text-sm sm:text-base text-[#1A0E07] bg-gradient-to-r from-[#C5A15B] via-[#F3DFB2] to-[#D98A2B] shadow-[0_10px_40px_rgba(217,138,43,0.45)] hover:shadow-[0_12px_48px_rgba(245,185,66,0.65)] hover:scale-[1.03] transition-all"
                  >
                    <span>{event.cta_label || 'اكتشف الفعالية'}</span>
                    <ArrowUpRight className="w-4 h-4 stroke-[2.5] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-transform" />
                  </a>
                ) : (
                  <Link
                    href={event.destination_url || '/events'}
                    className="group relative inline-flex items-center gap-2.5 px-7 py-4 rounded-2xl font-black text-sm sm:text-base text-[#1A0E07] bg-gradient-to-r from-[#C5A15B] via-[#F3DFB2] to-[#D98A2B] shadow-[0_10px_40px_rgba(217,138,43,0.45)] hover:shadow-[0_12px_48px_rgba(245,185,66,0.65)] hover:scale-[1.03] transition-all"
                  >
                    <span>{event.cta_label || 'اكتشف الفعالية'}</span>
                    <ArrowUpRight className="w-4 h-4 stroke-[2.5] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                )}

                <Link
                  href="/comics"
                  className="inline-flex items-center gap-2 px-5 py-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/20 hover:border-[#C5A15B]/60 text-white font-bold text-sm transition-all backdrop-blur-md"
                >
                  <BookOpen className="w-4 h-4 text-[#E1C58B]" />
                  <span>استكشف المكتبة</span>
                </Link>
              </div>
            </div>

            {/* LEFT COLUMN IN RTL: Visual Centerpiece Poster + Animated Countdown / LIVE Crest */}
            <div className="lg:col-span-5 space-y-5">
              {/* Ornamental Framed Poster Showcase */}
              <div className="relative mx-auto max-w-md rounded-3xl p-[2px] bg-gradient-to-br from-[#F5DFB0] via-[#C5A15B]/60 to-[#5C1124] shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
                <div className="relative aspect-[16/10] sm:aspect-[16/10] rounded-[22px] overflow-hidden bg-[#091224]">
                  <img
                    src={posterSrc}
                    alt={event.title_ar}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060D1A]/85 via-transparent to-transparent" />
                  <div className="absolute bottom-3 right-4 left-4 flex items-center justify-between text-[11px] font-bold text-[#F5DFB0]">
                    <span className="inline-flex items-center gap-1.5 bg-black/65 backdrop-blur-md px-3 py-1 rounded-full border border-[#C5A15B]/35">
                      <ThemeIcon className="w-3.5 h-3.5 text-[#F5B942]" />
                      <span>{theme.labelAr}</span>
                    </span>
                    <span className="bg-black/65 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/15 font-mono text-[10px] text-[#E1C58B]">
                      HEKAYATY
                    </span>
                  </div>
                </div>
              </div>

              {/* Seamless Animated Transition Between Scheduled Countdown and Live Event Crest */}
              <AnimatePresence mode="wait">
                {phase === 'scheduled' ? (
                  <motion.div
                    key="countdown-stage"
                    initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.4 }}
                    className="mx-auto max-w-md rounded-3xl bg-[#070F1F]/85 border border-[#C5A15B]/35 p-4 sm:p-5 backdrop-blur-xl shadow-2xl space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-[#E1C58B]">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#F5B942]" />
                        <span>العد التنازلي لانطلاق الحدث</span>
                      </span>
                      <span className="text-[10px] font-mono tracking-widest text-[#C5A15B]/80 uppercase">
                        COUNTDOWN
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
                      <CountdownUnit
                        value={countdownToStart.days}
                        label="يوم"
                        reducedMotion={prefersReducedMotion}
                      />
                      <CountdownUnit
                        value={countdownToStart.hours}
                        label="ساعة"
                        reducedMotion={prefersReducedMotion}
                      />
                      <CountdownUnit
                        value={countdownToStart.minutes}
                        label="دقيقة"
                        reducedMotion={prefersReducedMotion}
                      />
                      <CountdownUnit
                        value={countdownToStart.seconds}
                        label="ثانية"
                        highlight
                        reducedMotion={prefersReducedMotion}
                      />
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="live-stage"
                    initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.5 }}
                    className="mx-auto max-w-md rounded-3xl bg-gradient-to-br from-[#5A1123]/90 via-[#161D33]/95 to-[#091121] border border-[#F5B942]/60 p-5 sm:p-6 shadow-[0_0_45px_rgba(197,161,91,0.3)] space-y-3 text-center"
                  >
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#7A162E] border border-[#F5B942]/70 text-[#FFF5DD] text-xs font-black mx-auto">
                      <span
                        className={`w-2.5 h-2.5 rounded-full bg-[#F5B942] ${
                          prefersReducedMotion ? '' : 'animate-ping'
                        }`}
                      />
                      <span>الحدث مفتوح ومباشر الآن</span>
                    </div>

                    <h3 className="text-lg sm:text-xl font-black text-[#F5DFB0]">
                      انطلق الاحتفال الكبير في حكاياتي!
                    </h3>

                    <p className="text-xs text-[#E5D7BF]/85">
                      ينتهي خلال{' '}
                      <strong className="font-mono text-[#F5B942]" dir="ltr">
                        {countdownToEnd.days > 0 ? `${countdownToEnd.days}d ` : ''}
                        {padTwo(countdownToEnd.hours)}:{padTwo(countdownToEnd.minutes)}:{padTwo(countdownToEnd.seconds)}
                      </strong>
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
