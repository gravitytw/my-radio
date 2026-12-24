// Recording (MediaRecorder / direct stream) + vault.
  let recAbortController = null;
  let isDirectStreamRec = false;
  let activeStreamReader = null;

    const MAX_REC_CHUNK_BYTES = 80 * 1024 * 1024;
  let recPartNumber = 1;

  function flushRecordingSegment(stationName, mimeType, ext, partNum) {
    if (!recordedChunks.length) return;
    const blob = new Blob(recordedChunks, { type: mimeType });
    recordedChunks = [];
    recBytes = 0;

    const url = URL.createObjectURL(blob);
    const timeStamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const partTag = partNum > 1 ? `_Part${partNum}` : '';
    const fileName = `${stationName}_${timeStamp}${partTag}.${ext}`;

    savedRecordings.unshift({
      name: fileName,
      url,
      blob,
      mimeType,
      time: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
      sizeMB: (blob.size / (1024 * 1024)).toFixed(2)
    });
    renderRecordingVault();
  }

  function toggleRecording() {
    if ((mediaRecorder && mediaRecorder.state === 'recording') || isDirectStreamRec) {
      stopRecording();
    } else {
      startRecording();
    }
  }

  async function startRecording() {
    if (activeAudio.paused || currentStationIndex < 0) {
      speakCarFeedback('請先播放電台再錄音');
      return showToast('請先開始播放電臺再進行錄音！');
    }

    const st = stations[currentStationIndex];
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const CORS_PROXY = "https:" + "//radio-proxy.ming-answer.workers.dev/?url=";

    let rawSrc = (activeAudio.currentSrc || activeAudio.src || '').trim();
    let targetUrl = (rawSrc && !rawSrc.startsWith('blob:')) ? rawSrc : (st.url || '').trim();
    if (targetUrl.startsWith(CORS_PROXY)) {
      targetUrl = decodeURIComponent(targetUrl.slice(CORS_PROXY.length));
    }

    const isHls = st.isHls || targetUrl.toLowerCase().includes('.m3u8');
    recPartNumber = 1;

    const setRecUI = (active) => {
      const btn = document.getElementById('recordBtn');
      if (active) {
        requestWakeLock();
        speakCarFeedback('開始錄音');
        btn.textContent = '⏹ 停止錄音';
        btn.classList.add('recording');
        recSeconds = 0;
        recBytes = 0;
        document.getElementById('recTimer').textContent = '00:00 (0.0 MB)';
        recInterval = setInterval(() => {
          recSeconds++;
          const mb = (recBytes / (1024 * 1024)).toFixed(1);
          const timeStr = `${String(Math.floor(recSeconds / 60)).padStart(2, '0')}:${String(recSeconds % 60).padStart(2, '0')}`;
          const partLabel = recPartNumber > 1 ? ` [第${recPartNumber}段]` : '';
          document.getElementById('recTimer').textContent = `${timeStr} (${mb} MB)${partLabel}`;
        }, 1000);
      } else {
        releaseWakeLock();
        clearInterval(recInterval);
        btn.textContent = '⏺ 開始錄音';
        btn.classList.remove('recording');
        document.getElementById('recTimer').textContent = '';
      }
    };

    const fetchWithFallback = async (fetchTarget, signal) => {
      let err1 = '';
      try {
        const res1 = await fetch(fetchTarget, { signal, redirect: 'follow' });
        if (res1.ok && res1.body) return res1;
        err1 = `直連狀態 ${res1.status}`;
      } catch (e) {
        if (e.name === 'AbortError') throw e;
        err1 = e.message;
      }
      const res2 = await fetch(CORS_PROXY + encodeURIComponent(fetchTarget), { signal, redirect: 'follow' });
      if (!res2.ok || !res2.body) {
        throw new Error(`直連失敗(${err1}) / 代理失敗(HTTP ${res2.status})，網址：${fetchTarget}`);
      }
      return res2;
    };

    if (isHls) {
      isDirectStreamRec = true;
      recordedChunks = [];
      recAbortController = new AbortController();
      const signal = recAbortController.signal;
      const downloadedSegments = new Set();
      setRecUI(true);

      (async () => {
        try {
          while (!signal.aborted) {
            const m3u8Res = await fetchWithFallback(targetUrl, signal);
            let m3u8Text = await m3u8Res.text();
            let currentBaseUrl = targetUrl.substring(0, targetUrl.lastIndexOf('/') + 1);

            const subPlaylistLine = m3u8Text.split(/\r?\n/).find(l => l.trim() && !l.startsWith('#') && l.includes('.m3u8'));
            if (subPlaylistLine) {
              const subUrl = subPlaylistLine.trim().startsWith('http') ? subPlaylistLine.trim() : currentBaseUrl + subPlaylistLine.trim();
              const subRes = await fetchWithFallback(subUrl, signal);
              m3u8Text = await subRes.text();
              currentBaseUrl = subUrl.substring(0, subUrl.lastIndexOf('/') + 1);
            }

            const lines = m3u8Text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
            for (const seg of lines) {
              if (signal.aborted) break;
              const segUrl = seg.startsWith('http') ? seg : currentBaseUrl + seg;
              if (!downloadedSegments.has(segUrl)) {
                downloadedSegments.add(segUrl);
                if (downloadedSegments.size > 60) {
                  const firstKey = downloadedSegments.values().next().value;
                  downloadedSegments.delete(firstKey);
                }
                const segRes = await fetchWithFallback(segUrl, signal);
                const buf = await segRes.arrayBuffer();
                if (buf && buf.byteLength > 0) {
                  recordedChunks.push(buf);
                  recBytes += buf.byteLength;
                  if (recBytes >= MAX_REC_CHUNK_BYTES) {
                    flushRecordingSegment(st.name, 'audio/aac', 'aac', recPartNumber++);
                  }
                }
              }
            }
            await new Promise(r => setTimeout(r, 2500));
          }
        } catch (err) {
          if (err.name !== 'AbortError') showToast('警廣切片錄音中斷：' + err.message);
        } finally {
          flushRecordingSegment(st.name, 'audio/aac', 'aac', recPartNumber);
          isDirectStreamRec = false;
          setRecUI(false);
        }
      })();
      return;
    }

    if (isIOS || !isHls) {
      isDirectStreamRec = true;
      recordedChunks = [];
      recAbortController = new AbortController();
      try {
        const response = await fetchWithFallback(targetUrl, recAbortController.signal);
        if (!response.body) throw new Error('串流伺服器無回應');

        const contentType = (response.headers.get('Content-Type') || '').toLowerCase();
        const isAac = contentType.includes('aac') || contentType.includes('mp4') || targetUrl.includes('revma.com') || targetUrl.includes('.m4a');
        const ext = isAac ? 'aac' : 'mp3';
        const finalMime = isAac ? 'audio/aac' : 'audio/mpeg';

        setRecUI(true);
        const reader = response.body.getReader();
        activeStreamReader = reader;
        (async () => {
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value && value.length > 0) {
                recordedChunks.push(value);
                recBytes += value.length;
                if (recBytes >= MAX_REC_CHUNK_BYTES) {
                  flushRecordingSegment(st.name, finalMime, ext, recPartNumber++);
                }
              }
            }
          } catch (e) {
          } finally {
            flushRecordingSegment(st.name, finalMime, ext, recPartNumber);
            isDirectStreamRec = false;
          }
        })();
        return;
      } catch (err) {
        isDirectStreamRec = false;
        return showToast('啟動串流錄音失敗：' + err.message);
      }
    }

    isDirectStreamRec = false;
    initVisualizer();
    if (audioCtx && audioCtx.state === 'suspended') await audioCtx.resume();

    try {
      const stream = (recDestNode && recDestNode.stream)
        ? recDestNode.stream
        : (audio.captureStream ? audio.captureStream() : null);
      if (!stream) return showToast('瀏覽器不支援音訊擷取。');

      const mimeTypes = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
      let selectedType = mimeTypes.find(t => MediaRecorder.isTypeSupported(t)) || '';

      recordedChunks = [];
      mediaRecorder = selectedType ? new MediaRecorder(stream, { mimeType: selectedType }) : new MediaRecorder(stream);
      mediaRecorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) {
          recordedChunks.push(e.data);
          recBytes += e.data.size;
        }
      };
      mediaRecorder.onstop = () => {
        const finalMime = mediaRecorder.mimeType || selectedType || 'audio/webm';
        const ext = finalMime.includes('mp4') ? 'm4a' : 'webm';
        flushRecordingSegment(st.name, finalMime, ext, recPartNumber);
      };

      mediaRecorder.start(1000);
      setRecUI(true);
    } catch (err) {
      showToast('無法啟動錄音：' + err.message);
    }
  }

  function stopRecording() {
    isDirectStreamRec = false;
    releaseWakeLock();
    speakCarFeedback('停止錄音並已儲存');
    if (activeStreamReader) {
      activeStreamReader.cancel().catch(() => {});
      activeStreamReader = null;
    }
    if (recAbortController) {
      recAbortController.abort();
      recAbortController = null;
    }
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
    clearInterval(recInterval);
    const btn = document.getElementById('recordBtn');
    btn.textContent = '⏺ 開始錄音';
    btn.classList.remove('recording');
    document.getElementById('recTimer').textContent = '';
  }

  function shareRecording(idx) {
    const rec = savedRecordings[idx];
    if (!rec || !rec.blob) return;
    const file = new File([rec.blob], rec.name, { type: rec.mimeType });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: rec.name }).catch(() => {});
    } else {
      showToast('此瀏覽器不支援直接分享，請點擊「⬇ 下載」按鈕儲存檔案。');
    }
  }

    function renderRecordingVault() {
    const vault = document.getElementById('recordingVault');
    const list = document.getElementById('recordingList');
    if (!savedRecordings.length) { vault.classList.add('hidden'); return; }
    vault.classList.remove('hidden');
    const canShareFiles = typeof navigator.canShare === 'function';

    // 計算目前錄音保險箱總佔用容量 (MB)
    const totalMB = savedRecordings.reduce((sum, r) => sum + (parseFloat(r.sizeMB) || 0), 0);
    const warnHtml = totalMB >= 300
      ? `<div style="background:rgba(255,208,0,0.16);border:1px solid var(--accent-yellow);color:var(--accent-yellow);padding:6px 10px;border-radius:5px;font-size:0.8rem;margin-bottom:8px;">⚠️ 目前暫存錄音已達 <strong>${totalMB.toFixed(1)} MB</strong>，建議下載保存後刪除舊檔，避免手機瀏覽器空間不足。</div>`
      : `<div style="font-size:0.78rem;color:var(--text-dim);margin-bottom:6px;">📦 目前暫存總容量：<strong style="color:var(--accent-green);">${totalMB.toFixed(1)} MB</strong>（共 ${savedRecordings.length} 個檔案）</div>`;

    list.innerHTML = warnHtml + savedRecordings.map((rec, i) => `
      <div class="rec-item">
        <div style="flex:1;min-width:160px;">
          <strong style="font-size:0.88rem;">${escapeHTML(rec.name)}</strong>
          <div style="font-size:0.75rem;color:var(--text-dim);">錄製時間：${escapeHTML(rec.time)} ${rec.sizeMB ? `｜ 大小：${rec.sizeMB} MB` : ''}</div>
        </div>
        <audio controls playsinline src="${rec.url}"></audio>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <a href="${rec.url}" download="${escapeHTML(rec.name)}"><button class="btn-green btn-mini" type="button">⬇ 下載</button></a>
          ${canShareFiles ? `<button class="btn-yellow btn-mini" type="button" onclick="shareRecording(${i})">📤 存到手機</button>` : ''}
          <button class="btn-pink btn-mini" type="button" onclick="deleteRecording(${i})">🗑</button>
        </div>
      </div>
    `).join('');
  }


  function deleteRecording(idx) {
    URL.revokeObjectURL(savedRecordings[idx].url);
    savedRecordings.splice(idx, 1);
    renderRecordingVault();
  }

