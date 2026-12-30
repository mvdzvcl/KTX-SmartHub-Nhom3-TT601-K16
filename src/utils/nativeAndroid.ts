import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { PageId, UserRole } from '../types';

export function syncNativeStatusBar(
  theme: 'light' | 'dark',
  role?: UserRole
): void {
  if (!Capacitor.isNativePlatform()) return;
  StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
  if (theme === 'dark') {
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    StatusBar.setBackgroundColor({
      color: role === 'student' ? '#080c17' : '#0b0d14',
    }).catch(() => {});
  } else {
    StatusBar.setStyle({ style: Style.Light }).catch(() => {});
    StatusBar.setBackgroundColor({
      color: role === 'student' ? '#eef4ff' : '#f5f7fa',
    }).catch(() => {});
  }
}

export function registerNativeBackHandler(
  getActivePage: () => PageId,
  setActivePage: (page: PageId) => void
): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};

  let cleanup: (() => void) | null = null;
  let disposed = false;

  CapApp.addListener('backButton', ({ canGoBack }) => {
    if (disposed) return;
    const current = getActivePage();
    if (current !== 'dashboard') {
      setActivePage('dashboard');
      return;
    }
    if (canGoBack) {
      window.history.back();
    } else {
      CapApp.minimizeApp().catch(() => CapApp.exitApp().catch(() => {}));
    }
  })
    .then((handle) => {
      if (disposed) {
        handle.remove().catch(() => {});
      } else {
        cleanup = () => {
          handle.remove().catch(() => {});
        };
      }
    })
    .catch(() => {});

  return () => {
    if (disposed) return;
    disposed = true;
    const fn = cleanup;
    cleanup = null;
    fn?.();
  };
}
