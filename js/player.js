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
        // Autoplay blocked: watchdog must not retry-loop against the policy;
        // show a play button so one tap (a real gesture) recovers sound.
        awaitingUserGesture = true;
        streamLoadFailed = false;
        document.getElementById('playPauseBtn').textContent = '▶ 播放';
        setStatus('等待播放', 'warn', '👆 瀏覽器阻擋自動播放，請按播放鍵');
        stopTitleMarquee('👆 [請按播放]');
        syncMediaSessionState();
        return;
      }
      handleStreamError('播放失敗');
    });
  }

  function startStream(idx, forceHls = false, isRetry = false, streamUrl = '', isFailover = false) {
    if (!stations[idx]) return;
    cancelReconnect();
    if (!isRetry) resetReconnect();
    if (!isRetry && !isFailover) resetFailoverChain(idx); // manual tap = fresh chain
    if (isFailover) failoverVisited.add(idx);
    const generation = ++streamGeneration;
    isUserPaused = false;
    awaitingUserGesture = false;
    streamLoadFailed = false;
    document.getElementById('playPauseBtn').textContent = '⏸ 暫停';
    currentStationIndex = idx;
    const st = stations[idx];
    activeStreamUrl = streamUrl || stationStreamUrls(st)[failoverUrlIndex] || st.url;

    const savedStEq = stationEqMap[st.url];
    if (savedStEq) {
      if (savedStEq.preset === 'custom' && typeof savedStEq.bass === 'number') {
        customEqValues = { bass: savedStEq.bass, mid: savedStEq.mid, treble: savedStEq.treble };
        EQ_PRESETS.custom = customEqValues;
      }
      applyEqPreset(savedStEq.preset);
    }

    document.getElementById('nowPlayingTitle').textContent = st.name;
    const qBtn = document.getElementById('toggleQuickGridBtn');
    if (qBtn) qBtn.classList.remove('btn-idle-guide');
    if (!isRetry && !isFailover) speakStationName(st.name);
    if (st.note) document.getElementById('icyMetadata').textContent = `📝 節目備忘：${st.note}`;
    setStatus('連線中...', 'warn', '⏳ 載入串流...');
    stopTitleMarquee('⏳ [連線中]');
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
    const useHls = forceHls || activeStreamUrl.toLowerCase().includes('.m3u8') || (!streamUrl && st.isHls);

    if (isIOS) {
      // iOS Safari: native HLS + Media Session work best on the plain element.
      activeAudio = nativeAudio;
      noteStreamProgress();
      initVisualizer();
      activeAudio.volume = document.getElementById('volumeSlider').value;
      activeAudio.src = activeStreamUrl;
      setupMediaSession(st);
      const p = activeAudio.play();
      if (p && p.then) {
        p.then(() => {
          // play() resolving only means playback was allowed to start;
          // on iOS it can resolve (or stay pending) with no data and no
          // sound. The 'playing' event is the only LIVE signal; until
          // then status stays 連線中 and the watchdog retries if frozen.
          if (generation !== streamGeneration) return;
          setupMediaSession(st);
        }).catch(err => {
          if (generation !== streamGeneration || isUserPaused) return;
          if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) { handlePlayPromise(Promise.reject(err), generation); return; }
          if (!useHls && typeof Hls !== 'undefined' && Hls.isSupported()) startStream(idx, true, true, activeStreamUrl, failoverInProgress);
          else handleStreamError('iOS 串流失敗');
        });
      }
      startIcyPolling({ ...st, url: activeStreamUrl }, useHls);
      return;
    }

    activeAudio = audio;
    noteStreamProgress();
    initVisualizer();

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
      hls.loadSource(activeStreamUrl);
      hls.attachMedia(audio);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (generation === streamGeneration && !isUserPaused) handlePlayPromise(audio.play(), generation);
      });
      hls.on(Hls.Events.ERROR, (event, data) => handleHlsFatalError(data, hlsInstance, generation));
    } else {
      audio.src = activeStreamUrl;
      const p = audio.play();
      if (p && p.catch) {
        p.catch(err => {
          if (generation !== streamGeneration || isUserPaused) return;
          if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) { handlePlayPromise(Promise.reject(err), generation); return; }
          if (!useHls && typeof Hls !== 'undefined' && Hls.isSupported()) startStream(idx, true, true, activeStreamUrl, failoverInProgress);
          else handleStreamError('串流失敗');
        });
      }
    }

    setupMediaSession(st);
    startIcyPolling({ ...st, url: activeStreamUrl }, useHls);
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
      awaitingUserGesture = false;
      streamLoadFailed = false;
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

  // v6.8: prev/next cycle infinitely (wrap around) within the station
  // list currently in effect, in its displayed (manual-drag) order:
  // - 全部清單 / 快捷選台牆: stations matching the search/category filter
  // - 我的最愛: favourite stations matching the search/category filter
  // - other views (播放紀錄 / 預設電臺庫 / closed): the full station list
  // At the first station prev goes to the last, at the last next goes to
  // the first. Shared by the page buttons, swipe, arrow keys, car mode,
  // and the lock-screen / Dynamic Island previoustrack/nexttrack handlers
  // (media-session.js), so every route wraps the same way.
  function stationNavIndices() {
    const filterActive = currentFilter === 'all' || currentFilter === 'fav' || currentFilter === 'quick';
    if (!filterActive) return stations.map((_, idx) => idx);
    const indices = [];
    stations.forEach((st, idx) => {
      if (currentFilter === 'fav' && !favorites.includes(st.url)) return;
      if (typeof matchesSearch === 'function' && !matchesSearch(st)) return;
      indices.push(idx);
    });
    // Empty filtered list (e.g. no favourites yet): fall back to the full
    // list so prev/next still switch stations instead of doing nothing.
    return indices.length ? indices : stations.map((_, idx) => idx);
  }
  function stepStation(delta) {
    if (!stations.length) return;
    const indices = stationNavIndices();
    const pos = indices.indexOf(currentStationIndex);
    if (pos >= 0) {
      startStream(indices[(pos + delta + indices.length) % indices.length]);
      return;
    }
    // Nothing playing yet, or the playing station is outside the current
    // filtered list: enter the list at the nearest station in that
    // direction, wrapping to the far end when there is none.
    if (delta > 0) {
      const target = indices.find(idx => idx > currentStationIndex);
      startStream(target === undefined ? indices[0] : target);
    } else {
      const before = indices.filter(idx => idx < currentStationIndex);
      startStream(before.length ? before[before.length - 1] : indices[indices.length - 1]);
    }
  }
  function prevStation() { stepStation(-1); }
  function nextStation() { stepStation(1); }
  function resumePlayback() {
    if (currentStationIndex < 0) {
      if (stations.length) startStream(0);
      return;
    }
    // Live radio: always restart the stream fresh. Resuming the same
    // element can no-op on a stuck load (src set, readyState>0, yet no
    // data ever arrives), which left 暫停→播放 unable to recover sound.
    // startStream also resets retries and runs inside the tap gesture,
    // so autoplay policy allows it.
    startStream(currentStationIndex);
  }
  function pausePlayback() {
    isUserPaused = true;
    awaitingUserGesture = false;
    streamLoadFailed = false;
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
    awaitingUserGesture = false;
    streamLoadFailed = false;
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
    if (activeAudio.paused || awaitingUserGesture || streamLoadFailed) resumePlayback();
    else pausePlayback();
  }
  function changeVolume(val) {
    audio.volume = val;
    if (nativeAudio) nativeAudio.volume = val;
    localStorage.setItem('roy_saved_volume', val);
    document.getElementById('muteBtn').textContent = val == 0 ? '🔇' : '🔊';
    const pct = document.getElementById('volPct');
    if (pct) pct.textContent = Math.round(val * 100) + '%';
  }
  function toggleMute() {
    const nextMute = !activeAudio.muted;
    audio.muted = nextMute;
    if (nativeAudio) nativeAudio.muted = nextMute;
    document.getElementById('muteBtn').textContent = nextMute ? '🔇' : '🔊';
  }
