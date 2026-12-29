// EQ, loudness comp, visualizer, title marquee, listening stats, telemetry.
  let audioCtx = null, analyser = null, recDestNode = null, visDataArray = null, isVisSimulated = false, visInitialized = false, visLoopStarted = false, visScheduleFrame = null;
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
    // Audio graph is only built on a user gesture (play/record) so the
    // AudioContext is not created suspended on page load; the drawing
    // loop itself starts immediately at load (see startVisualizerLoop).
    if (!visInitialized) {
    visInitialized = true;
    const tag = document.getElementById('visModeTag');

    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOSDevice) {
      isVisSimulated = true;
      tag.textContent = "RADIO // LIVE WAVE";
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
        tag.textContent = "RADIO // DIGITAL WAVE";
      } catch (e) {
        isVisSimulated = true;
        tag.textContent = "RADIO // SIMULATED";
      }
    }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    startVisualizerLoop();
  }

  // Drawing loop: runs from page load so the radio + EQ waveform are
  // always visible, even before/without playback. When not playing the
  // frame is completely static (frozen time, fixed EQ heights, needle,
  // sine line and glow do not move); animation only runs while playing.
  // Once initVisualizer() builds the analyser on play, the same loop
  // switches to real frequency data.
  function startVisualizerLoop() {
    // v6.6: idle loop stops after one static frame; playback re-enters
    // here via initVisualizer() (startStream) and resumes animation.
    if (visLoopStarted) { if (visScheduleFrame) visScheduleFrame(); return; }
    const canvas = document.getElementById('visualizerCanvas');
    if (!canvas) return;
    visLoopStarted = true;
    const ctx = canvas.getContext('2d');

    const barCount = 30;
    const eqTargets = new Float32Array(barCount).fill(0.18);
    let eqFrame = 0;
    const smoothHeights = new Float32Array(barCount);
    let tick = 0;
    // Deterministic corrosion so rust/pits don't flicker between frames.
    let seed = 20261229;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const rust = [], pits = [];
    for (let i = 0; i < 150; i++) rust.push([35 + rnd() * 570, 18 + rnd() * 215, 2 + rnd() * 13, rnd()]);
    for (let i = 0; i < 220; i++) pits.push([35 + rnd() * 570, 18 + rnd() * 215, rnd() * 1.8 + 0.5]);

    function rr(x, y, w, h, r) {
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
      else ctx.rect(x, y, w, h);
    }
    function knob(px, py, r, ang) {
      const g = ctx.createRadialGradient(px - r * 0.4, py - r * 0.4, 2, px, py, r);
      g.addColorStop(0, '#5d6b7a'); g.addColorStop(0.6, '#2c3540'); g.addColorStop(1, '#12181f');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#05080c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(150,225,255,0.55)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8;
        ctx.beginPath();
        ctx.moveTo(px + Math.cos(a) * (r - 4), py + Math.sin(a) * (r - 4));
        ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); ctx.stroke();
      }
      ctx.strokeStyle = '#7fe9ff'; ctx.lineWidth = 3;
      ctx.shadowColor = '#37c8ff'; ctx.shadowBlur = 7;
      ctx.beginPath(); ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(ang) * (r - 5), py + Math.sin(ang) * (r - 5)); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#bffcff'; ctx.beginPath(); ctx.arc(px, py, 3.5, 0, Math.PI * 2); ctx.fill();
    }

    let visRafId = null;
    function scheduleVisFrame() {
      if (visRafId === null && !document.hidden) visRafId = requestAnimationFrame(drawSpectrum);
    }
    visScheduleFrame = scheduleVisFrame;
    // v5.4 performance: fully pause canvas drawing while page hidden
    // (cancel rAF, no per-frame work), resume when visible again.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (visRafId !== null) { cancelAnimationFrame(visRafId); visRafId = null; }
      } else {
        scheduleVisFrame();
      }
    });

    function drawSpectrum() {
      visRafId = null;
      if (document.hidden) return;
      const W = canvas.width, H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      const playing = !!(activeAudio && !activeAudio.paused);
      // Idle/pause: time does not advance, so needle, knobs, sine line
      // and glow stay frozen in one static frame until playback starts.
      if (playing) tick += 0.045;
      const t = tick;
      const glow = playing ? 0.72 + Math.sin(t * 4) * 0.28 : 0.52;

      // Approved preview was composed at 640x360; scale to canvas.
      ctx.save();
      ctx.scale(W / 640, H / 360);
      // v5.8: enlarge drawing to fill the smaller frame (near-zero margins).
      ctx.translate(320, 180); ctx.scale(1.06, 1.04); ctx.translate(-320, -180);

      // Drop shadow + dark titanium body with bevel highlight.
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.beginPath(); ctx.ellipse(320, 246, 285, 16, 0, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createLinearGradient(0, 12, 0, 238);
      g.addColorStop(0, '#46525f'); g.addColorStop(0.18, '#333e49');
      g.addColorStop(0.55, '#222b34'); g.addColorStop(1, '#12181f');
      ctx.fillStyle = g; ctx.strokeStyle = '#05080c'; ctx.lineWidth = 3;
      rr(28, 14, 584, 224, 20); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(170,230,255,0.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(48, 16); ctx.lineTo(592, 16); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.beginPath(); ctx.moveTo(48, 236); ctx.lineTo(592, 236); ctx.stroke();

      // Corrosion: rust blotches + pits (clipped to body).
      ctx.save(); rr(28, 14, 584, 224, 20); ctx.clip();
      rust.forEach(r => {
        ctx.fillStyle = r[3] > 0.55 ? 'rgba(150,76,34,0.42)' : (r[3] > 0.28 ? 'rgba(110,58,28,0.38)' : 'rgba(70,110,105,0.3)');
        ctx.beginPath(); ctx.ellipse(r[0], r[1], r[2], r[2] * 0.55, r[3] * 3, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = 'rgba(5,8,10,0.8)';
      pits.forEach(p => { ctx.beginPath(); ctx.arc(p[0], p[1], p[2], 0, Math.PI * 2); ctx.fill(); });
      ctx.restore();

      // Recessed speaker cone with depth shading, cyan-lit pulsing cap.
      ctx.fillStyle = '#070b10'; ctx.beginPath(); ctx.arc(168, 128, 92, 0, Math.PI * 2); ctx.fill();
      const cone = ctx.createRadialGradient(150, 108, 8, 168, 128, 92);
      cone.addColorStop(0, '#3d4c5c'); cone.addColorStop(0.45, '#24303c');
      cone.addColorStop(0.8, '#141c24'); cone.addColorStop(1, '#090e14');
      ctx.fillStyle = cone; ctx.beginPath(); ctx.arc(168, 128, 86, 0, Math.PI * 2); ctx.fill();
      const pulse = playing ? 1 + Math.sin(t * 7) * 0.012 : 1;
      ctx.save(); ctx.translate(168, 128); ctx.scale(pulse, pulse); ctx.translate(-168, -128);
      ctx.strokeStyle = 'rgba(6,10,14,0.92)'; ctx.lineWidth = 3;
      for (let r = 18; r <= 82; r += 11) { ctx.beginPath(); ctx.arc(168, 128, r, 0, Math.PI * 2); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(150,230,255,0.22)'; ctx.lineWidth = 1;
      for (let r = 23; r <= 82; r += 11) { ctx.beginPath(); ctx.arc(168, 128, r, Math.PI * 1.05, Math.PI * 1.65); ctx.stroke(); }
      const cap = ctx.createRadialGradient(158, 116, 2, 168, 128, 24);
      cap.addColorStop(0, 'rgba(160,240,255,' + (0.95 * glow) + ')');
      cap.addColorStop(0.55, '#1e9fd8'); cap.addColorStop(1, '#0b3d5c');
      ctx.fillStyle = cap; ctx.shadowColor = '#37c8ff'; ctx.shadowBlur = 16 * glow;
      ctx.beginPath(); ctx.arc(168, 128, 22, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.restore();
      ctx.strokeStyle = '#4d6a7d'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(168, 128, 90, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(180,240,255,0.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(168, 128, 90, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();

      // Digital glass FM dial.
      ctx.fillStyle = '#081018'; rr(292, 44, 296, 76, 10); ctx.fill();
      ctx.shadowColor = '#37c8ff'; ctx.shadowBlur = 14 * glow;
      const dg = ctx.createLinearGradient(0, 50, 0, 114);
      dg.addColorStop(0, '#0e2c42'); dg.addColorStop(0.6, '#0a1f31'); dg.addColorStop(1, '#061523');
      ctx.fillStyle = dg; rr(298, 50, 284, 64, 8); ctx.fill(); ctx.shadowBlur = 0;
      ctx.save(); rr(298, 50, 284, 64, 8); ctx.clip();
      ctx.strokeStyle = 'rgba(95,215,255,0.25)'; ctx.lineWidth = 1;
      for (let px = 310; px < 580; px += 18) { ctx.beginPath(); ctx.moveTo(px, 52); ctx.lineTo(px, 112); ctx.stroke(); }
      ctx.fillStyle = '#bffcff'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
      ctx.fillText('FM  88   92   96   100   104   108', 440, 74);
      ctx.strokeStyle = '#5fd7ff';
      for (let i = 0; i <= 24; i++) {
        const px = 312 + i * 10.7;
        ctx.beginPath(); ctx.moveTo(px, 82); ctx.lineTo(px, i % 4 === 0 ? 100 : 93); ctx.stroke();
      }
      const nx = 440 + Math.sin(t * 0.7) * 92;
      ctx.strokeStyle = '#ff5470'; ctx.lineWidth = 3;
      ctx.shadowColor = '#ff5470'; ctx.shadowBlur = 9;
      ctx.beginPath(); ctx.moveTo(nx, 58); ctx.lineTo(nx, 108); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(318, 114); ctx.lineTo(392, 50); ctx.lineTo(428, 50); ctx.lineTo(354, 114);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#2b6f8f'; ctx.lineWidth = 2; rr(292, 44, 296, 76, 10); ctx.stroke();
      knob(356, 196, 21, t * 0.12); knob(440, 196, 24, t * 0.4 + 1); knob(524, 196, 21, t * 0.1 + 2);

      // EQ-block columns below the radio: segmented squares, cyan-blue
      // (left) to green (right), dark-grey unlit segments, reflection,
      // and a thin glowing sine line underneath. Calm digital stepping:
      // targets refresh every 8 frames, heights smoothed then quantized
      // to whole segments, so it steps instead of flickering.
      let hasSignal = false;
      if (!isVisSimulated && analyser && playing) {
        analyser.getByteFrequencyData(visDataArray);
        for (let j = 0; j < barCount; j++) { if (visDataArray.at(j) > 0) { hasSignal = true; break; } }
      }
      eqFrame++;
      // Idle targets are constant; refresh them every frame so pausing
      // snaps to the static frame immediately instead of after 8 frames.
      if (!playing || eqFrame % 8 === 0) {
        for (let i = 0; i < barCount; i++) {
          let v = 0.12;
          if (playing) {
            if (!isVisSimulated && hasSignal) {
              const ratio = i / barCount;
              const binIdx = Math.min(visDataArray.length - 1, Math.floor(Math.pow(ratio, 1.35) * (visDataArray.length * 0.72)));
              v = Math.max(0.1, Math.pow((visDataArray.at(binIdx) || 0) / 255, 1.1));
            } else {
              const tt = t * 0.55;
              v = Math.min(1, 0.2 + Math.abs(Math.sin(tt * 2 + i * 0.55)) * 0.55 + Math.abs(Math.sin(tt * 3.4 + i * 0.23)) * 0.38);
            }
          } else {
            // Idle (not playing): fixed EQ heights (no time term), so the
            // columns are visible but completely still in standby.
            v = 0.3 + Math.abs(Math.sin(i * 0.55)) * 0.34 + Math.abs(Math.sin(i * 0.23 + 1.2)) * 0.2;
          }
          eqTargets.set([v], i);
        }
      }
      const bw = 15, gap = 5, total = barCount * (bw + gap), sx = (640 - total) / 2;
      const base = 312, segH = 4.2, segGap = 1.2, maxSeg = 10;
      const eqColor = i => {
        const f = i / (barCount - 1);
        return 'rgb(' + Math.round(40 + f * 40) + ',' + Math.round(210 + f * 40) + ',' + Math.round(235 - f * 190) + ')';
      };
      for (let i = 0; i < barCount; i++) {
        const prev = smoothHeights.at(i) || 0.18;
        // Idle: snap straight to the fixed height (no settling motion).
        const cur = playing
          ? prev + ((eqTargets.at(i) || 0.12) - prev) * 0.14
          : (eqTargets.at(i) || 0.12);
        smoothHeights.set([cur], i);
        const lit = Math.max(1, Math.round(cur * maxSeg));
        for (let sg = 0; sg < maxSeg; sg++) {
          const yy = base - (sg + 1) * (segH + segGap);
          const on = sg < lit;
          ctx.fillStyle = on ? eqColor(i) : 'rgba(90,110,120,0.22)';
          ctx.shadowColor = eqColor(i); ctx.shadowBlur = on ? 6 : 0;
          ctx.fillRect(sx + i * (bw + gap), yy, bw, segH);
          ctx.globalAlpha = on ? 0.3 : 0.09;
          ctx.fillRect(sx + i * (bw + gap), base + 3 + sg * (segH + segGap) * 0.55, bw, segH * 0.55);
          ctx.globalAlpha = 1;
        }
        ctx.shadowBlur = 0;
      }
      // Thin glowing sine-wave line under the reflection.
      ctx.strokeStyle = 'rgba(120,255,205,0.85)'; ctx.lineWidth = 1.6;
      ctx.shadowColor = '#57f2c8'; ctx.shadowBlur = 6;
      ctx.beginPath();
      for (let px = 0; px <= 640; px += 4) {
        const yy = 348 + Math.sin(px * 0.045 + t * 1.6) * 6 * Math.sin(px / 640 * Math.PI);
        if (px === 0) ctx.moveTo(px, yy); else ctx.lineTo(px, yy);
      }
      ctx.stroke(); ctx.shadowBlur = 0;
      ctx.restore();
      // v6.6: only keep animating while playing. Idle/paused draws this
      // one static frame and stops (was redrawing identical frame at
      // 60fps forever, wasting battery). Resume via startVisualizerLoop.
      if (playing) scheduleVisFrame();
    }
    drawSpectrum();
  }
  // Show the radio + waveform immediately on page load (standby/idle),
  // in both normal and car mode; playback upgrades it via initVisualizer().
  startVisualizerLoop();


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

  function resetListeningStats() {
    if (!confirm('確定要清空所有累計收聽時間與電臺排行統計嗎？')) return;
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

