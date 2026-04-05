const CACHE_NAME = 'diary-cache-v3';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './styles.css',
    './main.js',
    './css/galaxy-mobile.css',
    './css/books.css',
    './css/calendar.css',
    './css/dashboard-premium.css',
    './js/ui.js',
    './js/calendar.js',
    './js/settings.js',
    './js/exercise.js',
    './js/finance.js',
    './js/galaxy-mobile.js',
    './js/weekly.js',
    './js/text-toolbar.js',
    './js/sticker.js',
    './js/i18n.js',
    './manifest.json',
    './favicon.svg'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('Caching app shell v3');
                return cache.addAll(ASSETS_TO_CACHE);
            })
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
    // 타이머/스톱워치 상태는 localStorage에 저장되므로
    // 페이지가 닫혀도 재시작 시 복원됨
    event.respondWith(
        fetch(event.request)
            .then((response) => {
                if (!response || response.status !== 200 || event.request.method !== 'GET') {
                    return response;
                }
                const responseToCache = response.clone();
                caches.open(CACHE_NAME)
                    .then((cache) => {
                        cache.put(event.request, responseToCache);
                    });
                return response;
            })
            .catch(() => {
                return caches.match(event.request)
                    .then((cachedResponse) => {
                        if (cachedResponse) {
                            return cachedResponse;
                        }
                        if (event.request.mode === 'navigate') {
                            return caches.match('./index.html');
                        }
                    });
            })
    );
});
