// ============================================================
// Player core: start/stop stream, HLS vs native, play/pause/resume,
// prev/next, volume. Reconnect policy lives in reconnect.js,
// lock-screen controls in media-session.js.
// ============================================================
  function stopAllAudio() {
    if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
    [audio, nativeAudio].forEach(el => {
      if (el) {
        el.pause();
        el.removeAttribute('src');
        el.load();
      }
    });
  }

  function handlePlayPromise(promise, generation) {
    if (!promise || typeof promise.catch !== 'function') return;
    promise.catch(err => {
      if (generation !== streamGeneration || isUserPaused) return;
      if (err && err.name === 'AbortError') return; // interrupted by pause/switch: not an error
      if (err && err.name === 'NotAllowedError') {
        // Stop all rescue timers and align badge/button: wait for a tap.
        markAwaitingUserPlay();
        return;
      }
      handleStreamError('播放失敗');
    });
  }

  // Direct playback failed: lazily load HLS.js and retry through it once.
  function tryHlsFallback(idx, generation) {
    ensureHls().then(ok => {
      if (generation !== streamGeneration || isUserPaused) return;
      if (ok && typeof Hls !== 'undefined' && Hls.isSupported()) startStream(idx, true, true);
      else handleStreamError('串流失敗');
    });
  }

  function startStream(idx, forceHls = false, isRetry = false) {
    if (!stations[idx]) return;
    cancelReconnect();
    if (!isRetry) resetReconnect();
    const generation = ++streamGeneration;
    isUserPaused = false;
    awaitingUserPlay = false;
    currentStationIndex = idx;
    const st = stations[idx];

    const savedStEq = stationEqMap[st.url];
    if (savedStEq) {
      if (savedStEq.preset === 'custom' && typeof savedStEq.bass === 'number') {
        customEqValues = { bass: savedStEq.bass, mid: savedStEq.mid, treble: savedStEq.treble };
        EQ_PRESETS.custom = customEqValues;
      }
      applyEqPreset(savedStEq.preset);
    }

    document.getElementById('nowPlayingTitle').textContent = st.name;
    if (typeof updateProgramme === 'function') { updateProgramme(st); startProgrammeClock(); }
    const qBtn = document.getElementById('toggleQuickGridBtn');
    if (qBtn) qBtn.classList.remove('btn-idle-guide');
    if (!isRetry) speakStationName(st.name);
    if (st.note) document.getElementById('icyMetadata').textContent = `📝 節目備忘：${st.note}`;
    setStatus('連線中...', 'warn', '⏳ 載入串流...');
    document.getElementById('playPauseBtn').textContent = '⏸ 暫停';
    stopTitleMarquee('⏳ [連線中]');
    // If 'playing' never arrives (stuck loading), reconnect after 15s.
    // The stall watchdog cannot see this state: a loading element is paused.
    armLoadWatchdog(generation);
    updateFavButton();
    renderDropdown();
    if (!isRetry) addToHistory(st);
    localStorage.setItem('roy_last_station_url', st.url);
    const rb = document.getElementById('resumeBanner');
    if (rb) rb.classList.add('hidden');

    isSwitchingStream = true;
    stopAllAudio();
    isSwitchingStream = false;
    noteStreamProgress();

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const useHls = forceHls || st.isHls || st.url.toLowerCase().includes('.m3u8');

    if (isIOS) {
      // iOS Safari: native HLS + Media Session work best on the plain element.
      activeAudio = nativeAudio;
      initVisualizer();
      activeAudio.volume = document.getElementById('volumeSlider').value;
      activeAudio.src = st.url;
      setupMediaSession(st);
      const p = activeAudio.play();
      if (p && p.then) {
        p.then(() => {
          if (generation !== streamGeneration || isUserPaused) return;
          if (activeAudio.paused) return; // 'playing' event owns the LIVE state
          setStatus('LIVE 直播中', 'ok', '');
          document.getElementById('playPauseBtn').textContent = '⏸ 暫停';
          startTitleMarquee(st.name);
          setupMediaSession(st);
        }).catch(err => {
          if (generation !== streamGeneration || isUserPaused) return;
          if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) { handlePlayPromise(Promise.reject(err), generation); return; }
          if (!useHls) tryHlsFallback(idx, generation);
          else handleStreamError('iOS 串流失敗');
        });
      }
      startIcyPolling(st, useHls);
      return;
    }

    activeAudio = audio;
    initVisualizer();

    // HLS.js is loaded on demand (see loader.js): fetch it the first time an
    // HLS station is played, then restart this station with it available.
    // Note: recent Chrome claims native HLS via canPlayType, but its media
    // stack sends Range requests that some servers (e.g. stream.pbs.gov.tw)
    // answer with gzipped 206 responses Chrome cannot decode
    // (ERR_CONTENT_DECODING_FAILED). Always prefer HLS.js off iOS.
    if (useHls && typeof Hls === 'undefined') {
      setStatus('連線中...', 'warn', '⏳ 載入 HLS 播放器...');
      ensureHls().then(ok => {
        if (generation !== streamGeneration || isUserPaused) return;
        if (ok) startStream(idx, true, true);
        else handleStreamError('HLS 播放器載入失敗');
      });
      setupMediaSession(st);
      startIcyPolling(st, useHls);
      return;
    }

    if (useHls && typeof Hls !== 'undefined' && Hls.isSupported()) {
      hls = new Hls({
        backBufferLength: 15,
        maxBufferLength: 15,
        maxMaxBufferLength: 30,
        enableWorker: true,
        liveSyncDurationCount: 3,
        manifestLoadingMaxRetry: 2,
        levelLoadingMaxRetry: 3,
        fragLoadingMaxRetry: 3
      });
      const hlsInstance = hls;
      hls.loadSource(st.url);
      hls.attachMedia(audio);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (generation === streamGeneration && !isUserPaused) handlePlayPromise(audio.play(), generation);
      });
      hls.on(Hls.Events.ERROR, (event, data) => handleHlsFatalError(data, hlsInstance, generation));
    } else {
      audio.src = st.url;
      const p = audio.play();
      if (p && p.catch) {
        p.catch(err => {
          if (generation !== streamGeneration || isUserPaused) return;
          if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) { handlePlayPromise(Promise.reject(err), generation); return; }
          if (!useHls) tryHlsFallback(idx, generation);
          else handleStreamError('串流失敗');
        });
      }
    }

    setupMediaSession(st);
    startIcyPolling(st, useHls);
  }

  function setStatus(badgeText, type, spinnerText = '') {
    const badge = document.getElementById('connBadge');
    badge.textContent = badgeText;
    badge.className = `status-badge ${type}`;
    document.getElementById('bufferSpinner').textContent = spinnerText;
  }

  [audio, nativeAudio].forEach(el => {
    if (!el) return;
    el.addEventListener('playing', () => {
      if (el !== activeAudio) return;
      onStreamPlaying();
      setStatus('LIVE 直播中', 'ok', '');
      document.getElementById('playPauseBtn').textContent = '⏸ 暫停';
      if (currentStationIndex >= 0 && stations[currentStationIndex]) {
        startTitleMarquee(stations[currentStationIndex].name);
        setupMediaSession(stations[currentStationIndex]);
      }
      syncMediaSessionState();
    });
    el.addEventListener('pause', () => {
      if (el !== activeAudio) return;
      // Paused by the OS/interruption while our intent is still "playing":
      // do not keep claiming LIVE. User pause / autoplay block set their
      // own status before this fires, so only handle the unexpected case.
      if (!isUserPaused && !awaitingUserPlay && !isSwitchingStream && currentStationIndex >= 0) {
        setStatus('暫停中', 'warn', '⏸ 播放被系統暫停，等待恢復...');
      }
      syncMediaSessionState();
    });
    el.addEventListener('waiting', () => { if (el === activeAudio) onStreamStall('waiting'); });
    el.addEventListener('stalled', () => { if (el === activeAudio) onStreamStall('stalled'); });
    el.addEventListener('error', () => {
      if (el === activeAudio && !isUserPaused && !isSwitchingStream) handleStreamError('串流錯誤');
    });
    el.addEventListener('ended', () => {
      if (el === activeAudio && !isUserPaused) handleStreamError('串流結束');
    });
    el.addEventListener('timeupdate', () => { if (el === activeAudio) syncMediaPositionState(); });
  });

  function prevStation() {
    if (!stations.length) return;
    const from = currentStationIndex < 0 ? 0 : currentStationIndex;
    startStream((from - 1 + stations.length) % stations.length);
  }
  function nextStation() {
    if (!stations.length) return;
    const from = currentStationIndex < 0 ? -1 : currentStationIndex;
    startStream((from + 1) % stations.length);
  }
  function resumePlayback() {
    if (currentStationIndex < 0) {
      if (stations.length) startStream(0);
      return;
    }
    isUserPaused = false;
    awaitingUserPlay = false;
    resetReconnect(); // manual retry gets a fresh reconnect budget
    // A live stream left paused is stale: restart it instead of resuming old buffer.
    const stale = !activeAudio.getAttribute('src') && !hls || activeAudio.error || activeAudio.readyState === 0;
    if (stale) { startStream(currentStationIndex); return; }
    if (activeAudio === audio) initVisualizer();
    setStatus('連線中...', 'warn', '⏳ 載入串流...');
    document.getElementById('playPauseBtn').textContent = '⏸ 暫停';
    armLoadWatchdog(streamGeneration);
    handlePlayPromise(activeAudio.play(), streamGeneration);
    syncMediaSessionState();
  }
  function pausePlayback() {
    isUserPaused = true;
    awaitingUserPlay = false;
    clearLoadWatchdog();
    cancelReconnect();
    if (activeAudio) activeAudio.pause();
    setStatus('已暫停', '', '');
    stopTitleMarquee('⏸ [已暫停]');
    document.getElementById('playPauseBtn').textContent = '▶ 播放';
    syncMediaSessionState();
  }
  function stopPlayback() {
    // Media Session "stop": fully stop the stream but keep the station selected.
    isUserPaused = true;
    awaitingUserPlay = false;
    clearLoadWatchdog();
    cancelReconnect();
    streamGeneration++;
    isSwitchingStream = true;
    stopAllAudio();
    isSwitchingStream = false;
    setStatus('已停止', '', '');
    stopTitleMarquee('⏹ [已停止]');
    document.getElementById('playPauseBtn').textContent = '▶ 播放';
    syncMediaSessionState();
  }
  function togglePlay() {
    if (currentStationIndex < 0 && stations.length > 0) return startStream(0);
    // Decide by intent, not activeAudio.paused: while loading or waiting to
    // reconnect the element is paused too, and a tap then must cancel the
    // pending playback/reconnect, not start a second play attempt.
    if (isUserPaused) resumePlayback();
    else pausePlayback();
  }
  function changeVolume(val) {
    audio.volume = val;
    if (nativeAudio) nativeAudio.volume = val;
    localStorage.setItem('roy_saved_volume', val);
    document.getElementById('muteBtn').textContent = val == 0 ? '🔇' : '🔊';
  }
  function toggleMute() {
    const nextMute = !activeAudio.muted;
    audio.muted = nextMute;
    if (nativeAudio) nativeAudio.muted = nextMute;
    document.getElementById('muteBtn').textContent = nextMute ? '🔇' : '🔊';
  }
