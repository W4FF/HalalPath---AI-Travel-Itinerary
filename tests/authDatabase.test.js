import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { registerAuthRoutes } from '../auth.js';

test('preserves signup, session, login, and logout with the local SQLite adapter', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'halalpath-auth-test-'));
  const previousDatabasePath = process.env.HALALPATH_DB_PATH;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousDatabaseSsl = process.env.DATABASE_SSL;
  const previousRender = process.env.RENDER;
  delete process.env.DATABASE_URL;
  delete process.env.DATABASE_SSL;
  delete process.env.RENDER;
  process.env.HALALPATH_DB_PATH = path.join(directory, 'auth.sqlite');

  const app = express();
  app.use(express.json({ limit: '1mb' }));
  const database = await registerAuthRoutes(app, directory);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const signupResponse = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Test Traveler',
        email: 'traveler@example.com',
        password: 'secure-password-1',
        rememberMe: false,
      }),
    });
    assert.equal(signupResponse.status, 201);
    const signup = await signupResponse.json();
    assert.equal(signup.user.email, 'traveler@example.com');
    const signupCookie = signupResponse.headers.get('set-cookie');
    assert.ok(signupCookie);
    const cookie = signupCookie.split(';', 1)[0];

    const sessionResponse = await fetch(`${baseUrl}/api/auth/session`, {
      headers: { Cookie: cookie },
    });
    assert.equal((await sessionResponse.json()).user.username, 'Test Traveler');

    const duplicateResponse = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Another Traveler',
        email: 'traveler@example.com',
        password: 'secure-password-2',
        rememberMe: false,
      }),
    });
    assert.equal(duplicateResponse.status, 409);

    const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'traveler@example.com',
        password: 'secure-password-1',
        rememberMe: false,
      }),
    });
    assert.equal(loginResponse.status, 200);

    const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(logoutResponse.status, 204);
    const signedOutSession = await fetch(`${baseUrl}/api/auth/session`, {
      headers: { Cookie: cookie },
    });
    assert.equal((await signedOutSession.json()).user, null);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    await database.close();
    if (previousDatabasePath === undefined) delete process.env.HALALPATH_DB_PATH;
    else process.env.HALALPATH_DB_PATH = previousDatabasePath;
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousDatabaseSsl === undefined) delete process.env.DATABASE_SSL;
    else process.env.DATABASE_SSL = previousDatabaseSsl;
    if (previousRender === undefined) delete process.env.RENDER;
    else process.env.RENDER = previousRender;
    rmSync(directory, { recursive: true, force: true });
  }
});
