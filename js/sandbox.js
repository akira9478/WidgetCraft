/* ==========================================================================
   WidgetCraft — Shadow DOM Micro-Widget Sandbox Engine & Host RPC Bridge
   Injects (root, storage, host) into custom micro-widgets.
   Supports direct Shadow DOM and MV3 sandbox.html postMessage bridge.
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  let cachedCanDirectEval = null;
  const activeFrames = new Map();
  let bridgeListenerBound = false;
  let permissionRequestHandler = null;
  let toastNotifier = null;
  let linkTargetGetter = null;

  function getOpenLinksInNewTab() {
    if (typeof linkTargetGetter === "function") {
      try {
        return Boolean(linkTargetGetter());
      } catch {}
    }
    if (WC.storage && typeof WC.storage.getDefaultOpenLinksInNewTab === "function") {
      return Boolean(WC.storage.getDefaultOpenLinksInNewTab());
    }
    return false;
  }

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

  function canUseDirectEval() {
    if (cachedCanDirectEval !== null) return cachedCanDirectEval;
    try {
      const fn = new Function("return 1");
      cachedCanDirectEval = fn() === 1;
    } catch {
      cachedCanDirectEval = false;
    }
    return cachedCanDirectEval;
  }

  function hasChromeApi(path) {
    let cur = global.chrome;
    for (let i = 0; i < path.length; i++) {
      if (!cur || !cur[path[i]]) return false;
      cur = cur[path[i]];
    }
    return true;
  }

  function normalizeOriginPattern(rawUrl) {
    try {
      const u = new URL(String(rawUrl || "").trim());
      if (u.protocol !== "https:") return null;
      return `${u.origin}/*`;
    } catch {
      return null;
    }
  }

  // ---------- Optional Permission Helpers (Chrome MV3 User-Confirmed Permissions) ----------
  function hasOptionalPermissionsApi() {
    return hasChromeApi(["permissions", "contains"]) && hasChromeApi(["permissions", "request"]);
  }

  function containsPermission(req) {
    if (!hasOptionalPermissionsApi()) return Promise.resolve(false);
    return new Promise((resolve) => {
      try {
        global.chrome.permissions.contains(req, (granted) => resolve(Boolean(granted)));
      } catch {
        resolve(false);
      }
    });
  }

  function requestPermission(req) {
    if (!hasOptionalPermissionsApi()) return Promise.resolve(false);
    return new Promise((resolve) => {
      try {
        global.chrome.permissions.request(req, (granted) => resolve(Boolean(granted)));
      } catch {
        resolve(false);
      }
    });
  }

  function removePermission(req) {
    if (!hasChromeApi(["permissions", "remove"])) return Promise.resolve(false);
    return new Promise((resolve) => {
      try {
        global.chrome.permissions.remove(req, (removed) => resolve(Boolean(removed)));
      } catch {
        resolve(false);
      }
    });
  }

  function getAllPermissions() {
    if (!hasChromeApi(["permissions", "getAll"])) {
      return Promise.resolve({ permissions: [], origins: [] });
    }
    return new Promise((resolve) => {
      try {
        global.chrome.permissions.getAll((res) => resolve(res || { permissions: [], origins: [] }));
      } catch {
        resolve({ permissions: [], origins: [] });
      }
    });
  }

  function notifyPermissionRequired(info) {
    if (typeof permissionRequestHandler === "function") {
      try {
        permissionRequestHandler(info);
      } catch {}
    }
  }

  // ---------- Host Capabilities (Shared by Direct Shadow DOM & MV3 Sandbox RPC) ----------
  function queryHostHistory(query, maxResults) {
    const q = typeof query === "string" ? query.trim() : "";
    const limit = Math.max(1, Math.min(100, parseInt(maxResults, 10) || 25));

    if (hasChromeApi(["history", "search"])) {
      return new Promise((resolve) => {
        try {
          global.chrome.history.search({ text: q, maxResults: limit }, (results) => {
            const items = (results || []).map((r) => ({
              title: r.title || r.url || "",
              url: r.url || "",
              lastVisitTime: r.lastVisitTime || 0
            }));
            resolve({ source: "chrome", items });
          });
        } catch {
          resolve({ source: "chrome", items: [] });
        }
      });
    }

    const all = WC.storage && WC.storage.loadLocalHistory ? WC.storage.loadLocalHistory() : [];
    const lower = q.toLowerCase();
    const filtered = lower
      ? all.filter(
          (it) =>
            (it.title || "").toLowerCase().includes(lower) ||
            (it.url || "").toLowerCase().includes(lower)
        )
      : all;

    return Promise.resolve({
      source: "local",
      items: filtered.slice(0, limit).map((it) => ({
        title: it.title || it.url || "",
        url: it.url || "",
        lastVisitTime: it.lastVisitTime || 0
      }))
    });
  }

  async function hostReadClipboard() {
    // 1. Try modern Clipboard API first
    if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.readText) {
      try {
        return await global.navigator.clipboard.readText();
      } catch {}
    }
    // 2. Reliable fallback in Chrome MV3 Extensions with "clipboardRead" when focus is inside sandbox iframe
    if (typeof document !== "undefined" && document.body) {
      const prevActive = document.activeElement;
      const ta = document.createElement("textarea");
      ta.setAttribute("aria-hidden", "true");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      ta.style.top = "0";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      let pasted = "";
      let ok = false;
      try {
        ok = document.execCommand("paste");
        pasted = ta.value || "";
      } catch {}
      ta.remove();
      if (prevActive && typeof prevActive.focus === "function") {
        try {
          prevActive.focus();
        } catch {}
      }
      if (ok) return pasted;
    }
    throw new Error("無法讀取剪貼簿：請確認已點擊元件按鈕觸發，且擴充套件具備 clipboardRead 權限。");
  }

  async function hostWriteClipboard(text) {
    const str = String(text ?? "");
    if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
      try {
        await global.navigator.clipboard.writeText(str);
        return true;
      } catch {}
    }
    if (typeof document !== "undefined" && document.body) {
      const prevActive = document.activeElement;
      const ta = document.createElement("textarea");
      ta.value = str;
      ta.setAttribute("aria-hidden", "true");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {}
      ta.remove();
      if (prevActive && typeof prevActive.focus === "function") {
        try {
          prevActive.focus();
        } catch {}
      }
      if (ok) return true;
    }
    return false;
  }

  function hostNotify(title, message) {
    const t = String(title || "WidgetCraft");
    const m = String(message || "");

    if (hasChromeApi(["notifications", "create"])) {
      return new Promise((resolve) => {
        try {
          global.chrome.notifications.create(
            {
              type: "basic",
              iconUrl: "icons/icon128.png",
              title: t,
              message: m
            },
            () => resolve(true)
          );
        } catch {
          resolve(false);
        }
      });
    }

    if (typeof toastNotifier === "function") {
      toastNotifier(m ? `${t}：${m}` : t, "info");
      return Promise.resolve(true);
    }
    return Promise.resolve(false);
  }

  function hostGetBookmarks(query, maxResults) {
    const q = typeof query === "string" ? query.trim() : "";
    const limit = Math.max(1, Math.min(200, parseInt(maxResults, 10) || 60));

    if (!hasChromeApi(["bookmarks"])) return Promise.resolve([]);
    return new Promise((resolve) => {
      try {
        const done = (nodes) => {
          const items = (nodes || [])
            .filter((n) => n && n.url)
            .slice(0, limit)
            .map((n) => ({ id: n.id, title: n.title || n.url, url: n.url }));
          resolve(items);
        };
        if (q && typeof global.chrome.bookmarks.search === "function") {
          global.chrome.bookmarks.search(q, done);
        } else if (typeof global.chrome.bookmarks.getRecent === "function") {
          global.chrome.bookmarks.getRecent(limit, done);
        } else {
          resolve([]);
        }
      } catch {
        resolve([]);
      }
    });
  }

  function hostGetTopSites() {
    if (!hasChromeApi(["topSites", "get"])) return Promise.resolve([]);
    return new Promise((resolve) => {
      try {
        global.chrome.topSites.get((sites) => {
          resolve((sites || []).map((s) => ({ title: s.title || s.url, url: s.url })));
        });
      } catch {
        resolve([]);
      }
    });
  }

  function hostGetTabs() {
    if (!hasChromeApi(["tabs", "query"])) return Promise.resolve([]);
    return new Promise((resolve) => {
      try {
        global.chrome.tabs.query({ currentWindow: true }, (tabs) => {
          resolve(
            (tabs || []).map((t) => ({
              id: t.id,
              title: t.title || t.url || "",
              url: t.url || "",
              active: Boolean(t.active),
              pinned: Boolean(t.pinned),
              windowId: t.windowId
            }))
          );
        });
      } catch {
        resolve([]);
      }
    });
  }

  function hostActivateTab(tabId) {
    if (!hasChromeApi(["tabs", "update"]) || typeof tabId !== "number") {
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      try {
        global.chrome.tabs.update(tabId, { active: true }, () => resolve(true));
      } catch {
        resolve(false);
      }
    });
  }

  function hostGetRecentlyClosed(maxResults) {
    const limit = Math.max(1, Math.min(25, parseInt(maxResults, 10) || 12));
    if (!hasChromeApi(["sessions", "getRecentlyClosed"])) return Promise.resolve([]);
    return new Promise((resolve) => {
      try {
        global.chrome.sessions.getRecentlyClosed({ maxResults: limit }, (sessions) => {
          const out = [];
          (sessions || []).forEach((s) => {
            if (s.tab) {
              out.push({
                sessionId: s.tab.sessionId,
                title: s.tab.title || s.tab.url || "",
                url: s.tab.url || "",
                lastModified: (s.lastModified || 0) * 1000
              });
            }
          });
          resolve(out);
        });
      } catch {
        resolve([]);
      }
    });
  }

  function hostRestoreSession(sessionId) {
    if (!hasChromeApi(["sessions", "restore"]) || !sessionId) {
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      try {
        global.chrome.sessions.restore(String(sessionId), () => resolve(true));
      } catch {
        resolve(false);
      }
    });
  }

  async function hostGetDownloads(maxResults) {
    const limit = Math.max(1, Math.min(50, parseInt(maxResults, 10) || 15));
    if (!hasOptionalPermissionsApi()) return [];

    const granted = await containsPermission({ permissions: ["downloads"] });
    if (!granted) {
      notifyPermissionRequired({ kind: "downloads", label: "下載紀錄 (downloads)" });
      throw new Error("PERMISSION_REQUIRED:downloads");
    }

    if (!hasChromeApi(["downloads", "search"])) return [];
    return new Promise((resolve) => {
      try {
        global.chrome.downloads.search(
          { limit, orderBy: ["-startTime"] },
          (items) => {
            resolve(
              (items || []).map((d) => ({
                id: d.id,
                filename: d.filename || "",
                url: d.finalUrl || d.url || "",
                state: d.state || "",
                endTime: d.endTime || d.startTime || ""
              }))
            );
          }
        );
      } catch {
        resolve([]);
      }
    });
  }

  async function hostFetch(url, mode) {
    const originPattern = normalizeOriginPattern(url);
    if (!originPattern) {
      throw new Error("僅允許請求有效的 https:// 網址。");
    }

    // In Chrome MV3 extension mode, require explicit user-confirmed host permission per origin
    if (hasOptionalPermissionsApi()) {
      const granted = await containsPermission({ origins: [originPattern] });
      if (!granted) {
        notifyPermissionRequired({ kind: "origin", origin: originPattern, label: originPattern.replace(/\/\*$/, "") });
        throw new Error("PERMISSION_REQUIRED:" + originPattern);
      }
    }

    const res = await global.fetch(String(url));
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return mode === "json" ? res.json() : res.text();
  }

  function hostOpenUrl(rawUrl, options) {
    const trimmed = String(rawUrl || "").trim();
    if (!/^(https?|chrome|edge):\/\//i.test(trimmed)) {
      return Promise.reject(new Error("僅允許開啟 http(s)://、chrome:// 或 edge:// 網址。"));
    }
    const opts = options && typeof options === "object" ? options : {};
    const newTab = typeof opts.newTab === "boolean" ? opts.newTab : getOpenLinksInNewTab();

    if (opts.recordHistory !== false && opts.title && WC.storage && WC.storage.recordLocalHistory) {
      WC.storage.recordLocalHistory(String(opts.title), trimmed);
    }

    if (WC.widgets && typeof WC.widgets.navigateToUrl === "function") {
      WC.widgets.navigateToUrl(trimmed, { newTab });
      return Promise.resolve(true);
    }

    if (newTab) {
      global.open(trimmed, "_blank", "noopener,noreferrer");
    } else {
      global.location.href = trimmed;
    }
    return Promise.resolve(true);
  }

  function dispatchHostCall(method, args) {
    const a = Array.isArray(args) ? args : [];
    switch (method) {
      case "openUrl":
        return hostOpenUrl(a[0], a[1]);
      case "getHistory":
        return queryHostHistory(a[0], a[1]);
      case "clearLocalHistory":
        if (WC.storage && WC.storage.clearLocalHistory) WC.storage.clearLocalHistory();
        return Promise.resolve(true);
      case "readClipboard":
        return hostReadClipboard();
      case "writeClipboard":
        return hostWriteClipboard(a[0]);
      case "notify":
        return hostNotify(a[0], a[1]);
      case "getBookmarks":
        return hostGetBookmarks(a[0], a[1]);
      case "getTopSites":
        return hostGetTopSites();
      case "getTabs":
        return hostGetTabs();
      case "activateTab":
        return hostActivateTab(a[0]);
      case "getRecentlyClosed":
        return hostGetRecentlyClosed(a[0]);
      case "restoreSession":
        return hostRestoreSession(a[0]);
      case "getDownloads":
        return hostGetDownloads(a[0]);
      case "fetchText":
        return hostFetch(a[0], "text");
      case "fetchJson":
        return hostFetch(a[0], "json");
      default:
        return Promise.reject(new Error("Unsupported host method: " + method));
    }
  }

  function createDirectHostApi(shadowHost) {
    return {
      prefersNewTab: () => getOpenLinksInNewTab(),
      openUrl: (url, opts) => dispatchHostCall("openUrl", [url, opts]),
      getHistory: (q, max) => dispatchHostCall("getHistory", [q, max]),
      clearLocalHistory: () => dispatchHostCall("clearLocalHistory", []),
      readClipboard: () => dispatchHostCall("readClipboard", []),
      writeClipboard: (text) => dispatchHostCall("writeClipboard", [text]),
      notify: (title, msg) => dispatchHostCall("notify", [title, msg]),
      getBookmarks: (q, max) => dispatchHostCall("getBookmarks", [q, max]),
      getTopSites: () => dispatchHostCall("getTopSites", []),
      getTabs: () => dispatchHostCall("getTabs", []),
      activateTab: (tabId) => dispatchHostCall("activateTab", [tabId]),
      getRecentlyClosed: (max) => dispatchHostCall("getRecentlyClosed", [max]),
      restoreSession: (sessionId) => dispatchHostCall("restoreSession", [sessionId]),
      getDownloads: (max) => dispatchHostCall("getDownloads", [max]),
      fetchText: (url) => dispatchHostCall("fetchText", [url]),
      fetchJson: (url) => dispatchHostCall("fetchJson", [url]),
      onHistoryChange(callback) {
        if (typeof callback !== "function" || typeof global.addEventListener !== "function") {
          return () => {};
        }
        const handler = () => {
          if (shadowHost && !shadowHost.isConnected) {
            global.removeEventListener("wc-history-updated", handler);
            return;
          }
          try {
            callback();
          } catch {}
        };
        global.addEventListener("wc-history-updated", handler);
        return () => global.removeEventListener("wc-history-updated", handler);
      }
    };
  }

  function getActiveColorScheme() {
    if (typeof global.getComputedStyle !== "function" || typeof document === "undefined") {
      return "dark";
    }
    const scheme = global.getComputedStyle(document.documentElement).colorScheme || "dark";
    return scheme.includes("light") && !scheme.includes("dark") ? "light" : "dark";
  }

  function collectThemeTokens() {
    const out = {};
    if (typeof global.getComputedStyle !== "function" || typeof document === "undefined") {
      return out;
    }
    const cs = global.getComputedStyle(document.documentElement);
    FORWARDED_TOKENS.forEach((prop) => {
      const val = cs.getPropertyValue(prop).trim();
      if (val) out[prop] = val;
    });
    return out;
  }

  function pruneDisconnectedFrames() {
    activeFrames.forEach((entry, token) => {
      if (!entry.iframe || !entry.iframe.isConnected) {
        activeFrames.delete(token);
      }
    });
  }

  function syncThemeTokens() {
    pruneDisconnectedFrames();
    const tokens = collectThemeTokens();
    const colorScheme = getActiveColorScheme();
    const openLinksInNewTab = getOpenLinksInNewTab();
    activeFrames.forEach((entry) => {
      if (entry.iframe) {
        entry.iframe.style.colorScheme = colorScheme;
      }
      if (entry.iframe && entry.iframe.contentWindow) {
        try {
          entry.iframe.contentWindow.postMessage({ type: "wc-tokens", tokens, colorScheme, openLinksInNewTab }, "*");
        } catch {}
      }
    });
  }

  function broadcastHistoryUpdate() {
    pruneDisconnectedFrames();
    activeFrames.forEach((entry) => {
      if (entry.iframe && entry.iframe.contentWindow) {
        try {
          entry.iframe.contentWindow.postMessage({ type: "wc-history-updated" }, "*");
        } catch {}
      }
    });
  }

  function ensureBridgeListener() {
    if (bridgeListenerBound || typeof global.addEventListener !== "function") return;
    bridgeListenerBound = true;

    global.addEventListener("wc-history-updated", broadcastHistoryUpdate);

    global.addEventListener("message", (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;

      if (msg.type === "wc-sandbox-ready") {
        pruneDisconnectedFrames();
        activeFrames.forEach((entry) => {
          if (!entry.mounted && entry.iframe.contentWindow === event.source) {
            entry.sendMount();
          }
        });
        return;
      }

      if (msg.type === "wc-storage-sync" && msg.token) {
        const entry = activeFrames.get(msg.token);
        if (!entry || entry.iframe.contentWindow !== event.source) return;
        if (!entry.previewMode) {
          WC.storage.writeWidgetStorageData(entry.widgetId, msg.data);
        }
        return;
      }

      if (msg.type === "wc-host-call" && msg.token && msg.reqId) {
        const entry = activeFrames.get(msg.token);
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

        dispatchHostCall(msg.method, msg.args).then(
          (res) => reply(res, null),
          (err) => reply(null, err && err.message ? err.message : String(err))
        );
        return;
      }

      if (msg.type === "wc-error" && msg.token) {
        const entry = activeFrames.get(msg.token);
        if (!entry || entry.iframe.contentWindow !== event.source) return;
        if (typeof entry.onError === "function") {
          entry.onError(msg.error);
        }
      }
    });
  }

  // ---------- Shareable Widget Parsing & Validation ----------
  function stripCodeTagWrapper(code, tagName) {
    if (typeof code !== "string") return "";
    const trimmed = code.trim();
    const re = new RegExp("^<" + tagName + "[^>]*>([\\s\\S]*?)<\\/" + tagName + ">$", "i");
    const m = trimmed.match(re);
    return m ? m[1].trim() : trimmed;
  }

  function repairLooseJson(str) {
    let out = "";
    let inString = false;
    let escaped = false;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (inString) {
        if (escaped) {
          out += ch;
          escaped = false;
        } else if (ch === "\\") {
          out += ch;
          escaped = true;
        } else if (ch === '"') {
          out += ch;
          inString = false;
        } else if (ch === "\n") {
          out += "\\n";
        } else if (ch === "\r") {
          // skip raw CR inside string
        } else if (ch === "\t") {
          out += "\\t";
        } else {
          out += ch;
        }
      } else {
        if (ch === '"') inString = true;
        out += ch;
      }
    }
    return out.replace(/,\s*([}\]])/g, "$1");
  }

  function tryParseJson(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) return { ok: false, error: "內容為空。" };
    try {
      return { ok: true, value: JSON.parse(trimmed) };
    } catch (firstErr) {
      try {
        return { ok: true, value: JSON.parse(repairLooseJson(trimmed)) };
      } catch {}
      const firstBrace = trimmed.indexOf("{");
      const lastBrace = trimmed.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        const slice = trimmed.slice(firstBrace, lastBrace + 1);
        try {
          return { ok: true, value: JSON.parse(slice) };
        } catch {}
        try {
          return { ok: true, value: JSON.parse(repairLooseJson(slice)) };
        } catch {}
      }
      return { ok: false, error: firstErr.message };
    }
  }

  function parseFencedBlocksFormat(raw) {
    const blocks = [];
    const fenceRe = /```([a-zA-Z0-9_-]*)[ \t]*\r?\n([\s\S]*?)```/g;
    let match;
    while ((match = fenceRe.exec(raw)) !== null) {
      blocks.push({
        lang: (match[1] || "").trim().toLowerCase(),
        content: match[2]
      });
    }
    if (blocks.length === 0) return null;

    if (blocks.length === 1 && (blocks[0].lang === "json" || blocks[0].lang === "" || blocks[0].lang === "meta")) {
      const parsed = tryParseJson(blocks[0].content);
      if (parsed.ok && parsed.value && parsed.value.widgetType === "custom-script") {
        return parsed.value;
      }
    }

    let metaObj = null;
    let html = "";
    let css = "";
    let js = "";
    let hasCodeBlock = false;

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if ((b.lang === "meta" || b.lang === "json") && !metaObj) {
        const parsed = tryParseJson(b.content);
        if (parsed.ok && parsed.value && typeof parsed.value === "object") {
          if (parsed.value.widgetType === "custom-script" && typeof parsed.value.html === "string") {
            return parsed.value;
          }
          metaObj = parsed.value.meta && typeof parsed.value.meta === "object" ? parsed.value.meta : parsed.value;
        }
      } else if (b.lang === "html" || b.lang === "htm") {
        html = b.content.trim();
        hasCodeBlock = true;
      } else if (b.lang === "css") {
        css = stripCodeTagWrapper(b.content, "style");
        hasCodeBlock = true;
      } else if (b.lang === "js" || b.lang === "javascript") {
        js = stripCodeTagWrapper(b.content, "script");
        hasCodeBlock = true;
      }
    }

    if (!hasCodeBlock && !metaObj) return null;

    const m = metaObj || {};
    const ds = m.defaultSize || { w: m.w, h: m.h };
    return {
      widgetType: "custom-script",
      meta: {
        name: typeof m.name === "string" && m.name.trim() ? m.name.trim() : "AI 自訂微元件",
        author: typeof m.author === "string" && m.author.trim() ? m.author.trim() : "AI",
        version: typeof m.version === "string" && m.version.trim() ? m.version.trim() : "1.0",
        defaultSize: {
          w: parseInt(ds && ds.w, 10) || 3,
          h: parseInt(ds && ds.h, 10) || 4
        }
      },
      html,
      css,
      js
    };
  }

  function validateShareableWidget(input) {
    let pkg = input;
    if (typeof input === "string") {
      const fenced = parseFencedBlocksFormat(input);
      if (fenced) {
        pkg = fenced;
      } else {
        const parsed = tryParseJson(input);
        if (!parsed.ok) {
          return {
            valid: false,
            error: "格式解析失敗（支援標準 .widget.json 或 AI 的四段程式碼區塊）：" + parsed.error
          };
        }
        pkg = parsed.value;
      }
    }

    if (!pkg || typeof pkg !== "object" || Array.isArray(pkg)) {
      return { valid: false, error: "微元件內容必須為物件結構。" };
    }

    if (pkg.widgetType !== "custom-script") {
      return { valid: false, error: 'widgetType 必須為 "custom-script"。' };
    }

    if (!pkg.meta || typeof pkg.meta !== "object") {
      return { valid: false, error: "缺少 meta 欄位。" };
    }

    const name = typeof pkg.meta.name === "string" && pkg.meta.name.trim() ? pkg.meta.name.trim() : "";
    if (!name) {
      return { valid: false, error: "meta.name 不可為空。" };
    }

    const author = typeof pkg.meta.author === "string" ? pkg.meta.author.trim() : "Anonymous";
    const version = typeof pkg.meta.version === "string" && pkg.meta.version.trim() ? pkg.meta.version.trim() : "1.0";

    const ds = pkg.meta.defaultSize || { w: pkg.meta.w, h: pkg.meta.h };
    const w = Math.max(1, Math.min(20, parseInt(ds && ds.w, 10) || 3));
    const h = Math.max(1, Math.min(12, parseInt(ds && ds.h, 10) || 3));

    const html = typeof pkg.html === "string" ? pkg.html : "";
    const css = stripCodeTagWrapper(typeof pkg.css === "string" ? pkg.css : "", "style");
    const js = stripCodeTagWrapper(typeof pkg.js === "string" ? pkg.js : "", "script");

    if (js.trim()) {
      if (/^\s*(import|export)\s+/m.test(js)) {
        return {
          valid: false,
          error: "JS 不可使用 ES Module 的 import / export 語法，請改為純原生 JS。"
        };
      }
      if (canUseDirectEval()) {
        try {
          new Function("root", "storage", "host", js);
        } catch (syntaxErr) {
          return {
            valid: false,
            error: "JS 語法錯誤：" + syntaxErr.message
          };
        }
      }
    }

    return {
      valid: true,
      package: {
        widgetType: "custom-script",
        meta: {
          name,
          author,
          version,
          defaultSize: { w, h }
        },
        html,
        css,
        js
      }
    };
  }

  function toShareablePackage(widget) {
    const pkg = widget.package || {};
    const meta = pkg.meta || {};
    return {
      widgetType: "custom-script",
      meta: {
        name: meta.name || "未命名微元件",
        author: meta.author || "YourName",
        version: meta.version || "1.0",
        defaultSize: {
          w: widget.w || (meta.defaultSize && meta.defaultSize.w) || 3,
          h: widget.h || (meta.defaultSize && meta.defaultSize.h) || 3
        }
      },
      html: typeof pkg.html === "string" ? pkg.html : "",
      css: typeof pkg.css === "string" ? pkg.css : "",
      js: typeof pkg.js === "string" ? pkg.js : ""
    };
  }

  function getWidgetFilename(pkg) {
    const rawName = (pkg && pkg.meta && pkg.meta.name) || "widget";
    const safe = rawName
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fff-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return (safe || "widget") + ".widget.json";
  }

  function mountViaSandboxIframe(container, pkg, widgetId, opts) {
    ensureBridgeListener();
    pruneDisconnectedFrames();

    const token = WC.storage.generateId("sbx");
    const colorScheme = getActiveColorScheme();
    const iframe = document.createElement("iframe");
    iframe.className = "sandbox-iframe";
    iframe.style.colorScheme = colorScheme;
    iframe.setAttribute("allowtransparency", "true");
    iframe.src = "sandbox.html?scheme=" + encodeURIComponent(colorScheme);
    iframe.setAttribute("title", (pkg.meta && pkg.meta.name) || "Micro-Widget Sandbox");

    const entry = {
      token,
      iframe,
      widgetId,
      previewMode: Boolean(opts.previewMode),
      onError: opts.onError || null,
      mounted: false,
      sendMount() {
        if (entry.mounted || !iframe.contentWindow) return;
        entry.mounted = true;
        const initialStorage = entry.previewMode
          ? {}
          : WC.storage.readWidgetStorageData(widgetId);
        const liveScheme = getActiveColorScheme();
        iframe.style.colorScheme = liveScheme;
        iframe.contentWindow.postMessage(
          {
            type: "wc-mount",
            token,
            pkg,
            initialStorage,
            tokens: collectThemeTokens(),
            colorScheme: liveScheme,
            openLinksInNewTab: getOpenLinksInNewTab(),
            suppressInlineError: typeof opts.onError === "function"
          },
          "*"
        );
      }
    };

    activeFrames.set(token, entry);
    iframe.addEventListener("load", () => entry.sendMount());
    container.innerHTML = "";
    container.appendChild(iframe);
    return { ok: true, mode: "mv3-sandbox" };
  }

  function mountMicroWidget(container, pkg, widgetId, options) {
    const opts = options || {};

    if (!canUseDirectEval()) {
      return mountViaSandboxIframe(container, pkg, widgetId, opts);
    }

    container.innerHTML = "";

    const hostEl = document.createElement("div");
    hostEl.className = "sandbox-host";
    container.appendChild(hostEl);

    const shadow = hostEl.attachShadow({ mode: "open" });

    const styleEl = document.createElement("style");
    styleEl.textContent = `:host { display: block; width: 100%; height: 100%; overflow: hidden; background: transparent; color: var(--color-ink); }\n` + (pkg.css || "");
    shadow.appendChild(styleEl);

    const wrapper = document.createElement("div");
    wrapper.style.width = "100%";
    wrapper.style.height = "100%";
    wrapper.innerHTML = pkg.html || "";
    shadow.appendChild(wrapper);

    const storageApi = opts.previewMode
      ? createMemoryStorage()
      : WC.storage.createWidgetStorage(widgetId);

    const hostApi = createDirectHostApi(hostEl);

    const jsCode = (pkg.js || "").trim();
    if (!jsCode) {
      return { ok: true, mode: "direct-shadow" };
    }

    try {
      const runner = new Function("root", "storage", "host", jsCode);
      runner(shadow, storageApi, hostApi);
      return { ok: true, mode: "direct-shadow" };
    } catch (err) {
      const msg = err && err.stack ? err.message : String(err);
      if (typeof opts.onError === "function") {
        opts.onError(msg);
      } else {
        const errBox = document.createElement("div");
        errBox.className = "sandbox-error";
        errBox.textContent = "微元件執行錯誤：\n" + msg;
        container.innerHTML = "";
        container.appendChild(errBox);
      }
      return { ok: false, error: msg, mode: "direct-shadow" };
    }
  }

  function createMemoryStorage() {
    const mem = Object.create(null);
    return {
      get(k, def) {
        return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : def;
      },
      set(k, v) {
        mem[k] = v;
      },
      remove(k) {
        delete mem[k];
      },
      clear() {
        Object.keys(mem).forEach((k) => delete mem[k]);
      }
    };
  }

  WC.sandbox = {
    canUseDirectEval,
    getOpenLinksInNewTab,
    queryHostHistory,
    dispatchHostCall,
    syncThemeTokens,
    validateShareableWidget,
    toShareablePackage,
    getWidgetFilename,
    mountMicroWidget,
    setPermissionHandler(fn) {
      permissionRequestHandler = fn;
    },
    setToastNotifier(fn) {
      toastNotifier = fn;
    },
    setLinkTargetGetter(fn) {
      linkTargetGetter = typeof fn === "function" ? fn : null;
    },
    permissions: {
      isSupported: hasOptionalPermissionsApi,
      normalizeOriginPattern,
      contains: containsPermission,
      request: requestPermission,
      remove: removePermission,
      getAll: getAllPermissions
    }
  };
})(window);
