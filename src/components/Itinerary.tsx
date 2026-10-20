import React, { useEffect, useState } from 'react';
import './Itinerary.css';
import { ArrowRight, ArrowRightLeft, Calendar, Clock, MapPin, Plus, RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import { Activity } from '../types';
import { api, FoursquarePlace } from '../utils/apiService';

interface ItineraryProps {
  itinerary: Activity[];
  dayCount: number;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  onAddDay: () => void;
  onAddActivity: (activity: Activity) => void;
  onDeleteActivity: (activityId: string) => void;
  onOpenBudgetAnalysis: () => void;
  onOpenAlternatives: () => void;
  onOpenAiConsultant: () => void;
  onOpenShareModal: () => void;
}

export default function Itinerary({
  itinerary,
  dayCount,
  selectedDay,
  onSelectDay,
  onAddDay,
  onAddActivity,
  onDeleteActivity,
  onOpenBudgetAnalysis,
  onOpenAlternatives,
  onOpenAiConsultant,
  onOpenShareModal,
}: ItineraryProps) {
  const dayActivities = itinerary.filter((activity) => (activity.dayNumber ?? 1) === selectedDay);
  const [swappedLunch, setSwappedLunch] = useState(false);
  const [showAddOptions, setShowAddOptions] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [placeName, setPlaceName] = useState('');
  const [placeDescription, setPlaceDescription] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [category, setCategory] = useState<Activity['category']>('Sightseeing');
  const [cost, setCost] = useState('');
  const [formError, setFormError] = useState('');
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null);
  const [placeSearch, setPlaceSearch] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [placeResults, setPlaceResults] = useState<FoursquarePlace[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [placeSearchError, setPlaceSearchError] = useState('');

  useEffect(() => {
    const query = placeSearch.trim();
    if (!showManualForm || query.length < 2 || (selectedLocation && placeName === query)) {
      setPlaceResults([]);
      setIsSearchingPlaces(false);
      setPlaceSearchError('');
      return;
    }

    const controller = new AbortController();
    let isCurrentRequest = true;
    const timeoutId = window.setTimeout(() => {
      setIsSearchingPlaces(true);
      setPlaceSearchError('');
      api.fetchPlaces(query, 'Osaka', controller.signal)
        .then((places) => {
          if (isCurrentRequest) setPlaceResults(places);
        })
        .catch((error: unknown) => {
          if (isCurrentRequest && !(error instanceof DOMException && error.name === 'AbortError')) {
            setPlaceSearchError(error instanceof Error ? error.message : 'Unable to search for places.');
            setPlaceResults([]);
          }
        })
        .finally(() => {
          if (isCurrentRequest) setIsSearchingPlaces(false);
        });
    }, 300);

    return () => {
      isCurrentRequest = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [placeName, placeSearch, selectedLocation, showManualForm]);

  useEffect(() => {
    if (!selectedActivity) return undefined;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedActivity(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selectedActivity]);

  const selectPlace = (place: FoursquarePlace) => {
    const categoryNames = place.categories?.map((categoryItem) => categoryItem.name) ?? [];
    const placeType = `${place.name} ${categoryNames.join(' ')}`;
    const selectedCategory: Activity['category'] = /\bmosque\b/i.test(placeType)
      ? 'Prayer'
      : /\b(restaurant|cafe|food|coffee|eatery)\b/i.test(placeType)
        ? 'Dining'
        : 'Sightseeing';
    const locationName = place.location?.formatted_address
      || [place.location?.address, place.location?.locality, place.location?.region, place.location?.country]
        .filter(Boolean)
        .join(', ');

    setPlaceName(place.name);
    setPlaceDescription(`Listed as ${categoryNames[0] ?? 'a place'}${locationName ? ` at ${locationName}` : ''}.`);
    setSelectedLocation(locationName);
    setCategory(selectedCategory);
    setPlaceSearch(place.name);
    setPlaceResults([]);
  };

  const handleManualSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (endTime <= startTime) {
      setFormError('End time must be later than start time.');
      return;
    }
    const costAmount = Number(cost) || 0;
    onAddActivity({
      id: `manual-${Date.now()}`,
      timeRange: `${startTime} - ${endTime}`,
      title: placeName.trim(),
      description: placeDescription.trim() || `Visit ${placeName.trim()}.`,
      category,
      costLabel: costAmount ? `¥${costAmount.toLocaleString()}` : 'Free',
      costAmount,
      locationName: selectedLocation || undefined,
    });
    setPlaceName('');
    setPlaceDescription('');
    setPlaceSearch('');
    setSelectedLocation('');
    setStartTime('');
    setEndTime('');
    setCategory('Sightseeing');
    setCost('');
    setFormError('');
    setShowManualForm(false);
    setShowAddOptions(false);
  };

  return (
    <div className="itinerary">
      {selectedActivity && (
        <div
          className="itinerary__detail-backdrop"
          onClick={() => setSelectedActivity(null)}
          role="presentation"
        >
          <section
            className="itinerary__detail-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="itinerary-detail-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="itinerary__detail-close"
              aria-label="Close place details"
              onClick={() => setSelectedActivity(null)}
            >
              <X className="itinerary__small-icon" />
            </button>
            <span className="itinerary__detail-category">{selectedActivity.category}</span>
            <h2 id="itinerary-detail-title">{selectedActivity.title}</h2>
            <p className="itinerary__detail-description">{selectedActivity.description}</p>
            {selectedActivity.locationName && (
              <p className="itinerary__detail-location"><MapPin className="itinerary__small-icon" />{selectedActivity.locationName}</p>
            )}
            <div className="itinerary__detail-facts">
              <div><span>Planned time</span><strong>{selectedActivity.timeRange}</strong></div>
              <div><span>Estimated cost</span><strong>{selectedActivity.costLabel}</strong></div>
            </div>
            <p className="itinerary__detail-note">Place information and prices may change. Confirm current details with the venue before your visit.</p>
          </section>
        </div>
      )}
      {/* Left/Main Timeline Column */}
      <div className="itinerary__main">
        {/* Budget & Assistant Promos */}
        <section className="itinerary__promos">
          {/* Quick Trip Budget Card */}
          <div
            onClick={onOpenBudgetAnalysis}
            className="itinerary__budget-card"
          >
            <div className="itinerary__card-heading">
              <h2 className="itinerary__eyebrow">Trip Budget</h2>
              <span className="itinerary__city-badge">
                Osaka
              </span>
            </div>
            <div>
              <div className="itinerary__budget-details">
                <div className="itinerary__amount-group">
                  <span className="itinerary__amount">
                    {swappedLunch ? '¥7,200' : '¥8,500'}
                  </span>
                  <span className="itinerary__budget-limit">
                    / ¥15,000
                  </span>
                </div>
                <span className="itinerary__budget-percent">
                  {swappedLunch ? '48%' : '56%'}
                </span>
              </div>
              {/* Progress Bar */}
              <div className="itinerary__progress-track">
                <div
                  className="itinerary__progress-value"
                  style={{ width: swappedLunch ? '48%' : '56%' }}
                ></div>
              </div>
              <p className="itinerary__remaining">
                {swappedLunch ? '¥7,800 remaining today' : '¥6,500 remaining today'}
              </p>
            </div>
          </div>

          {/* AI Guide promo */}
          <div
            onClick={onOpenAiConsultant}
            className="itinerary__assistant-card"
          >
            <div className="itinerary__assistant-decoration"></div>
            <div className="itinerary__assistant-content">
              <div className="itinerary__assistant-heading">
                <h2 className="itinerary__assistant-title">AI Travel Consultant</h2>
                <Sparkles className="itinerary__sparkles" />
              </div>
              <p className="itinerary__assistant-description">
                Need help finding cheap certified spots or adjusting your schedule? Let your smart assistant plan for you.
              </p>
              <button className="itinerary__assistant-button">
                Open Assistant <ArrowRight className="itinerary__arrow-icon" />
              </button>
            </div>
          </div>
        </section>

        {/* Timeline Itinerary Section */}
        <section className="itinerary__timeline">
          <div className="itinerary__timeline-heading">
            <h2 className="itinerary__timeline-title">Your Trip Itinerary</h2>
            <span className="itinerary__date">Day {selectedDay}</span>
          </div>

          <div className="itinerary__day-selector" role="tablist" aria-label="Trip days">
            {Array.from({ length: dayCount }, (_, index) => index + 1).map((day) => (
              <button
                key={day}
                type="button"
                role="tab"
                aria-selected={selectedDay === day}
                className={`itinerary__day-tab ${selectedDay === day ? 'itinerary__day-tab--active' : ''}`}
                onClick={() => onSelectDay(day)}
              >
                <span>Day {day}</span>
                <span className="itinerary__day-count">
                  {itinerary.filter((activity) => (activity.dayNumber ?? 1) === day).length}
                </span>
              </button>
            ))}
            <button type="button" className="itinerary__add-day-button" onClick={onAddDay}>
              <Plus className="itinerary__small-icon" /> Add day
            </button>
          </div>

          <div className="itinerary__activity-list">
            {dayActivities.length === 0 && (
              <div className="itinerary__empty-day">
                <Calendar className="itinerary__empty-day-icon" />
                <p>No activities planned for Day {selectedDay} yet.</p>
                <span>Add a place manually or ask the AI travel guide to plan this day.</span>
              </div>
            )}
            {dayActivities.map((activity, index) => {
              const isMatsuri = activity.title === 'Matsuri Restaurant';
              return (
                <div key={activity.id} className="itinerary__activity-row">
                  {/* Vertical connecting line */}
                  {index < dayActivities.length - 1 && (
                    <div className="itinerary__connector"></div>
                  )}

                  {/* Icon Node */}
                  <div className="itinerary__activity-node-wrap">
                    <div
                      className={`itinerary__activity-node ${
                        activity.category === 'Sightseeing'
                          ? 'itinerary__activity-node--sightseeing'
                          : activity.category === 'Halal Food' || activity.category === 'Dining'
                          ? 'itinerary__activity-node--food'
                          : 'itinerary__activity-node--prayer'
                      }`}
                    >
                      {activity.category === 'Sightseeing'
                        ? '🏯'
                        : activity.category === 'Halal Food'
                          ? '🍜'
                          : activity.category === 'Dining'
                            ? '🍽️'
                            : '🕌'}
                    </div>
                  </div>

                  {/* Card content */}
                  <div
                    className="itinerary__activity-card"
                    role="button"
                    tabIndex={0}
                    aria-label={`View details for ${activity.title}`}
                    onClick={() => setSelectedActivity(activity)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setSelectedActivity(activity);
                      }
                    }}
                  >
                    <div className="itinerary__activity-heading">
                      <div>
                        <span className="itinerary__activity-time">
                          {activity.timeRange}
                        </span>
                        <h3 className="itinerary__activity-title">
                          {isMatsuri && swappedLunch ? 'Halal Bento Corner (Alternative)' : activity.title}
                        </h3>
                      </div>
                      <span className="itinerary__category">
                        {activity.category}
                      </span>
                    </div>

                    <p className="itinerary__description">
                      {isMatsuri && swappedLunch
                        ? 'Substituted with a budget-friendly Halal bento set to save ¥7,300 for Nara day excursions!'
                        : activity.description}
                    </p>

                    <div className="itinerary__activity-footer">
                      <div className="itinerary__cost">
                        <span>💰</span>
                        {isMatsuri && swappedLunch ? '¥1,200 Spent' : activity.costLabel}
                      </div>

                      {isMatsuri && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            if (swappedLunch) {
                                setSwappedLunch(false);
                            } else {
                              onOpenAlternatives();
                            }
                          }}
                          className="itinerary__alternative-button"
                          title="View alternative choices to save money"
                        >
                          {swappedLunch ? (
                            <>
                              <RefreshCw className="itinerary__small-icon" /> Revert Lunch
                            </>
                          ) : (
                            <>
                              <ArrowRightLeft className="itinerary__small-icon" /> Alternatives (-¥7.3k)
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onDeleteActivity(activity.id);
                        }}
                        className="itinerary__delete-button"
                        aria-label={`Delete ${activity.title} from itinerary`}
                        title="Delete activity"
                      >
                        <Trash2 className="itinerary__small-icon" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add Activity Button Card */}
          <button
            type="button"
            onClick={() => {
              setShowAddOptions((visible) => !visible);
              setShowManualForm(false);
            }}
            className="itinerary__add-button"
          >
            <Plus className="itinerary__add-icon" />
            <span className="itinerary__add-label">
              Add Activity to Itinerary
            </span>
          </button>
          {showAddOptions && (
            <div className="itinerary__add-options" role="group" aria-label="Choose how to add an activity">
              <button
                type="button"
                className="itinerary__choice-button"
                aria-expanded={showManualForm}
                aria-controls="itinerary-manual-form"
                onClick={() => {
                  setShowManualForm(true);
                  setShowAddOptions(false);
                  setFormError('');
                }}
              >
                <MapPin className="itinerary__small-icon" /> Add manually
              </button>
              <button
                type="button"
                className="itinerary__choice-button itinerary__choice-button--ai"
                onClick={onOpenAiConsultant}
              >
                <Sparkles className="itinerary__small-icon" /> Ask the AI travel guide
              </button>
            </div>
          )}
          {showManualForm && (
            <form id="itinerary-manual-form" className="itinerary__manual-form" onSubmit={handleManualSubmit}>
              <h3 className="itinerary__manual-title">Add a place manually</h3>
              <button
                type="button"
                className="itinerary__manual-back"
                onClick={() => {
                  setShowManualForm(false);
                  setShowAddOptions(true);
                }}
              >
                Back to add options
              </button>
              <label className="itinerary__field">
                Search destination in Osaka
                <input
                  required
                  value={placeSearch}
                  onChange={(event) => {
                    setPlaceSearch(event.target.value);
                    setPlaceName(event.target.value);
                    setPlaceDescription('');
                    setSelectedLocation('');
                  }}
                  placeholder="Start typing a place name..."
                  autoComplete="off"
                />
              </label>
              {isSearchingPlaces && <p className="itinerary__place-search-status">Searching places...</p>}
              {placeSearchError && <p className="itinerary__place-search-error" role="alert">{placeSearchError}</p>}
              {!isSearchingPlaces && !placeSearchError && !selectedLocation && placeSearch.trim().length >= 2 && placeResults.length === 0 && placeName === placeSearch && (
                <p className="itinerary__place-search-status">No matching places found. You can still use the name you entered.</p>
              )}
              {placeResults.length > 0 && (
                <div className="itinerary__place-results" role="listbox" aria-label="Place search results">
                  {placeResults.map((place) => {
                    const address = place.location?.formatted_address
                      || [place.location?.address, place.location?.locality, place.location?.region]
                        .filter(Boolean)
                        .join(', ');
                    return (
                      <button
                        key={place.fsq_place_id}
                        type="button"
                        className="itinerary__place-result"
                        role="option"
                        aria-selected={placeName === place.name}
                        onClick={() => selectPlace(place)}
                      >
                        <strong>{place.name}</strong>
                        <span>{[place.categories?.[0]?.name, address].filter(Boolean).join(' · ')}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <label className="itinerary__field">
                Notes
                <textarea
                  value={placeDescription}
                  onChange={(event) => setPlaceDescription(event.target.value)}
                  placeholder="Add a note (optional)"
                  rows={2}
                />
              </label>
              <div className="itinerary__field-row">
                <label className="itinerary__field">
                  <span><Clock className="itinerary__small-icon" /> Start time</span>
                  <input required type="time" value={startTime} onChange={(event) => { setStartTime(event.target.value); setFormError(''); }} />
                </label>
                <label className="itinerary__field">
                  <span><Clock className="itinerary__small-icon" /> End time</span>
                  <input required type="time" value={endTime} min={startTime || undefined} onChange={(event) => { setEndTime(event.target.value); setFormError(''); }} />
                </label>
              </div>
              {formError && <p className="itinerary__form-error" role="alert">{formError}</p>}
              <div className="itinerary__field-row">
                <label className="itinerary__field">
                  Category
                  <select value={category} onChange={(event) => setCategory(event.target.value as Activity['category'])}>
                    <option value="Sightseeing">Sightseeing</option>
                    <option value="Halal Food">Halal Food</option>
                    <option value="Dining">Dining</option>
                    <option value="Prayer">Prayer</option>
                    <option value="Transit">Transit</option>
                  </select>
                </label>
                <label className="itinerary__field">
                  Estimated cost (¥)
                  <input type="number" min="0" step="1" value={cost} onChange={(event) => setCost(event.target.value)} placeholder="0" />
                </label>
              </div>
              <div className="itinerary__form-actions">
                <button type="button" className="itinerary__cancel-button" onClick={() => setShowManualForm(false)}>Cancel</button>
                <button type="submit" className="itinerary__save-button">Add to itinerary</button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Right Column (Desktop suggestions & Static Map view) */}
      <div className="itinerary__sidebar">
        <div className="itinerary__map-card">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuBN18w7oZ3dPH2Qsbm2wKZ5Z2wj3xzNb326lpHdUPERLkKODQV70u2zyKHty_7964znR2a2DapPkQfdIkv6h0VAmwJQOW8a4K_cqszzt4tNRFDCkAJVVm4Z_i3uyBuaTBAaAyvR3bFsFQ4OdFWdWmDDKUlwkF34S4Ewj7G4C8W3qSnPo3fuIOifmN4vJQrzZ482KxyQUPhv5Boc9gSxJfMcxoPQrOuMGndkL5M0jNS3yasV2glzRwdE1o37CgPNRntHDUArYHW3fCQh"
            alt="Osaka Map suggestions"
            className="itinerary__map-image"
          />
          <div className="itinerary__map-label">
            <MapPin className="itinerary__map-pin" />
            <span className="itinerary__map-caption">
              Osaka Active Grid
            </span>
          </div>
        </div>

        {/* Smart Recommendations */}
        <div className="itinerary__suggestions">
          <h3 className="itinerary__suggestions-heading">
            <Sparkles className="itinerary__suggestions-icon" /> Smart Suggestions
          </h3>
          <ul className="itinerary__suggestion-list">
            <li className="itinerary__suggestion">
              <div className="itinerary__suggestion-icon">
                🚄
              </div>
              <div>
                <h4 className="itinerary__suggestion-title">
                  Purchase ICOCA Transit Card
                </h4>
                <p className="itinerary__suggestion-copy">
                  Highly recommended for smooth transit between Namba Mosque and Osaka Castle. Saves up to 10 minutes.
                </p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
