// WC Diárias — service worker seguro para deploys Netlify.
// Não intercepta arquivos da aplicação: isso evita tela branca por cache antigo.
const CACHE_NAME = 'wc-diarias-static-v2';
const APP_SHELL = ['/manifest.json', '/assets/icons/icon-192.svg', '/assets/icons/icon-512.svg'];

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
  if (url.origin !== self.location.origin) return;
  // Sempre busca o HTML/JS/CSS atuais no servidor. Só usa cache para ícones/manifest.
  if (event.request.mode === 'navigate' || url.pathname.startsWith('/assets/') || url.pathname.startsWith('/src/')) {
    event.respondWith(fetch(event.request));
    return;
  }
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
});
