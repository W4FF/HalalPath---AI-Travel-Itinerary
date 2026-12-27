import { Activity, Expense, PrayerTime } from './types';

export const INITIAL_ITINERARY: Activity[] = [
  {
    id: 'act-1',
    timeRange: '09:00 - 11:30',
    title: 'Osaka Castle',
    description: 'Explore the historic grounds and museum with its rich samurai history.',
    category: 'Sightseeing',
    costLabel: '¥600 Entry',
    costAmount: 600
  },
  {
    id: 'act-2',
    timeRange: '12:00 - 13:15',
    title: 'Matsuri Restaurant',
    description: 'Pre-booked. Trying the famous certified Halal Takoyaki and fresh Okonomiyaki.',
    category: 'Halal Food',
    costLabel: '¥2,500 Est.',
    costAmount: 2500
  },
  {
    id: 'act-3',
    timeRange: '13:45 - 14:30',
    title: 'Namba Mosque',
    description: 'Perform Zuhr and Asr prayers in congregation. Located on the 5th floor.',
    category: 'Prayer',
    costLabel: 'Free',
    costAmount: 0
  }
];

export const INITIAL_EXPENSES: Expense[] = [
  {
    id: 'exp-1',
    title: 'Halal Ramen Lunch',
    category: 'Food',
    amount: 3500,
    time: '1:20 PM'
  },
  {
    id: 'exp-2',
    title: 'Subway Day Pass',
    category: 'Public transport',
    amount: 1200,
    time: '10:15 AM'
  },
  {
    id: 'exp-3',
    title: 'Entry: Gion Museum',
    category: 'Entry ticket',
    amount: 1500,
    time: '3:45 PM'
  }
];

export const PRAYER_SCHEDULE: PrayerTime[] = [
  { name: 'Fajr', time: '05:12 AM', iconName: 'wb_twilight' },
  { name: 'Sunrise', time: '06:45 AM', iconName: 'light_mode', isSunrise: true },
  { name: 'Dhuhr', time: '12:42 PM', iconName: 'sunny', upcoming: true },
  { name: 'Asr', time: '02:58 PM', iconName: 'partly_cloudy_day' },
  { name: 'Maghrib', time: '04:35 PM', iconName: 'wb_sunny' },
  { name: 'Isha', time: '06:05 PM', iconName: 'bedtime' }
];
