import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.visiona.app',
  appName: 'Visiona',
  webDir: 'dist',
  plugins: {
    CapacitorUpdater: {
      autoUpdate: false,
      autoDeletePrevious: true,
    },
  },
};

export default config;
