// Two languages: every string in the page is written as t("English", "العربية").
const saved = localStorage.getItem("msa-lang");
export const state = {
  lang: saved || ((navigator.language || "en").toLowerCase().startsWith("ar") ? "ar" : "en"),
};
const q = new URLSearchParams(location.search).get("lang");
if (q === "ar" || q === "en") state.lang = q;
export const t = (en, ar) => (state.lang === "ar" ? ar : en);
const listeners = [];
export const onLang = (fn) => listeners.push(fn);
export function setLang(lang) {
  state.lang = lang;
  localStorage.setItem("msa-lang", lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  listeners.forEach((fn) => fn(lang));
}
// Numbers and sequences always read left to right, even inside Arabic text.
export const ltr = (s) => `<bdi dir="ltr">${s}</bdi>`;
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// A bilingual span for text built in JavaScript: it can be swapped later without rebuilding the page.
export const bi = (en, ar) => `<span data-en="${esc(en)}" data-ar="${esc(ar)}">${state.lang === "ar" ? ar : en}</span>`;
export const applyLang = (root = document) => root.querySelectorAll("[data-en]").forEach((el) => (el.innerHTML = el.dataset[state.lang]));
