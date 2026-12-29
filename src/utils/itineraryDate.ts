import { formatJapanTime, getJapanDateKey } from './prayerTime';

export function getTodayDateString(): string {
  const today = new Date();
  return formatDateString(today);
}

export function isJapanTimeWindowExpired(dateString: string, endTime: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString) || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(endTime)) {
    return false;
  }
  if (dateString !== getJapanDateKey(now)) return false;

  const endMinutes = Number(endTime.slice(0, 2)) * 60 + Number(endTime.slice(3));
  const [hours, minutes] = formatJapanTime(now).split(':').map(Number);
  return endMinutes <= hours * 60 + minutes;
}

export function isDateString(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

export function addDaysToDate(dateString: string, days: number): string {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

export function getDayNumberForDate(dateString: string, tripStartDate: string): number {
  const [year, month, day] = dateString.split('-').map(Number);
  const [startYear, startMonth, startDay] = tripStartDate.split('-').map(Number);
  const date = Date.UTC(year, month - 1, day);
  const startDate = Date.UTC(startYear, startMonth - 1, startDay);
  return Math.floor((date - startDate) / 86_400_000) + 1;
}

export function formatDateString(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function formatTripDate(dateString: string): string {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
