export interface FoursquarePlace {
  fsq_place_id: string;
  name: string;
  categories?: Array<{ name: string }>;
  location?: {
    formatted_address?: string;
    address?: string;
    locality?: string;
    region?: string;
    country?: string;
  };
  price?: number;
  rating?: number;
  description?: string;
  hours?: { display?: string };
  photos?: Array<{ prefix: string; suffix: string }>;
}

interface FoursquareSearchResponse {
  results?: FoursquarePlace[];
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
    near = 'Osaka',
    signal?: AbortSignal,
  ): Promise<FoursquarePlace[]> {
    const params = new URLSearchParams({
      near,
      limit: '30',
      fields: 'fsq_place_id,name,categories,location,price,rating,description,hours,photos',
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
}

export const api = ApiService.getInstance();
