/*UI&InteractionLogic*/

const UI = {
  currentRoom: 0,
  totalRooms: 1,

  books: [],
  events: [],
  categories: [
    { id: 'type-study', name: '공부', color: '#d4ebf2', class: 'study' },
    { id: 'type-routine', name: '루틴', color: '#e2f0cb', class: 'routine' },
    { id: 'type-appointment', name: '약속', color: '#fbccff', class: 'appointment' },
    { id: 'type-exercise', name: '운동', color: '#ffd2d2', class: 'exercise' },
    { id: 'type-etc', name: '기타', color: '#e1bee7', class: 'etc' }
  ],
  resolutionScale: 1.3, // [Performance] 고해상도 드로잉 배율 최적화 (1.5 -> 1.3)

  init() {
    this.currentViewDate = new Date();
    this.todoItems = [];
    this._lastClickedSide = 'right';
    this.loadData();
    this.renderBookshelf();
    this.setupEventListeners();
    this.updatePlannerDate(this.currentViewDate);
    this.startClock();
    this.setupDrawingTools();
    this.setupRoutineSync();
    this.setupTodoSync();
    this.updateCategoryDropdowns();
    this.autoAdjustStudyRoom();
    const resizeObserver = new ResizeObserver(() => this.autoAdjustStudyRoom());
    resizeObserver.observe(document.body);
    this.renderTodoList();
    this.setupMobileRoomSwipe();

    // 언어 변경 리스너 추가
    window.addEventListener('languageChanged', () => {
      this.updatePlannerDate(this.currentViewDate);
    });
  },

  triggerResizeForActiveView() {
    // A small delay to ensure the view is fully visible and has its final dimensions.
    setTimeout(() => {
      const activeViews = document.querySelectorAll('.view-content.active');
      activeViews.forEach(view => {
        // Force reflow
        void view.offsetWidth;

        // Trigger Chart.js resize for Finance donut chart
        if (window.Finance && window.Finance.financeChart && view.querySelector('#finance-donut-chart')) {
          window.Finance.financeChart.resize();
        }

        // Trigger Exercise graph re-render (SVG)
        if (window.Exercise && typeof window.Exercise.renderGraph === 'function' && view.querySelector('#activity-track-chart')) {
          window.Exercise.renderGraph();
        }
        if (this.resizeCanvases) this.resizeCanvases();
      });
    }, 100);
  },

  autoAdjustStudyRoom() {
    const room = document.querySelector('.study-room');
    if (!room) return;
    const w = window.innerWidth;
    const h = window.innerHeight;

    // This logic needs to be consistent with main.js to avoid class conflicts.
    // iPad landscape is wider than tall and generally over 1024px wide.
    if (w > h && w >= 1024) {
      document.body.classList.add('is-ipad');
      document.body.classList.remove('is-mobile', 'is-tablet');
    } else {
      // Phones or iPad in portrait mode will get the mobile layout.
      document.body.classList.add('is-mobile');
      document.body.classList.remove('is-ipad', 'is-tablet');
    }
  },

  toggleFullscreen() {
    const doc = window.document;
    const docEl = doc.documentElement;

    const requestFullScreen = docEl.requestFullscreen || docEl.mozRequestFullScreen || docEl.webkitRequestFullScreen || docEl.msRequestFullscreen;
    const cancelFullScreen = doc.exitFullscreen || doc.mozCancelFullScreen || doc.webkitExitFullscreen || doc.msExitFullscreen;

    if (!doc.fullscreenElement && !doc.mozFullScreenElement && !doc.webkitFullscreenElement && !doc.msFullscreenElement) {
      if (requestFullScreen) {
        requestFullScreen.call(docEl);
      }
      document.body.classList.add('fullscreen-mode');
    } else {
      if (cancelFullScreen) {
        cancelFullScreen.call(doc);
      }
      document.body.classList.remove('fullscreen-mode');
    }

    const btn = document.getElementById('btn-fullscreen-toggle');
    if (btn) {
      const icon = btn.querySelector('i');
      setTimeout(() => {
        if (document.body.classList.contains('fullscreen-mode')) {
          icon.className = 'fas fa-compress';
          btn.title = '전체화면 축소';
        } else {
          icon.className = 'fas fa-expand';
          btn.title = '전체화면';
        }
      }, 50);
    }
  },

  loadData() {
    try {
      const savedBooks = localStorage.getItem('study_diary_books');
      const savedEvents = localStorage.getItem('study_diary_events');
      const savedCategories = localStorage.getItem('study_diary_categories');
      const savedTodos = localStorage.getItem('study_diary_todos');
      if (savedBooks) this.books = JSON.parse(savedBooks);
      if (savedEvents) this.events = JSON.parse(savedEvents);
      if (savedCategories) this.categories = JSON.parse(savedCategories);
      if (savedTodos) this.todoItems = JSON.parse(savedTodos);
    } catch (e) {
      console.error("데이터를 불러오는 중 오류가 발생했습니다:", e);
    }
  },

  saveData() {
    localStorage.setItem('study_diary_books', JSON.stringify(this.books));
    localStorage.setItem('study_diary_events', JSON.stringify(this.events));
    localStorage.setItem('study_diary_categories', JSON.stringify(this.categories));
    localStorage.setItem('study_diary_todos', JSON.stringify(this.todoItems));
    this.saveDataToCloud();
  },

  async saveDataToCloud() {
    if (window.auth && window.auth.currentUser && window.FirebaseSDK) {
      const { doc, setDoc } = window.FirebaseSDK;
      try {
        await setDoc(doc(window.db, "users", window.auth.currentUser.uid), {
          books: this.books,
          events: this.events,
          categories: this.categories,
          todoItems: this.todoItems, // 누락된 메모지 데이터 추가
          updatedAt: new Date()
        }, { merge: true });
        console.log("Cloud data sync successful");
      } catch (error) {
        console.error("Cloud data sync failed:", error);
      }
    }
  },

  async loadDataFromCloud(uid) {
    if (!window.FirebaseSDK) return;
    const { doc, getDoc } = window.FirebaseSDK;
    try {
      const docRef = doc(window.db, "users", uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.books) {
          this.books = data.books;
          localStorage.setItem('study_diary_books', JSON.stringify(this.books));
        }
        if (data.events) {
          this.events = data.events;
          localStorage.setItem('study_diary_events', JSON.stringify(this.events));
        }
        if (data.todoItems) { // 클라우드에서 메모지 데이터 로드
          this.todoItems = data.todoItems;
          localStorage.setItem('study_diary_todos', JSON.stringify(this.todoItems));
        }

        // 데이터 로드 후 UI 갱신
        this.renderBookshelf();
        this.fillPlannerEvents();
        if (window.Calendar) {
          window.Calendar.render();
          window.Calendar.renderDiaryCalendars();
        }
        if (window.Exercise && typeof window.Exercise.updateDashboard === 'function') window.Exercise.updateDashboard();
        if (window.Finance && typeof window.Finance.updateDashboard === 'function') window.Finance.updateDashboard();
      }
    } catch (error) {
      if (error.code === 'unavailable' || error.message.includes('offline')) {
        console.log("Cloud data load skipped (Offline mode)");
      } else {
        console.error("Cloud data load failed:", error);
      }
    }
  },

  startClock() {
    const hourHand = document.querySelector('.hand-hour');
    const minuteHand = document.querySelector('.hand-minute');
    const updateHands = () => {
      const now = new Date();
      const hours = now.getHours();
      const minutes = now.getMinutes();
      const seconds = now.getSeconds();

      const minutesDegrees = ((minutes / 60) * 360) + ((seconds / 60) * 6);
      const hoursDegrees = ((hours % 12) / 12 * 360) + ((minutes / 60) * 30);
      if (hourHand) hourHand.style.transform = `rotate(${hoursDegrees}deg)`;
      if (minuteHand) minuteHand.style.transform = `rotate(${minutesDegrees}deg)`;
    };

    updateHands();
    setInterval(updateHands, 1000);
  },

  renderBookshelf() {
    const compartments = document.querySelectorAll('.shelf-compartment:not(.has-decor)');
    const mobileShelves = [
      document.getElementById('m-shelf-1'),
      document.getElementById('m-shelf-2'),
      document.getElementById('m-shelf-3'),
      document.getElementById('m-shelf-4')
    ];

    compartments.forEach(comp => comp.innerHTML = '');
    if (compartments.length > 0 && !document.body.classList.contains('is-mobile')) {
      this.books.forEach((book, index) => {
        const compIndex = index % compartments.length;
        compartments[compIndex].innerHTML += this.createBookHTML(book);
      });
    }

    if (document.body.classList.contains('is-mobile')) {
      mobileShelves.forEach(s => { if (s) s.innerHTML = ''; });
      this.books.forEach((book, index) => {
        const shelfIndex = Math.floor(index / 8) % mobileShelves.length; // 8 books per shelf approx
        const shelf = mobileShelves[shelfIndex];
        if (shelf) {
          shelf.innerHTML += this.createBookHTML(book, true);
        }
      });
    }
  },

  updatePlannerDate(targetDate = new Date()) {
    const date = new Date(targetDate);
    this.currentViewDate = date;
    const year = date.getFullYear();
    const lang = window.Settings ? window.Settings.data.language : 'ko';

    let monthText = "";
    if (lang === 'ko') {
      monthText = (date.getMonth() + 1) + "월";
    } else {
      // 영어인 경우 전체 월 이름 (January, February...)
      monthText = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(date);
    }

    const yearEl = document.getElementById('planner-year');
    const monthEl = document.getElementById('planner-month');
    const dayEl = document.getElementById('planner-day');

    if (yearEl) {
      yearEl.textContent = year;
      yearEl.style.cursor = 'pointer';
      yearEl.title = '이날짜의일기쓰기';
      yearEl.onclick = () => this.jumpToDiaryWithCurrentDate();
    }
    if (monthEl) {
      monthEl.textContent = monthText;
      monthEl.style.cursor = 'pointer';
      monthEl.title = '이날짜의일기쓰기';
      monthEl.onclick = () => this.jumpToDiaryWithCurrentDate();
    }
    if (dayEl) {
      dayEl.textContent = String(date.getDate()).padStart(2, '0');
      dayEl.style.cursor = 'pointer';
      dayEl.title = '이날짜의일기쓰기';
      dayEl.onclick = () => this.jumpToDiaryWithCurrentDate();
    }

    const diaryDateEl = document.getElementById('diary-date');
    if (diaryDateEl) {
      // 데이터 저장을 위한 표준 형식 (YYYY. MM. DD)을 data-date 속성에 저장
      const canonicalDate = `${year}. ${String(date.getMonth() + 1).padStart(2, '0')}. ${String(date.getDate()).padStart(2, '0')}`;
      diaryDateEl.setAttribute('data-date', canonicalDate);

      if (lang === 'ko') {
        diaryDateEl.textContent = canonicalDate;
      } else {
        const mShort = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(date);
        diaryDateEl.textContent = `${mShort} ${String(date.getDate()).padStart(2, '0')}, ${year}`;
      }
    }

    // 주간 캘린더가 활성화된 상태라면 렌더링 갱신 보조
    if (document.querySelector('.index-tab.active')?.getAttribute('data-target') === 'weekly') {
      if (window.Calendar) window.Calendar.renderWeekly();
    }

    this.fillPlannerEvents();

    if (window.GalaxyMobile && typeof window.GalaxyMobile.updateMobileHeaderDate === 'function') {
      window.GalaxyMobile.updateMobileHeaderDate();
    }
  },

  fillPlannerEvents() {
    if (!this.currentViewDate) return;
    const grid = document.querySelector('.ps-grid');
    if (!grid) return;
    const rows = grid.querySelectorAll('.ps-row');

    // 카테고리 맵 생성 (ID 기반)
    const categoryMap = {};
    this.categories.forEach(cat => {
      categoryMap[cat.name] = cat;
      categoryMap[cat.id] = cat;
    });

    const hourEvents = {};

    for (let h = 1; h <= 24; h++) hourEvents[h] = [];
    const dateStr = `${this.currentViewDate.getFullYear()}-${String(this.currentViewDate.getMonth() + 1).padStart(2, '0')}-${String(this.currentViewDate.getDate()).padStart(2, '0')}`;
    const dayEvents = this.events.filter(ev => dateStr >= ev.startDate && dateStr <= ev.endDate);
    dayEvents.forEach(ev => {
      if (!ev.time) return;
      const tParts = ev.time.split('-');
      const startParts = tParts[0].split(':');
      const endParts = tParts[1].split(':');
      let startH = parseInt(startParts[0]);
      let startM = parseInt(startParts[1] || 0);
      let endH = parseInt(endParts[0]);
      let endM = parseInt(endParts[1] || 0);

      const addForHour = (h, sM = 0, eM = 100, isTitle = false, isStart = false, isEnd = false) => {
        if (hourEvents[h]) {
          let eventText = ev.title;
          if (ev.type === 'finance' && ev.amount !== undefined) {
            const sign = ev.financeType === 'income' ? '+' : '-';
            const name = ev.actualTitle || ev.category || ev.title;
            eventText = `${name} ${sign}${ev.amount.toLocaleString()}`;
          }

          let displayTitle = isTitle ? (eventText + (endM > 0 && h === endH ? ` (~${endH}:${String(endM).padStart(2, '0')})` : '')) : '';
          if (isTitle && ev.startDate !== ev.endDate) {
            displayTitle = eventText + ` (~${endH}:${String(endM).padStart(2, '0')})`;
          }

          hourEvents[h].push({
            id: ev.id,
            title: displayTitle,
            type: ev.type,
            startPct: sM,
            endPct: eM,
            isStart: isStart,
            isEnd: isEnd
          });
        }
      };

      const isStartDay = dateStr === ev.startDate;
      const isEndDay = dateStr === ev.endDate;

      if (isStartDay && isEndDay) {
        for (let h = startH; h <= endH; h++) {
          if (h === endH && endM === 0) continue;
          let sPct = (h === startH) ? (startM / 60 * 100) : 0;
          let ePct = (h === endH) ? (endM / 60 * 100) : 100;
          addForHour(h, sPct, ePct, h === startH, h === startH, h === endH);
        }
      } else if (isStartDay) {
        for (let h = startH; h <= 24; h++) {
          let sPct = (h === startH) ? (startM / 60 * 100) : 0;
          addForHour(h, sPct, 100, h === startH, h === startH, false);
        }
      } else if (isEndDay) {
        for (let h = 1; h <= endH; h++) {
          if (h === endH && endM === 0) continue;
          let ePct = (h === endH) ? (endM / 60 * 100) : 100;
          addForHour(h, 0, ePct, h === 1, false, h === endH);
        }
      } else {
        for (let h = 1; h <= 24; h++) {
          addForHour(h, 0, 100, h === 1, false, false);
        }
      }
    });

    rows.forEach(row => {
      const timeVal = parseInt(row.querySelector('.ps-time').textContent);
      const contentDiv = row.querySelector('.ps-content');
      if (!contentDiv) return;
      contentDiv.innerHTML = '';
      contentDiv.className = 'ps-content';

      const events = hourEvents[timeVal];
      if (events && events.length > 0) {
        events.forEach(e => {
          const cat = categoryMap[e.type] || categoryMap['type-etc'] || { color: '#e1bee7', class: 'etc' };
          const colorStr = cat.color;

          const bar = document.createElement('div');
          bar.className = 'planner-event-bar type-' + cat.class;

          bar.textContent = e.title;
          bar.style.backgroundColor = colorStr;
          bar.style.left = e.startPct + '%';
          bar.style.width = (e.endPct - e.startPct) + '%';

          if (e.isStart || e.startPct > 0) {
            bar.style.borderTopLeftRadius = '14px';
            bar.style.borderBottomLeftRadius = '14px';
          }
          if (e.isEnd || e.endPct < 100) {
            bar.style.borderTopRightRadius = '14px';
            bar.style.borderBottomRightRadius = '14px';
          }

          // 드래그 및 리사이즈 처리
          bar.style.cursor = 'grab';

          if (e.isStart) {
            const dragHandleL = document.createElement('div');
            dragHandleL.style.cssText = 'position:absolute; left:0; top:0; bottom:0; width:10px; cursor:ew-resize; z-index:10;';
            bar.appendChild(dragHandleL);
          }
          if (e.isEnd) {
            const dragHandleR = document.createElement('div');
            dragHandleR.style.cssText = 'position:absolute; right:0; top:0; bottom:0; width:10px; cursor:ew-resize; z-index:10;';
            bar.appendChild(dragHandleR);
          }

          bar.onmousedown = (eDrag) => {
            eDrag.preventDefault();
            eDrag.stopPropagation();

            const rect = bar.getBoundingClientRect();
            const relX = eDrag.clientX - rect.left;

            // 양 끝 10px 마진을 늘림/줄임(리사이징)으로 판별
            const isResizeLeft = e.isStart && relX <= 10;
            const isResizeRight = e.isEnd && (rect.width - relX) <= 10;
            const isDragging = !isResizeLeft && !isResizeRight;

            const startX = eDrag.clientX;
            const startY = eDrag.clientY;

            const fullEvent = this.events.find(evt => evt.id == e.id);
            if (!fullEvent) return;

            let [sH, sM] = fullEvent.time.split('-')[0].split(':').map(Number);
            let [eH, eM] = fullEvent.time.split('-')[1].split(':').map(Number);

            const startTotalM = sH * 60 + (sM || 0);
            const endTotalM = eH * 60 + (eM || 0);

            // 가로 폭과 세로 폭을 기반으로 픽셀 당 분 단위 환산
            const minsPerPixelX = 60 / contentDiv.offsetWidth;
            const minsPerPixelY = 60 / row.offsetHeight;

            if (isDragging) {
              bar.style.cursor = 'grabbing';
              bar.style.opacity = '0.5';
              bar.style.boxShadow = '0 10px 20px rgba(0,0,0,0.2)';
              bar.style.zIndex = '100';
            }

            let hasMoved = false;

            const onMouseMove = (eMove) => {
              const deltaX = eMove.clientX - startX;
              const deltaY = eMove.clientY - startY;

              // 의미 있는 이동만 드래그로 간주
              if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) hasMoved = true;
              if (!hasMoved) return;

              if (isDragging) {
                bar.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
              } else if (isResizeRight) {
                bar.style.width = `calc(${e.endPct - e.startPct}% + ${deltaX}px)`;
              } else if (isResizeLeft) {
                bar.style.left = `calc(${e.startPct}% + ${deltaX}px)`;
                bar.style.width = `calc(${e.endPct - e.startPct}% - ${deltaX}px)`;
              }
            };

            const onMouseUp = (eUp) => {
              document.removeEventListener('mousemove', onMouseMove);
              document.removeEventListener('mouseup', onMouseUp);

              // 스타일 원상구구
              bar.style.cursor = 'grab';
              bar.style.opacity = '0.9';
              bar.style.boxShadow = 'none';
              bar.style.zIndex = '5';
              bar.style.transform = 'none';

              if (!hasMoved) {
                // 단순 클릭이므로 수정 창 띄우기
                if (e.id) this.showEventQuickEditor(e.id);
                return;
              }

              const deltaX = eUp.clientX - startX;
              const deltaY = eUp.clientY - startY;

              // 가로는 5분 단위, 세로는 1시간 단위 스냅 적용
              let deltaM_X = Math.round((deltaX * minsPerPixelX) / 5) * 5;
              let deltaM_Y = Math.round(deltaY / row.offsetHeight) * 60;

              let newStartTotal = startTotalM;
              let newEndTotal = endTotalM;

              if (isDragging) {
                newStartTotal += deltaM_X + deltaM_Y;
                newEndTotal += deltaM_X + deltaM_Y;
              } else if (isResizeRight) {
                newEndTotal += deltaM_X;
                if (newEndTotal <= newStartTotal) newEndTotal = newStartTotal + 15;
              } else if (isResizeLeft) {
                newStartTotal += deltaM_X;
                if (newStartTotal >= newEndTotal) newStartTotal = newEndTotal - 15;
              }

              // 00:00 ~ 24:00 (1440분) 범위를 벗어나지 못하도록
              newStartTotal = Math.max(0, Math.min(1440, newStartTotal));
              newEndTotal = Math.max(0, Math.min(1440, newEndTotal));

              const fH = h => String(Math.floor(h / 60) === 24 ? 24 : Math.floor(h / 60) % 24).padStart(2, '0');
              const fM = m => String(m % 60).padStart(2, '0');

              // 새 시간 저장
              fullEvent.time = `${fH(newStartTotal)}:${fM(newStartTotal)}-${fH(newEndTotal)}:${fM(newEndTotal)}`;
              this.saveData();
              this.fillPlannerEvents();
            };

            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
          };

          contentDiv.appendChild(bar);
        });
      }
    });
  },

  showEventQuickEditorForHour(hour) {
    this.showEventQuickEditor();
    const startTimeStr = String(hour).padStart(2, '0') + ':' + '00';
    const endTimeStr = String(hour + 1 > 24 ? 24 : hour + 1).padStart(2, '0') + ':' + '00';
    document.getElementById('eq-start-time').value = startTimeStr;
    document.getElementById('eq-end-time').value = endTimeStr;
    document.getElementById('eq-type').value = '루틴';
    document.getElementById('eq-title').focus();
  },

  addEvent(eventData) {
    if (!eventData.id) {
      eventData.id = Date.now() + Math.random();
    }
    this.events.push(eventData);
    this.saveData();
    this.fillPlannerEvents();
    if (window.Calendar) {
      window.Calendar.render();
      window.Calendar.renderDiaryCalendars();
    }
  },

  updateEvent(eventData) {
    const index = this.events.findIndex(e => e.id == eventData.id);
    if (index !== -1) {
      this.events[index] = { ...this.events[index], ...eventData };
      this.saveData();
      this.fillPlannerEvents();
      if (window.Calendar) {
        window.Calendar.render();
        window.Calendar.renderDiaryCalendars();
      }
    }
  },

  deleteEvent(eventId) {
    this.events = this.events.filter(e => e.id != eventId);
    this.saveData();
    this.fillPlannerEvents();
    if (window.Calendar) {
      window.Calendar.render();
      window.Calendar.renderDiaryCalendars();
    }
  },

  setupRoutineSync() {
    const routineInputs = document.querySelectorAll('.planner-routine input');
    routineInputs.forEach(input => {
      input.addEventListener('blur', () => {
        const text = input.value.trim();
        const label = input.closest('.pr-item').querySelector('.pr-label').textContent.trim();

        const dateStr = this.getFormattedDate(this.currentViewDate);
        this.events = this.events.filter(ev => {
          return !(ev.isRoutine && ev.routineLabel === label && ev.entryDate === dateStr);
        });

        const timeRange = this.parseRoutineTime(text, label);
        if (timeRange) {
          this.addQuickSchedule(label, timeRange.startH, timeRange.startM, timeRange.endH, timeRange.endM, true);
        } else {
          this.fillPlannerEvents();
        }
      });
    });
  },

  parseRoutineTime(text, label = '') {
    const regex = /(\d{1,2})(?::(\d{1,2}))?\s*[~\-]\s*(\d{1,2})(?::(\d{1,2}))?/;
    const match = text.match(regex);
    if (match) {
      let startH = parseInt(match[1]);
      let startM = match[2] ? parseInt(match[2]) : 0;
      let endH = parseInt(match[3]);
      let endM = match[4] ? parseInt(match[4]) : 0;

      if (label.toLowerCase().includes('sleep')) {
        if (startH > 0 && startH <= 12 && startH > endH) {
          if (startH < 12) startH += 12;
        }
      }

      return { startH, startM, endH, endM };
    }
    return null;
  },

  addQuickSchedule(title, startH, startM, endH, endM, isRoutine = false) {
    let startD = new Date(this.currentViewDate);
    let endD = new Date(this.currentViewDate);

    if (isRoutine && (startH > endH || (startH === endH && startM > endM))) {
      startD.setDate(startD.getDate() - 1);
    }

    const startDateStr = this.getFormattedDate(startD);
    const endDateStr = this.getFormattedDate(endD);
    const entryDateStr = this.getFormattedDate(this.currentViewDate);
    const startTime = String(startH).padStart(2, '0') + ':' + String(startM).padStart(2, '0');
    const endTime = String(endH).padStart(2, '0') + ':' + String(endM).padStart(2, '0');
    const routineType = title.toLowerCase().trim();
    this.events.push({
      id: Date.now() + Math.random(),
      startDate: startDateStr,
      endDate: endDateStr,
      entryDate: entryDateStr,
      time: `${startTime}-${endTime}`,
      title: title,
      type: routineType,
      plannerOnly: true,
      isRoutine: isRoutine,
      routineLabel: title.trim()
    });
    if (window.Calendar) {
      window.Calendar.render();
      window.Calendar.renderDiaryCalendars();
    }
    this.fillPlannerEvents();
  },

  getFormattedDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  jumpToDiaryWithCurrentDate() {
    if (!this.currentViewDate) this.currentViewDate = new Date();
    const y = this.currentViewDate.getFullYear();
    const m = String(this.currentViewDate.getMonth() + 1).padStart(2, '0');
    const d = String(this.currentViewDate.getDate()).padStart(2, '0');
    const dateStr = `${y}.${m}.${d}`;
    const diaryTab = document.querySelector('.index-tab[data-target="diary"]');
    if (diaryTab) diaryTab.click();
  },

  showEventQuickEditor(eventId = null) {
    const eventEditorWindow = document.getElementById('event-editor-window');
    if (!eventEditorWindow) return;
    const idInput = document.getElementById('eq-id');
    const startDateInput = document.getElementById('eq-start-date');
    const endDateInput = document.getElementById('eq-end-date');
    const startTimeInput = document.getElementById('eq-start-time');
    const endTimeInput = document.getElementById('eq-end-time');
    const titleInput = document.getElementById('eq-title');
    const typeInput = document.getElementById('eq-type');
    const btnSave = document.querySelector('.btn-eq-save');
    const btnDelete = document.querySelector('.btn-eq-delete');

    if (eventId) {
      const ev = this.events.find(e => e.id == eventId);
      if (ev) {
        document.getElementById('eq-modal-title').textContent = '일정수정';
        idInput.value = ev.id;
        startDateInput.value = ev.startDate;
        endDateInput.value = ev.endDate;
        if (ev.time && ev.time.includes('-')) {
          const times = ev.time.split('-');
          startTimeInput.value = times[0];
          endTimeInput.value = times[1];
        } else if (ev.time) {
          startTimeInput.value = ev.time;
        }
        titleInput.value = ev.title;
        typeInput.value = ev.type;
        btnSave.textContent = '일정수정';
        if (btnDelete) btnDelete.classList.remove('hidden');
      }
    } else {
      document.getElementById('eq-modal-title').textContent = '새 일정 등록';
      idInput.value = '';
      titleInput.value = '';
      startTimeInput.value = '09:00';
      endTimeInput.value = '10:00';
      btnSave.textContent = '일정에 추가';
      if (btnDelete) btnDelete.classList.add('hidden');
      if (startDateInput && endDateInput && this.currentViewDate) {
        const y = this.currentViewDate.getFullYear();
        const m = String(this.currentViewDate.getMonth() + 1).padStart(2, '0');
        const d = String(this.currentViewDate.getDate()).padStart(2, '0');
        const dateStr = `${y}-${m}-${d}`;
        startDateInput.value = dateStr;
        endDateInput.value = dateStr;
      }
    }

    eventEditorWindow.classList.remove('hidden');
  },

  saveCurrentSpread() {
    const page = this.diaryPages[this.currentPageIndex];
    const bodyLeft = document.getElementById('diary-body-left');
    const bodyRight = document.getElementById('diary-body-right');
    const exeLeft = document.getElementById('exercise-body-left');
    const exeRight = document.getElementById('exercise-body-right');
    const finLeft = document.getElementById('finance-body-left');
    const finRight = document.getElementById('finance-body-right');

    if (bodyLeft && bodyLeft.offsetParent) page.leftText = bodyLeft.value;
    else if (exeLeft && exeLeft.offsetParent) page.leftText = exeLeft.value;
    else if (finLeft && finLeft.offsetParent) page.leftText = finLeft.value;

    if (bodyRight && bodyRight.offsetParent) page.rightText = bodyRight.value;
    else if (exeRight && exeRight.offsetParent) page.rightText = exeRight.value;
    else if (finRight && finRight.offsetParent) page.rightText = finRight.value;

    const leftCanvas = document.querySelector('.diary-book-wrap > .diary-page-left .drawing-canvas');
    const rightCanvas = document.querySelector('.diary-book-wrap > .diary-page-right .drawing-canvas');
    const currentTab = document.querySelector('.index-tab.active')?.getAttribute('data-target') || 'diary';

    if (leftCanvas) {
      if (leftCanvas.forceRedraw) leftCanvas.forceRedraw();
      page[`leftDrawing_${currentTab}`] = leftCanvas.toDataURL();
      if (currentTab === 'diary') page.leftDrawing = page[`leftDrawing_${currentTab}`];
    }
    if (rightCanvas) {
      if (rightCanvas.forceRedraw) rightCanvas.forceRedraw();
      page[`rightDrawing_${currentTab}`] = rightCanvas.toDataURL();
      if (currentTab === 'diary') page.rightDrawing = page[`rightDrawing_${currentTab}`];
    }

    const leftLayer = document.querySelector('.diary-book-wrap > .diary-page-left .multimedia-layer');
    const rightLayer = document.querySelector('.diary-book-wrap > .diary-page-right .multimedia-layer');
    if (leftLayer) page.leftItems = leftLayer.innerHTML;
    if (rightLayer) page.rightItems = rightLayer.innerHTML;
  },

  loadSpread(index) {
    this.currentPageIndex = index;
    const page = this.diaryPages[index];
    const leftPage = document.querySelector('.diary-book-wrap > .diary-page-left');
    const rightPage = document.querySelector('.diary-book-wrap > .diary-page-right');

    // [Refactor] Use a single class to control conditional rendering for note pages.
    // This replaces direct style manipulation for better maintainability.
    if (leftPage) leftPage.classList.toggle('notes-mode', index > 0);
    if (rightPage) rightPage.classList.toggle('notes-mode', index > 0);

    const bodyLeft = document.getElementById('diary-body-left');
    const bodyRight = document.getElementById('diary-body-right');
    if (bodyLeft) bodyLeft.value = page.leftText || '';
    if (bodyRight) bodyRight.value = page.rightText || '';

    const leftLayer = leftPage.querySelector('.multimedia-layer');
    const rightLayer = rightPage.querySelector('.multimedia-layer');
    if (leftLayer) {
      leftLayer.innerHTML = page.leftItems || '';
      leftLayer.querySelectorAll('.inserted-item').forEach(item => this.makeDraggable(item));
    }
    if (rightLayer) {
      rightLayer.innerHTML = page.rightItems || '';
      rightLayer.querySelectorAll('.inserted-item').forEach(item => this.makeDraggable(item));
    }

    // [Fix] 겹침 문제를 해결하기 위해, 페이지를 로드할 때 이전 캔버스 내용을 명확하게 지웁니다.
    // HiDPI(레티나) 디스플레이에서 캔버스 컨텍스트가 스케일링된 상태이므로,
    // transform을 일시적으로 리셋하고 clearRect를 호출해야 올바르게 전체 영역이 지워집니다.
    const canvasesToClear = [
      leftPage.querySelector('.drawing-canvas'),
      rightPage.querySelector('.drawing-canvas')
    ];

    canvasesToClear.forEach(canvas => {
      if (canvas) {
        canvas.strokes = []; // 섹션 이동 시 스트로크 데이터 초기화 (이전 드로잉은 배경이미지로 통합됨)
        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0); 
        ctx.clearRect(0, 0, canvas.width, canvas.height); 
        ctx.restore(); 
      }
    });

    const currentTab = document.querySelector('.index-tab.active')?.getAttribute('data-target') || 'diary';
    
    // 왼쪽 페이지 로드
    const leftData = page[`leftDrawing_${currentTab}`] || (currentTab === 'diary' ? page.leftDrawing : null);
    const leftCanvas = leftPage.querySelector('.drawing-canvas');
    if (leftData && leftCanvas) {
      const img = new Image();
      img.onload = () => {
        leftCanvas.backgroundImage = img;
        if (leftCanvas.forceRedraw) leftCanvas.forceRedraw();
        else {
           const ctx = leftCanvas.getContext('2d');
           const dpr = window.devicePixelRatio || 1;
           ctx.drawImage(img, 0, 0, leftCanvas.width / (dpr * this.resolutionScale), leftCanvas.height / (dpr * this.resolutionScale));
        }
      };
      img.src = leftData;
    } else if (leftCanvas) {
      leftCanvas.backgroundImage = null;
    }

    // 오른쪽 페이지 로드
    const rightData = page[`rightDrawing_${currentTab}`] || (currentTab === 'diary' ? page.rightDrawing : null);
    const rightCanvas = rightPage.querySelector('.drawing-canvas');
    if (rightData && rightCanvas) {
      const img = new Image();
      img.onload = () => {
        rightCanvas.backgroundImage = img;
        if (rightCanvas.forceRedraw) rightCanvas.forceRedraw();
        else {
           const ctx = rightCanvas.getContext('2d');
           const dpr = window.devicePixelRatio || 1;
           ctx.drawImage(img, 0, 0, rightCanvas.width / (dpr * this.resolutionScale), rightCanvas.height / (dpr * this.resolutionScale));
        }
      };
      img.src = rightData;
    } else if (rightCanvas) {
      rightCanvas.backgroundImage = null;
    }

    const textAreas = [
      ['diary-body-left', page.leftText],
      ['exercise-body-left', page.leftText],
      ['finance-body-left', page.leftText],
      ['diary-body-right', page.rightText],
      ['exercise-body-right', page.rightText],
      ['finance-body-right', page.rightText]
    ];
    textAreas.forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) {
        el.value = val || '';
        if (index > 0) {
          el.classList.add('blank-page');
        } else {
          el.classList.remove('blank-page');
        }
      }
    });

    const outerWrap = document.querySelector('.diary-book-outer');
    if (outerWrap) {
      if (index > 0) outerWrap.classList.add('page-flipped');
      else outerWrap.classList.remove('page-flipped');
    }

    const currNumEl = document.getElementById('current-page-num');
    const totalNumEl = document.getElementById('total-page-num');
    if (currNumEl) currNumEl.textContent = index + 1;
    if (totalNumEl) totalNumEl.textContent = this.diaryPages.length;

    this.updateNavButtons();

    if (document.body.classList.contains('is-mobile')) {
      const wrap = document.querySelector('.diary-book-wrap');
      if (wrap) wrap.scrollLeft = 0;
    }
  },

  loadCanvasForTab(targetTab) {
    if (!this.diaryPages || !this.diaryPages[this.currentPageIndex]) return;
    const page = this.diaryPages[this.currentPageIndex];
    const leftPage = document.querySelector('.diary-book-wrap > .diary-page-left');
    const rightPage = document.querySelector('.diary-book-wrap > .diary-page-right');
    const dpr = window.devicePixelRatio || 1;

    const canvasesToClear = [
      leftPage?.querySelector('.drawing-canvas'),
      rightPage?.querySelector('.drawing-canvas')
    ];

    canvasesToClear.forEach(canvas => {
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
    });

    const leftData = page[`leftDrawing_${targetTab}`] || (targetTab === 'diary' ? page.leftDrawing : null);
    if (leftData && leftPage) {
      const img = new Image();
      img.onload = () => {
        const canvas = leftPage.querySelector('.drawing-canvas');
        if (canvas) canvas.getContext('2d').drawImage(img, 0, 0, canvas.width / (dpr * this.resolutionScale), canvas.height / (dpr * this.resolutionScale));
      };
      img.src = leftData;
    }
    const rightData = page[`rightDrawing_${targetTab}`] || (targetTab === 'diary' ? page.rightDrawing : null);
    if (rightData && rightPage) {
      const img = new Image();
      img.onload = () => {
        const canvas = rightPage.querySelector('.drawing-canvas');
        if (canvas) canvas.getContext('2d').drawImage(img, 0, 0, canvas.width / (dpr * this.resolutionScale), canvas.height / (dpr * this.resolutionScale));
      };
      img.src = rightData;
    }
  },

  updateNavButtons() {
    const btnPrev = document.getElementById('btn-prev-page');
    const btnNext = document.getElementById('btn-next-page');
    const currentTab = document.querySelector('.index-tab.active')?.getAttribute('data-target');

    if (btnPrev) {
      btnPrev.style.display = 'flex';
      if (currentTab === 'weekly' || currentTab === 'calendar' || currentTab === 'event' || currentTab === 'exercise' || currentTab === 'finance') {
        btnPrev.disabled = false;
        btnPrev.style.opacity = '1';
        btnPrev.style.pointerEvents = 'auto';
      } else {
        btnPrev.disabled = (this.currentPageIndex === 0);
        btnPrev.style.opacity = btnPrev.disabled ? '0' : '1';
        btnPrev.style.pointerEvents = btnPrev.disabled ? 'none' : 'auto';
      }
    }
    if (btnNext) {
      btnNext.style.display = 'flex';
      btnNext.disabled = false;
      btnNext.style.opacity = '1';
      btnNext.style.pointerEvents = 'auto';

      if (currentTab === 'weekly') {
        btnNext.title = '다음 주';
        btnNext.classList.remove('add-page-mode');
      } else if (currentTab === 'calendar') {
        btnNext.title = '다음 달';
        btnNext.classList.remove('add-page-mode');
      } else if (currentTab === 'event') {
        btnNext.title = '다음 날짜';
        btnNext.classList.remove('add-page-mode');
      } else if (currentTab === 'exercise') {
        btnNext.title = '다음 달';
        btnNext.classList.remove('add-page-mode');
      } else if (currentTab === 'finance') {
        btnNext.title = '다음 달';
        btnNext.classList.remove('add-page-mode');
      } else if (this.currentPageIndex === this.diaryPages.length - 1) {
        btnNext.title = '새 페이지 추가';
        btnNext.classList.add('add-page-mode');
      } else {
        btnNext.title = '다음 페이지';
        btnNext.classList.remove('add-page-mode');
      }
    }
  },

  navigateDiaryDate(delta) {
    if (!this.currentViewDate) this.currentViewDate = new Date();
    const nextDate = new Date(this.currentViewDate);
    nextDate.setDate(nextDate.getDate() + delta);

    const y = nextDate.getFullYear();
    const m = String(nextDate.getMonth() + 1).padStart(2, '0');
    const d = String(nextDate.getDate()).padStart(2, '0');
    const dateStr = `${y}. ${m}. ${d}`;

    this.saveCurrentSpread();
    this.saveData(); // 페이지 이동 시 데이터 유실 방지를 위해 즉시 저장

    this.animatePageTurn(delta > 0 ? 'right-to-left' : 'left-to-right', () => {
      this.openDiaryModal({ date: dateStr, title: "" });

      if (document.body.classList.contains('is-mobile')) {
        const wrap = document.querySelector('.diary-book-wrap');
        if (wrap) wrap.scrollLeft = 0;
      }
    });
  },

  setupDrawingTools() {
    this.savedScale = 1;
    this.currentScale = 1;
    this.savedTranslateX = 0;
    this.savedTranslateY = 0;
    this.currentTranslateX = 0;
    this.currentTranslateY = 0;
    const modal = document.getElementById('diary-modal');
    const containers = document.querySelectorAll('.diary-page-left,.diary-page-right');
    const canvases = document.querySelectorAll('.drawing-canvas');
    const toolPen = document.getElementById('tool-pen');
    const toolEraser = document.getElementById('tool-eraser');
    const toolLasso = document.getElementById('tool-lasso');
    const toolPaste = document.getElementById('tool-paste');
    const toolColor = document.getElementById('tool-color');
    
    // 외곽 클릭 시 모든 올가미 메뉴 닫기
    document.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('.inserted-item')) {
         document.querySelectorAll('.lasso-context-menu').forEach(m => m.classList.add('hidden'));
      }
    });

    const createLassoItem = (dataUrl, x, y, w, h, targetLayer) => {
        const item = document.createElement('div');
        item.className = 'inserted-item image lasso-cutout';
        item.style.left = x + 'px';
        item.style.top = y + 'px';
        item.style.width = w + 'px';
        item.style.height = h + 'px';
        item.style.background = 'transparent';
        item.style.boxShadow = 'none';

        const contextMenuHTML = `
          <div class="lasso-context-menu" style="display: flex; gap: 15px; position: absolute; top: -50px; left: 50%; transform: translateX(-50%); background: rgba(45, 52, 54, 0.95); backdrop-filter: blur(4px); color: white; padding: 10px 16px; border-radius: 12px; font-size: 0.85rem; font-family: 'Suit', 'Outfit', sans-serif; white-space: nowrap; box-shadow: 0 8px 20px rgba(0,0,0,0.25); z-index: 5000; touch-action: none;">
             <button class="menu-action action-copy" style="background:none; border:none; color:white; font-size:0.9rem; cursor:pointer; font-weight:600;"><i class="fas fa-copy"></i> 복사</button>
             <div style="width: 1px; background: rgba(255,255,255,0.2);"></div>
             <button class="menu-action action-cut" style="background:none; border:none; color:white; font-size:0.9rem; cursor:pointer; font-weight:600;"><i class="fas fa-cut"></i> 자르기</button>
             <div style="width: 1px; background: rgba(255,255,255,0.2);"></div>
             <button class="menu-action action-duplicate" style="background:none; border:none; color:white; font-size:0.9rem; cursor:pointer; font-weight:600;"><i class="fas fa-clone"></i> 복제</button>
             <div style="width: 1px; background: rgba(255,255,255,0.2);"></div>
             <button class="menu-action action-merge" style="background:none; border:none; color:#74b9ff; font-size:0.9rem; cursor:pointer; font-weight:600;"><i class="fas fa-check-circle"></i> 고정</button>
             <div style="width: 1px; background: rgba(255,255,255,0.2);"></div>
             <button class="menu-action action-delete" style="background:none; border:none; color:#ff7675; font-size:0.9rem; cursor:pointer; font-weight:600;"><i class="fas fa-trash"></i> 삭제</button>
             <div style="position: absolute; bottom: -6px; left: 50%; transform: translateX(-50%) rotate(45deg); width: 12px; height: 12px; background: rgba(45, 52, 54, 0.95);"></div>
          </div>
        `;

        item.innerHTML = `
          <img src="${dataUrl}" style="width:100%; height:100%; object-fit:fill; pointer-events:none; box-shadow: none !important; background: transparent !important; filter: drop-shadow(0 2px 6px rgba(0,0,0,0.15));">
          ${contextMenuHTML}
        `;

        targetLayer.appendChild(item);

        const contextMenu = item.querySelector('.lasso-context-menu');

        // Ensure menu is visible by default (removing hidden if present)
        contextMenu.classList.remove('hidden');

        item.addEventListener('click', (ev) => {
           ev.stopPropagation();
           // Open this menu and hide others
           document.querySelectorAll('.lasso-context-menu').forEach(m => {
              if (m !== contextMenu) m.classList.add('hidden');
           });
           contextMenu.classList.toggle('hidden');
        });
        
        const delBtn = item.querySelector('.item-delete-btn');
        if (delBtn) {
          const handleDelete = (ev) => { 
            ev.stopPropagation(); ev.preventDefault(); 
            item.remove(); if (this.saveData) this.saveData(); 
          };
          delBtn.addEventListener('pointerdown', handleDelete);
        }

        const bindMenuAction = (selector, action) => {
          const btn = item.querySelector(selector);
          if (btn) {
            btn.addEventListener('pointerdown', (ev) => {
              ev.stopPropagation();
              ev.preventDefault();
              action(ev);
            });
          }
        };

        bindMenuAction('.action-copy', () => {
           window.diaryClipboard = { src: dataUrl, w, h };
           if (window.showToolToast) window.showToolToast('복사되었습니다.');
           contextMenu.classList.add('hidden');
           if(toolPaste) toolPaste.classList.remove('hidden');
        });

        bindMenuAction('.action-cut', () => {
           window.diaryClipboard = { src: dataUrl, w, h };
           if (window.showToolToast) window.showToolToast('잘라내기 완료');
           item.remove();
           if(toolPaste) toolPaste.classList.remove('hidden');
           this.saveData();
        });

        bindMenuAction('.action-duplicate', () => {
           createLassoItem(dataUrl, parseFloat(item.style.left) + 20, parseFloat(item.style.top) + 20, w, h, targetLayer);
           contextMenu.classList.add('hidden');
           this.saveData();
        });

        bindMenuAction('.action-merge', () => {
           // Fix (Flatten to drawing canvas)
           const canvas = targetLayer.parentElement.querySelector('.drawing-canvas');
           if (canvas) {
              const ctx = canvas.getContext('2d');
              const img = item.querySelector('img');
              if (img && ctx) {
                 const x = parseFloat(item.style.left);
                 const y = parseFloat(item.style.top);
                 ctx.save(); // Save context state
                 ctx.globalCompositeOperation = 'source-over'; // Ensure visible drawing
                 ctx.drawImage(img, x, y, w, h);
                 ctx.restore(); // Restore context state (prevents eraser tool conflicts)
                 item.remove();
                 if (this.saveData) this.saveData();
                 if (this.saveCurrentSpread) this.saveCurrentSpread();
                 if (window.showToolToast) window.showToolToast('드로잉으로 고정되었습니다.');
              }
           }
        });

        bindMenuAction('.action-delete', () => {
           item.remove();
           this.saveData();
        });

        this.makeDraggable(item);
        this.makeResizable(item);
        
        // 올가미 생성 직후 메뉴를 즉시 보여줍니다 (사용자가 기능을 바로 볼 수 있도록)
        contextMenu.classList.remove('hidden');
    };
    const toolSize = document.getElementById('tool-size');
    const toolClear = null; // 초기화 버튼 제거됨
    const toolImage = document.getElementById('tool-image');
    const imageUpload = document.getElementById('image-upload');
    const toolSticker = document.getElementById('tool-sticker');
    const stickerMenu = document.getElementById('sticker-menu');
    const btnPrev = document.getElementById('btn-prev-page');
    const btnNext = document.getElementById('btn-next-page');
    let currentTool = 'none';
    let lastDrawingTool = 'pen'; // 올가미 사용 후 복귀할 도구 기억
    let currentColor = toolColor ? toolColor.value : '#000000';
    let currentSize = toolSize ? toolSize.value : '2';
    let eraserType = 'partial'; // 'partial' (Area) or 'whole' (Stroke)
    let highestZ = 1000;
    // this.resolutionScale 사용 (UI 객체 프로퍼티)


    this.diaryPages = [{
      leftText: '', rightText: '',
      leftDrawing: null, rightDrawing: null,
      leftItems: '', rightItems: ''
    }];
    this.currentPageIndex = 0;

    this.resizeCanvases = () => {
      canvases.forEach(canvas => {
        const parent = canvas.parentElement;
        if (!parent) return;

        // [Fix] 부모 요소가 숨겨져 있거나 크기가 0일 때는 리사이징을 건너뛰어 캔버스 내용 소실 방지
        if (parent.offsetWidth === 0 || parent.offsetHeight === 0) return;

        // 1. 현재 드로잉 상태를 임시 저장
        let tempDrawing = null;
        if (canvas.width > 0 && canvas.height > 0) {
          try {
            tempDrawing = canvas.toDataURL();
          } catch (e) {
            console.error("캔버스 데이터 저장 실패:", e);
          }
        }

        const dpr = window.devicePixelRatio || 1;
        // [Fix] 배율(zoom)에 따라 해상도를 계속 변경하면 기존 드로잉이 뭉개지므로, 
        // 고정된 고해상도 배율을 베이스로 사용하여 선명도를 유지합니다.
        const baseW = parent.offsetWidth;
        const baseH = parent.offsetHeight;

        // 캔버스 크기가 실제로 변했을 때만 리사이징 수행 (불필요한 데이터 손실 방지)
        const newWidth = baseW * this.resolutionScale * dpr;
        const newHeight = baseH * this.resolutionScale * dpr;

        if (Math.abs(canvas.width - newWidth) < 2 && Math.abs(canvas.height - newHeight) < 2 && canvas.getAttribute('data-resized') === 'true') {
          return;
        }

        canvas.width = newWidth;
        canvas.height = newHeight;
        canvas.setAttribute('data-resized', 'true');

        const ctx = canvas.getContext('2d');
        ctx.scale(this.resolutionScale * dpr, this.resolutionScale * dpr);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // 2. 리사이즈 후 저장된 드로잉 복원
        if (tempDrawing) {
          const img = new Image();
          img.onload = () => {
            // 스케일링된 컨텍스트(0 to baseW)에 맞춰 그리기
            ctx.drawImage(img, 0, 0, baseW, baseH);
          };
          img.src = tempDrawing;
        }
      });
    };

    if (modal) {
      const observer = new MutationObserver(() => {
        if (!modal.classList.contains('hidden')) {
          setTimeout(this.resizeCanvases, 700); // 애니메이션(0.6s) 종료 후 실행되도록 지연 시간 증가
        }
      });
      observer.observe(modal, { attributes: true, attributeFilter: ['class'] });
    }
    window.addEventListener('resize', this.resizeCanvases);

    const setActiveTool = (tool) => {
      if (tool === 'pen' || tool === 'eraser') lastDrawingTool = tool;
      currentTool = tool;
      // 다른 도구 선택 시 모든 올가미 컨텍스트 메뉴 숨김
      document.querySelectorAll('.lasso-context-menu').forEach(m => m.classList.add('hidden'));
      [toolPen, toolEraser, toolLasso].forEach(btn => {
        if (btn) btn.classList.remove('active');
      });
      document.body.classList.remove('drawing-mode');
      if (tool === 'pen' || tool === 'eraser' || tool === 'lasso') {
        const btn = tool === 'pen' ? toolPen : (tool === 'eraser' ? toolEraser : toolLasso);
        if (btn) {
          btn.classList.add('active');
          document.body.classList.add('drawing-mode');
        }
        // iPad Safari 등에서 텍스트 입력 중 드로잉 시 발생하는 펜 흔적(Scribble) 방지를 위해 포커스 해제
        if (document.activeElement && (document.activeElement.tagName === 'TEXTAREA' || document.activeElement.tagName === 'INPUT' || document.activeElement.isContentEditable)) {
          document.activeElement.blur();
        }
      } else if (tool === 'none') {
        // [Feature] 드로잉 모드를 종료할 때 확대/이동 상태를 원래비율(1배율)로 부드럽게 복구합니다.
        this.currentScale = 1;
        this.savedScale = 1;
        this.currentTranslateX = 0;
        this.currentTranslateY = 0;
        this.savedTranslateX = 0;
        this.savedTranslateY = 0;

        const container = document.querySelector('.diary-open-container');
        if (container) {
          container.style.transformOrigin = 'center center';
          container.style.transition = 'transform 0.3s ease-in-out';
          container.style.transform = `scale(1) translate(0px, 0px)`;
          setTimeout(() => {
            container.style.transition = 'none';
            // 드로잉 모드 종료 시에는 해상도를 재조정할 필요가 없으므로 생략하거나 필요시에만 호출
          }, 300);
        } else {
          this.resizeCanvases();
        }
      }
    };

    if (toolPen) {
      toolPen.onclick = (e) => {
        const penMenu = document.getElementById('pen-settings-menu');
        if (currentTool === 'pen') {
          if (penMenu) {
            if (penMenu.classList.contains('hidden')) {
              penMenu.classList.remove('hidden');
            } else {
              penMenu.classList.add('hidden');
              setActiveTool('none');
            }
          }
        } else {
          setActiveTool('pen');
          window.isEraserToggledByOs = false;
          if (penMenu) penMenu.classList.add('hidden');
        }
        e.stopPropagation();
      };
    }

    document.addEventListener('click', (e) => {
      const penMenu = document.getElementById('pen-settings-menu');
      if (penMenu && !penMenu.classList.contains('hidden') && toolPen) {
        if (!penMenu.contains(e.target) && e.target !== toolPen && !toolPen.contains(e.target)) {
          penMenu.classList.add('hidden');
        }
      }
    });

    if (toolEraser) {
      toolEraser.onclick = (e) => {
        const eraserMenu = document.getElementById('eraser-settings-menu');
        if (currentTool === 'eraser') {
            if (eraserMenu) {
                if (eraserMenu.classList.contains('hidden')) {
                  eraserMenu.classList.remove('hidden');
                } else {
                  eraserMenu.classList.add('hidden');
                  setActiveTool('none');
                }
            }
        } else {
            setActiveTool('eraser');
            window.isEraserToggledByOs = false;
            const penMenu = document.getElementById('pen-settings-menu');
            if (penMenu) penMenu.classList.add('hidden');
            if (eraserMenu) eraserMenu.classList.add('hidden');
        }
        e.stopPropagation();
      };
    }

    const wholeEraserBtn = document.getElementById('eraser-type-whole');
    const partialEraserBtn = document.getElementById('eraser-type-partial');

    if (wholeEraserBtn && partialEraserBtn) {
        wholeEraserBtn.onclick = (e) => {
            eraserType = 'whole';
            wholeEraserBtn.classList.add('active');
            partialEraserBtn.classList.remove('active');
            wholeEraserBtn.style.background = 'rgba(212, 175, 55, 0.1)';
            wholeEraserBtn.querySelector('span').style.color = '#d4af37';
            partialEraserBtn.style.background = 'transparent';
            partialEraserBtn.querySelector('span').style.color = '#636e72';
            e.stopPropagation();
        };

        partialEraserBtn.onclick = (e) => {
            eraserType = 'partial';
            partialEraserBtn.classList.add('active');
            wholeEraserBtn.classList.remove('active');
            partialEraserBtn.style.background = 'rgba(212, 175, 55, 0.1)';
            partialEraserBtn.querySelector('span').style.color = '#d4af37';
            wholeEraserBtn.style.background = 'transparent';
            wholeEraserBtn.querySelector('span').style.color = '#636e72';
            e.stopPropagation();
        };
    }

    document.addEventListener('click', (e) => {
        const eraserMenu = document.getElementById('eraser-settings-menu');
        if (eraserMenu && !eraserMenu.classList.contains('hidden') && toolEraser) {
          if (!eraserMenu.contains(e.target) && e.target !== toolEraser && !toolEraser.contains(e.target)) {
            eraserMenu.classList.add('hidden');
          }
        }
    });
    
    if (toolLasso) {
      toolLasso.onclick = () => {
        setActiveTool(currentTool === 'lasso' ? 'none' : 'lasso');
        const penMenu = document.getElementById('pen-settings-menu');
        if (penMenu) penMenu.classList.add('hidden');
      };
    }
    
    if (toolPaste) {
      toolPaste.onclick = () => {
        if (!window.diaryClipboard) return;
        const pages = document.querySelectorAll('.diary-page-left, .diary-page-right');
        let target = document.querySelector('.diary-page-right .multimedia-layer') || document.querySelector('.diary-page-left .multimedia-layer');
        if (target) {
           createLassoItem(window.diaryClipboard.src, 100, 100, window.diaryClipboard.w, window.diaryClipboard.h, target);
           if (window.showToolToast) window.showToolToast('붙여넣기 완료');
           window.UI.saveData();
        }
      };
    }
    if (toolColor) toolColor.oninput = (e) => currentColor = e.target.value;
    if (toolSize) {
      const sizeValDisplay = document.getElementById('tool-size-value');
      const updateSize = (val) => {
        currentSize = val;
        if (sizeValDisplay) sizeValDisplay.textContent = val;
      };
      toolSize.oninput = (e) => updateSize(e.target.value);
      toolSize.onchange = (e) => updateSize(e.target.value);
    }

    // --- Apple Pencil 더블 탭 감지 및 도구 스위칭 로직 ---
    let lastTangentialPressure = 0;
    window.isEraserToggledByOs = false;
    
    // UI 피드백: '지우개 모드', '펜 모드' 토스트 알림
    window.showToolToast = (msg) => {
      let toast = document.getElementById('tool-toast-msg');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'tool-toast-msg';
        toast.style.cssText = 'position: fixed; top: 100px; left: 50%; transform: translateX(-50%); background: rgba(0, 0, 0, 0.7); color: #fff; padding: 12px 24px; border-radius: 30px; font-family: "Outfit", sans-serif; font-weight: 700; font-size: 1rem; z-index: 10000; opacity: 0; transition: opacity 0.2s ease; pointer-events: none; box-shadow: 0 4px 15px rgba(0,0,0,0.15);';
        document.body.appendChild(toast);
      }
      toast.textContent = msg;
      toast.style.opacity = '1';
      clearTimeout(window.toolToastTimeout);
      window.toolToastTimeout = setTimeout(() => { toast.style.opacity = '0'; }, 500);
    };

    window.addEventListener('pointermove', (e) => {
      // 가장 범용적인 hover 상태에서의 더블 탭 감지 (에지 케이스)
      if (e.pointerType === 'pen') {
        let isDoubleTapSignal = false;

        if (e.buttons === 0 && e.tangentialPressure > 0 && lastTangentialPressure === 0) {
          isDoubleTapSignal = true; 
        }
        lastTangentialPressure = e.tangentialPressure;

        if (isDoubleTapSignal) {
          if (currentTool === 'pen') {
            setActiveTool('eraser');
            window.showToolToast('지우개 모드');
            window.isEraserToggledByOs = true;
          } else if (currentTool === 'eraser') {
            setActiveTool('pen');
            window.showToolToast('펜 모드');
            window.isEraserToggledByOs = false;
          }
        }
      }
    });

    // 최신 웹 표준 제안(Apple) pencil-tap 이벤트 대응
    window.addEventListener('pencil-tap', (e) => {
      if (currentTool === 'pen') {
        setActiveTool('eraser');
        window.showToolToast('지우개 모드');
        window.isEraserToggledByOs = true;
      } else if (currentTool === 'eraser') {
        setActiveTool('pen');
        window.showToolToast('펜 모드');
        window.isEraserToggledByOs = false;
      }
    });


    // --- Global Pinch/Pan on the container ---
    const getDiaryContainer = () => document.querySelector('.diary-open-container');
    const getPinchDistance = (touches) => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.sqrt(dx * dx + dy * dy);
    };
    const getPinchCenter = (touches) => {
      return {
        x: (touches[0].clientX + touches[1].clientX) / 2,
        y: (touches[0].clientY + touches[1].clientY) / 2
      };
    };

    const bookWrap = document.querySelector('.diary-book-wrap');
    let isPinchingGlobal = false;
    let isPanningGlobal = false;
    let isDrawingGlobal = false;
    let initialPinchDistanceGlobal = null;
    let pinchCenterGlobal = null;
    let panStartGlobal = null;

    if (bookWrap) {
      // 핀치 및 이동을 도서 랩 전체에 적용하여 캔버스 간 충돌 방지
      let lastTouchTime = 0;
      let touchCountAtStart = 0;
      let startPos = { x: 0, y: 0 };

      bookWrap.addEventListener('touchstart', (e) => {
        if (isDrawingGlobal) return;
        
        lastTouchTime = Date.now();
        touchCountAtStart = e.touches.length;
        startPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };

        if (e.touches.length === 2) { // 핀치 줌
          // 드로잉 모드(펜/지우개) 사용 중일 때만 화면 확대(Pinch) 허용
          if (currentTool !== 'none') {
            e.preventDefault();
            isPinchingGlobal = true;
            isPanningGlobal = false;
            initialPinchDistanceGlobal = getPinchDistance(e.touches);
            pinchCenterGlobal = getPinchCenter(e.touches);
            this.savedScale = this.currentScale;
            this.savedTranslateX = this.currentTranslateX;
            this.savedTranslateY = this.currentTranslateY;
          }
        } else if (e.touches.length === 1) {
          // 애플펜슬(stylus) 터치이거나 올가미 도구(lasso) 모드인 경우 화면 이동 이벤트(Pan)를 무시하고 캔버스로 넘김
          if (e.touches[0].touchType === 'stylus' || e.touches[0].touchType === 'pen' || currentTool === 'lasso') {
            return;
          }

          // 드로잉 모드(펜/지우개/올가미) 사용 중이고 손가락 터치일 때 화면 이동(Pan) 허용
          if (currentTool !== 'none') {
            isPanningGlobal = true; // 화면 이동(Pan) 시작
            panStartGlobal = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            this.savedTranslateX = this.currentTranslateX;
            this.savedTranslateY = this.currentTranslateY;
          }
        }
      }, { passive: false });

      bookWrap.addEventListener('touchmove', (e) => {
        if (isPinchingGlobal && e.touches.length === 2) {
          e.preventDefault();
          const currentDist = getPinchDistance(e.touches);
          const factor = currentDist / initialPinchDistanceGlobal;
          let newScale = this.savedScale * factor;
          newScale = Math.max(0.5, Math.min(newScale, 4.0));

          const currentCenter = getPinchCenter(e.touches);
          const dx = currentCenter.x - pinchCenterGlobal.x;
          const dy = currentCenter.y - pinchCenterGlobal.y;

          this.currentTranslateX = this.savedTranslateX + dx;
          this.currentTranslateY = this.savedTranslateY + dy;

          const container = getDiaryContainer();
          if (container) {
            container.style.transformOrigin = 'center center';
            container.style.transform = `scale(${newScale}) translate(${this.currentTranslateX / newScale}px, ${this.currentTranslateY / newScale}px)`;
            container.style.transition = 'none';
          }
          this.currentScale = newScale;
        } else if (isPanningGlobal && e.touches.length === 1) {
          e.preventDefault();
          const dx = e.touches[0].clientX - panStartGlobal.x;
          const dy = e.touches[0].clientY - panStartGlobal.y;

          this.currentTranslateX = this.savedTranslateX + dx;
          this.currentTranslateY = this.savedTranslateY + dy;

          const container = getDiaryContainer();
          if (container) {
            container.style.transformOrigin = 'center center';
            container.style.transform = `scale(${this.currentScale}) translate(${this.currentTranslateX / this.currentScale}px, ${this.currentTranslateY / this.currentScale}px)`;
            container.style.transition = 'none';
          }
        }
      }, { passive: false });

      bookWrap.addEventListener('touchend', (e) => {
        if (isPinchingGlobal && e.touches.length < 2) {
          isPinchingGlobal = false;
          this.savedScale = this.currentScale;
          this.savedTranslateX = this.currentTranslateX;
          this.savedTranslateY = this.currentTranslateY;
          // [Fix] 핀치 줌 종료 시 매번 리사이징하면 화질이 누적해서 깎이므로, 창 크기 변경 시에만 작동하도록 호출 제거
          // this.resizeCanvases(); 
        } else if (isPanningGlobal && e.touches.length === 0) {
          isPanningGlobal = false;
          this.savedTranslateX = this.currentTranslateX;
          this.savedTranslateY = this.currentTranslateY;
        }

        // --- Undo / Redo 제스처 감지 (2손가락 탭: Undo, 3손가락 탭: Redo) ---
        const elapsed = Date.now() - lastTouchTime;
        const dist = Math.sqrt(Math.pow(e.changedTouches[0].clientX - startPos.x, 2) + Math.pow(e.changedTouches[0].clientY - startPos.y, 2));

        if (elapsed < 250 && dist < 10) {
            if (touchCountAtStart === 2) {
                if (this.undoLastDrawingAction) this.undoLastDrawingAction();
            } else if (touchCountAtStart === 3) {
                if (this.redoLastDrawingAction) this.redoLastDrawingAction();
            }
        }
      }, { passive: false });
    }

    canvases.forEach(canvas => {
      // [Performance] desynchronized: true 옵션으로 드로잉 지연시간(Ink Latency) 최소화
      const ctx = canvas.getContext('2d', { desynchronized: true, alpha: true });
      canvas.strokes = []; // 현재 세션에서 그려진 스트로크들
      canvas.redoStack = []; // Undo된 스트로크들 (Redo용)
      canvas.backgroundImage = null; // 이전에 저장된 라이브 드로잉 이미지
      
      let isDrawing = false;
      let currentStroke = null;
      let lastX, lastY;
      let prevMidX, prevMidY;
      let lassoPoints = [];
      let lassoOverlay = null;
      let lassoOverlayCtx = null;

      const redraw = () => {
        const dpr = window.devicePixelRatio || 1;
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();

        if (canvas.backgroundImage) {
            ctx.globalCompositeOperation = 'source-over';
            ctx.drawImage(canvas.backgroundImage, 0, 0, canvas.width / (this.resolutionScale * dpr), canvas.height / (this.resolutionScale * dpr));
        }

        canvas.strokes.forEach(stroke => {
            if (stroke.points.length < 1) return;
            ctx.beginPath();
            ctx.lineWidth = stroke.width;
            ctx.strokeStyle = stroke.color;
            ctx.globalCompositeOperation = stroke.type === 'eraser' ? 'destination-out' : 'source-over';
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            if (stroke.points.length === 1) {
                ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
                ctx.lineTo(stroke.points[0].x, stroke.points[0].y);
                ctx.stroke();
            } else {
                let px = stroke.points[0].x;
                let py = stroke.points[0].y;
                ctx.moveTo(px, py);
                for (let i = 1; i < stroke.points.length; i++) {
                    const cx = stroke.points[i].x;
                    const cy = stroke.points[i].y;
                    const mx = (px + cx) / 2;
                    const my = (py + cy) / 2;
                    ctx.quadraticCurveTo(px, py, mx, my);
                    px = cx;
                    py = cy;
                }
                ctx.lineTo(px, py);
                ctx.stroke();
            }
        });
      };
      
      // 외부에서 redraw를 호출할 수 있도록 함
      canvas.forceRedraw = redraw;

      canvas.undo = () => {
          if (canvas.strokes.length > 0) {
              const stroke = canvas.strokes.pop();
              canvas.redoStack.push(stroke);
              redraw();
              this.saveCurrentSpread();
              this.saveData();
              if (window.showToolToast) window.showToolToast('이전 작업 취소 (Undo)');
          }
      };

      canvas.redo = () => {
          if (canvas.redoStack.length > 0) {
              const stroke = canvas.redoStack.pop();
              canvas.strokes.push(stroke);
              redraw();
              this.saveCurrentSpread();
              this.saveData();
              if (window.showToolToast) window.showToolToast('작업 다시 실행 (Redo)');
          }
      };

      canvas.style.touchAction = 'none';
      canvas.addEventListener('touchstart', (e) => {
        if (currentTool !== 'none') e.preventDefault();
      }, { passive: false });
      canvas.addEventListener('touchmove', (e) => {
        if (currentTool !== 'none') e.preventDefault();
      }, { passive: false });
      canvas.addEventListener('touchend', (e) => {
        if (currentTool !== 'none') e.preventDefault();
      }, { passive: false });

      canvas.addEventListener('pointerdown', (e) => {
        // 핀치 줌이나 손가락 이동 중이어도 애플펜슬인 경우 드로잉을 허용 (펜 우선순위)
        if ((isPinchingGlobal || isPanningGlobal) && e.pointerType !== 'pen') return;

        // Apple Pencil 네이티브 더블 탭(지우개 전환) OS 신호 대응
        if (e.pointerType === 'pen') {
          if (e.button === 5 && currentTool === 'pen') {
            setActiveTool('eraser');
            if(window.showToolToast) window.showToolToast('지우개 모드');
            window.isEraserToggledByOs = true;
            return; // 툴 전환 후 이벤트 종료 (그려지지 않게 함)
          } else if (e.button === 5 && currentTool === 'eraser' && window.isEraserToggledByOs) {
            setActiveTool('pen');
            if(window.showToolToast) window.showToolToast('펜 모드');
            window.isEraserToggledByOs = false;
            return; // 툴 전환 후 이벤트 종료
          }
        }

        if (currentTool === 'none') return;

        // "전체 지우개" 모드일 때 스트로크 충돌 체크 및 삭제
        if (currentTool === 'eraser' && eraserType === 'whole') {
            const rect = canvas.getBoundingClientRect();
            const ex = (e.clientX - rect.left) / rect.width * (canvas.width / (this.resolutionScale * (window.devicePixelRatio || 1)));
            const ey = (e.clientY - rect.top) / rect.height * (canvas.height / (this.resolutionScale * (window.devicePixelRatio || 1)));
            
            let found = -1;
            const threshold = currentSize * 2;
            
            // 역순으로 체크 (가장 최근 스트로크부터)
            for (let i = canvas.strokes.length - 1; i >= 0; i--) {
                const stroke = canvas.strokes[i];
                if (stroke.type === 'eraser') continue;
                
                // 점과 스트로크 사이의 거리 체크 (단순화: 포인트 기반)
                const isHit = stroke.points.some(p => {
                    const dx = p.x - ex;
                    const dy = p.y - ey;
                    return (dx*dx + dy*dy) < (threshold * threshold);
                });
                
                if (isHit) {
                    found = i;
                    break;
                }
            }
            
            if (found !== -1) {
                canvas.strokes.splice(found, 1);
                redraw();
                this.saveCurrentSpread();
                this.saveData();
                if (window.showToolToast) window.showToolToast('개체 삭제됨');
            }
            return;
        }

        // 손가락 터치는 무시하고 오직 펜(pen)만 허용 (Palm Rejection)
        if (e.pointerType !== 'pen') return;

        e.preventDefault();
        e.stopPropagation();
        isDrawing = true;
        isDrawingGlobal = true;

        const rect = canvas.getBoundingClientRect();
        lastX = (e.clientX - rect.left) / rect.width * (canvas.width / (this.resolutionScale * (window.devicePixelRatio || 1)));
        lastY = (e.clientY - rect.top) / rect.height * (canvas.height / (this.resolutionScale * (window.devicePixelRatio || 1)));

        if (currentTool === 'lasso') {
          lassoPoints = [{ x: lastX, y: lastY }];
          lassoOverlay = document.createElement('canvas');
          let dpr = window.devicePixelRatio || 1;
          lassoOverlay.width = canvas.width;
          lassoOverlay.height = canvas.height;
          lassoOverlay.style.position = 'absolute';
          lassoOverlay.style.left = canvas.offsetLeft + 'px';
          lassoOverlay.style.top = canvas.offsetTop + 'px';
          lassoOverlay.style.width = (canvas.style.width || canvas.offsetWidth) + 'px';
          lassoOverlay.style.height = (canvas.style.height || canvas.offsetHeight) + 'px';
          lassoOverlay.style.pointerEvents = 'none';
          lassoOverlay.style.zIndex = '110';
          canvas.parentNode.appendChild(lassoOverlay);

          lassoOverlayCtx = lassoOverlay.getContext('2d');
          lassoOverlayCtx.scale(this.resolutionScale * dpr, this.resolutionScale * dpr);
          lassoOverlayCtx.strokeStyle = '#d4af37';
          lassoOverlayCtx.setLineDash([5, 5]);
          lassoOverlayCtx.lineWidth = 1.5;
        } else {
          prevMidX = lastX;
          prevMidY = lastY;
          currentStroke = {
            type: currentTool,
            color: currentColor,
            width: currentTool === 'eraser' ? currentSize * 2 : currentSize,
            points: [{ x: lastX, y: lastY }]
          };
          ctx.beginPath();
          ctx.moveTo(lastX, lastY);
        }

        if (canvas.setPointerCapture) {
          canvas.setPointerCapture(e.pointerId);
        }
      });

      canvas.addEventListener('pointermove', (e) => {
        if (!isDrawing || currentTool === 'none') return;
        e.preventDefault();

        const rect = canvas.getBoundingClientRect();
        // 고정밀 입력(Apple Pencil 등)을 위한 이벤트 병합 처리
        const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
        if (currentTool !== 'lasso') {
          let finalWidth = currentSize;
          ctx.lineWidth = currentTool === 'eraser' ? finalWidth * 2 : finalWidth;
          ctx.globalCompositeOperation = currentTool === 'eraser' ? 'destination-out' : 'source-over';
          ctx.strokeStyle = currentColor;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
        }

        const dpr = window.devicePixelRatio || 1;
        const scaleFactor = this.resolutionScale * dpr;
        
        // [Performance] 반복 루프 밖에서 고정값 사전 계산
        const rectLeft = rect.left;
        const rectTop = rect.top;
        const rectWidth = rect.width;
        const rectHeight = rect.height;
        const canvasWFactor = canvas.width / scaleFactor;
        const canvasHFactor = canvas.height / scaleFactor;

        ctx.beginPath();
        ctx.moveTo(prevMidX, prevMidY);
        
        events.forEach(ev => {
          const x = (ev.clientX - rectLeft) / rectWidth * canvasWFactor;
          const y = (ev.clientY - rectTop) / rectHeight * canvasHFactor;

          if (currentTool === 'lasso') {
            lassoPoints.push({ x, y });

            // Redraw lasso path
            lassoOverlayCtx.clearRect(0, 0, lassoOverlay.width / scaleFactor, lassoOverlay.height / scaleFactor);
            lassoOverlayCtx.beginPath();
            lassoOverlayCtx.moveTo(lassoPoints[0].x, lassoPoints[0].y);
            for (let i = 1; i < lassoPoints.length; i++) {
              lassoOverlayCtx.lineTo(lassoPoints[i].x, lassoPoints[i].y);
            }
            lassoOverlayCtx.stroke();
          } else {
            if (currentStroke) currentStroke.points.push({ x, y });

            const midX = (lastX + x) / 2;
            const midY = (lastY + y) / 2;

            // Batch drawing operations
            ctx.quadraticCurveTo(lastX, lastY, midX, midY);

            prevMidX = midX;
            prevMidY = midY;
          }

          lastX = x;
          lastY = y;
        });
        
        if (currentTool !== 'lasso') {
          ctx.stroke();
        }
      });
      canvas.addEventListener('pointerup', (e) => {
        if (!isDrawing) return; // 드로잉 중이 아니었다면 아무것도 하지 않음
        e.stopPropagation(); // 드로잉 종료 시 이벤트가 부모로 전파되어 페이지 넘김이 발생하는 것을 방지
        if (currentTool !== 'none') e.preventDefault(); // 펜 사용 시 발생하는 가상 클릭(ghost click)으로 인한 모달 닫힘 방지
        touchStartX = -1; // 드로잉 제스처가 페이지 넘김 스와이프로 오인되지 않도록 초기화

        isDrawing = false;
        isDrawingGlobal = false;

        if (currentTool === 'lasso') {
          if (lassoPoints.length > 2) {
            // Find bounding box
            let minX = Math.min(...lassoPoints.map(p => p.x));
            let minY = Math.min(...lassoPoints.map(p => p.y));
            let maxX = Math.max(...lassoPoints.map(p => p.x));
            let maxY = Math.max(...lassoPoints.map(p => p.y));
            let w = maxX - minX;
            let h = maxY - minY;

            if (w > 5 && h > 5) {
              const dpr = window.devicePixelRatio || 1;
              const scale = this.resolutionScale * dpr;

              const offCanvas = document.createElement('canvas');
              offCanvas.width = w * scale;
              offCanvas.height = h * scale;
              const offCtx = offCanvas.getContext('2d');
              offCtx.scale(scale, scale);

              // Draw selection path in off canvas as clip
              offCtx.beginPath();
              offCtx.moveTo(lassoPoints[0].x - minX, lassoPoints[0].y - minY);
              for (let i = 1; i < lassoPoints.length; i++) {
                offCtx.lineTo(lassoPoints[i].x - minX, lassoPoints[i].y - minY);
              }
              offCtx.closePath();
              offCtx.clip();

              // Draw from main canvas to off canvas
              offCtx.drawImage(canvas, minX * scale, minY * scale, w * scale, h * scale, 0, 0, w, h);

              const dataUrl = offCanvas.toDataURL();

              // Clear selection from main canvas
              ctx.save();
              ctx.globalCompositeOperation = 'destination-out';
              ctx.beginPath();
              ctx.moveTo(lassoPoints[0].x, lassoPoints[0].y);
              for (let i = 1; i < lassoPoints.length; i++) {
                ctx.lineTo(lassoPoints[i].x, lassoPoints[i].y);
              }
              ctx.closePath();
              ctx.fill();
              ctx.restore();

              // Create DOM element from selection
              const targetLayer = canvas.parentElement.querySelector('.multimedia-layer');
              if (targetLayer) {
                createLassoItem(dataUrl, minX, minY, w, h, targetLayer);
              }

              // Automatically switch back to the previous drawing tool (Pen or Eraser)
              setActiveTool(lastDrawingTool);
            }
          }
          if (lassoOverlay && lassoOverlay.parentNode) {
            lassoOverlay.parentNode.removeChild(lassoOverlay);
          }
          lassoOverlay = null;
          lassoOverlayCtx = null;
          lassoPoints = [];
        } else {
          // 마지막 지점까지 선을 연결하여 드로잉을 부드럽게 마무리
          if (currentStroke) currentStroke.points.push({ x: lastX, y: lastY });
          ctx.beginPath();
          ctx.moveTo(prevMidX, prevMidY);
          ctx.lineTo(lastX, lastY);
          ctx.stroke();
          ctx.closePath();
          
          if (currentStroke) {
            canvas.strokes.push(currentStroke);
            canvas.redoStack = []; // 새 작업을 그리면 Redo 스택 초기화
            this.lastModifiedCanvas = canvas;
            currentStroke = null;
          }
        }

        // [Performance] 드로잉이 끝날 때마다 발생하는 무거운 저장을 디바운스 처리 (버벅임 방지)
        clearTimeout(this._saveTimeout);
        this._saveTimeout = setTimeout(() => {
          this.saveCurrentSpread();
          this.saveData();
          console.log("Auto-saved drawing state");
        }, 1500); // 1.5초 후 저장

        if (canvas.releasePointerCapture) {
          canvas.releasePointerCapture(e.pointerId);
        }
      });
      canvas.addEventListener('pointercancel', (e) => {
        isDrawing = false;
        isDrawingGlobal = false;
        // OS 인터럽트 등 취소 이벤트 발생 시 오버레이 잔재 제거
        if (lassoOverlay && lassoOverlay.parentNode) {
          lassoOverlay.parentNode.removeChild(lassoOverlay);
        }
        lassoOverlay = null;
        lassoOverlayCtx = null;
        lassoPoints = [];
        if (canvas.releasePointerCapture) {
          canvas.releasePointerCapture(e.pointerId);
        }
      });
      canvas.addEventListener('pointerleave', () => {
        isDrawing = false;
        isDrawingGlobal = false;
        // 올가미 오버레이가 남아있으면 제거
        if (lassoOverlay && lassoOverlay.parentNode) {
          lassoOverlay.parentNode.removeChild(lassoOverlay);
        }
        lassoOverlay = null;
        lassoOverlayCtx = null;
        lassoPoints = [];
      });
      canvas.oncontextmenu = (e) => { if (currentTool !== 'none') e.preventDefault(); };
    });

    if (toolImage && imageUpload) {
      toolImage.onclick = () => imageUpload.click();
      imageUpload.onchange = (e) => {
        const file = e.target.files[0];
        if (file) {
          const type = file.type.startsWith('image/') ? 'image' :
            (file.type === 'application/pdf' ? 'pdf' : 'unknown');
          if (type === 'unknown') return;

          const reader = new FileReader();
          reader.onload = (ev) => this.insertMultimedia(ev.target.result, type);
          reader.readAsDataURL(file);
        }
      };
    }

    const toolAddPage = document.getElementById('tool-add-page');

    this.updateNavButtons();

    if (btnPrev) {
      btnPrev.onclick = () => {
        if (this.isAnimating) return;
        const currentTab = document.querySelector('.index-tab.active')?.getAttribute('data-target');

        if (currentTab === 'weekly') {
          // 병합 뷰: 이전 주로 이동
          if (window.Calendar && window.Calendar.changeWeek) {
            this.animatePageTurn('left-to-right', () => {
              window.Calendar.changeWeek(-1);
            });
          }
          return;
        } else if (currentTab === 'calendar') {
          if (window.Calendar && window.Calendar.changeMonth) {
            this.animatePageTurn('left-to-right', () => {
              window.Calendar.changeMonth(-1);
            });
          }
          return;
        } else if (currentTab === 'event') {
          const prev = new Date(this.currentViewDate || new Date());
          prev.setDate(prev.getDate() - 1);
          this.animatePageTurn('left-to-right', () => {
            this.updatePlannerDate(prev);
          });
          return;
        } else if (currentTab === 'exercise') {
          if (document.body.classList.contains('is-mobile')) {
            const wrap = document.querySelector('.diary-book-wrap');
            if (wrap && wrap.scrollLeft > 50) {
              wrap.scrollTo({ left: 0, behavior: 'smooth' });
              return;
            }
          }
          if (window.Calendar && window.Calendar.changeMonth) {
            this.animatePageTurn('left-to-right', () => {
              window.Calendar.changeMonth(-1);
              if (window.Exercise && window.Exercise.renderCalendar) window.Exercise.renderCalendar();
              const wrap = document.querySelector('.diary-book-wrap');
              if (wrap && document.body.classList.contains('is-mobile')) wrap.scrollLeft = 0;
            });
          }
          return;
        }
        else if (currentTab === 'finance') {
          if (document.body.classList.contains('is-mobile')) {
            const wrap = document.querySelector('.diary-book-wrap');
            if (wrap && wrap.scrollLeft > 50) {
              wrap.scrollTo({ left: 0, behavior: 'smooth' });
              return;
            }
          }
          if (window.Calendar && window.Calendar.changeMonth) {
            this.animatePageTurn('left-to-right', () => {
              window.Calendar.changeMonth(-1);
              if (window.Finance && window.Finance.updateDashboard) window.Finance.updateDashboard();
              const wrap = document.querySelector('.diary-book-wrap');
              if (wrap && document.body.classList.contains('is-mobile')) wrap.scrollLeft = 0;
            });
          }
          return;
        }


        if (this.currentPageIndex > 0) {
          this.saveCurrentSpread();
          this.animatePageTurn('left-to-right', () => {
            this.loadSpread(this.currentPageIndex - 1);
          });
        }
      };
    }

    if (btnNext) {
      btnNext.onclick = () => {
        if (this.isAnimating) return;
        const currentTab = document.querySelector('.index-tab.active')?.getAttribute('data-target');

        if (currentTab === 'weekly') {
          // 병합 뷰: 다음 주로 이동
          if (window.Calendar && window.Calendar.changeWeek) {
            this.animatePageTurn('right-to-left', () => {
              window.Calendar.changeWeek(1);
            });
          }
          return;
        } else if (currentTab === 'calendar') {
          if (window.Calendar && window.Calendar.changeMonth) {
            this.animatePageTurn('right-to-left', () => {
              window.Calendar.changeMonth(1);
            });
          }
          return;
        } else if (currentTab === 'event') {
          const next = new Date(this.currentViewDate || new Date());
          next.setDate(next.getDate() + 1);
          this.animatePageTurn('right-to-left', () => {
            this.updatePlannerDate(next);
          });
          return;
        } else if (currentTab === 'exercise') {
          if (document.body.classList.contains('is-mobile')) {
            const wrap = document.querySelector('.diary-book-wrap');
            if (wrap && wrap.scrollLeft < 50) {
              wrap.scrollTo({ left: wrap.clientWidth, behavior: 'smooth' });
              return;
            }
          }
          if (window.Calendar && window.Calendar.changeMonth) {
            this.animatePageTurn('right-to-left', () => {
              window.Calendar.changeMonth(1);
              if (window.Exercise && window.Exercise.renderCalendar) window.Exercise.renderCalendar();
              const wrap = document.querySelector('.diary-book-wrap');
              if (wrap && document.body.classList.contains('is-mobile')) wrap.scrollLeft = 0;
            });
          }
          return;
        }
        else if (currentTab === 'finance') {
          if (document.body.classList.contains('is-mobile')) {
            const wrap = document.querySelector('.diary-book-wrap');
            if (wrap && wrap.scrollLeft < 50) {
              wrap.scrollTo({ left: wrap.clientWidth, behavior: 'smooth' });
              return;
            }
          }
          if (window.Calendar && window.Calendar.changeMonth) {
            this.animatePageTurn('right-to-left', () => {
              window.Calendar.changeMonth(1);
              if (window.Finance && window.Finance.updateDashboard) window.Finance.updateDashboard();
              const wrap = document.querySelector('.diary-book-wrap');
              if (wrap && document.body.classList.contains('is-mobile')) wrap.scrollLeft = 0;
            });
          }
          return;
        }

        const isMobile = document.body.classList.contains('is-mobile');
        if (isMobile && (!currentTab || currentTab === 'diary' || currentTab === 'note')) {
          const wrap = document.querySelector('.diary-book-wrap');
          if (wrap && wrap.scrollLeft < 50) {
            wrap.scrollTo({ left: wrap.clientWidth, behavior: 'smooth' });
            return;
          }
        }

        this.saveCurrentSpread();
        if (this.currentPageIndex < this.diaryPages.length - 1) {
          this.animatePageTurn('right-to-left', () => {
            this.loadSpread(this.currentPageIndex + 1);
          });
        } else {
          console.log('Adding new page... current length:', this.diaryPages.length);
          const newPageIndex = this.diaryPages.length;
          const newPage = {
            leftText: '', rightText: '',
            leftDrawing: null, rightDrawing: null,
            leftItems: '', rightItems: ''
          };
          this.diaryPages.push(newPage);
          this.saveData();

          this.animatePageTurn('right-to-left', () => {
            this.loadSpread(newPageIndex);
          });
        }
      };
    }

    // bookWrap은 상단에서 이미 선언됨
    let touchStartX = 0;
    let touchEndX = 0;
    if (bookWrap) {
      bookWrap.addEventListener('touchstart', (e) => {
        if (
          e.changedTouches[0].touchType === 'stylus' || 
          e.changedTouches[0].touchType === 'pen' ||
          this.currentScale > 1 ||
          isDrawingGlobal ||
          document.body.classList.contains('drawing-mode') ||
          e.target.closest('.weekly-grid, .planner-scroll-area, .exercise-dashboard, .finance-dashboard')
        ) {
          touchStartX = -1;
          return;
        }
        touchStartX = e.changedTouches[0].screenX;
        // e.preventDefault(); 
      }, { passive: false });
      bookWrap.addEventListener('touchend', (e) => {
        if (touchStartX === -1) return;
        touchEndX = e.changedTouches[0].screenX;
        handleSwipe();
      }, { passive: false });
    }

    const handleSwipe = () => {
      const swipeThreshold = 50;
      const diff = touchEndX - touchStartX;
      if (Math.abs(diff) < swipeThreshold) return;

      const currentTab = document.querySelector('.index-tab.active')?.getAttribute('data-target');
      const isMobile = document.body.classList.contains('is-mobile');

      // [Fix] 드로잉 모드 중이거나 방금 드로잉을 마친 경우 스와이프를 완전히 무시함
      if (document.body.classList.contains('drawing-mode') || touchStartX === -1) return;

      if (diff > swipeThreshold) { // Swipe Right (Previous)
        console.log('Swipe Prev detected');

        if (['exercise', 'finance', 'event', 'calendar', 'weekly'].includes(currentTab)) {
          if (isMobile) {
            const wrap = document.querySelector('.diary-book-wrap');
            // If we are on the Right page, move to Left page with animation
            if (wrap && wrap.scrollLeft > 50) {
              this.animatePageTurn('left-to-right', () => {
                wrap.scrollLeft = 0;
              });
              return;
            }
          }
          // If we are already on the Left page or Not Mobile, go to Previous Unit
          if (window.Calendar) {
            this.animatePageTurn('left-to-right', () => {
              if (currentTab === 'weekly') {
                window.Calendar.changeWeek(-1);
              } else if (currentTab === 'calendar') {
                window.Calendar.changeMonth(-1);
              } else if (currentTab === 'event') {
                const prev = new Date(this.currentViewDate || new Date());
                prev.setDate(prev.getDate() - 1);
                this.updatePlannerDate(prev);
              } else if (currentTab === 'exercise') {
                window.Calendar.changeMonth(-1);
                if (window.Exercise) window.Exercise.renderCalendar();
              } else if (currentTab === 'finance') {
                window.Calendar.changeMonth(-1);
                if (window.Finance) window.Finance.updateDashboard();
              }

              const wrap = document.querySelector('.diary-book-wrap');
              if (wrap && isMobile) {
                if (currentTab === 'exercise' || currentTab === 'finance') {
                  wrap.scrollLeft = wrap.clientWidth; // Show dashboard of prev month
                } else {
                  wrap.scrollLeft = 0;
                }
              }
            });
          }
          return;
        }

        if (isMobile && (!currentTab || currentTab === 'diary' || currentTab === 'note')) {
          const wrap = document.querySelector('.diary-book-wrap');
          if (wrap && wrap.scrollLeft > 50) {
            wrap.scrollTo({ left: 0, behavior: 'smooth' });
            return;
          }
        }

        if (this.currentPageIndex > 0) {
          this.saveCurrentSpread();
          this.animatePageTurn('left-to-right', () => {
            this.loadSpread(this.currentPageIndex - 1);
          });
        } else if (currentTab === 'diary') {
          this.navigateDiaryDate(-1);
        }
      } else if (diff < -swipeThreshold) { // Swipe Left (Next)
        console.log('Swipe Next detected');

        if (['exercise', 'finance', 'event', 'calendar', 'weekly'].includes(currentTab)) {
          if (isMobile) {
            const wrap = document.querySelector('.diary-book-wrap');
            // If we are on the Left page, move to Right page with animation
            if (wrap && wrap.scrollLeft < 50) {
              this.animatePageTurn('right-to-left', () => {
                wrap.scrollLeft = wrap.clientWidth;
              });
              return;
            }
          }
          // Navigate to Next Unit
          if (window.Calendar) {
            this.animatePageTurn('right-to-left', () => {
              if (currentTab === 'weekly') {
                window.Calendar.changeWeek(1);
              } else if (currentTab === 'calendar') {
                window.Calendar.changeMonth(1);
              } else if (currentTab === 'event') {
                const next = new Date(this.currentViewDate || new Date());
                next.setDate(next.getDate() + 1);
                this.updatePlannerDate(next);
              } else if (currentTab === 'exercise') {
                window.Calendar.changeMonth(1);
                if (window.Exercise) window.Exercise.renderCalendar();
              } else if (currentTab === 'finance') {
                window.Calendar.changeMonth(1);
                if (window.Finance) window.Finance.updateDashboard();
              }

              const wrap = document.querySelector('.diary-book-wrap');
              if (wrap && isMobile) wrap.scrollLeft = 0; // Reset to calendar of next month
            });
          }
          return;
        }

        this.saveCurrentSpread();
        if (this.currentPageIndex < this.diaryPages.length - 1) {
          this.animatePageTurn('right-to-left', () => {
            this.loadSpread(this.currentPageIndex + 1);
          });
        } else if (currentTab === 'diary') {
          this.navigateDiaryDate(1);
        } else {
          console.log('Adding new page via swipe');
          const newIndex = this.diaryPages.length;
          this.diaryPages.push({
            leftText: '', rightText: '',
            leftDrawing: null, rightDrawing: null,
            leftItems: '', rightItems: ''
          });
          this.animatePageTurn('right-to-left', () => {
            this.loadSpread(newIndex);
          });
        }
      }
    };

    // Tool add page integrated into NEXT navigation

    this.updateNavButtons();

    document.addEventListener('load-spread', () => {
      this.loadSpread(0);
    });

    const btnSave = document.querySelector('.btn-save-action');
    const btnClose = document.querySelector('.btn-close-action');
    if (btnSave) btnSave.onclick = () => {
      this.saveCurrentSpread();
      this.saveDiary();
    };
    if (btnClose) btnClose.onclick = () => this.closeModal();

    this.undoLastDrawingAction = () => {
      if (this.lastModifiedCanvas) {
        this.lastModifiedCanvas.undo();
      } else {
        const canvases = document.querySelectorAll('.drawing-canvas');
        for (let c of canvases) {
          if (c.strokes && c.strokes.length > 0) { c.undo(); break; }
        }
      }
    };

    this.redoLastDrawingAction = () => {
      if (this.lastModifiedCanvas) {
        this.lastModifiedCanvas.redo();
      } else {
        const canvases = document.querySelectorAll('.drawing-canvas');
        for (let c of canvases) {
          if (c.redoStack && c.redoStack.length > 0) { c.redo(); break; }
        }
      }
    };
  },

  setupMobileRoomSwipe() {
    const slider = document.getElementById('m-room-slider');
    if (!slider) return;

    // Ensure GalaxyMobile.slideRoom exists
    if (!window.GalaxyMobile) window.GalaxyMobile = {};
    if (typeof window.GalaxyMobile.slideRoom !== 'function') {
      window.GalaxyMobile.slideRoom = (index) => {
        const s = document.getElementById('m-room-slider');
        if (s) {
          s.style.transform = `translateX(-${index * 100}vw)`;
          s.style.transition = 'transform 0.4s ease-out';
        }
        document.querySelectorAll('.m-dot').forEach((d, i) => {
          d.classList.toggle('active', i === index);
        });
      };
    }

    let startX = 0;
    let isDragging = false;

    slider.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
      isDragging = true;
    }, { passive: true });

    slider.addEventListener('touchend', (e) => {
      if (!isDragging) return;
      isDragging = false;
      const endX = e.changedTouches[0].clientX;
      const diff = endX - startX;
      const threshold = 50;

      let currentIndex = 0;
      const activeDot = document.querySelector('.m-dot.active');
      if (activeDot) {
        const dots = Array.from(document.querySelectorAll('.m-dot'));
        currentIndex = dots.indexOf(activeDot);
      }

      if (diff < -threshold && currentIndex === 0) {
        window.GalaxyMobile.slideRoom(1);
      } else if (diff > threshold && currentIndex === 1) {
        window.GalaxyMobile.slideRoom(0);
      }
    });
  },

  saveDiary() {
    const titleEl = document.getElementById('diary-title');
    const title = titleEl && titleEl.value.trim() ? titleEl.value.trim() : "제목없음";

    const dateEl = document.getElementById('diary-date');
    const dateStr = dateEl ? (dateEl.getAttribute('data-date') || dateEl.textContent) : "";

    // 같은 날짜의 "일기" 책이 이미 있는지 확인 (운동 책은 건너뜀)
    let existingBookIdx = this.books.findIndex(b => b.date === dateStr && !b.exerciseBook);

    if (existingBookIdx !== -1) {
      // 기존 일기 업데이트 (혹시라도 운동책으로 잘못 표시되어 있었다면 복구)
      this.books[existingBookIdx].title = title;
      this.books[existingBookIdx].pages = JSON.parse(JSON.stringify(this.diaryPages));
      this.books[existingBookIdx].exerciseBook = false;
      // alert(`${title} 일기가 업데이트되었습니다!`);
    } else {
      // 새 일기 추가
      const newId = Date.now();
      const colors = ['#8b0000', '#2d3436', '#2c3e50', '#5b4636', '#1e272e', '#4a148c', '#004d40'];
      const randomColor = colors[Math.floor(Math.random() * colors.length)];
      this.books.push({
        id: newId,
        title: title,
        pages: JSON.parse(JSON.stringify(this.diaryPages)),
        date: dateStr,
        color: randomColor,
        exerciseBook: false, // 명시적으로 일기 책임
        height: (Math.random() * 30 - 15)
      });
      // alert(`${title} 일기가 책장에 꽂혔습니다!`);
    }

    this.saveData(); // 데이터를 로컬 및 클라우드에 저장
    this.renderBookshelf();
    this.closeModal();
  },

  deleteDiary() {
    const dateEl = document.getElementById('diary-date');
    const dateStr = dateEl ? (dateEl.getAttribute('data-date') || dateEl.textContent) : "";
    if (!dateStr) return;

    const book = this.books.find(b => b.date === dateStr && !b.exerciseBook);
    if (!book) return;

    if (confirm(`'${book.title}' 기록을 삭제하시겠습니까?`)) {
      // 1. 책장에서 삭제 (선택한 다이어리 '책'만 삭제)
      this.books = this.books.filter(b => b.id !== book.id);

      // 2. 만약 [운동] 태그가 붙은 책이라면 운동 기록(events)에서도 삭제 연동
      if (book.title && (book.title.includes('[운동]') || book.title.includes('['))) {
        // YYYY. MM. DD. -> YYYY-MM-DD 변환
        const parts = dateStr.replace(/ /g, '').split('.');
        if (parts.length >= 3) {
          const eventDate = `${parts[0]}-${parts[1]}-${parts[2]}`;
          this.events = this.events.filter(ev => !(ev.type === 'exercise' && ev.startDate === eventDate));
        }
      }

      this.saveData();
      this.renderBookshelf();
      this.fillPlannerEvents();
      if (window.Calendar) {
        window.Calendar.render();
        window.Calendar.renderDiaryCalendars();
      }
      if (window.Exercise && window.Exercise.updateDashboard) window.Exercise.updateDashboard();

      this.closeModal();
      // alert('기록이 삭제되었습니다.');
    }
  },



  insertMultimedia(content, type) {
    const focusedEl = document.activeElement;
    let targetLayer = null;

    // 1. Determine which page side based on focus
    if (focusedEl && focusedEl.closest('.diary-page-left')) {
      targetLayer = document.getElementById('multimedia-layer-left');
    } else if (focusedEl && focusedEl.closest('.diary-page-right')) {
      targetLayer = document.getElementById('multimedia-layer-right');
    }

    // 2. Fallback if no specific focus (e.g. clicked toolbar button directly)
    if (!targetLayer) {
      targetLayer = document.getElementById('multimedia-layer-left');
    }

    if (targetLayer) {
      const item = document.createElement('div');
      item.className = `inserted-item ${type}`;
      item.style.left = '50px';
      item.style.top = '100px';

      if (type === 'image') {
        item.innerHTML = `<img src="${content}" style="width:100%; height:100%; object-fit:contain;">`;
        item.style.width = '150px';
        item.style.height = 'auto';
      } else if (type === 'pdf') {
      } else {
        item.innerHTML = content;
      }

      item.innerHTML += `<button class="item-delete-btn">&times;</button>`;
      item.innerHTML += `<div class="item-resize-handle"></div>`;

      targetLayer.appendChild(item);

      // Setup delete button explicitly with better event support
      const delBtn = item.querySelector('.item-delete-btn');
      if (delBtn) {
        const handleDelete = (e) => {
          e.stopPropagation();
          e.preventDefault();
          item.remove();
        };
        delBtn.addEventListener('click', handleDelete);
        delBtn.addEventListener('touchstart', handleDelete, { passive: false });
      }

      this.makeDraggable(item);
      this.makeResizable(item);
    }
  },

  makeResizable(el) {
    const handle = el.querySelector('.item-resize-handle');
    if (!handle) return;

    let isResizing = false;
    let startW, startH, startX, startY;

    const onPointerDown = (e) => {
      // Use pointerId to support multi-touch/stylus properly
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();

      isResizing = true;
      startW = el.offsetWidth;
      startH = el.offsetHeight;
      startX = e.clientX;
      startY = e.clientY;

      el.classList.add('resizing');
      document.body.classList.add('resizing-active');

      const onPointerMove = (moveEv) => {
        if (!isResizing) return;
        const dx = moveEv.clientX - startX;
        const dy = moveEv.clientY - startY;

        el.style.width = Math.max(50, startW + dx) + 'px';
        el.style.height = Math.max(50, startH + dy) + 'px';
      };

      const onPointerUp = () => {
        isResizing = false;
        el.classList.remove('resizing');
        document.body.classList.remove('resizing-active');
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        document.removeEventListener('pointercancel', onPointerUp);
      };

      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', onPointerUp);
      document.addEventListener('pointercancel', onPointerUp);
    };

    handle.addEventListener('pointerdown', onPointerDown);
  },

  makeDraggable(el) {
    let isDragging = false;
    let startX, startY, initialLeft, initialTop;

    // ----- [Hotfix] Re-bind common UI elements like Delete and Resize recursively -----
    // This ensures saved items loaded via innerHTML regain their handlers natively
    if (!el.dataset.handlersBound) {
       el.dataset.handlersBound = 'true';
       
       // Re-bind Delete btn
       const delBtn = el.querySelector('.item-delete-btn');
       if (delBtn) {
         const handleDelete = (ev) => {
            ev.stopPropagation(); ev.preventDefault();
            el.remove();
            if (this.saveData) this.saveData();
         };
         // remove old listeners if any by cloning (though innerHTML has none)
         delBtn.addEventListener('click', handleDelete);
         delBtn.addEventListener('touchstart', handleDelete, { passive: false });
       }
       
       // Re-bind Resize Handle
       if (this.makeResizable) {
         this.makeResizable(el);
       }
       
       // Re-bind Lasso Context Menu
       const contextMenu = el.querySelector('.lasso-context-menu');
       if (contextMenu) {
         el.addEventListener('click', (ev) => {
            if (contextMenu.classList.contains('hidden')) {
               document.querySelectorAll('.lasso-context-menu').forEach(m => m.classList.add('hidden'));
               contextMenu.classList.remove('hidden');
            } else {
               contextMenu.classList.add('hidden');
            }
         });
         
         const imgEl = el.querySelector('img');
         const src = imgEl ? imgEl.src : '';
         const w = parseFloat(el.style.width) || 100;
         const h = parseFloat(el.style.height) || 100;

         const bindMenuAction = (selector, action) => {
            const btn = el.querySelector(selector);
            if (btn) {
              btn.addEventListener('pointerdown', (ev) => {
                ev.stopPropagation(); ev.preventDefault();
                action(ev);
              });
            }
         };
         
         bindMenuAction('.action-copy', () => {
            window.diaryClipboard = { src, w, h };
            if (window.showToolToast) window.showToolToast('복사되었습니다.');
            contextMenu.classList.add('hidden');
            const toolPaste = document.getElementById('tool-paste');
            if (toolPaste) toolPaste.classList.remove('hidden');
         });
         
         bindMenuAction('.action-cut', () => {
            window.diaryClipboard = { src, w, h };
            if (window.showToolToast) window.showToolToast('잘라내기 완료');
            el.remove();
            const toolPaste = document.getElementById('tool-paste');
            if (toolPaste) toolPaste.classList.remove('hidden');
            if (this.saveData) this.saveData();
         });
         
         bindMenuAction('.action-duplicate', () => {
            const targetLayer = el.closest('.multimedia-layer');
            const dataUrl = imgEl ? imgEl.src : '';
            if (targetLayer && dataUrl) {
               createLassoItem(dataUrl, (parseFloat(el.style.left) + 20), (parseFloat(el.style.top) + 20), w, h, targetLayer);
               if (this.saveData) this.saveData();
            }
            contextMenu.classList.add('hidden');
         });

         bindMenuAction('.action-merge', () => {
            const targetLayer = el.closest('.multimedia-layer');
            const canvas = targetLayer ? targetLayer.parentElement.querySelector('.drawing-canvas') : null;
            if (canvas) {
               const ctx = canvas.getContext('2d');
               if (imgEl && ctx) {
                  const x = parseFloat(el.style.left);
                  const y = parseFloat(el.style.top);
                  ctx.save();
                  ctx.globalCompositeOperation = 'source-over'; // Drawing back should always be visible
                  ctx.drawImage(imgEl, x, y, w, h);
                  ctx.restore();
                  el.remove();
                  if (this.saveData) this.saveData();
                  if (this.saveCurrentSpread) this.saveCurrentSpread();
                  if (window.showToolToast) window.showToolToast('드로잉으로 고정되었습니다.');
               }
            }
         });
         
         bindMenuAction('.action-delete', () => {
            el.remove();
            if (this.saveData) this.saveData();
         });
       }
    }

    const onPointerDown = (e) => {
      // 드로잉/지우개 모드일 때 아이템 터치 시 행동
      if (currentTool === 'eraser') {
         // 지우개 모드에서 아이템 터치 시 즉시 삭제
         e.stopPropagation(); e.preventDefault();
         el.remove();
         if (this.saveData) this.saveData();
         return;
      }
      
      if (currentTool !== 'none') return; // 다른 모드에서는 무시

      // Exclude handle and buttons and context menu
      if (e.target.closest('.item-delete-btn, .item-resize-handle, button, input, textarea, label, a, .lasso-context-menu')) return;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();

      isDragging = true;
      el.classList.add('grabbing');
      el.style.zIndex = (parseInt(el.style.zIndex) || 121) + 1;

      startX = e.clientX;
      startY = e.clientY;
      initialLeft = el.offsetLeft;
      initialTop = el.offsetTop;

      const onPointerMove = (moveEv) => {
        if (!isDragging) return;
        if (moveEv.cancelable) moveEv.preventDefault();

        const dx = moveEv.clientX - startX;
        const dy = moveEv.clientY - startY;
        el.style.left = `${initialLeft + dx}px`;
        el.style.top = `${initialTop + dy}px`;
      };

      const onPointerUp = () => {
        isDragging = false;
        el.classList.remove('grabbing');
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        document.removeEventListener('pointercancel', onPointerUp);
        // Save bounds after drag
        if (window.UI && window.UI.saveData) window.UI.saveData();
      };

      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', onPointerUp);
      document.addEventListener('pointercancel', onPointerUp);
    };

    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', onPointerDown);
  },

  createBookHTML(book, isMobile = false) {
    if (isMobile) {
      // Realistic Variety for Mobile Shelf
      const randHeight = 112 + Math.floor(Math.random() * 8); // 112~120px
      const randWidth = 26 + Math.floor(Math.random() * 8); // 26~34px (Slightly narrower for better spacing)
      const randStyle = Math.floor(Math.random() * 5);
      // Extra subtle jitter for professional feel
      const finalRotation = (Math.random() * 0.8 - 0.4).toFixed(1); // -0.4 to 0.4 deg

      return `
        <div class="book-item style-${randStyle}" 
             onclick="UI.handleShelfBookClick(event, ${book.id})"
             style="--book-color: ${book.color}; --m-book-h: ${randHeight}px; --m-book-w: ${randWidth}px; --m-book-rot: ${finalRotation}deg; --m-book-bottom: 0px;">
          <div class="book-spine">
            <div class="spine-texture"></div>
            <div class="book-date">${book.date ? book.date.split('-').slice(1).join('.') : ''}</div>
            <div class="spine-label">
                <div class="book-title">${book.title || 'Untitled'}</div>
            </div>
          </div>
        </div>
      `;
    }

    const tilt = (Math.random() * 4 - 2);
    const width = (Math.random() * 10 + 25);
    return `
      <div class="book"
        style="--book-color:${book.color};--rand-h:${book.height}px;--rand-tilt:${tilt}deg;--book-w:${width}px;"
        onclick="UI.handleShelfBookClick(event,${book.id})"
        title="${book.title}">
        <div class="book-spine">
          <div class="spine-deco"></div>
          <div class="spine-title">${book.title}</div>
          <div class="spine-deco"></div>
        </div>
      </div>
    `;
  },

  handleShelfBookClick(e, id) {
    if (e) e.stopPropagation();
    // Ensure ID is compared as same type
    const bookId = Number(id);
    if (document.body.classList.contains('is-mobile')) {
      const el = e.currentTarget;
      el.classList.add('opening');
      setTimeout(() => {
        this.openDiary(bookId);
        setTimeout(() => el.classList.remove('opening'), 100);
      }, 400);
    } else {
      this.openDiary(bookId);
    }
  },

  openDiary(id) {
    const bookId = Number(id);
    const book = this.books.find(b => Number(b.id) === bookId);
    if (!book) return;

    // 날짜 형식 정규화: "YYYY. MM. DD" -> "YYYY-MM-DD"
    let eventDateStr = "";
    if (book.date) {
      const cleanDate = book.date.replace(/\s/g, '');
      const pureDate = cleanDate.split('.').filter(p => p.length > 0);
      eventDateStr = pureDate.length >= 3
        ? `${pureDate[0]}-${pureDate[1].padStart(2, '0')}-${pureDate[2].padStart(2, '0')}`
        : '';
    }

    // 해당 날짜에 이 책의 제목과 일치하는 운동 이벤트 검색
    const exerciseEvent = eventDateStr
      ? this.events.find(ev => {
        if (ev.type !== 'exercise' || ev.startDate !== eventDateStr) return false;
        const cleanEvTitle = ev.title.replace(/^\[.*?\]\s*/, '');
        return ev.title === book.title || cleanEvTitle === book.title || book.title.includes(cleanEvTitle);
      })
      : null;

    // 운동 책 판단: ① 명시적 플래그 ② 실제 매칭되는 운동 이벤트 존재 여부
    let isExerciseBook = (book.exerciseBook === true);

    const bookTitle = book.title || "";
    // [데이터 복구] 만약 운동 책으로 표시되어있으나, 매칭되는 이벤트가 없고 제목이 일상적이라면 일기로 복구
    if (isExerciseBook && !exerciseEvent && !bookTitle.includes('[') && !bookTitle.includes('운동')) {
      isExerciseBook = false;
      book.exerciseBook = false;
      this.saveData(); // 정정 사항 저장
    }

    if (isExerciseBook) {
      // ✅ 운동 책: openDiaryModal을 먼저 호출해 모달을 올바르게 열고
      //    곧바로 exercise 탭으로 전환 (애니메이션 없이 즉시 로드)
      this.openDiaryModal({ title: (book.title || ""), date: (book.date || ""), pages: book.pages || [] });
      this.switchView('exercise', true);

      if (window.Exercise && window.Exercise.openEditor) {
        setTimeout(() => {
          if (exerciseEvent) {
            // ✅ 운동 이벤트가 있으면 해당 기록을 에디터로 불러오기
            window.Exercise.openEditor(null, exerciseEvent.id);
          } else {
            // ✅ exerciseBook 플래그만 있는 경우 → pages 내용을 에디터에 채우기
            // 날짜 문자열(YYYY-MM-DD)을 전달하여 새 기록을 생성하도록 합니다.
            if (eventDateStr) window.Exercise.openEditor(eventDateStr);

            setTimeout(() => {
              const titleInput = document.getElementById('exe-title');
              const bodyInput = document.getElementById('exe-body');
              const dateInput = document.getElementById('exe-date');
              const dateDisplayEl = document.getElementById('exe-date-display');

              if (titleInput) titleInput.value = book.title || '';
              if (dateInput) dateInput.value = eventDateStr || '';
              if (dateDisplayEl) dateDisplayEl.textContent = (eventDateStr || '').replace(/-/g, '. ');

              // book.pages 내용을 파싱하여 구조화된 UI에 표시
              if (window.Exercise && window.Exercise.parseDescriptionToStructuredUI && book.pages && book.pages.length > 0) {
                const pageTexts = book.pages.map(p => {
                  const parts = [];
                  if (p.leftText && p.leftText.trim()) parts.push(p.leftText.trim());
                  if (p.rightText && p.rightText.trim()) parts.push(p.rightText.trim());
                  return parts.join('\n');
                }).filter(t => t.length > 0);
                const bookContent = pageTexts.join('\n\n');
                window.Exercise.parseDescriptionToStructuredUI(bookContent);
              }
            }, 50);
          }
        }, 100);
      }

    } else {
      // ✅ 일반 일기 → 다이어리 탭 + 다이어리 모달 (애니메이션 없이 즉시 로드)
      this.openDiaryModal({ title: (book.title || ""), pages: book.pages || [], date: (book.date || "") });
      this.switchView('diary', true);
    }
  },









  openDiaryModal(data) {
    const modal = document.getElementById('diary-modal');
    // 모달을 새로 열 때는 확대 배율을 1배로 초기화
    this.savedScale = 1;
    this.currentScale = 1;
    this.savedTranslateX = 0;
    this.savedTranslateY = 0;
    this.currentTranslateX = 0;
    this.currentTranslateY = 0;
    const container = document.querySelector('.diary-open-container');
    if (container) {
      container.style.transform = 'scale(1) translate(0, 0)';
      container.style.transformOrigin = '';
    }

    const titleInput = document.getElementById('diary-title');
    const dateSpan = document.getElementById('diary-date');
    if (modal) {
      // Find existing book for this date if only date is provided
      let existingBook = null;
      if (data.date && !data.pages) {
        existingBook = this.books.find(b => b.date === data.date && !b.exerciseBook);
      }

      if (existingBook) {
        if (titleInput) titleInput.value = existingBook.title || "";
        if (dateSpan) dateSpan.textContent = existingBook.date || "";
        if (dateSpan) dateSpan.setAttribute('data-date', existingBook.date || "");
        // Keep direct reference to enable auto-saving when adding pages
        this.diaryPages = (existingBook.pages && existingBook.pages.length > 0) ? existingBook.pages : [{
          leftText: '', rightText: '',
          leftDrawing: null, rightDrawing: null,
          leftItems: '', rightItems: ''
        }];
      } else {
        if (titleInput) titleInput.value = data.title || "";
        if (dateSpan) dateSpan.textContent = data.date || "";
        if (dateSpan) dateSpan.setAttribute('data-date', data.date || "");
        this.diaryPages = (data.pages && data.pages.length > 0) ? data.pages : [{
          leftText: '', rightText: '',
          leftDrawing: null, rightDrawing: null,
          leftItems: '', rightItems: ''
        }];
      }

      if (data.date) {
        // ". " (공백 있음) 및 "." (공백 없음) 케이스 모두 대응
        const cleanDateStr = data.date.replace(/\. /g, '-').replace(/\./g, '-');
        const parsedDate = new Date(cleanDateStr);
        if (!isNaN(parsedDate)) {
          this.updatePlannerDate(parsedDate);
        }
      }

      setTimeout(() => {
        const dummyEvent = new Event('load-spread');
        document.dispatchEvent(dummyEvent);
      }, 50);

      modal.classList.remove('hidden');
      document.body.classList.add('modal-open');

      // 서재 등 다른 뷰에서 직접 다이어리를 열 때 해당 뷰를 숨김
      if (document.body.classList.contains('is-mobile')) {
        const mobileShelf = document.getElementById('mobile-shelf-view');
        if (mobileShelf) {
          mobileShelf.classList.add('hidden');
          mobileShelf.style.display = 'none';
        }
        if (window.GalaxyMobile) window.GalaxyMobile.updateNavActive('diary');
      } else {
        // 데스크탑 버전에서도 서재 가림 처리가 필요할 경우 여기서 처리 가능
        // 현재는 모달이 최상위이므로 굳이 숨기지 않아도 됨
      }

      if (!existingBook && data.title === "" && titleInput) titleInput.focus();
      // 저장된 메모지 복원
      setTimeout(() => this.renderTodoList(), 100);
    }
  },

  closeModal() {
    // 현재 스프레드(드로잉 포함)를 먼저 저장
    if (this.saveCurrentSpread) this.saveCurrentSpread();
    // Weekly View 데이터 저장 강제 실행
    if (window.Weekly) window.Weekly.saveData();
    // 전체 데이터 저장 (localStorage + 클라우드)
    this.saveData();
    const modal = document.getElementById('diary-modal');
    if (modal) modal.classList.add('hidden');
    document.body.classList.remove('modal-open');

    // 모바일에서 다이어리 닫을 때 서재 뷰 복원
    if (document.body.classList.contains('is-mobile')) {
      const mobileShelf = document.getElementById('mobile-shelf-view');
      if (mobileShelf) {
        mobileShelf.classList.remove('hidden');
        mobileShelf.style.display = 'block';
      }
      if (window.GalaxyMobile && window.GalaxyMobile.updateNavActive) window.GalaxyMobile.updateNavActive('shelf');
    }

    this.renderTodoList(); // 모달이 닫힐 때 메모지 레이어를 숨기고 내용을 제거
    const deskDiary = document.getElementById('desk-diary');
    if (deskDiary) deskDiary.classList.remove('is-open');
    const mDeskDiary = document.getElementById('m-desk-diary');
    if (mDeskDiary) mDeskDiary.classList.remove('is-open');
  },

  playPageTurnSound() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const bufferSize = ctx.sampleRate * 1.0;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 800;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start();
    } catch (e) { }
  },

  animatePageTurn(direction, actionFn) {
    if (this.isAnimating) return;

    this.isAnimating = true;
    this.playPageTurnSound();

    // [Flicker Fix] 애니메이션 중 z-index가 높은 다른 요소(스티커 메모 등)를 일시적으로 숨겨 화면 깜빡임 및 겹침 현상을 방지합니다.
    const stickyLayer = document.getElementById('sticky-notes-layer');
    if (stickyLayer) stickyLayer.style.visibility = 'hidden';

    const bookWrap = document.querySelector('.diary-book-wrap');
    if (!bookWrap) {
      actionFn();
      this.isAnimating = false;
      if (stickyLayer) stickyLayer.style.visibility = 'visible';
      return;
    }

    // [Fix] 페이지 전환 애니메이션 중 뷰 콘텐츠의 자체 opacity 전환을 비활성화하여
    // 이전/이후 페이지가 겹쳐 보이는 현상을 방지합니다.
    const viewContents = bookWrap.querySelectorAll('.view-content');
    viewContents.forEach(v => v.style.transition = 'none');

    const isMobile = document.body.classList.contains('is-mobile');
    const oldLeftQuery = document.querySelector('.diary-page-left');
    const oldRightQuery = document.querySelector('.diary-page-right');

    const createSafeClone = (original, isMobile) => {
      if (!original) return null;
      const clone = original.cloneNode(true);
      clone.removeAttribute('id');
      clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));

      // [Fix] 페이지 전환 애니메이션 중 뷰 겹침 현상 방지 코드 재적용
      // 복제된 페이지 내부의 여러 뷰(.view-content)들이 동시에 표시되는 것을 막기 위해,
      // 활성화된 뷰만 명시적으로 display:flex로 설정하고 나머지는 display:none으로 숨깁니다.
      // 이를 통해 렌더링 경합 상태로 인한 화면 겹침 및 깜빡임 현상을 해결합니다.
      clone.querySelectorAll('.view-content').forEach(view => {

        if (view.classList.contains('active')) {
          view.style.display = 'flex';
        } else {
          view.style.display = 'none';
        }
      });

      const origInputs = original.querySelectorAll('textarea, input, select');
      const cloneInputs = clone.querySelectorAll('textarea, input, select');
      origInputs.forEach((el, i) => {
        if (cloneInputs[i]) cloneInputs[i].value = el.value;
      });
      clone.scrollTop = original.scrollTop; // 페이지 복제 시 스크롤 위치를 동기화하여 화면 점프 현상 방지

      clone.style.display = 'flex';
      clone.style.width = original.offsetWidth + 'px';
      clone.style.height = original.offsetHeight + 'px';
      clone.style.margin = '0';
      clone.style.backgroundColor = '#fdfaf0';
      clone.style.boxSizing = 'border-box';
      clone.style.overflow = 'hidden';
      clone.style.backdropFilter = 'none'; // backdrop-filter로 인한 애니메이션 글리치 방지
      clone.style.webkitBackdropFilter = 'none';

      const origCanvases = original.querySelectorAll('canvas');
      if (origCanvases.length > 0) {
        const cloneCanvases = clone.querySelectorAll('canvas');
        origCanvases.forEach((c, i) => {
          if (cloneCanvases[i]) {
            const ctx = cloneCanvases[i].getContext('2d');
            if (c.width > 0 && c.height > 0) {
              try { ctx.drawImage(c, 0, 0); } catch (e) { }
            }
          }
        });
      }
      return clone;
    };

    const initialScrollLeft = bookWrap.scrollLeft;
    const clonedOldLeft = createSafeClone(oldLeftQuery, isMobile);
    const clonedOldRight = createSafeClone(oldRightQuery, isMobile);

    // 실제 페이지 내용을 애니메이션 동안 숨김 (z-index가 매우 높은 요소가 튀어나오는 것 방지)
    if (oldLeftQuery) {
      oldLeftQuery.style.visibility = 'hidden';
      oldLeftQuery.style.zIndex = '1'; // [Fix] 강제로 z-index를 낮춰 겹침 현상 방지
    }
    if (oldRightQuery) {
      oldRightQuery.style.visibility = 'hidden';
      oldRightQuery.style.zIndex = '1'; // [Fix] 강제로 z-index를 낮춰 겹침 현상 방지
    }
    bookWrap.querySelectorAll('.page-turn-layer').forEach(el => el.remove());
    bookWrap.querySelectorAll('.temp-overlay').forEach(el => el.remove()); // 이전 오버레이 정리

    const oldLeftOverlay = document.createElement('div');
    const oldRightOverlay = document.createElement('div');

    [oldLeftOverlay, oldRightOverlay].forEach(el => {
      el.className = 'temp-overlay';
      el.style.position = 'absolute';
      el.style.top = '0';
      el.style.bottom = '0';
      el.style.width = isMobile ? '100%' : '50%';
      el.style.backgroundColor = '#fdfaf0';
      el.style.zIndex = '999998'; // 아주 높은 z-index로 설정하여 다른 요소가 비치지 않게 함
      el.style.boxSizing = 'border-box';
    });

    if (isMobile) {
      if (initialScrollLeft < 50) {
        oldLeftOverlay.style.left = `${initialScrollLeft}px`;
        if (clonedOldLeft) oldLeftOverlay.appendChild(clonedOldLeft);
        bookWrap.appendChild(oldLeftOverlay);
      } else {
        oldRightOverlay.style.left = `${initialScrollLeft}px`;
        if (clonedOldRight) oldRightOverlay.appendChild(clonedOldRight);
        bookWrap.appendChild(oldRightOverlay);
      }
    } else {
      oldLeftOverlay.style.left = '0';
      oldRightOverlay.style.right = '0';
      if (clonedOldLeft) oldLeftOverlay.appendChild(clonedOldLeft);
      if (clonedOldRight) oldRightOverlay.appendChild(clonedOldRight);
      bookWrap.appendChild(oldLeftOverlay);
      bookWrap.appendChild(oldRightOverlay);
    }

    // 1. Update actual DOM state
    actionFn();

    // 2. Resolve view for Weekly mobile merged view (sync)
    const isNewWeekly = document.querySelector('.index-tab.active')?.getAttribute('data-target') === 'weekly';
    if (isNewWeekly && isMobile && !document.body.classList.contains('weekly-mobile-merged')) {
      this._setupMobileWeeklyMergedView();
    }

    if (isMobile) {
      const newScroll = bookWrap.scrollLeft;
      if (oldLeftOverlay.parentNode) oldLeftOverlay.style.left = `${newScroll}px`;
      if (oldRightOverlay.parentNode) oldRightOverlay.style.left = `${newScroll}px`;
    }

    const newLeftQuery = document.querySelector('.diary-page-left');
    const newRightQuery = document.querySelector('.diary-page-right');
    const clonedNewLeft = createSafeClone(newLeftQuery);
    const clonedNewRight = createSafeClone(newRightQuery);

    // 3. Create animated overlay page
    const overlay = document.createElement('div');
    overlay.className = 'page-turn-layer';
    overlay.style.position = 'absolute';
    overlay.style.top = '0';
    overlay.style.bottom = '0';
    overlay.style.width = isMobile ? '100%' : '50%';
    overlay.style.zIndex = '999999';
    overlay.style.transformStyle = 'preserve-3d';
    overlay.style.transition = 'transform 1s cubic-bezier(0.645, 0.045, 0.355, 1)';

    const frontFace = document.createElement('div');
    const backFace = document.createElement('div');

    [frontFace, backFace].forEach(face => {
      face.style.position = 'absolute';
      face.style.top = '0';
      face.style.left = '0';
      face.style.width = '100%';
      face.style.height = '100%';
      face.style.backgroundColor = '#fdfaf0';
      face.style.backfaceVisibility = 'hidden';
      face.style.webkitBackfaceVisibility = 'hidden';
      face.style.overflow = 'hidden';
      face.style.boxSizing = 'border-box';
      face.style.transition = 'border-radius 1s ease';

      const curve = document.createElement('div');
      curve.style.position = 'absolute';
      curve.style.top = '0';
      curve.style.left = '0';
      curve.style.width = '100%';
      curve.style.height = '100%';
      curve.style.background = 'linear-gradient(90deg, rgba(0,0,0,0.05) 0%, rgba(255,255,255,0.15) 35%, rgba(255,255,255,0.15) 65%, rgba(0,0,0,0.05) 100%)';
      curve.style.zIndex = '50';
      curve.style.pointerEvents = 'none';
      face.appendChild(curve);
    });

    frontFace.style.transform = 'rotateY(0deg) translateZ(1px)';
    backFace.style.transform = 'rotateY(180deg) translateZ(1px)';

    overlay.appendChild(frontFace);
    overlay.appendChild(backFace);

    if (direction === 'right-to-left') {
      if (isMobile) {
        if (initialScrollLeft > 50) {
          if (clonedOldRight) frontFace.appendChild(clonedOldRight);
          if (clonedNewLeft) backFace.appendChild(clonedNewLeft);
        } else {
          if (clonedOldLeft) frontFace.appendChild(clonedOldLeft);
          if (clonedNewRight) backFace.appendChild(clonedNewRight);
        }
        overlay.style.left = `${bookWrap.scrollLeft}px`;
        overlay.style.transformOrigin = '0% center';
      } else {
        if (clonedOldRight) frontFace.appendChild(clonedOldRight);
        if (clonedNewLeft) backFace.appendChild(clonedNewLeft);
        overlay.style.right = '0';
        overlay.style.transformOrigin = 'left center';
      }
      overlay.style.boxShadow = '-25px 15px 50px rgba(0,0,0,0.3)';
      bookWrap.appendChild(overlay);

      // 모바일/데스크탑 공통 로직: 오른쪽 페이지가 넘어갈 준비를 하므로, 오른쪽 임시 커버를 제거
      if (oldRightOverlay.parentNode) oldRightOverlay.remove();

      void overlay.offsetWidth;
      setTimeout(() => {
        overlay.style.transition = 'transform 1s cubic-bezier(0.645, 0.045, 0.355, 1)';
        overlay.style.transform = `perspective(${isMobile ? '3000px' : '2000px'}) rotateY(-180deg) scale(0.98)`;
        overlay.style.boxShadow = '25px 15px 50px rgba(0,0,0,0.3)';
      }, 10);

      setTimeout(() => {
        if (oldLeftOverlay.parentNode) oldLeftOverlay.remove();
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);

        // 실제 페이지 내용 다시 표시
        if (oldLeftQuery) {
          oldLeftQuery.style.visibility = 'visible';
          oldLeftQuery.style.zIndex = ''; // [Fix] z-index 초기화
        }
        if (oldRightQuery) {
          oldRightQuery.style.visibility = 'visible';
          oldRightQuery.style.zIndex = ''; // [Fix] z-index 초기화
        }

        // [Fix] 비활성화했던 뷰 콘텐츠의 전환 효과를 다시 활성화합니다.
        viewContents.forEach(v => v.style.transition = '');

        // [Flicker Fix] 숨겼던 스티커 메모 레이어를 다시 표시합니다.
        if (stickyLayer) {
          // 렌더링을 다시 트리거하여 올바른 메모가 표시되도록 합니다.
          this.renderTodoList();
          stickyLayer.style.visibility = 'visible';
        }

        this.triggerResizeForActiveView();

        this.isAnimating = false;
        if (this.updateNavButtons) this.updateNavButtons();
      }, 1050);
    } else {
      if (isMobile) {
        if (initialScrollLeft < 50) {
          if (clonedOldLeft) frontFace.appendChild(clonedOldLeft);
          if (clonedNewRight) backFace.appendChild(clonedNewRight);
        } else {
          if (clonedOldRight) frontFace.appendChild(clonedOldRight);
          if (clonedNewLeft) backFace.appendChild(clonedNewLeft);
        }
        overlay.style.left = `${bookWrap.scrollLeft}px`;
        overlay.style.transformOrigin = '100% center';
      } else {
        if (clonedOldLeft) frontFace.appendChild(clonedOldLeft);
        if (clonedNewRight) backFace.appendChild(clonedNewRight);
        overlay.style.left = '0';
        overlay.style.transformOrigin = 'right center';
      }
      overlay.style.boxShadow = '25px 15px 50px rgba(0,0,0,0.3)';
      bookWrap.appendChild(overlay);

      // 모바일/데스크탑 공통 로직: 왼쪽 페이지가 넘어갈 준비를 하므로, 왼쪽 임시 커버를 제거
      if (oldLeftOverlay.parentNode) oldLeftOverlay.remove();

      void overlay.offsetWidth;
      setTimeout(() => {
        overlay.style.transition = 'transform 1s cubic-bezier(0.645, 0.045, 0.355, 1)';
        overlay.style.transform = `perspective(${isMobile ? '3000px' : '2000px'}) rotateY(180deg) scale(0.98)`;
        overlay.style.boxShadow = '-25px 15px 50px rgba(0,0,0,0.3)';
      }, 10);

      setTimeout(() => {
        if (oldRightOverlay.parentNode) oldRightOverlay.remove();
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);

        // 실제 페이지 내용 다시 표시
        if (oldLeftQuery) {
          oldLeftQuery.style.visibility = 'visible';
          oldLeftQuery.style.zIndex = ''; // [Fix] z-index 초기화
        }
        if (oldRightQuery) {
          oldRightQuery.style.visibility = 'visible';
          oldRightQuery.style.zIndex = ''; // [Fix] z-index 초기화
        }

        // [Fix] 비활성화했던 뷰 콘텐츠의 전환 효과를 다시 활성화합니다.
        viewContents.forEach(v => v.style.transition = '');

        // [Flicker Fix] 숨겼던 스티커 메모 레이어를 다시 표시합니다.
        if (stickyLayer) {
          // 렌더링을 다시 트리거하여 올바른 메모가 표시되도록 합니다.
          this.renderTodoList();
          stickyLayer.style.visibility = 'visible';
        }

        this.triggerResizeForActiveView();

        this.isAnimating = false;
        if (this.updateNavButtons) this.updateNavButtons();
      }, 1050);
    }

  },


  // ========== 메모지(Sticky Note) 기능 ==========
  toggleTodoPanel() {
    this.createStickyNote();
  },

  _makeStickyResizable(el) {
    const resizer = el.querySelector('.sticky-resizer');
    if (!resizer) return;
    let isResizing = false, startX, startY, startW, startH, self = this;
    resizer.addEventListener('pointerdown', function (e) {
      isResizing = true;
      startX = e.clientX;
      startY = e.clientY;
      startW = el.offsetWidth;
      startH = el.offsetHeight;
      resizer.setPointerCapture(e.pointerId);
      e.stopPropagation(); // 드래그 이벤트로 전파되지 않게 함
      e.preventDefault();
    });
    resizer.addEventListener('pointermove', function (e) {
      if (!isResizing) return;
      const angle = parseFloat((el.style.transform || '').replace('rotate(', '').replace('deg)', '')) || 0;
      const rad = angle * Math.PI / 180;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      // 회전된 좌표계 기준 이동량 계산 (회전 행렬의 역행렬 적용)
      const unRotX = dx * Math.cos(-rad) - dy * Math.sin(-rad);
      const unRotY = dx * Math.sin(-rad) + dy * Math.cos(-rad);

      const newW = Math.max(100, startW + unRotX);
      const newH = Math.max(100, startH + unRotY);
      el.style.width = newW + 'px';
      el.style.height = newH + 'px';
    });
    resizer.addEventListener('pointerup', function (e) {
      if (!isResizing) return;
      isResizing = false;
      self.saveStickyNotes();
    });
  },

  _makeStickyDraggable(el, id) {
    var isDragging = false, startX, startY, origLeft, origTop, self = this;
    el.addEventListener('pointerdown', function (e) {
      if (e.target.closest('textarea') || e.target.closest('button') || e.target.closest('.sticky-menu-toggle') || e.target.closest('.sticky-resizer')) return;
      isDragging = true;
      el.style.cursor = 'grabbing';
      el.style.zIndex = '1700';
      startX = e.clientX; startY = e.clientY;
      origLeft = parseInt(el.style.left) || 0;
      origTop = parseInt(el.style.top) || 0;
      el.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    el.addEventListener('pointermove', function (e) {
      if (!isDragging) return;
      el.style.left = (origLeft + e.clientX - startX) + 'px';
      el.style.top = (origTop + e.clientY - startY) + 'px';
    });
    el.addEventListener('pointerup', function () {
      if (!isDragging) return;
      isDragging = false;
      el.style.cursor = 'grab';
      el.style.zIndex = '1600';
      self.saveStickyNotes();
    });
  },

  deleteStickyNote(id) {
    const elId = 'sticky-' + id;
    const el = document.getElementById(elId);
    if (el) {
      // .deleting 클래스를 추가하여 saveStickyNotes에서 이 요소가 저장되는 것을 방지
      el.classList.add('deleting');
      el.style.transition = 'transform 0.2s, opacity 0.2s';
      el.style.transform = (el.style.transform || '') + ' scale(0)';
      el.style.opacity = '0';
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220);
    }
    // id를 문자열로 명확히 비교하여 정확한 필터링 수행 (note- 프리픽스 대응)
    const idStr = String(id);
    this.todoItems = (this.todoItems || []).filter(function (t) { return String(t.id) !== idStr; });
    this.saveData(); // localStorage.setItem 및 클라우드 동기화 통합 호출
  },

  showMemoSelector(e) {
    const menu = document.getElementById('memo-selector-menu');
    if (!menu) return;

    const rect = e.target.getBoundingClientRect();
    menu.style.left = rect.left + 'px';
    menu.style.top = (rect.bottom + 10) + 'px';
    menu.classList.add('active');

    // 바깥쪽 클릭 시 닫기
    const closeMenu = (ev) => {
      if (!menu.contains(ev.target)) {
        menu.classList.remove('active');
        document.removeEventListener('mousedown', closeMenu);
      }
    };
    setTimeout(() => {
      document.addEventListener('mousedown', closeMenu);
    }, 100);
  },

  hideMemoSelector() {
    const menu = document.getElementById('memo-selector-menu');
    if (menu) menu.classList.remove('active');
  },

  saveStickyNotes() {
    var layer = document.getElementById('sticky-notes-layer');
    if (!layer) return;
    var palette = [
      { bg: '#ffeb3b', text: '#5d4a00' },
      { bg: '#fce4ec', text: '#880e4f' },
      { bg: '#e8f5e9', text: '#1b5e20' },
      { bg: '#e3f2fd', text: '#0d47a1' },
      { bg: '#f3e5f5', text: '#4a148c' },
      { bg: '#fff3e0', text: '#bf360c' },
      { bg: '#e0f7fa', text: '#006064' },
      { bg: '#fbe9e7', text: '#bf360c' },
    ];
    var notes = [];
    var items = this.todoItems || [];
    var self = this; // self 정의 추가
    layer.querySelectorAll('.sticky-note-item:not(.deleting)').forEach(function (el) {
      var idStr = el.id.replace('sticky-', '');
      var editArea = el.querySelector('textarea');
      var view = editArea ? editArea.getAttribute('data-note-view') : 'diary';
      var date = editArea ? editArea.getAttribute('data-note-date') : self.getFormattedDate(self.currentViewDate || new Date());

      var existing = items.find(t => String(t.id) === idStr);
      var rot = parseFloat((el.style.transform || '').replace('rotate(', '').replace('deg)', '')) || 0;
      notes.push({
        id: idStr.match(/^\d+$/) ? parseInt(idStr) : idStr, // 숫자면 숫자로, 아니면 문자열로 유지
        text: editArea ? editArea.value : '',
        x: parseInt(el.style.left) || 0,
        y: parseInt(el.style.top) || 0,
        w: parseInt(el.style.width) || 170,
        h: parseInt(el.style.height) || 170,
        rotate: rot,
        colorIdx: existing ? (existing.colorIdx || 0) : Math.floor(Math.random() * palette.length),
        view: view,
        date: date,
        textColor: editArea ? editArea.style.color : '', // 색상 저장
        bgColor: el.style.backgroundColor || '',       // 배경색 저장
        memoType: parseInt(el.getAttribute('data-memo-type')) || 0, // 타입 저장
        done: false,
      });
    });

    const activeTabs = document.querySelectorAll('.index-tab.active');
    const activeTargets = Array.from(activeTabs).map(tab => tab.dataset.target);
    const currentDate = this.getFormattedDate(this.currentViewDate || new Date());

    const otherContextNotes = items.filter(item => {
      const itemDate = item.date || currentDate;
      const itemView = item.view || 'diary';
      // 현재 날짜가 아니거나, 현재 활성화된 뷰에 속하지 않는 노트들을 보존
      return itemDate !== currentDate || !activeTargets.includes(itemView);
    });

    this.todoItems = [...notes, ...otherContextNotes];

    // 중복 ID 제거 (가장 최근 데이터 유지)
    const seenIds = new Set();
    this.todoItems = this.todoItems.filter(item => {
      if (!item.id || seenIds.has(String(item.id))) return false;
      seenIds.add(String(item.id));
      return true;
    });

    this.saveData(); // localStorage.setItem 및 클라우드 동기화 통합 호출
  },

  createStickyNote(data) {
    const palette = [
      { bg: '#fdf2f2', text: '#a35d5d' }, // 파스텔 로즈
      { bg: '#f0f4ff', text: '#5d6fa3' }, // 파스텔 블루
      { bg: '#f2fdf2', text: '#5da35d' }, // 파스텔 민트
      { bg: '#fffaf0', text: '#a38a5d' }, // 파스텔 아이보리
      { bg: '#f7f0ff', text: '#7d5da3' }, // 파스텔 라벤더
      { bg: '#fff0f5', text: '#a35d82' }, // 파스텔 핑크
      { bg: '#f0ffff', text: '#5da3a3' }, // 파스텔 시안
      { bg: '#fafafa', text: '#555555' }, // 파스텔 그레이
    ];
    const layer = document.getElementById('sticky-notes-layer');
    if (!layer) return;

    const id = (data && data.id && data.id !== 'undefined') ? data.id : ('note-' + Date.now() + '-' + Math.floor(Math.random() * 1000000));
    const colorIdx = (data && data.colorIdx !== undefined) ? data.colorIdx : Math.floor(Math.random() * palette.length);
    const color = palette[colorIdx];

    const activeTab = document.querySelector('.index-tab.active');
    const currentView = activeTab ? activeTab.dataset.target : 'diary';
    const currentDate = this.getFormattedDate(this.currentViewDate || new Date());

    const noteView = data ? (data.view || currentView) : currentView;
    const noteDate = data ? (data.date || currentDate) : currentDate;

    const defW = data && data.w ? data.w : 170;
    const defH = data && data.h ? data.h : 170;

    const centerX = (window.innerWidth / 2) - (defW / 2);
    const centerY = (window.innerHeight / 2) - (defH / 2);

    const defX = (data && data.x !== undefined) ? data.x : centerX + (Math.random() * 60 - 30);
    const defY = (data && data.y !== undefined) ? data.y : centerY + (Math.random() * 60 - 30);
    const rotate = (data && data.rotate !== undefined) ? data.rotate : (Math.random() * 8 - 4).toFixed(1);
    const text = data ? (data.text || '') : '';

    const note = document.createElement('div');
    note.id = 'sticky-' + id;
    const memoType = data ? (data.memoType || 0) : 0;
    note.className = 'sticky-note-item' + (memoType > 0 ? ' memo-type-' + memoType : '');
    note.setAttribute('data-memo-type', memoType);

    const stylesArr = [
      'position:absolute', `left:${defX}px`, `top:${defY}px`, `width:${defW}px`, `height:${defH}px`,
      `transform:rotate(${rotate}deg)`, 'z-index:1600', 'pointer-events:all', 'cursor:grab',
      'display:flex', 'flex-direction:column', "font-family:'Nanum Pen Script',cursive",
      'user-select:none', 'transition:box-shadow 0.15s, transform 0.2s', 'padding:30px 15px 15px 15px',
      'box-sizing:border-box', 'container-type:inline-size', 'overflow:visible', 'touch-action:none'
    ];

    if (memoType === 0) {
      stylesArr.push(`background:${data && data.bgColor ? data.bgColor : color.bg}`);
      stylesArr.push('box-shadow:-4px 6px 14px rgba(0,0,0,0.22), -1px 2px 4px rgba(0,0,0,0.1)');
    }

    note.style.cssText = stylesArr.join(';');

    note.innerHTML = `
      <div class="sticky-paper" style="position:absolute;top:0;left:0;width:100%;height:100%;display:flex;flex-direction:column;pointer-events:none;">
        <div class="sticky-drag-handle" style="height:35px;width:100%;pointer-events:none;"></div>
        <textarea data-note-id="${id}" data-color-idx="${colorIdx}" data-note-view="${noteView}" data-note-date="${noteDate}"
          style="flex:1;padding:0 15px 15px 15px;font-size:12cqw;line-height:1.4;color:${data && data.textColor ? data.textColor : color.text};outline:none;border:none;background:transparent;resize:none;width:100%;height:100%;cursor:text;font-family:inherit;z-index:1;pointer-events:all;touch-action:pan-y;"
          onfocus="this.closest('.sticky-note-item').style.zIndex='1700';"
          onblur="if(window.UI){window.UI.saveStickyNotes();}"
        ></textarea>
      </div>
      <div class="sticky-menu-toggle" style="position:absolute;top:0;right:0;width:55px;height:26px;z-index:15;cursor:pointer;"
        onclick="var btns=this.querySelectorAll('button'); var isHidden=btns[0].style.opacity==='0' || btns[0].style.opacity===''; if(isHidden){ this.querySelector('i').style.opacity='0'; } else { this.querySelector('i').style.opacity='0.2'; } btns.forEach(b=>{b.style.opacity=isHidden?'0.4':'0'; b.style.pointerEvents=isHidden?'auto':'none';})">
        <i class="fas fa-ellipsis-h" style="position:absolute;top:10px;right:10px;font-size:10px;color:${color.text};opacity:0.2;pointer-events:none;transition:0.2s;"></i>
        <button class="sticky-btn-checklist" onclick="event.stopPropagation(); if(window.UI){window.UI.insertStickyChecklist('${id}')}"
          style="position:absolute;top:6px;right:32px;background:none;border:none;color:${data && data.textColor ? data.textColor : color.text};font-size:0.85rem;cursor:pointer;opacity:0;pointer-events:none;padding:2px;line-height:1;transition:0.2s;"
          onmouseover="this.style.opacity='0.8'" onmouseout="this.style.opacity='0.4'" title="체크리스트 추가"><i class="fas fa-check-square"></i></button>
        <button onclick="event.stopPropagation(); if(window.UI){window.UI.deleteStickyNote('${id}')}"
          style="position:absolute;top:6px;right:6px;background:none;border:none;color:${data && data.textColor ? data.textColor : color.text};font-size:0.85rem;cursor:pointer;opacity:0;pointer-events:none;padding:2px;line-height:1;transition:0.2s;"
          onmouseover="this.style.opacity='0.8'" onmouseout="this.style.opacity='0.4'" title="메모지 삭제"><i class="fas fa-times"></i></button>
      </div>
      <div class="sticky-resizer" style="position:absolute;bottom:0;right:0;width:24px;height:24px;cursor:nwse-resize;z-index:20;">
        <svg style="position:absolute;bottom:6px;right:6px;width:10px;height:10px;opacity:0.2;" viewBox="0 0 100 100"><path d="M100,0 L100,100 L0,100 Z" fill="${color.text}"/></svg>
      </div>`;

    note.querySelector('textarea').value = text;
    layer.appendChild(note);
    this._makeStickyDraggable(note, id);
    this._makeStickyResizable(note);
    this._setupStickyTextarea(note.querySelector('textarea'));

    if (!data) {
      this.saveStickyNotes();
      setTimeout(() => {
        const ed = note.querySelector('textarea');
        if (ed) ed.focus();
      }, 80);
    }
  },

  renderTodoList() {
    const layer = document.getElementById('sticky-notes-layer');
    if (!layer) return;

    // 다이어리 모달이 닫혀 있으면 레이어를 숨기고 렌더링 중단
    const modal = document.getElementById('diary-modal');
    if (modal && modal.classList.contains('hidden')) {
      layer.style.display = 'none';
      layer.innerHTML = '';
      return;
    }

    layer.style.display = 'block';
    layer.innerHTML = '';

    const activeTabs = document.querySelectorAll('.index-tab.active');
    const activeTargets = Array.from(activeTabs).map(tab => tab.dataset.target);
    if (activeTargets.length === 0) {
      activeTargets.push('diary'); // 활성 탭이 없을 경우 기본값
    }
    const currentDate = this.getFormattedDate(this.currentViewDate || new Date());

    var self = this;
    (this.todoItems || [])
      .filter(item => {
        // 현재 날짜와 활성화된 탭(들)에 해당하는 메모만 표시
        const itemDate = item.date || currentDate;
        const itemView = item.view || 'diary';
        return itemDate === currentDate && activeTargets.includes(itemView);
      })
      .forEach(function (item) { self.createStickyNote(item); });
  },

  // ======== 메모지 체크리스트 유틸 ========
  _setupStickyTextarea(textarea) {
    textarea.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        const cursorPosition = this.selectionStart;
        const textBeforeCursor = this.value.substring(0, cursorPosition);
        const lastLine = textBeforeCursor.split('\n').pop();

        if (lastLine.trim().startsWith('□') || lastLine.trim().startsWith('ㅁ')) {
          e.preventDefault();
          if (lastLine.trim() === '□' || lastLine.trim() === 'ㅁ') {
            const newText = this.value.substring(0, cursorPosition - lastLine.length) + '\n' + this.value.substring(this.selectionEnd);
            this.value = newText;
            this.selectionStart = this.selectionEnd = cursorPosition - lastLine.length + 1;
          } else {
            const insertText = '\n□ ';
            const newText = this.value.substring(0, cursorPosition) + insertText + this.value.substring(this.selectionEnd);
            this.value = newText;
            this.selectionStart = this.selectionEnd = cursorPosition + insertText.length;
          }
        }
      }
    });
  },

  insertStickyChecklist(id) {
    const el = document.getElementById('sticky-' + id);
    if (!el) return;
    const textarea = el.querySelector('textarea');
    if (!textarea) return;

    const cursorPosition = textarea.selectionStart;
    const textBeforeCursor = textarea.value.substring(0, cursorPosition);
    const textAfterCursor = textarea.value.substring(textarea.selectionEnd);
    const lastLine = textBeforeCursor.split('\n').pop();
    let insertStr = '';
    if (lastLine.trim() === '') {
      insertStr = '□ ';
    } else {
      insertStr = '\n□ ';
    }

    textarea.value = textBeforeCursor + insertStr + textAfterCursor;
    textarea.selectionStart = textarea.selectionEnd = cursorPosition + insertStr.length;
    textarea.focus();
    this.saveStickyNotes();
  },

  addTodoItem() { },
  toggleTodoDone() { },

  // 모바일 주간 뷰: 7일 모두 하나의 가로 스크롤 뷰로 병합
  _setupMobileWeeklyMergedView() {
    if (document.body.classList.contains('weekly-mobile-merged')) return;

    const leftGrid = document.querySelector('#weekly-left-view .weekly-grid');
    const rightGrid = document.querySelector('#weekly-right-view .weekly-grid');
    if (!leftGrid || !rightGrid) return;

    // New Logic: Move Mon(1), Tue(2), Wed(3) from leftGrid to rightGrid
    // leftGrid children: [Planner, Mon, Tue, Wed] -> We want to move indices 1, 2, 3
    const colsToMove = Array.from(leftGrid.children).slice(1);
    const anchor = rightGrid.firstChild; // Thu column (or whatever is first)

    colsToMove.forEach(col => {
      col.setAttribute('data-moved-to-right', 'true');
      // Insert before the first child of rightGrid to maintain Mon, Tue, Wed, Thu... order
      rightGrid.insertBefore(col, anchor);
    });

    document.body.classList.add('weekly-mobile-merged');
  },

  _teardownMobileWeeklyMergedView() {
    if (!document.body.classList.contains('weekly-mobile-merged')) return;

    const leftGrid = document.querySelector('#weekly-left-view .weekly-grid');
    const movedCols = document.querySelectorAll('#weekly-right-view .weekly-col[data-moved-to-right]');

    movedCols.forEach(col => {
      col.removeAttribute('data-moved-to-right');
      leftGrid.appendChild(col); // Append back to leftGrid (after Planner)
    });

    document.body.classList.remove('weekly-mobile-merged');
  },

  switchView(targetName, noAnim = false) {
    // [Fix] 뷰를 전환하기 전에 현재 페이지에 그린 드로잉이나 입력한 텍스트를 저장합니다.
    // 이렇게 해야 다른 탭(운동, 가계부 등)으로 이동했다가 다시 다이어리로 돌아왔을 때 내용이 유지됩니다.
    if (this.saveCurrentSpread) this.saveCurrentSpread();
    this.saveData(); // 탭 전환 시 데이터 유실 방지를 위해 즉시 저장

    const indexTabs = document.querySelectorAll('.index-tab');
    // [Fix] AnimatePageTurn 중 복제된 페이지의 view까지 함께 조작되는 것을 방지하기 위해
    // 실제 페이지(.diary-page-left/right) 내부의 view-content만 선택하도록 셀렉터를 제한합니다.
    const leftSelector = '.diary-book-wrap > .diary-page-left';
    const rightSelector = '.diary-book-wrap > .diary-page-right';
    const viewContents = document.querySelectorAll(`${leftSelector} .view-content, ${rightSelector} .view-content`);

    const doSwitch = () => {
      // 1. 탭 활성 상태 업데이트
      indexTabs.forEach(t => t.classList.toggle('active', t.getAttribute('data-target') === targetName));

      // 2. 실제 페이지 내부의 모든 뷰 콘텐츠를 먼저 숨깁니다.
      viewContents.forEach(view => {
        view.classList.remove('active');
      });

      // [Fix] 뷰 전환 시 잔상(겹침) 문제를 해결하기 위해, 동적으로 내용이 채워지는
      // 컨테이너들을 명시적으로 비웁니다. 이렇게 하면 애니메이션이 실행되는 동안
      // 이전 뷰의 제목이나 내용이 새 뷰에 겹쳐 보이는 현상을 방지할 수 있습니다.
      const dynamicContainers = ['exercise-cal-left', 'finance-cal-left', 'activity-track-chart', 'activity-chart-labels', 'pr-list', 'finance-recent-list'];
      dynamicContainers.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = '';
      });
      // Chart.js 인스턴스가 남아있으면 메모리 누수 및 렌더링 오류를 유발할 수 있으므로 명시적으로 파괴합니다.
      if (window.Finance && window.Finance.financeChart) { window.Finance.financeChart.destroy(); window.Finance.financeChart = null; }

      // 3. 페이지 스타일을 기본(다이어리) 상태로 초기화합니다.
      //    'note' 뷰 등에서 변경된 스타일을 다른 뷰로 전환할 때 원래대로 되돌립니다.
      const leftPage = document.querySelector(leftSelector);
      const rightPage = document.querySelector(rightSelector);
      if (leftPage) leftPage.querySelectorAll('.diary-textarea').forEach(ta => ta.classList.remove('blank-page'));
      if (rightPage) rightPage.querySelectorAll('.diary-textarea').forEach(ta => ta.style.display = 'block');

      // 4. 선택한 탭에 해당하는 뷰만 표시하고, 필요한 경우 특정 스타일을 적용합니다.
      if (targetName === 'diary') {
        // '다이어리' 탭: 양쪽에 다이어리 뷰를 표시합니다.
        document.querySelectorAll(`${leftSelector} .view-diary, ${rightSelector} .view-diary`).forEach(view => {
          view.classList.add('active');
        });
      } else if (targetName === 'note') {
        // '노트' 탭: 왼쪽은 다이어리(배경용), 오른쪽은 노트 뷰를 표시합니다.
        const leftDiaryView = document.querySelector(`${leftSelector} .view-diary`);
        const rightNoteView = document.querySelector(`${rightSelector} .view-note`);
        if (leftDiaryView) { leftDiaryView.classList.add('active'); }
        if (rightNoteView) { rightNoteView.classList.add('active'); }

        // '노트' 탭 전용 스타일을 적용하여 빈 페이지처럼 보이게 합니다.
        if (rightPage) {
          rightPage.querySelectorAll('.diary-textarea').forEach(ta => ta.style.display = 'none');
        }
        if (leftPage) {
          leftPage.querySelectorAll('.diary-textarea').forEach(ta => ta.classList.add('blank-page'));
        }
      } else if (targetName === 'exercise' || targetName === 'finance') {
        // [Fix] 운동/가계부 탭: 양쪽에 해당 기능의 뷰를 명시적으로 활성화합니다. (왼쪽: 캘린더, 오른쪽: 대시보드)
        const leftView = document.querySelector(`${leftSelector} .view-${targetName}`);
        const rightView = document.querySelector(`${rightSelector} .view-${targetName}`);
        if (leftView) leftView.classList.add('active');
        if (rightView) rightView.classList.add('active');
      } else {
        // 그 외 모든 뷰(주간, 월간, 플래너 등)는 양쪽 페이지에 해당 뷰를 표시합니다.
        document.querySelectorAll(`${leftSelector} .view-${targetName}, ${rightSelector} .view-${targetName}`).forEach(view => {
          view.classList.add('active');
        });
      }

      if (targetName === 'event') this.updatePlannerDate(this.currentViewDate || new Date());

      // 다른 탭으로 넘어가기 전 Weekly 데이터 저장 (렌더링 전에 호출해야 함)
      if (window.Weekly) window.Weekly.saveData();

      // 모바일 주간 병합 뷰 해제 (다른 탭으로 전환 시)
      if (document.body.classList.contains('weekly-mobile-merged')) {
        this._teardownMobileWeeklyMergedView();
      }

      if (targetName === 'weekly' && window.Calendar) {
        // [Sync] 3D 페이지 전환 시 올바른 캡쳐를 위해 동기적으로 렌더링
        window.Calendar.renderWeekly();
        if (window.Weekly) window.Weekly.applyData();
        // 모바일: 7일 모두 한 화면에 표시
        if (document.body.classList.contains('is-mobile')) {
          this._setupMobileWeeklyMergedView();
        }
      }

      // 리랜더링 시 스티커 노트도 해당 뷰의 것만 보여주도록 갱신
      this.renderTodoList();

      // Reset spread index when switching tabs
      this.currentPageIndex = 0;
      if (document.body.classList.contains('is-mobile')) {
        const wrap = document.querySelector('.diary-book-wrap');
        if (wrap) wrap.scrollLeft = 0;
      }

      if (targetName === 'exercise' || targetName === 'finance') {
        // Truncate diaryPages to just the single spread (Calendar/Dashboard)
        if (this.diaryPages && this.diaryPages.length > 1) {
          this.diaryPages = this.diaryPages.slice(0, 1);
        }
        this.loadSpread(0);
      }

      // Update charts/dashboards
      if (targetName === 'exercise' && window.Exercise) {
        // 운동 탭: 캘린더와 대시보드를 순차적으로 렌더링합니다.
        if (window.Exercise.renderCalendar) window.Exercise.renderCalendar();
        if (window.Exercise.updateDashboard) window.Exercise.updateDashboard();
      }
      if (targetName === 'finance' && window.Finance) {
        // 가계부 탭: updateDashboard가 내부적으로 캘린더 렌더링을 호출하므로 한 번만 호출합니다.
        if (window.Finance.updateDashboard) window.Finance.updateDashboard();
      }

      // Load specific drawing for the newly switched tab
      if (typeof this.loadCanvasForTab === 'function') {
        this.loadCanvasForTab(targetName);
      }

      // Update navigation buttons based on current view
      if (this.updateNavButtons) this.updateNavButtons();
    };

    // Calculate animation direction based on tab position
    let animDirection = 'right-to-left'; // default
    const targetTabEl = Array.from(indexTabs).find(t => t.getAttribute('data-target') === targetName);
    if (targetTabEl) {
      const parent = targetTabEl.closest('.diary-index-tabs');
      if (parent && parent.classList.contains('index-left')) {
        animDirection = 'left-to-right';
      }
    }

    // If noAnim is true OR currently animating, skip animation
    if (noAnim || this.isAnimating) {
      doSwitch();
    } else {
      // Apply calculated page turn animation.
      this.animatePageTurn(animDirection, doSwitch);
    }
  },

  setupEventListeners() {
    const leftPage = document.querySelector('.diary-page-left');
    const rightPage = document.querySelector('.diary-page-right');
    if (leftPage) {
      leftPage.addEventListener('click', () => { this._lastClickedSide = 'left'; });
    }
    if (rightPage) {
      rightPage.addEventListener('click', () => { this._lastClickedSide = 'right'; });
    }

    const deskDiary = document.getElementById('desk-diary');
    const eventEditorWindow = document.getElementById('event-editor-window');
    const btnEqClose = document.querySelector('.btn-eq-close');
    const btnEqSave = document.querySelector('.btn-eq-save');
    const btnEqDelete = document.querySelector('.btn-eq-delete');

    if (deskDiary) {
      deskDiary.onclick = (e) => {
        e.stopPropagation();

        if (deskDiary.classList.contains('is-open')) {
          const today = new Date();
          const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;
          this.openDiaryModal({
            title: "",
            body: "",
            date: dateStr
          });
        } else {
          deskDiary.classList.add('is-open');
        }
      };
    }

    const closeBtn = document.querySelector('.btn-close-action');
    if (closeBtn) closeBtn.onclick = () => this.closeModal();
    const saveBtn = document.querySelector('.btn-save-action');
    if (saveBtn) saveBtn.onclick = () => this.saveDiary();
    const deleteBtn = document.querySelector('.btn-delete-action');
    if (deleteBtn) deleteBtn.onclick = () => {
      // 현재 활성 탭 확인 후 적절한 삭제 함수 호출
      const activeTab = document.querySelector('.index-tab.active');
      const currentView = activeTab ? activeTab.dataset.target : 'diary';
      if (currentView === 'exercise' && window.Exercise) {
        window.Exercise.deleteExercise();
      } else {
        this.deleteDiary();
      }
    };


    const indexTabs = document.querySelectorAll('.index-tab');
    indexTabs.forEach(tab => {
      tab.onclick = () => {
        const targetName = tab.getAttribute('data-target');
        this.switchView(targetName);
      };
    });

    const btnEventAdd = document.querySelector('.btn-event-quick-add');
    if (btnEventAdd) {
      btnEventAdd.onclick = () => this.showEventQuickEditor();
    }

    const todoBtn = document.getElementById('tool-todo');
    if (todoBtn) {
      let longPressTimer;
      let isLongPress = false;
      const startTimer = (e) => {
        isLongPress = false;
        longPressTimer = setTimeout(() => {
          isLongPress = true;
          this.showMemoSelector(e);
        }, 500);
      };
      const clearTimer = () => {
        clearTimeout(longPressTimer);
      };

      todoBtn.style.touchAction = 'none'; // Prevent scrolling on this button
      todoBtn.addEventListener('mousedown', startTimer);
      todoBtn.addEventListener('touchstart', (e) => {
        if (e.cancelable) e.preventDefault();
        startTimer(e);
      }, { passive: false });
      todoBtn.addEventListener('mouseup', clearTimer);
      todoBtn.addEventListener('mouseleave', clearTimer);
      todoBtn.addEventListener('touchend', clearTimer);

      // 클릭 시에는 기본 0번 타입 생성 (롱 프레스가 아닐 때만)
      todoBtn.onclick = (e) => {
        e.stopPropagation();
        if (isLongPress) return;
        this.createStickyNote({ memoType: 0 });
      };
    }

    if (btnEqClose) {
      btnEqClose.onclick = () => eventEditorWindow.classList.add('hidden');
    }

    if (btnEqSave) {
      btnEqSave.onclick = () => {
        const id = document.getElementById('eq-id').value;
        const startDate = document.getElementById('eq-start-date').value;
        const endDate = document.getElementById('eq-end-date').value;
        const startTimeStr = document.getElementById('eq-start-time').value;
        const endTimeStr = document.getElementById('eq-end-time').value;
        const titleStr = document.getElementById('eq-title').value.trim();
        const typeStr = document.getElementById('eq-type').value;
        if (!titleStr) {
          alert('일정내용을 입력해주세요!');
          return;
        }

        if (!startDate || !endDate) {
          alert('날짜를 입력해주세요!');
          return;
        }

        const fullTimeRange = `${startTimeStr}-${endTimeStr}`;

        const parsedStartDate = new Date(startDate);
        this.updatePlannerDate(parsedStartDate);

        if (id) {
          const idx = this.events.findIndex(e => e.id == id);
          if (idx !== -1) {
            this.events[idx] = { id, startDate, endDate, time: fullTimeRange, title: titleStr, type: typeStr };
          }
        } else {
          const newId = Date.now();
          this.events.push({ id: newId, startDate, endDate, time: fullTimeRange, title: titleStr, type: typeStr });
        }

        this.saveData(); // 일정 저장 후 데이터 동기화

        // 캘린더 화면 갱신
        if (window.Calendar) {
          window.Calendar.render();
          window.Calendar.renderDiaryCalendars();
        }
        this.fillPlannerEvents();


        document.getElementById('eq-title').value = '';
        eventEditorWindow.classList.add('hidden');
      };
    }


    if (btnEqDelete) {
      btnEqDelete.onclick = () => {
        const idInput = document.getElementById('eq-id');
        const id = idInput ? idInput.value : null;
        if (!id) return;
        if (confirm('이 일정을 삭제하시겠습니까?')) {
          this.deleteEvent(id);
          eventEditorWindow.classList.add('hidden');
        }
      };
    }


    const btnPostitWrite = document.querySelector('.btn-postit-write');
    const btnPostitSave = document.querySelector('.btn-postit-save');
    const todoEditorArea = document.querySelector('.postit-note.postit-edit');
    const todoBoardLeft = document.querySelector('.todo-board-left');
    const postitTextarea = document.querySelector('.postit-textarea');
    if (btnPostitWrite) {
      btnPostitWrite.onclick = () => {
        if (todoEditorArea.style.display === 'none') {
          todoEditorArea.style.display = 'flex';
          todoBoardLeft.style.display = 'none';
          postitTextarea.focus();
        } else {
          todoEditorArea.style.display = 'none';
          todoBoardLeft.style.display = 'flex';
        }
      };
    }

    const pastelColors = ['#fdf68a', '#ffb7b2', '#b5ead7', '#e2f0cb', '#c7ceea'];

    const setupChecklistTextarea = (textarea) => {
      textarea.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          const cursorPosition = this.selectionStart;
          const textBeforeCursor = this.value.substring(0, cursorPosition);
          const lastLine = textBeforeCursor.split('\n').pop();

          if (lastLine.trim().startsWith('□') || lastLine.trim().startsWith('ㅁ')) {
            e.preventDefault();

            if (lastLine.trim() === '□' || lastLine.trim() === 'ㅁ') {
              const newText = this.value.substring(0, cursorPosition - lastLine.length) + '\n' + this.value.substring(this.selectionEnd);
              this.value = newText;
              this.selectionStart = this.selectionEnd = cursorPosition - lastLine.length + 1;
            } else {
              const insertText = '\n□ ';
              const newText = this.value.substring(0, cursorPosition) + insertText + this.value.substring(this.selectionEnd);
              this.value = newText;
              this.selectionStart = this.selectionEnd = cursorPosition + insertText.length;
            }
          }
        }
      });
    };

    const insertChecklistText = (textarea) => {
      const cursorPosition = textarea.selectionStart;
      const textBeforeCursor = textarea.value.substring(0, cursorPosition);
      const textAfterCursor = textarea.value.substring(textarea.selectionEnd);
      const lastLine = textBeforeCursor.split('\n').pop();
      let insertStr = '';
      if (lastLine.trim() === '') {
        insertStr = '□ ';
      } else {
        insertStr = '\n□ ';
      }

      textarea.value = textBeforeCursor + insertStr + textAfterCursor;
      textarea.selectionStart = textarea.selectionEnd = cursorPosition + insertStr.length;
      textarea.focus();
    };

    if (postitTextarea) {
      setupChecklistTextarea(postitTextarea);
      // selector 수정: .postit-edit 안의 .btn-postit-checklist
      const btnChecklistMain = document.querySelector('.postit-edit .btn-postit-checklist');
      if (btnChecklistMain) {
        btnChecklistMain.onclick = (e) => {
          e.preventDefault();
          insertChecklistText(postitTextarea);
        };
      }
    }

    this.setupTodoSync();

    // btnPlannerPrev, btnPlannerNext were removed due to index.html changes integrating with main buttons
    // The previous code block handling them here is cleanly removed since the functionality moved to btnPrev/btnNext.

    window.onclick = (e) => {
      const modal = document.getElementById('diary-modal');
      const openContainer = document.querySelector('.diary-open-container');

      // 모바일에서 diary-open-container가 화면을 덮으므로, 해당 컨테이너의 빈 공간 클릭 시에도 모달이 닫히도록 처리
      if (e.target === modal || e.target === openContainer) {
        this.closeModal();
      }

      if (deskDiary && !deskDiary.contains(e.target)) {
        deskDiary.classList.remove('is-open');
      }
    };
  },

  // [] 텍스트를 실제 체크박스 HTML로 변환해 표시
  renderPostitContent(contentDiv, text) {
    // <br>과 특수문자 디코딩 후 줄별로 처리
    const lines = text.split('\n');
    const html = lines.map(line => {
      // [] 또는 [x] 패턴 체크리스트
      const checkMatch = line.match(/^(\[( |x)?\])(.*)$/);
      if (checkMatch) {
        const checked = checkMatch[2] === 'x';
        const lineText = checkMatch[3].trim();
        return `<label class="postit-check-item" style="display:flex;align-items:center;gap:6px;cursor:pointer;margin:2px 0;">
          <input type="checkbox" class="postit-checkbox" ${checked ? 'checked' : ''} style="width:14px;height:14px;accent-color:#5d4a3e;cursor:pointer;">
          <span style="${checked ? 'text-decoration:line-through;color:#aaa;' : ''}">${lineText}</span>
        </label>`;
      }
      return `<span style="display:block;">${line}</span>`;
    }).join('');
    contentDiv.innerHTML = html;

    // 체크박스 클릭 시 상태 토글 (텍스트 취소선)
    contentDiv.querySelectorAll('.postit-checkbox').forEach(cb => {
      cb.addEventListener('change', () => {
        const span = cb.nextElementSibling;
        if (span) span.style.textDecoration = cb.checked ? 'line-through' : 'none';
        if (span) span.style.color = cb.checked ? '#aaa' : '';
      });
    });
  },

  // 포스트잇을 자유롭게 드래그 이동 가능하게 설정
  makeDraggable(el) {
    let startX, startY, origLeft, origTop;
    let isDragging = false;

    const onPointerDown = (e) => {
      // 버튼, input, textarea, label 클릭 시 드래그 무시
      if (e.target.closest('button, input, textarea, label, a')) return;
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      const rect = el.getBoundingClientRect();
      const parent = el.parentElement.getBoundingClientRect();
      origLeft = rect.left - parent.left;
      origTop = rect.top - parent.top;

      el.style.position = 'absolute';
      el.style.left = origLeft + 'px';
      el.style.top = origTop + 'px';
      el.style.margin = '0';
      el.style.zIndex = '999';
      el.setPointerCapture(e.pointerId);
      e.preventDefault();
      e.stopPropagation();
    };

    const onPointerMove = (e) => {
      if (!isDragging) return;
      if (e.cancelable) e.preventDefault();
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      el.style.left = (origLeft + dx) + 'px';
      el.style.top = (origTop + dy) + 'px';
    };

    const onPointerUp = () => {
      isDragging = false;
      el.style.zIndex = '';
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
  },

  addPostitActions(postit) {
    const contentDiv = postit.querySelector('.postit-content');
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'postit-actions';
    const btnChecklist = document.createElement('button');
    btnChecklist.className = 'btn-postit-action action-checklist';
    btnChecklist.innerHTML = '<i class="fas fa-check-square"></i>';
    btnChecklist.title = '체크리스트 추가';
    btnChecklist.style.display = 'none';
    const btnEdit = document.createElement('button');
    btnEdit.className = 'btn-postit-action action-edit';
    btnEdit.innerHTML = '<i class="fas fa-edit"></i>';
    btnEdit.title = '수정';
    const btnDelete = document.createElement('button');
    btnDelete.className = 'btn-postit-action action-delete';
    btnDelete.innerHTML = '<i class="fas fa-trash"></i>';
    btnDelete.title = '삭제';
    actionsDiv.appendChild(btnChecklist);
    actionsDiv.appendChild(btnEdit);
    actionsDiv.appendChild(btnDelete);
    const editArea = document.createElement('textarea');
    editArea.className = 'postit-edit-textarea';
    postit.appendChild(actionsDiv);
    postit.appendChild(editArea);
    btnDelete.onclick = (e) => {
      e.stopPropagation();
      if (confirm('이 메모를 삭제하시겠습니까?')) {
        postit.remove();
      }
    };
    btnEdit.onclick = (e) => {
      e.stopPropagation();
      if (editArea.style.display === 'block') {
        let newText = editArea.value.trim();
        if (!newText) {
          postit.remove();
          return;
        }
        // [] 텍스트를 체크박스로 렌더링
        this.renderPostitContent(contentDiv, newText);
        editArea.style.display = 'none';
        contentDiv.style.display = 'block';
        btnEdit.innerHTML = '<i class="fas fa-edit"></i>';
        btnChecklist.style.display = 'none';
      } else {
        // 현재 contentDiv에서 텍스트 형태로 복원
        let origText = '';
        contentDiv.querySelectorAll('label.postit-check-item, span').forEach(el => {
          const cb = el.querySelector('input[type=checkbox]');
          if (cb) {
            const checked = cb.checked ? '[x]' : '[]';
            const span = cb.nextElementSibling;
            origText += checked + ' ' + (span ? span.textContent : '') + '\n';
          } else {
            origText += el.textContent + '\n';
          }
        });
        if (!origText.trim()) {
          // fallback: innerHTML 방식
          origText = contentDiv.innerHTML.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
        }
        editArea.value = origText.replace(/\n+$/, '');
        contentDiv.style.display = 'none';
        editArea.style.display = 'block';
        editArea.focus();
        btnEdit.innerHTML = '<i class="fas fa-check"></i>';
        btnChecklist.style.display = 'inline-block';
      }
    };
    btnChecklist.onclick = (e) => {
      e.stopPropagation();
      const cursorPosition = editArea.selectionStart;
      const textBefore = editArea.value.substring(0, cursorPosition);
      const textAfter = editArea.value.substring(editArea.selectionEnd);
      const lastLine = textBefore.split('\n').pop();
      let insertStr = lastLine.trim() === '' ? '[]' : '\n[]';
      editArea.value = textBefore + insertStr + textAfter;
      editArea.selectionStart = editArea.selectionEnd = cursorPosition + insertStr.length;
      editArea.focus();
    };
  },

  createTodoPostit(text, color) {
    const newPostit = document.createElement('div');
    newPostit.className = 'postit-note';
    newPostit.style.setProperty('--pin-color', color);
    const contentDiv = document.createElement('div');
    contentDiv.className = 'postit-content';
    newPostit.appendChild(contentDiv);
    // [] 텍스트를 체크박스로 렌더링
    this.renderPostitContent(contentDiv, text);
    this.makeDraggable(newPostit);
    this.addPostitActions(newPostit);
    return newPostit;
  },

  setupTodoSync() {
    const pastelColors = ['#fdf68a', '#ffb7b2', '#b5ead7', '#e2f0cb', '#c7ceea'];
    const todoBoardLeft = document.querySelector('.todo-board-left');
    const todoEditorArea = document.querySelector('.postit-note.postit-edit');
    const postitTextarea = document.querySelector('.postit-textarea');
    const btnPostitSave = document.querySelector('.btn-postit-save');

    document.querySelectorAll('.todo-board .postit-note').forEach(p => {
      p.style.setProperty('--pin-color', pastelColors[Math.floor(Math.random() * pastelColors.length)]);
      this.makeDraggable(p);
      this.addPostitActions(p);
    });

    if (btnPostitSave) {
      btnPostitSave.onclick = () => {
        const text = postitTextarea ? postitTextarea.value.trim() : '';
        if (text && todoBoardLeft) {
          const randomColor = pastelColors[Math.floor(Math.random() * pastelColors.length)];
          const newPostit = this.createTodoPostit(text, randomColor);
          todoBoardLeft.insertBefore(newPostit, todoBoardLeft.firstChild);
          if (postitTextarea) postitTextarea.value = '';
          if (todoEditorArea) todoEditorArea.style.display = 'none';
          if (todoBoardLeft) todoBoardLeft.style.display = 'flex';
        }
      };
    }

    const btnAddCat = document.getElementById('btn-add-category');
    if (btnAddCat) {
      btnAddCat.onclick = () => {
        const nameInput = document.getElementById('new-cat-name');
        const colorInput = document.getElementById('new-cat-color');
        const name = nameInput.value.trim();
        const color = colorInput.value;
        if (name) {
          this.addCategory(name, color);
          nameInput.value = '';
        } else {
          alert('항목 이름을 입력해주세요.');
        }
      };
    }
  },

  renderCategorySettings() {
    const list = document.getElementById('settings-category-list');
    const mList = document.getElementById('m-settings-category-list');

    [list, mList].forEach(targetList => {
      if (!targetList) return;
      targetList.innerHTML = '';
      this.categories.forEach(cat => {
        const item = document.createElement('div');
        item.style.display = 'flex';
        item.style.alignItems = 'center';
        item.style.gap = '10px';
        item.style.padding = '8px';
        item.style.background = targetList.id.startsWith('m-') ? 'rgba(255,255,255,0.05)' : '#f9f9f9';
        item.style.borderRadius = '6px';
        item.style.borderLeft = `4px solid ${cat.color}`;
        item.style.marginBottom = '5px';

        item.innerHTML = `
            <span style="flex: 1; font-size: 0.85rem; font-weight: 600; cursor: pointer; color: ${targetList.id.startsWith('m-') ? '#fff' : '#333'};" onclick="window.UI.renameCategory('${cat.id}')">${cat.name}</span>
            <input type="color" value="${cat.color}" style="width: 20px; height: 20px; border: none; padding: 0; background: none; cursor: pointer;" 
                   onchange="window.UI.updateCategoryColor('${cat.id}', this.value)">
            <button onclick="window.UI.deleteCategory('${cat.id}')" style="background: none; border: none; color: #ff7675; cursor: pointer; font-size: 0.8rem;">
              <i class="fas fa-trash-alt"></i>
            </button>
          `;
        targetList.appendChild(item);
      });
    });
  },

  updateCategoryDropdowns() {
    const eqType = document.getElementById('eq-type');
    if (!eqType) return;

    const currentVal = eqType.value;
    eqType.innerHTML = '';
    this.categories.forEach(cat => {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = cat.name;
      eqType.appendChild(opt);
    });
    if (this.categories.some(c => c.id === currentVal)) {
      eqType.value = currentVal;
    }
  },

  addCategory(name, color) {
    const id = 'type-' + Date.now();
    const className = 'custom-' + Date.now();
    this.categories.push({ id, name, color, class: className });
    this.saveData();
    this.renderCategorySettings();
    this.updateCategoryDropdowns();
    this.fillPlannerEvents();
  },

  updateCategoryColor(id, color) {
    const cat = this.categories.find(c => c.id === id);
    if (cat) {
      cat.color = color;
      this.saveData();
      this.renderCategorySettings();
      this.fillPlannerEvents();
    }
  },

  renameCategory(id) {
    const cat = this.categories.find(c => c.id === id);
    if (!cat) return;
    const newName = prompt("새 카테고리 이름을 입력하세요:", cat.name);
    if (newName && newName.trim()) {
      cat.name = newName.trim();
      this.saveData();
      this.renderCategorySettings();
      this.updateCategoryDropdowns();
      this.fillPlannerEvents();
    }
  },

  deleteCategory(id) {
    if (this.categories.length <= 1) {
      alert("최소 한 개의 카테고리는 남겨둬야 합니다.");
      return;
    }
    if (confirm("이 카테고리를 삭제하시겠습니까? 관련 일정도 색상이 기본값으로 변할 수 있습니다.")) {
      this.categories = this.categories.filter(c => c.id !== id);
      this.saveData();
      this.renderCategorySettings();
      this.updateCategoryDropdowns();
      this.fillPlannerEvents();
    }
  },
};

window.UI = UI;
document.addEventListener('DOMContentLoaded', () => UI.init());
