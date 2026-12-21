// The genetic algorithm for multiple sequence alignment, as described by Kumar (2015).
// Pure functions only, no DOM: the lesson and the playground both import this file, and
// tools/verify.mjs checks it against the hand-worked example.

export const AMINO = "ARNDCQEGHILKMFPSTWYV";

// PAM250 (Dayhoff). Rows and columns follow AMINO.
const PAM_ROWS = `
 2 -2  0  0 -2  0  0  1 -1 -1 -2 -1 -1 -3  1  1  1 -6 -3  0
-2  6  0 -1 -4  1 -1 -3  2 -2 -3  3  0 -4  0  0 -1  2 -4 -2
 0  0  2  2 -4  1  1  0  2 -2 -3  1 -2 -3  0  1  0 -4 -2 -2
 0 -1  2  4 -5  2  3  1  1 -2 -4  0 -3 -6 -1  0  0 -7 -4 -2
-2 -4 -4 -5 12 -5 -5 -3 -3 -2 -6 -5 -5 -4 -3  0 -2 -8  0 -2
 0  1  1  2 -5  4  2 -1  3 -2 -2  1 -1 -5  0 -1 -1 -5 -4 -2
 0 -1  1  3 -5  2  4  0  1 -2 -3  0 -2 -5 -1  0  0 -7 -4 -2
 1 -3  0  1 -3 -1  0  5 -2 -3 -4 -2 -3 -5  0  1  0 -7 -5 -1
-1  2  2  1 -3  3  1 -2  6 -2 -2  0 -2 -2  0 -1 -1 -3  0 -2
-1 -2 -2 -2 -2 -2 -2 -3 -2  5  2 -2  2  1 -2 -1  0 -5 -1  4
-2 -3 -3 -4 -6 -2 -3 -4 -2  2  6 -3  4  2 -3 -3 -2 -2 -1  2
-1  3  1  0 -5  1  0 -2  0 -2 -3  5  0 -5 -1  0  0 -3 -4 -2
-1  0 -2 -3 -5 -1 -2 -3 -2  2  4  0  6  0 -2 -2 -1 -4 -2  2
-3 -4 -3 -6 -4 -5 -5 -5 -2  1  2 -5  0  9 -5 -3 -3  0  7 -1
 1  0  0 -1 -3  0 -1  0  0 -2 -3 -1 -2 -5  6  1  0 -6 -5 -1
 1  0  1  0  0 -1  0  1 -1 -1 -3  0 -2 -3  1  2  1 -2 -3 -1
 1 -1  0  0 -2 -1  0  0 -1  0 -2  0 -1 -3  0  1  3 -5 -3  0
-6  2 -4 -7 -8 -5 -7 -7 -3 -5 -2 -3 -4  0 -6 -2 -5 17  0 -6
-3 -4 -2 -4  0 -4 -4 -5  0 -1 -1 -4 -2  7 -5 -3 -3  0 10 -2
 0 -2 -2 -2 -2 -2 -2 -1 -2  4  2 -2  2 -1 -1 -1  0 -6 -2  4`;
export const PAM250 = PAM_ROWS.trim().split("\n").map((r) => r.trim().split(/\s+/).map(Number));

export const GAP = "-";
export const GAP_GAP = -1; // both positions are gaps
export const RES_GAP = -2; // first position is a residue, second is a gap
export const GAP_RES = -3; // first position is a gap, second is a residue

export const pam = (a, b) => PAM250[AMINO.indexOf(a)][AMINO.indexOf(b)];

// Score of one pair of characters, in the order the rows appear in the alignment.
export function pairScore(a, b) {
  if (a !== GAP && b !== GAP) return pam(a, b);
  if (a === GAP && b === GAP) return GAP_GAP;
  return a !== GAP ? RES_GAP : GAP_RES;
}

// Sum-of-pairs score of one column, with the individual pair scores for display.
export function columnScore(rows, c) {
  const pairs = [];
  let total = 0;
  for (let i = 0; i < rows.length; i++)
    for (let j = i + 1; j < rows.length; j++) {
      const s = pairScore(rows[i][c], rows[j][c]);
      pairs.push({ i, j, a: rows[i][c], b: rows[j][c], s });
      total += s;
    }
  return { pairs, total };
}

// Fitness: the sum of every column's pair scores. O(N^2 * L).
export function fitness(rows) {
  let total = 0;
  const w = rows[0].length;
  for (let c = 0; c < w; c++)
    for (let i = 0; i < rows.length; i++)
      for (let j = i + 1; j < rows.length; j++) total += pairScore(rows[i][c], rows[j][c]);
  return total;
}

// ---- Random numbers (seedable, so a run can be replayed) --------------------------------
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (n) => Math.floor(next() * n);
  return next;
}

const residues = (row) => row.replaceAll(GAP, "");
const pad = (rows) => {
  const w = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => r + GAP.repeat(w - r.length));
};
// Columns that hold only gaps carry no information, so they are dropped.
const trim = (rows) => {
  const keep = [];
  for (let c = 0; c < rows[0].length; c++) if (rows.some((r) => r[c] !== GAP)) keep.push(c);
  return rows.map((r) => keep.map((c) => r[c]).join(""));
};

// ---- Step 1: population ------------------------------------------------------------------
export const alignmentLength = (seqs) => Math.round(1.2 * Math.max(...seqs.map((s) => s.length)));

export function randomIndividual(seqs, width, rand) {
  return seqs.map((s) => {
    const row = s.split("");
    for (let k = s.length; k < width; k++) row.splice(rand.int(row.length + 1), 0, GAP);
    return row.join("");
  });
}

// ---- Step 4: crossover -------------------------------------------------------------------
// Operator I: cut both parents at one column and swap the right-hand parts (a block paste). If a row
// would then lose or repeat a residue, its seam is moved; short rows are padded with gaps.
export function crossoverI(p1, p2, cut) {
  const make = (a, b) =>
    pad(
      a.map((row, i) => {
        const left = row.slice(0, cut);
        // Plain block paste whenever both parents hold the same residues left of the cut ...
        if (residues(left).length === residues(b[i].slice(0, cut)).length) return left + b[i].slice(cut);
        // ... otherwise move the seam in the second parent so that no residue is lost or repeated.
        const used = residues(left).length;
        let seen = 0,
          at = 0;
        while (at < b[i].length && seen < used) if (b[i][at++] !== GAP) seen++;
        return left + b[i].slice(at);
      }),
    );
  return [make(p1, p2), make(p2, p1)];
}
// Operator II: cut between two rows and swap the lower groups of sequences.
export function crossoverII(p1, p2, cut) {
  return [pad([...p1.slice(0, cut), ...p2.slice(cut)]), pad([...p2.slice(0, cut), ...p1.slice(cut)])];
}

// ---- Step 5: the four mutation operators ------------------------------------------------
// Each takes the row to change and positions (or a split point) and returns the new row.
export const mutations = {
  exchange: (row, [p, q]) => {
    const r = row.split("");
    [r[p], r[q]] = [r[q], r[p]];
    return r.join("");
  },
  reverse: (row, [p, q]) => {
    const [lo, hi] = p < q ? [p, q] : [q, p];
    return row.slice(0, lo) + row.slice(lo, hi + 1).split("").reverse().join("") + row.slice(hi + 1);
  },
  position: (row, [p1, p2, p3]) => {
    const r = row.split("");
    const [a, b, c] = [r[p1], r[p2], r[p3]];
    r[p2] = a;
    r[p3] = b;
    r[p1] = c;
    return r.join("");
  },
  inverse: (row, [cut]) =>
    row.slice(0, cut).split("").reverse().join("") + row.slice(cut).split("").reverse().join(""),
};
export const MUTATION_NAMES = ["exchange", "reverse", "position", "inverse"];

function pickPositions(kind, width, rand) {
  if (kind === "position") {
    const s = new Set();
    while (s.size < Math.min(3, width)) s.add(rand.int(width));
    return [...s];
  }
  if (kind === "inverse") return [1 + rand.int(Math.max(1, width - 1))];
  return [rand.int(width), rand.int(width)];
}

// Tries all four operators on one randomly chosen row and keeps the best result. The paper's
// operators can reorder residues inside a row; the playground rejects those results so every
// sequence stays a faithful copy of its input.
export function mutate(rows, seqs, rand) {
  const width = rows[0].length;
  const r = rand.int(rows.length);
  let best = null;
  for (const kind of MUTATION_NAMES) {
    const row = mutations[kind](rows[r], pickPositions(kind, width, rand));
    if (residues(row) !== seqs[r]) continue;
    const child = rows.map((x, i) => (i === r ? row : x));
    const f = fitness(child);
    if (!best || f > best.f) best = { rows: child, f, kind, row: r };
  }
  return best;
}

// ---- The loop ---------------------------------------------------------------------------
export const DEFAULTS = { population: 100, generations: 50, crossover: 0.8, mutation: 0.01, parents: 0.6 };

export function initialPopulation(seqs, size, rand, seeds = []) {
  const width = alignmentLength(seqs);
  const pop = seeds.slice(0, size).map((rows) => ({ rows, f: fitness(rows) }));
  while (pop.length < size) {
    const rows = randomIndividual(seqs, width, rand);
    pop.push({ rows, f: fitness(rows) });
  }
  return pop;
}

// One generation: sort, pair up parents, cross over, mutate, then keep the best 60% of the
// parents and the best 40% of the children.
export function nextGeneration(pop, seqs, rand, opt = DEFAULTS) {
  const size = pop.length;
  const parents = pop.slice().sort((a, b) => b.f - a.f);
  const children = [];
  const stats = { crossovers: 0, op1: 0, op2: 0, mutations: [] };
  for (let k = 0; k + 1 < size; k += 2) {
    let [c1, c2] = [parents[k].rows, parents[k + 1].rows];
    if (rand() <= opt.crossover) {
      stats.crossovers++;
      if (rand() < 0.5) {
        stats.op1++;
        [c1, c2] = crossoverI(parents[k].rows, parents[k + 1].rows, 1 + rand.int(parents[k].rows[0].length - 1));
      } else {
        stats.op2++;
        [c1, c2] = crossoverII(parents[k].rows, parents[k + 1].rows, 1 + rand.int(Math.max(1, seqs.length - 1)));
      }
      c1 = trim(c1);
      c2 = trim(c2);
    }
    for (const rows of [c1, c2]) {
      let child = { rows, f: fitness(rows) };
      if (rand() <= opt.mutation) {
        const m = mutate(rows, seqs, rand);
        if (m && m.f >= child.f) {
          child = { rows: m.rows, f: m.f };
          stats.mutations.push({ kind: m.kind, gain: m.f - fitness(rows) });
        }
      }
      children.push(child);
    }
  }
  children.sort((a, b) => b.f - a.f);
  const fromParents = Math.round(size * opt.parents);
  const next = [...parents.slice(0, fromParents), ...children.slice(0, size - fromParents)];
  return { pop: next, stats };
}

export const summary = (pop) => {
  const fs = pop.map((p) => p.f);
  return { best: Math.max(...fs), worst: Math.min(...fs), mean: fs.reduce((a, b) => a + b, 0) / fs.length };
};

// ---- Optional: a progressive seed (the "hybrid" idea) ------------------------------------
// A fast, simple stand-in for a guide-tree alignment: align every sequence to the first one with
// Needleman-Wunsch using the same scores, then merge the pairwise results.
function needleman(a, b) {
  const n = a.length,
    m = b.length;
  const H = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) H[i][0] = H[i - 1][0] + RES_GAP;
  for (let j = 1; j <= m; j++) H[0][j] = H[0][j - 1] + GAP_RES;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      H[i][j] = Math.max(H[i - 1][j - 1] + pam(a[i - 1], b[j - 1]), H[i - 1][j] + RES_GAP, H[i][j - 1] + GAP_RES);
  let i = n,
    j = m,
    x = "",
    y = "";
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && H[i][j] === H[i - 1][j - 1] + pam(a[i - 1], b[j - 1])) {
      x = a[--i] + x;
      y = b[--j] + y;
    } else if (i > 0 && H[i][j] === H[i - 1][j] + RES_GAP) {
      x = a[--i] + x;
      y = GAP + y;
    } else {
      x = GAP + x;
      y = b[--j] + y;
    }
  }
  return [x, y];
}
export function progressiveSeed(seqs) {
  let rows = [seqs[0]];
  for (let k = 1; k < seqs.length; k++) {
    const [ref, add] = needleman(rows[0].replaceAll(GAP, ""), seqs[k]);
    // Re-insert the gaps that the first row already had, then place the new row beneath it.
    const merged = rows.map(() => "");
    let p = 0,
      q = 0,
      newRow = "";
    const base = rows[0];
    while (p < base.length || q < ref.length) {
      if (p < base.length && base[p] === GAP) {
        rows.forEach((r, i) => (merged[i] += r[p]));
        newRow += GAP;
        p++;
      } else if (q < ref.length && ref[q] === GAP) {
        rows.forEach((_, i) => (merged[i] += GAP));
        newRow += add[q];
        q++;
      } else {
        rows.forEach((r, i) => (merged[i] += r[p]));
        newRow += add[q];
        p++;
        q++;
      }
    }
    rows = [...merged, newRow];
  }
  return rows;
}
