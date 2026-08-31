// 红小豆工作台 Service Worker
// 离线优先 + 韧性预缓存（文件缺失不阻塞安装）
// 缓存名带版本号：升级图标/资源时务必 +1，否则旧 PNG 会继续被命中。
const CACHE = 'redbean-v3';
const PRECACHE = [
  './',
  './工作台.html',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(
        PRECACHE.map((u) => c.add(u).catch(() => null))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  // 导航请求（打开/刷新页面）：离线时回退到缓存的应用外壳，杜绝路径差异导致白屏
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).catch(() =>
        caches.match('./index.html').then((r) => r || caches.match('./')).then((r) => {
          if (r) return r;
          throw new Error('offline-no-shell');
        })
      )
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then((cached) => {
      if (cached) return cached;
      return fetch(e.request)
        .then((resp) => {
          if (resp && resp.status === 200 && resp.type === 'basic') {
            const copy = resp.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => null);
          }
          return resp;
        })
        .catch(() => cached);
    })
  );
});
