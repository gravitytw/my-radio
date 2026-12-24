// Restore session, PWA update, safeguard backup, version sync.
  (function restoreLastSession() {
    applyEqPreset(currentEqPreset);
    if (localStorage.getItem('roy_quick_grid_open') === '1') {
      toggleQuickGrid(true);
    }
    const savedVol = localStorage.getItem('roy_saved_volume');
    if (savedVol !== null) {
      const v = parseFloat(savedVol);
      audio.volume = v;
      if (nativeAudio) nativeAudio.volume = v;
      const slider = document.getElementById('volumeSlider');
      if (slider) slider.value = savedVol;
    }
    const lastUrl = localStorage.getItem('roy_last_station_url');
    if (lastUrl && stations.length > 0) {
      const foundIdx = stations.findIndex(s => s.url === lastUrl);
      if (foundIdx >= 0) {
        const banner = document.getElementById('resumeBanner');
        const txt = document.getElementById('resumeText');
        if (banner && txt) {
          txt.textContent = `🎧 上次收聽：${stations[foundIdx].name}`;
          banner.classList.remove('hidden');
        }
      }
    }
  })();

  function resumeLastStation() {
    const lastUrl = localStorage.getItem('roy_last_station_url');
    const foundIdx = stations.findIndex(s => s.url === lastUrl);
    if (foundIdx >= 0) startStream(foundIdx);
  }

  let newSwWorker = null;
  function applyPwaUpdate() {
    if (newSwWorker) {
      newSwWorker.postMessage({ type: 'SKIP_WAITING' });
    }
    window.location.reload();
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        if (reg.waiting) {
          newSwWorker = reg.waiting;
          const bar = document.getElementById('pwaUpdateBanner');
          if (bar) bar.classList.remove('hidden');
        }
        // Long-lived sessions (car mode, PWA) also notice new versions:
        // re-check every 30 min and whenever the page becomes visible.
        const checkForUpdate = () => { reg.update().catch(() => {}); };
        setInterval(checkForUpdate, 30 * 60 * 1000);
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) checkForUpdate();
        });
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              newSwWorker = installing;
              const bar = document.getElementById('pwaUpdateBanner');
              if (bar) bar.classList.remove('hidden');
            }
          });
        });
      }).catch(() => {});
    });
  }
  // === 終極防後悔優化模組：跨時段動態島刷新 + IndexedDB 離線雙重備份 ===
  (function initUltimateSafeguard() {
    // 1. 跨時段自動更新動態島 Emoji（不中斷音樂）
    let lastCheckedHour = new Date().getHours();
    setInterval(() => {
      const currentHour = new Date().getHours();
      if (currentHour !== lastCheckedHour) {
        lastCheckedHour = currentHour;
        if (activeAudio && !activeAudio.paused && currentStationIndex >= 0 && stations[currentStationIndex]) {
          const icyText = document.getElementById('icyMetadata')?.textContent || '';
          const cleanSong = icyText.startsWith('🎵 正在播放：') ? icyText.replace('🎵 正在播放：', '') : '';
          setupMediaSession(stations[currentStationIndex], cleanSong);
        }
      }
    }, 60000);

    // 2. IndexedDB 本地防遺失雙重備份（對抗 iOS 7天清理機制）
    const DB_NAME = 'RoyRadioSafeVault';
    const STORE_NAME = 'backup';

    function openSafeDB() {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }

    async function backupToSafeVault() {
      try {
        const idb = await openSafeDB();
        const tx = idb.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({
          stations: localStorage.getItem('roy_stations'),
          favs: localStorage.getItem('roy_favs'),
          stats: localStorage.getItem('roy_listening_stats'),
          eqMap: localStorage.getItem('roy_station_eq_map'),
          savedAt: Date.now()
        }, 'latest');
      } catch (e) {}
    }

    async function restoreFromSafeVaultIfNeeded() {
      try {
        // 如果 localStorage 裡的電台被系統清空，自動從 IndexedDB 救回
        if (!localStorage.getItem('roy_stations')) {
          const idb = await openSafeDB();
          const tx = idb.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get('latest');
          req.onsuccess = () => {
            const data = req.result;
            if (data && data.stations) {
              localStorage.setItem('roy_stations', data.stations);
              if (data.favs) localStorage.setItem('roy_favs', data.favs);
              if (data.stats) localStorage.setItem('roy_listening_stats', data.stats);
              if (data.eqMap) localStorage.setItem('roy_station_eq_map', data.eqMap);
              if (typeof loadLocalData === 'function') loadLocalData();
            }
          };
        }
      } catch (e) {}
    }

    // 啟動時先檢查是否需要救援，之後每 30 秒自動鏡像備份一次
    restoreFromSafeVaultIfNeeded();
    setInterval(backupToSafeVault, 30000);
  })();
  // === 全自動版本號與更新時間同步器（日後更新只需改這兩行） ===
    // === 全自動版本號與更新時間同步器（日後更新只需改這兩行） ===
  const APP_VERSION = 'v5.1.1';
  const APP_BUILD_TIME = '2026-12-24';

  (function syncAppVersionAndTimeUI() {
    const h1 = document.querySelector('h1');
    if (h1) {
      h1.innerHTML = h1.innerHTML.replace(/v\d+(\.\d+)+/i, APP_VERSION);
      let buildTag = document.getElementById('appBuildTimeTag');
      if (!buildTag) {
        buildTag = document.createElement('span');
        buildTag.id = 'appBuildTimeTag';
        buildTag.style.cssText = 'display:inline-block; font-size:0.75rem; font-weight:normal; color:var(--text-dim); margin-left:10px; vertical-align:middle; letter-spacing:0;';
        h1.appendChild(buildTag);
      }
      buildTag.textContent = `(更新：${APP_BUILD_TIME})`;
    }
    if (/v\d+(\.\d+)+/i.test(document.title)) {
      document.title = document.title.replace(/v\d+(\.\d+)+/i, APP_VERSION);
    }
  })();


  // Single-source version: version.json is authoritative when reachable (same file
  // deployed to GitHub Pages + Firebase). Falls back to APP_VERSION above (file:// etc).
  (function syncVersionJson() {
    try {
      fetch('./version.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(v => {
        if (!v || !v.version) return;
        const label = 'v' + String(v.version).replace(/^v/i, '');
        const h1 = document.querySelector('h1');
        if (h1) h1.innerHTML = h1.innerHTML.replace(/v\d+(\.\d+)+/i, label);
        if (/v\d+(\.\d+)+/i.test(document.title)) document.title = document.title.replace(/v\d+(\.\d+)+/i, label);
        const tag = document.getElementById('appBuildTimeTag');
        if (tag && v.buildTime) tag.textContent = `(更新：${v.buildTime})`;
      }).catch(() => {});
    } catch (e) {}
  })();
