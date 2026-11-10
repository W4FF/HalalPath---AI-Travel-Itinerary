import type { Activity } from '../types';

interface Prefecture {
  name: string;
  aliases: string[];
}

const PREFECTURES: Prefecture[] = [
  { name: 'Hokkaido', aliases: ['Sapporo', 'Hakodate', 'Otaru'] },
  { name: 'Aomori', aliases: ['Aomori'] },
  { name: 'Iwate', aliases: ['Iwate', 'Morioka'] },
  { name: 'Miyagi', aliases: ['Miyagi', 'Sendai'] },
  { name: 'Akita', aliases: ['Akita'] },
  { name: 'Yamagata', aliases: ['Yamagata'] },
  { name: 'Fukushima', aliases: ['Fukushima'] },
  { name: 'Ibaraki', aliases: ['Ibaraki', 'Mito'] },
  { name: 'Tochigi', aliases: ['Tochigi', 'Utsunomiya'] },
  { name: 'Gunma', aliases: ['Gunma', 'Maebashi'] },
  { name: 'Saitama', aliases: ['Saitama'] },
  { name: 'Chiba', aliases: ['Chiba', 'Narita'] },
  { name: 'Tokyo', aliases: ['Tokyo-to', 'Tokyo Metropolis', '東京', '東京都'] },
  { name: 'Kanagawa', aliases: ['Kanagawa', 'Yokohama', 'Kamakura', 'Hakone'] },
  { name: 'Niigata', aliases: ['Niigata'] },
  { name: 'Toyama', aliases: ['Toyama'] },
  { name: 'Ishikawa', aliases: ['Ishikawa', 'Kanazawa'] },
  { name: 'Fukui', aliases: ['Fukui'] },
  { name: 'Yamanashi', aliases: ['Yamanashi', 'Kofu'] },
  { name: 'Nagano', aliases: ['Nagano', 'Matsumoto'] },
  { name: 'Gifu', aliases: ['Gifu'] },
  { name: 'Shizuoka', aliases: ['Shizuoka', 'Hamamatsu'] },
  { name: 'Aichi', aliases: ['Aichi', 'Nagoya'] },
  { name: 'Mie', aliases: ['Mie', 'Ise'] },
  { name: 'Shiga', aliases: ['Shiga', 'Otsu'] },
  { name: 'Kyoto', aliases: ['Kyoto-fu', 'Kyoto City', '京都', '京都府'] },
  { name: 'Osaka', aliases: ['Osaka-fu', 'Osaka City', '大阪', '大阪府'] },
  { name: 'Hyogo', aliases: ['Hyogo', 'Kobe', 'Himeji'] },
  { name: 'Nara', aliases: ['Nara'] },
  { name: 'Wakayama', aliases: ['Wakayama'] },
  { name: 'Tottori', aliases: ['Tottori'] },
  { name: 'Shimane', aliases: ['Shimane', 'Matsue'] },
  { name: 'Okayama', aliases: ['Okayama'] },
  { name: 'Hiroshima', aliases: ['Hiroshima'] },
  { name: 'Yamaguchi', aliases: ['Yamaguchi', 'Shimonoseki'] },
  { name: 'Tokushima', aliases: ['Tokushima'] },
  { name: 'Kagawa', aliases: ['Kagawa', 'Takamatsu'] },
  { name: 'Ehime', aliases: ['Ehime', 'Matsuyama'] },
  { name: 'Kochi', aliases: ['Kochi'] },
  { name: 'Fukuoka', aliases: ['Fukuoka', 'Kitakyushu'] },
  { name: 'Saga', aliases: ['Saga'] },
  { name: 'Nagasaki', aliases: ['Nagasaki'] },
  { name: 'Kumamoto', aliases: ['Kumamoto'] },
  { name: 'Oita', aliases: ['Oita', 'Beppu'] },
  { name: 'Miyazaki', aliases: ['Miyazaki'] },
  { name: 'Kagoshima', aliases: ['Kagoshima'] },
  { name: 'Okinawa', aliases: ['Okinawa', 'Naha'] },
];

const ALTERNATIVE_PREFECTURES: Record<string, string[]> = {
  Osaka: ['Kyoto', 'Nara', 'Hyogo'],
  Kyoto: ['Osaka', 'Nara', 'Shiga'],
  Nara: ['Osaka', 'Kyoto', 'Wakayama'],
  Hyogo: ['Osaka', 'Kyoto', 'Okayama'],
  Tokyo: ['Kanagawa', 'Chiba', 'Shizuoka'],
  Kanagawa: ['Tokyo', 'Shizuoka', 'Yamanashi'],
  Chiba: ['Tokyo', 'Ibaraki', 'Kanagawa'],
  Hokkaido: ['Aomori', 'Tokyo', 'Miyagi'],
  Aichi: ['Shizuoka', 'Gifu', 'Mie'],
  Fukuoka: ['Oita', 'Kumamoto', 'Nagasaki'],
  Hiroshima: ['Okayama', 'Yamaguchi', 'Ehime'],
  Okinawa: ['Kagoshima', 'Tokyo', 'Osaka'],
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findPrefectures(text: string): string[] {
  const normalized = text.toLocaleLowerCase();
  return PREFECTURES.map(({ name, aliases }) => {
    const positions = [name, ...aliases].map((alias) => {
      if (/[\u3000-\u9fff]/u.test(alias)) return text.indexOf(alias);
      const match = new RegExp(`(^|[^a-z])${escapeRegExp(alias.toLocaleLowerCase())}([^a-z]|$)`, 'u')
        .exec(normalized);
      return match ? match.index + match[1].length : -1;
    }).filter((position) => position >= 0);
    return { name, position: positions.length ? Math.min(...positions) : -1 };
  })
    .filter(({ position }) => position >= 0)
    .sort((first, second) => first.position - second.position)
    .map(({ name }) => name);
}

export function inferTripPrefecture(destination: string, itinerary: Activity[]): string {
  const itineraryCounts = new Map<string, number>();
  const itineraryOrder: string[] = [];

  itinerary.forEach((activity) => {
    const location = activity.locationName?.trim();
    if (!location) return;
    findPrefectures(location).forEach((prefecture) => {
      if (!itineraryCounts.has(prefecture)) itineraryOrder.push(prefecture);
      itineraryCounts.set(prefecture, (itineraryCounts.get(prefecture) ?? 0) + 1);
    });
  });

  const destinationPrefectures = findPrefectures(destination);
  if (destinationPrefectures.length === 1) return destinationPrefectures[0];
  if (itineraryCounts.size === 0) return destinationPrefectures[0] ?? 'Japan';

  const highestCount = Math.max(...itineraryCounts.values());
  return destinationPrefectures.find((prefecture) =>
    itineraryCounts.get(prefecture) === highestCount,
  ) ?? itineraryOrder.find((prefecture) => itineraryCounts.get(prefecture) === highestCount) ?? 'Japan';
}

export function getOtherPrefectureSuggestions(focusPrefecture: string): string[] {
  const suggestions = ALTERNATIVE_PREFECTURES[focusPrefecture] ?? ['Kyoto', 'Osaka', 'Tokyo', 'Nara'];
  return suggestions.filter((prefecture) => prefecture !== focusPrefecture).slice(0, 3);
}
