// Entry point: the introduction page. The page is complete without this file; it only adds the language,
// day and night, your progress and the Start button. The game (play.js) loads quietly behind it.
import { state, setLang, onLang, applyLang, t } from "./i18n.js";
import { toggleTheme, paintBar } from "./theme.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const query = new URLSearchParams(location.search);
const IDS = ["align", "score", "parents", "cross", "mutate", "stacks", "run", "cost", "lab"]; // the levels, in order
let game = null, loading = null, waiting = false;

// ---------- progress ----------
const saved = () => { try { return JSON.parse(localStorage.getItem("msa-progress") || "{}"); } catch { return {}; } };
const next = () => { const s = saved(), i = IDS.findIndex((id) => !s[id]); return i < 0 ? 0 : i; };
function paint() {
  applyLang(document.getElementById("intro"));
  document.title = t("MSA Evolution: learn how a genetic algorithm aligns proteins", "MSA Evolution: تعلّم كيف ترتّب الخوارزمية الجينية البروتينات");
  mini();
  const s = saved(), any = Object.keys(s).length > 0, all = IDS.every((id) => s[id]);
  $$(".got").forEach((e, i) => (e.textContent = "\u2605".repeat(+s[IDS[i]] || 0)));
  $$("[data-start]").forEach((b) => {
    b.setAttribute("aria-busy", waiting);
    if (waiting) b.textContent = t("Opening", "نفتح اللعبة");
    else if (any) b.textContent = all ? t("Play again", "العب مرة أخرى") : t(`Continue: step ${next() + 1}`, `أكمل: الخطوة ${next() + 1}`);
  });
  $$("[data-restart]").forEach((b) => (b.hidden = !any));
}

// ---------- the little gap demo ----------
let gap = false;
function mini() {
  const box = $("#mini"), top = "MKVLA", bottom = "MVLA", at = gap ? [0, 2, 3, 4] : [0, 1, 2, 3];
  const hit = new Set([...bottom].map((ch, j) => (top[at[j]] === ch ? at[j] : -1)));
  [...box.children].forEach((e, i) => {
    if (i < 5) e.classList.toggle("hit", hit.has(i));
    else if (i < 9) { e.style.setProperty("--x", at[i - 5]); e.classList.toggle("hit", hit.has(at[i - 5])); }
  });
  box.classList.toggle("on", gap);
  $("#mini-note").textContent = gap ? t("4 of 5 columns match", "4 أعمدة من 5 متطابقة") : t("1 of 5 columns matches", "عمود واحد من 5 متطابق");
  $("#mini-btn").textContent = gap ? t("Remove the gap", "أزل الفراغ") : t("Add a gap", "أضف فراغاً");
}

// ---------- the game ----------
const load = () => (loading ??= import("./play.js").then((p) => p.makeGame({ onExit: () => { scrollTo({ top: 0 }); paint(); } })).then((g) => {
  game = g;
  if (query.has("unlock")) window.__msa = g; // test hook, only with ?unlock
}).catch((e) => { loading = null; throw e; }));
const say = (text) => ($(".hint").textContent = text);

async function begin(run) {
  if (waiting) return;
  say("");
  if (!game) { waiting = true; paint(); }
  try { await load(); } catch {
    waiting = false; paint();
    return say(t("The game did not load. Check your connection and try again.", "لم تُحمّل اللعبة. تأكد من اتصالك وحاول مرة أخرى."));
  }
  waiting = false; paint();
  run();
}
function webgl() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

// the top bar: a line under it once the page moves, and Start once the first one is out of sight
function bar() {
  $("#top").classList.toggle("stuck", scrollY > 4);
  $("#top").classList.toggle("past", $(".hero-copy [data-start]").getBoundingClientRect().bottom < 60);
}

// ---------- start ----------
document.documentElement.lang = state.lang;
paintBar();
paint();
onLang(paint);
$("#intro-lang").onclick = () => setLang(state.lang === "ar" ? "en" : "ar");
$$("[data-theme-btn]").forEach((b) => (b.onclick = toggleTheme));
addEventListener("scroll", bar, { passive: true });
bar();
$("#mini-btn").onclick = () => { gap = !gap; mini(); };
if (!webgl()) {
  say(t("The game needs WebGL, which this browser has turned off.", "تحتاج اللعبة إلى WebGL، وهو معطّل في هذا المتصفح."));
  $$("[data-start]").forEach((b) => (b.disabled = true));
} else {
  $$("[data-start]").forEach((b) => (b.onclick = () => begin(() => game.open(next()))));
  // two taps so the stars are never erased by accident
  $$("[data-restart]").forEach((b) => {
    let armed = 0;
    b.onclick = () => {
      if (!armed) {
        armed = setTimeout(() => { armed = 0; b.textContent = b.dataset[state.lang]; }, 3500);
        b.textContent = t("Tap again to erase your stars", "اضغط مرة أخرى لمسح نجومك");
        return;
      }
      clearTimeout(armed); armed = 0;
      begin(() => { game.root.hidden = false; document.body.style.overflow = "hidden"; game.stage.start(); game.restart(); });
    };
  });
  const level = +query.get("level");
  if (level) begin(() => game.open(Math.max(0, Math.min(IDS.length - 1, level - 1))));
}
// fetch the game while the visitor reads, then keep everything for the next visit
const later = () => setTimeout(async () => {
  if (webgl()) await load().catch(() => {});
  if ("serviceWorker" in navigator && (location.protocol === "https:" || query.has("sw"))) navigator.serviceWorker.register("sw.js").catch(() => {});
}, 600);
document.readyState === "complete" ? later() : addEventListener("load", later);
