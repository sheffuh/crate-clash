/* Arcade basketball in the hub's court plot: drawing, controls, screens and online play. The rules, ball and bots are in
   hoops-sim.js. Load after hub.js and before showroom.js. What the people at the court share (see HUB.md):
     bb: [game, team, deeds, tab hidden]     bp: what their player is doing, as bits. Where it is comes from the hub
     bg: the game itself (players, score, settings), only from the page in charge     bs: its clock, ball and bots
   If the page in charge leaves, loses its connection or is hidden, another player's page carries on from the last state it saw. */
'use strict';
const Hoops = window.Hoops = (() => {
  const H = HoopSim, TEAM = [['Orange', '#ff8a3d', '#8a4526'], ['Blue', '#4aa8ff', '#25517c']], LEVEL = ['Easy', 'Normal', 'Hard'], NAMES = ['Dunkirk', 'Bounce', 'Swish', 'Rebound', 'Buckets', 'Hops', 'Glass', 'Dribbles', 'Downtown', 'Airball'];
  const OFF_Z = -4; /* the court sits towards the back of its plot */
  let on = false, mode = null, plot = null, shut = null, S = null, chief = false, seat = -1, wish = 0, O = [0, 0], last = 0, clock = 0, seen = 0, deeds = [], dn = 0, sig = '', pops = [], cam = 0, pend = 0, cheerT = -9, cameAt = 0; /* cameAt: in a crowd it takes a moment to hear who else is playing */
  let joy = null, jx = 0, jz = 0, far = false; const keys = {}, btn = { s: 0, p: 0, t: 0 }, owner = new Map();

  /* ---------- people ---------- */
  const myId = () => Hub.id, linked = () => Hub.id === 'me' || Hub.online;
  /* the others at the court */
  const here = () => Hub.peers('bb').filter(p => !p.me && Array.isArray(p.v)).map(p => ({ id: p.id, a: p.a, q: p.a.sh, gid: p.v[0], team: p.v[1] ? 1 : 0, deeds: p.v[2], away: !!p.v[3] }));
  const good = g => !!g && typeof g === 'object' && typeof g.g === 'string' && Number.isInteger(g.e) && ['set', 'live', 'end'].includes(g.ph) && g.n >= 1 && g.n <= 5 && Array.isArray(g.R) && g.R.length === g.n * 2;
  const bot = i => ({ id: '', n: NAMES[i % NAMES.length], c: i * 3 % COLORS.length, h: i % 7 });
  const human = (id, q) => ({ id, n: String(q.n || 'Player').slice(0, 14), c: colour(q.c), h: cleanLook(q.h) }), mine = () => human(myId(), { n: myName(), c: Me.c, h: Me.h });

  /* the state of the court as other pages describe it. Newest wins, then the lowest id */
  const rank = (e, ph) => e + (ph === 'set' ? 0 : .5); /* somebody new who had not seen the others yet must not end their game */
  function best(all = here()) { let b = null; for (const p of all) { const g = p.q.bg; if (good(g) && (!b || rank(g.e, g.ph) > rank(b.g.e, b.g.ph) || rank(g.e, g.ph) === rank(b.g.e, b.g.ph) && p.id < b.id)) b = { id: p.id, g, s: p.q.bs, away: p.away }; } return b; }
  function read(b) {
    const g = b.g, n = g.n | 0, same = S && S.gid === g.g; if (!same) { S = H.game({ gid: g.g, n }); seen = -1; pops = []; }
    if (S.n !== n || S.k !== g.k || !S.A.length) { S.n = n; S.k = g.k | 0; S.ph = g.ph; H.line(S); pend = 0; }
    const lists = (v, d) => Array.isArray(v) ? v : d; S.ep = g.e; S.ph = g.ph; S.min = H.num(g.m, 1, 10); S.lv = H.num(g.lv, 0, 2) | 0; S.R = g.R.map((q, i) => Array.isArray(q) ? human(String(q[0] || ''), { n: q[1], c: q[2], h: q[3] }) : bot(i)); S.sc = lists(g.sc, [0, 0]).map(v => H.num(v, 0, 9999)); S.hot = lists(g.hot, []).map(v => H.num(v, 0, 99)); S.st = S.R.map((_, i) => lists(lists(g.st, [])[i], [0, 0, 0, 0]).map(v => H.num(v, 0, 9999))); S.ot = g.ot ? 1 : 0;
    const s = b.s; if (!Array.isArray(s) || s === S.raw || s[0] !== S.k) return; S.raw = s; S.ck = H.num(s[1], 0, 600); S.sk = H.num(s[2], 0, 99); S.cd = H.num(s[3], 0, 9); const v = lists(s[4], []).map(q => H.num(q, -999, 1e9)), B = S.b, now = performance.now();
    if (v.length >= 12) {
      const o = { st: v[0], seq: v[1], h: v[2], tg: v[3], x: v[4], y: v[5], z: v[6], vx: v[7], vy: v[8], vz: v[9], pts: v[10], by: v[11] }, old = o.st === H.HELD && o.h === seat, okay = S.A[o.h] || o.st !== H.HELD;
      if (!okay) { /* a slot this page doesn't know yet */ } else if (pend > now && old) { /* our shot or pass is still on its way to the page in charge */ } else if (pend && (o.st === H.SHOT || o.st === H.PASS) && o.by === seat && B.st === o.st) { pend = 0; B.seq = o.seq; }
      else if (o.seq !== B.seq || o.st !== B.st) { pend = 0; const far = Math.hypot(o.x - B.x, o.z - B.z) > 3; if (o.st === H.LOOSE && o.seq === B.seq && !far) { o.x = (o.x + B.x) / 2; o.y = (o.y + B.y) / 2; o.z = (o.z + B.z) / 2; } Object.assign(B, o, { age: 0 }); }
      else if (o.st === H.LOOSE) for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) B[k] += (o[k] - B[k]) * .35;
    }
    for (const q of lists(s[5], [])) if (Array.isArray(q) && S.A[q[0]] && q[0] !== seat) net1(S.A[q[0]], q.slice(1)); for (const e of lists(s[6], [])) if (Array.isArray(e) && !S.ev.some(o => o[0] === e[0])) { S.ev.push(e.slice(0, 4)); S.es = Math.max(S.es, H.num(e[0], 0, 1e9)); if (S.ev.length > 6) S.ev.shift(); }
    if (seen < 0) seen = S.es;
  }
  function net1(a, q) { const v = q.slice(0, 7).map(x => H.num(x, -99, 99)); if (v.length < 7) return; a.net = [H.num(v[0], -H.HALF, H.HALF), H.num(v[1], 0, 5), H.num(v[2], -H.WIDE, H.WIDE), ...v.slice(3)]; a.at = performance.now(); }
  /* a person's player: the hub already shares where they are */
  function net2(a, p) { const v = p.a.net, f = H.num(p.q.bp, 0, 63) | 0; if (!a || !v || a.src === v && a.bits === f) return; a.src = v; a.bits = f; net1(a, [v[0] - O[0], v[1], v[2] - O[1], v[3], v[4], v[5], f & 62 | (v[6] ? 1 : 0)]); }
  /* what this page tells the others about its player, and the game when in charge */
  const bits = a => (a.on ? 1 : 0) | (a.ch >= 0 ? 2 : 0) | (a.dk ? 4 : 0) | (a.fast ? 8 : 0) | (a.stun > 0 ? 16 : 0) | (a.spin > 0 ? 32 : 0), pose = a => [r2(a.x), r2(a.y), r2(a.z), r2(H.turn(a.ang, 0)), r2(a.vx), r2(a.vz), bits(a)];
  function push() {
    if (!on) return; const me = S && S.A[seat], b = S && S.b; if (me) { Object.assign(Hub.me, { x: me.x + O[0], y: me.y, z: me.z + O[1], ang: me.ang, vx: me.vx, vy: 0, vz: me.vz, on: me.on }); }
    Hub.share('bb', [S ? S.gid : '', wish, deeds, document.hidden ? 1 : 0]); Hub.share('bp', me && S.ph === 'live' ? bits(me) : null); if (!chief || !S) { Hub.share('bg', null); Hub.share('bs', null); return; }
    Hub.share('bg', { g: S.gid, e: S.ep, k: S.k, ph: S.ph, n: S.n, m: S.min, lv: S.lv, sc: S.sc, hot: S.hot, st: S.st, ot: S.ot, R: S.R.map(q => q.id ? [q.id, q.n, q.c, q.h] : 0) });
    const t = performance.now(); if (S.ph === 'live' && t - sentAt < 66) return; sentAt = t; Hub.share('bs', [S.k, r2(S.ck), r2(S.sk), r2(S.cd), [b.st, b.seq, b.h, b.tg, b.x, b.y, b.z, b.vx, b.vy, b.vz, b.pts, b.by].map(r2), S.ph === 'live' ? S.A.filter(a => !S.R[a.i].id).map(a => [a.i, ...pose(a)]) : [], S.ev]);
  } let sentAt = 0;

  /* ---------- who is in charge, and who plays where ---------- */
  function make() { S = H.game({ gid: Math.random().toString(36).slice(2, 10), n: 1 }); chief = true; seen = 0; const l = store1(); S.n = l.n; S.min = l.m; S.lv = l.lv; S.R = Array.from({ length: S.n * 2 }, (_, i) => bot(i)); H.line(S); seats(); }
  const store1 = () => { let o = {}; try { o = JSON.parse(localStorage.ccHoops || '{}') || {}; } catch { } return { n: H.num(o.n || 1, 1, 5) | 0, m: [2, 3, 5].includes(o.m) ? o.m : 2, lv: Number.isInteger(o.lv) ? H.num(o.lv, 0, 2) : 0 }; };
  function sync() {
    if (!linked()) return; const all = here(), b = best(all), id = myId();
    if (b && (!chief || !on || rank(b.g.e, b.g.ph) > rank(S.ep, S.ph) || rank(b.g.e, b.g.ph) === rank(S.ep, S.ph) && b.id < id)) { chief = false; read(b); if (on && b.away && !document.hidden && takeover(all, id)) lead(all); }
    else if (!on) { S = null; chief = false; } else if (!S) { if (performance.now() - cameAt > (Show.open ? 1500 : 0) && !all.some(p => p.id < id)) make(); } else if (!chief && !b && takeover(all, id)) lead(all);
    if (on && S && !chief) seat = S.R.findIndex(q => q.id === id);
    if (S && S.ph === 'live') for (const p of all) net2(S.A[S.R.findIndex(q => q.id === p.id)], p);
    if (chief) { seats(all); if (S.ph === 'live') for (const p of all) { const i = S.R.findIndex(q => q.id === p.id); if (i < 0 || !Array.isArray(p.deeds)) continue; for (const e of p.deeds) if (Array.isArray(e) && e[0] > (S.done[p.id] ?? -1)) { S.done[p.id] = e[0]; H.deed(S, i, e.slice(1)); } } }
  }
  const takeover = (all, id) => S && !all.some(p => p.gid === S.gid && !p.away && p.id < id);
  function lead(all) { chief = true; S.ep++; S.done = {}; for (const p of all) if (Array.isArray(p.deeds) && p.deeds.length) S.done[p.id] = Math.max(...p.deeds.map(e => +e[0] || 0)); S.b.wait = S.b.st === H.DEAD ? .8 : 0; if (S.b.st === H.DEAD) S.b.to = S.b.x > 0 ? 1 : 0; S.b.last = S.b.by >= 0 ? H.teamOf(S, S.b.by) : 0; seats(all); }
  function seats(others = here()) {
    S.done = S.done || {}; const id = myId(), all = [{ id, a: null, team: wish }, ...others.filter(p => p.gid === S.gid)], ids = new Set(all.map(p => p.id)), R = S.R, set = S.ph !== 'live';
    if (set && all.length > S.n * 2) resize(Math.min(5, Math.ceil(all.length / 2)));
    for (let i = 0; i < S.R.length; i++) { const q = S.R[i]; if (q.id && !ids.has(q.id)) { S.R[i] = bot(i); if (S.ph === 'live') { S.A[i].ai = {}; S.A[i].net = null; } } }
    for (const p of all) {
      const info = p.a ? human(p.id, p.a) : mine(); let i = S.R.findIndex(q => q.id === p.id); if (i >= 0) { S.R[i] = info; if (!set || H.teamOf(S, i) === p.team) continue; }
      const open = t => S.R.findIndex((q, k) => !q.id && H.teamOf(S, k) === t); let k = open(p.team); if (k < 0 && i < 0) k = open(1 - p.team); if (k < 0) continue; if (i >= 0) S.R[i] = bot(i); S.R[k] = info; if (S.A[k]) S.A[k].net = null;
    } seat = S.R.findIndex(q => q.id === id);
  }
  function resize(n) { const old = S.R, m = S.n, R = Array.from({ length: n * 2 }, (_, i) => bot(i)); for (const t of [0, 1]) { const l = old.slice(t * m, t * m + m).filter(q => q.id); l.slice(0, n).forEach((q, k) => { R[t * n + k] = q; }); } S.n = n; S.R = R; H.line(S); }

  /* ---------- time ---------- */
  function buttons() {
    let x = jx, z = jz; for (const k in DIR) if (keys[k]) { x += DIR[k][0]; z += DIR[k][1]; } return { x, z, t: !!(keys.ShiftLeft || keys.ShiftRight || btn.t || far), s: !!(keys.Space || keys.KeyK || btn.s), p: !!(keys.KeyE || keys.KeyJ || btn.p) };
  }
  function mydeed(e) {
    if (chief) return H.deed(S, seat, e); deeds = [...deeds, [++dn, ...e]].slice(-4); const b = S.b, a = S.A[seat], t = performance.now();
    if (e[0] === 's') { Object.assign(b, { st: H.SHOT, seq: b.seq + 1, h: -1, x: e[1], y: e[2], z: e[3], vx: e[4], vy: e[5], vz: e[6], pts: e[7], by: seat, age: 0 }); pend = t + 900; }
    else if (e[0] === 'p') { Object.assign(b, { st: H.PASS, seq: b.seq + 1, h: -1, tg: e[1], x: a.x, y: a.y + 1.1, z: a.z, by: seat, age: 0 }); pend = t + 900; }
    else if (e[0] === 'd') { Object.assign(b, { st: H.DEAD, seq: b.seq + 1, h: -1, x: H.side(a.team) * H.RIMX, y: H.RIMY - .1, z: 0, vx: 0, vy: -3, vz: 0, by: seat, age: 0 }); pend = t + 900; } push();
  }
  function glide(a, dt) { if (!a.net) return; const v = a.net, e = Math.min(.25, (performance.now() - a.at) / 1000), k = Math.min(1, dt * 14); a.x += (v[0] + v[4] * e - a.x) * k; a.y += (v[1] - a.y) * Math.min(1, dt * 20); a.z += (v[2] + v[5] * e - a.z) * k; a.ang += H.turn(v[3], a.ang) * k; a.vx = v[4]; a.vz = v[5]; const f = v[6] | 0; a.on = !!(f & 1); a.ch = f & 2 ? Math.max(.1, a.ch) : -1; a.dk = f & 4 ? a.dk || { t: .3 } : null; a.fast = !!(f & 8); a.stun = f & 16 ? .2 : 0; a.spin = f & 32 ? .2 : 0; }
  function tick(dt) {
    clock += dt; if (!S || !S.A.length || S.ph === 'set') return; const live = linked(), inp = on ? buttons() : null;
    for (const a of S.A) { if (on && a.i === seat) { a.net = null; H.drive(S, a, inp, dt, mydeed); } else if (chief && !S.R[a.i].id) { if (live) { a.net = null; H.drive(S, a, H.think(S, a, dt, clock), dt, e => H.deed(S, a.i, e), H.LEVELS[S.lv].speed); } } else if (S.ph === 'live') glide(a, dt); }
    if (chief) { if (live) H.host(S, dt); } else { if (S.cd > 0) S.cd = Math.max(.01, S.cd - dt); else if (S.ph === 'live' && S.b.st !== H.DEAD && !S.ot) S.ck = Math.max(0, S.ck - dt); if (S.b.st === H.HELD) S.sk = Math.max(0, S.sk - dt); const h = H.flight(S, dt); if (h === 'in') S.b.st = H.DEAD; sound(h); }
    if (chief && S.b.age < .02 && S.b.st === H.LOOSE && S.b.y > 2.9) sound('rim');
  }
  const sound = h => { if (!on) return; if (h === 'rim') Snd.bump(5); };
  const step = dt => { for (dt = Math.min(dt, 1.2); dt > 0; dt -= .02) tick(Math.min(dt, .02)); };
  /* what just happened: words, sounds and confetti */
  function news() {
    if (!S) return; for (const [n, type, i, v] of S.ev) {
      if (n <= seen) continue; seen = n; const p = S.R[i], me = i === seat && on, who = me ? 'You' : p ? p.n : '', say = (s, c = '#fff') => { pops.push({ s, c, t: clock }); if (pops.length > 3) pops.shift(); }, col = p ? TEAM[H.teamOf(S, i)][1] : '#fff';
      if (type === 'in' || type === 'slam') { cheerT = clock; const x = S.b.x > 0 ? 1 : -1; say(type === 'slam' ? who + (me ? ' slam it' : ' slams it') : v === 3 ? 'Three points, ' + who : who ? who + (me ? ' score' : ' scores') : 'It drops in', col); if (on) { Snd.coin(v); if (type === 'slam') { Snd.bump(12); if (me) buzz(80); } } Bits.burst(O[0] + x * H.RIMX, 3.2, O[1], type === 'slam' ? 40 : 18, [col, '#ffffff', SUN], 6); }
      else if (type === 'block') { say(who + (me ? ' block it' : ' blocks it'), col); if (on) Snd.hit(); } else if (type === 'steal') { say(who + (me ? ' steal it' : ' steals it'), col); if (on) Snd.dash(); }
      else if (type === 'fall') { if (me && !chief) { const a = S.A[seat]; a.stun = Math.max(a.stun, H.num(v, 0, 1.5)); a.dk = null; a.ch = -1; } if (me) buzz(90); if (on) Snd.bump(8); }
      else if (type === 'fire') { say(who + (me ? ' are on fire' : ' is on fire'), SUN); if (on) Snd.land(4); } else if (type === 'good') { if (me) say('Perfect release', UI.go); } else if (type === 'late') { say('Shot clock ran out'); if (on) Snd.beep(1); } else if (type === 'tip') { if (on) Snd.beep(1); } else if (type === 'ot') { say('Overtime. Next basket wins.', SUN); if (on) Snd.beep(1); }
      else if (type === 'end') { if (on && seat >= 0) H.teamOf(S, seat) === v ? Snd.win() : Snd.lose(); }
    } pops = pops.filter(p => clock - p.t < 1.9);
  }

  /* ---------- drawing ---------- */
  const D = (m, x, y, z, sx, sy, sz, col, em = 0, ry = 0, rx = 0, rz = 0) => Gfx.draw(m, T(x + O[0], y, z + O[1], sx, sy, sz, ry, rx, rz), col, em);
  /* everything that never moves. The hub keeps it and draws it for us */
  function court(bare) {
    D('box', 0, .0, 0, 29, .14, 17, '#262b31'); D('box', 0, .07, 0, 26, .02, 14, '#4b5662'); const W = '#e9e4d6', e = .3, line = (x, z, w, d) => D('box', x, .1, z, w, .012, d, W, e);
    for (const s of [-1, 1]) { const c = TEAM[s > 0 ? 0 : 1]; D('box', s * 10.2, .085, 0, 5.6, .016, 4.6, c[2]); line(s * 7.4, 0, .08, 4.6); line(s * 10.2, 2.3, 5.6, .08); line(s * 10.2, -2.3, 5.6, .08); line(s * 13, 0, .08, 14); line(0, s * 7, 26, .08);
      for (let i = 0; i < 22; i++) { const q = Math.PI / 2 + (i + .5) / 22 * Math.PI, x = s * (H.RIMX + Math.cos(q) * H.ARC), z = Math.sin(q) * H.ARC; D('box', x, .1, z, .08, .012, .97, W, e, s > 0 ? -q : q); } }
    line(0, 0, .08, 14); for (let i = 0; i < 24; i++) { const q = i / 24 * TAU; D('box', Math.cos(q) * 1.8, .1, Math.sin(q) * 1.8, .08, .012, .49, W, e, -q); }
    for (const s of [-1, 1]) hoop(s);
    if (bare) return; /* cage along the back and the ends */
    const F = '#515c66'; for (let i = 0; i <= 8; i++) D('cyl', -14.4 + i * 3.6, 1.9, -8.3, .11, 3.8, .11, F); for (const y of [.5, 1.6, 2.7, 3.75]) D('box', 0, y, -8.3, 28.8, .05, .05, F); for (const s of [-1, 1]) { for (const z of [-4.4, -.5, 3.4, 7.3]) D('cyl', s * 14.4, 1.9, z, .11, 3.8, .11, F); for (const y of [.5, 1.6, 2.7, 3.75]) D('box', s * 14.4, y, -.5, .05, .05, 15.6, F); }
    /* bench, with a few onlookers */
    for (let i = 0; i < 2; i++) D('box', 0, .3 + i * .45, -9.4 - i * 1.1, 21, .6 + i * .9, 1.1, i ? '#30363d' : '#3b434b');
    for (const s of [-1, 1]) { D('cyl', s * 13.2, 4, -8.9, .22, 8, .22, '#3a4249'); D('box', s * 13.2, 8, -8.6, 2.4, .8, .3, '#fff3d0', 1, 0, .5); }
  }
  function crowd(tm) { const up = clock - cheerT < 1.8; for (let i = 0; i < 8; i++) drawChar(O[0] - 8.6 + i * 2.45, .62 + i % 2 * .95, O[1] - 9.3 - i % 2 * 1.1, 0, (i * 7 + 2) % COLORS.length, i % 7, tm + i * 1.7, { cheer: up && i % 3 ? 1 : 0 }, .85); }
  function hoop(s) {
    const X = s * H.RIMX, c = TEAM[s > 0 ? 0 : 1]; D('cyl', s * 13.7, 1.9, 0, .28, 3.8, .28, '#3a4249'); D('box', s * 13.05, 3.75, 0, 1.4, .2, .2, '#3a4249'); D('rbox', s * 12.32, 3.72, 0, .12, 1.5, 2.3, '#dfe6ea', .25); D('box', s * 12.25, 3.55, 0, .02, .07, .8, c[1], .5); for (const z of [-.4, .4]) D('box', s * 12.25, 3.85, z, .02, .62, .07, c[1], .5); D('box', s * 12.25, 4.16, 0, .02, .07, .87, c[1], .5); D('box', s * 12.18, 3.08, 0, .2, .1, .4, '#ff7a30');
    D('ring', X, H.RIMY, 0, 1, .9, 1, '#ff7a30', .35);
  }
  function nets(ago = 9) { for (const s of [-1, 1]) {
    const X = s * H.RIMX, b = S && S.b, w = b && b.st === H.DEAD && b.x * s > 0 && b.age < .7 ? Math.sin(b.age * 22) * .12 * (1 - b.age / .7) : ago < .7 ? Math.sin(ago * 22) * .12 * (1 - ago / .7) : 0; for (let i = 0; i < 10; i++) { const q = i / 10 * TAU, x = Math.cos(q), z = Math.sin(q); D('cyl', X + x * .34, H.RIMY - .33 + w, z * .34, .025, .62, .025, '#ffffff', .5, -q, 0, -.27); } D('ring', X, H.RIMY - .34 + w, 0, .74, .3, .74, '#ffffff', .4); D('ring', X, H.RIMY - .62 + w, 0, .58, .3, .58, '#ffffff', .4);
  } }
  function player(a, tm) {
    const p = S.R[a.i], t = TEAM[a.team], has = S.b.st === H.HELD && S.b.h === a.i, sp = Math.hypot(a.vx, a.vz), down = a.stun > .25, up = !a.on || a.ch >= 0 || a.dk, win = S.ph === 'end' && (S.sc[0] > S.sc[1] ? 0 : 1) === a.team, x = a.x + O[0], z = a.z + O[1];
    drawChar(x, a.y + (down ? .3 : 0), z, a.ang + (a.spin > 0 ? tm * 14 : 0), p.c, p.h, tm + a.i, { id: a, run: a.on && !down ? Math.min(1, sp / 5) : 0, air: up && !down, sad: down, tilt: down ? -1.1 : a.dk ? .35 : 0, cheer: win ? 1 : 0, hold: has ? 1 : 0, held: 'ball', bib: down || win ? 0 : t[1] }, .92);
    D('ring', a.x, .13, a.z, a.i === seat && on ? 1.5 : 1.15, .25, a.i === seat && on ? 1.5 : 1.15, t[1], a.i === seat && on ? .9 : .35); if (H.fire(S, a.i)) for (let i = 0; i < 3; i++) Gfx.glow('ball', T(x - Math.sin(a.ang) * i * .3, a.y + .8 + Math.sin(tm * 9 + i) * .12, z - Math.cos(a.ang) * i * .3, 1.9 - i * .4), i ? '#ff7a30' : SUN, .3);
    if (has) { const s = Math.sin(a.ang), c = Math.cos(a.ang), hi = a.dk || a.ch >= 0; orb(a.x + s * (hi ? .25 : .55) - c * (hi ? 0 : .42), hi ? a.y + 2.1 : .28 + Math.abs(Math.cos(tm * (sp > 1 ? 9 : 6.5))) * .62, a.z + c * (hi ? .25 : .55) + s * (hi ? 0 : .42), tm * 6, S); }
  }
  function orb(x, y, z, r, s = S, col = '#e8752a') { D('ball', x, y, z, .52, .52, .52, col, .12); D('ring', x, y, z, .56, .28, .56, '#33201a', 0, r, 1.2); D('ring', x, y, z, .56, .28, .56, '#33201a', 0, r + 1.57, 1.57); if (s && s.b.by >= 0 && s.b.st === H.SHOT && H.fire(s, s.b.by)) Gfx.glow('ball', T(x + O[0], y, z + O[1], 1.2), SUN, .5); }
  function scene(tm) { nets(); if (Hub.near(O[0], O[1], 48)) crowd(tm); if (!S || !S.A.length) return orb(0, .27, 0, .4); if (S.ph === 'set') { S.A.forEach(a => player(Object.assign(a, { stun: 0 }), tm)); orb(0, .27, 0, .4); return; } S.A.forEach(a => player(a, tm)); if (S.b.st !== H.HELD) orb(S.b.x, S.b.y, S.b.z, clock * 5); }
  function aim(dt) {
    const tall = Gfx.w / Gfx.h < .95, live = S && S.ph === 'live', me = S && S.A[seat], b = S && S.b, bx = !b ? 0 : b.st === H.HELD ? S.A[b.h].x : b.x, want = live ? clamp(me ? bx * .6 + me.x * .4 : bx, -8.5, 8.5) : Math.sin(clock * .15) * 3; cam += (want - cam) * Math.min(1, dt * 3.2);
    Object.assign(Gfx.cam, { eye: [O[0] + cam * .92, live ? 10.4 : 8.5, O[1] + (tall ? 17 : 15.5)], sh: [O[0] + cam, O[1]], at: [O[0] + cam, 1.1, O[1] - .6], need: tall ? 5.4 : 9, base: .72, ox: live || Gfx.w < 760 ? 0 : .22, oy: 0 });
  }
  const spot = (x, y, z) => Gfx.project(x + O[0], y, z + O[1]), mmss = t => { t = Math.ceil(t); return (t / 60 | 0) + ':' + String(t % 60).padStart(2, '0'); };
  function words() {
    const W = Gfx.w, small = W < 700, me = S.A[seat]; if (S.ph === 'live') for (const a of S.A) { const p = spot(a.x, a.y + 1.95, a.z); if (p[2] > .5 && a.i !== seat) txt(cx, S.R[a.i].n, p[0], p[1], small ? 12 : 14, TEAM[a.team][1], 1); }
    if (S.ph === 'live' && me) {
      const p = spot(me.x, me.y + 2.35, me.z), x = clamp(p[0], 22, W - 22), off = x !== p[0], y = p[1] + Math.sin(clock * 5) * 3; cx.fillStyle = UI.go; cx.strokeStyle = UI.dark; cx.lineWidth = 4; cx.beginPath(); if (off) { const q = Math.sign(p[0] - x); cx.moveTo(x + q * 14, y); cx.lineTo(x - q * 6, y - 13); cx.lineTo(x - q * 6, y + 13); } else { cx.moveTo(x, y + 9); cx.lineTo(x - 11, y - 8); cx.lineTo(x + 11, y - 8); } cx.closePath(); cx.stroke(); cx.fill();
      if (me.ch >= 0) { const q = spot(me.x, 1.2, me.z), h = 96, bx = clamp(q[0] + 44, 10, W - 34), by = q[1] - h / 2, at = v => by + h - v / H.METER * h; cx.fillStyle = UI.dark; cx.fillRect(bx - 3, by - 3, 22, h + 6); cx.fillStyle = '#3a4349'; cx.fillRect(bx, by, 16, h); cx.fillStyle = UI.go; cx.fillRect(bx, at(H.SWEET + .045), 16, at(H.SWEET - .045) - at(H.SWEET + .045)); cx.fillStyle = '#fff'; cx.fillRect(bx - 5, at(Math.min(me.ch, H.METER)) - 2, 26, 4); }
      const q = spot(me.x, 0, me.z); if (me.tb < .98) { cx.fillStyle = UI.dark; cx.fillRect(q[0] - 27, q[1] + 15, 54, 9); cx.fillStyle = me.tb < .15 ? UI.out : SUN; cx.fillRect(q[0] - 25, q[1] + 17, 50 * me.tb, 5); }
    }
    if (S.ph === 'live') {
      const w = small ? 216 : 320, h = small ? 46 : 58, x = small ? Math.max(104, W / 2 - w / 2) : W / 2 - w / 2, mid = x + w / 2, y = W < 1130 ? 66 : 14, z = small ? 28 : 38; card(cx, x, y, w, h, '#1c2124'); TEAM.forEach((t, i) => { const X = i ? x + w - w * .3 : x; cx.fillStyle = t[2]; cx.fillRect(X, y, w * .3, h); txt(cx, String(S.sc[i]), X + w * .15, y + h / 2 + 1, z, '#fff'); if (seat >= 0 && H.teamOf(S, seat) === i) { cx.fillStyle = UI.go; cx.fillRect(X, y + h - 4, w * .3, 4); } });
      txt(cx, S.ot ? 'Overtime' : mmss(S.ck), mid, y + h * .36, S.ot ? z * .55 : z * .72, S.ck < 10 && !S.ot ? UI.out : UI.text); txt(cx, 'Shot ' + Math.ceil(S.sk), mid, y + h * .77, small ? 13 : 15, S.sk < 5 ? UI.out : UI.soft);
      if (S.cd > 0) txt(cx, String(Math.ceil(S.cd)), W / 2, Gfx.h * .38, 110, '#fff', 1); pops.forEach((p, i) => { const k = pops.length - 1 - i, a = Math.min(1, (1.9 - (clock - p.t)) * 3); cx.globalAlpha = Math.max(0, a * (k ? .75 : 1)); fitTxt(cx, p.s, W / 2, y + h + 32 + k * 30, k ? 22 : small ? 28 : 36, W - 40, p.c, 1); cx.globalAlpha = 1; });
      if (seat < 0 && on) txt(cx, 'The court is full. You are watching until a place opens.', W / 2, Gfx.h - 90, 17, UI.text, 1);
    }
    if (touch && on && S.ph === 'live' && seat >= 0) { const j = joy || [84, Gfx.h - 96]; cx.globalAlpha = joy ? .75 : .45; disc(cx, j[0], j[1], 52, INK); disc(cx, j[0] + jx * 34, j[1] + jz * 34, 25, far ? SUN : CREAM); cx.globalAlpha = 1; }
  }
  /* people nearby who are not playing see the names of the bots, and the score */
  function aside() { if (!S || !S.A.length) return; if (S.ph === 'live') for (const a of S.A) if (!S.R[a.i].id) Hub.say(S.R[a.i].n, a.x + O[0], a.y + 1.95, a.z + O[1], 13, TEAM[a.team][1]); if (S.ph !== 'set') Hub.say(`Orange ${S.sc[0]}, Blue ${S.sc[1]}` + (S.ph === 'end' ? '. Game over' : S.ot ? ', overtime' : ', ' + mmss(S.ck)), O[0], 5, O[1] - 8.3, 22, '#fff'); }
  function run() { const t = performance.now(), dt = clamp((t - last) / 1000, 0, 1.2); last = t; sync(); step(dt); news(); push(); if (shut) shut.off = !(S && S.ph === 'live'); }
  /* keeps a game going while this tab is in the background */
  setInterval(() => { if (on && performance.now() - last > 400) run(); }, 250);

  /* ---------- screens ---------- */
  const root = document.createElement('div'); root.id = 'hoops'; root.hidden = true; document.body.insertBefore(root, $('tools')); let helpOpen = false; root.addEventListener('toggle', e => { helpOpen = e.target.open; }, true);
  const seg = (k, l, v) => `<div class="seg">${l.map(([a, b]) => `<button data-hoop="${k}" data-v="${a}" aria-pressed="${a === v}" ${chief ? '' : 'disabled'}>${b}</button>`).join('')}</div>`;
  const list = (stats) => TEAM.map((t, i) => `<section style="--t:${t[1]}"><h3>${t[0]}${stats ? ` <b>${S.sc[i]}</b>` : ''}</h3><ul>${S.R.slice(i * S.n, i * S.n + S.n).map((p, k) => `<li class="${i * S.n + k === seat ? 'me' : ''}"><span>${esc(p.n)}${p.id ? '' : ' <em>bot</em>'}</span>${stats ? `<span>${S.st[i * S.n + k][0]} pts</span>` : ''}</li>`).join('')}</ul>${stats ? '' : `<button data-hoop="team" data-v="${i}" ${wish === i ? 'disabled' : ''}>${wish === i ? 'Your team' : 'Join ' + t[0]}</button>`}</section>`).join('');
  function draw(force) {
    if (!on) return; const top = best(), boss = S && !chief && top && S.R.find(q => q.id === top.id), s = JSON.stringify([S && [S.ph, S.n, S.min, S.lv, S.R, S.ph === 'end' && [S.sc, S.st]], seat, wish, chief, touch, S && S.ph === 'live' && S.n, boss && boss.n]); if (!force && s === sig) return; sig = s; root.hidden = false;
    const f = root.contains(document.activeElement) && document.activeElement.dataset, focus = f && [f.hoop, f.v], live = S && S.ph === 'live', end = S && S.ph === 'end'; let h = '<div class="hooptop"><button data-hoop="leave">Leave</button></div>';
    const go = chief ? `<button class="big" data-hoop="start">${end ? 'Play again' : 'Start game'}</button>` : `<p class="lead">Waiting for ${boss ? esc(boss.n) : 'the first player'} to start.</p>`;
    if (!S) h += '<div class="hoopbox"><p class="lead">Getting the court ready...</p></div>'; else if (S.ph === 'set') h += `<div class="hoopbox"><h2>Basketball</h2><p class="lead">Bots fill the empty places. Friends here can join either team.</p><span class="lb">Players on each side</span>${seg('n', [1, 2, 3, 4, 5].map(n => [n, n + 'v' + n]), S.n)}<div class="row2"><div><span class="lb">Game length</span>${seg('min', [2, 3, 5].map(n => [n, n + ' min']), S.min)}</div><div><span class="lb">Bots</span>${seg('lv', LEVEL.map((n, i) => [i, n]), S.lv)}</div></div><div class="hoopteams">${list()}</div>${go}
      <details ${helpOpen ? 'open' : ''}><summary>How to play</summary><p>Hold Shoot and let go when the bar reaches the green. Shots from outside the arc are worth 3, all others 2.</p><p>Run at the rim and press Shoot to dunk. Without the ball, the same button jumps for blocks and rebounds.</p><p>The other button passes, or steals when they have the ball. In 1v1 it is a spin move. Score three times in a row to catch fire.</p><p>${touch ? 'Push the stick all the way out for turbo.' : 'WASD or arrows to move, Shift for turbo, Space or left click to shoot, E or right click to pass.'}</p></details></div>`;
    else if (end) { const w = S.sc[0] > S.sc[1] ? 0 : 1; h += `<div class="hoopbox"><h2>${seat >= 0 ? H.teamOf(S, seat) === w ? 'You win' : 'You lose' : TEAM[w][0] + ' wins'}, ${S.sc[w]} to ${S.sc[1 - w]}</h2><div class="hoopteams">${list(true)}</div>${go}${chief ? '<button data-hoop="setup">Change settings</button>' : ''}</div>`; }
    else if (seat >= 0) h += touch ? `<div class="hoopbtns"><button data-hold="p">${S.n > 1 ? 'Pass<br>Steal' : 'Spin<br>Steal'}</button><button class="shoot" data-hold="s">Shoot<br>Jump</button></div>` : `<p class="hoopkeys">WASD move, Shift turbo, Space shoot or jump, E ${S.n > 1 ? 'pass' : 'spin'} or steal</p>`;
    const box = root.querySelector('.hoopbox'), at = box ? box.scrollTop : 0; root.innerHTML = h; if (at && root.querySelector('.hoopbox')) root.querySelector('.hoopbox').scrollTop = at; if (focus) { const e = [...root.querySelectorAll('button')].find(b => b.dataset.hoop === focus[0] && b.dataset.v === focus[1]); if (e) e.focus(); }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-hoop]'); if (!b || !on) return; const k = b.dataset.hoop, v = +b.dataset.v; if (k === 'leave') return Hub.release(mode); if (!S) return; if (k === 'team') { wish = v; if (chief) seats(); push(); draw(true); return; } if (!chief) return;
    if (k === 'n' && S.ph === 'set') { const need = 1 + here().filter(p => p.gid === S.gid).length; if (v * 2 < need) return toast(need + ' people are on the court, so pick a bigger size'); resize(v); seats(); } else if (k === 'min') S.min = v; else if (k === 'lv') S.lv = v; else if (k === 'start' && S.ph !== 'live') { seats(); H.start(S); drop0(); b.blur(); } else if (k === 'setup') { S.ph = 'set'; H.line(S); }
    try { localStorage.ccHoops = JSON.stringify({ n: S.n, m: S.min, lv: S.lv }); } catch { } push(); draw(true);
  });

  /* ---------- controls ---------- */
  function drop0() { for (const k in keys) keys[k] = 0; btn.s = btn.p = btn.t = 0; joy = null; jx = jz = 0; far = false; }
  const live = () => on && S && S.ph === 'live' && seat >= 0, KEYS = /^(Space|KeyK|KeyE|KeyJ|ShiftLeft|ShiftRight)$/;
  addEventListener('keydown', e => { if (!live() || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return; if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || /BUTTON/.test(e.target.tagName) && /Space|Enter/.test(e.code)) return; if (DIR[e.code] || KEYS.test(e.code)) { e.preventDefault(); keys[e.code] = 1; } });
  addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', drop0); document.addEventListener('visibilitychange', () => { if (on) { drop0(); push(); } });
  pad.addEventListener('pointerdown', e => {
    if (!live()) return; e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); try { pad.setPointerCapture(e.pointerId); } catch { }
    if (e.pointerType === 'mouse') btn[e.button === 2 ? 'p' : 's'] = 1; else if (!joy) { joy = [e.clientX, e.clientY]; joy.id = e.pointerId; }
  });
  pad.addEventListener('pointermove', e => { if (!joy || joy.id !== e.pointerId) return; let x = (e.clientX - joy[0]) / 48, y = (e.clientY - joy[1]) / 48; const l = Math.hypot(x, y); far = l > 1.25; if (l > 1) { x /= l; y /= l; } jx = x; jz = y; });
  for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (e.pointerType === 'mouse') { if (e.type === 'pointercancel') btn.s = btn.p = 0; else btn[e.button === 2 ? 'p' : 's'] = 0; } else if (joy && joy.id === e.pointerId) { joy = null; jx = jz = 0; far = false; } });
  pad.addEventListener('contextmenu', e => { if (on) e.preventDefault(); });
  root.addEventListener('pointerdown', e => { const b = e.target.closest('[data-hold]'); if (!b) return; e.preventDefault(); btn[b.dataset.hold] = 1; b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch { } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(n, e => { const b = e.target.closest('[data-hold]'); if (b) { btn[b.dataset.hold] = 0; b.classList.remove('down'); } });

  /* ---------- coming and going ---------- */
  function enter() {
    if (on) return; on = true; cameAt = performance.now(); chief = false; seat = -1; deeds = []; pend = 0; sig = ''; pops = []; last = performance.now(); wish = 0; drop0();
    const b = best(); if (b) { read(b); seen = S.es; const c = [0, 1].map(t => S.R.filter((q, i) => q.id && H.teamOf(S, i) === t).length); wish = c[1] < c[0] ? 1 : 0; } else S = null;
    mode = Hub.take({ id: 'hoops', move() { }, aim() { aim(Math.min(.05, Math.max(0, (performance.now() - seenAt) / 1000))); seenAt = performance.now(); }, words() { if (S && S.A.length) words(); draw(); }, pointer: () => true, hideMe: true, bare: true, noStick: true, noExit: true, leave }); run(); draw(true);
  } let seenAt = 0;
  function leave() {
    on = false; mode = null; chief = false; seat = -1; S = null; root.hidden = true; root.innerHTML = ''; drop0(); Bits.l = []; const me = Hub.me; if (me) { [me.x, me.z] = plot.at(0, 7); me.y = me.vx = me.vy = me.vz = 0; me.on = true; me.ang = Hub.view.yaw = plot.rot + Math.PI; } for (const k of ['bb', 'bp', 'bg', 'bs']) Hub.share(k, null);
  }
  Hub.section('court', {
    setup(p) {
      plot = p; O = p.at(0, OFF_Z); p.thing({ id: 'play', x: 0, z: 7, r: 5, label: () => !S ? 'Play basketball' : S.ph === 'live' ? 'Join the basketball game' : 'Join the basketball court', use: enter });
      p.solid(0, OFF_Z - 10, 21, 2.4, 1.5); p.solid(0, OFF_Z - 8.3, 28.8, .2, 3.8); for (const s of [-1, 1]) { p.solid(s * 14.4, OFF_Z - .5, .2, 15.6, 3.8); p.solid(s * 13.7, OFF_Z, .4, .4, 3.8); } shut = p.solid(0, OFF_Z, 27, 14.6, 4); shut.off = true; /* nobody walks across a game */
    },
    still: court, draw: (p, tm) => scene(tm), words() { if (!on) aside(); }, step: run
  });
  /* a player on the court is drawn by the game */
  Hub.wear('bb', { pose: a => { const id = a === Hub.me ? Hub.id : a.id; return S && S.A.length && S.R.some(q => q.id === id) ? { hide: true } : null; } });
  /* for the shootout minigame (games4.js): the court with one rim at 0, 0, and a ball. ago: seconds since a ball went in */
  const away = (at, f) => { const o = O; O = at; try { f(); } finally { O = o; } };
  return { stage: ago => away([-H.RIMX, 0], () => { court(true); nets(ago); }), orb: (x, y, z, r, col) => away([0, 0], () => orb(x, y, z, r, null, col)), enter, get on() { return on; }, get state() { return { S, chief, seat, wish, id: myId() }; } };
})();
