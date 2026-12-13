/* ==========================================================================
   WidgetCraft — LocalStorage Profile, Custom Library, History & 2D Collision
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  const PROFILE_KEY = "widgetcraft.profile.v1";
  const LIBRARY_KEY = "widgetcraft.library.v1";
  const LOCAL_HISTORY_KEY = "widgetcraft.history.v1";
  const WIDGET_STORE_PREFIX = "widgetcraft.wdata.";
  const BASE_SCREEN_KEY = "widgetcraft.baseScreen.v1";
  const DISMISSED_SCREENS_KEY = "widgetcraft.dismissedScreens.v1";

  const MIN_CELL_SIZE = 30;
  const MAX_CELL_SIZE = 140;
  const MIN_COLS = 4;
  const MAX_COLS = 64;
  const MIN_ROWS = 4;
  const MAX_ROWS = 48;

  const VALID_PALETTES = new Set([
    "rim-night",
    "rim-station",
    "slate-pine",
    "furrow-paper",
    "stone-draft",
    "custom"
  ]);

  const PRESET_PALETTE_HEX = {
    "rim-night": {
      paper: "#141312",
      surface: "#1d1b19",
      ink: "#ecebe8",
      accent: "#eb8a44",
      accent2: "#74aef0"
    },
    "rim-station": {
      paper: "#171f2e",
      surface: "#202b3f",
      ink: "#e9eef5",
      accent: "#72cce0",
      accent2: "#ebb15c"
    },
    "slate-pine": {
      paper: "#16201c",
      surface: "#1f2c27",
      ink: "#edf0e6",
      accent: "#6ec99b",
      accent2: "#e0b868"
    },
    "furrow-paper": {
      paper: "#f0ece3",
      surface: "#faf8f4",
      ink: "#26231e",
      accent: "#c45a25",
      accent2: "#2f7d57"
    },
    "stone-draft": {
      paper: "#ebeef2",
      surface: "#f8f9fb",
      ink: "#232833",
      accent: "#2e5cc5",
      accent2: "#b85b2b"
    }
  };

  function normalizeHexColor(val, fallback) {
    if (typeof val !== "string") return fallback;
    const raw = val.trim();
    const shortMatch = raw.match(/^#?([0-9a-fA-F]{3})$/);
    if (shortMatch) {
      const h = shortMatch[1].toLowerCase();
      return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
    }
    const fullMatch = raw.match(/^#?([0-9a-fA-F]{6})$/);
    if (fullMatch) {
      return `#${fullMatch[1].toLowerCase()}`;
    }
    return fallback;
  }

  function normalizeCustomPalette(raw) {
    const def = PRESET_PALETTE_HEX["rim-night"];
    const src = raw && typeof raw === "object" ? raw : {};
    return {
      paper: normalizeHexColor(src.paper, def.paper),
      surface: normalizeHexColor(src.surface, def.surface),
      ink: normalizeHexColor(src.ink, def.ink),
      accent: normalizeHexColor(src.accent, def.accent),
      accent2: normalizeHexColor(src.accent2, def.accent2)
    };
  }

  const ALLOWED_WIDGET_TYPES = new Set([
    "search",
    "shortcut",
    "history",
    "clock",
    "album",
    "custom-script"
  ]);

  function isGitHubPagesHost() {
    try {
      const loc = global.location;
      if (!loc) return false;
      const proto = String(loc.protocol || "").toLowerCase();
      const host = String(loc.hostname || "").toLowerCase();
      return (proto === "https:" || proto === "http:") && (host === "github.io" || host.endsWith(".github.io"));
    } catch {
      return false;
    }
  }

  function getDefaultOpenLinksInNewTab() {
    return isGitHubPagesHost();
  }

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
      // Upgrade unmodified official WidgetCraft micro-widgets (album/pomodoro v2.0, bookmarks v1.0, history v2.1)
      if (
        copy.type === "custom-script" &&
        copy.package &&
        copy.package.meta &&
        copy.package.meta.author === "WidgetCraft"
      ) {
        const ver = String(copy.package.meta.version || "");
        const name = copy.package.meta.name;
        let targetLibId = null;
        if (ver === "2.0" && (name === "相簿造景輪播" || name === "專注計時器")) {
          targetLibId = name === "相簿造景輪播" ? "lib-album" : "lib-pomodoro";
        } else if (ver === "1.0" && name === "書籤查詢列表") {
          targetLibId = "lib-bookmarks";
        } else if (ver === "2.1" && name === "歷史紀錄列表") {
          targetLibId = "lib-history";
        }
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

  function clampInt(val, min, max, fallback) {
    const num = Math.round(Number(val));
    if (!Number.isFinite(num)) return fallback;
    return Math.max(min, Math.min(max, num));
  }

  function clampGridConfig(rawGrid, fallback) {
    const fb = fallback || { cols: 24, rows: 12, cellSize: 56 };
    const src = rawGrid && typeof rawGrid === "object" ? rawGrid : {};
    return {
      cols: clampInt(src.cols, MIN_COLS, MAX_COLS, fb.cols),
      rows: clampInt(src.rows, MIN_ROWS, MAX_ROWS, fb.rows),
      cellSize: clampInt(src.cellSize, MIN_CELL_SIZE, MAX_CELL_SIZE, fb.cellSize)
    };
  }

  function getCurrentScreenInfo() {
    const scr = global.screen || {};
    const rawW = Number(scr.width) || Number(global.innerWidth) || 1920;
    const rawH = Number(scr.height) || Number(global.innerHeight) || 1080;
    const width = Math.max(320, Math.round(rawW));
    const height = Math.max(320, Math.round(rawH));
    const availWidth = Math.max(320, Math.round(Number(scr.availWidth) || width));
    const availHeight = Math.max(320, Math.round(Number(scr.availHeight) || height));
    const orientation = height > width ? "portrait" : "landscape";
    return {
      key: `${width}x${height}`,
      width,
      height,
      availWidth,
      availHeight,
      orientation
    };
  }

  function estimateScreenWorkspace(screenInfo, workspaceEl) {
    const info = screenInfo || getCurrentScreenInfo();
    const pad = 32;
    const isWindowNearFull =
      typeof global.innerWidth === "number" &&
      global.innerWidth >= info.availWidth * 0.85 &&
      typeof global.innerHeight === "number" &&
      global.innerHeight >= info.availHeight * 0.72;

    if (isWindowNearFull && workspaceEl && workspaceEl.clientWidth > 0 && workspaceEl.clientHeight > 0) {
      let extraBannerH = 0;
      if (typeof document !== "undefined" && document.body && document.body.classList.contains("edit-mode")) {
        const banner = document.getElementById("edit-banner");
        if (banner && banner.offsetHeight > 0) extraBannerH = banner.offsetHeight;
      }
      return {
        availW: Math.max(320, workspaceEl.clientWidth - pad),
        availH: Math.max(320, workspaceEl.clientHeight + extraBannerH - 44),
        source: "viewport"
      };
    }

    // Estimate full maximized Chrome workspace from screen.availWidth/availHeight
    // (approx 116px browser chrome + 52px topbar + 32px workspace padding)
    return {
      availW: Math.max(320, info.availWidth - pad),
      availH: Math.max(320, info.availHeight - 168),
      source: "screen"
    };
  }

  function recommendGridForScreen(opts) {
    const options = opts || {};
    const info = options.screenInfo || getCurrentScreenInfo();
    const est =
      Number.isFinite(Number(options.availW)) && Number.isFinite(Number(options.availH))
        ? { availW: Math.max(320, Number(options.availW)), availH: Math.max(320, Number(options.availH)) }
        : estimateScreenWorkspace(info, options.workspaceEl);

    const gap = clampInt(options.gap, 4, 20, 8);
    const minCols = clampInt(options.minCols, 0, MAX_COLS, 0);
    const minRows = clampInt(options.minRows, 0, MAX_ROWS, 0);

    let cellSize;
    if (Number.isFinite(Number(options.preferredCellSize)) && Number(options.preferredCellSize) > 0) {
      cellSize = clampInt(options.preferredCellSize, MIN_CELL_SIZE, MAX_CELL_SIZE, 56);
    } else {
      const shortSide = Math.min(est.availW, est.availH);
      cellSize = clampInt(Math.round(shortSide / 14), 44, 64, 56);
    }

    let cols = clampInt(Math.floor((est.availW + gap) / (cellSize + gap)), MIN_COLS, MAX_COLS, 16);
    let rows = clampInt(Math.floor((est.availH + gap) / (cellSize + gap)), MIN_ROWS, MAX_ROWS, 9);

    if (minCols > cols || minRows > rows) {
      cols = Math.max(cols, minCols);
      rows = Math.max(rows, minRows);
      if (!options.preferredCellSize) {
        const fitW = Math.floor((est.availW - (cols - 1) * gap) / cols);
        const fitH = Math.floor((est.availH - (rows - 1) * gap) / rows);
        cellSize = clampInt(Math.min(cellSize, fitW, fitH), MIN_CELL_SIZE, MAX_CELL_SIZE, 44);
        cols = Math.max(cols, clampInt(Math.floor((est.availW + gap) / (cellSize + gap)), MIN_COLS, MAX_COLS, cols));
        rows = Math.max(rows, clampInt(Math.floor((est.availH + gap) / (cellSize + gap)), MIN_ROWS, MAX_ROWS, rows));
      }
    }

    return { cols, rows, cellSize };
  }

  function getWidgetsBounds(widgets) {
    let maxRight = 0;
    let maxBottom = 0;
    (Array.isArray(widgets) ? widgets : []).forEach((w) => {
      if (!w) return;
      const x = Math.max(1, parseInt(w.x, 10) || 1);
      const y = Math.max(1, parseInt(w.y, 10) || 1);
      const ww = Math.max(1, parseInt(w.w, 10) || 1);
      const hh = Math.max(1, parseInt(w.h, 10) || 1);
      maxRight = Math.max(maxRight, x + ww - 1);
      maxBottom = Math.max(maxBottom, y + hh - 1);
    });
    return { maxRight, maxBottom };
  }

  function getPageMinBounds(page) {
    const b = getWidgetsBounds(page && page.widgets);
    return {
      minCols: Math.max(MIN_COLS, b.maxRight),
      minRows: Math.max(MIN_ROWS, b.maxBottom),
      widgetMaxCol: b.maxRight,
      widgetMaxRow: b.maxBottom
    };
  }

  function deriveInitialPageGrid(rawPage, legacySettings, gap, isSchemaV4) {
    const bounds = getWidgetsBounds(rawPage && rawPage.widgets);

    if (rawPage && rawPage.grid && typeof rawPage.grid === "object") {
      const g = clampGridConfig(rawPage.grid);
      g.cols = Math.min(MAX_COLS, Math.max(g.cols, bounds.maxRight));
      g.rows = Math.min(MAX_ROWS, Math.max(g.rows, bounds.maxBottom));
      return g;
    }

    const est = estimateScreenWorkspace(getCurrentScreenInfo());
    const legacyFixedCell =
      legacySettings &&
      legacySettings.cellSize !== "auto" &&
      Number.isFinite(Number(legacySettings.cellSize)) &&
      Number(legacySettings.cellSize) >= MIN_CELL_SIZE
        ? clampInt(legacySettings.cellSize, MIN_CELL_SIZE, MAX_CELL_SIZE, 56)
        : null;

    if (legacyFixedCell) {
      return recommendGridForScreen({
        availW: est.availW,
        availH: est.availH,
        gap,
        preferredCellSize: legacyFixedCell,
        minCols: Math.max(8, bounds.maxRight),
        minRows: Math.max(6, bounds.maxBottom)
      });
    }

    if (!isSchemaV4 && legacySettings && Number.isFinite(Number(legacySettings.cols))) {
      const cols = clampInt(Math.max(Number(legacySettings.cols), bounds.maxRight), MIN_COLS, MAX_COLS, 16);
      const targetRows =
        Number.isFinite(Number(legacySettings.rowsMode)) && Number(legacySettings.rowsMode) >= MIN_ROWS
          ? Math.max(Number(legacySettings.rowsMode), bounds.maxBottom)
          : Math.max(8, bounds.maxBottom);
      const maxCellW = Math.floor((est.availW - (cols - 1) * gap) / cols);
      const maxCellH = Math.floor((est.availH - (targetRows - 1) * gap) / targetRows);
      const cellSize = clampInt(Math.min(maxCellW, maxCellH), MIN_CELL_SIZE, MAX_CELL_SIZE, 44);
      const fitRows = Math.floor((est.availH + gap) / (cellSize + gap));
      const rows = clampInt(Math.max(targetRows, fitRows, bounds.maxBottom), MIN_ROWS, MAX_ROWS, 9);
      return { cols, rows, cellSize };
    }

    return recommendGridForScreen({
      availW: est.availW,
      availH: est.availH,
      gap,
      minCols: bounds.maxRight,
      minRows: bounds.maxBottom
    });
  }

  function normalizeWidgetList(rawWidgets, cols, rows, isSchemaV5) {
    const placed = [];
    const maxCols = clampInt(cols, MIN_COLS, MAX_COLS, 16);
    const maxRows = clampInt(rows, MIN_ROWS, MAX_ROWS, 12);

    (Array.isArray(rawWidgets) ? rawWidgets : []).forEach((w) => {
      let copy = JSON.parse(JSON.stringify(w));
      copy.id = copy.id || generateId("w");
      copy.w = Math.max(1, Math.min(maxCols, parseInt(copy.w, 10) || 1));
      copy.h = Math.max(1, Math.min(maxRows, parseInt(copy.h, 10) || 1));

      copy = migrateLegacyWidgetToOpenSource(copy);

      // Migrate legacy search widgets (v4 hardcoded newTab: true) to inherit the global link-target setting
      if (!isSchemaV5 && copy.type === "search" && copy.config && !copy.config.openMode) {
        copy.config.openMode = copy.config.newTab === false ? "same" : "inherit";
        delete copy.config.newTab;
      }

      const hasCoords =
        Number.isInteger(Number(copy.x)) &&
        Number.isInteger(Number(copy.y)) &&
        Number(copy.x) >= 1 &&
        Number(copy.y) >= 1;

      if (hasCoords) {
        copy.x = Math.min(Math.max(1, parseInt(copy.x, 10)), maxCols - copy.w + 1);
        copy.y = Math.min(Math.max(1, parseInt(copy.y, 10)), maxRows - copy.h + 1);
        if (!isPlacementValid(placed, copy, maxCols, maxRows)) {
          const slot = findFreeSlot(placed, copy.w, copy.h, maxCols, maxRows);
          copy.x = slot.x;
          copy.y = slot.y;
        }
      } else {
        const slot = findFreeSlot(placed, copy.w, copy.h, maxCols, maxRows);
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
    const isSchemaV4 = Number(raw && raw.schemaVersion) >= 4;
    const isSchemaV5 = Number(raw && raw.schemaVersion) >= 5;
    const gap = Number.isFinite(Number(settings.gap))
      ? Math.max(4, Math.min(20, Number(settings.gap)))
      : 8;
    const scaleMode = settings.scaleMode === "contain" ? "contain" : "shrink";
    const openLinksInNewTab =
      typeof settings.openLinksInNewTab === "boolean"
        ? settings.openLinksInNewTab
        : getDefaultOpenLinksInNewTab();

    let palette = typeof settings.palette === "string" ? settings.palette : "";
    if (!VALID_PALETTES.has(palette)) {
      palette = settings.theme === "light" ? "furrow-paper" : "rim-night";
    }
    const customPalette = normalizeCustomPalette(settings.customPalette);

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
        const pageGrid = deriveInitialPageGrid(p, settings, gap, isSchemaV4);
        const normalizedWidgets = normalizeWidgetList(p.widgets, pageGrid.cols, pageGrid.rows, isSchemaV5);
        const afterBounds = getWidgetsBounds(normalizedWidgets);
        pageGrid.cols = Math.min(MAX_COLS, Math.max(pageGrid.cols, afterBounds.maxRight));
        pageGrid.rows = Math.min(MAX_ROWS, Math.max(pageGrid.rows, afterBounds.maxBottom));
        pages.push({
          id: pid,
          name: sanitizePageName(p.name, idx === 0 ? "主桌面" : `分頁 ${idx + 1}`),
          grid: pageGrid,
          widgets: normalizedWidgets
        });
      });
    } else {
      const mainRaw = { widgets: raw && raw.widgets };
      const pageGrid = deriveInitialPageGrid(mainRaw, settings, gap, isSchemaV4);
      const normalizedWidgets = normalizeWidgetList(mainRaw.widgets, pageGrid.cols, pageGrid.rows, isSchemaV5);
      const afterBounds = getWidgetsBounds(normalizedWidgets);
      pageGrid.cols = Math.min(MAX_COLS, Math.max(pageGrid.cols, afterBounds.maxRight));
      pageGrid.rows = Math.min(MAX_ROWS, Math.max(pageGrid.rows, afterBounds.maxBottom));
      pages = [
        {
          id: "page-main",
          name: "主桌面",
          grid: pageGrid,
          widgets: normalizedWidgets
        }
      ];
    }

    const pageIdSet = new Set(pages.map((p) => p.id));
    const screenProfiles = {};
    if (raw && raw.screenProfiles && typeof raw.screenProfiles === "object" && !Array.isArray(raw.screenProfiles)) {
      Object.keys(raw.screenProfiles).forEach((sKey) => {
        const cleanKey = String(sKey || "").trim();
        const entry = raw.screenProfiles[sKey];
        if (!cleanKey || !entry || typeof entry !== "object") return;
        if (typeof entry.defaultPageId === "string" && pageIdSet.has(entry.defaultPageId)) {
          screenProfiles[cleanKey] = { defaultPageId: entry.defaultPageId };
        }
      });
    }

    const reqActiveId = raw && typeof raw.activePageId === "string" ? raw.activePageId : "";
    const activePage = pages.find((p) => p.id === reqActiveId) || pages[0];

    return {
      schemaVersion: 5,
      settings: {
        gap,
        scaleMode,
        openLinksInNewTab,
        palette,
        customPalette,
        bgImage,
        bgScrim,
        surfaceAlpha
      },
      screenProfiles,
      activePageId: activePage.id,
      pages,
      widgets: activePage.widgets
    };
  }

  function getPageGrid(profile, page) {
    const target = page || getActivePage(profile);
    if (!target) {
      return recommendGridForScreen({ gap: (profile && profile.settings && profile.settings.gap) || 8 });
    }
    if (!target.grid || typeof target.grid !== "object") {
      target.grid = recommendGridForScreen({ gap: (profile && profile.settings && profile.settings.gap) || 8 });
    } else {
      target.grid = clampGridConfig(target.grid);
    }
    return target.grid;
  }

  function setPageGrid(profile, pageId, nextGrid) {
    const page = (profile && Array.isArray(profile.pages) ? profile.pages.find((p) => p.id === pageId) : null) || getActivePage(profile);
    if (!page) return null;
    page.grid = clampGridConfig(nextGrid, page.grid);
    return page.grid;
  }

  function getActivePage(profile) {
    if (!profile || typeof profile !== "object") return null;
    if (!Array.isArray(profile.pages) || profile.pages.length === 0) {
      const gap = (profile.settings && profile.settings.gap) || 8;
      profile.pages = [
        {
          id: "page-main",
          name: "主桌面",
          grid: recommendGridForScreen({ gap }),
          widgets: Array.isArray(profile.widgets) ? profile.widgets : []
        }
      ];
      profile.activePageId = "page-main";
    }
    const page = profile.pages.find((p) => p.id === profile.activePageId) || profile.pages[0];
    if (!page.grid || typeof page.grid !== "object") {
      page.grid = recommendGridForScreen({ gap: (profile.settings && profile.settings.gap) || 8 });
    }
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

  function addPage(profile, name, customGrid) {
    const current = getActivePage(profile);
    if (profile.pages.length >= MAX_PAGES) return null;
    const nextNum = profile.pages.length + 1;
    const baseGrid = customGrid
      ? clampGridConfig(customGrid)
      : current && current.grid
        ? clampGridConfig(current.grid)
        : recommendGridForScreen({ gap: (profile.settings && profile.settings.gap) || 8 });
    const page = {
      id: generateId("page"),
      name: sanitizePageName(name, `分頁 ${nextNum}`),
      grid: baseGrid,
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

    if (profile.screenProfiles && typeof profile.screenProfiles === "object") {
      Object.keys(profile.screenProfiles).forEach((sKey) => {
        if (profile.screenProfiles[sKey] && profile.screenProfiles[sKey].defaultPageId === removed.id) {
          delete profile.screenProfiles[sKey];
        }
      });
    }

    const nextPage = profile.pages[Math.min(idx, profile.pages.length - 1)];
    profile.activePageId = nextPage.id;
    profile.widgets = nextPage.widgets;
    return { ok: true, removed, activePage: nextPage };
  }

  function moveWidgetToPage(profile, widgetId, targetPageId) {
    const fromPage = getActivePage(profile);
    if (!fromPage || fromPage.id === targetPageId) return { ok: false, error: "元件已在該分頁中。" };
    const toPage = profile.pages.find((p) => p.id === targetPageId);
    if (!toPage) return { ok: false, error: "找不到目標分頁。" };

    const idx = fromPage.widgets.findIndex((w) => w.id === widgetId);
    if (idx < 0) return { ok: false, error: "找不到指定元件。" };

    const [widget] = fromPage.widgets.splice(idx, 1);
    const targetGrid = getPageGrid(profile, toPage);
    const safeCols = targetGrid.cols;
    const safeRows = targetGrid.rows;
    widget.w = Math.max(1, Math.min(safeCols, widget.w || 1));
    widget.h = Math.max(1, Math.min(safeRows, widget.h || 1));
    const slot = findFreeSlot(toPage.widgets, widget.w, widget.h, safeCols, safeRows);
    widget.x = slot.x;
    widget.y = slot.y;
    if (widget.y + widget.h - 1 > toPage.grid.rows) {
      toPage.grid.rows = Math.min(MAX_ROWS, widget.y + widget.h - 1);
    }
    toPage.widgets.push(widget);
    profile.widgets = fromPage.widgets;
    return { ok: true, widget, targetPage: toPage };
  }

  function getScreenDefaultPageId(profile, screenKey) {
    if (!profile || !profile.screenProfiles || !screenKey) return null;
    const entry = profile.screenProfiles[screenKey];
    if (!entry || typeof entry.defaultPageId !== "string") return null;
    const exists = Array.isArray(profile.pages) && profile.pages.some((p) => p.id === entry.defaultPageId);
    return exists ? entry.defaultPageId : null;
  }

  function bindScreenToPage(profile, screenKey, pageId) {
    if (!profile || !screenKey || !pageId) return false;
    const exists = Array.isArray(profile.pages) && profile.pages.some((p) => p.id === pageId);
    if (!exists) return false;
    if (!profile.screenProfiles || typeof profile.screenProfiles !== "object") {
      profile.screenProfiles = {};
    }
    profile.screenProfiles[screenKey] = { defaultPageId: pageId };
    return true;
  }

  function unbindScreen(profile, screenKey) {
    if (!profile || !profile.screenProfiles || !screenKey) return false;
    if (Object.prototype.hasOwnProperty.call(profile.screenProfiles, screenKey)) {
      delete profile.screenProfiles[screenKey];
      return true;
    }
    return false;
  }

  function getKnownBaseScreenKey() {
    try {
      return global.localStorage.getItem(BASE_SCREEN_KEY) || "";
    } catch {
      return "";
    }
  }

  function setKnownBaseScreenKey(key) {
    try {
      if (key) global.localStorage.setItem(BASE_SCREEN_KEY, String(key));
    } catch {}
  }

  function loadDismissedScreens() {
    try {
      const raw = global.localStorage.getItem(DISMISSED_SCREENS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function isScreenPromptDismissed(screenKey) {
    if (!screenKey) return false;
    return loadDismissedScreens().includes(screenKey);
  }

  function dismissScreenPrompt(screenKey) {
    if (!screenKey) return;
    const list = loadDismissedScreens();
    if (!list.includes(screenKey)) {
      list.push(screenKey);
      try {
        global.localStorage.setItem(DISMISSED_SCREENS_KEY, JSON.stringify(list.slice(-30)));
      } catch {}
    }
  }

  function clearDismissedScreenPrompt(screenKey) {
    if (!screenKey) return;
    const list = loadDismissedScreens().filter((k) => k !== screenKey);
    try {
      global.localStorage.setItem(DISMISSED_SCREENS_KEY, JSON.stringify(list));
    } catch {}
  }

  function serializeProfileForStorage(profile) {
    const activePage = getActivePage(profile);
    if (activePage && Array.isArray(profile.widgets) && activePage.widgets !== profile.widgets) {
      activePage.widgets = profile.widgets;
    }
    return {
      schemaVersion: 5,
      settings: profile.settings,
      screenProfiles: profile.screenProfiles && typeof profile.screenProfiles === "object" ? profile.screenProfiles : {},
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
  const LIBRARY_BOOKMARKS_KEY = "widgetcraft.library.v22";
  const LIBRARY_LINK_TARGET_KEY = "widgetcraft.library.v23";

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

      // One-time non-destructive upgrade: add built-in open-source Bookmarks Search widget
      if (!global.localStorage.getItem(LIBRARY_BOOKMARKS_KEY)) {
        const hasBookmarks = clean.some((it) => it.id === "lib-bookmarks");
        if (!hasBookmarks) {
          const bmPkg = WC.defaults.getDefaultPackageById("lib-bookmarks");
          if (bmPkg) {
            clean.unshift({
              id: "lib-bookmarks",
              code: "BM",
              summary: "開放原始碼書籤查詢列表：透過 host.getBookmarks 即時搜尋與開啟 Chrome 瀏覽器書籤，替代大量固定捷徑。",
              package: bmPkg
            });
            saveCustomLibrary(clean);
          }
        }
        global.localStorage.setItem(LIBRARY_BOOKMARKS_KEY, "1");
      }

      // One-time non-destructive upgrade: refresh official Bookmarks & History widgets to respect global link target
      if (!global.localStorage.getItem(LIBRARY_LINK_TARGET_KEY)) {
        let touched = false;
        clean.forEach((it) => {
          if (
            it.id === "lib-bookmarks" &&
            it.package &&
            it.package.meta &&
            it.package.meta.author === "WidgetCraft" &&
            it.package.meta.version === "1.0"
          ) {
            const freshBm = WC.defaults.getDefaultPackageById("lib-bookmarks");
            if (freshBm) {
              it.package = freshBm;
              touched = true;
            }
          } else if (
            it.id === "lib-history" &&
            it.package &&
            it.package.meta &&
            it.package.meta.author === "WidgetCraft" &&
            it.package.meta.version === "2.1"
          ) {
            const freshHist = WC.defaults.getDefaultPackageById("lib-history");
            if (freshHist) {
              it.package = freshHist;
              touched = true;
            }
          }
        });
        if (touched) saveCustomLibrary(clean);
        global.localStorage.setItem(LIBRARY_LINK_TARGET_KEY, "1");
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
      schemaVersion: 5,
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
    MIN_CELL_SIZE,
    MAX_CELL_SIZE,
    MIN_COLS,
    MAX_COLS,
    MIN_ROWS,
    MAX_ROWS,
    VALID_PALETTES,
    PRESET_PALETTE_HEX,
    normalizeHexColor,
    normalizeCustomPalette,
    isGitHubPagesHost,
    getDefaultOpenLinksInNewTab,
    generateId,
    clampGridConfig,
    getCurrentScreenInfo,
    estimateScreenWorkspace,
    recommendGridForScreen,
    getPageGrid,
    getPageMinBounds,
    setPageGrid,
    getScreenDefaultPageId,
    bindScreenToPage,
    unbindScreen,
    getKnownBaseScreenKey,
    setKnownBaseScreenKey,
    isScreenPromptDismissed,
    dismissScreenPrompt,
    clearDismissedScreenPrompt,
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
