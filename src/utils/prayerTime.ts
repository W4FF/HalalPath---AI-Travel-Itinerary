export interface PrayerTime {
  name: string;
  time: string;
  emoji: string;
}

export interface NextPrayer {
  name: string;
  time: string;
  secondsLeft: number;
}

const JAPAN_TIME_ZONE = 'Asia/Tokyo';
const JAPAN_UTC_OFFSET_HOURS = 9;
const PRAYER_ORDER = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

function getJapanDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: JAPAN_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);

  return {
    year: Number(parts.find((part) => part.type === 'year')?.value),
    month: Number(parts.find((part) => part.type === 'month')?.value),
    day: Number(parts.find((part) => part.type === 'day')?.value),
  };
}

export function getJapanDateKey(date: Date) {
  const { year, month, day } = getJapanDateParts(date);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatJapanTime(date: Date) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: JAPAN_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export function formatJapanDate(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: JAPAN_TIME_ZONE,
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function getNextPrayer(prayerTimes: PrayerTime[], now: Date): NextPrayer | null {
  const { year, month, day } = getJapanDateParts(now);
  const nowMs = now.getTime();
  const validPrayerTimes = PRAYER_ORDER.flatMap((name) => {
    const prayer = prayerTimes.find((item) => item.name === name);
    const match = prayer?.time.match(/^(\d{1,2}):(\d{2})/);
    if (!prayer || !match) return [];

    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) return [];

    return [{ ...prayer, hours, minutes }];
  });

  for (const prayer of validPrayerTimes) {
    const prayerTimeMs = Date.UTC(
      year,
      month - 1,
      day,
      prayer.hours - JAPAN_UTC_OFFSET_HOURS,
      prayer.minutes,
    );
    if (prayerTimeMs > nowMs) {
      return {
        name: prayer.name,
        time: `${String(prayer.hours).padStart(2, '0')}:${String(prayer.minutes).padStart(2, '0')}`,
        secondsLeft: Math.ceil((prayerTimeMs - nowMs) / 1000),
      };
    }
  }

  const fajr = validPrayerTimes.find((prayer) => prayer.name === 'Fajr');
  if (!fajr) return null;

  const tomorrowFajrMs = Date.UTC(
    year,
    month - 1,
    day + 1,
    fajr.hours - JAPAN_UTC_OFFSET_HOURS,
    fajr.minutes,
  );
  return {
    name: fajr.name,
    time: `${String(fajr.hours).padStart(2, '0')}:${String(fajr.minutes).padStart(2, '0')}`,
    secondsLeft: Math.ceil((tomorrowFajrMs - nowMs) / 1000),
  };
}

export function formatPrayerTime(time: string) {
  const match = time.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return { time: '--:--', period: '' };

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return { time: '--:--', period: '' };

  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 || 12;
  return {
    time: `${String(displayHour).padStart(2, '0')}:${match[2]}`,
    period,
  };
}
