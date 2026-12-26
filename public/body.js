/* Crate Clash characters: a crate for a head on a body with arms and legs, and what they wear. Load after gfx.js.
   drawChar(x, y, z, ang, colour, look, tm, st, size) draws one, standing on x, y, z. A body posed elsewhere (emotes.js) hands Body.draw a rig.
   A look is one whole number, so it travels wherever the hat used to: the hat in the lowest 3 bits, then 6 bits each for hair,
   outfit, extra, glasses, cape, sneakers, backpack and gloves (51 bits, so past the first four use division, not >>). Each is a place in the
   lists below, 0 for none. Only ever add to the end of HAIR, FITS, EXTRAS, EYES, CAPES, KICKS, BAGS and GLOVES.
   Someone who chose a skin, head or pattern has a look of two numbers as text, "worn.body": after the dot 6 bits each for skin, head shape,
   pattern and the pattern's colour, places in SKINTONES, HEADS, PRINTS and PAINTS, which also only ever grow at the end. Without it, the skin is
   the player's colour, which keeps showing in plain clothes, name tags and stands. Read a look with Body.read, change it with Body.wear and Body.shape.
   Whatever comes from another player goes through cleanLook first.
   Models are made of one mesh a style, so a full head of hair is one or two instances. Colours: '#rrggbb', or a list to fade through. */
'use strict';
const COLORS = [['Coral', '#ff5a4e'], ['Lemon', '#ffc91f'], ['Sky', '#2f8fff'], ['Violet', '#9a4dff'], ['Orange', '#ff8a1f'], ['Bubblegum', '#ff6fb5'], ['Teal', '#0fa3a3'], ['Snow', '#f3ece0'], ['Lime', '#7ddc3c'], ['Cocoa', '#a5673a']];
const HATS = ['None', 'Crown', 'Party', 'Cap', 'Antenna', 'Horns', 'Phones'];
/* a colour from the list by its number, or any colour given as text */
const paintOf = c => typeof c === 'string' ? c : COLORS[c % COLORS.length][1];
const shade = (h, k) => { const c = hexRGB(h); return k < 0 ? c.map(v => v * (1 + k)) : c.map(v => v + (1 - v) * k); };

const Body = (() => {
  const { sin, cos, abs, PI, hypot, max, min, sqrt, acos, atan2 } = Math;
  /* sizes, before the size a caller asks for. HEAD: from the hips to the middle of the head. SIT: the hips above a seat */
  const HIP = .8, SH = [.28, .36], ARM = .29, LEG = .322, HEAD = .835, HS = .67, SIT = .13, ANKLE = .13;

  /* ================= making the shapes ================= */
  const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /* the torso's half width and half depth by height above the hips. Clothes follow the same lines */
  const BENDS = new Set([-.1, -.02, .1, .26, .35, .42, .46]); /* enough of its heights for the simple shapes */
  const TORSO = (l => { /* the points it is drawn through, with a smooth line between them */
    const at = y => { let i = 0; while (i < l.length - 2 && y > l[i + 1][0]) i++; const a = l[i], b = l[i + 1], h = b[0] - a[0], t = (y - a[0]) / h, slope = (j, k) => { const p = l[max(0, j - 1)], q = l[min(l.length - 1, j + 1)], m = l[j], u = m === p ? 0 : (m[k] - p[k]) / (m[0] - p[0]), v = m === q ? 0 : (q[k] - m[k]) / (q[0] - m[0]); return u * v <= 0 ? 0 : 2 * u * v / (u + v); }; /* no overshoot */
      return [y, ...[1, 2].map(k => { const c = t * t, d = c * t; return a[k] * (2 * d - 3 * c + 1) + slope(i, k) * h * (d - 2 * c + t) + b[k] * (3 * c - 2 * d) + slope(i + 1, k) * h * (d - c); })]; };
    return [-.1, -.06, -.02, .04, .1, .18, .26, .31, .35, .385, .42, .46, .54].map(at);
  })([[-.1, .19, .14], [-.02, .206, .155], [.1, .184, .138], [.26, .236, .162], [.35, .27, .155], [.42, .23, .126], [.46, .14, .1], [.54, .086, .084]]);
  function round(y) { let i = 0; while (i < TORSO.length - 2 && y > TORSO[i + 1][0]) i++; const a = TORSO[i], b = TORSO[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function kit(hi) {
    const out = [];
    /* the corners are put in the right order here, so shapes only need normals that point outwards */
    const tri = (a, b, c) => { const n = cross(sub(b, a), sub(c, a)); if (hypot(...n) < 1e-9) return; const l = n[0] * (a[3] + b[3] + c[3]) + n[1] * (a[4] + b[4] + c[4]) + n[2] * (a[5] + b[5] + c[5]) < 0 ? [a, c, b] : [a, b, c]; for (const q of l) out.push(...q); };
    function grid(nu, nv, f, both) {
      const g = []; for (let i = 0; i <= nu; i++) { g[i] = []; for (let j = 0; j <= nv; j++) g[i][j] = f(i / nu, j / nv); }
      for (const s of both ? [1, -1] : [1]) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]].map(v => s > 0 ? v : [v[0], v[1], v[2], -v[3], -v[4], -v[5]]); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
    }
    /* a lock of hair, or any tapered strand, from a to b. bend pulls its middle. out: where its broad side faces */
    function lock(a, b, w, { bend = [0, 0, 0], flat = .5, root = .75, tip = 0, out: o = null, n = 6, m = 7, fat = .35 } = {}) {
      const c = a.map((v, i) => (v + b[i]) / 2 + bend[i]), N = hi ? n : max(2, n >> 1), M = hi ? m : 4, face = unit(o || a);
      const P = t => a.map((v, i) => (1 - t) * (1 - t) * v + 2 * t * (1 - t) * c[i] + t * t * b[i]), D = t => unit(a.map((v, i) => 2 * (1 - t) * (c[i] - v) + 2 * t * (b[i] - c[i]))), W = t => w / 2 * (t < fat ? lerp(root, 1, t / fat) : max(tip, Math.pow((1 - t) / (1 - fat), .75)));
      grid(M, N, (u, t) => { const p = P(t), d = D(t), s = unit(cross(d, face)), f = cross(s, d), q = u * TAU, r = W(t), nx = s.map((v, i) => v * cos(q) * flat + f[i] * sin(q)), l = unit(nx); return [...p.map((v, i) => v + s[i] * cos(q) * r + f[i] * sin(q) * r * flat), ...l]; });
    }
    /* a tube of even thickness through points */
    function tube(pts, r, M = 7) { const m = hi ? M : 4, n = pts.length - 1; grid(m, n, (u, v) => { const i = Math.round(v * n), d = unit(sub(pts[min(n, i + 1)], pts[max(0, i - 1)])), s = unit(cross(d, abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), f = cross(s, d), q = u * TAU, k = s.map((e, j) => e * cos(q) + f[j] * sin(q)), R = typeof r === 'function' ? r(v) : r; return [...pts[i].map((e, j) => e + k[j] * R), ...k]; }); }
    /* a box with soft edges, turned by rx, ry, rz */
    function rbox(x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, rad = .3) {
      const s = [w, h, d], r = min(w, h, d) * rad, M = T(x, y, z, 1, 1, 1, ry, rx, rz), S = hi ? 3 : 1, put = (p, n) => [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14], M[0] * n[0] + M[4] * n[1] + M[8] * n[2], M[1] * n[0] + M[5] * n[1] + M[9] * n[2], M[2] * n[0] + M[6] * n[1] + M[10] * n[2]];
      const cut = (u, L) => S === 1 ? (u - .5) * L : [-L / 2, -L / 2 + r, L / 2 - r, L / 2][Math.round(u * 3)];
      for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const e of [1, -1]) grid(S, S, (u, v) => { const p = [0, 0, 0]; p[a] = e * s[a] / 2; p[b] = cut(u, s[b]); p[c] = cut(v, s[c]); if (S === 1) { /* rounded by its light only */ const n = p.map((q, i) => q / s[i] * .9); n[a] += e * .75; return put(p, unit(n)); } const k = p.map((q, i) => clamp(q, r - s[i] / 2, s[i] / 2 - r)), n = unit(sub(p, k)); return put(k.map((q, i) => q + n[i] * r), n); });
    }
    function ball(x, y, z, rx, ry = rx, rz = rx, v0 = 0, v1 = 1) { grid(hi ? 12 : 6, hi ? 8 : 4, (u, v) => { const a = u * TAU, b = (lerp(v0, v1, v) - .5) * PI, n = [cos(a) * cos(b), sin(b), sin(a) * cos(b)]; return [x + n[0] * rx, y + n[1] * ry, z + n[2] * rz, ...unit([n[0] / rx, n[1] / ry, n[2] / rz])]; }); }
    /* cloth round the torso between two angles (0 is the left side, 90 the front) and two heights, `off` away from it.
       Below the hips it hangs down and gets wider by `flare`. pleat: depth of the folds. both: seen from inside as well */
    function wrap(a0, a1, y0, y1, off, { flare = 0, pleat = 0, folds = 14, both = false, nv = 5 } = {}) {
      const at = (a, y) => { const [w, d] = round(max(y, -.02)), k = off + max(0, -.02 - y) * flare, p = pleat * clamp((.02 - y) * 4, 0, 1) * cos(a * folds) + relief(a, y), c = cos(a), s = sin(a), e = .9; return [Math.sign(c) * Math.pow(abs(c), e) * (w + k + p), y, Math.sign(s) * Math.pow(abs(s), e) * (d + k + p)]; };
      const span = abs(a1 - a0), nu = max(2, Math.ceil(span / 360 * (pleat ? hi ? folds * 4 : folds * 2 : hi ? 28 : 14))); a0 *= PI / 180; a1 *= PI / 180;
      /* a row at every bend of the torso, so cloth never cuts through it, and even steps where it hangs free */
      const rows = [y0, y1]; for (const [y] of TORSO) if ((hi || BENDS.has(y)) && y > y0 + .012 && y < y1 - .012) rows.push(y); if (y0 < -.1) for (let i = 1, n = hi ? nv : 2; i < n; i++) rows.push(lerp(y0, min(y1, -.03), i / n)); rows.sort((a, b) => a - b);
      grid(nu, rows.length - 1, (u, v) => { const a = lerp(a0, a1, u), y = rows[Math.round(v * (rows.length - 1))], p = at(a, y), n = unit(cross(sub(at(a, y + .01), at(a, y - .01)), sub(at(a + .02, y), at(a - .02, y)))); return [...p, ...(dot(n, [cos(a), 0, sin(a)]) < 0 ? n.map(q => -q) : n)]; }, both);
    }
    /* a sheet given as f(u, v) => point, seen from both sides */
    function sheet(nu, nv, f) { if (!hi) { nu = max(2, nu >> 1); nv = max(2, nv >> 1); } grid(nu, nv, (u, v) => { const e = .01, n = unit(cross(sub(f(u + e, v), f(u - e, v)), sub(f(u, v + e), f(u, v - e)))); return [...f(u, v), ...n]; }, true); }
    /* a solid of revolution standing on y: rows of [y, radius] */
    function lathe(x, z, rows, M = 14, both = false, few = 7) { const n = rows.length - 1; grid(hi ? M : few, n, (u, v) => { const i = Math.round(v * n), a = u * TAU, p = rows[max(0, i - 1)], q = rows[min(n, i + 1)], s = -(q[1] - p[1]), k = q[0] - p[0], l = unit([cos(a) * k, s, sin(a) * k]); return [x + cos(a) * rows[i][1], rows[i][0], z + sin(a) * rows[i][1], ...l]; }, both); }
    const pair = f => { f(1); f(-1); };
    /* a flat outline [[x, y], ...] with thickness, from z0 to its face at z1. Every corner must be visible from its middle. at: moves the points somewhere else */
    function cut(pts, z0, z1, at = (x, y, z) => [x, y, z]) {
      const n = pts.length, c = [0, 1].map(k => pts.reduce((t, p) => t + p[k], 0) / n), q = i => pts[i % n], O = at(...c, z0), F = unit(sub(at(...c, z1), O));
      grid(n, 1, (u, v) => { const p = q(Math.round(u * n)); return [...at(lerp(c[0], p[0], v), lerp(c[1], p[1], v), z1), ...F]; });
      grid(n, 1, (u, v) => { const p = q(Math.round(u * n)), e = at(...p, z0); return [...at(...p, lerp(z0, z1, v)), ...unit(sub(e, O))]; });
    }
    /* a flat strip facing the back, between two edges given as height by u */
    function band(x0, x1, lo, up, z, n = 16, at = (x, y, z) => [x, y, z]) { const N = hi ? n : max(4, n >> 1), o = at((x0 + x1) / 2, 0, z), f = unit(sub(at((x0 + x1) / 2, 0, z - .01), o)); grid(N, 1, (u, v) => [...at(lerp(x0, x1, u), lerp(lo(u), up(u), v), z), ...f]); }
    return { grid, cut, band, hi, lock, tube, rbox, ball, wrap, sheet, lathe, pair, out };
  }
  /* chest, shoulder blades, the hollow of the spine and the seat: how far the torso stands out at an angle (0 its left side, half a turn is its right, a quarter the front). Clothes follow it */
  const relief = (a, y) => { const c = cos(a), s = sin(a), b = (v, m, w) => Math.exp(-(((v - m) / w) ** 2)), x = abs(c); return s > 0 ? s * (.017 * b(y, .3, .062) * b(x, .42, .34) - .004 * b(x, 0, .12) * b(y, .26, .14)) : -s * (.011 * b(y, .33, .07) * b(x, .5, .3) - .009 * b(x, 0, .16) * b(y, .2, .16) + .018 * b(y, -.06, .06) * b(x, .45, .35)); };
  const capePts = {}; /* the points of every cape, see flow() */
  const shape = (name, f) => { const a = kit(true), b = kit(false); f(a); f(b); const v = a.out; v.low = b.out; if (/^(w\.|c\.cape)/.test(name)) capePts[name] = v; Gfx.mesh(name, v); return name; };

  /* ---------- the body ---------- */
  shape('b.torso', k => { const n = TORSO.length - 1, M = k.hi ? 18 : 8; k.wrap(0, 360, -.02, .46, 0, { nv: 9 }); k.lathe(0, -.008, [[.38, .18], [.42, .152], [.455, .118], [.49, .096], [.535, .086], [.64, .088]], 16); });
  shape('b.hips', k => { k.wrap(0, 360, -.09, .06, .012, { flare: -.5 }); k.ball(0, -.07, 0, .165, .07, .13); });
  /* limbs, one unit long: the upper half and the lower half, which is widest at the calf or below the elbow. Their ends are half balls round the joints, so a bend stays round */
  const limb = (name, rows) => shape(name, k => { const cap = (y0, r, d) => (k.hi ? [0, .45, .8] : [0, .7]).map(t => [y0 + d * .2 * sqrt(1 - t * t), r * t]); k.lathe(0, 0, [...cap(-.3, rows[0][1], -1), ...(k.hi ? rows : [rows[0], rows[rows.length - 1]]), ...cap(.3, rows[rows.length - 1][1], 1).reverse()], 15, false, 9); });
  limb('b.limb', [[-.3, .4], [-.1, .425], [.1, .465], [.3, .49]]); limb('b.low', [[-.3, .34], [-.18, .37], [-.04, .43], [.1, .475], [.2, .475], [.3, .445]]);
  /* the limbs of a person, at their real size. The upper joint is the origin, the lower one straight below. +z is the side the joint in the middle points to:
     the knee and the elbow. rows: [height, half width, half depth, how far the middle lies towards +z]; both ends are closed by a half ball,
     flatter with top or bottom below 1, so that the edge of a sleeve or a sock is a clean line */
  const flesh = (name, rows, top = 1, bottom = 1) => shape(name, k => {
    if (!k.hi) rows = rows.filter((q, i) => i % 3 === 0 && i < rows.length - 2 || i === rows.length - 1); const f = rows[0], g = rows[rows.length - 1], end = k.hi ? [.85, .55] : [.6], l = [[f[0] + f[1] * top, 0, 0, f[3]], ...end.map(t => [f[0] + f[1] * t * top, f[1] * sqrt(1 - t * t), f[2] * sqrt(1 - t * t), f[3]]), ...rows, ...[...end].reverse().map(t => [g[0] - g[1] * t * bottom, g[1] * sqrt(1 - t * t), g[2] * sqrt(1 - t * t), g[3]]), [g[0] - g[1] * bottom, 0, 0, g[3]]];
    const n = l.length - 1, at = (u, i) => { const [y, w, d, z = 0] = l[clamp(i, 0, n)], a = u * TAU; return [cos(a) * w, y, z + sin(a) * d]; };
    k.grid(k.hi ? 16 : 7, n, (u, v) => { const i = Math.round(v * n), p = at(u, i); if (!i || i === n) return [...p, 0, i ? -1 : 1, 0]; const m = unit(cross(sub(at(u + .01, i), at(u - .01, i)), sub(at(u, i + 1), at(u, i - 1)))), o = [cos(u * TAU), 0, sin(u * TAU)]; return [...p, ...(dot(m, o) < 0 ? m.map(q => -q) : m)]; });
  });
  flesh('b.thigh', [[0, .108, .106, -.004], [-.05, .116, .116, -.002], [-.12, .113, .117, .004], [-.2, .098, .104, .007], [-.27, .083, .089, .004], [-.31, .077, .082, .004], [-.335, .075, .08, .003]]);
  flesh('b.shin', [[.012, .076, .081, .004], [-.035, .077, .083, .006], [-.075, .078, .081, -.004], [-.12, .086, .09, -.015], [-.17, .082, .086, -.016], [-.23, .066, .069, -.009], [-.29, .055, .058, -.002], [-.335, .054, .057, 0]], .3);
  flesh('b.arm', [[0, .084, .09, 0], [-.045, .092, .096, 0], [-.095, .085, .09, -.003], [-.15, .076, .085, -.008], [-.2, .069, .076, -.005], [-.25, .062, .066, .001], [-.302, .061, .065, .002]], 1, .3);
  flesh('b.fore', [[0, .061, .065, .006], [-.03, .065, .068, .003], [-.07, .071, .069, 0], [-.11, .065, .062, 0], [-.16, .054, .05, 0], [-.2, .049, .045, 0]]);

  /* a closed hand for people at the back, the same for both sides */
  shape('b.paw', k => { k.ball(0, 0, .02, .1, .17, .16); k.ball(0, .13, .1, .07, .06, .1); });
  /* a shoe, its sole and a bare foot. The ankle is the origin, the floor at -.13 */
  const skinned = (name, fine, low, groups, join, floor) => { const v = smoothSkin(groups, fine, join, 0, floor); v.low = smoothSkin(groups, low, join, 0, floor); Gfx.mesh(name, v); };
  skinned('b.shoe', .019, .043, [{ k: .035, l: [[[0, .0, -.024], [0, -.04, -.034], .064, .066], [[0, -.05, -.045], [0, -.075, -.045], .064, .062], [[0, -.02, -.005], [0, -.066, .085], .06, .046], [[-.02, -.082, -.02], [-.026, -.084, .112], .048, .05], [[.02, -.082, -.02], [.022, -.084, .12], .048, .05]] }], .03, -.112);
  /* a sole: narrower at the arch, wide at the ball of the foot. rows: [height, how far out], wide: how much wider all round */
  const sole = (k, rows, wide = 0, from = 0, to = 1) => {
    const at = (u, y, r) => { const a = u * TAU, z = sin(a), w = .068 + .014 * z - .008 * cos(z * 3); return [cos(a) * (w + r + wide), y, .036 + z * (.151 + r + wide)]; }, open = to - from < 1, l = open ? rows : [[rows[0][0], 0, -9, 1], ...rows, [rows[rows.length - 1][0], 0, 9, 1]], n = l.length - 1; /* a whole one is closed at the bottom and the top */
    k.grid(Math.ceil((k.hi ? 24 : 12) * (to - from)), n, (u, v) => { u = lerp(from, to, u); const [y, r, up = 0, mid] = l[Math.round(v * n)], a = u * TAU, f = up >= 1 ? .2 : 1; return [...(mid ? [0, y, .036] : at(u, y, r)), ...unit([cos(a) * f, up, sin(a) * f])]; }, open);
  };
  shape('b.sole', k => sole(k, [[-.132, -.012, -.6], [-.122, 0, -.1], [-.1, .002, .2], [-.09, -.008, 1]]));
  skinned('b.foot', .0135, .034, [{ k: .045, l: [[[0, .06, -.02], [0, -.02, -.026], .052, .05], [[0, -.02, -.026], [0, -.086, -.05], .05, .046], [[0, -.03, -.01], [0, -.084, .07], .05, .038], [[-.03, -.1, .0], [-.034, -.102, .085], .03, .03], [[.026, -.092, .0], [.03, -.1, .09], .03, .031]] },
    ...[[.049, .168, .0235], [.0135, .171, .017], [-.0145, .162, .016], [-.0405, .149, .0155], [-.064, .13, .0145]].map(([x, z, r]) => ({ k: .01, l: [[[x * .8, -.1, .08], [x, -.13 + r * .95, z], r * 1.02, r]] }))], .011, -.13);

  /* ================= hair ================= on a head 1.02 wide, .84 tall and .88 deep, its middle at the origin */
  /* the part every style shares: over the top, round the back and down the sides. down: how low the back goes */
  const cap = (k, down = -.2, side = -.02) => { k.rbox(0, .4, -.03, 1.13, .26, 1.0, 0, 0, 0, .45); k.rbox(0, (.45 + down) / 2, -.43, 1.12, .45 - down, .2, 0, 0, 0, .45); k.pair(s => k.rbox(s * .525, (.45 + side) / 2, -.2, .11, .45 - side, .56, 0, 0, 0, .45)); };
  /* the fringe: [x at the hairline, x of the tip, how low the tip hangs, width] */
  const fringe = (k, l) => { for (const [x, x2, y, w] of l) k.lock([x, .47, .36], [x2, y, .5], w, { bend: [0, .04, .13], flat: .32, out: [0, .3, 1], fat: .45, n: 5 }); };
  const bangs = [[-.4, -.5, .05, .26], [-.2, -.27, .1, .27], [0, -.05, .13, .27], [.2, .2, .1, .27], [.4, .47, .04, .26]];
  const sides = (k, y = -.3, w = .2) => k.pair(s => { k.lock([s * .5, .36, .24], [s * .53, y, .34], w, { bend: [s * .08, 0, .06], flat: .5, out: [s, 0, .3] }); });
  const tail = (k, a, b, w, bend, o = {}) => k.lock(a, b, w, { bend, flat: .8, n: 9, m: 9, root: .45, fat: .3, ...o });
  const STYLES = {
    spiky: [k => { cap(k, -.1); fringe(k, bangs); sides(k, -.05); for (const [x, z, X, Y, Z, w] of [[-.34, .2, -.62, .95, .3, .34], [0, .22, -.05, 1.12, .35, .38], [.34, .2, .6, .98, .28, .34], [-.4, -.12, -.88, .82, -.1, .36], [.4, -.12, .88, .8, -.1, .36], [-.18, -.08, -.32, 1.2, -.1, .4], [.18, -.08, .3, 1.22, -.12, .4], [-.3, -.36, -.72, .85, -.62, .38], [.3, -.36, .72, .82, -.62, .38], [0, -.36, 0, 1.02, -.75, .42]]) k.lock([x, .4, z], [X, Y, Z], w, { bend: [X * .1, .06, 0], flat: .75 }); for (const x of [-.4, 0, .4]) k.lock([x, .2, -.46], [x * 1.5, -.1, -.82], .34, { bend: [0, .02, -.06], flat: .6 }); }],
    blaze: [k => { cap(k, -.15); for (const [x, X, y, w] of [[-.42, -.6, .16, .24], [-.2, -.34, .02, .2], [.24, .36, .08, .22], [.44, .62, .18, .24]]) k.lock([x, .46, .36], [X, y, .56], w, { bend: [0, .06, .14], flat: .4, out: [0, .3, 1] }); for (const [x, z, X, Y, Z, w] of [[0, .2, .08, 1.62, .1, .5], [-.26, .16, -.44, 1.4, .12, .44], [.28, .16, .5, 1.45, .1, .44], [-.42, 0, -.8, 1.16, 0, .4], [.42, 0, .86, 1.2, 0, .4], [-.14, -.18, -.18, 1.66, -.26, .5], [.18, -.2, .26, 1.6, -.3, .48], [-.4, -.3, -.78, 1.0, -.42, .4], [.4, -.3, .8, 1.04, -.44, .4], [0, -.4, 0, 1.3, -.64, .48]]) k.lock([x, .38, z], [X, Y, Z], w, { bend: [X * .28, -.02, 0], flat: .8, fat: .3 }); k.pair(s => { k.lock([s * .5, .2, -.1], [s * .95, .62, -.3], .32, { bend: [s * .14, -.08, 0], flat: .7 }); k.lock([s * .3, .1, -.46], [s * .6, -.16, -.86], .34, { flat: .6 }); }); }],
    bob: [k => { cap(k, -.42, -.36); fringe(k, [[-.42, -.46, -.02, .27], [-.24, -.27, .04, .26], [-.07, -.08, .06, .26], [.1, .1, .06, .26], [.27, .28, .04, .26], [.43, .46, -.02, .27]]); k.pair(s => { k.lock([s * .53, .3, .2], [s * .47, -.5, .3], .28, { bend: [s * .12, -.1, .02], flat: .45, tip: .3, out: [s, 0, 0] }); k.lock([s * .55, .2, -.1], [s * .5, -.52, -.08], .36, { bend: [s * .1, -.12, 0], flat: .4, tip: .35, out: [s, 0, 0] }); k.lock([s * .3, .2, -.5], [s * .3, -.56, -.42], .5, { bend: [0, -.1, -.14], flat: .35, tip: .4, out: [0, 0, -1] }); }); k.lock([0, .2, -.52], [0, -.56, -.44], .5, { bend: [0, -.1, -.14], flat: .35, tip: .4, out: [0, 0, -1] }); }],
    twin: [k => { cap(k, -.15); fringe(k, bangs); sides(k, -.36, .17); k.pair(s => { tail(k, [s * .5, .34, -.2], [s * .98, -1.15, -.3], .42, [s * .5, .42, -.1]); tail(k, [s * .56, .36, -.24], [s * .74, -.8, -.46], .3, [s * .5, .3, -.16]); tail(k, [s * .52, .3, -.12], [s * 1.12, -.72, -.08], .24, [s * .3, .4, 0]); }); }, k => k.pair(s => { k.ball(s * .57, .37, -.2, .09, .15, .15); k.pair(e => k.lock([s * .6, .4, -.2], [s * .72, .6 - (e < 0 ? .28 : 0), -.2 + e * .24], .2, { flat: .35, tip: .6, out: [s, 0, 0], n: 4 })); })],
    hime: [k => { cap(k, -.2, -.3); fringe(k, [[-.42, -.43, .08, .26], [-.25, -.26, .08, .24], [-.08, -.09, .08, .24], [.09, .09, .08, .24], [.26, .26, .08, .24], [.42, .43, .08, .26]].map(q => q)); k.pair(s => { k.lock([s * .52, .36, .3], [s * .54, -.42, .36], .24, { bend: [s * .04, 0, .02], flat: .4, tip: .75, out: [s, 0, .4] }); k.lock([s * .5, .3, -.3], [s * .42, -1.2, -.38], .46, { bend: [s * .14, 0, -.12], flat: .35, tip: .6, out: [s * .6, 0, -1], n: 8 }); k.lock([s * .2, .34, -.5], [s * .16, -1.32, -.44], .5, { bend: [0, 0, -.2], flat: .35, tip: .65, out: [0, 0, -1], n: 8 }); }); }],
    pony: [k => { cap(k, -.12); fringe(k, [[-.42, -.54, -.08, .24], [-.24, -.4, .06, .26], [-.02, -.16, .12, .26], [.2, .28, .1, .28], [.42, .54, -.06, .24]]); sides(k, -.3, .15); tail(k, [0, .5, -.42], [.06, -.95, -.78], .52, [0, .62, -.56]); tail(k, [0, .5, -.4], [-.24, -.55, -.9], .3, [-.1, .5, -.4]); tail(k, [0, .5, -.4], [.3, -.5, -.86], .28, [.12, .5, -.4]); }, k => { k.ball(0, .56, -.46, .17, .1, .14); k.pair(s => { k.lock([0, .58, -.46], [s * .34, .74, -.52], .26, { flat: .35, tip: .6, out: [0, 0, 1], n: 4 }); k.lock([0, .55, -.46], [s * .26, .22, -.66], .14, { flat: .3, tip: .5, out: [0, 0, -1], n: 4 }); }); }],
    swept: [k => { cap(k, -.12); for (const [x, X, y, w] of [[.42, .1, .22, .3], [.36, -.18, .12, .34], [.26, -.42, .02, .34], [.05, -.58, -.1, .3]]) k.lock([x, .5, .36], [X, y, .54], w, { bend: [.02, .1, .12], flat: .34, out: [0, .4, 1] }); k.lock([.44, .46, .34], [.56, .0, .42], .22, { flat: .4, out: [.5, 0, 1] }); for (const [x, z, X, Y, Z] of [[.2, .1, -.42, .76, .26], [.3, -.14, -.36, .78, -.06], [.1, -.3, -.55, .66, -.34]]) k.lock([x, .46, z], [X, Y, Z], .4, { bend: [.05, .16, 0], flat: .5 }); for (const x of [-.36, 0, .36]) k.lock([x, .1, -.48], [x * 1.1, -.36, -.6], .38, { flat: .45, out: [0, 0, -1] }); }],
    drills: [k => { cap(k, -.2, -.1); fringe(k, bangs); k.pair(s => { const p = [], N = k.hi ? 26 : 9; k.ball(s * .6, .22, -.08, .16); for (let i = 0; i <= N; i++) { const t = i / N; p.push([t, .24 - t * 1.25]); } k.lathe(s * .72, -.06, p.map(([t, y]) => [y, .05 + .19 * (1 - t * .8) * (1 - .32 * abs(sin(t * 5 * PI)))]).reverse(), 12); k.lathe(s * .5, -.42, p.map(([t, y]) => [y * .8, .04 + .15 * (1 - t * .8) * (1 - .32 * abs(sin(t * 4 * PI)))]).reverse(), 10); }); }, k => k.pair(s => { k.ball(s * .64, .3, .02, .08); k.pair(e => k.lock([s * .66, .3, .02], [s * .74, .36 - .1 * e, .02 + e * .22], .2, { flat: .35, tip: .6, out: [s, 0, 0], n: 4 })); })],
    buns: [k => { cap(k, -.2); fringe(k, bangs); sides(k, -.4, .17); k.pair(s => { k.ball(s * .42, .66, -.12, .24, .23, .24); k.lock([s * .5, .56, -.18], [s * .82, -.9, -.4], .2, { bend: [s * .3, .1, -.1], flat: .85, n: 9 }); }); }, k => k.pair(s => { const p = []; for (let i = 0; i <= 12; i++) p.push([s * .42 + cos(i / 12 * TAU) * .2, .52, -.12 + sin(i / 12 * TAU) * .2]); k.tube(p, .045, 6); })],
    shaggy: [k => { cap(k, -.3, -.2); fringe(k, [[-.44, -.56, -.12, .28], [-.28, -.24, -.02, .28], [-.08, -.16, .1, .26], [.1, .06, -.04, .28], [.28, .34, .06, .28], [.44, .56, -.1, .28]]); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .3, c = cos(a), s = sin(a); k.lock([c * .3, .46, s * .28 - .06], [c * .72, .5 + (i % 3) * .12, s * .62 - .08], .34, { bend: [0, .14, 0], flat: .55 }); } for (const x of [-.44, -.15, .15, .44]) k.lock([x, .1, -.48], [x * 1.2, -.52 + abs(x) * .2, -.62], .34, { bend: [0, 0, -.06], flat: .5, out: [0, 0, -1] }); k.pair(s => k.lock([s * .53, .2, -.1], [s * .66, -.38, -.02], .32, { flat: .45, out: [s, 0, 0] })); }],
    mane: [k => { cap(k, -.3, -.1); fringe(k, [[-.42, -.6, .02, .26], [-.2, -.34, .1, .24], [.22, .36, .1, .24], [.42, .62, .0, .26]]); k.pair(s => { k.lock([s * .3, .44, .3], [s * .62, .86, .1], .34, { bend: [0, .14, .06], flat: .6 }); k.lock([s * .44, .3, .1], [s * .86, -.56, .24], .28, { bend: [s * .2, .1, .1], flat: .6 }); }); for (const [x, y, X, Y, Z, w] of [[0, .46, 0, .86, -.72, .46], [-.3, .46, -.62, .74, -.76, .42], [.3, .46, .62, .74, -.76, .42], [-.42, .3, -.92, .22, -.78, .42], [.42, .3, .92, .22, -.78, .42], [0, .3, 0, .16, -1.12, .46], [-.34, .1, -.78, -.42, -.86, .42], [.34, .1, .78, -.42, -.86, .42], [-.14, 0, -.32, -.86, -.98, .44], [.16, 0, .36, -.84, -.98, .44], [-.32, -.1, -.6, -1.15, -.72, .38], [.32, -.1, .6, -1.15, -.72, .38], [0, -.1, 0, -1.3, -.8, .42]]) k.lock([x, y, -.42], [X, Y, Z], w, { bend: [X * .18, .04, -.14], flat: .65, n: 7 }); }],
    ahoge: [k => { cap(k, -.3, -.2); fringe(k, bangs); sides(k, -.34, .22); for (const x of [-.38, 0, .38]) k.lock([x, .2, -.5], [x * 1.25, -.5, -.56], .42, { bend: [0, 0, -.08], flat: .4, out: [0, 0, -1] }); k.pair(s => k.lock([s * .52, .2, -.12], [s * .66, -.42, -.06], .34, { bend: [s * .02, -.1, 0], flat: .45, out: [s, 0, 0] })); k.lock([0, .5, .06], [.34, .92, .22], .13, { bend: [-.26, .3, .04], flat: .7, n: 9 }); }],
    topknot: [k => { cap(k, -.1); fringe(k, [[-.44, -.58, -.2, .16], [.44, .58, -.2, .16], [-.36, -.36, .22, .2], [.3, .34, .22, .2]]); k.ball(0, .6, -.22, .19, .17, .19); k.lock([0, .66, -.24], [0, 1.1, -.62], .3, { bend: [0, .24, .06], flat: .7, n: 7 }); k.lock([0, .66, -.24], [-.2, .98, -.6], .2, { bend: [0, .2, 0], flat: .6 }); k.lock([0, .66, -.24], [.22, 1.0, -.56], .2, { bend: [0, .2, 0], flat: .6 }); for (const x of [-.3, 0, .3]) k.lock([x, .05, -.48], [x, -.3, -.56], .32, { flat: .45, out: [0, 0, -1] }); }, k => { k.lathe(0, -.23, [[.68, .1], [.7, .13], [.76, .13], [.78, .1]], 12); k.pair(s => k.lock([0, .73, -.3], [s * .3, .5, -.66], .1, { flat: .3, tip: .6, out: [0, 0, -1], n: 5 })); }],
    pomp: [k => { cap(k, -.2, .1); k.lock([0, .6, -.42], [0, .74, .98], .92, { bend: [0, .42, .16], flat: .62, root: .8, tip: .55, fat: .5, out: [0, 1, 0], n: 9, m: 11 }); k.ball(0, .72, .92, .27, .18, .16); k.pair(s => { k.lock([s * .4, .42, .4], [s * .5, .3, -.6], .34, { bend: [s * .1, .04, 0], flat: .5, tip: .3, out: [s, .2, 0] }); k.rbox(s * .54, -.02, .1, .08, .34, .16); }); k.lock([0, .1, -.5], [0, -.36, -.64], .6, { flat: .4, out: [0, 0, -1] }); }],
    braid: [k => { cap(k, -.2, -.1); fringe(k, [[-.42, -.54, -.12, .26], [-.2, -.36, .06, .28], [.06, -.1, .12, .28], [.24, .36, .08, .28], [.43, .55, -.1, .24]]); sides(k, -.4, .14); for (let i = 0; i < 9; i++) { const t = i / 8; k.ball(.34 - .02 * i + (i % 2 ? .05 : -.05), -.06 - i * .15, -.56 - sin(t * 2) * .08 + (i > 5 ? (i - 5) * .02 : 0), .17 - t * .06, .12, .13 - t * .04); } k.lock([.18, -1.24, -.6], [.14, -1.56, -.56], .2, { flat: .8, n: 4 }); }, k => { k.lathe(.19, -.6, [[-1.32, .06], [-1.3, .1], [-1.22, .1], [-1.2, .06]], 10); k.pair(s => k.lock([.42, .22, .5], [.42 + s * .2, .3, .54], .16, { flat: .4, tip: .6, out: [0, 0, 1], n: 4 })); }],
    flow: [k => { cap(k, -.25, -.1); fringe(k, [[-.4, -.56, -.14, .28], [-.16, -.44, .02, .3], [.1, -.14, .14, .3], [.3, .42, .08, .28], [.44, .6, -.16, .24]]); k.pair(s => { tail(k, [s * .48, .34, -.2], [s * 1.0, -.95, -.72], .44, [s * .22, .1, -.3], { flat: .5 }); tail(k, [s * .5, .3, .05], [s * .84, -.8, .06], .24, [s * .2, .2, .06], { flat: .5 }); }); for (const [x, X, Y, Z] of [[-.22, -.44, -1.3, -1.1], [.22, .5, -1.25, -1.14], [0, .02, -1.46, -1.02]]) tail(k, [x, .4, -.42], [X, Y, Z], .56, [0, .2, -.42], { flat: .45 }); k.lock([.1, .48, 0], [-.5, .72, .1], .3, { bend: [0, .2, 0], flat: .5 }); }]
  };
  for (const s in STYLES) STYLES[s].forEach((f, i) => shape('h.' + s + (i || ''), f));

  /* ================= clothes ================= in the torso's own space: the hips at 0, the shoulders at .4, +z in front */
  const bar = (k, a, b, w, t) => k.lock(a, b, w, { flat: t / w, root: 1, tip: 1, fat: .5, n: 3, out: [0, 0, 1], bend: [0, 0, .02] });
  const oval = (rx, ry = rx, n = 18, e = 1) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = cos(a), s = sin(a); return [Math.sign(c) * Math.pow(abs(c), e) * rx, Math.sign(s) * Math.pow(abs(s), e) * ry]; });
  const starry = (R, r2, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = PI / 2 + i / n * PI, q = i % 2 ? r2 : R; return [cos(a) * q, sin(a) * q]; });
  /* flat shapes [[x, y]…] laid on the chest */
  const onChest = (k, l, off = .02) => { const at = (x, y, z) => { const [w, d] = round(y); return [x, y, d * Math.pow(max(.05, 1 - Math.pow(min(1, abs(x) / w), 2.5)), .4) + z]; }; l.forEach(p => k.cut(p, off - .012, off, at)); };
  const heroCape = (u, v, off) => { const q = (u - .5) * 2, w = lerp(.22, .43, v); return [q * w, .44 - v * .92, -.13 + q * q * .09 * (1 - v * .6) - v * .17 - cos(q * 7) * .022 * v + off]; };
  const CLOTH = {
    belt: k => k.wrap(0, 360, -.03, .05, .022, { nv: 2 }),
    obi: k => { k.wrap(0, 360, -.03, .13, .024, { nv: 3 }); },
    knot: k => { k.ball(0, .01, .18, .05, .045, .03); k.pair(s => k.lock([s * .02, 0, .19], [s * .08, -.24, .22], .07, { flat: .35, tip: .7, root: .8, out: [0, 0, 1], n: 4 })); },
    vee: k => { k.pair(s => bar(k, [s * .13, .44, .1], [-s * .03, .08, .165], .06, .03)); k.wrap(200, 340, .4, .47, .03, { nv: 2 }); },
    flaps: k => { k.wrap(20, 160, -.24, 0, .03, { flare: .25, both: true }); k.wrap(200, 340, -.24, 0, .03, { flare: .25, both: true }); },
    vest: k => { k.wrap(112, 428, -.06, .43, .02, { both: true }); },
    crop: k => k.wrap(112, 428, .1, .43, .024, { both: true }),
    /* a name that ends in _ is the part below the hips: it swings with the legs, see hang() */
    coat: k => k.wrap(108, 432, -.03, .43, .026, { both: true }), coat_: k => k.wrap(108, 432, -.52, -.02, .026, { flare: .3, both: true }),
    robe: k => k.wrap(100, 440, -.03, .43, .026, { both: true }), robe_: k => k.wrap(100, 440, -.5, -.02, .026, { flare: .16, both: true }),
    trim: k => { k.wrap(106, 114, -.03, .43, .034); k.wrap(426, 434, -.03, .43, .034); }, trim_: k => { k.wrap(106, 114, -.52, -.02, .034, { flare: .3 }); k.wrap(426, 434, -.52, -.02, .034, { flare: .3 }); k.wrap(108, 432, -.52, -.46, .034, { flare: .3, nv: 2, both: true }); },
    skirt: k => k.wrap(0, 360, -.27, .02, .02, { flare: .62, pleat: .016, folds: 13, both: true }),
    tutu: k => k.wrap(0, 360, -.24, .02, .03, { flare: 1.05, pleat: .03, folds: 11, both: true }),
    frill: k => k.wrap(0, 360, -.3, -.25, .035, { flare: .95, pleat: .03, folds: 11, both: true, nv: 2 }),
    hem: k => k.wrap(0, 360, -.24, -.21, .026, { flare: .62, pleat: .016, folds: 13, both: true, nv: 2 }),
    apron: k => k.wrap(62, 118, .0, .32, .03), apron_: k => k.wrap(50, 130, -.24, .02, .06, { flare: .75, both: true }),
    sailor: k => { k.sheet(6, 4, (u, v) => { const x = (u - .5) * .42; return [x, .45 - v * .22 - abs(x) * .1, -.1 - v * .085 + abs(x) * .16]; }); k.pair(s => bar(k, [s * .16, .44, .07], [0, .2, .182], .085, .03)); },
    bow: k => { k.ball(0, .2, .2, .035); k.pair(s => { k.lock([0, .2, .2], [s * .15, .23, .2], .13, { flat: .4, tip: .75, root: .3, out: [0, 0, 1], n: 4 }); k.lock([0, .19, .2], [s * .07, .03, .2], .06, { flat: .35, tip: .8, out: [0, 0, 1], n: 3 }); }); },
    tie: k => { k.ball(0, .405, .125, .032); k.lock([0, .4, .135], [0, .08, .175], .075, { flat: .3, root: .5, fat: .8, tip: .2, out: [0, 0, 1], n: 6 }); },
    shirt: k => { k.wrap(66, 114, -.02, .43, .008); },
    lapel: k => k.pair(s => bar(k, [s * .13, .45, .09], [s * .035, .12, .182], .075, .025)),
    stand: k => k.wrap(110, 430, .38, .52, .03, { nv: 3, both: true }),
    buttons: k => { for (let i = 0; i < 4; i++) k.ball(0, .34 - i * .1, .178 - (i === 0 ? .01 : i === 3 ? .012 : 0), .018); },
    hood: k => { const p = []; for (let i = 0; i <= 10; i++) { const a = lerp(-.25, PI + .25, i / 10); p.push([cos(a) * .19, .43 - sin(a) * .02, -.02 - sin(a) * .15]); } k.tube(p, v => .035 + .055 * sin(v * PI), 8); k.pair(s => k.tube([[s * .07, .4, .14], [s * .075, .3, .172], [s * .07, .2, .17]], .011, 5)); },
    pocket: k => k.wrap(52, 128, .01, .13, .022, { nv: 2 }),
    plate: k => { k.wrap(18, 162, .14, .41, .034); k.wrap(198, 342, .14, .41, .034); k.wrap(58, 122, -.02, .12, .026); },
    pads: k => k.pair(s => { k.ball(s * .33, .37, 0, .13, .1, .125, .42, 1); k.ball(s * .35, .32, 0, .115, .09, .115, .42, .8); }),
    spikes: k => k.pair(s => { k.lock([s * .34, .42, 0], [s * .56, .58, 0], .12, { flat: 1, n: 4 }); k.lock([s * .36, .36, .06], [s * .6, .4, .1], .09, { flat: 1, n: 4 }); }),
    core: k => k.ball(0, .28, .185, .05, .05, .025),
    straps: k => k.pair(s => { k.wrap(90 - s * 42, 90 - s * 30, .0, .43, .028); k.wrap(270 + s * 30, 270 + s * 42, 0, .43, .028); }),
    cape: k => k.sheet(9, 7, (u, v) => { const q = (u - .5) * 2, w = lerp(.22, .43, v); return [q * w, .44 - v * .92, -.13 + q * q * .09 * (1 - v * .6) - v * .17 - cos(q * 7) * .022 * v]; }),
    fur: k => { for (let i = 0; i < 11; i++) { const a = lerp(-.1, PI + .1, i / 10); k.ball(cos(a) * .21, .42 + sin(a) * .03, -sin(a) * .13, .075, .06, .07); } },
    pack: k => { k.rbox(0, .2, -.24, .3, .36, .15); k.pair(s => { k.lathe(s * .1, -.27, [[-.02, .02], [-.02, .075], [.06, .045], [.1, .045]], 10); }); },
    back: k => { k.pair(s => { k.lock([0, .1, -.19], [s * .22, .2, -.22], .17, { flat: .4, tip: .75, root: .3, out: [0, 0, -1], n: 4 }); k.lock([0, .08, -.19], [s * .11, -.2, -.25], .09, { flat: .3, tip: .8, out: [0, 0, -1], n: 4 }); }); k.ball(0, .1, -.2, .045); },
    sash: k => { k.wrap(0, 360, -.04, .04, .028, { nv: 2 }); k.lock([.16, 0, .1], [.26, -.42, .12], .12, { flat: .25, tip: .85, out: [1, 0, 1], n: 5 }); },
    chest: k => k.rbox(0, .27, .172, .2, .05, .015),
    stripes: k => { k.wrap(76, 80, -.02, .43, .012); k.wrap(100, 104, -.02, .43, .012); },
    /* suits: panels that lie on the body, and marks on the chest */
    front: k => k.wrap(56, 124, -.03, .43, .01), yoke: k => { k.wrap(0, 360, .3, .43, .012); k.wrap(74, 106, .16, .31, .012); }, flanks: k => k.pair(s => k.wrap(90 - s * 90 - 34, 90 - s * 90 + 34, -.03, .37, .011)),
    chev: k => { for (const y of [.31, .22, .13]) onChest(k, [[[-.13, y - .06], [0, y], [0, y - .045], [-.13, y - .105]], [[0, y], [.13, y - .06], [.13, y - .105], [0, y - .045]]]); },
    rays: k => { onChest(k, [Array.from({ length: 13 }, (_, i) => [cos(i / 12 * PI) * .06, .2 + sin(i / 12 * PI) * .06])]); for (let i = 0; i < 5; i++) { const a = (.1 + i * .2) * PI, c = cos(a), q = sin(a); onChest(k, [[[c * .075 - q * .014, .2 + q * .075 + c * .014], [c * .145, .2 + q * .145], [c * .075 + q * .014, .2 + q * .075 - c * .014]]]); } },
    dash: k => { for (const [y, w] of [[.33, .15], [.25, .12], [.17, .09]]) onChest(k, [[[-w, y - .03], [w, y + .03], [w * .8, y - .005], [-w, y - .055]]]); },
    peak: k => { onChest(k, [[[-.15, .16], [0, .36], [0, .27], [-.09, .16]], [[0, .36], [.15, .16], [.09, .16], [0, .27]]]); },
    orbit: k => { onChest(k, [oval(.045, .045, 12).map(([x, y]) => [x, y + .27])]); for (let i = 0; i < 10; i++) { const at = (a, R) => [cos(a) * R * 1.7, .27 + sin(a) * R * .8], a = i / 10 * TAU, b = (i + .7) / 10 * TAU; onChest(k, [[at(a, .085), at(b, .085), at(b, .07), at(a, .07)]]); } },
    hex: k => { onChest(k, [Array.from({ length: 6 }, (_, i) => [cos(i / 6 * TAU) * .055, .27 + sin(i / 6 * TAU) * .055])], .05); }, hex1: k => { onChest(k, [Array.from({ length: 6 }, (_, i) => [cos(i / 6 * TAU) * .085, .27 + sin(i / 6 * TAU) * .085])], .043); },
    ribs: k => { for (const y of [.02, .09]) k.pair(s => k.wrap(90 - s * 42, 90 - s * 6, y, y + .045, .024, { nv: 2 })); }, pouches: k => { for (const a of [20, 55, 125, 160, 235, 270, 305]) k.wrap(a - 9, a + 9, -.035, .05, .045, { nv: 2 }); },
    tunic: k => k.wrap(74, 106, -.03, .43, .014), blots: k => { for (const [x, y, q] of [[-.09, .33, .03], [.07, .36, .026], [.03, .24, .034], [-.07, .18, .028], [.09, .14, .03], [-.02, .08, .026]]) onChest(k, [starry(q, q * .5, 6).map(([a, b]) => [x + a, y + b])], .03); },
    clasps: k => k.pair(s => k.ball(s * .15, .41, .1, .035, .035, .02)), jets: k => k.pair(s => { k.rbox(s * .12, .24, -.2, .12, .24, .1, 0, 0, 0, .3); k.lathe(s * .12, -.21, [[.06, .05], [.12, .035]], 10, true); }), jets1: k => k.pair(s => k.ball(s * .12, .07, -.21, .035, .045, .035)),
    capes: k => { for (let i = 0; i < 4; i++) k.sheet(3, 9, (u, v) => heroCape((i * 2 + u) / 7, v, .012)); for (let i = 0; i < 4; i++) k.sheet(3, 9, (u, v) => heroCape((i * 2 + u) / 7, v, -.012)); },
    capep: k => k.sheet(20, 9, (u, v) => { const p = heroCape(u, v, 0); p[1] -= v * v * .1 * (1 - abs(((u * 5) % 1) * 2 - 1)) - .02; return p; })
  };
  for (const s in CLOTH) shape('c.' + s, CLOTH[s]);
  /* cloth around a thigh, for people who sit, and its hem */
  shape('c.lap', k => k.lathe(0, 0, [[-.46, .64], [-.2, .62], [.2, .56], [.5, .46]], 14, true)); shape('c.laph', k => k.lathe(0, 0, [[-.47, .665], [-.4, .665]], 14, true));
  shape('c.bell', k => k.lathe(0, 0, [[-.5, .92], [-.44, .9], [0, .66], [.4, .5], [.5, .42]], 12, true));

  /* ================= extras ================= meshes on the head (h) or on the torso (t) */
  shape('x.ears', k => k.pair(s => k.lock([s * .33, .44, 0], [s * .47, .92, .02], .34, { flat: .5, root: 1, fat: .05, out: [0, 0, 1], n: 4 }))); shape('x.ears1', k => k.pair(s => k.lock([s * .34, .5, .07], [s * .45, .8, .08], .2, { flat: .3, root: 1, fat: .05, out: [0, 0, 1], n: 3 })));
  shape('x.band', k => { k.rbox(0, .24, 0, 1.17, .13, 1.05, 0, 0, 0, .3); k.ball(0, .24, -.56, .08, .07, .05); }); shape('x.band1', k => { k.pair(s => k.lock([s * .03, .24, -.56], [s * .26, -.18, -1.05], .15, { bend: [0, .16, -.1], flat: .2, tip: .8, out: [1, 0, 0], n: 6 })); }); shape('x.band2', k => { k.rbox(0, .24, .53, .4, .15, .03, 0, 0, 0, .2); });
  shape('x.fox', k => { k.ball(.5, .34, .2, .13, .25, .27); k.lock([.55, .28, .3], [.72, .14, .42], .22, { flat: .8, n: 4 }); k.pair(s => k.lock([.52, .5, .2 + s * .15], [.56, .78, .2 + s * .22], .17, { flat: .5, root: 1, fat: .05, out: [1, 0, 0], n: 3 })); }); shape('x.fox1', k => { k.pair(s => { k.lock([.635, .4, .2 + s * .05], [.62, .46, .2 + s * .18], .06, { flat: .4, out: [1, 0, 0], n: 3 }); k.lock([.6, .54, .2 + s * .15], [.6, .7, .2 + s * .2], .08, { flat: .5, root: 1, fat: .05, out: [1, 0, 0], n: 3 }); }); k.ball(.74, .15, .43, .035); });
  shape('x.specs', k => { k.pair(s => { const p = []; for (let i = 0; i <= 16; i++) p.push([s * .22 + cos(i / 16 * TAU) * .18, .02 + sin(i / 16 * TAU) * .17, .52]); k.tube(p, .022, 5); k.tube([[s * .4, .06, .52], [s * .53, .08, .46], [s * .54, .08, .0]], .018, 5); }); k.tube([[-.05, .05, .52], [0, .07, .53], [.05, .05, .52]], .018, 5); });
  shape('x.patch', k => { k.ball(-.22, .02, .47, .18, .2, .06); k.tube([[-.22, .1, .5], [.1, .3, .48], [.53, .38, .3], [.54, .4, -.3]], .022, 4); k.tube([[-.22, .1, .5], [-.54, .22, .34], [-.55, .3, -.3]], .022, 4); });
  shape('x.scarf', k => { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU; p.push([cos(a) * .17, .47 + sin(a) * -.02, sin(a) * .145]); } k.tube(p, .062, 8); }); shape('x.scarf1', k => { k.lock([.06, .46, -.16], [.16, -.12, -.5], .17, { bend: [0, .12, -.1], flat: .22, tip: .85, root: .7, out: [0, .4, -1], n: 7 }); k.lock([-.05, .46, -.16], [-.18, .02, -.56], .16, { bend: [0, .14, -.1], flat: .22, tip: .85, root: .7, out: [0, .4, -1], n: 7 }); });
  shape('x.halo', k => { const p = []; for (let i = 0; i <= 24; i++) p.push([cos(i / 24 * TAU) * .4, .84, sin(i / 24 * TAU) * .4 - .02]); k.tube(p, .045, 7); });
  shape('x.oni', k => k.pair(s => k.lock([s * .3, .44, .22], [s * .44, .98, .34], .2, { bend: [s * .14, -.04, .0], flat: 1, root: 1, fat: .05, n: 6 })));
  shape('x.blades', k => k.pair(s => { const c = [0, .2, -.21]; k.lock([c[0] - s * .34, c[1] - .34, c[2]], [c[0] + s * .22, c[1] + .24, c[2]], .07, { flat: .5, root: 1, tip: 1, fat: .5, out: [0, 0, 1], bend: [s * .03, -.03, 0], n: 5 }); })); shape('x.blades1', k => k.pair(s => { const c = [0, .2, -.21]; k.lock([c[0] + s * .24, c[1] + .26, c[2]], [c[0] + s * .42, c[1] + .45, c[2]], .055, { flat: .8, root: 1, tip: 1, fat: .5, n: 3 }); k.rbox(s * .23, .45, -.21, .13, .025, .1, 0, 0, s * -.75); }));
  /* masks that belong to an outfit; the eyes come through the front */
  shape('x.mask', k => k.rbox(0, .03, 0, 1.075, .36, .925, 0, 0, 0, .3)); shape('x.cowl', k => k.rbox(0, .16, 0, 1.085, .6, .93, 0, 0, 0, .2)); shape('x.brow', k => { k.rbox(0, .3, 0, 1.1, .07, .95, 0, 0, 0, .3); k.rbox(0, .4, .0, .16, .13, .96, 0, 0, 0, .3); });
  shape('x.points', k => k.pair(s => k.lock([s * .4, .4, .12], [s * .5, .82, -.3], .2, { bend: [s * .16, .04, .1], flat: 1, root: 1, fat: .05, n: 6 }))); shape('x.fins', k => k.pair(s => { for (const y of [.16, .02]) k.lock([s * .54, y, .12], [s * .66, y + .2, -.5], .12, { flat: .3, root: 1, fat: .05, out: [s, 0, 0], n: 4 }); }));
  shape('x.wings', k => k.pair(s => { for (let i = 0; i < 6; i++) { const a = 1.15 - i * .36, l = .78 - i * .075; k.lock([s * .08, .3, -.17], [s * (.12 + cos(a) * l), .3 + sin(a) * l * .9, -.3 - i * .02], .2, { bend: [s * .05, .1, -.05], flat: .2, tip: .15, root: .5, fat: .6, out: [0, 0, -1], n: 6 }); } }));

  /* ================= glasses ================= on the head: a frame and, one layer further out, its lenses. The eyes end at z .51 */
  const HEART = Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return [.0115 * 16 * sin(a) ** 3, .0125 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) + .02]; });
  const lensAt = (pts, s, k = 1, y = .02) => pts.map(([x, v]) => [s * (.225 + x * k), y + v * k]);
  const temples = (k, y = .08, h = .05) => k.pair(s => { k.rbox(s * .5, y, .5, .14, h, .04); k.rbox(s * .565, y, .22, .03, h, .6); });
  const glasses = (name, pts, rim, h) => { shape('e.' + name, k => { k.pair(s => k.cut(lensAt(pts, s, rim), .49, .545)); k.rbox(0, .07, .52, .1, .035, .035); temples(k, .08, h); }); shape('e.' + name + '1', k => k.pair(s => k.cut(lensAt(pts, s), .54, .562))); };
  glasses('block', [[-.16, .1], [.17, .12], [.18, .04], [.13, -.12], [-.1, -.13], [-.16, -.03]], 1.24, .07);
  glasses('round', oval(.155), 1.14, .03);
  glasses('pilot', [[-.13, .1], [.13, .11], [.18, .04], [.15, -.09], [.04, -.17], [-.07, -.13], [-.14, -.02]], 1.13, .03);
  glasses('heart', HEART, 1.16, .05);
  glasses('star', starry(.21, .11), 1.2, .05);
  shape('e.cinema', k => { k.pair(s => k.cut(lensAt(oval(.21, .15, 12, .35), s), .49, .54)); k.rbox(0, .06, .52, .12, .09, .04); temples(k, .08, .09); });
  shape('e.cinema1', k => k.cut(lensAt(oval(.15, .1, 12, .35), -1), .535, .555)); shape('e.cinema2', k => k.cut(lensAt(oval(.15, .1, 12, .35), 1), .535, .555));
  shape('e.shutter', k => { k.pair(s => { for (let i = 0; i < 5; i++) k.rbox(s * .225, .15 - i * .065, .53, .36, .03, .035); for (const x of [.05, .4]) k.rbox(s * x, .02, .525, .035, .31, .04); }); temples(k, .08, .06); });
  shape('e.ski', k => { k.rbox(0, .03, .5, .98, .4, .12, 0, 0, 0, .45); k.rbox(0, .03, 0, 1.17, .13, 1.0, 0, 0, 0, .3); }); shape('e.ski1', k => k.rbox(0, .03, .54, .86, .29, .08, 0, 0, 0, .45));
  shape('e.pixel', k => { const u = .058; for (const [x, y, w] of [[0, 2, 17], [-4.2, 1, 7], [4.2, 1, 7], [-4.2, 0, 6], [4.2, 0, 6], [-4.2, -1, 4], [4.2, -1, 4]]) k.rbox(x * u, .03 + y * u, .53, w * u, u, .05, 0, 0, 0, .05); k.pair(s => k.rbox(s * .55, .03 + 2 * u, .24, .04, u, .6, 0, 0, 0, .05)); });
  shape('e.pixel1', k => { const u = .058; k.pair(s => { for (const [x, y] of [[-1.5, 1], [-.5, 0], [.5, 1], [-2.5, 0]]) k.rbox((s * 4.2 + x) * u, .03 + y * u, .556, u, u, .02, 0, 0, 0, .05); }); });
  shape('e.visor', k => { k.rbox(0, .13, .5, 1.1, .05, .12); k.rbox(0, -.1, .5, 1.0, .04, .1); k.pair(s => { k.rbox(s * .56, .04, .28, .06, .24, .46); k.ball(s * .59, .04, .04, .05, .11, .11); }); }); shape('e.visor1', k => k.rbox(0, .02, .52, 1.06, .2, .09, 0, 0, 0, .4));

  /* ================= capes ================= pinned at the shoulders. len: how long, hem: how much of it is missing at u */
  const drape = (len, hem = () => 0, wide = .43) => (x, y, z) => { const u = x + .5, v = y * (1 - hem(u)), q = x * 2, w = lerp(.23, wide, v); return [q * w, .44 - v * len, -.135 + q * q * .09 * (1 - v * .6) - v * .17 * len / .92 - cos(q * 7) * .022 * v + z]; };
  const CUTS = { long: [.92], short: [.52, () => 0, .36], royal: [1.04, () => 0, .54], torn: [.92, u => .05 + .2 * abs((u * 5.5 + .3) % 1 - .5) + .12 * abs((u * 2.3) % 1 - .5)], split: [1, u => .3 * max(0, 1 - abs(u - .5) * 3.4)] };
  for (const n in CUTS) { const f = drape(...CUTS[n]); shape('w.' + n, k => k.sheet(n === 'torn' || n === 'split' ? 22 : 10, 7, (u, v) => f(u - .5, v, 0)));
    shape('w.' + n + '1', k => { for (const z of [-.012, .012]) k.sheet(n === 'torn' || n === 'split' ? 22 : 10, 1, (u, v) => f(u - .5, lerp(.9, 1.005, v), z)); }); }
  const LONG = drape(.92), onCape = (k, l) => l.forEach(p => k.cut(p, 0, -.014, LONG)), BOLT = [[[.03, .22], [-.09, .56], [.03, .52]], [[-.03, .8], [.09, .46], [-.03, .5]]];
  shape('w.bolt', k => onCape(k, BOLT.map(t => t.map(([x, y]) => [x * 1.7, y])))); shape('w.star', k => onCape(k, [starry(.2, .085).map(([x, y]) => [x, .5 - y * .85])]));
  shape('w.flame', k => k.band(-.5, .5, () => 1, u => .74 - .2 * abs(sin(u * 5 * PI)) ** .6 * (.7 + .3 * cos(u * 9)), -.014, 40, LONG)); shape('w.flame1', k => k.band(-.5, .5, () => 1, u => .86 - .14 * abs(sin(u * 5 * PI)) ** .6, -.024, 40, LONG));
  shape('w.night', k => onCape(k, [[-.3, .25, .05], [.22, .2, .035], [.02, .38, .06], [-.18, .55, .035], [.3, .5, .055], [.1, .68, .035], [-.34, .78, .06], [.28, .84, .04], [-.06, .86, .045]].map(([x, y, r]) => starry(r, r * .36, 4).map(([a, b]) => [x + a * 1.2, y + b])))); shape('w.moon', k => k.cut(oval(.09, .08, 14).map(([x, y]) => [x + .14, y + .32]), 0, -.013, LONG));
  shape('w.collar', k => k.wrap(150, 390, .37, .5, .055, { nv: 3, both: true })); shape('w.clasp', k => { k.ball(0, .4, .165, .045, .045, .025); k.pair(s => k.tube([[0, .4, .16], [s * .1, .42, .14], [s * .2, .43, .05]], .014, 5)); });

  /* ================= sneakers ================= at the ankle, the ground at -.13, toes along +z. The same shapes in many colours */
  const side = (k, l, x) => k.pair(s => l.forEach(p => k.cut(p, x - .01, x + .008, (z, y, d) => [s * d, y, z]))), laces = (k, y, z, n) => { for (let i = 0; i < n; i++) k.rbox(0, y - i * .026, z + i * .027, .1, .014, .018, -.7); };
  const last = (top, slope) => [{ k: .03, l: [-1, 1].flatMap(e => [[[e * .03, top, -.05], [e * .03, -.08, -.06], .048, .05], [[e * .03, top, .0], [e * .031, -.08, -.0], .046, .05], [[e * .026, slope, .03], [e * .027, -.066, .125], .05, .047], [[e * .031, -.08, -.0], [e * .03, -.082, .125], .05, .05]]) }];
  skinned('s.hi', .019, .05, last(.035, -.01), .03, -.108);
  shape('s.hi1', k => { sole(k, [[-.1, .008, 0], [-.075, .009, .2], [-.055, .003, .7], [-.038, -.014, 1.2]], .004, .07, .43); sole(k, [[-.1, .006, 0], [-.04, .0, 0], [.02, -.008, 0], [.03, -.016, 1]], .005, .62, .88); k.lathe(0, -.024, [[.045, .07], [.05, .084], [.066, .09], [.082, .086], [.09, .072]], 16); });
  shape('s.hi2', k => { k.rbox(0, .066, .056, .085, .085, .026, .1, 0, 0, .4); laces(k, .035, .068, 4); });
  shape('s.flat', k => sole(k, [[-.131, -.006, -.6], [-.124, .003, 0], [-.1, .003, .1], [-.092, -.006, 1]], .01));
  shape('s.bolt', k => side(k, [[[-.035, .03], [.035, -.018], [-.005, -.03]], [[.085, -.075], [.01, -.03], [.045, -.018]]], .08));
  skinned('s.lo', .019, .05, last(-.025, -.05), .03, -.108);
  shape('s.lo1', k => { sole(k, [[-.09, .006, 0], [-.05, .0, 0], [-.005, -.008, 0], [.005, -.016, 1]], .005, .62, .88); sole(k, [[-.09, .006, 0], [-.07, .004, .3], [-.056, -.006, .9]], .004, .12, .38); k.lathe(0, -.026, [[.0, .076], [.004, .085], [.016, .087], [.026, .076]], 16); });
  shape('s.lo2', k => { k.rbox(0, .012, .058, .085, .07, .028, -.1, 0, 0, .4); laces(k, -.006, .078, 3); });
  shape('s.run', k => sole(k, [[-.131, -.012, -.6], [-.12, .004, 0], [-.095, .0, .1], [-.08, .003, .2], [-.072, -.008, 1]], .012));
  shape('s.air', k => { k.pair(s => k.rbox(s * .073, -.1, -.052, .018, .026, .08, s * -.2, 0, 0, .4)); k.rbox(0, -.1, -.124, .06, .026, .018, 0, 0, 0, .4); });
  shape('s.chev', k => side(k, [[[-.03, -.01], [.0, -.01], [.045, -.045], [.012, -.045]], [[-.03, -.08], [.0, -.08], [.045, -.045], [.012, -.045]]], .077));

  /* ================= backpacks ================= on the torso, against its back at z -.16 */
  const face = (k, l, z = -.345) => l.forEach(p => k.cut(p, z, z - .016)), square = (x, y, w, h = w) => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
  shape('p.straps', k => { k.pair(s => k.wrap(90 - s * 48, 90 - s * 34, .06, .44, .042)); k.pair(s => k.tube([[s * .15, .43, .13], [s * .16, .49, 0], [s * .13, .42, -.17]], .028, 5)); });
  shape('p.day', k => { k.rbox(0, .19, -.25, .33, .4, .17, 0, 0, 0, .45); k.tube([[-.05, .38, -.25], [-.04, .44, -.25], [.04, .44, -.25], [.05, .38, -.25]], .014, 5); }); shape('p.day1', k => { k.rbox(0, .1, -.33, .26, .18, .07, 0, 0, 0, .45); k.pair(s => k.rbox(s * .175, .08, -.25, .04, .15, .1)); k.rbox(0, .285, -.336, .25, .018, .012); });
  shape('p.flap', k => { k.rbox(0, .3, -.27, .345, .17, .19, 0, 0, 0, .45); k.pair(s => k.rbox(s * .09, .15, -.342, .035, .2, .02)); }); shape('p.buckle', k => k.pair(s => k.rbox(s * .09, .15, -.356, .05, .035, .016)));
  shape('p.mini', k => { k.rbox(0, .22, -.23, .24, .25, .13, 0, 0, 0, .45); k.pair(s => k.ball(s * .09, .36, -.23, .05, .05, .035)); }); shape('p.mini1', k => { k.rbox(0, .17, -.3, .18, .1, .04, 0, 0, 0, .45); k.ball(0, .27, -.3, .022); });
  shape('p.roll', k => { k.tube([[-.24, .44, -.25], [0, .44, -.25], [.24, .44, -.25]], .07, 10); k.pair(s => k.ball(s * .24, .44, -.25, .012, .07, .07)); });
  const GUITAR = [[-.05, .62], [.05, .62], [.055, .3], [.13, .24], [.12, .12], [.17, 0], [.13, -.13], [0, -.18], [-.13, -.13], [-.17, 0], [-.12, .12], [-.13, .24], [-.055, .3]], lean2 = (x, y, z) => [x * cos(.3) + y * sin(.3), .12 + y * cos(.3) - x * sin(.3), z];
  shape('p.guitar', k => k.cut(GUITAR, -.17, -.29, lean2)); shape('p.guitar1', k => { k.cut(GUITAR.map(([x, y]) => [x * 1.08, y * 1.03]), -.215, -.235, lean2); k.cut(oval(.05, .05, 12), -.285, -.3, lean2); });
  shape('p.shell', k => k.ball(0, .16, -.17, .25, .29, .17)); shape('p.shell1', k => { k.ball(0, .16, -.165, .285, .325, .035); }); shape('p.shell2', k => { const at = (x, y, z) => [x, .16 + y, -.17 - .17 * sqrt(max(0, 1 - (x / .25) ** 2 - (y / .29) ** 2)) - z]; k.cut(oval(.075, .085, 6), -.01, .01, at); for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; k.cut(oval(.055, .06, 6).map(([x, y]) => [x + cos(a) * .15, y + sin(a) * .175]), -.01, .01, at); } });
  shape('p.bear', k => { k.ball(0, .12, -.26, .15, .16, .1); k.ball(0, .33, -.27, .13, .12, .1); k.pair(s => { k.ball(s * .1, .43, -.26, .05, .05, .03); k.ball(s * .15, .17, -.29, .05, .08, .05); k.ball(s * .1, -.02, -.31, .06, .06, .07); }); }); shape('p.bear1', k => { k.ball(0, .3, -.36, .055, .045, .03); k.ball(0, .12, -.33, .09, .1, .04); k.pair(s => k.ball(s * .1, -.02, -.375, .035, .035, .012)); }); shape('p.bear2', k => { k.pair(s => k.ball(s * .05, .36, -.36, .016)); k.ball(0, .32, -.39, .02, .015, .012); });
  shape('p.cube', k => k.rbox(0, .19, -.32, .42, .42, .32, 0, 0, 0, .1)); shape('p.cube1', k => { k.rbox(0, .37, -.32, .43, .03, .33, 0, 0, 0, .2); face(k, [[[-.12, .22], [.03, .22], [.03, .14], [-.12, .14]], [[.03, .27], [.13, .18], [.03, .09]]], -.478); });
  shape('p.rocket', k => k.pair(s => { k.lathe(s * .1, -.26, [[-.02, .02], [-.02, .08], [.3, .085], [.38, .06], [.44, .005]], 12); })); shape('p.rocket1', k => { k.pair(s => { k.lathe(s * .1, -.26, [[-.09, .075], [-.02, .045], [0, .05]], 12); k.lathe(s * .1, -.26, [[.2, .088], [.24, .09]], 12); k.rbox(s * .2, .04, -.26, .08, .14, .02, 0, 0, s * .4); }); k.rbox(0, .18, -.2, .16, .2, .05); }); shape('p.jet', k => k.pair(s => k.lathe(s * .1, -.26, [[-.3, .002], [-.2, .035], [-.1, .055], [-.08, .02]], 8)));
  shape('p.crystal', k => { for (const [x, X, Y, Z, w] of [[0, 0, .66, -.36, .17], [-.09, -.27, .56, -.34, .13], [.09, .28, .54, -.33, .13], [-.05, -.13, .5, -.48, .1], [.06, .15, .46, -.47, .1]]) k.lock([x, .28, -.26], [X, Y, Z], w, { flat: .9, root: .8, fat: .6, n: 5, m: 5 }); });
  /* the loud ones: a big flat bag with something on its back */
  shape('p.loud', k => k.rbox(0, .2, -.255, .4, .47, .18, 0, 0, 0, .35)); shape('p.loud1', k => { k.rbox(0, .2, -.25, .415, .485, .03, 0, 0, 0, .3); k.tube([[-.05, .43, -.25], [-.04, .48, -.25], [.04, .48, -.25], [.05, .43, -.25]], .016, 5); });
  const smile = u => .18 * (2 * u - 1) ** 2, jawUp = u => .13 + smile(u) * .75, jawLo = u => jawUp(u) - .19 * Math.pow(max(0, 1 - (2 * u - 1) ** 2), .6);
  shape('p.mouth', k => k.band(-.18, .18, jawLo, jawUp, -.35, 20)); shape('p.teeth', k => { for (let i = 0; i < 8; i++) { const u0 = i / 8 + .008, u1 = (i + 1) / 8 - .008, m = (u0 + u1) / 2, X = u => lerp(-.18, .18, u), h = jawUp(m) - jawLo(m); k.cut([[X(u0), jawUp(u0)], [X(u1), jawUp(u1)], [X(m), jawUp(m) - h * .48]], -.348, -.364); if (i > 0 && i < 7) k.cut([[X(u0), jawLo(u0)], [X(u1), jawLo(u1)], [X(m), jawLo(m) + h * .38]], -.348, -.36); } });
  shape('p.glare', k => k.pair(s => k.cut([[s * .03, .27], [s * .16, .37], [s * .15, .27], [s * .09, .245]], -.34, -.36))); shape('p.pupil', k => k.pair(s => k.cut(oval(.017, .032, 8).map(([x, y]) => [x + s * .1, y + .293]), -.355, -.368)));
  shape('p.eye', k => k.cut(oval(.15, .1, 18).map(([x, y]) => [x, y + .2]), -.34, -.358)); shape('p.eye1', k => k.cut(oval(.075, .085, 14).map(([x, y]) => [x, y + .2]), -.355, -.368)); shape('p.eye2', k => k.cut(oval(.022, .06, 10).map(([x, y]) => [x, y + .2]), -.365, -.376));
  shape('p.drip', k => k.band(-.185, .185, u => .3 - .24 * abs(sin(u * 4.5 * PI + .4)) ** 1.6 * (.55 + .45 * sin(u * 11 + 1)), () => .41, -.352, 44)); shape('p.check', k => { for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) face(k, [square(-.144 + i * .072, .02 + j * .072, .072)], -.34); });
  shape('p.bolt', k => face(k, [[[.05, .4], [-.11, .18], [.04, .2]], [[-.05, 0], [.11, .22], [-.04, .2]]])); shape('p.flame', k => k.band(-.185, .185, () => 0, u => .1 + .25 * abs(sin(u * 3.5 * PI + .5)) ** .7 * (.75 + .25 * cos(u * 14)), -.35, 40)); shape('p.flame1', k => k.band(-.185, .185, () => 0, u => .04 + .16 * abs(sin(u * 3.5 * PI + .5)) ** .7, -.358, 40));
  shape('p.wings', k => k.pair(s => { for (let i = 0; i < 4; i++) k.lock([s * .17, .3 - i * .05, -.25], [s * (.52 - i * .07), .46 - i * .13, -.32], .13, { bend: [s * .02, .07, 0], flat: .3, tip: .2, root: .6, fat: .5, out: [0, 0, -1], n: 5 }); })); shape('p.fin', k => k.cut([[-.02, .42], [-.08, .53], [-.2, .63], [-.25, .62], [-.21, .52], [-.2, .4]].reverse(), -.025, .025, (z, y, x) => [x, y, -.24 + z]));

  /* ---------- the lists. [name, ...]. Colours: main, second. em: glow ---------- */
  const HAIR = [null,
    { s: 'spiky', c: '#2b2d38' }, { s: 'pony', c: '#7a3f22', c2: '#e23c3c' }, { s: 'swept', c: '#d8b25c' }, { s: 'blaze', c: '#ffcf2e', em: .3 },
    { s: 'twin', c: '#ff8fc4', c2: '#fff0a0' }, { s: 'bob', c: '#8b5cf0' }, { s: 'buns', c: '#ffd76a', c2: '#ff5c8a' }, { s: 'drills', c: ['#ff9ad8', '#b49aff', '#8fdcff'], c2: '#ffffff', em: .2 },
    { s: 'topknot', c: '#23242c', c2: '#c8302c' }, { s: 'shaggy', c: '#a9b2bd' }, { s: 'braid', c: '#5a2f26', c2: '#e8b43a' }, { s: 'mane', c: '#e8302c', em: .1 },
    { s: 'ahoge', c: '#6b4630' }, { s: 'pomp', c: '#17181d' }, { s: 'hime', c: '#252a4a' }, { s: 'flow', c: ['#3cc8ff', '#5a7bff', '#3cffd0'], em: .25 },
    { s: 'bob', c: '#2ed0c0' }, { s: 'spiky', c: '#4f7dff' }, { s: 'twin', c: '#28d8c8', c2: '#22252c' }, { s: 'mane', c: ['#ff5ad0', '#ffb03c', '#5affc0', '#5aa0ff', '#b45aff'], em: .4 }];
  /* legs, arms and shoes are colours; parts are [mesh, colour, glow]. bell: wide sleeves. boot: tall boots. Without `fore` the forearms are bare */
  const FITS = [null,
    { top: '#e8762c', arm: '#e8762c', leg: '#e8762c', shin: '#e8762c', shoe: '#24408c', parts: [['vee', '#24408c'], ['flaps', '#e8762c'], ['belt', '#24408c'], ['knot', '#24408c']] },
    { top: '#f2f2ee', arm: '#f2f2ee', fore: '#f2f2ee', leg: '#f2f2ee', shin: '#f2f2ee', shoe: '#e8b88c', bare: 1, parts: [['vee', '#dadad2'], ['flaps', '#f2f2ee'], ['belt', '#17181d'], ['knot', '#17181d']] },
    { top: '#c8302c', arm: '#c8302c', fore: '#c8302c', leg: '#2a2d36', shin: '#2a2d36', shoe: '#f2f2f2', parts: [['stripes', '#ffffff'], ['stand', '#c8302c'], ['chest', '#ffffff']] },
    { top: '#2050c8', arm: '#2050c8', fore: '#e8b83c', hand: '#e8b83c', leg: '#1b2c68', shin: '#e8b83c', shoe: '#e8b83c', boot: 1, parts: [['plate', '#3c78f0'], ['pads', '#e8b83c'], ['belt', '#e8b83c'], ['core', '#7af0ff', 1], ['cape', '#d8282c']] },
    { top: '#ffffff', arm: '#ffffff', leg: 0, shin: '#ffffff', shoe: '#5a2f26', parts: [['sailor', '#2c4a9c'], ['bow', '#e83c4c'], ['skirt', '#2c4a9c'], ['hem', '#ffffff']] },
    { top: '#ff9cc8', arm: '#ff9cc8', fore: '#ffffff', hand: '#ffffff', leg: 0, shin: '#ff9cc8', shoe: '#ff6fae', boot: 1, parts: [['tutu', '#ff7ab8'], ['frill', '#ffffff'], ['bow', '#ffe060'], ['core', '#ff4a9a', .8], ['back', '#ffe060']] },
    { top: '#26272e', arm: '#26272e', fore: '#26272e', leg: 0, shin: '#f4f4f6', shoe: '#17181d', parts: [['skirt', '#26272e'], ['frill', '#ffffff'], ['apron', '#ffffff'], ['bow', '#c83248'], ['back', '#ffffff']] },
    { top: '#e8f0ff', arm: '#ffe27a', fore: '#e8f0ff', hand: '#ffffff', leg: '#ffffff', shin: '#ffe27a', shoe: '#ffe27a', boot: 1, em: .1, parts: [['tutu', ['#bfe0ff', '#ffc8f0', '#d8c8ff'], .25], ['frill', '#ffffff', .2], ['plate', '#ffe27a'], ['core', '#7ae0ff', 1], ['cape', ['#bfe0ff', '#ffc8f0', '#d8c8ff'], .25], ['bow', '#ff9cd8']] },
    { top: '#2c3a34', arm: '#2c3a34', fore: '#3a4640', hand: '#22262b', leg: '#2c3a34', shin: '#d8d0b8', shoe: '#22262b', parts: [['vest', '#5a7a4c'], ['straps', '#22262b'], ['belt', '#22262b'], ['pocket', '#4a6640']] },
    { top: '#f4efe4', arm: '#f4efe4', leg: '#28304a', shin: '#28304a', shoe: '#b08850', bell: '#f4efe4', parts: [['vee', '#28304a'], ['flaps', '#28304a'], ['obi', '#8a2c34'], ['knot', '#8a2c34']] },
    { top: '#1f2126', arm: '#1f2126', fore: '#1f2126', leg: '#1f2126', shin: '#d8d4c8', shoe: '#1f2126', bell: '#2f8a6c', parts: [['coat', '#2f8a6c'], ['trim', '#f2f2ea'], ['belt', '#f2f2ea']] },
    { top: '#17181d', arm: '#17181d', fore: '#17181d', leg: '#17181d', shin: '#17181d', shoe: '#c8302c', bell: '#8c1c22', parts: [['robe', '#8c1c22'], ['trim', ['#ff8a2c', '#ffd23c', '#ff4a1c'], .7], ['vee', '#ffd23c'], ['obi', '#17181d'], ['knot', '#ffd23c'], ['pads', '#2a1c20'], ['spikes', '#ffd23c', .2]] },
    { top: '#ffffff', arm: '#2c3a5c', fore: '#2c3a5c', leg: '#6a7078', shin: '#6a7078', shoe: '#4a2c1c', parts: [['shirt', '#ffffff'], ['vest', '#2c3a5c'], ['lapel', '#223050'], ['tie', '#c8302c']] },
    { top: '#5a6ad8', arm: '#5a6ad8', fore: '#5a6ad8', leg: '#30333c', shin: '#30333c', shoe: '#ffffff', parts: [['hood', '#5a6ad8'], ['pocket', '#4a58c0'], ['chest', '#ffe060']] },
    { top: '#1c1e26', arm: '#1c1e26', fore: '#1c1e26', leg: '#1c1e26', shin: '#1c1e26', shoe: '#4a2c1c', parts: [['coat', '#1c1e26'], ['stand', '#1c1e26'], ['buttons', '#e8b83c'], ['trim', '#8c1c2c']] },
    { top: '#f4f4f8', arm: '#f4f4f8', fore: '#f4f4f8', hand: '#ffffff', leg: '#f4f4f8', shin: '#1c2450', shoe: '#1c2450', boot: 1, parts: [['lapel', '#e8b83c'], ['buttons', '#e8b83c'], ['pads', '#e8b83c'], ['belt', '#1c2450'], ['cape', '#1c2450'], ['fur', '#ffffff']] },
    { top: '#ffd23c', arm: '#ffd23c', fore: '#30333c', leg: '#30333c', shin: '#30333c', shoe: '#ffd23c', parts: [['stripes', '#30333c'], ['hood', '#ffd23c'], ['straps', '#30333c'], ['belt', '#ff5a8a']] },
    { top: '#e8ecf2', arm: '#30343e', fore: '#e8ecf2', hand: '#30343e', leg: '#30343e', shin: '#e8ecf2', shoe: '#30d8ff', boot: 1, parts: [['plate', '#e8ecf2'], ['pads', '#30d8ff', .4], ['core', '#30d8ff', 1], ['belt', '#30343e'], ['pack', '#4a505c']] },
    { top: '#191b24', arm: '#191b24', fore: ['#ff3cac', '#3cd8ff', '#b43cff'], hand: '#191b24', leg: '#191b24', shin: '#191b24', shoe: ['#ff3cac', '#3cd8ff', '#b43cff'], boot: 1, em: .5, parts: [['coat', '#23263a'], ['trim', ['#ff3cac', '#3cd8ff', '#b43cff'], .9], ['stand', '#23263a'], ['chest', ['#3cd8ff', '#b43cff', '#ff3cac'], .9], ['belt', ['#ff3cac', '#3cd8ff', '#b43cff'], .8], ['pads', '#30344c']] },
    { top: '#7a4cff', arm: '#ffffff', leg: 0, shin: '#ffffff', shoe: '#ff5aa8', parts: [['crop', '#ff5aa8'], ['skirt', '#7a4cff'], ['hem', '#ffe060', .4], ['belt', '#ffe060', .3], ['bow', '#ffe060', .3], ['back', '#ff5aa8']] },
    /* original heroes. mask: what is worn on the head, see x.mask */
    { top: '#e9e2d4', arm: '#16171b', fore: '#16171b', leg: '#2b3442', shin: '#2b3442', shoe: '#16171b', parts: [['tunic', '#2f7d86'], ['blots', '#ffb23c'], ['coat', '#16171b'], ['trim', '#24262d'], ['stand', '#16171b']] },
    { top: '#1d2a44', arm: '#d4462a', fore: '#d4462a', hand: '#1d2a44', leg: '#1d2a44', shin: '#d4462a', shoe: '#d4462a', boot: 1, mask: [['mask', '#d4462a']], parts: [['yoke', '#d4462a'], ['flanks', '#0f1728'], ['dash', '#3ce0d0', .3], ['belt', '#d4462a']] },
    { top: '#ff7a1c', arm: '#ff7a1c', fore: '#ffffff', hand: '#ffffff', leg: '#ff7a1c', shin: '#ffffff', shoe: '#ff7a1c', boot: 1, mask: [['mask', '#ff7a1c'], ['fins', '#ffffff']], parts: [['flanks', '#ffffff'], ['dash', '#ffffff', .2], ['belt', '#ffffff']] },
    { top: '#20242c', arm: '#f4c430', fore: '#2f86d8', hand: '#20242c', leg: '#20242c', shin: '#2f86d8', shoe: '#20242c', boot: 1, mask: [['mask', '#20242c']], parts: [['front', '#2f86d8'], ['yoke', '#f4c430'], ['peak', '#ffffff'], ['belt', '#f4c430']] },
    { top: '#24406e', arm: '#24406e', fore: '#f2efe6', hand: '#8c3a2a', leg: '#24406e', shin: '#8c3a2a', shoe: '#8c3a2a', boot: 1, mask: [['cowl', '#24406e']], parts: [['yoke', '#f2efe6'], ['chev', '#c8402c'], ['straps', '#6e4a2c'], ['belt', '#6e4a2c'], ['pads', '#f2efe6']] },
    { top: '#3f434c', arm: '#3f434c', fore: '#191a20', hand: '#191a20', leg: '#3f434c', shin: '#191a20', shoe: '#191a20', boot: 1, mask: [['cowl', '#191a20'], ['points', '#8b919b']], parts: [['plate', '#4c515c'], ['ribs', '#4c515c'], ['belt', '#c79a2c'], ['pouches', '#c79a2c'], ['capep', '#191a20']] },
    { top: '#f1f1ee', arm: '#f1f1ee', fore: '#a81f35', hand: '#a81f35', leg: '#f1f1ee', shin: '#a81f35', shoe: '#a81f35', boot: 1, parts: [['flanks', '#9aa0aa'], ['orbit', '#a81f35'], ['stand', '#a81f35'], ['belt', '#a81f35'], ['cape', '#a81f35']] },
    { top: '#2f6fe0', arm: '#2f6fe0', fore: '#2f6fe0', leg: '#2f6fe0', shin: '#e8503a', shoe: '#e8503a', boot: 1, parts: [['rays', '#ffd23c', .35], ['belt', '#ffd23c'], ['clasps', '#ffd23c'], ['cape', '#e8503a']] },
    { top: '#17384f', arm: '#17384f', fore: '#a3222e', hand: '#a3222e', leg: '#17384f', shin: '#a3222e', shoe: '#a3222e', boot: 1, parts: [['lapel', '#e3b341'], ['buttons', '#e3b341'], ['pads', '#e3b341', .1], ['belt', '#e3b341'], ['cape', '#f0ece2'], ['capes', '#a3222e']] },
    { top: '#a01c24', arm: '#a01c24', fore: '#e6b33c', hand: '#a01c24', leg: '#e6b33c', shin: '#a01c24', shoe: '#e6b33c', boot: 1, mask: [['cowl', '#a01c24'], ['brow', '#e6b33c']], parts: [['plate', '#c02a30'], ['ribs', '#e6b33c'], ['pads', '#c02a30'], ['belt', '#e6b33c'], ['hex1', '#e6b33c'], ['hex', '#9af4ff', 1], ['jets', '#e6b33c'], ['jets1', ['#7ae8ff', '#c8f8ff'], 1]] }];
  const EXTRAS = [null,
    { h: [['band', '#d8282c'], ['band1', '#d8282c'], ['band2', '#cfd6dc']] }, { t: [['scarf', '#d8282c'], ['scarf1', '#d8282c', 0, 1]] },
    { h: [['ears', '#3a3440'], ['ears1', '#ff9cc0']] }, { h: [['halo', '#ffe88a', 1]], glow: ['ring', '#ffe08a', .84, 1.15] },
    { h: [['fox', '#f4f0e8'], ['fox1', '#d8302c']] }, { t: [['blades', '#1c1e26'], ['blades1', '#c8a040']] },
    { h: [['specs', '#22252c']] }, { h: [['patch', '#17181d']] },
    { h: [['oni', '#d83434', .15]] }, { t: [['wings', ['#8ff0ff', '#b49aff', '#ff9ad8'], .55, 2]] }];

  const EYES = [null, [['block', '#17181d'], ['block1', '#2c3440']], [['round', '#d8a83c'], ['round1', '#ff8a3c', .15]], [['cinema', '#f4f4f0'], ['cinema1', '#e8303c', .2], ['cinema2', '#2c8cff', .2]],
    [['pilot', '#e8c04c'], ['pilot1', '#2a4a3c']], [['heart', '#ff4a8c'], ['heart1', '#ffb0d0', .15]], [['shutter', '#3cf08c', .25]], [['star', '#ffd23c', .1], ['star1', '#7a3cff', .2]], [['ski', '#22252c'], ['ski1', ['#ff8a3c', '#ff3cac', '#7a5cff'], .35]],
    [['pixel', '#0c0c10'], ['pixel1', '#ffffff', .4]], [['visor', '#d8dee8'], ['visor1', ['#3cf0ff', '#5a7aff', '#ff3cd8'], 1]]];
  /* cut: how it hangs. Parts with a 1 at the end stay on the shoulders, the rest swings with the cloth */
  const CAPES = [null, { cut: 'long', c: '#d8282c', parts: [['clasp', '#ffd23c', 0, 1]] }, { cut: 'short', c: '#2c5ac8', parts: [['short1', '#f2f2ea'], ['clasp', '#d8dee8', 0, 1]] }, { cut: 'torn', c: '#3c6a44', parts: [['clasp', '#c8a45c', 0, 1], ['collar', '#2c5034', 0, 1]] },
    { cut: 'long', c: '#1c2c6c', parts: [['bolt', '#ffd23c', .35], ['long1', '#ffd23c'], ['clasp', '#ffd23c', 0, 1]] }, { cut: 'long', c: '#f2f2f4', parts: [['star', '#e83c4c'], ['long1', '#2c5ac8'], ['clasp', '#e83c4c', 0, 1]] }, { cut: 'torn', c: '#7a6450', parts: [['torn1', '#54402e'], ['collar', '#54402e', 0, 1]] },
    { cut: 'split', c: '#17131c', parts: [['split1', '#a8182c'], ['collar', '#a8182c', 0, 1], ['clasp', '#e8b83c', 0, 1]] }, { cut: 'royal', c: '#8c1c3c', parts: [['royal1', '#ffffff'], ['fur', '#ffffff', 0, 1], ['clasp', '#ffd23c', 0, 1]] },
    { cut: 'long', c: '#2a1416', parts: [['flame', '#ff5a1c', .7], ['flame1', '#ffd23c', .9], ['collar', '#2a1416', 0, 1]] }, { cut: 'long', c: ['#1a1450', '#3c1a6c', '#142c6c'], em: .15, parts: [['night', '#ffffff', 1], ['moon', '#ffe8a0', .9], ['long1', ['#7a5cff', '#ff5ad0', '#3cc8ff'], .6], ['clasp', '#ffe8a0', .5, 1]] }];
  /* high-tops and runners: upper, overlays, laces, sole, the mark on the side, glow of the mark and the sole */
  const HI = (a, b, l, s, m, em = 0) => [['hi', a], ['hi1', b], ['hi2', l], ['flat', s, em], ['bolt', m, em]], LO = (a, b, l, s, m, air, em = 0) => [['lo', a], ['lo1', b], ['lo2', l], ['run', s], ['chev', m, em], ['air', air, em || .15]];
  const KICKS = [null, HI('#f4f4f4', '#c8202c', '#17181d', '#ffffff', '#17181d'), HI('#f4f4f4', '#2c5ac8', '#2c5ac8', '#ffffff', '#17181d'), HI('#f4f4f4', '#5a6058', '#e8e4da', '#ece6d4', '#2c302c'), HI('#17181d', '#e8b83c', '#17181d', '#f4f4f4', '#e8b83c'), HI('#f0e8d8', '#2c7a4c', '#f0e8d8', '#f0e4c4', '#2c7a4c'), HI('#d8b8f0', '#6c3cb4', '#ffffff', '#ffffff', '#6c3cb4'),
    HI('#8cd8f4', '#ff7ab8', '#ffffff', '#ffffff', '#ffe060'), HI('#17181d', '#c8202c', '#c8202c', '#c8202c', '#ffffff'), HI('#e8b83c', '#fff0b0', '#ffffff', '#ffffff', '#fff8d8', .3), HI('#1c1e2c', ['#3cf0ff', '#b43cff', '#ff3cac'], '#ffffff', ['#3cf0ff', '#b43cff', '#ff3cac'], ['#3cf0ff', '#b43cff', '#ff3cac'], .8),
    LO('#f4f4f4', '#d8dce0', '#ffffff', '#ffffff', '#17181d', '#8cc8ff'), LO('#22252c', '#17181d', '#22252c', '#f4f4f4', '#f4f4f4', '#ff5a4e'), LO('#8a9098', '#5a6068', '#d8dce0', '#ffffff', '#2c5ac8', '#5a9cff'), LO('#c8202c', '#8c141c', '#ffffff', '#ffffff', '#ffffff', '#ffd23c'), LO('#2c5ac8', '#ff8a1f', '#ffffff', '#f4f4f4', '#ff8a1f', '#ff8a1f'), LO('#f0e0c8', '#a5673a', '#f0e0c8', '#f4ecd8', '#5a3420', '#e8b83c'),
    LO('#d8ff3c', '#17181d', '#17181d', '#ffffff', '#17181d', '#ff3cac'), LO('#ff9cc8', '#8cd8f4', '#ffffff', '#ffffff', '#ffffff', '#b49aff'), LO('#d8dee8', '#a8b4c4', '#ffffff', '#eef2f8', '#3cd8ff', '#3cd8ff', .7), LO('#17181d', ['#ff5a1c', '#ffd23c', '#ff3cac'], '#ffd23c', '#22252c', ['#ff5a1c', '#ffd23c', '#ff3cac'], ['#ff5a1c', '#ffd23c', '#ff3cac'], .9)];
  const day = (a, b, ...l) => [['day', a], ['day1', b], ['straps', b], ...l], loud = (a, b, ...l) => [['loud', a], ['loud1', b], ['straps', b], ...l], bite = (m, t, g, p, em = 0) => [['mouth', m, em], ['teeth', t, em * .6], ['glare', g, em], ['pupil', p]];
  const BAGS = [null, day('#2c6ad8', '#1c3c84'), [['day', '#a5743c'], ['flap', '#7a4c24'], ['buckle', '#e8c04c'], ['straps', '#7a4c24']], [['mini', '#ff9cc8'], ['mini1', '#ffffff'], ['straps', '#ffffff']], day('#4a7a44', '#2c4a2c', ['roll', '#d8843c']), [['guitar', '#22252c'], ['guitar1', '#c8a45c'], ['straps', '#22252c']], [['shell', '#4a9c4c'], ['shell1', '#e8d8a0'], ['shell2', '#2c6c34'], ['straps', '#7a4c24']],
    [['bear', '#a5673a'], ['bear1', '#f0d8b0'], ['bear2', '#17181d'], ['straps', '#7a4c24']], [['cube', '#18a89c'], ['cube1', '#ffffff'], ['straps', '#17181d']], [['rocket', '#e8ecf2'], ['rocket1', '#d8303c'], ['jet', ['#ff8a2c', '#ffd23c'], 1], ['straps', '#22252c']], day('#241c3c', '#3c2c6c', ['crystal', ['#3cf0ff', '#b46cff', '#ff6cd0'], .6]),
    loud('#f4f4f4', '#17181d', ['drip', '#ff3cac']), loud('#ffffff', '#17181d', ['check', '#17181d']), loud('#2c1c6c', '#ffd23c', ['bolt', '#ffd23c', .3]), loud('#2c3038', '#d8303c', ...bite('#c8202c', '#ffffff', '#ffffff', '#17181d')), loud('#17181d', '#ff8a1f', ['flame', '#ff5a1c', .4], ['flame1', '#ffd23c', .5]), loud('#7ddc3c', '#2c6c34', ['eye', '#ffffff'], ['eye1', '#ff8a1f'], ['eye2', '#17181d']),
    loud('#3c84c8', '#1c3c6c', ['fin', '#3c84c8'], ...bite('#8c1c2c', '#ffffff', '#ffffff', '#17181d')), loud('#d8303c', '#17181d', ['wings', '#ffffff'], ...bite('#17181d', '#ffffff', '#ffd23c', '#17181d')), loud('#e8b83c', '#fff0b0', ...bite('#17181d', '#fff8d8', '#17181d', '#ffe88a', .2)), loud('#14141c', ['#3cff9c', '#3cd8ff', '#ff3cd8'], ['drip', '#22222e'], ...bite(['#ff3cd8', '#b43cff', '#ff3cd8'], '#eaffff', ['#3cff9c', '#3cd8ff', '#ff3cd8'], '#14141c', .9))];

  /* ================= heads ================= the crate itself, 1.02 wide, .84 tall and .88 deep, with its face at z .44. Hair, hats and glasses are made for
     that size, so every shape stays close to it. rows: [y, half width, half depth] from the bottom up, n: how square it is from above (2 is round) */
  const many = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), flatBox = (w, h, d) => [[-h, w * .97, d * .97], [-h + .03, w, d], [h - .03, w, d], [h, w * .97, d * .97]];
  const FORMS = {
    box: { n: 12, rows: flatBox(.51, .42, .44) },
    soft: { n: 4, smooth: 1, rows: many(14, t => { const a = (t - .5) * PI, k = Math.pow(max(0, cos(a)), .42); return [.43 * Math.sign(sin(a)) * Math.pow(abs(sin(a)), .62), .54 * k, .465 * k]; }) },
    barrel: { n: 2.7, smooth: 1, rows: many(8, t => { const y = -.43 + t * .86, k = 1 - (y / .43) ** 2; return [y, .44 + .09 * k, .39 + .075 * k]; }) },
    chest: { n: 24, rows: [...flatBox(.5, .42, .44).slice(0, 2), [.13, .5, .44], [.13, .52, .46], ...many(7, t => [.13 + sin(t * PI / 2) * .35, .52, max(.03, .46 * cos(t * PI / 2))])] },
    ammo: { n: 12, rows: [[-.45, .43, .4], [-.42, .46, .435], [.24, .46, .435], [.24, .5, .47], [.42, .5, .47], [.45, .47, .44]] },
    vault: { n: 16, rows: [[-.43, .33, .42], [-.4, .35, .44], [-.2, .54, .44], [.2, .54, .44], [.4, .35, .44], [.43, .33, .42]] },
    orb: { n: 2.2, smooth: 1, rows: many(16, t => { const a = (t - .5) * PI; return [.46 * sin(a), .55 * Math.pow(max(0, cos(a)), .8), .485 * Math.pow(max(0, cos(a)), .8)]; }) },
    mail: { n: 24, rows: [[-.43, .47, .43], [-.41, .49, .45], [.0, .49, .45], ...many(14, t => [.0 + sin(t * PI / 2) * .47, max(.02, .49 * cos(t * PI / 2)), .45]).slice(1)] }
  };
  /* a point on the side of a head: t runs once around, 0 in front, 1 on the +x side, -1 on the other, +-2 behind. y: height. off: how far out */
  function side3({ rows, n }, t, y, off = 0) {
    let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], k = b[0] === a[0] ? 1 : clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return ringAt(lerp(a[1], b[1], k) + off, lerp(a[2], b[2], k) + off, n, t, y);
  }
  function ringAt(w, d, n, t, y) { const s = ((t + 2) % 4 + 4) % 4 * 2 - 4, q = abs(s), g = s < 0 ? -1 : 1, x = q <= 1 ? s : q <= 3 ? g : g * (4 - q), z = q <= 1 ? 1 : q <= 3 ? 2 - q : -1, k = Math.pow(Math.pow(abs(x), n) + Math.pow(abs(z), n), -1 / n); return [x * k * w, y, z * k * d]; }
  /* the closed solid. Between two rows it is flat, or rounded for smooth shapes */
  function solid(k, { rows, n, smooth }) {
    const M = k.hi ? n < 6 ? 40 : 32 : 12, l = k.hi || rows.length < 7 ? rows : rows.filter((_, i) => i % 2 === 0 || i === rows.length - 1), P = (i, t) => ringAt(l[i][1], l[i][2], n, t, l[i][0]);
    const N2 = (a, b, t) => { const e = .012, mid = l[a][1] > l[b][1] ? a : b, u = sub(P(mid, t + e), P(mid, t - e)), v = sub(P(b, t), P(a, t)), q = unit(cross(v, u)), p = P(mid, t); return dot(q, [p[0], (l[a][0] + l[b][0]) / 2, p[2]]) < 0 ? q.map(w => -w) : q; };
    for (let i = 0; i < l.length - 1; i++) k.grid(M, 1, (u, v) => { const t = u * 4 - 2, j = i + Math.round(v); return [...P(j, t), ...(smooth ? N2(max(0, j - 1), min(l.length - 1, j + 1), t) : N2(i, i + 1, t))]; });
    for (const e of [0, l.length - 1]) k.grid(M, 1, (u, v) => { const p = P(e, u * 4 - 2); return [p[0] * v, l[e][0], p[2] * v, 0, e ? 1 : -1, 0]; });
  }
  /* paint around a head between two heights, given as functions of t */
  const paintOn = (k, f, t0, t1, lo, up, n, off = .007) => k.grid(k.hi ? n : max(6, n >> 1), k.hi ? 4 : 2, (u, v) => { const t = lerp(t0, t1, u), y = lerp(lo(t), up(t), v), e = .01, q = unit(cross(sub(side3(f, t, y + e), side3(f, t, y - e)), sub(side3(f, t + e, y), side3(f, t - e, y)))), p = side3(f, t, y, off); return [...p, ...(dot(q, [p[0], 0, p[2]]) < 0 ? q.map(w => -w) : q)]; });
  const belt = (k, f, y, h, off) => { const g = { ...f, rows: [-h, -h * .8, h * .8, h].map((v, i) => { const p = side3(f, 1, y + v), q = side3(f, 0, y + v), o = i % 3 ? off : off * .4; return [y + v, abs(p[0]) + o, q[2] + o]; }) }; solid(k, g); };
  for (const m in FORMS) if (m !== 'crate') shape('k.' + m, k => solid(k, FORMS[m]));
  shape('k.crate', k => solid(k, { n: 24, rows: flatBox(.485, .4, .42) }));
  shape('k.crate1', k => { for (const y of [-.36, .36]) { k.rbox(0, y, .42, 1.04, .13, .06, 0, 0, 0, .15); k.rbox(0, y, -.42, 1.04, .13, .06, 0, 0, 0, .15); k.pair(s => k.rbox(s * .49, y, 0, .06, .13, .9, 0, 0, 0, .15)); } k.pair(s => { for (const z of [-.41, .41]) k.rbox(s * .47, 0, z, .1, .62, .08, 0, 0, 0, .15); k.rbox(s * .49, 0, 0, .035, .1, .95, .72 * s, 0, 0, .15); k.rbox(s * .33, .405, 0, .2, .03, .82, 0, 0, 0, .15); }); k.rbox(0, .405, 0, .3, .03, .82, 0, 0, 0, .15); k.rbox(0, 0, -.43, .1, .95, .035, 0, 0, .95, .15); });
  shape('k.soft1', k => { belt(k, FORMS.soft, .27, .025, .012); belt(k, FORMS.soft, -.33, .025, .012); });
  shape('k.barrel1', k => { for (const y of [-.36, .27, .38]) belt(k, FORMS.barrel, y, .035, .014); });
  shape('k.chest1', k => { k.pair(s => k.rbox(s * .4, -.14, 0, .09, .555, .91, 0, 0, 0, .1)); for (const e of [-1, 1]) { const f = FORMS.chest.rows.slice(4), n = f.length - 1; k.grid(n, 1, (u, v) => { const i = Math.round(u * n), a = i / n * PI / 2; return [e * .4 + (v - .5) * .09, f[i][0] * 1.0 + sin(a) * .014, f[i][2] + .014 * cos(a), 0, sin(a), cos(a)]; }); k.grid(n, 1, (u, v) => { const i = Math.round(u * n), a = i / n * PI / 2; return [e * .4 + (v - .5) * .09, f[i][0] + sin(a) * .014, -f[i][2] - .014 * cos(a), 0, sin(a), -cos(a)]; }); } k.rbox(0, .29, .43, .15, .17, .05, 0, 0, 0, .3); });
  shape('k.ammo1', k => { k.tube([[-.17, .44, 0], [-.16, .5, 0], [.16, .5, 0], [.17, .44, 0]], .022, 6); k.pair(s => { k.rbox(s * .5, .16, 0, .03, .3, .16, 0, 0, 0, .3); for (const z of [-.24, .24]) k.rbox(s * .465, -.14, z, .02, .46, .07, 0, 0, 0, .4); }); for (const y of [-.33, -.38]) k.rbox(0, y, .435, .8, .02, .015); });
  shape('k.vault1', k => { for (const [x, y] of [[-.46, .2], [.46, .2], [-.46, -.2], [.46, -.2], [-.3, .36], [.3, .36], [-.3, -.36], [.3, -.36]]) k.ball(x, y, .44, .032, .032, .02); k.pair(s => { k.ball(s * .55, 0, 0, .03, .17, .17); for (let i = 0; i < 3; i++) k.rbox(s * .585, 0, 0, .02, .4, .035, i * PI / 3); }); });
  shape('k.orb1', k => belt(k, FORMS.orb, .3, .022, .012));
  shape('k.mail1', k => { k.rbox(.51, .1, -.05, .03, .34, .05); k.rbox(.51, .25, .06, .03, .13, .2); k.rbox(0, .3, .45, .3, .035, .02); k.ball(0, .235, .455, .025); }); shape('k.mail2', k => k.rbox(0, -.44, 0, 1.0, .04, .92));
  shape('k.gift1', k => { k.rbox(0, 0, 0, .13, .855, .905, 0, 0, 0, .05); k.rbox(0, 0, 0, 1.045, .855, .13, 0, 0, 0, .05); k.pair(s => { k.lock([0, .43, 0], [s * .3, .52, 0], .26, { flat: .5, tip: .7, root: .3, out: [0, 0, 1], bend: [0, .08, 0], n: 5 }); }); k.ball(0, .46, 0, .06, .05, .06); }); shape('k.gift2', k => { solid(k, { n: 24, rows: [[.2, .53, .46], [.21, .535, .465], [.42, .535, .465], [.43, .53, .46]] }); });
  /* [name, shape, form for the paint, parts: [mesh, colour: a shade of the skin or a colour of its own]] */
  const HEADS = [['Classic crate', '', 'box', []], ['Soft case', 'soft', 'soft', [['soft1', -.32]]], ['Barrel', 'barrel', 'barrel', [['barrel1', '#59616b']]], ['Treasure chest', 'chest', 'chest', [['chest1', '#e8b83c']]], ['Ammo can', 'ammo', 'ammo', [['ammo1', -.4]]],
    ['Wooden crate', 'crate', 'crate', [['crate1', -.2]]], ['Vault', 'vault', 'vault', [['vault1', '#c8d0da']]], ['Orb', 'orb', 'orb', [['orb1', -.32]]], ['Mailbox', 'mail', 'mail', [['mail1', '#d8303c'], ['mail2', -.35]]], ['Gift box', '', 'box', [['gift2', -.12], ['gift1', '#ffd23c']], 1]];
  FORMS.crate = { n: 24, rows: flatBox(.485, .4, .42) };
  const SKINTONES = [['Player colour', 0], ['Porcelain', '#fbe3d2'], ['Peach', '#f2c6a4'], ['Sand', '#e3ad80'], ['Honey', '#cf9160'], ['Caramel', '#b47444'], ['Bronze', '#955a34'], ['Chestnut', '#764327'], ['Cocoa', '#58311e'], ['Espresso', '#3a2117'],
    ['Rosy', '#ee8f8f'], ['Zombie', '#8fb56a'], ['Ocean', '#4c9fd8'], ['Frost', '#bfe6f5'], ['Lavender', '#ad93e6'], ['Alien', '#4fd68a'], ['Ember', '#d8442c'], ['Gold', '#e2b03a'], ['Steel', '#929daa'], ['Shadow', '#2a2d38']];
  const PAINTS = [['White', '#f6f4ee'], ['Black', '#1b1d23'], ['Red', '#d8302f'], ['Orange', '#f58a24'], ['Gold', '#f0c03a'], ['Green', '#3f9d4d'], ['Mint', '#6fe0b4'], ['Sky', '#3f9cf0'], ['Navy', '#22386f'], ['Purple', '#7d47cf'], ['Pink', '#f573b0'], ['Brown', '#6f4526']];
  /* patterns, painted on the sides of any head as (kit, form, lowest y, highest y) */
  const onHead = f => (t, y, z) => side3(f, t, y, z), decals = (k, f, l, z = .008) => l.forEach(p => k.cut(p, .001, z, onHead(f))), dotsAt = (n, rows, f) => { for (let j = 0; j < rows.length; j++) for (let i = 0; i < n; i++) f((i + (j % 2 ? .5 : 0)) / n * 4 - 2, rows[j], i, j); };
  const put = (pts, t, y, k = 1) => pts.map(([a, b]) => [t + a * k, y + b * k]), RACE = [-.17, .17];
  const PRINTS = [['Plain'],
    ['Racing stripes', (k, f, lo, up) => { const face = (x, y) => { const p = side3(f, 1, y), w = abs(p[0]), d = side3(f, 0, y)[2]; return d * Math.pow(max(.0001, 1 - Math.pow(min(1, abs(x) / max(w, .001)), f.n)), 1 / f.n); }, path = []; const n = k.hi ? 18 : 8;
      for (let i = 0; i <= n; i++) path.push([lerp(lo, up, i / n), 1]); for (let i = n; i >= 0; i--) path.push([lerp(lo, up, i / n), -1]); for (const x0 of RACE) k.grid(path.length - 1, 2, (u, v) => { const [y, s] = path[Math.round(u * (path.length - 1))], x = x0 + (v - .5) * .15, top = y > up - .001, z = s * (face(x, y) + .008), q = unit([0, top ? 1 : 0, top ? 0 : s]); return [x, y + (top ? .008 : 0), z, ...q]; }); }],
    ['Pinstripes', (k, f, lo, up) => { for (let i = 0; i < 16; i++) paintOn(k, f, i / 4 - 2 + .02, i / 4 - 2 + .13, () => lo, () => up, 2); }],
    ['Hoops', (k, f, lo, up) => { for (let i = 0; i < 4; i++) { const h = (up - lo) / 8, y = lo + h * (i * 2 + .5); paintOn(k, f, -2, 2, () => y, () => y + h, 48); } }],
    ['Checkers', (k, f, lo, up) => { const n = 24, m = 5, h = (up - lo) / m; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if ((i + j) % 2) paintOn(k, f, i / 6 - 2, (i + 1) / 6 - 2, () => lo + j * h, () => lo + (j + 1) * h, 2); }],
    ['Polka dots', (k, f) => dotsAt(12, [-.28, -.05, .18], (t, y) => decals(k, f, [put(oval(.075, .075, 14), t, y)]))],
    ['Camo', (k, f) => dotsAt(7, [-.27, -.02, .21], (t, y, i, j) => { const e = (i * 7 + j * 5) % 4; decals(k, f, [Array.from({ length: 16 }, (_, q) => { const a = q / 16 * TAU, w = 1 + .28 * sin(a * 3 + i * 2 + j) + .16 * sin(a * 5 + j * 3 + i); return [t + e * .03 + cos(a) * (.17 + e * .015) * w, y + (e - 1.5) * .015 + sin(a) * .085 * w]; })]); })],
    ['Zigzag', (k, f, lo, up) => { for (const y of [-.22, .02, .26]) paintOn(k, f, -2, 2, t => y - .04 + .07 * (abs((t * 3 % 1 + 1) % 1 - .5) * 4 - 1), t => min(up, y + .04 + .07 * (abs((t * 3 % 1 + 1) % 1 - .5) * 4 - 1)), 96); }],
    ['Hazard', (k, f, lo, up) => { for (let i = 0; i < 16; i++) { const t0 = i / 4 - 2; k.grid(3, k.hi ? 8 : 3, (u, v) => { const y = lerp(lo, up, v), t = t0 + u * .125 + v * .3, p = side3(f, t, y, .007), e = .01, q = unit(cross(sub(side3(f, t, y + e), side3(f, t, y - e)), sub(side3(f, t + e, y), side3(f, t - e, y)))); return [...p, ...(dot(q, [p[0], 0, p[2]]) < 0 ? q.map(w => -w) : q)]; }); } }],
    ['Stars', (k, f) => dotsAt(10, [-.27, -.03, .2], (t, y, i, j) => decals(k, f, [put(starry(.095, .04), t, y, j === 1 ? .75 : 1)]))],
    ['Hearts', (k, f) => dotsAt(10, [-.27, -.03, .2], (t, y, i, j) => decals(k, f, [put(HEART, t, y, j === 1 ? .38 : .5)]))],
    ['Flames', (k, f, lo) => paintOn(k, f, -2, 2, () => lo, t => lo + .13 + .26 * Math.pow(abs(sin(t * PI * 2.5)), .7) * (.72 + .28 * cos(t * PI * 3 + 1)), 100)],
    ['Paint drip', (k, f, lo, up) => paintOn(k, f, -2, 2, t => up - .12 - .3 * Math.pow(abs(sin(t * PI * 3 + .5)), 1.8) * (.6 + .4 * sin(t * PI * 2.5 + 2)), () => up, 112)],
    ['Lightning', (k, f) => { for (let i = 0; i < 8; i++) { const t = i / 2 - 1.75; decals(k, f, [[[t + .07, .3], [t - .09, -.02], [t + .03, .02]], [[t - .06, -.33], [t + .1, .05], [t - .02, .01]]]); } }]];
  /* made the first time someone wears it */
  const printed = new Map();
  function print(head, n) { const f = FORMS[HEADS[head][2]], id = HEADS[head][2] + n; if (!printed.has(id)) { const l = f.rows, lo = l[0][0] + .02, up = l[l.length - 1][0] - (f.smooth ? .1 : .015); printed.set(id, shape('q.' + id, k => PRINTS[n][1](k, f, lo, up))); } return printed.get(id); }
  /* the crate a head is made of. H: the head as a matrix, col: its skin */
  function crateHead(H, L, col) {
    const [, mesh, , parts] = HEADS[L.head], D = Gfx.draw, dk = shade(col, -.32), was = Gfx.far;
    if (mesh || L.print) D('k.' + (mesh || 'box'), H, col); else { /* the soft box; paint needs the straighter one */ D('rbox', Mat.mul(H, T(0, 0, 0, 1.02, .84, .88)), col); }
    Gfx.far = true; if (!L.head) for (const y of [.29, -.31]) D('box', Mat.mul(H, T(0, y, 0, 1.05, .1, .91)), dk); for (const [m, c] of parts) D('k.' + m, H, typeof c === 'number' ? shade(col, c) : c);
    if (L.print) D(print(L.head, L.print), H, PAINTS[L.paint][1]); Gfx.far = was;
  }

  /* gloves are weapon case skins, so skins.js fills this: { type, name, c1, c2, pat, c3 } */
  const GLOVES = [null];
  /* where each slot sits in a look: its list and what one step of it is worth */
  const SLOTS = [HAIR, FITS, EXTRAS, EYES, CAPES, KICKS, BAGS, GLOVES].map((l, i) => [l, 2 ** (3 + i * 6)]), MAX = 2 ** (3 + 6 * SLOTS.length), cache = new Map();
  /* hat, hair, outfit, extra, glasses, cape, sneakers, backpack, gloves */
  const pack = (hat, ...l) => l.reduce((t, v, i) => t + (v || 0) * SLOTS[i][1], hat || 0), slot = (v, k) => Math.floor(v / k) % 64;
  const LOOKS = [SKINTONES, HEADS, PRINTS, PAINTS], whole = (v, m) => Number.isInteger(v) && v > 0 && v < m ? v : 0;
  /* a look in its two halves: what is worn, and the body underneath */
  const halves = v => { if (typeof v !== 'string') return [v, 0]; const m = /^(\d{1,16})\.(\d{1,8})$/.exec(v); return m ? [+m[1], +m[2]] : [0, 0]; }, join = (w, b) => b ? w + '.' + b : w;
  const tidy = v => { v = whole(v, MAX); return pack(min(v % 8, HATS.length - 1), ...SLOTS.map(([l, k]) => { const n = slot(v, k); return n < l.length ? n : 0; })); }, body = v => { v = whole(v, 2 ** 24); return LOOKS.reduce((t, l, i) => { const n = v >> i * 6 & 63; return t + (n < l.length ? n << i * 6 : 0); }, 0); };
  const clean = v => { const [w, b] = halves(v); return join(tidy(w), body(b)); };
  /* the same look with other things on (a packed number), or with one part of the body changed: 0 skin, 1 head, 2 pattern, 3 its colour */
  const wear = (v, w) => clean(join(w, halves(clean(v))[1])), shaped = (v, i, n) => { const [w, b] = halves(clean(v)); return clean(join(w, b - (b >> i * 6 & 63) * 64 ** i + n * 64 ** i)); }, worn = v => halves(clean(v))[0];
  function read(v) { let l = cache.get(v); if (!l) { const [q, b] = halves(clean(v)), [hair, fit, extra, eyes, cape, kicks, bag, gloves] = SLOTS.map(([l, k]) => l[slot(q, k)]); l = { hat: q % 8, hair, fit, extra, eyes, cape, kicks, bag, gloves, skin: b & 63, head: b >> 6 & 63, print: b >> 12 & 63, paint: b >> 18 & 63 }; if (cache.size > 500) cache.clear(); cache.set(v, l); } return l; }
  /* the colour of someone's skin and crate: their own choice, or the player's colour */
  const skinOf = (L, ci) => L.skin ? SKINTONES[L.skin][1] : paintOf(ci);
  /* a list of colours fades from one to the next */
  const tint = (c, tm) => { if (!Array.isArray(c) || typeof c[0] !== 'string') return c; const n = c.length, t = ((still.matches ? 0 : tm * .35) % n + n) % n, i = t | 0, a = hexRGB(c[i]), b = hexRGB(c[(i + 1) % n]); return a.map((v, j) => lerp(v, b[j], t - i)); };
  const still = matchMedia('(prefers-reduced-motion:reduce)');

  /* ================= drawing ================= */
  /* two bones from a to b. Returns the joint between them, pushed towards p. Bones stretch a little when b is too far */
  function joint(a, b, len, p) {
    const d = b.map((v, i) => v - a[i]), l = hypot(...d) || .001, u = d.map(v => v / l), k = p[0] * u[0] + p[1] * u[1] + p[2] * u[2], q = p.map((v, i) => v - k * u[i]), n = hypot(...q) || 1, h = sqrt(max(0, len * len - l * l / 4));
    return a.map((v, i) => v + d[i] / 2 + q[i] / n * h);
  }
  const arm = (s, x, y, z) => { const a = [s * SH[0], SH[1], 0], b = [x, y, z]; return [a, joint(a, b, ARM, [s * .7, -.6, -.5]), b]; };
  /* x and hip: where the hips are. The foot stands on y */
  const leg = (s, x, hip, z, fx, fy, fz, f = 0, out = .25) => { const a = [x + s * .11, hip - .03, z], b = [fx, fy + ANKLE, fz]; return [a, joint(a, b, LEG, [s * out, 0, 1]), b, f]; };
  /* a hand as a matrix, for what it holds: +z runs on from the forearm, and is straight ahead when the arm is held out as in drawChar's hold 1.
     M: the space the arm is in, l: the arm as [shoulder, elbow, hand], s: 1 for the left arm */
  const OUT = (l => unit(sub(l[2], l[1])))(arm(-1, -.36, .06, .3)), OUTL = [-OUT[0], OUT[1], OUT[2]];
  function grip(M, l, s = -1) {
    const o = s > 0 ? OUTL : OUT, f = unit(sub(l[2], l[1])), [x, y, z] = cross(o, f), c = dot(o, f), k = 1 / max(.05, 1 + c), h = l[2];
    return Mat.mul(M, [c + k * x * x, k * x * y + z, k * x * z - y, 0, k * x * y - z, c + k * y * y, k * y * z + x, 0, k * x * z + y, k * y * z - x, c + k * z * z, 0, ...h, 1]);
  }
  /* the colours of what covers someone's arms: sleeve is the upper arm, fore the forearm, hand the glove of an outfit or the skin */
  function tones(look, ci, tm) {
    const L = read(look), F = L.fit, col = paintOf(ci), skin = L.skin ? skinOf(L, ci) : shade(col, .35), dk = shade(col, -.32), c = (q, d) => q ? tint(q, tm) : d;
    return { skin, top: c(F && F.top, dk), sleeve: c(F && F.arm, F ? skin : dk), fore: c(F && F.fore, skin), hand: c(F && F.hand, skin), glow: Array.isArray(F && F.fore) && F.em || 0 };
  }
  /* one hand, anywhere: M, side and pose as in hands.js. fine: more detail, for a hand right in front of the camera. Returns its wrist, where the forearm starts.
     Every hand in the game is drawn here. When a look has gloves and out.glove is there, that draws the hand instead: glove(M, side, pose, gloves, fine, tm) */
  function hand(M, side, pose, look, ci, tm, fine, col) {
    const L = read(look); if (L.gloves && out.glove) out.glove(M, side, pose, L.gloves, fine, tm); else Gfx.draw(Hands.mesh(pose, side, 0, fine), M, col || tones(look, ci, tm).hand);
    return Hands.wrist(M, side, pose);
  }
  /* a hand of someone near, whose fingers move. g: a gesture, for an empty hand, or how far the fingers are lifted off what they hold in this pose (see fingers.js) */
  function moving(M, side, pose, g, look, ci, tm, col) {
    const L = read(look), h = pose === 'relax' ? Fingers.free(M, side, g) : Fingers.held(M, side, pose, g), c = col || tones(look, ci, tm).hand;
    if (L.gloves && out.gloved) out.gloved(M, side, h, L.gloves, c); else { Gfx.draw(Hands.mesh(h.palm, side), M, c); const was = Gfx.far; Gfx.far = true; for (const J of h.joints) Gfx.draw('hand.joint', J, c); Gfx.far = was; }
    return Hands.wrist(M, side, pose);
  }
  /* hands on a gun or knife that is drawn with W, wherever it is. main: draw the right hand, off: the other one, on guns. look, ci: whose hands,
     hand: another colour for the skin. Returns the wrists of those that were drawn */
  function holding(type, W, { main = false, off = false, hand: col, look = 0, ci = 0, tm = 0, fine = true } = {}) {
    const f = (on, o) => { const h = on && Hands.place(type, W, o); return h ? hand(...h, look, ci, tm, fine, col) : null; }; return { main: f(main, false), off: f(off, true) };
  }
  /* a place in the world seen from U, a matrix with one scale */
  const into = (U, p) => { const e = p.map((v, i) => v - U[12 + i]), q = U[0] * U[0] + U[1] * U[1] + U[2] * U[2]; return [0, 4, 8].map(i => (U[i] * e[0] + U[i + 1] * e[1] + U[i + 2] * e[2]) / q); };
  /* the arms and hands of a body. r.item: the kind of weapon in the right hand, '' for anything else, r.both: the left hand holds it too, r.point: the way
     it points, as [turn, tilt], instead of along the arm,
     r.put: the right arm of someone who inspects, from Inspect.pose, r.let: 0..1 how far they do, r.fist: closed hands,
     r.grab: the left hand is round something, r.fingers: the gestures of the left and right hand, or a function that gives them, r.fire: 1 at the moment of a shot. Returns the arms as they are drawn, which end at the wrists */
  function hands(U, r, look, ci, tm, col) {
    const armed = r.item !== undefined, gun = armed && GRIPS[r.item], half = T(0, 0, 0, .5), H = armed && (r.H = r.point ? aimed(U, r.arms[1], r.point) : grip(U, r.arms[1])), W = gun && heldAt(r.item, H, .5);
    const from = A => [A[0][0] - .05, A[0][1], A[0][2] + .08], len = ARM * .9, put = W && r.put && r.put(U, H, from(r.arms[1]), len), k = put ? r.let : 0; if (put) H.weapon = put.W;
    /* near: fingers that move, further away: a plain closed hand */
    const e = Gfx.cam.eye, near = !Gfx.coarse && (Gfx.cam.base < .6 || (U[12] - e[0]) ** 2 + (U[13] - e[1]) ** 2 + (U[14] - e[2]) ** 2 < 64), t = tm + (+ci || 0) * 1.7, fingers = near && (typeof r.fingers === 'function' ? r.fingers() : r.fingers), paw = near ? null : (L => L.gloves ? L.gloves.c1 : col)(read(look));
    return r.arms.map((A, i) => {
      const s = i ? -1 : 1, own = i ? put ? [put.hand, -1, put.pose] : W && Hands.place(r.item, W) : W && r.both && k < .99 && Hands.place(r.item, W, true), free = () => Mat.mul(grip(U, A, s), r.sit === 2 ? T(0, 0, 0, .5, .5, .5, 0, 0, s * PI / 2) : half);
      if (own && !i && k) { own[0] = Inspect.between(own[0], free(), k); if (k > .3) own[2] = 'relax'; } /* the left hand lets go of a gun that is looked at */
      const ball = armed && i && !gun, [M, , pose] = own || (armed && i ? [Mat.mul(H, half), s, 'knife'] : [free(), s, !i && r.grab ? 'knife' : r.fist ? 'fist' : 'relax']); let w;
      if (!near) { Gfx.draw('b.paw', M, paw); w = Hands.wrist(M, s, pose); }
      else if (own && (k || !Fingers.HOLDS.has(pose))) w = hand(M, s, pose, look, ci, tm, false, col); /* an inspect has shapes of its own */
      else w = moving(M, s, own ? pose : 'relax', own ? Fingers.flow(r.id, i + 2, Fingers.grips(t + i * 2, pose === 'gun', i ? r.fire : 0), 24) : Fingers.flow(r.id, i, ball ? r.hold || 'grab' : fingers ? fingers[i] : !i && r.grab ? 'grab' : r.fist ? 'fist' : 'rest'), look, ci, tm, col);
      w = into(U, w); const a = own && !i ? from(A) : A[0], p = [s * .7, -.6, -.5]; return [a, own ? joint(a, w, len, put && i ? p.map((v, n) => lerp(v * .3, put.elbow[n] - (a[n] + w[n]) / 2, k)) : p) : A[1], w];
    });
  }
  const aimed = (U, l, [ry, rx]) => { const h = [0, 1, 2].map(i => U[i] * l[2][0] + U[4 + i] * l[2][1] + U[8 + i] * l[2][2] + U[12 + i]), k = hypot(U[0], U[1], U[2]); return T(...h, k, k, k, ry, rx); };
  const bone = (M, m, a, b, w, col, em, w2 = w) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2], l = hypot(x, y, z) || .001; Gfx.draw(m, Mat.mul(M, T((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, l + w * .8, w2, atan2(x, z), acos(clamp(y / l, -1, 1)))), col, em); };
  /* a limb of flesh from its upper joint a to its lower joint b. to: the way its middle joint points, len: how long the shape is, w: thicker */
  const other = (a, b) => String(a) !== String(b); /* two colours: then the edge between them stands out a little */
  const part = (M, m, a, b, to, len, col, em, w = 1) => { const d = sub(a, b), l = hypot(...d) || .001, y = d.map(v => v / l), t = dot(to, y), z = unit(to.map((v, i) => v - y[i] * t)), x = cross(y, z), q = l / len; Gfx.draw(m, Mat.mul(M, [x[0] * w, x[1] * w, x[2] * w, 0, y[0] * q, y[1] * q, y[2] * q, 0, z[0] * w, z[1] * w, z[2] * w, 0, ...a, 1]), col, em); };
  /* where an elbow or knee points: away from the straight line between its ends, or out to the back and front when there is no bend */
  const bent = (a, j, b, to) => { const d = unit(sub(b, a)), e = sub(j, a), t = dot(e, d), o = e.map((v, i) => v - d[i] * t), l = hypot(...o), k = clamp(l / .05, 0, 1); return to.map((v, i) => v * (1 - k) + (l ? o[i] / l : 0) * k); };
  /* the upper half of a limb stops just short of the joint, so its end stays inside the round end of the lower half */
  const near = (j, a) => j.map((v, i) => lerp(v, a[i], .06));
  /* one sneaker. Z: the ankle */
  function shoe1(Z, l, tm, plain) { const was = Gfx.far; for (const [m, q, g] of l) { if (plain && /2$|bolt|chev|air/.test(m)) continue; Gfx.far = was || !/^(hi|lo)$/.test(m); Gfx.draw('s.' + m, Z, tint(q, tm), g || 0); } Gfx.far = was; }
  const kicks = (Z, n, tm) => KICKS[n] && shoe1(Z, KICKS[n], tm);
  /* ---------- cloth that hangs below the hips ---------- */
  const SPLIT = /^(coat|robe|trim|apron)$/, HANG = /^(skirt|tutu|frill|hem|flaps)$/, HEMS = /^(trim|hem|frill)$/;
  /* what hangs: how far from the hips at the top, how much wider per unit down, and its length */
  const DROPS = { coat: [.03, .3, .52], robe: [.03, .16, .5], skirt: [.025, .62, .27], tutu: [.035, 1.05, .3], flaps: [.03, .25, .24] };
  const dropOf = F => { if (F.drop === undefined) { const p = F.parts.find(q => DROPS[q[0]]); F.drop = p ? [...DROPS[p[0]], p] : null; } return F.drop; };
  /* cloth over moving legs, in the space of the hips. A knee that would come through the front is kept lower and further back under the cloth, and the cloth widens and
     leans by just enough. Returns [scale x, scale z, lean, scale of the front, of the back, the legs to draw, for each leg whether it is kicked up so high that the cloth lies on it] */
  function hang(r, [off, fl, len]) {
    const M = r.Up, L = [], into = p => { const v = p.map((e, i) => e - M[12 + i]); return [0, 4, 8].map(i => M[i] * v[0] + M[i + 1] * v[1] + M[i + 2] * v[2]); }, back = v => [0, 1, 2].map(i => M[i] * v[0] + M[i + 4] * v[1] + M[i + 8] * v[2] + M[12 + i]);
    /* how deep the cloth is in front of and behind x, d below the hips */
    const deep = (x, d) => { const g = off + max(0, d - .02) * fl; return (.15 + g) * Math.pow(max(.2, 1 - Math.pow(min(1, (abs(x) + .05) / ((.195 + g) * 1.1)), 2.5)), .4); };
    let kx = 1, kz = .95, s = 0; const up = [];
    const legs = r.legs.map(([a, j, c, ...rest], n) => {
      const A = into(a), J = into(j), C = into(c), high = up[n] = C[1] > -.22; if (!high) { J[1] = min(J[1], -.16); const m = 1.45 * deep(J[0], -J[1]) - .5 * J[1] - .14; J[2] = clamp(J[2], -m, m); }
      for (const [p, q, w] of [[A, J, .124], [C, J, .108]]) for (let i = 1; i <= 5; i++) { const [x, y, z] = p.map((e, m) => lerp(e, q[m], i / 4)), o = i > 4 ? w * .5 : w, d = -y; if (d < .03 || d > len + .04) continue; kx = max(kx, (abs(x) + o) / (.195 + off + (d - .02) * fl) * .96); L.push([d, deep(x, d), z + o, o - z]); }
      return [a, high ? j : back(J), c, ...rest];
    });
    /* the smallest width for which one lean clears the front and the back */
    for (let lo, hi; kz < 1.8;) { kz += .05; lo = -9; hi = 9; for (const [d, e, f, b] of L) { lo = max(lo, (f - kz * e) / d); hi = min(hi, (kz * e - b) / d); } s = clamp(clamp(0, min(lo, hi), max(lo, hi)), -.8, .8); if (lo <= hi && lo <= .8 && hi >= -.8) break; }
    const D = .15 + off + len * fl; return [min(kx, 1.6), kz, s, kz + s * len / D, kz - s * len / D, legs, up];
  }
  /* z moves by `lean` for every unit down */
  const lean = (kx, kz, s) => [kx, 0, 0, 0, 0, 1, -s, 0, 0, 0, kz, 0, 0, 0, 0, 1];
  /* hands stay outside a wide skirt or coat, and on top of the thighs of someone who sits. Changes the arms it is given */
  function clearArms(r, drop, kx) {
    r.arms.forEach((A, i) => { const s = Math.sign(A[0][0]) || 1, b = [...A[2]]; if (r.sit === 1) { /* by as much as the thighs are up, so sitting down stays one movement */ const [h, n] = r.legs[i] || r.legs[0], k = clamp(1 - (h[1] - n[1]) / .24, 0, 1); if (b[2] > .1) b[1] = lerp(b[1], max(b[1], drop ? .17 : .12), k * k); } else if (drop && b[1] < 0 && abs(b[2]) < .26) { const need = (.195 + drop[0] + (-b[1] - .02) * drop[1]) * kx + .075; if (s * b[0] < need && s * b[0] > .1) b[0] = s * min(need, .52); } if (b[0] !== A[2][0] || b[1] !== A[2][1]) { const n = arm(s, ...b); A[1] = n[1]; A[2] = n[2]; } });
  }
  /* ---------- capes ----------
     A cape near the camera is a net of points that hang from the shoulders: they have weight, air slows them down, threads hold them together, and the body, legs, arms, backpack
     and floor push them away. The real cape is then laid over the net. Lengths are in the body's own size, with the axes of the world. Without r.id, or from further away, a cape is stiff */
  const NU = 6, NV = 8, NP = (NU + 1) * (NV + 1), capes = new WeakMap(), nets = {}, laid = {}, CAP = { high: 8, medium: 4, low: 2 }; let reach = 14, busy = 0, beatT = 0;
  const sheetAt = (n, s, t) => { const q = s * 2 - 1; return [q * lerp(.225, n.w, t), .44 - t * n.l, -.135 + q * q * .09 * (1 - t * .6) - t * .17 * n.l / .92]; };
  /* the net for one cut: its size, where the points rest and the threads: [a, b, length, how stiff] */
  function net(name) {
    if (nets[name]) return nets[name]; const v = capePts[name], n = { l: 0, w: 0, links: [] }; for (let i = 0; i < v.length; i += 6) { n.l = max(n.l, .44 - v[i + 1]); n.w = max(n.w, abs(v[i])); }
    n.rest = []; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) n.rest.push(sheetAt(n, i / NU, j / NV)); const link = (a, b, k) => n.links.push([a, b, hypot(...sub(n.rest[a], n.rest[b])), k]), id = (i, j) => j * (NU + 1) + i;
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { if (j) link(id(i, j - 1), id(i, j), 1); if (i && j) { link(id(i - 1, j), id(i, j), .9); link(id(i - 1, j - 1), id(i, j), .35); link(id(i, j - 1), id(i - 1, j), .35); } if (j > 1) link(id(i, j - 2), id(i, j), .12); if (i > 1 && j) link(id(i - 2, j), id(i, j), .1); }
    n.far = n.rest.map((p, k) => hypot(...sub(p, n.rest[k % (NU + 1)])) * 1.02); return nets[name] = n;
  }
  /* a frame of three directions from the way across and the way down */
  const frame = (a, b) => { const x = unit(a), n = unit(cross(x, b)); return [x, cross(n, x), n]; };
  /* where every point of a cape's shape lies on the net: across, down, and its distance and normal in the frame there */
  function lay(name, n) {
    const key = name + '|' + n.l; if (laid[key]) return laid[key]; const v = capePts[name], seen = new Map(), pts = [], ix = new Uint16Array(v.length / 6);
    for (let i = 0; i < v.length; i += 6) {
      const k = v.slice(i, i + 6).map(q => Math.round(q * 1e4)).join(); let at = seen.get(k);
      if (at === undefined) { const t = (.44 - v[i + 1]) / n.l, s = v[i] / lerp(.225, n.w, t) / 2 + .5, e = .01, F = frame(sub(sheetAt(n, s + e, t), sheetAt(n, s - e, t)), sub(sheetAt(n, s, t + e), sheetAt(n, s, t - e))), o = sub(v.slice(i, i + 3), sheetAt(n, s, t)), m = v.slice(i + 3, i + 6); pts.push([s, t, ...F.map(f => dot(f, o)), ...F.map(f => dot(f, m))]); seen.set(k, at = pts.length - 1); }
      ix[i / 6] = at;
    }
    return laid[key] = { pts: new Float32Array(pts.flat()), n: pts.length, ix, buf: new Float32Array(v.length), tmp: new Float32Array(pts.length * 6) };
  }
  const slow = matchMedia('(prefers-reduced-motion:reduce)');
  /* moves the cape of r.id on to now. c: { bag, back: how far clothes stand off the back, drop and hung: see hang() }. Returns a function that draws one shape on it, or null */
  function flow(r, U, B, name, tm, c) {
    const now = performance.now() / 1000; if (now - beatT > .004) { const most = CAP[Gfx.quality] || 2; reach = busy > most ? max(3, reach * .93) : min(14, reach * 1.02); busy = 0; beatT = now; }
    if (!r.id || Gfx.coarse || Gfx.far || slow.matches) return null; const e = Gfx.cam.eye, dd = hypot(U[12] - e[0], U[13] - e[1], U[14] - e[2]); if (dd > 14) return null; if (dd > reach) { if (dd < reach * 1.1) busy += .01; return null; } busy++;
    const sc = hypot(U[0], U[1], U[2]) || 1, n = net(name), M = Float64Array.from(U, (v, i) => i < 12 || i === 15 ? v / (i === 15 ? 1 : sc) : v / sc), out = (x, y, z) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
    const held = c.bag ? Math.ceil(.46 / n.l * NV) : 0, pin = []; for (let k = 0; k < (held + 1) * (NU + 1) && k < NP; k++) { const [x, y, z] = n.rest[k]; pin.push(out(x, y, held ? min(z - .02, -behind(x, y, c)) : z - c.back)); }
    let q = capes.get(r.id); const dt = q ? now - q.t : 9, mid = pin[NU >> 1], go = q ? sub(mid, q.pin[NU >> 1]) : [0, 0, 0], v = hypot(...go) / max(dt, .001);
    if (!q || q.name !== name || q.held !== held || dt > .4 || hypot(...go) > 3) { capes.set(r.id, q = { name, held, t: now, pin, h: 1 / 60, p: new Float64Array(NP * 3), o: new Float64Array(NP * 3), v: 0, seed: (B[12] * 7 + B[14] * 3) % 6 }); n.rest.forEach(([x, y, z], k) => { const w = k < pin.length ? pin[k] : out(x, y, z - c.back); q.p.set(w, k * 3); q.o.set(w, k * 3); }); for (let i = 0; i < 20; i++) step(q, n, pin, 1 / 60, tm, r, M, c); }
    else if (dt > .002) {
      /* someone on a fast ride: only so much of the speed reaches the cape */
      if (v > 7) { const k = 1 - 7 / v; for (let i = 0; i < NP * 3; i++) { q.p[i] += go[i % 3] * k; q.o[i] += go[i % 3] * k; } }
      q.v += (min(v, 7) - q.v) * (1 - Math.exp(-6 * dt)); const steps = min(4, Math.ceil(dt * 62)), h = min(dt / steps, 1 / 40), was = q.pin; for (let i = 1; i <= steps; i++) step(q, n, i === steps ? pin : pin.map((p, k) => p.map((a, d) => lerp(was[k][d] + (v > 7 ? go[d] * (1 - 7 / v) : 0), a, i / steps))), h, tm, r, M, c);
      q.pin = pin; q.t = now;
    }
    if (!(abs(q.p[NP * 3 - 1]) < 1e6)) { capes.delete(r.id); return null; }
    /* twice as many points, on smooth curves through the net, with a frame at each */
    const W = NU * 2 + 1, H = NV * 2 + 1, O = [M[12], M[13], M[14]], g = fine, curve = (at, i, m) => { if (!(i & 1)) return at(i >> 1); const a = i >> 1, p = at(max(0, a - 1)), x = at(a), y = at(a + 1), z = at(min(m, a + 2)); return x.map((w, d) => (9 * (w + y[d]) - p[d] - z[d]) / 16); };
    const rows = []; for (let j = 0; j <= NV; j++) { const row = []; for (let i = 0; i < W; i++) row.push(curve(a => { const k = (j * (NU + 1) + a) * 3; return [q.p[k] - O[0], q.p[k + 1] - O[1], q.p[k + 2] - O[2]]; }, i, NU)); rows.push(row); }
    const G = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) G.push(curve(a => rows[a][i], j, NV));
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, F = frame(sub(G[i < W - 1 ? k + 1 : k], G[i ? k - 1 : k]), sub(G[j < H - 1 ? k + W : k], G[j ? k - W : k])); g.set(G[k], k * 12); g.set(F[0], k * 12 + 3); g.set(F[1], k * 12 + 6); g.set(F[2], k * 12 + 9); }
    const at = T(U[12], U[13], U[14], sc), b = new Float64Array(12);
    return (mesh, col, em) => {
      const l = lay(mesh, n), P = l.pts, X = l.tmp;
      for (let i = 0; i < l.n; i++) {
        const o = i * 8, s = P[o] * (W - 1), t = P[o + 1] * (H - 1), a = clamp(Math.floor(s), 0, W - 2), d = clamp(Math.floor(t), 0, H - 2), fs = s - a, ft = t - d, k = (d * W + a) * 12, w0 = (1 - fs) * (1 - ft), w1 = fs * (1 - ft), w2 = (1 - fs) * ft, w3 = fs * ft;
        for (let e = 0; e < 12; e++) b[e] = g[k + e] * w0 + g[k + 12 + e] * w1 + g[k + W * 12 + e] * w2 + g[k + W * 12 + 12 + e] * w3;
        for (let e = 0; e < 3; e++) { X[i * 6 + e] = b[e] + b[3 + e] * P[o + 2] + b[6 + e] * P[o + 3] + b[9 + e] * P[o + 4]; X[i * 6 + 3 + e] = b[3 + e] * P[o + 5] + b[6 + e] * P[o + 6] + b[9 + e] * P[o + 7]; }
      }
      const V = l.buf, ix = l.ix; for (let i = 0; i < ix.length; i++) { const f = ix[i] * 6, o = i * 6; for (let e = 0; e < 6; e++) V[o + e] = X[f + e]; } Gfx.draw(Gfx.cloth(V, ix.length), at, col, em);
    };
  }
  const fine = new Float64Array((NU * 2 + 1) * (NV * 2 + 1) * 12);
  /* how far behind the middle of the body its back is, clothes and all, at a place across and up */
  function behind(x, y, c) {
    let [w, d] = round(clamp(y, -.02, .46)); const down = -.02 - y; w += c.back + .03; d += c.back + .03; if (!c.drop && y < -.1) return -9;
    if (c.drop && down > 0) { const g = c.drop[0] + min(down, c.drop[2]) * c.drop[1]; w = (w + g) * c.hung[0]; d = (d + g) * c.hung[1] - c.hung[2] * down; /* below the hem it may swing in again */ if (down > c.drop[2]) d -= (down - c.drop[2]) * 1.6; if (d <= 0) return -9; }
    return abs(x) < w ? d * Math.pow(1 - Math.pow(abs(x) / w, 2.5), .4) : -9;
  }
  function step(q, n, pin, h, tm, r, M, c) {
    const { p, o } = q, row = NU + 1, keep = Math.exp(-1.7 * h) * h / q.h, hh = h * h, first = pin.length; q.h = h;
    for (let k = 0; k < NP; k++) {
      const i = k * 3; if (k < first) { for (let d = 0; d < 3; d++) o[i + d] = p[i + d] = pin[k][d]; continue; }
      /* weight, a light breeze and the flutter of cloth in moving air: waves that run down the cape */
      const j = k / row | 0, a = k % row, wave = (.45 + q.v * 1.5) * sin(tm * (3 + q.v * 1.5) - j * .95 + a * .55 + q.seed) * j / NV, breeze = .35 * sin(tm * .7 + q.seed);
      for (let d = 0; d < 3; d++) { const v = clamp((p[i + d] - o[i + d]) * keep, -.25, .25); o[i + d] = p[i + d]; p[i + d] += v + (-M[8 + d] * (wave + .3) + M[d] * breeze - (d === 1 ? 7 : 0)) * hh; }
    }
    const up = r.Up, legs = [], from = v => { const e = v.map((a, i) => a - up[12 + i]); return [0, 4, 8].map(i => up[i] * e[0] + up[i + 1] * e[1] + up[i + 2] * e[2]); };
    for (const [a, j, b] of c.legs) { const A = from(a), J = from(j), F = from(b); legs.push([A, J, .13], [J, F, .125], [F, [F[0], F[1] - .06, F[2] + .06], .12]); } for (const [, j, b] of r.arms) legs.push([j, b, .1]);
    for (let it = 0; it < 4; it++) {
      for (const [a, b, len, k] of n.links) {
        const A = a * 3, D = b * 3, fa = a < first, fb = b < first; if (fa && fb) continue; const x = p[D] - p[A], y = p[D + 1] - p[A + 1], z = p[D + 2] - p[A + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, m = (l - len) / l * k * (fa || fb ? 1 : .5);
        if (!fa) { p[A] += x * m; p[A + 1] += y * m; p[A + 2] += z * m; } if (!fb) { p[D] -= x * m; p[D + 1] -= y * m; p[D + 2] -= z * m; }
      }
      if (it & 1) for (let k = first; k < NP; k++) {
        const i = k * 3, a = k % row * 3; { const x = p[i] - p[a], y = p[i + 1] - p[a + 1], z = p[i + 2] - p[a + 2], l = Math.sqrt(x * x + y * y + z * z), m = n.far[k]; if (l > m) { p[i] = p[a] + x * m / l; p[i + 1] = p[a + 1] + y * m / l; p[i + 2] = p[a + 2] + z * m / l; } }
        /* in the space of the torso, where the cape is always behind */
        const X = p[i] - M[12], Y = p[i + 1] - M[13], Z = p[i + 2] - M[14]; let x = M[0] * X + M[1] * Y + M[2] * Z, y = M[4] * X + M[5] * Y + M[6] * Z, z = M[8] * X + M[9] * Y + M[10] * Z;
        for (const [A, D, R] of legs) {
          const ux = D[0] - A[0], uy = D[1] - A[1], uz = D[2] - A[2], t = clamp(((x - A[0]) * ux + (y - A[1]) * uy + (z - A[2]) * uz) / (ux * ux + uy * uy + uz * uz || 1), 0, 1), dx = x - A[0] - ux * t, dy = y - A[1] - uy * t, dz = z - A[2] - uz * t, l = dx * dx + dy * dy + dz * dz; if (l >= R * R) continue;
          if (dz < 0) { const m = R / (Math.sqrt(l) || 1e-6); x += dx * (m - 1); y += dy * (m - 1); z += dz * (m - 1); } else z = A[2] + uz * t - Math.sqrt(max(0, R * R - dx * dx - dy * dy));
        }
        if (r.sit) y = max(y, -.09); const back = -behind(x, y, c); if (z > back) z = back; if (z > .02) z = .02;
        if (c.bag && y > -.06 && z > -.5) y = -.06; y = min(y, .43 + max(0, -z - .45));
        /* being pushed away adds hardly any speed, or the cape would jump */
        const nx = M[0] * x + M[4] * y + M[8] * z + M[12], nz = M[2] * x + M[6] * y + M[10] * z + M[14]; let ny = M[1] * x + M[5] * y + M[9] * z + M[13]; if (!r.sit && ny < c.floor) ny = c.floor;
        o[i] += (nx - p[i]) * .9; o[i + 1] += (ny - p[i + 1]) * .9; o[i + 2] += (nz - p[i + 2]) * .9; p[i] = nx; p[i + 1] = ny; p[i + 2] = nz;
      }
    }
  }
  const FINE = /^(knot|buttons|chest|core|pocket|tie|lapel|straps|stripes|hem|spikes|vee|bow|back|fur)$/, BIG = /^(coat|robe|skirt|tutu|cape|capes|capep|flaps)_?$/;
  /* B: the ground under the feet, r: { Up: the hips as a matrix within B, arms, legs, sit, wind, bib: a team colour over the clothes }, ci: colour, look: see the top */
  function draw(B, r, ci, look, tm) {
    const L = read(look), F = L.fit, col = paintOf(ci), { skin, top, sleeve, fore, hand: palm } = tones(look, ci, tm), U = Mat.mul(B, r.Up), D = Gfx.draw, em = F && F.em || 0, c = (q, d) => q ? tint(q, tm) : d;
    const thigh = F && F.leg === 0 ? skin : c(F && F.leg, '#2e3440'), shin = c(F && F.shin, '#2e3440'), shoe = c(F && F.shoe, '#e9e6df'), boot = F && F.boot && !L.kicks;
    /* small things cast no shadow, and are left out from further away: every shape costs a draw call */
    const was = Gfx.far, e = Gfx.cam.eye, d2 = (B[12] - e[0]) ** 2 + (B[13] - e[1]) ** 2 + (B[14] - e[2]) ** 2, photo = Gfx.cam.base < .6, gone = Gfx.coarse || d2 > 260 && !photo, tiny = gone || d2 > 50 && !photo; /* tiny: laces, clasps and the like */
    const drop = F && dropOf(F), hung = drop && !r.sit ? hang(r, drop) : [1, 1, 0, 1, 1, r.legs, [r.sit, r.sit]], legs = hung[5]; if (drop || r.sit === 1) clearArms(r, drop, hung[0]);
    const slim = drop && !r.sit && HANG.test(drop[3][0]) ? .8 : 1; /* thighs stay clear of a skirt */
    for (const [a, j, b, f] of legs) { const to = bent(a, j, b, [0, 0, 1]); part(B, 'b.thigh', a, j, to, LEG, thigh, 0, slim); part(B, 'b.shin', j, b, to, LEG, shin, boot && Array.isArray(F.shoe) ? em : 0, boot ? 1.18 : other(thigh, shin) ? 1.08 : 1);
      if (L.kicks) { /* the leg goes into the middle of the collar */ shoe1(Mat.mul(B, Mat.mul(T(...b, 1.2, 1.2, 1.2, 0, f), T(0, 0, .036))), L.kicks, tm, tiny); continue; }
      const S = Mat.mul(B, Mat.mul(T(...b, 1, 1, 1, 0, f), T(0, 0, .026))); if (F && F.bare) { D('b.foot', S, skin); continue; }
      D('b.shoe', S, shoe, Array.isArray(F && F.shoe) ? em : 0); if (!gone) D('b.sole', S, F ? '#d9d6cf' : col); }
    D('b.hips', U, r.sit && drop ? tint(drop[3][1], tm) : F && F.leg === 0 ? top : thigh); D('b.torso', U, top, 0);
    if (drop && (r.sit ? drop[3][0] !== 'flaps' : hung[6][0] || hung[6][1])) { const h = r.sit && F.parts.find(p => HEMS.test(p[0])); for (const [i, [a, j]] of legs.entries()) { if (!hung[6][i]) continue; bone(B, 'c.lap', a, j, .27, tint(drop[3][1], tm), drop[3][2] || 0); Gfx.far = true; if (h && !gone) bone(B, 'c.laph', a, j, .27, tint(h[1], tm), h[2] || 0); Gfx.far = was; } }
    for (const [a, j, b] of hands(U, r, look, ci, tm, palm)) {
      const to = bent(a, j, b, [Math.sign(a[0]) * .4, 0, -1]); part(U, 'b.arm', a, j, to, ARM, sleeve, 0, other(sleeve, fore) ? 1.09 : 1); part(U, 'b.fore', j, b, to, .2, fore, Array.isArray(F && F.fore) ? em : 0); if (F && F.bell) { const e = j.map((v, i) => lerp(v, b[i], .84)); bone(U, 'c.bell', j, e, .2, tint(F.bell, tm)); }
    }
    /* a cape hangs still under a backpack, and both stay out of a car's seat */
    const seat = r.sit === 3, bag = !seat && L.bag, push = drop && !r.sit ? max(0, (.15 + drop[0] + (drop[2] - .02) * drop[1]) * hung[4] + .03 - .135 - .17 * min(1, (.44 + drop[2]) / .92)) / (.42 + min(drop[2], .48)) : 0, swing = Mat.mul(U, T(0, .42, F ? -.15 : -.1, 1, r.sit ? .62 : 1, 1, 0, max(push, bag ? .02 : (r.wind || 0) * .95 + sin(tm * 2.1) * .04)));
    const skirt = Mat.mul(U, lean(hung[0], hung[1], hung[2])), ties = Mat.mul(U, lean(1, 1, (hung[3] - 1) * .6));
    const own = !seat && (L.cape ? 'w.' + L.cape.cut : F && F.parts.some(p => p[0] === 'cape') ? 'c.cape' : F && F.parts.some(p => p[0] === 'capep') ? 'c.capep' : 0), size = hypot(B[0], B[1], B[2]) || 1;
    const moving = own ? flow(r, U, B, own, tm, { bag, back: F ? .035 : 0, drop: r.sit || !drop ? null : F.parts.some(p => p[0] === 'frill') ? [.05, 1.05, .34] : [drop[0], drop[1], drop[2] + .03], hung: [hung[0], hung[1], hung[2]], legs, floor: B[13] / size + .025 }) : null;
    if (F) for (const [m, q, g] of F.parts) {
      if (gone && FINE.test(m) || /^cape/.test(m) && (L.cape || seat) || r.sit && HANG.test(m) || (bag || L.cape) && /^(back|pack|jets1?)$/.test(m)) continue; Gfx.far = was || !BIG.test(m);
      const sway = /^cape/.test(m) ? swing : null;
      if (sway && moving) { moving('c.' + m, tint(q, tm), g || 0); continue; }
      D('c.' + m, sway ? Mat.mul(sway, T(0, -.42, .1)) : HANG.test(m) ? skirt : m === 'knot' && !r.sit ? ties : m === 'knot' ? Mat.mul(U, T(0, .09, .02, 1, .35, 1)) : U, tint(q, tm), g || 0);
      if (SPLIT.test(m) && !r.sit) D('c.' + m + '_', skirt, tint(q, tm), g || 0);
    }
    if (L.cape && !seat) { const C = L.cape, W = Mat.mul(swing, T(0, -.42, .1)); Gfx.far = was; if (moving) moving('w.' + C.cut, tint(C.c, tm), C.em || 0); else D('w.' + C.cut, W, tint(C.c, tm), C.em || 0); Gfx.far = true; for (const [m, q, g, on] of C.parts) if (!gone && !(tiny && m === 'clasp') || !on) if (!on && moving) moving('w.' + m, tint(q, tm), g || 0); else D((m === 'fur' ? 'c.' : 'w.') + m, on ? U : W, tint(q, tm), g || 0); }
    if (bag) { const W = L.cape || F && F.parts.some(p => p[0] === 'cape') ? Mat.mul(U, T(0, 0, -.09)) : U; for (const [m, q, g] of bag) { Gfx.far = was || !/^(day|mini|guitar|shell|bear|cube|rocket|loud)$/.test(m); if (!(gone && /straps|mini1|day1|bear1|cube1|shell2/.test(m) || tiny && /pupil|buckle|bear2|eye2/.test(m))) D('p.' + m, m === 'straps' ? U : W, tint(q, tm), g || 0); } }
    Gfx.far = was; if (r.bib) D('b.torso', Mat.mul(U, T(0, -.01, 0, 1.14, 1.02, 1.2)), r.bib, .15);
    if (L.extra && L.extra.t) for (const [m, q, g, w] of L.extra.t) D('x.' + m, w === 1 ? Mat.mul(U, Mat.mul(T(0, .46, -.15, 1, 1, 1, 0, (r.wind || 0) * .9 + sin(tm * 3) * .07), T(0, -.46, .15))) : w === 2 ? Mat.mul(U, T(0, 0, 0, 1 + sin(tm * 2.4) * .05, 1, 1 - sin(tm * 2.4) * .12)) : bag && /blades/.test(m) ? Mat.mul(U, T(0, 0, L.cape ? -.26 : -.17)) : U, tint(q, tm), g || 0);
    return U;
  }
  /* what sits on the head: hair, hat and an extra. Hd: the head as a matrix */
  function dress(Hd, look, tm) {
    const L = read(look), D = Gfx.draw, h = L.hair, up = h ? .07 : 0, Q = (m, a, b, c, d, e, f, ry, rx, rz, co, em) => D(m, Mat.mul(Hd, T(a, b + up, c, d, e, f, ry, rx, rz)), co, em), hat = L.hat;
    if (h) { const c = tint(h.c, tm), Z = (L.bag || L.cape) && /hime|flow|mane|pony|braid|twin|buns|drills/.test(h.s) ? Mat.mul(Hd, lean(1, 1, L.bag ? -.24 : -.1)) : Hd; D('h.' + h.s, Z, c, h.em || 0); if (h.c2) { const w = Gfx.far; Gfx.far = true; D('h.' + h.s + '1', Z, tint(h.c2, tm)); Gfx.far = w; } }
    const was = Gfx.far; Gfx.far = true; if (L.fit && L.fit.mask) for (const [m, q, g] of L.fit.mask) if (!h || m === 'mask') D('x.' + m, Hd, tint(q, tm), g || 0);
    if (L.eyes) for (const [m, q, g] of L.eyes) D('e.' + m, h ? Mat.mul(Hd, T(0, 0, .015, 1.03, 1, 1.02)) : Hd, tint(q, tm), g || 0);
    if (L.extra && L.extra.h) for (const [m, q, g] of L.extra.h) if (m !== 'specs' || !L.eyes) Gfx.far = was || !/ears$|oni/.test(m), D('x.' + m, h ? Mat.mul(Hd, T(0, /ears|oni|halo/.test(m) ? .05 : 0, 0, 1.03, 1, 1.04)) : Hd, tint(q, tm), g || 0);
    Gfx.far = was; if (L.extra && L.extra.glow) { const [m, c, y, s] = L.extra.glow; Gfx.glow(m, Mat.mul(Hd, T(0, y, -.02, s, .9, s)), c, .5); }
    if (hat === 1) { Q('cyl', 0, .5, 0, .62, .14, .62, 0, 0, 0, '#ffc91f', .15); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; Q('cone', cos(a) * .25, .65, sin(a) * .25, .16, .22, .16, 0, 0, 0, '#ffc91f', .15); } }
    if (hat === 2) { Q('cone', 0, .72, 0, .5, .66, .5, 0, 0, 0, '#12b5b0'); Q('ball', 0, 1.06, 0, .18, .18, .18, 0, 0, 0, '#ffffff', .3); Q('ring', 0, .5, 0, .56, .5, .56, 0, 0, 0, '#ffffff'); }
    if (hat === 3) { const w = h ? 1.18 : .84; Q('rbox', 0, .5, 0, w, h ? .34 : .26, h ? 1.06 : .74, 0, 0, 0, '#2b1736'); Q('rbox', 0, .42, .5 + up, .7, .07, .42, 0, 0, 0, '#2b1736'); }
    if (hat === 4) { Q('cyl', 0, .62, 0, .05, .44, .05, 0, 0, 0, '#2b1736'); Q('ball', 0, .88, 0, .2, .2, .2, 0, 0, 0, '#ff5a4e', .7); }
    if (hat === 5) for (const s of [-1, 1]) Q('cone', s * .38, .56, 0, .22, .42, .22, 0, 0, -s * .4, '#fff3dc');
    if (hat === 6) { Q('ring', 0, .1, 0, 1.24, .9, 1.24, 0, PI / 2, 0, '#2b1736'); for (const s of [-1, 1]) Q('cyl', s * .58, 0, 0, .42, .16, .42, 0, 0, PI / 2, '#ff5a4e'); }
  }
  /* someone in the distance: a box for the head, the body, each arm and both legs, and one for the hair or the hat */
  function far(x, y, z, ang, ci, look, tm, st, sc) {
    const L = read(look), F = L.fit, col = paintOf(ci), own = skinOf(L, ci), D = Gfx.draw, B = T(x, y, z, sc, sc, sc, ang, st.tilt || 0, st.roll || 0), hip = st.sit ? SIT : HIP, q = (a, b, c, d, e, f, rx, co) => D('box', Mat.mul(B, T(a, hip + b, c, d, e, f, 0, rx)), co);
    const run = st.sit ? 0 : st.run || 0, sw = sin(tm * 13) * run, up = st.cheer || st.air || st.show, top = F ? tint(F.top, tm) : shade(col, -.32), wide = F && F.parts.find(p => /coat|robe|skirt|tutu|cape/.test(p[0])), arm = F && F.arm ? tint(F.arm, tm) : F ? L.skin ? own : shade(col, .35) : top;
    q(0, HEAD, 0, .7, .57, .6, 0, own); if (L.hair) q(0, HEAD + .25, -.04, .78, /blaze|spiky|mane/.test(L.hair.s) ? .52 : .27, .75, 0, tint(L.hair.c, tm)); else if (L.hat) q(0, HEAD + .35, 0, .42, .2, .42, 0, ['', '#ffc91f', '#12b5b0', '#2b1736', '#ff5a4e', '#fff3dc', '#ff5a4e'][L.hat]);
    q(0, .18, 0, .46, .52, .3, 0, top); for (const s of [-1, 1]) q(s * .33, up ? .6 : .12, up ? .04 : 0, .13, .52, .14, up ? 0 : s * sw * .7, arm);
    if (st.sit !== 3) { if (L.cape) q(0, st.sit ? .15 : -.02, -.24, .6, st.sit ? .5 : .85, .06, .12, tint(L.cape.c, tm)); if (L.bag) q(0, .2, L.cape ? -.36 : -.27, .36, .42, .18, 0, tint(L.bag[0][1], tm)); }
    if (st.sit) q(0, -.1, .22, .4, .22, .5, .5, F && F.leg ? tint(F.leg, tm) : '#2e3440'); else q(0, -.41, sw * .06, wide ? .52 : .34, .78, wide ? .36 : .22 + abs(sw) * .22, 0, wide ? tint(wide[1], tm) : F ? tint(F.shin, tm) : '#2e3440');
  }
  const out = { far, HIP, SH, ARM, LEG, HEAD, HS, SIT, HAIR, FITS, EXTRAS, EYES, CAPES, KICKS, BAGS, GLOVES, SKINTONES, HEADS, PRINTS, PAINTS, MAX, crateHead, skinOf, wear, shaped, worn, kicks, joint, arm, leg, grip, draw, dress, clean, pack, read, tint, tones, hand, holding };
  return out;
})();
const cleanLook = Body.clean;

/* What makes a body move instead of snap. A caller that draws the same person every frame passes any object of theirs as st.id, and drawChar
   remembers how that person moved: steps follow the ground they really cover, starting, stopping, turning and landing have weight, and a change
   of pose is blended from where the body was. Without st.id, or when the player asked for less motion, a pose is drawn as it is. */
const Motion = (() => {
  const mem = new WeakMap(), calm = matchMedia('(prefers-reduced-motion:reduce)'), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), near = (k, dt) => 1 - Math.exp(-k * dt);
  /* once per drawing, before the pose: what the person has been doing. null without a memory */
  function track(st, x, y, z, ang, seed) {
    if (!st.id || calm.matches) return null; const t = performance.now() / 1000; let q = mem.get(st.id); const gap = q ? t - q.t : 9;
    if (gap > .3 || Math.hypot(x - q.x, z - q.z) > 2.5 || Math.abs(y - q.y) > 2.5) { mem.set(st.id, q = { t, x, y, z, ang, run: st.run || 0, ph: seed * 5 % TAU, vx: 0, vz: 0, vy: 0, w: 0, acc: 0, cx: 0, cz: 1, airT: st.air ? 1 : 0, air: !!st.air, fall: 0, sq: 0, sv: 0, wind: 0, key: null, pose: null, off: null, u: 1, len: .2 }); return q; }
    const dt = Math.min(gap, .1); q.t = t; if (dt < 1e-4) return q;
    const s = Math.sin(ang), c = Math.cos(ang), X = (x - q.x) / dt, Z = (z - q.z) / dt, f = near(12, dt), was = q.vz; q.x = x; q.z = z;
    q.vx += (X * c - Z * s - q.vx) * f; q.vz += (X * s + Z * c - q.vz) * f; q.vy += ((y - q.y) / dt - q.vy) * near(30, dt); q.y = y;
    q.acc += ((q.vz - was) / dt - q.acc) * near(8, dt); q.w += (clamp(wrap(ang - q.ang) / dt, -9, 9) - q.w) * near(9, dt); q.ang = ang;
    const v = Math.hypot(q.vx, q.vz), way = v > .8 && !st.sit; q.cx += ((way ? q.vx / v : 0) - q.cx) * near(10, dt); q.cz += ((way ? q.vz / v : 1) - q.cz) * near(10, dt);
    /* a drop of a few centimetres, as on stairs, is no jump */
    q.airT = st.air ? q.airT + dt : 0; const air = !!st.air && (q.air || q.airT > .08 || Math.abs(q.vy) > 3); if (air) q.fall = Math.min(q.fall, q.vy); else { if (q.air && !st.sit) q.sv -= Math.min(5.5, -q.fall * .55); q.fall = 0; } q.air = air;
    if (!st.air) q.run += (Math.max(st.run || 0, st.sit ? 0 : Math.min(.3, Math.abs(q.w) * .07)) - q.run) * near(10, dt); q.ph += dt * clamp(6.5 + Math.max(v, q.run * 4.5) * 1.15, 6.5, 16);
    for (let i = 0; i < 4; i++) { q.sv += (-190 * q.sq - 17 * q.sv) * dt / 4; q.sq += q.sv * dt / 4; }
    q.u = Math.min(1, q.u + dt / q.len); return q;
  }
  /* key: which kind of pose it is. p: the pose as numbers, starting with x, y, z and the angle. When the kind changes, the difference to what was shown fades away */
  function blend(q, key, p) {
    if (!q) return p;
    if (q.key !== null && key !== q.key) { const move = Math.hypot(p[0] - q.pose[0], p[1] - q.pose[1], p[2] - q.pose[2]); q.off = q.pose.map((v, i) => i < 3 ? move > .2 ? v - p[i] : 0 : i === 3 ? wrap(v - p[i]) : i < 7 ? wrap(v - p[i]) : v - p[i]); q.u = 0; q.len = q.sat !== q.sits ? .36 : q.air ? .2 : .3; }
    q.key = key; q.sits = q.sat; if (q.u < 1) { const k = (1 - q.u) ** 2 * (1 + 2 * q.u); p = p.map((v, i) => v + q.off[i] * k); } return q.pose = p;
  }
  return { track, blend, near };
})();

/* With st.hold it returns the hand as a matrix, for heldGun in armory.js to put the gun or knife in, so it goes wherever the hand goes.
   st: run 0..1, air, sad, cheer, show (arms up, feet on the ground), hand 0..1 (the arm on +x up to the mouth), grab: that hand is round something, fire: 1 at a shot, held: the gesture of a right hand that holds something else than a weapon (see fingers.js), hold (something in the
   hand on -x; 2 aims it with both, also in the air), item: which kind of weapon that is, so the hands fit it, point: [turn, tilt] it points exactly, put: H => the matrix it is drawn with when that
   isn't the usual heldAt(item, H, .5), for moves in the hand, aim: how far up they point it, punch 1 the arm on +x, -1 the other (both: both arms), tilt, roll,
   strike: [x, y, z], where the hand on -x is during a swing, from the hips, inspect: 0..1, the hand on -x held up in front of the chest to look at what is in it (see inspect.js), id: any object that stays with the person, for moving fluidly (see Motion). cloth: the same, only for a cape that moves (see flow),
   far: drawn as six boxes, for people too far away to see more. sit: y is the seat, 1 on a chair, 2 astride a mount or a bike, 3 at the wheel; board: sideways on a skateboard */
function drawChar(x, y, z, ang, ci, look, tm, st = {}, sc = 1) {
  if (st.far) { Body.far(x, y, z, ang, ci, look, tm, st, sc); return null; }
  const { sin, cos, abs, max } = Math, q = Motion.track(st, x, y, z, ang, +ci || 0), sit = st.sit || 0, air = q ? q.air : st.air, run = sit ? 0 : q ? q.run : st.run || 0, ph = q ? q.ph : tm * 13, sw = sin(ph) * run, idle = sin(tm * 2.4 + ci), hop = st.cheer && !sit ? sin(tm * 6 + ci) ** 2 * .4 : 0, HIP = Body.HIP;
  /* the way the feet go, seen from the body: cx to the left, cz ahead. fall: 1 on the way down from a jump */
  const cx = q ? q.cx : 0, cz = q ? q.cz : 1, bank = q && !sit ? clamp(q.w * .035, -.2, .2) * run + cx * .1 * run : 0, push = q && !sit && !air ? clamp(q.acc * .012, -.15, .15) : 0, fall = q && air ? clamp(-q.vy / 7, 0, 1) : 0, sq = q && !sit && !air ? clamp(q.sq, -.22, .05) : 0;
  const hip0 = sit ? Body.SIT : HIP - (air ? .02 : st.board ? .1 : st.sad ? .03 : 0) + (air ? 0 : (cos(ph) ** 2 * .06 - .045) * run) + idle * .006 + sq;
  const lean0 = sit === 2 ? .16 : sit ? -.04 : .16 * run * cz + push - sq * 1.3 + (st.sad ? .12 : 0) + (st.board ? .12 : 0) + (st.punch ? .1 : 0);
  /* feet: x, height, z, toes, and how far the knee goes out */
  const low = -Math.min(.44, (st.lift || .4) / sc), foot = s => {
    if (sit === 2) return [s * .4, low, .16, .1, 1.6]; if (sit) return [s * .15, sit === 3 ? -.22 : low, sit === 3 ? .52 : .36, sit === 3 ? -.5 : 0, .1]; if (st.board) return [s * .3, 0, s * .02, 0, .8];
    if (air) return s > 0 ? [.14, lerp(.2, .06, fall), lerp(.12, .16, fall), lerp(.35, .1, fall), .25] : [-.14, lerp(.04, .02, fall), lerp(-.16, -.05, fall), lerp(.75, .3, fall), .25];
    const p = ph + (s < 0 ? Math.PI : 0), u = max(0, cos(p)) ** 1.5 * run; return [s * lerp(.14, .1, run) + sin(p) * .24 * run * cx, u * .24, sin(p) * .36 * run * cz + (st.punch ? s * .14 * Math.sign(st.punch) : 0), run * (cos(p) > 0 ? .55 * u / (run || 1) : -sin(p) * .25 * cos(p) ** 2) * cz, .25];
  };
  /* hands, from the hips */
  const up = st.cheer || air || st.show, jab = st.punch || 0, jr = max(0, jab), jl = st.both ? jr : max(0, -jab), wave = st.cheer ? sin(tm * 12 + ci) * .06 : 0;
  const rest = s => sit === 2 ? [s * .2, .17, .4] : sit === 3 ? [s * .17, .24, .4] : sit ? [s * .2, .05, .34] : st.board ? [s * .58, .26, .1 * s] : up ? [s * lerp(.56, .62, fall), lerp(.84, .7, st.cheer || st.show ? 0 : fall) + wave * s, .06] : [s * lerp(.36, .37, run), -.16 + .27 * run + idle * .008 - (st.sad ? .03 : 0) - s * sw * .06 - sq * .5, .05 - s * sw * .34 * cz + (st.sad ? .08 : 0) - push * .5], mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  let a = rest(1), b = rest(-1); if (jr) a = mix(a, [.12, .33, .66], jr); if (jl) b = mix(b, [-.12, .33, .66], jl); const aims = st.hold === 2 && !st.cheer && !st.show;
  if (st.hold && !sit && (!up || aims)) { /* the arms swing a little while running, and turn up and down with st.aim */
    const long = aims && st.item && GRIPS[st.item][4][2] === 'cup'; b = aims ? long ? [-.2, .27, .27] : [-.13, .31, .5] : [-.36, .06 + sw * sw * .03, .3 + sw * .07]; if (aims) a = [-.1, .34, .62];
    if (st.aim) { const c = cos(st.aim), s = sin(st.aim), t = p => [p[0], Body.SH[1] + (p[1] - Body.SH[1]) * c + p[2] * s, p[2] * c - (p[1] - Body.SH[1]) * s]; b = t(b); if (aims) a = t(a); }
  }
  if (st.inspect && !sit && !up) { if (aims) a = mix(a, [.32, .02, .2], st.inspect); }
  if (st.hand) a = mix(a, [.13, .6, .5], st.hand);
  if (st.strike && !sit) b = st.strike; /* a knife swing, see shoot.js */
  /* the whole pose in numbers: place, angle, tilt, roll, head up and down, hips, lean, twist, roll of the hips, head turned, feet, hands */
  const head0 = (st.sad ? .3 : -.04) - lean0 * .8 + (st.inspect || 0) * .16, twist = st.punch && !st.both ? -.35 * st.punch : -sw * .15 * cz; if (q) q.sat = sit;
  const P = Motion.blend(q, [sit, air ? 1 : 0, st.board ? 1 : 0, up ? 1 : 0, st.hold || 0, st.sad ? 1 : 0, st.cheer ? 1 : 0, Math.sign(jab), (st.tilt || 0) < -1 ? 1 : 0].join(), [x, y, z, ang, st.tilt || 0, (st.roll || 0) - bank, head0, hip0, lean0, twist, cos(ph) * run * .035, sw * .12 + (q ? clamp(q.w * .05, -.35, .35) : 0), ...foot(1), ...foot(-1), ...a, ...b, hop]);
  const wind = max(run, air ? .5 : 0, st.board || sit === 2 ? .35 : 0), B = T(P[0], P[1] + P[28] * sc, P[2], sc, sc, sc, P[3], P[4], P[5]), hip = P[7], leg = (s, i) => Body.leg(s, 0, hip, 0, P[i], P[i + 1], P[i + 2], P[i + 3], P[i + 4]); if (q) q.wind += (wind - q.wind) * .15;
  const rig = { Up: T(0, hip, 0, 1, 1, 1, P[9], P[8], P[10]), legs: [leg(1, 12), leg(-1, 17)], arms: [Body.arm(1, P[22], P[23], P[24]), Body.arm(-1, P[25], P[26], P[27])], sit, wind: q ? q.wind : wind, bib: st.bib, id: st.id || st.cloth, item: st.hold ? st.item || '' : undefined, both: aims && !sit, point: st.point, put: !sit && !up && st.put, let: st.inspect || 0, fire: st.fire, hold: st.hold && st.held, fingers: () => Fingers.mood({ ...st, sit, air, fall, run, ph, t: tm + (+ci || 0) * 1.7 }), fist: sit > 1 || !!st.punch, grab: st.grab }, U = Body.draw(B, rig, ci, look, tm);
  drawHead(Mat.mul(U, T(0, Body.HEAD - (st.sad ? .05 : 0), st.sad ? .05 : 0, 1, 1, 1, P[11], P[6], 0)), ci, look, tm, st);
  return st.hold ? st.point || rig.H && rig.H.weapon ? rig.H : Body.grip(U, rig.arms[1]) : null;
}
/* the head on its own, for bodies that are animated elsewhere (emotes.js). Hd: where it is, as a matrix */
function drawHead(Hd, ci, look, tm, st = {}) {
  Hd = Mat.mul(Hd, T(0, 0, 0, Body.HS)); const L = Body.read(look), D = Gfx.draw, Q = (m, a, b, c, d, e, f, ry, rx, rz, co, em) => D(m, Mat.mul(Hd, T(a, b, c, d, e, f, ry, rx, rz)), co, em);
  Body.crateHead(Hd, L, Body.skinOf(L, ci));
  const bl = (tm * .7 + (+ci || 0) * .37) % 3 < .09 ? .1 : 1;
  for (const s of [-1, 1]) { Q('ball', s * .22, .02, .42, .25, .32 * bl, .12, 0, 0, 0, '#ffffff', .35); Q('ball', s * .2, st.sad ? -.05 : .01, .478, .12, .18 * bl, .06, 0, 0, 0, '#1d1024'); }
  Q('rbox', 0, -.2, .45, st.sad ? .16 : .24, st.cheer ? .12 : .06, .04, 0, 0, 0, '#1d1024'); Body.dress(Hd, look, tm);
}
