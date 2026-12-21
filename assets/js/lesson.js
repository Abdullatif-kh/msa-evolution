// The guided lesson: nine short levels that walk the algorithm through one small example, with the
// 3D stage on one side and the explanation, the memory (population and stacks) and a question on the other.
import { Stage, Board, textSprite, scoreColor, signed, THREE } from "./three-kit.js";
import * as ga from "./ga.js";
import { t, ltr, esc, onLang } from "./i18n.js";

const SEQS = ["AGCT", "AGRT", "ACRT"];
const IND = [
  ["AGC-T", "AGR-T", "A-CRT"],
  ["AG-CT", "AG-RT", "A-CRT"],
  ["-AGCT", "-AGRT", "AC-RT"],
];
const FIT = IND.map(ga.fitness); // 13, 7, -1
const CHILD1 = ["AG-CT", "AG-RT", "A-CRT"];
const CHILD2 = ["AGC-T", "AGR-T", "A-CRT"];
const CHILD2_MUTATED = ["AGC-T", "AGR-T", "ARC-T"];
const MUT = [
  { kind: "exchange", rows: CHILD2_MUTATED, cells: [[2, 1], [2, 3]] },
  { kind: "reverse", rows: ["A-CGT", "AGR-T", "A-CRT"], cells: [[0, 1], [0, 2], [0, 3]] },
  { kind: "position", rows: ["AGC-T", "TGA-R", "A-CRT"], cells: [[1, 0], [1, 2], [1, 4]] },
  { kind: "inverse", rows: ["AGC-T", "AGR-T", "-ATRC"], cells: [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]] },
];
MUT.forEach((m) => (m.f = ga.fitness(m.rows)));
const MUT_NAME = {
  exchange: () => t("Exchange", "التبادل"),
  reverse: () => t("Reverse", "العكس"),
  position: () => t("Position", "الدوران"),
  inverse: () => t("Inverse", "المقلوب"),
};
const MUT_HOW = {
  exchange: () => t("swap two positions", "تبديل موضعين"),
  reverse: () => t("flip the letters between two positions", "عكس الحروف بين موضعين"),
  position: () => t("rotate three positions", "تدوير ثلاثة مواضع"),
  inverse: () => t("split in two and flip each half", "تقسيم لنصفين وعكس كل نصف"),
};
const NAMES = () => [t("Individual 1", "الفرد 1"), t("Individual 2", "الفرد 2"), t("Individual 3", "الفرد 3")];
const SHORT = () => [t("Ind 1", "فرد 1"), t("Ind 2", "فرد 2"), t("Ind 3", "فرد 3")];
const ROW_LABELS = ["S1", "S2", "S3"];
const FITNESS = () => t("fitness", "اللياقة");

const grid = (n, cols, px = 7.6, py = 5.8) => {
  const rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => ({
    x: ((i % cols) - (Math.min(cols, n) - 1) / 2) * px,
    y: -(Math.floor(i / cols) - (rows - 1) / 2) * py,
  }));
};

// ---- the levels -------------------------------------------------------------------------------
// Each tick is an async function that draws the stage for that moment. The runner replays all earlier
// ticks instantly when you jump back, so any tick can be shown on its own.
const LEVELS = [
  {
    title: () => t("The puzzle", "اللغز"),
    intro: () =>
      t(
        "Proteins are chains of letters (amino acids). Scientists line several chains up so that matching letters share a column, because that shows which parts evolution kept. To make them fit we may insert gaps (–). Finding the best places for the gaps is the puzzle.",
        "البروتينات سلاسل من الحروف (أحماض أمينية). يرتّب العلماء عدة سلاسل فوق بعضها بحيث تقع الحروف المتشابهة في عمود واحد، لأن هذا يكشف الأجزاء التي حافظ عليها التطور. ولكي تتطابق نضيف فراغات (–). وإيجاد أفضل أماكن للفراغات هو اللغز.",
      ),
    ticks: [
      async (c) => {
        c.say(t("Three short chains, S1 to S3. Nothing lines up yet: look at columns 2 and 3.", "ثلاث سلاسل قصيرة S1 إلى S3. لا شيء متطابق بعد: انظر إلى العمودين 2 و3."));
        c.board("raw", SEQS, { rowLabels: ROW_LABELS, label: [t("Input", "المدخلات")] });
        c.mem([{ label: t("Input sequences", "التسلسلات المدخلة"), items: SEQS.map((s, i) => ({ text: `S${i + 1} = ${ltr(s)}` })) }]);
        await c.fit(0);
      },
      async (c) => {
        c.say(t("Add one gap to each chain and the letters fall into place. This alignment scores 13.", "نضيف فراغًا واحدًا لكل سلسلة فتستقر الحروف في أماكنها. هذه المحاذاة نتيجتها 13."));
        const b = c.board("raw", IND[0], { rowLabels: ROW_LABELS, label: [t("Aligned", "بعد المحاذاة"), FITNESS() + " 13"] });
        IND[0].forEach((row, r) => [...row].forEach((ch, col) => ch === "-" && b.setTint(r, col, "a")));
        c.mem([{ label: t("Alignment", "المحاذاة"), items: IND[0].map((s, i) => ({ text: `S${i + 1} = ${ltr(s)}` })) }]);
        await c.fit(500);
      },
    ],
    quiz: () => ({
      q: t("Why do we insert gaps?", "لماذا نضيف الفراغات؟"),
      options: [t("To delete letters we do not like", "لحذف الحروف التي لا نريدها"), t("So similar letters share a column", "لكي تقع الحروف المتشابهة في عمود واحد"), t("To make the chains shorter", "لتقصير السلاسل")],
      answer: 1,
      why: t("A gap slides a chain along without changing its letters, so matching letters can meet in the same column.", "الفراغ يزحزح السلسلة دون تغيير حروفها، فتلتقي الحروف المتشابهة في العمود نفسه."),
    }),
  },
  {
    title: () => t("The scoreboard", "لوحة النتائج"),
    intro: () =>
      t(
        "A computer needs a number to say which alignment is better. Every column is scored by comparing each pair of letters in it. Letters that evolution swaps easily earn points (the PAM250 table); letters that rarely swap lose points; gaps cost points too.",
        "يحتاج الحاسوب إلى رقم يحدد أي محاذاة أفضل. نُقيّم كل عمود بمقارنة كل زوج من حروفه. الحروف التي يبدّلها التطور بسهولة تكسب نقاطًا (جدول PAM250)، والتي نادرًا ما تتبدل تخسر نقاطًا، والفراغات لها تكلفة أيضًا.",
      ),
    pair: true,
    ticks: [
      async (c) => c.pairBoard(),
      async (c) => {
        c.say(t("Gaps follow fixed rules: a letter facing a gap costs 2 or 3 (depending on the order), and two gaps cost 1.", "للفراغات قواعد ثابتة: حرف أمام فراغ يكلّف 2 أو 3 حسب الترتيب، وفراغان معًا يكلّفان 1."));
        c.clear();
        const specs = [["G", "-"], ["-", "G"], ["-", "-"]];
        const pos = grid(3, 3, 4.6);
        specs.forEach((p, i) => {
          const b = c.board("gap" + i, p, { x: pos[i].x, y: 0 });
          b.showPairs(0, [{ i: 0, j: 1, s: ga.pairScore(p[0], p[1]) }]);
        });
        c.mem([{ label: t("Gap rules", "قواعد الفراغ"), items: [{ text: t("letter, gap = −2", "حرف ثم فراغ = −2") }, { text: t("gap, letter = −3", "فراغ ثم حرف = −3") }, { text: t("gap, gap = −1", "فراغ ثم فراغ = −1") }] }]);
        await c.fit(500);
      },
    ],
    quiz: () => ({
      q: t("Which pair earns the most points?", "أي زوج يكسب أكثر نقاط؟"),
      options: ["A – A  (+2)", "C – C  (+12)", "G – G  (+5)"].map((s) => ltr(s)),
      answer: 1,
      why: t("Cysteine (C) almost never changes during evolution, so two matching Cs are worth a lot.", "السيستين (C) نادرًا ما يتغير عبر التطور، لذلك تطابق حرفين C له وزن كبير."),
    }),
  },
  {
    title: () => t("Step 1 · Start with random guesses", "الخطوة 1 · نبدأ بتخمينات عشوائية"),
    intro: () =>
      t(
        "Evolution needs a first generation. The longest chain has 4 letters and we allow 20% extra room, so every row becomes 1.2 × 4 ≈ 5 columns wide. Gaps are dropped in at random places until all rows are that long. The real algorithm makes 100 of these random alignments; our example makes 3.",
        "يحتاج التطور إلى جيل أول. أطول سلسلة فيها 4 حروف ونسمح بمساحة زائدة 20%، فيصبح عرض كل صف 1.2 × 4 ≈ 5 أعمدة. نرمي الفراغات في أماكن عشوائية حتى تتساوى الصفوف. الخوارزمية الحقيقية تصنع 100 محاذاة عشوائية، ومثالنا يصنع 3.",
      ),
    ticks: [
      async (c) => {
        c.say(t("Longest chain = 4 letters, so each row is 1.2 × 4 ≈ 5 columns wide. Each chain needs one gap.", "أطول سلسلة = 4 حروف، فعرض كل صف 1.2 × 4 ≈ 5 أعمدة. وتحتاج كل سلسلة إلى فراغ واحد."));
        c.board("raw", SEQS, { rowLabels: ROW_LABELS, label: [t("Input", "المدخلات")] });
        c.mem([{ label: t("Variables", "المتغيرات"), items: [{ text: "n<sub>max</sub> = 4" }, { text: `${t("width", "العرض")} = 1.2 × 4 ≈ 5` }, { text: `${t("population", "عدد الأفراد")} = 3` }] }, c.popGroup(0)]);
        await c.fit(0);
      },
      async (c) => individualBirth(c, 0),
      async (c) => individualBirth(c, 1),
      async (c) => individualBirth(c, 2),
    ],
    quiz: () => ({
      q: t("The longest chain has 10 letters. How wide is every row?", "أطول سلسلة فيها 10 حروف. كم عرض كل صف؟"),
      options: ["10", "12", "14"],
      answer: 1,
      why: t("1.2 × 10 = 12 columns: room for two gaps in the longest chain.", "1.2 × 10 = 12 عمودًا: مساحة لفراغين في أطول سلسلة."),
    }),
  },
  {
    title: () => t("Step 2 · Score everyone", "الخطوة 2 · نقيّم الجميع"),
    intro: () =>
      t(
        "Fitness is the sum of all column scores. In each column the computer compares every pair of letters (S1–S2, S1–S3, S2–S3), so three chains give three pairs per column.",
        "اللياقة (Fitness) هي مجموع نتائج الأعمدة. في كل عمود يقارن الحاسوب كل زوج من الحروف (S1–S2 وS1–S3 وS2–S3)، فتعطي ثلاث سلاسل ثلاثة أزواج في كل عمود.",
      ),
    ticks: [
      async (c) => {
        c.population(IND, { fit: [null, null, null] });
        c.say(t("Three random alignments. We score Individual 1 first, one column at a time.", "ثلاث محاذاات عشوائية. نقيّم الفرد 1 أولًا، عمودًا عمودًا."));
        c.mem([c.popGroup(3), c.fitGroup([null, null, null])]);
        await c.fit(0);
      },
      ...[0, 1, 2, 3, 4].map((col) => async (c) => {
        const b = c.population(IND, { focus: 0 });
        const totals = [];
        for (let k = 0; k <= col; k++) totals.push(ga.columnScore(IND[0], k).total);
        const { pairs, total } = ga.columnScore(IND[0], col);
        b.setTotals(totals.slice(0, col));
        b.highlightColumn(col);
        b.showPairs(col, pairs, total);
        for (let r = 0; r < 3; r++) b.setTint(r, col, total > 0 ? "g" : total < 0 ? "b" : "n");
        const running = totals.reduce((a, v) => a + v, 0);
        b.setLabel([NAMES()[0], t("running total", "المجموع الحالي") + " " + running]);
        c.say(t(`Column ${col + 1}: ${IND[0].map((r) => r[col]).join(" ")}. Its three pairs add up to ${signed(total)}.`, `العمود ${col + 1}: ${ltr(IND[0].map((r) => r[col]).join(" "))}. مجموع أزواجه الثلاثة ${ltr(signed(total))}.`));
        c.mem([c.popGroup(3), { label: t("Fitness so far", "اللياقة حتى الآن"), items: totals.map((v, k) => ({ text: `${t("col", "عمود")} ${k + 1}: ${ltr(signed(v))}`, tone: v > 0 ? "good" : v < 0 ? "bad" : "" })).concat([{ text: `Σ = ${ltr(running)}`, flash: true }]) }]);
        await c.fit(col === 0 ? 600 : 0);
      }),
      async (c) => {
        c.population(IND, { fit: FIT, totals: true });
        c.say(t("All three are scored: 13, 7 and −1. Higher is better.", "تم تقييم الثلاثة: 13 و7 و−1. الأعلى أفضل."));
        c.mem([c.popGroup(3), c.fitGroup(FIT)]);
        await c.fit(600);
      },
    ],
    quiz: () => ({
      q: t("Which column of Individual 1 scores worst?", "أي عمود في الفرد 1 له أسوأ نتيجة؟"),
      options: [t("Column 1 (A A A)", "العمود 1 (A A A)"), t("Column 4 (– – R)", "العمود 4 (– – R)"), t("Column 5 (T T T)", "العمود 5 (T T T)")],
      answer: 1,
      why: t("Two gaps facing each other and a gap facing R cost −1, −3 and −3: a total of −7.", "فراغان متقابلان وفراغ أمام R يكلّفون −1 و−3 و−3: المجموع −7."),
    }),
  },
  {
    title: () => t("Step 3 · Pick the parents", "الخطوة 3 · نختار الآباء"),
    intro: () =>
      t(
        "Sort the population from best to worst. The best individuals become parents, because good alignments are the most likely to pass on good columns. Everyone else waits.",
        "نرتّب الأفراد من الأفضل إلى الأسوأ. الأفضل يصبحون آباء، لأن المحاذاة الجيدة هي الأقدر على نقل الأعمدة الجيدة. والبقية ينتظرون.",
      ),
    ticks: [
      async (c) => {
        c.stackBoards();
        c.say(t("Sorted by fitness, best on top: 13, then 7, then −1. This sorted list is a stack of slabs.", "مرتبة حسب اللياقة والأفضل في الأعلى: 13 ثم 7 ثم −1. هذه القائمة المرتبة هي كومة من الألواح."));
        c.mem([c.popGroup(3, true), c.fitGroup(FIT)]);
        await c.fit(0);
      },
      async (c) => {
        c.stackBoards();
        c.boards.get("ind0").tintAll("p1");
        c.boards.get("ind1").tintAll("p2");
        c.boards.get("ind2").tintAll("x");
        c.say(t("The two best become Parent 1 and Parent 2. Individual 3 does not mate.", "أفضل اثنين يصبحان الأب 1 والأب 2. أما الفرد 3 فلا يتزاوج."));
        c.mem([{ label: t("Parents", "الآباء"), items: [{ text: `${t("Parent 1", "الأب 1")} = ${SHORT()[0]} (13)`, tone: "p1" }, { text: `${t("Parent 2", "الأب 2")} = ${SHORT()[1]} (7)`, tone: "p2" }] }, c.fitGroup(FIT)]);
        await c.fit(0);
      },
    ],
    quiz: () => ({
      q: t("Who is Parent 1?", "من هو الأب 1؟"),
      options: NAMES().map((n, i) => `${n} (${FIT[i]})`),
      answer: 0,
      why: t("Parent 1 is the fittest individual: fitness 13.", "الأب 1 هو الأكثر لياقة: لياقته 13."),
    }),
  },
  {
    title: () => t("Step 4 · Crossover: mixing the parents", "الخطوة 4 · التزاوج: خلط الآباء"),
    intro: () =>
      t(
        "Two parents swap pieces to make two children. First the computer rolls a number between 0 and 1. At or below 0.8 (the crossover probability) the parents mix; above it they pass on unchanged. Operator I cuts both alignments at one column and swaps the right-hand parts. Operator II cuts between rows and swaps the lower sequences.",
        "يتبادل الأبوان قطعًا ليصنعا طفلين. أولًا يرمي الحاسوب رقمًا بين 0 و1. إذا كان أقل من أو يساوي 0.8 (احتمال التزاوج) يختلط الأبوان، وإذا زاد عنه ينتقلان كما هما. المشغّل I يقطع المحاذاتين عند عمود واحد ويتبادل الجزأين الأيمنين، والمشغّل II يقطع بين الصفوف ويتبادل السلاسل السفلية.",
      ),
    ticks: [
      async (c) => {
        c.parents();
        c.gauge({ label: t("Crossover roll", "رمية التزاوج"), value: 0.66, limit: 0.8, apply: true, text: t("0.66 ≤ 0.8, so the parents mix", "0.66 ≤ 0.8، إذن يختلط الأبوان") });
        c.say(t("The roll is 0.66. It is at or below 0.8, so crossover happens.", "الرمية 0.66، وهي أقل من 0.8 أو تساويها، فيحدث التزاوج."));
        c.mem([c.rollGroup([{ k: t("roll", "الرمية"), v: "0.66" }, { k: t("limit", "الحد"), v: "0.8" }]), c.parentGroup()]);
        await c.fit(0);
      },
      async (c) => {
        c.parents();
        c.boards.get("p1").showCut("v", 2);
        c.boards.get("p2").showCut("v", 2);
        c.boards.get("p1").tintRange(0, 2, "p1");
        c.boards.get("p1").tintRange(2, 5, "x");
        c.boards.get("p2").tintRange(0, 2, "x");
        c.boards.get("p2").tintRange(2, 5, "p2");
        c.gauge({ label: t("Crossover roll", "رمية التزاوج"), value: 0.66, limit: 0.8, apply: true, text: t("Operator I chosen at random", "اختير المشغّل I عشوائيًا") });
        c.say(t("Operator I is picked at random, with a random cut after column 2. We keep the left of Parent 1 and the right of Parent 2.", "اختير المشغّل I عشوائيًا مع قطع عشوائي بعد العمود 2. نأخذ يسار الأب 1 ويمين الأب 2."));
        c.mem([c.rollGroup([{ k: t("operator", "المشغّل"), v: "I" }, { k: t("cut", "القطع"), v: t("after column 2", "بعد العمود 2") }]), c.parentGroup()]);
        await c.fit(0);
      },
      async (c) => {
        await crossoverScene(c);
        c.say(t("Left of Parent 1 + right of Parent 2 makes Child 1; the other swap makes Child 2. Here both parents start with the same two columns, so the children are the parents re-mixed. With 100 different parents, crossover builds genuinely new alignments.", "يسار الأب 1 + يمين الأب 2 يصنعان الطفل 1، والتبديل الآخر يصنع الطفل 2. هنا يبدأ الأبوان بالعمودين نفسيهما، فيكون الطفلان إعادة خلط للأبوين. ومع 100 أب مختلفين يبني التزاوج محاذاات جديدة فعلًا."));
        c.mem([c.rollGroup([{ k: t("operator", "المشغّل"), v: "I" }, { k: t("cut", "القطع"), v: t("after column 2", "بعد العمود 2") }]), c.childGroup(true)]);
      },
    ],
    quiz: () => ({
      q: t("The roll was 0.91 instead of 0.66. What happens?", "كانت الرمية 0.91 بدل 0.66. ماذا يحدث؟"),
      options: [t("Crossover still happens", "يحدث التزاوج رغم ذلك"), t("The parents pass on unchanged", "ينتقل الأبوان دون تغيير"), t("The algorithm stops", "تتوقف الخوارزمية")],
      answer: 1,
      why: t("0.91 is above 0.8, so crossover is skipped and the children are copies of the parents.", "0.91 أكبر من 0.8، فيُتخطى التزاوج ويكون الطفلان نسختين من الأبوين."),
    }),
  },
  {
    title: () => t("Step 5 · Mutation: small surprises", "الخطوة 5 · الطفرة: مفاجآت صغيرة"),
    intro: () =>
      t(
        "Children can mutate, but rarely: only when a roll is at or below 0.01 (1%). When it triggers, the computer tries all four mutation operators and keeps the one with the best fitness.",
        "قد تحدث طفرة للأطفال لكن نادرًا: فقط إذا كانت الرمية أقل من أو تساوي 0.01 (1%). وعند حدوثها يجرّب الحاسوب المشغّلات الأربعة ويُبقي الأفضل لياقةً.",
      ),
    ticks: [
      async (c) => {
        c.children();
        c.gauge({ label: t("Mutation roll · Child 1", "رمية الطفرة · الطفل 1"), value: 0.05, limit: 0.01, apply: false, text: t("0.05 > 0.01, so no mutation", "0.05 > 0.01، لا طفرة") });
        c.say(t("Child 1 rolls 0.05. That is above 0.01, so it stays as it is.", "الطفل 1 يرمي 0.05، وهي أكبر من 0.01، فيبقى كما هو."));
        c.mem([c.rollGroup([{ k: t("roll", "الرمية"), v: "0.05" }, { k: t("limit", "الحد"), v: "0.01" }]), c.childGroup(true)]);
        await c.fit(0);
      },
      async (c) => {
        c.children();
        c.boards.get("c2").pop(600);
        c.gauge({ label: t("Mutation roll · Child 2", "رمية الطفرة · الطفل 2"), value: 0.005, limit: 0.01, apply: true, text: t("0.005 ≤ 0.01, so it mutates", "0.005 ≤ 0.01، فيتطفّر") });
        c.say(t("Child 2 rolls 0.005. That is at or below 0.01, so it mutates.", "الطفل 2 يرمي 0.005، وهي أقل من 0.01 أو تساويها، فيتطفّر."));
        c.mem([c.rollGroup([{ k: t("roll", "الرمية"), v: "0.005" }, { k: t("limit", "الحد"), v: "0.01" }]), c.childGroup(true)]);
        await c.fit(0);
      },
      async (c) => mutationScene(c, false),
      async (c) => mutationScene(c, true),
    ],
    quiz: () => ({
      q: t("Which mutation did we keep?", "أي طفرة أبقيناها؟"),
      options: MUT.map((m) => `${MUT_NAME[m.kind]()} (${m.f})`),
      answer: 0,
      why: t("Exchange gave the best fitness, 15, so it wins. Reverse gave 5, Position 7, Inverse −10.", "التبادل أعطى أعلى لياقة وهي 15 فيفوز. العكس أعطى 5 والدوران 7 والمقلوب −10."),
    }),
  },
  {
    title: () => t("Step 6 · Build the next generation", "الخطوة 6 · نبني الجيل التالي"),
    intro: () =>
      t(
        "The new generation keeps the population size fixed: 60% come from the best parents and 40% from the best children. Parents keep what already works; children bring new ideas.",
        "يبقى حجم المجتمع ثابتًا في الجيل الجديد: 60% من أفضل الآباء و40% من أفضل الأطفال. الآباء يحفظون ما ينجح، والأطفال يجلبون أفكارًا جديدة.",
      ),
    ticks: [async (c) => nextGenScene(c, 0), async (c) => nextGenScene(c, 1), async (c) => nextGenScene(c, 2)],
    quiz: () => ({
      q: t("With a population of 100, how many individuals come from the children?", "بمجتمع من 100 فرد، كم فردًا يأتي من الأطفال؟"),
      options: ["10", "40", "60"],
      answer: 1,
      why: t("60% come from the parents and the remaining 40% from the children.", "60% من الآباء والـ40% المتبقية من الأطفال."),
    }),
  },
  {
    title: () => t("Steps 7 and 8 · Stop, then answer", "الخطوتان 7 و8 · نتوقف ثم نجيب"),
    intro: () =>
      t(
        "Repeat steps 2 to 6 until the generation limit is reached (50 in the real algorithm, 1 in our example). The fittest individual of the last generation is the answer.",
        "نكرر الخطوات من 2 إلى 6 حتى نبلغ حد الأجيال (50 في الخوارزمية الحقيقية و1 في مثالنا). وأفضل فرد في آخر جيل هو الجواب.",
      ),
    ticks: [
      async (c) => {
        c.nextGen();
        c.gauge({ label: t("Generation", "الجيل"), value: 1, limit: 1, apply: true, text: t("Generation 1 of 1: limit reached, stop", "الجيل 1 من 1: بلغنا الحد، نتوقف") });
        c.say(t("Generation 1 of 1 is done, so the loop stops. In the real run this check happens after each of the 50 generations.", "انتهى الجيل 1 من 1 فتتوقف الحلقة. في التشغيل الحقيقي يحدث هذا الفحص بعد كل جيل من الأجيال الخمسين."));
        c.mem([{ label: t("Loop", "الحلقة"), items: [{ text: `${t("generation", "الجيل")} = 1 / 1` }, { text: t("limit reached → stop", "بلغنا الحد ← نتوقف"), tone: "good" }] }, { label: t("Population", "المجتمع"), items: [{ text: `${t("Child 2′", "الطفل 2′")} = 15` }, { text: `${SHORT()[0]} = 13` }, { text: `${SHORT()[1]} = 7` }] }]);
        await c.fit(0);
      },
      async (c) => {
        c.clear();
        const b = c.board("best", CHILD2_MUTATED, { scale: 1.3, rowLabels: ROW_LABELS, label: [t("Best alignment", "أفضل محاذاة"), FITNESS() + " 15"] });
        b.tintAll("g");
        c.gauge(null);
        c.say(t("The winner: Child 2 after the exchange mutation, fitness 15. It beats the best random guess (13). Now try it with 100 individuals and 50 generations.", "الفائز: الطفل 2 بعد طفرة التبادل، لياقته 15. وهو يتفوق على أفضل تخمين عشوائي (13). الآن جرّبها بمجتمع من 100 فرد و50 جيلًا."));
        c.mem([{ label: t("Answer", "الجواب"), items: CHILD2_MUTATED.map((s, i) => ({ text: `S${i + 1} = ${ltr(s)}`, tone: "good" })).concat([{ text: `${FITNESS()} = 15`, tone: "good", flash: true }]) }]);
        await c.fit(700);
      },
    ],
    quiz: () => ({
      q: t("What is the final answer of the algorithm?", "ما الجواب النهائي للخوارزمية؟"),
      options: [t("The last individual in the list", "آخر فرد في القائمة"), t("The individual with the highest fitness", "الفرد ذو أعلى لياقة"), t("The average of all individuals", "متوسط جميع الأفراد")],
      answer: 1,
      why: t("After the last generation we simply return the individual with the highest fitness.", "بعد آخر جيل نُرجع ببساطة الفرد ذا أعلى لياقة."),
    }),
  },
];

// ---- shared scenes ----------------------------------------------------------------------------
async function individualBirth(c, k) {
  c.clear();
  const pos = grid(3, 2);
  for (let i = 0; i <= k; i++) {
    const b = c.board("ind" + i, IND[i], { x: pos[i].x, y: pos[i].y, label: [NAMES()[i]] });
    if (i === k) {
      IND[i].forEach((row, r) => [...row].forEach((ch, col) => ch === "-" && b.setTint(r, col, "a")));
      b.pop(500);
    }
  }
  c.say(t(`Individual ${k + 1}: gaps are dropped in at random places until every row is 5 wide. The amber tiles are the new gaps.`, `الفرد ${k + 1}: نرمي الفراغات في أماكن عشوائية حتى يصبح عرض كل صف 5. البلاط العنبري هو الفراغات الجديدة.`));
  c.mem([{ label: t("Variables", "المتغيرات"), items: [{ text: "n<sub>max</sub> = 4" }, { text: `${t("width", "العرض")} = 5` }] }, c.popGroup(k + 1)]);
  await c.fit(k === 0 ? 600 : 400);
}

async function crossoverScene(c) {
  c.clear();
  const pos = grid(2, 2, 6.6, 0);
  c.board("p1", IND[0], { x: pos[0].x, y: 3.6, label: [t("Parent 1", "الأب 1"), FITNESS() + " 13"] }).tintAll("x");
  c.board("p2", IND[1], { x: pos[1].x, y: 3.6, label: [t("Parent 2", "الأب 2"), FITNESS() + " 7"] }).tintAll("x");
  const mk = (id, rows, label, f, leftFromP1, x) => {
    const b = c.board(id, rows, { x, y: -3.4, label: [label, FITNESS() + " " + f] });
    b.tintRange(0, 2, leftFromP1 ? "p1" : "p2");
    b.tintRange(2, 5, leftFromP1 ? "p2" : "p1");
    return b;
  };
  const b1 = mk("c1", CHILD1, t("Child 1", "الطفل 1"), 7, true, pos[0].x);
  mk("c2", CHILD2, t("Child 2", "الطفل 2"), 13, false, pos[1].x);
  b1.pop(500);
  await c.fit(700);
}

async function mutationScene(c, keep) {
  c.clear();
  const base = c.board("c2", CHILD2, { x: 0, y: 6.2, scale: 0.8, label: [t("Child 2 before", "الطفل 2 قبل الطفرة"), FITNESS() + " 13"] });
  base.tintAll("n");
  const pos = grid(4, 2, 8.2, 5.6);
  MUT.forEach((m, i) => {
    const b = c.board("m" + i, m.rows, { x: pos[i].x, y: pos[i].y - 1.4, scale: 0.8, label: [MUT_NAME[m.kind](), FITNESS() + " " + m.f] });
    m.cells.forEach(([r, col]) => b.setTint(r, col, "a"));
    if (keep) b.tintAll(i === 0 ? "g" : "x");
  });
  c.say(keep ? t("The best result, Exchange with fitness 15, is kept. The others are thrown away.", "نُبقي أفضل نتيجة: التبادل بلياقة 15، ونتخلص من الباقي.") : t("All four operators try their luck on Child 2. Amber tiles show what each one changed.", "تجرّب المشغّلات الأربعة حظها على الطفل 2. البلاط العنبري يوضح ما غيّره كل مشغّل."));
  c.mem([
    { label: t("Operators tried", "المشغّلات المجرّبة"), items: MUT.map((m) => ({ text: `${MUT_NAME[m.kind]()}: ${MUT_HOW[m.kind]()} → ${ltr(m.f)}`, tone: keep && m.kind === "exchange" ? "good" : "" })) },
    { label: t("Child pool", "كومة الأطفال"), items: keep ? [{ text: `${t("Child 2", "الطفل 2")}′ = 15`, tone: "good", flash: true }, { text: `${t("Child 1", "الطفل 1")} = 7` }] : [{ text: `${t("Child 2", "الطفل 2")} = 13` }, { text: `${t("Child 1", "الطفل 1")} = 7` }] },
  ]);
  await c.fit(600);
}

async function nextGenScene(c, phase) {
  c.clear();
  const sc = 0.8,
    pitch = 4.3;
  c.forceBox = { cx: 0, cy: 0.5, w: 25, h: 15 };
  const slot = (col, i) => ({ x: col * 8.6, y: 3 - i * pitch });
  const parentPool = [
    { id: "ind0", rows: IND[0], f: 13, n: 0 },
    { id: "ind1", rows: IND[1], f: 7, n: 1 },
    { id: "ind2", rows: IND[2], f: -1, n: 2 },
  ];
  const childPool = [
    { id: "c2", rows: CHILD2_MUTATED, f: 15, name: t("Child 2′", "الطفل 2′") },
    { id: "c1", rows: CHILD1, f: 7, name: t("Child 1", "الطفل 1") },
  ];
  const takenParents = phase >= 1 ? 2 : 0,
    takenChildren = phase >= 2 ? 1 : 0;
  const title = (txt, x, color) => {
    const s = textSprite(txt, { size: 54, color, scale: 0.0105 });
    s.position.set(x, 6.4, 0.5);
    c.decor(s);
  };
  title(t("Parent stack", "كومة الآباء"), -8.6, "#60a5fa");
  title(t("Child stack", "كومة الأطفال"), 0, "#c4a1ff");
  title(t("Next generation", "الجيل التالي"), 8.6, "#4ade80");
  parentPool.forEach((p, i) => {
    if (i < takenParents) return;
    const b = c.board(p.id, p.rows, { ...slot(-1, i), scale: sc, label: [t("Ind", "فرد") + " " + (p.n + 1), String(p.f)] });
    b.tintAll(phase === 1 && i === 2 ? "x" : "p1");
  });
  childPool.forEach((p, i) => {
    if (i < takenChildren) return;
    const b = c.board(p.id, p.rows, { ...slot(0, i), scale: sc, label: [p.name, String(p.f)] });
    b.tintAll(phase === 2 && i === 1 ? "x" : "p2");
  });
  const next = [];
  if (takenChildren) next.push({ id: "n-c2", rows: CHILD2_MUTATED, f: 15, name: childPool[0].name });
  if (takenParents) next.push({ id: "n-i0", rows: IND[0], f: 13, name: SHORT()[0] }, { id: "n-i1", rows: IND[1], f: 7, name: SHORT()[1] });
  next.forEach((o, i) => c.board(o.id, o.rows, { ...slot(1, i), scale: sc, label: [o.name, String(o.f)] }).tintAll("g"));
  c.say(
    [
      t("Two stacks wait: the parents (best first) and the children (best first).", "كومتان تنتظران: الآباء (الأفضل أولًا) والأطفال (الأفضل أولًا)."),
      t("60% of 3 ≈ 2: take the best two parents off their stack. The weakest, Individual 3, is left behind.", "60% من 3 ≈ 2: نسحب أفضل أبوين من كومتهما، ويُترك الأضعف: الفرد 3."),
      t("40% of 3 ≈ 1: take the best child off its stack. The next generation is complete: 15, 13 and 7.", "40% من 3 ≈ 1: نسحب أفضل طفل من كومته. اكتمل الجيل التالي: 15 و13 و7."),
    ][phase],
  );
  const none = t("empty", "فارغة");
  c.mem([
    { label: t("Parent stack (best on top)", "كومة الآباء (الأفضل في الأعلى)"), items: parentPool.slice(takenParents).map((p) => ({ text: `${t("Ind", "فرد")} ${p.n + 1} = ${p.f}`, tone: "p1" })), empty: none },
    { label: t("Child stack (best on top)", "كومة الأطفال (الأفضل في الأعلى)"), items: childPool.slice(takenChildren).map((p) => ({ text: `${p.name} = ${p.f}`, tone: "p2" })), empty: none },
    { label: t("Next generation", "الجيل التالي"), items: next.map((o) => ({ text: `${o.name} = ${o.f}`, tone: "good", flash: true })), empty: none },
  ]);
  await c.fit(phase === 0 ? 600 : 500);
}

// ---- runner ----------------------------------------------------------------------------------
export function createLesson(root) {
  const stage = new Stage(root.querySelector("canvas"));
  const panel = root.querySelector("#lesson-panel");
  const memEl = root.querySelector("#lesson-memory");
  const gaugeEl = root.querySelector("#lesson-gauge");
  const captionEl = root.querySelector("#lesson-caption");
  let level = 0,
    tick = 0,
    token = 0;
  const answered = new Map(); // level -> chosen option
  const boards = new Map();
  let decor = [];
  const pairState = ["A", "A"];

  const ctx = {
    boards,
    say(text) {
      captionEl.textContent = text;
    },
    mem(groups) {
      renderMemory(memEl, groups);
    },
    clear() {
      ctx.forceBox = null;
      boards.forEach((b) => b.remove());
      boards.clear();
      decor.forEach((d) => stage.scene.remove(d));
      decor = [];
    },
    decor(o) {
      stage.scene.add(o);
      decor.push(o);
    },
    board(id, rows, { x = 0, y = 0, scale = 1, label, rowLabels } = {}) {
      let b = boards.get(id);
      if (!b) {
        b = new Board(stage, rows, { x, y, scale, rowLabels });
        boards.set(id, b);
      } else {
        if (rowLabels) b.rowLabels = rowLabels;
        b.setRows(rows);
        b.group.position.set(x, y, 0);
        b.group.scale.setScalar(scale);
        b.clearExtras();
        b.tintAll("n");
      }
      if (label) b.setLabel(label);
      return b;
    },
    fit(ms = 600) {
      let x0 = Infinity,
        x1 = -Infinity,
        y0 = Infinity,
        y1 = -Infinity;
      boards.forEach((b) => {
        const bb = b.bounds;
        x0 = Math.min(x0, bb.x0);
        x1 = Math.max(x1, bb.x1);
        y0 = Math.min(y0, bb.y0);
        y1 = Math.max(y1, bb.y1);
      });
      if (ctx.forceBox) return stage.fit(ctx.forceBox, ms);
      if (!isFinite(x0)) return Promise.resolve();
      return stage.fit({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }, ms);
    },
    gauge(g) {
      renderGauge(gaugeEl, g);
    },
    // memory groups
    popGroup(n, sorted = false) {
      return { label: t("Population", "المجتمع") + (sorted ? " " + t("(sorted)", "(مرتّب)") : ""), items: Array.from({ length: n }, (_, i) => ({ text: SHORT()[i] })), empty: t("not created yet", "لم يُنشأ بعد") };
    },
    fitGroup(f) {
      return { label: t("Fitness", "اللياقة"), items: f.map((v, i) => ({ text: `${SHORT()[i]} = ${v === null ? "?" : ltr(signed(v))}`, tone: v === null ? "" : v > 0 ? "good" : "bad" })) };
    },
    rollGroup(vars) {
      return { label: t("Random draw", "الرمية العشوائية"), items: vars.map((v) => ({ text: `${v.k}: ${ltr(v.v)}`, flash: true })) };
    },
    parentGroup() {
      return { label: t("Parents", "الآباء"), items: [{ text: `${t("Parent 1", "الأب 1")} = ${ltr(IND[0].join(" "))}`, tone: "p1" }, { text: `${t("Parent 2", "الأب 2")} = ${ltr(IND[1].join(" "))}`, tone: "p2" }] };
    },
    childGroup(fit = false) {
      return { label: t("Children", "الأطفال"), items: [{ text: `${t("Child 1", "الطفل 1")}${fit ? " = 7" : ""}`, tone: "p1", flash: true }, { text: `${t("Child 2", "الطفل 2")}${fit ? " = 13" : ""}`, tone: "p2", flash: true }] };
    },
    // scenes used by several ticks
    population(inds, { fit = [null, null, null], totals = false, focus = -1 } = {}) {
      ctx.clear();
      if (focus >= 0) {
        const b = ctx.board("ind" + focus, inds[focus], { x: 0, y: 0, scale: 1.7, label: [NAMES()[focus]] });
        return b;
      }
      const pos = grid(3, 2);
      inds.forEach((rows, i) => {
        const b = ctx.board("ind" + i, rows, { x: pos[i].x, y: pos[i].y, label: [NAMES()[i], fit[i] === null ? "" : FITNESS() + " " + fit[i]].filter(Boolean) });
        if (totals) b.setTotals(rows[0].split("").map((_, col) => ga.columnScore(rows, col).total));
      });
    },
    stackBoards() {
      ctx.clear();
      IND.forEach((rows, i) => ctx.board("ind" + i, rows, { x: 0, y: 4.4 - i * 4.3, scale: 0.8, label: [SHORT()[i], FITNESS() + " " + FIT[i]] }));
      const mark = (txt, color, y) => {
        const s = textSprite(txt, { size: 48, color, scale: 0.01 });
        s.position.set(5.6, y, 0.4);
        ctx.decor(s);
      };
      mark(t("best", "الأفضل"), "#4ade80", 4.4);
      mark(t("worst", "الأضعف"), "#fb7185", -4.2);
    },
    parents() {
      ctx.clear();
      const pos = grid(2, 2, 6.6, 0);
      ctx.board("p1", IND[0], { x: pos[0].x, label: [t("Parent 1", "الأب 1"), FITNESS() + " 13"] }).tintAll("p1");
      ctx.board("p2", IND[1], { x: pos[1].x, label: [t("Parent 2", "الأب 2"), FITNESS() + " 7"] }).tintAll("p2");
    },
    children() {
      ctx.clear();
      const pos = grid(2, 2, 6.6, 0);
      ctx.board("c1", CHILD1, { x: pos[0].x, label: [t("Child 1", "الطفل 1"), FITNESS() + " 7"] });
      ctx.board("c2", CHILD2, { x: pos[1].x, label: [t("Child 2", "الطفل 2"), FITNESS() + " 13"] });
    },
    nextGen() {
      ctx.clear();
      const pos = grid(3, 3, 6.6, 0);
      [
        [CHILD2_MUTATED, t("Child 2′", "الطفل 2′"), 15],
        [IND[0], NAMES()[0], 13],
        [IND[1], NAMES()[1], 7],
      ].forEach(([rows, name, f], i) => ctx.board("ind" + i, rows, { x: pos[i].x, label: [name, FITNESS() + " " + f] }));
    },
    pairBoard() {
      ctx.clear();
      const b = ctx.board("pair", pairState, { scale: 1.7 });
      const draw = () => {
        const [a, d] = pairState;
        b.setRows([a, d]);
        const s = ga.pairScore(a, d);
        b.clearExtras();
        b.showPairs(0, [{ i: 0, j: 1, s }]);
        b.tintAll(s > 0 ? "g" : s < 0 ? "b" : "n");
        b.setLabel([`${a} – ${d}`, signed(s)], scoreColor(s));
        ctx.say(t(`${a} and ${d} score ${signed(s)}. `, `${a} و${d} نتيجتهما ${ltr(signed(s))}. `) + (a === d ? t("Identical letters.", "حرفان متطابقان.") : s > 0 ? t("Similar letters that evolution swaps often.", "حرفان متشابهان يبدلهما التطور كثيرًا.") : t("Letters that rarely replace each other.", "حرفان نادرًا ما يحل أحدهما محل الآخر.")));
      };
      ctx.setPair = (i, v) => {
        pairState[i] = v;
        draw();
      };
      draw();
      ctx.mem([{ label: t("PAM250 (a few of the 400 scores)", "PAM250 (بعض النتائج من 400)"), items: [["A", "A"], ["G", "G"], ["C", "C"], ["C", "R"], ["A", "T"]].map(([p, q]) => ({ text: `${p}–${q} = ${ltr(signed(ga.pam(p, q)))}`, tone: ga.pam(p, q) > 0 ? "good" : "bad" })) }]);
      return ctx.fit(0);
    },
  };

  // Jumping to (level, tick): replay the earlier ticks instantly, then play the chosen one.
  async function goto(l, k, animate = true) {
    const my = ++token;
    stage.cancel();
    level = l;
    tick = k;
    ctx.clear();
    gaugeEl.innerHTML = "";
    renderPanel();
    stage.instant = true;
    try {
      for (let i = 0; i < k; i++) await LEVELS[l].ticks[i](ctx);
      stage.instant = !animate;
      if (my !== token) return;
      await LEVELS[l].ticks[k](ctx);
    } finally {
      stage.instant = false;
    }
  }

  function renderPanel() {
    const L = LEVELS[level];
    const quiz = L.quiz();
    const done = answered.get(level);
    const stars = [...answered.entries()].filter(([i, v]) => v === LEVELS[i].quiz().answer).length;
    panel.innerHTML = `
      <div class="lvl-head">
        <ol class="lvl-dots" aria-label="${t("Levels", "المستويات")}">${LEVELS.map((_, i) => `<li><button type="button" data-level="${i}" class="${i === level ? "on" : ""} ${answered.has(i) ? (answered.get(i) === LEVELS[i].quiz().answer ? "ok" : "miss") : ""}" aria-label="${t("Level", "المستوى")} ${i + 1}" ${i === level ? 'aria-current="step"' : ""}>${i + 1}</button></li>`).join("")}</ol>
        <p class="stars" aria-live="polite"><span aria-hidden="true">★</span> ${stars} / ${LEVELS.length}</p>
      </div>
      <h3 class="lvl-title">${L.title()}</h3>
      <p class="lvl-intro">${L.intro()}</p>
      ${L.pair ? pairPicker() : ""}
      <div class="ticks" role="group" aria-label="${t("Walk through this level", "تنقّل داخل هذا المستوى")}">
        <button type="button" class="btn ghost" data-tick="-1" ${tick === 0 ? "disabled" : ""}>${t("‹ Back", "السابق ›")}</button>
        <span class="tick-count">${ltr(`${tick + 1} / ${L.ticks.length}`)}</span>
        <button type="button" class="btn primary" data-tick="1" ${tick === L.ticks.length - 1 ? "disabled" : ""}>${t("Next ›", "‹ التالي")}</button>
        <button type="button" class="btn ghost" data-tick="0">${t("↻ Replay", "↻ إعادة")}</button>
      </div>
      <div class="quiz">
        <p class="quiz-q"><span class="tag">${t("Your turn", "دورك")}</span> ${quiz.q}</p>
        <div class="quiz-opts">${quiz.options.map((o, i) => `<button type="button" class="opt ${done === undefined ? "" : i === quiz.answer ? "right" : i === done ? "wrong" : ""}" data-opt="${i}" ${done !== undefined ? "disabled" : ""}>${o}</button>`).join("")}</div>
        <p class="quiz-why" ${done === undefined ? "hidden" : ""}>${done === undefined ? "" : (done === quiz.answer ? "✔ " : "✘ ") + quiz.why}</p>
      </div>
      <div class="lvl-nav">
        <button type="button" class="btn ghost" data-level-step="-1" ${level === 0 ? "disabled" : ""}>${t("‹ Previous level", "المستوى السابق ›")}</button>
        <button type="button" class="btn ${level === LEVELS.length - 1 ? "ghost" : "primary"}" data-level-step="1" ${level === LEVELS.length - 1 ? "disabled" : ""}>${t("Next level ›", "‹ المستوى التالي")}</button>
      </div>
      ${level === LEVELS.length - 1 ? `<a class="btn primary wide" href="#play">${t("Run it with 100 individuals ›", "شغّلها بمجتمع من 100 فرد ›")}</a>` : ""}`;
  }
  function pairPicker() {
    const opts = (sel) => ga.AMINO.split("").map((a) => `<option ${a === sel ? "selected" : ""}>${a}</option>`).join("");
    return `<div class="pair-pick"><label>${t("Letter 1", "الحرف 1")}<select data-pair="0">${opts(pairState[0])}</select></label><label>${t("Letter 2", "الحرف 2")}<select data-pair="1">${opts(pairState[1])}</select></label></div>`;
  }

  panel.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.level !== undefined) return void goto(Number(b.dataset.level), 0);
    if (b.dataset.levelStep) return void goto(level + Number(b.dataset.levelStep), 0);
    if (b.dataset.tick !== undefined) {
      const d = Number(b.dataset.tick);
      return void goto(level, d === 0 ? tick : tick + d);
    }
    if (b.dataset.opt !== undefined) {
      answered.set(level, Number(b.dataset.opt));
      renderPanel();
    }
  });
  panel.addEventListener("change", (e) => {
    if (e.target.dataset.pair !== undefined) ctx.setPair?.(Number(e.target.dataset.pair), e.target.value);
  });
  onLang(() => goto(level, tick, false));
  goto(0, 0);
  return { goto, stage };
}

// ---- small renderers --------------------------------------------------------------------------
function renderMemory(el, groups) {
  el.innerHTML = groups
    .map(
      (g) =>
        `<div class="mem-group"><h4>${g.label}</h4><ul>${g.items.length ? g.items.map((i) => `<li class="chip ${i.tone || ""} ${i.flash ? "flash" : ""}">${i.text}</li>`).join("") : `<li class="chip empty">${g.empty || "—"}</li>`}</ul></div>`,
    )
    .join("");
}
function renderGauge(el, g) {
  if (!g) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = `<div class="gauge ${g.apply ? "yes" : "no"}"><div class="g-label">${g.label}</div><div class="g-bar" role="img" aria-label="${esc(g.text)}"><span class="g-zone" style="width:${g.limit * 100}%"></span><span class="g-limit" style="left:${g.limit * 100}%"><i>${ltr(g.limit)}</i></span><span class="g-needle" style="left:${g.value * 100}%"><b>${ltr(g.value)}</b></span></div><div class="g-text">${g.text}</div></div>`;
}
