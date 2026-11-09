import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, MapPin, Plus, Sparkles, Wallet, X } from 'lucide-react';
import { Activity } from '../types';
import { requestAiSuggestions } from '../utils/aiService';
import { addDaysToDate, formatTripDate, getTodayDateString } from '../utils/itineraryDate';
import { logError } from '../utils/errorHandler';
import { splitTripDestinations } from '../utils/tripDestinations';
import './TripSetup.css';

interface TripSetupProps {
  initialDestination: string;
  initialStartDate: string;
  initialEndDate: string;
  onSaveTrip: (destination: string, startDate: string, endDate: string) => string | null;
  onFinish: (activities?: Activity[]) => string | null;
}

const JAPAN_DESTINATIONS = [
  'Tokyo',
  'Kyoto',
  'Osaka',
  'Nara',
  'Hokkaido',
  'Okinawa',
  'Hiroshima',
  'Fukuoka',
];

const INTERESTS = [
  'Sightseeing',
  'Shopping',
  'Halal-friendly food',
  'Famous spots',
  'Nature',
  'Culture',
  'Late start',
  'Easy pace',
];

function getTripDayCount(startDate: string, endDate: string): number {
  const [startYear, startMonth, startDay] = startDate.split('-').map(Number);
  const [endYear, endMonth, endDay] = endDate.split('-').map(Number);
  const start = Date.UTC(startYear, startMonth - 1, startDay);
  const end = Date.UTC(endYear, endMonth - 1, endDay);
  return Math.max(1, Math.floor((end - start) / 86_400_000) + 1);
}

export default function TripSetup({
  initialDestination,
  initialStartDate,
  initialEndDate,
  onSaveTrip,
  onFinish,
}: TripSetupProps) {
  const [screen, setScreen] = useState<'destination' | 'choice' | 'ai'>('destination');
  const [selectedDestinations, setSelectedDestinations] = useState(() => splitTripDestinations(initialDestination));
  const [destinationInput, setDestinationInput] = useState('');
  const [startDate, setStartDate] = useState(initialStartDate || getTodayDateString());
  const [endDate, setEndDate] = useState(initialEndDate || addDaysToDate(getTodayDateString(), 2));
  const [mapSearchDestination, setMapSearchDestination] = useState(initialDestination);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [customInterests, setCustomInterests] = useState<string[]>([]);
  const [customInterestInput, setCustomInterestInput] = useState('');
  const [dailyBudget, setDailyBudget] = useState('10000');
  const [availableFrom, setAvailableFrom] = useState('09:00');
  const [availableUntil, setAvailableUntil] = useState('18:00');
  const [suggestions, setSuggestions] = useState<Activity[]>([]);
  const [isUsingFallbackPlan, setIsUsingFallbackPlan] = useState(false);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => setMapSearchDestination(selectedDestinations.join(' to ')), 350);
    return () => window.clearTimeout(timeout);
  }, [selectedDestinations]);

  const mapDestination = mapSearchDestination || 'Japan';
  const mapUrl = `https://maps.google.com/maps?q=${encodeURIComponent(`${mapDestination}, Japan`)}&z=6&output=embed`;
  const mapsSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${mapDestination}, Japan`)}`;
  const tripDayCount = getTripDayCount(startDate, endDate);
  const currentStep = screen === 'destination' ? 1 : screen === 'choice' ? 2 : 3;

  const handleSaveTrip = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;

    const destinations = selectedDestinations.map((item) => item.trim()).filter(Boolean);
    if (destinations.length === 0) {
      setError('Pick at least one place in Japan first.');
      return;
    }
    if (endDate < startDate) {
      setError('Your end date needs to be on or after your start date.');
      return;
    }

    setError('');
    setIsSaving(true);
    const saveError = onSaveTrip(destinations.join(' · '), startDate, endDate);
    if (saveError) {
      setError(saveError);
      setIsSaving(false);
      return;
    }

    setIsSaving(false);
    setScreen('choice');
  };

  const toggleDestination = (place: string) => {
    setSelectedDestinations((current) => current.includes(place)
      ? current.filter((item) => item !== place)
      : [...current, place]);
    setSuggestions([]);
  };

  const addCustomDestination = () => {
    const place = destinationInput.trim();
    if (!place || selectedDestinations.some((item) => item.toLowerCase() === place.toLowerCase())) return;
    setSelectedDestinations((current) => [...current, place]);
    setDestinationInput('');
    setSuggestions([]);
  };

  const finishPlan = (activities?: Activity[]) => {
    setError('');
    setIsSaving(true);
    const finishError = onFinish(activities);
    if (finishError) {
      setError(finishError);
      setIsSaving(false);
    }
  };

  const toggleInterest = (interest: string) => {
    setSuggestions([]);
    setSelectedInterests((current) => current.includes(interest)
      ? current.filter((item) => item !== interest)
      : [...current, interest]);
  };

  const addCustomInterest = () => {
    const interest = customInterestInput.trim();
    if (!interest || customInterests.includes(interest) || customInterests.length >= 8) return;
    setCustomInterests((current) => [...current, interest]);
    setCustomInterestInput('');
    setSuggestions([]);
  };

  const generatePlan = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isGenerating) return;
    const startMinutes = Number(availableFrom.slice(0, 2)) * 60 + Number(availableFrom.slice(3));
    const endMinutes = Number(availableUntil.slice(0, 2)) * 60 + Number(availableUntil.slice(3));
    if (endMinutes <= startMinutes) {
      setError('Your end time needs to be later than your start time.');
      return;
    }

    const interests = [...selectedInterests, ...customInterests];
    const focus = interests.length > 0
      ? interests.join(', ')
      : 'famous sightseeing spots and halal-friendly food';
    const message = [
      `Make me a first-draft ${tripDayCount}-day itinerary for ${selectedDestinations.join(', ')}, Japan, from ${formatTripDate(startDate)} to ${formatTripDate(endDate)}.`,
      `My interests: ${focus}.`,
      `Keep the total suggested activities within about ¥${Number(dailyBudget).toLocaleString()} per day, when possible.`,
      'Give me 3 to 5 concrete suggestions with time slots. Spread them across the trip days, suggest well-known places, and do not claim a restaurant is halal-certified.',
    ].join(' ');

    setError('');
    setIsGenerating(true);
    setSuggestions([]);
    setIsUsingFallbackPlan(false);
    try {
      const result = await requestAiSuggestions({
        message,
        history: [],
        context: {
          budget: Number(dailyBudget),
          availableFrom,
          availableUntil,
          location: `${selectedDestinations.join(', ')}, Japan`,
          planningMode: 'itinerary',
          tripDays: tripDayCount,
        },
      });

      if (result.suggestions.length === 0) {
        setError('The AI came back without any place ideas this time. Try again, or switch up your tags.');
        return;
      }

      setIsUsingFallbackPlan(result.isFallback === true);
      setSuggestions(result.suggestions.map((activity, index) => ({
        ...activity,
        dayNumber: activity.dayNumber ?? Math.min(
          Math.floor(index * tripDayCount / result.suggestions.length) + 1,
          tripDayCount,
        ),
      })));
    } catch (requestError) {
      setIsUsingFallbackPlan(false);
      logError('Failed to generate onboarding itinerary', requestError, 'TripSetup.generatePlan');
      setError(requestError instanceof DOMException && requestError.name === 'TimeoutError'
        ? 'That’s taking a little longer than usual. Give it another go in a moment.'
        : requestError instanceof Error
          ? requestError.message
          : 'Couldn’t make your plan just now. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <main className="trip-setup">
      <section className="trip-setup__card" aria-labelledby="trip-setup-title">
        <header className="trip-setup__header">
          <div className="trip-setup__brand">
            <span className="trip-setup__brand-mark"><MapPin aria-hidden="true" /></span>
            <span>HalalPath</span>
          </div>
          <div className="trip-setup__progress" aria-label={`Step ${currentStep} of 3`}>
            {[1, 2, 3].map((step) => (
              <span className="trip-setup__progress-item" key={step}>
                <span className={`trip-setup__progress-step ${step <= currentStep ? 'trip-setup__progress-step--active' : ''}`}>
                  {step < currentStep ? <Check aria-hidden="true" /> : step}
                </span>
                {step < 3 && <span className={`trip-setup__progress-line ${step < currentStep ? 'trip-setup__progress-line--active' : ''}`} />}
              </span>
            ))}
          </div>
          <p className="trip-setup__step-label">Trip setup · Step {currentStep} of 3</p>
        </header>

        {screen === 'destination' && (
          <>
            <div className="trip-setup__intro">
              <p className="trip-setup__eyebrow">Let’s plan your Japan trip</p>
              <h1 id="trip-setup-title">Where to?</h1>
              <p>Pick one or more places and dates. We’ll help you plan the route.</p>
            </div>

            <form className="trip-setup__form" onSubmit={handleSaveTrip}>
              <div className="trip-setup__field">
                <span>Choose places in Japan</span>
                <div className="trip-setup__destinations" aria-label="Popular destinations">
                  {JAPAN_DESTINATIONS.map((place) => (
                    <button
                      aria-pressed={selectedDestinations.includes(place)}
                      className={`trip-setup__destination-chip ${selectedDestinations.includes(place) ? 'trip-setup__destination-chip--selected' : ''}`}
                      key={place}
                      onClick={() => toggleDestination(place)}
                      type="button"
                    >
                      {selectedDestinations.includes(place) && <Check aria-hidden="true" />}
                      {place}
                    </button>
                  ))}
                </div>
                <div className="trip-setup__custom-interest">
                  <input
                    aria-label="Add another destination in Japan"
                    value={destinationInput}
                    onChange={(event) => setDestinationInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        addCustomDestination();
                      }
                    }}
                    placeholder="Add another city or area"
                    maxLength={80}
                  />
                  <button
                    aria-label="Add destination"
                    className="trip-setup__add-tag"
                    disabled={!destinationInput.trim()}
                    onClick={addCustomDestination}
                    type="button"
                  >
                    <Plus aria-hidden="true" /> Add
                  </button>
                </div>
                {selectedDestinations.length > 0 && (
                  <div className="trip-setup__destinations" aria-label="Selected trip destinations">
                    {selectedDestinations.map((place) => (
                      <button
                        aria-label={`Remove ${place}`}
                        className="trip-setup__destination-chip trip-setup__destination-chip--selected"
                        key={place}
                        onClick={() => toggleDestination(place)}
                        type="button"
                      >
                        <X aria-hidden="true" /> {place}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="trip-setup__map-wrap">
                <iframe
                  className="trip-setup__map"
                  src={mapUrl}
                  title={`Google Maps preview of ${mapDestination}, Japan`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
                <a className="trip-setup__map-link" href={mapsSearchUrl} target="_blank" rel="noreferrer">
                  <MapPin aria-hidden="true" />
                  Open in Google Maps
                </a>
              </div>

              <fieldset className="trip-setup__dates">
                <legend><CalendarDays aria-hidden="true" /> How long?</legend>
                <div className="trip-setup__date-fields">
                  <label className="trip-setup__field" htmlFor="trip-start-date">
                    Start date
                    <input
                      id="trip-start-date"
                      type="date"
                      value={startDate}
                      onChange={(event) => {
                        const nextStartDate = event.target.value;
                        setStartDate(nextStartDate);
                        if (endDate < nextStartDate) setEndDate(nextStartDate);
                      }}
                      required
                    />
                  </label>
                  <label className="trip-setup__field" htmlFor="trip-end-date">
                    End date
                    <input
                      id="trip-end-date"
                      type="date"
                      min={startDate}
                      value={endDate}
                      onChange={(event) => setEndDate(event.target.value)}
                      required
                    />
                  </label>
                </div>
                {startDate && endDate >= startDate && (
                  <p className="trip-setup__date-summary">
                    {formatTripDate(startDate)} – {formatTripDate(endDate)} · {tripDayCount} {tripDayCount === 1 ? 'day' : 'days'}
                  </p>
                )}
              </fieldset>

              {error && <p className="trip-setup__error" role="alert">{error}</p>}

              <button className="trip-setup__submit" type="submit" disabled={isSaving}>
                {isSaving ? 'One sec…' : 'Next'}
                {!isSaving && <ArrowRight aria-hidden="true" />}
              </button>
            </form>
          </>
        )}

        {screen === 'choice' && (
          <div className="trip-setup__choice-screen">
            <button type="button" className="trip-setup__back" onClick={() => { setError(''); setScreen('destination'); }}>
              <ArrowLeft aria-hidden="true" /> Back to trip details
            </button>
            <div className="trip-setup__intro">
              <p className="trip-setup__eyebrow">Nice, {selectedDestinations.join(' · ')} sounds fun</p>
              <h1 id="trip-setup-title">How do you wanna plan?</h1>
              <p>{formatTripDate(startDate)} – {formatTripDate(endDate)} · {tripDayCount} {tripDayCount === 1 ? 'day' : 'days'} to explore.</p>
            </div>
            <div className="trip-setup__plan-choices">
              <button className="trip-setup__plan-choice" type="button" onClick={() => finishPlan()}>
                <span className="trip-setup__plan-choice-icon"><MapPin aria-hidden="true" /></span>
                <span className="trip-setup__plan-choice-copy">
                  <strong>I’ll plan it myself</strong>
                  <span>Add famous places, times, and costs as you go. You can tweak your budget anytime.</span>
                </span>
                <ArrowRight aria-hidden="true" />
              </button>
              <button className="trip-setup__plan-choice trip-setup__plan-choice--ai" type="button" onClick={() => { setError(''); setScreen('ai'); }}>
                <span className="trip-setup__plan-choice-icon"><Sparkles aria-hidden="true" /></span>
                <span className="trip-setup__plan-choice-copy">
                  <strong>Make me an AI plan</strong>
                  <span>Pick a few things you’re into and we’ll sketch out a trip for you.</span>
                </span>
                <ArrowRight aria-hidden="true" />
              </button>
            </div>
            {error && <p className="trip-setup__error" role="alert">{error}</p>}
            <p className="trip-setup__footnote">You can change everything later. No pressure.</p>
          </div>
        )}

        {screen === 'ai' && (
          <div className="trip-setup__ai-screen">
            <button type="button" className="trip-setup__back" onClick={() => { setError(''); setSuggestions([]); setScreen('choice'); }}>
              <ArrowLeft aria-hidden="true" /> Back to choices
            </button>
            <div className="trip-setup__intro">
              <p className="trip-setup__eyebrow">Make it your kind of trip</p>
              <h1 id="trip-setup-title">What are you into?</h1>
              <p>Pick whatever sounds good. We’ll put together a first draft across {selectedDestinations.join(', ')}.</p>
            </div>

            <form className="trip-setup__ai-form" onSubmit={generatePlan}>
              <fieldset className="trip-setup__interests">
                <legend>Pick a few vibes</legend>
                <div className="trip-setup__interest-chips">
                  {INTERESTS.map((interest) => (
                    <button
                      aria-pressed={selectedInterests.includes(interest)}
                      className={`trip-setup__interest-chip ${selectedInterests.includes(interest) ? 'trip-setup__interest-chip--selected' : ''}`}
                      key={interest}
                      onClick={() => toggleInterest(interest)}
                      type="button"
                    >
                      {selectedInterests.includes(interest) && <Check aria-hidden="true" />}
                      {interest}
                    </button>
                  ))}
                  {customInterests.map((interest) => (
                    <button
                      aria-label={`Remove ${interest}`}
                      className="trip-setup__interest-chip trip-setup__interest-chip--selected"
                      key={interest}
                      onClick={() => {
                        setCustomInterests((current) => current.filter((item) => item !== interest));
                        setSuggestions([]);
                      }}
                      type="button"
                    >
                      <X aria-hidden="true" /> {interest}
                    </button>
                  ))}
                </div>
                <div className="trip-setup__custom-interest">
                  <input
                    aria-label="Add your own interest"
                    maxLength={60}
                    value={customInterestInput}
                    onChange={(event) => setCustomInterestInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        addCustomInterest();
                      }
                    }}
                    placeholder="Got your own idea? Add a tag"
                  />
                  <button
                    aria-label="Add custom tag"
                    className="trip-setup__add-tag"
                    disabled={!customInterestInput.trim() || customInterests.length >= 8}
                    onClick={addCustomInterest}
                    type="button"
                  >
                    <Plus aria-hidden="true" /> Add
                  </button>
                </div>
              </fieldset>

              <div className="trip-setup__planner-fields">
                <label className="trip-setup__field" htmlFor="trip-daily-budget">
                  <span><Wallet aria-hidden="true" /> About how much per day? (¥)</span>
                  <input
                    id="trip-daily-budget"
                    type="number"
                    min="0"
                    max="1000000000"
                    value={dailyBudget}
                    onChange={(event) => setDailyBudget(event.target.value)}
                    required
                  />
                </label>
                <div className="trip-setup__planner-times">
                  <label className="trip-setup__field" htmlFor="trip-start-time">
                    <span><Clock3 aria-hidden="true" /> Start around</span>
                    <input
                      id="trip-start-time"
                      type="time"
                      value={availableFrom}
                      onChange={(event) => setAvailableFrom(event.target.value)}
                      required
                    />
                  </label>
                  <label className="trip-setup__field" htmlFor="trip-end-time">
                    <span><Clock3 aria-hidden="true" /> Wrap up around</span>
                    <input
                      id="trip-end-time"
                      type="time"
                      min={availableFrom}
                      value={availableUntil}
                      onChange={(event) => setAvailableUntil(event.target.value)}
                      required
                    />
                  </label>
                </div>
              </div>

              {error && <p className="trip-setup__error" role="alert">{error}</p>}

              <button className="trip-setup__submit" type="submit" disabled={isGenerating || isSaving}>
                <Sparkles aria-hidden="true" />
                {isGenerating ? 'Putting your ideas together…' : suggestions.length > 0 ? 'Try another plan' : 'Build my plan'}
              </button>
            </form>

            {suggestions.length > 0 && (
              <section className="trip-setup__suggestions" aria-label="AI itinerary preview">
                <div className="trip-setup__suggestions-heading">
                  <div>
                    <p className="trip-setup__eyebrow">
                      {isUsingFallbackPlan ? 'Local sample plan · Gemini unavailable' : 'Your first draft'}
                    </p>
                    <h2>Here’s a little trip inspo</h2>
                  </div>
                  <span>{suggestions.length} ideas</span>
                </div>
                <div className="trip-setup__suggestion-list">
                  {suggestions.map((activity) => (
                    <article className="trip-setup__suggestion" key={activity.id}>
                      <div>
                        <span className="trip-setup__suggestion-meta">
                          Day {activity.dayNumber ?? 1} · {activity.timeRange}
                        </span>
                        <h3>{activity.title}</h3>
                        <p>{activity.description}</p>
                        <span className="trip-setup__suggestion-location">{activity.locationName}</span>
                      </div>
                      <span className="trip-setup__suggestion-cost">
                        {activity.costAmount > 0 ? `¥${activity.costAmount.toLocaleString()}` : activity.costLabel}
                      </span>
                    </article>
                  ))}
                </div>
                <button
                  className="trip-setup__submit"
                  type="button"
                  disabled={isSaving}
                  onClick={() => finishPlan(suggestions)}
                >
                  {isSaving ? 'Saving your plan…' : 'Looks good, add it to my itinerary'}
                  {!isSaving && <ArrowRight aria-hidden="true" />}
                </button>
                <p className="trip-setup__footnote">
                  {isUsingFallbackPlan
                    ? 'This sample plan isn’t live-checked. Double-check hours, prices, and halal status; you can edit everything anytime.'
                    : 'Just a draft — you can edit places, times, and costs anytime.'}
                </p>
              </section>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
