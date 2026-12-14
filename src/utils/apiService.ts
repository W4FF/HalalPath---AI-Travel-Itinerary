import { TransitRouteOption } from '../types';
import { getApiUrl } from './apiConfig';

export interface GooglePlace {
  id: string;
  displayName?: { text?: string };
  types?: string[];
  primaryTypeDisplayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  googleMapsUri?: string;
  websiteUri?: string;
  editorialSummary?: { text?: string };
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  currentOpeningHours?: {
    openNow?: boolean;
    weekdayDescriptions?: string[];
  };
  photos?: Array<{
    name?: string;
    authorAttributions?: Array<{ displayName?: string; uri?: string }>;
  }>;
  priceLevel?: 'PRICE_LEVEL_FREE' | 'PRICE_LEVEL_INEXPENSIVE' | 'PRICE_LEVEL_MODERATE' | 'PRICE_LEVEL_EXPENSIVE' | 'PRICE_LEVEL_VERY_EXPENSIVE';
  priceRange?: {
    startPrice?: { currencyCode?: string; units?: string; nanos?: number };
    endPrice?: { currencyCode?: string; units?: string; nanos?: number };
  };
}

interface GooglePlaceSearchResponse {
  places?: GooglePlace[];
}

interface GoogleNearbyPlaceSearchResponse {
  places?: GooglePlace[];
}

interface TransitRouteResponse {
  routes?: TransitRouteOption[];
}

class ApiService {
  private static instance: ApiService;

  private readonly baseUrl = '/api/google/places';

  private constructor() {}

  private async parseJsonResponse<T>(response: Response, serviceName: string): Promise<T> {
    const responseBody = await response.text();
    try {
      return JSON.parse(responseBody) as T;
    } catch {
      if (/^\s*<(?:!doctype html|html)\b/i.test(responseBody)) {
        throw new Error(
          `${serviceName} returned a web page instead of API data. On a phone, open Profile > Server Connection Settings and enter the public URL of the HalalPath backend server.`,
        );
      }
      throw new Error(`${serviceName} returned an invalid response.`);
    }
  }

  public static getInstance(): ApiService {
    if (!ApiService.instance) {
      ApiService.instance = new ApiService();
    }
    return ApiService.instance;
  }

  public async fetchPlaces(
    query: string,
    near = 'Japan',
    signal?: AbortSignal,
  ): Promise<GooglePlace[]> {
    return this.searchPlaces({ query: query.trim(), near: near.trim() }, signal);
  }

  public async fetchNearbyPlaces(
    query: string,
    near: string,
    location: { latitude: number; longitude: number },
    includedType: 'mosque' | 'restaurant',
    signal?: AbortSignal,
  ): Promise<GooglePlace[]> {
    return this.searchPlaces({
      query: query.trim(),
      near: near.trim(),
      location,
      includedType,
    }, signal);
  }

  private async searchPlaces(
    requestBody: {
      query: string;
      near: string;
      location?: { latitude: number; longitude: number };
      includedType?: 'mosque' | 'restaurant';
    },
    signal?: AbortSignal,
  ): Promise<GooglePlace[]> {
    const response = await fetch(getApiUrl(`${this.baseUrl}/search`), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal,
    });

    if (!response.ok) {
      const responseBody = await response.text();
      let errorDetail = responseBody;

      try {
        const errorData = JSON.parse(responseBody) as { error?: string };
        errorDetail = errorData.error ?? responseBody;
      } catch {
        // Use the response body as-is when it is not JSON.
      }

      throw new Error(
        `Google Places search failed (${response.status})${errorDetail ? `: ${errorDetail}` : '.'}`,
      );
    }

    const data = await this.parseJsonResponse<GooglePlaceSearchResponse>(response, 'Google Places');
    if (!Array.isArray(data.places)) {
      throw new Error('Google Places returned an unexpected place search response.');
    }

    return data.places;
  }

  public async fetchNearbyPrayerPlaces(
    location: { latitude: number; longitude: number },
    signal?: AbortSignal,
  ): Promise<GooglePlace[]> {
    const response = await fetch(getApiUrl(`${this.baseUrl}/nearby-prayer`), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(location),
      signal,
    });

    if (!response.ok) {
      const responseBody = await response.text();
      let errorDetail = responseBody;
      try {
        const errorData = JSON.parse(responseBody) as { error?: string };
        errorDetail = errorData.error ?? responseBody;
      } catch {
        // Use the response body as-is when it is not JSON.
      }

      throw new Error(
        `Nearby prayer place search failed (${response.status})${errorDetail ? `: ${errorDetail}` : '.'}`,
      );
    }

    const data = await this.parseJsonResponse<GoogleNearbyPlaceSearchResponse>(response, 'Google Places');
    if (!Array.isArray(data.places)) {
      throw new Error('Google Places returned an unexpected nearby prayer place response.');
    }
    return data.places;
  }

  public async fetchPlaceDetails(
    placeId: string,
    signal?: AbortSignal,
  ): Promise<GooglePlace> {
    const response = await fetch(
      getApiUrl(`${this.baseUrl}/${encodeURIComponent(placeId)}`),
      {
        headers: { Accept: 'application/json' },
        signal,
      },
    );

    if (!response.ok) {
      const responseBody = await response.text();
      let errorDetail = responseBody;

      try {
        const errorData = JSON.parse(responseBody) as { error?: string };
        errorDetail = errorData.error ?? responseBody;
      } catch {
        // Use the response body as-is when it is not JSON.
      }

      throw new Error(
        `Google Places details failed (${response.status})${errorDetail ? `: ${errorDetail}` : '.'}`,
      );
    }

    const data = await this.parseJsonResponse<GooglePlace>(response, 'Google Places');
    if (!data || data.id !== placeId) {
      throw new Error('Google Places returned unexpected place details.');
    }

    return data;
  }

  public getPlacePhotoUrl(photoName: string): string {
    const query = new URLSearchParams({ name: photoName });
    return getApiUrl(`${this.baseUrl}/photo?${query.toString()}`);
  }

  public async fetchTransitRoutes(
    request: {
      from: { latitude: number; longitude: number };
      to: { latitude: number; longitude: number };
      fromName?: string;
      toName?: string;
      date: string;
      time: string;
    },
    signal?: AbortSignal,
  ): Promise<TransitRouteOption[]> {
    const response = await fetch(getApiUrl('/api/transit/routes'), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
      signal,
    });

    if (!response.ok) {
      const responseBody = await response.text();
      let errorDetail = responseBody;

      try {
        const errorData = JSON.parse(responseBody) as { error?: string };
        errorDetail = errorData.error ?? responseBody;
      } catch {
        // Use the response body as-is when it is not JSON.
      }

      throw new Error(
        `Transit route search failed (${response.status})${errorDetail ? `: ${errorDetail}` : '.'}`,
      );
    }

    const data = await this.parseJsonResponse<TransitRouteResponse>(response, 'Transit service');
    if (!Array.isArray(data.routes) || data.routes.some((route) =>
      !route
      || !Number.isFinite(route.durationMinutes)
      || route.durationMinutes < 0
      || !Number.isFinite(route.distanceKm)
      || route.distanceKm < 0
      || (route.fareAmount !== undefined && (!Number.isFinite(route.fareAmount) || route.fareAmount < 0))
      || typeof route.mode !== 'string'
      || !Number.isInteger(route.transfers)
      || route.transfers < 0
      || !Array.isArray(route.steps)
      || route.steps.some((step) =>
        !step
        || typeof step.line !== 'string'
        || typeof step.from !== 'string'
        || typeof step.to !== 'string'
        || !Number.isFinite(step.durationMinutes)
        || step.durationMinutes < 0
      )
    )) {
      throw new Error('The transit service returned an unexpected route response.');
    }

    return data.routes;
  }
}

export const api = ApiService.getInstance();
