import React, { useState } from 'react';
import './AiChatAssistant.css';
import { ArrowLeft, Sparkles, Send, Plus, Sliders, Info, Check, PlusCircle, X } from 'lucide-react';
import { ChatMessage, Activity } from '../types';
import { logError, safeSync } from '../utils/errorHandler';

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
      id: 'm1',
      sender: 'user',
      text: 'Can you plan a day in Umeda?',
      timestamp: '10:42 AM',
    },
    {
      id: 'm2',
      sender: 'ai',
      text: 'Absolutely. Umeda is Osaka\'s bustling northern hub. Here is a suggested one-day itinerary tailored for a high-utility, halal-conscious experience, focusing on modern sights and convenient amenities.',
      timestamp: '10:42 AM',
      suggestedPlan: {
        morning: {
          title: 'Umeda Sky Building',
          desc: 'Start your day with panoramic views from the Floating Garden Observatory.',
          time: '10:00 AM',
        },
        lunch: {
          title: 'Halal Matsuri (Umeda Branch)',
          desc: 'Enjoy a certified Halal Wagyu lunch set in the nearby restaurant district.',
          time: '1:00 PM',
        },
        afternoon: {
          title: 'Grand Front Osaka',
          desc: 'High-end shopping, futuristic tech showcases, and relaxing prayer-friendly cafes.',
          time: '3:00 PM',
        },
        prayer: {
          title: 'Osaka Masjid',
          desc: 'A short subway ride to Chibune station for congregational Asr prayer.',
          time: '4:30 PM',
        },
      },
    },
  ]);

  const [inputText, setInputText] = useState('');
  const [showSuccessToast, setShowSuccessToast] = useState(false);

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

  const handleAddPlanToItinerary = () => {
    safeSync(
      () => {
        const plannedActivities: Activity[] = [
          {
            id: 'umeda-1',
            timeRange: '10:00 - 12:00',
            title: 'Umeda Sky Building',
            description: 'Floating Garden Observatory spectacular views.',
            category: 'Sightseeing',
            costLabel: '¥1,500',
            costAmount: 1500,
          },
          {
            id: 'umeda-2',
            timeRange: '13:00 - 14:15',
            title: 'Halal Matsuri (Umeda)',
            description: 'Certified Premium Halal Wagyu Japanese lunch sets.',
            category: 'Halal Food',
            costLabel: '¥3,200',
            costAmount: 3200,
          },
          {
            id: 'umeda-3',
            timeRange: '16:30 - 17:15',
            title: 'Osaka Masjid',
            description: 'Perform congregational prayers in Osaka masjid.',
            category: 'Prayer',
            costLabel: 'Free',
            costAmount: 0,
          },
        ];

        onAddGeneratedActivities(plannedActivities);
        setShowSuccessToast(true);
        setTimeout(() => setShowSuccessToast(false), 2000);
        return null;
      },
      'Failed to add plan to itinerary',
      'AiChatAssistant.handleAddPlanToItinerary'
    );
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
          <Check className="ai-chat__toast-icon" /> Umeda plan integrated successfully!
        </div>
      )}

      {/* Messages Scroll Area */}
      <div className="ai-chat__messages">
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

                {/* Bento Plan Recommendation box inside message */}
                {msg.suggestedPlan && (
                  <div className="ai-chat__plan-grid">
                    {/* Morning */}
                    <div className="ai-chat__plan-card">
                      <div className="ai-chat__plan-meta">
                        <span>🌅 Morning</span>
                        <span>{msg.suggestedPlan.morning.time}</span>
                      </div>
                      <h4 className="ai-chat__plan-title">
                        {msg.suggestedPlan.morning.title}
                      </h4>
                      <p className="ai-chat__plan-description">
                        {msg.suggestedPlan.morning.desc}
                      </p>
                    </div>

                    {/* Lunch */}
                    <div className="ai-chat__plan-card ai-chat__plan-card--lunch">
                      <div className="ai-chat__plan-meta ai-chat__plan-meta--lunch">
                        <span>🍛 Lunch</span>
                        <span>{msg.suggestedPlan.lunch.time}</span>
                      </div>
                      <h4 className="ai-chat__plan-title">
                        {msg.suggestedPlan.lunch.title}
                      </h4>
                      <p className="ai-chat__plan-description ai-chat__plan-description--lunch">
                        {msg.suggestedPlan.lunch.desc}
                      </p>
                    </div>

                    {/* Afternoon */}
                    <div className="ai-chat__plan-card">
                      <div className="ai-chat__plan-meta">
                        <span>🛍️ Afternoon</span>
                        <span>{msg.suggestedPlan.afternoon.time}</span>
                      </div>
                      <h4 className="ai-chat__plan-title">
                        {msg.suggestedPlan.afternoon.title}
                      </h4>
                      <p className="ai-chat__plan-description">
                        {msg.suggestedPlan.afternoon.desc}
                      </p>
                    </div>

                    {/* Prayer */}
                    <div className="ai-chat__plan-card ai-chat__plan-card--prayer">
                      <div className="ai-chat__plan-meta ai-chat__plan-meta--prayer">
                        <span>🕌 Asr Prayer</span>
                        <span>{msg.suggestedPlan.prayer.time}</span>
                      </div>
                      <h4 className="ai-chat__plan-title ai-chat__plan-title--prayer">
                        {msg.suggestedPlan.prayer.title}
                      </h4>
                      <p className="ai-chat__plan-description ai-chat__plan-description--prayer">
                        {msg.suggestedPlan.prayer.desc}
                      </p>
                    </div>
                  </div>
                )}

                {/* Recommendations Action triggers */}
                {msg.suggestedPlan && (
                  <div className="ai-chat__plan-actions">
                    <button
                      type="button"
                      onClick={handleAddPlanToItinerary}
                      className="ai-chat__action-button ai-chat__action-button--integrate"
                    >
                      <PlusCircle className="ai-chat__action-icon" /> Integrate into Itinerary
                    </button>
                    <button
                      type="button"
                      className="ai-chat__action-button ai-chat__action-button--adjust"
                    >
                      <Sliders className="ai-chat__action-icon" /> Adjust Plan
                    </button>
                  </div>
                )}
              </div>
              <span className="ai-chat__timestamp">
                {msg.timestamp}
              </span>
            </div>
          );
        })}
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
