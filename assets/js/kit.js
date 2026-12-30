// Small helpers shared by the levels: the worked example, framing, labels and drop zones.
import * as ga from "./ga.js";
import { THREE, signed, sign, themed } from "./board3d.js";
import { bi } from "./i18n.js";

// The worked example from the course report.
export const EX = ["AGCT", "AGRT", "ACRT"];
export const IND = [["AGC-T", "AGR-T", "A-CRT"], ["AG-CT", "AG-RT", "A-CRT"], ["-AGCT", "-AGRT", "AC-RT"]];

export const gl = (s) => (s === "-" ? "\u2013" : s);

// Fit a set of boards (or any rectangles) into the stage.
export function frameAll(g, items, pad = 0.4, o) {
  const r = items.map((x) => (x.rect ? x.rect() : x));
  g.stage.frame({ x0: Math.min(...r.map((a) => a.x0)) - pad, x1: Math.max(...r.map((a) => a.x1)) + pad, y0: Math.min(...r.map((a) => a.y0)) - pad, y1: Math.max(...r.map((a) => a.y1)) + pad }, o);
}

// A small pill pinned above a board: its fitness.
export function fitPill(g, board, f, o = {}) {
  const a = new THREE.Object3D();
  a.position.set(0, board.height / 2 + 0.14, 0);
  board.group.add(a);
  const html = (v) => (o.name ? `${bi(...o.name)}&nbsp; ` : "") + (v == null ? "?" : `<bdi>${signed(v)}</bdi>`);
  const l = g.stage.label(a, html(f), f == null ? "above pill" : `above pill ${sign(f)}`);
  l.show = (v) => { l.set(html(v)); l.style(`above pill ${sign(v)}`); };
  return l;
}
export function nameTag(g, board, name, dy = 0.14) {
  const a = new THREE.Object3D();
  a.position.set(0, board.height / 2 + dy, 0);
  board.group.add(a);
  return g.stage.label(a, bi(...name), "above zone");
}

// The breakdown of one column, shown in the HUD: every pair and what it scored.
export function inspectHtml(board, c) {
  const { pairs, total } = ga.columnScore(board.rows, c);
  const rows = pairs.map((p) => `<div class="row"><span>S${p.i + 1}, S${p.j + 1} <bdi>${gl(p.a)} ${gl(p.b)}</bdi></span><b class="${sign(p.s)}">${signed(p.s)}</b></div>`).join("");
  return `<h4>${bi("Column", "العمود")} <bdi>${c + 1}</bdi></h4>${rows}<div class="row sum"><span>${bi("Column total", "مجموع العمود")}</span><b class="${sign(total)}">${signed(total)}</b></div>`;
}

// A dashed frame on the stage that boards can be dropped into.
export function zone(g, cx, cy, w, h, label, below = false) {
  const hw = w / 2, hh = h / 2;
  const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-hw, -hh, -0.4), new THREE.Vector3(hw, -hh, -0.4), new THREE.Vector3(hw, hh, -0.4), new THREE.Vector3(-hw, hh, -0.4)]);
  const mat = themed(new THREE.LineDashedMaterial({ dashSize: 0.3, gapSize: 0.22 }), "zone");
  const line = new THREE.LineLoop(geo, mat);
  line.computeLineDistances();
  line.position.set(cx, cy, 0);
  g.stage.add(line);
  const a = new THREE.Object3D();
  a.position.set(cx, below ? cy - hh - 0.55 : cy + hh + 0.5, 0);
  g.stage.add(a);
  const l = g.stage.label(a, bi(...label), "zone");
  const z = {
    cx, cy, w, h, label: l, items: [],
    has: (p) => Math.abs(p.x - cx) < hw + 0.4 && Math.abs(p.y - cy) < hh + 0.4,
    hot: (on) => { themed(mat, on ? "blue" : "zone"); l.el.classList.toggle("hot", on); },
    rect: () => ({ x0: cx - hw, x1: cx + hw, y0: cy - hh - (below ? 0.9 : 0), y1: cy + hh + (below ? 0 : 0.8) }),
  };
  return z;
}

// A row of grid positions, centred on (cx, cy).
export function grid(n, cols, px, py, cx = 0, cy = 0) {
  const rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => ({ x: cx + ((i % cols) - (Math.min(cols, n) - 1) / 2) * px, y: cy - (Math.floor(i / cols) - (rows - 1) / 2) * py }));
}

// n random individuals of the example, all with different fitness, so "the best" is never a tie.
export function distinctIndividuals(n, seed, seqs = EX, width = 5, lo = -30) {
  const rand = ga.rng(seed);
  const out = [], seen = new Set();
  while (out.length < n) {
    const rows = ga.randomIndividual(seqs, width, rand);
    const f = ga.fitness(rows);
    if (f < lo || seen.has(f)) continue;
    seen.add(f);
    out.push({ rows, f });
  }
  return out;
}
export const shuffle = (a, seed) => { const r = ga.rng(seed), x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = r.int(i + 1); [x[i], x[j]] = [x[j], x[i]]; } return x; };

// ---- hints for sliding boards ----
// Every legal move: a letter slides to any column reachable through gaps only.
export function slideMoves(rows) {
  const out = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === "-") continue;
      for (const d of [-1, 1]) for (let to = c + d; to >= 0 && to < row.length && row[to] === "-"; to += d) out.push({ r, c, to });
    }
  });
  return out;
}
const applyMove = (rows, { r, c, to }) => rows.map((row, i) => { if (i !== r) return row; const a = row.split(""); [a[c], a[to]] = [a[to], a[c]]; return a.join(""); });
// Beam search for the first move of a short path that raises score(rows). Returns null if nothing improves it.
export function suggestMove(rows, score, depth = 6, width = 80) {
  const base = score(rows);
  let beam = [{ rows, first: null, s: base }], best = { s: base, first: null, len: 0 };
  const seen = new Set([rows.join("|")]);
  for (let d = 1; d <= depth; d++) {
    const next = [];
    for (const st of beam) for (const m of slideMoves(st.rows)) {
      const nr = applyMove(st.rows, m), key = nr.join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      const e = { rows: nr, first: st.first || m, s: score(nr) };
      next.push(e);
      if (e.s > best.s) best = { s: e.s, first: e.first, len: d };
    }
    next.sort((a, b) => b.s - a.s);
    beam = next.slice(0, width);
  }
  return best.first;
}
