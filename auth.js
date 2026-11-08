import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import nodemailer from 'nodemailer';

const scrypt = promisify(scryptCallback);
const SESSION_DURATION_SECONDS = 60 * 60 * 12;
const REMEMBERED_SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30;
const PASSWORD_RESET_DURATION_MS = 60 * 60 * 1000;
const SESSION_COOKIE_NAME = 'halalpath_session';
const AUTH_REQUEST_LIMIT = 12;
const AUTH_WINDOW_MS = 60_000;
const MAX_AVATAR_BYTES = 512 * 1024;
const PASSWORD_RESET_MESSAGE = 'If an account exists for that email, a password reset link will be sent shortly.';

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

function setSessionCookie(response, token, rememberMe) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const maxAge = rememberMe
    ? `; Max-Age=${REMEMBERED_SESSION_DURATION_SECONDS}`
    : '';
  response.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict${maxAge}${secure}`,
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
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    avatarDataUrl: user.avatar_data_url ?? null,
  };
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

  return { email, password, username, rememberMe: body.rememberMe === true };
}

function issueSession(database, userId, response, rememberMe = false) {
  const token = randomBytes(32).toString('base64url');
  const duration = rememberMe
    ? REMEMBERED_SESSION_DURATION_SECONDS
    : SESSION_DURATION_SECONDS;
  const expiresAt = Date.now() + duration * 1000;
  database.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .run(hashToken(token), userId, expiresAt);
  setSessionCookie(response, token, rememberMe);
}

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getAuthenticatedUser(database, request) {
  const token = readSessionToken(request);
  if (!token) return null;
  return database.prepare(`
    SELECT users.id, users.username, users.email, users.avatar_data_url
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `).get(hashToken(token), Date.now());
}

function getMailTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.SMTP_FROM;
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !from) {
    return null;
  }

  const hasSmtpUser = Boolean(process.env.SMTP_USER);
  const hasSmtpPassword = Boolean(process.env.SMTP_PASSWORD);
  if (hasSmtpUser !== hasSmtpPassword) return null;

  const auth = hasSmtpUser && hasSmtpPassword
    ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
    : undefined;
  return {
    from,
    transport: nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === 'true',
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
      ...(auth ? { auth } : {}),
    }),
  };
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
      avatar_data_url TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS password_reset_expiry ON password_reset_tokens(expires_at);
  `);
  const userColumns = database.pragma('table_info(users)');
  if (!userColumns.some((column) => column.name === 'avatar_data_url')) {
    database.exec('ALTER TABLE users ADD COLUMN avatar_data_url TEXT');
  }

  const findUserByEmail = database.prepare(
    'SELECT id, username, email, password_hash FROM users WHERE email = ?',
  );
  const findSessionUser = database.prepare(`
    SELECT users.id, users.username, users.email, users.avatar_data_url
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
        issueSession(database, user.id, response, credentials.rememberMe);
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

      issueSession(database, user.id, response, credentials.rememberMe);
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

  app.put('/api/auth/profile/avatar', (request, response) => {
    const user = getAuthenticatedUser(database, request);
    if (!user) {
      response.status(401).json({ error: 'Sign in to update your profile photo.' });
      return;
    }

    const { avatarDataUrl } = request.body ?? {};
    if (avatarDataUrl !== null && (
      typeof avatarDataUrl !== 'string'
      || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(avatarDataUrl)
      || Buffer.byteLength(avatarDataUrl.slice(avatarDataUrl.indexOf(',') + 1), 'base64') > MAX_AVATAR_BYTES
    )) {
      response.status(400).json({ error: 'Choose a JPEG, PNG, or WebP image smaller than 512 KB.' });
      return;
    }

    database.prepare('UPDATE users SET avatar_data_url = ? WHERE id = ?')
      .run(avatarDataUrl, user.id);
    response.json({
      user: publicUser({ ...user, avatar_data_url: avatarDataUrl }),
    });
  });

  app.post('/api/auth/password/forgot', rateLimit, async (request, response) => {
    const email = typeof request.body?.email === 'string'
      ? request.body.email.trim().toLowerCase()
      : '';
    if (!isValidEmail(email)) {
      response.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    const mail = getMailTransport();
    if (!mail) {
      response.status(503).json({
        error: 'Password recovery is not configured. Set SMTP_HOST, SMTP_PORT, and SMTP_FROM on the server.',
      });
      return;
    }

    const appBaseUrl = process.env.APP_BASE_URL || `http://localhost:${port}`;
    let resetUrl;
    try {
      resetUrl = new URL('/', appBaseUrl);
      if (
        !['http:', 'https:'].includes(resetUrl.protocol)
        || (process.env.NODE_ENV === 'production' && resetUrl.protocol !== 'https:')
      ) {
        throw new Error('APP_BASE_URL must use HTTPS in production.');
      }
    } catch (error) {
      console.error('Password reset URL configuration is invalid:', error);
      response.status(503).json({
        error: 'Password recovery is not available because APP_BASE_URL is not configured correctly.',
      });
      return;
    }

    const user = findUserByEmail.get(email);
    if (user) {
      const token = randomBytes(32).toString('base64url');
      const tokenHash = hashToken(token);
      const expiresAt = Date.now() + PASSWORD_RESET_DURATION_MS;
      database.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').run(user.id);
      database.prepare(
        'INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
      ).run(tokenHash, user.id, expiresAt);

      resetUrl.searchParams.set('reset', token);

      try {
        await mail.transport.sendMail({
          from: mail.from,
          to: user.email,
          subject: 'Reset your HalalPath password',
          text: `We received a request to reset your HalalPath password. Use this link within 1 hour:\n\n${resetUrl.toString()}\n\nIf you did not request this, you can ignore this email.`,
        });
      } catch (error) {
        database.prepare('DELETE FROM password_reset_tokens WHERE token_hash = ?').run(tokenHash);
        console.error('Password reset email delivery failed:', error);
      }
    }

    response.json({ message: PASSWORD_RESET_MESSAGE });
  });

  app.post('/api/auth/password/reset', rateLimit, async (request, response) => {
    const token = typeof request.body?.token === 'string' ? request.body.token : '';
    const password = typeof request.body?.password === 'string' ? request.body.password : '';
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      response.status(400).json({ error: 'This password reset link is invalid or has expired.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      response.status(400).json({ error: 'Your password must be between 8 and 128 characters.' });
      return;
    }

    const reset = database.prepare(
      'SELECT user_id FROM password_reset_tokens WHERE token_hash = ? AND expires_at > ?',
    ).get(hashToken(token), Date.now());
    if (!reset) {
      response.status(400).json({ error: 'This password reset link is invalid or has expired.' });
      return;
    }

    try {
      const salt = randomBytes(16);
      const derivedKey = await derivePassword(password, salt);
      const passwordHash = `scrypt$${salt.toString('hex')}$${derivedKey.toString('hex')}`;
      const resetPassword = database.transaction(() => {
        database.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
          .run(passwordHash, reset.user_id);
        database.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?').run(reset.user_id);
        database.prepare('DELETE FROM sessions WHERE user_id = ?').run(reset.user_id);
      });
      resetPassword();
      clearSessionCookie(response);
      response.json({ message: 'Your password has been reset. Sign in with your new password.' });
    } catch (error) {
      console.error('Password reset failed:', error);
      response.status(500).json({ error: 'Your password could not be reset. Please request a new link.' });
    }
  });

  return () => database.close();
}
