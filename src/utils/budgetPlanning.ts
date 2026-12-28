import {
  Activity,
  BudgetCategory,
  BudgetPlan,
  BudgetStatus,
  BudgetSummary,
  Expense,
  SpendStatus,
} from '../types';

export const BUDGET_CATEGORIES: BudgetCategory[] = [
  'Food',
  'Public transport',
  'Shopping',
  'Entry ticket',
];

function safeAmount(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : 0;
}

function emptyPlan(): BudgetPlan {
  return {
    Food: 0,
    'Public transport': 0,
    Shopping: 0,
    'Entry ticket': 0,
  };
}

export function getPlanStatus(targetCap: number, plannedTotal: number): BudgetStatus {
  return safeAmount(targetCap) - safeAmount(plannedTotal) >= 0 ? 'under' : 'over';
}

export function getSpendStatus(targetCap: number, actualTotal: number): SpendStatus {
  const target = safeAmount(targetCap);
  const actual = safeAmount(actualTotal);
  if (target === 0) return actual > 0 ? 'over' : 'safe';
  const percent = (actual / target) * 100;
  if (percent > 100) return 'over';
  if (percent >= 80) return 'near-limit';
  return 'safe';
}

export function getSpendPercent(targetCap: number, actualTotal: number): number {
  const target = safeAmount(targetCap);
  const actual = safeAmount(actualTotal);
  if (target === 0) return actual > 0 ? 100 : 0;
  return Math.round((actual / target) * 100);
}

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

export function deriveBudgetSummary(
  itinerary: Activity[],
  targetCap: BudgetPlan,
  expenses: Expense[],
): BudgetSummary {
  const planned = emptyPlan();
  const actual = emptyPlan();

  itinerary.forEach((activity) => {
    if (activity.category === 'Dining' || activity.category === 'Halal Food') {
      planned.Food += safeAmount(activity.costAmount);
    } else if (activity.category === 'Sightseeing' || activity.category === 'Prayer') {
      planned['Entry ticket'] += safeAmount(activity.costAmount);
    } else if (activity.category === 'Shopping') {
      planned.Shopping += safeAmount(activity.costAmount);
    } else if (activity.category === 'Transit') {
      planned['Public transport'] += safeAmount(
        activity.transportFare ?? activity.costAmount,
      );
    }
  });

  expenses.forEach((expense) => {
    if (BUDGET_CATEGORIES.includes(expense.category)) {
      actual[expense.category] += safeAmount(expense.amount);
    }
  });

  const normalizedTarget: BudgetPlan = {
    Food: safeAmount(targetCap.Food),
    'Public transport': safeAmount(targetCap['Public transport']),
    Shopping: safeAmount(targetCap.Shopping),
    'Entry ticket': safeAmount(targetCap['Entry ticket']),
  };

  const categories = {} as BudgetSummary['categories'];
  BUDGET_CATEGORIES.forEach((category) => {
    const target = normalizedTarget[category];
    const plannedAmount = planned[category];
    const actualAmount = actual[category];
    categories[category] = {
      targetCap: target,
      plannedTotal: plannedAmount,
      actualTotal: actualAmount,
      planVariance: target - plannedAmount,
      spendVariance: target - actualAmount,
      planStatus: getPlanStatus(target, plannedAmount),
      spendStatus: getSpendStatus(target, actualAmount),
      spendPercent: getSpendPercent(target, actualAmount),
    };
  });

  const targetTotal = BUDGET_CATEGORIES.reduce((sum, category) => sum + normalizedTarget[category], 0);
  const plannedTotal = BUDGET_CATEGORIES.reduce((sum, category) => sum + planned[category], 0);
  const actualTotal = BUDGET_CATEGORIES.reduce((sum, category) => sum + actual[category], 0);

  return {
    targetCap: normalizedTarget,
    targetTotal,
    planned,
    plannedTotal,
    actual,
    actualTotal,
    planVariance: targetTotal - plannedTotal,
    spendVariance: targetTotal - actualTotal,
    planStatus: getPlanStatus(targetTotal, plannedTotal),
    spendStatus: getSpendStatus(targetTotal, actualTotal),
    categories,
  };
}
