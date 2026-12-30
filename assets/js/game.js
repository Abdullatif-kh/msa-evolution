// The game runtime: a full-screen 3D stage, a slim progress line and one "dock" that tells you what to do.
// A level is an async function that drives this object: say() something, let you press Next, then hand the
// 3D board over to you with a goal. There is no navigation bar; the game itself is the way forward.
import { Stage, preloadTiles } from "./board3d.js";
import { toggleTheme } from "./theme.js";
import { state, t, applyLang, setLang, onLang, bi } from "./i18n.js";

const CANCEL = Symbol("cancel");
const SKIP = Symbol("skip");
const $ = (s) => document.querySelector(s);
const STORE = "msa-progress";

export class Game {
  constructor(levels, { onExit }) {
    this.levels = levels;
    this.onExit = onExit;
    this.root = $("#game");
    this.el = { prog: $("#prog"), mode: $("#d-mode"), title: $("#d-title"), text: $("#d-text"), goal: $("#d-goal"), rule: $("#d-rule"), ctl: $("#d-ctl"), act: $("#d-act"), dock: $("#dock"), hud: $("#hud"), tools: $("#tools"), name: $("#bar-name"), exit: $("#exit"), labels: $("#labels"), win: $("#win") };
    this.save = JSON.parse(localStorage.getItem(STORE) || "{}");
    this.unlockAll = new URLSearchParams(location.search).has("unlock");
    this.token = 0;
    this.d = {};
    this.stage = new Stage($("#cv"), this.el.labels, { fov: 30 });
    this.buildTools();
    this.keyFns = [];
    addEventListener("keydown", (e) => !this.root.hidden && this.keyFns.forEach((f) => f(e)));
    onLang(() => this.relang());
  }
  async ready() { await preloadTiles(); }
  // ---------- flow ----------
  async open(i = 0) {
    this.root.hidden = false;
    document.body.style.overflow = "hidden";
    this.stage.start();
    await this.run(i);
  }
  close() {
    this.token++;
    this.root.hidden = true;
    this.root.classList.remove("won");
    this.el.win.hidden = true;
    document.body.style.overflow = "";
    this.stage.stop();
    this.onExit && this.onExit();
  }
  unlocked(i) { return this.unlockAll || i === 0 || !!this.save[this.levels[i - 1].id]; }
  async run(i, { replay = false } = {}) {
    const my = ++this.token;
    this.replay = replay;
    this.i = i;
    this.stage.reset();
    this.hints = 0;
    this.moves = 0;
    this.el.hud.removeAttribute("data-compact");
    this.root.classList.remove("won");
    this.el.win.hidden = true;
    this.clearUi();
    this.drawProg();
    this.stage.resize();
    try {
      await this.levels[i].run(this);
    } catch (e) {
      if (e !== CANCEL && e !== SKIP) throw e;
    }
    if (my !== this.token) return;
  }
  live() { return this.token; }
  // wraps a promise so a level that was left stops running
  async guard(p, my) {
    const r = await p;
    if (my !== undefined && my !== this.token) throw CANCEL;
    return r;
  }
  drawProg() {
    const p = this.el.prog;
    this.el.name.textContent = t(...this.levels[this.i].name);
    this.el.exit.setAttribute("aria-label", t("Leave the game", "اخرج من اللعبة"));
    p.innerHTML = "";
    this.levels.forEach((lv, i) => {
      const b = document.createElement("button");
      const done = this.save[lv.id];
      b.className = i === this.i ? "cur" : done ? "done" : "";
      if (!this.unlocked(i)) b.classList.add("lock");
      b.setAttribute("aria-label", `${i + 1}. ${t(lv.name[0], lv.name[1])}`);
      b.title = `${i + 1}. ${t(lv.name[0], lv.name[1])}`;
      b.innerHTML = `<bdi>${i + 1}</bdi><span>${t(...lv.name)}</span>`;
      if (i === this.i) b.setAttribute("aria-current", "step");
      b.onclick = () => this.unlocked(i) && i !== this.i && this.run(i);
      p.appendChild(b);
    });
  }
  buildTools() {
    const tl = this.el.tools;
    tl.innerHTML = "";
    const mk = (cls, html, fn, label) => {
      const b = document.createElement("button");
      b.className = "icon-btn " + cls;
      b.innerHTML = html;
      b.setAttribute("aria-label", label);
      b.onclick = fn;
      tl.appendChild(b);
      return b;
    };
    this.langBtn = mk("lang", "", () => setLang(state.lang === "ar" ? "en" : "ar"), "Language");
    mk("", document.querySelector("[data-theme-btn]").innerHTML, toggleTheme, "Day or night");
    mk("view", '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.600-5.900M4 4v4.500h4.500"/></svg>', () => this.stage.resetView(), "Reset view");
    // restart the whole game: two taps, so the stars are never erased by accident
    this.restartBtn = mk("wide", "", () => {
      if (!this._rs) {
        this._rs = setTimeout(() => { this._rs = 0; this.paintRestart(); }, 3500);
        this.restartBtn.textContent = state.lang === "ar" ? "اضغط للتأكيد" : "Tap to confirm";
        return;
      }
      clearTimeout(this._rs); this._rs = 0;
      this.paintRestart();
      this.restart();
    }, "Restart the game");
    this.paintRestart();
    this.el.exit.onclick = () => this.close();
    this.langBtn.textContent = state.lang === "ar" ? "English" : "العربية";
  }
  paintRestart() { this.restartBtn.textContent = state.lang === "ar" ? "من البداية" : "Restart"; }
  relang() {
    this.paintRestart();
    this.langBtn.textContent = state.lang === "ar" ? "English" : "العربية";
    if (this.root.hidden) return;
    this.render();
    this.drawProg();
    if (this.root.classList.contains("won") && this._winArgs) { this.why = this._whyKeep; this.win(...this._winArgs); }
    for (const el of [this.el.ctl, this.el.hud, this.el.labels]) applyLang(el);
    this.onLangHooks && this.onLangHooks.forEach((f) => f());
  }
  // ---------- dock ----------
  clearUi() {
    this.d = { mode: "watch", title: ["", ""], text: ["", ""], actions: [], goal: null, rule: null, cls: "" };
    this.el.ctl.innerHTML = "";
    this.el.hud.innerHTML = "";
    this.hudStats = null;
    this.onLangHooks = [];
    this.keyFns = [];
    this.nextResolve = null;
    this.render();
  }
  render() {
    const d = this.d, e = this.el;
    e.dock.className = "dock " + (d.cls || "");
    e.mode.innerHTML = `<b class="${d.mode === "you" ? "you" : ""}">${d.mode === "you" ? t("Your turn", "دورك") : d.mode === "done" ? t("Done", "تم") : t("Watch", "شاهد")}</b>`;
    e.title.textContent = t(...d.title);
    e.text.innerHTML = t(...d.text);
    if (d.goal) {
      const g = d.goal, p = Math.max(0, Math.min(1, g.value / g.target));
      e.goal.hidden = false;
      e.goal.className = "goal" + (g.value >= g.target ? " met" : "");
      e.goal.style.setProperty("--p", p * 100 + "%");
      e.goal.innerHTML = `<small><span>${t(...g.label)}</span><bdi>${g.fmt ? g.fmt(g.value) : g.value} / ${g.fmt ? g.fmt(g.target) : g.target}</bdi></small><i></i>`;
    } else e.goal.hidden = true;
    if (d.rule) {
      e.rule.hidden = false;
      e.rule.innerHTML = d.rule.map((r) => `<div><b>${"\u2605".repeat(r.n)}</b><span>${t(...r.text)}</span></div>`).join("");
    } else e.rule.hidden = true;
    e.act.innerHTML = "";
    for (const a of d.actions) {
      if (a.stars != null) {
        const s = document.createElement("div");
        s.className = "stars";
        s.innerHTML = "\u2605".repeat(a.stars) + "<s>" + "\u2605".repeat(3 - a.stars) + "</s>";
        e.act.appendChild(s);
        continue;
      }
      const b = document.createElement("button");
      b.className = "btn " + (a.kind || "");
      b.textContent = t(...a.label);
      b.onclick = a.fn;
      if (a.off) b.disabled = true;
      e.act.appendChild(b);
    }
  }
  set(patch) { Object.assign(this.d, patch); this.render(); }
  // Show an explanation. With {next} it waits for the Next button (the watch phase).
  async say(title, text, o = {}) {
    const my = this.token;
    this.set({ mode: o.mode || "watch", title, text, cls: o.cls || "" });
    if (!o.next) return;
    await new Promise((res, rej) => {
      const acts = [{ label: o.last ? ["My turn", "دوري"] : ["Next", "التالي"], kind: "primary next", fn: () => res() }];
      if (o.skip !== false && !o.last) acts.unshift({ label: ["Skip", "تخطَّ"], kind: "ghost", fn: () => rej(SKIP) });
      this.set({ actions: acts });
      this.nextResolve = res;
      const key = (e) => { if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight" || e.key === "ArrowLeft" && state.lang === "ar") { e.preventDefault(); res(); } };
      this.keyFns.push(key);
    });
    if (my !== this.token) throw CANCEL;
    this.set({ actions: [] });
  }
  // The "watch" part can be skipped; the code after it must build its own scene.
  async watch(fn) {
    try { if (!this.replay) await fn(); } catch (e) { if (e !== SKIP) throw e; }
    this.stage.reset();
    this.clearUi();
  }
  you(title, text) { this.set({ mode: "you", title, text, cls: "", actions: [] }); }
  setText(text, cls = "") { this.set({ text, cls }); }
  bad(text) {
    this.set({ text, cls: "bad" });
    clearTimeout(this._b);
    this._b = setTimeout(() => this.d.cls === "bad" && this.set({ cls: "" }), 1400);
  }
  goal(label, value, target, fmt) { this.set({ goal: { label, value, target, fmt } }); }
  goalValue(v) { if (this.d.goal) { this.d.goal.value = v; this.render(); } }
  actions(list) { this.set({ actions: list }); }
  controls(html) { this.el.ctl.innerHTML = html; applyLang(this.el.ctl); return this.el.ctl; }
  // A hint chip appears after a short while and can be pressed again for a fresh suggestion.
  hint(fn, { delay = 8000 } = {}) {
    clearTimeout(this._h);
    const my = this.token;
    this.showHint = () => {
      if (this.el.ctl.querySelector(".hint")) return;
      const b = document.createElement("button");
      b.className = "chip hint";
      b.innerHTML = `${bi("Hint", "تلميح")}`;
      let used = false;
      b.onclick = () => { if (!used) { used = true; this.hints++; } fn(); };
      this.el.ctl.appendChild(b);
    };
    this._h = setTimeout(() => my === this.token && this.showHint(), delay);
  }
  // ---------- stars ----------
  // One simple rule per level: a number you can see (moves, wrong picks, score) and two thresholds.
  // It is shown while you play and explained again on the finish card.
  starText(n, th, unit, high) {
    const u = th === 1 ? unit[0].replace(/s\b/, "") : unit[0];
    const en = high ? `${unit[0]} ${th} or more` : th === 0 ? `no ${unit[0]}` : th === 1 ? `1 ${u}` : `${th} ${u} or fewer`;
    const ar = high ? `${unit[1]} ${th} أو أكثر` : th === 0 ? `بدون ${unit[1]}` : th === 1 && unit[0] === "mistakes" ? "خطأ واحد" : `${th} ${unit[1]} أو أقل`;
    return [en, ar];
  }
  starRule([t3, t2], unit, { high = false } = {}) {
    this.rating = { th: [t3, t2], unit, high };
    this.set({ rule: [{ n: 3, text: this.starText(3, t3, unit, high) }, { n: 2, text: this.starText(2, t2, unit, high) }, { n: 1, text: ["any result", "أي نتيجة"] }] });
  }
  // stars for a measured value, plus the sentence that explains them on the finish card
  rate(v, [t3, t2], unit, { high = false } = {}) {
    const ok = (x, th) => (high ? x >= th : x <= th);
    const n = ok(v, t3) ? 3 : ok(v, t2) ? 2 : 1;
    const val = high ? [`${unit[0]} ${v}`, `${unit[1]} ${v}`] : v === 0 ? [`no ${unit[0]}`, `بدون ${unit[1]}`] : [`${v} ${v === 1 ? unit[0].replace(/s\b/, "") : unit[0]}`, `${v} ${unit[1]}`];
    const need = this.starText(0, n === 1 ? t2 : t3, unit, high);
    this.why = n === 3
      ? [`${val[0]}.`, `${val[1]}.`]
      : [`${val[0]}. For ${n === 1 ? "2" : "3"} stars: ${need[0]}.`, `${val[1]}. من أجل ${n === 1 ? "نجمتين" : "3 نجوم"}: ${need[1]}.`];
    return n;
  }
  // The finish: stars, a green dock, and the way on.
  win(stars, text) {
    this._winArgs = [stars, text];
    this._whyKeep = this.why;
    clearTimeout(this._h);
    const lv = this.levels[this.i];
    this.save[lv.id] = Math.max(this.save[lv.id] || 0, stars);
    localStorage.setItem(STORE, JSON.stringify(this.save));
    const last = this.i === this.levels.length - 1;
    this.el.ctl.innerHTML = "";
    this.set({ mode: "done", actions: [], goal: null, rule: null });
    const why = this.why; this.why = null;
    this.root.classList.add("won");
    // the explanation is long: show the first two sentences, keep the rest one tap away
    const plain = (x) => t(...x);
    const parts = plain(text).split(/(?<=[.!؟])\s+(?=[A-Z<\u0600-\u06FF])/);
    const w = this.el.win;
    w.hidden = false;
    w.innerHTML = `<div class="win-card">
      <div class="win-stars" aria-label="${stars} / 3">${[1, 2, 3].map((n) => `<span class="${n <= stars ? "on" : ""}" style="--i:${n}">\u2605</span>`).join("")}</div>
      <h2>${t("Level complete", "أنهيت المستوى")}</h2>
      <p class="win-lead">${parts[0] || ""}</p>
      ${parts[1] ? `<p class="win-sub">${parts[1]}</p>` : ""}
      ${parts.length > 2 ? `<details><summary>${t("More", "المزيد")}</summary><p>${parts.slice(2).join(" ")}</p></details>` : ""}
      ${why ? `<p class="win-why">${t(...why)}</p>` : ""}
      <div class="win-act">
        <button class="btn primary next big" data-go>${last ? t("Finish", "إنهاء") : t("Next level", "المستوى التالي")}</button>
        <button class="btn ghost" data-again>${t("Play again", "أعد المحاولة")}</button>
      </div></div>`;
    w.querySelector("[data-go]").onclick = () => (last ? this.close() : this.run(this.i + 1));
    w.querySelector("[data-again]").onclick = () => this.run(this.i, { replay: true });
    w.querySelector("[data-go]").focus({ preventScroll: true });
    this.drawProg();
  }
  // wipe the stars and begin again at level 1 (with its introduction)
  restart() {
    this.save = {};
    localStorage.removeItem(STORE);
    this.run(0);
  }
  hasProgress() { return Object.keys(this.save).length > 0; }
  totalStars() { return this.levels.reduce((n, l) => n + (this.save[l.id] || 0), 0); }
  // ---------- HUD ----------
  hudSet(stats, extra = "") {
    this.el.hud.innerHTML = stats.map((s) => `<div class="stat"><small>${bi(...s.label)}</small><strong class="${s.cls || ""} ${s.sm ? "sm" : ""}">${s.value}</strong></div>`).join("") + extra;
    applyLang(this.el.hud);
  }
  hudValue(i, value, cls = "") {
    const s = this.el.hud.querySelectorAll(".stat strong")[i];
    if (s) { s.textContent = value; s.className = (cls + " " + (s.classList.contains("sm") ? "sm" : "")).trim(); }
  }
  inspect(html) {
    let box = this.el.hud.querySelector(".inspect");
    if (!html) return box && box.remove();
    if (!box) { box = document.createElement("div"); box.className = "inspect"; this.el.hud.appendChild(box); }
    box.innerHTML = html;
    applyLang(box);
  }
  sleep(ms) { const my = this.token; return new Promise((r) => setTimeout(r, ms)).then(() => { if (my !== this.token) throw CANCEL; }); }
}
export { CANCEL };
