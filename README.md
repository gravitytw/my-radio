# Roy's Radio — CYBER HUD v5.1.2

單一 HTML（v4.3）拆分優化版。功能與電台清單、Firebase 設定值皆保留原樣。

## 結構

```
index.html            頁面骨架（引用 css/js，皆帶 ?v=5.1.2 版本參數）
css/style.css         原 <style> 全數抽出
js/loader.js          外部函式庫載入（HLS.js、Firebase compat）
js/firebase.js        firebaseConfig（原值未改）+ 初始化
js/app.js             主題/車用模式/語音/滑動切台
js/stations.js        預設電台清單、共用狀態、audio 元素
js/audio-eq.js        EQ/音量平衡/頻譜/收聽統計/串流遙測
js/auth-cloud.js      登入註冊、雲端讀寫
js/station-list.js    篩選/搜尋/清單渲染/最愛/紀錄
js/reconnect.js       防斷線：指數退避重連、卡頓看門狗、HLS 錯誤分類恢復
js/media-session.js   鎖屏/方向盤控制（Media Session API）
js/player.js          播放核心（HLS/原生、播放/暫停/停止/切台）
js/sleep-icy.js       睡眠定時、ICY 曲目輪詢
js/recording.js       錄音與保險箱
js/manage.js          快捷選台牆、電台管理、匯入匯出
js/app-init.js        還原上次狀態、PWA 更新、版本同步
manifest.json / sw.js / icon-192.png / icon-512.png   PWA
version.json          版本單一來源（頁面啟動時讀取顯示）
firebase.json         Firebase Hosting 設定（public=_site、快取標頭）
scripts/build-site.sh 組裝 _site/（雙邊部署的單一來源）
.github/workflows/deploy.yml  push main 同步部署 GitHub Pages + Firebase
```

拆分方式：傳統 `<script>` 依原程式順序載入（非 ES modules），因為原頁面大量使用
inline `onclick` 全域函式；傳統 script 可完整保留全域函式與載入順序，功能不變。
注意：各檔頂層 `let/const` 共用全域詞彙作用域，**不要**在不同檔案重複宣告同名變數，
新增檔案請加在 index.html 的 script 清單正確位置。

## 本次優化

### 1. 鎖屏與方向盤切台（Media Session）
- metadata：曲名（ICY）或電台名為 title、電台/分類為 artist、分類入 album；
  artwork 含動態電台圖示 512 + icon-512/192/96 多尺寸。
- actions：play（自動恢復/重啟串流）、pause、stop（完全停止但保留選台）、
  previoustrack/nexttrack 切台、seekbackward/seekforward 映射上一台/下一台
  （直播無可 seek，車機長按常送 seek 事件）、seekto 清除避免出現進度條。
- `setPositionState`：直播以 duration=Infinity 設定（不支援的瀏覽器自動清除，不報錯）。
- `playbackState` 於播放/暫停/停止/playing/回前景時同步；每個 handler 個別
  try/catch，iOS Safari / Android Chrome 不支援的 action 不會影響其他控制。
- 切台、暫停恢復、ICY 標題更新時皆更新 metadata（原有呼叫點保留）。

### 2. 串流防斷線
- 自動重連：指數退避 1→2→4…秒（上限 30 秒）+ 0–1 秒 jitter，最多 8 次；
  同時只允許一個重連計時器，避免重連風暴；UI 顯示倒數與次數。
- 卡頓恢復：waiting/stalled 監測 + 每 4 秒看門狗偵測 currentTime 凍結
  （>15 秒且緩衝不足自動重連），取代原固定 6 秒硬重啟。
- HLS fatal 分類：NETWORK_ERROR 以退避 `startLoad()` 恢復（3 次）、
  MEDIA_ERROR `recoverMediaError()`（2 次）、其他/超限才重建串流。
- 第 3 次重連自動切換無 CORS 原生備援（保留原行為）。
- online 事件立即重連、offline 暫停重連等待、visibilitychange 回前景
  檢查被系統暫停/背景凍結並恢復；使用者主動暫停/睡眠定時停止時絕不誤重連。
- 切台以 generation token 忽略舊串流的遲到錯誤；AbortError/NotAllowedError
  不觸發重連（後者提示按播放鍵）。

### 3. 版本統一
- 全站統一 **v4.4**（原檔標題 v4.3、內部 APP_VERSION 卻是 v4.7，已統一）。
- `version.json` 為版本單一來源，頁面啟動讀取後同步標題與 H1 顯示。
- css/js 引用帶 `?v=5.1.2`，升版時改 version.json + 引用參數 + sw.js 的 CACHE 名稱。

## 部署（GitHub Pages 與 Firebase 同步，解決版本不一致）

原則：**只維護一份程式碼**，push 到 `main` 後 GitHub Actions 把同一份
`_site/` 同時發布到兩邊，不再手動分別上傳。

一次性設定：
1. 把本目錄內容放進 GitHub repo（`gravitytw/my-radio`）根目錄，push 到 `main`。
2. GitHub repo → Settings → Pages → Source 選 **GitHub Actions**。
3. Firebase 服務帳號：Google Cloud Console → IAM → 建立服務帳號，
   角色給 **Firebase Hosting Admin**，下載 JSON 金鑰。
4. GitHub repo → Settings → Secrets and variables → Actions → 新增 secret
   `FIREBASE_SERVICE_ACCOUNT`，值貼上該 JSON 全文。
   （舊式 `FIREBASE_TOKEN`：本機 `firebase login:ci` 取得，可改用 workflow 內
   註解的 firebaseToken 方式，但 token 會過期，建議服務帳號。）
5. 確認 `firebase.json` 與 workflow 的 `projectId: roy-radio` 是你的專案 ID
   （依原 firebaseConfig 的 authDomain 推定，如不同請改兩處）。

之後每次更新：改程式 →（升版時改 version.json 與 ?v= 參數）→ push main，
兩邊自動同版。快取策略：HTML/version.json/sw.js 不快取（永遠拿新版），
css/js/圖示長快取 immutable（靠 ?v= 參數換版失效）。

手動部署（備援）：`bash scripts/build-site.sh && firebase deploy --only hosting`。

本機預覽：`python3 -m http.server 8000` 後開 http://localhost:8000
（直接用 file:// 開，version.json 與 Service Worker 會自動略過，其餘功能正常）。
