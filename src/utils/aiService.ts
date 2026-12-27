import { Activity } from '../types';
import { api, GooglePlace } from './apiService';
import { createLocalFallbackReply, createLocalItineraryFallback } from './itineraryFallback';
import { getApiUrl } from './apiConfig';

interface AiChatResponse {
  reply: string;
  suggestions: Activity[];
  isFallback?: boolean;
}

interface AiChatRequest {
  message: string;
  history: Array<{ sender: 'user' | 'ai'; text: string }>;
  context?: {
    budget?: number;
    availableFrom?: string;
    availableUntil?: string;
    location?: string;
    planningMode?: 'itinerary';
    tripDays?: number;
    interests?: string[];
  };
}

export interface PlacePriceEstimate {
  minimum: number;
  maximum: number;
  explanation: string;
  source: 'Google price range' | 'Illustrative Google price tier';
}

export interface AiItineraryImport {
  tripStartDate: string | null;
  activities: Array<Omit<Activity, 'id'> & { id?: string }>;
}

export interface AiIngredientResult {
  name: string;
  translation: string;
  status: 'halal' | 'shubhah' | 'haram';
  explanation: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isActivityCategory(value: unknown): value is Activity['category'] {
  return value === 'Sightseeing'
    || value === 'Halal Food'
    || value === 'Dining'
    || value === 'Prayer'
    || value === 'Transit';
}

function isActivity(value: unknown): value is Activity {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.title === 'string'
    && typeof value.description === 'string'
    && isActivityCategory(value.category)
    && typeof value.timeRange === 'string'
    && typeof value.costLabel === 'string'
    && typeof value.costAmount === 'number'
    && Number.isFinite(value.costAmount)
    && value.costAmount >= 0
    && typeof value.locationName === 'string';
}

export async function requestAiSuggestions(request: AiChatRequest): Promise<AiChatResponse> {
  const fallback = (): AiChatResponse => ({
    reply: createLocalFallbackReply(request.context?.location ?? 'Japan'),
    suggestions: createLocalItineraryFallback(request.message, {
      ...request.context,
      tripDays: request.context?.tripDays,
      interests: request.context?.interests,
    }),
    isFallback: true,
  });

  try {
    const response = await fetch(getApiUrl('/api/ai/chat'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(130_000),
    });

    const result: unknown = await response.json();
    if (!response.ok) {
      if ([429, 500, 502, 503, 504].includes(response.status)) return fallback();
      throw new Error(isRecord(result) && typeof result.error === 'string'
        ? result.error
        : 'AI request failed.');
    }

    if (
      !isRecord(result)
      || typeof result.reply !== 'string'
      || !Array.isArray(result.suggestions)
      || !result.suggestions.every(isActivity)
    ) {
      return fallback();
    }

    return {
      reply: result.reply,
      suggestions: result.suggestions,
      isFallback: false,
    };
  } catch (error) {
    const isAvailabilityError = error instanceof TypeError
      || error instanceof SyntaxError
      || (error instanceof DOMException && ['AbortError', 'TimeoutError'].includes(error.name));
    if (!isAvailabilityError) throw error;
    return fallback();
  }
}

const googlePriceLevelValues: Record<NonNullable<GooglePlace['priceLevel']>, number> = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

const illustrativePriceRanges: Record<number, { minimum: number; maximum: number; label: string }> = {
  0: { minimum: 0, maximum: 0, label: 'Free' },
  1: { minimum: 500, maximum: 1500, label: 'Inexpensive' },
  2: { minimum: 1500, maximum: 3000, label: 'Moderate' },
  3: { minimum: 3000, maximum: 8000, label: 'Expensive' },
  4: { minimum: 8000, maximum: 20000, label: 'Very expensive' },
};

function getJpyAmount(money: NonNullable<GooglePlace['priceRange']>['startPrice']): number | undefined {
  if (!money || money.currencyCode !== 'JPY') return undefined;
  const units = money.units === undefined ? 0 : Number(money.units);
  const nanos = money.nanos ?? 0;
  if (
    !Number.isSafeInteger(units)
    || units < 0
    || !Number.isInteger(nanos)
    || nanos < 0
    || nanos >= 1_000_000_000
  ) {
    return undefined;
  }
  const amount = Math.round(units + nanos / 1_000_000_000);
  return Number.isSafeInteger(amount) ? amount : undefined;
}

function normalizePlaceName(value: string): string {
  return value.toLocaleLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff]/g, '');
}

export async function requestPlacePriceEstimate(request: {
  placeName: string;
  locationName: string;
}): Promise<PlacePriceEstimate | null> {
  const places = await api.fetchPlaces(request.placeName, request.locationName, AbortSignal.timeout(17_000));
  const targetName = normalizePlaceName(request.placeName);
  const match = places
    .map((place) => ({ place, name: normalizePlaceName(place.displayName?.text ?? '') }))
    .filter(({ name }) => name && (
      name === targetName
      || (targetName.length >= 5 && name.includes(targetName))
      || (name.length >= 5 && targetName.includes(name))
    ))
    .sort((first, second) => Number(second.name === targetName) - Number(first.name === targetName))[0]?.place;
  if (!match) return null;

  const details = await api.fetchPlaceDetails(match.id, AbortSignal.timeout(17_000));
  const minimum = getJpyAmount(details.priceRange?.startPrice);
  const maximum = getJpyAmount(details.priceRange?.endPrice);
  if (minimum !== undefined && maximum !== undefined && maximum >= minimum) {
    return {
      minimum,
      maximum,
      explanation: 'Current price range listed by Google Places, in JPY. Confirm the price with the venue.',
      source: 'Google price range',
    };
  }

  const priceLevel = details.priceLevel ? googlePriceLevelValues[details.priceLevel] : undefined;
  const illustrativeRange = priceLevel === undefined ? undefined : illustrativePriceRanges[priceLevel];
  if (!illustrativeRange) return null;

  return {
    minimum: illustrativeRange.minimum,
    maximum: illustrativeRange.maximum,
    explanation: `Google Places lists this venue as ${illustrativeRange.label}. This JPY range is an illustrative planning estimate, not the venue’s listed price.`,
    source: 'Illustrative Google price tier',
  };
}

export async function requestIngredientReview(contents: string): Promise<AiIngredientResult[]> {
  const response = await fetch(getApiUrl('/api/ai/ingredient-review'), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain',
      Accept: 'application/json',
    },
    body: contents,
    signal: AbortSignal.timeout(100_000),
  });

  const result: unknown = await response.json();
  if (!response.ok) {
    const errorMessage = isRecord(result) && typeof result.error === 'string'
      ? result.error
      : 'Ingredient review failed.';
    throw new Error(errorMessage);
  }

  if (!isRecord(result) || !Array.isArray(result.ingredients)) {
    throw new Error('The AI returned an invalid ingredient review.');
  }

  return result.ingredients.map((item, index) => {
    if (
      !isRecord(item)
      || typeof item.name !== 'string'
      || typeof item.translation !== 'string'
      || !['halal', 'shubhah', 'haram'].includes(String(item.status))
      || typeof item.explanation !== 'string'
    ) {
      throw new Error(`The AI returned an invalid ingredient result at row ${index + 1}.`);
    }
    return {
      name: item.name,
      translation: item.translation,
      status: item.status as AiIngredientResult['status'],
      explanation: item.explanation,
    };
  });
}

export async function requestAiItineraryImport(contents: string): Promise<AiItineraryImport> {
  const response = await fetch(getApiUrl('/api/ai/itinerary-import'), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain',
      Accept: 'application/json',
    },
    body: contents,
    signal: AbortSignal.timeout(100_000),
  });

  const result: unknown = await response.json();
  if (!response.ok) {
    const errorMessage = isRecord(result) && typeof result.error === 'string'
      ? result.error
      : 'Itinerary import failed.';
    throw new Error(errorMessage);
  }
  if (
    !isRecord(result)
    || (result.tripStartDate !== null && typeof result.tripStartDate !== 'string')
    || !Array.isArray(result.activities)
    || result.activities.length === 0
  ) {
    throw new Error('The AI service could not find a usable itinerary in this file.');
  }

  const activities: AiItineraryImport['activities'] = result.activities.map((item, index) => {
    if (
      !isRecord(item)
      || typeof item.timeRange !== 'string'
      || typeof item.title !== 'string'
      || typeof item.description !== 'string'
      || !isActivityCategory(item.category)
      || typeof item.costLabel !== 'string'
      || typeof item.costAmount !== 'number'
      || !Number.isSafeInteger(item.costAmount)
      || item.costAmount < 0
      || item.costAmount > 1_000_000_000
      || typeof item.dayNumber !== 'number'
      || !Number.isInteger(item.dayNumber)
      || item.dayNumber < 1
      || item.dayNumber > 365
      || (item.locationName !== undefined && typeof item.locationName !== 'string')
    ) {
      throw new Error(`The AI returned an invalid itinerary activity at row ${index + 1}.`);
    }

    return {
      timeRange: item.timeRange,
      title: item.title,
      description: item.description,
      category: item.category,
      costLabel: item.costLabel,
      costAmount: item.costAmount,
      dayNumber: item.dayNumber,
      ...(typeof item.locationName === 'string' ? { locationName: item.locationName } : {}),
    };
  });

  return {
    tripStartDate: typeof result.tripStartDate === 'string' ? result.tripStartDate : null,
    activities,
  };
}
