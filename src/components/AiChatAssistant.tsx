import React, { useState } from 'react';
import './AiChatAssistant.css';
import { ArrowDown, ArrowLeft, ArrowUp, Check, GripVertical, PlusCircle, Send, Sparkles } from 'lucide-react';
import { ChatMessage, Activity } from '../types';
import { logError, safeSync } from '../utils/errorHandler';
import { requestAiSuggestions } from '../utils/aiService';

function getTimeInputs(timeRange: string): [string, string] {
  const matches = [...timeRange.matchAll(/(\d{1,2}):(\d{2})\s*(AM|PM)?/gi)];
  if (matches.length < 2) return ['09:00', '10:00'];

  const to24HourTime = (match: RegExpMatchArray): string => {
    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    const meridiem = match[3]?.toUpperCase();
    if (hours > 23 || minutes > 59 || (meridiem && (hours < 1 || hours > 12))) return '09:00';
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  };

  return [to24HourTime(matches[0]), to24HourTime(matches[1])];
}

function formatTimeRange(startTime: string, endTime: string): string {
  const format = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return time;
    const suffix = hours >= 12 ? 'PM' : 'AM';
    return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`;
  };
  return `${format(startTime)} - ${format(endTime)}`;
}

interface AiChatAssistantProps {
  onBack: () => void;
  onAddGeneratedActivities: (activities: Activity[]) => void;
  tripDestination: string;
}

export default function AiChatAssistant({
  onBack,
  onAddGeneratedActivities,
  tripDestination,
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
  const [isUsingFallbackPlan, setIsUsingFallbackPlan] = useState(false);
  const [draggedSuggestionId, setDraggedSuggestionId] = useState<string | null>(null);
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
    setIsUsingFallbackPlan(false);
    setIsSending(true);

    try {
      const result = await requestAiSuggestions({
        message: trimmedPrompt,
        history: messages.slice(-10).map(({ sender, text }) => ({ sender, text })),
        context: {
          ...context,
          location: tripDestination || 'Osaka, Japan',
        },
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
      setIsUsingFallbackPlan(result.isFallback === true);
    } catch (error) {
      setIsUsingFallbackPlan(false);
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

  const moveSuggestion = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    setSuggestions((current) => {
      const sourceIndex = current.findIndex((activity) => activity.id === sourceId);
      const targetIndex = current.findIndex((activity) => activity.id === targetId);
      if (sourceIndex < 0 || targetIndex < 0) return current;
      const reordered = [...current];
      const [moved] = reordered.splice(sourceIndex, 1);
      reordered.splice(targetIndex, 0, moved);
      return reordered;
    });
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
          <p className="ai-chat__subtitle">{tripDestination || 'Japan'} Planner</p>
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
            <h3>
              {isUsingFallbackPlan ? 'Local sample ideas' : 'Suggested places'}
              <span>{isUsingFallbackPlan ? 'Not live-checked · confirm details before you go' : 'Select any combination'}</span>
            </h3>
            <p className="ai-chat__suggestion-hint">Drag to reorder · adjust each stop’s time before adding.</p>
            {suggestions.map((activity, index) => {
              const [startTime, endTime] = getTimeInputs(activity.timeRange);
              return (
                <div
                  className={`ai-chat__suggestion-choice ${draggedSuggestionId === activity.id ? 'ai-chat__suggestion-choice--dragging' : ''}`}
                  key={activity.id}
                  draggable={!suggestionsAdded}
                  onDragStart={(event) => {
                    setDraggedSuggestionId(activity.id);
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', activity.id);
                  }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const sourceId = event.dataTransfer.getData('text/plain') || draggedSuggestionId;
                    if (sourceId) moveSuggestion(sourceId, activity.id);
                    setDraggedSuggestionId(null);
                  }}
                  onDragEnd={() => setDraggedSuggestionId(null)}
                >
                  <GripVertical className="ai-chat__suggestion-grip" aria-hidden="true" />
                  <input
                    type="checkbox"
                    aria-label={`Add ${activity.title}`}
                    checked={selectedSuggestionIds.includes(activity.id)}
                    disabled={suggestionsAdded}
                    onChange={(event) => setSelectedSuggestionIds((selected) => (
                      event.target.checked
                        ? [...selected, activity.id]
                        : selected.filter((id) => id !== activity.id)
                    ))}
                  />
                  <div className="ai-chat__suggestion-details">
                    <span className="ai-chat__suggestion-time">{activity.category} · Stop {index + 1}</span>
                    <strong>{activity.title}</strong>
                    <span>{activity.description}</span>
                    <b>{activity.costLabel}</b>
                    <div className="ai-chat__suggestion-time-fields">
                      <label>
                        From
                        <input
                          type="time"
                          aria-label={`${activity.title} start time`}
                          value={startTime}
                          disabled={suggestionsAdded}
                          onChange={(event) => setSuggestions((current) => current.map((item) => (
                            item.id === activity.id
                              ? { ...item, timeRange: formatTimeRange(event.target.value, endTime) }
                              : item
                          )))}
                        />
                      </label>
                      <label>
                        Until
                        <input
                          type="time"
                          aria-label={`${activity.title} end time`}
                          min={startTime}
                          value={endTime}
                          disabled={suggestionsAdded}
                          onChange={(event) => setSuggestions((current) => current.map((item) => (
                            item.id === activity.id
                              ? { ...item, timeRange: formatTimeRange(startTime, event.target.value) }
                              : item
                          )))}
                        />
                      </label>
                      <button
                        type="button"
                        aria-label={`Move ${activity.title} earlier`}
                        disabled={suggestionsAdded || index === 0}
                        onClick={() => moveSuggestion(activity.id, suggestions[index - 1]?.id ?? activity.id)}
                      ><ArrowUp aria-hidden="true" /></button>
                      <button
                        type="button"
                        aria-label={`Move ${activity.title} later`}
                        disabled={suggestionsAdded || index === suggestions.length - 1}
                        onClick={() => moveSuggestion(activity.id, suggestions[index + 1]?.id ?? activity.id)}
                      ><ArrowDown aria-hidden="true" /></button>
                    </div>
                  </div>
                </div>
              );
            })}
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
