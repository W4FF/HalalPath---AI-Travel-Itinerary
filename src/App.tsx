import React, { useCallback, useEffect, useMemo, useState } from 'react';
import './App.css';
import { Home, Compass, Calendar, MapPin, Menu, Bell, Sparkles, X, Heart, Shield, HelpCircle, Check, Share2, LoaderCircle, ScanLine } from 'lucide-react';
import { INITIAL_ITINERARY } from './data';
import { Place, Activity, BudgetPlan, TransitOrigin, Expense, SavedTrip } from './types';
import { AuthUser, GUEST_USER } from './types/auth';
import { logError, safeSync } from './utils/errorHandler';
import { getCurrentUser, signOut } from './utils/authService';
import { getTodayDateString, isDateString } from './utils/itineraryDate';
import { addDaysToDate } from './utils/itineraryDate';
import { deriveItineraryBudget } from './utils/budgetPlanning';
import { inferTripPrefecture } from './utils/tripPrefecture';
import { OptimizedRouteLeg } from './utils/routeOptimizer';

// Components
import AuthScreen from './components/AuthScreen';
import Dashboard from './components/Dashboard';
import Explore from './components/Explore';
import Itinerary from './components/Itinerary';
import PrayerSchedule from './components/PrayerSchedule';
import BudgetAnalysis from './components/BudgetAnalysis';
import Alternatives from './components/Alternatives';
import ShareModal from './components/ShareModal';
import AiChatAssistant from './components/AiChatAssistant';
import ProfileMenu from './components/ProfileMenu';
import IngredientChecker from './components/IngredientChecker';
import TripSetup from './components/TripSetup';

const DEFAULT_BUDGET_PLAN: BudgetPlan = {
  Food: 30000,
  'Public transport': 10000,
  Shopping: 15000,
  'Entry ticket': 15000,
};

function isBudgetPlan(value: unknown): value is BudgetPlan {
  if (typeof value !== 'object' || value === null) return false;
  return ['Food', 'Public transport', 'Shopping', 'Entry ticket'].every((category) => {
    const amount = (value as Record<string, unknown>)[category];
    return typeof amount === 'number' && Number.isFinite(amount) && amount >= 0;
  });
}

function isExpense(value: unknown): value is Expense {
  if (typeof value !== 'object' || value === null) return false;
  const expense = value as Record<string, unknown>;
  return typeof expense.id === 'string'
    && typeof expense.title === 'string'
    && ['Food', 'Public transport', 'Shopping', 'Entry ticket'].includes(String(expense.category))
    && typeof expense.amount === 'number'
    && Number.isFinite(expense.amount)
    && expense.amount >= 0
    && typeof expense.time === 'string'
    && (expense.date === undefined || isDateString(expense.date))
    && (expense.activityId === undefined || typeof expense.activityId === 'string')
    && (expense.receiptImage === undefined || typeof expense.receiptImage === 'string');
}

function isActivity(value: unknown): value is Activity {
  if (typeof value !== 'object' || value === null) return false;
  const activity = value as Record<string, unknown>;
  return typeof activity.id === 'string'
    && typeof activity.timeRange === 'string'
    && typeof activity.title === 'string'
    && typeof activity.description === 'string'
    && ['Sightseeing', 'Halal Food', 'Dining', 'Prayer', 'Transit'].includes(String(activity.category))
    && typeof activity.costLabel === 'string'
    && typeof activity.costAmount === 'number'
    && Number.isFinite(activity.costAmount)
    && activity.costAmount >= 0
    && (activity.fixedTime === undefined || typeof activity.fixedTime === 'boolean')
    && (activity.locationName === undefined || typeof activity.locationName === 'string')
    && (activity.latitude === undefined || (typeof activity.latitude === 'number' && Number.isFinite(activity.latitude) && activity.latitude >= -90 && activity.latitude <= 90))
    && (activity.longitude === undefined || (typeof activity.longitude === 'number' && Number.isFinite(activity.longitude) && activity.longitude >= -180 && activity.longitude <= 180))
    && (activity.dayNumber === undefined || (Number.isInteger(activity.dayNumber) && Number(activity.dayNumber) >= 1))
    && (activity.transportDistanceKm === undefined || (typeof activity.transportDistanceKm === 'number' && Number.isFinite(activity.transportDistanceKm) && activity.transportDistanceKm >= 0))
    && (activity.transportFare === undefined || (typeof activity.transportFare === 'number' && Number.isFinite(activity.transportFare) && activity.transportFare >= 0))
    && (activity.transportDurationMinutes === undefined || (typeof activity.transportDurationMinutes === 'number' && Number.isFinite(activity.transportDurationMinutes) && activity.transportDurationMinutes >= 0))
    && (activity.transportMode === undefined || typeof activity.transportMode === 'string')
    && (activity.transportRouteSteps === undefined || (
      Array.isArray(activity.transportRouteSteps)
      && activity.transportRouteSteps.every((step) =>
        typeof step.line === 'string'
        && typeof step.from === 'string'
        && typeof step.to === 'string'
        && typeof step.durationMinutes === 'number'
        && Number.isFinite(step.durationMinutes)
        && step.durationMinutes >= 0
      )
    ))
    && (activity.transportRouteOptions === undefined || (
      Array.isArray(activity.transportRouteOptions)
      && activity.transportRouteOptions.every((route) =>
        typeof route.durationMinutes === 'number'
        && Number.isFinite(route.durationMinutes)
        && route.durationMinutes >= 0
        && typeof route.distanceKm === 'number'
        && Number.isFinite(route.distanceKm)
        && route.distanceKm >= 0
        && (route.fareAmount === undefined || (
          typeof route.fareAmount === 'number'
          && Number.isFinite(route.fareAmount)
          && route.fareAmount >= 0
        ))
        && typeof route.mode === 'string'
        && Number.isInteger(route.transfers)
        && route.transfers >= 0
        && Array.isArray(route.steps)
        && route.steps.every((step) =>
          typeof step.line === 'string'
          && typeof step.from === 'string'
          && typeof step.to === 'string'
          && typeof step.durationMinutes === 'number'
          && Number.isFinite(step.durationMinutes)
          && step.durationMinutes >= 0
        )
      )
    ))
    && (activity.transportEstimateSource === undefined || ['demo', 'manual', 'otp', 'google-routes', 'google-directions'].includes(String(activity.transportEstimateSource)));
}

function isTransitOrigins(value: unknown): value is Record<number, TransitOrigin> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.entries(value).every(([day, origin]) =>
    Number.isInteger(Number(day))
    && Number(day) >= 1
    && (() => {
      if (typeof origin !== 'object' || origin === null) return false;
      const savedOrigin = origin as Record<string, unknown>;
      return typeof savedOrigin.name === 'string'
        && (savedOrigin.latitude === undefined || (
          typeof savedOrigin.latitude === 'number'
          && Number.isFinite(savedOrigin.latitude)
          && savedOrigin.latitude >= -90
          && savedOrigin.latitude <= 90
        ))
        && (savedOrigin.longitude === undefined || (
          typeof savedOrigin.longitude === 'number'
          && Number.isFinite(savedOrigin.longitude)
          && savedOrigin.longitude >= -180
          && savedOrigin.longitude <= 180
        ));
    })(),
  );
}

function isSavedTrip(value: unknown): value is SavedTrip {
  if (typeof value !== 'object' || value === null) return false;
  const trip = value as Record<string, unknown>;
  return typeof trip.id === 'string'
    && typeof trip.destination === 'string'
    && isDateString(trip.startDate)
    && isDateString(trip.endDate)
    && trip.endDate >= trip.startDate
    && Number.isInteger(trip.dayCount)
    && Number(trip.dayCount) >= 1
    && Array.isArray(trip.activities)
    && trip.activities.every(isActivity)
    && isTransitOrigins(trip.transitOrigins)
    && typeof trip.savedAt === 'string'
    && Number.isFinite(Date.parse(trip.savedAt));
}

interface LegacyDayPassPlan {
  name: string;
  price: string;
  area: string;
  startLocation?: string;
  startLatitude?: number;
  startLongitude?: number;
}

function isLegacyDayPassPlans(value: unknown): value is Record<number, LegacyDayPassPlan> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.values(value).every((plan) =>
    typeof plan === 'object'
    && plan !== null
    && typeof plan.name === 'string'
    && typeof plan.price === 'string'
    && typeof plan.area === 'string'
    && (plan.startLocation === undefined || typeof plan.startLocation === 'string')
    && (plan.startLatitude === undefined || (typeof plan.startLatitude === 'number' && Number.isFinite(plan.startLatitude) && plan.startLatitude >= -90 && plan.startLatitude <= 90))
    && (plan.startLongitude === undefined || (typeof plan.startLongitude === 'number' && Number.isFinite(plan.startLongitude) && plan.startLongitude >= -180 && plan.startLongitude <= 180))
  );
}

function sortActivitiesByTime(activities: Activity[]): Activity[] {
  const getStartMinutes = (activity: Activity) => {
    const match = activity.timeRange.match(/(\d{1,2}):(\d{2})/);
    return match ? Number(match[1]) * 60 + Number(match[2]) : Number.MAX_SAFE_INTEGER;
  };

  return [...activities].sort((first, second) => getStartMinutes(first) - getStartMinutes(second));
}

function getTripDayCount(startDate: string, endDate: string): number {
  const [startYear, startMonth, startDay] = startDate.split('-').map(Number);
  const [endYear, endMonth, endDay] = endDate.split('-').map(Number);
  const start = Date.UTC(startYear, startMonth - 1, startDay);
  const end = Date.UTC(endYear, endMonth - 1, endDay);
  return Math.max(1, Math.floor((end - start) / 86_400_000) + 1);
}

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authStatus, setAuthStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [authError, setAuthError] = useState('');
  const [storageReadyUserId, setStorageReadyUserId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'home' | 'explore' | 'itinerary' | 'ingredients'>('home');
  const [subScreen, setSubScreen] = useState<null | 'prayer-times' | 'budget-analysis' | 'alternatives'>(null);
  
  // Floating AI Chat Assistant & Share Modal Overlays
  const [showAiConsultant, setShowAiConsultant] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState<string | null>(null);

  // Dynamic state for itinerary
  const [itinerary, setItinerary] = useState<Activity[]>(() => {
    return INITIAL_ITINERARY;
  });
  const [pendingItineraryPlace, setPendingItineraryPlace] = useState<Place | null>(null);
  const [itineraryDayCount, setItineraryDayCount] = useState(3);
  const [selectedItineraryDay, setSelectedItineraryDay] = useState(1);
  const [tripStartDate, setTripStartDate] = useState(getTodayDateString);
  const [tripEndDate, setTripEndDate] = useState(() => addDaysToDate(getTodayDateString(), 2));
  const [tripDestination, setTripDestination] = useState('');
  const [tripSetupComplete, setTripSetupComplete] = useState(false);
  const clearPendingItineraryPlace = useCallback(() => setPendingItineraryPlace(null), []);
  const [budgetPlan, setBudgetPlan] = useState<BudgetPlan>(() => {
    return DEFAULT_BUDGET_PLAN;
  });
  const effectiveBudgetPlan = useMemo(
    () => deriveItineraryBudget(itinerary, budgetPlan.Shopping),
    [itinerary, budgetPlan.Shopping],
  );
  const exploreFocusPrefecture = useMemo(
    () => inferTripPrefecture(tripDestination, itinerary),
    [tripDestination, itinerary],
  );
  const [expenses, setExpenses] = useState<Expense[]>(() => {
    return [];
  });
  const [transitOrigins, setTransitOrigins] = useState<Record<number, TransitOrigin>>(() => {
    return {};
  });
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>([]);
  const [tripToReplace, setTripToReplace] = useState<SavedTrip | null>(null);
  const [budgetStorageError, setBudgetStorageError] = useState('');

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((user) => {
        if (!active) return;
        setAuthUser(user);
        setAuthStatus('ready');
      })
      .catch((error: unknown) => {
        if (!active) return;
        logError('Failed to restore account session', error, 'App.authSession');
        setAuthError(error instanceof Error ? error.message : 'Could not connect to the account service.');
        setAuthStatus('error');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authUser) {
      setStorageReadyUserId(null);
      return;
    }

    const readUserData = <T,>(
      key: string,
      validate: (value: unknown) => value is T,
      fallback: T,
    ): T => {
      try {
        const saved = window.localStorage.getItem(`halalpath:${authUser.id}:${key}`);
        if (!saved) return fallback;
        const parsed: unknown = JSON.parse(saved);
        if (validate(parsed)) return parsed;
        throw new Error(`Saved ${key} has an invalid format.`);
      } catch (error) {
        logError(`Failed to load saved ${key}`, error, `App.${key}`);
        return fallback;
      }
    };

    const savedTripSetupComplete = readUserData(
      'trip-setup-complete',
      (value): value is boolean => typeof value === 'boolean',
      false,
    );
    const savedItinerary = readUserData(
      'itinerary',
      (value): value is Activity[] => Array.isArray(value) && value.every(isActivity),
      savedTripSetupComplete ? INITIAL_ITINERARY : [],
    );
    setItinerary(savedItinerary.map((activity) => activity.transportEstimateSource === 'demo'
      ? {
          ...activity,
          transportDistanceKm: undefined,
          transportFare: undefined,
          transportDurationMinutes: undefined,
          transportMode: undefined,
          transportRouteSteps: undefined,
          transportEstimateSource: undefined,
        }
      : activity));
    setBudgetPlan(readUserData('budget-plan', isBudgetPlan, DEFAULT_BUDGET_PLAN));
    setExpenses(readUserData('budget-expenses', (value): value is Expense[] => Array.isArray(value) && value.every(isExpense), []));
    const savedTransitOrigins = readUserData('transit-origins', isTransitOrigins, null);
    let loadedTransitOrigins: Record<number, TransitOrigin> = savedTransitOrigins ?? {};
    if (savedTransitOrigins !== null) {
      setTransitOrigins(savedTransitOrigins);
    } else {
      const legacyDayPassPlans = readUserData('day-pass-plans', isLegacyDayPassPlans, {});
      loadedTransitOrigins = Object.fromEntries(
        Object.entries(legacyDayPassPlans).flatMap(([day, plan]) =>
          plan.startLocation || plan.startLatitude !== undefined || plan.startLongitude !== undefined
            ? [[day, {
                name: plan.startLocation ?? '',
                ...(plan.startLatitude === undefined ? {} : { latitude: plan.startLatitude }),
                ...(plan.startLongitude === undefined ? {} : { longitude: plan.startLongitude }),
              }]]
            : [],
        ),
      );
      setTransitOrigins(loadedTransitOrigins);
    }
    const savedTripStartDate = readUserData('trip-start-date', isDateString, getTodayDateString());
    const savedTripEndDate = readUserData(
      'trip-end-date',
      isDateString,
      addDaysToDate(savedTripStartDate, 2),
    );
    const validTripEndDate = savedTripEndDate >= savedTripStartDate
      ? savedTripEndDate
      : addDaysToDate(savedTripStartDate, 2);
    setTripStartDate(savedTripStartDate);
    setTripEndDate(validTripEndDate);
    const savedTripDestination = readUserData(
      'trip-destination',
      (value): value is string => typeof value === 'string' && value.trim().length > 0,
      '',
    );
    setTripDestination(savedTripDestination);
    const loadedSavedTrips = readUserData(
      'saved-trips',
      (value): value is SavedTrip[] => Array.isArray(value) && value.every(isSavedTrip),
      [],
    );
    setSavedTrips(loadedSavedTrips);
    setTripToReplace(!savedTripSetupComplete && savedItinerary.length > 0
      ? {
          id: `${Date.now()}`,
          destination: savedTripDestination || 'Japan',
          startDate: savedTripStartDate,
          endDate: validTripEndDate,
          dayCount: Math.max(
            getTripDayCount(savedTripStartDate, validTripEndDate),
            savedItinerary.reduce((maximum, activity) => Math.max(maximum, activity.dayNumber ?? 1), 1),
          ),
          activities: savedItinerary,
          transitOrigins: loadedTransitOrigins,
          savedAt: new Date().toISOString(),
        }
      : null);
    setItineraryDayCount(Math.max(
      getTripDayCount(savedTripStartDate, validTripEndDate),
      savedItinerary.reduce((maximum, activity) => Math.max(maximum, activity.dayNumber ?? 1), 1),
    ));
    setTripSetupComplete(savedTripSetupComplete);
    setStorageReadyUserId(authUser.id);
  }, [authUser?.id]);

  useEffect(() => {
    if (!authUser || storageReadyUserId !== authUser.id) return;
    try {
      window.localStorage.setItem(`halalpath:${authUser.id}:itinerary`, JSON.stringify(itinerary));
      setBudgetStorageError('');
    } catch (error) {
      logError('Failed to save itinerary', error, 'App.itinerary');
      setBudgetStorageError('Your latest itinerary and budget changes could not be saved on this device.');
    }
  }, [authUser, itinerary, storageReadyUserId]);

  useEffect(() => {
    if (!authUser || storageReadyUserId !== authUser.id) return;
    try {
      window.localStorage.setItem(`halalpath:${authUser.id}:trip-start-date`, JSON.stringify(tripStartDate));
    } catch (error) {
      logError('Failed to save trip start date', error, 'App.tripStartDate');
      setBudgetStorageError('Your trip date could not be saved on this device.');
    }
  }, [authUser, tripStartDate, storageReadyUserId]);

  useEffect(() => {
    if (!authUser || storageReadyUserId !== authUser.id) return;
    try {
      window.localStorage.setItem(`halalpath:${authUser.id}:trip-end-date`, JSON.stringify(tripEndDate));
    } catch (error) {
      logError('Failed to save trip end date', error, 'App.tripEndDate');
      setBudgetStorageError('Your trip end date could not be saved on this device.');
    }
  }, [authUser, tripEndDate, storageReadyUserId]);

  useEffect(() => {
    if (!authUser || storageReadyUserId !== authUser.id) return;
    try {
      window.localStorage.setItem(`halalpath:${authUser.id}:budget-plan`, JSON.stringify(budgetPlan));
      setBudgetStorageError('');
    } catch (error) {
      logError('Failed to save budget plan', error, 'App.budgetPlan');
      setBudgetStorageError('Your latest budget changes could not be saved on this device.');
    }
  }, [authUser, budgetPlan, storageReadyUserId]);

  useEffect(() => {
    if (!authUser || storageReadyUserId !== authUser.id) return;
    try {
      window.localStorage.setItem(`halalpath:${authUser.id}:budget-expenses`, JSON.stringify(expenses));
      setBudgetStorageError('');
    } catch (error) {
      logError('Failed to save budget expenses', error, 'App.expenses');
      setBudgetStorageError('Your latest budget changes could not be saved on this device.');
    }
  }, [authUser, expenses, storageReadyUserId]);

  useEffect(() => {
    if (!authUser || storageReadyUserId !== authUser.id) return;
    try {
      window.localStorage.setItem(`halalpath:${authUser.id}:transit-origins`, JSON.stringify(transitOrigins));
      window.localStorage.removeItem(`halalpath:${authUser.id}:day-pass-plans`);
      setBudgetStorageError('');
    } catch (error) {
      logError('Failed to save transit origin', error, 'App.transitOrigins');
      setBudgetStorageError('Your starting location could not be saved on this device.');
    }
  }, [authUser, transitOrigins, storageReadyUserId]);

  const handleSignOut = async () => {
    try {
      await signOut();
      setStorageReadyUserId(null);
      setAuthUser(null);
      setAuthStatus('ready');
      setActiveTab('home');
      setSubScreen(null);
      setItinerary(INITIAL_ITINERARY);
      setTripStartDate(getTodayDateString());
      setTripEndDate(addDaysToDate(getTodayDateString(), 2));
      setTripDestination('');
      setTripSetupComplete(false);
      setSavedTrips([]);
      setTripToReplace(null);
      setItineraryDayCount(3);
      setBudgetPlan(DEFAULT_BUDGET_PLAN);
      setExpenses([]);
      setTransitOrigins({});
    } catch (error) {
      logError('Failed to sign out', error, 'App.handleSignOut');
      triggerNotification(error instanceof Error ? error.message : 'Could not sign out. Please try again.');
    }
  };

  // Open the manual itinerary form with the Explore place prefilled.
  const handleAddPlaceToItinerary = (place: Place) => {
    setPendingItineraryPlace(place);
    setActiveTab('itinerary');
  };

  // Helper to add generated AI plan
  const handleAddGeneratedActivities = (activities: Activity[]) => {
    safeSync(
      () => {
        setItinerary((current) => sortActivitiesByTime([
          ...current,
          ...activities.map((activity) => ({ ...activity, dayNumber: activity.dayNumber ?? selectedItineraryDay })),
        ]));
        setItineraryDayCount((current) => Math.max(
          current,
          ...activities.map((activity) => activity.dayNumber ?? selectedItineraryDay),
        ));
        if (activities.length > 0) {
          setSelectedItineraryDay(activities[activities.length - 1].dayNumber ?? selectedItineraryDay);
        }
        return null;
      },
      'Failed to add generated activities',
      'App.handleAddGeneratedActivities'
    );
  };

  const handleFinishTripSetup = (
    activities: Activity[],
    savePreviousTrip: boolean,
    trip: { destination: string; startDate: string; endDate: string },
  ): string | null => {
    if (!authUser) return 'Please sign in again to save your trip.';
    if (
      !trip.destination.trim() ||
      !isDateString(trip.startDate) ||
      !isDateString(trip.endDate) ||
      trip.endDate < trip.startDate
    ) {
      return 'Check the destination and dates for your new trip, then try again.';
    }

    try {
      let updatedTrips: SavedTrip[] | null = null;
      if (savePreviousTrip && tripToReplace) {
        updatedTrips = [
          tripToReplace,
          ...savedTrips.filter((trip) => trip.id !== tripToReplace.id),
        ];
        window.localStorage.setItem(`halalpath:${authUser.id}:saved-trips`, JSON.stringify(updatedTrips));
      }
      window.localStorage.setItem(`halalpath:${authUser.id}:trip-destination`, JSON.stringify(trip.destination));
      window.localStorage.setItem(`halalpath:${authUser.id}:trip-start-date`, JSON.stringify(trip.startDate));
      window.localStorage.setItem(`halalpath:${authUser.id}:trip-end-date`, JSON.stringify(trip.endDate));
      window.localStorage.setItem(`halalpath:${authUser.id}:trip-setup-complete`, JSON.stringify(true));
      if (updatedTrips) setSavedTrips(updatedTrips);
    } catch (error) {
      logError('Failed to finish trip setup', error, 'App.handleFinishTripSetup');
      return 'Could not finish creating the new trip. Your current itinerary is still open. Check device storage and try again.';
    }

    setTripSetupComplete(true);
    setActiveTab('itinerary');
    setSelectedItineraryDay(1);
    setTripDestination(trip.destination);
    setTripStartDate(trip.startDate);
    setTripEndDate(trip.endDate);
    setItineraryDayCount(Math.max(
      getTripDayCount(trip.startDate, trip.endDate),
      activities.reduce((maximum, activity) => Math.max(maximum, activity.dayNumber ?? 1), 1),
    ));
    setItinerary(activities.map((activity) => ({ ...activity, dayNumber: activity.dayNumber ?? 1 })));
    setItineraryDayCount(Math.max(
      getTripDayCount(tripStartDate, tripEndDate),
      activities.reduce((maximum, activity) => Math.max(maximum, activity.dayNumber ?? 1), 1),
    ));
    setTransitOrigins({});
    setTripToReplace(null);
    return null;
  };

  const handleDeleteItineraryDay = (day: number) => {
    if (itineraryDayCount <= 1) return;
    const activitiesOnDay = itinerary.filter((activity) => (activity.dayNumber ?? 1) === day).length;
    const confirmation = activitiesOnDay > 0
      ? `Delete Day ${day} and its ${activitiesOnDay} ${activitiesOnDay === 1 ? 'activity' : 'activities'}? Later days will move up one day.`
      : `Delete empty Day ${day}? Later days will move up one day.`;
    if (!window.confirm(confirmation)) return;

    const nextDayCount = itineraryDayCount - 1;
    setItinerary((current) => current
      .filter((activity) => (activity.dayNumber ?? 1) !== day)
      .map((activity) => {
        const activityDay = activity.dayNumber ?? 1;
        return activityDay > day ? { ...activity, dayNumber: activityDay - 1 } : activity;
      }));
    setTransitOrigins((current) => {
      const updated: Record<number, TransitOrigin> = {};
      Object.entries(current).forEach(([dayKey, origin]) => {
        const originDay = Number(dayKey);
        if (originDay < day) updated[originDay] = origin;
        if (originDay > day) updated[originDay - 1] = origin;
      });
      return updated;
    });
    setItineraryDayCount(nextDayCount);
    setTripEndDate(addDaysToDate(tripStartDate, nextDayCount - 1));
    setSelectedItineraryDay(Math.min(selectedItineraryDay > day ? selectedItineraryDay - 1 : selectedItineraryDay, nextDayCount));
  };

  const handleSaveCurrentTrip = () => {
    if (!authUser) return;
    const savedTrip: SavedTrip = {
      id: `${Date.now()}`,
      destination: tripDestination,
      startDate: tripStartDate,
      endDate: tripEndDate,
      dayCount: itineraryDayCount,
      activities: itinerary,
      transitOrigins,
      savedAt: new Date().toISOString(),
    };
    const updatedTrips = [savedTrip, ...savedTrips];
    try {
      window.localStorage.setItem(`halalpath:${authUser.id}:saved-trips`, JSON.stringify(updatedTrips));
      setSavedTrips(updatedTrips);
      triggerNotification('Trip saved to your profile.');
    } catch (error) {
      logError('Failed to save trip snapshot', error, 'App.handleSaveCurrentTrip');
      triggerNotification('Could not save this trip on this device. Try removing an older saved trip.');
    }
  };

  const handleOpenSavedTrip = (trip: SavedTrip) => {
    if (!authUser) return;
    try {
      window.localStorage.setItem(`halalpath:${authUser.id}:trip-setup-complete`, JSON.stringify(true));
    } catch (error) {
      logError('Failed to reopen saved trip', error, 'App.handleOpenSavedTrip');
      triggerNotification('Could not open this saved trip. Please try again.');
      return;
    }
    setItinerary(trip.activities);
    setTripDestination(trip.destination);
    setTripStartDate(trip.startDate);
    setTripEndDate(trip.endDate);
    setItineraryDayCount(Math.max(
      trip.dayCount,
      trip.activities.reduce((maximum, activity) => Math.max(maximum, activity.dayNumber ?? 1), 1),
    ));
    setTransitOrigins(trip.transitOrigins);
    setSelectedItineraryDay(1);
    setTripSetupComplete(true);
    setActiveTab('itinerary');
    setSubScreen(null);
    setShowAiConsultant(false);
  };

  const handleDeleteSavedTrip = (tripId: string) => {
    if (!authUser) return;
    const updatedTrips = savedTrips.filter((trip) => trip.id !== tripId);
    try {
      window.localStorage.setItem(`halalpath:${authUser.id}:saved-trips`, JSON.stringify(updatedTrips));
      setSavedTrips(updatedTrips);
    } catch (error) {
      logError('Failed to delete saved trip', error, 'App.handleDeleteSavedTrip');
      triggerNotification('Could not delete the saved trip. Please try again.');
    }
  };

  const handleOpenTripSetup = () => {
    if (!authUser) return;
    try {
      window.localStorage.setItem(`halalpath:${authUser.id}:trip-setup-complete`, JSON.stringify(false));
    } catch (error) {
      logError('Failed to reopen trip setup', error, 'App.handleOpenTripSetup');
      triggerNotification('Trip setup could not be opened. Please try again.');
      return;
    }

    setTripToReplace(tripSetupComplete && itinerary.length > 0
      ? {
          id: `${Date.now()}`,
          destination: tripDestination,
          startDate: tripStartDate,
          endDate: tripEndDate,
          dayCount: itineraryDayCount,
          activities: itinerary,
          transitOrigins,
          savedAt: new Date().toISOString(),
        }
      : null);
    setShowSidebar(false);
    setSubScreen(null);
    setShowAiConsultant(false);
    setTripSetupComplete(false);
  };

  const handleUpdateActivity = (activityId: string, updates: Partial<Activity>) => {
    safeSync(
      () => {
        setItinerary((current) => current.map((activity) =>
          activity.id === activityId ? { ...activity, ...updates } : activity
        ));
        if (typeof updates.dayNumber === 'number') {
          setItineraryDayCount((current) => Math.max(current, updates.dayNumber ?? current));
          setSelectedItineraryDay(updates.dayNumber);
        }
        return null;
      },
      'Failed to update itinerary activity',
      'App.handleUpdateActivity'
    );
  };

  const handleApplyDayWalkingPlan = (day: number, optimizedActivities: Activity[]) => {
    safeSync(
      () => {
        const updatesById = new Map(optimizedActivities.map((activity) => [activity.id, activity]));
        setItinerary((current) => sortActivitiesByTime(current.map((activity) =>
          (activity.dayNumber ?? 1) === day
            ? updatesById.get(activity.id) ?? activity
            : activity,
        )));
        return null;
      },
      'Failed to apply the walking route order',
      'App.handleApplyDayWalkingPlan',
    );
  };

  const handleImportItinerary = (
    activities: Activity[],
    startDate: string,
    costHandling: 'planned' | 'spent',
    metadata?: { destination: string; endDate: string; transitOrigins: Record<number, TransitOrigin> },
  ) => {
    safeSync(
      () => {
        setItinerary(sortActivitiesByTime(activities));
        setTripStartDate(startDate);
        const highestDay = activities.reduce((maximum, activity) =>
          Math.max(maximum, activity.dayNumber ?? 1), 1);
        setItineraryDayCount(highestDay);
        setTripEndDate(metadata?.endDate ?? addDaysToDate(startDate, highestDay - 1));
        if (metadata) {
          setTripDestination(metadata.destination);
          setTransitOrigins(metadata.transitOrigins);
        } else {
          setTransitOrigins({});
        }
        setSelectedItineraryDay(1);

        const totals: BudgetPlan = {
          Food: 0,
          'Public transport': 0,
          Shopping: 0,
          'Entry ticket': 0,
        };
        activities.forEach((activity) => {
          if (activity.category === 'Dining' || activity.category === 'Halal Food') {
            totals.Food += activity.costAmount;
          } else if (activity.category === 'Sightseeing' || activity.category === 'Prayer') {
            totals['Entry ticket'] += activity.costAmount;
          } else if (activity.category === 'Transit') {
            totals['Public transport'] += activity.costAmount;
          }
          totals['Public transport'] += activity.transportFare ?? 0;
        });

        if (costHandling === 'planned') {
          setBudgetPlan((current) => ({
            Food: Math.max(current.Food, totals.Food),
            'Public transport': Math.max(current['Public transport'], totals['Public transport']),
            Shopping: current.Shopping,
            'Entry ticket': Math.max(current['Entry ticket'], totals['Entry ticket']),
          }));
        } else {
          const importedExpenses: Expense[] = activities.flatMap((activity, index) => {
            if (activity.costAmount <= 0) return [];
            const category: Expense['category'] | null =
              activity.category === 'Dining' || activity.category === 'Halal Food'
                ? 'Food'
                : activity.category === 'Sightseeing' || activity.category === 'Prayer'
                  ? 'Entry ticket'
                  : activity.category === 'Transit'
                    ? 'Public transport'
                    : null;
            if (!category) return [];
            const dayDate = addDaysToDate(startDate, (activity.dayNumber ?? 1) - 1);
            return [{
              id: `import-expense-${Date.now()}-${index}`,
              title: activity.title,
              category,
              amount: activity.costAmount,
              time: `${dayDate} · imported itinerary`,
            }];
          });
          setExpenses((current) => [...importedExpenses, ...current]);
        }

        setSubScreen('budget-analysis');
        return null;
      },
      'Failed to import itinerary',
      'App.handleImportItinerary'
    );
  };

  const handleDeleteActivity = (activityId: string) => {
    safeSync(
      () => {
        setItinerary((current) => current.filter((activity) => activity.id !== activityId));
        return null;
      },
      'Failed to delete itinerary activity',
      'App.handleDeleteActivity'
    );
  };

  // Helper trigger notification
  const triggerNotification = (msg: string) => {
    safeSync(
      () => {
        setNotificationMessage(msg);
        setTimeout(() => setNotificationMessage(null), 3000);
        return null;
      },
      'Failed to trigger notification',
      'App.triggerNotification'
    );
  };

  if (authStatus === 'loading') {
    return (
      <main className="auth-loading" aria-live="polite">
        <LoaderCircle className="auth-loading__icon" />
        <p>Loading your account…</p>
      </main>
    );
  }

  if (authStatus === 'error') {
    return (
      <main className="auth-loading">
        <p className="auth-loading__error" role="alert">{authError}</p>
        <div className="flex flex-col gap-2.5 w-full max-w-xs mt-4">
          <button
            type="button"
            className="auth-primary-button"
            onClick={() => {
              setAuthUser(GUEST_USER);
              setAuthStatus('ready');
            }}
          >
            Continue Offline as Guest
          </button>
          <button
            type="button"
            className="auth-secondary-button"
            onClick={() => window.location.reload()}
          >
            Try connecting again
          </button>
        </div>
      </main>
    );
  }

  const handleSkipTripSetup = () => {
    if (!authUser) return;
    try {
      window.localStorage.setItem(`halalpath:${authUser.id}:trip-setup-complete`, JSON.stringify(true));
    } catch (error) {
      logError('Failed to skip trip setup', error, 'App.handleSkipTripSetup');
      triggerNotification('Trip setup could not be skipped. Please try again.');
      return;
    }

    setTripToReplace(null);
    setTripSetupComplete(true);
  };

  if (!authUser || new URLSearchParams(window.location.search).has('reset')) {
    return <AuthScreen onAuthenticated={setAuthUser} />;
  }

  if (storageReadyUserId !== authUser.id) {
    return (
      <main className="auth-loading" aria-live="polite">
        <LoaderCircle className="auth-loading__icon" />
        <p>Loading your trip…</p>
      </main>
    );
  }

  if (!tripSetupComplete) {
    return (
      <TripSetup
        initialDestination={tripDestination}
        initialStartDate={tripStartDate}
        initialEndDate={tripEndDate}
        hasExistingItinerary={tripToReplace !== null}
        onSkip={handleSkipTripSetup}
        onFinish={handleFinishTripSetup}
      />
    );
  }

  // Render subscreen overlays if active
  if (subScreen === 'prayer-times') {
    return (
      <PrayerSchedule
        tripDestination={tripDestination}
        itinerary={itinerary}
        onBack={() => setSubScreen(null)}
      />
    );
  }

  if (subScreen === 'budget-analysis') {
    return (
      <BudgetAnalysis
        onBack={() => setSubScreen(null)}
        onOpenAlternatives={() => setSubScreen('alternatives')}
        onOpenItinerary={() => {
          setSubScreen(null);
          setActiveTab('itinerary');
        }}
        onApplyRoutePlan={(legs: OptimizedRouteLeg[]) => {
          const routesByActivity = new Map(legs.map((leg) => [leg.activityId, leg.route]));
          setItinerary((current) => current.map((activity) => {
            const route = routesByActivity.get(activity.id);
            return route ? {
              ...activity,
              transportDistanceKm: route.distanceKm,
              transportFare: route.fareAmount,
              transportDurationMinutes: route.durationMinutes,
              transportMode: route.mode,
              transportRouteSteps: route.steps,
              transportEstimateSource: 'google-routes',
            } : activity;
          }));
        }}
        itinerary={itinerary}
        expenses={expenses}
        budgetPlan={budgetPlan}
        onBudgetPlanChange={setBudgetPlan}
        onAddExpense={(expense) => setExpenses((current) => [expense, ...current])}
        onDeleteExpense={(expenseId) => setExpenses((current) => current.filter((expense) => expense.id !== expenseId))}
        storageError={budgetStorageError}
      />
    );
  }

  if (subScreen === 'alternatives') {
    return (
      <Alternatives
        onBack={() => setSubScreen('budget-analysis')}
        onSwapConfirm={() => {
          setSubScreen(null);
          setActiveTab('itinerary');
          triggerNotification('Swapped lunch with a budget-friendly option successfully!');
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      {/* Top Header AppBar */}
      <header className="app-header">
        <div className="app-header__brand">
          <button
            onClick={() => setShowSidebar(true)}
            className="app-icon-button app-icon-button--menu"
            title="Open side menu"
          >
            <Menu className="app-icon" />
          </button>
          <h1 className="app-brand">
            HalalPath
          </h1>
        </div>

        <div className="app-header__actions">
          {(activeTab === 'itinerary' || activeTab === 'home') && (
            <button
              onClick={() => setShowShareModal(true)}
              className="app-icon-button app-icon-button--share"
              title="Export or import itinerary"
              aria-label="Export or import itinerary"
            >
              <Share2 className="app-icon" />
            </button>
          )}
          <button
            onClick={() => {
              setNotificationsEnabled(!notificationsEnabled);
              triggerNotification(
                notificationsEnabled
                  ? 'Notifications muted.'
                  : 'Daily prayer and budget notifications enabled!'
              );
            }}
            className={`app-icon-button app-icon-button--notifications ${notificationsEnabled ? 'app-icon-button--notifications-enabled' : 'app-icon-button--notifications-muted'}`}
            title="Toggle Notifications"
          >
            <Bell className="app-icon" />
            {notificationsEnabled && (
              <span className="notification-dot"></span>
            )}
          </button>
          <ProfileMenu
            user={authUser}
            savedTrips={savedTrips}
            onUserUpdated={setAuthUser}
            onOpenSavedTrip={handleOpenSavedTrip}
            onDeleteSavedTrip={handleDeleteSavedTrip}
            onSignOut={() => { void handleSignOut(); }}
          />
        </div>
      </header>

      {/* Floating Notifications Toast */}
      {notificationMessage && (
        <div className="app-toast">
          <Check className="app-toast__icon" /> {notificationMessage}
        </div>
      )}

      {/* Sidebar Drawer */}
      {showSidebar && (
        <div className="sidebar-overlay">
          <div className="sidebar-panel">
            <div className="sidebar-header">
              <h2 className="sidebar-title">HalalPath Guide</h2>
              <button
                onClick={() => setShowSidebar(false)}
                className="sidebar-close"
              >
                <X className="app-icon" />
              </button>
            </div>

            <div className="sidebar-links">
              <div className="sidebar-concept">
                <span className="sidebar-concept__title">🕌 Serene Travel Concept</span>
                <p className="sidebar-concept__description">
                  HalalPath supports strict Halal requirements, Hanafi calculation school prayer logs, and custom-styled local discoveries in Osaka & Tokyo.
                </p>
              </div>

              <button
                type="button"
                onClick={handleOpenTripSetup}
                className="sidebar-link"
              >
                <span>Change trip destinations</span>
                <MapPin className="sidebar-icon" />
              </button>

              <a
                href="#quickqibla"
                onClick={() => {
                  setShowSidebar(false);
                  setSubScreen('prayer-times');
                }}
                className="sidebar-link"
              >
                <span>🌍 Qibla Calibration</span>
                <Compass className="sidebar-icon" />
              </a>

              <a
                href="#budgethelp"
                onClick={() => {
                  setShowSidebar(false);
                  setSubScreen('budget-analysis');
                }}
                className="sidebar-link"
              >
                <span>📈 Budget Optimization</span>
                <Calendar className="sidebar-icon sidebar-icon--budget" />
              </a>
            </div>

            <div className="sidebar-footer">
              HalalPath Web v1.4.0 • Built beautifully matching global standard layouts.
            </div>
          </div>
          <div className="sidebar-backdrop" onClick={() => setShowSidebar(false)}></div>
        </div>
      )}

      {/* Main Tab Render Space */}
      <main className="app-main">
        {activeTab === 'home' && (
          <Dashboard
            userName={authUser.username}
            tripDestination={tripDestination}
            itinerary={itinerary}
            tripStartDate={tripStartDate}
            tripEndDate={tripEndDate}
            tripDayCount={itineraryDayCount}
            onNavigateToTab={setActiveTab}
            onOpenPrayerTimes={() => setSubScreen('prayer-times')}
            onOpenBudgetAnalysis={() => setSubScreen('budget-analysis')}
            budgetTotal={Object.values(effectiveBudgetPlan).reduce((sum, amount) => sum + amount, 0)}
            budgetSpent={expenses.reduce((sum, expense) => sum + expense.amount, 0)}
          />
        )}

        {activeTab === 'explore' && (
          <Explore
            onAddPlaceToItinerary={handleAddPlaceToItinerary}
            focusPrefecture={exploreFocusPrefecture}
          />
        )}

        {activeTab === 'itinerary' && (
          <Itinerary
            itinerary={itinerary}
            tripDestination={tripDestination}
            pendingPlace={pendingItineraryPlace}
            onPendingPlaceHandled={clearPendingItineraryPlace}
            onImportFile={handleImportItinerary}
            tripStartDate={tripStartDate}
            onTripStartDateChange={setTripStartDate}
            budgetTotal={Object.values(effectiveBudgetPlan).reduce((sum, amount) => sum + amount, 0)}
            budgetSpent={expenses.reduce((sum, expense) => sum + expense.amount, 0)}
            dayCount={itineraryDayCount}
            selectedDay={selectedItineraryDay}
            onSelectDay={setSelectedItineraryDay}
            onAddDay={() => {
              const newDay = itineraryDayCount + 1;
              setItineraryDayCount(newDay);
              setSelectedItineraryDay(newDay);
            }}
            onDeleteDay={handleDeleteItineraryDay}
            onAddActivity={(activity) => handleAddGeneratedActivities([activity])}
            onApplyDayWalkingPlan={handleApplyDayWalkingPlan}
            onDeleteActivity={handleDeleteActivity}
            onUpdateActivity={handleUpdateActivity}
            transitOrigins={transitOrigins}
            onUpdateTransitOrigin={(day, origin) => setTransitOrigins((current) => ({ ...current, [day]: origin }))}
            onUpdateTransport={(activityId, details) => {
              setItinerary((current) => current.map((activity) =>
                activity.id === activityId ? { ...activity, ...details } : activity
              ));
            }}
            onOpenBudgetAnalysis={() => setSubScreen('budget-analysis')}
            onOpenAlternatives={() => setSubScreen('alternatives')}
            onOpenAiConsultant={() => setShowAiConsultant(true)}
            onOpenShareModal={() => setShowShareModal(true)}
            onSaveTrip={handleSaveCurrentTrip}
          />
        )}

        {activeTab === 'ingredients' && <IngredientChecker />}

      </main>

      {/* Floating Action Button (FAB) for AI chat - accessible everywhere */}
      <button
        onClick={() => setShowAiConsultant(true)}
        className="assistant-fab"
        title="Open AI travel assistant consultant"
      >
        <Sparkles className="assistant-fab__icon" />
      </button>

      {/* Embedded full-height AI consultant drawer popup */}
      {showAiConsultant && (
        <div className="assistant-overlay">
          <AiChatAssistant
            onBack={() => setShowAiConsultant(false)}
            onAddGeneratedActivities={handleAddGeneratedActivities}
            tripDestination={tripDestination}
          />
        </div>
      )}

      {/* Share Modal Dialog Overlay */}
      {showShareModal && (
        <ShareModal
          onClose={() => setShowShareModal(false)}
          destination={tripDestination}
          startDate={tripStartDate}
          endDate={tripEndDate}
          activities={itinerary}
          transitOrigins={transitOrigins}
          plannedBudget={effectiveBudgetPlan}
          expenses={expenses}
          onImportFile={handleImportItinerary}
        />
      )}

      {/* Bottom Global Navigation Tab Bar */}
      <nav className="bottom-nav">
        <button
          onClick={() => {
            setActiveTab('home');
            setSubScreen(null);
          }}
          className={`tab-button ${activeTab === 'home' && !subScreen ? 'tab-button--active' : 'tab-button--inactive'}`}
        >
          <Home className="tab-button__icon" />
          <span className="tab-button__label">Home</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('explore');
            setSubScreen(null);
          }}
          className={`tab-button ${activeTab === 'explore' ? 'tab-button--active' : 'tab-button--inactive'}`}
        >
          <Compass className="tab-button__icon" />
          <span className="tab-button__label">Explore</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('itinerary');
            setSubScreen(null);
          }}
          className={`tab-button ${activeTab === 'itinerary' ? 'tab-button--active' : 'tab-button--inactive'}`}
        >
          <Calendar className="tab-button__icon" />
          <span className="tab-button__label">Itinerary</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('ingredients');
            setSubScreen(null);
          }}
          className={`tab-button ${activeTab === 'ingredients' ? 'tab-button--active' : 'tab-button--inactive'}`}
          aria-current={activeTab === 'ingredients' ? 'page' : undefined}
        >
          <ScanLine className="tab-button__icon" />
          <span className="tab-button__label">Ingredients</span>
        </button>

      </nav>
    </div>
  );
}
