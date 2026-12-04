import React, { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { Crown, Check, Sparkles, Gift, ArrowLeft, ShieldCheck, Clock } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/useAuthStore';

export function HomeSubscriptionSection() {
  const { isAuthenticated } = useAuthStore();
  const [plans, setPlans] = useState<any[]>([]);
  const [subStatus, setSubStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.getSubscriptionPlans().catch(() => []),
      isAuthenticated ? api.getMySubscription().catch(() => null) : Promise.resolve(null),
    ])
      .then(([fetchedPlans, mySub]) => {
        if (!active) return;
        setPlans(Array.isArray(fetchedPlans) ? fetchedPlans : []);
        setSubStatus(mySub);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  if (!loading && plans.length === 0) {
    return null;
  }

  return (
    <section
      id="subscription-packages"
      className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-14 font-arabic"
      dir="rtl"
    >
      <div className="glass-panel rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/30 p-6 sm:p-10 lg:p-12 relative overflow-hidden shadow-xl">
        {/* Ambient Accent Glow */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[220px] bg-[#087C7B]/10 dark:bg-[#D4AF37]/10 blur-[110px] pointer-events-none rounded-full" />

        <div className="relative z-10 space-y-8">
          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#087C7B]/10 dark:bg-[#D4AF37]/15 border border-[#087C7B]/30 dark:border-[#D4AF37]/35 text-[#087C7B] dark:text-[#E1C58B] text-xs font-bold">
                <Crown className="w-4 h-4" />
                <span>باقات اشتراك حكاياتي بلس</span>
              </span>
              <h2 className="text-2xl sm:text-4xl font-black text-[#2A1F17] dark:text-white leading-tight">
                افتح مكتبة حكاياتي الكاملة{' '}
                <span className="text-[#087C7B] dark:text-[#D4AF37]">بلا حدود</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#604735] dark:text-zinc-300 leading-relaxed">
                اشترك الآن للوصول الكامل إلى جميع الروايات، الفصول المتسلسلة، أعداد الكوميكس المصورة، وحلقات لغز حكاياتي اليومي بدون قيود.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/subscribe/redeem"
                className="px-4 py-2.5 rounded-xl bg-[#EFE5D4] dark:bg-white/5 hover:bg-[#087C7B]/10 dark:hover:bg-white/10 text-[#2A1F17] dark:text-zinc-200 border border-[#D8C5A8] dark:border-white/15 text-xs font-bold flex items-center gap-2 transition-all"
              >
                <Gift className="w-4 h-4 text-[#087C7B] dark:text-[#D4AF37]" />
                <span>تفعيل كود هدية</span>
              </Link>
              <Link
                href="/subscribe"
                className="px-4 py-2.5 rounded-xl bg-[#087C7B] dark:bg-[#C5A15B] text-[#F7F1E6] dark:text-[#111C2B] text-xs font-bold hover:brightness-110 transition-all flex items-center gap-1.5 shadow-md"
              >
                <span>مقارنة كل الباقات</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Active Subscription / Pending Payment Notice */}
          {subStatus?.isSubscriber && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300 font-bold">
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <span>
                  {subStatus.isAdmin
                    ? 'عضوية الإدارة نشطة — لديك وصول كامل لجميع الأعمال الحصرية.'
                    : `اشتراكك نشط حالياً! متبقي ${subStatus.remainingDays} يوماً — عند اختيار باقة جديدة تضاف تلقائياً بعد انتهاء باقتك.`}
                </span>
              </div>
              <Link
                href="/profile"
                className="text-xs font-bold text-[#087C7B] dark:text-[#E1C58B] hover:underline"
              >
                تفاصيل اشتراكي
              </Link>
            </div>
          )}

          {subStatus?.activePaymentRequest && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-300 font-bold">
                <Clock className="w-5 h-5 shrink-0" />
                <span>
                  لديك طلب اشتراك قيد المتابعة ({subStatus.activePaymentRequest.planNameAr})
                </span>
              </div>
              <Link
                href="/subscribe/payment"
                className="px-3.5 py-1.5 rounded-xl bg-amber-500 text-black font-bold text-xs hover:bg-amber-400 transition"
              >
                متابعة حالة الطلب
              </Link>
            </div>
          )}

          {/* Packages Grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-80 rounded-3xl bg-[#EFE5D4]/60 dark:bg-zinc-900/50 border border-[#D8C5A8]/60 dark:border-white/5 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {plans.map((plan: any) => {
                const isFeatured = Boolean(plan.isFeatured);
                const features: string[] = Array.isArray(plan.features) ? plan.features : [];

                return (
                  <div
                    key={plan.id}
                    className={`relative rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all duration-300 ${
                      isFeatured
                        ? 'bg-[#FAF5ED] dark:bg-gradient-to-b dark:from-zinc-900/95 dark:via-zinc-900/80 dark:to-black border-2 border-[#087C7B] dark:border-[#D4AF37] shadow-[0_12px_35px_rgba(8,124,123,0.16)] dark:shadow-[0_0_30px_rgba(212,175,55,0.2)]'
                        : 'bg-[#F7F1E6]/80 dark:bg-zinc-950/75 border border-[#D8C5A8] dark:border-white/10 hover:border-[#087C7B]/60 dark:hover:border-[#D4AF37]/50 shadow-md'
                    }`}
                  >
                    {isFeatured && (
                      <div className="absolute -top-3.5 right-6 px-3.5 py-1 rounded-full bg-[#087C7B] dark:bg-gradient-to-r dark:from-amber-500 dark:to-[#D4AF37] text-[#F7F1E6] dark:text-black text-[11px] font-black shadow-md flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        <span>الباقة المميزة</span>
                      </div>
                    )}

                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3 pt-1">
                        <h3 className="text-lg sm:text-xl font-black text-[#2A1F17] dark:text-white leading-snug">
                          {plan.nameAr}
                        </h3>
                        <span className="px-2.5 py-1 rounded-full bg-[#EFE5D4] dark:bg-zinc-800 text-[#604735] dark:text-zinc-300 text-[11px] font-bold shrink-0">
                          {plan.durationDays} يوماً
                        </span>
                      </div>

                      {plan.descriptionAr && (
                        <p className="text-xs text-[#604735] dark:text-zinc-400 leading-relaxed mb-5 min-h-[36px]">
                          {plan.descriptionAr}
                        </p>
                      )}

                      <div className="flex items-baseline gap-2 pb-5 mb-5 border-b border-[#D8C5A8]/60 dark:border-zinc-800">
                        <span className="text-3xl sm:text-4xl font-black text-[#087C7B] dark:text-[#E1C58B] font-mono">
                          {plan.priceEgp}
                        </span>
                        <span className="text-xs font-bold text-[#604735] dark:text-zinc-400">
                          ج.م / {plan.durationDays} يوم
                        </span>
                      </div>

                      <ul className="space-y-2.5 mb-7">
                        {features.slice(0, 4).map((feat, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-xs text-[#2A1F17] dark:text-zinc-300 leading-relaxed"
                          >
                            <Check className="w-4 h-4 text-[#087C7B] dark:text-[#D4AF37] shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link
                      href={`/subscribe?plan=${encodeURIComponent(plan.id)}`}
                      className={`w-full py-3.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
                        isFeatured
                          ? 'bg-[#087C7B] hover:bg-[#075B5C] dark:bg-gradient-to-r dark:from-amber-500 dark:to-[#D4AF37] text-[#F7F1E6] dark:text-black shadow-md'
                          : 'bg-[#EFE5D4] hover:bg-[#087C7B] text-[#2A1F17] hover:text-[#F7F1E6] dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700 border border-[#D8C5A8] dark:border-zinc-700'
                      }`}
                    >
                      <span>اشترك في هذه الباقة</span>
                      <ArrowLeft className="w-4 h-4" />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
