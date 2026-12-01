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
  let saved;

  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return;
    saved = JSON.parse(stored);
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
      throw new Error("Saved page edits have an unexpected format.");
    }
  } catch (error) {
    console.error(`Could not restore saved page edits: ${error.message}`);
    return;
  }

  function isAllowedUrl(value, protocols) {
    try {
      return protocols.includes(new URL(value, window.location.href).protocol);
    } catch {
      return false;
    }
  }

  widgets.forEach((widget, index) => {
    const state = saved[`widget-${index}`];
    if (!state || typeof state !== "object" || Array.isArray(state)) return;

    if (Number.isFinite(state.x) || Number.isFinite(state.y)) {
      widget.style.translate = `${state.x ?? 0}px ${state.y ?? 0}px`;
    }
    if (Number.isFinite(state.width)) widget.style.width = `${state.width}px`;
    if (Number.isFinite(state.height)) widget.style.height = `${state.height}px`;
    if (
      typeof state.text === "string" &&
      widget.matches("h1, h2, h3, h4, p, li, a")
    ) {
      widget.textContent = state.text;
    }
    if (widget instanceof HTMLImageElement) {
      if (
        typeof state.src === "string" &&
        isAllowedUrl(state.src, ["http:", "https:"])
      ) {
        widget.setAttribute("src", state.src);
      }
      if (typeof state.alt === "string") widget.alt = state.alt;
    }
    if (
      widget instanceof HTMLAnchorElement &&
      typeof state.href === "string" &&
      isAllowedUrl(state.href, ["http:", "https:", "mailto:", "tel:"])
    ) {
      widget.setAttribute("href", state.href);
    }
  });
})();
