/* ==========================================================================
   WidgetCraft — Core Widget Renderer (Unified Micro-Widget Architecture)
   Native host controls: ONLY search & shortcut.
   All other widgets (history, clock, album, calculator, notes, pomodoro,
   and user/AI widgets) run through the unified custom-script sandbox template.
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  const AI_PROVIDERS = {
    chatgpt: {
      name: "ChatGPT",
      buildUrl: (q) => "https://chatgpt.com/?q=" + encodeURIComponent(q)
    },
    perplexity: {
      name: "Perplexity",
      buildUrl: (q) => "https://www.perplexity.ai/search?q=" + encodeURIComponent(q)
    },
    claude: {
      name: "Claude",
      buildUrl: (q) => "https://claude.ai/new?q=" + encodeURIComponent(q)
    },
    gemini: {
      name: "Gemini",
      buildUrl: (q) => "https://gemini.google.com/app?q=" + encodeURIComponent(q)
    }
  };

  function safeHttpUrl(raw) {
    if (!raw || typeof raw !== "string") return "https://example.com";
    const trimmed = raw.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed)) return "https://" + trimmed;
    return "https://example.com";
  }

  function isBrowserInternalUrl(urlStr) {
    return typeof urlStr === "string" && /^(chrome|edge):\/\//i.test(urlStr.trim());
  }

  function safeShortcutUrl(raw) {
    if (!raw || typeof raw !== "string") return "https://example.com";
    const trimmed = raw.trim();
    if (/^(https?|chrome|edge):\/\//i.test(trimmed)) return trimmed;
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed)) return "https://" + trimmed;
    return "https://example.com";
  }

  function extractDomain(urlStr) {
    try {
      return new URL(urlStr).hostname;
    } catch {
      return "";
    }
  }

  // ---------- Native Primitive 1: Google / AI Dual-Mode Search Bar ----------
  function renderSearchWidget(container, widget, hooks) {
    const cfg = widget.config || {};
    let mode = cfg.mode === "ai" ? "ai" : "google";
    let aiProvider = AI_PROVIDERS[cfg.aiProvider] ? cfg.aiProvider : "chatgpt";

    const wrap = document.createElement("div");
    wrap.className = "w-search" + (mode === "ai" ? " ai-mode" : "");

    const switcher = document.createElement("div");
    switcher.className = "search-mode-switch";

    const btnGoogle = document.createElement("button");
    btnGoogle.type = "button";
    btnGoogle.className = "search-mode-btn" + (mode === "google" ? " active" : "");
    btnGoogle.dataset.mode = "google";
    btnGoogle.textContent = "Google";

    const btnAi = document.createElement("button");
    btnAi.type = "button";
    btnAi.className = "search-mode-btn" + (mode === "ai" ? " active" : "");
    btnAi.dataset.mode = "ai";
    btnAi.textContent = "AI 提問";

    switcher.appendChild(btnGoogle);
    switcher.appendChild(btnAi);

    const aiSelect = document.createElement("select");
    aiSelect.className = "search-ai-select" + (mode === "ai" ? "" : " hidden");
    aiSelect.setAttribute("aria-label", "選擇 AI 引擎");
    Object.keys(AI_PROVIDERS).forEach((key) => {
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = AI_PROVIDERS[key].name;
      if (key === aiProvider) opt.selected = true;
      aiSelect.appendChild(opt);
    });

    const form = document.createElement("form");
    form.className = "search-form";

    const input = document.createElement("input");
    input.type = "text";
    input.className = "search-input";
    input.setAttribute("aria-label", "搜尋或提問關鍵字");
    input.autocomplete = "off";

    const submitBtn = document.createElement("button");
    submitBtn.type = "submit";
    submitBtn.className = "search-submit";

    function updateModeUI() {
      wrap.classList.toggle("ai-mode", mode === "ai");
      btnGoogle.classList.toggle("active", mode === "google");
      btnAi.classList.toggle("active", mode === "ai");
      aiSelect.classList.toggle("hidden", mode !== "ai");
      if (mode === "google") {
        input.placeholder = cfg.placeholder || "在 Google 上搜尋";
        submitBtn.textContent = "搜尋";
      } else {
        const providerName = AI_PROVIDERS[aiProvider].name;
        input.placeholder = `向 ${providerName} 提問`;
        submitBtn.textContent = "提問";
      }
    }

    btnGoogle.addEventListener("click", () => {
      mode = "google";
      widget.config.mode = mode;
      updateModeUI();
      if (hooks && hooks.onMutate) hooks.onMutate();
      input.focus();
    });

    btnAi.addEventListener("click", () => {
      mode = "ai";
      widget.config.mode = mode;
      updateModeUI();
      if (hooks && hooks.onMutate) hooks.onMutate();
      input.focus();
    });

    aiSelect.addEventListener("change", () => {
      aiProvider = aiSelect.value;
      widget.config.aiProvider = aiProvider;
      updateModeUI();
      if (hooks && hooks.onMutate) hooks.onMutate();
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return;
      const targetUrl =
        mode === "google"
          ? "https://www.google.com/search?q=" + encodeURIComponent(q)
          : AI_PROVIDERS[aiProvider].buildUrl(q);

      const labelPrefix = mode === "google" ? "Google" : AI_PROVIDERS[aiProvider].name;
      if (WC.storage && WC.storage.recordLocalHistory) {
        WC.storage.recordLocalHistory(`${labelPrefix}：${q}`, targetUrl);
      }

      if (cfg.newTab !== false) {
        global.open(targetUrl, "_blank", "noopener,noreferrer");
      } else {
        global.location.href = targetUrl;
      }
    });

    form.appendChild(input);
    form.appendChild(submitBtn);
    wrap.appendChild(switcher);
    wrap.appendChild(aiSelect);
    wrap.appendChild(form);
    container.appendChild(wrap);
    updateModeUI();
  }

  // ---------- Native Primitive 2: Fixed URL Shortcut ----------
  function renderShortcutWidget(container, widget) {
    const cfg = widget.config || {};
    const href = safeShortcutUrl(cfg.url);
    const isInternal = isBrowserInternalUrl(href);
    const label = cfg.label || extractDomain(href) || "捷徑";
    const fallbackIcon = (cfg.icon && cfg.icon.trim()) || label.slice(0, 2).toUpperCase();

    const a = document.createElement("a");
    a.className = "w-shortcut";
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.title = `${label} (${href})`;

    a.addEventListener("click", (e) => {
      if (WC.storage && WC.storage.recordLocalHistory) {
        WC.storage.recordLocalHistory(label, href);
      }
      // Chromium blocks plain <a href="chrome://..."> clicks; open via chrome.tabs.create instead
      if (isInternal && global.chrome && global.chrome.tabs && typeof global.chrome.tabs.create === "function") {
        e.preventDefault();
        try {
          global.chrome.tabs.create({ url: href });
        } catch {}
      }
    });

    const iconWrap = document.createElement("div");
    iconWrap.className = "shortcut-icon-wrap";

    const domain = extractDomain(href);
    if (!isInternal && cfg.useFavicon !== false && domain) {
      const img = document.createElement("img");
      img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
      img.alt = "";
      img.width = 18;
      img.height = 18;
      img.addEventListener("error", () => {
        iconWrap.innerHTML = "";
        iconWrap.textContent = fallbackIcon;
      });
      iconWrap.appendChild(img);
    } else {
      iconWrap.textContent = fallbackIcon;
    }

    const labelEl = document.createElement("span");
    labelEl.className = "shortcut-label";
    labelEl.textContent = label;

    a.appendChild(iconWrap);
    a.appendChild(labelEl);
    container.appendChild(a);
  }

  function renderWidgetContent(container, widget, hooks) {
    container.innerHTML = "";
    switch (widget.type) {
      case "search":
        renderSearchWidget(container, widget, hooks);
        break;
      case "shortcut":
        renderShortcutWidget(container, widget);
        break;
      case "custom-script":
        WC.sandbox.mountMicroWidget(container, widget.package || {}, widget.id);
        break;
      default:
        container.textContent = "未知元件類型：" + widget.type;
    }
  }

  function getWidgetDisplayTitle(widget) {
    switch (widget.type) {
      case "search":
        return "Google / AI 搜尋列";
      case "shortcut":
        return (widget.config && widget.config.label) || "網址捷徑";
      case "custom-script":
        return (widget.package && widget.package.meta && widget.package.meta.name) || "自訂微元件";
      default:
        return "元件";
    }
  }

  WC.widgets = {
    AI_PROVIDERS,
    safeHttpUrl,
    safeShortcutUrl,
    renderWidgetContent,
    getWidgetDisplayTitle
  };
})(window);
