import React, { useEffect, useState } from 'react';
import './Explore.css';
import { Search, SlidersHorizontal, MapPin, Navigation, ArrowLeft, Info, Heart, Calendar, Clock, DollarSign, Check } from 'lucide-react';
import { Place } from '../types';
import { api, FoursquarePlace } from '../utils/apiService';

interface ExploreProps {
  onAddPlaceToItinerary: (place: Place) => void;
}

const categoryQueries = {
  All: '',
  Landmark: 'landmarks',
  Restaurant: 'restaurants',
  Mosque: 'mosques',
  Entertainment: 'entertainment',
} as const;

function mapFoursquarePlace(place: FoursquarePlace): Place {
  const categoryNames = place.categories?.map((category) => category.name) ?? [];
  const categoryText = categoryNames.join(' ');
  const placeType = `${place.name} ${categoryText}`;
  const category: Place['category'] = /\bmosque\b/i.test(placeType)
    ? 'Mosque'
    : /\b(restaurant|cafe|food|coffee|eatery)\b/i.test(placeType)
      ? 'Restaurant'
      : /\b(landmark|museum|castle|temple|park)\b/i.test(placeType)
        ? 'Landmark'
        : 'Entertainment';
  const locationName = place.location?.formatted_address
    || [place.location?.address, place.location?.locality, place.location?.region, place.location?.country]
      .filter(Boolean)
      .join(', ')
    || 'Japan';
  const description = `${place.name} is listed as ${categoryNames[0] ?? 'a place'} in Foursquare.`;
  const halalText = `${place.name} ${categoryText}`;
  const halalStatus: NonNullable<Place['halalStatus']> = /\b(not halal|non-halal|non halal)\b/i.test(halalText)
    ? 'not-halal'
    : /\bhalal\b/i.test(halalText)
      ? 'mentioned'
      : 'not-listed';
  return {
    id: place.fsq_place_id,
    name: place.name,
    category,
    tags: categoryNames,
    locationName,
    city: place.location?.locality ?? place.location?.region ?? place.location?.country ?? 'Japan',
    imageUrl: '',
    description,
    detailedDescription: description,
    estimatedCost: {
      adult: 'Not listed',
      student: 'Not listed',
      child: 'Not listed',
    },
    openingHours: 'Not requested in this search',
    lastEntry: 'Not listed',
    halalStatus,
    source: 'foursquare',
  };
}

function halalStatusLabel(status: Place['halalStatus']): string {
  if (status === 'mentioned') return 'Halal mentioned — confirm with venue';
  if (status === 'not-halal') return 'Not Muslim-friendly — listed as non-halal';
  return 'Muslim-friendly status unknown';
}

function halalStatusRank(status: Place['halalStatus']): number {
  if (status === 'mentioned') return 0;
  if (status === 'not-listed') return 1;
  return 2;
}

export default function Explore({ onAddPlaceToItinerary }: ExploreProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLocation, setSearchLocation] = useState('Japan');
  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Landmark' | 'Restaurant' | 'Mosque' | 'Entertainment'>('All');
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [showAddSuccess, setShowAddSuccess] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [apiPlaces, setApiPlaces] = useState<Place[]>([]);
  const [isLoadingPlaces, setIsLoadingPlaces] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let isCurrentRequest = true;
    setIsLoadingPlaces(true);
    setPlacesError(null);

    const timeoutId = window.setTimeout(() => {
      const query = searchQuery.trim() || categoryQueries[selectedCategory];
      const queries = selectedCategory === 'Restaurant' && !/\bhalal\b/i.test(query)
        ? [query, `${query} halal`]
        : [query];
      Promise.allSettled(
        [...new Set(queries)].map((placeQuery) => api.fetchPlaces(placeQuery, searchLocation.trim() || 'Japan', controller.signal)),
      )
        .then((results) => {
          const successfulResults = results.filter(
            (result): result is PromiseFulfilledResult<FoursquarePlace[]> => result.status === 'fulfilled',
          );
          if (successfulResults.length === 0) {
            const failedResult = results.find(
              (result): result is PromiseRejectedResult => result.status === 'rejected',
            );
            throw failedResult?.reason ?? new Error('Unable to load restaurant listings.');
          }
          const uniquePlaces = new Map<string, FoursquarePlace>();
          successfulResults.forEach(({ value }) => {
            value.forEach((place) => uniquePlaces.set(place.fsq_place_id, place));
          });
          const places = [...uniquePlaces.values()].map(mapFoursquarePlace);
          if (selectedCategory === 'Restaurant') {
            places.sort((first, second) => halalStatusRank(first.halalStatus) - halalStatusRank(second.halalStatus));
          }
          if (isCurrentRequest) {
            setApiPlaces(places);
          }
        })
        .catch((error: unknown) => {
          if (isCurrentRequest && !(error instanceof DOMException && error.name === 'AbortError')) {
            setPlacesError(error instanceof Error ? error.message : 'Unable to load places from Foursquare.');
            setApiPlaces([]);
          }
        })
        .finally(() => {
          if (isCurrentRequest) setIsLoadingPlaces(false);
        });
    }, 300);

    return () => {
      isCurrentRequest = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [searchLocation, searchQuery, selectedCategory]);

  const filteredPlaces = apiPlaces.filter((place) => {
    const matchesCategory =
      selectedCategory === 'All' || place.category === selectedCategory;
    return matchesCategory;
  });

  const handleAddAction = (place: Place) => {
    onAddPlaceToItinerary(place);
    setShowAddSuccess(true);
    setTimeout(() => {
      setShowAddSuccess(false);
      setSelectedPlace(null);
    }, 1500);
  };

  return (
    <div className="explore">
      {/* Detail Overlay View (Screen 10) */}
      {selectedPlace ? (
        <div className="explore__detail-overlay">
          {/* Header */}
          <header className="explore__detail-header">
            <div className="explore__detail-header-inner">
              <button
                onClick={() => setSelectedPlace(null)}
                className="explore__icon-button explore__icon-button--left"
              >
                <ArrowLeft className="explore__icon" />
              </button>
              <h1 className="explore__detail-brand">
                HalalPath
              </h1>
              <button className="explore__icon-button explore__icon-button--right">
                <Heart className="explore__icon" />
              </button>
            </div>
          </header>

          <main className="explore__detail-content">
            {/* Hero Image Section */}
            <div className="explore__hero">
              {selectedPlace.imageUrl ? (
                <img
                  src={selectedPlace.imageUrl}
                  alt={selectedPlace.name}
                  className="explore__hero-image"
                />
              ) : (
                <div className="explore__hero-placeholder" aria-hidden="true" />
              )}
              <div className="explore__hero-shade"></div>
              
              <div className="explore__hero-caption">
                <div className="explore__badges">
                    {selectedPlace.category === 'Restaurant' && (
                      <span className={`explore__halal-badge explore__halal-badge--${selectedPlace.halalStatus ?? 'not-listed'}`}>
                        <Info className="explore__badge-icon" /> {halalStatusLabel(selectedPlace.halalStatus)}
                      </span>
                    )}
                    {selectedPlace.tags.some((tag) => /prayer/i.test(tag)) && (
                      <span className="explore__prayer-badge">
                        <MapPin className="explore__badge-icon" /> Prayer Space Nearby
                      </span>
                    )}
                </div>
                <h2 className="explore__place-name">
                  {selectedPlace.name}
                </h2>
                <div className="explore__place-location">
                  <MapPin className="explore__location-pin" />
                  {selectedPlace.locationName}
                </div>
              </div>
            </div>

            {/* About Block */}
            <section className="explore__about">
              <h3 className="explore__about-title">
                About this place
              </h3>
              <p className="explore__about-copy">
                {selectedPlace.detailedDescription}
              </p>
              {selectedPlace.category === 'Restaurant' && selectedPlace.source === 'foursquare' && (
                <p className="explore__halal-note">
                  {selectedPlace.halalStatus === 'mentioned'
                    ? 'Halal is mentioned in the listing, but Foursquare does not verify certification. Please confirm ingredients and certification directly with the restaurant.'
                    : selectedPlace.halalStatus === 'not-halal'
                      ? 'The listing indicates this restaurant is not halal. Confirm directly with the venue if you need more information.'
                      : 'The listing does not provide enough information to determine whether this restaurant is Muslim-friendly. Please ask about halal certification, ingredients, and food preparation directly.'}
                </p>
              )}
            </section>

            {/* Cost & Hours Row */}
            <div className="explore__detail-grid">
              {/* Cost card */}
              <section className="explore__detail-card">
                <div className="explore__detail-card-title">
                  <DollarSign className="explore__detail-card-icon" />
                  {selectedPlace.source === 'foursquare' ? 'Price Estimate' : 'Estimated Cost'}
                </div>
                <div className="explore__cost-list">
                  {selectedPlace.source === 'foursquare' ? (
                    <>
                      <div className="explore__cost-row explore__cost-row--last">
                        <span>Price level</span>
                        <span className="explore__cost-label">
                          {selectedPlace.priceLevel
                            ? `${'$'.repeat(selectedPlace.priceLevel)} (${selectedPlace.priceLevel}/4)`
                            : 'Not requested'}
                        </span>
                      </div>
                      <p>Price and opening hours are not requested in the free-tier search.</p>
                    </>
                  ) : (
                    <>
                      <div className="explore__cost-row">
                        <span>Adult Entry</span>
                        <span className="explore__cost-label">{selectedPlace.estimatedCost.adult}</span>
                      </div>
                      <div className="explore__cost-row">
                        <span>Student</span>
                        <span className="explore__cost-label">{selectedPlace.estimatedCost.student}</span>
                      </div>
                      <div className="explore__cost-row explore__cost-row--last">
                        <span>Children</span>
                        <span className="explore__child-cost">{selectedPlace.estimatedCost.child}</span>
                      </div>
                    </>
                  )}
                </div>
              </section>

              {/* Hours card */}
              <section className="explore__detail-card">
                <div className="explore__detail-card-title">
                  <Clock className="explore__detail-card-icon" />
                  Opening Hours
                </div>
                <div className="explore__hours">
                  <div className="explore__hours-row">
                    <span>Daily Schedule</span>
                    <span>{selectedPlace.openingHours}</span>
                  </div>
                  {selectedPlace.source === 'foursquare' ? (
                    <p className="explore__last-entry">Opening hours are not requested in the free-tier search.</p>
                  ) : (
                    <p className="explore__last-entry">Last entry at {selectedPlace.lastEntry}</p>
                  )}
                </div>
              </section>
            </div>

            {/* Location map link */}
            <section className="explore__map-section">
              <div className="explore__section-heading">
                <h3 className="explore__map-title">Location Map</h3>
                <a
                  className="explore__directions"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selectedPlace.name}, ${selectedPlace.locationName}`)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Navigation className="explore__directions-icon" /> Get Directions
                </a>
              </div>
              <div className="explore__map">
                <a
                  className="explore__map-link"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selectedPlace.name}, ${selectedPlace.locationName}`)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MapPin className="explore__map-pin-icon" />
                  <span>{selectedPlace.locationName}</span>
                  <strong>Open in Google Maps</strong>
                </a>
              </div>
            </section>
          </main>

          {/* Fixed Floating Bottom Add To Itinerary Action Button */}
          <div className="explore__add-action">
            <button
              onClick={() => handleAddAction(selectedPlace)}
              disabled={showAddSuccess}
              className={`explore__add-button ${showAddSuccess ? 'explore__add-button--success' : ''}`}
            >
              {showAddSuccess ? (
                <>
                  <Check className="explore__added-icon" /> Added to Your Plan!
                </>
              ) : (
                <>
                  <Calendar className="explore__calendar-icon" /> Add to Consolidated Itinerary
                </>
              )}
            </button>
          </div>
        </div>
      ) : null}

      {/* Main Explore Screen Layout */}
      <section className="explore__main-section">
        <h2 className="explore__heading">
          Where to next?
        </h2>
        <label className="explore__location-field">
          <MapPin className="explore__location-icon" />
          <span>Explore location</span>
          <input
            aria-label="Explore location"
            type="text"
            value={searchLocation}
            onChange={(event) => setSearchLocation(event.target.value)}
            placeholder="Japan, Tokyo, Kyoto..."
          />
        </label>
        <div className="explore__search">
          <Search className="explore__search-icon" />
          <input
            type="text"
            placeholder={`Search ${searchLocation.trim() || 'Japan'}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="explore__search-input"
          />
          <button
            onClick={() => setIsFilterOpen(!isFilterOpen)}
            className={`explore__filter-button ${isFilterOpen ? 'explore__filter-button--open' : ''}`}
            title="Filter settings"
          >
            <SlidersHorizontal className="explore__filter-icon" />
          </button>
        </div>

        {/* Expandable filters banner */}
        {isFilterOpen && (
          <div className="explore__filter-panel">
            <span className="explore__filter-title">
              Popular Tags
            </span>
            <div className="explore__tags">
              {['Halal certified', 'Prayer Space Nearby', 'Street Food', 'Kids Friendly'].map((tag) => (
                <button
                  key={tag}
                  onClick={() => setSearchQuery(tag)}
                  className="explore__tag-button"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Category Selection Filter chips */}
      <section>
        <div className="explore__categories">
          {(['All', 'Landmark', 'Restaurant', 'Mosque', 'Entertainment'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`explore__category ${selectedCategory === cat ? 'explore__category--selected' : ''}`}
            >
              {cat === 'All' ? 'All Areas' : cat + 's'}
            </button>
          ))}
        </div>
      </section>

      {/* Trending Bento Grid section */}
      <section className="explore__trending">
        <div className="explore__trending-heading">
          <h3 className="explore__trending-title">Places in {searchLocation.trim() || 'Japan'}</h3>
          {isLoadingPlaces && <span className="explore__view-all">Searching...</span>}
        </div>
        {selectedCategory === 'Restaurant' && (
          <p className="explore__halal-priority-note">
            Halal-mentioned listings are shown first. Other listings are not confirmed as Muslim-friendly.
          </p>
        )}

        {placesError && (
          <p className="explore__api-error" role="status">
            Could not load live places: {placesError}
          </p>
        )}

        {filteredPlaces.length === 0 ? (
          <div className="explore__empty" role="status">
            {isLoadingPlaces
              ? `Searching places in ${searchLocation.trim() || 'Japan'}...`
              : placesError
                ? 'Live places are unavailable. Check the API key and try again.'
                : 'No places found. Try another search or category.'}
          </div>
        ) : (
          <div className="explore__place-grid">
            {/* Castle card - first (span-2 in desktop grid) */}
            {filteredPlaces.map((place, index) => {
              const isFirst = index === 0 && selectedCategory === 'All';
              return (
                <div
                  key={place.id}
                  onClick={() => setSelectedPlace(place)}
                  className={`explore__place-card ${isFirst ? 'explore__place-card--featured' : ''}`}
                >
                  <div
                    className={`explore__place-card-image-wrap ${isFirst ? 'explore__place-card-image-wrap--featured' : ''}`}
                  >
                    {place.imageUrl ? (
                      <img
                        src={place.imageUrl}
                        alt={place.name}
                        className="explore__place-card-image"
                      />
                    ) : (
                      <div className="explore__place-card-placeholder" aria-hidden="true" />
                    )}
                    <div className="explore__place-card-shade"></div>
                    <div className="explore__place-card-caption">
                      <div className="explore__place-card-badges">
                        <span className="explore__place-category">
                          {place.category}
                        </span>
                        {(place.category === 'Restaurant'
                          ? [halalStatusLabel(place.halalStatus)]
                          : place.tags.slice(0, 1)
                        ).map((tag) => (
                          <span
                            key={tag}
                            className={`explore__place-tag ${place.category === 'Restaurant' ? `explore__place-tag--${place.halalStatus ?? 'not-listed'}` : ''}`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                      <h4 className="explore__place-card-title">{place.name}</h4>
                      <p className="explore__place-card-location">
                        <MapPin className="explore__place-card-pin" />
                        {place.locationName.split(',')[0]}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
