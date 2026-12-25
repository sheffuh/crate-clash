/* Street soccer in the hub's outdoor cage: drawing, controls, screens and online play. The rules, ball, keepers and bots are in soccer-sim.js.
   Built like hoops.js, and uses its styles. Load after hub.js and before showroom.js. What the people at the pitch share (see HUB.md):
     fb: [game, team, deeds, tab hidden]     fp: what their player is doing, as bits. Where it is comes from the hub
     fg: the game itself (players, score, settings), only from the page in charge     fs: its clock, ball, heat and bots
   If the page in charge leaves, loses its connection or is hidden, another player's page carries on from the last state it saw. */
'use strict';
const Soccer = window.Soccer = (() => {
  const H = SoccerSim, TEAM = [['Yellow', '#ffc23a', '#7d5a14'], ['Purple', '#b98aff', '#50348a']], LEVEL = ['Easy', 'Normal', 'Hard'], NAMES = ['Panna', 'Volley', 'Curler', 'Chip', 'Backheel', 'Rabona', 'Tap-in', 'Nutmeg', 'Stepover', 'Screamer'], TRICKS = ['spin past', 'flick it over', 'nutmeg'];
  let on = false, mode = null, plot = null, O = [0, 0], shut = null, S = null, chief = false, seat = -1, wish = 0, last = 0, clock = 0, seen = 0, deeds = [], dn = 0, sig = '', pops = [], cam = 0, pend = 0, cheerT = -9, hung = false, shake = -9, cameAt = 0; const dive = [-9, -9]; /* cameAt: in a crowd it takes a moment to hear who else is playing */
  let joy = null, jx = 0, jz = 0, far = false; const keys = {}, btn = { s: 0, p: 0, q: 0 }, taps = { s: 0, p: 0, q: 0 }, KEY = { Space: 's', KeyK: 's', KeyE: 'p', KeyJ: 'p', KeyQ: 'q', KeyL: 'q' }; /* taps: pressed since the last step, so that a quick press counts even between two frames */

  /* ---------- people ---------- */
  const myId = () => Hub.id, linked = () => Hub.id === 'me' || Hub.online;
  /* the others at the pitch */
  const here = () => Hub.peers('fb').filter(p => !p.me && Array.isArray(p.v)).map(p => ({ id: p.id, a: p.a, q: p.a.sh, gid: p.v[0], team: p.v[1] ? 1 : 0, deeds: p.v[2], away: !!p.v[3] }));
  const good = g => !!g && typeof g === 'object' && typeof g.g === 'string' && Number.isInteger(g.e) && ['set', 'live', 'end'].includes(g.ph) && Number.isInteger(g.n) && g.n >= 1 && g.n <= 5 && Array.isArray(g.R) && g.R.length === g.n * 2;
  const bot = i => ({ id: '', n: NAMES[i % NAMES.length], c: (i * 3 + 1) % COLORS.length, h: (i + 2) % 7 });
  const human = (id, q) => ({ id, n: String(q.n || 'Player').slice(0, 14), c: colour(q.c), h: cleanLook(q.h) }), mine = () => human(myId(), { n: myName(), c: Me.c, h: Me.h });

  /* the state of the pitch as other pages describe it. Newest wins, then the lowest id */
  const rank = (e, ph) => e + (ph === 'set' ? 0 : .5); /* somebody new who had not seen the others yet must not end their game */
  function best(all = here()) { let b = null; for (const p of all) { const g = p.q.fg; if (good(g) && (!b || rank(g.e, g.ph) > rank(b.g.e, b.g.ph) || rank(g.e, g.ph) === rank(b.g.e, b.g.ph) && p.id < b.id)) b = { id: p.id, g, s: p.q.fs, away: p.away }; } return b; }
  const BALL = ['st', 'seq', 'h', 'tg', 'x', 'y', 'z', 'vx', 'vy', 'vz', 'kind', 'by', 'wall', 'net', 'to'], lists = (v, d) => Array.isArray(v) ? v : d;
  function read(b) {
    const g = b.g, n = g.n, same = S && S.gid === g.g; if (!same) { S = H.game({ gid: g.g, n }); seen = -1; pops = []; }
    if (S.n !== n || S.k !== g.k || !S.A.length) { S.n = n; S.k = g.k | 0; S.ph = g.ph; H.line(S); pend = 0; }
    S.ep = g.e; S.ph = g.ph; S.min = H.num(g.m, 1, 10); S.lv = H.num(g.lv, 0, 2) | 0; S.R = g.R.map((q, i) => Array.isArray(q) ? human(String(q[0] || ''), { n: q[1], c: q[2], h: q[3] }) : bot(i)); S.sc = [0, 1].map(i => H.num(lists(g.sc, [])[i], 0, 999)); S.st = S.R.map((_, i) => [0, 1, 2].map(k => H.num(lists(lists(g.st, [])[i], [])[k], 0, 999))); S.ot = g.ot ? 1 : 0;
    const s = b.s; if (!Array.isArray(s) || s === S.raw || s[0] !== S.k) return; S.raw = s; S.ck = H.num(s[1], 0, 600); S.cd = H.num(s[2], 0, 9); S.heat = [0, 1].map(i => H.num(lists(s[3], [])[i], 0, 1)); const v = lists(s[4], []).map(q => H.num(q, -999, 1e9)), B = S.b, now = performance.now();
    if (v.length >= BALL.length) {
      const o = {}; BALL.forEach((k, i) => { o[k] = v[i]; }); const old = o.st === H.HELD && o.h === seat, okay = S.A[o.h] || o.st !== H.HELD, off = Math.hypot(o.x - B.x, o.z - B.z);
      if (!okay) { /* a slot this page doesn't know yet */ } else if (pend > now && old) { /* our kick is still on its way to the page in charge */ } else if (pend && o.st === H.FREE && o.by === seat && B.st === H.FREE && o.seq !== B.seq) { pend = 0; Object.assign(B, { seq: o.seq, kind: o.kind, tg: o.tg }); }
      else if (o.seq !== B.seq || o.st !== B.st) { pend = 0; if (o.st === H.FREE && o.seq === B.seq && off < 3) for (const k of ['x', 'y', 'z']) o[k] = (o[k] + B[k]) / 2; Object.assign(B, o, { age: 0 }); }
      else if (o.st === H.FREE) for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) B[k] += (o[k] - B[k]) * .35;
    }
    for (const q of lists(s[5], [])) if (Array.isArray(q) && S.A[q[0]] && q[0] !== seat) net1(S.A[q[0]], q.slice(1)); for (const e of lists(s[6], []).slice(-6)) if (Array.isArray(e) && !S.ev.some(o => o[0] === e[0])) { S.ev.push([H.num(e[0], 0, 1e9), String(e[1]), H.num(e[2], -1, 9), H.num(e[3], -1, 99)]); S.es = Math.max(S.es, H.num(e[0], 0, 1e9)); if (S.ev.length > 6) S.ev.shift(); }
    if (seen < 0) seen = S.es;
  }
  function net1(a, q) { const v = q.slice(0, 6).map(x => H.num(x, -255, 255)); if (v.length < 6) return; a.net = [H.num(v[0], -H.HALF, H.HALF), H.num(v[1], -H.WIDE, H.WIDE), ...v.slice(2)]; a.at = performance.now(); }
  /* a person's player: the hub already shares where they are */
  function net2(a, p) { const v = p.a.net, f = H.num(p.q.fp, 0, 127) | 0; if (!a || !v || a.src === v && a.bits === f) return; a.src = v; a.bits = f; net1(a, [v[0] - O[0], v[2] - O[1], v[3], v[4], v[5], f]); }
  /* what this page tells the others about its player, and the game when in charge */
  const bits = a => (a.ch >= 0 ? 1 : 0) | (a.sl > 0 ? 2 : 0) | (a.fast ? 4 : 0) | (a.stun > 0 ? 8 : 0) | (a.spin > 0 ? 16 : 0) | (a.fl > 0 ? 32 : 0) | (a.fk === 2 ? 64 : 0), pose = a => [r2(a.x), r2(a.z), r2(H.turn(a.ang, 0)), r2(a.vx), r2(a.vz), bits(a)];
  let sentAt = 0; function push() {
    if (!on) return; const me = S && S.A[seat], b = S && S.b; if (me) Object.assign(Hub.me, { x: me.x + O[0], y: 0, z: me.z + O[1], ang: me.ang, vx: me.vx, vy: 0, vz: me.vz, on: true });
    Hub.share('fb', [S ? S.gid : '', wish, deeds, document.hidden ? 1 : 0]); Hub.share('fp', me && S.ph === 'live' ? bits(me) : null); if (!chief || !S) { Hub.share('fg', null); Hub.share('fs', null); return; }
    Hub.share('fg', { g: S.gid, e: S.ep, k: S.k, ph: S.ph, n: S.n, m: S.min, lv: S.lv, sc: S.sc, st: S.st, ot: S.ot, R: S.R.map(q => q.id ? [q.id, q.n, q.c, q.h] : 0) });
    const t = performance.now(); if (S.ph === 'live' && t - sentAt < 66) return; sentAt = t; Hub.share('fs', [S.k, r2(S.ck), r2(S.cd), S.heat.map(r2), BALL.map(k => r2(b[k] || 0)), S.ph === 'live' ? S.A.filter(a => !S.R[a.i].id).map(a => [a.i, ...pose(a)]) : [], S.ev]);
  }

  /* ---------- who is in charge, and who plays where ---------- */
  const saved = () => { let o = {}; try { o = JSON.parse(localStorage.ccSoccer || '{}') || {}; } catch { } return { n: H.num(o.n || 3, 1, 5) | 0, m: [2, 3, 5].includes(o.m) ? o.m : 2, lv: Number.isInteger(o.lv) ? H.num(o.lv, 0, 2) : 0 }; };
  const bots = n => Array.from({ length: n * 2 }, (_, i) => bot(i));
  function make() { const l = saved(); S = H.game({ gid: Math.random().toString(36).slice(2, 10), n: l.n, min: l.m, lv: l.lv, R: bots(l.n) }); chief = true; seen = 0; H.line(S); seats(); }
  function sync() {
    if (!linked()) return; const all = here(), b = best(all), id = myId();
    if (b && (!chief || !on || rank(b.g.e, b.g.ph) > rank(S.ep, S.ph) || rank(b.g.e, b.g.ph) === rank(S.ep, S.ph) && b.id < id)) { chief = false; read(b); if (on && b.away && !document.hidden && takeover(all, id)) lead(all); }
    else if (!on) { S = null; chief = false; } else if (!S) { if (performance.now() - cameAt > (Show.open ? 1500 : 0) && !all.some(p => p.id < id)) make(); } else if (!chief && !b && takeover(all, id)) lead(all);
    if (on && S && !chief) seat = S.R.findIndex(q => q.id === id);
    if (S && S.ph === 'live') for (const p of all) net2(S.A[S.R.findIndex(q => q.id === p.id)], p);
    if (chief) { seats(all); if (S.ph === 'live') for (const p of all) { const i = S.R.findIndex(q => q.id === p.id); if (i < 0 || !Array.isArray(p.deeds)) continue; for (const e of p.deeds.slice(-4)) if (Array.isArray(e) && e[0] > (S.done[p.id] ?? -1)) { S.done[p.id] = +e[0]; H.deed(S, i, e.slice(1)); } } }
  }
  const takeover = (all, id) => S && !all.some(p => p.gid === S.gid && !p.away && p.id < id);
  function lead(all) { chief = true; S.ep++; S.done = {}; for (const p of all) if (Array.isArray(p.deeds) && p.deeds.length) S.done[p.id] = Math.max(...p.deeds.map(e => +e[0] || 0)); S.b.wait = S.b.st === H.DEAD ? 1 : 0; S.b.to = S.b.to ? 1 : 0; seats(all); }
  function seats(others = here()) {
    S.done = S.done || {}; const id = myId(), all = [{ id, a: null, team: wish }, ...others.filter(p => p.gid === S.gid)], ids = new Set(all.map(p => p.id)), set = S.ph !== 'live'; if (set && all.length > S.n * 2) resize(Math.min(5, Math.ceil(all.length / 2)));
    S.R.forEach((q, i) => { if (q.id && !ids.has(q.id)) { S.R[i] = bot(i); if (S.A[i]) { S.A[i].ai = {}; S.A[i].net = null; } } });
    for (const p of all) {
      const info = p.a ? human(p.id, p.a) : mine(), i = S.R.findIndex(q => q.id === p.id); if (i >= 0) { S.R[i] = info; if (!set || H.teamOf(S, i) === p.team) continue; }
      const open = t => S.R.findIndex((q, k) => !q.id && H.teamOf(S, k) === t); let k = open(p.team); if (k < 0 && i < 0) k = open(1 - p.team); if (k < 0) continue; if (i >= 0) S.R[i] = bot(i); S.R[k] = info; if (S.A[k]) S.A[k].net = null;
    } seat = S.R.findIndex(q => q.id === id);
  }
  function resize(n) { const old = S.R, m = S.n, R = bots(n); for (const t of [0, 1]) old.slice(t * m, t * m + m).filter(q => q.id).slice(0, n).forEach((q, k) => { R[t * n + k] = q; }); S.n = n; S.R = R; H.line(S); }

  /* ---------- time ---------- */
  function buttons() { let x = jx, z = jz; for (const k in DIR) if (keys[k]) { x += DIR[k][0]; z += DIR[k][1]; } return { x, z, t: !!(keys.ShiftLeft || keys.ShiftRight || far), s: !!(keys.Space || keys.KeyK || btn.s || taps.s), p: !!(keys.KeyE || keys.KeyJ || btn.p || taps.p), q: !!(keys.KeyQ || keys.KeyL || btn.q || taps.q) }; }
  function mydeed(e) { if (on && e[0] === 's') Snd.bump(6); else if (on && e[0] === 'p') Snd.bump(2); if (chief) return H.deed(S, seat, e); deeds = [...deeds, [++dn, ...e]].slice(-4); if (e[0] === 's' || e[0] === 'p') { H.kicked(S, seat, e); pend = performance.now() + 900; } push(); }
  function glide(a, dt) {
    if (!a.net) return; const v = a.net, e = Math.min(.25, (performance.now() - a.at) / 1000), k = Math.min(1, dt * 14), f = v[5] | 0; a.x = H.num(a.x + (v[0] + v[3] * e - a.x) * k, -H.HALF, H.HALF); a.z = H.num(a.z + (v[1] + v[4] * e - a.z) * k, -H.WIDE, H.WIDE); a.ang += H.turn(v[2], a.ang) * k; a.vx = v[3]; a.vz = v[4];
    a.ch = f & 1 ? Math.max(.1, a.ch) : -1; a.sl = f & 2 ? .2 : 0; a.fast = !!(f & 4); a.stun = f & 8 ? .3 : 0; a.spin = f & 16 ? .2 : 0; a.fl = f & 32 ? Math.max(.03, a.fl > 0 ? a.fl - dt : .55) : 0; a.fk = f & 64 ? 2 : 1;
  }
  function tick(dt) {
    clock += dt; if (!S || !S.A.length || S.ph === 'set') return; const live = linked(), inp = on ? buttons() : null; let h = '';
    taps.s = taps.p = taps.q = 0; for (const a of S.A) { if (on && a.i === seat) { a.net = null; H.drive(S, a, inp, dt, mydeed); } else if (chief && !S.R[a.i].id) { if (live) { a.net = null; H.drive(S, a, H.think(S, a, dt, clock), dt, e => H.deed(S, a.i, e), H.LEVELS[S.lv].speed); } } else if (S.ph === 'live') glide(a, dt); }
    const vx = S.b.vx, vz = S.b.vz; if (chief) { if (live) H.host(S, dt); } else { if (S.cd > 0) S.cd = Math.max(.01, S.cd - dt); else if (S.ph === 'live' && S.b.st !== H.DEAD && !S.ot) S.ck = Math.max(0, S.ck - dt); H.keepers(S, dt); const was = S.b.st; h = H.flight(S, dt); if (h === 'in' && was === H.FREE) { S.b.st = H.DEAD; S.b.net = 1; S.b.vx *= .15; } if (S.b.st === H.DEAD && !S.b.net) { S.b.x = H.keeperX(S.b.to ? 1 : 0); S.b.z = S.kz[S.b.to ? 1 : 0]; } }
    if (on && S.b.st === H.FREE && S.b.age > .03 && (vx * S.b.vx < -4 || vz * S.b.vz < -4)) Snd.bump(3); /* off the boards */
  }
  const step = dt => { for (dt = Math.min(dt, 1.2); dt > 0; dt -= .02) tick(Math.min(dt, .02)); };
  /* what just happened: words, sounds and confetti */
  function news() {
    if (!S) return; for (const [n, type, i, v] of S.ev) {
      if (n <= seen) continue; seen = n; const p = S.R[i], a = S.A[i], me = i === seat && on, who = me ? 'You' : p ? p.n : '', say = (s, c = '#fff') => { pops.push({ s, c, t: clock }); if (pops.length > 3) pops.shift(); }, col = p ? TEAM[H.teamOf(S, i)][1] : '#fff', x = S.b.x > 0 ? 1 : -1;
      if (type === 'goal' || type === 'power') { const t = v ? 1 : 0; cheerT = clock; say(type === 'power' ? 'Power goal' + (who ? ' by ' + (me ? 'you' : who) : '') + ', counts double' : who ? 'Goal! ' + who + (me ? ' score' : ' scores') : 'Goal for ' + TEAM[t][0], TEAM[t][1]); if (on) { Snd.coin(3); if (type === 'power') Snd.bump(12); if (me) buzz(90); } if (type === 'power') shake = clock; Bits.burst(O[0] + x * H.HALF, 1.6, O[1], type === 'power' ? 46 : 26, [TEAM[t][1], '#ffffff', SUN], 6); }
      else if (type === 'save') { dive[v ? 1 : 0] = clock; say('Saved', TEAM[v ? 1 : 0][1]); if (on) Snd.hit(); } else if (type === 'steal') { say(who + (me ? ' win the ball' : ' wins the ball'), col); if (on) Snd.dash(); } else if (type === 'block') { if (me) say('You block it', col); if (on) Snd.bump(4); }
      else if (type === 'trick') { if (me) say('You ' + (TRICKS[v] || TRICKS[0]), col); if (on) Snd.jump(); } else if (type === 'bank') { say('Off the wall', col); }
      else if (type === 'volley' || type === 'bike') { if (a) a.bk = [clock, type === 'bike' ? 1 : 0]; say(type === 'bike' ? 'Overhead kick by ' + (me ? 'you' : who) : 'Volley by ' + (me ? 'you' : who), col); if (on) Snd.dash(); }
      else if (type === 'fall') { if (me && !chief && a) { a.stun = Math.max(a.stun, H.num(v, 0, 1.5)); a.ch = -1; a.sl = 0; } if (me) buzz(80); if (on) Snd.bump(8); }
      else if (type === 'hot') { const t = v ? 1 : 0; say(on && seat >= 0 && H.teamOf(S, seat) === t ? 'Full heat! Hold Shoot for a power shot' : TEAM[t][0] + ' have a power shot', SUN); if (on) Snd.land(4); } else if (type === 'blast') { say('Power shot by ' + (me ? 'you' : who), SUN); shake = clock; if (on) { Snd.dash(); Snd.bump(12); } }
      else if (type === 'kick') { if (on) Snd.beep(1); } else if (type === 'ot') { say('Overtime. Next goal wins.', SUN); if (on) Snd.beep(1); } else if (type === 'end') { cheerT = clock; if (on && seat >= 0) H.teamOf(S, seat) === v ? Snd.win() : Snd.lose(); }
    } pops = pops.filter(p => clock - p.t < 1.9);
  }

  /* ---------- drawing ---------- */
  const D = (m, x, y, z, sx, sy, sz, col, em = 0, ry = 0, rx = 0, rz = 0) => Gfx.draw(m, T(x + O[0], y, z + O[1], sx, sy, sz, ry, rx, rz), col, em);
  /* everything that never moves. The hub keeps it and draws it for us */
  function pitch() {
    const L = H.HALF, W = H.WIDE, line = (x, z, w, d) => D('box', x, .1, z, w, .012, d, '#f2f4ec', .3), arc = (x, r, from, to, n) => { for (let i = 0; i < n; i++) { const q = from + (i + .5) / n * (to - from); D('box', x + Math.cos(q) * r, .1, Math.sin(q) * r, .1, .012, Math.abs(to - from) * r / n * 1.05, '#f2f4ec', .3, -q); } };
    D('box@tile', 0, -.02, -.4, 33, .1, 20.4, '#6b7078'); D('box', 0, .04, 0, L * 2 + .6, .06, W * 2 + .6, '#20262b'); for (let i = 0; i < 8; i++) D('box@tar', -L + (i + .5) * L / 4, .07, 0, L / 4, .02, W * 2, i % 2 ? '#2f8f73' : '#36a081'); /* painted street, in bands */
    line(0, 0, .1, W * 2); arc(0, 2, 0, TAU, 24); D('cyl', 0, .1, 0, .4, .012, .4, '#f2f4ec', .3); for (const s of [-1, 1]) { line(s * L, 0, .1, W * 2); line(0, s * W, L * 2, .1); arc(s * L, H.CREASE, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2, 14); goal(s); }
    /* boards all round, with a way in at the front, and the cage above the back and the ends */
    const F = '#515c66', B = '#262d35'; D('box', 0, .55, -W - .15, L * 2 + .6, 1.1, .22, B); D('box', 0, 1.13, -W - .15, L * 2 + .6, .08, .3, '#3fc46a', .6); for (const s of [-1, 1]) { const w = L - 1.2; D('box', s * (1.2 + w / 2), .4, W + .15, w, .8, .22, B); D('box', s * (1.2 + w / 2), .83, W + .15, w, .08, .3, '#3fc46a', .6); const e = W - H.GOAL; for (const q of [-1, 1]) { D('box', s * (L + .15), .55, q * (H.GOAL + e / 2), .22, 1.1, e, B); D('box', s * (L + .15), 1.13, q * (H.GOAL + e / 2), .3, .08, e, TEAM[s > 0 ? 1 : 0][1], .6); } }
    for (let i = 0; i <= 8; i++) D('box', -L - .2 + i * (L + .2) / 4, 1.9, -W - .2, .1, 3.8, .1, F); for (const y of [1.7, 2.4, 3.1, 3.75]) D('box', 0, y, -W - .2, L * 2 + .4, .05, .05, F); for (const s of [-1, 1]) { for (const z of [-W, -H.GOAL - .1, H.GOAL + .1, W]) D('box', s * (L + .2), 1.9, z, .1, 3.8, .1, F); for (const y of [2.5, 3.1, 3.75]) D('box', s * (L + .2), y, 0, .05, .05, W * 2, F); for (const q of [-1, 1]) D('box', s * (L + .2), 1.8, q * (W + H.GOAL) / 2, .05, .05, W - H.GOAL, F); }
    /* steps for onlookers, and floodlights */
    for (let i = 0; i < 2; i++) D('box@stone', 0, .3 + i * .22, -8.6 - i * 1.1, 21, .6 + i * .44, 1.1, i ? '#7f8890' : '#959da4'); for (const s of [-1, 1]) { D('box', s * 12.6, 4, -8.6, .22, 8, .22, '#3a4249'); D('box', s * 12.6, 8, -8.3, 2.4, .8, .3, '#fff3d0', 1, 0, .5); }
  }
  function goal(s) {
    const c = TEAM[s > 0 ? 1 : 0][1], X = s * H.HALF, g = H.GOAL, h = H.HIGH, b = X + s * 1.05; for (const q of [-1, 1]) { D('box', X + s * .06, h / 2, q * (g + .06), .13, h, .13, '#ffffff', .35); D('box', b, h * .42, q * (g + .06), .07, h * .84, .07, c, .3); for (const y of [.5, 1.05, 1.6]) D('box', X + s * .53, y, q * (g + .06), 1.05, .025, .025, '#e8eef2', .3); }
    D('box', X + s * .06, h + .06, 0, .13, .13, g * 2 + .25, '#ffffff', .35); D('box', b, h * .84, 0, .07, .07, g * 2 + .2, c, .3); for (let i = 0; i < 7; i++) { const z = (i / 6 - .5) * g * 2; D('box', b, h * .42, z, .025, h * .84, .025, '#e8eef2', .3); D('box', X + s * .54, h * .93, z, 1.05, .025, .025, '#e8eef2', .3, 0, 0, -s * .3); } for (const y of [.45, .9, 1.35]) D('box', b, y, 0, .025, .025, g * 2, '#e8eef2', .3); D('box', X + s * .55, .06, 0, 1.1, .04, g * 2, '#2a3138');
  }
  function crowd(tm) { const up = clock - cheerT < 2; for (let i = 0; i < 8; i++) drawChar(O[0] - 8.6 + i * 2.45, .6 + i % 2 * .22, O[1] - 8.6 - i % 2 * 1.1, 0, (i * 7 + 4) % COLORS.length, (i + 3) % 7, tm + i * 1.7, { cheer: up && i % 3 ? 1 : 0 }, .85); }
  function player(a, tm) {
    const p = S.R[a.i], t = TEAM[a.team], has = S.b.st === H.HELD && S.b.h === a.i, sp = Math.hypot(a.vx, a.vz), slide = a.sl > 0, down = a.stun > .3 && !slide, win = S.ph === 'end' && (S.sc[0] > S.sc[1] ? 0 : 1) === a.team, x = a.x + O[0], z = a.z + O[1], k = a.bk ? clock - a.bk[0] : 9, air = k < .5, up = air ? Math.sin(k / .5 * Math.PI) : 0, me = a.i === seat && on;
    drawChar(x, (down || slide ? .28 : 0) + up * .9, z, a.ang + (a.spin > 0 ? tm * 14 : 0) + (air && a.bk[1] ? Math.PI : 0), p.c, p.h, tm + a.i, { id: a, run: !down && !slide && !air ? Math.min(1, sp / 5) : 0, air, sad: down, tilt: down || slide ? -1.1 : air ? -up * (a.bk[1] ? 1.7 : .5) : 0, cheer: win ? 1 : 0, bib: down || win ? 0 : t[1] }, .92);
    D('ring', a.x, .13, a.z, me ? 1.5 : 1.15, .25, me ? 1.5 : 1.15, t[1], me ? .9 : .35); if (has && S.heat[a.team] >= 1) Gfx.glow('ball', T(x, .5, z, 1.9), SUN, .3);
    if (has) { const s = Math.sin(a.ang), c = Math.cos(a.ang), q = 1 - a.fl / .55, over = a.fl > 0 && a.fk === 1, d = over ? -.35 + 1.7 * q : a.fl > 0 ? .5 + Math.sin(q * Math.PI) * 1.4 : a.spin > 0 ? .4 : .52 + (sp > 1 ? Math.abs(Math.sin(tm * 9)) * .22 : 0); orb(a.x + s * d, over ? H.BALL + Math.sin(q * Math.PI) * 2.5 : H.BALL, a.z + c * d, sp > .5 ? tm * 9 : 0, a.ang); }
  }
  /* ball: white with dark patches, so that one sees it roll */
  function orb(x, y, z, r, a = 0) { y += .1; D('ball', x, y, z, .46, .46, .46, '#ffffff', .25); for (const [p, q] of [[0, 0], [2.1, 0], [4.2, 0], [1, 1.57], [4.1, 1.57]]) { const e = r + p, u = Math.cos(e) * (q ? .35 : 1), w = Math.sin(e) * (q ? .35 : 1), l = q ? (p > 2 ? -.8 : .8) : 0; D('ball', x + (Math.sin(a) * u + Math.cos(a) * l) * .165, y + w * .165, z + (Math.cos(a) * u - Math.sin(a) * l) * .165, .17, .17, .17, '#1f2630'); } }
  function keeper(t, tm) {
    const x = H.keeperX(t), z = S.kz[t], g = -H.side(t), b = S.b, got = b.st === H.DEAD && !b.net && !!b.to === !!t, k = clock - dive[t], fly = k < .55, up = fly ? Math.sin(k / .55 * Math.PI) : 0, w = b.z >= z ? 1 : -1; drawChar(x + O[0], up * .5, z + O[1] + (fly ? w * up * .5 : 0), -g * Math.PI / 2, t ? 7 : 4, 0, tm + t * 3, { run: 0, air: fly, roll: fly ? w * g * up * 1.1 : 0, punch: got ? 1 : 0, both: 1, bib: shade(TEAM[t][1], -.35) }, .98); if (got) orb(x - g * .55, 1.05, z, 0);
  }
  function scene(tm) {
    if (!hung && window.Decor) { hung = true; for (let i = 0; i < 6; i++) Decor.pic('mural' + (i * 3 + 1) % 8, O[0] - 10.8 + i * 4.32, .56, O[1] - H.WIDE - .03, 0, 2.7, .98, .15); }
    if (Hub.near(O[0], O[1], 48)) crowd(tm); if (!S || !S.A.length) return orb(0, H.BALL, 0, .4); keeper(0, tm); keeper(1, tm); if (S.ph === 'set') { S.A.forEach(a => player(Object.assign(a, { stun: 0 }), tm)); orb(0, H.BALL, 0, .4); return; } S.A.forEach(a => player(a, tm)); const b = S.b;
    if (b.st === H.FREE || b.st === H.WAIT || b.net) { orb(b.x, b.y, b.z, Math.hypot(b.vx, b.vz) > .4 ? clock * 14 : 0, Math.atan2(b.vx, b.vz)); if (b.st === H.FREE && b.kind) for (let i = 0; i < 4; i++) Gfx.glow('ball', T(b.x + O[0] - b.vx * i * .02, b.y + .1 - b.vy * i * .02, b.z + O[1] - b.vz * i * .02, (b.kind === 2 ? 1.5 : .7) - i * .12), b.kind === 2 ? i ? '#ff7a30' : SUN : '#ffffff', b.kind === 2 ? .4 : .14); }
  }
  function aim(dt) {
    const tall = Gfx.w / Gfx.h < .95, live = S && S.ph === 'live', me = S && S.A[seat], bx = S ? S.b.x : 0, want = live ? clamp(me ? bx * .6 + me.x * .4 : bx, -8.5, 8.5) : Math.sin(clock * .15) * 3; cam += (want - cam) * Math.min(1, dt * 3.4); const q = calm.matches ? 0 : Math.max(0, .35 - (clock - shake)) * Math.sin(clock * 70) * .5;
    Object.assign(Gfx.cam, { eye: [O[0] + cam * .92, live ? 12.6 : 8.5, O[1] + (live ? 11.2 : 11)], sh: [O[0] + cam, O[1]], at: [O[0] + cam, .8 + q, O[1] - .5], need: tall ? 5.6 : 9, base: .72, ox: live || Gfx.w < 760 ? 0 : .22, oy: 0 });
  }
  const spot = (x, y, z) => Gfx.project(x + O[0], y, z + O[1]), mmss = t => { t = Math.ceil(t); return (t / 60 | 0) + ':' + String(t % 60).padStart(2, '0'); };
  function words() {
    const W = Gfx.w, small = W < 700, me = S.A[seat]; if (S.ph !== 'live') return; for (const a of S.A) { const p = spot(a.x, 1.95, a.z); if (p[2] > .5 && a.i !== seat) txt(cx, S.R[a.i].n, p[0], p[1], small ? 12 : 14, TEAM[a.team][1], 1); }
    if (me) {
      const p = spot(me.x, 2.35, me.z), x = clamp(p[0], 22, W - 22), off = x !== p[0], y = p[1] + Math.sin(clock * 5) * 3; cx.fillStyle = UI.go; cx.strokeStyle = UI.dark; cx.lineWidth = 4; cx.beginPath(); if (off) { const q = Math.sign(p[0] - x); cx.moveTo(x + q * 14, y); cx.lineTo(x - q * 6, y - 13); cx.lineTo(x - q * 6, y + 13); } else { cx.moveTo(x, y + 9); cx.lineTo(x - 11, y - 8); cx.lineTo(x + 11, y - 8); } cx.closePath(); cx.stroke(); cx.fill();
      if (me.ch >= 0) { const q = spot(me.x, 1.2, me.z), h = 96, bx = clamp(q[0] + 44, 10, W - 34), by = q[1] - h / 2, v = Math.min(me.ch, H.METER) / H.METER * h, red = (1 - H.RED / H.METER) * h; cx.fillStyle = UI.dark; cx.fillRect(bx - 3, by - 3, 22, h + 6); cx.fillStyle = '#3a4349'; cx.fillRect(bx, by, 16, h); cx.fillStyle = UI.out; cx.globalAlpha = .5; cx.fillRect(bx, by, 16, red); cx.globalAlpha = 1; cx.fillStyle = me.ch > H.RED ? UI.out : S.heat[me.team] >= 1 ? SUN : UI.go; cx.fillRect(bx, by + h - v, 16, v); }
      const q = spot(me.x, 0, me.z); if (me.tb < .98) { cx.fillStyle = UI.dark; cx.fillRect(q[0] - 27, q[1] + 15, 54, 9); cx.fillStyle = me.tb < .15 ? UI.out : SUN; cx.fillRect(q[0] - 25, q[1] + 17, 50 * me.tb, 5); }
    }
    const w = small ? 216 : 320, h = small ? 46 : 58, x = small ? Math.max(104, W / 2 - w / 2) : W / 2 - w / 2, mid = x + w / 2, y = W < 1130 ? 66 : 14, z = small ? 28 : 38; card(cx, x, y, w, h + 18, '#1c2124'); TEAM.forEach((t, i) => {
      const X = i ? x + w - w * .3 : x; cx.fillStyle = t[2]; cx.fillRect(X, y, w * .3, h); txt(cx, String(S.sc[i]), X + w * .15, y + h / 2 + 1, z, '#fff'); if (seat >= 0 && H.teamOf(S, seat) === i) { cx.fillStyle = UI.go; cx.fillRect(X, y + h - 4, w * .3, 4); }
      const full = S.heat[i] >= 1, l = w / 2 - 12, bx = i ? x + w - 6 - l * S.heat[i] : x + 6; cx.fillStyle = '#3a4349'; cx.fillRect(i ? x + w - 6 - l : x + 6, y + h + 5, l, 8); cx.fillStyle = full ? Math.sin(clock * 9) > 0 ? SUN : '#ff7a30' : t[1]; cx.fillRect(bx, y + h + 5, l * S.heat[i], 8); });
    txt(cx, S.ot ? 'Overtime' : mmss(S.ck), mid, y + h * .38, S.ot ? z * .55 : z * .72, S.ck < 10 && !S.ot ? UI.out : UI.text); txt(cx, 'Heat', mid, y + h * .8, small ? 13 : 15, UI.soft);
    if (S.cd > 0) txt(cx, String(Math.ceil(S.cd)), W / 2, Gfx.h * .38, 110, '#fff', 1); pops.forEach((p, i) => { const k = pops.length - 1 - i, a = Math.min(1, (1.9 - (clock - p.t)) * 3); cx.globalAlpha = Math.max(0, a * (k ? .75 : 1)); fitTxt(cx, p.s, W / 2, y + h + 50 + k * 30, k ? 22 : small ? 28 : 36, W - 40, p.c, 1); cx.globalAlpha = 1; });
    if (seat < 0 && on) txt(cx, 'The pitch is full. You are watching until a place opens.', W / 2, Gfx.h - 90, 17, UI.text, 1);
    if (touch && on && seat >= 0) { const j = joy || [84, Gfx.h - 96]; cx.globalAlpha = joy ? .75 : .45; disc(cx, j[0], j[1], 52, INK); disc(cx, j[0] + jx * 34, j[1] + jz * 34, 25, far ? SUN : CREAM); cx.globalAlpha = 1; }
  }
  /* people nearby who are not playing see the names of the bots, and the score */
  function aside() { if (!S || !S.A.length) return; if (S.ph === 'live') for (const a of S.A) if (!S.R[a.i].id) Hub.say(S.R[a.i].n, a.x + O[0], 1.95, a.z + O[1], 13, TEAM[a.team][1]); if (S.ph !== 'set') Hub.say(`Yellow ${S.sc[0]}, Purple ${S.sc[1]}` + (S.ph === 'end' ? '. Game over' : S.ot ? ', overtime' : ', ' + mmss(S.ck)), O[0], 5, O[1] - 7.5, 22, '#fff'); }
  function run() { const t = performance.now(), dt = clamp((t - last) / 1000, 0, 1.2); last = t; sync(); step(dt); news(); push(); if (shut) shut.off = !(S && S.ph === 'live'); }
  /* keeps a game going while this tab is in the background */
  setInterval(() => { if (on && performance.now() - last > 400) run(); }, 250);

  /* ---------- screens ---------- */
  const root = document.createElement('div'); root.id = 'soccer'; root.hidden = true; document.body.insertBefore(root, $('tools')); let helpOpen = false; root.addEventListener('toggle', e => { helpOpen = e.target.open; }, true);
  const seg = (k, l, v) => `<div class="seg">${l.map(([a, b]) => `<button data-soccer="${k}" data-v="${a}" aria-pressed="${a === v}" ${chief ? '' : 'disabled'}>${b}</button>`).join('')}</div>`, goals = n => n + (n === 1 ? ' goal' : ' goals');
  const list = stats => TEAM.map((t, i) => `<section style="--t:${t[1]}"><h3>${t[0]}${stats ? ` <b>${S.sc[i]}</b>` : ''}</h3><ul>${S.R.slice(i * S.n, i * S.n + S.n).map((p, k) => `<li class="${i * S.n + k === seat ? 'me' : ''}"><span>${esc(p.n)}${p.id ? '' : ' <em>bot</em>'}</span>${stats ? `<span>${goals(S.st[i * S.n + k][0])}</span>` : ''}</li>`).join('')}</ul>${stats ? '' : `<button data-soccer="team" data-v="${i}" ${wish === i ? 'disabled' : ''}>${wish === i ? 'Your team' : 'Join ' + t[0]}</button>`}</section>`).join('');
  function draw(force) {
    if (!on) return; const top = best(), boss = S && !chief && top && S.R.find(q => q.id === top.id), s = JSON.stringify([S && [S.ph, S.n, S.min, S.lv, S.R, S.ph === 'end' && [S.sc, S.st]], seat, wish, chief, touch, boss && boss.n]); if (!force && s === sig) return; sig = s; root.hidden = false;
    const f = root.contains(document.activeElement) && document.activeElement.dataset, focus = f && [f.soccer, f.v]; let h = '<div class="hooptop"><button data-soccer="leave">Leave</button></div>'; const end = S && S.ph === 'end', go = chief ? `<button class="big" data-soccer="start">${end ? 'Play again' : 'Start game'}</button>` : `<p class="lead">Waiting for ${boss ? esc(boss.n) : 'the first player'} to start.</p>`;
    if (!S) h += '<div class="hoopbox"><p class="lead">Getting the pitch ready...</p></div>'; else if (S.ph === 'set') h += `<div class="hoopbox"><h2>Street soccer</h2><p class="lead">Bots fill the empty places, and each side has a keeper. Friends here can join either team.</p><span class="lb">Players on each side</span>${seg('n', [1, 2, 3, 4, 5].map(n => [n, n + 'v' + n]), S.n)}<div class="row2"><div><span class="lb">Game length</span>${seg('min', [2, 3, 5].map(n => [n, n + ' min']), S.min)}</div><div><span class="lb">Bots</span>${seg('lv', LEVEL.map((n, i) => [i, n]), S.lv)}</div></div><div class="hoopteams">${list()}</div>${go}
      <details ${helpOpen ? 'open' : ''}><summary>How to play</summary><p>The ball never goes out. It bounces off the boards, and passes find a way off the wall when someone is in between.</p><p>Hold Shoot for a harder, higher shot, and let go before the red. Steer up or down to pick a corner. Press it as a loose ball reaches you to hit it first time, even out of the air.</p><p>Without the ball, Shoot is a sliding tackle and Pass pokes the ball away. Trick spins, or flicks the ball past someone right in front of you.</p><p>Beating people with tricks, passes off the wall, steals and goals fill your team's heat. When it is full, a hard shot becomes a power shot: keepers rarely stop it, and it counts double.</p><p>${touch ? 'Push the stick all the way out to sprint.' : 'WASD or arrows to move, Shift to sprint, Space or left click to shoot, E or right click to pass, Q for a trick.'}</p></details></div>`;
    else if (end) { const w = S.sc[0] > S.sc[1] ? 0 : 1; h += `<div class="hoopbox"><h2>${seat >= 0 ? H.teamOf(S, seat) === w ? 'You win' : 'You lose' : TEAM[w][0] + ' wins'}, ${S.sc[w]} to ${S.sc[1 - w]}</h2><div class="hoopteams">${list(true)}</div>${go}${chief ? '<button data-soccer="setup">Change settings</button>' : ''}</div>`; }
    else if (seat >= 0) h += touch ? '<div class="hoopbtns"><button class="trick" data-hold="q">Trick</button><button data-hold="p">Pass<br>Steal</button><button class="shoot" data-hold="s">Shoot<br>Slide</button></div>' : '<p class="hoopkeys">WASD move, Shift sprint, Space shoot or slide, E pass or steal, Q trick</p>';
    const box = root.querySelector('.hoopbox'), at = box ? box.scrollTop : 0; root.innerHTML = h; if (at && root.querySelector('.hoopbox')) root.querySelector('.hoopbox').scrollTop = at; if (focus) { const e = [...root.querySelectorAll('button')].find(b => b.dataset.soccer === focus[0] && b.dataset.v === focus[1]); if (e) e.focus(); }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-soccer]'); if (!b || !on) return; const k = b.dataset.soccer, v = +b.dataset.v; if (k === 'leave') return Hub.release(mode); if (!S) return; if (k === 'team') { wish = v; if (chief) seats(); push(); draw(true); return; } if (!chief) return;
    if (k === 'n' && S.ph === 'set') { const need = 1 + here().filter(p => p.gid === S.gid).length; if (v * 2 < need) return toast(need + ' people are on the pitch, so pick a bigger size'); resize(v); seats(); } else if (k === 'min') S.min = v; else if (k === 'lv') S.lv = v; else if (k === 'start' && S.ph !== 'live') { seats(); H.start(S); drop0(); b.blur(); } else if (k === 'setup') { S.ph = 'set'; H.line(S); }
    try { localStorage.ccSoccer = JSON.stringify({ n: S.n, m: S.min, lv: S.lv }); } catch { } push(); draw(true);
  });

  /* ---------- controls ---------- */
  function drop0() { for (const k in keys) keys[k] = 0; btn.s = btn.p = btn.q = taps.s = taps.p = taps.q = 0; joy = null; jx = jz = 0; far = false; }
  const live = () => on && S && S.ph === 'live' && seat >= 0, KEYS = /^(Space|Key[KEJQL]|ShiftLeft|ShiftRight)$/;
  addEventListener('keydown', e => { if (!live() || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return; if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || /BUTTON/.test(e.target.tagName) && /Space|Enter/.test(e.code)) return; if (DIR[e.code] || KEYS.test(e.code)) { e.preventDefault(); keys[e.code] = 1; if (KEY[e.code] && !e.repeat) taps[KEY[e.code]] = 1; } });
  addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', drop0); document.addEventListener('visibilitychange', () => { if (on) { drop0(); push(); } });
  pad.addEventListener('pointerdown', e => {
    if (!live()) return; e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); try { pad.setPointerCapture(e.pointerId); } catch { }
    if (e.pointerType === 'mouse') { const k = e.button === 2 ? 'p' : 's'; btn[k] = taps[k] = 1; } else if (!joy) { joy = [e.clientX, e.clientY]; joy.id = e.pointerId; }
  });
  pad.addEventListener('pointermove', e => { if (!joy || joy.id !== e.pointerId) return; let x = (e.clientX - joy[0]) / 48, y = (e.clientY - joy[1]) / 48; const l = Math.hypot(x, y); far = l > 1.25; if (l > 1) { x /= l; y /= l; } jx = x; jz = y; });
  for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (e.pointerType === 'mouse') { if (e.type === 'pointercancel') btn.s = btn.p = 0; else btn[e.button === 2 ? 'p' : 's'] = 0; } else if (joy && joy.id === e.pointerId) { joy = null; jx = jz = 0; far = false; } });
  pad.addEventListener('contextmenu', e => { if (on) e.preventDefault(); });
  root.addEventListener('pointerdown', e => { const b = e.target.closest('[data-hold]'); if (!b) return; e.preventDefault(); btn[b.dataset.hold] = taps[b.dataset.hold] = 1; b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch { } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(n, e => { const b = e.target.closest('[data-hold]'); if (b) { btn[b.dataset.hold] = 0; b.classList.remove('down'); } });

  /* ---------- coming and going ---------- */
  let seenAt = 0; function enter() {
    if (on) return; on = true; cameAt = performance.now(); chief = false; seat = -1; deeds = []; pend = 0; sig = ''; pops = []; last = performance.now(); wish = 0; drop0();
    const b = best(); if (b) { read(b); seen = S.es; const c = [0, 1].map(t => S.R.filter((q, i) => q.id && H.teamOf(S, i) === t).length); wish = c[1] < c[0] ? 1 : 0; } else S = null;
    mode = Hub.take({ id: 'soccer', move() { }, aim() { aim(Math.min(.05, Math.max(0, (performance.now() - seenAt) / 1000))); seenAt = performance.now(); }, words() { if (S && S.A.length) words(); draw(); }, pointer: () => true, hideMe: true, bare: true, noStick: true, noExit: true, leave }); run(); draw(true);
  }
  function leave() {
    on = false; mode = null; chief = false; seat = -1; S = null; root.hidden = true; root.innerHTML = ''; drop0(); Bits.l = []; const me = Hub.me; if (me) { [me.x, me.z] = plot.at(0, 15); me.y = me.vx = me.vy = me.vz = 0; me.on = true; me.ang = Hub.view.yaw = plot.rot + Math.PI; } for (const k of ['fb', 'fp', 'fg', 'fs']) Hub.share(k, null);
  }
  /* the pitch lies along the world's x, whichever way its plot faces */
  Hub.section('soccer', {
    setup(p) {
      plot = p; O = p.at(0, -1); const F = Hub.frame(O[0], O[1], 0, 'soccer'), L = H.HALF, W = H.WIDE; p.thing({ id: 'play', x: 0, z: 15, r: 4.5, label: () => !S ? 'Play street soccer' : S.ph === 'live' ? 'Join the soccer game' : 'Join the soccer pitch', use: enter });
      F.solid(0, -9.2, 21, 2.2, 1); F.solid(0, -W - .2, L * 2 + .6, .25, 3.8); for (const s of [-1, 1]) { F.solid(s * (L + .2), 0, .25, W * 2 + .4, 3.8); F.solid(s * (L + .65), 0, 1, H.GOAL * 2 + .3, 2.1); F.solid(s * (1.2 + (L - 1.2) / 2), W + .15, L - 1.2, .25, .9); F.solid(s * 12.6, -8.6, .3, .3, 8); } shut = F.solid(0, 0, L * 2, W * 2 + .4, 4); shut.off = true; /* nobody walks across a game */
    },
    still: pitch, draw: (p, tm) => scene(tm), words() { if (!on) aside(); }, step: run
  });
  /* a player on the pitch is drawn by the game */
  Hub.wear('fb', { pose: a => { const id = a === Hub.me ? Hub.id : a.id; return S && S.A.length && S.R.some(q => q.id === id) ? { hide: true } : null; } });
  /* for the street soccer minigame (games4.js): the same pitch and ball at the middle of the world */
  const away = f => { const o = O; O = [0, 0]; try { f(); } finally { O = o; } };
  return { stage: () => away(pitch), orb: (...a) => away(() => orb(...a)), enter, get on() { return on; }, get state() { return { S, chief, seat, wish, id: myId() }; } };
})();
