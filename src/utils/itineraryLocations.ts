import type { Activity } from '../types';
import { api } from './apiService';

function normalizePlaceName(value: string): string {
  return value.toLocaleLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff]/g, '');
}

export async function resolveActivityLocation(activity: Activity, region: string): Promise<Activity> {
  if (
    Number.isFinite(activity.latitude)
    && Number.isFinite(activity.longitude)
    && activity.latitude! >= -90
    && activity.latitude! <= 90
    && activity.longitude! >= -180
    && activity.longitude! <= 180
  ) return activity;

  const places = await api.fetchPlaces(
    activity.title,
    `${region}, Japan`,
    AbortSignal.timeout(17_000),
  );
  const targetName = normalizePlaceName(activity.title);
  const place = places
    .map((candidate) => ({
      candidate,
      name: normalizePlaceName(candidate.displayName?.text ?? ''),
    }))
    .filter(({ candidate, name }) =>
      Number.isFinite(candidate.location?.latitude)
      && Number.isFinite(candidate.location?.longitude)
      && name
      && (
        name === targetName
        || (targetName.length >= 5 && name.includes(targetName))
        || (name.length >= 5 && targetName.includes(name))
      ),
    )
    .sort((first, second) => Number(second.name === targetName) - Number(first.name === targetName))[0]?.candidate;

  if (!place?.location) return activity;
  return {
    ...activity,
    locationName: [place.displayName?.text, place.formattedAddress]
      .filter(Boolean)
      .join(', ') || `${region}, Japan`,
    latitude: place.location.latitude,
    longitude: place.location.longitude,
  };
}

export async function resolveActivityLocations(
  activities: Activity[],
  getRegion: (activity: Activity, index: number) => string,
  onLookupError: (error: unknown, activity: Activity) => void,
): Promise<Activity[]> {
  const resolvedActivities = [...activities];
  let nextIndex = 0;
  const resolveNext = async () => {
    while (nextIndex < activities.length) {
      const index = nextIndex;
      nextIndex += 1;
      const activity = activities[index];
      try {
        resolvedActivities[index] = await resolveActivityLocation(activity, getRegion(activity, index));
      } catch (error) {
        onLookupError(error, activity);
      }
    }
  };

  await Promise.all(Array.from(
    { length: Math.min(4, activities.length) },
    () => resolveNext(),
  ));
  return resolvedActivities;
}
