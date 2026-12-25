/* Two sports minigames, added to GAMES after trivia.js. New games go at the end of that list, never in the middle:
   a match shares a game's place in it. They borrow the court, the pitch, the ball and the keepers of the hub's own
   basketball and street soccer (hoops.js, soccer.js, soccer-sim.js), whose rules stay as they are. */
'use strict';
{
  const wave = a => Math.atan2(Math.sin(a), Math.cos(a)), bell = r => (r() + r() + r() - 1.5) / .75;
  const count = (s, one) => { const n = Math.floor(s + .0005); return n + ' ' + one + (n === 1 ? '' : 's'); };
  /* a score is a whole number, plus up to .5 for getting there early. So whoever reached a number first wins a tie */
  const first = (n, t, dur) => n + .5 * (1 - clamp(t / dur, 0, 1));
  const mine = a => a.me || a.bot && G.host;
  /* the bar that fills while the button is held: v and top in the same unit, green from a to b */
  function meter(c, x, y, h, v, top, a, b, red) {
    const w = 18, at = q => y + h - q / top * h; c.fillStyle = UI.dark; c.fillRect(x - 3, y - 3, w + 6, h + 6); c.fillStyle = '#3a4349'; c.fillRect(x, y, w, h);
    c.fillStyle = UI.go; c.fillRect(x, at(b), w, at(a) - at(b)); if (red) { c.fillStyle = UI.out; c.fillRect(x, y, w, at(b) - y); } c.fillStyle = '#fff'; c.fillRect(x - 5, at(Math.min(v, top)) - 2, w + 10, 4);
  }
  /* short messages under the score row, newest on top */
  const pop = (S, t, s, col) => { S.pops = [{ s, col, t }, ...(S.pops || [])].slice(0, 3); };
  const pops = (c, t, S, W) => (S.pops || []).filter(p => t - p.t < 1.8 && t >= p.t).forEach((p, i) => { c.globalAlpha = clamp((1.8 - (t - p.t)) * 3, 0, 1) * (i ? .7 : 1); fitTxt(c, p.s, W / 2, S.top + 24 + i * 32, i ? 20 : W < 600 ? 26 : 34, W - 40, p.col, UI.dark); c.globalAlpha = 1; });

  /* ---------------- three point shootout ---------------- */
  const PLAY = 60, FLY = 1.05, FULL = 1.15, GREEN = .055, RIM = 3.1, SPOT = 7.35;
  GAMES.push({
    id: 'three', name: 'Three point shootout', kind: '3D', dur: PLAY + FLY + .05, clock: PLAY, act: 'Shoot', still: 1,
    how: 'Everyone shoots at once for one minute. Most threes wins.', keys: 'Hold to aim, let go in the green',
    /* th = shots taken * 2 + 1 if the last one goes in. Every page draws a rival's ball from that. The rim is at 0, 0 */
    start(S) {
      const r = rng(S.seed), sweet = [...Array(120)].map(() => .5 + r() * .42); S.sweet = k => sweet[k % 120]; /* the green moves after each shot, in the same way for everybody */
      S.b = []; S.ground = () => true;
      S.scan = t => {
        for (const a of S.A) { const n = a.th >> 1; if (a.lc === undefined || n < a.lc) a.lc = n; if (n > a.lc) { a.lc = n; const q = rng(n * 77 + a.i * 13 + 5); S.b.push({ a, t, good: a.th & 1, q: q() * TAU, d: .42 + q() * .2, h: q() }); } }
        for (const b of S.b) if (!b.hit && t - b.t > FLY) { b.hit = 1; b.a.run = b.good ? (b.a.run || 0) + 1 : 0; const near = b.a === (S.me || S.eye); if (b.good) { S.net = t; if (near) { Snd.coin(3); Bits.burst(0, RIM, 0, 12, [COLORS[b.a.c][1], '#ffffff', SUN], 4); if (b.a.run === 3) { pop(S, t, 'On fire', SUN); Snd.land(4); } } } else if (near) Snd.bump(4); }
        S.b = S.b.filter(b => t - b.t < FLY + 1);
      };
    },
    spawn(a, i, n) { const g = (i - (n - 1) / 2) * Math.min(.34, 2.44 / Math.max(1, n - 1)); a.x = Math.sin(g) * SPOT; a.z = Math.cos(g) * SPOT; a.ang = Math.atan2(-a.x, -a.z); a.on = true; a.ch = -1; a.th = 0; a.cool = 0; a.want = 0; a.pend = []; },
    step(a, inp, dt, t, S) {
      a.cool -= dt; a.want = inp.p ? .25 : a.want - dt; if (!a.on) { a.vy -= 20 * dt; a.y += a.vy * dt; if (a.y <= 0) { a.y = a.vy = 0; a.on = true; } }
      for (const p of a.pend) if (!p.done && t >= p.t) { p.done = 1; a.score = first(Math.floor(a.score) + 1, t, S.def.dur); } if (a.pend.length > 6) a.pend.shift();
      if (t >= PLAY) { a.ch = -1; return; }
      if (a.ch < 0) { if (a.want > 0 && a.cool <= 0) { a.ch = 0; a.want = 0; } return; }
      a.ch += dt; if (inp.a && a.ch < FULL) return; const ch = a.ch; a.ch = -1; if (ch < .12) return; /* only a touch: keep the ball */
      const k = a.th >> 1, e = ch - S.sweet(k), off = Math.abs(e), good = off <= GREEN || off < GREEN + .1 && a.r() < .45 * (1 - (off - GREEN) / .1) ? 1 : 0;
      a.th = (k + 1) * 2 + good; a.cool = .5; a.vy = 4.5; a.on = false; if (good) a.pend.push({ t: t + FLY }); if (a.me) { Snd.dash(); a.say = [t, off <= GREEN ? 'Perfect' : e < 0 ? 'Too early' : 'Too late', off <= GREEN ? UI.go : off < GREEN + .1 ? SUN : UI.out]; }
    },
    ai(a, t, S) {
      if (a.ch < 0) { if (a.cool > 0) { a.at = 0; return {}; } if (!a.at) a.at = t + .12 + (1 - a.sk) * .6 + a.r() * .35; if (t < a.at) return {}; a.at = 0; a.rel = Math.max(.2, S.sweet(a.th >> 1) + bell(a.r) * (.165 - a.sk * .1)); return { p: 1, a: 1 }; }
      return { a: a.ch < a.rel ? 1 : 0 };
    },
    actor(a, tm, S) { const fire = a.run >= 3, up = a.ch >= 0 || a.y > .05; drawChar(a.x, a.y, a.z, a.ang, a.c, a.h, tm + a.i, { id: a, run: 0, air: up }, .92); Gfx.draw('ring', T(a.x, .13, a.z, a.me ? 1.5 : 1.15, .25, a.me ? 1.5 : 1.15), COLORS[a.c][1], a.me ? .9 : .35); if (fire) for (let i = 0; i < 3; i++) Gfx.glow('ball', T(a.x, a.y + .7 + i * .35 + Math.sin(tm * 9 + i) * .1, a.z, 1.7 - i * .35), i ? '#ff7a30' : SUN, .22); if (!mine(a) || a.cool <= .2) { const s = Math.sin(a.ang), c = Math.cos(a.ang); Hoops.orb(a.x + s * (up ? .25 : .5) - c * (up ? 0 : .4), up ? a.y + 2.1 : .95, a.z + c * (up ? .25 : .5) + s * (up ? 0 : .4), 0); } },
    draw(t, S) {
      S.scan(t); sky('#0d141f', '#35405c'); const f = S.me || S.eye || S.A[0], tall = Gfx.w < Gfx.h, l = Math.hypot(f.x, f.z), u = [f.x / l, f.z / l], b = tall ? 6 : 5.2;
      Object.assign(Gfx.cam, { eye: [f.x + u[0] * b - u[1] * .9, 3.7, f.z + u[1] * b + u[0] * .9], at: [u[0] * 2.6, 2, u[1] * 2.6], need: tall ? 2.7 : 4, base: .8, oy: Gfx.h < 480 ? -.16 : -.06 }); scenery(t, S.seed); Hoops.stage(t - (S.net ?? -9));
      for (const b of S.b) {
        const v = (t - b.t) / FLY, x0 = b.a.x * .95, z0 = b.a.z * .95, y0 = 2.6, tx = b.good ? 0 : Math.cos(b.q) * b.d, tz = b.good ? 0 : Math.sin(b.q) * b.d; let x, y, z; if (v < 1) { x = lerp(x0, tx, v); z = lerp(z0, tz, v); y = lerp(y0, RIM, v) + 4 * 2.1 * v * (1 - v); }
        else { const w = t - b.t - FLY, k = b.good ? 0 : 1.6 + b.h * 2.4; x = tx + Math.cos(b.q) * k * w; z = tz + Math.max(-.2, Math.sin(b.q)) * k * w; y = RIM + (b.good ? -3 : 3 + b.h * 1.5) * w - 8 * w * w; if (y < .27) y = .27 + Math.abs(Math.sin(w * 9)) * .2; }
        const own = b.a === f; Hoops.orb(x, y, z, t * 6, own ? '#e8752a' : shade(COLORS[b.a.c][1], -.1)); if (own && b.a.run >= 3 && v < 1) Gfx.glow('ball', T(x, y, z, 1.1), SUN, .5);
      }
    },
    over(c, t, S, W, H) {
      pops(c, t, S, W); const a = S.me; if (!a) return; if (t >= PLAY) { txt(c, 'Time!', W / 2, H * .4, 80, SUN, 1); return; }
      const q = Gfx.project(a.x, 1.2, a.z), h = Math.min(190, H * .32), k = S.sweet(a.th >> 1), x = clamp(q[0] + Math.min(120, W * .2), 20, W - 44), y = clamp(q[1] - h * .7, S.top + 20, H - h - (touch ? 160 : 30)); if (a.cool <= 0 || a.ch >= 0) meter(c, x, y, h, Math.max(0, a.ch), FULL, k - GREEN, k + GREEN);
      if (a.say && t - a.say[0] < .8) txt(c, a.say[1], x + 9, y - 22, 22, a.say[2], 1); if (PLAY - t < 5) txt(c, Math.ceil(PLAY - t), W / 2, H * .3, 60, SUN, 1);
    },
    fmt: s => count(s, 'three')
  });

  /* ---------------- everyone for themselves street soccer ---------------- */
  /* The host runs the balls and the keepers and counts the goals; give and take carry them to the other pages (see pub in main.js).
     A player's own page moves them and tells the host about kicks and slides in `cl`: [number, 's', ball, x, y, z, vx, vy, vz] or [number, 't'] */
  const DUR = 60, HOLD = 6, SLIDE = .34, F = ['st', 'seq', 'h', 'by', 'x', 'y', 'z', 'vx', 'vy', 'vz', 'net'], H1 = 1 / 120;
  const num = (v, a, b) => clamp(Number.isFinite(+v) ? +v : 0, a, b), owned = (S, a) => S.bl.find(b => b.st === SoccerSim.HELD && b.h === a.i);
  GAMES.push({
    id: 'street', name: 'Street soccer', kind: '3D', dur: DUR, act: 'Shoot', wait: 1,
    how: 'No teams. Score in either goal. Most goals in one minute wins.', keys: 'Move, hold to shoot, press to slide',
    start(S) {
      const K = SoccerSim, n = Math.max(1, S.A.length >> 1), L = [{ keep: 2.6, save: -.26 }, { keep: 3, save: -.2 }, { keep: 3.5, save: -.14 }][G.g.cf.sk] || { keep: 3, save: -.2 }; /* these keepers are easier than the hub's, so that a minute has goals in it */ S.ground = () => true; S.kz = [0, 0]; S.sc = S.A.map(() => 0); S.was = S.A.map(() => 0); S.sv = [0, 0]; S.dive = [[0, -9], [0, -9]]; S.lu = S.A.map(() => -9); S.dn = S.A.map(() => 0); S.cx = 0;
      /* one ball for every two players */
      S.bl = Array.from({ length: n }, (_, i) => ({ st: K.FREE, seq: 0, h: -1, by: -1, x: 0, y: K.BALL, z: (i - (n - 1) / 2) * 2.4, vx: 0, vy: 0, vz: 0, net: 0, age: 9, wait: 0, seen: 0, saved: 0, lock: 0 }));
      const set = (b, st, o) => { Object.assign(b, { st, h: -1, by: -1, net: 0, age: 0, seen: 0, saved: 0, wait: 0 }, o); b.seq++; }, free = (b, o) => set(b, K.FREE, o);
      const hurt = (a, s) => { if (mine(a)) { a.stun = Math.max(a.stun || 0, s); a.ch = -1; if (a.me) { Snd.hit(); buzz(70); } } };
      const loose = (b, pow) => { const q = Math.random() * TAU; free(b, { by: b.h, vx: Math.cos(q) * pow, vy: 2.5, vz: Math.sin(q) * pow }); };
      S.kick = (b, i, e) => { const [x, y, z, vx, vy, vz] = e; free(b, { by: i, x: num(x, .3 - K.HALF, K.HALF - .3), y: num(y, K.BALL, 2.6), z: num(z, .3 - K.WIDE, K.WIDE - .3), vx: num(vx, -26, 26), vy: num(vy, -26, 26), vz: num(vz, -26, 26) }); };
      S.deed = (i, e, t) => { if (e[0] === 't') S.lu[i] = t; else if (e[0] === 's') { const b = S.bl[e[1]], a = S.A[i]; if (b && b.st === K.HELD && b.h === i && Math.hypot(num(e[2], -20, 20) - a.x, num(e[4], -20, 20) - a.z) < 3) S.kick(b, i, e.slice(2)); } };
      const keepers = dt => { for (const k of [0, 1]) {
        const g = k ? 1 : -1, X = g * (K.HALF - .75); let z = 0, best = 99; for (const b of S.bl) { if (b.st === K.DEAD) continue; const d = Math.abs(X - b.x), to = b.st === K.FREE && b.vx * g > 4 ? d / Math.abs(b.vx) : 9, v = to < 1.2 ? to : 2 + d; if (v < best) { best = v; z = to < 1.2 ? b.z + b.vz * to : b.z * (d < 7 ? .55 : .32); } }
        S.kz[k] += clamp(clamp(z, .2 - K.GOAL, K.GOAL - .2) - S.kz[k], -L.keep * dt, L.keep * dt);
      } };
      /* the keeper on side g stops it, throws it out, or lets it by */
      const guard = b => {
        const g = b.x < 0 ? -1 : 1, k = g > 0 ? 1 : 0, X = b.x * g, v = Math.hypot(b.vx, b.vz); if (X < K.HALF - K.CREASE) return;
        if (b.vx * g > 2 && X > K.HALF - 1.05 && !b.saved && Math.abs(b.z) < K.GOAL + .3 && b.y < K.HIGH + .2) { b.saved = 1; const d = Math.abs(b.z - S.kz[k]), p = (d < .55 ? .92 : d < 1.1 ? .66 : d < 1.7 ? .32 : .04) - Math.max(0, v - 13) * .015 + L.save; if (Math.random() < p) { S.sv[k]++; free(b, { x: g * (K.HALF - 1.1), y: Math.max(.5, b.y), vx: -g * (4 + Math.random() * 6), vy: 3 + Math.random() * 2, vz: (Math.random() - .5) * 11 }); } }
        else if (v < 5 && b.age > .4 && b.y < 2 && Math.hypot(b.x - g * K.HALF, b.z) < K.CREASE) { S.sv[k]++; free(b, { x: g * (K.HALF - 1.2), z: S.kz[k], vx: -g * (8 + Math.random() * 4), vz: (Math.random() - .5) * 9 }); }
      };
      const pick = b => {
        if (b.y > 1.25) return; const v = Math.hypot(b.vx, b.vz); let q = null, d = .85; for (const a of S.A) { if (a.done || a.stun > 0 || a.i === b.by && b.age < .4 || owned(S, a)) continue; const e = Math.hypot(a.x - b.x, a.z - b.z); if (e >= d) continue; if (v > 12) { if (a.i !== b.by && !(b.seen >> a.i & 1)) { b.seen |= 1 << a.i; if (Math.random() < .4) { b.vx *= -.3; b.vz = b.vz * .4 + (Math.random() - .5) * 6; b.vy = 3; b.seq++; b.by = -1; return; } } continue; } d = e; q = a; }
        if (q) set(b, K.HELD, { h: q.i, by: q.i });
      };
      const tick = (dt, t) => {
        if (G.host) { if (!S.boss) { S.boss = 1; S.A.forEach((a, i) => { const l = a.raw && a.raw[10]; if (Array.isArray(l)) for (const e of l) if (Array.isArray(e)) S.dn[i] = Math.max(S.dn[i], num(e[0], 0, 1e9)); }); }
          for (const a of S.A) if (!mine(a) && a.raw && Array.isArray(a.raw[10])) for (const e of a.raw[10].slice(0, 4)) if (Array.isArray(e) && e[0] > S.dn[a.i]) { S.dn[a.i] = +e[0]; S.deed(a.i, e.slice(1), t); }
          keepers(dt); for (const a of S.A) if (t - S.lu[a.i] < SLIDE) for (const b of S.bl) { if (b.st !== K.HELD || b.h === a.i || b.age < .5) continue; const o = S.A[b.h]; if (Math.hypot(o.x - a.x, o.z - a.z) > 1.3) continue; S.lu[a.i] = -9; if (owned(S, a)) loose(b, 4); else set(b, K.HELD, { h: a.i, by: a.i }); hurt(o, .55); break; }
        } else S.boss = 0;
        for (const b of S.bl) {
          const was = b.st, hit = K.flight({ b, A: S.A }, dt);
          if (hit === 'in' && was === K.FREE) { if (G.host && b.by >= 0) S.sc[b.by] = Math.round(first(Math.floor(S.sc[b.by]) + 1, t, DUR) * 1000) / 1000; b.st = K.DEAD; b.net = 1; b.vx *= .15; b.vz = 0; b.age = 0; if (G.host) { b.seq++; b.wait = 1.1; } continue; }
          if (!G.host) continue; if (b.st === K.DEAD) { if ((b.wait -= dt) <= 0) free(b, { x: (Math.random() - .5) * 5, y: 4, z: (Math.random() - .5) * 8, vx: 0, vy: 0, vz: 0 }); } else if (b.st === K.HELD) { const a = S.A[b.h]; if (!a || a.done) loose(b, 2); else if (b.age > HOLD && !(a.ch >= 0)) loose(b, 6); } else { guard(b); pick(b); }
        }
      };
      /* moves the balls on to time t. A page with a player does it as it goes, a watcher's page when it draws */
      S.go = t => { if (S.bt === undefined || t - S.bt > 1.5) S.bt = t; while (S.bt + H1 <= t + 1e-6) { S.bt += H1; tick(H1, S.bt); } S.A.forEach((a, i) => { a.score = S.sc[i]; }); };
      S.hurt = hurt;
    },
    spawn(a, i, n) { const g = i / n * TAU + (n === 2 ? 0 : .3); a.x = Math.cos(g) * 7.5; a.z = Math.sin(g) * 4.6; a.ang = Math.atan2(-a.x, -a.z); a.on = true; a.ch = -1; a.sl = 0; a.cd = 0; a.no = 0; if (a.me) a.cl = []; },
    /* what the host adds to its messages, and what the others make of it */
    give: S => [S.bl.map(b => F.map(k => r2(b[k]))), S.kz.map(r2), S.sc, S.sv],
    take(S, q) {
      if (!Array.isArray(q) || !Array.isArray(q[0]) || q === S.last) return; S.last = q; const K = SoccerSim, now = performance.now();
      S.bl.forEach((b, i) => {
        const v = q[0][i]; if (!Array.isArray(v) || v.length < F.length) return; const o = {}; F.forEach((k, j) => { o[k] = num(v[j], -1e6, 1e6); }); if (o.st === K.HELD && !S.A[o.h]) return; const me = S.me ? S.me.i : -1;
        if (b.lock > now && o.seq <= b.from) return; /* our kick is still on its way to the host */
        if (o.seq !== b.seq || o.st !== b.st) { if (b.st === K.HELD && b.h === me && o.st === K.HELD && o.h !== me && S.me) S.hurt(S.me, .55); const own = b.lock > now && o.st === K.FREE && o.by === me; b.lock = 0; if (own) { b.seq = o.seq; return; } Object.assign(b, o, { age: 0 }); } else if (b.st === K.FREE) for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) b[k] += (o[k] - b[k]) * .3;
      });
      if (Array.isArray(q[1])) S.kz = [0, 1].map(k => num(q[1][k], -K.GOAL, K.GOAL)); if (Array.isArray(q[2])) { S.sc = S.A.map((_, i) => num(q[2][i], 0, 999)); if (!S.heard) { S.heard = 1; S.was = [...S.sc]; } } if (Array.isArray(q[3])) S.sv = [0, 1].map(k => num(q[3][k], 0, 1e6));
    },
    step(a, inp, dt, t, S) {
      const K = SoccerSim; S.go(t); a.cd -= dt; a.sl = Math.max(0, (a.sl || 0) - dt); const b = owned(S, a); if (!b) a.ch = -1; if (a.stun > 0) a.sl = 0;
      const tell = e => { if (G.host) return S.deed(a.i, e, t); a.no = Math.max(a.no + 1, Math.floor(t * 100)); a.cl = [...(a.cl || []), [a.no, ...e.map(v => typeof v === 'number' ? r2(v) : v)]].slice(-3); };
      if (a.sl > 0) { a.vx = Math.sin(a.ang) * 10; a.vz = Math.cos(a.ang) * 10; a.x += a.vx * dt; a.z += a.vz * dt; } else walk(a, { x: inp.x || 0, z: inp.z || 0 }, dt, t, S, b ? a.ch >= 0 ? 3.6 : 5.5 : 6.3);
      a.x = clamp(a.x, .5 - K.HALF, K.HALF - .5); a.z = clamp(a.z, .4 - K.WIDE, K.WIDE - .4); { const g = a.x < 0 ? -1 : 1, x = a.x - g * K.HALF, d = Math.hypot(x, a.z); if (d < K.CREASE) { const m = d > .01 ? K.CREASE / d : 0; a.x = m ? g * K.HALF + x * m : g * (K.HALF - K.CREASE); a.z *= m || 1; } } /* the keepers' half circles */
      if (a.stun > 0) return; if (!b) { if (inp.p && a.cd <= 0) { a.sl = SLIDE; a.cd = 1; if (Math.hypot(inp.x, inp.z) > .3) a.ang = Math.atan2(inp.x, inp.z); if (a.me) Snd.dash(); tell(['t']); } return; }
      if (a.ch < 0) { if (inp.p) a.ch = 0; else return; } a.ch += dt; if (inp.a && a.ch < K.METER) return;
      const s = Math.sin(a.ang), side = Math.abs(s) > .3 ? Math.sign(s) : a.x < 0 ? -1 : 1, e = K.strike({ b, kz: S.kz }, { team: side > 0 ? 0 : 1, x: a.x, z: a.z, ang: a.ang, err: a.bot ? 1.1 - a.sk * .8 : .3 }, a.ch, inp.z || 0, false), i = S.bl.indexOf(b); a.ch = -1; a.cd = .3; if (a.me) Snd.bump(7);
      tell(['s', i, ...e.slice(1, 7)]); if (!G.host) { b.from = b.seq; S.kick(b, a.i, e.slice(1, 7)); b.lock = performance.now() + 900; }
    },
    /* the balls of a page that has no player of its own are moved here. The host's word on the score is final */
    ended(S) { S.A.forEach((a, i) => { a.score = S.sc[i]; }); return false; },
    ai(a, t, S) {
      const K = SoccerSim, b = owned(S, a), see = .32 - a.sk * .2;
      if (b) {
        if (a.bq !== b.seq) { a.bq = b.seq; a.gs = a.x < 0 ? -1 : 1; if (Math.abs(a.x) < 4 && a.r() < .5) a.gs = -a.gs; a.gz = (a.r() - .5) * 7; a.rd = 5 + a.r() * 3; a.rel = .3 + a.r() * .38 + (a.r() < .2 * (1 - a.sk) ? .25 : 0); a.zz = a.r() < .5 ? -1 : 1; a.late = 1.2 + (1 - a.sk) * 1.4 + a.r(); a.got = t; }
        const gx = a.gs * K.HALF, d = Math.hypot(gx - a.x, a.z); if (a.ch >= 0) return { x: a.gs * .6, z: a.zz * .5, a: a.ch < a.rel ? 1 : 0 }; const m = toward(a, gx - a.gs * 4, a.gz * .6, .2); for (const o of others(S, a)) { const q = Math.hypot(o.x - a.x, o.z - a.z); if (q < 2.2 && (o.x - a.x) * a.gs > -.5) m.z += (a.z >= o.z ? 1 : -1) * .8; }
        if (d < a.rd || t - a.got > a.late + 1.5) { m.x = a.gs; m.p = 1; m.a = 1; } return m;
      }
      if (!(a.nx > t)) { /* the nearest loose ball, or else somebody to rob. Few go for the same one */
        a.nx = t + see + a.r() * .15; let top = 1e9; a.go = null; for (const q of S.bl) { if (q.st === K.DEAD) continue; const o = q.st === K.HELD ? S.A[q.h] : null, x = o ? o.x : q.x + q.vx * .35, z = o ? o.z : q.z + q.vz * .35, d = Math.hypot(x - a.x, z - a.z) + crowd(S, a, x, z, 2) * 1.3 + (o ? 1.5 : 0) + a.r() * (1.5 - a.sk); if (d < top) { top = d; a.go = q; } }
      }
      const q = a.go; if (!q) return toward(a, a.i % 3 * 3 - 3, 0); const o = q.st === K.HELD ? S.A[q.h] : null, x = o ? o.x + o.vx * .15 : q.x + q.vx * .3, z = o ? o.z + o.vz * .15 : q.z + q.vz * .3, m = toward(a, clamp(x, -12, 12), clamp(z, -6.4, 6.4), .1), k = .78 + a.sk * .22; m.x *= k; m.z *= k;
      if (o && a.cd <= 0 && Math.hypot(o.x - a.x, o.z - a.z) < 2.1 && a.r() < .012 + a.sk * .05) m.p = 1; return m;
    },
    actor(a, tm, S) {
      const sp = Math.hypot(a.vx, a.vz), slide = a.sl > 0 || !mine(a) && sp > 8.5, down = a.stun > .12 && !slide; drawChar(a.x, a.y + (slide || down ? .28 : 0), a.z, a.ang, a.c, a.h, tm + a.i, { id: a, run: slide || down ? 0 : Math.min(1, sp / 5), tilt: slide || down ? -1.1 : 0, sad: down }, .92);
      Gfx.draw('ring', T(a.x, .13, a.z, a.me ? 1.5 : 1.15, .25, a.me ? 1.5 : 1.15), COLORS[a.c][1], a.me ? .9 : .4);
    },
    draw(t, S) {
      const K = SoccerSim; if (!S.A.some(mine)) S.go(t); sky('#0d1a1c', '#2f5a52'); const f = S.me || S.eye || S.A[0], tall = Gfx.w < Gfx.h * .95, b = owned(S, f) ? f.x + Math.sin(f.ang) * 2 : f.x; S.cx += (clamp(b, -8, 8) - S.cx) * Gfx.ease(.07);
      Object.assign(Gfx.cam, { eye: [S.cx * .92, 13.4, 12], at: [S.cx, .4, -.7], need: tall ? 5.8 : 9.6, base: .76, oy: Gfx.h < 480 ? -.16 : -.1 }); scenery(t, S.seed); Soccer.stage();
      for (const k of [0, 1]) { if (S.sv[k] !== S.dive[k][0]) S.dive[k] = [S.sv[k], t]; const g = k ? 1 : -1, w = clamp((t - S.dive[k][1]) / .55, 0, 1), up = w < 1 ? Math.sin(w * Math.PI) : 0; drawChar(g * (K.HALF - .75), up * .5, S.kz[k], -g * Math.PI / 2, k ? 7 : 4, 0, t + k * 3, { run: 0, air: up > 0, roll: up * 1.1, both: 1, bib: '#3d4650' }, .98); }
      for (const b of S.bl) { const v = Math.hypot(b.vx, b.vz), held = b.st === K.HELD, a = held && S.A[b.h]; Soccer.orb(b.x, b.y, b.z, held ? Math.hypot(a.vx, a.vz) > .5 ? t * 9 : 0 : v > .4 ? t * 14 : 0, held ? a.ang : Math.atan2(b.vx, b.vz)); if (b.st === K.FREE && v > 11) for (let i = 1; i < 4; i++) Gfx.glow('ball', T(b.x - b.vx * i * .02, b.y + .1 - b.vy * i * .02, b.z - b.vz * i * .02, .7 - i * .12), '#ffffff', .16); if (!held && b.st === K.FREE && !owned(S, f)) Gfx.draw('ring', T(b.x, .14, b.z, .95, .2, .95), SUN, .8); }
      S.sc.forEach((v, i) => { if (Math.floor(v) > Math.floor(S.was[i])) { const a = S.A[i], b = S.bl.find(q => q.net && q.by === i), g = b ? Math.sign(b.x) : a.x < 0 ? -1 : 1; pop(S, t, a.me ? 'You score!' : a.n + ' scores', COLORS[a.c][1]); Bits.burst(g * K.HALF, 1.6, 0, 26, [COLORS[a.c][1], '#ffffff', SUN], 6); if (a.me) { Snd.coin(3); buzz(60); } else Snd.coin(1); } S.was[i] = v; });
    },
    over(c, t, S, W, H) {
      pops(c, t, S, W); const K = SoccerSim, a = S.me; if (DUR - t < 5) txt(c, Math.ceil(DUR - t), W / 2, H * .3, 60, SUN, 1); if (!a) return; const b = owned(S, a);
      if (b) { const q = Gfx.project(a.x, 1.2, a.z); if (a.ch >= 0) meter(c, clamp(q[0] + 44, 10, W - 34), q[1] - 48, 96, a.ch, K.METER, K.RED * .6, K.RED, 1); const left = HOLD - b.age; if (left < 2.5 && a.ch < 0) txt(c, 'Shoot! ' + Math.max(1, Math.ceil(left)), q[0], q[1] - 74, 22, UI.out, 1); return; }
      /* where the nearest ball is, when it is off the screen */
      let n = null, d = 99; for (const q of S.bl) { if (q.st === K.DEAD) continue; const e = Math.hypot(q.x - a.x, q.z - a.z); if (e < d) { d = e; n = q; } } if (!n) return; const p = Gfx.project(n.x, n.y, n.z); if (p[0] > 0 && p[0] < W) return; const s = p[0] < 0 ? -1 : 1, x = s < 0 ? 26 : W - 26, y = clamp(p[1], S.top + 40, H - 180); c.fillStyle = SUN; c.strokeStyle = UI.dark; c.lineWidth = 4; c.beginPath(); c.moveTo(x + s * 14, y); c.lineTo(x - s * 8, y - 14); c.lineTo(x - s * 8, y + 14); c.closePath(); c.stroke(); c.fill();
    },
    fmt: s => count(s, 'goal')
  });
}
