// The hero globe: WRLD's dot-matrix world turning behind the headline. Every currency is pinned at home;
// arcs (illustrative, like the map's) land on a currency and show today's real rate for it.
// Scrolling spins it, the pointer tilts it. ~30 fps, paused off-screen and in hidden tabs; one still frame
// under reduced motion.
(() => {
  const cv = document.getElementById('globe'), hero = document.querySelector('.hero2'), dep = document.getElementById('dep'), HZ = cv && cv.dataset.mode === 'horizon';
  if (!cv || (!hero && !HZ) || !window.W || !W.AT) return;
  const g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, RAD = Math.PI / 180;
  const pts = [], grat = [], arcs = [], marks = [];
  const pins = Object.entries(W.AT).map(([c, [la, lo]]) => ({ c, v: unit(la, lo), ok: true, held: false }));
  let hold = !!window.WRLD_INTRO && !HZ, handed = false, d = 1, Wc = 0, Hc = 0, cut = 1e9, R = 300, cx = 0, cy = 0, mob = false, vis = true, hidden = false, last = 0, t0 = 0, nextArc = 0, reg = null;
  let PV = new Float32Array(0), PD = new Float32Array(0), BX = PV, BY = PV; const BN = new Int32Array(6);
  let px = .5, py = .5, ex = .5, ey = .5, cyw = 1, syw = 0, ct = 1, st = 0;
  function unit(la, lo) { const a = la * RAD, b = lo * RAD; return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; }
  // spin about the pole, then tilt the north toward the viewer
  const rot = v => { const x = v[0] * cyw + v[2] * syw, z = -v[0] * syw + v[2] * cyw; return [x, v[1] * ct - z * st, v[1] * st + z * ct]; };
  const arcPt = (a, s) => { const k0 = Math.sin((1 - s) * a.om) / Math.sin(a.om), k1 = Math.sin(s * a.om) / Math.sin(a.om), h = 1 + a.h * Math.sin(Math.PI * s);
    return [(a.va[0] * k0 + a.vb[0] * k1) * h, (a.va[1] * k0 + a.vb[1] * k1) * h, (a.va[2] * k0 + a.vb[2] * k1) * h]; };

  function size() {
    const vw = document.documentElement.clientWidth, main = cv.parentElement; mob = vw < 760; d = Math.min(1.5, devicePixelRatio || 1);
    if (HZ) { Wc = innerWidth; Hc = innerHeight; cv.width = Math.round(Wc * d); cv.height = Math.round(Hc * d); cut = Hc - 76;
      R = Math.max(Hc * .72, Wc * (mob ? .8 : .4)); cx = Wc / 2; cy = Hc * (mob ? .7 : .64) + R; return; }
    const mt = main.getBoundingClientRect().top + scrollY, hr = hero.getBoundingClientRect(), ht = hr.top + scrollY;
    const bottom = dep ? dep.getBoundingClientRect().top + scrollY + 120 : ht + 760;
    Wc = main.clientWidth; Hc = Math.round(bottom); cut = dep ? dep.getBoundingClientRect().top + scrollY - 34 : 1e9;
    cv.style.top = -mt + 'px'; cv.style.height = Hc + 'px'; cv.width = Math.round(Wc * d); cv.height = Math.round(Hc * d);
    R = mob ? Math.min(250, vw * .58) : Math.max(250, Math.min(360, vw * .24));
    cx = mob ? vw - R * .34 : hr.right - R * .5;
    cy = mob ? ht + R * .46 : ht + R * .84; W.globeAt = { cx, cy, R };
  }

  function spawn(T) {
    const Y0 = cy - (HZ ? 0 : scrollY * .14), front = pins.filter(p => p.ok).map(p => ({ p, q: rot(p.v) })).filter(o => o.q[2] > .3 && Y0 - o.q[1] * R < cut - 10 && Y0 - o.q[1] * R > 70 && cx + o.q[0] * R > 20 && cx + o.q[0] * R < Wc - 20);
    for (let n = 0; n < 14 && front.length > 1; n++) {
      const A = front[Math.random() * front.length | 0].p, B = front[Math.random() * front.length | 0].p; if (A === B) continue;
      const om = Math.acos(Math.max(-1, Math.min(1, A.v[0] * B.v[0] + A.v[1] * B.v[1] + A.v[2] * B.v[2])));
      if (om < 16 * RAD || om > 100 * RAD) continue;
      arcs.push({ b: B, va: A.v, vb: B.v, om, h: .06 + .24 * om / (100 * RAD), t: T, dur: 1 + om * 1.2, gold: B.held }); break;
    }
    nextArc = T + (mob ? 1.5 : .8) + Math.random() * .9;
  }

  function frame(now) {
    if (!still) requestAnimationFrame(frame);
    if (hold || !vis || hidden || (now - last < 33 && !still)) return; last = now; if (!t0) t0 = now;
    const T = (now - t0) / 1000, k = HZ ? 1.3 : mob ? .62 : 1, intro = still || handed ? 1 : Math.min(1, T / 1.5);
    ex += (px - ex) * .05; ey += (py - ey) * .05;
    const yaw = -22 * RAD + T * .1 + (HZ ? 0 : scrollY * .0018) + (ex - .5) * .45, tl = (HZ ? -.55 : .4) + (ey - .5) * .16;
    cyw = Math.cos(yaw); syw = Math.sin(yaw); ct = Math.cos(tl); st = Math.sin(tl);
    const X0 = cx, Y0 = cy - (HZ ? 0 : scrollY * .14), P = q => [X0 + q[0] * R, Y0 - q[1] * R];
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, Wc, Hc);
    // the planet: a disc of the page colour (the rain falls behind it) and one hairline limb
    g.fillStyle = '#0f1311'; g.beginPath(); g.arc(X0, Y0, R, 0, 7); g.fill();
    g.strokeStyle = `rgba(242,241,236,${.1 * k})`; g.lineWidth = 1; g.stroke();
    // the graticule, barely there
    g.fillStyle = `rgba(242,241,236,${.07 * k * intro})`; g.beginPath();
    for (const v of grat) { const q = rot(v); if (q[2] > 0) { const [x, y] = P(q); g.rect(x - .6, y - .6, 1.2, 1.2); } } g.fill();
    // land, bucketed by depth so the limb stays dark and the middle bright
    const N = PD.length; BN.fill(0);
    for (let i = 0; i < N; i++) { if (PD[i] > intro) continue; const a = PV[i * 3], b = PV[i * 3 + 1], c = PV[i * 3 + 2];
      const x = a * cyw + c * syw, z = -a * syw + c * cyw, y = b * ct - z * st, z2 = b * st + z * ct; if (z2 <= 0) continue;
      const k6 = z2 * 6 | 0, bk = k6 > 5 ? 5 : k6, j = bk * N + BN[bk]++; BX[j] = X0 + x * R; BY[j] = Y0 - y * R; }
    for (let i = 0; i < 6; i++) { const z = (i + .5) / 6, s = 1 + 1.3 * z, h2 = s / 2; g.fillStyle = `rgba(169,191,174,${(.16 + .56 * z) * k})`; g.beginPath();
      for (let j = i * N, e = i * N + BN[i]; j < e; j++) g.rect(BX[j] - h2, BY[j] - h2, s, s); g.fill(); }
    // every currency at home: gold where it is held as a real stablecoin
    for (const p of pins) { if (!p.ok) continue; const q = rot(p.v); if (q[2] < .05) continue; const [x, y] = P(q), s = 2.4 + 2.2 * q[2];
      g.fillStyle = p.held ? `rgba(227,192,106,${(.4 + .6 * q[2]) * k * intro})` : `rgba(242,241,236,${(.25 + .55 * q[2]) * k * intro})`; g.fillRect(x - s / 2, y - s / 2, s, s); }
    // arcs
    if (!still && T > 1.6 && T > nextArc && arcs.length < (mob ? 2 : 4)) spawn(T);
    for (let i = arcs.length - 1; i >= 0; i--) { const a = arcs[i], u = (T - a.t) / a.dur, head = Math.min(1, u), tail = Math.max(0, Math.min(1, (u - .4) / .75));
      if (tail >= 1) { arcs.splice(i, 1); continue; }
      if (u >= 1 && !a.landed) { a.landed = true; marks.push({ p: a.b, t: T }); }
      const N = 30, rgb = a.gold ? '227,192,106' : '169,191,174'; let prev = null; g.lineWidth = 1.3;
      for (let j = 0; j <= N; j++) { const q = rot(arcPt(a, tail + (head - tail) * j / N));
        if (q[2] < 0 && q[0] * q[0] + q[1] * q[1] < 1) { prev = null; continue; }   // behind the planet
        const xy = P(q); if (prev) { g.strokeStyle = `rgba(${rgb},${(.06 + .74 * j / N) * k})`; g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(xy[0], xy[1]); g.stroke(); } prev = xy; }
      if (u < 1 && prev) { g.fillStyle = `rgba(242,241,236,${.95 * k})`; g.fillRect(prev[0] - 1.6, prev[1] - 1.6, 3.2, 3.2); }
    }
    // landings: a ring, then the currency's real rate for a moment
    for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i], age = T - m.t; if (age > 2.4) { marks.splice(i, 1); continue; }
      const q = rot(m.p.v); if (q[2] < .05) continue; const [x, y] = P(q);
      if (age < .8) { g.strokeStyle = `rgba(242,241,236,${.6 * (1 - age / .8) * k})`; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 3 + age * 24, 0, 7); g.stroke(); }
      const c = reg && reg.by[m.p.c]; if (!c || !c.perUsd || y + (HZ ? 0 : scrollY * .14) > cut) continue;   // no chips over the board
      const al = Math.min(1, age * 5) * Math.min(1, (2.4 - age) * 2.5) * k, txt = `${m.p.c}  ${W.rate(c.perUsd).trim()}`;
      g.font = `500 ${mob ? 10 : 11}px JB, ui-monospace, monospace`; const tw = g.measureText(txt).width;
      const lim = Math.min(Wc, innerWidth) - 8, bw = tw + 14; if (x > lim + 4) continue;   // a pin past the edge keeps its ring, not its chip
      const lx = Math.max(8, Math.min(lim - bw, x + 9 + bw > lim ? x - 9 - bw : x + 9));
      g.fillStyle = `rgba(27,34,30,${.94 * al})`; g.fillRect(lx, y - 22, tw + 14, 19);
      g.strokeStyle = `rgba(242,241,236,${.16 * al})`; g.strokeRect(lx + .5, y - 21.5, tw + 13, 18);
      g.fillStyle = m.p.held ? `rgba(227,192,106,${al})` : `rgba(242,241,236,${al})`; g.fillText(txt, lx + 7, y - 8.5); }
  }

  // the intro hands its globe over to this one: same place, same turn, so the swap can't be seen
  addEventListener('wrld:intro', () => { hold = false; handed = true; t0 = 0; cv.style.transition = 'none'; cv.classList.add('on'); });
  fetch('/assets/land.json').then(r => r.json()).then(L => {
    const h = L.step / 4;
    L.rows.forEach((row, r) => { for (let c = 0; c < row.length; c++) { if (row[c] !== '1') continue;
      for (let i = 0; i < 4; i++) { const la = L.lat0 - r * L.step + (i >> 1 ? -h : h), lo = L.lon0 + c * L.step + (i & 1 ? h : -h);
        if (((c * 37 + r * 91 + i * 53) % 97) / 97 < Math.cos(la * RAD) * 1.08) pts.push({ v: unit(la, lo), dl: Math.random() }); } } });
    PV = new Float32Array(pts.length * 3); PD = new Float32Array(pts.length); BX = new Float32Array(pts.length * 6); BY = new Float32Array(pts.length * 6);
    pts.forEach((p, i) => { PV.set(p.v, i * 3); PD[i] = p.dl; }); pts.length = 0;
    for (let la = -60; la <= 60; la += 30) for (let lo = -180; lo < 180; lo += 2.5) grat.push(unit(la, lo));
    for (let lo = -180; lo < 180; lo += 30) for (let la = -78; la <= 78; la += 2.5) grat.push(unit(la, lo));
    size(); setTimeout(size, 700); addEventListener('resize', size);
    addEventListener('pointermove', e => { px = e.clientX / innerWidth; py = e.clientY / innerHeight; }, { passive: true });
    document.addEventListener('visibilitychange', () => { hidden = document.hidden; });
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; }).observe(cv);
    cv.classList.add('on'); requestAnimationFrame(frame);
  }).catch(() => {});
  W.registry().then(r => { reg = r; pins.forEach(p => { const c = r.by[p.c]; p.ok = !!c; p.held = !!(c && c.held); }); }).catch(() => {});
})();
