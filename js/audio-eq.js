// EQ, loudness comp, visualizer, title marquee, listening stats, telemetry.
  let audioCtx = null, analyser = null, recDestNode = null, visDataArray = null, isVisSimulated = false, visInitialized = false;
  let eqBassFilter = null, eqMidFilter = null, eqTrebleFilter = null;
  let currentEqPreset = localStorage.getItem('roy_eq_preset') || 'flat';
  let customEqValues = JSON.parse(localStorage.getItem('roy_custom_eq')) || { bass: 0, mid: 0, treble: 0 };

  let compNode = null, makeupGainNode = null;
  let isLoudnessCompOn = localStorage.getItem('roy_loudness_comp') !== '0';

  function applyLoudnessCompState(enabled) {
    isLoudnessCompOn = !!enabled;
    localStorage.setItem('roy_loudness_comp', isLoudnessCompOn ? '1' : '0');
    const btn = document.getElementById('compToggleBtn');
    if (btn) {
      btn.textContent = isLoudnessCompOn ? '⚖️ 音量平衡：開' : '⚖️ 音量平衡：關';
      btn.classList.toggle('active-eq', isLoudnessCompOn);
    }
    if (compNode && makeupGainNode && audioCtx) {
      const now = audioCtx.currentTime;
      if (isLoudnessCompOn) {
        compNode.threshold.setTargetAtTime(-24, now, 0.05);
        compNode.knee.setTargetAtTime(18, now, 0.05);
        compNode.ratio.setTargetAtTime(4.5, now, 0.05);
        compNode.attack.setTargetAtTime(0.015, now, 0.05);
        compNode.release.setTargetAtTime(0.25, now, 0.05);
        makeupGainNode.gain.setTargetAtTime(1.35, now, 0.05);
      } else {
        compNode.threshold.setTargetAtTime(0, now, 0.05);
        compNode.knee.setTargetAtTime(0, now, 0.05);
        compNode.ratio.setTargetAtTime(1, now, 0.05);
        makeupGainNode.gain.setTargetAtTime(1.0, now, 0.05);
      }
    }
  }

  function toggleLoudnessComp() {
    applyLoudnessCompState(!isLoudnessCompOn);
  }
  applyLoudnessCompState(isLoudnessCompOn);

  const EQ_PRESETS = {
    flat:   { bass: 0,  mid: 0,  treble: 0 },
    vocal:  { bass: -3, mid: 5,  treble: 2 },
    bass:   { bass: 7,  mid: -1, treble: 1 },
    night:  { bass: -4, mid: 1,  treble: -5 },
    custom: customEqValues
  };

  function toggleCustomEqPanel() {
    const panel = document.getElementById('customEqPanel');
    const btn = document.getElementById('eqToggleBtn');
    if (!panel) return;
    const isNowHidden = panel.classList.toggle('hidden');
    if (btn) {
      btn.classList.toggle('active-eq', !isNowHidden);
      btn.textContent = isNowHidden ? '🎚️ 微調' : '▲ 收合微調';
    }
  }

  function syncEqSlidersUI(cfg) {
    const bS = document.getElementById('eqBassSlider');
    const mS = document.getElementById('eqMidSlider');
    const tS = document.getElementById('eqTrebleSlider');
    if (bS) { bS.value = cfg.bass; document.getElementById('eqBassVal').textContent = `${cfg.bass > 0 ? '+' : ''}${cfg.bass} dB`; }
    if (mS) { mS.value = cfg.mid; document.getElementById('eqMidVal').textContent = `${cfg.mid > 0 ? '+' : ''}${cfg.mid} dB`; }
    if (tS) { tS.value = cfg.treble; document.getElementById('eqTrebleVal').textContent = `${cfg.treble > 0 ? '+' : ''}${cfg.treble} dB`; }
  }

  function applyEqPreset(presetKey) {
    currentEqPreset = EQ_PRESETS[presetKey] ? presetKey : 'flat';
    localStorage.setItem('roy_eq_preset', currentEqPreset);
    const sel = document.getElementById('eqPresetSelect');
    if (sel && sel.value !== currentEqPreset) sel.value = currentEqPreset;

    const cfg = currentEqPreset === 'custom' ? customEqValues : EQ_PRESETS[currentEqPreset];
    syncEqSlidersUI(cfg);

    if (eqBassFilter && eqMidFilter && eqTrebleFilter && audioCtx) {
      const now = audioCtx.currentTime;
      eqBassFilter.gain.setTargetAtTime(cfg.bass, now, 0.05);
      eqMidFilter.gain.setTargetAtTime(cfg.mid, now, 0.05);
      eqTrebleFilter.gain.setTargetAtTime(cfg.treble, now, 0.05);
    }
    saveCurrentStationEq(currentEqPreset, customEqValues);
  }

  function onManualEqSlide() {
    customEqValues = {
      bass: parseInt(document.getElementById('eqBassSlider').value, 10),
      mid: parseInt(document.getElementById('eqMidSlider').value, 10),
      treble: parseInt(document.getElementById('eqTrebleSlider').value, 10)
    };
    EQ_PRESETS.custom = customEqValues;
    localStorage.setItem('roy_custom_eq', JSON.stringify(customEqValues));
    applyEqPreset('custom');
  }

  function resetCustomEq() {
    customEqValues = { bass: 0, mid: 0, treble: 0 };
    EQ_PRESETS.custom = customEqValues;
    localStorage.setItem('roy_custom_eq', JSON.stringify(customEqValues));
    applyEqPreset('custom');
  }
        function initVisualizer() {
    if (visInitialized) {
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
      return;
    }
    visInitialized = true;
    const canvas = document.getElementById('visualizerCanvas');
    const ctx = canvas.getContext('2d');
    const tag = document.getElementById('visModeTag');

    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOSDevice) {
      isVisSimulated = true;
      tag.textContent = "HUD MIRROR SPECTRUM // LIVE WAVE";
    } else {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const source = audioCtx.createMediaElementSource(audio);

        eqBassFilter = audioCtx.createBiquadFilter();
        eqBassFilter.type = 'lowshelf';
        eqBassFilter.frequency.value = 120;

        eqMidFilter = audioCtx.createBiquadFilter();
        eqMidFilter.type = 'peaking';
        eqMidFilter.frequency.value = 1200;
        eqMidFilter.Q.value = 1.0;

        eqTrebleFilter = audioCtx.createBiquadFilter();
        eqTrebleFilter.type = 'highshelf';
        eqTrebleFilter.frequency.value = 7500;

        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.86;

        recDestNode = audioCtx.createMediaStreamDestination();
        compNode = audioCtx.createDynamicsCompressor();
        makeupGainNode = audioCtx.createGain();
        applyLoudnessCompState(isLoudnessCompOn);

        source.connect(eqBassFilter);
        eqBassFilter.connect(eqMidFilter);
        eqMidFilter.connect(eqTrebleFilter);
        eqTrebleFilter.connect(recDestNode);
        eqTrebleFilter.connect(compNode);
        compNode.connect(makeupGainNode);
        makeupGainNode.connect(analyser);
        analyser.connect(audioCtx.destination);

        applyEqPreset(currentEqPreset);
        visDataArray = new Uint8Array(analyser.frequencyBinCount);
        tag.textContent = "HUD MIRROR SPECTRUM // 96-BAND HD";
      } catch (e) {
        isVisSimulated = true;
        tag.textContent = "HUD MIRROR SPECTRUM // SIMULATED";
      }
    }

    const barCount = 96;
    const peakHeights = new Float32Array(barCount);
    const smoothHeights = new Float32Array(barCount);

    // Match the canvas backing store to its displayed size (sharper, and no
    // wasted pixels on small screens).
    function fitCanvas() {
      const w = canvas.clientWidth || 800;
      if (canvas.width !== w) canvas.width = w;
      canvas.height = document.body.classList.contains('car-mode') ? 80 : 54;
    }
    fitCanvas();
    window.addEventListener('resize', fitCanvas);

    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function drawSpectrum() {
      // Save battery: no animation frames while paused or in the background,
      // just poll occasionally so playback resumes the animation.
      if (document.hidden || !activeAudio || activeAudio.paused) {
        setTimeout(drawSpectrum, 500);
        return;
      }
      if (reduceMotion) setTimeout(drawSpectrum, 250);
      else requestAnimationFrame(drawSpectrum);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const activeTheme = HUD_THEMES.at(currentThemeIdx) || HUD_THEMES.at(0);
      const baselineY = canvas.height - 13;
      const maxBarH = baselineY - 5;

      // 繪製科技水平基準光軌
      ctx.strokeStyle = `rgba(${activeTheme.rgb}, 0.28)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, baselineY + 0.5);
      ctx.lineTo(canvas.width, baselineY + 0.5);
      ctx.stroke();

      const gap = 2;
      const totalGap = gap * (barCount - 1);
      const barWidth = Math.max(1.5, (canvas.width - totalGap) / barCount);
      let hasSignal = false;

      if (!isVisSimulated && analyser && !activeAudio.paused) {
        analyser.getByteFrequencyData(visDataArray);
        for (let j = 0; j < barCount; j++) {
          if (visDataArray.at(j) > 0) { hasSignal = true; break; }
        }
      }

      // 主光束漸層（由頂部高光過渡到霓虹主色）
      const mainGrad = ctx.createLinearGradient(0, 2, 0, baselineY);
      mainGrad.addColorStop(0, activeTheme.sub);
      mainGrad.addColorStop(0.5, activeTheme.green);
      mainGrad.addColorStop(1, activeTheme.glow);

      // 底部微透明倒影漸層
      const reflectGrad = ctx.createLinearGradient(0, baselineY, 0, canvas.height);
      reflectGrad.addColorStop(0, `rgba(${activeTheme.rgb}, 0.35)`);
      reflectGrad.addColorStop(1, `rgba(${activeTheme.rgb}, 0.0)`);

      for (let i = 0; i < barCount; i++) {
        let targetVal = 2;
        if (!activeAudio.paused) {
          if (!isVisSimulated && hasSignal) {
            // 對數頻率映射，讓低中音更有律動、高音更細膩
            const ratio = i / barCount;
            const binIdx = Math.min(visDataArray.length - 1, Math.floor(Math.pow(ratio, 1.35) * (visDataArray.length * 0.72)));
            targetVal = visDataArray.at(binIdx) || 4;
          } else {
            const t = Date.now() * 0.0042;
            const w1 = Math.sin(t + i * 0.16) * 0.5 + 0.5;
            const w2 = Math.cos(t * 1.4 - i * 0.09) * 0.5 + 0.5;
            const w3 = Math.sin(t * 2.1 + i * 0.31) * 0.5 + 0.5;
            const env = Math.sin((i / barCount) * Math.PI) * 0.6 + 0.4;
            targetVal = (w1 * 95 + w2 * 70 + w3 * 40 + Math.random() * 18) * env + 8;
          }
        }

        const rawH = Math.max(1.5, (targetVal / 255) * maxBarH);
        const prevH = smoothHeights.at(i) || 1.5;
        const barH = prevH + (rawH - prevH) * 0.28;
        smoothHeights.set([barH], i);

        const prevPeak = peakHeights.at(i) || 1.5;
        const nextPeak = barH >= prevPeak ? barH : Math.max(1.5, prevPeak - 0.42);
        peakHeights.set([nextPeak], i);

        const x = i * (barWidth + gap);
        const y = baselineY - barH;
        const radius = Math.min(barWidth / 2, 2);

        // 1. 繪製上方主細膩光柱
        ctx.fillStyle = mainGrad;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(x, y, barWidth, barH, [radius, radius, 0, 0]);
        } else {
          ctx.rect(x, y, barWidth, barH);
        }
        ctx.fill();

        // 2. 繪製下方科技鏡像倒影
        const reflectH = Math.min(11, barH * 0.32);
        if (reflectH > 1) {
          ctx.fillStyle = reflectGrad;
          ctx.fillRect(x, baselineY + 1, barWidth, reflectH);
        }

        // 3. 繪製上方懸浮峰值光點（Peak Hold）
        if (!activeAudio.paused && nextPeak > 3) {
          ctx.fillStyle = activeTheme.sub;
          ctx.fillRect(x, Math.max(1, baselineY - nextPeak - 2.5), barWidth, 1.5);
        }
      }
    }
    drawSpectrum();
  }


  function startTitleMarquee(displayText) {
    stopTitleMarquee();
    let marqueeText = `▶ 正在收聽：${displayText} ｜ Roy's Net Radio 📻 　　`;
    titleMarqueeTimer = setInterval(() => {
      marqueeText = marqueeText.slice(1) + marqueeText[0];
      if (!document.hidden) document.title = marqueeText;
    }, 300);
  }

  function stopTitleMarquee(statusPrefix = "") {
    clearInterval(titleMarqueeTimer);
    titleMarqueeTimer = null;
    document.title = statusPrefix ? `${statusPrefix} ${DEFAULT_PAGE_TITLE}` : DEFAULT_PAGE_TITLE;
  }

  let listeningStats = JSON.parse(localStorage.getItem('roy_listening_stats')) || {
    totalSeconds: 0,
    stationSeconds: {}
  };

  function renderListeningStats() {
    const box = document.getElementById('listeningStatsBox');
    if (!box) return;
    const totalMins = Math.floor(listeningStats.totalSeconds / 60);
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    const timeLabel = hrs > 0 ? `${hrs} 小時 ${mins} 分鐘` : `${mins} 分鐘`;

    const entries = Object.entries(listeningStats.stationSeconds || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    const topHtml = entries.length
      ? entries.map(([name, sec], idx) => `<div style="font-size:0.84rem;margin-top:4px;">${idx + 1}. ${escapeHTML(name)} <span style="color:var(--accent-green);">(${Math.max(1, Math.round(sec / 60))} 分)</span></div>`).join('')
      : '<div style="font-size:0.84rem;color:var(--text-dim);margin-top:4px;">尚無累積收聽紀錄</div>';

    box.innerHTML = `
      <div class="stat-card">
        <div style="font-size:0.8rem;color:var(--text-dim);">⏱️ 累計收聽總時長</div>
        <div style="font-size:1.25rem;font-weight:bold;color:var(--border-glow);margin-top:4px;">${timeLabel}</div>
      </div>
      <div class="stat-card">
        <div style="font-size:0.8rem;color:var(--text-dim);">🏆 最常收聽 TOP 3 電臺</div>
        ${topHtml}
      </div>
    `;
  }

  async function resetListeningStats() {
    if (!await showConfirm('確定要清空所有累計收聽時間與電臺排行統計嗎？', { danger: true })) return;
    listeningStats = { totalSeconds: 0, stationSeconds: {} };
    localStorage.setItem('roy_listening_stats', JSON.stringify(listeningStats));
    renderListeningStats();
  }

    let statSaveTick = 0;
  let lastAudioTime = 0;
  let freezeSeconds = 0;

  setInterval(() => {
    const now = new Date();
    document.getElementById('clockDisplay').textContent = `📅 ${now.toLocaleString('zh-TW', { hour12: false })}`;
    const teleEl = document.getElementById('streamTelemetryTag');
    if (teleEl) {
      if (!activeAudio || activeAudio.paused || currentStationIndex < 0 || !stations.at(currentStationIndex)) {
        teleEl.textContent = 'STANDBY // BUF 0.0s';
        teleEl.style.color = 'var(--text-dim)';
      } else {
        const st = stations.at(currentStationIndex);
        const isHls = st.isHls || st.url.toLowerCase().includes('.m3u8');
        let proto = isHls ? 'HLS' : (st.url.toLowerCase().includes('.m4a') ? 'AAC/M4A' : 'STREAM');
        let bitrateStr = '';
        if (hls && hls.levels && hls.currentLevel >= 0 && hls.levels.at(hls.currentLevel)) {
          const kbps = Math.round((hls.levels.at(hls.currentLevel).bitrate || 0) / 1000);
          if (kbps > 0) bitrateStr = ` ${kbps}kbps`;
        }
        let bufSec = 0;
        try {
          if (activeAudio.buffered && activeAudio.buffered.length > 0) {
            const end = activeAudio.buffered.end(activeAudio.buffered.length - 1);
            bufSec = Math.max(0, end - activeAudio.currentTime);
          }
        } catch (e) {}
        const healthDot = bufSec >= 4 ? '🟢' : (bufSec >= 1.5 ? '🟡' : '🔴');
        teleEl.textContent = `${healthDot} ${proto}${bitrateStr} // BUF ${bufSec.toFixed(1)}s`;
        teleEl.style.color = bufSec >= 4 ? 'var(--accent-green)' : (bufSec >= 1.5 ? 'var(--accent-yellow)' : 'var(--accent-pink)');
      }
    }

    if (activeAudio && !activeAudio.paused && currentStationIndex >= 0 && stations[currentStationIndex]) {
      const stName = stations[currentStationIndex].name;
      listeningStats.totalSeconds = (listeningStats.totalSeconds || 0) + 1;
      listeningStats.stationSeconds[stName] = (listeningStats.stationSeconds[stName] || 0) + 1;
      statSaveTick++;
      if (statSaveTick >= 15) {
        statSaveTick = 0;
        localStorage.setItem('roy_listening_stats', JSON.stringify(listeningStats));
        renderListeningStats();
      }

      // Stall/freeze recovery is handled by js/reconnect.js watchdog.
    } else {
      freezeSeconds = 0;
    }
  }, 1000);

