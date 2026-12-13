/* ==========================================================================
   WidgetCraft — Default Freeform Layout, Open-Source Micro-Widgets & AI Prompt
   Built-in widgets: ONLY search & shortcut.
   Everything else (history, clock, album, calculator, notes, pomodoro) is
   an open-source Shadow DOM custom-script micro-widget.
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  function svgDataUri(svg) {
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg.trim());
  }

  // Built-in Rim flat orthographic telemetry plates (zero external network dependency)
  const DEFAULT_ALBUM_SLIDES = [
    {
      title: "極地測繪格網 69.40°N 134.19°W",
      url: svgDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 540">
          <rect width="800" height="540" fill="#121417"/>
          <g stroke="#2c333c" stroke-width="1">
            <line x1="100" y1="0" x2="100" y2="540"/>
            <line x1="200" y1="0" x2="200" y2="540"/>
            <line x1="300" y1="0" x2="300" y2="540"/>
            <line x1="400" y1="0" x2="400" y2="540"/>
            <line x1="500" y1="0" x2="500" y2="540"/>
            <line x1="600" y1="0" x2="600" y2="540"/>
            <line x1="700" y1="0" x2="700" y2="540"/>
            <line x1="0" y1="135" x2="800" y2="135"/>
            <line x1="0" y1="270" x2="800" y2="270"/>
            <line x1="0" y1="405" x2="800" y2="405"/>
          </g>
          <rect x="200" y="135" width="300" height="270" fill="#18222e" stroke="#6aa6d8" stroke-width="1.5"/>
          <line x1="350" y1="105" x2="350" y2="435" stroke="#e58644" stroke-width="1"/>
          <line x1="170" y1="270" x2="530" y2="270" stroke="#e58644" stroke-width="1"/>
          <rect x="344" y="264" width="12" height="12" fill="#e58644"/>
          <text x="56" y="74" fill="#e8e6e1" font-family="ui-monospace, monospace" font-size="22">SECTOR N-04</text>
          <text x="56" y="104" fill="#9499a1" font-family="ui-monospace, monospace" font-size="14">69.4012 N  134.1937 W  ORTHO 1:50000</text>
        </svg>
      `)
    },
    {
      title: "赤道基準板 25.03°N 121.56°E",
      url: svgDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 540">
          <rect width="800" height="540" fill="#161412"/>
          <g stroke="#342f2a" stroke-width="1">
            <line x1="160" y1="0" x2="160" y2="540"/>
            <line x1="320" y1="0" x2="320" y2="540"/>
            <line x1="480" y1="0" x2="480" y2="540"/>
            <line x1="640" y1="0" x2="640" y2="540"/>
            <line x1="0" y1="135" x2="800" y2="135"/>
            <line x1="0" y1="270" x2="800" y2="270"/>
            <line x1="0" y1="405" x2="800" y2="405"/>
          </g>
          <rect x="160" y="135" width="480" height="135" fill="#231c17" stroke="#e58644" stroke-width="1.5"/>
          <rect x="320" y="270" width="320" height="135" fill="#1c1916" stroke="#625a52" stroke-width="1"/>
          <rect x="160" y="270" width="160" height="135" fill="#212832" stroke="#6aa6d8" stroke-width="1.5"/>
          <text x="56" y="74" fill="#eceae4" font-family="ui-monospace, monospace" font-size="22">PLATE E-12</text>
          <text x="56" y="104" fill="#a29a90" font-family="ui-monospace, monospace" font-size="14">25.0330 N  121.5654 E  DATUM WGS84</text>
        </svg>
      `)
    },
    {
      title: "子午儀校準圖 46.20°N 006.14°E",
      url: svgDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 540">
          <rect width="800" height="540" fill="#111715"/>
          <g stroke="#24352f" stroke-width="1">
            <line x1="80" y1="0" x2="80" y2="540"/>
            <line x1="240" y1="0" x2="240" y2="540"/>
            <line x1="400" y1="0" x2="400" y2="540"/>
            <line x1="560" y1="0" x2="560" y2="540"/>
            <line x1="720" y1="0" x2="720" y2="540"/>
            <line x1="0" y1="135" x2="800" y2="135"/>
            <line x1="0" y1="270" x2="800" y2="270"/>
            <line x1="0" y1="405" x2="800" y2="405"/>
          </g>
          <rect x="80" y="135" width="640" height="270" fill="none" stroke="#5b9c80" stroke-width="1.5"/>
          <rect x="240" y="135" width="320" height="135" fill="#182621"/>
          <line x1="400" y1="95" x2="400" y2="445" stroke="#7fd1ae" stroke-width="1.5"/>
          <rect x="394" y="264" width="12" height="12" fill="#e58644"/>
          <text x="56" y="74" fill="#e8ece9" font-family="ui-monospace, monospace" font-size="22">MERIDIAN M-06</text>
          <text x="56" y="104" fill="#8ca398" font-family="ui-monospace, monospace" font-size="14">46.2044 N  006.1432 E  UTC SYNC</text>
        </svg>
      `)
    }
  ];

  // Permanent pinned entry (cannot be removed from Custom Micro-Widget Library)
  const BLANK_CUSTOM_TEMPLATE = {
    id: "tpl-blank-pinned",
    pinned: true,
    code: "NEW",
    summary: "常駐入口：從空白範本建立全新的 Shadow DOM 微元件，自由編寫 HTML / CSS / JS。",
    package: {
      widgetType: "custom-script",
      meta: {
        name: "我的自訂微元件",
        author: "YourName",
        version: "1.0",
        defaultSize: { w: 3, h: 3 }
      },
      html: `<div class="box">
  <h3>自訂微元件</h3>
  <p>點擊次數：<strong id="num">0</strong></p>
  <button type="button" id="btn">+1 計數</button>
</div>`,
      css: `:host { display: block; width: 100%; height: 100%; font-family: "Switzer", ui-sans-serif, system-ui, sans-serif; }
.box {
  height: 100%; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 10px;
  color: var(--color-ink, #ecebe8); padding: 12px;
}
h3 { margin: 0; font-size: 14px; font-weight: 500; }
p { margin: 0; font-size: 13px; font-family: "Geist Mono", ui-monospace, monospace; }
button {
  min-height: 32px; border: 1px solid var(--color-accent, #eb8a44); padding: 0 14px;
  background: var(--color-accent, #eb8a44); color: var(--color-accent-ink, #17120e);
  font-weight: 500; cursor: pointer;
}`,
      js: `const numEl = root.getElementById('num');
const btn = root.getElementById('btn');
let n = storage.get('count', 0);
numEl.textContent = n;
btn.addEventListener('click', () => {
  n += 1;
  numEl.textContent = n;
  storage.set('count', n);
});`
    }
  };

  // Open-Source Custom Micro-Widget Library (History, Clock, Album, Calculator, Notes, Pomodoro)
  const DEFAULT_LIBRARY_ITEMS = [
    {
      id: "lib-bookmarks",
      code: "BM",
      summary: "開放原始碼書籤查詢列表：透過 host.getBookmarks 即時搜尋與開啟 Chrome 瀏覽器書籤，替代大量固定捷徑。",
      package: {
        widgetType: "custom-script",
        meta: {
          name: "書籤查詢列表",
          author: "WidgetCraft",
          version: "1.1",
          defaultSize: { w: 4, h: 4 }
        },
        html: `<div class="bm">
  <div class="bar">
    <input id="q" type="text" placeholder="查詢書籤標題或網址…" aria-label="查詢瀏覽器書籤" />
    <span class="cnt" id="cnt">0</span>
    <button type="button" id="reload" title="重新整理書籤">重整</button>
  </div>
  <div class="list" id="list" role="list"></div>
</div>`,
        css: `:host { display: block; width: 100%; height: 100%; font-family: var(--font-body, "Switzer", ui-sans-serif, system-ui, sans-serif); }
* { box-sizing: border-box; }
.bm { height: 100%; display: flex; flex-direction: column; color: var(--color-ink, #ecebe8); }
.bar {
  display: flex; align-items: center; gap: 6px;
  padding: 6px 8px; border-bottom: 1px solid var(--color-rule-2, #262523);
  background: var(--color-paper-3, #111110); flex-shrink: 0;
}
input {
  flex: 1 1 auto; min-width: 0; min-height: 28px; padding: 0 8px;
  border: 1px solid var(--color-rule, #3a3936);
  background: var(--color-paper, #141312); color: var(--color-ink, #ecebe8);
  font-size: 12px; outline: none;
}
input:focus { border-color: var(--color-focus, #eb8a44); }
.cnt {
  font-family: var(--font-outlier, ui-monospace, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11px; color: var(--color-muted, #9b9994);
  white-space: nowrap; flex-shrink: 0;
}
button {
  min-height: 28px; padding: 0 8px;
  border: 1px solid var(--color-rule, #3a3936);
  background: var(--color-paper-2, #1c1b19); color: var(--color-ink-2, #d4d2cc);
  font-size: 11px; cursor: pointer; white-space: nowrap; flex-shrink: 0;
}
button:hover { border-color: var(--color-accent, #eb8a44); color: var(--color-ink, #ecebe8); }
.list { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; }
a.row {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 8px; border-bottom: 1px solid var(--color-rule-2, #262523);
  text-decoration: none; color: var(--color-ink-2, #d4d2cc); font-size: 12px;
}
a.row:hover { background: var(--color-paper-3, #111110); color: var(--color-ink, #ecebe8); }
.ico {
  width: 18px; height: 18px; flex-shrink: 0;
  display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid var(--color-rule-2, #262523);
  background: var(--color-paper, #141312);
  font-family: var(--font-outlier, ui-monospace, monospace);
  font-size: 9px; color: var(--color-accent-2, #84b6f4);
}
.ico img { width: 14px; height: 14px; display: block; }
.meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--color-ink, #ecebe8); font-size: 12px; }
.u {
  font-family: var(--font-outlier, ui-monospace, monospace);
  font-size: 10px; color: var(--color-muted, #9b9994);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.empty { padding: 14px 10px; font-size: 12px; color: var(--color-muted, #9b9994); line-height: 1.55; }`,
        js: `const qEl = root.getElementById('q');
const cntEl = root.getElementById('cnt');
const reloadBtn = root.getElementById('reload');
const listEl = root.getElementById('list');
const maxItems = storage.get('maxItems', 60);
let debounceTimer = null;

function safeDomain(u) {
  try { return new URL(u).hostname.replace(/^www\\./, ''); } catch { return ''; }
}

function render(items) {
  const arr = Array.isArray(items) ? items : [];
  const q = qEl.value.trim();
  cntEl.textContent = arr.length + ' 筆';
  listEl.innerHTML = '';

  if (arr.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = q
      ? '找不到符合「' + q + '」的書籤。'
      : '尚未讀取到瀏覽器書籤。載入為 Chrome / Edge 擴充套件後會自動同步你的書籤，亦可直接輸入關鍵字查詢。';
    listEl.appendChild(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  arr.forEach((it) => {
    const url = it.url || '';
    const domain = safeDomain(url);
    const title = (it.title && it.title.trim()) || domain || url;

    const a = document.createElement('a');
    a.className = 'row';
    a.setAttribute('role', 'listitem');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.title = title + '\\n' + url;
    a.addEventListener('click', (e) => {
      const isInternal = /^(chrome|edge):\\/\\//i.test(url);
      const modifierNewTab = e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0;
      const prefersNewTab = host && typeof host.prefersNewTab === 'function' ? host.prefersNewTab() : true;
      if (host && typeof host.openUrl === 'function' && (isInternal || (!modifierNewTab && !prefersNewTab))) {
        e.preventDefault();
        host.openUrl(url, { newTab: modifierNewTab ? true : prefersNewTab, title });
      }
    });

    const ico = document.createElement('span');
    ico.className = 'ico';
    const fallback = (domain || title).replace(/[^a-zA-Z0-9\\u4e00-\\u9fff]/g, '').slice(0, 2).toUpperCase() || 'BM';
    if (domain) {
      const img = document.createElement('img');
      img.src = 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(domain) + '&sz=32';
      img.alt = '';
      img.addEventListener('error', () => { ico.textContent = fallback; });
      ico.appendChild(img);
    } else {
      ico.textContent = fallback;
    }

    const meta = document.createElement('div');
    meta.className = 'meta';

    const t = document.createElement('span');
    t.className = 't';
    t.textContent = title;

    const u = document.createElement('span');
    u.className = 'u';
    u.textContent = domain || url;

    meta.append(t, u);
    a.append(ico, meta);
    frag.appendChild(a);
  });
  listEl.appendChild(frag);
}

function refresh() {
  if (!host || typeof host.getBookmarks !== 'function') {
    render([]);
    return;
  }
  host.getBookmarks(qEl.value.trim(), maxItems).then(render).catch(() => render([]));
}

qEl.addEventListener('input', () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(refresh, 120);
});
reloadBtn.addEventListener('click', refresh);
refresh();`
      }
    },
    {
      id: "lib-history",
      code: "HS",
      summary: "開放原始碼歷史紀錄列表：透過 host.getHistory 同步瀏覽器紀錄或本頁點擊紀錄，支援關鍵字篩選。",
      package: {
        widgetType: "custom-script",
        meta: {
          name: "歷史紀錄列表",
          author: "WidgetCraft",
          version: "2.2",
          defaultSize: { w: 6, h: 3 }
        },
        html: `<div class="hist">
  <div class="bar">
    <span class="src" id="src">載入中</span>
    <div class="tools">
      <input id="q" type="text" placeholder="篩選標題或網址" aria-label="篩選歷史紀錄" />
      <button type="button" id="act">重新整理</button>
    </div>
  </div>
  <div class="list" id="list" role="list"></div>
</div>`,
        css: `:host { display: block; width: 100%; height: 100%; font-family: "Switzer", ui-sans-serif, system-ui, sans-serif; }
* { box-sizing: border-box; }
.hist { height: 100%; display: flex; flex-direction: column; color: var(--color-ink, #ecebe8); }
.bar {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 6px 10px; border-bottom: 1px solid var(--color-rule-2, #262523);
  background: var(--color-paper-3, #111110); flex-shrink: 0;
}
.src { font-size: 11px; color: var(--color-accent-2, #84b6f4); white-space: nowrap; }
.tools { display: flex; align-items: center; gap: 6px; min-width: 0; }
input {
  width: 150px; min-height: 28px; padding: 0 8px;
  border: 1px solid var(--color-rule, #3a3936);
  background: var(--color-paper, #141312); color: var(--color-ink, #ecebe8);
  font-size: 12px; outline: none;
}
input:focus { border-color: var(--color-focus, #eb8a44); }
button {
  min-height: 28px; padding: 0 8px;
  border: 1px solid var(--color-rule, #3a3936);
  background: var(--color-paper-2, #1c1b19); color: var(--color-ink-2, #d4d2cc);
  font-size: 12px; cursor: pointer; white-space: nowrap;
}
button:hover { border-color: var(--color-accent, #eb8a44); color: var(--color-ink, #ecebe8); }
.list { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; }
a.row {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 7px 10px; border-bottom: 1px solid var(--color-rule-2, #262523);
  text-decoration: none; color: var(--color-ink-2, #d4d2cc); font-size: 12px;
}
a.row:hover { background: var(--color-paper-3, #111110); color: var(--color-ink, #ecebe8); }
.t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.m { font-family: "Geist Mono", ui-monospace, monospace; font-variant-numeric: tabular-nums; font-size: 11px; color: var(--color-muted, #9b9994); flex-shrink: 0; }
.empty { padding: 14px 10px; font-size: 12px; color: var(--color-muted, #9b9994); line-height: 1.55; }`,
        js: `const srcEl = root.getElementById('src');
const qEl = root.getElementById('q');
const actBtn = root.getElementById('act');
const listEl = root.getElementById('list');
const maxItems = storage.get('maxItems', 30);
let currentSource = 'local';

function fmtTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return d.toDateString() === now.toDateString() ? hh + ':' + mm : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hh + ':' + mm;
}

function safeDomain(u) {
  try { return new URL(u).hostname; } catch { return ''; }
}

function render(data) {
  currentSource = (data && data.source) || 'local';
  const items = (data && data.items) || [];
  srcEl.textContent = currentSource === 'chrome' ? '瀏覽器同步' : '本頁操作紀錄';
  actBtn.textContent = currentSource === 'chrome' ? '重新整理' : '清除';
  listEl.innerHTML = '';

  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = currentSource === 'chrome'
      ? '沒有符合條件的瀏覽器歷史紀錄。'
      : '尚無紀錄。點擊桌面的捷徑或使用搜尋列後會自動記錄於此；載入為 Chrome / Edge 擴充套件後會直接同步瀏覽器歷史紀錄。';
    listEl.appendChild(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  items.forEach((it) => {
    const a = document.createElement('a');
    a.className = 'row';
    a.setAttribute('role', 'listitem');
    a.href = it.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.title = (it.title || it.url) + '\\n' + it.url;
    a.addEventListener('click', (e) => {
      const targetUrl = it.url || '';
      const isInternal = /^(chrome|edge):\\/\\//i.test(targetUrl);
      const modifierNewTab = e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0;
      const prefersNewTab = host && typeof host.prefersNewTab === 'function' ? host.prefersNewTab() : true;
      if (host && typeof host.openUrl === 'function' && (isInternal || (!modifierNewTab && !prefersNewTab))) {
        e.preventDefault();
        host.openUrl(targetUrl, { newTab: modifierNewTab ? true : prefersNewTab, recordHistory: false });
      }
    });

    const t = document.createElement('span');
    t.className = 't';
    t.textContent = (it.title && it.title.trim()) || safeDomain(it.url) || it.url;

    const m = document.createElement('span');
    m.className = 'm';
    m.textContent = fmtTime(it.lastVisitTime) || safeDomain(it.url);

    a.append(t, m);
    frag.appendChild(a);
  });
  listEl.appendChild(frag);
}

function refresh() {
  if (!host || typeof host.getHistory !== 'function') {
    render({ source: 'local', items: [] });
    return;
  }
  host.getHistory(qEl.value.trim(), maxItems).then(render).catch(() => render({ source: 'local', items: [] }));
}

qEl.addEventListener('input', refresh);
actBtn.addEventListener('click', () => {
  if (currentSource === 'chrome') {
    refresh();
  } else if (host && typeof host.clearLocalHistory === 'function') {
    host.clearLocalHistory().then(refresh);
  }
});

if (host && typeof host.onHistoryChange === 'function') {
  host.onHistoryChange(refresh);
}
refresh();`
      }
    },
    {
      id: "lib-clock",
      code: "CK",
      summary: "開放原始碼儀表板時鐘：即時顯示時分秒、UTC 時區與日期，支援一鍵切換 24/12 小時制。",
      package: {
        widgetType: "custom-script",
        meta: {
          name: "儀表板時鐘",
          author: "WidgetCraft",
          version: "2.1",
          defaultSize: { w: 3, h: 2 }
        },
        html: `<div class="clock">
  <div class="head">
    <span class="zone" id="zone">UTC</span>
    <button type="button" class="fmt-btn" id="fmt-btn">24H</button>
  </div>
  <div class="time" id="time">--:--<span class="sec">:--</span></div>
  <div class="date" id="date">----</div>
</div>`,
        css: `:host { display: block; width: 100%; height: 100%; background: transparent; color: var(--color-ink); font-family: var(--font-body, system-ui, sans-serif); }
* { box-sizing: border-box; }
.clock {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 8px 12px;
  gap: 4px;
  background: transparent;
  color: var(--color-ink);
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.zone {
  font-family: var(--font-outlier, ui-monospace, monospace);
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: var(--color-accent-2);
}
.fmt-btn {
  min-height: 24px;
  padding: 0 8px;
  border: 1px solid var(--color-rule);
  background: var(--color-paper-3);
  color: var(--color-ink-2);
  font-family: var(--font-outlier, ui-monospace, monospace);
  font-size: 11px;
  cursor: pointer;
}
.fmt-btn:hover { border-color: var(--color-accent); color: var(--color-ink); background: var(--color-paper-hover); }
.time {
  font-family: var(--font-outlier, ui-monospace, monospace);
  font-variant-numeric: tabular-nums;
  font-size: clamp(20px, 2vw, 30px);
  line-height: 1;
  letter-spacing: -0.03em;
}
.sec { font-size: 0.56em; color: var(--color-accent); margin-left: 2px; }
.ampm { font-size: 0.42em; color: var(--color-muted); margin-left: 4px; }
.date {
  font-size: 12px;
  color: var(--color-ink-2);
  border-top: 1px solid var(--color-rule-2);
  padding-top: 5px;
}`,
        js: `const timeEl = root.getElementById('time');
const dateEl = root.getElementById('date');
const zoneEl = root.getElementById('zone');
const fmtBtn = root.getElementById('fmt-btn');
const weekdays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

let use24h = storage.get('use24h', true);
fmtBtn.textContent = use24h ? '24H' : '12H';

function formatOffset(d) {
  const mins = -d.getTimezoneOffset();
  const sign = mins >= 0 ? '+' : '-';
  const abs = Math.abs(mins);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? 'UTC' + sign + h : 'UTC' + sign + h + ':' + String(m).padStart(2, '0');
}

function renderTime() {
  const now = new Date();
  let h = now.getHours();
  let ampm = '';
  if (!use24h) {
    ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
  }
  const hh = String(h).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  timeEl.innerHTML = hh + ':' + mm + '<span class="sec">:' + ss + '</span>' + (ampm ? '<span class="ampm">' + ampm + '</span>' : '');
  zoneEl.textContent = formatOffset(now);
  dateEl.textContent = now.getFullYear() + ' 年 ' + (now.getMonth() + 1) + ' 月 ' + now.getDate() + ' 日 ' + weekdays[now.getDay()];
}

fmtBtn.addEventListener('click', () => {
  use24h = !use24h;
  storage.set('use24h', use24h);
  fmtBtn.textContent = use24h ? '24H' : '12H';
  renderTime();
});

renderTime();
const timer = setInterval(() => {
  if (!root.host || !root.host.isConnected) {
    clearInterval(timer);
    return;
  }
  renderTime();
}, 1000);`
      }
    },
    {
      id: "lib-album",
      code: "AL",
      summary: "開放原始碼相簿輪播：內建圖片管理面板（網址／本機上傳／刪除與秒數設定），完全不依賴彈窗。",
      package: {
        widgetType: "custom-script",
        meta: {
          name: "相簿造景輪播",
          author: "WidgetCraft",
          version: "2.1",
          defaultSize: { w: 6, h: 4 }
        },
        html: `<div class="album" id="album">
  <img id="img" class="photo" alt="相簿圖片" />
  <div class="bar">
    <span class="cap" id="cap"></span>
    <div class="ctrls">
      <span class="cnt" id="cnt">1/1</span>
      <button type="button" id="mgr-btn">管理</button>
      <button type="button" id="pause-btn">暫停</button>
      <button type="button" id="prev-btn" aria-label="上一張">‹</button>
      <button type="button" id="next-btn" aria-label="下一張">›</button>
    </div>
  </div>
  <div class="mgr hidden" id="mgr">
    <div class="mgr-head">
      <span>管理相簿圖片</span>
      <button type="button" id="mgr-close">返回輪播</button>
    </div>
    <div class="mgr-add">
      <input id="in-url" type="url" placeholder="貼上圖片網址 (https://...)" />
      <input id="in-title" type="text" placeholder="圖片標題（可留空）" />
      <div class="mgr-add-row">
        <button type="button" id="btn-add-url" class="primary">加入網址</button>
        <label class="file-btn">上傳本機圖<input id="in-file" type="file" accept="image/*" hidden /></label>
        <button type="button" id="btn-reset-slides">恢復預設圖</button>
      </div>
    </div>
    <div class="mgr-list" id="mgr-list"></div>
  </div>
</div>`,
        css: `:host { display: block; width: 100%; height: 100%; font-family: "Switzer", ui-sans-serif, system-ui, sans-serif; }
* { box-sizing: border-box; }
.hidden { display: none !important; }
.album { position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--color-paper-3, #111110); color: var(--color-ink, #ecebe8); }
.photo { width: 100%; height: 100%; object-fit: cover; display: block; }
.bar {
  position: absolute; left: 0; right: 0; bottom: 0;
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 6px 10px;
  background: color-mix(in oklab, var(--color-paper, #141312) 86%, transparent);
  border-top: 1px solid var(--color-rule, #3a3936);
}
.cap { font-size: 12px; color: var(--color-ink, #ecebe8); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.ctrls { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
.cnt { font-family: "Geist Mono", ui-monospace, monospace; font-size: 11px; color: var(--color-muted, #9b9994); margin-right: 4px; }
button, .file-btn {
  min-width: 28px; min-height: 28px; padding: 0 8px;
  border: 1px solid var(--color-rule, #3a3936);
  background: var(--color-paper-2, #1c1b19); color: var(--color-ink, #ecebe8);
  font-size: 12px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
}
button:hover, .file-btn:hover { border-color: var(--color-accent, #eb8a44); }
button.primary { background: var(--color-accent, #eb8a44); border-color: var(--color-accent, #eb8a44); color: var(--color-accent-ink, #17120e); }
.mgr {
  position: absolute; inset: 0; z-index: 5;
  background: var(--color-paper, #141312);
  display: flex; flex-direction: column; padding: 10px; gap: 8px;
}
.mgr-head { display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 500; }
.mgr-add { display: flex; flex-direction: column; gap: 6px; padding-bottom: 8px; border-bottom: 1px solid var(--color-rule-2, #262523); }
.mgr-add input {
  width: 100%; min-height: 30px; padding: 0 8px;
  border: 1px solid var(--color-rule, #3a3936);
  background: var(--color-paper-3, #111110); color: var(--color-ink, #ecebe8); font-size: 12px;
}
.mgr-add-row { display: flex; gap: 6px; flex-wrap: wrap; }
.mgr-list { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
.mgr-item {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 5px 8px; border: 1px solid var(--color-rule-2, #262523); background: var(--color-paper-2, #1c1b19); font-size: 12px;
}
.mgr-item span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }`,
        js: `const defaultSlides = ${JSON.stringify(DEFAULT_ALBUM_SLIDES)};
let slides = storage.get('slides', null);
if (!Array.isArray(slides) || slides.length === 0) slides = defaultSlides.slice();

const albumEl = root.getElementById('album');
const imgEl = root.getElementById('img');
const capEl = root.getElementById('cap');
const cntEl = root.getElementById('cnt');
const pauseBtn = root.getElementById('pause-btn');
const prevBtn = root.getElementById('prev-btn');
const nextBtn = root.getElementById('next-btn');
const mgrBtn = root.getElementById('mgr-btn');
const mgrEl = root.getElementById('mgr');
const mgrClose = root.getElementById('mgr-close');
const mgrList = root.getElementById('mgr-list');
const inUrl = root.getElementById('in-url');
const inTitle = root.getElementById('in-title');
const inFile = root.getElementById('in-file');
const btnAddUrl = root.getElementById('btn-add-url');
const btnResetSlides = root.getElementById('btn-reset-slides');

let idx = 0;
let paused = false;
let hovered = false;
let managing = false;
let timer = null;

function show(n) {
  if (slides.length === 0) slides = defaultSlides.slice();
  idx = (n + slides.length) % slides.length;
  const s = slides[idx];
  imgEl.src = s.url;
  imgEl.alt = s.title || '相簿圖片';
  capEl.textContent = s.title || '';
  cntEl.textContent = (idx + 1) + '/' + slides.length;
}

function syncTimer() {
  if (timer) { clearInterval(timer); timer = null; }
  if (slides.length > 1 && !paused && !hovered && !managing) {
    timer = setInterval(() => {
      if (!root.host || !root.host.isConnected) { clearInterval(timer); return; }
      show(idx + 1);
    }, 8000);
  }
}

function renderManager() {
  mgrList.innerHTML = '';
  slides.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'mgr-item';
    const lbl = document.createElement('span');
    lbl.textContent = (i + 1) + '. ' + (s.title || '相簿圖片');
    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = '刪除';
    del.addEventListener('click', () => {
      slides.splice(i, 1);
      if (slides.length === 0) slides = defaultSlides.slice();
      storage.set('slides', slides);
      renderManager();
      show(Math.min(idx, slides.length - 1));
    });
    row.append(lbl, del);
    mgrList.appendChild(row);
  });
}

prevBtn.addEventListener('click', () => { show(idx - 1); syncTimer(); });
nextBtn.addEventListener('click', () => { show(idx + 1); syncTimer(); });
pauseBtn.addEventListener('click', () => {
  paused = !paused;
  pauseBtn.textContent = paused ? '播放' : '暫停';
  syncTimer();
});
mgrBtn.addEventListener('click', () => {
  managing = true;
  renderManager();
  mgrEl.classList.remove('hidden');
  syncTimer();
});
mgrClose.addEventListener('click', () => {
  managing = false;
  mgrEl.classList.add('hidden');
  syncTimer();
});
btnAddUrl.addEventListener('click', () => {
  const u = inUrl.value.trim();
  if (!u) return;
  slides.push({ title: inTitle.value.trim() || '自訂相簿圖片', url: u });
  storage.set('slides', slides);
  inUrl.value = '';
  inTitle.value = '';
  renderManager();
  show(slides.length - 1);
});
inFile.addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const im = new Image();
    im.onload = () => {
      const scale = Math.min(1, 960 / im.width, 720 / im.height);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.width * scale));
      c.height = Math.max(1, Math.round(im.height * scale));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      slides.push({ title: inTitle.value.trim() || file.name.replace(/\\.[^.]+$/, ''), url: c.toDataURL('image/jpeg', 0.8) });
      storage.set('slides', slides);
      inTitle.value = '';
      renderManager();
      show(slides.length - 1);
    };
    im.src = String(reader.result || '');
  };
  reader.readAsDataURL(file);
  e.target.value = '';
});
btnResetSlides.addEventListener('click', () => {
  slides = defaultSlides.slice();
  storage.set('slides', slides);
  renderManager();
  show(0);
});
albumEl.addEventListener('pointerenter', () => { hovered = true; syncTimer(); });
albumEl.addEventListener('pointerleave', () => { hovered = false; syncTimer(); });

show(0);
syncTimer();`
      }
    },
    {
      id: "lib-calc",
      code: "FX",
      summary: "開放原始碼工程計算機：支援四則運算、三角函數、開根號、次方與獨立儲存。",
      package: {
        widgetType: "custom-script",
        meta: {
          name: "極簡工程計算機",
          author: "WidgetCraft",
          version: "2.0",
          defaultSize: { w: 3, h: 5 }
        },
        html: `<div class="calc">
  <div class="calc-head">
    <span class="title">算式</span>
    <span class="hist" id="hist"></span>
  </div>
  <input id="res" class="display" readonly value="0" aria-label="計算結果" />
  <div class="keys" id="keys">
    <button type="button" data-val="sin(" class="fn">sin</button>
    <button type="button" data-val="cos(" class="fn">cos</button>
    <button type="button" data-val="tan(" class="fn">tan</button>
    <button type="button" data-act="clear" class="danger">AC</button>

    <button type="button" data-val="sqrt(" class="fn">√</button>
    <button type="button" data-val="^2" class="fn">x²</button>
    <button type="button" data-val="pi" class="fn">π</button>
    <button type="button" data-act="back" class="op">DEL</button>

    <button type="button" data-val="(">(</button>
    <button type="button" data-val=")">)</button>
    <button type="button" data-val="%">%</button>
    <button type="button" data-val="/" class="op">÷</button>

    <button type="button" data-val="7">7</button>
    <button type="button" data-val="8">8</button>
    <button type="button" data-val="9">9</button>
    <button type="button" data-val="*" class="op">×</button>

    <button type="button" data-val="4">4</button>
    <button type="button" data-val="5">5</button>
    <button type="button" data-val="6">6</button>
    <button type="button" data-val="-" class="op">−</button>

    <button type="button" data-val="1">1</button>
    <button type="button" data-val="2">2</button>
    <button type="button" data-val="3">3</button>
    <button type="button" data-val="+" class="op">+</button>

    <button type="button" data-val="0" class="zero">0</button>
    <button type="button" data-val=".">.</button>
    <button type="button" data-act="eval" class="eq">=</button>
  </div>
</div>`,
        css: `:host {
  display: block;
  width: 100%;
  height: 100%;
  font-family: "Switzer", ui-sans-serif, system-ui, sans-serif;
}
* { box-sizing: border-box; }
.calc {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 10px;
  gap: 6px;
  background: transparent;
  color: var(--color-ink, #ecebe8);
}
.calc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--color-muted, #9b9994);
}
.title { font-weight: 500; color: var(--color-ink-2, #d4d2cc); }
.hist {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 130px;
  font-family: "Geist Mono", ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}
.display {
  width: 100%;
  border: 1px solid var(--color-rule, #3a3936);
  background: var(--color-paper-3, #111110);
  color: var(--color-ink, #ecebe8);
  font-family: "Geist Mono", ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 20px;
  text-align: right;
  padding: 8px 10px;
  outline: none;
}
.keys {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
}
button {
  border: 1px solid var(--color-rule-2, #262523);
  background: var(--color-paper-3, #111110);
  color: var(--color-ink, #ecebe8);
  font-family: "Geist Mono", ui-monospace, monospace;
  font-size: 12px;
  cursor: pointer;
}
button:hover { border-color: var(--color-muted, #9b9994); }
button.fn { color: var(--color-accent-2, #84b6f4); }
button.op { color: var(--color-accent, #eb8a44); }
button.danger { color: var(--color-error, #e06c64); }
button.eq {
  background: var(--color-accent, #eb8a44);
  border-color: var(--color-accent, #eb8a44);
  color: var(--color-accent-ink, #17120e);
  font-weight: 600;
}
button.zero { grid-column: span 2; }`,
        js: `const res = root.getElementById('res');
const hist = root.getElementById('hist');
const keys = root.getElementById('keys');

let expr = storage.get('expr', '');
let lastHist = storage.get('hist', '');
res.value = expr || '0';
hist.textContent = lastHist;

function safeEval(input) {
  const cleaned = input
    .replace(/pi/g, 'Math.PI')
    .replace(/sqrt\\(/g, 'Math.sqrt(')
    .replace(/sin\\(/g, 'Math.sin(Math.PI/180*')
    .replace(/cos\\(/g, 'Math.cos(Math.PI/180*')
    .replace(/tan\\(/g, 'Math.tan(Math.PI/180*')
    .replace(/([0-9.)]+)\\^2/g, 'Math.pow($1,2)')
    .replace(/%/g, '/100');
  if (/[^0-9+\\-*/().,\\sMathPIEpowsqrtincotan]/.test(cleaned)) {
    throw new Error('Invalid');
  }
  const value = Function('"use strict"; return (' + cleaned + ')')();
  if (!Number.isFinite(value)) throw new Error('NaN');
  return Number(value.toFixed(10)).toString();
}

function sync() {
  res.value = expr || '0';
  storage.set('expr', expr);
  storage.set('hist', lastHist);
}

keys.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const act = btn.dataset.act;
  const val = btn.dataset.val;

  if (act === 'clear') {
    expr = '';
    lastHist = '';
    hist.textContent = '';
    sync();
    return;
  }
  if (act === 'back') {
    expr = expr.slice(0, -1);
    sync();
    return;
  }
  if (act === 'eval') {
    if (!expr) return;
    try {
      const out = safeEval(expr);
      lastHist = expr + ' =';
      hist.textContent = lastHist;
      expr = out;
      sync();
    } catch {
      res.value = 'Error';
      expr = '';
    }
    return;
  }
  if (val) {
    expr += val;
    sync();
  }
});`
      }
    },
    {
      id: "lib-notes",
      code: "NT",
      summary: "開放原始碼快捷便條紙：自動儲存至獨立沙盒 storage，支援字數統計。",
      package: {
        widgetType: "custom-script",
        meta: {
          name: "快捷便條紙",
          author: "WidgetCraft",
          version: "2.0",
          defaultSize: { w: 3, h: 6 }
        },
        html: `<div class="note">
  <div class="head">
    <span class="title">筆記內容</span>
    <span class="meta" id="count">0 字</span>
  </div>
  <textarea id="pad" placeholder="在這裡記下靈感、指令或待辦事項（自動儲存）..."></textarea>
</div>`,
        css: `:host {
  display: block;
  width: 100%;
  height: 100%;
  font-family: "Switzer", ui-sans-serif, system-ui, sans-serif;
}
* { box-sizing: border-box; }
.note {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 10px;
  gap: 6px;
  color: var(--color-ink, #ecebe8);
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
}
.title { font-weight: 500; color: var(--color-ink-2, #d4d2cc); }
.meta {
  color: var(--color-muted, #9b9994);
  font-family: "Geist Mono", ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}
textarea {
  flex: 1;
  width: 100%;
  border: 1px solid var(--color-rule-2, #262523);
  background: var(--color-paper-3, #111110);
  color: var(--color-ink, #ecebe8);
  padding: 10px;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.55;
  resize: none;
  outline: 2px solid transparent;
  outline-offset: -3px;
}
textarea:focus-visible { outline-color: var(--color-focus, #eb8a44); }`,
        js: `const pad = root.getElementById('pad');
const count = root.getElementById('count');

pad.value = storage.get('text', '1. 僅搜尋列與捷徑為內建；歷史紀錄、時鐘、相簿、計算機與便條紙全部開放原始碼\\n2. 點擊「新增元件 → AI 製作 Prompt」可請 AI 直接幫你生成新微元件\\n3. 匯入的微元件會自動收錄到你的微元件庫，可隨時增刪');
count.textContent = pad.value.length + ' 字';

pad.addEventListener('input', () => {
  storage.set('text', pad.value);
  count.textContent = pad.value.length + ' 字';
});`
      }
    },
    {
      id: "lib-pomodoro",
      code: "TM",
      summary: "開放原始碼專注計時器：25 分鐘專注 / 5 分鐘休息與累計完成次數。",
      package: {
        widgetType: "custom-script",
        meta: {
          name: "專注計時器",
          author: "WidgetCraft",
          version: "2.1",
          defaultSize: { w: 4, h: 2 }
        },
        html: `<div class="pomo">
  <div class="top">
    <span class="mode" id="mode">專注 25 分</span>
    <span class="done" id="done">完成 0 次</span>
  </div>
  <div class="row">
    <div class="timer" id="timer">25:00</div>
    <div class="actions">
      <button type="button" id="toggle" class="primary">開始</button>
      <button type="button" id="reset">重設</button>
      <button type="button" id="switch">切換</button>
    </div>
  </div>
</div>`,
        css: `:host { display: block; width: 100%; height: 100%; background: transparent; color: var(--color-ink); font-family: var(--font-body, system-ui, sans-serif); }
* { box-sizing: border-box; }
.pomo {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 8px 12px;
  gap: 6px;
  background: transparent;
  color: var(--color-ink);
}
.top { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: var(--color-muted); }
.done { font-family: var(--font-outlier, ui-monospace, monospace); font-variant-numeric: tabular-nums; color: var(--color-accent-2); }
.row { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 0; }
.timer { font-family: var(--font-outlier, ui-monospace, monospace); font-variant-numeric: tabular-nums; font-size: clamp(20px, 2vw, 26px); line-height: 1; }
.actions { display: flex; gap: 6px; flex-shrink: 0; }
button {
  min-height: 28px; padding: 0 10px;
  border: 1px solid var(--color-rule);
  background: var(--color-paper-3); color: var(--color-ink);
  font-size: 12px; font-weight: 500; cursor: pointer;
}
button:hover { border-color: var(--color-muted); background: var(--color-paper-hover); }
button.primary { background: var(--color-accent); border-color: var(--color-accent); color: var(--color-accent-ink); }
button.primary:hover { background: var(--color-accent-hover); border-color: var(--color-accent-hover); }`,
        js: `const timerEl = root.getElementById('timer');
const modeEl = root.getElementById('mode');
const doneEl = root.getElementById('done');
const toggleBtn = root.getElementById('toggle');
const resetBtn = root.getElementById('reset');
const switchBtn = root.getElementById('switch');

let isBreak = false;
let remaining = 25 * 60;
let running = false;
let intervalId = null;
let count = storage.get('sessions', 0);

function render() {
  const m = String(Math.floor(remaining / 60)).padStart(2, '0');
  const s = String(remaining % 60).padStart(2, '0');
  timerEl.textContent = m + ':' + s;
  modeEl.textContent = isBreak ? '休息 5 分' : '專注 25 分';
  doneEl.textContent = '完成 ' + count + ' 次';
  toggleBtn.textContent = running ? '暫停' : '開始';
}

function stop() {
  running = false;
  if (intervalId) { clearInterval(intervalId); intervalId = null; }
  render();
}

toggleBtn.addEventListener('click', () => {
  if (running) { stop(); return; }
  running = true;
  render();
  intervalId = setInterval(() => {
    if (!root.host || !root.host.isConnected) { clearInterval(intervalId); return; }
    remaining--;
    if (remaining <= 0) {
      if (!isBreak) { count++; storage.set('sessions', count); }
      isBreak = !isBreak;
      remaining = (isBreak ? 5 : 25) * 60;
      stop();
    } else {
      render();
    }
  }, 1000);
});

resetBtn.addEventListener('click', () => {
  stop();
  remaining = (isBreak ? 5 : 25) * 60;
  render();
});

switchBtn.addEventListener('click', () => {
  stop();
  isBreak = !isBreak;
  remaining = (isBreak ? 5 : 25) * 60;
  render();
});

render();`
      }
    }
  ];

  function createDefaultLibrary() {
    return JSON.parse(JSON.stringify(DEFAULT_LIBRARY_ITEMS));
  }

  function getDefaultPackageById(libId) {
    const found = DEFAULT_LIBRARY_ITEMS.find((it) => it.id === libId);
    return found ? JSON.parse(JSON.stringify(found.package)) : null;
  }

  function buildAiWidgetPrompt(goalText, w, h, detailText) {
    const req = (goalText && goalText.trim()) || "一個實用的桌面微元件（例如：每日喝水紀錄器、倒數日曆或待辦清單）";
    const detail = detailText && detailText.trim() ? `\n功能敘述與細節：\n${detailText.trim()}` : "";
    const safeW = Math.max(1, Math.min(20, parseInt(w, 10) || 3));
    const safeH = Math.max(1, Math.min(12, parseInt(h, 10) || 4));
    const fence = "```";

    return `請幫我為「WidgetCraft」桌面起始頁製作一個自訂微元件。

【需求】
主題：${req}${detail}
建議格數：${safeW} × ${safeH}（每格為正方形）

【輸出方式（請依你的環境二選一）】
■ 方式 A（推薦，若你支援產出可下載檔案，例如 ChatGPT Python / 檔案工具）：
  請用程式序列化（如 json.dumps）直接產出一個可下載的「<元件英文名>.widget.json」檔案給我，JSON 結構必須完全符合：
  {
    "widgetType": "custom-script",
    "meta": {
      "name": "元件名稱",
      "author": "AI",
      "version": "1.0",
      "defaultSize": { "w": ${safeW}, "h": ${safeH} }
    },
    "html": "元件內部 HTML",
    "css": "元件內部 CSS",
    "js": "元件邏輯 JS"
  }

■ 方式 B（若目前對話不支援產出下載檔案）：
  請依序輸出以下 4 個程式碼區塊（不要手動把 HTML/CSS/JS 塞進純文字 JSON 字串裡，以避免跳脫字元錯誤）：

${fence}json
{
  "name": "元件名稱",
  "author": "AI",
  "version": "1.0",
  "defaultSize": { "w": ${safeW}, "h": ${safeH} }
}
${fence}

${fence}html
<div class="wrap">...</div>
${fence}

${fence}css
:host { display: block; width: 100%; height: 100%; background: transparent; color: var(--color-ink); }
* { box-sizing: border-box; }
${fence}

${fence}js
// 這裡直接寫一般 JS，不需要跳脫引號或換行
${fence}

【沙盒環境規則（請嚴格遵守以免執行噴錯）】
1. JS 會在函式 (root, storage, host) 中執行：
   - root：此元件的 ShadowRoot。請一律用 root.getElementById(...) / root.querySelector(...) 抓元素，不要用 document.getElementById。
   - storage：獨立持久化儲存，只有 4 個方法：storage.get(key, defaultValue)、storage.set(key, value)、storage.remove(key)、storage.clear()。不可使用 window.localStorage。
   - host：主頁提供的瀏覽器能力橋接 API（全為非同步 Promise，請務必改用 host 而非直接呼叫會被沙盒擋下的瀏覽器 API）：
     · 剪貼簿：host.readClipboard() → Promise<string>、host.writeClipboard(text) → Promise<boolean>（請勿直接呼叫 navigator.clipboard，會被 MV3 沙盒擋下）
     · 系統通知：host.notify(title, message) → Promise<boolean>
     · 歷史紀錄：host.getHistory(query, max) → Promise<{ source, items }>、host.onHistoryChange(cb)
     · 連結開啟：host.prefersNewTab() → boolean、host.openUrl(url, { newTab }) → Promise<boolean>（遵循使用者「目前分頁／另開新分頁」全域偏好）
     · 書籤／常用：host.getBookmarks(query, max) → Promise<Array<{id,title,url}>>、host.getTopSites() → Promise<Array<{title,url}>>
     · 分頁管理：host.getTabs()、host.activateTab(tabId)、host.getRecentlyClosed(max)、host.restoreSession(sessionId)
     · 選用權限 API（需使用者點擊確認授權，若回傳錯誤含 "PERMISSION_REQUIRED"，請於元件內顯示提示請使用者點右下角「確認授權」後重試）：
       host.getDownloads(max)、host.fetchJson(httpsUrl)、host.fetchText(httpsUrl)
2. 禁止事項（違反會被瀏覽器或 MV3 沙盒擋下）：
   - 禁止 import / export 語法與任何外部 CDN 套件（限純 HTML + CSS + Vanilla JS）。
   - 禁止 HTML 內聯事件（如 onclick="..."），一律在 js 中用 addEventListener 綁定，且按鈕加上 type="button"。
   - 禁止 window.alert / window.prompt / window.confirm（請直接在元件內做輸入框與按鈕）。
   - 禁止在沙盒內直接呼叫 navigator.clipboard（請改用 host.readClipboard / host.writeClipboard）；若需跨網域 API 請用 host.fetchJson(url) 並妥善處理 catch。
   - 若使用 setInterval，回呼第一行必須檢查：if (!root.host || !root.host.isConnected) { clearInterval(timer); return; }。
3. 【背景底色與深淺主題適配規範（非常重要）】
   - 你的元件位於一張已由主頁套用色系底色（或半透明自訂桌布）的卡片內，且主頁隨時會在**深色與淺色 5 套色系**以及**自訂背景圖**間切換。
   - 最外層 :host 與主容器必須設為 background: transparent; color: var(--color-ink);，讓主頁卡片底色與背景圖自然透出。**嚴禁寫死白色（#fff / white）或純黑（#000 / black）底色與固定深淺文字色**，否則切換深淺色系會看不清楚或顯得突兀。
   - 所有內部區塊、輸入框、按鍵、懸停狀態與文字顏色，一律使用主頁自動同步注入的語意化 CSS 變數：
     · 內凹區／輸入框／按鍵底：var(--color-paper-3)
     · 次級浮起區塊底：var(--color-paper-2)
     · 滑鼠懸停底色：var(--color-paper-hover)
     · 主／次／淡文字：var(--color-ink)、var(--color-ink-2)、var(--color-muted)
     · 細邊框線：var(--color-rule)、var(--color-rule-2)
     · 主強調按鈕底與配對高對比字色：var(--color-accent) 搭配 var(--color-accent-ink)
     · 次強調色：var(--color-accent-2)；錯誤色：var(--color-error)
   - 外層主頁已提供 36px 標題列，元件內部請妥善使用 flex / overflow-y: auto 或 clamp() 字級，確保在 ${safeW} × ${safeH} 格數內不裁切底部按鈕，且不加多餘陰影。

【方式 B 正確輸出最小範例】
${fence}json
{"name":"計數器","author":"AI","version":"1.0","defaultSize":{"w":2,"h":2}}
${fence}
${fence}html
<div class="box"><strong id="n">0</strong><button type="button" id="add">+1</button></div>
${fence}
${fence}css
:host{display:block;width:100%;height:100%;background:transparent;color:var(--color-ink);font-family:var(--font-body,system-ui,sans-serif);}
.box{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:8px;background:transparent;color:var(--color-ink);}
strong{font-family:var(--font-outlier,ui-monospace,monospace);font-size:clamp(20px,2vw,28px);}
button{min-height:30px;padding:0 14px;border:1px solid var(--color-accent);background:var(--color-accent);color:var(--color-accent-ink);cursor:pointer;}
${fence}
${fence}js
const nEl = root.getElementById('n');
const addBtn = root.getElementById('add');
let n = storage.get('n', 0);
nEl.textContent = n;
addBtn.addEventListener('click', () => { n += 1; nEl.textContent = n; storage.set('n', n); });
${fence}`;
  }

  function createShortcut(id, x, y, label, url, monoCode, w, h) {
    return {
      id,
      type: "shortcut",
      x,
      y,
      w: w || 1,
      h: h || 1,
      config: {
        label,
        url,
        icon: monoCode,
        useFavicon: true
      }
    };
  }

  function createDefaultProfile() {
    const bookmarksPkg = getDefaultPackageById("lib-bookmarks");
    const historyPkg = getDefaultPackageById("lib-history");
    const clockPkg = getDefaultPackageById("lib-clock");
    const albumPkg = getDefaultPackageById("lib-album");
    const calcPkg = getDefaultPackageById("lib-calc");
    const notePkg = getDefaultPackageById("lib-notes");
    const pomoPkg = getDefaultPackageById("lib-pomodoro");

    const defaultOpenInNewTab =
      WC.storage && typeof WC.storage.getDefaultOpenLinksInNewTab === "function"
        ? WC.storage.getDefaultOpenLinksInNewTab()
        : Boolean(
            global.location &&
              (global.location.protocol === "https:" || global.location.protocol === "http:") &&
              (global.location.hostname === "github.io" || String(global.location.hostname || "").endsWith(".github.io"))
          );

    // Built-in: ONLY search & shortcut
    // Open-source custom-script: bookmarks, history, clock, album, calc, note, pomodoro
    return {
      schemaVersion: 5,
      settings: {
        gap: 8,
        scaleMode: "shrink",
        openLinksInNewTab: defaultOpenInNewTab,
        baseScreenKey: "",
        palette: "rim-night",
        customPalette: {
          paper: "#141312",
          surface: "#1d1b19",
          ink: "#ecebe8",
          accent: "#eb8a44",
          accent2: "#74aef0"
        },
        bgImage: "",
        bgScrim: 45,
        surfaceAlpha: 100
      },
      screenProfiles: {},
      widgets: [
        // Row 1: Built-in Search (9x1) + Open-source Clock (4x2) + Open-source Calculator (3x5)
        {
          id: "w-search-1",
          type: "search",
          x: 1,
          y: 1,
          w: 9,
          h: 1,
          config: {
            mode: "google",
            aiProvider: "chatgpt",
            placeholder: "輸入關鍵字搜尋，或切換 AI 引擎提問",
            openMode: "inherit"
          }
        },
        {
          id: "w-custom-clock",
          type: "custom-script",
          x: 10,
          y: 1,
          w: 4,
          h: 2,
          package: clockPkg
        },
        {
          id: "w-custom-calc",
          type: "custom-script",
          x: 14,
          y: 1,
          w: 3,
          h: 5,
          package: calcPkg
        },

        // Left top (cols 1..6, rows 2..5): Open-source Album Slideshow (6x4)
        {
          id: "w-custom-album",
          type: "custom-script",
          x: 1,
          y: 2,
          w: 6,
          h: 4,
          package: albumPkg
        },

        // Left bottom (cols 1..6, rows 6..8): Open-source History List (6x3)
        {
          id: "w-custom-history",
          type: "custom-script",
          x: 1,
          y: 6,
          w: 6,
          h: 3,
          package: historyPkg
        },

        // Middle-left cols 7..9, rows 2..5: 4 compact 3x1 horizontal Built-in Shortcuts
        createShortcut("s-gh", 7, 2, "GitHub", "https://github.com", "GH", 3, 1),
        createShortcut("s-gpt", 7, 3, "ChatGPT", "https://chatgpt.com", "AI", 3, 1),
        createShortcut("s-yt", 7, 4, "YouTube", "https://www.youtube.com", "YT", 3, 1),
        createShortcut("s-ext", 7, 5, "Chrome 擴充功能", "chrome://extensions", "EX", 3, 1),

        // Middle-left bottom (cols 7..9, rows 6..8): Open-source Scratchpad Note (3x3)
        {
          id: "w-custom-note",
          type: "custom-script",
          x: 7,
          y: 6,
          w: 3,
          h: 3,
          package: notePkg
        },

        // Middle-right (cols 10..13, rows 3..6): Open-source Bookmarks Search List (4x4)
        {
          id: "w-custom-bookmarks",
          type: "custom-script",
          x: 10,
          y: 3,
          w: 4,
          h: 4,
          package: bookmarksPkg
        },

        // Middle-right bottom (cols 10..13, rows 7..8): Open-source Pomodoro Timer (4x2)
        {
          id: "w-custom-pomo",
          type: "custom-script",
          x: 10,
          y: 7,
          w: 4,
          h: 2,
          package: pomoPkg
        }
      ]
    };
  }

  WC.defaults = {
    DEFAULT_ALBUM_SLIDES,
    BLANK_CUSTOM_TEMPLATE,
    CUSTOM_TEMPLATES: DEFAULT_LIBRARY_ITEMS,
    createDefaultLibrary,
    getDefaultPackageById,
    buildAiWidgetPrompt,
    createDefaultProfile
  };
})(window);
