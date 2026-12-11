/* ==========================================================================
   WidgetCraft — MV3 Sandboxed Iframe Runner (Shadow DOM + Storage Sync)
   Runs inside sandbox.html when loaded as a Chrome/Edge MV3 Extension.
   ========================================================================== */

(function () {
  const mountEl = document.getElementById("mount");
  let activeToken = null;

  function createSyncedStorage(initialData, token) {
    let data = initialData && typeof initialData === "object"
      ? JSON.parse(JSON.stringify(initialData))
      : {};

    function notifyParent() {
      try {
        window.parent.postMessage(
          { type: "wc-storage-sync", token, data: JSON.parse(JSON.stringify(data)) },
          "*"
        );
      } catch {}
    }

    return {
      get(prop, defaultValue) {
        return Object.prototype.hasOwnProperty.call(data, prop) ? data[prop] : defaultValue;
      },
      set(prop, value) {
        data[prop] = value;
        notifyParent();
      },
      remove(prop) {
        delete data[prop];
        notifyParent();
      },
      clear() {
        data = {};
        notifyParent();
      }
    };
  }

  function mountWidget(msg) {
    activeToken = msg.token;
    const pkg = msg.pkg || {};
    const suppressInlineError = Boolean(msg.suppressInlineError);

    mountEl.innerHTML = "";
    const host = document.createElement("div");
    host.className = "sandbox-host";
    mountEl.appendChild(host);

    const shadow = host.attachShadow({ mode: "open" });

    const styleEl = document.createElement("style");
    styleEl.textContent =
      `:host { display: block; width: 100%; height: 100%; overflow: hidden; }\n` +
      (pkg.css || "");
    shadow.appendChild(styleEl);

    const wrapper = document.createElement("div");
    wrapper.style.width = "100%";
    wrapper.style.height = "100%";
    wrapper.innerHTML = pkg.html || "";
    shadow.appendChild(wrapper);

    const storageApi = createSyncedStorage(msg.initialStorage, activeToken);
    const jsCode = (pkg.js || "").trim();
    if (!jsCode) return;

    try {
      const runner = new Function("root", "storage", jsCode);
      runner(shadow, storageApi);
    } catch (err) {
      const errMsg = err && err.message ? err.message : String(err);
      try {
        window.parent.postMessage(
          { type: "wc-error", token: activeToken, error: errMsg },
          "*"
        );
      } catch {}
      if (!suppressInlineError) {
        const errBox = document.createElement("div");
        errBox.className = "sandbox-error";
        errBox.textContent = "微元件執行錯誤：\n" + errMsg;
        mountEl.innerHTML = "";
        mountEl.appendChild(errBox);
      }
    }
  }

  window.addEventListener("message", (event) => {
    const msg = event.data;
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "wc-mount") {
      mountWidget(msg);
    }
  });

  // Notify parent that the sandbox frame is ready to receive widget code
  try {
    window.parent.postMessage({ type: "wc-sandbox-ready" }, "*");
  } catch {}
})();
