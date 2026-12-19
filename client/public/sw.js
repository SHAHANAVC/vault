/* Vault PWA Service Worker (Privacy-First: Never caches /api/ or financial data) */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never intercept or cache API requests or cross-origin traffic
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  // Network-first pass-through; show a crisp offline message only for top-level navigation failures
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vault — Offline</title><style>body{font-family:system-ui,sans-serif;background:#f7f8fa;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center}.card{background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:28px;max-width:360px;box-shadow:0 10px 25px rgba(0,0,0,.06)}h1{font-size:18px;margin:0 0 8px}p{font-size:14px;color:#64748b;margin:0 0 18px}button{background:#0f766e;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-weight:700;cursor:pointer}</style></head><body><div class="card"><h1>Vault is Offline</h1><p>Reconnect to the internet to load your live household accounts and transactions.</p><button onclick="location.reload()">Retry Connection</button></div></body></html>',
            {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            }
          )
      )
    );
  }
});
