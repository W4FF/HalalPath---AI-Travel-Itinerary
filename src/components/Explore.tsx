import React, { useState } from 'react';
import './Explore.css';
import { Search, SlidersHorizontal, MapPin, Map, Navigation, ArrowLeft, ShieldCheck, Heart, Calendar, Clock, DollarSign, Check } from 'lucide-react';
import { Place } from '../types';
import { PLACES } from '../data';

interface ExploreProps {
  onAddPlaceToItinerary: (place: Place) => void;
}

export default function Explore({ onAddPlaceToItinerary }: ExploreProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Landmark' | 'Restaurant' | 'Mosque' | 'Entertainment'>('All');
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [showAddSuccess, setShowAddSuccess] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Filter logic
  const filteredPlaces = PLACES.filter((place) => {
    const matchesSearch =
      place.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      place.locationName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      selectedCategory === 'All' || place.category === selectedCategory;
    return matchesSearch && matchesCategory;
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
              <img
                src={selectedPlace.imageUrl}
                alt={selectedPlace.name}
                className="explore__hero-image"
              />
              <div className="explore__hero-shade"></div>
              
              <div className="explore__hero-caption">
                <div className="explore__badges">
                  <span className="explore__halal-badge">
                    <ShieldCheck className="explore__badge-icon" /> Halal Certified
                  </span>
                  <span className="explore__prayer-badge">
                    <MapPin className="explore__badge-icon" /> Prayer Space Nearby
                  </span>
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
            </section>

            {/* Cost & Hours Row */}
            <div className="explore__detail-grid">
              {/* Cost card */}
              <section className="explore__detail-card">
                <div className="explore__detail-card-title">
                  <DollarSign className="explore__detail-card-icon" />
                  Estimated Cost
                </div>
                <div className="explore__cost-list">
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
                  <p className="explore__last-entry">
                    Last entry at {selectedPlace.lastEntry}
                  </p>
                </div>
              </section>
            </div>

            {/* Location Map Simulation */}
            <section className="explore__map-section">
              <div className="explore__section-heading">
                <h3 className="explore__map-title">Location Map</h3>
                <button className="explore__directions">
                  <Navigation className="explore__directions-icon" /> Get Directions
                </button>
              </div>
              <div className="explore__map">
                <img
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuA-JnX1H6y13MtyChmP9zFRoEPt7MQi7ue2wERBWxTvpffCu4vt_R7V9dMIjkPcmsHPzI2AayjdTJv6J_qZy9q4gZ7d5SRtjeO21OSGyW1bjn6Qgmow4JrcgpnkDfgzracxa0u33PWh5F6z7dK3a6TtLHgq5EbQ6o5zHByx4aEsXP6RKu4nbiZd4ID-DwPMfgiVNzi5Q8UPrRV88Ub55BWZDw-poKfAAfiN-9WE33i3_TA3h0Aym9CYLQ"
                  alt="Osaka Castle Map view"
                  className="explore__map-image"
                />
                <div className="explore__map-pin-wrap">
                  <div className="explore__map-pin">
                    <MapPin className="explore__map-pin-icon" />
                  </div>
                </div>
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
        <div className="explore__search">
          <Search className="explore__search-icon" />
          <input
            type="text"
            placeholder="Search Osaka..."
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
          <h3 className="explore__trending-title">Trending in Osaka</h3>
          <span className="explore__view-all">
            View All
          </span>
        </div>

        {filteredPlaces.length === 0 ? (
          <div className="explore__empty">
            No dynamic travel matches found. Try clearing filters!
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
                    <img
                      src={place.imageUrl}
                      alt={place.name}
                      className="explore__place-card-image"
                    />
                    <div className="explore__place-card-shade"></div>
                    <div className="explore__place-card-caption">
                      <div className="explore__place-card-badges">
                        <span className="explore__place-category">
                          {place.category}
                        </span>
                        {place.tags.slice(0, 1).map((tag) => (
                          <span
                            key={tag}
                            className="explore__place-tag"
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
