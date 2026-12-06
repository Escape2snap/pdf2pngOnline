/* Esc UI · boot
   Inline this in <head> (before the stylesheet is applied) to set the theme,
   hue and density from storage before first paint. Prevents the white flash.
   Query overrides (?theme=dark&hue=180&density=compact) are for screenshots
   and demos — they win over storage but are not persisted. */
(function () {
  var d = document.documentElement;
  try {
    var q = new URLSearchParams(location.search);
    var theme = q.get("theme") || localStorage.getItem("esc:theme") || d.dataset.theme || "auto";
    if (theme !== "auto") d.dataset.theme = theme;
    else d.dataset.theme = "auto";
    var hue = q.get("hue") || localStorage.getItem("esc:hue");
    if (hue) d.style.setProperty("--esc-hue", String(parseInt(hue, 10)));
    var density = q.get("density") || localStorage.getItem("esc:density");
    if (density) d.dataset.density = density;
    if (q.get("motion") === "none") d.dataset.motion = "none";
  } catch (e) {}
})();
