// ============================================================
// Media Session API: lock-screen / steering-wheel / Bluetooth controls.
// - metadata: station / ICY title / category, multi-size artwork
// - actions: play, pause, stop, previoustrack, nexttrack,
//   seekbackward/seekforward -> prev/next station (live radio has
//   nothing to seek; car head units often send seek for long-press)
// - seekto intentionally cleared so no scrubber is shown for live
// - setPositionState: live stream (duration Infinity, guarded)
// - playbackState synced on play/pause/stop/playing/visibility
// Every handler is wrapped individually: iOS Safari / Android Chrome
// throw on unsupported actions, and one throw must not kill the rest.
// ============================================================
  let mediaSessionRetryTimer = null;
  let lastArtworkBlobUrl = null;
  let lastArtworkKey = '';
  let mediaSessionToken = 0;
  let lastPositionSyncAt = 0;

  function setMediaAction(action, handler) {
    try { navigator.mediaSession.setActionHandler(action, handler); } catch (e) { /* unsupported on this browser */ }
  }
  function syncMediaSessionState() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState =
        (currentStationIndex < 0) ? 'none' : (activeAudio && !activeAudio.paused ? 'playing' : 'paused');
    } catch (e) {}
    syncMediaPositionState();
  }
  function syncMediaPositionState() {
    if (!('mediaSession' in navigator) || typeof navigator.mediaSession.setPositionState !== 'function') return;
    const now = Date.now();
    if (now - lastPositionSyncAt < 5000) return;
    lastPositionSyncAt = now;
    try {
      const d = activeAudio ? activeAudio.duration : NaN;
      if (Number.isFinite(d) && d > 0) {
        navigator.mediaSession.setPositionState({
          duration: d,
          playbackRate: activeAudio.playbackRate || 1,
          position: Math.min(activeAudio.currentTime || 0, d)
        });
      } else {
        // Live stream: spec allows duration=Infinity; some Chrome versions throw,
        // in which case clear position state instead of showing a bogus scrubber.
        try {
          navigator.mediaSession.setPositionState({ duration: Infinity, playbackRate: 1, position: 0 });
        } catch (e2) {
          try { navigator.mediaSession.setPositionState(); } catch (e3) {}
        }
      }
    } catch (e) {}
  }
  function registerMediaSessionHandlers() {
    if (!('mediaSession' in navigator)) return;
    setMediaAction('play', () => { if (typeof resumePlayback === 'function') resumePlayback(); });
    setMediaAction('pause', () => { if (activeAudio && !activeAudio.paused) togglePlay(); });
    setMediaAction('stop', () => { if (typeof stopPlayback === 'function') stopPlayback(); });
    setMediaAction('previoustrack', () => prevStation());
    setMediaAction('nexttrack', () => nextStation());
    setMediaAction('seekbackward', () => prevStation());
    setMediaAction('seekforward', () => nextStation());
    setMediaAction('seekto', null);
  }

  function setupMediaSession(st, songTitle = '') {
    if (!('mediaSession' in navigator) || !st) return;
    registerMediaSessionHandlers();
    const token = ++mediaSessionToken;
    const cleanIcy = songTitle ? String(songTitle).trim() : '';
    const abs = (path) => new URL(path, window.location.href).href;
    const staticArtwork = [
      { src: abs('./icon-512.png'), sizes: '512x512', type: 'image/png' },
      { src: abs('./icon-192.png'), sizes: '192x192', type: 'image/png' },
      { src: abs('./icon-180.png'), sizes: '180x180', type: 'image/png' }
    ];
    // Title is the station name so iPhone Dynamic Island / lock screen /
    // Control Center show which station is playing; the song goes to artist.
    const applyMetadata = (artwork) => {
      if (token !== mediaSessionToken) return;
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: st.name,
          artist: cleanIcy || `📻 ${st.category || '綜合'}頻道 // LIVE`,
          album: `Roy's Radio${st.category ? ' // ' + st.category : ''}`,
          artwork
        });
      } catch (e) { return; }
      syncMediaSessionState();
    };
    // Apply synchronously with static artwork first: iOS snapshots Now
    // Playing info when playback starts, and waiting for the generated
    // station icon can leave the Dynamic Island showing the page title.
    applyMetadata(staticArtwork);
    // Then upgrade to the generated station-name artwork when ready.
    const upgradeArtwork = async () => {
      const artworkKey = st.name + '|' + new Date().getHours();
      let dynamicIconUrl = lastArtworkBlobUrl;
      if (artworkKey !== lastArtworkKey || !dynamicIconUrl) {
        dynamicIconUrl = await generateStationTextIconBlob(st.name);
        if (token !== mediaSessionToken) return;
        lastArtworkKey = artworkKey;
      }
      if (dynamicIconUrl) {
        applyMetadata([{ src: dynamicIconUrl, sizes: '512x512', type: 'image/png' }, ...staticArtwork]);
      }
    };
    upgradeArtwork();
    // iOS sometimes drops metadata set before playback actually starts; re-apply shortly after.
    clearTimeout(mediaSessionRetryTimer);
    mediaSessionRetryTimer = setTimeout(() => { applyMetadata(staticArtwork); upgradeArtwork(); }, 600);
  }
  function generateStationTextIconBlob(stationName) {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');

      const activeTheme = (typeof HUD_THEMES !== 'undefined' && HUD_THEMES.at(currentThemeIdx))
        ? HUD_THEMES.at(currentThemeIdx)
        : { dark: '#070b14', glow: '#00f3ff', green: '#00ff9d' };

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 512, 512);

      const hour = new Date().getHours();
      let timeEmoji = '🎧';
      if (hour >= 5 && hour < 10) timeEmoji = '☕';
      else if (hour >= 10 && hour < 17) timeEmoji = '🎧';
      else if (hour >= 17 && hour < 21) timeEmoji = '🌇';
      else timeEmoji = '🌙';

      ctx.font = '210px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(timeEmoji, 256, 152);

      ctx.strokeStyle = activeTheme.glow || '#00f3ff';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(20, 290);
      ctx.lineTo(492, 290);
      ctx.stroke();

      const pureName = stationName
        .replace(/\(.*?\)|（.*?）/g, '')
        .replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '');

      const CUSTOM_SHORT_MAP = {
        'ICRT': 'ICRT', 'HITFM': 'HIT', 'UFO': '飛碟',
        '中廣流行': '流行', '中廣新聞': '新聞', '中廣音樂': 'iRadio',
        '台北愛樂': '愛樂', '亞洲電台': '亞洲', '全國廣播': '全國',
        '警廣全國': '警廣', '警廣臺中': '警廣', '警廣台北': '警廣'
      };

      let shortLabel = '';
      const matchedKey = Object.keys(CUSTOM_SHORT_MAP).find(k => pureName.toUpperCase().includes(k));
      if (matchedKey) shortLabel = CUSTOM_SHORT_MAP[matchedKey];
      else if (/^[\u4e00-\u9fa5]/.test(pureName)) shortLabel = pureName.slice(0, 2);
      else shortLabel = pureName.slice(0, 4).toUpperCase();

      const finalLabel = shortLabel || 'LIVE';
      const fontSize = finalLabel.length >= 5 ? 115 : (finalLabel.length === 4 ? 135 : (finalLabel.length === 3 ? 160 : 185));

      ctx.fillStyle = activeTheme.green || '#00ff9d';
      ctx.shadowColor = activeTheme.glow || '#00f3ff';
      ctx.shadowBlur = 14;
      ctx.font = `900 ${fontSize}px -apple-system, "PingFang TC", "Microsoft JhengHei", sans-serif`;
      ctx.fillText(finalLabel, 256, 408);

      canvas.toBlob((blob) => {
        if (blob) {
          const newUrl = URL.createObjectURL(blob);
          // Delay revoking the previous artwork: the browser may still be
          // fetching it for Now Playing, and revoking early logs
          // ERR_FILE_NOT_FOUND for the blob URL.
          if (lastArtworkBlobUrl) {
            const oldUrl = lastArtworkBlobUrl;
            setTimeout(() => URL.revokeObjectURL(oldUrl), 10000);
          }
          lastArtworkBlobUrl = newUrl;
          resolve(newUrl);
        } else {
          resolve(canvas.toDataURL('image/png'));
        }
      }, 'image/png');
    });
  }

