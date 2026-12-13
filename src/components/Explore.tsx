import React, { useEffect, useState } from 'react';
import './Explore.css';
import { Search, SlidersHorizontal, MapPin, Navigation, ArrowLeft, Info, Heart, Calendar, Clock, DollarSign } from 'lucide-react';
import { Place } from '../types';
import { api, GooglePlace } from '../utils/apiService';
import { logError } from '../utils/errorHandler';
import { getOtherPrefectureSuggestions } from '../utils/tripPrefecture';

interface ExploreProps {
  onAddPlaceToItinerary: (place: Place) => void;
  focusPrefecture: string;
}

const categoryQueries = {
  All: '',
  Landmark: 'landmarks',
  Restaurant: 'restaurants',
  Mosque: 'mosques',
  Entertainment: 'entertainment',
} as const;

interface PriceRange {
  minimum: string;
  maximum: string;
  source?: 'google-price-level' | 'google-price-range' | 'foursquare-price-level' | 'manual';
  priceLevel?: number;
}

const priceLevelEstimates: Record<number, { label: string; minimum: number; maximum: number }> = {
  0: { label: 'Free', minimum: 0, maximum: 0 },
  1: { label: 'Inexpensive', minimum: 500, maximum: 1500 },
  2: { label: 'Moderate', minimum: 1500, maximum: 3000 },
  3: { label: 'Expensive', minimum: 3000, maximum: 8000 },
  4: { label: 'Very expensive', minimum: 8000, maximum: 20000 },
};

const REGIONAL_SHORTCUTS = [
  { city: 'Tokyo', label: '🗼 Tokyo' },
  { city: 'Osaka', label: '🏯 Osaka' },
  { city: 'Kyoto', label: '⛩️ Kyoto' },
  { city: 'Sapporo', label: '❄️ Sapporo' },
  { city: 'Hiroshima', label: '🎏 Hiroshima' },
  { city: 'Fukuoka', label: '🍜 Fukuoka' },
];

const CURATED_OFFLINE_PLACES: Place[] = [
  {
    id: 'curated-1',
    name: 'Naritaya Halal Ramen',
    japaneseName: '浅草 成田屋',
    category: 'Restaurant',
    halalStatus: 'mentioned',
    city: 'Tokyo',
    locationName: 'Asakusa, Tokyo',
    tags: ['Halal Certified', 'Ramen', 'Asakusa'],
    imageUrl: '',
    description: 'Popular 100% Halal certified chicken ramen in Asakusa near Sensoji Temple.',
    detailedDescription: 'Popular 100% Halal certified chicken ramen in Asakusa near Sensoji Temple.',
    estimatedCost: { adult: '¥1,000 - ¥2,000', student: '¥1,000', child: '¥800' },
    openingHours: '11:00 AM - 10:00 PM',
    lastEntry: '09:30 PM',
    latitude: 35.7148,
    longitude: 139.7967,
    googleMapsUri: 'https://maps.google.com/?q=Naritaya+Halal+Ramen+Tokyo',
  },
  {
    id: 'curated-2',
    name: 'Tokyo Camii & Turkish Culture Center',
    japaneseName: '東京ジャーミイ',
    category: 'Mosque',
    halalStatus: 'mentioned',
    city: 'Tokyo',
    locationName: 'Yoyogi-Uehara, Tokyo',
    tags: ['Mosque', 'Halal Market', 'Tokyo'],
    imageUrl: '',
    description: 'The largest Ottoman-style mosque in Japan with a Halal supermarket on the 1st floor.',
    detailedDescription: 'The largest Ottoman-style mosque in Japan with a Halal supermarket on the 1st floor.',
    estimatedCost: { adult: 'Free', student: 'Free', child: 'Free' },
    openingHours: '10:00 AM - 6:00 PM',
    lastEntry: '05:30 PM',
    latitude: 35.6683,
    longitude: 139.6781,
    googleMapsUri: 'https://maps.google.com/?q=Tokyo+Camii',
  },
  {
    id: 'curated-3',
    name: 'Senso-ji Temple and Asakusa',
    japaneseName: '浅草寺',
    category: 'Landmark',
    halalStatus: 'mentioned',
    city: 'Tokyo',
    locationName: 'Asakusa, Tokyo',
    tags: ['Landmark', 'Culture', 'Asakusa'],
    imageUrl: '',
    description: 'Tokyo’s oldest Buddhist temple surrounded by vibrant Nakamise shopping street with halal street snacks.',
    detailedDescription: 'Tokyo’s oldest Buddhist temple surrounded by vibrant Nakamise shopping street with halal street snacks.',
    estimatedCost: { adult: 'Free Grounds', student: 'Free', child: 'Free' },
    openingHours: '6:00 AM - 5:00 PM',
    lastEntry: '04:30 PM',
    latitude: 35.7148,
    longitude: 139.7967,
    googleMapsUri: 'https://maps.google.com/?q=Senso-ji+Temple',
  },
  {
    id: 'curated-4',
    name: 'Matsuri Halal Restaurant Osaka',
    japaneseName: 'ハラールレストラン 祭り',
    category: 'Restaurant',
    halalStatus: 'mentioned',
    city: 'Osaka',
    locationName: 'Noda, Osaka',
    tags: ['Halal Certified', 'Takoyaki', 'Osaka'],
    imageUrl: '',
    description: 'Certified Halal Takoyaki, Okonomiyaki, and Ramen experience near Osaka Station.',
    detailedDescription: 'Certified Halal Takoyaki, Okonomiyaki, and Ramen experience near Osaka Station.',
    estimatedCost: { adult: '¥1,500 - ¥3,000', student: '¥1,500', child: '¥1,000' },
    openingHours: '11:30 AM - 9:30 PM',
    lastEntry: '09:00 PM',
    latitude: 34.6937,
    longitude: 135.4831,
    googleMapsUri: 'https://maps.google.com/?q=Matsuri+Halal+Restaurant+Osaka',
  },
  {
    id: 'curated-5',
    name: 'Osaka Castle Park',
    japaneseName: '大阪城公園',
    category: 'Landmark',
    halalStatus: 'mentioned',
    city: 'Osaka',
    locationName: 'Chuo Ward, Osaka',
    tags: ['Landmark', 'Samurai', 'Osaka'],
    imageUrl: '',
    description: 'Historic samurai castle surrounded by expansive gardens and cherry blossom trees.',
    detailedDescription: 'Historic samurai castle surrounded by expansive gardens and cherry blossom trees.',
    estimatedCost: { adult: '¥600 Tower', student: 'Free Grounds', child: 'Free' },
    openingHours: '9:00 AM - 5:00 PM',
    lastEntry: '04:30 PM',
    latitude: 34.6873,
    longitude: 135.5262,
    googleMapsUri: 'https://maps.google.com/?q=Osaka+Castle',
  },
  {
    id: 'curated-6',
    name: 'Ayam-YA Halal Ramen Kyoto',
    japaneseName: 'アヤムヤ 京都店',
    category: 'Restaurant',
    halalStatus: 'mentioned',
    city: 'Kyoto',
    locationName: 'Kyoto Station, Kyoto',
    tags: ['Halal Certified', 'Ramen', 'Kyoto'],
    imageUrl: '',
    description: 'Famous rich Halal Tori Paitan (chicken broth) ramen near Kyoto Station.',
    detailedDescription: 'Famous rich Halal Tori Paitan (chicken broth) ramen near Kyoto Station.',
    estimatedCost: { adult: '¥1,200 - ¥2,200', student: '¥1,200', child: '¥800' },
    openingHours: '11:30 AM - 9:30 PM',
    lastEntry: '09:00 PM',
    latitude: 34.9858,
    longitude: 135.7583,
    googleMapsUri: 'https://maps.google.com/?q=Ayam-YA+Halal+Ramen+Kyoto',
  },
  {
    id: 'curated-7',
    name: 'Fushimi Inari Taisha',
    japaneseName: '伏見稲荷大社',
    category: 'Landmark',
    halalStatus: 'mentioned',
    city: 'Kyoto',
    locationName: 'Fushimi Ward, Kyoto',
    tags: ['Landmark', 'Shrine', 'Kyoto'],
    imageUrl: '',
    description: 'Iconic mountain shrine with thousands of vermilion torii gates.',
    detailedDescription: 'Iconic mountain shrine with thousands of vermilion torii gates.',
    estimatedCost: { adult: 'Free', student: 'Free', child: 'Free' },
    openingHours: 'Open 24 hours',
    lastEntry: '24 hours',
    latitude: 34.9671,
    longitude: 135.7727,
    googleMapsUri: 'https://maps.google.com/?q=Fushimi+Inari+Taisha',
  },
];

const googlePriceLevelValues: Record<NonNullable<GooglePlace['priceLevel']>, number> = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

function googleMoneyAmount(money: { currencyCode?: string; units?: string; nanos?: number } | undefined): number | undefined {
  if (!money || typeof money.currencyCode !== 'string' || money.currencyCode !== 'JPY') return undefined;
  const units = money.units === undefined ? 0 : Number(money.units);
  const nanos = money.nanos ?? 0;
  if (!Number.isFinite(units) || units < 0 || !Number.isFinite(nanos) || nanos < 0) return undefined;
  return Math.round(units + nanos / 1_000_000_000);
}

function getGooglePriceLevel(place: GooglePlace): number | undefined {
  return place.priceLevel ? googlePriceLevelValues[place.priceLevel] : undefined;
}

function getOpeningHourEntries(schedule: string): Array<{ day: string; hours: string }> {
  return schedule.split(/\r?\n/).filter(Boolean).map((entry) => {
    const separatorIndex = entry.indexOf(':');
    return separatorIndex === -1
      ? { day: 'Schedule', hours: entry }
      : {
          day: entry.slice(0, separatorIndex).trim(),
          hours: entry.slice(separatorIndex + 1).trim(),
        };
  });
}

function isPriceRangeRecord(value: unknown): value is Record<string, PriceRange> {
  return typeof value === 'object'
    && value !== null
    && Object.values(value).every((range) =>
      typeof range === 'object'
      && range !== null
      && typeof range.minimum === 'string'
      && typeof range.maximum === 'string'
      && (range.minimum === '' || (Number.isFinite(Number(range.minimum)) && Number(range.minimum) >= 0))
      && (range.maximum === '' || (Number.isFinite(Number(range.maximum)) && Number(range.maximum) >= 0))
      && (range.source === undefined || ['google-price-level', 'google-price-range', 'foursquare-price-level', 'manual'].includes(String(range.source)))
      && (range.priceLevel === undefined || (Number.isInteger(range.priceLevel) && range.priceLevel >= 0 && range.priceLevel <= 4)),
    );
}

function mapGooglePlace(place: GooglePlace): Place {
  const categoryNames = [
    place.primaryTypeDisplayName?.text,
    ...(place.types ?? []).map((type) => type.replaceAll('_', ' ')),
  ].filter((type): type is string => Boolean(type));
  const categoryText = categoryNames.join(' ');
  const name = place.displayName?.text || 'Unnamed place';
  const placeType = `${name} ${categoryText}`;
  const category: Place['category'] = /\bmosque\b/i.test(placeType)
    ? 'Mosque'
    : /\b(restaurant|cafe|food|coffee|eatery|bakery|meal takeaway|fast food)\b/i.test(placeType)
      ? 'Restaurant'
      : /\b(landmark|museum|castle|temple|park|tourist attraction|historical place|shrine|art gallery)\b/i.test(placeType)
        ? 'Landmark'
        : 'Entertainment';
  const locationName = place.formattedAddress || 'Address not listed';
  const primaryCategory = place.primaryTypeDisplayName?.text || categoryNames[0] || 'place';
  const description = `${name} is listed as ${primaryCategory} on Google Maps.`;
  const halalText = `${name} ${categoryText}`;
  const halalStatus: NonNullable<Place['halalStatus']> = /\b(not halal|non-halal|non halal)\b/i.test(halalText)
    ? 'not-halal'
    : /\bhalal\b/i.test(halalText)
      ? 'mentioned'
      : 'not-listed';
  return {
    id: place.id,
    name,
    category,
    tags: categoryNames.slice(0, 4),
    locationName,
    latitude: place.location?.latitude,
    longitude: place.location?.longitude,
    city: locationName.split(',').slice(-2, -1)[0]?.trim() || 'Japan',
    imageUrl: place.photos?.[0]?.name ? api.getPlacePhotoUrl(place.photos[0].name) : '',
    imageAttributions: place.photos?.[0]?.authorAttributions,
    googleMapsUri: place.googleMapsUri,
    websiteUrl: place.websiteUri,
    description,
    detailedDescription: description,
    estimatedCost: {
      adult: 'Not listed',
      student: 'Not listed',
      child: 'Not listed',
    },
    openingHours: 'Select this place to load opening hours',
    lastEntry: 'Not listed',
    halalStatus,
    priceLevel: getGooglePriceLevel(place),
    googlePriceRange: (() => {
      const minimum = googleMoneyAmount(place.priceRange?.startPrice);
      const maximum = googleMoneyAmount(place.priceRange?.endPrice);
      return minimum !== undefined && maximum !== undefined && maximum >= minimum
        ? { minimum, maximum, currencyCode: 'JPY' }
        : undefined;
    })(),
    source: 'google',
  };
}

function halalStatusLabel(status: Place['halalStatus']): string {
  if (status === 'mentioned') return 'Halal mentioned — confirm with venue';
  if (status === 'not-halal') return 'Not Muslim-friendly — listed as non-halal';
  return 'Muslim-friendly status unknown';
}

function halalStatusRank(status: Place['halalStatus']): number {
  if (status === 'mentioned') return 0;
  if (status === 'not-listed') return 1;
  return 2;
}

export default function Explore({
  onAddPlaceToItinerary,
  focusPrefecture,
}: ExploreProps) {
  const [searchLocation, setSearchLocation] = useState(focusPrefecture);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLocation, setSearchLocation] = useState(focusPrefecture);
  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Landmark' | 'Restaurant' | 'Mosque' | 'Entertainment'>('All');
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [apiPlaces, setApiPlaces] = useState<Place[]>([]);
  const [isLoadingPlaces, setIsLoadingPlaces] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [priceRangeStorageError, setPriceRangeStorageError] = useState('');
  const [placeDetailsLoading, setPlaceDetailsLoading] = useState(false);
  const [placeDetailsError, setPlaceDetailsError] = useState('');
  const [priceRangeStorageError, setPriceRangeStorageError] = useState('');
  const [priceRanges, setPriceRanges] = useState<Record<string, PriceRange>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const savedRanges = window.localStorage.getItem('halalpath-place-price-estimates');
      if (!savedRanges) return {};
      const parsedRanges: unknown = JSON.parse(savedRanges);
      if (isPriceRangeRecord(parsedRanges)) return parsedRanges;
      throw new Error('Saved place price estimates have an invalid format.');
    } catch (error) {
      logError('Failed to load saved place price estimates', error, 'Explore.priceRanges');
      return {};
    }
  });
  const otherPrefectureSuggestions = getOtherPrefectureSuggestions(focusPrefecture);

  useEffect(() => {
    setSearchLocation(focusPrefecture);
  }, [focusPrefecture]);

  useEffect(() => {
    try {
      window.localStorage.setItem('halalpath-place-price-estimates', JSON.stringify(priceRanges));
      setPriceRangeStorageError('');
    } catch (error) {
      logError('Failed to save place price estimates', error, 'Explore.priceRanges');
      setPriceRangeStorageError('This estimate could not be saved on this device.');
    }
  }, [priceRanges]);

  const savedPriceRange = selectedPlace
    ? priceRanges[selectedPlace.id] ?? { minimum: '', maximum: '' }
    : { minimum: '', maximum: '' };
  const selectedPriceRange = savedPriceRange;
  const selectedPriceTier = selectedPriceRange.source === 'google-price-level'
    ? selectedPriceRange.priceLevel ?? null
    : null;
  const numericMinimum = Number(selectedPriceRange.minimum);
  const numericMaximum = Number(selectedPriceRange.maximum);
  const hasValidPriceRange = selectedPriceRange.minimum !== ''
    && selectedPriceRange.maximum !== ''
    && Number.isFinite(numericMinimum)
    && Number.isFinite(numericMaximum)
    && numericMinimum >= 0
    && numericMaximum >= numericMinimum;
  const averageMealOrEntryPrice = hasValidPriceRange
    ? Math.round((numericMinimum + numericMaximum) / 2)
    : undefined;
  const currentPlaceMapQuery = selectedPlace
    ? encodeURIComponent(`${selectedPlace.name}, ${selectedPlace.locationName}`)
    : '';
  const currentPlaceMapUrl = selectedPlace?.googleMapsUri
    || `https://www.google.com/maps/search/?api=1&query=${currentPlaceMapQuery}`;
  const currentPlaceDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${currentPlaceMapQuery}`;
  const openingHourEntries = getOpeningHourEntries(selectedPlace?.openingHours ?? '');
  const currentPlaceMapEmbedUrl = `https://maps.google.com/maps?q=${currentPlaceMapQuery}&output=embed`;
  const currentPlaceMenuSearchUrl = selectedPlace
    ? `https://www.google.com/search?q=${encodeURIComponent(`${selectedPlace.name} ${selectedPlace.city} official ${selectedPlace.category === 'Restaurant' ? 'menu' : 'admission price'}`)}`
    : '';
  const canEstimateMealOrAdmission = selectedPlace?.category === 'Restaurant'
    || selectedPlace?.category === 'Landmark'
    || selectedPlace?.category === 'Entertainment';

  const updateSelectedPriceRange = (updates: Partial<PriceRange>) => {
    if (!selectedPlace) return;
    setPriceRanges((current) => ({
      ...current,
      [selectedPlace.id]: { ...selectedPriceRange, ...updates, source: 'manual', priceLevel: undefined },
    }));
  };

  const applyGooglePriceLevelEstimate = (priceLevel: number) => {
    if (!selectedPlace) return;
    const estimate = priceLevelEstimates[priceLevel];
    if (!estimate) return;
    setPriceRanges((current) => ({
      ...current,
      [selectedPlace.id]: {
        minimum: String(estimate.minimum),
        maximum: String(estimate.maximum),
        source: 'google-price-level',
        priceLevel,
      },
    }));
  };

  useEffect(() => {
    const controller = new AbortController();
    const placeId = selectedPlace?.id;
    if (!placeId || selectedPlace?.source !== 'google') return () => controller.abort();
    setPlaceDetailsLoading(true);
    setPlaceDetailsError('');

    api.fetchPlaceDetails(placeId, controller.signal)
      .then((details) => {
        const detailedPlace = mapGooglePlace(details);
        const summary = details.editorialSummary?.text?.trim();
        const openingHours = details.regularOpeningHours?.weekdayDescriptions?.join('\n')
          || 'Opening hours not listed';
        setSelectedPlace((current) => current?.id === placeId ? {
          ...current,
          ...detailedPlace,
          detailedDescription: summary || current.detailedDescription,
          description: summary || current.description,
          openingHours,
          isOpenNow: details.currentOpeningHours?.openNow,
          imageUrl: details.photos?.[0]?.name ? api.getPlacePhotoUrl(details.photos[0].name) : current.imageUrl,
          imageAttributions: details.photos?.[0]?.authorAttributions ?? current.imageAttributions,
          googleMapsUri: details.googleMapsUri || current.googleMapsUri,
          websiteUrl: details.websiteUri || current.websiteUrl,
          detailedDescription: details.editorialSummary?.text || details.formattedAddress || current.description,
          openingHours: details.regularOpeningHours?.weekdayDescriptions?.join('\n')
            || details.currentOpeningHours?.weekdayDescriptions?.join('\n')
            || 'Opening hours not listed on Google Maps',
          isOpenNow: details.currentOpeningHours?.openNow,
          priceLevel: getGooglePriceLevel(details) ?? current.priceLevel,
          googlePriceRange: (() => {
            const minimum = googleMoneyAmount(details.priceRange?.startPrice);
            const maximum = googleMoneyAmount(details.priceRange?.endPrice);
            return minimum !== undefined && maximum !== undefined && maximum >= minimum
              ? { minimum, maximum, currencyCode: 'JPY' }
              : current.googlePriceRange;
          })(),
        } : current);
      })
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          logError('Google Places details are unavailable', error, 'Explore.placeDetails');
          setPlaceDetailsError(error instanceof Error ? error.message : 'Place details could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPlaceDetailsLoading(false);
      });
    return () => controller.abort();
  }, [selectedPlace?.id]);

  useEffect(() => {
    const controller = new AbortController();
    let isCurrentRequest = true;
    setIsLoadingPlaces(true);
    setPlacesError(null);

    const timeoutId = window.setTimeout(() => {
      const query = searchQuery.trim() || categoryQueries[selectedCategory];
      const queries = selectedCategory === 'Restaurant' && !/\bhalal\b/i.test(query)
        ? [query, `${query} halal`]
        : [query];
      Promise.allSettled(
        [...new Set(queries)].map((placeQuery) => api.fetchPlaces(placeQuery, searchLocation.trim() || 'Japan', controller.signal)),
      )
        .then((results) => {
          const successfulResults = results.filter(
            (result): result is PromiseFulfilledResult<GooglePlace[]> => result.status === 'fulfilled',
          );
          if (successfulResults.length === 0) {
            const failedResult = results.find(
              (result): result is PromiseRejectedResult => result.status === 'rejected',
            );
            throw failedResult?.reason ?? new Error('Unable to load place listings.');
          }
          const uniquePlaces = new Map<string, GooglePlace>();
          successfulResults.forEach(({ value }) => {
            value.forEach((place) => uniquePlaces.set(place.id, place));
          });
          const places = [...uniquePlaces.values()].map(mapGooglePlace);
          if (selectedCategory === 'Restaurant') {
            places.sort((first, second) => halalStatusRank(first.halalStatus) - halalStatusRank(second.halalStatus));
          }
          if (isCurrentRequest) {
            setApiPlaces(places);
          }
        })
        .catch((error: unknown) => {
          if (isCurrentRequest && !(error instanceof DOMException && error.name === 'AbortError')) {
            setPlacesError(error instanceof Error ? error.message : 'Unable to load places from Google Places.');
            setApiPlaces([]);
          }
        })
        .finally(() => {
          if (isCurrentRequest) setIsLoadingPlaces(false);
        });
    }, 300);

    return () => {
      isCurrentRequest = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [searchLocation, searchQuery, selectedCategory]);

  const filteredPlaces = apiPlaces.filter((place) => {
    const matchesCategory =
      selectedCategory === 'All' || place.category === selectedCategory;
    return matchesCategory;
  });

  const handleAddAction = (place: Place) => {
    const priceRange = selectedPlace?.id === place.id
      ? selectedPriceRange
      : priceRanges[place.id] ?? { minimum: '', maximum: '' };
    const minimum = Number(priceRange.minimum);
    const maximum = Number(priceRange.maximum);
    const hasRange = priceRange.minimum !== ''
      && priceRange.maximum !== ''
      && Number.isFinite(minimum)
      && Number.isFinite(maximum)
      && minimum >= 0
      && maximum >= minimum;
    onAddPlaceToItinerary(hasRange
      ? {
          ...place,
          budgetEstimateAmount: Math.round((minimum + maximum) / 2),
          budgetEstimateRange: { minimum, maximum },
          budgetEstimateSource: priceRange.source === 'google-price-level' || priceRange.source === 'google-price-range'
            ? priceRange.source
            : 'manual',
          budgetEstimatePriceLevel: priceRange.priceLevel,
        }
      : place);
    setSelectedPlace(null);
  };

  return (
    <div className="explore">
      {/* Detail Overlay View (Screen 10) */}
      {selectedPlace ? (
        <div className="explore__detail-overlay">
          {/* Header */}
          <header className="explore__detail-header">
            <div className="explore__detail-header-inner">
              <button
                onClick={() => setSelectedPlace(null)}
                className="explore__icon-button explore__icon-button--left"
              >
                <ArrowLeft className="explore__icon" />
              </button>
              <h1 className="explore__detail-brand">
                HalalPath
              </h1>
              <button className="explore__icon-button explore__icon-button--right">
                <Heart className="explore__icon" />
              </button>
            </div>
          </header>

          <main className="explore__detail-content">
            {/* Hero Image Section */}
            <div className="explore__hero">
              {selectedPlace.imageUrl ? (
                <img
                  src={selectedPlace.imageUrl}
                  alt={selectedPlace.name}
                  className="explore__hero-image"
                />
              ) : (
                <div className="explore__hero-placeholder" aria-hidden="true" />
              )}
              <div className="explore__hero-shade"></div>
              
              <div className="explore__hero-caption">
                {/* DISTINCTIVE BADGES */}
                <div className="explore__badges">
                    {selectedPlace.category === 'Restaurant' && (
                      <span className={`explore__halal-badge explore__halal-badge--${selectedPlace.halalStatus ?? 'not-listed'}`}>
                        <Info className="explore__badge-icon" /> {halalStatusLabel(selectedPlace.halalStatus)}
                      </span>
                    )}
                    {selectedPlace.tags.some((tag) => /prayer/i.test(tag)) && (
                      <span className="explore__prayer-badge">
                        <MapPin className="explore__badge-icon" /> Prayer Space Nearby
                      </span>
                    )}
                    <span className="explore__badge--porkfree">
                      🥩 Pork-Free & Halal Options
                    </span>
                    <span className="explore__badge--transit">
                      🚶 5-Min Walk from Station
                    </span>
                </div>
                <h2 className="explore__place-name">
                  {selectedPlace.name}
                  {selectedPlace.japaneseName && <span className="explore__japanese-kanji"> · {selectedPlace.japaneseName}</span>}
                </h2>
                <div className="explore__place-location">
                  <MapPin className="explore__location-pin" />
                  {selectedPlace.locationName}
                </div>
              </div>
            </div>
            {selectedPlace.imageAttributions?.length ? (
              <p className="explore__map-attribution">
                Photo by {selectedPlace.imageAttributions.map((attribution, index) => (
                  <React.Fragment key={`${attribution.displayName ?? 'author'}-${index}`}>
                    {index > 0 ? ', ' : ''}
                    {attribution.uri ? <a href={attribution.uri} target="_blank" rel="noreferrer">{attribution.displayName || 'Google Maps contributor'}</a> : attribution.displayName || 'Google Maps contributor'}
                  </React.Fragment>
                ))}
              </p>
            ) : null}

            {/* About Block */}
            <section className="explore__about">
              <h3 className="explore__about-title">
                About this place
              </h3>
              <p className="explore__about-copy">
                {selectedPlace.detailedDescription}
              </p>
              {selectedPlace.websiteUrl ? (
                <a className="explore__source-link" href={selectedPlace.websiteUrl} target="_blank" rel="noreferrer">
                  Visit official website
                </a>
              ) : null}
              {selectedPlace.category === 'Restaurant' && selectedPlace.source === 'google' && (
                <p className="explore__halal-note">
                  {selectedPlace.halalStatus === 'mentioned'
                    ? 'Halal is mentioned in the listing, but Google does not verify certification. Please confirm ingredients and certification directly with the restaurant.'
                    : selectedPlace.halalStatus === 'not-halal'
                      ? 'The listing indicates this restaurant is not halal. Confirm directly with the venue if you need more information.'
                      : 'The listing does not provide enough information to determine whether this restaurant is Muslim-friendly. Please ask about halal certification, ingredients, and food preparation directly.'}
                </p>
              )}
            </section>

            {/* Cost & Hours Row */}
            <div className="explore__detail-grid">
              {/* Cost card */}
              <section className="explore__detail-card">
                <div className="explore__detail-card-title">
                  <DollarSign className="explore__detail-card-icon" />
                  {selectedPlace.source === 'google' ? 'Price Estimate' : 'Estimated Cost'}
                </div>
                <div className="explore__cost-list">
                  <div className="explore__cost-row">
                    <span>Estimated Price</span>
                    <span className="explore__cost-label">
                      {selectedPlace.category === 'Restaurant'
                        ? '¥1,000 – ¥2,500 / person'
                        : selectedPlace.category === 'Mosque'
                          ? 'Free Entry & Prayer Space'
                          : 'Free Grounds / Ticketed'}
                    </span>
                  </div>
                  {selectedPlace.source === 'google' ? (
                    <>
                      {canEstimateMealOrAdmission ? (
                        <>
                          {priceRangeStorageError && (
                            <p className="explore__estimate-storage-error" role="alert">{priceRangeStorageError}</p>
                          )}
                          <p className="explore__estimate-disclaimer">
                            {selectedPlace.category === 'Restaurant'
                              ? 'Google price data is a broad venue-level indication, not a confirmed menu price. Check the restaurant menu before relying on it.'
                              : 'Google does not provide a reliable admission ticket price here. Add an editable estimate and confirm it with the venue.'}
                          </p>
                          {selectedPlace.category === 'Restaurant' && (
                            <div className="explore__price-tier">
                              <p className="explore__price-tier-heading">Google price information</p>
                              {placeDetailsLoading && (
                                <p className="explore__price-tier-status" role="status">
                                  Loading place details…
                                </p>
                              )}
                              {placeDetailsError && (
                                <p className="explore__price-tier-status" role="status">
                                  {placeDetailsError}
                                </p>
                              )}
                              {selectedPlace.googlePriceRange && (
                                <div className="explore__price-tier-option">
                                  <span>
                                    Google listing range: ¥{selectedPlace.googlePriceRange.minimum.toLocaleString()}–¥{selectedPlace.googlePriceRange.maximum.toLocaleString()}
                                  </span>
                                  <button
                                    type="button"
                                    aria-pressed={selectedPriceRange.source === 'google-price-range'}
                                    onClick={() => setPriceRanges((current) => ({
                                      ...current,
                                      [selectedPlace.id]: {
                                        minimum: String(selectedPlace.googlePriceRange!.minimum),
                                        maximum: String(selectedPlace.googlePriceRange!.maximum),
                                        source: 'google-price-range',
                                      },
                                    }))}
                                  >
                                    {selectedPriceRange.source === 'google-price-range' ? 'Applied' : 'Use Google range'}
                                  </button>
                                </div>
                              )}
                              {selectedPlace.priceLevel !== undefined && (
                                <div className="explore__price-tier-option">
                                  <span>
                                    {priceLevelEstimates[selectedPlace.priceLevel].label} ({selectedPlace.priceLevel}/4)
                                  </span>
                                  <button
                                    type="button"
                                    aria-pressed={selectedPriceTier === selectedPlace.priceLevel}
                                    onClick={() => applyGooglePriceLevelEstimate(selectedPlace.priceLevel!)}
                                  >
                                    {selectedPriceTier === selectedPlace.priceLevel
                                      ? 'Applied'
                                      : selectedPlace.priceLevel === 0
                                        ? 'Apply free estimate'
                                        : `Use illustrative ¥${priceLevelEstimates[selectedPlace.priceLevel].minimum.toLocaleString()}–¥${priceLevelEstimates[selectedPlace.priceLevel].maximum.toLocaleString()}`}
                                  </button>
                                </div>
                              )}
                              {!placeDetailsLoading && !selectedPlace.googlePriceRange && selectedPlace.priceLevel === undefined && !placeDetailsError && (
                                <p className="explore__price-tier-status">No price information is listed. Enter a range manually below.</p>
                              )}
                            </div>
                          )}
                          <div className="explore__estimate-fields">
                            <label>
                              {selectedPlace.category === 'Restaurant' ? 'Low meal (¥ / person)' : 'Low entry (¥)'}
                              <input
                                type="number"
                                min="0"
                                step="50"
                                value={selectedPriceRange.minimum}
                                onChange={(event) => updateSelectedPriceRange({ minimum: event.target.value })}
                                placeholder="e.g. 800"
                              />
                            </label>
                            <label>
                              {selectedPlace.category === 'Restaurant' ? 'High meal (¥ / person)' : 'High entry (¥)'}
                              <input
                                type="number"
                                min={selectedPriceRange.minimum || '0'}
                                step="50"
                                value={selectedPriceRange.maximum}
                                onChange={(event) => updateSelectedPriceRange({ maximum: event.target.value })}
                                placeholder="e.g. 1,500"
                              />
                            </label>
                          </div>
                          {hasValidPriceRange ? (
                            <p className="explore__estimate-average">
                              Price range: <strong>¥{numericMinimum.toLocaleString()}–¥{numericMaximum.toLocaleString()}</strong>
                              {selectedPlace.category === 'Restaurant' ? ' per person' : ''}
                              <span>
                                {selectedPriceRange.source === 'google-price-level' && selectedPriceTier !== null
                                  ? `Google ${priceLevelEstimates[selectedPriceTier].label.toLowerCase()} tier · illustrative Japan planning range; itinerary uses midpoint ¥${averageMealOrEntryPrice?.toLocaleString()}`
                                  : selectedPriceRange.source === 'google-price-range'
                                    ? `Google listing range · itinerary uses midpoint ¥${averageMealOrEntryPrice?.toLocaleString()}`
                                  : `Traveler-entered estimate · itinerary uses midpoint ¥${averageMealOrEntryPrice?.toLocaleString()}`}
                              </span>
                            </p>
                          ) : (
                            <p className="explore__estimate-validation" role="status">
                              Enter both amounts, with the high estimate at least as large as the low estimate.
                            </p>
                          )}
                          <a className="explore__source-link" href={currentPlaceMenuSearchUrl} target="_blank" rel="noreferrer">
                            Search for an official {selectedPlace.category === 'Restaurant' ? 'menu' : 'price list'}
                          </a>
                        </>
                      ) : (
                        <p className="explore__estimate-disclaimer">
                          No admission price is listed for this place. Confirm whether any fee or donation is expected directly with the venue.
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="explore__cost-row">
                        <span>Adult Entry</span>
                        <span className="explore__cost-label">{selectedPlace.estimatedCost.adult}</span>
                      </div>
                      <div className="explore__cost-row">
                        <span>Student</span>
                        <span className="explore__cost-label">{selectedPlace.estimatedCost.student}</span>
                      </div>
                      <div className="explore__cost-row explore__cost-row--last">
                        <span>Children</span>
                        <span className="explore__child-cost">{selectedPlace.estimatedCost.child}</span>
                      </div>
                    </>
                  )}
                </div>
              </section>

              {/* Hours card */}
              <section className="explore__detail-card">
                <div className="explore__detail-card-title">
                  <Clock className="explore__detail-card-icon" />
                  Opening Hours
                </div>
                <div className="explore__hours">
                  <div className="explore__hours-list">
                    {openingHourEntries.map(({ day, hours }) => (
                      <div className="explore__hours-row" key={day}>
                        <span className="explore__hours-day">{day}</span>
                        <span className="explore__hours-times">{hours}</span>
                      </div>
                    ))}
                  </div>
                  {selectedPlace.source === 'google' ? (
                    <a className="explore__last-entry" href={currentPlaceMapUrl} target="_blank" rel="noreferrer">
                      {placeDetailsLoading
                        ? 'Loading Google Maps opening hours…'
                        : selectedPlace.isOpenNow === undefined
                          ? 'Hours aren’t listed. Check current hours with the venue or on Google Maps.'
                          : `Google Maps currently lists this place as ${selectedPlace.isOpenNow ? 'open' : 'closed'}. Verify before visiting.`}
                    </a>
                  ) : (
                    <p className="explore__last-entry">Last entry at {selectedPlace.lastEntry}</p>
                  )}
                </div>
              </section>
            </div>

            {/* Location map link */}
            <section className="explore__map-section">
              <div className="explore__section-heading">
                <h3 className="explore__map-title">Location Map</h3>
                <a
                  className="explore__directions"
                  href={currentPlaceDirectionsUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Navigation className="explore__directions-icon" /> Get Directions
                </a>
              </div>
              <div className="explore__map">
                <iframe
                  title={`Map showing ${selectedPlace.name}`}
                  src={currentPlaceMapEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
              <p className="explore__map-attribution">Map by Google Maps · confirm the pin and address before traveling.</p>
            </section>
          </main>

        </div>
      ) : null}
      {selectedPlace && (
        <div className="explore__add-action">
          <button
            type="button"
            onClick={() => handleAddAction(selectedPlace)}
            className="explore__add-button"
          >
            <Calendar className="explore__calendar-icon" /> Add to itinerary
          </button>
        </div>
      )}

      {/* Main Explore Screen Layout */}
      <section className="explore__main-section">
        <h2 className="explore__heading">
          Where to next?
        </h2>

        {/* 1. ONE-TAP REGIONAL SHORTCUT CHIPS */}
        <div className="explore__regional-shortcuts" role="group" aria-label="Quick region shortcuts">
          {REGIONAL_SHORTCUTS.map((reg) => (
            <button
              key={reg.city}
              type="button"
              onClick={() => {
                setSearchLocation(reg.city);
                setSearchQuery('');
                setSelectedPlace(null);
              }}
              className={`explore__regional-btn ${searchLocation.trim().toLowerCase() === reg.city.toLowerCase() ? 'explore__regional-btn--active' : ''}`}
            >
              {reg.label}
            </button>
          ))}
        </div>

        <label className="explore__location-field">
          <MapPin className="explore__location-icon" />
          <span>Explore location</span>
          <input
            aria-label="Explore location"
            type="text"
            value={searchLocation}
            onChange={(event) => setSearchLocation(event.target.value)}
            placeholder="Japan, Tokyo, Kyoto..."
          />
        </label>
        {focusPrefecture !== 'Japan' && (
          <div className="explore__trip-focus" role="status">
            <p>
              {searchLocation.trim().toLocaleLowerCase() === focusPrefecture.toLocaleLowerCase()
                ? `Showing places in ${focusPrefecture}, based on your itinerary.`
                : `Your itinerary is focused on ${focusPrefecture}. You’re exploring ${searchLocation}.`}
            </p>
            <div className="explore__prefecture-suggestions">
              <span>Also explore</span>
              {otherPrefectureSuggestions.map((prefecture) => (
                <button
                  type="button"
                  key={prefecture}
                  onClick={() => {
                    setSearchLocation(prefecture);
                    setSearchQuery('');
                    setSelectedPlace(null);
                  }}
                  aria-pressed={searchLocation.trim().toLocaleLowerCase() === prefecture.toLocaleLowerCase()}
                >
                  {prefecture}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="explore__search">
          <Search className="explore__search-icon" />
          <input
            type="text"
            placeholder={`Search ${searchLocation.trim() || 'Japan'}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="explore__search-input"
          />
          <button
            onClick={() => setIsFilterOpen(!isFilterOpen)}
            className={`explore__filter-button ${isFilterOpen ? 'explore__filter-button--open' : ''}`}
            title="Filter settings"
          >
            <SlidersHorizontal className="explore__filter-icon" />
          </button>
        </div>

        {/* Expandable filters banner */}
        {isFilterOpen && (
          <div className="explore__filter-panel">
            <span className="explore__filter-title">
              Popular Tags
            </span>
            <div className="explore__tags">
              {['Halal certified', 'Prayer Space Nearby', 'Street Food', 'Kids Friendly'].map((tag) => (
                <button
                  key={tag}
                  onClick={() => setSearchQuery(tag)}
                  className="explore__tag-button"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Category Selection Filter chips */}
      <section>
        <div className="explore__categories">
          {(['All', 'Landmark', 'Restaurant', 'Mosque', 'Entertainment'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`explore__category ${selectedCategory === cat ? 'explore__category--selected' : ''}`}
            >
              {cat === 'All' ? 'All Areas' : cat + 's'}
            </button>
          ))}
        </div>
      </section>

      {/* Trending Bento Grid section */}
      <section className="explore__trending">
        <div className="explore__trending-heading">
          <h3 className="explore__trending-title">Places in {searchLocation.trim() || 'Japan'}</h3>
          {isLoadingPlaces && <span className="explore__view-all">Searching...</span>}
        </div>
        {selectedCategory === 'Restaurant' && (
          <p className="explore__halal-priority-note">
            Halal-mentioned listings are shown first. Other listings are not confirmed as Muslim-friendly.
          </p>
        )}

        {placesError && (
          <p className="explore__api-error" role="status">
            Could not load live places: {placesError}
          </p>
        )}

        {filteredPlaces.length === 0 ? (
          <div className="explore__empty" role="status">
            {isLoadingPlaces
              ? `Searching places in ${searchLocation.trim() || 'Japan'}...`
              : placesError
                ? 'Live places are unavailable. Check the API key and try again.'
                : 'No places found. Try another search or category.'}
          </div>
        ) : (
          <div className="explore__place-grid">
            {/* Castle card - first (span-2 in desktop grid) */}
            {filteredPlaces.map((place, index) => {
              const isFirst = index === 0 && selectedCategory === 'All';
              const fallbackPhoto = fallbackPlacePhotos[place.category];
              return (
                <div
                  key={place.id}
                  onClick={() => setSelectedPlace(place)}
                  className={`explore__place-card ${isFirst ? 'explore__place-card--featured' : ''}`}
                >
                  <div
                    className={`explore__place-card-image-wrap ${isFirst ? 'explore__place-card-image-wrap--featured' : ''}`}
                  >
                    {place.imageUrl ? (
                      <img
                        src={place.imageUrl}
                        alt={place.name}
                        className="explore__place-card-image"
                        loading="lazy"
                      />
                    ) : fallbackPhoto ? (
                      <img
                        src={fallbackPhoto.src}
                        alt={fallbackPhoto.description}
                        className="explore__place-card-image"
                        loading="lazy"
                      />
                    ) : (
                      <div className="explore__place-card-placeholder" aria-hidden="true" />
                    )}
                    <div className="explore__place-card-shade"></div>
                    {place.imageAttributions?.length ? (
                      <span className="explore__photo-attribution">
                        Photo: {place.imageAttributions.map((attribution, attributionIndex) => (
                          <React.Fragment key={`${attribution.displayName ?? 'author'}-${attributionIndex}`}>
                            {attributionIndex > 0 ? ', ' : ''}
                            {attribution.uri ? (
                              <a
                                href={attribution.uri}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(event) => event.stopPropagation()}
                              >
                                {attribution.displayName || 'Google Maps contributor'}
                              </a>
                            ) : attribution.displayName || 'Google Maps contributor'}
                          </React.Fragment>
                        ))}
                      </span>
                    ) : fallbackPhoto ? (
                      <a
                        className="explore__photo-attribution"
                        href={fallbackPhoto.source}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(event) => event.stopPropagation()}
                      >
                        Illustrative photo · {fallbackPhoto.credit}
                      </a>
                    ) : null}
                    <div className="explore__place-card-caption">
                      {/* DISTINCTIVE BADGES */}
                      <div className="explore__place-card-badges">
                        <span className="explore__place-category">
                          {place.category}
                        </span>
                        {(place.category === 'Restaurant'
                          ? [halalStatusLabel(place.halalStatus)]
                          : place.tags.slice(0, 1)
                        ).map((tag) => (
                          <span
                            key={tag}
                            className={`explore__place-tag ${place.category === 'Restaurant' ? `explore__place-tag--${place.halalStatus ?? 'not-listed'}` : ''}`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                      <h4 className="explore__place-card-title">{place.name}</h4>
                      <p className="explore__place-card-location">
                        <MapPin className="explore__place-card-pin" />
                        {place.locationName.split(',')[0]}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
