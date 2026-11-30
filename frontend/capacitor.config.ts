import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.shecare.app',
  appName: 'SheCare',
  webDir: 'dist/shecare-frontend/browser',
  server: {
    androidScheme: 'http',
    cleartext: true
  },
  plugins: {
    Geolocation: {},
    Preferences: {}
  }
};

export default config;
