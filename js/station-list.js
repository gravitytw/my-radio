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

  function renderDropdown() {
    const sel = document.getElementById('stationSelect');
    const quickGrid = document.getElementById('quickStationGrid');
    sel.innerHTML = '<option value="">-- 請選擇電臺 --</option>';
    const visibleList = [];

    stations.forEach((st, idx) => {
      const isFav = favorites.includes(st.url);
      if (currentFilter === 'fav' && !isFav) return;
      if (!matchesSearch(st)) return;
      const opt = document.createElement('option');
      opt.value = idx;
      const isHls = st.isHls || st.url.toLowerCase().includes('.m3u8');
      opt.textContent = `${isFav ? '⭐ ' : ''}[${st.category || '綜合'}] ${st.name} ${isHls ? '[HLS]' : ''}`;
      if (idx === currentStationIndex) opt.selected = true;
      sel.appendChild(opt);
      visibleList.push({ st, idx, isFav });
    });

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

  function playSelectedStation() {
    const idx = document.getElementById('stationSelect').value;
    if (idx !== '') startStream(parseInt(idx, 10));
  }

  function playByUrl(url, isEncoded = false) {
    const target = isEncoded ? decodeURIComponent(url) : url;
    const idx = stations.findIndex(s => s.url === target);
    if (idx >= 0) startStream(idx);
    else alert('此電臺已不在清單中');
  }

