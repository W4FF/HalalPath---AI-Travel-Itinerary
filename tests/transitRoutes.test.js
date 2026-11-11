import assert from 'node:assert/strict';
import test from 'node:test';
import {
  convertGoogleRoutesTransitRoutes,
  createGoogleRoutesTransitRequest,
  describeGoogleRoutesResponse,
  formatGoogleRoutesError,
} from '../transitRoutes.js';

test('creates a Routes API transit request with a Japan-local departure time', () => {
  const request = createGoogleRoutesTransitRequest({
    from: { latitude: 34.6937, longitude: 135.5023 },
    to: { latitude: 34.7025, longitude: 135.4959 },
    fromName: 'Osaka Station, Osaka, Japan',
    toName: 'Namba Station, Osaka, Japan',
    date: '2026-11-13',
    time: '14:00',
    apiKey: 'server-only-key',
  });

  assert.equal(request.url, 'https://routes.googleapis.com/directions/v2:computeRoutes');
  assert.equal(request.headers['X-Goog-Api-Key'], 'server-only-key');
  assert.match(request.headers['X-Goog-FieldMask'], /routes\.travelAdvisory\.transitFare/);
  assert.match(request.headers['X-Goog-FieldMask'], /routes\.legs\.steps\.staticDuration/);
  assert.doesNotMatch(request.headers['X-Goog-FieldMask'], /routes\.legs\.steps\.duration(?:,|$)/);
  assert.deepEqual(request.body.origin, {
    location: { latLng: { latitude: 34.6937, longitude: 135.5023 } },
  });
  assert.deepEqual(request.body.destination, {
    location: { latLng: { latitude: 34.7025, longitude: 135.4959 } },
  });
  assert.equal(request.body.travelMode, 'TRANSIT');
  assert.equal(request.body.departureTime, '2026-11-13T05:00:00.000Z');
  assert.equal(request.body.computeAlternativeRoutes, true);
  assert.deepEqual(request.body.transitPreferences, {
    allowedTravelModes: ['TRAIN', 'SUBWAY', 'RAIL'],
    routingPreference: 'LESS_WALKING',
  });
  assert.equal(request.body.apiKey, undefined);
});

test('uses coordinates for GPS endpoints when no place name is supplied', () => {
  const request = createGoogleRoutesTransitRequest({
    from: { latitude: 34.6937, longitude: 135.5023 },
    to: { latitude: 34.7025, longitude: 135.4959 },
    date: '2026-11-13',
    time: '14:00',
    apiKey: 'server-only-key',
  });

  assert.deepEqual(request.body.origin, {
    location: { latLng: { latitude: 34.6937, longitude: 135.5023 } },
  });
  assert.deepEqual(request.body.destination, {
    location: { latLng: { latitude: 34.7025, longitude: 135.4959 } },
  });
});

test('uses place names only when endpoint coordinates are unavailable', () => {
  const request = createGoogleRoutesTransitRequest({
    from: {},
    to: { latitude: 34.7025, longitude: 135.4959 },
    fromName: 'Osaka Station, Osaka, Japan',
    toName: 'Senso-ji Temple and Asakusa, Tokyo, Japan',
    date: '2026-11-13',
    time: '14:00',
    apiKey: 'server-only-key',
  });

  assert.deepEqual(request.body.origin, { address: 'Osaka Station, Osaka, Japan' });
  assert.deepEqual(request.body.destination, {
    location: { latLng: { latitude: 34.7025, longitude: 135.4959 } },
  });
});

test('converts train/subway legs, walking-inclusive duration, distance, and JPY fare', () => {
  const routes = convertGoogleRoutesTransitRoutes({
    routes: [{
      duration: '1800s',
      distanceMeters: 12_500,
      travelAdvisory: {
        transitFare: { currencyCode: 'JPY', units: '240', nanos: 0 },
      },
      legs: [{
        steps: [
          { travelMode: 'WALK', staticDuration: '120s' },
          {
            travelMode: 'TRANSIT',
            staticDuration: '900s',
            transitDetails: {
              transitLine: {
                nameShort: 'Midosuji',
                vehicle: { type: 'SUBWAY' },
              },
              stopDetails: {
                departureTime: '2026-11-12T01:06:00Z',
                arrivalTime: '2026-11-12T01:11:00Z',
                departureStop: { name: 'Umeda', location: { latitude: 34.7025, longitude: 135.4959 } },
                arrivalStop: { name: 'Namba', location: { latitude: 34.6671, longitude: 135.5013 } },
              },
            },
          },
          {
            travelMode: 'TRANSIT',
            staticDuration: '600s',
            transitDetails: {
              transitLine: {
                name: 'JR Osaka Loop Line',
                vehicle: { type: 'COMMUTER_TRAIN' },
              },
              stopDetails: {
                departureStop: { name: 'Osaka' },
                arrivalStop: { name: 'Tennoji' },
              },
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
      {
        line: 'Midosuji',
        from: 'Umeda',
        to: 'Namba',
        durationMinutes: 15,
        fromLatitude: 34.7025,
        fromLongitude: 135.4959,
        toLatitude: 34.6671,
        toLongitude: 135.5013,
        departureTime: '2026-11-12T01:06:00Z',
        arrivalTime: '2026-11-12T01:11:00Z',
      },
      { line: 'JR Osaka Loop Line', from: 'Osaka', to: 'Tennoji', durationMinutes: 10 },
    ],
  }]);
});

test('excludes bus-only routes and leaves unavailable fares unestimated', () => {
  const routes = convertGoogleRoutesTransitRoutes({
    routes: [
      {
        duration: '600s',
        distanceMeters: 1_000,
        legs: [{
          steps: [{
            travelMode: 'TRANSIT',
            staticDuration: '300s',
            transitDetails: {
              transitLine: { vehicle: { type: 'BUS' } },
            },
          }],
        }],
      },
      {
        duration: '900s',
        distanceMeters: 2_000,
        legs: [{
          steps: [{
            travelMode: 'TRANSIT',
            staticDuration: '600s',
            transitDetails: {
              transitLine: { vehicle: { type: 'TRAIN' } },
              stopDetails: {
                departureStop: { name: 'A' },
                arrivalStop: { name: 'B' },
              },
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

test('handles no-route responses and rejects malformed Google Routes responses', () => {
  assert.deepEqual(convertGoogleRoutesTransitRoutes({ routes: [] }), []);
  assert.deepEqual(convertGoogleRoutesTransitRoutes({}), []);
  assert.deepEqual(convertGoogleRoutesTransitRoutes({ status: 'OK' }), []);
  assert.throws(() => convertGoogleRoutesTransitRoutes({ routes: {} }), /unexpected transit response/i);
  assert.throws(
    () => convertGoogleRoutesTransitRoutes({ routes: [{ legs: [] }] }),
    /invalid route/i,
  );
  assert.throws(
    () => convertGoogleRoutesTransitRoutes({
      routes: [{
        duration: '900s',
        distanceMeters: 2_000,
        travelAdvisory: {
          transitFare: { currencyCode: 'JPY', units: '-1', nanos: 0 },
        },
        legs: [{
          steps: [{
            travelMode: 'TRANSIT',
            staticDuration: '600s',
            transitDetails: {
              transitLine: { vehicle: { type: 'TRAIN' } },
            },
          }],
        }],
      }],
    }),
    /invalid transit fare/i,
  );
});

test('formats useful Google request errors without exposing the API key', () => {
  assert.equal(
    formatGoogleRoutesError({
      message: 'Invalid value in field request with key test-api-key',
      details: [{
        fieldViolations: [{
          field: 'transitPreferences.allowedTravelModes',
          description: 'Unsupported value',
        }],
      }],
    }, 'test-api-key'),
    'Invalid value in field request with key [redacted]; transitPreferences.allowedTravelModes: Unsupported value',
  );
});

test('describes unexpected Google responses and redacts the API key', () => {
  assert.equal(
    describeGoogleRoutesResponse({ error: { message: 'Bad response for key secret-key' } }, '', 'secret-key'),
    'Google Routes returned an error: Bad response for key [redacted]',
  );
  assert.equal(
    describeGoogleRoutesResponse({ status: 'OK' }, '', 'secret-key'),
    'Google Routes response did not contain a routes array (response fields: status).',
  );
  assert.equal(
    describeGoogleRoutesResponse(null, '<html>key=secret-key</html>', 'secret-key'),
    'Google Routes returned an unreadable response: <html>key=[redacted]</html>',
  );
});
