import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FALLBACK_PLACES,
  generateFallbackPlan,
  requestWithLocalFallback,
} from '../src/utils/fallbackPlanner';
import { requestAiSuggestions } from '../src/utils/aiService';

const REGIONS = ['Tokyo', 'Kyoto', 'Osaka', 'Nara', 'Hokkaido', 'Okinawa', 'Hiroshima', 'Fukuoka', 'Sapporo'];
const KEYWORDS = ['Sightseeing', 'Shopping', 'Halal Food', 'Prayer', 'Nature', 'Culture'];
const futureStartDate = '2099-01-01';

function makePlan(region: string, keywords: string[], overrides: Record<string, unknown> = {}) {
  return generateFallbackPlan({
    regions: [region],
    keywords,
    budget: 100_000,
    availableFrom: '07:00',
    availableUntil: '21:00',
    days: 1,
    startDate: futureStartDate,
    maxActivitiesPerDay: 4,
    ...overrides,
  }, { now: new Date('2098-12-31T00:00:00.000Z'), random: () => 0 });
}

test('filters fallback suggestions by each destination and supported keyword', () => {
  for (const region of REGIONS) {
    for (const keyword of KEYWORDS) {
      const candidates = FALLBACK_PLACES.filter((place) =>
        place.region === region
        && place.keywords.some((tag) => tag.toLocaleLowerCase() === keyword.toLocaleLowerCase()),
      );
      const result = makePlan(region, [keyword]);
      assert.ok(result.activities.length <= 4, `${region} / ${keyword} exceeded the daily cap`);
      assert.ok(result.activities.every((activity) =>
        activity.locationName?.includes(`, ${region}, Japan`),
      ), `${region} / ${keyword} included another region`);
      assert.ok(result.activities.every((activity) => {
        const [start, end] = activity.timeRange.split(' - ').map((time) => {
          const [hour, minute] = time.split(':').map(Number);
          return hour * 60 + minute;
        });
        return start >= 7 * 60 && end <= 21 * 60 && new URL(activity.sourceUrl ?? '').protocol.startsWith('http');
      }), `${region} / ${keyword} returned an invalid time or source URL`);
      for (let index = 1; index < result.activities.length; index += 1) {
        const previousEnd = result.activities[index - 1].timeRange.split(' - ')[1];
        const nextStart = result.activities[index].timeRange.split(' - ')[0];
        const [previousHour, previousMinute] = previousEnd.split(':').map(Number);
        const [nextHour, nextMinute] = nextStart.split(':').map(Number);
        assert.ok(nextHour * 60 + nextMinute - (previousHour * 60 + previousMinute) >= 20);
      }
      assert.ok(
        result.activities.length > 0 === (candidates.length > 0),
        `${region} / ${keyword} returned an unexpected availability result`,
      );
    }
  }
});

test('keeps a zero- to very-low-budget day within budget', () => {
  const result = makePlan('Kyoto', ['Sightseeing'], { budget: 1 });
  assert.ok(result.activities.length > 0);
  assert.ok(result.activities.every((activity) => activity.costAmount <= 1));
  assert.ok(result.activities.reduce((total, activity) => total + activity.costAmount, 0) <= 1);
});

test('caps a consultant day at three activities', () => {
  const result = makePlan('Tokyo', ['Sightseeing'], { maxActivitiesPerDay: 3 });
  assert.ok(result.activities.length <= 3);
});

test('returns fewer activities with an explanation when the time window is too short', () => {
  const result = makePlan('Tokyo', ['Sightseeing'], {
    availableFrom: '10:00',
    availableUntil: '10:20',
  });
  assert.deepEqual(result.activities, []);
  assert.match(result.explanation, /Only 0 activities fit/);
});

test('does not repeat places across a multi-day trip', () => {
  const result = generateFallbackPlan({
    regions: ['Tokyo'],
    keywords: ['Sightseeing'],
    budget: 100_000,
    availableFrom: '07:00',
    availableUntil: '21:00',
    days: 3,
    startDate: futureStartDate,
    maxActivitiesPerDay: 4,
  }, { now: new Date('2098-12-31T00:00:00.000Z'), random: () => 0 });
  const ids = result.activities.map((activity) => activity.id);
  const placeIds = ids.map((id) => id.replace(/-\d+$/, ''));
  assert.equal(new Set(placeIds).size, placeIds.length);
  assert.ok(result.activities.every((activity) => (activity.dayNumber ?? 0) <= 3));
});

test('keeps each day within its own budget and destination', () => {
  const result = generateFallbackPlan({
    regions: ['Tokyo', 'Kyoto'],
    keywords: ['Sightseeing'],
    budget: 1,
    availableFrom: '07:00',
    availableUntil: '21:00',
    days: 2,
    startDate: futureStartDate,
    maxActivitiesPerDay: 4,
  }, { now: new Date('2098-12-31T00:00:00.000Z'), random: () => 0 });
  for (const dayNumber of [1, 2]) {
    const activities = result.activities.filter((activity) => activity.dayNumber === dayNumber);
    assert.ok(activities.reduce((total, activity) => total + activity.costAmount, 0) <= 1);
    const expectedRegion = dayNumber === 1 ? 'Tokyo' : 'Kyoto';
    assert.ok(activities.every((activity) => activity.locationName?.includes(`, ${expectedRegion}, Japan`)));
  }
});

test('skips times already passed in Japan on the current date', () => {
  const result = generateFallbackPlan({
    regions: ['Tokyo'],
    keywords: ['Sightseeing'],
    budget: 100_000,
    availableFrom: '09:00',
    availableUntil: '15:00',
    days: 1,
    startDate: '2026-03-01',
    maxActivitiesPerDay: 4,
  }, { now: new Date('2026-03-01T04:30:00.000Z'), random: () => 0 });
  assert.ok(result.activities.every((activity) => {
    const [hour, minute] = activity.timeRange.split(' - ')[0].split(':').map(Number);
    return hour * 60 + minute >= 13 * 60 + 30;
  }));
});

test('uses local templates only when the AI request rejects and preserves its reason', async () => {
  let aiAttempted = false;
  let fallbackCreated = false;
  const outcome = await requestWithLocalFallback(
    async () => {
      aiAttempted = true;
      throw new Error('Gemini quota limit reached.');
    },
    () => {
      fallbackCreated = true;
      return makePlan('Tokyo', ['Sightseeing']);
    },
  );
  assert.equal(aiAttempted, true);
  assert.equal(fallbackCreated, true);
  assert.equal(outcome.kind, 'fallback');
  if (outcome.kind === 'fallback') {
    assert.equal(outcome.reason, 'Gemini quota limit reached.');
    assert.ok(outcome.plan.activities.length > 0);
  }
});

test('switches to local templates when the Gemini endpoint fails', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    JSON.stringify({ error: 'Gemini quota limit reached.' }),
    { status: 503, headers: { 'Content-Type': 'application/json' } },
  );
  try {
    const outcome = await requestWithLocalFallback(
      () => requestAiSuggestions({
        message: 'Suggest sightseeing in Tokyo.',
        history: [],
        context: { location: 'Tokyo, Japan' },
      }),
      () => makePlan('Tokyo', ['Sightseeing']),
    );
    assert.equal(outcome.kind, 'fallback');
    if (outcome.kind === 'fallback') {
      assert.equal(outcome.reason, 'Gemini quota limit reached.');
      assert.ok(outcome.plan.activities.length > 0);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('does not create a sample plan when AI succeeds', async () => {
  let fallbackCreated = false;
  const response = { reply: 'Gemini plan', suggestions: [] };
  const outcome = await requestWithLocalFallback(
    async () => response,
    () => {
      fallbackCreated = true;
      return makePlan('Tokyo', ['Sightseeing']);
    },
  );
  assert.deepEqual(outcome, { kind: 'ai', result: response });
  assert.equal(fallbackCreated, false);
});
