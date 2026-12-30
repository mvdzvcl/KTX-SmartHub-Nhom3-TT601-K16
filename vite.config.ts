import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const portal =
  process.env.VITE_APP_PORTAL === 'student'
    ? 'student'
    : process.env.VITE_APP_PORTAL === 'admin'
      ? 'admin'
      : 'all';

const outDir =
  process.env.VITE_OUT_DIR ||
  (portal === 'student'
    ? 'dist-student'
    : portal === 'admin'
      ? 'dist-admin'
      : 'dist');

export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.VITE_APP_PORTAL': JSON.stringify(portal),
  },
  server: {
    port: portal === 'student' ? 5174 : portal === 'admin' ? 5175 : 5173,
    open: false,
  },
  build: {
    outDir,
    emptyOutDir: true,
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('three') || id.includes('@designcodeio/threeui')) {
            return 'vendor-3d';
          }
          if (id.includes('recharts') || id.includes('d3-')) {
            return 'vendor-charts';
          }
          if (id.includes('framer-motion')) {
            return 'vendor-motion';
          }
          if (id.includes('animejs')) {
            return 'vendor-anime';
          }
          if (id.includes('@supabase')) {
            return 'vendor-supabase';
          }
          if (id.includes('lucide-react')) {
            return 'vendor-icons';
          }
          return 'vendor-core';
        },
      },
    },
  },
});
