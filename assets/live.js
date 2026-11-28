// WRLD live data, shared by the home, rates and reserve pages. Everything here is real:
//  · sub()   one 30 s poll of /api/wrld?a=live (SOL and the stablecoins the reserve buys, from Jupiter)
//  · desk()  each stablecoin priced live against the day's reference rate, with 24h volume, liquidity and holders
//  · year()  a year of the dollar against 29 currencies (ECB reference rates): a chart that cycles, and the movers
//  · sol()   1 SOL in every currency, flapping through them
//  · hall()  the fewest and the most notes per dollar, as bars
(() => {
  const { $, $$, esc, api, usd, big, num, rate, local, note, RM } = W;
  const L = W.live = {};
  L.sub = W.liveSub; L.last = W.liveLast;
  const ago = t => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? s + 's ago' : Math.round(s / 60) + 'm ago'; };
  // a chip that says how fresh the live data is, ticking every second
  L.chip = el => { if (!el) return; const tick = () => { const last = W.liveLast(), failed = W.liveFailed(); el.innerHTML = last ? `<i></i>LIVE · ${ago(last.at)}` : failed ? '<i class="off"></i>OFFLINE · retrying' : '<i></i>CONNECTING'; el.classList.toggle('off', !last && failed); };
    tick(); setInterval(tick, 1000); L.sub(tick); };
  const px = v => v == null ? '—' : v >= 100 ? usd(v, 2) : v >= 1 ? usd(v, 4) : v >= .01 ? usd(v, 5) : usd(v, 8);
  L.px = px;
  // set text, and flash when a live number moves
  const set = (el, txt, dir) => { if (!el || el.textContent === txt) return; const was = el.textContent; el.textContent = txt;
    if (was !== '—' && was !== '' && !RM) { el.classList.remove('fu', 'fd'); void el.offsetWidth; el.classList.add(dir > 0 ? 'fu' : 'fd'); } };

  // ---------------------------------------------------------------- the flipping headline: EVERY <currency> / ON EARTH., tiles spin when touched
  const WORDS = ['CURRENCY', 'DOLLAR', 'EURO', 'YEN', 'POUND', 'LIRA', 'NAIRA', 'RUPEE', 'PESO', 'FRANC', 'WON', 'RAND', 'REAL', 'BAHT', 'DONG', 'RIAL', 'CURRENCY'];
  const LINE2 = ['ON EARTH.', 'ON SOLANA.', 'ON EARTH.', 'IN A COIN.'];
  L.headline = (l1, l2) => { if (!l1 || !l2) return;
    const w1 = Math.max(...WORDS.map(w => ('EVERY ' + w).length)), w2 = Math.max(...LINE2.map(s => s.length));
    Flap.set(l1, '', { len: w1, blank: true }); Flap.set(l2, '', { len: w2, blank: true });
    W.afterIntro(() => { Flap.set(l1, 'EVERY CURRENCY', { len: w1, spins: 9, stagger: 45, blank: true }); Flap.set(l2, 'ON EARTH.', { len: w2, spins: 9, stagger: 45, blank: true }); });
    [l1, l2].forEach(line => line.addEventListener('mouseover', e => { const t = e.target.closest('.ft'); if (!t || t._spin || RM) return; const b = t.firstChild, keep = t.dataset.c || ' '; if (keep === ' ') return;
      t._spin = true; let k = 0; const CH = '$€¥£₺₦₹₩฿₱ABCDEFGHIJKLMNOPQRSTUVWXYZ'; const step = () => { b.textContent = k < 5 ? CH[Math.floor(Math.random() * CH.length)] : keep; t.classList.remove('go'); void t.offsetWidth; t.classList.add('go'); if (k++ < 5) setTimeout(step, 55); else t._spin = false; }; step(); }));
    if (RM) return; let k = 1, j = 0;
    setInterval(() => { if (document.hidden) return; const w = WORDS[k++ % WORDS.length]; Flap.set(l1, 'EVERY ' + w, { len: w1, spins: 4, stagger: 30, blank: true });
      if (w === 'CURRENCY') { j++; Flap.set(l2, LINE2[j % LINE2.length], { len: w2, spins: 4, stagger: 30, blank: true }); } }, 2600); };

  // ---------------------------------------------------------------- the tape: SOL and the reserve's stablecoins live, then every rate
  L.ticker = (el, reg) => { if (!el) return;
    const lv = `<span class="lv" data-k="SOL"><b>SOL</b><i>—</i></span>` + reg.currencies.filter(c => c.held && c.code !== 'USD').map(c => `<span class="lv" data-k="${esc(c.held.symbol)}"><img src="${note(c.code)}" alt="" loading="lazy"><b>${esc(c.held.symbol)}</b><i>—</i></span>`).join('');
    const items = reg.currencies.filter(c => c.perUsd).map(c => `<a href="/currency?c=${c.code}"><img src="${note(c.code)}" alt="" loading="lazy"><b>${c.code}</b>${rate(c.perUsd)}</a>`).join('');
    el.innerHTML = lv + items + lv + items;
    L.sub(v => { if (!v) return; const put = (k, p, ch) => $$(`[data-k="${k}"] i`, el).forEach(i => { i.textContent = px(p) + (ch == null ? '' : (ch < 0 ? ' ▼' : ' ▲') + Math.abs(ch).toFixed(2) + '%'); i.className = ch == null ? '' : ch < 0 ? 'dn' : 'up'; });
      if (v.sol) put('SOL', v.sol.price, v.sol.change); v.stables.forEach(x => { if (x.code !== 'USD') put(x.symbol, x.price, x.change); }); }); };

  // ---------------------------------------------------------------- the stablecoin desk
  L.desk = (el, reg) => {
    const held = reg.currencies.filter(c => c.held), prev = {};
    el.innerHTML = held.map(c => `<div class="dk" data-c="${c.code}"><img src="${note(c.code)}" alt="" width="40" height="40"><a class="nm" href="/currency?c=${c.code}"><b>${esc(c.name)}</b><small>${c.code}<span class="dr2"> · 1 USD = ${rate(c.perUsd)}</span></small></a>
      <a class="tk" href="https://solscan.io/token/${c.held.mint}" target="_blank" rel="noopener"><b>${esc(c.held.symbol)}</b><small>${esc(c.held.issuer)} ↗</small></a>
      <span class="r mono px">—</span><span class="pg"><span class="meter"><i></i></span><em class="mono">—</em></span><span class="r mono vol">—</span><span class="r mono liq">—</span><span class="r mono hol">—</span></div>`).join('');
    L.sub(v => { if (!v) return; for (const s of v.stables) { const row = el.querySelector(`[data-c="${s.code}"]`), c = reg.by[s.code]; if (!row || !c) continue;
      const ref = c.perUsd ? 1 / c.perUsd : null, dev = s.price != null && ref ? (s.price / ref - 1) * 100 : null;
      set(row.querySelector('.px'), px(s.price), s.price - (prev[s.code] || s.price)); prev[s.code] = s.price;
      const pg = row.querySelector('.pg'), m = pg.querySelector('.meter i');
      pg.querySelector('em').textContent = dev == null ? '—' : (dev >= 0 ? '+' : '−') + Math.abs(dev).toFixed(2) + '%';
      pg.className = 'pg ' + (dev == null ? '' : Math.abs(dev) < .5 ? 'ok' : Math.abs(dev) < 2 ? 'warn' : 'bad');
      if (dev != null) { const x = Math.max(-3, Math.min(3, dev)) / 3 * 50; m.style.left = (x < 0 ? 50 + x : 50) + '%'; m.style.width = Math.max(2, Math.abs(x)) + '%'; }
      set(row.querySelector('.vol'), s.volume ? big(s.volume) : '$0', 1); set(row.querySelector('.liq'), big(s.liquidity), 1); set(row.querySelector('.hol'), num(s.holders, 0), 1); } });
  };

  // ---------------------------------------------------------------- 1 SOL in every currency
  const SOLC = ['USD', 'EUR', 'JPY', 'GBP', 'TRY', 'NGN', 'INR', 'BRL', 'KRW', 'ARS', 'CHF', 'MXN', 'ZAR', 'IDR', 'EGP', 'VND', 'PHP', 'CNY'];
  L.sol = (root, reg) => { const vEl = $('.solv', root), cEl = $('.solc', root), nEl = $('.soln', root), sEl = $('.sols', root); let k = 0, sol = null;
    const show = () => { if (sol == null) return; const c = reg.by[SOLC[k % SOLC.length]]; if (!c || !c.perUsd) { k++; return; } const v = sol * c.perUsd;
      Flap.set(vEl, num(v, v >= 1000 ? 0 : 2).padStart(9), { len: 9, spins: 5, stagger: 22, blank: true }); Flap.set(cEl, c.code, { len: 3, spins: 5, stagger: 40 }); nEl.textContent = c.name; };
    L.sub(v => { if (!v || !v.sol || v.sol.price == null) { if (sol == null) sEl.textContent = 'Jupiter didn’t answer. Retrying.'; return; }
      const first = sol == null; sol = v.sol.price; const ch = v.sol.change;
      sEl.innerHTML = `1 SOL = <b>${usd(sol, 2)}</b> <span class="${ch < 0 ? 'dn' : 'up'}">${ch == null ? '' : (ch < 0 ? '▼ ' : '▲ ') + Math.abs(ch).toFixed(2) + '% 24h'}</span> · live from Jupiter, in today's rates`;
      if (first) show(); });
    if (!RM) setInterval(() => { if (!document.hidden && sol != null) { k++; show(); } }, 2600);
  };

  // ---------------------------------------------------------------- a year of the dollar
  L.year = (root, reg) => api('hist').then(h => {
    const codes = Object.keys(h.series).filter(c => reg.by[c] && c !== 'USD' && h.series[c].every(x => x > 0));
    const rows = codes.map(c => { const s = h.series[c], a = s[0], b = s[s.length - 1]; return { c, cur: reg.by[c], s, a, b, ch: (a / b - 1) * 100 }; });
    const months = h.dates.map(d => new Date(d + 'T00:00:00Z'));
    const svg = $('.wsvg', root), list = $('.wrows', root), seg = $('.wseg', root), xs = $('.wx', root);
    let mode = 'dn', cur = null, pts = null, hold = 0, inView = false, revealed = RM;
    const mark = () => $$('.wr', list).forEach(b => b.classList.toggle('on', b.dataset.c === (cur && cur.c)));
    // axis: six month labels
    const idx = [0, 1, 2, 3, 4, 5].map(i => Math.round(i * (months.length - 1) / 5));
    xs.innerHTML = idx.map(i => `<span>${months[i].toLocaleString('en', { month: 'short', year: i === 0 || months[i].getUTCMonth() === 0 ? '2-digit' : undefined, timeZone: 'UTC' })}</span>`).join('');
    const spark = r => { const v = r.s.map(x => r.a / x - 1), lo = Math.min(...v), hi = Math.max(...v), sp = hi - lo || 1;
      return `<svg viewBox="0 0 100 30" preserveAspectRatio="none"><path pathLength="1" d="${v.map((y, i) => (i ? 'L' : 'M') + (i / (v.length - 1) * 100).toFixed(1) + ' ' + (27 - (y - lo) / sp * 24).toFixed(1)).join('')}"/></svg>`; };
    const pct = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1) + '%';
    function fill() { const sorted = rows.slice().sort((a, b) => mode === 'dn' ? a.ch - b.ch : b.ch - a.ch).slice(0, 8);
      list.innerHTML = sorted.map((r, i) => `<button class="wr ${r.ch < 0 ? 'dn' : 'up'}" data-c="${r.c}" style="--i:${i}"><img src="${note(r.c)}" alt=""><b>${r.c}</b><span class="wn">${esc(r.cur.name)}</span>${spark(r)}<em>${pct(r.ch)}</em></button>`).join('');
      list.classList.remove('drawn'); void list.offsetWidth; list.classList.add('drawn'); mark(); return sorted; }
    let order = fill();
    // the chart: the currency's value in dollars, as a % of what it was worth a year ago
    const W0 = 800, H0 = 260, P = 14;
    function target(r) { const v = r.s.map(x => (r.a / x - 1) * 100), lo = Math.min(0, ...v), hi = Math.max(0, ...v), pad = (hi - lo) * .12 || 1;
      const y = t => P + (1 - (t - (lo - pad)) / ((hi + pad) - (lo - pad))) * (H0 - 2 * P); return { p: v.map((t, i) => [i / (v.length - 1) * W0, y(t)]), z: y(0), v }; }
    function paint(p, z, r) { const line = p.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(''), e = p[p.length - 1];
      svg.innerHTML = `<line class="z" x1="0" x2="${W0}" y1="${z.toFixed(1)}" y2="${z.toFixed(1)}"/><path class="a ${r.ch < 0 ? 'dn' : 'up'}" d="${line}L${W0} ${z.toFixed(1)}L0 ${z.toFixed(1)}Z"/><path class="l ${r.ch < 0 ? 'dn' : 'up'}${revealed ? '' : ' draw'}" pathLength="1" d="${line}"/><circle class="e ${r.ch < 0 ? 'dn' : 'up'}" cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="5"/>`; }
    function pick(r) { if (cur && cur.c === r.c) return; const t = target(r), from = pts; cur = r; mark();
      $('.wn1', root).textContent = r.cur.name; $('.wcode', root).textContent = 'USD/' + r.c;
      const big1 = $('.wbig', root); big1.textContent = pct(r.ch); big1.className = 'wbig ' + (r.ch < 0 ? 'dn' : 'up');
      $('.wsay', root).innerHTML = `1 US dollar bought <b>${local(r.a, r.cur)}</b> a year ago. On ${months[months.length - 1].toLocaleString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' })} it bought <b>${local(r.b, r.cur)}</b>.`;
      if (!from || RM) { pts = t.p; paint(pts, t.z, r); return; }
      const t0 = performance.now(), fz = +svg.querySelector('.z').getAttribute('y1');
      const step = now => { const k = Math.min(1, (now - t0) / 650), e = 1 - Math.pow(1 - k, 3);
        const cur2 = t.p.map((q, i) => [q[0], from[i][1] + (q[1] - from[i][1]) * e]); paint(cur2, fz + (t.z - fz) * e, r); if (k < 1) requestAnimationFrame(step); else pts = t.p; };
      requestAnimationFrame(step); }
    pick(order[0]);
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView && !revealed) { revealed = true; const l = svg.querySelector('.l'); if (l) requestAnimationFrame(() => l.classList.add('go')); } }, { threshold: .3 }).observe(svg);
    list.addEventListener('mouseover', e => { const b = e.target.closest('.wr'); if (!b) return; hold = Date.now() + 9000; pick(rows.find(r => r.c === b.dataset.c)); });
    list.addEventListener('click', e => { const b = e.target.closest('.wr'); if (!b) return; hold = Date.now() + 15000; pick(rows.find(r => r.c === b.dataset.c)); });
    seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.s; $$('button', seg).forEach(x => x.classList.toggle('on', x === b)); order = fill(); hold = 0; cur = null; pick(order[0]); });
    if (!RM) setInterval(() => { if (!inView || document.hidden || Date.now() < hold) return; const i = order.findIndex(r => r.c === cur.c); pick(order[(i + 1) % order.length]); }, 5200);
    $('.wsrc', root).textContent = `${h.source} · ${h.start} to ${h.end}`;
  }).catch(() => { root.classList.add('off'); const s = $('.wsay', root); if (s) s.textContent = 'The history feed didn’t answer just now. It comes back on the next visit.'; });

  // ---------------------------------------------------------------- the hall of rates
  L.hall = (top, bot, reg) => {
    const list = reg.currencies.filter(c => c.perUsd).sort((a, b) => a.perUsd - b.perUsd), lo = Math.log10(list[0].perUsd), hi = Math.log10(list[list.length - 1].perUsd);
    const row = (c, i) => `<a class="hrate" href="/currency?c=${c.code}"><img src="${note(c.code)}" alt="" loading="lazy"><b>${c.code}</b><div class="tr"><i data-w="${(8 + 92 * (Math.log10(c.perUsd) - lo) / (hi - lo)).toFixed(1)}" style="background:${c.color};transition-delay:${i * 60}ms"></i></div><span class="v">${rate(c.perUsd)}</span></a>`;
    top.innerHTML = list.slice(0, 10).map(row).join(''); bot.innerHTML = list.slice(-10).reverse().map(row).join('');
    const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); $$('i[data-w]', e.target).forEach(i => { i.style.width = i.dataset.w + '%'; }); }), { threshold: .2 });
    [top, bot].forEach(h => io.observe(h));
  };
})();
