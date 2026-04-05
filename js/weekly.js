const Weekly = {
    data: {}, // { "2026-03-09": { ... }, ... }

    init() {
        this.loadData();
        this.attachEvents();
    },

    getWeekKey() {
        if (!window.Calendar || !window.Calendar.weeklyDate) return 'default';
        const d = new Date(window.Calendar.weeklyDate);
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(d.setDate(diff));
        return monday.toISOString().split('T')[0];
    },

    loadData() {
        const saved = localStorage.getItem('study_diary_weekly_data_v2');
        if (saved) {
            this.data = JSON.parse(saved);
        }
        this.applyData();
    },

    saveData() {
        const weekKey = this.getWeekKey();
        if (!this.data[weekKey]) this.data[weekKey] = {};

        const editables = document.querySelectorAll('[contenteditable="true"][id^="w-"], [id^="weekly-notes-textarea"], [id^="weekly-bottom-notes-textarea"], [id="weekly-sticky-note"]');
        editables.forEach(el => {
            if (el.tagName === 'TEXTAREA') {
                this.data[weekKey][el.id] = { val: el.value };
            } else {
                this.data[weekKey][el.id] = {
                    html: el.innerHTML,
                    bg: el.style.backgroundColor,
                    color: el.style.color
                };
            }
        });
        this.saveCheckboxes(weekKey);
        this.saveHabitDots(weekKey);
        localStorage.setItem('study_diary_weekly_data_v2', JSON.stringify(this.data));
    },

    saveCheckboxes(weekKey) {
        if (!this.data[weekKey]) this.data[weekKey] = {};
        const chks = document.querySelectorAll('.w-chk');
        const states = Array.from(chks).map(c => c.checked);
        this.data[weekKey]['checkbox_states'] = states;
    },

    loadCheckboxes(weekKey) {
        const chks = document.querySelectorAll('.w-chk');
        // 초기화
        chks.forEach(c => c.checked = false);

        if (this.data[weekKey] && this.data[weekKey]['checkbox_states']) {
            this.data[weekKey]['checkbox_states'].forEach((checked, i) => {
                if (chks[i]) chks[i].checked = checked;
            });
        }
    },

    applyData() {
        const weekKey = this.getWeekKey();
        const weekData = this.data[weekKey] || {};

        // 모든 입력 필드 초기화 후 데이터 있으면 채우기
        const editables = document.querySelectorAll('[contenteditable="true"][id^="w-"], [id^="weekly-notes-textarea"], [id^="weekly-bottom-notes-textarea"], [id="weekly-sticky-note"]');
        editables.forEach(el => {
            // 현재 사용자가 입력 중인 요소는 덮어씌우지 않음
            if (document.activeElement === el) return;

            const item = weekData[el.id];
            if (el.tagName === 'TEXTAREA') {
                el.value = (item && item.val) !== undefined ? item.val : '';
            } else {
                let defaultContent = '';
                if (el.id.includes('prior')) {
                    const num = el.id.split('-').pop();
                    defaultContent = num + '. ';
                }

                el.innerHTML = (item && item.html !== undefined) ? item.html : defaultContent;

                if (item && item.bg) el.style.backgroundColor = item.bg;
                else el.style.backgroundColor = '';
                if (item && item.color) el.style.color = item.color;
                else el.style.color = '';
            }
        });

        this.loadCheckboxes(weekKey);
        this.loadHabitDots(weekKey);
    },

    attachEvents() {
        document.addEventListener('blur', (e) => {
            if (e.target.id && (e.target.id.startsWith('w-') || e.target.id.startsWith('weekly-'))) {
                this.saveData();
            }
        }, true);

        document.addEventListener('keydown', (e) => {
            // [Fix] 전역 contenteditable 요소에서 엔터가 막히는 문제 수정 (주간 뷰 요소인 'w-'로 시작하는 경우만 제한)
            if (e.key === 'Enter' && e.target.getAttribute('contenteditable') === 'true' && e.target.id && e.target.id.startsWith('w-')) {
                e.preventDefault();
                e.target.blur();
            }
        });

        document.addEventListener('change', (e) => {
            if (e.target.classList.contains('w-chk')) {
                this.saveData();
            }
        });

        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('w-dots')) {
                e.target.classList.toggle('i-active');
                if (e.target.classList.contains('i-active')) {
                    e.target.textContent = '●';
                } else {
                    e.target.textContent = '○';
                }
                this.saveData();
            }
        });
    },

    saveHabitDots(weekKey) {
        const habitContainers = document.querySelectorAll('.w-habit');
        const habitDotsData = [];
        habitContainers.forEach((container) => {
            const dots = container.querySelectorAll('.w-dots');
            const states = Array.from(dots).map(d => d.classList.contains('i-active'));
            habitDotsData.push(states);
        });
        this.data[weekKey]['habit_dots'] = habitDotsData;
    },

    loadHabitDots(weekKey) {
        const habitContainers = document.querySelectorAll('.w-habit');
        // 초기화
        habitContainers.forEach(container => {
            container.querySelectorAll('.w-dots').forEach(dot => {
                dot.classList.remove('i-active');
                dot.textContent = '○';
            });
        });

        if (this.data[weekKey] && this.data[weekKey]['habit_dots']) {
            this.data[weekKey]['habit_dots'].forEach((states, rowIndex) => {
                if (habitContainers[rowIndex]) {
                    const dots = habitContainers[rowIndex].querySelectorAll('.w-dots');
                    states.forEach((active, dotIndex) => {
                        if (dots[dotIndex]) {
                            if (active) {
                                dots[dotIndex].classList.add('i-active');
                                dots[dotIndex].textContent = '●';
                            }
                        }
                    });
                }
            });
        }
    }
};

window.Weekly = Weekly;
document.addEventListener('DOMContentLoaded', () => Weekly.init());
