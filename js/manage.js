// Keyboard shortcuts, quick grid, station management, import/export, recording DB, cloud force sync.
  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    if (document.getElementById('authModal').classList.contains('show')) { if (e.code === 'Escape') closeAuthModal(); return; }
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
    const grid = document.getElementById('quickStationGrid');
    const btn = document.getElementById('toggleQuickGridBtn');
    if (!grid || !btn) return;
    if (typeof forceState === 'boolean') {
      grid.classList.toggle('hidden', !forceState);
    } else {
      grid.classList.toggle('hidden');
    }
    const isHidden = grid.classList.contains('hidden');
    localStorage.setItem('roy_quick_grid_open', isHidden ? '0' : '1');
    btn.textContent = isHidden ? '⚡ 快捷選台牆 ▼' : '⚡ 快捷選台牆 ▲';
  }

  function toggleAdminPanel() {
    const content = document.getElementById('adminPanelContent');
    const arrow = document.getElementById('adminArrow');
    content.classList.toggle('open');
    const isOpen = content.classList.contains('open');
    arrow.textContent = isOpen ? '▲ 收合' : '▼ 展開';
    const header = document.querySelector('.collapsible-header');
    if (header) header.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }

  let isManageGrouped = localStorage.getItem('roy_manage_grouped') === '1';
  let collapsedCats = JSON.parse(localStorage.getItem('roy_collapsed_cats') || '{}');
  let dragSrcIndex = -1;

  function toggleManageGroupView() {
    isManageGrouped = !isManageGrouped;
    localStorage.setItem('roy_manage_grouped', isManageGrouped ? '1' : '0');
    const btn = document.getElementById('toggleGroupViewBtn');
    if (btn) btn.textContent = isManageGrouped ? '📋 切換為全部平鋪（可拖曳排序）' : '📂 依分類折疊檢視';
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
    const dragAttr = isManageGrouped ? '' : `draggable="true" data-idx="${idx}" ondragstart="onDragStart(event, ${idx})" ondragover="onDragOver(event)" ondragleave="onDragLeave(event)" ondrop="onDropStation(event, ${idx})" ondragend="onDragEnd(event)"`;
    const handleHtml = isManageGrouped ? '' : `<span class="drag-handle" ontouchstart="onTouchDragStart(event, ${idx})" title="按住上下拖曳排序">⠿</span>`;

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
    if (toggleBtn) toggleBtn.textContent = isManageGrouped ? '📋 切換為全部平鋪（可拖曳排序）' : '📂 依分類折疊檢視';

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
 if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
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
   startItem.classList.remove('dragging');
   if (currentOverItem) {
     currentOverItem.classList.remove('drag-over');
     const targetIdx = parseInt(currentOverItem.getAttribute('data-idx'), 10);
     if (!isNaN(targetIdx)) await reorderStation(idx, targetIdx);
   }
 };

 document.addEventListener('touchmove', onTouchMove, { passive: false });
 document.addEventListener('touchend', onTouchEnd);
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

  async function checkAllStationsHealth() {
    if (!stations.length) return showToast('目前清單沒有任何電臺！');
    const btn = document.getElementById('healthCheckBtn');
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = '⏳ 檢測中...';

    const CORS_PROXY = "https:" + "//radio-proxy.ming-answer.workers.dev/?url=";
    stations.forEach(st => { stationHealthMap[st.url] = 'checking'; });
    renderAllLists();

    // Headers are enough to judge liveness: cancel the body immediately so
    // checking a live stream does not download audio in the background.
    const probe = async (target, timeoutMs) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(target, { signal: controller.signal, redirect: 'follow' });
        // HLS playlists are tiny; read them fully. Cancelling a gzipped
        // playlist body mid-stream makes Chrome log
        // ERR_CONTENT_DECODING_FAILED (seen with stream.pbs.gov.tw).
        const ctype = res.headers.get('content-type') || '';
        if (/mpegurl/i.test(ctype) || /\.m3u8(\?|$)/i.test(target)) {
          await res.text().catch(() => {});
        } else if (res.body) {
          res.body.cancel().catch(() => {});
        }
        return res.ok;
      } catch (e) {
        return false;
      } finally {
        clearTimeout(timer);
      }
    };
    const testOne = async (url) => {
      // Revma redirects https streams to plain-http edge hosts, so a direct
      // probe from this https page is blocked as mixed content and spams
      // the console. Probe those through the proxy only.
      let host = '';
      try { host = new URL(url).hostname; } catch (e) {}
      if (!host.endsWith('.rcs.revma.com') && await probe(url, 6000)) return 'ok';
      return (await probe(CORS_PROXY + encodeURIComponent(url), 7000)) ? 'ok' : 'fail';
    };

    // Limited parallelism: much faster than one-by-one without hammering.
    const queue = [...stations];
    const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
      while (queue.length) {
        const st = queue.shift();
        stationHealthMap[st.url] = await testOne(st.url);
        renderAllLists();
      }
    });
    await Promise.all(workers);

    // Persist results so 🔴 markers survive reloads (see stations.js).
    try {
      const saved = {};
      stations.forEach(st => { saved[st.url] = { status: stationHealthMap[st.url], at: Date.now() }; });
      localStorage.setItem('roy_station_health', JSON.stringify(saved));
    } catch (e) {}

    btn.disabled = false;
    btn.textContent = '🩺 檢測失效電臺';
    const failCount = stations.filter(st => stationHealthMap[st.url] === 'fail').length;
    showToast(`🩺 全清單檢測完成！共 ${stations.length} 個電臺，其中 ${failCount} 個疑似連線異常（已標記 🔴）。`);
  }

  async function saveStation() {
    const name = document.getElementById('stationName').value.trim();
    const url = document.getElementById('stationUrl').value.trim();
    const category = document.getElementById('stationCategory').value;
    const editIdx = parseInt(document.getElementById('editIndex').value, 10);
    if (!name || !url) return showToast('請填寫電臺名稱與串流網址！');

    const item = { name, url, category, isHls: url.toLowerCase().includes('.m3u8') };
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
    document.getElementById('stationCategory').value = st.category || '綜合';
  }

  function cancelEdit() {
    document.getElementById('editIndex').value = '-1';
    document.getElementById('stationName').value = '';
    document.getElementById('stationUrl').value = '';
    document.getElementById('stationCategory').value = '綜合';
  }

  async function deleteStation(idx) {
    if (!await showConfirm(`確定要刪除「${stations[idx].name}」嗎？`, { danger: true, okText: '刪除' })) return;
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
    if (stations.length <= 1) return showToast('目前清單電臺數量不足，無需合併。');

    const seenUrls = new Set();
    const seenNames = new Set();
    const uniqueStations = [];
    let removedCount = 0;

    const playingUrl = (currentStationIndex >= 0 && stations[currentStationIndex])
      ? stations[currentStationIndex].url
      : null;

    stations.forEach(st => {
      const normUrl = st.url.trim().replace(/\/+$/, '').toLowerCase();
      const normName = st.name.trim().toLowerCase();

      if (seenUrls.has(normUrl) || seenNames.has(normName)) {
        removedCount++;
        if (favorites.includes(st.url)) {
          const kept = uniqueStations.find(u =>
            u.url.trim().replace(/\/+$/, '').toLowerCase() === normUrl ||
            u.name.trim().toLowerCase() === normName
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
      return showToast('✨ 太棒了！檢查完畢，目前清單中沒有發現任何重複的電臺。');
    }

    if (!await showConfirm(`🔍 共偵測到 ${removedCount} 個重複電臺（相同網址或相同名稱），確定要自動合併清理嗎？`)) {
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
    showToast(`✅ 合併完成！已成功清理 ${removedCount} 個重複電臺，目前共有 ${stations.length} 個電臺。`);
  }

  function exportStationsJSON() {
    const blob = new Blob([JSON.stringify(stations, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Roys_Radio_Stations_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const content = e.target.result;
      let imported = [];
      try {
        if (file.name.toLowerCase().endsWith('.json')) {
          const parsed = JSON.parse(content);
          if (Array.isArray(parsed)) imported = parsed.filter(item => item.name && item.url);
        } else {
          const lines = content.split(/\r?\n/);
          let pendingName = '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('#EXTINF:')) {
              const commaIdx = trimmed.indexOf(',');
              pendingName = commaIdx !== -1 ? trimmed.slice(commaIdx + 1).trim() : '匯入電臺';
            } else if (trimmed && !trimmed.startsWith('#')) {
              imported.push({ name: pendingName || '匯入電臺', url: trimmed, category: '綜合', isHls: trimmed.toLowerCase().includes('.m3u8') });
              pendingName = '';
            }
          }
        }
        let added = 0;
        imported.forEach(item => {
          if (!stations.some(s => s.url === item.url)) {
            stations.push({ name: item.name, url: item.url, category: item.category || '綜合', isHls: item.url.toLowerCase().includes('.m3u8') });
            added++;
          }
        });
        await saveData();
        renderAllLists();
        showToast(`📥 匯入完成！共新增 ${added} 個不重複電臺。`);
      } catch (err) {
        showToast('檔案格式解析失敗：' + err.message);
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
    if (!currentUser || !db) return showToast('請先登入雲端帳號再使用手動同步功能！');
    if (!await showConfirm(`⬆️ 確定要將目前本機的 ${stations.length} 個電臺與收藏紀錄「強制覆蓋上傳」至雲端嗎？`, { danger: true })) return;
    try {
      clearTimeout(saveDebounceTimer);
      await db.collection('users').doc(currentUser.uid).set({
        stations,
        favorites,
        playHistory,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      showToast('✅ 已成功將最新清單強制備份上傳至雲端！');
    } catch (err) {
      showToast('❌ 雲端上傳失敗：' + err.message);
    }
  }

  async function forceDownloadCloud() {
    if (!currentUser || !db) return showToast('請先登入雲端帳號再使用雲端還原功能！');
    if (!await showConfirm('⬇️ 確定要從雲端下載資料並「強制覆蓋」目前本機的電臺清單嗎？', { danger: true })) return;
    try {
      const docSnap = await db.collection('users').doc(currentUser.uid).get();
      if (!docSnap.exists) return showToast('⚠️ 雲端目前尚無任何備份資料！');
      const data = docSnap.data();
      stations = (data.stations && data.stations.length) ? data.stations : [...PRESET_STATIONS];
      favorites = data.favorites || [];
      playHistory = data.playHistory || [];
      localStorage.setItem('roy_stations', JSON.stringify(stations));
      localStorage.setItem('roy_favs', JSON.stringify(favorites));
      localStorage.setItem('roy_history', JSON.stringify(playHistory));
      renderAllLists();
      updateFavButton();
      showToast(`✅ 已成功從雲端還原 ${stations.length} 個電臺與收藏紀錄！`);
    } catch (err) {
      showToast('❌ 從雲端還原失敗：' + err.message);
    }
  }
  saveStation = async function() {
    const name = document.getElementById('stationName').value.trim();
    const url = document.getElementById('stationUrl').value.trim();
    const category = document.getElementById('stationCategory').value;
    const note = (document.getElementById('stationNote')?.value || '').trim();
    const editIdx = parseInt(document.getElementById('editIndex').value, 10);
    if (!name || !url) return showToast('請填寫電臺名稱與串流網址！');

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

