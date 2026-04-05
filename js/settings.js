/**
 * Settings Module
 */
const Settings = {
    data: {
        fontSize: 'medium',
        notificationsEnabled: false,
        language: 'ko',
        darkMode: true
    },

    init() {
        console.log("Settings module initialized");
        this.loadSettings();
        this.setupEventListeners();
        this.applySettings();
    },

    loadSettings() {
        const saved = localStorage.getItem('study_diary_settings');
        if (saved) {
            this.data = JSON.parse(saved);
        }
    },

    saveSettings() {
        // 알림 활성화 시 권한 요청
        if (this.data.notificationsEnabled && Notification.permission === 'default') {
            Notification.requestPermission().then(permission => {
                if (permission !== 'granted') {
                    this.data.notificationsEnabled = false;
                    // 권한 거부 시 설정값을 다시 저장
                    localStorage.setItem('study_diary_settings', JSON.stringify(this.data));
                }
            });
        }
        localStorage.setItem('study_diary_settings', JSON.stringify(this.data));
        this.applySettings();
        this.saveToCloud();
    },

    applySettings() {
        // 폰트 크기 반영
        const isKorean = this.data.language === 'ko';
        let baseSize;
        switch (this.data.fontSize) {
            case 'large':
                baseSize = 18;
                break;
            case 'small':
                baseSize = 14;
                break;
            default: // medium
                baseSize = 16;
                break;
        }
        // 한국어일 때 가독성을 위해 기본 폰트 크기를 0.5px 키웁니다.
        const finalSize = isKorean ? baseSize + 0.5 : baseSize;
        document.body.style.fontSize = `${finalSize}px`;
        document.documentElement.setAttribute('data-font-size', this.data.fontSize);

        // 언어 반영
        if (window.I18n) {
            window.I18n.setLanguage(this.data.language);
        }

        // 다크모드 반영
        if (this.data.darkMode) {
            document.body.classList.add('dark-mode');
            document.body.classList.remove('light-mode');
        } else {
            document.body.classList.remove('dark-mode');
            document.body.classList.add('light-mode');
        }
    },

    setupEventListeners() {
        // Firebase Auth 상태 변경 감지
        if (window.FirebaseSDK) {
            const { onAuthStateChanged } = window.FirebaseSDK;
            onAuthStateChanged(window.auth, (user) => {
                this.handleAuthStateChanged(user);
            });
        }

        // 언어 변경 시 즉시 적용 (Preview)
        ['set-language', 'm-set-language'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('change', (e) => {
                    this.data.language = e.target.value;
                    this.applySettings(); // 폰트 크기 및 언어 번역 즉시 적용
                    // 데스크탑/모바일 드롭다운 값 동기화
                    const otherId = id === 'set-language' ? 'm-set-language' : 'set-language';
                    const otherEl = document.getElementById(otherId);
                    if (otherEl) otherEl.value = e.target.value;

                    // 날짜 형식 UI 갱신
                    if (window.UI && window.UI.updatePlannerDate) {
                        window.UI.updatePlannerDate(window.UI.currentViewDate);
                    }
                    if (window.Calendar) {
                        window.Calendar.render();
                        window.Calendar.renderWeekly();
                        window.Calendar.renderDiaryCalendars();
                    }
                    if (window.GalaxyMobile) {
                        window.GalaxyMobile.updateMobileHeaderDate();
                    }
                });
            }
        });

        // 다크모드 변경 시 즉시 적용 (Preview)
        ['set-dark-mode', 'm-set-dark-mode'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('change', (e) => {
                    this.data.darkMode = e.target.checked;
                    this.applySettings();
                    const otherId = id === 'set-dark-mode' ? 'm-set-dark-mode' : 'set-dark-mode';
                    const otherEl = document.getElementById(otherId);
                    if (otherEl) otherEl.checked = e.target.checked;
                });
            }
        });

        // 이메일 로그인 버튼
        ['btn-login-email', 'm-btn-login-email'].forEach(btnId => {
            const btn = document.getElementById(btnId);
            if (btn) btn.onclick = async () => {
                const email = document.getElementById(btnId.startsWith('m-') ? 'm-login-email' : 'login-email').value;
                const password = document.getElementById(btnId.startsWith('m-') ? 'm-login-password' : 'login-password').value;
                if (!email || !password) {
                    alert("이메일과 비밀번호를 입력해주세요.");
                    return;
                }

                const { signInWithEmailAndPassword } = window.FirebaseSDK;
                try {
                    await signInWithEmailAndPassword(window.auth, email, password);
                } catch (error) {
                    console.error("Login failed:", error);
                    alert("로그인 실패: " + error.message);
                }
            };
        });

        // 이메일 회원가입 버튼
        ['btn-signup-email', 'm-btn-signup-email'].forEach(btnId => {
            const btn = document.getElementById(btnId);
            if (btn) btn.onclick = async () => {
                const email = document.getElementById(btnId.startsWith('m-') ? 'm-login-email' : 'login-email').value;
                const password = document.getElementById(btnId.startsWith('m-') ? 'm-login-password' : 'login-password').value;
                if (!email || !password) {
                    alert("이메일과 비밀번호를 입력해주세요.");
                    return;
                }
                if (password.length < 6) {
                    alert("비밀번호는 6자리 이상이어야 합니다.");
                    return;
                }

                const { createUserWithEmailAndPassword } = window.FirebaseSDK;
                try {
                    await createUserWithEmailAndPassword(window.auth, email, password);
                    alert("회원가입이 완료되었습니다!");
                } catch (error) {
                    console.error("Signup failed:", error);
                    alert("회원가입 실패: " + error.message);
                }
            };
        });

        // 구글 로그인 버튼
        ['btn-login-google', 'm-btn-login-google'].forEach(btnId => {
            const btn = document.getElementById(btnId);
            if (btn) btn.onclick = async () => {
                if (!window.FirebaseSDK) return;
                const { signInWithPopup, GoogleAuthProvider } = window.FirebaseSDK;
                const provider = new GoogleAuthProvider();
                try {
                    await signInWithPopup(window.auth, provider);
                } catch (error) {
                    console.error("Login failed:", error);
                    alert("로그인에 실패했습니다: " + error.message);
                }
            };
        });

        // 로그아웃 버튼
        ['btn-logout', 'm-btn-logout'].forEach(btnId => {
            const btn = document.getElementById(btnId);
            if (btn) btn.onclick = async () => {
                if (!window.FirebaseSDK) return;
                const { signOut } = window.FirebaseSDK;
                try {
                    await signOut(window.auth);
                    location.reload();
                } catch (error) {
                    console.error("Logout failed:", error);
                }
            };
        });

        // 서재 톱니바퀴 클릭 시 설정 전용 창 열기
        const gears = document.querySelector('.decor-gears');
        if (gears) {
            console.log("Decor gears found, attaching click listener");
            // 기존 핸들러 제거 후 addEventListener 사용
            gears.onclick = null;
            gears.addEventListener('click', (e) => {
                console.log("Decor gears clicked");
                e.stopPropagation();
                this.openSettings();
            });
            gears.addEventListener('touchstart', (e) => {
                e.stopPropagation();
                // 터치 시 클릭과 중복 실행 방지는 브라우저가 처리하거나 preventDefault 필요 시 추가
                this.openSettings();
            }, { passive: true });
        } else {
            console.warn("Decor gears not found in the DOM");
        }

        // 다이어리 내 설정 버튼 클릭 시 열기
        const openBtn = document.getElementById('btn-open-settings');
        if (openBtn) {
            openBtn.onclick = (e) => {
                e.stopPropagation();
                this.openSettings();
            };
        }

        // 프로필 영역 클릭 시에도 설정 열기
        const profile = document.querySelector('.diary-user-profile');
        if (profile) {
            profile.style.cursor = 'pointer';
            profile.onclick = () => this.openSettings();
        }

        // 설정 저장 버튼
        ['btn-save-settings', 'm-btn-save-settings'].forEach(btnId => {
            const btn = document.getElementById(btnId);
            if (btn) btn.onclick = () => {
                const isMobile = btnId.startsWith('m-');
                this.data.fontSize = document.getElementById(isMobile ? 'm-set-font-size' : 'set-font-size').value;
                this.data.language = document.getElementById(isMobile ? 'm-set-language' : 'set-language').value;
                this.data.darkMode = document.getElementById(isMobile ? 'm-set-dark-mode' : 'set-dark-mode').checked;
                const notificationsToggle = document.getElementById('set-notifications');
                this.data.notificationsEnabled = notificationsToggle ? notificationsToggle.checked : false;

                this.saveSettings();
                this.closeSettings();
            };
        });

        // 닫기 버튼
        ['btn-close-settings', 'm-btn-close-settings'].forEach(btnId => {
            const btn = document.getElementById(btnId);
            if (btn) btn.onclick = () => this.closeSettings();
        });

        // 데이터 초기화 버튼
        ['btn-reset-all', 'm-btn-reset-all'].forEach(btnId => {
            const btn = document.getElementById(btnId);
            if (btn) btn.onclick = () => {
                if (confirm('모든 기록(일기, 일정, 운동, 재정)이 삭제됩니다. 정말 초기화하시겠습니까?')) {
                    localStorage.clear();
                    location.reload();
                }
            };
        });

        // 모달 바깥쪽 클릭 시 닫기
        const modal = document.getElementById('settings-modal');
        if (modal) {
            modal.onclick = (e) => {
                const container = document.querySelector('.settings-book-container');
                if (e.target === modal || (container && e.target === container)) this.closeSettings();
            };
        }
    },

    handleAuthStateChanged(user) {
        const containers = [
            { login: 'auth-status-container', info: 'user-info-container', email: 'user-email', photo: 'user-photo' },
            { login: 'm-auth-status-container', info: 'm-user-info-container', email: 'm-user-email', photo: 'm-user-photo' }
        ];

        if (user) {
            containers.forEach(c => {
                const loginContainer = document.getElementById(c.login);
                const userInfoContainer = document.getElementById(c.info);
                if (loginContainer) loginContainer.classList.add('hidden');
                if (userInfoContainer) userInfoContainer.classList.remove('hidden');

                const emailEl = document.getElementById(c.email);
                const photoEl = document.getElementById(c.photo);
                if (emailEl) emailEl.textContent = user.email;
                if (photoEl) photoEl.src = user.photoURL || 'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y';
            });

            const mainName = document.getElementById('main-display-name');
            const indexOwner = document.getElementById('index-owner-display');
            const displayName = user.displayName || user.email.split('@')[0];
            if (mainName) mainName.textContent = displayName;
            if (indexOwner) indexOwner.textContent = displayName;

            this.loadSettingsFromCloud(user.uid);
            if (window.UI && window.UI.loadDataFromCloud) {
                window.UI.loadDataFromCloud(user.uid);
            }
        } else {
            containers.forEach(c => {
                const loginContainer = document.getElementById(c.login);
                const userInfoContainer = document.getElementById(c.info);
                if (loginContainer) loginContainer.classList.remove('hidden');
                if (userInfoContainer) userInfoContainer.classList.add('hidden');
            });

            const mainName = document.getElementById('main-display-name');
            const indexOwner = document.getElementById('index-owner-display');
            if (mainName) mainName.textContent = 'Welcome';
            if (indexOwner) indexOwner.textContent = 'GUEST';
        }
    },

    async loadSettingsFromCloud(uid) {
        if (!window.FirebaseSDK) return;
        const { doc, getDoc } = window.FirebaseSDK;
        try {
            const docRef = doc(window.db, "users", uid);
            const docSnap = await getDoc(docRef);

            if (docSnap.exists() && docSnap.data().settings) {
                this.data = { ...this.data, ...docSnap.data().settings }; // 로컬 기본값과 병합
                this.applySettings();

                const fontSelect = document.getElementById('set-font-size');
                if (fontSelect) fontSelect.value = this.data.fontSize;
                const mFontSelect = document.getElementById('m-set-font-size');
                if (mFontSelect) mFontSelect.value = this.data.fontSize;

                const langSelect = document.getElementById('set-language');
                if (langSelect) langSelect.value = this.data.language;
                const mlangSelect = document.getElementById('m-set-language');
                if (mlangSelect) mlangSelect.value = this.data.language;

                const darkToggle = document.getElementById('set-dark-mode');
                if (darkToggle) darkToggle.checked = this.data.darkMode;
                const mDarkToggle = document.getElementById('m-set-dark-mode');
                if (mDarkToggle) mDarkToggle.checked = this.data.darkMode;
            }
        } catch (error) {
            if (error.code === 'unavailable' || error.message.includes('offline')) {
                console.log("Settings cloud load skipped (Offline mode)");
            } else {
                console.error("Cloud load failed:", error);
            }
        }
    },

    async saveToCloud() {
        if (window.auth && window.auth.currentUser && window.FirebaseSDK) {
            const { doc, setDoc } = window.FirebaseSDK;
            try {
                await setDoc(doc(window.db, "users", window.auth.currentUser.uid), {
                    settings: this.data,
                    updatedAt: new Date()
                }, { merge: true });
                console.log("Cloud sync successful");
            } catch (error) {
                console.error("Cloud sync failed:", error);
            }
        }
    },

    openSettings() {
        // 화면 너비가 넓으면(iPad 등) 강제로 데스크탑 모달을 사용하도록 조건 추가
        const isWideScreen = window.innerWidth >= 1024;
        const isMobile = document.body.classList.contains('is-mobile') && !isWideScreen;
        const modal = document.getElementById('settings-modal');
        const mobileModal = document.getElementById('mobile-settings-modal');

        if (isMobile && mobileModal) {
            console.log("Settings.openSettings: Opening mobile modal");
            // 모바일 전용 모달 열기
            const mFontSelect = document.getElementById('m-set-font-size');
            if (mFontSelect && this.data) mFontSelect.value = this.data.fontSize;
            const mlangSelect = document.getElementById('m-set-language');
            if (mlangSelect && this.data) mlangSelect.value = this.data.language;

            // 카테고리 설정 목록 렌더링
            if (window.UI && typeof window.UI.renderCategorySettings === 'function') {
                window.UI.renderCategorySettings();
            }

            mobileModal.classList.remove('hidden');
            mobileModal.style.cssText = "display: flex !important; visibility: visible !important; opacity: 1 !important; z-index: 2147483647 !important; position: fixed !important; top: 0 !important; left: 0 !important; width: 100vw !important; height: 100vh !important;";

            if (window.GalaxyMobile && typeof window.GalaxyMobile.updateNavActive === 'function') {
                window.GalaxyMobile.updateNavActive('settings');
            }
        } else if (modal) {
            // 데스크탑 모달 열기
            const fontSelect = document.getElementById('set-font-size');
            if (fontSelect) fontSelect.value = this.data.fontSize;
            const langSelect = document.getElementById('set-language');
            if (langSelect) langSelect.value = this.data.language;

            const darkToggle = document.getElementById('set-dark-mode');
            if (darkToggle) darkToggle.checked = this.data.darkMode;

            const notificationsToggle = document.getElementById('set-notifications');
            if (notificationsToggle) {
                notificationsToggle.checked = this.data.notificationsEnabled;
            }
            modal.classList.remove('hidden');

            // 카테고리 설정 목록 렌더링
            if (window.UI && typeof window.UI.renderCategorySettings === 'function') {
                window.UI.renderCategorySettings();
            }
        }
    },


    closeSettings() {
        const modal = document.getElementById('settings-modal');
        const mobileModal = document.getElementById('mobile-settings-modal');

        if (modal) modal.classList.add('hidden');
        if (mobileModal) {
            mobileModal.classList.add('hidden');
            mobileModal.style.display = 'none';
        }

        // 모바일에서 설정 닫을 때 네비게이션 상태 복원
        if (document.body.classList.contains('is-mobile')) {
            if (window.GalaxyMobile && typeof window.GalaxyMobile.updateNavActive === 'function') {
                const diaryModal = document.getElementById('diary-modal');
                if (diaryModal && !diaryModal.classList.contains('hidden')) {
                    // 다이어리가 열려있는 상태라면 현재 탭 활성화
                    const activeTab = document.querySelector('.index-tab.active');
                    window.GalaxyMobile.updateNavActive(activeTab ? activeTab.dataset.target : 'calendar');
                } else {
                    // 다이어리가 닫혀있다면 서재 활성화
                    window.GalaxyMobile.updateNavActive('shelf');
                }
            }
        }
    }
};

window.Settings = Settings;
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Settings.init());
} else {
    Settings.init();
}
