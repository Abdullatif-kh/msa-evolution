// The 3D toolkit: a Stage (renderer, camera you can orbit, tweens, picking, DOM labels pinned to 3D points)
// and an interactive Board (letter tiles you can drag, tap, score and carry around).
import * as THREE from "../vendor/three.module.min.js";
import * as ga from "./ga.js";
export { THREE };

export const C = { bg: "#000", base: "#111", ring: "#2e2e2e", strong: "#454545", fg: "#ededed", blue: "#52a8ff", green: "#62c073", amber: "#f2a93b", red: "#ff6166" };
export const signed = (n) => (n > 0 ? "+" + n : n < 0 ? "\u2212" + Math.abs(n) : "0");
export const sign = (n) => (n > 0 ? "pos" : n < 0 ? "neg" : "");

// ---------- tile textures: drawn once, up front ----------
const TEX = new Map();
const STATES = {
  base: { fill: "#111111", ring: C.ring, ink: C.fg },
  hit: { fill: "#10241a", ring: C.green, ink: "#fff" },
  bad: { fill: "#2a1214", ring: C.red, ink: "#fff" },
  pick: { fill: "#0f2133", ring: C.blue, ink: "#fff" },
  dim: { fill: "#0a0a0a", ring: "#1f1f1f", ink: "#7d7d7d" },
  gap: { fill: "#070707", ring: "#1f1f1f", ink: C.amber },
  gaphot: { fill: "#241a0a", ring: C.amber, ink: C.amber },
};
function drawTile(ch, st) {
  const S = 128, s = STATES[st];
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d");
  const r = 24, m = 5;
  g.beginPath();
  g.roundRect(m, m, S - 2 * m, S - 2 * m, r);
  g.fillStyle = s.fill;
  g.fill();
  g.lineWidth = st === "base" || st === "gap" || st === "dim" ? 3 : 5;
  g.strokeStyle = s.ring;
  if (st === "gap") g.setLineDash([10, 9]);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = s.ink;
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (ch === "-") {
    g.fillRect(S / 2 - 16, S / 2 - 3, 32, 6);
  } else {
    g.font = '500 68px "Geist Mono", ui-monospace, monospace';
    g.fillText(ch, S / 2, S / 2 + 4);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export async function preloadTiles() {
  try { await document.fonts.load('500 68px "Geist Mono"'); } catch {}
  for (const ch of ga.AMINO + "-") for (const st of Object.keys(STATES)) TEX.set(ch + st, drawTile(ch, st));
}
const tex = (ch, st) => TEX.get(ch + st) || TEX.get("-" + st);

const SLAB = new THREE.BoxGeometry(0.9, 0.9, 0.2);
const FACE = new THREE.PlaneGeometry(0.96, 0.96);
const SLAB_MAT = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.7, metalness: 0.1 });

// One tile: a dark slab with a flat, crisp face on top.
export function makeTile(ch, st) {
  const g = new THREE.Group();
  const slab = new THREE.Mesh(SLAB, SLAB_MAT);
  const face = new THREE.Mesh(FACE, new THREE.MeshBasicMaterial({ map: tex(ch, st), transparent: true }));
  face.position.z = 0.101;
  g.add(slab, face);
  g.userData = { ch, st, face, slab };
  return g;
}
export function setTile(tile, ch, st) {
  const u = tile.userData;
  if (u.ch === ch && u.st === st) return;
  u.ch = ch; u.st = st;
  u.face.material.map = tex(ch, st);
  u.face.material.needsUpdate = true;
  u.slab.visible = ch !== "-";
}

// ---------- tweens ----------
export const ease = {
  out: (t) => 1 - Math.pow(1 - t, 3),
  inout: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2),
};
const GET = { x: (o) => o.position.x, y: (o) => o.position.y, z: (o) => o.position.z, s: (o) => o.scale.x, rx: (o) => o.rotation.x, ry: (o) => o.rotation.y, o: (o) => o.userData.alpha ?? 1 };
const SET = {
  x: (o, v) => (o.position.x = v), y: (o, v) => (o.position.y = v), z: (o, v) => (o.position.z = v),
  s: (o, v) => o.scale.setScalar(v), rx: (o, v) => (o.rotation.x = v), ry: (o, v) => (o.rotation.y = v),
  o: (o, v) => { o.userData.alpha = v; o.traverse((m) => { if (m.material && m.material.transparent) m.material.opacity = v; }); },
};

export class Stage {
  constructor(canvas, labelsEl, opt = {}) {
    this.canvas = canvas;
    this.labelsEl = labelsEl;
    this.opt = opt;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(opt.fov || 30, 1, 0.1, 400);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-4, 6, 8);
    this.scene.add(sun);
    this.tweens = [];
    this.hits = [];
    this.labels = [];
    this.frameFns = [];
    this.yaw = 0; this.pitch = 0; this.yawT = 0; this.pitchT = 0;
    this.view = { cx: 0, cy: 0, d: 20 };
    this.goal = { cx: 0, cy: 0, d: 20 };
    this.bounds = null;
    this.userMoved = false;
    this.running = false;
    this.t = 0;
    this.orbit = opt.orbit !== false;
    this.sway = opt.sway !== false && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.tmp = new THREE.Vector3();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.bind();
    this.resize();
  }
  resize() {
    const p = this.canvas.parentElement, w = Math.max(1, p.clientWidth), h = Math.max(1, p.clientHeight);
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.bounds) this.frame(this.bounds, { ...(this.fo || {}), snap: true });
  }
  // Fit a rectangle (world units) into view.
  frame(b, o = {}) {
    this.bounds = b;
    this.fo = { padTop: o.padTop, padBottom: o.padBottom };
    let padTop = o.padTop ?? (this.w < 760 ? 0.2 : 0.16);
    const padBot = o.padBottom ?? 0.08;
    // on phones the HUD sits over the top of the stage: keep the scene clear of it
    const hud = this.w < 760 && this.canvas.parentElement.querySelector(".hud");
    if (hud && hud.offsetHeight > 0 && this.h > hud.offsetHeight + 120) padTop = Math.max(padTop, this.h / (this.h - hud.offsetHeight - 14) - 1);
    const bw = (b.x1 - b.x0) * 1.06 + 0.3, bh0 = b.y1 - b.y0;
    const bh = bh0 * (1 + padTop + padBot) + 0.3;
    const tan = Math.tan((this.camera.fov * Math.PI) / 360);
    const d = Math.max(bh / 2 / tan, bw / 2 / (tan * this.camera.aspect));
    const cy = (b.y0 + b.y1) / 2 + bh0 * (padTop - padBot) / 2;
    this.goal = { cx: (b.x0 + b.x1) / 2, cy, d };
    if (o.snap) this.view = { ...this.goal };
  }
  add(o) { this.scene.add(o); return o; }
  remove(o) { this.scene.remove(o); this.hits = this.hits.filter((h) => !isIn(h, o)); }
  reset() {
    for (const c of [...this.scene.children]) if (!c.isLight) this.scene.remove(c);
    this.tweens.length = 0; this.hits = []; this.frameFns = [];
    this.clearLabels();
    this.resetView();
  }
  resetView() { this.yawT = 0; this.pitchT = 0; this.userMoved = false; }
  onFrame(fn) { this.frameFns.push(fn); }
  sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
  tween(obj, props, ms = 450, fn = ease.out) {
    return new Promise((resolve) => {
      const from = {};
      for (const k in props) from[k] = GET[k](obj);
      this.tweens = this.tweens.filter((t) => !(t.obj === obj && Object.keys(props).some((k) => k in t.props)));
      this.tweens.push({ obj, props, from, t0: performance.now(), ms, fn, resolve });
    });
  }
  // A DOM label pinned to a 3D point or object.
  label(anchor, html, cls = "", dx = 0, dy = 0) {
    const el = document.createElement("div");
    el.className = "l3 " + cls;
    const sp = document.createElement("span");
    sp.innerHTML = html;
    el.appendChild(sp);
    this.labelsEl.appendChild(el);
    const l = { el, sp, anchor, dx, dy, cls, set: (h) => (sp.innerHTML = h), style: (c) => (el.className = "l3 " + c), remove: () => { el.remove(); this.labels = this.labels.filter((x) => x !== l); } };
    this.labels.push(l);
    return l;
  }
  clearLabels() { this.labels.forEach((l) => l.el.remove()); this.labels = []; }
  start() { if (this.running) return; this.running = true; this.last = performance.now(); requestAnimationFrame((n) => this.loop(n)); }
  stop() { this.running = false; }
  loop(now) {
    if (!this.running) return;
    requestAnimationFrame((n) => this.loop(n));
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now; this.t += dt;
    for (const tw of this.tweens) {
      const k = Math.min(1, (now - tw.t0) / tw.ms), e = tw.fn(k);
      for (const p in tw.props) SET[p](tw.obj, tw.from[p] + (tw.props[p] - tw.from[p]) * e);
      if (k >= 1) tw.done = true;
    }
    if (this.tweens.some((t) => t.done)) {
      const done = this.tweens.filter((t) => t.done);
      this.tweens = this.tweens.filter((t) => !t.done);
      done.forEach((t) => t.resolve());
    }
    for (const fn of this.frameFns) fn(dt, this.t);
    const k = 1 - Math.pow(0.0005, dt);
    for (const a of ["cx", "cy", "d"]) this.view[a] += (this.goal[a] - this.view[a]) * k;
    const sw = this.sway && !this.userMoved ? Math.sin(this.t * 0.5) : 0;
    this.yaw += (this.yawT + sw * 0.07 - this.yaw) * k;
    this.pitch += (this.pitchT + sw * 0.03 - this.pitch) * k;
    const { cx, cy, d } = this.view;
    this.camera.position.set(cx + Math.sin(this.yaw) * Math.cos(this.pitch) * d, cy + Math.sin(this.pitch) * d, Math.cos(this.yaw) * Math.cos(this.pitch) * d);
    this.camera.lookAt(cx, cy, 0);
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
  }
  placeLabels() {
    const w = this.w, h = this.h;
    for (const l of this.labels) {
      const a = l.anchor;
      if (a.isObject3D) a.getWorldPosition(this.tmp); else this.tmp.copy(a);
      this.tmp.project(this.camera);
      const vis = this.tmp.z < 1;
      l.el.style.opacity = vis ? "" : "0";
      l.el.style.transform = `translate3d(${(this.tmp.x * 0.5 + 0.5) * w + l.dx}px, ${(-this.tmp.y * 0.5 + 0.5) * h + l.dy}px, 0)`;
    }
  }
  // ----- picking: interactive meshes carry userData.h = { down, move, up, click, hover, out } -----
  interactive(mesh, h) { mesh.userData.h = h; this.hits.push(mesh); return mesh; }
  worldOnPlane(ev, z = 0) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    const p = new THREE.Vector3();
    this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), p);
    return p;
  }
  pick(ev) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    const hit = this.ray.intersectObjects(this.hits.filter((m) => m.visible && isShown(m)), false)[0];
    return hit ? hit.object : null;
  }
  bind() {
    const cv = this.canvas;
    let cap = null, orbit = null, hover = null;
    cv.addEventListener("pointerdown", (ev) => {
      cv.setPointerCapture(ev.pointerId);
      const m = this.pick(ev);
      if (m && m.userData.h) {
        cap = { m, x: ev.clientX, y: ev.clientY, moved: false };
        const p = this.worldOnPlane(ev);
        m.userData.h.down && m.userData.h.down(p, ev);
        cv.classList.add("grabbing");
      } else if (this.orbit) {
        orbit = { x: ev.clientX, y: ev.clientY, yaw: this.yawT, pitch: this.pitchT };
        this.userMoved = true;
        cv.classList.add("grabbing");
      }
    });
    cv.addEventListener("pointermove", (ev) => {
      if (cap) {
        if (Math.hypot(ev.clientX - cap.x, ev.clientY - cap.y) > 6) cap.moved = true;
        cap.m.userData.h.move && cap.m.userData.h.move(this.worldOnPlane(ev), ev, cap.moved);
      } else if (orbit) {
        this.yawT = Math.max(-0.9, Math.min(0.9, orbit.yaw - (ev.clientX - orbit.x) * 0.006));
        this.pitchT = Math.max(-0.6, Math.min(0.6, orbit.pitch + (ev.clientY - orbit.y) * 0.006));
      } else if (ev.pointerType === "mouse") {
        const m = this.pick(ev);
        if (m !== hover) {
          hover && hover.userData.h.out && hover.userData.h.out();
          hover = m;
          m && m.userData.h.hover && m.userData.h.hover();
          cv.classList.toggle("pointer", !!(m && m.userData.h.click || m && m.userData.h.down));
        }
      }
    });
    const end = (ev) => {
      if (cap) {
        const h = cap.m.userData.h;
        h.up && h.up(this.worldOnPlane(ev), ev, cap.moved);
        if (!cap.moved && h.click) h.click(ev);
        cap = null;
      }
      orbit = null;
      cv.classList.remove("grabbing");
    };
    cv.addEventListener("pointerup", end);
    cv.addEventListener("pointercancel", end);
    cv.addEventListener("dblclick", () => this.resetView());
  }
}
const isIn = (m, root) => { for (let o = m; o; o = o.parent) if (o === root) return true; return false; };
const isShown = (m) => { for (let o = m; o; o = o.parent) if (!o.visible) return false; return true; };

// ---------- the board ----------
export const PITCH = 1.08;
export class Board {
  // rows: array of equal-length strings, '-' is a gap.
  constructor(stage, rows, opt = {}) {
    this.stage = stage;
    this.opt = opt;
    this.group = new THREE.Group();
    stage.add(this.group);
    this.home = new THREE.Vector3();
    this.onTap = null; this.onMove = null;
    this.selected = null;
    this.tileState = () => null;
    this.colLabels = [];
    this.nameLabels = [];
    this.myHits = [];
    this.build(rows);
  }
  get W() { return this.rows[0].length; }
  get H() { return this.rows.length; }
  get width() { return this.W * PITCH; }
  get height() { return this.H * PITCH; }
  cellPos(r, c) { return new THREE.Vector3((c - (this.W - 1) / 2) * PITCH, ((this.H - 1) / 2 - r) * PITCH, 0); }
  build(rows) {
    this.group.clear();
    this.stage.hits = this.stage.hits.filter((h) => !this.myHits.includes(h));
    this.myHits = [];
    this.rows = rows.slice();
    this.cells = rows.map((row, r) => row.split("").map((ch, c) => this.makeCell(r, c, ch)));
    if (this.opt.drag) this.addHandle();
    this.refreshStates();
    this.drawNames();
    this.drawScores();
  }
  makeCell(r, c, ch) {
    const t = makeTile(ch, ch === "-" ? "gap" : "base");
    t.position.copy(this.cellPos(r, c));
    t.userData.r = r; t.userData.c = c;
    this.group.add(t);
    if (this.opt.slide) this.myHits.push(this.stage.interactive(t.userData.face, this.slideHandlers(t)));
    return t;
  }
  addHandle() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(this.width + 0.6, this.height + 0.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    m.position.z = -0.3;
    this.group.add(m);
    this.handle = m;
    let off = new THREE.Vector3(), lifted = false;
    this.myHits.push(m);
    this.stage.interactive(m, {
      down: (p) => { off.copy(this.group.position).sub(p); off.z = 0; if (this.opt.drag.start && this.opt.drag.start(this) === false) return; lifted = true; this.stage.tween(this.group, { z: 1.2 }, 150); },
      move: (p) => { if (!lifted) return; this.group.position.x = p.x + off.x; this.group.position.y = p.y + off.y; this.opt.drag.move && this.opt.drag.move(this); },
      up: (p, ev, moved) => { if (!lifted) return; lifted = false; this.stage.tween(this.group, { z: 0 }, 150); this.opt.drag.drop && this.opt.drag.drop(this, moved); },
      click: () => this.opt.drag.click && this.opt.drag.click(this),
    });
  }
  // ----- letters you can slide -----
  bounds(r, c) {
    const row = this.rows[r];
    let lo = c, hi = c;
    while (lo > 0 && row[lo - 1] === "-") lo--;
    while (hi < this.W - 1 && row[hi + 1] === "-") hi++;
    return [lo, hi];
  }
  slideHandlers(tile) {
    let drag = null;
    return {
      down: (p) => {
        const { r, c, ch } = { r: tile.userData.r, c: tile.userData.c, ch: tile.userData.ch };
        if (ch === "-") { drag = null; return; }
        const [lo, hi] = this.bounds(r, c);
        drag = { r, c, lo, hi, x0: this.group.worldToLocal(p.clone()).x - tile.position.x, moved: false };
        tile.position.z = 0.35;
      },
      move: (p, ev, moved) => {
        if (!drag || !moved) return;
        drag.moved = true;
        const lx = this.group.worldToLocal(p.clone()).x - drag.x0;
        const col = Math.max(drag.lo, Math.min(drag.hi, lx / PITCH + (this.W - 1) / 2));
        tile.position.x = (col - (this.W - 1) / 2) * PITCH;
      },
      up: () => {
        if (!drag) return;
        const d = drag; drag = null;
        tile.position.z = 0;
        if (!d.moved) return this.tap(d.r, d.c);
        const to = Math.max(d.lo, Math.min(d.hi, Math.round(tile.position.x / PITCH + (this.W - 1) / 2)));
        this.moveLetter(d.r, d.c, to);
      },
      click: () => {},
      hover: () => {},
    };
  }
  tap(r, c) {
    this.select(r, c);
    this.onTap && this.onTap(r, c);
  }
  select(r, c) { this.selected = r == null ? null : { r, c }; this.refreshStates(); }
  // Slide the letter at (r,c) to column `to`; every cell in between is already a gap.
  moveLetter(r, c, to, animate = true) {
    const a = this.cells[r][c], b = this.cells[r][to];
    if (to === c) { this.stage.tween(a, { x: this.cellPos(r, c).x }, 150); return false; }
    this.hintMove = null;
    this.cells[r][c] = b; this.cells[r][to] = a;
    a.userData.c = to; b.userData.c = c;
    const row = this.rows[r].split("");
    [row[c], row[to]] = [row[to], row[c]];
    this.rows[r] = row.join("");
    if (this.opt.slide) this.selected = { r, c: to };
    if (animate) { this.stage.tween(a, { x: this.cellPos(r, to).x }, 160); this.stage.tween(b, { x: this.cellPos(r, c).x }, 160); }
    else { a.position.x = this.cellPos(r, to).x; b.position.x = this.cellPos(r, c).x; }
    this.refreshStates();
    this.drawScores();
    this.onMove && this.onMove(r, c, to);
    return true;
  }
  nudge(dir) {
    if (!this.selected) return false;
    const { r, c } = this.selected;
    if (this.rows[r][c] === "-") return false;
    const [lo, hi] = this.bounds(r, c);
    const to = c + dir;
    if (to < lo || to > hi) return false;
    return this.moveLetter(r, c, to);
  }
  // ----- content -----
  setRows(rows, pop = true) {
    if (rows.length !== this.H || rows[0].length !== this.W) return this.build(rows);
    this.rows = rows.slice();
    rows.forEach((row, r) => row.split("").forEach((ch, c) => {
      const t = this.cells[r][c];
      if (t.userData.ch !== ch) {
        setTile(t, ch, ch === "-" ? "gap" : "base");
        if (pop) { t.scale.setScalar(0.7); this.stage.tween(t, { s: 1 }, 320, ease.back); }
      }
    }));
    this.refreshStates();
    this.drawScores();
  }
  // Colour tiles by a rule: fn(r, c, ch, board) -> 'hit' | 'bad' | 'pick' | 'dim' | null
  setStateRule(fn) { this.tileState = fn || (() => null); this.refreshStates(); }
  refreshStates() {
    const sel = this.selected;
    this.cells.forEach((row, r) => row.forEach((t, c) => {
      const ch = this.rows[r][c];
      let st = this.tileState(r, c, ch, this) || (ch === "-" ? "gap" : "base");
      if (sel && sel.r === r && sel.c === c && ch !== "-") st = "pick";
      const hm = this.hintMove;
      if (hm && hm.r === r && (c === hm.c || c === hm.to)) st = c === hm.c ? "pick" : "gaphot";
      setTile(t, ch, st);
    }));
  }
  drawNames() {
    this.nameLabels.forEach((l) => l.remove());
    this.nameLabels = [];
    if (this.opt.names === false) return;
    this.rows.forEach((_, r) => {
      const p = this.cellPos(r, 0);
      p.x -= PITCH * 0.95;
      const a = new THREE.Object3D(); a.position.copy(p); this.group.add(a);
      this.nameLabels.push(this.stage.label(a, "S" + (r + 1), "", this.opt.nameDx ?? 0));
    });
  }
  // Column totals under the board; the fitness is their sum.
  drawScores() {
    this.colLabels.forEach((l) => l.remove());
    this.colLabels = [];
    if (!this.opt.scores) return;
    for (let c = 0; c < this.W; c++) {
      if (this.rows.every((r) => r[c] === "-")) continue;
      const total = ga.columnScore(this.rows, c).total;
      const a = new THREE.Object3D(); a.position.copy(this.cellPos(this.H - 1, c)); a.position.y -= PITCH * 0.95; this.group.add(a);
      this.colLabels.push(this.stage.label(a, signed(total), `pill ${sign(total)}`));
    }
  }
  // Fitness ignoring columns that are gaps in every row (the board has spare room to slide in).
  score() {
    const keep = [...Array(this.W).keys()].filter((c) => this.rows.some((r) => r[c] !== "-"));
    return ga.fitness(this.rows.map((r) => keep.map((c) => r[c]).join("")));
  }
  rect() {
    const p = this.group.position, s = this.group.scale.x;
    return { x0: p.x - (this.width * s) / 2, x1: p.x + (this.width * s) / 2, y0: p.y - (this.height * s) / 2, y1: p.y + (this.height * s) / 2 };
  }
  setLabelsVisible(on) { [...this.colLabels, ...this.nameLabels].forEach((l) => (l.el.style.display = on ? "" : "none")); }
  async moveTo(x, y, ms = 500) { await Promise.all([this.stage.tween(this.group, { x, y }, ms, ease.inout)]); this.home.set(x, y, 0); }
  destroy() {
    this.colLabels.forEach((l) => l.remove());
    this.nameLabels.forEach((l) => l.remove());
    this.stage.remove(this.group);
  }
}
