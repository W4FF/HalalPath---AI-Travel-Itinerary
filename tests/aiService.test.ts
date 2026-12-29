import assert from 'node:assert/strict';
import test from 'node:test';
import { requestAiSuggestions, requestIngredientReview, requestPlacePriceEstimate } from '../src/utils/aiService';
import { api } from '../src/utils/apiService';

const request = {
  message: 'Plan my trip.',
  history: [],
  context: {
    budget: 10000,
    availableFrom: '09:00',
    availableUntil: '18:00',
    destination: 'Kyoto, Japan',
    planningMode: 'itinerary' as const,
    tripDays: 2,
    interests: ['Nature', 'Culture'],
  },
};

test('posts itinerary context to the backend and returns its Gemini response', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestBody: Record<string, unknown> | undefined;
  globalThis.fetch = async (input, init) => {
    requestUrl = String(input);
    requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(JSON.stringify({
      reply: 'Here is a Kyoto plan.',
      suggestions: [{
        id: 'ai-1',
        title: 'Visit a garden',
        description: 'Explore a Kyoto garden.',
        category: 'Sightseeing',
        timeRange: '09:00 AM - 10:00 AM',
        costLabel: 'Check venue',
        costAmount: 0,
        locationName: 'Kyoto, Japan',
      }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  try {
    const result = await requestAiSuggestions(request);
    assert.equal(requestUrl, '/api/ai/chat');
    assert.deepEqual(requestBody?.context, request.context);
    assert.equal(result.reply, 'Here is a Kyoto plan.');
    assert.equal(result.suggestions[0]?.title, 'Visit a garden');
    assert.deepEqual(Object.keys(result).sort(), ['reply', 'suggestions']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('posts the selected region as the consultant request location', async () => {
  const originalFetch = globalThis.fetch;
  let requestBody: Record<string, unknown> | undefined;
  globalThis.fetch = async (_input, init) => {
    requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(JSON.stringify({ reply: 'Here are Tokyo ideas.', suggestions: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    await requestAiSuggestions({
      message: 'Suggest three activities.',
      history: [],
      context: {
        location: 'Tokyo, Japan',
        selectedDay: 3,
        selectedDate: '2026-12-31',
      },
    });
    assert.equal(
      (requestBody?.context as Record<string, unknown>).location,
      'Tokyo, Japan',
    );
    assert.equal((requestBody?.context as Record<string, unknown>).selectedDay, 3);
    assert.equal((requestBody?.context as Record<string, unknown>).selectedDate, '2026-12-31');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('allows longer time for multi-day itinerary requests', async () => {
  const originalFetch = globalThis.fetch;
  const originalTimeout = AbortSignal.timeout;
  let timeoutMs = 0;
  globalThis.fetch = async () => new Response(
    JSON.stringify({ reply: 'Here is a plan.', suggestions: [] }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
  AbortSignal.timeout = (milliseconds) => {
    timeoutMs = milliseconds;
    return originalTimeout(60_000);
  };

  try {
    await requestAiSuggestions(request);
    assert.equal(timeoutMs, 600_000);
  } finally {
    globalThis.fetch = originalFetch;
    AbortSignal.timeout = originalTimeout;
  }
});

test('surfaces backend errors without returning generated activities', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    JSON.stringify({ error: 'Gemini rejected the configured API key.' }),
    { status: 502, headers: { 'Content-Type': 'application/json' } },
  );

  try {
    await assert.rejects(
      requestAiSuggestions(request),
      { message: 'Gemini rejected the configured API key.' },
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('surfaces network errors without returning generated activities', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };

  try {
    await assert.rejects(requestAiSuggestions(request), { message: 'Failed to fetch' });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('rejects malformed successful responses without generating activities', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    JSON.stringify({ reply: 'Incomplete response', suggestions: [{ title: 'No activity id' }] }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );

  try {
    await assert.rejects(requestAiSuggestions(request), /unexpected response/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('does not turn a Google price tier into an invented price range', async () => {
  const originalFetchPlaces = api.fetchPlaces;
  const originalFetchPlaceDetails = api.fetchPlaceDetails;
  api.fetchPlaces = async () => [{ id: 'place-1', displayName: { text: 'Kyoto Garden' } }];
  api.fetchPlaceDetails = async () => ({
    id: 'place-1',
    priceLevel: 'PRICE_LEVEL_MODERATE',
  });

  try {
    assert.equal(await requestPlacePriceEstimate({
      placeName: 'Kyoto Garden',
      locationName: 'Kyoto',
    }), null);
  } finally {
    api.fetchPlaces = originalFetchPlaces;
    api.fetchPlaceDetails = originalFetchPlaceDetails;
  }
});

test('returns only a Google-listed JPY price range', async () => {
  const originalFetchPlaces = api.fetchPlaces;
  const originalFetchPlaceDetails = api.fetchPlaceDetails;
  api.fetchPlaces = async () => [{ id: 'place-1', displayName: { text: 'Kyoto Garden' } }];
  api.fetchPlaceDetails = async () => ({
    id: 'place-1',
    priceRange: {
      startPrice: { currencyCode: 'JPY', units: '500' },
      endPrice: { currencyCode: 'JPY', units: '900' },
    },
  });

  try {
    assert.deepEqual(await requestPlacePriceEstimate({
      placeName: 'Kyoto Garden',
      locationName: 'Kyoto',
    }), {
      minimum: 500,
      maximum: 900,
      explanation: 'Current price range listed by Google Places, in JPY. Confirm the price with the venue.',
      source: 'Google price range',
    });
  } finally {
    api.fetchPlaces = originalFetchPlaces;
    api.fetchPlaceDetails = originalFetchPlaceDetails;
  }
});
