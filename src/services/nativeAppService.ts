import type { UserScreenId } from '../types/models';

const LAST_SCREEN_KEY = 'minix_last_screen';
const LAST_HUB_KEY = 'minix_last_hub';
const LAST_TS_KEY = 'minix_last_route_ts';

// Keep user on their exact screen when returning from Instagram/WhatsApp/Play Store
const ROUTE_RESTORE_MAX_MS = 10 * 60 * 1000; // 10 minutes

const RESTORABLE_SCREENS = new Set<UserScreenId>([
  'home',
  'tasks',
  'wallet',
  'redeem',
  'referrals',
  'notifications',
  'profile',
]);

export function saveActiveRouteState(
  screen: UserScreenId,
  hub?: 'wb' | 'tg' | 'app' | 'promo' | null,
): void {
  if (!RESTORABLE_SCREENS.has(screen)) return;
  try {
    window.localStorage.setItem(LAST_SCREEN_KEY, screen);
    window.localStorage.setItem(LAST_TS_KEY, String(Date.now()));
    if (hub !== undefined) {
      if (hub) {
        window.localStorage.setItem(LAST_HUB_KEY, hub);
      } else {
        window.localStorage.removeItem(LAST_HUB_KEY);
      }
    }
  } catch {
    // Storage unavailable
  }
}

export function restoreActiveRouteState(): {
  screen: UserScreenId;
  hub: 'wb' | 'tg' | 'app' | 'promo' | null;
} | null {
  try {
    const rawTs = Number(window.localStorage.getItem(LAST_TS_KEY) || 0);
    if (!rawTs || Date.now() - rawTs > ROUTE_RESTORE_MAX_MS) return null;
    const rawScreen = window.localStorage.getItem(LAST_SCREEN_KEY) as UserScreenId | null;
    if (!rawScreen || !RESTORABLE_SCREENS.has(rawScreen)) return null;
    const rawHub = window.localStorage.getItem(LAST_HUB_KEY);
    const hub =
      rawHub === 'wb' || rawHub === 'tg' || rawHub === 'app' || rawHub === 'promo'
        ? rawHub
        : null;
    return { screen: rawScreen, hub };
  } catch {
    return null;
  }
}

export function clearActiveRouteState(): void {
  try {
    window.localStorage.removeItem(LAST_SCREEN_KEY);
    window.localStorage.removeItem(LAST_HUB_KEY);
    window.localStorage.removeItem(LAST_TS_KEY);
  } catch {
    // Ignore
  }
}

type CapAppPlugin = {
  addListener?: (
    eventName: 'backButton',
    listenerFunc: (data: { canGoBack: boolean }) => void,
  ) => Promise<{ remove: () => Promise<void> }>;
  exitApp?: () => Promise<void>;
  minimizeApp?: () => Promise<void>;
};

type CapBridge = {
  isNativePlatform?: () => boolean;
  Plugins?: { App?: CapAppPlugin };
  registerPlugin?: <T>(name: string) => T;
  nativePromise?: <T>(pluginName: string, methodName: string, options?: unknown) => Promise<T>;
};

function getCapBridge(): CapBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { Capacitor?: CapBridge }).Capacitor;
}

function getNativeAppPlugin(): CapAppPlugin | null {
  const cap = getCapBridge();
  if (!cap?.isNativePlatform?.()) return null;
  if (cap.Plugins?.App) return cap.Plugins.App;
  if (typeof cap.registerPlugin === 'function') {
    try {
      return cap.registerPlugin<CapAppPlugin>('App');
    } catch {
      return null;
    }
  }
  return null;
}

export function isNativeCapacitorApp(): boolean {
  return Boolean(getCapBridge()?.isNativePlatform?.());
}

/**
 * Exits the Android APK cleanly when user confirms Exit in ExitConfirmDialog.
 */
export async function exitNativeApp(): Promise<void> {
  const cap = getCapBridge();
  if (!cap?.isNativePlatform?.()) return;
  try {
    const appPlugin = getNativeAppPlugin();
    if (appPlugin && typeof appPlugin.exitApp === 'function') {
      await appPlugin.exitApp();
      return;
    }
    if (typeof cap.nativePromise === 'function') {
      await cap.nativePromise('App', 'exitApp', {});
    }
  } catch {
    // Ignore if unavailable
  }
}

/**
 * Intercepts Android hardware/gesture Back button so the app never closes abruptly.
 */
export function subscribeNativeBackButton(onBack: () => void): () => void {
  const appPlugin = getNativeAppPlugin();
  if (!appPlugin || typeof appPlugin.addListener !== 'function') {
    return () => undefined;
  }

  let removed = false;
  let removeHandle: (() => Promise<void>) | null = null;

  void appPlugin
    .addListener('backButton', () => {
      onBack();
    })
    .then((handle) => {
      if (removed) {
        void handle.remove();
      } else {
        removeHandle = handle.remove;
      }
    })
    .catch(() => undefined);

  return () => {
    removed = true;
    if (removeHandle) {
      void removeHandle();
    }
  };
}
