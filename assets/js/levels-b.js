// Levels 5-9: mutation, the next generation (stacks), the whole loop, what it costs, and the lab.
import * as ga from "./ga.js";
import { Board, THREE, signed, sign, ease, themed } from "./board3d.js";
import { bi, t } from "./i18n.js";
import { RunView } from "./run.js";
import { IND, frameAll, fitPill, zone, distinctIndividuals, shuffle, EX } from "./kit.js";

const portrait = (g) => g.stage.camera.aspect < 1.15;
const CHILD = ["AGC-T", "AGR-T", "A-CRT"];
const OPS = [
  { k: "exchange", rows: ["AGC-T", "AGR-T", "ARC-T"], cells: [[2, 1], [2, 3]], name: ["Exchange", "التبادل"], how: ["swaps two places", "يبدّل موضعين"] },
  { k: "reverse", rows: ["A-CGT", "AGR-T", "A-CRT"], cells: [[0, 1], [0, 2], [0, 3]], name: ["Reverse", "العكس"], how: ["flips the letters between two places", "يعكس الحروف بين موضعين"] },
  { k: "position", rows: ["AGC-T", "TGA-R", "A-CRT"], cells: [[1, 0], [1, 2], [1, 4]], name: ["Position", "الدوران"], how: ["rotates three places", "يدوّر ثلاثة مواضع"] },
  { k: "inverse", rows: ["AGC-T", "AGR-T", "-ATRC"], cells: [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]], name: ["Inverse", "المقلوب"], how: ["cuts the row in two and flips each half", "يقسم الصف نصفين ويعكس كل نصف"] },
];
OPS.forEach((o) => (o.f = ga.fitness(o.rows)));
const changed = (o) => (r, c) => (o.cells.some(([rr, cc]) => rr === r && cc === c) ? "pick" : null);

// ======================================================================================
// 5. Mutation
// ======================================================================================
export const L5 = {
  id: "mutate",
  name: ["Mutation", "الطفرة"],
  async run(g) {
    const S = g.stage;
    await g.watch(async () => {
      const b = new Board(S, CHILD, { names: false });
      b.fp = fitPill(g, b, 13);
      frameAll(g, [b]);
      g.hudSet([{ label: ["Random number", "الرقم العشوائي"], value: "\u2013" }, { label: ["Mutation rate", "نسبة الطفرة"], value: "0.01", sm: true }]);
      await g.say(["A rare random change", "تغيير عشوائي نادر"], ["Crossover only mixes what is already there. A <b>mutation</b> adds something new, with a chance of <b>1%</b>.", "التزاوج يخلط الموجود فقط. <b>الطفرة</b> تضيف شيئاً جديداً، واحتمالها <b>1%</b>."], { next: true });
      g.hudValue(0, "0.05");
      await g.say(["The first child gets 0.05", "الابن الأول رقمه 0.05"], ["That is above 0.01, so nothing changes.", "أكبر من 0.01، فلا يتغيّر شيء."], { next: true });
      g.hudValue(0, "0.005", "pos");
      await g.say(["The second child gets 0.005", "الابن الثاني رقمه 0.005"], ["That is below 0.01, so it mutates.", "أقل من 0.01، فتحدث الطفرة."], { next: true });
      const o = OPS[1];
      b.setStateRule(changed(o));
      b.setRows(o.rows);
      b.fp.show(o.f);
      await g.say(["One kind: Reverse", "نوع واحد: العكس"], ["It flipped the blue letters. The fitness fell from 13 to <b class=\"pos\">5</b>.", "قلب الحروف الزرقاء، فنزلت اللياقة من 13 إلى <b class=\"pos\">5</b>."], { next: true });
      b.setStateRule(null);
      b.setRows(CHILD);
      b.fp.show(13);
      await g.say(["Try all four, keep the best", "جرّب الأربعة وأبقِ الأفضل"], ["The change stays only if the child is not worse.", "لا يبقى التغيير إلا إذا لم يصبح الابن أسوأ."], { next: true, last: true });
    });

    // ----- your turn -----
    const port = portrait(g);
    const mainPos = port ? { x: 0, y: 7.4 } : { x: -7.4, y: 0 };
    const cand = port ? [[-3.7, 2.6], [3.7, 2.6], [-3.7, -2], [3.7, -2]] : [[2.4, 2.4], [9.2, 2.4], [2.4, -2.2], [9.2, -2.2]];
    const main = new Board(S, CHILD, { names: false });
    main.group.position.set(mainPos.x, mainPos.y, 0);
    main.fp = fitPill(g, main, 13);
    const dropZone = zone(g, mainPos.x, mainPos.y, main.width + 1.4, main.height + 0.8, ["Drop the best here", "اترك الأفضل هنا"], true);
    frameAll(g, [main, { x0: cand[0][0] - 3, x1: cand[3][0] + 3, y0: cand[3][1] - 2.4, y1: cand[0][1] + 2.4 }, dropZone.rect()]);
    const shown = [];
    let wrong = 0, over = false;
    const bestF = Math.max(...OPS.map((o) => o.f));
    const tryOp = (i) => {
      if (shown[i]) return;
      const o = OPS[i];
      const b = new Board(S, o.rows, {
        names: false,
        drag: {
          move: (bd) => dropZone.hot(dropZone.has(bd.group.position)),
          drop: (bd) => { dropZone.hot(false); drop(bd); },
        },
      });
      b.group.scale.setScalar(0.82);
      b.group.position.set(mainPos.x, mainPos.y, 0);
      b.home.set(cand[i][0], cand[i][1], 0);
      b.setStateRule(changed(o));
      b.op = o;
      b.fp = fitPill(g, b, o.f, { name: o.name });
      b.fp.el.style.opacity = "0";
      S.tween(b.group, { x: cand[i][0], y: cand[i][1] }, 600, ease.inout).then(() => (b.fp.el.style.opacity = ""));
      shown[i] = b;
      g.el.ctl.querySelectorAll("[data-op]")[i].classList.add("done");
      g.setText([`<b>${o.name[0]}</b> ${o.how[0]}. Fitness: <b class="${sign(o.f - 13)}">${signed(o.f)}</b>.`, `<b>${o.name[1]}</b> ${o.how[1]}. اللياقة: <b class="${sign(o.f - 13)}">${signed(o.f)}</b>.`]);
    };
    const home = (b) => S.tween(b.group, { x: b.home.x, y: b.home.y }, 350, ease.out);
    const drop = (b) => {
      if (over) return;
      if (!dropZone.has(b.group.position)) return home(b);
      if (shown.filter(Boolean).length < 4) { g.bad(["Try all four first.", "جرّب الأربعة أولاً."]); return home(b); }
      if (b.op.f < bestF) {
        wrong++;
        g.bad([`That one scores ${signed(b.op.f)}; another scores ${signed(bestF)}. Keep the highest.`, `هذه تحصل على ${signed(b.op.f)} وأخرى تحصل على ${signed(bestF)}. أبقِ الأعلى.`]);
        return home(b);
      }
      over = true;
      main.setStateRule(changed(b.op));
      main.setRows(b.op.rows);
      main.fp.show(b.op.f);
      shown.forEach((x) => { x.fp.remove(); if (x === b) S.remove(x.group); else S.tween(x.group, { s: 0.01 }, 350).then(() => S.remove(x.group)); });
      g.win(g.rate(wrong, [0, 1], ["mistakes", "أخطاء"]), [`<b>${b.op.name[0]}</b> wins: the child goes from 13 to <b class="pos">${signed(b.op.f)}</b>.`, `فازت <b>${b.op.name[1]}</b>: ارتفع الابن من 13 إلى <b class="pos">${signed(b.op.f)}</b>.`]);
    };
    g.you(["Keep the best mutation", "أبقِ أفضل طفرة"], ["Press all four, then drag the best result into the box.", "اضغط الأربعة، ثم اسحب أفضل نتيجة إلى الصندوق."]);
    g.starRule([0, 1], ["mistakes", "أخطاء"]);
    g.controls(OPS.map((o, i) => `<button class="chip" data-op="${i}">${bi(...o.name)}</button>`).join(""));
    g.el.ctl.onclick = (e) => { const c = e.target.closest("[data-op]"); if (c) tryOp(+c.dataset.op); };
    g.hint(() => g.setText(["Press all four. The one with the highest number is the best.", "اضغط الأربعة. صاحب أعلى رقم هو الأفضل."]));
  },
};

// ======================================================================================
// 6. Next generation: the stacks
// ======================================================================================
export const L6 = {
  id: "stacks",
  name: ["Next generation", "الجيل التالي"],
  async run(g) {
    const S = g.stage;
    const port = portrait(g);
    const sc = port ? 0.55 : 0.8;
    const bw = 5 * 1.08 * sc, bh = 3 * 1.08 * sc;
    // on phones the score sits above its board, and the columns move closer
    const side = !port && S.w < 760 ? 1.55 : 0.95; // room for the score beside a small board
    const gapX = port ? 0.75 : side + 1.35, colX = [-(bw + gapX), 0, bw + gapX];
    const pitch = bh + (port ? 1.2 : 0.55), drop = port ? 0.28 : 0;
    const slotY = (n, i) => ((n - 1) / 2 - i) * pitch - drop;
    const sidePill = (b, f) => {
      const a = new THREE.Object3D();
      if (port) a.position.set(0, b.height / 2 + 0.16, 0); else a.position.set(-b.width / 2 - side, 0, 0);
      b.group.add(a);
      const l = S.label(a, `<bdi>${signed(f)}</bdi>`, `${port ? "above " : ""}pill ${sign(f)}`);
      return l;
    };
    const mkBoard = (rows, x, y, f, kind) => {
      const b = new Board(S, rows, { names: false, drag: false });
      b.group.scale.setScalar(sc);
      b.group.position.set(x, y, 0);
      b.fit = f; b.kind = kind;
      b.pillL = sidePill(b, f);
      return b;
    };
    const heads = (n) => {
      const top = ((n - 1) / 2 + 0.5) * pitch + 0.6;
      const mk = (x, label) => { const a = new THREE.Object3D(); a.position.set(x, top, 0); S.add(a); return S.label(a, bi(...label), "zone"); };
      mk(colX[0], ["Parents", "الآباء"]); mk(colX[1], ["Children", "الأبناء"]); mk(colX[2], port ? ["Next", "التالي"] : ["Next generation", "الجيل التالي"]);
      return top;
    };
    await g.watch(async () => {
      const par = [IND[2], IND[0], IND[1]].map((r) => ({ rows: r, f: ga.fitness(r) }));
      const kids = [{ rows: ["AG-CT", "AG-RT", "A-CRT"], f: 7 }, { rows: ["AGC-T", "AGR-T", "ARC-T"], f: 15 }];
      heads(3);
      const pb = par.map((p, i) => mkBoard(p.rows, colX[0], slotY(3, i), p.f, "p"));
      const cb = kids.map((p, i) => mkBoard(p.rows, colX[1], slotY(3, i), p.f, "c"));
      const z = zone(g, colX[2], 0, bw + (port ? 0.4 : 1.2), 3 * pitch + 0.2, ["", ""]);
      z.label.remove();
      frameAll(g, [{ x0: colX[0] - bw / 2 - (port ? 0.1 : side + 0.75), x1: colX[2] + bw / 2 + 0.4, y0: -1.5 * pitch, y1: 1.5 * pitch + 1.1 }], 0.1, { padTop: 0.05, padBottom: 0.03 });
      await g.say(["Parents and children", "الآباء والأبناء"], ["Now there are two groups. Both want a place in the next generation.", "عندنا الآن مجموعتان، وكلتاهما تريد مكاناً في الجيل التالي."], { next: true });
      const order = [1, 2, 0];
      await Promise.all([...pb.map((b, i) => S.tween(b.group, { y: slotY(3, order.indexOf(i)) }, 700, ease.inout)), S.tween(cb[1].group, { y: slotY(3, 0) }, 700, ease.inout), S.tween(cb[0].group, { y: slotY(3, 1) }, 700, ease.inout)]);
      await g.say(["Sort them, best on top", "رتّبهم والأفضل في الأعلى"], ["Parents: 13, 7, \u22121. Children: 15, 7.", "الآباء: 13 ثم 7 ثم \u22121. الأبناء: 15 ثم 7."], { next: true });
      const ny = [slotY(3, 0), slotY(3, 1), slotY(3, 2)];
      await Promise.all([
        S.tween(pb[1].group, { x: colX[2], y: ny[0] }, 800, ease.inout),
        S.tween(pb[2].group, { x: colX[2], y: ny[1] }, 800, ease.inout),
        S.tween(cb[1].group, { x: colX[2], y: ny[2] }, 800, ease.inout),
      ]);
      pb[0].setStateRule(() => "dim"); cb[0].setStateRule(() => "dim");
      await g.say(["60% parents, 40% children", "60% آباء و40% أبناء"], ["Here that is 2 parents and 1 child. The others leave.", "أي أبوان وابن واحد هنا. والباقي يخرج."], { next: true, last: true });
    });

    // ----- your turn -----
    const N = 4;
    const pool = distinctIndividuals(8, 33, EX, 5, -40);
    const par = pool.slice(0, N), kid = pool.slice(N);
    const bestP = par.slice().sort((a, b) => b.f - a.f).slice(0, 2).map((x) => x.f);
    const bestK = kid.slice().sort((a, b) => b.f - a.f).slice(0, 2).map((x) => x.f);
    heads(N);
    const zn = zone(g, colX[2], 0, bw + (port ? 0.4 : 1.2), N * pitch + 0.2, ["", ""]);
    zn.label.remove();
    const shP = shuffle(par, 4), shK = shuffle(kid, 9);
    const inZ = [];
    const boards = [];
    let wrong = 0, over = false, sorted = false;
    const mk = (p, col, i, kind) => {
      const b = new Board(S, p.rows, {
        names: false,
        drag: {
          start: (bd) => { const k = inZ.indexOf(bd); if (k >= 0) inZ.splice(k, 1); },
          move: (bd) => zn.hot(zn.has(bd.group.position) && bd.col !== 2),
          drop: (bd) => { zn.hot(false); put(bd); },
        },
      });
      b.group.scale.setScalar(sc);
      b.group.position.set(colX[col], slotY(N, i), 0);
      b.home.copy(b.group.position);
      b.fit = p.f; b.kind = kind; b.col = col;
      b.pillL = sidePill(b, p.f);
      boards.push(b);
      return b;
    };
    shP.forEach((p, i) => mk(p, 0, i, "p"));
    shK.forEach((p, i) => mk(p, 1, i, "c"));
    frameAll(g, [{ x0: colX[0] - bw / 2 - (port ? 0.1 : side + 0.75), x1: colX[2] + bw / 2 + 0.4, y0: -(N / 2) * pitch, y1: (N / 2) * pitch + 1.1 }], 0.1, { padTop: 0.05, padBottom: 0.03 });
    const slotOf = (k) => ({ x: colX[2], y: slotY(N, k) });
    const home = (b) => S.tween(b.group, { x: b.home.x, y: b.home.y }, 350, ease.out);
    const put = (b) => {
      if (over) return home(b);
      if (!zn.has(b.group.position)) return home(b);
      if (inZ.length >= N) { g.bad(["The next generation is full (4 places).", "الجيل التالي ممتلئ (4 أماكن)."]); return home(b); }
      inZ.push(b);
      const s = slotOf(inZ.length - 1);
      S.tween(b.group, { x: s.x, y: s.y }, 300, ease.out);
      if (inZ.length === N) check();
    };
    const check = () => {
      const p = inZ.filter((b) => b.kind === "p").map((b) => b.fit).sort((a, b) => b - a);
      const k = inZ.filter((b) => b.kind === "c").map((b) => b.fit).sort((a, b) => b - a);
      const ok = JSON.stringify(p) === JSON.stringify(bestP) && JSON.stringify(k) === JSON.stringify(bestK);
      if (ok) {
        over = true;
        g.win(g.rate(wrong, [0, 1], ["mistakes", "أخطاء"]), ["The best parent always stays, so the best score never drops.", "أفضل أب يبقى دائماً، لذلك لا تنزل أفضل درجة أبداً."]);
      } else {
        wrong++;
        const rule = (p.length !== 2 || k.length !== 2) ? ["You need <b>2 parents and 2 children</b>.", "تحتاج <b>أبوين وابنين</b>."] : ["A better one was left out. Compare the scores.", "بقي من هو أفضل. قارن الدرجات."];
        g.bad(rule);
        const gone = inZ.splice(0, inZ.length);
        gone.forEach(home);
      }
    };
    const sortStacks = async () => {
      if (sorted) return;
      sorted = true;
      for (const col of [0, 1]) {
        const col_b = boards.filter((b) => b.col === col && !inZ.includes(b)).sort((a, b) => b.fit - a.fit);
        col_b.forEach((b, i) => { b.home.set(colX[col], slotY(N, i), 0); home(b); });
      }
    };
    g.you(["Build the next generation", "ابنِ الجيل التالي"], ["Drag in the best <b>2 parents</b> and the best <b>2 children</b>.", "اسحب أفضل <b>أبوين</b> وأفضل <b>ابنين</b>."]);
    g.starRule([0, 1], ["mistakes", "أخطاء"]);
    g.controls(`<button class="chip" data-sort>${bi("Sort", "رتّب")}</button>`);
    g.el.ctl.onclick = (e) => { if (e.target.closest("[data-sort]")) sortStacks(); };
    g.hint(() => { g.setText(["Take the top 2 from each group.", "خذ أعلى اثنين من كل مجموعة."]); sortStacks(); });
  },
};

// ======================================================================================
// 7. The whole loop, and when to stop
// ======================================================================================
const SEQ7 = ["MKVLAGITSE", "MKVLGITSDE", "MRVLAGTSE", "MKILAGITSE"];
export const L7 = {
  id: "run",
  name: ["Evolve it", "دعها تتطور"],
  async run(g) {
    const S = g.stage;
    await g.watch(async () => {
      const rv = new RunView(g, { seqs: SEQ7, seed: 5 });
      await g.say(["All of that is one generation", "كل ما سبق جيل واحد"], ["This is a real run on four proteins. Each row is a generation. Bars further right have a higher fitness.", "هذا تشغيل حقيقي على أربعة بروتينات. كل صف جيل، والأعمدة الأبعد يميناً لياقتها أعلى."], { next: true });
      for (let i = 0; i < 6; i++) { rv.step(); await g.sleep(550); }
      await g.say(["The scores climb", "الدرجات ترتفع"], ["Green is the best of each generation. The best fitness is now <b class=\"pos\">" + signed(rv.best) + "</b>.", "الأخضر أفضل ترتيب في كل جيل. أفضل لياقة الآن <b class=\"pos\">" + signed(rv.best) + "</b>."], { next: true });
      for (let i = 0; i < 8; i++) { rv.step(); await g.sleep(350); }
      await g.say(["Then it slows down", "ثم يبطؤ التحسّن"], ["A common rule: stop after <b>5 generations</b> without a better score.", "قاعدة شائعة: توقف بعد <b>5 أجيال</b> بلا تحسّن."], { next: true, last: true });
      rv.destroy();
    });

    // ----- your turn -----
    const rv = new RunView(g, { seqs: SEQ7, seed: 6, extra: [{ label: ["No gain for", "بلا تحسّن"], value: "0", sm: true }] });
    let wrong = 0, over = false;
    g.you(["Stop at the right time", "أوقفها في الوقت المناسب"], ["Press <b>Stop</b> after 5 generations without a better score.", "اضغط <b>إيقاف</b> بعد 5 أجيال بلا تحسّن."]);
    g.starRule([8, 14], ["stuck generations", "أجيال ثابتة"]);
    const since = () => g.hudValue(2, String(rv.stagnant), rv.stagnant >= 5 ? "pos sm" : "sm");
    const stop = () => {
      if (over) return;
      rv.pause();
      if (rv.stagnant >= 5) {
        over = true;
        g.win(g.rate(rv.stagnant, [8, 14], ["stuck generations", "أجيال ثابتة"]), [`Stopped at generation ${rv.gen}: the best fitness (<b class="pos">${signed(rv.best)}</b>) had not moved for ${rv.stagnant} generations.`, `توقفت عند الجيل ${rv.gen}: أفضل لياقة (<b class="pos">${signed(rv.best)}</b>) لم تتحرك منذ ${rv.stagnant} أجيال.`]);
      } else {
        wrong++;
        g.bad([`Too early: the best fitness improved only ${rv.stagnant} generation${rv.stagnant === 1 ? "" : "s"} ago. Wait for 5.`, `مبكر جداً: تحسنت أفضل لياقة قبل ${rv.stagnant} جيل فقط. انتظر حتى تصبح 5.`]);
        setTimeout(() => !over && go(), 1300);
      }
    };
    const go = () => rv.play(3, (r) => {
      since();
      if (rv.gen >= rv.p.generations && !over) { over = true; g.win(1, ["It reached the limit of 50 generations. Try to stop it sooner.", "وصل إلى الحد، 50 جيلاً. حاول أن توقفه أبكر."]); }
    });
    g.actions([{ label: ["Stop", "إيقاف"], kind: "primary", fn: stop }]);
    g.hint(() => g.setText(["Watch the <b>No gain for</b> number in the corner. Stop at 5.", "راقب رقم <b>بلا تحسّن</b> في الزاوية. أوقفها عند 5."]), { delay: 10000 });
    go();
  },
};

// ======================================================================================
// 8. What it costs
// ======================================================================================
const fmtN = (n) => (n < 1e3 ? String(Math.round(n)) : n < 1e6 ? (n / 1e3).toFixed(1) + " K" : n < 1e9 ? (n / 1e6).toFixed(1) + " M" : (n / 1e9).toFixed(1) + " B");
export const L8 = {
  id: "cost",
  name: ["What it costs", "كم تكلّف"],
  async run(g) {
    const S = g.stage;
    const st = { N: 5, L: 40, P: 50, G: 1, hybrid: false };
    const AVG = 35, HYB = 11;
    let draw = () => {};
    const perGen = () => st.P * st.N * st.N * st.L;
    const startup = () => st.N * st.N * st.L * st.L + st.N ** 3 + st.N * st.L * st.L;
    const total = () => (st.hybrid ? HYB : st.G) * perGen() + (st.hybrid ? startup() : 0);
    const K = 1 / (20 * 10 * 500) ; // units of volume per operation: width L/20, height N^2/10, depth G*P/500
    const scene = () => {
    const grp = new THREE.Group();
    S.add(grp);
    const mat = themed(new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.42, roughness: 0.4 }), "blue");
    const edge = themed(new THREE.LineBasicMaterial(), "edge");
    const cube = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), themed(new THREE.MeshStandardMaterial({ roughness: 0.5 }), "amber"));
    grp.add(cube);
    let slabs = null;
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const edges = new THREE.EdgesGeometry(unitBox);
    const lines = [];
    draw = () => {
      const w = Math.max(0.2, st.L / 20), h = Math.max(0.2, (st.N * st.N) / 10), th = Math.max(0.03, st.P / 500);
      const G = st.hybrid ? HYB : st.G;
      lines.forEach((l) => grp.remove(l));
      lines.length = 0;
      const pitch = th * 1.18;
      const depth = G * pitch;
      for (let i = 0; i < G; i++) {
        const m = new THREE.Mesh(unitBox, mat);
        m.scale.set(w, h, th);
        m.position.set(0, h / 2, i * pitch - depth / 2);
        const l = new THREE.LineSegments(edges, edge);
        l.scale.copy(m.scale); l.position.copy(m.position);
        grp.add(m, l); lines.push(m, l);
      }
      const cs = Math.cbrt(Math.max(startup() * K, 0.0005));
      cube.visible = st.hybrid;
      cube.scale.setScalar(cs);
      cube.position.set(w / 2 + cs / 2 + 1.2, cs / 2, 0);
      const xr = w / 2 + (st.hybrid ? cs * 2 + 1.2 : 0) + 0.8;
      const top = Math.max(h, st.hybrid ? cs : 0, depth * 0.45) + 1;
      S.frame({ x0: -w / 2 - 0.8 - depth * 0.25 - (S.camera.aspect < 1.15 ? 0 : (w + xr) * 0.2), x1: xr + depth * 0.25, y0: -0.2, y1: top }, { padTop: 0.12, padBottom: 0.2 });
      S.yawT = -0.55 / Math.max(1, (xr + w / 2) / 6); S.pitchT = 0.28; S.userMoved = true;
      g.hudValue(0, fmtN(total()));
      g.hudValue(1, fmtN(perGen()));
      g.hudValue(2, String(G));
      g.hudValue(3, fmtN(AVG * perGen()));
    };
    hudInit();
    draw();
    };
    g.el.hud.dataset.compact = "1";
    const hudInit = () => g.hudSet([
      { label: ["Total operations", "إجمالي العمليات"], value: "0" },
      { label: ["One generation: P \u00D7 N\u00B2 \u00D7 L", "جيل واحد: P \u00D7 N\u00B2 \u00D7 L"], value: "0", sm: true },
      { label: ["Generations G", "عدد الأجيال G"], value: "1", sm: true },
      { label: ["Plain run, 35 generations", "التشغيل العادي، 35 جيلاً"], value: "0", sm: true },
    ]);

    await g.watch(async () => {
      scene();
      await g.say(["The work of one generation", "عمل جيل واحد"], ["The block shows the work: <b>P \u00D7 N\u00B2 \u00D7 L</b>. That is P alignments of N proteins, L columns long.", "حجم الكتلة هو العمل: <b>P \u00D7 N\u00B2 \u00D7 L</b>، أي P ترتيباً من N بروتيناً طول كل منها L."], { next: true });
      st.G = 35; draw();
      await g.say(["Repeat it G times", "كرّره G مرة"], ["Best case: 1 generation. Worst case: 50. We assume about <b>35</b> on average.", "أفضل حالة جيل واحد، وأسوأ حالة 50. ونفترض نحو <b>35</b> في المتوسط."], { next: true });
      st.hybrid = true; draw();
      await g.say(["A head start", "بداية متقدمة"], ["A quick first alignment cuts it to about <b>11</b> generations (our assumption). The orange cube is what that costs.", "ترتيب أولي سريع يقلّلها إلى نحو <b>11</b> جيلاً (افتراضنا). والمكعب البرتقالي هو ثمنه."], { next: true, last: true });
    });

    // ----- your turn -----
    st.hybrid = true; st.G = AVG;
    scene();
    const ratio = () => (st.G * perGen() + startup() >= 0 ? (HYB * perGen() + startup()) / (AVG * perGen()) : 0);
    const setHud = () => {
      draw();
      const r = ratio();
      g.goalValue(r);
      if (r >= 1 && !won) {
        won = true;
        g.win(g.rate(moves, [14, 40], ["slider moves", "حركات منزلق"]), [`With N=${st.N}, L=${st.L}, P=${st.P} the head start costs ${fmtN(HYB * perGen() + startup())} against ${fmtN(AVG * perGen())} for the plain run. Long proteins make the head start expensive.`, `مع N=${st.N} وL=${st.L} وP=${st.P} تكلّف البداية المتقدمة ${fmtN(HYB * perGen() + startup())} مقابل ${fmtN(AVG * perGen())} للتشغيل العادي. البروتينات الطويلة تجعل البداية المتقدمة مكلفة.`]);
      }
    };
    let won = false, moves = 0;
    const slide = (k, label, min, max, step) => `<label class="slide"><span>${bi(...label)} <bdi data-v="${k}">${st[k]}</bdi></span><input type="range" min="${min}" max="${max}" step="${step}" value="${st[k]}" data-k="${k}" /></label>`;
    g.you(["Make the head start a bad deal", "اجعل البداية المتقدمة خاسرة"], ["Move the sliders until the head start costs <b>more</b> than the plain run.", "حرّك المنزلقات حتى تكلّف البداية المتقدمة <b>أكثر</b> من التشغيل العادي."]);
    g.starRule([14, 40], ["slider moves", "حركات منزلق"]);
    g.goal(["Head start \u00F7 plain run", "المتقدمة \u00F7 العادي"], ratio(), 1, (v) => v.toFixed(2));
    g.controls(slide("N", ["Proteins N", "العدد N"], 2, 12, 1) + slide("L", ["Length L", "الطول L"], 10, 600, 10) + slide("P", ["Group P", "المجتمع P"], 10, 200, 10));
    g.el.ctl.oninput = (e) => {
      const k = e.target.dataset.k;
      if (!k) return;
      st[k] = +e.target.value;
      g.el.ctl.querySelector(`[data-v="${k}"]`).textContent = st[k];
      moves++;
      setHud();
    };
    setHud();
    g.hint(() => g.setText(["Make the proteins long and the population small.", "اجعل البروتينات طويلة والمجتمع صغيراً."]));
  },
};

// ======================================================================================
// 9. The lab
// ======================================================================================
const PRESETS = [
  { name: ["Four short", "أربعة قصيرة"], seqs: ["MKVLAGITSE", "MKVLGITSDE", "MRVLAGTSE", "MKILAGITSE"] },
  { name: ["Three tiny", "ثلاثة صغيرة"], seqs: EX },
  { name: ["Five longer", "خمسة أطول"], seqs: ["MKVLAGITSEQRHD", "MKVLGITSDEQRH", "MRVLAGTSEQKHD", "MKILAGITSEQRD", "MKVLAGVTSEQRHD"] },
];
export const L9 = {
  id: "lab",
  name: ["Lab", "المختبر"],
  async run(g) {
    let cfg = { seqs: PRESETS[0].seqs.slice(), seed: 1, hybrid: false, params: { population: 100, generations: 50, crossover: 0.8, mutation: 0.01 } };
    let rv = null, speed = 4;
    const start = () => { rv && rv.destroy(); g.stage.reset(); rv = new RunView(g, { seqs: cfg.seqs, seed: cfg.seed, params: cfg.params, hybrid: cfg.hybrid }); };
    start();
    g.you(["Your lab", "مختبرك"], [`You earned <b>${g.totalStars()}</b> of ${(g.levels.length - 1) * 3} stars. Open the settings and type your own proteins.`, `جمعت <b>${g.totalStars()}</b> من ${(g.levels.length - 1) * 3} نجمة. افتح الإعدادات واكتب بروتيناتك.`]);
    const slide = (k, label, min, max, step) => `<label class="slide"><span>${bi(...label)} <bdi data-v="${k}">${cfg.params[k]}</bdi></span><input type="range" min="${min}" max="${max}" step="${step}" value="${cfg.params[k]}" data-p="${k}" /></label>`;
    g.controls(
      `<button class="chip" data-a="run">${bi("Run", "شغّل")}</button><button class="chip" data-a="step">${bi("One generation", "جيل واحد")}</button><button class="chip" data-a="reset">${bi("Reset", "إعادة")}</button><button class="chip" data-a="hybrid">${bi("Head start", "بداية متقدمة")}</button><button class="chip" data-a="compare">${bi("Compare", "قارن")}</button><button class="chip" data-a="set">${bi("Settings", "الإعدادات")}</button>` +
        `<div data-panel hidden style="width:100%;display:grid;gap:10px;margin-top:4px"><textarea rows="5" data-seqs spellcheck="false" aria-label="Sequences">${cfg.seqs.join("\n")}</textarea><div class="ctl" style="margin:0">${PRESETS.map((p, i) => `<button class="chip" data-pre="${i}">${bi(...p.name)}</button>`).join("")}</div><div class="ctl" style="margin:0">${slide("population", ["Population", "المجتمع"], 20, 200, 10)}${slide("generations", ["Generations", "الأجيال"], 10, 100, 5)}${slide("crossover", ["Crossover rate", "نسبة التزاوج"], 0, 1, 0.05)}${slide("mutation", ["Mutation rate", "نسبة الطفرة"], 0, 0.3, 0.01)}</div><p class="fine">${bi("One protein per line. 2 to 6 proteins, 3 to 40 letters each.", "بروتين في كل سطر. من 2 إلى 6 بروتينات، طول كل منها 3 إلى 40 حرفاً.")}</p></div>`,
    );
    const ctl = g.el.ctl;
    const parse = () => {
      const seqs = ctl.querySelector("[data-seqs]").value.split(/\s+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
      if (seqs.length < 2 || seqs.length > 6) return g.bad(["Use between 2 and 6 sequences, one per line.", "استعمل من 2 إلى 6 تسلسلات، واحداً في كل سطر."]), null;
      if (seqs.some((s) => s.length < 3 || s.length > 40 || [...s].some((c) => !ga.AMINO.includes(c)))) return g.bad(["Each sequence needs 3 to 40 letters from the 20 amino acids.", "كل تسلسل يحتاج من 3 إلى 40 حرفاً من الأحماض الأمينية العشرين."]), null;
      return seqs;
    };
    const reset = () => { const s = parse(); if (!s) return false; cfg.seqs = s; cfg.seed++; start(); setRun(false); return true; };
    const setRun = (on) => { ctl.querySelector('[data-a="run"]').innerHTML = on ? bi("Pause", "إيقاف مؤقت") : bi("Run", "شغّل"); ctl.querySelector('[data-a="run"]').classList.toggle("on", on); };
    const run = () => { if (rv.playing) { rv.pause(); setRun(false); } else { if (rv.gen >= rv.p.generations) reset(); rv.play(speed, (r) => rv.gen >= rv.p.generations && setRun(false)); setRun(true); } };
    const head = (seeds) => { const rand = ga.rng(cfg.seed); let pop = ga.initialPopulation(cfg.seqs, cfg.params.population, rand, seeds); let best = ga.summary(pop).best, at = 0; for (let k = 1; k <= cfg.params.generations; k++) { pop = ga.nextGeneration(pop, cfg.seqs, rand, { ...ga.DEFAULTS, ...cfg.params }).pop; const b = ga.summary(pop).best; if (b > best) { best = b; at = k; } } return { best, at }; };
    ctl.onclick = (e) => {
      const a = e.target.closest("[data-a]"), p = e.target.closest("[data-pre]");
      if (p) { ctl.querySelector("[data-seqs]").value = PRESETS[+p.dataset.pre].seqs.join("\n"); return reset(); }
      if (!a) return;
      const k = a.dataset.a;
      if (k === "run") run();
      if (k === "step") { rv.pause(); setRun(false); rv.step(); }
      if (k === "reset") reset();
      if (k === "set") ctl.querySelector("[data-panel]").hidden = !ctl.querySelector("[data-panel]").hidden;
      if (k === "hybrid") { cfg.hybrid = !cfg.hybrid; a.classList.toggle("on", cfg.hybrid); reset(); }
      if (k === "compare") {
        const s = parse(); if (!s) return;
        cfg.seqs = s;
        const plain = head([]), hyb = head(Array(Math.round(cfg.params.population * 0.2)).fill(ga.progressiveSeed(s)));
        g.setText([`<b>Random start</b>: ${signed(plain.best)} at generation <b>${plain.at}</b>. <b>Head start</b>: ${signed(hyb.best)} at generation <b>${hyb.at}</b>.`, `<b>البداية العشوائية</b>: ${signed(plain.best)} عند الجيل <b>${plain.at}</b>. <b>البداية المتقدمة</b>: ${signed(hyb.best)} عند الجيل <b>${hyb.at}</b>.`]);
      }
    };
    ctl.oninput = (e) => {
      const k = e.target.dataset.p;
      if (!k) return;
      cfg.params[k] = +e.target.value;
      ctl.querySelector(`[data-v="${k}"]`).textContent = cfg.params[k];
    };
    ctl.onchange = (e) => { if (e.target.dataset.p) reset(); else if (e.target.matches("[data-seqs]")) reset(); };
    g.actions([{ label: ["Start the game over", "ابدأ اللعبة من جديد"], kind: "ghost", fn: () => g.restart() }, { label: ["Back to the start", "العودة إلى البداية"], kind: "primary", fn: () => g.close() }]);
  },
};
