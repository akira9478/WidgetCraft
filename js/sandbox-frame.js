/* ==========================================================================
   WidgetCraft — MV3 Sandboxed Iframe Runner (Shadow DOM + Storage, Theme & Full Host RPC)
   Runs inside sandbox.html when loaded as a Chrome/Edge MV3 Extension.
   ========================================================================== */

(function () {
  const mountEl = document.getElementById("mount");
  let activeToken = null;
  let reqSeq = 0;
  const pendingCalls = new Map();
  const historyListeners = new Set();
  let hostOpenLinksInNewTab = false;

  // Sync initial color-scheme immediately from URL query to prevent any white iframe flash in Chromium
  try {
    const initialScheme = new URLSearchParams(window.location.search).get("scheme");
    if (initialScheme === "light" || initialScheme === "dark") {
      document.documentElement.style.colorScheme = initialScheme;
    }
  } catch {}

  function applyTokens(tokens, colorScheme) {
    const rootStyle = document.documentElement.style;
    if (colorScheme === "light" || colorScheme === "dark") {
      rootStyle.colorScheme = colorScheme;
    }
    if (!tokens || typeof tokens !== "object") return;
    Object.keys(tokens).forEach((prop) => {
      if (prop.startsWith("--") && typeof tokens[prop] === "string") {
        rootStyle.setProperty(prop, tokens[prop]);
      }
    });
  }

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

  function createBridgedHostApi(token) {
    function callHost(method, args) {
      return new Promise((resolve, reject) => {
        const reqId = "rpc-" + ++reqSeq;
        pendingCalls.set(reqId, { resolve, reject });
        try {
          window.parent.postMessage(
            { type: "wc-host-call", token, reqId, method, args: args || [] },
            "*"
          );
        } catch (err) {
          pendingCalls.delete(reqId);
          reject(err);
        }
      });
    }

    return {
      prefersNewTab: () => Boolean(hostOpenLinksInNewTab),
      openUrl: (url, opts) => callHost("openUrl", [url, opts || {}]),
      getHistory: (query, maxResults) => callHost("getHistory", [query || "", maxResults || 25]),
      clearLocalHistory: () => callHost("clearLocalHistory", []),
      readClipboard: () => callHost("readClipboard", []),
      writeClipboard: (text) => callHost("writeClipboard", [text ?? ""]),
      notify: (title, message) => callHost("notify", [title || "WidgetCraft", message || ""]),
      getBookmarks: (query, maxResults) => callHost("getBookmarks", [query || "", maxResults || 30]),
      getTopSites: () => callHost("getTopSites", []),
      getTabs: () => callHost("getTabs", []),
      activateTab: (tabId) => callHost("activateTab", [tabId]),
      getRecentlyClosed: (maxResults) => callHost("getRecentlyClosed", [maxResults || 12]),
      restoreSession: (sessionId) => callHost("restoreSession", [sessionId]),
      getDownloads: (maxResults) => callHost("getDownloads", [maxResults || 15]),
      fetchText: (url) => callHost("fetchText", [url]),
      fetchJson: (url) => callHost("fetchJson", [url]),
      onHistoryChange(callback) {
        if (typeof callback !== "function") return () => {};
        historyListeners.add(callback);
        return () => historyListeners.delete(callback);
      }
    };
  }

  function mountWidget(msg) {
    activeToken = msg.token;
    historyListeners.clear();
    if (typeof msg.openLinksInNewTab === "boolean") {
      hostOpenLinksInNewTab = msg.openLinksInNewTab;
    }
    applyTokens(msg.tokens, msg.colorScheme);

    const pkg = msg.pkg || {};
    const suppressInlineError = Boolean(msg.suppressInlineError);

    mountEl.innerHTML = "";
    const hostEl = document.createElement("div");
    hostEl.className = "sandbox-host";
    mountEl.appendChild(hostEl);

    const shadow = hostEl.attachShadow({ mode: "open" });

    const styleEl = document.createElement("style");
    styleEl.textContent =
      `:host { display: block; width: 100%; height: 100%; overflow: hidden; background: transparent; color: var(--color-ink); }\n` +
      (pkg.css || "");
    shadow.appendChild(styleEl);

    const wrapper = document.createElement("div");
    wrapper.style.width = "100%";
    wrapper.style.height = "100%";
    wrapper.innerHTML = pkg.html || "";
    shadow.appendChild(wrapper);

    const storageApi = createSyncedStorage(msg.initialStorage, activeToken);
    const hostApi = createBridgedHostApi(activeToken);
    const jsCode = (pkg.js || "").trim();
    if (!jsCode) return;

    try {
      const runner = new Function("root", "storage", "host", jsCode);
      runner(shadow, storageApi, hostApi);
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
    } else if (msg.type === "wc-tokens") {
      if (typeof msg.openLinksInNewTab === "boolean") {
        hostOpenLinksInNewTab = msg.openLinksInNewTab;
      }
      applyTokens(msg.tokens, msg.colorScheme);
    } else if (msg.type === "wc-history-updated") {
      historyListeners.forEach((cb) => {
        try {
          cb();
        } catch {}
      });
    } else if (msg.type === "wc-host-reply" && msg.reqId) {
      const pending = pendingCalls.get(msg.reqId);
      if (!pending) return;
      pendingCalls.delete(msg.reqId);
      if (msg.error) pending.reject(new Error(msg.error));
      else pending.resolve(msg.result);
    }
  });

  try {
    window.parent.postMessage({ type: "wc-sandbox-ready" }, "*");
  } catch {}
})();
