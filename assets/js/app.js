import { Stage, THREE, tileMesh, refreshTextures } from "./three-kit.js";
import { state, setLang, onLang, t } from "./i18n.js";
import { renderWhy, renderResearch, renderSpeed, renderFooter } from "./content.js";
import { createLesson } from "./lesson.js";
import { createPlayground } from "./play.js";

const $ = (s) => document.querySelector(s);

// Swaps every bilingual label in the static markup.
function applyStatic() {
  document.querySelectorAll("[data-en]").forEach((el) => (el.textContent = el.dataset[state.lang]));
  document.querySelectorAll("[data-aria-en]").forEach((el) => el.setAttribute("aria-label", el.dataset[state.lang === "ar" ? "ariaAr" : "ariaEn"]));
  document.title = t("MSA Evolution: watch a genetic algorithm align protein sequences in 3D", "MSA Evolution: شاهد خوارزمية جينية تحاذي تسلسلات البروتين بثلاثة أبعاد");
}
function renderText() {
  renderWhy($("#why-body"));
  renderResearch($("#research-body"));
  renderSpeed($("#speed-body"));
  renderFooter($("#foot-body"));
}

// A slowly turning double helix of letter tiles for the top of the page.
function hero() {
  const stage = new Stage($("#hero-canvas"), { fov: 30 });
  const g = new THREE.Group();
  const letters = "MKVLAGIRTSEDQ".split("");
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = i * 0.52,
      y = (i - n / 2) * 0.62;
    for (const side of [0, 1]) {
      const m = tileMesh(letters[(i * 5 + side * 3) % letters.length], side ? "n" : "g");
      const ang = a + side * Math.PI;
      m.position.set(Math.cos(ang) * 2.4, y, Math.sin(ang) * 2.4);
      m.rotation.y = -ang + Math.PI / 2;
      m.scale.setScalar(0.78);
      g.add(m);
    }
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 4.8, 8), new THREE.MeshBasicMaterial({ color: 0x2b3556 }));
    rung.position.set(0, y, 0);
    rung.rotation.z = Math.PI / 2;
    rung.rotation.y = -a;
    g.add(rung);
  }
  g.rotation.z = 0.28;
  stage.scene.add(g);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  stage.onFrame = (now) => (g.rotation.y = reduce ? 0.6 : now / 4200);
  stage.fit({ cx: 0, cy: 0, w: 7, h: 17 }, 0);
  stage.camera.position.set(0, 1, 40);
}

function boot() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === "ar" ? "rtl" : "ltr";
  applyStatic();
  renderText();
  onLang(() => {
    applyStatic();
    renderText();
    refreshTextures();
  });
  $("#lang").addEventListener("click", () => setLang(state.lang === "ar" ? "en" : "ar"));
  const webgl = (() => {
    try {
      return !!document.createElement("canvas").getContext("webgl2");
    } catch {
      return false;
    }
  })();
  if (!webgl) {
    document.body.insertAdjacentHTML("afterbegin", `<p class="nogl" role="alert">${t("Your browser cannot draw 3D (WebGL). The text still works, but the scenes will stay empty.", "متصفحك لا يستطيع رسم المشاهد ثلاثية الأبعاد (WebGL). النص يعمل لكن المشاهد ستبقى فارغة.")}</p>`);
    return;
  }
  document.fonts.load('700 20px "JetBrains Mono"').finally(() => {
    hero();
    createLesson($("#lesson"));
    createPlayground($("#play-root").closest("section"));
  });
  if ("serviceWorker" in navigator && (location.protocol === "https:" || new URLSearchParams(location.search).has("sw"))) navigator.serviceWorker.register("sw.js").catch(() => {});
}
boot();
