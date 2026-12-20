import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import {
  Crown,
  CheckCircle2,
  AlertTriangle,
  EyeOff,
  Rocket,
  RefreshCw,
  ExternalLink,
  Calendar,
  Users,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'wouter';

interface Props {
  toast: any;
  onRefreshParent?: () => void;
}

export function CarnivalTop10AdminPanel({ toast, onRefreshParent }: Props) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedRoundId, setSelectedRoundId] = useState<string>('');
  const [payload, setPayload] = useState<any | null>(null);
  const [confirmAction, setConfirmAction] = useState<'publish' | 'unpublish' | null>(null);

  const loadData = async (roundId?: string) => {
    setLoading(true);
    try {
      const res = await api.adminGetCarnivalTop10(roundId);
      setPayload(res);
      if (res?.selected?.roundId && !roundId) {
        setSelectedRoundId(res.selected.roundId);
      }
    } catch (err: any) {
      toast({
        title: 'تعذر تحميل معاينة أفضل 10 كتّاب',
        description: err?.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCloseRoundNow = async () => {
    if (!payload?.selected?.roundId) return;
    setSubmitting(true);
    try {
      await api.adminUpdateVotingRound(payload.selected.roundId, { status: 'closed' });
      toast({
        title: 'تم إغلاق جولة التصويت واعتمادها نهائياً',
        description: 'يمكنك الآن نشر قائمة أفضل 10 كتّاب الرسمية للجمهور.',
      });
      await loadData(payload.selected.roundId);
      onRefreshParent?.();
    } catch (err: any) {
      toast({
        title: 'تعذر إغلاق الجولة',
        description: err?.message,
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const executeConfirmedAction = async () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (!action) return;

    setSubmitting(true);
    try {
      if (action === 'publish') {
        const res = await api.adminPublishCarnivalTop10(payload?.selected?.roundId || selectedRoundId);
        toast({ title: 'تم نشر قائمة أفضل 10 كتّاب', description: res.message });
      } else {
        const res = await api.adminUnpublishCarnivalTop10();
        toast({ title: 'تم إلغاء النشر', description: res.message });
      }
      await loadData(payload?.selected?.roundId || selectedRoundId);
    } catch (err: any) {
      toast({
        title: 'تعذرت العملية',
        description: err?.message || 'تحقق من حالة الجولة وصلاحيات الإدارة.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const pub = payload?.publication;
  const isPublished = Boolean(pub?.isPublished);
  const isFinalized = Boolean(payload?.isFinalized);
  const entries: any[] = payload?.entries || [];

  return (
    <div className="space-y-6 font-arabic" dir="rtl">
      {/* Header Status Card */}
      <div className="rounded-2xl border border-[#C5A15B]/35 bg-gradient-to-l from-[#4A0E1E]/55 via-[#0E182B] to-[#08101E] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-lg sm:text-xl font-black text-[#F5DFB0] flex items-center gap-2">
              <Crown className="w-5 h-5 text-[#F5B942]" />
              <span>إدارة وإعلان أفضل 10 كتّاب في الكرنفال</span>
            </h3>

            {isPublished ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/75 border border-emerald-500/50 text-emerald-300 text-xs font-black">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>منشور للجمهور (الإصدار #{pub?.version || 1})</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-800 border border-zinc-600 text-zinc-300 text-xs font-bold">
                <EyeOff className="w-3.5 h-3.5" />
                <span>غير منشور حالياً</span>
              </span>
            )}
          </div>

          <p className="text-xs text-zinc-300 max-w-2xl">
            تُحتسب التراتيب مباشرة من أصوات الخادم النهائية الموثقة وتُحفظ كلقطة رسمية ثابتة عند النشر.
          </p>

          {pub?.publishedAt && (
            <div className="text-[11px] text-[#E1C58B] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                آخر نشر رسمي: {new Date(pub.publishedAt).toLocaleString('ar-EG')}
              </span>
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isPublished && (
            <Link
              href="/carnival/top-10"
              className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-[#E1C58B] border border-[#C5A15B]/35 text-xs font-bold flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>معاينة صفحة /carnival/top-10</span>
            </Link>
          )}

          <button
            type="button"
            disabled={loading || submitting || !isFinalized || entries.length === 0}
            onClick={() => setConfirmAction('publish')}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C5A15B] to-[#F3DFB2] text-black font-black text-xs sm:text-sm hover:brightness-110 transition-all flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed shadow-lg"
          >
            <Rocket className="w-4 h-4" />
            <span>
              {isPublished ? 'إعادة نشر قائمة أفضل 10 كتّاب' : 'نشر أفضل 10 كتّاب للجمهور'}
            </span>
          </button>

          {isPublished && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirmAction('unpublish')}
              className="px-4 py-2.5 rounded-xl bg-red-950/70 hover:bg-red-900 border border-red-500/45 text-red-200 font-bold text-xs flex items-center gap-1.5"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>إلغاء النشر</span>
            </button>
          )}
        </div>
      </div>

      {/* Round Selection & Finalization Guard */}
      {!loading && payload && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center bg-zinc-950/75 border border-zinc-800 rounded-2xl p-4">
          <div className="lg:col-span-6 space-y-1.5">
            <label className="block text-xs font-bold text-zinc-400">
              جولة التصويت المعتمدة لحساب النتائج
            </label>
            <div className="flex items-center gap-2">
              <select
                value={selectedRoundId || payload?.selected?.roundId || ''}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedRoundId(id);
                  loadData(id);
                }}
                className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white text-sm"
              >
                {(payload.candidateRounds || []).map((r: any) => (
                  <option key={r.roundId} value={r.roundId}>
                    {r.title} — {r.eventTitle} ({r.nomineesCount} مرشحاً)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => loadData(selectedRoundId || payload?.selected?.roundId)}
                className="p-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                title="تحديث الحسابات"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-wrap items-center justify-between gap-3">
            {isFinalized ? (
              <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-500/35 px-3.5 py-2.5 rounded-xl">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  التصويت منتهٍ ومؤهّل للنشر النهائي ({payload.selected?.eventFinished ? 'انتهى موعد الكرنفال' : 'الجولة مغلقة'}).
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 w-full text-xs text-amber-200 bg-amber-950/45 border border-amber-500/45 px-3.5 py-2.5 rounded-xl">
                <span className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>التصويت ما زال مفتوحاً! يُمنع النشر العرضي قبل إغلاق الجولة أو انتهاء الكرنفال.</span>
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCloseRoundNow}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-black text-xs shrink-0"
                >
                  إغلاق الجولة واعتمادها
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Calculated Server Preview */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <div className="w-8 h-8 rounded-full border-4 border-[#C5A15B]/30 border-t-[#C5A15B] animate-spin" />
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
            <h4 className="font-black text-white text-sm sm:text-base flex items-center gap-2">
              <span>معاينة الترتيب المحسوب من التصويت الفعلي ({entries.length} من {payload?.totalEligibleWithVotes || 0} مؤهلين)</span>
            </h4>
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#E1C58B]" />
                <span>إجمالي الأصوات: {Number(payload?.totalVotes || 0).toLocaleString('en-US')}</span>
              </span>
              {Number(payload?.tieGroupsCount || 0) > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-950/60 border border-amber-500/40 text-amber-300">
                  توجد حالات تعادل ({payload.tieGroupsCount})
                </span>
              )}
              {Number(payload?.excludedCount || 0) > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-300">
                  مستبعدون (صفر أصوات أو حساب معطّل/محذوف): {payload.excludedCount}
                </span>
              )}
            </div>
          </div>

          {entries.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-400">
              لا توجد أصوات مؤهلة في هذه الجولة لعرض أفضل 10 كتّاب.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {entries.map((w) => (
                <div
                  key={w.nomineeId}
                  className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                    w.position <= 3
                      ? 'bg-[#17121E] border-[#C5A15B]/55'
                      : 'bg-zinc-900/75 border-zinc-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-lg bg-black/60 border border-[#C5A15B]/40 flex items-center justify-center font-black text-sm text-[#F5DFB0] shrink-0">
                      #{w.rank}
                    </span>
                    {w.avatarUrl ? (
                      <img
                        src={w.avatarUrl}
                        alt={w.displayName}
                        className="w-10 h-10 rounded-full object-cover border border-zinc-700 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center text-sm font-black text-[#E1C58B] shrink-0">
                        {String(w.displayName || '').charAt(0) || '★'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-white truncate">
                        {w.displayName}
                        {w.isTied && (
                          <span className="mr-2 text-[10px] text-amber-300 font-bold">(تعادل)</span>
                        )}
                      </p>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {w.profileAvailable ? w.profileUrl : 'لا يوجد ملف عام مرتبط'}
                      </p>
                    </div>
                  </div>

                  <div className="text-left shrink-0">
                    <p dir="ltr" className="font-black text-sm text-[#F5DFB0]">
                      {Number(w.votes || 0).toLocaleString('en-US')}
                    </p>
                    <p className="text-[10px] text-zinc-400">{w.percentage}%</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-[#C5A15B]/50 bg-[#0B1426] p-6 space-y-4 shadow-2xl">
            <h4 className="text-lg font-black text-white flex items-center gap-2">
              {confirmAction === 'publish' ? (
                <>
                  <Crown className="w-5 h-5 text-[#F5B942]" />
                  <span>تأكيد نشر قائمة أفضل 10 كتّاب</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-5 h-5 text-red-400" />
                  <span>تأكيد إلغاء النشر العام</span>
                </>
              )}
            </h4>

            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              {confirmAction === 'publish'
                ? 'سيتم تثبيت النتائج الموثقة الحالية ونشر قسم التتويج على الصفحة الرئيسية وتفعيل صفحة /carnival/top-10 لجميع الزوار فوراً.'
                : 'سيتم إخفاء قسم أفضل 10 كتّاب من الصفحة الرئيسية وإغلاق عرض النتائج على /carnival/top-10 فوراً حتى إعادة النشر.'}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={executeConfirmedAction}
                className={`px-5 py-2 rounded-xl font-black text-xs ${
                  confirmAction === 'publish'
                    ? 'bg-gradient-to-r from-[#C5A15B] to-[#F3DFB2] text-black'
                    : 'bg-red-600 hover:bg-red-500 text-white'
                }`}
              >
                {confirmAction === 'publish' ? 'تأكيد النشر الآن' : 'نعم، إلغاء النشر'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
