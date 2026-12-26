/* Crate Clash casino, the shared tables: in every hub, everyone at crash, roulette, the wheel or a blackjack table plays the same
   round. server.js passes on every connection to /casino. The odds are in public/casino-odds.js, the page's end is
   public/casino-live.js.

   A table goes open -> play -> over -> open. Blackjack also has `deal` before `over`, while the dealer's cards are turned over.
   The first bet starts the clock, and the clock is cut short when everybody at the table has bet. A result is only drawn after the bets
   have closed, and what may not be known yet (where a crash ends, the dealer's hidden card) is never sent to anybody.

   Each browser takes its own stake before it bets, keeps it under an id that it made up, and settles it when this file says how that
   bet ended: a number to multiply it by, or 'back'. A bet that is not known here goes back, so a restart costs nobody anything. */
'use strict';
const crypto = require('crypto'), { WebSocketServer } = require('ws'), O = require('./public/casino-odds.js'), swap = require('./swap.js'), cleanName = require('./names.js');
const SCALE = +process.env.CASINO_SCALE || 1, S = 1000 * SCALE; /* tests run the clock faster. The climb of a crash always keeps its speed */
const TABLES = { crash: 1, roulette: 1, wheel: 1, blackjack: 3 }, SEATS = { crash: 40, roulette: 40, wheel: 40, blackjack: 6 };
const BETS = 15 * S, SOON = 2.5 * S, SPIN = 5.4 * S, REST = 4 * S, THINK = 25 * S, MOVE = 12 * S, CARD = .65 * S, LAG = .6, KEEP = 3 * 86400e3, QUIET = 25000, MAX_PEOPLE = 3000, MAX_RESULTS = 50000;

const people = new Map(), rooms = new Map(), bets = new Map(), results = new Map(); /* swap id -> connection; hub code -> { code, l }; bet -> { T, b } while it is played; bet -> { t, r, d } afterwards */
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 }), now = () => Date.now(), str = (v, n) => String(v == null ? '' : v).slice(0, n), rnd = () => crypto.randomInt(2 ** 47) / 2 ** 47;
const send = (c, o) => { if (c && c.ws.readyState === 1) c.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };

const newTable = (room, g, i) => ({ room, g, i, ph: 'open', rid: 0, until: 0, t0: 0, bets: [], past: [], timer: null, said: null });
function roomOf(code) { let r = rooms.get(code); if (!r) { r = { code, l: [] }; for (const g in TABLES) for (let i = 0; i < TABLES[g]; i++) r.l.push(newTable(r, g, i)); rooms.set(code, r); } return r; }
const tableOf = c => { const r = rooms.get(c.room); return r ? r.l.find(T => T.g === c.g && T.i === c.i) : null; };
const at = T => [...people.values()].filter(c => c.room === T.room.code && c.g === T.g && c.i === T.i);

/* ---------- what the people at a table see. All get the same, so nothing in here may be a secret ---------- */
function view(T) {
  const o = { t: 'table', g: T.g, i: T.i, ph: T.ph, rid: T.rid, left: T.until ? Math.max(0, T.until - now()) : 0, past: T.past, here: at(T).length, bets: T.bets.map(b => ({ id: b.id, n: b.n, v: b.v, s: b.s, p: b.p, m: b.m, P: b.P, end: b.done, dbl: b.dbl })) };
  if (T.g === 'blackjack') { o.ct = T.room.l.filter(q => q.g === T.g).map(q => new Set([...at(q).map(c => c.id), ...q.bets.map(b => b.id)]).size); if (T.D) o.D = T.D.slice(0, T.seen); }
  else if (T.ph !== 'open') { o.at = now() - T.t0; if (T.g !== 'crash') o.k = T.k; else if (T.ph === 'over') o.crash = T.end; }
  return o;
}
function show(T) { clearTimeout(T.said); T.said = null; const s = JSON.stringify(view(T)); for (const c of at(T)) send(c, s); }
/* many bets and cash outs can come at once, and they are told together */
const soon = T => { if (!T.said) T.said = setTimeout(show, 120 * SCALE, T); };
/* people came or went. The other blackjack tables show how many sit at each */
const moved = T => { for (const q of T.room.l) if (q.g === T.g) soon(q); hurry(T); };

/* ---------- how a bet ended ---------- */
const key = (id, bet) => id + ':' + bet;
const answer = (id, bet) => { const k = key(id, bet), r = results.get(k); return { t: 'res', id: bet, r: r ? r.r : bets.has(k) ? 'live' : 'back', d: r ? r.d : false }; };
function settle(T, b, m) {
  if (b.m !== null) return; b.m = m; const k = key(b.id, b.bet); bets.delete(k); if (results.size >= MAX_RESULTS) results.delete(results.keys().next().value); results.set(k, { t: now(), r: m, d: !!b.dbl }); send(people.get(b.id), answer(b.id, b.bet));
}

/* ---------- a round ---------- */
const later = (T, ms, f) => { clearTimeout(T.timer); T.timer = setTimeout(() => { T.timer = null; f(T); }, Math.max(0, ms)); }, wait = (T, ms, f) => { T.until = now() + ms; later(T, ms, f); };
/* nobody has to wait for the clock once everyone at the table has bet */
function hurry(T) { if (T.ph !== 'open' || !T.bets.length || T.until - now() <= SOON) return; if (at(T).every(c => T.bets.some(b => b.id === c.id))) { wait(T, SOON, close); soon(T); } }
function close(T) {
  T.ph = 'play'; T.t0 = now(); T.until = 0; T.rid++;
  if (T.g === 'crash') { T.end = O.crashPoint(1 - rnd()); show(T); return crash(T); }
  if (T.g === 'blackjack') {
    T.deck = O.deal(rnd, 312); T.D = []; T.seen = 1; for (const b of T.bets) b.P = []; for (let k = 0; k < 2; k++) { for (const b of T.bets) b.P.push(T.deck.shift()); T.D.push(T.deck.shift()); }
    const over = O.hand(T.D).bj; for (const b of T.bets) b.done = over || O.hand(b.P).bj; T.until = now() + THINK; return turn(T);
  }
  T.k = crypto.randomInt(T.g === 'wheel' ? O.WHEEL.length : 15); show(T); later(T, SPIN, land);
}
function over(T, result) { T.ph = 'over'; if (result !== undefined) T.past = [result, ...T.past].slice(0, 12); wait(T, REST, clear); show(T); }
function clear(T) { Object.assign(T, { ph: 'open', until: 0, bets: [], D: null, deck: null }); show(T); }
function land(T) { const v = T.g === 'wheel' ? O.WHEEL[T.k] : O.POCKETS[T.k]; for (const b of T.bets) settle(T, b, T.g === 'wheel' ? v : O.hue(v) === b.p ? O.PAYS[b.p] : 0); over(T, v); }

/* crash: pays everyone whose own cash out has been reached, then ends the round if it is time, or waits for whichever comes next */
function crash(T) {
  const t = (now() - T.t0) / 1000, left = () => T.bets.filter(b => b.m === null); for (const b of left()) { const stop = b.auto && b.auto <= T.end ? b.auto : T.end >= O.TOP ? O.TOP : 0; if (stop && t >= O.reach(stop)) { settle(T, b, stop); soon(T); } }
  if (t >= O.reach(T.end) || !left().length) { for (const b of left()) settle(T, b, 0); return over(T, T.end); }
  const next = Math.min(T.end, ...left().map(b => b.auto || T.end)); later(T, O.reach(next) * 1000 - (now() - T.t0) + 1, crash);
}

/* blackjack: everybody plays their own hand at the same time, then the dealer draws once for all of them */
function turn(T) { if (T.bets.every(b => b.done)) return dealer(T); show(T); later(T, T.until - now(), () => { for (const b of T.bets) b.done = true; dealer(T); }); }
function dealer(T) { T.ph = 'deal'; T.until = 0; if (T.bets.some(b => O.contests(b.P, T.D))) O.dealer(T.D, T.deck); show(T); later(T, CARD, reveal); }
function reveal(T) { if (T.seen < T.D.length) { T.seen++; show(T); return later(T, CARD, reveal); } for (const b of T.bets) settle(T, b, O.worth(b.P, T.D)); over(T); }

/* ---------- what a page may ask ---------- */
const CODE = /^[A-Z]{4}$/, BET = /^[a-z0-9]{6,24}$/;
const ops = {
  /* where someone is: which hub, and which table they look at. Neither ends a bet that is being played */
  at(c, m) {
    const old = tableOf(c); c.room = CODE.test(m.room) ? m.room : ''; c.g = c.room && Object.hasOwn(TABLES, m.g) ? m.g : ''; c.i = c.g && Number.isInteger(m.i) && m.i >= 0 && m.i < TABLES[c.g] ? m.i : 0; if (c.room) roomOf(c.room); const T = tableOf(c);
    if (old && old !== T) moved(old); if (T) { send(c, view(T)); if (old !== T) moved(T); }
  },
  bet(c, m) {
    const id = str(m.id, 24), T = tableOf(c), k = key(c.id, id), no = why => send(c, { t: 'res', id, r: 'back', why }); if (!BET.test(id) || results.has(k) || bets.has(k)) return send(c, answer(c.id, id));
    if (!T || T.g !== m.g || T.i !== m.i) return no('gone'); if (T.ph !== 'open') return no('closed'); if (T.bets.some(b => b.id === c.id)) return no('twice'); if (T.bets.length >= SEATS[T.g]) return no('full');
    const auto = T.g === 'crash' && m.auto ? Math.floor(m.auto * 100 + 1e-6) / 100 : 0; if (!Number.isInteger(m.v) || m.v < 1 || m.v > 1e9 || T.g === 'roulette' && !Object.hasOwn(O.PAYS, m.p) || T.g === 'crash' && m.auto && !(auto >= O.least(m.v) && auto <= O.TOP)) return no('bad');
    const b = { bet: id, id: c.id, n: c.n, v: m.v, s: !!m.s, p: T.g === 'roulette' ? m.p : undefined, auto, m: null, P: undefined, done: false, dbl: false }; T.bets.push(b); bets.set(k, { T, b }); send(c, answer(c.id, id)); if (T.bets.length === 1) wait(T, BETS, close); hurry(T); soon(T);
  },
  /* cash out at m, the number on that player's screen. It may be a little behind, but never ahead */
  out(c, m) {
    const q = bets.get(key(c.id, str(m.id, 24))); if (!q || q.T.g !== 'crash' || q.T.ph !== 'play') return; const { T, b } = q; crash(T); if (T.ph !== 'play' || b.m !== null) return;
    const t = (now() - T.t0) / 1000, most = Math.min(O.TOP, O.climb(t)), x = Number.isFinite(m.m) ? Math.floor(m.m * 100 + 1e-6) / 100 : most, got = Math.min(most, Math.max(x, O.climb(t - LAG))); if (got < O.least(b.v)) return send(c, view(T)); settle(T, b, got); soon(T); crash(T);
  },
  /* n is how many cards the player saw in their hand, so a click that comes twice counts once */
  act(c, m) {
    const q = bets.get(key(c.id, str(m.id, 24))); if (!q || q.T.g !== 'blackjack' || q.T.ph !== 'play') return; const { T, b } = q; if (b.done || m.n !== b.P.length) return send(c, view(T));
    if (m.a === 'stand') b.done = true; else if (m.a === 'hit' || m.a === 'double' && b.P.length === 2) { b.P.push(T.deck.shift()); if (m.a === 'double') b.dbl = true; if (b.dbl || O.hand(b.P).t >= 21) b.done = true; } else return;
    T.until = Math.max(T.until, now() + MOVE); turn(T);
  },
  ask(c, m) { for (const id of Array.isArray(m.l) ? m.l.slice(0, 40) : []) send(c, answer(c.id, str(id, 24))); }
};

wss.on('connection', ws => {
  let c = null, n = 0; ws.heard = now(); ws.on('error', () => { }); setTimeout(() => { if (!c) ws.close(4000); }, 8000).unref(); const slow = setInterval(() => { n = 0; if (now() - ws.heard > QUIET) ws.terminate(); }, 5000);
  ws.on('message', (raw, bin) => {
    if (bin) return; ws.heard = now(); const s = raw.toString(); if (s === 'ping') return ws.send('pong'); if (++n > 200) return ws.close(4004, 'too fast'); let m; try { m = JSON.parse(s); } catch { return; } if (!m || typeof m !== 'object') return;
    if (!c) { const id = m.t === 'hi' && swap.idOf(m.key); if (!id || people.size >= MAX_PEOPLE && !people.has(id)) return ws.close(4000, 'bad'); const old = people.get(id); c = { ws, id, n: cleanName(m.n), room: '', g: '', i: 0 }; people.set(id, c); if (old) old.ws.close(4005, 'another tab'); send(c, { t: 'hi', id }); ops.ask(c, m); return ops.at(c, m); }
    if (people.get(c.id) === c && Object.hasOwn(ops, m.t)) try { ops[m.t](c, m); } catch (e) { console.error(e); } /* one bad message must not stop the site */
  });
  ws.on('close', () => { clearInterval(slow); if (!c || people.get(c.id) !== c) return; const T = tableOf(c); people.delete(c.id); if (T) moved(T); });
});

setInterval(() => {
  const t = now(); for (const [k, r] of results) { if (t - r.t < KEEP) break; results.delete(k); }
  for (const r of [...rooms.values()]) if (r.l.every(T => T.ph === 'open' && !T.bets.length && !T.said) && ![...people.values()].some(c => c.room === r.code)) rooms.delete(r.code);
}, 5000).unref();
exports.upgrade = (q, sock, head) => wss.handleUpgrade(q, sock, head, ws => wss.emit('connection', ws));
exports.close = () => { for (const c of people.values()) c.ws.close(1012, 'restarting'); };
