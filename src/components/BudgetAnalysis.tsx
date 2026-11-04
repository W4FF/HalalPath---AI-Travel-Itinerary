import React, { useMemo, useState } from 'react';
import './BudgetAnalysis.css';
import {
  ArrowLeft,
  Camera,
  Check,
  MapPin,
  Navigation,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { Activity, BudgetCategory, BudgetPlan, Expense } from '../types';
import { logError } from '../utils/errorHandler';

interface BudgetAnalysisProps {
  onBack: () => void;
  onOpenAlternatives: () => void;
  itinerary: Activity[];
  expenses: Expense[];
  budgetPlan: BudgetPlan;
  onBudgetPlanChange: (plan: BudgetPlan) => void;
  onAddExpense: (expense: Expense) => void;
  onDeleteExpense: (expenseId: string) => void;
  storageError: string;
}

interface RouteOption {
  id: string;
  name: string;
  fare: number;
  minutes: number;
}

const CATEGORIES: BudgetCategory[] = ['Food', 'Public transport', 'Shopping', 'Entry ticket'];

const CATEGORY_ICONS: Record<BudgetCategory, string> = {
  Food: '🍜',
  'Public transport': '🚇',
  Shopping: '🛍️',
  'Entry ticket': '🎫',
};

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
  onOpenAlternatives,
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
  const [receiptImage, setReceiptImage] = useState('');
  const [receiptError, setReceiptError] = useState('');
  const [expenseError, setExpenseError] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [currentPosition, setCurrentPosition] = useState<GeolocationCoordinates | null>(null);
  const [locationError, setLocationError] = useState('');
  const [routePreference, setRoutePreference] = useState<'cheapest' | 'fastest'>('cheapest');
  const [routeOptions, setRouteOptions] = useState<RouteOption[]>([]);
  const [routeName, setRouteName] = useState('');
  const [routeFare, setRouteFare] = useState('');
  const [routeMinutes, setRouteMinutes] = useState('');
  const [routeError, setRouteError] = useState('');

  const totalBudget = CATEGORIES.reduce((sum, category) => sum + budgetPlan[category], 0);
  const totalSpent = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const remaining = totalBudget - totalSpent;
  const spentPercent = totalBudget > 0
    ? Math.min(100, Math.round((totalSpent / totalBudget) * 100))
    : totalSpent > 0 ? 100 : 0;

  const plannedEstimates = useMemo(() => {
    const estimates: Record<BudgetCategory, number> = {
      Food: 0,
      'Public transport': 0,
      Shopping: 0,
      'Entry ticket': 0,
    };
    itinerary.forEach((activity) => {
      if (activity.category === 'Dining' || activity.category === 'Halal Food') {
        estimates.Food += activity.costAmount;
      } else if (activity.category === 'Sightseeing' || activity.category === 'Prayer') {
        estimates['Entry ticket'] += activity.costAmount;
      }
      estimates['Public transport'] += activity.transportFare ?? 0;
      if (activity.category === 'Transit') {
        estimates['Public transport'] += activity.costAmount;
      }
    });
    return estimates;
  }, [itinerary]);
  const itineraryEstimateTotal = CATEGORIES.reduce((sum, category) => sum + plannedEstimates[category], 0);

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

  const rankedRoutes = useMemo(() => {
    return [...routeOptions].sort((first, second) => {
      const primaryDifference = routePreference === 'cheapest'
        ? first.fare - second.fare
        : first.minutes - second.minutes;
      return primaryDifference || (routePreference === 'cheapest'
        ? first.minutes - second.minutes
        : first.fare - second.fare);
    });
  }, [routeOptions, routePreference]);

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
      time: new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }),
      ...(receiptImage ? { receiptImage } : {}),
    });
    setExpenseTitle('');
    setExpenseAmount('');
    setExpenseCategory('Food');
    setReceiptImage('');
    setExpenseError('');
    setReceiptError('');
    setShowAddExpense(false);
  };

  const handleUseCurrentLocation = () => {
    setLocationError('');
    if (!navigator.geolocation) {
      setLocationError('Location detection is not supported by this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCurrentPosition(position.coords);
        setOrigin('Current location');
      },
      (error) => {
        setLocationError(error.message || 'Could not get your location. Check your browser permission and try again.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleAddRoute = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fare = Number(routeFare);
    const minutes = Number(routeMinutes);
    if (!routeName.trim() || !Number.isFinite(fare) || fare < 0 || !Number.isFinite(minutes) || minutes <= 0) {
      setRouteError('Enter a route name, a fare of ¥0 or more, and a duration greater than zero.');
      return;
    }
    setRouteOptions((current) => [
      ...current,
      { id: `route-${Date.now()}`, name: routeName.trim(), fare, minutes },
    ]);
    setRouteName('');
    setRouteFare('');
    setRouteMinutes('');
    setRouteError('');
  };

  const mapsUrl = destination.trim()
    ? `https://www.google.com/maps/dir/?api=1&${currentPosition
      ? `origin=${currentPosition.latitude},${currentPosition.longitude}`
      : origin.trim() ? `origin=${encodeURIComponent(origin.trim())}` : ''}&destination=${encodeURIComponent(destination.trim())}&travelmode=transit`
    : '';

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
        <section className="budget-analysis__total-card" aria-label="Trip budget summary">
          <div className="budget-analysis__flourish"></div>
          <div className="budget-analysis__total-heading">
            <div>
              <p className="budget-analysis__total-label">Ground spending budget</p>
              <h2 className="budget-analysis__total-amount">¥{totalBudget.toLocaleString()}</h2>
              <p className="budget-analysis__scope-note">Food, public transport, shopping & entry tickets. Flights and hotels excluded.</p>
            </div>
            <div className="budget-analysis__wallet-badge"><Wallet className="budget-analysis__wallet-icon" /></div>
          </div>
          <div className="budget-analysis__spent">
            <div className="budget-analysis__spent-summary">
              <span className="budget-analysis__spent-label">¥{totalSpent.toLocaleString()} logged</span>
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
          </div>
          <p className="budget-analysis__itinerary-total">
            Planned itinerary estimate: ¥{itineraryEstimateTotal.toLocaleString()}
          </p>
        </section>

        <section className="budget-analysis__section">
          <div className="budget-analysis__section-heading">
            <h3 className="budget-analysis__section-title">Plan by category</h3>
            <span className="budget-analysis__period">Edit trip limits</span>
          </div>
          <div className="budget-analysis__category-list">
            {CATEGORIES.map((category) => {
              const categoryRemaining = budgetPlan[category] - categorySpending[category];
              const progress = budgetPlan[category] > 0
                ? Math.min(100, Math.round(categorySpending[category] / budgetPlan[category] * 100))
                : 0;
              return (
                <article className="budget-analysis__category-card" key={category}>
                  <div className="budget-analysis__category-heading">
                    <span className="budget-analysis__category-name"><span>{CATEGORY_ICONS[category]}</span>{category}</span>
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
                  </div>
                  <div className="budget-analysis__category-summary">
                    <span>Spent ¥{categorySpending[category].toLocaleString()}</span>
                    <span>{categoryRemaining < 0
                      ? `¥${Math.abs(categoryRemaining).toLocaleString()} over`
                      : `¥${categoryRemaining.toLocaleString()} left`}</span>
                  </div>
                  <div className="budget-analysis__category-track">
                    <div className="budget-analysis__category-progress" style={{ width: `${progress}%` }} />
                  </div>
                  <p className="budget-analysis__estimate">Itinerary estimate: ¥{plannedEstimates[category].toLocaleString()}</p>
                </article>
              );
            })}
          </div>
          <p className="budget-analysis__helper">Itinerary totals include imported and AI planning estimates; these are not verified venue prices. Only logged expenses count as spent.</p>
          {categorySpending.Food > budgetPlan.Food && (
            <div className="budget-analysis__overspend">
              <p>Your food spending is over its planned limit.</p>
              <button type="button" onClick={onOpenAlternatives}>See lower-cost alternatives</button>
            </div>
          )}
        </section>

        <section className="budget-analysis__section">
          <div className="budget-analysis__section-heading">
            <h3 className="budget-analysis__section-title">Public transit route planner</h3>
          </div>
          <div className="budget-analysis__route-card">
            <p className="budget-analysis__helper">Compare fare and duration estimates to identify the cheapest or fastest option. Live transit routing is provided by Google Maps.</p>
            <label className="budget-analysis__field-label" htmlFor="route-origin">Starting point</label>
            <div className="budget-analysis__route-origin">
              <input id="route-origin" className="budget-analysis__input" value={origin} onChange={(event) => { setOrigin(event.target.value); setCurrentPosition(null); }} placeholder="Enter a station or place" />
              <button type="button" className="budget-analysis__location-button" onClick={handleUseCurrentLocation}>
                <Navigation className="budget-analysis__form-icon" /> Use GPS
              </button>
            </div>
            {currentPosition && <p className="budget-analysis__helper">Using your location: {currentPosition.latitude.toFixed(4)}, {currentPosition.longitude.toFixed(4)}</p>}
            <p className="budget-analysis__helper">Your location is only requested when you tap Use GPS. If you open directions, the location and destination are shared with Google Maps.</p>
            {locationError && <p className="budget-analysis__form-error" role="alert">{locationError}</p>}
            <label className="budget-analysis__field-label" htmlFor="route-destination">Destination</label>
            <input id="route-destination" className="budget-analysis__input" value={destination} onChange={(event) => setDestination(event.target.value)} placeholder="Where are you going?" />
            {mapsUrl && (
              <a className="budget-analysis__maps-link" href={mapsUrl} target="_blank" rel="noreferrer">
                <MapPin className="budget-analysis__form-icon" /> Open transit directions in Google Maps
              </a>
            )}
            <div className="budget-analysis__route-preferences" role="group" aria-label="Route preference">
              <button type="button" className={routePreference === 'cheapest' ? 'budget-analysis__preference budget-analysis__preference--active' : 'budget-analysis__preference'} onClick={() => setRoutePreference('cheapest')}>Cheapest</button>
              <button type="button" className={routePreference === 'fastest' ? 'budget-analysis__preference budget-analysis__preference--active' : 'budget-analysis__preference'} onClick={() => setRoutePreference('fastest')}>Fastest</button>
            </div>
            <form className="budget-analysis__route-form" onSubmit={handleAddRoute}>
              <h4 className="budget-analysis__route-form-title">Compare a route estimate</h4>
              <label className="budget-analysis__field-label" htmlFor="route-name">Route / option name</label>
              <input id="route-name" className="budget-analysis__input" value={routeName} onChange={(event) => setRouteName(event.target.value)} placeholder="e.g. Midosuji Line" />
              <div className="budget-analysis__field-grid">
                <div>
                  <label className="budget-analysis__field-label" htmlFor="route-fare">Fare (¥)</label>
                  <input id="route-fare" className="budget-analysis__input" type="number" min="0" step="1" value={routeFare} onChange={(event) => setRouteFare(event.target.value)} placeholder="230" />
                </div>
                <div>
                  <label className="budget-analysis__field-label" htmlFor="route-minutes">Time (minutes)</label>
                  <input id="route-minutes" className="budget-analysis__input" type="number" min="1" step="1" value={routeMinutes} onChange={(event) => setRouteMinutes(event.target.value)} placeholder="25" />
                </div>
              </div>
              {routeError && <p className="budget-analysis__form-error" role="alert">{routeError}</p>}
              <button className="budget-analysis__route-add" type="submit"><Plus className="budget-analysis__form-icon" /> Add option</button>
            </form>
            {rankedRoutes.length > 0 && (
              <div className="budget-analysis__route-options">
                <h4 className="budget-analysis__route-form-title">Options ranked by {routePreference}</h4>
                {rankedRoutes.map((route, index) => (
                  <div className="budget-analysis__route-option" key={route.id}>
                    <div>
                      <strong>{route.name}</strong>
                      <span>¥{route.fare.toLocaleString()} · {route.minutes} min</span>
                    </div>
                    {index === 0 && <span className="budget-analysis__best-route"><Check className="budget-analysis__form-icon" /> Best</span>}
                    <button type="button" aria-label={`Remove ${route.name}`} className="budget-analysis__remove-route" onClick={() => setRouteOptions((current) => current.filter((item) => item.id !== route.id))}><X className="budget-analysis__form-icon" /></button>
                  </div>
                ))}
              </div>
            )}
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
                    <span className="budget-analysis__expense-meta">{expense.category} · {expense.time}{expense.receiptImage ? ' · Receipt attached' : ''}</span>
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
