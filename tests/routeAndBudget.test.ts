import assert from 'node:assert/strict';
import test from 'node:test';
import { Activity } from '../src/types';
import { deriveItineraryBudget } from '../src/utils/budgetPlanning';
import { getTransitDirectionsUrl } from '../src/utils/googleMapsDirections';
import { optimizeItineraryRoutes } from '../src/utils/routeOptimizer';

test('builds an encoded Google Maps transit directions URL', () => {
  const url = new URL(getTransitDirectionsUrl('Osaka Umeda & Hotel', 'Namba Station, Osaka'));
  assert.equal(url.origin, 'https://www.google.com');
  assert.equal(url.pathname, '/maps/dir/');
  assert.equal(url.searchParams.get('origin'), 'Osaka Umeda & Hotel');
  assert.equal(url.searchParams.get('destination'), 'Namba Station, Osaka');
  assert.equal(url.searchParams.get('travelmode'), 'transit');
});

test('uses the traveler-set transport budget instead of route fares', () => {
  const itinerary: Activity[] = [{
    id: 'stop',
    title: 'Stop',
    timeRange: '09:00 - 10:00',
    description: '',
    category: 'Sightseeing',
    costLabel: '¥100',
    costAmount: 100,
    transportFare: 900,
    transportEstimateSource: 'manual',
  }];
  const budget = deriveItineraryBudget(itinerary, 2000, 5000);
  assert.equal(budget['Public transport'], 5000);
});

test('optimizes priced options without blocking on stops with no route', () => {
  const routeOption = (fareAmount: number, durationMinutes: number) => ({
    fareAmount,
    durationMinutes,
    distanceKm: 1,
    mode: 'train',
    transfers: 0,
    steps: [],
  });
  const itinerary: Activity[] = [
    {
      id: 'priced-stop',
      title: 'Priced stop',
      timeRange: '09:00 - 10:00',
      description: '',
      category: 'Sightseeing',
      costLabel: 'Free',
      costAmount: 0,
      transportRouteOptions: [routeOption(300, 10), routeOption(500, 5)],
    },
    {
      id: 'no-transport-stop',
      title: 'No transport needed',
      timeRange: '10:00 - 10:30',
      description: '',
      category: 'Prayer',
      costLabel: 'Free',
      costAmount: 0,
    },
  ];

  const result = optimizeItineraryRoutes(itinerary, 1000);
  assert.equal(result.availableOptionCount, 2);
  assert.equal(result.hasRouteAlternatives, true);
  assert.equal(result.fastestOverall?.legs.length, 1);
  assert.equal(result.fastestWithinBudget?.legs.length, 1);
  assert.equal(result.missingRouteOptionsCount, 1);
});
