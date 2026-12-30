// Levels 1-4: line things up, score an alignment, choose parents, cross them over.
import * as ga from "./ga.js";
import { Board, THREE, signed, sign, ease, PITCH, themed } from "./board3d.js";
import { bi } from "./i18n.js";
import { suggestMove, EX, IND, frameAll, fitPill, nameTag, inspectHtml, zone, grid, distinctIndividuals, shuffle } from "./kit.js";

const starsBy = (g, great, good) => Math.max(1, (great ? 3 : good ? 2 : 1) - (g.hints > 0 ? 1 : 0));

// Show the next useful move on a sliding board: the letter glows and its destination slot lights up.
const slideHint = (g, b, score, names = ["S1", "S2", "S3"]) => {
  const m = suggestMove(b.rows, score);
  if (!m) { g.setText(["No single move helps now. Try moving another letter first.", "لا توجد حركة واحدة تفيد الآن. جرّب تحريك حرف آخر أولاً."]); return; }
  b.hintMove = m;
  b.select(null);
  const ch = b.rows[m.r][m.c], n = Math.abs(m.to - m.c), right = m.to > m.c;
  g.setText([`Slide the blue <b>${ch}</b> ${n} step${n > 1 ? "s" : ""} to the <b>${right ? "right" : "left"}</b>.`, `حرّك الحرف الأزرق <b>${ch}</b> ${n === 1 ? "خطوة" : n + " خطوات"} إلى <b>${right ? "اليمين" : "اليسار"}</b>.`]);
};

// ======================================================================================
// 1. Line them up
// ======================================================================================
export const L1 = {
  id: "align",
  name: ["Line them up", "رتّبها"],
  async run(g) {
    const S = g.stage;
    const ROWS = ["KAWHE---", "KAHE----", "KWHE----"];
    const colSame = (b, c) => { const col = b.rows.map((x) => x[c]); return col[0] !== "-" && col.every((x) => x === col[0]); };
    const rule = (r, c, ch, b) => (colSame(b, c) ? "hit" : null);
    const hits = (b) => [...Array(b.W).keys()].filter((c) => colSame(b, c)).length;
    const ROWS_HITS = (r) => [...Array(r[0].length).keys()].filter((c) => r[0][c] !== "-" && r.every((x) => x[c] === r[0][c])).length;

    await g.watch(async () => {
      const b = new Board(S, ROWS, {});
      frameAll(g, [b]);
      b.group.scale.setScalar(0.85);
      S.tween(b.group, { s: 1 }, 600, ease.back);
      await g.say(["Three proteins", "ثلاثة بروتينات"], ["Each row is a protein. Each letter is one of its building blocks.", "كل صف بروتين، وكل حرف واحد من مكوّناته."], { next: true });
      b.setStateRule((r, c, ch) => (ch === "-" && c < 6 ? "gaphot" : null));
      await g.say(["Letters move only into gaps", "الحروف تتحرك إلى الفراغات فقط"], ["The dashed boxes are <b>gaps</b>. Letters keep their order.", "الخانات المتقطعة <b>فراغات</b>. وترتيب الحروف لا يتغيّر."], { next: true });
      b.setStateRule(rule);
      g.say(["Watch the columns", "راقب الأعمدة"], ["A column turns <b>green</b> when all its letters match.", "يصبح العمود <b>أخضر</b> عندما تتطابق حروفه."]);
      for (const [r, c, to] of [[1, 3, 4], [1, 2, 3], [2, 3, 4], [2, 2, 3], [2, 1, 2]]) { await g.sleep(650); b.moveLetter(r, c, to); }
      await g.sleep(500);
      await g.say(["This is an alignment", "هذه محاذاة"], ["Three columns match: K, H and E. The full name is <b>multiple sequence alignment</b>.", "تطابقت ثلاثة أعمدة: K وH وE. الاسم الكامل: <b>المحاذاة المتعددة للتسلسلات</b>."], { next: true, last: true });
    });

    // ----- your turn -----
    const b = new Board(S, ROWS, { slide: true });
    b.setStateRule(rule);
    frameAll(g, [b]);
    g.you(["Make three green columns", "اصنع ثلاثة أعمدة خضراء"], ["Drag a letter sideways into a gap.", "اسحب حرفاً جانباً إلى فراغ."]);
    g.goal(["Green columns", "الأعمدة الخضراء"], 0, 3);
    g.starRule([6, 10], ["moves", "حركات"]);
    g.keyFns.push((e) => { if (e.key === "ArrowLeft") b.nudge(-1); if (e.key === "ArrowRight") b.nudge(1); });
    g.hudSet([{ label: ["Moves", "الحركات"], value: "0", sm: true }]);
    b.onMove = () => {
      g.moves++;
      g.hudValue(0, String(g.moves));
      const n = hits(b);
      g.goalValue(n);
      if (n >= 3) g.win(g.rate(g.moves, [6, 10], ["moves", "حركات"]), ["K, H and E match in every row. Next: how do we know which alignment is <b>better</b>?", "تطابقت K وH وE في كل الصفوف. التالي: كيف نعرف أي ترتيب <b>أفضل</b>؟"]);
    };
    g.hint(() => slideHint(g, b, (r) => ROWS_HITS(r) * 100 + ga.fitness(r)));
  },
};

// ======================================================================================
// 2. Score it
// ======================================================================================
export const L2 = {
  id: "score",
  name: ["Score it", "قيّمها"],
  async run(g) {
    const S = g.stage;
    const total = (b) => b.score();
    await g.watch(async () => {
      const b = new Board(S, IND[0], { scores: false });
      b.opt.scores = false;
      frameAll(g, [b]);
      await g.say(["Every pair gets a score", "لكل زوج درجة"], ["The <b>PAM250</b> table scores each pair of letters. Swaps that are common in nature score higher.", "يعطي جدول <b>PAM250</b> درجة لكل زوج حروف. التبديل الشائع في الطبيعة درجته أعلى."], { next: true });
      const showCol = (c) => { b.setStateRule((r, cc) => (cc === c ? "pick" : null)); g.inspect(inspectHtml(b, c)); };
      showCol(0);
      await g.say(["Add up one column", "اجمع عموداً واحداً"], ["Three rows make three pairs. Each A with A gives +2, so the column gets <b class=\"pos\">+6</b>.", "ثلاثة صفوف تعطي ثلاثة أزواج. كل A مع A تساوي +2، فيأخذ العمود <b class=\"pos\">+6</b>."], { next: true });
      showCol(3);
      await g.say(["Gaps cost points", "الفراغات تنقص النقاط"], ["Two gaps and one letter: this column gets <b class=\"neg\">\u22127</b>.", "فراغان وحرف: يأخذ هذا العمود <b class=\"neg\">\u22127</b>."], { next: true });
      g.inspect(null);
      b.setStateRule(null);
      b.opt.scores = true;
      b.drawScores();
      g.hudSet([{ label: ["Fitness", "اللياقة"], value: signed(total(b)), cls: "pos" }]);
      await g.say(["The total is the fitness", "المجموع هو اللياقة"], ["All the columns add up to <b>13</b>. A higher fitness means a better alignment.", "مجموع الأعمدة <b>13</b>. كلما زادت اللياقة كان الترتيب أفضل."], { next: true, last: true });
    });

    // ----- your turn -----
    const START = ["AGCT---", "--AGRT-", "ACRT---"];
    const b = new Board(S, START, { slide: true, scores: true });
    frameAll(g, [b]);
    const TARGET = 15, BEST = 23;
    g.you(["Reach a fitness of 15", "أوصل اللياقة إلى 15"], ["Slide the letters. Tap one to see its column's score.", "حرّك الحروف. المس حرفاً لترى درجة عموده."]);
    g.goal(["Fitness", "اللياقة"], total(b), TARGET, signed);
    g.starRule([BEST, 20], ["fitness", "اللياقة"], { high: true });
    g.keyFns.push((e) => { if (e.key === "ArrowLeft") b.nudge(-1); if (e.key === "ArrowRight") b.nudge(1); });
    const upd = () => {
      const f = total(b);
      g.hudValue(0, signed(f), sign(f));
      g.goalValue(f);
      g.actions(f >= TARGET ? [{ label: ["Lock it in", "ثبّت النتيجة"], kind: "primary", fn: () => { g.win(g.rate(f, [BEST, 20], ["fitness", "اللياقة"], { high: true }), [`You reached <b>${signed(f)}</b>. ${f >= BEST ? "That is the best possible." : "The best possible is " + BEST + "."}`, `وصلت إلى <b>${signed(f)}</b>. ${f >= BEST ? "وهذه أعلى درجة ممكنة." : "أعلى درجة ممكنة " + BEST + "."}`]); } }] : []);
    };
    g.hudSet([{ label: ["Fitness", "اللياقة"], value: signed(total(b)), cls: sign(total(b)) }]);
    b.onMove = () => { g.moves++; upd(); if (b.selected) g.inspect(inspectHtml(b, b.selected.c)); };
    b.onTap = (r, c) => g.inspect(inspectHtml(b, c));
    upd();
    g.hint(() => slideHint(g, b, (r) => ga.fitness(r)), { delay: 8000 });
  },
};

// ======================================================================================
// 3. A population, and who becomes a parent
// ======================================================================================
export const L3 = {
  id: "parents",
  name: ["Choose parents", "اختر الآباء"],
  async run(g) {
    const S = g.stage;
    const port = S.camera.aspect < 1.15;
    await g.watch(async () => {
      const pos = port ? grid(3, 3, 5.6, 0, 0, 3.4) : grid(3, 1, 0, 4.1, -5.4, 0);
      const bs = IND.map((rows, i) => { const b = new Board(S, rows, { names: false }); b.group.position.set(pos[i].x, pos[i].y, 0); return b; });
      const z = port ? zone(g, 0, -3.6, 11.4, 4.4, ["Parents", "الآباء"], true) : zone(g, 5.8, 0.3, 7.6, 8.8, ["Parents", "الآباء"]);
      frameAll(g, [...bs, z.rect()]);
      const tags = bs.map((b, i) => nameTag(g, b, [`Individual ${i + 1}`, `الفرد ${i + 1}`]));
      await g.say(["Start with many guesses", "ابدأ بتخمينات كثيرة"], ["The algorithm keeps a group of alignments, called a <b>population</b>. The paper uses 100. Here are 3.", "تحتفظ الخوارزمية بمجموعة ترتيبات اسمها <b>المجتمع</b>. البحث يستعمل 100، وهنا 3."], { next: true });
      const pills = bs.map((b) => fitPill(g, b, null));
      tags.forEach((t) => t.remove());
      for (let i = 0; i < 3; i++) { await g.sleep(500); pills[i].show(ga.fitness(IND[i])); }
      await g.say(["Score each one", "قيّم كل واحد"], ["They score <b class=\"pos\">13</b>, <b class=\"pos\">7</b> and <b class=\"neg\">\u22121</b>.", "الدرجات: <b class=\"pos\">13</b> و<b class=\"pos\">7</b> و<b class=\"neg\">\u22121</b>."], { next: true });
      bs[2].setStateRule(() => "dim");
      const slot = port ? [{ x: -2.9, y: -3.6 }, { x: 2.9, y: -3.6 }] : [{ x: 5.8, y: 2.4 }, { x: 5.8, y: -1.8 }];
      await Promise.all([0, 1].map((i) => S.tween(bs[i].group, { x: slot[i].x, y: slot[i].y }, 800, ease.inout)));
      await g.say(["The best become parents", "الأفضل يصبحون آباء"], ["The top <b>60%</b> are kept. Here that is two of three.", "يبقى أفضل <b>60%</b>، أي اثنان من ثلاثة هنا."], { next: true, last: true });
    });

    // ----- your turn -----
    const pool = shuffle(distinctIndividuals(4, 21, EX, 5, -40), 5);
    const best2 = pool.slice().sort((a, b) => b.f - a.f).slice(0, 2).map((p) => p.rows.join("|"));
    const pos = port ? grid(4, 2, 5.8, 4.4, 0, 3.4) : grid(4, 2, 6.8, 4.3, -5.2, 0);
    const z = port ? zone(g, 0, -4.2, 10.4, 4.6, ["Parents", "الآباء"], true) : zone(g, 6.6, 0, 6.6, 9.4, ["Parents", "الآباء"]);
    const slots = port ? [{ x: -2.7, y: -4.2 }, { x: 2.7, y: -4.2 }] : [{ x: 6.6, y: 2.3 }, { x: 6.6, y: -2.3 }];
    const inZone = [null, null];
    const boards = pool.map((p, i) => {
      const b = new Board(S, p.rows, {
        names: false,
        drag: {
          start: (bd) => { const k = inZone.indexOf(bd); if (k >= 0) inZone[k] = null; reveal(bd); },
          move: (bd) => z.hot(z.has(bd.group.position)),
          drop: (bd, moved) => { z.hot(false); place(bd); },
          click: (bd) => reveal(bd),
        },
      });
      b.group.position.set(pos[i].x, pos[i].y, 0);
      b.home.copy(b.group.position);
      b.fit = p.f;
      b.pill = fitPill(g, b, null);
      return b;
    });
    frameAll(g, [...boards, z.rect()]);
    let wrong = 0;
    const reveal = (bd) => { if (!bd.shown) { bd.shown = true; bd.pill.show(bd.fit); } };
    const home = (bd) => S.tween(bd.group, { x: bd.home.x, y: bd.home.y }, 350, ease.out);
    const place = (bd) => {
      if (!z.has(bd.group.position)) return home(bd);
      const free = inZone.indexOf(null);
      if (free < 0) { g.bad(["The box is full. Move one out first.", "الصندوق ممتلئ. أخرج واحداً أولاً."]); return home(bd); }
      inZone[free] = bd;
      S.tween(bd.group, { x: slots[free].x, y: slots[free].y }, 300, ease.out);
      if (inZone.every(Boolean)) check();
    };
    const check = () => {
      const keys = inZone.map((b) => b.rows.join("|"));
      if (keys.every((k) => best2.includes(k))) {
        boards.forEach((b) => reveal(b));
        g.win(g.rate(wrong, [0, 1], ["mistakes", "أخطاء"]), ["The two highest scores, <b>" + inZone.map((b) => signed(b.fit)).sort().reverse().join("</b> and <b>") + "</b>, become the parents.", "أعلى درجتين <b>" + inZone.map((b) => signed(b.fit)).sort().reverse().join("</b> و<b>") + "</b> أصبحتا الأبوين."]);
      } else {
        wrong++;
        const low = inZone.reduce((a, b) => (a.fit < b.fit ? a : b));
        const worst = best2.includes(low.rows.join("|")) ? inZone.find((b) => !best2.includes(b.rows.join("|"))) : low;
        const k = inZone.indexOf(worst);
        inZone[k] = null;
        reveal(worst);
        home(worst);
        g.bad([`<b>${signed(worst.fit)}</b> is not one of the two best.`, `<b>${signed(worst.fit)}</b> ليست من أفضل اثنتين.`]);
      }
    };
    g.you(["Choose the two best parents", "اختر أفضل أبوين"], ["Tap a board to see its score. Drag the best two into the box.", "المس لوحة لترى درجتها، ثم اسحب أفضل اثنتين إلى الصندوق."]);
    g.starRule([0, 1], ["mistakes", "أخطاء"]);
    g.hint(() => {
      boards.forEach(reveal);
      const top = boards.filter((b) => best2.includes(b.rows.join("|")));
      top.forEach((b) => b.setStateRule(() => "pick"));
      g.setText(["Drag the two blue boards into the box.", "اسحب اللوحتين الزرقاوين إلى الصندوق."]);
    });
  },
};

// ======================================================================================
// 4. Crossover
// ======================================================================================
export const L4 = {
  id: "cross",
  name: ["Crossover", "التزاوج"],
  async run(g) {
    const S = g.stage;
    const P = [IND[0], IND[1]];
    const SC = 0.9;
    const mk = (rows, x, y, name) => {
      const b = new Board(S, rows, { names: false });
      b.group.scale.setScalar(SC);
      b.group.position.set(x, y, 0);
      b.fp = fitPill(g, b, ga.fitness(rows), name ? { name } : {});
      return b;
    };
    const ty = (b) => b.height * SC;
    const KID = [[0, 0], [0, 0]];
    const port = S.camera.aspect < 1.15 || S.w < 560;
    // phones need the columns closer together so the boards stay as large as possible
    const xP = port ? -3.5 : -6.2, xC = port ? 3.5 : 6.2, yT = 2.5, yB = -2.5, cT = 2.5, cB = -2.5;
    const kidBox = (w) => ({ x0: xC - (port ? 2.8 : w), x1: xC + (port ? 2.8 : w), y0: yB - 2, y1: yT + 2 });

    // a draggable cut over both parents. mode "I" cuts columns, mode "II" cuts between rows.
    function gizmo(parents, onCut) {
      const g3 = new THREE.Group();
      S.add(g3);
      const mat = themed(new THREE.MeshBasicMaterial(), "blue");
      let mode = "I", cut = 2, lines = [], handle = null;
      const W = parents[0].W, H = parents[0].H, pitch = PITCH * SC;
      const build = () => {
        lines.forEach((l) => g3.remove(l));
        lines = parents.map((p) => {
          const m = new THREE.Mesh(mode === "I" ? new THREE.BoxGeometry(0.07, p.height * SC + 0.5, 0.06) : new THREE.BoxGeometry(p.width * SC + 0.5, 0.07, 0.06), mat);
          g3.add(m);
          return m;
        });
        if (!handle) {
          handle = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), themed(new THREE.MeshStandardMaterial({ roughness: 0.5 }), "blue"));
          g3.add(handle);
          S.interactive(handle, {
            down: () => {},
            move: (p) => {
              const q = parents[0].group.position;
              const nc = mode === "I" ? Math.round((p.x - q.x) / pitch + W / 2) : Math.round((q.y - p.y) / pitch + H / 2);
              const c = Math.max(1, Math.min(mode === "I" ? W - 1 : H - 1, nc));
              if (c !== cut) { cut = c; place(); onCut(mode, cut, true); }
            },
          });
        }
        place();
      };
      const place = () => {
        parents.forEach((p, i) => {
          const q = p.group.position;
          if (mode === "I") lines[i].position.set(q.x + (cut - W / 2) * pitch, q.y, 0.3);
          else lines[i].position.set(q.x, q.y + (H / 2 - cut) * pitch, 0.3);
        });
        const q = parents[0].group.position, ql = parents[parents.length - 1];
        handle.position.set(mode === "I" ? q.x + (cut - W / 2) * pitch : q.x + (parents[0].width * SC) / 2 + 0.75, mode === "I" ? ql.group.position.y - (ql.height * SC) / 2 - 0.7 : q.y + (H / 2 - cut) * pitch, 0.3);
      };
      return { set(m, c) { mode = m; cut = c; build(); onCut(mode, cut, false); }, get mode() { return mode; }, get cut() { return cut; }, destroy() { S.remove(g3); } };
    }
    const kids = (mode, cut) => (mode === "I" ? ga.crossoverI(P[0], P[1], cut) : ga.crossoverII(P[0], P[1], cut));

    await g.watch(async () => {
      const pa = mk(P[0], xP, yT, ["Parent 1", "الأب 1"]);
      const pb = mk(P[1], xP, yB, ["Parent 2", "الأب 2"]);
      frameAll(g, [pa, pb, kidBox(3)]);
      g.hudSet([{ label: ["Random number", "الرقم العشوائي"], value: "0.66" }, { label: ["Crossover rate", "نسبة التزاوج"], value: "0.8", sm: true }]);
      await g.say(["Will they mate?", "هل يتزاوجان؟"], ["Pick a random number. If it is <b>0.8</b> or less, the parents mate. This one is 0.66, so they do.", "نسحب رقماً عشوائياً. إذا كان <b>0.8</b> أو أقل يتزاوج الأبوان. الرقم 0.66، إذن يتزاوجان."], { next: true });
      const gz = gizmo([pa, pb], () => {});
      gz.set("I", 2);
      await g.say(["Way 1: cut the columns", "الطريقة 1: اقطع الأعمدة"], ["Cut both parents at the same place, then swap the right sides.", "اقطع الأبوين في المكان نفسه، ثم بدّل الجهة اليمنى."], { next: true });
      const [c1, c2] = kids("I", 2);
      const kA = mk(c1, xC, cT, ["Child 1", "الابن 1"]);
      const kB = mk(c2, xC, cB, ["Child 2", "الابن 2"]);
      for (const k of [kA, kB]) { k.group.scale.setScalar(0.05); S.tween(k.group, { s: SC }, 500, ease.back); }
      gz.destroy();
      await g.say(["Two children", "ابنان"], ["They score <b class=\"pos\">7</b> and <b class=\"pos\">13</b>. The best parent also has 13, so nothing improved yet.", "درجتاهما <b class=\"pos\">7</b> و<b class=\"pos\">13</b>. أفضل أب درجته 13 أيضاً، فلا تحسّن بعد."], { next: true });
      const g2 = gizmo([pa, pb], () => {});
      g2.set("II", 2);
      await g.say(["Way 2: cut between rows", "الطريقة 2: اقطع بين الصفوف"], ["Now whole rows are swapped.", "هنا تتبدّل صفوف كاملة."], { next: true, last: true });
    });

    // ----- your turn -----
    const pa = mk(P[0], xP, yT, ["Parent 1", "الأب 1"]);
    const pb = mk(P[1], xP, yB, ["Parent 2", "الأب 2"]);
    const kA = mk(P[0], xC, cT, ["Child 1", "الابن 1"]);
    const kB = mk(P[1], xC, cB, ["Child 2", "الابن 2"]);
    frameAll(g, [pa, pb, kidBox(3.4)]);
    const BEST = 14;
    let tries = 0, done = false;
    const upd = (mode, cut, moved) => {
      if (moved) tries++;
      const [c1, c2] = kids(mode, cut);
      const f1 = ga.fitness(c1), f2 = ga.fitness(c2);
      kA.setRows(c1); kB.setRows(c2);
      kA.fp.show(f1); kB.fp.show(f2);
      const best = Math.max(f1, f2);
      g.goalValue(best);
      g.hudValue(0, signed(best), sign(best));
      if (best >= BEST && !done) {
        done = true;
        g.win(g.rate(tries, [8, 16], ["cut moves", "حركات قطع"]), [`A child scores <b class="pos">${signed(best)}</b>, better than both parents (13 and 7). It joined the good parts of each.`, `حصل ابن على <b class="pos">${signed(best)}</b>، أفضل من الأبوين (13 و7). جمع الأجزاء الجيدة من كل أب.`]);
      }
    };
    const gz = gizmo([pa, pb], upd);
    g.you(["Make a child that beats 13", "أنجب ابناً يتجاوز 13"], ["Drag the blue handle, or change the kind of cut.", "اسحب المقبض الأزرق أو غيّر نوع القطع."]);
    g.goal(["Best child", "أفضل ابن"], 7, BEST, signed);
    g.starRule([8, 16], ["cut moves", "حركات قطع"]);
    g.hudSet([{ label: ["Best child", "أفضل ابن"], value: signed(13), cls: "pos" }]);
    g.controls(`<button class="chip on" data-m="I">${bi("Cut the columns", "اقطع الأعمدة")}</button><button class="chip" data-m="II">${bi("Cut between rows", "اقطع بين الصفوف")}</button>`);
    g.el.ctl.onclick = (e) => {
      const m = e.target.closest("[data-m]");
      if (!m) return;
      g.el.ctl.querySelectorAll("[data-m]").forEach((x) => x.classList.toggle("on", x === m));
      tries++;
      gz.set(m.dataset.m, 2);
    };
    gz.set("I", 2);
    g.hint(() => { g.el.ctl.querySelector('[data-m="II"]').classList.add("pulse"); g.setText(["Press <b>Cut between rows</b>, then try both places.", "اضغط <b>اقطع بين الصفوف</b> ثم جرّب الموضعين."]); });
  },
};
