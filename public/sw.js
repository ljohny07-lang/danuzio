// Service worker simples: abre a última versão salva quando a conexão cai.
// Só cuida das páginas e do agora.json; imagens e arquivos vão direto para a rede (mais rápido).
const CACHE = 'dn-v4';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/agora/']))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (r.mode !== 'navigate' && u.pathname !== '/agora.json') return;
  e.respondWith(fetch(r).then((res) => { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); return res; }).catch(() => caches.match(r)));
});

// Alertas urgentes: mostra a notificação e abre a matéria no toque.
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.titulo || 'Danuzio Neto', {
    body: d.corpo || '', icon: '/icone-192.png', badge: '/badge-96.png', tag: d.tag || 'dn', lang: 'pt-BR', data: { url: d.url || '/' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  let url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin);
  if (url.origin !== self.location.origin) url = new URL('/', self.location.origin);
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    const w = ws.find((x) => 'navigate' in x);
    return w ? w.focus().then(() => w.navigate(url.href)) : self.clients.openWindow(url.href);
  }));
});
