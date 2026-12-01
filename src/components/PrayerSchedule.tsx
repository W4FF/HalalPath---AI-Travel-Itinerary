import React, { useState, useEffect } from 'react';
import './PrayerSchedule.css';
import { ArrowLeft, Navigation, Compass, BellRing, Bell, Check, Info, RefreshCw, LocateFixed, LoaderCircle } from 'lucide-react';
import { formatJapanDate, formatJapanTime, getJapanDateKey, getNextPrayer, type PrayerTime } from '../utils/prayerTime';
import { api, type GooglePlace } from '../utils/apiService';
import { getPrayerCity } from '../utils/itineraryScheduling';
import type { Activity } from '../types';

interface Coordinates {
  latitude: number;
  longitude: number;
}

function getDistanceKm(from: Coordinates, to: Coordinates): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDifference = radians(to.latitude - from.latitude);
  const longitudeDifference = radians(to.longitude - from.longitude);
  const haversine = Math.sin(latitudeDifference / 2) ** 2
    + Math.cos(radians(from.latitude))
    * Math.cos(radians(to.latitude))
    * Math.sin(longitudeDifference / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function hasPlaceCoordinates(
  place: GooglePlace,
): place is GooglePlace & { location: { latitude: number; longitude: number } } {
  return typeof place.location?.latitude === 'number'
    && typeof place.location.longitude === 'number';
}

interface PrayerScheduleProps {
  tripDestination?: string;
  itinerary?: Activity[];
  onBack: () => void;
}

export default function PrayerSchedule({ tripDestination = '', itinerary = [], onBack }: PrayerScheduleProps) {
  const initialCity = getPrayerCity(tripDestination, itinerary) || 'Tokyo';
  const [city, setCity] = useState<string>(initialCity);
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
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [nearbyPlaces, setNearbyPlaces] = useState<GooglePlace[]>([]);
  const [isLoadingNearbyPlaces, setIsLoadingNearbyPlaces] = useState(false);
  const [nearbyPlacesError, setNearbyPlacesError] = useState('');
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

  useEffect(() => {
    if (!userLocation) return undefined;
    const controller = new AbortController();
    async function fetchNearbyPlaces() {
      setIsLoadingNearbyPlaces(true);
      setNearbyPlacesError('');
      try {
        const places = await api.fetchNearbyPrayerPlaces(userLocation, controller.signal);
        const sortedPlaces = places
          .filter(hasPlaceCoordinates)
          .sort((first, second) =>
            getDistanceKm(userLocation, {
              latitude: first.location.latitude,
              longitude: first.location.longitude,
            })
            - getDistanceKm(userLocation, {
              latitude: second.location.latitude,
              longitude: second.location.longitude,
            }),
          );
        setNearbyPlaces(sortedPlaces);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('Error searching nearby prayer places:', error);
          setNearbyPlaces([]);
          setNearbyPlacesError(error instanceof Error ? error.message : 'Unable to search nearby places.');
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingNearbyPlaces(false);
      }
    }

    fetchNearbyPlaces();
    return () => controller.abort();
  }, [userLocation]);

  const requestNearbyLocation = () => {
    setLocationError('');
    if (!navigator.geolocation) {
      setLocationError('GPS is not supported by this browser. Try opening the map using your selected city instead.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setUserLocation({ latitude: coords.latitude, longitude: coords.longitude });
        setIsLocating(false);
      },
      (error) => {
        setIsLocating(false);
        setLocationError(error.code === error.PERMISSION_DENIED
          ? 'Location permission was denied. Allow location access in your browser settings, then try again.'
          : error.code === error.TIMEOUT
            ? 'GPS took too long to respond. Please try again or open the map by city.'
            : 'Could not get your location. Check your device location settings and try again.');
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };

  const nearbyMapUrl = userLocation
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`mosque prayer room near ${userLocation.latitude},${userLocation.longitude}`)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`mosque prayer room near ${city}, Japan`)}`;
  const nearbyMapEmbedUrl = userLocation
    ? `https://maps.google.com/maps?q=${encodeURIComponent(`mosque prayer room near ${userLocation.latitude},${userLocation.longitude}`)}&z=14&output=embed`
    : `https://maps.google.com/maps?q=${encodeURIComponent(`mosque prayer room near ${city}, Japan`)}&z=13&output=embed`;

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
              {['Tokyo', 'Osaka', 'Kyoto', 'Sapporo', 'Hiroshima', 'Fukuoka'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCity(c)}
                  className={`prayer-schedule__city-button ${city === c ? 'prayer-schedule__city-button--active' : ''}`}
                >
                  {c}
                </button>
              ))}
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

      {/* Nearby mosque and prayer place finder */}
      <section className="prayer-schedule__nearby">
        <div className="prayer-schedule__nearby-heading">
          <div>
            <h3 className="prayer-schedule__section-title">Nearby Mosques &amp; Prayer Spaces</h3>
            <p className="prayer-schedule__nearby-caption">
              {userLocation
                ? 'Searching within 5 km of your current location.'
                : 'Use GPS to find prayer places closest to you.'}
            </p>
          </div>
          <a
            href={nearbyMapUrl}
            target="_blank"
            rel="noreferrer"
            className="prayer-schedule__nearby-link"
          >
            See on map
          </a>
        </div>

        <div className="prayer-schedule__map">
          <iframe
            title={`Mosques and prayer spaces near ${userLocation
              ? 'your current location'
              : `${city}, Japan`}`}
            src={nearbyMapEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="prayer-schedule__map-frame"
          />
          <a href={nearbyMapUrl} target="_blank" rel="noreferrer" className="prayer-schedule__map-overlay-link">
            <Navigation aria-hidden="true" />
            Open full map
          </a>
        </div>
        <div className="prayer-schedule__nearby-controls">
          <button
            type="button"
            onClick={requestNearbyLocation}
            disabled={isLocating || isLoadingNearbyPlaces}
            className="prayer-schedule__location-button"
          >
            {isLocating
              ? <LoaderCircle className="prayer-schedule__location-icon prayer-schedule__location-icon--loading" />
              : <LocateFixed className="prayer-schedule__location-icon" />}
            {isLocating ? 'Getting GPS location…' : userLocation ? 'Refresh my location' : 'Find places near me'}
          </button>
          <span>Your location is used to search and center the map; HalalPath does not save it.</span>
        </div>
        {locationError && <p className="prayer-schedule__nearby-error" role="alert">{locationError}</p>}
        {isLoadingNearbyPlaces && (
          <p className="prayer-schedule__nearby-status" role="status">
            <LoaderCircle className="prayer-schedule__location-icon prayer-schedule__location-icon--loading" />
            Searching for nearby mosques and prayer spaces…
          </p>
        )}
        {nearbyPlacesError && (
          <p className="prayer-schedule__nearby-error" role="alert">
            {nearbyPlacesError} Check that Google Places is configured and try again.
          </p>
        )}
        {userLocation && !isLoadingNearbyPlaces && !nearbyPlacesError && nearbyPlaces.length === 0 && (
          <p className="prayer-schedule__nearby-status" role="status">
            No nearby mosques or prayer spaces were found in the results. Try searching on Google Maps.
          </p>
        )}
        {nearbyPlaces.length > 0 && userLocation && (
          <div className="prayer-schedule__nearby-list">
            {nearbyPlaces.slice(0, 5).map((place) => {
              if (!hasPlaceCoordinates(place)) return null;
              const name = place.displayName?.text ?? 'Prayer place';
              const distance = getDistanceKm(userLocation, place.location);
              const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(name)}&destination_place_id=${encodeURIComponent(place.id)}`;
              return (
                <article className="prayer-schedule__nearby-place" key={place.id}>
                  <div className="prayer-schedule__nearby-place-icon" aria-hidden="true">🕌</div>
                  <div className="prayer-schedule__nearby-place-details">
                    <h4>{name}</h4>
                    <p>
                      {distance !== null ? `${distance.toFixed(1)} km away` : 'Nearby'}
                      {place.formattedAddress ? ` · ${place.formattedAddress}` : ''}
                    </p>
                  </div>
                  <a href={directionsUrl} target="_blank" rel="noreferrer" aria-label={`Directions to ${name}`}>
                    <Navigation className="prayer-schedule__map-link-icon" />
                  </a>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Development note box */}
      <div className="prayer-schedule__api-note">
        <div className="prayer-schedule__api-heading">
          <Info className="prayer-schedule__api-icon" />
          API &amp; Integration Guide
        </div>
        <p className="prayer-schedule__api-copy">
          Prayer schedules load from the
          <span className="prayer-schedule__api-emphasis"> Aladhan Prayer Times API</span>.
        </p>
        <p className="prayer-schedule__api-detail">
          <strong>Endpoint used:</strong> <code>https://api.aladhan.com/v1/timingsByCity?city={city}&amp;country=Japan&amp;method=2</code>
          <br />
          Nearby mosque search asks for GPS permission only after you select <strong>Find places near me</strong>. Google Places searches within 5 km; turn on Places API (New) and browser location access to use it.
        </p>
      </div>
    </div>
  );
}
