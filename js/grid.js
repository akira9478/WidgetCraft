/* ==========================================================================
   WidgetCraft — Desktop-Only Unit Grid Engine (CSS Grid + HTML5 Drag & Drop)
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  function createGridEngine(options) {
    const gridEl = options.gridEl;
    const badgeEl = options.badgeEl;
    const callbacks = options.callbacks || {};

    let editMode = false;
    let draggedId = null;

    function applyGridSettings(settings) {
      const root = document.documentElement;
      const cols = settings.cols || 16;
      const cellSize = settings.cellSize || 64;
      const gap = settings.gap || 12;

      root.style.setProperty("--grid-cols", String(cols));
      root.style.setProperty("--cell-size", cellSize + "px");
      root.style.setProperty("--grid-gap", gap + "px");
      root.setAttribute("data-theme", settings.theme === "light" ? "light" : "dark");

      if (badgeEl) {
        badgeEl.textContent = `${cols} 欄 × ${cellSize}px 桌面網格`;
      }
    }

    function setEditMode(flag) {
      editMode = Boolean(flag);
      document.body.classList.toggle("edit-mode", editMode);

      const cards = gridEl.querySelectorAll(".widget-card");
      cards.forEach((card) => {
        card.setAttribute("draggable", editMode ? "true" : "false");
      });
    }

    function isEditMode() {
      return editMode;
    }

    function buildEditOverlay(widget, maxCols) {
      const overlay = document.createElement("div");
      overlay.className = "widget-edit-overlay";

      const topRow = document.createElement("div");
      topRow.className = "edit-top-row";

      const pill = document.createElement("span");
      pill.className = "edit-drag-pill";
      pill.textContent = "⋮⋮ " + WC.widgets.getWidgetDisplayTitle(widget);

      const btnGroup = document.createElement("div");
      btnGroup.className = "edit-btn-group";

      // Edit button
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "edit-mini-btn";
      editBtn.title = widget.type === "custom-script" ? "編輯程式碼與微元件設定" : "編輯元件設定";
      editBtn.textContent = widget.type === "custom-script" ? "</>" : "⚙";
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (callbacks.onEditWidget) callbacks.onEditWidget(widget.id);
      });
      btnGroup.appendChild(editBtn);

      // Share button for custom micro-widgets
      if (widget.type === "custom-script") {
        const shareBtn = document.createElement("button");
        shareBtn.type = "button";
        shareBtn.className = "edit-mini-btn";
        shareBtn.title = "分享此元件 (JSON)";
        shareBtn.textContent = "⤴";
        shareBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (callbacks.onShareWidget) callbacks.onShareWidget(widget.id);
        });
        btnGroup.appendChild(shareBtn);
      }

      // Delete button
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "edit-mini-btn danger";
      delBtn.title = "刪除元件";
      delBtn.textContent = "✕";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (callbacks.onDeleteWidget) callbacks.onDeleteWidget(widget.id);
      });
      btnGroup.appendChild(delBtn);

      topRow.appendChild(pill);
      topRow.appendChild(btnGroup);
      overlay.appendChild(topRow);

      // Size steppers (W & H)
      const sizeBar = document.createElement("div");
      sizeBar.className = "edit-size-bar";

      const wStepper = document.createElement("div");
      wStepper.className = "size-stepper";
      const wDec = document.createElement("button");
      wDec.type = "button";
      wDec.title = "減少寬度";
      wDec.textContent = "−";
      const wVal = document.createElement("span");
      wVal.textContent = `W:${widget.w}`;
      const wInc = document.createElement("button");
      wInc.type = "button";
      wInc.title = "增加寬度";
      wInc.textContent = "+";

      wDec.addEventListener("click", (e) => {
        e.stopPropagation();
        if (widget.w > 1 && callbacks.onResizeWidget) {
          callbacks.onResizeWidget(widget.id, widget.w - 1, widget.h);
        }
      });
      wInc.addEventListener("click", (e) => {
        e.stopPropagation();
        if (widget.w < maxCols && callbacks.onResizeWidget) {
          callbacks.onResizeWidget(widget.id, widget.w + 1, widget.h);
        }
      });
      wStepper.append(wDec, wVal, wInc);

      const hStepper = document.createElement("div");
      hStepper.className = "size-stepper";
      const hDec = document.createElement("button");
      hDec.type = "button";
      hDec.title = "減少高度";
      hDec.textContent = "−";
      const hVal = document.createElement("span");
      hVal.textContent = `H:${widget.h}`;
      const hInc = document.createElement("button");
      hInc.type = "button";
      hInc.title = "增加高度";
      hInc.textContent = "+";

      hDec.addEventListener("click", (e) => {
        e.stopPropagation();
        if (widget.h > 1 && callbacks.onResizeWidget) {
          callbacks.onResizeWidget(widget.id, widget.w, widget.h - 1);
        }
      });
      hInc.addEventListener("click", (e) => {
        e.stopPropagation();
        if (widget.h < 12 && callbacks.onResizeWidget) {
          callbacks.onResizeWidget(widget.id, widget.w, widget.h + 1);
        }
      });
      hStepper.append(hDec, hVal, hInc);

      sizeBar.append(wStepper, hStepper);
      overlay.appendChild(sizeBar);

      return overlay;
    }

    function attachDragHandlers(card, widgetId) {
      card.addEventListener("dragstart", (e) => {
        if (!editMode) {
          e.preventDefault();
          return;
        }
        draggedId = widgetId;
        card.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", widgetId);
      });

      card.addEventListener("dragover", (e) => {
        if (!editMode || !draggedId || draggedId === widgetId) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        card.classList.add("drag-over");
      });

      card.addEventListener("dragleave", () => {
        card.classList.remove("drag-over");
      });

      card.addEventListener("drop", (e) => {
        if (!editMode) return;
        e.preventDefault();
        card.classList.remove("drag-over");
        const sourceId = draggedId || e.dataTransfer.getData("text/plain");
        if (sourceId && sourceId !== widgetId && callbacks.onReorderWidget) {
          callbacks.onReorderWidget(sourceId, widgetId);
        }
      });

      card.addEventListener("dragend", () => {
        draggedId = null;
        gridEl.querySelectorAll(".widget-card").forEach((el) => {
          el.classList.remove("dragging", "drag-over");
        });
      });
    }

    function render(profile) {
      applyGridSettings(profile.settings);
      gridEl.innerHTML = "";
      const maxCols = profile.settings.cols || 16;

      profile.widgets.forEach((widget) => {
        const clampedW = Math.max(1, Math.min(maxCols, widget.w || 1));
        const clampedH = Math.max(1, Math.min(12, widget.h || 1));

        const card = document.createElement("article");
        card.className = "widget-card";
        card.dataset.id = widget.id;
        card.dataset.type = widget.type;
        card.dataset.w = String(clampedW);
        card.dataset.h = String(clampedH);
        card.style.setProperty("--w", String(clampedW));
        card.style.setProperty("--h", String(clampedH));
        card.setAttribute("draggable", editMode ? "true" : "false");

        const body = document.createElement("div");
        body.className = "widget-body";
        card.appendChild(body);

        // Quick hover actions for custom micro-widgets (Share & Edit Code)
        if (widget.type === "custom-script") {
          const quickBar = document.createElement("div");
          quickBar.className = "widget-quick-actions";

          const qEdit = document.createElement("button");
          qEdit.type = "button";
          qEdit.className = "quick-btn";
          qEdit.title = "編輯微元件程式碼";
          qEdit.textContent = "</>";
          qEdit.addEventListener("click", (e) => {
            e.stopPropagation();
            if (callbacks.onEditWidget) callbacks.onEditWidget(widget.id);
          });

          const qShare = document.createElement("button");
          qShare.type = "button";
          qShare.className = "quick-btn";
          qShare.title = "分享此元件 (複製 / 下載 JSON)";
          qShare.textContent = "⤴";
          qShare.addEventListener("click", (e) => {
            e.stopPropagation();
            if (callbacks.onShareWidget) callbacks.onShareWidget(widget.id);
          });

          quickBar.append(qEdit, qShare);
          card.appendChild(quickBar);
        }

        // Edit Mode Overlay
        const overlay = buildEditOverlay(widget, maxCols);
        card.appendChild(overlay);

        // Render widget inner content
        WC.widgets.renderWidgetContent(body, widget, {
          onMutate: () => {
            if (callbacks.onSilentSave) callbacks.onSilentSave();
          }
        });

        attachDragHandlers(card, widget.id);
        gridEl.appendChild(card);
      });
    }

    return {
      render,
      setEditMode,
      isEditMode,
      applyGridSettings
    };
  }

  WC.grid = {
    createGridEngine
  };
})(window);
