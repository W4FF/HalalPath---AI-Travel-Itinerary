import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createAppDatabase } from '../database.js';
import { registerItineraryShareRoutes } from '../shareRoutes.js';

test('creates and retrieves a validated public itinerary snapshot with budget summary', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'halalpath-share-test-'));
  const previousDatabasePath = process.env.HALALPATH_DB_PATH;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousRender = process.env.RENDER;
  delete process.env.DATABASE_URL;
  delete process.env.RENDER;
  process.env.HALALPATH_DB_PATH = path.join(directory, 'shares.sqlite');
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  const database = await createAppDatabase(directory);
  registerItineraryShareRoutes(app, database);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const invalidResponse = await fetch(`${baseUrl}/api/itinerary-shares`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination: 'Osaka', budget: {} }),
    });
    assert.equal(invalidResponse.status, 400);

    const snapshot = {
      destination: 'Osaka',
      startDate: '2026-04-05',
      endDate: '2026-04-07',
      activities: [{
        id: 'stop-1',
        title: 'Castle',
        timeRange: '09:00 - 10:00',
        description: 'Visit the castle.',
        category: 'Sightseeing',
        costLabel: '¥1,000',
        costAmount: 1000,
        dayNumber: 1,
        privateField: 'must not be shared',
      }],
      transitOrigins: { 1: { name: 'Hotel', latitude: 34.7, longitude: 135.5 } },
      budget: {
        planned: { Food: 12000, 'Public transport': 5000, Shopping: 2000, 'Entry ticket': 3000 },
        spent: { Food: 1500, 'Public transport': 600, Shopping: 0, 'Entry ticket': 0 },
      },
      expenses: [{ title: 'private expense details' }],
    };
    const createResponse = await fetch(`${baseUrl}/api/itinerary-shares`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(snapshot),
    });
    assert.equal(createResponse.status, 201);
    const created = await createResponse.json();
    assert.match(created.id, /^[A-Za-z0-9_-]{43}$/);

    const getResponse = await fetch(`${baseUrl}/api/itinerary-shares/${created.id}`);
    assert.equal(getResponse.status, 200);
    const shared = await getResponse.json();
    assert.equal(shared.budget.planned.Food, 12000);
    assert.equal(shared.budget.spent['Public transport'], 600);
    assert.equal('expenses' in shared, false);
    assert.equal('privateField' in shared.activities[0], false);
    assert.equal(shared.transitOrigins['1'].name, 'Hotel');

    const invalidIdResponse = await fetch(`${baseUrl}/api/itinerary-shares/not-a-share-token`);
    assert.equal(invalidIdResponse.status, 404);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    await database.close();
    if (previousDatabasePath === undefined) delete process.env.HALALPATH_DB_PATH;
    else process.env.HALALPATH_DB_PATH = previousDatabasePath;
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousRender === undefined) delete process.env.RENDER;
    else process.env.RENDER = previousRender;
    rmSync(directory, { recursive: true, force: true });
  }
});
