import assert from 'node:assert/strict';
import test from 'node:test';
import type { Activity } from '../src/types';
import { api } from '../src/utils/apiService';
import { resolveActivityLocation } from '../src/utils/itineraryLocations';

const activity: Activity = {
  id: 'place',
  title: 'Shibuya Crossing',
  description: 'Visit the crossing.',
  category: 'Sightseeing',
  timeRange: '10:00 - 11:00',
  costLabel: 'Free',
  costAmount: 0,
};

test('resolves matching place coordinates in the selected region for walking routes', async () => {
  const originalFetchPlaces = api.fetchPlaces;
  let query = '';
  let near = '';
  api.fetchPlaces = async (placeQuery, placeRegion) => {
    query = placeQuery;
    near = placeRegion;
    return [
      {
        id: 'wrong-place',
        displayName: { text: 'Shibuya Station' },
        location: { latitude: 35.658, longitude: 139.701 },
      },
      {
        id: 'exact-place',
        displayName: { text: 'Shibuya Crossing' },
        formattedAddress: 'Shibuya City, Tokyo',
        location: { latitude: 35.6595, longitude: 139.7005 },
      },
    ];
  };

  try {
    const result = await resolveActivityLocation(activity, 'Tokyo');
    assert.equal(query, 'Shibuya Crossing');
    assert.equal(near, 'Tokyo, Japan');
    assert.equal(result.latitude, 35.6595);
    assert.equal(result.longitude, 139.7005);
    assert.equal(result.locationName, 'Shibuya Crossing, Shibuya City, Tokyo');
  } finally {
    api.fetchPlaces = originalFetchPlaces;
  }
});

test('does not attach coordinates from an unrelated place result', async () => {
  const originalFetchPlaces = api.fetchPlaces;
  api.fetchPlaces = async () => [{
    id: 'unrelated',
    displayName: { text: 'Tokyo Tower' },
    location: { latitude: 35.6586, longitude: 139.7454 },
  }];

  try {
    assert.equal(await resolveActivityLocation(activity, 'Tokyo'), activity);
  } finally {
    api.fetchPlaces = originalFetchPlaces;
  }
});

test('keeps already verified coordinates without another Places lookup', async () => {
  const originalFetchPlaces = api.fetchPlaces;
  api.fetchPlaces = async () => {
    throw new Error('Places lookup should not run.');
  };
  try {
    const located = { ...activity, latitude: 35.6595, longitude: 139.7005 };
    assert.equal(await resolveActivityLocation(located, 'Tokyo'), located);
  } finally {
    api.fetchPlaces = originalFetchPlaces;
  }
});
