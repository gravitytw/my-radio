// Sleep timer + ICY metadata polling (updates Media Session on title change).
  let sleepEndTimestamp = 0;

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

    function startIcyPolling(st, isHls) {
    if (icyTimer) { clearInterval(icyTimer); icyTimer = null; }
    const icyEl = document.getElementById('icyMetadata');
    if (isHls) { icyEl.textContent = `🎵 HLS 串流直播中：${st.name}`; return; }

    // 偵測手機是否開啟「低數據 / 省流量模式」
    const isSaveData = navigator.connection && navigator.connection.saveData;
    if (isSaveData) {
      icyEl.textContent = `🎵 直播中（已偵測省流量模式，暫停背景曲目抓取）`;
      return;
    }

    icyEl.textContent = '🎵 正在偵測 ICY 節目曲目資訊...';
    fetchIcyMetadata(st.url);
    // 改為每 30 秒輪詢一次，省下一半額外網路流量與伺服器負擔
    icyTimer = setInterval(() => { if (!document.hidden && !activeAudio.paused) fetchIcyMetadata(st.url); }, 30000);
  }

  async function fetchIcyMetadata(url) {
    const icyEl = document.getElementById('icyMetadata');
    try {
      const controller = new AbortController();
      const res = await fetch(url, { headers: { 'Icy-MetaData': '1' }, signal: controller.signal });
      const metaint = parseInt(res.headers.get('icy-metaint'), 10);
      const stationGenre = res.headers.get('icy-genre') || '';
      if (!metaint || !res.body) {
        icyEl.textContent = `🎵 正在收聽直播串流 ${stationGenre ? `(${stationGenre})` : ''}`;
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
        if (match && match[1]) {
          icyEl.textContent = `🎵 正在播放：${match[1]}`;
          if (currentStationIndex >= 0 && stations[currentStationIndex]) {
            startTitleMarquee(`${stations[currentStationIndex].name} - 🎵 ${match[1]}`);
            setupMediaSession(stations[currentStationIndex], match[1]);
          }
          return;
        }
      }
      icyEl.textContent = `🎵 電臺直播中 (無曲目資訊)`;
    } catch (e) {
      icyEl.textContent = `🎵 串流播放中（此電臺未開放跨網域曲目讀取）`;
    }
  }
