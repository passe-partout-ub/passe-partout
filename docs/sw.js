/**
 * Service worker minimal de la version web : il rend la page installable et permet
 * de la rouvrir hors connexion. Le réseau est toujours prioritaire (pas de version périmée).
 * Les appels aux API (NCBI, doi.org, Crossref) ne passent pas par ici.
 */
const VERSION = '1.5.0-46c655c5d9';
const ASSETS = [
  "./",
  "./Passe-Partout-info.pdf",
  "./confidentialite.html",
  "./core/access.js",
  "./core/batch.js",
  "./core/bibliography.js",
  "./core/bookmarklet.js",
  "./core/data/proxys-france.js",
  "./core/doi.js",
  "./core/establishments.js",
  "./core/fallback.js",
  "./core/history.js",
  "./core/i18n/en.js",
  "./core/i18n/fr.js",
  "./core/i18n/index.js",
  "./core/index.js",
  "./core/needhost.js",
  "./core/pagemeta.js",
  "./core/parse.js",
  "./core/project.js",
  "./core/proxy.js",
  "./core/resolve.js",
  "./core/ris.js",
  "./core/settings.js",
  "./core/share.js",
  "./core/sites.js",
  "./core/storage.js",
  "./core/text.js",
  "./core/title.js",
  "./core/urls.js",
  "./etablissements.html",
  "./icons/icon-16.png",
  "./icons/icon-192.png",
  "./icons/icon-32.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/logo-64.png",
  "./index.html",
  "./info.css",
  "./info.html",
  "./main.js",
  "./manifest.webmanifest",
  "./pastilles.js",
  "./platform.js",
  "./privacy.html",
  "./stats.js",
  "./telephone.html",
  "./ui/app.css",
  "./ui/app.js",
  "./ui/badge.js",
  "./ui/dom.js",
  "./ui/picker.js"
];
const CACHE = `passe-partout-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Lien partagé (?url=, ?text=, ?title=) : on sert la page sans envoyer ces paramètres au serveur d'hébergement.
  // La page lit elle-même l'adresse partagée, dans le navigateur.
  if (request.mode === 'navigate' && ['url', 'text', 'title'].some((k) => url.searchParams.has(k))) {
    const page = new URL('./', self.registration.scope).href;
    event.respondWith(caches.match(page).then((cached) => cached || fetch(page)));
    return;
  }
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: true }).then((cached) => cached || Response.error())),
  );
});
