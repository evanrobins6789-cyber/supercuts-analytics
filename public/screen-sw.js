// Service worker for the TV screen player (public/screen.html), 2026-12-06.
// Registered with scope '/screen', so it never touches the main app.
// It only keeps a copy of screen.html itself: when a Pi boots with no internet
// (or before its Wi-Fi connects), Chromium gets the saved page instead of the
// "no internet" dino page, and the page then plays its pictures/videos from
// IndexedDB. Every other request (check-in, manifest, media) goes straight to
// the network as before.
var CACHE = 'screen-page-v1';
var PAGE = '/screen.html';

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.mode !== 'navigate') return;
  if (new URL(req.url).pathname !== PAGE) return;
  e.respondWith(caches.open(CACHE).then(function (cache) {
    var ctrl = new AbortController();
    var t = setTimeout(function () { ctrl.abort(); }, 10000);
    return fetch(req, { signal: ctrl.signal }).then(function (res) {
      clearTimeout(t);
      if (res.ok) cache.put(PAGE, res.clone());
      return res;
    }).catch(function (err) {
      clearTimeout(t);
      return cache.match(PAGE).then(function (hit) { if (hit) return hit; throw err; });
    });
  }));
});
