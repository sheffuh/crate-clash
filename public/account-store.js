/* Crate Clash accounts, the part without a screen: keeps an account's save and this browser the same. Load right after net.js, before
   anything reads localStorage. account.js has the screens, and accounts-server.js is the other end.

   The game itself still reads and writes localStorage and knows nothing about accounts. This file looks every second and a half
   whether something under KEYS changed, and sends all of it as one save, so a save never holds half a trade or half a bet.
   Another save is only ever put in place while the page loads, before the game has read anything: it is kept in ccNext and the page reloads.

     ccAccount   { n: name, lease, seq, h }   who is logged in here, and what was saved last (h is a hash of it)
     ccNext      { data, acc, drop }          a save to put in place on the next load
     ccGuest     { name: text }               what this browser had before someone logged in. It comes back after logging out

   Other files use: Account.ready (false while another device may be the one that is playing: no trades or shared bets then),
   Account.sure() -> promise of true once everything up to now is stored for good, and Account.place, where skins are saved, in words. */
'use strict';
const Account = window.Account = (() => {
  const KEYS = ['ccInv', 'ccShop', 'ccDaily', 'ccCasino', 'ccPoker', 'ccSwapKey', 'ccUse', 'ccStand', 'ccFriends', 'ccHide', 'crateClash', 'ccLap', 'ccSky', 'ccCross'], EVERY = 1500, WELCOME = 400, CAP = 5000;
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null, parse = s => { try { return JSON.parse(s); } catch { return null; } }, look = k => obj(parse(get(k)));

  /* a save that was waiting for this load. Doing it twice gives the same result, so a page closed halfway does no harm */
  { const n = look('ccNext'); if (n && obj(n.data)) try { for (const k of KEYS) put(k, typeof n.data[k] === 'string' ? n.data[k] : null); put('ccAccount', n.acc ? JSON.stringify(n.acc) : null); if (n.drop) put('ccGuest', null); put('ccNext', null); } catch (e) { console.error(e); } }

  const acc = () => { const a = look('ccAccount'); return a && typeof a.n === 'string' && typeof a.lease === 'string' ? a : null; }, keep = a => { try { put('ccAccount', JSON.stringify(a)); } catch { } };
  /* what this tab believes it is playing with */
  const whose = () => { const a = acc(); return a ? a.n + ' ' + a.lease : ''; }, adopt = a => { keep(a); mine = whose(); return !!mine; }; let mine = whose();
  /* phase: guest, check (asking the server), on, out (logged out by the server), gone (another device took over), off (this site has no accounts) */
  const site = !!window.CRATE_SITE && !!window.fetch; let phase = !site ? 'off' : acc() ? 'check' : 'guest', asked = false, trouble = '', moving = false; const fns = new Set();
  const tell = () => { for (const f of [...fns]) try { f(); } catch (e) { console.error(e); } }, turn = (p, t = '') => { if (p !== phase || t !== trouble) { phase = p; trouble = t; tell(); } };

  /* ---------- talking to the server ---------- */
  async function post(op, o = {}, keepalive = false) {
    let r; try { r = await fetch('/account/' + op, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o), credentials: 'same-origin', keepalive, signal: keepalive || !AbortSignal.timeout ? undefined : AbortSignal.timeout(30000) }); } catch { return { why: 'net' }; }
    try { const j = await r.json(); return obj(j) || { why: 'error' }; } catch { return { why: 'error' }; }
  }

  /* ---------- saving ---------- */
  let last = {}, lastH = '';
  const snap = () => { const o = {}; for (const k of KEYS) { const v = get(k); if (v !== null) o[k] = v; } return o; };
  function hash(o) {
    if (lastH && KEYS.every(k => o[k] === last[k])) return lastH; let a = 0x811c9dc5, b = 0x1b873593; for (const k of KEYS) { if (k === 'ccCross' && o[k] === undefined) continue; /* newer than the hashes already kept in people's browsers */ const s = k + '=' + (o[k] === undefined ? '\u0001' : o[k]) + '\u0000'; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519) + i | 0; } }
    last = o; return lastH = (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36);
  }
  const dirty = () => { const a = acc(); return !!a && hash(snap()) !== a.h; };
  function pack() { const a = acc(); if (!a || get('ccNext')) return null; const data = snap(), h = hash(data); if (h === a.h) return null; a.seq = (a.seq | 0) + 1; keep(a); return { h, m: { lease: a.lease, seq: a.seq, data } }; }
  let going = null, next = 0, slow = 0;
  /* one save. Returns true when there is nothing left to do, 'again' to try later, false when it makes no sense to go on */
  const push = () => going || (going = (async () => {
    const p = pack(); if (!p) return !!acc() && !moving; tell(); const r = await post('save', p.m), a = acc(); if (!a || a.lease !== p.m.lease) return false;
    if (r.ok) { if (a.seq === p.m.seq) { a.h = p.h; keep(a); } slow = 0; turn('on'); tell(); return true; }
    if (r.old) { a.seq = Math.max(a.seq | 0, r.seq | 0); keep(a); return 'again'; }
    if (r.why === 'gone') { gone(); return false; } if (r.why === 'out') { turn('out'); return false; }
    next = performance.now() + Math.min(30000, 1500 * 2 ** Math.min(slow++, 5)); turn(phase, r.why === 'bad' || r.why === 'big' ? 'bad' : 'late'); return 'again';
  })().finally(() => { going = null; }));
  /* saved for good, everything up to now? Trades and bets ask this before they tell the other side that a step is done */
  async function sure(ms = 15000) {
    if (!acc() || phase === 'off') return !moving; const end = performance.now() + ms;
    while (!moving && ['on', 'check'].includes(phase)) { if (phase === 'on') { const r = await push(); if (r === false) return false; if (r === true && !dirty()) return true; } if (performance.now() > end) return false; await new Promise(f => setTimeout(f, slow ? 700 : 60)); }
    return false;
  }
    setInterval(() => { if (phase === 'on' && !moving && performance.now() > next && dirty()) push(); }, EVERY);
  /* the page is being closed or put away: a last save that may finish without it. Browsers allow 64 KB for this */
  const bye = () => { if (phase !== 'on' || moving) return; const p = pack(); if (!p) return; const big = JSON.stringify(p.m).length > 50000; post('save', p.m, !big).then(r => { const a = acc(); if (r.ok && a && a.lease === p.m.lease && a.seq === p.m.seq) { a.h = p.h; keep(a); tell(); } }); };
  addEventListener('pagehide', bye); document.addEventListener('visibilitychange', () => { if (document.hidden) bye(); });

  /* ---------- hearing about other devices ---------- */
  let ws = null, tries = 0;
  function listen() {
    const a = acc(); if (ws || phase !== 'on' || !a || !window.WebSocket) return; const s = ws = new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}/account/live`);
    s.onopen = () => s.send(JSON.stringify({ lease: a.lease }));
    s.onmessage = async e => {
      if (s !== ws) return; const m = parse(e.data) || {}; if (m.ok) tries = 0; if (m.out) return turn('out'); if (m.gone) return gone();
      if (m.release) { for (let i = 0; i < 4 && await push() === 'again'; i++) await new Promise(f => setTimeout(f, 300)); gone(); if (s.readyState === 1) s.send('freed'); }
    };
    s.onclose = () => { if (s !== ws) return; ws = null; if (phase === 'on') setTimeout(listen, Math.min(30000, 1000 * 2 ** Math.min(tries++, 5)) * (.7 + Math.random() * .6)); };
  }
  function gone() { turn('gone'); }

  /* ---------- changing whose save this browser holds ---------- */
  function move(n) { moving = true; tell(); try { put('ccNext', JSON.stringify(n)); } catch { moving = false; tell(); return { why: 'room' }; } location.reload(); return { moving: 1 }; }
  const account = r => ({ n: r.n, lease: r.lease, seq: 0, h: '' });
  /* something was won, bought or put aside here without an account */
  function guest() {
    const i = look('ccInv') || {}, s = look('ccShop') || {}, c = look('ccCasino') || {}, l = Array.isArray(i.l) ? i.l : [], coins = Math.floor(+s.coins) || 0;
    return { skins: l.length, coins: Math.max(0, coins - WELCOME), open: !!(i.h && i.h.length || Object.keys(look('ccPoker') || {}).length || Object.keys(obj(c.open) || {}).length), any: l.length > 0 || coins > WELCOME || !!(i.h && i.h.length) };
  }
  /* puts what this browser had as a guest into an account's save. Ids are unique, so doing it twice adds no skin twice */
  function merge(data) {
    const o = { ...data }, set = (k, v) => { o[k] = JSON.stringify(v); }, of = (d, k) => obj(parse(d[k])) || {}, my = snap();
    const A = of(o, 'ccInv'), B = of(my, 'ccInv'), had = new Set([...(A.l || []), ...(A.h || []).flatMap(h => h.out || [])].map(i => i.id)), l = [...(A.l || []), ...(B.l || []).filter(i => i && !had.has(i.id))]; if (l.length > CAP) return null;
    set('ccInv', { ...A, l, d: [...(A.d || []), ...(B.d || [])].slice(-200), x: [...(A.x || []), ...(B.x || [])].slice(-100) });
    /* coins without the 400 everyone starts with. Counters add up, but not towards today's challenges, and what was collected stays collected */
    const S = of(o, 'ccShop'), T = of(my, 'ccShop'), n = { ...S.n }, base = { ...S.base }; for (const k in T.n || {}) { const v = Math.floor(+T.n[k]) || 0; n[k] = (+n[k] || 0) + v; base[k] = (+base[k] || 0) + v; }
    /* an easter egg found in both places pays once */ const twice = (T.got || []).reduce((t, id) => t + (window.Eggs && (S.got || []).includes(id) ? Eggs.coins(id) : 0), 0);
    set('ccShop', { ...S, coins: (Math.floor(+S.coins) || 0) + Math.max(0, guest().coins - twice), n, base, got: [...new Set([...(S.got || []), ...(T.got || []).filter(v => v[0] === 'o' || T.day === S.day)])], seen: [...(S.seen || []), ...(T.seen || [])].slice(-40) });
    const D = of(o, 'ccDaily'), E = of(my, 'ccDaily'); if (Array.isArray(E.left) && (!(D.day >= E.day) || D.day === E.day && E.left.length < (D.left || []).length)) set('ccDaily', E);
    const F = of(o, 'ccFriends'), H = of(my, 'ccFriends'); if (F.s && Array.isArray(H.l)) { const ids = new Set((F.l || []).map(f => f.id)); set('ccFriends', { ...F, l: [...(F.l || []), ...H.l.filter(f => f && !ids.has(f.id) && f.id !== F.code).map(f => ({ ...f, ok: false }))].slice(0, 100) }); }
    return o;
  }

  async function signup(n, p) {
    if (acc()) return { why: 'error' }; const data = snap(), h = hash(data), r = await post('signup', { n, p, data }); if (r.why || r.off) return r; if (acc()) return { why: 'error' };
    if (!adopt({ n: r.n, lease: r.lease, seq: 0, h })) return { why: 'room' }; turn('on'); listen(); return r;
  }
  /* resolves to { choose: { skins, coins, open }, go(add) } when this browser has skins of its own to decide about */
  async function login(n, p) {
    const a = acc(), r = await post('login', { n, p, lease: a ? a.lease : '' }); if (r.why || r.off) return r;
    if (r.same) { turn('on'); listen(); push(); return r; }
    if (a) return move({ data: r.data, acc: account(r) });
    if (r.data.ccSwapKey && r.data.ccSwapKey === get('ccSwapKey')) { if (!adopt(account(r))) return { why: 'room' }; turn('on'); listen(); push(); return r; } /* signed up from here, but the answer never arrived: what is here is the same save, only newer */
    const g = guest(), go = add => { let data = r.data; if (add) { data = merge(data); if (!data) return { why: 'full' }; return move({ data, acc: account(r) }); } try { if (g.any) put('ccGuest', JSON.stringify(snap())); } catch { return { why: 'room' }; } return move({ data, acc: account(r) }); };
    return g.any ? { choose: g, go } : go(false);
  }
  /* carry on here after another device took over */
  async function claim(force) { const r = await post('claim', { force: force ? 1 : 0 }); if (r.why === 'out') turn('out'); if (r.why || r.busy) return r; return move({ data: r.data, acc: account(r) }); }
  const forget = () => move({ data: look('ccGuest') || {}, acc: null, drop: 1 });
  async function logout() { if (phase === 'on' && !await sure(8000) && phase === 'on') return { why: 'unsaved' }; await post('logout'); return forget(); }
  async function remove(p) { const r = await post('remove', { p }); return r.why ? r : forget(); }

  /* ---------- the first question to the server, asked again until it answers ---------- */
  async function check(n = 0) {
    const a = acc(), r = await post('me', { lease: a ? a.lease : '' }), again = () => { if (a) { trouble = 'late'; asked = true; tell(); } setTimeout(check, Math.min(30000, 1500 * 2 ** Math.min(n, 5)), n + 1); };
    if (moving) return; if (r.off) { asked = true; return turn('off'); } if (r.why) return again(); if (whose() !== mine || !!a !== !!acc()) return; asked = true; trouble = '';
    if (!a) { if (r.n) post('logout'); return tell(); } if (r.out || r.n !== a.n) return turn('out'); if (r.same) { turn('on'); listen(); if (dirty()) push(); return; }
    const c = await claim(false); if (c.why && phase !== 'out') again(); else if (c.busy) gone();
  }
  if (site) check();
  /* another tab logged in or out, or took a new lease */
  addEventListener('storage', e => { if ((e.key === 'ccAccount' || e.key === null) && !moving && whose() !== mine) { moving = true; location.reload(); } });

  return {
    KEYS, on: f => { fns.add(f); return () => fns.delete(f); }, sure, signup, login, claim, logout, remove, forget,
    reset: (n, code, q) => post('reset', { n, code, q }), password: (p, q) => post('password', { p, q }),
    get phase() { return phase; }, get name() { return (acc() || {}).n || ''; }, get able() { return site && phase !== 'off' && asked; }, get trouble() { return trouble; }, get moving() { return moving; }, get saved() { return !dirty(); },
    get ready() { return !moving && ['guest', 'on', 'off'].includes(phase); },
    get place() { return phase === 'off' || !acc() ? 'Saved in this browser on this device.' : phase === 'on' && !trouble ? `Saved to your account, ${acc().n}.` : `Not saved to your account yet.`; }
  };
})();
