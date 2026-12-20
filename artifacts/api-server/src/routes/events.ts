import { Router, type IRouter } from 'express';
import { requireAuth, requireRole } from '../middlewares/auth';
import { chunkArray, fetchAllRows, supabaseAdmin } from '../lib/supabase';
import { buildFallbackUsername, profilePathForRole } from '../services/communityService';
import {
  computeHeroEventPhase,
  selectAuthoritativeHeroEvent,
  validateAndNormalizeHeroInput,
  type HeroEventRecord,
} from '../lib/heroEvent';
import {
  computeTop10Leaderboard,
  isVotingFinalized,
  type Top10WriterEntry,
} from '../lib/carnivalTop10';
import crypto from 'crypto';

export const eventsRouter: IRouter = Router();
export const adminEventsRouter: IRouter = Router();

// Helper: Log event action into Supabase audit_logs with standardized audit envelope
async function logEventAction(
  userId: string | null,
  action: string,
  resourceType: string,
  resourceId: string,
  metadata: any = {}
) {
  try {
    const normalizedMeta =
      metadata && typeof metadata === 'object'
        ? { ...metadata, loggedAt: metadata.loggedAt || new Date().toISOString() }
        : { value: metadata, loggedAt: new Date().toISOString() };
    const { error } = await supabaseAdmin.from('audit_logs').insert({
      user_id: userId,
      action: String(action || '').trim(),
      resource_type: String(resourceType || '').trim(),
      resource_id: String(resourceId || '').trim(),
      metadata: normalizedMeta,
    });
    if (error) {
      console.error('Failed to log event action:', error.message);
    }
  } catch (err) {
    console.error('Failed to log event action:', err);
  }
}

// ---------------------------------------------------------------------------
// INITIAL SEED DATA (If no events exist, seed official Hekayaty Carnivals)
// ---------------------------------------------------------------------------
const DEFAULT_CARNIVALS = [
  {
    id: 'hekayaty-carnival-2027',
    title_ar: 'كرنفال حكاياتي الكبير 2027 — صراع الفصول والممالك',
    title_en: 'Hekayaty Grand Carnival 2027 — Clash of Realms',
    slug: 'hekayaty-carnival-2027',
    description_ar:
      'أضخم مهرجان رقمي وثقافي لصناع القصص، رسامي الكوميكس، ودور النشر في العالم العربي. يضم 5 مسابقات كبرى، تصويتاً جماهيرياً حياً، ولجان تحكيم دولية وجوائز تتجاوز نصف مليون ريال.',
    image_url:
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
    location: 'الرياض والقاهرة / عبر فضاء حكاياتي الرقمي',
    is_online: true,
    event_type: 'carnival',
    status: 'active',
    theme: 'صراع الفصول والأبعاد الكونية',
    start_date: '2026-12-01',
    end_date: '2027-01-15',
    registration_open: true,
  },
  {
    id: 'arabic-comic-awards-2027',
    title_ar: 'جائزة حكاياتي الكبرى للكوميكس العربي والرواية المصورة',
    title_en: 'Arab Comic & Graphic Novel Excellence Awards',
    slug: 'arabic-comic-awards-2027',
    description_ar:
      'المسابقة السنوية لاختيار أفضل قصة مصورة وأفضل تصميم شخصيات وأفضل غلاف لعام 2027. تصويت مفتوح للقراء مع تقييم لجنة كبار الرسامين.',
    image_url:
      'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1200&q=80',
    location: 'بث رقمي تفاعلي مباشر',
    is_online: true,
    event_type: 'awards',
    status: 'voting_open',
    theme: 'إحياء الأساطير بريشة عربية',
    start_date: '2026-11-20',
    end_date: '2026-12-30',
    registration_open: true,
  },
  {
    id: 'novelists-duel-2027',
    title_ar: 'تحدي الرواية الخيالية — نزال الأقلام الذهبية',
    title_en: 'Golden Quills Fantasy Novel Challenge',
    slug: 'novelists-duel-2027',
    description_ar:
      'ماراثون كتابة القصة والرواية الخيالية المستوحاة من عوالم حكاياتي. استقبلت المسابقة حتى الآن أكثر من 140 عملاً إبداعياً.',
    image_url:
      'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=1200&q=80',
    location: 'منصة حكاياتي التحريرية',
    is_online: true,
    event_type: 'competition',
    status: 'active',
    theme: 'عوالم ما وراء الأفق',
    start_date: '2026-11-15',
    end_date: '2026-12-25',
    registration_open: true,
  },
];

// ---------------------------------------------------------------------------
// EVENT COMPLETION, NOMINEE NORMALIZATION & VOTING TALLY HELPERS
// ---------------------------------------------------------------------------
function parseEventEndTimestamp(endDate?: string | null): number | null {
  if (!endDate || typeof endDate !== 'string') return null;
  const trimmed = endDate.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ts = new Date(`${trimmed}T23:59:59.999`).getTime();
    return Number.isNaN(ts) ? null : ts;
  }
  const ts = new Date(trimmed).getTime();
  return Number.isNaN(ts) ? null : ts;
}

function getEventFinishInfo(
  event: any,
  eventUpdateCreatedAt?: string | null
): { finished: boolean; finishedAt: string | null } {
  const endTs = parseEventEndTimestamp(event?.end_date);
  const now = Date.now();
  const timePassed = endTs !== null && endTs <= now;
  const manuallyCompleted = event?.status === 'completed' || event?.status === 'archived';
  const finished = timePassed || manuallyCompleted;

  if (!finished) {
    return { finished: false, finishedAt: null };
  }

  let finishedAt: string | null = null;
  if (timePassed && endTs !== null) {
    finishedAt = new Date(endTs).toISOString();
  } else {
    finishedAt =
      event?.completedAt ||
      event?.updatedAt ||
      eventUpdateCreatedAt ||
      new Date().toISOString();
  }

  return { finished: true, finishedAt };
}

function getNomineeKeys(nom: any): string[] {
  if (!nom) return [];
  if (typeof nom === 'string') return [nom.trim()].filter(Boolean);
  return [nom.id, nom.name, nom.title, nom.userId]
    .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
    .map((v) => String(v).trim());
}

function normalizeNominees(nominees: any[]): any[] {
  if (!Array.isArray(nominees)) return [];
  return nominees
    .map((n, idx) => {
      if (typeof n === 'string') {
        const clean = n.trim();
        return clean ? { id: clean, name: clean, description: '' } : null;
      }
      const name = String(n?.name || n?.title || n?.userDisplayName || '').trim();
      if (!name) return null;
      const stableId =
        n?.id && String(n.id).trim()
          ? String(n.id).trim()
          : n?.userId
          ? `nom-user-${String(n.userId).trim()}-${idx}`
          : `nom-${Date.now()}-${idx}-${crypto.randomBytes(2).toString('hex')}`;
      return {
        ...n,
        id: stableId,
        name,
        description: n?.description ? String(n.description).trim() : '',
        voteAdjustment: Number.isFinite(Number(n?.voteAdjustment))
          ? Math.round(Number(n.voteAdjustment))
          : 0,
        ...(n?.userId
          ? {
              userId: String(n.userId).trim(),
              userDisplayName: n.userDisplayName || name,
              userEmail: n.userEmail || null,
              avatarUrl: n.avatarUrl || n.image || null,
              image: n.image || n.avatarUrl || null,
            }
          : {}),
      };
    })
    .filter(Boolean);
}

async function fetchProfilesMapByIds(userIds: string[]) {
  const uniqueIds = Array.from(new Set(userIds.map((id) => String(id || '').trim()).filter(Boolean)));
  const map = new Map<
    string,
    {
      display_name?: string | null;
      username?: string | null;
      role?: string | null;
      avatar_url?: string | null;
      profile_url?: string | null;
      is_active?: boolean | null;
    }
  >();
  if (uniqueIds.length === 0) return map;
  const chunks = chunkArray(uniqueIds, 250);
  const results = await Promise.all(
    chunks.map((chunk) =>
      Promise.all([
        supabaseAdmin
          .from('profiles')
          .select('id, display_name, username, role, avatar_url, is_active')
          .in('id', chunk),
        supabaseAdmin
          .from('audit_logs')
          .select('resource_id, metadata, created_at, id')
          .eq('resource_type', 'profile_community')
          .in('resource_id', chunk)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true }),
      ])
    )
  );
  for (const [profRes, ovRes] of results) {
    const ovUsernames = new Map<string, string>();
    (ovRes.data || []).forEach((row: any) => {
      if (row?.resource_id && row?.metadata?.username) {
        ovUsernames.set(String(row.resource_id), String(row.metadata.username));
      }
    });
    (profRes.data || []).forEach((p: any) => {
      const uid = String(p.id);
      const uname = ovUsernames.get(uid) || p.username || buildFallbackUsername(p.display_name, uid);
      map.set(uid, {
        ...p,
        username: uname,
        profile_url: profilePathForRole(p.role || 'writer', uname),
      });
    });
  }
  return map;
}

function applyProfilesToNominees(
  nominees: any[],
  profileMap: Map<
    string,
    {
      display_name?: string | null;
      username?: string | null;
      role?: string | null;
      avatar_url?: string | null;
      profile_url?: string | null;
    }
  >
) {
  if (!Array.isArray(nominees)) return [];
  return nominees.map((n: any) => {
    if (!n || typeof n !== 'object' || !n.userId) return n;
    const p = profileMap.get(String(n.userId));
    if (!p) return n;
    const liveName = p.display_name?.trim() || n.name;
    const liveAvatar = p.avatar_url || n.avatarUrl || n.image || null;
    return {
      ...n,
      name: liveName,
      userDisplayName: liveName,
      username: p.username || n.username || null,
      profileUrl: p.profile_url || n.profileUrl || null,
      avatarUrl: liveAvatar,
      image: liveAvatar,
    };
  });
}

function sanitizeNomineePublic(n: any) {
  if (!n || typeof n !== 'object') return n;
  return {
    id: n.id,
    name: n.name,
    ...(n.title ? { title: n.title } : {}),
    description: n.description || '',
    ...(n.userId ? { userId: n.userId } : {}),
    ...(n.userDisplayName ? { userDisplayName: n.userDisplayName } : {}),
    ...(n.username ? { username: n.username } : {}),
    ...(n.profileUrl ? { profileUrl: n.profileUrl } : {}),
    avatarUrl: n.avatarUrl || n.image || null,
    image: n.image || n.avatarUrl || null,
  };
}

function sanitizeWinnerPublic(w: any) {
  if (!w || typeof w !== 'object') return w;
  return {
    id: w.id,
    name: w.name,
    userId: w.userId || null,
    userDisplayName: w.userDisplayName || null,
    ...(w.username ? { username: w.username } : {}),
    ...(w.profileUrl ? { profileUrl: w.profileUrl } : {}),
    avatarUrl: w.avatarUrl || null,
    votes: w.votes,
    percentage: w.percentage,
  };
}

// Per-user-per-round mutex to serialize concurrent double-click requests on fallback path
const voteMutexMap = new Map<string, Promise<any>>();
async function withVoteMutex<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = voteMutexMap.get(key) || Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((res) => {
    release = res;
  });
  const chained = prev.then(() => gate, () => gate);
  voteMutexMap.set(key, chained);
  try {
    await prev;
    return await fn();
  } finally {
    release();
    if (voteMutexMap.get(key) === chained) {
      voteMutexMap.delete(key);
    }
  }
}

function isMissingRelationOrRpcError(err: any): boolean {
  const code = String(err?.code || '');
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42883' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    msg.includes('could not find the table') ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

/**
 * Fetches active votes from dedicated public.event_votes (if migrated)
 * or falls back seamlessly to audit_logs(resource_type='vote').
 */
async function fetchVoteRecords(roundId?: string): Promise<any[]> {
  const evRes = await fetchAllRows((from, to) => {
    let q = supabaseAdmin
      .from('event_votes')
      .select('id, round_id, user_id, option_id, is_vote_change, previous_option_id, voted_at, changed_at, created_at')
      .order('id', { ascending: true });
    if (roundId) {
      q = q.eq('round_id', roundId);
    }
    return q.range(from, to);
  });

  if (!evRes.error) {
    return (evRes.data || []).map((v: any) => ({
      id: v.id,
      user_id: v.user_id,
      resource_id: v.round_id,
      created_at: v.changed_at || v.voted_at || v.created_at,
      metadata: {
        optionId: v.option_id,
        roundId: v.round_id,
        isVoteChange: v.is_vote_change,
        previousOptionId: v.previous_option_id,
      },
    }));
  }

  if (!isMissingRelationOrRpcError(evRes.error)) {
    throw new Error(evRes.error.message || 'Failed to fetch votes');
  }

  // Fallback to audit_logs when event_votes migration has not been applied yet
  const auditRes = await fetchAllRows((from, to) => {
    let q = supabaseAdmin
      .from('audit_logs')
      .select('id, resource_id, user_id, metadata, created_at')
      .eq('resource_type', 'vote')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true });
    if (roundId) {
      q = q.eq('resource_id', roundId);
    }
    return q.range(from, to);
  });
  return auditRes.data || [];
}

function deduplicateRoundVotes(roundVotes: any[]): any[] {
  const ordered = [...(roundVotes || [])].sort((a, b) => {
    const ta = new Date(a.created_at || 0).getTime();
    const tb = new Date(b.created_at || 0).getTime();
    if (ta !== tb) return ta - tb;
    return Number(a.id || 0) - Number(b.id || 0);
  });
  const byUser = new Map<string, any>();
  const anonymousVotes: any[] = [];
  for (const v of ordered) {
    if (v.user_id) {
      byUser.set(String(v.user_id), v);
    } else {
      anonymousVotes.push(v);
    }
  }
  return [...byUser.values(), ...anonymousVotes];
}

function hasDuplicateNomineeUsers(nominees: any[]): boolean {
  const seen = new Set<string>();
  for (const n of nominees) {
    if (n?.userId) {
      const uid = String(n.userId).trim();
      if (seen.has(uid)) return true;
      seen.add(uid);
    }
  }
  return false;
}

function tallyRoundVotes(roundMeta: any, roundVotes: any[]) {
  const nominees = Array.isArray(roundMeta?.nominees) ? roundMeta.nominees : [];
  const rawTally: Record<string, number> = {};
  const uniqueVoters = new Set<string>();
  const dedupedVotes = deduplicateRoundVotes(roundVotes);

  dedupedVotes.forEach((v) => {
    if (v.user_id) uniqueVoters.add(v.user_id);
    const optId = v.metadata?.optionId ? String(v.metadata.optionId).trim() : '';
    if (optId) {
      rawTally[optId] = (rawTally[optId] || 0) + 1;
    }
  });

  const tally: Record<string, number> = {};
  const realTally: Record<string, number> = {};

  // Compute real + admin-adjusted votes per nominee matching across id, name, title, or userId
  const nomineeScores = nominees.map((nom: any) => {
    const keys = Array.from(new Set(getNomineeKeys(nom)));
    const primaryId = keys[0] || '';
    let realVotes = 0;
    for (const k of keys) {
      realVotes += rawTally[k] || 0;
    }
    const adjustment =
      typeof nom === 'object' && Number.isFinite(Number(nom?.voteAdjustment))
        ? Math.round(Number(nom.voteAdjustment))
        : 0;
    const effectiveVotes = Math.max(0, realVotes + adjustment);

    if (primaryId) {
      tally[primaryId] = effectiveVotes;
      realTally[primaryId] = realVotes;
    }
    return { nom, primaryId, votes: effectiveVotes, realVotes, voteAdjustment: adjustment };
  });

  const totalEffectiveVotes: number = nomineeScores.reduce(
    (sum: number, s: any) => sum + s.votes,
    0
  );
  const maxVotes: number = nomineeScores.reduce((mx: number, s: any) => Math.max(mx, s.votes), 0);
  const winners =
    maxVotes > 0
      ? nomineeScores
          .filter((s: any) => s.votes === maxVotes)
          .map((s: any) => ({
            id: s.primaryId,
            name: typeof s.nom === 'string' ? s.nom : s.nom?.name || s.nom?.title || s.primaryId,
            userId: typeof s.nom === 'object' ? s.nom?.userId || null : null,
            userDisplayName: typeof s.nom === 'object' ? s.nom?.userDisplayName || null : null,
            avatarUrl: typeof s.nom === 'object' ? s.nom?.avatarUrl || s.nom?.image || null : null,
            votes: s.votes,
            realVotes: s.realVotes,
            voteAdjustment: s.voteAdjustment,
            percentage:
              totalEffectiveVotes > 0 ? Math.round((s.votes / totalEffectiveVotes) * 100) : 0,
          }))
      : [];

  return {
    tally,
    realTally,
    totalVotes: totalEffectiveVotes,
    realTotalVotes: dedupedVotes.length,
    uniqueVoters: uniqueVoters.size,
    maxVotes,
    winners,
  };
}

async function resolveAllEventsMap() {
  const [{ data: dbEvents }, { data: eventLogs }] = await Promise.all([
    supabaseAdmin.from('events').select('*').order('created_at', { ascending: false }),
    fetchAllRows((from, to) =>
      supabaseAdmin
        .from('audit_logs')
        .select('*')
        .eq('resource_type', 'event')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
    ),
  ]);

  const deletedIds = new Set<string>();
  const updatedMap = new Map<string, { meta: any; createdAt: string }>();

  (eventLogs || []).forEach((l) => {
    if (l.action === 'delete_event') {
      deletedIds.add(l.resource_id);
    } else if (!updatedMap.has(l.resource_id)) {
      updatedMap.set(l.resource_id, { meta: l.metadata || {}, createdAt: l.created_at });
    }
  });

  const combined: any[] = [];
  (dbEvents || []).forEach((item) => {
    if (deletedIds.has(item.id)) return;
    const upd = updatedMap.get(item.id);
    const merged = {
      ...item,
      ...(upd?.meta || {}),
      id: item.id,
      slug: upd?.meta?.slug || item.slug || item.id,
      title_ar: item.title_ar || upd?.meta?.title_ar,
    };
    const finishInfo = getEventFinishInfo(merged, upd?.createdAt);
    combined.push({
      ...merged,
      isFinished: finishInfo.finished,
      finishedAt: finishInfo.finishedAt,
    });
  });

  DEFAULT_CARNIVALS.forEach((def) => {
    if (deletedIds.has(def.id) || deletedIds.has(def.slug)) return;
    if (!combined.some((c) => c.id === def.id || c.slug === def.slug)) {
      const upd = updatedMap.get(def.id) || updatedMap.get(def.slug);
      const merged = {
        ...def,
        ...(upd?.meta || {}),
      };
      const finishInfo = getEventFinishInfo(merged, upd?.createdAt);
      combined.push({
        ...merged,
        isFinished: finishInfo.finished,
        finishedAt: finishInfo.finishedAt,
      });
    }
  });

  return combined;
}

// Helper to load event details with all related sub-entities from DB & audit_logs
async function getEventHydrated(idOrSlug: string) {
  // Query core event
  const { data: eventsList } = await supabaseAdmin
    .from('events')
    .select('*')
    .or(`id.eq.${idOrSlug},title_en.ilike.%${idOrSlug}%`)
    .limit(1);

  let event = eventsList?.[0];

  // If not in DB, fallback to seed carnivals
  if (!event) {
    const defaultItem = DEFAULT_CARNIVALS.find(
      (c) => c.id === idOrSlug || c.slug === idOrSlug
    );
    if (defaultItem) {
      event = { ...defaultItem };
    }
  }

  if (!event) return null;

  const eventId = event.id;

  // Retrieve all related records across PostgREST pages for this event
  const [{ data: logs }, allRoundVotes] = await Promise.all([
    fetchAllRows((from, to) =>
      supabaseAdmin
        .from('audit_logs')
        .select('*')
        .in('resource_type', [
          'event',
          'competition',
          'voting_round',
          'submission',
          'award',
          'announcement',
          'event_registration',
        ])
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
    ),
    fetchVoteRecords(),
  ]);

  const allLogs = logs || [];

  // Check if event has updated metadata stored in audit_logs
  const eventUpdateLog = allLogs.find(
    (l) =>
      l.resource_type === 'event' &&
      l.action !== 'delete_event' &&
      (l.resource_id === eventId || l.metadata?.slug === eventId || l.metadata?.id === eventId)
  );

  if (eventUpdateLog?.metadata) {
    event = {
      ...event,
      ...eventUpdateLog.metadata,
      id: event.id,
      title_ar: event.title_ar || eventUpdateLog.metadata.title_ar,
    };
  }

  const finishInfo = getEventFinishInfo(event, eventUpdateLog?.created_at);

  // Filter competitions
  const competitions = allLogs
    .filter((l) => l.resource_type === 'competition' && (l.metadata?.eventId === eventId || l.resource_id.startsWith(eventId)))
    .map((l) => ({ id: l.resource_id, ...l.metadata, createdAt: l.created_at }));

  const compNameById = new Map<string, string>();
  competitions.forEach((c: any) => {
    if (c.id) compNameById.set(c.id, c.name_ar || c.title_ar || '');
  });

  const rawVotingRoundLogs = allLogs.filter(
    (l) => l.resource_type === 'voting_round' && (l.metadata?.eventId === eventId || l.resource_id.startsWith(eventId))
  );
  const linkedUserIds: string[] = [];
  rawVotingRoundLogs.forEach((l) => {
    (l.metadata?.nominees || []).forEach((n: any) => {
      if (n?.userId) linkedUserIds.push(n.userId);
    });
  });
  const profileMap = await fetchProfilesMapByIds(linkedUserIds);

  // Filter voting rounds (strictly sanitized for public consumption)
  const votingRounds = rawVotingRoundLogs.map((l) => {
    const roundId = l.resource_id;
    const roundVotes = allRoundVotes.filter(
      (v) => v.resource_id === roundId || v.metadata?.roundId === roundId
    );
    const hydratedNominees = applyProfilesToNominees(l.metadata?.nominees || [], profileMap);
    const hydratedMeta = { ...l.metadata, nominees: hydratedNominees };

    const { tally, totalVotes, uniqueVoters, winners } = tallyRoundVotes(hydratedMeta, roundVotes);
    const publicNominees = hydratedNominees.map(sanitizeNomineePublic);
    const publicWinners = finishInfo.finished ? winners.map(sanitizeWinnerPublic) : [];
    const linkedCompName =
      (l.metadata?.competition_id && compNameById.get(l.metadata.competition_id)) ||
      l.metadata?.competition_name ||
      l.metadata?.title_ar;

    return {
      id: roundId,
      ...hydratedMeta,
      nominees: publicNominees,
      competitionName: linkedCompName,
      totalVotes,
      uniqueVoters,
      voteTally: tally,
      eventFinished: finishInfo.finished,
      eventFinishedAt: finishInfo.finishedAt,
      winners: publicWinners,
      createdAt: l.created_at,
    };
  });

  const votingWinners = finishInfo.finished
    ? votingRounds.flatMap((vr: any) =>
        (vr.winners || []).map((w: any) => ({
          ...w,
          roundId: vr.id,
          votingTitle: vr.title_ar,
          competitionName: vr.competitionName || vr.title_ar,
          carnivalName: event.title_ar,
          eventId,
          eventSlug: event.slug || eventId,
          wonAt: finishInfo.finishedAt,
        }))
      )
    : [];

  // Filter submissions (strip any private contact/admin fields)
  const submissions = allLogs
    .filter((l) => l.resource_type === 'submission' && l.metadata?.eventId === eventId)
    .map((l) => {
      const {
        userEmail: _uEmail,
        email: _email,
        phone: _phone,
        adminNotes: _adminNotes,
        voteAdjustment: _voteAdj,
        ...safeMeta
      } = l.metadata || {};
      return { id: l.resource_id, ...safeMeta, createdAt: l.created_at };
    });

  // Filter announcements
  const announcements = allLogs
    .filter((l) => l.resource_type === 'announcement' && (l.metadata?.eventId === eventId || l.resource_id === eventId))
    .map((l) => ({ id: l.id, ...l.metadata, createdAt: l.created_at }));

  // Filter awards
  const awards = allLogs
    .filter((l) => l.resource_type === 'award' && (l.metadata?.eventId === eventId || l.resource_id === eventId))
    .map((l) => ({ id: l.resource_id, ...l.metadata, createdAt: l.created_at }));

  // Filter registrations count
  const registrations = allLogs.filter(
    (l) => l.resource_type === 'event_registration' && l.resource_id === eventId
  );

  return {
    ...event,
    isFinished: finishInfo.finished,
    finishedAt: finishInfo.finishedAt,
    competitions,
    votingRounds,
    votingWinners,
    submissions,
    announcements,
    awards,
    registrationCount: registrations.length + 42, // Base lively community interest
  };
}

// ---------------------------------------------------------------------------
// 1. PUBLIC ENDPOINTS
// ---------------------------------------------------------------------------

// GET /api/events/users/:userId/voting-wins — Verified Voting Wins (ONLY after event time finishes)
eventsRouter.get('/users/:userId/voting-wins', async (req, res) => {
  try {
    const { userId } = req.params;

    const [{ data: profile }, allEvents, { data: metaLogs }, voteLogsData] = await Promise.all([
      supabaseAdmin
        .from('profiles')
        .select('id, display_name, role, avatar_url, bio, privacy_settings')
        .eq('id', userId)
        .maybeSingle(),
      resolveAllEventsMap(),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('audit_logs')
          .select('*')
          .in('resource_type', ['voting_round', 'competition'])
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to)
      ),
      fetchVoteRecords(),
    ]);

    let canExposeProfile = Boolean(profile);
    if (profile && (profile.role === 'reader' || profile.role === 'admin')) {
      const { data: overlayRow } = await supabaseAdmin
        .from('audit_logs')
        .select('metadata')
        .eq('resource_type', 'profile_community')
        .eq('resource_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const overlayMeta = overlayRow?.metadata || {};
      const explicitOptIn =
        overlayMeta.explicitReaderOptIn === true ||
        (overlayMeta.privacySettings && overlayMeta.privacySettings.isPublicProfile === true);
      canExposeProfile = explicitOptIn;
    }

    if (profile && !canExposeProfile) {
      return res.json({
        user: null,
        wins: [],
      });
    }

    const allLogs = metaLogs || [];
    const compNameMap = new Map<string, string>();
    allLogs
      .filter((l) => l.resource_type === 'competition')
      .forEach((l) => {
        compNameMap.set(l.resource_id, l.metadata?.name_ar || l.metadata?.title_ar || '');
      });

    const eventById = new Map<string, any>();
    allEvents.forEach((ev) => {
      if (ev.id) eventById.set(ev.id, ev);
      if (ev.slug) eventById.set(ev.slug, ev);
    });

    const roundLogs = allLogs.filter((l) => l.resource_type === 'voting_round');
    const voteLogs = voteLogsData || [];

    const wins: any[] = [];

    for (const rLog of roundLogs) {
      const roundMeta = rLog.metadata || {};
      const evId = roundMeta.eventId;
      const parentEvent = evId ? eventById.get(evId) : null;

      // ONLY reveal wins on profile AFTER the event/carnival time finishes
      if (!parentEvent || !parentEvent.isFinished) {
        continue;
      }

      const roundId = rLog.resource_id;
      const roundVotes = voteLogs.filter(
        (v) => v.resource_id === roundId || v.metadata?.roundId === roundId
      );

      const { totalVotes, winners } = tallyRoundVotes(roundMeta, roundVotes);
      const userWin = winners.find((w: any) => w.userId === userId);
      if (!userWin) continue;

      const linkedCompName =
        (roundMeta.competition_id && compNameMap.get(roundMeta.competition_id)) ||
        roundMeta.competition_name ||
        roundMeta.title_ar;

      wins.push({
        roundId,
        eventId: parentEvent.id,
        eventSlug: parentEvent.slug || parentEvent.id,
        carnivalName: parentEvent.title_ar || 'كرنفال حكاياتي',
        competitionName: linkedCompName || roundMeta.title_ar || 'مسابقة تصويت حكاياتي',
        votingTitle: roundMeta.title_ar || 'جولة تصويت',
        nomineeName: profile?.display_name?.trim() || userWin.name,
        votesCount: userWin.votes,
        totalVotes,
        percentage: userWin.percentage,
        wonAt: parentEvent.finishedAt || parentEvent.end_date || rLog.created_at,
        eventEndDate: parentEvent.end_date || null,
      });
    }

    wins.sort((a, b) => new Date(b.wonAt).getTime() - new Date(a.wonAt).getTime());

    return res.json({
      user: profile
        ? {
            id: profile.id,
            displayName: profile.display_name,
            role: profile.role,
            avatarUrl: profile.avatar_url || null,
            bio: profile.bio || null,
          }
        : null,
      wins,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر استرجاع نتائج الفوز' });
  }
});

// GET /api/events/voting-spotlight — Top 5 ranked nominees for Home showcase
eventsRouter.get('/voting-spotlight', async (_req, res) => {
  try {
    const [allEvents, { data: roundLogsData }, voteLogsData] = await Promise.all([
      resolveAllEventsMap(),
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('audit_logs')
          .select('*')
          .eq('resource_type', 'voting_round')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to)
      ),
      fetchVoteRecords(),
    ]);

    const roundLogs = roundLogsData || [];
    const voteLogs = voteLogsData || [];

    if (roundLogs.length === 0) {
      return res.json({ round: null, topWriters: [] });
    }

    const eventById = new Map<string, any>();
    allEvents.forEach((ev) => {
      if (ev.id) eventById.set(ev.id, ev);
      if (ev.slug) eventById.set(ev.slug, ev);
    });

    // Build scored candidate list of rounds, preferring open & visible rounds
    const candidates = roundLogs
      .map((rLog) => {
        const meta = rLog.metadata || {};
        const parentEvent = meta.eventId ? eventById.get(meta.eventId) : null;
        if (meta.eventId && !parentEvent) return null; // skip rounds whose event was deleted
        const roundId = rLog.resource_id;
        const rVotes = voteLogs.filter(
          (v) => v.resource_id === roundId || v.metadata?.roundId === roundId
        );
        const isOpen = (meta.status || 'open') === 'open' && !parentEvent?.isFinished;
        const isHidden = meta.visibility === 'hidden_until_close' && isOpen;
        const hasLinkedUsers = Array.isArray(meta.nominees) && meta.nominees.some((n: any) => n?.userId);
        return {
          rLog,
          meta,
          parentEvent,
          roundId,
          rVotes,
          isOpen,
          isHidden,
          hasLinkedUsers,
        };
      })
      .filter((c): c is NonNullable<typeof c> => Boolean(c) && Array.isArray(c!.meta?.nominees) && c!.meta.nominees.length > 0);

    // Filter out rounds currently hiding results while open if a visible round exists
    const visibleCandidates = candidates.filter((c) => !c.isHidden);
    const pool = visibleCandidates.length > 0 ? visibleCandidates : candidates;
    if (pool.length === 0) {
      return res.json({ round: null, topWriters: [] });
    }

    // Prioritize open rounds, then linked-user rounds, then most votes, then newest
    pool.sort((a, b) => {
      if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
      if (a.hasLinkedUsers !== b.hasLinkedUsers) return a.hasLinkedUsers ? -1 : 1;
      if (b.rVotes.length !== a.rVotes.length) return b.rVotes.length - a.rVotes.length;
      return new Date(b.rLog.created_at).getTime() - new Date(a.rLog.created_at).getTime();
    });

    const chosen = pool[0];
    const linkedIds = (chosen.meta.nominees || []).map((n: any) => n?.userId).filter(Boolean);
    const profileMap = await fetchProfilesMapByIds(linkedIds);
    const hydratedNominees = applyProfilesToNominees(chosen.meta.nominees || [], profileMap);
    const hydratedMeta = { ...chosen.meta, nominees: hydratedNominees };

    const { tally, totalVotes } = tallyRoundVotes(hydratedMeta, chosen.rVotes);

    const ranked = hydratedNominees
      .map((nom: any, idx: number) => {
        const nomId = String(nom?.id || nom?.name || nom?.title || '').trim();
        const keys = Array.from(new Set(getNomineeKeys(nom)));
        const votes =
          nomId && tally[nomId] !== undefined
            ? tally[nomId]
            : keys.reduce((acc, k) => acc + (tally[k] || 0), 0);
        const percentage = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
        return {
          rank: 0,
          origIdx: idx,
          id: nomId || `nom-${idx}`,
          name: typeof nom === 'string' ? nom : nom.name || nom.title || 'مبدع حكاياتي',
          description: typeof nom === 'object' ? nom.description || '' : '',
          userId: typeof nom === 'object' ? nom.userId || null : null,
          avatarUrl: typeof nom === 'object' ? nom.avatarUrl || nom.image || null : null,
          votes,
          percentage,
        };
      })
      .sort((a: any, b: any) => {
        if (b.votes !== a.votes) return b.votes - a.votes;
        return a.origIdx - b.origIdx;
      })
      .slice(0, 5)
      .map((item: any, i: number) => ({
        ...item,
        rank: i + 1,
      }));

    return res.json({
      round: {
        id: chosen.roundId,
        title_ar: chosen.meta.title_ar || 'تصويت حكاياتي الجماهيري',
        title_en: chosen.meta.title_en || '',
        eventTitle: chosen.parentEvent?.title_ar || 'فعاليات حكاياتي',
        eventSlug: chosen.parentEvent?.slug || chosen.parentEvent?.id || chosen.meta.eventId || '',
        totalVotes,
        totalNominees: hydratedNominees.length,
        isOpen: chosen.isOpen,
        eventFinished: Boolean(chosen.parentEvent?.isFinished),
      },
      topWriters: ranked,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر تحميل متصدري التصويت' });
  }
});

// GET /api/events/awards/verify/:certId — Public Certificate Verification (must be before /:slug)
eventsRouter.get('/awards/verify/:certId', async (req, res) => {
  try {
    const { certId } = req.params;
    const { data: logs } = await supabaseAdmin
      .from('audit_logs')
      .select('*')
      .eq('resource_type', 'award')
      .eq('resource_id', certId)
      .limit(1);

    if (!logs || logs.length === 0) {
      return res.status(404).json({ error: 'شهادة الجائزة غير موجودة أو غير معتمدة رسمياً.' });
    }

    const awardRecord = logs[0];
    return res.json({
      verified: true,
      certificateId: certId,
      ...awardRecord.metadata,
      issuedAt: awardRecord.created_at,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/events/voting-rounds/:roundId — Direct lookup of a voting round
eventsRouter.get('/voting-rounds/:roundId', async (req, res) => {
  try {
    const { roundId } = req.params;

    // Retrieve the voting round from audit_logs
    const { data: logs, error: logErr } = await supabaseAdmin
      .from('audit_logs')
      .select('*')
      .eq('resource_type', 'voting_round')
      .eq('resource_id', roundId)
      .limit(1);

    let roundLog = logs?.[0];

    // Fallback: paginate across all voting_round logs with deterministic tie-breaker
    if (!roundLog) {
      const { data: metaLogs } = await fetchAllRows((from, to) =>
        supabaseAdmin
          .from('audit_logs')
          .select('*')
          .eq('resource_type', 'voting_round')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to)
      );

      roundLog = (metaLogs || []).find(
        (l) => l.resource_id === roundId || l.metadata?.roundId === roundId
      );
    }

    if (!roundLog) {
      return res.status(404).json({ error: 'جولة التصويت غير موجودة أو لم تبدأ بعد.' });
    }

    // Fetch all votes & live profile details for linked nominees
    const rawNominees = roundLog.metadata?.nominees || [];
    const linkedIds = rawNominees.map((n: any) => n?.userId).filter(Boolean);
    const [roundVotes, profileMap] = await Promise.all([
      fetchVoteRecords(roundId),
      fetchProfilesMapByIds(linkedIds),
    ]);

    const hydratedNominees = applyProfilesToNominees(rawNominees, profileMap);
    const hydratedMeta = { ...roundLog.metadata, nominees: hydratedNominees };

    const { tally, totalVotes, uniqueVoters, winners } = tallyRoundVotes(
      hydratedMeta,
      roundVotes
    );
    const publicNominees = hydratedNominees.map(sanitizeNomineePublic);
    const publicMeta = { ...hydratedMeta, nominees: publicNominees };
    const publicWinners = winners.map(sanitizeWinnerPublic);

    // Resolve parent event & competition name
    const allEvents = await resolveAllEventsMap();
    const evId = roundLog.metadata?.eventId;
    const parentEvent = evId
      ? allEvents.find((e) => e.id === evId || e.slug === evId)
      : null;

    let competitionName =
      roundLog.metadata?.competition_name || roundLog.metadata?.title_ar || '';
    if (roundLog.metadata?.competition_id) {
      const { data: compRows } = await supabaseAdmin
        .from('audit_logs')
        .select('metadata')
        .eq('resource_type', 'competition')
        .eq('resource_id', roundLog.metadata.competition_id)
        .limit(1);
      const compMeta = compRows?.[0]?.metadata;
      if (compMeta?.name_ar || compMeta?.title_ar) {
        competitionName = compMeta.name_ar || compMeta.title_ar;
      }
    }

    const eventFinished = !!parentEvent?.isFinished;

    const dedupedRoundVotes = deduplicateRoundVotes(roundVotes);

    // Check if the current requesting user has already voted
    let userHasVoted = false;
    let userVotedOption: string | null = null;
    const reqUserId = req.user?.id;
    if (reqUserId) {
      const userVote = dedupedRoundVotes.find((v) => v.user_id === reqUserId);
      if (userVote) {
        userHasVoted = true;
        userVotedOption = userVote.metadata?.optionId || null;
      }
    } else {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        try {
          const token = authHeader.replace('Bearer ', '');
          const { data: userData } = await supabaseAdmin.auth.getUser(token);
          if (userData?.user) {
            const userVote = dedupedRoundVotes.find((v) => v.user_id === userData.user.id);
            if (userVote) {
              userHasVoted = true;
              userVotedOption = userVote.metadata?.optionId || null;
            }
          }
        } catch {}
      }
    }

    const roundData = {
      id: roundLog.resource_id,
      ...publicMeta,
      metadata: publicMeta,
      eventTitle: parentEvent?.title_ar || null,
      eventSlug: parentEvent?.slug || parentEvent?.id || evId || null,
      eventFinished,
      eventFinishedAt: parentEvent?.finishedAt || null,
      competitionName,
      winners: eventFinished ? publicWinners : [],
      totalVotes,
      uniqueVoters,
      voteTally: tally,
      hasVoted: userHasVoted,
      userVotedOption,
      createdAt: roundLog.created_at,
    };

    return res.json(roundData);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/events — List all events, carnivals & festivals
eventsRouter.get('/', async (req, res) => {
  try {
    const { type, status, featured } = req.query;
    let combined = await resolveAllEventsMap();

    if (type) {
      combined = combined.filter((e) => (e.event_type || 'carnival') === type);
    }
    if (status) {
      combined = combined.filter((e) => (e.status || 'active') === status);
    }
    if (featured === 'true') {
      combined = combined.filter((e) => e.is_featured === true || e.status === 'active' || e.status === 'voting_open');
    }

    return res.json(combined);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// HOMEPAGE GRAND CARNIVAL HERO EVENT PERSISTENCE (Supabase DB + audit_logs fallback)
// ---------------------------------------------------------------------------
async function loadHeroEventRecords(): Promise<{
  usingDedicatedTable: boolean;
  records: HeroEventRecord[];
}> {
  const { data, error } = await fetchAllRows((from, to) =>
    supabaseAdmin
      .from('homepage_hero_events')
      .select('*')
      .order('updated_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to)
  );

  if (!error) {
    return {
      usingDedicatedTable: true,
      records: (data || []).map((row: any) => ({
        id: String(row.id),
        enabled: Boolean(row.enabled),
        publish_status: row.publish_status === 'published' ? 'published' : 'draft',
        title_ar: row.title_ar,
        title_en: row.title_en || null,
        announcement_badge: row.announcement_badge || null,
        description_ar: row.description_ar || null,
        theme_preset: row.theme_preset || 'carnival',
        poster_url: row.poster_url || null,
        mobile_poster_url: row.mobile_poster_url || null,
        start_at: row.start_at,
        end_at: row.end_at,
        cta_label: row.cta_label || 'اكتشف الفعالية',
        destination_url: row.destination_url || '/events',
        linked_event_id: row.linked_event_id || null,
        updated_at: row.updated_at || row.created_at,
        updated_by: row.updated_by || null,
      })),
    };
  }

  if (!isMissingRelationOrRpcError(error)) {
    throw new Error(error.message || 'تعذر قراءة إعلانات الواجهة الرئيسية');
  }

  // Persistent audit_logs fallback when migration 000011 has not yet executed
  const { data: logs, error: auditErr } = await fetchAllRows((from, to) =>
    supabaseAdmin
      .from('audit_logs')
      .select('id, action, resource_id, metadata, created_at')
      .eq('resource_type', 'homepage_hero_event')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)
  );

  if (auditErr) {
    throw new Error(auditErr.message || 'تعذر قراءة سجل إعلانات الواجهة الرئيسية');
  }

  const map = new Map<string, HeroEventRecord>();
  for (const log of logs || []) {
    const id = String(log.resource_id || '');
    if (!id) continue;
    if (log.action === 'delete_hero_event') {
      map.delete(id);
    } else if (log.metadata && typeof log.metadata === 'object') {
      map.set(id, {
        ...(log.metadata as HeroEventRecord),
        id,
      });
    }
  }

  const records = Array.from(map.values()).sort((a, b) => {
    const ta = Date.parse(b.updated_at || '') || 0;
    const tb = Date.parse(a.updated_at || '') || 0;
    return ta !== tb ? ta - tb : b.id.localeCompare(a.id);
  });

  return { usingDedicatedTable: false, records };
}

async function persistHeroEventRecord(
  record: HeroEventRecord,
  userId: string
): Promise<HeroEventRecord> {
  const { usingDedicatedTable, records } = await loadHeroEventRecords();
  const deactivateOthers = record.enabled && record.publish_status === 'published';

  if (usingDedicatedTable) {
    if (deactivateOthers) {
      await supabaseAdmin
        .from('homepage_hero_events')
        .update({ enabled: false, updated_at: new Date().toISOString() })
        .neq('id', record.id)
        .eq('enabled', true);
    }

    const { data, error } = await supabaseAdmin
      .from('homepage_hero_events')
      .upsert(
        {
          id: record.id,
          enabled: record.enabled,
          publish_status: record.publish_status,
          title_ar: record.title_ar,
          title_en: record.title_en || null,
          announcement_badge: record.announcement_badge || null,
          description_ar: record.description_ar || null,
          theme_preset: record.theme_preset,
          poster_url: record.poster_url || null,
          mobile_poster_url: record.mobile_poster_url || null,
          start_at: record.start_at,
          end_at: record.end_at,
          cta_label: record.cta_label,
          destination_url: record.destination_url,
          linked_event_id: record.linked_event_id || null,
          updated_by: userId,
          updated_at: record.updated_at,
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (error) {
      throw new Error(error.message || 'تعذر حفظ حدث الواجهة الرئيسية');
    }

    await logEventAction(userId, 'hero_event_saved', 'homepage_hero_audit', record.id, record);
    return (data as HeroEventRecord) || record;
  }

  // Fallback audit_logs persistence
  if (deactivateOthers) {
    const activeOthers = records.filter((r) => r.id !== record.id && r.enabled);
    for (const other of activeOthers) {
      await supabaseAdmin.from('audit_logs').insert({
        user_id: userId,
        action: 'save_hero_event',
        resource_type: 'homepage_hero_event',
        resource_id: other.id,
        metadata: { ...other, enabled: false, updated_at: new Date().toISOString(), updated_by: userId },
      });
    }
  }

  const fullRecord: HeroEventRecord = { ...record, updated_by: userId };
  const { error: insErr } = await supabaseAdmin.from('audit_logs').insert({
    user_id: userId,
    action: 'save_hero_event',
    resource_type: 'homepage_hero_event',
    resource_id: fullRecord.id,
    metadata: fullRecord,
  });

  if (insErr) {
    throw new Error(insErr.message || 'تعذر حفظ حدث الواجهة الرئيسية');
  }

  return fullRecord;
}

// ---------------------------------------------------------------------------
// HEKAYATY CARNIVAL: OFFICIAL TOP 10 WRITERS PUBLICATION ENGINE
// ---------------------------------------------------------------------------
interface Top10PublicationRecord {
  id: string;
  event_id: string;
  round_id: string;
  event_title: string;
  round_title: string;
  is_published: boolean;
  published_at: string | null;
  unpublished_at: string | null;
  published_by: string | null;
  total_votes: number;
  snapshot: Top10WriterEntry[];
  metadata: Record<string, any>;
  version: number;
  updated_at: string;
}

const OFFICIAL_TOP10_ID = 'official-top-10';

async function loadTop10Publication(): Promise<{
  usingDedicatedTable: boolean;
  record: Top10PublicationRecord | null;
}> {
  const { data, error } = await supabaseAdmin
    .from('carnival_top10_publications')
    .select('*')
    .eq('id', OFFICIAL_TOP10_ID)
    .maybeSingle();

  if (!error) {
    if (!data) return { usingDedicatedTable: true, record: null };
    return {
      usingDedicatedTable: true,
      record: {
        id: String(data.id),
        event_id: String(data.event_id),
        round_id: String(data.round_id),
        event_title: String(data.event_title || 'كرنفال حكاياتي الكبير'),
        round_title: String(data.round_title || 'أفضل 10 كتّاب في كرنفال حكاياتي'),
        is_published: Boolean(data.is_published),
        published_at: data.published_at || null,
        unpublished_at: data.unpublished_at || null,
        published_by: data.published_by || null,
        total_votes: Number(data.total_votes || 0),
        snapshot: Array.isArray(data.snapshot) ? data.snapshot : [],
        metadata: (data.metadata && typeof data.metadata === 'object' ? data.metadata : {}) as Record<string, any>,
        version: Number(data.version || 1),
        updated_at: data.updated_at || data.created_at,
      },
    };
  }

  if (!isMissingRelationOrRpcError(error)) {
    throw new Error(error.message || 'تعذر قراءة بيانات إعلان أفضل 10 كتّاب');
  }

  const { data: logs, error: auditErr } = await supabaseAdmin
    .from('audit_logs')
    .select('id, metadata, created_at')
    .eq('resource_type', 'carnival_top10_publication')
    .eq('resource_id', OFFICIAL_TOP10_ID)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1);

  if (auditErr) {
    throw new Error(auditErr.message || 'تعذر قراءة سجل نشر أفضل 10 كتّاب');
  }

  const latest = logs?.[0]?.metadata as Top10PublicationRecord | undefined;
  return { usingDedicatedTable: false, record: latest || null };
}

async function saveTop10Publication(
  nextRecord: Top10PublicationRecord,
  adminUserId: string,
  auditAction: string
): Promise<Top10PublicationRecord> {
  const { usingDedicatedTable } = await loadTop10Publication();

  if (usingDedicatedTable) {
    const { data, error } = await supabaseAdmin
      .from('carnival_top10_publications')
      .upsert(
        {
          id: OFFICIAL_TOP10_ID,
          event_id: nextRecord.event_id,
          round_id: nextRecord.round_id,
          event_title: nextRecord.event_title,
          round_title: nextRecord.round_title,
          is_published: nextRecord.is_published,
          published_at: nextRecord.published_at,
          unpublished_at: nextRecord.unpublished_at,
          published_by: adminUserId,
          total_votes: nextRecord.total_votes,
          snapshot: nextRecord.snapshot,
          metadata: nextRecord.metadata,
          version: nextRecord.version,
          updated_at: nextRecord.updated_at,
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (error) {
      throw new Error(error.message || 'تعذر حفظ حالة نشر أفضل 10 كتّاب');
    }

    await logEventAction(adminUserId, auditAction, 'carnival_top10_audit', OFFICIAL_TOP10_ID, {
      roundId: nextRecord.round_id,
      eventId: nextRecord.event_id,
      isPublished: nextRecord.is_published,
      version: nextRecord.version,
    });
    return (data as Top10PublicationRecord) || nextRecord;
  }

  const { error: insErr } = await supabaseAdmin.from('audit_logs').insert({
    user_id: adminUserId,
    action: auditAction,
    resource_type: 'carnival_top10_publication',
    resource_id: OFFICIAL_TOP10_ID,
    metadata: nextRecord,
  });

  if (insErr) {
    throw new Error(insErr.message || 'تعذر حفظ سجل نشر أفضل 10 كتّاب');
  }

  return nextRecord;
}

async function computeTop10Context(requestedRoundId?: string) {
  const [allEvents, { data: roundLogsData }, voteLogs] = await Promise.all([
    resolveAllEventsMap(),
    fetchAllRows((from, to) =>
      supabaseAdmin
        .from('audit_logs')
        .select('*')
        .eq('resource_type', 'voting_round')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
    ),
    fetchVoteRecords(),
  ]);

  const eventById = new Map<string, any>();
  allEvents.forEach((ev) => {
    if (ev.id) eventById.set(ev.id, ev);
    if (ev.slug) eventById.set(ev.slug, ev);
  });

  // Deduplicate round logs by resource_id (newest first)
  const seenRoundIds = new Set<string>();
  const roundLogs: any[] = [];
  for (const rLog of roundLogsData || []) {
    const rId = String(rLog.resource_id || '');
    if (!rId || seenRoundIds.has(rId)) continue;
    seenRoundIds.add(rId);
    roundLogs.push(rLog);
  }

  const candidateRounds = roundLogs
    .map((rLog) => {
      const meta = rLog.metadata || {};
      const parentEvent = meta.eventId ? eventById.get(meta.eventId) : null;
      const nominees = Array.isArray(meta.nominees) ? meta.nominees : [];
      const hasLinkedUsers = nominees.some((n: any) => Boolean(n?.userId));
      const titleLower = String(meta.title_ar || meta.title_en || '').toLowerCase();
      const isWriterRound =
        hasLinkedUsers ||
        titleLower.includes('writer') ||
        titleLower.includes('كاتب') ||
        titleLower.includes('كتاب');
      const roundId = String(rLog.resource_id);
      const rVotes = (voteLogs || []).filter(
        (v) => v.resource_id === roundId || v.metadata?.roundId === roundId
      );
      return {
        rLog,
        meta,
        parentEvent,
        roundId,
        rVotes,
        hasLinkedUsers,
        isWriterRound,
        finalized: isVotingFinalized(meta, parentEvent),
      };
    })
    .filter((c) => Array.isArray(c.meta?.nominees) && c.meta.nominees.length > 0);

  candidateRounds.sort((a, b) => {
    if (a.isWriterRound !== b.isWriterRound) return a.isWriterRound ? -1 : 1;
    if (a.hasLinkedUsers !== b.hasLinkedUsers) return a.hasLinkedUsers ? -1 : 1;
    return b.rVotes.length - a.rVotes.length;
  });

  const chosen =
    (requestedRoundId
      ? candidateRounds.find((c) => c.roundId === requestedRoundId)
      : candidateRounds[0]) || candidateRounds[0];

  if (!chosen) {
    return {
      candidateRounds: [] as any[],
      selected: null,
      entries: [] as Top10WriterEntry[],
      totalVotes: 0,
      totalEligibleWithVotes: 0,
      excludedCount: 0,
      tieGroupsCount: 0,
      isFinalized: false,
    };
  }

  const linkedIds = (chosen.meta.nominees || []).map((n: any) => n?.userId).filter(Boolean);
  const profileMap = await fetchProfilesMapByIds(linkedIds);
  const hydratedNominees = applyProfilesToNominees(chosen.meta.nominees || [], profileMap);
  const { tally, totalVotes } = tallyRoundVotes(
    { ...chosen.meta, nominees: hydratedNominees },
    chosen.rVotes
  );

  const ranked = computeTop10Leaderboard({
    nominees: hydratedNominees,
    tally,
    profileMap,
  });

  return {
    candidateRounds: candidateRounds.map((c) => ({
      roundId: c.roundId,
      title: String(c.meta.title_ar || c.meta.title_en || c.roundId).trim(),
      eventId: c.parentEvent?.id || c.meta.eventId || '',
      eventTitle: c.parentEvent?.title_ar || 'كرنفال حكاياتي',
      roundStatus: c.meta.status || 'open',
      eventFinished: Boolean(c.parentEvent?.isFinished),
      isFinalized: c.finalized,
      nomineesCount: (c.meta.nominees || []).length,
      isWriterRound: c.isWriterRound,
    })),
    selected: {
      roundId: chosen.roundId,
      roundTitle: String(chosen.meta.title_ar || chosen.meta.title_en || 'أفضل 10 كتّاب').trim(),
      eventId: chosen.parentEvent?.id || chosen.meta.eventId || 'hekayaty-carnival-2026',
      eventSlug: chosen.parentEvent?.slug || chosen.parentEvent?.id || chosen.meta.eventId || 'hekayaty-carnival-2026',
      eventTitle: chosen.parentEvent?.title_ar || 'كرنفال حكاياتي الكبير',
      roundStatus: chosen.meta.status || 'open',
      eventFinished: Boolean(chosen.parentEvent?.isFinished),
      isFinalized: chosen.finalized,
    },
    entries: ranked.entries,
    totalVotes,
    totalEligibleWithVotes: ranked.totalEligibleWithVotes,
    excludedCount: ranked.excludedCount,
    tieGroupsCount: ranked.tieGroupsCount,
    isFinalized: chosen.finalized,
  };
}

// GET /api/events/carnival/top-10 — Strictly returns published Top 10 snapshot only
eventsRouter.get('/carnival/top-10', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const { record } = await loadTop10Publication();
    if (!record || !record.is_published || !Array.isArray(record.snapshot) || record.snapshot.length === 0) {
      return res.json({
        published: false,
        publishedAt: null,
        eventId: null,
        eventTitle: null,
        roundId: null,
        roundTitle: null,
        totalVotes: 0,
        version: 0,
        entries: [],
      });
    }

    // Reconcile profile liveness/avatar cleanly without altering official published ranks or vote totals
    const uids = record.snapshot.map((e) => e.userId).filter((id): id is string => Boolean(id));
    const liveProfiles = await fetchProfilesMapByIds(uids);

    const safeEntries = record.snapshot.map((entry) => {
      if (!entry.userId) {
        return {
          ...entry,
          profileAvailable: false,
          profileUrl: null,
        };
      }
      const liveProf = liveProfiles.get(entry.userId);
      const isLiveAndPublic = Boolean(liveProf && liveProf.is_active !== false && liveProf.role === 'writer');
      return {
        rank: entry.rank,
        position: entry.position,
        isTied: Boolean(entry.isTied),
        nomineeId: entry.nomineeId,
        userId: isLiveAndPublic ? entry.userId : null,
        displayName: (isLiveAndPublic && liveProf?.display_name?.trim()) || entry.displayName,
        username: isLiveAndPublic ? liveProf?.username || entry.username : null,
        avatarUrl: isLiveAndPublic ? liveProf?.avatar_url ?? entry.avatarUrl ?? null : null,
        profileUrl: isLiveAndPublic ? liveProf?.profile_url || entry.profileUrl || null : null,
        profileAvailable: isLiveAndPublic,
        votes: entry.votes,
        percentage: entry.percentage,
      };
    });

    return res.json({
      published: true,
      publishedAt: record.published_at,
      eventId: record.event_id,
      eventTitle: record.event_title,
      roundId: record.round_id,
      roundTitle: record.round_title,
      totalVotes: record.total_votes,
      version: record.version,
      entries: safeEntries,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر تحميل قائمة أفضل 10 كتّاب' });
  }
});

// GET /api/events/hero-active — Authoritative homepage Hero event state (no-store)
eventsRouter.get('/hero-active', async (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const { records } = await loadHeroEventRecords();
    const result = selectAuthoritativeHeroEvent(records, Date.now());
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر تحميل حدث الواجهة الرئيسية' });
  }
});

// GET /api/events/:slug — Detailed hydrated view of an event or carnival
eventsRouter.get('/:slug', async (req, res) => {
  try {
    const hydrated = await getEventHydrated(req.params.slug);
    if (!hydrated) {
      return res.status(404).json({ error: 'Event or Carnival not found' });
    }
    return res.json(hydrated);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/events/:slug/register — Register user for event
eventsRouter.post('/:slug/register', requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const eventSlug = req.params.slug;

    // Check if user already registered
    const { data: existing } = await supabaseAdmin
      .from('audit_logs')
      .select('id')
      .eq('user_id', userId)
      .eq('action', 'event_registered')
      .eq('resource_id', eventSlug)
      .limit(1);

    if (existing && existing.length > 0) {
      return res.status(400).json({ error: 'أنت مسجل بالفعل في هذا الكرنفال/الحدث.' });
    }

    await logEventAction(userId, 'event_registered', 'event_registration', eventSlug, {
      userEmail: req.user.email,
      registeredAt: new Date().toISOString(),
    });

    return res.json({ success: true, message: 'تم تأكيد تسجيلك في الفعالية بنجاح!' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/events/:slug/competitions/:compId/submit — Submit creative work
eventsRouter.post('/:slug/competitions/:compId/submit', requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const { compId, slug } = req.params;
    const { title, synopsis, mediaUrl, contentReferenceId, creatorName, portfolioUrl } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'عنوان المشاركة مطلوب.' });
    }

    // Check duplicate submission for this user in this competition
    const { data: prevSub } = await supabaseAdmin
      .from('audit_logs')
      .select('id')
      .eq('user_id', userId)
      .eq('action', 'competition_submission')
      .eq('resource_id', compId)
      .limit(1);

    if (prevSub && prevSub.length > 0) {
      return res.status(400).json({ error: 'لديك مشاركة مسجلة بالفعل في هذه المسابقة.' });
    }

    const submissionId = `sub-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

    await logEventAction(userId, 'competition_submission', 'submission', compId, {
      submissionId,
      eventId: slug,
      title,
      synopsis,
      mediaUrl,
      contentReferenceId,
      creatorName: creatorName || req.user.display_name || req.user.email,
      portfolioUrl,
      status: 'pending_review',
      submittedAt: new Date().toISOString(),
    });

    return res.json({
      success: true,
      submissionId,
      message: 'تم إرسال عملك إلى لجنة التحكيم والتدقيق الفني بنجاح!',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Vote Handler — Secure Anti-Fraud Voting with Smart Vote-Change Support
async function castVoteHandler(req: any, res: any) {
  try {
    const userId = req.user.id;
    const { roundId } = req.params;
    const { optionId } = req.body;

    if (!optionId) {
      return res.status(400).json({ error: 'يرجى اختيار مرشح للتصويت له.' });
    }

    // Prevent voting if the round is closed or the event time has finished
    const { data: roundRows } = await supabaseAdmin
      .from('audit_logs')
      .select('metadata')
      .eq('resource_type', 'voting_round')
      .eq('resource_id', roundId)
      .order('created_at', { ascending: false })
      .limit(1);

    const roundMeta = roundRows?.[0]?.metadata;
    if (roundMeta?.status === 'closed') {
      return res.status(403).json({ error: 'تم إغلاق التصويت في هذه الجولة.' });
    }
    if (roundMeta?.eventId) {
      const allEvents = await resolveAllEventsMap();
      const parentEvent = allEvents.find(
        (e) => e.id === roundMeta.eventId || e.slug === roundMeta.eventId
      );
      if (parentEvent?.isFinished) {
        return res.status(403).json({ error: 'انتهى وقت الفعالية، ولا يمكن التصويت بعد انتهائها.' });
      }
    }

    // Serialize concurrent vote requests for the same (roundId, userId)
    return await withVoteMutex(`${roundId}:${userId}`, async () => {
      // 1. Primary path: atomic PostgreSQL RPC on public.event_votes (UNIQUE(round_id, user_id))
      const { data: rpcResult, error: rpcErr } = await supabaseAdmin.rpc('cast_event_vote', {
        p_round_id: roundId,
        p_user_id: userId,
        p_option_id: optionId,
        p_ip_hint: req.ip || 'secure-client',
      });

      if (!rpcErr && rpcResult) {
        if (rpcResult.status === 'same_option') {
          return res.status(409).json({
            alreadyVoted: true,
            sameOption: true,
            currentVote: rpcResult.current_option_id,
            message: 'أنت بالفعل صوّتَّ لهذا المرشح في هذه الجولة. اختارك لم يتغير 🗳️',
          });
        }

        if (rpcResult.status === 'changed') {
          void logEventAction(userId, 'cast_vote_audit', 'vote_event', roundId, {
            optionId,
            roundId,
            previousOptionId: rpcResult.previous_option_id,
            isVoteChange: true,
            changedAt: new Date().toISOString(),
          });
          return res.json({
            success: true,
            isVoteChange: true,
            previousVote: rpcResult.previous_option_id,
            newVote: optionId,
            message: 'تم تعديل صوتك بنجاح! اختيارك الجديد قد سُجِّل رسمياً.',
          });
        }

        void logEventAction(userId, 'cast_vote_audit', 'vote_event', roundId, {
          optionId,
          roundId,
          isVoteChange: false,
          votedAt: new Date().toISOString(),
        });
        return res.json({
          success: true,
          isVoteChange: false,
          newVote: optionId,
          message: 'تم تسجيل وتوثيق صوتك بنجاح في صندوق الاقتراع الرسمي! 🎉',
        });
      }

      if (rpcErr && !isMissingRelationOrRpcError(rpcErr)) {
        throw new Error(rpcErr.message || 'تعذر تسجيل الصوت');
      }

      // 2. Transition fallback (before SQL migration 000009 creates event_votes):
      //    Never delete historical audit rows; check latest vote under mutex and insert new vote change record.
      const { data: existingVotes, error: voteErr } = await supabaseAdmin
        .from('audit_logs')
        .select('id, metadata, created_at')
        .eq('user_id', userId)
        .eq('resource_type', 'vote')
        .eq('resource_id', roundId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(1);

      if (voteErr) {
        console.error('Vote lookup error:', voteErr);
      }

      const previousVote = existingVotes && existingVotes.length > 0 ? existingVotes[0] : null;

      if (previousVote) {
        const previousOptionId = previousVote.metadata?.optionId;
        if (previousOptionId === optionId) {
          return res.status(409).json({
            alreadyVoted: true,
            sameOption: true,
            currentVote: previousOptionId,
            message: 'أنت بالفعل صوّتَّ لهذا المرشح في هذه الجولة. اختارك لم يتغير 🗳️',
          });
        }

        await logEventAction(userId, 'cast_vote', 'vote', roundId, {
          optionId,
          roundId,
          previousOptionId,
          isVoteChange: true,
          ipHint: req.ip || 'secure-client',
          votedAt: new Date().toISOString(),
          changedAt: new Date().toISOString(),
        });

        return res.json({
          success: true,
          isVoteChange: true,
          previousVote: previousOptionId,
          newVote: optionId,
          message: 'تم تعديل صوتك بنجاح! اختيارك الجديد قد سُجِّل رسمياً.',
        });
      }

      await logEventAction(userId, 'cast_vote', 'vote', roundId, {
        optionId,
        roundId,
        isVoteChange: false,
        ipHint: req.ip || 'secure-client',
        votedAt: new Date().toISOString(),
      });

      return res.json({
        success: true,
        isVoteChange: false,
        newVote: optionId,
        message: 'تم تسجيل وتوثيق صوتك بنجاح في صندوق الاقتراع الرسمي! 🎉',
      });
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

// POST /api/events/voting-rounds/:roundId/vote
eventsRouter.post('/voting-rounds/:roundId/vote', requireAuth, castVoteHandler);

// POST /api/events/:slug/voting/:roundId/vote
eventsRouter.post('/:slug/voting/:roundId/vote', requireAuth, castVoteHandler);

// ---------------------------------------------------------------------------
// 2. ADMIN EVENT & CARNIVAL MANAGEMENT STUDIO
// ---------------------------------------------------------------------------
adminEventsRouter.use(requireAuth);
adminEventsRouter.use(requireRole('admin'));

// GET /api/admin/events/activities — Get all voting rounds, competitions, and awards
adminEventsRouter.get('/activities', async (req: any, res) => {
  try {
    const [{ data: logs, error }, voteLogs] = await Promise.all([
      fetchAllRows((from, to) =>
        supabaseAdmin
          .from('audit_logs')
          .select('*')
          .in('resource_type', ['voting_round', 'competition', 'award'])
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to)
      ),
      fetchVoteRecords(),
    ]);

    if (error) throw error;

    const allLogs = logs || [];

    const votesByRound = new Map<string, any[]>();
    (voteLogs || []).forEach((v) => {
      const rId = v.resource_id || v.metadata?.roundId;
      if (rId) {
        if (!votesByRound.has(rId)) votesByRound.set(rId, []);
        votesByRound.get(rId)!.push(v);
      }
    });

    const rawRoundLogs = allLogs.filter((l) => l.resource_type === 'voting_round');
    const allLinkedIds: string[] = [];
    rawRoundLogs.forEach((l) => {
      (l.metadata?.nominees || []).forEach((n: any) => {
        if (n?.userId) allLinkedIds.push(n.userId);
      });
    });
    const adminProfileMap = await fetchProfilesMapByIds(allLinkedIds);

    const votingRounds = rawRoundLogs.map((l) => {
      const roundId = l.resource_id;
      const hydratedNominees = applyProfilesToNominees(
        l.metadata?.nominees || [],
        adminProfileMap
      );
      const rVotes = votesByRound.get(roundId) || [];
      const { tally, realTally, totalVotes, realTotalVotes } = tallyRoundVotes(
        { ...l.metadata, nominees: hydratedNominees },
        rVotes
      );
      return {
        id: roundId,
        roundId,
        ...l.metadata,
        nominees: hydratedNominees,
        voteTally: tally,
        realVoteTally: realTally,
        totalVotes,
        realTotalVotes,
        createdAt: l.created_at,
      };
    });

    const competitions = allLogs
      .filter((l) => l.resource_type === 'competition')
      .map((l) => ({
        id: l.resource_id,
        compId: l.resource_id,
        ...l.metadata,
        createdAt: l.created_at,
      }));

    const awards = allLogs
      .filter((l) => l.resource_type === 'award')
      .map((l) => ({
        id: l.resource_id,
        certId: l.resource_id,
        ...l.metadata,
        createdAt: l.created_at,
      }));

    return res.json({ votingRounds, competitions, awards });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// ADMIN HOMEPAGE HERO EVENT STUDIO (CRUD + Activation + Server Phase)
// ---------------------------------------------------------------------------
adminEventsRouter.get('/hero', async (_req, res) => {
  try {
    const nowMs = Date.now();
    const { records } = await loadHeroEventRecords();
    const active = selectAuthoritativeHeroEvent(records, nowMs);
    const items = records.map((r) => ({
      ...r,
      serverPhase: computeHeroEventPhase(r, nowMs),
    }));
    return res.json({
      serverNow: new Date(nowMs).toISOString(),
      activeId: active.event?.id || null,
      activePhase: active.phase,
      items,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر تحميل إعدادات حدث الواجهة' });
  }
});

adminEventsRouter.post('/hero', async (req: any, res) => {
  try {
    const parsed = validateAndNormalizeHeroInput(req.body);
    if (!parsed.valid || !parsed.normalized) {
      return res.status(400).json({ error: parsed.error || 'بيانات غير صالحة' });
    }
    const saved = await persistHeroEventRecord(
      { ...parsed.normalized, updated_by: req.user.id },
      req.user.id
    );
    return res.status(201).json({
      success: true,
      item: { ...saved, serverPhase: computeHeroEventPhase(saved, Date.now()) },
      message:
        saved.publish_status === 'published' && saved.enabled
          ? 'تم نشر الحدث وتفعيله في الواجهة الرئيسية بنجاح!'
          : 'تم حفظ إعلان الواجهة الرئيسية كمسودة بنجاح.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر حفظ إعلان الواجهة' });
  }
});

adminEventsRouter.put('/hero/:id', async (req: any, res) => {
  try {
    const parsed = validateAndNormalizeHeroInput(req.body, req.params.id);
    if (!parsed.valid || !parsed.normalized) {
      return res.status(400).json({ error: parsed.error || 'بيانات غير صالحة' });
    }
    const saved = await persistHeroEventRecord(
      { ...parsed.normalized, updated_by: req.user.id },
      req.user.id
    );
    return res.json({
      success: true,
      item: { ...saved, serverPhase: computeHeroEventPhase(saved, Date.now()) },
      message: 'تم تحديث إعدادات حدث الواجهة الرئيسية بنجاح.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر تحديث إعلان الواجهة' });
  }
});

adminEventsRouter.patch('/hero/:id/activate', async (req: any, res) => {
  try {
    const { records } = await loadHeroEventRecords();
    const target = records.find((r) => r.id === req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'الإعلان المطلوب غير موجود.' });
    }

    const enableFlag = req.body?.enabled !== undefined ? Boolean(req.body.enabled) : true;
    const publishFlag =
      req.body?.publish_status === 'draft' || req.body?.publish_status === 'published'
        ? req.body.publish_status
        : enableFlag
        ? 'published'
        : target.publish_status;

    const updated = await persistHeroEventRecord(
      {
        ...target,
        enabled: enableFlag,
        publish_status: publishFlag,
        updated_at: new Date().toISOString(),
        updated_by: req.user.id,
      },
      req.user.id
    );

    return res.json({
      success: true,
      item: { ...updated, serverPhase: computeHeroEventPhase(updated, Date.now()) },
      message: enableFlag ? 'تم تفعيل الإعلان في الواجهة الرئيسية.' : 'تم إيقاف عرض الإعلان في الواجهة.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر تغيير حالة الإعلان' });
  }
});

adminEventsRouter.delete('/hero/:id', async (req: any, res) => {
  try {
    const heroId = String(req.params.id || '').trim();
    if (!heroId) {
      return res.status(400).json({ error: 'معرّف الإعلان مطلوب.' });
    }

    const { usingDedicatedTable } = await loadHeroEventRecords();
    if (usingDedicatedTable) {
      const { error } = await supabaseAdmin.from('homepage_hero_events').delete().eq('id', heroId);
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      await logEventAction(req.user.id, 'delete_hero_event', 'homepage_hero_audit', heroId, {
        deletedAt: new Date().toISOString(),
      });
    } else {
      const { error } = await supabaseAdmin.from('audit_logs').insert({
        user_id: req.user.id,
        action: 'delete_hero_event',
        resource_type: 'homepage_hero_event',
        resource_id: heroId,
        metadata: { deletedAt: new Date().toISOString() },
      });
      if (error) {
        return res.status(500).json({ error: error.message });
      }
    }

    return res.json({ success: true, message: 'تم حذف إعلان الواجهة الرئيسية بنجاح.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر حذف إعلان الواجهة' });
  }
});

// ---------------------------------------------------------------------------
// ADMIN CARNIVAL TOP 10 WRITERS PUBLICATION STUDIO
// ---------------------------------------------------------------------------
adminEventsRouter.get('/top-10', async (req, res) => {
  try {
    const requestedRoundId = req.query.roundId ? String(req.query.roundId).trim() : undefined;
    const [ctx, { record }] = await Promise.all([
      computeTop10Context(requestedRoundId),
      loadTop10Publication(),
    ]);

    return res.json({
      ...ctx,
      publication: record
        ? {
            isPublished: record.is_published,
            publishedAt: record.published_at,
            unpublishedAt: record.unpublished_at,
            roundId: record.round_id,
            eventId: record.event_id,
            version: record.version,
            publishedCount: Array.isArray(record.snapshot) ? record.snapshot.length : 0,
            updatedAt: record.updated_at,
          }
        : {
            isPublished: false,
            publishedAt: null,
            unpublishedAt: null,
            roundId: null,
            eventId: null,
            version: 0,
            publishedCount: 0,
            updatedAt: null,
          },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر تحميل معاينة أفضل 10 كتّاب' });
  }
});

adminEventsRouter.post('/top-10/publish', async (req: any, res) => {
  try {
    const requestedRoundId = req.body?.roundId ? String(req.body.roundId).trim() : undefined;
    const [ctx, { record: existing }] = await Promise.all([
      computeTop10Context(requestedRoundId),
      loadTop10Publication(),
    ]);

    if (!ctx.selected) {
      return res.status(404).json({ error: 'لا توجد جولة تصويت متاحة لحساب قائمة أفضل 10 كتّاب.' });
    }

    // Enforce voting finalization before official Top 10 publication
    if (!ctx.isFinalized) {
      return res.status(400).json({
        error:
          'لا يمكن نشر قائمة أفضل 10 كتّاب قبل انتهاء التصويت واعتماده نهائياً. أغلق جولة التصويت أو انتظر انتهاء مدة الكرنفال أولاً.',
        code: 'VOTING_NOT_FINALIZED',
      });
    }

    if (ctx.entries.length === 0) {
      return res.status(400).json({
        error: 'لا يوجد مرشحون مؤهلون بأصوات موثقة لنشرهم في قائمة أفضل 10 كتّاب.',
      });
    }

    const nowIso = new Date().toISOString();
    const nextVersion = existing ? Number(existing.version || 0) + 1 : 1;

    const saved = await saveTop10Publication(
      {
        id: OFFICIAL_TOP10_ID,
        event_id: ctx.selected.eventId,
        round_id: ctx.selected.roundId,
        event_title: ctx.selected.eventTitle,
        round_title: ctx.selected.roundTitle,
        is_published: true,
        published_at: nowIso,
        unpublished_at: null,
        published_by: req.user.id,
        total_votes: ctx.totalVotes,
        snapshot: ctx.entries,
        metadata: {
          excludedCount: ctx.excludedCount,
          tieGroupsCount: ctx.tieGroupsCount,
          totalEligibleWithVotes: ctx.totalEligibleWithVotes,
        },
        version: nextVersion,
        updated_at: nowIso,
      },
      req.user.id,
      existing?.is_published ? 'republish_top_10' : 'publish_top_10'
    );

    return res.json({
      success: true,
      message: existing?.is_published
        ? 'تم تحديث وإعادة نشر قائمة أفضل 10 كتّاب الرسمية بنجاح.'
        : 'تم نشر قائمة أفضل 10 كتّاب رسمياً للجمهور على الصفحة الرئيسية وصفحة التتويج!',
      publication: {
        isPublished: saved.is_published,
        publishedAt: saved.published_at,
        unpublishedAt: saved.unpublished_at,
        roundId: saved.round_id,
        eventId: saved.event_id,
        version: saved.version,
        publishedCount: saved.snapshot.length,
        updatedAt: saved.updated_at,
      },
      entries: saved.snapshot,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر نشر قائمة أفضل 10 كتّاب' });
  }
});

adminEventsRouter.post('/top-10/unpublish', async (req: any, res) => {
  try {
    const { record: existing } = await loadTop10Publication();
    if (!existing) {
      return res.json({
        success: true,
        message: 'لا توجد نتائج منشورة لإلغاء نشرها.',
        publication: { isPublished: false, publishedAt: null, unpublishedAt: null },
      });
    }

    const nowIso = new Date().toISOString();
    const saved = await saveTop10Publication(
      {
        ...existing,
        is_published: false,
        unpublished_at: nowIso,
        updated_at: nowIso,
      },
      req.user.id,
      'unpublish_top_10'
    );

    return res.json({
      success: true,
      message: 'تم إلغاء نشر قائمة أفضل 10 كتّاب وإخفاؤها فوراً من الواجهة العامة.',
      publication: {
        isPublished: saved.is_published,
        publishedAt: saved.published_at,
        unpublishedAt: saved.unpublished_at,
        roundId: saved.round_id,
        eventId: saved.event_id,
        version: saved.version,
        publishedCount: saved.snapshot.length,
        updatedAt: saved.updated_at,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'تعذر إلغاء نشر القائمة' });
  }
});

// POST /api/admin/events — Create official event or carnival
adminEventsRouter.post('/', async (req: any, res) => {
  try {
    const userId = req.user.id;
    const {
      title_ar,
      title_en,
      slug,
      description_ar,
      image_url,
      mobile_image_url,
      location,
      is_online,
      event_type,
      status,
      theme,
      theme_color,
      start_date,
      end_date,
      registration_open,
      is_featured,
      banner_priority,
      show_announcement_bar,
      countdown_enabled,
      custom_cta_label,
      custom_cta_url,
      sections_config,
    } = req.body;

    if (!title_ar || !slug) {
      return res.status(400).json({ error: 'العنوان والمعرف اللطيف (Slug) مطلوبان.' });
    }

    const eventId = slug.trim().toLowerCase().replace(/\s+/g, '-');

    // Insert or upsert into events table
    const { data: createdEvent, error: insertError } = await supabaseAdmin
      .from('events')
      .upsert({
        id: eventId,
        title_ar,
        title_en: title_en || eventId,
        description_ar,
        image_url,
        location: location || 'منصة حكاياتي الرقمية',
        is_online: is_online !== false,
      })
      .select('*')
      .single();

    if (insertError) {
      console.error('Error inserting event:', insertError);
    }

    // Persist full rich metadata in audit_logs
    const metadata = {
      id: eventId,
      slug: eventId,
      title_ar,
      title_en: title_en || eventId,
      description_ar,
      image_url,
      mobile_image_url: mobile_image_url || image_url,
      location: location || 'منصة حكاياتي الرقمية',
      is_online: is_online !== false,
      event_type: event_type || 'carnival',
      status: status || 'active',
      theme: theme || '',
      theme_color: theme_color || '#C5A15B',
      start_date,
      end_date,
      registration_open: registration_open !== false,
      is_featured: is_featured === true || is_featured === 'true',
      banner_priority: Number(banner_priority || 1),
      show_announcement_bar: show_announcement_bar === true || show_announcement_bar === 'true',
      countdown_enabled: countdown_enabled !== false,
      custom_cta_label: custom_cta_label || 'استكشف الفعالية',
      custom_cta_url: custom_cta_url || `/events/${eventId}`,
      sections_config: sections_config || {
        hero: true,
        overview: true,
        competitions: true,
        voting: true,
        announcements: true,
        winners: true,
        gallery: true,
      },
    };

    await logEventAction(userId, 'create_event', 'event', eventId, metadata);

    return res.json({
      success: true,
      event: { ...createdEvent, ...metadata },
      message: 'تم تأسيس ونشر الكرنفال/الحدث بنجاح في المنظومة.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/events/:id — Edit & Update existing event or carnival
adminEventsRouter.put('/:id', async (req: any, res) => {
  try {
    const userId = req.user.id;
    const eventId = req.params.id;
    const {
      title_ar,
      title_en,
      slug,
      description_ar,
      image_url,
      mobile_image_url,
      location,
      is_online,
      event_type,
      status,
      theme,
      theme_color,
      start_date,
      end_date,
      registration_open,
      is_featured,
      banner_priority,
      show_announcement_bar,
      countdown_enabled,
      custom_cta_label,
      custom_cta_url,
      sections_config,
    } = req.body;

    if (!title_ar) {
      return res.status(400).json({ error: 'العنوان بالعربية مطلوب.' });
    }

    // Update in database if present
    await supabaseAdmin
      .from('events')
      .update({
        title_ar,
        title_en: title_en || eventId,
        description_ar,
        image_url,
        location: location || 'منصة حكاياتي الرقمية',
        is_online: is_online !== false,
      })
      .eq('id', eventId);

    const isCompletedStatus = status === 'completed' || status === 'archived';

    // Save updated full metadata in audit_logs
    const updatedMetadata = {
      id: eventId,
      slug: slug || eventId,
      title_ar,
      title_en: title_en || eventId,
      description_ar,
      image_url,
      mobile_image_url: mobile_image_url || image_url,
      location: location || 'منصة حكاياتي الرقمية',
      is_online: is_online !== false,
      event_type: event_type || 'carnival',
      status: status || 'active',
      theme: theme || '',
      theme_color: theme_color || '#C5A15B',
      start_date,
      end_date,
      updatedAt: new Date().toISOString(),
      ...(isCompletedStatus ? { completedAt: new Date().toISOString() } : {}),
      registration_open: registration_open !== false,
      is_featured: is_featured === true || is_featured === 'true',
      banner_priority: Number(banner_priority || 1),
      show_announcement_bar: show_announcement_bar === true || show_announcement_bar === 'true',
      countdown_enabled: countdown_enabled !== false,
      custom_cta_label: custom_cta_label || 'استكشف الفعالية',
      custom_cta_url: custom_cta_url || `/events/${eventId}`,
      sections_config: sections_config || {
        hero: true,
        overview: true,
        competitions: true,
        voting: true,
        announcements: true,
        winners: true,
        gallery: true,
      },
    };

    await logEventAction(userId, 'update_event', 'event', eventId, updatedMetadata);

    return res.json({
      success: true,
      event: updatedMetadata,
      message: 'تم تحديث بيانات الكرنفال بنجاح.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/events/:id — Delete event or carnival
adminEventsRouter.delete('/:id', async (req: any, res) => {
  try {
    const userId = req.user.id;
    const eventId = req.params.id;

    // Delete from events table by UUID or slug
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId);
    if (isUuid) {
      await supabaseAdmin.from('events').delete().eq('id', eventId);
    } else {
      await supabaseAdmin.from('events').delete().eq('slug', eventId);
    }

    // Record soft-delete tombstone in audit_logs
    await logEventAction(userId, 'delete_event', 'event', eventId, {
      deletedAt: new Date().toISOString(),
      deletedBy: userId,
    });

    return res.json({
      success: true,
      message: 'تم حذف الفعالية/الكرنفال نهائياً بنجاح.',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/events/:id/competitions — Create Competition
adminEventsRouter.post('/:id/competitions', async (req: any, res) => {
  try {
    const userId = req.user.id;
    const eventId = req.params.id;
    const {
      name_ar,
      name_en,
      category,
      rules,
      prizes,
      max_submissions,
      submission_deadline,
      evaluation_period,
    } = req.body;

    if (!name_ar) {
      return res.status(400).json({ error: 'اسم المسابقة بالعربية مطلوب.' });
    }

    const compId = `comp-${Date.now()}`;

    await logEventAction(userId, 'create_competition', 'competition', compId, {
      eventId,
      name_ar,
      name_en,
      category: category || 'novel',
      rules,
      prizes,
      max_submissions: max_submissions || 100,
      submission_deadline,
      evaluation_period,
      status: 'active',
    });

    return res.json({ success: true, compId, message: 'تم إطلاق المسابقة بنجاح.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/events/:id/voting-rounds — Create Voting Round
adminEventsRouter.post('/:id/voting-rounds', async (req: any, res) => {
  try {
    const userId = req.user.id;
    const eventId = req.params.id;
    const {
      title_ar,
      title_en,
      competition_id,
      competition_name,
      voting_type,
      nominees, // array of { id?, name, description?, userId?, userEmail?, userDisplayName?, avatarUrl?, image? }
      start_date,
      end_date,
      visibility, // 'live' | 'hidden_until_close' | 'percentage_only'
      max_votes_per_user,
    } = req.body;

    const normalizedNominees = normalizeNominees(nominees);
    if (!title_ar || normalizedNominees.length === 0) {
      return res.status(400).json({ error: 'عنوان جولة التصويت وقائمة المرشحين مطلوبان.' });
    }
    if (hasDuplicateNomineeUsers(normalizedNominees)) {
      return res.status(400).json({ error: 'لا يمكن تكرار نفس الحساب لأكثر من مرشح في نفس الجولة.' });
    }

    const roundId = `vote-${Date.now()}`;

    await logEventAction(userId, 'create_voting_round', 'voting_round', roundId, {
      eventId,
      title_ar,
      title_en,
      competition_id: competition_id || null,
      competition_name: competition_name || null,
      voting_type: voting_type || 'single_choice',
      nominees: normalizedNominees,
      start_date,
      end_date,
      visibility: visibility || 'live',
      max_votes_per_user: max_votes_per_user || 1,
      status: 'open',
    });

    return res.json({ success: true, roundId, message: 'تم فتح جولة التصويت وتجهيز صناديق الاقتراع.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/events/:id/awards — Issue Award Certificate & Publish Winner
adminEventsRouter.post('/:id/awards', async (req: any, res) => {
  try {
    const userId = req.user.id;
    const eventId = req.params.id;
    const { winner_name, award_title, rank, category, work_title, notes } = req.body;

    if (!winner_name || !award_title) {
      return res.status(400).json({ error: 'اسم الفائز ومسمى الجائزة مطلوبان.' });
    }

    const certId = `HKY-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    await logEventAction(userId, 'issue_award_certificate', 'award', certId, {
      eventId,
      certId,
      winner_name,
      award_title,
      rank: rank || 'المركز الأول (First Place)',
      category: category || 'أدب الخيال والقصة المصورة',
      work_title,
      notes,
      issuedDate: new Date().toLocaleDateString('ar-EG'),
      officialSeal: 'ختم هيئة النشر والتحكيم المركزية — حكاياتي',
    });

    return res.json({
      success: true,
      certId,
      verificationUrl: `/awards/${certId}`,
      message: 'تم اعتماد الفائز وتوليد شهادة الجائزة الرقمية الرسمية بنجاح!',
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/events/:id/announcements — Publish Announcement
adminEventsRouter.post('/:id/announcements', async (req: any, res) => {
  try {
    const userId = req.user.id;
    const eventId = req.params.id;
    const { title_ar, content_ar, priority } = req.body;

    if (!title_ar || !content_ar) {
      return res.status(400).json({ error: 'عنوان الإعلان ومحتواه مطلوبان.' });
    }

    await logEventAction(userId, 'publish_announcement', 'announcement', eventId, {
      eventId,
      title_ar,
      content_ar,
      priority: priority || 'normal',
      publishedAt: new Date().toISOString(),
    });

    return res.json({ success: true, message: 'تم نشر الإعلان الرسمي للمشاركين في الكرنفال.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/events/voting-rounds/:roundId — Edit Voting Round
adminEventsRouter.patch('/voting-rounds/:roundId', async (req: any, res) => {
  try {
    const { roundId } = req.params;
    const { title_ar, title_en, competition_id, competition_name, nominees, status, visibility, voting_type, max_votes_per_user, start_date, end_date } = req.body;

    // Fetch the existing voting round log row
    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('audit_logs')
      .select('id, metadata')
      .eq('resource_id', roundId)
      .eq('resource_type', 'voting_round')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (fetchErr || !existing) {
      return res.status(404).json({ error: 'جولة التصويت غير موجودة.' });
    }

    const normalizedNominees =
      nominees !== undefined ? normalizeNominees(nominees) : undefined;
    if (normalizedNominees && hasDuplicateNomineeUsers(normalizedNominees)) {
      return res.status(400).json({ error: 'لا يمكن تكرار نفس الحساب لأكثر من مرشح في نفس الجولة.' });
    }

    // Merge incoming fields over existing metadata
    const updatedMetadata = {
      ...existing.metadata,
      ...(title_ar !== undefined && { title_ar }),
      ...(title_en !== undefined && { title_en }),
      ...(competition_id !== undefined && { competition_id }),
      ...(competition_name !== undefined && { competition_name }),
      ...(normalizedNominees !== undefined && { nominees: normalizedNominees }),
      ...(status !== undefined && { status }),
      ...(visibility !== undefined && { visibility }),
      ...(voting_type !== undefined && { voting_type }),
      ...(max_votes_per_user !== undefined && { max_votes_per_user }),
      ...(start_date !== undefined && { start_date }),
      ...(end_date !== undefined && { end_date }),
      ...(status === 'closed' ? { closedAt: new Date().toISOString() } : {}),
      updatedAt: new Date().toISOString(),
    };

    const { error: updateErr } = await supabaseAdmin
      .from('audit_logs')
      .update({ metadata: updatedMetadata })
      .eq('id', existing.id);

    if (updateErr) throw updateErr;

    return res.json({ success: true, roundId, message: 'تم تعديل جولة التصويت بنجاح.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/events/competitions/:compId — Edit Competition
adminEventsRouter.patch('/competitions/:compId', async (req: any, res) => {
  try {
    const { compId } = req.params;
    const { name_ar, name_en, category, rules, prizes, max_submissions, submission_deadline, evaluation_period, status } = req.body;

    // Fetch the existing competition log row
    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('audit_logs')
      .select('id, metadata')
      .eq('resource_id', compId)
      .eq('resource_type', 'competition')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (fetchErr || !existing) {
      return res.status(404).json({ error: 'المسابقة غير موجودة.' });
    }

    const updatedMetadata = {
      ...existing.metadata,
      ...(name_ar !== undefined && { name_ar }),
      ...(name_en !== undefined && { name_en }),
      ...(category !== undefined && { category }),
      ...(rules !== undefined && { rules }),
      ...(prizes !== undefined && { prizes }),
      ...(max_submissions !== undefined && { max_submissions }),
      ...(submission_deadline !== undefined && { submission_deadline }),
      ...(evaluation_period !== undefined && { evaluation_period }),
      ...(status !== undefined && { status }),
      updatedAt: new Date().toISOString(),
    };

    const { error: updateErr } = await supabaseAdmin
      .from('audit_logs')
      .update({ metadata: updatedMetadata })
      .eq('id', existing.id);

    if (updateErr) throw updateErr;

    return res.json({ success: true, compId, message: 'تم تعديل المسابقة بنجاح.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/events/voting-rounds/:roundId — Delete Voting Round
adminEventsRouter.delete('/voting-rounds/:roundId', async (req: any, res) => {
  try {
    const { roundId } = req.params;
    await supabaseAdmin
      .from('audit_logs')
      .delete()
      .eq('resource_id', roundId)
      .eq('resource_type', 'voting_round');

    // Also optionally remove cast votes for this round
    await supabaseAdmin
      .from('audit_logs')
      .delete()
      .eq('resource_id', roundId)
      .eq('resource_type', 'vote');

    return res.json({ success: true, message: 'تم حذف جولة التصويت بنجاح.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/events/competitions/:compId — Delete Competition
adminEventsRouter.delete('/competitions/:compId', async (req: any, res) => {
  try {
    const { compId } = req.params;
    await supabaseAdmin
      .from('audit_logs')
      .delete()
      .eq('resource_id', compId)
      .eq('resource_type', 'competition');

    return res.json({ success: true, message: 'تم حذف المسابقة بنجاح.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default eventsRouter;
