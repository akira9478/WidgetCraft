# WidgetCraft

> 一個專為桌面瀏覽器設計的模組化起始頁，結合單位網格排版與沙盒化微元件引擎，讓你自由編寫並分享自訂腳本。
>
> A desktop-focused modular browser startpage combining a unit-grid layout with a sandboxed micro-widget engine to craft, customize, and share your own scripts.

**WidgetCraft** 是一個極簡、零依賴的純靜態桌面瀏覽器起始頁（Startpage）。為了解決傳統新分頁「常駐書籤受限、排版不固定、擴充性差」的痛點，WidgetCraft 將瀏覽器新分頁打造成一個可自由組裝的個人數位工作台，可直接部署於 GitHub Pages 或本機瀏覽器開啟。

---

## 核心特色

- **桌面單位網格排版（Desktop Unit Grid）**：專為大螢幕設計的 16 欄高密度固定網格系統（單格 `64px × 64px`、間距 `12px`、視窗置中），支援 `w × h` 單位尺寸調整、HTML5 原生拖曳排序與 `grid-auto-flow: dense` 自動補位，所有常駐元件位置固定不飄移。
- **沙盒化微元件引擎（Scoped Micro-Widgets）**：採用原生 Shadow DOM（`attachShadow({ mode: 'open' })`）封裝技術搭配獨立 `storage` 沙盒。你可以在指定格子內自由編寫獨立的 HTML、CSS 與 JavaScript（如工程計算機、匯率換算、倒數計時器），樣式與 DOM 邏輯完全隔離，絕不污染主畫面。
- **一鍵分享與組裝（Shareable Widgets）**：每個自訂微元件皆可獨立匯出為標準 JSON 格式（支援複製到剪貼簿或下載 `.widget.json`），其他人只要貼上或匯入代碼即可立刻在自己的桌面上安裝相同元件。
- **全方位日常整合（Built-in Widgets）**：內建「時鐘」、「輪播相簿造景」、「Google / AI 雙模搜尋列」與「固定書籤捷徑」四種常用方塊，開箱即用。
- **純本地與零成本架構（Backup & Restore）**：無後端伺服器、零外部框架、零廣告追蹤；所有版面與微元件狀態皆儲存在瀏覽器 `localStorage`，並支援一鍵匯出 `startpage-backup-YYYYMMDD.json` 完整備份與驗證還原。

---

## 系統架構總覽

全專案維持純靜態架構（Pure HTML + CSS + Vanilla JS），無須建置工具即可運行：

| 核心模組 | 檔案路徑 | 實作技術 | 功能職責 |
| --- | --- | --- | --- |
| **Desktop Grid Engine** | `js/grid.js` | CSS Grid (`16 cols`, `64px`) + HTML5 Drag & Drop | 管理固定欄數與 `w × h` 單位尺寸、編輯模式切換、拖拉排序與尺寸微調。 |
| **Built-in Widgets** | `js/widgets.js` | 原生 JS 渲染器 | 提供「時鐘」、「相簿輪播」、「Google / AI 雙模搜尋列」、「固定網址捷徑」四種內建方塊。 |
| **Widget Sandbox Engine** | `js/sandbox.js` | `attachShadow({ mode: 'open' })` + `new Function('root', 'storage', js)` | 渲染使用者自訂 HTML/CSS/JS 微元件，提供隔離的 DOM、樣式與獨立儲存空間。 |
| **Share & Profile Manager** | `js/storage.js`, `js/app.js` | `localStorage` + `Blob` + `FileReader` + Clipboard API | 管理「單一微元件 JSON 分享／匯入」與「整站設定組合備份／驗證還原」。 |
| **Defaults & Presets** | `js/defaults.js` | 預設資料與範例微元件 | 內建初始桌面配置、相簿範例與「極簡工程計算機」等可編輯自訂微元件。 |

---

## 可分享微元件格式（Shareable Widget JSON）

每個自訂腳本微元件皆為獨立 JSON 結構，可透過元件上的「分享此元件」按鈕複製或下載為 `<name>.widget.json`，並透過「新增微元件 → 匯入 JSON」快速安裝：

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
- `storage`：該微元件實例專屬的持久化儲存 API（自動命名空間隔離）：
  - `storage.get(key, defaultValue)`
  - `storage.set(key, value)`
  - `storage.remove(key)`
  - `storage.clear()`

---

## 快速開始與部署

### 本機使用
直接用桌面瀏覽器開啟專案根目錄的 `index.html`，或啟動任意靜態伺服器：

```bash
python3 -m http.server 8080
```

接著在瀏覽器前往 `http://localhost:8080`。

### 部署到 GitHub Pages
1. 將專案推送到 GitHub Repository。
2. 前往 **Settings → Pages**。
3. 在 **Source** 選擇 **Deploy from a branch**，分支選擇 `main`、目錄選擇 `/ (root)` 並儲存。
4. 部署完成後，即可將該網址設為瀏覽器的首頁或新分頁起始頁。

---

## 操作指南

1. **排版編輯模式**：點擊右上角「編輯排版」（或按 `E`）即可拖曳方塊調整順序、調整 `w × h` 網格尺寸、編輯設定、分享元件或刪除方塊。
2. **新增方塊與微元件**：點擊「新增元件」可加入內建方塊（時鐘、相簿、搜尋列、捷徑）、自訂腳本微元件（從範本或空白開始），或貼上／上傳 `.widget.json` 一鍵安裝。
3. **單一元件分享**：編輯模式下點擊自訂微元件的分享圖示，即可複製標準 JSON 到剪貼簿或下載成 `.widget.json`。
4. **整站備份與還原**：點擊右上角「備份 / 還原」可匯出 `startpage-backup-YYYYMMDD.json` 完整設定檔（包含排版、書籤、相簿、自訂微元件程式碼與資料），或匯入既有備份還原桌面。

---

## GitHub Topics 建議

`startpage` `new-tab` `bento-grid` `shadow-dom` `userscripts` `vanilla-js` `github-pages` `custom-widgets`
