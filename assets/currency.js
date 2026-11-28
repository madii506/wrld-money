// One currency's page: today's rate on the board, a year against the dollar (ECB, where it publishes one), how its
// reserve is held (live on Jupiter if it's a real token), what's in the reserve and which coins pair with it. All real.
(() => {
  const { $, esc, api, usd, big, num, rate, local, note, registry, RM } = W;
  const want = (new URLSearchParams(location.search).get('c') || 'USD').toUpperCase().replace(/[^A-Z]/g, '');
  registry().then(reg => {
    const c = reg.by[want] || reg.by.USD, list = reg.currencies.slice().sort((a, b) => a.name.localeCompare(b.name)), i = list.indexOf(c);
    const prev = list[(i - 1 + list.length) % list.length], next = list[(i + 1) % list.length], unit = c.perUsd ? 1 / c.perUsd : null;
    const ranked = reg.currencies.filter(x => x.perUsd).sort((a, b) => a.perUsd - b.perUsd), rank = ranked.indexOf(c) + 1;
    document.title = `${c.name} · WRLD`;
    $('#cReg').textContent = `${c.region} · ${c.code} · ${c.symbol}`; $('#cName').textContent = c.name;
    Flap.set($('#cRate'), rate(c.perUsd), { spins: 8, stagger: 40 }); Flap.set($('#cCode'), c.code, { spins: 8, stagger: 60 });
    const h = reg.updated ? Math.max(1, Math.round((Date.now() - reg.updated) / 3600000)) : null;
    $('#cSub').innerHTML = `1 ${c.code} = <b>${unit == null ? '—' : usd(unit, unit < .01 ? 6 : 4)}</b>. Number ${rank} of ${ranked.length} by notes per dollar${h ? `, rate updated ${h}h ago` : ''}.`;
    $('#cLaunch').href = `/launch?c=${c.code}`; $('#cLaunch').innerHTML = `Launch a coin on ${c.code} <span class="ar">→</span>`;
    $('#cNote').src = note(c.code); $('#cNote').alt = c.name;
    $('#cPrev').href = `/currency?c=${prev.code}`; $('#cPrev b').textContent = prev.code; $('#cNext').href = `/currency?c=${next.code}`; $('#cNext b').textContent = next.code;
    $('#yH').innerHTML = `The ${esc(c.name)} <span>against the dollar.</span>`; $('#sH').innerHTML = `${esc(c.name)}, <span>stacked.</span>`;
    // held as
    $('#kHeld').textContent = c.held ? c.held.symbol : 'USDC set aside'; $('#kHeldS').textContent = c.held ? `by ${c.held.issuer}, a real token on Solana` : `counted in ${c.code} at today's rate`;
    // live: 1 SOL in it, and its token
    W.liveSub(v => { if (!v) return; const sol = v.sol && v.sol.price; if (sol && c.perUsd) { $('#kSol').textContent = local(sol * c.perUsd, c); $('#kSolS').textContent = `at $${sol.toFixed(2)} a SOL, live from Jupiter`; }
      if (c.held) { const s = v.stables.find(x => x.code === c.code); if (s && s.price != null && unit) { const dev = (s.price / unit - 1) * 100; $('#kHeldS').textContent = `${c.held.issuer} · ${W.live.px(s.price)} live, ${dev >= 0 ? '+' : '−'}${Math.abs(dev).toFixed(2)}% vs reference`; } } });
    // the reserve and the coins, from the chain
    api('reserve').then(r => { if (!r || !r.live) { $('#kRes').textContent = local(0, c); $('#kResS').textContent = 'the first round lands after the first trades'; return; }
      const x = (r.currencies || []).find(y => y.code === c.code); let units = 0, v = 0;
      if (x) { if (c.code === 'USD') { v = x.usd || 0; units = v; } else if (x.held) { units = x.held.amount; v = c.perUsd ? units / c.perUsd : 0; } else { v = x.usdSetAside || 0; units = v * (c.perUsd || 0); } }
      $('#kRes').textContent = local(units, c); $('#kResS').textContent = `${usd(v)} · ${x ? num(x.deposits || 0, 0) + ' deposits' : 'no rounds yet'}`; })
      .catch(() => { $('#kRes').textContent = '—'; $('#kResS').textContent = 'the chain didn’t answer just now'; });
    api('coins').then(r => { const mine = (r.coins || []).filter(x => x.currency === c.code); $('#kCoins').textContent = num(mine.length, 0);
      $('#kCoinsS').innerHTML = mine.length ? `<a class="ext" href="/#markets">see them on the board →</a>` : `none yet · <a class="ext" href="/launch?c=${c.code}">be the first →</a>`; })
      .catch(() => { $('#kCoins').textContent = '0'; $('#kCoinsS').innerHTML = `<a class="ext" href="/launch?c=${c.code}">be the first →</a>`; });
    // a year against the dollar
    api('hist').then(hh => { const s = hh.series[c.code];
      if (!s || s.length < 2 || !s.every(x => x > 0)) { $('#yCard').classList.add('off'); $('#ySay').textContent = c.code === 'USD' ? 'This is the dollar itself: every other chart is drawn against it.' : `The European Central Bank doesn't publish a daily rate for the ${c.name}, so there's no year to draw. Today's rate comes from open.er-api.com.`; $('#ySvg').remove(); return; }
      const a = s[0], b = s[s.length - 1], ch = (a / b - 1) * 100, v = s.map(x => (a / x - 1) * 100), lo = Math.min(0, ...v), hi = Math.max(0, ...v), pad = (hi - lo) * .12 || 1;
      const Y = t => 14 + (1 - (t - (lo - pad)) / (hi + pad - (lo - pad))) * 232, pts = v.map((t, k) => [k / (v.length - 1) * 800, Y(t)]), line = pts.map(([x, y], k) => (k ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(''), e = pts[pts.length - 1], cl = ch < 0 ? 'dn' : 'up';
      $('#ySvg').innerHTML = `<line class="z" x1="0" x2="800" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}"/><path class="a ${cl}" d="${line}L800 ${Y(0).toFixed(1)}L0 ${Y(0).toFixed(1)}Z"/><path class="l ${cl} draw" pathLength="1" d="${line}"/><circle class="e ${cl}" cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="5"/>`;
      const big1 = $('#yBig'); big1.textContent = (ch >= 0 ? '+' : '−') + Math.abs(ch).toFixed(1) + '%'; big1.className = 'wbig ' + cl;
      $('#ySay').innerHTML = `1 US dollar bought <b>${local(a, c)}</b> a year ago and <b>${local(b, c)}</b> on ${new Date(hh.end + 'T00:00:00Z').toLocaleString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' })}. The ${esc(c.name)} ${ch < 0 ? 'lost' : 'gained'} <b>${Math.abs(ch).toFixed(1)}%</b> against the dollar.`;
      const ds = hh.dates.map(d => new Date(d + 'T00:00:00Z')); $('#yX').innerHTML = [0, 1, 2, 3, 4, 5].map(k => { const d = ds[Math.round(k * (ds.length - 1) / 5)]; return `<span>${d.toLocaleString('en', { month: 'short', timeZone: 'UTC' })}</span>`; }).join('');
      $('#ySrc').textContent = `${hh.source} · ${hh.start} to ${hh.end}`;
      const l = $('#ySvg .l'); new IntersectionObserver(([en], o) => { if (en.isIntersecting) { o.disconnect(); requestAnimationFrame(() => l.classList.add('go')); } }, { threshold: .3 }).observe($('#ySvg')); })
      .catch(() => { $('#ySay').textContent = 'The history feed didn’t answer just now.'; });
    // its real token, live
    if (c.held) { $('#token').hidden = false; $('#tH').innerHTML = `${esc(c.held.symbol)}, <span>live on Solana.</span>`; $('#tP').textContent = `Where this reserve's ${c.name.toLowerCase().includes('dollar') ? 'dollars' : 'money'} actually sits: ${c.held.symbol} by ${c.held.issuer}, priced live on Jupiter.`;
      const cells = [['Price', 'tPx'], ['vs reference', 'tDev'], ['24h volume', 'tVol'], ['Liquidity', 'tLiq'], ['Holders', 'tHol'], ['Mint', 'tMint']];
      $('#tGrid').innerHTML = cells.map(([k, id]) => `<div><span>${k}</span><b id="${id}">—</b></div>`).join('');
      $('#tMint').innerHTML = `<a class="ext mono" href="https://solscan.io/token/${c.held.mint}" target="_blank" rel="noopener">${c.held.mint.slice(0, 4)}…${c.held.mint.slice(-4)} ↗</a>`;
      W.live.chip($('#tChip'));
      W.liveSub(v => { if (!v) return; const s = v.stables.find(x => x.code === c.code); if (!s) return; $('#tPx').textContent = W.live.px(s.price);
        const dev = s.price != null && unit ? (s.price / unit - 1) * 100 : null; const d = $('#tDev'); d.textContent = dev == null ? '—' : (dev >= 0 ? '+' : '−') + Math.abs(dev).toFixed(2) + '%'; d.className = dev == null ? '' : Math.abs(dev) < .5 ? 'ok' : Math.abs(dev) < 2 ? 'warn' : 'bad';
        $('#tVol').textContent = s.volume ? big(s.volume) : '$0'; $('#tLiq').textContent = big(s.liquidity); $('#tHol').textContent = num(s.holders, 0); }); }
    // what 1% of a volume stacks
    const vol = () => Math.round(1000 * Math.pow(10, +$('#sRange').value / 1000 * 4));
    const out = () => { const v = vol(), fee = v * .01; $('#sVol').textContent = big(v); $('#sFee').textContent = usd(fee); $('#sLoc').textContent = local(fee * (c.perUsd || 0), c); };
    $('#sRange').oninput = out; out();
    // the neighbours
    const near = reg.currencies.filter(x => x.region === c.region && x.code !== c.code).sort((a, b) => a.name.localeCompare(b.name));
    $('#mH').innerHTML = `More in <span>${esc(c.region)}.</span>`;
    $('#mGrid').innerHTML = near.map(x => `<a class="cxc" href="/currency?c=${x.code}"><img src="${note(x.code)}" alt="" loading="lazy"><span><b>${x.code}</b><small>${esc(x.name)}</small></span><em class="mono">${rate(x.perUsd)}</em></a>`).join('');
  }).catch(e => { $('#cName').textContent = 'Rates are offline'; $('#cSub').textContent = e.message; });
})();
