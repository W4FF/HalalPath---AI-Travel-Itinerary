import assert from 'node:assert/strict';
import test from 'node:test';
import { Activity, BudgetPlan, Expense } from '../src/types';
import {
  createEmailShareUrl,
  createItineraryShareMessage,
  createSharedBudgetSummary,
  createTelegramShareUrl,
  createWhatsAppShareUrl,
  formatYen,
  getBudgetTotal,
  isItineraryShareSnapshot,
  ItineraryShareSnapshot,
} from '../src/utils/itineraryShare';

const plannedBudget: BudgetPlan = {
  Food: 12_000,
  'Public transport': 5_000,
  Shopping: 2_000,
  'Entry ticket': 3_000,
};

const expenses: Expense[] = [
  { id: 'food-1', title: 'Lunch', category: 'Food', amount: 1_500, time: '12:00' },
  { id: 'food-2', title: 'Dinner', category: 'Food', amount: 2_500, time: '18:00' },
  { id: 'train-1', title: 'Train', category: 'Public transport', amount: 600, time: '10:00' },
];

const snapshot: ItineraryShareSnapshot = {
  destination: 'Osaka & Kyoto',
  startDate: '2026-04-05',
  endDate: '2026-04-07',
  activities: [] as Activity[],
  transitOrigins: {},
  budget: createSharedBudgetSummary(plannedBudget, expenses),
};

test('shares planned limits and aggregates spending by category without expense details', () => {
  const budget = createSharedBudgetSummary(plannedBudget, expenses);
  assert.equal(getBudgetTotal(budget.planned), 22_000);
  assert.equal(getBudgetTotal(budget.spent), 4_600);
  assert.deepEqual(budget.spent, {
    Food: 4_000,
    'Public transport': 600,
    Shopping: 0,
    'Entry ticket': 0,
  });
  assert.equal('expenses' in budget, false);
});

test('formats share actions with a safely encoded itinerary link and budget summary', () => {
  const shareUrl = 'https://halalpath.example/share/a_random_share_id';
  const message = createItineraryShareMessage(snapshot);
  assert.match(message, /Osaka & Kyoto/);
  assert.ok(message.includes(formatYen(22_000)));
  assert.ok(message.includes(formatYen(4_600)));

  const whatsapp = new URL(createWhatsAppShareUrl(message, shareUrl));
  assert.equal(whatsapp.hostname, 'wa.me');
  assert.match(whatsapp.searchParams.get('text') ?? '', /https:\/\/halalpath\.example\/share\/a_random_share_id/);

  const telegram = new URL(createTelegramShareUrl(message, shareUrl));
  assert.equal(telegram.hostname, 't.me');
  assert.equal(telegram.searchParams.get('url'), shareUrl);
  assert.ok((telegram.searchParams.get('text') ?? '').includes(formatYen(22_000)));

  const email = new URL(createEmailShareUrl(message, shareUrl, snapshot.destination));
  assert.equal(email.protocol, 'mailto:');
  assert.match(email.searchParams.get('subject') ?? '', /Osaka & Kyoto/);
  assert.match(email.searchParams.get('body') ?? '', /https:\/\/halalpath\.example\/share\/a_random_share_id/);
});

test('rejects malformed shared itinerary responses before rendering them', () => {
  assert.equal(isItineraryShareSnapshot(snapshot), true);
  assert.equal(isItineraryShareSnapshot({ ...snapshot, startDate: '2026-02-31' }), false);
  assert.equal(isItineraryShareSnapshot({
    ...snapshot,
    activities: [{
      id: 'stop-1',
      title: 'Castle',
      timeRange: '09:00 - 10:00',
      description: 'Visit the castle.',
      category: 'Unknown',
      costLabel: '¥1,000',
      costAmount: 1000,
    }],
  }), false);
});
