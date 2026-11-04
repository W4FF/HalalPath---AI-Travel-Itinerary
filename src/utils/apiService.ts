export interface FoursquarePlace {
  fsq_place_id: string;
  name: string;
  categories?: Array<{ name: string }>;
  geocodes?: {
    main?: {
      latitude?: number;
      longitude?: number;
    };
  };
  location?: {
    formatted_address?: string;
    address?: string;
    locality?: string;
    region?: string;
    country?: string;
  };
}

interface FoursquareSearchResponse {
  results?: FoursquarePlace[];
}

export interface TransitRouteOption {
  durationMinutes: number;
  distanceKm: number;
  fareAmount?: number;
  mode: string;
  transfers: number;
}

interface TransitRouteResponse {
  routes?: TransitRouteOption[];
}

class ApiService {
  private static instance: ApiService;

  private readonly baseUrl = '/api/foursquare/places/search';

  private constructor() {}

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
  ): Promise<FoursquarePlace[]> {
    const params = new URLSearchParams({
      near,
      limit: '10',
      fields: 'fsq_place_id,name,categories,location',
    });
    if (query.trim()) params.set('query', query.trim());

    const response = await fetch(`${this.baseUrl}?${params.toString()}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal,
    });

    if (!response.ok) {
      const responseBody = await response.text();
      let errorDetail = responseBody;

      try {
        const errorData = JSON.parse(responseBody) as { message?: string; error?: string };
        errorDetail = errorData.message ?? errorData.error ?? responseBody;
      } catch {
        // Use the response body as-is when it is not JSON.
      }

      throw new Error(
        `Foursquare place search failed (${response.status})${errorDetail ? `: ${errorDetail}` : '.'}`,
      );
    }

    const data = (await response.json()) as FoursquareSearchResponse;
    if (!Array.isArray(data.results)) {
      throw new Error('Foursquare returned an unexpected place search response.');
    }

    return data.results;
  }

  public async fetchPlacePriceLevel(
    placeId: string,
    signal?: AbortSignal,
  ): Promise<number | null> {
    const params = new URLSearchParams({ fields: 'price' });
    const response = await fetch(
      `/api/foursquare/places/${encodeURIComponent(placeId)}?${params.toString()}`,
      {
        headers: { Accept: 'application/json' },
        signal,
      },
    );

    if (!response.ok) {
      const responseBody = await response.text();
      let errorDetail = responseBody;

      try {
        const errorData = JSON.parse(responseBody) as { message?: string; error?: string };
        errorDetail = errorData.message ?? errorData.error ?? responseBody;
      } catch {
        // Use the response body as-is when it is not JSON.
      }

      throw new Error(
        `Foursquare price tier lookup failed (${response.status})${errorDetail ? `: ${errorDetail}` : '.'}`,
      );
    }

    const data = (await response.json()) as { price?: unknown };
    if (data.price === undefined || data.price === null) return null;
    if (typeof data.price !== 'number' || !Number.isInteger(data.price) || data.price < 1 || data.price > 4) {
      throw new Error('Foursquare returned an unexpected price tier.');
    }

    return data.price;
  }

  public async fetchTransitRoutes(
    request: {
      from: { latitude: number; longitude: number };
      to: { latitude: number; longitude: number };
      date: string;
      time: string;
    },
    signal?: AbortSignal,
  ): Promise<TransitRouteOption[]> {
    const response = await fetch('/api/transit/routes', {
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

    const data = (await response.json()) as TransitRouteResponse;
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
    )) {
      throw new Error('The transit service returned an unexpected route response.');
    }

    return data.routes;
  }
}

export const api = ApiService.getInstance();
