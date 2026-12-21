// Entry point: the intro page (a short introduction and a 3D hero) and the hand-over to the game.
import { state, setLang, onLang, applyLang, t } from "./i18n.js";
import { Stage, THREE, makeTile, setTile, preloadTiles, PITCH } from "./board3d.js";
import * as ga from "./ga.js";
import { Game } from "./game.js";
import { L1, L2, L3, L4 } from "./levels-a.js";
import { L5, L6, L7, L8, L9 } from "./levels-b.js";

const $ = (s) => document.querySelector(s);
const LEVELS = [L1, L2, L3, L4, L5, L6, L7, L8, L9];
let game = null;

function webgl() {
  try { return !!document.createElement("canvas").getContext("webgl2") || !!document.createElement("canvas").getContext("webgl"); } catch { return false; }
}

// ---------- language ----------
function paint() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === "ar" ? "rtl" : "ltr";
  applyLang(document);
  $("#intro-lang").textContent = state.lang === "ar" ? "English" : "العربية";
  document.title = t("MSA Evolution: learn how a genetic algorithm aligns proteins", "MSA Evolution: تعلّم كيف تحاذي خوارزمية جينية البروتينات");
  mini(false);
  route();
}

// ---------- the little alignment demo in the intro ----------
let aligned = false;
function mini(toggle = true) {
  if (toggle) aligned = !aligned;
  const box = $("#mini");
  const top = "MKVLA", bottom = "MVLA";
  const bx = aligned ? [0, 2, 3, 4] : [0, 1, 2, 3];
  if (!box.children.length) {
    top.split("").forEach((ch, i) => { const s = document.createElement("span"); s.textContent = ch; s.style.setProperty("--x", i); s.style.setProperty("--y", 0); box.appendChild(s); });
    bottom.split("").forEach((ch) => { const s = document.createElement("span"); s.textContent = ch; s.style.setProperty("--y", 1); box.appendChild(s); });
    const g = document.createElement("span"); g.className = "gapcell"; g.textContent = "\u2013"; g.style.setProperty("--x", 1); g.style.setProperty("--y", 1); box.appendChild(g);
  }
  const kids = [...box.children];
  const hitCols = new Set();
  bottom.split("").forEach((ch, j) => { if (top[bx[j]] === ch) hitCols.add(bx[j]); });
  kids.slice(0, 5).forEach((k, i) => k.classList.toggle("hit", hitCols.has(i)));
  kids.slice(5, 9).forEach((k, j) => { k.style.setProperty("--x", bx[j]); k.classList.toggle("hit", hitCols.has(bx[j])); });
  const hit = [...hitCols];
  kids[9].style.opacity = aligned ? "1" : "0";
  $("#mini-note").textContent = aligned ? t(`${hit.length} of 5 columns match. One gap did it.`, `تطابق ${hit.length} من 5 أعمدة. فراغ واحد كفى.`) : t(`${hit.length} of 5 columns match. The K pushes everything out of line.`, `تطابق ${hit.length} من 5 أعمدة. الحرف K أزاح كل شيء عن مكانه.`);
  $("#mini-btn").textContent = aligned ? t("Remove the gap", "أزل الفراغ") : t("Add a gap", "أضف فراغاً");
}

function route() {
  $("#route").innerHTML = LEVELS.map((l, i) => `<li><small>${String(i + 1).padStart(2, "0")}</small>${t(...l.name)}</li>`).join("");
}

// ---------- the 3D hero: real alignment, snapping into place near your pointer ----------
function hero() {
  const cv = $("#hero-cv");
  const S = new Stage(cv, document.createElement("div"), { fov: 28, orbit: false });
  const seqs = ["MKVLAGITSEQRHD", "MKVLGITSDEQRH", "MRVLAGTSEQKHD", "MKILAGITSEQRD"];
  const rows = ga.progressiveSeed(seqs);
  const W = rows[0].length, H = rows.length;
  const match = [...Array(W).keys()].map((c) => rows.every((r) => r[c] !== "-" && r[c] === rows[0][c]));
  const rand = ga.rng(7);
  const tiles = [];
  rows.forEach((row, r) => row.split("").forEach((ch, c) => {
    const tile = makeTile(ch, ch === "-" ? "gap" : "base");
    const home = new THREE.Vector3((c - (W - 1) / 2) * PITCH, ((H - 1) / 2 - r) * PITCH, 0);
    tile.position.copy(home);
    S.add(tile);
    tiles.push({ tile, ch, c, home, b: 0, off: new THREE.Vector3((rand() - 0.5) * 12, (rand() - 0.5) * 9, rand() * 5 - 1), rot: new THREE.Vector3((rand() - 0.5) * 2.4, (rand() - 0.5) * 2.4, (rand() - 0.5) * 1.2), ph: rand() * 6.28, sp: 0.3 + rand() * 0.4 });
  }));
  const wide = W * PITCH;
  S.frame({ x0: -wide * 0.52, x1: wide * 0.52, y0: -10.5, y1: 3.4 }, { padTop: 0, padBottom: 0, snap: true });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let px = 9, py = 9, seen = 0;
  const move = (e) => { const r = cv.getBoundingClientRect(); px = ((e.clientX - r.left) / r.width) * 2 - 1; py = -(((e.clientY - r.top) / r.height) * 2 - 1); seen = performance.now(); };
  addEventListener("pointermove", move, { passive: true });
  addEventListener("pointerdown", move, { passive: true });
  const v = new THREE.Vector3();
  const sm = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  S.onFrame((dt, time) => {
    const wave = ((time * 0.09) % 1.6) * 2.6 - 1.3;
    const asp = S.camera.aspect, idle = performance.now() - seen > 2500;
    for (const o of tiles) {
      v.copy(o.home).project(S.camera);
      const d = Math.hypot((v.x - px) * asp, v.y - py);
      const prox = idle ? 0 : 1 - sm(0.1, 0.5, d);
      const nx = o.home.x / (wide / 2);
      const wv = 1 - sm(0, 0.3, Math.abs(nx - wave));
      const target = reduce ? 1 : Math.max(prox, wv * 0.85);
      o.b += (target - o.b) * (1 - Math.exp(-dt * 4));
      const k = 1 - o.b, sway = Math.sin(time * o.sp + o.ph);
      o.tile.position.set(o.home.x + o.off.x * k + sway * 0.6 * k, o.home.y + o.off.y * k + Math.cos(time * o.sp + o.ph) * 0.5 * k, o.home.z + o.off.z * k);
      o.tile.rotation.set(o.rot.x * k, o.rot.y * k, o.rot.z * k);
      setTile(o.tile, o.ch, o.b > 0.92 && match[o.c] ? "hit" : o.ch === "-" ? "gap" : "base");
    }
  });
  // only draw while the hero is on screen
  new IntersectionObserver(([e]) => (e.isIntersecting ? S.start() : S.stop())).observe(cv);
}

// ---------- start ----------
async function init() {
  setLang(state.lang);
  paint();
  onLang(paint);
  $("#intro-lang").onclick = () => setLang(state.lang === "ar" ? "en" : "ar");
  $("#mini-btn").onclick = () => mini(true);
  if (!webgl()) {
    document.querySelector(".hint").textContent = t("This game needs WebGL, which your browser has turned off.", "تحتاج اللعبة إلى WebGL وهو معطّل في متصفحك.");
    document.querySelectorAll("[data-start]").forEach((b) => (b.disabled = true));
    return;
  }
  await preloadTiles();
  hero();
  const syncRestart = () => document.querySelectorAll("[data-restart]").forEach((b) => (b.hidden = !game.hasProgress()));
  game = new Game(LEVELS, { onExit: () => { scrollTo({ top: 0 }); syncRestart(); } });
  syncRestart();
  if (new URLSearchParams(location.search).has("unlock")) window.__msa = game; // test hook, only with ?unlock
  const begin = () => {
    const first = LEVELS.findIndex((l) => !game.save[l.id]);
    scrollTo({ top: 0 });
    game.open(first < 0 ? 0 : Math.min(first, LEVELS.length - 1));
  };
  document.querySelectorAll("[data-start]").forEach((b) => (b.onclick = begin));
  // two taps so the stars are never erased by accident
  document.querySelectorAll("[data-restart]").forEach((b) => {
    let armed = 0;
    b.onclick = () => {
      if (!armed) {
        armed = setTimeout(() => { armed = 0; applyLang(b.parentNode); }, 3500);
        b.textContent = state.lang === "ar" ? "اضغط مرة أخرى لمسح نجومك" : "Tap again to erase your stars";
        return;
      }
      clearTimeout(armed); armed = 0;
      scrollTo({ top: 0 });
      game.root.hidden = false; document.body.style.overflow = "hidden"; game.stage.start();
      game.restart();
      applyLang(b.parentNode); syncRestart();
    };
  });
  const p = new URLSearchParams(location.search).get("level");
  if (p) game.open(Math.max(0, Math.min(LEVELS.length - 1, +p - 1)));
  if ("serviceWorker" in navigator && (location.protocol === "https:" || new URLSearchParams(location.search).has("sw"))) navigator.serviceWorker.register("sw.js").catch(() => {});
}
init();
