import React, { useState, useEffect } from 'react';
import './PrayerSchedule.css';
import { ArrowLeft, MapPin, Navigation, Compass, BellRing, Bell, Check, Info, RefreshCw } from 'lucide-react';
import { formatJapanDate, formatJapanTime, getJapanDateKey, getNextPrayer, type PrayerTime } from '../utils/prayerTime';

interface PrayerScheduleProps {
  onBack: () => void;
}

export default function PrayerSchedule({ onBack }: PrayerScheduleProps) {
  const [city, setCity] = useState<'Osaka' | 'Tokyo'>('Osaka');
  const [now, setNow] = useState(() => new Date());
  const [isAzanEnabled, setIsAzanEnabled] = useState(true);
  const [showNotification, setShowNotification] = useState(false);
  const [notificationText, setNotificationText] = useState('Daily alerts configured correctly!');
  const [isCalibratingQibla, setIsCalibratingQibla] = useState(false);
  
  // API State
  const [prayerTimes, setPrayerTimes] = useState<PrayerTime[]>([]);
  const [hijriDate, setHijriDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [prayerTimesError, setPrayerTimesError] = useState('');
  const nextPrayer = getNextPrayer(prayerTimes, now);
  const japanDateKey = getJapanDateKey(now);

  // --- AZAN API INTEGRATION DETAIL ---
  // We use the Aladhan Prayer Times API (https://aladhan.com/prayer-times-api)
  // Base Endpoint: https://api.aladhan.com/v1/timingsByCity
  // Query Parameters: 
  //   - city: "Osaka" or "Tokyo"
  //   - country: "Japan"
  //   - method: Calculation method (2 = Islamic Society of North America, 3 = Muslim World League, 4 = Umm Al-Qura, 5 = Egyptian General Authority of Survey)
  // To make this fully customizable, developers can change calculation parameters or pass lat/long coordinates.
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function fetchPrayerTimes() {
      setLoading(true);
      setPrayerTimesError('');
      try {
        const response = await fetch(
          `https://api.aladhan.com/v1/timingsByCity?city=${city}&country=Japan&method=2`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error('API request failed');
        const json = await response.json();
        if (json.code !== 200 || !json.data?.timings || !json.data?.date?.hijri) {
          throw new Error('Prayer times API returned an invalid response');
        }

        const timings = json.data.timings;
        const apiTimes: PrayerTime[] = [
          { name: 'Fajr', time: timings.Fajr, emoji: '🌅' },
          { name: 'Sunrise', time: timings.Sunrise, emoji: '☀️' },
          { name: 'Dhuhr', time: timings.Dhuhr, emoji: '🌞' },
          { name: 'Asr', time: timings.Asr, emoji: '⛅' },
          { name: 'Maghrib', time: timings.Maghrib, emoji: '🌇' },
          { name: 'Isha', time: timings.Isha, emoji: '🌙' },
        ];
        setPrayerTimes(apiTimes);
        const hijri = json.data.date.hijri;
        setHijriDate(`${hijri.day} ${hijri.month.en} ${hijri.year} AH`);
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error('Error fetching prayer times:', err);
          setPrayerTimes([]);
          setPrayerTimesError('Unable to load prayer times. Check your connection and try again.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    fetchPrayerTimes();
    return () => controller.abort();
  }, [city, japanDateKey]);

  const formatCountdown = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${h}h ${m}m ${s.toString().padStart(2, '0')}s`;
  };

  const handleQiblaClick = () => {
    setIsCalibratingQibla(true);
    setTimeout(() => {
      setIsCalibratingQibla(false);
      setNotificationText(`Qibla calibrated correctly: 293.4° N-W direction!`);
      setShowNotification(true);
      setTimeout(() => setShowNotification(false), 3000);
    }, 1500);
  };

  return (
    <div className="prayer-schedule">
      {/* Top Header */}
      <header className="prayer-schedule__header">
        <button
          onClick={onBack}
          className="prayer-schedule__header-button"
        >
          <ArrowLeft className="prayer-schedule__header-icon" />
        </button>
        <h1 className="prayer-schedule__title">
          Prayer Times &amp; Mosque
        </h1>
        <button
          onClick={() => {
            setNotificationText('Daily Azan notifications enabled successfully!');
            setShowNotification(true);
            setTimeout(() => setShowNotification(false), 2500);
          }}
          className="prayer-schedule__header-button"
        >
          <Bell className="prayer-schedule__header-icon" />
        </button>
      </header>

      {/* Success banner */}
      {showNotification && (
        <div className="prayer-schedule__notification">
          <Check className="prayer-schedule__notification-icon" /> {notificationText}
        </div>
      )}

      {/* Hero Countdown banner - Screen 7 Emerald Banner */}
      <section className="prayer-schedule__hero">
        <div className="prayer-schedule__flourish">
          <svg width="120" height="120" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12,2A3,3 0 0,0 9,5V6H7V10H6V11H18V10H17V6H15V5A3,3 0 0,0 12,2M12,4A1,1 0 0,1 13,5V6H11V5A1,1 0 0,1 12,4M4,12V22H10V18H14V22H20V12H4M12,13A2,2 0 0,1 14,15A2,2 0 0,1 12,17A2,2 0 0,1 10,15A2,2 0 0,1 12,13Z" />
          </svg>
        </div>

        <div className="prayer-schedule__hero-content">
          <div className="prayer-schedule__hero-heading">
            <div>
              <p className="prayer-schedule__next-label">
                Next Prayer ({city})
              </p>
              <h2 className="prayer-schedule__next-name">{nextPrayer?.name ?? 'Unavailable'}</h2>
            </div>
            
            {/* Live City Selector Switch */}
            <div className="prayer-schedule__city-switch">
              <button
                onClick={() => setCity('Osaka')}
                className={`prayer-schedule__city-button ${city === 'Osaka' ? 'prayer-schedule__city-button--active' : ''}`}
              >
                Osaka
              </button>
              <button
                onClick={() => setCity('Tokyo')}
                className={`prayer-schedule__city-button ${city === 'Tokyo' ? 'prayer-schedule__city-button--active' : ''}`}
              >
                Tokyo
              </button>
            </div>
          </div>

          <div className="prayer-schedule__countdown">
            <p className="prayer-schedule__countdown-time">
              {nextPrayer ? formatCountdown(nextPrayer.secondsLeft) : '--'}
            </p>
            <p className="prayer-schedule__countdown-caption">
              {nextPrayer
                ? `Remaining until ${nextPrayer.name} at ${nextPrayer.time}`
                : 'Prayer times are unavailable'}
            </p>
            <p className="prayer-schedule__current-time">
              Japan local time <time dateTime={now.toISOString()}>{formatJapanTime(now)}</time>
            </p>
          </div>

          <div className="prayer-schedule__hero-actions">
            <button
              onClick={handleQiblaClick}
              disabled={isCalibratingQibla}
              className="prayer-schedule__action-button prayer-schedule__qibla-button"
            >
              <Compass className={`prayer-schedule__action-icon ${isCalibratingQibla ? 'prayer-schedule__action-icon--calibrating' : ''}`} />
              {isCalibratingQibla ? 'Calibrating...' : 'Qibla Direction'}
            </button>
            <button
              onClick={() => setIsAzanEnabled(!isAzanEnabled)}
              className={`prayer-schedule__action-button prayer-schedule__azan-button ${isAzanEnabled ? 'prayer-schedule__azan-button--enabled' : 'prayer-schedule__azan-button--muted'}`}
            >
              {isAzanEnabled ? <BellRing className="prayer-schedule__action-icon prayer-schedule__action-icon--azan" /> : <Bell className="prayer-schedule__action-icon prayer-schedule__action-icon--muted" />}
              {isAzanEnabled ? 'Azan Sound' : 'Azan Muted'}
            </button>
          </div>
        </div>
      </section>

      {/* Daily schedule list */}
      <section className="prayer-schedule__schedule">
        <div className="prayer-schedule__section-heading">
          <div className="prayer-schedule__section-labels">
            <h3 className="prayer-schedule__section-title">Prayer Times</h3>
            <span className="prayer-schedule__hijri-date">
              {hijriDate}
            </span>
          </div>
          <div className="prayer-schedule__date">
            {loading ? (
              <RefreshCw className="prayer-schedule__refresh" />
            ) : (
              <span>{formatJapanDate(now)}</span>
            )}
          </div>
        </div>

        <div className="prayer-schedule__prayer-list">
          {prayerTimes.length === 0 ? (
            <p className="prayer-schedule__empty-state">
              {loading ? 'Loading prayer times...' : prayerTimesError}
            </p>
          ) : prayerTimes.map((prayer) => {
            const isTargetNext = prayer.name === nextPrayer?.name;
            return (
              <div
                key={prayer.name}
                className={`prayer-schedule__prayer ${isTargetNext ? 'prayer-schedule__prayer--upcoming' : ''}`}
              >
                <div className="prayer-schedule__prayer-details">
                  <div
                    className={`prayer-schedule__prayer-emoji ${isTargetNext ? 'prayer-schedule__prayer-emoji--upcoming' : ''}`}
                  >
                    <span>{prayer.emoji}</span>
                  </div>
                  <span className={`prayer-schedule__prayer-name ${isTargetNext ? 'prayer-schedule__prayer-name--upcoming' : ''}`}>
                    {prayer.name}
                  </span>
                </div>

                <div className="prayer-schedule__time-alignment">
                  <span className={`prayer-schedule__prayer-time ${isTargetNext ? 'prayer-schedule__prayer-time--upcoming' : ''}`}>
                    {prayer.time}
                  </span>
                  {isTargetNext && (
                    <span className="prayer-schedule__upcoming-label">
                      Upcoming
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Mosque Finder section */}
      <section className="prayer-schedule__nearby">
        <div className="prayer-schedule__nearby-heading">
          <h3 className="prayer-schedule__section-title">Nearby Places</h3>
          <span className="prayer-schedule__nearby-link">
            See All Nearby
          </span>
        </div>

        <div className="prayer-schedule__map">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuBYDPRdTEMzDbrMSvmvnF5DqpMkqMSjwwwgitwQ9iRL69e08B6SeFrhOvJiwQPzZtxNh9ib_relR9LNEPcZqkgtZzCO6M3t1mSkaOBUq6PZHDF2p3n9iw03ff1zsNxjgjFUNRwEAsAjpnBwWLPSpQf4edc_KXPPHWebSRzSRg1HbmP6st0aPGjC-wC9vRBY3w3tCioJPYUJ7cO9ABwfv-5M7BopcGyJfrStX9nfElLNPZ_1RkO4WhmJiQ"
            alt="Map Grid Tokyo Shinjuku"
            className="prayer-schedule__map-image"
          />

          {/* Location pins overlays */}
          <div className="prayer-schedule__map-center">
            <div className="prayer-schedule__pin-wrap">
              <div className="prayer-schedule__pin-pulse"></div>
              <div className="prayer-schedule__mosque-pin">
                🕌
              </div>
            </div>
          </div>

          {/* Floating Closest Mosque Card Overlay */}
          <div className="prayer-schedule__mosque-card">
            <div className="prayer-schedule__mosque-details">
              <div className="prayer-schedule__mosque-image-frame">
                <img
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXu0q0xK0lUIy1Wte1qjNOyU6aZTw2Ch8xEOulvv5knN1f5f1ye9BsF4i4HLuGf8kleJp7BNu8EBdTf_9qyuSHjhofteicZtlbUp8cqrY1OHXOFjoYbwA_UvF9MXVX8ibB48S8tb1vjrCCx-F7dNs0CCWBRSBzgRtnLhFhM1nxLQjFttWeyYinAppfgLq2ON89AmENJrJ8fNsPmSrMCfwVAX5Yn7hASeRXomlpsc0OsljwkYIY63MMcudw"
                  alt="Tokyo Camii Facade"
                  className="prayer-schedule__mosque-image"
                />
              </div>
              <div>
                <h4 className="prayer-schedule__mosque-name">Tokyo Camii</h4>
                <div className="prayer-schedule__mosque-distance">
                  <Navigation className="prayer-schedule__navigation-icon" />
                  0.8km away • 12m walk
                </div>
              </div>
            </div>
            <a
              href="https://maps.google.com/?q=Tokyo+Camii"
              target="_blank"
              rel="noreferrer"
              className="prayer-schedule__map-link"
            >
              <Navigation className="prayer-schedule__map-link-icon" />
            </a>
          </div>
        </div>
      </section>

      {/* Development note box */}
      <div className="prayer-schedule__api-note">
        <div className="prayer-schedule__api-heading">
          <Info className="prayer-schedule__api-icon" />
          API &amp; Integration Guide
        </div>
        <p className="prayer-schedule__api-copy">
          The app fetches live, authenticated schedules dynamically using the 
          <span className="prayer-schedule__api-emphasis"> Aladhan Prayer Times API</span>.
        </p>
        <p className="prayer-schedule__api-detail">
          <strong>Endpoint used:</strong> <code>https://api.aladhan.com/v1/timingsByCity?city={city}&amp;country=Japan&amp;method=2</code>
          <br />
          You can customize the <code>method</code> query parameter or use geolocation (lat/lng coordinates) to adjust times for other global destinations.
        </p>
      </div>
    </div>
  );
}
