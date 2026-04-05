/**
 * Internationalization (i18n) Module
 */
const I18n = {
    translations: {
        ko: {
            // Settings
            'settings.title': '설정',
            'settings.system_control': '시스템 제어',
            'settings.user_profile': '사용자 프로필',
            'settings.cloud_sync': '클라우드 동기화',
            'settings.login_desc': '로그인하시면 데이터를 안전하게 동기화할 수 있습니다.',
            'settings.login_email_placeholder': '이메일 주소',
            'settings.login_password_placeholder': '비밀번호',
            'settings.login': '로그인',
            'settings.signup': '회원가입',
            'settings.or': '또는',
            'settings.login_google': 'Google 로그인',
            'settings.logout': '로그아웃',
            'settings.app_system': '앱 시스템',
            'settings.font_size_label': '기본 글꼴 크기',
            'settings.font_size.small_desc': '작게 (Small)',
            'settings.font_size.medium_desc': '보통 (Medium)',
            'settings.font_size.large_desc': '크게 (Large)',
            'settings.event_categories': '일정 카테고리',
            'settings.danger_zone': '위험 구역',
            'settings.font_size': '글자 크기',
            'settings.font_size.small': '작게',
            'settings.font_size.medium': '중간',
            'settings.font_size.large': '크게',
            'settings.language': '언어',
            'settings.language.ko': '한국어',
            'settings.language.en': 'English',
            'settings.notifications': '알림',
            'settings.notifications.desc': '타이머 종료 등 알림 받기',
            'settings.data_management': '데이터 관리',
            'settings.reset_all': '모든 데이터 초기화',
            'settings.reset_all.confirm': '모든 기록(일기, 일정, 운동, 재정)이 삭제됩니다. 정말 초기화하시겠습니까?',
            'settings.category_management': '카테고리 관리',
            'settings.add_category': '추가',
            'settings.add_category.placeholder': '새 항목 이름',
            'settings.save': '저장',
            'settings.close': '닫기',
            'settings.login_request': '로그인하여 데이터를 안전하게 보관하세요.',
            'settings.login.google': 'Google 계정으로 로그인',

            // Main UI
            'nav.shelf': '서재',
            'nav.diary': '다이어리',
            'nav.settings': '설정',

            // Tabs
            'tab.monthly': '월간',
            'tab.weekly': '주간',
            'tab.events': '일정',
            'tab.notes': '노트',
            'tab.diary': '다이어리',
            'tab.exercise': '운동',
            'tab.finance': '가계부',

            // Index Page
            'index.contents': 'CONTENTS',
            'index.owned_by': 'OWNED BY',
            'index.guest': 'GUEST',

            // Planner Page
            'planner.routine': 'Routine',
            'planner.todo': 'To do',
            'planner.memo': 'Memo',
            'planner.notes': 'Notes',
            'planner.sleep': 'sleep',
            'planner.weather': 'weather',
            'planner.study': 'study',
            'planner.mood': 'mood',
            'planner.water': 'water',
            'planner.placeholder_title': '',

            // Weekly Page
            'weekly.planner': 'PLANNER',
            'weekly.schedule': 'SCHEDULE',
            'weekly.habit_trackers': 'HABIT TRACKERS',
            'weekly.reflections': 'WEEKLY REFLECTIONS',
            'weekly.reflections': 'WEEKLY REFLECTIONS',
            'weekly.reflections_placeholder': '이번 주를 되돌아보며 메모를 남겨주세요...',

            // Toolbar & Tools (Editor)
            'tool.pen': '펜',
            'tool.eraser': '지우개',
            'tool.color': '펜 색상',
            'tool.size': '펜 굵기',
            'tool.size_thin': '얇게',
            'tool.size_normal': '보통',
            'tool.size_thick': '두껍게',
            'tool.image': '이미지',
            'tool.sticker': '스티커',
            'tool.todo': '할일 메모',
            'todo.add_postit': '포스트잇 추가',
            'tool.save': '저장',
            'tool.delete': '삭제',
            'tool.fullscreen': '전체화면',
            'tool.close': '닫기',
            'tool.emoji_title': 'Emojis',
            'tool.tape_title': 'Tape',
            'tool.tape_pink': '분홍 테이프',
            'tool.tape_blue': '파랑 테이프',
            'tool.tape_tan': '갈색 테이프',
            'tool.tape_yellow': '노랑 테이프',
            'tool.tape_heart': '하트 테이프',
            'tool.tape_green': '초록 테이프',

            // Exercise Dashboard
            'exercise.subtitle': 'Training Overview',
            'exercise.title': '운동 대시보드 요약',
            'exercise.most_freq': '가장 빈번한 운동',
            'exercise.weekly': '주간 운동 횟수',
            'exercise.duration': '이번 달 총 시간',
            'exercise.activity_trend': '활동 추적 트렌드',
            'exercise.filter_placeholder': '종목 필터링 (예: 벤치프레스)...',
            'exercise.pr_title': '운동 종목별 최고 기록 PR',
            'exercise.notes_placeholder': '운동 기록의 상세 내용을 적어주세요...',
            'exercise.sessions': '회',
            'exercise.metric.auto': '자동 (무게/거리)',
            'exercise.metric.volume': '총 볼륨 (Volume)',
            'exercise.metric.count': '운동 횟수 (Count)',

            // Finance Dashboard
            'finance.subtitle': 'Economic Overview',
            'finance.title': '재정 대시보드 요약',
            'finance.monthly_total': '이번 달 총 지출',
            'finance.vs_last_month': '지난달 대비 증감',
            'finance.category_summary': '카테고리별 지출 요약',
            'finance.recent_list': '최근 가계부 지출 내역',
            'finance.empty_list': '이번 달 기록이 없습니다.',
            'finance.confirm_delete': '이 기록을 삭제하시겠습니까?',
            'finance.category.food': '식비',
            'finance.category.transport': '교통',
            'finance.category.cafe': '카페/간식',
            'finance.category.shopping': '쇼핑',
            'finance.category.medical': '의료/건강',
            'finance.category.housing': '주거/통신',
            'finance.category.education': '교육/학습',
            'finance.category.hobby': '취미/문화',
            'finance.category.other': '기타',
            'exercise.this_week': '이번 주',
            'exercise.log_diary': '운동 기록 다이어리',
            'finance.log_diary': '소비 & 재정 다이어리',
            'exercise.all_activities': '모든 종목',
            'finance.all_categories': '모든 카테고리',
            'exercise.activity.running': '러닝',
            'exercise.activity.weight': '웨이트',
            'exercise.activity.interval': '인터벌',
            'exercise.activity.walking': '걷기',
            'exercise.activity.mountain': '마이마운틴',
            'exercise.activity.swimming': '수영',
            'exercise.activity.cycling': '사이클',
            'exercise.pr_empty': '운동 기록에 <b>종목명 무게kg</b> 형식으로 입력하면 자동으로 추출됩니다.',
        },
        en: {
            // Settings
            'settings.title': 'Settings',
            'settings.system_control': 'SYSTEM CONTROL',
            'settings.user_profile': 'User Profile',
            'settings.cloud_sync': 'Cloud Sync',
            'settings.login_desc': 'Log in to sync your data securely.',
            'settings.login_email_placeholder': 'Email Address',
            'settings.login_password_placeholder': 'Password',
            'settings.login': 'Login',
            'settings.signup': 'Sign Up',
            'settings.or': 'OR',
            'settings.login_google': 'Sign in with Google',
            'settings.logout': 'Logout',
            'settings.app_system': 'App System',
            'settings.font_size_label': 'Default Font Size',
            'settings.font_size.small_desc': 'Small',
            'settings.font_size.medium_desc': 'Medium',
            'settings.font_size.large_desc': 'Large',
            'settings.event_categories': 'Event Categories',
            'settings.danger_zone': 'Danger Zone',
            'settings.font_size': 'Font Size',
            'settings.font_size.small': 'Small',
            'settings.font_size.medium': 'Medium',
            'settings.font_size.large': 'Large',
            'settings.language': 'Language',
            'settings.language.ko': '한국어',
            'settings.language.en': 'English',
            'settings.notifications': 'Notifications',
            'settings.notifications.desc': 'Get alerts for timers, etc.',
            'settings.data_management': 'Data Management',
            'settings.reset_all': 'Reset All Data',
            'settings.reset_all.confirm': 'All records (diaries, events, workouts, finances) will be deleted. Are you sure you want to reset?',
            'settings.category_management': 'Category Management',
            'settings.add_category': 'Add',
            'settings.add_category.placeholder': 'New category name',
            'settings.save': 'Save',
            'settings.close': 'Close',
            'settings.login_request': 'Log in to keep your data safe.',
            'settings.login.google': 'Sign in with Google',

            // Main UI
            'nav.shelf': 'Shelf',
            'nav.diary': 'Diary',
            'nav.settings': 'Settings',

            // Tabs
            'tab.monthly': 'Monthly',
            'tab.weekly': 'Weekly',
            'tab.events': 'Planner',
            'tab.notes': 'Notes',
            'tab.diary': 'Diary',
            'tab.exercise': 'Exercise',
            'tab.finance': 'Finance',

            // Index Page
            'index.contents': 'CONTENTS',
            'index.owned_by': 'OWNED BY',
            'index.guest': 'GUEST',

            // Planner Page
            'planner.routine': 'Routine',
            'planner.todo': 'To do',
            'planner.memo': 'Memo',
            'planner.notes': 'Notes',
            'planner.sleep': 'sleep',
            'planner.weather': 'weather',
            'planner.study': 'study',
            'planner.mood': 'mood',
            'planner.water': 'water',
            'planner.placeholder_title': "",

            // Weekly Page
            'weekly.planner': 'PLANNER',
            'weekly.schedule': 'SCHEDULE',
            'weekly.habit_trackers': 'HABIT TRACKERS',
            'weekly.reflections': 'WEEKLY REFLECTIONS',
            'weekly.reflections': 'WEEKLY REFLECTIONS',
            'weekly.reflections_placeholder': 'Reflect on the week and leave a note...',

            // Toolbar & Tools (Editor)
            'tool.pen': 'Pen',
            'tool.eraser': 'Eraser',
            'tool.color': 'Pen Color',
            'tool.size': 'Pen Size',
            'tool.size_thin': 'Thin',
            'tool.size_normal': 'Normal',
            'tool.size_thick': 'Thick',
            'tool.image': 'Image',
            'tool.sticker': 'Sticker',
            'tool.todo': 'To-Do',
            'todo.add_postit': 'Add Post-it',
            'tool.save': 'Save',
            'tool.delete': 'Delete',
            'tool.fullscreen': 'Fullscreen',
            'tool.close': 'Close',
            'tool.emoji_title': 'Emojis',
            'tool.tape_title': 'Tape',
            'tool.tape_pink': 'Pink Tape',
            'tool.tape_blue': 'Blue Tape',
            'tool.tape_tan': 'Tan Tape',
            'tool.tape_yellow': 'Yellow Tape',
            'tool.tape_heart': 'Heart Tape',
            'tool.tape_green': 'Green Tape',

            // Exercise Dashboard
            'exercise.subtitle': 'Training Overview',
            'exercise.title': 'Exercise Dashboard Summary',
            'exercise.most_freq': 'Most Frequent Exercise',
            'exercise.weekly': 'Weekly Workout Count',
            'exercise.duration': 'Total Time This Month',
            'exercise.activity_trend': 'Activity Track Trend',
            'exercise.filter_placeholder': 'Filter activities (e.g., Bench Press)...',
            'exercise.pr_title': 'Personal Records by Activity',
            'exercise.notes_placeholder': 'Please detail your workout record...',
            'exercise.sessions': 'sessions',
            'exercise.this_week': 'This Week',
            'exercise.pr_empty': 'Enter <b>Activity Weightkg</b> in your logs to extract PRs automatically.',
            'exercise.metric.auto': 'Auto (Weight/Distance)',
            'exercise.metric.volume': 'Total Volume',
            'exercise.metric.count': 'Workout Count',

            // Finance Dashboard
            'finance.subtitle': 'Economic Overview',
            'finance.title': 'Finance Dashboard Summary',
            'finance.monthly_total': 'Total Spent This Month',
            'finance.vs_last_month': 'Change vs Last Month',
            'finance.category_summary': 'Spend Summary by Category',
            'finance.recent_list': 'Recent Finance Records',
            'finance.empty_list': 'No records for this month.',
            'finance.confirm_delete': 'Are you sure you want to delete this record?',
            'finance.category.food': 'Food',
            'finance.category.transport': 'Transport',
            'finance.category.cafe': 'Cafe/Snack',
            'finance.category.shopping': 'Shopping',
            'finance.category.medical': 'Medical',
            'finance.category.housing': 'Housing',
            'finance.category.education': 'Education',
            'finance.category.hobby': 'Hobby',
            'finance.category.other': 'Others',
            'exercise.log_diary': 'Exercise Log Diary',
            'finance.log_diary': 'Spending & Finance Diary',
            'exercise.all_activities': 'All Activities',
            'finance.all_categories': 'All Categories',
            'exercise.activity.running': 'Running',
            'exercise.activity.weight': 'Weights',
            'exercise.activity.interval': 'Interval',
            'exercise.activity.walking': 'Walking',
            'exercise.activity.mountain': 'Mountain',
            'exercise.activity.swimming': 'Swimming',
            'exercise.activity.cycling': 'Cycling',
        }
    },

    currentLanguage: 'ko',

    setLanguage(lang) {
        this.currentLanguage = this.translations[lang] ? lang : 'ko';
        document.documentElement.lang = this.currentLanguage;
        this.translatePage();

        // 언어 변경 이벤트 발생
        window.dispatchEvent(new CustomEvent('languageChanged', { detail: { language: this.currentLanguage } }));
    },

    translate(key) {
        return this.translations[this.currentLanguage][key] || key;
    },

    translatePage() {
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.dataset.i18n;
            const translation = this.translate(key);

            const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);

            // 1. 속성 번역 (data-i18n-attr이 명시된 경우)
            if (el.dataset.i18nAttr) {
                const attrs = el.dataset.i18nAttr.split(',');
                attrs.forEach(attr => {
                    el.setAttribute(attr.trim(), translation);
                });
            }

            // 2. 텍스트 번역
            // data-i18n-attr이 없거나, 있더라도 textContent를 채워야 하는 일반적인 경우
            // (input 등의 폼 요소는 속성 번역만 진행)
            if (!isInput) {
                // 자식 요소가 없거나 텍스트 노드 위주인 경우에만 textContent 업데이트
                if (el.children.length === 0) {
                    el.textContent = translation;
                }
            }
        });
    }
};

window.I18n = I18n;