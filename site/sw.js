// Mainboard 3D – Offline-Betrieb (Service Worker)
// Die Version setzt der Server beim Ausliefern ein (Hash über alle Dateien) – ändert sich eine Datei, wird neu geladen.
const VERSION = '__VERSION__';
const CACHE = 'mb3d-' + VERSION;
const MANUALS = 'mb3d-handbuch';

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const list = await (await fetch('offline-manifest.json', { cache: 'no-store' })).json();
    const c = await caches.open(CACHE);
    // in kleinen Paketen laden, damit schwache WLANs nicht abbrechen
    for (let i = 0; i < list.files.length; i += 8) await c.addAll(list.files.slice(i, i + 8).map(f => new Request(f, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('mb3d-') && k !== CACHE && k !== MANUALS) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'cache-manuals') e.waitUntil((async () => {
    const c = await caches.open(MANUALS);
    for (const f of ['handbuch/handbuch.pdf', 'handbuch/GIGABYTE_B550_GAMING_X_V2.pdf']) { try { const r = await fetch(f); if (r.ok) await c.put(f, r); } catch (err) { } }
    (await self.clients.matchAll()).forEach(cl => cl.postMessage('manuals-cached'));
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // Server-Daten (Anmeldung, Bestenliste …) nie aus dem Cache
  if (url.pathname.startsWith('/api/') || url.pathname === '/offline-manifest.json' || url.pathname === '/sw.js') return;
  // Handbücher: aus dem Netz, Kopie für offline aufheben
  if (url.pathname.startsWith('/handbuch/')) {
    e.respondWith((async () => {
      const c = await caches.open(MANUALS);
      try { const r = await fetch(req); if (r.ok && req.headers.get('range') === null) c.put(url.pathname.slice(1), r.clone()); return r; }
      catch (err) { return (await c.match(url.pathname.slice(1))) || new Response('Das Handbuch ist offline nicht gespeichert.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
    })());
    return;
  }
  // App-Dateien: zuerst aus dem Cache (Version passt immer zusammen), sonst aus dem Netz
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match(url.pathname.endsWith('lehrer.html') ? 'lehrer.html' : 'index.html') : null);
    if (hit) return hit;
    try { return await fetch(req); }
    catch (err) { return new Response('Offline – diese Datei ist nicht gespeichert.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
  })());
});
