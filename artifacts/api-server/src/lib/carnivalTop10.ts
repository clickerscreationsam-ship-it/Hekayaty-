export interface Top10ProfileMeta {
  display_name?: string | null;
  username?: string | null;
  role?: string | null;
  avatar_url?: string | null;
  profile_url?: string | null;
  is_active?: boolean | null;
}

export interface Top10WriterEntry {
  rank: number;
  position: number;
  isTied: boolean;
  nomineeId: string;
  userId: string | null;
  displayName: string;
  username: string | null;
  avatarUrl: string | null;
  profileUrl: string | null;
  profileAvailable: boolean;
  votes: number;
  percentage: number;
}

export interface Top10ComputeResult {
  entries: Top10WriterEntry[];
  totalEligibleWithVotes: number;
  excludedCount: number;
  tieGroupsCount: number;
}

export function isVotingFinalized(roundMeta: any, parentEvent: any): boolean {
  const roundStatus = String(roundMeta?.status || 'open').toLowerCase();
  if (roundStatus === 'closed' || roundStatus === 'completed' || roundStatus === 'archived') {
    return true;
  }
  return Boolean(parentEvent?.isFinished);
}

function getNomineeLookupKeys(nom: any): string[] {
  if (!nom) return [];
  if (typeof nom === 'string') return [nom.trim()].filter(Boolean);
  return [nom.id, nom.name, nom.title, nom.userId]
    .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
    .map((v) => String(v).trim());
}

/**
 * Computes the official Top 10 Writers leaderboard strictly from verified
 * server-side voting tallies, handling ties cleanly (standard competition ranking),
 * excluding 0-vote nominees and deleted/deactivated accounts, and stripping all
 * private or admin-internal metadata.
 */
export function computeTop10Leaderboard(params: {
  nominees: any[];
  tally: Record<string, number>;
  profileMap: Map<string, Top10ProfileMeta>;
}): Top10ComputeResult {
  const { nominees, tally, profileMap } = params;
  const eligible: Array<{
    origIdx: number;
    nomineeId: string;
    userId: string | null;
    displayName: string;
    username: string | null;
    avatarUrl: string | null;
    profileUrl: string | null;
    votes: number;
  }> = [];

  let excludedCount = 0;

  (Array.isArray(nominees) ? nominees : []).forEach((nom: any, idx: number) => {
    const keys = Array.from(new Set(getNomineeLookupKeys(nom)));
    const primaryId = keys[0] || `nom-${idx}`;
    const votes =
      primaryId && tally[primaryId] !== undefined
        ? Number(tally[primaryId]) || 0
        : keys.reduce((acc, k) => acc + (Number(tally[k]) || 0), 0);

    // Exclude zero-vote entries
    if (votes <= 0) {
      excludedCount += 1;
      return;
    }

    const userId = typeof nom === 'object' && nom?.userId ? String(nom.userId).trim() : null;
    const profile = userId ? profileMap.get(userId) : undefined;

    // Exclude deleted accounts, deactivated accounts, or non-writer publishing_house orgs
    if (userId) {
      if (!profile || profile.is_active === false || profile.role === 'publishing_house') {
        excludedCount += 1;
        return;
      }
    }

    const displayName =
      profile?.display_name?.trim() ||
      (typeof nom === 'string'
        ? nom.trim()
        : String(nom?.userDisplayName || nom?.name || nom?.title || 'كاتب في حكاياتي').trim());

    const avatarUrl =
      profile?.avatar_url ||
      (typeof nom === 'object' ? nom?.avatarUrl || nom?.image || null : null);

    // Only link publicly discoverable profiles (writers / admins opted-in / explicit public url)
    const canLinkPublicProfile = Boolean(
      userId && profile && (profile.role === 'writer' || profile.profile_url)
    );
    const profileUrl =
      canLinkPublicProfile && profile?.role === 'writer'
        ? profile.profile_url || `/profile/${encodeURIComponent(userId!)}`
        : null;

    eligible.push({
      origIdx: idx,
      nomineeId: primaryId,
      userId,
      displayName,
      username: profile?.username || null,
      avatarUrl: avatarUrl || null,
      profileUrl,
      votes,
    });
  });

  // Sort strictly descending by votes; deterministic original order on tie
  eligible.sort((a, b) => {
    if (b.votes !== a.votes) return b.votes - a.votes;
    return a.origIdx - b.origIdx;
  });

  const totalEligibleVotes = eligible.reduce((sum, item) => sum + item.votes, 0);
  const topTenSlice = eligible.slice(0, 10);

  // Count vote frequency across top 10 to tag ties accurately
  const voteCounts = new Map<number, number>();
  for (const item of topTenSlice) {
    voteCounts.set(item.votes, (voteCounts.get(item.votes) || 0) + 1);
  }
  const tieGroupsCount = Array.from(voteCounts.values()).filter((cnt) => cnt > 1).length;

  // Standard competition ranking (1, 2, 2, 4) for tied vote totals
  let currentRank = 0;
  let lastVotes: number | null = null;
  const entries: Top10WriterEntry[] = topTenSlice.map((item, idx) => {
    const position = idx + 1;
    if (lastVotes === null || item.votes < lastVotes) {
      currentRank = position;
      lastVotes = item.votes;
    }
    const isTied = (voteCounts.get(item.votes) || 0) > 1;
    return {
      rank: currentRank,
      position,
      isTied,
      nomineeId: item.nomineeId,
      userId: item.userId,
      displayName: item.displayName,
      username: item.username,
      avatarUrl: item.avatarUrl,
      profileUrl: item.profileUrl,
      profileAvailable: Boolean(item.profileUrl),
      votes: item.votes,
      percentage: totalEligibleVotes > 0 ? Number(((item.votes / totalEligibleVotes) * 100).toFixed(1)) : 0,
    };
  });

  return {
    entries,
    totalEligibleWithVotes: eligible.length,
    excludedCount,
    tieGroupsCount,
  };
}
