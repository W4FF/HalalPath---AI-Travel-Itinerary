import React, { useState } from 'react';
import './AiChatAssistant.css';
import { ArrowLeft, Check, PlusCircle, Send, Sparkles } from 'lucide-react';
import { ChatMessage, Activity } from '../types';
import { logError, safeSync } from '../utils/errorHandler';
import { requestAiSuggestions } from '../utils/aiService';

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
  const [isSending, setIsSending] = useState(false);

  const sendToConsultant = async (
    prompt: string,
    context?: { budget: number; availableFrom: string; availableUntil: string },
  ) => {
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt || isSending) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmedPrompt,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((previous) => [...previous, userMessage]);
    setInputText('');
    setSuggestions([]);
    setSelectedSuggestionIds([]);
    setSuggestionsAdded(false);
    setIsSending(true);

    try {
      const result = await requestAiSuggestions({
        message: trimmedPrompt,
        history: messages.slice(-10).map(({ sender, text }) => ({ sender, text })),
        context,
      });

      setMessages((previous) => [
        ...previous,
        {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          text: result.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setSuggestions(result.suggestions);
      setSelectedSuggestionIds(result.suggestions.map((activity) => activity.id));
    } catch (error) {
      logError('Failed to get AI travel suggestions', error, 'AiChatAssistant.sendToConsultant');
      setMessages((previous) => [
        ...previous,
        {
          id: `ai-error-${Date.now()}`,
          sender: 'ai',
          text: error instanceof Error ? error.message : 'Could not contact the AI service. Please try again.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleGenerateSuggestions = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const startMinutes = Number(availableFrom.slice(0, 2)) * 60 + Number(availableFrom.slice(3));
    const endMinutes = Number(availableUntil.slice(0, 2)) * 60 + Number(availableUntil.slice(3));
    if (endMinutes <= startMinutes) {
      setPlannerError('End time must be later than start time.');
      return;
    }
    setPlannerError('');
    const budgetAmount = Number(budget);
    const focus = interests.trim();
    void sendToConsultant(
      `Suggest itinerary ideas focused on ${focus}.`,
      { budget: budgetAmount, availableFrom, availableUntil },
    );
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

  const handleSend = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendToConsultant(inputText);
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
          <button type="submit" className="ai-chat__generate-button" disabled={isSending}>
            <Sparkles className="ai-chat__action-icon" /> {isSending ? 'Getting suggestions…' : 'Get itinerary ideas'}
          </button>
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
        {isSending && <p className="ai-chat__message-copy" role="status">Thinking of ideas that fit your request…</p>}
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
            disabled={isSending}
          />
          <button
            type="submit"
            className="ai-chat__send-button"
            disabled={isSending || !inputText.trim()}
          >
            <Send className="ai-chat__send-icon" />
          </button>
        </div>
      </form>
    </div>
  );
}
