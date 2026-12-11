# WidgetCraft

> 一個專為桌面瀏覽器**新分頁（New Tab）**設計的模組化起始頁，結合單位網格排版與沙盒化微元件引擎，免架設伺服器、直接載入本機擴充套件即可使用。
>
> A desktop-focused modular browser **New Tab** startpage combining a unit-grid layout with a sandboxed micro-widget engine — zero backend, zero hosting, load directly as a local browser extension.

**WidgetCraft** 是一個極簡、零依賴、純本機運行的桌面瀏覽器新分頁起始頁（New Tab Startpage）。為了解決傳統瀏覽器新分頁「常駐書籤受限、排版不固定、擴充性差」的痛點，WidgetCraft 讓你在每次開啟新分頁時，都能直接進入自己組裝的個人數位工作台。

---

## 核心特色

- **開箱即用的本機新分頁套件**：內建 Manifest V3 `manifest.json`（零額外權限要求），直接從瀏覽器「載入未封裝項目」即可覆寫預設新分頁，完全不需要任何伺服器或託管服務。
- **桌面單位網格排版（Desktop Unit Grid）**：專為大螢幕設計的 16 欄高密度固定網格系統（單格 `64px × 64px`、間距 `12px`、視窗置中，可切換 20 欄），支援 `w × h` 單位尺寸調整、HTML5 原生拖曳排序與 `grid-auto-flow: dense` 自動補位，所有常駐元件位置固定不飄移。
- **沙盒化微元件引擎（Scoped Micro-Widgets）**：採用原生 Shadow DOM（`attachShadow({ mode: 'open' })`）封裝技術，並在瀏覽器擴充套件環境自動切換為 MV3 `sandbox.html` 沙盒橋接執行，搭配獨立 `storage` 儲存空間。你可以在指定格子內自由編寫獨立的 HTML、CSS 與 JavaScript（如工程計算機、便條紙、番茄鐘），樣式與 DOM 邏輯完全隔離，絕不污染主畫面。
- **一鍵分享與組裝（Shareable Widgets）**：每個自訂微元件皆可獨立匯出為標準 JSON 格式（支援複製到剪貼簿或下載 `.widget.json`），其他人只要貼上或匯入代碼即可立刻在自己的新分頁上安裝相同元件。
- **全方位日常整合（Built-in Widgets）**：內建「時鐘」、「輪播相簿造景」、「Google / AI 雙模搜尋列」與「固定書籤捷徑」四種常用方塊。
- **純本地與零成本架構（Backup & Restore）**：無後端伺服器、零外部框架、零廣告追蹤；所有版面與微元件狀態皆儲存在瀏覽器本機 `localStorage`，並支援一鍵匯出 `startpage-backup-YYYYMMDD.json` 完整備份與驗證還原。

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

> **隱私與安全說明**：`manifest.json` 未申請任何額外權限（無讀取瀏覽紀錄、無讀取分頁、無外部背景連線），所有資料 100% 保存在你本機瀏覽器的 `localStorage` 中。

### 方式二：直接雙擊本機檔案開啟

如果只是想快速試用，或偏好直接以檔案開啟，下載專案後**直接雙擊根目錄的 `index.html`** 即可在瀏覽器運行（無須建置工具、無須啟動本機伺服器）。

---

## 系統架構總覽

全專案維持純靜態架構（Pure HTML + CSS + Vanilla JS），無須任何建置步驟：

| 核心模組 | 檔案路徑 | 實作技術 | 功能職責 |
| --- | --- | --- | --- |
| **Extension Manifest** | `manifest.json`, `icons/` | Manifest V3 (`chrome_url_overrides.newtab` + `sandbox`) | 零權限覆寫瀏覽器新分頁，並宣告 MV3 沙盒頁面以合規執行使用者自訂腳本。 |
| **Desktop Grid Engine** | `js/grid.js` | CSS Grid (`16/20 cols`, `64px`) + HTML5 Drag & Drop | 管理固定欄數與 `w × h` 單位尺寸、編輯模式切換、拖拉排序與尺寸微調。 |
| **Built-in Widgets** | `js/widgets.js` | 原生 JS 渲染器 | 提供「時鐘」、「相簿輪播」、「Google / AI 雙模搜尋列」、「固定網址捷徑」四種內建方塊。 |
| **Widget Sandbox Engine** | `js/sandbox.js`, `sandbox.html`, `js/sandbox-frame.js` | Shadow DOM + MV3 Sandboxed Iframe + `postMessage` | 渲染使用者自訂 HTML/CSS/JS 微元件，於本機與 MV3 擴充套件環境皆可安全隔離樣式、DOM 與獨立儲存空間。 |
| **Share & Profile Manager** | `js/storage.js`, `js/app.js` | `localStorage` + `Blob` + `FileReader` + Clipboard API | 管理「單一微元件 JSON 分享／匯入」與「整站設定組合備份／驗證還原」。 |
| **Defaults & Presets** | `js/defaults.js` | 預設資料與範例微元件 | 內建初始 16 × 5 桌面配置、內嵌 SVG 相簿範例與「極簡工程計算機」等可編輯自訂微元件。 |

---

## 可分享微元件格式（Shareable Widget JSON）

每個自訂腳本微元件皆為獨立 JSON 結構，可透過元件右上角的「分享此元件」按鈕複製或下載為 `<name>.widget.json`，並透過「新增元件 → 貼上 / 匯入微元件 JSON」快速安裝：

```json
{
  "widgetType": "custom-script",
  "meta": {
    "name": "極簡工程計算機",
    "author": "WidgetCraft",
    "version": "1.0",
    "defaultSize": { "w": 3, "h": 4 }
  },
  "html": "<div class='calc'><input id='res' readonly><div class='keys'>...</div></div>",
  "css": ".calc { display: flex; flex-direction: column; height: 100%; }",
  "js": "const res = root.getElementById('res'); /* 透過 root 操作 Shadow DOM，透過 storage 存取元件資料 */"
}
```

### 沙盒注入物件說明

微元件腳本執行時會自動傳入兩個參數：

- `root`：該微元件專屬的 `ShadowRoot`，請使用 `root.getElementById(...)` / `root.querySelector(...)` 操作元件內部 DOM。
- `storage`：該微元件實例專屬的持久化儲存 API（自動命名空間隔離，並於 MV3 沙盒模式自動同步回主頁 `localStorage`）：
  - `storage.get(key, defaultValue)`
  - `storage.set(key, value)`
  - `storage.remove(key)`
  - `storage.clear()`

---

## 操作指南

1. **排版編輯模式**：點擊右上角「編輯排版」（或按 `E`）即可拖曳方塊調整順序、調整 `w × h` 網格尺寸、編輯設定、分享元件或刪除方塊。
2. **新增方塊與微元件**：點擊「新增元件」可加入內建方塊（時鐘、相簿、搜尋列、捷徑）、自訂腳本微元件（從範本或空白開始），或貼上／上傳 `.widget.json` 一鍵安裝。
3. **單一元件分享**：滑鼠移至自訂微元件右上角（或在編輯模式下）點擊分享圖示 `⤴`，即可複製標準 JSON 到剪貼簿或下載成 `.widget.json`。
4. **整站備份與還原**：點擊右上角「備份 / 設定」可調整網格欄數與格距，或一鍵匯出 `startpage-backup-YYYYMMDD.json` 完整備份（包含排版、書籤、相簿、自訂微元件程式碼與資料）並在另一台電腦還原。

---

## GitHub Topics 建議

`startpage` `new-tab` `chrome-extension` `browser-extension` `bento-grid` `shadow-dom` `userscripts` `vanilla-js` `custom-widgets`
