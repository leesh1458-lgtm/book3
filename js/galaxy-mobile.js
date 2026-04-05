/**
 * Galaxy Mobile Dedicated Logic
 * Handles transitions and UI layout for phone-sized screens
 */
const GalaxyMobile = {
    currentActiveView: 'shelf',
    currentRoomIndex: 0,

    init() {
        console.log("Galaxy Mobile Module Initialized");
        this.setupNavObserver();
        this.setupDiaryAnimation();
        this.updateMobileHeaderDate();
        this.setupToolbarToggle();

        // 언어 변경 리스너 추가
        window.addEventListener('languageChanged', () => {
            this.updateMobileHeaderDate();
            this.renderMobileWallCalendar();
        });
    },

    setupToolbarToggle() {
        // Handle retractable toolbar in diary modal
        document.addEventListener('click', (e) => {
            const handle = e.target.closest('.toolbar-handle');
            if (handle) {
                const toolbar = handle.closest('.diary-toolbar');
                if (toolbar) {
                    toolbar.classList.toggle('expanded');

                    // Add haptic feedback if available
                    if (window.navigator && window.navigator.vibrate) {
                        window.navigator.vibrate(10);
                    }
                }
            }
        });
    },

    slideRoom(index) {
        const slider = document.getElementById('m-room-slider');
        const dots = document.querySelectorAll('.m-dot');
        if (!slider) return;

        this.currentRoomIndex = index;
        slider.style.transform = `translateX(-${index * 100}vw)`;

        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === index);
        });
    },

    initTouchSlider() {
        const slider = document.getElementById('m-room-slider');
        if (!slider) return;

        let startX = 0;
        let isDragging = false;

        slider.addEventListener('touchstart', (e) => {
            startX = e.touches[0].clientX;
            isDragging = true;
        }, { passive: true });

        slider.addEventListener('touchend', (e) => {
            if (!isDragging) return;
            const endX = e.changedTouches[0].clientX;
            const diff = startX - endX;

            if (Math.abs(diff) > 50) { // Threshold
                if (diff > 0 && this.currentRoomIndex === 0) {
                    this.slideRoom(1);
                } else if (diff < 0 && this.currentRoomIndex === 1) {
                    this.slideRoom(0);
                }
            }
            isDragging = false;
        }, { passive: true });
    },

    renderMobileShelfGrid() {
        if (window.UI) window.UI.renderBookshelf();
    },

    switchView(target) {
        // 1. Update active state of nav items
        this.updateNavActive(target);

        // 2. Handle views
        const mobileShelf = document.getElementById('mobile-shelf-view');
        const modal = document.getElementById('diary-modal');
        const settingsModal = document.getElementById('settings-modal');
        const mobileSettingsModal = document.getElementById('mobile-settings-modal');

        if (target === 'shelf') {
            // 서재 보기: 다른 모달 숨기고 서재 노출
            if (modal) modal.classList.add('hidden');
            if (settingsModal) settingsModal.classList.add('hidden');
            if (mobileSettingsModal) {
                mobileSettingsModal.classList.add('hidden');
                mobileSettingsModal.style.display = 'none';
            }
            if (mobileShelf) {
                mobileShelf.classList.remove('hidden');
                mobileShelf.style.display = 'block';
            }
            document.body.classList.remove('modal-open');
            this.currentActiveView = 'shelf';
        } else if (target === 'settings') {
            console.log("GalaxyMobile: Switching to Settings View...");

            // 1. Ensure modal is ready
            if (mobileSettingsModal) {
                console.log("GalaxyMobile: Mobile Settings Modal found");

                // Show modal first
                mobileSettingsModal.classList.remove('hidden');
                mobileSettingsModal.style.cssText = "display: flex !important; visibility: visible !important; opacity: 1 !important; z-index: 2147483647 !important; position: fixed !important; top: 0 !important; left: 0 !important; width: 100vw !important; height: 100vh !important;";

                // Initialize data directly
                if (window.Settings && window.Settings.data) {
                    const mFontSelect = document.getElementById('m-set-font-size');
                    if (mFontSelect) mFontSelect.value = window.Settings.data.fontSize;
                    const mlangSelect = document.getElementById('m-set-language');
                    if (mlangSelect) mlangSelect.value = window.Settings.data.language;
                }
                if (window.UI && typeof window.UI.renderCategorySettings === 'function') {
                    window.UI.renderCategorySettings();
                }
            } else {
                console.error("GalaxyMobile: Mobile Settings Modal NOT FOUND in DOM!");
            }

            this.updateNavActive('settings');
            this.currentActiveView = 'settings';
        } else {
            // 다이어리 관련 뷰 (calendar, diary, weekly, exercise, finance, sticker, note 등)
            this.currentActiveView = target;
            if (settingsModal) settingsModal.classList.add('hidden');
            if (mobileSettingsModal) {
                mobileSettingsModal.classList.add('hidden');
                mobileSettingsModal.style.display = 'none';
            }

            if (mobileShelf) {
                mobileShelf.classList.add('hidden');
                mobileShelf.style.display = 'none';
            }

            if (modal) {
                modal.classList.remove('hidden');
                modal.style.display = 'flex';
                document.body.classList.add('modal-open');

                // 해당 탭 클릭 (월간/주간/노트 등 내부 뷰 전환)
                const tab = document.querySelector(`.index-tab[data-target="${target}"]`);
                if (tab) {
                    tab.click();
                } else if (target === 'note') {
                    const noteTab = document.querySelector('.index-tab[data-target="note"]');
                    if (noteTab) noteTab.click();
                }
            }
        }
    },

    setupNavObserver() {
        // Observe which tab is active in the diary and update bottom nav
        const observer = new MutationObserver(() => {
            if (!document.body.classList.contains('is-mobile')) return;

            // 설정창이 열려있는 동안에는 하단 네비게이션을 'settings'로 유지
            const mSettingsModal = document.getElementById('mobile-settings-modal');
            if (mSettingsModal && !mSettingsModal.classList.contains('hidden')) {
                this.updateNavActive('settings');
                return;
            }

            const modal = document.getElementById('diary-modal');
            if (modal && modal.classList.contains('hidden')) {
                this.updateNavActive('shelf');
            } else {
                const activeTab = document.querySelector('.index-tab.active');
                if (activeTab) {
                    this.updateNavActive(activeTab.dataset.target);
                }
                this.updateMobileHeaderDate();
            }
        });

        const modal = document.getElementById('diary-modal');
        if (modal) {
            observer.observe(modal, { attributes: true, attributeFilter: ['class'] });
        }

        // Also observe tab changes
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('index-tab')) {
                setTimeout(() => {
                    this.updateNavActive(e.target.dataset.target);
                }, 50);
            }
        });
    },

    updateNavActive(target) {
        document.querySelectorAll('.galaxy-bottom-nav .nav-item').forEach(item => {
            item.classList.remove('active');
        });

        // '다이어리' 관련 뷰들은 '다이어리' 탭을 활성화
        const diaryRelatedViews = ['calendar', 'diary', 'exercise', 'finance', 'sticker', 'weekly', 'event', 'note'];
        if (diaryRelatedViews.includes(target)) {
            const diaryNav = document.querySelector('.galaxy-bottom-nav .nav-item[data-target="calendar"]');
            if (diaryNav) diaryNav.classList.add('active');
        } else {
            // '서재', '설정' 등은 직접 매칭
            const targetNav = document.querySelector(`.galaxy-bottom-nav .nav-item[data-target="${target}"]`);
            if (targetNav) targetNav.classList.add('active');
        }
    },

    updateShelfOnData() {
        // Initial render
        setTimeout(() => this.renderMobileShelfGrid(), 500);
    },

    setupDiaryAnimation() {
        const mDeskDiary = document.getElementById('m-desk-diary');
        if (!mDeskDiary) return;

        mDeskDiary.onclick = (e) => {
            e.stopPropagation();
            if (mDeskDiary.classList.contains('is-open')) {
                // Already open, trigger modal
                if (window.UI) {
                    const today = new Date();
                    const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;
                    window.UI.openDiaryModal({
                        title: "",
                        date: dateStr
                    });
                }
            } else {
                // Just open the animation
                mDeskDiary.classList.add('is-open');
            }
        };

        // Close when clicking elsewhere
        document.addEventListener('click', (e) => {
            if (!mDeskDiary.contains(e.target)) {
                mDeskDiary.classList.remove('is-open');
            }
        });
    },

    updateMobileHeaderDate() {
        this.renderMobileWallCalendar();

        const titleElem = document.getElementById('m-month-title');
        if (!titleElem) return;

        // If UI.currentViewDate exists, use it, otherwise use today
        let dateObj = new Date();
        if (window.UI && window.UI.currentViewDate) {
            dateObj = new Date(window.UI.currentViewDate);
        }

        const lang = window.Settings ? window.Settings.data.language : 'ko';
        const locale = lang === 'ko' ? 'ko-KR' : 'en-US';
        if (lang === 'ko') {
            const month = dateObj.getMonth() + 1;
            const day = dateObj.getDate();
            titleElem.textContent = `${month}월 ${day}일`;
        } else {
            const monthStr = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(dateObj);
            const dayStr = dateObj.getDate();
            titleElem.textContent = `${monthStr} ${dayStr}`;
        }

        // 날짜 클릭 시 Date Picker 실행 (날짜 변경 기능)
        if (!titleElem.dataset.clickAttached) {
            titleElem.style.cursor = 'pointer';
            titleElem.onclick = (e) => {
                e.stopPropagation();
                const input = document.createElement('input');
                input.type = 'date';
                input.style.cssText = 'position:fixed; top:0; left:0; width:0; height:0; opacity:0; pointer-events:none;';
                document.body.appendChild(input);

                const d = window.UI && window.UI.currentViewDate ? window.UI.currentViewDate : new Date();
                const y = d.getFullYear();
                const m = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                input.value = `${y}-${m}-${day}`;

                input.onchange = (ev) => {
                    if (ev.target.value) {
                        const [ny, nm, nd] = ev.target.value.split('-');
                        const dateStr = `${ny}. ${nm}. ${nd}`;
                        if (window.UI) window.UI.openDiaryModal({ date: dateStr, title: '' });
                    }
                    input.remove();
                };
                input.oncancel = () => input.remove();
                input.onblur = () => input.remove();

                if ('showPicker' in HTMLInputElement.prototype) {
                    input.showPicker();
                } else {
                    input.click();
                }
            };
            titleElem.dataset.clickAttached = 'true';
        }
    },

    renderMobileWallCalendar() {
        const container = document.querySelector('.m-wall-calendar');
        if (!container) return;

        let dateObj = new Date();
        if (window.UI && window.UI.currentViewDate) {
            dateObj = new Date(window.UI.currentViewDate);
        }

        const year = dateObj.getFullYear();
        const month = dateObj.getMonth();
        const today = new Date();

        const lang = window.Settings ? window.Settings.data.language : 'ko';
        let monthText = '';
        if (lang === 'ko') {
            monthText = `${year}. ${month + 1}`;
        } else {
            monthText = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(dateObj).toUpperCase();
        }

        const firstDay = new Date(year, month, 1).getDay();
        const lastDate = new Date(year, month + 1, 0).getDate();

        let daysHtml = '';
        for (let i = 0; i < firstDay; i++) {
            daysHtml += `<span></span>`;
        }

        for (let d = 1; d <= lastDate; d++) {
            const isToday = (today.getFullYear() === year && today.getMonth() === month && today.getDate() === d);
            const dateStr = `${year}. ${String(month + 1).padStart(2, '0')}. ${String(d).padStart(2, '0')}`;

            daysHtml += `<span class="${isToday ? 'm-today' : ''}" onclick="window.UI.openDiaryModal({date: '${dateStr}', title: ''}); event.stopPropagation();">${d}</span>`;
        }

        container.innerHTML = `
            <div class="m-cal-header" onclick="window.GalaxyMobile.triggerDatePicker()">${monthText}</div>
            <div class="m-cal-grid">
                <div class="m-cal-day-labels">
                    <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
                </div>
                <div class="m-cal-days">
                    ${daysHtml}
                </div>
            </div>
        `;
    },

    triggerDatePicker() {
        const titleElem = document.getElementById('m-month-title');
        if (titleElem && titleElem.onclick) {
            // 상단 헤더의 날짜 선택 기능을 재사용
            titleElem.click();
        } else if (window.UI) {
            // 헤더가 없는 경우 기본 동작
            window.UI.openDiaryModal({ date: window.UI.getFormattedDate(new Date()).replace(/-/g, '. '), title: '' });
        }
    }
};

window.GalaxyMobile = GalaxyMobile;
document.addEventListener('DOMContentLoaded', () => {
    GalaxyMobile.init();
});


/* ===================================================================
 * PWA 설치 감지 & 플로팅 위젯 시스템
 * ================================================================== */

/**
 * PWA 설치/실행 감지
 */
const PWAInstall = {
    deferredPrompt: null,

    init() {
        // PWA(standalone 또는 fullscreen) 모드 감지
        const isPWA = window.matchMedia('(display-mode: standalone)').matches
            || window.matchMedia('(display-mode: fullscreen)').matches
            || window.navigator.standalone === true; // iOS Safari

        if (isPWA) {
            document.body.classList.add('is-pwa');
            console.log('Running as PWA');
        } else {
            console.log('Running in browser');
        }

        // Android Chrome / Samsung Internet PWA 설치 이벤트 캐치
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            this.deferredPrompt = e;
            // 배너는 CSS로 자동 표시됨 (body.is-mobile:not(.is-pwa))
        });

        // 설치 완료 감지
        window.addEventListener('appinstalled', () => {
            document.body.classList.add('is-pwa');
            const banner = document.getElementById('pwa-install-banner');
            if (banner) banner.style.display = 'none';
            console.log('PWA installed!');
        });
    },

    async install() {
        if (this.deferredPrompt) {
            this.deferredPrompt.prompt();
            const { outcome } = await this.deferredPrompt.userChoice;
            if (outcome === 'accepted') {
                document.body.classList.add('is-pwa');
            }
            this.deferredPrompt = null;
        } else {
            // Samsung Internet / iOS - 수동 안내
            alert('삼성 인터넷: 메뉴(⋮) → "홈 화면에 추가"\n크롬: 메뉴(⋮) → "앱 설치" 또는 "홈 화면에 추가"');
        }
    }
};

/**
 * 타이머/스톱워치 플로팅 위젯 관리
 * 에디터 창이 닫혀도 타이머 상태를 상단에 표시
 */
const TimerWidget = {
    widgetInterval: null,

    init() {
        this.update();
        // 0.5초마다 위젯 갱신 (배터리 절약을 위해 1초로도 OK)
        this.widgetInterval = setInterval(() => this.update(), 500);
    },

    update() {
        const widget = document.getElementById('timer-float-widget');
        const fwDisplay = document.getElementById('fw-display');
        const fwLabel = document.getElementById('fw-label');
        const fwIcon = document.getElementById('fw-icon-inner');
        if (!widget || !fwDisplay) return;

        const exercise = window.Exercise;
        if (!exercise) return;

        // 운동 에디터가 열려있으면 위젯 숨기기
        const editorWindow = document.getElementById('exercise-editor-window');
        const editorVisible = editorWindow && !editorWindow.classList.contains('hidden');

        let shouldShow = false;
        let displayTime = '';
        let label = '';
        let isTimer = false;
        let isUrgent = false;

        if (exercise.isSwRunning || exercise.swSeconds > 0) {
            // 스톱워치 표시
            const h = Math.floor(exercise.swSeconds / 3600);
            const m = String(Math.floor((exercise.swSeconds % 3600) / 60)).padStart(2, '0');
            const s = String(exercise.swSeconds % 60).padStart(2, '0');
            displayTime = h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
            label = exercise.isSwRunning ? '⏱ 측정중' : '⏸ 일시정지';
            shouldShow = !editorVisible;
            if (fwIcon) fwIcon.className = 'fas fa-stopwatch';
        }

        if (exercise.isTmRunning || exercise.tmTotalSeconds > 0) {
            // 타이머가 실행 중이면 스톱워치보다 우선
            const m = String(Math.floor(exercise.tmTotalSeconds / 60)).padStart(2, '0');
            const s = String(exercise.tmTotalSeconds % 60).padStart(2, '0');
            displayTime = `${m}:${s}`;
            label = exercise.isTmRunning ? '⏲ 타이머' : '⏸ 일시정지';
            isTimer = true;
            isUrgent = exercise.tmTotalSeconds <= 10 && exercise.isTmRunning;
            shouldShow = !editorVisible;
            if (fwIcon) fwIcon.className = 'fas fa-hourglass-half';
        }

        if (shouldShow && displayTime) {
            document.body.classList.add('timer-float-visible');
            fwDisplay.textContent = displayTime;
            fwDisplay.className = 'fw-time' + (isTimer ? ' red' : '');
            if (fwLabel) fwLabel.textContent = label;
            widget.classList.toggle('urgent', isUrgent);
        } else {
            document.body.classList.remove('timer-float-visible');
        }
    }
};

// Exercise 모듈에 위젯에서 열기 기능 추가
if (!window.Exercise) window.Exercise = {};
const _origExerciseOpenFromWidget = () => {
    const exercise = window.Exercise;
    if (!exercise) return;

    // 1. 다이어리 모달 열기 및 운동 탭으로 전환
    if (window.GalaxyMobile && typeof window.GalaxyMobile.switchView === 'function') {
        window.GalaxyMobile.switchView('exercise');
    }

    // 2. 운동 에디터 열기
    const win = document.getElementById('exercise-editor-window');
    if (win) {
        win.classList.remove('hidden');

        // 3. 실행 중인 도구(스톱워치/타이머) 활성화
        setTimeout(() => {
            if (exercise.isTmRunning || exercise.tmTotalSeconds > 0) {
                exercise.activateTool('timer');
            } else if (exercise.isSwRunning || exercise.swSeconds > 0) {
                exercise.activateTool('stopwatch');
            }
        }, 100);
    }
};

// 초기화
window.PWAInstall = PWAInstall;
window.TimerWidget = TimerWidget;

document.addEventListener('DOMContentLoaded', () => {
    PWAInstall.init();
    TimerWidget.init();

    // Exercise 모듈에 위젯 클릭 기능 연결
    setTimeout(() => {
        if (window.Exercise) {
            window.Exercise.openFromWidget = _origExerciseOpenFromWidget;
        }
    }, 500);
});
