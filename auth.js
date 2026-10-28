import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const scrypt = promisify(scryptCallback);
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7;
const SESSION_COOKIE_NAME = 'halalpath_session';
const AUTH_REQUEST_LIMIT = 12;
const AUTH_WINDOW_MS = 60_000;

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function readSessionToken(request) {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return null;

  const token = cookieHeader
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${SESSION_COOKIE_NAME}=`))
    ?.slice(SESSION_COOKIE_NAME.length + 1);

  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

function setSessionCookie(response, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  response.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DURATION_SECONDS}${secure}`,
  );
}

function clearSessionCookie(response) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  response.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`,
  );
}

function publicUser(user) {
  return { id: user.id, username: user.username, email: user.email };
}

function createAuthRateLimiter() {
  const requestCounts = new Map();
  return (request, response, next) => {
    const now = Date.now();
    const recentRequests = (requestCounts.get(request.ip) ?? [])
      .filter((timestamp) => timestamp > now - AUTH_WINDOW_MS);

    if (recentRequests.length >= AUTH_REQUEST_LIMIT) {
      response.status(429).json({ error: 'Too many account attempts. Please wait a minute and try again.' });
      return;
    }

    recentRequests.push(now);
    requestCounts.set(request.ip, recentRequests);
    next();
  };
}

async function derivePassword(password, salt) {
  return scrypt(password, salt, 64);
}

function validateCredentials(request, response, mode) {
  const body = request.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    response.status(400).json({ error: 'Enter your account details and try again.' });
    return null;
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const username = typeof body.username === 'string' ? body.username.trim() : '';

  if (mode === 'signup' && (!username || username.length < 2 || username.length > 40 || !/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(username))) {
    response.status(400).json({ error: 'Choose a username of 2–40 letters, numbers, spaces, dots, underscores, or hyphens.' });
    return null;
  }

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    response.status(400).json({ error: 'Enter a valid email address.' });
    return null;
  }

  if (password.length < 8 || password.length > 128) {
    response.status(400).json({ error: 'Your password must be between 8 and 128 characters.' });
    return null;
  }

  return { email, password, username };
}

function issueSession(database, userId, response) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + SESSION_DURATION_SECONDS * 1000;
  database.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .run(hashToken(token), userId, expiresAt);
  setSessionCookie(response, token);
}

export function registerAuthRoutes(app, rootDirectory) {
  const databasePath = process.env.HALALPATH_DB_PATH
    ? path.resolve(process.env.HALALPATH_DB_PATH)
    : path.join(rootDirectory, 'data', 'halalpath.sqlite');
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });

  const database = new Database(databasePath);
  database.pragma('journal_mode = WAL');
  database.pragma('foreign_keys = ON');
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL COLLATE NOCASE UNIQUE,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
  `);

  const findUserByEmail = database.prepare(
    'SELECT id, username, email, password_hash FROM users WHERE email = ?',
  );
  const findSessionUser = database.prepare(`
    SELECT users.id, users.username, users.email
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `);
  const rateLimit = createAuthRateLimiter();

  app.get('/api/auth/session', (request, response) => {
    const now = Date.now();
    database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
    const token = readSessionToken(request);
    if (!token) {
      response.json({ user: null });
      return;
    }

    const user = findSessionUser.get(hashToken(token), now);
    if (!user) {
      clearSessionCookie(response);
      response.json({ user: null });
      return;
    }
    response.json({ user: publicUser(user) });
  });

  app.post('/api/auth/signup', rateLimit, async (request, response) => {
    const credentials = validateCredentials(request, response, 'signup');
    if (!credentials) return;

    try {
      const salt = randomBytes(16);
      const derivedKey = await derivePassword(credentials.password, salt);
      const user = {
        id: randomUUID(),
        username: credentials.username,
        email: credentials.email,
        passwordHash: `scrypt$${salt.toString('hex')}$${derivedKey.toString('hex')}`,
      };
      const createAccountAndSession = database.transaction(() => {
        database.prepare(
          'INSERT INTO users (id, username, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
        ).run(user.id, user.username, user.email, user.passwordHash, Date.now());
        issueSession(database, user.id, response);
      });
      createAccountAndSession();
      response.status(201).json({ user: publicUser(user) });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        response.status(409).json({ error: 'That username or email is already in use.' });
        return;
      }
      console.error('Account signup failed:', error);
      response.status(500).json({ error: 'Your account could not be created. Please try again.' });
    }
  });

  app.post('/api/auth/login', rateLimit, async (request, response) => {
    const credentials = validateCredentials(request, response, 'login');
    if (!credentials) return;

    try {
      const user = findUserByEmail.get(credentials.email);
      if (!user) {
        await derivePassword(credentials.password, randomBytes(16));
        response.status(401).json({ error: 'Email or password is incorrect.' });
        return;
      }

      const [, saltHex, storedKeyHex] = user.password_hash.split('$');
      const storedKey = Buffer.from(storedKeyHex, 'hex');
      const submittedKey = await derivePassword(credentials.password, Buffer.from(saltHex, 'hex'));
      if (
        storedKey.length !== submittedKey.length ||
        !timingSafeEqual(storedKey, submittedKey)
      ) {
        response.status(401).json({ error: 'Email or password is incorrect.' });
        return;
      }

      issueSession(database, user.id, response);
      response.json({ user: publicUser(user) });
    } catch (error) {
      console.error('Account login failed:', error);
      response.status(500).json({ error: 'Sign in could not be completed. Please try again.' });
    }
  });

  app.post('/api/auth/logout', (request, response) => {
    const token = readSessionToken(request);
    if (token) {
      database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    }
    clearSessionCookie(response);
    response.status(204).end();
  });

  return () => database.close();
}
