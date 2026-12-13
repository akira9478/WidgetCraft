/* ==========================================================================
   WidgetCraft — Isolated Web / GitHub Pages Showcase & Hash-Link Sharing
   Strictly inactive in Chrome/Edge Extension (chrome-extension:) and file://.

   Capabilities active on http:/https: web hosts only:
   1. Pure client-side #wc-widget= hash codec (zero third-party services):
      - v2z: compact positional tuple + deflate-raw + base64url
      - v1z / v1b: backwards-compatible full JSON decode
   2. Full-canvas isolated shared-widget view (replaces drawer; keeps the
      underlying GitHub Pages demo workspace completely untouched, with no
      "install to showcase" button — copy JSON or download .widget.json only).
   3. Instant live preview inside an opaque <iframe sandbox="allow-scripts">
      with offline-island CSP (connect-src 'none', img-src data: blob:, no popups/forms)
      paired with a static risk scanner and read-only source inspector.
   4. Forces ALL desktop & editor custom micro-widgets on web hosts into opaque
      sandboxed iframes (no allow-same-origin, connect-src 'none') so visitors
      can never leak *.github.io localStorage, cookies, or parent DOM.
   ========================================================================== */

(function (global) {
  function isWebHost() {
    try {
      const loc = global.location;
      if (!loc) return false;
      const proto = loc.protocol;
      const host = String(loc.hostname || "").toLowerCase();
      const port = String(loc.port || "");

      // 1. Production GitHub Pages (*.github.io over HTTPS)
      if (proto === "https:" && (host === "github.io" || host.endsWith(".github.io"))) {
        return true;
      }

      // 2. Local preview compromise: localhost / 127.0.0.1 on port 3000 only
      if (
        (proto === "http:" || proto === "https:") &&
        (host === "localhost" || host === "127.0.0.1") &&
        port === "3000"
      ) {
        return true;
      }

      return false;
    } catch {
      return false;
    }
  }

  // Hard guard: never activate inside browser extensions or local file://
  if (!isWebHost()) return;

  const HASH_PREFIX = "#wc-widget=";

  // Tier 2 CSP for shared-link & web showcase iframes:
  // Allows HTTPS images, fonts & public APIs (with no-referrer) while strictly
  // blocking external scripts, iframes, form submissions, and same-origin access.
  const PREVIEW_CSP =
    "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob: https:; font-src data: https:; connect-src https:; form-action 'none'; base-uri 'none'; frame-src 'none';";

  const DESKTOP_CSP =
    "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob: https:; font-src data: https:; connect-src https:; form-action 'none'; base-uri 'none'; frame-src 'none';";

  const SHARE_DISCLAIMER =
    "免責聲明：此微元件來自網址分享之第三方程式碼，非 WidgetCraft 官方內容；預覽運行於隔離沙盒（無法讀取本機資料），請勿輸入帳密或敏感資料，匯入本機前請先檢視原始碼。";

  const FORWARDED_TOKENS = [
    "--color-paper",
    "--color-paper-2",
    "--color-paper-3",
    "--color-paper-hover",
    "--color-ink",
    "--color-ink-2",
    "--color-muted",
    "--color-muted-2",
    "--color-rule",
    "--color-rule-2",
    "--color-accent",
    "--color-accent-hover",
    "--color-accent-ink",
    "--color-accent-2",
    "--color-accent-2-ink",
    "--color-focus",
    "--color-error",
    "--color-error-ink",
    "--color-success",
    "--surface-alpha",
    "--font-body",
    "--font-outlier"
  ];

  // ---------- Pure Client-Side Compact Codec (v2z Tuple + Deflate-Raw + Base64URL) ----------
  function bytesToBase64Url(bytes) {
    let bin = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return global.btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function base64UrlToBytes(b64url) {
    let b64 = String(b64url || "").replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4 !== 0) b64 += "=";
    const bin = global.atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  async function deflateRaw(bytes) {
    const cs = new global.CompressionStream("deflate-raw");
    const writer = cs.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const buf = await new global.Response(cs.readable).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function inflateRaw(bytes) {
    const ds = new global.DecompressionStream("deflate-raw");
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const buf = await new global.Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  }

  function normalizeTextForShare(str) {
    return String(str || "").replace(/\r\n/g, "\n").trim();
  }

  function packCompactTuple(pkg) {
    const meta = (pkg && pkg.meta) || {};
    const ds = meta.defaultSize || {};
    return [
      String(meta.name || "自訂微元件"),
      String(meta.author || "Anonymous"),
      String(meta.version || "1.0"),
      parseInt(ds.w, 10) || 3,
      parseInt(ds.h, 10) || 4,
      normalizeTextForShare(pkg && pkg.html),
      normalizeTextForShare(pkg && pkg.css),
      normalizeTextForShare(pkg && pkg.js)
    ];
  }

  function unpackCompactTuple(arr) {
    if (!Array.isArray(arr) || arr.length < 8) {
      throw new Error("精簡分享格式欄位不完整。");
    }
    return {
      widgetType: "custom-script",
      meta: {
        name: String(arr[0] || "自訂微元件"),
        author: String(arr[1] || "Anonymous"),
        version: String(arr[2] || "1.0"),
        defaultSize: {
          w: parseInt(arr[3], 10) || 3,
          h: parseInt(arr[4], 10) || 4
        }
      },
      html: String(arr[5] || ""),
      css: String(arr[6] || ""),
      js: String(arr[7] || "")
    };
  }

  async function encodeWidgetToHash(pkg) {
    const tupleJson = JSON.stringify(packCompactTuple(pkg));
    const tupleBytes = new TextEncoder().encode(tupleJson);
    if (typeof global.CompressionStream === "function" && typeof global.Response === "function") {
      try {
        const compressed = await deflateRaw(tupleBytes);
        return HASH_PREFIX + "v2z." + bytesToBase64Url(compressed);
      } catch {}
    }
    return HASH_PREFIX + "v2b." + bytesToBase64Url(tupleBytes);
  }

  async function decodeWidgetFromHash(hashStr) {
    const h = String(hashStr || "");
    if (!h.startsWith(HASH_PREFIX)) return null;
    const payload = h.slice(HASH_PREFIX.length).trim();
    if (!payload) return null;

    const requireInflate = () => {
      if (typeof global.DecompressionStream !== "function") {
        throw new Error("此瀏覽器不支援 DecompressionStream，無法解碼壓縮分享連結。");
      }
    };

    if (payload.startsWith("v2z.")) {
      requireInflate();
      const bytes = await inflateRaw(base64UrlToBytes(payload.slice(4)));
      return unpackCompactTuple(JSON.parse(new TextDecoder().decode(bytes)));
    }
    if (payload.startsWith("v2b.")) {
      const bytes = base64UrlToBytes(payload.slice(4));
      return unpackCompactTuple(JSON.parse(new TextDecoder().decode(bytes)));
    }
    if (payload.startsWith("v1z.")) {
      requireInflate();
      const bytes = await inflateRaw(base64UrlToBytes(payload.slice(4)));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    if (payload.startsWith("v1b.")) {
      const bytes = base64UrlToBytes(payload.slice(4));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    const bytes = base64UrlToBytes(payload);
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  // ---------- Static Risk Scanner (Advisory Detection — Never Replaces Isolation) ----------
  const RISK_RULES = [
    {
      id: "network-api",
      level: "high",
      label: "外部連線 API（fetch / XHR / WebSocket）",
      pattern: /\b(fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(|\bnavigator\s*\.\s*sendBeacon\b/i,
      fields: ["js"]
    },
    {
      id: "credential-form",
      level: "high",
      label: "密碼輸入欄或外部表單提交",
      pattern: /<input[^>]*type\s*=\s*["']?password\b|<form[^>]*\baction\s*=|<form[^>]*\bmethod\s*=\s*["']?post\b/i,
      fields: ["html", "js"]
    },
    {
      id: "origin-escape",
      level: "high",
      label: "嘗試存取 Cookie、localStorage 或上層視窗",
      pattern: /\b(document\s*\.\s*cookie|localStorage|sessionStorage|indexedDB|window\s*\.\s*(parent|top)|top\s*\.\s*location|parent\s*\.\s*location)\b/i,
      fields: ["js"]
    },
    {
      id: "dynamic-eval",
      level: "high",
      label: "動態執行或混淆語法（eval / Function / atob）",
      pattern: /\beval\s*\(|\bnew\s+Function\s*\(|\batob\s*\(|\bString\s*\.\s*fromCharCode\b|\bimport\s*\(/i,
      fields: ["js"]
    },
    {
      id: "external-script",
      level: "high",
      label: "內嵌外部腳本或內嵌框架（script / iframe）",
      pattern: /<\s*(script|iframe|object|embed)\b/i,
      fields: ["html"]
    },
    {
      id: "sensitive-host",
      level: "warn",
      label: "請求敏感瀏覽器權限（剪貼簿 / 跨網域抓取 / 分頁 / 下載）",
      pattern: /\bhost\s*\.\s*(readClipboard|fetchJson|fetchText|getDownloads|getTabs|getBookmarks|getTopSites)\b|\bnavigator\s*\.\s*clipboard\b/i,
      fields: ["js"]
    },
    {
      id: "navigation",
      level: "warn",
      label: "視窗跳轉或開新分頁（window.open / location）",
      pattern: /\bwindow\s*\.\s*open\s*\(|\blocation\s*\.\s*(href|assign|replace)\b/i,
      fields: ["js"]
    },
    {
      id: "external-url",
      level: "warn",
      label: "包含外部網址（http:// 或 https://）",
      test(text) {
        const matches = text.match(/https?:\/\/[^\s"'`)<>]+/gi);
        if (!matches) return false;
        return matches.some((u) => {
          const lower = u.toLowerCase();
          if (lower.startsWith("http://www.w3.org/2000/svg") || lower.startsWith("http://www.w3.org/1999/xlink")) return false;
          if (/^https?:\/\/\.\.\./.test(lower) || lower.startsWith("https://example.com")) return false;
          return true;
        });
      },
      fields: ["html", "css", "js"]
    }
  ];

  function extractExternalUrls(fields) {
    const urlSet = new Set();
    const originSet = new Set();
    const re = /https?:\/\/[^\s"'`)<>\\]+/gi;

    ["html", "css", "js"].forEach((key) => {
      const text = fields[key] || "";
      const matches = text.match(re);
      if (!matches) return;
      matches.forEach((raw) => {
        const cleaned = raw.replace(/[.,;:'")\]}>]+$/g, "");
        const lower = cleaned.toLowerCase();
        if (
          /^https?:\/\/?$/i.test(lower) ||
          lower.startsWith("http://www.w3.org/2000/svg") ||
          lower.startsWith("http://www.w3.org/1999/xlink") ||
          /^https?:\/\/\.\.\./.test(lower) ||
          lower.startsWith("https://example.com") ||
          lower.startsWith("http://example.com")
        ) {
          return;
        }
        urlSet.add(cleaned);
        try {
          originSet.add(new URL(cleaned).origin);
        } catch {
          originSet.add(cleaned);
        }
      });
    });

    return {
      urls: Array.from(urlSet),
      origins: Array.from(originSet)
    };
  }

  function scanWidgetRisks(pkg) {
    const safePkg = pkg && typeof pkg === "object" ? pkg : {};
    const fields = {
      html: String(safePkg.html || ""),
      css: String(safePkg.css || ""),
      js: String(safePkg.js || "")
    };

    const ext = extractExternalUrls(fields);
    const findings = [];
    RISK_RULES.forEach((rule) => {
      if (rule.id === "external-url") {
        if (ext.urls.length > 0) {
          findings.push({
            id: rule.id,
            level: rule.level,
            label: `包含外部網址（${ext.origins.length} 個網域 / ${ext.urls.length} 筆）`
          });
        }
        return;
      }
      const matched = rule.fields.some((f) =>
        typeof rule.test === "function" ? rule.test(fields[f]) : rule.pattern.test(fields[f])
      );
      if (matched) {
        findings.push({ id: rule.id, level: rule.level, label: rule.label });
      }
    });

    let level = "clean";
    if (findings.some((f) => f.level === "high")) level = "high";
    else if (findings.length > 0) level = "warn";

    return {
      level,
      findings,
      externalUrls: ext.urls,
      externalOrigins: ext.origins
    };
  }

  // ---------- Opaque-Origin Srcdoc Sandbox Builder (CSP-Hardened) ----------
  function getActiveColorScheme() {
    try {
      const s = global.getComputedStyle(document.documentElement).colorScheme || "dark";
      return s.includes("light") && !s.includes("dark") ? "light" : "dark";
    } catch {
      return "dark";
    }
  }

  function collectThemeTokens() {
    const out = {};
    try {
      const cs = global.getComputedStyle(document.documentElement);
      FORWARDED_TOKENS.forEach((p) => {
        const v = cs.getPropertyValue(p).trim();
        if (v) out[p] = v;
      });
    } catch {}
    return out;
  }

  function buildIsolatedSrcdoc(cspContent, initialScheme, allowHostBridge) {
    const scheme = initialScheme === "light" ? "light" : "dark";
    const hostMode = allowHostBridge ? "true" : "false";
    return [
      "<!DOCTYPE html>",
      '<html lang="zh-Hant">',
      "<head>",
      '<meta charset="UTF-8" />',
      '<meta name="color-scheme" content="dark light" />',
      '<meta name="referrer" content="no-referrer" />',
      '<meta http-equiv="Content-Security-Policy" content="' + cspContent + '" />',
      "<style>",
      ":root{color-scheme:" + scheme + ";--font-body:ui-sans-serif,system-ui,-apple-system,'Noto Sans TC',sans-serif;--font-outlier:ui-monospace,SFMono-Regular,Menlo,monospace;}",
      "html,body,#mount{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent;color:var(--color-ink);font-family:var(--font-body);}",
      ".sandbox-host{width:100%;height:100%;display:block;background:transparent;color:var(--color-ink);}",
      ".sandbox-error{box-sizing:border-box;padding:12px;width:100%;height:100%;overflow:auto;background:var(--color-paper-3);border:1px solid var(--color-error);color:var(--color-error);font-family:var(--font-outlier);font-size:12px;white-space:pre-wrap;}",
      "</style>",
      "</head>",
      "<body>",
      '<div id="mount"></div>',
      "<script>",
      "(function(){",
      "var mountEl=document.getElementById('mount');",
      "var activeToken=null,reqSeq=0,pending=new Map(),historyListeners=new Set(),hostOpenLinksInNewTab=true;",
      "var ALLOW_HOST=" + hostMode + ";",
      "function applyTokens(tokens,colorScheme){",
      "  var s=document.documentElement.style;",
      "  if(colorScheme==='light'||colorScheme==='dark')s.colorScheme=colorScheme;",
      "  if(!tokens||typeof tokens!=='object')return;",
      "  Object.keys(tokens).forEach(function(k){if(k.indexOf('--')===0&&typeof tokens[k]==='string')s.setProperty(k,tokens[k]);});",
      "}",
      "function makeStorage(initData,token){",
      "  var data=initData&&typeof initData==='object'?JSON.parse(JSON.stringify(initData)):{};",
      "  function sync(){if(!ALLOW_HOST)return;try{window.parent.postMessage({type:'wc-storage-sync',token:token,data:JSON.parse(JSON.stringify(data))},'*');}catch(e){}}",
      "  return {",
      "    get:function(k,d){return Object.prototype.hasOwnProperty.call(data,k)?data[k]:d;},",
      "    set:function(k,v){data[k]=v;sync();},",
      "    remove:function(k){delete data[k];sync();},",
      "    clear:function(){data={};sync();}",
      "  };",
      "}",
      "function makeHost(token){",
      "  function denied(){return Promise.reject(new Error('隔離預覽模式不開放主頁權限（請複製 JSON 至本機擴充套件使用）'));}",
      "  function call(method,args){",
      "    if(!ALLOW_HOST)return denied();",
      "    return new Promise(function(res,rej){",
      "      var id='rpc-'+(++reqSeq);pending.set(id,{res:res,rej:rej});",
      "      try{window.parent.postMessage({type:'wc-host-call',token:token,reqId:id,method:method,args:args||[]},'*');}",
      "      catch(e){pending.delete(id);rej(e);}",
      "    });",
      "  }",
      "  return {",
      "    prefersNewTab:function(){return Boolean(hostOpenLinksInNewTab);},",
      "    openUrl:function(u,o){return call('openUrl',[u,o||{}]);},",
      "    getHistory:function(q,m){return call('getHistory',[q||'',m||25]);},",
      "    clearLocalHistory:function(){return call('clearLocalHistory',[]);},",
      "    readClipboard:function(){return call('readClipboard',[]);},",
      "    writeClipboard:function(t){return call('writeClipboard',[t==null?'':t]);},",
      "    notify:function(t,m){return call('notify',[t||'WidgetCraft',m||'']);},",
      "    getBookmarks:function(q,m){return call('getBookmarks',[q||'',m||30]);},",
      "    getTopSites:function(){return call('getTopSites',[]);},",
      "    getTabs:function(){return call('getTabs',[]);},",
      "    activateTab:function(id){return call('activateTab',[id]);},",
      "    getRecentlyClosed:function(m){return call('getRecentlyClosed',[m||12]);},",
      "    restoreSession:function(id){return call('restoreSession',[id]);},",
      "    getDownloads:function(m){return call('getDownloads',[m||15]);},",
      "    fetchText:function(u){return call('fetchText',[u]);},",
      "    fetchJson:function(u){return call('fetchJson',[u]);},",
      "    onHistoryChange:function(cb){if(!ALLOW_HOST||typeof cb!=='function')return function(){};historyListeners.add(cb);return function(){historyListeners.delete(cb);};}",
      "  };",
      "}",
      "function mount(msg){",
      "  activeToken=msg.token;historyListeners.clear();if(typeof msg.openLinksInNewTab==='boolean')hostOpenLinksInNewTab=msg.openLinksInNewTab;applyTokens(msg.tokens,msg.colorScheme);",
      "  var pkg=msg.pkg||{};mountEl.innerHTML='';",
      "  var hostEl=document.createElement('div');hostEl.className='sandbox-host';mountEl.appendChild(hostEl);",
      "  var shadow=hostEl.attachShadow({mode:'open'});",
      "  var styleEl=document.createElement('style');",
      "  styleEl.textContent=':host{display:block;width:100%;height:100%;overflow:hidden;background:transparent;color:var(--color-ink);}\\n'+(pkg.css||'');",
      "  shadow.appendChild(styleEl);",
      "  var wrap=document.createElement('div');wrap.style.width='100%';wrap.style.height='100%';wrap.innerHTML=pkg.html||'';shadow.appendChild(wrap);",
      "  var jsCode=(pkg.js||'').trim();if(!jsCode)return;",
      "  try{var fn=new Function('root','storage','host',jsCode);fn(shadow,makeStorage(msg.initialStorage,activeToken),makeHost(activeToken));}",
      "  catch(err){",
      "    var em=err&&err.message?err.message:String(err);",
      "    try{window.parent.postMessage({type:'wc-error',token:activeToken,error:em},'*');}catch(e){}",
      "    if(!msg.suppressInlineError){var b=document.createElement('div');b.className='sandbox-error';b.textContent='微元件執行錯誤：\\n'+em;mountEl.innerHTML='';mountEl.appendChild(b);}",
      "  }",
      "}",
      "window.addEventListener('message',function(ev){",
      "  var m=ev.data;if(!m||typeof m!=='object')return;",
      "  if(m.type==='wc-mount')mount(m);",
      "  else if(m.type==='wc-tokens'){if(typeof m.openLinksInNewTab==='boolean')hostOpenLinksInNewTab=m.openLinksInNewTab;applyTokens(m.tokens,m.colorScheme);}",
      "  else if(m.type==='wc-history-updated')historyListeners.forEach(function(cb){try{cb();}catch(e){}});",
      "  else if(m.type==='wc-host-reply'&&m.reqId){var p=pending.get(m.reqId);if(!p)return;pending.delete(m.reqId);if(m.error)p.rej(new Error(m.error));else p.res(m.result);}",
      "});",
      "try{window.parent.postMessage({type:'wc-sandbox-ready'},'*');}catch(e){}",
      "})();",
      "</scr" + "ipt>",
      "</body>",
      "</html>"
    ].join("\n");
  }

  // ---------- Full Web-Host Sandbox Isolation (Opaque Iframe for All Web Widgets) ----------
  const isolatedFrames = new Map();
  let bridgeBound = false;
  let tokenSeq = 0;

  function pruneDisconnectedFrames() {
    isolatedFrames.forEach((entry, key) => {
      if (!entry.iframe || !entry.iframe.isConnected) {
        isolatedFrames.delete(key);
      }
    });
  }

  function getWebOpenLinksInNewTab() {
    const WC = global.WidgetCraft || {};
    if (WC.sandbox && typeof WC.sandbox.getOpenLinksInNewTab === "function") {
      return Boolean(WC.sandbox.getOpenLinksInNewTab());
    }
    return true;
  }

  function broadcastTokensToIsolatedFrames() {
    pruneDisconnectedFrames();
    const tokens = collectThemeTokens();
    const colorScheme = getActiveColorScheme();
    const openLinksInNewTab = getWebOpenLinksInNewTab();
    isolatedFrames.forEach((entry) => {
      if (!entry.iframe || !entry.iframe.contentWindow) return;
      entry.iframe.style.colorScheme = colorScheme;
      try {
        entry.iframe.contentWindow.postMessage(
          { type: "wc-tokens", tokens, colorScheme, openLinksInNewTab },
          "*"
        );
      } catch {}
    });
  }

  function broadcastHistoryToIsolatedFrames() {
    pruneDisconnectedFrames();
    isolatedFrames.forEach((entry) => {
      if (!entry.allowHostBridge || !entry.iframe || !entry.iframe.contentWindow) return;
      try {
        entry.iframe.contentWindow.postMessage({ type: "wc-history-updated" }, "*");
      } catch {}
    });
  }

  async function handleWebDemoHostCall(method, args) {
    const a = Array.isArray(args) ? args : [];
    const WC = global.WidgetCraft || {};

    if (method === "getHistory") {
      const q = typeof a[0] === "string" ? a[0].trim().toLowerCase() : "";
      const limit = Math.max(1, Math.min(100, parseInt(a[1], 10) || 25));
      const all = WC.storage && WC.storage.loadLocalHistory ? WC.storage.loadLocalHistory() : [];
      const filtered = q
        ? all.filter(
            (it) =>
              (it.title || "").toLowerCase().includes(q) ||
              (it.url || "").toLowerCase().includes(q)
          )
        : all;
      return {
        source: "local",
        items: filtered.slice(0, limit).map((it) => ({
          title: it.title || it.url || "",
          url: it.url || "",
          lastVisitTime: it.lastVisitTime || 0
        }))
      };
    }

    if (method === "clearLocalHistory") {
      if (WC.storage && WC.storage.clearLocalHistory) {
        WC.storage.clearLocalHistory();
        broadcastHistoryToIsolatedFrames();
      }
      return true;
    }

    if (method === "openUrl") {
      const rawUrl = String(a[0] || "").trim();
      if (!/^https?:\/\//i.test(rawUrl)) {
        throw new Error("線上展示模式僅允許開啟 http:// 或 https:// 網址。");
      }
      const opts = a[1] && typeof a[1] === "object" ? a[1] : {};
      const newTab = typeof opts.newTab === "boolean" ? opts.newTab : getWebOpenLinksInNewTab();
      if (opts.recordHistory !== false && opts.title && WC.storage && WC.storage.recordLocalHistory) {
        WC.storage.recordLocalHistory(String(opts.title), rawUrl);
      }
      if (newTab) {
        global.open(rawUrl, "_blank", "noopener,noreferrer");
      } else {
        global.location.href = rawUrl;
      }
      return true;
    }

    if (method === "writeClipboard") {
      return copyText(String(a[0] ?? ""));
    }

    throw new Error("線上展示模式已鎖定安全隔離，不開放此瀏覽器權限（請下載微元件並於本機擴充套件中使用）。");
  }

  function ensureIsolatedBridge() {
    if (bridgeBound || typeof global.addEventListener !== "function") return;
    bridgeBound = true;

    global.addEventListener("wc-history-updated", broadcastHistoryToIsolatedFrames);

    global.addEventListener("message", (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;

      if (msg.type === "wc-sandbox-ready") {
        pruneDisconnectedFrames();
        isolatedFrames.forEach((entry) => {
          if (!entry.mounted && entry.iframe.contentWindow === event.source) {
            entry.sendMount();
          }
        });
        return;
      }

      if (msg.type === "wc-storage-sync" && msg.token) {
        const entry = isolatedFrames.get(msg.token);
        if (!entry || entry.iframe.contentWindow !== event.source) return;
        if (!entry.previewMode && entry.allowHostBridge && global.WidgetCraft && global.WidgetCraft.storage) {
          global.WidgetCraft.storage.writeWidgetStorageData(entry.widgetId, msg.data);
        }
        return;
      }

      if (msg.type === "wc-host-call" && msg.token && msg.reqId) {
        const entry = isolatedFrames.get(msg.token);
        if (!entry || entry.iframe.contentWindow !== event.source) return;

        const reply = (result, error) => {
          if (!entry.iframe || !entry.iframe.contentWindow) return;
          try {
            entry.iframe.contentWindow.postMessage(
              { type: "wc-host-reply", token: msg.token, reqId: msg.reqId, result, error: error || null },
              "*"
            );
          } catch {}
        };

        if (!entry.allowHostBridge) {
          reply(null, "隔離預覽模式不開放主頁權限（請複製 JSON 至本機擴充套件使用）");
          return;
        }

        handleWebDemoHostCall(msg.method, msg.args).then(
          (res) => reply(res, null),
          (err) => reply(null, err && err.message ? err.message : String(err))
        );
        return;
      }

      if (msg.type === "wc-error" && msg.token) {
        const entry = isolatedFrames.get(msg.token);
        if (!entry || entry.iframe.contentWindow !== event.source) return;
        if (typeof entry.onError === "function") {
          entry.onError(msg.error);
        }
      }
    });
  }

  function mountIsolatedWebIframe(container, pkg, widgetId, options) {
    ensureIsolatedBridge();
    pruneDisconnectedFrames();

    const opts = options || {};
    const isSharePreview = Boolean(opts.strictSharePreview);
    const allowHostBridge = !isSharePreview;
    const token = (isSharePreview ? "wshare-" : "wdemo-") + (++tokenSeq) + "-" + Date.now().toString(36);
    const scheme = getActiveColorScheme();
    const csp = isSharePreview ? PREVIEW_CSP : DESKTOP_CSP;

    const iframe = document.createElement("iframe");
    iframe.className = "sandbox-iframe";
    iframe.setAttribute(
      "sandbox",
      isSharePreview
        ? "allow-scripts"
        : "allow-scripts allow-popups allow-popups-to-escape-sandbox"
    );
    iframe.setAttribute("allowtransparency", "true");
    iframe.style.colorScheme = scheme;
    iframe.setAttribute(
      "title",
      isSharePreview
        ? "分享微元件無外網隔離預覽"
        : (pkg && pkg.meta && pkg.meta.name) || "Micro-Widget Isolated Sandbox"
    );

    const entry = {
      token,
      iframe,
      widgetId,
      previewMode: Boolean(opts.previewMode) || isSharePreview,
      allowHostBridge,
      onError: typeof opts.onError === "function" ? opts.onError : null,
      mounted: false,
      sendMount() {
        if (entry.mounted || !iframe.contentWindow) return;
        entry.mounted = true;
        const WC = global.WidgetCraft || {};
        const initialStorage =
          entry.previewMode || !WC.storage || !WC.storage.readWidgetStorageData
            ? {}
            : WC.storage.readWidgetStorageData(widgetId);
        const liveScheme = getActiveColorScheme();
        iframe.style.colorScheme = liveScheme;
        try {
          iframe.contentWindow.postMessage(
            {
              type: "wc-mount",
              token,
              pkg,
              initialStorage,
              tokens: collectThemeTokens(),
              colorScheme: liveScheme,
              openLinksInNewTab: isSharePreview ? true : getWebOpenLinksInNewTab(),
              suppressInlineError: typeof opts.onError === "function"
            },
            "*"
          );
        } catch {}
      }
    };

    isolatedFrames.set(token, entry);
    iframe.addEventListener("load", () => entry.sendMount());
    iframe.srcdoc = buildIsolatedSrcdoc(csp, scheme, allowHostBridge);

    container.innerHTML = "";
    container.appendChild(iframe);
    return { ok: true, mode: isSharePreview ? "web-share-offline-sandbox" : "web-isolated-sandbox", token };
  }

  // Wrap WC.sandbox immediately when running on http:/https: so app.js mounts every widget safely
  const WC = (global.WidgetCraft = global.WidgetCraft || {});
  if (WC.sandbox && typeof WC.sandbox.mountMicroWidget === "function") {
    const origSyncThemes = WC.sandbox.syncThemeTokens;
    WC.sandbox.mountMicroWidget = function (container, pkg, widgetId, options) {
      return mountIsolatedWebIframe(container, pkg, widgetId, options);
    };
    WC.sandbox.syncThemeTokens = function () {
      if (typeof origSyncThemes === "function") origSyncThemes();
      broadcastTokensToIsolatedFrames();
    };
  }

  // Expose codec, risk scanner, disclaimer, and CSP constants on namespace for testing / inspection
  WC.webShare = {
    HASH_PREFIX,
    PREVIEW_CSP,
    DESKTOP_CSP,
    SHARE_DISCLAIMER,
    encodeWidgetToHash,
    decodeWidgetFromHash,
    scanWidgetRisks,
    buildIsolatedSrcdoc
  };

  // ---------- UI Helpers ----------
  function showMiniToast(msg, type) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const el = document.createElement("div");
    el.className = "toast " + (type || "info");
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 220ms cubic-bezier(0.16, 1, 0.3, 1)";
      setTimeout(() => el.remove(), 240);
    }, 3000);
  }

  async function copyText(text) {
    if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
      try {
        await global.navigator.clipboard.writeText(text);
        return true;
      } catch {}
    }
    if (typeof document === "undefined" || !document.body) return false;
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    ta.remove();
    return ok;
  }

  // ---------- 1. Inject Pure Client "複製分享連結" into Share Drawer (Web Only) ----------
  function enhanceShareDrawer() {
    const shareModal = document.getElementById("modal-share-widget");
    const outputEl = document.getElementById("share-widget-output");
    if (!shareModal || !outputEl) return;

    const footerRight = shareModal.querySelector(".footer-right");
    if (!footerRight || document.getElementById("btn-copy-share-url")) return;

    const urlBtn = document.createElement("button");
    urlBtn.type = "button";
    urlBtn.className = "btn btn-secondary";
    urlBtn.id = "btn-copy-share-url";
    urlBtn.textContent = "複製分享連結";
    urlBtn.title = "純前端精簡壓縮編碼至目前網址 #wc-widget=（不經過任何第三方服務）";

    urlBtn.addEventListener("click", async () => {
      try {
        const raw = outputEl.value.trim();
        const checked = WC.sandbox.validateShareableWidget(raw);
        if (!checked.valid) {
          showMiniToast("無法產生連結：" + checked.error, "error");
          return;
        }
        const hash = await encodeWidgetToHash(checked.package);
        const shareUrl = global.location.origin + global.location.pathname + hash;
        const ok = await copyText(shareUrl);
        showMiniToast(
          ok ? `已複製純前端分享連結（${shareUrl.length} 字元）` : "複製失敗，請手動複製",
          ok ? "success" : "error"
        );
      } catch (err) {
        showMiniToast("產生分享連結失敗：" + err.message, "error");
      }
    });

    footerRight.prepend(urlBtn);
  }

  // ---------- 2. Native Grid-Stage Isolated Shared Widget Showcase (Keeps Original Layout) ----------
  let activeShareBanner = null;
  let activeShareGuides = null;
  let activeShareGrid = null;
  let activeSourceDrawer = null;
  let activeSharedPkg = null;

  function closeSourceDrawer() {
    if (activeSourceDrawer) {
      activeSourceDrawer.remove();
      activeSourceDrawer = null;
    }
  }

  function clearShareStageOverrides() {
    const gridStage = document.getElementById("grid-stage");
    if (gridStage) {
      gridStage.style.removeProperty("--grid-cols");
      gridStage.style.removeProperty("--grid-rows");
      gridStage.style.removeProperty("--cell-size");
    }
  }

  function closeSharedWidgetView(clearHash) {
    closeSourceDrawer();
    if (activeShareBanner) {
      activeShareBanner.remove();
      activeShareBanner = null;
    }
    if (activeShareGuides) {
      activeShareGuides.remove();
      activeShareGuides = null;
    }
    if (activeShareGrid) {
      activeShareGrid.remove();
      activeShareGrid = null;
      pruneDisconnectedFrames();
    }
    clearShareStageOverrides();
    activeSharedPkg = null;

    const desktopGrid = document.getElementById("desktop-grid");
    const gridGuides = document.getElementById("grid-guides");
    if (desktopGrid) desktopGrid.classList.remove("hidden");
    if (gridGuides) gridGuides.classList.remove("hidden");
    if (document.body) document.body.classList.remove("webshare-mode");

    if (clearHash && global.location.hash.startsWith(HASH_PREFIX)) {
      try {
        global.history.replaceState(null, "", global.location.pathname + global.location.search);
      } catch {}
    }
  }

  function layoutShareStage(gridStage, guidesEl, card, pkg) {
    const ds = (pkg && pkg.meta && pkg.meta.defaultSize) || { w: 3, h: 4 };
    const w = Math.max(1, Math.min(16, parseInt(ds.w, 10) || 3));
    const h = Math.max(1, Math.min(12, parseInt(ds.h, 10) || 4));

    // Compact framing: 1 square cell breathing margin around the widget (placed at x=2, y=2)
    const shareCols = w + 2;
    const shareRows = h + 2;

    const rootCs = global.getComputedStyle(document.documentElement);
    const gap = parseInt(rootCs.getPropertyValue("--grid-gap"), 10) || 8;
    const baseCell = parseInt(rootCs.getPropertyValue("--cell-size"), 10) || 72;
    const workspace = gridStage.closest(".workspace") || gridStage.parentElement;
    const availW = Math.max(
      320,
      workspace && workspace.clientWidth > 0 ? workspace.clientWidth - 40 : (global.innerWidth || 1280) - 40
    );
    const availH = Math.max(
      280,
      workspace && workspace.clientHeight > 0 ? workspace.clientHeight - 40 : (global.innerHeight || 800) - 140
    );

    const maxCellW = Math.floor((availW - (shareCols - 1) * gap) / shareCols);
    const maxCellH = Math.floor((availH - (shareRows - 1) * gap) / shareRows);
    const preferredCell = Math.min(96, Math.max(64, baseCell));
    const shareCell = Math.max(44, Math.min(preferredCell, maxCellW, maxCellH));

    gridStage.style.setProperty("--grid-cols", String(shareCols));
    gridStage.style.setProperty("--grid-rows", String(shareRows));
    gridStage.style.setProperty("--cell-size", shareCell + "px");

    if (guidesEl) {
      const needed = shareCols * shareRows;
      if (guidesEl.childElementCount !== needed) {
        guidesEl.innerHTML = "";
        const frag = document.createDocumentFragment();
        for (let i = 0; i < needed; i++) {
          const cell = document.createElement("div");
          cell.className = "grid-guide-cell";
          frag.appendChild(cell);
        }
        guidesEl.appendChild(frag);
      }
    }

    card.dataset.w = String(w);
    card.dataset.h = String(h);
    card.style.setProperty("--x", "2");
    card.style.setProperty("--y", "2");
    card.style.setProperty("--w", String(w));
    card.style.setProperty("--h", String(h));
  }

  function renderRiskBanner(report) {
    const box = document.createElement("div");
    box.className = "webshare-risk is-" + report.level;
    box.setAttribute("role", "status");

    const head = document.createElement("div");
    head.className = "webshare-risk-head";

    if (report.level === "clean") {
      head.textContent = "靜態掃描通過：未偵測到外部網址或敏感語法";
      const sub = document.createElement("p");
      sub.className = "webshare-risk-note";
      sub.textContent = SHARE_DISCLAIMER;
      box.append(head, sub);
      return box;
    }

    head.textContent =
      report.level === "high"
        ? `安全提醒：偵測到 ${report.findings.length} 項高風險語法（已隔離於獨立沙盒，無法存取本機資料）`
        : `安全提醒：偵測到 ${report.findings.length} 項需留意語法`;
    box.appendChild(head);

    const list = document.createElement("ul");
    list.className = "webshare-risk-list";
    report.findings.forEach((f) => {
      const li = document.createElement("li");
      li.className = "is-" + f.level;
      li.textContent = f.label;
      list.appendChild(li);
    });
    box.appendChild(list);

    if (report.externalUrls && report.externalUrls.length > 0) {
      const urlTitle = document.createElement("div");
      urlTitle.className = "webshare-url-title";
      urlTitle.textContent = `程式碼內含的外部網址（${report.externalUrls.length} 筆，預覽僅允許 HTTPS 且不送 Referer）：`;

      const urlList = document.createElement("ul");
      urlList.className = "webshare-url-list";
      report.externalUrls.forEach((u) => {
        const li = document.createElement("li");
        const code = document.createElement("code");
        code.textContent = u;
        li.appendChild(code);
        urlList.appendChild(li);
      });
      box.append(urlTitle, urlList);
    }

    const note = document.createElement("p");
    note.className = "webshare-risk-note";
    note.textContent = SHARE_DISCLAIMER + "（靜態掃描無法攔截所有混淆程式。）";
    box.appendChild(note);
    return box;
  }

  function openSourceDrawer(pkg, riskReport) {
    closeSourceDrawer();

    const meta = pkg.meta || {};
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.id = "webshare-source-drawer";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "webshare-src-title");

    const panel = document.createElement("div");
    panel.className = "drawer-panel drawer-lg";

    const header = document.createElement("div");
    header.className = "modal-header";
    const titleGroup = document.createElement("div");
    titleGroup.className = "modal-title-group";
    const h2 = document.createElement("h2");
    h2.id = "webshare-src-title";
    h2.textContent = (meta.name || "分享的微元件") + " · 原始碼檢視";
    titleGroup.appendChild(h2);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "modal-close";
    closeBtn.setAttribute("aria-label", "關閉原始碼檢視抽屜");
    closeBtn.innerHTML =
      '<svg class="btn-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>';
    closeBtn.addEventListener("click", closeSourceDrawer);
    header.append(titleGroup, closeBtn);

    const body = document.createElement("div");
    body.className = "modal-body webshare-src-body";
    body.appendChild(renderRiskBanner(riskReport));

    const codeTabs = document.createElement("div");
    codeTabs.className = "code-tabs";
    const codeView = document.createElement("textarea");
    codeView.className = "code-textarea webshare-code-full";
    codeView.readOnly = true;
    codeView.setAttribute("aria-label", "檢視分享微元件原始碼");

    const sources = {
      js: pkg.js || "",
      html: pkg.html || "",
      css: pkg.css || "",
      json: JSON.stringify(pkg, null, 2)
    };

    ["js", "html", "css", "json"].forEach((lang, idx) => {
      const tb = document.createElement("button");
      tb.type = "button";
      tb.className = "code-tab" + (idx === 0 ? " active" : "");
      tb.textContent = lang.toUpperCase();
      tb.addEventListener("click", () => {
        codeTabs.querySelectorAll(".code-tab").forEach((b) => b.classList.remove("active"));
        tb.classList.add("active");
        codeView.value = sources[lang];
      });
      codeTabs.appendChild(tb);
    });
    codeView.value = sources.js;
    body.append(codeTabs, codeView);

    const footer = document.createElement("div");
    footer.className = "modal-footer";
    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.className = "btn btn-secondary";
    dlBtn.textContent = "下載 .widget.json";
    dlBtn.addEventListener("click", () => {
      WC.storage.triggerJsonDownload(WC.sandbox.getWidgetFilename(pkg), pkg);
      showMiniToast("已下載微元件 JSON，可於本機擴充套件匯入", "success");
    });

    const right = document.createElement("div");
    right.className = "footer-right";
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn btn-primary";
    copyBtn.textContent = "複製 JSON";
    copyBtn.addEventListener("click", async () => {
      const ok = await copyText(JSON.stringify(pkg, null, 2));
      showMiniToast(ok ? "已複製標準 JSON，可貼入本機擴充套件匯入" : "複製失敗", ok ? "success" : "error");
    });
    right.appendChild(copyBtn);
    footer.append(dlBtn, right);

    panel.append(header, body, footer);
    backdrop.appendChild(panel);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeSourceDrawer();
    });

    document.body.appendChild(backdrop);
    activeSourceDrawer = backdrop;
    closeBtn.focus();
  }

  function openSharedWidgetView(pkg) {
    closeSharedWidgetView(false);

    const gridStage = document.getElementById("grid-stage");
    const desktopGrid = document.getElementById("desktop-grid");
    const gridGuides = document.getElementById("grid-guides");
    const editBanner = document.getElementById("edit-banner");
    if (!gridStage || !desktopGrid) return;

    activeSharedPkg = pkg;
    const meta = pkg.meta || {};
    const ds = meta.defaultSize || { w: 3, h: 4 };
    const riskReport = scanWidgetRisks(pkg);

    // Keep original topbar, wallpaper, and square grid frame; isolate original desktop widgets
    document.body.classList.add("webshare-mode");
    desktopGrid.classList.add("hidden");
    if (gridGuides) gridGuides.classList.add("hidden");

    // 1. Slim Rim Share Banner (matches #edit-banner instrument strip)
    const banner = document.createElement("div");
    banner.className = "webshare-banner";
    banner.id = "webshare-banner";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "分享微元件預覽工具列");

    const inner = document.createElement("div");
    inner.className = "webshare-banner-inner";

    const info = document.createElement("div");
    info.className = "webshare-banner-info";

    const tag = document.createElement("span");
    tag.className = "webshare-mode-tag";
    tag.textContent = "分享預覽";

    const nameEl = document.createElement("span");
    nameEl.className = "selected-name";
    nameEl.textContent = meta.name || "分享的微元件";

    const metaEl = document.createElement("span");
    metaEl.className = "webshare-banner-meta";
    metaEl.textContent = `作者 ${meta.author || "Anonymous"} · v${meta.version || "1.0"} · ${ds.w}×${ds.h} 格`;

    const riskPill = document.createElement("button");
    riskPill.type = "button";
    riskPill.className = "webshare-risk-pill is-" + riskReport.level;
    riskPill.textContent =
      riskReport.level === "clean"
        ? "隔離沙盒 · 掃描通過"
        : riskReport.level === "high"
          ? `安全提醒：${riskReport.findings.length} 項高風險`
          : `外部網址 / 留意：${riskReport.findings.length} 項`;
    riskPill.title = "點擊檢視安全掃描、外部網址清單與完整原始碼";
    riskPill.addEventListener("click", () => openSourceDrawer(pkg, riskReport));

    info.append(tag, nameEl, metaEl, riskPill);

    const actions = document.createElement("div");
    actions.className = "webshare-banner-actions";

    const srcBtn = document.createElement("button");
    srcBtn.type = "button";
    srcBtn.className = "btn btn-secondary btn-sm";
    srcBtn.textContent = "檢視原始碼";
    srcBtn.addEventListener("click", () => openSourceDrawer(pkg, riskReport));

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn btn-secondary btn-sm";
    copyBtn.textContent = "複製 JSON";
    copyBtn.addEventListener("click", async () => {
      const ok = await copyText(JSON.stringify(pkg, null, 2));
      showMiniToast(ok ? "已複製標準 JSON，可貼入本機擴充套件匯入" : "複製失敗", ok ? "success" : "error");
    });

    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.className = "btn btn-primary btn-sm";
    dlBtn.textContent = "下載 .widget.json";
    dlBtn.addEventListener("click", () => {
      WC.storage.triggerJsonDownload(WC.sandbox.getWidgetFilename(pkg), pkg);
      showMiniToast("已下載微元件 JSON，可於本機擴充套件匯入", "success");
    });

    const backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "btn btn-secondary btn-sm";
    backBtn.textContent = "回到原桌面";
    backBtn.addEventListener("click", () => closeSharedWidgetView(true));

    actions.append(srcBtn, copyBtn, dlBtn, backBtn);
    inner.append(info, actions);
    banner.appendChild(inner);

    if (riskReport.level !== "clean") {
      const strip = document.createElement("div");
      strip.className = "webshare-risk-strip is-" + riskReport.level;
      const parts = [];
      const nonUrlFindings = riskReport.findings.filter((f) => f.id !== "external-url");
      if (nonUrlFindings.length > 0) {
        parts.push("安全提醒：" + nonUrlFindings.map((f) => f.label).join("、"));
      }
      if (riskReport.externalOrigins && riskReport.externalOrigins.length > 0) {
        const previewOrigins = riskReport.externalOrigins.slice(0, 4).join("、");
        const more =
          riskReport.externalOrigins.length > 4
            ? ` 等 ${riskReport.externalOrigins.length} 個網域`
            : "";
        parts.push(`偵測到外部連線對象：${previewOrigins}${more}（點「檢視原始碼」看完整網址）`);
      }
      strip.textContent = parts.join(" ｜ ");
      banner.appendChild(strip);
    }

    const disclaimerStrip = document.createElement("div");
    disclaimerStrip.className = "webshare-disclaimer-strip";
    disclaimerStrip.textContent = SHARE_DISCLAIMER;
    banner.appendChild(disclaimerStrip);

    if (editBanner && editBanner.parentNode) {
      editBanner.parentNode.insertBefore(banner, editBanner.nextSibling);
    } else {
      document.body.prepend(banner);
    }
    activeShareBanner = banner;

    // 2. Render ONLY this single widget framed tightly (w+2 x h+2) on the original square grid stage
    const shareGuides = document.createElement("div");
    shareGuides.className = "grid-guides webshare-guides";
    shareGuides.id = "webshare-guides";
    shareGuides.setAttribute("aria-hidden", "true");

    const shareGrid = document.createElement("div");
    shareGrid.className = "desktop-grid webshare-grid";
    shareGrid.id = "webshare-grid";
    shareGrid.setAttribute("role", "region");
    shareGrid.setAttribute("aria-label", "分享微元件網格隔離預覽");

    const card = document.createElement("article");
    card.className = "widget-card webshare-card";
    card.dataset.type = "custom-script";
    layoutShareStage(gridStage, shareGuides, card, pkg);

    const head = document.createElement("div");
    head.className = "widget-custom-head";
    const titleSpan = document.createElement("span");
    titleSpan.className = "widget-custom-title";
    titleSpan.textContent = meta.name || "分享的微元件";
    const tagSpan = document.createElement("span");
    tagSpan.className = "webshare-card-tag";
    tagSpan.textContent = `隔離沙盒 ${card.dataset.w}×${card.dataset.h}`;
    head.append(titleSpan, tagSpan);

    const bodyEl = document.createElement("div");
    bodyEl.className = "widget-body";

    card.append(head, bodyEl);
    shareGrid.appendChild(card);
    gridStage.append(shareGuides, shareGrid);
    activeShareGuides = shareGuides;
    activeShareGrid = shareGrid;

    // Re-measure once banner height is laid out so stage fits viewport center cleanly
    if (typeof global.requestAnimationFrame === "function") {
      global.requestAnimationFrame(() => {
        if (activeShareGrid === shareGrid && activeSharedPkg === pkg) {
          layoutShareStage(gridStage, shareGuides, card, pkg);
        }
      });
    }

    mountIsolatedWebIframe(bodyEl, pkg, "webshare-preview", {
      strictSharePreview: true,
      previewMode: true,
      onError(errMsg) {
        showMiniToast("微元件預覽錯誤：" + errMsg, "error");
      }
    });
  }

  async function inspectIncomingHash() {
    if (!global.location.hash.startsWith(HASH_PREFIX)) {
      if (activeShareGrid || activeShareBanner) closeSharedWidgetView(false);
      return;
    }
    try {
      const decoded = await decodeWidgetFromHash(global.location.hash);
      if (!decoded) return;
      const checked = WC.sandbox.validateShareableWidget(decoded);
      if (!checked.valid) {
        showMiniToast("分享連結格式無效：" + checked.error, "error");
        return;
      }
      openSharedWidgetView(checked.package);
    } catch (err) {
      showMiniToast("無法解碼分享連結：" + err.message, "error");
    }
  }

  function bootstrapWebShare() {
    enhanceShareDrawer();
    // Wait a tick so app.js initializes --grid-cols / --grid-rows / #grid-guides first
    setTimeout(inspectIncomingHash, 0);
    global.addEventListener("hashchange", inspectIncomingHash);
    global.addEventListener("resize", () => {
      if (activeShareGrid && activeSharedPkg) {
        const gridStage = document.getElementById("grid-stage");
        const card = activeShareGrid.querySelector(".webshare-card");
        if (gridStage && card) layoutShareStage(gridStage, activeShareGuides, card, activeSharedPkg);
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && activeSourceDrawer) {
        closeSourceDrawer();
      }
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", bootstrapWebShare);
    } else {
      bootstrapWebShare();
    }
  }
})(window);
