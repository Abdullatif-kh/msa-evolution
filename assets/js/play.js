// The playground: the real algorithm (population 100, 50 generations by default) on sequences you
// choose. The 3D view is a wall of bars: one bar per individual (sorted left to right by fitness),
// one row per generation, so you can watch the whole population climb.
import { Stage, THREE, textSprite } from "./three-kit.js";
import * as ga from "./ga.js";
import { t, ltr, esc, onLang } from "./i18n.js";

const PRESETS = [
  { id: "worked", name: () => t("The worked example (3 × 4)", "المثال المحلول (3 × 4)"), seqs: ["AGCT", "AGRT", "ACRT"] },
  { id: "small", name: () => t("A small family (4 × 9)", "عائلة صغيرة (4 × 9)"), seqs: ["MKVLAAGIV", "MKVIAGIV", "MRVLAGLV", "KVLAAGIVL"] },
  { id: "large", name: () => t("Longer chains (5 × 16)", "سلاسل أطول (5 × 16)"), seqs: ["MKTAYIAKQRQISFVK", "MKTAYIAKQRISFVKS", "MKSAYIAKQRQISFVK", "MKTAYLAKQRQISFVR", "KTAYIAKQRQISFVKS"] },
];
const MAX_P = 200,
  MAX_G = 100;

export function createPlayground(root) {
  const $ = (s) => root.querySelector(s);
  const stage = new Stage($("#play-canvas"), { fov: 34 });
  const chart = $("#play-chart");
  const state = { seqs: PRESETS[1].seqs, pop: [], gen: 0, history: [], rand: null, running: false, timer: null, compare: null, log: [], seed: 1 };
  let params = { ...ga.DEFAULTS };

  // ---- 3D wall ----
  const bw = 0.8;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.1 });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX_P * (MAX_G + 1));
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const world = new THREE.Group();
  world.add(mesh);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x0d1428, transparent: true, opacity: 0.0 }));
  world.add(floor);
  const axis = (txt, x, y, z, color = "#a9b6d6") => {
    const sp = textSprite(txt, { size: 54, color, scale: 0.0085 });
    sp.position.set(x, y, z);
    world.add(sp);
    return sp;
  };
  axis("◂ best", -6.6, 0.1, 1.6, "#fbbf24");
  axis("worst ▸", 6.6, 0.1, 1.6);
  const genLabel = axis("generations ▸", 10.4, 0.1, -4);
  stage.scene.add(world);
  stage.camera.position.set(0, 13, 20);
  stage.target.set(0, 1.4, -4);
  let yaw = -0.35,
    drag = null,
    idle = 0;
  const canvas = $("#play-canvas");
  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, yaw };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => drag && (yaw = drag.yaw + (e.clientX - drag.x) * 0.006));
  canvas.addEventListener("pointerup", () => {
    drag = null;
    idle = performance.now();
  });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  stage.onFrame = (now) => {
    if (!drag && !reduce && now - idle > 2500) yaw += Math.sin(now / 5200) * 0.0009;
    world.rotation.y = yaw;
  };

  function layout() {
    const P = state.pop.length || 1;
    const G = Math.max(state.history.length, 1);
    const all = state.history.flatMap((h) => h.fits);
    const lo = Math.min(...all),
      hi = Math.max(...all);
    const span = Math.max(hi - lo, 1);
    const width = 14,
      step = width / P,
      dz = Math.min(0.45, 15 / Math.max(G, 1));
    const m = new THREE.Matrix4(),
      col = new THREE.Color();
    let i = 0;
    state.history.forEach((h, g) => {
      h.fits.forEach((f, r) => {
        const k = (f - lo) / span;
        const height = 0.1 + Math.pow(k, 1.8) * 6;
        m.compose(new THREE.Vector3(-width / 2 + (r + 0.5) * step, height / 2, -g * dz), new THREE.Quaternion(), new THREE.Vector3(Math.max(step * 0.7, 0.05), height, dz * 0.62));
        mesh.setMatrixAt(i, m);
        col.setHSL(0.5 - k * 0.38, 0.7, 0.35 + k * 0.28);
        if (r === 0) col.set("#fbbf24");
        mesh.setColorAt(i, col);
        i++;
      });
    });
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    stage.target.set(0, 1.6, -Math.min(G * dz, 15) / 2 + 1);
    genLabel.position.z = -Math.min(G * dz, 15) / 2;
  }

  // ---- algorithm control ----
  function parseSeqs() {
    const lines = $("#play-seqs").value.split(/\n+/).map((s) => s.replace(/[^A-Za-z]/g, "").toUpperCase()).filter(Boolean);
    if (lines.length < 2 || lines.length > 6) return { error: t("Enter 2 to 6 sequences, one per line.", "أدخل من 2 إلى 6 تسلسلات، تسلسل في كل سطر.") };
    const bad = lines.find((s) => [...s].some((ch) => !ga.AMINO.includes(ch)));
    if (bad) return { error: t("Use only the 20 amino-acid letters: ", "استخدم حروف الأحماض الأمينية العشرين فقط: ") + ga.AMINO };
    if (lines.some((s) => s.length < 3 || s.length > 40)) return { error: t("Each sequence needs 3 to 40 letters.", "يجب أن يكون طول كل تسلسل من 3 إلى 40 حرفًا.") };
    return { seqs: lines };
  }
  function readParams() {
    params = {
      population: Number($("#p-pop").value),
      generations: Number($("#p-gen").value),
      crossover: Number($("#p-cx").value),
      mutation: Number($("#p-mu").value),
      parents: 0.6,
    };
    state.seed = Number($("#p-seed").value) || 1;
    $("#v-pop").textContent = params.population;
    $("#v-gen").textContent = params.generations;
    $("#v-cx").textContent = params.crossover.toFixed(2);
    $("#v-mu").textContent = params.mutation.toFixed(2);
  }
  function seeds(hybrid, seqs) {
    if (!hybrid) return [];
    const s = ga.progressiveSeed(seqs);
    return Array.from({ length: Math.round(params.population * 0.2) }, () => s);
  }
  function start() {
    stop();
    const r = parseSeqs();
    $("#play-error").textContent = r.error || "";
    if (r.error) return false;
    readParams();
    state.seqs = r.seqs;
    state.rand = ga.rng(state.seed);
    state.pop = ga.initialPopulation(state.seqs, params.population, state.rand, seeds($("#p-hybrid").checked, state.seqs));
    state.gen = 0;
    state.history = [snapshot(state.pop)];
    state.log = [];
    state.compare = null;
    render();
    return true;
  }
  const snapshot = (pop) => {
    const sorted = pop.slice().sort((a, b) => b.f - a.f);
    const s = ga.summary(pop);
    return { fits: sorted.map((p) => p.f), best: s.best, mean: s.mean, top: sorted[0].rows };
  };
  function stepOnce() {
    if (!state.pop.length && !start()) return false;
    if (state.gen >= params.generations) return false;
    const { pop, stats } = ga.nextGeneration(state.pop, state.seqs, state.rand, params);
    state.pop = pop;
    state.gen++;
    state.history.push(snapshot(pop));
    const mu = stats.mutations.map((m) => `${m.kind} ${m.gain >= 0 ? "+" : ""}${m.gain}`).join(", ");
    state.log.unshift(
      t(`Generation ${state.gen}: ${stats.crossovers} crossovers (operator I: ${stats.op1}, II: ${stats.op2}), ${stats.mutations.length} mutation${stats.mutations.length === 1 ? "" : "s"}${mu ? " (" + mu + ")" : ""}.`, `الجيل ${state.gen}: ${stats.crossovers} تزاوجًا (المشغّل I: ${stats.op1}، المشغّل II: ${stats.op2})، ${stats.mutations.length} طفرة${mu ? " (" + mu + ")" : ""}.`),
    );
    render();
    return state.gen < params.generations;
  }
  function stop() {
    state.running = false;
    clearInterval(state.timer);
    setButtons();
  }
  function run() {
    if (state.running) return stop();
    if (!state.pop.length || state.gen >= params.generations) if (!start()) return;
    state.running = true;
    setButtons();
    const speed = Number($("#p-speed").value);
    state.timer = setInterval(() => {
      if (!stepOnce()) stop();
    }, 1000 / speed);
  }
  function setButtons() {
    $("#btn-run").textContent = state.running ? t("❚❚ Pause", "❚❚ إيقاف مؤقت") : state.gen > 0 && state.gen < params.generations ? t("▶ Continue", "▶ متابعة") : t("▶ Run", "▶ تشغيل");
    $("#btn-run").setAttribute("aria-pressed", String(state.running));
  }

  // ---- drawing ----
  function render() {
    layout();
    const h = state.history[state.history.length - 1];
    $("#s-gen").textContent = `${state.gen} / ${params.generations}`;
    $("#s-best").textContent = h.best;
    $("#s-mean").textContent = h.mean.toFixed(1);
    $("#s-evals").textContent = ((state.gen + 1) * params.population).toLocaleString("en-US");
    $("#s-start").textContent = state.history[0].best;
    renderBest(h.top);
    drawChart();
    $("#play-log").innerHTML = state.log.slice(0, 5).map((l) => `<li>${esc(l)}</li>`).join("");
    setButtons();
  }
  function renderBest(rows) {
    const w = rows[0].length;
    const cols = Array.from({ length: w }, (_, c) => ga.columnScore(rows, c).total);
    $("#best-grid").innerHTML =
      `<div class="aln" dir="ltr">${rows.map((r, i) => `<div class="aln-row"><span class="aln-name">S${i + 1}</span>${[...r].map((ch, c) => `<span class="cell ${ch === "-" ? "gap" : cols[c] > 0 ? "g" : cols[c] < 0 ? "b" : ""}">${ch}</span>`).join("")}</div>`).join("")}<div class="aln-row"><span class="aln-name">Σ</span>${cols.map((v) => `<span class="sc ${v > 0 ? "g" : v < 0 ? "b" : ""}">${v > 0 ? "+" + v : v}</span>`).join("")}</div></div>`;
  }
  function drawChart() {
    const ctx = chart.getContext("2d");
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = chart.clientWidth,
      H = chart.clientHeight;
    chart.width = W * dpr;
    chart.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const series = state.compare
      ? [
          { v: state.compare.plain, color: "#60a5fa", name: t("Random start", "بداية عشوائية") },
          { v: state.compare.hybrid, color: "#fbbf24", name: t("Hybrid start", "بداية هجينة") },
        ]
      : [
          { v: state.history.map((h) => h.mean), color: "#7f8fb8", name: t("Average", "المتوسط") },
          { v: state.history.map((h) => h.best), color: "#2dd4bf", name: t("Best", "الأفضل") },
        ];
    const all = series.flatMap((s) => s.v);
    const lo = Math.min(...all),
      hi = Math.max(...all, lo + 1);
    const padL = 44,
      padB = 28,
      padT = 14,
      padR = 12;
    const X = (i, n) => padL + (i / Math.max(n - 1, 1)) * (W - padL - padR);
    const Y = (v) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);
    ctx.font = '500 14px "JetBrains Mono", monospace';
    ctx.fillStyle = "#a9b6d6";
    ctx.strokeStyle = "#25314f";
    ctx.lineWidth = 1;
    for (let k = 0; k <= 3; k++) {
      const v = lo + ((hi - lo) * k) / 3,
        y = Y(v);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(Math.round(v), padL - 6, y + 4);
    }
    const n = state.compare ? state.compare.plain.length : params.generations + 1;
    ctx.textAlign = "center";
    ctx.fillText("0", padL, H - 8);
    ctx.fillText(String(n - 1), W - padR - 4, H - 8);
    series.forEach((s) => {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      s.v.forEach((v, i) => (i ? ctx.lineTo(X(i, n), Y(v)) : ctx.moveTo(X(i, n), Y(v))));
      ctx.stroke();
    });
    $("#chart-legend").innerHTML = series.map((s) => `<li><i style="background:${s.color}"></i>${s.name}</li>`).join("");
  }

  // ---- compare random start vs hybrid start ----
  function compare() {
    stop();
    const r = parseSeqs();
    $("#play-error").textContent = r.error || "";
    if (r.error) return;
    readParams();
    const runOne = (hybrid) => {
      const rand = ga.rng(state.seed);
      let pop = ga.initialPopulation(r.seqs, params.population, rand, seeds(hybrid, r.seqs));
      const curve = [ga.summary(pop).best];
      for (let g = 0; g < params.generations; g++) {
        pop = ga.nextGeneration(pop, r.seqs, rand, params).pop;
        curve.push(ga.summary(pop).best);
      }
      return curve;
    };
    const plain = runOne(false),
      hybrid = runOne(true);
    state.compare = { plain, hybrid };
    const top = Math.max(...plain, ...hybrid);
    const first = (c) => c.findIndex((v) => v >= top);
    const fp = first(plain),
      fh = first(hybrid);
    $("#compare-note").innerHTML = t(
      `Same sequences, same seed. The best score reached overall is ${ltr(top)}. The random start reached it at generation ${ltr(fp < 0 ? "–" : fp)} and the hybrid start (20% progressive seeds) at generation ${ltr(fh < 0 ? "–" : fh)}.`,
      `التسلسلات نفسها والبذرة نفسها. أعلى نتيجة بلغها التشغيلان ${ltr(top)}. بلغتها البداية العشوائية في الجيل ${ltr(fp < 0 ? "–" : fp)}، والبداية الهجينة (20% بذور تدريجية) في الجيل ${ltr(fh < 0 ? "–" : fh)}.`,
    );
    drawChart();
  }

  // ---- wiring ----
  function fillPreset(id) {
    const p = PRESETS.find((x) => x.id === id);
    $("#play-seqs").value = p.seqs.join("\n");
  }
  $("#p-preset").addEventListener("change", (e) => {
    fillPreset(e.target.value);
    start();
  });
  ["#p-pop", "#p-gen", "#p-cx", "#p-mu"].forEach((s) => $(s).addEventListener("input", readParams));
  ["#p-pop", "#p-gen"].forEach((s) => $(s).addEventListener("change", () => start()));
  $("#p-hybrid").addEventListener("change", () => start());
  $("#btn-run").addEventListener("click", run);
  $("#btn-step").addEventListener("click", () => {
    if (state.running) stop();
    if (state.gen >= params.generations) start();
    stepOnce();
  });
  $("#btn-reset").addEventListener("click", start);
  $("#btn-seed").addEventListener("click", () => {
    $("#p-seed").value = String(1 + Math.floor(Math.random() * 9999));
    start();
  });
  $("#btn-compare").addEventListener("click", compare);
  $("#btn-mu").addEventListener("click", () => {
    $("#p-mu").value = "0.2";
    readParams();
    start();
  });
  addEventListener("resize", () => state.history.length && drawChart());

  function build() {
    $("#p-preset").innerHTML = PRESETS.map((p) => `<option value="${p.id}" ${p.id === "small" ? "selected" : ""}>${p.name()}</option>`).join("");
  }
  build();
  fillPreset("small");
  readParams();
  start();
  onLang(() => {
    build();
    $("#p-preset").value = PRESETS.find((p) => p.seqs.join() === state.seqs.join())?.id || "small";
    render();
  });
  return { start, stage };
}
