import { Activity, BudgetPlan } from '../types';

export function deriveItineraryBudget(
  itinerary: Activity[],
  shoppingAllowance: number,
  transportAllowance: number,
): BudgetPlan {
  const budget: BudgetPlan = {
    Food: 0,
    'Public transport': Number.isFinite(transportAllowance) && transportAllowance >= 0
      ? transportAllowance
      : 0,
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

  });

  return budget;
}
