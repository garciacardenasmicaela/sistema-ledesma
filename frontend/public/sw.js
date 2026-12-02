/*
 * Service worker del Sistema Complejo Ledesma.
 * Permite abrir la app (y el escáner) con mala señal o sin conexión.
 *
 * Estrategia:
 *  - Pantallas y archivos de la app: primero la red (siempre lo más nuevo); si no hay red o tarda
 *    más de 4 s, se usa la copia guardada. Así nunca queda una versión vieja cuando hay conexión.
 *  - Tipografías e íconos de Google: primero la copia guardada (no cambian).
 *  - La API (/api) no se guarda acá: el padrón de carnets lo guarda la app en IndexedDB.
 */
const VERSION = 'ledesma-v1';
const APP = `${VERSION}-app`;
const FUENTES = `${VERSION}-fuentes`;
const INICIALES = ['/', '/index.html', '/manifest.webmanifest', '/escudo.svg', '/iconos/icono-192.png', '/iconos/icono-512.png'];
const ESPERA_MS = 4000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(INICIALES)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  // borra cachés de versiones anteriores
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Red con tiempo máximo; si falla, la copia guardada. */
async function redPrimero(req, cache) {
  const c = await caches.open(cache);
  try {
    const res = await Promise.race([
      fetch(req),
      new Promise((_, rej) => setTimeout(() => rej(new Error('lento')), ESPERA_MS)),
    ]);
    if (res && res.ok && res.type !== 'opaque') c.put(req, res.clone()).catch(() => {});
    return res;
  } catch {
    const guardada = await c.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (guardada) return guardada;
    // una pantalla de la app sin copia propia: se abre el index (Angular resuelve la ruta)
    if (req.mode === 'navigate') return (await c.match('/index.html')) || (await c.match('/'));
    throw new Error('Sin conexión');
  }
}

/** Copia guardada; si no hay, la red (y se guarda). */
async function cachePrimero(req, cache) {
  const c = await caches.open(cache);
  const guardada = await c.match(req);
  if (guardada) return guardada;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()).catch(() => {});
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // la API, la recarga en vivo del modo desarrollo y los archivos subidos no se guardan
    if (url.pathname.startsWith('/api') || url.pathname.startsWith('/@') || url.pathname.includes('vite') || url.pathname.startsWith('/ng-cli-ws')) return;
    e.respondWith(redPrimero(req, APP));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cachePrimero(req, FUENTES));
  }
});
