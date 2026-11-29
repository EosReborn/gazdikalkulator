// Service worker: azonnal a gyorsítótárból szolgál (gyors, offline is működik), közben a háttérben frissít (stale-while-revalidate).
var CACHE = "gazdikucko-v9";
var ASSETS = ["./", "index.html", "style.css", "app.js", "data/foods.js", "data/plants.js", "data/site.js", "manifest.webmanifest",
  "fonts/inter-latin-wght-normal.woff2", "fonts/inter-latin-ext-wght-normal.woff2",
  "icons/favicon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/logo.webp", "icons/logo-dark.webp", "img/hero.webp", "img/hero.jpg"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: req.mode === "navigate" }).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      }).catch(function () { return hit || (req.mode === "navigate" ? caches.match("index.html") : undefined); });
      return hit || net;
    })
  );
});
