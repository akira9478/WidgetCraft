/* ==========================================================================
   WidgetCraft — Isolated Web / GitHub Pages Showcase & Hash-Link Sharing
   Strictly inactive in Chrome/Edge Extension (chrome-extension:) and file://.

   Protections active on http:/https: web hosts:
   1. Vue SFC Playground-style #wc-widget= hash codec (deflate-raw + base64url).
   2. Instant shared-widget preview inside an opaque <iframe sandbox="allow-scripts">
      with offline-island CSP (connect-src 'none', img-src data: blob:, no popups/forms).
   3. Forces ALL desktop & editor custom micro-widgets on web hosts into opaque
      sandboxed iframes (no allow-same-origin, connect-src 'none') so installed
      widgets can never access *.github.io localStorage, cookies, or parent DOM.
   4. Static risk scanner displaying warning badges before copy/download/install.
   ========================================================================== */

(function (global) {
  function isWebHost() {
    try {
      const proto = global.location && global.location.protocol;
      return proto === "https:" || proto === "http:";
    } catch {
      return false;
    }
  }

  // Hard guard: never activate inside browser extensions or local file://
  if (!isWebHost()) return;

  const HASH_PREFIX = "#wc-widget=";

  // Strict offline-island CSP for shared-link preview (zero outbound network)
  const PREVIEW_CSP =
    "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none';";

  // Network-exfiltration-blocked CSP for GitHub Pages showcase desktop widgets
  // (permits https: images for Album demo while blocking fetch/XHR/WS/forms/scripts)
  const DESKTOP_CSP =
    "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob: https:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none';";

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

  // ---------- Base64URL + Native Deflate-Raw Codec (Zero Dependencies) ----------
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

  async function encodeWidgetToHash(pkg) {
    const json = JSON.stringify(pkg);
    const rawBytes = new TextEncoder().encode(json);
    if (typeof global.CompressionStream === "function" && typeof global.Response === "function") {
      try {
        const compressed = await deflateRaw(rawBytes);
        return HASH_PREFIX + "v1z." + bytesToBase64Url(compressed);
      } catch {}
    }
    return HASH_PREFIX + "v1b." + bytesToBase64Url(rawBytes);
  }

  async function decodeWidgetFromHash(hashStr) {
    const h = String(hashStr || "");
    if (!h.startsWith(HASH_PREFIX)) return null;
    const payload = h.slice(HASH_PREFIX.length).trim();
    if (!payload) return null;

    let bytes;
    if (payload.startsWith("v1z.")) {
      if (typeof global.DecompressionStream !== "function") {
        throw new Error("此瀏覽器不支援 DecompressionStream，無法解碼壓縮分享連結。");
      }
      bytes = await inflateRaw(base64UrlToBytes(payload.slice(4)));
    } else if (payload.startsWith("v1b.")) {
      bytes = base64UrlToBytes(payload.slice(4));
    } else {
      bytes = base64UrlToBytes(payload);
    }

    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text);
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

  function scanWidgetRisks(pkg) {
    const safePkg = pkg && typeof pkg === "object" ? pkg : {};
    const fields = {
      html: String(safePkg.html || ""),
      css: String(safePkg.css || ""),
      js: String(safePkg.js || "")
    };

    const findings = [];
    RISK_RULES.forEach((rule) => {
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

    return { level, findings };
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
      "var activeToken=null,reqSeq=0,pending=new Map(),historyListeners=new Set();",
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
      "  function denied(){return Promise.reject(new Error('隔離預覽模式不開放主頁權限（安裝至本機擴充套件後可用）'));}",
      "  function call(method,args){",
      "    if(!ALLOW_HOST)return denied();",
      "    return new Promise(function(res,rej){",
      "      var id='rpc-'+(++reqSeq);pending.set(id,{res:res,rej:rej});",
      "      try{window.parent.postMessage({type:'wc-host-call',token:token,reqId:id,method:method,args:args||[]},'*');}",
      "      catch(e){pending.delete(id);rej(e);}",
      "    });",
      "  }",
      "  return {",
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
      "  activeToken=msg.token;historyListeners.clear();applyTokens(msg.tokens,msg.colorScheme);",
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
      "  else if(m.type==='wc-tokens')applyTokens(m.tokens,m.colorScheme);",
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

  // ---------- Full Web-Host Sandbox Isolation (Closes Same-Origin XSS After Install) ----------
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

  function broadcastTokensToIsolatedFrames() {
    pruneDisconnectedFrames();
    const tokens = collectThemeTokens();
    const colorScheme = getActiveColorScheme();
    isolatedFrames.forEach((entry) => {
      if (!entry.iframe || !entry.iframe.contentWindow) return;
      entry.iframe.style.colorScheme = colorScheme;
      try {
        entry.iframe.contentWindow.postMessage(
          { type: "wc-tokens", tokens, colorScheme },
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

  // Strict allowlist for web showcase host RPC (blocks sensitive browser/network APIs)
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
          reply(null, "隔離預覽模式不開放主頁權限（安裝至本機擴充套件後可用）");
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

  // Expose codec, risk scanner, and CSP constants on namespace for testing / inspection
  WC.webShare = {
    HASH_PREFIX,
    PREVIEW_CSP,
    DESKTOP_CSP,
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

  // ---------- 1. Inject "複製分享連結" into Share Drawer (Web / GitHub Pages Only) ----------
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
    urlBtn.title = "將微元件編碼至目前網址 #hash（純前端無後端）";

    urlBtn.addEventListener("click", async () => {
      try {
        const raw = outputEl.value.trim();
        const checked = WC.sandbox.validateShareableWidget(raw);
        if (!checked.valid) {
          showMiniToast("無法產生連結：" + checked.error, "error");
          return;
        }
        const hash = await encodeWidgetToHash(checked.package);
        const baseUrl = global.location.origin + global.location.pathname;
        const shareUrl = baseUrl + hash;
        const ok = await copyText(shareUrl);
        showMiniToast(
          ok ? `已複製分享連結（${shareUrl.length} 字元）` : "複製失敗，請手動複製",
          ok ? "success" : "error"
        );
      } catch (err) {
        showMiniToast("產生分享連結失敗：" + err.message, "error");
      }
    });

    footerRight.prepend(urlBtn);
  }

  // ---------- 2. Offline-Island Shared Widget Preview Drawer + Static Risk Banner ----------
  let activePreviewDrawer = null;

  function closeSharedPreviewDrawer(clearHash) {
    if (activePreviewDrawer) {
      activePreviewDrawer.remove();
      activePreviewDrawer = null;
      pruneDisconnectedFrames();
    }
    if (clearHash && global.location.hash.startsWith(HASH_PREFIX)) {
      try {
        global.history.replaceState(null, "", global.location.pathname + global.location.search);
      } catch {}
    }
  }

  function renderRiskBanner(report) {
    const box = document.createElement("div");
    box.className = "webshare-risk is-" + report.level;
    box.setAttribute("role", "status");

    const head = document.createElement("div");
    head.className = "webshare-risk-head";

    if (report.level === "clean") {
      head.textContent = "靜態掃描通過：未偵測到外連或敏感語法";
      const sub = document.createElement("p");
      sub.className = "webshare-risk-note";
      sub.textContent = "預覽與展示桌面皆強制運行於無外網隔離沙盒（無法讀取本機資料或對外傳送）。";
      box.append(head, sub);
      return box;
    }

    head.textContent =
      report.level === "high"
        ? `安全提醒：偵測到 ${report.findings.length} 項高風險語法（已在無外網沙盒中阻斷執行）`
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

    const note = document.createElement("p");
    note.className = "webshare-risk-note";
    note.textContent = "靜態掃描無法攔截所有混淆程式；預覽與展示桌面皆已強制隔離並封鎖對外連線，若欲匯入本機擴充套件請先檢視下方原始碼。";
    box.appendChild(note);
    return box;
  }

  function openSharedWidgetDrawer(pkg) {
    closeSharedPreviewDrawer(false);

    const meta = pkg.meta || {};
    const ds = meta.defaultSize || { w: 3, h: 4 };
    const pxW = Math.min(380, ds.w * 72 + (ds.w - 1) * 8);
    const pxH = Math.min(420, ds.h * 72 + (ds.h - 1) * 8);
    const riskReport = scanWidgetRisks(pkg);

    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.id = "webshare-drawer";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "webshare-title");

    const panel = document.createElement("div");
    panel.className = "drawer-panel drawer-lg";

    const header = document.createElement("div");
    header.className = "modal-header";

    const titleGroup = document.createElement("div");
    titleGroup.className = "modal-title-group";
    const h2 = document.createElement("h2");
    h2.id = "webshare-title";
    h2.textContent = meta.name || "分享的微元件";
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = `無外網沙盒 ${ds.w}×${ds.h}`;
    titleGroup.append(h2, badge);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "modal-close";
    closeBtn.setAttribute("aria-label", "關閉分享預覽抽屜");
    closeBtn.innerHTML =
      '<svg class="btn-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>';
    closeBtn.addEventListener("click", () => closeSharedPreviewDrawer(true));
    header.append(titleGroup, closeBtn);

    const body = document.createElement("div");
    body.className = "modal-body";

    const note = document.createElement("p");
    note.className = "panel-desc";
    note.textContent = `來自網址分享的微元件（作者：${meta.author || "Anonymous"}，版本：v${meta.version || "1.0"}）。`;
    body.appendChild(note);

    // Static Risk Scanner Notice
    body.appendChild(renderRiskBanner(riskReport));

    // Instant Offline-Island Live Preview (<iframe sandbox="allow-scripts"> + connect-src 'none' CSP)
    const stage = document.createElement("div");
    stage.className = "preview-stage webshare-stage";
    const frameBox = document.createElement("div");
    frameBox.className = "preview-frame";
    frameBox.style.width = pxW + "px";
    frameBox.style.height = pxH + "px";

    const errBox = document.createElement("div");
    errBox.id = "webshare-preview-error";
    errBox.className = "preview-error hidden";

    mountIsolatedWebIframe(frameBox, pkg, "webshare-preview", {
      strictSharePreview: true,
      previewMode: true,
      onError(errMsg) {
        errBox.textContent = "預覽執行錯誤：" + errMsg;
        errBox.classList.remove("hidden");
      }
    });

    stage.appendChild(frameBox);
    body.append(stage, errBox);

    // Read-only Source Code Inspector (JS / HTML / CSS)
    const codeTabs = document.createElement("div");
    codeTabs.className = "code-tabs webshare-code-tabs";
    const codeView = document.createElement("textarea");
    codeView.className = "code-textarea";
    codeView.rows = 9;
    codeView.readOnly = true;
    codeView.setAttribute("aria-label", "檢視分享微元件原始碼");

    const sources = { html: pkg.html || "", css: pkg.css || "", js: pkg.js || "" };
    ["js", "html", "css"].forEach((lang, idx) => {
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

    // Footer actions: Download .widget.json, Copy JSON, Install to Isolated Showcase Desktop
    const footer = document.createElement("div");
    footer.className = "modal-footer";

    const left = document.createElement("div");
    left.className = "footer-left";
    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.className = "btn btn-secondary";
    dlBtn.textContent = "下載 .widget.json";
    dlBtn.addEventListener("click", () => {
      WC.storage.triggerJsonDownload(WC.sandbox.getWidgetFilename(pkg), pkg);
      showMiniToast("已下載微元件 JSON，可直接匯入你的本機擴充套件", "success");
    });
    left.appendChild(dlBtn);

    const right = document.createElement("div");
    right.className = "footer-right";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn btn-secondary";
    copyBtn.textContent = "複製 JSON";
    copyBtn.addEventListener("click", async () => {
      const ok = await copyText(JSON.stringify(pkg, null, 2));
      showMiniToast(ok ? "已複製標準 JSON，可貼入本機擴充套件安裝" : "複製失敗", ok ? "success" : "error");
    });

    const installBtn = document.createElement("button");
    installBtn.type = "button";
    installBtn.className = "btn btn-primary";
    installBtn.textContent = "安裝到此展示桌面";
    installBtn.addEventListener("click", () => {
      const importArea = document.getElementById("import-widget-json");
      const importInstallBtn = document.getElementById("btn-install-widget-json");
      if (importArea && importInstallBtn) {
        importArea.value = JSON.stringify(pkg, null, 2);
        closeSharedPreviewDrawer(true);
        importInstallBtn.click();
      }
    });

    right.append(copyBtn, installBtn);
    footer.append(left, right);
    panel.append(header, body, footer);
    backdrop.appendChild(panel);

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeSharedPreviewDrawer(true);
    });

    document.body.appendChild(backdrop);
    activePreviewDrawer = backdrop;
    closeBtn.focus();
  }

  async function inspectIncomingHash() {
    if (!global.location.hash.startsWith(HASH_PREFIX)) return;
    try {
      const decoded = await decodeWidgetFromHash(global.location.hash);
      if (!decoded) return;
      const checked = WC.sandbox.validateShareableWidget(decoded);
      if (!checked.valid) {
        showMiniToast("分享連結格式無效：" + checked.error, "error");
        return;
      }
      openSharedWidgetDrawer(checked.package);
    } catch (err) {
      showMiniToast("無法解碼分享連結：" + err.message, "error");
    }
  }

  function bootstrapWebShare() {
    enhanceShareDrawer();
    inspectIncomingHash();
    global.addEventListener("hashchange", inspectIncomingHash);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && activePreviewDrawer) {
        closeSharedPreviewDrawer(true);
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
