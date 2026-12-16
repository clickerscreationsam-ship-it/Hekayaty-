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
  RefreshCw,
  ArrowLeftRight,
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
  // "change mode" — user clicked "تغيير صوتي", can now pick a different card
  const [changeMode, setChangeMode] = useState(false);
  // tracks whether the latest action was a vote change
  const [wasChanged, setWasChanged] = useState(false);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});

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
        // Fallback to searching events if direct endpoint unavailable
      }

      try {
        // 2. Search inside all events (fallback)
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
  const eventFinished = Boolean(round?.eventFinished);
  const isOpen = status === 'open' && !eventFinished;
  const nominees: any[] = round?.nominees || round?.metadata?.nominees || [];
  const winners: any[] = Array.isArray(round?.winners) ? round.winners : [];

  const getNomineeId = (n: any) => String(n.id || n.name || n.title || '').trim();
  const getNomineeName = (n: any) => String(n.name || n.title || n.userDisplayName || n.id || 'مرشح').trim();
  const resolveNomineeName = (optId?: string | null) => {
    if (!optId) return '';
    const match = nominees.find(
      (n) =>
        String(n.id || '').trim() === optId ||
        String(n.name || '').trim() === optId ||
        String(n.title || '').trim() === optId
    );
    return match ? getNomineeName(match) : optId;
  };
  const getNomineeVotes = (n: any, tallyMap: Record<string, number>) => {
    const keys = Array.from(
      new Set(
        [n.id, n.name, n.title, n.userId]
          .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
          .map((v) => String(v).trim())
      )
    );
    return keys.reduce((acc, k) => acc + (tallyMap[k] || 0), 0);
  };

  const getEffectiveVotes = (n: any) => {
    const rawTally = round?.voteTally || {};
    let count =
      n.id && rawTally[n.id] !== undefined ? rawTally[n.id] : getNomineeVotes(n, rawTally);
    if (!voted || !userVotedOption) return count;

    const nomId = getNomineeId(n);
    const prevOpt = round?.userVotedOption || null;
    const isCurrent =
      nomId === userVotedOption || n.name === userVotedOption || n.title === userVotedOption;
    const wasPrev =
      prevOpt && (nomId === prevOpt || n.name === prevOpt || n.title === prevOpt);

    if (round?.hasVoted) {
      if (wasPrev && !isCurrent) count = Math.max(0, count - 1);
      if (isCurrent && !wasPrev) count += 1;
    } else if (isCurrent) {
      count += 1;
    }
    return count;
  };

  // Live tally: optimistically adjust when user just voted/changed
  const totalVotes = (() => {
    const base = round?.totalVotes || 0;
    if (!voted) return base;
    if (!round?.hasVoted) return base + 1;
    return base;
  })();

  const shouldSortByVotes =
    voted || changeMode || eventFinished || round?.visibility !== 'hidden_until_close';

  const rankedNominees = nominees
    .map((n: any, origIdx: number) => ({
      nominee: n,
      origIdx,
      votes: getEffectiveVotes(n),
    }))
    .sort((a, b) => {
      if (!shouldSortByVotes) return a.origIdx - b.origIdx;
      if (b.votes !== a.votes) return b.votes - a.votes;
      return a.origIdx - b.origIdx;
    });

  // The card that is currently highlighted (selected to vote / already voted for)
  const highlightedCard = changeMode ? selected : (voted ? userVotedOption : selected);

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

    // Prevent submitting same option in change mode
    if (changeMode && selected === userVotedOption) {
      toast({
        title: '🗳️ لا يوجد تغيير',
        description: 'أنت بالفعل صوّتَّ لهذا المرشح. اختر مرشحاً مختلفاً إن أردت التعديل.',
      });
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const eventSlug = round?.eventSlug || round?.eventId || 'hekayaty-carnival-2026';
      const roundId = round?.id || slug;

      const result = await api.castVote(eventSlug, roundId, selected);

      // Handle "same option" 409 from backend (extra safety)
      if (result?.sameOption) {
        toast({
          title: '🗳️ اختيارك لم يتغير',
          description: 'أنت بالفعل صوّتَّ لهذا المرشح في هذه الجولة.',
        });
        setChangeMode(false);
        setSubmitting(false);
        return;
      }

      const isChange = result?.isVoteChange || changeMode;
      setWasChanged(isChange);
      setVoted(true);
      setUserVotedOption(selected);
      setChangeMode(false);
      setSelected(null);

      toast({
        title: isChange ? '✅ تم تعديل صوتك بنجاح!' : '✅ تم توثيق صوتك بنجاح!',
        description: isChange
          ? `تم تغيير صوتك إلى "${resolveNomineeName(selected)}" وسُجِّل رسمياً في صندوق الاقتراع.`
          : 'صوتك محمي ومسجل في صندوق الاقتراع الرسمي لكرنفال حكاياتي.',
      });
    } catch (err: any) {
      const msg = err.message || 'حدث خطأ أثناء تسجيل صوتك';

      // Check if backend returned a "same option" response via error
      if (err?.sameOption || msg.includes('لم يتغير') || msg.includes('بالفعل')) {
        toast({
          title: '🗳️ اختيارك لم يتغير',
          description: 'أنت بالفعل صوّتَّ لهذا المرشح. اختر مرشحاً آخر إن أردت التعديل.',
        });
        setChangeMode(false);
      } else {
        setError(msg);
        toast({ title: msg, variant: 'destructive' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const enterChangeMode = () => {
    setChangeMode(true);
    setSelected(null);
    setError(null);
    toast({
      title: '🔄 وضع تعديل الصوت مفعَّل',
      description: 'اختر مرشحاً مختلفاً ثم اضغط على "تعديل صوتي" لتأكيد التغيير.',
    });
  };

  const cancelChangeMode = () => {
    setChangeMode(false);
    setSelected(null);
    setError(null);
  };

  // ── Loading ──────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0E131F] flex flex-col items-center justify-center gap-4 text-white font-arabic">
        <div className="w-12 h-12 rounded-full border-4 border-purple-500/30 border-t-purple-500 animate-spin" />
        <span className="text-xs text-zinc-400">جاري فتح صندوق الاقتراع الموثق...</span>
      </div>
    );
  }

  // ── Not found ────────────────────────────────────────────────────────────────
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

  // ── Main page ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#0E131F] text-white font-arabic pb-20" dir="rtl">

      {/* ── Hero Header ─────────────────────────────────────────────────────── */}
      <div className="relative bg-gradient-to-b from-purple-950/60 via-[#141226] to-[#0E131F] border-b border-purple-500/20 pt-24 pb-14 px-6 overflow-hidden">
        <div className="absolute top-0 right-1/3 w-96 h-96 bg-purple-600/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-10 left-1/4 w-80 h-80 bg-[#C5A15B]/10 rounded-full blur-[100px] pointer-events-none" />

        <div className="max-w-4xl mx-auto text-center relative z-10 space-y-4">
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

      {/* ── Main Content ─────────────────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">

        {/* Not logged in alert */}
        {!user && (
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

        {/* ── Already Voted Banner ────────────────────────────────────────────── */}
        <AnimatePresence>
          {voted && !changeMode && (
            <motion.div
              key="voted-banner"
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="mb-10"
            >
              <div className={`p-6 rounded-3xl border text-center shadow-2xl relative overflow-hidden ${
                wasChanged
                  ? 'bg-gradient-to-r from-blue-950/60 via-purple-950/40 to-blue-950/60 border-blue-500/40'
                  : 'bg-gradient-to-r from-emerald-950/60 via-purple-950/40 to-emerald-950/60 border-emerald-500/40'
              }`}>
                {/* Shimmer */}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.03] to-transparent pointer-events-none" />

                <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto mb-3 text-2xl shadow-lg ${
                  wasChanged
                    ? 'bg-blue-500/20 border-blue-500/40 text-blue-400'
                    : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                }`}>
                  <CheckCircle2 className="w-7 h-7" />
                </div>

                <h2 className={`text-xl font-black mb-1 ${wasChanged ? 'text-blue-300' : 'text-emerald-300'}`}>
                  {wasChanged ? 'تم تعديل صوتك بنجاح! 🔄' : 'تم توثيق وتأكيد صوتك في صندوق الاقتراع! ✅'}
                </h2>
                <p className="text-xs text-zinc-300 max-w-lg mx-auto leading-relaxed">
                  {wasChanged
                    ? 'صوتك الجديد قد سُجِّل رسمياً. لا يزال بإمكانك تغيير اختيارك طالما أن التصويت مفتوح.'
                    : 'شكراً لمشاركتك الفعالة في مجتمع حكاياتي. صوتك محمي ومشفّر ومسجل بشكل رسمي.'}
                </p>

                {userVotedOption && (
                  <div className={`inline-flex items-center gap-2 mt-4 px-5 py-2 rounded-2xl border text-xs font-bold ${
                    wasChanged
                      ? 'bg-blue-500/15 border-blue-500/30 text-blue-300'
                      : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  }`}>
                    <span>اختيارك المسجل الحالي:</span>
                    <span className="text-white font-black text-sm">{resolveNomineeName(userVotedOption)}</span>
                  </div>
                )}

                {/* Change vote button — only show when voting is still open */}
                {isOpen && user && (
                  <div className="mt-5">
                    <button
                      onClick={enterChangeMode}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/15 hover:border-purple-400/40 text-zinc-300 hover:text-white text-xs font-bold transition-all"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5 text-purple-400" />
                      <span>تغيير صوتي لمرشح آخر</span>
                    </button>
                    <p className="text-[10px] text-zinc-600 mt-2">
                      يمكنك تغيير اختيارك مرة واحدة في كل وقت طالما التصويت مفتوح
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Change Mode Active Banner ────────────────────────────────────────── */}
        <AnimatePresence>
          {changeMode && (
            <motion.div
              key="change-mode-banner"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mb-8 p-4 rounded-2xl bg-purple-500/10 border border-purple-500/40 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center shrink-0">
                  <RefreshCw className="w-4 h-4 text-purple-400 animate-spin-slow" />
                </div>
                <div>
                  <p className="text-sm font-bold text-purple-300">وضع تعديل الصوت مفعَّل</p>
                  <p className="text-[11px] text-zinc-400">
                    اختيارك الحالي: <span className="text-white font-bold">{resolveNomineeName(userVotedOption)}</span>
                    &nbsp;— اضغط على مرشح مختلف لتغيير صوتك.
                  </p>
                </div>
              </div>
              <button
                onClick={cancelChangeMode}
                className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 text-zinc-400 hover:text-white text-xs font-bold transition-all shrink-0"
              >
                إلغاء
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error message */}
        {error && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2.5 mb-6">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Winners announcement once event time finishes */}
        {eventFinished && winners.length > 0 && (
          <div className="mb-8 p-6 rounded-3xl bg-gradient-to-br from-amber-500/15 via-[#181B2C] to-[#121625] border border-amber-500/45 shadow-xl space-y-3 text-center">
            <span className="text-3xl block">🏆</span>
            <h2 className="text-xl font-black text-[#E1C58B]">
              النتائج النهائية بعد ختام الفعالية
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {winners.map((w: any, wi: number) => (
                <div
                  key={wi}
                  className="px-4 py-2 rounded-2xl bg-black/50 border border-amber-500/35 text-sm font-bold text-white flex items-center gap-2"
                >
                  <span>🥇 {w.name}</span>
                  <span className="text-xs text-amber-300 font-mono">({w.votes} صوت • {w.percentage}%)</span>
                  {w.userId && (
                    <Link
                      href={w.profileUrl || `/profile/${w.userId}`}
                      className="text-xs text-emerald-300 hover:underline mr-1"
                    >
                      الملف الشخصي ↗
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Closed vote notice */}
        {!isOpen && !voted && !eventFinished && (
          <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-700/60 text-zinc-400 text-xs text-center space-y-1 mb-8">
            <span className="text-2xl block mb-1">⛔</span>
            <p className="font-bold text-zinc-300">انتهت مدة التصويت لهذه الجولة</p>
            <p className="text-[11px]">يتم فرز الأصوات واعتماد النتائج من قبل لجان التحكيم الرسمية.</p>
          </div>
        )}

        {/* ── Nominees Grid ───────────────────────────────────────────────────── */}
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="text-lg font-black text-[#C5A15B] flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>قائمة المرشحين في هذه الجولة ({nominees.length})</span>
            </h2>
            <span className="text-xs text-zinc-400">
              {changeMode
                ? 'اختر مرشحاً مختلفاً لتعديل صوتك'
                : voted
                ? 'نسب التصويت الحالية'
                : 'اختر مرشحك واضغط لتأكيد التصويت'}
            </span>
          </div>

          {nominees.length === 0 ? (
            <div className="text-center py-16 bg-[#121A2A] rounded-2xl border border-zinc-800">
              <p className="text-3xl mb-2">📋</p>
              <p className="text-sm font-bold text-zinc-400">لا يوجد مرشحون مسجلون في هذه الجولة بعد.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {rankedNominees.map(({ nominee: n, votes: candidateVotes }, idx: number) => {
                const nomId = getNomineeId(n);
                const nomName = getNomineeName(n);

                // Which card is highlighted green (current vote)
                const isCurrentVote = voted && userVotedOption === nomId;
                // Which card is selected right now (pending confirm)
                const isPendingSelection = changeMode
                  ? selected === nomId
                  : !voted && selected === nomId;
                // Is this the original vote when in change mode?
                const isOriginalVoteInChangeMode = changeMode && userVotedOption === nomId;
                // Is this a different selection in change mode?
                const isNewSelectionInChangeMode = changeMode && selected === nomId && selected !== userVotedOption;

                // Can click?
                const canClick = isOpen && (changeMode || !voted);

                const percentage = totalVotes > 0 ? Math.round((candidateVotes / totalVotes) * 100) : 0;
                const isWinner = eventFinished && winners.some((w: any) => w.id === nomId || (n.userId && w.userId === n.userId));
                const showLiveStanding = shouldSortByVotes && totalVotes > 0 && candidateVotes > 0;
                const nomAvatar = n.image || n.avatarUrl;
                const hasPhoto = Boolean(nomAvatar && !brokenAvatars[nomId]);
                const initialLetter = nomName.replace(/^(د\.|الكاتب|د\s+)/i, '').trim().charAt(0) || String(idx + 1);

                return (
                  <motion.div
                    layout
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    key={nomId || idx}
                    whileHover={canClick ? { y: -4 } : {}}
                    whileTap={canClick ? { scale: 0.985 } : {}}
                    onClick={() => {
                      if (!canClick) return;
                      if (changeMode) {
                        setSelected(nomId);
                        setError(null);
                      } else if (!voted) {
                        setSelected(nomId);
                        setError(null);
                      }
                    }}
                    className={`group relative rounded-3xl border-2 transition-all overflow-hidden flex flex-col justify-between shadow-lg ${
                      canClick ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      isNewSelectionInChangeMode
                        ? 'border-blue-500 bg-gradient-to-b from-blue-950/60 to-[#141A2C] shadow-[0_0_30px_rgba(59,130,246,0.3)]'
                        : isCurrentVote && !changeMode
                        ? 'border-emerald-500 bg-gradient-to-b from-emerald-950/40 to-[#141A2C] shadow-[0_0_25px_rgba(16,185,129,0.25)]'
                        : isOriginalVoteInChangeMode
                        ? 'border-purple-500/50 bg-gradient-to-b from-purple-950/30 to-[#141A2C] opacity-75'
                        : isPendingSelection && !changeMode
                        ? 'border-purple-500 bg-gradient-to-b from-purple-950/60 to-[#141A2C] shadow-[0_0_30px_rgba(168,85,247,0.3)]'
                        : isWinner
                        ? 'border-amber-400/70 bg-gradient-to-b from-amber-950/25 to-[#121A2A] shadow-[0_0_25px_rgba(245,158,11,0.2)]'
                        : !isOpen
                        ? 'border-zinc-700/60 bg-[#121A2A]/75 opacity-85'
                        : 'border-[#223048] bg-[#121A2A]/90 hover:border-purple-500/60 hover:shadow-purple-500/10'
                    }`}
                  >
                    {/* Card Portrait / Visual Cover */}
                    <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#0A1120]">
                      {hasPhoto ? (
                        <img
                          src={nomAvatar}
                          alt={nomName}
                          onError={() =>
                            setBrokenAvatars((prev) => ({ ...prev, [nomId]: true }))
                          }
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full relative flex flex-col items-center justify-center bg-gradient-to-br from-[#1B1635] via-[#121A2E] to-[#0B111E] p-4">
                          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(168,85,247,0.18),transparent_65%)]" />
                          <div className={`relative w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 flex items-center justify-center text-2xl sm:text-3xl font-black shadow-2xl ${
                            isCurrentVote && !changeMode
                              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                              : isPendingSelection && !changeMode
                              ? 'bg-purple-500/25 border-purple-400/60 text-purple-100'
                              : 'bg-gradient-to-br from-purple-600/30 to-[#C5A15B]/25 border-[#C5A15B]/40 text-[#E1C58B]'
                          }`}>
                            {initialLetter}
                          </div>
                          <span className="relative mt-2.5 text-[10px] font-bold text-zinc-400/80">
                            مرشح #{idx + 1}
                          </span>
                        </div>
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-[#121A2A] via-transparent to-black/25 pointer-events-none" />

                      {/* Top-right Rank / Winner badge */}
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-full backdrop-blur-md border text-[10px] font-mono font-bold ${
                            showLiveStanding && idx === 0
                              ? 'bg-amber-500/90 border-amber-300 text-black'
                              : showLiveStanding && idx === 1
                              ? 'bg-zinc-200/90 border-white text-black'
                              : showLiveStanding && idx === 2
                              ? 'bg-amber-700/90 border-amber-400/50 text-amber-100'
                              : 'bg-black/70 border-white/15 text-zinc-200'
                          }`}
                        >
                          {showLiveStanding && idx === 0
                            ? '🥇 #1'
                            : showLiveStanding && idx === 1
                            ? '🥈 #2'
                            : showLiveStanding && idx === 2
                            ? '🥉 #3'
                            : `#${idx + 1}`}
                        </span>
                        {isWinner && (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-black text-[10px] font-black shadow-md">
                            🏆 الفائز
                          </span>
                        )}
                      </div>

                      {/* Top-left Selection / Vote status badge */}
                      {isCurrentVote && !changeMode && (
                        <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-emerald-500 text-black text-[10px] font-black flex items-center gap-1 shadow-md">
                          <CheckCircle2 className="w-3 h-3" /> صوتك
                        </div>
                      )}
                      {isOriginalVoteInChangeMode && (
                        <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-purple-500/85 text-white text-[10px] font-bold shadow">
                          اختيارك الحالي
                        </div>
                      )}
                      {isNewSelectionInChangeMode && (
                        <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-blue-500 text-white text-[10px] font-black flex items-center gap-1 shadow-md">
                          <ArrowLeftRight className="w-3 h-3" /> اختيار جديد
                        </div>
                      )}
                      {isPendingSelection && !changeMode && (
                        <div className="absolute top-2.5 left-2.5 w-7 h-7 rounded-full bg-purple-500 text-white flex items-center justify-center font-bold text-sm shadow-lg ring-2 ring-white/30">
                          ✓
                        </div>
                      )}
                    </div>

                    {/* Card Body */}
                    <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <h3 className="font-extrabold text-sm sm:text-base text-white line-clamp-1 leading-snug">
                          {nomName}
                        </h3>

                        {n.description && (
                          <p className="text-[11px] sm:text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                            {n.description}
                          </p>
                        )}

                        {n.userId && (
                          <Link
                            href={n.profileUrl || `/profile/${n.userId}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] px-2.5 py-1 rounded-full bg-white/8 hover:bg-white/15 border border-white/10 text-[#E1C58B] font-bold transition-colors"
                          >
                            <span>👤 الملف الشخصي</span>
                            <span>↗</span>
                          </Link>
                        )}
                      </div>

                      {/* Footer: Progress + Click indicator */}
                      <div className="space-y-2 pt-2 border-t border-white/10">
                        {(voted || changeMode || round.visibility !== 'hidden_until_close') && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono text-zinc-400">
                              <span className="font-bold text-zinc-300">{percentage}%</span>
                              <span>{candidateVotes} صوت</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-black/60 overflow-hidden border border-white/5">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${percentage}%` }}
                                transition={{ duration: 0.7, ease: 'easeOut' }}
                                className={`h-full rounded-full ${
                                  isCurrentVote && !changeMode
                                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                                    : isNewSelectionInChangeMode
                                    ? 'bg-gradient-to-r from-blue-500 to-indigo-400'
                                    : isPendingSelection
                                    ? 'bg-gradient-to-r from-purple-500 to-indigo-400'
                                    : 'bg-zinc-500'
                                }`}
                              />
                            </div>
                          </div>
                        )}

                        {canClick && (
                          <div className={`text-center py-1.5 rounded-xl text-[11px] font-bold transition-all ${
                            isPendingSelection || isNewSelectionInChangeMode
                              ? 'bg-purple-600 text-white shadow'
                              : 'bg-white/5 text-zinc-300 group-hover:bg-purple-600/25 group-hover:text-purple-200'
                          }`}>
                            {isPendingSelection || isNewSelectionInChangeMode ? '✓ تم التحديد' : 'اختر للتصويت'}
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

        {/* ── CTA Action Bar ───────────────────────────────────────────────────── */}

        {/* First-time vote CTA */}
        {isOpen && !voted && (
          <div className="mt-10 p-6 rounded-3xl bg-gradient-to-r from-[#141226] via-[#1A1835] to-[#141226] border border-purple-500/30 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
            <div className="text-center sm:text-right space-y-0.5">
              <p className="text-sm font-bold text-white">
                {selected ? (
                  <span>المرشح المختار: <strong className="text-purple-300">{resolveNomineeName(selected)}</strong></span>
                ) : (
                  <span className="text-zinc-400">اضغط على بطاقة المرشح لاختياره</span>
                )}
              </p>
              <p className="text-[11px] text-zinc-500">
                صوت واحد لكل حساب — يمكنك تغيير اختيارك بعد ذلك طالما التصويت مفتوح.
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

        {/* Change-mode CTA */}
        {isOpen && changeMode && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-10 p-6 rounded-3xl bg-gradient-to-r from-[#141226] via-[#1A1D35] to-[#141226] border border-blue-500/30 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl"
          >
            <div className="text-center sm:text-right space-y-0.5">
              <p className="text-sm font-bold text-white">
                {selected && selected !== userVotedOption ? (
                  <span>
                    التغيير إلى:{' '}
                    <strong className="text-blue-300">{resolveNomineeName(selected)}</strong>
                    <span className="text-zinc-500 font-normal text-xs mr-2">
                      (بدلاً من: {resolveNomineeName(userVotedOption)})
                    </span>
                  </span>
                ) : selected === userVotedOption ? (
                  <span className="text-amber-400">هذا هو اختيارك الحالي — اختر مرشحاً مختلفاً</span>
                ) : (
                  <span className="text-zinc-400">اضغط على مرشح مختلف لتعديل صوتك</span>
                )}
              </p>
              <p className="text-[11px] text-zinc-500">
                سيتم حذف صوتك القديم وتسجيل الجديد بشكل رسمي وموثق.
              </p>
            </div>
            <div className="flex gap-3 w-full sm:w-auto">
              <button
                onClick={cancelChangeMode}
                className="flex-1 sm:flex-none px-5 py-3 rounded-2xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 text-zinc-300 hover:text-white font-bold text-sm transition-all"
              >
                إلغاء
              </button>
              <button
                onClick={handleVote}
                disabled={!selected || selected === userVotedOption || submitting}
                className="flex-1 sm:flex-none px-8 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-sm shadow-[0_0_25px_rgba(59,130,246,0.4)] hover:shadow-[0_0_35px_rgba(59,130,246,0.6)] transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    <span>جاري التعديل...</span>
                  </>
                ) : (
                  <>
                    <ArrowLeftRight className="w-4 h-4" />
                    <span>تعديل صوتي الآن</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        )}

        {/* Back link */}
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
