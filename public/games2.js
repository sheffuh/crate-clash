/* Eight more minigames, added to GAMES after games.js. Same rules: the world comes from the seed and the
   shared clock, each device moves only its own player, and the host also moves the bots.
   What a rival needs to know about you travels in `th` (one number) and `cl` (ids you have taken). */
'use strict';
{
  const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), WARM = '#ff8a1f', STEEL = '#59657a', STEEL2 = '#73809a';
  /* move the arena out from under the score row, most of all on phones held sideways */
  const low = () => { if (Gfx.h < 480) { Gfx.cam.oy = -.24; Gfx.cam.base = 1.02; } else if (Gfx.w > Gfx.h) { Gfx.cam.oy = -.12; Gfx.cam.base = .88; } };
  const keepIn = (a, R) => { const r = Math.hypot(a.x, a.z); if (r > R) { a.x *= R / r; a.z *= R / r; } };
  const wave = a => Math.atan2(Math.sin(a), Math.cos(a));
  /* 2D pieces: a crate, a scoreboard for people watching, and a hit test for boxes [x, y, w, h] */
  const box2 = (c, x, y, w, h, col) => { c.fillStyle = INK; c.beginPath(); c.roundRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, w * .1); c.fill(); c.fillStyle = col; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, w * .07); c.fill(); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x - w / 2, y - h * .2, w, h * .07); for (const s of [-.32, .32]) c.fillRect(x + w * s - w * .05, y - h / 2, w * .1, h); c.fillStyle = '#c5cede'; c.fillRect(x - w * .07, y - h * .27, w * .14, h * .2); };
  const watch = (c, S, W, H) => { const L = [...S.A].sort((a, b) => b.score - a.score), h = Math.min(46, (H - S.top - 50) / L.length); L.forEach((a, i) => { const y = S.top + 20 + h * (i + .5); face2(c, W / 2 - 110, y, h * .7, a, 0); txt(c, a.n, W / 2 - 80, y, h * .42, CREAM, 0, 'left'); txt(c, S.def.fmt(a.score), W / 2 + 130, y, h * .42, SUN, 0, 'right'); }); };
  const hitBox = (l, p) => l ? l.findIndex(b => p[0] >= b[0] && p[1] >= b[1] && p[0] <= b[0] + b[2] && p[1] <= b[1] + b[3]) : -1;

  GAMES.push(
    /* ---------------- 3D ---------------- */
    {
      id: 'break', name: 'Breakthrough', kind: '3D', dur: 40, act: 'Jump',
      how: 'Race to the finish. Some doors burst open, the rest are solid.', keys: 'Move and jump',
      start(S) {
        const r = rng(S.seed); S.hw = S.A.length > 6 ? 6.5 : 5; S.D = 5; S.dw = S.hw * 2 / S.D; S.taken = new Map(); S.end0 = -61; S.cz = 2;
        S.rows = [...Array(9)].map((_, i) => ({ z: -7 - i * 6, open: shuffle([0, 1, 2, 3, 4], r).slice(0, 3 - (i / 3 | 0)), bar: i > 1 && i % 2 === 0 ? -4 - i * 6 : 0 }));
        S.col = x => clamp(Math.floor((x + S.hw) / S.dw), 0, S.D - 1); S.cx = c => (c + .5) * S.dw - S.hw; S.free = (i, c) => S.taken.has(i * 5 + c); S.ground = () => true;
      },
      spawn(a, i, n) { const per = n > 6 ? 5 : n; a.x = ((i % per) - (per - 1) / 2) * 1.6; a.z = 1 + (i / per | 0) * 1.5; a.ang = Math.PI; a.on = true; a.cl = []; a.no = []; },
      step(a, inp, dt, t, S) {
        const px = a.x, pz = a.z, fin = a.score >= 100; if (fin) inp = { x: 0, z: a.z > S.end0 - 3 ? -.7 : 0 };
        walk(a, inp, dt, t, S, 6.8); a.x = clamp(a.x, .45 - S.hw, S.hw - .45); a.z = Math.min(a.z, 4);
        S.rows.forEach((q, i) => {
          const c = S.col(a.x), w = q.z + .55;
          if (pz >= w && a.z < w && !S.free(i, c)) {
            if (q.open.includes(c)) { const id = i * 5 + c; S.taken.set(id, t); a.cl.push(id); a.vz *= .55; Bits.burst(S.cx(c), 1.2, q.z, 8, ['#c98a2e', '#8a5a20', CREAM], 5); if (a.me) Snd.bump(9); }
            else { a.z = w + .02; a.vz = 6.5; a.vy = 3; a.on = false; a.stun = .4; a.no.push(i * 5 + c); a.go = -1; if (a.me) { Snd.hit(); buzz(60); } }
          } else if (Math.abs(a.z - q.z) < .54 && c !== S.col(px) && !S.free(i, c)) { a.x = px; a.vx = 0; }
          if (q.bar && a.y < .5 && pz >= q.bar + .45 && a.z < q.bar + .45) { a.z = q.bar + .45; a.vz = 0; }
        });
        if (!fin) a.score = a.z < S.end0 ? 100 + this.dur - t : Math.max(a.score, Math.min(99, Math.round((4 - a.z) * 10) / 10)); if (!fin && a.score >= 100) { Bits.burst(a.x, 2, a.z, 20, [SUN, CORAL, '#ffffff'], 7); if (a.me) Snd.win(); }
      },
      end(S) { return S.A.some(a => a.score >= 100) && S.A.every(a => a.bot || a.score >= 100); },
      ai(a, t, S) {
        const i = S.rows.findIndex(q => a.z > q.z - .6), q = S.rows[i]; if (!q) return { x: 0, z: -1 };
        if (a.ri !== i || !(a.go >= 0) || t > a.nx) {
          a.nx = t + .7 - a.sk * .3; const known = [0, 1, 2, 3, 4].filter(c => S.free(i, c)), hunch = a.r() < a.sk * .3, all = [0, 1, 2, 3, 4].filter(c => !a.no.includes(i * 5 + c) && (!hunch || q.open.includes(c)));
          const best = (known.length ? known : a.ri === i && a.go >= 0 ? [a.go] : all).map(c => [Math.abs(S.cx(c) - a.x) + a.r() * 5 * (known.length ? .2 : 1) + crowd(S, a, S.cx(c), q.z + 1, 1) * .7, c]).sort((u, v) => u[0] - v[0])[0]; a.go = best ? best[1] : a.r() * 5 | 0; a.ri = i;
        }
        const dx = S.cx(a.go) - a.x, wait = Math.abs(dx) > S.dw * .38 && a.z < q.z + 1.3, sp = .8 + a.sk * .19; return { x: clamp(dx * 1.4, -1, 1) * sp, z: wait ? 0 : -sp, p: q.bar && a.on && a.z > q.bar && a.z < q.bar + 1.5 };
      },
      draw(t, S) {
        sky('#0d141f', '#2d4a66'); const f = S.me || S.eye || [...S.A].sort((p, q) => q.score - p.score)[0]; S.cz += (clamp(f.z, S.end0 - 1, 2) - S.cz) * Gfx.ease(.14); const z0 = S.cz, w = S.hw * 2;
        Object.assign(Gfx.cam, { eye: [0, 9.6, z0 + 10.5], at: [0, 0, z0 - 4.2], need: S.hw + 1.2, base: .82 }); low();
        for (let z = 6; z > -72; z -= 3) { if (z > z0 + 14 || z < z0 - 46) continue; Gfx.draw('box', T(0, -.5, z - 1.5, w, 1, 3), (z / 3 & 1) ? STEEL : '#65728a'); for (const s of [-1, 1]) Gfx.draw('box', T(s * (S.hw + .2), -.1, z - 1.5, .4, 1.1, 3), (z / 3 & 1) ? SUN : INK); }
        for (let i = 0; i < 16; i++) { const z = -i * 6 + 8, s = i & 1 ? 1 : -1; if (z > z0 + 4 || z < z0 - 50) continue; Gfx.draw('rbox', T(s * (S.hw + 6 + i * 7 % 5), -4 + i * 5 % 4, z, 4, 4, 4, i), ['#2c3444', '#353f52', '#4a3a2c', '#24474c'][i % 4]); }
        S.rows.forEach((q, i) => {
          if (q.z > z0 + 9 || q.z < z0 - 46) return; const h = q.z > z0 + 1.2 ? .5 : 2.5;
          if (h > 1) Gfx.draw('box', T(0, h + .15, q.z, w + .4, .35, .6), INK);
          for (let c = 0; c <= S.D; c++) Gfx.draw('box', T(c * S.dw - S.hw, h / 2, q.z, .24, h, .6), INK);
          for (let c = 0; c < S.D; c++) { const x = S.cx(c); if (S.free(i, c)) { Gfx.draw('box', T(x, .06, q.z - 1.2, S.dw - .4, .1, 1.7, .15), '#8a5a20'); continue; } Gfx.draw('box', T(x, h / 2, q.z, S.dw - .26, h, .32), i & 1 ? '#b8453a' : '#2f7d8c'); if (h > 1) { Gfx.draw('box', T(x, 1.75, q.z + .17, S.dw * .62, .75, .04), i & 1 ? '#d9685c' : '#4aa0b0'); Gfx.draw('ball', T(x + S.dw * .3, 1.1, q.z + .22, .2), SUN); } }
          if (q.bar) { Gfx.draw('cyl', T(0, .28, q.bar, .42, w, .42, 0, 0, Math.PI / 2), CORAL, .15); for (let k = -2; k <= 2; k++) Gfx.draw('cyl', T(k * w / 5, .28, q.bar, .46, .7, .46, 0, 0, Math.PI / 2), '#ffffff'); }
        });
        if (S.end0 > z0 - 46) { for (let k = 0; k < 20; k++) Gfx.draw('box', T((k % 10 - 4.5) * w / 10, .02, S.end0 - (k / 10 | 0) * .9, w / 10, .05, .9), (k + (k / 10 | 0)) & 1 ? '#ffffff' : INK); for (const s of [-1, 1]) Gfx.draw('cyl', T(s * S.hw, 2, S.end0, .4, 4, .4), SUN); Gfx.draw('box', T(0, 4, S.end0, w, .8, .3), CORAL, .3); }
      }, fmt: s => s >= 100 ? (140 - s).toFixed(1) + 's' : Math.floor(s) + ' m'
    },
    {
      id: 'walls', name: 'Wall rush', kind: '3D', surv: 1, dur: 58, act: 'Jump',
      how: 'Walls sweep the deck. Run to a gap or jump the low parts.', keys: 'Move and jump',
      start(S) {
        const r = rng(S.seed), n = 6; S.hw = S.A.length > 6 ? 7.8 : 6; S.cw = S.hw * 2 / n; S.w = []; let t = .2, last = 2;
        for (let i = 0; t < 56; i++) {
          const v = Math.min(12.5, 5.2 + i * .33), h = Array(n).fill(2), gaps = i < 3 ? 2 : i < 12 ? 1 : 1, lows = i < 2 ? 0 : i % 4 === 3 ? 6 : i < 14 ? 1 : i & 1;
          if (lows === 6) h.fill(1); else { shuffle([0, 1, 2, 3, 4, 5].filter(c => c !== last), r).slice(0, gaps + lows).forEach((c, k) => { h[c] = k < gaps ? 0 : 1; if (!k) last = c; }); }
          S.w.push({ t, v, h }); t += Math.max(1.45, 3.3 - i * .13);
        }
        S.wz = (q, t) => -25 + q.v * (t - q.t); S.col = x => clamp(Math.floor((x + S.hw) / S.cw), 0, n - 1); S.cx = c => (c + .5) * S.cw - S.hw; S.ground = (x, z) => Math.abs(x) < S.hw + .1 && Math.abs(z) < 4.6;
        S.tall = k => k === 2 ? 2.6 : k ? .72 : 0;
      },
      spawn(a, i, n) { const per = Math.ceil(n / 2); a.x = ((i % per) - (per - 1) / 2) * 1.9; a.z = n > 1 ? (i / per | 0) * 2 : 0; a.ang = Math.PI; a.on = true; },
      step(a, inp, dt, t, S) {
        const px = a.x; walk(a, inp, dt, t, S, 7); if (a.done && a.ht) a.score = a.ht; /* swept off by the same wall: whoever it caught later ranks higher */ if (a.y < -.3) return;
        for (const q of S.w) {
          if (t < q.t) break; const z = S.wz(q, t); if (Math.abs(a.z - z) > .8 || a.z < z - .25) continue; const hh = S.tall(q.h[S.col(a.x)]); if (a.y >= hh - .1) continue;
          if (a.y >= S.tall(q.h[S.col(px)]) - .1 && S.col(px) !== S.col(a.x) && a.z < z + .7) { a.x = px; a.vx = 0; continue; }
          if (a.wh !== q) { a.wh = q; a.ht = t; if (a.me) { Snd.bump(8); buzz(40); } } a.z = z + .8; a.vz = Math.max(a.vz, q.v);
        }
      },
      ai(a, t, S) {
        const q = S.w.find(q => t > q.t && S.wz(q, t) < a.z + .7); if (!q) return toward(a, a.x * .7, .5, .6); const left = (a.z - .8 - S.wz(q, t)) / q.v, k = S.w.indexOf(q);
        if (a.wq !== q) { a.wq = q; a.re = t + .15 + (1 - a.sk) * .6 + a.r() * .25; a.bad = a.r() < (.01 + k * .012) * (1.6 - a.sk * 1.2); a.lead = .3 + (a.r() - .5) * (.4 - a.sk * .3); a.go = null; }
        if (t < a.re) return { x: 0, z: 0 };
        if (a.go === null) { let bd = 1e9; q.h.forEach((h, c) => { if (h === 2) return; const d = Math.abs(S.cx(c) - a.x) + (h ? .8 : 0) + crowd(S, a, S.cx(c), a.z, 1) * .8 + a.r() * (1.5 - a.sk); if (d < bd) { bd = d; a.go = c; } }); a.off = (a.r() - .5) * S.cw * .55; }
        const low = q.h[S.col(a.x)] === 1, m = { x: clamp((S.cx(a.go) + a.off - a.x) * 1.6, -1, 1), z: clamp((1.2 - a.z) * .5, -.8, .8) }; if (low && a.on && !a.bad && left < a.lead && left > .02) m.p = 1; return m;
      },
      draw(t, S) {
        sky('#120f22', '#4a2f5e'); const w = S.hw * 2; Object.assign(Gfx.cam, { eye: [0, 11.5, 14.5], at: [0, -.4, -2.6], need: S.hw + 1.4, base: .82 }); low(); scenery(t, S.seed);
        Gfx.draw('box', T(0, -.6, 0, w, 1.2, 9.2), STEEL); Gfx.draw('box', T(0, -.62, 0, w + .4, .7, 9.6), WARM); for (let c = 0; c < 6; c += 2) Gfx.draw('box', T(S.cx(c), .005, 0, S.cw, .02, 9.2), '#65728a');
        for (const s of [-1, 1]) Gfx.draw('box', T(s * (S.hw + .6), -.7, -10, .3, .3, 30), INK);
        for (const q of S.w) {
          if (t < q.t) break; const z = S.wz(q, t); if (z > 13) continue; const y = z > 5 ? -.35 * (z - 5) * (z - 5) : -3 * (1 - clamp((t - q.t) * 2.5, 0, 1));
          q.h.forEach((h, c) => { if (!h) { return; } const H = S.tall(h); Gfx.draw('box', T(S.cx(c), y + H / 2, z, S.cw - .06, H, .8), h === 2 ? '#c94a3f' : SUN, .06); if (h === 2) Gfx.draw('box', T(S.cx(c), y + H - .3, z, S.cw - .05, .25, .84), '#ffffff'); else Gfx.draw('box', T(S.cx(c), y + H - .08, z, S.cw - .05, .1, .84), INK); });
        }
      }, fmt: secs
    },
    {
      id: 'bomb', name: 'Pass the bomb', kind: '3D', surv: 1, dur: 72, act: 'Jump',
      how: 'Touch someone to hand over the bomb. Do not be holding it at zero.', keys: 'Move and jump',
      /* th = fuse number * 1000 + hand-over number. Highest number holds the bomb, so every device agrees */
      start(S) {
        const n = S.A.length, r = rng(S.seed), k = S.k = roomFor(S), len = clamp(56 / Math.max(1, n - 1) - 1.4, 4.6, 9); S.f = []; let t = 1; for (let i = 0; i < n + 2; i++) { const e = t + len * (.88 + r() * .24); S.f.push({ t, e, o: shuffle([...Array(n).keys()], r) }); t = e + 1.4; }
        S.R = 8 * k; S.ground = () => true; S.pil = [0, 1, 2, 3].map(i => { const g = i / 4 * TAU + r() * .8; return [Math.cos(g) * 4.4 * k, Math.sin(g) * 4.4 * k]; }); S.hid = -1; S.since = 0;
        S.fuse = t => { for (let i = S.f.length; i--;) if (t >= S.f[i].t) return i; return -1; };
        S.has = i => { let h = null; for (const a of S.A) if (!a.done && Math.floor((a.th || 0) / 1000) === i + 1 && (!h || a.th > h.th)) h = a; return h; };
      },
      spawn(a, i, n) { circleSpawn(a, i, n, n > 6 ? 6.5 : 5.5); a.th = 0; },
      step(a, inp, dt, t, S) {
        const i = S.fuse(t), f = S.f[i]; let h = f && S.has(i); walk(a, inp, dt, t, S, h === a ? 7.5 : 6.7);
        for (const [x, z] of S.pil) { const dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz); if (d < 1.25 && d > .001) { a.x = x + dx / d * 1.25; a.z = z + dz / d * 1.25; } } keepIn(a, S.R - .3); if (!f) return;
        if (t < f.e) {
          if (!h) { const live = f.o.filter(j => !S.A[j].done); if (live[0] === a.i || t > f.t + .8) { a.th = (i + 1) * 1000 + 1; h = a; } }
          if (h && S.hid !== h.i + i * 100) { S.hid = h.i + i * 100; S.since = t; if (h.me) { Snd.beep(1); buzz(90); } }
          if (h && h !== a && near(a, h) < 1.2 && Math.abs(a.y - h.y) < 1.1 && t - S.since > (a.th === h.th - 1 ? 1.1 : .4)) { a.th = h.th + 1; a.stun = .3; a.vx *= .2; a.vz *= .2; if (a.me) { Snd.hit(); buzz(90); } else if (h.me) Snd.coin(1); }
        } else if (t < f.e + .4) {
          if (S.bm !== i) { S.bm = i; S.bh = h; } h = S.bh; if (!h) return; /* one bang per fuse, whoever held it at zero */
          if (h === a) { Bits.burst(a.x, 1.5, a.z, 40, [CORAL, SUN, INK, '#ffffff'], 9); a.vy = 13; fall(a, t); }
          else if (a.bk !== i && near(a, h) < 3.2) { a.bk = i; const d = near(a, h) || 1; a.vx = (a.x - h.x) / d * 9; a.vz = (a.z - h.z) / d * 9; a.stun = .35; }
        }
      },
      ai(a, t, S) {
        const i = S.fuse(t), h = i >= 0 && S.has(i); if (!h || t > S.f[i].e) return toward(a, a.x * .6, a.z * .6, .5); const sp = .74 + a.sk * .26;
        if (h === a) { let b = null, bd = 1e9; for (const o of others(S, a)) { const d = near(a, o) + (o.th === a.th - 1 ? 3 : 0); if (d < bd) { bd = d; b = o; } } if (!b) return { x: 0, z: 0 }; const m = toward(a, b.x + b.vx * .2 * a.sk, b.z + b.vz * .2 * a.sk, .05); m.x *= sp; m.z *= sp; return m; }
        const d = near(a, h), see = 4 + a.sk * 2.5; if (d > see) return toward(a, a.x * .7, a.z * .7, .8);
        /* run away from the bomb, sliding along the edge instead of into it */
        let x = (a.x - h.x) / (d || 1), z = (a.z - h.z) / (d || 1); const r = Math.hypot(a.x, a.z); if (r > S.R - 2) { const s = Math.sign(x * -a.z + z * a.x) || 1; x = x * .3 - a.z / r * s - a.x / r * .35; z = z * .3 + a.x / r * s - a.z / r * .35; } const l = Math.hypot(x, z) || 1; return { x: x / l * sp, z: z / l * sp, p: a.on && d < 2 && a.r() < .01 };
      },
      draw(t, S) {
        const i = S.fuse(t), f = S.f[i], h = f && S.has(i), k = S.k, left = f ? f.e - t : 9; sky('#160d12', '#5a2a2a'); arenaCam(9.6, 15, 14.8, k); low(); scenery(t, S.seed);
        Gfx.draw('cyl', T(0, -.5, 0, S.R * 2, 1, S.R * 2), STEEL); Gfx.draw('cyl', T(0, -.42, 0, S.R * 2 + .6, .75, S.R * 2 + .6), CORAL); for (const q of [.72, .36]) { Gfx.draw('cyl', T(0, -.04 + (1 - q) * .01, 0, S.R * 2 * q, .1, S.R * 2 * q), STEEL2); Gfx.draw('cyl', T(0, -.03 + (1 - q) * .01, 0, S.R * 2 * q - .5, .1, S.R * 2 * q - .5), STEEL); }
        for (const [x, z] of S.pil) { Gfx.draw('cyl', T(x, .8, z, 1.6, 1.6, 1.6), '#4a3a2c'); Gfx.draw('cyl', T(x, 1.62, z, 1.7, .14, 1.7), SUN); }
        if (h && left > 0) { const p = 1 + .14 * Math.sin(t * (6 + 26 / Math.max(.6, left))), y = h.y + 3.25; Gfx.draw('ball', T(h.x, y, h.z, 1.05 * p), left < 2 && (t * 9 & 1) ? '#ff4a3d' : '#23262d', .1); Gfx.draw('cyl', T(h.x, y + .56 * p, h.z, .26, .2, .26), '#c5cede'); Gfx.draw('ball', T(h.x, y + .8 * p, h.z, .26 + .1 * Math.sin(t * 40)), SUN, 1); Gfx.draw('ring', T(h.x, .06, h.z, 2.1, 1, 2.1), CORAL, .7); Gfx.glow('ball', T(h.x, y, h.z, 2), CORAL, .3); }
      },
      over(c, t, S, W, H) { const i = S.fuse(t), f = S.f[i], h = f && S.has(i); if (!h || t > f.e) return; const w = Math.min(300, W * .62), x = W / 2 - w / 2, y = W > H ? H - 64 : S.top; card(c, x, y, w, 56, h.me ? CORAL : '#2a3345'); fitTxt(c, h.me ? 'You have the bomb' : h.n + ' has the bomb', W / 2, y + 24, 22, w - 24, '#fff'); c.fillStyle = SUN; c.fillRect(x + 14, y + 43, (w - 28) * clamp((f.e - t) / (f.e - f.t), 0, 1), 5); },
      fmt: secs
    },
    {
      id: 'paint', name: 'Paint job', kind: '3D', dur: 32, act: 'Jump',
      how: 'Every tile you cross turns your colour. Buckets splash a big patch.', keys: 'Move and jump',
      start(S) {
        const r = rng(S.seed), g = S.g = S.A.length > 6 ? 11 : 9, s = S.s = 1.75; S.m0 = (g - 1) / 2; S.o = Array(g * g).fill(-1); S.wet = Array(g * g).fill(-9); S.n = S.A.map(() => 0); S.bk = []; for (let t = 4; t < 29; t += S.A.length > 6 ? 2.4 : 3.4) S.bk.push({ t, i: 1 + (r() * (g - 2) | 0), j: 1 + (r() * (g - 2) | 0), got: 0 });
        S.ground = () => true; S.xy = v => (v - S.m0) * s; S.at = v => clamp(Math.round(v / s + S.m0), 0, g - 1);
        S.dab = (i, j, a, t) => { if (i < 0 || j < 0 || i >= g || j >= g) return; const k = j * g + i, o = S.o[k]; if (o === a.i) return; if (o >= 0) S.n[o]--; S.o[k] = a.i; S.wet[k] = t; S.n[a.i]++; };
        /* every device paints for everyone it sees, so all boards match; each player reports their own count */
        S.paint = t => { for (const a of S.A) { const i = S.at(a.x), j = S.at(a.z); if (a.y < .4) S.dab(i, j, a, t); for (const q of S.bk) if (!q.got && t > q.t && t < q.t + 7 && Math.hypot(S.xy(q.i) - a.x, S.xy(q.j) - a.z) < 1.1 && a.y < 1.2) { q.got = t; for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) if (Math.abs(u) + Math.abs(v) < 4) S.dab(q.i + u, q.j + v, a, t); Bits.burst(S.xy(q.i), .6, S.xy(q.j), 22, [COLORS[a.c][1], '#ffffff'], 7); if (a.me) Snd.coin(3); } } };
      },
      spawn(a, i, n) { circleSpawn(a, i, n, n > 6 ? 7 : 5.5); },
      step(a, inp, dt, t, S) { walk(a, inp, dt, t, S, 7.2); const l = S.g * S.s / 2 - .35; a.x = clamp(a.x, -l, l); a.z = clamp(a.z, -l, l); if (S.pt !== t) { S.pt = t; S.paint(t); } a.score = S.n[a.i]; },
      ai(a, t, S) {
        if (!a.go || t > a.nx || Math.hypot(a.go[0] - a.x, a.go[1] - a.z) < .5) {
          a.nx = t + 1.2; let bd = 1e9; a.go = null; const b = S.bk.find(q => !q.got && t > q.t + 1 - a.sk * .7 && t < q.t + 6), n = 8 + (a.sk * 18 | 0); if (b && a.r() < .35 + a.sk * .5) { const d = Math.hypot(S.xy(b.i) - a.x, S.xy(b.j) - a.z); if (d < 6 + a.sk * 5) { a.go = [S.xy(b.i), S.xy(b.j)]; return toward(a, ...a.go, .1); } }
          for (let k = 0; k < n; k++) { const i = a.r() * S.g | 0, j = a.r() * S.g | 0, o = S.o[j * S.g + i], x = S.xy(i), z = S.xy(j), d = Math.abs(Math.hypot(x - a.x, z - a.z) - 2.5) + (o === a.i ? 9 : o < 0 ? .5 : 0) + crowd(S, a, x, z, 2) * 1.5; if (d < bd) { bd = d; a.go = [x, z]; } }
        }
        const m = toward(a, a.go[0], a.go[1], .1), sp = .72 + a.sk * .26; m.x *= sp; m.z *= sp; return m;
      },
      draw(t, S) {
        if (t > 0) S.paint(t); sky('#0b1518', '#28505a'); const g = S.g, z = g * S.s; arenaCam(z / 2 + 1, 18.5, 14, g === 11 ? 1.2 : 1); Gfx.cam.at[2] = -.6; low(); scenery(t, S.seed); Gfx.draw('box', T(0, -.75, 0, z + .5, .9, z + .5), INK);
        for (let k = 0; k < g * g; k++) { const i = k % g, j = k / g | 0, o = S.o[k], w = clamp((t - S.wet[k]) * 5, 0, 1); Gfx.draw('rbox', T(S.xy(i), -.3 + Math.sin(w * Math.PI) * .12, S.xy(j), S.s - .07, .6, S.s - .07), o < 0 ? (i + j) & 1 ? '#8995ab' : '#7a87a0' : COLORS[S.A[o].c][1], o < 0 ? 0 : .12); }
        for (const q of S.bk) { if (q.got || t < q.t || t > q.t + 7 || t > q.t + 5.5 && (t * 9 & 1)) continue; const x = S.xy(q.i), y = .75 + Math.sin(t * 4) * .12 + (1 - clamp((t - q.t) * 2.5, 0, 1)) * 9, Z = S.xy(q.j); Gfx.draw('cyl', T(x, y, Z, .95, .9, .95), '#e8edf5'); Gfx.draw('cyl', T(x, y + .42, Z, .8, .12, .8), ['#ff5a4e', '#2f8fff', '#7ddc3c', '#ffc91f'][(t * 3 | 0) % 4], .4); Gfx.draw('ring', T(x, y + .5, Z, 1, 1, 1, 0, 1.2), INK); Gfx.glow('beam', T(x, 2, Z, 1.5, 4, 1.5), '#ffffff', .12); }
      }, fmt: s => s + ' tiles'
    },
    {
      id: 'snow', name: 'Snow fight', kind: '3D', surv: 1, dur: 60, act: 'Throw', wait: 1,
      how: 'Five hits and you are out. The ice keeps shrinking.', keys: 'Move and throw',
      /* th = throws * 8 + lives. A rival's new throw is replayed here, and only the player hit counts the hit */
      start(S) {
        const k = S.k = roomFor(S); S.R = t => lerp(8.8 * k, 2.6 * k, clamp((t - 6) / 40, 0, 1)); S.ground = (x, z, t) => Math.hypot(x, z) < S.R(t) + .2; S.b = [];
        S.scan = t => {
          for (const a of S.A) { const n = a.th >> 3; if (a.lc === undefined || n < a.lc) a.lc = n; if (n > a.lc) { a.lc = n; const v = a.net && !a.me && !(a.bot && G.host) ? a.net : [a.x, 0, a.z, a.ang], g = v[3]; S.b.push({ x: v[0] + Math.sin(g) * .6, z: v[2] + Math.cos(g) * .6, dx: Math.sin(g) * 14, dz: Math.cos(g) * 14, t, by: a }); } }
          S.b = S.b.filter(b => t - b.t < .9 && !b.hit); for (const b of S.b) { const x = b.x + b.dx * (t - b.t), z = b.z + b.dz * (t - b.t); for (const a of S.A) if (a !== b.by && !a.done && !a.me && !(a.bot && G.host) && a.y > -.5 && Math.hypot(a.x - x, a.z - z) < .7) { b.hit = 1; Bits.burst(x, 1, z, 8, ['#ffffff', '#cfe6ff'], 4); } }
        };
      },
      spawn(a, i, n) { circleSpawn(a, i, n, n > 6 ? 7 : 5.8); a.th = 5; a.cd = .6; a.inv = 0; },
      step(a, inp, dt, t, S) {
        const p = inp.p; walk(a, { x: inp.x, z: inp.z }, dt, t, S, 6.2); a.cd = (a.cd || 0) - dt; a.inv = (a.inv || 0) - dt; if (a.done) return;
        if (p && a.cd <= 0 && !(a.stun > 0)) {
          let g = inp.aim !== undefined ? inp.aim : a.ang; if (inp.aim === undefined) { let best = .6; for (const o of others(S, a)) { const d = near(a, o), w = Math.atan2(o.x + o.vx * d / 18 - a.x, o.z + o.vz * d / 18 - a.z), e = Math.abs(wave(w - a.ang)); if (d < 13 && e < best) { best = e; g = w; } } }
          a.ang = g; a.cd = .9; a.th += 8; if (a.me) Snd.dash();
        }
        if (S.pt !== t) { S.pt = t; S.scan(t); }
        for (const b of S.b) {
          if (b.hit || b.by === a) continue; const x = b.x + b.dx * (t - b.t), z = b.z + b.dz * (t - b.t); if (Math.hypot(a.x - x, a.z - z) > .8 || a.y < -.5) continue; b.hit = 1; Bits.burst(x, 1, z, 12, ['#ffffff', '#cfe6ff'], 5); if (a.inv > 0) continue;
          a.th--; a.inv = 1.3; a.stun = .3; a.vx = b.dx * .55; a.vz = b.dz * .55; if (a.me) { Snd.hit(); buzz(80); } else if (b.by.me) Snd.coin(1); if ((a.th & 7) === 0) { a.vy = 9; fall(a, t); return; }
        }
      },
      ai(a, t, S) {
        const R = S.R(t), r = Math.hypot(a.x, a.z); if (Math.hypot(a.x + a.vx * .3, a.z + a.vz * .3) > R * .84) return toward(a, 0, 0);
        for (const b of S.b) { if (b.by === a) continue; const x = b.x + b.dx * (t - b.t) - a.x, z = b.z + b.dz * (t - b.t) - a.z, d = Math.hypot(x, z), side = (x * b.dz - z * b.dx) / 15; if (d < 5 && x * b.dx + z * b.dz < 0 && Math.abs(side) < 1) { if (b['d' + a.i] === undefined) b['d' + a.i] = a.r() < a.sk * .75; if (b['d' + a.i]) { const s = side > 0 ? -1 : 1; return { x: s * b.dz / 15, z: -s * b.dx / 15 }; } } }
        let o = null, bd = 1e9; for (const q of others(S, a)) { const d = near(a, q) + ((q.i * 7 + a.i * 5) % 4); if (d < bd) { bd = d; o = q; } } if (!o) return toward(a, 0, 0); const d = near(a, o), m = toward(a, o.x, o.z), s = (a.i & 1 ? 1 : -1) * (Math.sin(t * .8 + a.i) > 0 ? 1 : -1), f = d > 6 ? .8 : d < 3.5 ? -.6 : 0, sp = .55 + a.sk * .35;
        const q = { x: (m.x * f - m.z * s * .7) * sp - a.x / R * .4, z: (m.z * f + m.x * s * .7) * sp - a.z / R * .4 }; if (a.cd <= 0 && d < 9 && a.r() < .03 + a.sk * .09) { q.p = 1; q.aim = Math.atan2(o.x + o.vx * d / 15 * a.sk - a.x, o.z + o.vz * d / 15 * a.sk - a.z) + (a.r() + a.r() - 1) * (.6 - a.sk * .4); } return q;
      },
      draw(t, S) {
        S.scan(t); sky('#0c1626', '#4a7399'); arenaCam(9.9, 15, 15, S.k); low(); scenery(t, S.seed); const R = S.R(t) * 2;
        Gfx.draw('cyl', T(0, -.7, 0, R, 1.4, R), '#b7d3ea'); Gfx.draw('cyl', T(0, -.62, 0, R + .3, .8, R + .3), t > 6 && (t * 2 & 1) ? '#ff8c80' : '#6fa3cc'); Gfx.draw('cyl', T(0, -.04, 0, R * .66, .1, R * .66), '#cfe4f5'); Gfx.draw('cyl', T(0, -.03, 0, R * .6, .1, R * .6), '#b7d3ea');
        for (const b of S.b) { const u = t - b.t, x = b.x + b.dx * u, z = b.z + b.dz * u; Gfx.draw('ball', T(x, 1 + Math.sin(u / .9 * Math.PI) * .35, z, .5), '#ffffff', .4); }
      },
      over(c, t, S) { for (const a of S.A) { if (a.done) continue; const p = Gfx.project(a.x, a.y, a.z); if (p[2] < 0) continue; for (let k = 0; k < 5; k++) { disc(c, p[0] + (k - 2) * 10, p[1] + 13, 5, INK); disc(c, p[0] + (k - 2) * 10, p[1] + 13, 3.6, k < (a.th & 7) ? '#ff5a4e' : '#4a5468'); } } },
      fmt: secs
    },
    /* ---------------- 2D ---------------- */
    {
      id: 'split', name: 'Split the loot', kind: '2D', dur: 32.4, act: '', tap: 1,
      how: 'Pick a crate in secret. Everyone who picks the same one shares the cash.', keys: 'Click or tap a crate, or use left and right arrows',
      /* th = round * 10 + pick + 1. z = last round paid, so a stand-in never pays twice */
      start(S) { const r = rng(S.seed), n = S.A.length, m = S.m = n < 4 ? 3 : n < 7 ? 4 : 5; S.L = 5.4; S.r = [...Array(6)].map((_, i) => shuffle([...Array(m)].map((_, k) => Math.round((1 + k * k * .55 + r() * 1.1) * (1 + i * .35) * 2) * 50), r)); S.pick = (a, i) => { const v = a.th || 0; return Math.floor(v / 10) === i && v % 10 ? v % 10 - 1 : -1; }; S.share = (i, k) => { const n = S.A.filter(a => S.pick(a, i) === k).length; return n ? Math.floor(S.r[i][k] / n) : 0; }; S.col = ['#5d6844', '#34546f', '#74262a', '#6a4a8c', '#8a5a20']; },
      spawn(a) { a.th = 0; a.sr = undefined; a.z = -1; },
      step(a, inp, dt, t, S) {
        if (a.sr === undefined) a.sr = a.net ? Math.round(a.net[2]) : -1; const i = Math.min(5, t / S.L | 0), u = t - i * S.L;
        if (u < 3.3) { let k = -1, was = S.pick(a, i); if (inp.tap && a.me) k = hitBox(S.box, inp.tap); else if (inp.step && inp.step[0]) k = was < 0 ? (inp.step[0] > 0 ? 0 : S.m - 1) : (was + inp.step[0] + S.m) % S.m; if (inp.bot >= 0) k = inp.bot; if (k >= 0 && k !== was) { a.th = i * 10 + k + 1; if (a.me) Snd.tick(); } }
        else if (u > 3.8 && a.sr < i) { a.sr = i; const k = S.pick(a, i), v = k < 0 ? 0 : S.share(i, k); a.score += v; if (a.me) v >= S.r[i][k] && v ? Snd.coin(3) : v ? Snd.coin(1) : Snd.lose(); } a.z = a.sr;
      },
      ai(a, t, S) {
        const i = Math.min(5, t / S.L | 0), u = t - i * S.L; if (a.ri !== i) { a.ri = i; a.at = .7 + a.r() * 2.2; a.dn = 0; } if (a.dn || u < a.at) return { x: 0, z: 0 }; a.dn = 1;
        const w = S.r[i].map(v => Math.pow(v, .5 + a.sk * .5)), sum = w.reduce((p, q) => p + q, 0); let q = a.r() * sum, k = 0; while (k < S.m - 1 && q > w[k]) q -= w[k++]; return { x: 0, z: 0, bot: k };
      },
      draw2(c, t, S, W, H) {
        const i = Math.min(5, t / S.L | 0), u = t - i * S.L, show = u > 3.8, m = S.m, cols = W < 620 && H > W ? (m > 3 ? 2 : 3) : m, rows = Math.ceil(m / cols), my = S.me ? S.pick(S.me, i) : -1; fillBG(c, W, H, '#0d1218', show ? '#4a3a16' : '#26384a');
        txt(c, show ? (my < 0 ? 'Shares paid out' : 'You get $' + S.share(i, my)) : u > 3.3 ? 'Locked' : 'Pick a crate', W / 2, S.top + 26, Math.min(34, W * .075), show && my >= 0 ? SUN : '#fff'); txt(c, 'Round ' + (i + 1) + ' of 6', W / 2, S.top + 54, 15, '#9fb0c8');
        const bw = Math.min(300, W * .6); c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(W / 2 - bw / 2, S.top + 70, bw, 6); c.fillStyle = SUN; c.fillRect(W / 2 - bw / 2, S.top + 70, bw * clamp(1 - u / 3.3, 0, 1), 6);
        const y0 = S.top + 86, cw = Math.min(210, (W - 20) / cols), ch = Math.min(270, (H - y0 - 12) / rows), x0 = W / 2, sy = y0 + (H - y0 - 12 - ch * rows) / 2; S.box = [];
        for (let k = 0; k < m; k++) {
          const r = k / cols | 0, inRow = Math.min(cols, m - r * cols), x = x0 + (k % cols - (inRow - 1) / 2) * cw, y = sy + (r + .5) * ch, mine = k === my, w = Math.max(24, Math.min(cw - 26, (ch - 74) * 1.35)), h = w * .62, cy = y - ch / 2 + 14 + h / 2; S.box.push([x - cw / 2 + 4, y - ch / 2 + 4, cw - 8, ch - 8]);
          c.fillStyle = mine ? 'rgba(255,201,31,.2)' : 'rgba(255,255,255,.06)'; c.beginPath(); c.roundRect(x - cw / 2 + 4, y - ch / 2 + 4, cw - 8, ch - 8, 14); c.fill(); if (mine) { c.lineWidth = 3; c.strokeStyle = SUN; c.stroke(); }
          box2(c, x, cy, w, h, S.col[k]); txt(c, '$' + S.r[i][k], x, cy + h / 2 + 18, Math.min(26, cw * .16), CREAM);
          if (show) { const P = S.A.filter(a => S.pick(a, i) === k), s = Math.min(24, (cw - 24) / Math.max(1, P.length)); P.forEach((a, j) => face2(c, x + (j - (P.length - 1) / 2) * s, cy + h / 2 + 46, s * .85, a, 0)); }
        }
      }, fmt: s => '$' + s
    },
    {
      id: 'copy', name: 'Copycat', kind: '2D', dur: 38, act: '', tap: 1,
      how: 'Watch the pads light up, then repeat the pattern. Each one is longer.', keys: 'Click or tap the pads, or use the arrow keys',
      start(S) { const r = rng(S.seed); S.q = [...Array(60)].map(() => { const l = []; while (l.length < 24) { const p = r() * 4 | 0; if (l.length > 1 && l[l.length - 1] === p && l[l.length - 2] === p) continue; l.push(p); } return l; }); S.beat = n => Math.max(.27, .56 - n * .028); S.wait = n => .5 + n * S.beat(n); },
      spawn(a) { a.k = 0; a.len = 3; a.ts = 0; a.in = 0; a.wt = 0; a.fl = -1; a.ft = -9; },
      step(a, inp, dt, t, S) {
        if (a.wt > 0) { a.wt -= dt; if (a.wt <= 0) { a.k++; a.in = 0; a.ts = t; } return; } if (t - a.ts < S.wait(a.len)) return;
        let p = -1; if (inp.tap && a.me) p = hitBox(S.box, inp.tap); else if (inp.step) p = [[0, -1], [1, 0], [0, 1], [-1, 0]].findIndex(d => d[0] === inp.step[0] && d[1] === inp.step[1]); if (inp.bot >= 0) p = inp.bot; if (p < 0) return; a.fl = p; a.ft = t;
        if (p !== S.q[a.k % 60][a.in]) { a.ok = 0; a.wt = 1; if (a.me) { Snd.hit(); buzz(70); } return; } a.score++; if (++a.in >= a.len) { a.score += 2; a.len = Math.min(24, a.len + 1); a.ok = 1; a.wt = .55; if (a.me) Snd.coin(3); } else if (a.me) Snd.land(p);
      },
      ai(a, t, S) { if (a.wt > 0 || t - a.ts < S.wait(a.len) + .25) { a.at = 0; return { x: 0, z: 0 }; } if (t < a.at) return { x: 0, z: 0 }; a.at = t + .24 + (1 - a.sk) * .4 + a.r() * .15; const p = S.q[a.k % 60][a.in]; return { x: 0, z: 0, bot: a.r() < .015 + (1 - a.sk) * .05 + a.len * .006 ? (p + 1) % 4 : p }; },
      draw2(c, t, S, W, H) {
        fillBG(c, W, H, '#0e0f1c', '#2f2a4c'); const a = S.me; if (!a) return watch(c, S, W, H); const u = t - a.ts, b = S.beat(a.len), i = Math.floor((u - .4) / b), watchIt = a.wt <= 0 && u < S.wait(a.len), lit = watchIt ? (i >= 0 && i < a.len && (u - .4) % b < b * .72 ? S.q[a.k % 60][i] : -1) : t - a.ft < .2 ? a.fl : -1;
        if (watchIt && i !== a.sn && a.me) { a.sn = i; if (i >= 0 && i < a.len && t > 0) Snd.land(S.q[a.k % 60][i]); }
        const z = Math.min(W - 24, H - S.top - 90, 520), s = z * .3, cy = S.top + 76 + (H - S.top - 90) / 2, off = z * .335; txt(c, a.wt > 0 ? (a.ok ? 'Got it' : 'Wrong pad') : watchIt ? 'Watch' : 'Your turn', W / 2, S.top + 26, Math.min(36, W * .08), a.wt > 0 ? (a.ok ? '#7bd88a' : '#ff8a80') : watchIt ? '#fff' : SUN);
        for (let k = 0; k < a.len; k++) { const w = Math.min(18, (W - 40) / a.len); c.fillStyle = a.wt > 0 && a.ok || k < a.in ? SUN : 'rgba(255,255,255,.2)'; c.beginPath(); c.roundRect(W / 2 + (k - a.len / 2) * w + 2, S.top + 52, w - 4, 8, 4); c.fill(); }
        S.box = [[0, -1, '#ff5a4e'], [1, 0, '#ffc91f'], [0, 1, '#2f8fff'], [-1, 0, '#5fd068']].map(([dx, dy, col], k) => { const x = W / 2 + dx * off, y = cy + dy * off, on = k === lit, q = s * (on ? 1.08 : 1); c.fillStyle = INK; c.beginPath(); c.roundRect(x - q / 2 - 5, y - q / 2 - 5, q + 10, q + 10, 24); c.fill(); c.globalAlpha = on ? 1 : watchIt ? .32 : .55; c.fillStyle = col; c.beginPath(); c.roundRect(x - q / 2, y - q / 2, q, q, 20); c.fill(); c.globalAlpha = on ? 1 : .7; c.save(); c.translate(x, y); c.rotate(k * Math.PI / 2); c.fillStyle = on ? '#fff' : INK; c.beginPath(); c.moveTo(0, -s * .2); c.lineTo(s * .2, s * .12); c.lineTo(-s * .2, s * .12); c.fill(); c.restore(); c.globalAlpha = 1; return [x - s / 2, y - s / 2, s, s]; });
        txt(c, a.len + '', W / 2, cy, s * .4, CREAM);
      }, fmt: s => s + ' pts'
    },
    {
      id: 'count', name: 'Head count', kind: '2D', dur: 35.2, act: '', tap: 1,
      how: 'Count the one thing you are told to, then pick the number fast.', keys: 'Click or tap a number, or use arrows and Space',
      start(S) {
        const r = rng(S.seed); S.L = 8.8; S.ty = ['crates', 'coins', 'bombs', 'gems']; let was = -1; S.r = [...Array(4)].map((_, i) => {
          let ty = r() * 4 | 0; if (ty === was) ty = (ty + 1) % 4; was = ty; const n = 4 + i * 2 + (r() * 4 | 0), it = []; const add = y => { const sp = .42 + i * .06 + r() * .25; it.push({ y, l: .08 + r() * .84, d: r() < .5 ? -1 : 1, t: .9 + r() * (4.1 - 1.3 / sp), sp, w: r() * 6, h: .02 + r() * .05 }); };
          for (let k = 0; k < n; k++) add(ty); for (let k = 0; k < 6 + i * 4; k++) add((ty + 1 + (r() * 3 | 0)) % 4); const at = r() * 4 | 0, low = Math.max(1, n - at); return { ty, n, it, o: [0, 1, 2, 3].map(k => low + k) };
        });
      },
      spawn(a) { a.cur = 0; a.gain = 0; a.pk = -1; a.pr = -1; },
      step(a, inp, dt, t, S) {
        const i = Math.min(3, t / S.L | 0), u = t - i * S.L, q = S.r[i]; if (a.pr !== i) { a.pr = i; a.pk = -1; a.gain = 0; }
        if (u > 5.1 && u < 7.7 && a.pk < 0) { let k = -1; if (inp.tap && a.me) k = hitBox(S.box, inp.tap); else if (inp.p && !inp.tap) k = a.cur; if (inp.step) a.cur = clamp(a.cur + (inp.step[0] || inp.step[1] * 2), 0, 3); if (inp.bot >= 0) k = inp.bot; if (k >= 0) { a.pk = a.cur = k; const e = Math.abs(q.o[k] - q.n); a.gain = e ? e === 1 ? 200 : 0 : 1000 + Math.round((7.7 - u) / 2.6 * 500); if (a.me) Snd.tick(); } }
        if (u > 7.8 && !a['p' + i]) { a['p' + i] = 1; a.score += a.gain; if (a.me) a.gain >= 1000 ? Snd.coin(3) : Snd.lose(); }
      },
      ai(a, t, S) { const i = Math.min(3, t / S.L | 0), u = t - i * S.L, q = S.r[i]; if (a.ri !== i) { a.ri = i; a.at = 5.5 + (1 - a.sk) * .8 + a.r() * 1.1; } if (u < a.at || a.pk >= 0) return { x: 0, z: 0 }; const g = q.o.indexOf(q.n); return { x: 0, z: 0, bot: a.r() < .3 + a.sk * .5 - i * .06 ? g : clamp(g + (a.r() < .5 ? -1 : 1), 0, 3) }; },
      thing(c, y, x, Y, s, w) {
        if (y === 0) box2(c, x, Y, s, s * .7, '#8a5a20');
        else if (y === 1) { disc(c, x, Y, s * .42, INK); disc(c, x, Y, s * .37, SUN); disc(c, x, Y, s * .27, '#e0a010'); txt(c, '$', x, Y + 1, s * .4, INK); }
        else if (y === 2) { disc(c, x, Y, s * .4, '#8894aa'); disc(c, x, Y, s * .35, '#1b1f27'); c.fillStyle = '#8894aa'; c.fillRect(x - s * .07, Y - s * .5, s * .14, s * .14); disc(c, x + s * .1, Y - s * .55, s * (.08 + .03 * Math.sin(w)), CORAL); disc(c, x - s * .13, Y - s * .12, s * .07, '#5a6478'); }
        else { c.fillStyle = INK; c.beginPath(); c.moveTo(x, Y + s * .48); c.lineTo(x - s * .48, Y - s * .1); c.lineTo(x - s * .26, Y - s * .42); c.lineTo(x + s * .26, Y - s * .42); c.lineTo(x + s * .48, Y - s * .1); c.fill(); c.fillStyle = '#48d6e6'; c.beginPath(); c.moveTo(x, Y + s * .4); c.lineTo(x - s * .4, Y - s * .1); c.lineTo(x - s * .23, Y - s * .35); c.lineTo(x + s * .23, Y - s * .35); c.lineTo(x + s * .4, Y - s * .1); c.fill(); c.fillStyle = '#b6f3fa'; c.beginPath(); c.moveTo(x, Y + s * .4); c.lineTo(x - s * .16, Y - s * .1); c.lineTo(x + s * .16, Y - s * .1); c.fill(); }
      },
      draw2(c, t, S, W, H) {
        const i = Math.min(3, t / S.L | 0), u = t - i * S.L, q = S.r[i], a = S.me; fillBG(c, W, H, '#0d1418', '#2a4038'); const y0 = S.top + 62, h = H - y0 - 10, s = Math.min(74, h * .17, W * .16);
        if (u < 5.1 || !a) { txt(c, 'Count the ' + S.ty[q.ty], W / 2, S.top + 26, Math.min(34, W * .08), SUN); if (u < 1.1) this.thing(c, q.ty, W / 2, y0 + h / 2, s * 2 * (1 - clamp((u - .8) * 3.3, 0, 1)) + .1, 0); }
        if (u < 5.1) { c.save(); c.beginPath(); c.rect(0, y0 - 4, W, h + 14); c.clip(); for (const e of q.it) { const v = (u - e.t) * e.sp; if (v < 0 || v > 1.3) continue; const x = e.d > 0 ? v / 1.2 * (W + s * 2) - s : W + s - v / 1.2 * (W + s * 2); this.thing(c, e.y, x, y0 + s * .6 + (h - s * 1.2) * e.l + Math.sin(u * 6 + e.w) * h * e.h, s, u * 20); } c.restore(); return; }
        if (!a) return watch(c, S, W, H); const show = u > 7.8; txt(c, show ? 'It was ' + q.n : a.pk >= 0 ? 'Locked in' : 'How many ' + S.ty[q.ty] + '?', W / 2, S.top + 26, Math.min(34, W * .08), show ? (a.gain >= 1000 ? '#7bd88a' : '#ff8a80') : '#fff');
        if (!show) { const w = Math.min(320, W * .7); c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(W / 2 - w / 2, S.top + 50, w, 6); c.fillStyle = SUN; c.fillRect(W / 2 - w / 2, S.top + 50, w * clamp((7.7 - u) / 2.6, 0, 1), 6); } else txt(c, a.gain ? '+' + a.gain : 'No points', W / 2, S.top + 54, 18, '#fff');
        const z = Math.min((W - 30) / 2, (h - 10) / 2, 230), cy = y0 + h / 2; S.box = q.o.map((n, k) => { const x = W / 2 + ((k & 1) - .5) * (z + 8), y = cy + ((k >> 1) - .5) * (z + 8), f = show ? (n === q.n ? '#2f9e58' : k === a.pk ? '#b8453a' : '#2a3345') : k === a.pk ? WARM : '#34546f'; c.fillStyle = f; c.beginPath(); c.roundRect(x - z / 2, y - z / 2, z, z, 18); c.fill(); if (KeyNav && k === a.cur && a.pk < 0) { c.lineWidth = 4; c.strokeStyle = SUN; c.stroke(); } txt(c, n, x, y, z * .42, '#fff'); return [x - z / 2, y - z / 2, z, z]; });
      }, fmt: s => s + ' pts'
    }
  );
}
