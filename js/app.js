// UI core: escape, HUD themes, car mode, speech, swipe.

  // Non-blocking toast notifications (replace showToast() popups).
  function showToast(message, type) {
    const text = String(message == null ? '' : message);
    let box = document.getElementById('toastBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toastBox';
      box.className = 'toast-box';
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    const kind = type || (/失敗|錯誤|無法|異常|❌/.test(text) ? 'err'
      : (/⚠️|請|已被|格式/.test(text) ? 'warn'
      : (/成功|完成|✅|🎉/.test(text) ? 'ok' : '')));
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' toast-' + kind : '');
    if (kind === 'err') el.setAttribute('role', 'alert');
    el.textContent = text;
    el.title = '點擊關閉';
    el.addEventListener('click', () => el.remove());
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    requestAnimationFrame(() => el.classList.add('show'));
    const ms = Math.min(8000, Math.max(3200, text.length * 90));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, ms);
  }

  // In-page confirm/prompt (HUD style, replaces native dialogs).
  function showDialog({ message, inputDefault = null, okText = '確定', danger = false }) {
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'hud-dialog-overlay';
      overlay.innerHTML = `
        <div class="hud-dialog" role="alertdialog" aria-modal="true" aria-label="確認">
          <div class="hud-dialog-msg"></div>
          ${inputDefault !== null ? '<input type="number" class="hud-dialog-input" min="1" max="480" inputmode="numeric">' : ''}
          <div class="hud-dialog-btns">
            <button type="button" class="hud-dialog-cancel">取消</button>
            <button type="button" class="hud-dialog-ok${danger ? ' danger' : ''}">${okText}</button>
          </div>
        </div>`;
      overlay.querySelector('.hud-dialog-msg').textContent = message;
      const input = overlay.querySelector('.hud-dialog-input');
      if (input) input.value = inputDefault;
      const done = (val) => { overlay.remove(); document.removeEventListener('keydown', onKey); resolve(val); };
      const onKey = (e) => {
        if (e.key === 'Escape') done(input ? null : false);
        if (e.key === 'Enter' && (!input || document.activeElement === input)) done(input ? input.value : true);
      };
      document.addEventListener('keydown', onKey);
      overlay.addEventListener('click', (e) => { if (e.target === overlay) done(input ? null : false); });
      overlay.querySelector('.hud-dialog-cancel').addEventListener('click', () => done(input ? null : false));
      overlay.querySelector('.hud-dialog-ok').addEventListener('click', () => done(input ? input.value : true));
      document.body.appendChild(overlay);
      (input || overlay.querySelector('.hud-dialog-ok')).focus();
      if (input) input.select();
    });
  }
  function showConfirm(message, opts = {}) { return showDialog({ message, ...opts }); }
  function showPrompt(message, inputDefault) { return showDialog({ message, inputDefault }); }

  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '\u0027');
  }

        const HUD_THEMES = [
    { name: '賽博青藍', glow: '#00f3ff', rgb: '0, 243, 255', sub: '#8be9fd', green: '#00ff9d', pink: '#ff007f', bg: '#101d36', dark: '#070b14' },
    { name: '駭客任務綠', glow: '#00ff66', rgb: '0, 255, 102', sub: '#99ffbb', green: '#aaff00', pink: '#ff3366', bg: '#082214', dark: '#040f09' },
    { name: '霓虹紫羅蘭', glow: '#d966ff', rgb: '217, 102, 255', sub: '#eeb3ff', green: '#00f3ff', pink: '#ff007f', bg: '#1e1035', dark: '#0d0717' },
    { name: '琥珀黃金', glow: '#ffb700', rgb: '255, 183, 0', sub: '#ffe082', green: '#00ff9d', pink: '#ff4444', bg: '#261a08', dark: '#120c03' },
    { name: '血色櫻花紅', glow: '#ff2a6d', rgb: '255, 42, 109', sub: '#ff85a2', green: '#05d9e8', pink: '#ffbe0b', bg: '#2b0916', dark: '#14040a' },
    { name: '日落霓虹橘', glow: '#ff6b35', rgb: '255, 107, 53', sub: '#ffb085', green: '#ffd166', pink: '#ef476f', bg: '#2b1226', dark: '#140712' },
    { name: '星際銀白', glow: '#e2e8f0', rgb: '226, 232, 240', sub: '#f8fafc', green: '#38bdf8', pink: '#fb7185', bg: '#1e293b', dark: '#090d14' },
    { name: '森林鼠尾草（柔和）', glow: '#84a98c', rgb: '132, 169, 140', sub: '#cad2c5', green: '#a3b18a', pink: '#e07a5f', bg: '#1b2621', dark: '#0f1613' }
  ];
  // v4.8: themes trimmed from 18 to 8 clearly distinct ones (the ten soft
  // variants looked too similar). Map a saved old index to the closest new
  // theme so returning users keep a similar colour.
  const OLD_THEME_MAP = [0, 1, 2, 3, 4, 0, 5, 6, 7, 3, 2, 0, 7, 6, 5, 7, 2, 6];
  let currentThemeIdx = parseInt(localStorage.getItem('roy_hud_theme') || '0', 10);
  if (localStorage.getItem('roy_hud_theme_v') !== '2') {
    currentThemeIdx = OLD_THEME_MAP[currentThemeIdx] ?? 0;
    localStorage.setItem('roy_hud_theme', currentThemeIdx);
    localStorage.setItem('roy_hud_theme_v', '2');
  }
  if (!(currentThemeIdx >= 0 && currentThemeIdx < HUD_THEMES.length)) currentThemeIdx = 0;

  function applyHudTheme(idx) {
    const safeIdx = (idx >= 0 && idx < HUD_THEMES.length) ? idx : 0;
    const t = HUD_THEMES.at(safeIdx) || HUD_THEMES.at(0);
    document.documentElement.style.setProperty('--bg-dark', t.dark || '#070b14');
    document.documentElement.style.setProperty('--border-glow', t.glow);
    document.documentElement.style.setProperty('--border-glow-rgb', t.rgb);
    document.documentElement.style.setProperty('--sub-title', t.sub);
    document.documentElement.style.setProperty('--accent-green', t.green);
    document.documentElement.style.setProperty('--accent-pink', t.pink);
    document.body.style.background = `radial-gradient(circle at top, ${t.bg} 0%, ${t.dark || '#070b14'} 80%)`;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', t.dark || '#070b14');
    const sel = document.getElementById('themeSelect');
    if (sel && sel.value !== String(safeIdx)) sel.value = String(safeIdx);
  }
  applyHudTheme(currentThemeIdx);

  function selectHudTheme(val) {
    currentThemeIdx = parseInt(val, 10) || 0;
    localStorage.setItem('roy_hud_theme', currentThemeIdx);
    applyHudTheme(currentThemeIdx);
  }
  function cycleHudTheme() {
    currentThemeIdx = (currentThemeIdx + 1) % HUD_THEMES.length;
    localStorage.setItem('roy_hud_theme', currentThemeIdx);
    applyHudTheme(currentThemeIdx);
  }

    function toggleCarMode(forceState) {
    const isCar = typeof forceState === 'boolean'
      ? document.body.classList.toggle('car-mode', forceState)
      : document.body.classList.toggle('car-mode');
    localStorage.setItem('roy_car_mode', isCar ? '1' : '0');
    const btn = document.getElementById('carModeBtn');
    if (btn) {
      btn.textContent = isCar ? '🚘 退出車用' : '🚘 車用模式';
      btn.className = isCar ? 'btn-mini btn-pink' : 'btn-mini btn-green';
    }
    // requestWakeLock/releaseWakeLock are defined in stations.js, which loads
    // after app.js. Guard the calls so restoring car mode on startup does not
    // throw a ReferenceError and abort the rest of this script.
    if (isCar) { if (typeof requestWakeLock === 'function') requestWakeLock(); }
    else if (typeof releaseWakeLock === 'function') releaseWakeLock();
    // Re-apply the list filter for the new mode (car mode has its own
    // 全部/最愛/紀錄 bar; presets are not offered while driving).
    if (typeof setFilter === 'function' && typeof currentFilter !== 'undefined') {
      setFilter(isCar && currentFilter === 'presets' ? 'all' : currentFilter);
    }
  }
  if (localStorage.getItem('roy_car_mode') === '1') {
    toggleCarMode(true);
    // By DOMContentLoaded every classic script has run, so the wake lock
    // helper exists; request it then for the restored car mode.
    document.addEventListener('DOMContentLoaded', () => {
      if (document.body.classList.contains('car-mode') && typeof requestWakeLock === 'function') requestWakeLock();
    });
  }

   function speakCarFeedback(message) {
    if (!document.body.classList.contains('car-mode')) return;
    if (!('speechSynthesis' in window) || !message) return;
    try {
      window.speechSynthesis.cancel();
      const cleanMsg = String(message).replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s\-()，。！]/g, '').trim();
      const utter = new SpeechSynthesisUtterance(cleanMsg || message);
      utter.lang = 'zh-TW';
      utter.rate = 1.08;
      utter.volume = 0.92;
      window.speechSynthesis.speak(utter);
    } catch (e) {}
  }

  function speakStationName(stationName) {
    speakCarFeedback(stationName);
  }

  let stationEqMap = JSON.parse(localStorage.getItem('roy_station_eq_map')) || {};
  function saveCurrentStationEq(presetKey, customVals) {
    if (currentStationIndex >= 0 && stations[currentStationIndex]) {
      const url = stations[currentStationIndex].url;
      stationEqMap[url] = presetKey === 'custom'
        ? { preset: 'custom', ...customVals }
        : { preset: presetKey };
      localStorage.setItem('roy_station_eq_map', JSON.stringify(stationEqMap));
    }
  }

  (function initSwipeGesture() {
    const area = document.getElementById('swipeTouchArea');
    if (!area) return;
    let startX = 0, startY = 0;
    area.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      }
    }, { passive: true });
    area.addEventListener('touchend', (e) => {
      if (e.changedTouches.length === 1) {
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          if (dx < 0) nextStation();
          else prevStation();
        }
      }
    }, { passive: true });
  })();

