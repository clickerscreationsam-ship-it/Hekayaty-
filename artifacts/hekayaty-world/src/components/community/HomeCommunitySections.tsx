import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Feather,
  Loader2,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { MemberDiscoveryCard, type CommunityMemberCardData } from './MemberDiscoveryCard';

function HorizontalScrollControls({
  scrollRef,
  label,
}: {
  scrollRef: React.RefObject<HTMLDivElement | null>;
  label: string;
}) {
  const scrollByAmount = (direction: 'next' | 'prev') => {
    const el = scrollRef.current;
    if (!el) return;
    // In RTL, negative scrollLeft moves toward left/more cards
    const step = Math.max(280, Math.round(el.clientWidth * 0.75));
    el.scrollBy({
      left: direction === 'next' ? -step : step,
      behavior: 'smooth',
    });
  };

  return (
    <div className="hidden sm:flex items-center gap-2">
      <button
        type="button"
        onClick={() => scrollByAmount('prev')}
        aria-label={`السابق في ${label}`}
        className="w-9 h-9 rounded-full border border-[#D8C5A8] dark:border-[#C5A15B]/35 bg-[#FAF5ED] dark:bg-[#241A12] text-[#4A3525] dark:text-[#E1C58B] hover:border-[#C5A15B] flex items-center justify-center transition-colors shadow-sm"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => scrollByAmount('next')}
        aria-label={`التالي في ${label}`}
        className="w-9 h-9 rounded-full border border-[#D8C5A8] dark:border-[#C5A15B]/35 bg-[#FAF5ED] dark:bg-[#241A12] text-[#4A3525] dark:text-[#E1C58B] hover:border-[#C5A15B] flex items-center justify-center transition-colors shadow-sm"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
    </div>
  );
}

export function HomeCommunitySections() {
  const [writers, setWriters] = useState<CommunityMemberCardData[]>([]);
  const [publishingHouses, setPublishingHouses] = useState<CommunityMemberCardData[]>([]);
  const [readers, setReaders] = useState<CommunityMemberCardData[]>([]);
  const [featured, setFeatured] = useState<CommunityMemberCardData[]>([]);
  const [recentlyJoined, setRecentlyJoined] = useState<CommunityMemberCardData[]>([]);
  const [totals, setTotals] = useState({ writers: 0, publishingHouses: 0, readers: 0 });
  const [loading, setLoading] = useState(true);

  const [highlightMode, setHighlightMode] = useState<'featured' | 'recent'>('featured');
  const [writersPage, setWritersPage] = useState(1);
  const [readersPage, setReadersPage] = useState(1);
  const [loadingMoreWriters, setLoadingMoreWriters] = useState(false);
  const [loadingMoreReaders, setLoadingMoreReaders] = useState(false);

  const writersTrackRef = useRef<HTMLDivElement>(null);
  const readersTrackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    api
      .getCommunityHomepage()
      .then((res) => {
        if (!active) return;
        setWriters(Array.isArray(res?.writers) ? res.writers : []);
        setPublishingHouses(Array.isArray(res?.publishingHouses) ? res.publishingHouses : []);
        setReaders(Array.isArray(res?.readers) ? res.readers : []);
        setFeatured(Array.isArray(res?.featured) ? res.featured : []);
        setRecentlyJoined(Array.isArray(res?.recentlyJoined) ? res.recentlyJoined : []);
        if (res?.totals) setTotals(res.totals);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLoadMoreWriters = async () => {
    if (loadingMoreWriters) return;
    setLoadingMoreWriters(true);
    try {
      const nextPage = writersPage + 1;
      const res = await api.getCommunityDiscovery({ role: 'writer', page: nextPage, limit: 8 });
      const nextItems: CommunityMemberCardData[] = Array.isArray(res?.items) ? res.items : [];
      setWriters((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...nextItems.filter((item) => !seen.has(item.id))];
      });
      setWritersPage(nextPage);
    } finally {
      setLoadingMoreWriters(false);
    }
  };

  const handleLoadMoreReaders = async () => {
    if (loadingMoreReaders) return;
    setLoadingMoreReaders(true);
    try {
      const nextPage = readersPage + 1;
      const res = await api.getCommunityDiscovery({ role: 'reader', page: nextPage, limit: 8 });
      const nextItems: CommunityMemberCardData[] = Array.isArray(res?.items) ? res.items : [];
      setReaders((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...nextItems.filter((item) => !seen.has(item.id))];
      });
      setReadersPage(nextPage);
    } finally {
      setLoadingMoreReaders(false);
    }
  };

  if (loading) {
    return (
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-14" dir="rtl">
        <div className="glass-panel rounded-3xl p-10 border border-[#D8C5A8] dark:border-[#C5A15B]/25 flex items-center justify-center gap-3 text-[#604735] dark:text-[#E1C58B]">
          <Loader2 className="w-5 h-5 animate-spin text-[#C5A15B]" />
          <span className="text-sm font-semibold">جاري تحميل مجتمع كتّاب وقرّاء حكاياتي...</span>
        </div>
      </section>
    );
  }

  const hasAnyMembers =
    writers.length > 0 || publishingHouses.length > 0 || readers.length > 0;
  if (!hasAnyMembers) return null;

  const highlightMembers =
    highlightMode === 'featured' && featured.length > 0 ? featured : recentlyJoined;

  return (
    <div
      className="relative py-14 border-y border-[#D8C5A8]/60 dark:border-[#C5A15B]/20 bg-gradient-to-b from-[#FAF5ED]/60 via-[#F4EBD9]/45 to-[#FAF5ED]/60 dark:from-[#16100B] dark:via-[#1B130D] dark:to-[#130D08] font-arabic notranslate"
      dir="rtl"
      translate="no"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Community Intro Banner + Quick Search Link */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#D8C5A8]/70 dark:border-[#C5A15B]/20">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#8C6B32]/15 dark:bg-[#C5A15B]/15 text-[#6D4F1D] dark:text-[#E1C58B] text-xs font-bold border border-[#C5A15B]/35">
              <Users className="w-3.5 h-3.5" />
              <span>مجتمع حكاياتي الأدبي</span>
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-[#2A1F17] dark:text-[#F7F1E6]">
              اكتشف المبدعين ودور النشر والقرّاء
            </h2>
            <p className="text-xs sm:text-sm text-[#604735] dark:text-[#D5C7B2]/80 max-w-2xl leading-relaxed">
              تصفح الحسابات المسجلة على المنصة، تابع كتّابك المفضلين ودور النشر المشاركة، وتعرّف على قرّاء يشاركونك نفس الشغف الأدبي.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/community?tab=directory"
              className="py-2.5 px-5 rounded-xl bg-gradient-to-l from-[#8C6B32] to-[#C5A15B] hover:brightness-110 text-[#1A120B] font-bold text-xs shadow-md flex items-center gap-2 transition-all"
            >
              <Search className="w-3.5 h-3.5" />
              <span>البحث في دليل المجتمع ({totals.writers + totals.publishingHouses + totals.readers})</span>
            </Link>
          </div>
        </div>

        {/* A. DISCOVER WRITERS */}
        {writers.length > 0 && (
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h3 className="text-xl sm:text-2xl font-bold text-[#2A1F17] dark:text-[#F7F1E6] flex items-center gap-2.5">
                  <Feather className="w-5 h-5 text-[#8C6B32] dark:text-[#C5A15B]" />
                  <span>اكتشف الكتّاب والمبدعين</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E5D7BF] dark:bg-[#2B1F15] text-[#594332] dark:text-[#E1C58B] border border-[#C5A15B]/30">
                    {totals.writers}
                  </span>
                </h3>
                <p className="text-xs text-[#604735] dark:text-[#D5C7B2]/75 mt-1">
                  مؤلفو الروايات وسلاسل الكوميكس المسجلون في حكاياتي
                </p>
              </div>

              <div className="flex items-center gap-3">
                <HorizontalScrollControls scrollRef={writersTrackRef} label="الكتّاب" />
                <Link
                  href="/community?tab=directory&role=writer"
                  className="text-xs font-bold text-[#8C6B32] dark:text-[#E1C58B] hover:underline flex items-center gap-1"
                >
                  <span>كل الكتّاب</span>
                  <ChevronLeft className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div
              ref={writersTrackRef}
              className="flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory scrollbar-thin"
            >
              {writers.map((writer, idx) => (
                <div
                  key={writer.id}
                  className="w-[290px] sm:w-[310px] shrink-0 snap-start"
                >
                  <MemberDiscoveryCard member={writer} index={idx} className="h-full" />
                </div>
              ))}
            </div>

            {writers.length < totals.writers && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={handleLoadMoreWriters}
                  disabled={loadingMoreWriters}
                  className="px-5 py-2.5 rounded-xl border border-[#C5A15B]/45 bg-[#EFE5D4]/80 dark:bg-[#241A12] text-[#4A3525] dark:text-[#E1C58B] hover:bg-[#C5A15B]/20 text-xs font-bold transition-colors flex items-center gap-2 disabled:opacity-60"
                >
                  {loadingMoreWriters && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>عرض المزيد من الكتّاب ({writers.length} / {totals.writers})</span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* B. DISCOVER PUBLISHING HOUSES */}
        {publishingHouses.length > 0 && (
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h3 className="text-xl sm:text-2xl font-bold text-[#2A1F17] dark:text-[#F7F1E6] flex items-center gap-2.5">
                  <Building2 className="w-5 h-5 text-[#8C6B32] dark:text-[#C5A15B]" />
                  <span>اكتشف دور النشر</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E5D7BF] dark:bg-[#2B1F15] text-[#594332] dark:text-[#E1C58B] border border-[#C5A15B]/30">
                    {totals.publishingHouses}
                  </span>
                </h3>
                <p className="text-xs text-[#604735] dark:text-[#D5C7B2]/75 mt-1">
                  دور النشر الشريكة وكتالوجاتها المنشورة على المنصة
                </p>
              </div>

              <Link
                href="/community?tab=directory&role=publishing_house"
                className="text-xs font-bold text-[#8C6B32] dark:text-[#E1C58B] hover:underline flex items-center gap-1"
              >
                <span>دليل دور النشر</span>
                <ChevronLeft className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {publishingHouses.map((pub, idx) => (
                <MemberDiscoveryCard key={pub.id} member={pub} index={idx} />
              ))}
            </div>
          </section>
        )}

        {/* C. MEET OUR READERS */}
        {readers.length > 0 && (
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h3 className="text-xl sm:text-2xl font-bold text-[#2A1F17] dark:text-[#F7F1E6] flex items-center gap-2.5">
                  <Sparkles className="w-5 h-5 text-[#8C6B32] dark:text-[#C5A15B]" />
                  <span>تعرّف على قرّاء حكاياتي</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E5D7BF] dark:bg-[#2B1F15] text-[#594332] dark:text-[#E1C58B] border border-[#C5A15B]/30">
                    {totals.readers}
                  </span>
                </h3>
                <p className="text-xs text-[#604735] dark:text-[#D5C7B2]/75 mt-1">
                  أعضاء المجتمع المهتمون بالقراءة والمجموعات الأدبية
                </p>
              </div>

              <div className="flex items-center gap-3">
                <HorizontalScrollControls scrollRef={readersTrackRef} label="القرّاء" />
                <Link
                  href="/community?tab=directory&role=reader"
                  className="text-xs font-bold text-[#8C6B32] dark:text-[#E1C58B] hover:underline flex items-center gap-1"
                >
                  <span>كل القرّاء</span>
                  <ChevronLeft className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div
              ref={readersTrackRef}
              className="flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory scrollbar-thin"
            >
              {readers.map((reader, idx) => (
                <div
                  key={reader.id}
                  className="w-[280px] sm:w-[300px] shrink-0 snap-start"
                >
                  <MemberDiscoveryCard member={reader} index={idx} className="h-full" />
                </div>
              ))}
            </div>

            {readers.length < totals.readers && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={handleLoadMoreReaders}
                  disabled={loadingMoreReaders}
                  className="px-5 py-2.5 rounded-xl border border-[#C5A15B]/45 bg-[#EFE5D4]/80 dark:bg-[#241A12] text-[#4A3525] dark:text-[#E1C58B] hover:bg-[#C5A15B]/20 text-xs font-bold transition-colors flex items-center gap-2 disabled:opacity-60"
                >
                  {loadingMoreReaders && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>عرض المزيد من القرّاء ({readers.length} / {totals.readers})</span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* D. FEATURED & RECENTLY JOINED SPOTLIGHT STRIP */}
        {highlightMembers.length > 0 && (
          <section className="rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-[#FAF5ED]/75 dark:bg-[#19120C] p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Crown className="w-5 h-5 text-[#C5A15B]" />
                <h3 className="text-lg sm:text-xl font-bold text-[#2A1F17] dark:text-[#F7F1E6]">
                  أعضاء مميزون ومنضمّون حديثاً
                </h3>
              </div>

              <div className="inline-flex rounded-xl p-1 bg-[#EFE5D4] dark:bg-[#241A12] border border-[#D8C5A8] dark:border-[#C5A15B]/20 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setHighlightMode('featured')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    highlightMode === 'featured'
                      ? 'bg-[#C5A15B] text-[#1A120B] shadow-sm'
                      : 'text-[#604735] dark:text-[#D5C7B2]'
                  }`}
                >
                  أعضاء مميزون
                </button>
                <button
                  type="button"
                  onClick={() => setHighlightMode('recent')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    highlightMode === 'recent'
                      ? 'bg-[#C5A15B] text-[#1A120B] shadow-sm'
                      : 'text-[#604735] dark:text-[#D5C7B2]'
                  }`}
                >
                  انضموا حديثاً
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {highlightMembers.slice(0, 8).map((m) => (
                <Link
                  key={m.id}
                  href={m.profileUrl}
                  className="group p-3 rounded-2xl border border-[#D8C5A8]/70 dark:border-[#C5A15B]/20 bg-[#F4EBD9]/70 dark:bg-[#231911] hover:border-[#C5A15B] transition-all text-center space-y-2"
                >
                  <div className="w-12 h-12 mx-auto rounded-full overflow-hidden border border-[#C5A15B]/50 bg-[#2A1F17] flex items-center justify-center text-[#E1C58B] font-bold">
                    {m.avatarUrl ? (
                      <img src={m.avatarUrl} alt={m.displayName} className="w-full h-full object-cover" />
                    ) : (
                      <span>{String(m.displayName || 'ح').charAt(0)}</span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-[#2A1F17] dark:text-[#F7F1E6] truncate group-hover:text-[#8C6B32] dark:group-hover:text-[#E1C58B]">
                    {m.displayName}
                  </p>
                  <p className="text-[10px] font-mono text-[#7C634B] dark:text-[#C5A15B]/75 truncate" dir="ltr">
                    @{m.username}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
