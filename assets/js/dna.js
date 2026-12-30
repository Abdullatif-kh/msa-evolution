// The DNA in the introduction: drawn with plain canvas, so it is there with the first paint and needs no library.
// It is built like the real molecule: 10.5 pairs in a turn, a wide and a narrow groove, one ring for C and T,
// two joined rings for A and G, two hydrogen bonds between A and T and three between G and C.
(function () {
  // codes for M G D V E K G K K I F I, the first letters of human cytochrome c (the protein shown below it)
  const SEQ = "ATGGGTGATGTTGAGAAAGGCAAGAAGATTTTTATT", PAIR = { A: "T", T: "A", G: "C", C: "G" };
  const cv = document.getElementById("dna"), g = cv.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TURN = (Math.PI * 2) / 10.5, RISE = 0.34, GROOVE = 2.5;
  let W = 0, H = 0, dpr = 1, col = {}, spin = 0.6, push = 0, last = 0, seen = true, raf = 0;

  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`;
  function colours() {
    const s = getComputedStyle(document.documentElement), v = (n) => rgb(s.getPropertyValue(n).trim());
    col = { bg: v("--bg"), A: v("--dna-a"), C: v("--dna-c"), G: v("--dna-g"), T: v("--dna-t"), s1: v("--strand-1"), s2: v("--strand-2"), ink: v("--dna-ink"), bond: v("--muted") };
  }
  const ring = (n, cx, r, turn) => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * Math.PI * 2; return [cx + Math.cos(a) * r, Math.sin(a) * r]; });
  // flat outlines of the bases, measured from the backbone inward
  const HEX = ring(6, 0.36, 0.2, 0), PURINE = [ring(5, 0.27, 0.165, Math.PI / 5), ring(6, 0.56, 0.2, 0)];

  function draw() {
    const wide = innerWidth <= 860 && innerHeight > 480;   // on phones it lies across the page
    const tilt = wide ? 1.25 : 0.3, lean = 0.5;           // direction on the page, and toward the viewer
    const R = wide ? Math.min(H * 0.33, W * 0.3) : Math.min(W * 0.3, H * 0.21);
    const reach = Math.hypot(W, H) / 2 / R + 1.4, n = Math.ceil(reach / RISE);
    const ct = Math.cos(tilt), st = Math.sin(tilt), cl = Math.cos(lean), sl = Math.sin(lean);
    const P = (x, y, z) => {
      const y1 = y * cl - z * sl, z1 = y * sl + z * cl, k = 7 / (7 - z1);
      return [W / 2 + (x * ct - y1 * st) * R * k, H / 2 + (x * st + y1 * ct) * R * k, z * cl, k];
    };
    const items = [], fog = (z) => Math.max(0, Math.min(0.72, (0.75 - z) * 0.42));
    const strand = (off, c) => {
      let a = null;
      for (let i = -n * 3; i <= n * 3; i++) {
        const t = i / 3, th = t * TURN + spin + off, b = P(Math.cos(th), t * RISE, Math.sin(th));
        if (a) items.push({ z: (a[2] + b[2]) / 2, a, b, c });
        a = b;
      }
    };
    strand(0, col.s1); strand(GROOVE, col.s2);
    for (let i = -n; i <= n; i++) {
      const th = i * TURN + spin, y = i * RISE, one = SEQ[(((i + 14) % SEQ.length) + SEQ.length) % SEQ.length], two = PAIR[one];
      const p = [Math.cos(th), Math.sin(th)], q = [Math.cos(th + GROOVE), Math.sin(th + GROOVE)];
      const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
      const at = (from, dir) => ([u, v]) => P(from[0] + ux * u * dir - uz * v * dir, y, from[1] + uz * u * dir + ux * v * dir);
      const base = (ch, from, dir) => {
        const to = at(from, dir), big = ch === "A" || ch === "G", k = len / 1.9, sc = ([u, v]) => to([u * k * 1.12, v * k * 1.12]);
        const polys = (big ? PURINE : [HEX]).map((r) => r.map(sc)), mid = sc([big ? 0.5 : 0.36, 0]);
        items.push({ z: mid[2], polys, stem: [to([0, 0]), sc([big ? 0.12 : 0.17, 0])], c: col[ch], ch, mid });
        return (big ? 0.76 : 0.56) * k * 1.12;
      };
      const e1 = base(one, p, 1), e2 = len - base(two, q, -1), to = at(p, 1), m = to([(e1 + e2) / 2, 0]);
      const bonds = one === "A" || one === "T" ? [-0.07, 0.07] : [-0.12, 0, 0.12];
      items.push({ z: m[2], bonds: bonds.map((v) => [to([e1 + 0.02, v]), to([e2 - 0.02, v])]) });
      items.push({ z: Math.sin(th) + 0.01, dot: P(p[0], y, p[1]), c: col.s1 }, { z: Math.sin(th + GROOVE) + 0.01, dot: P(q[0], y, q[1]), c: col.s2 });
    }
    items.sort((a, b) => a.z - b.z);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineCap = g.lineJoin = "round";
    const line = (a, b, w, c) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
    for (const o of items) {
      const f = fog(o.z);
      if (o.a) line(o.a, o.b, R * 0.13 * o.a[3], mix(o.c, col.bg, f));
      else if (o.dot) {
        const [x, y, , k] = o.dot, r = R * 0.115 * k;
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = mix(o.c, col.bg, f); g.fill();
        g.beginPath(); g.arc(x - r * 0.25, y - r * 0.3, r * 0.42, 0, 7); g.fillStyle = mix(mix2(o.c, 0.4), col.bg, f); g.fill();
      } else if (o.bonds) for (const [a, b] of o.bonds) line(a, b, R * 0.022, mix(col.bond, col.bg, f));
      else {
        const c = mix(o.c, col.bg, f), edge = mix(mix2(o.c, 0.35), col.bg, f);
        line(o.stem[0], o.stem[1], R * 0.05, c);
        for (const p of o.polys) {
          g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath();
          g.fillStyle = c; g.fill(); g.lineWidth = R * 0.022; g.strokeStyle = edge; g.stroke();
        }
        if (o.z > 0.1) {
          g.globalAlpha = Math.min(1, (o.z - 0.1) * 4);
          g.font = `600 ${R * 0.19 * o.mid[3]}px Geologica, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
          g.fillStyle = mix(col.ink, o.c, 0); g.fillText(o.ch, o.mid[0], o.mid[1] + R * 0.01); g.globalAlpha = 1;
        }
      }
    }
  }
  const mix2 = (c, k) => c.map((v) => v + (255 - v) * k);

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    push *= Math.pow(0.12, dt);
    spin += dt * (0.22 + push);
    draw();
    tick();
  }
  const tick = () => { if (!raf && seen && !still) raf = requestAnimationFrame(frame); };
  function size() {
    const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (!w || (w === W && h === H && d === dpr)) return;
    W = w; H = h; dpr = d; cv.width = w * d; cv.height = h * d;
    draw();
  }
  colours();
  size();
  new ResizeObserver(size).observe(cv);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; tick(); }).observe(cv);
  // moving across the page turns it, like rolling the molecule under your hand
  let px = null;
  addEventListener("pointermove", (e) => { if (px !== null && seen) push = Math.max(-3, Math.min(3, push + (e.clientX - px) * -0.006)); px = e.clientX; }, { passive: true });
  addEventListener("themechange", () => { colours(); draw(); });
  document.fonts.ready.then(draw);
})();
