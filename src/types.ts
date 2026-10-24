export interface Place {
  id: string;
  name: string;
  category: 'Landmark' | 'Restaurant' | 'Mosque' | 'Entertainment' | 'District';
  tags: string[];
  locationName: string;
  city: string;
  imageUrl: string;
  description: string;
  detailedDescription: string;
  estimatedCost: {
    adult: string;
    student: string;
    child: string;
  };
  openingHours: string;
  lastEntry: string;
  priceLevel?: number;
  halalStatus?: 'mentioned' | 'not-listed' | 'not-halal';
  source?: 'foursquare';
}

export interface Activity {
  id: string;
  timeRange: string;
  title: string;
  description: string;
  category: 'Sightseeing' | 'Halal Food' | 'Dining' | 'Prayer' | 'Transit';
  costLabel: string;
  costAmount: number;
  locationName?: string;
  dayNumber?: number;
  transportDistanceKm?: number;
  transportFare?: number;
  transportMode?: string;
  transportEstimateSource?: 'demo' | 'manual';
}

export interface Expense {
  id: string;
  title: string;
  category: BudgetCategory;
  amount: number;
  time: string;
  receiptImage?: string;
}

export type BudgetCategory = 'Food' | 'Public transport' | 'Shopping' | 'Entry ticket';

export type BudgetPlan = Record<BudgetCategory, number>;

export interface DayPassPlan {
  name: string;
  price: string;
  area: string;
  startLocation?: string;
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
