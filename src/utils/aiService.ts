import { Activity } from '../types';

interface AiChatResponse {
  reply: string;
  suggestions: Activity[];
}

interface AiChatRequest {
  message: string;
  history: Array<{ sender: 'user' | 'ai'; text: string }>;
  context?: {
    budget?: number;
    availableFrom?: string;
    availableUntil?: string;
  };
}

export async function requestAiSuggestions(request: AiChatRequest): Promise<AiChatResponse> {
  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(request),
  });

  const result = (await response.json()) as AiChatResponse | { error?: string };
  if (!response.ok) {
    throw new Error('error' in result && result.error ? result.error : 'AI request failed.');
  }

  if (
    !('reply' in result) ||
    typeof result.reply !== 'string' ||
    !Array.isArray(result.suggestions)
  ) {
    throw new Error('The AI service returned an unexpected response.');
  }

  return result;
}
