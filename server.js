import dotenv from 'dotenv';
import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { registerAuthRoutes } from './auth.js';

dotenv.config({ path: ['.env.local', '.env'] });

const app = express();
const port = Number(process.env.PORT) || 3000;
const isDevelopment = process.argv.includes('--dev');
const rootDirectory = path.dirname(fileURLToPath(import.meta.url));
const distDirectory = path.join(rootDirectory, 'dist');
const requestCounts = new Map();
const allowedCategories = ['Sightseeing', 'Halal Food', 'Dining', 'Prayer', 'Transit'];

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
registerAuthRoutes(app, rootDirectory);

app.use('/api/ai', (request, response, next) => {
  const now = Date.now();
  const windowStart = now - 60_000;
  const recentRequests = (requestCounts.get(request.ip) ?? []).filter(
    (timestamp) => timestamp > windowStart,
  );

  if (recentRequests.length >= 20) {
    response.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    return;
  }

  recentRequests.push(now);
  requestCounts.set(request.ip, recentRequests);
  next();
});

app.post('/api/ai/chat', async (request, response) => {
  const { message, history = [], context = {} } = request.body ?? {};
  if (typeof message !== 'string' || !message.trim() || message.length > 2000) {
    response.status(400).json({ error: 'Enter a message of no more than 2,000 characters.' });
    return;
  }

  if (
    !Array.isArray(history) ||
    history.length > 12 ||
    history.some(
      (item) =>
        !item ||
        !['user', 'ai'].includes(item.sender) ||
        typeof item.text !== 'string' ||
        item.text.length > 2000,
    )
  ) {
    response.status(400).json({ error: 'Conversation history is invalid.' });
    return;
  }

  if (!context || typeof context !== 'object' || Array.isArray(context)) {
    response.status(400).json({ error: 'Planner context is invalid.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    response.status(503).json({
      error: 'The AI service is not configured. Add GEMINI_API_KEY to .env.local and restart the server.',
    });
    return;
  }

  const budget = Number(context.budget);
  const plannerContext = {
    budget: Number.isFinite(budget) && budget >= 0 ? budget : undefined,
    availableFrom: typeof context.availableFrom === 'string' ? context.availableFrom : undefined,
    availableUntil: typeof context.availableUntil === 'string' ? context.availableUntil : undefined,
  };
  const conversation = history
    .map(({ sender, text }) => `${sender === 'user' ? 'Traveler' : 'Consultant'}: ${text}`)
    .join('\n');

  try {
    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      contents: [
        'You are HalalPath, a careful Muslim-friendly travel consultant. Answer the traveler naturally and helpfully.',
        'When useful, suggest up to five itinerary activities based on the traveler’s request and planner context.',
        'Use only the requested categories; do not add sightseeing, food, or prayer stops unless relevant to the request.',
        'Do not claim a restaurant is halal-certified or a venue is open now unless the traveler supplied that fact. Clearly advise travelers to confirm halal status, prayer times, opening hours, travel time, and prices.',
        'Never invent precise prices. Use costAmount 0 and costLabel "Check venue" when a reliable estimate is unavailable.',
        'Use the supplied location if present; otherwise assume Osaka, Japan. If uncertain about a venue, do not recommend it.',
        `Planner context: ${JSON.stringify(plannerContext)}`,
        conversation ? `Previous conversation:\n${conversation}` : '',
        `Current request: ${message.trim()}`,
        'Return a concise reply and the requested place/activity suggestions as JSON.',
      ]
        .filter(Boolean)
        .join('\n\n'),
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: allowedCategories,
                  },
                  timeRange: { type: Type.STRING },
                  costLabel: { type: Type.STRING },
                  costAmount: { type: Type.NUMBER },
                  locationName: { type: Type.STRING },
                },
                required: [
                  'title',
                  'description',
                  'category',
                  'timeRange',
                  'costLabel',
                  'costAmount',
                  'locationName',
                ],
              },
            },
          },
          required: ['reply', 'suggestions'],
        },
      },
    });

    if (!result.text) {
      throw new Error('Gemini returned an empty response.');
    }

    const generated = JSON.parse(result.text);
    if (
      typeof generated.reply !== 'string' ||
      !Array.isArray(generated.suggestions) ||
      generated.suggestions.length > 5
    ) {
      throw new Error('Gemini returned an unexpected response shape.');
    }

    const suggestions = generated.suggestions.map((item, index) => {
      if (
        !item ||
        typeof item.title !== 'string' ||
        typeof item.description !== 'string' ||
        !allowedCategories.includes(item.category) ||
        typeof item.timeRange !== 'string' ||
        typeof item.costLabel !== 'string' ||
        !Number.isFinite(item.costAmount) ||
        item.costAmount < 0 ||
        typeof item.locationName !== 'string'
      ) {
        throw new Error('Gemini returned an invalid itinerary suggestion.');
      }

      return {
        id: `ai-${Date.now()}-${index}`,
        title: item.title.slice(0, 160),
        description: item.description.slice(0, 600),
        category: item.category,
        timeRange: item.timeRange.slice(0, 80),
        costLabel: item.costLabel.slice(0, 80),
        costAmount: item.costAmount,
        locationName: item.locationName.slice(0, 160),
      };
    });

    response.json({ reply: generated.reply.slice(0, 3000), suggestions });
  } catch (error) {
    console.error('AI travel consultant request failed:', error);
    response.status(502).json({ error: 'The AI service could not create suggestions. Please try again.' });
  }
});

app.use('/api/foursquare', async (request, response) => {
  const apiKey = process.env.FOURSQUARE_API_KEY || process.env.VITE_FOURSQUARE_API_KEY;
  if (!apiKey) {
    response.status(503).json({ error: 'Foursquare is not configured on this server.' });
    return;
  }

  try {
    const query = new URLSearchParams(request.query);
    const upstream = await fetch(`https://places-api.foursquare.com${request.path}?${query}`, {
      headers: {
        Authorization: 'Bearer ' + apiKey,
        Accept: 'application/json',
        'X-Places-Api-Version': '2025-06-17',
      },
    });
    response.status(upstream.status);
    response.type(upstream.headers.get('content-type') || 'application/json');
    response.send(await upstream.text());

  } catch (error) {
    console.error('Foursquare place search failed:', error);
    response.status(502).json({ error: 'Place search is temporarily unavailable.' });
  }
});

if (isDevelopment) {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(distDirectory));
  app.get('*', (_request, response) => {
    response.sendFile(path.join(distDirectory, 'index.html'));
  });
}

app.listen(port, '0.0.0.0', () => {
  console.log(`HalalPath server listening on http://localhost:${port}`);
});
