import { Activity } from '../types';
import { api, GooglePlace } from './apiService';
import { getApiUrl } from './apiConfig';

interface AiChatResponse {
  reply: string;
  suggestions: Activity[];
}

export interface AiChatContext {
  budget?: number;
  availableFrom?: string;
  availableUntil?: string;
  destination?: string;
  location?: string;
  planningMode?: 'itinerary';
  tripDays?: number;
  interests?: string[];
}

export interface AiChatRequest {
  message: string;
  history: Array<{ sender: 'user' | 'ai'; text: string }>;
  context?: AiChatContext;
}

export interface PlacePriceEstimate {
  minimum: number;
  maximum: number;
  explanation: string;
  source: 'Google price range';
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
  const response = await fetch(getApiUrl('/api/ai/chat'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(request.context?.planningMode === 'itinerary' ? 600_000 : 130_000),
  });

  const responseText = await response.text();
  let result: unknown;
  try {
    result = JSON.parse(responseText);
  } catch {
    if (!response.ok) {
      throw new Error(`AI request failed (HTTP ${response.status}).`);
    }
    throw new Error('The AI server returned an invalid response.');
  }

  if (!response.ok) {
    throw new Error(isRecord(result) && typeof result.error === 'string'
      ? result.error
      : `AI request failed (HTTP ${response.status}).`);
  }

  if (
    !isRecord(result)
    || typeof result.reply !== 'string'
    || !Array.isArray(result.suggestions)
    || !result.suggestions.every(isActivity)
  ) {
    throw new Error('The AI server returned an unexpected response.');
  }

  return {
    reply: result.reply,
    suggestions: result.suggestions,
  };
}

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

  return null;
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
