import type { CapacitorConfig } from '@capacitor/cli';

const portal =
  process.env.VITE_APP_PORTAL === 'student'
    ? 'student'
    : process.env.VITE_APP_PORTAL === 'admin'
      ? 'admin'
      : 'all';

const isAdmin = portal === 'admin';
const webDir =
  portal === 'student' ? 'dist-student' : portal === 'admin' ? 'dist-admin' : 'dist';

const config: CapacitorConfig = {
  appId: isAdmin ? 'vn.tt601k16.ktxadmin' : 'vn.tt601k16.ktxsmarthub',
  appName: isAdmin ? 'KTX Admin' : 'KTX SmartHub',
  webDir,
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: isAdmin ? '#0e102c' : '#0b1533',
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: isAdmin ? '#0e102c' : '#0b1533',
    },
  },
};

export default config;
