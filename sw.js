// Offline cache: every file the page needs is fetched once at install, so the lesson works with no network.
const VERSION = "msa-v1";
const FILES = [
  "./", "index.html", "assets/css/styles.css", "assets/favicon.svg",
  "assets/js/app.js", "assets/js/content.js", "assets/js/ga.js", "assets/js/i18n.js", "assets/js/lesson.js", "assets/js/play.js", "assets/js/three-kit.js",
  "assets/vendor/three.module.min.js",
  "assets/fonts/almarai-400.woff2", "assets/fonts/almarai-700.woff2", "assets/fonts/archivo-700.woff2",
  "assets/fonts/inter-400.woff2", "assets/fonts/inter-600.woff2", "assets/fonts/inter-700.woff2",
  "assets/fonts/jetbrains-mono-500.woff2", "assets/fonts/jetbrains-mono-700.woff2",
];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
