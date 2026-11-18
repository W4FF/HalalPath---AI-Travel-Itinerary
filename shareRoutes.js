import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const SHARE_ID_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const ACTIVITY_CATEGORIES = new Set(['Sightseeing', 'Halal Food', 'Dining', 'Prayer', 'Transit']);
const BUDGET_CATEGORIES = ['Food', 'Public transport', 'Shopping', 'Entry ticket'];
const SHARE_LIMIT = 20;
const SHARE_WINDOW_MS = 60_000;

function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isBoundedString(value, maximum, allowEmpty = false) {
  return typeof value === 'string'
    && value.length <= maximum
    && (allowEmpty || value.trim().length > 0);
}

function normalizeActivity(activity) {
  if (
    typeof activity !== 'object'
    || activity === null
    || !isBoundedString(activity.id, 100)
    || !isBoundedString(activity.title, 160)
    || !isBoundedString(activity.timeRange, 80, true)
    || !isBoundedString(activity.description, 1200, true)
    || !ACTIVITY_CATEGORIES.has(activity.category)
    || !isBoundedString(activity.costLabel, 80, true)
    || typeof activity.costAmount !== 'number'
    || !Number.isFinite(activity.costAmount)
    || activity.costAmount < 0
    || activity.costAmount > 1_000_000_000
    || (activity.dayNumber !== undefined && (!Number.isInteger(activity.dayNumber) || activity.dayNumber < 1 || activity.dayNumber > 365))
    || (activity.locationName !== undefined && !isBoundedString(activity.locationName, 240, true))
  ) return null;

  return {
    id: activity.id,
    title: activity.title,
    timeRange: activity.timeRange,
    description: activity.description,
    category: activity.category,
    costLabel: activity.costLabel,
    costAmount: activity.costAmount,
    ...(activity.dayNumber === undefined ? {} : { dayNumber: activity.dayNumber }),
    ...(activity.locationName === undefined ? {} : { locationName: activity.locationName }),
  };
}

function normalizeTransitOrigins(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const normalized = {};
  for (const [day, origin] of Object.entries(value)) {
    if (!/^[1-9]\d*$/.test(day) || Number(day) > 365 || typeof origin !== 'object' || origin === null) return null;
    if (
      !isBoundedString(origin.name, 240, true)
      || (origin.latitude !== undefined && (typeof origin.latitude !== 'number' || !Number.isFinite(origin.latitude) || origin.latitude < -90 || origin.latitude > 90))
      || (origin.longitude !== undefined && (typeof origin.longitude !== 'number' || !Number.isFinite(origin.longitude) || origin.longitude < -180 || origin.longitude > 180))
    ) return null;
    normalized[day] = {
      name: origin.name,
      ...(origin.latitude === undefined ? {} : { latitude: origin.latitude }),
      ...(origin.longitude === undefined ? {} : { longitude: origin.longitude }),
    };
  }
  return normalized;
}

function normalizeBudget(value) {
  if (typeof value !== 'object' || value === null) return null;
  const normalizePlan = (plan) => {
    if (typeof plan !== 'object' || plan === null || Array.isArray(plan)) return null;
    const result = {};
    for (const category of BUDGET_CATEGORIES) {
      const amount = plan[category];
      if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000) return null;
      result[category] = amount;
    }
    return result;
  };
  const planned = normalizePlan(value.planned);
  const spent = normalizePlan(value.spent);
  return planned && spent ? { planned, spent } : null;
}

export function normalizeItineraryShareSnapshot(value) {
  if (
    typeof value !== 'object'
    || value === null
    || !isBoundedString(value.destination, 120)
    || !isValidDateString(value.startDate)
    || !isValidDateString(value.endDate)
    || value.endDate < value.startDate
    || !Array.isArray(value.activities)
    || value.activities.length > 200
  ) return null;

  const activities = value.activities.map(normalizeActivity);
  const transitOrigins = normalizeTransitOrigins(value.transitOrigins);
  const budget = normalizeBudget(value.budget);
  if (activities.some((activity) => activity === null) || !transitOrigins || !budget) return null;

  return {
    destination: value.destination.trim(),
    startDate: value.startDate,
    endDate: value.endDate,
    activities,
    transitOrigins,
    budget,
  };
}

function createShareRateLimiter() {
  const requestsByIp = new Map();
  return (request, response, next) => {
    const now = Date.now();
    const recent = (requestsByIp.get(request.ip) ?? []).filter((timestamp) => timestamp > now - SHARE_WINDOW_MS);
    if (recent.length >= SHARE_LIMIT) {
      response.status(429).json({ error: 'Too many share links were created. Please wait a minute and try again.' });
      return;
    }
    recent.push(now);
    requestsByIp.set(request.ip, recent);
    next();
  };
}

export function registerItineraryShareRoutes(app, rootDirectory) {
  const databasePath = process.env.HALALPATH_DB_PATH
    ? path.resolve(process.env.HALALPATH_DB_PATH)
    : path.join(rootDirectory, 'data', 'halalpath.sqlite');
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  const database = new Database(databasePath);
  database.pragma('journal_mode = WAL');
  database.exec(`
    CREATE TABLE IF NOT EXISTS itinerary_shares (
      id TEXT PRIMARY KEY,
      snapshot_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS itinerary_shares_created_at ON itinerary_shares(created_at);
  `);
  const createShare = database.prepare(
    'INSERT INTO itinerary_shares (id, snapshot_json, created_at) VALUES (?, ?, ?)',
  );
  const findShare = database.prepare('SELECT snapshot_json FROM itinerary_shares WHERE id = ?');
  const limitCreation = createShareRateLimiter();

  app.post('/api/itinerary-shares', limitCreation, (request, response) => {
    const snapshot = normalizeItineraryShareSnapshot(request.body);
    if (!snapshot) {
      response.status(400).json({ error: 'The itinerary or budget summary is incomplete or invalid.' });
      return;
    }
    const snapshotJson = JSON.stringify(snapshot);
    if (Buffer.byteLength(snapshotJson, 'utf8') > 200_000) {
      response.status(413).json({ error: 'This itinerary is too large to share. Remove some itinerary details and try again.' });
      return;
    }

    try {
      const id = randomBytes(32).toString('base64url');
      createShare.run(id, snapshotJson, Date.now());
      response.status(201).json({ id });
    } catch (error) {
      console.error('Failed to store itinerary share:', error);
      response.status(500).json({ error: 'The itinerary share could not be created. Please try again.' });
    }
  });

  app.get('/api/itinerary-shares/:id', (request, response) => {
    if (!SHARE_ID_PATTERN.test(request.params.id)) {
      response.status(404).json({ error: 'This itinerary share link is invalid or no longer available.' });
      return;
    }
    try {
      const row = findShare.get(request.params.id);
      if (!row) {
        response.status(404).json({ error: 'This itinerary share link is invalid or no longer available.' });
        return;
      }
      response.json(JSON.parse(row.snapshot_json));
    } catch (error) {
      console.error('Failed to load itinerary share:', error);
      response.status(500).json({ error: 'The shared itinerary could not be loaded. Please try again.' });
    }
  });
  return database;
}
