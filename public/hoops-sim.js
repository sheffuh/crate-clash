/* Arcade basketball: the rules, the ball and the bots. Nothing here draws or talks to the network, so it also runs in Node.
   Team 0 attacks the rim at +x, team 1 the one at -x. Slots 0..n-1 are team 0, n..2n-1 team 1.
   One page is in charge of a game: it runs `host`. Every page runs `drive` for its own player and `flight` for the ball. */
'use strict';
const HoopSim = (() => {
  const HALF = 13, WIDE = 7, RIMX = 11.7, RIMY = 3.1, ARC = 6.6, BALL = .26, GRAV = 16, FALL = 24, SWEET = .62, METER = .95, SHOT_CLOCK = 15, WALK = 5.7, RUN = 7.8;
  const HELD = 0, SHOT = 1, PASS = 2, LOOSE = 3, DEAD = 4, WAIT = 5;
  const num = (v, a, b) => Math.min(b, Math.max(a, Number.isFinite(+v) ? +v : 0)), mix = (a, b, t) => a + (b - a) * t, turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const noise = (seed, k) => { const s = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }; /* the same bounce on every page */
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / .75;
  const side = team => team ? -1 : 1, teamOf = (S, i) => i < S.n ? 0 : 1;
  const LEVELS = [{ err: .14, steal: .02, jump: .25, speed: .86, wait: .5 }, { err: .09, steal: .035, jump: .36, speed: .95, wait: .32 }, { err: .055, steal: .055, jump: .5, speed: 1, wait: .2 }];
  /* where teammates without the ball stand: distance out from the rim, and across the court */
  const SPOTS = [[6.4, 0], [3.2, -4.9], [3.2, 4.9], [1.7, -2.2], [7.4, 3.6]];

  function actor(S, i) {
    const t = teamOf(S, i), k = i - t * S.n, s = side(t);
    return { i, team: t, x: -s * [1.3, 3.4, 3.4, 6.4, 8.6][k], y: 0, z: [0, -3, 3, -1.6, 1.6][k], vx: 0, vy: 0, vz: 0, ang: s * Math.PI / 2, on: true, ch: -1, dk: null, stun: 0, spin: 0, tb: 1, fast: false, cd: 0, ps: false, pp: false, ai: {} };
  }
  const game = o => ({ gid: '', ep: 1, k: 0, ph: 'set', n: 1, min: 2, lv: 1, R: [], A: [], sc: [0, 0], hot: [], st: [], ck: 0, sk: SHOT_CLOCK, cd: 0, ot: 0, b: ball(), ev: [], es: 0, call: -1, callT: 0, ...o });
  const ball = () => ({ st: WAIT, seq: 0, h: -1, tg: -1, x: 0, y: 1.5, z: 0, vx: 0, vy: 0, vz: 0, pts: 2, by: -1, age: 0, wait: 0, safe: 0, seen: 0 });
  /* players take their places for a new game */
  function line(S) { S.A = Array.from({ length: S.n * 2 }, (_, i) => actor(S, i)); S.b = Object.assign(ball(), { seq: S.b.seq + 1 }); }
  function start(S) { S.k++; S.ph = 'live'; S.sc = [0, 0]; S.hot = S.R.map(() => 0); S.st = S.R.map(() => [0, 0, 0, 0]); S.ck = S.min * 60; S.sk = SHOT_CLOCK; S.cd = 3.2; S.ot = 0; S.call = -1; line(S); }
  const tell = (S, type, i = -1, v = 0) => { S.ev.push([++S.es, type, i, v]); if (S.ev.length > 6) S.ev.shift(); };
  const holder = S => S.b.st === HELD ? S.A[S.b.h] : null;
  const owner = S => S.b.st === HELD ? teamOf(S, S.b.h) : S.b.st === PASS ? teamOf(S, S.b.tg) : -1;
  const nearest = (S, a, team) => { let q = null, d = 99; for (const o of S.A) if (o.team === team && o !== a) { const e = gap(a, o); if (e < d) { d = e; q = o; } } return [q, d]; };
  const fire = (S, i) => (S.hot[i] || 0) >= 3;

  /* ---------- one player ---------- */
  /* chance that a shot from here goes in. off is how far the release was from the sweet spot, in seconds */
  function chance(S, a, off) {
    const d = Math.hypot(side(a.team) * RIMX - a.x, a.z); let p = d < 2.2 ? .92 : d < 5 ? mix(.92, .7, (d - 2.2) / 2.8) : d < 8 ? mix(.7, .5, (d - 5) / 3) : Math.max(.04, .5 - (d - 8) * .09);
    const good = off < .045; if (good) p = Math.min(.98, p + .33); else if (off > .1) p *= 1 - Math.min(.88, (off - .1) * 3.4);
    const [, e] = nearest(S, a, 1 - a.team); if (e < 1.9) p *= mix(good ? .78 : .6, 1, num((e - .7) / 1.2, 0, 1)); return Math.min(.98, p + (fire(S, a.i) ? .2 : 0));
  }
  function shoot(S, a) {
    const s = side(a.team), off = Math.abs(a.ch - SWEET), d = Math.hypot(s * RIMX - a.x, a.z), good = Math.random() < chance(S, a, off), r = good ? Math.random() * .1 : mix(.42, .72, Math.random()) + (off > .25 ? .5 : 0), q = Math.random() * Math.PI * 2;
    const y = a.y + 2.25, tx = s * RIMX + Math.cos(q) * r, tz = Math.sin(q) * r, t = .78 + d * .045; a.ch = -1;
    return ['s', a.x, y, a.z, (tx - a.x) / t, (RIMY - y + GRAV * t * t / 2) / t, (tz - a.z) / t, d > ARC ? 3 : 2, off < .045 ? 1 : 0].map(v => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
  }
  /* the teammate a pass goes to: the one the player is steering at, or the most open one */
  function mate(S, a, inp) {
    let q = -1, top = -99; const l = Math.hypot(inp.x, inp.z); for (const o of S.A) { if (o.team !== a.team || o === a) continue; const d = gap(a, o) || 1, open = Math.min(4, nearest(S, o, 1 - a.team)[1]); const v = l > .3 ? ((o.x - a.x) * inp.x + (o.z - a.z) * inp.z) / d / l * 6 + open * .3 - d * .05 : open - d * .08 + side(a.team) * (o.x - a.x) * .12; if (v > top) { top = v; q = o.i; } } return q;
  }
  /* moves one player by their buttons: x, z, t (turbo), s (shoot or jump, held), p (pass or steal, held). Deeds go to emit */
  function drive(S, a, inp, dt, emit, speed = 1) {
    a.cd -= dt; a.stun = Math.max(0, a.stun - dt); a.spin = Math.max(0, a.spin - dt); const s = side(a.team), rx = s * RIMX, has = S.b.st === HELD && S.b.h === a.i, play = S.ph === 'live' && S.cd <= 0; if (a.stun > 0 || !play) inp = { x: 0, z: 0 };
    if (!has) { a.ch = -1; a.dk = null; }
    if (a.dk) {
      const k = a.dk, e = Math.min(1, k.t += dt / .55); a.x = mix(k.x, rx - s * .95, e); a.z = mix(k.z, 0, e); a.y = Math.sin(e * Math.PI * .62) * 1.55; a.ang = Math.atan2(rx - a.x, -a.z); a.on = false; a.vx = a.vz = 0; if (e >= 1) { a.dk = null; a.vy = 0; emit(['d']); } a.ps = !!inp.s; a.pp = !!inp.p; return;
    }
    const l = Math.hypot(inp.x, inp.z), k = l > 1 ? 1 / l : 1; a.fast = !!inp.t && l > .3 && a.tb > .02 && a.ch < 0; a.tb = num(a.tb + (a.fast ? fire(S, a.i) ? 0 : -.36 : .2) * dt, 0, 1);
    const v = (a.fast ? RUN : WALK) * speed * (has ? .94 : 1) * (a.ch >= 0 ? .2 : 1) * (a.spin > 0 ? 1.35 : 1), f = Math.min(1, dt * (a.on ? 11 : 2.5)); a.vx += (inp.x * k * v - a.vx) * f; a.vz += (inp.z * k * v - a.vz) * f;
    const want = a.ch >= 0 ? Math.atan2(rx - a.x, -a.z) : l > .15 ? Math.atan2(inp.x, inp.z) : null; if (want !== null) a.ang += turn(want, a.ang) * Math.min(1, dt * 14);
    if (play) {
      if (inp.s && !a.ps && a.on && a.stun <= 0) {
        if (has) { const d = Math.hypot(rx - a.x, a.z), to = (a.vx * (rx - a.x) - a.vz * a.z) / (d || 1); if (d < 3.9 && d > .5 && to > 2.6) a.dk = { t: 0, x: a.x, z: a.z }; else a.ch = 0; } else { a.vy = 8.6; a.on = false; }
      } else if (a.ch >= 0) { a.ch += dt; if (!inp.s || a.ch > METER) { const e = shoot(S, a); if (a.on) { a.vy = 4.5; a.on = false; } emit(e); } }
      if (inp.p && !a.pp && a.stun <= 0) {
        if (has) { a.ch = -1; if (S.n > 1) { const q = mate(S, a, inp); if (q >= 0) emit(['p', q]); } else if (a.cd <= 0) { a.cd = 2.2; a.spin = .45; emit(['j']); } }
        else if (owner(S) === a.team) emit(['c']); else if (a.cd <= 0) { a.cd = .75; emit(['t', a.fast ? 1 : 0]); }
      }
    }
    a.ps = !!inp.s; a.pp = !!inp.p; if (!a.on) { a.vy -= FALL * dt; a.y += a.vy * dt; if (a.y <= 0) { a.y = a.vy = 0; a.on = true; } }
    a.x += a.vx * dt; a.z += a.vz * dt; for (const o of S.A) if (o !== a && Math.abs(o.y - a.y) < 1.2) { const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz); if (d < .82) { const w = d > .01 ? 1 / d : 0, m = (.82 - d) * .6; a.x += (w ? dx * w : 1) * m; a.z += dz * w * m; } }
    a.x = num(a.x, -HALF + .75, HALF - .75); a.z = num(a.z, -WIDE + .4, WIDE - .4);
  }

  /* ---------- the ball: runs the same way on every page. Returns 'in', 'rim' or 'floor' when that happens ---------- */
  function flight(S, dt) {
    const b = S.b; b.age += dt; if (b.st === HELD || b.st === WAIT) return '';
    if (b.st === PASS) { const o = S.A[b.tg]; if (!o) return ''; const dx = o.x - b.x, dy = o.y + 1 - b.y, dz = o.z - b.z, d = Math.hypot(dx, dy, dz) || 1, m = Math.min(d, 15 * dt); b.vx = dx / d * 15; b.vy = dy / d * 15; b.vz = dz / d * 15; b.x += dx / d * m; b.y += dy / d * m; b.z += dz / d * m; return ''; }
    const py = b.y, px = b.x; let out = ''; b.vy -= GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const s = b.x < 0 ? -1 : 1, X = b.x * s;
    if (b.st !== DEAD && b.vy < 0 && py >= RIMY && b.y < RIMY) {
      const r = Math.hypot(X - RIMX, b.z); if (r < .32) { b.vx = b.vz = 0; b.vy = -3; b.x = s * RIMX; b.z = 0; return 'in'; }
      if (r < .95) { const q = Math.atan2(b.z, X - RIMX) + (noise(b.seq, 1) - .5) * 1.4, v = 1.6 + noise(b.seq, 2) * 2.6; b.y = RIMY + .01; b.vy = 3.2 + noise(b.seq, 3) * 2.4; b.vx = s * (Math.cos(q) * v - 1.1); b.vz = Math.sin(q) * v; if (b.st === SHOT) { b.st = LOOSE; b.age = 0; } out = 'rim'; }
    }
    const board = RIMX + .5; if (X > board && px * s <= board && b.y > 2.9 && b.y < 4.5 && Math.abs(b.z) < 1) { b.x = s * board; b.vx *= -.5; out = 'rim'; }
    if (b.y < BALL) { b.y = BALL; if (b.vy < -1.2) out = 'floor'; b.vy = b.vy < -1 ? -b.vy * .64 : 0; b.vx *= .82; b.vz *= .82; if (b.st === SHOT) { b.st = LOOSE; b.age = 0; } }
    if (Math.abs(b.x) > HALF - BALL) { b.x = s * (HALF - BALL); b.vx = -s * Math.abs(b.vx) * .6; } if (Math.abs(b.z) > WIDE - BALL) { const q = Math.sign(b.z); b.z = q * (WIDE - BALL); b.vz = -q * Math.abs(b.vz) * .6; } return out;
  }

  /* ---------- the page in charge ---------- */
  const set = (S, st, o) => Object.assign(S.b, { st, age: 0, h: -1, tg: -1, safe: 0, seen: 0 }, o, { seq: S.b.seq + 1 });
  function take(S, i) { const was = S.b, team = teamOf(S, i), prev = was.last; set(S, HELD, { h: i, by: i, last: team }); if (prev !== team) { S.sk = SHOT_CLOCK; S.call = -1; } }
  function drop(S, a, pow, by = -1) { const q = Math.random() * 6.283; set(S, LOOSE, { x: a.x, y: Math.max(1, a.y + 1.2), z: a.z, vx: Math.cos(q) * pow, vy: 4.5, vz: Math.sin(q) * pow, by }); }
  /* hands the ball to the other team, from under the rim it guards */
  function turnover(S, team, wait) { set(S, DEAD, { x: S.b.x, y: S.b.y, z: S.b.z, vx: 0, vy: Math.min(0, S.b.vy), vz: 0, wait, to: team }); }
  function score(S, i, pts, team, slam) {
    S.sc[team] += pts; if (i >= 0 && teamOf(S, i) === team) { S.st[i][0] += pts; S.A.forEach((a, k) => { if (a.team !== team) S.hot[k] = 0; else if (k !== i && S.hot[k] < 3) S.hot[k] = 0; }); S.hot[i]++; if (S.hot[i] === 3) tell(S, 'fire', i); } else i = -1;
    tell(S, slam ? 'slam' : 'in', i, pts); set(S, DEAD, { x: side(team) * RIMX, y: RIMY - .1, z: 0, vx: 0, vy: -3, vz: 0, wait: 1.1, to: 1 - team }); if (S.ot || S.ck <= 0 && S.sc[0] !== S.sc[1]) over(S);
  }
  function over(S) { S.ph = 'end'; S.ck = Math.max(0, S.ck); tell(S, 'end', -1, S.sc[0] > S.sc[1] ? 0 : 1); }
  function knock(S, i, secs) { const a = S.A[i]; a.stun = Math.max(a.stun, secs); a.dk = null; a.ch = -1; tell(S, 'fall', i, secs); }
  /* something a player did. Everything is checked against the game, since it may come from another page */
  function deed(S, i, e) {
    const a = S.A[i], b = S.b, has = b.st === HELD && b.h === i; if (!a || !Array.isArray(e) || S.ph !== 'live' || S.cd > 0) return;
    if (e[0] === 's' && has) { const v = e.slice(1, 9).map(q => num(q, -30, 30)), d = Math.hypot(side(a.team) * RIMX - v[0], v[2]); if (Math.hypot(v[0] - a.x, v[2] - a.z) > 3) { v[0] = a.x; v[2] = a.z; } set(S, SHOT, { x: v[0], y: num(v[1], 1, 5), z: v[2], vx: v[3], vy: v[4], vz: v[5], pts: d > ARC ? 3 : 2, by: i }); if (v[7]) tell(S, 'good', i); }
    else if (e[0] === 'd' && has) {
      const s = side(a.team), w = S.A.find(o => o.team !== a.team && o.y > .5 && Math.hypot(o.x - s * RIMX, o.z) < 2.1); if (Math.hypot(a.x - s * RIMX, a.z) > 3.5) return;
      if (w && Math.random() < .5) { S.st[w.i][3]++; tell(S, 'block', w.i); drop(S, { x: s * (RIMX - .8), y: 1.6, z: 0 }, 4.5); } else score(S, i, 2, a.team, true);
    }
    else if (e[0] === 'p' && has) { const o = S.A[e[1] | 0]; if (o && o !== a && o.team === a.team) set(S, PASS, { x: a.x, y: a.y + 1.1, z: a.z, tg: o.i, by: i, last: a.team }); }
    else if (e[0] === 'j' && has) { const [o, d] = nearest(S, a, 1 - a.team); if (o && d < 2.1 && Math.random() < .4) knock(S, o.i, .7); }
    else if (e[0] === 'c' && owner(S) === a.team && !has) { S.call = i; S.callT = 2.5; }
    else if (e[0] === 't') {
      const o = holder(S); if (!o || o.team === a.team || gap(a, o) > 1.75 || o.dk) return; const p = (e[1] ? .4 : .28) * (o.spin > 0 ? .3 : 1) * (o.ch >= 0 ? .7 : 1); if (Math.random() > p) return;
      S.st[i][2]++; tell(S, 'steal', i, o.i); if (e[1]) { drop(S, o, 3, o.i); knock(S, o.i, .9); } else { take(S, i); knock(S, o.i, .4); }
    }
  }
  function host(S, dt) {
    const b = S.b; if (S.ph !== 'live') { if (S.ph === 'end') flight(S, dt); return; }
    if (S.cd > 0) { S.cd -= dt; if (S.cd <= 0) { S.cd = 0; set(S, LOOSE, { x: 0, y: 1.5, z: 0, vx: 0, vy: 9.5 + Math.random(), vz: 0, by: -1 }); tell(S, 'tip'); } return; }
    if (!S.ot) S.ck = Math.max(0, S.ck - (b.st === DEAD ? 0 : dt)); S.callT -= dt; if (S.callT <= 0) S.call = -1;
    const hit = flight(S, dt); if (hit === 'in') { score(S, b.by, b.pts, b.x > 0 ? 0 : 1, false); return; }
    if (S.ck <= 0 && !S.ot && b.st !== SHOT) { const inAir = holder(S) && holder(S).dk; if (!inAir) { if (S.sc[0] === S.sc[1]) { S.ot = 1; tell(S, 'ot'); } else return over(S); } }
    if (b.st === HELD) { const a = S.A[b.h]; b.x = a.x; b.y = a.y + 1; b.z = a.z; S.sk -= dt; if (S.sk <= 0 && !a.dk) { S.sk = 0; tell(S, 'late', a.i); turnover(S, 1 - a.team, .8); } }
    else if (b.st === SHOT || b.st === LOOSE) {
      if (b.st === SHOT && b.age < .42) for (const o of S.A) if (o.team !== teamOf(S, b.by) && !(b.seen >> o.i & 1) && o.y > .3 && Math.hypot(o.x - b.x, o.z - b.z) < 1.25 && b.y < o.y + 2.9) { b.seen |= 1 << o.i; if (Math.random() < .5) { S.st[o.i][3]++; tell(S, 'block', o.i); drop(S, { x: b.x, y: b.y - 1.2, z: b.z }, 4); return; } }
      if (b.st === SHOT && !(b.vy < 0 && b.y < RIMY - .3) || b.age < .1) return; let q = null, d = 1.05; for (const o of S.A) { if (o.stun > 0 || b.y > o.y + 2.35 || o.i === b.by && b.age < .5 && b.st === LOOSE) continue; const e = Math.hypot(o.x - b.x, o.z - b.z); if (e < d) { d = e; q = o; } }
      if (q) { if (b.last !== undefined && b.age > .2) S.st[q.i][1]++; take(S, q.i); }
    } else if (b.st === PASS) {
      const o = S.A[b.tg]; if (Math.hypot(o.x - b.x, o.z - b.z) < .7) { take(S, o.i); return; } if (b.age > 3) return take(S, o.i);
      if (!b.safe) for (const w of S.A) if (w.team !== o.team && w.stun <= 0 && !(b.seen >> w.i & 1) && b.age > .08 && Math.hypot(w.x - b.x, w.z - b.z) < .85 && b.y < w.y + 2.2) { b.seen |= 1 << w.i; if (Math.random() < .15) { S.st[w.i][2]++; tell(S, 'steal', w.i, b.by); take(S, w.i); return; } }
    } else if (b.st === DEAD && (b.wait -= dt) <= 0) {
      const rim = side(1 - b.to) * RIMX; let q = null, d = 99; for (const o of S.A) if (o.team === b.to && Math.abs(o.x - rim) + Math.abs(o.z) * .5 < d) { d = Math.abs(o.x - rim) + Math.abs(o.z) * .5; q = o; }
      S.sk = SHOT_CLOCK; set(S, PASS, { x: rim * .97, y: .8, z: 0, tg: q.i, safe: 1, by: -1, last: b.to });
    }
  }

  /* ---------- bots: they press the same buttons as people ---------- */
  function think(S, a, dt, t) {
    const L = LEVELS[S.lv] || LEVELS[1], m = a.ai, b = S.b, inp = { x: 0, z: 0, t: false, s: false, p: false }; if (S.cd > 0 || S.ph !== 'live') return inp;
    m.t = (m.t || 0) - dt; const tick = m.t <= 0; if (tick) m.t = .12 + Math.random() * .1; const go = (x, z, near = .25) => { const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d > near) { const k = Math.min(1, d / .8) / d; inp.x = dx * k; inp.z = dz * k; } return d; };
    const s = side(a.team), rx = s * RIMX, has = b.st === HELD && b.h === a.i, own = owner(S), k = a.i - a.team * S.n, d = Math.hypot(rx - a.x, a.z);
    if (has) {
      if (m.seq !== b.seq) { m.seq = b.seq; m.hold = L.wait + Math.random() * .3; m.side = Math.random() < .5 ? -1 : 1; m.rel = 0; } m.hold -= dt; if (a.dk) { inp.s = true; return inp; }
      const [w, e] = nearest(S, a, 1 - a.team); if (a.ch >= 0) { if (!m.rel) m.rel = SWEET + gauss() * L.err; inp.s = a.ch < m.rel; return inp; }
      const ahead = w && e < 2.6 && (w.x - a.x) * s > -.2; let tz = a.z * .4; if (ahead) { if (tick && Math.random() < .06) m.side *= -1; if (Math.abs(a.z) > 5.4) m.side = -Math.sign(a.z); tz = a.z + m.side * 3; } go(ahead && d > 3 ? a.x + s * 2.4 : rx, d < 3 ? 0 : tz, .1); inp.t = a.tb > .25 && (d > 7 || !ahead || d < 4.5);
      if (S.call >= 0 && S.call !== a.i && tick && m.hold < 0) { const o = S.A[S.call]; if (o && o.team === a.team) { inp.x = o.x - a.x; inp.z = o.z - a.z; inp.p = !a.pp; S.call = -1; return inp; } }
      if (tick && m.hold < 0) {
        const late = S.sk < 2.5 || S.ck < 1.5 && !S.ot; if (d < 3.6 && (e > 1 || Math.random() < .4) || late) inp.s = true; else if (d < 7.6 && d > 2 && e > 1.45 && Math.random() < (d > ARC ? .3 : .22)) inp.s = true;
        else if (S.n > 1 && Math.random() < (e < 1.6 ? .13 : .03)) { const q = mate(S, a, { x: 0, z: 0 }), o = S.A[q]; if (o && nearest(S, o, 1 - a.team)[1] > e * .9) { inp.x = o.x - a.x; inp.z = o.z - a.z; inp.p = !a.pp; } } else if (S.n === 1 && e < 1.8 && Math.random() < .12) inp.p = !a.pp;
      } return inp;
    }
    if (b.st === LOOSE || b.st === SHOT && b.age > .25) {
      const f = b.st === SHOT ? .5 : num((b.y - 1) / 6, 0, .5), x = num(b.st === SHOT ? (b.vx > 0 ? 1 : -1) * (RIMX - 1.4) : b.x + b.vx * f, -12, 12), z = num(b.z + b.vz * f, -6.5, 6.5), mine = S.A.filter(o => o.team === a.team && o.stun <= 0).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0] === a;
      if (mine) { const e = go(x, z, .1); inp.t = a.tb > .15 && e > 2; if (e < 1.1 && b.y > 2.3 && b.y < 3.9 && b.vy < 0) inp.s = !a.ps && Math.random() < .25; return inp; }
    }
    if (own === a.team) {
      const h = b.st === HELD ? b.h : b.tg, l = S.A.filter(o => o.team === a.team && o.i !== h), q = SPOTS[l.indexOf(a)] || SPOTS[0]; if (b.st === PASS && b.tg === a.i) { go(b.x, b.z, 1); inp.x *= .5; inp.z *= .5; return inp; }
      if (tick && !(m.cut > 0) && Math.random() < .02) m.cut = 1.3; m.cut -= dt; m.cut > 0 ? go(rx - s * 1.6, a.z * .3) : go(rx - s * (q[0] + Math.sin(t * .6 + a.i * 2) * .9), q[1] + Math.cos(t * .5 + a.i) * .9, .5); inp.t = a.tb > .5 && Math.abs(rx - a.x) > 9; return inp;
    }
    /* guard your own opponent, between them and the rim */
    const o = S.A[(1 - a.team) * S.n + k], h = holder(S), with0 = h === o, gx = side(o.team) * RIMX, dx = gx - o.x, dz = -o.z, e = Math.hypot(dx, dz) || 1, g = with0 ? 1.15 : Math.min(2.6, e * .35), pull = with0 ? 0 : .16; go(mix(o.x + dx / e * g + (with0 ? o.vx * .12 : 0), b.x, pull), mix(o.z + dz / e * g + (with0 ? o.vz * .12 : 0), b.z, pull), .2); inp.t = a.tb > .3 && gap(a, o) > 3.2;
    if (h && h.team !== a.team) { const near = gap(a, h); if (near < 2.3 && (h.dk && h.dk.t > .25 || h.ch > .42) && m.jump !== b.seq) { m.jump = b.seq; if (Math.random() < L.jump) inp.s = true; } if (tick && near < 1.6 && Math.random() < L.steal) { inp.p = !a.pp; if (Math.random() < .25) inp.t = true; } }
    if (b.st === SHOT && b.age < .12 && m.jump !== b.seq && gap(a, S.A[b.by] || a) < 1.8) { m.jump = b.seq; if (Math.random() < L.jump * .7) inp.s = true; } return inp;
  }
  return { HALF, WIDE, RIMX, RIMY, ARC, BALL, SWEET, METER, SHOT_CLOCK, HELD, SHOT, PASS, LOOSE, DEAD, WAIT, LEVELS, game, line, start, drive, flight, host, think, deed, set, holder, owner, fire, side, teamOf, num, turn, gap };
})();
if (typeof module !== 'undefined') module.exports = HoopSim;
