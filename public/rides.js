/* Crate Clash rides: skateboards, motorcycles, cars, mounts and dragons for the central hub. Load after items.js.
   Every model stands on y = 0, faces +z and is drawn from the shapes in gfx.js. Makers and models are invented. */
'use strict';
Items.group({ id: 'ride', name: 'Rides', use: 'Pick this ride', off: 'Put away' });

/* ---------- skateboards ---------- */
Items.type('board', { group: 'ride', view: { r: .8, y: .1, turn: 1.1 }, ride: { speed: 8.5, accel: 2.4, turn: 4.2, grip: 6, hop: 8.6, r: .6, cam: [.4, 0], seat: [0, .19, 0, .92, 1.25, 0], lean: .22 }, draw(P, d, tm, st) {
  const [deck, art, wheel] = d.c, r = (st.dist || 0) / .07; let lift = 0;
  if (d.hover) { lift = .12 + Math.sin(tm * 3) * .02; for (const z of [-.42, .42]) P('cyl', 0, .1 + lift - .06, z, .2, .05, .2, 0, 0, 0, wheel, .9); }
  P('box', 0, .15 + lift, 0, .3, .035, .9, 0, 0, 0, deck); for (const s of [-1, 1]) { P('box', 0, .185 + lift, s * .54, .28, .035, .24, 0, -s * .32, 0, deck); P('cyl', 0, .215 + lift, s * .645, .28, .035, .16, 0, -s * .32, 0, deck); }
  P('box', 0, .171 + lift, 0, .27, .008, .88, 0, 0, 0, '#17181a');
  /* the picture is on top, where people in the hub can see it */
  if (d.art === 0) for (const z of [-.24, 0, .24]) P('box', 0, .177 + lift, z, .27, .008, .09, .5, 0, 0, art, .2);
  if (d.art === 1) { P('box', 0, .177 + lift, 0, .07, .008, .88, 0, 0, 0, art, .2); }
  if (d.art === 2) for (let i = 0; i < 7; i++) P('cone', (i % 2 ? 1 : -1) * .07, .176 + lift, -.36 + i * .12, .13, .012, .13, 0, 0, 0, art, .35);
  if (d.art === 3) for (let i = 0; i < 9; i++) P('box', 0, .177 + lift, -.4 + i * .1, .27, .008, .1, 0, 0, 0, d.fade[Math.min(d.fade.length - 1, i * d.fade.length / 9 | 0)], .35);
  if (d.art === 4) { P('ball', 0, .178 + lift, .05, .22, .012, .2, 0, 0, 0, art, .3); P('box', 0, .178 + lift, -.09, .12, .01, .12, 0, 0, 0, art, .3); for (const s of [-1, 1]) P('ball', s * .05, .186 + lift, .05, .055, .01, .06, 0, 0, 0, '#17181a'); }
  if (!d.hover) for (const z of [-.36, .36]) { P('box', 0, .12, z, .09, .05, .12, 0, 0, 0, '#8a9096'); P('cyl', 0, .08, z, .03, .28, .03, 0, 0, Math.PI / 2, '#8a9096'); for (const s of [-1, 1]) { P('cyl', s * .125, .07, z, .14, .07, .14, 0, r, Math.PI / 2, wheel); P('cyl', s * .125, .07, z, .05, .076, .05, 0, r, Math.PI / 2, '#d8dce0'); } }
  if (d.flame) for (let i = 0; i < 3; i++) P('cone', (i - 1) * .08, .2 + lift, -.74, .07, .2 + .07 * Math.sin(tm * 17 + i * 2), .07, 0, -Math.PI / 2, 0, i === 1 ? '#ffe070' : '#ff7a1c', .9);
} });
Items.addCase({ id: 'boards', name: 'Skateboard', group: 'ride', mul: .8, look: ['#3a3f46', '#f0a030', 10, '#e0481c'], blurb: 'Boards to skate around the central hub.', items: [
  ['board', 'Corner Store', 0, { c: ['#b08050', '#d04030', '#e8e4da'], art: 0 }], ['board', 'Plain Maple', 0, { c: ['#c89a62', '#8a5a30', '#d8c060'], art: 1 }], ['board', 'Wet Paint', 0, { c: ['#2f6fae', '#f0f0f0', '#f0f0f0'], art: 0 }],
  ['board', 'Shark Teeth', 1, { c: ['#4a5a68', '#f4f4f4', '#e04848'], art: 2 }], ['board', 'Green Machine', 1, { c: ['#2c8a3c', '#d8f060', '#202020'], art: 1 }],
  ['board', 'Bone Yard', 2, { c: ['#5a2a80', '#f0e8d8', '#70e060'], art: 4 }], ['board', 'Sunset Strip', 2, { c: ['#e8306a', '#ffc02a', '#ffffff'], art: 3, fade: ['#5a24a8', '#a02c90', '#e8306a', '#ff8a3c', '#ffd050'] }],
  ['board', 'Hellrider', 3, { c: ['#2a0c0c', '#ff5a1c', '#ff7a1c'], art: 4, flame: 1 }], ['board', 'Zero Gravity', 4, { c: ['#e8ecf0', '#40f0ff', '#40f0ff'], art: 3, fade: ['#40f0ff', '#5a90ff', '#b050ff', '#ff50c0'], hover: 1, ride: { speed: 11, grip: 3, seat: [0, .32, 0, .92, 1.25, 0] } }]
] });

const RideKit = (() => {
  /* a drawing helper whose origin sits at a joint of B */
  const at = (B, x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => { const M = Mat.mul(B, T(x, y, z, s, s, s, ry, rx, rz)), P = (m, a, b, c, d, e, f, p, q, r, col, em) => Gfx.draw(m, Mat.mul(M, T(a, b, c, d, e, f, p, q, r)), col, em); P.M = M; return P; };
  /* a flat sheet from an outline of [x, z], seen from both sides */
  const sheet = pts => { const o = [], c = pts[0]; for (let i = 1; i + 1 < pts.length; i++) for (const [s, l] of [[1, [c, pts[i + 1], pts[i]]], [-1, [c, pts[i], pts[i + 1]]]]) { const q = l.map(p => [p[0], 0, p[1]]), a = (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]); for (const p of a * s > 0 ? q : [q[0], q[2], q[1]]) o.push(...p, 0, s, 0); } return o; };
  /* a round bar between two points */
  const bar = (P, a, b, w, col, em, m = 'cyl') => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1e-6, rx = Math.acos(clamp(d[1] / l, -1, 1)), ry = Math.atan2(d[0], d[2]); P(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, l, w, ry, rx, 0, col, em); };
  return { at, sheet, bar };
})();

/* ---------- cars. Each style is a body and a cabin lofted along the car, with windows and panels cut from the same surfaces ---------- */
{
  const { at } = RideKit, X = Math.PI / 2;
  /* body, cabin, z of [rear glass, roof back, roof front, windscreen foot], wheel z back and front, wheel radius, half track */
  const STYLE = {
    sedan: { body: [[-2.16, .4, .74, .72, .45], [-2.05, .28, .86, .84, .4], [-1.3, .2, .9, .9, .36], [0, .2, .87, .9, .36], [1, .2, .84, .9, .36], [1.4, .21, .83, .91, .37], [1.9, .25, .72, .88, .4], [2.14, .33, .62, .78, .45]], cab: [[-1.62, .6, .86, .74, .4, .1], [-1.0, .6, 1.27, .8, .4, .22], [-.3, .6, 1.34, .82, .4, .24], [.25, .6, 1.31, .82, .4, .22], [1.05, .6, .84, .78, .4, .1]], g: [-1.55, -.98, .22, .98], ax: [-1.28, 1.36], r: .34, w: .84 },
    coupe: { body: [[-2.06, .42, .76, .74, .5], [-1.95, .28, .88, .86, .44], [-1.25, .19, .9, .94, .42], [-.2, .19, .82, .89, .42], [1.1, .19, .8, .93, .42], [1.42, .2, .81, .94, .42], [1.9, .23, .67, .9, .44], [2.16, .31, .56, .78, .5]], cab: [[-1.75, .55, .84, .7, .45, .15], [-.85, .55, 1.2, .78, .45, .28], [-.35, .55, 1.25, .8, .45, .3], [.1, .55, 1.22, .8, .45, .28], [1.0, .55, .78, .78, .45, .1]], g: [-1.6, -.72, .06, .92], ax: [-1.24, 1.34], r: .35, w: .87 },
    square: { body: [[-2.1, .36, .8, .8, .3], [-2.02, .27, .87, .86, .28], [-1.2, .2, .89, .88, .28], [0, .2, .87, .87, .28], [1.2, .2, .85, .88, .28], [1.5, .21, .84, .89, .28], [2.0, .25, .78, .87, .28], [2.1, .34, .7, .8, .3]], cab: [[-1.42, .6, .88, .72, .3, .06], [-1.0, .6, 1.3, .76, .3, .16], [-.3, .6, 1.35, .78, .3, .17], [.35, .6, 1.33, .78, .3, .17], [.95, .6, .86, .76, .3, .06]], g: [-1.36, -.97, .32, .9], ax: [-1.24, 1.3], r: .33, w: .82 },
    hatch: { body: [[-1.85, .36, .84, .76, .42], [-1.76, .26, .92, .84, .4], [-1.1, .2, .92, .87, .38], [0, .2, .88, .87, .38], [1, .2, .84, .87, .38], [1.3, .21, .82, .88, .38], [1.7, .25, .72, .85, .42], [1.9, .33, .6, .74, .46]], cab: [[-1.72, .6, .9, .7, .4, .1], [-1.38, .6, 1.3, .76, .4, .2], [-.5, .6, 1.38, .79, .4, .22], [.1, .6, 1.35, .79, .4, .2], [.92, .6, .84, .75, .4, .1]], g: [-1.68, -1.34, .06, .86], ax: [-1.12, 1.18], r: .32, w: .81 },
    kei: { body: [[-1.6, .3, .66, .68, .25], [-1.5, .24, .7, .72, .25], [0, .24, .72, .72, .25], [.5, .24, .84, .72, .25], [1.45, .24, .84, .72, .28], [1.6, .3, .78, .68, .3]], cab: [[.42, .5, 1.42, .67, .25, .08], [.7, .5, 1.5, .69, .25, .1], [1.05, .5, 1.47, .69, .25, .1], [1.52, .5, .92, .67, .25, .04]], g: [.421, .43, 1.02, 1.47], ax: [-1.0, 1.05], r: .27, w: .66 },
    low: { body: [[-2.1, .4, .8, .78, .5], [-1.95, .24, .92, .92, .46], [-1.2, .15, .9, 1.0, .46], [-.2, .15, .72, .92, .46], [1.1, .15, .74, .98, .46], [1.45, .15, .8, 1.0, .46], [1.95, .17, .56, .94, .5], [2.22, .22, .4, .78, .55]], cab: [[-1.85, .5, .86, .6, .55, .2], [-.9, .5, 1.08, .74, .5, .34], [-.3, .5, 1.12, .78, .5, .36], [.05, .5, 1.09, .78, .5, .34], [1.15, .5, .7, .74, .5, .1]], g: [-1.65, -.8, 0, 1.05], ax: [-1.22, 1.36], r: .37, w: .92 }
  };
  STYLE.open = { ...STYLE.coupe, open: 1 };
  for (const k in STYLE) {
    const s = STYLE[k], [a, b, c, d] = s.g, L = Gfx.loft, m = (n, v) => Gfx.mesh('car.' + k + '.' + n, v), mid = (b + c) / 2 - .02, e = .008, lo = s.body[0][0], hi = s.body[s.body.length - 1][0];
    m('body', L(s.body)); m('low', L(s.body, [-64, -.7, lo + .02, hi - .02, .01], true)); m('stripe', L(s.body, [79, 101, lo + .05, hi - .05, .012]));
    if (s.open) continue; m('cab', L(s.cab)); m('front', L(s.cab, [54, 126, c + .06, d - .04, e])); if (b - a > .1) m('rear', L(s.cab, [56, 124, a + .06, b - .05, e])); else m('rear', []);
    const q = k === 'kei' ? [[.5, 1.2]] : [[a + (b - a) * .72, mid - .05], [mid + .03, c + (d - c) * .3]]; m('side', q.flatMap(([u, v]) => L(s.cab, [7, 33, u, v, e], true))); m('roofstripe', L(s.cab, [79, 101, b, c, .006]));
  }
  /* d: s style, c paint, rim, low (second paint), stripe, wing 0 none 1 lip 2 raised 3 tall, face 0 Bavarian style pair of grilles, 1 wide mouth, 2 pop-up lamps, 3 plain,
     tail 0 bars 1 four round 2 full width, scoop, vents, wide, glow under the car, bonnet (its own colour) */
  Items.type('car', { group: 'ride', view: { r: 2.05, y: .5, turn: .1 }, ride: { speed: 17, accel: 1.5, turn: 2.5, grip: 5, r: 1.6, cam: [4.2, .5], lean: -.05, drive: 1 }, draw(P, d, tm, st, B) {
    const s = STYLE[d.s], k = 'car.' + d.s + '.', lo = s.body[0][0], hi = s.body[s.body.length - 1][0], M = (n, c, e) => P(k + n, 0, 0, 0, 1, 1, 1, 0, 0, 0, c, e), glass = '#12181f', trim = '#15171a', lamp = '#fff6dc', red = '#ff2a22', brake = st.brake ? 1 : .55, nose = s.body[s.body.length - 2], back = s.body[1], G = (z, h) => { const l = s.body; let i = 0; while (i < l.length - 2 && z > l[i + 1][0]) i++; const t = clamp((z - l[i][0]) / (l[i + 1][0] - l[i][0]), 0, 1); return lerp(l[i][h], l[i + 1][h], t); };
    M('body', d.c, 0); if (d.low) M('low', d.low); if (d.stripe) { M('stripe', d.stripe); if (!s.open) M('roofstripe', d.stripe); }
    if (!s.open) { M('cab', d.roof || d.c); M('front', glass); M('rear', glass); M('side', glass); }
    else { P('box', 0, G(0, 2) - .01, -.3, 1.36, .05, 1.3, 0, 0, 0, trim); for (const x of [-.36, .36]) { P('rbox', x, .92, -.62, .46, .46, .16, 0, -.2, 0, d.seat || '#7a2a1c'); } P('box', 0, 1.0, .62, 1.3, .34, .03, 0, -.75, 0, '#27343e', .15); P('ring', .36, .98, .3, .36, .5, .36, 0, -1.1, 0, trim); P('rbox', 0, .9, -1.08, 1.3, .12, .36, 0, 0, 0, '#23262a'); }
    /* wheels, with the front pair steering */
    const wx = s.w + (d.wide ? .07 : 0), r = s.r; for (const [i, z] of s.ax.entries()) for (const x of [-1, 1]) {
      P('cyl', x * (wx - .05), r + .02, z, r * 2.34, .16, r * 2.34, 0, 0, X, '#08090a'); P('ring', x * (wx + .02), r + .02, z, r * 2.62, d.wide ? 1.6 : .7, r * 2.62, 0, 0, X, d.wide === 2 ? trim : d.c);
      const W = at(B, x * (wx + .02), r, z, i ? (st.steer || 0) * .5 : 0, (st.dist || 0) / r, 0); W('cyl', 0, 0, 0, r * 2, .24, r * 2, 0, 0, X, '#17181a'); W('cyl', x * .012, 0, 0, r * 1.5, .24, r * 1.5, 0, 0, X, '#2a2d31'); W('ring', x * .125, 0, 0, r * 1.56, .4, r * 1.56, 0, 0, X, d.rim); const n = d.spokes || 5; for (let j = 0; j < n; j++) { const a = j / n * TAU; W('box', x * .134, Math.cos(a) * r * .36, Math.sin(a) * r * .36, .03, r * .72, r * (n > 6 ? .1 : .19), 0, a, 0, d.rim); } W('cyl', x * .135, 0, 0, r * .3, .05, r * .3, 0, 0, X, d.rim);
    }
    /* face */
    const nz = hi - .05, nw = nose[3], ny = nose[2]; P('rbox', 0, nose[1] + .1, hi - .07, nw * 1.35, .15, .12, 0, 0, 0, trim); P('box', 0, nose[1] + .02, hi - .16, nw * 1.72, .03, .26, 0, 0, 0, trim);
    if (d.face === 2) for (const x of [-1, 1]) { P('rbox', x * nw * .66, ny + .06, nose[0] - .12, .34, .17, .24, 0, 0, 0, d.c); P('box', x * nw * .66, ny + .07, nose[0] + .003, .27, .11, .02, 0, 0, 0, lamp, .9); }
    else for (const x of [-1, 1]) { const hz = nose[0] + .15, hy = ny - .11; if (d.face === 0) { P('rbox', x * nw * .72, hy, hz - .03, .42, .13, .2, x * .32, 0, 0, trim); for (const u of [-.09, .09]) { P('cyl', x * nw * .72 + u, hy, hz + .07 - x * u * .32, .115, .03, .115, 0, X, 0, lamp, .95); P('ring', x * nw * .72 + u, hy, hz + .085 - x * u * .32, .15, .2, .15, 0, X, 0, '#bfe4ff', .7); } } else { P('rbox', x * nw * .74, hy, hz - .02, .36, d.s === 'low' ? .08 : .13, .22, x * .4, 0, -x * .1, '#dfe8ee', .5); P('box', x * nw * .74, hy, hz + .085, .24, .04, .03, x * .4, 0, -x * .1, lamp, 1); } }
    if (d.face === 0) for (const x of [-1, 1]) { P('rbox', x * .15, ny - .12, hi - .06, .25, d.big ? .34 : .19, .13, 0, 0, 0, '#c9ced3'); P('rbox', x * .15, ny - .12, hi - .035, .2, d.big ? .28 : .14, .12, 0, 0, 0, '#0b0c0d'); for (let i = -1; i <= 1; i++) P('box', x * .15 + i * .055, ny - .12, hi + .028, .012, d.big ? .25 : .11, .01, 0, 0, 0, '#8f959b'); }
    if (d.face === 1) { P('rbox', 0, ny - .2, hi - .05, nw * .95, .16, .1, 0, 0, 0, '#0b0c0d'); for (let i = 0; i < 3; i++) P('box', 0, ny - .25 + i * .045, hi + .002, nw * .85, .01, .02, 0, 0, 0, '#5b6066'); }
    if (d.bonnet) P(k + 'stripe', 0, .001, 0, 1.01, 1.001, 1, 0, 0, 0, d.bonnet);
    if (d.scoop) { P('rbox', 0, G(1.15, 2) + .035, 1.12, .5, .13, .44, 0, .06, 0, d.c); P('box', 0, G(1.15, 2) + .05, 1.335, .4, .06, .03, 0, 0, 0, '#08090a'); } if (d.vents) for (const x of [-.32, .32]) for (let i = 0; i < 3; i++) P('box', x, G(1.2, 2) + .002, 1.0 + i * .13, .3, .012, .05, 0, -.1, 0, '#0b0c0d');
    /* back */
    const tz = lo + .06, ty = back[2] - .16, tw = back[3]; P('rbox', 0, back[1] + .1, lo + .08, tw * 1.4, .15, .12, 0, 0, 0, trim); for (const x of [-1, 1]) for (const u of d.tail === 1 ? [.12, .24] : [.2]) P('cyl', x * tw * u * 2.6, back[1] + .07, lo + .03, .11, .14, .11, 0, X, 0, '#b8bdc2');
    /* white lamps in reverse */ if (st.back) for (const x of [-1, 1]) P('rbox', x * tw * .3, ty - .1, tz - .06, .16, .06, .04, 0, 0, 0, lamp, 1);
    if (d.tail === 1) for (const x of [-1, 1]) for (const u of [.4, .74]) { P('cyl', x * tw * u, ty, tz - .02, .18, .1, .18, 0, X, 0, red, brake); P('ring', x * tw * u, ty, tz - .07, .22, .4, .22, 0, X, 0, trim); } else if (d.tail === 2) { P('rbox', 0, ty + .02, tz - .02, tw * 1.7, .075, .08, 0, 0, 0, red, brake); } else for (const x of [-1, 1]) { P('rbox', x * tw * .68, ty, tz + .02, .42, .15, .14, -x * .2, 0, 0, '#5a0f0c'); P('box', x * tw * .68, ty + .02, tz - .055, .34, .03, .02, -x * .2, 0, 0, red, 1); P('box', x * tw * .84, ty - .03, tz - .04, .03, .11, .02, 0, 0, 0, red, 1); }
    P('box', 0, ty - .06, tz - .06, .36, .1, .02, 0, 0, 0, '#e8eaea'); for (const x of [-1, 1]) P('rbox', x * (s.w + .12), G(.6, 2) + .1, s.open ? .62 : s.g[3] - .3, .2, .12, .1, 0, 0, 0, d.c);
    const wz = lo + .26, wy = G(wz, 2); if (d.wing === 1) P('box', 0, wy + .03, lo + .14, tw * 1.7, .035, .16, 0, .25, 0, d.wc || d.c); if (d.wing > 1) { const h = d.wing === 3 ? .42 : .24; for (const x of [-1, 1]) { P('box', x * .5, wy + h / 2, wz, .04, h, .16, 0, .15, 0, d.wc || trim); P('box', x * .86, wy + h, wz - .02, .03, .18, .36, 0, 0, 0, d.wc || d.c); } P('box', 0, wy + h, wz - .02, 1.72, .035, .32, 0, .12, 0, d.wc || d.c); }
    if (d.s === 'kei') { for (const x of [-1, 1]) P('box', x * .69, .86, -.55, .05, .34, 1.9, 0, 0, 0, d.c); P('box', 0, .86, -1.5, 1.38, .34, .05, 0, 0, 0, d.c); P('box', 0, .73, -.55, 1.34, .02, 1.9, 0, 0, 0, trim); for (const [x, z] of [[-.3, -.2], [.3, -.6], [-.25, -1.05]]) { P('rbox', x, .92, z, .5, .36, .44, x, 0, 0, '#b08850'); P('box', x, 1.105, z, .1, .01, .44, x, 0, 0, '#e0c890'); } }
    if (d.glow) for (const x of [-1, 1]) { P('box', x * s.w * .86, .13, 0, .05, .03, 2.2, 0, 0, 0, d.glow, 1); if (!st.photo) Gfx.glow('beam', Mat.mul(B, T(0, .1, 0, 2.3, .2, 4.2)), d.glow, .12); }
    if (st.boost) for (const x of [-1, 1]) P('cone', x * tw * .5, back[1] + .07, lo - .14, .09, .26 + .1 * Math.sin(tm * 40 + x), .09, 0, -X, 0, '#7ab8ff', 1);
  } });
  Items.addCase({ id: 'bavarian', name: 'Bavarian', group: 'ride', mul: 1.7, look: ['#c8ced4', '#2a62c8', 10, '#d02c2c'], blurb: 'German sports cars to drive around the central hub. The makers are invented.', items: [
    ['car', 'Commuter Hatch', 0, { s: 'hatch', c: '#8f979e', rim: '#c8cdd2', face: 0, tail: 0 }], ['car', 'Grey Executive', 0, { s: 'sedan', c: '#4b535b', rim: '#c8cdd2', face: 0, tail: 0 }], ['car', 'Harvest Saloon', 0, { s: 'square', c: '#a8783c', rim: '#a9aeb3', spokes: 9, face: 0, tail: 0 }],
    ['car', 'Lake Cabrio', 1, { s: 'open', c: '#2a5ca8', rim: '#dfe3e6', face: 0, tail: 0, ride: { seat: [.36, .6, -.42, .72, 0, -.05] } }], ['car', 'Evergreen Six', 1, { s: 'coupe', c: '#1c4a38', rim: '#c89a50', spokes: 10, face: 0, tail: 0, wing: 1 }],
    ['car', 'Box Flare', 2, { s: 'square', c: '#c22a22', rim: '#e4e7ea', face: 0, tail: 0, wing: 2, wide: 1 }], ['car', 'Yellow Hornet', 2, { s: 'coupe', c: '#f0c414', roof: '#17191c', rim: '#1d1f22', spokes: 7, face: 0, big: 1, tail: 0, wing: 1, wc: '#17191c', vents: 1 }],
    ['car', 'Midnight Purple Saloon', 3, { s: 'sedan', c: '#4a1f8a', roof: '#141518', rim: '#c8a050', spokes: 10, face: 0, big: 1, tail: 2, wing: 1, wc: '#141518', wide: 1, vents: 1 }], ['car', 'Tricolour Racer', 3, { s: 'coupe', c: '#eceff1', rim: '#1d1f22', spokes: 6, face: 0, tail: 0, wing: 3, wc: '#17191c', stripe: '#2a62c8', low: '#c8282c', wide: 2, vents: 1 }],
    ['car', 'Future Vision', 4, { s: 'low', c: '#dfe6ea', roof: '#101418', low: '#101418', rim: '#40b8ff', spokes: 8, face: 0, tail: 2, wing: 1, glow: '#2a9cff' }]
  ] });
  Items.addCase({ id: 'jdm', name: 'JDM', group: 'ride', mul: 1.7, look: ['#e8e6e0', '#c81e2c', 7, '#1a1a1e'], blurb: 'Japanese street and drift cars to drive around the central hub. The makers are invented.', items: [
    ['car', 'Kei Hauler', 0, { s: 'kei', c: '#e4e6e4', rim: '#9aa0a5', spokes: 8, face: 3, tail: 0 }], ['car', 'Corner Shop Hatch', 0, { s: 'hatch', c: '#b8242c', rim: '#e4e7ea', spokes: 8, face: 1, tail: 0 }], ['car', 'Night Shift Taxi', 0, { s: 'square', c: '#1c5a4a', low: '#d8b030', rim: '#a9aeb3', spokes: 9, face: 1, tail: 0 }],
    ['car', 'Tofu Runner', 1, { s: 'square', c: '#f0f0ec', low: '#15171a', rim: '#1d1f22', spokes: 8, face: 2, tail: 0, wing: 1, wc: '#15171a' }], ['car', 'Rally Blue', 1, { s: 'sedan', c: '#1c4cc0', rim: '#d8a838', spokes: 10, face: 1, tail: 0, wing: 2, scoop: 1 }],
    ['car', 'Rotary Dream', 2, { s: 'coupe', c: '#e0a010', rim: '#e4e7ea', face: 2, tail: 2, wing: 1, vents: 1 }], ['car', 'Touge Ghost', 2, { s: 'coupe', c: '#e8ecee', rim: '#c89a50', spokes: 6, face: 1, tail: 1, wing: 2, bonnet: '#17191c', wide: 1 }],
    ['car', 'Bayshore Thunder', 3, { s: 'square', c: '#2456d8', rim: '#c8cdd2', spokes: 6, face: 1, tail: 1, wing: 3, stripe: '#e8ecee', wide: 1, vents: 1 }], ['car', 'Orange Hoop', 3, { s: 'coupe', c: '#f0641c', rim: '#dfe3e6', spokes: 5, face: 3, tail: 1, wing: 3, wide: 1, scoop: 1, low: '#2a3a8a' }],
    ['car', 'Neon Drifter', 4, { s: 'low', c: '#2a1040', roof: '#e838b0', rim: '#40f0ff', spokes: 6, face: 3, tail: 1, wing: 3, wc: '#e838b0', stripe: '#40f0ff', wide: 1, vents: 1, glow: '#e838ff' }]
  ] });
}

/* ---------- motorcycles ---------- */
{
  const { at, bar } = RideKit, X = Math.PI / 2, L = Gfx.loft;
  Gfx.mesh('moto.tank', L([[-.34, .74, .86, .1], [-.2, .72, .96, .15], [.1, .7, 1.04, .19], [.34, .72, .98, .15], [.44, .78, .9, .08]])); Gfx.mesh('moto.fair', L([[.1, .42, .8, .12, .7], [.4, .38, .95, .22, .7], [.68, .5, 1.08, .21, .75], [.92, .66, .98, .13, .8], [1.0, .74, .88, .05]])); Gfx.mesh('moto.tail', L([[-1.02, .98, 1.02, .04], [-.8, .88, 1.02, .1], [-.5, .78, .92, .14], [-.25, .72, .86, .13]])); Gfx.mesh('moto.shell', L([[-.78, .4, .7, .12], [-.6, .3, .82, .22], [-.1, .32, .78, .22], [.1, .28, .4, .2]])); Gfx.mesh('moto.shield', L([[.36, .3, .34, .24], [.44, .3, 1.02, .24, .5, .35], [.52, .32, 1.1, .2, .5, .35], [.58, .6, .9, .08]]));
  Items.type('moto', { group: 'ride', view: { r: 1.3, y: .6, turn: -.55 }, ride: { speed: 15, accel: 1.8, turn: 3.1, grip: 7, hop: 7, r: .95, cam: [2.2, .3], seat: [0, .84, -.36, .82, 0, .1], lean: .5 }, draw(P, d, tm, st, B) {
    const c = d.c, dark = '#17181b', met = d.metal || '#9aa1a8', roll = st.dist || 0, sc = d.s === 'scooter', cr = d.s === 'cruiser', dirt = d.s === 'dirt', cy = d.s === 'cyber', zb = cr ? -.82 : sc ? -.62 : -.74, zf = cr ? 1.05 : sc ? .72 : .86, r = sc ? .24 : .34, top = [0, sc ? 1.0 : .95, zf - (cr ? .52 : sc ? .2 : .34)];
    const wheel = (z, y, w, turn) => { const W = at(B, 0, y, z, turn, roll / r, 0); W('ring', 0, 0, 0, r * 2, w, r * 2, 0, 0, X, dark); W('ring', 0, 0, 0, r * 1.72, w * .6, r * 1.72, 0, 0, X, d.glow || d.rim || met, d.glow ? .9 : 0); if (cy) W('cyl', 0, 0, 0, r * 1.5, .1, r * 1.5, 0, 0, X, '#23262b'); else for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; W('box', 0, Math.cos(a) * r * .4, Math.sin(a) * r * .4, .05, r * .8, .045, 0, a, 0, d.rim || met); } W('cyl', 0, 0, 0, r * .8, .13, r * .8, 0, 0, X, '#6c7278'); };
    wheel(zb, r, cr ? 1.9 : 1.6, 0); wheel(zf, r, cr ? 1.2 : 1.15, (st.steer || 0) * .45);
    for (const x of [-.11, .11]) { bar(P, [x, r, zf], [x * 1.1, top[1], top[2]], .05, met); if (!sc) bar(P, [x, r, zb], [x, .5, -.1], .06, d.frame || '#3a3e44'); }
    bar(P, [0, .5, -.2], [0, top[1] - .06, top[2]], .08, d.frame || '#3a3e44');
    if (sc) { P('moto.shell', 0, 0, 0, 1, 1, 1, 0, 0, 0, c); P('moto.shield', 0, 0, 0, 1, 1, 1, 0, 0, 0, c); P('rbox', 0, .29, .22, .4, .07, .5, 0, 0, 0, dark); P('rbox', 0, .84, -.36, .32, .1, .62, 0, 0, 0, d.seat || '#6a3a22'); P('rbox', 0, 1.05, .56, .22, .18, .18, 0, 0, 0, c); P('cyl', 0, 1.06, .66, .15, .03, .15, 0, X, 0, '#fff6dc', 1); P('rbox', 0, .52, .72, .2, .1, .4, 0, 0, 0, c); if (d.box) { P('rbox', 0, 1.02, -.78, .5, .42, .42, 0, 0, 0, d.box); P('box', 0, 1.02, -1.0, .3, .12, .01, 0, 0, 0, '#ffffff'); } }
    else {
      /* engine */ P('rbox', 0, .42, .05, .26, .3, .42, 0, 0, 0, '#4a4f55'); for (let i = 0; i < 4; i++) P('box', 0, .52 + i * .045, .16, .28, .018, .24, 0, -.3, 0, met); if (cr) for (const a of [-.4, .4]) { P('cyl', 0, .66, .05 + a * .4, .2, .3, .2, 0, a, 0, '#7d848b'); for (let i = 0; i < 4; i++) P('cyl', 0, .58 + i * .06, .05 + a * (.32 + i * .06), .27, .02, .27, 0, a, 0, met); }
      P('cyl', .15, .42, -.02, .22, .06, .22, 0, 0, X, met); if (!cy) for (const x of cr ? [.17, -.17] : [.17]) { bar(P, [x * .6, .34, .26], [x, .28, -.1], .07, met); bar(P, [x, .28, -.1], [x, cr ? .3 : .52, cr ? -1.0 : -.86], cr ? .1 : .13, met); P('cyl', x, cr ? .3 : .52, cr ? -1.0 : -.86, .08, .02, .08, 0, X, 0, '#0b0c0d'); }
      P('moto.tank', 0, cr ? -.04 : 0, 0, cr ? 1.15 : 1, 1, cr ? 1.05 : 1, 0, 0, 0, c); if (d.c2) P('box', 0, .9, .1, .385, .06, .4, 0, -.1, 0, d.c2, .2);
      if (cr) { P('rbox', 0, .74, -.42, .36, .1, .5, 0, 0, 0, d.seat || '#2a1a12'); P('rbox', 0, .8, -.8, .26, .1, .34, 0, .15, 0, d.seat || '#2a1a12'); P('ring', 0, r + .03, zb, .86, 2.4, .86, 0, 0, X, c); P('cyl', 0, .98, .62, .24, .16, .24, 0, X, 0, met); P('cyl', 0, .98, .71, .2, .02, .2, 0, X, 0, '#fff6dc', 1); for (const x of [-1, 1]) { bar(P, [x * .08, .98, top[2]], [x * .2, 1.24, top[2] - .04], .035, met); bar(P, [x * .2, 1.24, top[2] - .04], [x * .4, 1.2, top[2] - .24], .035, met); if (d.bags) P('rbox', x * .3, .55, -.86, .18, .34, .5, 0, 0, 0, d.seat || '#2a1a12'); } }
      else { P('moto.tail', 0, 0, 0, 1, 1, 1, 0, 0, 0, d.c2 || c); P('rbox', 0, .89, -.44, .24, .06, .4, 0, .12, 0, dark); for (const x of [-1, 1]) bar(P, [x * .06, dirt ? 1.08 : .98, top[2]], [x * .36, dirt ? 1.14 : .96, top[2] - .1], .035, dark); }
      if (dirt) { P('rbox', 0, .74, zf + .02, .2, .035, .6, 0, -.12, 0, c); P('rbox', 0, 1.02, zf - .16, .24, .28, .05, 0, -.4, 0, d.c2 || '#fff'); P('cyl', 0, 1.0, zf - .12, .12, .03, .12, 0, X - .4, 0, '#fff6dc', 1); } else if (!cr) { P('moto.fair', 0, 0, 0, 1, 1, 1, 0, 0, 0, c); P('box', 0, 1.12, .58, .28, .22, .02, 0, -.9, 0, '#26343f', .2); for (const x of [-1, 1]) P('box', x * .09, .86, .955, .1, .035, .03, x * .5, 0, x * .2, d.glow || '#fff6dc', 1); P('rbox', 0, r + .33, zf, .16, .04, .42, 0, 0, 0, c); }
      if (cy) { for (const x of [-1, 1]) P('box', x * .17, .66, -.1, .015, .03, .9, 0, .2, 0, d.glow, 1); if (!st.photo) Gfx.glow('beam', Mat.mul(B, T(0, .1, 0, .9, .2, 2.2)), d.glow, .15); }
    }
    P('box', 0, sc ? .7 : cr ? .78 : .95, sc ? -.79 : cr ? -.99 : -1.0, .14, .05, .03, 0, 0, 0, '#ff2a22', st.brake ? 1 : .6); if (d.flames) for (const x of [-1, 1]) for (let i = 0; i < 3; i++) P('cone', x * .195, .82 + i * .06, .08 - i * .1, .05, .3, .02, 0, -X - .1, 0, i % 2 ? '#ffd040' : '#ff7a1c', .4);
  } });
  Items.addCase({ id: 'motos', name: 'Motorcycle', group: 'ride', mul: 1.2, look: ['#24262a', '#f0641c', 7, '#ffd070'], blurb: 'Scooters and motorcycles for the central hub. The makers are invented.', items: [
    ['moto', 'Mint Scooter', 0, { s: 'scooter', c: '#8fd0b8', ride: { speed: 11 } }], ['moto', 'Pizza Run', 0, { s: 'scooter', c: '#c8282c', box: '#c8282c', seat: '#17181b', ride: { speed: 11 } }], ['moto', 'Mud Hopper', 0, { s: 'dirt', c: '#2f8a3c', c2: '#f0e040' }],
    ['moto', 'Desert Jumper', 1, { s: 'dirt', c: '#f07018', c2: '#f4f4f0', rim: '#2a62d8' }], ['moto', 'Black Cruiser', 1, { s: 'cruiser', c: '#1c1e22', bags: 1 }],
    ['moto', 'Crimson Sport', 2, { s: 'sport', c: '#c01c24', c2: '#f0f0ec', rim: '#d8a838' }], ['moto', 'Lime Racer', 2, { s: 'sport', c: '#5ac81c', c2: '#17181b' }],
    ['moto', 'Hellfire Chopper', 3, { s: 'cruiser', c: '#4a0c10', flames: 1, metal: '#d0b060', seat: '#17100c' }], ['moto', 'Blue Comet', 3, { s: 'sport', c: '#1c4ce0', c2: '#f0c020', rim: '#f0c020', flames: 1 }],
    ['moto', 'Light Runner', 4, { s: 'cyber', c: '#14161c', c2: '#1d2128', glow: '#30e8ff' }]
  ] });
}
