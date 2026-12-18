// Service worker de Vols Japon : marche hors connexion (reseau d'abord, sinon copie locale) et affiche les notifications.
const CACHE = 'vols-japon-v3';
const FICHIERS = ['./', './index.html', './manifest.webmanifest', './data.json', './commun/reglages.js', './commun/reglages.css', './designs/1/', './designs/1/style.css', './designs/1/app.js', './icons/icon-192.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const cle = url.pathname.endsWith('/data.json') ? './data.json' : e.request;
  e.respondWith((async () => {
    try {
      // par l'adresse et non la requete : Safari refuse de recopier une requete de navigation, et l'app restait alors sur sa copie locale
      const rep = await fetch(e.request.url, { cache: 'no-store', credentials: 'same-origin' });
      if (rep.ok) { const copie = rep.clone(); caches.open(CACHE).then(c => c.put(cle, copie)); }
      return rep;
    } catch {
      return (await caches.match(cle, { ignoreSearch: true })) || (await caches.match('./')) || Response.error();
    }
  })());
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Vols Japon', {
    body: d.body || 'Nouvelle recherche disponible.',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: d.tag || 'vols-japon',
    data: { url: self.registration.scope }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const cible = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const f of fenetres) if (f.url.startsWith(self.registration.scope) && 'focus' in f) return f.focus();
    return self.clients.openWindow(cible);
  })());
});
