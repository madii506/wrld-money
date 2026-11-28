// WRLD coin page: one coin, its currency, its market (Raydium's launch index), its chart and its share of the reserve.
(() => {
  const { $, esc, api, big, num, rate, local, note, ago, short, registry, toast } = W;
  const m = new URLSearchParams(location.search).get('m');
  if (!m) { $('#nm').textContent = 'No coin picked. Browse the markets on the home page.'; return; }
  Promise.all([registry(), api('coin', '&m=' + encodeURIComponent(m)), api('history').catch(() => ({ rows: [] }))]).then(([reg, c, h]) => {
    const cur = reg.by[c.currency]; document.title = '$' + c.symbol + ' · WRLD';
    $('#pic').src = c.image || note(c.currency); $('#pic').onerror = () => { $('#pic').src = note(c.currency); };
    $('#tick').textContent = '$' + c.symbol; $('#nm').textContent = c.name + ' · launched ' + ago(c.created / 1000);
    $('#curImg').src = note(c.currency); $('#curName').textContent = cur.name; $('#curHeld').textContent = (cur.held ? 'held as ' + cur.held.symbol : 'held as USDC set aside') + ' · 1 USD = ' + rate(cur.perUsd) + ' ' + cur.code;
    $('#mc').textContent = big(c.mcapUsd); const p = Math.min(100, c.progress || 0); $('#bar').style.width = p + '%';
    $('#prog').textContent = c.graduated ? '★ Graduated to a Raydium pool' : p.toFixed(1) + '% to graduation · graduates at 85 SOL';
    $('#vol').textContent = big(c.volumeUsd);
    const mine = (h.rows || []).filter(r => r.mint === c.mint); const usdIn = mine.reduce((a, r) => a + r.usd, 0);
    $('#fees').textContent = mine.length ? local(cur.perUsd * usdIn, cur) : '—';
    $('#trade').href = 'https://raydium.io/launchpad/token/?mint=' + c.mint; $('#scan').href = 'https://solscan.io/token/' + c.mint;
    $('#copy').onclick = () => navigator.clipboard.writeText(c.mint).then(() => toast('Contract address copied'));
    if (c.pool) $('#chart').innerHTML = `<iframe src="https://www.geckoterminal.com/solana/pools/${encodeURIComponent(c.pool)}?embed=1&info=0&swaps=0&grayscale=0&light_chart=0" title="Chart" loading="lazy" allow="clipboard-write"></iframe>`;
    $('#deps').innerHTML = mine.length ? mine.map(r => `<div class="hrow"><img class="note" src="${note(r.code)}" alt=""><div><b>${num(r.amount, 4)} ${esc(r.token)}</b><small>${ago(r.time)} · from ${num(r.lamports / 1e9, 4)} SOL</small></div><div class="r"><a class="ext" href="https://solscan.io/tx/${r.sig}" target="_blank" rel="noopener">${short(r.sig)} ↗</a></div></div>`).join('')
      : `<div class="empty" style="margin:12px;border:0">No rounds for this coin yet. Its fees land in the next round.</div>`;
  }).catch(e => { $('#tick').textContent = 'Not found'; $('#nm').textContent = e.message; });
})();
