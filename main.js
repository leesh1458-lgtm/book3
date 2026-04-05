/* Main Entry Point */

const App = {
    init() {
        console.log("My Study Diary Initialized");
        this.handleResize();
        window.addEventListener('resize', () => this.handleResize());
    },

    handleResize() {
        const width = window.innerWidth;
        const height = window.innerHeight;
        const container = document.getElementById('app-container');

        // iPad landscape is wider than tall and generally over 1024px wide.
        // This will be treated as a desktop/tablet view, hiding the bottom nav.
        if (width > height && width >= 1024) {
            container.classList.add('is-ipad');
            container.classList.remove('is-mobile', 'is-tablet');
            document.body.classList.add('is-ipad');
            document.body.classList.remove('is-mobile', 'is-tablet');
        } else {
            // Phones or iPad in portrait mode will get the mobile layout.
            container.classList.add('is-mobile');
            container.classList.remove('is-ipad', 'is-tablet');
            document.body.classList.add('is-mobile');
            document.body.classList.remove('is-ipad', 'is-tablet');
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    App.init();

    // PWA Manifest 동적 로드 (file:// 프로토콜에서 CORS 에러 방지)
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
        const manifestLink = document.createElement('link');
        manifestLink.rel = 'manifest';
        manifestLink.href = './manifest.json';
        document.head.appendChild(manifestLink);
    }

    // PWA용 서비스 워커 등록
    if ('serviceWorker' in navigator) {
        // file:// 프로토콜 등에서는 지원되지 않으므로 http/https 환경에서만 등록 시도
        if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('./sw.js')
                    .then(registration => {
                        console.log('ServiceWorker registration successful with scope: ', registration.scope);
                    })
                    .catch(error => {
                        console.error('ServiceWorker registration failed: ', error);
                    });
            });
        }
    }

    // PWA 설치 프롬프트 캡처 (선택 사항)
    window.addEventListener('beforeinstallprompt', (e) => {
        // e.preventDefault(); // 원한다면 자동 프롬프트를 막고 커스텀 UI를 띄울 수 있음
        console.log('Ready to install as PWA');
    });
});
