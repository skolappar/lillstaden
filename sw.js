// The earlier version of this app cached itself for use offline. This one does not: the old
// service worker is replaced by this one, which empties the caches, removes itself and reloads
// the open pages so they get the new app.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
})()));
