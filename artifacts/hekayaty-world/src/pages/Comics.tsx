import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'wouter';
import { Search, BookOpen, Star, ChevronDown, SlidersHorizontal, X, FileText, Layers, ChevronLeft } from 'lucide-react';
import { useComics, useSeries } from '@/lib/hooks';
import { SEOHead } from '@/components/common/SEOHead';
import { useAppStore } from '@/stores/useAppStore';
import type { Comic } from '@/types';

const GENRES = ['الكل', 'أكشن', 'خيال', 'خيال علمي', 'رعب', 'دراما', 'مغامرة'];
const CLASSIFICATIONS = ['الكل', 'حكاياتي الأصلية', 'حكاياتي المختارة', 'تعاون رسمي'];
const SORTS = [
  { value: 'newest', label: 'الأحدث' },
  { value: 'oldest', label: 'الأقدم' },
  { value: 'rating', label: 'الأعلى تقييمًا' },
  { value: 'reads', label: 'الأكثر قراءة' },
];

function getRatingStars(rating: number) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  return { full, half, empty: 5 - full - (half ? 1 : 0) };
}

function classificationLabel(comic: Comic): string {
  const cls = (comic as any).classification;
  if (cls === 'original') return 'حكاياتي الأصلية';
  if (cls === 'hekayaty_selected') return 'حكاياتي المختارة';
  if (cls === 'official_collaboration') return 'تعاون رسمي';
  return 'حكاياتي الأصلية';
}

function classificationColor(comic: Comic): string {
  const cls = (comic as any).classification;
  if (cls === 'hekayaty_selected') return 'bg-rich-turquoise/15 text-deep-teal dark:text-rich-turquoise border border-rich-turquoise/40';
  if (cls === 'official_collaboration') return 'bg-purple-600/15 text-purple-700 dark:text-purple-300 border border-purple-500/30';
  return 'bg-deep-teal/15 text-deep-teal dark:bg-antique-gold/20 dark:text-antique-gold border border-deep-teal/30 dark:border-antique-gold/30';
}

function getSeriesName(comic: Comic): string {
  return (comic as any).seriesTitle || (comic as any).series || '';
}

function getGenresAr(comic: Comic): string[] {
  if ((comic as any).genresAr) return (comic as any).genresAr as string[];
  const map: Record<string, string> = {
    Action: 'أكشن', Fantasy: 'خيال', 'Sci-Fi': 'خيال علمي',
    Horror: 'رعب', Drama: 'دراما', Adventure: 'مغامرة',
    Magic: 'خيال', Thriller: 'أكشن', Cyberpunk: 'خيال علمي',
  };
  return ((comic as any).genre || []).map((g: string) => map[g] || g);
}

function getTitleAr(comic: Comic): string {
  return (comic as any).titleAr || (comic as any).title || '';
}

// group comics by series name
function groupBySeries(list: Comic[]): { series: string; items: Comic[] }[] {
  const map = new Map<string, Comic[]>();
  for (const c of list) {
    const key = getSeriesName(c) || 'بدون سلسلة';
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(c);
  }
  return Array.from(map.entries()).map(([series, items]) => ({ series, items }));
}

// ── Comic Card ────────────────────────────────────────────────────────────────

function ComicCard({ comic, index }: { comic: Comic; index: number }) {
  const stars = getRatingStars(comic.rating);
  const titleAr = getTitleAr(comic);
  const seriesName = getSeriesName(comic);
  const clsLabel = classificationLabel(comic);
  const clsColor = classificationColor(comic);

  const coverImg = comic.coverImage || '/assets/generated_images/comic_1.jpg';
  const coverStyle = coverImg.startsWith('linear-gradient')
    ? { background: coverImg }
    : { backgroundImage: `url(${coverImg})` };
  const targetHref = (comic as any).targetUrl || `/comics/${comic.id}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.4 }}
      className="group"
    >
      <Link href={targetHref}>
        <div className="cursor-pointer">
          {/* Cover */}
          <div className="relative aspect-[2/3] rounded-xl overflow-hidden border border-soft-sand/50 dark:border-white/10 group-hover:border-deep-teal/60 dark:group-hover:border-antique-gold/60 transition-all duration-300 shadow-md group-hover:shadow-xl">
            <div
              className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
              style={coverStyle}
            />
            {/* gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

            {/* Year badge */}
            <div className="absolute top-2 right-2 bg-midnight-navy/80 dark:bg-black/80 backdrop-blur-md px-2 py-1 rounded text-xs font-bold text-warm-ivory border border-soft-sand/30 dark:border-white/10">
              {comic.year}
            </div>

            {/* Classification badge */}
            <div className={`absolute top-2 left-2 px-2 py-1 rounded text-xs font-bold backdrop-blur-md ${clsColor}`}>
              {clsLabel}
            </div>

            {/* Read now overlay */}
            <div className="absolute bottom-0 left-0 right-0 p-3 translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
              <button className="w-full py-2 bg-deep-teal text-white font-bold rounded-lg flex items-center justify-center gap-2 text-sm hover:bg-deep-teal/90 dark:bg-antique-gold dark:text-midnight-navy dark:hover:bg-champagne-gold transition-colors shadow-lg">
                <BookOpen className="w-4 h-4" />
                اقرأ الآن
              </button>
            </div>
          </div>

          {/* Info below */}
          <div className="mt-3 space-y-1 text-right">
            <h3 className="font-bold text-foreground text-sm leading-tight group-hover:text-deep-teal dark:group-hover:text-antique-gold transition-colors line-clamp-2 font-arabic">
              {titleAr}
            </h3>
            <div className="flex items-center justify-between text-xs text-foreground/60">
              <span className="text-deep-teal dark:text-antique-gold font-semibold">#{comic.issueNumber}</span>
              <span className="truncate max-w-[70%]">{seriesName}</span>
            </div>
            {/* Stars */}
            <div className="flex items-center gap-0.5 justify-end">
              {Array.from({ length: stars.full }).map((_, i) => (
                <Star key={`f${i}`} className="w-3 h-3 text-antique-gold fill-antique-gold" />
              ))}
              {stars.half && <Star key="h" className="w-3 h-3 text-antique-gold fill-antique-gold/50" />}
              {Array.from({ length: stars.empty }).map((_, i) => (
                <Star key={`e${i}`} className="w-3 h-3 text-soft-sand/50 dark:text-white/20" />
              ))}
              <span className="text-xs text-foreground/50 mr-1">{comic.rating}</span>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function Comics() {
  const { language } = useAppStore();
  const isEn = language === 'en';
  const { data: comics = [], isLoading: comicsLoading } = useComics();
  const { data: allSeries = [], isLoading: seriesLoading } = useSeries();
  const isLoading = comicsLoading || seriesLoading;
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState('الكل');
  const [classification, setClassification] = useState('الكل');
  const [sort, setSort] = useState('newest');
  const [worldFilter, setWorldFilter] = useState('الكل');
  const [showFilters, setShowFilters] = useState(false);

  // Filter comic / hybrid series (and legacy series without format)
  const filteredComicSeries = useMemo(() => {
    let list = (allSeries as any[]).filter(
      (s) => !s.format || s.format === 'comic' || s.format === 'hybrid'
    );

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((s) => {
        const titleAr = (s.titleAr || s.title_ar || '').toLowerCase();
        const titleEn = (s.titleEn || s.title_en || '').toLowerCase();
        const desc = (s.descriptionAr || s.description_ar || '').toLowerCase();
        return titleAr.includes(q) || titleEn.includes(q) || desc.includes(q);
      });
    }

    if (genre !== 'الكل') {
      list = list.filter((s) => {
        const gs: string[] = s.genresAr || (s.genre ? [s.genre] : []);
        return gs.some((g) => g.includes(genre));
      });
    }

    if (classification !== 'الكل') {
      list = list.filter((s) => {
        const cls = s.classification;
        const label =
          cls === 'hekayaty_selected' || cls === 'selected'
            ? 'حكاياتي المختارة'
            : cls === 'official_collaboration'
            ? 'تعاون رسمي'
            : 'حكاياتي الأصلية';
        return label === classification;
      });
    }

    if (worldFilter !== 'الكل') {
      list = list.filter((s) => (s.worldNameAr || s.world_name_ar || s.worldId) === worldFilter);
    }

    return list;
  }, [allSeries, search, genre, classification, worldFilter]);

  // Collect unique worlds from comics & comic series
  const worldNames = useMemo(() => {
    const names = new Set<string>();
    comics.forEach((c) => {
      if ((c as any).worldNameAr) names.add((c as any).worldNameAr);
      else if (c.worldId) names.add(c.worldId);
    });
    (allSeries as any[]).forEach((s) => {
      if (!s.format || s.format === 'comic' || s.format === 'hybrid') {
        if (s.worldNameAr || s.world_name_ar) names.add(s.worldNameAr || s.world_name_ar);
        else if (s.worldId) names.add(s.worldId);
      }
    });
    return ['الكل', ...Array.from(names)];
  }, [comics, allSeries]);

  const filtered = useMemo(() => {
    let list = [...comics];

    // search
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((c) => {
        const titleAr = getTitleAr(c).toLowerCase();
        const titleEn = ((c as any).title || '').toLowerCase();
        const seriesName = getSeriesName(c).toLowerCase();
        return titleAr.includes(q) || titleEn.includes(q) || seriesName.includes(q);
      });
    }

    // genre
    if (genre !== 'الكل') {
      list = list.filter((c) => getGenresAr(c).includes(genre));
    }

    // classification
    if (classification !== 'الكل') {
      list = list.filter((c) => classificationLabel(c) === classification);
    }

    // world
    if (worldFilter !== 'الكل') {
      list = list.filter((c) => {
        const wn = (c as any).worldNameAr || c.worldId;
        return wn === worldFilter;
      });
    }

    // sort
    list.sort((a, b) => {
      if (sort === 'newest') return (b.year || 0) - (a.year || 0);
      if (sort === 'oldest') return (a.year || 0) - (b.year || 0);
      if (sort === 'rating') return (b.rating || 0) - (a.rating || 0);
      return 0;
    });

    return list;
  }, [comics, search, genre, classification, sort, worldFilter]);

  const issueComics = useMemo(() => {
    const comicSeriesIds = new Set(filteredComicSeries.map((s) => s.id));
    // Avoid duplicating series-level placeholder cards when already shown in Comic Series section
    return filtered.filter(
      (c) => !((c as any).source === 'series_platform' && comicSeriesIds.has(c.seriesId))
    );
  }, [filtered, filteredComicSeries]);

  const grouped = useMemo(() => groupBySeries(issueComics), [issueComics]);

  const hasActiveFilters = genre !== 'الكل' || classification !== 'الكل' || worldFilter !== 'الكل';

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 notranslate" dir="rtl" translate="no">
      <SEOHead
        title={isEn ? 'Arabic Comics & Graphic Novels' : 'قصص مصورة وكوميكس عربية'}
        description={
          isEn
            ? 'Browse and read original Arabic comics and interconnected graphic novel issues on Hekayaty.'
            : 'تصفح واقرأ أضخم مكتبة للكوميكس والقصص المصورة العربية ذات الحبكة المترابطة والرسومات الأصلية على حكاياتي.'
        }
        canonicalUrl="/comics"
        ogType="website"
      />
      <div className="max-w-7xl mx-auto">

        {/* ── Header ── */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-12 text-right"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-deep-teal/10 dark:bg-antique-gold/10 border border-deep-teal/20 dark:border-antique-gold/30 text-deep-teal dark:text-antique-gold text-xs font-semibold mb-3">
            <BookOpen className="w-3.5 h-3.5" />
            <span>السرد المصور والروايات البصرية</span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-4xl md:text-6xl font-cinzel font-bold mb-4">
                <span className="text-deep-teal dark:gold-gradient">مكتبة الكوميكس</span>
              </h1>
              <p className="text-lg text-foreground/70 font-arabic max-w-2xl leading-relaxed">
                استكشف القصص الملحمية التي تُشكّل كون حكاياتي — اقرأ الإصدارات فورًا أو أضفها إلى مجموعتك الأدبية.
              </p>
            </div>
            <Link
              href="/reader"
              className="self-start sm:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-antique-gold/15 hover:bg-antique-gold/25 text-antique-gold border border-antique-gold/30 text-xs font-bold transition-all shadow-md group"
            >
              <FileText className="w-4 h-4 group-hover:scale-110 transition-transform" />
              <span>القارئ الذكي (رفع PDF أو قراءة حرة)</span>
            </Link>
          </div>
        </motion.div>

        {/* ── Search + Filter Bar ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass-card p-4 sm:p-5 rounded-2xl mb-8 space-y-4 border border-soft-sand/50 dark:border-white/10"
        >
          {/* Top row: search + filter toggle */}
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-foreground/40" />
              <input
                type="text"
                placeholder="ابحث بالعنوان أو السلسلة..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-soft-cream/50 dark:bg-black/50 border border-soft-sand/60 dark:border-white/10 rounded-full py-3 pr-11 pl-4 text-foreground placeholder:text-foreground/40 focus:border-deep-teal dark:focus:border-antique-gold/50 outline-none transition-colors font-arabic text-right"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40 hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Sort */}
            <div className="relative">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="bg-soft-cream/50 dark:bg-black/50 border border-soft-sand/60 dark:border-white/10 rounded-full px-5 py-3 text-foreground outline-none focus:border-deep-teal dark:focus:border-antique-gold/50 cursor-pointer appearance-none pr-10 font-arabic text-right"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/40 pointer-events-none" />
            </div>

            {/* Filter toggle */}
            <button
              onClick={() => setShowFilters((v) => !v)}
              className={`flex items-center gap-2 px-5 py-3 rounded-full border transition-colors font-arabic ${
                showFilters || hasActiveFilters
                  ? 'border-deep-teal bg-deep-teal/10 text-deep-teal dark:border-antique-gold dark:bg-antique-gold/10 dark:text-antique-gold'
                  : 'border-soft-sand/60 dark:border-white/10 text-foreground/70 hover:border-deep-teal/40 dark:hover:border-white/30'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              فلترة
              {hasActiveFilters && <span className="w-2 h-2 bg-deep-teal dark:bg-antique-gold rounded-full" />}
            </button>
          </div>

          {/* Expanded filters */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden space-y-4 pt-3 border-t border-soft-sand/40 dark:border-white/5"
              >
                {/* Genre */}
                <div>
                  <span className="text-xs text-foreground/60 font-arabic mb-2 block font-medium">التصنيف الأدبي</span>
                  <div className="flex flex-wrap gap-2">
                    {GENRES.map((g) => (
                      <button
                        key={g}
                        onClick={() => setGenre(g)}
                        className={`px-4 py-1.5 rounded-full text-sm font-arabic transition-colors ${
                          genre === g
                            ? 'bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold shadow-sm'
                            : 'bg-soft-cream/60 dark:bg-white/5 text-foreground/70 dark:text-white/60 hover:bg-soft-cream dark:hover:bg-white/10 border border-soft-sand/40 dark:border-white/10'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Classification */}
                <div>
                  <span className="text-xs text-foreground/60 font-arabic mb-2 block font-medium">نوع الإصدار</span>
                  <div className="flex flex-wrap gap-2">
                    {CLASSIFICATIONS.map((c) => (
                      <button
                        key={c}
                        onClick={() => setClassification(c)}
                        className={`px-4 py-1.5 rounded-full text-sm font-arabic transition-colors ${
                          classification === c
                            ? 'bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold shadow-sm'
                            : 'bg-soft-cream/60 dark:bg-white/5 text-foreground/70 dark:text-white/60 hover:bg-soft-cream dark:hover:bg-white/10 border border-soft-sand/40 dark:border-white/10'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                {/* World filter */}
                <div>
                  <span className="text-xs text-foreground/60 font-arabic mb-2 block font-medium">العالم</span>
                  <div className="flex flex-wrap gap-2">
                    {worldNames.map((w) => (
                      <button
                        key={w}
                        onClick={() => setWorldFilter(w)}
                        className={`px-4 py-1.5 rounded-full text-sm font-arabic transition-colors ${
                          worldFilter === w
                            ? 'bg-deep-teal text-white dark:bg-antique-gold dark:text-midnight-navy font-bold shadow-sm'
                            : 'bg-soft-cream/60 dark:bg-white/5 text-foreground/70 dark:text-white/60 hover:bg-soft-cream dark:hover:bg-white/10 border border-soft-sand/40 dark:border-white/10'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* ── Results ── */}
        {isLoading ? (
          <div className="flex justify-center py-24">
            <div className="w-10 h-10 rounded-full border-4 border-deep-teal/30 border-t-deep-teal dark:border-antique-gold/30 dark:border-t-antique-gold animate-spin" />
          </div>
        ) : filteredComicSeries.length === 0 && issueComics.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-32"
          >
            <BookOpen className="w-16 h-16 mx-auto mb-6 text-foreground/20" />
            <h3 className="text-xl font-cinzel text-foreground/70 mb-2">
              {comics.length === 0 && filteredComicSeries.length === 0 ? 'لا توجد أعداد أو سلاسل كوميكس منشورة حالياً' : 'لا توجد نتائج مطابقة'}
            </h3>
            <p className="text-foreground/50 font-arabic text-sm">
              {comics.length === 0 && filteredComicSeries.length === 0
                ? 'سيتم إدراج الإصدارات والسلاسل المصورة فور نشرها في قاعدة البيانات.'
                : 'جرّب تعديل كلمات البحث أو الفلاتر'}
            </p>
          </motion.div>
        ) : (
          <div className="space-y-16">
            {/* ── Comic Series Section ── */}
            {filteredComicSeries.length > 0 && (
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="flex items-center gap-4 mb-6">
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent to-deep-teal/20 dark:to-antique-gold/20" />
                  <div className="text-right flex items-center gap-2">
                    <div>
                      <h2 className="text-xl font-cinzel font-bold text-foreground flex items-center gap-2">
                        <Layers className="w-5 h-5 text-deep-teal dark:text-antique-gold" />
                        <span>سلاسل الكوميكس المصورة</span>
                      </h2>
                      <p className="text-xs text-foreground/50 font-arabic">{filteredComicSeries.length} سلسلة</p>
                    </div>
                  </div>
                  <div className="w-1.5 h-7 bg-deep-teal dark:bg-antique-gold rounded-full" />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-6">
                  {filteredComicSeries.map((s) => {
                    const cleanDesc = String(s.descriptionAr || s.description_ar || '')
                      .replace(/^#+\s*/gm, '')
                      .replace(/#+\s*/g, '')
                      .replace(/\*\*/g, '')
                      .trim();

                    return (
                      <Link
                        key={s.id}
                        href={`/series/${s.slug || s.id}`}
                        className="glass-panel p-2.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-soft-sand/50 dark:border-white/10 hover:border-deep-teal/50 dark:hover:border-antique-gold/50 transition-all flex flex-col justify-between group shadow-md hover:shadow-xl hover:-translate-y-1"
                      >
                        <div>
                          <div className="relative aspect-[2/3] rounded-xl sm:rounded-2xl overflow-hidden mb-2.5 sm:mb-3.5 bg-soft-cream/30 dark:bg-zinc-900">
                            <img
                              src={s.coverImage || s.cover_image_url || '/assets/generated_images/comic_1.jpg'}
                              alt={s.titleAr || s.title_ar}
                              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                            />
                            <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 px-2 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-midnight-navy/80 dark:bg-black/80 backdrop-blur-md text-warm-ivory border border-white/15">
                              {s.format === 'hybrid' ? 'كوميكس ورواية' : 'سلسلة مصورة'}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5 text-[10px] sm:text-[11px]">
                            <span className="px-2 py-0.5 rounded bg-deep-teal/10 dark:bg-white/5 text-deep-teal dark:text-antique-gold font-bold">
                              {s.status === 'ongoing' ? 'مستمرة' : s.status === 'completed' ? 'مكتملة' : 'متاحة'}
                            </span>
                            <span className="text-foreground/60">{s.issueCount || 1} فصول/أعداد</span>
                          </div>

                          <h3 className="text-sm sm:text-base font-bold text-foreground font-cinzel group-hover:text-deep-teal dark:group-hover:text-antique-gold transition-colors mb-1 line-clamp-1">
                            {s.titleAr || s.title_ar}
                          </h3>
                          <p className="text-[11px] sm:text-xs text-foreground/65 line-clamp-2 leading-relaxed">
                            {cleanDesc}
                          </p>
                        </div>

                        <div className="pt-2.5 sm:pt-3 mt-2.5 sm:mt-3 border-t border-soft-sand/40 dark:border-white/5 flex items-center justify-between text-[11px] sm:text-xs text-deep-teal dark:text-antique-gold font-semibold">
                          <span>استكشف السلسلة والأعداد</span>
                          <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </motion.section>
            )}

            {/* ── Individual Comic Issues / Episodes ── */}
            {grouped.map(({ series, items }, gIdx) => (
              <motion.section
                key={series}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: gIdx * 0.1 }}
              >
                {/* Series header */}
                <div className="flex items-center gap-4 mb-6">
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent to-deep-teal/20 dark:to-antique-gold/20" />
                  <div className="text-right">
                    <h2 className="text-lg font-cinzel font-bold text-foreground">{series}</h2>
                    <p className="text-xs text-foreground/50 font-arabic">{items.length} إصدار</p>
                  </div>
                  <div className="w-1.5 h-7 bg-deep-teal dark:bg-antique-gold rounded-full" />
                </div>

                {/* Comics row */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
                  {items.map((comic, i) => (
                    <ComicCard key={comic.id} comic={comic} index={i} />
                  ))}
                </div>
              </motion.section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
