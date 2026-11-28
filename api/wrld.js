// WRLD API: launch memecoins paired to a real currency on Raydium LaunchLab. 1% of every curve trade fills that currency's reserve.
// GET  a=registry (159 currencies, live rates) · a=live (SOL + held stablecoins, Jupiter) · a=hist (a year of USD vs 29, ECB) · a=coins (coins on the WRLD launchpad) · a=coin&m= · a=reserve · a=history
//      a=t (token metadata: the currency is part of the link, so it's on-chain) · a=pad&admin= · a=holdings&wallet=
// POST a=buildPad · a=buildLaunch · a=claim · a=receipt · a=send   (every transaction is signed in the visitor's own wallet)
const { Connection, PublicKey, Keypair, SystemProgram, Transaction, TransactionInstruction } = require('@solana/web3.js');
const BN = require('bn.js');
const R = require('@raydium-io/raydium-sdk-v2');
const CFG = require('./wrld-config.json');
const REG = require('./wrld-currencies.json');

const RPC = process.env.RPC_URL || 'https://api.mainnet-beta.solana.com';
const LAUNCH_API = 'https://launch-mint-v1.raydium.io';
const WSOL = new PublicKey('So11111111111111111111111111111111111111112');
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const PROGRAM = R.LAUNCHPAD_PROGRAM, RAYDIUM_PLATFORM = R.LAUNCHPAD_PLATFORM;
const CONFIG = R.getPdaLaunchpadConfigId(PROGRAM, WSOL, 0, 0).publicKey;
const TAG = new PublicKey(process.env.WRLD_TAG || '4eBZ1iLgh7f4CtsKomdX2P31v1p4Jj7isH7dEe9C2uv4'); // every WRLD launch and reserve receipt sends 0 SOL here, so all of it can be found on-chain
const MEMO = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
const SUPPLY = new BN('1000000000000000'), SELL = new BN('793100000000000');
const PPM = 1e6;
const conn = new Connection(RPC, 'confirmed');
const PIN = { pad: process.env.WRLD_PAD || CFG.pad, mint: process.env.WRLD_MINT || CFG.mint, reserve: process.env.WRLD_RESERVE || CFG.reserve };
const BY = Object.fromEntries(REG.map(c => [c.code, c]));

const out = (res, code, body, cache) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', cache || 'no-store'); res.end(JSON.stringify(body)); };
const b64u = s => Buffer.from(s).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString();
const host = req => process.env.WRLD_HOST || ('https://' + (req.headers['x-forwarded-host'] || req.headers.host));
const body = req => new Promise(ok => { if (req.body) return ok(typeof req.body === 'string' ? JSON.parse(req.body) : req.body); let d = ''; req.on('data', c => d += c); req.on('end', () => { try { ok(JSON.parse(d || '{}')); } catch { ok({}); } }); });
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, n);
const str = b => Buffer.from(b).toString('utf8').replace(/\0/g, '').trim();
const pk = (s, what) => { try { return new PublicKey(String(s)); } catch { throw new Error(what || 'bad address'); } };
const padIdOf = admin => R.getPdaPlatformId(PROGRAM, admin).publicKey;
const vaultOf = padId => R.getPdaPlatformVault(PROGRAM, padId, WSOL).publicKey;
const pct = n => +(+n.toString() / PPM * 100).toFixed(4);
const getJ = async (url, ms = 8000) => { const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { accept: 'application/json' } }); if (!r.ok) throw new Error(url.split('/')[2] + ' ' + r.status); return r.json(); };

// names a coin can't have: slurs and the like stay off the board (checked on the name and the ticker, letters only)
const BLOCK_IN = ['nigger', 'nigga', 'faggot', 'retard', 'tranny', 'wetback', 'hitler', 'kike'], BLOCK_WORD = ['fag', 'goy', 'goys', 'spic', 'coon', 'gook', 'paki', 'chink', 'nazi', 'rape', 'pedo'];
const blocked = s => { const t = String(s || '').toLowerCase().replace(/0/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/4|@/g, 'a').replace(/5|\$/g, 's');
  const flat = t.replace(/[^a-z]/g, ''); return BLOCK_IN.some(w => flat.includes(w)) || t.split(/[^a-z]+/).some(w => BLOCK_WORD.includes(w)); };

// ---------------------------------------------------------------- live exchange rates (open.er-api.com, daily), cached in memory
let rateCache = null;
async function rates() {
  if (rateCache && Date.now() - rateCache.t < 30 * 60000) return rateCache.v;
  const j = await getJ('https://open.er-api.com/v6/latest/USD', 9000);
  if (j.result !== 'success' || !j.rates) throw new Error('exchange rates unavailable');
  const v = { at: Date.now(), updated: j.time_last_update_unix * 1000, next: j.time_next_update_unix * 1000, rates: Object.fromEntries(REG.map(c => [c.code, j.rates[c.code] || null])) };
  rateCache = { t: Date.now(), v }; return v;
}
async function registry() {
  const r = await rates().catch(() => null);
  return { at: Date.now(), updated: r ? r.updated : null, source: 'open.er-api.com', currencies: REG.map(c => ({ ...c, perUsd: r ? r.rates[c.code] : null })) };
}

// ---------------------------------------------------------------- live markets: SOL and every stablecoin the reserve buys (Jupiter)
let liveCache = null;
async function live() {
  if (liveCache && Date.now() - liveCache.t < 20000) return liveCache.v;
  const held = REG.filter(c => c.held && c.held.mint), ids = [...held.map(c => c.held.mint), WSOL.toBase58()];
  const arr = await getJ('https://lite-api.jup.ag/tokens/v2/search?query=' + ids.join(','), 8000);
  const by = Object.fromEntries((Array.isArray(arr) ? arr : []).map(t => [t.id, t])), n = v => (v === undefined || v === null || isNaN(+v)) ? null : +v;
  const s = by[WSOL.toBase58()] || {};
  const v = { at: Date.now(), source: 'Jupiter', sol: { price: n(s.usdPrice), change: n((s.stats24h || {}).priceChange) },
    stables: held.map(c => { const t = by[c.held.mint] || {}, st = t.stats24h || {};
      return { code: c.code, symbol: c.held.symbol, issuer: c.held.issuer, mint: c.held.mint, price: n(t.usdPrice), liquidity: n(t.liquidity), holders: n(t.holderCount),
        volume: (n(st.buyVolume) || 0) + (n(st.sellVolume) || 0), change: n(st.priceChange), traders: n(st.numTraders) }; }) };
  liveCache = { t: Date.now(), v }; return v;
}
// ---------------------------------------------------------------- a year of the dollar against 29 currencies (ECB reference rates via Frankfurter)
let yearCache = null;
async function hist() {
  if (yearCache && Date.now() - yearCache.t < 6 * 3600000) return yearCache.v;
  const day = x => x.toISOString().slice(0, 10), from = day(new Date(Date.now() - 365 * 864e5));
  const j = await getJ(`https://api.frankfurter.dev/v1/${from}..?base=USD`, 9000);
  const dates = Object.keys(j.rates || {}).sort(); if (dates.length < 2) throw new Error('history unavailable');
  const step = Math.max(1, Math.round(dates.length / 60)), pick = dates.filter((x, i) => i % step === 0 || i === dates.length - 1);
  const codes = Object.keys(j.rates[dates[dates.length - 1]]).filter(c => BY[c]).sort();
  const v = { at: Date.now(), source: 'ECB reference rates via Frankfurter', start: j.start_date, end: j.end_date, dates: pick,
    series: Object.fromEntries(codes.map(c => [c, pick.map(x => (j.rates[x] || {})[c] ?? null)])) };
  yearCache = { t: Date.now(), v }; return v;
}

// ---------------------------------------------------------------- the launchpad (the p4d / 1ndex engine)
let chainCache = null;
async function chain() {
  if (chainCache && Date.now() - chainCache.t < 60000) return chainCache.v;
  const [ca, pa] = await conn.getMultipleAccountsInfo([CONFIG, RAYDIUM_PLATFORM]);
  if (!ca) throw new Error('LaunchLab config not found');
  const v = { cfg: R.LaunchpadConfig.decode(ca.data), ray: pa ? R.PlatformConfig.decode(pa.data) : null };
  chainCache = { t: Date.now(), v }; return v;
}
function decodePad(id, data) { const p = R.PlatformConfig.decode(data); return { id: id.toBase58(), name: str(p.name), web: str(p.web), img: str(p.img), feePct: pct(p.feeRate), creatorFeePct: pct(p.creatorFeeRate), lp: { burn: pct(p.burnScale), platform: pct(p.platformScale), creator: pct(p.creatorScale) }, claimWallet: p.platformClaimFeeWallet.toBase58() }; }
async function pad(q) {
  const id = q.get('id') ? pk(q.get('id'), 'bad pad id') : padIdOf(pk(q.get('admin'), 'bad wallet'));
  const [acc, vault] = await conn.getMultipleAccountsInfo([id, vaultOf(id)]);
  if (!acc || !acc.owner.equals(PROGRAM)) return { exists: false, id: id.toBase58() };
  let unclaimedSol = 0; if (vault && vault.data.length >= 72) unclaimedSol = Number(vault.data.readBigUInt64LE(64)) / 1e9;
  return { exists: true, ...decodePad(id, acc.data), vault: vaultOf(id).toBase58(), unclaimedSol };
}
const tagIx = (from, extra) => { const ix = SystemProgram.transfer({ fromPubkey: from, toPubkey: TAG, lamports: 0 }); if (extra) ix.keys.push({ pubkey: extra, isSigner: false, isWritable: false }); return ix; };
const memoIx = (signer, text) => new TransactionInstruction({ programId: MEMO, keys: [{ pubkey: signer, isSigner: true, isWritable: false }], data: Buffer.from(text, 'utf8') });
const fits = t => { try { t.serialize({ requireAllSignatures: false, verifySignatures: false }); return true; } catch { return false; } };
async function finish(txs, wallet, signers, tagFn, simulate) {
  const { blockhash } = await conn.getLatestBlockhash('confirmed');
  const mk = ixs => { const t = new Transaction(); t.add(...ixs); t.feePayer = wallet; t.recentBlockhash = blockhash; const need = signers.filter(s => t.instructions.some(ix => ix.keys.some(k => k.isSigner && k.pubkey.equals(s.publicKey)))); if (need.length) t.partialSign(...need); return t; };
  let list = txs.map((tx, i) => mk(i === 0 && tagFn ? [...tx.instructions, tagFn(false)] : tx.instructions));
  if (tagFn && !fits(list[0])) { list = txs.map(tx => mk(tx.instructions)); list.push(mk([tagFn(true)])); }
  let sim = null;
  if (simulate) sim = await Promise.all(list.slice(0, 1).map(async t => { const r = await conn.simulateTransaction(t); return { err: r.value.err, units: r.value.unitsConsumed, logs: (r.value.logs || []).slice(-16) }; }));
  return { txs: list.map(t => Buffer.from(t.serialize({ requireAllSignatures: false, verifySignatures: false })).toString('base64')), sim };
}
const txsOf = m => m.transactions ? m.transactions : [{ instructions: m.transaction && m.transaction.instructions && m.transaction.instructions.length ? m.transaction.instructions : m.builder.allInstructions }];
async function sdk(owner) { const r = await R.Raydium.load({ connection: conn, owner, cluster: 'mainnet', disableLoadToken: true, disableFeatureCheck: true, blockhashCommitment: 'confirmed' }); if (module.exports._t && module.exports._t.onLoad) module.exports._t.onLoad(r); return r; }

// the WRLD launchpad: 1% of every curve trade to the reserve wallet; at graduation 90% of the LP is burned and 10% kept as a Raydium fee key
async function buildPad(req) {
  const b = await body(req); const wallet = pk(b.wallet, 'connect a wallet first');
  const id = padIdOf(wallet); if (await conn.getAccountInfo(id)) throw new Error(`this wallet already has a launchpad (${id.toBase58()}). one per wallet.`);
  const { ray } = await chain(); if (!ray) throw new Error('could not read Raydium’s platform settings');
  const feePct = 1, burn = 90 * 1e4;
  const raydium = await sdk(wallet);
  const made = await raydium.launchpad.createPlatformConfig({
    programId: PROGRAM, platformAdmin: wallet, platformClaimFeeWallet: wallet, platformLockNftWallet: wallet, platformVestingWallet: wallet,
    cpConfigId: ray.cpConfigId, migrateCpLockNftScale: { platformScale: new BN(PPM - burn), creatorScale: new BN(0), burnScale: new BN(burn) },
    transferFeeExtensionAuth: wallet, creatorFeeRate: new BN(0), feeRate: new BN(Math.round(feePct * 1e4)),
    name: CFG.name, web: clean(b.web || host(req), 120), img: clean(b.img || host(req) + '/fav-512.png', 200), txVersion: R.TxVersion.LEGACY, feePayer: wallet,
  });
  const r = await finish(txsOf(made), wallet, [], () => tagIx(wallet), !!b.simulate);
  return { pad: id.toBase58(), ...r };
}
async function buildLaunch(req) {
  const b = await body(req); const wallet = pk(b.wallet, 'connect a wallet first'), padId = pk(b.pad || PIN.pad || '', 'the WRLD launchpad is not open yet');
  const padAcc = await conn.getAccountInfo(padId); if (!padAcc || !padAcc.owner.equals(PROGRAM)) throw new Error('the WRLD launchpad is not open yet');
  const { cfg } = await chain(); const raise = 85;
  const name = clean(b.name, 32), symbol = String(b.symbol || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  if (name.length < 2) throw new Error('give your coin a name'); if (symbol.length < 2) throw new Error('give your coin a ticker (2 to 10 letters)');
  if (blocked(name) || blocked(symbol)) throw new Error('that name isn’t allowed on WRLD');
  const code = String(b.currency || '').toUpperCase(); if (!BY[code]) throw new Error('pick a currency');
  let img = String(b.image || 'n'); if (img === 'n') img = 'n'; else if (/^https:\/\/[^\s"'<>]{6,140}$/.test(img)) img = 'u' + b64u(img); else throw new Error('use the currency’s note, or paste an https image link');
  const uri = host(req) + '/api/wrld?a=t&n=' + encodeURIComponent(name) + '&s=' + symbol + '&c=' + code + '&i=' + img;
  if (uri.length > 200) throw new Error('name or image link too long for on-chain metadata. use the note or a shorter link');
  const buySol = Math.max(0, +b.buySol || 0); if (buySol > 20) throw new Error('the dev buy is capped at 20 SOL here');
  const mint = Keypair.generate(); const raydium = await sdk(wallet);
  const { transactions, extInfo } = await raydium.launchpad.createLaunchpad({
    programId: PROGRAM, mintA: mint.publicKey, decimals: 6, name, symbol, uri, migrateType: 'cpmm', configId: CONFIG, configInfo: cfg, mintBDecimals: 9, platformId: padId,
    txVersion: R.TxVersion.LEGACY, slippage: new BN(100), buyAmount: new BN(Math.round(buySol * 1e9)), createOnly: buySol === 0,
    supply: SUPPLY, totalSellA: SELL, totalFundRaisingB: new BN(Math.round(raise * 1e9)), totalLockedAmount: new BN(0), cliffPeriod: new BN(0), unlockPeriod: new BN(0),
    extraSigners: [mint], feePayer: wallet, computeBudgetConfig: { units: 600000, microLamports: 60000 },
  });
  const r = await finish(transactions, wallet, [mint], extra => tagIx(wallet, extra ? mint.publicKey : null), !!b.simulate);
  return { mint: mint.publicKey.toBase58(), pool: extInfo?.address?.poolId?.toBase58() || R.getPdaLaunchpadPoolId(PROGRAM, mint.publicKey, WSOL).publicKey.toBase58(), uri, currency: code, ...r };
}
// the token's metadata: the currency lives in the link, so anyone can read a coin's currency from the chain
function tokenMeta(req, q) {
  const name = clean(q.get('n'), 32), symbol = clean(q.get('s'), 10), code = String(q.get('c') || '').toUpperCase(), i = String(q.get('i') || 'n'), cur = BY[code];
  const image = i[0] === 'u' ? unb64u(i.slice(1)) : host(req) + '/notes/' + (cur ? code : 'USD') + '.png';
  return { name, symbol, image, description: cur ? `Paired with the ${cur.name} on WRLD. 1% of every trade of $${symbol} on its bonding curve fills the ${cur.name} reserve.` : 'Launched on WRLD.', external_url: host(req), attributes: cur ? [{ trait_type: 'Currency', value: code }, { trait_type: 'Held as', value: cur.held ? cur.held.symbol : 'USDC set aside' }] : [], createdOn: host(req) };
}
const codeOf = url => { try { return (new URL(url).searchParams.get('c') || '').toUpperCase(); } catch { return ''; } };
async function coins() {
  if (!PIN.pad) return { open: false, coins: [] };
  const j = await getJ(`${LAUNCH_API}/get/list?sort=new&size=100&mintType=default&platformId=${PIN.pad}`).catch(() => null);
  const rows = (j && j.data && j.data.rows) || [];
  return { open: true, pad: PIN.pad, coins: rows.filter(r => !r.platformInfo || r.platformInfo.pubKey === PIN.pad).map(r => { const code = codeOf(r.metadataUrl);
    return { mint: r.mint, pool: r.poolId, name: r.name, symbol: r.symbol, image: r.imgUrl, created: r.createAt, mcapUsd: r.marketCap, progress: r.finishingRate, volumeUsd: r.volumeU, currency: BY[code] ? code : null, graduated: r.status === 'Migrated' || r.finishingRate >= 100 }; }).filter(c => c.currency && !blocked(c.name) && !blocked(c.symbol)) };
}
async function coinOne(q) {
  const m = pk(q.get('m'), 'bad mint').toBase58(); const all = await coins(); const c = (all.coins || []).find(x => x.mint === m);
  if (!c) throw new Error('not a WRLD coin');
  return c;
}
async function claim(req) {
  const b = await body(req); const wallet = pk(b.wallet, 'connect a wallet first'), id = padIdOf(wallet);
  if (!(await conn.getAccountInfo(id))) throw new Error('this wallet has no launchpad');
  const raydium = await sdk(wallet);
  const made = await raydium.launchpad.claimVaultPlatformFee({ programId: PROGRAM, platformId: id, mintB: WSOL, claimFeeWallet: wallet, txVersion: R.TxVersion.LEGACY, feePayer: wallet });
  return finish(txsOf(made), wallet, [], null, !!b.simulate);
}
// a reserve receipt: one memo per coin, 'wrld:s:<CODE>:<mint>:<sol lamports>:<usd cents>:<coin volume cents>:<token>:<amount>' + the 0 SOL tag
async function receipt(req) {
  const b = await body(req); const wallet = pk(b.wallet, 'connect a wallet first');
  const rows = Array.isArray(b.rows) ? b.rows.slice(0, 8) : []; if (!rows.length) throw new Error('nothing to record');
  const ixs = rows.map(r => { const code = String(r.code || '').toUpperCase(); if (!BY[code]) throw new Error('bad currency in receipt'); pk(r.mint, 'bad coin in receipt');
    return memoIx(wallet, ['wrld', 's', code, r.mint, Math.round(+r.lamports || 0), Math.round(+r.usdCents || 0), Math.round(+r.volCents || 0), String(r.token || 'USDC').replace(/[^A-Za-z0-9]/g, '').slice(0, 8), String(+r.amount || 0)].join(':')); });
  return finish([{ instructions: [...ixs, tagIx(wallet)] }], wallet, [], null, !!b.simulate);
}

// ---------------------------------------------------------------- the reserve: one public wallet, read live; every receipt read back from the chain
function reserveWallet(padInfo) { return PIN.reserve || (padInfo && padInfo.claimWallet) || null; }
let histCache = null;
async function history() {
  if (histCache && Date.now() - histCache.t < 30000) return histCache.v;
  const sigs = (await conn.getSignaturesForAddress(TAG, { limit: 200 })).filter(s => !s.err);
  const rows = [];
  for (let i = 0; i < sigs.length && i < 120; i += 20) {
    const batch = sigs.slice(i, i + 20);
    const txs = await Promise.all(batch.map(s => conn.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 }).catch(() => null)));
    txs.forEach((tx, k) => { if (!tx) return; const logs = (tx.meta && tx.meta.logMessages) || [];
      for (const l of logs) { const m = l.match(/Memo \(len \d+\): "(wrld:s:[^"]+)"/); if (!m) continue; const p = m[1].split(':');
        rows.push({ sig: batch[k].signature, time: batch[k].blockTime, code: p[2], mint: p[3], lamports: +p[4], usd: +p[5] / 100, vol: +p[6] / 100, token: p[7], amount: +p[8] }); } });
  }
  const v = { at: Date.now(), rows }; histCache = { t: Date.now(), v }; return v;
}
async function reserve() {
  let padInfo = null; if (PIN.pad) { try { const acc = await conn.getAccountInfo(new PublicKey(PIN.pad)); if (acc) padInfo = decodePad(new PublicKey(PIN.pad), acc.data); } catch { } }
  const who = reserveWallet(padInfo); const [reg, hist] = await Promise.all([registry(), history().catch(() => ({ rows: [] }))]);
  if (!who) return { live: false, currencies: reg.currencies.length, deposits: hist.rows };
  const owner = new PublicKey(who);
  const [bal, t1, t2] = await Promise.all([conn.getBalance(owner), conn.getParsedTokenAccountsByOwner(owner, { programId: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA') }), conn.getParsedTokenAccountsByOwner(owner, { programId: new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLuK7RcNNL4yuV5Tc6') }).catch(() => ({ value: [] }))]);
  const held = {}; for (const a of [...t1.value, ...t2.value]) { const i = a.account.data.parsed.info; held[i.mint] = (held[i.mint] || 0) + (+i.tokenAmount.uiAmount || 0); }
  let unclaimedSol = 0; if (PIN.pad) { try { const v = await conn.getAccountInfo(vaultOf(new PublicKey(PIN.pad))); if (v && v.data.length >= 72) unclaimedSol = Number(v.data.readBigUInt64LE(64)) / 1e9; } catch { } }
  // what each currency has: its real token where one exists, otherwise the USDC its receipts set aside
  const per = {};
  for (const r of hist.rows) { const p = per[r.code] || (per[r.code] = { code: r.code, usdSetAside: 0, deposits: 0, coins: new Set() }); p.deposits++; p.coins.add(r.mint); if (r.token === 'USDC' && r.code !== 'USD') p.usdSetAside += r.usd; }
  const list = reg.currencies.map(c => { const p = per[c.code]; const tok = c.held ? held[c.held.mint] || 0 : 0;
    const usd = c.held ? (c.code === 'USD' ? tok - Object.values(per).filter(x => x.code !== 'USD').reduce((a, x) => a + x.usdSetAside, 0) : null) : (p ? p.usdSetAside : 0);
    return { code: c.code, held: c.held ? { symbol: c.held.symbol, mint: c.held.mint, amount: tok } : null, usdSetAside: c.held ? 0 : (p ? p.usdSetAside : 0), usd: usd == null ? null : Math.max(0, usd), perUsd: c.perUsd, deposits: p ? p.deposits : 0, coins: p ? p.coins.size : 0 }; });
  return { live: true, wallet: who, sol: bal / 1e9, usdc: held[USDC] || 0, unclaimedSol, tokens: Object.entries(held).map(([mint, amount]) => ({ mint, amount })), currencies: list, deposits: hist.rows.slice(0, 60), updated: reg.updated };
}
async function holdings(q) {
  const owner = pk(q.get('wallet'), 'bad wallet');
  const [bal, t1] = await Promise.all([conn.getBalance(owner), conn.getParsedTokenAccountsByOwner(owner, { programId: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA') })]);
  return { wallet: owner.toBase58(), sol: bal / 1e9, tokens: t1.value.map(a => ({ mint: a.account.data.parsed.info.mint, amount: +a.account.data.parsed.info.tokenAmount.uiAmount || 0 })) };
}
async function sendTxs(req) {
  const b = await body(req); if (!Array.isArray(b.txs) || !b.txs.length || b.txs.length > 6) throw new Error('nothing to send');
  const sigs = [];
  for (const t of b.txs) { const sig = await conn.sendRawTransaction(Buffer.from(t, 'base64'), { skipPreflight: false, maxRetries: 3 }); sigs.push(sig);
    for (let k = 0; k < 30; k++) { const s = (await conn.getSignatureStatuses([sig])).value[0]; if (s && s.err) throw new Error('transaction failed: ' + JSON.stringify(s.err)); if (s && /confirmed|finalized/.test(s.confirmationStatus || '')) break; await new Promise(r => setTimeout(r, 800)); } }
  return { sigs };
}

module.exports = async (req, res) => { if (req.method === 'GET') res.setHeader('access-control-allow-origin', '*');
  const q = new URL(req.url, 'http://x').searchParams, a = q.get('a');
  try {
    if (a === 'registry') return out(res, 200, await registry(), 's-maxage=600, stale-while-revalidate=3600');
    if (a === 'live') return out(res, 200, await live(), 's-maxage=30, stale-while-revalidate=120');
    if (a === 'hist') return out(res, 200, await hist(), 's-maxage=21600, stale-while-revalidate=86400');
    if (a === 'coins') return out(res, 200, await coins(), 's-maxage=15, stale-while-revalidate=60');
    if (a === 'coin') return out(res, 200, await coinOne(q), 's-maxage=15, stale-while-revalidate=60');
    if (a === 'reserve') return out(res, 200, await reserve(), 's-maxage=20, stale-while-revalidate=60');
    if (a === 'history') return out(res, 200, await history(), 's-maxage=20, stale-while-revalidate=60');
    if (a === 't') return out(res, 200, tokenMeta(req, q), 'public, max-age=31536000, immutable');
    if (a === 'pad') return out(res, 200, await pad(q), 's-maxage=10');
    if (a === 'holdings') return out(res, 200, await holdings(q));
    if (a === 'config') return out(res, 200, { pad: PIN.pad || null, mint: PIN.mint || null, reserve: PIN.reserve || null, tag: TAG.toBase58(), currencies: REG.length, x: process.env.WRLD_X || CFG.x || null }, 's-maxage=60');
    if (req.method === 'POST' && a === 'buildPad') return out(res, 200, await buildPad(req));
    if (req.method === 'POST' && a === 'buildLaunch') return out(res, 200, await buildLaunch(req));
    if (req.method === 'POST' && a === 'claim') return out(res, 200, await claim(req));
    if (req.method === 'POST' && a === 'receipt') return out(res, 200, await receipt(req));
    if (req.method === 'POST' && a === 'send') return out(res, 200, await sendTxs(req));
    return out(res, 404, { error: 'unknown action' });
  } catch (e) { return out(res, 400, { error: e.message || String(e) }); }
};
module.exports._t = { registry, buildPad, buildLaunch, claim, receipt, tokenMeta, blocked, conn, setChain: v => { chainCache = { t: Date.now() + 1e9, v }; } };
