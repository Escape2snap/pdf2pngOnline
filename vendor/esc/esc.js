/* ============================================================================
   Esc UI · runtime (ES module, no dependencies)
   The stylesheet works on its own; this adds the behaviour that needs state:
     · theme (auto/light/dark) + hue, persisted and applied before paint
     · popovers, dialogs, tabs, toasts
     · range fills, value read-outs, copy buttons, drop zones, steppers
   Every binding is attribute driven (`data-esc-*`) and delegated from
   document, so HTML injected later keeps working without re-init.
   ========================================================================= */

const root = document.documentElement;
const KEY = { theme: "esc:theme", hue: "esc:hue", density: "esc:density" };
const THEMES = ["auto", "light", "dark"];
const DEFAULT_HUE = 325;

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));

/* -- theme --------------------------------------------------------------- */
export function getTheme() {
  const v = root.dataset.theme;
  return THEMES.includes(v) ? v : "auto";
}
export function resolvedTheme() {
  const t = getTheme();
  if (t !== "auto") return t;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
export function setTheme(v, { persist = true } = {}) {
  const theme = THEMES.includes(v) ? v : "auto";
  root.dataset.theme = theme;
  if (persist) write(KEY.theme, theme);
  syncThemeUI();
  emit("esc:theme", { theme, resolved: resolvedTheme() });
  return theme;
}
export function toggleTheme() {
  return setTheme(resolvedTheme() === "dark" ? "light" : "dark");
}
export function cycleTheme() {
  const i = THEMES.indexOf(getTheme());
  return setTheme(THEMES[(i + 1) % THEMES.length]);
}

/* -- hue ----------------------------------------------------------------- */
export function getHue() {
  const inline = root.style.getPropertyValue("--esc-hue").trim();
  if (inline) return Number.parseInt(inline, 10) || DEFAULT_HUE;
  const computed = getComputedStyle(root).getPropertyValue("--esc-hue").trim();
  return Number.parseInt(computed, 10) || DEFAULT_HUE;
}
export function setHue(v, { persist = true } = {}) {
  const h = ((Math.round(Number(v)) % 360) + 360) % 360;
  root.style.setProperty("--esc-hue", String(h));
  if (persist) write(KEY.hue, String(h));
  syncHueUI();
  emit("esc:hue", { hue: h });
  return h;
}
export function resetHue() {
  root.style.removeProperty("--esc-hue");
  write(KEY.hue, "");
  syncHueUI();
  emit("esc:hue", { hue: getHue() });
}

/* -- density ------------------------------------------------------------- */
export function getDensity() { return root.dataset.density || "comfortable"; }
export function setDensity(v) {
  if (!v || v === "comfortable") {
    delete root.dataset.density;
    write(KEY.density, "");
  } else {
    root.dataset.density = v;
    write(KEY.density, v);
  }
  return getDensity();
}

/* -- ui sync ------------------------------------------------------------- */
function syncThemeUI() {
  const t = getTheme();
  document.querySelectorAll("[data-esc-theme-opt]").forEach((el) => {
    el.setAttribute("aria-pressed", String(el.dataset.escThemeOpt === t));
  });
  document.querySelectorAll("[data-esc-theme-cycle]").forEach((el) => {
    el.dataset.themeState = t;
    el.setAttribute("aria-label", `主题：${{ auto: "跟随系统", light: "浅色", dark: "深色" }[t]}`);
  });
}

function syncHueUI() {
  const h = getHue();
  document.querySelectorAll("[data-esc-hue-value]").forEach((el) => {
    el.textContent = String(h);
  });
  document.querySelectorAll("[data-esc-hue-input]").forEach((el) => {
    if (String(el.value) !== String(h)) el.value = String(h);
    paintRange(el);
  });
  document.querySelectorAll("[data-esc-hue-preset]").forEach((el) => {
    el.setAttribute("aria-checked", String(Number(el.dataset.escHuePreset) === h));
  });
}

/* -- range fill ---------------------------------------------------------- */
function paintRange(el) {
  const min = Number(el.min || 0);
  const max = Number(el.max || 100);
  const val = Number(el.value || 0);
  const p = max === min ? 0 : ((val - min) / (max - min)) * 100;
  el.style.setProperty("--esc-p", `${p}%`);
  const out = el.dataset.escOut ? document.getElementById(el.dataset.escOut) : null;
  const target = out || (el.closest(".esc-slider")?.querySelector("[data-esc-value], .esc-slider__value"));
  if (target) {
    const suffix = el.dataset.escUnit || target.dataset.escUnit || "";
    const digits = el.dataset.escDigits;
    const num = digits ? Number(val).toFixed(Number(digits)) : val;
    target.textContent = `${num}${suffix}`;
  }
  const group = el.closest("[data-esc-range2]");
  if (group) {
    const [a, b] = group.querySelectorAll("input[type=range]");
    if (a && b) {
      const toP = (x) => ((Number(x.value) - Number(x.min || 0)) / ((Number(x.max) || 100) - Number(x.min || 0))) * 100;
      group.style.setProperty("--esc-from", `${Math.min(toP(a), toP(b))}%`);
      group.style.setProperty("--esc-to", `${Math.max(toP(a), toP(b))}%`);
    }
  }
}

/* -- popovers ------------------------------------------------------------ */
function closePop(pop) {
  const panel = pop.querySelector(".esc-pop__panel");
  const trigger = pop.querySelector("[data-esc-pop-trigger]");
  if (!panel) return;
  panel.classList.remove("is-open");
  panel.removeAttribute("data-open");
  trigger?.setAttribute("aria-expanded", "false");
}
function closeAllPops(except) {
  document.querySelectorAll("[data-esc-pop]").forEach((p) => { if (p !== except) closePop(p); });
}
function togglePop(pop) {
  const panel = pop.querySelector(".esc-pop__panel");
  const trigger = pop.querySelector("[data-esc-pop-trigger]");
  if (!panel) return;
  const open = !panel.classList.contains("is-open");
  closeAllPops(pop);
  panel.classList.toggle("is-open", open);
  if (open) panel.setAttribute("data-open", ""); else panel.removeAttribute("data-open");
  trigger?.setAttribute("aria-expanded", String(open));
}

/* -- dialogs ------------------------------------------------------------- */
export function openDialog(target) {
  const dlg = typeof target === "string" ? document.querySelector(target) : target;
  if (!dlg) return null;
  if (typeof dlg.showModal === "function") dlg.showModal();
  else dlg.setAttribute("open", "");
  const focusable = dlg.querySelector("input, select, textarea, button, [href]");
  focusable?.focus({ preventScroll: true });
  return dlg;
}
export function closeDialog(target) {
  const dlg = typeof target === "string" ? document.querySelector(target) : target;
  if (!dlg) return;
  if (typeof dlg.close === "function") dlg.close();
  else dlg.removeAttribute("open");
}

/* -- toast --------------------------------------------------------------- */
const TOAST_ICON = { ok: "check-circle", warn: "alert", danger: "x-circle", info: "info", accent: "info" };
function toastStack() {
  let el = document.querySelector(".esc-toasts");
  if (!el) {
    el = document.createElement("div");
    el.className = "esc-toasts";
    el.setAttribute("role", "region");
    el.setAttribute("aria-live", "polite");
    el.setAttribute("aria-label", "通知");
    document.body.append(el);
  }
  return el;
}
export function toast(options = {}) {
  const opts = typeof options === "string" ? { title: options } : options;
  const { title = "", body = "", kind = "accent", timeout = 4200 } = opts;
  const el = document.createElement("div");
  el.className = `esc-toast${kind && kind !== "accent" ? ` esc-toast--${kind}` : ""}`;
  el.setAttribute("role", "status");
  el.innerHTML = `<span class="esc-toast__icon"><svg class="esc-i"><use href="#i-${TOAST_ICON[kind] || "info"}"></use></svg></span>`
    + `<span class="esc-toast__text">${title ? `<span class="esc-toast__title">${title}</span>` : ""}${body ? `<span class="esc-toast__body">${body}</span>` : ""}</span>`
    + `<button class="esc-toast__close" type="button" aria-label="关闭"><svg class="esc-i esc-i--sm"><use href="#i-x"></use></svg></button>`;
  const stack = toastStack();
  stack.append(el);
  let timer = 0;
  const dismiss = () => {
    if (!el.isConnected || el.classList.contains("is-leaving")) return;
    el.classList.add("is-leaving");
    el.addEventListener("animationend", () => el.remove(), { once: true });
    window.setTimeout(() => el.remove(), 600);
  };
  const arm = () => { if (timeout > 0) timer = window.setTimeout(dismiss, timeout); };
  el.querySelector(".esc-toast__close")?.addEventListener("click", dismiss);
  el.addEventListener("mouseenter", () => window.clearTimeout(timer));
  el.addEventListener("mouseleave", arm);
  arm();
  return el;
}

/* -- clipboard ----------------------------------------------------------- */
export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    ta.remove();
    return ok;
  }
}

/* -- tabs ---------------------------------------------------------------- */
function tabsGroup(tab) { return tab.closest("[data-esc-tabs]"); }
function selectTab(tab, { focus = false } = {}) {
  const group = tabsGroup(tab);
  if (!group) return;
  const tabs = [...group.querySelectorAll("[role=tab]")];
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    const panel = document.getElementById(t.getAttribute("aria-controls") || "");
    if (panel) panel.hidden = !on;
  });
  if (focus) tab.focus({ preventScroll: true });
  moveIndicator(group);
  emit("esc:tab", { id: tab.id || tab.dataset.escTab, group });
}
function moveIndicator(group) {
  const list = group.querySelector(".esc-tabs__list");
  const active = group.querySelector('[role=tab][aria-selected="true"]');
  if (!list || !active) return;
  const lr = list.getBoundingClientRect();
  const ar = active.getBoundingClientRect();
  list.setAttribute("data-indicator", "");
  list.style.setProperty("--esc-tab-x", `${ar.left - lr.left + list.scrollLeft}px`);
  list.style.setProperty("--esc-tab-w", `${ar.width}px`);
}

/* -- delegation ---------------------------------------------------------- */
document.addEventListener("click", (event) => {
  const t = event.target;
  if (!(t instanceof Element)) return;

  const popTrigger = t.closest("[data-esc-pop-trigger]");
  if (popTrigger) {
    event.preventDefault();
    const pop = popTrigger.closest("[data-esc-pop]");
    if (pop) togglePop(pop);
    return;
  }
  if (!t.closest("[data-esc-pop]")) closeAllPops();

  const tab = t.closest("[role=tab]");
  if (tab) { selectTab(tab); return; }

  const dlgOpen = t.closest("[data-esc-dialog-open]");
  if (dlgOpen) { event.preventDefault(); openDialog(dlgOpen.dataset.escDialogOpen); return; }
  const dlgClose = t.closest("[data-esc-dialog-close]");
  if (dlgClose) { event.preventDefault(); closeDialog(dlgClose.closest("dialog")); return; }

  const themeOpt = t.closest("[data-esc-theme-opt]");
  if (themeOpt) { setTheme(themeOpt.dataset.escThemeOpt); return; }
  const themeCycle = t.closest("[data-esc-theme-cycle]");
  if (themeCycle) { cycleTheme(); return; }

  const huePreset = t.closest("[data-esc-hue-preset]");
  if (huePreset) { setHue(Number(huePreset.dataset.escHuePreset)); return; }
  const hueReset = t.closest("[data-esc-hue-reset]");
  if (hueReset) { resetHue(); return; }

  const copyBtn = t.closest("[data-esc-copy]");
  if (copyBtn) {
    event.preventDefault();
    const sel = copyBtn.dataset.escCopy;
    const src = sel && sel !== "self" ? document.querySelector(sel) : null;
    const text = src ? (src.value ?? src.textContent ?? "") : (copyBtn.dataset.escCopyText || "");
    copy(text).then((ok) => {
      if (!ok) { toast({ title: "复制失败", body: "浏览器拒绝了剪贴板访问。", kind: "danger" }); return; }
      copyBtn.classList.add("is-done");
      window.setTimeout(() => copyBtn.classList.remove("is-done"), 1500);
      if (copyBtn.dataset.escCopyToast !== "off") toast({ title: "已复制", kind: "ok", timeout: 1800 });
    });
    return;
  }

  const dismissBtn = t.closest("[data-esc-dismiss]");
  if (dismissBtn) {
    const targetSel = dismissBtn.dataset.escDismiss;
    const target = targetSel ? document.querySelector(targetSel) : dismissBtn.closest(".esc-alert, .esc-toast, [data-dismissible]");
    target?.remove();
    return;
  }

  const stepBtn = t.closest("[data-esc-step]");
  if (stepBtn) {
    const box = stepBtn.closest(".esc-stepper");
    const input = box?.querySelector("input");
    if (input) {
      const delta = Number(stepBtn.dataset.escStep || 1);
      const min = input.min === "" ? -Infinity : Number(input.min);
      const max = input.max === "" ? Infinity : Number(input.max);
      const step = Number(input.step) || 1;
      const next = Math.min(max, Math.max(min, (Number(input.value) || 0) + delta * step));
      input.value = String(Number(next.toFixed(4)));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return;
  }

  const densBtn = t.closest("[data-esc-density-toggle]");
  if (densBtn) {
    const next = getDensity() === "compact" ? "comfortable" : "compact";
    setDensity(next);
    densBtn.setAttribute("aria-pressed", String(next === "compact"));
    toast({ title: next === "compact" ? "紧凑密度" : "标准密度", kind: "info", timeout: 1600 });
    return;
  }

  const toggleBtn = t.closest("[data-esc-toggle]");
  if (toggleBtn) {
    const target = document.querySelector(toggleBtn.dataset.escToggle);
    if (target) {
      const open = target.classList.toggle("is-open");
      toggleBtn.setAttribute("aria-expanded", String(open));
    }
  }
});

document.addEventListener("input", (event) => {
  const el = event.target;
  if (!(el instanceof HTMLInputElement)) return;
  if (el.type !== "range") return;
  paintRange(el);
  /* dragging the hue slider must repaint the whole system live; only the
     final `change` writes to storage so we do not hammer localStorage */
  if (el.hasAttribute("data-esc-hue-input")) setHue(el.value, { persist: false });
});

document.addEventListener("change", (event) => {
  const el = event.target;
  if (!(el instanceof HTMLInputElement)) return;
  if (el.type === "range" && el.hasAttribute("data-esc-hue-input")) setHue(el.value);
});

document.addEventListener("keydown", (event) => {
  const t = event.target;
  if (!(t instanceof Element)) return;
  if (event.key === "Escape") closeAllPops();
  const tab = t.closest("[role=tab]");
  if (!tab) return;
  const group = tabsGroup(tab);
  if (!group) return;
  const tabs = [...group.querySelectorAll("[role=tab]")];
  const i = tabs.indexOf(tab);
  let next = null;
  if (event.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
  if (event.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
  if (event.key === "Home") next = tabs[0];
  if (event.key === "End") next = tabs[tabs.length - 1];
  if (next) {
    event.preventDefault();
    selectTab(next, { focus: true });
    next.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
});

/* drop zones ------------------------------------------------------------- */
["dragenter", "dragover"].forEach((type) => {
  document.addEventListener(type, (event) => {
    const zone = event.target instanceof Element && event.target.closest("[data-esc-drop]");
    if (!zone) return;
    event.preventDefault();
    zone.classList.add("is-over");
  });
});
["dragleave", "dragend"].forEach((type) => {
  document.addEventListener(type, (event) => {
    const zone = event.target instanceof Element && event.target.closest("[data-esc-drop]");
    if (zone && !zone.contains(event.relatedTarget)) zone.classList.remove("is-over");
  });
});
document.addEventListener("drop", (event) => {
  const zone = event.target instanceof Element && event.target.closest("[data-esc-drop]");
  if (!zone) return;
  event.preventDefault();
  zone.classList.remove("is-over");
  const files = [...(event.dataTransfer?.files || [])];
  if (!files.length) return;
  const name = zone.querySelector("[data-esc-drop-name]");
  if (name) name.textContent = files.map((f) => f.name).join("、");
  zone.dispatchEvent(new CustomEvent("esc:files", { detail: { files }, bubbles: true }));
});

/* dialog: click outside closes ------------------------------------------ */
document.addEventListener("click", (event) => {
  const dlg = event.target;
  if (!(dlg instanceof HTMLDialogElement) || !dlg.classList.contains("esc-dialog")) return;
  const r = dlg.getBoundingClientRect();
  const outside = event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
  if (outside) dlg.close();
});

/* initial paint of every existing range -------------------------------- */
function paintAllRanges(scope = document) {
  scope.querySelectorAll('input[type="range"]').forEach(paintRange);
  scope.querySelectorAll("[data-esc-range2]").forEach((group) => {
    group.querySelectorAll("input[type=range]").forEach(paintRange);
  });
}

export function init(scope = document) {
  syncThemeUI();
  syncHueUI();
  paintAllRanges(scope);
  scope.querySelectorAll("[data-esc-rise-group]").forEach((group) => {
    [...group.children].forEach((child, i) => {
      child.style.setProperty("--esc-i", String(i));
      child.classList.add("esc-rise");
    });
  });
  scope.querySelectorAll("[data-esc-tabs]").forEach((group) => {
    const active = group.querySelector('[role=tab][aria-selected="true"]') || group.querySelector("[role=tab]");
    if (active) selectTab(active);
  });
  scope.querySelectorAll("[data-esc-progress]").forEach((el) => {
    el.style.setProperty("--esc-p", `${el.dataset.escProgress}%`);
  });
}

/* restore --------------------------------------------------------------- */
function restore() {
  const storedTheme = read(KEY.theme);
  if (storedTheme && THEMES.includes(storedTheme)) root.dataset.theme = storedTheme;
  const storedHue = read(KEY.hue);
  if (storedHue) root.style.setProperty("--esc-hue", storedHue);
  const storedDensity = read(KEY.density);
  if (storedDensity) root.dataset.density = storedDensity;
}

window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (getTheme() === "auto") emit("esc:theme", { theme: "auto", resolved: resolvedTheme() });
});

let resizeTimer = 0;
window.addEventListener("resize", () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    document.querySelectorAll("[data-esc-tabs]").forEach(moveIndicator);
  }, 120);
});

restore();
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => init(), { once: true });
} else {
  init();
}

export const Esc = {
  getTheme, setTheme, toggleTheme, cycleTheme, resolvedTheme,
  getHue, setHue, resetHue,
  getDensity, setDensity,
  toast, copy, openDialog, closeDialog, init,
  version: "1.0.0",
};

window.Esc = Object.assign(window.Esc || {}, Esc);
export default Esc;