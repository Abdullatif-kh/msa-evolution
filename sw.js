// Offline cache: every file the page needs is fetched once at install, so the whole game works with no network.
const VERSION = "msa-1.1.0";
const FILES = [
  "./", "index.html", "assets/css/styles.css", "assets/favicon.svg",
  "assets/js/app.js", "assets/js/board3d.js", "assets/js/dna.js", "assets/js/game.js", "assets/js/ga.js", "assets/js/i18n.js", "assets/js/kit.js",
  "assets/js/levels-a.js", "assets/js/levels-b.js", "assets/js/play.js", "assets/js/run.js", "assets/js/theme.js",
  "assets/vendor/three.module.min.js",
  "assets/fonts/zain-400-arabic.woff2", "assets/fonts/zain-400-latin.woff2", "assets/fonts/zain-700-arabic.woff2",
  "assets/fonts/zain-700-latin.woff2", "assets/fonts/zain-800-arabic.woff2", "assets/fonts/zain-800-latin.woff2",
];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
