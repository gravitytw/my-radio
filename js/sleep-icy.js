// Sleep timer + ICY metadata polling (updates Media Session on title change).
  let sleepEndTimestamp = 0;
  let preFadeVolume = null; // v6.6 fix: was never declared -> setSleepTimer threw ReferenceError

  function setSleepTimer(minutes) {
    clearInterval(sleepTimerId);
    sleepTimerId = null;
    sleepEndTimestamp = 0;

    if (preFadeVolume !== null) {
      changeVolume(preFadeVolume);
      document.getElementById('volumeSlider').value = preFadeVolume;
      preFadeVolume = null;
    }

    const badge = document.getElementById('sleepCountdown');
    const sel = document.getElementById('sleepSelect');
    let mins = 0;

    if (minutes === 'custom') {
      const input = prompt('⏲ 請輸入睡眠定時分鐘數（1 ～ 480 分鐘）：', '45');
      if (input === null) { sel.value = '0'; badge.textContent = ''; return; }
      mins = parseInt(input.trim(), 10);
      if (isNaN(mins) || mins < 1 || mins > 480) {
        alert('請輸入 1 到 480 之間的有效整數分鐘數！');
        sel.value = '0'; badge.textContent = ''; return;
      }
    } else {
      mins = parseInt(minutes, 10);
    }

    if (!mins) {
      badge.textContent = '';
      speakCarFeedback('已關閉睡眠定時');
      return;
    }

    sleepEndTimestamp = Date.now() + mins * 60 * 1000;
    sleepRemainingSec = mins * 60;
    updateSleepBadge();
    speakCarFeedback(`設定 ${mins} 分鐘後關閉`);

    sleepTimerId = setInterval(() => {
      sleepRemainingSec = Math.max(0, Math.ceil((sleepEndTimestamp - Date.now()) / 1000));

      if (sleepRemainingSec <= 15 && sleepRemainingSec > 0 && !activeAudio.paused) {
        if (preFadeVolume === null) preFadeVolume = parseFloat(activeAudio.volume) || 0.8;
        const faded = Math.max(0.02, +(preFadeVolume * (sleepRemainingSec / 15)).toFixed(2));
        audio.volume = faded;
        if (nativeAudio) nativeAudio.volume = faded;
      }

      if (sleepRemainingSec <= 0) {
        clearInterval(sleepTimerId);
        sleepTimerId = null;
        sleepEndTimestamp = 0;
        badge.textContent = '💤 已自動停止';
        if (!activeAudio.paused) togglePlay();
        if (preFadeVolume !== null) {
          changeVolume(preFadeVolume);
          document.getElementById('volumeSlider').value = preFadeVolume;
          preFadeVolume = null;
        }
        sel.value = '0';
      } else {
        updateSleepBadge();
      }
    }, 1000);
  }

  function updateSleepBadge() {
    const m = String(Math.floor(sleepRemainingSec / 60)).padStart(2, '0');
    const s = String(sleepRemainingSec % 60).padStart(2, '0');
    document.getElementById('sleepCountdown').textContent = `⏳ ${m}:${s}`;
  }

  // Stations whose metadata fetch failed or is unsupported: do not retry
  // for the rest of this page session (avoids repeated CORS console errors
  // and opening a second stream connection every 30s for nothing).
  const icyUnsupportedUrls = new Set();

    function startIcyPolling(st, isHls) {
    if (icyTimer) { clearInterval(icyTimer); icyTimer = null; }
    const icyEl = document.getElementById('icyMetadata');
    if (isHls) { icyEl.textContent = `🎵 HLS 串流：${st.name}`; return; }
    if (icyUnsupportedUrls.has(st.url)) { icyEl.textContent = '🎵 曲目資訊暫時無法取得'; return; }

    // 偵測手機是否開啟「低數據 / 省流量模式」
    const isSaveData = navigator.connection && navigator.connection.saveData;
    if (isSaveData) {
      icyEl.textContent = `🎵 已偵測省流量模式，暫停背景曲目抓取`;
      return;
    }

    icyEl.textContent = '🎵 正在偵測 ICY 節目曲目資訊...';
    // Delay the first metadata fetch: it opens a SECOND connection to the
    // same stream URL, which can steal/kick the audio connection on
    // single-connection servers while the stream is still loading.
    // Only fetch once audio is actually flowing, then every 30s.
    const fetchIfPlaying = () => {
      if (!document.hidden && activeAudio && !activeAudio.paused && activeAudio.readyState >= 3) {
        fetchIcyMetadata(st.url);
      }
    };
    icyTimer = setInterval(fetchIfPlaying, 30000);
    setTimeout(fetchIfPlaying, 10000);
  }

  async function fetchIcyMetadata(url) {
    const icyEl = document.getElementById('icyMetadata');
    const stillCurrent = () => currentStationIndex >= 0 && stations[currentStationIndex] && (activeStreamUrl === url || stations[currentStationIndex].url === url);
    const setIcy = (text) => { if (stillCurrent()) icyEl.textContent = text; };
    try {
      const controller = new AbortController();
      const abortTimer = setTimeout(() => controller.abort(), 8000); // never hold a 2nd stream connection open
      // No custom headers: the ICY metadata request header is not a CORS-safelisted header,
      // so sending it triggers a preflight that many stream servers
      // (e.g. revma) reject, spamming the console. A plain GET is a simple
      // request; servers that still expose icy-metaint will be parsed,
      // others fall back gracefully below and are not retried.
      const res = await fetch(url, { signal: controller.signal });
      // abortTimer intentionally left running: it also bounds the body read below.
      const metaint = parseInt(res.headers.get('icy-metaint'), 10);
      const stationGenre = res.headers.get('icy-genre') || '';
      if (!metaint || !res.body) {
        // Without the request header most servers send no metaint; that
        // will not change on retry, so stop polling this station.
        icyUnsupportedUrls.add(url);
        if (stillCurrent() && icyTimer) { clearInterval(icyTimer); icyTimer = null; }
        setIcy(`🎵 曲目資訊暫時無法取得`);
        controller.abort();
        return;
      }
      const reader = res.body.getReader();
      let received = 0, chunks = [];
      while (received < metaint + 512) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
      }
      controller.abort();
      const fullBuf = new Uint8Array(received);
      let offset = 0;
      for (const c of chunks) { fullBuf.set(c, offset); offset += c.length; }
      const metaLen = fullBuf[metaint] * 16;
      if (metaLen > 0) {
        const metaStr = new TextDecoder('utf-8').decode(fullBuf.slice(metaint + 1, metaint + 1 + metaLen));
        const match = metaStr.match(/StreamTitle='([^']*)';/);
        if (match && match[1] && stillCurrent()) {
          icyEl.textContent = `🎵 正在播放：${match[1]}`;
          if (currentStationIndex >= 0 && stations[currentStationIndex]) {
            startTitleMarquee(`${stations[currentStationIndex].name} - 🎵 ${match[1]}`);
            setupMediaSession(stations[currentStationIndex], match[1]);
          }
          return;
        }
      }
      setIcy(`🎵 電臺串流 (無曲目資訊)`);
    } catch (e) {
      // CORS/network failure: mark unsupported so we never spam the
      // console or reopen a second connection for this station again
      // this session. Neutral wording: metadata failure says nothing
      // about whether audio is playing.
      icyUnsupportedUrls.add(url);
      if (stillCurrent() && icyTimer) { clearInterval(icyTimer); icyTimer = null; }
      setIcy(`🎵 曲目資訊暫時無法取得`);
    }
  }
