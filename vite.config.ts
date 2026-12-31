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

const DEV_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};

// Production-parity CSP without upgrade-insecure-requests so local HTTP preview (127.0.0.1) works.
const PREVIEW_CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "connect-src 'self' data: blob: https://*.supabase.co wss://*.supabase.co https://fonts.googleapis.com https://fonts.gstatic.com",
].join('; ');

const PREVIEW_SECURITY_HEADERS: Record<string, string> = {
  ...DEV_SECURITY_HEADERS,
  'Cross-Origin-Opener-Policy': 'same-origin',
  'X-XSS-Protection': '0',
  'Content-Security-Policy': PREVIEW_CSP,
};

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
  define: {
    'import.meta.env.VITE_APP_PORTAL': JSON.stringify(portal),
  },
  server: {
    port: portal === 'student' ? 5174 : portal === 'admin' ? 5175 : 5173,
    open: false,
    headers: DEV_SECURITY_HEADERS,
  },
  preview: {
    headers: PREVIEW_SECURITY_HEADERS,
  },
  build: {
    outDir,
    emptyOutDir: true,
    sourcemap: false,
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
