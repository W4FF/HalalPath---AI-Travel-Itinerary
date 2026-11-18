import React, { useEffect, useState } from 'react';
import { CalendarDays, MapPin, Wallet } from 'lucide-react';
import { BudgetCategory } from '../types';
import { formatTripDate } from '../utils/itineraryDate';
import { getApiUrl } from '../utils/apiConfig';
import {
  formatYen,
  getBudgetTotal,
  isItineraryShareSnapshot,
  ItineraryShareSnapshot,
} from '../utils/itineraryShare';
import './SharedItineraryPage.css';

interface SharedItineraryPageProps {
  shareId: string;
}

const BUDGET_CATEGORIES: BudgetCategory[] = ['Food', 'Public transport', 'Shopping', 'Entry ticket'];

export default function SharedItineraryPage({ shareId }: SharedItineraryPageProps) {
  const [snapshot, setSnapshot] = useState<ItineraryShareSnapshot | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const loadShare = async () => {
      try {
        if (!/^[A-Za-z0-9_-]{43}$/.test(shareId)) {
          throw new Error('This itinerary share link is invalid or no longer available.');
        }
        const response = await fetch(
          getApiUrl(`/api/itinerary-shares/${encodeURIComponent(shareId)}`),
          { signal: controller.signal, credentials: 'omit', cache: 'no-store' },
        );
        let result: unknown;
        try {
          result = await response.json();
        } catch {
          throw new Error('The shared itinerary could not be read. Please try again.');
        }
        if (!response.ok) {
          const message = typeof result === 'object' && result !== null && 'error' in result
            ? String(result.error)
            : 'This itinerary share link is invalid or no longer available.';
          throw new Error(message);
        }
        if (!isItineraryShareSnapshot(result)) {
          throw new Error('The shared itinerary has an invalid format.');
        }
        setSnapshot(result);
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(loadError instanceof Error ? loadError.message : 'The shared itinerary could not be loaded.');
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };
    void loadShare();
    return () => controller.abort();
  }, [shareId]);

  if (isLoading) {
    return <main className="shared-itinerary__state" role="status">Loading shared itinerary…</main>;
  }
  if (error || !snapshot) {
    return (
      <main className="shared-itinerary__state">
        <h1>Shared itinerary unavailable</h1>
        <p role="alert">{error || 'This itinerary share link is invalid or no longer available.'}</p>
        <a href="/">Go to HalalPath</a>
      </main>
    );
  }

  const activitiesByDay = new Map<number, typeof snapshot.activities>();
  snapshot.activities.forEach((activity) => {
    const day = activity.dayNumber ?? 1;
    activitiesByDay.set(day, [...(activitiesByDay.get(day) ?? []), activity]);
  });
  const days = [...activitiesByDay.keys()].sort((first, second) => first - second);

  return (
    <main className="shared-itinerary">
      <header className="shared-itinerary__header">
        <a className="shared-itinerary__brand" href="/">HalalPath</a>
        <span className="shared-itinerary__badge">Shared itinerary · view only</span>
      </header>

      <section className="shared-itinerary__hero">
        <p className="shared-itinerary__eyebrow">Travel plan</p>
        <h1>{snapshot.destination} Itinerary</h1>
        <p className="shared-itinerary__dates">
          <CalendarDays aria-hidden="true" />
          {formatTripDate(snapshot.startDate)} – {formatTripDate(snapshot.endDate)}
          <span>·</span>
          {snapshot.activities.length} {snapshot.activities.length === 1 ? 'stop' : 'stops'}
        </p>
      </section>

      <section className="shared-itinerary__budget" aria-labelledby="shared-budget-title">
        <div className="shared-itinerary__section-heading">
          <Wallet aria-hidden="true" />
          <h2 id="shared-budget-title">Budget summary</h2>
        </div>
        <div className="shared-itinerary__budget-totals">
          <div>
            <span>Planned</span>
            <strong>{formatYen(getBudgetTotal(snapshot.budget.planned))}</strong>
          </div>
          <div>
            <span>Spent so far</span>
            <strong>{formatYen(getBudgetTotal(snapshot.budget.spent))}</strong>
          </div>
        </div>
        <div className="shared-itinerary__budget-list">
          {BUDGET_CATEGORIES.map((category) => (
            <div className="shared-itinerary__budget-row" key={category}>
              <span>{category}</span>
              <span>{formatYen(snapshot.budget.planned[category])} planned</span>
              <span>{formatYen(snapshot.budget.spent[category])} spent</span>
            </div>
          ))}
        </div>
        <p className="shared-itinerary__privacy-note">Individual expenses and receipt details are not included.</p>
      </section>

      <section className="shared-itinerary__schedule" aria-labelledby="shared-schedule-title">
        <h2 id="shared-schedule-title">Schedule</h2>
        {days.length === 0 ? (
          <p className="shared-itinerary__empty">No activities have been added yet.</p>
        ) : days.map((day) => (
          <section className="shared-itinerary__day" key={day}>
            <h3>Day {day}</h3>
            {snapshot.transitOrigins[day] && (
              <p className="shared-itinerary__origin">
                <MapPin aria-hidden="true" /> Starting from {snapshot.transitOrigins[day].name}
              </p>
            )}
            <ol>
              {activitiesByDay.get(day)?.map((activity) => (
                <li className="shared-itinerary__activity" key={activity.id}>
                  <div className="shared-itinerary__activity-time">{activity.timeRange}</div>
                  <div>
                    <h4>{activity.title}</h4>
                    <p className="shared-itinerary__activity-category">{activity.category}</p>
                    {activity.locationName && <p className="shared-itinerary__activity-location">{activity.locationName}</p>}
                    {activity.description && <p className="shared-itinerary__activity-description">{activity.description}</p>}
                    {activity.costAmount > 0 && (
                      <p className="shared-itinerary__activity-cost">{activity.costLabel || formatYen(activity.costAmount)}</p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </section>
      <footer className="shared-itinerary__footer">Shared from HalalPath</footer>
    </main>
  );
}
