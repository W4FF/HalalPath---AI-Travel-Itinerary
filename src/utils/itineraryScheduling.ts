import type { Activity } from '../types';

export interface ActivityTimeRange {
  start: number;
  end: number;
}

export interface ActivityConflict {
  first: Activity;
  second: Activity;
  splitActivity?: Activity;
  interruptingActivity?: Activity;
}

const JAPAN_CITIES = [
  'Sapporo', 'Sendai', 'Tokyo', 'Yokohama', 'Chiba', 'Nagoya', 'Kyoto',
  'Osaka', 'Kobe', 'Nara', 'Hiroshima', 'Fukuoka', 'Kagoshima', 'Okinawa',
];

export function parseActivityTimeRange(timeRange: string): ActivityTimeRange | null {
  const match = timeRange.match(/^\s*(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\s*$/);
  if (!match) return null;

  const [, startHour, startMinute, endHour, endMinute] = match;
  const start = Number(startHour) * 60 + Number(startMinute);
  const end = Number(endHour) * 60 + Number(endMinute);
  if (
    Number(startHour) > 23
    || Number(startMinute) > 59
    || Number(endHour) > 23
    || Number(endMinute) > 59
    || end <= start
  ) return null;

  return { start, end };
}

export function findActivityConflicts(activities: Activity[]): ActivityConflict[] {
  const conflicts: ActivityConflict[] = [];
  for (let firstIndex = 0; firstIndex < activities.length; firstIndex += 1) {
    const first = activities[firstIndex];
    const firstRange = parseActivityTimeRange(first.timeRange);
    if (!firstRange) continue;

    for (let secondIndex = firstIndex + 1; secondIndex < activities.length; secondIndex += 1) {
      const second = activities[secondIndex];
      const secondRange = parseActivityTimeRange(second.timeRange);
      if (!secondRange || firstRange.start >= secondRange.end || secondRange.start >= firstRange.end) continue;

      const splitActivity = first.category === 'Sightseeing'
        && firstRange.start <= secondRange.start
        && firstRange.end >= secondRange.end
        ? first
        : second.category === 'Sightseeing'
          && secondRange.start <= firstRange.start
          && secondRange.end >= firstRange.end
          ? second
          : undefined;
      const interruptingActivity = splitActivity === first
        ? second
        : splitActivity === second
          ? first
          : undefined;

      conflicts.push({ first, second, splitActivity, interruptingActivity });
    }
  }
  return conflicts;
}

export function splitActivityAroundInterruption(
  activity: Activity,
  interruption: Activity,
  continuationId: string,
): [Activity, Activity] | null {
  const activityRange = parseActivityTimeRange(activity.timeRange);
  const interruptionRange = parseActivityTimeRange(interruption.timeRange);
  if (
    !activityRange
    || !interruptionRange
    || interruptionRange.start <= activityRange.start
    || interruptionRange.end >= activityRange.end
  ) return null;

  const before = {
    ...activity,
    title: `${activity.title} (before ${interruption.title})`,
    timeRange: `${formatMinutes(activityRange.start)} - ${formatMinutes(interruptionRange.start)}`,
  };
  const continuation: Activity = {
    ...activity,
    id: continuationId,
    title: `${activity.title} (after ${interruption.title})`,
    description: `${activity.description} Continued after ${interruption.title}.`,
    timeRange: `${formatMinutes(interruptionRange.end)} - ${formatMinutes(activityRange.end)}`,
    costLabel: 'No additional cost',
    costAmount: 0,
    transportDistanceKm: undefined,
    transportFare: undefined,
    transportDurationMinutes: undefined,
    transportMode: undefined,
    transportRouteSteps: undefined,
    transportRouteOptions: undefined,
    transportEstimateSource: undefined,
  };
  return [before, continuation];
}

export function getPrayerCity(destination: string, activities: Activity[]): string | null {
  const searchableText = `${destination} ${activities.map((activity) =>
    `${activity.locationName ?? ''} ${activity.title}`,
  ).join(' ')}`;
  const match = JAPAN_CITIES.find((city) =>
    new RegExp(`\\b${city}\\b`, 'i').test(searchableText),
  );
  return match ?? null;
}

export function formatMinutes(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
