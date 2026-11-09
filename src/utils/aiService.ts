import { Activity } from '../types';

interface AiChatResponse {
  reply: string;
  suggestions: Activity[];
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
  };
}

export interface AiPriceEstimate {
  minimum: number;
  maximum: number;
  explanation: string;
}

export interface AiItineraryImport {
  tripStartDate: string | null;
  activities: Array<Omit<Activity, 'id'> & { id?: string }>;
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

export async function requestAiSuggestions(request: AiChatRequest): Promise<AiChatResponse> {
  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(50_000),
  });

  const result = (await response.json()) as AiChatResponse | { error?: string };
  if (!response.ok) {
    throw new Error('error' in result && result.error ? result.error : 'AI request failed.');
  }

  if (
    !('reply' in result) ||
    typeof result.reply !== 'string' ||
    !Array.isArray(result.suggestions)
  ) {
    throw new Error('The AI service returned an unexpected response.');
  }

  return result;
}

export async function requestAiPriceEstimate(request: {
  placeName: string;
  locationName: string;
  date: string;
  category: string;
}): Promise<AiPriceEstimate | null> {
  const response = await fetch('/api/ai/price-estimate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(50_000),
  });

  const result: unknown = await response.json();
  if (!response.ok) {
    const errorMessage = typeof result === 'object'
      && result !== null
      && 'error' in result
      && typeof result.error === 'string'
      ? result.error
      : 'AI price estimate failed.';
    throw new Error(errorMessage);
  }
  if (result === null) return null;
  if (typeof result !== 'object') {
    throw new Error('The AI service returned an unexpected price estimate.');
  }
  const estimate = result as Record<string, unknown>;
  if (
    typeof estimate.minimum !== 'number'
    || !Number.isSafeInteger(estimate.minimum)
    || estimate.minimum < 0
    || typeof estimate.maximum !== 'number'
    || !Number.isSafeInteger(estimate.maximum)
    || estimate.maximum < estimate.minimum
    || typeof estimate.explanation !== 'string'
  ) {
    throw new Error('The AI service returned an unexpected price estimate.');
  }

  return {
    minimum: estimate.minimum,
    maximum: estimate.maximum,
    explanation: estimate.explanation,
  };
}

export async function requestAiItineraryImport(contents: string): Promise<AiItineraryImport> {
  const response = await fetch('/api/ai/itinerary-import', {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain',
      Accept: 'application/json',
    },
    body: contents,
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
