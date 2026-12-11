/* ==========================================================================
   WidgetCraft — Shadow DOM Micro-Widget Sandbox Engine & Shareable Format
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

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

  /**
   * Mounts a custom micro-widget inside a fresh Shadow DOM container.
   * @param {HTMLElement} container - Target DOM node to mount into
   * @param {Object} pkg - Shareable widget package { meta, html, css, js }
   * @param {string} widgetId - Unique widget instance ID for isolated storage
   * @param {Object} [options] - Optional { previewMode: boolean, onError: fn }
   */
  function mountMicroWidget(container, pkg, widgetId, options) {
    const opts = options || {};
    container.innerHTML = "";

    const host = document.createElement("div");
    host.className = "sandbox-host";
    container.appendChild(host);

    const shadow = host.attachShadow({ mode: "open" });

    // Base isolation reset inside Shadow DOM so widget fills its grid box cleanly
    const styleEl = document.createElement("style");
    styleEl.textContent = `:host { display: block; width: 100%; height: 100%; overflow: hidden; }\n` + (pkg.css || "");
    shadow.appendChild(styleEl);

    const wrapper = document.createElement("div");
    wrapper.style.width = "100%";
    wrapper.style.height = "100%";
    wrapper.innerHTML = pkg.html || "";
    shadow.appendChild(wrapper);

    // Build isolated storage (ephemeral in-memory for live preview if requested)
    const storageApi = opts.previewMode
      ? createMemoryStorage()
      : WC.storage.createWidgetStorage(widgetId);

    const jsCode = (pkg.js || "").trim();
    if (!jsCode) {
      return { ok: true };
    }

    try {
      const runner = new Function("root", "storage", jsCode);
      runner(shadow, storageApi);
      return { ok: true };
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
      return { ok: false, error: msg };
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
    validateShareableWidget,
    toShareablePackage,
    getWidgetFilename,
    mountMicroWidget
  };
})(window);
