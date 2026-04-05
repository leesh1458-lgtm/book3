
const Calendar = {
    viewDate: new Date(), // 현재 보여지는 달의 기준 날짜
    weeklyDate: new Date(), // 주간 뷰 기준 날짜
    today: new Date(),

    init() {
        this.render();
        this.renderWeekly(); // 주간 캘린더 초기화
        this.renderDiaryCalendars(); // 다이어리 내부용 캘린더 추가 로드
        this.attachEvents();

        // 언어 변경 리스너 추가
        window.addEventListener('languageChanged', () => {
            this.render();
            this.renderWeekly();
            this.renderDiaryCalendars();
        });
    },

    attachEvents() {
        const container = document.getElementById('desk-calendar');

        if (!container) return;
        container.addEventListener('click', (e) => {
            if (e.target.closest('.btn-prev')) {
                this.changeMonth(-1);
            } else if (e.target.closest('.btn-next')) {
                this.changeMonth(1);
            }
        });
    },

    changeMonth(delta) {
        // setMonth() 오버플로우 방지: 항상 1일 기준으로 새 달 생성
        const y = this.viewDate.getFullYear();
        const m = this.viewDate.getMonth();
        this.viewDate = new Date(y, m + delta, 1);
        this.render();
        this.renderDiaryCalendars(); // 달 변경 시 다이어리 캘린더도 갱신
    },

    changeWeek(delta) {
        if (window.Weekly) window.Weekly.saveData();
        this.weeklyDate.setDate(this.weeklyDate.getDate() + (delta * 7));
        this.renderWeekly();
        if (window.Weekly) window.Weekly.applyData();
    },

    renderWeekly() {
        const monthDisplay = document.getElementById('weekly-month-display');
        const weekDisplay = document.getElementById('weekly-week-display');

        // 주간 뷰가 없는 페이지일 경우 리턴
        if (!document.getElementById('weekly-left-view')) return;

        // 현재 기준 날짜의 월요일 계산
        const current = new Date(this.weeklyDate);
        const day = current.getDay();
        const diff = current.getDate() - day + (day === 0 ? -6 : 1); // 일요일이면 -6, 그 외에는 1 (월요일 기준)
        const monday = new Date(current.setDate(diff));

        // 헤더 업데이트 (월, 연도)
        if (monthDisplay) {
            const lang = window.Settings ? window.Settings.data.language : 'ko';
            const locale = lang === 'ko' ? 'ko-KR' : 'en-US';
            // 영어일 경우 대문자로 변환
            const mName = new Intl.DateTimeFormat(locale, { month: 'long' }).format(monday).toUpperCase();
            const y = monday.getFullYear();
            monthDisplay.textContent = `${mName} ${y}`;
        }

        // 주차 계산 (ISO 8601 기준 근사치)
        if (weekDisplay) {
            const d = new Date(Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate()));
            const dayNum = d.getUTCDay() || 7;
            d.setUTCDate(d.getUTCDate() + 4 - dayNum);
            const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
            const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
            weekDisplay.textContent = `( WEEK ${weekNo} )`;
        }

        // 날짜 업데이트
        let dayCols = [];
        if (document.body.classList.contains('weekly-mobile-merged')) {
            // Mobile Merged: All 7 days are in the right view
            const rightGrid = document.querySelector('#weekly-right-view .weekly-grid');
            if (rightGrid) dayCols = Array.from(rightGrid.querySelectorAll('.weekly-col'));
        } else {
            // Desktop/Tablet: Split between left (after Planner) and right
            const leftGrid = document.querySelector('#weekly-left-view .weekly-grid');
            const rightGrid = document.querySelector('#weekly-right-view .weekly-grid');
            const l = leftGrid ? Array.from(leftGrid.querySelectorAll('.weekly-col')).slice(1) : [];
            const r = rightGrid ? Array.from(rightGrid.querySelectorAll('.weekly-col')) : [];
            dayCols = [...l, ...r];
        }

        for (let i = 0; i < 7; i++) {
            const date = new Date(monday);
            date.setDate(monday.getDate() + i);

            let col = dayCols[i];

            if (col) {
                const dateEl = col.querySelector('.w-date');
                if (dateEl) {
                    dateEl.textContent = date.getDate();

                    // 오늘 날짜 표시 (선택적)
                    const isToday = this.today.getDate() === date.getDate() &&
                        this.today.getMonth() === date.getMonth() &&
                        this.today.getFullYear() === date.getFullYear();

                    if (isToday) {
                        dateEl.style.color = '#d4af37';
                        dateEl.style.fontWeight = '900';
                    } else {
                        dateEl.style.color = '';
                        dateEl.style.fontWeight = '';
                    }
                }

                // 주간 뷰에 일정 동적으로 표시 연동
                const y = date.getFullYear();
                const m = date.getMonth() + 1;
                const d = date.getDate();
                const events = this.getEventsForDate(y, m, d);

                const eventsArea = col.querySelector('.w-events-area');
                if (eventsArea) {
                    let dynamicEventsArea = eventsArea.querySelector('.w-dynamic-events');
                    if (!dynamicEventsArea) {
                        dynamicEventsArea = document.createElement('div');
                        dynamicEventsArea.className = 'w-dynamic-events';
                        dynamicEventsArea.style.display = 'flex';
                        dynamicEventsArea.style.flexDirection = 'column';
                        dynamicEventsArea.style.gap = '0'; // 줄 높이에 맞추기 위해 갭 제거
                        dynamicEventsArea.style.padding = '0'; // 내부 여백 제거
                        dynamicEventsArea.style.marginTop = '-6px'; // 부모(.w-events-area)의 padding:6px 상쇄
                        eventsArea.insertBefore(dynamicEventsArea, eventsArea.firstChild);
                    }

                    let combinedItems = events.map(ev => {
                        let priority = 1; // 기본 일정
                        let displayTitle = ev.title;

                        if (ev.type === 'exercise') priority = 2;
                        else if (ev.type === 'finance') {
                            priority = 3;
                            if (ev.amount !== undefined) {
                                const sign = ev.financeType === 'income' ? '+' : '-';
                                const name = ev.actualTitle || ev.category || ev.title;
                                displayTitle = `${name} ${sign}${ev.amount.toLocaleString()}`;
                            }
                        }
                        return { ...ev, priority, title: displayTitle };
                    });

                    // 다이어리(일기) 기록 연동
                    if (window.UI && window.UI.books) {
                        const bookshelfDate = `${y}. ${String(m).padStart(2, '0')}. ${String(d).padStart(2, '0')}`;
                        const dailyBooks = window.UI.books.filter(b => b.date === bookshelfDate && !b.exerciseBook);
                        dailyBooks.forEach(b => {
                            combinedItems.push({
                                id: b.id,
                                title: `[일기] ${b.title || '나의 일기'}`,
                                type: 'diary',
                                priority: 4,
                                dateStr: bookshelfDate
                            });
                        });
                    }

                    // 순서 정렬: 일정(1) -> 운동(2) -> 제정(3) -> 다이어리(4)
                    combinedItems.sort((a, b) => a.priority - b.priority);

                    const categoryMap = {};
                    if (window.UI && window.UI.categories) {
                        window.UI.categories.forEach(cat => { categoryMap[cat.name] = cat; categoryMap[cat.id] = cat; });
                    }

                    dynamicEventsArea.innerHTML = combinedItems.map(ev => {
                        const cat = categoryMap[ev.type] || { color: '#e1bee7', class: 'etc' };
                        // 다이어리의 경우 약간 다른 색상 부여
                        let bgColor = ev.type === 'diary' ? '#fde2e4' : cat.color;

                        // 자연스러운 반투명 효과를 위해 rgba 변환
                        if (bgColor.startsWith('#')) {
                            const r = parseInt(bgColor.slice(1, 3), 16);
                            const g = parseInt(bgColor.slice(3, 5), 16);
                            const b = parseInt(bgColor.slice(5, 7), 16);
                            bgColor = `rgba(${r}, ${g}, ${b}, 0.8)`;
                        }

                        let clickHandler = `if(window.UI){ window.UI.showEventQuickEditor(${ev.id}); }`;
                        if (ev.type === 'exercise') {
                            clickHandler = `if(window.Exercise){ window.Exercise.openEditor(null, ${ev.id}); }`;
                        } else if (ev.type === 'finance') {
                            clickHandler = `if(window.Finance){ window.Finance.openEditor(null, ${ev.id}); }`;
                        } else if (ev.type === 'diary') {
                            clickHandler = `if(window.UI){ window.UI.openDiary(${ev.id}); }`;
                        }

                        // 마스킹 테이프 스타일의 clip-path 및 회전 효과 적용
                        const clipPath = `polygon(0% 10%, 2% 0%, 4% 10%, 6% 0%, 8% 10%, 10% 0%, 90% 0%, 92% 10%, 94% 0%, 96% 10%, 98% 0%, 100% 10%, 100% 90%, 98% 100%, 96% 90%, 94% 100%, 92% 90%, 90% 100%, 10% 100%, 8% 90%, 6% 100%, 4% 90%, 2% 100%, 0% 90%)`;
                        const rotation = (Math.random() * 2 - 1).toFixed(1);

                        return `<div class="w-dynamic-event" 
                                style="background-color: ${bgColor}; 
                                       background-image: linear-gradient(90deg, rgba(255, 255, 255, 0.1) 50%, transparent 50%), linear-gradient(rgba(255, 255, 255, 0.1) 50%, transparent 50%);
                                       background-size: 4px 4px;
                                       clip-path: ${clipPath};
                                       color: #444; 
                                       font-size: 0.75rem; 
                                       height: 24px; 
                                       line-height: 24px;
                                       padding: 0 15px; 
                                       margin: 0;
                                       transform: rotate(${rotation}deg);
                                       cursor: pointer; 
                                       white-space: nowrap; 
                                       overflow: hidden; 
                                       text-overflow: ellipsis; 
                                       font-weight: 800;
                                       text-align: center;
                                       box-sizing: border-box;"
                                onmouseover="this.style.transform='rotate(0deg) scale(1.02)'; this.style.filter='brightness(1.05)';"
                                onmouseout="this.style.transform='rotate(${rotation}deg) scale(1)'; this.style.filter='';"
                                onclick="event.stopPropagation(); ${clickHandler}">
                                ${ev.title}
                            </div>`;
                    }).join('');
                }
            }
        }
        if (window.Weekly) window.Weekly.applyData();
    },

    render() {
        const calendarContainer = document.getElementById('desk-calendar');
        if (!calendarContainer) return;

        const year = this.viewDate.getFullYear();
        const month = this.viewDate.getMonth();

        // 이번 달 정보
        const firstDayIndex = new Date(year, month, 1).getDay();
        const lastDate = new Date(year, month + 1, 0).getDate();

        // 지난 달의 마지막 날짜 (시작 부분 채우기용)
        const prevLastDate = new Date(year, month, 0).getDate();

        const lang = window.Settings ? window.Settings.data.language : 'ko';
        const locale = lang === 'ko' ? 'ko-KR' : 'en-US';
        const monthName = new Intl.DateTimeFormat(locale, { month: 'long' }).format(this.viewDate);

        let html = `
            <div class="calendar-header">
                <button class="btn-prev" style="background:none;border:none;cursor:pointer;color:#5d4a3e;font-size:1rem;padding:5px;"><i class="fas fa-chevron-left"></i></button>
                <span class="month-name">${monthName} ${year}</span>
                <button class="btn-next" style="background:none;border:none;cursor:pointer;color:#5d4a3e;font-size:1rem;padding:5px;"><i class="fas fa-chevron-right"></i></button>
            </div>
            <div class="calendar-grid">
                <div class="calendar-day-label">S</div>
                <div class="calendar-day-label">M</div>
                <div class="calendar-day-label">T</div>
                <div class="calendar-day-label">W</div>
                <div class="calendar-day-label">T</div>
                <div class="calendar-day-label">F</div>
                <div class="calendar-day-label">S</div>
        `;

        // 1. 이전 달의 마지막 날짜들로 첫 주 시작 채우기
        for (let i = firstDayIndex; i > 0; i--) {
            html += `<div class="calendar-day other-month">${prevLastDate - i + 1}</div>`;
        }

        // 이번 달 날짜 채우기
        for (let day = 1; day <= lastDate; day++) {
            const isToday = this.today.getDate() === day &&
                this.today.getMonth() === month &&
                this.today.getFullYear() === year;

            const dateStr = `${year}. ${String(month + 1).padStart(2, "0")}. ${String(day).padStart(2, "0")}`;

            // 카테고리 색상 맵 생성
            const categoryMap = {};
            if (window.UI && window.UI.categories) {
                window.UI.categories.forEach(cat => {
                    categoryMap[cat.name] = cat;
                    categoryMap[cat.id] = cat;
                });
            }

            const events = []; // 메인 미니 캘린더는 일정 표시 안함
            const eventsHTML = events.map(ev => {
                const cat = categoryMap[ev.type] || { color: '#e1bee7', class: 'etc' };
                const typeClass = cat.class;
                const bgColor = cat.color;

                const clickHandler = ev.type === 'exercise'
                    ? `if(window.Exercise){ window.Exercise.openEditor(null, ${ev.id}); }`
                    : `if(window.UI){ window.UI.showEventQuickEditor(${ev.id}); }`;

                return `
                    <div class="calendar-event-label" 
                         onclick="event.stopPropagation(); ${clickHandler}"
                         style="background-color: ${bgColor};"
                         title="${ev.time} ${ev.title}">
                        ${ev.title}
                    </div>
                `;
            }).join('');


            html += `
                <div class="calendar-day ${isToday ? 'today' : ''}" 
                     style="cursor: pointer;" 
                     onclick="if(window.Calendar){ window.Calendar.jumpToEventWithDate('${dateStr}'); }">
                    <span class="day-num">${day}</span>
                </div>`;
        }

        // 3. 마지막 주에서 남은 요일 칸만 다음 달 날짜로 채우기
        const currentItems = firstDayIndex + lastDate;
        const nextDaysToShow = currentItems % 7 === 0 ? 0 : 7 - (currentItems % 7);

        for (let i = 1; i <= nextDaysToShow; i++) {
            html += `<div class="calendar-day other-month">${i}</div>`;
        }

        html += `</div>`;
        calendarContainer.innerHTML = html;
    },

    // ======== Diary 캘린더 렌더링 로직 ======== //
    renderDiaryCalendars() {
        const leftContainer = document.getElementById('diary-cal-left');
        const rightContainer = document.getElementById('diary-cal-right');
        const exerciseContainer = document.getElementById('exercise-cal-left');
        const financeContainer = document.getElementById('finance-cal-left');

        // Remove early return to ensure all containers are processed if they exist

        if (leftContainer) {
            leftContainer.innerHTML = this.buildCalendarHTML(this.viewDate, 'diary-left');
            this.attachCalendarCellEvents('diary-cal-left');
        }
        if (rightContainer) {
            const nextMonthDate = new Date(this.viewDate.getFullYear(), this.viewDate.getMonth() + 1, 1);
            rightContainer.innerHTML = this.buildCalendarHTML(nextMonthDate, 'diary-right');
            this.attachCalendarCellEvents('diary-cal-right');
        }
        if (exerciseContainer) {
            if (window.Exercise && typeof window.Exercise.renderCalendar === 'function') {
                window.Exercise.renderCalendar();
            } else {
                exerciseContainer.innerHTML = this.buildCalendarHTML(this.viewDate, 'exercise');
                this.attachCalendarCellEvents('exercise-cal-left');
            }
        }
        if (financeContainer) {
            if (window.Finance && typeof window.Finance.renderCalendar === 'function') {
                window.Finance.renderCalendar();
            } else {
                financeContainer.innerHTML = this.buildCalendarHTML(this.viewDate, 'finance');
                this.attachCalendarCellEvents('finance-cal-left');
            }
        }

        this.renderWeekly();
    },

    buildCalendarHTML(targetDate, mode = 'normal', filter = '') {
        const year = targetDate.getFullYear();
        const month = targetDate.getMonth();
        const lang = window.Settings ? window.Settings.data.language : 'ko';
        const locale = lang === 'ko' ? 'ko-KR' : 'en-US';
        const monthName = new Intl.DateTimeFormat(locale, { month: 'long' }).format(targetDate);

        let headerHTML = '';
        if (mode === 'diary-left') {
            headerHTML = `
                <div class="diary-cal-header" style="justify-content: center;">
                    <div class="diary-cal-title">${monthName} ${year}</div>
                </div>
            `;
        } else if (mode === 'diary-right') {
            headerHTML = `
                <div class="diary-cal-header" style="justify-content: center;">
                    <div class="diary-cal-title">${monthName} ${year}</div>
                </div>
            `;
        } else if (mode === 'exercise') {
            const activities = [
                { id: '러닝', key: 'exercise.activity.running' },
                { id: '웨이트', key: 'exercise.activity.weight' },
                { id: '인터벌', key: 'exercise.activity.interval' },
                { id: '걷기', key: 'exercise.activity.walking' },
                { id: '마이마운틴', key: 'exercise.activity.mountain' },
                { id: '수영', key: 'exercise.activity.swimming' },
                { id: '사이클', key: 'exercise.activity.cycling' }
            ];
            const allLabel = window.I18n ? window.I18n.translate('exercise.all_activities') : '모든 종목';
            let options = `<option value="">${allLabel}</option>`;
            activities.forEach(act => {
                const selected = (filter === act.id) ? 'selected' : '';
                const label = window.I18n ? window.I18n.translate(act.key) : act.id;
                options += `<option value="${act.id}" ${selected}>${label}</option>`;
            });

            const logTitle = window.I18n ? window.I18n.translate('exercise.log_diary') : '운동 기록 다이어리';
            headerHTML = `
                <header class="page-header" style="margin-bottom: 15px;">
                    <div class="weather-date">
                        <div class="date-text">
                            <div class="day-name" style="text-transform: uppercase; font-family: 'Outfit', sans-serif; display:flex; align-items:center; gap:10px;">
                                <button onclick="window.Calendar.changeMonth(-1)" style="background:none;border:none;cursor:pointer;font-size:1rem;color:inherit;"><i class="fas fa-chevron-left"></i></button>
                                ${monthName} ${year}
                                <button onclick="window.Calendar.changeMonth(1)" style="background:none;border:none;cursor:pointer;font-size:1rem;color:inherit;"><i class="fas fa-chevron-right"></i></button>
                            </div>
                            <div class="full-date" style="font-family: 'Nanum Myeongjo', serif;">${logTitle}</div>
                        </div>
                    </div>
                    <div class="weather-icon-wrap">
                        <select id="exe-cal-filter" onchange="if(window.Exercise){ window.Exercise.setCalendarFilter(this.value); }" 
                                style="font-family: 'Outfit', sans-serif; border: 1px solid #d4af37; border-radius: 8px; padding: 2px 6px; font-size: 0.65rem; outline: none; background: #fff; cursor: pointer; color: #d4af37; font-weight: 700; height: 24px; max-width: 100px;">
                            ${options}
                        </select>
                    </div>
                </header>
            `;
        } else if (mode === 'finance') {
            const categories = [
                { id: '식비', key: 'finance.category.food' },
                { id: '교통', key: 'finance.category.transport' },
                { id: '카페/간식', key: 'finance.category.cafe' },
                { id: '쇼핑', key: 'finance.category.shopping' },
                { id: '의료/건강', key: 'finance.category.medical' },
                { id: '주거/통신', key: 'finance.category.housing' },
                { id: '교육/학습', key: 'finance.category.education' },
                { id: '취미/문화', key: 'finance.category.hobby' },
                { id: '기타', key: 'finance.category.other' }
            ];
            const allLabel = window.I18n ? window.I18n.translate('finance.all_categories') : '모든 카테고리';
            let options = `<option value="">${allLabel}</option>`;
            categories.forEach(cat => {
                const selected = (filter === cat.id) ? 'selected' : '';
                const label = window.I18n ? window.I18n.translate(cat.key) : cat.id;
                options += `<option value="${cat.id}" ${selected}>${label}</option>`;
            });

            const logTitle = window.I18n ? window.I18n.translate('finance.log_diary') : '소비 & 재정 다이어리';
            headerHTML = `
                <header class="page-header" style="margin-bottom: 15px;">
                    <div class="weather-date">
                        <div class="date-text">
                            <div class="day-name" style="text-transform: uppercase; font-family: 'Outfit', sans-serif; display:flex; align-items:center; gap:10px;">
                                <button onclick="window.Calendar.changeMonth(-1)" style="background:none;border:none;cursor:pointer;font-size:1rem;color:inherit;"><i class="fas fa-chevron-left"></i></button>
                                ${monthName} ${year}
                                <button onclick="window.Calendar.changeMonth(1)" style="background:none;border:none;cursor:pointer;font-size:1rem;color:inherit;"><i class="fas fa-chevron-right"></i></button>
                            </div>
                            <div class="full-date" style="font-family: 'Nanum Myeongjo', serif;">${logTitle}</div>
                        </div>
                    </div>
                    <div class="weather-icon-wrap">
                        <select id="fin-cal-filter" onchange="if(window.Finance){ window.Finance.setCalendarFilter(this.value); }" 
                                style="font-family: 'Outfit', sans-serif; border: 1px solid #2980b9; border-radius: 8px; padding: 2px 6px; font-size: 0.65rem; outline: none; background: #fff; cursor: pointer; color: #2980b9; font-weight: 700; height: 24px; max-width: 100px;">
                            ${options}
                        </select>
                    </div>
                </header>
            `;
        } else { // Default normal mode, though not explicitly used for diary-cal-left/right anymore
            headerHTML = `
                <div class="diary-cal-header" style="justify-content: center;">
                    <div class="diary-cal-title">${monthName} ${year}</div>
                </div>
            `;
        }

        let gridHTML = `<div class="diary-cal-grid">`;
        const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        dayLabels.forEach(label => {
            gridHTML += `<div class="diary-cal-day-label">${label}</div>`;
        });

        const firstDayIndex = new Date(year, month, 1).getDay();
        const lastDate = new Date(year, month + 1, 0).getDate();
        const prevLastDate = new Date(year, month, 0).getDate();

        // 지난달
        for (let i = firstDayIndex; i > 0; i--) {
            gridHTML += `<div class="diary-cal-cell other-month"><div class="diary-cal-date-num">${prevLastDate - i + 1}</div></div>`;
        }

        // 이번달
        for (let day = 1; day <= lastDate; day++) {
            const isToday = this.today.getDate() === day && this.today.getMonth() === month && this.today.getFullYear() === year;
            const dateStr = `${year}. ${String(month + 1).padStart(2, '0')}. ${String(day).padStart(2, '0')}`;

            // 이벤트 데이터 (내용만)
            const isoDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            // 카테고리 맵 (공용)
            const categoryMap = {};
            if (window.UI && window.UI.categories) {
                window.UI.categories.forEach(cat => {
                    categoryMap[cat.name] = cat;
                    categoryMap[cat.id] = cat;
                });
            }

            const events = this.getEventsForDate(year, month + 1, day, filter, mode);
            const eventsHTML = events.map(ev => {
                const cat = categoryMap[ev.type] || { color: '#e1bee7', class: 'etc' };
                let bgColor = cat.color;

                // 가계부 카테고리별 파스텔 색상 맵
                if (ev.type === 'finance' && ev.category) {
                    const financeColorMap = {
                        '식비': '#ffb7b2',      // 연분홍
                        '교통': '#b2e2f2',      // 파스텔 블루
                        '카페/간식': '#ffebb2',    // 크림 옐로우
                        '쇼핑': '#e2b2f2',      // 연보라
                        '의료/건강': '#b2f2b2',    // 민트 그린
                        '주거/통신': '#f2d2b2',    // 부드러운 주황
                        '교육/학습': '#ffcc99',    // 살구색
                        '취미/문화': '#b2f2e2',    // 연한 청록
                        '기타': '#eeeeee',      // 연한 그레이
                        '월급/수입': '#c7f9cc'     // 연두 (수입용)
                    };
                    if (financeColorMap[ev.category]) {
                        bgColor = financeColorMap[ev.category];
                    }
                }

                const isStart = (isoDate === ev.startDate);
                const isEnd = (isoDate === ev.endDate);
                const isMulti = (ev.startDate !== ev.endDate);

                let connClass = '';
                if (isMulti) {
                    if (isStart) connClass = ' conn-start';
                    else if (isEnd) connClass = ' conn-end';
                    else connClass = ' conn-mid';
                }

                let clickHandler = `if(window.UI){ window.UI.showEventQuickEditor(${ev.id}); }`;
                if (ev.type === 'exercise') {
                    clickHandler = `if(window.Exercise){ window.Exercise.openEditor(null, ${ev.id}); }`;
                } else if (ev.type === 'finance') {
                    clickHandler = `if(window.Finance){ window.Finance.openEditor(null, ${ev.id}); }`;
                }

                let eventDisplay = ev.title;
                if (mode === 'finance' && ev.type === 'finance' && ev.amount !== undefined) {
                    const sign = ev.financeType === 'income' ? '+' : '-';
                    eventDisplay = `${sign}${ev.amount.toLocaleString()}`;
                }

                return `
                    <div class="diary-cal-event${connClass}" 
                         style="background-color: ${bgColor}; cursor: pointer; pointer-events: auto; z-index: 10;"
                         onclick="event.stopPropagation(); ${clickHandler}">
                        ${eventDisplay}
                    </div>
                `;
            }).join('');



            gridHTML += `
                <div class="diary-cal-cell ${isToday ? 'today' : ''}" 
                     style="cursor: pointer;" 
                     data-day="${day}" data-mon="${month + 1}" data-yr="${year}" data-mode="${mode}">
                    <div class="diary-cal-date-num">${day}</div>
                    <div class="diary-cal-events-container">${eventsHTML}</div>
                </div>`;
        }

        // 3. 마지막 주에서 남은 요일 칸만 다음 달 날짜로 채우기
        const currentItems = firstDayIndex + lastDate;
        const nextDaysToShow = currentItems % 7 === 0 ? 0 : 7 - (currentItems % 7);
        for (let i = 1; i <= nextDaysToShow; i++) {
            gridHTML += `<div class="diary-cal-cell other-month"><div class="diary-cal-date-num">${i}</div></div>`;
        }

        gridHTML += `</div>`;
        return headerHTML + gridHTML;
    },

    getEventsForDate(y, m, d, filter = '', mode = '') {
        if (!window.UI || !window.UI.events) return [];
        const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

        return window.UI.events.filter(ev => {
            // plannerOnly 이벤트는 캘린더에 표시하지 않음
            if (ev.plannerOnly) return false;

            const dateMatch = dateStr >= ev.startDate && dateStr <= ev.endDate;
            if (!dateMatch) return false;

            // 운동 캘린더에서는 운동 기록만 표시
            if (mode === 'exercise') {
                if (ev.type !== 'exercise') return false;
                if (filter) {
                    return ev.title.includes(`[${filter}]`);
                }
                return true;
            }

            // 가계부 캘린더에서는 기록만 표시
            if (mode === 'finance') {
                if (ev.type !== 'finance') return false;
                if (filter && ev.category !== filter) return false;
                return true;
            }

            return true;
        });
    },

    getMarkType(year, month, day) {
        if (!window.UI || !window.UI.books) return null;

        const targetDate = new Date(year, month, day);
        const now = new Date();
        now.setHours(23, 59, 59, 999); // 오늘 끝 시간으로 설정

        // 미래 날짜는 마크 안함
        if (targetDate > now) return null;

        const dateStr = `${year}. ${String(month + 1).padStart(2, "0")}. ${String(day).padStart(2, "0")}`;
        const hasEntry = window.UI.books.some(book => book.date && book.date.includes(dateStr));

        return hasEntry ? 'o' : 'x';
    },

    jumpToEventWithDate(dateStr) {
        if (!window.UI) return;
        const parsedDate = new Date(dateStr.replace(/\. /g, '-'));
        if (isNaN(parsedDate)) return;

        // 캘린더 날짜 클릭 시 해당 날짜의 다이어리 상태로 항상 동기화
        window.UI.openDiaryModal({ title: '', date: dateStr });

        // 1. 클릭한 날짜로 플래너 기준 날짜 업데이트
        window.UI.currentViewDate = parsedDate;
        window.UI.updatePlannerDate(parsedDate);

        // 2. 일정 등록 팝업 표시 (플래너 화면으로 이동하지 않음)
        window.UI.showEventQuickEditor();
    },

    handleDiaryCellClick(day, mon, yr, mode) {
        console.log(`[Calendar DEBUG] Clicked yr=${yr}, mon=${mon}, day=${day}, mode=${mode}`);
        const dateStr = `${yr}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dotDateStr = `${yr}. ${String(mon).padStart(2, '0')}. ${String(day).padStart(2, '0')}`;

        if (mode === 'exercise') {
            if (window.Exercise) {
                if (window.UI) {
                    const modal = document.getElementById('diary-modal');
                    if (modal && modal.classList.contains('hidden')) {
                        window.UI.openDiaryModal({ title: '', date: dotDateStr });
                    }
                    window.UI.switchView('exercise', true);
                }

                // 50ms delay to let transition settle
                setTimeout(() => {
                    const eventList = (window.UI && window.UI.events) ? window.UI.events : [];
                    const ev = eventList.find(e => e.type === 'exercise' && e.startDate === dateStr);
                    if (window.Exercise) window.Exercise.showWorkoutDetail(dateStr);
                    if (ev) window.Exercise.openEditor(null, ev.id);
                    else window.Exercise.openEditor(dateStr);
                }, 50);
            }
        } else if (mode === 'finance') {
            if (window.Finance) {
                if (window.UI) {
                    const modal = document.getElementById('diary-modal');
                    if (modal && modal.classList.contains('hidden')) {
                        window.UI.openDiaryModal({ title: '', date: dotDateStr });
                    }
                    window.UI.switchView('finance', true);
                }
                setTimeout(() => {
                    const eventList = (window.UI && window.UI.events) ? window.UI.events : [];
                    const ev = eventList.find(e => (e.type === 'finance' || e.type === 'budget') && e.startDate === dateStr);
                    if (ev) window.Finance.openEditor(null, ev.id);
                    else window.Finance.openEditor(dateStr);
                }, 50);
            }
        } else {
            // Diary mode
            this.jumpToEventWithDate(dotDateStr);
        }
    },

    attachCalendarCellEvents(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const handleEvent = (e) => {
            // Prevent interference with existing label clicks
            if (e.target.closest('.diary-cal-event')) return;

            const cell = e.target.closest('.diary-cal-cell');
            if (cell && !cell.classList.contains('other-month')) {
                const day = parseInt(cell.getAttribute('data-day'));
                const mon = parseInt(cell.getAttribute('data-mon'));
                const yr = parseInt(cell.getAttribute('data-yr'));
                const mode = cell.getAttribute('data-mode');

                if (day && mon && yr && mode) {
                    console.log(`[Calendar DEBUG] Captured click/touch on cell: day=${day}, mon=${mon}, mode=${mode}`);
                    this.handleDiaryCellClick(day, mon, yr, mode);
                }
            }
        };

        if (container._calHandler) {
            container.removeEventListener('click', container._calHandler);
        }

        container._calHandler = handleEvent;
        container.addEventListener('click', handleEvent);
    }
};

window.Calendar = Calendar;
document.addEventListener('DOMContentLoaded', () => Calendar.init());
