// WRLD shared: helpers, the nav, the wallet, the registry. Every number on the site comes from /api/wrld (chain + live rates).
window.W = (() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const short = a => a ? a.slice(0, 4) + '…' + a.slice(-4) : '';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  async function api(a, q = '', body) {
    const r = await fetch('/api/wrld?a=' + a + q, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
    const j = await r.json().catch(() => ({ error: 'bad response' })); if (!r.ok || j.error) throw new Error(j.error || 'request failed'); return j;
  }
  const usd = (x, d) => x == null || !isFinite(x) ? '—' : '$' + (+x).toLocaleString('en-US', { minimumFractionDigits: d ?? 2, maximumFractionDigits: d ?? 2 });
  const big = x => x == null || !isFinite(x) ? '—' : x >= 1e9 ? '$' + (x / 1e9).toFixed(2) + 'B' : x >= 1e6 ? '$' + (x / 1e6).toFixed(2) + 'M' : x >= 1e4 ? '$' + (x / 1e3).toFixed(1) + 'K' : usd(x, x >= 1000 ? 0 : 2);
  const num = (x, d = 2) => x == null || !isFinite(x) ? '—' : (+x).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
  // a rate shown the way people read it: 1 USD = 50.77 TRY, with sensible decimals
  const rate = x => x == null ? '—' : x >= 1000 ? num(x, 0) : x >= 100 ? x.toFixed(1) : x >= 10 ? x.toFixed(2) : x.toFixed(3);
  const local = (amount, c) => !c || amount == null ? '—' : num(amount, amount >= 1000 ? 0 : amount >= 1 ? 2 : 4) + ' ' + (c.symbol.length <= 3 && c.symbol !== c.code ? c.symbol : c.code);
  const note = code => '/notes/' + code + '.png';
  const ago = t => { if (!t) return '—'; const s = Math.max(1, Math.round(Date.now() / 1000 - t)); return s < 60 ? s + 's ago' : s < 3600 ? Math.round(s / 60) + 'm ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago'; };
  const toast = m => { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.append(t); } t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };

  // the registry: 159 currencies and today's rates, cached for the page
  let regP = null;
  const registry = () => regP || (regP = api('registry').then(j => { j.by = Object.fromEntries(j.currencies.map(c => [c.code, c])); return j; }));
  let cfgP = null;
  const config = () => cfgP || (cfgP = api('config').catch(() => ({ pad: null, mint: null })));

  config().then(c => { const x = document.getElementById('xlink'); if (x) { if (c.x) x.href = c.x; else x.remove(); } });
  // nav: solid once you scroll, the page you're on, the phone menu
  const nav = $('.nav'); if (nav) addEventListener('scroll', () => nav.classList.toggle('solid', scrollY > 8), { passive: true });
  $$('.links a').forEach(a => { const p = a.getAttribute('href'); if (p.includes('#') || /^https?:/.test(p)) return; if (p === location.pathname || (p !== '/' && location.pathname.startsWith(p))) a.classList.add('on'); });
  const mb = $('.menu'); if (mb) mb.onclick = () => $('.links').classList.toggle('open');
  $$('.links a').forEach(a => a.addEventListener('click', () => $('.links').classList.remove('open')));
  // on the home page the nav follows you down: the section you're reading lights up
  if (location.pathname === '/') { const spy = $$('.links a[href^="/#"]').map(a => [a, document.getElementById(a.getAttribute('href').split('#')[1])]).filter(([, s]) => s), home = $('.links a[href="/"]');
    const mk = document.getElementById('markets'), inside = el => { const r = el.getBoundingClientRect(), y = innerHeight * .42; return r.top < y && r.bottom > y; };
    const onScroll = () => { let cur = null; for (const [a, sec] of spy) if (inside(sec)) cur = a;
      spy.forEach(([a]) => a.classList.toggle('on', a === cur)); if (home) home.classList.toggle('on', !cur && (scrollY < innerHeight * .6 || (mk && inside(mk)))); };
    addEventListener('scroll', onScroll, { passive: true }); onScroll(); }

  // search: every currency and every page, from the nav button, ⌘K / Ctrl K, or "/"
  const PAGES = [['Markets', '/'], ['The world, live', '/#world'], ['Stablecoins, live', '/#stables'], ['Money map', '/#map'], ['Pair it', '/#pair'], ['Reserve', '/reserve'], ['Rates and converter', '/rates'], ['Launch a coin', '/launch'], ['Docs', '/docs'], ['Brand kit', '/brand']];
  let pal = null;
  const closePal = () => { if (pal) pal.classList.remove('open'); };
  function openPal() {
    if (!pal) { pal = document.createElement('div'); pal.className = 'pal';
      pal.innerHTML = '<div class="palb" role="dialog" aria-label="Search"><div class="pali"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input placeholder="Search 159 currencies and every page" autocomplete="off" spellcheck="false"><kbd>esc</kbd></div><div class="palr"></div></div>';
      document.body.append(pal); const inp = $('input', pal), res = $('.palr', pal); let k = 0;
      const draw = () => { const q = inp.value.trim().toLowerCase(); registry().then(reg => {
        const score = c => { const cd = c.code.toLowerCase(), nm = c.name.toLowerCase(); if (!q) return 1; if (cd === q) return 100; if (cd.startsWith(q)) return 80;
          if (nm.split(/[\s-]+/).some(w => w.startsWith(q))) return 60; if (nm.includes(q)) return 40; if (c.symbol.toLowerCase() === q) return 35; if (q.length > 2 && c.region.toLowerCase().startsWith(q)) return 20; return 0; };
        const cur = reg.currencies.map(c => [c, score(c)]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1] || a[0].name.localeCompare(b[0].name)).map(([c]) => c).slice(0, q ? 12 : 6)
          .map(c => `<a href="/currency?c=${c.code}"><img src="${note(c.code)}" alt=""><b>${c.code}</b><span>${esc(c.name)}</span><em>1 USD = ${rate(c.perUsd)}</em></a>`);
        const pg = PAGES.filter(([n]) => !q || n.toLowerCase().includes(q)).map(([n, h]) => `<a href="${h}"><i>↗</i><b>Page</b><span>${esc(n)}</span><em></em></a>`);
        k = 0; res.innerHTML = [...cur, ...pg].join('') || '<div class="paln">Nothing matches that.</div>'; const f = $('a', res); if (f) f.classList.add('on'); }).catch(() => {}); };
      inp.addEventListener('input', draw);
      inp.addEventListener('keydown', e => { const as = $$('a', res); if (!as.length) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); k = (k + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length; as.forEach((a, j) => a.classList.toggle('on', j === k)); as[k].scrollIntoView({ block: 'nearest' }); }
        if (e.key === 'Enter') { e.preventDefault(); location.href = as[k].getAttribute('href'); closePal(); } });
      pal.addEventListener('click', e => { if (e.target === pal) closePal(); else if (e.target.closest('a')) closePal(); });
      draw(); }
    pal.classList.add('open'); const i = $('input', pal); i.value = ''; i.dispatchEvent(new Event('input')); setTimeout(() => i.focus(), 30); }
  addEventListener('keydown', e => { if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || ''))) { e.preventDefault(); openPal(); } if (e.key === 'Escape') closePal(); });
  const sb = $('#srch'); if (sb) sb.onclick = openPal;

  // the home page's intro (assets/intro.js): things that should start as the page shows through wait for it
  const afterIntro = fn => { if (window.WRLD_INTRO && !window.WRLD_INTRO_DONE) addEventListener('wrld:intro', () => fn(), { once: true }); else fn(); };

  // live markets (SOL and the stablecoins the reserve buys, from Jupiter): one 30 s poll shared by everything on the page
  const lsubs = []; let llast = null, ltimer = null, lfail = false;
  const lpull = () => api('live').then(v => { llast = v; lfail = false; lsubs.forEach(f => f(v)); }).catch(() => { lfail = true; lsubs.forEach(f => f(null)); });
  const liveSub = fn => { lsubs.push(fn); if (llast) fn(llast); if (!ltimer) { lpull(); ltimer = setInterval(() => { if (!document.hidden) lpull(); }, 30000); } };
  // the nav's SOL chip
  const sc = $('#navSol'); if (sc) liveSub(v => { if (!v || !v.sol || v.sol.price == null) return; const el = $('span', sc), t = usd(v.sol.price, 2), ch = v.sol.change;
    if (el.textContent !== t) { const was = el.textContent; el.textContent = t; if (was !== '—' && !RM) { sc.classList.remove('fl'); void sc.offsetWidth; sc.classList.add('fl'); } }
    sc.classList.toggle('dn', ch != null && ch < 0); sc.title = `SOL ${t}${ch == null ? '' : ' · ' + (ch < 0 ? '' : '+') + ch.toFixed(2) + '% in 24h'} · live from Jupiter`; });

  // headings rise in word by word as you reach them
  const words = h => { const walk = n => [...n.childNodes].forEach(c => { if (c.nodeType === 3) { const parts = c.textContent.split(/(\s+)/); const f = document.createDocumentFragment();
      parts.forEach(t => { if (!t) return; if (/^\s+$/.test(t)) f.append(t); else { const w = document.createElement('span'); w.className = 'w'; const i = document.createElement('i'); i.textContent = t; w.append(i); f.append(w); } }); c.replaceWith(f); }
    else if (c.nodeType === 1 && !c.classList.contains('w')) walk(c); }); walk(h); $$('.w > i', h).forEach((i, k) => i.style.setProperty('--wi', k)); };
  const hio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('wv'); hio.unobserve(e.target); } }), { threshold: .3 });
  if (!RM) $$('.sec h2, .close h2, main h1:not(.flaphead), main section[id] > h2').forEach(h => { words(h); h.classList.add('wh'); hio.observe(h); });

  // things rise in as you reach them
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { threshold: .12 });
  const reveal = root => $$('.rv', root || document).forEach(el => io.observe(el));
  reveal();

  // the wallet: Phantom, Solflare or Backpack; transactions are built by the API and signed here
  const WL = { pk: null, p: null, name: '' };
  const providers = () => [['Phantom', window.phantom && window.phantom.solana], ['Solflare', window.solflare && window.solflare.isSolflare && window.solflare], ['Backpack', window.backpack]].filter(([, p]) => p);
  const paint = () => $$('[data-connect]').forEach(b => { b.textContent = WL.pk ? short(WL.pk) : 'Connect'; });
  async function connect() {
    if (WL.pk) return WL.pk; const ps = providers(); if (!ps.length) { toast('No Solana wallet found. Open WRLD in Phantom, Solflare or Backpack.'); throw new Error('no wallet'); }
    const [name, p] = ps[0]; const r = await p.connect(); WL.pk = ((r && r.publicKey) || p.publicKey).toString(); WL.p = p; WL.name = name; paint(); dispatchEvent(new Event('wrld:wallet')); return WL.pk;
  }
  $$('[data-connect]').forEach(b => b.addEventListener('click', () => connect().catch(() => { })));
  const ps = providers(); if (ps.length && ps[0][1].connect) ps[0][1].connect({ onlyIfTrusted: true }).then(r => { if (r && r.publicKey) { WL.pk = r.publicKey.toString(); WL.p = ps[0][1]; WL.name = ps[0][0]; paint(); dispatchEvent(new Event('wrld:wallet')); } }).catch(() => { });
  const b64 = u => { let s = ''; u.forEach(c => s += String.fromCharCode(c)); return btoa(s); }, unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function signSend(list, st = () => { }, versioned) {
    const S = window.solanaWeb3; if (!S) throw new Error('the signer did not load');
    const txs = list.map(t => versioned ? S.VersionedTransaction.deserialize(unb64(t)) : S.Transaction.from(unb64(t)));
    st('check your wallet…'); const signed = WL.p.signAllTransactions ? await WL.p.signAllTransactions(txs) : [await WL.p.signTransaction(txs[0])];
    st('sending…'); return api('send', '', { txs: signed.map(t => b64(t.serialize())) });
  }
  const txLink = sig => `<a href="https://solscan.io/tx/${sig}" target="_blank" rel="noopener">${short(sig)} ↗</a>`;
  return { $, $$, esc, short, sleep, RM, api, usd, big, num, rate, local, note, ago, toast, registry, config, reveal, connect, signSend, txLink, WL, liveSub, liveLast: () => llast, liveFailed: () => lfail, afterIntro };
})();
