// A small 3D toolkit for this project: a stage (renderer, camera, tweens) and a Board that draws
// an alignment as a grid of letter tiles. Letters are drawn on canvas textures, so no 3D font is needed.
import * as THREE from "../vendor/three.module.min.js";
export { THREE };

export const TINTS = {
  n: ["#e8eefc", "#0b1020"], // plain residue
  g: ["#34d399", "#04210f"], // positive score
  b: ["#fb7185", "#2b0610"], // negative score
  a: ["#fbbf24", "#2a1a00"], // changed or chosen
  p1: ["#60a5fa", "#04132e"], // came from parent 1
  p2: ["#c4a1ff", "#170a35"], // came from parent 2
  x: ["#2b3556", "#8190b5"], // dimmed
};

const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
export const ease = { inOut: easeInOut, out: (k) => 1 - Math.pow(1 - k, 3), linear: (k) => k };

// ---- textures -------------------------------------------------------------------------------
const textures = new Map();
function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function letterTexture(ch, tint) {
  const key = ch + "|" + tint;
  if (textures.has(key)) return textures.get(key);
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const [bg, fg] = TINTS[tint] || TINTS.n;
  if (ch === "-") {
    g.fillStyle = "#0e1630";
    rounded(g, 4, 4, 120, 120, 22);
    g.fill();
    g.setLineDash([10, 8]);
    g.lineWidth = 4;
    g.strokeStyle = tint === "a" ? "#fbbf24" : "#5b6b95";
    rounded(g, 8, 8, 112, 112, 20);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = tint === "a" ? "#fbbf24" : "#7f8fb8";
    g.fillRect(40, 58, 48, 12);
  } else {
    g.fillStyle = bg;
    rounded(g, 4, 4, 120, 120, 22);
    g.fill();
    g.fillStyle = fg;
    g.font = '700 78px "JetBrains Mono", ui-monospace, monospace';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(ch, 64, 70);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  textures.set(key, t);
  return t;
}
export function refreshTextures() {
  textures.forEach((t) => t.dispose());
  textures.clear();
}

const materials = new Map();
function tileMaterials(ch, tint) {
  const key = ch + "|" + tint;
  if (materials.has(key)) return materials.get(key);
  const gap = ch === "-";
  const side = new THREE.MeshStandardMaterial({
    color: gap ? "#16203f" : TINTS[tint]?.[0] || "#e8eefc",
    roughness: 0.6,
    transparent: gap,
    opacity: gap ? 0.55 : 1,
  });
  const face = new THREE.MeshStandardMaterial({
    map: letterTexture(ch, tint),
    roughness: 0.4,
    metalness: 0.05,
    transparent: gap,
    opacity: gap ? 0.85 : 1,
  });
  const m = [side, side, side, side, face, side];
  materials.set(key, m);
  return m;
}
export function tileMesh(ch, tint = "n") {
  return new THREE.Mesh(ch === "-" ? thinGeo : boxGeo, tileMaterials(ch, tint));
}
const boxGeo = new THREE.BoxGeometry(0.92, 0.92, 0.3);
const thinGeo = new THREE.BoxGeometry(0.92, 0.92, 0.12);

// ---- sprites (labels, score badges) ----------------------------------------------------------
export function textSprite(lines, { color = "#eef3ff", size = 64, bg = null, scale = 0.012, mono = false } = {}) {
  const list = Array.isArray(lines) ? lines : [lines];
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  const family = mono ? '"JetBrains Mono", monospace' : 'Inter, "Almarai", sans-serif';
  const font = (i) => `${i === 0 ? 700 : 500} ${i === 0 ? size : size * 0.72}px ${family}`;
  let w = 0;
  list.forEach((l, i) => {
    g.font = font(i);
    w = Math.max(w, g.measureText(l).width);
  });
  const pad = size * 0.4;
  c.width = Math.ceil(w + pad * 2);
  c.height = Math.ceil(size * 1.25 * list.length + pad);
  if (bg) {
    g.fillStyle = bg;
    rounded(g, 0, 0, c.width, c.height, size * 0.35);
    g.fill();
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  list.forEach((l, i) => {
    g.font = font(i);
    g.fillStyle = i === 0 ? color : "#a9b6d6";
    g.fillText(l, c.width / 2, pad / 2 + size * 0.62 + i * size * 1.25);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  s.scale.set(c.width * scale, c.height * scale, 1);
  s.renderOrder = 10;
  return s;
}
export const scoreColor = (n) => (n > 0 ? "#4ade80" : n < 0 ? "#fb7185" : "#a9b6d6");
export const signed = (n) => (n > 0 ? "+" + n : String(n).replace("-", "\u2212"));

// ---- stage -----------------------------------------------------------------------------------
const stages = new Set();
let loopOn = false;
function loop(now) {
  stages.forEach((s) => s.frame(now));
  requestAnimationFrame(loop);
}

export class Stage {
  constructor(canvas, { fov = 32, alpha = true } = {}) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 400);
    this.target = new THREE.Vector3();
    this.camera.position.set(0, 2, 20);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-6, 10, 14);
    this.scene.add(key);
    const rim = new THREE.PointLight(0x2dd4bf, 120, 60);
    rim.position.set(10, 6, 8);
    this.scene.add(rim);
    this.jobs = [];
    this.instant = false;
    this.visible = true;
    this.lastBox = null;
    this.onFrame = null;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement || canvas);
    new IntersectionObserver((e) => (this.visible = e[0].isIntersecting)).observe(canvas);
    stages.add(this);
    if (!loopOn) {
      loopOn = true;
      requestAnimationFrame(loop);
    }
    this.resize();
  }
  resize() {
    const p = this.canvas.parentElement || this.canvas;
    const w = Math.max(1, p.clientWidth),
      h = Math.max(1, p.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.lastBox) this.fit(this.lastBox, 0);
  }
  frame(now) {
    if (!this.visible) return;
    for (const j of this.jobs.slice()) {
      const k = Math.min(1, (now - j.t0) / j.d);
      j.cb(j.ease(k));
      if (k >= 1) {
        this.jobs.splice(this.jobs.indexOf(j), 1);
        j.res();
      }
    }
    this.onFrame?.(now);
    this.camera.lookAt(this.target);
    this.renderer.render(this.scene, this.camera);
  }
  // Runs cb(0..1) over `ms`. Resolves at once when the stage is replaying (instant) or ms is 0.
  anim(ms, cb, e = easeInOut) {
    return new Promise((res) => {
      if (ms <= 0 || this.instant) {
        cb(1);
        res();
        return;
      }
      this.jobs.push({ t0: performance.now(), d: ms, cb, res, ease: e });
    });
  }
  cancel() {
    this.jobs.length = 0;
  }
  // Moves the camera so a box {cx, cy, w, h} (world units) fills the view.
  fit(box, ms = 700) {
    this.lastBox = box;
    const t = Math.tan((this.camera.fov * Math.PI) / 360);
    const dist = Math.max(box.h / 2 / t, box.w / 2 / (t * this.camera.aspect)) * 1.04 + 0.6;
    const to = { x: box.cx, y: box.cy + dist * 0.1, z: dist, ty: box.cy, tx: box.cx };
    const from = { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z, ty: this.target.y, tx: this.target.x };
    return this.anim(ms, (k) => {
      this.camera.position.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z + (to.z - from.z) * k);
      this.target.set(from.tx + (to.tx - from.tx) * k, from.ty + (to.ty - from.ty) * k, 0);
    });
  }
  clear() {
    this.cancel();
    for (const o of this.scene.children.filter((c) => c.userData.board)) {
      this.scene.remove(o);
    }
  }
}

// ---- board -----------------------------------------------------------------------------------
const ROWNAME = ["S1", "S2", "S3", "S4", "S5", "S6"];
export class Board {
  constructor(stage, rows, { x = 0, y = 0, scale = 1, rowLabels = null } = {}) {
    this.stage = stage;
    this.group = new THREE.Group();
    this.group.userData.board = true;
    this.group.position.set(x, y, 0);
    this.group.scale.setScalar(scale);
    this.tileGroup = new THREE.Group();
    this.group.add(this.tileGroup);
    this.extras = new THREE.Group();
    this.group.add(this.extras);
    this.rows = [];
    this.tints = [];
    this.meshes = [];
    this.label = null;
    this.rowLabels = rowLabels;
    this.setRows(rows);
    stage.scene.add(this.group);
  }
  get width() {
    return this.rows[0]?.length || 0;
  }
  get height() {
    return this.rows.length;
  }
  cellPos(r, c) {
    return new THREE.Vector3(c - (this.width - 1) / 2, (this.height - 1) / 2 - r, 0);
  }
  // Rebuilds only the tiles that changed, popping each one in.
  setRows(rows, tints = null) {
    const rebuild = rows.length !== this.rows.length || (rows[0] || "").length !== this.width;
    if (rebuild) {
      this.tileGroup.clear();
      this.meshes = [];
      this.tints = [];
      this.rows = rows.slice();
      rows.forEach((row, r) => row.split("").forEach((ch, c) => this.makeTile(r, c, ch, tints?.[r]?.[c] || "n", true)));
      this.buildRowLabels();
      return;
    }
    rows.forEach((row, r) =>
      row.split("").forEach((ch, c) => {
        const tint = tints?.[r]?.[c] || this.tints[r][c];
        if (this.rows[r][c] !== ch || this.tints[r][c] !== tint) this.makeTile(r, c, ch, tint, false);
      }),
    );
    this.rows = rows.slice();
  }
  makeTile(r, c, ch, tint, fresh) {
    const old = this.meshes[r]?.[c];
    if (old) this.tileGroup.remove(old);
    const m = new THREE.Mesh(ch === "-" ? thinGeo : boxGeo, tileMaterials(ch, tint));
    m.position.copy(this.cellPos(r, c));
    if (!fresh) {
      m.scale.setScalar(0.2);
      this.stage.anim(320, (k) => m.scale.setScalar(0.2 + 0.8 * k), ease.out);
    }
    this.tileGroup.add(m);
    (this.meshes[r] ||= [])[c] = m;
    (this.tints[r] ||= [])[c] = tint;
  }
  setTint(r, c, tint) {
    if (this.tints[r][c] === tint) return;
    const m = this.meshes[r][c];
    m.material = tileMaterials(this.rows[r][c], tint);
    this.tints[r][c] = tint;
  }
  tintAll(tint) {
    this.rows.forEach((row, r) => [...row].forEach((_, c) => this.setTint(r, c, tint)));
  }
  tintColumn(c, tint) {
    this.rows.forEach((_, r) => this.setTint(r, c, tint));
  }
  tintRange(c0, c1, tint) {
    for (let c = c0; c < c1; c++) this.tintColumn(c, tint);
  }
  buildRowLabels() {
    this.extras.children.filter((o) => o.userData.rowLabel).forEach((o) => this.extras.remove(o));
    if (!this.rowLabels) return;
    this.rows.forEach((_, r) => {
      const s = textSprite(this.rowLabels[r] || "", { size: 54, scale: 0.0095, mono: true });
      s.userData.rowLabel = true;
      s.position.set(-this.width / 2 - 0.85, (this.height - 1) / 2 - r, 0.2);
      this.extras.add(s);
    });
  }
  // Title above the board and an optional second line (for example the fitness).
  setLabel(lines, color = "#eef3ff") {
    if (this.label) {
      this.extras.remove(this.label);
      this.label.material.map.dispose();
    }
    if (!lines) return;
    this.label = textSprite(lines, { color, size: 58, scale: 0.0105 });
    this.label.position.set(0, this.height / 2 + 0.95, 0.4);
    this.extras.add(this.label);
  }
  // A translucent slab behind one column while it is being scored.
  highlightColumn(c, color = "#2dd4bf") {
    this.clearHighlights();
    const g = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, this.height + 0.3, 0.7),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    g.position.set(c - (this.width - 1) / 2, 0, 0);
    g.userData.hl = true;
    this.extras.add(g);
  }
  clearHighlights() {
    this.extras.children.filter((o) => o.userData.hl).forEach((o) => this.extras.remove(o));
  }
  // Tubes between the tiles of one column with a score on each, and the column total below.
  showPairs(c, pairs, total) {
    this.clearPairs();
    const group = new THREE.Group();
    group.userData.pairs = true;
    const x = c - (this.width - 1) / 2;
    pairs.forEach((p, k) => {
      const y1 = (this.height - 1) / 2 - p.i,
        y2 = (this.height - 1) / 2 - p.j;
      const off = 0.34;
      const col = scoreColor(p.s);
      const len = Math.abs(y1 - y2);
      const dx = pairs.length === 1 ? 0.38 : (k - (pairs.length - 1) / 2) * 0.38;
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 10), new THREE.MeshBasicMaterial({ color: col }));
      tube.position.set(x + dx, (y1 + y2) / 2, off + k * 0.03);
      group.add(tube);
      for (const y of [y1, y2]) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), new THREE.MeshBasicMaterial({ color: col }));
        dot.position.set(x + dx, y, off + k * 0.03);
        group.add(dot);
      }
      const names = `${ROWNAME[p.i]}\u2013${ROWNAME[p.j]}`;
      const s = textSprite(`${names}  ${signed(p.s)}`, { color: col, size: 54, bg: "#0b1020", scale: 0.0085, mono: true });
      s.userData.pairLabel = true;
      s.position.set(this.width / 2 + 2.3, ((pairs.length - 1) / 2 - k) * 0.95, 0.4);
      group.add(s);
    });
    this.pairsOn = pairs.length > 0;
    if (total !== undefined) {
      const s = textSprite(signed(total), { color: scoreColor(total), size: 62, bg: "#0b1020", scale: 0.0105, mono: true });
      s.position.set(x, -this.height / 2 - 0.7, 0.4);
      s.userData.total = true;
      group.add(s);
    }
    this.extras.add(group);
  }
  clearPairs() {
    this.pairsOn = false;
    this.extras.children.filter((o) => o.userData.pairs).forEach((o) => this.extras.remove(o));
  }
  // Column totals that stay visible once a column has been scored.
  setTotals(list) {
    this.extras.children.filter((o) => o.userData.tot).forEach((o) => this.extras.remove(o));
    list.forEach((v, c) => {
      if (v === null || v === undefined) return;
      const s = textSprite(signed(v), { color: scoreColor(v), size: 54, scale: 0.0095, mono: true });
      s.userData.tot = true;
      s.position.set(c - (this.width - 1) / 2, -this.height / 2 - 0.7, 0.4);
      this.extras.add(s);
    });
  }
  // A vertical cut between columns (at the left edge of column `c`), or a horizontal one before row `r`.
  showCut(kind, at, color = "#fbbf24") {
    this.clearCut();
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const bar =
      kind === "v"
        ? new THREE.Mesh(new THREE.BoxGeometry(0.07, this.height + 0.9, 0.16), mat)
        : new THREE.Mesh(new THREE.BoxGeometry(this.width + 0.9, 0.07, 0.16), mat);
    if (kind === "v") bar.position.set(at - this.width / 2, 0, 0.35);
    else bar.position.set(0, this.height / 2 - at, 0.35);
    bar.userData.cut = true;
    this.extras.add(bar);
    this.stage.anim(500, (k) => (kind === "v" ? (bar.scale.y = 0.2 + 0.8 * k) : (bar.scale.x = 0.2 + 0.8 * k)), ease.out);
  }
  clearCut() {
    this.extras.children.filter((o) => o.userData.cut).forEach((o) => this.extras.remove(o));
  }
  clearExtras() {
    this.clearHighlights();
    this.clearPairs();
    this.clearCut();
    this.setTotals([]);
  }
  moveTo({ x, y, scale }, ms = 700) {
    const p0 = this.group.position.clone(),
      s0 = this.group.scale.x;
    return this.stage.anim(ms, (k) => {
      this.group.position.set(p0.x + (x - p0.x) * k, p0.y + (y - p0.y) * k, 0);
      if (scale !== undefined) this.group.scale.setScalar(s0 + (scale - s0) * k);
    });
  }
  pop(ms = 450) {
    const s = this.group.scale.x;
    return this.stage.anim(ms, (k) => this.group.scale.setScalar(s * (1 + 0.12 * Math.sin(k * Math.PI))), ease.out);
  }
  remove() {
    this.stage.scene.remove(this.group);
  }
  // Half the size of the board in world units, including the label.
  get bounds() {
    const s = this.group.scale.x;
    return { x0: this.group.position.x - (this.width / 2 + 1.4) * s, x1: this.group.position.x + (this.width / 2 + (this.pairsOn ? 3.9 : 0.6)) * s, y0: this.group.position.y - (this.height / 2 + 1.1) * s, y1: this.group.position.y + (this.height / 2 + 1.7) * s };
  }
}
