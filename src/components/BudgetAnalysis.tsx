import React, { useMemo, useState } from 'react';
import './BudgetAnalysis.css';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CalendarDays,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { Activity, BudgetCategory, BudgetPlan, Expense } from '../types';
import { logError } from '../utils/errorHandler';
import { deriveBudgetSummary } from '../utils/budgetPlanning';
import { optimizeItineraryRoutes, OptimizedRoutePlan } from '../utils/routeOptimizer';

interface BudgetAnalysisProps {
  onBack: () => void;
  onOpenItinerary: () => void;
  onApplyRoutePlan: (legs: OptimizedRoutePlan['legs']) => void;
  itinerary: Activity[];
  expenses: Expense[];
  budgetPlan: BudgetPlan;
  onBudgetPlanChange: (plan: BudgetPlan) => void;
  onAddExpense: (expense: Expense) => void;
  onDeleteExpense: (expenseId: string) => void;
  storageError: string;
}

const CATEGORIES: BudgetCategory[] = ['Food', 'Public transport', 'Shopping', 'Entry ticket'];

const CATEGORY_ICONS: Record<BudgetCategory, string> = {
  Food: '🍜',
  'Public transport': '🚇',
  Shopping: '🛍️',
  'Entry ticket': '🎫',
};

function getLocalDateInputValue(date = new Date()): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

function compressReceipt(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('The receipt photo could not be read.'));
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('The selected receipt photo is invalid.'));
        return;
      }
      const image = new Image();
      image.onerror = () => reject(new Error('The selected receipt photo could not be opened.'));
      image.onload = () => {
        const maxSide = 1200;
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('Receipt photo processing is unavailable in this browser.'));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.75));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function BudgetAnalysis({
  onBack,
  onOpenItinerary,
  onApplyRoutePlan,
  itinerary,
  expenses,
  budgetPlan,
  onBudgetPlanChange,
  onAddExpense,
  onDeleteExpense,
  storageError,
}: BudgetAnalysisProps) {
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState<BudgetCategory>('Food');
  const [expenseDate, setExpenseDate] = useState(() => getLocalDateInputValue());
  const [expenseActivityId, setExpenseActivityId] = useState('');
  const [receiptImage, setReceiptImage] = useState('');
  const [receiptError, setReceiptError] = useState('');
  const [expenseError, setExpenseError] = useState('');

  const budgetSummary = useMemo(
    () => deriveBudgetSummary(itinerary, budgetPlan, expenses),
    [itinerary, budgetPlan, expenses],
  );
  const totalSpent = budgetSummary.actualTotal;
  const categoryBudgets = budgetSummary.targetCap;
  const categoryPlanned = budgetSummary.planned;
  const totalBudget = budgetSummary.targetTotal;
  const remaining = budgetSummary.spendVariance;
  const spentPercent = totalBudget > 0
    ? Math.min(100, Math.round((totalSpent / totalBudget) * 100))
    : totalSpent > 0 ? 100 : 0;
  const itineraryEstimateTotal = budgetSummary.plannedTotal;

  const categorySpending = useMemo(() => {
    const totals: Record<BudgetCategory, number> = {
      Food: 0,
      'Public transport': 0,
      Shopping: 0,
      'Entry ticket': 0,
    };
    expenses.forEach((expense) => {
      totals[expense.category] += expense.amount;
    });
    return totals;
  }, [expenses]);
  const overBudgetCategories = CATEGORIES.filter(
    (category) => categorySpending[category] > categoryBudgets[category],
  );

  const dailySpending = useMemo(() => {
    const totals = new Map<string, Record<BudgetCategory, number>>();
    expenses.forEach((expense) => {
      if (!expense.date) return;
      const dailyTotal = totals.get(expense.date) ?? {
        Food: 0,
        'Public transport': 0,
        Shopping: 0,
        'Entry ticket': 0,
      };
      dailyTotal[expense.category] += expense.amount;
      totals.set(expense.date, dailyTotal);
    });
    return [...totals.entries()].sort(([first], [second]) => second.localeCompare(first));
  }, [expenses]);

  const routeOptimization = useMemo(
    () => optimizeItineraryRoutes(
      itinerary,
      Math.max(0, categoryBudgets['Public transport'] - categorySpending['Public transport']),
    ),
    [itinerary, categoryBudgets['Public transport'], categorySpending],
  );
  const manualFareOnly = routeOptimization.availableOptionCount === 0
    && itinerary.some((activity) =>
      activity.transportEstimateSource === 'manual' && activity.transportFare !== undefined,
    );
  const itineraryCostRows = itinerary.map((activity) => {
    const category: BudgetCategory | null =
      activity.category === 'Dining' || activity.category === 'Halal Food'
        ? 'Food'
        : activity.category === 'Sightseeing' || activity.category === 'Prayer'
          ? 'Entry ticket'
          : activity.category === 'Shopping'
            ? 'Shopping'
          : activity.category === 'Transit'
            ? 'Public transport'
            : null;
    return {
      activity,
      category,
      plannedCost: activity.category === 'Transit'
        ? activity.transportFare ?? activity.costAmount
        : category ? activity.costAmount : 0,
      transportFare: activity.category === 'Transit' ? 0 : activity.transportFare ?? 0,
      actualSpent: expenses
        .filter((expense) => expense.activityId === activity.id)
        .reduce((sum, expense) => sum + expense.amount, 0),
    };
  });

  const handleReceiptChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setReceiptError('');
    if (!file) {
      setReceiptImage('');
      return;
    }
    if (!file.type.startsWith('image/')) {
      setReceiptError('Choose an image file for the receipt.');
      event.target.value = '';
      return;
    }
    try {
      setReceiptImage(await compressReceipt(file));
    } catch (error) {
      logError('Failed to process receipt photo', error, 'BudgetAnalysis.handleReceiptChange');
      setReceiptError(error instanceof Error ? error.message : 'The receipt photo could not be processed.');
    }
  };

  const handleAddExpense = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(expenseAmount);
    if (!expenseTitle.trim() || !Number.isFinite(amount) || amount < 0) {
      setExpenseError('Enter a description and a valid amount of ¥0 or more.');
      return;
    }
    onAddExpense({
      id: `expense-${Date.now()}`,
      title: expenseTitle.trim(),
      category: expenseCategory,
      amount,
      time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      date: expenseDate,
      ...(expenseActivityId ? { activityId: expenseActivityId } : {}),
      ...(receiptImage ? { receiptImage } : {}),
    });
    setExpenseTitle('');
    setExpenseAmount('');
    setExpenseCategory('Food');
    setExpenseDate(getLocalDateInputValue());
    setExpenseActivityId('');
    setReceiptImage('');
    setExpenseError('');
    setReceiptError('');
    setShowAddExpense(false);
  };

  return (
    <div className="budget-analysis">
      <header className="budget-analysis__header">
        <button type="button" onClick={onBack} className="budget-analysis__back-button" aria-label="Back">
          <ArrowLeft className="budget-analysis__icon" />
        </button>
        <h1 className="budget-analysis__title">Budget planner & tracker</h1>
      </header>

      <main className="budget-analysis__content">
        {storageError && <p className="budget-analysis__storage-error" role="alert">{storageError}</p>}
        {(remaining < 0 || overBudgetCategories.length > 0) && (
          <div className="budget-analysis__budget-alert" role="alert">
            <strong>
              {remaining < 0
                ? `You’re over your total trip budget by ¥${Math.abs(remaining).toLocaleString()}.`
                : 'Some spending categories are over their planned amount.'}
            </strong>
            {overBudgetCategories.length > 0 && (
              <span>
                {overBudgetCategories.map((category) =>
                  `${category}: ¥${(categorySpending[category] - categoryBudgets[category]).toLocaleString()} over`,
                ).join(' · ')}
              </span>
            )}
          </div>
        )}
        <section className="budget-analysis__total-card" aria-label="Trip budget summary">
          <div className="budget-analysis__flourish"></div>
          <div className="budget-analysis__total-heading">
            <div>
              <p className="budget-analysis__total-label">Trip budget overview</p>
              <div className="budget-analysis__three-metrics">
                <div>
                  <span>Target Budget</span>
                  <strong>¥{totalBudget.toLocaleString()}</strong>
                </div>
                <div>
                  <span>Planned (Itinerary)</span>
                  <strong>¥{budgetSummary.plannedTotal.toLocaleString()}</strong>
                </div>
                <div>
                  <span>Actual Spent</span>
                  <strong>¥{totalSpent.toLocaleString()}</strong>
                </div>
              </div>
              <p className="budget-analysis__scope-note">Food, public transport, shopping & entry tickets. Target limits are not changed automatically when itinerary items change.</p>
            </div>
            <div className="budget-analysis__wallet-badge"><Wallet className="budget-analysis__wallet-icon" /></div>
          </div>
          <div className="budget-analysis__spent">
            <div className="budget-analysis__spent-summary">
              <span className="budget-analysis__spent-label">Actual spent: ¥{totalSpent.toLocaleString()}</span>
              <span className="budget-analysis__spent-percent">{spentPercent}%</span>
            </div>
            <div className="budget-analysis__progress-track">
              <div className="budget-analysis__progress-value" style={{ width: `${spentPercent}%` }} />
            </div>
          </div>
          <div className="budget-analysis__averages">
            <div className={`budget-analysis__average-item ${remaining < 0 ? 'budget-analysis__over-budget' : ''}`}>
              <span className="budget-analysis__average-dot" />
              {remaining < 0
                ? `Over budget by ¥${Math.abs(remaining).toLocaleString()}`
                : `Remaining: ¥${remaining.toLocaleString()}`}
            </div>
            <div className="budget-analysis__average-item"><span className="budget-analysis__remaining-dot" />{expenses.length} expense{expenses.length === 1 ? '' : 's'}</div>
            <span className={`budget-analysis__status-badge budget-analysis__status-badge--${budgetSummary.planStatus}`}>
              {budgetSummary.planStatus === 'over' ? 'Over Budget' : 'Below Budget'}
            </span>
          </div>
          <p className="budget-analysis__itinerary-total">
            Itinerary-linked plan: ¥{itineraryEstimateTotal.toLocaleString()}
            {' '}· Shopping allowance: ¥{budgetPlan.Shopping.toLocaleString()}
          </p>
        </section>

        <section className="budget-analysis__section">
          <div className="budget-analysis__section-heading">
            <h3 className="budget-analysis__section-title">Plan by category</h3>
            <span className="budget-analysis__period">Shopping and transport budgets are editable</span>
          </div>
          <div className="budget-analysis__category-list">
            {CATEGORIES.map((category) => {
              const categoryMetric = budgetSummary.categories[category];
              const categoryBudget = categoryMetric.targetCap;
              const categoryPlanned = categoryMetric.plannedTotal;
              const categoryRemaining = categoryMetric.spendVariance;
              const progress = categoryBudget > 0
                ? Math.min(100, categoryMetric.spendPercent)
                : 0;
              return (
                <article className="budget-analysis__category-card" key={category}>
                  <div className="budget-analysis__category-heading">
                    <span className="budget-analysis__category-name"><span>{CATEGORY_ICONS[category]}</span>{category}</span>
                    {category === 'Shopping' || category === 'Public transport' ? (
                      <label className="budget-analysis__limit-input">
                        ¥
                        <input
                          type="number"
                          min="0"
                          step="100"
                          aria-label={`${category} budget`}
                          value={budgetPlan[category]}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            if (Number.isFinite(value) && value >= 0) {
                              onBudgetPlanChange({ ...budgetPlan, [category]: value });
                            }
                          }}
                        />
                      </label>
                    ) : (
                      <span className="budget-analysis__linked-budget">
                        ¥{categoryBudget.toLocaleString()} target
                      </span>
                    )}
                  </div>
                  <div className="budget-analysis__category-summary">
                    <span>Planned ¥{categoryPlanned.toLocaleString()}</span>
                    <span>Actual ¥{categoryMetric.actualTotal.toLocaleString()}</span>
                    <span className={categoryRemaining < 0 ? 'budget-analysis__category-remaining--over' : ''}>
                      {categoryRemaining < 0
                      ? `¥${Math.abs(categoryRemaining).toLocaleString()} over`
                      : `¥${categoryRemaining.toLocaleString()} left`}
                    </span>
                  </div>
                  <div className="budget-analysis__category-badges">
                    <span className={`budget-analysis__status-badge budget-analysis__status-badge--${categoryMetric.planStatus}`}>
                      Plan: {categoryMetric.planStatus === 'over' ? 'Over Budget' : 'Below Budget'}
                    </span>
                    <span className={`budget-analysis__status-badge budget-analysis__status-badge--${categoryMetric.spendStatus}`}>
                      {categoryMetric.spendStatus === 'safe'
                        ? 'Safe'
                        : categoryMetric.spendStatus === 'near-limit'
                          ? 'Near Limit'
                          : 'Over Budget'}
                    </span>
                  </div>
                  <div className="budget-analysis__category-track">
                    <div
                      className={`budget-analysis__category-progress budget-analysis__category-progress--${categoryMetric.spendStatus}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="budget-analysis__estimate">
                    {category === 'Shopping'
                      ? 'Set your own shopping allowance.'
                      : category === 'Public transport'
                        ? 'Set your own transport budget; route fares do not change this limit.'
                        : 'Linked to itinerary costs; updates when itinerary estimates change.'}
                  </p>
                </article>
              );
            })}
          </div>
          <p className="budget-analysis__helper">Food and entry-ticket budgets follow saved itinerary costs. Public transport and shopping budgets are set by you. Only logged expenses count as spent.</p>
          {categorySpending.Food > categoryBudgets.Food && (
            <div className="budget-analysis__overspend">
              <p>Your food spending is over its planned limit.</p>
            </div>
          )}
        </section>

        <section className="budget-analysis__section">
          <div className="budget-analysis__section-heading">
            <h3 className="budget-analysis__section-title">Daily spending</h3>
          </div>
          {dailySpending.length === 0 ? (
            <p className="budget-analysis__empty-copy">Add expenses with a date to compare actual spending by day.</p>
          ) : (
            <div className="budget-analysis__daily-spending">
              {dailySpending.map(([date, totals]) => {
                const dailyTotal = CATEGORIES.reduce((sum, category) => sum + totals[category], 0);
                return (
                  <article className="budget-analysis__daily-card" key={date}>
                    <div className="budget-analysis__itinerary-cost-heading">
                      <strong>{new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</strong>
                      <span>¥{dailyTotal.toLocaleString()}</span>
                    </div>
                    <div className="budget-analysis__itinerary-cost-values">
                      {CATEGORIES.filter((category) => totals[category] > 0).map((category) => (
                        <span key={category}>{category}: ¥{totals[category].toLocaleString()}</span>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="budget-analysis__section">
          <div className="budget-analysis__section-heading">
            <h3 className="budget-analysis__section-title">Itinerary cost link</h3>
            <button type="button" className="budget-analysis__itinerary-link" onClick={onOpenItinerary}>
              View itinerary <ArrowRight className="budget-analysis__form-icon" />
            </button>
          </div>
          {itineraryCostRows.length === 0 ? (
            <div className="budget-analysis__empty">
              <CalendarDays className="budget-analysis__empty-icon" />
              <strong>No itinerary costs yet</strong>
              <span>Add stops to your itinerary to see their planned costs here.</span>
            </div>
          ) : (
            <div className="budget-analysis__itinerary-costs">
              {itineraryCostRows.map(({ activity, category, plannedCost, transportFare, actualSpent }) => (
                <article className="budget-analysis__itinerary-cost" key={activity.id}>
                  <div className="budget-analysis__itinerary-cost-heading">
                    <strong>{activity.title}</strong>
                    <span>Day {activity.dayNumber ?? 1}</span>
                  </div>
                  <div className="budget-analysis__itinerary-cost-values">
                    {category && <span>{category}: ¥{plannedCost.toLocaleString()}</span>}
                    {transportFare > 0 && <span>Transit: ¥{transportFare.toLocaleString()}</span>}
                    {actualSpent > 0 && <span>Logged: ¥{actualSpent.toLocaleString()}</span>}
                    {!category && transportFare === 0 && <span>No budget estimate saved</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="budget-analysis__section">
          <div className="budget-analysis__section-heading">
            <h3 className="budget-analysis__section-title">Optimize itinerary routes</h3>
          </div>
          <div className="budget-analysis__route-card">
            <p className="budget-analysis__helper">
              Compare saved transit choices with fares. The optimizer uses priced route options only; manually entered fares are tracked in your budget but are not route choices.
            </p>
            <p className="budget-analysis__route-budget">
              Available route budget: ¥{Math.max(0, categoryBudgets['Public transport'] - categorySpending['Public transport']).toLocaleString()}
              {' '}· Your transport budget is set above; logged transit costs reduce the available route budget.
            </p>
            {!routeOptimization.hasRouteAlternatives ? (
              <p className="budget-analysis__empty-copy">
                {manualFareOnly
                  ? 'Route comparison is unavailable because only manual fares are saved. Add at least two priced route options to compare routes.'
                  : routeOptimization.availableOptionCount === 1
                    ? 'Route comparison needs at least two priced route options. Open the itinerary and save additional route choices.'
                    : routeOptimization.availableOptionCount > 1
                      ? 'The saved options do not include alternative priced routes for any stop. Add another priced route option to a stop before comparing.'
                      : 'No priced route choices are saved yet. Open the itinerary, choose Open route in Google Maps, and enter fares manually; route comparison requires multiple priced route options.'}
              </p>
            ) : (
              <>
                {routeOptimization.missingRouteOptionsCount > 0 && (
                  <p className="budget-analysis__helper" role="status">
                    Stops without saved route choices are left unchanged; plans include only stops with priced routes.
                  </p>
                )}
                {routeOptimization.fastestOverall && (
                  <p className="budget-analysis__route-budget">
                    Dijkstra fastest without a budget cap: ¥{routeOptimization.fastestOverall.totalFare.toLocaleString()} · {routeOptimization.fastestOverall.totalMinutes} min.
                    {' '}The knapsack plan below trades time for fare to stay within budget.
                  </p>
                )}
                <div className="budget-analysis__route-plans">
                  {routeOptimization.cheapest && (
                    <article className="budget-analysis__route-plan">
                      <div>
                        <h4>Cheapest saved-route combination</h4>
                        <p>
                          ¥{routeOptimization.cheapest.totalFare.toLocaleString()} · {routeOptimization.cheapest.totalMinutes} min
                          {routeOptimization.cheapest.withinBudget ? ' · within budget' : ' · over budget'}
                        </p>
                      </div>
                      <ul>
                        {routeOptimization.cheapest.legs.map((leg) => (
                          <li key={leg.activityId}>
                            <strong>{leg.activityTitle}</strong>
                            <span>{leg.route.steps.map((step) => `${step.line}: ${step.from} → ${step.to}`).join(' · ')}</span>
                            <span>¥{leg.route.fareAmount?.toLocaleString()} · {leg.route.durationMinutes} min</span>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        disabled={!routeOptimization.cheapest.withinBudget}
                        onClick={() => onApplyRoutePlan(routeOptimization.cheapest!.legs)}
                      >
                        Apply cheapest routes
                      </button>
                    </article>
                  )}
                  {routeOptimization.fastestWithinBudget && (
                    <article className="budget-analysis__route-plan">
                      <div>
                        <h4>Fastest saved-route combination within budget</h4>
                        <p>¥{routeOptimization.fastestWithinBudget.totalFare.toLocaleString()} · {routeOptimization.fastestWithinBudget.totalMinutes} min</p>
                      </div>
                      <ul>
                        {routeOptimization.fastestWithinBudget.legs.map((leg) => (
                          <li key={leg.activityId}>
                            <strong>{leg.activityTitle}</strong>
                            <span>{leg.route.steps.map((step) => `${step.line}: ${step.from} → ${step.to}`).join(' · ')}</span>
                            <span>¥{leg.route.fareAmount?.toLocaleString()} · {leg.route.durationMinutes} min</span>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => onApplyRoutePlan(routeOptimization.fastestWithinBudget!.legs)}
                      >
                        Apply fastest affordable routes
                      </button>
                    </article>
                  )}
                </div>
                {!routeOptimization.fastestWithinBudget && (
                  <p className="budget-analysis__overspend">
                    The cheapest available route combination costs ¥{routeOptimization.cheapest?.totalFare.toLocaleString()}. Increase the public-transport budget to find a feasible combination.
                  </p>
                )}
              </>
            )}
            <button type="button" className="budget-analysis__itinerary-link" onClick={onOpenItinerary}>
              Manage itinerary routes <ArrowRight className="budget-analysis__form-icon" />
            </button>
          </div>
        </section>

        <section className="budget-analysis__section">
          <div className="budget-analysis__section-heading">
            <h3 className="budget-analysis__section-title">Recent expenses</h3>
            <button type="button" onClick={() => setShowAddExpense(true)} className="budget-analysis__add-button">
              <Plus className="budget-analysis__add-icon" /> Add expense
            </button>
          </div>
          {expenses.length === 0 ? (
            <div className="budget-analysis__empty">
              <Wallet className="budget-analysis__empty-icon" />
              <strong>No expenses logged yet</strong>
              <span>Record a purchase manually or attach a receipt photo.</span>
            </div>
          ) : (
            <div className="budget-analysis__expenses">
              {expenses.map((expense) => (
                <article className="budget-analysis__expense" key={expense.id}>
                  <div className="budget-analysis__expense-icon">{CATEGORY_ICONS[expense.category]}</div>
                  <div className="budget-analysis__expense-details">
                    <div className="budget-analysis__expense-heading">
                      <span className="budget-analysis__expense-name">{expense.title}</span>
                      <span className="budget-analysis__expense-amount">¥{expense.amount.toLocaleString()}</span>
                    </div>
                    <span className="budget-analysis__expense-meta">
                      {expense.category} · {expense.date
                        ? `${new Date(`${expense.date}T00:00:00`).toLocaleDateString()} · ${expense.time}`
                        : expense.time}
                      {expense.activityId && itinerary.find((activity) => activity.id === expense.activityId)
                        ? ` · ${itinerary.find((activity) => activity.id === expense.activityId)?.title}`
                        : ''}
                      {expense.receiptImage ? ' · Receipt attached' : ''}
                    </span>
                  </div>
                  {expense.receiptImage && <img className="budget-analysis__receipt-thumb" src={expense.receiptImage} alt={`Receipt for ${expense.title}`} />}
                  <button type="button" aria-label={`Delete ${expense.title}`} className="budget-analysis__delete-expense" onClick={() => onDeleteExpense(expense.id)}><Trash2 className="budget-analysis__form-icon" /></button>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {showAddExpense && (
        <div className="budget-analysis__modal-overlay" onClick={() => setShowAddExpense(false)} role="presentation">
          <form onSubmit={handleAddExpense} className="budget-analysis__form" onClick={(event) => event.stopPropagation()}>
            <div className="budget-analysis__form-heading">
              <h3 className="budget-analysis__form-title">Log an expense</h3>
              <button type="button" onClick={() => setShowAddExpense(false)} className="budget-analysis__close-button" aria-label="Close"><X className="budget-analysis__form-icon" /></button>
            </div>
            <label className="budget-analysis__field-label" htmlFor="expense-title">Description</label>
            <input id="expense-title" className="budget-analysis__input" value={expenseTitle} onChange={(event) => setExpenseTitle(event.target.value)} placeholder="e.g. Halal ramen lunch" required />
            <div className="budget-analysis__field-grid">
              <div>
                <label className="budget-analysis__field-label" htmlFor="expense-amount">Amount (¥)</label>
                <input id="expense-amount" className="budget-analysis__input" type="number" min="0" step="1" value={expenseAmount} onChange={(event) => setExpenseAmount(event.target.value)} required />
              </div>
              <div>
                <label className="budget-analysis__field-label" htmlFor="expense-category">Category</label>
                <select id="expense-category" className="budget-analysis__input" value={expenseCategory} onChange={(event) => setExpenseCategory(event.target.value as BudgetCategory)}>
                  {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </div>
            </div>
            <label className="budget-analysis__field-label" htmlFor="expense-date">Expense date</label>
            <input id="expense-date" className="budget-analysis__input" type="date" value={expenseDate} onChange={(event) => setExpenseDate(event.target.value)} required />
            <label className="budget-analysis__field-label" htmlFor="expense-activity">Link to itinerary stop (optional)</label>
            <select id="expense-activity" className="budget-analysis__input" value={expenseActivityId} onChange={(event) => setExpenseActivityId(event.target.value)}>
              <option value="">Not linked to a stop</option>
              {itinerary.map((activity) => (
                <option key={activity.id} value={activity.id}>
                  Day {activity.dayNumber ?? 1} · {activity.title}
                </option>
              ))}
            </select>
            <label className="budget-analysis__receipt-label">
              <Camera className="budget-analysis__form-icon" /> Take or attach receipt photo
              <input type="file" accept="image/*" capture="environment" onChange={handleReceiptChange} />
            </label>
            {receiptImage && <img className="budget-analysis__receipt-preview" src={receiptImage} alt="Selected receipt preview" />}
            <p className="budget-analysis__helper">Receipt photos are saved on this device. Automatic receipt reading is not connected yet, so enter and check the total above.</p>
            {receiptError && <p className="budget-analysis__form-error" role="alert">{receiptError}</p>}
            {expenseError && <p className="budget-analysis__form-error" role="alert">{expenseError}</p>}
            <button type="submit" className="budget-analysis__submit">Save expense</button>
          </form>
        </div>
      )}
    </div>
  );
}
