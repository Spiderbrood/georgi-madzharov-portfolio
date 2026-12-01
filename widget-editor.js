(() => {
  const widgetSelector = [
    "article.project-card",
    ".racer-spotlight",
    ".focus-card",
    ".video-card",
    ".game-art-grid",
    "img",
    "iframe",
    "h1",
    "h2",
    "h3",
    "h4",
    "p",
    "li",
    "a:not(.header-logo)",
  ].join(", ");
  const storageKey = `portfolio-widget-editor:${window.location.pathname}`;
  const widgets = Array.from(document.querySelectorAll(widgetSelector));

  if (!widgets.length) return;

  widgets.forEach((widget, index) => {
    widget.dataset.widgetEditorId = `widget-${index}`;
  });

  const panel = document.createElement("aside");
  panel.className = "widget-editor-panel";
  panel.setAttribute("aria-label", "Page widget editor");
  panel.hidden = true;
  panel.innerHTML = `
    <header class="widget-editor-header">
      <div>
        <h2>Page editor</h2>
        <p>Ctrl+Shift+E to close</p>
      </div>
      <button type="button" data-action="close" aria-label="Close page editor">×</button>
    </header>
    <p class="widget-editor-status" role="status" aria-live="polite">Choose a card, image, text, or link.</p>
    <div class="widget-editor-fields" hidden>
      <label data-field="text">Text
        <textarea data-control="text" rows="3"></textarea>
      </label>
      <label data-field="image">Image URL
        <input data-control="src" type="url" inputmode="url">
      </label>
      <label data-field="alt">Image description
        <input data-control="alt" type="text">
      </label>
      <label data-field="link">Link destination
        <input data-control="href" type="text" inputmode="url">
      </label>
      <div class="widget-editor-measurements">
        <label>Width
          <input data-control="width" type="number" min="24" step="1">
        </label>
        <label>Height
          <input data-control="height" type="number" min="24" step="1">
        </label>
        <label>Move X
          <input data-control="x" type="number" step="1">
        </label>
        <label>Move Y
          <input data-control="y" type="number" step="1">
        </label>
      </div>
      <p class="widget-editor-help">Drag a selected item to move it. Drag its corner handle to resize.</p>
    </div>
    <footer class="widget-editor-actions">
      <button type="button" data-action="download">Download edited page</button>
      <button type="button" data-action="reset">Reset this page</button>
    </footer>
    <p class="widget-editor-persistence">Edits save in this browser. Download the page to keep them in your site files.</p>
  `;
  document.body.append(panel);

  const resizeHandle = document.createElement("button");
  resizeHandle.className = "widget-editor-resize-handle";
  resizeHandle.type = "button";
  resizeHandle.setAttribute("aria-label", "Resize selected widget");
  resizeHandle.title = "Drag to resize";
  resizeHandle.hidden = true;
  resizeHandle.textContent = "↘";
  document.body.append(resizeHandle);

  const status = panel.querySelector(".widget-editor-status");
  const fields = panel.querySelector(".widget-editor-fields");
  const selectedFields = Object.fromEntries(
    Array.from(panel.querySelectorAll("[data-field]")).map((field) => [
      field.dataset.field,
      field,
    ]),
  );
  const controls = Object.fromEntries(
    Array.from(panel.querySelectorAll("[data-control]")).map((control) => [
      control.dataset.control,
      control,
    ]),
  );
  let saved = {};
  let selected = null;
  let enabled = false;
  let gesture = null;

  function showStatus(message) {
    status.textContent = message;
  }

  function widgetState(widget) {
    const id = widget.dataset.widgetEditorId;
    saved[id] ??= {};
    return saved[id];
  }

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(saved));
      showStatus("Changes saved in this browser.");
    } catch (error) {
      showStatus(`Could not save changes: ${error.message}`);
    }
  }

  function validUrl(value, allowedProtocols) {
    try {
      const url = new URL(value, window.location.href);
      return allowedProtocols.includes(url.protocol);
    } catch {
      return false;
    }
  }

  function applySavedState(widget, state) {
    if (Number.isFinite(state.x) || Number.isFinite(state.y)) {
      widget.style.translate = `${state.x ?? 0}px ${state.y ?? 0}px`;
    }
    if (Number.isFinite(state.width)) widget.style.width = `${state.width}px`;
    if (Number.isFinite(state.height)) widget.style.height = `${state.height}px`;
    if (typeof state.text === "string" && widget.matches("h1, h2, h3, h4, p, li, a")) {
      widget.textContent = state.text;
    }
    if (widget instanceof HTMLImageElement) {
      if (
        typeof state.src === "string" &&
        validUrl(state.src, ["http:", "https:"])
      ) {
        widget.setAttribute("src", state.src);
      }
      if (typeof state.alt === "string") widget.alt = state.alt;
    }
    if (
      widget instanceof HTMLAnchorElement &&
      typeof state.href === "string" &&
      validUrl(state.href, ["http:", "https:", "mailto:", "tel:"])
    ) {
      widget.setAttribute("href", state.href);
    }
  }

  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Saved layout data has an unexpected format.");
      }
      saved = parsed;
    }
  } catch (error) {
    saved = {};
    showStatus(`Could not load saved edits: ${error.message}`);
  }

  widgets.forEach((widget) => {
    const state = saved[widget.dataset.widgetEditorId];
    if (state && typeof state === "object") applySavedState(widget, state);
  });

  function updateResizeHandle() {
    if (!enabled || !selected) {
      resizeHandle.hidden = true;
      return;
    }
    const rect = selected.getBoundingClientRect();
    resizeHandle.style.left = `${Math.max(4, Math.min(window.innerWidth - 28, rect.right - 10))}px`;
    resizeHandle.style.top = `${Math.max(4, Math.min(window.innerHeight - 28, rect.bottom - 10))}px`;
    resizeHandle.hidden = false;
  }

  function updatePanel() {
    if (!selected) {
      fields.hidden = true;
      showStatus("Choose a card, image, text, or link.");
      updateResizeHandle();
      return;
    }

    fields.hidden = false;
    selectedFields.text.hidden = !selected.matches("h1, h2, h3, h4, p, li, a");
    selectedFields.image.hidden = !(selected instanceof HTMLImageElement);
    selectedFields.alt.hidden = !(selected instanceof HTMLImageElement);
    selectedFields.link.hidden = !(selected instanceof HTMLAnchorElement);

    if (selectedFields.text.hidden === false) controls.text.value = selected.textContent.trim();
    if (selected instanceof HTMLImageElement) {
      controls.src.value = selected.getAttribute("src") || "";
      controls.alt.value = selected.alt;
    }
    if (selected instanceof HTMLAnchorElement) {
      controls.href.value = selected.getAttribute("href") || "";
    }

    const rect = selected.getBoundingClientRect();
    const state = widgetState(selected);
    controls.width.value = Math.round(rect.width);
    controls.height.value = Math.round(rect.height);
    controls.x.value = state.x ?? 0;
    controls.y.value = state.y ?? 0;
    showStatus(`Selected ${selected.tagName.toLowerCase()}. Drag to move; use the corner handle to resize.`);
    updateResizeHandle();
  }

  function selectWidget(widget) {
    if (selected) selected.classList.remove("widget-editor-selected");
    selected = widget;
    selected.classList.add("widget-editor-selected");
    updatePanel();
  }

  function savePosition() {
    if (!selected) return;
    const state = widgetState(selected);
    state.x = Number(controls.x.value) || 0;
    state.y = Number(controls.y.value) || 0;
    selected.style.translate = `${state.x}px ${state.y}px`;
    persist();
    updateResizeHandle();
  }

  function saveDimension(dimension) {
    if (!selected) return;
    const value = Number(controls[dimension].value);
    if (!Number.isFinite(value) || value < 24) {
      showStatus(`${dimension} must be at least 24 pixels.`);
      return;
    }
    const state = widgetState(selected);
    state[dimension] = value;
    selected.style[dimension] = `${value}px`;
    persist();
    updateResizeHandle();
  }

  controls.text.addEventListener("input", () => {
    if (!selected) return;
    selected.textContent = controls.text.value;
    widgetState(selected).text = controls.text.value;
    persist();
  });

  controls.src.addEventListener("change", () => {
    if (!(selected instanceof HTMLImageElement)) return;
    const value = controls.src.value.trim();
    if (!validUrl(value, ["http:", "https:"])) {
      showStatus("Use a relative image path or an http(s) URL.");
      return;
    }
    selected.setAttribute("src", value);
    widgetState(selected).src = value;
    persist();
  });

  controls.alt.addEventListener("input", () => {
    if (!(selected instanceof HTMLImageElement)) return;
    selected.alt = controls.alt.value;
    widgetState(selected).alt = controls.alt.value;
    persist();
  });

  controls.href.addEventListener("change", () => {
    if (!(selected instanceof HTMLAnchorElement)) return;
    const value = controls.href.value.trim();
    if (!validUrl(value, ["http:", "https:", "mailto:", "tel:"])) {
      showStatus("Use a relative, http(s), mailto, or tel link.");
      return;
    }
    selected.setAttribute("href", value);
    widgetState(selected).href = value;
    persist();
  });

  ["width", "height"].forEach((dimension) => {
    controls[dimension].addEventListener("change", () => saveDimension(dimension));
  });
  ["x", "y"].forEach((axis) => {
    controls[axis].addEventListener("change", savePosition);
  });

  panel.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "close") toggleEditor(false);
    if (action === "download") downloadPage();
    if (action === "reset" && window.confirm("Reset saved edits for this page?")) {
      try {
        localStorage.removeItem(storageKey);
        window.location.reload();
      } catch (error) {
        showStatus(`Could not reset saved edits: ${error.message}`);
      }
    }
  });

  function toggleEditor(force) {
    enabled = typeof force === "boolean" ? force : !enabled;
    panel.hidden = !enabled;
    document.body.classList.toggle("widget-editor-open", enabled);
    if (!enabled && selected) {
      selected.classList.remove("widget-editor-selected");
      selected = null;
    }
    updatePanel();
  }

  document.addEventListener("keydown", (event) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      event.shiftKey &&
      event.key.toLowerCase() === "e"
    ) {
      event.preventDefault();
      toggleEditor();
    }
  });

  document.addEventListener(
    "click",
    (event) => {
      if (enabled && !panel.contains(event.target)) event.preventDefault();
    },
    true,
  );

  document.addEventListener("pointerdown", (event) => {
    if (!enabled || panel.contains(event.target) || event.target === resizeHandle) return;
    const widget = event.target.closest(widgetSelector);
    if (!widget) return;
    event.preventDefault();
    selectWidget(widget);
    widget.setPointerCapture(event.pointerId);
    const state = widgetState(widget);
    gesture = {
      type: "move",
      widget,
      startX: event.clientX,
      startY: event.clientY,
      x: state.x ?? 0,
      y: state.y ?? 0,
    };
  });

  resizeHandle.addEventListener("pointerdown", (event) => {
    if (!enabled || !selected) return;
    event.preventDefault();
    event.stopPropagation();
    resizeHandle.setPointerCapture(event.pointerId);
    const rect = selected.getBoundingClientRect();
    gesture = {
      type: "resize",
      widget: selected,
      startX: event.clientX,
      startY: event.clientY,
      width: rect.width,
      height: rect.height,
      ratio: rect.width / rect.height,
      preserveRatio: selected instanceof HTMLImageElement,
    };
  });

  document.addEventListener("pointermove", (event) => {
    if (!gesture) return;
    const deltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;
    if (gesture.type === "move") {
      const state = widgetState(gesture.widget);
      state.x = Math.round(gesture.x + deltaX);
      state.y = Math.round(gesture.y + deltaY);
      gesture.widget.style.translate = `${state.x}px ${state.y}px`;
      controls.x.value = state.x;
      controls.y.value = state.y;
    } else {
      const width = Math.max(24, Math.round(gesture.width + deltaX));
      const height = gesture.preserveRatio
        ? Math.max(24, Math.round(width / gesture.ratio))
        : Math.max(24, Math.round(gesture.height + deltaY));
      gesture.widget.style.width = `${width}px`;
      gesture.widget.style.height = `${height}px`;
      controls.width.value = width;
      controls.height.value = height;
      const state = widgetState(gesture.widget);
      state.width = width;
      state.height = height;
    }
    updateResizeHandle();
  });

  function endGesture() {
    if (!gesture) return;
    gesture = null;
    persist();
    updatePanel();
  }

  document.addEventListener("pointerup", endGesture);
  document.addEventListener("pointercancel", endGesture);

  window.addEventListener("resize", updateResizeHandle);
  window.addEventListener("scroll", updateResizeHandle, true);

  function downloadPage() {
    const exported = document.documentElement.cloneNode(true);
    exported.querySelector(".widget-editor-panel")?.remove();
    exported.querySelector(".widget-editor-resize-handle")?.remove();
    exported.querySelector("body")?.classList.remove("widget-editor-open");
    exported.querySelectorAll("[data-widget-editor-id]").forEach((widget) => {
      widget.classList.remove("widget-editor-selected");
      widget.removeAttribute("data-widget-editor-id");
    });
    const html = `<!doctype html>\n${exported.outerHTML}`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = window.location.pathname.split("/").pop() || "index.html";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showStatus("Downloaded the edited HTML page.");
  }
})();
