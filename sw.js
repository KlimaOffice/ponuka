/* Web verzia bez internetu: vždy sa skúsi sieť, uložená kópia sa použije len pri výpadku. Ukladajú sa iba súbory aplikácie, žiadne údaje. */
const C = 'tms-10';
const FILES = ['hub.html', 'login.html', 'sprava.html', 'sukromny.html', 'elsys.html', 'stavba.html', 'calendar.html', 'rozpocet.html', 'prehlad.html', 'app.html', 'tms-ui.css', 'tms-config.js', 'tms-auth.js', 'tms-sync.js', 'tms-docs.js', 'tms-core.js', 'tms-klima.js', 'tms-prehlad.js', 'tms-shell.js', 'tms-mod.js', 'tms-mods.js', 'tms-ucet.js', 'tms-rychlo.js', 'tms-dnes.js', 'tms-aux-data.js', 'tms-aux.js', 'tms-3d.js', 'tms-three.js', 'tms.webmanifest', 'ikona-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => Promise.allSettled(FILES.map(f => c.add(new Request(f, { cache: 'no-cache' })))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('tms-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || !FILES.includes(u.pathname.split('/').pop())) return;   /* stránku s ponukou pre zákazníka (index.html) nechaj na prehliadači */
  const key = u.origin + u.pathname;
  e.respondWith((async () => {
    const c = await caches.open(C);
    try {
      const x = await fetch(r, { signal: AbortSignal.timeout(8000) });
      if (x.ok && x.type === 'basic') c.put(key, x.clone());
      return x;
    } catch (err) { const h = await c.match(key); if (h) return h; return fetch(r); }
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = /^(pay|late|env|sum):/.test(e.notification.tag) ? 'hub.html#dnes' : 'calendar.html?hub=1';
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].navigate(url).then(w => w && w.focus()) : self.clients.openWindow(url)));
});
