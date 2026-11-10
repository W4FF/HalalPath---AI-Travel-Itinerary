import assert from 'node:assert/strict';
import test from 'node:test';
import {
  convertGoogleDirectionsTransitRoutes,
  createGoogleDirectionsTransitUrl,
} from '../transitRoutes.js';

test('creates a Google Directions transit request with Japan-local departure time', () => {
  const url = new URL(createGoogleDirectionsTransitUrl({
    from: { latitude: 34.6937, longitude: 135.5023 },
    to: { latitude: 34.7025, longitude: 135.4959 },
    fromName: 'Osaka Station, Osaka, Japan',
    toName: 'Namba Station, Osaka, Japan',
    date: '2026-11-13',
    time: '14:00',
    apiKey: 'server-only-key',
  }));

  assert.equal(url.host, 'maps.googleapis.com');
  assert.equal(url.pathname, '/maps/api/directions/json');
  assert.equal(url.searchParams.get('origin'), 'Osaka Station, Osaka, Japan');
  assert.equal(url.searchParams.get('destination'), 'Namba Station, Osaka, Japan');
  assert.equal(url.searchParams.get('mode'), 'transit');
  assert.equal(url.searchParams.get('transit_mode'), 'train|subway');
  assert.equal(url.searchParams.get('departure_time'), String(Math.floor(new Date('2026-11-13T05:00:00Z').getTime() / 1000)));
  assert.equal(url.searchParams.get('key'), 'server-only-key');
});

test('uses coordinates for a GPS origin when no origin name is provided', () => {
  const url = new URL(createGoogleDirectionsTransitUrl({
    from: { latitude: 34.6937, longitude: 135.5023 },
    to: { latitude: 34.7025, longitude: 135.4959 },
    toName: 'Osaka Station, Japan',
    date: '2026-11-13',
    time: '14:00',
    apiKey: 'server-only-key',
  }));

  assert.equal(url.searchParams.get('origin'), '34.6937,135.5023');
});

test('converts train/subway alternatives and JPY fare into the app route shape', () => {
  const routes = convertGoogleDirectionsTransitRoutes({
    status: 'OK',
    routes: [{
      fare: { currency: 'JPY', value: 240 },
      legs: [{
        duration: { value: 1_800 },
        distance: { value: 12_500 },
        steps: [
          { travel_mode: 'WALKING', duration: { value: 120 } },
          {
            travel_mode: 'TRANSIT',
            duration: { value: 900 },
            transit_details: {
              line: {
                short_name: 'Midosuji',
                vehicle: { type: 'SUBWAY' },
              },
              departure_stop: { name: 'Umeda' },
              arrival_stop: { name: 'Namba' },
            },
          },
          {
            travel_mode: 'TRANSIT',
            duration: { value: 600 },
            transit_details: {
              line: {
                name: 'JR Osaka Loop Line',
                vehicle: { type: 'COMMUTER_TRAIN' },
              },
              departure_stop: { name: 'Osaka' },
              arrival_stop: { name: 'Tennoji' },
            },
          },
        ],
      }],
    }],
  });

  assert.deepEqual(routes, [{
    durationMinutes: 30,
    distanceKm: 12.5,
    fareAmount: 240,
    mode: 'Subway / Train',
    transfers: 1,
    steps: [
      { line: 'Midosuji', from: 'Umeda', to: 'Namba', durationMinutes: 15 },
      { line: 'JR Osaka Loop Line', from: 'Osaka', to: 'Tennoji', durationMinutes: 10 },
    ],
  }]);
});

test('excludes bus-only routes and leaves unavailable fares unestimated', () => {
  const routes = convertGoogleDirectionsTransitRoutes({
    status: 'OK',
    routes: [
      {
        legs: [{
          duration: { value: 600 },
          distance: { value: 1_000 },
          steps: [{
            travel_mode: 'TRANSIT',
            duration: { value: 300 },
            transit_details: {
              line: { vehicle: { type: 'BUS' } },
            },
          }],
        }],
      },
      {
        legs: [{
          duration: { value: 900 },
          distance: { value: 2_000 },
          steps: [{
            travel_mode: 'TRANSIT',
            duration: { value: 600 },
            transit_details: {
              line: { vehicle: { type: 'TRAIN' } },
              departure_stop: { name: 'A' },
              arrival_stop: { name: 'B' },
            },
          }],
        }],
      },
    ],
  });

  assert.equal(routes.length, 1);
  assert.equal(routes[0].fareAmount, undefined);
  assert.equal(routes[0].steps[0].line, 'Train');
});

test('handles no-route responses and rejects malformed Google Directions responses', () => {
  assert.deepEqual(convertGoogleDirectionsTransitRoutes({ status: 'ZERO_RESULTS' }), []);
  assert.throws(() => convertGoogleDirectionsTransitRoutes({}), /unexpected transit response/i);
  assert.throws(
    () => convertGoogleDirectionsTransitRoutes({ status: 'OK', routes: [{ legs: [] }] }),
    /invalid route/i,
  );
});
