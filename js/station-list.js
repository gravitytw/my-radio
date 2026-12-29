// Filters, search, dropdown/list rendering, favorites, history.
  // v5.4: 最近播放 pinned at top of station area (existing playHistory data).
  function renderRecentStrip() {
    const strip = document.getElementById('recentStrip');
    if (!strip) return;
    const recent = (playHistory || []).filter(h => stations.some(s => s.url === h.url)).slice(0, 4);
    if (!recent.length) { strip.classList.add('hidden'); strip.innerHTML = ''; return; }
    strip.classList.remove('hidden');
    strip.innerHTML = '<span class="recent-label">🕒 最近播放</span>' + recent.map(h => {
      const idx = stations.findIndex(s => s.url === h.url);
      return `<button type="button" class="recent-chip ${idx === currentStationIndex ? 'active' : ''}" onclick="playByUrl('${encodeURIComponent(h.url)}', true)" title="${escapeHTML(h.name)}">${escapeHTML(h.name)}</button>`;
    }).join('');
  }

  // v6.2: 播放紀錄 / 快捷選台牆 / 全部清單 / 我的最愛 / 預設電臺庫
  // share ONE view state. Only the open view's button(s) are highlighted
  // (全部/最愛 exist in both normal tabs and car controls, so both copies
  // sync); tapping the open view again closes it and restores the button's
  // original colour; tapping another view switches highlight + content.
  function syncStationViewButtons() {
    document.querySelectorAll('[data-view]').forEach(b => {
      const isOpen = b.dataset.view === currentView;
      b.classList.toggle('active', isOpen);
      b.setAttribute('aria-pressed', isOpen ? 'true' : 'false');
    });
    const quickBtn = document.getElementById('toggleQuickGridBtn');
    if (quickBtn) quickBtn.textContent = currentView === 'quick' ? '⚡ 快捷選台牆 ▲' : '⚡ 快捷選台牆 ▼';
    if (document.body) document.body.dataset.stationView = currentView;
  }

  function setStationView(view, btnEl, forceState) {
    const valid = ['all', 'fav', 'history', 'presets', 'quick', 'closed'];
    if (!valid.includes(view)) view = 'all';
    // forceState true = open even if already open (restore / status tap);
    // forceState false = close only if this view is the open one.
    if (forceState === false) {
      if (currentView !== view) { syncStationViewButtons(); if (btnEl) btnEl.blur(); return currentView; }
      view = 'closed';
    } else if (forceState !== true && currentView === view && view !== 'closed') {
      view = 'closed';
    }
    currentView = view;
    currentFilter = view;

    const selectBox = document.getElementById('selectModeBox');
    const listBox = document.getElementById('listViewBox');
    const quickGrid = document.getElementById('quickStationGrid');
    if (quickGrid) quickGrid.classList.toggle('hidden', view !== 'quick');
    try { localStorage.setItem('roy_quick_grid_open', view === 'quick' ? '1' : '0'); } catch (e) {}

    if (view === 'all' || view === 'fav' || view === 'quick') {
      if (selectBox) selectBox.classList.remove('hidden');
      if (listBox) listBox.classList.add('hidden');
      renderDropdown();
    } else if (view === 'history' || view === 'presets') {
      if (selectBox) selectBox.classList.add('hidden');
      if (listBox) listBox.classList.remove('hidden');
      if (view === 'history') renderHistory(); else renderPresets();
    } else { // closed: no view open, no button highlighted
      if (selectBox) selectBox.classList.add('hidden');
      if (listBox) listBox.classList.add('hidden');
    }
    syncStationViewButtons();
    if (btnEl && typeof btnEl.blur === 'function') btnEl.blur(); // no stuck touch :focus/:hover colour
    return currentView;
  }

  function setFilter(filter, btnEl) {
    return setStationView(filter, btnEl);
  }

  function applySearchFilter() {
    if (currentFilter === 'all' || currentFilter === 'fav' || currentFilter === 'quick') renderDropdown();
    else if (currentFilter === 'history') renderHistory();
    else if (currentFilter === 'presets') renderPresets();
  }

  function matchesSearch(st) {
    const kw = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
    const cat = document.getElementById('categoryFilter')?.value || 'ALL';
    const stCat = st.category || '綜合';
    if (cat !== 'ALL' && stCat !== cat) return false;
    if (kw && !st.name.toLowerCase().includes(kw) && !stCat.toLowerCase().includes(kw)) return false;
    return true;
  }

  // v6.5: 自訂下拉清單取代原生 <select>（原生選單無法拖曳排序）。
  // 表頭顯示目前電臺；展開後每列有 ⠿ 把手，滑鼠拖曳 / 手機長按拖曳排序，
  // 點名稱播放並收合；排序走 reorderStation，與快捷選台牆 / 管理清單同步存檔。
  let stationDropdownOpen = false;
  let ddDragSrcIdx = -1;
  let isDdDraggingTouch = false;
  let ddOutsideClickBound = false;

  function stationDropdownLabelText(st, isFav) {
    const isHls = st.isHls || st.url.toLowerCase().includes('.m3u8');
    return `${isFav ? '⭐ ' : ''}[${st.category || '綜合'}] ${st.name} ${isHls ? '[HLS]' : ''}`;
  }

  function syncStationDropdownOpen() {
    const list = document.getElementById('stationDropdownList');
    const btn = document.getElementById('stationDropdownBtn');
    const arrow = document.getElementById('stationDropdownArrow');
    if (list) list.classList.toggle('hidden', !stationDropdownOpen);
    if (btn) btn.setAttribute('aria-expanded', stationDropdownOpen ? 'true' : 'false');
    if (arrow) arrow.textContent = stationDropdownOpen ? '▲' : '▼';
  }

  function closeStationDropdown() {
    if (!stationDropdownOpen) return;
    stationDropdownOpen = false;
    syncStationDropdownOpen();
  }

  function toggleStationDropdown(e) {
    if (e) e.stopPropagation();
    stationDropdownOpen = !stationDropdownOpen;
    if (!ddOutsideClickBound && typeof document.addEventListener === 'function') {
      ddOutsideClickBound = true;
      document.addEventListener('click', (ev) => {
        const box = document.getElementById('stationSelect');
        if (box && ev.target && typeof ev.target.closest === 'function' && !ev.target.closest('#stationSelect')) {
          closeStationDropdown();
        }
      });
      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') closeStationDropdown();
      });
    }
    syncStationDropdownOpen();
  }

  function selectStationFromDropdown(idx) {
    if (isDdDraggingTouch) { isDdDraggingTouch = false; return; }
    closeStationDropdown();
    startStream(idx);
  }

  function onDdDragStart(e, idx) {
    ddDragSrcIdx = idx;
    e.currentTarget.classList.add('dd-dragging');
    if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(idx)); } catch (_) {} }
  }

  function onDdDragOver(e) {
    e.preventDefault();
    e.currentTarget.classList.add('dd-drag-over');
  }

  function onDdDragLeave(e) {
    e.currentTarget.classList.remove('dd-drag-over');
  }

  async function onDdDrop(e, targetIdx) {
    e.preventDefault();
    e.currentTarget.classList.remove('dd-drag-over');
    if (ddDragSrcIdx !== -1 && ddDragSrcIdx !== targetIdx) {
      await reorderStation(ddDragSrcIdx, targetIdx);
    }
    ddDragSrcIdx = -1;
  }

  function onDdDragEnd(e) {
    e.currentTarget.classList.remove('dd-dragging');
    document.querySelectorAll('.station-dropdown-row').forEach(el => el.classList.remove('dd-drag-over'));
    ddDragSrcIdx = -1;
  }

  // 手機：長按 350ms 進入拖曳（短按 = 播放、滑動 = 捲動清單，不受影響）
  function onDdTouchStart(e, idx) {
    const startRow = e.currentTarget;
    isDdDraggingTouch = false;
    let currentOverRow = null;

    const holdTimer = setTimeout(() => {
      isDdDraggingTouch = true;
      startRow.classList.add('dd-dragging');
      if (navigator.vibrate) navigator.vibrate(30);
    }, 350);

    const onTouchMove = (ev) => {
      if (!isDdDraggingTouch) {
        clearTimeout(holdTimer);
        return;
      }
      ev.preventDefault();
      const touch = ev.touches.item(0);
      if (!touch) return;
      const elUnder = document.elementFromPoint(touch.clientX, touch.clientY);
      const targetRow = elUnder && typeof elUnder.closest === 'function'
        ? elUnder.closest('.station-dropdown-row[data-idx]') : null;
      if (currentOverRow && currentOverRow !== targetRow) {
        currentOverRow.classList.remove('dd-drag-over');
      }
      if (targetRow && targetRow !== startRow) {
        targetRow.classList.add('dd-drag-over');
        currentOverRow = targetRow;
      } else {
        currentOverRow = null;
      }
    };

    const onTouchEnd = async () => {
      clearTimeout(holdTimer);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('touchcancel', onTouchEnd);
      startRow.classList.remove('dd-dragging');
      if (isDdDraggingTouch && currentOverRow) {
        currentOverRow.classList.remove('dd-drag-over');
        const targetIdx = parseInt(currentOverRow.getAttribute('data-idx'), 10);
        if (!isNaN(targetIdx)) await reorderStation(idx, targetIdx);
      }
      setTimeout(() => { isDdDraggingTouch = false; }, 100);
    };

    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd);
    document.addEventListener('touchcancel', onTouchEnd);
  }

  function renderDropdown() {
    const list = document.getElementById('stationDropdownList');
    const label = document.getElementById('stationDropdownLabel');
    const quickGrid = document.getElementById('quickStationGrid');
    const visibleList = [];

    stations.forEach((st, idx) => {
      const isFav = favorites.includes(st.url);
      if (currentFilter === 'fav' && !isFav) return;
      if (!matchesSearch(st)) return;
      visibleList.push({ st, idx, isFav });
    });

    // 表頭：目前電臺（即使被搜尋/分類篩掉也照常顯示），未選台時顯示提示
    if (label) {
      const cur = currentStationIndex >= 0 ? stations[currentStationIndex] : null;
      label.textContent = cur
        ? stationDropdownLabelText(cur, favorites.includes(cur.url))
        : '-- 請選擇電臺 --';
    }

    if (list) {
      const placeholder = `<div class="station-dropdown-row dd-placeholder" onclick="closeStationDropdown()">
          <span class="dd-handle" aria-hidden="true">⠿</span><span class="dd-name">-- 請選擇電臺 --</span>
        </div>`;
      const rows = visibleList.map(item => `
        <div class="station-dropdown-row ${item.idx === currentStationIndex ? 'active' : ''}"
             data-idx="${item.idx}" role="option"
             aria-selected="${item.idx === currentStationIndex ? 'true' : 'false'}"
             draggable="true"
             ondragstart="onDdDragStart(event, ${item.idx})"
             ondragover="onDdDragOver(event)"
             ondragleave="onDdDragLeave(event)"
             ondrop="onDdDrop(event, ${item.idx})"
             ondragend="onDdDragEnd(event)"
             ontouchstart="onDdTouchStart(event, ${item.idx})"
             onclick="selectStationFromDropdown(${item.idx})"
             title="${escapeHTML(item.st.name)}（拖曳 ⠿ 可排序）">
          <span class="dd-handle" aria-hidden="true">⠿</span><span class="dd-name">${escapeHTML(stationDropdownLabelText(item.st, item.isFav))}</span>
        </div>`).join('');
      list.innerHTML = placeholder + (rows ||
        '<div class="station-dropdown-row dd-placeholder"><span class="dd-handle" aria-hidden="true">⠿</span><span class="dd-name">無符合的電臺</span></div>');
      syncStationDropdownOpen(); // 重排/篩選重繪後維持展開狀態，看得到新順序
    }

    renderRecentStrip();
       if (quickGrid) {
      // v5.6: respect manual drag order (stations array order); do not re-sort by fav/recent,
      // otherwise drag-reorder appears to snap back. Favorites via 我的最愛 filter.
      const sorted = visibleList.slice(0, 12);
      quickGrid.innerHTML = sorted.map(item => `
        <div class="quick-chip ${item.idx === currentStationIndex ? 'active' : ''}"
             data-idx="${item.idx}"
             draggable="true"
             ondragstart="onChipDragStart(event, ${item.idx})"
             ondragover="onChipDragOver(event)"
             ondragleave="onChipDragLeave(event)"
             ondrop="onChipDrop(event, ${item.idx})"
             ondragend="onChipDragEnd(event)"
             ontouchstart="onChipTouchStart(event, ${item.idx})"
             onclick="handleChipClick(event, ${item.idx})"
             title="${escapeHTML(item.st.name)}（長按可拖曳排序）">
          ${item.isFav ? '⭐' : '📻'} ${escapeHTML(item.st.name)}
        </div>
      `).join('');
    }

  }

let chipDragSrcIdx = -1;
let isChipDraggingTouch = false;

function handleChipClick(e, idx) {
 if (isChipDraggingTouch) {
   isChipDraggingTouch = false;
   return;
 }
 startStream(idx);
}

function onChipDragStart(e, idx) {
 chipDragSrcIdx = idx;
 e.currentTarget.classList.add('chip-dragging');
 if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(idx)); } catch (_) {} }
}

function onChipDragOver(e) {
 e.preventDefault();
 e.currentTarget.classList.add('chip-drag-over');
}

function onChipDragLeave(e) {
 e.currentTarget.classList.remove('chip-drag-over');
}

async function onChipDrop(e, targetIdx) {
 e.preventDefault();
 e.currentTarget.classList.remove('chip-drag-over');
 if (chipDragSrcIdx !== -1 && chipDragSrcIdx !== targetIdx) {
   await reorderStation(chipDragSrcIdx, targetIdx);
 }
 chipDragSrcIdx = -1;
}

function onChipDragEnd(e) {
 e.currentTarget.classList.remove('chip-dragging');
 document.querySelectorAll('.quick-chip').forEach(el => el.classList.remove('chip-drag-over'));
}

function onChipTouchStart(e, idx) {
 const startChip = e.currentTarget;
 isChipDraggingTouch = false;
 let currentOverChip = null;

 const holdTimer = setTimeout(() => {
   isChipDraggingTouch = true;
   startChip.classList.add('chip-dragging');
   if (navigator.vibrate) navigator.vibrate(30);
 }, 350);

 const onTouchMove = (ev) => {
   if (!isChipDraggingTouch) {
     clearTimeout(holdTimer);
     return;
   }
   ev.preventDefault();
   const touch = ev.touches.item(0);
   if (!touch) return;
   const elUnder = document.elementFromPoint(touch.clientX, touch.clientY);
   const targetChip = elUnder ? elUnder.closest('.quick-chip[data-idx]') : null;
   if (currentOverChip && currentOverChip !== targetChip) {
     currentOverChip.classList.remove('chip-drag-over');
   }
   if (targetChip && targetChip !== startChip) {
     targetChip.classList.add('chip-drag-over');
     currentOverChip = targetChip;
   } else {
     currentOverChip = null;
   }
 };

 const onTouchEnd = async () => {
   clearTimeout(holdTimer);
   document.removeEventListener('touchmove', onTouchMove);
   document.removeEventListener('touchend', onTouchEnd);
   startChip.classList.remove('chip-dragging');
   if (isChipDraggingTouch && currentOverChip) {
     currentOverChip.classList.remove('chip-drag-over');
     const targetIdx = parseInt(currentOverChip.getAttribute('data-idx'), 10);
     if (!isNaN(targetIdx)) await reorderStation(idx, targetIdx);
   }
   setTimeout(() => { isChipDraggingTouch = false; }, 100);
 };

 document.addEventListener('touchmove', onTouchMove, { passive: false });
 document.addEventListener('touchend', onTouchEnd);
}
  function renderHistory() {
    const box = document.getElementById('listViewBox');
    const filtered = playHistory.filter(matchesSearch);
    if (filtered.length === 0) {
      box.innerHTML = '<div style="color:var(--text-dim);padding:10px;">無符合的播放紀錄</div>';
      return;
    }
    box.innerHTML = filtered.map(h => `
      <div class="station-item">
        <div>
          <strong>${escapeHTML(h.name)}</strong>
          <div style="font-size:0.78rem;color:var(--text-dim);">🕒 ${escapeHTML(h.time)}</div>
        </div>
        <button type="button" onclick="playByUrl('${encodeURIComponent(h.url)}', true)">▶ 收聽</button>
      </div>
    `).join('');
  }

  function renderPresets() {
    const selectBox = document.getElementById('selectModeBox');
    const box = document.getElementById('listViewBox');
    if (selectBox) selectBox.classList.add('hidden');
    box.classList.remove('hidden');

    const cat = document.getElementById('categoryFilter')?.value || 'ALL';
    const filtered = PRESET_STATIONS
      .map((p, i) => ({ ...p, origIdx: i }))
      .filter(p => cat === 'ALL' || (p.category || '綜合') === cat);

    if (filtered.length === 0) {
      box.innerHTML = '<div style="color:var(--text-dim);padding:10px;">此分類目前無預設電臺，請上方選擇「📂 全部分類」。</div>';
      return;
    }

    box.innerHTML = `
      <div style="margin-bottom:8px;text-align:right;">
        <button type="button" class="btn-green" onclick="importAllPresets()">⚡ 一鍵匯入全部預設電臺 (${filtered.length}台)</button>
      </div>
    ` + filtered.map(p => `
      <div class="station-item">
        <div>
          <strong>${escapeHTML(p.name)}</strong><span class="cat-tag">${escapeHTML(p.category || '綜合')}</span>
          <div style="font-size:0.78rem;color:var(--text-dim);word-break:break-all;">${escapeHTML(p.url)}</div>
        </div>
        <button type="button" onclick="importPreset(${p.origIdx})">➕ 匯入</button>
      </div>
    `).join('');
  }

  async function importPreset(idx) {
    const p = PRESET_STATIONS[idx];
    if (stations.some(s => s.url === p.url)) return alert('此電臺已在清單中！');
    stations.push({ ...p });
    await saveData();
    renderAllLists();
    alert(`已匯入：${p.name}`);
  }

  async function importAllPresets() {
    let added = 0;
    PRESET_STATIONS.forEach(p => {
      if (!stations.some(s => s.url === p.url)) { stations.push({ ...p }); added++; }
    });
    await saveData();
    renderAllLists();
    alert(`已成功匯入 ${added} 個新電臺！`);
  }

  async function toggleCurrentFav() {
    if (currentStationIndex < 0) return;
    const st = stations[currentStationIndex];
    const pos = favorites.indexOf(st.url);
    if (pos >= 0) favorites.splice(pos, 1);
    else favorites.push(st.url);
    await saveData();
    updateFavButton();
    renderAllLists();
  }

  function updateFavButton() {
    const btn = document.getElementById('favToggleBtn');
    if (currentStationIndex < 0) return;
    const isFav = favorites.includes(stations[currentStationIndex].url);
    btn.textContent = isFav ? '⭐ 已收藏' : '☆ 收藏';
    btn.style.color = isFav ? 'var(--accent-yellow)' : '';
  }
  async function addToHistory(st) {
    playHistory = playHistory.filter(h => h.url !== st.url);
    playHistory.unshift({ name: st.name, url: st.url, category: st.category || '綜合', time: new Date().toLocaleTimeString('zh-TW', { hour12: false }) });
    if (playHistory.length > 15) playHistory.pop();
    await saveData();
    renderRecentStrip();
  }

  // v6.5: 相容舊呼叫；自訂下拉清單點選走 selectStationFromDropdown
  function playSelectedStation(idx) {
    const target = (idx === undefined || idx === null || idx === '')
      ? currentStationIndex : parseInt(idx, 10);
    if (!isNaN(target) && target >= 0) startStream(target);
  }

  function playByUrl(url, isEncoded = false) {
    const target = isEncoded ? decodeURIComponent(url) : url;
    const idx = stations.findIndex(s => s.url === target);
    if (idx >= 0) startStream(idx);
    else alert('此電臺已不在清單中');
  }

