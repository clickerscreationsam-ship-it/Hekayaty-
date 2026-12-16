import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHeroEventPhase,
  sanitizeSafeHeroUrl,
  selectAuthoritativeHeroEvent,
  validateAndNormalizeHeroInput,
  type HeroEventRecord,
} from './heroEvent';

function makeRecord(overrides: Partial<HeroEventRecord> = {}): HeroEventRecord {
  const now = Date.parse('2026-12-20T12:00:00.000Z');
  return {
    id: 'hero-1',
    enabled: true,
    publish_status: 'published',
    title_ar: 'كرنفال حكاياتي الكبير 2027',
    title_en: 'COMING SOON',
    announcement_badge: 'قريباً',
    description_ar: 'ليلة توزيع الجوائز الكبرى',
    theme_preset: 'carnival',
    poster_url: 'https://example.com/poster.jpg',
    mobile_poster_url: null,
    start_at: new Date(now + 3600_000).toISOString(),
    end_at: new Date(now + 7200_000).toISOString(),
    cta_label: 'اكتشف الفعالية',
    destination_url: '/events/hekayaty-carnival-2026',
    linked_event_id: 'hekayaty-carnival-2026',
    updated_at: new Date(now).toISOString(),
    ...overrides,
  };
}

describe('Homepage Hero Event Validation, Security & Authoritative Scheduling', () => {
  it('rejects unsafe URLs (javascript:, data:, protocol-relative)', () => {
    assert.equal(sanitizeSafeHeroUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeSafeHeroUrl('data:text/html,<script>'), null);
    assert.equal(sanitizeSafeHeroUrl('//evil.example/x'), null);
    assert.equal(sanitizeSafeHeroUrl('/events/carnival'), '/events/carnival');
    assert.equal(sanitizeSafeHeroUrl('https://cdn.hekayaty.com/poster.jpg'), 'https://cdn.hekayaty.com/poster.jpg');
  });

  it('validates dates strictly so end_at must be after start_at', () => {
    const res = validateAndNormalizeHeroInput({
      title_ar: 'حدث تجريبي',
      start_at: '2026-12-25T18:00:00.000Z',
      end_at: '2026-12-25T17:00:00.000Z',
      enabled: true,
      publish_status: 'published',
    });
    assert.equal(res.valid, false);
    assert.match(String(res.error), /بعد موعد/);
  });

  it('handles draft, disabled, scheduled, live, and expired phases strictly from serverNow', () => {
    const baseNow = Date.parse('2026-12-20T12:00:00.000Z');
    const draft = makeRecord({ publish_status: 'draft' });
    const disabled = makeRecord({ enabled: false });
    const scheduled = makeRecord({
      start_at: '2026-12-20T13:00:00.000Z',
      end_at: '2026-12-20T16:00:00.000Z',
    });

    assert.equal(computeHeroEventPhase(draft, baseNow), 'draft');
    assert.equal(computeHeroEventPhase(disabled, baseNow), 'disabled');
    assert.equal(computeHeroEventPhase(scheduled, baseNow), 'scheduled');

    // Exact transition to live at start_at
    assert.equal(
      computeHeroEventPhase(scheduled, Date.parse('2026-12-20T13:00:00.000Z')),
      'live'
    );
    // Exact transition to expired at end_at
    assert.equal(
      computeHeroEventPhase(scheduled, Date.parse('2026-12-20T16:00:00.000Z')),
      'expired'
    );
  });

  it('selects strictly ONE active hero event without overlap and returns none when draft/disabled/expired', () => {
    const now = Date.parse('2026-12-20T12:00:00.000Z');

    // Draft and disabled must NEVER become active publicly
    const noneRes = selectAuthoritativeHeroEvent(
      [makeRecord({ publish_status: 'draft' }), makeRecord({ id: 'h2', enabled: false })],
      now
    );
    assert.equal(noneRes.active, false);
    assert.equal(noneRes.event, null);

    // If 2 published exist, newest updated_at wins (no overlap)
    const older = makeRecord({ id: 'older', title_ar: 'قديم', updated_at: '2026-12-20T10:00:00.000Z' });
    const newer = makeRecord({ id: 'newer', title_ar: 'الأحدث', updated_at: '2026-12-20T11:30:00.000Z' });
    const chosen = selectAuthoritativeHeroEvent([older, newer], now);
    assert.equal(chosen.active, true);
    assert.equal(chosen.phase, 'scheduled');
    assert.equal(chosen.event?.id, 'newer');
    assert.equal(chosen.msUntilStart, 3600_000);
  });
});
