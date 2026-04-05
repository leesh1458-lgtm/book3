/**
 * Finance Log Module
 */
const Finance = {
    init() {
        console.log("Finance module initialized");
        this.calendarFilter = '';
        this.setupEventListeners();

        // 언어 변경 리스너 추가
        window.addEventListener('languageChanged', () => {
            this.renderCalendar();
            this.updateDashboard();
        });
    },

    setupEventListeners() {
        // 팝업 에디터 닫기 버튼
        const btnClose = document.querySelector('.btn-fin-close');
        if (btnClose) btnClose.onclick = () => document.getElementById('finance-editor-window').classList.add('hidden');

        // 저장 버튼
        const btnSave = document.querySelector('.btn-fin-save');
        if (btnSave) btnSave.onclick = () => this.saveFinance();

        // 삭제 버튼
        const btnDelete = document.querySelector('.btn-fin-delete');
        if (btnDelete) btnDelete.onclick = () => this.deleteFinance();
    },

    renderCalendar() {
        if (window.Calendar) {
            const container = document.getElementById('finance-cal-left');
            if (container) {
                container.innerHTML = window.Calendar.buildCalendarHTML(window.Calendar.viewDate, 'finance', this.calendarFilter);
                window.Calendar.attachCalendarCellEvents('finance-cal-left');
            }
        }
    },

    setCalendarFilter(category) {
        this.calendarFilter = category;
        this.renderCalendar();
    },

    openEditor(dateOrDay, eventId = null) {
        const editor = document.getElementById('finance-editor-window');
        const idInput = document.getElementById('fin-id');
        const dateInput = document.getElementById('fin-date');
        const typeInput = document.getElementById('fin-type');
        const amountInput = document.getElementById('fin-amount');
        const categoryInput = document.getElementById('fin-category');
        const titleInput = document.getElementById('fin-title');
        const bodyInput = document.getElementById('fin-body');
        const btnDelete = document.querySelector('.btn-fin-delete');

        // Reset
        idInput.value = '';
        amountInput.value = '';
        titleInput.value = '';
        bodyInput.value = '';
        typeInput.value = 'expense';
        categoryInput.value = '식비';

        if (btnDelete) {
            if (eventId) btnDelete.classList.remove('hidden');
            else btnDelete.classList.add('hidden');
        }

        if (eventId) {
            const event = window.UI.events.find(ev => ev.id == eventId);
            if (event) {
                idInput.value = event.id;
                dateInput.value = event.startDate;
                titleInput.value = event.actualTitle || ''; // Use actualTitle if available
                bodyInput.value = event.description || '';

                // Parse amount and type from extra data if available, or title
                if (event.amount) amountInput.value = event.amount;
                if (event.financeType) typeInput.value = event.financeType;
                if (event.category) categoryInput.value = event.category;
            }
        } else if (dateOrDay) {
            let finalDateStr;
            if (typeof dateOrDay === 'string' && dateOrDay.includes('-')) {
                finalDateStr = dateOrDay;
            } else { // It's a day number
                const year = window.Calendar.viewDate.getFullYear();
                const month = window.Calendar.viewDate.getMonth() + 1;
                finalDateStr = `${year}-${String(month).padStart(2, '0')}-${String(dateOrDay).padStart(2, '0')}`;
            }
            dateInput.value = finalDateStr;
        }

        editor.classList.remove('hidden');
    },

    saveFinance() {
        const id = document.getElementById('fin-id').value;
        const date = document.getElementById('fin-date').value;
        const type = document.getElementById('fin-type').value;
        const amount = parseInt(document.getElementById('fin-amount').value) || 0;
        const category = document.getElementById('fin-category').value;
        const title = document.getElementById('fin-title').value.trim() || category;
        const body = document.getElementById('fin-body').value;

        if (!date) {
            alert("날짜를 선택해주세요.");
            return;
        }
        if (amount <= 0) {
            alert("금액을 0보다 크게 입력해주세요.");
            return;
        }

        if (window.UI && window.UI.events) {
            const displayTitle = `${type === 'income' ? '+' : '-'}${amount.toLocaleString()} [${category}] ${title}`;
            const eventData = {
                startDate: date,
                endDate: date,
                title: displayTitle,
                type: 'finance',
                financeType: type,
                amount: amount,
                category: category,
                actualTitle: title,
                time: "00:00-24:00",
                description: body,
                id: id ? parseFloat(id) : Date.now()
            };

            if (id) {
                const idx = window.UI.events.findIndex(ev => ev.id == id);
                if (idx > -1) window.UI.events[idx] = eventData;
            } else {
                window.UI.events.push(eventData);
            }

            if (window.UI.saveData) window.UI.saveData();
            // alert('기록이 저장되었습니다!');
        }

        document.getElementById('finance-editor-window').classList.add('hidden');

        if (window.UI && window.UI.fillPlannerEvents) window.UI.fillPlannerEvents();
        if (window.Calendar) {
            window.Calendar.render();
            window.Calendar.renderDiaryCalendars();
        }
        this.updateDashboard();
    },

    deleteFinance() {
        const id = document.getElementById('fin-id').value;
        if (!id) return;

        const confirmMsg = window.I18n ? window.I18n.translate('finance.confirm_delete') : '이 기록을 삭제하시겠습니까?';
        if (confirm(confirmMsg)) {
            const eventId = parseFloat(id);
            if (window.UI && window.UI.events) {
                window.UI.events = window.UI.events.filter(ev => ev.id !== eventId);
                if (window.UI.saveData) window.UI.saveData();

                if (window.UI.fillPlannerEvents) window.UI.fillPlannerEvents();
                if (window.Calendar) {
                    window.Calendar.render();
                    window.Calendar.renderDiaryCalendars();
                }
                this.updateDashboard();
            }
            document.getElementById('finance-editor-window').classList.add('hidden');
            // alert('기록이 삭제되었습니다.');
        }
    },

    save() {
        const bodyLeft = document.getElementById('finance-body-left').value;
        const bodyRight = document.getElementById('finance-body-right').value;
        // 데이터 저장 로직 (LocalStorage 등)
        console.log("Saving Finance Log:", { bodyLeft, bodyRight });
    },

    updateDashboard() {
        if (!window.UI || !window.UI.events) return;

        const now = window.Calendar ? window.Calendar.viewDate : new Date();
        const currentYear = now.getFullYear();
        const currentMonth = now.getMonth() + 1;
        const monthPrefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;

        const monthEvents = window.UI.events.filter(ev =>
            ev.type === 'finance' && ev.startDate.startsWith(monthPrefix)
        );

        let totalIncome = 0;
        let totalExpense = 0;

        monthEvents.forEach(ev => {
            const amt = ev.amount || 0;
            if (ev.financeType === 'income') totalIncome += amt;
            else totalExpense += amt;
        });

        // 이번 달 총 지출 업데이트
        const totalExpenseEl = document.getElementById('total-expense-val');
        if (totalExpenseEl) {
            totalExpenseEl.textContent = `-${totalExpense.toLocaleString()}`;
        }

        // 잔액(또는 이번 달 증감) 업데이트
        const balanceEl = document.getElementById('balance-val');
        if (balanceEl) {
            const balance = totalIncome - totalExpense;
            balanceEl.textContent = (balance >= 0 ? '+' : '') + balance.toLocaleString();
            balanceEl.style.color = balance >= 0 ? '#2ecc71' : '#e74c3c';
        }

        // 최근 내역 리스트 업데이트
        const recentListEl = document.getElementById('finance-recent-list');
        if (recentListEl) {
            const sorted = [...monthEvents].sort((a, b) => b.startDate.localeCompare(a.startDate)).slice(0, 6);
            if (sorted.length === 0) {
                const emptyMsg = window.I18n ? window.I18n.translate('finance.empty_list') : '이번 달 기록이 없습니다.';
                recentListEl.innerHTML = `<div style="padding: 20px; text-align: center; color: #999; font-size: 0.9rem;">${emptyMsg}</div>`;
            } else {
                recentListEl.innerHTML = sorted.map(ev => {
                    const datePart = ev.startDate.split('-').slice(1).join('.');
                    const color = ev.financeType === 'income' ? '#2ecc71' : '#e74c3c';
                    const iconClass = ev.financeType === 'income' ? 'fa-arrow-trend-up' : 'fa-receipt';
                    const iconColor = ev.financeType === 'income' ? '#2ecc71' : '#95a5a6';

                    return `
                    <div class="recent-item">
                        <div class="recent-left">
                            <span class="recent-date">${datePart}</span>
                            <span class="recent-title">${ev.actualTitle || (window.I18n ? (window.I18n.translations[window.I18n.currentLanguage]['finance.category.' + ev.category] || ev.category) : ev.category)}</span>
                        </div>
                        <span class="recent-amount" style="color: ${color};">
                            ${ev.financeType === 'income' ? '+' : '-'}${ev.amount.toLocaleString()}
                        </span>
                    </div>
                `;
                }).join('');
            }
        }

        // 도넛 차트 업데이트
        this.renderDonutChart(monthEvents);

        // 캘린더 다시 그리기
        this.renderCalendar();
    },

    financeChart: null,

    renderDonutChart(monthEvents) {
        const canvas = document.getElementById('finance-donut-chart');
        if (!canvas) return;

        // 지출(expense) 데이터만 필터링하여 카테고리별 합산
        const expenses = monthEvents.filter(ev => ev.financeType === 'expense');
        const categoryData = {};

        expenses.forEach(ev => {
            const rawCat = ev.category || '기타';
            if (!categoryData[rawCat]) {
                const translated = window.I18n ? (window.I18n.translations[window.I18n.currentLanguage]['finance.category.' + rawCat] || rawCat) : rawCat;
                categoryData[rawCat] = { value: 0, label: translated };
            }
            categoryData[rawCat].value += (ev.amount || 0);
        });

        const rawLabels = Object.keys(categoryData);
        const labels = rawLabels.map(raw => categoryData[raw].label);
        const data = rawLabels.map(raw => categoryData[raw].value);

        if (rawLabels.length === 0) {
            // 데이터가 없을 때 빈 차트 처리 또는 메시지
            if (this.financeChart) {
                this.financeChart.destroy();
                this.financeChart = null;
            }
            return;
        }

        // 카테고리별 색상 (calendar.js와 동일한 파스텔톤)
        const financeColorMap = {
            '식비': '#ffb7b2',
            '교통': '#b2e2f2',
            '카페/간식': '#ffebb2',
            '쇼핑': '#e2b2f2',
            '의료/건강': '#b2f2b2',
            '주거/통신': '#f2d2b2',
            '교육/학습': '#ffcc99',
            '취미/문화': '#b2f2e2',
            '기타': '#eeeeee'
        };

        const colors = rawLabels.map(raw => financeColorMap[raw] || '#dddddd');

        if (this.financeChart) {
            this.financeChart.destroy();
        }

        const ctx = canvas.getContext('2d');
        this.financeChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors,
                    borderWidth: 1,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: {
                            boxWidth: 12,
                            font: { size: 10, family: "'Outfit', sans-serif" },
                            padding: 10
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                const label = context.label || '';
                                const value = context.parsed || 0;
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = Math.round((value / total) * 100);
                                return `${label}: ${value.toLocaleString()}원 (${percentage}%)`;
                            }
                        }
                    }
                },
                cutout: '65%'
            }
        });
    }
};

window.Finance = Finance;
document.addEventListener('DOMContentLoaded', () => Finance.init());
