import assert from 'node:assert/strict';
import test from 'node:test';
import type { Activity } from '../src/types';
import {
  findActivityConflicts,
  formatMinutes,
  getPrayerCity,
  parseActivityTimeRange,
  splitActivityAroundInterruption,
} from '../src/utils/itineraryScheduling';

function activity(overrides: Partial<Activity> & Pick<Activity, 'id' | 'title' | 'timeRange' | 'category'>): Activity {
  return {
    description: `Visit ${overrides.title}.`,
    costLabel: '¥5,000',
    costAmount: 5000,
    ...overrides,
  };
}

test('parses valid times and rejects malformed or overnight ranges', () => {
  assert.deepEqual(parseActivityTimeRange('15:00 - 19:50'), { start: 900, end: 1190 });
  assert.equal(parseActivityTimeRange('25:00 - 26:00'), null);
  assert.equal(parseActivityTimeRange('18:00 - 17:00'), null);
});

test('detects an overlap and identifies a sightseeing activity that can be split', () => {
  const sightseeing = activity({
    id: 'dotonbori',
    title: 'Dotonbori',
    timeRange: '15:00 - 19:50',
    category: 'Sightseeing',
  });
  const meal = activity({
    id: 'dinner',
    title: 'Dinner',
    timeRange: '16:40 - 17:01',
    category: 'Dining',
  });

  const [conflict] = findActivityConflicts([sightseeing, meal]);
  assert.equal(conflict.splitActivity?.id, 'dotonbori');
  assert.equal(conflict.interruptingActivity?.id, 'dinner');
});

test('splits a sightseeing stay around a meal without duplicating its cost or transport', () => {
  const sightseeing = activity({
    id: 'dotonbori',
    title: 'Dotonbori',
    timeRange: '15:00 - 19:50',
    category: 'Sightseeing',
    transportFare: 300,
    transportDistanceKm: 2,
  });
  const meal = activity({
    id: 'dinner',
    title: 'Dinner',
    timeRange: '16:40 - 17:01',
    category: 'Dining',
  });

  const result = splitActivityAroundInterruption(sightseeing, meal, 'dotonbori-after');
  assert.ok(result);
  assert.deepEqual(result.map(({ title, timeRange }) => ({ title, timeRange })), [
    { title: 'Dotonbori (before Dinner)', timeRange: '15:00 - 16:40' },
    { title: 'Dotonbori (after Dinner)', timeRange: '17:01 - 19:50' },
  ]);
  assert.equal(result[0].costAmount + result[1].costAmount, sightseeing.costAmount);
  assert.equal(result[0].transportFare, 300);
  assert.equal(result[1].transportFare, undefined);
  assert.equal(splitActivityAroundInterruption(meal, sightseeing, 'invalid'), null);
});

test('resolves prayer city from the selected destination or itinerary locations', () => {
  assert.equal(getPrayerCity('Osaka, Japan', []), 'Osaka');
  assert.equal(getPrayerCity('Japan', [activity({
    id: 'place',
    title: 'Dotonbori',
    timeRange: '15:00 - 16:00',
    category: 'Sightseeing',
    locationName: 'Chuo Ward, Osaka, Japan',
  })]), 'Osaka');
  assert.equal(getPrayerCity('Japan', []), null);
});

test('formats minutes as zero-padded local clock times', () => {
  assert.equal(formatMinutes(5), '00:05');
  assert.equal(formatMinutes(1021), '17:01');
});
