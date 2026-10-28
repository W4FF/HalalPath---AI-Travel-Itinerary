import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const foursquareApiKey = env.FOURSQUARE_API_KEY || env.VITE_FOURSQUARE_API_KEY;
  const foursquareProxy = {
    target: 'https://places-api.foursquare.com',
    changeOrigin: true,
    rewrite: (requestPath: string) => requestPath.replace(/^\/api\/foursquare/, ''),
    headers: {
      ...(foursquareApiKey ? { Authorization: 'Bearer ' + foursquareApiKey } : {}),
      Accept: 'application/json',
      'X-Places-Api-Version': '2025-06-17',
    },
  };

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/api/foursquare': foursquareProxy,
      },
    },
    preview: {
      proxy: {
        '/api/foursquare': foursquareProxy,
      },
    },
  };
});
