import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  isNativePlatform: vi.fn(() => false),
  addListener: vi.fn(),
  minimizeApp: vi.fn(async () => {}),
  exitApp: vi.fn(async () => {}),
  setOverlaysWebView: vi.fn(async () => {}),
  setStyle: vi.fn(async () => {}),
  setBackgroundColor: vi.fn(async () => {}),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: mocks.isNativePlatform,
  },
}));

vi.mock('@capacitor/app', () => ({
  App: {
    addListener: mocks.addListener,
    minimizeApp: mocks.minimizeApp,
    exitApp: mocks.exitApp,
  },
}));

vi.mock('@capacitor/status-bar', () => ({
  StatusBar: {
    setOverlaysWebView: mocks.setOverlaysWebView,
    setStyle: mocks.setStyle,
    setBackgroundColor: mocks.setBackgroundColor,
  },
  Style: {
    Dark: 'DARK',
    Light: 'LIGHT',
  },
}));

import {
  registerNativeBackHandler,
  syncNativeStatusBar,
} from '../src/utils/nativeAndroid';

describe('nativeAndroid utils', () => {
  beforeEach(() => {
    mocks.isNativePlatform.mockReturnValue(false);
    mocks.addListener.mockReset();
    mocks.setOverlaysWebView.mockClear();
    mocks.setStyle.mockClear();
    mocks.setBackgroundColor.mockClear();
  });

  it('no-ops safely on web platform', () => {
    syncNativeStatusBar('dark', 'student');
    const cleanup = registerNativeBackHandler(
      () => 'dashboard',
      () => {}
    );
    cleanup();
    expect(mocks.setOverlaysWebView).not.toHaveBeenCalled();
    expect(mocks.addListener).not.toHaveBeenCalled();
  });

  it('sets dark and light status bar colors on native platform', () => {
    mocks.isNativePlatform.mockReturnValue(true);
    syncNativeStatusBar('dark', 'student');
    expect(mocks.setStyle).toHaveBeenCalledWith({ style: 'DARK' });
    expect(mocks.setBackgroundColor).toHaveBeenCalledWith({ color: '#080c17' });

    syncNativeStatusBar('light', 'admin');
    expect(mocks.setStyle).toHaveBeenCalledWith({ style: 'LIGHT' });
    expect(mocks.setBackgroundColor).toHaveBeenCalledWith({ color: '#f5f7fa' });
  });

  it('removes listener handle even if disposed before addListener resolves', async () => {
    mocks.isNativePlatform.mockReturnValue(true);
    const remove = vi.fn(async () => {});
    let resolveHandle!: (h: { remove: () => Promise<void> }) => void;
    mocks.addListener.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveHandle = resolve;
        })
    );

    const cleanup = registerNativeBackHandler(
      () => 'rooms',
      () => {}
    );
    cleanup();
    resolveHandle({ remove });
    await Promise.resolve();
    await Promise.resolve();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('navigates back to dashboard before minimizing app on backButton', async () => {
    mocks.isNativePlatform.mockReturnValue(true);
    const remove = vi.fn(async () => {});
    let capturedCb!: (ev: { canGoBack: boolean }) => void;
    mocks.addListener.mockImplementation(async (_event: string, cb: (ev: { canGoBack: boolean }) => void) => {
      capturedCb = cb;
      return { remove };
    });

    const setPage = vi.fn();
    let current: 'dashboard' | 'rooms' = 'rooms';
    const cleanup = registerNativeBackHandler(() => current, setPage);
    await Promise.resolve();

    capturedCb({ canGoBack: false });
    expect(setPage).toHaveBeenCalledWith('dashboard');
    expect(mocks.minimizeApp).not.toHaveBeenCalled();

    current = 'dashboard';
    capturedCb({ canGoBack: false });
    expect(mocks.minimizeApp).toHaveBeenCalledTimes(1);

    cleanup();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
