const CACHE = 'proteodyne-v40';
const FILES = ['./', './index.html', './app.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Rețea întâi (ca să primești actualizări), dar cu limită de timp: dacă rețeaua e lentă, se folosește copia salvată.
// Se salvează doar răspunsurile complete și corecte (fără erori sau răspunsuri parțiale).
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return; // cererile către UniProt merg direct la rețea
  const fresh = e.request.mode === 'navigate' ? new Request(e.request.url, { cache: 'no-cache' }) : new Request(e.request, { cache: 'no-cache' });
  const net = fetch(fresh).then(res => {
    if (res && res.ok && res.status === 200) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  });
  const cached = caches.match(e.request, { ignoreSearch: true });
  const timeout = new Promise(r => setTimeout(r, 6000));
  e.respondWith(
    Promise.race([net.catch(() => null), timeout.then(() => cached)]).then(r => r || cached.then(c => c || net))
      .catch(() => caches.match('./index.html'))
  );
});
