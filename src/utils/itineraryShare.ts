import { Activity, BudgetCategory, BudgetPlan, Expense, TransitOrigin } from '../types';
import { isDateString } from './itineraryDate';

export interface SharedBudgetSummary {
  planned: BudgetPlan;
  spent: BudgetPlan;
}

export interface ItineraryShareSnapshot {
  destination: string;
  startDate: string;
  endDate: string;
  activities: Activity[];
  transitOrigins: Record<number, TransitOrigin>;
  budget: SharedBudgetSummary;
}

const BUDGET_CATEGORIES: BudgetCategory[] = ['Food', 'Public transport', 'Shopping', 'Entry ticket'];
const ACTIVITY_CATEGORIES = new Set<Activity['category']>(['Sightseeing', 'Halal Food', 'Dining', 'Prayer', 'Transit']);

export function createSharedBudgetSummary(planned: BudgetPlan, expenses: Expense[]): SharedBudgetSummary {
  const spent: BudgetPlan = {
    Food: 0,
    'Public transport': 0,
    Shopping: 0,
    'Entry ticket': 0,
  };
  expenses.forEach((expense) => {
    spent[expense.category] += expense.amount;
  });
  return { planned, spent };
}

export function getBudgetTotal(budget: BudgetPlan): number {
  return BUDGET_CATEGORIES.reduce((total, category) => total + budget[category], 0);
}

export function formatYen(amount: number): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'JPY',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function createItineraryShareMessage(snapshot: ItineraryShareSnapshot): string {
  const plannedTotal = getBudgetTotal(snapshot.budget.planned);
  const spentTotal = getBudgetTotal(snapshot.budget.spent);
  const dateRange = `${snapshot.startDate} to ${snapshot.endDate}`;
  return `Check out my ${snapshot.destination} itinerary (${dateRange}). Planned budget: ${formatYen(plannedTotal)}; spent so far: ${formatYen(spentTotal)}.`;
}

export function createWhatsAppShareUrl(message: string, shareUrl: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${message} ${shareUrl}`)}`;
}

export function createTelegramShareUrl(message: string, shareUrl: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(message)}`;
}

export function createEmailShareUrl(message: string, shareUrl: string, destination: string): string {
  const subject = `My ${destination} itinerary`;
  const body = `${message}\n\n${shareUrl}`;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function isItineraryShareSnapshot(value: unknown): value is ItineraryShareSnapshot {
  if (typeof value !== 'object' || value === null) return false;
  const snapshot = value as Record<string, unknown>;
  if (
    typeof snapshot.destination !== 'string'
    || !isDateString(snapshot.startDate)
    || !isDateString(snapshot.endDate)
    || snapshot.endDate < snapshot.startDate
    || !Array.isArray(snapshot.activities)
    || snapshot.activities.length > 200
    || typeof snapshot.transitOrigins !== 'object'
    || snapshot.transitOrigins === null
    || Array.isArray(snapshot.transitOrigins)
    || typeof snapshot.budget !== 'object'
    || snapshot.budget === null
  ) return false;

  const budget = snapshot.budget as Record<string, unknown>;
  const isBudget = (value: unknown): value is BudgetPlan => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
    const plan = value as Record<string, unknown>;
    return BUDGET_CATEGORIES.every((category) =>
      typeof plan[category] === 'number'
      && Number.isFinite(plan[category])
      && plan[category] >= 0,
    );
  };
  const isActivity = (value: unknown): value is Activity => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
    const activity = value as Record<string, unknown>;
    return typeof activity.id === 'string'
      && typeof activity.title === 'string'
      && typeof activity.timeRange === 'string'
      && typeof activity.description === 'string'
      && typeof activity.category === 'string'
      && ACTIVITY_CATEGORIES.has(activity.category as Activity['category'])
      && typeof activity.costLabel === 'string'
      && typeof activity.costAmount === 'number'
      && Number.isFinite(activity.costAmount)
      && activity.costAmount >= 0
      && (activity.dayNumber === undefined || (Number.isInteger(activity.dayNumber) && Number(activity.dayNumber) >= 1))
      && (activity.locationName === undefined || typeof activity.locationName === 'string');
  };
  const isTransitOrigins = Object.entries(snapshot.transitOrigins).every(([day, origin]) =>
    /^[1-9]\d*$/.test(day)
    && typeof origin === 'object'
    && origin !== null
    && typeof (origin as Record<string, unknown>).name === 'string'
    && ((origin as Record<string, unknown>).latitude === undefined || (
      typeof (origin as Record<string, unknown>).latitude === 'number'
      && Number.isFinite((origin as Record<string, unknown>).latitude)
      && Number((origin as Record<string, unknown>).latitude) >= -90
      && Number((origin as Record<string, unknown>).latitude) <= 90
    ))
    && ((origin as Record<string, unknown>).longitude === undefined || (
      typeof (origin as Record<string, unknown>).longitude === 'number'
      && Number.isFinite((origin as Record<string, unknown>).longitude)
      && Number((origin as Record<string, unknown>).longitude) >= -180
      && Number((origin as Record<string, unknown>).longitude) <= 180
    )),
  );
  return isBudget(budget.planned)
    && isBudget(budget.spent)
    && isTransitOrigins
    && snapshot.activities.every(isActivity);
}
