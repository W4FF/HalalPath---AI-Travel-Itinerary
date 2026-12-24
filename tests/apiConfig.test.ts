import assert from 'node:assert/strict';
import test from 'node:test';
import { getApiUrl, normalizeApiBaseUrl } from '../src/utils/apiConfig';

test('normalizes a bare Render host to HTTPS', () => {
  assert.equal(
    normalizeApiBaseUrl('halalpath.onrender.com'),
    'https://halalpath.onrender.com',
  );
});

test('normalizes a bare local development host to HTTP', () => {
  assert.equal(
    normalizeApiBaseUrl('localhost:10000'),
    'http://localhost:10000',
  );
});

test('builds API endpoint URLs from a saved bare Render host', () => {
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key: string) => key === 'API_BASE_URL' ? 'halalpath.onrender.com' : null },
  });

  try {
    assert.equal(getApiUrl('/api/ai/chat'), 'https://halalpath.onrender.com/api/ai/chat');
  } finally {
    if (windowDescriptor) Object.defineProperty(globalThis, 'window', windowDescriptor);
    else Reflect.deleteProperty(globalThis, 'window');
    if (storageDescriptor) Object.defineProperty(globalThis, 'localStorage', storageDescriptor);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('production custom API URLs require a deployed HTTPS host', () => {
  assert.equal(
    normalizeApiBaseUrl('https://halalpath.onrender.com', true),
    'https://halalpath.onrender.com',
  );
  assert.throws(
    () => normalizeApiBaseUrl('http://localhost:10000', true),
    /deployed HTTPS backend/,
  );
});
