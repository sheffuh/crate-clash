/* Crate Clash public hub: one room that everyone may enter, with no code and no limit on people. In other rooms everybody
   hears everything, which costs four times as much for twice the people. Here each page is told only about the people
   closest to it, and less often the further away they are. When the crowd gets costly, everything slows down a little
   instead of anybody being turned away.

   What a page gets, besides what net.js knows from other rooms:
     { all: {}, open: 1, n, st }   on entering        { n }    how many people are in the hub
     { st: { place: [id, name, colour, skins] or 0 } }          who has a stand on the plaza. There are ten, for whoever came first
     u: { id: { i: number, f: state } }   someone came close    { h: 1 } went out of reach    { s: 1, p } is back    { x: 1 } left the hub
     a binary message: 13 bytes for each person who moved: number, x, y, z in cm, direction, speed x, z in cm/s
     { who: [[id, name, colour, x, z, friend code]] }           everyone, for the map, when asked with { who: 1 } */
'use strict';
const cleanName = require('./names.js');
const TICK = 50, SEE = +process.env.HUB_SEE || 24, REACH = 150, LOOK = 800, STANDS = 10, MAX_STATE = 9000, MAX_KEYS = 48, BUDGET = (+process.env.HUB_KB || 50) * 1024, LONGEST = 1500, WHO = 200;
/* people who share one of these are doing something together: they always see each other, at full speed */
const TOGETHER = ['xbb', 'xfb', 'xpong', 'xchess', 'xrace', 'xpk', 'xdap', 'xlive', 'xsofa', 'xsit', 'xdu'];
const obj = v => !!v && typeof v === 'object' && !Array.isArray(v), clip = (v, m) => Math.max(-m, Math.min(m, Math.round(v)));

module.exports = (name, send) => {
  const people = new Map(), stands = Array(STANDS).fill(null), numbers = []; let top = 0, timer = null, ticks = 0, slow = 1, bytes = 0, budgetAt = 0, saidN = 0, saidAt = 0, standsAt = 0; const standsNew = new Set();
  const row = k => { const p = stands[k]; return p ? [p.id, p.kv.n ? p.kv.n.v : 'Player', p.kv.c ? p.kv.c.v : 0, p.dk] : 0; };
  const out = (p, text) => { bytes += text.length > 300 ? text.length / 2.5 : text.length + 4; send(p.ws, text); };

  /* ---------- what someone says about themselves ---------- */
  /* every value keeps the number of its last change, so that each page can be sent just what it has not heard yet */
  function put(p, k, v) {
    if (k === 'm') { if (Array.isArray(v) && v.length === 7 && v.every(Number.isFinite)) move(p, v); return; }
    if (k === 'dk') { p.dk = Array.isArray(v) ? v.slice(0, 7) : []; if (p.stand >= 0) standsNew.add(p.stand); return; }
    if (k === 's') return; if (k === 'n') v = cleanName(v); if (v === undefined) v = null;
    const old = p.kv[k], s = JSON.stringify(v); if (!old && v === null || old && old.s === s) return; if (!old && Object.keys(p.kv).length >= MAX_KEYS) return;
    const size = p.size + s.length - (old ? old.s.length : 0); if (size > MAX_STATE) return; p.size = size; p.kv[k] = { v, s, at: ++p.ver }; p.cache.clear();
    if (TOGETHER.includes(k)) p.busy = TOGETHER.filter(q => p.kv[q] && p.kv[q].v !== null); if (p.stand >= 0 && (k === 'n' || k === 'c')) standsNew.add(p.stand);
  }
  function move(p, v) {
    const b = Buffer.allocUnsafe(13); b.writeUInt16LE(p.i | (v[6] ? 32768 : 0), 0); b.writeInt16LE(clip(v[0] * 100, 32000), 2); b.writeInt16LE(clip(v[1] * 100, 32000), 4); b.writeInt16LE(clip(v[2] * 100, 32000), 6);
    b.writeInt8(clip(Math.atan2(Math.sin(v[3]), Math.cos(v[3])) * 40, 127), 8); b.writeInt16LE(clip(v[4] * 100, 32000), 9); b.writeInt16LE(clip(v[5] * 100, 32000), 11);
    if (p.at && b.equals(p.at)) return; p.at = b; p.mv++; p.x = b.readInt16LE(2) / 100; p.z = b.readInt16LE(6) / 100; p.m = [p.x, b.readInt16LE(4) / 100, p.z, Math.round(v[3] * 100) / 100, b.readInt16LE(9) / 100, b.readInt16LE(11) / 100, v[6] ? 1 : 0];
  }
  /* everything about p that changed after `from`. Most pages are equally far behind, so the text is kept */
  function news(p, from) { let s = p.cache.get(from); if (s === undefined) { const l = []; for (const k in p.kv) if (p.kv[k].at > from && (from || p.kv[k].v !== null)) l.push(JSON.stringify(k) + ':' + p.kv[k].s); p.cache.set(from, s = l.join()); if (p.cache.size > 40) p.cache.clear(); } return s; }

  /* ---------- stands: one each while there are any, and people with skins to show go first ---------- */
  function seat() {
    for (const p of people.values()) {
      if (p.stand >= 0 || !p.ready) continue; let k = stands.indexOf(null); if (k < 0 && p.dk.length) k = stands.findIndex(q => !q.dk.length); if (k < 0) continue;
      if (stands[k]) stands[k].stand = -1; stands[k] = p; p.stand = k; standsNew.add(k);
    }
  }

  /* ---------- who hears about whom ---------- */
  const together = (a, b) => a.busy.length > 0 && b.busy.length > 0 && a.busy.some(k => b.busy.includes(k));
  function look(p) {
    const l = []; for (const q of people.values()) if (q !== p && q.ready) { const d = Math.hypot(q.x - p.x, q.z - p.z), w = together(p, q); if (!w && d > REACH) continue; const s = p.seen.get(q.id); l.push([w ? d - 1e6 : s && s.on ? d - 5 : d, q]); }
    if (l.length > SEE) l.sort((a, b) => a[0] - b[0]); const near = new Set(); for (const [, q] of l.slice(0, SEE)) near.add(q); p.near = near;
  }
  const gap = (p, q) => { const d = Math.hypot(q.x - p.x, q.z - p.z); return Math.min(LONGEST, (d < 14 ? 100 : d < 35 ? 220 : d < 70 ? 500 : 900) * slow); };
  function tell(p, t) {
    if (p.ws.readyState !== 1) return; if (p.ws.bufferedAmount > 1e6) return p.ws.terminate(); if (p.ws.bufferedAmount > 40000) return; /* a slow line catches up by itself: it is only sent the newest */
    const rows = [], moved = []; if (t >= p.lookAt) { p.lookAt = t + LOOK; look(p); for (const [id, s] of p.seen) { const q = people.get(id); if (s.on && !p.near.has(q)) { s.on = false; rows.push(`"${id}":{"h":1}`); } } }
    for (const q of p.near) {
      let s = p.seen.get(q.id); if (!s || !s.on) { const from = s ? s.ver : 0, body = [news(q, from), q.m ? '"m":' + JSON.stringify(q.m) : ''].filter(Boolean).join(); rows.push(`"${q.id}":{"i":${q.i},${s ? '"s":1,"p"' : '"f"'}:{${body}}}`); p.seen.set(q.id, { on: true, ver: q.ver, mv: q.mv, t }); continue; }
      if (s.ver === q.ver && s.mv === q.mv || t - s.t < (together(p, q) ? 0 : gap(p, q)) - 5) continue; s.t = t; if (s.mv !== q.mv) { s.mv = q.mv; moved.push(q.at); } if (s.ver !== q.ver) { const body = news(q, s.ver); s.ver = q.ver; if (body) rows.push(`"${q.id}":{"p":{${body}}}`); }
    }
    if (rows.length) out(p, '{"u":{' + rows.join() + '}}'); if (moved.length) { bytes += moved.length * 13 + 4; p.ws.send(Buffer.concat(moved), { binary: true, compress: false }); }
  }
  function tick() {
    const t = Date.now(); ticks++; seat();
    if (standsNew.size && t - standsAt > 700) { standsAt = t; const s = JSON.stringify({ st: Object.fromEntries([...standsNew].map(k => [k, row(k)])) }); standsNew.clear(); for (const p of people.values()) out(p, s); }
    if (saidN !== people.size && t - saidAt > 3000) { saidN = people.size; saidAt = t; for (const p of people.values()) out(p, `{"n":${saidN}}`); }
    for (const p of people.values()) if (p.busy.length || (p.i + ticks) % 2) tell(p, t);
    if (t - budgetAt >= 1000) { /* the traffic of the last second, and how late this timer is, decide how often people hear of each other */
      const over = Math.max(bytes / (t - budgetAt) * 1000 / BUDGET, budgetAt && ticks < 14 ? 1.3 : 0); slow = Math.max(1, Math.min(8, slow * Math.max(.8, Math.min(1.5, over)))); bytes = 0; ticks = ticks % 2; budgetAt = t;
    }
    if (!people.size) { clearInterval(timer); timer = null; slow = 1; budgetAt = 0; }
  }

  /* ---------- coming and going ---------- */
  function enter(ws, id, key, ip) {
    const old = people.get(id); if (old && old.key !== key) return ws.close(4003, 'taken'); if (old) { old.ws.terminate(); leave(id); }
    let i = numbers.pop(); if (!i) { if (top >= 32000) return ws.close(4001, 'full'); i = ++top; } /* only as many as the numbers in a message allow */
    const p = { id, i, ws, key, ip, heard: Date.now(), n: 0, ready: false, kv: {}, ver: 0, size: 0, cache: new Map(), dk: [], stand: -1, busy: [], seen: new Map(), near: new Set(), lookAt: 0, x: 0, z: 0, m: null, at: null, mv: 0, whoAt: 0, get state() { return p.ready ? Object.fromEntries(Object.entries(p.kv).filter(e => e[1].v !== null).map(([k, q]) => [k, q.v])) : null; } };
    people.set(id, p); out(p, JSON.stringify({ all: {}, open: 1, n: people.size, st: Object.fromEntries(stands.map((_, k) => [k, row(k)])) })); if (!timer) timer = setInterval(tick, TICK);
    ws.on('message', (raw, bin) => {
      if (people.get(id) !== p || bin) return; p.heard = Date.now(); const text = raw.toString(); if (text === 'ping') return send(ws, 'pong'); if (++p.n > 200) return ws.close(4004, 'too fast');
      let m; try { m = JSON.parse(text); } catch { return; } if (!obj(m)) return;
      if (m.who) { if (p.heard - p.whoAt < 1500) return; p.whoAt = p.heard; return out(p, JSON.stringify({ who: [...people.values()].filter(q => q !== p && q.ready).slice(0, WHO).map(q => [q.id, q.kv.n ? q.kv.n.v : 'Player', q.kv.c ? q.kv.c.v : 0, Math.round(q.x), Math.round(q.z), q.kv.fc ? q.kv.fc.v : 0]) })); }
      if (obj(m.f)) { for (const k in p.kv) if (!(k in m.f)) put(p, k, null); for (const k in m.f) put(p, k, m.f[k]); p.ready = !!p.kv.w; }
      else if (obj(m.p)) { if (!p.ready) return send(ws, { again: 1 }); for (const k in m.p) put(p, k, m.p[k]); }
    });
    ws.on('close', () => { if (people.get(id) === p) leave(id); });
  }
  function leave(id) {
    const p = people.get(id); if (!p) return; people.delete(id); numbers.unshift(p.i); if (p.stand >= 0) { stands[p.stand] = null; standsNew.add(p.stand); }
    const bye = `{"u":{"${id}":{"x":1}}}`; for (const q of people.values()) { q.near.delete(p); if (q.seen.delete(id)) out(q, bye); }
  }
  return { name, people, open: true, enter, leave, get slow() { return slow; } };
};
