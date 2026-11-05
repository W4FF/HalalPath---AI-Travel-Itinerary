import React, { useEffect, useRef, useState } from 'react';
import './Itinerary.css';
import { ArrowRight, ArrowRightLeft, Calendar, Clock, MapPin, Navigation, Plus, RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import { Activity, DayPassPlan, Place, TransitRouteOption } from '../types';
import { api, GooglePlace } from '../utils/apiService';
import { requestAiPriceEstimate, AiPriceEstimate } from '../utils/aiService';
import { addDaysToDate, formatTripDate, getDayNumberForDate, getTodayDateString, isDateString } from '../utils/itineraryDate';
import ItineraryImport from './ItineraryImport';

interface ItineraryProps {
  itinerary: Activity[];
  pendingPlace: Place | null;
  onPendingPlaceHandled: () => void;
  onImportFile: (activities: Activity[], tripStartDate: string, costHandling: 'planned' | 'spent') => void;
  tripStartDate: string;
  onTripStartDateChange: (date: string) => void;
  budgetTotal: number;
  budgetSpent: number;
  dayCount: number;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  onAddDay: () => void;
  onAddActivity: (activity: Activity) => void;
  onDeleteActivity: (activityId: string) => void;
  onUpdateActivity: (activityId: string, updates: Partial<Activity>) => void;
  onUpdateTransport: (
    activityId: string,
    details: {
      transportDistanceKm?: number;
      transportFare?: number;
      transportDurationMinutes?: number;
      transportMode?: string;
      transportRouteSteps?: Activity['transportRouteSteps'];
      transportEstimateSource?: 'demo' | 'manual' | 'otp';
      latitude?: number;
      longitude?: number;
    },
  ) => void;
  dayPassPlans: Record<number, DayPassPlan>;
  onUpdateDayPass: (day: number, plan: DayPassPlan) => void;
  onOpenBudgetAnalysis: () => void;
  onOpenAlternatives: () => void;
  onOpenAiConsultant: () => void;
  onOpenShareModal: () => void;
}

interface RoutePlaceLookup {
  activityId: string;
  places: GooglePlace[];
}

const ROUTE_ORIGIN_ID = '__route-origin__';

export default function Itinerary({
  itinerary,
  pendingPlace,
  onPendingPlaceHandled,
  onImportFile,
  tripStartDate,
  onTripStartDateChange,
  budgetTotal,
  budgetSpent,
  dayCount,
  selectedDay,
  onSelectDay,
  onAddDay,
  onAddActivity,
  onDeleteActivity,
  onUpdateActivity,
  onUpdateTransport,
  dayPassPlans,
  onUpdateDayPass,
  onOpenBudgetAnalysis,
  onOpenAlternatives,
  onOpenAiConsultant,
  onOpenShareModal,
}: ItineraryProps) {
  const dayActivities = itinerary.filter((activity) => (activity.dayNumber ?? 1) === selectedDay);
  const dayTransportFare = dayActivities.reduce((sum, activity) => sum + (activity.transportFare ?? 0), 0);
  const dayTransportDistance = dayActivities.reduce((sum, activity) => sum + (activity.transportDistanceKm ?? 0), 0);
  const hasUnpricedOtpRoute = dayActivities.some(
    (activity) => activity.transportEstimateSource === 'otp' && activity.transportFare === undefined,
  );
  const currentDayPass = dayPassPlans[selectedDay] ?? { name: '', price: '', area: '', startLocation: '' };
  const { name: dayPassName, price: dayPassPrice, area: dayPassArea } = currentDayPass;
  const updateDayPass = (updates: Partial<DayPassPlan>) => {
    onUpdateDayPass(selectedDay, { ...currentDayPass, ...updates });
  };
  const numericDayPassPrice = Number(dayPassPrice);
  const hasDayPassPrice = dayPassPrice !== '' && Number.isFinite(numericDayPassPrice) && numericDayPassPrice >= 0;
  const dayPassSearchArea = dayPassArea.trim()
    || dayActivities.find((activity) => activity.locationName)?.locationName
    || 'Japan';
  const dayPassSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(`${dayPassSearchArea} public transport day pass official`)}`;
  const budgetPercent = budgetTotal > 0 ? Math.min(100, Math.round((budgetSpent / budgetTotal) * 100)) : 0;
  const budgetRemaining = Math.max(0, budgetTotal - budgetSpent);
  const [swappedLunch, setSwappedLunch] = useState(false);
  const [showAddOptions, setShowAddOptions] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const manualFormRef = useRef<HTMLFormElement>(null);
  const priceEstimateRequestId = useRef(0);
  const [placeDate, setPlaceDate] = useState(() => addDaysToDate(tripStartDate, selectedDay - 1));
  const [placeName, setPlaceName] = useState('');
  const [placeDescription, setPlaceDescription] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [category, setCategory] = useState<Activity['category']>('Sightseeing');
  const [cost, setCost] = useState('');
  const [formError, setFormError] = useState('');
  const [priceEstimate, setPriceEstimate] = useState<AiPriceEstimate | null>(null);
  const [priceEstimateDate, setPriceEstimateDate] = useState('');
  const [priceEstimateUnavailable, setPriceEstimateUnavailable] = useState(false);
  const [isEstimatingPrice, setIsEstimatingPrice] = useState(false);
  const [priceEstimateError, setPriceEstimateError] = useState('');
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null);
  const [placeSearch, setPlaceSearch] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [placeResults, setPlaceResults] = useState<GooglePlace[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [placeSearchError, setPlaceSearchError] = useState('');
  const [selectedLatitude, setSelectedLatitude] = useState<number | undefined>();
  const [selectedLongitude, setSelectedLongitude] = useState<number | undefined>();
  const [routeDate, setRouteDate] = useState(getTodayDateString);
  const [routeTime, setRouteTime] = useState('15:00');
  const [routePreference, setRoutePreference] = useState<'fastest' | 'cheapest'>('fastest');
  const [routeOptions, setRouteOptions] = useState<TransitRouteOption[]>([]);
  const [routePlaceLookup, setRoutePlaceLookup] = useState<RoutePlaceLookup | null>(null);
  const [isFindingPlaceCoordinates, setIsFindingPlaceCoordinates] = useState(false);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [isFindingRoutes, setIsFindingRoutes] = useState(false);
  const [isLocatingOrigin, setIsLocatingOrigin] = useState(false);
  const [locationStatus, setLocationStatus] = useState('');
  const [routeStatus, setRouteStatus] = useState('');
  const [routeError, setRouteError] = useState('');
  const activeActivity = selectedActivity
    ? itinerary.find((activity) => activity.id === selectedActivity.id) ?? selectedActivity
    : null;
  const activeActivityIndex = activeActivity
    ? dayActivities.findIndex((activity) => activity.id === activeActivity.id)
    : -1;
  const activeActivityDate = activeActivity
    ? addDaysToDate(tripStartDate, (activeActivity.dayNumber ?? 1) - 1)
    : '';
  const previousTransitActivity = activeActivityIndex > 0
    ? dayActivities[activeActivityIndex - 1]
    : undefined;
  const activeTransitOrigin = activeActivityIndex > 0
    ? previousTransitActivity?.locationName || previousTransitActivity?.title || ''
    : currentDayPass.startLocation?.trim() || '';

  useEffect(() => {
    priceEstimateRequestId.current += 1;
    setPriceEstimate(null);
    setPriceEstimateDate('');
    setPriceEstimateUnavailable(false);
    setPriceEstimateError('');
  }, [activeActivity?.id, activeActivityDate]);

  const updateActivityTransport = (
    activityId: string,
    details: {
      transportDistanceKm?: number;
      transportFare?: number;
      transportDurationMinutes?: number;
      transportMode?: string;
      transportRouteSteps?: Activity['transportRouteSteps'];
      transportEstimateSource?: 'demo' | 'manual' | 'otp';
      latitude?: number;
      longitude?: number;
    },
  ) => {
    onUpdateTransport(activityId, details);
    setSelectedActivity((current) =>
      current?.id === activityId ? { ...current, ...details } : current,
    );
  };

  useEffect(() => {
    const query = placeSearch.trim();
    if (!showManualForm || query.length < 2 || (selectedLocation && placeName === query)) {
      setPlaceResults([]);
      setIsSearchingPlaces(false);
      setPlaceSearchError('');
      return;
    }

    const controller = new AbortController();
    let isCurrentRequest = true;
    const timeoutId = window.setTimeout(() => {
      setIsSearchingPlaces(true);
      setPlaceSearchError('');
      api.fetchPlaces(query, 'Japan', controller.signal)
        .then((places) => {
          if (isCurrentRequest) setPlaceResults(places);
        })
        .catch((error: unknown) => {
          if (isCurrentRequest && !(error instanceof DOMException && error.name === 'AbortError')) {
            setPlaceSearchError(error instanceof Error ? error.message : 'Unable to search for places.');
            setPlaceResults([]);
          }
        })
        .finally(() => {
          if (isCurrentRequest) setIsSearchingPlaces(false);
        });
    }, 300);

    return () => {
      isCurrentRequest = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [placeName, placeSearch, selectedLocation, showManualForm]);

  useEffect(() => {
    if (!selectedActivity) return undefined;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedActivity(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selectedActivity]);

  useEffect(() => {
    if (!pendingPlace) return;

    const isRestaurant = pendingPlace.category === 'Restaurant';
    const halalNote = pendingPlace.halalStatus === 'mentioned'
      ? 'Halal is mentioned in the listing; please confirm with the venue.'
      : pendingPlace.halalStatus === 'not-halal'
        ? 'The listing says this restaurant is not halal.'
        : 'Halal status is not listed; please confirm with the venue.';
    const estimatedCost = pendingPlace.budgetEstimateAmount
      ?? (parseInt(pendingPlace.estimatedCost.adult.replace(/[^0-9]/g, ''), 10) || 0);

    setPlaceName(pendingPlace.name);
    setPlaceSearch(pendingPlace.name);
    setPlaceDescription(`Visit ${pendingPlace.name} in ${pendingPlace.locationName}.${isRestaurant ? ` ${halalNote}` : ''}`);
    setSelectedLocation(pendingPlace.locationName);
    setSelectedLatitude(pendingPlace.latitude);
    setSelectedLongitude(pendingPlace.longitude);
    setCategory(isRestaurant ? 'Dining' : pendingPlace.category === 'Mosque' ? 'Prayer' : 'Sightseeing');
    setCost(estimatedCost ? String(estimatedCost) : '');
    setPlaceDate(addDaysToDate(tripStartDate, selectedDay - 1));
    setFormError('');
    setShowAddOptions(false);
    setShowManualForm(true);
    onPendingPlaceHandled();
  }, [pendingPlace, onPendingPlaceHandled, selectedDay, tripStartDate]);

  useEffect(() => {
    if (showManualForm) {
      manualFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [showManualForm]);

  const selectPlace = (place: GooglePlace) => {
    const placeNameText = place.displayName?.text || 'Unnamed place';
    const categoryNames = [
      place.primaryTypeDisplayName?.text,
      ...(place.types ?? []).map((type) => type.replaceAll('_', ' ')),
    ].filter((type): type is string => Boolean(type));
    const placeType = `${placeNameText} ${categoryNames.join(' ')}`;
    const selectedCategory: Activity['category'] = /\bmosque\b/i.test(placeType)
      ? 'Prayer'
      : /\b(restaurant|cafe|food|coffee|eatery|bakery|meal takeaway|fast food)\b/i.test(placeType)
        ? 'Dining'
        : 'Sightseeing';
    const locationName = place.formattedAddress || '';

    setPlaceName(placeNameText);
    setPlaceDescription(`Listed as ${categoryNames[0] ?? 'a place'}${locationName ? ` at ${locationName}` : ''} on Google Maps.`);
    setSelectedLocation(locationName);
    setSelectedLatitude(place.location?.latitude);
    setSelectedLongitude(place.location?.longitude);
    setCategory(selectedCategory);
    setPlaceSearch(placeNameText);
    setPlaceResults([]);
  };

  const handleManualSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (endTime <= startTime) {
      setFormError('End time must be later than start time.');
      return;
    }
    const costAmount = Number(cost) || 0;
    if (!isDateString(placeDate) || placeDate < tripStartDate) {
      setFormError('Choose a valid date on or after the trip start date.');
      return;
    }
    onAddActivity({
      id: `manual-${Date.now()}`,
      timeRange: `${startTime} - ${endTime}`,
      title: placeName.trim(),
      description: placeDescription.trim() || `Visit ${placeName.trim()}.`,
      category,
      costLabel: costAmount ? `¥${costAmount.toLocaleString()}` : 'Free',
      costAmount,
      dayNumber: getDayNumberForDate(placeDate, tripStartDate),
      locationName: selectedLocation || undefined,
      latitude: selectedLatitude,
      longitude: selectedLongitude,
    });
    setPlaceName('');
    setPlaceDescription('');
    setPlaceSearch('');
    setSelectedLocation('');
    setSelectedLatitude(undefined);
    setSelectedLongitude(undefined);
    setStartTime('');
    setEndTime('');
    setCategory('Sightseeing');
    setCost('');
    setPlaceDate(addDaysToDate(tripStartDate, selectedDay - 1));
    setFormError('');
    setShowManualForm(false);
    setShowAddOptions(false);
  };

  const estimateActivityPrice = async () => {
    if (!activeActivity) return;
    const requestedDate = activeActivityDate;
    const requestId = priceEstimateRequestId.current + 1;
    priceEstimateRequestId.current = requestId;
    setIsEstimatingPrice(true);
    setPriceEstimate(null);
    setPriceEstimateDate('');
    setPriceEstimateUnavailable(false);
    setPriceEstimateError('');
    try {
      const estimate = await requestAiPriceEstimate({
        placeName: activeActivity.title,
        locationName: activeActivity.locationName || 'Japan',
        date: requestedDate,
        category: activeActivity.category,
      });
      if (requestId !== priceEstimateRequestId.current) return;
      setPriceEstimate(estimate);
      setPriceEstimateDate(requestedDate);
      setPriceEstimateUnavailable(estimate === null);
    } catch (error) {
      if (requestId !== priceEstimateRequestId.current) return;
      setPriceEstimateError(error instanceof Error && error.name === 'TimeoutError'
        ? 'The price estimate timed out. Check the AI service connection and try again.'
        : error instanceof Error ? error.message : 'Could not estimate a price for this place.');
    } finally {
      if (requestId === priceEstimateRequestId.current) setIsEstimatingPrice(false);
    }
  };

  const orderedRouteOptions = [...routeOptions].sort((first, second) => {
    if (routePreference === 'fastest') {
      return first.durationMinutes - second.durationMinutes;
    }
    if (first.fareAmount !== undefined && second.fareAmount !== undefined) {
      return first.fareAmount - second.fareAmount || first.durationMinutes - second.durationMinutes;
    }
    if (first.fareAmount !== undefined) return -1;
    if (second.fareAmount !== undefined) return 1;
    return first.durationMinutes - second.durationMinutes;
  });
  const fastestRouteOption = [...routeOptions].sort((first, second) =>
    first.durationMinutes - second.durationMinutes
    || (first.fareAmount ?? Number.MAX_SAFE_INTEGER) - (second.fareAmount ?? Number.MAX_SAFE_INTEGER),
  )[0];
  const cheapestRouteOption = [...routeOptions]
    .filter((route) => route.fareAmount !== undefined)
    .sort((first, second) =>
      (first.fareAmount ?? 0) - (second.fareAmount ?? 0)
      || first.durationMinutes - second.durationMinutes,
    )[0];

  const findPlaceCoordinates = async (query: string, near: string, activityId: string) => {
    setIsFindingPlaceCoordinates(true);
    setRouteStatus('');
    setRouteError('');
    setRoutePlaceLookup(null);
    try {
      const places = await api.fetchPlaces(query, near || 'Japan');
      const placesWithCoordinates = places.filter(
        (place) => Number.isFinite(place.location?.latitude) && Number.isFinite(place.location?.longitude),
      );
      if (placesWithCoordinates.length === 0) {
        setRouteError(`Google Maps could not find a mappable place for “${query}”. Try a more specific name or use GPS.`);
        return;
      }
      setRoutePlaceLookup({ activityId, places: placesWithCoordinates });
      setRouteError('Choose the matching Google Maps place below, then find the route again.');
    } catch (error) {
      setRouteError(error instanceof Error ? error.message : 'Could not search Google Maps for this place.');
    } finally {
      setIsFindingPlaceCoordinates(false);
    }
  };

  const findOtpRoutes = async () => {
    if (!activeActivity) return;
    setRouteStatus('');
    setRoutePlaceLookup(null);
    if (!isDateString(routeDate)) {
      setRouteError('Choose a valid travel date.');
      return;
    }

    let from = previousTransitActivity
      ? previousTransitActivity.latitude !== undefined && previousTransitActivity.longitude !== undefined
        ? { latitude: previousTransitActivity.latitude, longitude: previousTransitActivity.longitude }
        : undefined
      : currentDayPass.startLatitude !== undefined && currentDayPass.startLongitude !== undefined
        ? { latitude: currentDayPass.startLatitude, longitude: currentDayPass.startLongitude }
        : undefined;

    if (!from) {
      if (previousTransitActivity) {
        await findPlaceCoordinates(
          previousTransitActivity.title,
          previousTransitActivity.locationName || 'Japan',
          previousTransitActivity.id,
        );
      } else if (currentDayPass.startLocation?.trim()) {
        await findPlaceCoordinates(currentDayPass.startLocation.trim(), currentDayPass.area || 'Japan', ROUTE_ORIGIN_ID);
      } else {
        setRouteError('Enter your starting station or place, or use GPS to set your current location.');
      }
      return;
    }
    if (activeActivity.latitude === undefined || activeActivity.longitude === undefined) {
      await findPlaceCoordinates(
        activeActivity.title,
        activeActivity.locationName || 'Japan',
        activeActivity.id,
      );
      return;
    }

    setIsFindingRoutes(true);
    setRouteError('');
    setRouteOptions([]);
    setSelectedRouteIndex(0);
    try {
      const routes = await api.fetchTransitRoutes({
        from,
        to: { latitude: activeActivity.latitude, longitude: activeActivity.longitude },
        date: routeDate,
        time: routeTime,
      });
      setRouteOptions(routes);
      onUpdateActivity(activeActivity.id, { transportRouteOptions: routes });
      setSelectedActivity((current) => current?.id === activeActivity.id
        ? { ...current, transportRouteOptions: routes }
        : current);
      if (routes.length === 0) setRouteError('No train or subway route was found for this time in the loaded transit data. Routes using buses or other transport are not shown.');
    } catch (error) {
      setRouteError(error instanceof Error ? error.message : 'OpenTripPlanner could not find routes.');
    } finally {
      setIsFindingRoutes(false);
    }
  };

  const selectRoutePlace = (activity: Activity, place: GooglePlace) => {
    const locationName = place.formattedAddress || activity.locationName;
    const coordinates = {
      latitude: place.location?.latitude,
      longitude: place.location?.longitude,
      ...(locationName ? { locationName } : {}),
    };
    onUpdateActivity(activity.id, coordinates);
    setSelectedActivity((current) => current?.id === activity.id ? { ...current, ...coordinates } : current);
    setRoutePlaceLookup(null);
    setRouteError('');
    setRouteStatus(`${place.displayName?.text || activity.title} coordinates selected from Google Maps. Confirm the result before routing.`);
  };

  const selectRouteOrigin = (place: GooglePlace) => {
    updateDayPass({
      startLocation: place.displayName?.text || place.formattedAddress || currentDayPass.startLocation,
      startLatitude: place.location?.latitude,
      startLongitude: place.location?.longitude,
    });
    setRoutePlaceLookup(null);
    setRouteError('');
    setRouteStatus(`${place.displayName?.text || 'Starting place'} selected from Google Maps. Find the route again to continue.`);
  };

  const useCurrentLocation = () => {
    if (!window.isSecureContext) {
      setLocationStatus('');
      setRouteError('GPS requires a secure page. Use localhost or open the app over HTTPS, then allow location access in your browser.');
      return;
    }
    if (!navigator.geolocation) {
      setLocationStatus('');
      setRouteError('Location access is not available in this browser.');
      return;
    }
    setIsLocatingOrigin(true);
    setLocationStatus('');
    setRouteError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateDayPass({
          startLocation: 'Current location',
          startLatitude: position.coords.latitude,
          startLongitude: position.coords.longitude,
        });
        setLocationStatus(`GPS location set (about ${Math.round(position.coords.accuracy)} m accuracy).`);
        setIsLocatingOrigin(false);
      },
      (error) => {
        setLocationStatus('');
        setRouteError(error.code === error.PERMISSION_DENIED
          ? 'Location permission was denied. Allow it in your browser settings, or enter a starting station/place instead.'
          : error.code === error.TIMEOUT
            ? 'GPS timed out. Move to a place with a clearer signal and try again.'
            : 'Your location is unavailable. Check device location settings or enter a starting station/place instead.');
        setIsLocatingOrigin(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const applyOtpRoute = () => {
    const route = orderedRouteOptions[selectedRouteIndex];
    if (!route || !activeActivity) return;
    updateActivityTransport(activeActivity.id, {
      transportDistanceKm: route.distanceKm,
      transportFare: route.fareAmount,
      transportDurationMinutes: route.durationMinutes,
      transportMode: route.mode,
      transportRouteSteps: route.steps,
      transportEstimateSource: 'otp',
    });
  };

  const openActivityDetails = (activity: Activity) => {
    setSelectedActivity(activity);
    setRouteOptions(activity.transportRouteOptions ?? []);
    setRoutePlaceLookup(null);
    setSelectedRouteIndex(0);
    setRouteStatus('');
    setRouteError('');
    setLocationStatus('');
    setPriceEstimate(null);
    setPriceEstimateUnavailable(false);
    setPriceEstimateError('');
    const plannedStartTime = activity.timeRange.match(/(\d{1,2}:\d{2})/);
    if (plannedStartTime) setRouteTime(plannedStartTime[1]);
  };

  return (
    <div className="itinerary">
      {activeActivity && (
        <div
          className="itinerary__detail-backdrop"
          onClick={() => setSelectedActivity(null)}
          role="presentation"
        >
          <section
            className="itinerary__detail-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="itinerary-detail-title"
            aria-describedby="itinerary-detail-description"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="itinerary__detail-close"
              aria-label="Close place details"
              onClick={() => setSelectedActivity(null)}
            >
              <X className="itinerary__small-icon" />
            </button>
            <span className="itinerary__detail-category">{activeActivity.category}</span>
            <h2 id="itinerary-detail-title">{activeActivity.title}</h2>
            <p id="itinerary-detail-description" className="itinerary__detail-description">{activeActivity.description}</p>
            {activeActivity.locationName && (
              <p className="itinerary__detail-location"><MapPin className="itinerary__small-icon" />{activeActivity.locationName}</p>
            )}
            <div className="itinerary__detail-facts">
              <div><span>Planned time</span><strong>{activeActivity.timeRange}</strong></div>
              <div><span>Estimated cost</span><strong>{activeActivity.costLabel}</strong></div>
            </div>
            <label className="itinerary__field">
              Visit date
              <input
                type="date"
                min={tripStartDate}
                value={activeActivityDate}
                onChange={(event) => {
                  const date = event.target.value;
                  if (!isDateString(date) || date < tripStartDate) return;
                  priceEstimateRequestId.current += 1;
                  setPriceEstimate(null);
                  setPriceEstimateDate('');
                  setPriceEstimateUnavailable(false);
                  setPriceEstimateError('');
                  onUpdateActivity(activeActivity.id, { dayNumber: getDayNumberForDate(date, tripStartDate) });
                }}
              />
            </label>
            <p className="itinerary__detail-note">Place information and prices may change. Confirm current details with the venue before your visit.</p>
            <section className="itinerary__detail-price-estimate" aria-label="AI price estimate">
              <div>
                <h3>Price estimate for this date</h3>
                <p>AI planning estimate only—not a live or confirmed venue price.</p>
              </div>
              <button type="button" onClick={estimateActivityPrice} disabled={isEstimatingPrice}>
                {isEstimatingPrice ? 'Estimating…' : 'Estimate price'}
              </button>
              {priceEstimateError && <p className="itinerary__place-search-error" role="alert">{priceEstimateError}</p>}
              {(!priceEstimate || priceEstimateDate !== activeActivityDate) && !isEstimatingPrice && !priceEstimateError && (
                <p className="itinerary__detail-transit-disclaimer">
                  {priceEstimateUnavailable && priceEstimateDate === activeActivityDate
                    ? 'AI could not provide a useful estimate for this place. Check with the venue directly.'
                    : 'Verify any price with the venue. Seasonal or date-specific changes may not be reflected.'}
                </p>
              )}
              {priceEstimate && priceEstimateDate === activeActivityDate && (
                <>
                  <p className="itinerary__detail-price-result">
                    ¥{priceEstimate.minimum.toLocaleString()}–¥{priceEstimate.maximum.toLocaleString()}
                    {priceEstimate.explanation && <span>{priceEstimate.explanation}</span>}
                  </p>
                  <button
                    type="button"
                    className="itinerary__detail-price-apply"
                    onClick={() => {
                      const amount = Math.round((priceEstimate.minimum + priceEstimate.maximum) / 2);
                      onUpdateActivity(activeActivity.id, {
                        costAmount: amount,
                        costLabel: `AI estimate ¥${priceEstimate.minimum.toLocaleString()}–¥${priceEstimate.maximum.toLocaleString()}`,
                      });
                    }}
                  >
                    Use this estimate
                  </button>
                </>
              )}
            </section>
            {activeActivityIndex >= 0 && (
              <>
                <section className="itinerary__detail-transit" aria-label="Transit estimate to this stop">
                  <div className="itinerary__detail-transit-heading">
                    <div>
                      <h3>Getting here</h3>
                      <p>
                        {activeTransitOrigin
                          ? `${activeTransitOrigin} → ${activeActivity.title}`
                          : `Starting point → ${activeActivity.title}`}
                      </p>
                    </div>
                  </div>
                  <p className="itinerary__detail-transit-disclaimer">
                    {activeActivity.transportEstimateSource === 'otp'
                      ? 'Live train/subway route from OpenTripPlanner. Fare is shown only when the transit data provides it.'
                      : 'We’ll show train/subway routes and fares from the live transit data. Bus and other transport routes are not shown.'}
                  </p>
                  <div className="itinerary__transit-leg-fields">
                    {activeActivityIndex === 0 && (
                      <label>
                        Starting station or place
                        <input
                          value={currentDayPass.startLocation ?? ''}
                          onChange={(event) => updateDayPass({
                            startLocation: event.target.value,
                            startLatitude: undefined,
                            startLongitude: undefined,
                          })}
                          placeholder="e.g. Osaka-Umeda Station or hotel name"
                        />
                      </label>
                    )}
                    {activeActivityIndex === 0 && (
                      <p className="itinerary__day-pass-note">
                        Enter your starting station or hotel, or use GPS. We’ll match it on Google Maps—no coordinates needed.
                      </p>
                    )}
                    {activeActivityIndex > 0 && (
                      <p className="itinerary__day-pass-note">
                        We’ll route from the previous stop. If it’s not on the map yet, we’ll ask you to choose its match.
                      </p>
                    )}
                    {routePlaceLookup && (
                      <div className="itinerary__place-results" role="listbox" aria-label="Google Maps place matches">
                        <p className="itinerary__day-pass-note">Choose the correct place to continue:</p>
                        {routePlaceLookup.places.map((place) => (
                          <button
                            key={place.id}
                            type="button"
                            className="itinerary__place-result"
                            role="option"
                            onClick={() => {
                              if (routePlaceLookup.activityId === ROUTE_ORIGIN_ID) {
                                selectRouteOrigin(place);
                              } else {
                                const target = routePlaceLookup.activityId === activeActivity.id
                                  ? activeActivity
                                  : previousTransitActivity;
                                if (target) selectRoutePlace(target, place);
                              }
                            }}
                          >
                            <strong>{place.displayName?.text || 'Unnamed place'}</strong>
                            <span>{place.formattedAddress || 'Address not listed'}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {activeActivityIndex === 0 && (
                    <>
                      <button
                        type="button"
                        onClick={useCurrentLocation}
                        disabled={isLocatingOrigin}
                      >
                        {isLocatingOrigin ? 'Getting location…' : 'Use current location'}
                      </button>
                      {locationStatus && <p className="itinerary__day-pass-note" role="status">{locationStatus}</p>}
                    </>
                  )}
                  <div className="itinerary__transit-leg-fields">
                    <label>
                      Travel date
                      <input type="date" value={routeDate} onChange={(event) => setRouteDate(event.target.value)} />
                    </label>
                    <label>
                      Leave at
                      <input type="time" value={routeTime} onChange={(event) => setRouteTime(event.target.value)} />
                    </label>
                    <label>
                      Prefer route
                      <select value={routePreference} onChange={(event) => {
                        setRoutePreference(event.target.value as 'fastest' | 'cheapest');
                        setSelectedRouteIndex(0);
                      }}>
                        <option value="fastest">Fastest</option>
                        <option value="cheapest">Cheapest (if fares exist)</option>
                      </select>
                    </label>
                  </div>
                  <button type="button" onClick={() => void findOtpRoutes()} disabled={isFindingRoutes || isFindingPlaceCoordinates}>
                    {isFindingRoutes ? 'Finding train routes…' : isFindingPlaceCoordinates ? 'Finding place…' : 'Find train/subway route'}
                  </button>
                  {routeError && <p className="itinerary__day-pass-note" role="alert">{routeError}</p>}
                  {routeStatus && <p className="itinerary__day-pass-note" role="status">{routeStatus}</p>}
                  {orderedRouteOptions.length > 0 && (
                    <div className="itinerary__otp-route-list" role="group" aria-label="OpenTripPlanner route options">
                      {orderedRouteOptions.map((route, index) => (
                        <button
                          key={`${route.durationMinutes}-${route.distanceKm}-${route.mode}-${index}`}
                          type="button"
                          className={`itinerary__otp-route-option ${selectedRouteIndex === index ? 'itinerary__otp-route-option--selected' : ''}`}
                          aria-pressed={selectedRouteIndex === index}
                          onClick={() => setSelectedRouteIndex(index)}
                        >
                          <strong>
                            {[route === fastestRouteOption ? 'Fastest' : '', route === cheapestRouteOption ? 'Cheapest' : '']
                              .filter(Boolean)
                              .join(' · ') || `Route option ${index + 1}`}
                          </strong>
                          <span>{route.fareAmount !== undefined ? `¥${route.fareAmount.toLocaleString()}` : 'Fare not provided by transit data'}</span>
                          <span>{route.durationMinutes} min · {route.transfers} transfers</span>
                          <span className="itinerary__otp-route-steps">
                            {route.steps.map((step, stepIndex) => (
                              <span key={`${step.line}-${stepIndex}`}>
                                {stepIndex > 0 ? 'Change to ' : ''}
                                <strong>{step.line}</strong>: {step.from} → {step.to} ({step.durationMinutes} min)
                              </span>
                            ))}
                          </span>
                        </button>
                      ))}
                      <button type="button" onClick={applyOtpRoute}>Use selected route in budget</button>
                    </div>
                  )}
                  {orderedRouteOptions.length === 0 && activeActivity.transportRouteSteps?.length ? (
                    <div className="itinerary__saved-route" aria-label="Saved train and subway route">
                      <strong>Saved train/subway route</strong>
                      <span>
                        {activeActivity.transportFare !== undefined
                          ? `Fare: ¥${activeActivity.transportFare.toLocaleString()}`
                          : 'Fare not provided by transit data'}
                        {activeActivity.transportDurationMinutes !== undefined
                          ? ` · ${activeActivity.transportDurationMinutes} min`
                          : ''}
                      </span>
                      {activeActivity.transportRouteSteps.map((step, index) => (
                        <span key={`${step.line}-${index}`}>
                          {index > 0 ? 'Change to ' : ''}
                          <strong>{step.line}</strong>: {step.from} → {step.to} ({step.durationMinutes} min)
                        </span>
                      ))}
                    </div>
                  ) : null}
                  <div className="itinerary__detail-transit-facts">
                    <span>Train/subway fare: <strong>{activeActivity.transportFare !== undefined ? `¥${activeActivity.transportFare.toLocaleString()}` : 'Not estimated'}</strong></span>
                    {activeActivity.transportDurationMinutes !== undefined && (
                      <span>Journey time: <strong>{activeActivity.transportDurationMinutes} min</strong></span>
                    )}
                  </div>
                </section>

                <section className="itinerary__detail-day-pass">
                  <div className="itinerary__detail-transit-heading">
                    <div>
                      <h3>Day pass comparison · Day {selectedDay}</h3>
                      <p>
                        Today’s estimated transit total: ¥{dayTransportFare.toLocaleString()}
                        {hasUnpricedOtpRoute ? ' (partial; some OTP fares are missing)' : ''}
                      </p>
                    </div>
                    <a href={dayPassSearchUrl} target="_blank" rel="noreferrer">
                      Find local passes <Navigation className="itinerary__small-icon" />
                    </a>
                  </div>
                  <div className="itinerary__day-pass-fields">
                    <label>
                      Area / city
                      <input value={dayPassArea} onChange={(event) => updateDayPass({ area: event.target.value })} placeholder={dayPassSearchArea} />
                    </label>
                    <label>
                      Pass name
                      <input value={dayPassName} onChange={(event) => updateDayPass({ name: event.target.value })} placeholder="e.g. City subway day pass" />
                    </label>
                    <label>
                      Pass price (¥)
                      <input type="number" min="0" step="1" value={dayPassPrice} onChange={(event) => updateDayPass({ price: event.target.value })} placeholder="Enter local price" />
                    </label>
                  </div>
                  {hasDayPassPrice && dayTransportFare > 0 && !hasUnpricedOtpRoute && (
                    <p className={`itinerary__day-pass-result ${numericDayPassPrice < dayTransportFare ? 'itinerary__day-pass-result--save' : ''}`}>
                      {numericDayPassPrice < dayTransportFare
                        ? `${dayPassName.trim() || 'This pass'} could save ¥${(dayTransportFare - numericDayPassPrice).toLocaleString()} versus individual fares.`
                        : numericDayPassPrice > dayTransportFare
                          ? `Pay-as-you-go is ¥${(numericDayPassPrice - dayTransportFare).toLocaleString()} cheaper.`
                          : 'The pass and individual fare estimates are the same.'}
                      {' '}Confirm current price and coverage with the operator.
                    </p>
                  )}
                  {hasUnpricedOtpRoute && <p className="itinerary__day-pass-note">Some OTP routes have no fare in the imported feed. Add those fares manually before comparing a day pass.</p>}
                  {!hasUnpricedOtpRoute && dayTransportFare === 0 && <p className="itinerary__day-pass-note">Add fare estimates for this day to compare with a pass. Availability and prices vary by city.</p>}
                </section>
              </>
            )}
          </section>
        </div>
      )}
      {/* Left/Main Timeline Column */}
      <div className="itinerary__main">
        {/* Budget & Assistant Promos */}
        <section className="itinerary__promos">
          {/* Quick Trip Budget Card */}
          <div
            onClick={onOpenBudgetAnalysis}
            className="itinerary__budget-card"
          >
            <div className="itinerary__card-heading">
              <h2 className="itinerary__eyebrow">Trip Budget</h2>
              <span className="itinerary__city-badge">
                Japan
              </span>
            </div>
            <div>
              <div className="itinerary__budget-details">
                <div className="itinerary__amount-group">
                  <span className="itinerary__amount">
                    ¥{budgetSpent.toLocaleString()}
                  </span>
                  <span className="itinerary__budget-limit">
                    / ¥{budgetTotal.toLocaleString()}
                  </span>
                </div>
                <span className="itinerary__budget-percent">
                  {budgetPercent}%
                </span>
              </div>
              {/* Progress Bar */}
              <div className="itinerary__progress-track">
                <div
                  className="itinerary__progress-value"
                  style={{ width: `${budgetPercent}%` }}
                ></div>
              </div>
              <p className="itinerary__remaining">
                ¥{budgetRemaining.toLocaleString()} remaining for the trip
              </p>
            </div>
          </div>

          {/* AI Guide promo */}
          <div
            onClick={onOpenAiConsultant}
            className="itinerary__assistant-card"
          >
            <div className="itinerary__assistant-decoration"></div>
            <div className="itinerary__assistant-content">
              <div className="itinerary__assistant-heading">
                <h2 className="itinerary__assistant-title">AI Travel Consultant</h2>
                <Sparkles className="itinerary__sparkles" />
              </div>
              <p className="itinerary__assistant-description">
                Need help finding cheap certified spots or adjusting your schedule? Let your smart assistant plan for you.
              </p>
              <button className="itinerary__assistant-button">
                Open Assistant <ArrowRight className="itinerary__arrow-icon" />
              </button>
            </div>
          </div>
        </section>

        {/* Timeline Itinerary Section */}
        <section className="itinerary__timeline">
          <div className="itinerary__timeline-heading">
            <h2 className="itinerary__timeline-title">Your Trip Itinerary</h2>
            <label className="itinerary__trip-start">
              Trip starts
              <input
                type="date"
                value={tripStartDate}
                onChange={(event) => {
                  if (isDateString(event.target.value)) onTripStartDateChange(event.target.value);
                }}
              />
            </label>
          </div>

          <ItineraryImport
            currentTripStartDate={tripStartDate}
            onImport={onImportFile}
          />

          <div className="itinerary__day-selector" role="tablist" aria-label="Trip days">
            {Array.from({ length: dayCount }, (_, index) => index + 1).map((day) => (
              <button
                key={day}
                type="button"
                role="tab"
                aria-selected={selectedDay === day}
                className={`itinerary__day-tab ${selectedDay === day ? 'itinerary__day-tab--active' : ''}`}
                onClick={() => onSelectDay(day)}
              >
                <span>Day {day} · {formatTripDate(addDaysToDate(tripStartDate, day - 1))}</span>
                <span className="itinerary__day-count">
                  {itinerary.filter((activity) => (activity.dayNumber ?? 1) === day).length}
                </span>
              </button>
            ))}
            <button type="button" className="itinerary__add-day-button" onClick={onAddDay}>
              <Plus className="itinerary__small-icon" /> Add day
            </button>
          </div>

          <div className="itinerary__transit-summary" aria-label={`Day ${selectedDay} transport estimate`}>
            <Navigation className="itinerary__transit-summary-icon" />
            <span>Transport estimate · Day {selectedDay}</span>
            <strong>¥{dayTransportFare.toLocaleString()}</strong>
            <span>{dayTransportDistance.toFixed(1)} km</span>
          </div>

          <div className="itinerary__activity-list">
            {dayActivities.length === 0 && (
              <div className="itinerary__empty-day">
                <Calendar className="itinerary__empty-day-icon" />
                <p>No activities planned for Day {selectedDay} yet.</p>
                <span>Add a place manually or ask the AI travel guide to plan this day.</span>
              </div>
            )}
            {dayActivities.map((activity, index) => {
              const isMatsuri = activity.title === 'Matsuri Restaurant';
              return (
                <div key={activity.id} className="itinerary__activity-row">
                  {/* Vertical connecting line */}
                  {index < dayActivities.length - 1 && (
                    <div className="itinerary__connector"></div>
                  )}

                  {/* Icon Node */}
                  <div className="itinerary__activity-node-wrap">
                    <div
                      className={`itinerary__activity-node ${
                        activity.category === 'Sightseeing'
                          ? 'itinerary__activity-node--sightseeing'
                          : activity.category === 'Halal Food' || activity.category === 'Dining'
                          ? 'itinerary__activity-node--food'
                          : 'itinerary__activity-node--prayer'
                      }`}
                    >
                      {activity.category === 'Sightseeing'
                        ? '🏯'
                        : activity.category === 'Halal Food'
                          ? '🍜'
                          : activity.category === 'Dining'
                            ? '🍽️'
                            : '🕌'}
                    </div>
                  </div>

                  {/* Card content */}
                  <div
                    className="itinerary__activity-card"
                    role="button"
                    tabIndex={0}
                    aria-label={`View details for ${activity.title}`}
                    onClick={() => openActivityDetails(activity)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openActivityDetails(activity);
                      }
                    }}
                  >
                    <div className="itinerary__activity-heading">
                      <div>
                        <span className="itinerary__activity-time">
                          {activity.timeRange}
                        </span>
                        <h3 className="itinerary__activity-title">
                          {isMatsuri && swappedLunch ? 'Halal Bento Corner (Alternative)' : activity.title}
                        </h3>
                      </div>
                      <span className="itinerary__category">
                        {activity.category}
                      </span>
                    </div>

                    <p className="itinerary__description">
                      {isMatsuri && swappedLunch
                        ? 'Substituted with a budget-friendly Halal bento set to save ¥7,300 for Nara day excursions!'
                        : activity.description}
                    </p>

                    <div className="itinerary__activity-footer">
                      <div className="itinerary__cost">
                        <span>💰</span>
                        {isMatsuri && swappedLunch ? '¥1,200 Spent' : activity.costLabel}
                      </div>

                      {isMatsuri && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            if (swappedLunch) {
                                setSwappedLunch(false);
                            } else {
                              onOpenAlternatives();
                            }
                          }}
                          className="itinerary__alternative-button"
                          title="View alternative choices to save money"
                        >
                          {swappedLunch ? (
                            <>
                              <RefreshCw className="itinerary__small-icon" /> Revert Lunch
                            </>
                          ) : (
                            <>
                              <ArrowRightLeft className="itinerary__small-icon" /> Alternatives (-¥7.3k)
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onDeleteActivity(activity.id);
                        }}
                        className="itinerary__delete-button"
                        aria-label={`Delete ${activity.title} from itinerary`}
                        title="Delete activity"
                      >
                        <Trash2 className="itinerary__small-icon" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add Activity Button Card */}
          <button
            type="button"
            onClick={() => {
              setShowAddOptions((visible) => !visible);
              setShowManualForm(false);
            }}
            className="itinerary__add-button"
          >
            <Plus className="itinerary__add-icon" />
            <span className="itinerary__add-label">
              Add Activity to Itinerary
            </span>
          </button>
          {showAddOptions && (
            <div className="itinerary__add-options" role="group" aria-label="Choose how to add an activity">
              <button
                type="button"
                className="itinerary__choice-button"
                aria-expanded={showManualForm}
                aria-controls="itinerary-manual-form"
                onClick={() => {
                  setShowManualForm(true);
                  setShowAddOptions(false);
                  setPlaceDate(addDaysToDate(tripStartDate, selectedDay - 1));
                  setFormError('');
                }}
              >
                <MapPin className="itinerary__small-icon" /> Add manually
              </button>
              <button
                type="button"
                className="itinerary__choice-button itinerary__choice-button--ai"
                onClick={onOpenAiConsultant}
              >
                <Sparkles className="itinerary__small-icon" /> Ask the AI travel guide
              </button>
            </div>
          )}
          {showManualForm && (
            <form ref={manualFormRef} id="itinerary-manual-form" className="itinerary__manual-form" onSubmit={handleManualSubmit}>
              <h3 className="itinerary__manual-title">Add a place manually</h3>
              <button
                type="button"
                className="itinerary__manual-back"
                onClick={() => {
                  setShowManualForm(false);
                  setShowAddOptions(true);
                }}
              >
                Back to add options
              </button>
              <label className="itinerary__field">
                Search destination in Japan
                <input
                  required
                  value={placeSearch}
                  onChange={(event) => {
                    setPlaceSearch(event.target.value);
                    setPlaceName(event.target.value);
                    setPlaceDescription('');
                    setSelectedLocation('');
                  }}
                  placeholder="Start typing a place name..."
                  autoComplete="off"
                />
              </label>
              <label className="itinerary__field">
                Visit date
                <input
                  required
                  type="date"
                  min={tripStartDate}
                  value={placeDate}
                  onChange={(event) => setPlaceDate(event.target.value)}
                />
              </label>
              {isSearchingPlaces && <p className="itinerary__place-search-status">Searching places...</p>}
              {placeSearchError && <p className="itinerary__place-search-error" role="alert">{placeSearchError}</p>}
              {!isSearchingPlaces && !placeSearchError && !selectedLocation && placeSearch.trim().length >= 2 && placeResults.length === 0 && placeName === placeSearch && (
                <p className="itinerary__place-search-status">No matching places found. You can still use the name you entered.</p>
              )}
              {placeResults.length > 0 && (
                <div className="itinerary__place-results" role="listbox" aria-label="Place search results">
                  {placeResults.map((place) => {
                    const address = place.formattedAddress || '';
                    const name = place.displayName?.text || 'Unnamed place';
                    return (
                      <button
                        key={place.id}
                        type="button"
                        className="itinerary__place-result"
                        role="option"
                        aria-selected={placeName === name}
                        onClick={() => selectPlace(place)}
                      >
                        <strong>{name}</strong>
                        <span>{[place.primaryTypeDisplayName?.text, address].filter(Boolean).join(' · ')}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <label className="itinerary__field">
                Notes
                <textarea
                  value={placeDescription}
                  onChange={(event) => setPlaceDescription(event.target.value)}
                  placeholder="Add a note (optional)"
                  rows={2}
                />
              </label>
              <div className="itinerary__field-row">
                <label className="itinerary__field">
                  <span><Clock className="itinerary__small-icon" /> Start time</span>
                  <input required type="time" value={startTime} onChange={(event) => { setStartTime(event.target.value); setFormError(''); }} />
                </label>
                <label className="itinerary__field">
                  <span><Clock className="itinerary__small-icon" /> End time</span>
                  <input required type="time" value={endTime} min={startTime || undefined} onChange={(event) => { setEndTime(event.target.value); setFormError(''); }} />
                </label>
              </div>
              {formError && <p className="itinerary__form-error" role="alert">{formError}</p>}
              <div className="itinerary__field-row">
                <label className="itinerary__field">
                  Category
                  <select value={category} onChange={(event) => setCategory(event.target.value as Activity['category'])}>
                    <option value="Sightseeing">Sightseeing</option>
                    <option value="Halal Food">Halal Food</option>
                    <option value="Dining">Dining</option>
                    <option value="Prayer">Prayer</option>
                    <option value="Transit">Transit</option>
                  </select>
                </label>
                <label className="itinerary__field">
                  Estimated cost (¥)
                  <input type="number" min="0" step="1" value={cost} onChange={(event) => setCost(event.target.value)} placeholder="0" />
                </label>
              </div>
              <div className="itinerary__form-actions">
                <button type="button" className="itinerary__cancel-button" onClick={() => setShowManualForm(false)}>Cancel</button>
                <button type="submit" className="itinerary__save-button">Add to itinerary</button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Right Column (Desktop suggestions & Static Map view) */}
      <div className="itinerary__sidebar">
        <div className="itinerary__map-card">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuBN18w7oZ3dPH2Qsbm2wKZ5Z2wj3xzNb326lpHdUPERLkKODQV70u2zyKHty_7964znR2a2DapPkQfdIkv6h0VAmwJQOW8a4K_cqszzt4tNRFDCkAJVVm4Z_i3uyBuaTBAaAyvR3bFsFQ4OdFWdWmDDKUlwkF34S4Ewj7G4C8W3qSnPo3fuIOifmN4vJQrzZ482KxyQUPhv5Boc9gSxJfMcxoPQrOuMGndkL5M0jNS3yasV2glzRwdE1o37CgPNRntHDUArYHW3fCQh"
            alt="Osaka Map suggestions"
            className="itinerary__map-image"
          />
          <div className="itinerary__map-label">
            <MapPin className="itinerary__map-pin" />
            <span className="itinerary__map-caption">
              Osaka Active Grid
            </span>
          </div>
        </div>

        {/* Smart Recommendations */}
        <div className="itinerary__suggestions">
          <h3 className="itinerary__suggestions-heading">
            <Sparkles className="itinerary__suggestions-icon" /> Smart Suggestions
          </h3>
          <ul className="itinerary__suggestion-list">
            <li className="itinerary__suggestion">
              <div className="itinerary__suggestion-icon">
                🚄
              </div>
              <div>
                <h4 className="itinerary__suggestion-title">
                  Purchase ICOCA Transit Card
                </h4>
                <p className="itinerary__suggestion-copy">
                  Highly recommended for smooth transit between Namba Mosque and Osaka Castle. Saves up to 10 minutes.
                </p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
