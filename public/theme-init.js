// Apply stored theme before first paint to avoid a flash of the wrong theme.
(function () {
  try {
    var p = localStorage.getItem("elego.theme") || "system";
    var dark = p === "dark" || (p === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    if (dark) document.querySelector('meta[name="theme-color"]').setAttribute("content", "#092C20");
  } catch (e) {}
})();
