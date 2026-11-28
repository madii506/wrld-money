// WRLD home: the exchange. A split-flap headline and departures board, the ticker, the money map, the stack,
// the hall of rates, the markets, the exchange machine, the reserve. Every number comes from /api/wrld.
(() => {
  const { $, $$, esc, api, big, usd, num, rate, local, note, registry, config, reveal, RM } = W;
  const setT = (q, v) => { const e = $(q); if (e) e.textContent = v; };
  const REGIONS = ['Americas', 'Europe', 'Middle East', 'Africa', 'Asia', 'Oceania'];
  const S = { reg: null, coins: [], region: 'All', sort: 'new', res: null, paired: {} };
  const stackImgs = (el, codes, size = 46) => { if (el) el.innerHTML = codes.map(c => `<img src="${note(c)}" alt="" width="${size}" height="${size}">`).join(''); };

  W.live.headline($('#fh1'), $('#fh2'));


  // ---------------------------------------------------------------- departures: eight rows, one flips every 1.9 s
  const DEP = ['EUR', 'JPY', 'GBP', 'TRY', 'NGN', 'INR', 'BRL', 'CHF', 'KRW', 'ARS', 'ZAR', 'IDR', 'PHP', 'THB', 'EGP', 'MXN', 'CNY', 'VES', 'SEK', 'VND', 'PKR', 'KES', 'UAH', 'SGD', 'COP', 'ZWG', 'AED', 'ISK', 'IRR', 'KWD'];
  function reserveOf(code) { const r = S.res; if (!r || !r.live) return '$0.00'; const c = (r.currencies || []).find(x => x.code === code); if (!c) return '$0.00'; const cur = S.reg.by[code];
    const v = code === 'USD' ? (c.usd || 0) : c.held ? (cur.perUsd ? c.held.amount / cur.perUsd : 0) : c.usdSetAside; return usd(v); }
  function departures(reg) {
    const list = DEP.map(c => reg.by[c]).filter(c => c && c.perUsd), N = 8, el = $('#depRows');
    el.innerHTML = Array.from({ length: N }, () => `<div class="dr"><img alt="" width="44" height="44"><a class="nm"></a><span class="cell c3"></span><span class="cell r c4"></span><span class="c5 st"></span><span class="r mono c6"></span><span class="r mono c7"></span></div>`).join('');
    const put = (i, c, first) => { const r = el.children[i]; r.querySelector('img').src = note(c.code); r.querySelector('.nm').textContent = c.name; r.querySelector('.nm').href = '/currency?c=' + c.code;
      Flap.set(r.querySelector('.c3'), c.code, { len: 3, spins: first ? 6 : 4, stagger: 40 }); Flap.set(r.querySelector('.c4'), rate(c.perUsd).padStart(9), { len: 9, spins: first ? 6 : 4, stagger: 30, blank: true });
      const h = r.querySelector('.c5'); h.textContent = c.held ? c.held.symbol : 'USDC SET ASIDE'; h.className = 'c5 st ' + (c.held ? 'held' : 'open');
      const u = 1 / c.perUsd; r.querySelector('.c6').textContent = usd(u, u < .01 ? 6 : u < 1 ? 4 : 2); const pc = S.paired[c.code] || 0;
      r.querySelector('.c7').innerHTML = `<a class="ext mono" href="${pc ? '/#markets' : '/launch?c=' + c.code}">${pc ? pc + ' coin' + (pc === 1 ? '' : 's') : 'pair →'}</a>`; };
    W.afterIntro(() => { for (let i = 0; i < N; i++) setTimeout(() => put(i, list[i], true), i * 160); });
    let k = N; if (!RM) setInterval(() => { if (document.hidden) return; put(k % N, list[k % list.length]); k++; }, 1900);
  }

  // ---------------------------------------------------------------- the money map: a dot-matrix world, every currency at home
  const AT = W.AT;
  const FEAT = ['USD', 'CAD', 'MXN', 'BRL', 'ARS', 'VES', 'GBP', 'EUR', 'CHF', 'SEK', 'TRY', 'EGP', 'NGN', 'KES', 'ZAR', 'AED', 'INR', 'CNY', 'JPY', 'KRW', 'THB', 'IDR', 'PHP', 'AUD', 'COP', 'PKR', 'XOF'];
  async function moneyMap(reg) {
    const cv = $('#mapCv'), g = cv.getContext('2d'), tip = $('#mapTip'); const land = await fetch('/assets/land.json').then(r => r.json());
    const imgs = {}; FEAT.forEach(c => { const im = new Image(); im.src = note(c); imgs[c] = im; });
    const pins = Object.entries(AT).filter(([c]) => reg.by[c]).map(([c, [la, lo]]) => ({ c, la, lo, feat: FEAT.includes(c), held: !!reg.by[c].held, ph: Math.random() * 6 }));
    let W0, H0, d, hover = null, arcs = [], lt = 0, vis = true, last = 0;
    const X = lo => (lo + 180) / 360 * W0, Y = la => (78 - la) / 136 * H0;
    const size = () => { const r = cv.getBoundingClientRect(); d = Math.min(2, devicePixelRatio || 1); W0 = r.width; H0 = Math.round(W0 * 136 / 360); cv.style.height = H0 + 'px'; cv.width = W0 * d; cv.height = H0 * d; };
    size(); addEventListener('resize', size);
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; }).observe(cv);
    cv.addEventListener('mousemove', e => { const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; let best = null, bd = 18 * 18;
      for (const p of pins) { const dx = X(p.lo) - mx, dy = Y(p.la) - my, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = p; } } hover = best; cv.style.cursor = best ? 'pointer' : ''; });
    cv.addEventListener('mouseleave', () => { hover = null; cv.style.cursor = ''; });
    cv.addEventListener('click', () => { if (hover) location.href = '/currency?c=' + hover.c; });
    const showTip = p => { const c = reg.by[p.c]; tip.innerHTML = `${c.code} · ${rate(c.perUsd)} per $<small>${esc(c.name)} · ${c.held ? 'held as ' + esc(c.held.symbol) : 'USDC set aside'}</small>`;
      tip.style.left = Math.min(W0 - 90, Math.max(90, X(p.lo) + 18)) + 'px'; tip.style.top = (Y(p.la) + 18) + 'px'; tip.style.opacity = 1; };
    const qp = (a, m, b, u) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * m + u * u * b;
    const T0 = performance.now();
    function frame(now) {
      requestAnimationFrame(frame); if (!vis || document.hidden || now - last < 33) return; last = now; const t = RM ? 0 : Math.max(0, now - T0) / 1000;
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W0, H0);
      const cs = W0 / land.cols, r0 = Math.max(1, cs * .28), rh = H0 / land.rows.length;
      land.rows.forEach((row, j) => { const y = (j + .5) * rh; for (let i = 0; i < row.length; i++) if (row[i] === '1') { const a = .16 + .1 * Math.sin(i * .21 + j * .33 + t * .8); g.fillStyle = `rgba(169,191,174,${a.toFixed(3)})`; g.beginPath(); g.arc((i + .5) * cs, y, r0, 0, 6.283); g.fill(); } });
      if (!RM && t - lt > .9) { lt = t; const a = pins[Math.floor(Math.random() * pins.length)], b = pins[Math.floor(Math.random() * pins.length)]; if (a !== b) arcs.push({ a, b, t0: t }); }
      arcs = arcs.filter(x => t - x.t0 < 2.4);
      for (const x of arcs) { const k = Math.min(1, (t - x.t0) / 1.4), ax = X(x.a.lo), ay = Y(x.a.la), bx = X(x.b.lo), by = Y(x.b.la), mx = (ax + bx) / 2, my = Math.min(ay, by) - Math.hypot(bx - ax, by - ay) * .25;
        const fade = 1 - Math.max(0, (t - x.t0 - 1.4) / 1); g.strokeStyle = `rgba(227,192,106,${(.5 * fade).toFixed(3)})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(ax, ay);
        for (let s = 1; s <= 24 * k; s++) { const u = s / 24; g.lineTo(qp(ax, mx, bx, u), qp(ay, my, by, u)); } g.stroke();
        if (k < 1) { g.fillStyle = `rgba(242,241,236,${fade.toFixed(3)})`; g.beginPath(); g.arc(qp(ax, mx, bx, k), qp(ay, my, by, k), 2.2, 0, 6.283); g.fill(); } }
      for (const p of pins) { const x = X(p.lo), y = Y(p.la); g.fillStyle = p.held ? '#e3c06a' : '#a9bfae'; g.beginPath(); g.arc(x, y, p.feat ? 2.6 : 2, 0, 6.283); g.fill();
        if (p.feat) { const im = imgs[p.c], s = Math.max(24, W0 * .03), bob = Math.sin(t * 1.4 + p.ph) * 2.5; if (im.complete && im.naturalWidth) g.drawImage(im, x - s / 2, y - s - 4 + bob, s, s); } }
      const auto = pins.filter(p => p.feat); const f = hover || auto[Math.floor(t / 2.2) % auto.length];
      if (f) { const x = X(f.lo), y = Y(f.la), ph = (t * 18) % 14; g.strokeStyle = 'rgba(242,241,236,.8)'; g.lineWidth = 1.4; g.globalAlpha = 1 - ph / 14; g.beginPath(); g.arc(x, y, 6 + ph, 0, 6.283); g.stroke(); g.globalAlpha = 1; showTip(f); }
    }
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- pair it: the card your coin gets, and what 1% of its volume stacks, as a pile of its own notes
  function pairIt(reg) {
    const sel = $('#tryC'); sel.innerHTML = reg.currencies.map(c => `<option value="${c.code}">${c.code} · ${esc(c.name)}</option>`).join(''); sel.value = 'TRY';
    const QP = ['EUR', 'JPY', 'GBP', 'TRY', 'NGN', 'ARS', 'INR', 'BRL', 'KRW', 'MXN'].filter(c => reg.by[c]);
    $('#tryQ').innerHTML = QP.map(c => `<button data-c="${c}"><img src="${note(c)}" alt="">${c}</button>`).join('');
    const imgs = {}, img = c => imgs[c] || (imgs[c] = Object.assign(new Image(), { src: note(c) }));
    const vol = () => Math.round(1000 * Math.pow(10, +$('#stRange').value / 1000 * 4));
    const tk = () => ($('#tryT').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'COIN';
    const P = { target: 0, shown: 0 };
    function card(flip) { const c = reg.by[sel.value], t = tk(), v = vol(), units = v * .01 * (c.perUsd || 0), el = $('#tryCard');
      if (flip && !RM) { el.classList.remove('flip'); void el.offsetWidth; el.classList.add('flip'); }
      clearTimeout(card.t); card.t = setTimeout(() => { el.innerHTML = `<div class="t"><img src="${note(c.code)}" alt=""><div><b>$${esc(t)}</b><small>Paired with the ${esc(c.name)}</small></div></div>
        <div class="line">1% of every trade of <b>$${esc(t)}</b> stacks <b>${esc(c.name)}</b> in the reserve, ${c.held ? 'held as <b>' + esc(c.held.symbol) + '</b> by ' + esc(c.held.issuer) : 'held as <b>USDC set aside</b>, counted in ' + esc(c.code)}.</div>
        <div class="line">At <b>${big(v)}</b> of volume: <b>${local(units, c)}</b> in its reserve.</div>`; }, flip && !RM ? 300 : 0);
      $('#tryGo').href = `/launch?c=${c.code}&t=${encodeURIComponent(t)}`; }
    function out() { const c = reg.by[sel.value], v = vol(), fee = v * .01, units = fee * (c.perUsd || 0);
      $('#stVol').textContent = big(v); $('#stFee').textContent = usd(fee); $('#stLocal').textContent = local(units, c); $('#stHeld').textContent = c.held ? `${c.held.symbol} by ${c.held.issuer}` : 'USDC set aside';
      $('#stCap').textContent = c.name + ' reserve'; P.target = Math.min(64, 3 + Math.log10(Math.max(10, fee)) * 12); $('#stNotes').textContent = `1% of ${big(v)} = ${local(units, c)}`; }
    const mark = () => $$('#tryQ button').forEach(b => b.classList.toggle('on', b.dataset.c === sel.value));
    const change = flip => { P.shown = 0; img(sel.value); out(); card(flip); mark(); };
    $('#tryT').addEventListener('input', () => card(false)); sel.addEventListener('change', () => change(true));
    $('#tryQ').onclick = e => { const b = e.target.closest('button'); if (!b) return; sel.value = b.dataset.c; change(true); };
    $('#tryR').onclick = () => { const all = reg.currencies; sel.value = all[Math.floor(Math.random() * all.length)].code; change(true); };
    $('#stRange').oninput = () => { out(); card(false); };
    change(false);
    const cv = $('#pileCv'), g = cv.getContext('2d'); let d, W0, H0, vis = false;
    const size = () => { const r = cv.getBoundingClientRect(); d = Math.min(2, devicePixelRatio || 1); W0 = r.width; H0 = r.height; cv.width = W0 * d; cv.height = H0 * d; }; size(); addEventListener('resize', size);
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; }).observe(cv);
    const R = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
    function frame() {
      requestAnimationFrame(frame); if (!vis) return; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W0, H0);
      P.shown += (P.target - P.shown) * (RM ? 1 : .08); const n = Math.floor(P.shown), frac = P.shown - n, im = img(sel.value); if (!im.complete || !im.naturalWidth) return;
      const s2 = Math.min(W0 * .4, 180, H0 * .42), cx = W0 / 2, base = H0 - 20, step = Math.max(1.4, Math.min(6, (base - s2 * .92 - 56) / 64));   // the top note stays under the caption
      g.strokeStyle = 'rgba(242,241,236,.12)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - s2 * .7, base + 6); g.lineTo(cx + s2 * .7, base + 6); g.stroke();
      for (let i = 0; i <= n; i++) { const top = i === n; if (top && frac < .02) continue; const y = base - s2 * .42 - i * step - (top ? (1 - frac) * 60 : 0), jx = (R(i, 1) - .5) * 16, rot = (R(i, 2) - .5) * .12;
        g.save(); g.globalAlpha = top ? Math.min(1, frac * 2) : 1; g.translate(cx + jx, y); g.rotate(rot); g.drawImage(im, -s2 / 2, -s2 / 2, s2, s2); g.restore(); }
    }
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- fees: the $1 of every $100 buy, in a currency's own notes today
  function fees(reg) { const C = ['TRY', 'EUR', 'JPY', 'NGN', 'INR', 'BRL', 'GBP', 'KRW', 'ARS', 'CHF', 'MXN', 'ZAR', 'IDR', 'EGP', 'PHP', 'VND'], el = $('.frc'); let k = 0, vis = false;
    const show = () => { const c = reg.by[C[k++ % C.length]]; if (!c || !c.perUsd) return; Flap.set($('#feeV'), num(c.perUsd, c.perUsd >= 1000 ? 0 : 2).padStart(9), { len: 9, spins: 5, stagger: 25, blank: true }); Flap.set($('#feeC'), c.code, { len: 3, spins: 5, stagger: 40 }); };
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !fees.n) { fees.n = 1; show();
      $$('.fl b[data-to]', el).forEach(b => { const end = +b.dataset.to; if (RM) return; const t0 = performance.now(); const st = now => { const q = Math.min(1, (now - t0) / 1100); b.textContent = usd(end * (1 - Math.pow(1 - q, 3))); if (q < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); }); } }, { threshold: .4 }).observe(el);
    if (!RM) setInterval(() => { if (vis && !document.hidden) show(); }, 2400); }

  // ---------------------------------------------------------------- markets
  function card(c, i) {
    const cur = S.reg && S.reg.by[c.currency]; const p = Math.min(100, c.progress || 0);
    return `<a class="card coin rv" style="--d:${i % 6}" href="/coin?m=${c.mint}"><img class="pic" src="${esc(c.image || note(c.currency))}" alt="" loading="lazy">
      <div><b>$${esc(c.symbol)}</b><div class="pair"><img src="${note(c.currency)}" alt="">Paired with ${esc(cur ? cur.name : c.currency)}</div></div>
      <div class="m"><span>Market cap</span><b>${big(c.mcapUsd)}</b></div><div class="bar"><i style="width:${p.toFixed(1)}%"></i></div>
      <div class="m"><span>${c.graduated ? '★ Graduated' : p.toFixed(1) + '% to graduation'}</span><span>vol ${big(c.volumeUsd)}</span></div></a>`;
  }
  function renderCoins() {
    const el = $('#coins'); let list = S.coins.slice();
    if (S.region !== 'All') list = list.filter(c => S.reg && S.reg.by[c.currency] && S.reg.by[c.currency].region === S.region);
    if (S.sort === 'mcap') list.sort((a, b) => (b.mcapUsd || 0) - (a.mcapUsd || 0)); if (S.sort === 'vol') list.sort((a, b) => (b.volumeUsd || 0) - (a.volumeUsd || 0));
    if (S.sort === 'grad') list = list.filter(c => !c.graduated).sort((a, b) => (b.progress || 0) - (a.progress || 0));
    const QK = ['EUR', 'JPY', 'GBP', 'TRY', 'NGN', 'INR', 'BRL', 'ARS'], quick = S.reg ? QK.map(x => S.reg.by[x]).filter(Boolean).map(c => `<a class="card qk" href="/launch?c=${c.code}"><img src="${note(c.code)}" alt=""><span><b>${esc(c.name)}</b><small>1 USD = ${rate(c.perUsd)} ${c.code}</small></span><em>Launch →</em></a>`).join('') : '';
    if (!S.open || !S.coins.length) { el.innerHTML = `<div class="empty2"><div><b>${S.open ? 'No coins yet.' : 'The launchpad opens soon.'}</b><span>The board fills the moment the first coin launches, read live from Raydium. Pick a currency and the first one could be yours.</span></div><a class="btn" href="/launch">Launch the first coin <span class="ar">→</span></a></div>` + quick; return; }
    if (!list.length) { el.innerHTML = `<div class="empty" style="grid-column:1/-1"><b>${S.coins.length ? 'No coins here yet.' : 'No coins yet.'}</b>${S.coins.length ? 'Nothing paired to this region so far.' : 'The first one could be paired to the naira.'} <a class="ext" href="/launch">Launch one →</a></div>`; return; }
    el.innerHTML = list.slice(0, 48).map(card).join(''); $$('img.pic', el).forEach(im => im.addEventListener('error', () => { im.src = '/notes/USD.png'; }, { once: true })); reveal(el);
  }
  $('#regSeg').innerHTML = ['All', ...REGIONS].map(r => `<button class="${r === 'All' ? 'on' : ''}" data-r="${r}">${r}</button>`).join('');
  $('#regSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.region = b.dataset.r; $$('#regSeg button').forEach(x => x.classList.toggle('on', x === b)); renderCoins(); };
  $('#sortSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.sort = b.dataset.s; $$('#sortSeg button').forEach(x => x.classList.toggle('on', x === b)); renderCoins(); };

  // ---------------------------------------------------------------- the reserve teaser
  function vault(reg, lit) {
    return `<div class="vh"><span class="eb">The vault</span><span class="mono">${lit.size} of ${reg.currencies.length} funded</span></div><div class="vg">` +
      reg.currencies.map((c, i) => { const x = lit.get(c.code); return `<a href="/currency?c=${c.code}" class="vs${x ? ' on' : ''}${c.held ? ' gold' : ''}" style="--i:${i}" title="${esc(c.name)} · ${x ? local(x.units, c) : 'nothing yet'}"><img src="${note(c.code)}" alt="" loading="lazy"></a>`; }).join('') + '</div>';
  }
  function reserveTeaser(r, reg) {
    if (!r.live) { $('#rTotal').textContent = '$0.00'; $('#rNote').textContent = 'The reserve wallet opens with the launchpad. The first round lands after the first trades.'; $('#rDep').textContent = '0'; $('#rCur').textContent = '0';
      $('#rHold').innerHTML = vault(reg, new Map()); setT('#sRes', '$0'); return; }
    let total = 0; const rows = [];
    for (const c of r.currencies) { const cur = reg.by[c.code]; if (!cur) continue; let usdV = 0, units = 0;
      if (c.code === 'USD') { usdV = c.usd || 0; units = usdV; } else if (c.held) { units = c.held.amount; usdV = cur.perUsd ? units / cur.perUsd : 0; } else { usdV = c.usdSetAside; units = cur.perUsd ? usdV * cur.perUsd : 0; }
      total += usdV; if (usdV > 0.0001) rows.push({ cur, usdV, units, held: !!c.held, dep: c.deposits }); }
    rows.sort((a, b) => b.usdV - a.usdV);
    $('#rTotal').textContent = usd(total); setT('#sRes', usd(total)); $('#rNote').textContent = `Live from the chain, valued at today's rates.${r.unclaimedSol > 0 ? ` ${num(r.unclaimedSol, 4)} SOL in fees is waiting for the next round.` : ''}`;
    $('#rDep').textContent = num(r.deposits.length, 0); $('#rCur').textContent = num(rows.length, 0);
    $('#rHold').innerHTML = vault(reg, new Map(rows.map(x => [x.cur.code, x]))) + (rows.length ? `<div class="eb" style="padding:18px 20px 6px">Biggest holdings</div>` + rows.slice(0, 6).map(x => `<div class="hrow"><img class="note" src="${note(x.cur.code)}" alt=""><div><b>${esc(x.cur.name)}</b><small>${x.held ? 'held as ' + esc(x.cur.held.symbol) : 'USDC set aside'} · ${x.dep} deposit${x.dep === 1 ? '' : 's'}</small></div><div class="r">${local(x.units, x.cur)}<small>${usd(x.usdV)}</small></div></div>`).join('')
      : '');
  }

  // ---------------------------------------------------------------- the exchange machine: coins ride in, the board flips, notes go to the vault
  function machine(reg) {
    const cv = $('#mach'); if (!cv) return; const g = cv.getContext('2d'); let W0 = 0, H0 = 0, sc = 1;
    const size = () => { const r = cv.getBoundingClientRect(); const d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; W0 = r.width; H0 = r.height; sc = Math.min(W0 / 760, H0 / 330); g.setTransform(d * sc, 0, 0, d * sc, (W0 - 760 * sc) / 2 * d, ((H0 - 330 * sc) / 2 + 34 * sc) * d); };
    size(); addEventListener('resize', size);
    const INK = '#f2f1ec', SAGE = '#a9bfae', BG = '#161c19', COLS = ['#f2c94c', '#f28ab2', '#7cc7f2', '#a7e07a', '#f2a65a', '#c9a7f2'];
    const codes = ['EUR', 'JPY', 'GBP', 'TRY', 'NGN', 'INR', 'BRL', 'KRW', 'CHF', 'ARS', 'PHP', 'ZAR'].map(c => reg.by[c]).filter(Boolean);
    const imgs = {}; codes.forEach(c => { const im = new Image(); im.src = note(c.code); imgs[c.code] = im; });
    let vis = true; new IntersectionObserver(([e]) => { vis = e.isIntersecting; }).observe(cv);
    const T0 = performance.now(); let last = 0; const line = pts => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); };
    function frame(now) {
      requestAnimationFrame(frame); if (!vis || document.hidden || now - last < 33) return; last = now; const t = RM ? 0 : Math.max(0, now - T0) / 1000;
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.restore();
      g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round';
      g.globalAlpha = .25; line([[10, 262], [750, 262]]); g.globalAlpha = 1; line([[20, 214], [740, 214]]); line([[20, 228], [740, 228]]);
      const off = (t * 40) % 46; for (let k = -1; k < 17; k++) { const x = 40 + k * 46 - off; if (x < 24 || x > 736) continue; g.beginPath(); g.arc(x, 221, 4, 0, 7); g.stroke(); }
      for (const lx of [70, 270, 520, 700]) line([[lx, 228], [lx, 262]]);
      g.save(); g.font = '500 11px JB'; g.fillStyle = SAGE; g.letterSpacing = '2px'; g.fillText('TRADING FEES', 22, 160); g.fillText('RESERVE', 612, 92); g.restore();
      for (let k = 0; k < 6; k++) { const ph = ((t / 1.6) + k) % 6, x = 30 + ph * 55; if (x > 300) continue; const col = COLS[(k + Math.floor(t / 9.6)) % COLS.length];
        g.save(); g.fillStyle = col; g.beginPath(); g.arc(x, 196, 15, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.stroke(); g.fillStyle = '#14110f'; g.beginPath(); g.arc(x - 5, 193, 2, 0, 7); g.arc(x + 5, 193, 2, 0, 7); g.fill(); g.strokeStyle = '#14110f'; g.beginPath(); g.arc(x, 197, 5, .3, Math.PI - .3); g.stroke(); g.restore(); }
      line([[328, 36], [328, 54]]); line([[452, 36], [452, 54]]);
      g.fillRect(312, 12, 156, 26); g.save(); g.fillStyle = BG; g.font = '600 12px JB'; g.letterSpacing = '3.5px'; g.textAlign = 'center'; g.fillText('EXCHANGE', 392, 30); g.restore();
      for (let k = 0; k < 8; k++) { const ax = 294 + k * 24; g.beginPath(); g.moveTo(ax, 54); g.lineTo(ax + 24, 54); g.lineTo(ax + 24, 72); g.arc(ax + 12, 72, 12, 0, Math.PI); g.closePath(); if (k % 2 === 0) g.fill(); else g.stroke(); }
      g.strokeRect(304, 84, 176, 130); g.fillStyle = '#060807'; g.fillRect(320, 96, 144, 86); g.strokeRect(320, 96, 144, 86);
      const step = Math.floor(t / 1.6); g.save(); g.font = '500 12px JB'; g.textBaseline = 'middle';
      for (let i = 0; i < 4; i++) { const c = codes[(step + i) % codes.length]; const ry = 108 + i * 20; const fresh = i === 3 && (t % 1.6) < .25;
        g.globalAlpha = fresh ? .4 + (t % 1.6) * 2.4 : 1; g.fillStyle = SAGE; g.fillText(c.code, 330, ry); g.fillStyle = INK; g.textAlign = 'right'; g.fillText(rate(c.perUsd), 454, ry); g.textAlign = 'left'; g.globalAlpha = .16; if (i < 3) g.fillRect(326, ry + 10, 132, 1); g.globalAlpha = 1; }
      g.restore(); g.strokeRect(320, 190, 144, 10);
      g.save(); g.font = '500 15px SG'; g.textAlign = 'center';
      for (let k = 0; k < 5; k++) { const ph = (t * .35 + k / 5) % 1; const c = codes[(k + Math.floor(t * .35)) % codes.length]; g.globalAlpha = (1 - ph) * .5; g.fillStyle = INK; g.fillText(c.symbol.length <= 3 ? c.symbol : c.code, 392 + Math.sin(ph * 6 + k) * 14, 4 - ph * 34); }
      g.restore();
      for (let k = 0; k < 3; k++) { const ph = ((t / 1.6) + k / 3) % 1, x = 492 + ph * 110; const c = codes[(Math.floor(t / 1.6) + k) % codes.length]; const im = imgs[c.code];
        if (im && im.complete && im.naturalWidth && x < 600) { g.globalAlpha = Math.min(1, (1 - ph) * 3); g.drawImage(im, x - 22, 172, 44, 44); g.globalAlpha = 1; } }
      g.strokeStyle = INK; g.beginPath(); g.roundRect(604, 104, 90, 110, 7); g.stroke(); g.beginPath(); g.arc(649, 150, 21, 0, 7); g.stroke(); const spin = t * .8;
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + spin; line([[649 + Math.cos(a) * 15, 150 + Math.sin(a) * 15], [649 + Math.cos(a) * 18, 150 + Math.sin(a) * 18]]); }
      line([[649, 150], [649 + Math.cos(spin * 2) * 10, 150 + Math.sin(spin * 2) * 10]]); g.fillRect(622, 190, 54, 3);
    }
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- count-ups
  const cio = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; cio.unobserve(e.target); const el = e.target, end = +el.dataset.count; if (RM) return;
    const t0 = performance.now(); const st = now => { const k = Math.min(1, (now - t0) / 1200); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); }), { threshold: .6 });
  $$('[data-count]').forEach(el => cio.observe(el));


  // ---------------------------------------------------------------- the board's clock (UTC), flapping every second
  function clock() { const p = n => String(n).padStart(2, '0'); const tick = () => { const d = new Date(); Flap.set($('#ck1'), p(d.getUTCHours()), { len: 2, spins: 2, speed: 40 }); Flap.set($('#ck2'), p(d.getUTCMinutes()), { len: 2, spins: 2, speed: 40 }); Flap.set($('#ck3'), p(d.getUTCSeconds()), { len: 2, spins: 1, speed: 40 }); };
    tick(); if (!RM) setInterval(() => { if (!document.hidden) tick(); }, 1000); }
  clock();

  // ---------------------------------------------------------------- the wall: every note, in four rows that drift
  function wall(reg) { const codes = reg.currencies.map(c => c.code), q = Math.ceil(codes.length / 4);
    $('#wall').innerHTML = [0, 1, 2, 3].map(i => { const row = codes.slice(i * q, (i + 1) * q).map(c => `<a href="/currency?c=${c}"><img src="${note(c)}" alt="${c}" title="${esc(reg.by[c].name)}" loading="lazy"></a>`).join(''); return `<div class="wr${i % 2 ? ' rev' : ''}">${row}${row}</div>`; }).join(''); }

  // ---------------------------------------------------------------- receipt anatomy
  const keys = $('#keys');
  if (keys) { const segs = $$('.memo .sg'), lite = k => { segs.forEach((g, i) => g.classList.toggle('hl', i === k)); $$('#keys > div').forEach((d, i) => d.classList.toggle('hl', i === k)); keys.closest('.rcpt').classList.toggle('hov', k >= 0); };
    $$('#keys > div').forEach((d, i) => { d.addEventListener('mouseenter', () => lite(i)); d.addEventListener('mouseleave', () => lite(-1)); });
    segs.forEach((g, i) => { g.addEventListener('mouseenter', () => lite(i)); g.addEventListener('mouseleave', () => lite(-1)); }); }

  // ---------------------------------------------------------------- go
  const resP = api('reserve').catch(() => null);
  registry().then(async reg => {
    S.reg = reg; W.live.ticker($('#tick'), reg); departures(reg); wall(reg); pairIt(reg); fees(reg); machine(reg); moneyMap(reg); renderCoins();
    W.live.year($('#yr'), reg); W.live.sol($('#sol'), reg); W.live.desk($('#deskRows'), reg); W.live.chip($('#wChip')); W.live.chip($('#dChip'));
    const r = await resP; S.res = r; if (r) reserveTeaser(r, reg); else { $('#rTotal').textContent = '—'; $('#rNote').textContent = 'The chain didn\'t answer just now.'; }
  }).catch(e => { $('#depRows').innerHTML = `<div class="empty" style="margin:16px"><b>Rates are offline.</b>${esc(e.message)}</div>`; });
  api('coins').then(c => { S.open = c.open; S.coins = c.coins || []; setT('#sCoins', num(S.coins.length, 0)); S.coins.forEach(x => { S.paired[x.currency] = (S.paired[x.currency] || 0) + 1; }); renderCoins(); })
    .catch(() => { S.open = true; S.coins = []; setT('#sCoins', '—'); renderCoins(); });
})();
