// Minimal Service Worker for PWA installability (Android & iOS Home Screen App)
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', () => {
  // Network-first pass-through so content and Firebase stay always up-to-date
});
