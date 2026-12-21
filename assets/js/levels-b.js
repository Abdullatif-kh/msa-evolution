// Levels 5-9: mutation, the next generation (stacks), the whole loop, what it costs, and the lab.
import * as ga from "./ga.js";
import { Board, THREE, signed, sign, ease } from "./board3d.js";
import { bi, t } from "./i18n.js";
import { RunView } from "./run.js";
import { IND, frameAll, fitPill, zone, distinctIndividuals, shuffle, EX } from "./kit.js";

const portrait = (g) => g.stage.camera.aspect < 1.15;
const CHILD = ["AGC-T", "AGR-T", "A-CRT"];
const OPS = [
  { k: "exchange", rows: ["AGC-T", "AGR-T", "ARC-T"], cells: [[2, 1], [2, 3]], name: ["Exchange", "التبادل"], how: ["swap two positions", "تبديل موضعين"] },
  { k: "reverse", rows: ["A-CGT", "AGR-T", "A-CRT"], cells: [[0, 1], [0, 2], [0, 3]], name: ["Reverse", "العكس"], how: ["flip the letters between two positions", "عكس الحروف بين موضعين"] },
  { k: "position", rows: ["AGC-T", "TGA-R", "A-CRT"], cells: [[1, 0], [1, 2], [1, 4]], name: ["Position", "الدوران"], how: ["rotate three positions", "تدوير ثلاثة مواضع"] },
  { k: "inverse", rows: ["AGC-T", "AGR-T", "-ATRC"], cells: [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]], name: ["Inverse", "المقلوب"], how: ["split in two and flip each half", "تقسيم لنصفين وعكس كل نصف"] },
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
      g.hudSet([{ label: ["Random roll", "الرقم العشوائي"], value: "\u2013" }, { label: ["Mutation rate", "نسبة الطفرة"], value: "0.01", sm: true }]);
      await g.say(["Rare random changes", "تغييرات عشوائية نادرة"], ["Crossover only reshuffles what the parents already have. To find something new, every child gets a small chance of <b>mutation</b>: roll a number, and mutate only if it is at most the <b>mutation rate, 0.01</b> (1%).", "التزاوج يعيد خلط ما عند الأبوين فقط. ولاكتشاف شيء جديد يحصل كل ابن على فرصة صغيرة من <b>الطفرة</b>: نسحب رقماً ونطفّر فقط إذا كان أقل من <b>نسبة الطفرة 0.01</b> أو يساويها (1%)."], { next: true });
      g.hudValue(0, "0.05");
      await g.say(["First child rolls 0.05", "الابن الأول يسحب 0.05"], ["0.05 is above 0.01, so nothing happens. Most children are not mutated at all.", "الرقم 0.05 أكبر من 0.01، فلا يحدث شيء. أغلب الأبناء لا يُطفَّرون أبداً."], { next: true });
      g.hudValue(0, "0.005", "pos");
      await g.say(["Second child rolls 0.005", "الابن الثاني يسحب 0.005"], ["0.005 is below 0.01, so this child mutates. The algorithm picks a random sequence and changes it with one of four operators.", "الرقم 0.005 أقل من 0.01، فيُطفَّر هذا الابن. تختار الخوارزمية تسلسلاً عشوائياً وتغيّره بأحد أربعة عوامل."], { next: true });
      const o = OPS[1];
      b.setStateRule(changed(o));
      b.setRows(o.rows);
      b.fp.show(o.f);
      await g.say(["One operator: Reverse", "عامل واحد: العكس"], ["<b>Reverse</b> flips the letters between two positions. The highlighted tiles changed, and the fitness fell from 13 to <b class=\"pos\">5</b>. A single random change is often worse.", "<b>العكس</b> يقلب الحروف بين موضعين. المربعات المظللة تغيّرت وسقطت اللياقة من 13 إلى <b class=\"pos\">5</b>. التغيير العشوائي الواحد كثيراً ما يكون أسوأ."], { next: true });
      b.setStateRule(null);
      b.setRows(CHILD);
      b.fp.show(13);
      await g.say(["So the algorithm tries all four", "لذلك تجرّب الخوارزمية الأربعة"], ["It tries <b>Exchange, Reverse, Position and Inverse</b>, then keeps the best result, and only if it is not worse. Now you try them.", "تجرّب <b>التبادل والعكس والدوران والمقلوب</b> ثم تُبقي أفضل نتيجة، وبشرط ألا تكون أسوأ. الآن جرّبها أنت."], { next: true, last: true });
    });

    // ----- your turn -----
    const port = portrait(g);
    const mainPos = port ? { x: 0, y: 7.4 } : { x: -7.4, y: 0 };
    const cand = port ? [[-3.7, 2.6], [3.7, 2.6], [-3.7, -2], [3.7, -2]] : [[2.4, 2.4], [9.2, 2.4], [2.4, -2.2], [9.2, -2.2]];
    const main = new Board(S, CHILD, { names: false });
    main.group.position.set(mainPos.x, mainPos.y, 0);
    main.fp = fitPill(g, main, 13);
    const dropZone = zone(g, mainPos.x, mainPos.y, main.width + 1.4, main.height + 0.8, ["KEEP THE BEST HERE", "اترك الأفضل هنا"], true);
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
      g.setText([`<b>${o.name[0]}</b> ${o.how[0]}: the fitness becomes <b class="${sign(o.f - 13)}">${signed(o.f)}</b>. Try the other operators too.`, `<b>${o.name[1]}</b> ${o.how[1]}: تصبح اللياقة <b class="${sign(o.f - 13)}">${signed(o.f)}</b>. جرّب بقية العوامل أيضاً.`]);
    };
    const home = (b) => S.tween(b.group, { x: b.home.x, y: b.home.y }, 350, ease.out);
    const drop = (b) => {
      if (over) return;
      if (!dropZone.has(b.group.position)) return home(b);
      if (shown.filter(Boolean).length < 4) { g.bad(["Try all four operators before you decide: the algorithm does.", "جرّب العوامل الأربعة قبل أن تقرّر: هكذا تفعل الخوارزمية."]); return home(b); }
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
      g.win(g.rate(wrong, [0, 1], ["wrong picks", "اختيارات خاطئة"]), [`<b>${b.op.name[0]}</b> wins: the child goes from 13 to <b class="pos">${signed(b.op.f)}</b>. The mutated individual replaces the old one only because it is better.`, `فازت <b>${b.op.name[1]}</b>: ارتفع الابن من 13 إلى <b class="pos">${signed(b.op.f)}</b>. لا يحلّ الفرد الطافر محل القديم إلا لأنه أفضل.`]);
    };
    g.you(["Try the four operators, keep the best", "جرّب العوامل الأربعة وأبقِ الأفضل"], ["Press each operator to see what it does to this child. Then drag the best result onto the box.", "اضغط كل عامل لترى ما يفعله بهذا الابن. ثم اسحب أفضل نتيجة إلى الصندوق."]);
    g.starRule([0, 1], ["wrong picks", "اختيارات خاطئة"]);
    g.controls(OPS.map((o, i) => `<button class="chip" data-op="${i}">${bi(...o.name)}</button>`).join(""));
    g.el.ctl.onclick = (e) => { const c = e.target.closest("[data-op]"); if (c) tryOp(+c.dataset.op); };
    g.hint(() => g.setText(["Press every operator, then drag the result with the highest number onto the dashed box. One of them beats the child's 13 by a lot.", "انظر إلى الأرقام فوق كل نتيجة. التي تتفوق أكثر على 13 هي التي تُبقيها."]));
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
    const colX = [-(bw + 2.3), 0, bw + 2.3];
    const pitch = bh + 0.55;
    const slotY = (n, i) => ((n - 1) / 2 - i) * pitch;
    const sidePill = (b, f) => {
      const a = new THREE.Object3D();
      a.position.set(-b.width / 2 - 0.95, 0, 0);
      b.group.add(a);
      const l = S.label(a, `<bdi>${signed(f)}</bdi>`, `pill ${sign(f)}`);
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
      mk(colX[0], ["PARENTS", "الآباء"]); mk(colX[1], ["CHILDREN", "الأبناء"]); mk(colX[2], ["NEXT GENERATION", "الجيل التالي"]);
      return top;
    };
    await g.watch(async () => {
      const par = [IND[2], IND[0], IND[1]].map((r) => ({ rows: r, f: ga.fitness(r) }));
      const kids = [{ rows: ["AG-CT", "AG-RT", "A-CRT"], f: 7 }, { rows: ["AGC-T", "AGR-T", "ARC-T"], f: 15 }];
      heads(3);
      const pb = par.map((p, i) => mkBoard(p.rows, colX[0], slotY(3, i), p.f, "p"));
      const cb = kids.map((p, i) => mkBoard(p.rows, colX[1], slotY(3, i), p.f, "c"));
      const z = zone(g, colX[2], 0, bw + 1.2, 3 * pitch + 0.2, ["", ""]);
      z.label.remove();
      frameAll(g, [{ x0: colX[0] - bw / 2 - (port ? 1.9 : 1.7), x1: colX[2] + bw / 2 + (port ? 1.6 : 0.4), y0: -1.5 * pitch, y1: 1.5 * pitch + 1.1 }], 0.1, { padTop: 0.05, padBottom: 0.03 });
      await g.say(["Two groups, two stacks", "مجموعتان، رصّتان"], ["After mating there are <b>parents</b> (the old population) and <b>children</b> (their offspring, some mutated). The algorithm sorts each group into a stack with the highest fitness first.", "بعد التزاوج لدينا <b>الآباء</b> (المجتمع القديم) و<b>الأبناء</b> (نسلهم، وبعضهم طافر). ترتّب الخوارزمية كل مجموعة في رصّة تبدأ بأعلى لياقة."], { next: true });
      const order = [1, 2, 0];
      await Promise.all([...pb.map((b, i) => S.tween(b.group, { y: slotY(3, order.indexOf(i)) }, 700, ease.inout)), S.tween(cb[1].group, { y: slotY(3, 0) }, 700, ease.inout), S.tween(cb[0].group, { y: slotY(3, 1) }, 700, ease.inout)]);
      await g.say(["Sorted: best on top", "مرتّبة: الأفضل في الأعلى"], ["Parents are now 13, 7, \u22121 and children 15, 7. Only the top of each stack survives.", "أصبح الآباء 13 ثم 7 ثم \u22121 والأبناء 15 ثم 7. الأعلى في كل رصّة فقط ينجو."], { next: true });
      const ny = [slotY(3, 0), slotY(3, 1), slotY(3, 2)];
      await Promise.all([
        S.tween(pb[1].group, { x: colX[2], y: ny[0] }, 800, ease.inout),
        S.tween(pb[2].group, { x: colX[2], y: ny[1] }, 800, ease.inout),
        S.tween(cb[1].group, { x: colX[2], y: ny[2] }, 800, ease.inout),
      ]);
      pb[0].setStateRule(() => "dim"); cb[0].setStateRule(() => "dim");
      await g.say(["Keep 60% parents and 40% children", "نُبقي 60% آباء و40% أبناء"], ["The next generation takes the best 60% of the parents (2 of 3) and the best 40% of the children (1 of 2). The rest are dropped, and the population stays the same size.", "يأخذ الجيل التالي أفضل 60% من الآباء (2 من 3) وأفضل 40% من الأبناء (1 من 2). الباقي يُستبعد ويبقى حجم المجتمع ثابتاً."], { next: true, last: true });
    });

    // ----- your turn -----
    const N = 4;
    const pool = distinctIndividuals(8, 33, EX, 5, -40);
    const par = pool.slice(0, N), kid = pool.slice(N);
    const bestP = par.slice().sort((a, b) => b.f - a.f).slice(0, 2).map((x) => x.f);
    const bestK = kid.slice().sort((a, b) => b.f - a.f).slice(0, 2).map((x) => x.f);
    heads(N);
    const zn = zone(g, colX[2], 0, bw + 1.2, N * pitch + 0.2, ["", ""]);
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
    frameAll(g, [{ x0: colX[0] - bw / 2 - (port ? 1.9 : 1.7), x1: colX[2] + bw / 2 + (port ? 1.6 : 0.4), y0: -(N / 2) * pitch, y1: (N / 2) * pitch + 1.1 }], 0.1, { padTop: 0.05, padBottom: 0.03 });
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
        g.win(g.rate(wrong, [0, 1], ["wrong picks", "اختيارات خاطئة"]), ["The next generation: the best 2 parents and the best 2 children. The best score can never drop from one generation to the next, because the best parent always survives.", "الجيل التالي: أفضل أبوين وأفضل ابنين. لا تنخفض أفضل لياقة أبداً من جيل إلى آخر، لأن أفضل أب ينجو دائماً."]);
      } else {
        wrong++;
        const rule = (p.length !== 2 || k.length !== 2) ? ["You need <b>2 parents and 2 children</b> (60% and 40% of 4).", "تحتاج <b>أبوين وابنين</b> (60% و40% من 4)."] : ["Right counts, but a better one was left behind. Compare the scores in each stack.", "العدد صحيح لكن بقي من هو أفضل. قارن الدرجات في كل رصّة."];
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
    g.you(["Build the next generation", "ابنِ الجيل التالي"], ["Drag boards into the NEXT GENERATION stack: the best <b>2 parents</b> (60% of 4) and the best <b>2 children</b> (40% of 4). Sorting the stacks first makes it easy.", "اسحب اللوحات إلى رصّة الجيل التالي: أفضل <b>أبوين</b> (60% من 4) وأفضل <b>ابنين</b> (40% من 4). ترتيب الرصّتين أولاً يجعل الأمر سهلاً."]);
    g.starRule([0, 1], ["wrong picks", "اختيارات خاطئة"]);
    g.controls(`<button class="chip" data-sort>${bi("Sort the stacks", "رتّب الرصّتين")}</button>`);
    g.el.ctl.onclick = (e) => { if (e.target.closest("[data-sort]")) sortStacks(); };
    g.hint(() => { g.setText(["Sort the stacks, then take the top 2 parents and the top 2 children.", "رتّب الرصّتين ثم خذ أعلى أبوين وأعلى ابنين."]); sortStacks(); });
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
      await g.say(["Everything you did is one generation", "كل ما فعلته هو جيل واحد"], ["Score, choose parents, cross over, mutate, keep the best: that is one <b>generation</b>. The wall shows a real run on four proteins. Each bar is one alignment (taller is fitter) and each row is a generation. Drag the scene to look around it.", "التقييم واختيار الآباء والتزاوج والطفرة وإبقاء الأفضل: هذا <b>جيل</b> واحد. يعرض الجدار تشغيلاً حقيقياً على أربعة بروتينات. كل عمود ترتيب واحد (الأعلى أفضل) وكل صف جيل. اسحب المشهد لتدور حوله."], { next: true });
      for (let i = 0; i < 6; i++) { rv.step(); await g.sleep(550); }
      await g.say(["The population climbs", "المجتمع يصعد"], ["Green marks the best individual of each generation. The best fitness is now <b class=\"pos\">" + signed(rv.best) + "</b>, up from the random start. The loop keeps the good and discards the weak.", "الأخضر يمثل أفضل فرد في كل جيل. أفضل لياقة الآن <b class=\"pos\">" + signed(rv.best) + "</b> بعد أن بدأنا من العشوائية. تُبقي الحلقة الجيد وتستبعد الضعيف."], { next: true });
      for (let i = 0; i < 8; i++) { rv.step(); await g.sleep(350); }
      await g.say(["Progress slows down", "التقدم يبطؤ"], ["Early generations improve fast, then the best score stops moving. A common rule is to <b>stop when the best fitness has not improved for 5 generations</b>. Next, you decide when.", "الأجيال الأولى تتحسن بسرعة ثم تتوقف أفضل لياقة عن الحركة. قاعدة شائعة: <b>توقف عندما لا تتحسن أفضل لياقة خلال 5 أجيال</b>. والآن أنت من يقرر متى."], { next: true, last: true });
      rv.destroy();
    });

    // ----- your turn -----
    const rv = new RunView(g, { seqs: SEQ7, seed: 6, extra: [{ label: ["Generations without gain", "أجيال بلا تحسن"], value: "0", sm: true }] });
    let wrong = 0, over = false;
    g.you(["Stop when it stops improving", "أوقفها عندما تتوقف عن التحسن"], ["The run starts now. Press <b>Stop</b> once the best fitness has not improved for 5 generations in a row. Too early and it will tell you.", "يبدأ التشغيل الآن. اضغط <b>إيقاف</b> عندما لا تتحسن أفضل لياقة خلال 5 أجيال متتالية. إذا كان مبكراً سيخبرك."]);
    g.starRule([8, 14], ["stuck generations", "أجيال ثابتة"]);
    const since = () => g.hudValue(2, String(rv.stagnant), rv.stagnant >= 5 ? "pos sm" : "sm");
    const stop = () => {
      if (over) return;
      rv.pause();
      if (rv.stagnant >= 5) {
        over = true;
        g.win(g.rate(rv.stagnant, [8, 14], ["stuck generations", "أجيال ثابتة"]), [`Stopped at generation ${rv.gen}: the best fitness (<b class="pos">${signed(rv.best)}</b>) had not moved for ${rv.stagnant} generations. Stopping saves time, because every extra generation costs the same work.`, `توقفت عند الجيل ${rv.gen}: أفضل لياقة (<b class="pos">${signed(rv.best)}</b>) لم تتحرك منذ ${rv.stagnant} أجيال. الإيقاف يوفر الوقت لأن كل جيل إضافي يكلّف العمل نفسه.`]);
      } else {
        wrong++;
        g.bad([`Too early: the best fitness improved only ${rv.stagnant} generation${rv.stagnant === 1 ? "" : "s"} ago. Watch until 5 pass without a gain.`, `مبكر جداً: تحسنت أفضل لياقة قبل ${rv.stagnant} جيل فقط. انتظر حتى تمر 5 أجيال دون تحسن.`]);
        setTimeout(() => !over && go(), 1300);
      }
    };
    const go = () => rv.play(3, (r) => {
      since();
      if (rv.gen >= rv.p.generations && !over) { over = true; g.win(1, ["The run hit its limit of 50 generations before you stopped it. A real stopping rule saves time, so try again and stop sooner.", "وصل التشغيل إلى حده 50 جيلاً قبل أن توقفه. قاعدة الإيقاف توفر الوقت، فأعد المحاولة وأوقفه أبكر."]); }
    });
    g.actions([{ label: ["Stop", "إيقاف"], kind: "primary", fn: stop }]);
    g.hint(() => g.setText(["Watch <b>Generations without gain</b> in the corner. It counts up while the best score is stuck. Press Stop once it shows 5 or more.", "راقب <b>أجيال بلا تحسن</b> في الزاوية. يعدّ أثناء ثبات أفضل درجة. اضغط إيقاف عندما يصل إلى 5 أو أكثر."]), { delay: 10000 });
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
    const mat = new THREE.MeshStandardMaterial({ color: 0x52a8ff, transparent: true, opacity: 0.42, roughness: 0.4 });
    const edge = new THREE.LineBasicMaterial({ color: 0x9fd0ff });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xf2a93b, roughness: 0.5 }));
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
      S.frame({ x0: -w / 2 - 0.8 - depth * 0.25 - (S.camera.aspect < 1.15 ? 0 : (w + xr) * 0.2), x1: xr + depth * 0.25, y0: -0.2, y1: top }, { padTop: 0.12, padBottom: 0.02 });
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
      await g.say(["One generation, as a block", "جيل واحد على شكل كتلة"], ["To score one alignment, compare every pair of sequences in every column: about <b>N\u00B2 \u00D7 L</b> steps (N sequences, L columns). Scoring the whole population of P individuals costs <b>P \u00D7 N\u00B2 \u00D7 L</b>. The block's volume is that work.", "لتقييم محاذاة واحدة نقارن كل زوج من التسلسلات في كل عمود: نحو <b>N\u00B2 \u00D7 L</b> خطوة (N تسلسلاً وL عموداً). وتقييم مجتمع من P فرد يكلّف <b>P \u00D7 N\u00B2 \u00D7 L</b>. وحجم الكتلة هو هذا العمل."], { next: true });
      st.G = 35; draw();
      await g.say(["Then repeat it G times", "ثم نكرره G مرة"], ["The loop repeats the block once per generation, so the total is <b>G \u00D7 P \u00D7 N\u00B2 \u00D7 L</b>. If the algorithm finds its best alignment right away, G is 1 (best case). If it never stops improving, G is the 50-generation limit (worst case). In the middle we assume about <b>35</b> (average case).", "تكرر الحلقة الكتلة مرة لكل جيل، فيصبح المجموع <b>G \u00D7 P \u00D7 N\u00B2 \u00D7 L</b>. إذا وجدت الخوارزمية أفضل محاذاة فوراً فG تساوي 1 (أفضل حالة). وإذا لم تتوقف عن التحسن فG تساوي حد الأجيال 50 (أسوأ حالة). وفي الوسط نفترض نحو <b>35</b> (الحالة المتوسطة)."], { next: true });
      st.hybrid = true; draw();
      await g.say(["A head start: the hybrid", "بداية متقدمة: الهجين"], ["Seed 20% of the population with a quick progressive alignment and the loop needs fewer generations (we assume <b>11</b>). But the head start has its own cost, the orange cube: <b>N\u00B2L\u00B2 + N\u00B3 + NL\u00B2</b>. It pays off while the cube is smaller than the layers you save.", "ازرع 20% من المجتمع بمحاذاة تدريجية سريعة فتحتاج الحلقة أجيالاً أقل (نفترض <b>11</b>). لكن للبداية المتقدمة كلفتها، المكعب البرتقالي: <b>N\u00B2L\u00B2 + N\u00B3 + NL\u00B2</b>. وتنفع طالما كان المكعب أصغر من الطبقات التي وفّرتها."], { next: true, last: true });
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
        g.win(g.rate(moves, [14, 40], ["slider moves", "حركات منزلق"]), [`With N=${st.N}, L=${st.L}, P=${st.P} the hybrid start costs ${fmtN(HYB * perGen() + startup())} against ${fmtN(AVG * perGen())} for the plain run. When sequences are long and the population small, the startup cost (growing with L\u00B2) beats the generations you save (growing with L).`, `مع N=${st.N} وL=${st.L} وP=${st.P} تكلّف البداية الهجينة ${fmtN(HYB * perGen() + startup())} مقابل ${fmtN(AVG * perGen())} للتشغيل العادي. عندما تكون التسلسلات طويلة والمجتمع صغيراً، تتغلب كلفة التجهيز (تنمو مع L\u00B2) على الأجيال التي وفّرتها (تنمو مع L).`]);
      }
    };
    let won = false, moves = 0;
    const slide = (k, label, min, max, step) => `<label class="slide"><span>${bi(...label)} <bdi data-v="${k}">${st[k]}</bdi></span><input type="range" min="${min}" max="${max}" step="${step}" value="${st[k]}" data-k="${k}" /></label>`;
    g.you(["Find where the head start stops paying off", "اعثر على النقطة التي لا تنفع عندها البداية المتقدمة"], ["Move the sliders. The goal is a case where the hybrid (11 generations + the orange cube) costs <b>more</b> than the plain average run (35 generations). Which settings make the cube grow fastest?", "حرّك المنزلقات. الهدف حالة تكلّف فيها البداية الهجينة (11 جيلاً + المكعب البرتقالي) <b>أكثر</b> من التشغيل العادي المتوسط (35 جيلاً). أي إعدادات تجعل المكعب ينمو أسرع؟"]);
    g.starRule([14, 40], ["slider moves", "حركات منزلق"]);
    g.goal(["Hybrid cost \u00F7 plain cost", "كلفة الهجين \u00F7 كلفة العادي"], ratio(), 1, (v) => v.toFixed(2));
    g.controls(slide("N", ["Sequences N", "التسلسلات N"], 2, 12, 1) + slide("L", ["Length L", "الطول L"], 10, 600, 10) + slide("P", ["Population P", "المجتمع P"], 10, 200, 10));
    g.el.ctl.oninput = (e) => {
      const k = e.target.dataset.k;
      if (!k) return;
      st[k] = +e.target.value;
      g.el.ctl.querySelector(`[data-v="${k}"]`).textContent = st[k];
      moves++;
      setHud();
    };
    setHud();
    g.hint(() => g.setText(["The saving grows with L, the startup cost with L\u00B2. Make the sequences long and the population small.", "الوفر ينمو مع L وكلفة التجهيز مع L\u00B2. اجعل التسلسلات طويلة والمجتمع صغيراً."]));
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
    g.you(["Lab: your own sequences", "المختبر: تسلسلاتك أنت"], [`You earned <b>${g.totalStars()}</b> of ${(g.levels.length - 1) * 3} stars. Run the real algorithm on anything you like: change the sequences, the population, the rates, and try the hybrid start. Drag the scene to look around.`, `جمعت <b>${g.totalStars()}</b> من ${(g.levels.length - 1) * 3} نجمة. شغّل الخوارزمية الحقيقية على ما تشاء: غيّر التسلسلات والمجتمع والنسب وجرّب البداية الهجينة. اسحب المشهد لتدور حوله.`]);
    const slide = (k, label, min, max, step) => `<label class="slide"><span>${bi(...label)} <bdi data-v="${k}">${cfg.params[k]}</bdi></span><input type="range" min="${min}" max="${max}" step="${step}" value="${cfg.params[k]}" data-p="${k}" /></label>`;
    g.controls(
      `<button class="chip" data-a="run">${bi("Run", "شغّل")}</button><button class="chip" data-a="step">${bi("One generation", "جيل واحد")}</button><button class="chip" data-a="reset">${bi("Reset", "إعادة")}</button><button class="chip" data-a="hybrid">${bi("Hybrid start", "بداية هجينة")}</button><button class="chip" data-a="compare">${bi("Compare starts", "قارن البدايتين")}</button><button class="chip" data-a="set">${bi("Settings", "الإعدادات")}</button>` +
        `<div data-panel hidden style="width:100%;display:grid;gap:10px;margin-top:4px"><textarea rows="5" data-seqs spellcheck="false" aria-label="Sequences">${cfg.seqs.join("\n")}</textarea><div class="ctl" style="margin:0">${PRESETS.map((p, i) => `<button class="chip" data-pre="${i}">${bi(...p.name)}</button>`).join("")}</div><div class="ctl" style="margin:0">${slide("population", ["Population", "المجتمع"], 20, 200, 10)}${slide("generations", ["Generations", "الأجيال"], 10, 100, 5)}${slide("crossover", ["Crossover rate", "نسبة التزاوج"], 0, 1, 0.05)}${slide("mutation", ["Mutation rate", "نسبة الطفرة"], 0, 0.3, 0.01)}</div><p class="fine">${bi("One sequence per line, 2 to 6 sequences of 3 to 40 amino-acid letters (A R N D C Q E G H I L K M F P S T W Y V).", "تسلسل في كل سطر، من 2 إلى 6 تسلسلات وطول كل منها من 3 إلى 40 حرفاً أمينياً (A R N D C Q E G H I L K M F P S T W Y V).")}</p></div>`,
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
        g.setText([`Same sequences, same seed. <b>Random start</b>: best ${signed(plain.best)}, reached at generation <b>${plain.at}</b>. <b>Hybrid start</b>: best ${signed(hyb.best)}, reached at generation <b>${hyb.at}</b>.`, `التسلسلات نفسها والبذرة نفسها. <b>البداية العشوائية</b>: أفضل لياقة ${signed(plain.best)} عند الجيل <b>${plain.at}</b>. <b>البداية الهجينة</b>: أفضل لياقة ${signed(hyb.best)} عند الجيل <b>${hyb.at}</b>.`]);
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
