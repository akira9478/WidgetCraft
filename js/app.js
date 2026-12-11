/* ==========================================================================
   WidgetCraft — Application Controller, Modals, Editor & Share/Backup Flows
   ========================================================================== */

(function (global) {
  const WC = (global.WidgetCraft = global.WidgetCraft || {});

  let profile = null;
  let gridEngine = null;

  // Active editing state
  let editingWidgetId = null;
  let editorWidgetId = null;
  let sharingWidgetId = null;

  // ---------- Toast Utility ----------
  function showToast(message, type) {
    const container = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = "toast " + (type || "info");
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 2800);
  }

  // ---------- Modal Helpers ----------
  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("hidden");
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  }

  function closeAllModals() {
    document.querySelectorAll(".modal-backdrop").forEach((m) => m.classList.add("hidden"));
  }

  function hasOpenModal() {
    return Boolean(document.querySelector(".modal-backdrop:not(.hidden)"));
  }

  // ---------- Core State Operations ----------
  function persistAndRender() {
    WC.storage.saveProfile(profile);
    gridEngine.render(profile);
    updateThemeIcon();
  }

  function findWidget(id) {
    return profile.widgets.find((w) => w.id === id) || null;
  }

  function updateThemeIcon() {
    const icon = document.getElementById("theme-icon");
    if (!icon) return;
    icon.textContent = profile.settings.theme === "light" ? "☾" : "☀";
  }

  function toggleEditMode(forceState) {
    const next = typeof forceState === "boolean" ? forceState : !gridEngine.isEditMode();
    gridEngine.setEditMode(next);
    const btn = document.getElementById("btn-toggle-edit");
    const label = document.getElementById("edit-btn-label");
    const banner = document.getElementById("edit-banner");
    btn.classList.toggle("active-edit", next);
    label.textContent = next ? "完成編輯" : "編輯排版";
    banner.classList.toggle("hidden", !next);
  }

  function reorderWidgets(sourceId, targetId) {
    const fromIdx = profile.widgets.findIndex((w) => w.id === sourceId);
    const toIdx = profile.widgets.findIndex((w) => w.id === targetId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

    const [moved] = profile.widgets.splice(fromIdx, 1);
    profile.widgets.splice(toIdx, 0, moved);
    persistAndRender();
  }

  function resizeWidget(widgetId, newW, newH) {
    const w = findWidget(widgetId);
    if (!w) return;
    const maxCols = profile.settings.cols || 16;
    w.w = Math.max(1, Math.min(maxCols, newW));
    w.h = Math.max(1, Math.min(12, newH));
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

    profile.widgets = profile.widgets.filter((item) => item.id !== widgetId);
    if (w.type === "custom-script") {
      WC.storage.removeWidgetStorage(widgetId);
    }
    persistAndRender();
    showToast(`已刪除「${title}」`, "info");
  }

  // ---------- Add Built-in & Custom Widgets ----------
  function addBuiltInWidget(type) {
    let widget = null;
    if (type === "search") {
      widget = {
        id: WC.storage.generateId("w-search"),
        type: "search",
        w: Math.min(8, profile.settings.cols),
        h: 1,
        config: {
          mode: "google",
          aiProvider: "chatgpt",
          placeholder: "輸入關鍵字搜尋，或切換 AI 快速提問...",
          newTab: true
        }
      };
    } else if (type === "clock") {
      widget = {
        id: WC.storage.generateId("w-clock"),
        type: "clock",
        w: 3,
        h: 2,
        config: {
          label: "LOCAL TIME",
          use24h: true,
          showSeconds: true,
          showDate: true
        }
      };
    } else if (type === "album") {
      widget = {
        id: WC.storage.generateId("w-album"),
        type: "album",
        w: 5,
        h: 4,
        config: {
          intervalSec: 7,
          slides: JSON.parse(JSON.stringify(WC.defaults.DEFAULT_ALBUM_SLIDES))
        }
      };
    } else if (type === "shortcut") {
      widget = {
        id: WC.storage.generateId("s"),
        type: "shortcut",
        w: 1,
        h: 1,
        config: {
          label: "新捷徑",
          url: "https://github.com",
          icon: "★",
          useFavicon: true,
          color: "#3b72f6"
        }
      };
    }

    if (!widget) return;
    profile.widgets.push(widget);
    persistAndRender();
    closeModal("modal-add");
    showToast(`已新增「${WC.widgets.getWidgetDisplayTitle(widget)}」`, "success");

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
    const maxCols = profile.settings.cols || 16;
    const widget = {
      id: WC.storage.generateId("w-custom"),
      type: "custom-script",
      w: Math.min(maxCols, cleanPkg.meta.defaultSize.w),
      h: Math.min(12, cleanPkg.meta.defaultSize.h),
      package: cleanPkg
    };

    profile.widgets.push(widget);
    persistAndRender();
    closeModal("modal-add");
    showToast(`已安裝微元件「${cleanPkg.meta.name}」`, "success");

    if (openEditorAfter) {
      openCodeEditorModal(widget.id);
    }
    return widget;
  }

  function renderCustomTemplatesCatalog() {
    const list = document.getElementById("custom-template-list");
    list.innerHTML = "";
    WC.defaults.CUSTOM_TEMPLATES.forEach((tpl) => {
      const card = document.createElement("div");
      card.className = "catalog-card";

      const ds = tpl.package.meta.defaultSize;
      card.innerHTML = `
        <div class="catalog-icon">${tpl.icon}</div>
        <div class="catalog-info">
          <h3>${escapeHtml(tpl.package.meta.name)}</h3>
          <p>${escapeHtml(tpl.summary)}</p>
          <span class="size-tag">預設 ${ds.w} × ${ds.h}</span>
        </div>
      `;

      const actions = document.createElement("div");
      actions.style.display = "flex";
      actions.style.gap = "6px";
      actions.style.marginTop = "auto";

      const btnAdd = document.createElement("button");
      btnAdd.type = "button";
      btnAdd.className = "btn btn-primary btn-sm";
      btnAdd.textContent = "立即加入";
      btnAdd.addEventListener("click", () => {
        installCustomPackage(JSON.parse(JSON.stringify(tpl.package)), false);
      });

      const btnAddEdit = document.createElement("button");
      btnAddEdit.type = "button";
      btnAddEdit.className = "btn btn-secondary btn-sm";
      btnAddEdit.textContent = "加入並編輯";
      btnAddEdit.addEventListener("click", () => {
        installCustomPackage(JSON.parse(JSON.stringify(tpl.package)), true);
      });

      actions.append(btnAdd, btnAddEdit);
      card.appendChild(actions);
      list.appendChild(card);
    });
  }

  // ---------- Built-in Widget Config Modal ----------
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

    const titleEl = document.getElementById("modal-config-title");
    const fieldsEl = document.getElementById("widget-config-fields");
    const cfgW = document.getElementById("cfg-w");
    const cfgH = document.getElementById("cfg-h");

    titleEl.textContent = "編輯元件：" + WC.widgets.getWidgetDisplayTitle(w);
    cfgW.max = String(profile.settings.cols || 16);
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
        <div class="form-row-2">
          <div class="form-group">
            <label for="f-icon">備用圖示 / Emoji / 文字</label>
            <input type="text" id="f-icon" value="${escapeAttr(cfg.icon || "")}" maxlength="4" />
          </div>
          <div class="form-group">
            <label for="f-color">圖示底色</label>
            <input type="color" id="f-color" value="${escapeAttr(cfg.color || "#3b72f6")}" style="height:36px;padding:2px;" />
          </div>
        </div>
        <label class="checkbox-row">
          <input type="checkbox" id="f-favicon" ${cfg.useFavicon !== false ? "checked" : ""} />
          <span>自動抓取網站 Favicon（無法載入時自動切換備用圖示）</span>
        </label>
      `;
    } else if (w.type === "clock") {
      fieldsEl.innerHTML = `
        <div class="form-group">
          <label for="f-clock-label">上方小標題（可留空）</label>
          <input type="text" id="f-clock-label" value="${escapeAttr(cfg.label || "")}" />
        </div>
        <label class="checkbox-row">
          <input type="checkbox" id="f-clock-24h" ${cfg.use24h !== false ? "checked" : ""} />
          <span>使用 24 小時制</span>
        </label>
        <label class="checkbox-row">
          <input type="checkbox" id="f-clock-sec" ${cfg.showSeconds !== false ? "checked" : ""} />
          <span>顯示秒數</span>
        </label>
        <label class="checkbox-row">
          <input type="checkbox" id="f-clock-date" ${cfg.showDate !== false ? "checked" : ""} />
          <span>顯示日期與星期</span>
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
              <option value="ai" ${cfg.mode === "ai" ? "selected" : ""}>AI 快捷提問</option>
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
    } else if (w.type === "album") {
      fieldsEl.innerHTML = `
        <div class="form-group">
          <label for="f-album-sec">輪播間隔秒數</label>
          <input type="number" id="f-album-sec" min="2" max="120" value="${escapeAttr(cfg.intervalSec || 7)}" />
        </div>
        <div class="form-group">
          <div class="label-row">
            <label>相簿圖片清單（標題 / 圖片網址）</label>
            <button type="button" class="btn btn-secondary btn-xs" id="btn-add-slide">+ 新增圖片</button>
          </div>
          <div id="album-slides-editor"></div>
        </div>
      `;

      const slidesHost = document.getElementById("album-slides-editor");
      const currentSlides = Array.isArray(cfg.slides) ? cfg.slides : [];

      function appendSlideRow(title, url) {
        const row = document.createElement("div");
        row.className = "slide-item-row";
        row.innerHTML = `
          <input type="text" class="sl-title" placeholder="圖片標題" value="${escapeAttr(title || "")}" />
          <input type="text" class="sl-url" placeholder="https://... 或 data:image/..." value="${escapeAttr(url || "")}" />
          <button type="button" class="btn btn-danger-ghost btn-xs sl-del" title="移除">✕</button>
        `;
        row.querySelector(".sl-del").addEventListener("click", () => row.remove());
        slidesHost.appendChild(row);
      }

      currentSlides.forEach((s) => appendSlideRow(s.title, s.url));
      document.getElementById("btn-add-slide").addEventListener("click", () => appendSlideRow("", ""));
    }

    openModal("modal-widget-config");
  }

  function handleSaveBuiltInConfig(e) {
    e.preventDefault();
    const w = findWidget(editingWidgetId);
    if (!w) return;

    const maxCols = profile.settings.cols || 16;
    w.w = Math.max(1, Math.min(maxCols, parseInt(document.getElementById("cfg-w").value, 10) || w.w));
    w.h = Math.max(1, Math.min(12, parseInt(document.getElementById("cfg-h").value, 10) || w.h));

    if (w.type === "shortcut") {
      w.config = {
        label: document.getElementById("f-label").value.trim() || "捷徑",
        url: WC.widgets.safeHttpUrl(document.getElementById("f-url").value),
        icon: document.getElementById("f-icon").value.trim() || "★",
        color: document.getElementById("f-color").value || "#3b72f6",
        useFavicon: document.getElementById("f-favicon").checked
      };
    } else if (w.type === "clock") {
      w.config = {
        label: document.getElementById("f-clock-label").value.trim(),
        use24h: document.getElementById("f-clock-24h").checked,
        showSeconds: document.getElementById("f-clock-sec").checked,
        showDate: document.getElementById("f-clock-date").checked
      };
    } else if (w.type === "search") {
      w.config = {
        mode: document.getElementById("f-search-mode").value,
        aiProvider: document.getElementById("f-search-ai").value,
        placeholder: document.getElementById("f-search-ph").value.trim(),
        newTab: document.getElementById("f-search-newtab").checked
      };
    } else if (w.type === "album") {
      const rows = document.querySelectorAll("#album-slides-editor .slide-item-row");
      const slides = [];
      rows.forEach((row) => {
        const title = row.querySelector(".sl-title").value.trim();
        const url = row.querySelector(".sl-url").value.trim();
        if (url) slides.push({ title: title || "相簿圖片", url });
      });
      w.config = {
        intervalSec: Math.max(2, parseInt(document.getElementById("f-album-sec").value, 10) || 7),
        slides: slides.length > 0 ? slides : JSON.parse(JSON.stringify(WC.defaults.DEFAULT_ALBUM_SLIDES))
      };
    }

    persistAndRender();
    closeModal("modal-widget-config");
    showToast("元件設定已儲存", "success");
  }

  // ---------- Custom Micro-Widget Code Editor Modal ----------
  function openCodeEditorModal(widgetId) {
    const w = findWidget(widgetId);
    if (!w || w.type !== "custom-script") return;
    editorWidgetId = widgetId;

    const pkg = WC.sandbox.toShareablePackage(w);
    document.getElementById("ed-name").value = pkg.meta.name;
    document.getElementById("ed-author").value = pkg.meta.author;
    document.getElementById("ed-version").value = pkg.meta.version;
    document.getElementById("ed-w").max = String(profile.settings.cols || 16);
    document.getElementById("ed-w").value = String(w.w);
    document.getElementById("ed-h").value = String(w.h);
    document.getElementById("ed-html").value = pkg.html;
    document.getElementById("ed-css").value = pkg.css;
    document.getElementById("ed-js").value = pkg.js;

    openModal("modal-code-editor");
    runEditorPreview();
  }

  function getEditorDraftPackage() {
    const maxCols = profile.settings.cols || 16;
    const w = Math.max(1, Math.min(maxCols, parseInt(document.getElementById("ed-w").value, 10) || 3));
    const h = Math.max(1, Math.min(12, parseInt(document.getElementById("ed-h").value, 10) || 3));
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
    const cell = profile.settings.cellSize || 64;
    const gap = profile.settings.gap || 12;
    const pxW = pkg.meta.defaultSize.w * cell + (pkg.meta.defaultSize.w - 1) * gap;
    const pxH = pkg.meta.defaultSize.h * cell + (pkg.meta.defaultSize.h - 1) * gap;

    const previewHost = document.getElementById("editor-preview-host");
    const sizeLabel = document.getElementById("preview-size-label");
    const errEl = document.getElementById("editor-preview-error");

    previewHost.style.width = pxW + "px";
    previewHost.style.height = pxH + "px";
    sizeLabel.textContent = `(${pkg.meta.defaultSize.w}×${pkg.meta.defaultSize.h} · ${pxW}×${pxH}px)`;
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
    const pkg = getEditorDraftPackage();
    w.w = pkg.meta.defaultSize.w;
    w.h = pkg.meta.defaultSize.h;
    w.package = pkg;
    persistAndRender();
    closeModal("modal-code-editor");
    showToast(`已更新微元件「${pkg.meta.name}」`, "success");
  }

  // ---------- Share Single Micro-Widget Modal ----------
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
    summary.textContent = `元件「${pkg.meta.name}」v${pkg.meta.version}（建議尺寸 ${pkg.meta.defaultSize.w}×${pkg.meta.defaultSize.h}）— 可複製貼上或下載為 .widget.json 分享給他人。`;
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

  // ---------- Profile Backup / Restore & Settings Modal ----------
  function openProfileModal() {
    document.getElementById("setting-cols").value = String(profile.settings.cols || 16);
    document.getElementById("setting-cell").value = String(profile.settings.cellSize || 64);
    const fb = document.getElementById("import-profile-feedback");
    fb.className = "validation-box hidden";
    fb.textContent = "";
    openModal("modal-profile");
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
        const total = check.profile.widgets.length;
        const customCount = check.profile.widgets.filter((w) => w.type === "custom-script").length;
        const confirmed = global.confirm(
          `驗證通過！此備份包含 ${total} 個元件（含 ${customCount} 個自訂微元件）與 ${check.profile.settings.cols} 欄網格設定。\n\n確定要覆蓋目前本地設定並立即還原桌面嗎？`
        );
        if (!confirmed) {
          fb.className = "validation-box ok";
          fb.textContent = "已驗證備份檔，但使用者取消了還原。";
          return;
        }
        profile = check.profile;
        WC.storage.saveProfile(profile);
        if (check.widgetStorage) {
          WC.storage.restoreAllWidgetStorage(check.widgetStorage);
        }
        gridEngine.render(profile);
        updateThemeIcon();
        closeModal("modal-profile");
        showToast("已成功還原完整設定檔！", "success");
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
      document.getElementById("import-widget-feedback").className = "validation-box hidden";
      openModal("modal-add");
    });

    document.getElementById("btn-toggle-edit").addEventListener("click", () => toggleEditMode());
    document.getElementById("btn-done-edit").addEventListener("click", () => toggleEditMode(false));
    document.getElementById("btn-profile").addEventListener("click", openProfileModal);

    document.getElementById("btn-theme").addEventListener("click", () => {
      profile.settings.theme = profile.settings.theme === "light" ? "dark" : "light";
      WC.storage.saveProfile(profile);
      gridEngine.applyGridSettings(profile.settings);
      updateThemeIcon();
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.classList.add("hidden");
      });
    });

    // Add modal tabs
    document.querySelectorAll("#modal-add .tab-btn").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        document.querySelectorAll("#modal-add .tab-btn").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll("#modal-add .tab-panel").forEach((p) => p.classList.remove("active"));
        tabBtn.classList.add("active");
        const panel = document.getElementById(tabBtn.dataset.tab);
        if (panel) panel.classList.add("active");
      });
    });

    // Built-in catalog cards
    document.querySelectorAll("[data-add-builtin]").forEach((card) => {
      card.querySelector("button").addEventListener("click", () => {
        addBuiltInWidget(card.dataset.addBuiltin);
      });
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

    document.getElementById("btn-install-widget-json").addEventListener("click", () => {
      const pkg = validateImportWidgetTextarea();
      if (!pkg) return;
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

    // Support Tab key indentation inside code editors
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

    // Share Single Widget Modal
    document.getElementById("btn-copy-widget-json").addEventListener("click", async () => {
      const text = document.getElementById("share-widget-output").value;
      const ok = await copyTextToClipboard(text);
      showToast(ok ? "已複製微元件 JSON 到剪貼簿！" : "複製失敗，請手動選取複製", ok ? "success" : "error");
    });

    document.getElementById("btn-download-widget-json").addEventListener("click", () => {
      const out = document.getElementById("share-widget-output");
      try {
        const obj = JSON.parse(out.value);
        WC.storage.triggerJsonDownload(out.dataset.filename || "widget.json", obj);
        showToast("已開始下載微元件 JSON 檔案", "success");
      } catch (err) {
        showToast("匯出失敗：" + err.message, "error");
      }
    });

    // Profile Settings & Backup/Restore
    document.getElementById("btn-save-grid-settings").addEventListener("click", () => {
      const cols = parseInt(document.getElementById("setting-cols").value, 10) === 20 ? 20 : 16;
      const cellSize = parseInt(document.getElementById("setting-cell").value, 10) || 64;
      profile.settings.cols = cols;
      profile.settings.cellSize = cellSize;
      // Clamp widgets to new max columns
      profile.widgets.forEach((w) => {
        if (w.w > cols) w.w = cols;
      });
      persistAndRender();
      showToast(`已套用 ${cols} 欄 × ${cellSize}px 網格設定`, "success");
    });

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

    document.getElementById("btn-reset-default").addEventListener("click", () => {
      if (!global.confirm("確定要清除目前的本地設定並重設為預設桌面版面嗎？")) return;
      profile = WC.storage.resetProfile();
      gridEngine.render(profile);
      updateThemeIcon();
      closeModal("modal-profile");
      showToast("已重設為 WidgetCraft 預設版面", "info");
    });

    // Keyboard shortcuts (Escape to close modals / exit edit mode, E to toggle edit mode)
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
    gridEngine = WC.grid.createGridEngine({
      gridEl: document.getElementById("desktop-grid"),
      badgeEl: document.getElementById("grid-meta-badge"),
      callbacks: {
        onReorderWidget: reorderWidgets,
        onResizeWidget: resizeWidget,
        onEditWidget: openWidgetEditor,
        onShareWidget: (id) => openShareWidgetModal(id),
        onDeleteWidget: deleteWidget,
        onSilentSave: () => WC.storage.saveProfile(profile)
      }
    });

    bindEvents();
    gridEngine.render(profile);
    updateThemeIcon();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
