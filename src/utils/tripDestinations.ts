export const JAPAN_DESTINATIONS = [
  'Tokyo',
  'Kyoto',
  'Osaka',
  'Nara',
  'Hokkaido',
  'Okinawa',
  'Hiroshima',
  'Fukuoka',
  'Sapporo',
];

export function splitTripDestinations(value: string): string[] {
  const destinations = (value.includes(' · ') ? value.split(' · ') : value.split(','))
    .map((destination) => destination.trim())
    .filter(Boolean);
  return [...new Set(destinations)];
}
