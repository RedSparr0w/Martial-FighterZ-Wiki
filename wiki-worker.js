const root = new URL(self.registration.scope);
const prefix = `super-saga-wiki:${root.href}:`;
const cacheName = prefix + 'v3';
const shell = new Set([
  'common_bg_panel2.png', 'btn_big_orange.png', 'btn_big_blue.png', 'btn_small_orange.webp', 'btn_small_blue.webp', 'tab_small_blue.webp', 'tab_small_orange.webp',
  'common_ip5rf_top.webp', 'ui_gold_star.webp',
  'favicon-goku.png', 'favicon-vegeta.png',
  'index.html', 'launch.html', 'themes.css', 'style.css', 'game-icon.css', 'wiki.js', 'theme.js', 'warrior-body.js', 'warrior-bodies.js', 'warrior-loops.json', 'warrior-animations.json', 'search-index.js', 'pwa.js',
  'warrior-simulator.js', 'equipment-simulator.js', 'wiki.webmanifest', 'wiki-icon-192.png', 'wiki-icon-512.png',
].map((path) => new URL(path, root).href));
const home = new URL('index.html', root).href;
const maxRecent = 160;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll([...shell])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(prefix) && name !== cacheName).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return;
  const path = url.pathname.slice(root.pathname.length);
  // Pictures are kept for offline use, but not the much larger animations.
  if (path && !/\.(?:html|css|js|json|webp|png|webmanifest)$/.test(path)) return;
  if (/^art\/warriors\/(?:loops|custom|actions)\//.test(path)) return;

  // A successful network response always wins, including the latest generated pages and search index.
  const online = fetch(request);
  event.waitUntil(online.then(async (response) => {
    if (!response.ok && response.status !== 404) return;
    const copy = response.ok ? response.clone() : null;
    const cache = await caches.open(cacheName);
    if (!copy) {
      await cache.delete(request);
      return;
    }
    await cache.put(request, copy);
    if (shell.has(url.href)) return;
    const recent = (await cache.keys()).filter((key) => !shell.has(key.url));
    await Promise.all(recent.slice(0, Math.max(0, recent.length - maxRecent)).map((key) => cache.delete(key)));
  }).catch(() => {}));

  event.respondWith(online.catch(async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(request);
    if (saved) return saved;
    if (request.mode === 'navigate' && url.href !== home && await cache.match(home)) return Response.redirect(home);
    return Response.error();
  }));
});
