import React, { useState, useEffect } from 'react';
import './Dashboard.css';
import { Clock, Wallet, Utensils, MapPin, Navigation, Calendar, Sparkles, ExternalLink, Plus, Check, AlertTriangle, Flame } from 'lucide-react';
import { formatJapanDate, formatJapanTime, formatPrayerTime, getJapanDateKey, getNextPrayer, type PrayerTime } from '../utils/prayerTime';
import { formatTripDate } from '../utils/itineraryDate';
import { getDashboardActivity } from '../utils/dashboardActivity';
import { getPrayerCity } from '../utils/itineraryScheduling';
import type { Activity } from '../types';

export interface JapanEvent {
  id: string;
  title: string;
  japaneseTitle: string;
  category: 'Festival' | 'Halal Food' | 'Illumination' | 'Culture';
  location: string;
  city: string;
  dateRange: string;
  description: string;
  isFree: boolean;
}

const JAPAN_EVENTS: JapanEvent[] = [
  {
    id: 'event-1',
    title: 'Asakusa Tori-no-Ichi Fair & Lightup',
    japaneseTitle: '浅草 酉の市',
    category: 'Festival',
    location: 'Otori Shrine, Asakusa',
    city: 'Tokyo',
    dateRange: 'Nov 15 – Dec 10, 2026',
    description: 'Traditional end-of-year market selling decorative lucky bamboo rakes with festive food stalls.',
    isFree: true,
  },
  {
    id: 'event-2',
    title: 'Japan Halal Expo & Food Culture Summit',
    japaneseTitle: '日本ハラールエキスポ',
    category: 'Halal Food',
    location: 'Tokyo Big Sight, Odaiba',
    city: 'Tokyo',
    dateRange: 'Dec 02 – Dec 04, 2026',
    description: 'Japan’s premier showcase of certified Halal dining, Muslim-friendly products, and culinary stalls.',
    isFree: false,
  },
  {
    id: 'event-3',
    title: 'Rikugien Garden Autumn Lightup',
    japaneseTitle: '六義園 ライトアップ',
    category: 'Illumination',
    location: 'Bunkyo Ward',
    city: 'Tokyo',
    dateRange: 'Nov 22 – Dec 18, 2026',
    description: 'Breathtaking evening illuminations reflecting off the historic pond in one of Tokyo’s finest landscape gardens.',
    isFree: false,
  },
  {
    id: 'event-4',
    title: 'Kyoto Arashiyama Hanatouro Light Pass',
    japaneseTitle: '嵐山 花灯路',
    category: 'Culture',
    location: 'Arashiyama Bamboo Grove',
    city: 'Kyoto',
    dateRange: 'Dec 10 – Dec 22, 2026',
    description: 'Thousands of traditional paper lanterns illuminate the famous bamboo forest walkways and Togetsukyo Bridge.',
    isFree: true,
  },
  {
    id: 'event-5',
    title: 'Osaka Castle Winter Illumination Festival',
    japaneseTitle: '大阪城 イルミナージュ',
    category: 'Festival',
    location: 'Osaka Castle Park',
    city: 'Osaka',
    dateRange: 'Dec 01 – Jan 15, 2027',
    description: 'Vibrant historical light installations mapping Osaka Castle samurai heritage with outdoor food court.',
    isFree: false,
  },
];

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
  const [selectedEventCategory, setSelectedEventCategory] = useState<'All' | 'Festival' | 'Halal Food' | 'Illumination' | 'Culture'>('All');
  const [addedEventIds, setAddedEventIds] = useState<Set<string>>(new Set());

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

  const prayerCity = getPrayerCity(destinationLabel, itinerary) || 'Tokyo';

  useEffect(() => {
    const controller = new AbortController();
    async function fetchPrayerTimes() {
      try {
        const response = await fetch(
          `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(prayerCity)}&country=Japan&method=2`,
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
          console.error(`Error fetching ${prayerCity} prayer times:`, error);
          setPrayerTimes([]);
        }
      }
    }

    fetchPrayerTimes();
    return () => controller.abort();
  }, [japanDateKey, prayerCity]);

  // --- Dynamic Budget Calculations ---
  const budgetRemaining = budgetTotal - budgetSpent;
  const budgetPercent = budgetTotal > 0
    ? Math.min(100, Math.round((budgetSpent / budgetTotal) * 100))
    : budgetSpent > 0 ? 100 : 0;

  const isBudgetOver = budgetRemaining < 0;
  const isBudgetDanger = budgetPercent >= 90;
  const isBudgetWarning = budgetPercent >= 70 && budgetPercent < 90;

  const progressColorClass = isBudgetOver || isBudgetDanger
    ? 'dashboard__progress-value--danger'
    : isBudgetWarning
      ? 'dashboard__progress-value--warning'
      : 'dashboard__progress-value--normal';

  const statusBadgeClass = isBudgetOver || isBudgetDanger
    ? 'dashboard__budget-status--danger'
    : isBudgetWarning
      ? 'dashboard__budget-status--warning'
      : 'dashboard__budget-status--normal';

  const budgetStatusText = isBudgetOver
    ? '⚠️ OVER BUDGET'
    : isBudgetDanger
      ? '🚨 90% REACHED'
      : isBudgetWarning
        ? '⚡ 70% USED'
        : 'JAPAN';

  const filteredEvents = JAPAN_EVENTS.filter((ev) =>
    selectedEventCategory === 'All' || ev.category === selectedEventCategory
  );

  const toggleAddEvent = (eventId: string) => {
    setAddedEventIds((prev) => {
      const next = new Set(prev);
      if (next.has(eventId)) next.delete(eventId);
      else next.add(eventId);
      return next;
    });
  };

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
              {prayerCity === 'Tokyo' ? 'Tokyo Camii Mosque' : `${prayerCity} Prayer Times`}
            </div>
          </div>
        </article>

        {/* Budget Progress Card with Dynamic Color Alerts */}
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
            <span className={statusBadgeClass}>
              {budgetStatusText}
            </span>
          </div>

          <div className="dashboard__budget-details">
            <div className="dashboard__budget-amount">
              <span className="dashboard__budget-total">¥{budgetSpent.toLocaleString()}</span>
              <span className="dashboard__budget-subtitle">/ ¥{budgetTotal.toLocaleString()} spent</span>
            </div>

            {/* Dynamic Progress Bar Color */}
            <div className="dashboard__progress-track">
              <div
                className={progressColorClass}
                style={{ width: `${budgetPercent}%` }}
              ></div>
            </div>

            <div
              className={`dashboard__budget-summary ${isBudgetOver || isBudgetDanger ? 'dashboard__budget-summary--over' : ''}`}
              role={isBudgetOver ? 'alert' : undefined}
            >
              <span>{isBudgetOver
                ? `Over budget by ¥${Math.abs(budgetRemaining).toLocaleString()}`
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

      {/* JAPAN EVENTS & CULTURAL HAPPENINGS SECTION */}
      <section className="dashboard__events-section">
        <header className="dashboard__events-header">
          <div className="dashboard__events-title-wrap">
            <span className="dashboard__events-eyebrow">
              <Flame className="w-3.5 h-3.5 inline mr-1" /> What’s On in Japan
            </span>
            <h3 className="dashboard__events-title">
              Seasonal Events & Cultural Festivals
            </h3>
          </div>

          {/* Category Filter Bar */}
          <div className="dashboard__events-filter-bar">
            {(['All', 'Festival', 'Halal Food', 'Illumination', 'Culture'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedEventCategory(cat)}
                className={`dashboard__events-filter-btn ${selectedEventCategory === cat ? 'dashboard__events-filter-btn--active' : ''}`}
              >
                {cat}
              </button>
            ))}
          </div>
        </header>

        <div className="dashboard__events-grid">
          {filteredEvents.map((event) => {
            const isAdded = addedEventIds.has(event.id);
            return (
              <article key={event.id} className="dashboard__event-card">
                <div>
                  <div className="dashboard__event-top">
                    <span className={`dashboard__event-tag ${event.isFree ? 'dashboard__event-tag--free' : ''}`}>
                      {event.category} · {event.isFree ? 'Free Admission' : 'Ticketed'}
                    </span>
                    <span className="dashboard__event-kanji">{event.japaneseTitle}</span>
                  </div>

                  <h4 className="dashboard__event-name">{event.title}</h4>

                  <div className="dashboard__event-date-loc">
                    <span><Calendar className="w-3.5 h-3.5 text-[#d92638] shrink-0" /> {event.dateRange}</span>
                    <span><MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" /> {event.location}, {event.city}</span>
                  </div>

                  <p className="dashboard__event-desc">{event.description}</p>
                </div>

                <div className="dashboard__event-footer">
                  <button
                    type="button"
                    onClick={() => toggleAddEvent(event.id)}
                    className="dashboard__event-add-btn"
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" /> Saved to Plans
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" /> Save to Itinerary
                      </>
                    )}
                  </button>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${event.title} ${event.location}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="dashboard__event-map-btn"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-zinc-500" /> View Map
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
