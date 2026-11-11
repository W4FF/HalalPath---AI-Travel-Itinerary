import assert from 'node:assert/strict';
import test from 'node:test';
import { createLocalFallbackReply, createLocalItineraryFallback } from '../src/utils/itineraryFallback';
import { optimizeDayForWalking } from '../src/utils/walkingItineraryOptimizer';

test('builds a multi-city fallback plan across the trip without mixing cities within a day', () => {
  const activities = createLocalItineraryFallback(
    'My interests: Famous spots, Culture, Halal-friendly food.',
    {
      location: 'Tokyo, Kyoto, Japan',
      tripDays: 4,
      availableFrom: '09:00',
      availableUntil: '18:00',
      interests: ['Famous spots', 'Culture', 'Halal-friendly food'],
    },
  );

  assert.equal(activities.length, 20);
  assert.deepEqual([...new Set(activities.map((activity) => activity.dayNumber))], [1, 2, 3, 4]);
  for (const dayNumber of [1, 2]) {
    assert.ok(activities.filter((activity) => activity.dayNumber === dayNumber)
      .every((activity) => activity.locationName === 'Tokyo, Japan'));
  }
  for (const dayNumber of [3, 4]) {
    assert.ok(activities.filter((activity) => activity.dayNumber === dayNumber)
      .every((activity) => activity.locationName === 'Kyoto, Japan'));
  }
});

test('prioritizes selected vibes when selecting destination templates', () => {
  const activities = createLocalItineraryFallback(
    'My interests: Shopping, Nature.',
    {
      location: 'Tokyo, Japan',
      tripDays: 2,
      interests: ['Shopping', 'Nature'],
    },
  );

  assert.equal(activities.length, 10);
  assert.ok(activities.some((activity) => /shopping|shop|market|garden|park|island|forest/i.test(
    `${activity.title} ${activity.description}`,
  )));
});

test('creates five geolocated walking suggestions for every Tokyo day', () => {
  const activities = createLocalItineraryFallback('Plan my Tokyo trip.', {
    location: 'Tokyo, Japan',
    tripDays: 3,
    availableFrom: '09:00',
    availableUntil: '18:00',
  });

  assert.equal(activities.length, 15);
  for (const dayNumber of [1, 2, 3]) {
    const dayActivities = activities.filter((activity) => activity.dayNumber === dayNumber);
    assert.equal(dayActivities.length, 5);
    assert.ok(dayActivities.every((activity) =>
      Number.isFinite(activity.latitude) && Number.isFinite(activity.longitude),
    ));
    assert.equal(new Set(dayActivities.map((activity) => activity.title)).size, 5);
    assert.ok(optimizeDayForWalking(dayActivities));
  }
});

test('creates five geolocated walking suggestions for every Osaka day', () => {
  const activities = createLocalItineraryFallback('Plan my Osaka trip.', {
    location: 'Osaka, Japan',
    tripDays: 3,
    availableFrom: '09:00',
    availableUntil: '18:00',
  });

  assert.equal(activities.length, 15);
  const dayAreaCenters: number[] = [];
  for (const dayNumber of [1, 2, 3]) {
    const dayActivities = activities.filter((activity) => activity.dayNumber === dayNumber);
    assert.equal(dayActivities.length, 5);
    assert.ok(dayActivities.every((activity) =>
      Number.isFinite(activity.latitude) && Number.isFinite(activity.longitude),
    ));
    assert.equal(new Set(dayActivities.map((activity) => activity.title)).size, 5);
    dayAreaCenters.push(dayActivities.reduce((sum, activity) => sum + (activity.latitude ?? 0), 0) / dayActivities.length);
    assert.ok(optimizeDayForWalking(dayActivities));
  }
  assert.equal(new Set(dayAreaCenters.map((center) => center.toFixed(3))).size, 3);
});

test('creates walking-optimizable daily suggestions for Kyoto, Hiroshima, and Hokkaido', () => {
  for (const destination of ['Kyoto', 'Hiroshima', 'Hokkaido']) {
    const activities = createLocalItineraryFallback(`Plan my ${destination} trip.`, {
      location: `${destination}, Japan`,
      tripDays: 3,
      availableFrom: '09:00',
      availableUntil: '18:00',
    });

    assert.equal(activities.length, 15, `${destination} should have five ideas per day`);
    for (const dayNumber of [1, 2, 3]) {
      const dayActivities = activities.filter((activity) => activity.dayNumber === dayNumber);
      assert.equal(dayActivities.length, 5, `${destination} day ${dayNumber} should have five ideas`);
      assert.ok(dayActivities.every((activity) =>
        Number.isFinite(activity.latitude) && Number.isFinite(activity.longitude),
      ), `${destination} day ${dayNumber} should have coordinates for every idea`);
      assert.ok(optimizeDayForWalking(dayActivities), `${destination} day ${dayNumber} should be optimizable`);
    }
  }
});

test('creates walking-optimizable daily suggestions for Nara, Okinawa, and Fukuoka', () => {
  for (const destination of ['Nara', 'Okinawa', 'Fukuoka']) {
    const activities = createLocalItineraryFallback(`Plan my ${destination} trip.`, {
      location: `${destination}, Japan`,
      tripDays: 3,
      availableFrom: '09:00',
      availableUntil: '18:00',
    });

    assert.equal(activities.length, 15, `${destination} should have five ideas per day`);
    for (const dayNumber of [1, 2, 3]) {
      const dayActivities = activities.filter((activity) => activity.dayNumber === dayNumber);
      assert.equal(dayActivities.length, 5, `${destination} day ${dayNumber} should have five ideas`);
      assert.ok(dayActivities.every((activity) =>
        Number.isFinite(activity.latitude) && Number.isFinite(activity.longitude),
      ), `${destination} day ${dayNumber} should have coordinates for every idea`);
      assert.ok(optimizeDayForWalking(dayActivities), `${destination} day ${dayNumber} should be optimizable`);
    }
  }
});

test('fallback reply stays useful without mentioning the AI provider', () => {
  const reply = createLocalFallbackReply('Osaka, Japan');

  assert.match(reply, /starter ideas for Osaka/i);
  assert.doesNotMatch(reply, /Gemini/i);
});
