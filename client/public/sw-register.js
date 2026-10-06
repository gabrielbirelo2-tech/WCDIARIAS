// Registro do Service Worker — arquivo externo para permitir CSP sem 'unsafe-inline'.
// SEGURANÇA/DEV: o SW só deve ativar no build de PRODUÇÃO (domínio https).
// Em localhost/rede local ele é DESREGISTRADO e os caches são limpos — assim o
// service worker nunca serve build antigo por cima do modo de desenvolvimento.
(function () {
  if (!('serviceWorker' in navigator)) return;

  var host = location.hostname || '';
  var isDev = host === 'localhost' || host === '127.0.0.1' || /^192\.168\./.test(host) || /^10\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);

  function limparDev() {
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      regs.forEach(function (r) { r.unregister(); });
    }).catch(function () {});
    if (window.caches && caches.keys) {
      caches.keys().then(function (keys) {
        keys.forEach(function (k) { caches.delete(k); });
      }).catch(function () {});
    }
  }

  window.addEventListener('load', function () {
    if (isDev) {
      limparDev();
      return;
    }
    navigator.serviceWorker.register('/sw.js').catch(function (err) {
      console.warn('Service Worker registration skipped:', err);
    });
  });
})();
