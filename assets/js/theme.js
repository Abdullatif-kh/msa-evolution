// Day and night. The choice is applied by a small script at the top of index.html, before the first drawing.
const root = document.documentElement;
export const isDark = () => root.dataset.theme === "dark";
export function toggleTheme() {
  root.dataset.theme = isDark() ? "light" : "dark";
  try { localStorage.setItem("msa-theme", root.dataset.theme); } catch {}
  paintBar();
  dispatchEvent(new Event("themechange"));
}
export const paintBar = () => document.querySelector('meta[name="theme-color"]').setAttribute("content", isDark() ? "#11221a" : "#f1f6ea");
