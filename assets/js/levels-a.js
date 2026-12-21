// Levels 1-4: line things up, score an alignment, choose parents, cross them over.
import * as ga from "./ga.js";
import { Board, THREE, signed, sign, ease, PITCH } from "./board3d.js";
import { bi } from "./i18n.js";
import { suggestMove, EX, IND, frameAll, fitPill, nameTag, inspectHtml, zone, grid, distinctIndividuals, shuffle } from "./kit.js";

const starsBy = (g, great, good) => Math.max(1, (great ? 3 : good ? 2 : 1) - (g.hints > 0 ? 1 : 0));

// Show the next useful move on a sliding board: the letter glows and its destination slot lights up.
const slideHint = (g, b, score, names = ["S1", "S2", "S3"]) => {
  const m = suggestMove(b.rows, score);
  if (!m) { g.setText(["Nothing nearby helps. Press the reset arrow or replay, then try a different first move.", "لا يوجد ما يفيد قريباً. أعد المحاولة وجرّب حركة أولى مختلفة."]); return; }
  b.hintMove = m;
  b.select(null);
  const ch = b.rows[m.r][m.c], n = Math.abs(m.to - m.c), right = m.to > m.c;
  g.setText([`Slide the glowing <b>${ch}</b> in <b>${names[m.r]}</b> ${n} step${n > 1 ? "s" : ""} to the <b>${right ? "right" : "left"}</b>, into the lit slot.`, `أزلق الحرف المتوهج <b>${ch}</b> في <b>${names[m.r]}</b> ${n === 1 ? "خطوة" : n + " خطوات"} نحو <b>${right ? "اليمين" : "اليسار"}</b>، إلى الخانة المضاءة.`]);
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
      await g.say(["Three proteins, one problem", "ثلاثة بروتينات ومشكلة واحدة"], ["Each row is a protein written as letters. They have different lengths and nothing lines up. <b>S1, S2, S3</b> are just their names.", "كل صف بروتين مكتوب بحروف. أطوالها مختلفة ولا شيء فيها متراصّ. <b>S1 وS2 وS3</b> مجرد أسماء لها."], { next: true });
      b.setStateRule((r, c, ch) => (ch === "-" && c < 6 ? "gaphot" : null));
      await g.say(["We may only slide letters into gaps", "نستطيع فقط إزلاق الحروف إلى الفراغات"], ["When two proteins have the same letter in the same column, evolution probably kept it. We can't change letters or reorder them. We can only slide them into the dashed slots, called <b>gaps</b>.", "إذا كان لبروتينين الحرف نفسه في العمود نفسه فغالباً حافظ عليه التطور. لا نستطيع تغيير الحروف ولا ترتيبها، فقط نُزلقها إلى الخانات المتقطعة وتُسمّى <b>فراغات</b>."], { next: true });
      b.setStateRule(rule);
      g.say(["Watch: slide letters to line them up", "شاهد: نُزلق الحروف لنرتّبها"], ["Columns turn <b>green</b> when every row has the same letter there.", "يصبح العمود <b>أخضر</b> عندما يحمل كل صف الحرف نفسه فيه."]);
      for (const [r, c, to] of [[1, 3, 4], [1, 2, 3], [2, 3, 4], [2, 2, 3], [2, 1, 2]]) { await g.sleep(650); b.moveLetter(r, c, to); }
      await g.sleep(500);
      await g.say(["That is an alignment", "هذا هو المحاذاة"], ["Three columns now agree: K, H and E. Making the letters of several proteins line up like this is called <b>multiple sequence alignment</b>.", "اتفقت الآن ثلاثة أعمدة: K وH وE. ترتيب حروف عدة بروتينات بهذه الطريقة يُسمّى <b>المحاذاة المتعددة للتسلسلات</b>."], { next: true, last: true });
    });

    // ----- your turn -----
    const b = new Board(S, ROWS, { slide: true });
    b.setStateRule(rule);
    frameAll(g, [b]);
    g.you(["Now you: make three green columns", "الآن دورك: اصنع ثلاثة أعمدة خضراء"], ["Drag a letter sideways into a gap. Letters can't jump over each other.", "اسحب حرفاً جانباً إلى فراغ. لا تستطيع الحروف القفز فوق بعضها."]);
    g.goal(["Green columns", "الأعمدة الخضراء"], 0, 3);
    g.starRule([6, 10], ["moves", "حركات"]);
    g.keyFns.push((e) => { if (e.key === "ArrowLeft") b.nudge(-1); if (e.key === "ArrowRight") b.nudge(1); });
    g.hudSet([{ label: ["Moves", "الحركات"], value: "0", sm: true }]);
    b.onMove = () => {
      g.moves++;
      g.hudValue(0, String(g.moves));
      const n = hits(b);
      g.goalValue(n);
      if (n >= 3) g.win(g.rate(g.moves, [6, 10], ["moves", "حركات"]), ["K, H and E now share a column in every row. Next question: when two alignments both work, which one is <b>better</b>?", "اشتركت K وH وE في عمود واحد عند كل الصفوف. السؤال التالي: إذا نجح ترتيبان، فأيهما <b>أفضل</b>؟"]);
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
      await g.say(["Matching is not the whole story", "التطابق ليس كل الحكاية"], ["Some matches are better than others. Biologists give every pair of letters a score from the <b>PAM250</b> table: pairs that evolution swaps often score higher. A column's score is the sum of <b>every pair</b> in it.", "بعض التطابقات أفضل من غيرها. يعطي علماء الأحياء كل زوج من الحروف درجة من جدول <b>PAM250</b>: الأزواج التي يبدّلها التطور كثيراً تأخذ درجة أعلى. ودرجة العمود هي مجموع <b>كل الأزواج</b> فيه."], { next: true });
      const showCol = (c) => { b.setStateRule((r, cc) => (cc === c ? "pick" : null)); g.inspect(inspectHtml(b, c)); };
      showCol(0);
      await g.say(["One column: add up its pairs", "عمود واحد: اجمع أزواجه"], ["Column 1 has three pairs: S1\u00B7S2, S1\u00B7S3 and S2\u00B7S3. A against A scores +2 each time, so the column is worth <b class=\"pos\">+6</b>.", "في العمود الأول ثلاثة أزواج: S1\u00B7S2 وS1\u00B7S3 وS2\u00B7S3. كل A مقابل A تساوي +2، فيساوي العمود <b class=\"pos\">+6</b>."], { next: true });
      showCol(3);
      await g.say(["Gaps cost points", "الفراغات تكلّف نقاطاً"], ["A letter facing a gap costs <b>\u22122</b>, a gap facing a letter <b>\u22123</b>, two gaps <b>\u22121</b>. This column has two gaps and a letter, so it is worth <b class=\"neg\">\u22127</b>.", "حرف يقابل فراغاً يكلّف <b>\u22122</b>، وفراغ يقابل حرفاً <b>\u22123</b>، وفراغان <b>\u22121</b>. في هذا العمود فراغان وحرف، فيساوي <b class=\"neg\">\u22127</b>."], { next: true });
      g.inspect(null);
      b.setStateRule(null);
      b.opt.scores = true;
      b.drawScores();
      g.hudSet([{ label: ["Fitness", "اللياقة"], value: signed(total(b)), cls: "pos" }]);
      await g.say(["Add every column: that is the fitness", "اجمع كل الأعمدة: هذه هي اللياقة"], ["The totals under the board add up to <b>13</b>. This number is called the alignment's <b>fitness</b>. Higher is better, and the whole algorithm exists to push it up.", "مجاميع الأعمدة تحت اللوحة تساوي <b>13</b>. هذا الرقم هو <b>لياقة</b> المحاذاة. الأعلى أفضل، وكل الخوارزمية موجودة لرفعه."], { next: true, last: true });
    });

    // ----- your turn -----
    const START = ["AGCT---", "--AGRT-", "ACRT---"];
    const b = new Board(S, START, { slide: true, scores: true });
    frameAll(g, [b]);
    const TARGET = 15, BEST = 23;
    g.you(["Raise the fitness to 15 or more", "ارفع اللياقة إلى 15 أو أكثر"], ["Slide the letters so that similar letters share columns and gaps cost little. Tap a letter to see how its column is scored.", "أزلق الحروف بحيث تتشارك المتشابهة في الأعمدة وتقلّ كلفة الفراغات. المس أي حرف لترى كيف يُحسب عموده."]);
    g.goal(["Fitness", "اللياقة"], total(b), TARGET, signed);
    g.starRule([BEST, 20], ["fitness", "اللياقة"], { high: true });
    g.keyFns.push((e) => { if (e.key === "ArrowLeft") b.nudge(-1); if (e.key === "ArrowRight") b.nudge(1); });
    const upd = () => {
      const f = total(b);
      g.hudValue(0, signed(f), sign(f));
      g.goalValue(f);
      g.actions(f >= TARGET ? [{ label: ["Lock it in", "ثبّت النتيجة"], kind: "primary", fn: () => { g.win(g.rate(f, [BEST, 20], ["fitness", "اللياقة"], { high: true }), [`You reached <b>${signed(f)}</b>. ${f >= BEST ? "That is the best score possible for these three proteins." : "You can still replay for more, the best possible here is " + BEST + "."}`, `وصلت إلى <b>${signed(f)}</b>. ${f >= BEST ? "وهذه أعلى درجة ممكنة لهذه البروتينات الثلاثة." : "يمكنك الإعادة لتحقيق أكثر، فأعلى درجة ممكنة هنا " + BEST + "."}`]); } }] : []);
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
      const z = port ? zone(g, 0, -3.6, 11.4, 4.4, ["PARENTS", "الآباء"], true) : zone(g, 5.8, 0.3, 7.6, 8.8, ["PARENTS", "الآباء"]);
      frameAll(g, [...bs, z.rect()]);
      const tags = bs.map((b, i) => nameTag(g, b, [`Individual ${i + 1}`, `الفرد ${i + 1}`], 0.58));
      await g.say(["Not one alignment: a population", "ليس ترتيباً واحداً بل مجتمع"], ["The algorithm never polishes a single answer. It keeps a <b>population</b> of different guesses (the paper uses 100, here are 3) and lets the better ones have children.", "لا تحسّن الخوارزمية إجابة واحدة، بل تحتفظ بـ<b>مجتمع</b> من التخمينات المختلفة (البحث يستعمل 100، وهنا 3) وتترك الأفضل منها ينجب أبناء."], { next: true });
      const pills = bs.map((b) => fitPill(g, b, null));
      tags.forEach((t) => t.remove());
      for (let i = 0; i < 3; i++) { await g.sleep(500); pills[i].show(ga.fitness(IND[i])); }
      await g.say(["Score every individual", "قيّم كل فرد"], ["Use the rule from the last level. Individual 1 scores <b class=\"pos\">13</b>, Individual 2 scores <b class=\"pos\">7</b> and Individual 3 scores <b class=\"neg\">\u22121</b>.", "استعمل القاعدة من المستوى السابق. الفرد 1 يحصل على <b class=\"pos\">13</b> والفرد 2 على <b class=\"pos\">7</b> والفرد 3 على <b class=\"neg\">\u22121</b>."], { next: true });
      bs[2].setStateRule(() => "dim");
      const slot = port ? [{ x: -2.9, y: -3.6 }, { x: 2.9, y: -3.6 }] : [{ x: 5.8, y: 2.4 }, { x: 5.8, y: -1.8 }];
      await Promise.all([0, 1].map((i) => S.tween(bs[i].group, { x: slot[i].x, y: slot[i].y }, 800, ease.inout)));
      await g.say(["The best become parents", "الأفضل يصبحون آباء"], ["The paper keeps the best <b>60%</b> of the population as parents. For three individuals that is two: the highest scores move into the box.", "يحتفظ البحث بأفضل <b>60%</b> من المجتمع كآباء. ومن ثلاثة أفراد هذا يعني اثنين: أعلى الدرجات تنتقل إلى الصندوق."], { next: true, last: true });
    });

    // ----- your turn -----
    const pool = shuffle(distinctIndividuals(4, 21, EX, 5, -40), 5);
    const best2 = pool.slice().sort((a, b) => b.f - a.f).slice(0, 2).map((p) => p.rows.join("|"));
    const pos = port ? grid(4, 2, 5.8, 4.4, 0, 3.4) : grid(4, 2, 6.8, 4.3, -5.2, 0);
    const z = port ? zone(g, 0, -4.2, 10.4, 4.6, ["PARENTS (60% OF 4 = 2)", "الآباء (60% من 4 = 2)"], true) : zone(g, 6.6, 0, 6.6, 9.4, ["PARENTS (60% OF 4 = 2)", "الآباء (60% من 4 = 2)"]);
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
      if (free < 0) { g.bad(["The box is full: 60% of 4 is 2 parents. Move one out first.", "الصندوق ممتلئ: 60% من 4 تساوي أبوين. أخرج واحداً أولاً."]); return home(bd); }
      inZone[free] = bd;
      S.tween(bd.group, { x: slots[free].x, y: slots[free].y }, 300, ease.out);
      if (inZone.every(Boolean)) check();
    };
    const check = () => {
      const keys = inZone.map((b) => b.rows.join("|"));
      if (keys.every((k) => best2.includes(k))) {
        boards.forEach((b) => reveal(b));
        g.win(g.rate(wrong, [0, 1], ["wrong drops", "إسقاطات خاطئة"]), ["Right: the two highest fitness values, <b>" + inZone.map((b) => signed(b.fit)).sort().reverse().join("</b> and <b>") + "</b>, became parents. The others stay out of the mating pool.", "صحيح: أعلى لياقتين وهما <b>" + inZone.map((b) => signed(b.fit)).sort().reverse().join("</b> و<b>") + "</b> أصبحتا الأبوين. والباقي لا يدخل مجموعة التزاوج."]);
      } else {
        wrong++;
        const low = inZone.reduce((a, b) => (a.fit < b.fit ? a : b));
        const worst = best2.includes(low.rows.join("|")) ? inZone.find((b) => !best2.includes(b.rows.join("|"))) : low;
        const k = inZone.indexOf(worst);
        inZone[k] = null;
        reveal(worst);
        home(worst);
        g.bad([`<b>${signed(worst.fit)}</b> is not among the two best. Compare the scores and try another.`, `<b>${signed(worst.fit)}</b> ليست من أفضل اثنين. قارن الدرجات وجرّب غيرها.`]);
      }
    };
    g.you(["Fill the PARENTS box with the two best", "املأ صندوق الآباء بأفضل اثنين"], ["Tap an individual to score it, then drag the two highest-scoring ones into the box.", "المس أي فرد لتعرف درجته، ثم اسحب صاحبي أعلى درجتين إلى الصندوق."]);
    g.starRule([0, 1], ["wrong drops", "إسقاطات خاطئة"]);
    g.hint(() => {
      boards.forEach(reveal);
      const top = boards.filter((b) => best2.includes(b.rows.join("|")));
      top.forEach((b) => b.setStateRule(() => "pick"));
      g.setText(["Every score is showing now. The two highlighted boards have the highest numbers: drag them into the box.", "ظهرت كل الدرجات. اللوحتان المضيئتان أعلى رقمين: اسحبهما إلى الصندوق."]);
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
    const port = S.camera.aspect < 1.15;
    // phones need the columns closer together so the boards stay as large as possible
    const xP = port ? -3.5 : -6.2, xC = port ? 3.5 : 6.2, yT = 2.5, yB = -2.5, cT = 2.5, cB = -2.5;
    const kidBox = (w) => ({ x0: xC - (port ? 2.8 : w), x1: xC + (port ? 2.8 : w), y0: yB - 2, y1: yT + 2 });

    // a draggable cut over both parents. mode "I" cuts columns, mode "II" cuts between rows.
    function gizmo(parents, onCut) {
      const g3 = new THREE.Group();
      S.add(g3);
      const mat = new THREE.MeshBasicMaterial({ color: 0x52a8ff });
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
          handle = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), new THREE.MeshStandardMaterial({ color: 0x52a8ff, emissive: 0x1a4a7a, roughness: 0.4 }));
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
      g.hudSet([{ label: ["Random roll", "الرقم العشوائي"], value: "0.66" }, { label: ["Crossover rate", "نسبة التزاوج"], value: "0.8", sm: true }]);
      await g.say(["Parents mix", "الآباء يمتزجون"], ["Each pair of parents rolls a random number between 0 and 1. If it is at most the <b>crossover rate, 0.8</b>, they mate; otherwise they pass on unchanged. The roll is 0.66, so they mate.", "يسحب كل زوج من الأبوين رقماً عشوائياً بين 0 و1. إذا كان أقل من <b>نسبة التزاوج 0.8</b> أو يساويها فإنهما يتزاوجان، وإلا يمرّان دون تغيير. الرقم 0.66 إذن يتزاوجان."], { next: true });
      const gz = gizmo([pa, pb], () => {});
      gz.set("I", 2);
      await g.say(["Operator I: cut and swap the tails", "العامل الأول: اقطع وبدّل الذيلين"], ["Cut both parents at the same column and swap everything to the right of the cut. The two children each keep a piece of both parents.", "اقطع الأبوين عند العمود نفسه وبدّل كل ما على يمين القطع. يحتفظ كل من الابنين بجزء من كل أب."], { next: true });
      const [c1, c2] = kids("I", 2);
      const kA = mk(c1, xC, cT, ["Child 1", "الابن 1"]);
      const kB = mk(c2, xC, cB, ["Child 2", "الابن 2"]);
      for (const k of [kA, kB]) { k.group.scale.setScalar(0.05); S.tween(k.group, { s: SC }, 500, ease.back); }
      gz.destroy();
      await g.say(["Two children: 7 and 13", "ابنان: 7 و13"], ["The left part comes from one parent and the right part from the other. One child scores <b class=\"pos\">7</b>, the other <b class=\"pos\">13</b>. Neither beats the best parent yet.", "الجزء الأيسر من أب والأيمن من الآخر. أحد الابنين يحصل على <b class=\"pos\">7</b> والآخر على <b class=\"pos\">13</b>. لم يتفوق أي منهما على أفضل أب بعد."], { next: true });
      const g2 = gizmo([pa, pb], () => {});
      g2.set("II", 2);
      await g.say(["Operator II: swap whole sequences", "العامل الثاني: تبديل تسلسلات كاملة"], ["The second operator cuts <b>between rows</b> and swaps the sequences below the cut. There are two ways to cut. Which one gives better children? You will find out.", "العامل الثاني يقطع <b>بين الصفوف</b> ويبدّل التسلسلات تحت القطع. فهناك طريقتان للقطع. أيهما تعطي أبناء أفضل؟ ستكتشف ذلك بنفسك."], { next: true, last: true });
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
        g.win(g.rate(tries, [8, 16], ["cut moves", "حركات قطع"]), [`A child scores <b class="pos">${signed(best)}</b>, better than both parents (13 and 7). Crossover can combine good pieces into something neither parent had.`, `حصل ابن على <b class="pos">${signed(best)}</b>، أفضل من الأبوين (13 و7). يستطيع التزاوج جمع القطع الجيدة في شيء لم يكن عند أي منهما.`]);
      }
    };
    const gz = gizmo([pa, pb], upd);
    g.you(["Breed a child better than both parents", "أنجب ابناً أفضل من الأبوين"], ["Drag the blue handle to move the cut, or switch the operator. Watch the children's fitness change. The best parent scores 13.", "اسحب المقبض الأزرق لتحريك القطع، أو بدّل العامل. راقب لياقة الابنين. أفضل أب يحصل على 13."]);
    g.goal(["Best child", "أفضل ابن"], 7, BEST, signed);
    g.starRule([8, 16], ["cut moves", "حركات قطع"]);
    g.hudSet([{ label: ["Best child", "أفضل ابن"], value: signed(13), cls: "pos" }]);
    g.controls(`<button class="chip on" data-m="I">${bi("Cut across columns", "قطع عبر الأعمدة")} <bdi>I</bdi></button><button class="chip" data-m="II">${bi("Cut between rows", "قطع بين الصفوف")} <bdi>II</bdi></button>`);
    g.el.ctl.onclick = (e) => {
      const m = e.target.closest("[data-m]");
      if (!m) return;
      g.el.ctl.querySelectorAll("[data-m]").forEach((x) => x.classList.toggle("on", x === m));
      tries++;
      gz.set(m.dataset.m, 2);
    };
    gz.set("I", 2);
    g.hint(() => { g.el.ctl.querySelector('[data-m="II"]').classList.add("pulse"); g.setText(["Cutting across columns can't beat 13 for these parents. Switch to <b>cut between rows</b> and try both cuts.", "القطع عبر الأعمدة لا يتجاوز 13 مع هذين الأبوين. انتقل إلى <b>القطع بين الصفوف</b> وجرّب الموضعين."]); });
  },
};
