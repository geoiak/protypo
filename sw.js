// Offline: cache-first για τα αρχεία της εφαρμογής. Αύξησε το VERSION σε κάθε αλλαγή.
const VERSION = 'protypo-v10';
const FILES = ['./', 'index.html', 'style.css', 'manifest.json', 'js/config.js', 'js/generators.js', 'js/data.js', 'js/glossa.js', 'js/glossa-more.js', 'js/theory.js', 'js/past.js', 'js/glossa-past.js', 'js/app.js', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
