// WRLD launch: build the coin on Raydium LaunchLab through /api/wrld, sign it in the visitor's wallet.
(() => {
  const { $, $$, esc, api, num, rate, note, registry, config, connect, signSend, txLink, WL } = W;
  const REGIONS = ['All', 'Americas', 'Europe', 'Middle East', 'Africa', 'Asia', 'Oceania'];
  const S = { reg: null, cur: new URLSearchParams(location.search).get('c') || 'USD', region: 'All', mode: 'n', pad: null };
  const st = (m, c = '') => { const el = $('#st'); el.className = 'stat ' + c; el.innerHTML = m; };
  const img = () => S.mode === 'u' && /^https:\/\//.test($('#imgUrl').value.trim()) ? $('#imgUrl').value.trim() : null;

  function preview() {
    const name = $('#name').value.trim(), t = $('#ticker').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    $('#nCnt').textContent = name.length + '/32'; $('#tCnt').textContent = t.length + '/10';
    $('#pvTick').textContent = '$' + (t || 'TOKEN'); $('#pvName').textContent = name || 'My coin';
    const c = S.reg && S.reg.by[S.cur]; const u = img();
    const pic = u ? `<img src="${esc(u)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'?'}))">` : `<img class="nt" src="${note(S.cur)}" alt="">`;
    $('#imgPrev').innerHTML = pic; $('#pvPic').innerHTML = pic;
    if (c) { $('#curName').textContent = c.name; $('#pvCur').innerHTML = `<img src="${note(c.code)}" alt="">${c.code}`;
      $('#pvRate').innerHTML = `${c.held ? 'Held as <b style="color:var(--ink)">' + esc(c.held.symbol) + '</b> (' + esc(c.held.issuer) + ')' : 'Held as USDC set aside'} · 1 USD = ${rate(c.perUsd)} ${c.code}`; }
    const b = Math.max(0, +$('#buy').value || 0); $('#cBuy').textContent = b ? num(b, 3) + ' SOL' : '—'; $('#cTot').textContent = '~' + num(0.02 + b, 3) + ' SOL';
    const lv = W.liveLast(), sol = lv && lv.sol && lv.sol.price; const st = c && lv && c.held && lv.stables.find(x => x.code === c.code);
    $('#cLoc').textContent = c && sol ? (b ? `${W.local(b * sol * c.perUsd, c)} (${W.usd(b * sol)})` : `1 SOL = ${W.local(sol * c.perUsd, c)}`) : '—';
    if (c && st && st.price != null && c.perUsd) { const dev = (st.price * c.perUsd - 1) * 100; $('#pvRate').innerHTML += ` · <span class="lvp">${esc(st.symbol)} $${st.price.toPrecision(5)} live, ${dev >= 0 ? '+' : '−'}${Math.abs(dev).toFixed(2)}% vs reference</span>`; }
  }
  function picker() {
    const q = $('#q').value.trim().toLowerCase(); const list = S.reg.currencies.filter(c => (S.region === 'All' || c.region === S.region) && (!q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)));
    $('#picker').innerHTML = list.map(c => `<button class="${c.code === S.cur ? 'on' : ''}" data-c="${c.code}"><img src="${note(c.code)}" alt="" loading="lazy"><span><b>${c.code}${c.held ? ' · ' + esc(c.held.symbol) : ''}</b><small>${esc(c.name)}</small></span></button>`).join('') || `<div class="empty" style="grid-column:1/-1">No currency matches “${esc(q)}”.</div>`;
  }
  $('#regSeg').innerHTML = REGIONS.map(r => `<button class="${r === 'All' ? 'on' : ''}" data-r="${r}">${r === 'Middle East' ? 'Mid East' : r}</button>`).join('');
  $('#regSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.region = b.dataset.r; $$('#regSeg button').forEach(x => x.classList.toggle('on', x === b)); picker(); };
  $('#picker').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.cur = b.dataset.c; $$('#picker button').forEach(x => x.classList.toggle('on', x === b)); preview(); history.replaceState(null, '', '?c=' + S.cur); };
  $('#q').oninput = picker;
  ['#name', '#ticker', '#buy', '#imgUrl'].forEach(s => $(s).addEventListener('input', preview));
  $('#imgMode').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.mode = b.dataset.m; $$('#imgMode button').forEach(x => x.classList.toggle('on', x === b));
    $('#imgUrl').style.display = S.mode === 'u' ? '' : 'none'; $('#imgHint').textContent = S.mode === 'u' ? 'An https link to a square image (png, jpg, webp). It goes into the on-chain metadata, so keep it short.' : 'Your coin\'s image is its currency\'s note. Or paste a link to your own image.'; preview(); };

  function button() { const b = $('#go');
    if (!S.pad) { b.disabled = true; b.textContent = 'The launchpad opens soon'; return; }
    b.disabled = false; b.textContent = WL.pk ? 'Launch $' + ($('#ticker').value.toUpperCase().replace(/[^A-Z0-9]/g, '') || 'TOKEN') : 'Connect wallet to launch'; }
  addEventListener('wrld:wallet', button); $('#ticker').addEventListener('input', button);
  $('#go').onclick = async () => {
    try {
      if (!WL.pk) { await connect(); return; }
      const name = $('#name').value.trim(), symbol = $('#ticker').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (name.length < 2) throw new Error('give your coin a name'); if (symbol.length < 2) throw new Error('give your coin a ticker');
      if (S.mode === 'u' && !img()) throw new Error('paste an https image link, or use the note');
      st('building the LaunchLab transaction…');
      const r = await api('buildLaunch', '', { wallet: WL.pk, pad: S.pad, name, symbol, currency: S.cur, image: img() || 'n', buySol: +$('#buy').value || 0 });
      const s = await signSend(r.txs, m => st(m));
      st(`$${esc(symbol)} is live, paired with the ${esc(S.reg.by[S.cur].name)}.<br>mint <b>${esc(r.mint)}</b><br>transaction ${txLink(s.sigs[0])} · <a href="/coin?m=${r.mint}">open its page →</a> · <a href="https://raydium.io/launchpad/token/?mint=${r.mint}" target="_blank" rel="noopener">trade on Raydium ↗</a>`, 'ok');
    } catch (e) { if (e.message !== 'no wallet') st(esc(e.message), 'err'); }
  };
  registry().then(reg => { S.reg = reg; if (!reg.by[S.cur]) S.cur = 'USD'; picker(); preview(); const on = $('#picker .on'), pk = $('#picker'); if (on) pk.scrollTop = Math.max(0, on.offsetTop - pk.offsetTop - 80); });
  config().then(c => { S.pad = c.pad; button(); });
  W.liveSub(() => preview());
  const tq = new URLSearchParams(location.search).get('t'); if (tq) { $('#ticker').value = tq.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10); }
  preview();
})();
