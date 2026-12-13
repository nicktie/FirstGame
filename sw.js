const CACHE = 'wanees-v120';
const RUNTIME = 'wanees-runtime-v5';

// Standalone game files come from the shared registry (games.js) so adding a
// game needs no edit here. Fall back to a static list if the import fails.
let GAME_FILES = ['./colors.html', './iram.html', './borj.html', './wanees3d.html', './tetris.html', './meow.html', './arqam.html'];
try { importScripts('games.js'); if (self.WANEES_GAME_FILES && self.WANEES_GAME_FILES.length) GAME_FILES = self.WANEES_GAME_FILES; } catch (e) { /* keep fallback */ }

const CORE = ['./', './index.html', './games.js', './game-core.css', './game-core.js', './manifest.json',
  // split-out styles/scripts of index.html (extracted 1:1, same load order)
  './app.css', './app.js', './app-boards.js', './app-shell.js', './dino.css', './dino.js', './brainrot.css', './brainrot.js',
  './space.css', './space.js', './waneesgame.css', './waneesgame.js', './boards-polish.css',
  './icon-192.png', './icon-512.png', './questions.json',
  './wanees-logo-base.png?v=1', './wanees-logo-text.png?v=1',
  './char-wanees.png', './char-lulu.png', './char-kaaboul.png'];
const ASSETS = CORE.concat(GAME_FILES);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== RUNTIME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never intercept realtime / analytics traffic
  if (/firebaseio|firebasedatabase|google-analytics|googletagmanager/.test(url.hostname)) return;

  // HTML: network-first so updates always appear when online; cache fallback when offline
  if (req.mode === 'navigate' || req.destination === 'document') {
    e.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; })
        .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // Stale-while-revalidate for fonts + Firebase SDK + same-origin assets
  // (instant from cache, but refresh in background so updates land on next load)
  const isCacheable = url.origin === location.origin || /gstatic|googleapis/.test(url.hostname);
  if (isCacheable) {
    e.respondWith(
      caches.match(req).then(cached => {
        const network = fetch(req).then(res => {
          if (res.ok) caches.open(RUNTIME).then(c => c.put(req, res.clone()));
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
    return;
  }
  // Anything else: pass-through
});
