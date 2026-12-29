// Keyboard shortcuts, quick grid, station management, import/export, recording DB, cloud force sync.
  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    if (document.getElementById('authModal').classList.contains('show')) return;
    switch (e.code) {
      case 'Space': e.preventDefault(); togglePlay(); break;
      case 'ArrowLeft': prevStation(); break;
      case 'ArrowRight': nextStation(); break;
      case 'ArrowUp':
        e.preventDefault();
        changeVolume(Math.min(1, +(activeAudio.volume + 0.05).toFixed(2)));
        document.getElementById('volumeSlider').value = activeAudio.volume;
        break;
      case 'ArrowDown':
        e.preventDefault();
        changeVolume(Math.max(0, +(activeAudio.volume - 0.05).toFixed(2)));
        document.getElementById('volumeSlider').value = activeAudio.volume;
        break;
      case 'KeyM': toggleMute(); break;
      case 'KeyR': toggleRecording(); break;
    }
  });

  function toggleQuickGrid(forceState) {
    // Same single-view state as 播放紀錄/全部/最愛/預設庫: opening the wall
    // highlights only this button; tapping again closes it (colour restored).
    const btn = document.getElementById('toggleQuickGridBtn');
    if (typeof setStationView === 'function') {
      return setStationView('quick', btn, typeof forceState === 'boolean' ? forceState : undefined);
    }
    return undefined;
  }

  function toggleAdminPanel() {
    const content = document.getElementById('adminPanelContent');
    const arrow = document.getElementById('adminArrow');
    content.classList.toggle('open');
    arrow.textContent = content.classList.contains('open') ? '▲ 收合' : '▼ 展開';
  }

  let isManageGrouped = localStorage.getItem('roy_manage_grouped') === '1';
  let collapsedCats = JSON.parse(localStorage.getItem('roy_collapsed_cats') || '{}');
  let dragSrcIndex = -1;

  function toggleManageGroupView() {
    isManageGrouped = !isManageGrouped;
    localStorage.setItem('roy_manage_grouped', isManageGrouped ? '1' : '0');
    const btn = document.getElementById('toggleGroupViewBtn');
    if (btn) btn.textContent = isManageGrouped ? '📋 切換為全部平鋪' : '📂 依分類折疊檢視';
    renderAllLists();
  }

  function toggleCatCollapse(catName) {
    collapsedCats[catName] = !collapsedCats[catName];
    localStorage.setItem('roy_collapsed_cats', JSON.stringify(collapsedCats));
    renderAllLists();
  }

  function buildManageItemHTML(st, idx) {
    const isHls = st.isHls || st.url.toLowerCase().includes('.m3u8');
    const health = stationHealthMap[st.url];
    let healthBadge = '';
    if (health === 'checking') healthBadge = '<span style="color:var(--accent-yellow);font-size:0.78rem;margin-left:6px;">⏳ 檢測中...</span>';
    else if (health === 'ok') healthBadge = '<span style="color:var(--accent-green);font-size:0.78rem;margin-left:6px;">🟢 正常</span>';
    else if (health === 'fail') healthBadge = '<span style="color:var(--accent-pink);font-size:0.78rem;margin-left:6px;">🔴 疑似失效</span>';

    const noteHtml = st.note ? `<div style="font-size:0.76rem;color:var(--accent-yellow);margin-top:2px;">📝 ${escapeHTML(st.note)}</div>` : '';
    // v6.1: drag reorder stays enabled in grouped view too (previously dragAttr/handle
    // were omitted when isManageGrouped, so the list could not be dragged at all).
    const dragAttr = `draggable="true" data-idx="${idx}" ondragstart="onDragStart(event, ${idx})" ondragover="onDragOver(event)" ondragleave="onDragLeave(event)" ondrop="onDropStation(event, ${idx})" ondragend="onDragEnd(event)"`;
    const handleHtml = `<span class="drag-handle" ontouchstart="onTouchDragStart(event, ${idx})" title="按住上下拖曳排序">⠿</span>`;

    return `
      <div class="station-item" ${dragAttr} style="flex-wrap:wrap;">
        ${handleHtml}
        <div style="flex:1;min-width:190px;">
          <strong>${escapeHTML(st.name)}</strong><span class="cat-tag">${escapeHTML(st.category || '綜合')}</span> ${isHls ? '<span style="color:var(--accent-green);font-size:0.8rem;">[HLS]</span>' : ''}${healthBadge}
          ${noteHtml}
          <div style="font-size:0.76rem;color:var(--text-dim);word-break:break-all;">${escapeHTML(st.url)}</div>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          <button type="button" class="btn-mini" onclick="pinStationTop(${idx})" title="置頂此電臺">📌</button>
          <button type="button" class="btn-mini" onclick="moveStation(${idx}, -1)" title="上移">⬆️</button>
          <button type="button" class="btn-mini" onclick="moveStation(${idx}, 1)" title="下移">⬇️</button>
          <button type="button" class="btn-mini" onclick="editStation(${idx})">✏️ 編輯</button>
          <button type="button" class="btn-pink btn-mini" onclick="deleteStation(${idx})">🗑 刪除</button>
        </div>
      </div>`;
  }

  function renderAllLists() {
    applySearchFilter();
    const manageBox = document.getElementById('manageStationList');
    const toggleBtn = document.getElementById('toggleGroupViewBtn');
    if (toggleBtn) toggleBtn.textContent = isManageGrouped ? '📋 切換為全部平鋪' : '📂 依分類折疊檢視';

    if (!isManageGrouped) {
      manageBox.innerHTML = stations.map((st, idx) => buildManageItemHTML(st, idx)).join('');
      return;
    }

    const groups = {};
    stations.forEach((st, idx) => {
      const cat = st.category || '綜合';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push({ st, idx });
    });

    manageBox.innerHTML = Object.entries(groups).map(([cat, items]) => {
      const isClosed = !!collapsedCats[cat];
      const arrow = isClosed ? '▶ 展開' : '▼ 收合';
      const innerHtml = isClosed ? '' : items.map(item => buildManageItemHTML(item.st, item.idx)).join('');
      return `
        <div>
          <div class="cat-group-header" onclick="toggleCatCollapse('${escapeHTML(cat)}')">
            <span>📂 ${escapeHTML(cat)}（${items.length} 台）</span>
            <span style="color:var(--border-glow);font-size:0.8rem;">${arrow}</span>
          </div>
          ${innerHtml}
        </div>`;
    }).join('');
  }
  async function reorderStation(fromIdx, toIdx) {
 if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx || fromIdx >= stations.length || toIdx >= stations.length) return;
 const playingUrl = (currentStationIndex >= 0 && stations.at(currentStationIndex)) ? stations.at(currentStationIndex).url : null;
 const [moved] = stations.splice(fromIdx, 1);
 stations.splice(toIdx, 0, moved);
 if (playingUrl) currentStationIndex = stations.findIndex(s => s.url === playingUrl);
 await saveData();
 renderAllLists();
}

function onDragStart(e, idx) {
 dragSrcIndex = idx;
 e.currentTarget.classList.add('dragging');
 if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(idx)); } catch (_) {} }
}

function onDragOver(e) {
 e.preventDefault();
 e.currentTarget.classList.add('drag-over');
}

function onDragLeave(e) {
 e.currentTarget.classList.remove('drag-over');
}

async function onDropStation(e, targetIdx) {
 e.preventDefault();
 e.currentTarget.classList.remove('drag-over');
 if (dragSrcIndex !== -1 && dragSrcIndex !== targetIdx) {
   await reorderStation(dragSrcIndex, targetIdx);
 }
 dragSrcIndex = -1;
}

function onDragEnd(e) {
 e.currentTarget.classList.remove('dragging');
 document.querySelectorAll('.station-item').forEach(el => el.classList.remove('drag-over'));
}

function onTouchDragStart(e, idx) {
 const startItem = e.currentTarget.closest('.station-item');
 if (!startItem) return;
 startItem.classList.add('dragging');
 let currentOverItem = null;

 const onTouchMove = (ev) => {
   ev.preventDefault();
   const touch = ev.touches.item(0);
   if (!touch) return;
   const elUnder = document.elementFromPoint(touch.clientX, touch.clientY);
   const targetItem = elUnder ? elUnder.closest('.station-item[data-idx]') : null;
   if (currentOverItem && currentOverItem !== targetItem) {
     currentOverItem.classList.remove('drag-over');
   }
   if (targetItem && targetItem !== startItem) {
     targetItem.classList.add('drag-over');
     currentOverItem = targetItem;
   } else {
     currentOverItem = null;
   }
 };

 const onTouchEnd = async () => {
   document.removeEventListener('touchmove', onTouchMove);
   document.removeEventListener('touchend', onTouchEnd);
   document.removeEventListener('touchcancel', onTouchEnd);
   startItem.classList.remove('dragging');
   if (currentOverItem) {
     currentOverItem.classList.remove('drag-over');
     const targetIdx = parseInt(currentOverItem.getAttribute('data-idx'), 10);
     if (!isNaN(targetIdx)) await reorderStation(idx, targetIdx);
   }
 };

 document.addEventListener('touchmove', onTouchMove, { passive: false });
 document.addEventListener('touchend', onTouchEnd);
 document.addEventListener('touchcancel', onTouchEnd);
}

  async function moveStation(idx, dir) {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= stations.length) return;
    const playingUrl = (currentStationIndex >= 0 && stations[currentStationIndex]) ? stations[currentStationIndex].url : null;
    const temp = stations[idx];
    stations[idx] = stations[targetIdx];
    stations[targetIdx] = temp;
    if (playingUrl) currentStationIndex = stations.findIndex(s => s.url === playingUrl);
    await saveData();
    renderAllLists();
  }

  async function pinStationTop(idx) {
    if (idx <= 0 || idx >= stations.length) return;
    const playingUrl = (currentStationIndex >= 0 && stations[currentStationIndex]) ? stations[currentStationIndex].url : null;
    const [picked] = stations.splice(idx, 1);
    stations.unshift(picked);
    if (playingUrl) currentStationIndex = stations.findIndex(s => s.url === playingUrl);
    await saveData();
    renderAllLists();
  }


  function showManageToast(msg, ms = 4200) {
    let el = document.getElementById('manageToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'manageToast';
      el.setAttribute('role', 'status');
      el.style.cssText = 'position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:99999;max-width:min(92vw,520px);padding:13px 18px;border-radius:12px;background:rgba(8,22,36,.97);color:#dff4ff;border:1px solid #37c8ff;box-shadow:0 8px 28px rgba(0,0,0,.55);font-size:15px;line-height:1.45;text-align:center;pointer-events:none;';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(el._hideTimer);
    if (ms > 0) el._hideTimer = setTimeout(() => { el.style.display = 'none'; }, ms);
  }
  function normalizeStationName(name) {
    return String(name || '').normalize('NFKC').toLowerCase()
      .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, '')
      .replace(/[\s\-_·・:：()（）\[\]【】|｜/\\,.，。!！?？'"“”‘’~～+＋&＆]/g, '');
  }
  function normalizeStationUrl(raw) {
    try {
      const u = new URL(String(raw || '').trim());
      u.protocol = 'https:';
      u.hostname = u.hostname.toLowerCase().replace(/^www\./, '');
      if (u.port === '80' || u.port === '443') u.port = '';
      u.hash = '';
      [...u.searchParams.keys()].forEach(k => { if (/^utm_/i.test(k)) u.searchParams.delete(k); });
      u.searchParams.sort();
      return (u.hostname + (u.port ? ':' + u.port : '') + u.pathname.replace(/\/+$/, '') + u.search).toLowerCase();
    } catch (e) {
      return String(raw || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase();
    }
  }

  async function checkAllStationsHealth() {
    if (!stations.length) { showManageToast('目前清單沒有任何電臺！'); return alert('目前清單沒有任何電臺！'); }
    const btn = document.getElementById('healthCheckBtn');
    if (btn.disabled) { showManageToast('🩺 檢測進行中，請稍候…', 0); return; }
    btn.disabled = true;
    const total = stations.length;
    let done = 0;
    btn.textContent = `⏳ 檢測中 0/${total}`;
    showManageToast(`🩺 開始檢測 ${total} 個電臺…`, 0);

    const CORS_PROXY = "https:" + "//radio-proxy.ming-answer.workers.dev/?url=";
    stationHealthMap = {};
    stations.forEach(st => { stationHealthMap[st.url] = 'checking'; });
    renderAllLists();

    const tryFetch = async (url, ms) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), ms);
      try {
        const res = await fetch(url, { signal: controller.signal, redirect: 'follow' });
        try { if (res.body) await res.body.cancel(); } catch (e) {}
        return res.ok;
      } catch (e) { return false; }
      finally { clearTimeout(timer); }
    };
    const testOne = async (url) => {
      if (await tryFetch(url, 5000)) return 'ok';
      return (await tryFetch(CORS_PROXY + encodeURIComponent(url), 6000)) ? 'ok' : 'fail';
    };

    try {
      let next = 0;
      const worker = async () => {
        while (next < stations.length) {
          const st = stations[next++];
          stationHealthMap[st.url] = await testOne(st.url);
          done++;
          btn.textContent = `⏳ 檢測中 ${done}/${total}`;
          showManageToast(`🩺 檢測中 ${done}/${total}…`, 0);
          renderAllLists();
        }
      };
      await Promise.all(Array.from({ length: Math.min(5, total) }, worker));
      const failCount = stations.filter(st => stationHealthMap[st.url] === 'fail').length;
      const msg = `🩺 檢測完成！共 ${total} 個電臺，${failCount} 個疑似失效（已標記 🔴），${total - failCount} 個正常。`;
      showManageToast(msg, 6000);
      alert(msg + (failCount ? '\n失效電臺不會自動刪除，請確認後再手動刪除。' : ''));
    } catch (err) {
      showManageToast('❌ 檢測失敗：' + err.message, 6000);
      alert('❌ 檢測失敗：' + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = '🩺 檢測失效電臺';
    }
  }

  async function saveStation() {
    const name = document.getElementById('stationName').value.trim();
    const url = document.getElementById('stationUrl').value.trim();
    const backupUrl = document.getElementById('stationBackupUrl')?.value.trim() || '';
    const note = document.getElementById('stationNote')?.value.trim() || '';
    const category = document.getElementById('stationCategory').value;
    const editIdx = parseInt(document.getElementById('editIndex').value, 10);
    if (!name || !url) return alert('請填寫電臺名稱與串流網址！');
    if (backupUrl && !/^https?:\/\//i.test(backupUrl)) return alert('備用串流網址需以 http:// 或 https:// 開頭！');

    const item = { name, url, category, isHls: url.toLowerCase().includes('.m3u8') };
    if (backupUrl && backupUrl !== url) item.backupUrl = backupUrl;
    if (note) item.note = note;
    if (editIdx >= 0 && Array.isArray(stations[editIdx]?.backupUrls)) item.backupUrls = stations[editIdx].backupUrls;
    if (editIdx >= 0) stations[editIdx] = item;
    else stations.push(item);

    await saveData();
    cancelEdit();
    renderAllLists();
  }

  function editStation(idx) {
    const st = stations[idx];
    document.getElementById('editIndex').value = idx;
    document.getElementById('stationName').value = st.name;
    document.getElementById('stationUrl').value = st.url;
    const backupInput = document.getElementById('stationBackupUrl');
    if (backupInput) backupInput.value = st.backupUrl || (Array.isArray(st.backupUrls) ? st.backupUrls[0] || '' : '');
    const noteInput = document.getElementById('stationNote');
    if (noteInput) noteInput.value = st.note || '';
    document.getElementById('stationCategory').value = st.category || '綜合';
  }

  function cancelEdit() {
    document.getElementById('editIndex').value = '-1';
    document.getElementById('stationName').value = '';
    document.getElementById('stationUrl').value = '';
    const backupInput = document.getElementById('stationBackupUrl');
    if (backupInput) backupInput.value = '';
    const noteInput = document.getElementById('stationNote');
    if (noteInput) noteInput.value = '';
    document.getElementById('stationCategory').value = '綜合';
  }

  async function deleteStation(idx) {
    if (!confirm(`確定要刪除「${stations[idx].name}」嗎？`)) return;
    const removedUrl = stations[idx].url;
    stations.splice(idx, 1);
    favorites = favorites.filter(f => f !== removedUrl);
    if (currentStationIndex === idx) {
      stopAllAudio();
      currentStationIndex = -1;
      document.getElementById('nowPlayingTitle').textContent = '未選擇電臺';
    } else if (currentStationIndex > idx) {
      currentStationIndex--;
    }
    await saveData();
    renderAllLists();
  }
  async function mergeDuplicateStations() {
    if (stations.length <= 1) { showManageToast('目前清單電臺數量不足，無需合併。'); return alert('目前清單電臺數量不足，無需合併。'); }
    showManageToast(`🧹 正在檢查 ${stations.length} 個電臺有無重複…`, 0);

    const seenUrls = new Set();
    const seenNames = new Set();
    const uniqueStations = [];
    let removedCount = 0;

    const playingUrl = (currentStationIndex >= 0 && stations[currentStationIndex])
      ? stations[currentStationIndex].url
      : null;

    stations.forEach(st => {
      const normUrl = normalizeStationUrl(st.url);
      const normName = normalizeStationName(st.name);

      if (seenUrls.has(normUrl) || seenNames.has(normName)) {
        removedCount++;
        if (favorites.includes(st.url)) {
          const kept = uniqueStations.find(u =>
            normalizeStationUrl(u.url) === normUrl ||
            normalizeStationName(u.name) === normName
          );
          if (kept && !favorites.includes(kept.url)) {
            favorites.push(kept.url);
          }
        }
      } else {
        seenUrls.add(normUrl);
        seenNames.add(normName);
        uniqueStations.push(st);
      }
    });

    if (removedCount === 0) {
      showManageToast('✨ 檢查完畢，沒有發現重複電臺。', 5000); return alert('✨ 太棒了！檢查完畢，目前清單中沒有發現任何重複的電臺。');
    }

    showManageToast(`🔍 發現 ${removedCount} 個重複電臺，請確認是否合併。`, 0);
    if (!confirm(`🔍 共偵測到 ${removedCount} 個重複電臺（相同網址或相同名稱），確定要自動合併清理嗎？`)) {
      showManageToast('已取消合併，電臺清單未變更。');
      return;
    }

    stations = uniqueStations;
    const validUrls = new Set(stations.map(s => s.url));
    favorites = favorites.filter(f => validUrls.has(f));

    if (playingUrl) {
      currentStationIndex = stations.findIndex(s => s.url === playingUrl);
    }

    await saveData();
    renderAllLists();
    updateFavButton();
    showManageToast(`✅ 合併完成！已清理 ${removedCount} 個重複電臺，目前共 ${stations.length} 個。`, 6000);
    alert(`✅ 合併完成！已成功清理 ${removedCount} 個重複電臺，目前共有 ${stations.length} 個電臺。`);
  }

  // v6.2 complete backup: station order is the array order; favorites and
  // per-station backup URLs travel with it. Import still accepts the old
  // plain-array JSON and .m3u playlists.
  function sanitizeImportedStation(item) {
    if (!item || typeof item !== 'object') return null;
    const name = String(item.name || '').trim();
    const url = String(item.url || '').trim();
    if (!name || !/^https?:\/\//i.test(url)) return null;
    const clean = {
      name, url,
      category: String(item.category || '綜合').trim() || '綜合',
      isHls: typeof item.isHls === 'boolean' ? item.isHls : url.toLowerCase().includes('.m3u8')
    };
    const backups = [item.backupUrl, ...(Array.isArray(item.backupUrls) ? item.backupUrls : [])]
      .map(u => String(u || '').trim())
      .filter(u => /^https?:\/\//i.test(u) && u !== url);
    const uniqueBackups = [...new Set(backups)];
    if (uniqueBackups.length === 1) clean.backupUrl = uniqueBackups[0];
    else if (uniqueBackups.length > 1) { clean.backupUrl = uniqueBackups[0]; clean.backupUrls = uniqueBackups.slice(1); }
    if (item.note) clean.note = String(item.note).trim();
    if (item.favorite === true || item.isFavorite === true) clean.favorite = true;
    return clean;
  }

  function buildStationBackup() {
    return {
      app: "Roy's Radio",
      backupVersion: 2,
      exportedAt: new Date().toISOString(),
      stations: stations.map(st => sanitizeImportedStation(st)).filter(Boolean),
      favorites: [...new Set(favorites.filter(u => stations.some(s => s.url === u)))]
    };
  }

  function applyImportedStations(importedRaw, favoriteUrls) {
    const imported = [];
    const seen = new Set();
    (importedRaw || []).forEach(item => {
      const clean = sanitizeImportedStation(item);
      if (clean && !seen.has(clean.url)) { seen.add(clean.url); imported.push(clean); }
    });
    if (!imported.length) return { added: 0, updated: 0, total: stations.length, favorites: favorites.length };

    const playingUrl = (currentStationIndex >= 0 && stations[currentStationIndex])
      ? stations[currentStationIndex].url : null;
    const existingByUrl = new Map(stations.map(st => [st.url, st]));
    let added = 0, updated = 0;
    // Backup order first (existing stations keep identity, metadata refreshed);
    // current stations absent from the backup are retained after them, never deleted.
    const ordered = imported.map(clean => {
      const existing = existingByUrl.get(clean.url);
      if (existing) { Object.assign(existing, clean); updated++; return existing; }
      added++; return clean;
    });
    const extras = stations.filter(st => !seen.has(st.url));
    stations = [...ordered, ...extras];

    const validUrls = new Set(stations.map(s => s.url));
    if (Array.isArray(favoriteUrls)) {
      favorites = [...new Set(favoriteUrls.map(u => String(u || '').trim()).filter(u => validUrls.has(u)))];
    } else {
      favorites = [...new Set([
        ...favorites.filter(u => validUrls.has(u)),
        ...imported.filter(s => s.favorite).map(s => s.url)
      ])];
    }
    stations.forEach(st => { delete st.favorite; });
    if (playingUrl) currentStationIndex = stations.findIndex(s => s.url === playingUrl);
    return { added, updated, retained: extras.length, total: stations.length, favorites: favorites.length };
  }

  function exportStationsJSON() {
    const backup = buildStationBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Roys_Radio_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (typeof showManageToast === 'function') {
      showManageToast(`📤 已匯出完整備份：${backup.stations.length} 個電臺（含順序）、${backup.favorites.length} 個收藏。`, 5000);
    }
  }

  function handleImportFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const content = e.target.result;
      let imported = [];
      let favoriteUrls = null; // null = file carries no favorites (old JSON / m3u): keep current
      try {
        if (file.name.toLowerCase().endsWith('.json')) {
          const parsed = JSON.parse(content);
          if (Array.isArray(parsed)) imported = parsed;
          else if (parsed && Array.isArray(parsed.stations)) {
            imported = parsed.stations;
            if (Array.isArray(parsed.favorites)) favoriteUrls = parsed.favorites;
          } else throw new Error('JSON 內找不到電臺清單');
        } else {
          const lines = content.split(/\r?\n/);
          let pendingName = '';
          let pendingCategory = '綜合';
          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('#EXTINF:')) {
              const commaIdx = trimmed.indexOf(',');
              pendingName = commaIdx !== -1 ? trimmed.slice(commaIdx + 1).trim() : '匯入電臺';
              const group = trimmed.match(/group-title="([^"]+)"/i);
              pendingCategory = group ? group[1].trim() : '綜合';
            } else if (trimmed && !trimmed.startsWith('#')) {
              imported.push({ name: pendingName || '匯入電臺', url: trimmed, category: pendingCategory, isHls: trimmed.toLowerCase().includes('.m3u8') });
              pendingName = ''; pendingCategory = '綜合';
            }
          }
        }
        const result = applyImportedStations(imported, favoriteUrls);
        if (!result.added && !result.updated) throw new Error('檔案內沒有可匯入的電臺');
        await saveData();
        renderAllLists();
        if (typeof updateFavButton === 'function') updateFavButton();
        const msg = `📥 匯入完成！新增 ${result.added} 個、更新 ${result.updated} 個，順序已依備份排列；目前共 ${result.total} 個電臺、${result.favorites} 個收藏。`;
        if (typeof showManageToast === 'function') showManageToast(msg, 6000);
        alert(msg);
      } catch (err) {
        alert('檔案格式解析失敗：' + err.message);
      }
      event.target.value = '';
    };
    reader.readAsText(file);
  }

  window.addEventListener('beforeunload', (e) => {
    const isRec = (mediaRecorder && mediaRecorder.state === 'recording') || isDirectStreamRec;
    if (isRec) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  const REC_DB_NAME = 'RoysRadioRecordingsDB';
  const REC_STORE_NAME = 'recordings';

  function openRecDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(REC_DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const dbInst = e.target.result;
        if (!dbInst.objectStoreNames.contains(REC_STORE_NAME)) {
          dbInst.createObjectStore(REC_STORE_NAME, { keyPath: 'id', autoIncrement: true });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function persistRecordingToDB(recObj) {
    try {
      const dbInst = await openRecDB();
      const tx = dbInst.transaction(REC_STORE_NAME, 'readwrite');
      const store = tx.objectStore(REC_STORE_NAME);
      const req = store.add({
        name: recObj.name,
        blob: recObj.blob,
        mimeType: recObj.mimeType,
        time: recObj.time,
        sizeMB: recObj.sizeMB
      });
      req.onsuccess = () => { recObj.dbId = req.result; };
    } catch (e) { console.warn('IndexedDB 儲存錄音失敗:', e); }
  }

  async function removeRecordingFromDB(dbId) {
    if (!dbId) return;
    try {
      const dbInst = await openRecDB();
      const tx = dbInst.transaction(REC_STORE_NAME, 'readwrite');
      tx.objectStore(REC_STORE_NAME).delete(dbId);
    } catch (e) {}
  }

  async function loadRecordingsFromDB() {
    try {
      const dbInst = await openRecDB();
      const tx = dbInst.transaction(REC_STORE_NAME, 'readonly');
      const req = tx.objectStore(REC_STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result || []).reverse();
        items.forEach(item => {
          const url = URL.createObjectURL(item.blob);
          savedRecordings.push({
            dbId: item.id,
            name: item.name,
            url,
            blob: item.blob,
            mimeType: item.mimeType,
            time: item.time,
            sizeMB: item.sizeMB
          });
        });
        if (savedRecordings.length > 0) renderRecordingVault();
      };
    } catch (e) {}
  }

  const _origRenderRecordingVault = renderRecordingVault;
  renderRecordingVault = function() {
    const latest = savedRecordings.at(0);
    if (latest && !latest._persisted) {
      latest._persisted = true;
      persistRecordingToDB(latest);
      const autoDl = document.getElementById('autoDownloadRecChk');
      if (autoDl && autoDl.checked) {
        const a = document.createElement('a');
        a.href = latest.url;
        a.download = latest.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
    }
    _origRenderRecordingVault();
  };

  const _origDeleteRecording = deleteRecording;
  deleteRecording = function(idx) {
    const target = savedRecordings.at(idx);
    if (target && target.dbId) removeRecordingFromDB(target.dbId);
    _origDeleteRecording(idx);
  };
  async function forceUploadCloud() {
    if (!currentUser || !db) return alert('請先登入雲端帳號再使用手動同步功能！');
    if (!confirm(`⬆️ 確定要將目前本機的 ${stations.length} 個電臺與收藏紀錄「強制覆蓋上傳」至雲端嗎？`)) return;
    try {
      clearTimeout(saveDebounceTimer);
      await db.collection('users').doc(currentUser.uid).set({
        stations,
        favorites,
        playHistory,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      alert('✅ 已成功將最新清單強制備份上傳至雲端！');
    } catch (err) {
      alert('❌ 雲端上傳失敗：' + err.message);
    }
  }

  async function forceDownloadCloud() {
    if (!currentUser || !db) return alert('請先登入雲端帳號再使用雲端還原功能！');
    if (!confirm('⬇️ 確定要從雲端下載資料並「強制覆蓋」目前本機的電臺清單嗎？')) return;
    try {
      const docSnap = await db.collection('users').doc(currentUser.uid).get();
      if (!docSnap.exists) return alert('⚠️ 雲端目前尚無任何備份資料！');
      const data = docSnap.data();
      stations = (data.stations && data.stations.length) ? data.stations : [...PRESET_STATIONS];
      favorites = data.favorites || [];
      playHistory = data.playHistory || [];
      localStorage.setItem('roy_stations', JSON.stringify(stations));
      localStorage.setItem('roy_favs', JSON.stringify(favorites));
      localStorage.setItem('roy_history', JSON.stringify(playHistory));
      renderAllLists();
      updateFavButton();
      alert(`✅ 已成功從雲端還原 ${stations.length} 個電臺與收藏紀錄！`);
    } catch (err) {
      alert('❌ 從雲端還原失敗：' + err.message);
    }
  }
  saveStation = async function() {
    const name = document.getElementById('stationName').value.trim();
    const url = document.getElementById('stationUrl').value.trim();
    const category = document.getElementById('stationCategory').value;
    const note = (document.getElementById('stationNote')?.value || '').trim();
    const editIdx = parseInt(document.getElementById('editIndex').value, 10);
    if (!name || !url) return alert('請填寫電臺名稱與串流網址！');

    const item = { name, url, category, note, isHls: url.toLowerCase().includes('.m3u8') };
    if (editIdx >= 0) stations[editIdx] = item;
    else stations.push(item);

    await saveData();
    cancelEdit();
    renderAllLists();
  };

  const _origEditStation = editStation;
  editStation = function(idx) {
    _origEditStation(idx);
    const noteInput = document.getElementById('stationNote');
    if (noteInput && stations.at(idx)) {
      noteInput.value = stations.at(idx).note || '';
    }
  };

  const _origCancelEdit = cancelEdit;
  cancelEdit = function() {
    _origCancelEdit();
    const noteInput = document.getElementById('stationNote');
    if (noteInput) noteInput.value = '';
  };

  loadRecordingsFromDB();
  if (localStorage.getItem('roy_auto_dl_rec') === '1') {
    const chk = document.getElementById('autoDownloadRecChk');
    if (chk) chk.checked = true;
  }

  loadLocalData();
  renderListeningStats();

