/* Crate Clash swaps: moves skins between players' browsers, for trades and for wagers. server.js passes it every connection to /swap.

   Skins live only in browsers, so nothing here owns one. This is the referee that both sides ask what was agreed:
     ask    someone invited the others          offer  everyone picks skins, then says ok to exactly what is on the table
     hold   each browser puts its own skins aside, in one write, and says so
     play   (wagers) the game is on             done   the result stands: 'swap', 'back', or 'to:<id>' when one player takes everything
   A browser only lets go of held skins when it hears a result, and closing twice does nothing. If this server restarts it has
   forgotten everything, so the browsers tell it what they hold and which results they already carried out (see `mine`). */
'use strict';
const crypto = require('crypto'), { WebSocketServer } = require('ws'), cleanName = require('./names.js');
const SCALE = +process.env.SWAP_SCALE || 1, S = 1000 * SCALE; /* tests run the clock faster */
const ASK = 30 * S, OFFER = 600 * S, HOLD = 25 * S, AWAY = 15 * S, QUIT = 60 * S, CLAIM = 60 * S, PLAY = 4 * 3600 * S, KEEP = 3 * 86400e3, QUIET = 25000, CALM = +process.env.SWAP_CALM || 45 * S, MAX_ITEMS = 20, MAX_PS = 10, MAX_DEALS = 5000, MAX_PEOPLE = 3000;

const people = new Map(), refused = new Map(), asked = new Map(), deals = new Map(); /* id -> its open pages, newest last; deal id -> deal */
const wss = new WebSocketServer({ noServer: true, maxPayload: 65536 }), now = () => Date.now(), isId = v => typeof v === 'string' && /^[0-9a-f]{16}$/.test(v), str = (v, n) => String(v == null ? '' : v).slice(0, n);
const send = (ws, o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
const online = id => people.has(id), tell = (id, o) => { const l = people.get(id); if (l) send(l[l.length - 1], o); };
/* a skin as it travels: what the inventory needs, plus up to eight short extra fields for things that are not guns */
function item(q) {
  if (!q || typeof q !== 'object' || typeof q.key !== 'string' || !q.key || q.key.length > 64 || typeof q.id !== 'string' || q.id.length > 64 || !Number.isFinite(q.v) || q.v < 0 || q.v > 1e6) return null;
  const o = { id: q.id, key: q.key, k: q.k | 0, w: q.w | 0, v: Math.round(q.v * 100) / 100 }; let n = 0;
  for (const f in q) if (!(f in o) && /^[a-z]\w{0,11}$/i.test(f) && !/^(t|src|m)$/.test(f) && n < 8 && (Number.isFinite(q[f]) || typeof q[f] === 'boolean' || typeof q[f] === 'string' && q[f].length <= 40)) { o[f] = q[f]; n++; }
  return o;
}

const idOf = key => typeof key === 'string' && /^[0-9a-f]{32}$/.test(key) ? crypto.createHash('sha256').update('crate-clash:' + key).digest('hex').slice(0, 16) : '';
const view = d => ({ t: 'deal', d: d.d, kind: d.kind, game: d.game, ph: d.ph, rev: d.rev, res: d.res, why: d.why, ps: d.ps.map(p => ({ id: p.id, n: p.n, in: p.in, items: p.items, ok: p.ok, held: p.held, quit: p.quit, away: !!p.away })) });
const show = d => { const v = view(d); for (const p of d.ps) tell(p.id, v); };
const to = (d, ph) => { d.ph = ph; d.t = now(); };
function done(d, res, why = '') { if (d.ph === 'done') return; d.light = /ask|offer/.test(d.ph); /* nobody had put anything aside yet */ d.res = res; d.why = why; to(d, 'done'); show(d); }
const open = id => [...deals.values()].filter(d => /ask|offer|hold/.test(d.ph) && d.ps.some(p => p.id === id));

function held(d, p) {
  p.held = true; if (d.ph === 'lost') return lost(d); if (d.ph !== 'hold') return;
  if (!d.ps.every(q => q.held)) return show(d); if (d.kind === 'trade') return done(d, 'swap'); to(d, 'play'); show(d);
}
/* a wager ends when more than half of those still taking part name the same winner ('' is a draw). Someone who quit or stayed away does not count */
function judge(d) {
  if (d.ph !== 'play') return; const t = now(), l = d.ps.filter(p => !p.quit && !(p.away && t - p.away > QUIT)), votes = l.filter(p => p.vote !== null);
  if (!l.length) return; if (l.length === 1 && d.ps.length > 1) return done(d, 'to:' + l[0].id, 'left');
  if (!votes.length) return; const n = {}; for (const p of votes) n[p.vote] = (n[p.vote] || 0) + 1; const top = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
  if (n[top] > l.length / 2) return done(d, top ? 'to:' + top : 'back', top ? '' : 'draw'); if (votes.length === l.length || t - d.voted > CLAIM) done(d, 'back', 'disagree');
}
/* after a restart: once everyone has said what they know, a result that was already carried out stands, and otherwise everyone gets their own back */
function lost(d) { if (d.ph === 'lost' && d.ps.every(p => p.held || p.none)) done(d, 'back', 'restart'); }

const ops = {
  /* what this browser holds and which results it has already carried out */
  mine(id, m, ws) {
    const mineHeld = Array.isArray(m.holds) ? m.holds.slice(0, 60) : [], did = new Map((Array.isArray(m.done) ? m.done : []).slice(-120).filter(q => q && isId(q.d) && (q.r === 'swap' || q.r === 'back' || isId(str(q.r, 20).slice(3)))).map(q => [q.d, q.r]));
    for (const h of mineHeld) {
      if (!h || !isId(h.d)) continue; let d = deals.get(h.d);
      if (!d) {
        const ps = Array.isArray(h.ps) ? [...new Set(h.ps.filter(isId))].slice(0, MAX_PS) : []; if (!ps.includes(id) || ps.length < 2 || deals.size >= MAX_DEALS) continue;
        deals.set(h.d, d = { d: h.d, kind: h.kind === 'wager' ? 'wager' : 'trade', game: str(h.game, 30), ph: 'lost', rev: 0, res: '', why: '', t: now(), since: +h.t || now(), ps: ps.map(q => ({ id: q, n: '', in: true, items: [], ok: true, held: false, quit: false, away: online(q) ? 0 : now(), vote: null })) });
        for (const q of ps) if (q !== id) tell(q, { t: 'mine' });
      }
      const p = d.ps.find(q => q.id === id); if (p) held(d, p);
    }
    for (const d of deals.values()) {
      const p = d.ps.find(q => q.id === id); if (!p) continue;
      if (d.ph === 'lost') { if (did.has(d.d)) done(d, did.get(d.d)); else if (!p.held) { p.none = true; lost(d); } }
    }
    for (const d of deals.values()) if (d.ps.some(p => p.id === id && !p.ack)) send(ws, view(d));
  },
  ask(id, m, ws) {
    const t = now(), no = why => send(ws, { t: 'no', q: m.q, why }), l = Array.isArray(m.to) ? [...new Set(m.to)] : []; if (!l.length || l.length >= MAX_PS || !l.every(isId) || m.kind !== 'wager' && l.length > 1) return no('bad');
    if (l.includes(id)) return no('self'); if (open(id).length || deals.size >= MAX_DEALS) return no('busy'); for (const q of l) { if (!online(q)) return no('away'); if (open(q).length) return no('busy'); }
    /* nobody can keep pestering: whoever says no, or does not answer, is left alone by that person for a while */
    if (l.some(q => t - (refused.get(id + q) || -1e9) < CALM)) return no('calm'); const lately = (asked.get(id) || []).filter(a => t - a < CALM); if (lately.length >= 8) return no('calm'); asked.set(id, [...lately, t]);
    const n = m.names && typeof m.names === 'object' ? m.names : {}, d = { d: crypto.randomBytes(8).toString('hex'), kind: m.kind === 'wager' ? 'wager' : 'trade', game: str(m.game, 30), ph: 'ask', rev: 0, res: '', why: '', t: now(), since: now(), ps: [id, ...l].map(q => ({ id: q, n: cleanName(n[q]), in: q === id, items: [], ok: false, held: false, quit: false, away: 0, vote: null })) };
    deals.set(d.d, d); show(d); send(ws, { t: 'yes', q: m.q, d: d.d });
  },
  join(id, m, ws, d, p) { if (d.ph !== 'ask') return; if (!m.yes) { if (m.why !== 'busy') refused.set(d.ps[0].id + id, now()); return done(d, 'back', m.why === 'busy' ? 'busy' : 'declined'); } p.in = true; if (d.ps.every(q => q.in)) to(d, 'offer'); show(d); },
  /* any change to what is on the table takes back every ok */
  offer(id, m, ws, d, p) { if (d.ph !== 'offer' || !Array.isArray(m.items) || m.items.length > MAX_ITEMS) return; const l = m.items.map(item); if (l.includes(null) || new Set(l.map(q => q.id)).size !== l.length) return; p.items = l; d.rev++; for (const q of d.ps) q.ok = false; d.t = now(); show(d); },
  ok(id, m, ws, d, p) {
    if (d.ph !== 'offer' || m.rev !== d.rev) return send(ws, view(d)); p.ok = m.on !== false; const full = d.kind === 'trade' ? d.ps.some(q => q.items.length) : d.ps.every(q => q.items.length);
    if (!full) p.ok = false; else if (d.ps.every(q => q.ok)) to(d, 'hold'); show(d);
  },
  held(id, m, ws, d, p) { held(d, p); },
  fail(id, m, ws, d) { if (d.ph === 'hold') done(d, 'back', m.why === 'room' ? 'room' : 'missing'); },
  cancel(id, m, ws, d) { if (/ask|offer/.test(d.ph)) done(d, 'back', 'cancelled'); },
  quit(id, m, ws, d, p) { if (d.ph !== 'play') return; p.quit = true; show(d); judge(d); },
  finish(id, m, ws, d, p) { if (d.ph !== 'play' || d.ref || p.vote !== null || m.win && !d.ps.some(q => q.id === m.win)) return; p.vote = m.win || ''; d.voted = d.voted || now(); judge(d); },
  ack(id, m, ws, d, p) { if (d.ph !== 'done') return; p.ack = true; if (d.ps.every(q => q.ack)) deals.delete(d.d); }
};

wss.on('connection', ws => {
  let id = ''; ws.heard = now(); ws.n = 0; ws.on('error', () => { });
  ws.on('message', (raw, bin) => {
    if (bin) return; ws.heard = now(); const s = raw.toString(); if (s === 'ping') return ws.send('pong'); if (++ws.n > 150) return ws.close(4004, 'too fast'); let m; try { m = JSON.parse(s); } catch { return; } if (!m || typeof m !== 'object') return;
    /* the id everyone may see is worked out from a key only its owner has, so nothing about it has to be remembered here */
    if (!id) {
      if (m.t !== 'hi' || !idOf(m.key) || people.size >= MAX_PEOPLE) return ws.close(4000, 'bad'); id = idOf(m.key);
      if (!people.has(id)) people.set(id, []); people.get(id).push(ws); for (const d of deals.values()) { const p = d.ps.find(q => q.id === id); if (p && p.away) { p.away = 0; if (d.ph !== 'done') show(d); } } send(ws, { t: 'hi', id }); ops.mine(id, m, ws); return send(ws, { t: 'now', l: [...deals.values()].filter(d => d.ps.some(p => p.id === id)).map(d => d.d) });
    }
    if (m.t === 'mine' || m.t === 'ask') return ops[m.t](id, m, ws); if (!Object.hasOwn(ops, m.t)) return; const d = isId(m.d) && deals.get(m.d), p = d && d.ps.find(q => q.id === id); if (p) ops[m.t](id, m, ws, d, p);
  });
  ws.on('close', () => { const l = people.get(id); if (!l) return; const i = l.indexOf(ws); if (i >= 0) l.splice(i, 1); if (l.length) return; people.delete(id); for (const d of deals.values()) { const p = d.ps.find(q => q.id === id); if (p && d.ph !== 'done') { p.away = now(); show(d); } } });
});

setInterval(() => {
  const t = now(); for (const [k, v] of refused) if (t - v > CALM) refused.delete(k); for (const [k, v] of asked) if (t - v[v.length - 1] > CALM) asked.delete(k); for (const l of [...people.values()]) for (const ws of [...l]) { ws.n = 0; if (t - ws.heard > QUIET) ws.terminate(); }
  for (const d of [...deals.values()]) {
    const age = t - d.t, away = d.ps.some(p => p.away && t - p.away > AWAY);
    if (d.ph === 'ask') { if (away || age > ASK) { for (const p of d.ps) if (!p.in) refused.set(d.ps[0].id + p.id, t); done(d, 'back', 'late'); } } else if (d.ph === 'offer') { if (away) done(d, 'back', 'left'); else if (age > OFFER) done(d, 'back', 'late'); }
    else if (d.ph === 'hold') { if (age > HOLD) done(d, 'back', 'left'); } else if (d.ph === 'play') { if (age > PLAY || d.ps.every(p => p.quit || p.away && t - p.away > 10 * QUIT)) done(d, 'back', 'late'); else judge(d); }
    else if (d.ph === 'lost') { if (t - d.since > KEEP) done(d, 'back', 'restart'); } else if (age > (d.light ? 60000 : KEEP)) deals.delete(d.d);
  }
}, Math.min(2000, 1000 * SCALE)).unref();

exports.upgrade = (q, sock, head) => wss.handleUpgrade(q, sock, head, ws => wss.emit('connection', ws));
exports.close = () => { for (const l of people.values()) for (const ws of l) ws.close(1012, 'restarting'); };
/* for a game that this server runs itself (poker.js) and so knows the winner of: once claimed, the browsers' own answers no longer count */
exports.idOf = idOf; exports.wager = d => deals.get(d) || null;
exports.claim = d => { const q = deals.get(d); if (q) q.ref = true; };
exports.settle = (d, winner) => { const q = deals.get(d); if (q && q.ph === 'play') done(q, winner ? 'to:' + winner : 'back', winner ? '' : 'draw'); };
