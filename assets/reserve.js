// WRLD reserve: the wallet read live, valued at today's rates; every receipt read back from the chain.
(() => {
  const { $, $$, esc, api, usd, num, rate, local, note, ago, short, registry } = W;
  const REGIONS = ['All', 'Americas', 'Europe', 'Middle East', 'Africa', 'Asia', 'Oceania'];
  const S = { reg: null, res: null, region: 'All' };
  $('#hStack').innerHTML = ['USD', 'EUR', 'CHF', 'GBP', 'SGD', 'ZAR', 'BRL', 'IDR'].map(c => `<img src="${note(c)}" alt="" width="40" height="40" style="width:40px;height:40px;margin-right:-12px">`).join('');
  $('#regSeg').innerHTML = REGIONS.map(r => `<button class="${r === 'All' ? 'on' : ''}" data-r="${r}">${r === 'Middle East' ? 'Mid East' : r}</button>`).join('');
  $('#regSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.region = b.dataset.r; $$('#regSeg button').forEach(x => x.classList.toggle('on', x === b)); rows(); };

  // value every currency: real tokens at amount / rate, USDC set aside at face value
  function valued() {
    const r = S.res, reg = S.reg; const per = Object.fromEntries((Array.isArray(r.currencies) ? r.currencies : []).map(c => [c.code, c]));
    return reg.currencies.map(c => { const p = per[c.code] || { usdSetAside: 0, deposits: 0, coins: 0, held: c.held ? { amount: 0 } : null };
      let units = 0, usdV = 0;
      if (c.code === 'USD') { usdV = p.usd || 0; units = usdV; }
      else if (c.held) { units = p.held ? p.held.amount : 0; usdV = c.perUsd ? units / c.perUsd : 0; }
      else { usdV = p.usdSetAside || 0; units = c.perUsd ? usdV * c.perUsd : 0; }
      return { c, units, usdV, deposits: p.deposits || 0, coins: p.coins || 0 }; });
  }
  function tokens() {
    const v = valued().filter(x => x.c.held);
    $('#toks').innerHTML = v.map((x, i) => `<div class="card tok rv vis" style="--d:${i % 4}"><div class="t"><img src="${note(x.c.code)}" alt=""><div><b>${esc(x.c.name)}</b><div class="sub"><a class="ext" href="https://solscan.io/token/${x.c.held.mint}" target="_blank" rel="noopener">${esc(x.c.held.symbol)} ↗</a> · ${esc(x.c.held.issuer)}</div></div></div>
      <div class="amt">${local(x.units, x.c)}</div><div class="sub">${usd(x.usdV)} · 1 USD = ${rate(x.c.perUsd)} ${x.c.code}</div></div>`).join('');
  }
  function rows() {
    const v = valued().filter(x => S.region === 'All' || x.c.region === S.region).sort((a, b) => b.usdV - a.usdV || a.c.code.localeCompare(b.c.code));
    $('#rows').innerHTML = v.map(x => `<tr><td><div class="cur"><img src="${note(x.c.code)}" alt="" loading="lazy"><div><b>${esc(x.c.name)}</b><div class="mono" style="font-size:12px;color:var(--dim)">${x.c.code} · ${esc(x.c.region)}</div></div></div></td>
      <td>${x.c.held ? esc(x.c.held.symbol) : '<span style="color:var(--mute)">USDC set aside</span>'}</td><td class="r mono">${rate(x.c.perUsd)}</td><td class="r mono">${x.units ? local(x.units, x.c) : '0'}</td><td class="r mono">${usd(x.usdV)}</td><td class="r mono" style="color:var(--mute)">${x.coins} · ${x.deposits}</td></tr>`).join('');
  }
  function deposits() {
    const d = S.res.deposits || [];
    $('#deps').innerHTML = d.length ? d.map(x => { const c = S.reg.by[x.code]; return `<tr><td class="mono" style="color:var(--mute)">${ago(x.time)}</td><td><div class="cur"><img src="${note(x.code)}" alt="">${esc(c ? c.name : x.code)}</div></td>
      <td><a class="ext" href="/coin?m=${x.mint}">${short(x.mint)}</a></td><td class="r mono">${num(x.lamports / 1e9, 4)} SOL</td><td class="r mono">${num(x.amount, 4)} ${esc(x.token)}</td><td class="r"><a class="ext mono" href="https://solscan.io/tx/${x.sig}" target="_blank" rel="noopener">${short(x.sig)} ↗</a></td></tr>`; }).join('')
      : `<tr><td colspan="6"><div class="empty" style="border:0">No rounds yet. The first one lands after the first trades on WRLD.</div></td></tr>`;
  }
  Promise.all([registry(), api('reserve')]).then(([reg, res]) => {
    S.reg = reg; S.res = res;
    if (res.live) {
      const v = valued(); const total = v.reduce((a, x) => a + x.usdV, 0);
      $('#tot').textContent = usd(total); $('#fund').textContent = num(v.filter(x => x.usdV > 0).length, 0); $('#dep').textContent = num((res.deposits || []).length, 0);
      $('#wal').innerHTML = `<a class="pill" href="https://solscan.io/account/${res.wallet}" target="_blank" rel="noopener">Wallet ${short(res.wallet)} ↗</a><span class="pill">${num(res.usdc, 2)} USDC on-chain</span><span class="pill">${num(res.sol, 3)} SOL</span>${res.unclaimedSol > 0 ? `<span class="pill ok">${num(res.unclaimedSol, 4)} SOL waiting for the next round</span>` : ''}`;
    } else { $('#tot').textContent = '$0.00'; $('#fund').textContent = '0'; $('#dep').textContent = '0'; $('#liveDot').classList.add('off'); }
    tokens(); rows(); deposits();
  }).catch(e => { $('#tot').textContent = '—'; $('#rows').innerHTML = `<tr><td colspan="6"><div class="empty" style="border:0"><b>The chain didn't answer.</b>${esc(e.message)}</div></td></tr>`; });
})();
