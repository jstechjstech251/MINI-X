/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

const FIREBASE_PUBLIC_CONFIG = {
  apiKey: 'AIzaSyCzeAThfqLrrg2aLLNmqpiXWl7niiu-XGI',
  authDomain: 'gen-lang-client-0287372502.firebaseapp.com',
  projectId: 'gen-lang-client-0287372502',
  storageBucket: 'gen-lang-client-0287372502.firebasestorage.app',
  messagingSenderId: '243396917379',
  appId: '1:243396917379:web:3b51743bbd70d657ecc3b6',
};

const APP_LOGO_ICON = '/app-icon.jpg';

try {
  firebase.initializeApp(FIREBASE_PUBLIC_CONFIG);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const title = payload?.notification?.title || payload?.data?.title || 'MINI X Alert';
    const body = payload?.notification?.body || payload?.data?.body || 'You have a new update in MINI X.';
    const tag = payload?.data?.tag || 'minix-bg';
    const image = payload?.notification?.image || payload?.data?.image || payload?.data?.imageUrl || undefined;
    const opts = {
      body,
      icon: APP_LOGO_ICON,
      badge: APP_LOGO_ICON,
      tag,
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: payload?.data?.url || '/' },
    };
    if (image) opts.image = image;
    self.registration.showNotification(title, opts);
  });
} catch {
  // Messaging compat fallback handles standard push events below
}

self.addEventListener('push', (event) => {
  if (!event.data) return;
  try {
    const data = event.data.json();
    const title = data?.notification?.title || data?.title || 'MINI X';
    const body = data?.notification?.body || data?.body || data?.message || '';
    const image = data?.notification?.image || data?.image || data?.imageUrl || undefined;
    if (!body) return;
    const opts = {
      body,
      icon: APP_LOGO_ICON,
      badge: APP_LOGO_ICON,
      tag: data?.tag || 'minix-push',
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: data?.url || '/' },
    };
    if (image) opts.image = image;
    event.waitUntil(self.registration.showNotification(title, opts));
  } catch {
    const text = event.data.text();
    event.waitUntil(
      self.registration.showNotification('MINI X', {
        body: text,
        icon: APP_LOGO_ICON,
        badge: APP_LOGO_ICON,
        vibrate: [200, 100, 200],
        data: { url: '/' },
      }),
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
