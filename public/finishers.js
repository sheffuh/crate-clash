/* Crate Clash finishers: whoever wins a minigame plays a short anime style move on everyone else before the results.
   Nothing is sent over the network. The move, its winner and its timing come from the match state every screen already has
   (seed, round, winner, phase clock), so all players see the same one at the same moment.
   To add a move, append to MOVES. A match has at most 12 rounds, so with 12 moves none repeats within a match. */
'use strict';
const Finish = (() => {
  const LEN = 3.6, STILL = 1.8, CUT = 1.1, Y0 = .3, HX = -3.2; /* seconds on screen, seconds of the still version, end of the cut-in, floor height, where the winner starts */
  const D = (...a) => Gfx.draw(...a), L = (...a) => Gfx.glow(...a), pi = Math.PI, SIDE = pi / 2;
  const at = (t, a, b) => clamp((t - a) / (b - a), 0, 1), soft = u => u * u * (3 - 2 * u), out = u => 1 - Math.pow(1 - u, 3), hump = u => Math.sin(clamp(u, 0, 1) * pi);
  let s = null; /* this round's scene */
  const rr = (...k) => hash(s.seed, ...k) % 10007 / 10007;

  /* ---------- building blocks ---------- */
  function seg(a, b, w, col, em = 1) { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z) || .01; D('box', T((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, w, l, Math.atan2(x, z), -Math.asin(clamp(y / l, -1, 1))), col, em); }
  function bolt(a, b, w, col, k) { let p = a; for (let i = 1; i <= 7; i++) { const u = i / 7, j = i < 7 ? .9 : 0, q = [lerp(a[0], b[0], u) + (rr(k, i, 1) - .5) * j, lerp(a[1], b[1], u) + (rr(k, i, 2) - .5) * j, lerp(a[2], b[2], u) + (rr(k, i, 3) - .5) * j]; seg(p, q, w * (1.3 - u * .6), col); p = q; } }
  const orb = (x, y, z, r, c, a = .8) => { L('ball', T(x, y, z, r * 2.4), c, a * .55); L('ball', T(x, y, z, r * 1.5), c, a); D('ball', T(x, y, z, r), '#ffffff', 1); };
  function shock(x, y, z, u, size, c, up) { if (u <= 0 || u >= 1) return; const r = out(u) * size; L('ring', T(x, y, z, r, up ? r : 1 + size * .1, r, 0, up ? SIDE : 0, 0), c, (1 - u) * 1.6); }
  /* blast off: u seconds after being hit, thrown up and away along dx, dz */
  function fly(b, i, u, dx = 1, dz = 0, pw = 1) { if (u <= 0) return [b.x, Y0, b.z, -SIDE, { sad: 1 }]; const v = (9 + rr(i, 5) * 5) * pw; return [b.x + (dx * v + (rr(i, 6) - .5) * 3) * u, Y0 + (8 + rr(i, 7) * 5) * u - 3.2 * u * u, b.z + (dz * v + (rr(i, 8) - .5) * 3) * u, -SIDE, { air: 1, roll: u * (7 + rr(i, 9) * 6) }, Math.max(.05, 1 - u * .35)]; }
  const shiver = (b, i, t, a = .12) => [b.x + Math.sin(t * 70 + i * 2) * a, Y0, b.z, -SIDE, { sad: 1 }];
  const run = (t, a, b, x0, x1) => lerp(x0, x1, soft(at(t, a, b)));
  const chunks = (u, n, c, pw = 9) => { if (u > 0 && u < 1.3) for (let i = 0; i < n; i++) { const a = rr(i, 21) * TAU, v = (.4 + rr(i, 22)) * pw, q = .14 + rr(i, 23) * .3; D('box', T(s.cx + Math.cos(a) * v * u, Y0 + (3 + rr(i, 24) * 8) * u - 9 * u * u, Math.sin(a) * v * u * .7, q, q, q, u * 9 + i, u * 7), c[i % c.length], .35); } };

  /* ---------- the moves ----------
     n name, c two colours, hit when it lands; hero(t) and foe(t, b, i) return [x, y, z, facing, pose, scale]; fx(t, u) draws the effects, u = seconds since the hit */
  const MOVES = [
    { n: 'Comet Barrage', c: ['#ff9a2e', '#ffe08a'], hit: 2.2, near: 1,
      hero: t => [run(t, 1.1, 1.3, HX, s.x0 - 1.7), Y0, 0, SIDE, { run: t < 1.3 ? 1 : 0, punch: t < 2.05 ? Math.sin(t * 60) : 1 }],
      foe: (t, b, i) => t < 1.3 ? null : t < 2.2 ? shiver(b, i, t, .18) : fly(b, i, t - 2.2),
      fx(t, u) { if (t > 1.3 && u < 0) for (let k = 0; k < 16; k++) { const q = t * 7 + k / 16, f = q % 1, g = Math.floor(q), y = .7 + rr(k, g, 1) * 1.9, z = (rr(k, g, 2) - .5) * 3.6, x = lerp(s.x0 - 1.4, s.cx + 1, f); orb(x, y, lerp(0, z, f), .3, this.c[0], .7); seg([x - 1.5 * f, lerp(1.2, y, f * .5), lerp(0, z, f * .5)], [x, y, lerp(0, z, f)], .06, this.c[1]); } shock(s.cx, 1.4, 0, at(u, 0, .6), 9, this.c[0], 1); } },
    { n: 'Skybreaker Rise', c: ['#38c8ff', '#d8f6ff'], hit: 1.75, near: 1,
      hero(t) { const u = t - 1.75; return [run(t, 1.1, 1.35, HX, s.cx - .4), Y0 + (u < 0 ? 0 : hump(u / 1.15) * 6.5), .9, SIDE + (u > 0 && u < 1.1 ? u * 17 : 0), u < 0 ? { run: t > 1.1 && t < 1.35 ? 1 : 0, tilt: at(t, 1.35, 1.6) * .45 } : { cheer: u < 1.1 ? 0 : 1, air: u < 1.1 }]; },
      foe(t, b, i) { const u = t - 1.75; return u < 0 ? t > 1.35 ? shiver(b, i, t, .05) : null : [lerp(b.x, s.cx, at(u, 0, .3) * .4), Y0 + 17 * u, b.z, -SIDE, { air: 1, roll: u * (6 + i) }]; },
      fx(t, u) { if (u < 0) return; const k = 1 - at(u, .7, 1.3); L('beam', T(s.cx, 7, 0, 5 * k, 15, 5 * k), this.c[0], .75 * k); L('cyl', T(s.cx, 7, 0, 2 * k, 15, 2 * k), this.c[1], .8 * k); for (let i = 0; i < 4; i++) shock(s.cx, Y0 + .3 + i * 1.8, 0, at(u, i * .12, i * .12 + .7), 6 - i, this.c[1]); chunks(u, 22, ['#8b99a3', '#4d5962', this.c[0]]); } },
    { n: 'Crimson Crescent', c: ['#ff3b4e', '#ffd0d4'], hit: 2.2,
      hero: t => [run(t, 1.25, 1.38, HX, s.x1 + 1.8), Y0, .6, SIDE, { punch: t > 1.25 && t < 2.9 ? 1 : 0, tilt: t > 1.1 && t < 2.2 ? .25 : 0 }],
      foe: (t, b, i) => t < 1.4 ? null : t < 2.2 ? [b.x, Y0, b.z, -SIDE, {}] : fly(b, i, t - 2.2, .15, -.2, .8),
      fx(t, u) { const h = s.h; if (t < 2.9) { const x = h[0] + .35, y = 1.05; seg([x, y, h[2]], [x + 1.9, y + (t < 1.25 ? 1 : .15), h[2] + .2], .09, '#f2f6ff', .9); D('box', T(x, y, h[2], .12, .34, .34), '#2b2f36'); }
        if (t > 1.27 && t < 1.8) seg([HX, 1.2, .6], [s.x1 + 1.8, 1.2, .6], .22 * (1 - at(t, 1.38, 1.8)), this.c[1]);
        if (u > 0 && u < .9) for (let k = 0; k < 3; k++) { const v = at(u, k * .07, k * .07 + .55); if (v > 0 && v < 1) { const r = 1.8 + k * .7 + v * 2.2, a0 = k * 2.1 - .7; let p = null; for (let j = 0; j <= 14; j++) { const a = a0 + j / 14 * 2.5, q = [s.cx + Math.cos(a) * r, 1.6 + Math.sin(a) * r * .75, .8]; if (p) seg(p, q, .34 * hump(j / 14) * (1 - v) + .02, k & 1 ? this.c[1] : this.c[0]); p = q; } } } } },
    { n: 'Falling Star Heel', c: ['#ff6a1f', '#ffd257'], hit: 2.05,
      hero(t) { if (t < 1.1) return [HX, Y0, 0, SIDE, {}]; if (t < 1.5) return [HX, Y0 + out(at(t, 1.1, 1.5)) * 15, 0, SIDE, { air: 1 }]; const f = at(t, 1.7, 2.05); return [lerp(s.cx - 8, s.cx, f), lerp(15, Y0, f), 0, SIDE, f < 1 ? { air: 1, roll: -.7 } : { cheer: t > 2.7 }]; },
      foe(t, b, i) { const a = Math.atan2(b.z, b.x - s.cx + .01) + (rr(i, 3) - .5); return t < 1.5 ? null : t < 2.05 ? [b.x, Y0, b.z, -SIDE, { sad: 1 }] : fly(b, i, t - 2.05, Math.cos(a), Math.sin(a) * .7 - .2); },
      fx(t, u) { const h = s.h; if (t > 1.7 && u < 0) { orb(h[0], h[1] + .4, 0, 1.3, this.c[0]); for (let k = 1; k < 9; k++) L('ball', T(h[0] - k * .8, h[1] + k * 1.45, 0, 3 - k * .27), k & 1 ? this.c[0] : this.c[1], .6 - k * .05); } shock(s.cx, Y0 + .2, 0, at(u, 0, .7), 15, this.c[0]); shock(s.cx, Y0 + .5, 0, at(u, .1, .9), 10, this.c[1]); if (u > 0 && u < .6) L('ball', T(s.cx, .6, 0, 9 * out(u / .6)), this.c[0], 1 - u / .6); chunks(u, 34, ['#6d7780', '#3e464d', this.c[1]], 11); } },
    { n: 'Storm Lance', c: ['#ffe93b', '#fffbd0'], hit: 1.8,
      hero: t => [HX, Y0, 0, SIDE, { cheer: 0, air: t > .4 && t < 1.5, punch: t > 1.5 && t < 2.6 ? 1 : 0 }],
      foe: (t, b, i) => t < 1.8 ? null : t < 2.35 ? shiver(b, i, t, .22) : fly(b, i, t - 2.35),
      fx(t, u) { const f = Math.floor(t * 18); if (t < 1.5) { bolt([HX + 1, 13, -1], [HX, 3.3, 0], .12, this.c[1], f); const g = at(t, .2, 1); seg([HX - 1.8 * g, 3.3, 0], [HX + 1.8 * g, 3.3, 0], .2, this.c[0]); L('ball', T(HX, 3.3, 0, 3.4 * g, 1.6, 1.6), this.c[0], .6); } else if (u < 0) { const x = lerp(HX, s.cx, at(t, 1.5, 1.8)); seg([x - 2, 1.7, 0], [x + 1.6, 1.2, 0], .24, this.c[1]); L('ball', T(x, 1.4, 0, 5, 1.8, 1.8), this.c[0], .8); }
        if (u > 0 && u < .6) for (let k = 0; k < 5; k++) { const x = s.cx + (rr(k, f, 1) - .5) * 6, z = (rr(k, f, 2) - .5) * 3; bolt([x + rr(k, f, 3) * 2, 13, z], [x, Y0, z], .16, k & 1 ? this.c[0] : this.c[1], f * 9 + k); L('ball', T(x, Y0, z, 2.2), this.c[0], .7); } shock(s.cx, Y0 + .3, 0, at(u, .5, 1.1), 11, this.c[0]); } },
    { n: 'Nova Cannon', c: ['#4b7bff', '#cfe0ff'], hit: 1.6,
      hero: t => [HX - (t > 1.55 ? .5 * out(at(t, 1.55, 2)) : 0), Y0, 0, SIDE, { punch: t < 2.8 ? 1 : 0, both: 1, tilt: t > 1.5 && t < 2.7 ? -.15 : 0 }],
      foe(t, b, i) { const u = t - 1.6; return u < 0 ? t > 1.4 ? shiver(b, i, t, .06) : null : [b.x + u * u * 9 + u * 2, Y0 + .7 * at(u, 0, .3) + Math.sin(u * 9 + i) * .3, b.z, -SIDE, { air: 1, roll: u * (4 + i % 3 * 2) }]; },
      fx(t, u) { const x = HX + 1.1, y = 1.15; if (u < 0) { const g = at(t, .1, 1.5); orb(x, y, 0, .15 + g * .6 + Math.sin(t * 40) * .05, this.c[0]); for (let k = 0; k < 18; k++) { const f = 1 - (t * 1.6 + k / 18) % 1, a = rr(k, 1) * TAU, b = rr(k, 2) * pi; D('ball', T(x + Math.cos(a) * Math.sin(b) * f * 3, y + Math.cos(b) * f * 2.4, Math.sin(a) * Math.sin(b) * f * 3, .1), this.c[1], 1); } } else { const k = Math.min(1, u * 12) * (1 - at(u, .95, 1.25)), w = (1.5 + Math.sin(t * 50) * .15) * k; if (k > 0) { L('cyl', T(x + 17, y + .2, 0, w * 2, 34, w * 2, 0, 0, SIDE), this.c[0], .8); L('cyl', T(x + 17, y + .2, 0, w * 1.4, 34, w * 1.4, 0, 0, SIDE), this.c[0], 1); D('cyl', T(x + 17, y + .2, 0, w * .6, 34, w * .6, 0, 0, SIDE), '#ffffff', 1); orb(x, y + .2, 0, 1 * k, this.c[0]); for (let r = 0; r < 4; r++) { const f = (t * 3 + r / 4) % 1; L('ring', T(x + f * 13, y + .2, 0, 2.4 + f * 2, 1.4, 2.4 + f * 2, 0, 0, SIDE), this.c[1], (1 - f) * k); } } } } },
    { n: 'Blossom Tempest', c: ['#ff7fbf', '#ffe1f0'], hit: 1.45,
      hero: t => [HX, Y0, 0, SIDE + (t > 1 && t < 1.45 ? at(t, 1, 1.45) * TAU : 0), { punch: t > 1.45 && t < 2.6 ? 1 : 0 }],
      foe(t, b, i) { const u = t - 1.45; if (u < 0) return t > 1.2 ? [b.x, Y0, b.z, -SIDE, { sad: 1 }] : null; if (u > 1.1) return fly({ x: s.cx + Math.cos(i * 2.4 + 9) * 2, z: 0 }, i, u - 1.1, i & 1 ? 1 : -.4, -.3).map((v, k) => k === 1 ? v + 3.4 : v); const k = soft(at(u, 0, .4)), a = i * 2.4 + u * 8; return [lerp(b.x, s.cx + Math.cos(a) * 2, k), Y0 + soft(u / 1.1) * 3.4, lerp(b.z, Math.sin(a) * 2, k), a, { air: 1 }]; },
      fx(t, u) { for (let i = 0; i < 90; i++) { const h = rr(i, 1), g = at(t, .2, 1.2), k = soft(at(t, 1.15, 1.5)), a = rr(i, 2) * TAU + t * (5 + h * 4), y = (h * 6 + t * (1 + rr(i, 3) * 2)) % 6.5, r = (.7 + y * .45) * (1 + rr(i, 4) * .4) * (1 + 3 * at(u, 1.05, 1.7)); if (rr(i, 5) > g) continue; D('rbox', T(lerp(HX, s.cx, k) + Math.cos(a) * r, Y0 + y, Math.sin(a) * r, .24, .05, .16, a, t * 5 + i, t * 3), i & 1 ? this.c[0] : this.c[1], .5); } if (u > 0 && u < 1.2) for (let k = 0; k < 4; k++) L('ring', T(s.cx, .8 + k * 1.4, 0, 2.6 + k * 1.2, 1, 2.6 + k * 1.2, t * 9, .12, 0), this.c[0], .5 * (1 - at(u, .9, 1.2))); } },
    { n: 'Shadow Parade', c: ['#9a5cff', '#e2d0ff'], hit: 2.25,
      hero: t => t > 1.1 && t < 2.1 ? [s.cx, Y0 + 40, 0, 0, {}] : t < 1.1 ? [HX, Y0, 0, SIDE, {}] : [s.cx, Y0 + (1 - at(t, 2.1, 2.25)) * 7, .4, SIDE, t < 2.25 ? { air: 1 } : { cheer: t > 2.75 }],
      foe: (t, b, i) => t < 1.3 ? null : t < 2.25 ? shiver(b, i, t, t > 1.5 ? .16 : .02) : fly(b, i, t - 2.25, Math.cos(i * 2.4), Math.sin(i * 2.4) * .6 - .3),
      fx(t, u) { if (t > 1.1 && u < 0) for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + .4, g = soft(at(t, 1.45 + k * .07, 1.62 + k * .07)), R = 4.8 * (1 - 2 * g), x = s.cx + Math.cos(a) * R * 1.2, z = Math.sin(a) * R * .8, p = at(t, 1.1 + k * .03, 1.25 + k * .03); if (p) { drawChar(x, Y0, z, Math.atan2(-Math.cos(a), -Math.sin(a)), s.p.c, s.p.h, t + k, { run: 1, punch: g > 0 ? 1 : 0 }, .92 * p); L('ball', T(x, 1.2, z, 2.4 * (1.6 - p * .6)), this.c[0], .45); if (g > 0 && g < 1) seg([s.cx + Math.cos(a) * 5.7, 1.2, Math.sin(a) * 3.8], [x, 1.2, z], .1, this.c[1]); } } shock(s.cx, Y0 + .3, 0, at(u, 0, .7), 13, this.c[0]); chunks(u, 18, [this.c[0], '#2a1d42'], 9); } },
    { n: 'Frost Bloom', c: ['#7fe3ff', '#f0fcff'], hit: 2.3,
      hero: t => [HX, Y0, 0, SIDE, { punch: t > 1.05 && t < 2.3 ? 1 : 0, both: 1, tilt: t > 1.05 && t < 2.3 ? .5 : 0, cheer: 0 }],
      foe: (t, b, i) => t < 1.4 ? null : t < 2.3 ? [b.x, Y0 + .25, b.z, -SIDE, { sad: 1, still: 1 }] : fly(b, i, t - 2.3, .7, 0, .8),
      fx(t, u) { if (u < 0) { for (let k = 0; k < 13; k++) { const f = k / 12, x = lerp(HX + .9, s.x1 + .8, f), g = out(at(t, 1.1 + f * .35, 1.3 + f * .35)); if (g) for (const z of [-1, 1]) D('cone', T(x, Y0 + g * .5, z * (.35 + f * 1.9) + (rr(k, z + 2) - .5) * .5, .5, 1.3 * g * (.7 + rr(k, 4)), .5, k, z * .3, (rr(k, 5) - .5) * .6), k & 1 ? this.c[0] : this.c[1], .4); } s.foes.forEach((b, i) => { const g = out(at(t, 1.4 + i * .03, 1.6 + i * .03)); if (!g) return; L('rbox', T(b.x, 1.4 * g, b.z, 1.7, 2.6 * g, 1.6, .2), this.c[0], .26); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + i; D('cone', T(b.x + Math.cos(a) * .85, Y0 + .4 * g, b.z + Math.sin(a) * .85, .4, (1 + rr(i, k)) * g, .4, 0, Math.sin(a) * .4, -Math.cos(a) * .4), k & 1 ? '#bdf0ff' : this.c[1], .35); } }); } chunks(u, 60, [this.c[0], this.c[1], '#bdf0ff'], 9); shock(s.cx, 1.2, 0, at(u, 0, .6), 10, this.c[0], 1); } },
    { n: 'Black Sun', c: ['#b03bff', '#ffb35c'], hit: 2.4,
      hero: t => [HX, Y0 + soft(at(t, .9, 1.4)) * 1.1 * (1 - at(t, 2.6, 2.9)), 0, SIDE, { cheer: 0, air: t > .9 && t < 2.8, punch: 0 }],
      foe(t, b, i) { const u = at(t, 1.5, 2.25); if (t < 1.3) return null; if (t > 2.4) return fly({ x: s.cx, z: 0 }, i, t - 2.4, Math.cos(i * 2.4), Math.sin(i * 2.4) * .5).map((v, k) => k === 1 ? v + 2 : v); const k = u * u, a = Math.atan2(b.z, b.x - s.cx) + k * 9, r = Math.hypot(b.x - s.cx, b.z) * (1 - k) + (k > 0 ? hump(k) : 0); return [s.cx + Math.cos(a) * r, lerp(Y0, 3.2, soft(u)), Math.sin(a) * r, -SIDE, { air: u > 0, roll: k * 12, sad: 1 }, .92 * (1 - k * .92)]; },
      fx(t, u) { const g = out(at(t, 1.1, 1.5)) * (u < 0 ? 1 + .12 * Math.sin(t * 30) * at(t, 2.1, 2.4) : 1 - at(u, 0, .1)); if (g > 0 && t > 1.1) { D('ball', T(s.cx, 3.4, 0, 2.2 * g), '#050208', 1); L('ball', T(s.cx, 3.4, -1.2, 5.5 * g), this.c[0], .9); L('ring', T(s.cx, 3.4, 0, 5.2 * g, 1.2, 5.2 * g, t * 3, .35, .2), this.c[1], 1.4); L('ring', T(s.cx, 3.4, 0, 6.6 * g, .8, 6.6 * g, -t * 2, .35, .2), this.c[0], 1); for (let k = 0; k < 24; k++) { const f = 1 - (t * 1.4 + k / 24) % 1, a = rr(k, 1) * TAU + f * 4; D('box', T(s.cx + Math.cos(a) * f * 6, 3.4 + (rr(k, 2) - .5) * 5 * f, Math.sin(a) * f * 4, .14, .14, .14, a), k & 1 ? this.c[0] : this.c[1], .9); } } if (u > 0 && u < .6) L('ball', T(s.cx, 3.2, 0, 13 * out(u / .6)), this.c[1], 1 - u / .6); shock(s.cx, 3.2, 0, at(u, 0, .7), 14, this.c[0], 1); } },
    { n: 'Titan Hand', c: ['#ffc93b', '#fff2c4'], hit: 2.05,
      hero: t => [HX, Y0, 1, SIDE, { punch: t > 1.7 && t < 2.6 ? 1 : 0, air: t > 1 && t < 1.7 }],
      foe: (t, b, i) => t < 1.4 ? null : t < 2.05 ? [b.x, Y0, b.z, -SIDE, { sad: 1 }] : fly(b, i, t - 2.05, b.z < 0 ? -.3 : .6, .5),
      fx(t, u) { const g = soft(at(t, .9, 1.5)) * (1 - at(t, 2.6, 3)); if (g > 0) { drawChar(HX + 1.5, -9 + 9 * g, -6, .55, s.p.c, s.p.h, t, { air: 1 }, 3.6); L('ball', T(HX + 1.5, 4, -6.5, 15 * g, 13 * g, 6), this.c[0], .55); } const f = at(t, 1.75, 2.05); if (t > 1.3 && t < 2.75) { const y = lerp(10, 1.7, f * f) + at(t, 2.35, 2.75) * 12, c = COLORS[s.p.c][1]; D('rbox', T(s.cx, y, 0, 4.6, 2.8, 3.6), c, .15); for (let k = 0; k < 4; k++) D('rbox', T(s.cx - 1.65 + k * 1.1, y - .35, 1.7, 1, 2, .9), shade(c, .25), .15); L('ball', T(s.cx, y, 0, 8, 5.4, 6), this.c[0], .35); } shock(s.cx, Y0 + .2, 0, at(u, 0, .8), 16, this.c[0]); chunks(u, 40, ['#6d7780', '#3e464d', this.c[0]], 12); } },
    { n: 'One Finger Farewell', c: ['#5fe08a', '#eafff0'], hit: 2.3, near: 1,
      hero: t => [run(t, 1.1, 1.7, HX, s.x0 - 1.25), Y0, 0, SIDE, { run: t > 1.1 && t < 1.7 ? .5 : 0, punch: t > 1.85 && t < 2.7 ? 1 : 0 }],
      foe: (t, b, i) => t < 2.3 ? [b.x, Y0, b.z, -SIDE, {}] : fly(b, i, t - 2.3, 1.5, 0, 1.4),
      fx(t, u) { if (t > 1.85 && u < 0) { orb(s.x0 - .6, 1.1, 0, .1 + .06 * Math.sin(t * 30), this.c[0]); } for (let k = 0; k < 4; k++) shock(s.x0 + k * 1.6, 1.4, 0, at(u, k * .06, k * .06 + .5), 6 + k * 2.5, k & 1 ? this.c[1] : this.c[0], 1); if (u > 0 && u < .5) L('cone', T(s.x0 + 5, 1.6, 0, 9, 11, 9, 0, 0, SIDE), this.c[0], .8 * (1 - u / .5)); chunks(u, 16, ['#6d7780', this.c[0]], 9); } }
  ];

  /* every move is dealt once, in an order set by the match, before any comes round again */
  const deals = { k: null, l: [] };
  function pick(seed, rd) { if (deals.k !== seed) { deals.k = seed; deals.l = shuffle(MOVES.map((_, i) => i), rng(hash(seed, 4242))); } return deals.l[rd % MOVES.length]; }
  function scene() {
    const g = G.g, w = g.W[g.rd] || 0, k = [g.seed, g.rd, w, g.P.length].join(); if (s && s.k === k) { s.p = g.P[w] || g.P[0]; return s; }
    const n = g.P.length - 1, rows = Math.min(3, Math.max(1, n)), foes = g.P.map((_, i) => i).filter(i => i !== w).map((i, j) => { const r = j % rows, c = j / rows | 0; return { i, x: 2 + c * 1.6 + (r & 1) * .5, z: rows < 2 ? 0 : (r - (rows - 1) / 2) * 1.7 }; }), xs = foes.map(f => f.x);
    const x0 = Math.min(...xs, 2.5), x1 = Math.max(...xs, 2.5); return s = { k, w, p: g.P[w] || g.P[0], seed: hash(g.seed, g.rd, 77), m: MOVES[pick(g.seed, g.rd)], foes, x0, x1, cx: (x0 + x1) / 2, mid: (HX + x1) / 2, h: [HX, Y0, 0], said: {} };
  }
  const span = () => calm.matches ? STILL : LEN, on = () => !!G.g && G.g.ph === 'res' && phT() < span();
  const once = (t, at, k, f) => { if (t >= at && !s.said[k]) { s.said[k] = 1; if (t < at + .4) f(); } };

  /* ---------- camera ---------- */
  const mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
  function shot(t) {
    const tall = Gfx.w / Gfx.h < .95, h = s.h, wide = tall ? { e: [-6.5, 6.5, 13], a: [s.mid, 2, 0], n: 5.8 } : { e: [s.mid - .6, 3.2, 13.5], a: [s.mid, 2.4, 0], n: (s.x1 - HX) / 2 + 2.2 };
    const close = { e: [HX + 2.4, 1.7, 6.2], a: [HX + .2, 1.5, 0], n: 1.9 }, end = { e: [h[0] + 2.2, 1.2, 7], a: [h[0], 2, h[2]], n: 2.3 }, u = soft(at(t, CUT - .15, CUT + .2)), v = soft(at(t, 2.95, 3.3));
    const q = (k, z) => lerp(lerp(close[k], wide[k], u), end[k], z), hit = t - s.m.hit, sh = hit > 0 ? Math.exp(-hit * 5) * .5 : 0, j = k => Math.sin(t * 90 + k * 2.1) * sh;
    const E = mix(mix(close.e, wide.e, u), end.e, v), A = mix(mix(close.a, wide.a, u), end.a, v);
    Object.assign(Gfx.cam, { eye: [E[0] + j(1), E[1] + j(2), E[2]], at: [A[0] + j(1), A[1] + j(3), A[2]], need: q('n', v), base: .5, ox: 0, oy: 0, rays: 0, top: '#0d1016', bot: '#2a2f38', dim: hit > 0 ? lerp(.68, 1, at(hit, .3, .9)) : lerp(.85, .62, at(t, 0, .5)) }); Gfx.setCam();
  }

  /* ---------- ink: speed lines, cut-in, title ---------- */
  function lines(x, y, a, col, t, n = 46) { const W = Gfx.w, H = Gfx.h, R = Math.hypot(W, H), f = Math.floor(t * 14); cx.globalAlpha = a; cx.fillStyle = col; cx.beginPath(); for (let i = 0; i < n; i++) { const q = (i + rr(i, f, 41)) / n * TAU, w = .006 + rr(i, f, 42) * .016, r = R * (.3 + rr(i, f, 43) * .22); cx.moveTo(x + Math.cos(q) * r, y + Math.sin(q) * r); cx.lineTo(x + Math.cos(q - w) * R, y + Math.sin(q - w) * R); cx.lineTo(x + Math.cos(q + w) * R, y + Math.sin(q + w) * R); } cx.fill(); cx.globalAlpha = 1; }
  function cutIn(t) {
    const i = out(at(t, .12, .3)), o = at(t, CUT - .16, CUT + .02); if (!i || o >= 1) return; const W = Gfx.w, H = Gfx.h, h = Math.min(H * .34, W * .5) * i * (1 - o), y = H * .46, k = W * .06, c = COLORS[s.p.c][1], css = v => `rgb(${shade(c, v).map(q => Math.round(q * 255)).join()})`;
    cx.save(); cx.beginPath(); cx.moveTo(-9, y - h / 2 + k / 2); cx.lineTo(W + 9, y - h / 2 - k / 2); cx.lineTo(W + 9, y + h / 2 - k / 2); cx.lineTo(-9, y + h / 2 + k / 2); cx.closePath(); cx.fillStyle = UI.dark; cx.fill(); cx.strokeStyle = s.m.c[0]; cx.lineWidth = 8; cx.stroke(); cx.clip();
    cx.fillStyle = s.m.c[0]; for (let q = 0; q < 26; q++) { const yy = y + (rr(q, 51) - .5) * h * 1.3, l = W * (.2 + rr(q, 52) * .4), x = W * 1.3 - (t * (2 + rr(q, 53) * 2) + rr(q, 54)) % 1.3 * W * 1.7; cx.globalAlpha = .25 + rr(q, 55) * .4; cx.fillRect(x, yy, l, 1 + rr(q, 56) * 4); } cx.globalAlpha = 1;
    /* the winner's crate face, close up, with narrowed eyes */
    const z = Math.min(H * .34, W * .29), fx = lerp(-z, W * .24, out(at(t, .16, .42))) + t * 8, fw = z * 1.5; cx.translate(fx, y); cx.rotate(-.05); cx.fillStyle = css(0); cx.fillRect(-fw / 2, -z, fw, z * 2); cx.fillStyle = css(-.32); cx.fillRect(-fw / 2, -z * .62, fw, z * .2); cx.fillRect(-fw / 2, z * .4, fw, z * .2); cx.fillStyle = 'rgba(0,0,0,.35)'; cx.fillRect(fw / 2 - 10, -z, 10, z * 2);
    for (const d of [-1, 1]) { const ex = d * z * .3, ew = z * .19, eh = z * .23; cx.save(); cx.beginPath(); cx.moveTo(ex - ew * 1.2, -(d > 0 ? .1 : .75) * eh); cx.lineTo(ex + ew * 1.2, -(d > 0 ? .75 : .1) * eh); cx.lineTo(ex + ew * 1.2, z); cx.lineTo(ex - ew * 1.2, z); cx.closePath(); cx.clip(); cx.fillStyle = '#fff'; cx.beginPath(); cx.ellipse(ex, 0, ew, eh, 0, 0, TAU); cx.fill(); cx.fillStyle = s.m.c[0]; cx.beginPath(); cx.ellipse(ex + ew * .15, 0, ew * .62, eh * .7, 0, 0, TAU); cx.fill(); cx.fillStyle = '#120a18'; cx.beginPath(); cx.ellipse(ex + ew * .15, 0, ew * .3, eh * .42, 0, 0, TAU); cx.fill(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(ex + ew * .4, -eh * .1, ew * .16, 0, TAU); cx.fill(); cx.restore(); cx.strokeStyle = '#120a18'; cx.lineWidth = z * .05; cx.beginPath(); cx.moveTo(ex - ew * 1.2, -(d > 0 ? .1 : .75) * eh); cx.lineTo(ex + ew * 1.2, -(d > 0 ? .75 : .1) * eh); cx.stroke(); }
    cx.restore(); const tx = lerp(W * 1.4, W * .68, out(at(t, .25, .5))), room = W * .5; if (o < .5) { fitTxt(cx, s.m.n, tx, y - h * .06, Math.min(64, W * .1), room, '#fff', UI.dark); fitTxt(cx, s.p.n, tx, y + Math.min(64, W * .1) * .75, Math.min(26, W * .045), room, s.m.c[1], UI.dark); }
  }
  function title(u, line) { const W = Gfx.w, H = Gfx.h, z = Math.min(76, W * .115, H * .14); if (u <= 0) return; cx.save(); cx.globalAlpha = Math.min(1, u * 2); cx.translate(W / 2, H * .82); cx.scale(1 + (1 - out(u)) * .7, 1 + (1 - out(u)) * .7); cx.rotate(-.03); fitTxt(cx, s.m.n, 0, 0, z, W * .86, s.m.c[1], UI.dark); fitTxt(cx, line, 0, z * .85, Math.min(26, W * .05), W * .86, '#fff', UI.dark); cx.restore(); }

  function draw(tm) {
    scene(); const t = phT(), m = s.m, line = `${s.p.n} wins ${GAMES[G.g.mi].name}`;
    if (calm.matches) { /* reduced motion: one still picture, no camera moves, flashes, shaking or flying */
      s.h = [0, Y0, 0]; Object.assign(Gfx.cam, { eye: [2, 2.2, 9], at: [0, 2.1, 0], need: 3, base: .55, ox: 0, oy: 0, rays: 0, top: '#0d1016', bot: '#2a2f38', dim: .85 }); Gfx.setCam(); set(1, 6); drawChar(0, Y0, 0, 0, s.p.c, s.p.h, .3, { air: 1 }, 1.15); L('beam', T(0, 3, -.5, 4, 6, 3), m.c[0], .5); once(t, 0, 'end', result); title(1, line); return;
    }
    s.h = m.hero(t); shot(t); set(tm, 7); const h = s.h, u = t - m.hit;
    if (t < CUT) L('beam', T(h[0], 2.4, h[2], 2.2 + Math.sin(t * 30) * .2, 4.6, 2.2), m.c[0], .7);
    const pose = t > 2.95 ? { cheer: 1 } : h[4], turn = t < CUT ? .45 : t > 2.95 ? lerp(SIDE, .2, soft(at(t, 2.95, 3.15))) : h[3]; if (h[1] < 30) drawChar(h[0], h[1], h[2], turn, s.p.c, s.p.h, tm, pose, 1);
    s.foes.forEach((b, i) => { const p = G.g.P[b.i], q = m.foe(t, b, i) || [b.x, Y0, b.z, -SIDE, {}]; if (p && q[1] < 26 && (q[5] ?? 1) > .06) drawChar(q[0], q[1], q[2], q[3], p.c, p.h, q[4].still ? 1 : tm + i, q[4], q[5] ?? .92); });
    m.fx(t, u);
    const f = Gfx.project(s.cx, 1.5, 0); if (t > CUT && t < m.hit + .5) lines(f[0], f[1], u > 0 ? .75 * (1 - u / .5) : .32, u > 0 ? m.c[1] : '#ffffff', t); if (t > 3) lines(Gfx.w / 2, Gfx.h * .42, .3, m.c[0], t);
    if (u > 0 && u < .25) { cx.globalAlpha = .45 * (1 - u / .25); cx.fillStyle = m.c[1]; cx.fillRect(0, 0, Gfx.w, Gfx.h); cx.globalAlpha = 1; } /* one soft flash per move */
    cutIn(t); title(at(t, 3, 3.25), line);
    once(t, .12, 'cut', () => { Snd.tone(220, .5, 'sawtooth', .3, 880); Snd.tone(1320, .3, 'triangle', .4, 1760, .16); }); once(t, CUT, 'go', () => Snd.dash()); once(t, m.hit, 'hit', () => { Snd.tone(160, .7, 'sawtooth', .7, 28); Snd.tone(90, .9, 'triangle', 1, 24); Snd.tone(900, .25, 'square', .2, 90); buzz(s.w === G.seat ? 120 : 50); }); once(t, 2.95, 'end', result);
  }
  const result = () => { s.w === G.seat ? Snd.win() : Snd.lose(); };
  return { LEN, MOVES, pick, on, span, draw };
})();
