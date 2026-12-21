// The text sections of the page: why the problem matters, the research behind it, the complexity
// analysis with a small calculator, and the credits. All of it is bilingual.
import { t, ltr } from "./i18n.js";

const PAPER = {
  title: "An enhanced algorithm for multiple sequence alignment of protein sequences using genetic algorithm",
  author: "Manish Kumar",
  where: "EXCLI Journal 2015;14:1232–1255",
  doi: "https://doi.org/10.17179/excli2015-302",
};

export function renderWhy(el) {
  const cards = [
    [t("Predict protein shapes", "توقّع أشكال البروتينات"), t("Lined-up sequences hint at how a protein folds in 3D.", "المحاذاة تلمّح إلى كيفية انطواء البروتين في ثلاثة أبعاد.")],
    [t("Design medicines", "تصميم الأدوية"), t("Knowing a protein's shape helps design drugs that fit it.", "معرفة شكل البروتين تساعد على تصميم أدوية تناسبه.")],
    [t("Study evolution", "دراسة التطور"), t("The more two sequences match, the more closely related the organisms are.", "كلما تطابق تسلسلان أكثر كانت صلة القرابة بين الكائنين أقرب.")],
    [t("Find what a protein does", "معرفة وظيفة البروتين"), t("Compare a new protein with known ones to guess its job.", "قارن بروتينًا جديدًا بآخر معروف لتخمّن وظيفته.")],
  ];
  el.innerHTML = `
    <p class="sub">${t("Multiple sequence alignment (MSA) lines up three or more DNA, RNA or protein sequences, inserting gaps so that similar letters share a column. Scientists use the result for four things:", "محاذاة التسلسلات المتعددة (MSA) ترتّب ثلاثة تسلسلات أو أكثر من DNA أو RNA أو البروتينات، وتضيف فراغات لتقع الحروف المتشابهة في عمود واحد. ويستخدم العلماء النتيجة في أربعة أمور:")}</p>
    <ul class="cards four">${cards.map(([h, p]) => `<li class="card"><h3>${h}</h3><p>${p}</p></li>`).join("")}</ul>
    <div class="callout">
      <h3>${t("So why not just compute the best one?", "فلماذا لا نحسب الأفضل مباشرة؟")}</h3>
      <p>${t("Because MSA is NP-hard: as you add sequences, the number of possible alignments explodes, and no known method is guaranteed to find the best one quickly. Exact methods such as dynamic programming only cope with about two sequences. So we search smartly instead.", "لأن مسألة MSA من فئة NP-hard: كلما أضفنا تسلسلات انفجر عدد المحاذاات الممكنة، ولا توجد طريقة معروفة تضمن إيجاد الأفضل بسرعة. والطرق الدقيقة كالبرمجة الديناميكية تتحمل تسلسلين تقريبًا. لذلك نبحث بذكاء بدلًا من ذلك.")}</p>
      <p><strong>${t("Why a genetic algorithm?", "لماذا الخوارزمية الجينية؟")}</strong> ${t("It only needs a score to compare two answers (no special structure), it explores widely so it is less likely to get stuck on a mediocre answer (a local optimum), it parallelises easily, and you can swap in any scoring rule.", "لأنها تحتاج فقط إلى رقم يقارن بين جوابين (دون بنية خاصة)، وتستكشف على نطاق واسع فيقل احتمال أن تعلق في جواب متواضع (حل أمثل محلي)، وتتوازى بسهولة، ويمكن تبديل قاعدة التقييم بأي قاعدة.")}</p>
    </div>`;
}

export function renderResearch(el) {
  el.innerHTML = `
    <div class="paper">
      <div>
        <p class="eyebrow">${t("The paper this lesson is built on", "البحث الذي بُني عليه هذا الدرس")}</p>
        <h3 class="paper-title">${PAPER.title}</h3>
        <p class="muted">${PAPER.author} · ${PAPER.where}</p>
        <a class="btn ghost" href="${PAPER.doi}" target="_blank" rel="noopener">${t("Read the paper (open access) ↗", "اقرأ البحث (وصول مفتوح) ↗")}</a>
      </div>
    </div>
    <div class="cols">
      <div>
        <h3>${t("What the paper proposes", "ماذا يقترح البحث")}</h3>
        <ul class="ticklist">
          <li>${t("Treat each possible alignment as an individual in a population and let the best ones evolve.", "اعتبار كل محاذاة محتملة فردًا في مجتمع وترك الأفضل منها يتطور.")}</li>
          <li>${t("Score each one with the sum-of-pairs method and the PAM250 table.", "تقييم كل فرد بطريقة مجموع الأزواج وجدول PAM250.")}</li>
          <li>${t("Two crossover operators (cut at a column, cut between rows) and four mutation operators (exchange, reverse, position, inverse), keeping the best mutation.", "مشغّلا تزاوج (قطع عند عمود، وقطع بين الصفوف) وأربعة مشغّلات طفرة (التبادل والعكس والدوران والمقلوب) مع إبقاء أفضل طفرة.")}</li>
          <li>${t("Settings: population 100, 50 generations, crossover 0.8, mutation 0.01, and a 60% parents / 40% children rule for the next generation.", "الإعدادات: 100 فرد و50 جيلًا واحتمال تزاوج 0.8 وطفرة 0.01، وقاعدة 60% آباء / 40% أطفال للجيل التالي.")}</li>
        </ul>
      </div>
      <div>
        <h3>${t("How it was tested", "كيف اختُبر")}</h3>
        <p>${t("On BAliBASE, a standard benchmark of protein families whose correct alignments are known, against well-known tools such as SAGA, RBT-GA, PRRP, HMMT, SB-PIMA, CLUSTAL X, CLUSTAL W, DIALIGN and PILEUP8. The paper reports higher alignment scores than these on the datasets it tried.", "على BAliBASE وهو معيار قياسي لعائلات بروتينية معروفة محاذاتها الصحيحة، مقابل أدوات معروفة مثل SAGA وRBT-GA وPRRP وHMMT وSB-PIMA وCLUSTAL X وCLUSTAL W وDIALIGN وPILEUP8. ويذكر البحث نتائج محاذاة أعلى من هذه الأدوات في المجموعات التي جرّبها.")}</p>
        <p class="muted">${t("This site explains the algorithm; it does not re-run those benchmarks.", "هذا الموقع يشرح الخوارزمية ولا يعيد تشغيل تلك الاختبارات.")}</p>
      </div>
    </div>
    <div class="callout">
      <p><strong>${t("How this lesson differs from the paper:", "كيف يختلف هذا الدرس عن البحث:")}</strong> ${t("the explanation, the worked example and the 3D scenes are my own, built for a university algorithms course. Three small choices are mine because the paper leaves them open: how parents are paired (rank 1 with 2, 3 with 4 and so on), a repair so a mutation never scrambles a sequence's letters, and dropping columns that hold only gaps.", "الشرح والمثال المحلول والمشاهد ثلاثية الأبعاد من عملي أنا، وقد بُنيت لمادة الخوارزميات الجامعية. وثلاثة خيارات صغيرة تركها البحث مفتوحة فقررتها بنفسي: كيفية إقران الآباء (الأول مع الثاني والثالث مع الرابع وهكذا)، وإصلاح يمنع الطفرة من بعثرة حروف التسلسل، وحذف الأعمدة التي فيها فراغات فقط.")}</p>
    </div>`;
}

// ---- complexity ----------------------------------------------------------------------------
export const calc = { N: 10, L: 300, P: 100, G: 35, Gh: 11 };
const fmt = (n) => (n >= 1e12 ? (n / 1e12).toFixed(1) + " T" : n >= 1e9 ? (n / 1e9).toFixed(1) + " B" : n >= 1e6 ? (n / 1e6).toFixed(1) + " M" : Math.round(n).toLocaleString("en-US"));

export function costs({ N, L, P, G, Gh }) {
  const pairs = (N * (N - 1)) / 2;
  const perGen = { fitness: P * pairs * L, sort: P * Math.log2(P), genetic: 4 * P * L };
  const gen = perGen.fitness + perGen.sort + perGen.genetic;
  const init = P * N * L;
  const original = init + G * gen;
  const pre = pairs * L * L + N * N * N + N * L * L; // pairwise alignments + guide tree + progressive merge
  const hybrid = init + pre + Gh * gen;
  return { pairs, perGen, gen, init, original, pre, hybrid };
}

export function renderSpeed(el) {
  const rows = [
    [t("1 · Start", "1 · البداية"), "O(P · N · L)", t("build P random alignments of N rows and L columns", "بناء P محاذاة عشوائية من N صفًا وL عمودًا")],
    [t("2 · Fitness", "2 · اللياقة"), "O(P · N² · L)", t("every pair of rows (about N²/2) across L columns, for all P individuals", "كل زوج من الصفوف (نحو N²/2) عبر L عمودًا، لكل الأفراد P")],
    [t("3 · Selection", "3 · الانتخاب"), "O(P log P)", t("sort the population", "ترتيب المجتمع")],
    [t("4 · Crossover and 5 · Mutation", "4 · التزاوج و5 · الطفرة"), "O(P · L)", t("walk along the rows once per individual (mutation tries 4 operators: a constant)", "المرور على الصفوف مرة لكل فرد (الطفرة تجرّب 4 مشغّلات: ثابت)")],
    [t("6 · New generation", "6 · الجيل الجديد"), "O(P log P)", t("sort children, keep the best 40%", "ترتيب الأطفال وأخذ أفضل 40%")],
    [t("Repeat", "التكرار"), "× G", t("the loop runs for G generations (50)", "تتكرر الحلقة G مرة (50 جيلًا)")],
  ];
  el.innerHTML = `
    <p class="sub">${t("N = number of sequences, L = alignment length, P = population (100), G = generations (50). Fitness is the expensive part, so it sets the speed of the whole algorithm.", "N = عدد التسلسلات، L = طول المحاذاة، P = المجتمع (100)، G = الأجيال (50). اللياقة هي الجزء المكلف، لذلك هي التي تحدد سرعة الخوارزمية كلها.")}</p>
    <div class="table-wrap"><table class="cx"><thead><tr><th>${t("Step", "الخطوة")}</th><th>${t("Cost", "التكلفة")}</th><th>${t("Why", "السبب")}</th></tr></thead><tbody>${rows.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td class="mono">${ltr(b)}</td><td>${c}</td></tr>`).join("")}</tbody></table></div>
    <h3>${t("Best, worst and average case", "أفضل حالة وأسوأ حالة والحالة المتوسطة")}</h3>
    <ul class="cards three">
      <li class="card"><h4>${t("Best case", "أفضل حالة")}</h4><p class="mono big">${ltr("Ω(P · N² · L)")}</p><p>${t("The very first generation is already good enough and we stop. Even then we score everyone once.", "الجيل الأول جيد بما يكفي فنتوقف. وحتى في هذه الحالة نقيّم الجميع مرة واحدة.")}</p></li>
      <li class="card"><h4>${t("Worst case", "أسوأ حالة")}</h4><p class="mono big">${ltr("O(G · P · N² · L)")}</p><p>${t("The population never settles, so all G generations run.", "المجتمع لا يستقر أبدًا فتعمل الأجيال G كلها.")}</p></li>
      <li class="card"><h4>${t("Average case", "الحالة المتوسطة")}</h4><p class="mono big">${ltr("Θ(G · P · N² · L)")}</p><p>${t("In our analysis it typically needs about 35 generations before it stops improving.", "في تحليلنا تحتاج عادة إلى نحو 35 جيلًا قبل أن تتوقف عن التحسن.")}</p></li>
    </ul>
    <h3>${t("An idea to make it faster: a hybrid start", "فكرة لتسريعها: بداية هجينة")}</h3>
    <p>${t("The paper starts from random alignments. Our improvement idea seeds 20% of the first population with one alignment built quickly by a progressive method (pairwise scores, a guide tree, then merging), and keeps 80% random so the population stays diverse. If the seed lets the search converge in about 10 to 12 generations instead of about 35, the extra start-up work pays for itself:", "يبدأ البحث من محاذاات عشوائية. فكرتنا للتحسين أن نزرع 20% من الجيل الأول بمحاذاة واحدة تُبنى بسرعة بطريقة تدريجية (نتائج الأزواج ثم شجرة إرشاد ثم الدمج)، ونُبقي 80% عشوائية ليبقى المجتمع متنوعًا. إذا مكّنت البذرة البحث من التقارب في نحو 10 إلى 12 جيلًا بدل نحو 35، فإن العمل الإضافي في البداية يُعوَّض:")}</p>
    <ul class="cards three">
      <li class="card"><h4>${t("Pairwise scores", "نتائج الأزواج")}</h4><p class="mono big">${ltr("O(N² · L²)")}</p></li>
      <li class="card"><h4>${t("Guide tree (UPGMA)", "شجرة الإرشاد (UPGMA)")}</h4><p class="mono big">${ltr("O(N³)")}</p></li>
      <li class="card"><h4>${t("Progressive merge", "الدمج التدريجي")}</h4><p class="mono big">${ltr("O(N · L²)")}</p></li>
    </ul>
    <p class="callout">${t("It pays off whenever the start-up cost is smaller than the generations saved: ", "يستحق العناء كلما كانت تكلفة البداية أقل من الأجيال الموفّرة: ")}<span class="mono">${ltr("N³ + N²L² + N·L²  <  (G − G′) · P · N² · L")}</span></p>

    <div class="calc" id="calc">
      <h3>${t("Try the numbers", "جرّب الأرقام")}</h3>
      <div class="calc-in">
        ${[["N", t("Sequences N", "التسلسلات N"), 2, 60], ["L", t("Alignment length L", "طول المحاذاة L"), 10, 2000], ["P", t("Population P", "المجتمع P"), 20, 500], ["G", t("Generations G (random start)", "الأجيال G (بداية عشوائية)"), 5, 100], ["Gh", t("Generations G′ (hybrid start)", "الأجيال G′ (بداية هجينة)"), 2, 100]].map(([k, label, min, max]) => `<label>${label} <output data-out="${k}">${calc[k]}</output><input type="range" data-k="${k}" min="${min}" max="${max}" value="${calc[k]}"></label>`).join("")}
      </div>
      <div class="calc-out" id="calc-out"></div>
      <p class="small">${t("Counts are basic operations, not seconds. G = 35 and G′ = 11 are the averages assumed in our analysis, not measurements.", "الأرقام عدد العمليات الأساسية وليست ثواني. القيمتان G = 35 وG′ = 11 هما المتوسطان المفترضان في تحليلنا وليستا قياسات.")}</p>
    </div>`;
  const out = el.querySelector("#calc-out");
  const draw = () => {
    const c = costs(calc);
    const share = (c.perGen.fitness / c.gen) * 100;
    const max = Math.max(c.original, c.hybrid);
    const bar = (label, v, cls) => `<div class="bar-row"><span>${label}</span><div class="bar"><i class="${cls}" style="width:${Math.max(2, (Math.log10(v) / Math.log10(max)) * 100)}%"></i></div><b class="mono">${ltr(fmt(v))}</b></div>`;
    const verdict = c.hybrid < c.original ? t(`The hybrid start needs about ${(c.original / c.hybrid).toFixed(1)}× fewer operations.`, `البداية الهجينة تحتاج عمليات أقل بنحو ${(c.original / c.hybrid).toFixed(1)} مرة.`) : t(`With these numbers the start-up work costs more than it saves (the hybrid needs ${(c.hybrid / c.original).toFixed(1)}× more).`, `بهذه الأرقام تكلّف البداية أكثر مما توفّر (الهجين يحتاج ${(c.hybrid / c.original).toFixed(1)} ضعف العمليات).`);
    out.innerHTML = `<p>${t("Fitness is", "اللياقة تمثّل")} <strong>${share.toFixed(1)}%</strong> ${t("of the work in every generation.", "من العمل في كل جيل.")}</p>${bar(t("Random start", "بداية عشوائية"), c.original, "blue")}${bar(t("Hybrid start", "بداية هجينة"), c.hybrid, "amber")}<p class="verdict">${verdict}</p>`;
  };
  el.querySelectorAll("input[data-k]").forEach((i) =>
    i.addEventListener("input", () => {
      calc[i.dataset.k] = Number(i.value);
      el.querySelector(`output[data-out="${i.dataset.k}"]`).textContent = i.value;
      draw();
    }),
  );
  draw();
}

export function renderFooter(el) {
  el.innerHTML = `
    <div class="foot-grid">
      <div>
        <h3>${t("Credit and copyright", "الإسناد وحقوق النشر")}</h3>
        <p>${t("The algorithm taught here was developed by", "الخوارزمية المشروحة هنا من تطوير")} <strong>${PAPER.author}</strong> ${t("and published as:", "ونُشرت في:")}</p>
        <p class="cite"><a href="${PAPER.doi}" target="_blank" rel="noopener">${PAPER.author}. “${PAPER.title}.” ${PAPER.where}. doi:10.17179/excli2015-302</a></p>
        <p class="muted">${t("The paper is open access under CC BY 4.0. All rights to the algorithm belong to its author. This site is an independent teaching aid and is not affiliated with the author or the journal.", "البحث مفتوح الوصول برخصة CC BY 4.0. وحقوق الخوارزمية كلها لمؤلفها. هذا الموقع وسيلة تعليمية مستقلة وغير تابع للمؤلف أو للمجلة.")}</p>
      </div>
      <div>
        <h3>${t("Also used", "مصادر أخرى")}</h3>
        <ul class="plain">
          <li>PAM250: ${t("Dayhoff et al. substitution matrix", "مصفوفة الاستبدال لدايهوف وزملائها")}</li>
          <li>Three.js (MIT) ${t("for the 3D scenes", "للمشاهد ثلاثية الأبعاد")}</li>
          <li>Inter, Archivo, JetBrains Mono, Almarai (SIL OFL)</li>
        </ul>
        <p class="muted">${t("Built by Abdullatif Al-Khanbashi for an Algorithms and Complexity course.", "من تنفيذ عبداللطيف الخنبشي لمادة الخوارزميات والتعقيد.")} <a href="https://github.com/Abdullatif-kh/msa-evolution" target="_blank" rel="noopener">GitHub ↗</a></p>
      </div>
    </div>`;
}
