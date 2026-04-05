/*** Exercise Log Module*/
const Exercise = {

    // Stopwatch State
    swInterval: null,
    swSeconds: 0,
    isSwRunning: false,
    swStartTime: null,
    swBaseSeconds: 0,
    swTickStart: null,

    // Timer State
    tmInterval: null,
    tmTotalSeconds: 0,
    isTmRunning: false,
    alarmInterval: null,
    tmStartTime: null,
    tmInitialDuration: 0,
    tmEndTime: null,

    customTemplates: [],
    editingTemplateId: null,
    currentFilter: '',
    currentMetric: 'auto',

    activityIcons: {
        '러닝': 'fa-running',
        '웨이트': 'fa-dumbbell',
        '인터벌': 'fa-heartbeat',
        '걷기': 'fa-walking',
        '마이마운틴': 'fa-hiking',
        '수영': 'fa-swimmer',
        '사이클': 'fa-bicycle',
        'running': 'fa-running',
        'weight': 'fa-dumbbell',
        'walking': 'fa-walking',
        'swimming': 'fa-swimmer',
        'cycling': 'fa-bicycle'
    },

    activityUnitsMapping: {
        '러닝': ['km', 'pace', 'm'],
        '걷기': ['km', 'pace', 'm'],
        '등산': ['km', 'pace', 'm'],
        '마이마운틴': ['km', 'pace', 'm'],
        '사이클': ['km', 'pace', 'm'],
        '싸이클': ['km', 'pace', 'm'],
        '인터벌': ['km', 'pace', 'm'],
        '러닝(야외)': ['km', 'pace', 'm'],
        '러닝(머신)': ['km', 'pace', 'm'],
        '유산소': ['km', 'pace', 'm'],
        '헬스': ['kg', 'rep', 'set'],
        '웨이트': ['kg', 'rep', 'set'],
        'default': ['kg', 'rep', 'set']
    },

    init() {
        console.log("Exercise module initialized");
        this.ensureStructuredLogUI();
        this.cleanupEditorUI();
        this.setupEventListeners();
        this.setupToolCloseButtons();
        this.restoreStopwatchState();
        this.restoreTimerState();
        this.loadTemplates();
        this.setupStructuredLogEvents();
        this.updateDashboard();

        window.addEventListener('languageChanged', () => {
            this.renderCalendar();
            this.updateDashboard();
        });
    },

    ensureStructuredLogUI() {
        const editor = document.getElementById('exercise-editor-window');
        if (!editor) return;
        const toolContainer = editor.querySelector('.exe-tool-container');
        if (!toolContainer) return;

        // Ensure log container exists
        if (!document.getElementById('exercise-log-container')) {
            const container = document.createElement('div');
            container.id = 'exercise-log-container';
            container.style.marginTop = '10px';
            container.style.display = 'flex';
            container.style.flexDirection = 'column';
            container.style.gap = '5px'; // 간격 축소
            toolContainer.after(container);
        }

        // Ensure add button exists and is positioned before the save button
        const saveBtn = editor.querySelector('.btn-exe-save');
        let addBtn = editor.querySelector('.btn-add-exercise-to-log');
        if (!addBtn) {
            addBtn = document.createElement('button');
            addBtn.className = 'btn-add-exercise-to-log';
            addBtn.type = 'button';
        }
        addBtn.innerHTML = '<i class="fas fa-plus"></i> 운동 종목 추가';
        addBtn.style.alignSelf = '';

        // Simplified style for desktop (will be overridden on mobile by galaxy-mobile.css)
        addBtn.style.cssText = `
            padding: 0 15px;
            height: 36px;
            background: transparent;
            border: none;
            color: #bdc3c7;
            font-size: 0.85rem;
            font-weight: 400;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            margin: 35px auto 10px;
            border-bottom: 1px solid #eee;
        `;

        const logContainer = document.getElementById('exercise-log-container');
        let btnWrapper = editor.querySelector('.add-btn-wrapper');
        if (!btnWrapper) {
            btnWrapper = document.createElement('div');
            btnWrapper.className = 'add-btn-wrapper';
            btnWrapper.style.cssText = 'display: flex; justify-content: center; margin-top: 15px; width: 100%;';
            (logContainer || toolContainer).after(btnWrapper);
        }
        if (addBtn.parentElement !== btnWrapper) {
            btnWrapper.appendChild(addBtn);
        }
    },

    setupEventListeners() {
        const btnCloses = document.querySelectorAll('.btn-exe-close');
        btnCloses.forEach(btn => {
            btn.onclick = () => {
                const editor = document.getElementById('exercise-editor-window');
                if (editor) editor.classList.add('hidden');
                this.resetTools();
                document.getElementById('exe-title').value = '';
                document.getElementById('exe-body').innerHTML = '';
                document.getElementById('exe-id').value = '';

                // Close 시 세트 기록 컨테이너 및 템플릿 선택 초기화
                const container = document.getElementById('exercise-log-container');
                if (container) container.innerHTML = '';
                const templateSelect = document.getElementById('exe-template-select');
                if (templateSelect) templateSelect.value = '';
            };
        });

        const btnDelete = document.querySelector('.btn-exe-delete');
        if (btnDelete) btnDelete.onclick = () => this.deleteExercise();
        const btnSave = document.querySelector('.btn-exe-save');
        if (btnSave) btnSave.onclick = () => this.saveExercise();

        const btnSwToggle = document.getElementById('btn-sw-toggle');
        const btnSwReset = document.getElementById('btn-sw-reset');
        if (btnSwToggle) btnSwToggle.onclick = () => this.toggleStopwatch();
        if (btnSwReset) btnSwReset.onclick = () => this.resetStopwatch();

        const btnTmToggle = document.getElementById('btn-tm-toggle');
        const btnTmReset = document.getElementById('btn-tm-reset');
        if (btnTmToggle) btnTmToggle.onclick = () => this.toggleTimer();
        if (btnTmReset) btnTmReset.onclick = () => this.resetTimer();

        const templateSelect = document.getElementById('exe-template-select');
        if (templateSelect) templateSelect.onchange = (e) => this.applyTemplate(e.target.value);
        const btnAddTemplate = document.getElementById('btn-add-template');
        if (btnAddTemplate) btnAddTemplate.onclick = () => this.saveCurrentAsTemplate();
        const btnManage = document.getElementById('btn-manage-templates');
        if (btnManage) btnManage.onclick = () => this.renderTemplateManager();
        const btnCloseTM = document.getElementById('btn-close-tm');
        if (btnCloseTM) btnCloseTM.onclick = () => document.getElementById('template-manager-list').classList.add('hidden');

        const scrollArea = document.querySelector('.activity-buttons');
        if (scrollArea) {
            scrollArea.addEventListener('wheel', (e) => {
                if (e.deltaY !== 0) {
                    if (e.cancelable) e.preventDefault();
                    scrollArea.scrollLeft += e.deltaY;
                }
            }, { passive: false });
        }

        const startT = document.getElementById('exe-start-time');
        const endT = document.getElementById('exe-end-time');
        if (startT && endT) {
            const updateDur = () => {
                const [sH, sM] = startT.value.split(':').map(Number);
                const [eH, eM] = endT.value.split(':').map(Number);
                if (isNaN(sH) || isNaN(sM) || isNaN(eH) || isNaN(eM)) return;
                let diff = (eH * 60 + eM) - (sH * 60 + sM);
                if (diff < 0) diff += 1440;
                const h = String(Math.floor(diff / 60)).padStart(2, '0');
                const m = String(diff % 60).padStart(2, '0');
                const durInput = document.getElementById('exe-duration');
                const durDisplay = document.getElementById('exe-duration-display');
                if (durInput) durInput.value = `${h}:${m}`;
                if (durDisplay) durDisplay.textContent = `${h}:${m}`;
            };
            startT.onchange = updateDur;
            endT.onchange = updateDur;
        }

        const dashboardSearch = document.getElementById('exe-dashboard-search');
        if (dashboardSearch) {
            dashboardSearch.addEventListener('input', (e) => {
                this.currentFilter = e.target.value.toLowerCase();
                this.updateDashboard();
            });
        }

        // [REMOVED] The old auto-formatting for contenteditable is replaced by a structured UI.

        // 반응형 수정을위한 ResizeObserver 추가
        const chartContainer = document.getElementById('activity-track-chart');
        if (chartContainer) {
            const ro = new ResizeObserver(() => {
                if (chartContainer.offsetWidth > 0) {
                    this.renderGraph();
                }
            });
            ro.observe(chartContainer);
        }

        this.injectMetricSelector();
    },

    cleanupEditorUI() {
        const exeBody = document.getElementById('exe-body');
        if (exeBody) {
            const wrapper = exeBody.parentElement;
            if (wrapper) {
                // "Notes" 라고 적힌 레이블 제거
                const label = wrapper.querySelector('label[for="exe-body"]');
                if (label) {
                    label.remove();
                }
            }
            // 기존 감싸고 있던 박스의 스타일을 모두 제거하여 투명하게 만듦
            exeBody.style.height = 'auto';
            exeBody.style.background = 'transparent';
            exeBody.style.border = 'none';
            exeBody.style.borderRadius = '0';
            exeBody.style.padding = '0';
            exeBody.setAttribute('contenteditable', 'true');

            // Make #exe-body a flex container that grows to fill its parent (.eq-body)
            exeBody.style.display = 'block';
            exeBody.style.flex = '1';
            exeBody.style.height = 'auto';
            exeBody.style.overflowY = 'auto';
            exeBody.style.outline = 'none';
        }
    },

    updateExerciseBlockBorders() {
        const container = document.getElementById('exercise-log-container');
        if (!container) return;
        // This function's styling is now handled by inline styles during element creation.
    },

    setupStructuredLogEvents() {
        const editor = document.getElementById('exercise-editor-window');
        if (!editor) return;

        editor.addEventListener('click', (e) => {
            if (e.target.closest('.btn-add-exercise-to-log')) {
                this.addExerciseBlock();
            } else if (e.target.closest('.btn-remove-exercise')) {
                e.target.closest('.exercise-block').remove();
                this.updateSuperSetVisuals();
            } else if (e.target.closest('.btn-add-set')) {
                const setsList = e.target.closest('.exercise-sets-container').querySelector('.sets-list');
                this.addSetRow(setsList);
            } else if (e.target.closest('.btn-remove-set')) {
                const row = e.target.closest('.set-row');
                if (row) {
                    const setsList = row.parentElement;
                    row.remove();
                    this.updateSetNumbers(setsList);
                    this.updateSuperSetVisuals();
                }
            }

            // 운동 제목 입력칸을 포함한 헤더 영역 클릭 시 세트 목록 접기/펼치기
            // 운동 제목 입력칸을 포함한 헤더 영역 클릭 시 세트 목록 접기/펼치기
            // 단, 입력창이나 삭제 버튼, 세트 추가 버튼 등 내부 요소를 직접 클릭한 경우는 제외
            const headerContent = e.target.closest('.exercise-header-content');
            if (headerContent) {
                // 세트 목록 영역(.exercise-sets-container) 내부나 이전 기록창 내부 클릭 시 토글 방지
                if (e.target.closest('.exercise-sets-container') || e.target.closest('.exercise-prev-stats')) return;

                const block = headerContent.closest('.exercise-block');
                const setsContainer = block.querySelector('.exercise-sets-container');
                const statsDiv = block.querySelector('.exercise-prev-stats');
                const icon = headerContent.querySelector('.fa-chevron-down, .fa-chevron-up');

                if (setsContainer) {
                    const isOpening = setsContainer.style.display === 'none';
                    setsContainer.style.display = isOpening ? 'block' : 'none';
                    
                    // 이전 기록창도 선택적으로 함께 노출/숨김
                    if (statsDiv) {
                        if (isOpening && statsDiv.getAttribute('data-has-data') === 'true') {
                            statsDiv.style.display = 'block';
                        } else {
                            statsDiv.style.display = 'none';
                        }
                    }

                    if (icon) {
                        icon.className = isOpening ? 'fas fa-chevron-up' : 'fas fa-chevron-down';
                    }
                }
            }
        });
    },

    addSetRow(setsList) {
        const index = setsList.children.length + 1;
        const row = document.createElement('div');
        row.className = 'set-row';
        // Remove background box style, adjust padding for a cleaner look
        row.style.cssText = 'display: flex; align-items: center; gap: 8px; margin-bottom: 5px; padding: 4px 0;';

        row.innerHTML = `
            <span class="set-num" style="font-size: 0.8rem; font-weight: 700; color: #888; width: 22px; text-align: center; flex-shrink: 0;">${index}</span>
            <div style="display: flex; align-items: center; gap: 4px; flex: 1; min-width: 0;">
                <select class="set-type-select" style="flex: 1.4; min-width: 50px; border: 1px solid #ddd; background: #f8f9fa; padding: 0 5px; border-radius: 4px; font-size: 0.8rem; outline: none; height: 30px; color: #555;">
                    <option value="일반">일반</option>
                    <option value="웜업">웜업</option>
                    <option value="피라미드">피라미드</option>
                    <option value="탑세트">탑세트</option>
                    <option value="드랍세트">드랍세트</option>
                    <option value="슈퍼세트">슈퍼세트</option>
                </select>
                <input type="number" class="set-weight-input" placeholder="kg" style="flex: 1; min-width: 45px; border: 1px solid #ddd; background: #f8f9fa; padding: 0 5px; border-radius: 4px; font-size: 0.9rem; outline: none; text-align: center; height: 30px;">
                <input type="number" class="set-reps-input" placeholder="회" style="flex: 1; min-width: 45px; border: 1px solid #ddd; background: #f8f9fa; padding: 0 5px; border-radius: 4px; font-size: 0.9rem; outline: none; text-align: center; height: 30px;">
            </div>
            <button type="button" class="btn-remove-set" style="width: 30px; height: 30px; background: transparent; border: none; color: #6c757d; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 1.1rem; flex-shrink: 0;"><i class="fas fa-times"></i></button>
        `;
        setsList.appendChild(row);

        const typeSelect = row.querySelector('.set-type-select');
        if (typeSelect) {
            typeSelect.addEventListener('change', () => this.updateSuperSetVisuals());
        }

        const weightInput = row.querySelector('.set-weight-input');
        const repsInput = row.querySelector('.set-reps-input');

        if (weightInput && repsInput) {
            weightInput.focus();

            // Spacebar or Enter navigation from weight to reps
            weightInput.addEventListener('keydown', (e) => {
                if (e.key === ' ' || e.code === 'Space' || e.key === 'Enter' || e.keyCode === 13) {
                    e.preventDefault();
                    repsInput.focus();
                }
            });

            // Auto-focus to reps input after typing (Debounce)
            let debounceTimer;
            weightInput.addEventListener('input', () => {
                clearTimeout(debounceTimer);
                if (weightInput.value) {
                    // 숫자가 입력되고 0.4초 동안 추가 입력이 없으면 자동으로 횟수 칸으로 이동
                    debounceTimer = setTimeout(() => {
                        repsInput.focus();
                    }, 400);
                }
            });
            weightInput.addEventListener('blur', () => clearTimeout(debounceTimer));

            // Enter on reps to navigate to next set or add new set
            repsInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.keyCode === 13) {
                    e.preventDefault();
                    const nextRow = row.nextElementSibling;
                    if (nextRow && nextRow.classList.contains('set-row')) {
                        const nextWeight = nextRow.querySelector('.set-weight-input');
                        if (nextWeight) nextWeight.focus();
                    } else {
                        this.addSetRow(setsList);
                    }
                }
            });
        }
    },

    updateSetNumbers(setsList) {
        const rows = setsList.querySelectorAll('.set-row');
        rows.forEach((row, index) => {
            const numSpan = row.querySelector('.set-num');
            if (numSpan) numSpan.textContent = index + 1;
        });
    },

    updateSuperSetVisuals() {
        const container = document.getElementById('exercise-log-container');
        if (!container) return;

        const blocks = Array.from(container.querySelectorAll('.exercise-block'));
        
        blocks.forEach((block, index) => {
            const selects = block.querySelectorAll('.set-type-select');
            let hasSuperSet = false;
            selects.forEach(select => {
                if (select.value === '슈퍼세트') hasSuperSet = true;
            });

            const headerTop = block.querySelector('.exercise-header-top');
            if (!headerTop) return;

            // 기존 슈퍼세트 라벨 및 데코레이션 제거
            const oldLabel = block.querySelector('.superset-label');
            if (oldLabel) oldLabel.remove();
            const oldLink = block.querySelector('.superset-link-line');
            if (oldLink) oldLink.remove();

            if (hasSuperSet) {
                // 슈퍼세트 스타일 적용
                headerTop.style.borderLeft = '4px solid #f1c40f'; // Gold border
                headerTop.style.background = '#fffdf0'; // Very subtle gold tint
                headerTop.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';

                // 이전 블록 확인하여 연결 처리
                const prevBlock = blocks[index - 1];
                let prevHasSS = false;
                if (prevBlock) {
                    const prevSelects = prevBlock.querySelectorAll('.set-type-select');
                    prevSelects.forEach(s => { if (s.value === '슈퍼세트') prevHasSS = true; });
                }

                // 다음 블록 확인
                const nextBlock = blocks[index + 1];
                let nextHasSS = false;
                if (nextBlock) {
                    const nextSelects = nextBlock.querySelectorAll('.set-type-select');
                    nextSelects.forEach(s => { if (s.value === '슈퍼세트') nextHasSS = true; });
                }

                if (prevHasSS) {
                    block.style.marginTop = '-5px'; // 간격 축소
                    headerTop.style.borderTopLeftRadius = '4px'; 
                    headerTop.style.borderTopRightRadius = '4px';
                    
                    // 연결 선 추가
                    const linkLine = document.createElement('div');
                    linkLine.className = 'superset-link-line';
                    linkLine.style.cssText = 'position:absolute; top:-15px; left:0; width:4px; height:15px; background:#f1c40f; z-index:1;';
                    headerTop.appendChild(linkLine);
                } else {
                    block.style.marginTop = '0';
                    headerTop.style.borderTopLeftRadius = '12px';
                }
                
                if (nextHasSS) {
                    headerTop.style.borderBottomLeftRadius = '4px';
                    headerTop.style.borderBottomRightRadius = '4px';
                    headerTop.style.marginBottom = '2px';
                } else {
                    headerTop.style.borderBottomLeftRadius = '12px';
                }

                // "SUPER SET" 라벨 추가 (그룹의 첫 번째 블록에만)
                if (!prevHasSS) {
                    const label = document.createElement('div');
                    label.className = 'superset-label';
                    label.innerHTML = '<i class="fas fa-link" style="font-size:0.65rem; margin-right:3px;"></i> SUPER SET';
                    label.style.cssText = 'position:absolute; top:-20px; left:0; font-size:0.65rem; font-weight:800; color:#d4af37; letter-spacing:1px; font-family: "Outfit", sans-serif;';
                    headerTop.appendChild(label);
                }
            } else {
                // 기본 스타일 복원
                headerTop.style.borderLeft = '1px solid #eee';
                headerTop.style.background = '#f8f9fa';
                headerTop.style.borderTopLeftRadius = '12px';
                headerTop.style.borderBottomLeftRadius = '12px';
                block.style.marginTop = '0';
            }
        });
    },

    getPreviousStats(exerciseName) {
        if (!window.UI || !window.UI.events) return null;
        const currentDateStr = document.getElementById('exe-date').value;

        // 현재 날짜 이전의 기록 중 해당 운동이 포함된 가장 최근 기록 검색
        const history = window.UI.events
            .filter(e => e.type === 'exercise' && e.startDate < currentDateStr)
            .sort((a, b) => b.startDate.localeCompare(a.startDate));

        for (const ev of history) {
            if (!ev.description) continue;
            const blocks = ev.description.split('\n\n');
            for (const block of blocks) {
                const lines = block.split('\n');
                // 운동 이름 일치 확인
                if (lines[0].trim() === exerciseName.trim()) {
                    let maxWeight = 0;
                    let maxWeightReps = 0;
                    let volume = 0;
                    lines.slice(1).forEach(l => {
                        const match = l.match(/(?:-\s*)?(\d+(?:\.\d+)?)\s*kg\s*[xX*]\s*(\d+)/);
                        if (match) {
                            const w = parseFloat(match[1]);
                            const r = parseInt(match[2]);
                            if (w > maxWeight) {
                                maxWeight = w;
                                maxWeightReps = r;
                            } else if (w === maxWeight && r > maxWeightReps) {
                                maxWeightReps = r;
                            }
                            volume += w * r;
                        }
                    });
                    return { date: ev.startDate, maxWeight, maxWeightReps, volume };
                }
            }
        }
        return null;
    },

    addExerciseBlock(data = { name: '' }) {
        const container = document.getElementById('exercise-log-container');
        if (!container) return;

        const block = document.createElement('div');
        block.className = 'exercise-block';
        // CSS에서 제어하도록 인라인 스타일 최소화

        block.innerHTML = `
            <div class="exercise-block-header" style="display: flex; align-items: flex-start; gap: 6px; margin-bottom: 5px;">
                <div class="exercise-header-content" style="flex: 1; display: flex; flex-direction: column; gap: 6px; cursor: pointer;">
                    <!-- 입력창 영역 -->
                    <div class="exercise-header-top" style="display: flex; align-items: center; gap: 8px; background: #f8f9fa; border: 1px solid #eee; border-radius: 12px; padding: 12px 14px; position: relative; transition: all 0.2s;">
                        <input type="text" class="exercise-name-input" placeholder="운동 종목 입력" value="${data.name}" 
                               style="flex: 1; border: none; background: transparent; font-weight: 700; font-size: 1.05rem; color: #333; outline: none; padding: 0; min-width: 0;">
                        <i class="fas fa-chevron-down" style="font-size: 0.75rem; color: #bbb; transition: transform 0.2s;"></i>
                    </div>
                    <!-- 이전 기록창 영역 -->
                    <div class="exercise-prev-stats" style="font-size: 0.85rem; font-weight: 700; color: #d4af37; padding: 10px 14px; background: #fff; border: 1px solid #efefef; border-radius: 12px; display: none; line-height: 1.5; box-shadow: 0 4px 10px rgba(0,0,0,0.02);"></div>
                    <!-- 세트창 영역 -->
                    <div class="exercise-sets-container" style="padding: 14px; background: #fff; border: 1px solid #eee; border-radius: 15px; display: none; box-shadow: 0 5px 15px rgba(0,0,0,0.03);">
                        <div class="sets-list" style="display: flex; flex-direction: column; gap: 6px;"></div>
                        <div style="display: flex; justify-content: center; width: 100%; margin-top: 12px;">
                            <button type="button" class="btn-add-set" style="padding: 0 24px; height: 38px; background: #f8f9fa; border: 1px dashed #ced4da; border-radius: 10px; color: #7f8c8d; font-size: 0.8rem; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; transition: all 0.2s;">
                                <i class="fas fa-plus"></i> 세트 추가
                            </button>
                        </div>
                    </div>
                </div>
                <button type="button" class="btn-remove-exercise" style="width: 48px; height: 48px; background: #fff0f0; border: none; border-radius: 12px; color: #e74c3c; font-size: 1.1rem; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 2px;"><i class="fas fa-trash-alt"></i></button>
            </div>
        `;
        container.appendChild(block);

        // 편의 기능: 운동 이름에서 엔터 키 입력 시 다음 운동 입력칸 추가 및 포커스
        const nameInput = block.querySelector('.exercise-name-input');
        if (nameInput) {
            const statsDiv = block.querySelector('.exercise-prev-stats');
            const updateStats = () => {
                const name = nameInput.value.trim();
                const setsContainer = block.querySelector('.exercise-sets-container');
                const isSetsOpen = setsContainer && setsContainer.style.display !== 'none';
                
                if (name) {
                    const stats = this.getPreviousStats(name);
                    if (stats) {
                        statsDiv.innerHTML = `<i class="fas fa-history"></i> ${stats.date.slice(5)}: ${stats.maxWeight}kg x ${stats.maxWeightReps}회`;
                        statsDiv.setAttribute('data-has-data', 'true');
                        // 세트창이 열려있을 때만 표시
                        statsDiv.style.display = isSetsOpen ? 'block' : 'none';
                    } else { 
                        statsDiv.setAttribute('data-has-data', 'false');
                        statsDiv.style.display = 'none'; 
                    }
                } else { 
                    statsDiv.setAttribute('data-has-data', 'false');
                    statsDiv.style.display = 'none'; 
                }
            };

            nameInput.addEventListener('blur', updateStats);
            if (data.name) setTimeout(updateStats, 100);

            nameInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    updateStats();
                    this.addExerciseBlock();
                    const newBlock = container.querySelector('.exercise-block:last-child');
                    if (newBlock) {
                        const newNameInput = newBlock.querySelector('.exercise-name-input');
                        if (newNameInput) newNameInput.focus();
                    }
                }
            });
        }
    },

    injectMetricSelector() {
        const controlArea = document.querySelector('.exe-dashboard-controls');
        if (!controlArea || document.getElementById('exe-metric-selector')) return;

        // 자연스러운 레이아웃을 위한 스타일 보강
        controlArea.style.display = 'flex';
        controlArea.style.alignItems = 'center';
        controlArea.style.gap = '10px';
        controlArea.style.padding = '0 2px';
        controlArea.style.marginBottom = '15px';

        const searchInput = document.getElementById('exe-dashboard-search');
        if (searchInput) {
            searchInput.parentElement.style.flex = '1';
            searchInput.parentElement.style.maxWidth = 'none';
        }

        const selector = document.createElement('select');
        selector.id = 'exe-metric-selector';
        selector.style.cssText = `
            flex: 0 0 95px;
            height: 44px; border-radius: 14px; border: 1px solid rgba(212, 175, 55, 0.15);
            background: #fff; padding: 0 10px; font-size: 0.75rem; font-weight: 800;
            color: #d4af37; outline: none; cursor: pointer; font-family: 'Outfit', sans-serif;
            box-shadow: 0 4px 15px rgba(212, 175, 55, 0.05);
            -webkit-appearance: none; appearance: none;
            background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='%23d4af37' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
            background-repeat: no-repeat; background-position: right 10px center;
`;
        selector.innerHTML = `
            <option value="duration">Time</option>
            <option value="volume">Vol.</option>
            <option value="reps">Reps</option>
`;
        selector.onchange = (e) => {
            this.currentMetric = e.target.value;
            this.updateDashboard();
        };
        controlArea.appendChild(selector);
    },

    parseVolumeAndReps(text) {
        if (!text) return { volume: 0, reps: 0 };
        let totalVolume = 0;
        let totalReps = 0;

        const lines = text.split('\n');
        lines.forEach(line => {
            // 새로운 형식 우선 파싱: "- 100kg x 10회"
            const newFormatMatch = line.match(/(?:-\s*)?(\d+(?:\.\d+)?)\s*kg\s*[xX*]\s*(\d+)\s*(?:회|reps?)/i);
            if (newFormatMatch) {
                const weight = parseFloat(newFormatMatch[1]) || 0;
                const reps = parseInt(newFormatMatch[2]) || 0;
                totalVolume += weight * reps;
                totalReps += reps;
            } else {
                // 이전 데이터 호환성을 위한 이전 형식 파싱: "100kg x 10 x 3" 또는 "100kg 10 3"
                const oldFormatMatch = line.match(/(\d+(?:\.\d+)?)\s*(?:kg|lb)?\s*[xX*]\s*(\d+)\s*(?:[xX*]\s*(\d+))?/i) ||
                    line.match(/(\d+(?:\.\d+)?)\s*(?:kg|lb)?\s+(\d+)\s+(\d+)/);
                if (oldFormatMatch) {
                    const weight = parseFloat(oldFormatMatch[1]) || 0;
                    const reps = parseInt(oldFormatMatch[2]) || 0;
                    const sets = oldFormatMatch[3] ? parseInt(oldFormatMatch[3]) : 1;
                    totalVolume += weight * reps * sets;
                    totalReps += reps * sets;
                }
            }
        });
        return { volume: totalVolume, reps: totalReps };
    },

    setupToolCloseButtons() {
        const tools = ['timer', 'stopwatch', 'template'];
        tools.forEach(tool => {
            const el = document.getElementById(`tool-item-${tool}`);
            if (el) {
                if (window.getComputedStyle(el).position === 'static') el.style.position = 'relative';
                if (!el.querySelector('.btn-tool-close')) {
                    const btn = document.createElement('button');
                    btn.className = 'btn-tool-close';
                    btn.innerHTML = '<i class="fas fa-times"></i>';
                    btn.style.cssText = 'position:absolute; top:8px; right:8px; background:transparent; border:none; color:#888; font-size:1rem; cursor:pointer; z-index:20;';
                    btn.onclick = (e) => {
                        e.stopPropagation();
                        this.resetTools();
                    };
                    el.appendChild(btn);
                }
            }
        });
    },

    activateTool(toolName) {
        const container = document.querySelector('.exe-tool-container');
        const target = document.getElementById(`tool-item-${toolName}`);
        document.querySelectorAll('.exe-tool-item').forEach(el => el.classList.remove('active'));
        if (target) {
            target.classList.add('active');
            if (container) container.classList.add('has-active');
        }
    },

    resetTools() {
        const container = document.querySelector('.exe-tool-container');
        document.querySelectorAll('.exe-tool-item').forEach(el => el.classList.remove('active'));
        if (container) container.classList.remove('has-active');
        this.editingTemplateId = null;
    },

    toggleActivityMenu() {
        const area = document.getElementById('activity-buttons-area');
        if (area) area.classList.toggle('hidden');
    },

    toggleTimeInputs() {
        const modal = document.getElementById('exe-time-modal');
        if (modal) modal.style.display = 'flex';
    },

    closeTimeModal() {
        const modal = document.getElementById('exe-time-modal');
        if (modal) modal.style.display = 'none';
    },

    selectActivity(activityName, iconClass = null) {
        const input = document.getElementById('exe-activity');
        const label = document.getElementById('selected-act-name');
        const iconDiv = document.getElementById('selected-act-icon');
        if (input) input.value = activityName;
        if (label) label.textContent = activityName;
        const finalIconClass = iconClass || this.activityIcons[activityName] || 'fa-running';
        if (iconDiv) {
            iconDiv.innerHTML = `<i class="fas ${finalIconClass}"></i>`;
        }
        document.querySelectorAll('.act-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.activity === activityName);
        });
        const area = document.getElementById('activity-buttons-area');
        if (area) area.classList.add('hidden');
    },

    toggleStopwatch() {
        if (this.isSwRunning) this.stopStopwatch();
        else this.startStopwatch();
    },

    startStopwatch() {
        if (this.swInterval) return;
        this.isSwRunning = true;
        if (this.swSeconds === 0) {
            this.swStartTime = new Date();
            document.getElementById('exe-start-time').value = `${String(this.swStartTime.getHours()).padStart(2, '0')}:${String(this.swStartTime.getMinutes()).padStart(2, '0')} `;
        }
        this.swBaseSeconds = this.swSeconds;
        this.swTickStart = Date.now();
        this.saveStopwatchState();
        const btn = document.getElementById('btn-sw-toggle');
        if (btn) btn.innerHTML = '<i class="fas fa-pause"></i>';
        this.swInterval = setInterval(() => {
            this.swSeconds = this.swBaseSeconds + Math.floor((Date.now() - this.swTickStart) / 1000);
            this.updateStopwatchDisplay();
        }, 1000);
    },

    stopStopwatch() {
        this.isSwRunning = false;
        if (this.swInterval) {
            clearInterval(this.swInterval);
            this.swInterval = null;
        }
        const btn = document.getElementById('btn-sw-toggle');
        if (btn) btn.innerHTML = '<i class="fas fa-play"></i>';
        if (this.swStartTime) {
            const endTime = new Date();
            document.getElementById('exe-end-time').value = `${String(endTime.getHours()).padStart(2, '0')}:${String(endTime.getMinutes()).padStart(2, '0')} `;
            const durH = String(Math.floor(this.swSeconds / 3600)).padStart(2, '0');
            const durM = String(Math.floor((this.swSeconds % 3600) / 60)).padStart(2, '0');
            document.getElementById('exe-duration-display').textContent = `${durH}:${durM}`;
            document.getElementById('exe-duration').value = `${durH}:${durM}`;
        }
        this.saveStopwatchState();
    },

    resetStopwatch() {
        this.stopStopwatch();
        this.swSeconds = 0;
        this.swBaseSeconds = 0;
        this.swTickStart = null;
        this.swStartTime = null;
        this.updateStopwatchDisplay();
        this.saveStopwatchState();
    },

    updateStopwatchDisplay() {
        const display = document.getElementById('sw-display');
        const h = Math.floor(this.swSeconds / 3600);
        const m = String(Math.floor((this.swSeconds % 3600) / 60)).padStart(2, '0');
        const s = String(this.swSeconds % 60).padStart(2, '0');
        if (display) {
            display.textContent = h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
            // 1시간이 넘어가면 폰트 크기 감소 (모바일 대응)
            if (h > 0) {
                display.style.fontSize = 'min(1.8rem, 8vw)';
            } else {
                display.style.fontSize = '2.2rem';
            }
        }
    },

    saveStopwatchState() {
        const state = {
            swSeconds: this.swSeconds,
            isSwRunning: this.isSwRunning,
            swStartTime: this.swStartTime ? this.swStartTime.getTime() : null,
            swBaseSeconds: this.swBaseSeconds,
            swTickStart: this.swTickStart
        };
        localStorage.setItem('exercise_sw_state', JSON.stringify(state));
    },

    restoreStopwatchState() {
        const saved = localStorage.getItem('exercise_sw_state');
        if (!saved) return;
        try {
            const state = JSON.parse(saved);
            this.swStartTime = state.swStartTime ? new Date(state.swStartTime) : null;
            this.swBaseSeconds = state.swBaseSeconds || 0;
            this.swTickStart = state.swTickStart || null;

            if (state.isSwRunning && state.swTickStart) {
                // 앱이 꺼져있는 동안 흘러간 시간을 계산하여 복원
                const elapsedSinceLastTick = Math.floor((Date.now() - state.swTickStart) / 1000);
                this.swSeconds = this.swBaseSeconds + elapsedSinceLastTick;
                this.startStopwatch(); // 이어서 계속 측정
            } else {
                // 정지 상태였으면 그대로 복원
                this.swSeconds = state.swSeconds || 0;
                this.updateStopwatchDisplay();
            }
        } catch (e) {
            console.error("Error restoring stopwatch:", e);
        }
    },

    alarmSound() {
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) return;
            const ctx = new AudioContext();
            const now = ctx.currentTime;
            const beep = (startTime, freq, duration) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.type = 'sine';
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0, startTime);
                gain.gain.linearRampToValueAtTime(1.0, startTime + 0.01);
                gain.gain.linearRampToValueAtTime(1.0, startTime + duration - 0.01);
                gain.gain.linearRampToValueAtTime(0, startTime + duration);
                osc.start(startTime);
                osc.stop(startTime + duration);
            };
            beep(now, 880, 0.1);
            beep(now + 0.15, 880, 0.1);
        } catch (e) {
            console.error("Alarm sound error", e);
        }
    },

    saveTimerState() {
        const state = {
            tmTotalSeconds: this.tmTotalSeconds,
            isTmRunning: this.isTmRunning,
            tmStartTime: this.tmStartTime ? this.tmStartTime.getTime() : null,
            tmInitialDuration: this.tmInitialDuration,
            tmEndTime: this.tmEndTime
        };
        localStorage.setItem('exercise_timer_state', JSON.stringify(state));
    },

    restoreTimerState() {
        const saved = localStorage.getItem('exercise_timer_state');
        if (!saved) return;
        try {
            const state = JSON.parse(saved);
            this.tmInitialDuration = state.tmInitialDuration || 0;
            this.tmStartTime = state.tmStartTime ? new Date(state.tmStartTime) : null;
            if (state.isTmRunning && state.tmEndTime) {
                const remainingSeconds = Math.floor((state.tmEndTime - Date.now()) / 1000);
                if (remainingSeconds > 0) {
                    this.tmTotalSeconds = remainingSeconds;
                    this.tmEndTime = state.tmEndTime; // 명시적으로 복원
                    this.toggleTimer();
                } else {
                    // 타이머가 꺼져있는 동안 종료됨
                    this.resetTimer();
                    this.alarmSound();
                }
            } else if (state.tmTotalSeconds > 0) {
                this.tmTotalSeconds = state.tmTotalSeconds;
                this.updateTimerDisplay();
                document.getElementById('tm-input-area').style.display = 'none';
                document.getElementById('tm-display').style.display = 'block';
            }
        } catch (e) {
            console.error("Error restoring timer:", e);
        }
    },

    toggleTimer() {
        const btn = document.getElementById('btn-tm-toggle');

        // 알람이 울리고 있는 상태라면 알람만 끄고 종료
        if (this.alarmInterval) {
            this.stopTimer();
            // 알람을 끈 후에는 입력 창으로 복귀할지 여부 결정 (여기서는 단순히 정지만)
            return;
        }

        if (this.isTmRunning) {
            this.stopTimer();
            return;
        }
        if (this.tmTotalSeconds === 0) {
            const min = parseInt(document.getElementById('tm-min').value) || 0;
            const sec = parseInt(document.getElementById('tm-sec').value) || 0;
            this.tmInitialDuration = min * 60 + sec;
            this.tmTotalSeconds = this.tmInitialDuration;
            if (this.tmTotalSeconds <= 0) return;
            document.getElementById('tm-input-area').style.display = 'none';
            document.getElementById('tm-display').style.display = 'block';
        }
        this.isTmRunning = true;
        if (btn) btn.innerHTML = '<i class="fas fa-pause"></i>';
        this.tmEndTime = Date.now() + this.tmTotalSeconds * 1000;
        this.saveTimerState();
        this.tmInterval = setInterval(() => {
            const remaining = Math.floor((this.tmEndTime - Date.now()) / 1000);
            if (remaining <= 0) {
                this.tmTotalSeconds = 0;
                // 타이머는 중지하되 상태는 유지 (알람 시작)
                this.isTmRunning = false;
                if (this.tmInterval) { clearInterval(this.tmInterval); this.tmInterval = null; }

                this.alarmSound();
                if (!this.alarmInterval) {
                    this.alarmInterval = setInterval(() => this.alarmSound(), 1000);
                }
                if (btn) btn.innerHTML = '<i class="fas fa-stop"></i>';
                this.saveTimerState();
            } else {
                this.tmTotalSeconds = remaining;
            }
            this.updateTimerDisplay();
        }, 500);
    },

    stopTimer() {
        this.isTmRunning = false;
        if (this.tmInterval) { clearInterval(this.tmInterval); this.tmInterval = null; }
        if (this.alarmInterval) { clearInterval(this.alarmInterval); this.alarmInterval = null; }
        const btn = document.getElementById('btn-tm-toggle');
        if (btn) btn.innerHTML = '<i class="fas fa-play"></i>';
        this.saveTimerState();
    },

    resetTimer() {
        this.stopTimer(); // 알람 및 인터벌 중지
        this.tmTotalSeconds = 0;
        this.tmInitialDuration = 0;
        this.tmStartTime = null;
        this.tmEndTime = null;

        const inputArea = document.getElementById('tm-input-area');
        const display = document.getElementById('tm-display');
        if (inputArea) inputArea.style.display = 'flex';
        if (display) display.style.display = 'none';

        // 입력 필드 초기화
        const minInput = document.getElementById('tm-min');
        const secInput = document.getElementById('tm-sec');
        if (minInput) minInput.value = '';
        if (secInput) secInput.value = '';

        this.updateTimerDisplay(); // 디스플레이를 '00:00'으로 업데이트
        this.saveTimerState(); // 초기화된 상태 저장
    },

    setTimerPreset(seconds) {
        const minInput = document.getElementById('tm-min');
        const secInput = document.getElementById('tm-sec');

        const currentMin = parseInt(minInput.value) || 0;
        const currentSec = parseInt(secInput.value) || 0;
        const currentTotalSeconds = (currentMin * 60) + currentSec;

        const newTotalSeconds = currentTotalSeconds + seconds;

        const newMin = Math.floor(newTotalSeconds / 60);
        const newSec = newTotalSeconds % 60;

        minInput.value = String(newMin).padStart(2, '0');
        secInput.value = String(newSec).padStart(2, '0');
    },

    editTimer() {
        const inputArea = document.getElementById('tm-input-area');
        const display = document.getElementById('tm-display');
        if (inputArea && display) {
            inputArea.style.display = 'flex';
            display.style.display = 'none';
            document.getElementById('tm-min').focus();
        }
    },

    updateTimerDisplay() {
        const display = document.getElementById('tm-display');
        const m = String(Math.floor(this.tmTotalSeconds / 60)).padStart(2, '0');
        const s = String(this.tmTotalSeconds % 60).padStart(2, '0');
        if (display) display.textContent = `${m}:${s} `;
    },

    loadTemplates() {
        try {
            const saved = localStorage.getItem('custom_workout_templates');
            this.customTemplates = saved ? JSON.parse(saved) : [
                { id: 't1', title: "🔥 하체/코어 집중", body: "[루틴]\n1.스쿼트 3세트\n2.런지 3세트\n3.플랭크 1분" },
                { id: 't2', title: "🏃 인터벌 런닝", body: "[루틴]\n1.조깅 5분\n2.런닝 15분 (인터벌)\n3.쿨다운 5분" }
            ];
        } catch (e) {
            console.error("Failed to load templates:", e);
            this.customTemplates = [];
        }
        this.updateTemplateSelect();
    },

    saveTemplates() { localStorage.setItem('custom_workout_templates', JSON.stringify(this.customTemplates)); },

    updateTemplateSelect() {
        const select = document.getElementById('exe-template-select');
        if (!select) return;
        let html = '<option value="">템플릿 선택...</option>';
        this.customTemplates.forEach(t => { html += `<option value="${t.id}">${t.title}</option>`; });
        select.innerHTML = html;
    },

    applyTemplate(id) {
        const t = this.customTemplates.find(x => x.id === id);
        if (t) {
            this.parseAndApplyStructuredLog(t.body);
        }
    },

    saveCurrentAsTemplate() {
        const title = document.getElementById('exe-title').value || "새 템플릿";
        const body = this.serializeStructuredLog();
        if (!body) return alert("저장할 운동 기록이 없습니다.");
        this.customTemplates.push({ id: 't' + Date.now(), title, body });
        this.saveTemplates();
        this.updateTemplateSelect();
        alert("템플릿이 저장되었습니다.");
    },

    ensureTemplateManagerUI() {
        let list = document.getElementById('template-manager-list');
        if (!list) {
            list = document.createElement('div');
            list.id = 'template-manager-list';
            list.className = 'hidden';
            list.style.cssText = `
                position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
                width: 300px; background: #fff; border: 1px solid #ddd; border-radius: 12px;
                box-shadow: 0 5px 20px rgba(0, 0, 0, 0.3); z-index: 20000; padding: 15px;
                display: flex; flex-direction: column; max-height: 80vh;
`;
            list.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 8px;">
                    <h3 style="margin: 0; font-size: 1rem; font-weight: 800; color: #333;">템플릿 관리</h3>
                    <button type="button" class="btn-close-tm" style="background: none; border: none; font-size: 1.2rem; cursor: pointer; color: #888;">&times;</button>
                </div>
    <div class="tm-items" style="flex: 1; overflow-y: auto;"></div>
`;
            document.body.appendChild(list);

            list.querySelector('.btn-close-tm').onclick = () => list.classList.add('hidden');
        }
        return list;
    },

    renderTemplateManager() {
        this.loadTemplates(); // 데이터 최신화
        const list = this.ensureTemplateManagerUI();
        const itemsDiv = list.querySelector('.tm-items');
        list.classList.remove('hidden');
        list.style.zIndex = '20000'; // 최상위 보장
        list.style.setProperty('display', 'flex', 'important'); // 강제 표시

        let html = '';
        if (!this.customTemplates || this.customTemplates.length === 0) {
            html = '<div style="padding:20px; text-align:center; color:#999; font-size:0.85rem;">저장된 템플릿이 없습니다.</div>';
        } else {
            this.customTemplates.forEach(t => {
                html += `
                    <div class="tm-item" style="display:flex; justify-content:space-between; align-items:center; padding:10px; border-bottom:1px solid #eee;">
                        <span style="font-size:0.9rem; font-weight:600; color:#333; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1; margin-right:10px;">${t.title}</span>
                        <button onclick="Exercise.deleteTemplate('${t.id}')" style="background:#fff0f0; border:none; color:#e74c3c; border-radius:6px; padding:5px 10px; font-size:0.8rem; cursor:pointer; flex-shrink:0;">삭제</button>
                    </div>`;
            });
        }
        itemsDiv.innerHTML = html;
    },

    deleteTemplate(id) {
        this.customTemplates = this.customTemplates.filter(t => t.id !== id);
        this.saveTemplates();
        this.updateTemplateSelect();
        this.renderTemplateManager();
    },

    renderCalendar() {
        const container = document.getElementById('exercise-cal-left');
        if (!container || !window.Calendar) return;

        const filter = this.currentFilter || '';
        container.innerHTML = window.Calendar.buildCalendarHTML(window.Calendar.viewDate, 'exercise', filter);
        window.Calendar.attachCalendarCellEvents('exercise-cal-left');
    },

    setCalendarFilter(filter) {
        this.currentFilter = filter;
        this.renderCalendar();
    },

    openEditor(dateStr, eventId = null) {
        const win = document.getElementById('exercise-editor-window');
        if (!win) return;
        win.classList.remove('hidden');

        let targetDate = dateStr;
        let title = '';
        let body = '';
        let id = '';
        let startTime = '09:00';
        let endTime = '10:00';
        let duration = '01:00';
        let activity = '러닝';
        const btnDelete = win.querySelector('.btn-exe-delete');
        if (btnDelete) {
            if (eventId) btnDelete.classList.remove('hidden');
            else btnDelete.classList.add('hidden');
        }

        if (eventId && window.UI) {
            const ev = window.UI.events.find(e => e.id == eventId);
            if (ev) {
                id = ev.id;
                title = ev.title;
                body = ev.description || '';
                targetDate = ev.startDate;
                if (ev.time && ev.time.includes('-')) {
                    [startTime, endTime] = ev.time.split('-');
                    activity = ev.actualTitle || ev.title;
                }
            }
        }

        document.getElementById('exe-id').value = id;
        document.getElementById('exe-title').value = title;
        document.getElementById('exe-date').value = targetDate;

        // Open 시 템플릿 선택 초기화
        const templateSelect = document.getElementById('exe-template-select');
        if (templateSelect) templateSelect.value = '';

        const dateDisplay = document.getElementById('exe-date-display');
        if (dateDisplay) dateDisplay.textContent = targetDate;

        // 시간 및 종목 초기화
        const startInput = document.getElementById('exe-start-time');
        const endInput = document.getElementById('exe-end-time');
        if (startInput) startInput.value = startTime;
        if (endInput) endInput.value = endTime;

        this.selectActivity(activity);

        // 기존 기록을 초기화하고, 데이터가 있다면 구조화된 블록으로 변환하여 표시
        this.parseAndApplyStructuredLog(body);

        // 시간 차이 계산 및 표시
        if (startInput && endInput) {
            const [sH, sM] = startTime.split(':').map(Number);
            const [eH, eM] = endTime.split(':').map(Number);
            let diff = (eH * 60 + eM) - (sH * 60 + sM);
            if (diff < 0) diff += 1440;
            const h = String(Math.floor(diff / 60)).padStart(2, '0');
            const m = String(diff % 60).padStart(2, '0');
            const durDisplay = document.getElementById('exe-duration-display');
            const durInput = document.getElementById('exe-duration');
            if (durDisplay) durDisplay.textContent = `${h}:${m} `;

            if (durInput) durInput.value = `${h}:${m} `;
        }
    },

    saveExercise() {
        const activity = document.getElementById('exe-activity').value || '운동';
        let title = document.getElementById('exe-title').value;
        if (!title) title = activity;

        let body = document.getElementById('exe-body').innerText;

        const structuredLog = this.serializeStructuredLog();
        if (structuredLog) {
            body = body ? (body + '\n\n' + structuredLog) : structuredLog;
        }

        const date = document.getElementById('exe-date').value;
        const startTime = document.getElementById('exe-start-time').value;
        const endTime = document.getElementById('exe-end-time').value;
        const id = document.getElementById('exe-id').value;

        if (!date) return alert("날짜를 확인해주세요.");

        const data = {
            type: 'exercise',
            title: title,
            actualTitle: activity,
            description: body,
            startDate: date,
            endDate: date,
            time: `${startTime} -${endTime} `
        };

        if (id) {
            data.id = id;
            window.UI.updateEvent(data);
        } else {
            window.UI.addEvent(data);
        }

        document.getElementById('exercise-editor-window').classList.add('hidden');
        this.renderCalendar();
        this.updateDashboard();
        if (window.UI) window.UI.saveData();
    },

    serializeStructuredLog() {
        const container = document.getElementById('exercise-log-container');
        if (!container) return '';

        const exerciseBlocks = container.querySelectorAll('.exercise-block');
        const logs = Array.from(exerciseBlocks)
            .map(block => {
                const nameInput = block.querySelector('.exercise-name-input');
                const name = nameInput ? nameInput.value.trim() : '';
                if (!name) return null;

                const sets = Array.from(block.querySelectorAll('.set-row')).map(row => {
                    const typeSelect = row.querySelector('.set-type-select');
                    const type = typeSelect ? typeSelect.value : '일반';
                    const weight = row.querySelector('.set-weight-input')?.value || row.querySelector('.set-weight')?.value;
                    const reps = row.querySelector('.set-reps-input')?.value || row.querySelector('.set-reps')?.value;

                    if (weight || reps) {
                        let line = `- ${weight || 0}kg x ${reps || 0} 회`;
                        if (type && type !== '일반') line += ` [${type}]`;
                        return line;
                    }
                    return null;
                }).filter(s => s);

                if (sets.length > 0) {
                    return `${name} \n${sets.join('\n')} `;
                }
                return name;
            })
            .filter(log => log);

        return logs.join('\n\n');
    },

    parseAndApplyStructuredLog(logText) {
        const container = document.getElementById('exercise-log-container');
        if (!container) return;

        // 1. Clear existing blocks and old textarea
        container.innerHTML = '';
        const exeBody = document.getElementById('exe-body');
        if (exeBody) exeBody.innerText = '';

        if (!logText || !logText.trim()) return;

        // 2. Split into exercise blocks
        const exerciseBlockTexts = logText.trim().split('\n\n');

        exerciseBlockTexts.forEach(blockText => {
            const lines = blockText.trim().split('\n');
            if (lines.length === 0) return;

            const exerciseName = lines[0].trim();
            if (!exerciseName || exerciseName.startsWith('-')) return;

            // 3. Add a new exercise block
            this.addExerciseBlock({ name: exerciseName });
            const newBlock = container.querySelector('.exercise-block:last-child');
            if (!newBlock) return;

            const setsContainer = newBlock.querySelector('.exercise-sets-container');
            const setsList = newBlock.querySelector('.sets-list');

            if (lines.length > 1 && setsContainer) {
                setsContainer.style.display = 'none'; // 항상 닫혀 있도록 변경
                const icon = newBlock.querySelector('.fa-chevron-down, .fa-chevron-up');
                if (icon) icon.className = 'fas fa-chevron-down';
            }

            // 4. Add set rows for the remaining lines
            lines.slice(1).forEach(setText => {
                setText = setText.trim();
                if (!setText.startsWith('-')) return;

                const weightMatch = setText.match(/(\d+(?:\.\d+)?)\s*kg/);
                const repsMatch = setText.match(/(\d+)\s*(?:회|reps?)/);
                const typeMatch = setText.match(/\[(.*?)\]/);

                const weight = weightMatch ? weightMatch[1] : '';
                const reps = repsMatch ? repsMatch[1] : '';
                const type = typeMatch ? typeMatch[1] : '일반';

                this.addSetRow(setsList);
                const newSetRow = setsList.querySelector('.set-row:last-child');
                if (newSetRow) {
                    newSetRow.querySelector('.set-type-select').value = type;
                    newSetRow.querySelector('.set-weight-input').value = weight;
                    newSetRow.querySelector('.set-reps-input').value = reps;
                }
            });
        });

        // 슈퍼세트 시각적 업데이트 수행
        this.updateSuperSetVisuals();
    },

    parseDescriptionToStructuredUI(description) {
        this.parseAndApplyStructuredLog(description);
    },

    deleteExercise() {
        const id = document.getElementById('exe-id').value;

        if (id) {
            // 에디터가 열려있는 경우: 현재 편집 중인 기록 삭제
            window.UI.deleteEvent(id);
            document.getElementById('exercise-editor-window').classList.add('hidden');
            document.getElementById('exe-id').value = '';
            this.renderCalendar();
            this.updateDashboard();
        } else {
            // 에디터가 닫혀있는 경우: 선택된 날짜의 기록 삭제
            const selectedCell = document.querySelector('#exercise-cal-left .cal-day.selected, #exercise-cal-left .cal-day.today');
            if (!selectedCell) {
                alert("삭제할 운동 기록이 없습니다.\n운동 기록을 열고 삭제하거나 캘린더에서 날짜를 선택하세요.");
                return;
            }
            const dateStr = selectedCell.getAttribute('data-date');
            const dayEvents = window.UI.events.filter(ev => ev.type === 'exercise' && ev.startDate === dateStr);
            if (dayEvents.length === 0) {
                alert("선택한 날짜에 운동 기록이 없습니다.");
                return;
            }
            if (dayEvents.length === 1) {
                window.UI.deleteEvent(dayEvents[0].id);
                this.renderCalendar();
                this.updateDashboard();
            } else {
                // 여러 기록이 있는 경우: 에디터를 통해 삭제 유도
                alert(`이 날짜에 운동 기록이 ${dayEvents.length}개 있습니다.\n삭제할 기록을 열어서 Delete 버튼을 눌러주세요.`);
                this.openEditor(dateStr);
            }
        }
    },

    updateDashboard() {
        if (!window.UI || !window.UI.events) return;

        let events = window.UI.events.filter(ev => ev.type === 'exercise');

        // 필터링 적용 (실시간 검색)
        if (this.currentFilter) {
            events = events.filter(ev =>
                (ev.title && ev.title.toLowerCase().includes(this.currentFilter)) ||
                (ev.description && ev.description.toLowerCase().includes(this.currentFilter))
            );
        }

        // 1. Top Activity (전체 데이터 기준 유지 또는 필터링 기준 선택 - 여기서는 필터링된 목록 내 비중)
        const counts = {};
        events.forEach(ev => { counts[ev.title] = (counts[ev.title] || 0) + 1; });
        let topAct = '-';
        let max = 0;
        for (const act in counts) {
            if (counts[act] > max) { max = counts[act]; topAct = act; }
        }
        const topActEl = document.getElementById('top-activity-name');
        if (topActEl) topActEl.textContent = this.currentFilter ? `Search: ${this.currentFilter} ` : topAct;

        // 2. Weekly Count
        const now = new Date();
        const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
        startOfWeek.setHours(0, 0, 0, 0);
        const weeklyEvents = events.filter(ev => new Date(ev.startDate) >= startOfWeek);
        const weeklyCountEl = document.getElementById('weekly-count');
        if (weeklyCountEl) weeklyCountEl.textContent = weeklyEvents.length;

        // 3. Monthly Stats based on currentMetric
        const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
        const monthlyEvents = events.filter(ev => new Date(ev.startDate) >= startOfMonth);

        let totalVal = 0;
        monthlyEvents.forEach(ev => {
            if (this.currentMetric === 'volume' || this.currentMetric === 'reps') {
                const { volume, reps } = this.parseVolumeAndReps(ev.description);
                totalVal += (this.currentMetric === 'volume' ? volume : reps);
            } else {
                // duration (default)
                if (ev.time && ev.time.includes('-')) {
                    const [s, e] = ev.time.split('-');
                    const sParts = s.split(':');
                    const eParts = e.split(':');
                    const sH = Number(sParts[0]) || 0;
                    const sM = Number(sParts[1]) || 0;
                    const eH = Number(eParts[0]) || 0;
                    const eM = Number(eParts[1]) || 0;
                    let diff = (eH * 60 + eM) - (sH * 60 + sM);
                    if (diff < 0) diff = 0;
                    totalVal += diff || 0;
                }
            }
        });

        const durationEl = document.getElementById('monthly-total-time');
        const statLabel = document.querySelector('[data-i18n="exercise.duration"]');

        if (durationEl) {
            if (this.currentMetric === 'volume') {
                durationEl.textContent = totalVal.toLocaleString() + 'kg';
                if (statLabel) statLabel.textContent = 'Total Volume';
            } else if (this.currentMetric === 'reps') {
                durationEl.textContent = totalVal.toLocaleString() + '회';
                if (statLabel) statLabel.textContent = 'Total Reps';
            } else {
                const h = Math.floor(totalVal / 60);
                const m = totalVal % 60;
                durationEl.textContent = `${h}h ${m} m`;
                if (statLabel) statLabel.textContent = 'Duration';
            }
        }

        const bar = document.getElementById('monthly-time-bar');
        if (bar) {
            const target = this.currentMetric === 'volume' ? 50000 : (this.currentMetric === 'reps' ? 1000 : 1200);
            const pct = Math.min(100, (totalVal / target) * 100);
            bar.style.width = pct + '%';
            bar.style.backgroundColor = this.currentMetric === 'volume' ? '#e67e22' : (this.currentMetric === 'reps' ? '#2ecc71' : '#3498db');
        }

        const sessionsLabel = document.getElementById('monthly-sessions-label');
        if (sessionsLabel) sessionsLabel.textContent = monthlyEvents.length + " results";

        this.renderGraph();
        this.renderPRList(events);
    },

    renderExerciseBlockForDisplay(exerciseData) {
        if (!exerciseData || (!exerciseData.name && exerciseData.sets.length === 0)) return '';

        let blockHtml = `<div class="exercise-block-display" style="margin-bottom: 2px; border-bottom: 1px solid #f5f5f5; padding-bottom: 2px;">`;
        if (exerciseData.name) {
            blockHtml += `
                <div class="exercise-name-display"
                    style="font-weight: bold; color: #333; margin-bottom: 2px; font-size: 0.85rem; display: flex; justify-content: space-between; align-items: center; cursor: pointer;"
                    onclick="
                    const setsContainer = this.nextElementSibling;
                    const icon = this.querySelector('i');
                    if (setsContainer && icon) {
                        const isHidden = setsContainer.style.display === 'none';
                        setsContainer.style.display = isHidden ? 'flex' : 'none';
                        icon.style.transform = isHidden ? 'rotate(0deg)' : 'rotate(-180deg)';
                    } ">
                    <span>${exerciseData.name}</span>
        <i class="fas fa-chevron-up" style="font-size: 0.7rem; color: #aaa; transition: transform 0.3s ease; transform: rotate(-180deg);"></i>
                </div>`;
        }

        if (exerciseData.sets.length > 0 && (exerciseData.sets[0].weight || exerciseData.sets[0].reps)) {
            blockHtml += `<div class="sets-display-container" style="display: none; flex-direction: column; gap: 1px;">`;
            exerciseData.sets.forEach((set, index) => {
                if (set.weight || set.reps) {
                    blockHtml += `<div class="set-row-display" style="color: #555; font-size: 0.75rem; display: flex; align-items: center; gap: 6px; padding-left: 10px;">
                        <span style="font-size: 0.7rem; font-weight: 600; color: #999; min-width: 35px;">${index + 1}세트</span>
                        <span style="font-weight: 500;">${set.weight || '0'}<span style="font-size:0.65rem; color:#888; margin-left:2px;">kg</span></span>
                        <span style="color: #ccc; font-size: 0.7rem;">&times;</span>
                        <span style="font-weight: 500;">${set.reps || '0'}<span style="font-size:0.65rem; color:#888; margin-left:2px;">회</span></span>
                    </div>`;
                }
            });
            blockHtml += `</div>`;
        }
        blockHtml += `</div>`;
        return blockHtml;
    },

    renderStructuredLogForDisplay(description) {
        if (!description) return '';

        const lines = description.split('\n').filter(line => line.trim() !== '');
        let html = '';
        let currentExerciseData = null;

        lines.forEach(line => {
            line = line.trim();
            const setMatch = line.match(/(?:-\s*)?(\d+(?:\.\d+)?)\s*kg\s*[xX*]\s*(\d+)\s*(?:회|reps?)/);

            if (setMatch) {
                if (!currentExerciseData) {
                    currentExerciseData = { name: '', sets: [] };
                }
                currentExerciseData.sets.push({ weight: setMatch[1], reps: setMatch[2] });
            } else {
                if (currentExerciseData) {
                    html += this.renderExerciseBlockForDisplay(currentExerciseData);
                }
                currentExerciseData = { name: line, sets: [] };
            }
        });

        if (currentExerciseData) {
            html += this.renderExerciseBlockForDisplay(currentExerciseData);
        }

        return html;
    },

    renderGraph() {
        const container = document.getElementById('activity-track-chart');
        if (!container) return;

        const labels = [];
        const data = [];
        for (let i = 13; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const dateStr = d.toISOString().split('T')[0];
            labels.push(dateStr); // 전체 날짜 저장 (나중에 필터링해서 보여줌)

            let dayEvents = window.UI.events.filter(ev => ev.type === 'exercise' && ev.startDate === dateStr);

            // 필터링 적용
            if (this.currentFilter) {
                dayEvents = dayEvents.filter(ev =>
                    (ev.title && ev.title.toLowerCase().includes(this.currentFilter)) ||
                    (ev.description && ev.description.toLowerCase().includes(this.currentFilter))
                );
            }

            let dayVal = 0;
            dayEvents.forEach(ev => {
                if (this.currentMetric === 'volume' || this.currentMetric === 'reps') {
                    const { volume, reps } = this.parseVolumeAndReps(ev.description);
                    dayVal += (this.currentMetric === 'volume' ? volume : reps);
                } else {
                    if (ev.time && ev.time.includes('-')) {
                        const [s, e] = ev.time.split('-');
                        const sParts = s.split(':');
                        const eParts = e.split(':');
                        const sH = Number(sParts[0]) || 0;
                        const sM = Number(sParts[1]) || 0;
                        const eH = Number(eParts[0]) || 0;
                        const eM = Number(eParts[1]) || 0;
                        let diff = (eH * 60 + eM) - (sH * 60 + sM);
                        if (diff < 0) diff = 0;
                        dayVal += diff || 0;
                    } else if (dayEvents.length > 0) {
                        dayVal += 30;
                    }
                }
            });
            data.push(dayVal);
        }

        const width = container.offsetWidth || 300;
        if (width === 0) return; // 배치 전 호출 방지

        // CSS에 의해 설정된 실제 컨테이너 높이를 읽어와 SVG 높이를 동기화합니다.
        // 이렇게 하면 모바일과 데스크탑에서 높이 불일치로 인한 빈 공간이 사라집니다.
        const height = container.offsetHeight;
        if (height === 0) return; // 아직 렌더링되지 않았으면 중단

        const isMobile = width < 500;
        const isTablet = width >= 500 && width < 900;

        const bottomPadding = 25;
        const topPadding = 45;
        const sidePadding = isMobile ? 25 : 40;

        const maxData = Math.max(...data, (this.currentMetric === 'volume' ? 1000 : (this.currentMetric === 'reps' ? 20 : 60))) * 1.35;

        const points = data.map((v, i) => {
            const x = (i / (data.length - 1)) * (width - sidePadding * 2) + sidePadding;
            const y = height - (v / maxData) * (height - topPadding - bottomPadding) - bottomPadding;
            return { x, y, v, date: labels[i] };
        });

        const getControlPoint = (p0, p1, p2, t = 0.15) => {
            const d1 = Math.sqrt(Math.pow(p1.x - p0.x, 2) + Math.pow(p1.y - p0.y, 2));
            const d2 = Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
            const fa = t * d1 / (Math.max(1, d1 + d2));
            const fb = t * d2 / (Math.max(1, d1 + d2));
            return {
                cp1: { x: p1.x - fa * (p2.x - p0.x), y: p1.y - fa * (p2.y - p0.y) },
                cp2: { x: p1.x + fb * (p2.x - p0.x), y: p1.y + fb * (p2.y - p0.y) }
            };
        };

        let pathD = `M ${points[0].x},${points[0].y} `;
        for (let i = 0; i < points.length - 1; i++) {
            const p0 = points[i - 1] || points[i];
            const p1 = points[i];
            const p2 = points[i + 1];
            const p3 = points[i + 2] || p2;
            const cp1 = getControlPoint(p0, p1, p2).cp2;
            const cp2 = getControlPoint(p1, p2, p3).cp1;
            pathD += ` C ${cp1.x},${cp1.y} ${cp2.x},${cp2.y} ${p2.x},${p2.y} `;
        }

        const strokeColor = this.currentMetric === 'volume' ? '#e67e22' : (this.currentMetric === 'reps' ? '#2ecc71' : '#d4af37');

        container.innerHTML = `
            <svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="overflow: visible; display: block; background: transparent;">
                <defs>
                    <linearGradient id="grad-exe" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" style="stop-color:${strokeColor};stop-opacity:0.2" />
                        <stop offset="100%" style="stop-color:${strokeColor};stop-opacity:0" />
                    </linearGradient>
                </defs>
                <path d="${pathD} L ${points[points.length - 1].x},${height - 10} L ${points[0].x},${height - 10} Z" 
                      fill="url(#grad-exe)" style="transition: all 0.5s ease;" />
                <path class="chart-line" d="${pathD}" fill="none" stroke="${strokeColor}" stroke-width="${isMobile ? 3 : 4}" 
                      stroke-linecap="round" stroke-linejoin="round" 
                      style="stroke-dasharray: 1000; stroke-dashoffset: 1000; animation: drawPath 1.2s ease forwards;" />
                ${points.map((p, i) => (p.v > 0) ? `
                    <circle cx="${p.x}" cy="${p.y}" r="${isMobile ? 4.5 : 5.5}" fill="#fff" stroke="${strokeColor}" stroke-width="${isMobile ? 2.5 : 3.5}" 
                            style="filter: drop-shadow(0 4px 10px rgba(0,0,0,0.15)); transition: all 0.3s; cursor: pointer;"
                            onmouseover="this.setAttribute('r', '${isMobile ? 6 : 8}');" onmouseout="this.setAttribute('r', '${isMobile ? 4.5 : 5.5}');"
                            onclick="window.Exercise.showQuickLog('${p.date}')">
                    </circle>` : '').join('')
            }
<style>
    @keyframes drawPath {to {stroke-dashoffset: 0; } }
</style>
            </svg>
    `;

        const labelContainer = document.getElementById('activity-chart-labels');
        if (labelContainer) {
            labelContainer.style.cssText = `
position: relative;
width: 100 %;
height: 30px;
margin - top: 5px;
display: block;
overflow: visible;
background: transparent;
`;

            labelContainer.innerHTML = points.map((p, i) => {
                // 노출 간격 결정: 모바일은 3일 간격, 태블릿은 2일, 큰 화면은 전체
                const interval = isMobile ? 3 : (isTablet ? 2 : 1);
                const isLast = (i === points.length - 1);
                const isFirst = (i === 0);

                if (!isFirst && !isLast && (i % interval !== 0)) return '';

                return `
                    <span style="position:absolute; left:${(p.x / width) * 100}%; transform:translateX(-50%); white-space:nowrap; font-size:0.62rem; color:#8e8e8e; font-weight:700; font-family:'Outfit';">
        ${p.date.slice(5)}
                    </span>`;
            }).join('');
        }
    },

    showQuickLog(dateStr) {
        if (!window.UI || !window.UI.events) return;

        // 데이터 필터링 (날짜 + 현재 검색 필터)
        let dayEvents = window.UI.events.filter(ev => ev.type === 'exercise' && ev.startDate === dateStr);
        if (this.currentFilter) {
            dayEvents = dayEvents.filter(ev =>
                (ev.title && ev.title.toLowerCase().includes(this.currentFilter)) ||
                (ev.description && ev.description.toLowerCase().includes(this.currentFilter))
            );
        }

        if (dayEvents.length === 0) return;

        // 팝업 생성
        let popup = document.getElementById('exe-quick-view');
        if (!popup) {
            popup = document.createElement('div');
            popup.id = 'exe-quick-view';
            popup.style.cssText = `
                position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) scale(0.95);
                width: 320px; max-height: 500px; background: rgba(255, 255, 255, 0.98);
                backdrop-filter: blur(15px); -webkit-backdrop-filter: blur(15px);
                border-radius: 24px; border: 1px solid rgba(212, 175, 55, 0.2);
                box-shadow: 0 20px 50px rgba(0, 0, 0, 0.15); z-index: 10001;
                padding: 20px; opacity: 0; transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
                overflow-y: auto; font-family: 'Outfit', sans-serif;
`;
            document.body.appendChild(popup);
        }

        const listHTML = dayEvents.map(ev => `
            <div style="margin-bottom: 20px; position: relative;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
            <div>
                <div style="font-size: 1rem; font-weight: 800; color: #23150d;">${ev.title}</div>
                <div style="font-size: 0.7rem; color: #999; margin-top: 4px;"><i class="fas fa-clock"></i> ${ev.time || '-'}</div>
            </div>
            <button onclick="window.Exercise.openEditor(null, ${ev.id}); document.getElementById('exe-quick-view').style.opacity=0; setTimeout(()=>document.getElementById('exe-quick-view').remove(), 300);" style="position: static; cursor: pointer; color: #d4af37; background: none; border: none; font-size: 0.9rem; padding: 0 0 0 10px;"><i class="fas fa-edit"></i></button>
        </div>
                ${this.renderStructuredLogForDisplay(ev.description || '')}
            </div>
    `).join('');

        popup.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                <h3 style="margin: 0; font-size: 1.1rem; color: #d4af37; font-weight: 900;">${dateStr.slice(5)} Log</h3>
                <i class="fas fa-times" style="cursor: pointer; color: #ccc;" onclick="this.parentElement.parentElement.style.opacity=0; setTimeout(()=>this.parentElement.parentElement.remove(), 300);"></i>
            </div>
    <div style="border-top: 1px solid #f0f0f0; margin: 0 -20px; margin-bottom: 20px;"></div>
            ${listHTML}
`;

        // 애니메이션 효과로 표시
        requestAnimationFrame(() => {
            popup.style.opacity = '1';
            popup.style.transform = 'translate(-50%, -50%) scale(1)';
        });

        // 배경 클릭 시 닫기
        const closeOnOut = (e) => {
            if (!popup.contains(e.target)) {
                popup.style.opacity = '0';
                popup.style.transform = 'translate(-50%, -50%) scale(0.9)';
                setTimeout(() => popup.remove(), 300);
                document.removeEventListener('mousedown', closeOnOut);
            }
        };
        setTimeout(() => document.addEventListener('mousedown', closeOnOut), 10);
    },

    styleComparison(text) {
        if (!text) return '';
        return text.replace(/([+-]\d+(?:\.\d+)?[a-zA-Z가-힣]*)/g, (match) => {
            const numStr = match.replace(/[a-zA-Z가-힣]+$/, '');
            if (match && !isNaN(parseFloat(numStr)) && parseFloat(numStr) !== 0) {
                const color = match.startsWith('+') ? '#ff4757' : '#2e86de';
                return `<span style="color:${color} !important; font-weight:500; font-size:1.05em; margin-left:3px;">${match}</span>`;
            }
            return match;
        });
    },

    renderPRList(events) {
        const prList = document.getElementById('pr-list');
        if (!prList) return;

        const prs = {};
        events.forEach(ev => {
            if (!prs[ev.title]) prs[ev.title] = ev;
            else if (new Date(ev.startDate) > new Date(prs[ev.title].startDate)) prs[ev.title] = ev;
        });

        let html = '';
        for (const act in prs) {
            const ev = prs[act];
            html += `
                <div class="recent-item">
                    <div class="recent-left">
                        <span class="recent-date">${ev.startDate.slice(5)}</span>
                        <span class="recent-title">${ev.title}</span>
                    </div>
                    <span class="recent-amount" style="color:#d4af37">${ev.description ? this.styleComparison(ev.description.split('\n')[0]) : '기록 있음'}</span>
                </div>`;
        }
        prList.innerHTML = html || '<div style="text-align:center; color:#ccc; padding:20px;">기록된 PR이 없습니다.</div>';
    },

    showWorkoutDetail(dateStr) {
        if (!window.UI) return;
        const dayEvents = window.UI.events.filter(ev => ev.type === 'exercise' && ev.startDate === dateStr);
        let html = dayEvents.map(ev => `
            <div style="padding:15px; border-bottom:1px solid #f1f2f6; background:#fff; border-radius:12px; margin-bottom:10px;">
                <strong style="color:#2d3436; font-size:1.05rem;">${ev.title}</strong>
                <div style="margin-top:8px; color:#636e72; line-height:1.6; white-space:pre-wrap;">${this.styleComparison(ev.description || '')}</div>
            </div>`).join('');
        const container = document.getElementById('workout-detail-area');
        if (container) container.innerHTML = html || '기록 없음';
    }
};

window.Exercise = Exercise;
document.addEventListener('DOMContentLoaded', () => Exercise.init());
