import React, { useState, useEffect } from 'react';
import './Dashboard.css';
import { Clock, Wallet, Utensils, Phone, MapPin, Bell, Menu, Navigation, Check } from 'lucide-react';
import { formatJapanDate, formatJapanTime, formatPrayerTime, getJapanDateKey, getNextPrayer, type PrayerTime } from '../utils/prayerTime';
import { formatTripDate } from '../utils/itineraryDate';

interface DashboardProps {
  userName: string;
  tripDestination: string;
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
  const [directionRequested, setDirectionRequested] = useState(false);
  const nextPrayer = getNextPrayer(prayerTimes, now);
  const nextPrayerTime = formatPrayerTime(nextPrayer?.time ?? '');
  const japanDateKey = getJapanDateKey(now);
  const destinationLabel = !tripDestination
    ? 'Japan'
    : tripDestination.toLowerCase().includes('japan')
      ? tripDestination
      : `${tripDestination}, Japan`;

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
        <span className="dashboard__greeting">
          Assalamu Alaikum
        </span>
        <h2 className="dashboard__name">
          {userName}
        </h2>
        <p className="dashboard__location">
          {destinationLabel} · {tripDayCount} {tripDayCount === 1 ? 'day' : 'days'} · {formatTripDate(tripStartDate)} – {formatTripDate(tripEndDate)}
        </p>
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
        {/* Card Image banner */}
        <div className="dashboard__image-banner">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuC-YCXXS9B6bOIXSFLGCaw806FMnn6OODS8izKryW52Aepx8OUPPuXajPz9GMlh7NpnbHGF8W7Qd9v-yL_gKXqctug5wuEYZgCGj1Ka5Te9-iSk5SPtogxoAupgINWkdoHb3cmGcbCiWB_zvSzsRw9cRrItG-3WXqCB2sm0t4ElIAnT6WdQ115xYmkt_1Tollfi3nu7pvMZ9zBaMmV6JmwYM22GaZXK_HZH58gst6llm9Y-4BsG27hsRyqnl7wIjfZ-bNCIRPBHBI7O"
            alt="Matsuri Halal Ramen Bowl"
            className="dashboard__image"
          />
          <div className="dashboard__image-shade"></div>
          <div className="dashboard__image-caption">
            <span className="dashboard__certification">
              <Utensils className="dashboard__certification-icon" /> Halal Certified
            </span>
            <span className="dashboard__activity-time">
              13:30 PM
            </span>
          </div>
        </div>

        {/* Content body */}
        <div className="dashboard__activity-content">
          <div>
            <h3 className="dashboard__activity-label">
              Next Up
            </h3>
            <h4 className="dashboard__activity-title">
              Matsuri Halal Restaurant
            </h4>
            <p className="dashboard__activity-description">
              Authentic Japanese cuisine with full Halal certification. Extremely popular for its traditional ramen, savory okonomiyaki, and friendly Muslim staff.
            </p>
          </div>

          <div className="dashboard__activity-actions">
            <button
              onClick={() => {
                setDirectionRequested(true);
                setTimeout(() => setDirectionRequested(false), 2500);
              }}
              className="dashboard__directions-button"
            >
              {directionRequested ? (
                <>
                  <Check className="dashboard__directions-feedback-icon" /> Directions Opened!
                </>
              ) : (
                <>
                  <Navigation className="dashboard__navigation-icon" /> Directions
                </>
              )}
            </button>
            <a
              href="tel:+81312345678"
              className="dashboard__contact-button"
              title="Call Restaurant"
            >
              <Phone className="dashboard__contact-icon" />
            </a>
          </div>
        </div>
      </article>
    </div>
  );
}
