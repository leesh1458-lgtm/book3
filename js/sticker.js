/**
 * Sticker Functionality Module
 */
const Sticker = {
    init() {
        this.menu = document.getElementById('sticker-menu');
        this.btn = document.getElementById('tool-sticker');
        this._lastClickedSide = 'right';

        if (!this.menu || !this.btn) return;

        // 페이지 클릭 시 어느 쪽인지 기록
        const leftPage = document.querySelector('.diary-page-left');
        const rightPage = document.querySelector('.diary-page-right');
        if (leftPage) leftPage.addEventListener('click', () => { this._lastClickedSide = 'left'; });
        if (rightPage) rightPage.addEventListener('click', () => { this._lastClickedSide = 'right'; });

        this.bindEvents();
    },

    bindEvents() {
        // 스티커 메뉴 토글
        this.btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.menu.classList.toggle('hidden');
        });

        // 메뉴 외부 클릭 시 닫기
        document.addEventListener('click', (e) => {
            if (!this.menu.classList.contains('hidden') &&
                !this.menu.contains(e.target) &&
                e.target !== this.btn) {
                this.menu.classList.add('hidden');
            }
        });

        // 이모지 클릭
        this.menu.querySelectorAll('.emoji-grid span').forEach(item => {
            item.addEventListener('click', () => {
                this.addSticker(item.textContent);
                this.menu.classList.add('hidden');
            });
        });
    },

    getTargetLayer() {
        const side = this._lastClickedSide || 'right';
        const pageContainer = document.querySelector(`.diary-page-${side}`);
        let targetLayer = null;

        if (pageContainer) {
            // Find the active view within the correct page side, then find the multimedia layer inside it.
            const activeView = pageContainer.querySelector('.view-content.active');
            if (activeView) {
                targetLayer = activeView.querySelector('.multimedia-layer');
            }
        }

        // Fallback if the above fails
        if (!targetLayer && pageContainer) {
            targetLayer = pageContainer.querySelector('.multimedia-layer');
        }

        return targetLayer;
    },

    addTape(tapeClass) {
        const el = document.createElement('div');
        el.className = `inserted-item washi-tape ${tapeClass}`;

        // fixed 포지션으로 화면에 바로 표시
        el.style.position = 'fixed';
        el.style.left = (100 + Math.random() * 300) + 'px';
        el.style.top = (100 + Math.random() * 200) + 'px';
        el.style.zIndex = '9999';

        const delBtn = document.createElement('button');
        delBtn.className = 'item-delete-btn';
        delBtn.innerHTML = '<i class="fas fa-times"></i>';
        delBtn.onclick = (e) => { e.stopPropagation(); el.remove(); };
        el.appendChild(delBtn);

        document.body.appendChild(el);
        this.makeDraggable(el);
    },

    addSticker(emoji) {
        const targetLayer = this.getTargetLayer();
        if (!targetLayer) return;

        const el = document.createElement('div');
        el.className = 'inserted-item sticker';
        el.textContent = emoji;

        el.style.left = (50 + Math.random() * 50) + 'px';
        el.style.top = (50 + Math.random() * 50) + 'px';

        const delBtn = document.createElement('button');
        delBtn.className = 'item-delete-btn';
        delBtn.innerHTML = '<i class="fas fa-times"></i>';
        delBtn.onclick = (e) => { e.stopPropagation(); el.remove(); };
        el.appendChild(delBtn);

        targetLayer.appendChild(el);
        this.makeDraggable(el);
    },

    makeDraggable(el) {
        let isDragging = false;
        let startX, startY, initialLeft, initialTop;

        const onMouseDown = (e) => {
            if (e.target.closest('.item-delete-btn')) return;
            if (e.cancelable) e.preventDefault();
            e.stopPropagation();
            isDragging = true;
            el.classList.add('grabbing');

            const clientX = e.clientX || (e.touches && e.touches.length > 0 ? e.touches[0].clientX : 0);
            const clientY = e.clientY || (e.touches && e.touches.length > 0 ? e.touches[0].clientY : 0);

            startX = clientX;
            startY = clientY;
            initialLeft = el.offsetLeft;
            initialTop = el.offsetTop;

            const onMouseMove = (e) => {
                if (!isDragging) return;
                if (e.cancelable) e.preventDefault();
                const cx = e.clientX || (e.touches ? e.touches[0].clientX : 0);
                const cy = e.clientY || (e.touches ? e.touches[0].clientY : 0);
                
                // 확대 배율 고려: 뷰포트에서의 이동 거리를 배율로 나누어 실제 요소의 위치 계산
                const scale = (window.UI && window.UI.currentScale) ? window.UI.currentScale : 1;
                el.style.left = `${initialLeft + (cx - startX) / scale}px`;
                el.style.top = `${initialTop + (cy - startY) / scale}px`;
            };

            const onMouseUp = () => {
                isDragging = false;
                el.classList.remove('grabbing');
                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);
                document.removeEventListener('touchmove', onMouseMove);
                document.removeEventListener('touchend', onMouseUp);
            };

            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
            document.addEventListener('touchmove', onMouseMove, { passive: false });
            document.addEventListener('touchend', onMouseUp, { passive: true });
        };

        el.style.touchAction = 'none'; // Prevent scroll while dragging stickers
        el.addEventListener('mousedown', onMouseDown);
        el.addEventListener('touchstart', onMouseDown, { passive: false });
    }
};

document.addEventListener('DOMContentLoaded', () => Sticker.init());