import React, { useState, useEffect } from 'react';
import './Dashboard.css';
import { Clock, Wallet, Utensils, Phone, MapPin, Bell, Menu, Navigation, Check } from 'lucide-react';

interface DashboardProps {
  userName: string;
  onNavigateToTab: (tab: 'home' | 'explore' | 'itinerary' | 'ingredients') => void;
  onOpenPrayerTimes: () => void;
  onOpenBudgetAnalysis: () => void;
  budgetTotal: number;
  budgetSpent: number;
}

export default function Dashboard({
  userName,
  onNavigateToTab,
  onOpenPrayerTimes,
  onOpenBudgetAnalysis,
  budgetTotal,
  budgetSpent,
}: DashboardProps) {
  const [timeLeft, setTimeLeft] = useState({ hours: 1, minutes: 24, seconds: 45 });
  const [directionRequested, setDirectionRequested] = useState(false);

  // Simple countdown simulator
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) {
          return { ...prev, seconds: prev.seconds - 1 };
        } else if (prev.minutes > 0) {
          return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        } else if (prev.hours > 0) {
          return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        } else {
          return { hours: 1, minutes: 24, seconds: 45 }; // Reset for loop simulation
        }
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatNumber = (num: number) => num.toString().padStart(2, '0');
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
          Tokyo, Japan • Day 3 of 7 • Nov 14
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
            <p className="dashboard__prayer-name">Dhuhr</p>
            <div className="dashboard__time-row">
              <span className="dashboard__prayer-time">
                12:45
              </span>
              <span className="dashboard__period">PM</span>
            </div>
            
            <div className="dashboard__countdown">
              In {timeLeft.hours}h {timeLeft.minutes}m {formatNumber(timeLeft.seconds)}s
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

            <div className="dashboard__budget-summary">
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
