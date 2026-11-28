// The intro, no words: the world's dots fly in and form a map, the notes land on their countries, the map folds
// into a globe, the globe spins and settles exactly where the page's own globe lives, and the page shows through.
// About 4.6 s. A click, key, touch or scroll skips it. It plays on a fresh visit or a reload, not when you come
// back to the home page from inside the site, and never under reduced motion (see the inline script in the page).
(() => {
  const box = document.getElementById('intro'); if (!box) return;
  const RAD = Math.PI / 180, cv = box.querySelector('canvas'), g = cv.getContext('2d');
  // hand over first (the page's globe starts turning under ours, the headline starts flipping), then get out of the way
  const handover = () => { if (handover.done) return; handover.done = true; window.WRLD_INTRO_DONE = true; dispatchEvent(new Event('wrld:intro')); };
  const finish = () => { if (finish.done) return; handover(); finish.done = true; box.remove(); document.documentElement.classList.remove('intro-on'); };
  setTimeout(finish, 7000);                                            // whatever happens, the page is yours after 7 s
  if (!window.WRLD_INTRO || !window.W || !W.AT) return finish();
  scrollTo(0, 0);
  const NOTES = ['USD', 'CAD', 'MXN', 'BRL', 'ARS', 'COP', 'PEN', 'CLP', 'EUR', 'GBP', 'CHF', 'SEK', 'PLN', 'UAH', 'TRY', 'EGP', 'NGN', 'GHS', 'KES', 'ETB', 'ZAR', 'MAD', 'SAR', 'AED', 'PKR', 'INR', 'BDT', 'KZT', 'CNY', 'KRW', 'JPY', 'THB', 'VND', 'PHP', 'IDR', 'MYR', 'AUD', 'NZD'];
  const imgs = {}; NOTES.forEach(c => { const im = new Image(); im.src = W.note(c); imgs[c] = im; });
  const o3 = t => 1 - Math.pow(1 - t, 3), o4 = t => 1 - Math.pow(1 - t, 4), io3 = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const ob = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, seg = (t, a, b) => cl((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
  const unit = (la, lo) => { const a = la * RAD, b = lo * RAD; return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; };
  let d, W0, H0, mw, mh, R0, mob;
  const size = () => { d = Math.min(2, devicePixelRatio || 1); W0 = innerWidth; H0 = innerHeight; mob = W0 < 760; cv.width = W0 * d; cv.height = H0 * d;
    mw = Math.min(W0 * (mob ? .96 : .86), H0 * .6 * 2.69); mh = mw / 2.69; R0 = Math.min(W0, H0) * (mob ? .4 : .33); };
  size(); addEventListener('resize', size);
  const fx = lo => W0 / 2 + lo / 180 * mw / 2, fy = la => H0 / 2 - (la - 11) / 67 * mh / 2;
  // skip on any intent
  let skipAt = 0; const skip = () => { if (!skipAt) skipAt = performance.now(); };
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(e => addEventListener(e, skip, { once: true, passive: true }));

  fetch('/assets/land.json').then(r => r.json()).then(L => {
    // land dots: a 2x2 grid inside each land cell, thinned toward the poles so the globe stays even
    const P = [], h = L.step / 4;
    L.rows.forEach((row, r) => { for (let c = 0; c < row.length; c++) { if (row[c] !== '1') continue;
      for (let i = 0; i < 4; i++) { const la = L.lat0 - r * L.step + (i >> 1 ? -h : h), lo = L.lon0 + c * L.step + (i & 1 ? h : -h);
        if (((c * 37 + r * 91 + i * 53) % 97) / 97 >= Math.cos(la * RAD) * 1.08) continue;
        const ang = Math.random() * 6.283, far = .35 + Math.random() * .8;   // where it flies in from: a ring outside the screen
        P.push({ la, lo, v: unit(la, lo), sx: Math.cos(ang) * far, sy: Math.sin(ang) * far, dl: (lo + 180) / 360 * 380 + Math.random() * 160 }); } } });
    const pins = NOTES.filter(c => W.AT[c]).map((c, i) => { const [la, lo] = W.AT[c]; return { c, la, lo, v: unit(la, lo), i, held: ['USD', 'EUR', 'CHF', 'GBP', 'SGD', 'ZAR', 'BRL', 'IDR'].includes(c) }; });
    const N = P.length, X = new Float32Array(N), Y = new Float32Array(N), A = new Float32Array(N); const B = [[], [], [], [], [], []];
    const arcs = [];
    let t0 = 0;
    function frame(now) {
      if (finish.done) return; requestAnimationFrame(frame); if (!t0) t0 = now; let t = now - t0;
      const tgt = W.globeAt || { cx: W0 * (mob ? .9 : .78), cy: H0 * .42, R: R0 * .9 };
      // the timeline (ms)
      const fold = io3(seg(t, 1500, 2700));                                // flat map -> globe
      const spin = o4(seg(t, 2450, 3900));                                 // a full turn that settles on the page's own angle
      const move = io3(seg(t, 3350, 4250));                                // to where the page's globe lives
      const fade = skipAt ? seg(now - skipAt, 0, 380) : seg(t, 3900, 4500);  // the page shows through
      const yaw = (spin * 338) * RAD, tilt = mix(.22, .4, spin);
      const cx = mix(W0 / 2, tgt.cx, move), cy = mix(H0 / 2, tgt.cy, move), R = mix(R0, tgt.R, move);
      const cyw = Math.cos(yaw), syw = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W0, H0);
      box.style.backgroundColor = `rgba(15,19,17,${1 - fade})`; cv.style.opacity = String(1 - seg(skipAt ? now - skipAt : t, skipAt ? 120 : 4250, skipAt ? 380 : 4600));
      // the planet's disc and limb arrive with the fold
      if (fold > 0) { g.globalAlpha = fold; g.fillStyle = '#0f1311'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.strokeStyle = 'rgba(242,241,236,.1)'; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1; }
      // every dot: flying in, then on the flat map, then folding round the globe
      for (const b of B) b.length = 0;
      for (let i = 0; i < N; i++) { const p = P[i], fly = o3(seg(t, p.dl, p.dl + 760));
        let x = mix(W0 / 2 + p.sx * W0, fx(p.lo), fly), y = mix(H0 / 2 + p.sy * H0, fy(p.la), fly), a = .12 + .5 * fly;
        if (fold > 0) { const v = p.v, rx = v[0] * cyw + v[2] * syw, rz = -v[0] * syw + v[2] * cyw, ry = v[1] * ct - rz * st, z = v[1] * st + rz * ct;
          x = mix(x, cx + rx * R, fold); y = mix(y, cy - ry * R, fold); a = z > 0 ? mix(a, mix(.26 + .7 * z, .16 + .56 * z, move), fold) : a * (1 - fold); }
        if (a < .02) continue; const k = a * 6 / .96 | 0; B[k > 5 ? 5 : k].push(x, y); }
      for (let k = 0; k < 6; k++) { const arr = B[k]; if (!arr.length) continue; const s = (mob ? 1.5 : 1.9) + fold * (1 - move) * .5 - move * .3; g.fillStyle = `rgba(169,191,174,${((k + .5) / 6 * .96).toFixed(3)})`; g.beginPath();
        for (let j = 0; j < arr.length; j += 2) g.rect(arr[j] - s / 2, arr[j + 1] - s / 2, s, s); g.fill(); }
      // the notes land on their countries, ride the fold, then shrink to the globe's pins
      for (const p of pins) { const pop = ob(seg(t, 950 + p.i * 14, 1350 + p.i * 14)); if (pop <= 0) continue;
        let x = fx(p.lo), y = fy(p.la), z = 1;
        if (fold > 0) { const v = p.v, rx = v[0] * cyw + v[2] * syw, rz = -v[0] * syw + v[2] * cyw, ry = v[1] * ct - rz * st; z = v[1] * st + rz * ct; x = mix(x, cx + rx * R, fold); y = mix(y, cy - ry * R, fold); }
        if (z <= .02) continue;
        const na = cl(1 - fold * 1.25) * cl(pop), im = imgs[p.c];
        if (na > .01 && im.complete && im.naturalWidth) { const s = (mob ? 18 : 26) * pop; g.globalAlpha = na; g.drawImage(im, x - s / 2, y - s / 2, s, s); g.globalAlpha = 1; }
        const pa = cl(fold * 1.4 - .4) * z; if (pa > .01) { const s = 2.4 + 2.2 * z; g.fillStyle = p.held ? `rgba(227,192,106,${pa})` : `rgba(242,241,236,${pa * .85})`; g.fillRect(x - s / 2, y - s / 2, s, s); } }
      // while it spins, money moves between them
      if (t > 2700 && t < 3700 && arcs.length < 4 && Math.random() < .08) { const f = pins.filter(p => { const v = p.v, rz = -v[0] * syw + v[2] * cyw; return v[1] * st + rz * ct > .35; });
        if (f.length > 2) { const a = f[Math.random() * f.length | 0], b = f[Math.random() * f.length | 0]; const om = Math.acos(cl(a.v[0] * b.v[0] + a.v[1] * b.v[1] + a.v[2] * b.v[2], -1, 1)); if (a !== b && om > .3) arcs.push({ a: a.v, b: b.v, om, t, gold: b.held }); } }
      for (const r of arcs) { const u = seg(t, r.t, r.t + 700), tail = seg(t, r.t + 350, r.t + 1050); if (tail >= 1) continue; g.lineWidth = 1.3;
        let prev = null; for (let j = 0; j <= 24; j++) { const s = tail + (u - tail) * j / 24, k0 = Math.sin((1 - s) * r.om) / Math.sin(r.om), k1 = Math.sin(s * r.om) / Math.sin(r.om), hh = 1 + .22 * Math.sin(Math.PI * s);
          const v = [(r.a[0] * k0 + r.b[0] * k1) * hh, (r.a[1] * k0 + r.b[1] * k1) * hh, (r.a[2] * k0 + r.b[2] * k1) * hh];
          const rx = v[0] * cyw + v[2] * syw, rz = -v[0] * syw + v[2] * cyw, ry = v[1] * ct - rz * st, x = cx + rx * R, y = cy - ry * R;
          if (prev) { g.strokeStyle = r.gold ? `rgba(227,192,106,${.1 + .7 * j / 24})` : `rgba(169,191,174,${.1 + .7 * j / 24})`; g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(x, y); g.stroke(); } prev = [x, y]; } }
      if (skipAt || t > 4200) handover();
      if ((skipAt && now - skipAt > 400) || t > 4650) finish();
    }
    requestAnimationFrame(frame);
  }).catch(finish);
})();
