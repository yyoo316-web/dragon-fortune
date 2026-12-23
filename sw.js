/* Dragon Fortune Deluxe — service worker
   Bump CACHE when any precached asset changes to force an update. */
const CACHE = 'dfd-v2.0.0-rc1';

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/game.css?v=2.0.0-rc1',
  './css/v6-lift.css?v=2.0.0-rc1',
  './css/imperial.css?v=2.0.0-rc1',
  './css/temple.css?v=2.0.0-rc1',
  './css/royal.css?v=2.0.0-rc1',
  './css/sound-motion.css?v=2.0.0-rc1',
  './assets/fonts/TradeWinds-Regular.ttf',
  './js/config.js?v=2.0.0-rc1',
  './js/save.js?v=2.0.0-rc1',
  './js/analytics.js?v=2.0.0-rc1',
  './js/audio.js?v=2.0.0-rc1',
  './js/fx.js?v=2.0.0-rc1',
  './js/ui.js?v=2.0.0-rc1',
  './js/achievements.js?v=2.0.0-rc1',
  './js/engine.js?v=2.0.0-rc1',
  './js/dragon.js?v=2.0.0-rc1',
  './js/bonus.js?v=2.0.0-rc1',
  './js/monetize.js?v=2.0.0-rc1',
  './js/onboarding.js?v=2.0.0-rc1',
  './js/retention.js?v=2.0.0-rc1',
  './js/main.js?v=2.0.0-rc1',
  './assets/frame0.webp',
  './assets/wins/big-win.webp',
  './assets/wins/mega-win.webp',
  './assets/wins/epic-win.webp',
  './assets/wins/jackpot.webp',
  './assets/audio/ui_click.wav',
  './assets/audio/spin_start.wav',
  './assets/audio/reel_motion.wav',
  './assets/audio/temple_music.wav',
  './assets/audio/reel_stop_1.wav',
  './assets/audio/reel_stop_2.wav',
  './assets/audio/reel_stop_3.wav',
  './assets/audio/reel_stop_4.wav',
  './assets/audio/reel_stop_5.wav',
  './assets/audio/coin.wav',
  './assets/audio/lose.wav',
  './assets/audio/anticipation.wav',
  './assets/audio/win_small.wav',
  './assets/audio/win_big.wav',
  './assets/audio/win_mega.wav',
  './assets/audio/win_epic.wav',
  './assets/audio/jackpot.wav',
  './assets/audio/bonus_trigger.wav',
  './assets/audio/free_spins.wav',
  './assets/audio/level_up.wav',
  './assets/audio/dragon_fire.wav',
  './assets/audio/dragon_roar.wav',
  './assets/audio/dragon_ready.wav',
  './assets/bg/tex0.webp',
  './assets/bg/imperial-temple.webp',
  './assets/bg/tex1.webp',
  './assets/bg/tex2.webp',
  './assets/symbols/dragon.webp',
  './assets/symbols/lion.webp',
  './assets/symbols/turtle.webp',
  './assets/symbols/koi.webp',
  './assets/symbols/lotus.webp',
  './assets/symbols/ingot.webp',
  './assets/symbols/coin.webp',
  './assets/symbols/A.webp',
  './assets/symbols/K.webp',
  './assets/symbols/Q.webp',
  './assets/symbols/J.webp',
  './assets/symbols/T.webp',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))

  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k === 'dfd-v6-2-4-particles').map(k => caches.delete(k))))

  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  /* Never cache Google Fonts / third-party — go straight to network */
  if (url.origin !== self.location.origin) return;

  /* Navigation requests: network-first so updates land, fall back to cached shell offline */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          if(res.ok) caches.open(CACHE).then(c => c.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.open(CACHE).then(c=>c.match('./index.html').then(r => r || c.match('./'))))
    );
    return;
  }

  /* Everything else: cache-first, then network (and cache the result) */
  event.respondWith(
    caches.open(CACHE).then(c=>c.match(req)).then(cached => {
      if (cached) return cached;
      return fetch(req).then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
    })
  );
});
