import React, { useState } from 'react';
import './Itinerary.css';
import { Calendar, Compass, Share2, Wallet, Plus, Sparkles, MapPin, Map, Navigation, ArrowRight, Utensils, HelpCircle, ArrowRightLeft, Check, RefreshCw, X } from 'lucide-react';
import { Activity } from '../types';

interface ItineraryProps {
  itinerary: Activity[];
  onOpenBudgetAnalysis: () => void;
  onOpenAlternatives: () => void;
  onOpenAiConsultant: () => void;
  onOpenShareModal: () => void;
}

export default function Itinerary({
  itinerary,
  onOpenBudgetAnalysis,
  onOpenAlternatives,
  onOpenAiConsultant,
  onOpenShareModal,
}: ItineraryProps) {
  const [swappedLunch, setSwappedLunch] = useState(false);

  return (
    <div className="itinerary">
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
            <h2 className="itinerary__timeline-title">Today's Itinerary</h2>
            <span className="itinerary__date">Oct 24</span>
          </div>

          <div className="itinerary__activity-list">
            {itinerary.map((activity, index) => {
              const isMatsuri = activity.title === 'Matsuri Restaurant';
              return (
                <div key={activity.id} className="itinerary__activity-row">
                  {/* Vertical connecting line */}
                  {index < itinerary.length - 1 && (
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
                  <div className="itinerary__activity-card">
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
                          onClick={() => {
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
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add Activity Button Card */}
          <button
            onClick={onOpenAiConsultant}
            className="itinerary__add-button"
          >
            <Plus className="itinerary__add-icon" />
            <span className="itinerary__add-label">
              Add Activity via AI Travel Guide
            </span>
          </button>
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
