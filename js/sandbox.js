/* ==========================================================================
   WidgetCraft — Shadow DOM Micro-Widget Sandbox Engine & Shareable Format
   Injects (root, storage, host) into custom micro-widgets.
   Supports direct Shadow DOM and MV3 sandbox.html postMessage bridge.
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  let cachedCanDirectEval = null;
  const activeFrames = new Map();
  let bridgeListenerBound = false;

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

  function hasChromeHistoryApi() {
    return Boolean(
      global.chrome &&
      global.chrome.history &&
      typeof global.chrome.history.search === "function"
    );
  }

  // Host capability implementation shared by direct Shadow DOM & MV3 iframe bridge
  function queryHostHistory(query, maxResults) {
    const q = typeof query === "string" ? query.trim() : "";
    const limit = Math.max(1, Math.min(100, parseInt(maxResults, 10) || 25));

    if (hasChromeHistoryApi()) {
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

  function createDirectHostApi(shadowHost) {
    return {
      getHistory(query, maxResults) {
        return queryHostHistory(query, maxResults);
      },
      clearLocalHistory() {
        if (WC.storage && WC.storage.clearLocalHistory) {
          WC.storage.clearLocalHistory();
        }
        return Promise.resolve(true);
      },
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
    activeFrames.forEach((entry) => {
      if (entry.iframe) {
        entry.iframe.style.colorScheme = colorScheme;
      }
      if (entry.iframe && entry.iframe.contentWindow) {
        try {
          entry.iframe.contentWindow.postMessage({ type: "wc-tokens", tokens, colorScheme }, "*");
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
        const args = Array.isArray(msg.args) ? msg.args : [];

        const reply = (result, error) => {
          if (!entry.iframe || !entry.iframe.contentWindow) return;
          try {
            entry.iframe.contentWindow.postMessage(
              { type: "wc-host-reply", token: msg.token, reqId: msg.reqId, result, error: error || null },
              "*"
            );
          } catch {}
        };

        if (msg.method === "getHistory") {
          queryHostHistory(args[0], args[1]).then((res) => reply(res), (err) => reply(null, String(err)));
        } else if (msg.method === "clearLocalHistory") {
          if (WC.storage && WC.storage.clearLocalHistory) {
            WC.storage.clearLocalHistory();
          }
          reply(true);
        } else {
          reply(null, "Unsupported host method: " + msg.method);
        }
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

  function stripCodeTagWrapper(code, tagName) {
    if (typeof code !== "string") return "";
    const trimmed = code.trim();
    const re = new RegExp("^<" + tagName + "[^>]*>([\\s\\S]*?)<\\/" + tagName + ">$", "i");
    const m = trimmed.match(re);
    return m ? m[1].trim() : trimmed;
  }

  // Safely escape raw newlines inside JSON string literals and strip trailing commas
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
      // Try repairing raw newlines / trailing commas
      try {
        return { ok: true, value: JSON.parse(repairLooseJson(trimmed)) };
      } catch {}
      // Try extracting outermost { ... } when surrounded by AI explanation text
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

  // Extract fenced blocks (```meta / ```json + ```html + ```css + ```js) generated by AI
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

    // Case 1: Single full Shareable Widget JSON wrapped inside ```json ... ```
    if (blocks.length === 1 && (blocks[0].lang === "json" || blocks[0].lang === "" || blocks[0].lang === "meta")) {
      const parsed = tryParseJson(blocks[0].content);
      if (parsed.ok && parsed.value && parsed.value.widgetType === "custom-script") {
        return parsed.value;
      }
    }

    // Case 2: Multi-block AI format (meta/json + html + css + js)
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
            error: "格式解析失敗（支援標準 JSON 或 AI 的 ```meta / ```html / ```css / ```js 四段格式）：" + parsed.error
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

    // Pre-validate JavaScript syntax when direct eval is available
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
    queryHostHistory,
    syncThemeTokens,
    validateShareableWidget,
    toShareablePackage,
    getWidgetFilename,
    mountMicroWidget
  };
})(window);
