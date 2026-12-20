import type {
  World,
  Character,
  Series,
  Comic,
  Story,
  TimelineEvent,
  EncyclopediaEntry,
  NewsArticle,
  Event,
  CardGameCard,
  Creator,
  ReadingProgress,
  CollectionItem,
} from '../types';
import { getAuthToken } from './localStorage';

const BASE_URL = '/api';

async function safeFetch<T>(url: string, options?: RequestInit, fallback?: T): Promise<T> {
  try {
    const token = typeof window !== 'undefined' ? getAuthToken() : null;
    const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

    const res = await fetch(url, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(options?.headers || {}),
      },
      ...options,
    });
    if (!res.ok) {
      if (fallback !== undefined) return fallback;
      const errData = await res.json().catch(() => null);
      throw new Error(errData?.error || errData?.message || `API error: ${res.status} ${res.statusText}`);
    }
    return await res.json();
  } catch (err) {
    if (fallback !== undefined) return fallback;
    throw err;
  }
}

export const api = {
  // Worlds
  async getWorlds(): Promise<World[]> {
    return safeFetch<World[]>(`${BASE_URL}/worlds`, {}, []);
  },
  async getWorld(id: string): Promise<World | undefined> {
    return safeFetch<World>(`${BASE_URL}/worlds/${id}`, {}, undefined);
  },

  // Characters
  async getCharacters(params?: { worldId?: string; alignment?: string; classification?: string }): Promise<Character[]> {
    const query = new URLSearchParams(params as any).toString();
    const url = `${BASE_URL}/characters${query ? `?${query}` : ''}`;
    return safeFetch<Character[]>(url, {}, []);
  },
  async getCharacter(id: string): Promise<Character | undefined> {
    return safeFetch<Character>(`${BASE_URL}/characters/${id}`, {}, undefined);
  },

  // Series
  async getSeries(): Promise<Series[]> {
    return safeFetch<Series[]>(`${BASE_URL}/series`, {}, []);
  },
  async getSeriesById(id: string): Promise<Series | undefined> {
    return safeFetch<Series>(`${BASE_URL}/series/${id}`, {}, undefined);
  },

  // Comics
  async getComics(params?: { seriesId?: string; worldId?: string; featured?: boolean }): Promise<Comic[]> {
    const query = new URLSearchParams(params as any).toString();
    const url = `${BASE_URL}/comics${query ? `?${query}` : ''}`;
    return safeFetch<Comic[]>(url, {}, []);
  },
  async getComic(id: string): Promise<Comic | undefined> {
    return safeFetch<Comic>(`${BASE_URL}/comics/${id}`, {}, undefined);
  },
  async getComicPages(id: string) {
    return safeFetch<{
      comicId: string;
      titleAr: string;
      totalPages: number;
      isLocked?: boolean;
      requiresSubscription?: boolean;
      pages: any[];
    }>(
      `${BASE_URL}/comics/${id}/pages`,
      {},
      { comicId: id, titleAr: '', totalPages: 0, isLocked: true, requiresSubscription: true, pages: [] }
    );
  },

  // Stories
  async getStories(params?: { worldId?: string; featured?: boolean }): Promise<Story[]> {
    const query = new URLSearchParams(params as any).toString();
    const url = `${BASE_URL}/stories${query ? `?${query}` : ''}`;
    return safeFetch<Story[]>(url, {}, []);
  },
  async getStory(id: string): Promise<Story | undefined> {
    return safeFetch<Story>(`${BASE_URL}/stories/${id}`, {}, undefined);
  },

  // Timeline
  async getTimeline(params?: { era?: string; category?: string }): Promise<TimelineEvent[]> {
    const query = new URLSearchParams(params as any).toString();
    const url = `${BASE_URL}/timeline${query ? `?${query}` : ''}`;
    return safeFetch<TimelineEvent[]>(url, {}, []);
  },

  // Encyclopedia
  async getEncyclopedia(params?: { category?: string }): Promise<EncyclopediaEntry[]> {
    const query = new URLSearchParams(params as any).toString();
    const url = `${BASE_URL}/encyclopedia${query ? `?${query}` : ''}`;
    return safeFetch<EncyclopediaEntry[]>(url, {}, []);
  },
  async getEncyclopediaById(id: string): Promise<EncyclopediaEntry | undefined> {
    return safeFetch<EncyclopediaEntry>(`${BASE_URL}/encyclopedia/${id}`, {}, undefined);
  },

  // News & Events (legacy events - kept for news page compatibility)
  async getNews(): Promise<NewsArticle[]> {
    return safeFetch<NewsArticle[]>(`${BASE_URL}/news`, {}, []);
  },
  async getEventsLegacy(): Promise<Event[]> {
    return safeFetch<Event[]>(`${BASE_URL}/events`, {}, []);
  },

  // Card Game
  async getCards(): Promise<CardGameCard[]> {
    return safeFetch<CardGameCard[]>(`${BASE_URL}/cards`, {}, []);
  },

  // Creators
  async getCreators(): Promise<Creator[]> {
    return safeFetch<Creator[]>(`${BASE_URL}/creators`, {}, []);
  },

  // Store & Commerce
  async getProducts() {
    return safeFetch<any[]>(`${BASE_URL}/shop/products`, {}, []);
  },
  async checkout(payload: { items: any[]; shippingAddress?: any; paymentMethod?: string }) {
    return safeFetch<any>(`${BASE_URL}/orders/checkout`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async getOrders() {
    return safeFetch<any[]>(`${BASE_URL}/orders`, {}, []);
  },
  async getPlans() {
    return safeFetch<any[]>(`${BASE_URL}/subscriptions/plans`, {}, []);
  },
  async subscribe(planId: string) {
    return safeFetch<any>(`${BASE_URL}/subscriptions/subscribe`, {
      method: 'POST',
      body: JSON.stringify({ planId }),
    });
  },

  // Auth
  async register(data: { email: string; password: string; displayName: string; role?: string }) {
    return safeFetch<any>(`${BASE_URL}/auth/register`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async login(data: { email: string; password: string }) {
    return safeFetch<any>(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async getMe() {
    return safeFetch<{ user: any; isAuthenticated: boolean; subscription?: any }>(
      `${BASE_URL}/auth/me`,
      {},
      { user: null, isAuthenticated: false }
    );
  },
  async logout() {
    return safeFetch<any>(`${BASE_URL}/auth/logout`, { method: 'POST' });
  },
  async forgotPassword(email: string) {
    return safeFetch<any>(`${BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },
  async resetPassword(data: { newPassword: string; accessToken?: string }) {
    return safeFetch<any>(`${BASE_URL}/auth/reset-password`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async changePassword(data: { currentPassword: string; newPassword: string }) {
    return safeFetch<any>(`${BASE_URL}/auth/change-password`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateProfile(data: { displayName?: string; bio?: string; avatarUrl?: string | null }) {
    return safeFetch<any>(`${BASE_URL}/auth/profile`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deactivateAccount() {
    return safeFetch<any>(`${BASE_URL}/auth/account`, {
      method: 'DELETE',
    });
  },

  // Editorial & Submissions (Writers & Admin)
  async getSubmissions() {
    return safeFetch<any[]>(`${BASE_URL}/editorial/submissions`, {}, []);
  },
  async createSubmission(data: { title: string; type: 'comic' | 'story'; synopsis: string }) {
    return safeFetch<any>(`${BASE_URL}/editorial/submissions`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateSubmissionStatus(id: string, status: string, feedback?: string) {
    return safeFetch<any>(`${BASE_URL}/editorial/submissions/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, feedback }),
    });
  },

  // Admin User & Permissions Management
  async getAdminUsers() {
    return safeFetch<any[]>(`${BASE_URL}/admin/users`, {}, []);
  },
  async updateUserRole(id: string, role: string) {
    return safeFetch<any>(`${BASE_URL}/admin/users/${id}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    });
  },
  async updateAdminUserStatus(id: string, isActive: boolean) {
    return safeFetch<any>(`${BASE_URL}/admin/users/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ isActive }),
    });
  },

  // Enterprise Admin Command Center & Operations
  async getAdminOverview() {
    return safeFetch<any>(`${BASE_URL}/admin/overview`, {}, null);
  },
  async getAdminWorlds() {
    return safeFetch<any[]>(`${BASE_URL}/admin/worlds`, {}, []);
  },
  async createAdminWorld(data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/worlds`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateAdminWorld(id: string, data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/worlds/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deleteAdminWorld(id: string) {
    return safeFetch<any>(`${BASE_URL}/admin/worlds/${id}`, { method: 'DELETE' });
  },

  async getAdminCharacters() {
    return safeFetch<any[]>(`${BASE_URL}/admin/characters`, {}, []);
  },
  async createAdminCharacter(data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/characters`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateAdminCharacter(id: string, data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/characters/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deleteAdminCharacter(id: string) {
    return safeFetch<any>(`${BASE_URL}/admin/characters/${id}`, { method: 'DELETE' });
  },

  async getAdminComics() {
    return safeFetch<any[]>(`${BASE_URL}/admin/comics`, {}, []);
  },
  async createAdminComic(data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/comics`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateAdminComic(id: string, data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/comics/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deleteAdminComic(id: string) {
    return safeFetch<any>(`${BASE_URL}/admin/comics/${id}`, { method: 'DELETE' });
  },

  async getAdminStories() {
    return safeFetch<any[]>(`${BASE_URL}/admin/stories`, {}, []);
  },
  async createAdminStory(data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/stories`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateAdminStory(id: string, data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/stories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deleteAdminStory(id: string) {
    return safeFetch<any>(`${BASE_URL}/admin/stories/${id}`, { method: 'DELETE' });
  },

  // Chapter Management for Novels & Books
  async getAdminChapters(storyId: string) {
    return safeFetch<any>(`${BASE_URL}/admin/stories/${storyId}/chapters`, {}, { storyId, totalChapters: 0, chapters: [] });
  },
  async createAdminChapter(storyId: string, data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/stories/${storyId}/chapters`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateAdminChapter(storyId: string, chapterId: string, data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/stories/${storyId}/chapters/${chapterId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deleteAdminChapter(storyId: string, chapterId: string) {
    return safeFetch<any>(`${BASE_URL}/admin/stories/${storyId}/chapters/${chapterId}`, {
      method: 'DELETE',
    });
  },
  async reorderAdminChapters(storyId: string, orderedChapterIds: string[]) {
    return safeFetch<any>(`${BASE_URL}/admin/stories/${storyId}/chapters/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ orderedChapterIds }),
    });
  },
  async reorderAdminComicPages(comicId: string, pageOrders: { id: number; page_number: number }[]) {
    return safeFetch<any>(`${BASE_URL}/admin/comics/${comicId}/pages/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ pageOrders }),
    });
  },
  async bulkUpdatePublicationStatus(ids: string[], status: string, type: 'comic' | 'story') {
    return safeFetch<any>(`${BASE_URL}/admin/publications/bulk-status`, {
      method: 'POST',
      body: JSON.stringify({ ids, status, type }),
    });
  },
  async getPublicStoryChapters(storyId: string) {
    return safeFetch<any>(`${BASE_URL}/stories/${storyId}/chapters`, {}, { storyId, totalChapters: 0, chapters: [] });
  },

  async getAdminIpRecords() {
    return safeFetch<any[]>(`${BASE_URL}/admin/ip-records`, {}, []);
  },
  async createAdminIpRecord(data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/ip-records`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getAdminCreatorApplications() {
    return safeFetch<any[]>(`${BASE_URL}/admin/creator-applications`, {}, []);
  },
  async resolveAdminCreatorApplication(userId: string, data: { decision: string; requestedType: string; feedbackNotes?: string }) {
    return safeFetch<any>(`${BASE_URL}/admin/creator-applications/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async getAdminFinancials() {
    return safeFetch<any>(`${BASE_URL}/admin/financials/overview`, {}, null);
  },
  async createAdminExpense(data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/financials/expenses`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getAdminProducts() {
    return safeFetch<any[]>(`${BASE_URL}/admin/products`, {}, []);
  },
  async createAdminProduct(data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/products`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateAdminProduct(id: string, data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deleteAdminProduct(id: string) {
    return safeFetch<any>(`${BASE_URL}/admin/products/${id}`, { method: 'DELETE' });
  },

  async getAdminAuditLogs() {
    return safeFetch<any[]>(`${BASE_URL}/admin/audit-logs`, {}, []);
  },
  async adminGlobalSearch(q: string) {
    return safeFetch<any>(`${BASE_URL}/admin/search?q=${encodeURIComponent(q)}`, {}, {
      users: [],
      comics: [],
      stories: [],
      characters: [],
      worlds: [],
    });
  },

  // Series Studio — routed to /admin/series-platform
  async getAdminSeries() {
    return safeFetch<any[]>(`${BASE_URL}/admin/series-platform`, {}, []);
  },
  async createAdminSeries(data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/series-platform`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateAdminSeries(id: string, data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/series-platform/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deleteAdminSeries(id: string) {
    return safeFetch<any>(`${BASE_URL}/admin/series-platform/${id}`, { method: 'DELETE' });
  },

  // Comic Pages Studio
  async getAdminComicPages(comicId: string) {
    return safeFetch<any[]>(`${BASE_URL}/admin/comics/${comicId}/pages`, {}, []);
  },
  async createAdminComicPages(comicId: string, data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/comics/${comicId}/pages`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async deleteAdminComicPage(comicId: string, pageId: string) {
    return safeFetch<any>(`${BASE_URL}/admin/comics/${comicId}/pages/${pageId}`, { method: 'DELETE' });
  },

  // Powers Studio
  async getAdminPowers() {
    return safeFetch<any[]>(`${BASE_URL}/admin/powers`, {}, []);
  },
  async createAdminPower(data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/powers`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Timeline Studio
  async getAdminTimeline() {
    return safeFetch<any[]>(`${BASE_URL}/admin/timeline`, {}, []);
  },
  async createAdminTimeline(data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/timeline`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateAdminTimeline(id: string, data: any) {
    return safeFetch<any>(`${BASE_URL}/admin/timeline/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deleteAdminTimeline(id: string) {
    return safeFetch<any>(`${BASE_URL}/admin/timeline/${id}`, { method: 'DELETE' });
  },

  // Creators & Accounts Directory
  async getAdminCreatorsDirectory() {
    return safeFetch<{
      registeredAccounts: any[];
      standaloneCreators: any[];
      allWriters: any[];
      allPublishingHouses: any[];
    }>(`${BASE_URL}/admin/creators-directory`, {}, {
      registeredAccounts: [],
      standaloneCreators: [],
      allWriters: [],
      allPublishingHouses: [],
    });
  },

  // Creator Onboarding Application
  async applyCreator(data: { type: string; portfolioUrl?: string; bio?: string }) {
    return safeFetch<any>(`${BASE_URL}/creators/apply`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // User Data Sync (Reading Progress & Favorites)
  async getProgress(): Promise<ReadingProgress[]> {
    return safeFetch<ReadingProgress[]>(`${BASE_URL}/user/progress`, {}, []);
  },
  async saveProgress(entry: { contentType: string; contentId: string; progress: number; isCompleted?: boolean }) {
    return safeFetch<any>(`${BASE_URL}/user/progress`, {
      method: 'POST',
      body: JSON.stringify(entry),
    });
  },
  async saveReadingProgress(entry: { contentType: string; contentId: string; progress: number; isCompleted?: boolean }) {
    return this.saveProgress(entry);
  },
  async getFavorites(): Promise<CollectionItem[]> {
    return safeFetch<CollectionItem[]>(`${BASE_URL}/user/favorites`, {}, []);
  },
  async toggleFavorite(contentType: string, contentId: string) {
    return safeFetch<{ favorited: boolean; count: number }>(`${BASE_URL}/user/favorites/toggle`, {
      method: 'POST',
      body: JSON.stringify({ contentType, contentId }),
    });
  },
  async getCollections() {
    return safeFetch<any[]>(`${BASE_URL}/user/collections`, {}, []);
  },
  async getNotifications() {
    return safeFetch<any[]>(`${BASE_URL}/user/notifications`, {}, []);
  },
  async markNotificationAsRead(id: string) {
    return safeFetch<any>(`${BASE_URL}/user/notifications/${id}/read`, { method: 'POST', body: JSON.stringify({}) });
  },
  async markAllNotificationsAsRead() {
    return safeFetch<any>(`${BASE_URL}/user/notifications/read-all`, { method: 'POST', body: JSON.stringify({}) });
  },
  async updateAdminComicStatus(id: string, status: string) {
    return safeFetch<any>(`${BASE_URL}/admin/comics/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  },
  async updateAdminStoryStatus(id: string, status: string) {
    return safeFetch<any>(`${BASE_URL}/admin/stories/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  },

  // Cloudinary Direct Upload
  async uploadMedia(image: string, folder = 'general'): Promise<{ url: string; publicId: string } | null> {
    return safeFetch<{ url: string; publicId: string }>(`${BASE_URL}/upload`, {
      method: 'POST',
      body: JSON.stringify({ image, folder }),
    });
  },

  // ── Events & Carnivals ──────────────────────────────────────────────────────
  async getEvents(filters?: { type?: string; status?: string }): Promise<any[]> {
    const q = filters ? new URLSearchParams(filters as any).toString() : '';
    return safeFetch<any[]>(`${BASE_URL}/events${q ? `?${q}` : ''}`, {}, []);
  },
  async getEventDetail(slug: string): Promise<any | null> {
    return safeFetch<any>(`${BASE_URL}/events/${slug}`, {}, null);
  },
  async registerForEvent(slug: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/events/${slug}/register`, { method: 'POST', body: JSON.stringify({}) });
  },
  async submitCompetitionEntry(slug: string, compId: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/events/${slug}/competitions/${compId}/submit`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async getVotingRound(roundId: string): Promise<any | null> {
    return safeFetch<any>(`${BASE_URL}/events/voting-rounds/${roundId}`, {}, null);
  },
  async getVotingSpotlight(): Promise<{ round: any | null; topWriters: any[] }> {
    return safeFetch<{ round: any | null; topWriters: any[] }>(
      `${BASE_URL}/events/voting-spotlight`,
      {},
      { round: null, topWriters: [] }
    );
  },
  async getUserVotingWins(userId: string): Promise<{ user: any; wins: any[] }> {
    return safeFetch<{ user: any; wins: any[] }>(
      `${BASE_URL}/events/users/${encodeURIComponent(userId)}/voting-wins`,
      {},
      { user: null, wins: [] }
    );
  },
  async castVote(slug: string, roundId: string, optionId: string): Promise<any> {
    const url = slug && slug !== 'general'
      ? `${BASE_URL}/events/${slug}/voting/${roundId}/vote`
      : `${BASE_URL}/events/voting-rounds/${roundId}/vote`;

    // Use raw fetch so we can read the JSON body even on 409 (same-option / vote-change response)
    const token = typeof window !== 'undefined' ? getAuthToken() : null;
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ optionId }),
    });

    const data = await res.json().catch(() => ({}));

    // 409 = "same option" — return the body so the caller can handle it gracefully
    if (res.status === 409) return data;

    if (!res.ok) {
      const err: any = new Error(data?.error || data?.message || `API error: ${res.status}`);
      Object.assign(err, data);
      throw err;
    }

    return data;
  },
  async verifyCertificate(certId: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/events/awards/verify/${certId}`, {}, null);
  },

  async getActiveHeroEvent(): Promise<{
    active: boolean;
    phase: 'none' | 'scheduled' | 'live' | 'expired';
    serverNow: string;
    msUntilStart: number;
    msUntilEnd: number;
    event: any | null;
  }> {
    return safeFetch(
      `${BASE_URL}/events/hero-active`,
      { cache: 'no-store' },
      { active: false, phase: 'none', serverNow: new Date().toISOString(), msUntilStart: 0, msUntilEnd: 0, event: null }
    );
  },

  async getPublishedCarnivalTop10(): Promise<{
    published: boolean;
    publishedAt: string | null;
    eventId: string | null;
    eventTitle: string | null;
    roundId: string | null;
    roundTitle: string | null;
    totalVotes: number;
    version: number;
    entries: any[];
  }> {
    return safeFetch(
      `${BASE_URL}/events/carnival/top-10`,
      { cache: 'no-store' },
      {
        published: false,
        publishedAt: null,
        eventId: null,
        eventTitle: null,
        roundId: null,
        roundTitle: null,
        totalVotes: 0,
        version: 0,
        entries: [],
      }
    );
  },

  // ── Admin Events ────────────────────────────────────────────────────────────
  async adminGetCarnivalTop10(roundId?: string): Promise<any> {
    const q = roundId ? `?roundId=${encodeURIComponent(roundId)}` : '';
    return safeFetch(`${BASE_URL}/admin/events/top-10${q}`);
  },
  async adminPublishCarnivalTop10(roundId?: string): Promise<any> {
    return safeFetch(`${BASE_URL}/admin/events/top-10/publish`, {
      method: 'POST',
      body: JSON.stringify({ roundId }),
    });
  },
  async adminUnpublishCarnivalTop10(): Promise<any> {
    return safeFetch(`${BASE_URL}/admin/events/top-10/unpublish`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  async adminGetHeroEvents(): Promise<{ serverNow: string; activeId: string | null; activePhase: string; items: any[] }> {
    return safeFetch(`${BASE_URL}/admin/events/hero`);
  },
  async adminCreateHeroEvent(data: any): Promise<any> {
    return safeFetch(`${BASE_URL}/admin/events/hero`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async adminUpdateHeroEvent(heroId: string, data: any): Promise<any> {
    return safeFetch(`${BASE_URL}/admin/events/hero/${encodeURIComponent(heroId)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async adminToggleHeroEvent(heroId: string, payload: { enabled: boolean; publish_status?: 'draft' | 'published' }): Promise<any> {
    return safeFetch(`${BASE_URL}/admin/events/hero/${encodeURIComponent(heroId)}/activate`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  async adminDeleteHeroEvent(heroId: string): Promise<any> {
    return safeFetch(`${BASE_URL}/admin/events/hero/${encodeURIComponent(heroId)}`, {
      method: 'DELETE',
    });
  },
  async adminCreateEvent(data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/events`, { method: 'POST', body: JSON.stringify(data) });
  },
  async adminUpdateEvent(eventId: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/events/${eventId}`, { method: 'PUT', body: JSON.stringify(data) });
  },
  async adminDeleteEvent(eventId: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/events/${eventId}`, { method: 'DELETE' });
  },
  async adminListEvents(): Promise<any[]> {
    return safeFetch<any[]>(`${BASE_URL}/events`, {}, []);
  },
  async adminGetEventActivities(): Promise<{ votingRounds: any[]; competitions: any[]; awards: any[] }> {
    return safeFetch<{ votingRounds: any[]; competitions: any[]; awards: any[] }>(
      `${BASE_URL}/admin/events/activities`,
      {},
      { votingRounds: [], competitions: [], awards: [] }
    );
  },
  async adminCreateVotingRound(eventId: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/events/${eventId}/voting-rounds`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async adminUpdateVotingRound(roundId: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/events/voting-rounds/${roundId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  async adminDeleteVotingRound(roundId: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/events/voting-rounds/${roundId}`, {
      method: 'DELETE',
    });
  },
  async adminCreateCompetition(eventId: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/events/${eventId}/competitions`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async adminUpdateCompetition(compId: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/events/competitions/${compId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  async adminDeleteCompetition(compId: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/events/competitions/${compId}`, {
      method: 'DELETE',
    });
  },
  async adminIssueAward(eventId: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/events/${eventId}/awards`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async adminPublishAnnouncement(eventId: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/events/${eventId}/announcements`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async publishAdminPublication(id: string, type: 'story' | 'comic'): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/publications/${id}/publish`, {
      method: 'POST',
      body: JSON.stringify({ type }),
    });
  },

  // ── Daily Mystery ─────────────────────────────────────────────────────────
  async getMysteryOverview(): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/mystery/overview`, {}, {
      latestEpisode: null,
      nextScheduledEpisode: null,
      totalPublishedEpisodes: 0,
      recentEpisodes: [],
    });
  },
  async getMysteryEpisodes(): Promise<any[]> {
    return safeFetch<any[]>(`${BASE_URL}/mystery/episodes`, {}, []);
  },
  async getMysteryEpisodeDetail(idOrSlug: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/mystery/episodes/${idOrSlug}`, {}, null);
  },
  async likeMysteryEpisode(id: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/mystery/episodes/${id}/like`, { method: 'POST' });
  },

  // Admin Mystery
  async adminListMysteryEpisodes(): Promise<any[]> {
    return safeFetch<any[]>(`${BASE_URL}/admin/mystery/episodes`, {}, []);
  },
  async adminCreateMysteryEpisode(data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/mystery/episodes`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async adminUpdateMysteryEpisode(id: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/mystery/episodes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async adminDeleteMysteryEpisode(id: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/mystery/episodes/${id}`, {
      method: 'DELETE',
    });
  },

  // ─── Hekayaty Series Platform API ──────────────────────────────────────────
  async getSeriesPlatformList(params?: Record<string, any>): Promise<any[]> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return safeFetch<any[]>(`${BASE_URL}/series-platform${qs}`, {}, []);
  },
  async getSeriesPlatformFeatured(): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/series-platform/featured`, {}, null);
  },
  async getSeriesPlatformCollections(): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/series-platform/collections`, {}, {
      featured: [], originals: [], popular: [], new_releases: [], ongoing: [], completed: [], comics: [], novels: []
    });
  },
  async getSeriesPlatformDetail(slug: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/series-platform/${slug}`, {}, null);
  },
  async getSeriesPlatformEpisode(slug: string, episodeId: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/series-platform/${slug}/episodes/${episodeId}`, {}, null);
  },
  async toggleFollowSeries(seriesId: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/series-platform/${seriesId}/follow`, { method: 'POST' });
  },
  async toggleFavoriteSeries(seriesId: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/series-platform/${seriesId}/favorite`, { method: 'POST' });
  },
  async saveSeriesProgress(seriesId: string, episodeId: string, isCompleted = false): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/series-platform/${seriesId}/episodes/${episodeId}/progress`, {
      method: 'POST',
      body: JSON.stringify({ isCompleted }),
    });
  },
  async getUserSeriesLibrary(): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/series-platform/user/library`, {}, { following: [], in_progress: [] });
  },

  // Admin Series Platform
  async adminListSeriesPlatform(): Promise<any[]> {
    return safeFetch<any[]>(`${BASE_URL}/admin/series-platform`, {}, []);
  },
  async adminCreateSeriesPlatform(data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/series-platform`, { method: 'POST', body: JSON.stringify(data) });
  },
  async adminUpdateSeriesPlatform(id: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/series-platform/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  },
  async adminDeleteSeriesPlatform(id: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/series-platform/${id}`, { method: 'DELETE' });
  },
  async adminCreateSeriesSeason(seriesId: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/series-platform/${seriesId}/seasons`, { method: 'POST', body: JSON.stringify(data) });
  },
  async adminDeleteSeriesSeason(seriesId: string, seasonId: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/series-platform/${seriesId}/seasons/${seasonId}`, { method: 'DELETE' });
  },
  async adminCreateSeriesEpisode(seriesId: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/series-platform/${seriesId}/episodes`, { method: 'POST', body: JSON.stringify(data) });
  },
  async adminUpdateSeriesEpisode(seriesId: string, episodeId: string, data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/series-platform/${seriesId}/episodes/${episodeId}`, { method: 'PUT', body: JSON.stringify(data) });
  },
  async adminDeleteSeriesEpisode(seriesId: string, episodeId: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/series-platform/${seriesId}/episodes/${episodeId}`, { method: 'DELETE' });
  },
  async adminGetSeriesAnalytics(): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/series-platform/analytics`, {}, {
      total_series: 0,
      total_seasons: 0,
      total_episodes: 0,
      total_views: 0,
      total_followers: 0,
      active_readers_metric: 0,
      top_series: [],
    });
  },

  // -------------------------------------------------------------------------
  // Subscription System APIs
  // -------------------------------------------------------------------------
  async getSubscriptionPlans(): Promise<any[]> {
    return safeFetch<any[]>(`${BASE_URL}/subscriptions/plans`, {}, []);
  },
  async getSubscriptionSettings(): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/subscriptions/settings`, {}, {});
  },
  async getMySubscription(): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/subscriptions/me`, {}, {
      isSubscriber: false,
      isAdmin: false,
      status: 'none',
      remainingDays: 0,
      activeSubscription: null,
      scheduledSubscriptions: [],
      activePaymentRequest: null,
      history: [],
    });
  },
  async createSubscriptionPaymentRequest(planId: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/subscriptions/payment-requests`, {
      method: 'POST',
      body: JSON.stringify({ planId }),
    });
  },
  async submitSubscriptionProof(
    requestId: string | number,
    payload: {
      proofImageUrl: string;
      transactionReference: string;
      transferAmount?: number;
      transferDatetime?: string;
      userNotes?: string;
    }
  ): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/subscriptions/payment-requests/${requestId}/submit-proof`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async cancelSubscriptionPaymentRequest(requestId: string | number): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/subscriptions/payment-requests/${requestId}/cancel`, {
      method: 'POST',
    });
  },
  async redeemSubscriptionCode(code: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/subscriptions/redeem`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },

  // Admin Subscriptions APIs
  async adminGetSubscriptionOverview(): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/subscriptions/overview`, {}, {});
  },
  async adminGetSubscriptionPlans(): Promise<any[]> {
    return safeFetch<any[]>(`${BASE_URL}/admin/subscriptions/plans`, {}, []);
  },
  async adminCreateSubscriptionPlan(planData: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/subscriptions/plans`, {
      method: 'POST',
      body: JSON.stringify(planData),
    });
  },
  async adminUpdateSubscriptionPlan(id: string, planData: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/subscriptions/plans/${id}`, {
      method: 'PUT',
      body: JSON.stringify(planData),
    });
  },
  async adminArchiveSubscriptionPlan(id: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/subscriptions/plans/${id}`, {
      method: 'DELETE',
    });
  },
  async adminGetPaymentRequests(status?: string, search?: string): Promise<any[]> {
    const q = new URLSearchParams();
    if (status) q.append('status', status);
    if (search) q.append('search', search);
    return safeFetch<any[]>(`${BASE_URL}/admin/subscriptions/payment-requests?${q.toString()}`, {}, []);
  },
  async adminApprovePaymentRequest(id: string | number, adminNotes?: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/subscriptions/payment-requests/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ adminNotes }),
    });
  },
  async adminRejectPaymentRequest(id: string | number, rejectionReason: string, adminNotes?: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/subscriptions/payment-requests/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ rejectionReason, adminNotes }),
    });
  },
  async adminGetActiveSubscriptions(status?: string, search?: string): Promise<any[]> {
    const q = new URLSearchParams();
    if (status) q.append('status', status);
    if (search) q.append('search', search);
    return safeFetch<any[]>(`${BASE_URL}/admin/subscriptions/active?${q.toString()}`, {}, []);
  },
  async adminGrantSubscription(userId: string, durationDays: number, grantReason: string, internalNote?: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/subscriptions/grant`, {
      method: 'POST',
      body: JSON.stringify({ userId, durationDays, grantReason, internalNote }),
    });
  },
  async adminRevokeSubscription(subscriptionId: string | number, revocationReason: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/subscriptions/revoke`, {
      method: 'POST',
      body: JSON.stringify({ subscriptionId, revocationReason }),
    });
  },
  async adminGenerateSubscriptionCodes(payload: {
    count: number;
    durationDays: number;
    batchName?: string;
    campaignNotes?: string;
    expiresAt?: string;
  }): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/subscriptions/codes/generate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async adminGetSubscriptionCodes(status?: string, search?: string): Promise<any[]> {
    const q = new URLSearchParams();
    if (status) q.append('status', status);
    if (search) q.append('search', search);
    return safeFetch<any[]>(`${BASE_URL}/admin/subscriptions/codes?${q.toString()}`, {}, []);
  },
  async adminToggleSubscriptionCode(id: string | number): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/subscriptions/codes/${id}/toggle`, {
      method: 'POST',
    });
  },
  async adminGetSubscriptionSettings(): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/subscriptions/settings`, {}, {});
  },
  async adminUpdateSubscriptionSettings(payload: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/admin/subscriptions/settings`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // ---------------------------------------------------------------------------
  // ENGAGEMENT SYSTEM (Likes, Follows, Views, Analytics)
  // ---------------------------------------------------------------------------
  async toggleLike(contentType: string, contentId: string): Promise<{ success: boolean; liked: boolean; likesCount: number; message: string }> {
    return safeFetch<any>(`${BASE_URL}/engagement/likes`, {
      method: 'POST',
      body: JSON.stringify({ contentType, contentId }),
    });
  },

  async getLikeStatus(contentType: string, contentId: string): Promise<{ liked: boolean; likesCount: number }> {
    const q = new URLSearchParams({ contentType, contentId });
    return safeFetch<any>(`${BASE_URL}/engagement/likes/status?${q.toString()}`, {}, { liked: false, likesCount: 0 });
  },

  async getUserLikes(contentType?: string): Promise<{ success: boolean; likes: any[] }> {
    const q = contentType ? `?contentType=${contentType}` : '';
    return safeFetch<any>(`${BASE_URL}/engagement/users/me/likes${q}`, {}, { success: true, likes: [] });
  },

  async toggleFollow(contentType: string, contentId: string): Promise<{ success: boolean; following: boolean; followersCount: number; message: string }> {
    return safeFetch<any>(`${BASE_URL}/engagement/follows`, {
      method: 'POST',
      body: JSON.stringify({ contentType, contentId }),
    });
  },

  async getFollowStatus(contentType: string, contentId: string): Promise<{ following: boolean; followersCount: number }> {
    const q = new URLSearchParams({ contentType, contentId });
    return safeFetch<any>(`${BASE_URL}/engagement/follows/status?${q.toString()}`, {}, { following: false, followersCount: 0 });
  },

  async getUserFollowing(contentType?: string): Promise<{ success: boolean; following: any[] }> {
    const q = contentType ? `?contentType=${contentType}` : '';
    return safeFetch<any>(`${BASE_URL}/engagement/users/me/following${q}`, {}, { success: true, following: [] });
  },

  async recordView(params: {
    contentType: string;
    contentId: string;
    anonymousSessionId?: string | null;
    sessionId?: string | null;
    source?: string;
    deviceCategory?: string;
  }): Promise<{ success: boolean; recorded: boolean; deduplicated: boolean; totalViews: number }> {
    return safeFetch<any>(`${BASE_URL}/engagement/views`, {
      method: 'POST',
      body: JSON.stringify(params),
    }, { success: false, recorded: false, deduplicated: false, totalViews: 0 });
  },

  async getEngagementStats(contentType: string, contentId: string): Promise<{ views: number; uniqueViewers: number; likes: number; followers: number }> {
    return safeFetch<any>(`${BASE_URL}/engagement/stats/${contentType}/${contentId}`, {}, { views: 0, uniqueViewers: 0, likes: 0, followers: 0 });
  },

  async getNotificationPreferences(): Promise<{ success: boolean; preferences: any }> {
    return safeFetch<any>(`${BASE_URL}/engagement/preferences/notifications`, {}, {
      success: true,
      preferences: {
        notifyChapters: true,
        notifyEpisodes: true,
        notifyNewWorks: true,
        notifyAuthorUpdates: true,
        emailNotifications: false,
      },
    });
  },

  async updateNotificationPreferences(prefs: any): Promise<{ success: boolean; preferences: any }> {
    return safeFetch<any>(`${BASE_URL}/engagement/preferences/notifications`, {
      method: 'PUT',
      body: JSON.stringify(prefs),
    });
  },

  // Analytics Client Methods
  async getAdminAnalyticsOverview(timeRange = '30d'): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/analytics/admin/overview?timeRange=${timeRange}`, {}, {
      success: true,
      kpis: { totalViews: 0, uniqueViewers: 0, totalLikes: 0, totalFollows: 0, totalEngagements: 0, engagementRate: 0 },
      chartData: { labels: [], views: [], likes: [], follows: [] },
    });
  },

  async getAdminAnalyticsContent(contentType?: string, metric = 'views', limit = 10): Promise<any> {
    const q = new URLSearchParams({ metric, limit: String(limit) });
    if (contentType) q.append('contentType', contentType);
    return safeFetch<any>(`${BASE_URL}/analytics/admin/content?${q.toString()}`, {}, { success: true, items: [] });
  },

  async getCreatorAnalyticsOverview(timeRange = '30d'): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/analytics/creator/overview?timeRange=${timeRange}`, {}, {
      success: true,
      overview: { totalWorks: 0, totalViews: 0, totalLikes: 0, totalFollowers: 0, engagementRate: 0 },
      works: [],
    });
  },

  // ---------------------------------------------------------------------------
  // Community Discovery & Public Profiles
  // ---------------------------------------------------------------------------
  async getCommunityHomepage(): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/community/homepage`, {}, {
      writers: [],
      publishingHouses: [],
      readers: [],
      featured: [],
      recentlyJoined: [],
      totals: { writers: 0, publishingHouses: 0, readers: 0 },
    });
  },

  async getCommunityDiscovery(params?: {
    role?: string;
    q?: string;
    genre?: string;
    sort?: string;
    page?: number;
    limit?: number;
    featured?: boolean;
  }): Promise<any> {
    const q = new URLSearchParams();
    if (params?.role) q.set('role', params.role);
    if (params?.q) q.set('q', params.q);
    if (params?.genre) q.set('genre', params.genre);
    if (params?.sort) q.set('sort', params.sort);
    if (params?.page) q.set('page', String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.featured) q.set('featured', 'true');
    const queryStr = q.toString();
    return safeFetch<any>(
      `${BASE_URL}/community/discovery${queryStr ? `?${queryStr}` : ''}`,
      {},
      { items: [], total: 0, page: 1, limit: 12, hasMore: false, counts: { all: 0, writers: 0, publishingHouses: 0, readers: 0 }, availableGenres: [] }
    );
  },

  async getPublicProfile(identifier: string): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/community/profile/${encodeURIComponent(identifier)}`);
  },

  async toggleCommunityFollow(targetUserId: string, follow?: boolean): Promise<{
    success: boolean;
    following: boolean;
    followersCount: number;
    followingCount: number;
    message?: string;
  }> {
    return safeFetch<any>(`${BASE_URL}/community/follow`, {
      method: 'POST',
      body: JSON.stringify({ targetUserId, follow }),
    });
  },

  async getMyCommunitySettings(): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/community/me/settings`);
  },

  async updateMyCommunitySettings(data: any): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/community/me/settings`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async getAdminCommunityUsers(): Promise<any[]> {
    return safeFetch<any[]>(`${BASE_URL}/community/admin/users`, {}, []);
  },

  async moderateAdminCommunityUser(
    userId: string,
    updates: { isActive?: boolean; isFeatured?: boolean; isApproved?: boolean; role?: string }
  ): Promise<any> {
    return safeFetch<any>(`${BASE_URL}/community/admin/users/${encodeURIComponent(userId)}/moderate`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },
};
