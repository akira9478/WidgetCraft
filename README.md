# WidgetCraft

> 一個專為桌面瀏覽器**新分頁（New Tab）**設計的模組化起始頁，結合正方形自由網格與統一的沙盒微元件模板引擎，免架設伺服器、直接載入本機擴充套件即可使用。
>
> A desktop-focused modular browser **New Tab** startpage combining a freeform square-grid layout with a unified sandboxed micro-widget engine — zero backend, zero hosting, load directly as a local browser extension.

**WidgetCraft** 是一個極簡、零依賴、純本機運行的桌面瀏覽器新分頁起始頁（New Tab Startpage）。為了避免寫死大量特例功能，WidgetCraft 除了最基礎的**搜尋列**與**固定網址捷徑**之外，所有內建工具（**歷史紀錄列表、儀表板時鐘、相簿造景輪播、極簡工程計算機、快捷便條紙、專注計時器**）皆以**統一的沙盒自訂微元件模板（`custom-script`）**實作，讓每一個內建元件都能直接打開原始碼調整、分享 JSON，也能作為 AI 生成新微元件的實作範例。

---

## 核心特色

- **開箱即用的本機新分頁套件**：內建 Manifest V3 `manifest.json`，常駐權限提供剪貼簿、通知、歷史紀錄、書籤、常用網站與分頁管理等本機橋接能力；「下載紀錄（`downloads`）」與「單一網域跨網域抓取（`optional_host_permissions`）」預設關閉，改由使用者親自點擊確認授權並可隨時撤銷。
- **正方形自由座標網格與多分頁工作台（Multi-Page Freeform Grid）**：所有單位格嚴格維持 1:1 正方形（可選「依欄數自動放大填滿」或嚴格固定 `56 / 64 / 72 / 84 / 96px` 不浮動）。頂部列內建多分頁切換（全分頁共用色系、桌布與網格設定，支援新增分頁、排版模式下改名／刪除分頁與跨頁搬移元件），每個元件具備獨立 `(x, y, w, h)` 座標，自由拖放不推移其他方塊。
- **統一微元件模板架構（無特例設計）**：
  - **基礎導覽元件（2 種）**：`Google / AI 雙模搜尋列`、`固定網址捷徑`。
  - **內建開放原始碼微元件（全部採用統一 `custom-script` 模板）**：`歷史紀錄列表`、`儀表板時鐘`、`相簿造景輪播`、`極簡工程計算機`、`快捷便條紙`、`專注計時器`——列於「內建元件」方便隨取隨用，同時完全開放 HTML / CSS / JS 原始碼，加入桌面後皆可直接改寫與分享。
- **動態自訂微元件庫 + AI 製作 Prompt**：保留常駐的「建立空白自訂微元件」入口，個人微元件庫隨匯入／收錄與刪除動態維護；並內建 **AI 製作 Prompt** 產生器，一鍵複製完整沙盒與色系變數規格，讓 ChatGPT、Claude 或 Gemini 產出可直接貼上匯入的微元件 JSON。
- **多色系主題、自訂背景圖與右側抽屜介面**：提供 5 套高對比 OKLCH 色系（夜幕暖橘、深海測站、松林石板、暖紙墨黑、石板製圖），支援背景圖網址與本機桌布上傳（含遮罩濃度與元件底面不透明度滑桿），所有管理與編輯視窗皆採右側滑出抽屜。
- **純本地與零成本備份還原**：無後端伺服器、零外部框架、零廣告追蹤；所有版面、微元件庫與元件資料皆存於本機 `localStorage`，支援一鍵匯出 `startpage-backup-YYYYMMDD.json` 完整備份與驗證還原。

---

## 安裝與使用（免架設伺服器）

### 方式一：載入為瀏覽器「新分頁」擴充套件（推薦）

適用於 **Chrome、Edge、Brave、Vivaldi、Arc** 等所有 Chromium 核心桌面瀏覽器，**不需要託管網站，也不需要任何額外跳轉套件**：

1. 下載或 Clone 本專案至電腦上的固定資料夾（例如 `~/WidgetCraft`）。
2. 在瀏覽器網址列輸入擴充套件管理頁面：
   - Chrome：`chrome://extensions/`
   - Edge：`edge://extensions/`
   - Brave：`brave://extensions/`
3. 開啟右上角的 **「開發人員模式（Developer mode）」**。
4. 點擊 **「載入未封裝項目（Load unpacked）」**，選取 `WidgetCraft` 專案根目錄（包含 `manifest.json` 的資料夾）。
5. 完成！立即開啟一個新分頁（`Ctrl + T` / `Cmd + T`）即可看到 WidgetCraft 桌面。

> **隱私與安全說明**：所有常駐權限皆為純本機瀏覽器功能，無任何遠端伺服器、追蹤或資料上傳；高風險的「下載紀錄」與「外部 `https://` 網域抓取」列為 MV3 選用權限，預設關閉，僅在使用者親自於「網格與備份 → 擴充權限」或即時確認提示中按下同意後才對該功能／單一網域生效。

### 方式二：直接雙擊本機檔案開啟

若只是要在本機快速試用，下載專案後**直接雙擊根目錄的 `index.html`** 即可在瀏覽器運行（無須建置工具或啟動伺服器；歷史紀錄微元件會自動改為顯示本頁搜尋與捷徑點擊紀錄）。

---

## 系統架構總覽

全專案維持純靜態架構（Pure HTML + CSS + Vanilla JS），無須任何建置步驟：

| 核心模組 | 檔案路徑 | 實作技術 | 功能職責 |
| --- | --- | --- | --- |
| **Extension Manifest** | `manifest.json`, `icons/` | Manifest V3 (`chrome_url_overrides.newtab` + `sandbox` + `history`) | 覆寫瀏覽器新分頁，宣告 MV3 沙盒頁面並提供歷史紀錄權限。 |
| **Desktop Grid Engine** | `js/grid.js` | CSS Grid 1:1 正方格 + Pointer 拖曳／縮放 | 管理明確 `(x, y, w, h)` 自由座標、無推移拖放、右下角縮放與選取編輯工具列。 |
| **Core Primitives** | `js/widgets.js` | 原生 JS 渲染器 | 僅實作「搜尋列」與「固定網址捷徑」兩種基礎導覽元件，其餘全數交由沙盒引擎統一渲染。 |
| **Unified Sandbox Engine** | `js/sandbox.js`, `sandbox.html`, `js/sandbox-frame.js` | Shadow DOM + MV3 Sandboxed Iframe + `postMessage` RPC | 以統一模板渲染所有內建開源微元件與使用者自訂微元件，注入 `(root, storage, host)` 並同步主題色票。 |
| **Open-Source Presets & AI Prompt** | `js/defaults.js` | 統一 `custom-script` JSON 模板 | 內建 6 套官方開源微元件（歷史紀錄、時鐘、相簿輪播、計算機、便條紙、計時器）、常駐空白範本與 AI Prompt 產生器。 |
| **Profile & Library Manager** | `js/storage.js`, `js/app.js` | `localStorage` + `Blob` + `FileReader` + Clipboard API | 管理微元件庫動態增刪、單一微元件 JSON 分享匯入、整站設定備份還原與右側抽屜介面。 |
| **Web Hash Sharing (Optional)** | `js/web-share.js` | `CompressionStream` (`deflate-raw`) + Base64URL + Opaque Iframe | 僅在 `http:`/`https:` 網域（如 GitHub Pages 展示站）啟用；提供 `#wc-widget=...` 壓縮連結分享與無權限隔離預覽，對本機擴充套件與 `file://` 零影響。 |

---

## 統一可分享微元件格式（Shareable Widget JSON）

所有官方內建開源微元件與使用者自訂微元件皆共用同一套標準 JSON 結構，可透過元件標題列按鈕複製或下載為 `<name>.widget.json`，並透過「新增元件 → 匯入微元件 JSON」快速安裝：

```json
{
  "widgetType": "custom-script",
  "meta": {
    "name": "極簡工程計算機",
    "author": "WidgetCraft",
    "version": "2.0",
    "defaultSize": { "w": 3, "h": 5 }
  },
  "html": "<div class='calc'><input id='res' readonly><div class='keys'>...</div></div>",
  "css": ".calc { display: flex; flex-direction: column; height: 100%; }",
  "js": "const res = root.getElementById('res'); /* 透過 root / storage / host 實作完整功能 */"
}
```

### 沙盒注入物件說明

微元件腳本執行時會自動傳入三個參數（`root`, `storage`, `host`）：

- `root`：該微元件專屬的 `ShadowRoot`，請使用 `root.getElementById(...)` / `root.querySelector(...)` 操作元件內部 DOM。
- `storage`：該微元件實例專屬的持久化儲存 API（自動命名空間隔離，並於 MV3 沙盒模式自動同步回主頁 `localStorage`）：
  - `storage.get(key, defaultValue)`
  - `storage.set(key, value)`
  - `storage.remove(key)`
  - `storage.clear()`
- `host`（選用）：主頁提供的瀏覽器能力橋接 API（同時支援本機直接執行與 MV3 `sandbox.html` RPC 橋接，皆回傳 Promise）：
  - **剪貼簿**：`host.readClipboard()`、`host.writeClipboard(text)`
  - **系統通知**：`host.notify(title, message)`
  - **歷史紀錄**：`host.getHistory(query, maxResults)`、`host.clearLocalHistory()`、`host.onHistoryChange(callback)`
  - **書籤與常用網站**：`host.getBookmarks(query, maxResults)`、`host.getTopSites()`
  - **分頁與還原**：`host.getTabs()`、`host.activateTab(tabId)`、`host.getRecentlyClosed(maxResults)`、`host.restoreSession(sessionId)`
  - **使用者按需確認的選用 API**：`host.getDownloads(maxResults)`、`host.fetchJson(httpsUrl)`、`host.fetchText(httpsUrl)`（未授權時會觸發右下角確認提示並回傳 `PERMISSION_REQUIRED` 錯誤）

---

## 操作指南

1. **自由座標排版模式**：點擊右上角「編輯排版」（或按 `E`）即可將方塊拖曳至任意空格（不推移其他方塊）、拖拉右下角縮放尺寸，或點擊選取任一方塊後於上方大尺寸工具列直接調整座標、編輯或刪除。
2. **新增內建與自訂微元件**：點擊「新增元件」開啟右側抽屜：
   - **內建元件**：包含搜尋列、網址捷徑，以及 6 套官方開源微元件（皆可直接點「改原始碼」自訂）。
   - **自訂微元件庫**：常駐「建立空白自訂微元件」入口，下方清單隨匯入／收錄或移除即時更新。
   - **AI 製作 Prompt**：輸入需求與格數，複製規格 Prompt 請 AI 生成純 JSON 後直接貼上匯入。
3. **外觀色系與背景圖**：點擊「外觀與背景」開啟右側抽屜，切換 5 套內建色系或填入／上傳自訂背景圖片，並調整遮罩與底面不透明度。
4. **整站備份與還原**：點擊「網格與備份」可調整正方格尺寸與欄列設定，或一鍵匯出 `startpage-backup-YYYYMMDD.json` 完整備份並在另一台電腦還原。

---

## 線上展示與連結分享（GitHub Pages 選用）

日常作為瀏覽器新分頁仍以**方式一（本機擴充套件）**為主；若你同時啟用 GitHub Pages 作為線上互動展示站與微元件樣板分享入口，獨立模組 `js/web-share.js` 會自動偵測 `https://*.github.io`（及本機預覽用的 `localhost:3000` / `127.0.0.1:3000`）並啟用以下能力；在 Chrome/Edge 擴充套件（`chrome-extension:`）、`file://` 與其他非白名單網域／埠號環境皆完全休眠，不影響原程式碼邏輯：

- **純前端精簡 Hash 分享（類 Vue SFC Playground，零第三方服務）**：在展示頁開啟任一自訂微元件的「分享」抽屜時，會多出「複製分享連結」按鈕，透過精簡欄位編碼、瀏覽器原生 `deflate-raw` 壓縮與 Base64URL 產生 `#wc-widget=v2z.<payload>` 網址（相容舊版 `v1z` / `v1b`；純前端運算、不經任何第三方服務，且 `#hash` 不會送到伺服器）。
- **原網格單一元件隔離預覽與多層防 XSS（不影響原展示桌面）**：
  - **原網格版面呈現（無安裝按鈕）**：開啟分享連結時保留原本的頂部列、色系桌布與正方形單位網格，僅暫時隱藏其他桌面元件、於網格中央單獨呈現該分享微元件（不寫入 `localStorage`）；頂部工具列提供「檢視原始碼」、「複製 JSON」、「下載 `.widget.json`」與「回到原桌面」。
  - **隔離沙盒（支援 HTTPS 媒體與公開 API）**：預覽與線上展示桌面皆強制運行於無 `allow-same-origin` 的 `<iframe sandbox="allow-scripts">` 並啟用 `no-referrer`；允許 `https:` 圖片、字體與公開 API 呼叫（支援相簿圖床、天氣、匯率等微元件即時展示），同時嚴格封鎖 `localStorage`/Cookie 讀取、外部 `<script>`、內嵌 `<iframe>`、表單提交與整頁跳轉。
  - **外部網址自動擷取與靜態風險掃描**：自動從微元件 HTML / CSS / JS 中擷取所有外部網域與完整網址，於上方分享列與「檢視原始碼」抽屜中逐一列出告知，並同步標示外連 API、密碼表單、敏感存取與混淆語法提醒。
  - **第三方分享內容免責聲明**：透過 `#wc-widget=...` 載入之微元件皆為分享者提供的第三方程式碼，非 WidgetCraft 官方內容；預覽雖運行於隔離沙盒，請勿於未知微元件中輸入帳號密碼或個人敏感資料，匯入本機擴充套件前請先檢視完整原始碼。

---

## GitHub Topics 建議

`startpage` `new-tab` `chrome-extension` `browser-extension` `bento-grid` `shadow-dom` `userscripts` `vanilla-js` `custom-widgets`
