/* Crate Clash poker tables: three in every hub, run here so that nobody's page ever holds a card it may not show. server.js passes
   on every connection to /poker. The rules are in poker-rules.js and the screen in public/poker.js.

   A table goes open -> stake -> play -> over -> open. Everyone starts with chips for what they staked and the last one left wins:
     free    1000 chips each, nothing at stake
     coins   everyone pays the same, and each browser takes its own coins (Stakes.take). Bots may fill seats
     skins   alone against bots: the browser takes the skins. With friends: swap.js holds them, and this file names the winner
   A game has an id (gid). A browser that staked coins or skins on its own remembers that id and asks here how the game ended, so a
   reload loses nothing. After a restart no game is known any more, and an unknown game means that the stake goes back. */
'use strict';
const crypto = require('crypto'), { WebSocketServer } = require('ws'), R = require('./poker-rules.js'), swap = require('./swap.js');
const SCALE = +process.env.POKER_SCALE || 1, S = 1000 * SCALE; /* tests run the clock faster */
const TABLES = 3, SEATS = 6, TURN = 25 * S, TURN_SOLO = 180 * S, AWAY = 60 * S, AWAY_SOLO = 600 * S, STAKE = 20 * S, STAKE_SWAP = 660 * S, KEEP = 3 * 86400e3, QUIET = 25000, MAX_PEOPLE = 3000, MAX_RESULTS = 20000;
const BUYS = [50, 100, 250, 500, 1000, 2500, 5000], FREE = 1000, HOUSE = .9, BOTS = ['Biscuit', 'Wobble', 'Pogo', 'Turnip', 'Zippy', 'Mango', 'Pickle', 'Noodle', 'Bandit', 'Clover']; /* HOUSE: what a bot's stake adds to the prize */

const people = new Map(), rooms = new Map(), results = new Map(); /* swap id -> connection; hub code -> { code, tables }; gid -> { t, back } or { t, id, mult } */
const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 }), now = () => Date.now(), str = (v, n) => String(v == null ? '' : v).slice(0, n);
const send = (c, o) => { if (c && c.ws.readyState === 1) c.ws.send(JSON.stringify(o)); };
const here = (T, id) => { const c = people.get(id); return c && c.room === T.room.code ? c : null; };

const newTable = (room, i) => ({ room, i, ph: 'open', gid: '', mode: 'coins', buy: 100, bots: 3, host: '', seats: Array(SEATS).fill(null), g: null, timer: null, until: 0, open: false, note: '', prize: 0, deal: '', t: now() });
function roomOf(code) { let r = rooms.get(code); if (!r) { r = { code, tables: [] }; for (let i = 0; i < TABLES; i++) r.tables.push(newTable(r, i)); rooms.set(code, r); } return r; }
const humans = T => T.seats.filter(s => s && !s.bot && !s.gone), alive = T => T.g ? T.g.p.filter(p => !p.out) : [], livePeople = T => alive(T).filter(p => !p.s.bot), solo = T => livePeople(T).length < 2;
const seatOf = id => { const c = people.get(id), r = c && rooms.get(c.room); for (const T of r ? r.tables : []) { const s = T.seats.find(q => q && q.id === id && !q.gone); if (s) return { T, s }; } return null; };

/* ---------- what one person may see. Nobody else's cards are in here before they are turned over ---------- */
function view(T, id) {
  const g = T.g, seats = T.seats.map(s => {
    if (!s) return null; const o = { n: s.n, bot: s.bot, id: s.bot ? '' : s.id, away: !s.bot && !here(T, s.id), ready: !!s.ready }; const i = g ? g.p.findIndex(p => p.s === s) : -1; if (i < 0) return o; const p = g.p[i], up = R.inHand(p) && (T.open || g.show && g.show.includes(i)), won = g.win && g.win.find(w => w.i === i);
    return Object.assign(o, { chips: p.chips, bet: p.bet || 0, last: p.last || '', fold: !!p.fold, out: !!p.out && !p.live || !!s.gone, live: !!p.live, cards: !p.live ? null : s.id === id && !s.bot || up ? p.cards : p.fold ? null : 2, won: won ? won.n : 0, btn: g.btn === i });
  });
  const o = { t: 'table', i: T.i, ph: T.ph, gid: T.gid, mode: T.mode, buy: T.buy, bots: T.bots, host: T.host, note: T.note, prize: T.prize, seats, me: T.seats.findIndex(s => s && s.id === id && !s.bot && !s.gone) }; if (!g) return o;
  Object.assign(o, { board: g.board, pot: R.pot(g), bb: g.bb, sb: g.sb, up: g.left, hands: g.hands, turn: g.turn >= 0 ? T.seats.indexOf(g.p[g.turn].s) : -1, left: T.until ? Math.max(0, T.until - now()) : 0, limit: T.limit || 0, champ: T.champ || '' });
  const p = g.p.find(q => q.s.id === id && !q.s.bot); if (p && p.live && !p.fold && g.board.length > 2) o.hand = R.nameOf(R.score([...p.cards, ...g.board])); if (p && g.p[g.turn] === p) o.can = R.options(g); return o;
}
const show = T => { for (const c of people.values()) if (c.room === T.room.code) send(c, view(T, c.id)); };

/* ---------- a game ---------- */
const later = (T, ms, f) => { clearTimeout(T.timer); T.timer = setTimeout(() => { T.timer = null; f(T); }, ms); }, rest = T => { clearTimeout(T.timer); T.timer = null; T.until = 0; };
function result(gid, r) { if (results.size >= MAX_RESULTS) results.delete(results.keys().next().value); results.set(gid, { t: now(), ...r }); }
const answer = (id, gid) => { const r = results.get(gid), live = !r && [...rooms.values()].some(q => q.tables.some(T => T.gid === gid)); return { t: 'res', gid, r: live ? 'live' : !r || r.back ? 'back' : r.id === id ? r.mult : 0 }; };
const tellAll = (T, gid) => { for (const s of T.seats) if (s && !s.bot) send(people.get(s.id), answer(s.id, gid)); };

function start(T) {
  const l = humans(T), free = T.seats.map((s, i) => s ? -1 : i).filter(i => i >= 0), friends = T.mode === 'skins' && l.length > 1, n = friends ? 0 : Math.min(T.bots, free.length); if (l.length + n < 2) return note(T, 'You need at least one more player or a bot'); if (l.some(s => !here(T, s.id))) return note(T, 'Someone is not connected right now');
  const names = BOTS.filter(b => !l.some(s => s.n === b)); T.note = ''; T.champ = ''; T.gid = crypto.randomBytes(8).toString('hex'); T.deal = ''; T.friends = friends; T.t = now();
  for (let k = 0; k < n; k++) { const i = free.splice(crypto.randomInt(free.length), 1)[0], b = names.splice(crypto.randomInt(names.length), 1)[0]; T.seats[i] = { id: 'bot', n: b, bot: true, style: { loose: Math.random(), bold: Math.random() } }; }
  T.prize = T.mode === 'free' || friends ? 0 : l.length + n * HOUSE; for (const s of l) { s.ready = false; s.v = 0; } if (T.mode === 'free') return begin(T); T.ph = 'stake'; show(T);
}
function note(T, m) { T.note = m; show(T); }
function clear(T) { rest(T); Object.assign(T, { ph: 'open', gid: '', g: null, open: false, deal: '', prize: 0, champ: '', t: now() }); T.seats = T.seats.map(s => s && !s.bot && !s.gone && here(T, s.id) ? { id: s.id, n: s.n, bot: false } : null); pickHost(T); show(T); }
function pickHost(T) { const l = humans(T); if (!l.some(s => s.id === T.host)) T.host = l.length ? l[0].id : ''; }
/* before the first card: everyone keeps what they had */
function callOff(T, why) { const gid = T.gid; result(gid, { back: true }); if (T.deal) swap.settle(T.deal, null); T.note = why; tellAll(T, gid); clear(T); }
function begin(T) {
  const l = T.seats.filter(Boolean), one = l.find(s => !s.bot), stack = s => T.mode === 'free' ? FREE : T.mode === 'coins' ? T.buy : s.bot ? one.v : s.v; T.ph = 'play'; T.t = now(); T.g = { p: l.map(s => ({ s, chips: stack(s) })), btn: crypto.randomInt(l.length), hands: 0 }; T.all = T.g.p.reduce((n, p) => n + p.chips, 0); hand(T);
}
function hand(T) { const g = T.g, b = R.blinds(T.all / g.p.length, g.hands); T.open = false; g.sb = b.sb; g.bb = b.bb; g.left = b.left; R.start(g); go(T); }
/* moves the hand along: waits for the next player, deals, or closes it */
function go(T) {
  const g = T.g; rest(T); if (over(T)) return;
  if (g.turn >= 0) {
    const p = g.p[g.turn], turn = g.turn, h = g.hands; if (p.s.bot) { show(T); return later(T, (700 + Math.random() * 1100) * SCALE, () => botMove(T)); }
    const gone = !here(T, p.s.id), one = solo(T); if (gone && one) return show(T); /* alone against bots: the game waits for them */
    T.limit = gone ? 3 * S : one ? TURN_SOLO : TURN; T.until = now() + T.limit; show(T); return later(T, T.limit + 300, () => { if (g.turn === turn && g.hands === h) { R.act(g, R.options(g).call ? 'fold' : 'call'); go(T); } });
  }
  if (R.alone(g)) { show(T); return later(T, 600 * SCALE, close); } if (R.runout(g)) T.open = true; show(T);
  if (g.board.length === 5) return later(T, (T.open ? 1500 : 700) * SCALE, close); later(T, (T.open ? 1700 : 800) * SCALE, () => { R.street(g); go(T); });
}
function botMove(T) {
  const g = T.g, p = g.p[g.turn]; if (!p || !p.s.bot) return go(T); const o = R.options(g), m = R.bot({ cards: p.cards, board: g.board, rivals: g.p.filter(q => q !== p && R.inHand(q)).length, ...o, cur: g.cur, bet: p.bet, chips: p.chips, pot: R.pot(g), bb: g.bb, style: p.s.style });
  if (!R.act(g, ...m)) R.act(g, 'call'); go(T);
}
function close(T) { const g = T.g; R.finish(g); T.open = false; show(T); later(T, (g.show ? 5500 : 2400) * SCALE, () => { if (!over(T)) hand(T); }); }
/* true when the game has a winner, or when only bots are left */
function over(T) { const l = alive(T); if (T.ph !== 'play') return true; if (l.length > 1 && livePeople(T).length) return false; end(T, l.length === 1 ? l[0].s : l.reduce((a, b) => b.chips > a.chips ? b : a, l[0]).s); return true; }
function end(T, s, settled) {
  rest(T); T.ph = 'over'; T.t = now(); T.champ = s ? s.n : ''; const gid = T.gid; if (T.g) T.g.turn = -1; if (T.mode !== 'free' && !T.friends) result(gid, s ? { id: s.bot ? '' : s.id, mult: T.prize } : { back: true }); if (T.friends && !settled) swap.settle(T.deal, s ? s.id : null);
  T.gid = ''; if (T.mode !== 'free' && !T.friends) tellAll(T, gid); show(T); later(T, 15 * S, clear);
}
/* gives up a seat. During a game that means losing the stake */
function leave(T, s) {
  if (T.ph === 'open') { T.seats[T.seats.indexOf(s)] = null; pickHost(T); return show(T); } if (T.ph === 'stake') { s.gone = true; return callOff(T, s.n + ' left, so the game was called off'); }
  s.gone = true; pickHost(T); if (T.ph !== 'play') return show(T); const g = T.g, i = g.p.findIndex(p => p.s === s), busy = !!T.timer; if (g.p[i].out) return show(T); const turn = g.turn; R.drop(g, i); if (over(T)) return; if (g.win || turn < 0 && busy || turn >= 0 && g.turn === turn) return show(T); go(T);
}

/* ---------- what a page may ask ---------- */
const ops = {
  room(c, m) { const old = seatOf(c.id); if (old && old.T.room.code !== m.room && old.T.ph === 'open') leave(old.T, old.s); c.room = /^[A-Z]{4}$/.test(m.room) ? m.room : ''; if (old && old.T.room.code !== c.room && old.T.ph === 'play' && old.T.g.turn >= 0 && old.T.g.p[old.T.g.turn].s === old.s) go(old.T); if (!c.room) return; for (const T of roomOf(c.room).tables) { const s = T.seats.find(q => q && q.id === c.id && !q.gone); if (s) { s.n = c.n; back(T, s); } else send(c, view(T, c.id)); } },
  sit(c, m) { const r = rooms.get(c.room), T = r && r.tables[m.i | 0], k = m.k | 0; if (!T || T.ph !== 'open' || k < 0 || k >= SEATS || T.seats[k]) return; const old = seatOf(c.id); if (old) { if (old.T.ph !== 'open') return; if (old.T !== T) leave(old.T, old.s); else T.seats[T.seats.indexOf(old.s)] = null; } T.seats[k] = { id: c.id, n: c.n, bot: false }; T.note = ''; pickHost(T); show(T); },
  up(c) { const q = seatOf(c.id); if (q) leave(q.T, q.s); },
  set(c, m) { const q = seatOf(c.id), T = q && q.T; if (!T || T.ph !== 'open' || T.host !== c.id) return; if (['free', 'coins', 'skins'].includes(m.mode)) T.mode = m.mode; if (BUYS.includes(m.buy)) T.buy = m.buy; if (Number.isInteger(m.bots) && m.bots >= 0 && m.bots < SEATS) T.bots = m.bots; T.note = ''; show(T); },
  start(c) { const q = seatOf(c.id); if (q && q.T.ph === 'open' && q.T.host === c.id) start(q.T); },
  again(c) { const q = seatOf(c.id); if (q && q.T.ph === 'over') clear(q.T); },
  /* my browser took my stake. v: what it is worth in chips, which only matters alone against bots */
  staked(c, m) { const q = seatOf(c.id), T = q && q.T; if (!T || T.ph !== 'stake' || T.gid !== m.gid || T.friends) return send(c, answer(c.id, str(m.gid, 16))); if (T.mode === 'skins' && !(Number.isInteger(m.v) && m.v >= 1 && m.v <= 1e7)) return callOff(T, 'That stake did not work'); q.s.ready = true; q.s.v = m.v; if (humans(T).every(s => s.ready)) begin(T); else show(T); },
  fail(c, m) { const q = seatOf(c.id); if (q && q.T.ph === 'stake' && q.T.gid === m.gid) callOff(q.T, `${q.s.n} ${m.why === 'coins' ? 'does not have enough coins' : 'did not put in a stake'}`); },
  /* everyone's skins are set aside in swap.js, so the cards can be dealt. A deal that fits no table goes straight back */
  deal(c, m) {
    const d = swap.wager(str(m.d, 16)); if (!d || d.game !== 'Poker' || d.ph !== 'play' || d.ref || !d.ps.some(p => p.id === c.id)) return; swap.claim(d.d); const q = seatOf(c.id), T = q && q.T, l = T ? humans(T) : [];
    if (!T || T.ph !== 'stake' || !T.friends || l.length !== d.ps.length || !l.every(s => d.ps.some(p => p.id === s.id))) return swap.settle(d.d, null); T.deal = d.d; for (const s of l) { s.v = Math.max(1, Math.round(d.ps.find(p => p.id === s.id).items.reduce((n, i) => n + i.v, 0) * 10)); s.ready = true; } begin(T);
  },
  act(c, m) { const q = seatOf(c.id), T = q && q.T, g = T && T.g; if (!g || T.ph !== 'play' || g.turn < 0 || g.p[g.turn].s !== q.s || m.h !== g.hands || m.b !== g.board.length) return; if (!R.act(g, str(m.a, 8), m.to)) return send(c, view(T, c.id)); go(T); },
  ask(c, m) { for (const gid of Array.isArray(m.l) ? m.l.slice(0, 20) : []) send(c, answer(c.id, str(gid, 16))); }
};
/* someone's connection is back, or gone: whoever's turn it is may get a different clock */
function back(T, s) { s.lost = 0; if (T.ph === 'play' && T.g.turn >= 0 && T.g.p[T.g.turn].s === s) go(T); else show(T); }

wss.on('connection', ws => {
  let c = null, n = 0; ws.heard = now(); ws.on('error', () => { }); setTimeout(() => { if (!c) ws.close(4000); }, 8000).unref(); const slow = setInterval(() => { n = 0; if (now() - ws.heard > QUIET) ws.terminate(); }, 5000);
  ws.on('message', (raw, bin) => {
    if (bin) return; ws.heard = now(); const s = raw.toString(); if (s === 'ping') return ws.send('pong'); if (++n > 200) return ws.close(4004, 'too fast'); let m; try { m = JSON.parse(s); } catch { return; } if (!m || typeof m !== 'object') return;
    if (!c) { const id = m.t === 'hi' && swap.idOf(m.key); if (!id || people.size >= MAX_PEOPLE && !people.has(id)) return ws.close(4000, 'bad'); const old = people.get(id); c = { ws, id, n: str(m.n, 14).trim() || 'Player', room: '' }; people.set(id, c); if (old) old.ws.close(4005, 'another tab'); send(c, { t: 'hi', id }); ops.ask(c, m); return ops.room(c, m); }
    if (people.get(c.id) === c && Object.hasOwn(ops, m.t)) ops[m.t](c, m);
  });
  ws.on('close', () => { clearInterval(slow); if (!c || people.get(c.id) !== c) return; const q = seatOf(c.id); people.delete(c.id); if (q) { q.s.lost = now(); if (q.T.ph === 'play' && q.T.g.turn >= 0 && q.T.g.p[q.T.g.turn].s === q.s) go(q.T); else show(q.T); } });
});

function check() {
  const t = now(); for (const [k, r] of results) { if (t - r.t < KEEP) break; results.delete(k); }
  for (const r of [...rooms.values()]) {
    let busy = false; for (const T of r.tables) {
      for (const s of humans(T)) { if (here(T, s.id)) { s.lost = 0; continue; } s.lost = s.lost || t; if (t - s.lost > (T.ph === 'play' ? solo(T) ? AWAY_SOLO : AWAY : 12 * S)) leave(T, s); if (T.ph === 'open' && T.seats.includes(s)) busy = true; }
      if (T.ph === 'stake' && t - T.t > (T.friends ? STAKE_SWAP : STAKE)) callOff(T, 'It took too long, so the game was called off');
      /* swap.js ended the wager by itself, because only one player is still connected or nobody is */
      if (T.ph === 'play' && T.friends) { const d = swap.wager(T.deal); if (!d || d.ph === 'done') { const p = d && T.g.p.find(q => 'to:' + q.s.id === d.res); end(T, p ? p.s : null, true); } } if (T.ph !== 'open') busy = true;
    }
    if (!busy && ![...people.values()].some(c => c.room === r.code)) rooms.delete(r.code);
  }
}
setInterval(check, Math.min(1000, 1000 * SCALE)).unref();
exports.upgrade = (q, sock, head) => wss.handleUpgrade(q, sock, head, ws => wss.emit('connection', ws));
exports.close = () => { for (const c of people.values()) c.ws.close(1012, 'restarting'); };
