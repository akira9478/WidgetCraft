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

  const KNOWN_SITE_LABELS = {
    "github.com": "GitHub",
    "gitlab.com": "GitLab",
    "youtube.com": "YouTube",
    "youtu.be": "YouTube",
    "music.youtube.com": "YT Music",
    "google.com": "Google",
    "mail.google.com": "Gmail",
    "gmail.com": "Gmail",
    "drive.google.com": "Google Drive",
    "docs.google.com": "Google Docs",
    "sheets.google.com": "Google Sheets",
    "slides.google.com": "Google Slides",
    "calendar.google.com": "Calendar",
    "maps.google.com": "Google Maps",
    "translate.google.com": "Google 翻譯",
    "gemini.google.com": "Gemini",
    "chatgpt.com": "ChatGPT",
    "chat.openai.com": "ChatGPT",
    "claude.ai": "Claude",
    "perplexity.ai": "Perplexity",
    "notion.so": "Notion",
    "notion.site": "Notion",
    "figma.com": "Figma",
    "x.com": "X",
    "twitter.com": "X",
    "reddit.com": "Reddit",
    "linkedin.com": "LinkedIn",
    "stackoverflow.com": "StackOverflow",
    "npmjs.com": "npm",
    "developer.mozilla.org": "MDN",
    "wikipedia.org": "Wikipedia",
    "spotify.com": "Spotify",
    "open.spotify.com": "Spotify",
    "netflix.com": "Netflix",
    "twitch.tv": "Twitch",
    "discord.com": "Discord",
    "slack.com": "Slack",
    "linear.app": "Linear",
    "vercel.com": "Vercel",
    "cloudflare.com": "Cloudflare",
    "dash.cloudflare.com": "Cloudflare",
    "bilibili.com": "Bilibili",
    "bahamut.com.tw": "巴哈姆特",
    "gamer.com.tw": "巴哈姆特",
    "ptt.cc": "PTT",
    "facebook.com": "Facebook",
    "instagram.com": "Instagram",
    "threads.net": "Threads",
    "line.me": "LINE",
    "hackmd.io": "HackMD"
  };

  const INTERNAL_PAGE_LABELS = {
    extensions: "擴充功能",
    settings: "瀏覽器設定",
    bookmarks: "書籤管理",
    history: "歷史紀錄",
    downloads: "下載紀錄",
    flags: "實驗功能",
    apps: "應用程式",
    version: "版本資訊",
    newtab: "新分頁"
  };

  const BARE_DOMAIN_TLDS = new Set([
    "com", "org", "net", "io", "dev", "app", "ai", "co", "edu", "gov",
    "tw", "jp", "uk", "de", "cn", "hk", "sg", "kr", "us", "ca", "au", "fr", "nl", "eu",
    "me", "tv", "gg", "so", "to", "cc", "xyz", "site", "tech", "cloud",
    "info", "biz", "sh", "ly", "page", "news", "blog", "store", "shop",
    "pro", "live", "wiki", "be", "fm", "im", "is", "it", "in", "my", "id", "vn", "th"
  ]);

  function extractDomain(urlStr) {
    try {
      return new URL(urlStr).hostname;
    } catch {
      return "";
    }
  }

  function stripTrailingUrlPunctuation(raw) {
    let s = String(raw || "").trim();
    if (!s) return "";
    if (s.startsWith("<") && s.endsWith(">")) {
      s = s.slice(1, -1).trim();
    }
    return s.replace(/[.,;:'"!?]+$/, "");
  }

  function isLikelyBareWebUrl(str) {
    if (!str || /\s/.test(str)) return false;
    if (/^[a-zA-Z]:[\\/]/.test(str) || str.startsWith("/") || str.startsWith(".")) return false;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(str)) return false;

    const hostMatch = str.match(/^([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*)(?::(\d{1,5}))?(?:[/?#].*)?$/);
    if (!hostMatch) return false;
    const host = hostMatch[1].toLowerCase();
    const port = hostMatch[2];

    if (host === "localhost") {
      return Boolean(port || str.includes("/"));
    }

    const parts = host.split(".");
    if (parts.length < 2) return false;
    if (parts.some((p) => !p || p.startsWith("-") || p.endsWith("-"))) return false;

    const tld = parts[parts.length - 1];
    if (host.startsWith("www.") && /^[a-z]{2,}$/.test(tld)) return true;
    return BARE_DOMAIN_TLDS.has(tld);
  }

  function parseShortcutUrlCandidate(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed || trimmed.length > 2048) return null;

    // Markdown link: [Title](https://example.com)
    const mdMatch = trimmed.match(/^\[([^\]]{1,160})\]\(\s*([^\s)]+)\s*\)$/);
    if (mdMatch) {
      const inner = parseShortcutUrlCandidate(mdMatch[2]);
      if (!inner) return null;
      const mdTitle = mdMatch[1].trim();
      return { url: inner.url, label: mdTitle || inner.label };
    }

    const cleaned = stripTrailingUrlPunctuation(trimmed);
    if (!cleaned || /\s/.test(cleaned)) return null;

    let candidateUrl = "";
    if (/^(https?|chrome|edge):\/\//i.test(cleaned)) {
      candidateUrl = cleaned;
    } else if (isLikelyBareWebUrl(cleaned)) {
      const isLocal = /^localhost(?::\d+)?(?:[/?#]|$)/i.test(cleaned);
      candidateUrl = (isLocal ? "http://" : "https://") + cleaned;
    } else {
      return null;
    }

    try {
      const parsed = new URL(candidateUrl);
      const proto = parsed.protocol.toLowerCase();
      if (proto !== "http:" && proto !== "https:" && proto !== "chrome:" && proto !== "edge:") {
        return null;
      }
      if (!parsed.hostname) return null;
      if ((proto === "http:" || proto === "https:") && parsed.hostname !== "localhost" && !parsed.hostname.includes(".")) {
        return null;
      }
      return { url: parsed.href, label: "" };
    } catch {
      return null;
    }
  }

  function normalizeExplicitTitle(title, urlStr) {
    const clean = String(title || "").replace(/\s+/g, " ").trim();
    if (!clean) return "";
    // Ignore when title is literally the URL itself
    const normalizedClean = clean.replace(/\/+$/, "").toLowerCase();
    const normalizedUrl = String(urlStr || "").replace(/\/+$/, "").toLowerCase();
    if (normalizedClean === normalizedUrl || normalizedClean === normalizedUrl.replace(/^https?:\/\//, "")) {
      return "";
    }
    return clean.slice(0, 48);
  }

  function inferShortcutLabel(urlStr, explicitTitle) {
    const cleanExplicit = normalizeExplicitTitle(explicitTitle, urlStr);
    if (cleanExplicit) return cleanExplicit;

    try {
      const parsed = new URL(urlStr);
      const proto = parsed.protocol.toLowerCase();
      const host = parsed.hostname.toLowerCase();

      if (proto === "chrome:" || proto === "edge:") {
        return INTERNAL_PAGE_LABELS[host] || host.charAt(0).toUpperCase() + host.slice(1);
      }

      const bareHost = host.replace(/^www\./, "");
      if (KNOWN_SITE_LABELS[bareHost]) return KNOWN_SITE_LABELS[bareHost];

      // Match known root domains (e.g. zh.wikipedia.org -> Wikipedia)
      const parts = bareHost.split(".");
      if (parts.length >= 2) {
        const lastTwo = parts.slice(-2).join(".");
        const lastThree = parts.length >= 3 ? parts.slice(-3).join(".") : "";
        if (lastThree && KNOWN_SITE_LABELS[lastThree]) return KNOWN_SITE_LABELS[lastThree];
        if (KNOWN_SITE_LABELS[lastTwo]) return KNOWN_SITE_LABELS[lastTwo];
      }

      if (bareHost === "localhost") {
        return parsed.port ? `localhost:${parsed.port}` : "localhost";
      }

      // Extract primary readable brand segment from domain
      let core = parts[0];
      if (parts.length >= 3) {
        const secondLast = parts[parts.length - 2];
        const isTwoPartTld = /^(com|org|net|edu|gov|co|ne|or|ac)$/.test(secondLast) && parts[parts.length - 1].length === 2;
        const brandIdx = isTwoPartTld ? parts.length - 3 : parts.length - 2;
        const sub = parts[0];
        if (brandIdx >= 0 && parts[brandIdx]) {
          const brand = parts[brandIdx];
          core = sub && !/^(m|mobile|web|app|www\d*)$/.test(sub) && sub !== brand ? `${brand} ${sub}` : brand;
        }
      }

      return core
        .split(/[-_\s]+/)
        .filter(Boolean)
        .map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1))
        .join(" ")
        .slice(0, 28) || bareHost || "捷徑";
    } catch {
      return "捷徑";
    }
  }

  function inferShortcutIcon(label, urlStr) {
    const text = String(label || "").trim();
    const cleaned = text.replace(/[^a-zA-Z0-9\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, "");
    if (cleaned) {
      return cleaned.slice(0, 2).toUpperCase();
    }
    const domain = extractDomain(urlStr).replace(/^www\./, "");
    if (domain) {
      return domain.slice(0, 2).toUpperCase();
    }
    return "LK";
  }

  function resolveShortcutMeta(urlStr, explicitTitle) {
    const safeUrl = safeShortcutUrl(urlStr);
    const cleanExplicit = normalizeExplicitTitle(explicitTitle, safeUrl);
    const label = inferShortcutLabel(safeUrl, cleanExplicit);
    const icon = inferShortcutIcon(label, safeUrl);
    return {
      url: safeUrl,
      label,
      icon,
      useFavicon: true,
      hasExplicitTitle: Boolean(cleanExplicit)
    };
  }

  function extractEntriesFromHtml(htmlText, allowLoose) {
    if (!htmlText || typeof htmlText !== "string" || !/<a\b/i.test(htmlText)) return [];
    try {
      const doc = new DOMParser().parseFromString(htmlText, "text/html");
      const anchors = Array.from(doc.querySelectorAll("a[href]"));
      if (anchors.length === 0) return [];

      if (!allowLoose) {
        const bodyText = (doc.body && doc.body.textContent ? doc.body.textContent : "").replace(/\s+/g, "");
        const anchorText = anchors.map((a) => (a.textContent || "").replace(/\s+/g, "")).join("");
        // Ignore rich prose paragraphs that merely contain inline links
        if (bodyText && anchorText && bodyText.length > anchorText.length + 12) {
          return [];
        }
      }

      const results = [];
      anchors.forEach((a) => {
        const href = a.getAttribute("href");
        const parsed = parseShortcutUrlCandidate(href);
        if (!parsed) return;
        const text = (a.textContent || a.getAttribute("title") || "").trim();
        results.push({ url: parsed.url, label: text || parsed.label });
      });
      return results;
    } catch {
      return [];
    }
  }

  function extractShortcutEntriesFromDataTransfer(dt) {
    if (!dt || typeof dt.getData !== "function") return [];

    const byUrl = new Map();
    const order = [];

    function register(url, label) {
      if (!url) return;
      const cleanLabel = normalizeExplicitTitle(label, url);
      if (!byUrl.has(url)) {
        byUrl.set(url, { url, label: cleanLabel });
        order.push(url);
      } else if (cleanLabel && !byUrl.get(url).label) {
        byUrl.get(url).label = cleanLabel;
      }
    }

    const mozUrl = dt.getData("text/x-moz-url") || "";
    const uriList = dt.getData("text/uri-list") || "";
    const htmlData = dt.getData("text/html") || "";
    const plain = dt.getData("text/plain") || "";
    const hasExplicitUriPayload = Boolean(mozUrl.trim() || uriList.trim());

    // 1. text/x-moz-url (pairs of lines: URL then Title — used by Chrome/Firefox bookmark & tab drags)
    if (mozUrl.trim()) {
      const lines = mozUrl.split(/\r?\n/);
      for (let i = 0; i < lines.length; i += 2) {
        const parsed = parseShortcutUrlCandidate(lines[i]);
        if (parsed) {
          register(parsed.url, lines[i + 1] || parsed.label);
        }
      }
    }

    // 2. text/html (often carries <a href="...">Page Title</a> when dragging links or copying rich links)
    if (htmlData.trim()) {
      extractEntriesFromHtml(htmlData, hasExplicitUriPayload).forEach((entry) => {
        register(entry.url, entry.label);
      });
    }

    // 3. text/uri-list (standard URI list; lines starting with # are comments)
    if (uriList.trim()) {
      uriList.split(/\r?\n/).forEach((line) => {
        const t = line.trim();
        if (!t || t.startsWith("#")) return;
        const parsed = parseShortcutUrlCandidate(t);
        if (parsed) register(parsed.url, parsed.label);
      });
    }

    // 4. text/plain (single URL, Markdown link, or multi-line list of URLs)
    if (plain.trim()) {
      const nonEmptyLines = plain
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (nonEmptyLines.length === 1) {
        const parsed = parseShortcutUrlCandidate(nonEmptyLines[0]);
        if (parsed) register(parsed.url, parsed.label);
      } else if (nonEmptyLines.length > 1 && nonEmptyLines.length <= 25) {
        // Only treat multi-line plain text as a URL batch if EVERY non-empty line is a valid URL/link
        const parsedLines = nonEmptyLines.map((line) => parseShortcutUrlCandidate(line));
        if (parsedLines.every(Boolean)) {
          parsedLines.forEach((p) => register(p.url, p.label));
        }
      }
    }

    return order.map((u) => byUrl.get(u));
  }

  function isLikelyUrlDataTransfer(dt) {
    if (!dt || !dt.types) return false;
    const types = Array.from(dt.types);
    if (types.includes("text/uri-list") || types.includes("text/x-moz-url")) {
      return true;
    }
    if (types.includes("Files")) {
      return false;
    }
    return types.includes("text/plain") || types.includes("text/html");
  }

  function resolveOpenInNewTab(cfg, globalOpenInNewTab) {
    const mode = cfg && cfg.openMode;
    if (mode === "new") return true;
    if (mode === "same") return false;
    if (mode === "inherit") return Boolean(globalOpenInNewTab);
    if (cfg && typeof cfg.newTab === "boolean") return cfg.newTab;
    return Boolean(globalOpenInNewTab);
  }

  function navigateToUrl(rawUrl, options) {
    const href = safeShortcutUrl(rawUrl);
    const opts = options || {};
    const openInNewTab = Boolean(opts.newTab);

    if (isBrowserInternalUrl(href)) {
      if (global.chrome && global.chrome.tabs) {
        if (openInNewTab && typeof global.chrome.tabs.create === "function") {
          try {
            global.chrome.tabs.create({ url: href });
            return true;
          } catch {}
        }
        if (!openInNewTab && typeof global.chrome.tabs.update === "function") {
          try {
            global.chrome.tabs.update({ url: href });
            return true;
          } catch {}
        }
        if (typeof global.chrome.tabs.create === "function") {
          try {
            global.chrome.tabs.create({ url: href });
            return true;
          } catch {}
        }
      }
      return false;
    }

    if (openInNewTab) {
      global.open(href, "_blank", "noopener,noreferrer");
    } else {
      global.location.href = href;
    }
    return true;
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

    let forceNewTabOnSubmit = false;

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey || e.shiftKey)) {
        forceNewTabOnSubmit = true;
      }
    });

    submitBtn.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
        forceNewTabOnSubmit = true;
      }
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = input.value.trim();
      const modifierNewTab = forceNewTabOnSubmit;
      forceNewTabOnSubmit = false;
      if (!q) return;
      const targetUrl =
        mode === "google"
          ? "https://www.google.com/search?q=" + encodeURIComponent(q)
          : AI_PROVIDERS[aiProvider].buildUrl(q);

      const labelPrefix = mode === "google" ? "Google" : AI_PROVIDERS[aiProvider].name;
      if (WC.storage && WC.storage.recordLocalHistory) {
        WC.storage.recordLocalHistory(`${labelPrefix}：${q}`, targetUrl);
      }

      const globalNewTab = hooks && typeof hooks.getOpenInNewTab === "function" ? hooks.getOpenInNewTab() : false;
      const shouldOpenNewTab = modifierNewTab || resolveOpenInNewTab(cfg, globalNewTab);
      navigateToUrl(targetUrl, { newTab: shouldOpenNewTab });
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
  function renderShortcutWidget(container, widget, hooks) {
    const cfg = widget.config || {};
    const href = safeShortcutUrl(cfg.url);
    const isInternal = isBrowserInternalUrl(href);
    const label = cfg.label || extractDomain(href) || "捷徑";
    const fallbackIcon = (cfg.icon && cfg.icon.trim()) || label.slice(0, 2).toUpperCase();
    const getGlobalNewTab = () =>
      Boolean(hooks && typeof hooks.getOpenInNewTab === "function" ? hooks.getOpenInNewTab() : false);
    const initialOpenInNewTab = resolveOpenInNewTab(cfg, getGlobalNewTab());

    const a = document.createElement("a");
    a.className = "w-shortcut";
    a.href = href;
    a.dataset.openMode = cfg.openMode === "same" || cfg.openMode === "new" ? cfg.openMode : "inherit";
    if (initialOpenInNewTab) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    a.draggable = false;
    a.title = `${label} (${href})`;

    a.addEventListener("click", (e) => {
      if (WC.storage && WC.storage.recordLocalHistory) {
        WC.storage.recordLocalHistory(label, href);
      }
      // Chromium blocks plain <a href="chrome://..."> clicks; route via chrome.tabs API
      if (isInternal && global.chrome && global.chrome.tabs) {
        e.preventDefault();
        const currentOpenInNewTab = resolveOpenInNewTab(cfg, getGlobalNewTab());
        const wantsNewTab = currentOpenInNewTab || e.ctrlKey || e.metaKey || e.shiftKey;
        navigateToUrl(href, { newTab: wantsNewTab });
      }
    });

    a.addEventListener("auxclick", (e) => {
      if (e.button !== 1) return;
      if (WC.storage && WC.storage.recordLocalHistory) {
        WC.storage.recordLocalHistory(label, href);
      }
      if (isInternal && global.chrome && global.chrome.tabs) {
        e.preventDefault();
        navigateToUrl(href, { newTab: true });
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
        renderShortcutWidget(container, widget, hooks);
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
    isBrowserInternalUrl,
    resolveOpenInNewTab,
    navigateToUrl,
    parseShortcutUrlCandidate,
    inferShortcutLabel,
    inferShortcutIcon,
    resolveShortcutMeta,
    extractShortcutEntriesFromDataTransfer,
    isLikelyUrlDataTransfer,
    renderWidgetContent,
    getWidgetDisplayTitle
  };
})(window);
