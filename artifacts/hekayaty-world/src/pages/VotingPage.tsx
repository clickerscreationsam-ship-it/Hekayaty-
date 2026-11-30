import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/useAuthStore';
import { useToast } from '@/hooks/use-toast';
import {
  Vote,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Users,
  ChevronLeft,
} from 'lucide-react';

export default function VotingPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const { user } = useAuthStore();
  const { toast } = useToast();

  const [round, setRound] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [voted, setVoted] = useState(false);
  const [userVotedOption, setUserVotedOption] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError(null);

    let isMounted = true;

    async function loadRound() {
      try {
        // 1. Direct API lookup by roundId
        const directRound = await api.getVotingRound(slug);
        if (directRound && (directRound.id || directRound.title_ar)) {
          if (!isMounted) return;
          setRound(directRound);
          if (directRound.hasVoted) {
            setVoted(true);
            setUserVotedOption(directRound.userVotedOption || null);
          }
          setLoading(false);
          return;
        }
      } catch {
        // Fallback to searching events if direct endpoint is unavailable
      }

      try {
        // 2. Search inside all events
        const events = await api.getEvents();
        let foundRound: any = null;

        for (const ev of (events as any[])) {
          try {
            const detail = await api.getEventDetail(ev.slug || ev.id);
            if (!detail?.votingRounds) continue;

            const r = detail.votingRounds.find(
              (vr: any) =>
                vr.id === slug ||
                vr.roundId === slug ||
                vr.resource_id === slug ||
                vr.metadata?.roundId === slug
            );

            if (r) {
              foundRound = { ...r, eventSlug: ev.slug || ev.id, eventTitle: ev.title_ar };
              break;
            }
          } catch {
            // ignore individual event detail errors
          }
        }

        if (!isMounted) return;

        if (foundRound) {
          setRound(foundRound);
          if (foundRound.hasVoted) {
            setVoted(true);
            setUserVotedOption(foundRound.userVotedOption || null);
          }
        } else {
          setRound(null);
        }
      } catch (err: any) {
        if (!isMounted) return;
        setError(err.message || 'تعذر تحميل جولة التصويت');
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadRound();

    return () => {
      isMounted = false;
    };
  }, [slug]);

  const title = round?.title_ar || round?.metadata?.title_ar || 'جولة التصويت';
  const titleEn = round?.title_en || round?.metadata?.title_en || '';
  const status = round?.status || round?.metadata?.status || 'open';
  const isOpen = status === 'open';
  const nominees: any[] = round?.nominees || round?.metadata?.nominees || [];
  const totalVotes = (round?.totalVotes || 0) + (voted && !round?.hasVoted ? 1 : 0);
  const voteTally: Record<string, number> = { ...(round?.voteTally || {}) };
  if (voted && selected && !round?.hasVoted) {
    voteTally[selected] = (voteTally[selected] || 0) + 1;
  }

  const getNomineeId = (n: any) => String(n.id || n.name || n.title || '').trim();
  const getNomineeName = (n: any) => String(n.name || n.title || n.id || 'مرشح').trim();

  const handleVote = async () => {
    if (!user) {
      toast({
        title: 'يجب تسجيل الدخول أولاً',
        description: 'يرجى تسجيل الدخول إلى حسابك لتتمكن من التصويت بصوت موثق.',
        variant: 'destructive',
      });
      return;
    }

    if (!selected) {
      toast({ title: 'الرجاء اختيار مرشح أولاً', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const eventSlug = round?.eventSlug || round?.eventId || 'hekayaty-carnival-2026';
      const roundId = round?.id || slug;

      await api.castVote(eventSlug, roundId, selected);

      setVoted(true);
      setUserVotedOption(selected);
      toast({
        title: '✅ تم توثيق صوتك بنجاح!',
        description: 'صوتك محمي ومسجل في صندوق الاقتراع الرسمي لكرنفال حكاياتي.',
      });
    } catch (err: any) {
      const msg = err.message || 'حدث خطأ أثناء تسجيل صوتك';
      setError(msg);
      toast({ title: msg, variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0E131F] flex flex-col items-center justify-center gap-4 text-white font-arabic">
        <div className="w-12 h-12 rounded-full border-4 border-purple-500/30 border-t-purple-500 animate-spin" />
        <span className="text-xs text-zinc-400">جاري فتح صندوق الاقتراع الموثق...</span>
      </div>
    );
  }

  if (!round) {
    return (
      <div className="min-h-screen bg-[#0E131F] flex flex-col items-center justify-center gap-6 font-arabic px-4 text-center" dir="rtl">
        <div className="w-20 h-20 rounded-3xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-4xl shadow-xl">
          🗳️
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-white">لم يتم العثور على جولة التصويت</h2>
          <p className="text-xs text-zinc-400 max-w-md leading-relaxed">
            قد تكون هذه الجولة قد أُغلقت أو تم نقلها، أو أن الرابط غير مكتمل.
          </p>
        </div>
        <Link href="/events">
          <button className="px-6 py-2.5 bg-[#087C7B] hover:bg-[#075B5C] text-white rounded-xl text-sm font-bold transition-all shadow-lg flex items-center gap-2">
            <ArrowRight className="w-4 h-4" />
            <span>العودة إلى الفعاليات والكرنفالات</span>
          </button>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0E131F] text-white font-arabic pb-20" dir="rtl">
      {/* ── Hero Header ──────────────────────────────────────────────────────── */}
      <div className="relative bg-gradient-to-b from-purple-950/60 via-[#141226] to-[#0E131F] border-b border-purple-500/20 pt-24 pb-14 px-6 overflow-hidden">
        {/* Glow ambient */}
        <div className="absolute top-0 right-1/3 w-96 h-96 bg-purple-600/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-10 left-1/4 w-80 h-80 bg-[#C5A15B]/10 rounded-full blur-[100px] pointer-events-none" />

        <div className="max-w-4xl mx-auto text-center relative z-10 space-y-4">
          {/* Breadcrumb back */}
          <div className="flex items-center justify-center gap-2 text-xs text-zinc-400 mb-2">
            <Link
              href={round.eventSlug ? `/events/${round.eventSlug}` : '/events'}
              className="hover:text-purple-300 transition-colors flex items-center gap-1 font-semibold"
            >
              <span>{round.eventTitle || 'الكرنفال والفعالية'}</span>
              <ChevronLeft className="w-3.5 h-3.5 rotate-180" />
            </Link>
            <span>/</span>
            <span className="text-purple-300 font-bold">صناديق التصويت الجماهيري الحي</span>
          </div>

          <div className="inline-flex items-center gap-2 bg-purple-500/15 border border-purple-500/30 rounded-full px-4 py-1 text-purple-300 text-xs font-bold shadow-sm">
            <Vote className="w-3.5 h-3.5" />
            <span>تصويت جماهيري رسمي ومشفّر</span>
          </div>

          <h1 className="text-3xl md:text-5xl font-black text-white tracking-wide">
            {title}
          </h1>
          {titleEn && (
            <p className="text-xs font-cinzel text-purple-300/60 tracking-widest uppercase">
              {titleEn}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {isOpen ? (
              <span className="inline-flex items-center gap-1.5 bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 rounded-full px-3.5 py-1 text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                التصويت مفتوح رسمياً
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 bg-zinc-700/40 border border-zinc-600 text-zinc-400 rounded-full px-3.5 py-1 text-xs font-bold">
                <Clock className="w-3.5 h-3.5" />
                تم إغلاق التصويت في هذه الجولة
              </span>
            )}

            <span className="inline-flex items-center gap-1.5 bg-white/5 border border-white/10 text-zinc-300 rounded-full px-3.5 py-1 text-xs font-bold">
              <Users className="w-3.5 h-3.5 text-purple-400" />
              <span>{totalVotes} صوت مسجل وموثق</span>
            </span>
          </div>
        </div>
      </div>

      {/* ── Main Content Container ────────────────────────────────────────── */}
      <div className="max-w-4xl mx-auto px-6 py-10">
        {/* User feedback alert */}
        {!user && !voted && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-4 mb-8">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
              <span>يجب تسجيل الدخول بحساب موثق لتتمكن من الإدلاء بصوتك في صندوق الاقتراع.</span>
            </div>
            <Link href="/login">
              <button className="px-4 py-1.5 rounded-xl bg-amber-500 text-black font-extrabold text-xs shrink-0 hover:bg-amber-400 transition-colors">
                تسجيل الدخول
              </button>
            </Link>
          </div>
        )}

        {/* Already Voted Banner */}
        {voted && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-6 rounded-3xl bg-gradient-to-r from-emerald-950/60 via-purple-950/40 to-emerald-950/60 border border-emerald-500/40 text-center mb-10 shadow-2xl relative overflow-hidden"
          >
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto mb-3 text-2xl shadow-lg">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-black text-emerald-300 mb-1">
              تم توثيق وتأكيد صوتك في صندوق الاقتراع!
            </h2>
            <p className="text-xs text-zinc-300 max-w-lg mx-auto leading-relaxed">
              شكراً لمشاركتك الفعالة في صياغة مشهد مجتمع حكاياتي. صوتك محمي ومشفّر، ولا يمكن تغييره لضمان نزاهة النتائج.
            </p>
            {userVotedOption && (
              <div className="inline-flex items-center gap-2 mt-4 px-4 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                <span>اختيارك المسجل:</span>
                <span className="text-white font-black">{userVotedOption}</span>
              </div>
            )}
          </motion.div>
        )}

        {/* Error message */}
        {error && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2.5 mb-6">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Closed vote notice */}
        {!isOpen && !voted && (
          <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-700/60 text-zinc-400 text-xs text-center space-y-1 mb-8">
            <span className="text-2xl block mb-1">⛔</span>
            <p className="font-bold text-zinc-300">انتهت مدة التصويت لهذه الجولة</p>
            <p className="text-[11px]">يتم فرز الأصوات واعتماد النتائج من قبل لجان التحكيم الرسمية.</p>
          </div>
        )}

        {/* Nominees Grid */}
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="text-lg font-black text-[#C5A15B] flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>قائمة المرشحين في هذه الجولة ({nominees.length})</span>
            </h2>
            <span className="text-xs text-zinc-400">
              {voted ? 'نسب التصويت الحالية' : 'اختر مرشحك واضغط لتأكيد التصويت'}
            </span>
          </div>

          {nominees.length === 0 ? (
            <div className="text-center py-16 bg-[#121A2A] rounded-2xl border border-zinc-800">
              <p className="text-3xl mb-2">📋</p>
              <p className="text-sm font-bold text-zinc-400">لا يوجد مرشحون مسجلون في هذه الجولة بعد.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {nominees.map((n: any, idx: number) => {
                const nomId = getNomineeId(n);
                const nomName = getNomineeName(n);
                const isSelected = selected === nomId || (voted && userVotedOption === nomId);
                const candidateVotes = voteTally[nomId] || 0;
                const percentage = totalVotes > 0 ? Math.round((candidateVotes / totalVotes) * 100) : 0;

                return (
                  <motion.div
                    key={nomId || idx}
                    whileHover={isOpen && !voted ? { scale: 1.01 } : {}}
                    whileTap={isOpen && !voted ? { scale: 0.99 } : {}}
                    onClick={() => {
                      if (isOpen && !voted) {
                        setSelected(nomId);
                        setError(null);
                      }
                    }}
                    className={`relative p-5 rounded-2xl border-2 transition-all cursor-pointer overflow-hidden ${
                      isSelected
                        ? 'border-purple-500 bg-gradient-to-br from-purple-950/60 to-[#1D1730] shadow-[0_0_30px_rgba(168,85,247,0.3)]'
                        : 'border-[#223048] bg-[#121A2A]/80 hover:border-purple-500/50 hover:bg-[#152033]'
                    } ${!isOpen && !voted ? 'cursor-not-allowed opacity-75' : ''}`}
                  >
                    {/* Selected check badge */}
                    {isSelected && (
                      <div className="absolute top-4 left-4 w-7 h-7 rounded-full bg-purple-500 text-white flex items-center justify-center font-bold text-sm shadow-md">
                        ✓
                      </div>
                    )}

                    <div className="flex items-center gap-4">
                      {/* Avatar / Number Badge */}
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-600/30 to-[#C5A15B]/30 border border-white/10 flex items-center justify-center text-xl shrink-0 font-bold text-white shadow-inner">
                        {n.image ? (
                          <img src={n.image} alt={nomName} className="w-full h-full object-cover rounded-2xl" />
                        ) : (
                          <span>{idx + 1}</span>
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-extrabold text-base text-white truncate">
                            {nomName}
                          </h3>
                          {voted && userVotedOption === nomId && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
                              صوتك
                            </span>
                          )}
                        </div>

                        {n.description && (
                          <p className="text-xs text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                            {n.description}
                          </p>
                        )}

                        {/* Votes progress bar (visible after voting or if live) */}
                        {(voted || round.visibility !== 'hidden_until_close') && (
                          <div className="mt-3 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                              <span>{percentage}%</span>
                              <span>{candidateVotes} صوت</span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-black/50 overflow-hidden border border-white/5">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${percentage}%` }}
                                transition={{ duration: 0.6, ease: 'easeOut' }}
                                className={`h-full rounded-full ${
                                  isSelected
                                    ? 'bg-gradient-to-r from-purple-500 to-indigo-400'
                                    : 'bg-zinc-600'
                                }`}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── CTA Action Bar ─────────────────────────────────────────────────── */}
        {isOpen && !voted && (
          <div className="mt-10 p-6 rounded-3xl bg-gradient-to-r from-[#141226] via-[#1A1835] to-[#141226] border border-purple-500/30 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
            <div className="text-center sm:text-right space-y-0.5">
              <p className="text-sm font-bold text-white">
                {selected ? (
                  <span>
                    المرشح المختار: <strong className="text-purple-300">{selected}</strong>
                  </span>
                ) : (
                  <span className="text-zinc-400">اضغط على بطاقة المرشح لاختياره</span>
                )}
              </p>
              <p className="text-[11px] text-zinc-500">
                صوت واحد لكل حساب مسجل ومؤكد. لا يمكن استبدال الصوت بعد الإرسال.
              </p>
            </div>

            <button
              onClick={handleVote}
              disabled={!selected || submitting || !user}
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-sm shadow-[0_0_25px_rgba(168,85,247,0.4)] hover:shadow-[0_0_35px_rgba(168,85,247,0.6)] transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>جاري تسجيل صوتك...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>تأكيد وإرسال صوتي الآن</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Back Link Button */}
        <div className="mt-12 text-center pt-8 border-t border-white/10">
          <Link href={round.eventSlug ? `/events/${round.eventSlug}` : '/events'}>
            <button className="px-6 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-zinc-300 hover:text-white transition-all inline-flex items-center gap-2">
              <ArrowRight className="w-3.5 h-3.5" />
              <span>العودة إلى فعاليات الكرنفال الرسمي</span>
            </button>
          </Link>
        </div>
      </div>
    </div>
  );
}
