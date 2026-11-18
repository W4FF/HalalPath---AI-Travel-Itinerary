import { AuthUser } from '../types/auth';
import { getApiUrl } from './apiConfig';

interface AuthResponse {
  user?: AuthUser | null;
  error?: string;
  message?: string;
}

async function requestAuth(
  path: string,
  body?: Record<string, string | boolean | null>,
  method?: 'POST' | 'PUT',
): Promise<AuthResponse> {
  const response = await fetch(getApiUrl(`/api/auth/${path}`), {
    method: body ? method ?? 'POST' : 'GET',
    credentials: 'include',
    headers: body
      ? { 'Content-Type': 'application/json', Accept: 'application/json' }
      : { Accept: 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  if (response.status === 204) return {};

  let result: AuthResponse;
  try {
    result = (await response.json()) as AuthResponse;
  } catch {
    throw new Error('The account service returned an unexpected response.');
  }

  if (!response.ok) {
    throw new Error(result.error || 'The account request could not be completed.');
  }

  return result;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const result = await requestAuth('session');
    return result.user ?? null;
  } catch {
    // When offline, running in standalone APK, or server unreachable, gracefully return null
    return null;
  }
}

export async function signUp(
  username: string,
  email: string,
  password: string,
  rememberMe: boolean,
): Promise<AuthUser> {
  const result = await requestAuth('signup', { username, email, password, rememberMe });
  if (!result.user) throw new Error('The account service returned an unexpected response.');
  return result.user;
}

export async function signIn(
  email: string,
  password: string,
  rememberMe: boolean,
): Promise<AuthUser> {
  const result = await requestAuth('login', { email, password, rememberMe });
  if (!result.user) throw new Error('The account service returned an unexpected response.');
  return result.user;
}

export async function requestPasswordReset(email: string): Promise<string> {
  const result = await requestAuth('password/forgot', { email });
  if (!result.message) throw new Error('The account service returned an unexpected response.');
  return result.message;
}

export async function resetPassword(token: string, password: string): Promise<string> {
  const result = await requestAuth('password/reset', { token, password });
  if (!result.message) throw new Error('The account service returned an unexpected response.');
  return result.message;
}

export async function updateAvatar(avatarDataUrl: string | null): Promise<AuthUser> {
  const result = await requestAuth('profile/avatar', { avatarDataUrl }, 'PUT');
  if (!result.user) throw new Error('The account service returned an unexpected response.');
  return result.user;
}

export async function signOut(): Promise<void> {
  await requestAuth('logout', {});
}
