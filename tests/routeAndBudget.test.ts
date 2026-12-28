import assert from 'node:assert/strict';
import test from 'node:test';
import { Activity } from '../src/types';
import { deriveItineraryBudget } from '../src/utils/budgetPlanning';
import { deriveBudgetSummary, getPlanStatus, getSpendStatus } from '../src/utils/budgetPlanning';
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

test('tracks target, planned, and actual budget metrics separately', () => {
  const itinerary: Activity[] = [
    {
      id: 'food',
      title: 'Dinner',
      timeRange: '18:00 - 19:00',
      description: '',
      category: 'Dining',
      costLabel: '¥3000',
      costAmount: 3000,
    },
    {
      id: 'entry',
      title: 'Museum',
      timeRange: '10:00 - 11:00',
      description: '',
      category: 'Sightseeing',
      costLabel: '¥1000',
      costAmount: 1000,
    },
    {
      id: 'shop',
      title: 'Souvenirs',
      timeRange: '14:00 - 15:00',
      description: '',
      category: 'Shopping',
      costLabel: '¥2000',
      costAmount: 2000,
    },
    {
      id: 'transit',
      title: 'Train',
      timeRange: '09:00 - 09:30',
      description: '',
      category: 'Transit',
      costLabel: '¥500',
      costAmount: 500,
      transportFare: 500,
    },
  ];
  const target = {
    Food: 5000,
    'Public transport': 1000,
    Shopping: 3000,
    'Entry ticket': 2000,
  };
  const expenses = [
    {
      id: 'expense-1',
      title: 'Paid dinner',
      category: 'Food' as const,
      amount: 4500,
      time: '7:00 PM',
    },
  ];

  const summary = deriveBudgetSummary(itinerary, target, expenses);

  assert.equal(summary.targetTotal, 11000);
  assert.equal(summary.plannedTotal, 6500);
  assert.equal(summary.actualTotal, 4500);
  assert.equal(summary.planned.Food, 3000);
  assert.equal(summary.planned.Shopping, 2000);
  assert.equal(summary.planned['Public transport'], 500);
  assert.equal(summary.actual.Food, 4500);
  assert.equal(summary.planStatus, 'under');
  assert.equal(summary.spendStatus, 'safe');
});

test('provides under/over plan statuses and spend warning thresholds', () => {
  assert.equal(getPlanStatus(5000, 4000), 'under');
  assert.equal(getPlanStatus(5000, 5000), 'under');
  assert.equal(getPlanStatus(5000, 6000), 'over');
  assert.equal(getSpendStatus(1000, 700), 'safe');
  assert.equal(getSpendStatus(1000, 800), 'near-limit');
  assert.equal(getSpendStatus(1000, 1000), 'near-limit');
  assert.equal(getSpendStatus(1000, 1001), 'over');
  assert.equal(getSpendStatus(1000, 799), 'safe');
});
