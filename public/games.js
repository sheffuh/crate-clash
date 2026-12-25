/* The nine minigames. Every world is built from the round's seed and the shared clock, so all
   players see the same thing; each device simulates only its own player (the host also runs bots).
   Actor fields: x y z vx vy vz ang on done score. Higher score wins. */
'use strict';
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
const secs = s => s.toFixed(1) + 's';
const INK = '#2b1736', CREAM = '#fff6e4', SUN = '#ffc91f', CORAL = '#ff5a4e', TEAL = '#0fa3a3';

function others(S, a) { return S.A.filter(b => b !== a && !b.done); }
function circleSpawn(a, i, n, r) { const g = i / n * TAU + .3; a.x = Math.cos(g) * r; a.z = Math.sin(g) * r; a.y = 0; a.ang = Math.atan2(-a.x, -a.z); a.on = true; }
/* shared walking + jumping. S.ground(x,z,t) says whether there is floor. */
function walk(a, inp, dt, t, S, sp = 6.6) {
  if (a.stun > 0) a.stun -= dt;
  else {
    const l = Math.hypot(inp.x, inp.z), k = l > 1 ? 1 / l : 1, f = Math.min(1, dt * (a.on ? 13 : 6));
    a.vx += (inp.x * k * sp - a.vx) * f; a.vz += (inp.z * k * sp - a.vz) * f;
    if (l > .15) { let d = Math.atan2(inp.x, inp.z) - a.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); a.ang += d * Math.min(1, dt * 14); }
    if (inp.p) a.jq = .12;
  }
  a.jq = (a.jq || 0) - dt; a.coy = a.on ? .1 : (a.coy || 0) - dt;
  if (a.jq > 0 && a.coy > 0) { a.vy = 9; a.on = false; a.coy = a.jq = 0; if (a.me) Snd.jump(); }
  a.vy -= 24 * dt; const py = a.y; a.x += a.vx * dt; a.z += a.vz * dt; a.y += a.vy * dt; a.on = false;
  if (a.y <= 0 && py > -.35 && a.vy <= 0 && S.ground(a.x, a.z, t)) { a.y = 0; a.vy = 0; a.on = true; }
  for (const b of others(S, a)) { const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d < .95 && d > .001 && Math.abs(a.y - b.y) < 1) { const q = (.95 - d) * .5; a.x += dx / d * q; a.z += dz / d * q; } }
  if (a.y < -6) fall(a, t);
}
function fall(a, t) { a.done = 1; a.score = t; if (a.me) { Snd.out(); buzz(120); } }
/* how many other players are already near a spot, so bots spread out instead of piling up */
const crowd = (S, a, x, z, rad) => { let n = 0; for (const b of others(S, a)) if (Math.hypot(b.x - x, b.z - z) < rad) n++; return n; };
const toward = (a, x, z, stop = .25) => { const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); return d < stop ? { x: 0, z: 0 } : { x: dx / d, z: dz / d }; };
/* decorative islands in the distance, shared by the arenas */
function scenery(t, seed) {
  const r = rng(seed);
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * TAU + r(), d = 28 + r() * 22, y = -9 + r() * 9 + Math.sin(t * .4 + i) * .5, s = 2.5 + r() * 4, c = ['#2c3444', '#353f52', '#4a3a2c', '#273042', '#24474c'][r() * 5 | 0];
    const x = Math.cos(a) * d, z = Math.sin(a) * d - 12; if (z > 10) continue;
    Gfx.draw('rbox', T(x, y, z, s, s * .8, s, r() * 3 + t * .03), c); Gfx.draw('box', T(x, y, z, s * 1.02, s * .1, s * 1.02, r() * 0 + 0), shade(c, -.25));
  }
}
const sky = (top, bot) => { Gfx.cam.top = top; Gfx.cam.bot = bot; Gfx.cam.dim = 1; Gfx.cam.rays = 1; Gfx.cam.ox = Gfx.cam.oy = 0; };
const arenaCam = (r = 9.5, h = 15, d = 13.5, k = 1) => { Object.assign(Gfx.cam, { eye: [0, h * k, d * k], at: [0, -.6, .6], need: r * k, base: .82 }); };
/* arenas grow once there are more than six players: 1.2 times as wide at ten */
const roomFor = S => 1 + Math.max(0, S.A.length - 6) * .05;

const GAMES = [
  /* ---------------- 3D ---------------- */
  {
    id: 'tiles', name: 'Loose floor', kind: '3D', surv: 1, dur: 46, act: 'Jump',
    how: 'Red tiles are about to drop. Shove rivals off the last one.', keys: 'Move and jump',
    start(S) {
      const r = rng(S.seed), t = [], g = S.g = S.A.length > 6 ? 9 : 7, N = g * g, f = 49 / N, m = (g - 1) / 2; for (let i = 0; i < N; i++) { const x = (i % g - m) * 2.1, z = ((i / g | 0) - m) * 2.1; t.push({ x, z, k: Math.hypot(x, z) * .55 + r() * 5.5 }); }
      let c = 2.4; [...t].sort((a, b) => b.k - a.k).forEach((q, i) => { if (i === N - 1) S.last = q, S.t0 = c; q.t = i === N - 1 ? c + 9 : c; c += lerp(.95, .42, Math.min(1, i * f / 34)) * (i * f < 6 ? .8 : 1) * f; }); S.t = t;
      S.at = (x, z) => { const i = Math.round(x / 2.1 + m), j = Math.round(z / 2.1 + m); return i < 0 || j < 0 || i >= g || j >= g ? null : t[j * g + i]; };
      S.ground = (x, z, tm) => { const q = S.at(x, z); return !!q && tm < q.t && (q !== S.last || Math.max(Math.abs(x - q.x), Math.abs(z - q.z)) < S.half(tm)); };
      S.half = tm => 1.05 * clamp((S.last.t - tm) / (S.last.t - S.t0), .06, 1); /* the last tile shrinks */
    },
    spawn(a, i, n) { circleSpawn(a, i, n, n > 6 ? 5.4 : 4); },
    step(a, inp, dt, t, S) {
      walk(a, inp, dt, t, S);
      /* contact shoves, so the last tile has a winner */
      if (a.on) for (const b of others(S, a)) { const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 1; if (d < 1.05 && Math.abs(a.y - b.y) < 1) { const q = (28 + 7 * Math.hypot(b.vx, b.vz)) * dt; a.vx += dx / d * q; a.vz += dz / d * q; } }
    },
    ai(a, t, S) {
      if (!(a.nx > t)) {
        a.nx = t + 1 - a.sk * .65; const see = .1 + a.sk * .8; let b = null, bd = 1e9;
        for (const q of S.t) if (q.t - t > see) { const d = Math.hypot(q.x - a.x, q.z - a.z) + Math.hypot(q.x, q.z) * .25 + a.r() * (2.6 - a.sk * 2) + crowd(S, a, q.x, q.z, 1.1) * 1.2; if (d < bd) { bd = d; b = q; } }
        a.go = b;
      }
      const m = a.go ? toward(a, a.go.x, a.go.z, .3) : { x: 0, z: 0 }; m.p = a.on && (m.x || m.z) && !S.ground(a.x + m.x * .8, a.z + m.z * .8, t); return m;
    },
    draw(t, S) {
      sky('#0d141f', '#24405a'); arenaCam(9, 16, 12.5, S.g / 7); scenery(t, S.seed);
      for (const q of S.t) {
        const w = q.t - t; let y = -.45, c = ((q.x + q.z) / 2.1 & 1) ? '#a9b6cc' : '#7f8da8', sh = 0;
        if (w < 0) { y += 20 * w * w * -.5; if (y < -26) continue; c = '#a92c2c'; } else if (w < 1.5) { c = (w * 8 & 1) || w < .4 ? CORAL : '#ffb0a3'; sh = Math.sin(t * 60 + q.x) * .04; }
        const z = q === S.last && w > 0 ? S.half(t) * 1.92 : 2.02; Gfx.draw('rbox', T(q.x + sh, y, q.z, z, .9, z), c, w > 0 && w < 1.5 ? .25 : 0);
      }
    }, fmt: secs
  },
  {
    id: 'sweep', name: 'Spin cycle', kind: '3D', surv: 1, dur: 55, act: 'Jump',
    how: 'Jump the bars. They speed up, and a second one joins in.', keys: 'Move and jump',
    start(S) {
      const k = S.k = roomFor(S), w0 = 1.0, ac = .072, tc = 34, wi = t => t < 0 ? 0 : t < tc ? w0 * t + ac * t * t / 2 : w0 * tc + ac * tc * tc / 2 + (w0 + ac * tc) * (t - tc), ph = rng(S.seed)() * 3;
      S.bars = t => { const w = w0 + ac * Math.min(t, tc), b = [{ a: ph + wi(t), w, c: CORAL, rise: clamp(t / 2.5, 0, 1) }]; if (t > 11) b.push({ a: ph + 1.2 - .62 * (wi(t) - wi(11)), w: -.62 * w, c: '#9a4dff', rise: clamp((t - 11) / 1.5, 0, 1) }); return b; };
      S.ground = (x, z) => x * x + z * z < 67 * k * k;
    },
    spawn(a, i, n) { circleSpawn(a, i, n, n > 6 ? 5.8 : 5); },
    step(a, inp, dt, t, S) {
      walk(a, inp, dt, t, S);
      const r = Math.hypot(a.x, a.z); if (r < 1.9 && a.y > -.5) { const q = 1.9 / (r || 1); a.x *= q; a.z *= q; }
      a.inv = (a.inv || 0) - dt; if (a.inv > 0 || a.y > .55 || a.y < -.3 || r > 8.3 * S.k || t < .4) return;
      for (const b of S.bars(t)) { if (b.rise < 1) continue; if (Math.abs(a.x * Math.sin(b.a) - a.z * Math.cos(b.a)) < .42) { const s = Math.sign(b.w); const f = (1 + (S.k - 1) * 2.5) / r; a.vx = (-a.z * s * 8 + a.x * 4) * f; a.vz = (a.x * s * 8 + a.z * 4) * f; a.vy = 7; a.on = false; a.stun = .6; a.inv = 1; if (a.me) { Snd.hit(); buzz(80); } } }
    },
    ai(a, t, S) {
      const r = Math.hypot(a.x, a.z), m = r > 5 * S.k ? toward(a, 0, 0) : r < 3.4 ? { x: a.x / (r || 1), z: a.z / (r || 1) } : { x: 0, z: 0 }; if (!a.on || t < 1) return m;
      /* when each bar next arrives, soonest first */
      const hit = []; S.bars(t).forEach((b, i) => { const w = Math.abs(b.w), tt = ((Math.atan2(a.z, a.x) - b.a) * Math.sign(b.w) % Math.PI + Math.PI) % Math.PI / w; hit.push([tt, i], [tt + Math.PI / w, i]); }); hit.sort((p, q) => p[0] - q[0]);
      const [n, i] = hit[0], gap = hit[1][0] - n; if (n > .7) { a.jt = 0; return m; }
      /* one decision per bar: good bots time one jump over both bars, or jump early to be back down for the second */
      if (!a.jt || t > a.jt + 1) {
        /* a jump clears the bar from .08s to .67s after take-off, less the time the bar takes to pass */
        const pad = .42 / r / Math.abs(S.bars(t)[i].w), pad2 = .42 / r / Math.abs(S.bars(t)[hit[1][1]].w), lo = .09 + pad, hi = .66 - pad, ok = L => L + gap < .66 - pad2 || L + gap > .85 + pad2;
        a.jt = t; a.lead = .375; if (a.r() < a.sk + .1) a.lead = [.375, lo, hi, (lo + .375) / 2, (hi + .375) / 2].find(ok) || .375;
        a.lead += (a.r() - .5) * (.42 - a.sk * .4); if (a.r() < (.01 + t * .0022) * (1.7 - a.sk * 1.5)) a.lead = -1;
      }
      if (n < a.lead) { m.p = 1; a.jt = 0; } return m;
    },
    draw(t, S) {
      sky('#170f1c', '#5a2740'); const k = S.k; arenaCam(9.6, 14, 14.5, k); scenery(t, S.seed);
      Gfx.draw('cyl', T(0, -.6, 0, 16.6 * k, 1.2, 16.6 * k), '#5d687e'); Gfx.draw('cyl', T(0, -.58, 0, 16.9 * k, .5, 16.9 * k), CORAL); Gfx.draw('cyl', T(0, -.045, 0, 11, .1, 11), '#73809a'); Gfx.draw('cyl', T(0, -.03, 0, 6, .1, 6), '#5d687e');
      Gfx.draw('cyl', T(0, .7, 0, 2.6, 1.6, 2.6), INK); Gfx.draw('ball', T(0, 1.6, 0, 2.2, 1.4, 2.2), SUN);
      for (const b of S.bars(t)) { const y = b.rise < 1 ? -.5 + b.rise * .8 : .3; Gfx.draw('cyl', T(0, y, 0, .5, 16.4 * k, .5, -b.a, 0, Math.PI / 2), b.c, .2); for (const s of [-8 * k, -5, 5, 8 * k]) Gfx.draw('cyl', T(Math.cos(b.a) * s, y, Math.sin(b.a) * s, .56, .7, .56, -b.a, 0, Math.PI / 2), '#ffffff'); }
    }, fmt: secs
  },
  {
    id: 'rain', name: 'Payday', kind: '3D', dur: 30, act: 'Jump',
    how: 'Grab falling cash. Gold bars are worth 3, bombs cost you 3.', keys: 'Move and jump',
    start(S) {
      const r = rng(S.seed), k = S.k = roomFor(S), more = Math.max(1, S.A.length / 6); S.it = []; let t = .8; for (let i = 0; i < 110 * more && t < 28.5; i++) { const q = r(), a = r() * TAU, d = Math.sqrt(r()) * 7.6 * k; S.it.push({ i, t, x: Math.cos(a) * d, z: Math.sin(a) * d, v: q < .16 ? 3 : q < .34 && t > 3 ? -3 : 1 }); t += lerp(.42, .2, t / 29) / more; }
      S.ground = () => true; S.taken = new Map();
    },
    spawn(a, i, n) { circleSpawn(a, i, n, n > 6 ? 6 : 5); a.cl = []; },
    step(a, inp, dt, t, S) {
      walk(a, inp, dt, t, S, 7.2); const r = Math.hypot(a.x, a.z); const lim = 8.2 * S.k; if (r > lim) { a.x *= lim / r; a.z *= lim / r; }
      for (const q of S.it) if (t > q.t + 1.05 && t < q.t + 6.5 && !S.taken.has(q.i) && Math.hypot(q.x - a.x, q.z - a.z) < .95 && a.y < 1.1) {
        /* contested cash goes to whoever is nearest, not to the first seat */
        if (q.v > 0 && t < q.t + 1.4) { const m = Math.hypot(q.x - a.x, q.z - a.z); if (others(S, a).some(b => b.y < 1.1 && Math.hypot(q.x - b.x, q.z - b.z) < m)) continue; }
        S.taken.set(q.i, t); a.cl.push(q.i); if (a.cl.length > 16) a.cl.shift(); a.score = Math.max(0, a.score + q.v);
        if (q.v < 0) { a.stun = .7; a.vx = (a.x - q.x) * 9; a.vz = (a.z - q.z) * 9; a.vy = 6; Bits.burst(q.x, .5, q.z, 14, [INK, CORAL, SUN], 6); } else if (a.me) Bits.burst(q.x, .5, q.z, 5, [SUN, '#7bd88a'], 5);
        if (a.me) q.v < 0 ? (Snd.hit(), buzz(90)) : Snd.coin(q.v);
      }
    },
    ai(a, t, S) {
      if (!(a.nx > t)) { a.nx = t + .5 - a.sk * .3; let b = null, bd = 1e9; for (const q of S.it) if (t > q.t + .7 - a.sk * .5 && t < q.t + 6 && !S.taken.has(q.i) && (q.v > 0 || a.r() < .05 * (1 - a.sk))) { const d = Math.hypot(q.x - a.x, q.z - a.z) / (q.v === 3 ? 1.8 : 1) + a.r() * 3 * (1 - a.sk) + crowd(S, a, q.x, q.z, 1.6) * 2.5; if (d < bd) { bd = d; b = q; } } a.go = b; }
      const m = a.go ? toward(a, a.go.x, a.go.z, .1) : { x: 0, z: 0 }, sp = .7 + a.sk * .28; m.x *= sp; m.z *= sp; return m;
    },
    draw(t, S) {
      sky('#0b1715', '#1f4d42'); const k = S.k; arenaCam(9.6, 14, 14.5, k); scenery(t, S.seed);
      Gfx.draw('cyl', T(0, -.5, 0, 17.6 * k, 1, 17.6 * k), '#59657a'); Gfx.draw('cyl', T(0, -.4, 0, 18.1 * k, .7, 18.1 * k), '#c98a2e'); Gfx.draw('cyl', T(0, -.04, 0, 9, .1, 9), '#6f7d96'); Gfx.draw('cyl', T(0, -.03, 0, 7.6, .1, 7.6), '#59657a');
      for (const q of S.it) {
        const d = t - q.t; if (d < 0 || d > 6.5 || S.taken.has(q.i)) continue;
        const f = Math.min(1, d / 1.1), y = .5 + (1 - f * f) * 15; if (d > 5 && (d * 9 & 1)) continue;
        if (f < 1) Gfx.draw('cyl', T(q.x, .03, q.z, 1.3 * f, .03, 1.3 * f), q.v < 0 ? '#ff4a3d' : '#ffd34d');
        if (q.v < 0) { Gfx.draw('ball', T(q.x, y, q.z, .95), '#c92f2a'); Gfx.draw('cyl', T(q.x, y + .52, q.z, .24, .2, .24), '#6b5a78'); Gfx.draw('ball', T(q.x + .05, y + .72, q.z, .2 + .08 * Math.sin(t * 30)), SUN, 1); }
        else if (q.v === 3) { Gfx.draw('rbox', T(q.x, y, q.z, 1.1, .45, .55, t * 2 + q.i), SUN, .25); Gfx.glow('ball', T(q.x, y, q.z, 1.9), SUN, .28); }
        else { Gfx.draw('box', T(q.x, y, q.z, .95, .22, .5, t * 2 + q.i), '#4fbf73'); Gfx.draw('box', T(q.x, y, q.z, .22, .25, .53, t * 2 + q.i), CREAM); }
      }
    }, fmt: s => '$' + s
  },
  {
    id: 'bump', name: 'Bumper brawl', kind: '3D', surv: 1, dur: 60, act: 'Dash',
    how: 'Ram everyone off the shrinking disc. Dash to hit harder.', keys: 'Roll and dash',
    start(S) { const k = S.k = roomFor(S); S.R = t => lerp(8.6 * k, 2.6 * k, clamp((t - 3) / 33, 0, 1)); S.ground = (x, z, t) => Math.hypot(x, z) < S.R(t) + .2; },
    spawn(a, i, n) { circleSpawn(a, i, n, n > 6 ? 6.8 : 5.5); a.cd = 0; },
    step(a, inp, dt, t, S) {
      a.lt = t; const l = Math.hypot(inp.x, inp.z), k = l > 1 ? 1 / l : 1;
      if (a.y > -.3) { a.vx += inp.x * k * 19 * dt; a.vz += inp.z * k * 19 * dt; } if (l > .15) a.ang = Math.atan2(inp.x, inp.z);
      a.cd -= dt; if (inp.p && a.cd <= 0 && a.y > -.1) { const g = l > .15 ? a.ang : Math.atan2(a.vx, a.vz); a.vx += Math.sin(g) * 8.5; a.vz += Math.cos(g) * 8.5; a.cd = 1.5; if (a.me) Snd.dash(); }
      const f = Math.exp(-1.25 * dt); a.vx *= f; a.vz *= f; a.vy -= 24 * dt; const py = a.y; a.x += a.vx * dt; a.z += a.vz * dt; a.y += a.vy * dt; a.on = false;
      if (a.y <= 0 && py > -.35 && S.ground(a.x, a.z, t)) { a.y = 0; a.vy = 0; a.on = true; }
      a.hc = (a.hc || 0) - dt;
      for (const b of others(S, a)) {
        const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d > 1.75 || d < .001 || Math.abs(a.y - b.y) > 1.2) continue; const nx = dx / d, nz = dz / d;
        a.x += nx * (1.75 - d) * .5; a.z += nz * (1.75 - d) * .5; if (a.hc > 0) continue;
        const v = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (v > .2) { const j = Math.min(17, v * 1.05 + 1.8); a.vx += nx * j; a.vz += nz * j; a.hc = .16;
          /* a rival simulated on this device takes its half of the hit now; otherwise the first seat would absorb every collision */
          const both = b.lt && t - b.lt < .05; if (both) { b.vx -= nx * j; b.vz -= nz * j; b.hc = .16; } if (a.me || both && b.me) { Snd.bump(j); if (j > 7) buzz(50); } }
      }
      if (a.y < -6) fall(a, t);
    },
    ai(a, t, S) {
      const r = Math.hypot(a.x, a.z), R = S.R(t), fx = a.x + a.vx * .45, fz = a.z + a.vz * .45; if (Math.hypot(fx, fz) > R * (.62 + a.sk * .1)) { const m = toward(a, 0, 0); m.p = a.r() < .02 * a.sk; return m; }
      let b = null, bd = 1e9; for (const q of others(S, a)) { const d = Math.hypot(q.x - a.x, q.z - a.z) - Math.hypot(q.x, q.z) * .3; if (d < bd) { bd = d; b = q; } } if (!b) return toward(a, 0, 0);
      const m = toward(a, b.x + b.vx * .15, b.z + b.vz * .15); m.p = Math.hypot(b.x - a.x, b.z - a.z) < 3.6 && r < R * .6 && a.r() < .015 + .05 * a.sk; const s = .55 + a.sk * .4; m.x *= s; m.z *= s; return m;
    },
    draw(t, S) {
      sky('#110f20', '#3d2c63'); arenaCam(9.6, 14, 14.5, S.k); scenery(t, S.seed); const R = S.R(t) * 2;
      Gfx.draw('cyl', T(0, -.75, 0, R, 1.5, R), '#5d687e'); Gfx.draw('cyl', T(0, -.6, 0, R + .35, .6, R + .35), t > 4 && (t * 2 & 1) ? CORAL : SUN); Gfx.draw('cyl', T(0, -.04, 0, R * .62, .1, R * .62), '#7a88a3'); Gfx.draw('cyl', T(0, -.03, 0, R * .54, .1, R * .54), '#5d687e'); Gfx.draw('cyl', T(0, -4, 0, 1.6, 6, 1.6), INK);
    },
    actor(a, tm, S) {
      const c = COLORS[a.c][1], run = Math.min(1, Math.hypot(a.vx, a.vz) / 5); Gfx.draw('cyl', T(a.x, a.y + .3, a.z, 1.8, .5, 1.8), shade(c, -.35)); Gfx.draw('ring', T(a.x, a.y + .36, a.z, 2, 1.9, 2), c);
      drawChar(a.x, a.y + .42, a.z, a.ang, a.c, a.h, tm, { id: a, tilt: run * .12 }, .82);
    }, fmt: secs
  },
  {
    id: 'color', name: 'Colour call', kind: '3D', surv: 1, dur: 58, act: 'Jump',
    how: 'Get to the called colour before everything else falls away.', keys: 'Move and jump',
    start(S) {
      const r = rng(S.seed), g = S.g = S.A.length > 6 ? 8 : 6, N = g * g, big = N / 36, m0 = S.m0 = (g - 1) / 2; S.cy = []; let t = .3; S.cols = [['Red', '#f0463c'], ['Yellow', '#ffd23a'], ['Blue', '#2a6fe0'], ['White', '#fdfaf2']];
      for (let i = 0; t < 56; i++) { const go = Math.max(1.1, 4.3 * Math.pow(.86, i)), m = shuffle([...Array(N)].map((_, k) => i < 5 ? k % 4 : k < 4 + Math.max(0, 9 - i) ? 9 : k % 4), r), call = r() * 4 | 0; let q = m.map(v => v === 9 ? call : v); if (i >= 5) { let keep = Math.round(Math.max(3, 9 - i) * big); q = m.map(v => v === 9 ? (call + 1) % 4 : v).map(v => v === call ? (keep-- > 0 ? call : (call + 1 + (r() * 3 | 0)) % 4) : v); } S.cy.push({ t, go, end: t + go + 1.7, m: q, call }); t += go + 1.7 + .75; }
      S.cur = tm => { let c = S.cy[0]; for (const q of S.cy) if (tm >= q.t - .45) c = q; return c; };
      S.at = (x, z) => { const i = Math.round(x / 2.4 + m0), j = Math.round(z / 2.4 + m0); return i < 0 || j < 0 || i >= g || j >= g ? -1 : j * g + i; };
      S.ground = (x, z, tm) => { const k = S.at(x, z), c = S.cur(tm); return k >= 0 && !(tm > c.t + c.go && tm < c.end && c.m[k] !== c.call); };
    },
    spawn(a, i, n) { circleSpawn(a, i, n, n > 6 ? 5.4 : 3.5); }, step: walk,
    ai(a, t, S) {
      const c = S.cur(t); if (a.cy !== c) { a.cy = c; a.re = t + .5 + (1 - a.sk) * .55 + a.r() * .35; const i = S.cy.indexOf(c), bad = a.r() < (.01 + i * .03) * (1.7 - a.sk * 1.4); let bd = 1e9; a.go = null; c.m.forEach((v, k) => { if ((v === c.call) !== bad) { const x = (k % S.g - S.m0) * 2.4, z = ((k / S.g | 0) - S.m0) * 2.4, d = Math.hypot(x - a.x, z - a.z) + a.r() * 1.5 + crowd(S, a, x, z, 1.2); if (d < bd) { bd = d; a.go = [x + a.r() - .5, z + a.r() - .5]; } } }); }
      return t > a.re && a.go && t > c.t ? toward(a, a.go[0], a.go[1], .3) : { x: 0, z: 0 };
    },
    draw(t, S) {
      sky('#0d1420', '#25405f'); arenaCam(8.9, 16, 12.5, S.g / 6); scenery(t, S.seed); const c = S.cur(t), dn = t - c.t - c.go, inn = clamp((t - c.t + .45) / .45, 0, 1);
      for (let k = 0; k < S.g * S.g; k++) { const x = (k % S.g - S.m0) * 2.4, z = ((k / S.g | 0) - S.m0) * 2.4; let y = -.45; if (c.m[k] !== c.call && dn > 0) y -= dn < 1.7 ? 14 * dn * dn : 0; if (y < -28) continue; const near = c.m[k] !== c.call && dn > -.5 && dn < 0; Gfx.draw('rbox', T(x + (near ? Math.sin(t * 70 + k) * .04 : 0), y - (1 - inn) * .4, z, 2.32, .9, 2.32), S.cols[c.m[k]][1], .12); }
    },
    over(c, t, S, W, H) { const q = S.cur(t); if (t < q.t) return; const left = clamp(1 - (t - q.t) / q.go, 0, 1), w = Math.min(300, W * .62), x = W / 2 - w / 2, y = S.top; card(c, x, y, w, 58, S.cols[q.call][1]); txt(c, 'Go to ' + S.cols[q.call][0].toLowerCase(), W / 2, y + 27, 25, q.call === 1 || q.call === 3 ? INK : '#fff'); c.fillStyle = INK; c.fillRect(x + 14, y + 45, (w - 28) * left, 5); },
    fmt: secs
  },
  /* ---------------- 2D ---------------- */
  {
    id: 'jet', name: 'Jetpack gap', kind: '2D', surv: 1, dur: 60, act: 'Hold',
    how: 'Hold to fly up, let go to drop. Slip through every gap.', keys: 'Hold Space or press anywhere',
    start(S) { const r = rng(S.seed); S.g = []; let y = 50; for (let i = 0; i < 90; i++) { y = clamp(y + (r() - .5) * 74, 21, 79); S.g.push({ x: 100 + i * 54, y, h: Math.max(20, 38 - i * .75) }); } S.d = t => 36 * t + .5 * t * t; },
    spawn(a, i) { a.y = 50; a.vy = 0; a.x = 0; a.i = i; },
    step(a, inp, dt, t, S) {
      a.th = inp.a ? 1 : 0; a.vy = clamp(a.vy + (inp.a ? 135 : -118) * dt, -62, 62); a.y += a.vy * dt; if (a.y < 4) { a.y = 4; a.vy = 0; } if (a.y > 96) { a.y = 96; a.vy = 0; }
      const X = S.d(t) + 28; for (const g of S.g) if (Math.abs(X - g.x) < 8 && Math.abs(a.y - g.y) > g.h / 2 - 3.2) { fall(a, t); a.score = t - Math.min(.04, (Math.abs(a.y - g.y) - g.h / 2 + 3.2) / 500); break; } /* same gate: the nearer miss ranks higher */
    },
    ai(a, t, S) { const X = S.d(t) + 28, i = S.g.findIndex(g => g.x > X - 9), g = S.g[i]; if (a.gi !== i) { a.gi = i; a.no = (a.r() - .5) * g.h * (.55 + (1 - a.sk) * .5 + t * .009); } return { x: 0, z: 0, a: a.y + a.vy * .2 < g.y + a.no * .8 }; },
    draw2(c, t, S, W, H) {
      const room = H - S.top - 8, u = Math.min(room / 100, W / 100), h = u * 100, top = S.top - 6 + (room - h) / 2, X = S.d(t), vw = W / u, sx = x => (x - X) * u, sy = y => top + h - y * u, off = clamp(vw * .3, 16, 60) - 28;
      fillBG(c, W, H, '#0b111c', '#22384f'); c.fillStyle = '#1a2738'; for (let i = 0; i < 40; i++) { const bx = ((i * 37 - X * .35) % 260 + 260) % 260 - 20, bh = 14 + i * 29 % 38; c.fillRect(bx * u, sy(bh), 15 * u, bh * u + 20); }
      c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(0, top - 3, W, 3); c.fillRect(0, top + h, W, 3);
      c.save(); c.translate(off * u, 0);
      for (const g of S.g) { const x = sx(g.x); if (x < -off * u - 80 || x > W + 80) continue; const w = 9 * u, a = sy(g.y + g.h / 2), b = sy(g.y - g.h / 2); for (const [y0, y1, cap] of [[top - 800, a, a - 5 * u], [b, H + 40, b]]) { c.fillStyle = INK; c.fillRect(x - w / 2 - 3, y0 - 3, w + 6, y1 - y0 + 6); c.fillStyle = CORAL; c.fillRect(x - w / 2, y0, w, y1 - y0); c.fillStyle = '#ff8c80'; c.fillRect(x - w / 2, y0, w * .25, y1 - y0); c.fillStyle = INK; c.fillRect(x - w * .72 - 3, cap - 3, w * 1.44 + 6, 5 * u + 6); c.fillStyle = SUN; c.fillRect(x - w * .72, cap, w * 1.44, 5 * u); } }
      for (const a of [...S.A].sort((p, q) => (p.me ? 1 : 0) - (q.me ? 1 : 0))) { const dead = a.done ? t - a.score : 0; if (dead > 1.2) continue; c.globalAlpha = a.me ? 1 : S.A.length > 6 ? .45 : .6; face2(c, sx(X + 28), sy(a.y) + dead * dead * 300, 8.4 * u, a, dead * 5 - clamp(a.vy / 160, -.4, .4), a.th && !a.done); c.globalAlpha = 1; }
      c.restore();
    }, fmt: secs
  },
  {
    id: 'safe', name: 'Safecracker', kind: '2D', dur: 25, act: 'Stop',
    how: 'Stop the needle in the yellow zone. The green centre scores triple.', keys: 'Space or press anywhere',
    start(S) { const r = rng(S.seed); S.l = [...Array(40)].map((_, i) => ({ p: 1.7 + r() * 3.6, w: Math.max(.36, .95 - i * .045), s: Math.min(6.4, 2.6 + i * .24), d: r() < .5 ? -1 : 1 })); },
    spawn(a) { a.k = 0; a.ts = 0; a.wt = 0; a.fb = null; },
    step(a, inp, dt, t, S) {
      a.x = a.ts; a.z = a.sa || 0; a.y = a.wt > 0 ? a.fb : 0; a.th = a.k; /* sent to spectators, who watch this dial */
      if (a.wt > 0) { a.wt -= dt; if (a.wt <= 0) { a.k++; a.ts = t; } return; } if (!inp.p) return; const l = S.l[a.k % 40]; a.sa = (t - a.ts) * l.s % TAU; const e = Math.abs(a.sa - l.p);
      const pt = e < l.w / 6 ? 3 : e < l.w / 2 ? 1 : -1; a.score = Math.max(0, a.score + pt); a.fb = pt; a.wt = pt < 0 ? .75 : .45; if (a.me) pt < 0 ? (Snd.hit(), buzz(60)) : Snd.coin(pt);
    },
    ai(a, t, S) { const l = S.l[a.k % 40], c = (t - a.ts) * l.s % TAU; if (a.ak !== a.k) { a.ak = a.k; a.er = (a.r() + a.r() - 1) * (.2 + (1 - a.sk) * .75) * l.w * 2; a.er = clamp(l.p + a.er, .3, TAU - .3) - l.p; } return { x: 0, z: 0, p: a.wt <= 0 && Math.abs(c - l.p - a.er) < l.s / 50 }; },
    draw2(c, t, S, W, H) {
      fillBG(c, W, H, '#0d121b', '#2b3446'); let me = S.me || S.eye || S.A[0]; if (!S.me && me.net) { const v = me.net; me = { ts: v[0], sa: v[2], fb: v[1], wt: v[1] ? 1 : 0, k: v[9] | 0 }; } const l = S.l[me.k % 40], R = Math.min(W * .4, (H - S.top) * .4), x = W / 2, y = S.top + (H - S.top) / 2;
      c.fillStyle = 'rgba(43,23,54,.16)'; c.beginPath(); c.arc(x + 10, y + 14, R * 1.06, 0, TAU); c.fill(); disc(c, x, y, R * 1.06, '#0a0d13'); disc(c, x, y, R, '#3a4457');
      c.save(); c.translate(x, y); c.scale(l.d, 1); c.rotate(-Math.PI / 2); const arc = (p, w, col) => { c.beginPath(); c.arc(0, 0, R * .8, p - w / 2, p + w / 2); c.lineWidth = R * .22; c.strokeStyle = col; c.stroke(); };
      arc(0, TAU, '#1c2330'); arc(l.p, l.w, SUN); arc(l.p, l.w / 3, '#35e07f'); for (let i = 0; i < 40; i++) { c.save(); c.rotate(i / 40 * TAU); c.fillStyle = '#c5cede'; c.fillRect(R * .93, -1.5, R * (i % 5 ? .03 : .06), 3); c.restore(); }
      c.rotate(me.wt > 0 ? me.sa || 0 : (t - me.ts) * l.s % TAU); c.fillStyle = CORAL; c.beginPath(); c.roundRect(0, -R * .025, R * .93, R * .05, 6); c.fill(); c.restore();
      disc(c, x, y, R * .3, '#10141d'); txt(c, me.wt > 0 ? (me.fb > 0 ? '+' + me.fb : 'Miss') : 'Lock ' + (me.k + 1), x, y, R * .13, me.wt > 0 ? (me.fb > 0 ? SUN : '#ff9a90') : '#fff');
    }, fmt: s => s + ' pts'
  },
  {
    id: 'odd', name: 'Spot the fake', kind: '2D', dur: 28, act: '', tap: 1,
    how: 'One skin in the grid is a fake. Tap it, then find the next.', keys: 'Click or tap, or use arrows and Space',
    start(S) { const r = rng(S.seed); S.l = [...Array(70)].map((_, i) => { const n = Math.min(6, 3 + (i / 3 | 0)), g = Object.keys(GUNS)[r() * 6 | 0], h = r() * 360 | 0; return { n, g, o: r() * n * n | 0, m: i % 3 === 2 ? 1 : i % 3 === 1 ? 2 : 0, h, d: Math.max(28, 90 - i * 5) }; }); },
    spawn(a) { a.k = 0; a.wt = 0; a.cur = 0; },
    step(a, inp, dt, t, S) {
      if (a.wt > 0) { a.wt -= dt; return; } const l = S.l[a.k % 70]; let pick = -1; if (inp.tap && S.box) { const b = S.box, i = Math.floor((inp.tap[0] - b.x) / b.s), j = Math.floor((inp.tap[1] - b.y) / b.s); if (i >= 0 && j >= 0 && i < l.n && j < l.n) pick = a.cur = j * l.n + i; } else if (inp.p && !inp.tap) pick = a.cur;
      if (inp.step) { const [dx, dy] = inp.step; a.cur = clamp(a.cur % l.n + dx, 0, l.n - 1) + clamp((a.cur / l.n | 0) + dy, 0, l.n - 1) * l.n; } if (inp.bot) pick = inp.bot === 1 ? l.o : (l.o + 1) % (l.n * l.n); if (pick < 0) return;
      if (pick === l.o) { a.score++; a.k++; a.cur = 0; if (a.me) Snd.coin(1); } else { a.wt = 1; if (a.me) { Snd.hit(); buzz(70); } }
    },
    ai(a, t, S) { const l = S.l[a.k % 70]; if (a.ak !== a.k) { a.ak = a.k; a.at = t + .6 + l.n * .16 + a.r() * (2.6 - a.sk * 1.6); } if (t < a.at) return { x: 0, z: 0 }; a.at = t + 1.6; return { x: 0, z: 0, bot: a.r() < .1 + (1 - a.sk) * .2 ? 2 : 1 }; },
    draw2(c, t, S, W, H) {
      fillBG(c, W, H, '#0d1519', '#213b42'); const me = S.me || S.eye || S.A[0]; if (!S.me && me.net) me.k = me.score | 0; const l = S.l[me.k % 70], z = Math.min(W - 28, H - S.top - 28, 620), s = z / l.n, x = (W - z) / 2, y = S.top + (H - S.top - z) / 2 - 4; S.box = { x, y, s };
      c.fillStyle = 'rgba(43,23,54,.18)'; c.beginPath(); c.roundRect(x - 2, y + 4, z + 14, z + 14, 18); c.fill(); c.fillStyle = INK; c.beginPath(); c.roundRect(x - 8, y - 8, z + 16, z + 16, 18); c.fill();
      for (let i = 0; i < l.n * l.n; i++) { const cx = x + (i % l.n + .5) * s, cy = y + ((i / l.n | 0) + .5) * s, o = i === l.o; c.fillStyle = me.wt > 0 && i === me.cur ? '#e58a7d' : '#8794ad'; c.beginPath(); c.roundRect(cx - s / 2 + 3, cy - s / 2 + 3, s - 6, s - 6, 10); c.fill(); if (KeyNav && i === me.cur && S.me) { c.lineWidth = 4; c.strokeStyle = CORAL; c.stroke(); }
        c.save(); c.translate(cx, cy); if (o && l.m === 1) c.scale(-1, 1); if (o && l.m === 2) c.rotate(-.55); const h = l.h + (o && l.m === 0 ? l.d : 0), lt = o && l.m === 0 ? 40 : 56; const f = gunFit(l.g); c.scale(s * f.k, s * f.k); c.translate(-f.x, -f.y); drawGun2D(c, l.g, `hsl(${h} 72% ${lt}%)`, `hsl(${h + 40} 80% 70%)`, 0, 200, 115); c.restore(); }
      if (me.wt > 0) txt(c, 'Not that one', W / 2, y + z / 2, 34, CORAL, 1);
    }, fmt: s => s + ' found'
  },
  {
    id: 'draw', name: 'Quick draw', kind: '2D', dur: 20.8, act: 'Hit',
    how: 'Hit the button the moment the case opens. Too early scores zero.', keys: 'Space or press anywhere',
    start(S) { const r = rng(S.seed); S.r = [...Array(5)].map((_, i) => { const go = i * 4.1 + 1.3 + r() * 1.7; return { t: i * 4.1, go, fk: i && r() < .65 ? go - .75 - r() * .2 : -9 }; }); },
    spawn(a) { a.ms = []; },
    step(a, inp, dt, t, S) {
      const i = Math.min(4, t / 4.1 | 0), q = S.r[i]; if (inp.p && a.ms[i] === undefined && t > q.t + .15) { if (t < q.go) { a.ms[i] = -1; if (a.me) { Snd.hit(); buzz(60); } } else { const m = Math.round((t - q.go) * 1000); a.ms[i] = m; a.score += Math.max(0, 1000 - m); if (a.me) Snd.coin(3); } a.x = i; a.th = a.ms[i] === undefined ? 0 : a.ms[i] || 1; }
    },
    ai(a, t, S) { const i = Math.min(4, t / 4.1 | 0), q = S.r[i]; if (a.ri !== i) { a.ri = i; a.at = a.r() < .12 * (1.2 - a.sk) ? q.go - .3 : q.go + .52 - a.sk * .24 + a.r() * .22; } return { x: 0, z: 0, p: t >= a.at }; },
    draw2(c, t, S, W, H) {
      const i = Math.min(4, t / 4.1 | 0), q = S.r[i], me = S.me || S.eye || S.A[0], op = t > q.go, fk = t > q.fk && t < q.fk + .4, ms = (!S.me && me.net && me.net[9] && (me.ms[me.net[0] | 0] = me.net[9]), me.ms ? me.ms[i] : undefined); op ? fillBG(c, W, H, '#3b2a08', '#a86a12') : fillBG(c, W, H, '#0d1119', '#252e40');
      const s = Math.min(W * .5, (H - S.top) * .36), x = W / 2, y = S.top + (H - S.top) * .6, o = op ? Math.min(1, (t - q.go) * 9) : 0, sh = op ? 0 : Math.sin(t * 34) * 3 * (fk ? 4 : .6);
      if (op) { c.save(); c.translate(x, y - s * .2); c.fillStyle = 'rgba(255,214,90,.22)'; for (let k = 0; k < 12; k++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(-s * .8, -s * 8); c.lineTo(s * .8, -s * 8); c.fill(); } c.restore(); }
      c.save(); c.translate(x + sh, y); const bx = (X, Y, w, h, f) => { c.fillStyle = INK; c.beginPath(); c.roundRect(X - 5, Y - 5, w + 10, h + 10, 14); c.fill(); c.fillStyle = f; c.beginPath(); c.roundRect(X, Y, w, h, 10); c.fill(); };
      bx(-s * .5, -s * .1, s, s * .5, '#56634f'); c.fillStyle = '#414c3c'; c.fillRect(-s * .5, s * .25, s, s * .06); c.fillStyle = SUN; c.fillRect(-s * .38, -s * .1, s * .1, s * .5); c.fillRect(s * .28, -s * .1, s * .1, s * .5);
      c.save(); c.translate(-s * .5, -s * .1); c.rotate(-o * 1.1 - (fk ? .12 : 0)); bx(-s * .02, -s * .2, s * 1.04, s * .2, '#6a7961'); c.fillStyle = SUN; c.fillRect(s * .12, -s * .2, s * .1, s * .2); c.fillRect(s * .78, -s * .2, s * .1, s * .2); c.restore(); bx(-s * .08, -s * .16, s * .16, s * .2, '#c5cede'); c.restore();
      txt(c, ms === undefined ? (op ? 'Now!' : fk ? 'Not yet...' : 'Wait for it') : ms < 0 ? 'Too early' : ms + ' ms', x, S.top + (H - S.top) * .1, Math.min(48, W * .12), ms < 0 ? '#ff8a80' : op ? SUN : '#fff');
      for (let k = 0; k < 5; k++) { const m = me.ms && me.ms[k]; c.fillStyle = m === undefined ? 'rgba(255,255,255,.16)' : m < 0 ? CORAL : '#fff'; c.beginPath(); c.roundRect(x - 125 + k * 51, H - 62, 46, 30, 8); c.fill(); if (m !== undefined) txt(c, m < 0 ? 'X' : m, x - 102 + k * 51, H - 46, 14, m < 0 ? '#fff' : INK); }
    }, fmt: s => s + ' pts'
  }
];

/* measures a drawn gun once, so short ones such as the pistol fill their cell as well as long ones */
const fits = {};
function gunFit(g) {
  if (fits[g]) return fits[g]; const e = document.createElement('canvas'); e.width = 480; e.height = 360; const x = e.getContext('2d', { willReadFrequently: true }); x.translate(240, 180); drawGun2D(x, g, '#888', '#aaa', 0, 200, 115);
  const d = x.getImageData(0, 0, 480, 360).data; let a = 480, b = 0, p = 360, q = 0; for (let i = 0; i < 360; i++) for (let j = 0; j < 480; j++) if (d[(i * 480 + j) * 4 + 3] > 40) { a = Math.min(a, j); b = Math.max(b, j); p = Math.min(p, i); q = Math.max(q, i); }
  return fits[g] = b > a ? { k: Math.min(.86 / (b - a), .62 / (q - p)), x: (a + b) / 2 - 240, y: (p + q) / 2 - 180 } : { k: .005, x: 0, y: 0 };
}

/* ---------- 2D helpers ---------- */
let KeyNav = false;
const FONT = '"Lilita One","Arial Rounded MT Bold",system-ui,sans-serif';
function txt(c, s, x, y, z, col, halo, al = 'center') { c.font = `${Math.round(z)}px ${FONT}`; c.textAlign = al; c.textBaseline = 'middle'; if (halo) { c.lineWidth = Math.max(4, z * .22); c.lineJoin = 'round'; c.strokeStyle = halo === 1 ? CREAM : halo; c.strokeText(s, x, y); } c.fillStyle = col; c.fillText(s, x, y); }
function fitTxt(c, s, x, y, z, w, col, halo) { c.font = `${z}px ${FONT}`; const m = c.measureText(s).width; txt(c, s, x, y, m > w ? Math.max(8, z * w / m) : z, col, halo); }
function card(c, x, y, w, h, f) { c.fillStyle = INK; c.beginPath(); c.roundRect(x - 4, y - 4, w + 8, h + 8, 16); c.fill(); c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, 12); c.fill(); }
function disc(c, x, y, r, f) { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
function fillBG(c, W, H, a, b) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H); }
function face2(c, x, y, s, a, rot, fire) {
  c.save(); c.translate(x, y); c.rotate(rot); const col = COLORS[a.c][1]; if (fire) { c.fillStyle = SUN; c.beginPath(); c.moveTo(-s * .75, s * .35); c.lineTo(-s * .35, s * .35); c.lineTo(-s * .55, s * (1 + Math.random() * .3)); c.fill(); }
  c.fillStyle = INK; c.beginPath(); c.roundRect(-s * .8, -s * .3, s * .4, s * .75, s * .12); c.fill(); c.beginPath(); c.roundRect(-s * .56, -s * .5, s * 1.12, s, s * .22); c.fill(); c.fillStyle = col; c.beginPath(); c.roundRect(-s * .5, -s * .44, s, s * .88, s * .17); c.fill();
  for (const k of [.02, .32]) { disc(c, s * k, -s * .06, s * .14, '#fff'); disc(c, s * (k + .04), -s * .05, s * .07, INK); } c.restore();
}
