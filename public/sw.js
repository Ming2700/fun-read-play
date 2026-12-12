/**
 * Service Worker：离线兜底
 *
 * 策略（刻意保守，避免缓存污染）：
 * - 导航请求：网络优先，失败回 /offline
 * - 静态资源（/_next/static）：缓存优先（内容哈希命名，安全）
 * - API 请求：不缓存（数据实时性优先）
 */
const CACHE = 'frp-v1';
const OFFLINE = '/offline';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll([OFFLINE, '/icon.svg'])).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // API 不缓存
  if (url.pathname.startsWith('/api/')) return;

  // 静态资源：缓存优先
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy));
            return res;
          })
      )
    );
    return;
  }

  // 导航：网络优先，失败回离线页
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE).then((r) => r || new Response('离线', { status: 503 })))
    );
  }
});
