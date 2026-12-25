/* Crate Clash friends: who is online right now. Nothing is stored here: each browser keeps its own friends list and sends
   it when it connects, so a restart loses nothing. A friend code is made from a secret that only its browser knows, so
   nobody can appear as someone else. Two people see each other only when each has the other on their list; when only one
   side has added the other, the other side is shown a request. */
'use strict';
const crypto = require('crypto'), cleanName = require('./names.js');
const MAX_USERS = 1000, MAX_SOCKS = 6, MAX_LIST = 100, QUIET = 45000, ABC = 'BCDFGHJKLMNPQRSTVWXZ23456789'; /* no vowels and nothing that looks alike */
/* how someone looks: a number, or two of them as text. See public/body.js */
const look = v => Number.isInteger(v) && v >= 0 && v < 2 ** 45 || typeof v === 'string' && /^\d{1,14}\.\d{1,8}$/.test(v) ? v : 0;
const CODE = /^[B-DF-HJ-NP-TV-XZ2-9]{10}$/, ROOM = /^[A-Z]{4}$/, obj = v => !!v && typeof v === 'object' && !Array.isArray(v), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b ? v : a;
const codeOf = secret => [...crypto.createHash('sha256').update('crate-clash:' + secret).digest().subarray(0, 10)].map(b => ABC[b % ABC.length]).join('');

/* sizeOf(code): how many people are connected to the room with that code, not counting people who watch. liveOf(code): the match in it. order(ws, request, message): admin orders, see admin-server.js */
module.exports = (sizeOf, liveOf, order) => {
  const users = new Map(), send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
  const place = u => { let best = null; for (const s of u.socks.values()) if (s.at && (!best || s.atT > best.atT)) best = s; return best ? best.at : 0; };
  /* what `to` may know about `u` */
  const view = (u, to) => { const a = u.fr.has(to.code), b = to.fr.has(u.code), who = { n: u.n, c: u.c, h: u.h }; return a && b ? u.vis ? { on: 1, ...who, at: place(u) } : 0 : a && !to.no.has(u.code) ? { ask: 1, ...who } : 0; };
  function tell(to, code, v) { const s = JSON.stringify(v); for (const [ws, q] of to.socks) if ((q.told.get(code) || '0') !== s) { q.told.set(code, s); send(ws, { u: { [code]: v } }); } }
  function refresh(u) { for (const v of users.values()) if (v !== u) { if (u.fr.has(v.code) || v.fr.has(u.code) || u.near.has(v.code)) { tell(v, u.code, view(u, v)); tell(u, v.code, view(v, u)); if (u.fr.has(v.code) || v.fr.has(u.code)) u.near.add(v.code); else u.near.delete(v.code); } } }
  function set(u, me, m) {
    if (typeof m.n === 'string') u.n = cleanName(m.n); if ('c' in m) u.c = int(m.c, 0, 30); if ('h' in m) u.h = look(m.h); if ('vis' in m) u.vis = !!m.vis;
    for (const k of ['fr', 'no']) if (Array.isArray(m[k])) u[k] = new Set(m[k].filter(c => typeof c === 'string' && CODE.test(c) && c !== u.code).slice(0, MAX_LIST));
    if ('at' in m) { const a = obj(m.at) ? m.at : {}, o = {}; if (ROOM.test(a.m)) { o.m = a.m; o.ph = a.ph ? 1 : 0; o.k = int(a.k, 0, 10); if (a.v) o.v = 1; } if (ROOM.test(a.h)) o.h = a.h; me.at = o.m || o.h ? o : 0; me.atT = Date.now(); }
  }
  function drop(ws, u) { u.socks.delete(ws); if (u.socks.size) return refresh(u); if (users.get(u.code) !== u) return; users.delete(u.code); for (const v of users.values()) tell(v, u.code, 0); }

  function enter(ws, q) {
    let u = null, me = null, n = 0, since = Date.now(); const heard = () => { if (me) me.heard = Date.now(); };
    ws.on('error', () => { }); const late = setTimeout(() => { if (!u) ws.terminate(); }, 8000); ws.on('pong', heard);
    ws.on('message', (raw, bin) => {
      if (bin) return; const t = Date.now(); if (t - since > 5000) { since = t; n = 0; } if (++n > 60) return ws.close(4004, 'too fast'); heard();
      const text = raw.toString(); if (text === 'ping') return ws.readyState === 1 && ws.send('pong'); let m; try { m = JSON.parse(text); } catch { return; } if (!obj(m)) return;
      if (!u) {
        if (typeof m.hi !== 'string' || !/^[a-z0-9]{32}$/.test(m.hi)) return ws.close(4000, 'bad hello'); const code = codeOf(m.hi); u = users.get(code);
        if (u ? u.socks.size >= MAX_SOCKS : users.size >= MAX_USERS) { u = null; return ws.close(4001, 'full'); }
        clearTimeout(late); if (!u) users.set(code, u = { code, n: 'Player', c: 0, h: 0, vis: true, fr: new Set(), no: new Set(), near: new Set(), socks: new Map(), asked: new Map() });
        me = { at: 0, atT: 0, told: new Map(), heard: t }; u.socks.set(ws, me); set(u, me, m); send(ws, { me: code }); return refresh(u);
      }
      if (obj(m.set)) { set(u, me, m.set); refresh(u); }
      if (Array.isArray(m.size)) { const o = {}; for (const c of m.size.slice(0, 4)) if (ROOM.test(c)) o[c] = sizeOf(c); send(ws, { size: o }); }
      if (Array.isArray(m.live)) { const o = {}; for (const c of m.live.slice(0, 8)) if (ROOM.test(c)) o[c] = liveOf(c); send(ws, { live: o }); }
      if (obj(m.adm)) order(ws, q, m.adm);
      if (obj(m.inv)) {
        const { to, k, code } = m.inv, v = users.get(to); if (!ROOM.test(code) || !['match', 'hub'].includes(k)) return;
        if (!v || !v.fr.has(u.code) || !u.fr.has(to)) return send(ws, { sent: 0, to }); if (t - (u.asked.get(to) || 0) < 4000) return send(ws, { sent: 0, to, wait: 1 });
        u.asked.set(to, t); for (const w of v.socks.keys()) send(w, { inv: { from: u.code, n: u.n, k, code } }); send(ws, { sent: 1, to });
      }
    });
    ws.on('close', () => { clearTimeout(late); if (u) drop(ws, u); });
  }
  setInterval(() => { const t = Date.now(); for (const u of [...users.values()]) for (const [ws, s] of [...u.socks]) if (t - s.heard > QUIET) { ws.terminate(); drop(ws, u); } else if (ws.readyState === 1) ws.ping(); }, 15000).unref();
  /* the connection a player used last */
  const socketOf = code => { const u = users.get(code); let best = null; if (u) for (const [ws, s] of u.socks) if (ws.readyState === 1 && (!best || s.heard > best[1])) best = [ws, s.heard]; return best && best[0]; };
  return { enter, codeOf, users, socketOf };
};
