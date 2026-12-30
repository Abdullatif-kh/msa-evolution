// A live run of the real algorithm: a 3D wall of every individual in every generation, the best alignment so far
// as a board, and a small chart. Used by the "evolve it" level and by the lab.
import * as ga from "./ga.js";
import { THREE, signed, C } from "./board3d.js";
import { bi } from "./i18n.js";

const BINS = 32;
export class RunView {
  constructor(g, { seqs, seed = 1, params = {}, hybrid = false, board = true, extra = [] }) {
    this.extra = extra;
    this.g = g;
    this.S = g.stage;
    this.p = { ...ga.DEFAULTS, ...params };
    this.hybrid = hybrid;
    this.useBoard = board;
    this.group = new THREE.Group();
    this.S.add(this.group);
    this.setup(seqs, seed);
  }
  setup(seqs, seed) {
    const N = this.p.population, G = this.p.generations;
    this.seqs = seqs;
    this.seed = seed;
    this.rand = ga.rng(seed);
    const seeds = this.hybrid ? Array(Math.round(N * 0.2)).fill(ga.progressiveSeed(seqs)) : [];
    this.pop = ga.initialPopulation(seqs, N, this.rand, seeds);
    this.gen = 0;
    this.stagnant = 0;
    this.sorted = [this.sortedF(this.pop)];
    this.hist = [ga.summary(this.pop)];
    this.best = this.hist[0].best;
    this.bestRows = this.pop.reduce((a, b) => (b.f > a.f ? b : a)).rows;
    this.lastGain = 0;
    this.group.clear();
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 }), BINS * (G + 1));
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BINS * (G + 1) * 3), 3);
    this.group.add(this.mesh);
    this.labels = this.S.camera.aspect < 1.15 ? [] : [
      this.S.label(new THREE.Vector3(-10, -0.2, 6), bi("lower fitness", "لياقة أقل"), "zone"),
      this.S.label(new THREE.Vector3(10, -0.2, 6), bi("higher fitness", "لياقة أعلى"), "zone"),
      this.S.label(new THREE.Vector3(0, -1.4, 6), bi("front: first generation, back: newest", "الأمام: الجيل الأول، الخلف: الأحدث"), "zone"),
    ];
    this.mount();
    this.draw();
    this.frame();
    this.S.onTheme = () => { this.draw(); this.chart(); };
  }
  sortedF(pop) { return pop.map((p) => p.f).sort((a, b) => b - a); }
  frame() {
    const N = this.p.population, w = N * 0.1 + 1;
    const port = this.S.camera.aspect < 1.15;
    this.S.frame({ x0: port ? -11.5 : -13.5, x1: port ? 11.5 : 13.5, y0: port ? -1 : -4.5, y1: 10 }, { padTop: 0.12, padBottom: port ? 0 : 0.1 });
    this.S.yawT = -0.28; this.S.pitchT = 0.4; this.S.userMoved = true;
  }
  mount() {
    const hud = this.g.el.hud;
    hud.innerHTML = "";
    this.g.hudSet([{ label: ["Generation", "الجيل"], value: "0", sm: false }, { label: ["Best fitness", "أفضل لياقة"], value: signed(this.best), cls: "pos", sm: true }, ...this.extra]);
    this.cv = document.createElement("canvas");
    this.cv.className = "chart";
    hud.appendChild(this.cv);
    const lg = document.createElement("div");
    lg.className = "legend";
    lg.innerHTML = `<span><i style="background:var(--green)"></i>${bi("best", "الأفضل")}</span><span><i style="background:var(--blue)"></i>${bi("average", "المتوسط")}</span>`;
    hud.appendChild(lg);
    this.aln = document.createElement("div");
    this.aln.className = "aln";
    hud.appendChild(this.aln);
    this.alignment();
    this.chart();
  }
  // The wall: one row per generation (the first at the front), one bar per fitness bucket. The bar's height is
  // how many individuals have that fitness, so you watch the whole population slide to the right and narrow.
  draw() {
    const N = this.p.population, G = this.gen, B = BINS;
    let lo = Infinity, hi = -Infinity;
    for (const row of this.sorted) { lo = Math.min(lo, row[N - 1]); hi = Math.max(hi, row[0]); }
    const span = hi - lo || 1;
    const m = new THREE.Matrix4(), c = new THREE.Color(), high = new THREE.Color(C.high), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    const dx = 20 / B, dz = 0.22;
    let n = 0;
    for (let g = 0; g <= G; g++) {
      const row = this.sorted[g], counts = new Array(B).fill(0);
      for (const f of row) counts[Math.min(B - 1, Math.floor(((f - lo) / span) * B))]++;
      const bestBin = Math.min(B - 1, Math.floor(((row[0] - lo) / span) * B));
      for (let k = 0; k < B; k++) {
        if (!counts[k]) continue;
        const h = 0.08 + (counts[k] / N) * 7;
        m.compose(p.set((k - (B - 1) / 2) * dx, h / 2, -g * dz), q, sc.set(dx * 0.84, h, dz * 0.8));
        this.mesh.setMatrixAt(n, m);
        if (g === G) c.set(C.blue);
        else if (k === bestBin) c.set(C.old);
        else c.set(C.low).lerp(high, Math.min(1, (counts[k] / N) * 3));
        this.mesh.setColorAt(n, c);
        n++;
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    this.group.position.z = (this.p.generations * dz) / 2;
  }
  // The best alignment so far, as a small text grid under the chart. Columns where every row agrees are green.
  alignment() {
    const rows = this.bestRows, W = rows[0].length;
    const same = (c) => rows.every((r) => r[c] !== "-" && r[c] === rows[0][c]);
    this.aln.innerHTML = `<small>${bi("Best alignment so far", "أفضل محاذاة حتى الآن")}</small>` + rows.map((r) => `<div>${r.split("").map((ch, c) => `<i class="${ch === "-" ? "g" : same(c) ? "m" : ""}">${ch === "-" ? "\u2013" : ch}</i>`).join("")}</div>`).join("");
  }
  chart() {
    const cv = this.cv, dpr = Math.min(devicePixelRatio || 1, 2), W = 220, H = 84;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + "px"; cv.style.height = H + "px";
    const x = cv.getContext("2d");
    x.scale(dpr, dpr);
    x.clearRect(0, 0, W, H);
    const h = this.hist, G = this.p.generations;
    let lo = Infinity, hi = -Infinity;
    for (const s of h) { lo = Math.min(lo, s.mean); hi = Math.max(hi, s.best); }
    const sp = hi - lo || 1;
    const px = (i) => 8 + (i / G) * (W - 16), py = (v) => H - 10 - ((v - lo) / sp) * (H - 22);
    for (const [key, col] of [["mean", C.blue], ["best", C.green]]) {
      x.strokeStyle = col; x.lineWidth = 3; x.lineJoin = "round"; x.beginPath();
      h.forEach((s, i) => (i ? x.lineTo(px(i), py(s[key])) : x.moveTo(px(i), py(s[key]))));
      x.stroke();
    }
  }
  step() {
    if (this.gen >= this.p.generations) return null;
    const { pop } = ga.nextGeneration(this.pop, this.seqs, this.rand, this.p);
    this.pop = pop;
    this.gen++;
    this.sorted.push(this.sortedF(pop));
    const s = ga.summary(pop);
    this.hist.push(s);
    const gain = s.best - this.best;
    if (gain > 0) { this.best = s.best; this.bestRows = pop.reduce((a, b) => (b.f > a.f ? b : a)).rows; this.stagnant = 0; this.alignment(); }
    else this.stagnant++;
    this.lastGain = gain;
    this.draw();
    this.chart();
    this.g.hudValue(0, String(this.gen));
    this.g.hudValue(1, signed(this.best), "pos sm");
    return { gain, stagnant: this.stagnant, gen: this.gen };
  }
  play(perSecond, onStep) {
    this.pause();
    const my = this.g.token;
    this.timer = setInterval(() => {
      if (my !== this.g.token) return this.pause();
      const r = this.step();
      if (!r) return this.pause();
      onStep && onStep(r);
    }, 1000 / perSecond);
    this.playing = true;
  }
  pause() { clearInterval(this.timer); this.playing = false; }
  destroy() { this.pause(); this.S.remove(this.group); (this.labels || []).forEach((l) => l.remove()); }
}
