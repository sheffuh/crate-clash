/* Armory: detailed gun, knife and crate models with their own metal/paint shader.
   Load after gfx.js and before games.js. Guns and 2D icons come from the same meshes. */
'use strict';
/* finish looked up by its two colours: [pattern, third colour]. Patterns: 0 solid, 1 camo, 2 digital, 3 fade, 4 hex, 5 case hardened,
   6 damascus, 7 tiger, 8 circuit, 9 scales, 10 panels, 11 koi, 12 cut gem, 13 nebula with stars, 14 waves, 15 folded paper, 16 speed dots */
const FINISH = {};
const finish = (c1, c2, pat, c3) => { FINISH[c1 + c2] = [pat, c3]; };

const Armory = (() => {
  /* materials */
  const PAINT = 0, POLY = 1, BLUED = 2, STEEL = 3, WOOD = 4, RUBBER = 5, GLASS = 6, BRASS = 7, HOLE = 8, SHELL = 9, FOAM = 10, LIGHT = 11, CLOTH = 12, PLATE = 13, WRAP = 14; /* the last three are for gloves (gloves.js). Cloth: a corner's `edge` is 0 where the finish shows and 1 where the dark palm leather is */

  /* ---------- mesh kit: vertex = pos3 nor3 material edge ---------- */
  const rot = (p, r, ox = 0, oy = 0) => { const c = Math.cos(r), s = Math.sin(r); return p.map(([x, y]) => [ox + x * c - y * s, oy + x * s + y * c]); };
  const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
  /* corners given as [x, y, radius] become short arcs */
  function soften(p) {
    const o = []; p.forEach((q, i) => {
      const r = q[2]; if (!r) return o.push([q[0], q[1]]); const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], la = Math.hypot(a[0] - q[0], a[1] - q[1]), lb = Math.hypot(b[0] - q[0], b[1] - q[1]), k = Math.min(r, la * .45, lb * .45);
      const A = [q[0] + (a[0] - q[0]) / la * k, q[1] + (a[1] - q[1]) / la * k], B = [q[0] + (b[0] - q[0]) / lb * k, q[1] + (b[1] - q[1]) / lb * k];
      for (let j = 0; j <= 4; j++) { const t = j / 4, u = 1 - t; o.push([u * u * A[0] + 2 * u * t * q[0] + t * t * B[0], u * u * A[1] + 2 * u * t * q[1] + t * t * B[1]]); }
    }); return o;
  }
  function ears(p) {
    const ix = p.map((_, i) => i), o = [], X = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let guard = 0;
    while (ix.length > 3 && guard++ < 4000) {
      let hit = false;
      for (let i = 0; i < ix.length; i++) {
        const a = ix[(i + ix.length - 1) % ix.length], b = ix[i], c = ix[(i + 1) % ix.length]; if (X(p[a], p[b], p[c]) <= 1e-9) continue;
        if (ix.some(k => k !== a && k !== b && k !== c && X(p[a], p[b], p[k]) >= 0 && X(p[b], p[c], p[k]) >= 0 && X(p[c], p[a], p[k]) >= 0)) continue;
        o.push([a, b, c]); ix.splice(i, 1); hit = true; break;
      }
      if (!hit) { ix.splice(0, 1); }
    }
    if (ix.length === 3) o.push(ix); return o;
  }
  class Kit {
    constructor() { this.v = []; this.side = 0; }
    vert(p, n, m, e) { if (this.side) { p = [p[2], p[1], -p[0]]; n = [n[2], n[1], -n[0]]; } this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], m, e); }
    quad(m, a, b, c, d, na, nb, e) { this.vert(a, na, m, e); this.vert(b, nb, m, e); this.vert(c, nb, m, e); this.vert(a, na, m, e); this.vert(c, nb, m, e); this.vert(d, na, m, e); }
    /* extruded outline with a chamfer: bev is the inset, bz how deep the chamfer goes */
    poly(m, pts, d, bev = .018, z = 0, bz = bev) {
      let p = soften(pts).filter((q, i, a) => { const b = a[(i + 1) % a.length]; return Math.hypot(q[0] - b[0], q[1] - b[1]) > 1e-5; }); if (area(p) < 0) p.reverse(); const n = p.length, h = d / 2; bz = Math.min(bz, h);
      const en = p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; });
      const inn = p.map((q, i) => { const a = en[(i + n - 1) % n], b = en[i], k = bev / Math.max(.5, 1 + a[0] * b[0] + a[1] * b[1]); return [q[0] - (a[0] + b[0]) * k, q[1] - (a[1] + b[1]) * k]; });
      const sm = (i, j) => { const a = en[i], b = en[j]; if (a[0] * b[0] + a[1] * b[1] < .8) return a; const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = p[i], b = p[j], na = sm(i, (i + n - 1) % n), nb = sm(i, j), A = [...na, 0], B = [...nb, 0];
        if (h - bz > 1e-5) this.quad(m, [...a, z - h + bz], [...a, z + h - bz], [...b, z + h - bz], [...b, z - h + bz].slice(), A, B, 0), this.fix4();
        const l = Math.hypot(bev, bz) || 1, c = bz / l, s = bev / l;
        for (const g of [1, -1]) { const N = q => [q[0] * c, q[1] * c, g * s], P0 = [...a, z + g * (h - bz)], P1 = [...b, z + g * (h - bz)], I0 = [...inn[i], z + g * h], I1 = [...inn[j], z + g * h]; const T3 = g > 0 ? [[P0, na], [P1, nb], [I1, nb], [P0, na], [I1, nb], [I0, na]] : [[P1, nb], [P0, na], [I0, na], [P1, nb], [I0, na], [I1, nb]]; for (const [q, nn] of T3) this.vert(q, N(nn), m, 1); }
      }
      for (const t of ears(inn)) { for (const i of t) this.vert([...inn[i], z + h], [0, 0, 1], m, 0); for (const i of [t[0], t[2], t[1]]) this.vert([...inn[i], z - h], [0, 0, -1], m, 0); }
      return this;
    }
    /* the wall quad above is emitted a,a',b',b: rewrite it with outward winding and per-end normals */
    fix4() { const v = this.v, s = v.length - 48, q = i => v.slice(s + i * 8, s + i * 8 + 8), a = q(0), a2 = q(1), b2 = q(2), b = q(5); const na = a.slice(3, 6), nb = b2.slice(3, 6), w = (x, n) => [x[0], x[1], x[2], ...n, x[6], x[7]]; v.length = s; for (const x of [w(a, na), w(b, nb), w(b2, nb), w(a, na), w(b2, nb), w(a2, na)]) v.push(...x); }
    box(m, x, y, z, w, h, d, bev = .012, r = 0) { return this.poly(m, rot([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r, x, y), d, bev, z); }
    /* turned part along x (or z): prof = [[x, r], ...] */
    lathe(m, prof, y, z = 0, N = 20, along = 0, x0 = 0) {
      for (let i = 0; i + 1 < prof.length; i++) {
        const [xa, ra] = prof[i], [xb, rb] = prof[i + 1], l = Math.hypot(xb - xa, rb - ra) || 1, nx = -(rb - ra) / l, nr = (xb - xa) / l;
        for (let k = 0; k < N; k++) {
          const P = (x, r, a) => along ? [x0 + Math.cos(a) * r, y + Math.sin(a) * r, z + x] : [x, y + Math.cos(a) * r, z + Math.sin(a) * r], M = a => along ? [Math.cos(a) * nr, Math.sin(a) * nr, nx] : [nx, Math.cos(a) * nr, Math.sin(a) * nr];
          const a = k / N * TAU, b = (k + 1) / N * TAU, e = Math.abs(nx) > .3 && Math.abs(nx) < .95 ? .8 : 0, q = [[xa, ra, a], [xa, ra, b], [xb, rb, b], [xb, rb, a]], ord = [0, 2, 1, 0, 3, 2], o2 = [0, 1, 2, 0, 2, 3];
          for (const j of along ? o2 : ord.map(t => [0, 1, 2, 3][t])) this.vert(P(...q[j]), M(q[j][2]), m, e);
        }
      } return this;
    }
    bar(m, x0, x1, r, y, z = 0, c = .008) { return this.lathe(m, [[x0, 0], [x0, r - c], [x0 + c, r], [x1 - c, r], [x1, r - c], [x1, 0]], y, z); }
    pin(m, x, y, r, d) { return this.lathe(m, [[-d / 2, 0], [-d / 2, r * .7], [-d / 2 + r * .3, r], [d / 2 - r * .3, r], [d / 2, r * .7], [d / 2, 0]], y, 0, 12, 1, x); }
    /* bent strip, for trigger guards and triggers */
    strap(m, path, w, d) { const L = [], R = []; path.forEach((q, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2; L.push([q[0] + nx, q[1] + ny]); R.unshift([q[0] - nx, q[1] - ny]); }); return this.poly(m, [...L, ...R], d, .006); }
    rail(x0, x1, y, d = .1) { this.box(BLUED, (x0 + x1) / 2, y, 0, x1 - x0, .03, d * .8, .005); for (let x = x0 + .03; x < x1; x += .065) this.box(BLUED, x, y + .025, 0, .036, .03, d, .006); return this; }
    /* magazine that curves forward */
    mag(m, x, y, w, len, bend, d) { const F = [], B = []; for (let i = 0; i <= 9; i++) { const t = i / 9, a = bend * t, cx = x + (bend ? len / bend * (1 - Math.cos(a)) : 0), cy = y - (bend ? len / bend * Math.sin(a) : len * t); F.push([cx + Math.cos(a) * w / 2, cy + Math.sin(a) * w / 2]); B.unshift([cx - Math.cos(a) * w / 2, cy - Math.sin(a) * w / 2]); } this.poly(m, [...F, ...B], d, .022); for (const k of [-.22, .22]) this.strap(m, F.slice(1, 9).map((f, i) => { const b = B[8 - i]; return [lerp(f[0], b[0], .5 + k), lerp(f[1], b[1], .5 + k)]; }), .035, d + .02); const f = F[9], b = B[0]; return this.strap(m, [f, b], .045, d + .03); }
    guard(x0, x1, y, h) { this.strap(BLUED, [[x0, y + .02], [x0 + .01, y - h * .75], [x0 + .06, y - h], [x1 - .08, y - h], [x1 - .01, y - h * .7], [x1, y + .02]], .028, .07); const x = (x0 + x1) / 2 + .01; return this.strap(STEEL, [[x - .02, y + .02], [x + .01, y - h * .3], [x, y - h * .5], [x + .04, y - h * .78]], .028, .045); }
  }
  const K = f => { const k = new Kit(); f(k); return k.v; };

  /* ---------- guns: muzzle to +x ---------- */
  /* the butterfly knife in parts, because it folds when someone inspects it: blade, lower handle, upper handle with the latch */
  const flyBlade = k => { k.poly(PAINT, [[-.1, .02], [1.0, .0, .2], [1.3, .1, .15], [1.55, .29], [1.05, .25, .1], [-.1, .25]], .065, .055, 0, .028); k.poly(HOLE, [[.08, .17], [.92, .17, .02], [.92, .2, .02], [.08, .2]], .068, .003); k.box(STEEL, -.14, .135, 0, .12, .25, .09, .015); };
  const flyHandle = (k, y, a) => { const P = p => rot(p, a, -.16, y); k.poly(STEEL, P([[.05, -.07, .05], [.05, .07, .05], [-.2, .085], [-1.1, .075, .05], [-1.16, 0, .04], [-1.1, -.075, .05], [-.2, -.085]]), .13, .03); for (let i = 0; i < 6; i++) k.poly(HOLE, P([[-.2 - i * .15, -.036, .03], [-.09 - i * .15, -.036, .03], [-.09 - i * .15, .036, .03], [-.2 - i * .15, .036, .03]]), .134, .004); k.pin(BRASS, -.16, y, .035, .15); const e = P([[-1.08, 0]])[0]; k.pin(BRASS, e[0], e[1], .024, .145); };
  const flyLatch = k => { k.box(STEEL, -1.33, .4, 0, .05, .16, .05, .01, .1); };
  const MODELS = {
    pistol: K(k => {
      k.poly(PAINT, [[-.62, .16], [.84, .16], [.84, .38, .05], [.78, .44, .02], [-.58, .44, .03], [-.62, .38]], .23, .035);
      k.poly(POLY, [[-.6, .15], [.76, .15], [.76, .04, .04], [.2, .02], [-.16, .0], [-.2, -.1, .04], [-.3, -.62, .04], [-.66, -.58, .05], [-.6, -.3, .1], [-.53, -.06, .06], [-.64, .06, .04]], .2, .03);
      k.poly(RUBBER, [[-.27, -.13], [-.33, -.52], [-.59, -.5], [-.53, -.25], [-.47, -.1]], .215, .015);
      for (let i = 0; i < 7; i++) k.box(HOLE, -.54 + i * .045, .3, 0, .018, .22, .236, .003, -.12); for (let i = 0; i < 4; i++) k.box(HOLE, .6 + i * .045, .3, 0, .018, .22, .236, .003, -.12);
      k.box(BLUED, .06, .36, .035, .34, .13, .18, .01); k.bar(BLUED, .3, .88, .06, .3); k.bar(HOLE, .87, .885, .04, .3); k.guard(-.18, .2, .02, .25); k.box(BLUED, -.5, .46, 0, .07, .06, .13, .01); k.box(BLUED, .74, .465, 0, .05, .05, .04, .008); k.box(BLUED, -.02, .13, 0, .2, .035, .215, .008); k.pin(STEEL, -.12, .08, .018, .21); k.pin(STEEL, .1, .1, .018, .21); k.box(POLY, -.49, -.625, 0, .42, .05, .21, .015, .09); for (const x of [.42, .52, .62]) k.box(HOLE, x, .035, 0, .04, .03, .16, .004);
    }),
    smg: K(k => {
      k.poly(PAINT, [[-.62, .06], [.5, .06], [.56, .12], [.56, .34, .05], [-.58, .36, .04], [-.62, .3]], .2, .035); k.poly(POLY, [[-.6, .07], [.3, .07], [.28, -.06], [-.1, -.08], [-.52, -.06]], .17, .02);
      k.poly(PAINT, [[.54, .08, .03], [1.06, .1, .04], [1.06, .32, .05], [.54, .34, .02]], .22, .045); for (let i = 0; i < 5; i++) k.box(HOLE, .64 + i * .085, .21, 0, .035, .13, .226, .006);
      k.bar(BLUED, 1.0, 1.42, .038, .2); k.bar(BLUED, 1.3, 1.46, .055, .2); k.bar(HOLE, 1.455, 1.465, .03, .2); k.bar(BLUED, .2, 1.1, .035, .385); k.poly(BLUED, [[1.05, .12], [1.15, .12], [1.15, .4], [1.12, .5, .02], [1.08, .5, .02], [1.05, .4]], .07, .012);
      k.mag(BLUED, .2, .0, .2, .68, .32, .12); k.poly(POLY, [[-.3, -.05], [-.12, -.05], [-.16, -.2, .04], [-.22, -.55, .04], [-.44, -.52, .05], [-.38, -.28, .05]], .15, .03); k.guard(-.13, .1, -.05, .2);
      k.box(BLUED, -.86, .29, 0, .56, .045, .05, .01); k.box(BLUED, -.86, .14, 0, .56, .045, .05, .01, .03); k.poly(RUBBER, [[-1.2, -.18, .05], [-1.12, -.18, .03], [-1.1, .1], [-1.1, .36, .03], [-1.2, .36, .04]], .13, .025);
      k.box(HOLE, -.02, .25, .06, .3, .09, .09, .004); k.rail(-.52, .3, .375); k.lathe(STEEL, [[0, .025], [.1, .025], [.12, .035], [.16, .035], [.17, 0]], .385, .02, 12, 1, .42); k.pin(STEEL, -.42, .02, .02, .18); k.pin(STEEL, .24, .0, .02, .18); k.box(BLUED, -.45, .41, 0, .07, .07, .09, .015);
    }),
    rifle: K(k => {
      k.poly(BLUED, [[-.64, -.03], [.4, -.05], [.48, .02], [.48, .2], [-.6, .2], [-.64, .16]], .17, .015); k.poly(PAINT, [[-.6, .0], [.36, -.02], [.42, .04], [.42, .17], [-.57, .17]], .182, .012); k.poly(PAINT, [[-.6, .19], [.3, .19], [.3, .33, .05], [-.5, .35, .08], [-.6, .29, .04]], .15, .045);
      for (let i = 0; i < 5; i++) k.box(PAINT, -.4 + i * .14, .28, 0, .025, .15, .162, .008); k.poly(BLUED, [[.29, .18], [.49, .18], [.49, .33, .02], [.38, .42, .02], [.29, .37]], .13, .015);
      k.poly(PAINT, [[.48, .02, .03], [1.06, .06, .04], [1.06, .2], [.48, .2]], .2, .05); k.poly(PAINT, [[.5, .23], [1.02, .23], [1.02, .35, .03], [.5, .37, .03]], .15, .045); for (const x of [.62, .74, .86]) k.box(HOLE, x, .215, 0, .07, .035, .2, .006); k.box(BLUED, 1.07, .19, 0, .05, .28, .17, .012);
      k.bar(BLUED, .45, 1.78, .036, .16); k.bar(BLUED, 1.05, 1.3, .036, .3); k.poly(BLUED, [[1.24, .1], [1.36, .1], [1.36, .2], [1.29, .35, .02], [1.22, .35]], .085, .012); k.poly(BLUED, [[1.54, .1], [1.64, .1], [1.63, .24], [1.615, .46, .01], [1.57, .46, .01], [1.55, .24]], .07, .01); k.bar(BLUED, 1.7, 1.9, .052, .16); k.bar(HOLE, 1.895, 1.905, .028, .16); k.bar(STEEL, 1.05, 1.6, .012, .075);
      k.mag(BLUED, .24, -.02, .24, .84, .62, .115); k.guard(-.12, .11, -.03, .19); k.poly(POLY, [[-.32, -.02], [-.12, -.02], [-.15, -.14, .04], [-.24, -.54, .04], [-.44, -.51, .05], [-.38, -.25, .05]], .13, .03);
      k.poly(PAINT, [[-.6, .17], [-.6, .0], [-.76, -.04, .1], [-1.56, -.3, .04], [-1.6, -.28, .02], [-1.62, .12, .04], [-1.5, .13, .1]], .15, .04); k.poly(BLUED, [[-1.6, -.31], [-1.65, -.3], [-1.67, .12], [-1.61, .13]], .14, .01);
      k.box(HOLE, .02, .23, .05, .34, .07, .062, .004); k.lathe(STEEL, [[0, .02], [.1, .02], [.13, .03], [.16, .03], [.17, 0]], .24, .04, 12, 1, .16); k.box(STEEL, -.2, .1, .094, .4, .035, .012, .004, -.06); for (const [x, y] of [[-.5, .06], [-.1, .02], [.3, .04]]) k.pin(STEEL, x, y, .02, .195);
    }),
    sniper: K(k => {
      k.poly(PAINT, [[-1.72, -.26, .05], [-1.58, -.28, .04], [-1.0, -.12, .1], [-.86, -.16, .05], [-.92, -.46, .05], [-.7, -.5, .05], [-.56, -.14, .08], [-.34, -.08], [.4, -.08, .04], [.98, .0, .06], [.98, .13], [-.62, .14], [-.86, .06, .1], [-1.06, .1, .08], [-1.2, .2, .06], [-1.68, .2, .05], [-1.74, .1]], .2, .045);
      k.poly(RUBBER, [[-1.72, -.27], [-1.82, -.26, .02], [-1.83, .16, .03], [-1.74, .18]], .18, .02); k.poly(PAINT, [[-1.62, .19], [-1.14, .19], [-1.18, .28, .04], [-1.6, .28, .04]], .13, .03);
      k.lathe(BLUED, [[-.66, 0], [-.66, .07], [-.6, .085], [.5, .085], [.56, .07], [.9, .058], [2.0, .044], [2.0, 0]], .19); for (const a of [0, 1, 2]) k.bar(HOLE, .95, 1.85, .012, .19 + .045 * Math.cos(a * 2.1), .045 * Math.sin(a * 2.1)); k.lathe(BLUED, [[1.96, 0], [1.96, .07], [1.99, .078], [2.05, .078], [2.05, .058], [2.09, .058], [2.09, .078], [2.15, .078], [2.15, .058], [2.18, .058], [2.18, .078], [2.24, .078], [2.26, .065], [2.26, 0]], .19); k.bar(HOLE, 2.255, 2.265, .035, .19);
      /* scope */
      k.lathe(BLUED, [[-.62, .062], [-.62, .092], [-.6, .1], [-.42, .1], [-.36, .062], [.16, .062], [.32, .115], [.34, .12], [.62, .12], [.63, .112], [.63, .1]], .5, 0, 24); k.lathe(GLASS, [[.6, .1], [.605, .05], [.606, 0]], .5, 0, 24); k.lathe(GLASS, [[-.6, 0], [-.6, .09]], .5, 0, 20); k.lathe(RUBBER, [[-.5, .1], [-.5, .108], [-.44, .108], [-.44, .1]], .5); k.lathe(BLUED, [[-.13, 0], [-.13, .05], [-.12, .055], [-.02, .055], [0, .05]], .5, 0, 16, 1, -.1); k.box(BLUED, -.1, .59, 0, .1, .09, .1, .02);
      for (const x of [-.3, .1]) { k.box(BLUED, x, .36, 0, .1, .16, .1, .012); k.lathe(BLUED, [[x - .05, .062], [x - .05, .08], [x + .05, .08], [x + .05, .062]], .5); } k.rail(-.46, .28, .28);
      k.poly(POLY, [[.02, -.06], [.3, -.06], [.32, -.32, .03], [.03, -.34, .03]], .12, .02); k.guard(-.42, -.14, -.07, .17); k.lathe(STEEL, [[0, .024], [.15, .024], [.16, .02], [.21, .045], [.25, .045], [.28, 0]], .15, .05, 12, 1, -.5); k.box(HOLE, -.1, .21, .05, .3, .07, .08, .004); k.pin(STEEL, .5, .02, .022, .21); k.pin(STEEL, -.28, .02, .022, .21); for (const z of [-.06, .06]) k.box(BLUED, 1.12, .03, z, .5, .035, .035, .008, .02);
    }),
    shotgun: K(k => {
      k.poly(PAINT, [[-.72, .0, .04], [.3, .0, .03], [.32, .32], [-.55, .34, .08], [-.74, .22, .05]], .19, .035); k.bar(BLUED, .3, 1.62, .056, .26); k.bar(HOLE, 1.615, 1.625, .042, .26); k.bar(BLUED, .3, 1.42, .05, .12); k.bar(STEEL, 1.41, 1.45, .052, .12); k.box(BLUED, 1.36, .19, 0, .05, .24, .13, .015); k.box(BLUED, .95, .325, 0, 1.25, .02, .04, .004); k.pin(BRASS, 1.56, .335, .016, .03);
      k.poly(PAINT, [[.5, .03, .03], [1.06, .03, .05], [1.06, .18, .03], [.5, .18, .03]], .19, .05); for (let i = 0; i < 8; i++) k.box(HOLE, .57 + i * .062, .1, 0, .016, .13, .194, .004);
      k.poly(PAINT, [[-.7, .22], [-.7, .02], [-.82, -.02, .1], [-1.0, -.16, .1], [-1.7, -.36, .04], [-1.72, .0, .04], [-1.1, .1, .2], [-.86, .2, .1]], .16, .045); k.poly(RUBBER, [[-1.7, -.37], [-1.79, -.36, .02], [-1.8, .0, .03], [-1.71, .01]], .15, .02);
      k.guard(-.5, -.14, .02, .2); k.box(HOLE, -.08, .22, .055, .36, .1, .09, .006); k.pin(STEEL, -.42, .08, .02, .2); k.pin(STEEL, -.05, .06, .02, .2); for (let i = 0; i < 4; i++) { k.bar(PAINT, -.5 + i * .19, -.36 + i * .19, .036, .12, .125); k.bar(BRASS, -.36 + i * .19, -.32 + i * .19, .038, .12, .125); } k.rail(-.5, .2, .345, .08);
    }),
    knife: K(k => {
      k.poly(PAINT, [[-.12, -.0], [.92, .0, .1], [1.3, .1, .2], [1.72, .33], [1.3, .29, .1], [1.1, .24, .05], [-.12, .25]], .07, .06, 0, .03); k.poly(STEEL, [[-.12, .02], [.9, .02], [.9, .035], [-.12, .035]], .055, .004); k.poly(HOLE, [[.1, .165], [.86, .165, .02], [.86, .195, .02], [.1, .195]], .073, .003); for (let i = 0; i < 6; i++) k.box(HOLE, .12 + i * .075, .243, 0, .03, .035, .06, .003, .3);
      k.poly(STEEL, [[-.22, -.16, .03], [-.12, -.16, .03], [-.1, .1], [-.12, .4, .04], [-.22, .4, .04], [-.2, .1]], .15, .025); k.poly(POLY, [[-.2, .02], [-.2, .24, .03], [-.6, .27, .15], [-1.12, .23, .04], [-1.12, .02, .04], [-.7, -.02, .1], [-.45, .03, .1]], .16, .05); for (let i = 0; i < 7; i++) k.box(HOLE, -.32 - i * .11, .13, 0, .02, .28, .13, .004); k.poly(STEEL, [[-1.1, .0, .03], [-1.24, -.01, .04], [-1.24, .24, .04], [-1.1, .25, .03]], .17, .03); for (const x of [-.32, -1.0]) k.pin(BRASS, x, .13, .03, .17);
    }),
    handcannon: K(k => {
      k.poly(PAINT, [[-.66, .14], [.98, .14], [.98, .32], [.9, .47, .03], [-.6, .47, .04], [-.66, .4]], .25, .05); k.poly(PAINT, [[-.62, .15], [.8, .15], [.78, .02, .04], [.2, .0], [-.2, -.02], [-.66, .02, .05]], .2, .025); k.poly(PAINT, [[.05, .46], [.95, .46], [.93, .52, .02], [.05, .52]], .1, .02);
      k.poly(RUBBER, [[-.58, .02], [-.18, .0], [-.24, -.14, .05], [-.32, -.68, .05], [-.72, -.64, .06], [-.62, -.3, .1]], .23, .05); k.pin(STEEL, -.46, -.3, .04, .24); for (let i = 0; i < 8; i++) k.box(HOLE, -.6 + i * .036, .3, 0, .014, .24, .255, .003); k.box(BLUED, .05, .39, .035, .36, .12, .2, .01); k.bar(HOLE, .97, .985, .06, .32); k.guard(-.2, .22, .0, .26); k.box(BLUED, -.56, .5, 0, .08, .07, .15, .012); k.box(BLUED, .88, .55, 0, .07, .06, .04, .008); k.box(STEEL, -.5, .2, 0, .14, .05, .27, .012, .3); k.pin(STEEL, .12, .08, .022, .21);
    }),
    carbine: K(k => {
      k.poly(PAINT, [[-.62, .1], [.42, .1], [.42, .36, .02], [-.58, .36, .03], [-.62, .3]], .17, .025); k.poly(PAINT, [[-.62, .11], [.4, .11], [.4, -.12, .02], [.12, -.14, .02], [.08, -.04, .03], [-.24, -.04], [-.6, .02, .04]], .15, .02);
      k.poly(PAINT, [[.42, .09, .03], [1.24, .09, .03], [1.24, .35, .03], [.42, .35]], .2, .055); for (let i = 0; i < 6; i++) k.poly(HOLE, [[.5 + i * .12, .19, .02], [.585 + i * .12, .19, .02], [.585 + i * .12, .25, .02], [.5 + i * .12, .25, .02]], .204, .004); k.rail(-.56, 1.22, .365, .1); k.bar(BLUED, 1.2, 1.7, .034, .22); k.lathe(BLUED, [[1.66, 0], [1.66, .05], [1.68, .056], [1.88, .056], [1.9, .045], [1.9, 0]], .22); k.bar(HOLE, 1.895, 1.905, .028, .22); for (const x of [1.74, 1.81]) k.box(HOLE, x, .22, 0, .03, .05, .115, .004);
      k.mag(POLY, .26, -.1, .22, .62, .3, .11); k.guard(-.22, .1, -.03, .17); k.poly(POLY, [[-.42, .01], [-.22, -.03], [-.24, -.14, .04], [-.33, -.56, .04], [-.54, -.52, .05], [-.46, -.25, .05]], .13, .03);
      k.bar(BLUED, -1.2, -.6, .05, .23); k.poly(POLY, [[-.9, .3, .03], [-1.6, .32, .04], [-1.62, -.22, .04], [-1.52, -.24, .04], [-1.3, .02, .1], [-.92, .12, .04]], .13, .035); k.poly(RUBBER, [[-1.6, -.23], [-1.66, -.22], [-1.66, .32], [-1.6, .33]], .12, .012);
      k.box(BLUED, .06, .25, .05, .3, .1, .08, .006); k.pin(STEEL, -.5, .06, .02, .16); k.pin(STEEL, .34, .04, .02, .16); /* sight */ k.box(BLUED, -.02, .43, 0, .3, .05, .1, .012); k.lathe(BLUED, [[-.2, .062], [-.2, .085], [-.18, .092], [.14, .092], [.16, .085], [.16, .066]], .53, 0, 22); k.lathe(GLASS, [[.14, .08], [.145, 0]], .53, 0, 20); k.lathe(GLASS, [[-.18, 0], [-.18, .08]], .53, 0, 20);
    }),
    karambit: K(k => {
      const up = [], lo = []; for (let i = 0; i <= 12; i++) { const t = i / 12, a = 1.62 - t * 1.75, r = .92, w = .29 * Math.pow(1 - t, .62); up.push([.02 + Math.cos(a) * (r + w * .5), -.62 + Math.sin(a) * (r + w * .5)]); lo.unshift([.02 + Math.cos(a) * (r - w * .5), -.62 + Math.sin(a) * (r - w * .5)]); }
      k.poly(PAINT, [...up, ...lo.slice(1)], .07, .05, 0, .03); k.poly(STEEL, [[-.1, .08, .02], [.02, .08, .02], [.04, .5, .03], [-.1, .5, .03]], .13, .02);
      k.poly(POLY, [[-.06, .12], [-.06, .45, .04], [-.4, .42, .1], [-.75, .2, .15], [-.98, -.12, .05], [-.8, -.26, .05], [-.62, -.04, .06], [-.42, .02, .08], [-.3, .13, .06]], .15, .045); for (const [x, y] of [[-.2, .28], [-.48, .2], [-.76, -.04]]) k.pin(STEEL, x, y, .035, .165);
      for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, b = (i + 1) / 20 * TAU, c = [-.97, -.32]; k.poly(STEEL, [[c[0] + Math.cos(a) * .1, c[1] + Math.sin(a) * .1], [c[0] + Math.cos(a) * .19, c[1] + Math.sin(a) * .19], [c[0] + Math.cos(b) * .19, c[1] + Math.sin(b) * .19], [c[0] + Math.cos(b) * .1, c[1] + Math.sin(b) * .1]], .09, .001); }
    })
    ,
    revolver: K(k => {
      k.poly(PAINT, [[-.5, .02, .03], [.42, .02, .03], [.46, .12], [.46, .46, .03], [-.42, .47, .06], [-.56, .34, .08]], .16, .03); k.poly(PAINT, [[.42, .2], [1.3, .2, .03], [1.32, .3], [1.32, .44, .03], [.42, .46]], .15, .045); k.box(PAINT, .86, .475, 0, .84, .035, .07, .01);
      k.poly(BLUED, [[.42, .1, .02], [1.1, .1, .05], [1.12, .2], [.42, .22]], .12, .035); k.bar(HOLE, 1.31, 1.33, .055, .33); k.lathe(STEEL, [[-.2, 0], [-.2, .15], [-.17, .175], [.3, .175], [.36, .15], [.36, 0]], .27, 0, 24);
      for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; k.bar(HOLE, .02, .365, .036, .27 + Math.cos(a) * .16, Math.sin(a) * .16); k.bar(BRASS, -.215, -.19, .04, .27 + Math.cos(a) * .1, Math.sin(a) * .1); }
      k.poly(WOOD, [[-.48, .16, .04], [-.24, .06, .04], [-.28, -.14, .08], [-.4, -.56, .06], [-.76, -.5, .08], [-.68, -.22, .12], [-.6, .04, .08]], .19, .055); k.pin(BRASS, -.46, -.14, .04, .2); k.guard(-.26, .16, .03, .25); k.poly(STEEL, [[-.52, .36], [-.44, .4], [-.5, .56, .02], [-.66, .6, .02], [-.6, .52, .03]], .07, .012);
      k.poly(BLUED, [[1.14, .48], [1.28, .48], [1.26, .58, .02], [1.22, .58, .02]], .04, .008); k.box(BLUED, -.34, .49, 0, .1, .06, .11, .01); for (const [x, y] of [[.36, .08], [-.4, .3], [-.3, .1]]) k.pin(STEEL, x, y, .02, .17);
    }),
    /* flipped open: blade forward, the two handle halves apart behind it */
    butterfly: K(k => { flyBlade(k); flyHandle(k, .23, -.13); flyHandle(k, .04, .13); flyLatch(k); }),
    butterfly0: K(flyBlade), butterfly1: K(k => flyHandle(k, .04, .13)), butterfly2: K(k => { flyHandle(k, .23, -.13); flyLatch(k); }),
    bowie: K(k => {
      k.poly(PAINT, [[-.1, -.08], [.95, -.1, .3], [1.45, .02, .2], [1.78, .3], [1.5, .2, .15], [1.22, .22, .06], [1.12, .3, .04], [-.1, .3]], .08, .08, 0, .034); k.poly(STEEL, [[-.02, .27], [1.08, .27], [1.08, .3], [-.02, .3]], .084, .004); k.poly(HOLE, [[.05, .17], [.95, .17, .02], [.95, .21, .02], [.05, .21]], .083, .003);
      k.poly(BRASS, [[-.21, -.24, .05], [-.1, -.26, .05], [-.09, .1], [-.1, .46, .05], [-.21, .44, .05], [-.19, .1]], .17, .03); k.poly(WOOD, [[-.2, -.03], [-.2, .25], [-.5, .28, .15], [-.85, .23, .15], [-1.15, .29, .06], [-1.2, -.08, .06], [-.85, -.02, .15], [-.5, -.07, .15]], .18, .06);
      k.poly(BRASS, [[-1.14, -.09, .03], [-1.28, -.11, .05], [-1.28, .31, .05], [-1.14, .29, .03]], .19, .035); for (const x of [-.38, -.68, -.98]) k.pin(BRASS, x, .1, .032, .19); for (let i = 0; i < 4; i++) k.box(HOLE, .0 + i * .05, -.075, 0, .02, .03, .07, .003);
    }),
    dagger: K(k => {
      k.poly(PAINT, [[-.1, -.02], [1.05, .02, .3], [1.62, .15], [1.05, .28, .3], [-.1, .32]], .08, .13, 0, .036); k.poly(HOLE, [[.0, .13], [.98, .142, .01], [.98, .158, .01], [.0, .17]], .083, .004);
      k.poly(STEEL, [[-.2, -.24, .04], [-.02, -.3, .04], [-.08, -.1, .05], [-.08, .4, .05], [-.02, .6, .04], [-.2, .54, .04]], .14, .025); k.lathe(RUBBER, [[-.95, 0], [-.95, .1], [-.7, .125], [-.4, .11], [-.18, .1], [-.18, 0]], .15, 0, 20); for (let i = 0; i < 9; i++) k.bar(BLUED, -.9 + i * .078, -.87 + i * .078, .13, .15);
      k.lathe(STEEL, [[-1.14, 0], [-1.13, .07], [-1.06, .13], [-.98, .13], [-.94, .1], [-.94, 0]], .15, 0, 20);
    })
  };

  /* ---------- crate: base, lid (origin on the hinge), latch ---------- */
  const BH = .66, HZ = .52;
  const shellBox = (k, x, y, z, w, h, d, b) => k.box(SHELL, x, y, z, w, h, d, b);
  MODELS.crateBase = K(k => {
    shellBox(k, 0, .06, 0, 1.6, .1, 1.04, .03); for (const s of [1, -1]) { shellBox(k, 0, .36, s * .49, 1.6, .58, .07, .025); shellBox(k, s * .765, .36, 0, .07, .58, .94, .025); }
    for (const x of [-.62, -.31, 0, .31, .62]) for (const s of [1, -1]) if (x || s < 0) k.box(SHELL, x, .31, s * .528, .07, .44, .03, .012);
    for (const s of [1, -1]) { k.box(BLUED, 0, BH - .025, s * .5, 1.63, .06, .1, .012); k.box(BLUED, s * .78, BH - .025, 0, .1, .06, 1.02, .012); for (const q of [1, -1]) { k.box(BLUED, s * .755, .12, q * .47, .15, .22, .15, .02); k.box(BLUED, s * .755, .56, q * .47, .13, .16, .13, .018); k.pin(STEEL, s * .755, .12, .022, 1.1); k.box(RUBBER, s * .6, .01, q * .36, .2, .04, .16, .01); } }
    for (const s of [1, -1]) { k.box(BLUED, s * .815, .4, 0, .03, .12, .42, .01); k.box(RUBBER, s * .86, .36, 0, .035, .05, .32, .015); for (const q of [1, -1]) k.box(STEEL, s * .845, .38, q * .17, .05, .06, .04, .01); }
    for (const x of [-.46, .46]) k.box(BLUED, x, .5, .535, .2, .2, .03, .01);
    k.box(FOAM, 0, .36, 0, 1.46, .04, .92, .01); for (const s of [1, -1]) { k.box(FOAM, 0, .48, s * .425, 1.46, .26, .06, .02); k.box(FOAM, s * .7, .48, 0, .06, .26, .84, .02); } k.box(LIGHT, 0, .385, 0, 1.2, .02, .6, .005);
  });
  MODELS.crateLid = K(k => {
    shellBox(k, 0, .24, HZ, 1.6, .07, 1.04, .03); for (const s of [1, -1]) { shellBox(k, 0, .13, HZ + s * .49, 1.6, .24, .07, .025); shellBox(k, s * .765, .13, HZ, .07, .24, .94, .025); }
    for (const x of [-.62, -.31, .31, .62]) { k.box(SHELL, x, .285, HZ, .08, .04, .9, .014); k.box(SHELL, x, .14, HZ + .528, .07, .16, .03, .012); } k.box(FOAM, 0, .17, HZ, 1.46, .06, .9, .02);
    for (const s of [1, -1]) { k.box(BLUED, 0, .025, HZ + s * .5, 1.63, .05, .1, .012); k.box(BLUED, s * .78, .025, HZ, .1, .05, 1.02, .012); for (const q of [1, -1]) k.box(BLUED, s * .755, .22, HZ + q * .47, .15, .14, .15, .02); k.lathe(STEEL, [[s * .45 - .14, 0], [s * .45 - .14, .035], [s * .45 + .14, .035], [s * .45 + .14, 0]], 0, -.05, 14); }
    for (const x of [-.46, .46]) k.box(BLUED, x, .08, HZ + .535, .2, .09, .03, .01);
  });
  /* closed crate for the background racks: far fewer triangles, one draw */
  MODELS.crateFar = K(k => {
    shellBox(k, 0, .33, 0, 1.58, .64, 1.02, .03); shellBox(k, 0, .8, 0, 1.58, .28, 1.02, .03); k.box(BLUED, 0, .66, 0, 1.63, .1, 1.08, .012);
    for (const x of [-.62, -.31, .31, .62]) { k.box(SHELL, x, .31, .52, .07, .44, .04, .012); k.box(SHELL, x, .8, .52, .07, .16, .04, .012); } for (const x of [-.46, .46]) { k.box(BLUED, x, .5, .53, .2, .2, .04, .01); k.box(STEEL, x, .6, .56, .12, .24, .03, .01); }
    for (const s of [1, -1]) for (const y of [.1, .88]) k.box(BLUED, s * .755, y, .47, .15, .17, .15, .02);
  });
  MODELS.crateLatch = K(k => { k.poly(STEEL, [[-.065, -.17, .02], [.065, -.17, .02], [.055, .1, .02], [-.055, .1, .02]], .035, .01, .02); k.box(BLUED, 0, .08, .025, .16, .035, .05, .01); k.box(STEEL, 0, -.13, .045, .1, .03, .03, .008); });

  /* ---------- shader ---------- */
  const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 a; layout(location=3) in mat4 M; layout(location=7) in vec4 ia; layout(location=8) in vec4 ib; layout(location=9) in vec4 ic; layout(location=10) in vec4 ig; uniform mat4 VP, LVP; out vec3 wp, wn, op, on; out vec4 lp; flat out int mt; flat out vec4 qa, qb, qc, qg; out float ed;
void main(){ qa=ia; qb=ib; qc=ic; qg=ig; vec4 w=M*vec4(p,1.); wp=w.xyz; wn=mat3(M)*n; op=p; on=n; mt=int(a.x+.5); ed=a.y; lp=LVP*w; gl_Position=VP*w; }`;
  const FN = `#version 300 es
precision highp float; void main(){}`;
  const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
in vec3 wp, wn, op, on; in vec4 lp; flat in int mt; in float ed; out vec4 o;
uniform sampler2DShadow sh; uniform sampler2D dec; uniform vec3 eye, L; uniform float dim, useSh;
/* what differs from copy to copy: three colours, the light inside a crate, pattern, wear, glow, and whether it is a lid */
flat in vec4 qa, qb, qc, qg; vec3 A, B, C, glowc; float wear, em, crateLid; int pat;
/* gem facets: which flat cut a point is in (xy) and how near it is to the next one (z) */
vec3 facet(vec2 p){ vec2 i=floor(p), f=fract(p), id=vec2(0.); float a=9., b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), k=i+g, s=fract(sin(vec2(dot(k,vec2(127.1,311.7)),dot(k,vec2(269.5,183.3))))*43758.5453), d=g+s-f; float l=dot(d,d); if(l<a){ b=a; a=l; id=s; } else b=min(b,l); } return vec3(id,sqrt(b)-sqrt(a)); }
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
float fb(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*ns(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s/.9375; }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 env(vec3 r, float k){ float y=r.y; vec3 c=mix(vec3(.035,.032,.03),vec3(.2,.22,.25),smoothstep(-.5-k,.6+k,y)); float w=.04+k*.5;
 c+=vec3(1.9,1.85,1.75)*smoothstep(.62-w,.62+w,y)*smoothstep(.75+w,.45-w,abs(r.x+.15))*(1.-k*.55);
 c+=vec3(.5,.65,.9)*smoothstep(.13+w,.13-w,abs(r.x-.72))*smoothstep(.75+w,.4-w,abs(y))*(1.-k*.5);
 c+=vec3(.9,.6,.35)*smoothstep(.1+w,.1-w,abs(r.x+.8))*smoothstep(.6+w,.3-w,abs(y))*(1.-k*.5); return c; }
void paint(vec2 q, out vec3 c, out float me, out float ro){ me=.15; ro=.38; c=A;
 if(pat==0){ c=mix(A,B,smoothstep(.35,.7,fb(q*3.))*.35); ro=.5; }
 else if(pat==1){ float a=fb(q*2.6+3.), b=fb(q*2.6+19.), d=fb(q*3.4+41.); c=A; c=mix(c,B,smoothstep(.5,.515,a)); c=mix(c,C,smoothstep(.55,.565,b)); c=mix(c,A*.35,smoothstep(.6,.615,d)); ro=.55; }
 else if(pat==2){ vec2 g=floor(q*22.)/22.; float a=fb(g*3.+5.), b=fb(g*3.+23.); c=a>.52?B:A; c=b>.56?C:c; ro=.55; }
 else if(pat==3){ float t=clamp((q.x+.9)/2.+q.y*.35,0.,1.); c=t<.5?mix(C,B,smoothstep(0.,1.,t*2.)):mix(B,A,smoothstep(0.,1.,t*2.-1.)); me=.92; ro=.2; }
 else if(pat==4){ vec2 s=vec2(1.,1.732), p=q*11.; vec2 a=mod(p,s)-s*.5, b=mod(p-s*.5,s)-s*.5; vec2 g=dot(a,a)<dot(b,b)?a:b; vec2 id=p-g; g=abs(g); float d=max(dot(g,s*.5),g.x); float r=h1(id+.5); c=mix(mix(A,B,r*r),C,smoothstep(.42,.45,d)); me=.5; ro=.32; }
 else if(pat==5){ float a=fb(q*2.4+fb(q*3.)*1.6), b=fb(q*4.+31.); c=mix(A,B,smoothstep(.36,.62,a)); c=mix(c,C,smoothstep(.56,.72,b)); me=.95; ro=.24; }
 else if(pat==6){ float a=sin((q.y*1.2+q.x*.35+fb(q*2.2)*1.5)*46.)*.5+.5; c=mix(A,B,smoothstep(.3,.75,a)); c=mix(c,C,smoothstep(.62,.8,fb(q*1.7+9.))*.8); me=.85; ro=.26+.1*a; }
 else if(pat==7){ float a=sin(q.x*13.+fb(q*3.5)*7.+q.y*5.); float e=.25+.4*sin(q.y*9.+1.); c=mix(A,B,smoothstep(e-.05,e+.05,a)); c=mix(c,C,smoothstep(.12,.05,abs(a-e))*.8); me=.35; ro=.35; }
 else if(pat==8){ vec2 p=q*9., i=floor(p), f=fract(p); if(h1(i)>.5) f.x=1.-f.x; float d=min(abs(length(f)-.5),abs(length(f-1.)-.5)); c=mix(A,A*1.7,smoothstep(.62,.6,h1(i+3.))*.5); c=mix(c,B,smoothstep(.1,.06,d)); c=mix(c,C,smoothstep(.16,.13,length(fract(p+.5)-.5))*step(.55,h1(floor(p+.5)))); me=.4; ro=.3; }
 else if(pat==9){ vec2 p=q*vec2(8.,11.); float d=9., id=0.; for(int j=1;j>=-1;j--){ float r=floor(p.y)+float(j); vec2 g=vec2(fract(p.x+.5*mod(r,2.))-.5,p.y-r-.1); float l=length(g*vec2(1.,.8)); if(l<.62){ d=l; id=r; } } float t=clamp(q.x*.4+.5+(fb(q*2.)-.5)*.7,0.,1.); c=mix(A,B,t)*(.45+d*1.1); c=mix(c,C,smoothstep(.5,.56,d)); me=.7; ro=.27; }
 else if(pat==10){ c=A; float s=q.x+q.y*.7; float k=fract(s*.8+.12); c=mix(c,B,step(.56,k)*step(k,.8)); c=mix(c,C,step(.8,k)); c=mix(c,C,step(.84,fract(q.x*2.3))*step(q.y,.12)); float ln=min(abs(fract(q.x*2.5-q.y)-.5),abs(fract(q.y*5.+.2)-.5)); c=mix(C*.6,c,smoothstep(.015,.03,ln)); ro=.32; }
 else if(pat==11){ vec2 p=q*vec2(6.,8.); float d=9.; for(int j=1;j>=-1;j--){ float r=floor(p.y)+float(j); vec2 g=vec2(fract(p.x+.5*mod(r,2.))-.5,p.y-r); float l=length(g); if(l<.72&&g.y>-.2) d=l; } c=mix(A,A*1.9+.03,smoothstep(.07,.04,abs(fract(d*3.6)-.5)*.5)); float k=fb(q*vec2(2.2,3.4)+13.); c=mix(c,vec3(.9,.87,.8),smoothstep(.52,.53,k)); c=mix(c,B,smoothstep(.55,.56,fb(q*vec2(2.4,3.2)+15.)*smoothstep(.48,.55,k)+.02)); c=mix(c,C,smoothstep(.012,.0,abs(k-.52))); ro=.2; me=.25; }
 else if(pat==12){ vec3 f=facet(q*vec2(4.5,7.)); c=mix(C,A,.3+.7*f.x); c=mix(c,B,smoothstep(.72,1.,f.y)*.8); c=mix(B,c,smoothstep(.0,.07,f.z)); me=.3; ro=.07; }
 else if(pat==13){ float a=fb(q*1.7+fb(q*2.3+5.)*1.3), b=fb(q*2.1+27.); c=mix(A,B,smoothstep(.48,.8,a)); c=mix(c,C,smoothstep(.6,.84,b)*.8); vec2 p=q*19., i=floor(p); float s=h1(i+7.); vec2 k=vec2(h1(i+1.),h1(i+3.))*.5+.25; c+=vec3(1.,.96,.88)*step(.8,s)*smoothstep(.03+.16*fract(s*37.),.0,length(fract(p)-k)); me=.3; ro=.24; }
 else if(pat==14){ vec2 p=q*vec2(3.4,6.4); p.x+=.12*sin(q.y*5.); float d=9.; for(int j=1;j>=-1;j--){ float r=floor(p.y)+float(j); vec2 g=vec2(fract(p.x+.5*mod(r,2.))-.5,(p.y-r)*.62); float l=length(g); if(l<.56&&g.y>-.02) d=l; } float t=d*7.2; c=mix(B,A,smoothstep(.16,.24,abs(fract(t)-.5))); c=mix(c,A*.7,step(d,.12)); c=mix(c,C,smoothstep(.475,.49,d)*step(d,.57)); me=.25; ro=.28; }
 else if(pat==15){ vec2 p=q*4.2; p+=.35*vec2(ns(q*2.+3.),ns(q*2.+17.)); vec2 g=vec2(p.x-p.y*.577,p.y*1.155), i=floor(g), f=fract(g); float u=step(1.,f.x+f.y), k=h1(i+u*31.+2.), m=h1(i*1.7+u*13.+9.); c=mix(A,B,step(.5,k))*(.72+.5*m); c=mix(c,C,step(.86,h1(i+u*5.+41.))); float e=min(abs(f.x+f.y-1.),min(min(f.x,f.y),min(1.-f.x,1.-f.y))); c*=.55+.45*smoothstep(.0,.05,e); me=.3; ro=.3; }
 else if(pat==16){ float s=q.x+q.y*.45, z=fract(s*.62+.2); vec2 p=mat2(.8,.6,-.6,.8)*q*13., g=fract(p)-.5; float r=.72*smoothstep(.1,.85,z); c=mix(A,B,smoothstep(r+.05,r-.03,length(g))); c=mix(c,C,smoothstep(.0,.01,.075-abs(z-.93))); me=.35; ro=.28; }
}
void main(){ A=qa.rgb; B=qb.rgb; C=qc.rgb; glowc=qg.rgb; pat=int(qa.w+.5); wear=qb.w; em=qc.w; crateLid=qg.w; vec3 n=normalize(wn), v=normalize(eye-wp); vec2 q=abs(on.y)>.7?vec2(op.x,op.y+op.z):abs(on.x)>.7?vec2(op.x+op.z,op.y):op.xy; float g=fb(q*23.), g2=ns(q*90.); vec3 c; float me=0., ro=.5; vec3 add=vec3(0.);
 if(mt==0&&pat==12){ paint(q,c,me,ro); vec3 f=facet(q*vec2(4.5,7.)); n=normalize(n+vec3(f.xy-.5,0.)*.75); float nv0=max(dot(n,v),0.); add=c*(.1+.35*pow(nv0,3.)*f.y)+B*.25*pow(1.-nv0,3.); }
 else if(mt==0){ paint(q,c,me,ro); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.88)*.86; vec2 s1=mat2(.94,.34,-.34,.94)*q; float sc=ns(s1*vec2(5.,150.))*ns(q*4.+7.); float w=ed*(.35+wear*.8)*g+wear*(smoothstep(.45,.75,fb(q*5.+51.))*.55+smoothstep(.5,.62,sc)*.5); float b=smoothstep(.42,.5,w*(.7+g*.6)); c*=1.-wear*.35*fb(q*7.); c=mix(c,vec3(.42,.41,.4)*(.7+.4*g),b); me=mix(me,.95,b); ro=mix(ro+(g-.5)*.12+wear*.12,.36,b); }
 else if(mt==1){ c=vec3(.028,.029,.032)*(.8+.5*g2); ro=.62+.1*g; }
 else if(mt==2){ c=vec3(.05,.053,.06)*(.8+.4*g); me=.7; ro=.46+.14*g; float b=smoothstep(.55,.75,ed*(g+.15)); c=mix(c,vec3(.3),b*.6); }
 else if(mt==3){ c=vec3(.38,.38,.39)*(.8+.3*ns(q*vec2(9.,160.))); me=1.; ro=.28+.15*g; }
 else if(mt==4){ c=vec3(.2,.09,.035); ro=.45; }
 else if(mt==5){ c=vec3(.02)*(.7+.6*g2); ro=.85; }
 else if(mt==6){ c=vec3(.03,.05,.12); me=.6; ro=.04; add=vec3(.05,.03,.14)*pow(1.-max(dot(n,v),0.),2.); }
 else if(mt==7){ c=vec3(.75,.5,.2); me=1.; ro=.3; }
 else if(mt==8){ c=vec3(.006); ro=.9; }
 else if(mt==9){ c=mix(vec3(dot(A,vec3(.3,.59,.11))),A,.72)*(.6+.36*fb(q*3.)); ro=.58+.16*g; me=.1; if(pat>0){ vec3 pc; float x1, x2; paint(q*1.3,pc,x1,x2); c=mix(c,mix(vec3(dot(pc,vec3(.3,.59,.11))),pc,.85)*(.55+.4*fb(q*3.)),.85); } vec2 u=vec2(-1.); if(on.z>.9&&abs(op.x)<.3&&op.z>.5&&crateLid<.5) u=vec2(op.x/.6+.5,(op.y-.12)/.3); if(crateLid>.5&&on.y>.9&&abs(op.x)<.27) u=vec2(op.x/.54+.5,(1.02-op.z)/.27-.95);
  if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ vec4 t=texture(dec,vec2(u.x,1.-u.y)); c=mix(c,pat>0?vec3(.8,.76,.66):B,t.r*smoothstep(.25,.4,g+.12)); }
  float w=ed*(g+.12)+smoothstep(.6,.72,fb(q*6.+71.))*.35+smoothstep(.6,.7,ns(mat2(.8,.6,-.6,.8)*q*vec2(4.,120.))*ns(q*3.+2.))*.5; float b=smoothstep(.56,.66,w); c=mix(c,vec3(.3,.29,.28),b); me=mix(me,.9,b); c*=1.-.45*smoothstep(.3,-.02,op.y+(g-.5)*.2)*(1.-crateLid); }
 else if(mt==10){ c=vec3(.03)*(.7+.6*g2); ro=.95; add=glowc*.35*(1.-crateLid*.5); }
 else if(mt==12||mt==14){ /* gloves: the finish as dyed cloth or leather, with dark leather on the palm */ vec2 u=op.xy+op.z*vec2(.7,.35); paint(u*1.35,c,me,ro); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.92)*.92; float wv=sin(u.x*230.)*sin(u.y*230.); c*=.9+.1*wv+.18*(g-.5); c=mix(c,vec3(dot(c,vec3(.33)))*.8,wear*smoothstep(.45,.75,fb(u*6.+51.))); me*=.18; ro=.5+.18*g;
  if(mt==14){ float t=op.y*8.5+op.x*2.4+op.z*1.5+.35*sin(op.y*7.), f=fract(t); c*=mix(.38,1.,smoothstep(.0,.16,f))*(.94+.12*h1(vec2(floor(t),3.))); n=normalize(n+vec3(0.,(f-.55)*.55,0.)); c=mix(c,vec3(.022),smoothstep(.47,.53,ed)); }
  else { float k=smoothstep(.47,.53,ed), sm=abs(ed-.5); c*=1.-.55*smoothstep(.1,.02,sm); c=mix(c,(vec3(.016)+C*.028)*(.7+.6*fb(u*14.)),k); me*=1.-k; ro=mix(ro,.62,k); } }
 else if(mt==13){ c=mix(B,A,.12)*(.86+.2*g); ro=.42+.12*g; me=.12; }
 else { c=vec3(.03); add=glowc*2.2; }
 /* fine surface grain */ vec3 nn=normalize(n+(vec3(ns(q*70.),ns(q*70.+9.),ns(q*70.+21.))-.5)*(mt==1||mt==5?.16:.035)*ro*2.);
 float nl=max(dot(nn,L),0.), nv=max(dot(nn,v),.03); float lit=1.; vec3 s=lp.xyz*.5+.5; if(useSh>.5&&s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.){ lit=0.; float bi=.0014+.003*(1.-nl); for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) lit+=texture(sh,vec3(s.xy+vec2(i,j)*1.1/1536.,s.z-bi)); lit/=9.; }
 ro=clamp(ro,.05,1.); vec3 f0=mix(vec3(.04),c,me), h=normalize(L+v); float nh=max(dot(nn,h),0.), a2=ro*ro*ro*ro, d=nh*nh*(a2-1.)+1.; float D=a2/(3.14159*d*d), k=(ro+1.)*(ro+1.)/8., G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.); vec3 F=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.);
 vec3 dif=c*(1.-me); vec3 col=(dif/3.14159*(1.-F)+min(D*G,14.)*F)*nl*lit*vec3(3.5,3.3,3.)*.95; float fil=max(dot(nn,normalize(vec3(-.5,.25,.8))),0.); col+=dif*fil*vec3(.36,.42,.5);
 col+=dif*mix(vec3(.1,.09,.085),vec3(.36,.39,.43),nn.y*.5+.5); vec3 Fe=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.); col+=env(reflect(-v,nn),ro)*Fe*(1.-ro*.25)*1.25;
 col*=mix(.6,1.,dim)*1.35; col+=add+c*em*.5; col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14); o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),useSh>.5?clamp(dot(add,vec3(.5)),0.,1.):1.); }`;

  /* a rough copy of a model for things on show a few steps away: points that share a cell of a grid become one. Its name is the model's with a ~ */
  function rough(v, n = 34) {
    const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < v.length; i += 8) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], v[i + j]); hi[j] = Math.max(hi[j], v[i + j]); }
    const S = [(hi[0] - lo[0]) / n, (hi[0] - lo[0]) / n, (hi[2] - lo[2]) / 3], cells = new Map(), key = i => { let k = v[i + 6]; for (let j = 0; j < 3; j++) k = k * 64 + Math.min(63, Math.floor((v[i + j] - lo[j]) / S[j])); return k; }, o = [], had = new Set();
    for (let i = 0; i < v.length; i += 8) { const k = key(i), c = cells.get(k) || [0, 0, 0, 0]; for (let j = 0; j < 3; j++) c[j] += v[i + j]; c[3]++; cells.set(k, c); }
    for (let i = 0; i < v.length; i += 24) { const k = [key(i), key(i + 8), key(i + 16)]; if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue; const f = k.indexOf(Math.min(...k)), id = k[f] + ',' + k[(f + 1) % 3] + ',' + k[(f + 2) % 3]; if (had.has(id)) continue; had.add(id); k.forEach((q, t) => { const c = cells.get(q); o.push(c[0] / c[3], c[1] / c[3], c[2] / c[3], ...v.slice(i + t * 8 + 3, i + t * 8 + 8)); }); }
    return o;
  }

  let gl, main, shadow, tex, noSh, rows, fbo = null, fbW = 0, fbH = 0, list = [], sets = []; const mesh = {}, ID = Mat.trs(0, 0, 0);
  const bounds = {}; for (const k in MODELS) size(k); function size(k) { const v = MODELS[k], b = [9, 9, 9, -9, -9, -9]; for (let i = 0; i < v.length; i += 8) for (let j = 0; j < 3; j++) { b[j] = Math.min(b[j], v[i + j]); b[j + 3] = Math.max(b[j + 3], v[i + j]); } bounds[k] = b; }
  function decal() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '900 86px "Arial Black", Impact, sans-serif'; x.fillText('CLASH', 256, 74, 470); x.font = '700 34px "Courier New", monospace'; x.fillText('WEAPON CASE  CC-07', 256, 146, 470);
    x.save(); x.beginPath(); x.rect(20, 184, 472, 44); x.clip(); for (let i = -2; i < 14; i++) { x.beginPath(); x.moveTo(i * 44, 228); x.lineTo(i * 44 + 22, 228); x.lineTo(i * 44 + 66, 184); x.lineTo(i * 44 + 44, 184); x.fill(); } x.restore(); return c;
  }
  function add(k, v) { const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); [[3, 0], [3, 12], [2, 24]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); }); for (let i = 3; i < 11; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } return mesh[k] = { vao, n: v.length / 8 }; }
  function setup(g, prog) {
    gl = g; main = prog(VS, FS); shadow = prog(VS, FN); fbo = null; fbW = fbH = 0; list = []; sets = [];
    rows = gl.createBuffer(); for (const k in mesh) delete mesh[k]; for (const k in MODELS) add(k, MODELS[k]);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, decal()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    /* stand-in shadow map for icon renders: the sampler must always have a depth texture */
    noSh = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, noSh); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.bindVertexArray(null);
  }
  const ctx2 = document.createElement('canvas').getContext('2d'), lc = {};
  /* any CSS colour to linear rgb */
  const lin = c => { if (typeof c !== 'string') return c.map(v => Math.pow(v, 2.2)); if (lc[c]) return lc[c]; ctx2.fillStyle = '#000'; ctx2.fillStyle = c; return lc[c] = hexRGB(ctx2.fillStyle).map(v => Math.pow(v, 2.2)); };
  const K0 = [0, 0, 0];
  function put(name, M, a, b, c, pat = 0, wear = .12, em = 0, glowc = K0) { list.push({ name, M, a: lin(a), b: lin(b), c: lin(c), pat, wear, em, glowc }); }
  /* a thing to draw again and again: keep what row() gives and hand it to show(). flat: it throws no shadow. fine: false draws the rough copy */
  const row = (name, M, a, b, c, pat = 0, wear = .12, em = 0, glowc = K0) => ({ name, M, a: lin(a), b: lin(b), c: lin(c), pat, wear, em, glowc, flat: true, fine: true });
  const show = r => { list.push(r); };
  /* every copy of a model is drawn in one go: send() sorts the list by model, those with a shadow first */
  const FL = 32; let D = new Float32Array(FL * 32);
  function send(l) {
    const by = new Map(); for (const d of l) { const k = d.fine === false ? d.name + '~' : d.name; let q = by.get(k); if (!q) by.set(k, q = [[], []]); q[d.flat ? 1 : 0].push(d); }
    if (D.length < l.length * FL) D = new Float32Array(l.length * FL * 2); let i = 0; const out = [];
    for (const [k, [a, b]] of by) { const m = mesh[k] || add(k, MODELS[k] || rough(MODELS[k.slice(0, -1)])); out.push({ m, from: i, n: a.length + b.length, dark: a.length }); for (const q of [a, b]) for (const d of q) { const o = i++ * FL; D.set(d.M, o); D.set(d.a, o + 16); D[o + 19] = d.pat; D.set(d.b, o + 20); D[o + 23] = d.wear; D.set(d.c, o + 24); D[o + 27] = d.em; D.set(d.glowc, o + 28); D[o + 31] = d.name === 'crateLid' ? 1 : 0; } }
    gl.bindBuffer(gl.ARRAY_BUFFER, rows); gl.bufferData(gl.ARRAY_BUFFER, D.subarray(0, i * FL), gl.DYNAMIC_DRAW); return out;
  }
  function draws(l, dark) { gl.bindBuffer(gl.ARRAY_BUFFER, rows); for (const { m, from, n, dark: k } of l) { const c = dark ? k : n; if (!c) continue; gl.bindVertexArray(m.vao); for (let i = 0; i < 8; i++) gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, FL * 4, (from * FL + i * 4) * 4); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, c); } }
  function common(VP, LVP, eye, L, dim, shTex) { const u = main.u; gl.useProgram(main.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniformMatrix4fv(u.LVP, false, LVP); gl.uniform3fv(u.eye, eye); gl.uniform3fv(u.L, L); gl.uniform1f(u.dim, dim); gl.uniform1f(u.useSh, shTex ? 1 : 0); gl.uniform1i(u.sh, 0); gl.uniform1i(u.dec, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shTex || noSh); }
  const layer = {
    setup, shadow(LVP) { sets = list.length ? send(list) : []; if (!sets.length) return; gl.useProgram(shadow.p); gl.uniformMatrix4fv(shadow.u.VP, false, LVP); draws(sets, true); },
    main(o) { if (!sets.length) return; common(o.vp, o.LVP, o.eye, o.L, o.dim, o.shTex); draws(sets); }, clear() { list = []; sets = []; }
  };
  /* a model made in another file: its corners as numbers, see Kit */
  function model(name, v) { MODELS[name] = v; size(name); delete mesh[name]; }
  /* one gun rendered to a canvas, side on and slightly turned; cached */
  const shots = new Map();
  function shot(type, c1, c2, c3, pat, wear, asp) {
    const key = [type, c1, c2, c3, pat, wear, asp.toFixed(2)].join(); if (shots.has(key)) return shots.get(key); if (!gl || !Gfx.ok || gl.isContextLost()) return null;
    const W = 1024, H = Math.min(1024, Math.round(W / asp)); if (!fbo || fbH < H) {
      fbW = W; fbH = Math.max(H, 512); fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); const c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, fbW, fbH); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, fbW, fbH); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    }
    const b = bounds[type], cxm = (b[0] + b[3]) / 2, cym = (b[1] + b[4]) / 2, w = b[3] - b[0], h = b[4] - b[1], half = Math.max(w * .53, h * .54 * asp), VP = new Float32Array([1 / half, 0, 0, 0, 0, asp / half, 0, 0, 0, 0, -.1, 0, 0, 0, 0, 1]), M = Mat.mul(Mat.trs(0, 0, 0, 1, 1, 1, -.2, .16), Mat.trs(-cxm, -cym, 0));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    { const one = send([row(type, M, c1, c2, c3, pat, wear)]); common(VP, ID, [0, 0, 30], [.38, .74, .555], 1, null); draws(one); }
    const px = new Uint8ClampedArray(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px.buffer)); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null);
    const big = document.createElement('canvas'); big.width = W; big.height = H; big.getContext('2d').putImageData(new ImageData(px, W, H), 0, 0); const out = document.createElement('canvas'); out.width = W / 2; out.height = H >> 1; const x = out.getContext('2d'); x.imageSmoothingQuality = 'high'; x.translate(0, out.height); x.scale(1, -1); x.drawImage(big, 0, 0, W / 2, out.height);
    if (shots.size > 90) shots.delete(shots.keys().next().value); shots.set(key, out); return out;
  }
  return { Kit, CLOTH, PLATE, WRAP, model, layer, put, row, show, shot, lin, bounds, get ready() { return !!gl && Gfx.ok; }, BH, HZ };
})();
Gfx.layer(Armory.layer);

/* the first six keys are the ones the Spot the fake minigame picks from */
const GUNS = { pistol: 1, smg: 1, rifle: 1, sniper: 1, shotgun: 1, knife: 1, handcannon: 1, carbine: 1, karambit: 1, revolver: 1, butterfly: 1, bowie: 1, dagger: 1 };
function drawGun3D(type, c1, c2, x, y, z, s, ry, rx = 0, em = .12) {
  if (!Armory.ready) return; const f = FINISH[c1 + c2] || [4, '#15171b'];
  Armory.put(type, Mat.trs(x, y, z, s, s, s, ry, rx), c1, c2, f[1], f[0], .12, em * .25);
}
/* where the hands hold each of them, on the model: the middle of the handle, how far a blade is tipped up in the fist, how far the top of the handle
   leans to the muzzle, and for guns the other hand: its place, its pose (see hands.js) and how far it is turned */
const FLAT_HOLD = [.8, Math.PI / 2];
const GRIPS = {
  pistol: [-.43, -.2, 0, .13, [-.43, -.25, 'wrap', .13]], handcannon: [-.44, -.23, 0, .14, [-.44, -.28, 'wrap', .14]], revolver: [-.5, -.19, 0, .3, [-.5, -.24, 'wrap', .3]],
  smg: [-.27, -.23, 0, .24, [.6, .07, 'cup', .5]], rifle: [-.27, -.22, 0, .23, [.55, .03, 'cup', .5]], carbine: [-.36, -.23, 0, .2, [.55, .1, 'cup', .5]],
  shotgun: [-.76, .02, 0, .62, [.62, .03, 'cup', .5]], sniper: [-.76, -.27, 0, .28, [.5, -.04, 'cup', .5]],
  knife: [-.47, .13, ...FLAT_HOLD], karambit: [-.5, .15, .8, 1.05], butterfly: [-.44, .135, ...FLAT_HOLD], bowie: [-.5, .125, ...FLAT_HOLD], dagger: [-.44, .15, ...FLAT_HOLD]
};
/* a gun or knife in someone's hand. H: the hand as drawChar returns it with st.hold, or any matrix with +z where the barrel points */
function heldGun(type, c1, c2, H, s, em = .05) {
  if (!Armory.ready || !H) return; const f = FINISH[c1 + c2] || [4, '#15171b']; Armory.put(type, heldAt(type, H, s), c1, c2, f[1], f[0], .12, em);
}
/* the matrix it is drawn with there */
function heldAt(type, H, s) { const [x, y, up = 0] = GRIPS[type] || [0, 0]; return Mat.mul(Mat.mul(H, T(0, 0, 0, s, s, s, -Math.PI / 2, 0, up)), T(-x, -y, 0)); }
function drawGun2D(c, type, c1, c2, pat, w, h) {
  const f = FINISH[c1 + c2] || [4, '#15171b'], im = Armory.shot(type, c1, c2, f[1], f[0], .12, w / h); if (im) c.drawImage(im, -w * .455, -h * .455, w * .91, h * .91);
}
/* background crate, always shut */
function crateFar(X, Y, Z, col, sc = 1) { if (Armory.ready) Armory.put('crateFar', Mat.trs(X, Y, Z, sc, sc, sc), col, '#e6dfcc', '#000000', 0, .3); }
/* open 0..1: latches drop first, then the lid swings up. lit: colour of the light inside. kind: the row of CRATES, for its pattern */
function crate(X, Y, Z, col, open, sh, tm, sc = 1, lit = '#ffd9a0', kind = null) {
  if (!Armory.ready) return; const j = sh ? Math.sin(tm * 45 + X) * .035 * sh : 0, r = sh ? Math.sin(tm * 38 + X * 2) * .02 * sh : 0, R = Mat.trs(X + j * sc, Y, Z, sc, sc, sc, 0, 0, r), un = clamp(open * 5, 0, 1), k = clamp((open - .12) / .88, 0, 1), e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
  const g = Armory.lin(lit || '#ffd9a0').map(v => v * clamp(open * 2.5, 0, 1) * (1 + .12 * Math.sin(tm * 9))), P = (n, M) => Armory.put(n, Mat.mul(R, M), col, kind ? kind[3] : '#e6dfcc', kind ? kind[5] : '#000000', kind ? kind[4] : 0, .3, 0, g);
  P('crateBase', T(0, 0, 0)); P('crateLid', T(0, Armory.BH, -Armory.HZ, 1, 1, 1, 0, -1.95 * e * (k > 0 ? 1 : 0))); for (const s of [-.46, .46]) P('crateLatch', T(s, Armory.BH - .06, .55, 1, 1, 1, 0, un * 1.9));
}
