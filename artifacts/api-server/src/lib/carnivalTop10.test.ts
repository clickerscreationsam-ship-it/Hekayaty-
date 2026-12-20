import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTop10Leaderboard,
  isVotingFinalized,
  type Top10ProfileMeta,
} from './carnivalTop10';

describe('Carnival Top 10 Writers Ranking & Finalization Rules', () => {
  it('enforces finalization check before publication', () => {
    assert.equal(isVotingFinalized({ status: 'open' }, { isFinished: false }), false);
    assert.equal(isVotingFinalized({ status: 'closed' }, { isFinished: false }), true);
    assert.equal(isVotingFinalized({ status: 'open' }, { isFinished: true }), true);
  });

  it('ranks top 10 strictly by votes, excludes 0-vote and deleted/deactivated accounts, handles ties & missing avatars', () => {
    const nominees = Array.from({ length: 14 }, (_, i) => ({
      id: `nom-${i + 1}`,
      name: `Writer ${i + 1}`,
      userId: `user-${i + 1}`,
    }));

    const tally: Record<string, number> = {
      'nom-1': 500,
      'nom-2': 320,
      'nom-3': 320, // Tie for #2!
      'nom-4': 250,
      'nom-5': 210, // Will be deactivated -> excluded!
      'nom-6': 205, // Deleted profile -> excluded!
      'nom-7': 190,
      'nom-8': 180,
      'nom-9': 150,
      'nom-10': 140,
      'nom-11': 120,
      'nom-12': 95,
      'nom-13': 60,
      'nom-14': 0, // Zero votes -> excluded!
    };

    const profileMap = new Map<string, Top10ProfileMeta>();
    for (let i = 1; i <= 14; i++) {
      if (i === 6) continue; // deleted account
      profileMap.set(`user-${i}`, {
        display_name: `Real Writer ${i}`,
        username: `writer-${i}`,
        role: 'writer',
        avatar_url: i === 4 ? null : `https://cdn.example.com/w${i}.jpg`, // missing avatar on #4
        profile_url: `/writer/writer-${i}`,
        is_active: i !== 5, // deactivated account #5
      });
    }

    const res = computeTop10Leaderboard({ nominees, tally, profileMap });

    assert.equal(res.entries.length, 10, 'Must emit Top 10 eligible entries');
    assert.equal(res.excludedCount, 3, 'Must exclude deactivated, deleted, and 0-vote entries');
    assert.equal(res.tieGroupsCount, 1);

    // Check tied ranking: 1, 2, 2, 4
    assert.equal(res.entries[0].rank, 1);
    assert.equal(res.entries[0].votes, 500);

    assert.equal(res.entries[1].rank, 2);
    assert.equal(res.entries[1].isTied, true);
    assert.equal(res.entries[1].userId, 'user-2');

    assert.equal(res.entries[2].rank, 2);
    assert.equal(res.entries[2].isTied, true);
    assert.equal(res.entries[2].userId, 'user-3');

    assert.equal(res.entries[3].rank, 4);
    assert.equal(res.entries[3].avatarUrl, null, 'Missing avatar must safely remain null');
    assert.equal(res.entries[3].profileUrl, '/writer/writer-4');

    // Verify user-5 and user-6 never appear
    assert.ok(!res.entries.some((e) => e.userId === 'user-5' || e.userId === 'user-6'));
    // Verify 10th position is nom-12 (since nom-5 & nom-6 were excluded)
    assert.equal(res.entries[9].userId, 'user-12');
    assert.equal(res.entries[9].rank, 10);
  });
});
