import type { Activity } from '../types';
import { parseActivityTimeRange } from './itineraryScheduling';

export interface PrayerTimeRecommendation {
  name: string;
  time: string;
}

export function getPrayerNearNow(
  prayers: PrayerTimeRecommendation[],
  now: Date,
  itineraryDate: string,
  currentDate: string,
): PrayerTimeRecommendation | null {
  if (itineraryDate !== currentDate) return null;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  return prayers.find(({ time }) => {
    const match = time.match(/^(\d{2}):(\d{2})$/);
    if (!match) return false;
    const prayerMinutes = Number(match[1]) * 60 + Number(match[2]);
    return prayerMinutes - currentMinutes >= -15 && prayerMinutes - currentMinutes <= 30;
  }) ?? null;
}

export function countStopsSinceLastMeal(activities: Activity[], currentMinutes: number): number {
  const completedActivities = activities
    .map((activity) => {
      const timeRange = parseActivityTimeRange(activity.timeRange);
      if (!timeRange || timeRange.end > currentMinutes) return null;
      return { activity, start: timeRange.start };
    })
    .filter((entry): entry is { activity: Activity; start: number } => entry !== null)
    .sort((first, second) => first.start - second.start);

  let stopsSinceMeal = 0;
  for (const { activity } of completedActivities) {
    if (activity.category === 'Dining' || activity.category === 'Halal Food') {
      stopsSinceMeal = 0;
    } else if (activity.category !== 'Transit') {
      stopsSinceMeal += 1;
    }
  }
  return stopsSinceMeal;
}

export function sortPlacesByDistance<T extends {
  location?: { latitude?: number; longitude?: number };
}>(
  places: T[],
  latitude: number,
  longitude: number,
): T[] {
  const distanceRadians = (place: T) => {
    const placeLatitude = place.location?.latitude;
    const placeLongitude = place.location?.longitude;
    if (typeof placeLatitude !== 'number' || typeof placeLongitude !== 'number') {
      return Number.POSITIVE_INFINITY;
    }
    const toRadians = (degrees: number) => degrees * Math.PI / 180;
    const latitudeDelta = toRadians(placeLatitude - latitude);
    const longitudeDelta = toRadians(placeLongitude - longitude);
    const firstLatitude = toRadians(latitude);
    const secondLatitude = toRadians(placeLatitude);
    const haversine = Math.sin(latitudeDelta / 2) ** 2
      + Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(longitudeDelta / 2) ** 2;
    return 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
  };
  return places
    .filter((place) => Number.isFinite(place.location?.latitude) && Number.isFinite(place.location?.longitude))
    .sort((first, second) => distanceRadians(first) - distanceRadians(second));
}
