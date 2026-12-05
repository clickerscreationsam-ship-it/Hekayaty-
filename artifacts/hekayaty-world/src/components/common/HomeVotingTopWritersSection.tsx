import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'wouter';
import { Crown, Feather, Vote, ChevronLeft, Users, Award, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';

export function HomeVotingTopWritersSection() {
  const [round, setRound] = useState<any | null>(null);
  const [topWriters, setTopWriters] = useState<any[]>([]);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getVotingSpotlight()
      .then((res) => {
        setRound(res?.round || null);
        setTopWriters(Array.isArray(res?.topWriters) ? res.topWriters : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading || !round || topWriters.length === 0) return null;

  const rankStyles = [
    {
      badge: '🥇 المركز الأول',
      border: 'border-[#C5A15B]/80 ring-1 ring-[#C5A15B]/35 shadow-[0_12px_40px_rgba(197,161,91,0.22)]',
      pill: 'bg-gradient-to-r from-[#C5A15B] to-[#F3DC9B] text-black',
      bar: 'from-[#C5A15B] via-[#E5C77D] to-amber-300',
      glow: 'from-[#C5A15B]/20 via-[#101C33] to-[#080F1D]',
    },
    {
      badge: '🥈 المركز الثاني',
      border: 'border-slate-300/45 hover:border-slate-200/70 shadow-[0_8px_28px_rgba(148,163,184,0.12)]',
      pill: 'bg-gradient-to-r from-slate-200 to-zinc-300 text-slate-900',
      bar: 'from-slate-300 to-zinc-400',
      glow: 'from-slate-400/12 via-[#0F192D] to-[#080F1D]',
    },
    {
      badge: '🥉 المركز الثالث',
      border: 'border-amber-600/50 hover:border-amber-500/75 shadow-[0_8px_28px_rgba(180,83,9,0.12)]',
      pill: 'bg-gradient-to-r from-amber-600 to-amber-500 text-white',
      bar: 'from-amber-600 to-amber-400',
      glow: 'from-amber-700/15 via-[#0F192D] to-[#080F1D]',
    },
    {
      badge: '#4 في الصدارة',
      border: 'border-[#087C7B]/40 hover:border-[#119B98]/70',
      pill: 'bg-[#087C7B]/85 text-white border border-teal-400/30',
      bar: 'from-[#087C7B] to-teal-400',
      glow: 'from-[#087C7B]/12 via-[#0F192D] to-[#080F1D]',
    },
    {
      badge: '#5 في الصدارة',
      border: 'border-purple-500/35 hover:border-purple-400/70',
      pill: 'bg-purple-600/85 text-white border border-purple-400/30',
      bar: 'from-purple-500 to-indigo-400',
      glow: 'from-purple-600/12 via-[#0F192D] to-[#080F1D]',
    },
  ];

  return (
    <section
      className="relative py-16 px-4 sm:px-6 lg:px-8 overflow-hidden bg-gradient-to-b from-[#070D19] via-[#0B1426] to-[#070D19] border-y border-[#C5A15B]/20 font-arabic notranslate"
      dir="rtl"
      translate="no"
    >
      {/* Subtle Ambient Gold & Teal Aura */}
      <div className="absolute -top-24 right-1/4 w-[520px] h-[360px] bg-[#C5A15B]/8 rounded-full blur-[160px] pointer-events-none" />
      <div className="absolute -bottom-24 left-1/4 w-[480px] h-[340px] bg-[#087C7B]/10 rounded-full blur-[160px] pointer-events-none" />

      <div className="max-w-[1400px] mx-auto relative z-10 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-white/10 pb-7">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#C5A15B]/15 border border-[#C5A15B]/35 text-[#E1C58B] text-xs font-black">
              <Crown className="w-3.5 h-3.5 text-[#C5A15B]" />
              <span>أقلام في الصدارة — نخبة تصويت الجمهور</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white leading-tight tracking-tight">
              فرسان الكلمة:{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-l from-[#E5C77D] via-[#C5A15B] to-[#F3DC9B]">
                أبرز 5 كتّاب بالتصويت
              </span>
            </h2>

            <p className="text-xs sm:text-sm text-zinc-300 max-w-2xl leading-relaxed flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[#E1C58B] font-bold">
                <Feather className="w-3.5 h-3.5" />
                {round.title_ar}
              </span>
              <span className="text-zinc-500">•</span>
              <span className="text-zinc-400">{round.eventTitle}</span>
              <span className="text-zinc-500">•</span>
              <span className="inline-flex items-center gap-1 text-emerald-300 font-mono text-xs bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded-full">
                <Users className="w-3 h-3" />
                {round.totalVotes || 0} صوت موثق
              </span>
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <Link
              href={`/voting/${round.id}`}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#C5A15B] to-[#E5C77D] hover:brightness-105 text-black font-black text-xs sm:text-sm shadow-[0_8px_28px_rgba(197,161,91,0.3)] hover:scale-[1.03] transition-all flex items-center gap-2"
            >
              <Vote className="w-4 h-4" />
              <span>شارك بصوتك ({round.totalNominees} مرشحين)</span>
              <ChevronLeft className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* 5 Elegant Writer Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5 items-stretch">
          {topWriters.map((writer, idx) => {
            const style = rankStyles[idx] || rankStyles[3];
            const isLeader = idx === 0;
            const hasPhoto = Boolean(writer.avatarUrl && !brokenAvatars[writer.id]);
            const initialLetter =
              String(writer.name || '')
                .replace(/^(د\.|الكاتب|د\s+)/i, '')
                .trim()
                .charAt(0) || String(idx + 1);

            return (
              <motion.div
                key={writer.id || idx}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.06 }}
                className={`group relative rounded-3xl overflow-hidden border bg-gradient-to-b ${style.glow} ${style.border} transition-all duration-300 hover:-translate-y-1.5 flex flex-col justify-between ${
                  isLeader ? 'col-span-2 lg:col-span-1 lg:-translate-y-1.5' : ''
                }`}
              >
                {/* Top Decorative Crest Line */}
                <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#C5A15B]/70 to-transparent opacity-60 group-hover:opacity-100 transition-opacity z-20" />

                {/* Writer Portrait Frame */}
                <div
                  className={`relative w-full overflow-hidden bg-[#070E1A] ${
                    isLeader ? 'aspect-[16/10] sm:aspect-[4/5]' : 'aspect-[4/5]'
                  }`}
                >
                  {hasPhoto ? (
                    <img
                      src={writer.avatarUrl}
                      alt={writer.name}
                      onError={() =>
                        setBrokenAvatars((prev) => ({ ...prev, [writer.id]: true }))
                      }
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700"
                    />
                  ) : (
                    <div className="w-full h-full relative flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#131F36] via-[#0D1628] to-[#070D19]">
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(197,161,91,0.16),transparent_65%)]" />
                      <div
                        className={`relative w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 flex items-center justify-center text-2xl sm:text-3xl font-black shadow-2xl ${
                          isLeader
                            ? 'bg-[#C5A15B]/20 border-[#C5A15B] text-[#F3DC9B]'
                            : 'bg-white/[0.04] border-white/20 text-[#E1C58B]'
                        }`}
                      >
                        {initialLetter}
                      </div>
                      <span className="relative mt-2.5 text-[10px] text-zinc-400 flex items-center gap-1 font-semibold">
                        <Sparkles className="w-3 h-3 text-[#C5A15B]" />
                        <span>مبدع حكاياتي</span>
                      </span>
                    </div>
                  )}

                  {/* Bottom gradient fade */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#080F1D] via-[#080F1D]/20 to-black/30 pointer-events-none" />

                  {/* Rank Medal */}
                  <div className="absolute top-3 right-3 z-10">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-black shadow-lg ${style.pill}`}
                    >
                      {style.badge}
                    </span>
                  </div>

                  {/* Live Votes Pill */}
                  <div className="absolute top-3 left-3 z-10">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-black/75 backdrop-blur-md text-white border border-white/15">
                      {writer.votes} صوت
                    </span>
                  </div>
                </div>

                {/* Writer Details & Actions */}
                <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <h3 className="font-black text-sm sm:text-base text-white group-hover:text-[#E1C58B] transition-colors line-clamp-1">
                      {writer.name}
                    </h3>

                    {writer.description ? (
                      <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">
                        {writer.description}
                      </p>
                    ) : (
                      <p className="text-[11px] text-zinc-400/80 flex items-center gap-1">
                        <Award className="w-3 h-3 text-[#C5A15B] shrink-0" />
                        <span>مرشح رسمي في {round.title_ar}</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-white/10">
                    {/* Percentage bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                        <span>نسبة التأييد</span>
                        <span className="text-[#E1C58B] font-bold">{writer.percentage}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-black/60 overflow-hidden border border-white/5">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${style.bar} transition-all duration-700`}
                          style={{ width: `${Math.max(writer.percentage, writer.votes > 0 ? 6 : 0)}%` }}
                        />
                      </div>
                    </div>

                    {/* Links */}
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                      <Link
                        href={`/voting/${round.id}`}
                        className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-[#C5A15B] text-white hover:text-black transition-all flex items-center gap-1"
                      >
                        <Vote className="w-3 h-3" />
                        <span>صوّت</span>
                      </Link>
                      {writer.userId && (
                        <Link
                          href={`/profile/${writer.userId}`}
                          className="text-[#E1C58B] hover:underline truncate"
                        >
                          الملف الشخصي ↗
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
