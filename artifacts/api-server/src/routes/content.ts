import { Router, type IRouter } from 'express';
import { fetchAllRows, supabaseAdmin } from '../lib/supabase';
import { getPublicationStatus, isDraft, syncPublicationStatuses } from '../lib/publicationStatus';
import { checkUserSubscriptionStatus, isSubscriptionGateActive } from '../services/subscriptionService';

const router: IRouter = Router();

// ---------------------------------------------------------------------------
// Helpers for normalizing Supabase snake_case to frontend camelCase
// ---------------------------------------------------------------------------
function mapWorld(w: any) {
  if (!w) return null;
  return {
    ...w,
    id: w.id,
    nameAr: w.name_ar,
    nameEn: w.name_en,
    descriptionAr: w.description_ar,
    descriptionEn: w.description_en,
    ruler: w.ruler,
    rulerAr: w.ruler_ar,
    alignment: w.alignment,
    climate: w.climate,
    climateAr: w.climate_ar,
    history: w.history,
    historyAr: w.history_ar,
    image: w.image_url,
    imageUrl: w.image_url,
    notableLocations: w.notable_locations || [],
    organizations: w.organizations || [],
  };
}

function mapCharacter(c: any) {
  if (!c) return null;
  return {
    ...c,
    id: c.id,
    worldId: c.world_id,
    nameAr: c.name_ar,
    nameEn: c.name_en,
    alias: c.alias,
    aliasAr: c.alias_ar,
    alignment: c.alignment,
    bioAr: c.bio_ar,
    bioEn: c.bio_en,
    originAr: c.origin_ar,
    originEn: c.origin_en,
    powers: c.powers || [],
    powersAr: c.powers_ar || [],
    weaknesses: c.weaknesses || [],
    weaknessesAr: c.weaknesses_ar || [],
    affiliations: c.affiliations || [],
    affiliationsAr: c.affiliations_ar || [],
    relatedCharacterIds: c.related_character_ids || [],
    stats: c.stats || {},
    image: c.image_url,
    imageUrl: c.image_url,
    classification: c.classification,
    createdBy: c.created_by,
    firstAppearance: c.first_appearance,
  };
}

function mapSeries(s: any) {
  if (!s) return null;
  return {
    ...s,
    id: s.id,
    worldId: s.world_id,
    titleAr: s.title_ar,
    titleEn: s.title_en,
    descriptionAr: s.description_ar,
    coverImage: s.cover_image_url,
    imageUrl: s.cover_image_url,
    classification: s.classification,
    createdBy: s.created_by,
    status: s.status,
    issueCount: s.issue_count || 1,
    genres: s.genres || [],
    genresAr: s.genres_ar || [],
  };
}

function mapComic(c: any) {
  if (!c) return null;
  return {
    ...c,
    id: c.id,
    seriesId: c.series_id,
    worldId: c.world_id,
    titleAr: c.title_ar,
    titleEn: c.title_en,
    issueNumber: c.issue_number,
    synopsisAr: c.synopsis_ar,
    synopsisEn: c.synopsis_en,
    writer: c.writer,
    artist: c.artist,
    year: c.year,
    month: c.month,
    genres: c.genres || [],
    genresAr: c.genres_ar || [],
    coverImage: c.cover_image_url,
    imageUrl: c.cover_image_url,
    characterIds: c.character_ids || [],
    rating: Number(c.rating) || 5.0,
    pageCount: c.page_count || 24,
    classification: c.classification,
    createdBy: c.created_by,
    isFeatured: !!c.is_featured,
    isNew: !!c.is_new,
    accessLevel: c.access_level || 'subscribers_only',
    isFree: c.access_level === 'free_preview',
    status: getPublicationStatus(c.id),
  };
}

function mapStory(s: any) {
  if (!s) return null;
  return {
    ...s,
    id: s.id,
    worldId: s.world_id,
    titleAr: s.title_ar,
    titleEn: s.title_en,
    author: s.author,
    authorAr: s.author_ar,
    synopsisAr: s.synopsis_ar,
    content: s.content,
    coverImage: s.cover_image_url,
    imageUrl: s.cover_image_url,
    genres: s.genres || [],
    genresAr: s.genres_ar || [],
    classification: s.classification,
    characterIds: s.character_ids || [],
    wordCount: s.word_count || 0,
    readTimeMinutes: s.read_time_minutes || 5,
    year: s.year,
    isFeatured: !!s.is_featured,
    isNew: !!s.is_new,
    status: getPublicationStatus(s.id),
  };
}

function mapCreator(cr: any) {
  if (!cr) return null;
  return {
    ...cr,
    id: cr.id,
    nameAr: cr.name_ar,
    nameEn: cr.name_en,
    bio: cr.bio,
    bioAr: cr.bio,
    avatar: cr.avatar_url,
    type: cr.type,
    isVerified: cr.is_verified,
    speciality: cr.speciality || [],
    works: cr.works || [],
  };
}

// ---------------------------------------------------------------------------
// WORLDS
// ---------------------------------------------------------------------------
router.get('/worlds', async (_req, res) => {
  try {
    const { data, error } = await fetchAllRows((from, to) =>
      supabaseAdmin.from('worlds').select('*').order('id', { ascending: true }).range(from, to)
    );
    if (error) return res.status(500).json({ error: error.message });
    return res.json((data || []).map(mapWorld));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/worlds/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabaseAdmin
      .from('worlds')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) return res.status(500).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'العالم غير موجود' });
    return res.json(mapWorld(data));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// CHARACTERS
// ---------------------------------------------------------------------------
router.get('/characters', async (req, res) => {
  try {
    const { worldId, alignment, classification } = req.query;
    const { data, error } = await fetchAllRows((from, to) => {
      let query = supabaseAdmin.from('characters').select('*').order('id', { ascending: true });
      if (worldId) query = query.eq('world_id', String(worldId));
      if (alignment) query = query.eq('alignment', String(alignment));
      if (classification) query = query.eq('classification', String(classification));
      return query.range(from, to);
    });
    if (error) return res.status(500).json({ error: error.message });
    return res.json((data || []).map(mapCharacter));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/characters/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabaseAdmin
      .from('characters')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) return res.status(500).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'الشخصية غير موجودة' });
    return res.json(mapCharacter(data));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

function mapSeriesPlatformToSeries(s: any, publishedEpisodesCount = 0) {
  if (!s) return null;
  const cls = s.classification === 'selected' ? 'hekayaty_selected' : (s.classification || 'original');
  return {
    ...s,
    id: s.id,
    slug: s.slug,
    worldId: s.world_id,
    titleAr: s.title_ar,
    titleEn: s.title_en,
    descriptionAr: s.description_ar || s.short_description_ar || '',
    coverImage: s.cover_image_url || s.banner_image_url || '/assets/generated_images/comic_1.jpg',
    imageUrl: s.cover_image_url || s.banner_image_url || '/assets/generated_images/comic_1.jpg',
    classification: cls,
    createdBy: s.author_name || s.publisher_name || 'فريق حكاياتي',
    status: s.status || 'ongoing',
    issueCount: publishedEpisodesCount || 1,
    genres: s.genre ? [s.genre] : [],
    genresAr: s.genre ? [s.genre, ...(Array.isArray(s.subgenres) ? s.subgenres : [])] : [],
    format: s.format,
    source: 'series_platform',
  };
}

// ---------------------------------------------------------------------------
// SERIES & COMICS
// ---------------------------------------------------------------------------
router.get('/series', async (_req, res) => {
  try {
    const [legacyRes, platformRes, episodesRes] = await Promise.all([
      fetchAllRows((from, to) =>
        supabaseAdmin.from('series').select('*').order('id', { ascending: true }).range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('series_platform')
          .select('*')
          .order('created_at', { ascending: false })
          .order('id', { ascending: true })
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('series_episodes')
          .select('id, series_id, status')
          .order('id', { ascending: true })
          .range(from, to)
      ),
    ]);

    if (legacyRes.error) return res.status(500).json({ error: legacyRes.error.message });

    const legacySeries = (legacyRes.data || []).map(mapSeries);
    const epCounts = new Map<string, number>();
    (episodesRes.data || []).forEach((ep: any) => {
      if (ep.status === 'published') {
        epCounts.set(ep.series_id, (epCounts.get(ep.series_id) || 0) + 1);
      }
    });

    const platformSeries = (platformRes.data || [])
      .filter((s: any) => s.status !== 'draft' && s.status !== 'archived')
      .map((s: any) => mapSeriesPlatformToSeries(s, epCounts.get(s.id) || 0));

    // Merge legacy + series_platform, deduplicating by id
    const seen = new Set(platformSeries.map((s: any) => s.id));
    const combined = [...platformSeries, ...legacySeries.filter((s: any) => !seen.has(s.id))];
    return res.json(combined);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/series/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabaseAdmin
      .from('series')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) return res.status(500).json({ error: error.message });
    if (data) return res.json(mapSeries(data));

    // Also look up in series_platform by id or slug
    const { data: spData, error: spErr } = await supabaseAdmin
      .from('series_platform')
      .select('*')
      .or(`id.eq.${id},slug.eq.${id}`)
      .maybeSingle();

    if (spErr) return res.status(500).json({ error: spErr.message });
    if (!spData) return res.status(404).json({ error: 'السلسلة غير موجودة' });

    const { data: eps } = await supabaseAdmin
      .from('series_episodes')
      .select('id, status')
      .eq('series_id', spData.id)
      .eq('status', 'published');

    return res.json(mapSeriesPlatformToSeries(spData, eps?.length || 0));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

async function checkIsAdmin(req: any): Promise<boolean> {
  if (req.user?.role === 'admin' || req.user?.role === 'editor') return true;
  return false;
}

router.get('/comics', async (req, res) => {
  try {
    await syncPublicationStatuses();
    const { seriesId, worldId, classification, featured } = req.query;

    const [comicsRes, platformRes, episodesRes] = await Promise.all([
      fetchAllRows((from, to) => {
        let query = supabaseAdmin.from('comics').select('*').order('id', { ascending: true });
        if (seriesId) query = query.eq('series_id', String(seriesId));
        if (worldId) query = query.eq('world_id', String(worldId));
        if (classification) query = query.eq('classification', String(classification));
        if (featured === 'true') query = query.eq('is_featured', true);
        return query.range(from, to);
      }),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('series_platform')
          .select('*')
          .order('created_at', { ascending: false })
          .order('id', { ascending: true })
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('series_episodes')
          .select('*')
          .eq('status', 'published')
          .order('episode_number', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to)
      ),
    ]);

    if (comicsRes.error) return res.status(500).json({ error: comicsRes.error.message });
    
    const isAdmin = await checkIsAdmin(req);
    let items = (comicsRes.data || []).map(mapComic);
    if (!isAdmin) {
      items = items.filter((c: any) => !isDraft(c.id));
    }

    // Include published comic-format series & comic episodes from series_platform
    const platformSeriesList = (platformRes.data || []).filter(
      (s: any) => s.status !== 'draft' && s.status !== 'archived'
    );
    const seriesById = new Map<string, any>(platformSeriesList.map((s: any) => [s.id, s]));
    const comicEpisodes = (episodesRes.data || []).filter(
      (ep: any) => ep.content_type === 'comic' && seriesById.has(ep.series_id)
    );

    const seriesWithComicEps = new Set<string>();
    const platformComics: any[] = [];

    for (const ep of comicEpisodes) {
      const parent = seriesById.get(ep.series_id);
      if (!parent) continue;
      seriesWithComicEps.add(parent.id);
      const cls = parent.classification === 'selected' ? 'hekayaty_selected' : (parent.classification || 'original');
      platformComics.push({
        id: ep.id,
        seriesId: parent.id,
        seriesTitle: parent.title_ar,
        worldId: parent.world_id,
        worldNameAr: parent.world_name_ar,
        titleAr: ep.title_ar,
        titleEn: ep.title_en || ep.title_ar,
        issueNumber: ep.episode_number || 1,
        synopsisAr: ep.short_description_ar || parent.short_description_ar || parent.description_ar || '',
        writer: parent.author_name || 'فريق حكاياتي',
        artist: parent.artist_name || 'فريق حكاياتي',
        year: new Date(ep.publication_date || ep.created_at || Date.now()).getFullYear(),
        genresAr: parent.genre ? [parent.genre, ...(Array.isArray(parent.subgenres) ? parent.subgenres : [])] : ['كوميكس'],
        coverImage: ep.cover_image_url || parent.cover_image_url || '/assets/generated_images/comic_1.jpg',
        imageUrl: ep.cover_image_url || parent.cover_image_url || '/assets/generated_images/comic_1.jpg',
        rating: Number(parent.rating) || 5.0,
        pageCount: Array.isArray(ep.comic_pages) && ep.comic_pages.length > 0 ? ep.comic_pages.length : 24,
        classification: cls,
        createdBy: parent.author_name || 'فريق حكاياتي',
        isFeatured: !!parent.is_featured,
        isFree: ep.access_level === 'free_preview',
        status: 'published',
        targetUrl: `/series/${parent.slug || parent.id}/read/${ep.id}`,
        source: 'series_platform_episode',
      });
    }

    for (const s of platformSeriesList) {
      if ((s.format === 'comic' || s.format === 'hybrid') && !seriesWithComicEps.has(s.id)) {
        const cls = s.classification === 'selected' ? 'hekayaty_selected' : (s.classification || 'original');
        platformComics.push({
          id: s.id,
          seriesId: s.id,
          seriesTitle: s.title_ar,
          worldId: s.world_id,
          worldNameAr: s.world_name_ar,
          titleAr: s.title_ar,
          titleEn: s.title_en || s.title_ar,
          issueNumber: 1,
          synopsisAr: s.short_description_ar || s.description_ar || '',
          writer: s.author_name || 'فريق حكاياتي',
          artist: s.artist_name || 'فريق حكاياتي',
          year: new Date(s.created_at || Date.now()).getFullYear(),
          genresAr: s.genre ? [s.genre, ...(Array.isArray(s.subgenres) ? s.subgenres : [])] : ['كوميكس'],
          coverImage: s.cover_image_url || s.banner_image_url || '/assets/generated_images/comic_1.jpg',
          imageUrl: s.cover_image_url || s.banner_image_url || '/assets/generated_images/comic_1.jpg',
          rating: Number(s.rating) || 5.0,
          pageCount: 24,
          classification: cls,
          createdBy: s.author_name || 'فريق حكاياتي',
          isFeatured: !!s.is_featured,
          isFree: false,
          status: 'published',
          targetUrl: `/series/${s.slug || s.id}`,
          source: 'series_platform',
        });
      }
    }

    let filteredPlatform = platformComics;
    if (seriesId) filteredPlatform = filteredPlatform.filter((c) => c.seriesId === String(seriesId));
    if (worldId) filteredPlatform = filteredPlatform.filter((c) => c.worldId === String(worldId));
    if (classification) filteredPlatform = filteredPlatform.filter((c) => c.classification === String(classification));
    if (featured === 'true') filteredPlatform = filteredPlatform.filter((c) => c.isFeatured);

    return res.json([...items, ...filteredPlatform]);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/comics/:id', async (req, res) => {
  try {
    await syncPublicationStatuses();
    const { id } = req.params;
    const { data, error } = await supabaseAdmin
      .from('comics')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) return res.status(500).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'الكوميكس غير موجود' });

    const isAdmin = await checkIsAdmin(req);
    if (isDraft(data.id) && !isAdmin) {
      return res.status(404).json({ error: 'الكوميكس غير منشور حالياً أو قيد المراجعة' });
    }

    return res.json(mapComic(data));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Protected Comic Reader Pages with Entitlement Guard
router.get('/comics/:id/pages', async (req, res) => {
  try {
    await syncPublicationStatuses();
    const { id } = req.params;
    const { data } = await supabaseAdmin.from('comics').select('*').eq('id', id).maybeSingle();
    const comic = data ? mapComic(data) : null;

    if (!comic) return res.status(404).json({ error: 'الكوميكس غير موجود' });

    const isAdmin = await checkIsAdmin(req);
    if (isDraft(comic.id) && !isAdmin) {
      return res.status(404).json({ error: 'صفحات الكوميكس غير منشورة للجمهور بعد' });
    }

    // Subscription Entitlement Check
    const gateActive = await isSubscriptionGateActive();
    const subStatus = await checkUserSubscriptionStatus((req as any).user?.id, (req as any).user?.role);
    const isFreePreviewOnly = (data as any).access_level === 'free_preview';
    const isSubscribedOrAdmin = !gateActive || isFreePreviewOnly || subStatus.isSubscriber;

    // Query real pages from comic_pages table
    const { data: dbPages } = await supabaseAdmin
      .from('comic_pages')
      .select('*')
      .eq('comic_id', id)
      .order('page_number', { ascending: true });

    let pages: any[] = [];
    if (dbPages && dbPages.length > 0) {
      pages = dbPages.map((p) => {
        const canView = isSubscribedOrAdmin || p.is_preview || p.page_number === 1;
        return {
          id: p.id,
          pageNumber: p.page_number,
          imageUrl: canView ? p.image_url : '/assets/generated_images/locked_page_placeholder.png',
          title: `الصفحة ${p.page_number} — ${comic.titleAr}`,
          isPreview: p.is_preview,
          isLocked: !canView,
        };
      });
    } else {
      const totalPages = comic.pageCount || 24;
      pages = Array.from({ length: totalPages }, (_, i) => {
        const canView = isSubscribedOrAdmin || i === 0;
        return {
          pageNumber: i + 1,
          imageUrl: canView ? (comic.coverImage || comic.imageUrl) : '/assets/generated_images/locked_page_placeholder.png',
          title: `الصفحة ${i + 1} — ${comic.titleAr}`,
          isLocked: !canView,
        };
      });
    }

    return res.json({
      comicId: comic.id,
      titleAr: comic.titleAr,
      totalPages: pages.length,
      isLocked: !isSubscribedOrAdmin,
      requiresSubscription: !isSubscribedOrAdmin,
      pages,
    });
  } catch {
    return res.status(500).json({ error: 'خطأ أثناء تحميل صفحات القراءة' });
  }
});

// ---------------------------------------------------------------------------
// STORIES (Illustrated Prose)
// ---------------------------------------------------------------------------
router.get('/stories', async (req, res) => {
  try {
    await syncPublicationStatuses();
    const { worldId, classification, featured } = req.query;
    const { data, error } = await fetchAllRows((from, to) => {
      let query = supabaseAdmin.from('stories').select('*').order('id', { ascending: true });
      if (worldId) query = query.eq('world_id', String(worldId));
      if (classification) query = query.eq('classification', String(classification));
      if (featured === 'true') query = query.eq('is_featured', true);
      return query.range(from, to);
    });
    if (error) return res.status(500).json({ error: error.message });
    
    const isAdmin = await checkIsAdmin(req);
    let items = (data || []).map(mapStory);
    if (!isAdmin) {
      items = items.filter((s: any) => !isDraft(s.id));
    }
    return res.json(items);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/stories/:id', async (req, res) => {
  try {
    await syncPublicationStatuses();
    const { id } = req.params;
    const { data, error } = await supabaseAdmin
      .from('stories')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) return res.status(500).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'القصة غير موجودة' });

    const isAdmin = await checkIsAdmin(req);
    if (isDraft(data.id) && !isAdmin) {
      return res.status(404).json({ error: 'القصة/الرواية غير منشورة حالياً أو قيد الإعداد' });
    }

    const mapped = mapStory(data);
    const gateActive = await isSubscriptionGateActive();
    const subStatus = await checkUserSubscriptionStatus((req as any).user?.id, (req as any).user?.role);
    const isExplicitFreePreview = data.access_level === 'free_preview';
    const hasAccess = !gateActive || isExplicitFreePreview || subStatus.isSubscriber;

    if (!hasAccess && mapped) {
      const rawContent = String(mapped.content || '');
      let previewContent = '';
      if (rawContent.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(rawContent);
          if (Array.isArray(parsed.chapters)) {
            parsed.chapters = parsed.chapters.map((ch: any) => {
              if (ch.access_level === 'free_preview') return ch;
              const chWords = String(ch.content || '').split(/\s+/).filter(Boolean);
              return {
                ...ch,
                isLocked: true,
                content: chWords.slice(0, 60).join(' ') + '...',
              };
            });
            previewContent = JSON.stringify(parsed);
          }
        } catch {
          previewContent = rawContent.split(/\s+/).filter(Boolean).slice(0, 60).join(' ') + '...';
        }
      } else {
        previewContent = rawContent.split(/\s+/).filter(Boolean).slice(0, 75).join(' ') + '...';
      }

      return res.json({
        ...mapped,
        content: previewContent,
        isLocked: true,
        requiresSubscription: true,
      });
    }

    return res.json({
      ...mapped,
      isLocked: false,
      requiresSubscription: false,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Protected Story/Novel Chapters Endpoint with Server-Side Entitlement Guard
router.get('/stories/:id/chapters', async (req, res) => {
  try {
    await syncPublicationStatuses();
    const { id } = req.params;
    const { data: story, error } = await supabaseAdmin
      .from('stories')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !story) return res.status(404).json({ error: 'القصة/الرواية غير موجودة' });

    const isAdminCheck = await checkIsAdmin(req);
    if (isDraft(story.id) && !isAdminCheck) {
      return res.status(404).json({ error: 'فصول الرواية غير منشورة للجمهور بعد' });
    }

    let chapters: any[] = [];
    try {
      if (story.content && story.content.trim().startsWith('{')) {
        const parsed = JSON.parse(story.content);
        if (Array.isArray(parsed.chapters)) chapters = parsed.chapters;
      }
    } catch {}

    if (chapters.length === 0 && story.content) {
      chapters = [
        {
          id: `chap_${story.id}_1`,
          chapter_number: 1,
          title_ar: story.title_ar,
          title_en: story.title_en || 'Chapter 1',
          content: story.content,
          word_count: story.word_count || 500,
          reading_time_minutes: story.read_time_minutes || 5,
          access_level: 'public',
          status: 'published',
        },
      ];
    }

    // Check reader entitlements via authoritative subscription gate & auth middleware
    const gateActive = await isSubscriptionGateActive();
    const subStatus = await checkUserSubscriptionStatus((req as any).user?.id, (req as any).user?.role);
    const hasGlobalAccess = !gateActive || subStatus.isSubscriber;

    // Server-side sanitize: NEVER send locked chapter content to unauthorized readers
    const sanitizedChapters = chapters.map((ch) => {
      const isExplicitFreePreview = ch.access_level === 'free_preview';
      const isLocked = !hasGlobalAccess && !isExplicitFreePreview;
      let finalContent = ch.content || '';
      if (isLocked) {
        const words = (ch.content || '').split(/\s+/).filter(Boolean);
        finalContent = words.slice(0, 75).join(' ') + '...';
      }

      return {
        id: ch.id,
        chapterNumber: ch.chapter_number,
        titleAr: ch.title_ar,
        titleEn: ch.title_en,
        subtitle: ch.subtitle || '',
        summaryAr: ch.summary_ar || '',
        coverImageUrl: ch.cover_image_url || '',
        readingTimeMinutes: ch.reading_time_minutes || 5,
        wordCount: ch.word_count || 0,
        accessLevel: ch.access_level || 'subscribers_only',
        status: ch.status || 'published',
        isLocked,
        requiresSubscription: isLocked,
        content: finalContent,
      };
    });

    return res.json({
      storyId: story.id,
      titleAr: story.title_ar,
      titleEn: story.title_en,
      authorAr: story.author_ar,
      coverImageUrl: story.cover_image_url,
      totalChapters: sanitizedChapters.length,
      isLocked: sanitizedChapters.some((c) => c.isLocked),
      requiresSubscription: sanitizedChapters.some((c) => c.isLocked),
      chapters: sanitizedChapters,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// TIMELINE & ENCYCLOPEDIA & LORE
// ---------------------------------------------------------------------------
router.get('/timeline', async (req, res) => {
  try {
    const { era, category } = req.query;
    const { data, error } = await fetchAllRows((from, to) => {
      let query = supabaseAdmin.from('timeline_events').select('*').order('id', { ascending: true });
      if (era) query = query.eq('era', String(era));
      if (category) query = query.eq('category', String(category));
      return query.range(from, to);
    });
    if (error) return res.status(500).json({ error: error.message });
    return res.json(
      (data || []).map((t) => ({
        ...t,
        id: t.id,
        titleAr: t.title_ar,
        titleEn: t.title_en,
        descriptionAr: t.description_ar,
        descriptionEn: t.description_en,
        image: t.image_url,
        imageUrl: t.image_url,
      }))
    );
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/encyclopedia', async (req, res) => {
  try {
    const { category } = req.query;
    const { data, error } = await fetchAllRows((from, to) => {
      let query = supabaseAdmin.from('encyclopedia_entries').select('*').order('id', { ascending: true });
      if (category) query = query.eq('category', String(category));
      return query.range(from, to);
    });
    if (error) return res.status(500).json({ error: error.message });
    return res.json(
      (data || []).map((e) => ({
        ...e,
        id: e.id,
        titleAr: e.title_ar,
        titleEn: e.title_en,
        descriptionAr: e.description_ar,
        descriptionEn: e.description_en,
        image: e.image_url,
        imageUrl: e.image_url,
      }))
    );
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/encyclopedia/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabaseAdmin
      .from('encyclopedia_entries')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) return res.status(500).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'المدخل الموسوعي غير موجود' });
    return res.json({
      ...data,
      id: data.id,
      titleAr: data.title_ar,
      titleEn: data.title_en,
      descriptionAr: data.description_ar,
      descriptionEn: data.description_en,
      image: data.image_url,
      imageUrl: data.image_url,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/news', async (_req, res) => {
  try {
    const { data, error } = await fetchAllRows((from, to) =>
      supabaseAdmin
        .from('news_articles')
        .select('*')
        .order('published_at', { ascending: false })
        .order('id', { ascending: true })
        .range(from, to)
    );

    if (error) return res.status(500).json({ error: error.message });
    return res.json(
      (data || []).map((n) => ({
        ...n,
        id: n.id,
        titleAr: n.title_ar,
        titleEn: n.title_en,
        summaryAr: n.summary_ar,
        contentAr: n.content_ar,
        imageUrl: n.image_url,
        image: n.image_url,
        publishedAt: n.published_at,
        isFeatured: n.is_featured,
      }))
    );
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Note: /events is handled by dedicated eventsRouter in events.ts


router.get('/cards', async (_req, res) => {
  try {
    const { data, error } = await fetchAllRows((from, to) =>
      supabaseAdmin.from('card_game_cards').select('*').order('id', { ascending: true }).range(from, to)
    );
    if (error) return res.status(500).json({ error: error.message });
    return res.json(
      (data || []).map((c) => ({
        ...c,
        id: c.id,
        nameAr: c.name_ar,
        nameEn: c.name_en,
        imageUrl: c.image_url,
        stats: c.stats || {},
        abilities: c.abilities || [],
      }))
    );
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// CREATORS
// ---------------------------------------------------------------------------
router.get('/creators', async (_req, res) => {
  try {
    const { data, error } = await fetchAllRows((from, to) =>
      supabaseAdmin.from('creators').select('*').order('id', { ascending: true }).range(from, to)
    );
    if (error) return res.status(500).json({ error: error.message });
    return res.json((data || []).map(mapCreator));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
