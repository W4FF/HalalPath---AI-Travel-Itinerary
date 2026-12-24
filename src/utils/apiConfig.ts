const environment = import.meta.env;

function isLoopbackHost(hostname: string): boolean {
  const normalizedHostname = hostname.toLowerCase();
  return normalizedHostname === 'localhost'
    || normalizedHostname.endsWith('.localhost')
    || /^127(?:\.\d{1,3}){3}$/.test(normalizedHostname)
    || normalizedHostname === '0.0.0.0'
    || normalizedHostname === '::1'
    || normalizedHostname === '[::1]';
}

export function normalizeApiBaseUrl(
  value: string,
  production = environment?.PROD === true,
): string {
  const trimmedValue = value.trim().replace(/\/+$/, '');
  if (!trimmedValue) return '';

  const includesScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmedValue);
  const isBareLoopback = /^(localhost|127(?:\.\d{1,3}){3}|\[::1\])(?::\d+)?(?:\/|$)/i.test(trimmedValue);
  const candidate = includesScheme
    ? trimmedValue
    : `${isBareLoopback ? 'http' : 'https'}://${trimmedValue}`;

  let parsedBaseUrl: URL;
  try {
    parsedBaseUrl = new URL(candidate);
  } catch {
    throw new Error('Enter a valid backend server URL.');
  }

  if (!['http:', 'https:'].includes(parsedBaseUrl.protocol)
    || parsedBaseUrl.username
    || parsedBaseUrl.password
    || parsedBaseUrl.search
    || parsedBaseUrl.hash
  ) {
    throw new Error('Enter a backend URL without credentials, query parameters, or a fragment.');
  }

  if (production && (parsedBaseUrl.protocol !== 'https:' || isLoopbackHost(parsedBaseUrl.hostname))) {
    throw new Error('The production API URL must use the deployed HTTPS backend, not localhost.');
  }

  const basePath = parsedBaseUrl.pathname.replace(/\/+$/, '');
  return `${parsedBaseUrl.origin}${basePath}`;
}

/**
 * Same-origin web deployments use relative API paths. Custom APK or remote
 * backend URLs are normalized so a bare Render hostname still uses HTTPS.
 */
export function getApiUrl(path: string): string {
  const customBaseUrl =
    (environment?.VITE_API_BASE_URL as string | undefined) ||
    (typeof window !== 'undefined' ? localStorage.getItem('API_BASE_URL') : null);
  if (!customBaseUrl?.trim()) return path;

  const base = normalizeApiBaseUrl(customBaseUrl);
  const endpoint = path.startsWith('/') ? path : `/${path}`;
  return `${base}${endpoint}`;
}
