import { getMessaging, getToken, isSupported as isFcmSupported } from 'firebase/messaging';
import { app, auth } from '../firebase/config';
import { savePushTokenDoc } from './firestoreService';

export type NotificationPermState = NotificationPermission | 'unsupported';

const VAPID_KEY = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim() || '';
const ONESIGNAL_APP_ID = (import.meta.env.VITE_ONESIGNAL_APP_ID as string | undefined)?.trim() || '';
const APP_LOGO_ICON = '/app-icon.jpg';
const NATIVE_CHANNEL_ID = 'minix_alerts';

let swRegPromise: Promise<ServiceWorkerRegistration | null> | null = null;
let oneSignalInitStarted = false;
let nativeChannelCreated = false;
let nativeNotifSeq = Math.floor(Date.now() % 100000);

type CapLocalPermResult = { display?: 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale' };
type CapLocalNotifPlugin = {
  checkPermissions: () => Promise<CapLocalPermResult>;
  requestPermissions: () => Promise<CapLocalPermResult>;
  createChannel: (opts: Record<string, unknown>) => Promise<void>;
  schedule: (opts: { notifications: Array<Record<string, unknown>> }) => Promise<void>;
};
type CapacitorBridge = {
  isNativePlatform?: () => boolean;
  Plugins?: Record<string, CapLocalNotifPlugin | undefined>;
  registerPlugin?: <T>(name: string) => T;
  nativePromise?: <T>(pluginName: string, methodName: string, options?: unknown) => Promise<T>;
};

function getCapacitor(): CapacitorBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { Capacitor?: CapacitorBridge }).Capacitor;
}

export function isNativeAndroidApp(): boolean {
  const cap = getCapacitor();
  return Boolean(cap?.isNativePlatform?.());
}

async function callNativeLocalNotifications<T>(
  method: keyof CapLocalNotifPlugin,
  options?: unknown,
): Promise<T> {
  const cap = getCapacitor();
  if (!cap?.isNativePlatform?.()) {
    throw new Error('Not running inside native Capacitor app.');
  }
  const directPlugin = cap.Plugins?.LocalNotifications;
  if (directPlugin && typeof directPlugin[method] === 'function') {
    return (directPlugin[method] as (arg?: unknown) => Promise<T>)(options);
  }
  if (typeof cap.nativePromise === 'function') {
    return cap.nativePromise<T>('LocalNotifications', method, options);
  }
  if (typeof cap.registerPlugin === 'function') {
    const plugin = cap.registerPlugin<CapLocalNotifPlugin>('LocalNotifications');
    return (plugin[method] as (arg?: unknown) => Promise<T>)(options);
  }
  throw new Error(
    'APK native notification plugin ready nahi hai. Latest GitHub Actions build se APK update karein.',
  );
}

async function ensureNativeChannel(): Promise<void> {
  if (!isNativeAndroidApp() || nativeChannelCreated) return;
  try {
    await callNativeLocalNotifications('createChannel', {
      id: NATIVE_CHANNEL_ID,
      name: 'MINI X Alerts',
      description: 'WB/TG task starts, live approvals, and reward notifications',
      importance: 5, // MAX importance -> heads-up popup banner with sound
      visibility: 1, // PUBLIC on lock screen
      vibration: true,
      lights: true,
      lightColor: '#F5B727',
    });
    nativeChannelCreated = true;
  } catch {
    // Some Android versions or older APK builds ignore createChannel
  }
}

function mapNativePermission(display?: string): NotificationPermState {
  if (display === 'granted') return 'granted';
  if (display === 'denied') return 'denied';
  return 'default';
}

function sanitizeImageUrl(url?: string): string {
  const raw = (url || '').trim();
  if (!raw) return '';
  if (/^https:\/\//i.test(raw) || /^http:\/\//i.test(raw)) return raw;
  return '';
}

export function isPushSupported(): boolean {
  if (isNativeAndroidApp()) return true;
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermState {
  if (isNativeAndroidApp()) return 'default';
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

/**
 * Checks real permission state on both Android APK (native LocalNotifications)
 * and web/PWA browsers.
 */
export async function checkNotificationPermissionAsync(): Promise<NotificationPermState> {
  if (isNativeAndroidApp()) {
    try {
      const res = await callNativeLocalNotifications<CapLocalPermResult>('checkPermissions');
      return mapNativePermission(res?.display);
    } catch {
      return 'unsupported';
    }
  }
  return getNotificationPermission();
}

export function getPushProviderStatus(): {
  fcmConfigured: boolean;
  oneSignalConfigured: boolean;
  serviceWorkerSupported: boolean;
  nativeApp: boolean;
} {
  return {
    fcmConfigured: VAPID_KEY.length > 10,
    oneSignalConfigured: ONESIGNAL_APP_ID.length > 6,
    serviceWorkerSupported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
    nativeApp: isNativeAndroidApp(),
  };
}

export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (isNativeAndroidApp()) return null;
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
  if (isNativeAndroidApp()) return;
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
  provider: 'fcm' | 'onesignal' | 'local_sw' | 'native_apk' | 'none';
  message: string;
}

async function tryRegisterNativeFcmToken(): Promise<string> {
  const cap = getCapacitor() as
    | (CapacitorBridge & {
        Plugins?: Record<string, unknown>;
      })
    | undefined;
  if (!cap?.isNativePlatform?.()) return '';

  type PushPlugin = {
    requestPermissions?: () => Promise<{ receive?: string }>;
    register?: () => Promise<void>;
    addListener?: (
      eventName: 'registration' | 'registrationError',
      cb: (data: { value?: string }) => void,
    ) => Promise<{ remove: () => Promise<void> }>;
  };

  let plugin: PushPlugin | null = null;
  if (cap.Plugins?.PushNotifications) {
    plugin = cap.Plugins.PushNotifications as PushPlugin;
  } else if (typeof cap.registerPlugin === 'function') {
    try {
      plugin = cap.registerPlugin<PushPlugin>('PushNotifications');
    } catch {
      plugin = null;
    }
  }
  if (!plugin?.register || !plugin?.addListener) return '';

  try {
    if (plugin.requestPermissions) {
      const p = await plugin.requestPermissions();
      if (p?.receive && p.receive !== 'granted') return '';
    }

    return await new Promise<string>((resolve) => {
      let settled = false;
      const done = (val: string) => {
        if (settled) return;
        settled = true;
        resolve(val);
      };
      const timer = window.setTimeout(() => done(''), 5000);

      void plugin!.addListener!('registration', (token) => {
        window.clearTimeout(timer);
        done(token?.value || '');
      });
      void plugin!.addListener!('registrationError', () => {
        window.clearTimeout(timer);
        done('');
      });
      void plugin!.register!().catch(() => {
        window.clearTimeout(timer);
        done('');
      });
    });
  } catch {
    return '';
  }
}

export async function enableMobileNotifications(params: {
  uid: string;
  email: string;
  isAdmin: boolean;
}): Promise<EnablePushResult> {
  // 1. Native Android APK path (Capacitor LocalNotifications + Native FCM PushNotifications)
  if (isNativeAndroidApp()) {
    try {
      let check = await callNativeLocalNotifications<CapLocalPermResult>('checkPermissions');
      if (check?.display !== 'granted') {
        check = await callNativeLocalNotifications<CapLocalPermResult>('requestPermissions');
      }
      const permission = mapNativePermission(check?.display);
      if (permission !== 'granted') {
        return {
          permission,
          tokenSaved: false,
          provider: 'none',
          message:
            'Notification permission blocked. Phone Settings → Apps → MINI X → Notifications me Allow karein.',
        };
      }

      await ensureNativeChannel();
      const nativeFcmToken = await tryRegisterNativeFcmToken();

      let tokenSaved = false;
      try {
        await savePushTokenDoc({
          uid: params.uid,
          email: params.email,
          isAdmin: params.isAdmin,
          fcmToken: nativeFcmToken,
          permission: 'granted',
          platform: 'android',
        });
        tokenSaved = true;
      } catch {
        tokenSaved = false;
      }

      return {
        permission: 'granted',
        tokenSaved,
        provider: nativeFcmToken ? 'fcm' : 'native_apk',
        message: nativeFcmToken
          ? 'MINI X Mobile & Closed-App FCM Token Activated!'
          : 'MINI X Mobile Alerts activated! Ab task start aur reminders phone par aayenge.',
      };
    } catch (err) {
      return {
        permission: 'unsupported',
        tokenSaved: false,
        provider: 'none',
        message:
          err instanceof Error
            ? err.message
            : 'APK notification plugin ready nahi hai. Latest GitHub Actions build se APK update karein.',
      };
    }
  }

  // 2. Web / Chrome PWA path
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
 * Displays a native Android notification banner (APK) or Web/PWA notification
 * with the official MINI X logo (/app-icon.jpg) and optional attached image.
 */
export async function showLocalMobileNotification(params: {
  title: string;
  body: string;
  tag?: string;
  imageUrl?: string;
}): Promise<boolean> {
  const safeImage = sanitizeImageUrl(params.imageUrl);

  // Native Android APK path
  if (isNativeAndroidApp()) {
    try {
      const perm = await callNativeLocalNotifications<CapLocalPermResult>('checkPermissions');
      if (perm?.display !== 'granted') return false;

      await ensureNativeChannel();
      nativeNotifSeq = (nativeNotifSeq + 1) % 2_000_000_000;

      const notifPayload: Record<string, unknown> = {
        id: nativeNotifSeq,
        title: params.title,
        body: params.body,
        channelId: NATIVE_CHANNEL_ID,
        smallIcon: 'ic_stat_minix',
        largeIcon: 'ic_launcher',
        iconColor: '#F5B727',
        schedule: { at: new Date(Date.now() + 250) },
        extra: { tag: params.tag || 'minix', url: '/' },
      };

      if (safeImage) {
        notifPayload.attachments = [{ id: `img_${nativeNotifSeq}`, url: safeImage }];
      }

      await callNativeLocalNotifications('schedule', { notifications: [notifPayload] });
      return true;
    } catch {
      return false;
    }
  }

  // Web / Chrome PWA path
  if (!isPushSupported() || Notification.permission !== 'granted') return false;

  const options: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
    image?: string;
  } = {
    body: params.body,
    icon: APP_LOGO_ICON,
    badge: APP_LOGO_ICON,
    tag: params.tag || `minix-${Date.now()}`,
    renotify: true,
    vibrate: [200, 100, 200],
    data: { url: '/' },
  };
  if (safeImage) {
    options.image = safeImage;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await registerPushServiceWorker();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(params.title, options);
        return true;
      }
    }
    const fallbackOpts: NotificationOptions & { image?: string } = {
      body: params.body,
      icon: APP_LOGO_ICON,
      tag: options.tag,
    };
    if (safeImage) fallbackOpts.image = safeImage;
    new Notification(params.title, fallbackOpts);
    return true;
  } catch {
    return false;
  }
}

export function initOptionalOneSignalIfPermitted(uid: string): void {
  if (isNativeAndroidApp()) return;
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
  imageUrl?: string;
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
