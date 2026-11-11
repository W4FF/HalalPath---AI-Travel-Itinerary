import type { Activity } from '../types';
import { getJapanDateKey } from './prayerTime';
import { addDaysToDate } from './itineraryDate';
import { parseActivityTimeRange } from './itineraryScheduling';

export interface DashboardActivity {
  activity: Activity;
  status: 'Current stop' | 'Next up';
}

function getJapanMinutes(date: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tokyo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === 'hour')?.value);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value);
  return hour * 60 + minute;
}

export function getDashboardActivity(
  activities: Activity[],
  tripStartDate: string,
  now: Date,
): DashboardActivity | null {
  const today = getJapanDateKey(now);
  const nowMinutes = getJapanMinutes(now);
  const datedActivities = activities
    .map((activity) => ({
      activity,
      date: addDaysToDate(tripStartDate, (activity.dayNumber ?? 1) - 1),
      time: parseActivityTimeRange(activity.timeRange),
    }))
    .filter((entry) => entry.time !== null)
    .sort((first, second) =>
      first.date.localeCompare(second.date) || first.time!.start - second.time!.start,
    );

  const currentActivity = datedActivities.find(({ date, time }) =>
    date === today && time!.start <= nowMinutes && nowMinutes < time!.end,
  );
  if (currentActivity) return { activity: currentActivity.activity, status: 'Current stop' };

  const nextActivity = datedActivities.find(({ date, time }) =>
    date > today || (date === today && time!.start > nowMinutes),
  );
  return nextActivity ? { activity: nextActivity.activity, status: 'Next up' } : null;
}
