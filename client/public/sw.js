// WC Diárias — service worker PWA com suporte offline.
// Estratégia:
//  - HTML de navegação: rede primeiro; se falhar (sem internet), serve o shell do cache.
//  - Assets com hash no nome (/assets/*): cache-first — são imutáveis, o nome muda a cada build.
//  - Ícones/manifest: cache-first.
//  - Todo o resto (fonts externas etc.): rede com fallback para cache.
// Os DADOS do sistema nunca são cacheados aqui: ficam no localStorage do app.
const CACHE_NAME = 'wc-diarias-static-v4';
const APP_SHELL = ['/', '/index.html', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) {
    // Terceiros (Google Fonts etc.): rede com fallback para cache.
    event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
    return;
  }
  // Navegação (SPA): rede primeiro, cache do shell como fallback offline.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }
  // Assets com hash: imutáveis, cache-first.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        return response;
      }))
    );
    return;
  }
  // Demais recursos locais: rede com fallback para cache.
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
});
