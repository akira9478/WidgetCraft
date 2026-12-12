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

  function normalizeProfile(raw) {
    const settings = raw.settings || {};
    const cols = [12, 16, 20].includes(Number(settings.cols)) ? Number(settings.cols) : 16;
    const rawRows = settings.rowsMode;
    const rowsMode = [8, 9, 10, 12].includes(Number(rawRows)) ? Number(rawRows) : "auto";
    const rawCell = settings.cellSize;
    const cellSize = [56, 64, 72, 84, 96].includes(Number(rawCell)) ? Number(rawCell) : "auto";
    const gap = Number(settings.gap) >= 4 && Number(settings.gap) <= 20 ? Number(settings.gap) : 8;

    let palette = settings.palette;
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

    const placed = [];
    const maxRows = typeof rowsMode === "number" ? rowsMode : 12;

    (raw.widgets || []).forEach((w) => {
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

    return {
      schemaVersion: 2,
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
      widgets: placed
    };
  }

  function loadProfile() {
    try {
      const raw = global.localStorage.getItem(PROFILE_KEY);
      if (!raw) {
        const def = WC.defaults.createDefaultProfile();
        saveProfile(def);
        return def;
      }
      const parsed = JSON.parse(raw);
      const check = validateProfileObject(parsed);
      if (!check.valid) {
        console.warn("[WidgetCraft] Stored profile invalid, falling back to default:", check.error);
        return WC.defaults.createDefaultProfile();
      }
      // Persist any automatic legacy widget migration (clock/album/history -> custom-script)
      if (JSON.stringify(parsed) !== JSON.stringify(check.profile)) {
        saveProfile(check.profile);
      }
      return check.profile;
    } catch (err) {
      console.error("[WidgetCraft] Failed to load profile:", err);
      return WC.defaults.createDefaultProfile();
    }
  }

  function saveProfile(profile) {
    try {
      global.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      return true;
    } catch (err) {
      console.error("[WidgetCraft] Failed to save profile:", err);
      return false;
    }
  }

  function resetProfile() {
    clearAllWidgetStorage();
    const def = WC.defaults.createDefaultProfile();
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

  function validateProfileObject(obj) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return { valid: false, error: "JSON 根節點必須為物件格式。" };
    }
    const profile = obj.profile && typeof obj.profile === "object" ? obj.profile : obj;

    if (!Array.isArray(profile.widgets)) {
      return { valid: false, error: "缺少有效的 widgets 陣列欄位。" };
    }

    for (let i = 0; i < profile.widgets.length; i++) {
      const w = profile.widgets[i];
      if (!w || typeof w !== "object") {
        return { valid: false, error: `第 ${i + 1} 個元件不是有效物件。` };
      }
      if (!ALLOWED_WIDGET_TYPES.has(w.type)) {
        return { valid: false, error: `第 ${i + 1} 個元件包含不支援的類型 "${w.type}"。` };
      }
      if (w.type === "custom-script") {
        if (!w.package || typeof w.package !== "object" || w.package.widgetType !== "custom-script") {
          return { valid: false, error: `第 ${i + 1} 個自訂微元件缺少標準 package 結構。` };
        }
      }
    }

    return {
      valid: true,
      profile: normalizeProfile(profile),
      widgetStorage: obj.widgetStorage && typeof obj.widgetStorage === "object" ? obj.widgetStorage : null,
      customLibrary: Array.isArray(obj.customLibrary) ? obj.customLibrary : null
    };
  }

  function buildBackupPayload(profile) {
    return {
      app: "WidgetCraft",
      format: "widgetcraft-profile-backup",
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      profile: normalizeProfile(profile),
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
    VALID_PALETTES,
    generateId,
    rectsOverlap,
    isPlacementValid,
    findFreeSlot,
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
