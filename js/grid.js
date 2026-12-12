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
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 4.5h10M6 4.5V3h4v1.5M5 4.5v8.5h6v-8.5"/></svg>';
  const SVG_RESIZE =
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M13 6v7H6M13 10v3h-3"/></svg>';

  function createGridEngine(options) {
    const gridEl = options.gridEl;
    const guidesEl = options.guidesEl;
    const stageEl = options.stageEl;
    const badgeEl = options.badgeEl;
    const wallpaperEl = options.wallpaperEl;
    const callbacks = options.callbacks || {};

    let editMode = false;
    let selectedId = null;
    let currentCols = 16;
    let currentRows = 9;
    let currentCellSize = 72;
    let currentGap = 8;
    let latestProfile = null;
    let activeGhost = null;

    function computeSquareMetrics(profile) {
      const settings = profile.settings || {};
      const gap = settings.gap || 8;
      const workspaceEl = stageEl ? stageEl.parentElement : null;

      // Measure actual workspace inner space (excluding 16px padding on each side)
      const pad = 32;
      const availW = Math.max(
        640,
        workspaceEl && workspaceEl.clientWidth > 0 ? workspaceEl.clientWidth - pad : (global.innerWidth || 1440) - pad
      );
      const availH = Math.max(
        420,
        workspaceEl && workspaceEl.clientHeight > 0 ? workspaceEl.clientHeight - pad : (global.innerHeight || 900) - 84
      );

      let maxRight = 0;
      let maxBottom = 0;
      (profile.widgets || []).forEach((w) => {
        maxRight = Math.max(maxRight, (w.x || 1) + (w.w || 1) - 1);
        maxBottom = Math.max(maxBottom, (w.y || 1) + (w.h || 1) - 1);
      });

      const fixedCell = [56, 64, 72, 84, 96].includes(Number(settings.cellSize))
        ? Number(settings.cellSize)
        : null;

      let cols;
      let cellSize;

      if (fixedCell) {
        // Strict fixed pixel square: never fluctuates, never displaces existing widgets
        cellSize = fixedCell;
        const fitCols = Math.max(8, Math.floor((availW + gap) / (cellSize + gap)));
        cols = Math.max(fitCols, maxRight);
      } else {
        // Auto-fit by chosen column count: keep 1:1 squares and fit full default viewport height without clipping
        cols = [12, 16, 20].includes(Number(settings.cols)) ? Number(settings.cols) : 16;
        const maxCellW = Math.floor((availW - (cols - 1) * gap) / cols);
        if (cols >= 16) {
          const targetRows =
            typeof settings.rowsMode === "number" && settings.rowsMode >= 6
              ? Math.max(settings.rowsMode, maxBottom)
              : Math.max(8, maxBottom);
          const maxCellH = Math.floor((availH - (targetRows - 1) * gap) / targetRows);
          cellSize = Math.max(44, Math.min(maxCellW, maxCellH));
        } else {
          cellSize = Math.max(44, maxCellW);
        }
      }

      const fitRows = Math.max(4, Math.floor((availH + gap) / (cellSize + gap)));
      const minRows =
        typeof settings.rowsMode === "number" && settings.rowsMode >= 6
          ? Math.max(settings.rowsMode, fitRows)
          : fitRows;

      const rows = Math.max(minRows, maxBottom);
      return { cols, rows, cellSize, gap, isFixed: Boolean(fixedCell) };
    }

    function fitWidgetsIntoCols(profile, cols) {
      let changed = false;
      const placed = [];
      (profile.widgets || []).forEach((w) => {
        const origW = w.w;
        const origX = w.x;
        const origY = w.y;

        if (w.w > cols) w.w = cols;
        if (w.x + w.w - 1 > cols) {
          w.x = Math.max(1, cols - w.w + 1);
        }
        if (!WC.storage.isPlacementValid(placed, w, cols, null)) {
          const slot = WC.storage.findFreeSlot(placed, w.w, w.h, cols, Math.max(12, currentRows));
          w.x = slot.x;
          w.y = slot.y;
        }
        if (w.w !== origW || w.x !== origX || w.y !== origY) {
          changed = true;
        }
        placed.push(w);
      });
      return changed;
    }

    function applyAppearanceAndGrid(profile, allowReflow) {
      const settings = profile.settings || {};
      const root = document.documentElement;
      let metrics = computeSquareMetrics(profile);

      // Only reflow widgets when the user explicitly chose a narrower auto column count
      if (allowReflow && !metrics.isFixed && fitWidgetsIntoCols(profile, metrics.cols)) {
        metrics = computeSquareMetrics(profile);
        if (callbacks.onSilentSave) callbacks.onSilentSave();
      }

      currentCols = metrics.cols;
      currentRows = metrics.rows;
      currentCellSize = metrics.cellSize;
      currentGap = metrics.gap;

      root.setAttribute("data-palette", settings.palette || "rim-night");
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

      if (badgeEl) {
        badgeEl.textContent = `${currentCols} × ${currentRows} 正方網格 (${currentCellSize}×${currentCellSize}px)`;
      }

      if (WC.sandbox && typeof WC.sandbox.syncThemeTokens === "function") {
        WC.sandbox.syncThemeTokens();
      }

      renderGuides();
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
      return { cols: currentCols, rows: currentRows, cellSize: currentCellSize, gap: currentGap };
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

    function showGhost(x, y, w, h, valid) {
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
      activeGhost.firstChild.textContent = `X${x} Y${y} (${w}×${h})${valid ? "" : " 重疊"}`;
    }

    function hideGhost() {
      if (activeGhost) {
        activeGhost.remove();
        activeGhost = null;
      }
    }

    function beginPointerMove(e, card, widget) {
      if (!editMode || e.button !== 0) return;
      if (e.target.closest("button")) return;

      e.preventDefault();
      setSelectedId(widget.id);
      if (callbacks.onSelectWidget) callbacks.onSelectWidget(widget.id);

      const rect = gridEl.getBoundingClientRect();
      const stepX = (rect.width + currentGap) / currentCols;
      const stepY = (rect.height + currentGap) / currentRows;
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

      const rect = gridEl.getBoundingClientRect();
      const stepX = (rect.width + currentGap) / currentCols;
      const stepY = (rect.height + currentGap) / currentRows;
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

      const head = document.createElement("div");
      head.className = "edit-overlay-head";

      const pill = document.createElement("span");
      pill.className = "edit-drag-pill";
      pill.textContent = title;

      const btnGroup = document.createElement("div");
      btnGroup.className = "edit-btn-group";

      // Spacious 32px Edit button
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "edit-action-btn";
      editBtn.title = widget.type === "custom-script" ? "開啟微元件程式碼抽屜" : "開啟元件設定抽屜";
      editBtn.setAttribute("aria-label", `編輯 ${title}`);
      editBtn.innerHTML = SVG_EDIT + (widget.w >= 3 ? "<span>編輯</span>" : "");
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

      // Spacious 32px Delete button
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "edit-action-btn danger";
      delBtn.title = "刪除此元件";
      delBtn.setAttribute("aria-label", `刪除 ${title}`);
      delBtn.innerHTML = SVG_DELETE;
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (callbacks.onDeleteWidget) callbacks.onDeleteWidget(widget.id);
      });
      btnGroup.appendChild(delBtn);

      head.append(pill, btnGroup);
      overlay.appendChild(head);

      const foot = document.createElement("div");
      foot.className = "edit-overlay-foot";

      const coordChip = document.createElement("span");
      coordChip.className = "edit-coord-chip";
      coordChip.textContent = `X${widget.x} Y${widget.y} ${widget.w}×${widget.h}`;

      const resizeBtn = document.createElement("button");
      resizeBtn.type = "button";
      resizeBtn.className = "resize-handle";
      resizeBtn.title = "拖拉調整尺寸";
      resizeBtn.setAttribute("aria-label", `拖拉調整 ${title} 尺寸`);
      resizeBtn.innerHTML = SVG_RESIZE;
      resizeBtn.addEventListener("pointerdown", (e) => beginPointerResize(e, card, widget));

      foot.append(coordChip, resizeBtn);
      overlay.appendChild(foot);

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
        card.className = "widget-card" + (selectedId === widget.id ? " is-selected" : "");
        card.dataset.id = widget.id;
        card.dataset.type = widget.type;
        card.dataset.w = String(clampedW);
        card.dataset.h = String(clampedH);
        card.style.setProperty("--x", String(clampedX));
        card.style.setProperty("--y", String(clampedY));
        card.style.setProperty("--w", String(clampedW));
        card.style.setProperty("--h", String(clampedH));

        // Non-overlapping instrument header strip for custom micro-widgets (resolves Gate 73)
        if (widget.type === "custom-script") {
          const title = WC.widgets.getWidgetDisplayTitle(widget);
          const customHead = document.createElement("div");
          customHead.className = "widget-custom-head";

          const titleSpan = document.createElement("span");
          titleSpan.className = "widget-custom-title";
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
          customHead.append(titleSpan, quickBar);
          card.appendChild(customHead);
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
          }
        });
      });
    }

    // Keep fixed-pixel grids completely still on resize; only scale CSS --cell-size in auto mode
    let resizeTimer = null;
    if (typeof global.addEventListener === "function") {
      global.addEventListener("resize", () => {
        if (!latestProfile) return;
        const fixedCell = [56, 64, 72, 84, 96].includes(Number(latestProfile.settings && latestProfile.settings.cellSize));
        if (fixedCell) return;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          applyAppearanceAndGrid(latestProfile, false);
        }, 160);
      });
    }

    return {
      render,
      setEditMode,
      isEditMode,
      setSelectedId,
      getDimensions,
      applyAppearanceAndGrid,
      fitWidgetsIntoCols
    };
  }

  WC.grid = {
    createGridEngine
  };
})(window);
