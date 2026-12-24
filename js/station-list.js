// Filters, search, dropdown/list rendering, favorites, history.
  function setFilter(filter, btnEl) {
    currentFilter = filter;
    // Keep the normal tabs and the car-mode filter bar in sync.
    document.querySelectorAll('.tab-btn').forEach(b => {
      const on = b.dataset.filter === filter;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    const selectBox = document.getElementById('selectModeBox');
    const listBox = document.getElementById('listViewBox');
    const inCarMode = document.body.classList.contains('car-mode');

    // Car mode: history also uses the big quick-select grid (no small list).
    if (filter === 'all' || filter === 'fav' || (filter === 'history' && inCarMode)) {
      selectBox.classList.remove('hidden');
      listBox.classList.add('hidden');
      renderDropdown();
    } else {
      selectBox.classList.add('hidden');
      listBox.classList.remove('hidden');
      if (filter === 'history') renderHistory();
      if (filter === 'presets') renderPresets();
    }
  }

  function applySearchFilter() {
    if (currentFilter === 'all' || currentFilter === 'fav') renderDropdown();
    else if (currentFilter === 'history') {
      if (document.body.classList.contains('car-mode')) renderDropdown();
      else renderHistory();
    }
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

    const historyUrls = currentFilter === 'history' ? playHistory.map(h => h.url) : null;
    stations.forEach((st, idx) => {
      const isFav = favorites.includes(st.url);
      if (currentFilter === 'fav' && !isFav) return;
      if (historyUrls && !historyUrls.includes(st.url)) return;
      if (!matchesSearch(st)) return;
      const opt = document.createElement('option');
      opt.value = idx;
      const isHls = st.isHls || st.url.toLowerCase().includes('.m3u8');
      opt.textContent = `${stationHealthMap[st.url] === 'fail' ? '🔴 ' : ''}${isFav ? '⭐ ' : ''}[${st.category || '綜合'}] ${st.name} ${isHls ? '[HLS]' : ''}`;
      if (idx === currentStationIndex) opt.selected = true;
      sel.appendChild(opt);
      visibleList.push({ st, idx, isFav });
    });

       if (quickGrid) {
      const sorted = (currentFilter === 'history'
        ? [...visibleList].sort((a, b) => historyUrls.indexOf(a.st.url) - historyUrls.indexOf(b.st.url))
        : [...visibleList].sort((a, b) => (b.isFav ? 1 : 0) - (a.isFav ? 1 : 0))
      ).slice(0, 12);
      quickGrid.innerHTML = sorted.length === 0
        ? `<div style="grid-column:1/-1;text-align:center;color:var(--text-dim);padding:14px;">${currentFilter === 'fav' ? '尚無收藏電臺' : currentFilter === 'history' ? '尚無播放紀錄' : '無符合的電臺'}</div>`
        : sorted.map(item => `
        <button type="button" class="quick-chip ${item.idx === currentStationIndex ? 'active' : ''}"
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
          ${stationHealthMap[item.st.url] === 'fail' ? '🔴' : (item.isFav ? '⭐' : '📻')} ${escapeHTML(item.st.name)}
        </button>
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
 if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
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

    const rbSearchHtml = `
      <div style="margin-bottom:10px;padding:10px;border:1px dashed rgba(var(--border-glow-rgb),0.5);border-radius:9px;">
        <div style="font-weight:bold;margin-bottom:8px;">🔎 搜尋全球電臺（Radio Browser）</div>
        <div style="display:flex;gap:8px;">
          <input type="search" id="rbSearchInput" aria-label="搜尋電臺名稱" placeholder="輸入電臺名稱，如：中廣、ICRT、Jazz..."
            style="flex:1;min-width:0;" onkeydown="if(event.key==='Enter')searchRadioBrowser()">
          <button type="button" class="btn-green" onclick="searchRadioBrowser()">搜尋</button>
        </div>
        <div id="rbResults" style="margin-top:8px;"></div>
      </div>`;

    if (filtered.length === 0) {
      box.innerHTML = rbSearchHtml + '<div style="color:var(--text-dim);padding:10px;">此分類目前無預設電臺，請上方選擇「📂 全部分類」。</div>';
      return;
    }

    box.innerHTML = rbSearchHtml + `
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

  // --- Radio Browser search: find stations worldwide and add in one tap ---
  let rbResults = [];
  let rbLastKw = '';
  async function searchRadioBrowser() {
    const input = document.getElementById('rbSearchInput');
    const box = document.getElementById('rbResults');
    const kw = (input?.value || '').trim() || rbLastKw;
    rbLastKw = kw;
    if (input && !input.value) input.value = kw;
    if (!kw) return showToast('請先輸入電臺名稱關鍵字');
    box.innerHTML = '<div style="color:var(--text-dim);padding:6px;">⏳ 搜尋中...</div>';
    try {
      const api = 'https://de1.api.radio-browser.info/json/stations/search'
        + `?name=${encodeURIComponent(kw)}&limit=30&hidebroken=true&order=votes&reverse=true`;
      const res = await fetch(api);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      // https only: http streams are blocked as mixed content on this page.
      rbResults = data.filter(r => (r.url_resolved || '').startsWith('https://'));
      if (rbResults.length === 0) {
        box.innerHTML = '<div style="color:var(--text-dim);padding:6px;">找不到可播放的電臺，換個關鍵字試試。</div>';
        return;
      }
      box.innerHTML = rbResults.map((r, i) => {
        const exists = stations.some(s => s.url === r.url_resolved);
        return `
        <div class="station-item">
          <div>
            <strong>${escapeHTML(r.name)}</strong><span class="cat-tag">${escapeHTML(r.country || '')}</span>
            <div style="font-size:0.78rem;color:var(--text-dim);">${escapeHTML([r.codec, r.bitrate ? r.bitrate + 'kbps' : '', r.tags].filter(Boolean).join(' · '))}</div>
          </div>
          <button type="button" ${exists ? 'disabled' : ''} onclick="addRadioBrowserStation(${i})">${exists ? '已加入' : '➕ 加入'}</button>
        </div>`;
      }).join('');
    } catch (e) {
      box.innerHTML = '<div style="color:var(--accent-pink);padding:6px;">搜尋失敗，請稍後再試。</div>';
    }
  }

  async function addRadioBrowserStation(i) {
    const r = rbResults[i];
    if (!r) return;
    if (stations.some(s => s.url === r.url_resolved)) return showToast('此電臺已在清單中！');
    const tags = (r.tags || '').toLowerCase();
    const category = /news|talk|traffic/.test(tags) ? '新聞交通'
      : /music|jazz|pop|rock|classical/.test(tags) ? '音樂' : '綜合';
    stations.push({ name: r.name, url: r.url_resolved, category });
    await saveData();
    renderAllLists();
    showToast(`已加入：${r.name}`);
    searchRadioBrowser(); // refresh 已加入 states
  }

  async function importPreset(idx) {
    const p = PRESET_STATIONS[idx];
    if (stations.some(s => s.url === p.url)) return showToast('此電臺已在清單中！');
    stations.push({ ...p });
    await saveData();
    renderAllLists();
    showToast(`已匯入：${p.name}`);
  }

  async function importAllPresets() {
    let added = 0;
    PRESET_STATIONS.forEach(p => {
      if (!stations.some(s => s.url === p.url)) { stations.push({ ...p }); added++; }
    });
    await saveData();
    renderAllLists();
    showToast(`已成功匯入 ${added} 個新電臺！`);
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
  }

  function playSelectedStation() {
    const idx = document.getElementById('stationSelect').value;
    if (idx !== '') startStream(parseInt(idx, 10));
  }

  function playByUrl(url, isEncoded = false) {
    const target = isEncoded ? decodeURIComponent(url) : url;
    const idx = stations.findIndex(s => s.url === target);
    if (idx >= 0) startStream(idx);
    else showToast('此電臺已不在清單中');
  }

