import type { Activity } from '../types';
import { addDaysToDate } from './itineraryDate';

export interface FallbackPlace {
  id: string;
  region: string;
  title: string;
  area: string;
  category: Activity['category'];
  keywords: string[];
  durationMinutes: number;
  estimatedCost: number;
  sourceUrl: string;
}

export interface FallbackPlannerRequest {
  regions: string[];
  keywords: string[];
  budget: number;
  availableFrom: string;
  availableUntil: string;
  days: number;
  startDate?: string;
  maxActivitiesPerDay: number;
}

export interface FallbackPlan {
  activities: Activity[];
  explanation: string;
}

export type AiFallbackResult<T> =
  | { kind: 'ai'; result: T }
  | { kind: 'fallback'; reason: string; plan: FallbackPlan };

const REGION_SOURCES: Record<string, string> = {
  Tokyo: 'https://www.gotokyo.org/en/spot/',
  Kyoto: 'https://kyoto.travel/en/',
  Osaka: 'https://osaka-info.jp/en/',
  Nara: 'https://www.visitnara.jp/',
  Hokkaido: 'https://www.visit-hokkaido.jp/en/',
  Okinawa: 'https://visitokinawajapan.com/',
  Hiroshima: 'https://dive-hiroshima.com/en/',
  Fukuoka: 'https://www.crossroadfukuoka.jp/en/',
  Sapporo: 'https://www.sapporo.travel/en/spot/',
};

function place(
  region: string,
  id: string,
  title: string,
  area: string,
  category: Activity['category'],
  keywords: string[],
  durationMinutes: number,
  estimatedCost: number,
  sourceUrl = REGION_SOURCES[region],
): FallbackPlace {
  return { id, region, title, area, category, keywords, durationMinutes, estimatedCost, sourceUrl };
}

export const FALLBACK_PLACES: FallbackPlace[] = [
  place('Tokyo', 'tokyo-sensoji', 'Senso-ji Temple', 'Asakusa', 'Sightseeing', ['sightseeing', 'culture', 'famous spots', 'easy pace'], 75, 0),
  place('Tokyo', 'tokyo-ueno', 'Ueno Park', 'Ueno', 'Sightseeing', ['sightseeing', 'nature', 'easy pace'], 75, 0),
  place('Tokyo', 'tokyo-shibuya', 'Shibuya Crossing', 'Shibuya', 'Sightseeing', ['sightseeing', 'shopping', 'culture', 'famous spots', 'easy pace'], 60, 0, 'https://www.gotokyo.org/en/destinations/western-tokyo/shibuya/index.html'),
  place('Tokyo', 'tokyo-meiji', 'Meiji Jingu Shrine', 'Harajuku', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'easy pace'], 75, 0),
  place('Tokyo', 'tokyo-nakamise', 'Nakamise Shopping Street', 'Asakusa', 'Shopping', ['sightseeing', 'shopping', 'culture'], 60, 0),
  place('Tokyo', 'tokyo-camii', 'Tokyo Camii', 'Yoyogi-Uehara', 'Prayer', ['prayer', 'culture'], 45, 0, 'https://www.tokyocamii.org/'),
  place('Tokyo', 'tokyo-naritaya', 'Naritaya Asakusa', 'Asakusa', 'Halal Food', ['halal food', 'halal-friendly food', 'food', 'dining'], 60, 1500, 'https://www.google.com/maps/search/?api=1&query=Naritaya+Asakusa'),
  place('Tokyo', 'tokyo-ayamya', 'Ayam-Ya Okachimachi', 'Okachimachi', 'Halal Food', ['halal food', 'halal-friendly food', 'food', 'dining'], 60, 1500, 'https://www.google.com/maps/search/?api=1&query=Ayam-Ya+Okachimachi'),
  place('Kyoto', 'kyoto-fushimi', 'Fushimi Inari Taisha', 'Fushimi', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'famous spots', 'easy pace'], 90, 0),
  place('Kyoto', 'kyoto-kiyomizu', 'Kiyomizu-dera Temple', 'Higashiyama', 'Sightseeing', ['sightseeing', 'culture', 'famous spots'], 90, 500),
  place('Kyoto', 'kyoto-arashiyama', 'Arashiyama Bamboo Grove', 'Arashiyama', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'easy pace'], 75, 0),
  place('Kyoto', 'kyoto-nishiki', 'Nishiki Market', 'Central Kyoto', 'Shopping', ['sightseeing', 'shopping', 'food', 'culture'], 60, 0),
  place('Kyoto', 'kyoto-mosque', 'Kyoto Mosque', 'Minami-ku', 'Prayer', ['prayer', 'culture'], 45, 0, 'https://www.google.com/maps/search/?api=1&query=Kyoto+Mosque'),
  place('Kyoto', 'kyoto-ayamya', 'Ayam-Ya Kyoto', 'Central Kyoto', 'Halal Food', ['halal food', 'halal-friendly food', 'food', 'dining'], 60, 1500, 'https://www.google.com/maps/search/?api=1&query=Ayam-Ya+Kyoto'),
  place('Osaka', 'osaka-castle', 'Osaka Castle Park', 'Chuo-ku', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'famous spots', 'easy pace'], 90, 0),
  place('Osaka', 'osaka-dotonbori', 'Dotonbori', 'Namba', 'Sightseeing', ['sightseeing', 'shopping', 'food', 'culture', 'famous spots'], 75, 0),
  place('Osaka', 'osaka-kuromon', 'Kuromon Ichiba Market', 'Namba', 'Shopping', ['sightseeing', 'shopping', 'food', 'culture'], 60, 0),
  place('Osaka', 'osaka-namba-masjid', 'Osaka Masjid', 'Naniwa-ku', 'Prayer', ['prayer', 'culture'], 45, 0, 'https://osakamasjid.org/'),
  place('Osaka', 'osaka-matsuri', 'Matsuri Restaurant', 'Namba', 'Halal Food', ['halal food', 'halal-friendly food', 'food', 'dining'], 60, 2000, 'https://www.google.com/maps/search/?api=1&query=Matsuri+Restaurant+Namba+Osaka'),
  place('Nara', 'nara-park', 'Nara Park', 'Nara Park', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'famous spots', 'easy pace'], 90, 0),
  place('Nara', 'nara-todaiji', 'Todai-ji Temple', 'Nara Park', 'Sightseeing', ['sightseeing', 'culture', 'famous spots'], 90, 800),
  place('Nara', 'nara-kasuga', 'Kasuga Taisha Shrine', 'Kasuganocho', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'easy pace'], 75, 700),
  place('Nara', 'nara-naramachi', 'Naramachi Historic District', 'Naramachi', 'Shopping', ['sightseeing', 'shopping', 'culture', 'easy pace'], 60, 0),
  place('Hokkaido', 'hokkaido-otaru-canal', 'Otaru Canal', 'Otaru', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'famous spots', 'easy pace'], 75, 0),
  place('Hokkaido', 'hokkaido-shiroi-koibito', 'Shiroi Koibito Park', 'Sapporo', 'Sightseeing', ['sightseeing', 'culture', 'shopping'], 90, 800),
  place('Hokkaido', 'hokkaido-furano', 'Farm Tomita', 'Nakafurano', 'Sightseeing', ['sightseeing', 'nature', 'easy pace'], 90, 0),
  place('Hokkaido', 'hokkaido-nijo', 'Nijo Market', 'Sapporo', 'Shopping', ['sightseeing', 'shopping', 'food', 'culture'], 60, 0, 'https://www.sapporo.travel/en/spot/facility/nijo_fish_market/'),
  place('Hokkaido', 'hokkaido-shrine', 'Hokkaido Shrine', 'Sapporo', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'easy pace'], 60, 0),
  place('Okinawa', 'okinawa-shurijo', 'Shurijo Castle Park', 'Naha', 'Sightseeing', ['sightseeing', 'culture', 'famous spots'], 90, 400),
  place('Okinawa', 'okinawa-kokusai', 'Kokusai-dori', 'Naha', 'Shopping', ['sightseeing', 'shopping', 'food', 'culture'], 75, 0),
  place('Okinawa', 'okinawa-churaumi', 'Okinawa Churaumi Aquarium', 'Motobu', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'famous spots'], 120, 2180),
  place('Okinawa', 'okinawa-naminoue', 'Naminoue Beach', 'Naha', 'Sightseeing', ['sightseeing', 'nature', 'easy pace'], 60, 0),
  place('Okinawa', 'okinawa-market', 'Makishi Public Market', 'Naha', 'Shopping', ['sightseeing', 'shopping', 'food', 'culture'], 60, 0),
  place('Hiroshima', 'hiroshima-peace-park', 'Hiroshima Peace Memorial Park', 'Naka-ku', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'famous spots', 'easy pace'], 90, 0),
  place('Hiroshima', 'hiroshima-dome', 'Atomic Bomb Dome', 'Naka-ku', 'Sightseeing', ['sightseeing', 'culture', 'famous spots'], 45, 0),
  place('Hiroshima', 'hiroshima-castle', 'Hiroshima Castle', 'Naka-ku', 'Sightseeing', ['sightseeing', 'culture', 'nature'], 75, 370),
  place('Hiroshima', 'hiroshima-shukkeien', 'Shukkeien Garden', 'Naka-ku', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'easy pace'], 60, 260),
  place('Hiroshima', 'hiroshima-hondori', 'Hondori Shopping Street', 'Naka-ku', 'Shopping', ['sightseeing', 'shopping', 'food', 'culture'], 60, 0),
  place('Fukuoka', 'fukuoka-ohori', 'Ohori Park', 'Chuo-ku', 'Sightseeing', ['sightseeing', 'nature', 'easy pace'], 75, 0),
  place('Fukuoka', 'fukuoka-kushida', 'Kushida Shrine', 'Hakata', 'Sightseeing', ['sightseeing', 'culture', 'easy pace'], 45, 0),
  place('Fukuoka', 'fukuoka-canal-city', 'Canal City Hakata', 'Hakata', 'Shopping', ['sightseeing', 'shopping', 'food', 'culture'], 90, 0),
  place('Fukuoka', 'fukuoka-castle', 'Fukuoka Castle Ruins', 'Maizuru Park', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'easy pace'], 60, 0),
  place('Fukuoka', 'fukuoka-masjid', 'Fukuoka Masjid Al Nour', 'Higashi-ku', 'Prayer', ['prayer', 'culture'], 45, 0, 'http://www.fukuokamasjid.org/'),
  place('Sapporo', 'sapporo-odori', 'Odori Park', 'Chuo-ku', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'easy pace'], 60, 0, 'https://www.sapporo.travel/en/spot/facility/odori_park/'),
  place('Sapporo', 'sapporo-tanukikoji', 'Tanukikoji Shopping Arcade', 'Chuo-ku', 'Shopping', ['sightseeing', 'shopping', 'food', 'culture'], 75, 0),
  place('Sapporo', 'sapporo-moiwa', 'Mt. Moiwa Ropeway', 'Chuo-ku', 'Sightseeing', ['sightseeing', 'nature', 'famous spots'], 90, 2100, 'https://www.sapporo.travel/en/spot/facility/mount_moiwayama/'),
  place('Sapporo', 'sapporo-nijo', 'Nijo Market', 'Chuo-ku', 'Shopping', ['sightseeing', 'shopping', 'food', 'culture'], 60, 0, 'https://www.sapporo.travel/en/spot/facility/nijo_fish_market/'),
  place('Sapporo', 'sapporo-shrine', 'Hokkaido Shrine', 'Chuo-ku', 'Sightseeing', ['sightseeing', 'nature', 'culture', 'easy pace'], 60, 0),
];

const KEYWORD_ALIASES: Array<{ keywords: string[]; aliases: string[] }> = [
  { keywords: ['sightseeing', 'famous spots'], aliases: ['sightseeing', 'famous', 'landmark', 'attraction', 'temple', 'shrine'] },
  { keywords: ['shopping'], aliases: ['shopping', 'shop', 'market', 'arcade'] },
  { keywords: ['halal food', 'halal-friendly food'], aliases: ['halal'] },
  { keywords: ['prayer'], aliases: ['prayer', 'mosque', 'masjid'] },
  { keywords: ['nature', 'easy pace'], aliases: ['nature', 'park', 'garden', 'relax', 'easy pace'] },
  { keywords: ['culture'], aliases: ['culture', 'history', 'historic', 'museum'] },
  { keywords: ['late start'], aliases: ['late start', 'easy pace'] },
];

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ');
}

function matchesKeywords(placeRecord: FallbackPlace, requestedKeywords: string[]): boolean {
  if (requestedKeywords.length === 0) return true;
  const placeKeywords = placeRecord.keywords.map(normalize);
  return requestedKeywords.some((requested) => {
    const key = normalize(requested);
    if (placeKeywords.includes(key)) return true;
    const groups = KEYWORD_ALIASES.filter(({ keywords, aliases }) =>
      [...keywords, ...aliases].some((keyword) => key.includes(normalize(keyword))),
    );
    if (groups.length > 0) {
      return groups.some(({ keywords, aliases }) =>
        [...keywords, ...aliases].some((keyword) => placeKeywords.includes(normalize(keyword))),
      );
    }
    return placeKeywords.some((keyword) => keyword.length > 2 && key.includes(keyword));
  });
}

function parseTime(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function formatTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function shuffle<T>(values: T[], random: () => number): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }
  return shuffled;
}

function getJapanDateAndTime(now: Date): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute),
  };
}

export function generateFallbackPlan(
  request: FallbackPlannerRequest,
  options: { now?: Date; random?: () => number } = {},
): FallbackPlan {
  const start = parseTime(request.availableFrom);
  const end = parseTime(request.availableUntil);
  if (
    start === null
    || end === null
    || end <= start
    || !Number.isFinite(request.budget)
    || request.budget < 0
    || !Number.isInteger(request.days)
    || request.days < 1
  ) {
    return { activities: [], explanation: 'The plan inputs are invalid. Correct them and try again.' };
  }

  const random = options.random ?? Math.random;
  const todayInJapan = getJapanDateAndTime(options.now ?? new Date());
  const tripStartDate = request.startDate ?? todayInJapan.date;
  const uniqueRegions = [...new Set(request.regions.map((region) => region.trim()))];
  const planned: Activity[] = [];
  const usedPlaceIds = new Set<string>();

  for (let day = 0; day < request.days; day += 1) {
    const region = uniqueRegions[Math.min(
      Math.floor(day * uniqueRegions.length / request.days),
      uniqueRegions.length - 1,
    )];
    if (!region) break;

    const dayDate = addDaysToDate(tripStartDate, day);
    const dayStart = dayDate === todayInJapan.date
      ? Math.max(start, todayInJapan.minutes)
      : start;
    let cursor = dayStart;
    let dailyCost = 0;
    let count = 0;
    const candidates = shuffle(FALLBACK_PLACES.filter((candidate) =>
      candidate.region.toLocaleLowerCase() === region.toLocaleLowerCase()
      && !usedPlaceIds.has(candidate.id)
      && candidate.estimatedCost <= request.budget
      && matchesKeywords(candidate, request.keywords),
    ), random);

    for (const candidate of candidates) {
      if (count >= request.maxActivitiesPerDay) break;
      const activityStart = count === 0 ? cursor : cursor + 20;
      const activityEnd = activityStart + candidate.durationMinutes;
      if (
        activityEnd > end
        || dailyCost + candidate.estimatedCost > request.budget
      ) continue;

      planned.push({
        id: `sample-${candidate.id}-${day + 1}`,
        timeRange: `${formatTime(activityStart)} - ${formatTime(activityEnd)}`,
        title: candidate.title,
        description: `${candidate.area} · estimated visit duration ${candidate.durationMinutes} minutes.`,
        category: candidate.category,
        costLabel: candidate.estimatedCost > 0
          ? `About ¥${candidate.estimatedCost.toLocaleString()} (estimate)`
          : 'Free (estimate)',
        costAmount: candidate.estimatedCost,
        locationName: `${candidate.area}, ${candidate.region}, Japan`,
        dayNumber: day + 1,
        sourceUrl: candidate.sourceUrl,
      });
      usedPlaceIds.add(candidate.id);
      dailyCost += candidate.estimatedCost;
      cursor = activityEnd;
      count += 1;
    }
  }

  const expectedCount = request.maxActivitiesPerDay * request.days;
  const explanation = planned.length < expectedCount
    ? `Only ${planned.length} ${planned.length === 1 ? 'activity fits' : 'activities fit'} the selected region, keyword, budget, and available time. No other region was used to fill the plan.`
    : 'Sample timings and costs are estimates. Confirm prices, opening hours, and halal status with each venue; halal certification is not asserted.';
  return { activities: planned, explanation };
}

export async function requestWithLocalFallback<T>(
  requestAi: () => Promise<T>,
  createPlan: () => FallbackPlan,
): Promise<AiFallbackResult<T>> {
  try {
    return { kind: 'ai', result: await requestAi() };
  } catch (error) {
    return {
      kind: 'fallback',
      reason: error instanceof Error ? error.message : 'Could not contact the AI service. Please try again.',
      plan: createPlan(),
    };
  }
}

