/* Shared scenery for the hub and Brooklyn: trees, bushes, flowers, streetlights, cars, and signs that are part of the world.
   Everything here is drawn inside a Gfx.bake, so it is worked out once. Load before hub.js. Wind: a glow below zero (see gfx.js) */
'use strict';
const Props = (() => {
  const D = (...a) => Gfx.draw(...a), rnd = seed => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }, pick = (l, n) => l[(n % l.length + l.length) % l.length];

  /* ---------- shapes. Each is a list of points and normals ---------- */
  const tri = (o, a, b, c, n) => { for (const p of [a, b, c]) o.push(...p, ...(typeof n === 'function' ? n(p) : n)); };
  const quad = (o, a, b, c, d, n) => { tri(o, a, b, c, n); tri(o, a, c, d, n); };
  /* a lumpy round crown */
  const crown = (N, K) => { const o = [], at = (i, j) => { const a = -i / N * TAU, b = (j / K - .5) * Math.PI, r = .5 * (1 + .1 * Math.sin(a * 3 + j * 1.7) + .08 * Math.sin(a * 5 - j * 2.3)) * (j && j < K ? 1 : .96); return [Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r]; }, n = p => { const l = Math.hypot(...p) || 1; return p.map(v => v / l); }; for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = at(i, j), b = at((i + 1) % N, j), c = at((i + 1) % N, j + 1), d = at(i, j + 1); if (j) tri(o, a, b, c, n); if (j < K - 1) tri(o, a, c, d, n); } return o; };
  { const v = crown(10, 7); v.low = crown(6, 4); v.mat = v.low.mat = 7; Gfx.mesh('crown', v); }
  /* a tuft of grass: seven blades, seen from both sides */
  { const o = [], r = rnd(77); for (let i = 0; i < 7; i++) { const a = r() * TAU, x = (r() - .5) * .6, z = (r() - .5) * .6, h = .55 + r() * .45, c = Math.cos(a) * .055, s = Math.sin(a) * .055, l = (r() - .5) * .34, A = [x - c, -.5, z - s], B = [x + c, -.5, z + s], C = [x + l, h - .5, z + l * .6], n = [s * 4, .95, -c * 4]; tri(o, A, B, C, n); tri(o, B, A, C, n); } o.mat = 7; Gfx.mesh('tuft', o); }
  /* a flower: six petals in a shallow cup */
  { const o = []; for (let i = 0; i < 6; i++) { const a = -i / 6 * TAU, b = a - .42, c = a + .42, p = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r]; quad(o, [0, -.12, 0], p(c, .34, .05), p(a, .5, .12), p(b, .34, .05), [Math.cos(a) * .3, .95, Math.sin(a) * .3]); } Gfx.mesh('bloom', o); }
  /* an arched window or door, 1 by 1, facing +z, and the same with sides for its frame */
  { const P = [[-.5, -.5], [.5, -.5]]; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI; P.push([Math.cos(a) * .5, .2 + Math.sin(a) * .3]); } const face = (o, z, by = 1) => { for (let i = 1; i + by < P.length; i += by) tri(o, [...P[0], z], [...P[i], z], [...P[i + by], z], [0, 0, 1]); return o; }, far = () => { const o = [], A = [[-.5, -.5], [.5, -.5], [.5, .2], [0, .5], [-.5, .2]]; for (let i = 1; i < 4; i++) tri(o, [...A[0], .5], [...A[i], .5], [...A[i + 1], .5], [0, 0, 1]); return o; }, simple = v => { v.low = far(); return v; };
    Gfx.mesh('arch@glass', simple(face([], .5))); Gfx.mesh('arch', face([], .5)); const o = simple(face([], .5)); P.forEach((a, i) => { const b = P[(i + 1) % P.length], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y); quad(o, [...a, .5], [...a, -.5], [...b, -.5], [...b, .5], [x / l, y / l, 0]); }); Gfx.mesh('arch@stone', o); }
  /* the pointed arch between a bridge tower's legs, in metres: 17.2 wide along z, its underside from 13 up to 20.4 */
  { const o = [], low = z => 13 + 7.4 * (1 - Math.pow(Math.min(1, Math.abs(z) / 8.5), 1.7)), top = 21.6, N = 24; for (let i = 0; i < N; i++) { const a = -8.6 + 17.2 * i / N, b = -8.6 + 17.2 * (i + 1) / N, p = low(a), q = low(b), l = Math.hypot(b - a, q - p); quad(o, [1.6, q, b], [1.6, p, a], [1.6, top, a], [1.6, top, b], [1, 0, 0]); quad(o, [-1.6, p, a], [-1.6, q, b], [-1.6, top, b], [-1.6, top, a], [-1, 0, 0]); quad(o, [-1.6, p, a], [1.6, p, a], [1.6, q, b], [-1.6, q, b], [0, -(b - a) / l, (q - p) / l]); } Gfx.mesh('gothic@stone', o); }
  /* half a drum, for bay windows and awnings, round side to +z */
  const half = (N = 8) => { const o = [], p = (i, y) => { const a = i / N * Math.PI; return [Math.cos(a) * .5, y, Math.sin(a)]; }; for (let i = 0; i < N; i++) { quad(o, p(i, -.5), p(i, .5), p(i + 1, .5), p(i + 1, -.5), q => { const l = Math.hypot(q[0] * 2, q[2]) || 1; return [q[0] * 2 / l, 0, q[2] / l]; }); tri(o, [0, .5, 0], p(i + 1, .5), p(i, .5), [0, 1, 0]); tri(o, [0, -.5, 0], p(i, -.5), p(i + 1, -.5), [0, -1, 0]); } if (N > 4) o.low = half(4); return o; };
  Gfx.mesh('bay@brick', half()); Gfx.mesh('bay', half());
  /* a roof: a box whose top is narrower. And a pointed one, its ridge along x */
  const taper = (k, kz) => { const o = [], a = .5, y0 = -.5, y1 = .5, b = a * k, c = a * kz, S = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let i = 0; i < 4; i++) { const p = S[i], q = S[(i + 1) % 4], n = i % 2 ? [i === 1 ? 1 : -1, a - b, 0] : [0, a - c, i ? -1 : 1], l = Math.hypot(...n); quad(o, [p[0] * a, y0, p[1] * a], [q[0] * a, y0, q[1] * a], [q[0] * b, y1, q[1] * c], [p[0] * b, y1, p[1] * c], n.map(v => v / l)); } if (c > .01) quad(o, ...S.map(p => [p[0] * b, y1, p[1] * c]), [0, 1, 0]); return o; };
  Gfx.mesh('mansard', taper(.94, .62)); Gfx.mesh('gable', taper(1, 0));
  /* a rounded car */
  Gfx.mesh('carBody', Gfx.loft([[-2.2, .48, .84, .74, .5], [-2.04, .32, 1, .88, .42], [-.9, .28, 1.04, .95, .36], [1.1, .28, .96, .95, .36], [1.95, .32, .82, .88, .42], [2.2, .46, .7, .72, .5]], null, false, 16, 3));
  Gfx.mesh('carTop', Gfx.loft([[-1.75, .9, 1.0, .72, .4, .1], [-1.05, .9, 1.5, .76, .4, .2], [.2, .9, 1.54, .76, .4, .2], [1.15, .88, .98, .72, .4, .1]], null, false, 14, 3));

  /* ---------- things. Call them inside a bake ---------- */
  const LEAF = ['#3f8a4a', '#4f9a4c', '#357a48', '#5ea452', '#468f56'], PINK = ['#e89ab8', '#f0b4c8', '#dd86aa'], GOLD = ['#d89a3a', '#e0ac48', '#c98434'], PETALS = ['#f4f0e6', '#f2c33c', '#e8567a', '#b070e0', '#f08a3a', '#5aa0f0'];
  function tree(x, z, k = 1, kind = 0) {
    const r = rnd(Math.abs(x * 131 + z * 71 | 0) + 7), c = kind === 1 ? PINK : kind === 2 ? GOLD : LEAF, n = r() * 9 | 0, t = r() * TAU, C = (a, y, b, s, h, i) => D('crown', T(x + a * k, y * k, z + b * k, s * k, h * k, s * k, t + i), pick(c, n + i), -.8);
    D('cyl', T(x, 1.15 * k, z, .36 * k, 2.4 * k, .36 * k), '#5a4636'); D('cyl', T(x + .35 * k * Math.sin(t), 2.3 * k, z + .35 * k * Math.cos(t), .16 * k, 1.4 * k, .16 * k, t, .5), '#5a4636');
    C(0, 3.5, 0, 3.2, 2.6, 0); C(Math.sin(t) * .95, 3.15, Math.cos(t) * .95, 2.1, 1.8, 1); C(-Math.sin(t + .7) * .9, 3.55, -Math.cos(t + .7) * .9, 2, 1.8, 2); C(.2, 4.6, .1, 2, 1.6, 3);
  }
  const bush = (x, z, k = 1, i = 0) => { D('crown', T(x, .42 * k, z, 1.3 * k, 1 * k, 1.2 * k, i), pick(LEAF, i), -.6); };
  const flower = (x, y, z, k = 1, i = 0) => D('bloom', T(x, y, z, .3 * k, .3 * k, .3 * k, i * 1.7, .2), pick(PETALS, i), -.9);
  const tuft = (x, z, k = 1, i = 0, y = 0) => D('tuft', T(x, y + .19 * k, z, .62 * k, .52 * k, .62 * k, i * 1.3), pick(['#5a9a4a', '#4c8c46', '#6aa84e', '#76ac55'], i), -1);
  /* a streetlight. dx, dz: which way its arm leans. banner: a colour for a flag that says whose path this is */
  function lamp(x, z, dx = 0, dz = 0, banner = null) {
    const h = 4.9, l = dx || dz ? 1.15 : 0, X = x + dx * l, Z = z + dz * l, a = Math.atan2(dx, dz); D('cyl', T(x, .25, z, .42, .5, .42), '#23292e'); D('cyl', T(x, h / 2, z, .13, h, .13), '#2b3238');
    if (l) D('cyl', T(x + dx * l / 2, h + .12, z + dz * l / 2, .09, l + .1, .09, a, Math.PI / 2 - .16), '#2b3238'); D('cone', T(X, h + .12, Z, .74, .3, .74), '#23292e'); D('cyl', T(X, h - .1, Z, .4, .16, .4), '#ffe6b8', 1);
    if (banner) { const b = a + Math.PI / 2; D('box', T(x - Math.sin(b) * .42, 3.55, z - Math.cos(b) * .42, .05, 1.5, .66, b), banner, .14); D('box', T(x - Math.sin(b) * .4, 4.34, z - Math.cos(b) * .4, .05, .05, .8, b), '#2b3238'); }
  }
  /* the light a lamp throws, in a bake of its own so that it can be left out by day */
  const shine = (x, z, dx = 0, dz = 0) => { const X = x + dx * 1.15, Z = z + dz * 1.15; Gfx.glow('pool', T(X, .07, Z, 8.5, 1, 8.5), '#ffb868', .16); Gfx.glow('ball-', T(X, 4.8, Z, 1.3, 1.3, 1.3), '#ffc878', .22); Gfx.light(X, 4.6, Z, '#ffc98a', 11, 1.5); };
  function car(F, col, taxi = false, y = 0, tilt = 0) {
    const P = (m, a, b, c, w, h, d, e, g = 0, ry = 0, rx = 0, rz = 0) => F.draw(m, a, b + y - c * Math.sin(tilt), c, w, h, d, e, g, ry, rx + tilt, rz); P('carBody', 0, 0, 0, 1, 1, 1, col); P('carTop', 0, 0, 0, 1, 1, 1, '#1d252d'); P('box', 0, 1.53, -.4, 1.12, .05, 1.2, col);
    for (const s of [-1, 1]) { P('box', s * .58, .68, 2.08, .4, .16, .12, '#fff2d0', 1); P('box', s * .62, .74, -2.1, .4, .14, .08, '#e8352c', .9); for (const t of [-1.35, 1.35]) { P('cyl-', s * .84, .34, t, .68, .24, .68, '#15171a', 0, 0, 0, Math.PI / 2); P('cyl-', s * .95, .34, t, .34, .06, .34, '#aab0b6', 0, 0, 0, Math.PI / 2); } } if (taxi) P('box', 0, 1.68, -.4, .62, .2, .26, '#fff2c0', .9);
  }

  /* words on a board: put on whichever side of it is being looked at. off: half the board's thickness */
  function board(s, x, y, z, turn, h, col = '#ffffff', wide = 99, off = .1) { const e = Gfx.cam.eye, n = [Math.sin(turn), Math.cos(turn)], k = ((e[0] - x) * n[0] + (e[2] - z) * n[1] < 0 ? -1 : 1) * (off + .03); if (Gfx.sign) Gfx.sign(s, x + n[0] * k, y, z + n[1] * k, turn, h, col, wide); }

  /* scenery kept in squares: put(x, z, f) adds f, draw(reach, shade) draws the squares in view, with shadows only near the player */
  function squares(size) {
    const all = new Map(); return {
      all, put(x, z, f) { const i = Math.floor(x / size), j = Math.floor(z / size), k = i + ',' + j; let c = all.get(k); if (!c) all.set(k, c = { x: (i + .5) * size, z: (j + .5) * size, l: [], b: null }); c.l.push(f); },
      draw(reach, shade = 0, tall = 5) { if (!Gfx.ok) return; const me = Hub.me, r = size * .75; for (const c of all.values()) { if (!Hub.near(c.x, c.z, reach + r) || !Hub.inView(c.x, c.z, r + 2, tall)) continue; if (!c.b) c.b = Gfx.bake(() => { for (const f of c.l) f(); }); Gfx.batch(c.b, Math.max(Math.abs(me.x - c.x), Math.abs(me.z - c.z)) > size / 2 + shade); } }
    };
  }
  return { tri, quad, rnd, pick, PETALS, LEAF, tree, bush, flower, tuft, lamp, shine, car, board, squares };
})();
