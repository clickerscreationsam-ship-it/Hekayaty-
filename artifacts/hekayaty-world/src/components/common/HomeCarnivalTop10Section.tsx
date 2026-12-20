import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'wouter';
import { Crown, Trophy, ArrowUpRight, Sparkles, Award } from 'lucide-react';
import { api } from '@/lib/api';

function getInitial(name: string): string {
  return (
    String(name || '')
      .replace(/^(د\.|الكاتب|د\s+)/i, '')
      .trim()
      .charAt(0) || '★'
  );
}

export function HomeCarnivalTop10Section() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [data, setData] = useState<{
    published: boolean;
    eventTitle: string | null;
    roundTitle: string | null;
    totalVotes: number;
    entries: any[];
  } | null>(null);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});

  useEffect(() => {
    api
      .getPublishedCarnivalTop10()
      .then((res) => {
        if (res?.published && Array.isArray(res.entries) && res.entries.length > 0) {
          setData(res);
        } else {
          setData(null);
        }
      })
      .catch(() => setData(null));
  }, []);

  if (!data || !data.published || data.entries.length === 0) {
    return null;
  }

  const top3 = data.entries.slice(0, 3);
  const rest = data.entries.slice(3, 10);

  return (
    <section
      className="relative py-16 px-4 sm:px-6 lg:px-8 overflow-hidden bg-gradient-to-b from-[#160A13] via-[#091224] to-[#060D1A] border-y border-[#C5A15B]/35 font-arabic notranslate"
      dir="rtl"
      translate="no"
    >
      {/* Royal Burgundy & Magical Amber Atmospheric Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[700px] h-[360px] rounded-full bg-[#D98A2B]/14 blur-[150px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-12 w-[420px] h-[300px] rounded-full bg-[#6D1329]/25 blur-[140px]"
      />

      <div className="max-w-[1340px] mx-auto relative z-10 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#C5A15B]/20 pb-7">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#4E0D1E]/85 border border-[#E1C58B]/55 text-[#F5DFB0] text-xs font-black shadow-lg">
              <Crown className="w-3.5 h-3.5 text-[#F5B942]" />
              <span>الإعلان الرسمي المعتمد • {data.eventTitle || 'كرنفال حكاياتي'}</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white leading-tight">
              أفضل 10 كتّاب في{' '}
              <span className="bg-gradient-to-l from-[#FFF3D1] via-[#E5C77D] to-[#C5A15B] bg-clip-text text-transparent">
                كرنفال حكاياتي
              </span>
            </h2>

            <p className="text-xs sm:text-sm text-[#E5D7BF]/85 max-w-2xl leading-relaxed">
              عشرة كتّاب حصدوا ثقة القرّاء في النتائج النهائية المعتمدة — تعرّف على المتوجين بالمراكز الذهبية وبقية قائمة الشرف.
            </p>
          </div>

          <Link
            href="/carnival/top-10"
            className="shrink-0 inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-[#C5A15B] via-[#F3DFB2] to-[#D98A2B] text-[#1A0E07] font-black text-sm shadow-[0_10px_32px_rgba(217,138,43,0.4)] hover:scale-[1.03] transition-all"
          >
            <Sparkles className="w-4 h-4" />
            <span>استكشف أفضل 10 كتّاب</span>
            <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
          </Link>
        </div>

        {/* Top 3 Distinct Royal Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 items-stretch">
          {top3.map((writer: any, idx: number) => {
            const isFirst = idx === 0;
            const hasPhoto = Boolean(writer.avatarUrl && !brokenAvatars[writer.nomineeId]);
            return (
              <motion.div
                key={writer.nomineeId}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                className={`group rounded-3xl border p-5 sm:p-6 flex flex-col justify-between gap-4 transition-all hover:-translate-y-1 ${
                  isFirst
                    ? 'bg-gradient-to-b from-[#4E0D1E]/75 via-[#111B30] to-[#08101F] border-[#E1C58B]/75 shadow-[0_14px_45px_rgba(217,138,43,0.22)]'
                    : 'bg-gradient-to-b from-[#161D32]/90 to-[#091121] border-[#C5A15B]/35 hover:border-[#C5A15B]/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black ${
                      isFirst
                        ? 'bg-gradient-to-r from-[#C5A15B] to-[#FFF0C2] text-black'
                        : 'bg-white/10 text-[#F5DFB0] border border-[#C5A15B]/30'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>
                      المركز #{writer.rank}
                      {writer.isTied ? ' (تعادل)' : ''}
                    </span>
                  </span>
                  <span dir="ltr" className="text-xs font-mono font-bold text-[#E1C58B]">
                    {Number(writer.votes || 0).toLocaleString('en-US')} votes
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full p-[2px] bg-gradient-to-b from-[#F5DFB0] to-[#6E172E] shrink-0">
                    <div className="w-full h-full rounded-full overflow-hidden bg-[#0A1324] flex items-center justify-center">
                      {hasPhoto ? (
                        <img
                          src={writer.avatarUrl}
                          alt={writer.displayName}
                          onError={() =>
                            setBrokenAvatars((prev) => ({ ...prev, [writer.nomineeId]: true }))
                          }
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <span className="text-xl font-black text-[#E1C58B]">
                          {getInitial(writer.displayName)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-black text-base sm:text-lg text-white truncate">
                      {writer.displayName}
                    </h3>
                    <p className="text-xs text-[#D9C7A6]/80">
                      {writer.votes.toLocaleString('en-US')} صوت موثق
                    </p>
                  </div>
                </div>

                {writer.profileAvailable && writer.profileUrl ? (
                  <Link
                    href={writer.profileUrl}
                    className="w-full py-2.5 px-4 rounded-xl bg-white/8 hover:bg-[#C5A15B] text-[#F5DFB0] hover:text-black border border-[#C5A15B]/30 text-xs font-black transition-all flex items-center justify-center gap-1.5"
                  >
                    <span>زيارة ملف الكاتب</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <Link
                    href="/carnival/top-10"
                    className="w-full py-2.5 px-4 rounded-xl bg-white/5 text-zinc-300 text-xs font-bold text-center hover:bg-white/10"
                  >
                    عرض في قائمة التتويج
                  </Link>
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Royal Honor Roll Mini-Cards for Remaining Ranked Writers (4–10) */}
        {rest.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs px-1">
              <span className="font-black text-[#E1C58B] flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#D98A2B]" />
                <span>المراكز من الرابع حتى العاشر في القائمة المعتمدة</span>
              </span>
              <Link href="/carnival/top-10" className="text-[#F5DFB0] hover:underline font-bold">
                استكشاف لوحة الشرف كاملة ↗
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {rest.map((w: any) => {
                const hasMiniPhoto = Boolean(w.avatarUrl && !brokenAvatars[w.nomineeId]);
                return (
                  <Link
                    key={w.nomineeId}
                    href={w.profileAvailable && w.profileUrl ? w.profileUrl : '/carnival/top-10'}
                    className="group rounded-2xl border border-[#C5A15B]/30 hover:border-[#E1C58B]/75 bg-gradient-to-b from-[#2A101B]/65 via-[#0E182D] to-[#070D19] p-3.5 text-center flex flex-col items-center justify-between gap-2.5 transition-all hover:-translate-y-1 shadow-lg"
                  >
                    <span className="px-2.5 py-0.5 rounded-full bg-[#4E0D1E]/90 border border-[#C5A15B]/45 text-[10px] font-black text-[#F5DFB0]">
                      #{w.rank}
                    </span>

                    <div className="w-14 h-14 rounded-full p-[2px] bg-gradient-to-b from-[#E1C58B] to-[#6E172E] shrink-0">
                      <div className="w-full h-full rounded-full overflow-hidden bg-[#0A1324] flex items-center justify-center">
                        {hasMiniPhoto ? (
                          <img
                            src={w.avatarUrl}
                            alt={w.displayName}
                            onError={() =>
                              setBrokenAvatars((prev) => ({ ...prev, [w.nomineeId]: true }))
                            }
                            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <span className="text-base font-black text-[#E1C58B]">
                            {getInitial(w.displayName)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="w-full space-y-0.5">
                      <p className="font-black text-xs text-white group-hover:text-[#F5DFB0] line-clamp-1">
                        {w.displayName}
                      </p>
                      <p dir="ltr" className="text-[11px] font-mono text-[#E1C58B]/85">
                        {Number(w.votes || 0).toLocaleString('en-US')}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
