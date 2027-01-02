/* Dragon Fortune Deluxe — service worker
   Bump CACHE when any precached asset changes to force an update. */
const CACHE = 'dfd-v2.0.3-motion1';

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/game.css?v=2.0.3-rc1',
  './css/v6-lift.css?v=2.0.2-rc1',
  './css/imperial.css?v=2.0.2-rc1',
  './css/temple.css?v=2.0.2-rc1',
  './css/royal.css?v=2.0.2-rc1',
  './css/sound-motion.css?v=2.0.2-rc1',
  './css/ios-parity.css?v=2.0.2-rc1',
  './awakening.css?v=2.0.2-rc1',
  './css/motion-presentation.css?v=motion1',
  './treasure/bonus.css?v=2.0.2-rc1',
  './treasure/vault.jpg?v=2.0.2-rc1',
  './treasure/coin.png?v=2.0.2-rc1',
  './assets/fonts/TradeWinds-Regular.ttf?v=2.0.2-rc1',
  './js/config.js?v=2.0.3-rc1',
  './js/save.js?v=2.0.3-rc1',
  './js/analytics.js?v=2.0.2-rc1',
  './js/audio.js?v=2.0.2-rc2',
  './js/fx.js?v=2.0.2-rc1',
  './js/ui.js?v=2.0.2-rc1',
  './js/achievements.js?v=2.0.2-rc1',
  './js/engine.js?v=2.0.2-rc1',
  './js/dragon.js?v=2.0.2-rc1',
  './js/bonus.js?v=2.0.2-rc1',
  './js/monetize.js?v=2.0.3-rc1',
  './js/onboarding.js?v=2.0.2-rc1',
  './js/retention.js?v=2.0.3-rc1',
  './js/main.js?v=2.0.3-rc1',
  './js/motion-presentation.js?v=motion1',
  './assets/frame0.webp?v=2.0.2-rc1',
  './assets/wins/big-win.webp?v=2.0.2-rc1',
  './assets/wins/mega-win.webp?v=2.0.2-rc1',
  './assets/wins/epic-win.webp?v=2.0.2-rc1',
  './assets/wins/jackpot.webp?v=2.0.2-rc1',
  './assets/audio/ui_click.wav?v=2.0.2-rc1',
  './assets/audio/spin_start.wav?v=2.0.2-rc1',
  './assets/audio/reel_motion.wav?v=2.0.2-rc1',
  './assets/audio/temple_music.wav?v=2.0.2-rc1',
  './assets/audio/reel_stop_1.wav?v=2.0.2-rc1',
  './assets/audio/reel_stop_2.wav?v=2.0.2-rc1',
  './assets/audio/reel_stop_3.wav?v=2.0.2-rc1',
  './assets/audio/reel_stop_4.wav?v=2.0.2-rc1',
  './assets/audio/reel_stop_5.wav?v=2.0.2-rc1',
  './assets/audio/coin.wav?v=2.0.2-rc1',
  './assets/audio/lose.wav?v=2.0.2-rc1',
  './assets/audio/anticipation.wav?v=2.0.2-rc1',
  './assets/audio/win_small.wav?v=2.0.2-rc1',
  './assets/audio/win_big.wav?v=2.0.2-rc1',
  './assets/audio/win_mega.wav?v=2.0.2-rc1',
  './assets/audio/win_epic.wav?v=2.0.2-rc1',
  './assets/audio/jackpot.wav?v=2.0.2-rc1',
  './assets/audio/bonus_trigger.wav?v=2.0.2-rc1',
  './assets/audio/free_spins.wav?v=2.0.2-rc1',
  './assets/audio/level_up.wav?v=2.0.2-rc1',
  './assets/audio/dragon_fire.wav?v=2.0.2-rc1',
  './assets/audio/dragon_roar.wav?v=2.0.2-rc1',
  './assets/audio/dragon_ready.wav?v=2.0.2-rc1',
  './assets/bg/tex0.webp?v=2.0.2-rc1',
  './assets/bg/imperial-temple.webp?v=2.0.2-rc1',
  './assets/bg/tex1.webp?v=2.0.2-rc1',
  './assets/bg/tex2.webp?v=2.0.2-rc1',
  './assets/symbols/dragon.webp?v=2.0.2-rc1',
  './assets/symbols/lion.webp?v=2.0.2-rc1',
  './assets/symbols/turtle.webp?v=2.0.2-rc1',
  './assets/symbols/koi.webp?v=2.0.2-rc1',
  './assets/symbols/lotus.webp?v=2.0.2-rc1',
  './assets/symbols/ingot.webp?v=2.0.2-rc1',
  './assets/symbols/coin.webp?v=2.0.2-rc1',
  './assets/symbols/A.webp?v=2.0.2-rc1',
  './assets/symbols/K.webp?v=2.0.2-rc1',
  './assets/symbols/Q.webp?v=2.0.2-rc1',
  './assets/symbols/J.webp?v=2.0.2-rc1',
  './assets/symbols/T.webp?v=2.0.2-rc1',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS.map(p => new Request(new URL(p, self.location.href), {cache:'reload'}))))

  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => ['dfd-v6-2-4-particles','dfd-v2.0.0-rc1','dfd-v2.0.0-cache1','dfd-v2.0.1','dfd-v2.0.1-preview2','dfd-v2.0.1-preview3','dfd-v2.0.2-rc1'].includes(k)).map(k => caches.delete(k))))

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
      fetch(req, {cache:'no-cache'})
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

