import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'wouter';
import { SEOHead } from '@/components/common/SEOHead';
import { useAppStore } from '@/stores/useAppStore';
import { api } from '@/lib/api';
import {
  Crown,
  Trophy,
  Award,
  Sparkles,
  Users,
  ArrowUpRight,
  Feather,
  Calendar,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

interface Top10Writer {
  rank: number;
  position: number;
  isTied: boolean;
  nomineeId: string;
  userId: string | null;
  displayName: string;
  username: string | null;
  avatarUrl: string | null;
  profileUrl: string | null;
  profileAvailable: boolean;
  votes: number;
  percentage: number;
}

function CeremonialGoldDustCanvas({ disabled }: { disabled: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let w = (canvas.width = canvas.offsetWidth || 1200);
    let h = (canvas.height = canvas.offsetHeight || 500);

    const onResize = () => {
      if (!canvas) return;
      w = canvas.width = canvas.offsetWidth || window.innerWidth;
      h = canvas.height = canvas.offsetHeight || 480;
    };
    window.addEventListener('resize', onResize);

    const motes = Array.from({ length: 20 }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -0.15 - Math.random() * 0.25,
      r: 1 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.22 + Math.random() * 0.45,
      color: i % 2 === 0 ? '#F5B942' : '#E1C58B',
    }));

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.phase += 0.02;
        m.x += m.vx + Math.sin(m.phase * 0.6) * 0.12;
        m.y += m.vy;
        if (m.y < -8) m.y = h + 6;
        if (m.x < -8) m.x = w + 6;
        if (m.x > w + 8) m.x = -6;

        ctx.save();
        ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(m.phase));
        ctx.fillStyle = m.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = m.color;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [disabled]);

  if (disabled) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}

function getInitials(name: string): string {
  const clean = String(name || '')
    .replace(/^(د\.|الكاتب|الاستاذة|د\s+)/i, '')
    .trim();
  return clean.charAt(0) || '★';
}

export default function CarnivalTop10Page() {
  const { language } = useAppStore();
  const isEn = language === 'en';
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<{
    published: boolean;
    publishedAt: string | null;
    eventTitle: string | null;
    roundTitle: string | null;
    totalVotes: number;
    entries: Top10Writer[];
  } | null>(null);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});

  const fetchResults = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/events/carnival/top-10', { cache: 'no-store' });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || 'تعذر تحميل النتائج الرسمية');
      }
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      setErrorMsg(err?.message || 'حدث خطأ أثناء تحميل قائمة أفضل 10 كتّاب');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, []);

  const entries = data?.entries || [];
  const top3 = entries.slice(0, 3);
  const rest7 = entries.slice(3, 10);

  // Podium desktop order: #2 (left/start in RTL), #1 (center elevated), #3 (right/end in RTL)
  // On mobile/tablet: natural #1 -> #2 -> #3 order
  const podiumOrderClass = (pos: number) => {
    if (pos === 1) return 'order-1 lg:order-2 lg:-mt-6 z-20';
    if (pos === 2) return 'order-2 lg:order-1 z-10';
    return 'order-3 lg:order-3 z-10';
  };

  return (
    <div
      className="min-h-screen bg-[#060D1A] text-white font-arabic notranslate overflow-hidden"
      dir="rtl"
      translate="no"
    >
      <SEOHead
        title={
          isEn
            ? 'THE TOP 10 Writers — Hekayaty Carnival Official Results'
            : 'أفضل 10 كتّاب في كرنفال حكاياتي | النتائج الرسمية'
        }
        description={
          isEn
            ? 'Official verified leaderboard of the Top 10 Writers of Hekayaty Carnival with direct links to each author profile.'
            : 'الإعلان الرسمي لقائمة أفضل 10 كتّاب في كرنفال حكاياتي بناءً على نتائج التصويت النهائية الموثقة.'
        }
        canonicalUrl="/carnival/top-10"
        ogType="article"
      />

      {/* ══ CEREMONIAL HERO ══ */}
      <section className="relative pt-14 pb-16 sm:pt-20 sm:pb-20 px-4 sm:px-6 lg:px-8 border-b border-[#C5A15B]/25 overflow-hidden">
        {/* Royal Burgundy + Midnight Navy + Golden Spotlight Aura */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#460C1B]/65 via-[#091224] to-[#060D1A]"
        />
        <div
          aria-hidden="true"
          className="absolute -top-36 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full blur-[160px] bg-[#D98A2B]/18 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute top-12 right-[12%] w-[260px] h-[520px] rotate-12 bg-gradient-to-b from-[#E1C58B]/15 to-transparent blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute top-12 left-[12%] w-[260px] h-[520px] -rotate-12 bg-gradient-to-b from-[#7A162E]/25 to-transparent blur-3xl pointer-events-none"
        />

        <CeremonialGoldDustCanvas disabled={prefersReducedMotion} />

        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-5">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#4E0D1E]/80 border border-[#E1C58B]/50 text-[#F5DFB0] text-xs font-black tracking-wide shadow-xl"
          >
            <Crown className="w-4 h-4 text-[#F5B942]" />
            <span>الإعلان الرسمي المعتمد — {data?.eventTitle || 'كرنفال حكاياتي'}</span>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08 }}
            className="space-y-2"
          >
            <p
              dir="ltr"
              className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-[0.14em] uppercase bg-gradient-to-b from-[#FFF7DF] via-[#E5C77D] to-[#C5A15B] bg-clip-text text-transparent drop-shadow-[0_6px_30px_rgba(197,161,91,0.38)]"
            >
              THE TOP 10
            </p>
            <h1 className="text-2xl sm:text-4xl font-black text-white">
              نخبة كتّاب كرنفال حكاياتي
            </h1>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.16 }}
            className="space-y-1.5"
          >
            <p dir="ltr" className="text-sm sm:text-base font-semibold tracking-widest text-[#E1C58B]/90">
              Ten Writers. Countless Stories. One Carnival.
            </p>
            <p className="text-xs sm:text-sm text-[#E5D7BF]/85">
              عشرة كتّاب. حكايات لا تُحصى. كرنفال واحد.
            </p>
          </motion.div>

          {data?.published && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.24 }}
              className="flex flex-wrap items-center justify-center gap-3 pt-2 text-xs text-[#D9C7A6]"
            >
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/50 border border-[#C5A15B]/30">
                <Users className="w-3.5 h-3.5 text-[#F5B942]" />
                <span>إجمالي الأصوات المعتمدة: {data.totalVotes.toLocaleString('en-US')}</span>
              </span>
              {data.publishedAt && (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/50 border border-[#C5A15B]/30">
                  <Calendar className="w-3.5 h-3.5 text-[#E1C58B]" />
                  <span>
                    تاريخ الاعتماد الرسمي:{' '}
                    {new Date(data.publishedAt).toLocaleDateString('ar-EG', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                </span>
              )}
            </motion.div>
          )}
        </div>
      </section>

      {/* ══ MAIN CONTENT AREA ══ */}
      <main className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        {loading ? (
          <div className="space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-end">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-80 rounded-3xl bg-[#0D1628]/80 border border-[#C5A15B]/20 animate-pulse"
                />
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[4, 5, 6, 7, 8, 9].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-2xl bg-[#0D1628]/65 border border-white/10 animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : errorMsg ? (
          <div className="max-w-lg mx-auto rounded-3xl border border-red-500/35 bg-[#120D14] p-8 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
            <h2 className="text-lg font-black text-white">تعذر تحميل القائمة الرسمية</h2>
            <p className="text-xs text-zinc-300">{errorMsg}</p>
            <button
              type="button"
              onClick={fetchResults}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C5A15B] text-black font-black text-xs hover:brightness-110"
            >
              <RefreshCw className="w-4 h-4" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        ) : !data?.published || entries.length === 0 ? (
          <div className="max-w-xl mx-auto rounded-3xl border border-[#C5A15B]/35 bg-gradient-to-b from-[#160D1D] to-[#0A1324] p-10 text-center space-y-5 shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-full bg-[#4E0D1E]/70 border border-[#E1C58B]/50 flex items-center justify-center">
              <Sparkles className="w-7 h-7 text-[#F5B942]" />
            </div>
            <h2 className="text-2xl font-black text-[#F5DFB0]">
              النتائج الرسمية قيد الاعتماد والإعلان
            </h2>
            <p className="text-sm text-[#D9C7A6]/85 leading-relaxed">
              لم يتم نشر القائمة النهائية لأفضل 10 كتّاب بعد. ترقّبوا الإعلان الرسمي فور اعتماد اللجنة المنظمة للنتائج الموثقة.
            </p>
            <div className="pt-2">
              <Link
                href="/events"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#C5A15B] to-[#F3DFB2] text-black font-black text-sm hover:brightness-110"
              >
                <span>استكشف فعاليات الكرنفال</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-16">
            {/* ── TOP 3 WINNERS PODIUM ── */}
            <section className="space-y-8">
              <div className="text-center space-y-2">
                <span className="text-xs font-black tracking-widest uppercase text-[#E1C58B]">
                  منصة التتويج الذهبية — TOP 3 LAUREATES
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-white">
                  أصحاب المراكز الثلاثة الأولى
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-end pt-4">
                {top3.map((writer) => {
                  const isFirst = writer.position === 1;
                  const isSecond = writer.position === 2;
                  const hasPhoto = Boolean(writer.avatarUrl && !brokenAvatars[writer.nomineeId]);

                  const frameGradient = isFirst
                    ? 'from-[#FFF0C2] via-[#E1C58B] to-[#9C6C22]'
                    : isSecond
                    ? 'from-[#F1F5F9] via-[#CBD5E1] to-[#64748B]'
                    : 'from-[#F6AD55] via-[#C07A3E] to-[#6B3713]';

                  const innerBg = isFirst
                    ? 'from-[#511122]/90 via-[#101A30] to-[#060D1A]'
                    : isSecond
                    ? 'from-[#182238] via-[#0D1627] to-[#070D19]'
                    : 'from-[#2B1715]/85 via-[#0E1628] to-[#070D19]';

                  const medalLabel = isFirst
                    ? 'المركز الأول'
                    : isSecond
                    ? 'المركز الثاني'
                    : 'المركز الثالث';

                  return (
                    <motion.article
                      key={writer.nomineeId}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: writer.position * 0.08 }}
                      className={`group relative rounded-[2rem] p-[2px] bg-gradient-to-b ${frameGradient} shadow-[0_22px_65px_rgba(0,0,0,0.85)] ${podiumOrderClass(
                        writer.position
                      )}`}
                    >
                      {isFirst && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none -inset-4 absolute rounded-[2.5rem] bg-[#D98A2B]/20 blur-2xl -z-10"
                        />
                      )}

                      <div
                        className={`relative rounded-[1.9rem] bg-gradient-to-b ${innerBg} p-6 sm:p-8 text-center flex flex-col items-center justify-between gap-5 overflow-hidden`}
                      >
                        {/* Ornamental Crest */}
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black shadow-lg ${
                              isFirst
                                ? 'bg-gradient-to-r from-[#C5A15B] to-[#FFF0C2] text-[#1A0E07]'
                                : isSecond
                                ? 'bg-gradient-to-r from-slate-200 to-slate-300 text-slate-900'
                                : 'bg-gradient-to-r from-amber-600 to-amber-500 text-white'
                            }`}
                          >
                            {isFirst ? (
                              <Crown className="w-3.5 h-3.5" />
                            ) : (
                              <Trophy className="w-3.5 h-3.5" />
                            )}
                            <span>
                              #{writer.rank} • {medalLabel}
                              {writer.isTied ? ' (تعادل)' : ''}
                            </span>
                          </span>
                        </div>

                        {/* Writer Avatar */}
                        <div className="relative">
                          <div
                            className={`relative rounded-full p-[3px] bg-gradient-to-b ${frameGradient} ${
                              isFirst ? 'w-32 h-32 sm:w-36 sm:h-36' : 'w-26 h-26 sm:w-28 sm:h-28'
                            }`}
                          >
                            <div className="w-full h-full rounded-full overflow-hidden bg-[#0A1324] flex items-center justify-center">
                              {hasPhoto ? (
                                <img
                                  src={writer.avatarUrl!}
                                  alt={writer.displayName}
                                  onError={() =>
                                    setBrokenAvatars((prev) => ({
                                      ...prev,
                                      [writer.nomineeId]: true,
                                    }))
                                  }
                                  className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                                />
                              ) : (
                                <span className="text-3xl sm:text-4xl font-black text-[#E1C58B]">
                                  {getInitials(writer.displayName)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Writer Name */}
                        <div className="space-y-1.5">
                          <h3
                            className={`font-black leading-snug ${
                              isFirst
                                ? 'text-2xl sm:text-[1.7rem] text-[#FFF5DD]'
                                : 'text-xl sm:text-2xl text-white'
                            }`}
                          >
                            {writer.displayName}
                          </h3>
                          {writer.username && !writer.username.startsWith('--') && (
                            <p dir="ltr" className="text-xs font-mono text-[#E1C58B]/80">
                              @{writer.username}
                            </p>
                          )}
                        </div>

                        {/* Verified Vote Count Box */}
                        <div className="w-full rounded-2xl bg-black/45 border border-[#C5A15B]/30 px-4 py-3 flex items-center justify-between">
                          <span className="text-xs text-[#D9C7A6]">الأصوات الموثقة</span>
                          <span
                            dir="ltr"
                            className="text-lg sm:text-xl font-black text-[#F5DFB0] tabular-nums"
                          >
                            {writer.votes.toLocaleString('en-US')}
                          </span>
                        </div>

                        {/* Profile Link Button */}
                        {writer.profileAvailable && writer.profileUrl ? (
                          <Link
                            href={writer.profileUrl}
                            className={`w-full py-3 px-5 rounded-xl font-black text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
                              isFirst
                                ? 'bg-gradient-to-r from-[#C5A15B] via-[#F3DFB2] to-[#D98A2B] text-[#1A0E07] shadow-[0_6px_24px_rgba(217,138,43,0.4)] hover:brightness-110'
                                : 'bg-white/10 hover:bg-[#C5A15B] text-white hover:text-black border border-[#C5A15B]/35'
                            }`}
                          >
                            <Feather className="w-4 h-4" />
                            <span>زيارة الملف الشخصي</span>
                            <ArrowUpRight className="w-4 h-4" />
                          </Link>
                        ) : (
                          <span className="w-full py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-zinc-400 text-xs font-semibold">
                            ملف الكاتب غير متاح عاماً
                          </span>
                        )}
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </section>

            {/* ── POSITIONS 4–10 (Royal Honor Roll Portrait Cards) ── */}
            {rest7.length > 0 && (
              <section className="space-y-8">
                <div className="text-center space-y-2">
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#E1C58B]">
                    HONOR ROLL LAUREATES • POSITIONS 4–10
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black text-white">
                    المراتب من الرابع حتى العاشر
                  </h2>
                  <p className="text-xs text-[#D9C7A6]/80">
                    تم الاحتساب من واقع السجل النهائي المعتمد للتصويت
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
                  {rest7.map((writer, idx) => {
                    const hasPhoto = Boolean(writer.avatarUrl && !brokenAvatars[writer.nomineeId]);
                    // Row 1 on lg: 4 balanced cards (col-span-3 each); Row 2 on lg: 3 balanced cards (col-span-4 each)
                    const spanCls =
                      rest7.length === 7
                        ? idx < 4
                          ? 'lg:col-span-3'
                          : 'lg:col-span-4'
                        : 'lg:col-span-4';

                    return (
                      <motion.article
                        key={writer.nomineeId}
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.18 }}
                        transition={{ duration: 0.45, delay: idx * 0.06 }}
                        className={`group relative rounded-[1.85rem] p-[1.5px] bg-gradient-to-b from-[#E1C58B]/75 via-[#C5A15B]/35 to-[#5C1124]/85 shadow-[0_18px_50px_rgba(0,0,0,0.75)] hover:-translate-y-1.5 transition-all duration-300 ${spanCls}`}
                      >
                        <div className="relative h-full rounded-[1.78rem] bg-gradient-to-b from-[#2B101C]/85 via-[#0E182D] to-[#060D1A] p-5 sm:p-6 text-center flex flex-col items-center justify-between gap-4 overflow-hidden">
                          {/* Subtle top spotlight glow */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -top-12 inset-x-4 h-28 bg-[#D98A2B]/14 blur-2xl group-hover:bg-[#E1C58B]/24 transition-colors"
                          />

                          {/* Rank Ribbon */}
                          <span className="relative inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#4E0D1E]/90 to-[#141E34]/90 border border-[#E1C58B]/50 text-[#F5DFB0] text-xs font-black shadow-md">
                            <Award className="w-3.5 h-3.5 text-[#F5B942]" />
                            <span>
                              المركز #{writer.rank}
                              {writer.isTied ? ' • تعادل' : ''}
                            </span>
                          </span>

                          {/* Large Circular Golden-Framed Avatar */}
                          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full p-[2.5px] bg-gradient-to-b from-[#FFF0C2] via-[#C5A15B] to-[#6A162B] shadow-[0_10px_28px_rgba(0,0,0,0.7)]">
                            <div className="w-full h-full rounded-full overflow-hidden bg-[#0A1324] flex items-center justify-center">
                              {hasPhoto ? (
                                <img
                                  src={writer.avatarUrl!}
                                  alt={writer.displayName}
                                  onError={() =>
                                    setBrokenAvatars((prev) => ({
                                      ...prev,
                                      [writer.nomineeId]: true,
                                    }))
                                  }
                                  className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                                />
                              ) : (
                                <span className="text-2xl sm:text-3xl font-black text-[#E1C58B]">
                                  {getInitials(writer.displayName)}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Writer Name & Clean Handle */}
                          <div className="space-y-1 w-full">
                            <h3 className="font-black text-lg sm:text-xl text-white group-hover:text-[#FFF3D1] transition-colors line-clamp-1">
                              {writer.displayName}
                            </h3>
                            {writer.username && !writer.username.startsWith('--') ? (
                              <p dir="ltr" className="text-[11px] font-mono text-[#E1C58B]/75 truncate">
                                @{writer.username}
                              </p>
                            ) : (
                              <p className="text-[11px] text-[#D9C7A6]/70">
                                من قائمة الشرف المعتمدة
                              </p>
                            )}
                          </div>

                          {/* Verified Votes Box + Share Bar */}
                          <div className="w-full rounded-2xl bg-black/45 border border-[#C5A15B]/30 px-3.5 py-2.5 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-[#D9C7A6]">الأصوات الموثقة</span>
                              <span
                                dir="ltr"
                                className="text-base font-black text-[#F5DFB0] tabular-nums"
                              >
                                {writer.votes.toLocaleString('en-US')}
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#C5A15B] to-[#F5DFB0]"
                                style={{ width: `${Math.max(writer.percentage, 6)}%` }}
                              />
                            </div>
                          </div>

                          {/* Profile Link CTA */}
                          {writer.profileAvailable && writer.profileUrl ? (
                            <Link
                              href={writer.profileUrl}
                              className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-gradient-to-r hover:from-[#C5A15B] hover:to-[#F3DFB2] text-[#F5DFB0] hover:text-[#1A0E07] border border-[#C5A15B]/35 text-xs font-black transition-all flex items-center justify-center gap-1.5"
                            >
                              <Feather className="w-3.5 h-3.5" />
                              <span>زيارة الملف الشخصي</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>
                          ) : (
                            <span className="w-full py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-zinc-400 text-xs font-semibold">
                              ملف الكاتب غير متاح عاماً
                            </span>
                          )}
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
