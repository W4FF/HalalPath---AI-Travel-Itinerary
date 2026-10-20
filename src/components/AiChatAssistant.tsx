import React, { useState } from 'react';
import './AiChatAssistant.css';
import { ArrowLeft, Check, PlusCircle, Send, Sparkles } from 'lucide-react';
import { ChatMessage, Activity } from '../types';
import { safeSync } from '../utils/errorHandler';

interface AiChatAssistantProps {
  onBack: () => void;
  onAddGeneratedActivities: (activities: Activity[]) => void;
}

export default function AiChatAssistant({
  onBack,
  onAddGeneratedActivities,
}: AiChatAssistantProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: 'ai',
      id: 'welcome',
      text: 'I can suggest places for your itinerary. Tell me your budget, available time, and what you would like to do.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [inputText, setInputText] = useState('');
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [budget, setBudget] = useState('5000');
  const [availableFrom, setAvailableFrom] = useState('10:00');
  const [availableUntil, setAvailableUntil] = useState('18:00');
  const [interests, setInterests] = useState('');
  const [suggestions, setSuggestions] = useState<Activity[]>([]);
  const [selectedSuggestionIds, setSelectedSuggestionIds] = useState<string[]>([]);
  const [suggestionsAdded, setSuggestionsAdded] = useState(false);
  const [plannerError, setPlannerError] = useState('');

  const formatTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60) % 24;
    const remainingMinutes = minutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(remainingMinutes).padStart(2, '0')}`;
  };

  const handleGenerateSuggestions = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    safeSync(() => {
      const startMinutes = Number(availableFrom.slice(0, 2)) * 60 + Number(availableFrom.slice(3));
      const endMinutes = Number(availableUntil.slice(0, 2)) * 60 + Number(availableUntil.slice(3));
      if (endMinutes <= startMinutes) {
        setPlannerError('End time must be later than start time.');
        return null;
      }
      setPlannerError('');
      const budgetAmount = Number(budget);
      const focus = interests.trim();
      const activities: Activity[] = [
        {
          id: `ai-${Date.now()}-1`,
          timeRange: `${formatTime(startMinutes)} - ${formatTime(startMinutes + Math.floor((endMinutes - startMinutes) / 4))}`,
          title: budgetAmount < 2000 ? 'Osaka Castle Park' : 'Umeda Sky Building',
          description: `${budgetAmount < 2000 ? 'Enjoy the castle grounds and gardens with no entry fee.' : 'Take in panoramic city views from the Floating Garden Observatory.'}${focus ? ` Recommended for your interest in ${focus}.` : ''}`,
          category: 'Sightseeing',
          costLabel: budgetAmount < 2000 ? 'Free' : '¥1,500',
          costAmount: budgetAmount < 2000 ? 0 : 1500,
        },
        {
          id: `ai-${Date.now()}-2`,
          timeRange: `${formatTime(startMinutes + Math.floor((endMinutes - startMinutes) / 4))} - ${formatTime(startMinutes + Math.floor((endMinutes - startMinutes) / 2))}`,
          title: budgetAmount < 3000 ? 'Halal Street Food Stop' : 'Halal Matsuri (Umeda)',
          description: `${budgetAmount < 3000 ? 'Try an affordable halal-friendly meal nearby; confirm halal status with the venue.' : 'Enjoy a Japanese lunch set at this halal-focused restaurant.'}${focus ? ` Selected with your ${focus} request in mind.` : ''}`,
          category: 'Halal Food',
          costLabel: budgetAmount < 3000 ? '¥1,200 est.' : '¥3,200 est.',
          costAmount: budgetAmount < 3000 ? 1200 : 3200,
        },
        {
          id: `ai-${Date.now()}-3`,
          timeRange: `${formatTime(startMinutes + Math.floor((endMinutes - startMinutes) / 2))} - ${formatTime(startMinutes + Math.floor((endMinutes - startMinutes) * 3 / 4))}`,
          title: 'Grand Front Osaka',
          description: `Browse shops and enjoy the public spaces. Fits within your ¥${budgetAmount.toLocaleString()} budget.${focus ? ` Consider the ${focus} options here.` : ''}`,
          category: 'Sightseeing',
          costLabel: 'Free',
          costAmount: 0,
        },
        {
          id: `ai-${Date.now()}-4`,
          timeRange: `${formatTime(startMinutes + Math.floor((endMinutes - startMinutes) * 3 / 4))} - ${formatTime(endMinutes)}`,
          title: 'Osaka Masjid',
          description: 'Visit the mosque for prayer. Check prayer times and travel time before you go.',
          category: 'Prayer',
          costLabel: 'Free',
          costAmount: 0,
        },
      ];
      setSuggestions(activities);
      setSelectedSuggestionIds(activities.map((activity) => activity.id));
      setSuggestionsAdded(false);
      setMessages((previous) => [...previous, {
        id: `ai-${Date.now()}-reply`,
        sender: 'ai',
        text: `Here are some ideas for ${availableFrom}–${availableUntil} with a ¥${budgetAmount.toLocaleString()} budget${focus ? `, focused on ${focus}` : ''}. Halal status and prices can change, so please confirm details directly with each venue.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }]);
      return null;
    }, 'Failed to generate itinerary suggestions', 'AiChatAssistant.handleGenerateSuggestions');
  };

  const handleAddSuggestions = (activities: Activity[]) => {
    safeSync(() => {
      if (activities.length === 0) return null;
      onAddGeneratedActivities(activities);
      setSuggestionsAdded(true);
      setShowSuccessToast(true);
      setTimeout(() => setShowSuccessToast(false), 2000);
      return null;
    }, 'Failed to add suggestions to itinerary', 'AiChatAssistant.handleAddSuggestions');
  };

  const handleSend = (e: React.FormEvent) => {
    safeSync(() => {
      e.preventDefault();
      if (!inputText.trim()) return;

      const userMsg: ChatMessage = {
        id: 'u-' + Date.now(),
        sender: 'user',
        text: inputText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, userMsg]);
      setInputText('');

      // Simulate smart responder
      setTimeout(() => {
        safeSync(
          () => {
            const aiMsg: ChatMessage = {
              id: 'ai-' + Date.now(),
              sender: 'ai',
              text: `Got your request! Let me search for cheap halal options near "${inputText}". I recommend checking out Osaka Central Halal Mart or Osaka Masjid prayer halls.`,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            };
            setMessages((prev) => [...prev, aiMsg]);
            return null;
          },
          'Failed to process AI response',
          'AiChatAssistant.handleSend'
        );
      }, 1200);
    }, 'Failed to send message', 'AiChatAssistant.handleSend');
  };

  return (
    <div className="ai-chat">
      {/* Header bar */}
      <header className="ai-chat__header">
        <button
          onClick={onBack}
          className="ai-chat__back-button"
        >
          <ArrowLeft className="ai-chat__icon" />
        </button>
        <div className="ai-chat__identity">
          <h2 className="ai-chat__title">AI Travel Consultant</h2>
          <p className="ai-chat__subtitle">Osaka Planner Expert</p>
        </div>
        <div className="ai-chat__avatar">
          <Sparkles className="ai-chat__avatar-icon" />
        </div>
      </header>

      {/* Success notifier */}
      {showSuccessToast && (
        <div className="ai-chat__toast">
          <Check className="ai-chat__toast-icon" /> Added to itinerary successfully!
        </div>
      )}

      {/* Messages Scroll Area */}
      <div className="ai-chat__messages">
        <form className="ai-chat__planner" onSubmit={handleGenerateSuggestions}>
          <h3>What are you planning?</h3>
          <label>
            Budget (¥)
            <input type="number" min="0" required value={budget} onChange={(event) => setBudget(event.target.value)} />
          </label>
          <div className="ai-chat__planner-times">
            <label>
              Available from
              <input type="time" required value={availableFrom} onChange={(event) => setAvailableFrom(event.target.value)} />
            </label>
            <label>
              Until
              <input type="time" required min={availableFrom} value={availableUntil} onChange={(event) => setAvailableUntil(event.target.value)} />
            </label>
          </div>
          <label>
            What place or activity are you interested in?
            <input required value={interests} onChange={(event) => setInterests(event.target.value)} placeholder="e.g. shopping, halal food, sightseeing" />
          </label>
          {plannerError && <p className="ai-chat__planner-error" role="alert">{plannerError}</p>}
          <button type="submit" className="ai-chat__generate-button"><Sparkles className="ai-chat__action-icon" /> Get itinerary ideas</button>
        </form>
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <div
              key={msg.id}
              className={`ai-chat__message-row ${isUser ? 'ai-chat__message-row--user' : 'ai-chat__message-row--assistant'}`}
            >
              <div
                className={`ai-chat__bubble ${isUser ? 'ai-chat__bubble--user' : 'ai-chat__bubble--assistant'}`}
              >
                {!isUser && (
                  <div className="ai-chat__suggestion-label">
                    <Sparkles className="ai-chat__suggestion-icon" /> Consultant Suggestion
                  </div>
                )}
                <p className="ai-chat__message-copy">{msg.text}</p>

              </div>
              <span className="ai-chat__timestamp">
                {msg.timestamp}
              </span>
            </div>
          );
        })}
        {suggestions.length > 0 && (
          <section className="ai-chat__suggestions">
            <h3>Suggested places <span>Select any combination</span></h3>
            {suggestions.map((activity) => (
              <label className="ai-chat__suggestion-choice" key={activity.id}>
                <input
                  type="checkbox"
                  checked={selectedSuggestionIds.includes(activity.id)}
                  onChange={(event) => setSelectedSuggestionIds((selected) => (
                    event.target.checked
                      ? [...selected, activity.id]
                      : selected.filter((id) => id !== activity.id)
                  ))}
                />
                <span className="ai-chat__suggestion-details">
                  <span className="ai-chat__suggestion-time">{activity.timeRange} · {activity.category}</span>
                  <strong>{activity.title}</strong>
                  <span>{activity.description}</span>
                  <b>{activity.costLabel}</b>
                </span>
              </label>
            ))}
            <div className="ai-chat__suggestion-actions">
              <button type="button" disabled={suggestionsAdded} onClick={() => handleAddSuggestions(suggestions.filter((activity) => selectedSuggestionIds.includes(activity.id)))}>
                <PlusCircle className="ai-chat__action-icon" /> Add selected
              </button>
              <button type="button" disabled={suggestionsAdded} onClick={() => handleAddSuggestions(suggestions)}>
                <PlusCircle className="ai-chat__action-icon" /> Add all
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Input bar bottom area */}
      <form
        onSubmit={handleSend}
        className="ai-chat__input-area"
      >
        <div className="ai-chat__input-row">
          <input
            type="text"
            placeholder="Ask for adjustments, halal sushi or new ideas..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            className="ai-chat__input"
          />
          <button
            type="submit"
            className="ai-chat__send-button"
          >
            <Send className="ai-chat__send-icon" />
          </button>
        </div>
      </form>
    </div>
  );
}
