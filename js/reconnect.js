// ============================================================
// Stream resilience: auto-reconnect with exponential backoff + jitter,
// stall watchdog (waiting/stalled + currentTime freeze detection),
// HLS fatal-error classification, online/offline + visibility recovery.
// Guards: never reconnect after user pause / sleep-timer stop,
// never run parallel reconnect timers (no reconnect storms).
// Loaded before player.js; calls startStream()/setStatus() at runtime.
// ============================================================
  let retryCount = 0;
  let useNativeFallback = false;
  const MAX_RETRIES = 8;
  let retryTimer = null;
  let isUserPaused = true;
  let stallDebounceTimer = null;
  let streamGeneration = 0;      // increments on every startStream(); stale callbacks check it
  let isSwitchingStream = false; // suppress error events fired by stopAllAudio() during a switch
  let hlsNetworkRecoveries = 0;
  let hlsMediaRecoveries = 0;
  let lastProgressTime = -1;
  let lastProgressAt = 0;
  let awaitingUserGesture = false; // play() blocked by autoplay policy: only a tap can recover
  let streamLoadFailed = false;    // gave up reconnecting: play button must restart, not pause
  let stallWatchdogId = null;
  // v6.2 stream failover chain: retry current URL -> station backup URL(s)
  // -> next unvisited station. Bounded by visited set (never loops forever);
  // a successful 'playing' or a manual station tap resets the chain.
  let activeStreamUrl = '';
  let failoverVisited = new Set();
  let failoverUrlIndex = 0; // 0 = primary, 1.. = backupUrl/backupUrls
  let failoverInProgress = false;

  function stationStreamUrls(st) {
    if (!st) return [];
    const raw = [st.url, st.backupUrl, ...(Array.isArray(st.backupUrls) ? st.backupUrls : [])];
    return [...new Set(raw.map(u => String(u || '').trim()).filter(u => /^https?:\/\//i.test(u)))];
  }
  function resetFailoverChain(idx) {
    failoverVisited = new Set(typeof idx === 'number' && idx >= 0 ? [idx] : []);
    failoverUrlIndex = 0;
    failoverInProgress = false;
  }
  function hasNextBackupUrl() {
    const st = stations[currentStationIndex];
    return !!st && failoverUrlIndex + 1 < stationStreamUrls(st).length;
  }
  function tryStreamFailover(reason) {
    if (isUserPaused || currentStationIndex < 0 || !stations.length) return false;
    if (!navigator.onLine) return false; // offline: wait for 'online', don't burn stations
    const st = stations[currentStationIndex];
    const urls = stationStreamUrls(st);
    if (failoverUrlIndex + 1 < urls.length) {
      failoverUrlIndex++;
      failoverInProgress = true;
      setStatus('切換備用串流', 'warn', `🔀 主串流失效，改用備用網址 ${failoverUrlIndex}/${urls.length - 1}...`);
      stopTitleMarquee('🔀 [備用串流]');
      startStream(currentStationIndex, false, false, urls[failoverUrlIndex], true);
      return true;
    }
    for (let step = 1; step < stations.length; step++) {
      const candidate = (currentStationIndex + step) % stations.length;
      if (failoverVisited.has(candidate)) continue;
      failoverVisited.add(candidate);
      failoverUrlIndex = 0;
      failoverInProgress = true;
      setStatus('自動切換電臺', 'warn', `⏭️ ${st ? st.name : '目前電臺'} 無法播放，改播下一台：${stations[candidate].name}`);
      stopTitleMarquee('⏭️ [自動下一台]');
      startStream(candidate, false, false, '', true);
      return true;
    }
    return false; // every station already tried in this chain
  }

  function reconnectBackoffDelay(attempt) {
    const base = Math.min(30000, 1000 * Math.pow(2, Math.max(0, attempt - 1))); // 1s,2s,4s,... cap 30s
    return base + Math.floor(Math.random() * 1000); // jitter 0-1s
  }
  function cancelReconnect() {
    clearTimeout(retryTimer);
    retryTimer = null;
    clearTimeout(stallDebounceTimer);
    stallDebounceTimer = null;
  }
  function resetReconnect() {
    retryCount = 0;
    useNativeFallback = false; // one-shot per station attempt, not once per page lifetime
    hlsNetworkRecoveries = 0;
    hlsMediaRecoveries = 0;
    cancelReconnect();
  }
  function noteStreamProgress() {
    lastProgressTime = activeAudio ? activeAudio.currentTime : -1;
    lastProgressAt = Date.now();
  }
  function onStreamPlaying() {
    resetReconnect();
    // Success ends the chain; keep failoverUrlIndex/activeStreamUrl so a
    // later drop retries the URL that actually worked, then fails over onward.
    failoverVisited = new Set(currentStationIndex >= 0 ? [currentStationIndex] : []);
    failoverInProgress = false;
    noteStreamProgress();
  }

  function tryNativeFallback() {
    // One-shot CORS-free fallback on the plain <audio> element (original behaviour,
    // now at attempt 3 instead of a fixed retryCount===2 check inside the error path).
    if (useNativeFallback || !nativeAudio || currentStationIndex < 0) return false;
    useNativeFallback = true;
    isSwitchingStream = true;
    stopAllAudio();
    isSwitchingStream = false;
    activeAudio = nativeAudio;
    isVisSimulated = true;
    setStatus('切換相容模式', 'warn', '🔄 啟用無 CORS 備援播放...');
    activeAudio.volume = document.getElementById('volumeSlider').value;
    activeAudio.src = activeStreamUrl || stations[currentStationIndex].url;
    noteStreamProgress();
    if (typeof setupMediaSession === 'function') setupMediaSession(stations[currentStationIndex]);
    const p = activeAudio.play();
    if (p && p.catch) p.catch(err => {
      if (err && err.name === 'NotAllowedError' && typeof handlePlayPromise === 'function') {
        handlePlayPromise(Promise.reject(err), streamGeneration);
      } else handleStreamError('native-fallback');
    });
    return true;
  }

  function scheduleReconnect(reason) {
    if (isUserPaused || currentStationIndex < 0) return;
    if (retryTimer) return; // already scheduled: no storm
    if (!navigator.onLine) {
      setStatus('離線等待中', 'err', '📴 網路離線，恢復後自動重連...');
      stopTitleMarquee('📴 [離線等待]');
      return; // 'online' handler resumes
    }
    if (retryCount === 3 && tryNativeFallback()) return;
    // After a few retries, fail over instead of waiting out all 8:
    // backup URL first; stations reached by failover also move on quickly.
    if (retryCount >= 3 && (hasNextBackupUrl() || failoverInProgress)) {
      if (tryStreamFailover(reason)) return;
    }
    if (retryCount >= MAX_RETRIES) {
      if (tryStreamFailover(reason)) return;
      streamLoadFailed = true;
      const btn = document.getElementById('playPauseBtn');
      if (btn) btn.textContent = '▶ 播放';
      setStatus('連線失敗', 'err', '❌ 重連、備用網址與下一台都已嘗試，請檢查網路或按播放手動重試');
      stopTitleMarquee('❌ [連線失敗]');
      if (typeof syncMediaSessionState === 'function') syncMediaSessionState();
      return;
    }
    retryCount++;
    const delay = reconnectBackoffDelay(retryCount);
    const secs = Math.max(1, Math.round(delay / 1000));
    setStatus('斷線重連中', 'err', `🔄 ${secs} 秒後進行第 ${retryCount}/${MAX_RETRIES} 次重連${reason ? `（${reason}）` : ''}...`);
    stopTitleMarquee(`🔄 [重連 ${retryCount}/${MAX_RETRIES}]`);
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (!isUserPaused && currentStationIndex >= 0) startStream(currentStationIndex, false, true, activeStreamUrl, failoverInProgress);
    }, delay);
  }

  function handleStreamError(reason) {
    if (isUserPaused || isSwitchingStream || currentStationIndex < 0) return;
    scheduleReconnect(reason || '串流錯誤');
  }

  // HLS.js fatal errors: recover in place when possible, rebuild only as last resort.
  function handleHlsFatalError(data, hlsInstance, generation) {
    if (generation !== streamGeneration || isUserPaused) return;
    if (!data || !data.fatal) {
      // Non-fatal (e.g. bufferStalledError): watchdog decides if it becomes a freeze.
      return;
    }
    const type = data.type;
    if (typeof Hls !== 'undefined' && type === Hls.ErrorTypes.NETWORK_ERROR && hlsNetworkRecoveries < 3) {
      hlsNetworkRecoveries++;
      setStatus('訊號重整中', 'warn', `🔄 恢復 HLS 連線 (${hlsNetworkRecoveries}/3)...`);
      const wait = reconnectBackoffDelay(hlsNetworkRecoveries);
      setTimeout(() => {
        if (generation === streamGeneration && !isUserPaused && hlsInstance === hls) {
          try { hlsInstance.startLoad(); } catch (e) { scheduleReconnect('HLS 網路錯誤'); }
        }
      }, wait);
      return;
    }
    if (typeof Hls !== 'undefined' && type === Hls.ErrorTypes.MEDIA_ERROR && hlsMediaRecoveries < 2) {
      hlsMediaRecoveries++;
      setStatus('訊號重整中', 'warn', `🔄 修復 HLS 媒體錯誤 (${hlsMediaRecoveries}/2)...`);
      try { hlsInstance.recoverMediaError(); return; } catch (e) { /* fall through to rebuild */ }
    }
    if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
    scheduleReconnect('HLS 致命錯誤');
  }

  function onStreamStall(kind) {
    if (isUserPaused || currentStationIndex < 0 || awaitingUserGesture || streamLoadFailed) return;
    clearTimeout(stallDebounceTimer);
    const check = () => {
      stallDebounceTimer = null;
      if (isUserPaused || !activeAudio || awaitingUserGesture || streamLoadFailed) return;
      if (activeAudio.currentTime !== lastProgressTime) { noteStreamProgress(); return; }
      // currentTime has not advanced: dead stream once past the grace period.
      // Recheck until then instead of firing once early and never again
      // (the old one-shot check was the "stuck on 載入中 forever" path).
      if (Date.now() - lastProgressAt > 12000) { scheduleReconnect('卡頓逾時'); return; }
      setStatus('緩衝中', 'warn', kind === 'stalled' ? '⚠️ 串流停滯，監測恢復中...' : '⏳ 網路緩衝中...');
      stallDebounceTimer = setTimeout(check, 4000);
    };
    stallDebounceTimer = setTimeout(check, 2500);
  }

  function startStallWatchdog() {
    if (stallWatchdogId) return;
    noteStreamProgress();
    stallWatchdogId = setInterval(() => {
      if (isUserPaused || currentStationIndex < 0 || !activeAudio || awaitingUserGesture || streamLoadFailed) {
        noteStreamProgress();
        return;
      }
      if (activeAudio.currentTime !== lastProgressTime) {
        noteStreamProgress();
        return;
      }
      // currentTime frozen while supposedly loading/playing. Do not exempt
      // paused=true (iOS keeps paused=true while a play() is pending) or
      // readyState>=3 (iOS HLS can report data yet never advance): both
      // used to leave the page on 載入中 with no sound and no retry.
      if (Date.now() - lastProgressAt > 15000) {
        lastProgressAt = Date.now(); // avoid re-firing every tick while reconnect is pending
        scheduleReconnect('播放凍結');
      }
    }, 4000);
  }
  startStallWatchdog();

  window.addEventListener('online', () => {
    if (isUserPaused || currentStationIndex < 0) return;
    cancelReconnect();
    retryCount = Math.max(0, retryCount - 1);
    setStatus('網路已恢復', 'warn', '🔄 正在自動重連電臺...');
    startStream(currentStationIndex, false, true, activeStreamUrl, failoverInProgress);
  });
  window.addEventListener('offline', () => {
    if (isUserPaused || currentStationIndex < 0) return;
    cancelReconnect();
    setStatus('離線等待中', 'err', '📴 網路離線，恢復後自動重連...');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (typeof syncMediaSessionState === 'function') syncMediaSessionState();
    if (isUserPaused || currentStationIndex < 0 || !activeAudio || awaitingUserGesture) return;
    // Returning to foreground: if the OS paused us or the stream froze in background, recover.
    if (activeAudio.paused) {
      const p = activeAudio.play();
      if (p && p.catch) p.catch(err => {
        if (err && err.name === 'NotAllowedError' && typeof handlePlayPromise === 'function') {
          handlePlayPromise(Promise.reject(err), streamGeneration);
        } else scheduleReconnect('回前景恢復');
      });
    } else if (Date.now() - lastProgressAt > 20000 && activeAudio.currentTime === lastProgressTime) {
      scheduleReconnect('背景凍結');
    } else {
      noteStreamProgress();
    }
  });
