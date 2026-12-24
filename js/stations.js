// Preset stations, shared state, wake lock, audio elements.
  const _H = "https://";
  const _R = _H + "stream.rcs.revma.com/";
  const _P = _H + "stream.pbs.gov.tw/live/";
  const PRESET_STATIONS = [
    { name: "🔵中廣流行網(I like radio)", url: _R + "aw9uqyxy2tzuv", category: "音樂" },
    { name: "中廣新聞網❤️", url: _R + "78fm9wyy2tzuv", category: "新聞交通" },
    { name: "💝中廣音樂網(i Radio)", url: _R + "ndk05tyy2tzuv", category: "音樂" },
    { name: "飛碟聯播網UFO Radio🟠", url: _R + "em90w4aeewzuv.m4a", category: "新聞交通" },
    { name: "🔴全國廣播 M-Radio", url: _R + "044q61ha7a0uv", category: "音樂" },
    { name: "警廣臺中分臺(TCS)💛", url: _P + "TCS/playlist.m3u8", category: "警廣" },
    { name: "❤️警廣全國治安交通網(PBS)", url: _P + "PBS/playlist.m3u8", category: "警廣" }
  ];

  let currentUser = null;
  let userProfile = { customId: '', nickname: '', email: '' };
  let stations = [];
  let favorites = [];
  let playHistory = [];
  let currentFilter = 'all';
  let currentStationIndex = -1;
  let hls = null;
  let stationHealthMap = {};
  // Restore last health-check results (kept for 7 days) so 🔴 markers persist.
  try {
    const savedHealth = JSON.parse(localStorage.getItem('roy_station_health') || '{}');
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    Object.entries(savedHealth).forEach(([url, v]) => {
      if (v && v.at > weekAgo && (v.status === 'ok' || v.status === 'fail')) stationHealthMap[url] = v.status;
    });
  } catch (e) {}


  let mediaRecorder = null;
  let recordedChunks = [];
  let recInterval = null;
  let recSeconds = 0;
  let recBytes = 0;
  let savedRecordings = [];
  let wakeLockSentinel = null;

  async function requestWakeLock() {
    if ('wakeLock' in navigator && !wakeLockSentinel) {
      try {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
      } catch (e) {}
    }
  }
      function releaseWakeLock() {
    const isRec = (mediaRecorder && mediaRecorder.state === 'recording') || isDirectStreamRec;
    const isCar = document.body.classList.contains('car-mode');
    if (isRec || isCar) return;
    if (wakeLockSentinel) {
      wakeLockSentinel.release().catch(() => {});
      wakeLockSentinel = null;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      const isRec = (mediaRecorder && mediaRecorder.state === 'recording') || isDirectStreamRec;
      const isCar = document.body.classList.contains('car-mode');
      if (isRec || isCar) {
        requestWakeLock();
      }
    }
  });


  let sleepTimerId = null;
  let sleepRemainingSec = 0;

  let icyTimer = null;
  let titleMarqueeTimer = null;
  const DEFAULT_PAGE_TITLE = "Roy's 雲端網路廣播播放器 // CYBER HUD v5.1.5";

  const audio = document.getElementById('audioPlayer');
  const nativeAudio = document.getElementById('nativeAudioPlayer');
  let activeAudio = audio;
