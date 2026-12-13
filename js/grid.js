/* ==========================================================================
   WidgetCraft — Full-Viewport Freeform 2D Coordinate Grid Engine
   Explicit (x, y, w, h) placement with pointer drag-to-move & drag-to-resize.
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  const SVG_EDIT =
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2.5 13.5h3l7.5-7.5-3-3-7.5 7.5v3z"/></svg>';
  const SVG_SHARE =
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 2.5v7.5M5 5.5L8 2.5l3 3M3 10.5v3h10v-3"/></svg>';
  const SVG_DELETE =
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  const SVG_RESIZE =
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M13 6v7H6M13 10v3h-3"/></svg>';

  const CUSTOM_PALETTE_PROPS = [
    "--color-paper",
    "--color-paper-2",
    "--color-paper-3",
    "--color-paper-hover",
    "--color-ink",
    "--color-ink-2",
    "--color-muted",
    "--color-muted-2",
    "--color-rule",
    "--color-rule-2",
    "--color-accent",
    "--color-accent-hover",
    "--color-accent-ink",
    "--color-accent-2",
    "--color-accent-2-ink",
    "--color-focus",
    "--color-error",
    "--color-error-ink",
    "--color-success",
    "--color-scrim",
    "--color-media-bg"
  ];

  function hexToRgb(hex) {
    const clean = String(hex || "").replace(/^#/, "");
    const full =
      clean.length === 3
        ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
        : clean.padEnd(6, "0").slice(0, 6);
    const num = parseInt(full, 16);
    if (!Number.isFinite(num)) return { r: 20, g: 19, b: 18 };
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function rgbToHex(r, g, b) {
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
    return (
      "#" +
      [clamp(r), clamp(g), clamp(b)]
        .map((c) => c.toString(16).padStart(2, "0"))
        .join("")
    );
  }

  function mixHex(hexA, hexB, weightB) {
    const w = Math.max(0, Math.min(1, Number(weightB) || 0));
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    return rgbToHex(
      a.r + (b.r - a.r) * w,
      a.g + (b.g - a.g) * w,
      a.b + (b.b - a.b) * w
    );
  }

  function relativeLuminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    const toLin = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
  }

  function getContrastRatio(hexA, hexB) {
    const la = relativeLuminance(hexA);
    const lb = relativeLuminance(hexB);
    const lighter = Math.max(la, lb);
    const darker = Math.min(la, lb);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function pickBestInk(bgHex) {
    const darkInk = "#121110";
    const lightInk = "#f7f6f2";
    return getContrastRatio(bgHex, darkInk) >= getContrastRatio(bgHex, lightInk)
      ? darkInk
      : lightInk;
  }

  function suggestSurfaceAndInk(paperHex) {
    const isLight = relativeLuminance(paperHex) > 0.36;
    const surface = isLight ? mixHex(paperHex, "#ffffff", 0.58) : mixHex(paperHex, "#ffffff", 0.07);
    const ink = isLight ? mixHex(paperHex, "#111110", 0.88) : mixHex(paperHex, "#f5f4f0", 0.92);
    return { surface, ink, isLight };
  }

  function buildCustomPaletteTokens(rawCustom) {
    const cp =
      WC.storage && typeof WC.storage.normalizeCustomPalette === "function"
        ? WC.storage.normalizeCustomPalette(rawCustom)
        : {
            paper: "#141312",
            surface: "#1d1b19",
            ink: "#ecebe8",
            accent: "#eb8a44",
            accent2: "#74aef0"
          };

    const isLight = relativeLuminance(cp.paper) > 0.36;
    const paper3 = isLight ? mixHex(cp.paper, "#000000", 0.06) : mixHex(cp.paper, "#000000", 0.24);
    const paperHover = isLight ? mixHex(cp.surface, cp.ink, 0.07) : mixHex(cp.surface, "#ffffff", 0.09);

    return {
      colorScheme: isLight ? "light" : "dark",
      palette: cp,
      tokens: {
        "--color-paper": cp.paper,
        "--color-paper-2": cp.surface,
        "--color-paper-3": paper3,
        "--color-paper-hover": paperHover,
        "--color-ink": cp.ink,
        "--color-ink-2": mixHex(cp.ink, cp.surface, 0.18),
        "--color-muted": mixHex(cp.ink, cp.surface, 0.42),
        "--color-muted-2": mixHex(cp.ink, cp.surface, 0.58),
        "--color-rule": mixHex(cp.surface, cp.ink, isLight ? 0.22 : 0.24),
        "--color-rule-2": mixHex(cp.surface, cp.ink, isLight ? 0.12 : 0.14),
        "--color-accent": cp.accent,
        "--color-accent-hover": isLight ? mixHex(cp.accent, "#000000", 0.12) : mixHex(cp.accent, "#ffffff", 0.12),
        "--color-accent-ink": pickBestInk(cp.accent),
        "--color-accent-2": cp.accent2,
        "--color-accent-2-ink": pickBestInk(cp.accent2),
        "--color-focus": cp.accent,
        "--color-error": isLight ? "#b83a32" : "#e06c64",
        "--color-error-ink": isLight ? "#faf8f7" : "#1a1110",
        "--color-success": isLight ? "#2e7d54" : "#67c493",
        "--color-scrim": isLight ? mixHex(cp.paper, "#ffffff", 0.08) : mixHex(cp.paper, "#000000", 0.35),
        "--color-media-bg": isLight ? mixHex(cp.paper, "#000000", 0.08) : mixHex(cp.paper, "#000000", 0.24)
      }
    };
  }

  function applyPaletteToRoot(root, settings) {
    const paletteId = settings.palette || "rim-night";
    const derived = buildCustomPaletteTokens(settings.customPalette);

    // Always keep custom palette swatch card preview updated
    root.style.setProperty("--swatch-custom-bg", derived.palette.paper);
    root.style.setProperty("--swatch-custom-ac", derived.palette.accent);

    root.setAttribute("data-palette", paletteId);

    if (paletteId === "custom") {
      root.style.colorScheme = derived.colorScheme;
      CUSTOM_PALETTE_PROPS.forEach((prop) => {
        if (derived.tokens[prop]) {
          root.style.setProperty(prop, derived.tokens[prop]);
        }
      });
    } else {
      root.style.colorScheme = "";
      CUSTOM_PALETTE_PROPS.forEach((prop) => {
        root.style.removeProperty(prop);
      });
    }
  }

  function createGridEngine(options) {
    const gridEl = options.gridEl;
    const guidesEl = options.guidesEl;
    const stageEl = options.stageEl;
    const stageBoxEl = options.stageBoxEl || null;
    const badgeEl = options.badgeEl;
    const wallpaperEl = options.wallpaperEl;
    const callbacks = options.callbacks || {};

    let editMode = false;
    let selectedId = null;
    let currentCols = 16;
    let currentRows = 9;
    let currentCellSize = 56;
    let currentGap = 8;
    let currentCanvasW = 1016;
    let currentCanvasH = 568;
    let currentScale = 1;
    let latestProfile = null;
    let activeGhost = null;

    function getWorkspaceEl() {
      if (stageBoxEl && stageBoxEl.parentElement) return stageBoxEl.parentElement;
      return stageEl ? stageEl.parentElement : null;
    }

    function updateBadge() {
      if (!badgeEl) return;
      const pct = Math.round(currentScale * 100);
      badgeEl.textContent =
        pct !== 100
          ? `${currentCols} × ${currentRows} 網格 (${currentCellSize}px · ${pct}%)`
          : `${currentCols} × ${currentRows} 網格 (${currentCellSize}px)`;
    }

    // Pure visual scaling only: NEVER mutates cols/rows/cellSize or widget coordinates
    function updateStageScale(profileArg) {
      const prof = profileArg || latestProfile;
      if (!stageEl || !prof) return currentScale;
      if (document.body && document.body.classList.contains("webshare-mode")) {
        currentScale = 1;
        stageEl.style.transform = "";
        if (stageBoxEl) {
          stageBoxEl.style.width = "";
          stageBoxEl.style.height = "";
        }
        return currentScale;
      }

      const workspaceEl = getWorkspaceEl();
      const padX = 32;
      const padY = 44;
      const availW = Math.max(
        240,
        workspaceEl && workspaceEl.clientWidth > 0
          ? workspaceEl.clientWidth - padX
          : (global.innerWidth || 1440) - padX
      );
      const availH = Math.max(
        200,
        workspaceEl && workspaceEl.clientHeight > 0
          ? workspaceEl.clientHeight - padY
          : (global.innerHeight || 900) - 96
      );

      const scaleMode = (prof.settings && prof.settings.scaleMode) === "contain" ? "contain" : "shrink";
      const fitScale = Math.min(availW / Math.max(1, currentCanvasW), availH / Math.max(1, currentCanvasH));
      let nextScale = scaleMode === "contain" ? Math.max(0.25, Math.min(2.5, fitScale)) : Math.max(0.25, Math.min(1, fitScale));
      if (Math.abs(nextScale - 1) < 0.005) nextScale = 1;
      currentScale = nextScale;

      stageEl.style.setProperty("--stage-scale", String(currentScale));
      stageEl.style.transform = currentScale === 1 ? "" : `scale(${currentScale})`;

      if (stageBoxEl) {
        stageBoxEl.style.width = Math.round(currentCanvasW * currentScale) + "px";
        stageBoxEl.style.height = Math.round(currentCanvasH * currentScale) + "px";
      }

      updateBadge();
      return currentScale;
    }

    function applyAppearanceAndGrid(profile) {
      const settings = profile.settings || {};
      const activePage = WC.storage.getActivePage(profile);
      const pageGrid = WC.storage.getPageGrid(profile, activePage);
      const root = document.documentElement;

      currentCols = pageGrid.cols;
      currentRows = pageGrid.rows;
      currentCellSize = pageGrid.cellSize;
      currentGap = settings.gap || 8;
      currentCanvasW = currentCols * currentCellSize + Math.max(0, currentCols - 1) * currentGap;
      currentCanvasH = currentRows * currentCellSize + Math.max(0, currentRows - 1) * currentGap;

      applyPaletteToRoot(root, settings);
      root.style.setProperty("--grid-cols", String(currentCols));
      root.style.setProperty("--grid-rows", String(currentRows));
      root.style.setProperty("--cell-size", currentCellSize + "px");
      root.style.setProperty("--grid-gap", currentGap + "px");
      root.style.setProperty("--bg-scrim-opacity", String((settings.bgScrim ?? 45) / 100));
      root.style.setProperty("--surface-alpha", (settings.surfaceAlpha ?? 100) + "%");

      const bgImg = (settings.bgImage || "").trim();
      if (wallpaperEl) {
        if (bgImg) {
          wallpaperEl.style.backgroundImage = `url("${bgImg.replace(/"/g, '\\"')}")`;
          document.body.classList.add("has-wallpaper");
        } else {
          wallpaperEl.style.backgroundImage = "";
          document.body.classList.remove("has-wallpaper");
        }
      }

      if (WC.sandbox && typeof WC.sandbox.syncThemeTokens === "function") {
        WC.sandbox.syncThemeTokens();
      }

      renderGuides();
      updateStageScale(profile);
    }

    function renderGuides() {
      if (!guidesEl) return;
      const needed = currentCols * currentRows;
      if (guidesEl.childElementCount === needed) return;
      guidesEl.innerHTML = "";
      const frag = document.createDocumentFragment();
      for (let i = 0; i < needed; i++) {
        const cell = document.createElement("div");
        cell.className = "grid-guide-cell";
        frag.appendChild(cell);
      }
      guidesEl.appendChild(frag);
    }

    function getDimensions() {
      return {
        cols: currentCols,
        rows: currentRows,
        cellSize: currentCellSize,
        gap: currentGap,
        scale: currentScale,
        canvasWidth: currentCanvasW,
        canvasHeight: currentCanvasH
      };
    }

    function setEditMode(flag) {
      editMode = Boolean(flag);
      document.body.classList.toggle("edit-mode", editMode);
      if (!editMode) {
        selectedId = null;
        clearSelectionVisuals();
      }
    }

    function isEditMode() {
      return editMode;
    }

    function setSelectedId(id) {
      selectedId = id || null;
      clearSelectionVisuals();
      if (selectedId) {
        const card = gridEl.querySelector(`.widget-card[data-id="${CSS.escape(selectedId)}"]`);
        if (card) card.classList.add("is-selected");
      }
    }

    function clearSelectionVisuals() {
      gridEl.querySelectorAll(".widget-card.is-selected").forEach((el) => {
        el.classList.remove("is-selected");
      });
    }

    function showGhost(x, y, w, h, valid, customLabel, isDropPreview) {
      if (!activeGhost) {
        activeGhost = document.createElement("div");
        activeGhost.className = "grid-ghost";
        const lbl = document.createElement("span");
        lbl.className = "grid-ghost-label";
        activeGhost.appendChild(lbl);
        gridEl.appendChild(activeGhost);
      }
      activeGhost.style.setProperty("--gx", String(x));
      activeGhost.style.setProperty("--gy", String(y));
      activeGhost.style.setProperty("--gw", String(w));
      activeGhost.style.setProperty("--gh", String(h));
      activeGhost.classList.toggle("is-invalid", !valid);
      activeGhost.classList.toggle("is-drop-preview", Boolean(isDropPreview));
      activeGhost.firstChild.textContent =
        typeof customLabel === "string" ? customLabel : `X${x} Y${y} (${w}×${h})${valid ? "" : " 重疊"}`;
    }

    function hideGhost() {
      if (activeGhost) {
        activeGhost.remove();
        activeGhost = null;
      }
    }

    function getCellFromClientPoint(clientX, clientY) {
      if (!gridEl) return { col: 1, row: 1, inside: false };
      const rect = gridEl.getBoundingClientRect();
      const inside =
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom;

      const scale = Math.max(0.1, currentScale || 1);
      const step = Math.max(1, currentCellSize + currentGap);
      const relX = (clientX - rect.left) / scale;
      const relY = (clientY - rect.top) / scale;
      const col = Math.max(1, Math.min(currentCols, Math.floor(relX / step) + 1));
      const row = Math.max(1, Math.min(currentRows, Math.floor(relY / step) + 1));
      return { col, row, inside };
    }

    function setUrlDragActive(flag) {
      document.body.classList.toggle("url-drag-active", Boolean(flag));
    }

    function flashWidget(widgetId) {
      if (!gridEl || !widgetId) return;
      const card = gridEl.querySelector(`.widget-card[data-id="${CSS.escape(widgetId)}"]`);
      if (!card) return;
      card.classList.remove("is-just-added");
      // Force reflow so rapid consecutive additions re-trigger the animation
      void card.offsetWidth;
      card.classList.add("is-just-added");
      setTimeout(() => {
        if (card.isConnected) card.classList.remove("is-just-added");
      }, 1500);
    }

    function beginPointerMove(e, card, widget) {
      if (!editMode || e.button !== 0) return;
      if (e.target.closest("button") || e.target.closest(".edit-float-bar")) return;

      e.preventDefault();
      setSelectedId(widget.id);
      if (callbacks.onSelectWidget) callbacks.onSelectWidget(widget.id);

      const stepX = Math.max(1, (currentCellSize + currentGap) * currentScale);
      const stepY = Math.max(1, (currentCellSize + currentGap) * currentScale);
      const startClientX = e.clientX;
      const startClientY = e.clientY;

      let moved = false;
      let targetX = widget.x;
      let targetY = widget.y;
      let valid = true;

      function onMove(ev) {
        const dx = ev.clientX - startClientX;
        const dy = ev.clientY - startClientY;
        if (!moved && Math.hypot(dx, dy) < 5) return;

        if (!moved) {
          moved = true;
          card.classList.add("is-dragging");
        }

        const nextX = Math.max(1, Math.min(currentCols - widget.w + 1, widget.x + Math.round(dx / stepX)));
        const nextY = Math.max(1, Math.min(currentRows - widget.h + 1, widget.y + Math.round(dy / stepY)));

        targetX = nextX;
        targetY = nextY;
        valid = WC.storage.isPlacementValid(
          latestProfile.widgets,
          { x: targetX, y: targetY, w: widget.w, h: widget.h },
          currentCols,
          currentRows,
          widget.id
        );
        showGhost(targetX, targetY, widget.w, widget.h, valid);
      }

      function onUp() {
        global.removeEventListener("pointermove", onMove);
        global.removeEventListener("pointerup", onUp);
        card.classList.remove("is-dragging");
        hideGhost();

        if (moved && valid && (targetX !== widget.x || targetY !== widget.y)) {
          if (callbacks.onMoveWidget) {
            callbacks.onMoveWidget(widget.id, targetX, targetY);
          }
        }
      }

      global.addEventListener("pointermove", onMove);
      global.addEventListener("pointerup", onUp);
    }

    function beginPointerResize(e, card, widget) {
      if (!editMode || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      setSelectedId(widget.id);
      if (callbacks.onSelectWidget) callbacks.onSelectWidget(widget.id);

      const stepX = Math.max(1, (currentCellSize + currentGap) * currentScale);
      const stepY = Math.max(1, (currentCellSize + currentGap) * currentScale);
      const startClientX = e.clientX;
      const startClientY = e.clientY;

      let targetW = widget.w;
      let targetH = widget.h;
      let valid = true;

      function onMove(ev) {
        const dx = ev.clientX - startClientX;
        const dy = ev.clientY - startClientY;

        targetW = Math.max(1, Math.min(currentCols - widget.x + 1, widget.w + Math.round(dx / stepX)));
        targetH = Math.max(1, Math.min(currentRows - widget.y + 1, widget.h + Math.round(dy / stepY)));

        valid = WC.storage.isPlacementValid(
          latestProfile.widgets,
          { x: widget.x, y: widget.y, w: targetW, h: targetH },
          currentCols,
          currentRows,
          widget.id
        );
        showGhost(widget.x, widget.y, targetW, targetH, valid);
      }

      function onUp() {
        global.removeEventListener("pointermove", onMove);
        global.removeEventListener("pointerup", onUp);
        hideGhost();

        if (valid && (targetW !== widget.w || targetH !== widget.h)) {
          if (callbacks.onResizeWidget) {
            callbacks.onResizeWidget(widget.id, targetW, targetH);
          }
        }
      }

      global.addEventListener("pointermove", onMove);
      global.addEventListener("pointerup", onUp);
    }

    function buildEditOverlay(card, widget) {
      const title = WC.widgets.getWidgetDisplayTitle(widget);
      const overlay = document.createElement("div");
      overlay.className = "widget-edit-overlay";
      overlay.setAttribute("tabindex", "0");
      overlay.setAttribute("role", "button");
      overlay.setAttribute("aria-label", `選取元件 ${title}（座標 X${widget.x} Y${widget.y}，尺寸 ${widget.w}×${widget.h}）`);

      // Floating top-right outside bar (title + coord + edit/share) — never blocks widget content
      const floatBar = document.createElement("div");
      floatBar.className = "edit-float-bar";

      const pill = document.createElement("span");
      pill.className = "edit-drag-pill";
      pill.textContent = title;

      const coordChip = document.createElement("span");
      coordChip.className = "edit-coord-chip";
      coordChip.textContent = `X${widget.x} Y${widget.y} ${widget.w}×${widget.h}`;

      const btnGroup = document.createElement("div");
      btnGroup.className = "edit-btn-group";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "edit-action-btn";
      editBtn.title = widget.type === "custom-script" ? "開啟微元件程式碼抽屜" : "開啟元件設定抽屜";
      editBtn.setAttribute("aria-label", `編輯 ${title}`);
      editBtn.innerHTML = SVG_EDIT;
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (callbacks.onEditWidget) callbacks.onEditWidget(widget.id);
      });
      btnGroup.appendChild(editBtn);

      if (widget.type === "custom-script") {
        const shareBtn = document.createElement("button");
        shareBtn.type = "button";
        shareBtn.className = "edit-action-btn";
        shareBtn.title = "開啟分享 JSON 抽屜";
        shareBtn.setAttribute("aria-label", `分享 ${title} 的 JSON`);
        shareBtn.innerHTML = SVG_SHARE;
        shareBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (callbacks.onShareWidget) callbacks.onShareWidget(widget.id);
        });
        btnGroup.appendChild(shareBtn);
      }

      floatBar.append(pill, coordChip, btnGroup);
      overlay.appendChild(floatBar);

      // Floating top-right corner delete button
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "edit-corner-btn edit-corner-delete";
      delBtn.title = `刪除 ${title}`;
      delBtn.setAttribute("aria-label", `刪除 ${title}`);
      delBtn.innerHTML = SVG_DELETE;
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (callbacks.onDeleteWidget) callbacks.onDeleteWidget(widget.id);
      });
      overlay.appendChild(delBtn);

      // Floating bottom-right corner resize handle
      const resizeBtn = document.createElement("button");
      resizeBtn.type = "button";
      resizeBtn.className = "edit-corner-btn resize-handle";
      resizeBtn.title = "拖拉調整尺寸";
      resizeBtn.setAttribute("aria-label", `拖拉調整 ${title} 尺寸`);
      resizeBtn.innerHTML = SVG_RESIZE;
      resizeBtn.addEventListener("pointerdown", (e) => beginPointerResize(e, card, widget));
      overlay.appendChild(resizeBtn);

      overlay.addEventListener("pointerdown", (e) => beginPointerMove(e, card, widget));
      overlay.addEventListener("keydown", (e) => {
        if (!editMode || e.target !== overlay) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setSelectedId(widget.id);
          if (callbacks.onSelectWidget) callbacks.onSelectWidget(widget.id);
        }
      });
      overlay.addEventListener("dblclick", (e) => {
        if (!editMode || e.target.closest("button")) return;
        e.stopPropagation();
        if (callbacks.onEditWidget) callbacks.onEditWidget(widget.id);
      });

      return overlay;
    }

    function renderEmptyState(profile) {
      const box = document.createElement("div");
      box.className = "grid-empty-state";

      const pages = profile && Array.isArray(profile.pages) ? profile.pages : [];
      const activePage = pages.find((p) => p.id === profile.activePageId) || pages[0];
      const pageLabel = activePage && activePage.name ? `「${activePage.name}」` : "此分頁";

      const h2 = document.createElement("h2");
      h2.textContent = `${pageLabel}尚未放置元件`;

      const desc = document.createElement("p");
      desc.textContent = "你可以新增搜尋列、固定捷徑，或從內建與自訂微元件庫自由擺放在此分頁的網格座標。";

      const actions = document.createElement("div");
      actions.className = "empty-state-actions";

      const btnAdd = document.createElement("button");
      btnAdd.type = "button";
      btnAdd.className = "btn btn-primary";
      btnAdd.textContent = "新增元件";
      btnAdd.addEventListener("click", () => {
        if (callbacks.onOpenAdd) callbacks.onOpenAdd();
      });

      const btnFill = document.createElement("button");
      btnFill.type = "button";
      btnFill.className = "btn btn-secondary";
      btnFill.textContent = "填入示範元件至此頁";
      btnFill.title = "僅在此空白分頁填入示範元件，保留所有外觀樣式與其他分頁";
      btnFill.addEventListener("click", () => {
        if (callbacks.onFillCurrentPageDefault) callbacks.onFillCurrentPageDefault();
      });

      actions.append(btnAdd, btnFill);

      if (pages.length > 1) {
        const btnDelPage = document.createElement("button");
        btnDelPage.type = "button";
        btnDelPage.className = "btn btn-danger-ghost";
        btnDelPage.textContent = "刪除此空白分頁";
        btnDelPage.addEventListener("click", () => {
          if (callbacks.onDeleteCurrentPage) callbacks.onDeleteCurrentPage();
        });
        actions.appendChild(btnDelPage);
      }

      box.append(h2, desc, actions);
      gridEl.appendChild(box);
    }

    function render(profile) {
      latestProfile = profile;
      applyAppearanceAndGrid(profile);
      gridEl.innerHTML = "";

      if (!profile.widgets || profile.widgets.length === 0) {
        renderEmptyState(profile);
        return;
      }

      profile.widgets.forEach((widget) => {
        const clampedW = Math.max(1, Math.min(currentCols, widget.w || 1));
        const clampedH = Math.max(1, Math.min(currentRows, widget.h || 1));
        const clampedX = Math.max(1, Math.min(currentCols - clampedW + 1, widget.x || 1));
        const clampedY = Math.max(1, Math.min(currentRows - clampedH + 1, widget.y || 1));

        const card = document.createElement("article");
        const nearRight = clampedX + clampedW - 1 >= currentCols - 1 && clampedW <= 2;
        card.className =
          "widget-card" +
          (selectedId === widget.id ? " is-selected" : "") +
          (nearRight ? " is-near-right" : "");
        card.dataset.id = widget.id;
        card.dataset.type = widget.type;
        card.dataset.w = String(clampedW);
        card.dataset.h = String(clampedH);
        card.style.setProperty("--x", String(clampedX));
        card.style.setProperty("--y", String(clampedY));
        card.style.setProperty("--w", String(clampedW));
        card.style.setProperty("--h", String(clampedH));

        // Floating top-right outside title & quick actions (revealed on hover, zero space stolen from widget body)
        if (widget.type === "custom-script") {
          const title = WC.widgets.getWidgetDisplayTitle(widget);
          const floatHead = document.createElement("div");
          floatHead.className = "widget-float-head";

          const titleSpan = document.createElement("span");
          titleSpan.className = "widget-float-title";
          titleSpan.textContent = title;

          const quickBar = document.createElement("div");
          quickBar.className = "widget-quick-actions";

          const qEdit = document.createElement("button");
          qEdit.type = "button";
          qEdit.className = "quick-btn";
          qEdit.title = "編輯微元件程式碼";
          qEdit.setAttribute("aria-label", `編輯 ${title} 程式碼`);
          qEdit.innerHTML = SVG_EDIT;
          qEdit.addEventListener("click", (e) => {
            e.stopPropagation();
            if (callbacks.onEditWidget) callbacks.onEditWidget(widget.id);
          });

          const qShare = document.createElement("button");
          qShare.type = "button";
          qShare.className = "quick-btn";
          qShare.title = "分享此元件 JSON";
          qShare.setAttribute("aria-label", `分享 ${title} JSON`);
          qShare.innerHTML = SVG_SHARE;
          qShare.addEventListener("click", (e) => {
            e.stopPropagation();
            if (callbacks.onShareWidget) callbacks.onShareWidget(widget.id);
          });

          quickBar.append(qEdit, qShare);
          floatHead.append(titleSpan, quickBar);
          card.appendChild(floatHead);
        }

        const body = document.createElement("div");
        body.className = "widget-body";
        card.appendChild(body);

        const overlay = buildEditOverlay(card, widget);
        card.appendChild(overlay);

        // Append card into live DOM BEFORE rendering widget content so timers/Shadow DOM see isConnected === true
        gridEl.appendChild(card);

        WC.widgets.renderWidgetContent(body, widget, {
          onMutate: () => {
            if (callbacks.onSilentSave) callbacks.onSilentSave();
          },
          getOpenInNewTab: () =>
            Boolean(latestProfile && latestProfile.settings && latestProfile.settings.openLinksInNewTab)
        });
      });
    }

    // On window resize: ONLY update pure visual scale (never recalculate grid cols/rows or push widgets)
    let resizeRaf = 0;
    if (typeof global.addEventListener === "function") {
      global.addEventListener("resize", () => {
        if (!latestProfile) return;
        if (resizeRaf && typeof global.cancelAnimationFrame === "function") {
          global.cancelAnimationFrame(resizeRaf);
        }
        const run = () => {
          resizeRaf = 0;
          updateStageScale(latestProfile);
          if (callbacks.onViewportResize) callbacks.onViewportResize();
        };
        if (typeof global.requestAnimationFrame === "function") {
          resizeRaf = global.requestAnimationFrame(run);
        } else {
          run();
        }
      });
    }

    function syncLinkTargets(profileArg) {
      const prof = profileArg || latestProfile;
      if (prof) latestProfile = prof;
      const globalNewTab = Boolean(prof && prof.settings && prof.settings.openLinksInNewTab);
      if (gridEl) {
        gridEl.querySelectorAll(".widget-card[data-type='shortcut'] a.w-shortcut").forEach((a) => {
          const mode = a.dataset.openMode || "inherit";
          const shouldNewTab = mode === "new" ? true : mode === "same" ? false : globalNewTab;
          if (shouldNewTab) {
            a.target = "_blank";
            a.rel = "noopener noreferrer";
          } else {
            a.removeAttribute("target");
            a.removeAttribute("rel");
          }
        });
      }
      if (WC.sandbox && typeof WC.sandbox.syncThemeTokens === "function") {
        WC.sandbox.syncThemeTokens();
      }
    }

    return {
      render,
      setEditMode,
      isEditMode,
      setSelectedId,
      getDimensions,
      applyAppearanceAndGrid,
      updateStageScale,
      syncLinkTargets,
      getCellFromClientPoint,
      showDropGhost: (x, y, w, h, valid, label) => showGhost(x, y, w, h, valid, label, true),
      hideDropGhost: hideGhost,
      setUrlDragActive,
      flashWidget
    };
  }

  WC.grid = {
    createGridEngine,
    getContrastRatio,
    suggestSurfaceAndInk,
    buildCustomPaletteTokens
  };
})(window);
