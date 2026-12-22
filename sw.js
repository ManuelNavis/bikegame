const CACHE = 'trace700-v8-split-controls-20261222';

const ASSETS = [
    './',
    './index.html',
    './manifest.webmanifest',
    './icon-192.png',
    './icon-512.png',
    './honda-data.js',
    './motos-data.js',
    './audio-data.js',
    './game.js'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE)
            .then(cache => cache.addAll(
                ASSETS.map(path => new Request(path, {cache: 'reload'}))
            ))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys.filter(k => k.startsWith('trace700-') && k !== CACHE)
                    .map(k => caches.delete(k))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET' ||
        new URL(event.request.url).origin !== self.location.origin) return;

    event.respondWith(
        caches.match(event.request)
            .then(hit => hit || fetch(event.request))
    );
});
