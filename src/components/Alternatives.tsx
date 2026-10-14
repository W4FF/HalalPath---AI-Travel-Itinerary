import React, { useState } from 'react';
import { ArrowLeft, Bell, RefreshCw, Check, Info, ArrowRight } from 'lucide-react';
import { CHEAPER_ALTERNATIVES } from '../data';
import './Alternatives.css';

interface AlternativesProps {
  onBack: () => void;
  onSwapConfirm: () => void;
}

export default function Alternatives({ onBack, onSwapConfirm }: AlternativesProps) {
  const [selectedAltId, setSelectedAltId] = useState<string | null>(null);
  const [showConfirmToast, setShowConfirmToast] = useState(false);

  const handleSwap = (altId: string) => {
    setSelectedAltId(altId);
    setShowConfirmToast(true);
    setTimeout(() => {
      setShowConfirmToast(false);
      onSwapConfirm();
    }, 1500);
  };

  return (
    <div className="alternatives">
      {/* Top AppBar */}
      <header className="alternatives__header">
        <div className="alternatives__header-group">
          <button
            onClick={onBack}
            className="alternatives__back-button"
            aria-label="Back"
          >
            <ArrowLeft className="alternatives__icon" />
          </button>
          <h1 className="alternatives__title">Cheaper Alternatives</h1>
        </div>
        <button className="alternatives__notification-button">
          <Bell className="alternatives__icon" />
        </button>
      </header>

      {/* Confirmation notification banner */}
      {showConfirmToast && (
        <div className="alternatives__toast">
          <Check className="alternatives__toast-icon" /> Swap Confirmed! Budget updated successfully.
        </div>
      )}

      {/* Content Area */}
      <div className="alternatives__content">
        {/* Budget Comparison Header */}
        <section className="alternatives__summary">
          <div className="alternatives__summary-heading">
            <div>
              <span className="alternatives__eyebrow">
                Current Choice
              </span>
              <p className="alternatives__old-choice">
                ¥8,500 (Kobe Beef)
              </p>
            </div>
            <div className="alternatives__selection-badge">
              Budget Friendly Selection
            </div>
          </div>

          <div className="alternatives__target">
            <div className="alternatives__target-marker"></div>
            <div>
              <span className="alternatives__target-label">
                Target Range
              </span>
              <p className="alternatives__target-value">¥1,000 — ¥2,500</p>
            </div>
          </div>
        </section>

        {/* Alternatives List */}
        <section className="alternatives__list">
          <h2 className="alternatives__list-title">
            Nearby Alternatives (Umeda/Namba)
          </h2>

          <div className="alternatives__cards">
            {CHEAPER_ALTERNATIVES.map((alt) => {
              const isSelected = selectedAltId === alt.id;
              return (
                <div
                  key={alt.id}
                  className={`alternatives__card ${isSelected ? 'alternatives__card--selected' : ''}`}
                >
                  <div className="alternatives__card-heading">
                    <div>
                      <h3 className="alternatives__name">{alt.name}</h3>
                      <p className="alternatives__savings">
                        -¥{alt.savings.toLocaleString()} savings
                      </p>
                    </div>
                    <span className="alternatives__cost">
                      ¥{alt.alternativeCost.toLocaleString()}
                    </span>
                  </div>

                  <div className="alternatives__tags">
                    {alt.tags.map((tag) => (
                      <span key={tag} className="alternatives__tag">
                        {tag}
                      </span>
                    ))}
                  </div>

                  <button
                    onClick={() => handleSwap(alt.id)}
                    className="alternatives__swap-button"
                  >
                    Swap with Lunch <ArrowRight className="alternatives__swap-icon" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Informational helpful box */}
        <div className="alternatives__info">
          <Info className="alternatives__info-icon" />
          <p className="alternatives__info-copy">
            Swapping to one of these options will save you an average of{' '}
            <span className="alternatives__info-emphasis">¥7,000</span>, which can be reallocated to your
            upcoming Nara Day Trip or Souvenir fund.
          </p>
        </div>
      </div>
    </div>
  );
}
