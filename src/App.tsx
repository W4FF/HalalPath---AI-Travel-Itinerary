import React, { useState } from 'react';
import './App.css';
import { Home, Compass, Calendar, Menu, Bell, Sparkles, X, Heart, Shield, HelpCircle, Check, Share2 } from 'lucide-react';
import { INITIAL_ITINERARY } from './data';
import { Place, Activity } from './types';
import { logError, safeSync } from './utils/errorHandler';

// Components
import Dashboard from './components/Dashboard';
import Explore from './components/Explore';
import Itinerary from './components/Itinerary';
import PrayerSchedule from './components/PrayerSchedule';
import BudgetAnalysis from './components/BudgetAnalysis';
import Alternatives from './components/Alternatives';
import ShareModal from './components/ShareModal';
import AiChatAssistant from './components/AiChatAssistant';

function sortActivitiesByTime(activities: Activity[]): Activity[] {
  const getStartMinutes = (activity: Activity) => {
    const match = activity.timeRange.match(/(\d{1,2}):(\d{2})/);
    return match ? Number(match[1]) * 60 + Number(match[2]) : Number.MAX_SAFE_INTEGER;
  };

  return [...activities].sort((first, second) => getStartMinutes(first) - getStartMinutes(second));
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'home' | 'explore' | 'itinerary'>('home');
  const [subScreen, setSubScreen] = useState<null | 'prayer-times' | 'budget-analysis' | 'alternatives'>(null);
  
  // Floating AI Chat Assistant & Share Modal Overlays
  const [showAiConsultant, setShowAiConsultant] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState<string | null>(null);

  // Dynamic state for itinerary
  const [itinerary, setItinerary] = useState<Activity[]>(INITIAL_ITINERARY);
  const [itineraryDayCount, setItineraryDayCount] = useState(3);
  const [selectedItineraryDay, setSelectedItineraryDay] = useState(1);

  // Helper to add places from Explore
  const handleAddPlaceToItinerary = (place: Place) => {
    safeSync(
      () => {
        const isRestaurant = place.category === 'Restaurant';
        const halalNote = place.halalStatus === 'mentioned'
          ? 'Halal is mentioned in the listing; please confirm with the venue.'
          : place.halalStatus === 'not-halal'
            ? 'The listing says this restaurant is not halal.'
            : 'Halal status is not listed; please confirm with the venue.';
        const newActivity: Activity = {
          id: 'act-' + Date.now(),
          timeRange: '15:00 - 16:30',
          title: place.name,
          description: `Visit ${place.name} in ${place.locationName}.${isRestaurant ? ` ${halalNote}` : ''}`,
          category: isRestaurant ? 'Dining' : place.category === 'Mosque' ? 'Prayer' : 'Sightseeing',
          costLabel: place.estimatedCost.adult,
          costAmount: parseInt(place.estimatedCost.adult.replace(/[^0-9]/g, '')) || 0,
          dayNumber: selectedItineraryDay,
        };
        setItinerary((current) => sortActivitiesByTime([...current, newActivity]));
        return null;
      },
      'Failed to add place to itinerary',
      'App.handleAddPlaceToItinerary'
    );
  };

  // Helper to add generated AI plan
  const handleAddGeneratedActivities = (activities: Activity[]) => {
    safeSync(
      () => {
        setItinerary((current) => sortActivitiesByTime([
          ...current,
          ...activities.map((activity) => ({ ...activity, dayNumber: selectedItineraryDay })),
        ]));
        return null;
      },
      'Failed to add generated activities',
      'App.handleAddGeneratedActivities'
    );
  };

  const handleDeleteActivity = (activityId: string) => {
    safeSync(
      () => {
        setItinerary((current) => current.filter((activity) => activity.id !== activityId));
        return null;
      },
      'Failed to delete itinerary activity',
      'App.handleDeleteActivity'
    );
  };

  // Helper trigger notification
  const triggerNotification = (msg: string) => {
    safeSync(
      () => {
        setNotificationMessage(msg);
        setTimeout(() => setNotificationMessage(null), 3000);
        return null;
      },
      'Failed to trigger notification',
      'App.triggerNotification'
    );
  };

  // Render subscreen overlays if active
  if (subScreen === 'prayer-times') {
    return <PrayerSchedule onBack={() => setSubScreen(null)} />;
  }

  if (subScreen === 'budget-analysis') {
    return (
      <BudgetAnalysis
        onBack={() => setSubScreen(null)}
        onOpenAlternatives={() => setSubScreen('alternatives')}
      />
    );
  }

  if (subScreen === 'alternatives') {
    return (
      <Alternatives
        onBack={() => setSubScreen('budget-analysis')}
        onSwapConfirm={() => {
          setSubScreen(null);
          setActiveTab('itinerary');
          triggerNotification('Swapped lunch with a budget-friendly option successfully!');
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      {/* Top Header AppBar */}
      <header className="app-header">
        <div className="app-header__brand">
          <button
            onClick={() => setShowSidebar(true)}
            className="app-icon-button app-icon-button--menu"
            title="Open side menu"
          >
            <Menu className="app-icon" />
          </button>
          <h1 className="app-brand">
            HalalPath
          </h1>
        </div>

        <div className="app-header__actions">
          {activeTab === 'itinerary' && (
            <button
              onClick={() => setShowShareModal(true)}
              className="app-icon-button app-icon-button--share"
              title="Share Itinerary"
            >
              <Share2 className="app-icon" />
            </button>
          )}
          <button
            onClick={() => {
              setNotificationsEnabled(!notificationsEnabled);
              triggerNotification(
                notificationsEnabled
                  ? 'Notifications muted.'
                  : 'Daily prayer and budget notifications enabled!'
              );
            }}
            className={`app-icon-button app-icon-button--notifications ${notificationsEnabled ? 'app-icon-button--notifications-enabled' : 'app-icon-button--notifications-muted'}`}
            title="Toggle Notifications"
          >
            <Bell className="app-icon" />
            {notificationsEnabled && (
              <span className="notification-dot"></span>
            )}
          </button>
        </div>
      </header>

      {/* Floating Notifications Toast */}
      {notificationMessage && (
        <div className="app-toast">
          <Check className="app-toast__icon" /> {notificationMessage}
        </div>
      )}

      {/* Sidebar Drawer */}
      {showSidebar && (
        <div className="sidebar-overlay">
          <div className="sidebar-panel">
            <div className="sidebar-header">
              <h2 className="sidebar-title">HalalPath Guide</h2>
              <button
                onClick={() => setShowSidebar(false)}
                className="sidebar-close"
              >
                <X className="app-icon" />
              </button>
            </div>

            <div className="sidebar-links">
              <div className="sidebar-concept">
                <span className="sidebar-concept__title">🕌 Serene Travel Concept</span>
                <p className="sidebar-concept__description">
                  HalalPath supports strict Halal requirements, Hanafi calculation school prayer logs, and custom-styled local discoveries in Osaka & Tokyo.
                </p>
              </div>

              <a
                href="#quickqibla"
                onClick={() => {
                  setShowSidebar(false);
                  setSubScreen('prayer-times');
                }}
                className="sidebar-link"
              >
                <span>🌍 Qibla Calibration</span>
                <Compass className="sidebar-icon" />
              </a>

              <a
                href="#budgethelp"
                onClick={() => {
                  setShowSidebar(false);
                  setSubScreen('budget-analysis');
                }}
                className="sidebar-link"
              >
                <span>📈 Budget Optimization</span>
                <Calendar className="sidebar-icon sidebar-icon--budget" />
              </a>
            </div>

            <div className="sidebar-footer">
              HalalPath Web v1.4.0 • Built beautifully matching global standard layouts.
            </div>
          </div>
          <div className="sidebar-backdrop" onClick={() => setShowSidebar(false)}></div>
        </div>
      )}

      {/* Main Tab Render Space */}
      <main className="app-main">
        {activeTab === 'home' && (
          <Dashboard
            onNavigateToTab={setActiveTab}
            onOpenPrayerTimes={() => setSubScreen('prayer-times')}
            onOpenBudgetAnalysis={() => setSubScreen('budget-analysis')}
          />
        )}

        {activeTab === 'explore' && (
          <Explore onAddPlaceToItinerary={handleAddPlaceToItinerary} />
        )}

        {activeTab === 'itinerary' && (
          <Itinerary
            itinerary={itinerary}
            dayCount={itineraryDayCount}
            selectedDay={selectedItineraryDay}
            onSelectDay={setSelectedItineraryDay}
            onAddDay={() => {
              const newDay = itineraryDayCount + 1;
              setItineraryDayCount(newDay);
              setSelectedItineraryDay(newDay);
            }}
            onAddActivity={(activity) => handleAddGeneratedActivities([activity])}
            onDeleteActivity={handleDeleteActivity}
            onOpenBudgetAnalysis={() => setSubScreen('budget-analysis')}
            onOpenAlternatives={() => setSubScreen('alternatives')}
            onOpenAiConsultant={() => setShowAiConsultant(true)}
            onOpenShareModal={() => setShowShareModal(true)}
          />
        )}

      </main>

      {/* Floating Action Button (FAB) for AI chat - accessible everywhere */}
      <button
        onClick={() => setShowAiConsultant(true)}
        className="assistant-fab"
        title="Open AI travel assistant consultant"
      >
        <Sparkles className="assistant-fab__icon" />
      </button>

      {/* Embedded full-height AI consultant drawer popup */}
      {showAiConsultant && (
        <div className="assistant-overlay">
          <AiChatAssistant
            onBack={() => setShowAiConsultant(false)}
            onAddGeneratedActivities={handleAddGeneratedActivities}
          />
        </div>
      )}

      {/* Share Modal Dialog Overlay */}
      {showShareModal && (
        <ShareModal onClose={() => setShowShareModal(false)} />
      )}

      {/* Bottom Global Navigation Tab Bar */}
      <nav className="bottom-nav">
        <button
          onClick={() => {
            setActiveTab('home');
            setSubScreen(null);
          }}
          className={`tab-button ${activeTab === 'home' && !subScreen ? 'tab-button--active' : 'tab-button--inactive'}`}
        >
          <Home className="tab-button__icon" />
          <span className="tab-button__label">Home</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('explore');
            setSubScreen(null);
          }}
          className={`tab-button ${activeTab === 'explore' ? 'tab-button--active' : 'tab-button--inactive'}`}
        >
          <Compass className="tab-button__icon" />
          <span className="tab-button__label">Explore</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('itinerary');
            setSubScreen(null);
          }}
          className={`tab-button ${activeTab === 'itinerary' ? 'tab-button--active' : 'tab-button--inactive'}`}
        >
          <Calendar className="tab-button__icon" />
          <span className="tab-button__label">Itinerary</span>
        </button>

      </nav>
    </div>
  );
}
