/* ==========================================================================
   WidgetCraft — Shadow DOM Micro-Widget Sandbox Engine & Shareable Format
   Supports both direct Shadow DOM (file:// / web) and MV3 sandbox.html bridge
   (Chrome / Edge Extension CSP-compliant execution).
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  let cachedCanDirectEval = null;
  const activeFrames = new Map();
  let bridgeListenerBound = false;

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

  function pruneDisconnectedFrames() {
    activeFrames.forEach((entry, token) => {
      if (!entry.iframe || !entry.iframe.isConnected) {
        activeFrames.delete(token);
      }
    });
  }

  function ensureBridgeListener() {
    if (bridgeListenerBound || typeof global.addEventListener !== "function") return;
    bridgeListenerBound = true;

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

      if (msg.type === "wc-error" && msg.token) {
        const entry = activeFrames.get(msg.token);
        if (!entry || entry.iframe.contentWindow !== event.source) return;
        if (typeof entry.onError === "function") {
          entry.onError(msg.error);
        }
      }
    });
  }

  function validateShareableWidget(input) {
    let pkg = input;
    if (typeof input === "string") {
      try {
        pkg = JSON.parse(input);
      } catch (err) {
        return { valid: false, error: "JSON 語法解析失敗：" + err.message };
      }
    }

    if (!pkg || typeof pkg !== "object" || Array.isArray(pkg)) {
      return { valid: false, error: "微元件 JSON 必須為物件結構。" };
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

    const ds = pkg.meta.defaultSize || {};
    const w = Math.max(1, Math.min(20, parseInt(ds.w, 10) || 3));
    const h = Math.max(1, Math.min(12, parseInt(ds.h, 10) || 3));

    const html = typeof pkg.html === "string" ? pkg.html : "";
    const css = typeof pkg.css === "string" ? pkg.css : "";
    const js = typeof pkg.js === "string" ? pkg.js : "";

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
    const iframe = document.createElement("iframe");
    iframe.className = "sandbox-iframe";
    iframe.src = "sandbox.html";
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
        iframe.contentWindow.postMessage(
          {
            type: "wc-mount",
            token,
            pkg,
            initialStorage,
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

  /**
   * Mounts a custom micro-widget inside a fresh Shadow DOM container.
   * Automatically uses MV3 sandbox.html bridge when CSP blocks direct new Function.
   */
  function mountMicroWidget(container, pkg, widgetId, options) {
    const opts = options || {};

    if (!canUseDirectEval()) {
      return mountViaSandboxIframe(container, pkg, widgetId, opts);
    }

    container.innerHTML = "";

    const host = document.createElement("div");
    host.className = "sandbox-host";
    container.appendChild(host);

    const shadow = host.attachShadow({ mode: "open" });

    const styleEl = document.createElement("style");
    styleEl.textContent = `:host { display: block; width: 100%; height: 100%; overflow: hidden; }\n` + (pkg.css || "");
    shadow.appendChild(styleEl);

    const wrapper = document.createElement("div");
    wrapper.style.width = "100%";
    wrapper.style.height = "100%";
    wrapper.innerHTML = pkg.html || "";
    shadow.appendChild(wrapper);

    const storageApi = opts.previewMode
      ? createMemoryStorage()
      : WC.storage.createWidgetStorage(widgetId);

    const jsCode = (pkg.js || "").trim();
    if (!jsCode) {
      return { ok: true, mode: "direct-shadow" };
    }

    try {
      const runner = new Function("root", "storage", jsCode);
      runner(shadow, storageApi);
      return { ok: true, mode: "direct-shadow" };
    } catch (err) {
      const msg = (err && err.stack) ? err.message : String(err);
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
    validateShareableWidget,
    toShareablePackage,
    getWidgetFilename,
    mountMicroWidget
  };
})(window);
