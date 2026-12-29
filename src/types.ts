export interface Place {
  id: string;
  name: string;
  japaneseName?: string;
  category: 'Landmark' | 'Restaurant' | 'Mosque' | 'Entertainment' | 'District';
  tags: string[];
  locationName: string;
  latitude?: number;
  longitude?: number;
  city: string;
  imageUrl?: string;
  imageAttributions?: Array<{ displayName?: string; uri?: string }>;
  googleMapsUri?: string;
  websiteUrl?: string;
  description: string;
  detailedDescription: string;
  estimatedCost: {
    adult: string;
    student: string;
    child: string;
  };
  openingHours: string;
  isOpenNow?: boolean;
  lastEntry: string;
  priceLevel?: number;
  googlePriceRange?: {
    minimum: number;
    maximum: number;
    currencyCode: string;
  };
  budgetEstimateAmount?: number;
  budgetEstimateRange?: {
    minimum: number;
    maximum: number;
  };
  budgetEstimateSource?: 'google-price-level' | 'google-price-range' | 'foursquare-price-level' | 'manual';
  budgetEstimatePriceLevel?: number;
  halalStatus?: 'mentioned' | 'not-listed' | 'not-halal';
  source?: 'google' | 'foursquare';
}

export interface Activity {
  id: string;
  timeRange: string;
  title: string;
  description: string;
  category: 'Sightseeing' | 'Halal Food' | 'Dining' | 'Shopping' | 'Prayer' | 'Transit';
  fixedTime?: boolean;
  costLabel: string;
  costAmount: number;
  locationName?: string;
  sourceUrl?: string;
  latitude?: number;
  longitude?: number;
  dayNumber?: number;
  transportDistanceKm?: number;
  transportFare?: number;
  transportDurationMinutes?: number;
  transportMode?: string;
  transportRouteSteps?: Array<{
    line: string;
    from: string;
    to: string;
    durationMinutes: number;
    departureTime?: string;
    arrivalTime?: string;
    fromLatitude?: number;
    fromLongitude?: number;
    toLatitude?: number;
    toLongitude?: number;
  }>;
  transportRouteOptions?: TransitRouteOption[];
  transportEstimateSource?: 'demo' | 'manual' | 'otp' | 'google-routes' | 'google-directions';
}

export interface SavedTrip {
  id: string;
  destination: string;
  startDate: string;
  endDate: string;
  dayCount: number;
  activities: Activity[];
  transitOrigins: Record<number, TransitOrigin>;
  savedAt: string;
}

export interface TransitRouteOption {
  durationMinutes: number;
  distanceKm: number;
  fareAmount?: number;
  mode: string;
  transfers: number;
  steps: Array<{
    line: string;
    from: string;
    to: string;
    durationMinutes: number;
    departureTime?: string;
    arrivalTime?: string;
    fromLatitude?: number;
    fromLongitude?: number;
    toLatitude?: number;
    toLongitude?: number;
  }>;
}

export interface Expense {
  id: string;
  title: string;
  category: BudgetCategory;
  amount: number;
  time: string;
  date?: string;
  activityId?: string;
  receiptImage?: string;
}

export type BudgetCategory = 'Food' | 'Public transport' | 'Shopping' | 'Entry ticket';

export type BudgetPlan = Record<BudgetCategory, number>;

export type BudgetStatus = 'under' | 'over';

export type SpendStatus = 'safe' | 'near-limit' | 'over';

export interface BudgetMetric {
  targetCap: number;
  plannedTotal: number;
  actualTotal: number;
  planVariance: number;
  spendVariance: number;
  planStatus: BudgetStatus;
  spendStatus: SpendStatus;
  spendPercent: number;
}

export interface BudgetSummary {
  targetCap: BudgetPlan;
  targetTotal: number;
  planned: BudgetPlan;
  plannedTotal: number;
  actual: BudgetPlan;
  actualTotal: number;
  planVariance: number;
  spendVariance: number;
  planStatus: BudgetStatus;
  spendStatus: SpendStatus;
  categories: Record<BudgetCategory, BudgetMetric>;
}

export interface TransitOrigin {
  name: string;
  latitude?: number;
  longitude?: number;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  suggestedPlan?: {
    morning: { title: string; desc: string; time: string };
    lunch: { title: string; desc: string; time: string };
    afternoon: { title: string; desc: string; time: string };
    prayer: { title: string; desc: string; time: string };
  };
}

export interface PrayerTime {
  name: string;
  time: string;
  iconName: string;
  upcoming?: boolean;
  isSunrise?: boolean;
}
