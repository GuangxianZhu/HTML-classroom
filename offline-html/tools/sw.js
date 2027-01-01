// 打开过的页面断网也能再打开。每个文件单独记版本，更新一个只重新下一个
const C = 'classroom-offline', V = __FILES__;
const SHELL = ['manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(async c => {
  await c.add('./');
  await Promise.all(SHELL.map(f => c.add(f).catch(() => {})));
}).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.open(C).then(async c => {
  for (const r of await c.keys()) {
    const u = new URL(r.url), n = decodeURIComponent(u.pathname.split('/').pop());
    if (n && !SHELL.includes(n) && u.search !== '?v=' + V[n]) await c.delete(r);
  }
}).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), dir = new URL('./', location).pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.search || !u.pathname.startsWith(dir)) return;
  const n = decodeURIComponent(u.pathname.slice(dir.length));
  if (n === '' || n === 'index.html') {         // 目录页：有网拿最新的，没网用存下来的
    e.respondWith(caches.open(C).then(c => fetch(e.request).then(r => {
      if (r.ok) e.waitUntil(c.put('./', r.clone()));
      return r;
    }).catch(() => c.match('./'))));
  } else if (SHELL.includes(n)) {
    e.respondWith(caches.open(C).then(c => fetch(e.request).then(r => {
      if (r.ok) e.waitUntil(c.put(n, r.clone()));
      return r;
    }).catch(() => c.match(n))));
  } else if (V[n]) {
    const key = encodeURIComponent(n) + '?v=' + V[n];
    e.respondWith(caches.open(C).then(async c => await c.match(key) || fetch(key).then(r => {
      if (r.ok) e.waitUntil(c.put(key, r.clone()));
      return r;
    })));
  }
});
