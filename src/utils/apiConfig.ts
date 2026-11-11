/**
 * Helper to resolve API endpoint URLs.
 * In a standard web browser on the same host, relative paths like '/api/...' work.
 * In an APK or when a custom backend URL is defined (e.g. VITE_API_BASE_URL or stored in localStorage),
 * this prepends the configured server URL.
 */
export function getApiUrl(path: string): string {
  const customBaseUrl =
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
    (typeof window !== 'undefined' ? localStorage.getItem('API_BASE_URL') : null);

  if (customBaseUrl) {
    const base = customBaseUrl.endsWith('/') ? customBaseUrl.slice(0, -1) : customBaseUrl;
    const endpoint = path.startsWith('/') ? path : `/${path}`;
    return `${base}${endpoint}`;
  }

  return path;
}
