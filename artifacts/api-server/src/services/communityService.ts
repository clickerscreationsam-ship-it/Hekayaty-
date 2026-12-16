import { fetchAllRows, supabaseAdmin } from '../lib/supabase';
import type { ContentType } from './engagementService';

export type AccountRole = 'reader' | 'writer' | 'publishing_house' | 'admin';

export interface PrivacySettings {
  isPublicProfile: boolean;
  showBio: boolean;
  showSocialLinks: boolean;
  showReadingLists: boolean;
  showCollections: boolean;
  showFavoriteGenres: boolean;
  showFollowers: boolean;
}

export interface SocialLinks {
  website?: string;
  twitter?: string;
  instagram?: string;
  facebook?: string;
  youtube?: string;
  goodreads?: string;
}

export interface PublishingInfo {
  foundedYear?: string;
  headquarters?: string;
  submissionOpen?: boolean;
  specialties?: string[];
  catalogNote?: string;
}

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  isPublicProfile: true,
  showBio: true,
  showSocialLinks: true,
  showReadingLists: true,
  showCollections: true,
  showFavoriteGenres: true,
  showFollowers: true,
};

const ACCOUNT_FOLLOW_TYPES = new Set(['author', 'publisher', 'reader', 'user']);

const ARABIC_TRANSLIT_MAP: Record<string, string> = {
  ا: 'a', أ: 'a', إ: 'e', آ: 'a', ب: 'b', ت: 't', ث: 'th', ج: 'g', ح: 'h',
  خ: 'kh', د: 'd', ذ: 'dh', ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd',
  ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm',
  ن: 'n', ه: 'h', ة: 'a', و: 'w', ؤ: 'o', ي: 'y', ى: 'a', ئ: 'e', ء: 'a',
};

export function sanitizeUsernameSlug(raw: string): string {
  const lower = String(raw || '').trim().toLowerCase();
  let transliterated = '';
  for (const ch of lower) {
    if (/[a-z0-9_-]/.test(ch)) {
      transliterated += ch;
    } else if (ARABIC_TRANSLIT_MAP[ch]) {
      transliterated += ARABIC_TRANSLIT_MAP[ch];
    } else if (/\s|\./.test(ch)) {
      transliterated += '-';
    }
  }
  return transliterated
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
}

export function buildFallbackUsername(displayName: string, userId: string): string {
  const base = sanitizeUsernameSlug(displayName) || 'member';
  const shortId = String(userId || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toLowerCase() || '0001';
  return `${base}-${shortId}`;
}

export function normalizeMatchName(val: string | null | undefined): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/^(د\.|الكاتب|دار نشر|دار)\s+/i, '')
    .replace(/\s+/g, ' ');
}

export function roleToFollowContentType(role: string): ContentType | 'reader' {
  if (role === 'publishing_house') return 'publisher';
  if (role === 'writer') return 'author';
  return 'reader';
}

export function profilePathForRole(role: string, username: string): string {
  if (role === 'writer') return `/writer/${encodeURIComponent(username)}`;
  if (role === 'publishing_house') return `/publisher/${encodeURIComponent(username)}`;
  return `/profile/${encodeURIComponent(username)}`;
}

function cleanUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
    return trimmed.slice(0, 400);
  }
  return undefined;
}

function sanitizeStringArray(arr: unknown, maxItems = 12, maxLen = 40): string[] {
  if (!Array.isArray(arr)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of arr) {
    const val = String(item || '').trim().slice(0, maxLen);
    if (val && !seen.has(val.toLowerCase())) {
      seen.add(val.toLowerCase());
      out.push(val);
      if (out.length >= maxItems) break;
    }
  }
  return out;
}

function sanitizeSocialLinks(input: any): SocialLinks {
  if (!input || typeof input !== 'object') return {};
  const keys: (keyof SocialLinks)[] = ['website', 'twitter', 'instagram', 'facebook', 'youtube', 'goodreads'];
  const out: SocialLinks = {};
  for (const key of keys) {
    const val = cleanUrl(input[key]);
    if (val) out[key] = val;
  }
  return out;
}

function mergePrivacy(
  raw: any,
  role: AccountRole = 'reader',
  explicitOverlayPrivacy?: Partial<PrivacySettings> | null
): PrivacySettings {
  const isCreatorRole = role === 'writer' || role === 'publishing_house';
  const merged = raw && typeof raw === 'object' ? raw : {};

  // Readers & admins require explicit opt-in (overlay or explicitReaderOptIn flag);
  // existing reader rows that only received the legacy SQL column default { isPublicProfile: true }
  // remain private by default until the user explicitly opts in.
  let isPublicProfile: boolean;
  if (isCreatorRole) {
    if (explicitOverlayPrivacy?.isPublicProfile !== undefined) {
      isPublicProfile = explicitOverlayPrivacy.isPublicProfile !== false;
    } else if (merged.isPublicProfile !== undefined) {
      isPublicProfile = merged.isPublicProfile !== false;
    } else {
      isPublicProfile = true;
    }
  } else {
    if (explicitOverlayPrivacy?.isPublicProfile !== undefined) {
      isPublicProfile = explicitOverlayPrivacy.isPublicProfile === true;
    } else if (merged.explicitReaderOptIn === true) {
      isPublicProfile = merged.isPublicProfile === true;
    } else {
      isPublicProfile = false;
    }
  }

  return {
    isPublicProfile,
    showBio: merged.showBio !== false,
    showSocialLinks: merged.showSocialLinks !== false,
    showReadingLists: merged.showReadingLists !== false,
    showCollections: merged.showCollections !== false,
    showFavoriteGenres: merged.showFavoriteGenres !== false,
    showFollowers: merged.showFollowers !== false,
  };
}

interface CommunityOverlay {
  username?: string;
  coverUrl?: string | null;
  interests?: string[];
  favoriteGenres?: string[];
  socialLinks?: SocialLinks;
  publishingInfo?: PublishingInfo;
  privacySettings?: Partial<PrivacySettings>;
  isFeatured?: boolean;
  isApproved?: boolean;
}

interface AccountFollowIndex {
  followersByTarget: Map<string, Set<string>>;
  followingByUser: Map<string, Set<string>>;
}

function ensureSet(map: Map<string, Set<string>>, key: string): Set<string> {
  let set = map.get(key);
  if (!set) {
    set = new Set<string>();
    map.set(key, set);
  }
  return set;
}

class CommunityService {
  private async fetchOverlays(): Promise<Map<string, CommunityOverlay>> {
    const map = new Map<string, CommunityOverlay>();
    const { data, error } = await fetchAllRows((from, to) =>
      supabaseAdmin
        .from('audit_logs')
        .select('id, resource_id, action, metadata, created_at')
        .eq('resource_type', 'profile_community')
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to)
    );
    if (error) {
      throw new Error(error.message || 'تعذر تحميل إعدادات المجتمع');
    }

    for (const row of data || []) {
      const id = String(row.resource_id || '');
      if (!id) continue;
      const prev = map.get(id) || {};
      const meta = (row.metadata && typeof row.metadata === 'object' ? row.metadata : {}) as CommunityOverlay;
      map.set(id, {
        ...prev,
        ...meta,
        privacySettings: {
          ...(prev.privacySettings || {}),
          ...(meta.privacySettings || {}),
        },
        socialLinks: {
          ...(prev.socialLinks || {}),
          ...(meta.socialLinks || {}),
        },
        publishingInfo: {
          ...(prev.publishingInfo || {}),
          ...(meta.publishingInfo || {}),
        },
      });
    }
    return map;
  }

  private async fetchAccountFollowIndex(): Promise<AccountFollowIndex> {
    const followersByTarget = new Map<string, Set<string>>();
    const followingByUser = new Map<string, Set<string>>();

    const [followsRes, fallbackRes] = await Promise.all([
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('content_follows')
          .select('id, user_id, content_type, content_id')
          .order('id', { ascending: true })
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('audit_logs')
          .select('id, user_id, resource_id, action, created_at')
          .eq('resource_type', 'community_follow')
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to)
      ),
    ]);
    if (followsRes.error) {
      throw new Error(followsRes.error.message || 'تعذر تحميل بيانات المتابعات');
    }
    if (fallbackRes.error) {
      throw new Error(fallbackRes.error.message || 'تعذر تحميل سجل المتابعات');
    }
    const follows = followsRes.data;
    const fallbackLogs = fallbackRes.data;

    for (const f of follows || []) {
      const ct = String(f.content_type || '').toLowerCase();
      if (!ACCOUNT_FOLLOW_TYPES.has(ct)) continue;
      const followerId = String(f.user_id || '');
      const targetId = String(f.content_id || '');
      if (!followerId || !targetId || followerId === targetId) continue;
      ensureSet(followersByTarget, targetId).add(followerId);
      ensureSet(followingByUser, followerId).add(targetId);
    }

    // Reconcile fallback reader-follow events stored before SQL migration
    const fallbackState = new Map<string, boolean>();
    for (const log of fallbackLogs || []) {
      const followerId = String(log.user_id || '');
      const targetId = String(log.resource_id || '');
      if (!followerId || !targetId || followerId === targetId) continue;
      const key = `${followerId}:${targetId}`;
      fallbackState.set(key, log.action === 'follow');
    }
    for (const [key, active] of fallbackState.entries()) {
      if (!active) continue;
      const [followerId, targetId] = key.split(':');
      ensureSet(followersByTarget, targetId).add(followerId);
      ensureSet(followingByUser, followerId).add(targetId);
    }

    return { followersByTarget, followingByUser };
  }

  private catalogCache: {
    expiresAt: number;
    data: {
      stories: any[];
      comics: any[];
      seriesList: any[];
      products: any[];
      publicCollections: any[];
    };
  } | null = null;

  private async fetchCreatorCandidateProfiles(roleFilter?: string): Promise<any[]> {
    const roles =
      roleFilter === 'writer'
        ? ['writer']
        : roleFilter === 'publishing_house'
        ? ['publishing_house']
        : ['writer', 'publishing_house'];

    const { data, error } = await fetchAllRows((from, to) =>
      supabaseAdmin
        .from('profiles')
        .select('*')
        .in('role', roles)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(from, to)
    );

    if (error) {
      throw new Error(error.message || 'تعذر تحميل حسابات المبدعين ودور النشر');
    }
    return data || [];
  }

  private async fetchAllRawProfiles(): Promise<any[]> {
    // Select '*' across PostgREST 1,000-row pages so all profiles are retrieved
    const { data, error } = await fetchAllRows((from, to) =>
      supabaseAdmin
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(from, to)
    );

    if (error) {
      throw new Error(error.message || 'تعذر تحميل حسابات المجتمع');
    }
    return data || [];
  }

  private async fetchCatalogSummary() {
    if (this.catalogCache && this.catalogCache.expiresAt > Date.now()) {
      return this.catalogCache.data;
    }

    const [storiesRes, comicsRes, seriesRes, productsRes, collectionsRes] = await Promise.all([
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('stories')
          .select('id, title_ar, title_en, author, author_ar, synopsis_ar, cover_image_url, genres_ar, genres, classification, created_by, year, is_featured')
          .order('id', { ascending: true })
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('comics')
          .select('id, title_ar, title_en, writer, artist, synopsis_ar, cover_image_url, genres_ar, genres, classification, created_by, year, is_featured, price_egp')
          .order('id', { ascending: true })
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('series_platform')
          .select('id, slug, title_ar, title_en, short_description_ar, cover_image_url, format, status, genre, subgenres, author_name, publisher_name, classification, views_count, followers_count')
          .order('id', { ascending: true })
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('products')
          .select('id, publisher_id, content_type, content_id, name_ar, description_ar, price_egp, is_digital, cover_image_url, is_active')
          .eq('is_active', true)
          .order('id', { ascending: true })
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('collections')
          .select('id, user_id, name_ar, content_ids, is_public, created_at')
          .eq('is_public', true)
          .order('id', { ascending: true })
          .range(from, to)
      ),
    ]);

    const summary = {
      stories: storiesRes.data || [],
      comics: comicsRes.data || [],
      seriesList: seriesRes.data || [],
      products: productsRes.data || [],
      publicCollections: collectionsRes.data || [],
    };

    this.catalogCache = {
      expiresAt: Date.now() + 15_000,
      data: summary,
    };

    return summary;
  }

  private resolveAccountWorks(profile: any, catalog: Awaited<ReturnType<CommunityService['fetchCatalogSummary']>>) {
    const userId = String(profile.id);
    const normName = normalizeMatchName(profile.display_name);

    const matchedStories = catalog.stories.filter((s: any) => {
      if (s.created_by && String(s.created_by) === userId) return true;
      if (!normName) return false;
      const a1 = normalizeMatchName(s.author_ar);
      const a2 = normalizeMatchName(s.author);
      return a1 === normName || a2 === normName;
    });

    const matchedComics = catalog.comics.filter((c: any) => {
      if (c.created_by && String(c.created_by) === userId) return true;
      if (!normName) return false;
      const w = normalizeMatchName(c.writer);
      const a = normalizeMatchName(c.artist);
      return w === normName || a === normName;
    });

    const matchedSeries = catalog.seriesList.filter((ser: any) => {
      if (!normName) return false;
      const authorNorm = normalizeMatchName(ser.author_name);
      const pubNorm = normalizeMatchName(ser.publisher_name);
      const authorTokens = authorNorm.split(/[,،/&]+/).map((t) => t.trim()).filter(Boolean);
      const pubTokens = pubNorm.split(/[,،/&]+/).map((t) => t.trim()).filter(Boolean);
      if (profile.role === 'publishing_house') {
        return pubNorm === normName || pubTokens.includes(normName) || pubNorm.includes(normName) || normName.includes(pubNorm && pubNorm.length >= 4 ? pubNorm : '___');
      }
      return authorNorm === normName || authorTokens.includes(normName);
    });

    const books = [
      ...matchedSeries.map((s: any) => ({
        id: s.id,
        slug: s.slug,
        type: 'series' as const,
        format: s.format || 'novel',
        titleAr: String(s.title_ar || '').trim(),
        descriptionAr: s.short_description_ar || '',
        coverImage: s.cover_image_url || '',
        genre: s.genre || '',
        status: s.status || 'ongoing',
        url: `/series/${s.slug || s.id}`,
      })),
      ...matchedStories.map((s: any) => ({
        id: s.id,
        type: 'story' as const,
        format: 'story',
        titleAr: String(s.title_ar || '').trim(),
        descriptionAr: s.synopsis_ar || '',
        coverImage: s.cover_image_url || '',
        genre: Array.isArray(s.genres_ar) ? s.genres_ar[0] || '' : '',
        status: 'published',
        url: `/stories/${s.id}`,
      })),
      ...matchedComics.map((c: any) => ({
        id: c.id,
        type: 'comic' as const,
        format: 'comic',
        titleAr: String(c.title_ar || '').trim(),
        descriptionAr: c.synopsis_ar || '',
        coverImage: c.cover_image_url || '',
        genre: Array.isArray(c.genres_ar) ? c.genres_ar[0] || '' : '',
        status: 'published',
        url: `/comics/${c.id}`,
      })),
    ];

    const matchedWorkIds = new Set(books.map((b) => String(b.id)));
    const products = catalog.products
      .filter((p: any) => String(p.publisher_id || '') === userId || (p.content_id && matchedWorkIds.has(String(p.content_id))))
      .map((p: any) => ({
        id: p.id,
        nameAr: p.name_ar,
        descriptionAr: p.description_ar || '',
        priceEgp: Number(p.price_egp) || 0,
        isDigital: !!p.is_digital,
        coverImage: p.cover_image_url || '',
        contentType: p.content_type,
        contentId: p.content_id,
      }));

    const collections = catalog.publicCollections
      .filter((col: any) => String(col.user_id) === userId)
      .map((col: any) => ({
        id: col.id,
        nameAr: col.name_ar,
        itemsCount: Array.isArray(col.content_ids) ? col.content_ids.length : 0,
        contentIds: Array.isArray(col.content_ids) ? col.content_ids : [],
        createdAt: col.created_at,
      }));

    return {
      books,
      products,
      collections,
      publishedBooksCount: books.length,
    };
  }

  private hydrateProfileRecord(
    raw: any,
    overlay: CommunityOverlay | undefined,
    followIndex: AccountFollowIndex,
    viewerUserId?: string | null
  ) {
    const id = String(raw.id);
    const displayName = String(raw.display_name || 'عضو حكاياتي').trim();
    const role: AccountRole = raw.role || 'reader';

    const username =
      (overlay?.username && sanitizeUsernameSlug(overlay.username)) ||
      (raw.username && sanitizeUsernameSlug(raw.username)) ||
      buildFallbackUsername(displayName, id);

    const coverUrl = overlay?.coverUrl !== undefined ? overlay.coverUrl : raw.cover_url || null;
    const interests = sanitizeStringArray(overlay?.interests ?? raw.interests ?? []);
    const favoriteGenres = sanitizeStringArray(overlay?.favoriteGenres ?? raw.favorite_genres ?? interests);
    const socialLinks = sanitizeSocialLinks({
      ...(raw.social_links || {}),
      ...(overlay?.socialLinks || {}),
    });
    const publishingInfo: PublishingInfo = {
      ...(raw.publishing_info || {}),
      ...(overlay?.publishingInfo || {}),
    };
    const privacySettings = mergePrivacy(
      {
        ...(raw.privacy_settings || {}),
        ...(overlay?.privacySettings || {}),
      },
      role,
      overlay?.privacySettings
    );

    const isFeatured = overlay?.isFeatured !== undefined ? !!overlay.isFeatured : !!raw.is_featured;
    const isApproved = overlay?.isApproved !== undefined ? !!overlay.isApproved : raw.is_approved !== false;
    const isActive = raw.is_active !== false;

    const followersSet = followIndex.followersByTarget.get(id);
    const followingSet = followIndex.followingByUser.get(id);

    const followersCount = followersSet ? followersSet.size : 0;
    const followingCount = followingSet ? followingSet.size : 0;
    const isFollowing = Boolean(viewerUserId && followersSet?.has(viewerUserId));

    return {
      id,
      displayName,
      username,
      role,
      avatarUrl: raw.avatar_url || null,
      coverUrl,
      bio: raw.bio || null,
      interests,
      favoriteGenres,
      socialLinks,
      publishingInfo,
      privacySettings,
      isFeatured,
      isApproved,
      isActive,
      createdAt: raw.created_at,
      followersCount,
      followingCount,
      isFollowing,
      profileUrl: profilePathForRole(role, username),
    };
  }

  /**
   * Public card serialization — strictly strips email, phone, and private fields,
   * and respects user visibility settings.
   */
  private toPublicCard(hydrated: ReturnType<CommunityService['hydrateProfileRecord']>, worksSummary: { publishedBooksCount: number; books: any[] }) {
    const p = hydrated.privacySettings;
    const workGenres = worksSummary.books
      .map((b) => b.genre)
      .filter((g): g is string => Boolean(g));
    const combinedInterests = Array.from(
      new Set([...hydrated.interests, ...hydrated.favoriteGenres, ...workGenres])
    ).slice(0, 6);

    return {
      id: hydrated.id,
      displayName: hydrated.displayName,
      username: hydrated.username,
      role: hydrated.role,
      avatarUrl: hydrated.avatarUrl,
      coverUrl: hydrated.coverUrl,
      bio: p.showBio ? hydrated.bio : null,
      interests: p.showFavoriteGenres ? combinedInterests : [],
      publishedBooksCount: worksSummary.publishedBooksCount,
      followersCount: p.showFollowers ? hydrated.followersCount : null,
      followingCount: p.showFollowers ? hydrated.followingCount : null,
      isFollowing: hydrated.isFollowing,
      isFeatured: hydrated.isFeatured,
      createdAt: hydrated.createdAt,
      profileUrl: hydrated.profileUrl,
    };
  }

  async getHomepageDiscovery(viewerUserId?: string | null) {
    const [rawProfiles, overlays, followIndex, catalog] = await Promise.all([
      this.fetchCreatorCandidateProfiles('all'),
      this.fetchOverlays(),
      this.fetchAccountFollowIndex(),
      this.fetchCatalogSummary(),
    ]);

    const cards = rawProfiles
      .map((raw) => this.hydrateProfileRecord(raw, overlays.get(String(raw.id)), followIndex, viewerUserId))
      .filter(
        (h) =>
          h.isActive &&
          h.isApproved &&
          h.privacySettings.isPublicProfile &&
          (h.role === 'writer' || h.role === 'publishing_house')
      )
      .map((h) => {
        const works = this.resolveAccountWorks(
          { id: h.id, display_name: h.displayName, role: h.role },
          catalog
        );
        return this.toPublicCard(h, works);
      });

    const sortCommunity = (a: any, b: any) => {
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      if ((b.publishedBooksCount || 0) !== (a.publishedBooksCount || 0)) {
        return (b.publishedBooksCount || 0) - (a.publishedBooksCount || 0);
      }
      const aScore = (a.avatarUrl ? 2 : 0) + (a.bio ? 1 : 0) + (a.followersCount || 0);
      const bScore = (b.avatarUrl ? 2 : 0) + (b.bio ? 1 : 0) + (b.followersCount || 0);
      if (bScore !== aScore) return bScore - aScore;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    };

    const writers = cards.filter((c) => c.role === 'writer').sort(sortCommunity);
    const publishingHouses = cards.filter((c) => c.role === 'publishing_house').sort(sortCommunity);
    const featured = cards.filter((c) => c.isFeatured).sort(sortCommunity).slice(0, 8);
    const recentlyJoined = [...cards]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8);

    return {
      writers: writers.slice(0, 8),
      publishingHouses: publishingHouses.slice(0, 8),
      readers: [],
      featured,
      recentlyJoined,
      totals: {
        writers: writers.length,
        publishingHouses: publishingHouses.length,
        readers: 0,
      },
    };
  }

  async getDiscoveryDirectory(
    options: {
      role?: string;
      q?: string;
      genre?: string;
      sort?: string;
      page?: number;
      limit?: number;
      featuredOnly?: boolean;
    },
    viewerUserId?: string | null
  ) {
    const roleFilter = String(options.role || 'all').toLowerCase();
    const [rawProfiles, overlays, followIndex, catalog] = await Promise.all([
      this.fetchCreatorCandidateProfiles(roleFilter),
      this.fetchOverlays(),
      this.fetchAccountFollowIndex(),
      this.fetchCatalogSummary(),
    ]);

    const search = String(options.q || '').trim().toLowerCase();
    const genreFilter = String(options.genre || '').trim().toLowerCase();
    const sortBy = String(options.sort || 'featured').toLowerCase();
    const page = Math.max(1, Number(options.page) || 1);
    const limit = Math.min(48, Math.max(1, Number(options.limit) || 12));

    const allPublicCards = rawProfiles
      .map((raw) => this.hydrateProfileRecord(raw, overlays.get(String(raw.id)), followIndex, viewerUserId))
      .filter(
        (h) =>
          h.isActive &&
          h.isApproved &&
          h.privacySettings.isPublicProfile &&
          (h.role === 'writer' || h.role === 'publishing_house')
      )
      .map((h) => {
        const works = this.resolveAccountWorks(
          { id: h.id, display_name: h.displayName, role: h.role },
          catalog
        );
        return this.toPublicCard(h, works);
      });

    const genreSet = new Set<string>();
    for (const card of allPublicCards) {
      for (const g of card.interests) genreSet.add(g);
    }

    const filtered = allPublicCards.filter((c) => {
      if (roleFilter !== 'all' && c.role !== roleFilter) return false;
      if (options.featuredOnly && !c.isFeatured) return false;
      if (genreFilter && !c.interests.some((g) => g.toLowerCase().includes(genreFilter))) {
        return false;
      }
      if (search) {
        const match =
          c.displayName.toLowerCase().includes(search) ||
          c.username.toLowerCase().includes(search) ||
          (c.bio && c.bio.toLowerCase().includes(search)) ||
          c.interests.some((g) => g.toLowerCase().includes(search));
        if (!match) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'followers') {
        return (b.followersCount || 0) - (a.followersCount || 0);
      }
      if (sortBy === 'works') {
        return (b.publishedBooksCount || 0) - (a.publishedBooksCount || 0);
      }
      // default: featured & rich profiles first
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      if ((b.publishedBooksCount || 0) !== (a.publishedBooksCount || 0)) {
        return (b.publishedBooksCount || 0) - (a.publishedBooksCount || 0);
      }
      return (b.followersCount || 0) - (a.followersCount || 0);
    });

    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit);

    return {
      items,
      total: filtered.length,
      page,
      limit,
      hasMore: start + items.length < filtered.length,
      counts: {
        all: allPublicCards.length,
        writers: allPublicCards.filter((c) => c.role === 'writer').length,
        publishingHouses: allPublicCards.filter((c) => c.role === 'publishing_house').length,
        readers: 0,
      },
      availableGenres: Array.from(genreSet).slice(0, 24),
    };
  }

  async getPublicProfileByIdentifier(identifier: string, viewerUserId?: string | null) {
    const cleanIdentifier = decodeURIComponent(String(identifier || '').trim());
    if (!cleanIdentifier) return null;

    const [rawProfiles, overlays, followIndex, catalog] = await Promise.all([
      this.fetchAllRawProfiles(),
      this.fetchOverlays(),
      this.fetchAccountFollowIndex(),
      this.fetchCatalogSummary(),
    ]);

    const lowerId = cleanIdentifier.toLowerCase();
    let matchedHydrated: ReturnType<CommunityService['hydrateProfileRecord']> | null = null;

    for (const raw of rawProfiles) {
      const h = this.hydrateProfileRecord(raw, overlays.get(String(raw.id)), followIndex, viewerUserId);
      if (h.id.toLowerCase() === lowerId || h.username.toLowerCase() === lowerId) {
        matchedHydrated = h;
        break;
      }
    }

    if (!matchedHydrated) return null;

    const isOwner = Boolean(viewerUserId && viewerUserId === matchedHydrated.id);
    if (!matchedHydrated.isActive || (!matchedHydrated.isApproved && !isOwner)) {
      return { hidden: true, reason: 'suspended_or_unapproved' as const };
    }
    if (!matchedHydrated.privacySettings.isPublicProfile && !isOwner) {
      return { hidden: true, reason: 'private_profile' as const };
    }

    const p = matchedHydrated.privacySettings;
    const works = this.resolveAccountWorks(
      { id: matchedHydrated.id, display_name: matchedHydrated.displayName, role: matchedHydrated.role },
      catalog
    );

    // Fetch reader public reading lists & favorites only when allowed
    let publicReadingLists: any[] = [];
    if (p.showReadingLists || isOwner) {
      const [{ data: progData }, { data: favData }] = await Promise.all([
        supabaseAdmin
          .from('reading_progress')
          .select('content_type, content_id, progress, is_completed, updated_at')
          .eq('user_id', matchedHydrated.id)
          .order('updated_at', { ascending: false })
          .limit(12),
        supabaseAdmin
          .from('favorites')
          .select('content_type, content_id, created_at')
          .eq('user_id', matchedHydrated.id)
          .order('created_at', { ascending: false })
          .limit(12),
      ]);

      const storyMap = new Map(catalog.stories.map((s: any) => [String(s.id), s]));
      const comicMap = new Map(catalog.comics.map((c: any) => [String(c.id), c]));
      const seriesMap = new Map(catalog.seriesList.map((s: any) => [String(s.id), s]));

      const resolveTitle = (ct: string, cid: string) => {
        const item = storyMap.get(cid) || comicMap.get(cid) || seriesMap.get(cid);
        if (!item) return { titleAr: cid, coverImage: '', url: ct === 'comic' ? `/comics/${cid}` : ct === 'series' ? `/series/${cid}` : `/stories/${cid}` };
        return {
          titleAr: String(item.title_ar || cid).trim(),
          coverImage: item.cover_image_url || '',
          url: item.slug ? `/series/${item.slug}` : ct === 'comic' ? `/comics/${cid}` : `/stories/${cid}`,
        };
      };

      const seenListKeys = new Set<string>();
      for (const row of progData || []) {
        const key = `${row.content_type}:${row.content_id}`;
        if (seenListKeys.has(key)) continue;
        seenListKeys.add(key);
        const resolved = resolveTitle(row.content_type, String(row.content_id));
        publicReadingLists.push({
          ...resolved,
          contentType: row.content_type,
          contentId: row.content_id,
          progress: row.progress || 0,
          isCompleted: !!row.is_completed,
          source: 'reading',
        });
      }
      for (const row of favData || []) {
        const key = `${row.content_type}:${row.content_id}`;
        if (seenListKeys.has(key)) continue;
        seenListKeys.add(key);
        const resolved = resolveTitle(row.content_type, String(row.content_id));
        publicReadingLists.push({
          ...resolved,
          contentType: row.content_type,
          contentId: row.content_id,
          progress: 0,
          isCompleted: false,
          source: 'favorite',
        });
      }
    }

    // Resolve followers & following preview cards (strictly sanitized)
    const rawById = new Map(rawProfiles.map((r) => [String(r.id), r]));
    const buildMiniMember = (uid: string) => {
      const r = rawById.get(uid);
      if (!r) return null;
      const h = this.hydrateProfileRecord(r, overlays.get(uid), followIndex, viewerUserId);
      if (!h.isActive || !h.isApproved || !h.privacySettings.isPublicProfile) return null;
      return {
        id: h.id,
        displayName: h.displayName,
        username: h.username,
        role: h.role,
        avatarUrl: h.avatarUrl,
        profileUrl: h.profileUrl,
      };
    };

    const showFollowersData = p.showFollowers || isOwner;
    const followersPreview = showFollowersData
      ? Array.from(followIndex.followersByTarget.get(matchedHydrated.id) || [])
          .slice(0, 12)
          .map(buildMiniMember)
          .filter(Boolean)
      : [];
    const followingPreview = showFollowersData
      ? Array.from(followIndex.followingByUser.get(matchedHydrated.id) || [])
          .slice(0, 12)
          .map(buildMiniMember)
          .filter(Boolean)
      : [];

    // NEVER expose email, phone, or internal settings to public visitors
    return {
      hidden: false,
      isOwner,
      profile: {
        id: matchedHydrated.id,
        displayName: matchedHydrated.displayName,
        username: matchedHydrated.username,
        role: matchedHydrated.role,
        avatarUrl: matchedHydrated.avatarUrl,
        coverUrl: matchedHydrated.coverUrl,
        bio: p.showBio || isOwner ? matchedHydrated.bio : null,
        interests: p.showFavoriteGenres || isOwner ? matchedHydrated.interests : [],
        favoriteGenres: p.showFavoriteGenres || isOwner ? matchedHydrated.favoriteGenres : [],
        socialLinks: p.showSocialLinks || isOwner ? matchedHydrated.socialLinks : {},
        publishingInfo: matchedHydrated.role === 'publishing_house' ? matchedHydrated.publishingInfo : {},
        privacySettings: isOwner ? matchedHydrated.privacySettings : undefined,
        isFeatured: matchedHydrated.isFeatured,
        createdAt: matchedHydrated.createdAt,
        followersCount: showFollowersData ? matchedHydrated.followersCount : null,
        followingCount: showFollowersData ? matchedHydrated.followingCount : null,
        isFollowing: matchedHydrated.isFollowing,
        profileUrl: matchedHydrated.profileUrl,
        publishedBooksCount: works.publishedBooksCount,
      },
      books: works.books,
      products: matchedHydrated.role === 'publishing_house' ? works.products : [],
      collections: p.showCollections || isOwner ? works.collections : [],
      readingLists: publicReadingLists,
      followersPreview,
      followingPreview,
    };
  }

  async toggleAccountFollow(followerUserId: string, targetUserId: string, desiredState?: boolean) {
    if (!followerUserId) {
      throw new Error('يجب تسجيل الدخول لمتابعة الحسابات');
    }
    if (!targetUserId || followerUserId === targetUserId) {
      const err: any = new Error('لا يمكنك متابعة حسابك الشخصي');
      err.statusCode = 400;
      throw err;
    }

    const [{ data: target, error: targetErr }, overlays] = await Promise.all([
      supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', targetUserId)
        .maybeSingle(),
      this.fetchOverlays(),
    ]);

    if (targetErr || !target) {
      const err: any = new Error('الحساب المطلوب غير موجود');
      err.statusCode = 404;
      throw err;
    }

    const overlay = overlays.get(targetUserId);
    const targetPrivacy = mergePrivacy(
      {
        ...(target.privacy_settings || {}),
        ...(overlay?.privacySettings || {}),
      },
      target.role || 'reader',
      overlay?.privacySettings
    );
    const targetApproved = overlay?.isApproved !== undefined ? overlay.isApproved : target.is_approved !== false;

    if (!target.is_active || !targetApproved || !targetPrivacy.isPublicProfile) {
      const err: any = new Error('هذا الحساب غير متاح للمتابعة');
      err.statusCode = 403;
      throw err;
    }

    const contentType = roleToFollowContentType(target.role);

    // Check existing follow across content_follows first
    const { data: existingRows, error: checkErr } = await supabaseAdmin
      .from('content_follows')
      .select('id, content_type')
      .eq('user_id', followerUserId)
      .eq('content_id', targetUserId)
      .in('content_type', ['author', 'publisher', 'reader', 'user']);

    if (checkErr) throw new Error(checkErr.message);

    const existing = (existingRows || [])[0] || null;
    let isCurrentlyFollowing = !!existing;

    // Also check fallback community_follow logs if not in content_follows
    if (!existing) {
      const { data: fbLogs } = await supabaseAdmin
        .from('audit_logs')
        .select('action')
        .eq('resource_type', 'community_follow')
        .eq('user_id', followerUserId)
        .eq('resource_id', targetUserId)
        .order('created_at', { ascending: false })
        .limit(1);
      if (fbLogs && fbLogs[0]?.action === 'follow') {
        isCurrentlyFollowing = true;
      }
    }

    const targetFollowState = desiredState !== undefined ? desiredState : !isCurrentlyFollowing;
    let nowFollowing = isCurrentlyFollowing;

    if (targetFollowState && !isCurrentlyFollowing) {
      const { error: insErr } = await supabaseAdmin.from('content_follows').insert({
        user_id: followerUserId,
        content_type: contentType,
        content_id: targetUserId,
      });

      if (insErr) {
        // Fallback when live DB CHECK constraint rejects 'reader' before SQL migration runs
        if (insErr.code === '23514' || insErr.message?.includes('check constraint')) {
          await supabaseAdmin.from('audit_logs').insert({
            user_id: followerUserId,
            action: 'follow',
            resource_type: 'community_follow',
            resource_id: targetUserId,
            metadata: { targetRole: target.role },
          });
        } else if (insErr.code !== '23505') {
          throw new Error(insErr.message);
        }
      }
      nowFollowing = true;
    } else if (!targetFollowState && isCurrentlyFollowing) {
      if (existing) {
        await supabaseAdmin
          .from('content_follows')
          .delete()
          .eq('user_id', followerUserId)
          .eq('content_id', targetUserId)
          .in('content_type', ['author', 'publisher', 'reader', 'user']);
      }
      await supabaseAdmin.from('audit_logs').insert({
        user_id: followerUserId,
        action: 'unfollow',
        resource_type: 'community_follow',
        resource_id: targetUserId,
        metadata: { targetRole: target.role },
      });
      nowFollowing = false;
    }

    const followIndex = await this.fetchAccountFollowIndex();
    const followersCount = followIndex.followersByTarget.get(targetUserId)?.size || 0;
    const followingCount = followIndex.followingByUser.get(followerUserId)?.size || 0;

    return {
      following: nowFollowing,
      followersCount,
      followingCount,
    };
  }

  async getMyCommunitySettings(userId: string) {
    const [{ data: raw, error: profErr }, overlays, followIndex] = await Promise.all([
      supabaseAdmin.from('profiles').select('*').eq('id', userId).maybeSingle(),
      this.fetchOverlays(),
      this.fetchAccountFollowIndex(),
    ]);

    if (profErr) throw new Error(profErr.message || 'تعذر تحميل الملف الشخصي');
    if (!raw) throw new Error('الملف الشخصي غير موجود');

    const hydrated = this.hydrateProfileRecord(raw, overlays.get(userId), followIndex, userId);
    return {
      id: hydrated.id,
      displayName: hydrated.displayName,
      username: hydrated.username,
      role: hydrated.role,
      avatarUrl: hydrated.avatarUrl,
      coverUrl: hydrated.coverUrl,
      bio: hydrated.bio || '',
      interests: hydrated.interests,
      favoriteGenres: hydrated.favoriteGenres,
      socialLinks: hydrated.socialLinks,
      publishingInfo: hydrated.publishingInfo,
      privacySettings: hydrated.privacySettings,
      profileUrl: hydrated.profileUrl,
      followersCount: hydrated.followersCount,
      followingCount: hydrated.followingCount,
    };
  }

  async updateMyCommunitySettings(userId: string, body: any) {
    const [rawProfiles, overlays] = await Promise.all([
      this.fetchAllRawProfiles(),
      this.fetchOverlays(),
    ]);

    const currentUserRow = rawProfiles.find((r) => String(r.id) === userId);
    if (!currentUserRow) {
      const err: any = new Error('الملف الشخصي غير موجود');
      err.statusCode = 404;
      throw err;
    }

    const actualRole: AccountRole = currentUserRow.role || 'reader';
    const existingOverlay = overlays.get(userId) || {};
    const overlayUpdates: CommunityOverlay = {};
    const profileDirectUpdates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (body.username !== undefined) {
      const cleaned = sanitizeUsernameSlug(body.username);
      if (!cleaned || cleaned.length < 3) {
        const err: any = new Error('اسم المستخدم يجب أن يتكون من 3 أحرف على الأقل (أحرف إنجليزية أو أرقام أو - أو _)');
        err.statusCode = 400;
        throw err;
      }

      // Check uniqueness across all existing profiles
      const taken = rawProfiles.some((r) => {
        if (String(r.id) === userId) return false;
        const ov = overlays.get(String(r.id));
        const candidateUsername =
          (ov?.username && sanitizeUsernameSlug(ov.username)) ||
          (r.username && sanitizeUsernameSlug(r.username)) ||
          buildFallbackUsername(r.display_name, String(r.id));
        return candidateUsername.toLowerCase() === cleaned.toLowerCase();
      });

      if (taken) {
        const err: any = new Error('اسم المستخدم مستخدم بالفعل، يرجى اختيار اسم آخر');
        err.statusCode = 409;
        throw err;
      }

      overlayUpdates.username = cleaned;
      profileDirectUpdates.username = cleaned;
    }

    if (body.coverUrl !== undefined) {
      const cleanedCover = body.coverUrl === null || body.coverUrl === '' ? null : cleanUrl(body.coverUrl);
      if (body.coverUrl && !cleanedCover) {
        const err: any = new Error('رابط صورة الغلاف غير صالح');
        err.statusCode = 400;
        throw err;
      }
      overlayUpdates.coverUrl = cleanedCover ?? null;
      profileDirectUpdates.cover_url = cleanedCover ?? null;
    }

    if (body.interests !== undefined) {
      const list = sanitizeStringArray(body.interests, 12, 40);
      overlayUpdates.interests = list;
      profileDirectUpdates.interests = list;
    }

    if (body.favoriteGenres !== undefined) {
      const list = sanitizeStringArray(body.favoriteGenres, 12, 40);
      overlayUpdates.favoriteGenres = list;
      profileDirectUpdates.favorite_genres = list;
    }

    if (body.socialLinks !== undefined) {
      const links = sanitizeSocialLinks(body.socialLinks);
      overlayUpdates.socialLinks = links;
      profileDirectUpdates.social_links = links;
    }

    if (body.publishingInfo !== undefined && typeof body.publishingInfo === 'object') {
      const info: PublishingInfo = {
        foundedYear: body.publishingInfo.foundedYear ? String(body.publishingInfo.foundedYear).trim().slice(0, 12) : undefined,
        headquarters: body.publishingInfo.headquarters ? String(body.publishingInfo.headquarters).trim().slice(0, 80) : undefined,
        submissionOpen: body.publishingInfo.submissionOpen !== undefined ? Boolean(body.publishingInfo.submissionOpen) : undefined,
        specialties: sanitizeStringArray(body.publishingInfo.specialties || [], 8, 40),
        catalogNote: body.publishingInfo.catalogNote ? String(body.publishingInfo.catalogNote).trim().slice(0, 300) : undefined,
      };
      overlayUpdates.publishingInfo = info;
      profileDirectUpdates.publishing_info = info;
    }

    if (body.privacySettings !== undefined && typeof body.privacySettings === 'object') {
      const explicitPrivacyPatch: Partial<PrivacySettings> = {
        ...(existingOverlay.privacySettings || {}),
        ...body.privacySettings,
      };
      const mergedPrivacy = mergePrivacy(
        {
          ...(currentUserRow.privacy_settings || {}),
          ...explicitPrivacyPatch,
        },
        actualRole,
        explicitPrivacyPatch
      );
      overlayUpdates.privacySettings = mergedPrivacy;
      profileDirectUpdates.privacy_settings =
        actualRole === 'reader' || actualRole === 'admin'
          ? { ...mergedPrivacy, explicitReaderOptIn: mergedPrivacy.isPublicProfile }
          : mergedPrivacy;
    }

    // Best-effort direct column update when migration columns exist
    try {
      await supabaseAdmin.from('profiles').update(profileDirectUpdates).eq('id', userId);
    } catch {
      // Columns may not be migrated yet — persistent overlay below handles it cleanly
    }

    // Always persist in audit_logs overlay for full compatibility before/after SQL migration
    await supabaseAdmin.from('audit_logs').insert({
      user_id: userId,
      action: 'profile_community_updated',
      resource_type: 'profile_community',
      resource_id: userId,
      metadata: overlayUpdates,
    });

    return await this.getMyCommunitySettings(userId);
  }

  async getAdminCommunityUsers() {
    const [rawProfiles, overlays, followIndex, catalog] = await Promise.all([
      this.fetchAllRawProfiles(),
      this.fetchOverlays(),
      this.fetchAccountFollowIndex(),
      this.fetchCatalogSummary(),
    ]);

    return rawProfiles.map((raw) => {
      const h = this.hydrateProfileRecord(raw, overlays.get(String(raw.id)), followIndex, null);
      const works = this.resolveAccountWorks(raw, catalog);
      return {
        id: h.id,
        email: raw.email,
        displayName: h.displayName,
        username: h.username,
        role: h.role,
        avatarUrl: h.avatarUrl,
        isActive: h.isActive,
        isApproved: h.isApproved,
        isFeatured: h.isFeatured,
        isPublicProfile: h.privacySettings.isPublicProfile,
        followersCount: h.followersCount,
        publishedBooksCount: works.publishedBooksCount,
        profileUrl: h.profileUrl,
        createdAt: h.createdAt,
        lastLoginAt: raw.last_login_at || null,
      };
    });
  }

  async moderateUserAccount(
    adminId: string,
    targetUserId: string,
    updates: { isActive?: boolean; isFeatured?: boolean; isApproved?: boolean; role?: AccountRole }
  ) {
    const profilePatch: Record<string, any> = { updated_at: new Date().toISOString() };
    const overlayUpdates: CommunityOverlay = {};

    if (updates.isActive !== undefined) {
      profilePatch.is_active = !!updates.isActive;
    }
    if (updates.role && ['reader', 'writer', 'publishing_house', 'admin'].includes(updates.role)) {
      profilePatch.role = updates.role;
    }
    if (updates.isFeatured !== undefined) {
      overlayUpdates.isFeatured = !!updates.isFeatured;
    }
    if (updates.isApproved !== undefined) {
      overlayUpdates.isApproved = !!updates.isApproved;
    }

    const { error } = await supabaseAdmin
      .from('profiles')
      .update(profilePatch)
      .eq('id', targetUserId);
    if (error) throw new Error(error.message);

    // Best-effort direct write of optional columns
    if (updates.isFeatured !== undefined || updates.isApproved !== undefined) {
      try {
        await supabaseAdmin
          .from('profiles')
          .update({
            ...(updates.isFeatured !== undefined ? { is_featured: !!updates.isFeatured } : {}),
            ...(updates.isApproved !== undefined ? { is_approved: !!updates.isApproved } : {}),
          })
          .eq('id', targetUserId);
      } catch {
        // Handled by overlay below
      }
    }

    if (Object.keys(overlayUpdates).length > 0) {
      await supabaseAdmin.from('audit_logs').insert({
        user_id: adminId,
        action: 'profile_community_moderated',
        resource_type: 'profile_community',
        resource_id: targetUserId,
        metadata: overlayUpdates,
      });
    }

    await supabaseAdmin.from('audit_logs').insert({
      user_id: adminId,
      action: 'community_user_moderated',
      resource_type: 'user',
      resource_id: targetUserId,
      metadata: updates,
    });

    return { success: true };
  }
}

export const communityService = new CommunityService();
