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
  let stallWatchdogId = null;
  // Loading watchdog: separate from the stall watchdog below. While a stream
  // is still loading, the <audio> element reports paused=true, so the stall
  // watchdog's "paused = user paused" exemption used to reset its progress
  // clock forever and a stream stuck in loading never retried. This timer is
  // armed on every startStream() and only cleared by a real 'playing' event,
  // a user pause/stop, or an autoplay block: if playback has not started
  // within 15s, reconnect.
  const LOAD_TIMEOUT_MS = 15000;
  let loadWatchdogTimer = null;
  let awaitingUserPlay = false; // autoplay blocked: wait for the play button, never auto-retry

  function clearLoadWatchdog() {
    clearTimeout(loadWatchdogTimer);
    loadWatchdogTimer = null;
  }
  function armLoadWatchdog(generation) {
    clearLoadWatchdog();
    loadWatchdogTimer = setTimeout(() => {
      loadWatchdogTimer = null;
      if (generation !== streamGeneration || isUserPaused || awaitingUserPlay) return;
      if (currentStationIndex < 0) return;
      scheduleReconnect('載入逾時 15 秒');
    }, LOAD_TIMEOUT_MS);
  }
  // Autoplay was blocked (common on iOS when a reconnect/resume happens
  // without a user gesture). Stop every rescue timer so we do not loop
  // against the browser policy, and make badge/button/marquee agree:
  // nothing is playing and the next action is pressing play.
  function markAwaitingUserPlay() {
    awaitingUserPlay = true;
    isUserPaused = true;
    clearLoadWatchdog();
    cancelReconnect();
    setStatus('等待播放', 'warn', '👆 瀏覽器阻擋自動播放，請按播放鍵');
    stopTitleMarquee('👆 [請按播放]');
    document.getElementById('playPauseBtn').textContent = '▶ 播放';
    if (typeof syncMediaSessionState === 'function') syncMediaSessionState();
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
    hlsNetworkRecoveries = 0;
    hlsMediaRecoveries = 0;
    cancelReconnect();
  }
  function noteStreamProgress() {
    lastProgressTime = activeAudio ? activeAudio.currentTime : -1;
    lastProgressAt = Date.now();
  }
  function onStreamPlaying() {
    awaitingUserPlay = false;
    clearLoadWatchdog();
    resetReconnect();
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
    activeAudio.src = stations[currentStationIndex].url;
    if (typeof setupMediaSession === 'function') setupMediaSession(stations[currentStationIndex]);
    armLoadWatchdog(streamGeneration);
    const p = activeAudio.play();
    if (p && p.catch) p.catch(err => {
      if (err && err.name === 'AbortError') return;
      if (err && err.name === 'NotAllowedError') { markAwaitingUserPlay(); return; }
      handleStreamError('native-fallback');
    });
    return true;
  }

  function scheduleReconnect(reason) {
    if (isUserPaused || awaitingUserPlay || currentStationIndex < 0) return;
    clearLoadWatchdog(); // the retry's startStream() re-arms it
    if (retryTimer) return; // already scheduled: no storm
    if (!navigator.onLine) {
      setStatus('離線等待中', 'err', '📴 網路離線，恢復後自動重連...');
      stopTitleMarquee('📴 [離線等待]');
      return; // 'online' handler resumes
    }
    if (retryCount === 3 && tryNativeFallback()) return;
    if (retryCount >= MAX_RETRIES) {
      // Give up cleanly: intent becomes "paused" so badge, button and the
      // next tap (manual retry via resumePlayback) all agree.
      isUserPaused = true;
      setStatus('連線失敗', 'err', '❌ 已達最大重連次數，請檢查網址或按播放手動重試');
      stopTitleMarquee('❌ [連線失敗]');
      document.getElementById('playPauseBtn').textContent = '▶ 播放';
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
      if (!isUserPaused && currentStationIndex >= 0) startStream(currentStationIndex, false, true);
    }, delay);
  }

  function handleStreamError(reason) {
    if (isUserPaused || awaitingUserPlay || isSwitchingStream || currentStationIndex < 0) return;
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
    if (isUserPaused || currentStationIndex < 0) return;
    clearTimeout(stallDebounceTimer);
    stallDebounceTimer = setTimeout(() => {
      if (isUserPaused || !activeAudio) return;
      if (activeAudio.paused) return; // pause path owns this state
      setStatus('緩衝中', 'warn', kind === 'stalled' ? '⚠️ 串流停滯，監測恢復中...' : '⏳ 網路緩衝中...');
      // If currentTime has not advanced for 12s, treat as a dead stream.
      if (Date.now() - lastProgressAt > 12000) scheduleReconnect('卡頓逾時');
    }, 2500);
  }

  function startStallWatchdog() {
    if (stallWatchdogId) return;
    noteStreamProgress();
    stallWatchdogId = setInterval(() => {
      // Paused here means either user pause / autoplay block (both own the
      // state) or still loading, which the load watchdog above covers.
      if (isUserPaused || awaitingUserPlay || currentStationIndex < 0 || !activeAudio || activeAudio.paused) {
        noteStreamProgress();
        return;
      }
      if (activeAudio.currentTime !== lastProgressTime) {
        noteStreamProgress();
        return;
      }
      // currentTime frozen while supposedly playing
      if (Date.now() - lastProgressAt > 15000 && activeAudio.readyState < 3) {
        lastProgressAt = Date.now(); // avoid re-firing every tick while reconnect is pending
        scheduleReconnect('播放凍結');
      }
    }, 4000);
  }
  startStallWatchdog();

  window.addEventListener('online', () => {
    if (isUserPaused || awaitingUserPlay || currentStationIndex < 0) return;
    cancelReconnect();
    retryCount = Math.max(0, retryCount - 1);
    setStatus('網路已恢復', 'warn', '🔄 正在自動重連電臺...');
    startStream(currentStationIndex, false, true);
  });
  window.addEventListener('offline', () => {
    if (isUserPaused || awaitingUserPlay || currentStationIndex < 0) return;
    cancelReconnect();
    setStatus('離線等待中', 'err', '📴 網路離線，恢復後自動重連...');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (typeof syncMediaSessionState === 'function') syncMediaSessionState();
    if (isUserPaused || awaitingUserPlay || currentStationIndex < 0 || !activeAudio) return;
    // Returning to foreground: if the OS paused us or the stream froze in background, recover.
    if (activeAudio.paused) {
      armLoadWatchdog(streamGeneration);
      const p = activeAudio.play();
      if (p && p.catch) p.catch(err => {
        if (err && err.name === 'NotAllowedError') markAwaitingUserPlay();
        else if (!err || err.name !== 'AbortError') scheduleReconnect('回前景恢復');
      });
    } else if (Date.now() - lastProgressAt > 20000 && activeAudio.currentTime === lastProgressTime) {
      scheduleReconnect('背景凍結');
    } else {
      noteStreamProgress();
    }
  });
