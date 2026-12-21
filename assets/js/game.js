// The game runtime: a full-screen 3D stage, a slim progress line and one "dock" that tells you what to do.
// A level is an async function that drives this object: say() something, let you press Next, then hand the
// 3D board over to you with a goal. There is no navigation bar; the game itself is the way forward.
import { Stage, preloadTiles } from "./board3d.js";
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
    this.el = { prog: $("#prog"), mode: $("#d-mode"), title: $("#d-title"), text: $("#d-text"), goal: $("#d-goal"), ctl: $("#d-ctl"), act: $("#d-act"), dock: $("#dock"), hud: $("#hud"), tools: $("#tools"), labels: $("#labels") };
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
    document.body.style.overflow = "";
    this.stage.stop();
    this.onExit && this.onExit();
  }
  unlocked(i) { return this.unlockAll || i === 0 || !!this.save[this.levels[i - 1].id]; }
  async run(i) {
    const my = ++this.token;
    this.i = i;
    this.stage.reset();
    this.hints = 0;
    this.moves = 0;
    this.el.hud.removeAttribute("data-compact");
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
    p.innerHTML = "";
    this.levels.forEach((lv, i) => {
      const b = document.createElement("button");
      const done = this.save[lv.id];
      b.className = i === this.i ? "cur" : done ? "done" : "";
      if (!this.unlocked(i)) b.classList.add("lock");
      b.setAttribute("aria-label", `${i + 1}. ${t(lv.name[0], lv.name[1])}`);
      b.title = `${i + 1}. ${t(lv.name[0], lv.name[1])}`;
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
    mk("", "\u21BA", () => this.stage.resetView(), "Reset view");
    mk("", "\u2715", () => this.close(), "Close");
    this.langBtn.textContent = state.lang === "ar" ? "EN" : "\u0639";
  }
  relang() {
    this.langBtn.textContent = state.lang === "ar" ? "EN" : "\u0639";
    this.render();
    this.drawProg();
    for (const el of [this.el.ctl, this.el.hud, this.el.labels]) applyLang(el);
    this.onLangHooks && this.onLangHooks.forEach((f) => f());
  }
  // ---------- dock ----------
  clearUi() {
    this.d = { mode: "watch", title: ["", ""], text: ["", ""], actions: [], goal: null, cls: "" };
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
    e.mode.innerHTML = `<b class="${d.mode === "you" ? "you" : ""}">${d.mode === "you" ? t("Your turn", "دورك") : d.mode === "done" ? t("Done", "تم") : t("Watch", "شاهد")}</b><span>${this.i + 1} / ${this.levels.length} \u00B7 ${t(...this.levels[this.i].name)}</span>`;
    e.title.textContent = t(...d.title);
    e.text.innerHTML = t(...d.text);
    if (d.goal) {
      const g = d.goal, p = Math.max(0, Math.min(1, g.value / g.target));
      e.goal.hidden = false;
      e.goal.className = "goal" + (g.value >= g.target ? " met" : "");
      e.goal.style.setProperty("--p", p * 100 + "%");
      e.goal.innerHTML = `<small><span>${t(...g.label)}</span><bdi>${g.fmt ? g.fmt(g.value) : g.value} / ${g.fmt ? g.fmt(g.target) : g.target}</bdi></small><i></i>`;
    } else e.goal.hidden = true;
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
      const acts = [{ label: o.last ? ["Start my turn", "ابدأ دورك"] : ["Next", "التالي"], kind: "primary", fn: () => res() }];
      if (o.skip !== false) acts.unshift({ label: ["Skip to my turn", "تخطَّ إلى دورك"], fn: () => rej(SKIP) });
      this.set({ actions: acts });
      this.nextResolve = res;
    });
    if (my !== this.token) throw CANCEL;
    this.set({ actions: [] });
  }
  // The "watch" part can be skipped; the code after it must build its own scene.
  async watch(fn) {
    try { await fn(); } catch (e) { if (e !== SKIP) throw e; }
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
  hint(fn, { delay = 25000 } = {}) {
    clearTimeout(this._h);
    const show = () => {
      const b = document.createElement("button");
      b.className = "chip";
      b.innerHTML = bi("Hint", "تلميح");
      b.onclick = () => { this.hints++; b.remove(); fn(); };
      this.el.ctl.appendChild(b);
    };
    const my = this.token;
    this._h = setTimeout(() => my === this.token && show(), delay);
    this.showHint = show;
  }
  // The finish: stars, a green dock, and the way on.
  win(stars, text) {
    clearTimeout(this._h);
    const lv = this.levels[this.i];
    this.save[lv.id] = Math.max(this.save[lv.id] || 0, stars);
    localStorage.setItem(STORE, JSON.stringify(this.save));
    const last = this.i === this.levels.length - 1;
    this.set({
      mode: "done", cls: "good", text, goal: this.d.goal && { ...this.d.goal, value: this.d.goal.target },
      actions: [{ stars }, ...(this.i < this.levels.length - 1 ? [{ label: ["Next level", "المستوى التالي"], kind: "primary", fn: () => this.run(this.i + 1) }] : [{ label: ["Finish", "إنهاء"], kind: "primary", fn: () => this.close() }]), { label: ["Replay", "أعد المستوى"], fn: () => this.run(this.i) }],
    });
    this.drawProg();
  }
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
