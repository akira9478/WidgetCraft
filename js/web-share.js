/* ==========================================================================
   WidgetCraft — Isolated Web / GitHub Pages Hash-Link Widget Sharing Module
   Strictly inactive in Chrome/Edge Extension (chrome-extension:) and file://.
   Encodes/decodes a single Shareable Widget via URL #wc-widget= hash
   (deflate-raw + base64url, Vue SFC Playground style) with opaque-origin
   <iframe sandbox="allow-scripts"> preview isolation for XSS safety.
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

  // Expose codec on namespace for testing / inspection
  const WC = (global.WidgetCraft = global.WidgetCraft || {});
  WC.webShare = {
    HASH_PREFIX,
    encodeWidgetToHash,
    decodeWidgetFromHash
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

  function getActiveColorScheme() {
    try {
      const s = global.getComputedStyle(document.documentElement).colorScheme || "dark";
      return s.includes("light") && !s.includes("dark") ? "light" : "dark";
    } catch {
      return "dark";
    }
  }

  function collectPreviewTokens() {
    const props = [
      "--color-paper", "--color-paper-2", "--color-paper-3", "--color-paper-hover",
      "--color-ink", "--color-ink-2", "--color-muted", "--color-muted-2",
      "--color-rule", "--color-rule-2", "--color-accent", "--color-accent-hover",
      "--color-accent-ink", "--color-accent-2", "--color-accent-2-ink",
      "--color-focus", "--color-error", "--color-error-ink", "--color-success",
      "--font-body", "--font-outlier"
    ];
    const out = {};
    try {
      const cs = global.getComputedStyle(document.documentElement);
      props.forEach((p) => {
        const v = cs.getPropertyValue(p).trim();
        if (v) out[p] = v;
      });
    } catch {}
    return out;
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

  // ---------- 2. Opaque-Origin Shared Widget Preview Drawer (XSS-Safe Inspection) ----------
  let activePreviewDrawer = null;
  let activePreviewToken = null;
  let activePreviewIframe = null;
  let previewMessageBound = false;

  function ensurePreviewMessageBridge() {
    if (previewMessageBound) return;
    previewMessageBound = true;
    global.addEventListener("message", (event) => {
      if (!activePreviewIframe || event.source !== activePreviewIframe.contentWindow) return;
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "wc-sandbox-ready" && activePreviewDrawer && activePreviewDrawer._sendMount) {
        activePreviewDrawer._sendMount();
      } else if (msg.type === "wc-host-call" && msg.reqId && activePreviewIframe.contentWindow) {
        activePreviewIframe.contentWindow.postMessage(
          { type: "wc-host-reply", reqId: msg.reqId, error: "隔離預覽模式不開放主頁權限（請先檢視原始碼並安裝後使用）" },
          "*"
        );
      } else if (msg.type === "wc-error" && msg.token === activePreviewToken) {
        const errBox = document.getElementById("webshare-preview-error");
        if (errBox) {
          errBox.textContent = "預覽執行錯誤：" + msg.error;
          errBox.classList.remove("hidden");
        }
      }
    });
  }

  function closeSharedPreviewDrawer(clearHash) {
    if (activePreviewDrawer) {
      activePreviewDrawer.remove();
      activePreviewDrawer = null;
      activePreviewIframe = null;
      activePreviewToken = null;
    }
    if (clearHash && global.location.hash.startsWith(HASH_PREFIX)) {
      try {
        global.history.replaceState(null, "", global.location.pathname + global.location.search);
      } catch {}
    }
  }

  function openSharedWidgetDrawer(pkg) {
    closeSharedPreviewDrawer(false);
    ensurePreviewMessageBridge();

    const meta = pkg.meta || {};
    const ds = meta.defaultSize || { w: 3, h: 4 };
    const pxW = Math.min(380, ds.w * 72 + (ds.w - 1) * 8);
    const pxH = Math.min(420, ds.h * 72 + (ds.h - 1) * 8);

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
    badge.textContent = `隔離預覽 ${ds.w}×${ds.h}`;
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
    note.textContent = `來自網址分享的微元件（作者：${meta.author || "Anonymous"}，版本：v${meta.version || "1.0"}）。預覽在無權限的隔離沙盒中運行，不會存取你的本機資料；確認程式碼無誤後再複製 JSON、下載或安裝。`;
    body.appendChild(note);

    // Opaque-origin sandboxed live preview (<iframe sandbox="allow-scripts"> without allow-same-origin)
    const stage = document.createElement("div");
    stage.className = "preview-stage webshare-stage";
    const frameBox = document.createElement("div");
    frameBox.className = "preview-frame";
    frameBox.style.width = pxW + "px";
    frameBox.style.height = pxH + "px";

    const scheme = getActiveColorScheme();
    const iframe = document.createElement("iframe");
    iframe.className = "sandbox-iframe";
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.setAttribute("allowtransparency", "true");
    iframe.style.colorScheme = scheme;
    iframe.src = "sandbox.html?scheme=" + encodeURIComponent(scheme);
    iframe.setAttribute("title", "分享微元件隔離預覽");

    activePreviewToken = "webshare-" + Date.now().toString(36);
    activePreviewIframe = iframe;
    let mounted = false;
    const sendMount = () => {
      if (mounted || !iframe.contentWindow) return;
      mounted = true;
      iframe.contentWindow.postMessage(
        {
          type: "wc-mount",
          token: activePreviewToken,
          pkg,
          initialStorage: {},
          tokens: collectPreviewTokens(),
          colorScheme: getActiveColorScheme(),
          suppressInlineError: true
        },
        "*"
      );
    };
    backdrop._sendMount = sendMount;
    iframe.addEventListener("load", sendMount);

    frameBox.appendChild(iframe);
    stage.appendChild(frameBox);
    body.appendChild(stage);

    const errBox = document.createElement("div");
    errBox.id = "webshare-preview-error";
    errBox.className = "preview-error hidden";
    body.appendChild(errBox);

    // Read-only Source Code Inspector (HTML / CSS / JS)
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

    // Footer actions: Download .widget.json, Copy JSON, Install to Demo Workspace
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
