import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.halalpath.app',
  appName: 'HalalPath',
  webDir: 'dist',
  server: {
    url: 'http://192.168.0.2:3000',
    androidScheme: 'https',
    cleartext: true
  }
};

export default config;
