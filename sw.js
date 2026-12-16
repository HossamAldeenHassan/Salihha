// صَلِّحها Service Worker — كاش للملفات الثابتة عشان يشتغل أوفلاين بعد أول فتح
const CACHE = 'salihha-v3';
const ASSETS = ['./', 'index.html', 'css/styles.css', 'js/app.js', 'js/logic.js', 'js/icons.js', 'js/seed.js', 'js/lock.js', 'manifest.webmanifest', 'icons/icon.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(err => { if (e.request.mode === 'navigate') return caches.match('index.html'); throw err; })));
});
