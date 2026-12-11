/* ==========================================================================
   WidgetCraft — Built-in Widgets (Search, Clock, Album, Shortcut)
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

  function extractDomain(urlStr) {
    try {
      return new URL(urlStr).hostname;
    } catch {
      return "";
    }
  }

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
    btnAi.textContent = "✦ AI";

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
        input.placeholder = cfg.placeholder || "在 Google 上搜尋...";
        submitBtn.textContent = "搜尋";
      } else {
        const providerName = AI_PROVIDERS[aiProvider].name;
        input.placeholder = `向 ${providerName} 提問...`;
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

  function renderClockWidget(container, widget) {
    const cfg = widget.config || {};
    const wrap = document.createElement("div");
    wrap.className = "w-clock";

    if (cfg.label) {
      const labelEl = document.createElement("div");
      labelEl.className = "clock-label";
      labelEl.textContent = cfg.label;
      wrap.appendChild(labelEl);
    }

    const timeEl = document.createElement("div");
    timeEl.className = "clock-time";
    wrap.appendChild(timeEl);

    const dateEl = document.createElement("div");
    dateEl.className = "clock-date";
    if (cfg.showDate === false) dateEl.classList.add("hidden");
    wrap.appendChild(dateEl);

    const weekdays = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];

    function tick() {
      if (!wrap.isConnected) {
        clearInterval(timer);
        return;
      }
      const now = new Date();
      let h = now.getHours();
      let ampm = "";
      if (cfg.use24h === false) {
        ampm = h >= 12 ? "PM" : "AM";
        h = h % 12 || 12;
      }
      const hh = String(h).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const ss = String(now.getSeconds()).padStart(2, "0");

      timeEl.innerHTML =
        `${hh}:${mm}` +
        (cfg.showSeconds !== false ? `<span class="clock-sec">:${ss}</span>` : "") +
        (ampm ? `<span class="clock-ampm">${ampm}</span>` : "");

      if (cfg.showDate !== false) {
        const y = now.getFullYear();
        const m = now.getMonth() + 1;
        const d = now.getDate();
        const wd = weekdays[now.getDay()];
        dateEl.textContent = `${y} 年 ${m} 月 ${d} 日 · ${wd}`;
      }
    }

    container.appendChild(wrap);
    const timer = setInterval(tick, 1000);
    tick();
  }

  function renderAlbumWidget(container, widget) {
    const cfg = widget.config || {};
    const slides =
      Array.isArray(cfg.slides) && cfg.slides.length > 0
        ? cfg.slides
        : WC.defaults.DEFAULT_ALBUM_SLIDES;
    const intervalMs = Math.max(2, parseInt(cfg.intervalSec, 10) || 7) * 1000;

    const wrap = document.createElement("div");
    wrap.className = "w-album";

    const imgEls = slides.map((s, idx) => {
      const img = document.createElement("img");
      img.className = "album-slide" + (idx === 0 ? " active" : "");
      img.src = s.url;
      img.alt = s.title || "Album Slide";
      img.loading = "lazy";
      img.addEventListener("error", () => {
        img.src = WC.defaults.DEFAULT_ALBUM_SLIDES[idx % WC.defaults.DEFAULT_ALBUM_SLIDES.length].url;
      });
      wrap.appendChild(img);
      return img;
    });

    const grad = document.createElement("div");
    grad.className = "album-gradient";
    wrap.appendChild(grad);

    const footer = document.createElement("div");
    footer.className = "album-footer";

    const caption = document.createElement("div");
    caption.className = "album-caption";
    caption.textContent = slides[0].title || "";

    const controls = document.createElement("div");
    controls.className = "album-controls";

    const dotsWrap = document.createElement("div");
    dotsWrap.className = "album-dots";
    const dotEls = slides.map((_, idx) => {
      const d = document.createElement("span");
      d.className = "album-dot" + (idx === 0 ? " active" : "");
      dotsWrap.appendChild(d);
      return d;
    });

    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "album-nav-btn";
    prevBtn.title = "上一張";
    prevBtn.textContent = "‹";

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "album-nav-btn";
    nextBtn.title = "下一張";
    nextBtn.textContent = "›";

    controls.appendChild(dotsWrap);
    if (slides.length > 1) {
      controls.appendChild(prevBtn);
      controls.appendChild(nextBtn);
    }

    footer.appendChild(caption);
    footer.appendChild(controls);
    wrap.appendChild(footer);
    container.appendChild(wrap);

    let current = 0;

    function go(nextIdx) {
      if (slides.length <= 1) return;
      imgEls[current].classList.remove("active");
      dotEls[current].classList.remove("active");
      current = (nextIdx + slides.length) % slides.length;
      imgEls[current].classList.add("active");
      dotEls[current].classList.add("active");
      caption.textContent = slides[current].title || "";
    }

    prevBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      go(current - 1);
      resetTimer();
    });

    nextBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      go(current + 1);
      resetTimer();
    });

    let timer = null;
    function resetTimer() {
      if (timer) clearInterval(timer);
      if (slides.length > 1) {
        timer = setInterval(() => {
          if (!wrap.isConnected) {
            clearInterval(timer);
            return;
          }
          go(current + 1);
        }, intervalMs);
      }
    }
    resetTimer();
  }

  function renderShortcutWidget(container, widget) {
    const cfg = widget.config || {};
    const href = safeHttpUrl(cfg.url);
    const label = cfg.label || extractDomain(href) || "捷徑";
    const fallbackIcon = (cfg.icon && cfg.icon.trim()) || label.slice(0, 1).toUpperCase();

    const a = document.createElement("a");
    a.className = "w-shortcut";
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.title = `${label}\n${href}`;

    const iconWrap = document.createElement("div");
    iconWrap.className = "shortcut-icon-wrap";
    iconWrap.style.setProperty("--shortcut-color", cfg.color || "#3b72f6");

    const domain = extractDomain(href);
    if (cfg.useFavicon !== false && domain) {
      const img = document.createElement("img");
      img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
      img.alt = "";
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
      case "clock":
        renderClockWidget(container, widget);
        break;
      case "album":
        renderAlbumWidget(container, widget);
        break;
      case "shortcut":
        renderShortcutWidget(container, widget);
        break;
      case "custom-script":
        WC.sandbox.mountMicroWidget(container, widget.package || {}, widget.id);
        break;
      default:
        container.textContent = "Unknown widget type: " + widget.type;
    }
  }

  function getWidgetDisplayTitle(widget) {
    switch (widget.type) {
      case "search":
        return "Google / AI 搜尋列";
      case "clock":
        return (widget.config && widget.config.label) || "時鐘";
      case "album":
        return "相簿輪播";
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
    renderWidgetContent,
    getWidgetDisplayTitle
  };
})(window);
