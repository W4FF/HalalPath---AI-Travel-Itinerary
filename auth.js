import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import nodemailer from 'nodemailer';
import { createAppDatabase } from './database.js';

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

function setSessionCookie(response, token, rememberMe, origin) {
  const crossOriginApp = origin === 'https://localhost' || origin === 'capacitor://localhost';
  const sameSite = crossOriginApp ? 'None' : 'Strict';
  const secure = process.env.NODE_ENV === 'production' || crossOriginApp ? '; Secure' : '';
  const maxAge = rememberMe
    ? `; Max-Age=${REMEMBERED_SESSION_DURATION_SECONDS}`
    : '';
  response.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=${sameSite}${maxAge}${secure}`,
  );
}

function clearSessionCookie(response, origin) {
  const crossOriginApp = origin === 'https://localhost' || origin === 'capacitor://localhost';
  const sameSite = crossOriginApp ? 'None' : 'Strict';
  const secure = process.env.NODE_ENV === 'production' || crossOriginApp ? '; Secure' : '';
  response.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=0${secure}`,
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

async function issueSession(database, userId, response, rememberMe = false, origin) {
  const token = randomBytes(32).toString('base64url');
  const duration = rememberMe
    ? REMEMBERED_SESSION_DURATION_SECONDS
    : SESSION_DURATION_SECONDS;
  const expiresAt = Date.now() + duration * 1000;
  await database.query(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    [hashToken(token), userId, expiresAt],
  );
  setSessionCookie(response, token, rememberMe, origin);
}

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function getAuthenticatedUser(database, request) {
  const token = readSessionToken(request);
  if (!token) return null;
  const { rows } = await database.query(`
    SELECT users.id, users.username, users.email, users.avatar_data_url
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `, [hashToken(token), Date.now()]);
  return rows[0] ?? null;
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

export async function registerAuthRoutes(app, rootDirectory) {
  const database = await createAppDatabase(rootDirectory);
  const findUserByEmail = async (email) => {
    const { rows } = await database.query(
      'SELECT id, username, email, password_hash FROM users WHERE email = ?',
      [email],
    );
    return rows[0] ?? null;
  };
  const findSessionUser = async (tokenHash, now) => {
    const { rows } = await database.query(`
    SELECT users.id, users.username, users.email, users.avatar_data_url
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
    `, [tokenHash, now]);
    return rows[0] ?? null;
  };
  const rateLimit = createAuthRateLimiter();

  app.get('/api/auth/session', async (request, response) => {
    try {
      const now = Date.now();
      await database.query('DELETE FROM sessions WHERE expires_at <= ?', [now]);
      const token = readSessionToken(request);
      if (!token) {
        response.json({ user: null });
        return;
      }

      const user = await findSessionUser(hashToken(token), now);
      if (!user) {
        clearSessionCookie(response, request.get('Origin'));
        response.json({ user: null });
        return;
      }
      response.json({ user: publicUser(user) });
    } catch (error) {
      console.error('Account session lookup failed:', error);
      response.status(500).json({ error: 'Your account session could not be checked. Please try again.' });
    }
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
      const token = randomBytes(32).toString('base64url');
      const expiresAt = Date.now() + (
        credentials.rememberMe ? REMEMBERED_SESSION_DURATION_SECONDS : SESSION_DURATION_SECONDS
      ) * 1000;
      await database.transaction([
        {
          sql: 'INSERT INTO users (id, username, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
          parameters: [user.id, user.username, user.email, user.passwordHash, Date.now()],
        },
        {
          sql: 'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
          parameters: [hashToken(token), user.id, expiresAt],
        },
      ]);
      setSessionCookie(response, token, credentials.rememberMe, request.get('Origin'));
      response.status(201).json({ user: publicUser(user) });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && ['23505', 'SQLITE_CONSTRAINT_UNIQUE'].includes(String(error.code))) {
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
      const user = await findUserByEmail(credentials.email);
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

      await issueSession(database, user.id, response, credentials.rememberMe, request.get('Origin'));
      response.json({ user: publicUser(user) });
    } catch (error) {
      console.error('Account login failed:', error);
      response.status(500).json({ error: 'Sign in could not be completed. Please try again.' });
    }
  });

  app.post('/api/auth/logout', async (request, response) => {
    try {
      const token = readSessionToken(request);
      if (token) {
        await database.query('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)]);
      }
      clearSessionCookie(response, request.get('Origin'));
      response.status(204).end();
    } catch (error) {
      console.error('Account logout failed:', error);
      response.status(500).json({ error: 'Sign out could not be completed. Please try again.' });
    }
  });

  app.put('/api/auth/profile/avatar', async (request, response) => {
    try {
      const user = await getAuthenticatedUser(database, request);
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

      await database.query('UPDATE users SET avatar_data_url = ? WHERE id = ?', [avatarDataUrl, user.id]);
      response.json({
        user: publicUser({ ...user, avatar_data_url: avatarDataUrl }),
      });
    } catch (error) {
      console.error('Profile photo update failed:', error);
      response.status(500).json({ error: 'Your profile photo could not be updated. Please try again.' });
    }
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

    const appBaseUrl = process.env.APP_BASE_URL
      || process.env.RENDER_EXTERNAL_URL
      || `http://localhost:${Number(process.env.PORT) || 3000}`;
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

    try {
      const user = await findUserByEmail(email);
      if (user) {
        const token = randomBytes(32).toString('base64url');
        const tokenHash = hashToken(token);
        const expiresAt = Date.now() + PASSWORD_RESET_DURATION_MS;
        await database.transaction([
          {
            sql: 'DELETE FROM password_reset_tokens WHERE user_id = ?',
            parameters: [user.id],
          },
          {
            sql: 'INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
            parameters: [tokenHash, user.id, expiresAt],
          },
        ]);

        resetUrl.searchParams.set('reset', token);

        try {
          await mail.transport.sendMail({
            from: mail.from,
            to: user.email,
            subject: 'Reset your HalalPath password',
            text: `We received a request to reset your HalalPath password. Use this link within 1 hour:\n\n${resetUrl.toString()}\n\nIf you did not request this, you can ignore this email.`,
          });
        } catch (error) {
          await database.query('DELETE FROM password_reset_tokens WHERE token_hash = ?', [tokenHash]);
          console.error('Password reset email delivery failed:', error);
        }
      }
      response.json({ message: PASSWORD_RESET_MESSAGE });
    } catch (error) {
      console.error('Password reset request failed:', error);
      response.status(500).json({ error: 'Your password reset request could not be completed. Please try again.' });
    }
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

    let reset;
    try {
      const result = await database.query(
        'SELECT user_id FROM password_reset_tokens WHERE token_hash = ? AND expires_at > ?',
        [hashToken(token), Date.now()],
      );
      reset = result.rows[0];
    } catch (error) {
      console.error('Password reset token lookup failed:', error);
      response.status(500).json({ error: 'Your password reset could not be completed. Please try again.' });
      return;
    }
    if (!reset) {
      response.status(400).json({ error: 'This password reset link is invalid or has expired.' });
      return;
    }

    try {
      const salt = randomBytes(16);
      const derivedKey = await derivePassword(password, salt);
      const passwordHash = `scrypt$${salt.toString('hex')}$${derivedKey.toString('hex')}`;
      await database.transaction([
        {
          sql: 'UPDATE users SET password_hash = ? WHERE id = ?',
          parameters: [passwordHash, reset.user_id],
        },
        {
          sql: 'DELETE FROM password_reset_tokens WHERE user_id = ?',
          parameters: [reset.user_id],
        },
        {
          sql: 'DELETE FROM sessions WHERE user_id = ?',
          parameters: [reset.user_id],
        },
      ]);
      clearSessionCookie(response, request.get('Origin'));
      response.json({ message: 'Your password has been reset. Sign in with your new password.' });
    } catch (error) {
      console.error('Password reset failed:', error);
      response.status(500).json({ error: 'Your password could not be reset. Please request a new link.' });
    }
  });

  return database;
}
