/* ==========================================================================
   WidgetCraft — LocalStorage Profile Manager & Backup / Restore Validation
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  const PROFILE_KEY = "widgetcraft.profile.v1";
  const WIDGET_STORE_PREFIX = "widgetcraft.wdata.";

  function generateId(prefix) {
    return (prefix || "w") + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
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
      return normalizeProfile(parsed);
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

  // Isolated per-widget storage API injected into custom micro-widgets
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

  function normalizeProfile(raw) {
    const settings = raw.settings || {};
    const cols = Number(settings.cols) === 20 ? 20 : 16;
    const cellSize = [56, 64, 72].includes(Number(settings.cellSize)) ? Number(settings.cellSize) : 64;
    const gap = Number(settings.gap) >= 4 && Number(settings.gap) <= 24 ? Number(settings.gap) : 12;
    const theme = settings.theme === "light" ? "light" : "dark";

    const widgets = (raw.widgets || []).map((w) => {
      const copy = JSON.parse(JSON.stringify(w));
      copy.id = copy.id || generateId("w");
      copy.w = Math.max(1, Math.min(cols, parseInt(copy.w, 10) || 1));
      copy.h = Math.max(1, Math.min(12, parseInt(copy.h, 10) || 1));
      return copy;
    });

    return {
      schemaVersion: 1,
      settings: { cols, cellSize, gap, theme },
      widgets
    };
  }

  const ALLOWED_WIDGET_TYPES = new Set(["search", "clock", "album", "shortcut", "custom-script"]);

  function validateProfileObject(obj) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return { valid: false, error: "JSON 根節點必須為物件格式。" };
    }
    // Support both raw profile object and wrapped backup envelope { app: "WidgetCraft", profile: {...}, widgetStorage: {...} }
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
      widgetStorage: obj.widgetStorage && typeof obj.widgetStorage === "object" ? obj.widgetStorage : null
    };
  }

  function buildBackupPayload(profile) {
    return {
      app: "WidgetCraft",
      format: "widgetcraft-profile-backup",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      profile: normalizeProfile(profile),
      widgetStorage: collectAllWidgetStorage()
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
    generateId,
    loadProfile,
    saveProfile,
    resetProfile,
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
