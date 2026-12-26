/* Street soccer in a cage: the rules, the ball, the keepers and the bots. Nothing here draws or talks to the network, so it also runs in Node.
   Team 0 attacks the goal at +x, team 1 the one at -x. Slots 0..n-1 are team 0, n..2n-1 team 1. Each side also has a keeper who plays alone.
   The ball never goes out: it bounces off the boards and the cage. Tricks, steals and passes off the wall fill a team's heat. With full heat
   its next hard shot is a power shot, which counts double. One page is in charge of a game and runs `host`. Every page runs `drive` for its
   own player, and `flight` and `keepers` */
'use strict';
const SoccerSim = (() => {
  const HALF = 13, WIDE = 7, GOAL = 1.75, HIGH = 2.1, BALL = .22, GRAV = 15, WALK = 5.6, RUN = 7.9, METER = .9, RED = .74, CREASE = 2.3, SLIDE = .5;
  const HELD = 0, FREE = 1, DEAD = 2, WAIT = 3; /* what the ball is doing. DEAD: in the net or in a keeper's hands */
  const num = (v, a, b) => Math.min(b, Math.max(a, Number.isFinite(+v) ? +v : 0)), mix = (a, b, t) => a + (b - a) * t, turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r3 = v => Math.round(v * 1000) / 1000;
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / .75;
  const side = team => team ? -1 : 1, teamOf = (S, i) => i < S.n ? 0 : 1;
  const LEVELS = [{ err: 1, steal: .02, trick: .02, speed: .84, wait: .5, keep: 3, save: -.14 }, { err: .6, steal: .05, trick: .05, speed: .93, wait: .3, keep: 4, save: 0 }, { err: .3, steal: .09, trick: .09, speed: 1, wait: .15, keep: 5, save: .08 }];
  /* where teammates without the ball go: distance out from the goal they attack, and across the pitch */
  const SPOTS = [[5, -4], [5.5, 4], [11, 0], [15, -3.5]];

  function actor(S, i) {
    const t = teamOf(S, i), k = i - t * S.n, s = side(t);
    return { i, team: t, x: -s * [2.2, 4.5, 4.5, 8, 8][k], y: 0, z: [0, -3.4, 3.4, -2, 2][k], vx: 0, vz: 0, ang: s * Math.PI / 2, on: true, ch: -1, sl: 0, hit: false, stun: 0, spin: 0, fl: 0, fk: 1, tb: 1, fast: false, cd: 0, ps: false, pp: false, pq: false, ai: {} };
  }
  const ball = () => ({ st: WAIT, seq: 0, h: -1, tg: -1, x: 0, y: BALL, z: 0, vx: 0, vy: 0, vz: 0, kind: 0, by: -1, age: 0, wait: 0, wall: 0, seen: 0, saved: 0 });
  /* kind of ball: 0 loose or a pass, 1 a shot, 2 a power shot */
  const game = o => ({ gid: '', ep: 1, k: 0, ph: 'set', n: 1, min: 2, lv: 1, R: [], A: [], sc: [0, 0], heat: [0, 0], kz: [0, 0], st: [], ck: 0, cd: 0, ot: 0, b: ball(), ev: [], es: 0, call: -1, callT: 0, now: 0, ...o });
  function line(S) { S.A = Array.from({ length: S.n * 2 }, (_, i) => actor(S, i)); S.kz = [0, 0]; S.b = Object.assign(ball(), { seq: S.b.seq + 1 }); }
  function start(S) { S.k++; S.ph = 'live'; S.sc = [0, 0]; S.heat = [0, 0]; S.st = S.R.map(() => [0, 0, 0]); S.ck = S.min * 60; S.cd = 3.2; S.ot = 0; S.call = -1; line(S); }
  const tell = (S, type, i = -1, v = 0) => { S.ev.push([++S.es, type, i, v]); if (S.ev.length > 6) S.ev.shift(); };
  const holder = S => S.b.st === HELD ? S.A[S.b.h] : null, owner = S => S.b.st === HELD ? teamOf(S, S.b.h) : S.b.st === FREE && S.b.tg >= 0 ? teamOf(S, S.b.tg) : -1;
  const nearest = (S, a, team) => { let q = null, d = 99; for (const o of S.A) if (o.team === team && o !== a) { const e = gap(a, o); if (e < d) { d = e; q = o; } } return [q, d]; };
  const keeperX = t => -side(t) * (HALF - .75), safe = a => a.spin > 0 || a.fl > 0;
  function warm(S, team, v) { const was = S.heat[team]; S.heat[team] = Math.min(1, was + v); if (was < 1 && S.heat[team] >= 1) tell(S, 'hot', -1, team); }

  /* ---------- kicks: worked out on the page of whoever kicks, then checked by the page in charge ---------- */
  /* a shot from where the ball is. ch: how long the button was held. z: where the player steers, -1..1 */
  function strike(S, a, ch, z, volley) {
    const b = S.b, s = side(a.team), x = volley ? b.x : a.x + Math.sin(a.ang) * .5, y = volley ? Math.max(BALL, b.y) : BALL, z0 = volley ? b.z : a.z + Math.cos(a.ang) * .5, d = Math.hypot(s * HALF - x, z0), v = volley ? 19 : 12 + 11 * num(ch / RED, 0, 1), red = ch > RED;
    const err = (a.err || .35) * (.25 + d * .045) * (volley ? 1.5 : 1), away = S.kz[1 - a.team] > 0 ? -1 : 1, tz = (Math.abs(z) > .3 ? Math.sign(z) : away) * (GOAL - .4) + gauss() * err, ty = (red ? 3.1 : volley ? .9 : .3 + 1.15 * num(ch / RED, 0, 1)) + gauss() * err * .35, t = d / v;
    return ['s', x, y, z0, (s * HALF - x) / t, (Math.max(.25, ty) - y + GRAV * t * t / 2) / t, (tz - z0) / t, volley ? 2 : ch > RED * .6 && !red ? 1 : 0].map(q => typeof q === 'number' ? r3(q) : q);
  }
  /* the teammate a pass goes to: the one the player is steering at, or the most open one */
  function mate(S, a, inp) {
    let q = -1, top = -99; const l = Math.hypot(inp.x, inp.z); for (const o of S.A) { if (o.team !== a.team || o === a) continue; const d = gap(a, o) || 1, open = Math.min(4, nearest(S, o, 1 - a.team)[1]); const v = l > .3 ? ((o.x - a.x) * inp.x + (o.z - a.z) * inp.z) / d / l * 6 + open * .3 - d * .05 : open - d * .06 + side(a.team) * (o.x - a.x) * .14; if (v > top) { top = v; q = o.i; } } return q;
  }
  const lane = (S, team, x0, z0, x1, z1) => { const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz || 1; let m = 9; for (const o of S.A) if (o.team !== team) { const k = num(((o.x - x0) * dx + (o.z - z0) * dz) / l, 0, 1); if (k > .08) m = Math.min(m, Math.hypot(o.x - x0 - dx * k, o.z - z0 - dz * k)); } return m; };
  /* speed of a ball that goes off the side wall at zw and reaches x, z */
  function bank(x0, z0, x, z, w) { const e = .8, zw = w * (WIDE - BALL), t = Math.abs(zw - z0) + Math.abs(z - zw) / e, dx = x - x0, l = Math.hypot(dx, t), v = num(l * 1.05 + 4, 9, 17); return [dx / l * v, w * t / l * v]; }
  /* a pass from x0, z0 to player o: straight, or off the wall when somebody stands in the way */
  function pass(S, team, x0, z0, o) {
    const d0 = Math.hypot(o.x - x0, o.z - z0), T = d0 / 13, x = num(o.x + o.vx * T, -HALF + 1, HALF - 1), z = num(o.z + o.vz * T, -WIDE + .6, WIDE - .6), dx = x - x0, dz = z - z0, d = Math.hypot(dx, dz) || 1;
    if (lane(S, team, x0, z0, x, z) < .9) { let w = 0, top = 1; for (const k of [-1, 1]) { const zw = k * (WIDE - BALL), a = Math.abs(zw - z0), c = Math.abs(z - zw) / .8, xm = x0 + dx * a / (a + c || 1), m = Math.min(lane(S, team, x0, z0, xm, zw), lane(S, team, xm, zw, x, z)); if (m > top) { top = m; w = k; } } if (w) return bank(x0, z0, x, z, w); }
    const v = num(d * 1.05 + 4, 8, 16); return [dx / d * v, dz / d * v];
  }
  /* puts a kick on the ball. Used by the page in charge, and by the kicker's own page until it hears back */
  function kicked(S, i, e) {
    const a = S.A[i], hot = e[0] === 's' && e[7] > 0 && S.heat[a.team] >= 1, k = hot ? 1.3 : 1;
    set(S, FREE, e[0] === 's' ? { x: e[1], y: e[2], z: e[3], vx: e[4] * k, vy: hot ? e[5] / k : e[5], vz: e[6] * k, kind: hot ? 2 : 1, by: i } : { x: num(a.x + Math.sin(a.ang) * .5, -HALF + BALL, HALF - BALL), y: BALL, z: num(a.z + Math.cos(a.ang) * .5, -WIDE + BALL, WIDE - BALL), vx: e[2], vy: 0, vz: e[3], tg: e[1], by: i }); if (hot) S.heat[a.team] = 0; return hot;
  }

  /* ---------- one player ---------- */
  /* moves one player by their buttons: x, z, t (sprint), s (shoot, or slide without the ball, held), p (pass or steal), q (trick). Deeds go to emit */
  function drive(S, a, inp, dt, emit, speed = 1) {
    a.cd -= dt; a.stun = Math.max(0, a.stun - dt); a.spin = Math.max(0, a.spin - dt); a.fl = Math.max(0, a.fl - dt); const s = side(a.team), b = S.b, has = b.st === HELD && b.h === a.i, play = S.ph === 'live' && S.cd <= 0; if (a.stun > 0 || !play) inp = { x: 0, z: 0 }; if (!has) { a.ch = -1; a.fl = 0; }
    const l = Math.hypot(inp.x, inp.z), k = l > 1 ? 1 / l : 1; a.fast = !!inp.t && l > .3 && a.tb > .02 && a.ch < 0; a.tb = num(a.tb + (a.fast ? -.3 : .2) * dt, 0, 1);
    if (a.sl > 0) { /* sliding: straight on, slower and slower */
      a.sl -= dt; const v = 10 * Math.max(.2, a.sl / SLIDE); a.vx = Math.sin(a.ang) * v; a.vz = Math.cos(a.ang) * v; const o = holder(S); if (!a.hit && o && o.team !== a.team && gap(a, o) < 1.3) { a.hit = true; emit(['t', 1]); } if (a.sl <= 0) { a.sl = 0; a.stun = Math.max(a.stun, .3); }
    } else {
      const v = (a.fast ? RUN : WALK) * speed * (has ? .92 : 1) * (a.ch >= 0 ? .6 : 1) * (a.spin > 0 ? 1.25 : a.fl > 0 ? 1.4 : 1), f = Math.min(1, dt * 10); let X = inp.x * k, Z = inp.z * k; if (a.fl > 0) { X = Math.sin(a.ang); Z = Math.cos(a.ang); } a.vx += (X * v - a.vx) * f; a.vz += (Z * v - a.vz) * f; if (l > .15 && a.fl <= 0) a.ang += turn(Math.atan2(inp.x, inp.z), a.ang) * Math.min(1, dt * 13);
    }
    if (play && a.stun <= 0 && a.sl <= 0) {
      if (has) {
        if (inp.s && !a.ps && a.ch < 0) a.ch = 0; else if (a.ch >= 0) { a.ch += dt; if (!inp.s || a.ch > METER) { const e = strike(S, a, a.ch, inp.z, false); a.ch = -1; a.cd = Math.max(a.cd, .3); emit(e); } }
        if (inp.p && !a.pp && b.h === a.i && b.st === HELD) { a.ch = -1; const q = S.n > 1 ? mate(S, a, inp) : -1; if (q >= 0) emit(['p', q, ...pass(S, a.team, a.x, a.z, S.A[q]).map(r3)]); else { const w = a.z + a.vz * .3 > 0 ? 1 : -1; emit(['p', a.i, ...bank(a.x, a.z, num(a.x + (l > .3 ? inp.x * k : s) * 5.5, -HALF + 2, HALF - 2), a.z * .5, w).map(r3)]); } }
        else if (inp.q && !a.pq && a.cd <= 0 && b.st === HELD) { const near = ahead(S, a); a.ch = -1; a.cd = 1.5; if (near) { a.fl = .55; a.fk = Math.random() < .5 ? 1 : 2; } else a.spin = .5; emit(['q', near ? a.fk : 0]); }
      } else if (inp.s && !a.ps && a.cd <= 0) {
        if (b.st === FREE && Math.hypot(b.x - a.x, b.z - a.z) < 1.35 && b.y < 2.3) { a.cd = .5; emit(strike(S, a, 0, inp.z, true)); } else { a.sl = SLIDE; a.hit = false; a.cd = 1.1; if (l > .3) a.ang = Math.atan2(inp.x, inp.z); }
      } else if (inp.p && !a.pp) { if (owner(S) === a.team) emit(['c']); else if (a.cd <= 0) { a.cd = .6; emit(['t', 0]); } }
    }
    a.ps = !!inp.s; a.pp = !!inp.p; a.pq = !!inp.q; a.x += a.vx * dt; a.z += a.vz * dt;
    if (a.fl <= 0) for (const o of S.A) if (o !== a && o.fl <= 0) { const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz); if (d < .8) { const w = d > .01 ? 1 / d : 0, m = (.8 - d) * .6; a.x += (w ? dx * w : 1) * m; a.z += dz * w * m; } }
    a.x = num(a.x, -HALF + .5, HALF - .5); a.z = num(a.z, -WIDE + .4, WIDE - .4); /* the half circles in front of the goals belong to the keepers */ const g = a.x < 0 ? -1 : 1, cx = a.x - g * HALF, d = Math.hypot(cx, a.z); if (d < CREASE) { const m = d > .01 ? CREASE / d : 0; a.x = m ? g * HALF + cx * m : g * (HALF - CREASE); a.z *= m || 1; }
  }
  /* is an opponent right in front of the player? */
  const ahead = (S, a) => S.A.some(o => { if (o.team === a.team) return false; const dx = o.x - a.x, dz = o.z - a.z, d = Math.hypot(dx, dz); return d < 2.4 && (dx * Math.sin(a.ang) + dz * Math.cos(a.ang)) / (d || 1) > .5; });

  /* ---------- the ball and the keepers: the same way on every page. Returns 'in', 'post', 'wall' or '' ---------- */
  function flight(S, dt) {
    const b = S.b; b.age += dt; if (b.st === HELD) { const a = S.A[b.h]; if (a) { b.x = num(a.x + Math.sin(a.ang) * .5, -HALF + BALL, HALF - BALL); b.z = num(a.z + Math.cos(a.ang) * .5, -WIDE + BALL, WIDE - BALL); b.y = BALL; } return ''; } if (b.st === WAIT) return '';
    if (b.st === DEAD) { if (b.net) { b.vy -= GRAV * dt; b.y = Math.max(BALL, b.y + b.vy * dt); b.x += b.vx * dt; const s = b.x < 0 ? -1 : 1; if (Math.abs(b.x) > HALF + .75) { b.x = s * (HALF + .75); b.vx = 0; } } return ''; }
    let out = ''; if (b.y <= BALL + .01 && Math.abs(b.vy) < .5) { const k = Math.exp(-.55 * dt); b.vx *= k; b.vz *= k; b.vy = 0; b.y = BALL; } else b.vy -= GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y < BALL) { b.y = BALL; b.vy = b.vy < -1.5 ? -b.vy * .55 : 0; } if (b.y > 5.5) { b.y = 5.5; b.vy = -Math.abs(b.vy) * .4; }
    const s = b.x < 0 ? -1 : 1, X = b.x * s, mouth = Math.abs(b.z) < GOAL && b.y < HIGH; if (X > HALF + .2 && mouth) return 'in';
    if (Math.abs(b.z) > WIDE - BALL) { const q = Math.sign(b.z); if (Math.abs(b.vz) > 3) out = 'wall'; b.z = q * (WIDE - BALL); b.vz = -q * Math.abs(b.vz) * .8; b.wall = 1; }
    if (X > HALF - BALL && !mouth) { if (Math.abs(b.vx) > 3) out = Math.abs(b.z) < GOAL + .35 && b.y < HIGH + .35 ? 'post' : 'wall'; b.x = s * (HALF - BALL); b.vx = -s * Math.abs(b.vx) * .7; } return out;
  }
  function keepers(S, dt) { const b = S.b, v = (LEVELS[S.lv] || LEVELS[1]).keep; for (const t of [0, 1]) { const g = -side(t), x = keeperX(t); let z = b.z * .32; if (b.st === FREE && b.vx * g > 4) { const e = (x - b.x) / b.vx; if (e > -.1 && e < 1.2) z = b.z + b.vz * e; } else if (Math.abs(b.x - g * HALF) < 7) z = b.z * .55; z = num(z, -GOAL + .2, GOAL - .2); S.kz[t] += num(z - S.kz[t], -v * dt, v * dt); } }

  /* ---------- the page in charge ---------- */
  function set(S, st, o) { Object.assign(S.b, { st, age: 0, h: -1, tg: -1, kind: 0, wall: 0, seen: 0, saved: 0, net: 0 }, o, { seq: S.b.seq + 1 }); }
  function take(S, i) { const b = S.b, team = teamOf(S, i); if (b.wall && b.st === FREE && b.tg === i && b.by >= 0 && b.by !== i) { warm(S, team, .16); tell(S, 'bank', b.by); } const from = b.st === FREE && b.by >= 0 && b.by !== i && teamOf(S, b.by) === team ? b.by : -1; set(S, HELD, { h: i, by: i, from }); S.call = -1; S.A[i].ch = -1; }
  function drop(S, a, pow, by) { const q = Math.random() * 6.283; set(S, FREE, { x: a.x, y: BALL + .1, z: a.z, vx: Math.cos(q) * pow, vy: 2.5, vz: Math.sin(q) * pow, by }); }
  const gather = (S, t) => set(S, DEAD, { x: keeperX(t), y: 1, z: S.kz[t], vx: 0, vy: 0, vz: 0, wait: .8, to: t });
  function score(S, team) {
    const b = S.b, own = b.by >= 0 && teamOf(S, b.by) !== team, i = own ? -1 : b.by, pts = b.kind === 2 && !own ? 2 : 1; S.sc[team] += pts; if (i >= 0) S.st[i][0] += pts; warm(S, team, .15); tell(S, b.kind === 2 ? 'power' : 'goal', i, team);
    set(S, DEAD, { net: 1, vx: b.vx * .15, vy: 0, vz: 0, wait: 2, to: 1 - team }); if (S.ot || S.ck <= 0 && S.sc[0] !== S.sc[1]) over(S);
  }
  function over(S) { S.ph = 'end'; S.ck = Math.max(0, S.ck); tell(S, 'end', -1, S.sc[0] > S.sc[1] ? 0 : 1); }
  function knock(S, i, secs) { const a = S.A[i]; a.stun = Math.max(a.stun, secs); a.ch = -1; a.sl = 0; tell(S, 'fall', i, secs); }
  /* something a player did. Everything is checked against the game, since it may come from another page */
  function deed(S, i, e) {
    const a = S.A[i], b = S.b, has = b.st === HELD && b.h === i; if (!a || !Array.isArray(e) || S.ph !== 'live' || S.cd > 0) return;
    if (e[0] === 's') {
      const volley = !has && b.st === FREE && Math.hypot(a.x - b.x, a.z - b.z) < 2.6; if (!has && !volley) return; const y = b.y, back = side(a.team) * Math.sin(a.ang) < -.2, o = volley ? { x: b.x, z: b.z } : a, v = [num(e[1], o.x - 1.5, o.x + 1.5), num(e[2], BALL, 2.6), num(e[3], o.z - 1.5, o.z + 1.5), ...e.slice(4, 7).map(q => num(q, -26, 26)), num(e[7], 0, 2)]; v[0] = num(v[0], -HALF + .3, HALF - .3); v[2] = num(v[2], -WIDE + .3, WIDE - .3);
      if (kicked(S, i, ['s', ...v])) tell(S, 'blast', i); else if (volley && y > .8) { warm(S, a.team, .12); tell(S, back ? 'bike' : 'volley', i); }
    } else if (e[0] === 'p' && has) { const o = S.A[e[1] | 0]; if (o && o.team === a.team && (o !== a || S.n === 1)) kicked(S, i, ['p', o.i, num(e[2], -18, 18), num(e[3], -18, 18)]); }
    else if (e[0] === 'q' && has) { const [o, d] = nearest(S, a, 1 - a.team), k = num(e[1], 0, 2) | 0; if (S.now < (a.next || 0)) return; a.next = S.now + 1.2; const beat = o && d < 2.6; warm(S, a.team, beat ? .24 : .05); if (beat) { S.st[i][2]++; tell(S, 'trick', i, k); if (Math.random() < (k ? .7 : .45)) knock(S, o.i, .65); } }
    else if (e[0] === 'c' && owner(S) === a.team && !has) { S.call = i; S.callT = 2; }
    else if (e[0] === 't') {
      const o = holder(S), slide = !!e[1]; if (!o || o.team === a.team || gap(a, o) > (slide ? 1.9 : 1.6)) return; if (Math.random() > (slide ? .72 : .36) * (safe(o) ? .2 : 1)) return;
      S.st[i][1]++; warm(S, a.team, .1); tell(S, 'steal', i, o.i); if (slide) { drop(S, S.b, 4, i); knock(S, o.i, .7); } else { take(S, i); knock(S, o.i, .3); }
    }
  }
  function host(S, dt) {
    const b = S.b; S.now += dt; if (S.ph !== 'live') { if (S.ph === 'end') flight(S, dt); return; } keepers(S, dt);
    if (S.cd > 0) { S.cd -= dt; if (S.cd <= 0) { S.cd = 0; set(S, FREE, { x: 0, y: 1.2, z: 0, vx: 0, vy: 6, vz: (Math.random() - .5) * 2, by: -1 }); tell(S, 'kick'); } return; }
    if (!S.ot) S.ck = Math.max(0, S.ck - (b.st === DEAD ? 0 : dt)); S.callT -= dt; if (S.callT <= 0) S.call = -1;
    const was = b.st; if (flight(S, dt) === 'in' && was === FREE) { score(S, b.x > 0 ? 0 : 1); return; }
    if (S.ck <= 0 && !S.ot && !(b.st === FREE && b.kind && b.age < 1.2)) { if (S.sc[0] === S.sc[1]) { S.ot = 1; tell(S, 'ot'); } else return over(S); }
    if (b.st === DEAD) {
      if (!b.net) { b.x = keeperX(b.to); b.z = S.kz[b.to]; } if ((b.wait -= dt) > 0) return; const t = b.to, x = -side(t) * (HALF - 1.3), z = S.kz[t]; let q = null, top = -99; for (const o of S.A) if (o.team === t) { const v = Math.min(5, nearest(S, o, 1 - t)[1]) - Math.hypot(o.x - x, o.z - z) * .25 + Math.random(); if (v > top) { top = v; q = o; } }
      const v = pass(S, t, x, z, q); set(S, FREE, { x, y: BALL, z, vx: v[0], vy: 0, vz: v[1], tg: q.i, by: -1 }); return;
    } if (b.st !== FREE) return;
    const v = Math.hypot(b.vx, b.vz); for (const t of [0, 1]) {
      const g = -side(t), X = b.x * g; if (X < HALF - CREASE) continue;
      if (b.vx * g > 2 && X > HALF - 1.05 && !(b.saved >> t & 1) && Math.abs(b.z) < GOAL + .3 && b.y < HIGH + .2) {
        b.saved |= 1 << t; const d = Math.abs(b.z - S.kz[t]), p = ((d < .55 ? .95 : d < 1.1 ? .74 : d < 1.7 ? .4 : .05) - Math.max(0, v - 13) * .015 + LEVELS[S.lv].save) * (b.kind === 2 ? .25 : 1); if (Math.random() < p) { tell(S, 'save', b.by, t); if (Math.random() < .5) gather(S, t); else set(S, FREE, { x: g * (HALF - 1.1), y: Math.max(.5, b.y), z: b.z, vx: -g * (4 + Math.random() * 5), vy: 3 + Math.random() * 2, vz: (Math.random() - .5) * 11, by: -1 }); return; }
      } else if (v < 5 && b.age > .3 && b.y < 2 && Math.hypot(b.x - g * HALF, b.z) < CREASE) return gather(S, t);
    }
    if (b.y > 1.25) return; let q = null, d = 9; for (const o of S.A) {
      if (o.stun > 0 || o.i === b.by && b.age < (b.tg === o.i ? .45 : .3)) continue; const e = Math.hypot(o.x - b.x, o.z - b.z), mine = b.by >= 0 && teamOf(S, b.by) === o.team; if (e > (b.tg === o.i ? 1.05 : .8) || e >= d) continue;
      if (b.kind && mine && b.age < .8) continue; if (v > 13 && !mine) { if (b.seen >> o.i & 1) continue; b.seen |= 1 << o.i; if (b.kind === 2) { knock(S, o.i, .9); continue; } if (Math.random() < .55) { tell(S, 'block', o.i); set(S, FREE, { vx: -b.vx * .3, vz: b.vz * .4 + (Math.random() - .5) * 6, vy: 3, by: o.i }); return; } continue; } d = e; q = o;
    } if (q) take(S, q.i);
  }

  /* ---------- bots: they press the same buttons as people ---------- */
  function think(S, a, dt, t) {
    const L = LEVELS[S.lv] || LEVELS[1], m = a.ai, b = S.b, inp = { x: 0, z: 0, t: false, s: false, p: false, q: false }; a.err = L.err; if (S.cd > 0 || S.ph !== 'live') return inp;
    m.t = (m.t || 0) - dt; const tick = m.t <= 0; if (tick) m.t = .12 + Math.random() * .1; const go = (x, z, near = .25) => { const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d > near) { const k = Math.min(1, d / .8) / d; inp.x = dx * k; inp.z = dz * k; } return d; };
    const s = side(a.team), gx = s * HALF, has = b.st === HELD && b.h === a.i, own = owner(S), d = Math.hypot(gx - a.x, a.z);
    if (has) {
      if (m.seq !== b.seq) { m.seq = b.seq; m.hold = L.wait + Math.random() * .4; m.side = Math.random() < .5 ? -1 : 1; m.rel = 0; } m.hold -= dt; const [w, e] = nearest(S, a, 1 - a.team);
      if (a.ch >= 0) { if (!m.rel) { m.rel = .3 + Math.random() * .3 + gauss() * L.err * .12; m.aim = Math.random() < .5 ? -1 : 1; } go(gx, 0); inp.z = m.aim; inp.s = a.ch < m.rel; return inp; }
      const front = w && e < 2.8 && (w.x - a.x) * s > -.2; if (tick && Math.random() < .05) m.side *= -1; if (Math.abs(a.z) > 5.2) m.side = -Math.sign(a.z); go(d < 4 ? gx - s * 5 : front ? a.x + s * 2 : gx, front ? a.z + m.side * 3 : a.z * .6, .1); inp.t = a.tb > .3 && !front;
      if (front && a.cd <= 0 && tick && Math.random() < L.trick * 4) { inp.q = !a.pq; return inp; }
      if (S.call >= 0 && S.call !== a.i && tick && m.hold < 0) { const o = S.A[S.call]; if (o && o.team === a.team) { inp.x = o.x - a.x; inp.z = o.z - a.z; inp.p = !a.pp; S.call = -1; return inp; } }
      if (tick && m.hold < 0) { const clear = lane(S, a.team, a.x, a.z, gx, 0) > .7; if (d < 5.5 || d < 9.5 && clear && Math.random() < .35) inp.s = true; else if (S.n > 1 && Math.random() < (e < 1.8 ? .3 : .06)) { const q = mate(S, a, { x: 0, z: 0 }), o = S.A[q]; if (o) { inp.x = o.x - a.x; inp.z = o.z - a.z; inp.p = !a.pp; } } else if (S.n === 1 && front && Math.random() < .1) inp.p = !a.pp; }
      return inp;
    }
    if (b.st === FREE) {
      if (b.tg === a.i || b.tg < 0 || teamOf(S, b.tg) !== a.team) { const f = num(Math.hypot(b.x - a.x, b.z - a.z) / 9, 0, .7), x = num(b.x + b.vx * f, -HALF + 1, HALF - 1), z = num(b.z + b.vz * f, -WIDE + .6, WIDE - .6), mine = b.tg === a.i || S.A.filter(o => o.team === a.team && o.stun <= 0).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0] === a; if (mine) { const e = go(x, z, .1); inp.t = a.tb > .15 && e > 2; if (d < 8 && Math.hypot(b.x - a.x, b.z - a.z) < 1.2 && tick && Math.random() < .25) inp.s = !a.ps; return inp; } }
    }
    const l = S.A.filter(o => o.team === a.team && o.i !== (b.st === HELD ? b.h : -1)), k = l.indexOf(a);
    if (own === a.team) { const q = SPOTS[k] || SPOTS[2]; go(gx - s * (q[0] + Math.sin(t * .7 + a.i * 2) * 1.6), q[1] + Math.cos(t * .5 + a.i) * 1.3, .5); inp.t = a.tb > .5 && Math.abs(gx - a.x) > 14; return inp; }
    /* the closest goes for the ball, the others stand between their opponent and the goal */
    const h = holder(S), first = h && [...l].sort((p, q) => gap(p, h) - gap(q, h))[0] === a; if (first) {
      const hx = -gx - h.x, l2 = Math.hypot(hx, h.z) || 1; go(h.x + hx / l2 * .7 + h.vx * .1, h.z - h.z / l2 * .7 + h.vz * .1, .1); const e = gap(a, h); inp.t = a.tb > .3 && e > 2.5; if (tick && !safe(h) && e < 1.5 && Math.random() < L.steal * 2) inp.p = !a.pp; else if (tick && e < 2.2 && e > 1.2 && Math.random() < L.steal * .5) inp.s = !a.ps; return inp;
    }
    const o = S.A[(1 - a.team) * S.n + a.i - a.team * S.n], ex = -gx - o.x, el = Math.hypot(ex, o.z) || 1, g = Math.min(2.4, el * .35); go(mix(o.x + ex / el * g, b.x, .15), mix(o.z - o.z / el * g, b.z, .15), .3); inp.t = a.tb > .4 && gap(a, o) > 4; return inp;
  }
  return { strike, HALF, WIDE, GOAL, HIGH, BALL, METER, RED, CREASE, HELD, FREE, DEAD, WAIT, LEVELS, game, line, start, drive, flight, keepers, keeperX, host, think, deed, kicked, set, take, holder, owner, side, teamOf, num, turn, gap };
})();
if (typeof module !== 'undefined') module.exports = SoccerSim;
