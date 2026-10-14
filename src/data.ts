import { Place, Activity, Expense, PrayerTime } from './types';

export const PLACES: Place[] = [
  {
    id: 'osaka-castle',
    name: 'Osaka Castle',
    category: 'Landmark',
    tags: ['HALAL CERTIFIED', 'PRAYER SPACE NEARBY'],
    locationName: 'Chuo Ward, Osaka, Japan',
    city: 'Osaka',
    imageUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBdVmGMn2zA0TRIepECnolQBGei3F-RjfJLXOXyQyGNTp97ZDgQBy94DBKXQA_LJaVJdRIHcxkb-DE5L6o-QbGFq_0Zn_WkY7e2stLWfU3DDtnCsWqQFEZTJoOmei7bX_pVu_h0GwKwhUY5c95zkgjSNj_ZGlqiwdLREJSG4TyAVvuQYT-QzMiKRMZwzKJrU-yXa7hN6nNkJisUUqBN9EneQ4AV8vnYvvBqp0syfMNsUMdDLoo34F72RDlFQmcpFmRb1K7WCbzMwCxp',
    description: 'A breathtaking view of Osaka Castle, surrounded by cherry blossoms in full bloom. The sky is painted with warm orange and pink hues, contrasting beautifully with the castle\'s traditional Japanese architecture.',
    detailedDescription: 'Osaka Castle is one of Japan\'s most famous landmarks and played a major role in the unification of Japan during the sixteenth century of the Azuchi-Momoyama period. The castle grounds, which occupy approximately two square kilometers, are a popular spot during the cherry blossom season. The main tower is surrounded by secondary citadels, gates, turrets, impressive stone walls, and moats.\n\nFor Muslim travelers, the castle provides a serene environment with nearby Halal-certified dining options and a prayer room located within a 10-minute walk at the local tourist center.',
    estimatedCost: {
      adult: '¥600',
      student: '¥400',
      child: 'Free'
    },
    openingHours: '09:00 - 17:00',
    lastEntry: '16:30'
  },
  {
    id: 'dotonbori',
    name: 'Dotonbori',
    category: 'District',
    tags: ['Halal Options', 'Street Food'],
    locationName: 'Namba, Osaka, Japan',
    city: 'Osaka',
    imageUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCg07hmAeSukfXO5dQD1xVCZJI6umLNi2Rp7HkPZneufvucCMNC_xgbwu4ogACfZrMVH6c3LT955XcScLgediA3GSUX2zK_FtQz-J9jRLkaXfXmRe2LJE79UukTSOrjLXu1kimGMg2EDa3FV5rKgkrmJSH-hurCtOcj8MqSMfdNjN0QYk5AramiYsQi3lYxb4zSoQ0v72ceoSizIin1qNOdfXvEhz_YJ6ViqaVL_ITmMdzcV0-IIH2E0ckZQP8Sd3Qh0RDkC6T3s6kr',
    description: 'Vibrant neon lights of Dotonbori district in Osaka at night, reflecting on the canal waters. The iconic Glico running man sign is visible in the background.',
    detailedDescription: 'Dotonbori is one of the principal tourist destinations in Osaka, running along the Dotonbori canal. It is a popular shopping and entertainment district and is also known for its food culture. There are several certified Halal restaurants serving authentic ramen, kebab, and kobe beef here.',
    estimatedCost: {
      adult: 'Free Entry',
      student: 'Free Entry',
      child: 'Free Entry'
    },
    openingHours: 'Open 24 Hours',
    lastEntry: 'N/A'
  },
  {
    id: 'universal-studios',
    name: 'Universal Studios Japan',
    category: 'Entertainment',
    tags: ['Prayer Room Available', 'Kids Friendly'],
    locationName: 'Konohana Ward, Osaka, Japan',
    city: 'Osaka',
    imageUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAP06KwTnlq-ZdeTkr93G10iBEgj2ycGL1odiGLAM1SWoupLJ0-tgMmG-5T9AF-VtgNghXjN6AlScTXulqYsIfnkHFavmkpvSK6Wh3fBgUAP8dY1CduNg8_ZG-51FCad26Ta1OmHjMbaBWfG7QBy_llDxzKSR4qRcez3Xl-kseXu80P6B55gcou_6KYHcXYl_oAmVJYfmVDWLa7ZMGVp9gyKNo_TgliQcdINhQZRKtnUK087as0Vpdy7Al8jaWanhSZxkP3hXwq4i3j',
    description: 'The iconic globe at the entrance of Universal Studios Japan on a bright sunny day. Families and friends walking towards the entrance, conveying excitement.',
    detailedDescription: 'Universal Studios Japan (USJ) was the first theme park under the Universal Studios brand to be built in Asia. It features world-class amusement rides, interactive shows, and wonderful environments. For Muslim visitors, guest services can arrange access to a dedicated prayer space on demand.',
    estimatedCost: {
      adult: '¥8,600',
      student: '¥7,800',
      child: '¥5,600'
    },
    openingHours: '09:00 - 20:00',
    lastEntry: '19:00'
  }
];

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
    category: 'Dining',
    amount: 3500,
    time: '1:20 PM'
  },
  {
    id: 'exp-2',
    title: 'Subway Day Pass',
    category: 'Transport',
    amount: 1200,
    time: '10:15 AM'
  },
  {
    id: 'exp-3',
    title: 'Entry: Gion Museum',
    category: 'Sightseeing',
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

export const CHEAPER_ALTERNATIVES = [
  {
    id: 'alt-1',
    name: 'Halal Bento Corner',
    originalCost: 8500,
    alternativeCost: 1200,
    savings: 7300,
    tags: ['Quick Pick', 'Fresh Daily'],
    description: 'Swapping to one of these options will save you an average of ¥7,000, which can be reallocated to your Nara Day Trip or Souvenir fund.'
  },
  {
    id: 'alt-2',
    name: 'Street Food Stall',
    originalCost: 8500,
    alternativeCost: 800,
    savings: 7700,
    tags: ['Authentic', 'Local Favorite'],
    description: 'Delicious halal-certified yakitori skewers and street snacks at the food alley.'
  }
];
