// 简单的缓存策略 — 离线可用
const CACHE = 'poker-v1';
const FILES = [
  '.',
  'index.html',
  'css/main.css', 'css/table.css', 'css/player.css', 'css/controls.css', 'css/shop.css', 'css/lobby.css', 'css/animations.css',
  'js/constants.js', 'js/card.js', 'js/hand-evaluator.js', 'js/game-state.js', 'js/dealer.js',
  'js/ai-player.js', 'js/storage.js', 'js/economy.js', 'js/shop.js', 'js/ads.js',
  'js/ui-renderer.js', 'js/app.js', 'js/network.js', 'js/online-game.js', 'js/lobby-ui.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request))
  );
});
