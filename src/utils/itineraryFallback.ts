import { Activity } from '../types';

interface DestinationPlace {
  title: string;
  description: string;
  category: Activity['category'];
}

interface ItineraryFallbackOptions {
  location?: string;
  availableFrom?: string;
  availableUntil?: string;
  tripDays?: number;
}

const DESTINATION_PLACES: Record<string, DestinationPlace[]> = {
  Tokyo: [
    { title: 'Senso-ji Temple and Asakusa', description: 'Explore one of Tokyo’s best-known temple districts. Check current hours before you go.', category: 'Sightseeing' },
    { title: 'Tokyo Skytree area', description: 'Take in the city views and explore the shops and attractions nearby. Check ticket prices in advance.', category: 'Sightseeing' },
    { title: 'Meiji Shrine', description: 'Take a peaceful walk through the forested grounds near Harajuku.', category: 'Sightseeing' },
    { title: 'Shibuya Crossing and shopping', description: 'See the famous crossing, then browse the surrounding shops and cafés.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
  ],
  Kyoto: [
    { title: 'Fushimi Inari Taisha', description: 'Walk through the famous torii gates. The full mountain route takes a few hours.', category: 'Sightseeing' },
    { title: 'Kiyomizu-dera', description: 'Visit the hillside temple and stroll through the historic streets nearby. Check current hours.', category: 'Sightseeing' },
    { title: 'Arashiyama Bamboo Grove', description: 'Take an early or late walk through the bamboo grove and riverside area.', category: 'Sightseeing' },
    { title: 'Nishiki Market', description: 'Browse Kyoto’s central food market. Ask vendors about ingredients and halal status.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
  ],
  Osaka: [
    { title: 'Osaka Castle Park', description: 'Explore the castle grounds and surrounding park. Check museum hours and entry prices.', category: 'Sightseeing' },
    { title: 'Dotonbori', description: 'See the canal, Glico sign, and lively street-food district. Confirm ingredients before eating.', category: 'Sightseeing' },
    { title: 'Kuromon Market', description: 'Browse Osaka’s popular market and check with vendors about ingredients and halal status.', category: 'Sightseeing' },
    { title: 'Umeda Sky Building', description: 'Take in the city views from the observatory. Check ticket prices before visiting.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
  ],
  Nara: [
    { title: 'Nara Park', description: 'Walk through the park and see its famous free-roaming deer.', category: 'Sightseeing' },
    { title: 'Todai-ji Temple', description: 'Visit the Great Buddha Hall. Check current opening hours and entry prices.', category: 'Sightseeing' },
    { title: 'Kasuga Taisha', description: 'Explore the shrine and its lantern-lined paths in the forest.', category: 'Sightseeing' },
    { title: 'Naramachi historic district', description: 'Wander through the old merchant district and browse its small shops.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
  ],
  Hokkaido: [
    { title: 'Odori Park', description: 'Take a relaxing walk through the green space in central Sapporo.', category: 'Sightseeing' },
    { title: 'Sapporo Clock Tower', description: 'See one of Sapporo’s best-known historic landmarks. Check current opening hours.', category: 'Sightseeing' },
    { title: 'Sapporo TV Tower', description: 'Get a view across Odori Park and the city. Check ticket prices before visiting.', category: 'Sightseeing' },
    { title: 'Tanukikoji Shopping Street', description: 'Browse the covered shopping arcade in central Sapporo.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
  ],
  Okinawa: [
    { title: 'Shurijo Castle Park', description: 'Explore the historic castle park and learn about Ryukyu history. Check access and hours.', category: 'Sightseeing' },
    { title: 'Kokusai-dori', description: 'Browse Naha’s main shopping street and nearby side streets.', category: 'Sightseeing' },
    { title: 'Okinawa Prefectural Museum', description: 'Learn about Okinawan history and culture. Check current exhibits and hours.', category: 'Sightseeing' },
    { title: 'Naminoue Beach', description: 'Take a break by the water near central Naha. Check local conditions before swimming.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
  ],
  Hiroshima: [
    { title: 'Peace Memorial Park', description: 'Walk through the memorial grounds and reflect at the cenotaph.', category: 'Sightseeing' },
    { title: 'Atomic Bomb Dome', description: 'See the historic building beside the Motoyasu River.', category: 'Sightseeing' },
    { title: 'Hiroshima Peace Memorial Museum', description: 'Visit the museum and allow time for the exhibits. Check current hours.', category: 'Sightseeing' },
    { title: 'Shukkeien Garden', description: 'Take a quiet walk through this traditional Japanese garden.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
  ],
  Fukuoka: [
    { title: 'Ohori Park', description: 'Walk around the lake and enjoy a quieter break in the city.', category: 'Sightseeing' },
    { title: 'Kushida Shrine', description: 'Visit one of Hakata’s best-known shrines and its historic grounds.', category: 'Sightseeing' },
    { title: 'Canal City Hakata', description: 'Browse the shops and restaurants in this large city-center complex.', category: 'Sightseeing' },
    { title: 'Fukuoka Tower', description: 'See the city and coastline from the observation deck. Check ticket prices.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
  ],
};

const DEFAULT_PLACES = DESTINATION_PLACES.Tokyo;
let fallbackPlanSequence = 0;

const GENERIC_PLACES: DestinationPlace[] = [
  { title: 'Explore a well-known local landmark', description: 'Look up a popular landmark near your destination and check its hours before setting out.', category: 'Sightseeing' },
  { title: 'Take a walk through a local garden or park', description: 'Find a nearby public garden or park for a relaxed break.', category: 'Sightseeing' },
  { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
  { title: 'Browse the local shopping area', description: 'Look for a nearby shopping street or market and check its opening hours.', category: 'Sightseeing' },
  { title: 'Visit a local museum or cultural site', description: 'Check current exhibits, opening hours, and entry prices before visiting.', category: 'Sightseeing' },
];

function getLocation(options: ItineraryFallbackOptions, message: string): string {
  const knownCities = Object.keys(DESTINATION_PLACES);
  const searchedText = `${options.location ?? ''} ${message}`.toLowerCase();
  const knownCity = knownCities.find((city) => searchedText.includes(city.toLowerCase()));
  if (knownCity) return knownCity;
  return options.location?.split(',')[0].trim() || 'Japan';
}

function parseTime(value: string | undefined, defaultMinutes: number): number {
  const match = value?.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return defaultMinutes;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours <= 23 && minutes <= 59 ? hours * 60 + minutes : defaultMinutes;
}

function formatTime(totalMinutes: number): string {
  const safeMinutes = Math.min(23 * 60 + 59, Math.max(0, totalMinutes));
  return `${String(Math.floor(safeMinutes / 60)).padStart(2, '0')}:${String(safeMinutes % 60).padStart(2, '0')}`;
}

export function createLocalItineraryFallback(
  message: string,
  options: ItineraryFallbackOptions = {},
): Activity[] {
  const location = getLocation(options, message);
  const locationSearch = (options.location ?? '').toLowerCase();
  const selectedLocations = Object.keys(DESTINATION_PLACES)
    .filter((item) => locationSearch.includes(item.toLowerCase()));
  const planLocations = selectedLocations.length > 1
    ? [...new Set(selectedLocations)]
    : [location];
  const places = DESTINATION_PLACES[location] ?? (location === 'Japan' ? DEFAULT_PLACES : GENERIC_PLACES);
  const lowerMessage = message.toLowerCase();
  const rankedPlaces = [...places].sort((first, second) => {
    const preference = lowerMessage.includes('halal') || lowerMessage.includes('food')
      ? 'food'
      : lowerMessage.includes('shop')
        ? 'shop'
        : lowerMessage.includes('sightseeing') || lowerMessage.includes('famous')
          ? 'sightseeing'
          : '';
    const score = (place: DestinationPlace) => (
      preference === 'food' && place.category === 'Halal Food'
      || preference === 'shop' && /shop|market/i.test(`${place.title} ${place.description}`)
      || preference === 'sightseeing' && place.category === 'Sightseeing'
    );
    return Number(score(second)) - Number(score(first));
  });
  const requestedDays = Number.isInteger(options.tripDays) && (options.tripDays ?? 0) > 0
    ? Math.min(options.tripDays ?? 1, 30)
    : 1;
  const count = requestedDays === 1 ? 3 : Math.min(5, requestedDays * 2);
  const selectedPlaces = rankedPlaces.slice(0, count);
  const lateStart = lowerMessage.includes('late start');
  const startTime = Math.max(
    parseTime(options.availableFrom, lateStart ? 11 * 60 : 9 * 60),
    lateStart ? 11 * 60 : 0,
  );
  const endTime = Math.max(startTime + 90, parseTime(options.availableUntil, 18 * 60));
  const planId = `${Date.now()}-${++fallbackPlanSequence}`;
  const dayCounts = new Map<number, number>();
  const activities = selectedPlaces.map((place, index) => {
    const locationIndex = Math.min(
      Math.floor(index * planLocations.length / selectedPlaces.length),
      planLocations.length - 1,
    );
    const activityIndexForLocation = selectedPlaces
      .slice(0, index)
      .filter((_, priorIndex) => Math.min(
        Math.floor(priorIndex * planLocations.length / selectedPlaces.length),
        planLocations.length - 1,
      ) === locationIndex)
      .length;
    const activityLocation = planLocations[locationIndex];
    const locationPlaces = DESTINATION_PLACES[activityLocation] ?? places;
    const activityPlace = locationPlaces[activityIndexForLocation % locationPlaces.length] ?? place;
    const dayNumber = Math.min(Math.floor(index * requestedDays / selectedPlaces.length) + 1, requestedDays);
    const activityIndexForDay = dayCounts.get(dayNumber) ?? 0;
    dayCounts.set(dayNumber, activityIndexForDay + 1);
    const availableMinutes = Math.max(90, endTime - startTime);
    const slotsPerDay = Math.ceil(selectedPlaces.length / requestedDays);
    const slotDuration = Math.max(90, Math.floor(availableMinutes / slotsPerDay));
    const slotStart = Math.min(startTime + activityIndexForDay * slotDuration, endTime - 60);
    const slotEnd = Math.min(slotStart + 90, endTime);

    return {
      id: `sample-${activityLocation.toLowerCase()}-${planId}-${index + 1}`,
      title: activityPlace.title,
      description: activityPlace.description,
      category: activityPlace.category,
      timeRange: `${formatTime(slotStart)} - ${formatTime(Math.max(slotStart + 30, slotEnd))}`,
      costLabel: 'Check venue',
      costAmount: 0,
      locationName: `${activityLocation}, Japan`,
      dayNumber,
    };
  });

  return activities;
}

export function createLocalFallbackReply(location: string): string {
  const destination = getLocation({ location }, '');
  return `Gemini’s taking a breather, so here’s a starter plan for ${destination}. These are general ideas, not live-checked recommendations—double-check opening times, prices, and halal status before you go.`;
}
