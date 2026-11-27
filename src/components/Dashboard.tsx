import React, { useState, useEffect } from 'react';
import './Dashboard.css';
import { Clock, Wallet, Utensils, MapPin, Bell, Menu, Navigation } from 'lucide-react';
import { formatJapanDate, formatJapanTime, formatPrayerTime, getJapanDateKey, getNextPrayer, type PrayerTime } from '../utils/prayerTime';
import { formatTripDate } from '../utils/itineraryDate';
import { getDashboardActivity } from '../utils/dashboardActivity';
import type { Activity } from '../types';

interface DashboardProps {
  userName: string;
  tripDestination: string;
  itinerary: Activity[];
  tripStartDate: string;
  tripEndDate: string;
  tripDayCount: number;
  onNavigateToTab: (tab: 'home' | 'explore' | 'itinerary' | 'ingredients') => void;
  onOpenPrayerTimes: () => void;
  onOpenBudgetAnalysis: () => void;
  budgetTotal: number;
  budgetSpent: number;
}

export default function Dashboard({
  userName,
  tripDestination,
  itinerary,
  tripStartDate,
  tripEndDate,
  tripDayCount,
  onNavigateToTab,
  onOpenPrayerTimes,
  onOpenBudgetAnalysis,
  budgetTotal,
  budgetSpent,
}: DashboardProps) {
  const [now, setNow] = useState(() => new Date());
  const [prayerTimes, setPrayerTimes] = useState<PrayerTime[]>([]);
  const nextPrayer = getNextPrayer(prayerTimes, now);
  const nextPrayerTime = formatPrayerTime(nextPrayer?.time ?? '');
  const japanDateKey = getJapanDateKey(now);
  const destinationLabel = !tripDestination
    ? 'Japan'
    : tripDestination.toLowerCase().includes('japan')
      ? tripDestination
      : `${tripDestination}, Japan`;
  const dashboardStop = getDashboardActivity(itinerary, tripStartDate, now);
  const stop = dashboardStop?.activity;
  const directionsDestination = stop
    ? stop.latitude !== undefined && stop.longitude !== undefined
    ? `${stop.latitude},${stop.longitude}`
    : [stop.title, stop.locationName, 'Japan'].filter(Boolean).join(', ')
    : '';
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(directionsDestination)}`;

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function fetchTokyoPrayerTimes() {
      try {
        const response = await fetch(
          'https://api.aladhan.com/v1/timingsByCity?city=Tokyo&country=Japan&method=2',
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error('Prayer times API request failed');
        const json = await response.json();
        if (json.code !== 200 || !json.data?.timings) {
          throw new Error('Prayer times API returned an invalid response');
        }

        const timings = json.data.timings;
        setPrayerTimes([
          { name: 'Fajr', time: timings.Fajr, emoji: '🌅' },
          { name: 'Dhuhr', time: timings.Dhuhr, emoji: '🌞' },
          { name: 'Asr', time: timings.Asr, emoji: '⛅' },
          { name: 'Maghrib', time: timings.Maghrib, emoji: '🌇' },
          { name: 'Isha', time: timings.Isha, emoji: '🌙' },
        ]);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('Error fetching Tokyo prayer times:', error);
          setPrayerTimes([]);
        }
      }
    }

    fetchTokyoPrayerTimes();
    return () => controller.abort();
  }, [japanDateKey]);

  const budgetRemaining = budgetTotal - budgetSpent;
  const budgetPercent = budgetTotal > 0
    ? Math.min(100, Math.round((budgetSpent / budgetTotal) * 100))
    : budgetSpent > 0 ? 100 : 0;

  return (
    <div className="dashboard">
      {/* Header Context */}
      <section className="dashboard__intro">
        <img
          className="dashboard__intro-image"
          src="/images/kyoto-arashiyama-bamboo.jpg"
          alt=""
          fetchPriority="high"
        />
        <div className="dashboard__intro-content">
          <span className="dashboard__greeting">
            Assalamu Alaikum
          </span>
          <h2 className="dashboard__name">
            {userName}
          </h2>
          <p className="dashboard__location">
            {destinationLabel} · {tripDayCount} {tripDayCount === 1 ? 'day' : 'days'} · {formatTripDate(tripStartDate)} – {formatTripDate(tripEndDate)}
          </p>
        </div>
        <a
          className="dashboard__intro-credit"
          href="https://commons.wikimedia.org/wiki/File:Bamboo_Forest,_Arashiyama,_Kyoto,_Japan.jpg"
          target="_blank"
          rel="noreferrer"
        >
          Photo: Basile Morin · CC BY-SA 4.0
        </a>
      </section>

      {/* Bento Highlights */}
      <section className="dashboard__highlights">
        {/* Next Prayer Card */}
        <article
          onClick={onOpenPrayerTimes}
          className="dashboard__card dashboard__prayer-card"
        >
          {/* Mosque background flourish */}
          <div className="dashboard__mosque-flourish">
            <svg width="110" height="110" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12,2A3,3 0 0,0 9,5V6H7V10H6V11H18V10H17V6H15V5A3,3 0 0,0 12,2M12,4A1,1 0 0,1 13,5V6H11V5A1,1 0 0,1 12,4M4,12V22H10V18H14V22H20V12H4M12,13A2,2 0 0,1 14,15A2,2 0 0,1 12,17A2,2 0 0,1 10,15A2,2 0 0,1 12,13Z" />
            </svg>
          </div>

          <div className="dashboard__card-heading">
            <Clock className="dashboard__icon--prayer" />
            <h3 className="dashboard__eyebrow">
              Next Prayer
            </h3>
          </div>

          <div className="dashboard__prayer-details">
            <p className="dashboard__prayer-name">{nextPrayer?.name ?? 'Prayer times unavailable'}</p>
            <div className="dashboard__time-row">
              <span className="dashboard__prayer-time">
                {nextPrayerTime.time}
              </span>
              <span className="dashboard__period">{nextPrayerTime.period}</span>
            </div>

            <div className="dashboard__countdown">
              {nextPrayer
                ? `In ${Math.floor(nextPrayer.secondsLeft / 3600)}h ${Math.floor((nextPrayer.secondsLeft % 3600) / 60)}m ${String(nextPrayer.secondsLeft % 60).padStart(2, '0')}s`
                : 'Waiting for prayer times'}
            </div>
            <div className="dashboard__prayer-clock">
              Japan local time: {formatJapanTime(now)} · {formatJapanDate(now)}
            </div>

            <div className="dashboard__mosque-location">
              <MapPin className="dashboard__location-icon" />
              Tokyo Camii Mosque
            </div>
          </div>
        </article>

        {/* Budget Progress Card */}
        <article
          onClick={onOpenBudgetAnalysis}
          className="dashboard__card"
        >
          <div className="dashboard__budget-heading">
            <div className="dashboard__budget-label">
              <Wallet className="dashboard__budget-icon" />
              <h3 className="dashboard__eyebrow">
                Trip Budget
              </h3>
            </div>
            <span className="dashboard__budget-status">Japan</span>
          </div>

          <div className="dashboard__budget-details">
            <div className="dashboard__budget-amount">
              <span className="dashboard__budget-total">¥{budgetSpent.toLocaleString()}</span>
              <span className="dashboard__budget-subtitle">/ ¥{budgetTotal.toLocaleString()} spent</span>
            </div>

            {/* Progress Bar */}
            <div className="dashboard__progress-track">
              <div
                className="dashboard__progress-value"
                style={{ width: `${budgetPercent}%` }}
              ></div>
            </div>

            <div
              className={`dashboard__budget-summary ${budgetRemaining < 0 ? 'dashboard__budget-summary--over' : ''}`}
              role={budgetRemaining < 0 ? 'alert' : undefined}
            >
              <span>{budgetRemaining < 0
                ? `Over by ¥${Math.abs(budgetRemaining).toLocaleString()}`
                : `¥${budgetRemaining.toLocaleString()} remaining`}</span>
              <span>{budgetPercent}% used</span>
            </div>
          </div>
        </article>
      </section>

      {/* Next Up Activity Card */}
      <article className="dashboard__next-up">
        <div className="dashboard__image-banner">
          <div className="dashboard__image-shade"></div>
          <MapPin className="dashboard__next-up-pin" aria-hidden="true" />
          <div className="dashboard__image-caption">
            <span className="dashboard__certification">
              {stop?.category === 'Halal Food' || stop?.category === 'Dining'
                ? <Utensils className="dashboard__certification-icon" />
                : <MapPin className="dashboard__certification-icon" />}
              {stop?.category ?? 'Itinerary'}
            </span>
            <span className="dashboard__activity-time">{stop?.timeRange ?? formatJapanTime(now)}</span>
          </div>
        </div>

        <div className="dashboard__activity-content">
          <div>
            <h3 className="dashboard__activity-label">
              {dashboardStop?.status ?? 'Itinerary'}
            </h3>
            <h4 className="dashboard__activity-title">
              {stop?.title ?? 'No upcoming activity'}
            </h4>
            <p className="dashboard__activity-description">
              {stop
                ? stop.locationName || stop.description
                : 'Add activities to your itinerary to see where to go next.'}
            </p>
            {stop && (
              <p className="dashboard__activity-schedule-note">
                {dashboardStop?.status === 'Current stop'
                  ? 'Based on your itinerary schedule; GPS is not tracking your position.'
                  : `Day ${stop.dayNumber ?? 1} · ${stop.timeRange}`}
              </p>
            )}
          </div>

          <div className="dashboard__activity-actions">
            {stop ? (
              <a
                href={directionsUrl}
                target="_blank"
                rel="noreferrer"
                className="dashboard__directions-button"
              >
                <Navigation className="dashboard__navigation-icon" /> Directions
              </a>
            ) : (
              <button type="button" className="dashboard__directions-button" disabled>
                No destination available
              </button>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
