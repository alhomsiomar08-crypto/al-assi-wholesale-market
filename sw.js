/* AL-ASSI GATE — Service Worker
   عدّل رقم النسخة عند أي تغيير في هذا الملف: */
const VERSION = 'v2';
const CACHE = 'alassi-' + VERSION;
const SHELL = '/';
const OFFLINE = '/offline.html';
const PRECACHE = [SHELL, OFFLINE, '/manifest.json', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png', '/favicon-48.png'];
/* مكتبة Supabase تُحمَّل من CDN؛ نخزّنها لكي تفتح الصفحة بدون إنترنت */
const CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

/* بعض الاستضافات تعيد توجيه /offline.html إلى /offline؛ نزيل علامة التوجيه لكي يقبلها المتصفح */
async function clean(r) {
  if (!r.redirected) return r;
  const b = await r.blob();
  return new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers });
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(async (u) => {
      try {
        const r = await fetch(u, { cache: 'reload' });
        if (r.ok) await c.put(u, await clean(r));
      } catch (_) {}
    }));
    try { await c.put(CDN, await fetch(new Request(CDN, { mode: 'no-cors' }))); } catch (_) {}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('alassi-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* الصفحات: الشبكة أولاً (محتوى محدّث دائماً) ثم النسخة المخزّنة ثم صفحة Offline */
async function page(req) {
  const c = await caches.open(CACHE);
  const cached = await c.match(SHELL, { ignoreSearch: true });
  const net = fetch(req).then(async (r) => {
    if (r.ok && !r.redirected) await c.put(SHELL, r.clone());
    return r;
  });
  net.catch(() => {});
  if (!cached) {
    try { return await net; } catch (_) { return (await c.match(OFFLINE)) || Response.error(); }
  }
  try {
    return await Promise.race([net, new Promise((_, rej) => setTimeout(rej, 6000))]);
  } catch (_) { return cached; }
}

/* الملفات الثابتة: نعرض المخزّن فوراً ونحدّثه في الخلفية */
async function swr(req) {
  const c = await caches.open(CACHE);
  const cached = await c.match(req);
  const net = fetch(req).then(async (r) => {
    if (r.ok && !r.redirected) await c.put(req, r.clone());
    return r;
  }).catch(() => null);
  return cached || (await net) || Response.error();
}

/* مكتبة Supabase من الـCDN: الشبكة أولاً ثم المخزّن */
async function cdn(req) {
  const c = await caches.open(CACHE);
  const cached = await c.match(CDN);
  try {
    const r = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(rej, cached ? 5000 : 30000))]);
    if (r && (r.ok || r.type === 'opaque')) c.put(CDN, r.clone());
    return r;
  } catch (_) {
    return cached || Response.error();
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.url === CDN) { e.respondWith(cdn(req)); return; }
  const url = new URL(req.url);
  /* أي طلب لموقع آخر (Supabase، الصور الخارجية...) لا نتدخل فيه إطلاقاً */
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(page(req)); return; }
  if (url.pathname === '/sw.js') return;
  /* ملفات الخريطة الكبيرة (Range requests) لا نتدخل فيها */
  if (url.pathname.endsWith('.pmtiles')) return;
  e.respondWith(swr(req));
});
