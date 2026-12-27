// Sleep timer + ICY metadata polling (updates Media Session on title change).
  let sleepEndTimestamp = 0;

  // Hosts known not to allow cross-origin ICY reads: the Icy-MetaData header
  // triggers a CORS preflight these servers reject, so fetching only spams
  // the console with ERR_FAILED. Skip them up front; playback is unaffected.
  // (Reading their titles would require a server-side proxy.)
  const ICY_BLOCKED_HOSTS = new Set(['stream.rcs.revma.com']);
  // Revma serves the same station IDs from many subdomains (n03., n15a-eu.,
  // ...); all of them reject the CORS preflight, so treat the whole domain
  // as blocked and read titles through the proxy instead.
  function icyHostBlocked(host) {
    return ICY_BLOCKED_HOSTS.has(host) || host.endsWith('.rcs.revma.com');
  }
  // Optional: deploy tools/icy-proxy-worker.js (Cloudflare Workers) and paste
  // its URL here, e.g. 'https://icy-proxy.<you>.workers.dev'. Blocked hosts
  // then read track titles through the proxy instead of showing no title.
  const ICY_PROXY_URL = 'https://roy-icy-proxy.ming-answer.workers.dev';
  // Hosts that failed once this session: remember and stop retrying them.
  const icyFailedHosts = new Set();
  let icyAbortController = null;
  let icyPollingUrl = null;
  const icyProxyRetries = {};

  function icyHostOf(url) {
    try { return new URL(url).hostname; } catch (e) { return ''; }
  }
  function icyIsBlocked(url) {
    const host = icyHostOf(url);
    return icyHostBlocked(host) || icyFailedHosts.has(host);
  }
  function stopIcyPolling() {
    if (icyTimer) { clearInterval(icyTimer); icyTimer = null; }
    if (icyAbortController) { icyAbortController.abort(); icyAbortController = null; }
  }

  async function setSleepTimer(minutes) {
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
      const input = await showPrompt('⏲ 請輸入睡眠定時分鐘數（1 ～ 480 分鐘）：', '45');
      if (input === null) { sel.value = '0'; badge.textContent = ''; return; }
      mins = parseInt(input.trim(), 10);
      if (isNaN(mins) || mins < 1 || mins > 480) {
        showToast('請輸入 1 到 480 之間的有效整數分鐘數！');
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
        if (!isUserPaused) togglePlay(); // also cancels a pending load/reconnect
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
    stopIcyPolling();
    icyPollingUrl = st.url;
    const icyEl = document.getElementById('icyMetadata');
    if (isHls) { icyEl.textContent = `🎵 HLS 串流直播中：${st.name}`; return; }

    // 偵測手機是否開啟「低數據 / 省流量模式」
    const isSaveData = navigator.connection && navigator.connection.saveData;
    if (isSaveData) {
      icyEl.textContent = `🎵 直播中（已偵測省流量模式，暫停背景曲目抓取）`;
      return;
    }

    if (icyIsBlocked(st.url) && !(ICY_PROXY_URL && icyHostBlocked(icyHostOf(st.url)))) {
      icyEl.textContent = `🎵 串流播放中（此電臺未開放跨網域曲目讀取）`;
      return;
    }

    icyEl.textContent = '🎵 正在偵測 ICY 節目曲目資訊...';
    fetchIcyMetadata(st.url);
    // 改為每 30 秒輪詢一次，省下一半額外網路流量與伺服器負擔
    icyTimer = setInterval(() => { if (!document.hidden && !activeAudio.paused) fetchIcyMetadata(st.url); }, 30000);
  }

  async function fetchIcyMetadata(url) {
    if (icyIsBlocked(url)) {
      if (ICY_PROXY_URL && icyHostBlocked(icyHostOf(url))) return fetchIcyViaProxy(url);
      return;
    }
    const icyEl = document.getElementById('icyMetadata');
    const controller = new AbortController();
    icyAbortController = controller;
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, { headers: { 'Icy-MetaData': '1' }, signal: controller.signal });
      if (url !== icyPollingUrl) return; // 已切台，舊請求不要寫回畫面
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
      if (url !== icyPollingUrl) return;
      const fullBuf = new Uint8Array(received);
      let offset = 0;
      for (const c of chunks) { fullBuf.set(c, offset); offset += c.length; }
      const metaLen = received > metaint ? fullBuf[metaint] * 16 : 0;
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
      if (url !== icyPollingUrl) return; // 切台造成的中止，不要誤報也不要記黑名單
      // 第一次失敗就記住這個 host 並停止輪詢，避免每 30 秒重試洗版 Console
      icyFailedHosts.add(icyHostOf(url));
      if (icyTimer) { clearInterval(icyTimer); icyTimer = null; }
      icyEl.textContent = `🎵 串流播放中（此電臺未開放跨網域曲目讀取）`;
    } finally {
      clearTimeout(timeoutId);
      if (icyAbortController === controller) icyAbortController = null;
    }
  }

  // Read the track title through the optional ICY proxy (JSON {title, genre}).
  async function fetchIcyViaProxy(url) {
    const icyEl = document.getElementById('icyMetadata');
    const controller = new AbortController();
    icyAbortController = controller;
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    try {
      // The proxy only allows stream.rcs.revma.com upstream; the same
      // station ID works on that host, so normalize Revma subdomains.
      let proxyTarget = url;
      try {
        const u = new URL(url);
        if (u.hostname.endsWith('.rcs.revma.com')) { u.hostname = 'stream.rcs.revma.com'; proxyTarget = u.toString(); }
      } catch (e) {}
      const res = await fetch(ICY_PROXY_URL.replace(/\/$/, '') + '/icy?url=' + encodeURIComponent(proxyTarget), { signal: controller.signal });
      if (url !== icyPollingUrl) return;
      if (!res.ok) throw new Error('proxy ' + res.status);
      const data = await res.json();
      if (url !== icyPollingUrl) return;
      delete icyProxyRetries[url];
      if (data && data.title) {
        icyEl.textContent = `🎵 正在播放：${data.title}`;
        if (currentStationIndex >= 0 && stations[currentStationIndex]) {
          startTitleMarquee(`${stations[currentStationIndex].name} - 🎵 ${data.title}`);
          setupMediaSession(stations[currentStationIndex], data.title);
        }
      } else {
        icyEl.textContent = `🎵 電臺直播中 (無曲目資訊)`;
      }
    } catch (e) {
      if (url !== icyPollingUrl) return;
      icyEl.textContent = `🎵 串流播放中（曲目資訊暫時無法取得）`;
      // Transient failures (common on mobile right after switching) retry
      // in 5s instead of waiting for the 30s poll; cap at 3 quick retries.
      if ((icyProxyRetries[url] = (icyProxyRetries[url] || 0) + 1) <= 3) {
        setTimeout(() => {
          if (url === icyPollingUrl && !document.hidden && !activeAudio.paused) fetchIcyMetadata(url);
        }, 5000);
      }
    } finally {
      clearTimeout(timeoutId);
      if (icyAbortController === controller) icyAbortController = null;
    }
  }
