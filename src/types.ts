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
}

export interface Expense {
  id: string;
  title: string;
  category: 'Dining' | 'Transport' | 'Sightseeing' | 'Stay';
  amount: number;
  time: string;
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
