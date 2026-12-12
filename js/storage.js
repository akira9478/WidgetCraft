/* ==========================================================================
   WidgetCraft — LocalStorage Profile, Custom Library, History & 2D Collision
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  const PROFILE_KEY = "widgetcraft.profile.v1";
  const LIBRARY_KEY = "widgetcraft.library.v1";
  const LOCAL_HISTORY_KEY = "widgetcraft.history.v1";
  const WIDGET_STORE_PREFIX = "widgetcraft.wdata.";

  const VALID_PALETTES = new Set([
    "rim-night",
    "rim-station",
    "slate-pine",
    "furrow-paper",
    "stone-draft"
  ]);

  const ALLOWED_WIDGET_TYPES = new Set([
    "search",
    "shortcut",
    "history",
    "clock",
    "album",
    "custom-script"
  ]);

  function generateId(prefix) {
    return (prefix || "w") + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  }

  function rectsOverlap(a, b) {
    return !(
      a.x + a.w <= b.x ||
      b.x + b.w <= a.x ||
      a.y + a.h <= b.y ||
      b.y + b.h <= a.y
    );
  }

  function isPlacementValid(widgets, candidate, cols, rows, ignoreId) {
    if (candidate.x < 1 || candidate.y < 1 || candidate.w < 1 || candidate.h < 1) {
      return false;
    }
    if (candidate.x + candidate.w - 1 > cols) return false;
    if (rows && candidate.y + candidate.h - 1 > rows) return false;

    for (let i = 0; i < widgets.length; i++) {
      const other = widgets[i];
      if (ignoreId && other.id === ignoreId) continue;
      if (rectsOverlap(candidate, other)) return false;
    }
    return true;
  }

  function findFreeSlot(widgets, w, h, cols, rows) {
    const safeW = Math.max(1, Math.min(cols, w));
    const safeH = Math.max(1, Math.min(rows || 12, h));
    const maxRowScan = Math.max(rows || 10, 12);

    for (let y = 1; y <= maxRowScan - safeH + 1; y++) {
      for (let x = 1; x <= cols - safeW + 1; x++) {
        if (isPlacementValid(widgets, { x, y, w: safeW, h: safeH }, cols, maxRowScan)) {
          return { x, y };
        }
      }
    }

    let bottom = 1;
    widgets.forEach((item) => {
      bottom = Math.max(bottom, (item.y || 1) + (item.h || 1));
    });
    return { x: 1, y: bottom };
  }

  function migrateLegacyWidgetToOpenSource(copy) {
    if (!WC.defaults || typeof WC.defaults.getDefaultPackageById !== "function") {
      return copy;
    }
    const map = {
      clock: "lib-clock",
      album: "lib-album",
      history: "lib-history"
    };
    const libId = map[copy.type];
    if (!libId) {
      // Upgrade unmodified v2.0 WidgetCraft album / pomodoro to v2.1
      if (
        copy.type === "custom-script" &&
        copy.package &&
        copy.package.meta &&
        copy.package.meta.author === "WidgetCraft" &&
        copy.package.meta.version === "2.0"
      ) {
        const upgradeMap = {
          "相簿造景輪播": "lib-album",
          "專注計時器": "lib-pomodoro"
        };
        const targetLibId = upgradeMap[copy.package.meta.name];
        if (targetLibId) {
          const freshPkg = WC.defaults.getDefaultPackageById(targetLibId);
          if (freshPkg) {
            freshPkg.meta.defaultSize = { w: copy.w, h: copy.h };
            copy.package = freshPkg;
          }
        }
      }
      return copy;
    }

    const pkg = WC.defaults.getDefaultPackageById(libId);
    if (!pkg) return copy;
    pkg.meta.defaultSize = { w: copy.w, h: copy.h };

    // Preserve user settings inside the migrated widget's sandboxed storage
    const cfg = copy.config || {};
    if (copy.type === "album" && Array.isArray(cfg.slides) && cfg.slides.length > 0) {
      const existing = readWidgetStorageData(copy.id);
      if (!existing.slides) {
        existing.slides = cfg.slides;
        writeWidgetStorageData(copy.id, existing);
      }
    } else if (copy.type === "clock" && typeof cfg.use24h === "boolean") {
      const existing = readWidgetStorageData(copy.id);
      if (typeof existing.use24h !== "boolean") {
        existing.use24h = cfg.use24h;
        writeWidgetStorageData(copy.id, existing);
      }
    } else if (copy.type === "history" && cfg.maxItems) {
      const existing = readWidgetStorageData(copy.id);
      if (!existing.maxItems) {
        existing.maxItems = cfg.maxItems;
        writeWidgetStorageData(copy.id, existing);
      }
    }

    return {
      id: copy.id,
      type: "custom-script",
      x: copy.x,
      y: copy.y,
      w: copy.w,
      h: copy.h,
      package: pkg
    };
  }

  const MAX_PAGES = 12;

  function normalizeWidgetList(rawWidgets, cols, rowsMode) {
    const placed = [];
    const maxRows = typeof rowsMode === "number" ? rowsMode : 12;

    (Array.isArray(rawWidgets) ? rawWidgets : []).forEach((w) => {
      let copy = JSON.parse(JSON.stringify(w));
      copy.id = copy.id || generateId("w");
      copy.w = Math.max(1, Math.min(cols, parseInt(copy.w, 10) || 1));
      copy.h = Math.max(1, Math.min(12, parseInt(copy.h, 10) || 1));

      copy = migrateLegacyWidgetToOpenSource(copy);

      const hasCoords =
        Number.isInteger(Number(copy.x)) &&
        Number.isInteger(Number(copy.y)) &&
        Number(copy.x) >= 1 &&
        Number(copy.y) >= 1;

      if (hasCoords) {
        copy.x = Math.min(Math.max(1, parseInt(copy.x, 10)), cols - copy.w + 1);
        copy.y = Math.max(1, parseInt(copy.y, 10));
        if (!isPlacementValid(placed, copy, cols, null)) {
          const slot = findFreeSlot(placed, copy.w, copy.h, cols, maxRows);
          copy.x = slot.x;
          copy.y = slot.y;
        }
      } else {
        const slot = findFreeSlot(placed, copy.w, copy.h, cols, maxRows);
        copy.x = slot.x;
        copy.y = slot.y;
      }
      placed.push(copy);
    });

    return placed;
  }

  function sanitizePageName(name, fallback) {
    const clean = typeof name === "string" ? name.trim().slice(0, 20) : "";
    return clean || fallback || "主桌面";
  }

  function normalizeProfile(raw) {
    const settings = (raw && raw.settings) || {};
    const cols = [12, 16, 20].includes(Number(settings.cols)) ? Number(settings.cols) : 16;
    const rowsMode =
      settings.rowsMode === "auto"
        ? "auto"
        : Number.isFinite(Number(settings.rowsMode)) && Number(settings.rowsMode) >= 6
          ? Math.min(16, Math.max(6, parseInt(settings.rowsMode, 10)))
          : "auto";
    const cellSize =
      settings.cellSize === "auto"
        ? "auto"
        : [56, 64, 72, 84, 96].includes(Number(settings.cellSize))
          ? Number(settings.cellSize)
          : "auto";
    const gap = Number.isFinite(Number(settings.gap))
      ? Math.max(4, Math.min(20, Number(settings.gap)))
      : 8;

    let palette = typeof settings.palette === "string" ? settings.palette : "";
    if (!VALID_PALETTES.has(palette)) {
      palette = settings.theme === "light" ? "furrow-paper" : "rim-night";
    }

    const bgImage = typeof settings.bgImage === "string" ? settings.bgImage.trim() : "";
    const bgScrim = Number.isFinite(Number(settings.bgScrim))
      ? Math.max(0, Math.min(85, Number(settings.bgScrim)))
      : 45;
    const surfaceAlpha = Number.isFinite(Number(settings.surfaceAlpha))
      ? Math.max(65, Math.min(100, Number(settings.surfaceAlpha)))
      : 100;

    let pages = [];
    if (raw && Array.isArray(raw.pages) && raw.pages.length > 0) {
      const usedIds = new Set();
      raw.pages.slice(0, MAX_PAGES).forEach((p, idx) => {
        let pid = typeof p.id === "string" && p.id.trim() ? p.id.trim() : generateId("page");
        while (usedIds.has(pid)) pid = generateId("page");
        usedIds.add(pid);
        pages.push({
          id: pid,
          name: sanitizePageName(p.name, idx === 0 ? "主桌面" : `分頁 ${idx + 1}`),
          widgets: normalizeWidgetList(p.widgets, cols, rowsMode)
        });
      });
    } else {
      pages = [
        {
          id: "page-main",
          name: "主桌面",
          widgets: normalizeWidgetList(raw && raw.widgets, cols, rowsMode)
        }
      ];
    }

    const reqActiveId = raw && typeof raw.activePageId === "string" ? raw.activePageId : "";
    const activePage = pages.find((p) => p.id === reqActiveId) || pages[0];

    return {
      schemaVersion: 3,
      settings: {
        cols,
        rowsMode,
        cellSize,
        gap,
        palette,
        bgImage,
        bgScrim,
        surfaceAlpha
      },
      activePageId: activePage.id,
      pages,
      widgets: activePage.widgets
    };
  }

  function getActivePage(profile) {
    if (!profile || typeof profile !== "object") return null;
    if (!Array.isArray(profile.pages) || profile.pages.length === 0) {
      profile.pages = [
        {
          id: "page-main",
          name: "主桌面",
          widgets: Array.isArray(profile.widgets) ? profile.widgets : []
        }
      ];
      profile.activePageId = "page-main";
    }
    const page = profile.pages.find((p) => p.id === profile.activePageId) || profile.pages[0];
    profile.activePageId = page.id;
    profile.widgets = page.widgets;
    return page;
  }

  function setActivePage(profile, pageId) {
    if (!profile || !Array.isArray(profile.pages)) return getActivePage(profile);
    const target = profile.pages.find((p) => p.id === pageId);
    if (!target) return getActivePage(profile);
    profile.activePageId = target.id;
    profile.widgets = target.widgets;
    return target;
  }

  function addPage(profile, name) {
    getActivePage(profile);
    if (profile.pages.length >= MAX_PAGES) return null;
    const nextNum = profile.pages.length + 1;
    const page = {
      id: generateId("page"),
      name: sanitizePageName(name, `分頁 ${nextNum}`),
      widgets: []
    };
    profile.pages.push(page);
    profile.activePageId = page.id;
    profile.widgets = page.widgets;
    return page;
  }

  function renamePage(profile, pageId, newName) {
    getActivePage(profile);
    const page = profile.pages.find((p) => p.id === pageId);
    if (!page) return null;
    const idx = profile.pages.indexOf(page);
    page.name = sanitizePageName(newName, idx === 0 ? "主桌面" : `分頁 ${idx + 1}`);
    return page;
  }

  function deletePage(profile, pageId) {
    getActivePage(profile);
    if (profile.pages.length <= 1) return { ok: false, error: "至少必須保留 1 個網格分頁。" };
    const idx = profile.pages.findIndex((p) => p.id === pageId);
    if (idx < 0) return { ok: false, error: "找不到指定分頁。" };

    const removed = profile.pages.splice(idx, 1)[0];
    (removed.widgets || []).forEach((w) => {
      if (w && w.id) removeWidgetStorage(w.id);
    });

    const nextPage = profile.pages[Math.min(idx, profile.pages.length - 1)];
    profile.activePageId = nextPage.id;
    profile.widgets = nextPage.widgets;
    return { ok: true, removed, activePage: nextPage };
  }

  function moveWidgetToPage(profile, widgetId, targetPageId, cols, rows) {
    const fromPage = getActivePage(profile);
    if (!fromPage || fromPage.id === targetPageId) return { ok: false, error: "元件已在該分頁中。" };
    const toPage = profile.pages.find((p) => p.id === targetPageId);
    if (!toPage) return { ok: false, error: "找不到目標分頁。" };

    const idx = fromPage.widgets.findIndex((w) => w.id === widgetId);
    if (idx < 0) return { ok: false, error: "找不到指定元件。" };

    const [widget] = fromPage.widgets.splice(idx, 1);
    const safeCols = cols || (profile.settings && profile.settings.cols) || 16;
    const safeRows = rows || 10;
    const slot = findFreeSlot(toPage.widgets, widget.w || 1, widget.h || 1, safeCols, safeRows);
    widget.x = slot.x;
    widget.y = slot.y;
    toPage.widgets.push(widget);
    profile.widgets = fromPage.widgets;
    return { ok: true, widget, targetPage: toPage };
  }

  function serializeProfileForStorage(profile) {
    const activePage = getActivePage(profile);
    if (activePage && Array.isArray(profile.widgets) && activePage.widgets !== profile.widgets) {
      activePage.widgets = profile.widgets;
    }
    return {
      schemaVersion: 3,
      settings: profile.settings,
      activePageId: activePage ? activePage.id : "page-main",
      pages: profile.pages
    };
  }

  function loadProfile() {
    try {
      const raw = global.localStorage.getItem(PROFILE_KEY);
      if (!raw) {
        const def = normalizeProfile(WC.defaults.createDefaultProfile());
        saveProfile(def);
        return def;
      }
      const parsed = JSON.parse(raw);
      const check = validateProfileObject(parsed);
      if (!check.valid) {
        console.warn("[WidgetCraft] Stored profile invalid, falling back to default:", check.error);
        return normalizeProfile(WC.defaults.createDefaultProfile());
      }
      // Persist automatic legacy migrations (single-page -> multi-page, legacy built-ins -> custom-script)
      const normalizedSerialized = serializeProfileForStorage(check.profile);
      if (JSON.stringify(parsed) !== JSON.stringify(normalizedSerialized)) {
        saveProfile(check.profile);
      }
      return check.profile;
    } catch (err) {
      console.error("[WidgetCraft] Failed to load profile:", err);
      return normalizeProfile(WC.defaults.createDefaultProfile());
    }
  }

  function saveProfile(profile) {
    try {
      const payload = serializeProfileForStorage(profile);
      global.localStorage.setItem(PROFILE_KEY, JSON.stringify(payload));
      return true;
    } catch (err) {
      console.error("[WidgetCraft] Failed to save profile:", err);
      return false;
    }
  }

  function resetProfile() {
    clearAllWidgetStorage();
    const def = normalizeProfile(WC.defaults.createDefaultProfile());
    saveProfile(def);
    return def;
  }

  const LIBRARY_MIGRATED_KEY = "widgetcraft.library.v21";

  // ---------- Dynamic Custom Micro-Widget Library (Add / Delete / Persist) ----------
  function loadCustomLibrary() {
    try {
      const raw = global.localStorage.getItem(LIBRARY_KEY);
      if (!raw) {
        const defaults = WC.defaults.createDefaultLibrary();
        saveCustomLibrary(defaults);
        global.localStorage.setItem(LIBRARY_MIGRATED_KEY, "1");
        return defaults;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        const defaults = WC.defaults.createDefaultLibrary();
        saveCustomLibrary(defaults);
        global.localStorage.setItem(LIBRARY_MIGRATED_KEY, "1");
        return defaults;
      }
      const clean = parsed.filter(
        (item) => item && typeof item === "object" && item.package && item.package.widgetType === "custom-script"
      );

      // One-time non-destructive upgrade: ensure open-source History & upgraded Album v2.1 exist
      if (!global.localStorage.getItem(LIBRARY_MIGRATED_KEY)) {
        let touched = false;
        const hasHistory = clean.some((it) => it.id === "lib-history");
        if (!hasHistory) {
          const histPkg = WC.defaults.getDefaultPackageById("lib-history");
          if (histPkg) {
            clean.unshift({
              id: "lib-history",
              code: "HS",
              summary: "開放原始碼歷史紀錄列表：透過 host.getHistory 同步瀏覽器紀錄或本頁點擊紀錄，支援關鍵字篩選。",
              package: histPkg
            });
            touched = true;
          }
        }
        clean.forEach((it) => {
          if (
            it.id === "lib-album" &&
            it.package &&
            it.package.meta &&
            it.package.meta.version === "2.0"
          ) {
            const freshAlbum = WC.defaults.getDefaultPackageById("lib-album");
            if (freshAlbum) {
              it.package = freshAlbum;
              it.summary = "開放原始碼相簿輪播：內建圖片管理面板（網址／本機上傳／刪除與秒數設定），完全不依賴彈窗。";
              touched = true;
            }
          }
        });
        if (touched) saveCustomLibrary(clean);
        global.localStorage.setItem(LIBRARY_MIGRATED_KEY, "1");
      }

      return clean;
    } catch {
      return WC.defaults.createDefaultLibrary();
    }
  }

  function saveCustomLibrary(items) {
    try {
      global.localStorage.setItem(LIBRARY_KEY, JSON.stringify(items));
      return true;
    } catch {
      return false;
    }
  }

  function addToCustomLibrary(pkg, summary) {
    const items = loadCustomLibrary();
    const cleanPkg = JSON.parse(JSON.stringify(pkg));
    const name = (cleanPkg.meta && cleanPkg.meta.name) || "未命名微元件";
    const code = name.replace(/[^\w\u4e00-\u9fff]/g, "").slice(0, 2).toUpperCase() || "JS";

    // Update existing library item with same name + author, or prepend new entry
    const author = (cleanPkg.meta && cleanPkg.meta.author) || "";
    const existingIdx = items.findIndex(
      (it) => it.package && it.package.meta && it.package.meta.name === name && (it.package.meta.author || "") === author
    );

    const entry = {
      id: existingIdx >= 0 ? items[existingIdx].id : generateId("lib"),
      code,
      summary: summary || `${author || "自訂"} · v${(cleanPkg.meta && cleanPkg.meta.version) || "1.0"}`,
      package: cleanPkg
    };

    if (existingIdx >= 0) {
      items[existingIdx] = entry;
    } else {
      items.unshift(entry);
    }
    saveCustomLibrary(items);
    return entry;
  }

  function removeFromCustomLibrary(libId) {
    const items = loadCustomLibrary().filter((it) => it.id !== libId);
    saveCustomLibrary(items);
    return items;
  }

  function resetCustomLibrary() {
    const defaults = WC.defaults.createDefaultLibrary();
    saveCustomLibrary(defaults);
    return defaults;
  }

  // ---------- Local Fallback History Log (Used outside Extension / alongside chrome.history) ----------
  function loadLocalHistory() {
    try {
      const raw = global.localStorage.getItem(LOCAL_HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function recordLocalHistory(title, url) {
    if (!url) return;
    const list = loadLocalHistory().filter((item) => item && item.url !== url);
    list.unshift({
      id: generateId("h"),
      title: title || url,
      url,
      lastVisitTime: Date.now()
    });
    const trimmed = list.slice(0, 60);
    try {
      global.localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(trimmed));
    } catch {}
    if (typeof global.dispatchEvent === "function" && typeof global.CustomEvent === "function") {
      global.dispatchEvent(new global.CustomEvent("wc-history-updated"));
    }
  }

  function clearLocalHistory() {
    try {
      global.localStorage.removeItem(LOCAL_HISTORY_KEY);
    } catch {}
    if (typeof global.dispatchEvent === "function" && typeof global.CustomEvent === "function") {
      global.dispatchEvent(new global.CustomEvent("wc-history-updated"));
    }
  }

  // ---------- Per-Widget Sandboxed Storage ----------
  function readWidgetStorageData(widgetId) {
    try {
      const raw = global.localStorage.getItem(WIDGET_STORE_PREFIX + widgetId);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function writeWidgetStorageData(widgetId, obj) {
    try {
      if (!obj || Object.keys(obj).length === 0) {
        global.localStorage.removeItem(WIDGET_STORE_PREFIX + widgetId);
      } else {
        global.localStorage.setItem(WIDGET_STORE_PREFIX + widgetId, JSON.stringify(obj));
      }
    } catch (err) {
      console.warn("[WidgetCraft] Widget storage write failed:", err);
    }
  }

  function createWidgetStorage(widgetId) {
    return {
      get(prop, defaultValue) {
        const data = readWidgetStorageData(widgetId);
        return Object.prototype.hasOwnProperty.call(data, prop) ? data[prop] : defaultValue;
      },
      set(prop, value) {
        const data = readWidgetStorageData(widgetId);
        data[prop] = value;
        writeWidgetStorageData(widgetId, data);
      },
      remove(prop) {
        const data = readWidgetStorageData(widgetId);
        delete data[prop];
        writeWidgetStorageData(widgetId, data);
      },
      clear() {
        removeWidgetStorage(widgetId);
      }
    };
  }

  function removeWidgetStorage(widgetId) {
    try {
      global.localStorage.removeItem(WIDGET_STORE_PREFIX + widgetId);
    } catch {}
  }

  function collectAllWidgetStorage() {
    const result = {};
    try {
      for (let i = 0; i < global.localStorage.length; i++) {
        const k = global.localStorage.key(i);
        if (k && k.startsWith(WIDGET_STORE_PREFIX)) {
          const widgetId = k.slice(WIDGET_STORE_PREFIX.length);
          try {
            result[widgetId] = JSON.parse(global.localStorage.getItem(k));
          } catch {}
        }
      }
    } catch {}
    return result;
  }

  function clearAllWidgetStorage() {
    try {
      const toRemove = [];
      for (let i = 0; i < global.localStorage.length; i++) {
        const k = global.localStorage.key(i);
        if (k && k.startsWith(WIDGET_STORE_PREFIX)) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => global.localStorage.removeItem(k));
    } catch {}
  }

  function restoreAllWidgetStorage(widgetDataMap) {
    clearAllWidgetStorage();
    if (!widgetDataMap || typeof widgetDataMap !== "object") return;
    Object.keys(widgetDataMap).forEach((widgetId) => {
      try {
        global.localStorage.setItem(
          WIDGET_STORE_PREFIX + widgetId,
          JSON.stringify(widgetDataMap[widgetId])
        );
      } catch {}
    });
  }

  function validateWidgetsArray(widgets, labelPrefix) {
    if (!Array.isArray(widgets)) {
      return { valid: false, error: `${labelPrefix}缺少有效的 widgets 陣列欄位。` };
    }
    for (let i = 0; i < widgets.length; i++) {
      const w = widgets[i];
      if (!w || typeof w !== "object") {
        return { valid: false, error: `${labelPrefix}第 ${i + 1} 個元件不是有效物件。` };
      }
      if (!ALLOWED_WIDGET_TYPES.has(w.type)) {
        return { valid: false, error: `${labelPrefix}第 ${i + 1} 個元件包含不支援的類型 "${w.type}"。` };
      }
      if (w.type === "custom-script") {
        if (!w.package || typeof w.package !== "object" || w.package.widgetType !== "custom-script") {
          return { valid: false, error: `${labelPrefix}第 ${i + 1} 個自訂微元件缺少標準 package 結構。` };
        }
      }
    }
    return { valid: true };
  }

  function validateProfileObject(obj) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return { valid: false, error: "JSON 根節點必須為物件格式。" };
    }
    const profile = obj.profile && typeof obj.profile === "object" ? obj.profile : obj;

    if (Array.isArray(profile.pages)) {
      if (profile.pages.length === 0) {
        return { valid: false, error: "pages 陣列不可為空，至少需要 1 個分頁。" };
      }
      for (let p = 0; p < profile.pages.length; p++) {
        const page = profile.pages[p];
        if (!page || typeof page !== "object") {
          return { valid: false, error: `第 ${p + 1} 個分頁不是有效物件。` };
        }
        const check = validateWidgetsArray(page.widgets, `分頁「${page.name || p + 1}」`);
        if (!check.valid) return check;
      }
    } else {
      const check = validateWidgetsArray(profile.widgets, "");
      if (!check.valid) return check;
    }

    return {
      valid: true,
      profile: normalizeProfile(profile),
      widgetStorage: obj.widgetStorage && typeof obj.widgetStorage === "object" ? obj.widgetStorage : null,
      customLibrary: Array.isArray(obj.customLibrary) ? obj.customLibrary : null
    };
  }

  function buildBackupPayload(profile) {
    const normalized = normalizeProfile(profile);
    return {
      app: "WidgetCraft",
      format: "widgetcraft-profile-backup",
      schemaVersion: 3,
      exportedAt: new Date().toISOString(),
      profile: serializeProfileForStorage(normalized),
      widgetStorage: collectAllWidgetStorage(),
      customLibrary: loadCustomLibrary()
    };
  }

  function getBackupFilename() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `startpage-backup-${y}${m}${d}.json`;
  }

  function triggerJsonDownload(filename, dataObj) {
    const text = JSON.stringify(dataObj, null, 2);
    const blob = new Blob([text], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  WC.storage = {
    MAX_PAGES,
    VALID_PALETTES,
    generateId,
    rectsOverlap,
    isPlacementValid,
    findFreeSlot,
    getActivePage,
    setActivePage,
    addPage,
    renamePage,
    deletePage,
    moveWidgetToPage,
    loadProfile,
    saveProfile,
    resetProfile,
    loadCustomLibrary,
    saveCustomLibrary,
    addToCustomLibrary,
    removeFromCustomLibrary,
    resetCustomLibrary,
    loadLocalHistory,
    recordLocalHistory,
    clearLocalHistory,
    readWidgetStorageData,
    writeWidgetStorageData,
    createWidgetStorage,
    removeWidgetStorage,
    validateProfileObject,
    restoreAllWidgetStorage,
    buildBackupPayload,
    getBackupFilename,
    triggerJsonDownload
  };
})(window);
