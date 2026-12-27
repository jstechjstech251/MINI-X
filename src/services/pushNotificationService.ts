import { getMessaging, getToken, isSupported as isFcmSupported } from 'firebase/messaging';
import { app, auth } from '../firebase/config';
import { savePushTokenDoc } from './firestoreService';

export type NotificationPermState = NotificationPermission | 'unsupported';

const VAPID_KEY = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim() || '';
const ONESIGNAL_APP_ID = (import.meta.env.VITE_ONESIGNAL_APP_ID as string | undefined)?.trim() || '';

let swRegPromise: Promise<ServiceWorkerRegistration | null> | null = null;
let oneSignalInitStarted = false;

export function isPushSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermState {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

export function getPushProviderStatus(): {
  fcmConfigured: boolean;
  oneSignalConfigured: boolean;
  serviceWorkerSupported: boolean;
} {
  return {
    fcmConfigured: VAPID_KEY.length > 10,
    oneSignalConfigured: ONESIGNAL_APP_ID.length > 6,
    serviceWorkerSupported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
  };
}

export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (!swRegPromise) {
    swRegPromise = navigator.serviceWorker
      .register('/firebase-messaging-sw.js', { scope: '/' })
      .then(async (reg) => {
        try {
          await navigator.serviceWorker.ready;
        } catch {
          // Proceed with registration object
        }
        return reg;
      })
      .catch(() => null);
  }
  return swRegPromise;
}

function loadOneSignalSdk(uid: string): void {
  if (!ONESIGNAL_APP_ID || oneSignalInitStarted || typeof document === 'undefined') return;
  oneSignalInitStarted = true;
  const w = window as unknown as {
    OneSignalDeferred?: Array<(os: {
      init: (opts: Record<string, unknown>) => Promise<void>;
      login?: (externalId: string) => Promise<void>;
    }) => void>;
  };
  w.OneSignalDeferred = w.OneSignalDeferred || [];
  w.OneSignalDeferred.push(async (OneSignal) => {
    try {
      await OneSignal.init({
        appId: ONESIGNAL_APP_ID,
        allowLocalhostAsSecureOrigin: true,
        notifyButton: { enable: false },
      });
      if (OneSignal.login && uid) {
        await OneSignal.login(uid);
      }
    } catch {
      // OneSignal optional bootstrap error ignored gracefully
    }
  });
  const script = document.createElement('script');
  script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
  script.defer = true;
  document.head.appendChild(script);
}

export interface EnablePushResult {
  permission: NotificationPermState;
  tokenSaved: boolean;
  provider: 'fcm' | 'onesignal' | 'local_sw' | 'none';
  message: string;
}

export async function enableMobileNotifications(params: {
  uid: string;
  email: string;
  isAdmin: boolean;
}): Promise<EnablePushResult> {
  if (!isPushSupported()) {
    return {
      permission: 'unsupported',
      tokenSaved: false,
      provider: 'none',
      message: 'This browser does not support mobile notifications.',
    };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return {
      permission,
      tokenSaved: false,
      provider: 'none',
      message: 'Notification permission blocked. Allow it in Chrome Site Settings.',
    };
  }

  const reg = await registerPushServiceWorker();
  let fcmToken = '';

  if (VAPID_KEY) {
    try {
      const supported = await isFcmSupported();
      if (supported && reg) {
        const messaging = getMessaging(app);
        fcmToken = await getToken(messaging, {
          vapidKey: VAPID_KEY,
          serviceWorkerRegistration: reg,
        });
      }
    } catch {
      // Fall through to local SW registration
    }
  }

  if (ONESIGNAL_APP_ID) {
    loadOneSignalSdk(params.uid);
  }

  let tokenSaved = false;
  try {
    await savePushTokenDoc({
      uid: params.uid,
      email: params.email,
      isAdmin: params.isAdmin,
      fcmToken: fcmToken || '',
      permission,
      platform: /android/i.test(navigator.userAgent)
        ? 'android'
        : /iphone|ipad|ipod/i.test(navigator.userAgent)
          ? 'ios'
          : 'web',
    });
    tokenSaved = true;
  } catch {
    tokenSaved = false;
  }

  const provider: EnablePushResult['provider'] = fcmToken
    ? 'fcm'
    : ONESIGNAL_APP_ID
      ? 'onesignal'
      : 'local_sw';

  return {
    permission,
    tokenSaved,
    provider,
    message: fcmToken
      ? 'Mobile FCM Push Alerts enabled!'
      : ONESIGNAL_APP_ID
        ? 'Mobile OneSignal Push Alerts enabled!'
        : 'Mobile Screen Notifications enabled on this device!',
  };
}

/**
 * Displays a native OS / Android notification shade alert when permission is granted.
 */
export async function showLocalMobileNotification(params: {
  title: string;
  body: string;
  tag?: string;
}): Promise<boolean> {
  if (!isPushSupported() || Notification.permission !== 'granted') return false;

  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body: params.body,
    icon: '/icon.svg',
    badge: '/icon.svg',
    tag: params.tag || `minix-${Date.now()}`,
    renotify: true,
    vibrate: [200, 100, 200],
    data: { url: '/' },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await registerPushServiceWorker();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(params.title, options);
        return true;
      }
    }
    new Notification(params.title, {
      body: params.body,
      icon: '/icon.svg',
      tag: options.tag,
    });
    return true;
  } catch {
    return false;
  }
}

export function initOptionalOneSignalIfPermitted(uid: string): void {
  if (!ONESIGNAL_APP_ID || !uid) return;
  if (isPushSupported() && Notification.permission === 'granted') {
    loadOneSignalSdk(uid);
  }
}

export interface ServerPushStatus {
  appIdConfigured: boolean;
  restKeyConfigured: boolean;
  ready: boolean;
}

export async function fetchServerPushStatus(): Promise<ServerPushStatus | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    const token = await user.getIdToken();
    const res = await fetch('/api/push/status', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    return (await res.json()) as ServerPushStatus;
  } catch {
    return null;
  }
}

export async function sendOneSignalPushFromAdmin(params: {
  title: string;
  message: string;
  target: 'all' | 'users';
  recipientIds?: string[];
  url?: string;
}): Promise<{ ok: boolean; recipients?: number; error?: string }> {
  const user = auth.currentUser;
  if (!user) return { ok: false, error: 'Admin sign-in required.' };
  try {
    const token = await user.getIdToken();
    const res = await fetch('/api/push/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      recipients?: number;
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.error || 'Push server unavailable.' };
    }
    return { ok: true, recipients: data.recipients ?? 0 };
  } catch {
    return { ok: false, error: 'Could not reach push server.' };
  }
}

