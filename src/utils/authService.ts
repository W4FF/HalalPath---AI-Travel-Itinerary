import { AuthUser } from '../types/auth';

interface AuthResponse {
  user?: AuthUser | null;
  error?: string;
}

async function requestAuth(
  path: string,
  body?: Record<string, string>,
): Promise<AuthResponse> {
  const response = await fetch(`/api/auth/${path}`, {
    method: body ? 'POST' : 'GET',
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
  const result = await requestAuth('session');
  if (result.user === undefined) {
    throw new Error('The account service returned an unexpected response.');
  }
  return result.user;
}

export async function signUp(
  username: string,
  email: string,
  password: string,
): Promise<AuthUser> {
  const result = await requestAuth('signup', { username, email, password });
  if (!result.user) throw new Error('The account service returned an unexpected response.');
  return result.user;
}

export async function signIn(email: string, password: string): Promise<AuthUser> {
  const result = await requestAuth('login', { email, password });
  if (!result.user) throw new Error('The account service returned an unexpected response.');
  return result.user;
}

export async function signOut(): Promise<void> {
  await requestAuth('logout', {});
}
