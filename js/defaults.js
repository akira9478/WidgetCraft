/* ==========================================================================
   WidgetCraft — Default Presets, Built-in Scenic SVGs & Custom Micro-Widgets
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  function svgDataUri(svg) {
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg.trim());
  }

  // Built-in scenic album art (zero external network dependency, instant render)
  const DEFAULT_ALBUM_SLIDES = [
    {
      title: "靜謐極光湖畔 · Aurora Lake",
      url: svgDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 540">
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#071126"/>
              <stop offset="55%" stop-color="#112b4f"/>
              <stop offset="100%" stop-color="#1e496e"/>
            </linearGradient>
            <linearGradient id="aurora" x1="0" y1="0" x2="1" y2="0.4">
              <stop offset="0%" stop-color="#22d3ee" stop-opacity="0"/>
              <stop offset="35%" stop-color="#34d399" stop-opacity="0.72"/>
              <stop offset="68%" stop-color="#60a5fa" stop-opacity="0.65"/>
              <stop offset="100%" stop-color="#a78bfa" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#102744"/>
              <stop offset="100%" stop-color="#060d1c"/>
            </linearGradient>
          </defs>
          <rect width="800" height="540" fill="url(#sky)"/>
          <circle cx="130" cy="70" r="1.5" fill="#fff" opacity="0.8"/>
          <circle cx="290" cy="50" r="1.2" fill="#fff" opacity="0.7"/>
          <circle cx="520" cy="65" r="1.8" fill="#fff" opacity="0.9"/>
          <circle cx="670" cy="90" r="1.4" fill="#fff" opacity="0.7"/>
          <circle cx="410" cy="40" r="1.2" fill="#fff" opacity="0.6"/>
          <path d="M0 190 Q210 60 410 150 T800 110 L800 220 Q590 250 390 190 T0 250 Z" fill="url(#aurora)"/>
          <path d="M0 340 L120 230 L250 310 L390 205 L540 315 L680 225 L800 320 L800 365 L0 365 Z" fill="#0c1b33"/>
          <path d="M0 365 L190 285 L350 345 L510 270 L670 335 L800 295 L800 385 L0 385 Z" fill="#081326"/>
          <rect y="365" width="800" height="175" fill="url(#water)"/>
          <ellipse cx="410" cy="415" rx="230" ry="18" fill="#34d399" opacity="0.16"/>
          <ellipse cx="420" cy="455" rx="150" ry="10" fill="#60a5fa" opacity="0.14"/>
        </svg>
      `)
    },
    {
      title: "落日沙丘 · Amber Dunes",
      url: svgDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 540">
          <defs>
            <linearGradient id="s2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1e1b4b"/>
              <stop offset="45%" stop-color="#9a3412"/>
              <stop offset="78%" stop-color="#f59e0b"/>
              <stop offset="100%" stop-color="#fde68a"/>
            </linearGradient>
          </defs>
          <rect width="800" height="540" fill="url(#s2)"/>
          <circle cx="560" cy="240" r="76" fill="#fef3c7" opacity="0.92"/>
          <path d="M0 330 Q220 265 440 335 T800 310 L800 540 L0 540 Z" fill="#92400e"/>
          <path d="M0 390 Q240 330 490 400 T800 360 L800 540 L0 540 Z" fill="#78350f"/>
          <path d="M0 445 Q280 405 560 465 T800 435 L800 540 L0 540 Z" fill="#451a03"/>
        </svg>
      `)
    },
    {
      title: "暮色幾何 · Midnight Geometry",
      url: svgDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 540">
          <defs>
            <linearGradient id="g3" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#0f172a"/>
              <stop offset="50%" stop-color="#312e81"/>
              <stop offset="100%" stop-color="#0e7490"/>
            </linearGradient>
          </defs>
          <rect width="800" height="540" fill="url(#g3)"/>
          <circle cx="240" cy="240" r="160" fill="#6366f1" opacity="0.28"/>
          <circle cx="540" cy="300" r="190" fill="#22d3ee" opacity="0.22"/>
          <polygon points="150,430 370,130 590,430" fill="none" stroke="#e0e7ff" stroke-opacity="0.35" stroke-width="2"/>
          <polygon points="240,430 430,190 620,430" fill="#818cf8" opacity="0.18"/>
          <line x1="0" y1="430" x2="800" y2="430" stroke="#94a3b8" stroke-opacity="0.3" stroke-width="1.5"/>
        </svg>
      `)
    },
    {
      title: "晨霧山脊 · Misty Highlands",
      url: svgDataUri(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 540">
          <defs>
            <linearGradient id="m4" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#0f172a"/>
              <stop offset="55%" stop-color="#334155"/>
              <stop offset="100%" stop-color="#94a3b8"/>
            </linearGradient>
          </defs>
          <rect width="800" height="540" fill="url(#m4)"/>
          <circle cx="210" cy="150" r="46" fill="#f8fafc" opacity="0.8"/>
          <path d="M0 300 Q170 190 350 280 T800 250 L800 540 L0 540 Z" fill="#475569" opacity="0.75"/>
          <path d="M0 365 Q230 270 460 355 T800 325 L800 540 L0 540 Z" fill="#1e293b" opacity="0.88"/>
          <path d="M0 430 Q260 365 540 420 T800 400 L800 540 L0 540 Z" fill="#0f172a"/>
        </svg>
      `)
    }
  ];

  // Built-in Shareable Custom Micro-Widget Templates
  const CUSTOM_TEMPLATES = [
    {
      id: "tpl-calc",
      icon: "🧮",
      summary: "支援四則運算、三角函數、開根號、次方與記憶體儲存的沙盒工程計算機。",
      package: {
        widgetType: "custom-script",
        meta: {
          name: "極簡工程計算機",
          author: "WidgetCraft",
          version: "1.0",
          defaultSize: { w: 3, h: 4 }
        },
        html: `<div class="calc">
  <div class="calc-head">
    <span class="title">CALC</span>
    <span class="hist" id="hist"></span>
  </div>
  <input id="res" class="display" readonly value="0" aria-label="計算結果" />
  <div class="keys" id="keys">
    <button data-val="sin(" class="fn">sin</button>
    <button data-val="cos(" class="fn">cos</button>
    <button data-val="tan(" class="fn">tan</button>
    <button data-act="clear" class="danger">AC</button>

    <button data-val="sqrt(" class="fn">√</button>
    <button data-val="^2" class="fn">x²</button>
    <button data-val="pi" class="fn">π</button>
    <button data-act="back" class="op">⌫</button>

    <button data-val="(">(</button>
    <button data-val=")">)</button>
    <button data-val="%">%</button>
    <button data-val="/" class="op">÷</button>

    <button data-val="7">7</button>
    <button data-val="8">8</button>
    <button data-val="9">9</button>
    <button data-val="*" class="op">×</button>

    <button data-val="4">4</button>
    <button data-val="5">5</button>
    <button data-val="6">6</button>
    <button data-val="-" class="op">−</button>

    <button data-val="1">1</button>
    <button data-val="2">2</button>
    <button data-val="3">3</button>
    <button data-val="+" class="op">+</button>

    <button data-val="0" class="zero">0</button>
    <button data-val=".">.</button>
    <button data-act="eval" class="eq">=</button>
  </div>
</div>`,
        css: `:host {
  display: block;
  width: 100%;
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
* { box-sizing: border-box; }
.calc {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 10px;
  gap: 6px;
  background: linear-gradient(160deg, rgba(18, 24, 38, 0.92), rgba(11, 15, 24, 0.96));
  color: #f1f5f9;
}
.calc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
  color: #94a3b8;
  padding: 0 2px;
}
.title {
  font-weight: 700;
  letter-spacing: 0.1em;
  color: #60a5fa;
}
.hist {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 130px;
  font-family: ui-monospace, monospace;
}
.display {
  width: 100%;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 9px;
  background: rgba(7, 10, 17, 0.8);
  color: #f8fafc;
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-size: 20px;
  font-weight: 600;
  text-align: right;
  padding: 8px 10px;
  outline: none;
}
.keys {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
}
button {
  border: none;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.07);
  color: #e2e8f0;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.12s ease, transform 0.08s ease;
}
button:hover { background: rgba(255, 255, 255, 0.16); }
button:active { transform: scale(0.95); }
button.fn { background: rgba(96, 165, 250, 0.13); color: #93c5fd; font-size: 11px; }
button.op { background: rgba(167, 139, 250, 0.18); color: #ddd6fe; }
button.danger { background: rgba(248, 113, 113, 0.2); color: #fca5a5; }
button.eq { background: #5b8cff; color: #fff; }
button.eq:hover { background: #739dff; }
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
      id: "tpl-notes",
      icon: "📝",
      summary: "自動儲存至獨立沙盒 storage 的隨手便條紙，支援字數統計與一鍵清空。",
      package: {
        widgetType: "custom-script",
        meta: {
          name: "快捷便條紙",
          author: "WidgetCraft",
          version: "1.0",
          defaultSize: { w: 3, h: 3 }
        },
        html: `<div class="note">
  <div class="head">
    <span class="badge">NOTE</span>
    <span class="meta" id="count">0 字</span>
  </div>
  <textarea id="pad" placeholder="在這裡記下靈感、指令或待辦事項（自動儲存）..."></textarea>
</div>`,
        css: `:host {
  display: block;
  width: 100%;
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
* { box-sizing: border-box; }
.note {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 10px 12px;
  gap: 8px;
  background: linear-gradient(155deg, rgba(30, 41, 59, 0.85), rgba(15, 23, 42, 0.92));
  color: #e2e8f0;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
}
.badge {
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #fbbf24;
}
.meta { color: #94a3b8; font-family: ui-monospace, monospace; }
textarea {
  flex: 1;
  width: 100%;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 9px;
  background: rgba(8, 12, 22, 0.55);
  color: #f8fafc;
  padding: 8px 10px;
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.5;
  resize: none;
  outline: none;
}
textarea:focus { border-color: rgba(251, 191, 36, 0.55); }`,
        js: `const pad = root.getElementById('pad');
const count = root.getElementById('count');

pad.value = storage.get('text', '• 按右上角「編輯排版」可拖曳方塊與調整尺寸\\n• 滑鼠移至本元件右上角可編輯程式碼或分享 JSON');
count.textContent = pad.value.length + ' 字';

pad.addEventListener('input', () => {
  storage.set('text', pad.value);
  count.textContent = pad.value.length + ' 字';
});`
      }
    },
    {
      id: "tpl-pomodoro",
      icon: "⏱",
      summary: "25 分鐘專注 / 5 分鐘休息的極簡番茄鐘微元件。",
      package: {
        widgetType: "custom-script",
        meta: {
          name: "番茄鐘專注計時",
          author: "WidgetCraft",
          version: "1.0",
          defaultSize: { w: 3, h: 2 }
        },
        html: `<div class="pomo">
  <div class="top">
    <span class="mode" id="mode">FOCUS 25m</span>
    <span class="done" id="done">🍅 0</span>
  </div>
  <div class="timer" id="timer">25:00</div>
  <div class="actions">
    <button id="toggle" class="primary">開始</button>
    <button id="reset">重設</button>
    <button id="switch">切換</button>
  </div>
</div>`,
        css: `:host { display: block; width: 100%; height: 100%; font-family: -apple-system, sans-serif; }
* { box-sizing: border-box; }
.pomo {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 10px 12px;
  background: linear-gradient(145deg, rgba(244, 63, 94, 0.16), rgba(15, 23, 42, 0.92));
  color: #f8fafc;
}
.top { display: flex; justify-content: space-between; font-size: 11px; color: #fda4af; font-weight: 600; }
.timer { text-align: center; font-family: ui-monospace, monospace; font-size: 30px; font-weight: 700; letter-spacing: 0.04em; }
.actions { display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: 5px; }
button {
  border: none; border-radius: 7px; padding: 6px 0; font-size: 11.5px; font-weight: 600;
  background: rgba(255,255,255,0.1); color: #f8fafc; cursor: pointer;
}
button.primary { background: #f43f5e; }
button:hover { filter: brightness(1.12); }`,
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
  modeEl.textContent = isBreak ? 'BREAK 5m' : 'FOCUS 25m';
  doneEl.textContent = '🍅 ' + count;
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
    },
    {
      id: "tpl-blank",
      icon: "✨",
      summary: "從零開始打造專屬 Shadow DOM 微元件，內含基本容器與 storage 讀寫範例。",
      package: {
        widgetType: "custom-script",
        meta: {
          name: "我的自訂微元件",
          author: "YourName",
          version: "1.0",
          defaultSize: { w: 3, h: 3 }
        },
        html: `<div class="box">
  <h3>Hello WidgetCraft</h3>
  <p>點擊次數：<strong id="num">0</strong></p>
  <button id="btn">+1 計數</button>
</div>`,
        css: `:host { display: block; width: 100%; height: 100%; font-family: -apple-system, sans-serif; }
.box {
  height: 100%; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 8px;
  background: rgba(15, 23, 42, 0.85); color: #f8fafc; padding: 12px;
}
h3 { margin: 0; font-size: 14px; color: #93c5fd; }
p { margin: 0; font-size: 13px; }
button {
  border: none; border-radius: 8px; padding: 6px 14px;
  background: #5b8cff; color: #fff; font-weight: 600; cursor: pointer;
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
    }
  ];

  function createShortcut(id, label, url, emoji, color) {
    return {
      id,
      type: "shortcut",
      w: 1,
      h: 1,
      config: {
        label,
        url,
        icon: emoji,
        useFavicon: true,
        color
      }
    };
  }

  function createDefaultProfile() {
    const calcPkg = JSON.parse(JSON.stringify(CUSTOM_TEMPLATES[0].package));
    const notePkg = JSON.parse(JSON.stringify(CUSTOM_TEMPLATES[1].package));

    // Arranged for a 100% flush 16-column × 5-row desktop bento layout
    return {
      schemaVersion: 1,
      settings: {
        cols: 16,
        cellSize: 64,
        gap: 12,
        theme: "dark"
      },
      widgets: [
        // Row 1: Search (10x1) + Clock (3x2) + Calculator (3x4)
        {
          id: "w-search-1",
          type: "search",
          w: 10,
          h: 1,
          config: {
            mode: "google",
            aiProvider: "chatgpt",
            placeholder: "輸入關鍵字搜尋，或切換 AI 快速提問...",
            newTab: true
          }
        },
        {
          id: "w-clock-1",
          type: "clock",
          w: 3,
          h: 2,
          config: {
            label: "LOCAL TIME",
            use24h: true,
            showSeconds: true,
            showDate: true
          }
        },
        {
          id: "w-custom-calc",
          type: "custom-script",
          w: 3,
          h: 4,
          package: calcPkg
        },

        // Row 2..5 left: Photo Album (6x4)
        {
          id: "w-album-1",
          type: "album",
          w: 6,
          h: 4,
          config: {
            intervalSec: 7,
            slides: JSON.parse(JSON.stringify(DEFAULT_ALBUM_SLIDES))
          }
        },

        // Row 2 middle (cols 7..10): 4 shortcuts
        createShortcut("s-gh", "GitHub", "https://github.com", "🐙", "#24292f"),
        createShortcut("s-yt", "YouTube", "https://www.youtube.com", "▶", "#dc2626"),
        createShortcut("s-gm", "Gmail", "https://mail.google.com", "✉", "#ea4335"),
        createShortcut("s-dr", "Drive", "https://drive.google.com", "▲", "#16a34a"),

        // Row 3 middle (cols 7..10): 4 shortcuts
        createShortcut("s-gpt", "ChatGPT", "https://chatgpt.com", "✦", "#10a37f"),
        createShortcut("s-gem", "Gemini", "https://gemini.google.com", "✧", "#4f46e5"),
        createShortcut("s-cld", "Claude", "https://claude.ai", "◈", "#d97706"),
        createShortcut("s-ppx", "Perplexity", "https://www.perplexity.ai", "◎", "#0891b2"),

        // Row 3..5 cols 11..13: Custom Scratchpad (3x3)
        {
          id: "w-custom-note",
          type: "custom-script",
          w: 3,
          h: 3,
          package: notePkg
        },

        // Row 4 middle (cols 7..10): 4 shortcuts
        createShortcut("s-not", "Notion", "https://www.notion.so", "N", "#334155"),
        createShortcut("s-fig", "Figma", "https://www.figma.com", "❖", "#7c3aed"),
        createShortcut("s-mdn", "MDN", "https://developer.mozilla.org", "M", "#1d4ed8"),
        createShortcut("s-x", "X", "https://x.com", "𝕏", "#18181b"),

        // Row 5 middle (cols 7..10): 4 shortcuts
        createShortcut("s-red", "Reddit", "https://www.reddit.com", "R", "#ea580c"),
        createShortcut("s-hn", "HackerNews", "https://news.ycombinator.com", "Y", "#f97316"),
        createShortcut("s-cal", "Calendar", "https://calendar.google.com", "📅", "#2563eb"),
        createShortcut("s-map", "Maps", "https://maps.google.com", "📍", "#059669"),

        // Row 5 right (cols 14..16): 3 shortcuts beneath Calculator
        createShortcut("s-spt", "Spotify", "https://open.spotify.com", "♫", "#16a34a"),
        createShortcut("s-tr", "Translate", "https://translate.google.com", "文", "#2563eb"),
        createShortcut("s-wiki", "Wikipedia", "https://zh.wikipedia.org", "W", "#475569")
      ]
    };
  }

  WC.defaults = {
    DEFAULT_ALBUM_SLIDES,
    CUSTOM_TEMPLATES,
    createDefaultProfile
  };
})(window);
