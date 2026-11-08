import { Activity, BudgetPlan } from '../types';

function getLowestPricedRouteFare(activity: Activity): number | undefined {
  const fares = (activity.transportRouteOptions ?? [])
    .map((route) => route.fareAmount)
    .filter((fare): fare is number => fare !== undefined && Number.isFinite(fare) && fare >= 0);
  return fares.length > 0 ? Math.min(...fares) : undefined;
}

export function deriveItineraryBudget(
  itinerary: Activity[],
  shoppingAllowance: number,
): BudgetPlan {
  const budget: BudgetPlan = {
    Food: 0,
    'Public transport': 0,
    Shopping: Number.isFinite(shoppingAllowance) && shoppingAllowance >= 0
      ? shoppingAllowance
      : 0,
    'Entry ticket': 0,
  };

  itinerary.forEach((activity) => {
    if (activity.category === 'Dining' || activity.category === 'Halal Food') {
      budget.Food += activity.costAmount;
    } else if (activity.category === 'Sightseeing' || activity.category === 'Prayer') {
      budget['Entry ticket'] += activity.costAmount;
    }

    const routeFare = activity.transportFare ?? getLowestPricedRouteFare(activity);
    if (activity.category === 'Transit') {
      budget['Public transport'] += routeFare ?? activity.costAmount;
    } else {
      budget['Public transport'] += routeFare ?? 0;
    }
  });

  return budget;
}
