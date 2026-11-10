import assert from 'node:assert/strict';
import test from 'node:test';
import { getOtherPrefectureSuggestions, inferTripPrefecture } from '../src/utils/tripPrefecture';
import { Activity } from '../src/types';

function activity(locationName: string): Activity {
  return {
    id: locationName,
    title: locationName,
    description: '',
    category: 'Sightseeing',
    timeRange: '',
    costLabel: '',
    costAmount: 0,
    locationName,
  };
}

test('focuses on the most common prefecture in the itinerary', () => {
  const itinerary = [
    activity('Osaka, Japan'),
    activity('Namba, Osaka, Japan'),
    activity('Kyoto, Japan'),
  ];

  assert.equal(inferTripPrefecture('Japan', itinerary), 'Osaka');
});

test('uses the trip destination to break a prefecture tie', () => {
  const itinerary = [
    activity('Osaka, Japan'),
    activity('Kyoto, Japan'),
  ];

  assert.equal(inferTripPrefecture('Kyoto to Osaka, Japan', itinerary), 'Kyoto');
});

test('prefers a single selected trip destination over individual out-of-prefecture stops', () => {
  const itinerary = [
    activity('Kyoto, Japan'),
    activity('Kyoto, Japan'),
  ];

  assert.equal(inferTripPrefecture('Osaka, Japan', itinerary), 'Osaka');
});

test('recognizes Japanese prefecture names and falls back to the trip destination', () => {
  assert.equal(inferTripPrefecture('Japan', [activity('大阪府, 日本')]), 'Osaka');
  assert.equal(inferTripPrefecture('Nara, Japan', []), 'Nara');
  assert.equal(inferTripPrefecture('Japan', []), 'Japan');
});

test('suggests other prefectures without suggesting the current focus', () => {
  assert.deepEqual(getOtherPrefectureSuggestions('Osaka'), ['Kyoto', 'Nara', 'Hyogo']);
  assert.deepEqual(getOtherPrefectureSuggestions('Japan'), ['Kyoto', 'Osaka', 'Tokyo']);
});
