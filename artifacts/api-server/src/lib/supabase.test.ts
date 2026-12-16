import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chunkArray, fetchAllRows, fetchAllRowsOrThrow } from './supabase';

function makeDataset(count: number) {
  return Array.from({ length: count }, (_, idx) => ({ id: idx + 1, value: `row-${idx + 1}` }));
}

describe('HIGH-3 Pagination Reliability (fetchAllRows, fetchAllRowsOrThrow, chunkArray)', () => {
  for (const total of [0, 999, 1000, 1001, 2500]) {
    it(`fetches exact rows and terminates cleanly for boundary size ${total}`, async () => {
      const dataset = makeDataset(total);
      let calls = 0;

      const res = await fetchAllRows(async (from, to) => {
        calls += 1;
        return { data: dataset.slice(from, to + 1), error: null };
      }, 1000);

      assert.equal(res.error, null);
      assert.equal(res.data.length, total);
      assert.deepEqual(
        res.data.map((r) => r.id),
        dataset.map((r) => r.id)
      );

      // Verify exact page count (1000 must fetch an empty second page to confirm EOF; 999 stops after 1 call)
      const expectedCalls = total === 0 ? 1 : Math.floor(total / 1000) + 1;
      assert.equal(calls, expectedCalls);
    });
  }

  it('caps requested pageSize > 1000 to PostgREST max 1000 per page', async () => {
    const dataset = makeDataset(1005);
    const observedRanges: Array<[number, number]> = [];

    const res = await fetchAllRows(async (from, to) => {
      observedRanges.push([from, to]);
      return { data: dataset.slice(from, to + 1), error: null };
    }, 5000);

    assert.equal(res.error, null);
    assert.equal(res.data.length, 1005);
    assert.deepEqual(observedRanges, [
      [0, 999],
      [1000, 1999],
    ]);
  });

  it('never returns silent partial results when a mid-pagination error occurs', async () => {
    const dataset = makeDataset(1500);

    const res = await fetchAllRows(async (from, to) => {
      if (from >= 1000) {
        return { data: null, error: { message: 'Simulated page 2 failure' } };
      }
      return { data: dataset.slice(from, to + 1), error: null };
    }, 1000);

    assert.ok(res.error);
    assert.equal(res.error.message, 'Simulated page 2 failure');
    assert.equal(res.data.length, 0, 'Must return empty data on mid-page error instead of partial results');
  });

  it('fetchAllRowsOrThrow throws on error and resolves rows cleanly on success', async () => {
    const dataset = makeDataset(1205);
    const okRows = await fetchAllRowsOrThrow(async (from, to) => ({
      data: dataset.slice(from, to + 1),
      error: null,
    }));
    assert.equal(okRows.length, 1205);

    await assert.rejects(
      () =>
        fetchAllRowsOrThrow(async (from, to) => {
          if (from >= 1000) {
            return { data: null, error: { message: 'Boom' } };
          }
          return { data: dataset.slice(from, to + 1), error: null };
        }),
      /Boom/
    );
  });

  it('chunkArray splits large ID lists safely without dropping elements', () => {
    assert.deepEqual(chunkArray([], 250), []);

    const ids = Array.from({ length: 1251 }, (_, i) => `id-${i}`);
    const chunks = chunkArray(ids, 250);
    assert.equal(chunks.length, 6);
    assert.equal(chunks[0].length, 250);
    assert.equal(chunks[4].length, 250);
    assert.equal(chunks[5].length, 1);
    assert.deepEqual(chunks.flat(), ids);
  });
});
