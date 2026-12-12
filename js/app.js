/* ==========================================================================
   WidgetCraft — Application Controller (Drawers, Freeform Grid & Appearance)
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  let profile = null;
  let gridEngine = null;

  let selectedWidgetId = null;
  let editingWidgetId = null;
  let editorWidgetId = null;
  let sharingWidgetId = null;
  let lastFocusedBeforeDrawer = null;

  // ---------- Toast Utility (Supports Optional Action Button for User-Confirmed Permissions) ----------
  function showToast(message, type, action) {
    const container = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = "toast " + (type || "info");

    const textSpan = document.createElement("span");
    textSpan.textContent = message;
    el.appendChild(textSpan);

    let ttl = 2800;
    if (action && typeof action.onClick === "function") {
      ttl = 9000;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "toast-action-btn";
      btn.textContent = action.label || "確認";
      btn.addEventListener("click", () => {
        el.remove();
        action.onClick();
      });
      el.appendChild(btn);
    }

    container.appendChild(el);
    setTimeout(() => {
      if (!el.isConnected) return;
      el.style.opacity = "0";
      el.style.transition = "opacity 220ms cubic-bezier(0.16, 1, 0.3, 1)";
      setTimeout(() => el.remove(), 240);
    }, ttl);
  }

  // ---------- Drawer Helpers (With Focus Move & Restore) ----------
  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (!hasOpenModal()) {
      lastFocusedBeforeDrawer = document.activeElement;
    }
    el.classList.remove("hidden");
    const firstFocusable = el.querySelector("button, input:not([type='hidden']), select, textarea");
    if (firstFocusable && typeof firstFocusable.focus === "function") {
      firstFocusable.focus();
    }
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
    if (!hasOpenModal() && lastFocusedBeforeDrawer && typeof lastFocusedBeforeDrawer.focus === "function") {
      lastFocusedBeforeDrawer.focus();
      lastFocusedBeforeDrawer = null;
    }
  }

  function closeAllModals() {
    document.querySelectorAll(".modal-backdrop").forEach((m) => m.classList.add("hidden"));
    if (lastFocusedBeforeDrawer && typeof lastFocusedBeforeDrawer.focus === "function") {
      lastFocusedBeforeDrawer.focus();
      lastFocusedBeforeDrawer = null;
    }
  }

  function hasOpenModal() {
    return Boolean(document.querySelector(".modal-backdrop:not(.hidden)"));
  }

  // ---------- Multi-Page Grid Tabs (Shared Settings, Per-Page Freeform Grid) ----------
  function renderPageTabs() {
    const listEl = document.getElementById("page-tabs-list");
    const addBtn = document.getElementById("btn-add-page");
    const nameInput = document.getElementById("page-name-input");
    const delBtn = document.getElementById("btn-delete-page");
    if (!listEl || !profile) return;

    const activePage = WC.storage.getActivePage(profile);
    listEl.innerHTML = "";

    profile.pages.forEach((page) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "page-tab" + (page.id === activePage.id ? " active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", page.id === activePage.id ? "true" : "false");
      btn.textContent = page.name;
      btn.title = `${page.name}（${page.widgets.length} 個元件）`;
      btn.addEventListener("click", () => {
        if (page.id !== profile.activePageId) {
          switchPage(page.id);
        }
      });
      listEl.appendChild(btn);
    });

    if (addBtn) {
      addBtn.disabled = profile.pages.length >= WC.storage.MAX_PAGES;
    }
    if (nameInput && document.activeElement !== nameInput) {
      nameInput.value = activePage.name;
    }
    if (delBtn) {
      delBtn.disabled = profile.pages.length <= 1;
    }
  }

  function switchPage(pageId) {
    const target = WC.storage.setActivePage(profile, pageId);
    if (!target) return;
    selectedWidgetId = null;
    gridEngine.setSelectedId(null);
    persistAndRender();
  }

  function handleAddPage() {
    const created = WC.storage.addPage(profile);
    if (!created) {
      showToast(`最多可建立 ${WC.storage.MAX_PAGES} 個網格分頁`, "error");
      return;
    }
    selectedWidgetId = null;
    gridEngine.setSelectedId(null);
    persistAndRender();
    showToast(`已新增並切換至「${created.name}」`, "success");
  }

  function handleRenameActivePage(nextName) {
    const activePage = WC.storage.getActivePage(profile);
    if (!activePage) return;
    const prev = activePage.name;
    const updated = WC.storage.renamePage(profile, activePage.id, nextName);
    if (!updated) return;
    const nameInput = document.getElementById("page-name-input");
    if (nameInput) nameInput.value = updated.name;
    if (updated.name !== prev) {
      WC.storage.saveProfile(profile);
      renderPageTabs();
      showToast(`分頁已更名為「${updated.name}」`, "success");
    }
  }

  function handleDeleteActivePage() {
    const activePage = WC.storage.getActivePage(profile);
    if (!activePage || profile.pages.length <= 1) return;
    const count = activePage.widgets.length;
    if (count > 0) {
      const ok = global.confirm(
        `分頁「${activePage.name}」內有 ${count} 個元件，刪除分頁將一併移除這些元件與其本機資料。確定刪除嗎？`
      );
      if (!ok) return;
    }
    const res = WC.storage.deletePage(profile, activePage.id);
    if (!res.ok) {
      showToast(res.error, "error");
      return;
    }
    selectedWidgetId = null;
    gridEngine.setSelectedId(null);
    persistAndRender();
    showToast(`已刪除分頁「${res.removed.name}」`, "info");
  }

  function handleMoveSelectedWidgetToPage(targetPageId) {
    if (!selectedWidgetId || !targetPageId) return;
    const dims = gridEngine.getDimensions();
    const res = WC.storage.moveWidgetToPage(profile, selectedWidgetId, targetPageId, dims.cols, dims.rows);
    if (!res.ok) {
      showToast(res.error, "error");
      return;
    }
    selectedWidgetId = null;
    gridEngine.setSelectedId(null);
    persistAndRender();
    showToast(`已移至分頁「${res.targetPage.name}」`, "success");
  }

  function handleFillCurrentPageWithDefaults() {
    const activePage = WC.storage.getActivePage(profile);
    if (!activePage) return;
    const sample = WC.defaults.createDefaultProfile();
    const dims = gridEngine.getDimensions();
    const cols = dims.cols || (profile.settings && profile.settings.cols) || 16;
    const rows = dims.rows || 10;
    const cloned = [];

    (sample.widgets || []).forEach((w) => {
      const copy = JSON.parse(JSON.stringify(w));
      copy.id = WC.storage.generateId("w");
      copy.w = Math.max(1, Math.min(cols, copy.w || 1));
      copy.h = Math.max(1, Math.min(12, copy.h || 1));
      copy.x = Math.min(Math.max(1, copy.x || 1), cols - copy.w + 1);
      copy.y = Math.max(1, copy.y || 1);
      if (!WC.storage.isPlacementValid(cloned, copy, cols, null)) {
        const slot = WC.storage.findFreeSlot(cloned, copy.w, copy.h, cols, rows);
        copy.x = slot.x;
        copy.y = slot.y;
      }
      cloned.push(copy);
    });

    activePage.widgets = cloned;
    profile.widgets = activePage.widgets;
    selectedWidgetId = null;
    gridEngine.setSelectedId(null);
    persistAndRender();
    showToast(`已於「${activePage.name}」填入示範元件（保留所有樣式與其他分頁）`, "success");
  }

  // ---------- Core State Operations ----------
  function persistAndRender() {
    WC.storage.saveProfile(profile);
    renderPageTabs();
    gridEngine.render(profile);
    syncSelectedToolbar();
  }

  function findWidget(id) {
    return profile.widgets.find((w) => w.id === id) || null;
  }

  function selectWidget(id) {
    selectedWidgetId = id || null;
    gridEngine.setSelectedId(selectedWidgetId);
    syncSelectedToolbar();
  }

  function syncSelectedToolbar() {
    const idleEl = document.getElementById("edit-idle-hint");
    const barEl = document.getElementById("selected-toolbar");
    if (!idleEl || !barEl) return;

    const w = selectedWidgetId ? findWidget(selectedWidgetId) : null;
    if (!gridEngine || !gridEngine.isEditMode() || !w) {
      idleEl.classList.remove("hidden");
      barEl.classList.add("hidden");
      return;
    }

    idleEl.classList.add("hidden");
    barEl.classList.remove("hidden");

    const dims = gridEngine.getDimensions();
    document.getElementById("selected-widget-name").textContent = WC.widgets.getWidgetDisplayTitle(w);
    document.getElementById("selected-widget-coord").textContent = `X${w.x} Y${w.y} ${w.w}×${w.h}`;
    document.getElementById("sel-w-val").textContent = `W${w.w}`;
    document.getElementById("sel-h-val").textContent = `H${w.h}`;

    document.getElementById("sel-w-dec").disabled = w.w <= 1;
    document.getElementById("sel-w-inc").disabled =
      w.x + w.w > dims.cols ||
      !WC.storage.isPlacementValid(profile.widgets, { x: w.x, y: w.y, w: w.w + 1, h: w.h }, dims.cols, dims.rows, w.id);

    document.getElementById("sel-h-dec").disabled = w.h <= 1;
    document.getElementById("sel-h-inc").disabled =
      w.y + w.h > dims.rows ||
      !WC.storage.isPlacementValid(profile.widgets, { x: w.x, y: w.y, w: w.w, h: w.h + 1 }, dims.cols, dims.rows, w.id);

    document.getElementById("sel-btn-share").classList.toggle("hidden", w.type !== "custom-script");

    const moveSel = document.getElementById("sel-move-page");
    if (moveSel) {
      if (profile.pages.length > 1) {
        moveSel.innerHTML = "";
        const defOpt = document.createElement("option");
        defOpt.value = "";
        defOpt.textContent = "移至分頁…";
        moveSel.appendChild(defOpt);
        profile.pages.forEach((p) => {
          if (p.id === profile.activePageId) return;
          const opt = document.createElement("option");
          opt.value = p.id;
          opt.textContent = `移至「${p.name}」`;
          moveSel.appendChild(opt);
        });
        moveSel.value = "";
        moveSel.classList.remove("hidden");
      } else {
        moveSel.classList.add("hidden");
      }
    }
  }

  function toggleEditMode(forceState) {
    const next = typeof forceState === "boolean" ? forceState : !gridEngine.isEditMode();
    gridEngine.setEditMode(next);
    if (!next) selectedWidgetId = null;

    const btn = document.getElementById("btn-toggle-edit");
    const label = document.getElementById("edit-btn-label");
    const banner = document.getElementById("edit-banner");
    btn.classList.toggle("active-edit", next);
    label.textContent = next ? "完成排版" : "編輯排版";
    banner.classList.toggle("hidden", !next);
    syncSelectedToolbar();
  }

  function moveWidget(widgetId, newX, newY) {
    const w = findWidget(widgetId);
    if (!w) return;
    const dims = gridEngine.getDimensions();
    const candidate = { x: newX, y: newY, w: w.w, h: w.h };
    if (!WC.storage.isPlacementValid(profile.widgets, candidate, dims.cols, dims.rows, w.id)) {
      showToast("目標位置與其他元件重疊", "error");
      return;
    }
    w.x = newX;
    w.y = newY;
    persistAndRender();
  }

  function resizeWidget(widgetId, newW, newH) {
    const w = findWidget(widgetId);
    if (!w) return;
    const dims = gridEngine.getDimensions();
    const safeW = Math.max(1, Math.min(dims.cols - w.x + 1, newW));
    const safeH = Math.max(1, Math.min(dims.rows - w.y + 1, newH));
    const candidate = { x: w.x, y: w.y, w: safeW, h: safeH };
    if (!WC.storage.isPlacementValid(profile.widgets, candidate, dims.cols, dims.rows, w.id)) {
      showToast("調整後的尺寸與相鄰元件重疊", "error");
      return;
    }
    w.w = safeW;
    w.h = safeH;
    if (w.type === "custom-script" && w.package && w.package.meta) {
      w.package.meta.defaultSize = { w: w.w, h: w.h };
    }
    persistAndRender();
  }

  function deleteWidget(widgetId) {
    const w = findWidget(widgetId);
    if (!w) return;
    const title = WC.widgets.getWidgetDisplayTitle(w);
    if (!global.confirm(`確定要刪除元件「${title}」嗎？`)) return;

    const activePage = WC.storage.getActivePage(profile);
    activePage.widgets = activePage.widgets.filter((item) => item.id !== widgetId);
    profile.widgets = activePage.widgets;
    if (w.type === "custom-script") {
      WC.storage.removeWidgetStorage(widgetId);
    }
    if (selectedWidgetId === widgetId) {
      selectedWidgetId = null;
    }
    persistAndRender();
  }

  // ---------- Add Built-in Primitives (Search & Shortcut Only) ----------
  function addBuiltInWidget(type) {
    const dims = gridEngine.getDimensions();
    let widget = null;

    if (type === "search") {
      const w = Math.min(8, dims.cols);
      const slot = WC.storage.findFreeSlot(profile.widgets, w, 1, dims.cols, dims.rows);
      widget = {
        id: WC.storage.generateId("w-search"),
        type: "search",
        x: slot.x,
        y: slot.y,
        w,
        h: 1,
        config: {
          mode: "google",
          aiProvider: "chatgpt",
          placeholder: "輸入關鍵字搜尋，或切換 AI 引擎提問",
          newTab: true
        }
      };
    } else if (type === "shortcut") {
      const slot = WC.storage.findFreeSlot(profile.widgets, 1, 1, dims.cols, dims.rows);
      widget = {
        id: WC.storage.generateId("s"),
        type: "shortcut",
        x: slot.x,
        y: slot.y,
        w: 1,
        h: 1,
        config: {
          label: "新捷徑",
          url: "https://github.com",
          icon: "LK",
          useFavicon: true
        }
      };
    }

    if (!widget) return;
    profile.widgets.push(widget);
    persistAndRender();
    closeModal("modal-add");

    if (type === "shortcut") {
      openBuiltInConfigModal(widget.id);
    }
  }

  function installCustomPackage(pkg, openEditorAfter) {
    const validated = WC.sandbox.validateShareableWidget(pkg);
    if (!validated.valid) {
      showToast(validated.error, "error");
      return null;
    }

    const cleanPkg = validated.package;
    const dims = gridEngine.getDimensions();
    const w = Math.min(dims.cols, cleanPkg.meta.defaultSize.w);
    const h = Math.min(dims.rows, cleanPkg.meta.defaultSize.h);
    const slot = WC.storage.findFreeSlot(profile.widgets, w, h, dims.cols, dims.rows);

    const widget = {
      id: WC.storage.generateId("w-custom"),
      type: "custom-script",
      x: slot.x,
      y: slot.y,
      w,
      h,
      package: cleanPkg
    };

    profile.widgets.push(widget);
    persistAndRender();
    closeModal("modal-add");

    if (openEditorAfter) {
      openCodeEditorModal(widget.id);
    }
    return widget;
  }

  function renderBuiltInMicroCatalog() {
    const host = document.getElementById("builtin-micro-list");
    if (!host) return;
    host.innerHTML = "";
    WC.defaults.CUSTOM_TEMPLATES.forEach((tpl) => {
      const card = document.createElement("div");
      card.className = "catalog-card";
      const ds = (tpl.package.meta && tpl.package.meta.defaultSize) || { w: 3, h: 3 };

      card.innerHTML = `
        <div class="catalog-lead">
          <div class="catalog-icon" aria-hidden="true"><span>${escapeHtml(tpl.code || "JS")}</span></div>
          <div class="catalog-info">
            <h3>${escapeHtml(tpl.package.meta.name)}</h3>
            <p>${escapeHtml(tpl.summary || "")}</p>
            <span class="size-tag">開源微元件 · 預設 ${ds.w} × ${ds.h}</span>
          </div>
        </div>
      `;

      const actions = document.createElement("div");
      actions.className = "catalog-actions";

      const btnAdd = document.createElement("button");
      btnAdd.type = "button";
      btnAdd.className = "btn btn-primary btn-sm";
      btnAdd.textContent = "加入桌面";
      btnAdd.addEventListener("click", () => {
        installCustomPackage(JSON.parse(JSON.stringify(tpl.package)), false);
      });

      const btnEdit = document.createElement("button");
      btnEdit.type = "button";
      btnEdit.className = "btn btn-secondary btn-sm";
      btnEdit.textContent = "改原始碼";
      btnEdit.addEventListener("click", () => {
        installCustomPackage(JSON.parse(JSON.stringify(tpl.package)), true);
      });

      actions.append(btnAdd, btnEdit);
      card.appendChild(actions);
      host.appendChild(card);
    });
  }

  function renderCustomTemplatesCatalog() {
    renderBuiltInMicroCatalog();
    // 1. Render permanent pinned entry (cannot be deleted)
    const pinnedHost = document.getElementById("pinned-custom-entry");
    if (pinnedHost) {
      const blank = WC.defaults.BLANK_CUSTOM_TEMPLATE;
      pinnedHost.innerHTML = `
        <div class="catalog-card">
          <div class="catalog-lead">
            <div class="catalog-icon" aria-hidden="true"><span>${escapeHtml(blank.code)}</span></div>
            <div class="catalog-info">
              <h3>建立空白自訂微元件（常駐）</h3>
              <p>${escapeHtml(blank.summary)}</p>
              <span class="size-tag">預設 ${blank.package.meta.defaultSize.w} × ${blank.package.meta.defaultSize.h}</span>
            </div>
          </div>
          <div class="catalog-actions">
            <button type="button" class="btn btn-primary btn-sm" id="btn-create-blank-custom">建立並編輯</button>
          </div>
        </div>
      `;
      pinnedHost.querySelector("#btn-create-blank-custom").addEventListener("click", () => {
        installCustomPackage(JSON.parse(JSON.stringify(blank.package)), true);
      });
    }

    // 2. Render dynamic user library (grows on import/save, items can be deleted)
    const list = document.getElementById("custom-template-list");
    list.innerHTML = "";
    const items = WC.storage.loadCustomLibrary();

    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "panel-desc";
      empty.textContent = "目前微元件庫為空。可由上方「建立空白自訂微元件」、從「匯入微元件 JSON」收錄，或點擊「恢復預設清單」。";
      list.appendChild(empty);
      return;
    }

    items.forEach((tpl) => {
      const card = document.createElement("div");
      card.className = "catalog-card";

      const ds = (tpl.package.meta && tpl.package.meta.defaultSize) || { w: 3, h: 3 };
      card.innerHTML = `
        <div class="catalog-lead">
          <div class="catalog-icon" aria-hidden="true"><span>${escapeHtml(tpl.code || "JS")}</span></div>
          <div class="catalog-info">
            <h3>${escapeHtml(tpl.package.meta.name)}</h3>
            <p>${escapeHtml(tpl.summary || "")}</p>
            <span class="size-tag">預設 ${ds.w} × ${ds.h}</span>
          </div>
        </div>
      `;

      const actions = document.createElement("div");
      actions.className = "catalog-actions";

      const btnAdd = document.createElement("button");
      btnAdd.type = "button";
      btnAdd.className = "btn btn-primary btn-sm";
      btnAdd.textContent = "加入";
      btnAdd.addEventListener("click", () => {
        installCustomPackage(JSON.parse(JSON.stringify(tpl.package)), false);
      });

      const btnAddEdit = document.createElement("button");
      btnAddEdit.type = "button";
      btnAddEdit.className = "btn btn-secondary btn-sm";
      btnAddEdit.textContent = "編輯";
      btnAddEdit.addEventListener("click", () => {
        installCustomPackage(JSON.parse(JSON.stringify(tpl.package)), true);
      });

      const btnShare = document.createElement("button");
      btnShare.type = "button";
      btnShare.className = "btn btn-secondary btn-sm";
      btnShare.textContent = "分享";
      btnShare.addEventListener("click", () => {
        openShareWidgetModal(null, JSON.parse(JSON.stringify(tpl.package)));
      });

      const btnDel = document.createElement("button");
      btnDel.type = "button";
      btnDel.className = "btn btn-danger-ghost btn-sm";
      btnDel.textContent = "移除";
      btnDel.title = "從微元件庫移除（不影響桌面已放置的元件）";
      btnDel.addEventListener("click", () => {
        WC.storage.removeFromCustomLibrary(tpl.id);
        renderCustomTemplatesCatalog();
      });

      actions.append(btnAdd, btnAddEdit, btnShare, btnDel);
      card.appendChild(actions);
      list.appendChild(card);
    });
  }

  function refreshAiPromptOutput() {
    const goal = document.getElementById("ai-prompt-goal").value;
    const detailEl = document.getElementById("ai-prompt-detail");
    const detail = detailEl ? detailEl.value : "";
    const w = document.getElementById("ai-prompt-w").value;
    const h = document.getElementById("ai-prompt-h").value;
    document.getElementById("ai-prompt-output").value = WC.defaults.buildAiWidgetPrompt(goal, w, h, detail);
  }

  function switchAddTab(tabId) {
    document.querySelectorAll("#modal-add .tab-btn").forEach((b) => {
      const isSelected = b.dataset.tab === tabId;
      b.classList.toggle("active", isSelected);
      b.setAttribute("aria-selected", String(isSelected));
    });
    document.querySelectorAll("#modal-add .tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === tabId);
    });
    if (tabId === "tab-ai-prompt") {
      refreshAiPromptOutput();
    } else if (tabId === "tab-custom-new") {
      renderCustomTemplatesCatalog();
    }
  }

  // ---------- Built-in Widget Config Drawer ----------
  function openWidgetEditor(widgetId) {
    const w = findWidget(widgetId);
    if (!w) return;
    if (w.type === "custom-script") {
      openCodeEditorModal(widgetId);
    } else {
      openBuiltInConfigModal(widgetId);
    }
  }

  function openBuiltInConfigModal(widgetId) {
    const w = findWidget(widgetId);
    if (!w) return;
    editingWidgetId = widgetId;

    const dims = gridEngine.getDimensions();
    const titleEl = document.getElementById("modal-config-title");
    const fieldsEl = document.getElementById("widget-config-fields");

    titleEl.textContent = "編輯元件：" + WC.widgets.getWidgetDisplayTitle(w);

    const cfgX = document.getElementById("cfg-x");
    const cfgY = document.getElementById("cfg-y");
    const cfgW = document.getElementById("cfg-w");
    const cfgH = document.getElementById("cfg-h");

    cfgX.max = String(dims.cols);
    cfgY.max = String(dims.rows);
    cfgW.max = String(dims.cols);
    cfgH.max = String(dims.rows);

    cfgX.value = String(w.x);
    cfgY.value = String(w.y);
    cfgW.value = String(w.w);
    cfgH.value = String(w.h);
    fieldsEl.innerHTML = "";

    const cfg = w.config || {};

    if (w.type === "shortcut") {
      fieldsEl.innerHTML = `
        <div class="form-group">
          <label for="f-label">顯示名稱</label>
          <input type="text" id="f-label" value="${escapeAttr(cfg.label || "")}" required />
        </div>
        <div class="form-group">
          <label for="f-url">目標網址 (URL)</label>
          <input type="url" id="f-url" value="${escapeAttr(cfg.url || "https://")}" placeholder="https://example.com" required />
        </div>
        <div class="form-group">
          <label for="f-icon">備用縮寫文字（2 字內，無圖示時顯示）</label>
          <input type="text" id="f-icon" value="${escapeAttr(cfg.icon || "")}" maxlength="3" />
        </div>
        <label class="checkbox-row">
          <input type="checkbox" id="f-favicon" ${cfg.useFavicon !== false ? "checked" : ""} />
          <span>自動抓取網站 Favicon（無法載入時顯示縮寫文字）</span>
        </label>
      `;
    } else if (w.type === "search") {
      const providerOptions = Object.keys(WC.widgets.AI_PROVIDERS)
        .map((k) => `<option value="${k}" ${cfg.aiProvider === k ? "selected" : ""}>${WC.widgets.AI_PROVIDERS[k].name}</option>`)
        .join("");

      fieldsEl.innerHTML = `
        <div class="form-row-2">
          <div class="form-group">
            <label for="f-search-mode">預設搜尋模式</label>
            <select id="f-search-mode">
              <option value="google" ${cfg.mode !== "ai" ? "selected" : ""}>Google 搜尋</option>
              <option value="ai" ${cfg.mode === "ai" ? "selected" : ""}>AI 提問</option>
            </select>
          </div>
          <div class="form-group">
            <label for="f-search-ai">預設 AI 引擎</label>
            <select id="f-search-ai">${providerOptions}</select>
          </div>
        </div>
        <div class="form-group">
          <label for="f-search-ph">輸入框提示文字</label>
          <input type="text" id="f-search-ph" value="${escapeAttr(cfg.placeholder || "")}" />
        </div>
        <label class="checkbox-row">
          <input type="checkbox" id="f-search-newtab" ${cfg.newTab !== false ? "checked" : ""} />
          <span>於新分頁開啟結果</span>
        </label>
      `;
    }

    openModal("modal-widget-config");
  }

  function handleSaveBuiltInConfig(e) {
    e.preventDefault();
    const w = findWidget(editingWidgetId);
    if (!w) return;

    const dims = gridEngine.getDimensions();
    const nextX = Math.max(1, Math.min(dims.cols, parseInt(document.getElementById("cfg-x").value, 10) || w.x));
    const nextY = Math.max(1, Math.min(dims.rows, parseInt(document.getElementById("cfg-y").value, 10) || w.y));
    const nextW = Math.max(1, Math.min(dims.cols, parseInt(document.getElementById("cfg-w").value, 10) || w.w));
    const nextH = Math.max(1, Math.min(dims.rows, parseInt(document.getElementById("cfg-h").value, 10) || w.h));

    if (!WC.storage.isPlacementValid(profile.widgets, { x: nextX, y: nextY, w: nextW, h: nextH }, dims.cols, dims.rows, w.id)) {
      showToast("指定的座標與尺寸超出邊界或與其他元件重疊", "error");
      return;
    }

    w.x = nextX;
    w.y = nextY;
    w.w = nextW;
    w.h = nextH;

    if (w.type === "shortcut") {
      w.config = {
        label: document.getElementById("f-label").value.trim() || "捷徑",
        url: WC.widgets.safeHttpUrl(document.getElementById("f-url").value),
        icon: document.getElementById("f-icon").value.trim() || "LK",
        useFavicon: document.getElementById("f-favicon").checked
      };
    } else if (w.type === "search") {
      w.config = {
        mode: document.getElementById("f-search-mode").value,
        aiProvider: document.getElementById("f-search-ai").value,
        placeholder: document.getElementById("f-search-ph").value.trim(),
        newTab: document.getElementById("f-search-newtab").checked
      };
    }

    persistAndRender();
    closeModal("modal-widget-config");
  }

  // ---------- Custom Micro-Widget Code Editor Drawer ----------
  function openCodeEditorModal(widgetId) {
    const w = findWidget(widgetId);
    if (!w || w.type !== "custom-script") return;
    editorWidgetId = widgetId;

    const dims = gridEngine.getDimensions();
    const pkg = WC.sandbox.toShareablePackage(w);
    document.getElementById("ed-name").value = pkg.meta.name;
    document.getElementById("ed-author").value = pkg.meta.author;
    document.getElementById("ed-version").value = pkg.meta.version;
    document.getElementById("ed-w").max = String(dims.cols);
    document.getElementById("ed-h").max = String(dims.rows);
    document.getElementById("ed-w").value = String(w.w);
    document.getElementById("ed-h").value = String(w.h);
    document.getElementById("ed-html").value = pkg.html;
    document.getElementById("ed-css").value = pkg.css;
    document.getElementById("ed-js").value = pkg.js;

    openModal("modal-code-editor");
    runEditorPreview();
  }

  function getEditorDraftPackage() {
    const dims = gridEngine.getDimensions();
    const w = Math.max(1, Math.min(dims.cols, parseInt(document.getElementById("ed-w").value, 10) || 3));
    const h = Math.max(1, Math.min(dims.rows, parseInt(document.getElementById("ed-h").value, 10) || 3));
    return {
      widgetType: "custom-script",
      meta: {
        name: document.getElementById("ed-name").value.trim() || "未命名微元件",
        author: document.getElementById("ed-author").value.trim() || "YourName",
        version: document.getElementById("ed-version").value.trim() || "1.0",
        defaultSize: { w, h }
      },
      html: document.getElementById("ed-html").value,
      css: document.getElementById("ed-css").value,
      js: document.getElementById("ed-js").value
    };
  }

  function runEditorPreview() {
    const pkg = getEditorDraftPackage();
    const dims = gridEngine.getDimensions();
    const cell = dims.cellSize || 72;
    const gap = profile.settings.gap || 8;
    const pxW = Math.min(340, pkg.meta.defaultSize.w * cell + (pkg.meta.defaultSize.w - 1) * gap);
    const pxH = Math.min(420, pkg.meta.defaultSize.h * cell + (pkg.meta.defaultSize.h - 1) * gap);

    const previewHost = document.getElementById("editor-preview-host");
    const sizeLabel = document.getElementById("preview-size-label");
    const errEl = document.getElementById("editor-preview-error");

    previewHost.style.width = pxW + "px";
    previewHost.style.height = pxH + "px";
    sizeLabel.textContent = `(${pkg.meta.defaultSize.w}×${pkg.meta.defaultSize.h})`;
    errEl.classList.add("hidden");
    errEl.textContent = "";

    WC.sandbox.mountMicroWidget(previewHost, pkg, "preview-" + (editorWidgetId || "tmp"), {
      previewMode: true,
      onError: (msg) => {
        errEl.textContent = "執行錯誤：" + msg;
        errEl.classList.remove("hidden");
      }
    });
  }

  function saveEditorChanges() {
    const w = findWidget(editorWidgetId);
    if (!w) return;
    const dims = gridEngine.getDimensions();
    const pkg = getEditorDraftPackage();
    const nextW = pkg.meta.defaultSize.w;
    const nextH = pkg.meta.defaultSize.h;

    if (!WC.storage.isPlacementValid(profile.widgets, { x: w.x, y: w.y, w: nextW, h: nextH }, dims.cols, dims.rows, w.id)) {
      showToast("調整後的微元件尺寸會與其他元件重疊，請縮小尺寸或先移動位置", "error");
      return;
    }

    w.w = nextW;
    w.h = nextH;
    w.package = pkg;
    persistAndRender();
    closeModal("modal-code-editor");
  }

  // ---------- Share Single Micro-Widget Drawer ----------
  function openShareWidgetModal(widgetId, overridePackage) {
    let pkg = overridePackage || null;
    if (!pkg) {
      const w = findWidget(widgetId);
      if (!w || w.type !== "custom-script") return;
      sharingWidgetId = widgetId;
      pkg = WC.sandbox.toShareablePackage(w);
    }

    const out = document.getElementById("share-widget-output");
    const summary = document.getElementById("share-widget-summary");
    summary.textContent = `元件「${pkg.meta.name}」v${pkg.meta.version}（建議尺寸 ${pkg.meta.defaultSize.w}×${pkg.meta.defaultSize.h}），可複製代碼或下載成 .widget.json 分享給他人。`;
    out.value = JSON.stringify(pkg, null, 2);
    out.dataset.filename = WC.sandbox.getWidgetFilename(pkg);
    openModal("modal-share-widget");
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {}
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    ta.remove();
    return ok;
  }

  // ---------- Import Single Widget JSON ----------
  function validateImportWidgetTextarea() {
    const raw = document.getElementById("import-widget-json").value.trim();
    const box = document.getElementById("import-widget-feedback");
    if (!raw) {
      box.className = "validation-box err";
      box.textContent = "請先貼上或載入微元件 JSON 內容。";
      return null;
    }
    const res = WC.sandbox.validateShareableWidget(raw);
    if (!res.valid) {
      box.className = "validation-box err";
      box.textContent = "驗證失敗：" + res.error;
      return null;
    }
    const m = res.package.meta;
    box.className = "validation-box ok";
    box.textContent = `驗證通過：「${m.name}」v${m.version}（作者：${m.author}，尺寸：${m.defaultSize.w}×${m.defaultSize.h}）`;
    return res.package;
  }

  // ---------- Appearance, Grid Ratio & Backup Drawer ----------
  function switchProfileTab(tabId) {
    document.querySelectorAll("[data-profile-tab]").forEach((btn) => {
      const isSelected = btn.dataset.profileTab === tabId;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-selected", String(isSelected));
    });
    document.querySelectorAll("#modal-profile .tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === tabId);
    });
    if (tabId === "ptab-permissions") {
      refreshPermissionsPanel();
    }
  }

  // ---------- User-Confirmed Optional Permissions Panel ----------
  async function refreshPermissionsPanel() {
    const dlStatus = document.getElementById("perm-downloads-status");
    const dlBtn = document.getElementById("btn-toggle-perm-downloads");
    const originInput = document.getElementById("perm-origin-input");
    const originBtn = document.getElementById("btn-grant-origin");
    const originList = document.getElementById("perm-origin-list");
    if (!dlStatus || !dlBtn || !originList) return;

    const supported = WC.sandbox.permissions.isSupported();
    if (!supported) {
      dlStatus.textContent = "僅於 Chrome / Edge 擴充套件模式可用";
      dlBtn.disabled = true;
      originInput.disabled = true;
      originBtn.disabled = true;
      originList.innerHTML = "";
      return;
    }

    dlBtn.disabled = false;
    originInput.disabled = false;
    originBtn.disabled = false;

    const all = await WC.sandbox.permissions.getAll();
    const hasDownloads = Array.isArray(all.permissions) && all.permissions.includes("downloads");
    dlStatus.textContent = hasDownloads ? "已授權（微元件可讀取下載紀錄）" : "未授權（預設關閉）";
    dlBtn.textContent = hasDownloads ? "撤銷授權" : "授權下載紀錄";
    dlBtn.dataset.granted = hasDownloads ? "1" : "0";
    dlBtn.className = hasDownloads ? "btn btn-danger-ghost btn-sm" : "btn btn-primary btn-sm";

    originList.innerHTML = "";
    const origins = (all.origins || []).filter((o) => o && o.startsWith("https://"));
    if (origins.length === 0) {
      const empty = document.createElement("p");
      empty.className = "panel-desc";
      empty.textContent = "目前尚未授權任何外部網域。";
      originList.appendChild(empty);
      return;
    }

    origins.forEach((originPattern) => {
      const row = document.createElement("div");
      row.className = "perm-origin-item";

      const urlSpan = document.createElement("span");
      urlSpan.className = "perm-origin-url";
      urlSpan.textContent = originPattern;

      const revokeBtn = document.createElement("button");
      revokeBtn.type = "button";
      revokeBtn.className = "btn btn-danger-ghost btn-xs";
      revokeBtn.textContent = "撤銷";
      revokeBtn.addEventListener("click", async () => {
        await WC.sandbox.permissions.remove({ origins: [originPattern] });
        refreshPermissionsPanel();
      });

      row.append(urlSpan, revokeBtn);
      originList.appendChild(row);
    });
  }

  function handleSandboxPermissionRequired(info) {
    if (!info || !WC.sandbox.permissions.isSupported()) return;
    if (info.kind === "downloads") {
      showToast("有微元件請求讀取「下載紀錄」權限", "info", {
        label: "確認授權",
        onClick: async () => {
          const ok = await WC.sandbox.permissions.request({ permissions: ["downloads"] });
          showToast(ok ? "已授權下載紀錄，請在元件內重新整理" : "未授予下載紀錄權限", ok ? "success" : "info");
          refreshPermissionsPanel();
        }
      });
    } else if (info.kind === "origin" && info.origin) {
      showToast(`有微元件請求跨網域連線：${info.label}`, "info", {
        label: "授權此網域",
        onClick: async () => {
          const ok = await WC.sandbox.permissions.request({ origins: [info.origin] });
          showToast(ok ? `已授權 ${info.label}，請在元件內重試` : "未授予網域權限", ok ? "success" : "info");
          refreshPermissionsPanel();
        }
      });
    }
  }

  function syncAppearanceDrawerFields() {
    const s = profile.settings;
    document.querySelectorAll("[data-palette-pick]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.palettePick === s.palette);
    });

    const urlInput = document.getElementById("bg-image-url");
    urlInput.value = s.bgImage && !s.bgImage.startsWith("data:") ? s.bgImage : "";

    const scrimEl = document.getElementById("bg-scrim-range");
    scrimEl.value = String(s.bgScrim ?? 45);
    document.getElementById("bg-scrim-val").textContent = `${scrimEl.value}%`;

    const alphaEl = document.getElementById("surface-alpha-range");
    alphaEl.value = String(s.surfaceAlpha ?? 100);
    document.getElementById("surface-alpha-val").textContent = `${alphaEl.value}%`;

    const cellSizeSelect = document.getElementById("setting-cell-size");
    const colsSelect = document.getElementById("setting-cols");
    const rowsSelect = document.getElementById("setting-cell");

    cellSizeSelect.value = String(s.cellSize || "auto");
    colsSelect.value = String(s.cols || 16);
    colsSelect.disabled = cellSizeSelect.value !== "auto";
    rowsSelect.value = String(s.rowsMode || "auto");

    const dims = gridEngine.getDimensions();
    document.getElementById("viewport-ratio-readout").textContent =
      `視窗 ${global.innerWidth} × ${global.innerHeight}，已自動填滿為 ${dims.cols} × ${dims.rows} 正方格（每格 ${dims.cellSize} × ${dims.cellSize}px）。`;
  }

  function openProfileModal(defaultTab) {
    syncAppearanceDrawerFields();
    const fb = document.getElementById("import-profile-feedback");
    fb.className = "validation-box hidden";
    fb.textContent = "";
    switchProfileTab(defaultTab || "ptab-grid");
    openModal("modal-profile");
  }

  // Compress local wallpaper file via canvas so it fits comfortably inside localStorage
  function handleLocalWallpaperUpload(file) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("請選擇有效的圖片檔案", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1920;
        const maxH = 1200;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL("image/jpeg", 0.82);

        profile.settings.bgImage = compressed;
        if (profile.settings.surfaceAlpha === 100) {
          profile.settings.surfaceAlpha = 88;
        }
        const saved = WC.storage.saveProfile(profile);
        if (!saved) {
          showToast("圖片容量超過瀏覽器本地儲存上限，請改用較小圖片或圖片網址", "error");
          profile.settings.bgImage = "";
          return;
        }
        gridEngine.applyAppearanceAndGrid(profile);
        syncAppearanceDrawerFields();
      };
      img.onerror = () => showToast("無法載入選取的圖片檔案", "error");
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }

  function handleImportProfileFile(file) {
    if (!file) return;
    const fb = document.getElementById("import-profile-feedback");
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const check = WC.storage.validateProfileObject(parsed);
        if (!check.valid) {
          fb.className = "validation-box err";
          fb.textContent = "備份檔結構驗證失敗：" + check.error;
          return;
        }
        const pageCount = check.profile.pages.length;
        const allWidgets = check.profile.pages.reduce((acc, p) => acc.concat(p.widgets || []), []);
        const total = allWidgets.length;
        const customCount = allWidgets.filter((w) => w.type === "custom-script").length;
        const confirmed = global.confirm(
          `驗證通過！此備份包含 ${pageCount} 個分頁、共 ${total} 個元件（含 ${customCount} 個自訂微元件）與 ${check.profile.settings.cols} 欄網格設定。\n\n確定要覆蓋目前本地設定並立即還原桌面嗎？`
        );
        if (!confirmed) {
          fb.className = "validation-box ok";
          fb.textContent = "已驗證備份檔，使用者取消了還原。";
          return;
        }
        profile = check.profile;
        selectedWidgetId = null;
        WC.storage.saveProfile(profile);
        if (check.widgetStorage) {
          WC.storage.restoreAllWidgetStorage(check.widgetStorage);
        }
        if (check.customLibrary) {
          WC.storage.saveCustomLibrary(check.customLibrary);
        }
        renderPageTabs();
        gridEngine.render(profile);
        syncSelectedToolbar();
        closeModal("modal-profile");
        showToast("已成功還原完整設定檔", "success");
      } catch (err) {
        fb.className = "validation-box err";
        fb.textContent = "無法解析 JSON 檔案：" + err.message;
      }
    };
    reader.onerror = () => {
      fb.className = "validation-box err";
      fb.textContent = "讀取檔案時發生錯誤。";
    };
    reader.readAsText(file, "utf-8");
  }

  // ---------- HTML Escaping Helpers ----------
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, "&#39;");
  }

  // ---------- Bind UI Events ----------
  function bindEvents() {
    // Topbar buttons
    document.getElementById("btn-add-widget").addEventListener("click", () => {
      renderCustomTemplatesCatalog();
      refreshAiPromptOutput();
      document.getElementById("import-widget-feedback").className = "validation-box hidden";
      openModal("modal-add");
    });

    document.getElementById("btn-toggle-edit").addEventListener("click", () => toggleEditMode());
    document.getElementById("btn-done-edit").addEventListener("click", () => toggleEditMode(false));

    // Appearance button opens Drawer directly to Palettes & Background tab
    document.getElementById("btn-theme").addEventListener("click", () => openProfileModal("ptab-appearance"));
    document.getElementById("btn-profile").addEventListener("click", () => openProfileModal("ptab-grid"));

    // Selected-Widget Spacious Action Bar (36px controls)
    document.getElementById("sel-w-dec").addEventListener("click", () => {
      const w = findWidget(selectedWidgetId);
      if (w && w.w > 1) resizeWidget(w.id, w.w - 1, w.h);
    });
    document.getElementById("sel-w-inc").addEventListener("click", () => {
      const w = findWidget(selectedWidgetId);
      if (w) resizeWidget(w.id, w.w + 1, w.h);
    });
    document.getElementById("sel-h-dec").addEventListener("click", () => {
      const w = findWidget(selectedWidgetId);
      if (w && w.h > 1) resizeWidget(w.id, w.w, w.h - 1);
    });
    document.getElementById("sel-h-inc").addEventListener("click", () => {
      const w = findWidget(selectedWidgetId);
      if (w) resizeWidget(w.id, w.w, w.h + 1);
    });
    document.getElementById("sel-btn-edit").addEventListener("click", () => {
      if (selectedWidgetId) openWidgetEditor(selectedWidgetId);
    });
    document.getElementById("sel-btn-share").addEventListener("click", () => {
      if (selectedWidgetId) openShareWidgetModal(selectedWidgetId);
    });
    document.getElementById("sel-btn-delete").addEventListener("click", () => {
      if (selectedWidgetId) deleteWidget(selectedWidgetId);
    });

    // Clicking empty grid canvas clears widget selection in Edit Mode
    document.getElementById("grid-stage").addEventListener("pointerdown", (e) => {
      if (gridEngine.isEditMode() && !e.target.closest(".widget-card")) {
        selectWidget(null);
      }
    });

    // Drawer close buttons & backdrop click
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.classList.add("hidden");
      });
    });

    // Add drawer tabs
    document.querySelectorAll("#modal-add .tab-btn").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => switchAddTab(tabBtn.dataset.tab));
    });

    document.getElementById("btn-reset-library").addEventListener("click", () => {
      WC.storage.resetCustomLibrary();
      renderCustomTemplatesCatalog();
    });

    // AI Prompt live generator & copy
    ["ai-prompt-goal", "ai-prompt-detail", "ai-prompt-w", "ai-prompt-h"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", refreshAiPromptOutput);
    });

    document.getElementById("btn-copy-ai-prompt").addEventListener("click", async () => {
      refreshAiPromptOutput();
      const ok = await copyTextToClipboard(document.getElementById("ai-prompt-output").value);
      showToast(ok ? "已複製 AI 製作 Prompt 到剪貼簿" : "複製失敗，請手動選取複製", ok ? "success" : "error");
    });

    document.getElementById("btn-go-import-tab").addEventListener("click", () => {
      switchAddTab("tab-custom-import");
      document.getElementById("import-widget-json").focus();
    });

    // Profile drawer tabs
    document.querySelectorAll("[data-profile-tab]").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => switchProfileTab(tabBtn.dataset.profileTab));
    });

    // Built-in catalog cards
    document.querySelectorAll("[data-add-builtin]").forEach((card) => {
      card.querySelector("button").addEventListener("click", () => {
        addBuiltInWidget(card.dataset.addBuiltin);
      });
    });

    // Palette picker buttons
    document.querySelectorAll("[data-palette-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        profile.settings.palette = btn.dataset.palettePick;
        WC.storage.saveProfile(profile);
        gridEngine.applyAppearanceAndGrid(profile);
        syncAppearanceDrawerFields();
      });
    });

    // Wallpaper URL / Upload / Clear / Sliders
    document.getElementById("btn-apply-bg-url").addEventListener("click", () => {
      const raw = document.getElementById("bg-image-url").value.trim();
      if (!raw) {
        showToast("請輸入圖片網址", "error");
        return;
      }
      profile.settings.bgImage = WC.widgets.safeHttpUrl(raw);
      if (profile.settings.surfaceAlpha === 100) {
        profile.settings.surfaceAlpha = 88;
      }
      WC.storage.saveProfile(profile);
      gridEngine.applyAppearanceAndGrid(profile);
      syncAppearanceDrawerFields();
    });

    document.getElementById("bg-image-file").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleLocalWallpaperUpload(file);
      e.target.value = "";
    });

    document.getElementById("btn-clear-bg").addEventListener("click", () => {
      profile.settings.bgImage = "";
      profile.settings.surfaceAlpha = 100;
      WC.storage.saveProfile(profile);
      gridEngine.applyAppearanceAndGrid(profile);
      syncAppearanceDrawerFields();
    });

    document.getElementById("bg-scrim-range").addEventListener("input", (e) => {
      const val = parseInt(e.target.value, 10) || 0;
      profile.settings.bgScrim = val;
      document.getElementById("bg-scrim-val").textContent = `${val}%`;
      WC.storage.saveProfile(profile);
      gridEngine.applyAppearanceAndGrid(profile);
    });

    document.getElementById("surface-alpha-range").addEventListener("input", (e) => {
      const val = parseInt(e.target.value, 10) || 100;
      profile.settings.surfaceAlpha = val;
      document.getElementById("surface-alpha-val").textContent = `${val}%`;
      WC.storage.saveProfile(profile);
      gridEngine.applyAppearanceAndGrid(profile);
    });

    // Import single micro-widget JSON
    document.getElementById("import-widget-file").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        document.getElementById("import-widget-json").value = String(reader.result || "");
        validateImportWidgetTextarea();
      };
      reader.readAsText(file, "utf-8");
      e.target.value = "";
    });

    document.getElementById("btn-validate-widget-json").addEventListener("click", () => {
      validateImportWidgetTextarea();
    });

    document.getElementById("btn-save-library-only").addEventListener("click", () => {
      const pkg = validateImportWidgetTextarea();
      if (!pkg) return;
      WC.storage.addToCustomLibrary(pkg);
      document.getElementById("import-widget-json").value = "";
      renderCustomTemplatesCatalog();
      switchAddTab("tab-custom-new");
      showToast(`已收錄「${pkg.meta.name}」至自訂微元件庫`, "success");
    });

    document.getElementById("btn-install-widget-json").addEventListener("click", () => {
      const pkg = validateImportWidgetTextarea();
      if (!pkg) return;
      const saveLib = document.getElementById("import-save-to-library");
      if (!saveLib || saveLib.checked) {
        WC.storage.addToCustomLibrary(pkg);
      }
      installCustomPackage(pkg, false);
      document.getElementById("import-widget-json").value = "";
    });

    // Built-in Config Form
    document.getElementById("widget-config-form").addEventListener("submit", handleSaveBuiltInConfig);
    document.getElementById("btn-config-delete").addEventListener("click", () => {
      if (editingWidgetId) {
        closeModal("modal-widget-config");
        deleteWidget(editingWidgetId);
      }
    });

    // Code Editor Tabs & Actions
    document.querySelectorAll(".code-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".code-tab").forEach((t) => t.classList.remove("active"));
        document.querySelectorAll(".code-editors .code-textarea").forEach((ta) => ta.classList.remove("active"));
        tab.classList.add("active");
        const target = document.getElementById("ed-" + tab.dataset.codeTab);
        if (target) target.classList.add("active");
      });
    });

    ["ed-html", "ed-css", "ed-js"].forEach((id) => {
      const ta = document.getElementById(id);
      ta.addEventListener("keydown", (e) => {
        if (e.key === "Tab") {
          e.preventDefault();
          const start = ta.selectionStart;
          const end = ta.selectionEnd;
          ta.value = ta.value.slice(0, start) + "  " + ta.value.slice(end);
          ta.selectionStart = ta.selectionEnd = start + 2;
        }
      });
    });

    document.getElementById("btn-run-preview").addEventListener("click", runEditorPreview);
    document.getElementById("ed-w").addEventListener("change", runEditorPreview);
    document.getElementById("ed-h").addEventListener("change", runEditorPreview);

    document.getElementById("btn-editor-save").addEventListener("click", saveEditorChanges);
    document.getElementById("btn-editor-save-lib").addEventListener("click", () => {
      const draft = getEditorDraftPackage();
      WC.storage.addToCustomLibrary(draft);
      renderCustomTemplatesCatalog();
      showToast(`已收錄「${draft.meta.name}」至自訂微元件庫`, "success");
    });
    document.getElementById("btn-editor-share").addEventListener("click", () => {
      const draft = getEditorDraftPackage();
      openShareWidgetModal(editorWidgetId, draft);
    });
    document.getElementById("btn-editor-delete").addEventListener("click", () => {
      if (editorWidgetId) {
        closeModal("modal-code-editor");
        deleteWidget(editorWidgetId);
      }
    });

    // Share Single Widget Drawer
    document.getElementById("btn-copy-widget-json").addEventListener("click", async () => {
      const text = document.getElementById("share-widget-output").value;
      const ok = await copyTextToClipboard(text);
      showToast(ok ? "已複製微元件 JSON 到剪貼簿" : "複製失敗，請手動選取複製", ok ? "success" : "error");
    });

    document.getElementById("btn-download-widget-json").addEventListener("click", () => {
      const out = document.getElementById("share-widget-output");
      try {
        const obj = JSON.parse(out.value);
        WC.storage.triggerJsonDownload(out.dataset.filename || "widget.json", obj);
        showToast("已匯出微元件 JSON 檔案", "success");
      } catch (err) {
        showToast("匯出失敗：" + err.message, "error");
      }
    });

    // Grid Settings (Square Cell Size + Cols + Rows Mode — Live Reactive)
    function applyGridControlsFromDrawer() {
      const rawCellSize = document.getElementById("setting-cell-size").value;
      const cellSize = rawCellSize === "auto" ? "auto" : parseInt(rawCellSize, 10) || "auto";
      const colsVal = parseInt(document.getElementById("setting-cols").value, 10);
      const cols = [12, 16, 20].includes(colsVal) ? colsVal : 16;
      const rawRows = document.getElementById("setting-cell").value;
      const rowsMode = rawRows === "auto" ? "auto" : parseInt(rawRows, 10) || "auto";

      profile.settings.cellSize = cellSize;
      profile.settings.cols = cols;
      profile.settings.rowsMode = rowsMode;

      if (cellSize === "auto") {
        gridEngine.fitWidgetsIntoCols(profile, cols);
      }
      persistAndRender();
      syncAppearanceDrawerFields();
    }

    document.getElementById("setting-cell-size").addEventListener("change", applyGridControlsFromDrawer);
    document.getElementById("setting-cols").addEventListener("change", applyGridControlsFromDrawer);
    document.getElementById("setting-cell").addEventListener("change", applyGridControlsFromDrawer);
    document.getElementById("btn-save-grid-settings").addEventListener("click", applyGridControlsFromDrawer);

    document.getElementById("btn-toggle-perm-downloads").addEventListener("click", async () => {
      const btn = document.getElementById("btn-toggle-perm-downloads");
      if (btn.dataset.granted === "1") {
        await WC.sandbox.permissions.remove({ permissions: ["downloads"] });
      } else {
        const ok = await WC.sandbox.permissions.request({ permissions: ["downloads"] });
        if (!ok) showToast("使用者取消了下載紀錄授權", "info");
      }
      refreshPermissionsPanel();
    });

    document.getElementById("btn-grant-origin").addEventListener("click", async () => {
      const input = document.getElementById("perm-origin-input");
      const pattern = WC.sandbox.permissions.normalizeOriginPattern(input.value);
      if (!pattern) {
        showToast("請輸入有效的 https:// 網址（例如 https://api.open-meteo.com）", "error");
        return;
      }
      const ok = await WC.sandbox.permissions.request({ origins: [pattern] });
      if (ok) {
        input.value = "";
        showToast(`已授權 ${pattern}`, "success");
      } else {
        showToast("未授予該網域權限", "info");
      }
      refreshPermissionsPanel();
    });

    // Export / Import Full Profile Backup
    document.getElementById("btn-export-profile").addEventListener("click", () => {
      const payload = WC.storage.buildBackupPayload(profile);
      const filename = WC.storage.getBackupFilename();
      WC.storage.triggerJsonDownload(filename, payload);
      showToast(`已匯出備份檔 ${filename}`, "success");
    });

    const profileFileInput = document.getElementById("import-profile-file");
    profileFileInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImportProfileFile(file);
      e.target.value = "";
    });

    const dropzone = document.getElementById("profile-dropzone");
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleImportProfileFile(file);
    });

    document.getElementById("btn-add-page").addEventListener("click", handleAddPage);

    const pageNameInput = document.getElementById("page-name-input");
    pageNameInput.addEventListener("change", () => handleRenameActivePage(pageNameInput.value));
    pageNameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        pageNameInput.blur();
      }
    });

    document.getElementById("btn-delete-page").addEventListener("click", handleDeleteActivePage);

    const selMovePage = document.getElementById("sel-move-page");
    selMovePage.addEventListener("change", () => {
      if (selMovePage.value) {
        handleMoveSelectedWidgetToPage(selMovePage.value);
      }
    });

    document.getElementById("btn-reset-default").addEventListener("click", () => {
      if (!global.confirm("確定要清除所有分頁、元件、微元件資料與外觀樣式，並重設為初始預設版面嗎？")) return;
      profile = WC.storage.resetProfile();
      selectedWidgetId = null;
      renderPageTabs();
      gridEngine.render(profile);
      syncSelectedToolbar();
      closeModal("modal-profile");
    });

    // Keyboard shortcuts (Escape to close drawer / exit edit mode, E to toggle edit mode)
    document.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      const isTyping =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (e.target && e.target.isContentEditable) ||
        (e.composedPath && e.composedPath().some((n) => n && (n.tagName === "INPUT" || n.tagName === "TEXTAREA")));

      if (e.key === "Escape") {
        if (hasOpenModal()) {
          closeAllModals();
        } else if (gridEngine.isEditMode()) {
          toggleEditMode(false);
        }
        return;
      }

      if (!isTyping && !hasOpenModal() && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === "e" || e.key === "E") {
          e.preventDefault();
          toggleEditMode();
        }
      }
    });
  }

  // ---------- Bootstrap ----------
  function init() {
    profile = WC.storage.loadProfile();
    WC.sandbox.setPermissionHandler(handleSandboxPermissionRequired);
    WC.sandbox.setToastNotifier(showToast);
    gridEngine = WC.grid.createGridEngine({
      gridEl: document.getElementById("desktop-grid"),
      guidesEl: document.getElementById("grid-guides"),
      stageEl: document.getElementById("grid-stage"),
      badgeEl: document.getElementById("grid-meta-badge"),
      wallpaperEl: document.getElementById("wallpaper-layer"),
      callbacks: {
        onSelectWidget: selectWidget,
        onMoveWidget: moveWidget,
        onResizeWidget: resizeWidget,
        onEditWidget: openWidgetEditor,
        onShareWidget: (id) => openShareWidgetModal(id),
        onDeleteWidget: deleteWidget,
        onOpenAdd: () => {
          renderCustomTemplatesCatalog();
          document.getElementById("import-widget-feedback").className = "validation-box hidden";
          openModal("modal-add");
        },
        onFillCurrentPageDefault: handleFillCurrentPageWithDefaults,
        onDeleteCurrentPage: handleDeleteActivePage,
        onSilentSave: () => WC.storage.saveProfile(profile)
      }
    });

    bindEvents();
    renderPageTabs();
    gridEngine.render(profile);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
