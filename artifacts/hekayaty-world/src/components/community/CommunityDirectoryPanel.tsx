import React, { useEffect, useState } from 'react';
import {
  Building2,
  Crown,
  Feather,
  Loader2,
  Search,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { MemberDiscoveryCard, type CommunityMemberCardData } from './MemberDiscoveryCard';

export function CommunityDirectoryPanel({ initialRole = 'all' }: { initialRole?: string }) {
  const safeInitialRole = initialRole === 'reader' ? 'all' : initialRole;
  const [role, setRole] = useState<string>(safeInitialRole);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [genre, setGenre] = useState('');
  const [sort, setSort] = useState('featured');
  const [featuredOnly, setFeaturedOnly] = useState(false);

  const [items, setItems] = useState<CommunityMemberCardData[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [counts, setCounts] = useState({ all: 0, writers: 0, publishingHouses: 0, readers: 0 });
  const [availableGenres, setAvailableGenres] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setRole(initialRole === 'reader' ? 'all' : initialRole);
  }, [initialRole]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(searchQuery.trim()), 250);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getCommunityDiscovery({
        role,
        q: debouncedQ,
        genre,
        sort,
        featured: featuredOnly,
        page: 1,
        limit: 12,
      })
      .then((res) => {
        if (!active) return;
        setItems(Array.isArray(res?.items) ? res.items : []);
        setPage(1);
        setTotal(res?.total || 0);
        setHasMore(Boolean(res?.hasMore));
        if (res?.counts) setCounts(res.counts);
        if (Array.isArray(res?.availableGenres)) setAvailableGenres(res.availableGenres);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [role, debouncedQ, genre, sort, featuredOnly]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await api.getCommunityDiscovery({
        role,
        q: debouncedQ,
        genre,
        sort,
        featured: featuredOnly,
        page: nextPage,
        limit: 12,
      });
      const nextItems: CommunityMemberCardData[] = Array.isArray(res?.items) ? res.items : [];
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...nextItems.filter((x) => !seen.has(x.id))];
      });
      setPage(nextPage);
      setHasMore(Boolean(res?.hasMore));
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Search & Controls Panel */}
      <div className="rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-[#FAF5ED]/90 dark:bg-[#1B130D] p-5 sm:p-6 space-y-5 shadow-md">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Search Input */}
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-[#8C6B32] dark:text-[#C5A15B] absolute right-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالاسم أو @اسم_المستخدم أو الاهتمامات..."
              className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-[#EFE5D4]/70 dark:bg-[#241A12] border border-[#D8C5A8] dark:border-[#C5A15B]/25 text-xs sm:text-sm text-[#2A1F17] dark:text-[#F7F1E6] placeholder:text-[#7C634B]/70 focus:outline-none focus:border-[#C5A15B]"
            />
          </div>

          {/* Genre Filter */}
          <div className="lg:col-span-3">
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE5D4]/70 dark:bg-[#241A12] border border-[#D8C5A8] dark:border-[#C5A15B]/25 text-xs sm:text-sm text-[#2A1F17] dark:text-[#F7F1E6] focus:outline-none focus:border-[#C5A15B]"
            >
              <option value="">كل التصنيفات والاهتمامات</option>
              {availableGenres.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          {/* Sort */}
          <div className="lg:col-span-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#EFE5D4]/70 dark:bg-[#241A12] border border-[#D8C5A8] dark:border-[#C5A15B]/25 text-xs sm:text-sm text-[#2A1F17] dark:text-[#F7F1E6] focus:outline-none focus:border-[#C5A15B]"
            >
              <option value="featured">الأبرز أولاً</option>
              <option value="works">الأكثر أعمالاً</option>
              <option value="followers">الأكثر متابعة</option>
              <option value="newest">المنضمّون حديثاً</option>
            </select>
          </div>

          {/* Featured Toggle */}
          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={() => setFeaturedOnly((v) => !v)}
              className={`w-full py-2.5 px-3.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                featuredOnly
                  ? 'bg-gradient-to-l from-[#8C6B32] to-[#C5A15B] text-[#1A120B] border-transparent shadow-sm'
                  : 'bg-[#EFE5D4]/70 dark:bg-[#241A12] text-[#4A3525] dark:text-[#E1C58B] border-[#D8C5A8] dark:border-[#C5A15B]/25'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>المميزون فقط</span>
            </button>
          </div>
        </div>

        {/* Role Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {[
            { id: 'all', label: 'جميع المبدعين', count: counts.writers + counts.publishingHouses, icon: Users },
            { id: 'writer', label: 'الكتّاب والمبدعون', count: counts.writers, icon: Feather },
            { id: 'publishing_house', label: 'دور النشر', count: counts.publishingHouses, icon: Building2 },
          ].map(({ id, label, count, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setRole(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all ${
                role === id
                  ? 'bg-gradient-to-l from-[#8C6B32] to-[#C5A15B] text-[#1A120B] border-transparent shadow-sm'
                  : 'bg-[#EFE5D4]/60 dark:bg-[#241A12] text-[#594332] dark:text-[#D5C7B2] border-[#D8C5A8] dark:border-[#C5A15B]/20 hover:border-[#C5A15B]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/15 dark:bg-black/30">
                {count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-xs text-[#604735] dark:text-[#E1C58B]">
          <Loader2 className="w-5 h-5 animate-spin text-[#C5A15B]" />
          <span>جاري البحث في مجتمع حكاياتي...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-[#D8C5A8] dark:border-[#C5A15B]/25 bg-[#FAF5ED]/80 dark:bg-[#1B130D] p-10 text-center space-y-2">
          <Users className="w-10 h-10 mx-auto text-[#C5A15B]/50" />
          <h3 className="text-base font-bold text-[#2A1F17] dark:text-[#F7F1E6]">
            لا توجد حسابات مطابقة لبحثك
          </h3>
          <p className="text-xs text-[#7C634B] dark:text-[#D5C7B2]/70">
            جرّب تغيير كلمة البحث أو تصفية الدور أو التصنيف الأدبي.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {items.map((member, idx) => (
              <MemberDiscoveryCard key={member.id} member={member} index={idx} />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="px-6 py-3 rounded-xl bg-gradient-to-l from-[#8C6B32] to-[#C5A15B] text-[#1A120B] font-bold text-xs shadow-md hover:brightness-110 flex items-center gap-2 disabled:opacity-60"
              >
                {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>عرض المزيد ({items.length} من {total})</span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
