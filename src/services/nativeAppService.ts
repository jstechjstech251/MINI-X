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

type CapPluginListenerHandle = {
  remove?: () => Promise<void> | void;
};

type CapAppPlugin = {
  addListener?: (
    eventName: 'backButton',
    listenerFunc: (data: { canGoBack: boolean }) => void,
  ) => Promise<CapPluginListenerHandle> | CapPluginListenerHandle | void;
  exitApp?: () => Promise<void> | void;
  minimizeApp?: () => Promise<void> | void;
};

type CapBridge = {
  isNativePlatform?: () => boolean;
  Plugins?: { App?: CapAppPlugin };
  registerPlugin?: <T>(name: string) => T;
  nativePromise?: <T>(pluginName: string, methodName: string, options?: unknown) => Promise<T>;
};

function getCapBridge(): CapBridge | undefined {
  try {
    if (typeof window === 'undefined') return undefined;
    return (window as unknown as { Capacitor?: CapBridge }).Capacitor;
  } catch {
    return undefined;
  }
}

function isNativeBridge(cap?: CapBridge): boolean {
  try {
    return Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  } catch {
    return false;
  }
}

function getNativeAppPlugin(): CapAppPlugin | null {
  try {
    const cap = getCapBridge();
    if (!isNativeBridge(cap)) return null;
    if (cap?.Plugins?.App) return cap.Plugins.App;
    if (typeof cap?.registerPlugin === 'function') {
      return cap.registerPlugin<CapAppPlugin>('App') ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

export function isNativeCapacitorApp(): boolean {
  return isNativeBridge(getCapBridge());
}

/**
 * Exits the Android APK cleanly when user confirms Exit in ExitConfirmDialog.
 */
export async function exitNativeApp(): Promise<void> {
  try {
    const cap = getCapBridge();
    if (!isNativeBridge(cap)) return;
    const appPlugin = getNativeAppPlugin();
    if (appPlugin && typeof appPlugin.exitApp === 'function') {
      await Promise.resolve(appPlugin.exitApp());
      return;
    }
    if (typeof cap?.nativePromise === 'function') {
      await cap.nativePromise('App', 'exitApp', {});
    }
  } catch {
    // Ignore if unavailable on this device/build
  }
}

/**
 * Opens Google Play Store or external HTTPS links outside the Android APK WebView
 * via Capacitor AppLauncher or Browser plugin when running natively.
 * Returns true if the native bridge handled launching the URL.
 */
export async function openExternalUrlNative(url: string): Promise<boolean> {
  const safe = (url || '').trim();
  if (!safe || (!safe.startsWith('https://') && !safe.startsWith('http://'))) {
    return false;
  }
  try {
    const cap = getCapBridge();
    if (!isNativeBridge(cap)) return false;

    const plugins = cap?.Plugins as
      | {
          AppLauncher?: { openUrl?: (opts: { url: string }) => Promise<{ completed?: boolean }> };
          Browser?: { open?: (opts: { url: string }) => Promise<void> };
        }
      | undefined;

    if (plugins?.AppLauncher && typeof plugins.AppLauncher.openUrl === 'function') {
      const res = await plugins.AppLauncher.openUrl({ url: safe });
      if (res?.completed !== false) return true;
    }

    if (typeof cap?.registerPlugin === 'function') {
      const launcher = cap.registerPlugin<{
        openUrl?: (opts: { url: string }) => Promise<{ completed?: boolean }>;
      }>('AppLauncher');
      if (launcher && typeof launcher.openUrl === 'function') {
        const res = await launcher.openUrl({ url: safe });
        if (res?.completed !== false) return true;
      }
    }

    if (typeof cap?.nativePromise === 'function') {
      try {
        await cap.nativePromise('AppLauncher', 'openUrl', { url: safe });
        return true;
      } catch {
        // Fallback to Browser plugin below
      }
    }

    if (plugins?.Browser && typeof plugins.Browser.open === 'function') {
      await plugins.Browser.open({ url: safe });
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Intercepts Android hardware/gesture Back button so the app never closes abruptly.
 * Fully guarded against synchronous throws or non-Promise return values in WebView.
 */
export function subscribeNativeBackButton(onBack: () => void): () => void {
  try {
    const appPlugin = getNativeAppPlugin();
    if (!appPlugin || typeof appPlugin.addListener !== 'function') {
      return () => undefined;
    }

    let removed = false;
    let removeHandle: (() => Promise<void> | void) | null = null;

    const safeRemove = (fn?: () => Promise<void> | void) => {
      if (typeof fn !== 'function') return;
      try {
        void Promise.resolve(fn()).catch(() => undefined);
      } catch {
        // Ignore cleanup errors
      }
    };

    const result = appPlugin.addListener('backButton', () => {
      try {
        onBack();
      } catch {
        // Never allow back handler errors to crash the UI
      }
    });

    if (result && typeof (result as Promise<CapPluginListenerHandle>).then === 'function') {
      void (result as Promise<CapPluginListenerHandle>)
        .then((handle) => {
          if (!handle) return;
          if (removed) {
            safeRemove(handle.remove);
          } else if (typeof handle.remove === 'function') {
            removeHandle = handle.remove;
          }
        })
        .catch(() => undefined);
    } else if (result && typeof (result as CapPluginListenerHandle).remove === 'function') {
      removeHandle = (result as CapPluginListenerHandle).remove ?? null;
    }

    return () => {
      removed = true;
      safeRemove(removeHandle ?? undefined);
    };
  } catch {
    return () => undefined;
  }
}
