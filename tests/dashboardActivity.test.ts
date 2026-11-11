import assert from 'node:assert/strict';
import test from 'node:test';
import type { Activity } from '../src/types';
import { getDashboardActivity } from '../src/utils/dashboardActivity';

function activity(overrides: Partial<Activity> & Pick<Activity, 'id' | 'title' | 'timeRange'>): Activity {
  return {
    description: `Visit ${overrides.title}.`,
    category: 'Sightseeing',
    costLabel: 'Free',
    costAmount: 0,
    ...overrides,
  };
}

test('shows the in-progress itinerary stop as the current location', () => {
  const result = getDashboardActivity([
    activity({ id: 'morning', title: 'Castle', timeRange: '09:00 - 10:00' }),
    activity({ id: 'lunch', title: 'Namba', timeRange: '12:00 - 13:00' }),
  ], '2026-11-11', new Date('2026-11-11T03:30:00Z'));

  assert.equal(result?.activity.id, 'lunch');
  assert.equal(result?.status, 'Current stop');
});

test('shows the next remaining stop when none is currently in progress', () => {
  const result = getDashboardActivity([
    activity({ id: 'past', title: 'Castle', timeRange: '09:00 - 10:00' }),
    activity({ id: 'next', title: 'Dotonbori', timeRange: '14:00 - 15:00' }),
  ], '2026-11-11', new Date('2026-11-11T03:30:00Z'));

  assert.equal(result?.activity.id, 'next');
  assert.equal(result?.status, 'Next up');
});

test('shows the first stop of the next trip day when today is finished', () => {
  const result = getDashboardActivity([
    activity({ id: 'today', title: 'Castle', timeRange: '09:00 - 10:00', dayNumber: 1 }),
    activity({ id: 'tomorrow', title: 'Kyoto', timeRange: '08:00 - 09:00', dayNumber: 2 }),
  ], '2026-11-11', new Date('2026-11-11T10:00:00Z'));

  assert.equal(result?.activity.id, 'tomorrow');
  assert.equal(result?.status, 'Next up');
});

test('returns no stop when the itinerary has no future activities', () => {
  const result = getDashboardActivity([
    activity({ id: 'done', title: 'Castle', timeRange: '09:00 - 10:00' }),
  ], '2026-11-11', new Date('2026-11-11T03:00:00Z'));

  assert.equal(result, null);
});
