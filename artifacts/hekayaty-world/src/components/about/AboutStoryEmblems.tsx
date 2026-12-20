import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Sparkles, BookOpen, Compass, Users, Layers, Crown } from 'lucide-react';

export function OpenBookCrest({ isAr }: { isAr: boolean }) {
  const reduced = Boolean(useReducedMotion());
  return (
    <div
      className="relative mx-auto w-56 h-40 sm:w-64 sm:h-44 flex items-center justify-center select-none"
      aria-hidden="true"
    >
      <div className="absolute inset-0 rounded-full bg-gradient-to-b from-[#D98A2B]/25 via-[#6D1329]/20 to-transparent blur-2xl" />
      <motion.svg
        viewBox="0 0 240 160"
        className="relative w-full h-full drop-shadow-[0_12px_32px_rgba(217,138,43,0.35)]"
        initial={reduced ? false : { opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8 }}
      >
        <defs>
          <linearGradient id="goldLeaf" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF4D6" />
            <stop offset="50%" stopColor="#E1C58B" />
            <stop offset="100%" stopColor="#B8873D" />
          </linearGradient>
          <linearGradient id="burgundySpine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7D1831" />
            <stop offset="100%" stopColor="#3B0B17" />
          </linearGradient>
          <radialGradient id="bookGlow" cx="50%" cy="35%" r="50%">
            <stop offset="0%" stopColor="#F5B942" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#F5B942" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Magical Glow Above Book */}
        <circle cx="120" cy="52" r="56" fill="url(#bookGlow)" />

        {/* Left & Right Open Pages */}
        <path
          d="M28 118 C65 104, 98 106, 120 124 L120 66 C98 52, 62 54, 34 68 Z"
          fill="#0F192E"
          stroke="url(#goldLeaf)"
          strokeWidth="2"
        />
        <path
          d="M212 118 C175 104, 142 106, 120 124 L120 66 C142 52, 178 54, 206 68 Z"
          fill="#111C33"
          stroke="url(#goldLeaf)"
          strokeWidth="2"
        />

        {/* Subtle Engraved Page Lines */}
        <path d="M48 80 Q82 72 108 82" stroke="#E1C58B" strokeOpacity="0.35" strokeWidth="1.2" fill="none" />
        <path d="M46 92 Q82 84 108 94" stroke="#E1C58B" strokeOpacity="0.25" strokeWidth="1.2" fill="none" />
        <path d="M192 80 Q158 72 132 82" stroke="#E1C58B" strokeOpacity="0.35" strokeWidth="1.2" fill="none" />
        <path d="M194 92 Q158 84 132 94" stroke="#E1C58B" strokeOpacity="0.25" strokeWidth="1.2" fill="none" />

        {/* Burgundy Leather Cover Underlay */}
        <path
          d="M20 124 Q120 138 220 124 L212 134 Q120 148 28 134 Z"
          fill="url(#burgundySpine)"
          stroke="url(#goldLeaf)"
          strokeWidth="1.3"
        />

        {/* Rising Constellation Arc */}
        <path
          d="M84 54 Q120 20 156 54"
          stroke="url(#goldLeaf)"
          strokeWidth="1.2"
          strokeDasharray="3 4"
          fill="none"
          opacity="0.85"
        />
        <circle cx="120" cy="34" r="4.5" fill="#FFF3D1" />
        <circle cx="96" cy="44" r="2.2" fill="#E1C58B" />
        <circle cx="144" cy="44" r="2.2" fill="#E1C58B" />
      </motion.svg>
      <span className="sr-only">
        {isAr ? 'كتاب مفتوح مضيء يرمز لبداية حكاية حكاياتي' : 'Illuminated open book emblem'}
      </span>
    </div>
  );
}

export function ChapterVisual({
  chapterIndex,
  isAr,
}: {
  chapterIndex: number;
  isAr: boolean;
}) {
  if (chapterIndex === 0) {
    // Chapter 01 — Single Dream Spark
    return (
      <div className="relative h-44 sm:h-52 rounded-2xl border border-[#C5A15B]/30 bg-gradient-to-br from-[#3A0B18]/70 via-[#0C162B] to-[#060D1A] flex flex-col items-center justify-center p-5 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(245,185,66,0.22),transparent_65%)]" />
        <div className="relative w-16 h-16 rounded-full border-2 border-[#E1C58B]/70 bg-[#4E0D1E]/70 flex items-center justify-center shadow-[0_0_35px_rgba(245,185,66,0.35)]">
          <BookOpen className="w-7 h-7 text-[#FFF3D1]" />
        </div>
        <span className="relative mt-3 text-[11px] font-bold tracking-widest uppercase text-[#E1C58B]">
          {isAr ? 'الشرارة الأولى • MN' : 'THE FIRST SPARK • MN'}
        </span>
      </div>
    );
  }

  if (chapterIndex === 1) {
    // Chapter 02 — Shared Vision (2024 – 2025 Milestone)
    return (
      <div className="relative h-44 sm:h-52 rounded-2xl border border-[#C5A15B]/30 bg-gradient-to-br from-[#0F1B33] via-[#0B1426] to-[#2D0B17]/70 flex flex-col items-center justify-center p-5 overflow-hidden">
        <div className="flex items-center gap-5 relative z-10">
          <div className="w-14 h-14 rounded-full border border-[#E1C58B]/70 bg-[#14223D] flex items-center justify-center font-black text-[#F5DFB0] shadow-[0_0_25px_rgba(225,197,139,0.25)]">
            MN
          </div>
          <div className="w-14 h-[2px] bg-gradient-to-r from-[#E1C58B] via-[#FFF3D1] to-[#E1C58B] shadow-[0_0_12px_#F5B942]" />
          <div className="w-14 h-14 rounded-full border border-[#E1C58B]/70 bg-[#4E0D1E]/80 flex items-center justify-center font-black text-[#F5DFB0] shadow-[0_0_25px_rgba(217,138,43,0.3)]">
            AH
          </div>
        </div>
        <div className="mt-4 px-3.5 py-1 rounded-full bg-black/50 border border-[#C5A15B]/35 text-[11px] font-mono text-[#F5DFB0]">
          2024 — 2025
        </div>
      </div>
    );
  }

  if (chapterIndex === 2) {
    // Chapter 03 — Three Symbolic Lights (MN + AH + SS)
    return (
      <div className="relative h-44 sm:h-52 rounded-2xl border border-[#C5A15B]/35 bg-gradient-to-br from-[#4E0D1E]/65 via-[#0E182D] to-[#060D1A] flex flex-col items-center justify-center p-5 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(217,138,43,0.2),transparent_70%)]" />
        <div className="relative flex items-center justify-center gap-4">
          {['MN', 'AH', 'SS'].map((init, idx) => (
            <div key={init} className="flex flex-col items-center gap-1.5">
              <div
                className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full border flex items-center justify-center font-black text-sm shadow-xl ${
                  idx === 2
                    ? 'border-[#F5B942] bg-[#5E1427] text-[#FFF4D6] shadow-[0_0_28px_rgba(245,185,66,0.4)]'
                    : 'border-[#E1C58B]/60 bg-[#12203A] text-[#F5DFB0]'
                }`}
              >
                {init}
              </div>
            </div>
          ))}
        </div>
        <span className="relative mt-3 text-[11px] font-bold tracking-widest uppercase text-[#E1C58B]">
          {isAr ? 'نقطة التحول وبداية حقبة جديدة' : 'THE TURNING POINT • NEW ERA'}
        </span>
      </div>
    );
  }

  if (chapterIndex === 3) {
    // Chapter 04 — Interconnected Team Constellation
    return (
      <div className="relative h-44 sm:h-52 rounded-2xl border border-[#C5A15B]/30 bg-gradient-to-br from-[#0A1428] via-[#171222] to-[#3B0D1B]/65 flex flex-col items-center justify-center p-5 overflow-hidden">
        <div className="relative flex items-center justify-center">
          <div className="w-24 h-24 rounded-full border border-dashed border-[#E1C58B]/40 flex items-center justify-center">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#C5A15B]/30 to-[#4E0D1E]/80 border border-[#F5DFB0]/70 flex items-center justify-center">
              <Users className="w-6 h-6 text-[#FFF3D1]" />
            </div>
          </div>
          <span className="absolute -top-1 right-1 w-3 h-3 rounded-full bg-[#F5B942] shadow-[0_0_10px_#F5B942]" />
          <span className="absolute bottom-1 -left-2 w-2.5 h-2.5 rounded-full bg-[#E1C58B] shadow-[0_0_8px_#E1C58B]" />
          <span className="absolute top-6 -right-4 w-2 h-2 rounded-full bg-[#FFF3D1]" />
          <span className="absolute -bottom-2 right-5 w-2.5 h-2.5 rounded-full bg-[#D98A2B]" />
        </div>
        <span className="relative mt-3 text-[11px] font-bold tracking-widest uppercase text-[#E1C58B]">
          {isAr ? 'روح الفريق والتعاون' : 'COLLABORATIVE TEAMWORK'}
        </span>
      </div>
    );
  }

  if (chapterIndex === 4) {
    // Chapter 05 — Multiple Fictional Worlds Emerging from Central Storytelling Universe
    return (
      <div className="relative h-44 sm:h-52 rounded-2xl border border-[#C5A15B]/35 bg-gradient-to-br from-[#101B33] via-[#1A1022] to-[#080F1E] flex flex-col items-center justify-center p-5 overflow-hidden">
        <div className="relative flex items-center justify-center">
          <div className="w-28 h-28 rounded-full border border-[#C5A15B]/30 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#6D1329] to-[#13203B] border border-[#F5DFB0]/70 flex items-center justify-center shadow-[0_0_30px_rgba(217,138,43,0.3)]">
              <Layers className="w-6 h-6 text-[#F5DFB0]" />
            </div>
          </div>
          <span className="absolute -top-2 left-2 px-2 py-0.5 rounded-full bg-[#091224] border border-[#C5A15B]/40 text-[9px] font-bold text-[#E1C58B]">
            {isAr ? 'روايات' : 'Stories'}
          </span>
          <span className="absolute -bottom-2 left-0 px-2 py-0.5 rounded-full bg-[#091224] border border-[#C5A15B]/40 text-[9px] font-bold text-[#E1C58B]">
            {isAr ? 'شخصيات' : 'Characters'}
          </span>
          <span className="absolute top-3 -right-7 px-2 py-0.5 rounded-full bg-[#4E0D1E] border border-[#F5B942]/40 text-[9px] font-bold text-[#FFF3D1]">
            {isAr ? 'عوالم' : 'Worlds'}
          </span>
        </div>
        <span className="relative mt-4 text-[11px] font-bold tracking-widest uppercase text-[#E1C58B]">
          {isAr ? 'منظومة قصصية متكاملة' : 'INTEGRATED STORYTELLING ECOSYSTEM'}
        </span>
      </div>
    );
  }

  // Chapter 06 — Open Horizon & Ongoing Journey
  return (
    <div className="relative h-44 sm:h-52 rounded-2xl border border-[#E1C58B]/45 bg-gradient-to-b from-[#4E0D1E]/65 via-[#131E36] to-[#060D1A] flex flex-col items-center justify-center p-5 overflow-hidden">
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#D98A2B]/20 to-transparent" />
      <div className="relative w-16 h-16 rounded-full border border-[#F5DFB0]/70 bg-gradient-to-b from-[#6D1329]/80 to-[#0B1426] flex items-center justify-center shadow-[0_0_32px_rgba(245,185,66,0.35)]">
        <Compass className="w-7 h-7 text-[#FFF3D1]" />
      </div>
      <div className="relative mt-3 flex items-center gap-1.5 text-[11px] font-bold text-[#F5DFB0]">
        <Sparkles className="w-3.5 h-3.5 text-[#F5B942]" />
        <span>{isAr ? 'الرحلة لا تزال في بدايتها' : 'THE HORIZON IS STILL UNFOLDING'}</span>
      </div>
    </div>
  );
}

export function LeaderMonogramCrest({
  initials,
  accent,
}: {
  initials: 'MN' | 'AH' | 'SS';
  accent: 'gold' | 'burgundy' | 'amber';
}) {
  const ring =
    accent === 'gold'
      ? 'from-[#FFF3D1] via-[#E1C58B] to-[#9C6C22]'
      : accent === 'burgundy'
      ? 'from-[#E1C58B] via-[#8F243F] to-[#4E0D1E]'
      : 'from-[#F5B942] via-[#D98A2B] to-[#7A162E]';

  return (
    <div className="relative mx-auto w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center">
      <div
        aria-hidden="true"
        className="absolute -inset-2 rounded-full bg-[#D98A2B]/20 blur-xl"
      />
      <div className={`relative w-full h-full rounded-full p-[2.5px] bg-gradient-to-b ${ring} shadow-2xl`}>
        <div className="w-full h-full rounded-full bg-gradient-to-b from-[#1A0E1B] via-[#0B1426] to-[#060D1A] flex flex-col items-center justify-center border border-white/10">
          <Crown className="w-3.5 h-3.5 text-[#E1C58B]/75 mb-0.5" />
          <span
            dir="ltr"
            className="text-2xl sm:text-3xl font-black tracking-[0.14em] bg-gradient-to-b from-[#FFF7DF] via-[#E1C58B] to-[#C5A15B] bg-clip-text text-transparent"
          >
            {initials}
          </span>
        </div>
      </div>
    </div>
  );
}
