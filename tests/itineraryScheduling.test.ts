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
import { isJapanTimeWindowExpired } from '../src/utils/itineraryDate';
import {
  countStopsSinceLastMeal,
  getPrayerNearNow,
  sortPlacesByDistance,
} from '../src/utils/itineraryRecommendations';
import {
  getWalkingOptimizationBlocker,
  optimizeDayForWalking,
} from '../src/utils/walkingItineraryOptimizer';

function activity(overrides: Partial<Activity> & Pick<Activity, 'id' | 'title' | 'timeRange' | 'category'>): Activity {
  return {
    description: `Visit ${overrides.title}.`,
    costLabel: '¥5,000',
    costAmount: 5000,
    ...overrides,
  };
}

test('detects an elapsed time window using the Japan-local date and time', () => {
  const justBeforeEnd = new Date('2026-12-30T17:59:00+09:00');
  const atEnd = new Date('2026-12-30T18:00:00+09:00');

  assert.equal(isJapanTimeWindowExpired('2026-12-30', '18:00', justBeforeEnd), false);
  assert.equal(isJapanTimeWindowExpired('2026-12-30', '18:00', atEnd), true);
  assert.equal(isJapanTimeWindowExpired('2026-12-31', '18:00', atEnd), false);
});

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

test('offers prayer-place suggestions only near a prayer time on the current itinerary date', () => {
  const prayers = [{ name: 'Dhuhr', time: '12:30' }];
  assert.deepEqual(getPrayerNearNow(prayers, new Date(2026, 3, 5, 12, 10), '2026-04-05', '2026-04-05'), prayers[0]);
  assert.equal(getPrayerNearNow(prayers, new Date(2026, 3, 5, 11, 55), '2026-04-05', '2026-04-05'), null);
  assert.equal(getPrayerNearNow(prayers, new Date(2026, 3, 5, 12, 20), '2026-04-06', '2026-04-05'), null);
});

test('counts completed non-meal stops since the most recent meal', () => {
  const activities = [
    activity({ id: 'lunch', title: 'Lunch', timeRange: '12:00 - 12:45', category: 'Dining' }),
    activity({ id: 'museum', title: 'Museum', timeRange: '13:00 - 14:00', category: 'Sightseeing' }),
    activity({ id: 'train', title: 'Train', timeRange: '14:00 - 14:20', category: 'Transit' }),
    activity({ id: 'prayer', title: 'Prayer', timeRange: '14:20 - 14:40', category: 'Prayer' }),
    activity({ id: 'park', title: 'Park', timeRange: '14:30 - 15:30', category: 'Sightseeing' }),
    activity({ id: 'dinner', title: 'Dinner', timeRange: '17:00 - 18:00', category: 'Halal Food' }),
  ];
  assert.equal(countStopsSinceLastMeal(activities, 16 * 60), 3);
  assert.equal(countStopsSinceLastMeal(activities, 18 * 60), 0);
});

test('sorts nearby places by distance and excludes places without coordinates', () => {
  const places = [
    { id: 'far', location: { latitude: 35.1, longitude: 139 } },
    { id: 'near', location: { latitude: 35.001, longitude: 139 } },
    { id: 'unknown' },
  ];
  assert.deepEqual(
    sortPlacesByDistance(places, 35, 139).map((place) => place.id),
    ['near', 'far'],
  );
});

test('reorders coordinate-backed flexible stops while keeping fixed-time prayer in place', () => {
  const activities = [
    activity({
      id: 'morning-prayer',
      title: 'Morning prayer',
      timeRange: '08:00 - 08:15',
      category: 'Prayer',
      latitude: 35,
      longitude: 139,
    }),
    activity({
      id: 'far-stop',
      title: 'Far stop',
      timeRange: '09:00 - 10:00',
      category: 'Sightseeing',
      latitude: 35,
      longitude: 139.03,
    }),
    activity({
      id: 'near-stop',
      title: 'Near stop',
      timeRange: '10:30 - 11:30',
      category: 'Sightseeing',
      latitude: 35,
      longitude: 139.001,
    }),
    activity({
      id: 'middle-stop',
      title: 'Middle stop',
      timeRange: '12:00 - 13:00',
      category: 'Dining',
      latitude: 35,
      longitude: 139.02,
    }),
    activity({
      id: 'shop-stop',
      title: 'Shopping stop',
      timeRange: '13:30 - 14:00',
      category: 'Shopping',
      latitude: 35,
      longitude: 139.002,
    }),
    activity({
      id: 'afternoon-prayer',
      title: 'Afternoon prayer',
      timeRange: '16:00 - 16:20',
      category: 'Prayer',
      fixedTime: true,
      latitude: 35,
      longitude: 139.021,
    }),
  ];

  const result = optimizeDayForWalking(activities);
  assert.ok(result);
  assert.ok(result.optimizedDistanceKm < result.originalDistanceKm);
  assert.equal(result.activities.find((item) => item.id === 'afternoon-prayer')?.timeRange, '16:00 - 16:20');
  assert.notDeepEqual(
    result.activities.filter((item) => ['far-stop', 'near-stop', 'middle-stop', 'shop-stop'].includes(item.id)).map((item) => item.id),
    ['far-stop', 'near-stop', 'middle-stop', 'shop-stop'],
  );
  assert.equal(result.activities.find((item) => item.id === 'shop-stop')?.latitude, 35);
  assert.ok(result.optimizedWalkingMinutes >= Math.ceil(result.optimizedDistanceKm * 1.3 / 5 * 60));
});

test('does not propose a walking order that cannot fit before a fixed-time stop', () => {
  const activities = [
    activity({
      id: 'first',
      title: 'First stop',
      timeRange: '09:00 - 11:00',
      category: 'Sightseeing',
      latitude: 35,
      longitude: 139,
    }),
    activity({
      id: 'second',
      title: 'Second stop',
      timeRange: '09:05 - 11:05',
      category: 'Sightseeing',
      latitude: 35,
      longitude: 139.01,
    }),
    activity({
      id: 'fixed',
      title: 'Reservation',
      timeRange: '09:10 - 09:30',
      category: 'Dining',
      fixedTime: true,
      latitude: 35,
      longitude: 139.02,
    }),
  ];

  assert.equal(optimizeDayForWalking(activities), null);
});

test('reports when flexible stops have no coordinates', () => {
  const activities = [
    activity({ id: 'one', title: 'First stop', timeRange: '09:00 - 10:00', category: 'Sightseeing' }),
    activity({ id: 'two', title: 'Second stop', timeRange: '10:30 - 11:30', category: 'Dining' }),
  ];

  assert.equal(getWalkingOptimizationBlocker(activities), 'need-coordinates');
});

test('reports when fewer than two flexible stops can be reordered', () => {
  const activities = [
    activity({
      id: 'one',
      title: 'Fixed stop',
      timeRange: '09:00 - 10:00',
      category: 'Sightseeing',
      latitude: 35.7148,
      longitude: 139.7967,
      fixedTime: true,
    }),
    activity({
      id: 'two',
      title: 'Prayer',
      timeRange: '10:30 - 11:00',
      category: 'Prayer',
      latitude: 35.7148,
      longitude: 139.7967,
    }),
  ];

  assert.equal(getWalkingOptimizationBlocker(activities), 'need-more-flexible-stops');
});
