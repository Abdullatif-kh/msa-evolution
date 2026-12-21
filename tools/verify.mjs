// Checks the algorithm against every number in the hand-worked example.  Run: node tools/verify.mjs
import * as ga from "../assets/js/ga.js";
let bad = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) bad++;
  console.log(ok ? "ok  " : "FAIL", name, ok ? "" : `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
// PAM250 is symmetric
let sym = true;
for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) if (ga.PAM250[i][j] !== ga.PAM250[j][i]) sym = false;
eq("PAM250 is symmetric", sym, true);
const ind1 = ["AGC-T", "AGR-T", "A-CRT"], ind2 = ["AG-CT", "AG-RT", "A-CRT"], ind3 = ["-AGCT", "-AGRT", "AC-RT"];
eq("fitness individual 1", ga.fitness(ind1), 13);
eq("fitness individual 2", ga.fitness(ind2), 7);
eq("fitness individual 3", ga.fitness(ind3), -1);
eq("column totals of individual 1", [0, 1, 2, 3, 4].map((c) => ga.columnScore(ind1, c).total), [6, 1, 4, -7, 9]);
const [c1, c2] = ga.crossoverI(ind1, ind2, 2);
eq("crossover I child 1 fitness", ga.fitness(c1), 7);
eq("crossover I child 2 fitness", ga.fitness(c2), 13);
const exch = ga.mutations.exchange("A-CRT", [1, 3]);
eq("exchange mutation row", exch, "AR C-T".replace(" ", ""));
eq("exchange fitness", ga.fitness(["AGC-T", "AGR-T", exch]), 15);
eq("reverse fitness", ga.fitness(["A-CGT", "AGR-T", "A-CRT"]), 5);
eq("position fitness", ga.fitness(["AGC-T", "TGA-R", "A-CRT"]), 7);
eq("inverse fitness", ga.fitness(["AGC-T", "AGR-T", "-ATRC"]), -10);
eq("alignment length", ga.alignmentLength(["AGCT", "AGRT", "ACRT"]), 5);
// the playground keeps every sequence intact
const seqs = ["AGCT", "AGRT", "ACRT"];
const rand = ga.rng(7);
let pop = ga.initialPopulation(seqs, 100, rand);
const start = ga.summary(pop).best;
for (let g = 0; g < 50; g++) pop = ga.nextGeneration(pop, seqs, rand).pop;
const intact = pop.every((p) => p.rows.every((r, i) => r.replaceAll("-", "") === seqs[i]));
eq("every sequence stays intact after 50 generations", intact, true);
eq("population size stays 100", pop.length, 100);
console.log("best fitness", start, "->", ga.summary(pop).best);
const longer = ["MKVLAAGIV", "MKVIAGIV", "MRVLAGLV", "KVLAAGIVL"];
let p2 = ga.initialPopulation(longer, 100, rand);
const s2 = ga.summary(p2).best;
for (let g = 0; g < 50; g++) p2 = ga.nextGeneration(p2, longer, rand).pop;
console.log("longer set best", s2, "->", ga.summary(p2).best);
const seed = ga.progressiveSeed(longer);
console.log("progressive seed", seed, ga.fitness(seed), seed.every((r, i) => r.replaceAll("-", "") === longer[i]));
process.exit(bad ? 1 : 0);
