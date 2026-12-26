/* Crate Clash gloves: the models of the four kinds of gloves. Load after armory.js and before skins.js, which has their colours, names and prices.
   A model is a pair with the backs to the front, for crates, cases, stands and pictures. The gloves someone wears are drawn on their hands.
   Every glove is one smooth skin round a hand of capsules (surface nets), with hard parts from the armory's kit on top. Its corners say how much
   of the dark palm leather they show, so the border between the two is as smooth as the shape. */
'use strict';
const Gloves = (() => {
  const { min, max, hypot, abs, sin, cos } = Math, { Kit, CLOTH, PLATE, WRAP } = Armory;
  /* a hand seen from its back, fingers up, thumb on the left: bones as [x, y, z, radius] from the root to the tip. -z is the palm */
  const FINGERS = [[-.275, .53, .1], [-.095, .62, .104], [.085, .58, .1], [.255, .44, .088]].map(([x, l, r], i) => { const o = (i - 1.4) * .035; return [[x, .24, 0, r + .012], [x + o, .34 + l * .42, .012, r], [x + o * 1.9, .34 + l * .76, -.035, r * .95], [x + o * 2.4, .34 + l, -.115, r * .86]]; });
  const THUMB = [[-.2, -.24, -.03, .15], [-.43, -.02, -.07, .135], [-.55, .2, -.1, .118], [-.585, .36, -.14, .1]];
  /* the distance to a chain of round bones, each thinner at its end */
  function chain(l, x, y, z) {
    let d = 9; for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2], t = min(1, max(0, ((x - a[0]) * u + (y - a[1]) * v + (z - a[2]) * w) / (u * u + v * v + w * w))); d = min(d, hypot(x - a[0] - u * t, y - a[1] - v * t, z - a[2] - w * t) - a[3] - (b[3] - a[3]) * t); } return d;
  }
  const blend = (a, b, k) => { const h = max(0, k - abs(a - b)) / k; return min(a, b) - h * h * k / 4; };
  /* a box with round edges, r of them */
  const box = (x, y, z, w, h, d, r) => { const a = abs(x) - w + r, b = abs(y) - h + r, c = abs(z) - d + r; return min(max(a, b, c), 0) + hypot(max(a, 0), max(b, 0), max(c, 0)) - r; };
  /* cuff: how far down the glove goes. cut: 0 to 1, how much of each finger is covered */
  function hand({ cuff, flare = 0, cut = 1 }) {
    const F = FINGERS.map(l => cut === 1 ? l : l.slice(0, 2).concat([l[2].map((v, i) => i < 3 ? l[1][i] + (v - l[1][i]) * cut : v)])), T = cut === 1 ? THUMB : THUMB.slice(0, 3);
    return (x, y, z) => {
      const t = min(1, max(0, (y + .42) / .8)); let d = box(x + .01, y - .0, z + .01 - .03 * (1 - x * x * 4), .3 + .075 * t, .42, .15 - .015 * t, .13);
      for (const l of F) d = blend(d, chain(l, x, y, z), .07); d = blend(d, chain(T, x, y, z), .13);
      /* the wrist is an oval tube, wider at its open end */
      const k = max(0, -.5 - y) * flare, w = (hypot(x / 1.42, z + .01) - .172 - k); return blend(d, max(w, cuff - y, y + .2), .12);
    };
  }
  /* the skin of a shape between lo and hi, as corners [x, y, z, nx, ny, nz] in triples */
  function skin(f, lo, hi, s) {
    const n = lo.map((v, i) => Math.ceil((hi[i] - v) / s) + 1), [X, Y, Z] = n, D = new Float32Array(X * Y * Z), at = (i, j, k) => (k * Y + j) * X + i, V = new Map(), out = [];
    for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) D[at(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
    const vert = (i, j, k) => {
      const id = at(i, j, k); if (V.has(id)) return V.get(id); let c = 0; const p = [0, 0, 0];
      for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) { const u = [0, 0, 0]; u[(a + 1) % 3] = b & 1; u[(a + 2) % 3] = b >> 1; const e = [...u]; e[a] = 1; const q = D[at(i + u[0], j + u[1], k + u[2])], r = D[at(i + e[0], j + e[1], k + e[2])]; if (q < 0 === r < 0) continue; const t = q / (q - r); c++; for (let m = 0; m < 3; m++) p[m] += u[m] + (e[m] - u[m]) * t; }
      const P = [i, j, k].map((v, m) => lo[m] + (v + p[m] / c) * s), h = .012, g = [0, 1, 2].map(m => { const a = [...P], b = [...P]; a[m] += h; b[m] -= h; return f(...a) - f(...b); }), l = hypot(...g) || 1, v = [...P, ...g.map(q => q / l)]; V.set(id, v); return v;
    };
    for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) for (let a = 0; a < 3; a++) {
      const e = [i, j, k]; e[a]++; const q = D[at(i, j, k)] < 0, r = D[at(...e)] < 0; if (q === r) continue; const u = [0, 0, 0], w = [0, 0, 0]; u[(a + 1) % 3] = 1; w[(a + 2) % 3] = 1;
      const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([m, o]) => vert(i - u[0] * m - w[0] * o, j - u[1] * m - w[1] * o, k - u[2] * m - w[2] * o)), l = q ? c : c.reverse(); out.push(l[0], l[1], l[2], l[0], l[2], l[3]);
    } return out;
  }
  const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  /* where the palm leather is, 0 to 1, by place and by which way the surface faces */
  const palm = (x, y, z, nx, ny, nz) => smooth(.25, -.45, nz + .1 * nx), tips = (x, y, z, nx, ny, nz) => max(palm(x, y, z, nx, ny, nz), smooth(.66, .78, y + abs(x + .05) * .32));
  const KINDS = {
    /* padded knuckles and a strap round a long cuff */
    sportgloves: { m: CLOTH, cuff: -.86, flare: .12, dark: tips, extra(k) {
      FINGERS.forEach(([, b], i) => { const x = b[0] * .97; pad(k, PLATE, x, .27, .1, .165, .2, .062); pad(k, PLATE, x + (i - 1.4) * .02, .5 + [0, .02, .01, -.045][i], .07, .15, .15, .058); });
      ring(k, PLATE, -.66, .15, .015); k.box(5, .12, -.66, .222, .2, .19, .04, .012); k.box(PLATE, .12, -.66, .243, .13, .06, .02, .006);
    } },
    /* thin leather, short, with holes over the knuckles and a button */
    drivergloves: { m: CLOTH, cuff: -.56, dark: palm, extra(k) {
      FINGERS.forEach(([, b]) => { k.lathe(8, [[.1, 0], [.146, .042], [.15, .05], [.135, .058]], .27, 0, 14, 1, b[0] * .95); }); for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) k.lathe(8, [[.13, .017], [.157, .015], [.158, 0]], .1 - i * .075, 0, 8, 1, -.115 + j * .075 + i * .0375);
      k.poly(8, [[-.05, -.57], [.05, -.57], [.012, -.34, .02], [-.012, -.34, .02]], .37, .004); k.box(PLATE, .0, -.47, .19, .25, .1, .035, .012); k.lathe(7, [[.2, .036], [.222, .034], [.228, .024], [.224, 0]], -.47, 0, 14, 1, .075); ring(k, PLATE, -.55, .035, .012);
    } },
    /* strips of cloth round the hand, wrist and the first half of the fingers */
    handwraps: { m: WRAP, cuff: -.8, cut: .25, dark: () => 0, bare: 1, extra(k) { k.box(PLATE, .1, -.58, .195, .22, .1, .03, .01, -.28); } },
    /* hard shells over cloth */
    motogloves: { m: CLOTH, cuff: -.78, flare: .3, dark: (x, y, z, nx, ny, nz) => max(palm(x, y, z, nx, ny, nz), smooth(.2, .28, y) * smooth(-.36, -.3, x)), extra(k) {
      k.poly(0, [[-.36, .2, .05], [-.33, .36, .06], [.3, .35, .06], [.34, .19, .05], [.2, .14, .04], [-.02, .19, .05], [-.24, .13, .04]], .12, .035, .14); k.poly(0, [[-.18, -.3, .05], [-.25, .02, .06], [.0, .1, .06], [.24, .02, .06], [.17, -.3, .05]], .07, .025, .145);
      for (let i = 0; i < 3; i++) k.box(8, -.0, -.05 - i * .075, .178, .2 - i * .03, .025, .012, .004); FINGERS.forEach(([, b, c], i) => { const o = (i - 1.4) * .035; k.box(0, b[0] + o * .1, .5 + [0, .03, .015, -.05][i], .105, .125, .13, .05, .022, -o * 1.4); k.box(0, c[0] - o * .1, c[1] - .02, .05, .11, .11, .05, .02, -o * 1.4); });
      ring(k, 5, -.62, .1, .02); k.box(0, .02, -.62, .23, .2, .13, .035, .015); k.box(3, .15, -.62, .225, .04, .1, .04, .008);
    } }
  };
  /* a soft pad on the back of the hand, and a band round the wrist */
  function pad(k, m, x, y, z, w, h, d) { const N = 14, M = 5, P = (i, j) => { const a = i / N * TAU, b = j / M * Math.PI / 2, c = Math.sign(cos(a)) * abs(cos(a)) ** .6, s = Math.sign(sin(a)) * abs(sin(a)) ** .6, r = sin(b) ** .7; return [x + c * r * w / 2, y + s * r * h / 2, z + cos(b) ** .6 * d]; }, V = (p) => { const e = [(p[0] - x) / w * 2, (p[1] - y) / h * 2, (p[2] - z) / d], l = hypot(e[0], e[1], e[2]) || 1; return [e[0] / l, e[1] / l, e[2] / l]; }; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), e = P(i, j + 1); for (const q of j ? [a, e, c, a, c, b] : [a, e, c]) k.vert(q, V(q), m, 0); } }
  function ring(k, m, y, h, t) { const N = 28, r = t + .178, P = (i, v, o) => { const a = i / N * TAU; return [cos(a) * (r + o) * 1.42, y + v * h / 2, sin(a) * (r + o) - .01]; }, O = i => { const a = i / N * TAU, l = hypot(cos(a) / 1.42, sin(a)); return [cos(a) / 1.42 / l, 0, sin(a) / l]; }; for (let i = 0; i < N; i++) { const a = P(i, -1, 0), b = P(i, 1, 0), c = P(i + 1, 1, 0), d = P(i + 1, -1, 0), n = O(i), q = O(i + 1); for (const [p, e] of [[a, n], [b, n], [c, q], [a, n], [c, q], [d, q]]) k.vert(p, e, m, 0); for (const v of [1, -1]) { const e = P(i, v, 0), f = P(i + 1, v, 0), g = P(i + 1, v, -t * 2.2), w = P(i, v, -t * 2.2); for (const p of v > 0 ? [e, w, g, e, g, f] : [e, g, w, e, f, g]) k.vert(p, [0, v, 0], m, .5); } } }
  const LO = [-.8, -1, -.36], HI = [.56, 1.1, .3], STEP = .044;
  /* one glove in the armory's corners: x y z, normal, material, edge */
  function one(id) {
    const K = KINDS[id], k = new Kit(), f = hand(K); for (const v of skin(f, LO, HI, STEP)) k.v.push(...v, K.m, K.dark(...v));
    if (K.bare) { const g = hand({ cuff: -.3 }), l = skin((x, y, z) => max(g(x, y, z) + .02, .34 - y - max(0, -.3 - x) * 1.6), LO, HI, STEP); for (const v of l) k.v.push(...v, 1, 0); }
    K.extra(k); return k.v;
  }
  /* the pair: the left one is the right one in a mirror, so its triangles turn round */
  function pair(v) {
    const o = [], a = -.1, c = cos(a), s = sin(a); for (let t = 0; t < v.length; t += 24) for (const [side, ord] of [[1, [0, 1, 2]], [-1, [0, 2, 1]]]) for (const i of ord) { const q = t + i * 8, x = v[q], y = v[q + 1], nx = v[q + 3], ny = v[q + 4]; o.push(side * (x * c - y * s + .74), x * s + y * c, v[q + 2], side * (nx * c - ny * s), nx * s + ny * c, v[q + 5], v[q + 6], v[q + 7]); } return o;
  }
  for (const id in KINDS) Armory.model(id, pair(one(id)));
  return { KINDS };
})();
