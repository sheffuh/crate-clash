/* Crate Clash beasts: dragons to fly and fantasy mounts to ride in the central hub. Load right after rides.js.
   Every model stands on y = 0, faces +z and is built from the shapes in gfx.js plus the few made here ('beast.*').
   Riding, sharing and the camera are in riding.js and garage.js. */
'use strict';
{
  const { at, sheet, bar } = RideKit, L = (st, patch, both, N = 20, W = 4) => Gfx.loft(st, patch, both, N, W), X = Math.PI / 2, M = (n, v) => Gfx.mesh('beast.' + n, v), sin = Math.sin, cos = Math.cos, BLACK = '#121014';

  /* ---------- shapes ---------- */
  /* a length of neck, tail or leg along +z, one wide at the start. Links overlap, so a chain of them reads as one body */
  const tube = e => [[-.2, -.16, .16, .16, 1], [-.1, -.38, .38, .38, 1], [0, -.5, .5, .5, 1], [1, -.5 * e, .5 * e, .5 * e, 1], [1.1, -.38 * e, .38 * e, .38 * e, 1], [1.2, -.16 * e, .16 * e, .16 * e, 1]];
  M('link', L(tube(.88), null, false, 12, 3)); M('under', L(tube(.88), [225, 315, 0, 1.08, .02], false, 12, 2)); M('limb', L(tube(.62), null, false, 10, 3)); M('horn', L([[0, -.5, .5, .5, 1], [.4, -.36, .4, .37, 1], [.8, -.1, .3, .16, 1], [1, .12, .16, .02, 1]], null, false, 8, 3));
  /* parts of a beast that never move against each other are drawn as one shape per colour. key names the group, f(I) draws it around the matrix I */
  const sets = new Map(), ONE = T(0, 0, 0, 1, 1, 1); function rigid(M, d, key, f) { if (!Gfx.ok) return; const k = d.key + '|' + key; let l = sets.get(k); if (!l) sets.set(k, l = Gfx.fuse(() => f(ONE))); for (const q of l) Gfx.draw(q.m, M, q.c, q.e); }
  const DRAKE = [[-1.2, -.14, .18, .15, 1], [-.8, -.32, .32, .34, .95], [-.2, -.42, .4, .45, .95], [.4, -.54, .44, .53, .95], [.85, -.4, .46, .4, .95], [1.2, -.08, .4, .22, 1]];
  M('drake', L(DRAKE)); M('belly', L(DRAKE, [222, 318, -1.0, 1.12, .014]));
  const HEAD = [[-.34, -.12, .2, .15, 1], [-.1, -.17, .3, .25, .85], [.12, -.12, .27, .23, .8], [.34, -.05, .15, .16, .75], [.62, -.04, .13, .15, .75], [.8, -.02, .07, .08, 1]];
  M('dragonhead', L(HEAD)); M('jaw', L([[-.16, -.08, .06, .16, .8], [.15, -.08, .04, .17, .75], [.5, -.06, .03, .13, .75], [.74, -.03, .02, .06, 1]]));
  /* wings: the arm, then the hand that hangs from its end. A mirrored shape would light up inside out, so each side has its own */
  const wing = (n, pts) => { M(n + 1, sheet(pts)); M(n + -1, sheet(pts.map(([x, z]) => [-x, z]))); };
  wing('skinA', [[0, 0], [1.5, .5], [1.5, -1.5], [.95, -1.15], [.4, -1.35], [0, -.95]]); wing('skinB', [[0, 0], [1.1, .22], [2.35, -.6], [1.7, -.85], [1.55, -1.75], [.85, -1.45], [0, -2]]);
  wing('tornA', [[0, 0], [1.5, .5], [1.5, -1.5], [1.15, -.8], [.9, -1.3], [.6, -.55], [.35, -1.2], [0, -.6]]); wing('tornB', [[0, 0], [1.1, .22], [2.35, -.6], [1.45, -.5], [1.6, -.95], [1.15, -.8], [1.55, -1.75], [.75, -1.0], [.5, -1.6], [.3, -1.05], [0, -2]]);
  const quills = (n, len, tip) => { const o = [[0, 0]]; o.push([n * .2, .12]); for (let i = n - 1; i >= 0; i--) { const l = lerp(len, tip, i / (n - 1)), x = i * .2, a = tip > len ? i / n * .42 : 0; o.push([x + .2 + a, .1 - l * .9], [x + .12 + a, .1 - l], [x + .02 + a * .7, .1 - l * .8]); } return o; };
  wing('quillA', quills(5, .95, 1.1)); wing('quillB', quills(7, 1.1, 1.75)); wing('downA', quills(5, .5, .56)); wing('downB', quills(7, .56, .7));
  /* bodies of the four-legged mounts, with their height already in them */
  const FRAME = {
    horse: [[-1.0, 1.2, 1.46, .13, 1], [-.78, 1.02, 1.62, .32, .95], [-.3, .98, 1.55, .35, .95], [.25, .95, 1.54, .35, .95], [.68, .98, 1.68, .31, .95], [.95, 1.2, 1.66, .17, 1]],
    wolf: [[-1.0, .98, 1.2, .12, 1], [-.75, .85, 1.36, .28, .95], [-.2, .86, 1.36, .29, .95], [.35, .72, 1.46, .37, .95], [.75, .76, 1.5, .36, .95], [1.0, 1.0, 1.44, .2, 1]],
    bear: [[-1.15, .85, 1.3, .2, 1], [-.85, .62, 1.62, .5, .9], [-.2, .58, 1.6, .56, .9], [.45, .6, 1.74, .56, .9], [.85, .72, 1.72, .46, .95], [1.1, .95, 1.5, .24, 1]],
    goat: [[-.9, 1.0, 1.26, .14, 1], [-.7, .82, 1.42, .33, .95], [-.1, .74, 1.4, .39, .9], [.45, .78, 1.46, .36, .9], [.75, .92, 1.44, .2, 1]]
  };
  for (const k in FRAME) M(k, L(FRAME[k]));
  M('horsehead', L([[-.2, -.14, .16, .11, 1], [0, -.17, .18, .14, .9], [.25, -.12, .13, .12, .85], [.52, -.1, .06, .09, .8], [.66, -.09, .03, .1, .85], [.74, -.05, .0, .05, 1]])); M('doghead', L([[-.28, -.16, .18, .16, 1], [-.05, -.2, .24, .24, .9], [.14, -.16, .17, .19, .9], [.26, -.12, .05, .11, .85], [.52, -.1, .02, .09, .8], [.6, -.06, .0, .05, 1]]));
  M('bearhead', L([[-.3, -.2, .22, .2, 1], [0, -.26, .3, .32, .9], [.2, -.2, .18, .23, .9], [.32, -.18, .03, .15, .85], [.52, -.15, .0, .12, .85], [.6, -.1, -.03, .06, 1]])); M('birdhead', L([[-.28, -.14, .16, .15, 1], [0, -.18, .22, .2, .95], [.2, -.12, .14, .14, 1], [.3, -.04, .06, .06, 1]])); M('beak', L([[.12, -.12, .1, .12, .9], [.3, -.1, .09, .09, .9], [.46, -.16, .02, .05, .9], [.52, -.22, -.08, .015, 1]]));
  M('dome', L([[-1.05, .5, .62, .3, 1], [-.85, .46, 1.12, .72, .9, .2], [-.3, .46, 1.46, .96, .85, .3], [.3, .46, 1.46, .96, .85, .3], [.85, .46, 1.12, .72, .9, .2], [1.05, .5, .62, .3, 1]])); M('slug', L([[-1.7, 0, .06, .08, .7], [-1.1, 0, .22, .3, .6, .3], [-.2, 0, .42, .42, .6, .3], [.7, 0, .42, .36, .6, .3], [1.05, 0, .5, .28, .7, .2], [1.3, .04, .4, .12, 1]]));

  /* ---------- movement ---------- */
  /* what a beast remembers from frame to frame, kept with the state riding.js gives every rider: ph the step, flap the wing beat, fly 0 on the ground to 1 in the air, go 0 to 1 */
  const mem = new WeakMap();
  function life(st, tm) {
    const v = Math.abs(st.v || 0); if (st.photo) return { ph: .8, flap: .9, fly: 0, go: 0, glide: 0, photo: 1 }; let q = mem.get(st); if (!q) mem.set(st, q = { ph: 0, flap: 0, fly: st.air ? 1 : 0, go: 0, glide: 0, tm, dist: st.dist || 0 });
    const dt = clamp(tm - q.tm, 0, .1), f = Math.min(1, dt * 6), cl = st.climb || 0; q.ph += ((st.dist || 0) - q.dist) / (1.7 + v * .19) * TAU; q.tm = tm; q.dist = st.dist || 0; q.fly += ((st.air ? 1 : 0) - q.fly) * f; q.go += (Math.min(1, v / 4) - q.go) * f;
    q.glide += ((st.air && (cl < -.15 || v > 9 && cl < .1 && sin(tm * .9) > -.2) ? 1 : 0) - q.glide) * f * .6; q.flap += dt * (cl > .15 ? 10 : st.boost ? 9 : 6.5); return q;
  }
  /* links one after another from the matrix C. bend(i) turns each one; each(C, i, w) adds spikes and so on. Returns the far end */
  function chain(C, n, w, k, len, bend, col, em, under, each) {
    for (let i = 0; i < n; i++) { const [ry, rx] = bend(i), W = w * k ** i; C = Mat.mul(C, T(0, 0, 0, 1, 1, 1, ry, rx)); if (col) { const S = Mat.mul(C, T(0, 0, 0, W, W, len)); Gfx.draw('beast.link', S, col, em); if (under) Gfx.draw('beast.under', S, under, em); } if (each) each(at(C, 0, 0, 0), i, W); C = Mat.mul(C, T(0, 0, len)); } return C;
  }
  const limb = (P, a, b, w, col, em, m = 'limb') => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1e-6; P('beast.' + m, ...a, w, w, l, Math.atan2(d[0], d[2]), -Math.asin(clamp(d[1] / l, -1, 1)), 0, col, em); };
  /* hip to foot with a knee that bends towards way (1 forward, -1 back). Returns the knee */
  function leg(P, hip, foot, l1, l2, way, w, col, col2, em) {
    const dx = foot[0] - hip[0], dy = foot[1] - hip[1], dz = foot[2] - hip[2], d = Math.min(Math.hypot(dy, dz), (l1 + l2) * .995) || .01, a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), t = Math.atan2(dz, -dy) + way * a, knee = [hip[0] + dx * .5, hip[1] - cos(t) * l1, hip[2] + sin(t) * l1];
    limb(P, hip, knee, w, col, em); limb(P, knee, foot, w * .62, col2 || col, em); return knee;
  }
  /* where a foot is in its step: how far forward and how high */
  const stride = (q, off, len, lift) => { const p = q.ph + off * TAU; return [sin(p) * len * q.go, Math.max(0, cos(p)) * lift * q.go]; };
  /* two wings at the shoulders. kind: skin, torn or quill. fold 0 spread to 1 put away */
  function wings(B, d, q, { x, y, z, size, kind, col, col2, bone, em = 0, still = 0 }) {
    const rest = 1 - q.fly, beat = q.photo ? .5 : sin(q.flap) * (1 - q.glide * .85), lag = q.photo ? .1 : sin(q.flap - .9) * (1 - q.glide * .85), feather = kind === 'quill', fold = q.photo ? .3 : rest;
    for (const s of [-1, 1]) {
      const A = at(B, s * x, y, z, s * lerp(-.05, .72, fold), 0, s * lerp(.12 + beat * .55, feather ? .75 : .95, fold), size), a = feather ? 1 : 1.5, H = at(A.M, s * a, 0, feather ? .1 : .5, s * lerp(.05, .72, fold), 0, s * lerp(-.1 + lag * .5, feather ? -.15 : -.3, fold));
      rigid(A.M, d, 'arm' + s, I => { const A = at(I, 0, 0, 0); A('beast.' + kind + 'A' + s, 0, 0, 0, 1, 1, 1, 0, 0, 0, col, em); if (feather) { for (const u of [1, -1]) A('beast.downA' + s, 0, u * .025, .02, 1, 1, 1, 0, 0, 0, col2, em); limb(A, [0, 0, .06], [s * a, 0, .1], .17, bone); } else limb(A, [0, 0, 0], [s * 1.5, 0, .5], .2, bone); });
      rigid(H.M, d, 'hand' + s, I => {
        const H = at(I, 0, 0, 0); H('beast.' + kind + 'B' + s, 0, 0, 0, 1, 1, 1, 0, 0, 0, col, em); if (feather) { for (const u of [1, -1]) H('beast.downB' + s, 0, u * .025, .02, 1, 1, 1, 0, 0, 0, col2, em); return limb(H, [0, 0, 0], [s * 1.35, 0, .06], .13, bone); }
        limb(H, [0, 0, 0], [s * 1.1, 0, .22], .13, bone); limb(H, [s * 1.1, 0, .22], [s * 2.35, 0, -.6], .08, bone); limb(H, [s * .1, 0, 0], [s * 1.55, 0, -1.75], .075, bone); limb(H, [0, 0, 0], [0, 0, -1.95], .075, bone); H('cone', s * 1.12, .04, .34, .08, .26, .08, 0, X, 0, col2 || bone);
      });
    }
  }
  function saddle(P, y, z, w, col, trim) { P('rbox', 0, y - .1, z, w * 2.06, .28, .62, 0, 0, 0, trim); P('rbox', 0, y + .02, z, .5, .12, .56, 0, 0, 0, col); P('rbox', 0, y + .11, z - .27, .46, .2, .1, 0, -.25, 0, col); P('cyl', 0, y + .13, z + .27, .09, .16, .09, 0, .2, 0, trim); for (const s of [-1, 1]) { P('box', s * (w + .02), y - .32, z + .04, .035, .4, .05, 0, 0, 0, '#2a1c14'); P('ring', s * (w + .04), y - .55, z + .04, .18, .4, .18, 0, X, X, '#b8bdc2'); } }
  /* breath, only while boosting. C is the mouth */
  function breath(C, col, col2, tm, st, size = 1) { if (!st.boost || st.photo) return; for (let i = 0; i < 8; i++) { const t = (tm * 2.2 + i / 8) % 1, w = (.14 + t * .85) * size; Gfx.glow('ball', Mat.mul(C, T(sin(i * 5 + tm * 9) * t * .22, sin(i * 3 + tm * 7) * t * .2, t * 3.4 * size, w, w, w * 1.5)), t < .4 ? col2 : col, (1 - t) * .8); } }
  const flames = (P, list, tm, a, b, still) => list.forEach(([x, y, z, w, h, rx = 0, rz = 0], i) => { const k = still ? 1 : .8 + .3 * sin(tm * 11 + i * 1.9); P('cone', x, y, z, w, h * k, w, 0, rx, rz, a, .85); P('cone', x, y - h * .1, z + .01, w * .55, h * .62 * k, w * 1.1, 0, rx, rz, b, 1); });
  const eyes = (H, x, y, z, w, col, slit) => { for (const s of [-1, 1]) { H('ball', s * x, y, z, w * .6, w, w, 0, 0, 0, col, 1); H('ball', s * (x + w * .2), y, z + w * .12, w * .3, w * (slit ? .85 : .5), w * (slit ? .28 : .5), 0, 0, 0, BLACK); } };

  /* ---------- dragons ----------
     d: c scales, b belly, w wing skin, h horns, e eyes, f breath [outer, inner], legs 4 or 2, heads, horns 0 swept 1 ram 2 crown, spikes 0 fins 1 crystals 2 none, seam glowing cracks, bone a skeleton, long the wingless serpent */
  function dragonHead(C, d, tm, st, size, q) {
    const H = at(C, 0, 0, 0, 0, 0, 0, size), open = st.boost && !st.photo ? .55 : .14 + (st.photo ? .12 : Math.max(0, sin(tm * 1.3) - .9) * 2), J = at(H.M, 0, -.1, .02, 0, open), h = d.h, em = d.em || 0;
    rigid(J.M, d, 'jaw', I => { const J = at(I, 0, 0, 0); J('beast.jaw', 0, 0, 0, 1, 1, 1, 0, 0, 0, d.bone ? d.c : d.b, em); if (!d.bone) J('rbox', 0, .025, .3, .13, .03, .5, 0, 0, 0, '#c2404a'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) J('cone', s * (.12 - i * .014), .05, .3 + i * .11, .03, .07, .03, 0, 0, 0, '#f4ead2'); });
    rigid(H.M, d, 'head', I => {
      const H = at(I, 0, 0, 0);
    H('beast.dragonhead', 0, 0, 0, 1, 1, 1, 0, 0, 0, d.c, em); 
      for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { H('cone', s * (.12 - i * .012), -.075, .36 + i * .11, .035, i ? .07 : .12, .035, 0, Math.PI, 0, '#f4ead2');  } H('ball', s * .06, .1, .69, .045, .04, .05, 0, 0, 0, d.f[0], .5); H('rbox', s * .17, .25, .14, .1, .07, .3, s * .2, .25, s * -.35, d.bone ? d.c : shade(d.c, -.3)); }
      if (d.bone) for (const s of [-1, 1]) H('ball', s * .19, .13, .14, .13, .17, .19, 0, 0, 0, BLACK); eyes(H, d.bone ? .23 : .195, .14, .19, d.bone ? .08 : .12, d.e, !d.bone);
      for (const s of [-1, 1]) {
        if (d.horns === 1) { let R = at(H.M, s * .17, .22, -.12, s * 2.2, -.5); for (let i = 0; i < 7; i++) { const w = .15 * (1 - i * .11); R('cyl', 0, 0, .06, w, .15, w, 0, X, 0, h, em); R = at(R.M, 0, 0, .12, 0, .62); } }
        else { H('beast.horn', s * .14, .2, -.14, .13, .13, .75, Math.PI - s * .35, -.45, 0, h, em); H('beast.horn', s * .2, .04, -.14, .09, .09, .42, Math.PI - s * .7, -.1, 0, h, em); if (d.horns === 2) { H('beast.horn', s * .09, .26, 0, .08, .08, .42, Math.PI - s * .2, -.95, 0, h, em); H('beast.horn', s * .2, -.06, -.05, .07, .07, .34, Math.PI - s * 1.0, .2, 0, h, em); } }
      }
    });
    for (const s of [-1, 1]) {
      if (d.long) { for (let i = 0; i < 2; i++) { let R = H.M, y = i ? -.02 : .06; R = Mat.mul(R, T(s * .1, y, .68, 1, 1, 1, s * (i ? 1.0 : .75), i ? .5 : -.5)); chain(R, 5, .035, .85, .2, j => [s * .42 + sin(tm * 2.4 - j * .8 + i) * .12, sin(tm * 3 - j + s) * .14], d.w); } }
    }
    breath(Mat.mul(H.M, T(0, 0, .8, 1, 1, 1, 0, .1)), ...d.f, tm, st);
  }
  function crest(d, tm) {
    if (d.spikes === 2) return null; return (S, i, w0) => { const w = Math.max(.06, Math.round(w0 / .06) * .06); rigid(S.M, d, 'spike' + Math.round(w * 100), I => { const S = at(I, 0, 0, 0), y = w * .46; if (d.spikes === 1) { S('cone', 0, y + .1, .16, .13, .36, .13, .4, -.35, 0, d.h, .55); S('cone', .07, y + .04, .05, .08, .22, .08, 0, -.3, -.4, d.h, .55); } else S('cone', 0, y + w * .2, .18, .05, w * .8 + .06, .24, 0, -.55, 0, d.h, d.em || 0); if (d.seam) S('box', 0, 0, .3, w * .96, w * .2, .03, 0, 0, 0, d.seam, 1); }); };
  }
  function serpent(P, d, tm, st, B, q) {
    /* one long wave with a steady place for the rider. a(i) goes from the neck to the tip of the tail */
    const N = 20, t = tm * 2.6, pt = i => { const z = 1.7 - i * .36, k = clamp(Math.abs(z) / 1.6 - .15, 0, 1); return [sin(z * 1.5 + t) * .42 * k * (z > 0 ? .5 : 1), 1.15 + sin(z * 1.25 + t * .8) * .3 * k + (z > .6 ? (z - .6) * .85 : 0), z]; }, w = i => .5 * (i < 3 ? .8 + i * .07 : 1) * (i > 8 ? Math.max(.14, 1 - (i - 8) * .075) : 1);
    for (let i = 0; i < N; i++) {
      const a = pt(i), b = pt(i + 1), e = b.map((v, j) => v - a[j]), l = Math.hypot(...e), ry = Math.atan2(e[0], e[2]), rx = -Math.asin(e[1] / l), S = at(B, ...a, ry, rx), W = w(i); S('beast.link', 0, 0, 0, W, W, l, 0, 0, 0, d.c); S('beast.under', 0, 0, 0, W, W, l, 0, 0, 0, d.b); if (i < 4 || i > 6) { const f = sin(tm * 6 - i * .7) * .16; S('cone', 0, W * .5 + .1, .16, .07, .34, .26, 0, .7 + f, 0, d.h, .3); } S('ring-', 0, 0, .02, W * 1.12, W * .5, W * 1.12, 0, X, 0, d.w, .1);
      if (i === 3 || i === 10) for (const s of [-1, 1]) { const f = [s * .55, a[1] - .62 - (st.photo ? 0 : sin(tm * 3 + s) * .06), a[2] - .1]; leg(P, [a[0] + s * W * .4, a[1] - .05, a[2]], f, .36, .36, 1, .22, d.c, d.b); for (let j = -1; j <= 1; j++) P('cone', f[0] + j * .06, f[1] - .06, f[2] + .08, .05, .2, .05, 0, 2.2, 0, d.h); }
    }
    const e = pt(N), T0 = at(B, ...e); for (let i = 0; i < 5; i++) T0('cone', (i - 2) * .06, (i % 2) * .05, -.22, .1, .6, .1, 0, -X, (i - 2) * -.3, d.h, .3);
    const h = pt(0), k = (h[0] - pt(1)[0]) * .6, H = Mat.mul(B, T(h[0], h[1] + .1, h[2] + .12, 1, 1, 1, k + (st.steer || 0) * .35, .1)); dragonHead(H, d, tm, st, 1.15, q); const R = at(H, 0, 0, 0); for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 3.6; R('cone', sin(a) * .26, cos(a) * .24 + .04, -.26, .17, .55, .1, 0, -X + .35 * cos(a), -sin(a) * .5, d.h, .3); }
    /* the pearl it chases */ const y = sin(tm * 2) * .08; R('ball', 0, .12 + y, 1.75, .3, .3, .3, 0, 0, 0, '#fff4d0', .95); if (!st.photo) Gfx.glow('ball', Mat.mul(R.M, T(0, .12 + y, 1.75, .8, .8, .8)), d.f[0], .5);
    rigid(B, d, 'saddle', I => saddle(at(I, 0, 0, 0), 1.4, -.02, .26, '#5a1c1c', d.h)); st.lift = 0;
  }
  function dragon(P, d, tm, st, B) {
    const q = life(st, tm); if (d.long) return serpent(P, d, tm, st, B, q); const fly = q.fly, lift = lerp(Math.abs(sin(q.ph)) * .07 * q.go, -sin(q.flap - .5) * .12 * (1 - q.glide), fly), H = 1.38 + lift, em = d.em || 0, sway = st.steer || 0, w = d.bone ? .62 : 1, C = Mat.mul(B, T(0, H, 0)), S = at(C, 0, 0, 0), spike = crest(d, tm); st.lift = lift;
    /* body, with its saddle */
    rigid(C, d, 'body', I => {
      const C = I, S = at(I, 0, 0, 0), spike = crest(d, tm);
      if (d.bone) {
        chain(Mat.mul(C, T(0, .2, 1.1, 1, 1, 1, Math.PI)), 7, .27, 1, .32, () => [0, 0], d.c, em, null, (R, i) => R('cone', 0, .26, .1, .07, .3, .16, 0, .4, 0, d.c, em)); for (let i = 0; i < 6; i++) { const u = .85 - i * .3, r = [.78, .98, 1.02, .92, .74, .56][i]; S('ring', 0, -.12, u, r, .9, r * .95, 0, X - .15, 0, d.c, em); } S('ball', 0, -.12, .35, .42, .42, .42, 0, 0, 0, d.e, .9); for (const s of [-1, 1]) S('ball', s * .24, .06, .72, .34, .5, .3, 0, 0, 0, d.c, em);
      } else {
        S('beast.drake', 0, 0, 0, 1, 1, 1, 0, 0, 0, d.c, em); S('beast.belly', 0, 0, 0, 1, 1, 1, 0, 0, 0, d.b, em); for (const s of [-1, 1]) { S('ball', s * .33, .1, .6, .46, .6, .62, 0, .3, 0, d.c, em); S('ball', s * .28, -.02, -.72, .4, .64, .72, 0, -.2, 0, d.c, em); }
        if (d.seam) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) S('box', s * (.45 - Math.abs(i - 2.6) * .035), .02 + (i % 2) * .12, .75 - i * .36, .05, .035, .34, 0, i % 2 ? .6 : -.5, 0, d.seam, 1); if (d.plate) for (let i = 0; i < 4; i++) S('rbox', 0, .37 - Math.abs(i - 1.2) * .04, -.95 + i * .26, .62 - Math.abs(i - 2) * .08, .1, .32, 0, .12, 0, d.plate, .1);
        if (d.spikes !== 2) for (let i = 0; i < 3; i++) spike(at(C, 0, .2 - i * .03, -.45 - i * .25, Math.PI), i, .42);
      }
      saddle(S, .48, .2, d.bone ? .3 : .42, d.sad || '#5a3220', d.trim || '#c8a050');
    });
    if (d.bone && !st.photo) Gfx.glow('ball', Mat.mul(C, T(0, -.12, .35, .9, .9, .9)), d.e, .5 + .2 * sin(tm * 3));
    /* neck and head, or three of them */
    const n = d.heads || 1; for (let j = 0; j < n; j++) {
      const side = n > 1 ? j - 1 : 0, idle = sin(tm * 1.4 + j * 2) * .05, up = lerp(-1.0, -.42, fly) + Math.abs(side) * .22, k = n > 1 ? .8 : 1, links = n > 1 ? 6 : 5, base = Mat.mul(C, T(side * .2, .16, .92, 1, 1, 1, side * .62, up)), curl = lerp(.2, .1, fly); let sum = up;
      const E = chain(base, links, .52 * w * k, .9, .3, i => { const rx = i ? curl + idle * .4 : 0; sum += rx; return [sway * .13 + (i ? -side * .1 : 0) + sin(tm * 1.1 + j * 2 + i * .5) * .025, rx]; }, d.c, em, d.bone ? null : d.b, spike); dragonHead(Mat.mul(E, T(0, .02, .1, 1, 1, 1, 0, .12 - sum)), d, tm, st, k * (d.bone ? .95 : 1), q);
    }
    /* tail */
    const E = chain(Mat.mul(C, T(0, .02, -.98, 1, 1, 1, Math.PI)), 10, .5 * w, .84, .34, i => [sin(tm * 2.2 - i * .55) * (.06 + .05 * q.go) - sway * .1, i ? lerp(i < 4 ? .06 : -.09, sin(q.flap - i * .5) * .05 - .01, fly) : lerp(.28, .04, fly)], d.c, em, d.bone ? null : d.b, spike), F0 = E; rigid(F0, d, 'tip', I => { const F = at(I, 0, 0, 0); if (d.club) { F('ball', 0, 0, .1, .42, .36, .5, 0, 0, 0, d.h, em); for (const a of [0, 1.57, 3.14, 4.71]) F('cone', cos(a) * .22, sin(a) * .2, .1, .12, .28, .12, 0, 0, a - X, d.h, em); } else F('cone', 0, 0, .16, .34, .56, .05, 0, X, 0, d.legs === 2 ? d.w : d.h, em); });
    /* legs: standing, walking, or tucked up in flight */
    for (const s of [-1, 1]) for (const front of d.legs === 2 ? [0] : [1, 0]) {
      const [fz, fy] = stride(q, (front ? 0 : .5) + (s > 0 ? .5 : 0), .42, .32), hz = front ? .62 : d.legs === 2 ? -.35 : -.74, hip = [s * .36, H - .12, hz], g = [s * .46, .1 + fy, hz + (front ? .12 : .1) + fz], a = [s * .4, H - .62 + (front ? .06 : 0), hz - (front ? .1 : .55)], foot = g.map((v, i) => lerp(v, a[i], fly)); leg(P, hip, foot, .72, .74, front ? -1 : 1, (front ? .3 : .42) * (d.bone ? .5 : 1), d.c, null, em); rigid(Mat.mul(B, T(...foot, 1, 1, 1, 0, fly * .9)), d, 'foot', I => { const P = at(I, 0, 0, 0); P('rbox', 0, -.03, .1, .24, .13, .34, 0, 0, 0, d.c, em); for (let i = -1; i <= 1; i++) P('cone', i * .08, -.06, .3, .065, .2, .065, 0, X + .25, 0, d.h, em); });
    }
    wings(C, d, q, { x: .32, y: .24, z: .5, size: d.span || 1, kind: d.bone ? 'torn' : 'skin', col: d.w, col2: d.h, bone: d.bone ? d.c : shade(d.c, -.15), em: d.wem || em });
    if (d.stars && !st.photo) for (let i = 0; i < 8; i++) { const a = tm * .8 + i * .785, r = 1.3 + sin(i * 7) * .4; Gfx.glow('ball', Mat.mul(C, T(cos(a) * r, sin(tm * 1.6 + i * 2) * .7, sin(a) * r * 1.5, .16, .16, .16)), d.e, .9); }
  }
  const FIRE = ['#ff6a1c', '#ffe070'];
  Items.type('dragon', { group: 'ride', view: { r: 2.7, y: 1.45, turn: -.25 }, ride: { speed: 14, accel: 1.6, turn: 2.2, grip: 3.2, fly: 8, r: 1.6, cam: [4.6, 1.5], seat: [0, 1.86, .2, .8, 0, 0], lean: .6 }, draw(P, d, tm, st, B) { dragon(P, d, tm, st, B); } });
  Items.addCase({ id: 'dragonrider', name: 'Dragon rider', group: 'ride', mul: 2.2, look: ['#3a1420', '#e8a030', 7, '#ff7a1c'], blurb: 'Dragons that carry you anywhere in the sky over the central hub. Boost to breathe fire.', items: [
    ['dragon', 'Moss Drake', 0, { c: '#4d7a3a', b: '#c8c080', w: '#7a9a48', h: '#d8cca0', e: '#ffd040', f: FIRE, legs: 4, horns: 0 }], ['dragon', 'Sandstone Drake', 0, { c: '#b88a54', b: '#ecd8a8', w: '#d8a468', h: '#6a4a30', e: '#50e0c0', f: FIRE, legs: 4, horns: 1, club: 1 }], ['dragon', 'Marsh Wyvern', 0, { c: '#3a5a5c', b: '#a8b890', w: '#8a6a48', h: '#c8b890', e: '#c8f040', f: ['#6ac81c', '#e0ff70'], legs: 2, horns: 0, span: 1.1 }],
    ['dragon', 'Glacier Drake', 1, { c: '#8cc4e0', b: '#eef8fc', w: '#5a9ad0', h: '#c8f4ff', e: '#ffffff', f: ['#4ab8ff', '#e8fcff'], legs: 4, horns: 0, spikes: 1, sad: '#2a4a6a', trim: '#e0e8ec' }], ['dragon', 'Thunder Wyvern', 1, { c: '#3c3a78', b: '#e8d060', w: '#f0c020', h: '#fff0a0', e: '#ffff80', f: ['#8a7aff', '#fff8b0'], legs: 2, horns: 2, span: 1.15, seam: '#ffe040' }],
    ['dragon', 'Ember Drake', 2, { c: '#2c2628', b: '#5a3028', w: '#c83a14', h: '#17131a', e: '#ffb020', f: FIRE, legs: 4, horns: 2, seam: '#ff6a1c' }], ['dragon', 'Jade Serpent', 2, { c: '#1c9a6c', b: '#f0e0a0', w: '#e0b040', h: '#e83c2c', e: '#ffe060', f: ['#40e8a0', '#f0ffd0'], long: 1, horns: 0, ride: { speed: 15, seat: [0, 1.45, -.02, .8, 0, 0] } }],
    ['dragon', 'Grave Wyrm', 3, { c: '#e0d8c0', b: '#a89c80', w: '#4a5a50', h: '#8a8068', e: '#50ff90', f: ['#28d070', '#d0ffd8'], bone: 1, legs: 4, horns: 1, spikes: 0, span: 1.1, sad: '#2a2a2e', trim: '#50685c' }], ['dragon', 'Crowned Gold', 3, { c: '#e0a424', b: '#fff0c0', w: '#c02838', h: '#fff4d8', e: '#40d0ff', f: ['#ffb020', '#ffffe0'], legs: 4, horns: 2, plate: '#fff0b8', span: 1.12, sad: '#7a1420', trim: '#fff0b8' }],
    ['dragon', 'Void Hydra', 4, { c: '#2a1848', b: '#7a3cc8', w: '#8a34f0', wem: .45, h: '#e060ff', e: '#ff60f0', f: ['#a030ff', '#ffc0ff'], heads: 3, legs: 4, horns: 2, spikes: 1, seam: '#d050ff', span: 1.25, stars: 1, sad: '#181020', trim: '#c060ff', ride: { speed: 16, fly: 10 } }]
  ] });

  /* ---------- fantasy mounts ----------
     Each kind below says how its body, legs, neck and head go together; d has the colours and extras */
  const KIND = {
    horse: { hip: [-.7, 1.32, .2], sh: [.62, 1.3, .2], l: [.66, .7], w: [.32, .24], step: .62, hoof: 1, neck: [.78, 1.45, 4, .42, .27, -.95, .06], sit: 1.62, wide: .36 },
    wolf: { hip: [-.7, 1.12, .19], sh: [.62, 1.08, .22], l: [.56, .6], w: [.34, .27], step: .6, neck: [.8, 1.22, 2, .5, .26, -.65, .2], sit: 1.46, wide: .33 },
    bear: { hip: [-.74, 1.0, .34], sh: [.66, 1.04, .36], l: [.52, .54], w: [.5, .46], step: .48, neck: [.88, 1.28, 2, .66, .22, -.3, .2], sit: 1.7, wide: .52 },
    goat: { hip: [-.6, 1.1, .22], sh: [.5, 1.08, .2], l: [.54, .58], w: [.3, .22], step: .5, hoof: 1, neck: [.6, 1.25, 3, .4, .24, -1.05, .12], sit: 1.47, wide: .38 }
  };
  function quad(P, d, tm, st, B) {
    const q = life(st, tm), k = KIND[d.kind], bob = Math.abs(sin(q.ph)) * .1 * q.go * (1 - q.fly) - (d.wing ? sin(q.flap - .5) * .1 * q.fly * (1 - q.glide) : 0), rock = sin(q.ph + .6) * .055 * q.go * (1 - q.fly), sway = st.steer || 0, em = d.em || 0, C = Mat.mul(B, T(0, bob, 0, 1, 1, 1, 0, rock)), S = at(C, 0, 0, 0), griffin = d.head === 'bird', frontCol = griffin ? d.c2 : d.c; st.lift = bob;
    rigid(C, d, 'body', I => {
      const S = at(I, 0, 0, 0); S('beast.' + d.kind, 0, 0, 0, 1, 1, 1, 0, 0, 0, d.c, em); if (griffin) S('ball', 0, 1.3, .62, .78, .86, .8, 0, 0, 0, d.c2); if (d.kind === 'wolf' || d.kind === 'bear') S('ball', 0, d.kind === 'bear' ? 1.24 : 1.14, .72, d.kind === 'bear' ? 1.12 : .84, d.kind === 'bear' ? 1.12 : .84, .66, 0, 0, 0, d.c2 || d.c);
      for (const [i, b] of [k.hip, k.sh].entries()) for (const s of [-1, 1]) { const w = k.w[1 - i ? 0 : 1] || k.w[0]; S('ball', s * b[2] * .95, b[1], b[0], w * 1.25, w * 2.0, w * 1.75, 0, 0, 0, i ? frontCol : d.c, em); }
      if (d.armour) { S('rbox', 0, 1.62, .72, .9, .16, .5, 0, .15, 0, d.armour); for (const s of [-1, 1]) { S('rbox', s * .52, 1.34, .7, .12, .55, .5, 0, 0, s * .12, d.armour); S('cone', s * .5, 1.74, .72, .14, .36, .14, 0, 0, -s * .6, '#e8f8ff', .4); } }
      if (d.runes) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { S('box', s * k.wide * .98, 1.14 + (i % 2) * .16, -.46 - i * .13, .03, .035, .2, 0, i % 2 ? .7 : -.7, 0, d.runes, 1); }
      saddle(S, k.sit - .06, -.02, k.wide, d.sad || '#6a3a22', d.trim || '#c8a050');
    });
    for (const [i, b] of [k.hip, k.sh].entries()) for (const s of [-1, 1]) {
      const [fz, fy] = stride(q, (i ? 0 : .5) + (s > 0 ? .14 : 0), k.step, .36), h = [s * b[2], b[1] + bob, b[0]], g = [s * (b[2] + .02), .12 + fy, b[0] + fz + (i ? .03 : -.06)], a = i ? [s * b[2], b[1] - .62, b[0] + .42] : [s * b[2], b[1] - .78, b[0] - .62], f = g.map((v, j) => lerp(v, a[j], q.fly)), col = i ? frontCol : d.c, sock = d.sock || col, w = k.w[1 - i ? 0 : 1] || k.w[0];
      leg(P, h, f, k.l[0], k.l[1], i ? -1 : 1, w * .9, col, sock, em);
      rigid(Mat.mul(B, T(...f, 1, 1, 1)), d, i ? 'fore' : 'hind', I => {
        const P = at(I, 0, 0, 0); if (griffin && i) { for (let j = -1; j <= 1; j++) P('cone', j * .07, -.07, .14, .06, .26, .06, 0, X + .3, j * -.3, '#e0a020'); P('ball', 0, -.02, 0, .15, .12, .18, 0, 0, 0, '#e0a020'); }
        else if (k.hoof) P('cyl', 0, -.06, .02, .17, .13, .2, 0, .1, 0, d.hoof || '#2a2224', d.hoofGlow ? .9 : 0); else { P('rbox', 0, -.04, .07, w * .75, .15, w * 1.05, 0, 0, 0, sock, em); for (let j = -1; j <= 1; j++) P('cone', j * w * .22, -.07, .07 + w * .58, .05, .12, .05, 0, X + .2, 0, d.claw || '#e8e0d0'); }
      });
      if (d.fire) flames(P, [[f[0], f[1] + .1, f[2] - .1, .2, .4, -.7], [f[0] + s * .05, f[1] + .02, f[2] - .16, .15, .32, -1.1]], tm + i + s, '#ff5a14', '#ffd040', st.photo); if (d.spark && !st.photo) Gfx.glow('ball', Mat.mul(B, T(f[0], f[1], f[2], .5, .4, .5)), d.spark, .6);
    }
    /* neck, with its mane, and head */
    const [nz, ny, n, nw, nl, up, curl] = k.neck, dip = sin(q.ph + 1.2) * .07 * q.go, mane = (R, i, w) => {
      if (d.fire) return flames(R, [[0, w * .5 + .12, .12, .22, .5, -.75], [.05, w * .5 + .06, .02, .16, .36, -1.0]], tm + i, '#ff5a14', '#ffd040', st.photo); if (!d.mane) return; const c = d.mane[i % d.mane.length], f = sin(tm * 4 - i) * .08 * (1 + q.go); for (const s of [-1, 1]) R('rbox-', s * w * .28, w * .28, .1, w * .5, w * .75, nl * 1.25, 0, 0, s * .55 + f, c, d.maneGlow || 0); R('cone', 0, w * .5 + .07, .14, .12, .3, nl * 1.2, 0, -.5, 0, c, d.maneGlow || 0);
    }; let sum = up; const E = chain(Mat.mul(C, T(0, ny, nz - .08, 1, 1, 1, 0, up + dip)), n, nw, .85, nl, i => { const rx = i ? curl : 0; sum += rx; return [sway * .12, rx]; }, d.fur || frontCol, em, null, mane), tip = nw * .85 ** n;
    const size = { horse: 1, wolf: 1.15, bear: 1.12, goat: .82 }[d.kind] * (griffin ? 1.3 : 1), H = at(Mat.mul(E, T(0, tip * .2, .02)), 0, 0, 0, sin(tm * .8) * .06, { horse: .62, wolf: .1, bear: .12, goat: .5 }[d.kind] * (griffin ? .15 : 1) - sum - dip * .5, 0, size); head(H, d, tm, st);
    /* tail */
    if (d.fire) flames(S, [0, 1, 2, 3, 4].map(i => [0, 1.42 - i * .1, -1.02 - i * .13, .3 - i * .03, .7, -1.9 + i * .1]), tm, '#ff5a14', '#ffd040', st.photo);
    else if (d.kind === 'horse' && !griffin) chain(Mat.mul(C, T(0, 1.45, -.92, 1, 1, 1, Math.PI, lerp(.75, .1, Math.max(q.go * .8, q.fly)))), 6, .2, .96, .2, i => [sin(tm * 2.6 - i * .5) * .1, i < 3 ? .12 : -.06], null, 0, null, (R, i, w) => R('rbox-', 0, 0, .1, w * (1.25 - Math.abs(i - 2.5) * .1), w * 1.3, .3, 0, 0, 0, d.mane[i % d.mane.length], d.maneGlow || 0));
    else if (griffin) { const e = at(chain(Mat.mul(C, T(0, 1.4, -.94, 1, 1, 1, Math.PI, .5)), 6, .13, .95, .22, i => [sin(tm * 2 - i * .6) * .16, -.16], d.c), 0, 0, 0); e('ball', 0, 0, .12, .24, .24, .4, 0, 0, 0, d.c3 || d.c2); }
    else if (d.kind === 'wolf') chain(Mat.mul(C, T(0, 1.2, -.9, 1, 1, 1, Math.PI, lerp(.35, -.05, q.go))), 4, .24, 1, .26, i => [sin(tm * 3 - i * .6) * .12, -.05], null, 0, null, (R, i) => R('ball', 0, 0, .14, [.26, .36, .36, .24][i], [.26, .36, .36, .24][i], .48, 0, 0, 0, i > 2 ? d.c2 : d.c));
    else S('ball', 0, d.kind === 'bear' ? 1.24 : 1.32, d.kind === 'bear' ? -1.18 : -.95, .22, .24, .22, 0, 0, 0, d.c2 || d.c);
    if (d.wing) wings(C, d, q, { x: .3, y: 1.45, z: .42, size: 1.12, kind: 'quill', col: d.wing[0], col2: d.wing[1], bone: d.wing[1], em: d.wem || 0 });
    if (d.spark && !st.photo && sin(tm * 9) > .2) for (const s of [-1, 1]) { let a = [s * .5, 1.5, .3]; for (let i = 0; i < 4; i++) { const z = [a[0] + s * .3, a[1] + sin(Math.floor(tm * 14) * 3 + i * 5) * .3, a[2] - .3]; bar(S, a, z, .035, d.spark, 1); a = z; } }
  }
  function head(H, d, tm, st) { rigid(H.M, d, 'head', I => skull(at(I, 0, 0, 0), d)); if (d.fire) flames(H, [[0, .24, -.12, .16, .42, -.5]], tm, '#ff5a14', '#ffd040', st.photo); }
  function skull(H, d) {
    const c = d.head === 'bird' ? d.c2 : d.c, em = d.em || 0, ear = (x, y, z, w, h, tilt, col = c) => { for (const s of [-1, 1]) { H('cone', s * x, y, z, w, h, w * .6, 0, -.15, -s * tilt, col); H('cone', s * x, y - h * .06, z + w * .16, w * .55, h * .7, w * .4, 0, -.15, -s * tilt, d.ear || '#e0a0a0'); } }, bridle = (z, w, y = 0) => H('ring', 0, y, z, w, .5, w * 1.05, 0, X, 0, d.trim || '#c8a050');
    if (d.kind === 'horse' && d.head !== 'bird') {
      H('beast.horsehead', 0, 0, 0, 1, 1, 1, 0, 0, 0, c, em); H('ball', 0, -.03, .62, .21, .17, .2, 0, 0, 0, d.muzzle || shade(c, -.12), em); ear(.08, .24, -.08, .09, .22, .15); eyes(H, .115, .07, .12, .09, d.eye || '#4a2c18'); bridle(.42, .27, -.02); for (const s of [-1, 1]) H('ball', s * .065, -.01, .7, .035, .045, .04, 0, 0, 0, BLACK);
      if (d.mane && !d.fire) H('rbox', 0, .17, .06, .1, .1, .26, 0, .25, 0, d.mane[0], d.maneGlow || 0);
      if (d.horn) { const U = at(H.M, 0, .16, .16, 0, -.62); U('cone', 0, 0, .34, .1, .7, .1, 0, X, 0, d.horn, .45); for (let i = 0; i < 5; i++) U('ring', 0, 0, .06 + i * .11, .105 - i * .018, .16, .105 - i * .018, 0, X + .25, 0, '#fff4d0', .6); }
      if (d.antlers) for (const s of [-1, 1]) { let a = [s * .07, .16, -.06], w = .07; const pts = [[.3, .42, -.22], [.5, .76, -.2], [.46, 1.08, -.02]]; pts.forEach(([x, y, z], i) => { const e = [s * x, y, z]; limb(H, a, e, w, d.antlers, d.antGlow || 0); limb(H, e, [s * (x + (i ? -.02 : .06)), y + .26, z + .3 - i * .06], w * .72, d.antlers, d.antGlow || 0); if (i) limb(H, e, [s * (x + .26), y + .14, z - .1], w * .6, d.antlers, d.antGlow || 0); if (d.leaf) for (const k of [0, 1]) H('ball', s * (x + k * .2), y + .16 + k * .02, z + .12 - k * .16, .17, .12, .17, 0, 0, 0, d.leaf, .25); a = e; w *= .85; }); }
    } else if (d.head === 'bird') {
      H('beast.birdhead', 0, 0, 0, 1, 1, 1, 0, 0, 0, c); H('beast.beak', 0, 0, 0, 1, 1, 1, 0, 0, 0, '#f0b020'); eyes(H, .145, .06, .12, .09, '#ffc020'); for (const s of [-1, 1]) { H('rbox', s * .12, .13, .12, .06, .04, .2, s * .3, .25, 0, shade(c, -.25)); H('cone', s * .12, .26, -.14, .1, .34, .08, 0, -.7, -s * .35, c); } for (let i = 0; i < 5; i++) H('cone', (i - 2) * .07, .16 - Math.abs(i - 2) * .04, -.3, .11, .36, .06, 0, -1.7, (i - 2) * -.25, d.c3 || c);
    } else if (d.kind === 'wolf') { H('beast.doghead', 0, 0, 0, 1, 1, 1, 0, 0, 0, c); H('rbox', 0, -.11, .36, .15, .07, .34, 0, .1, 0, d.c2); H('ball', 0, .0, .6, .085, .07, .07, 0, 0, 0, BLACK); ear(.14, .33, -.06, .15, .32, .2); eyes(H, .13, .07, .17, .075, d.eye || '#ffd040', 1); for (const s of [-1, 1]) { H('cone', s * .22, -.06, -.02, .2, .36, .2, 0, 2.4, -s * .5, d.c2); H('cone', s * .055, -.12, .52, .03, .09, .03, 0, Math.PI, 0, '#ffffff'); } }
    else if (d.kind === 'bear') { H('beast.bearhead', 0, 0, 0, 1, 1, 1, 0, 0, 0, c); H('ball', 0, -.02, .6, .12, .09, .08, 0, 0, 0, BLACK); H('rbox', 0, -.17, .4, .18, .06, .28, 0, 0, 0, shade(c, -.2)); for (const s of [-1, 1]) { H('ball', s * .23, .28, -.04, .19, .2, .1, 0, 0, 0, c); H('ball', s * .23, .28, .005, .11, .12, .05, 0, 0, 0, d.ear || '#7a8a98'); } eyes(H, .15, .06, .26, .07, d.eye || '#40c8ff'); if (d.armour) { H('rbox', 0, .24, .12, .34, .08, .42, 0, .35, 0, d.armour); H('cone', 0, .36, .1, .1, .26, .1, 0, .2, 0, '#e8f8ff', .4); } }
    else { H('beast.horsehead', 0, 0, 0, 1.15, 1.1, .85, 0, 0, 0, c); H('ball', 0, -.04, .55, .2, .15, .14, 0, 0, 0, '#c8a898'); H('cone', 0, -.27, .4, .16, .42, .1, 0, Math.PI, 0, d.c2); eyes(H, .135, .07, .12, .09, '#e8b830'); for (const s of [-1, 1]) { H('cone', s * .24, .06, -.06, .1, .3, .06, 0, 0, -s * 1.7, c); let R = at(H.M, s * .08, .17, -.06, Math.PI - s * .25, -.9); for (let i = 0; i < 9; i++) { const w = .17 * (1 - i * .085); R('cyl', 0, 0, .05, w, .13, w, 0, X, 0, i % 2 ? '#8a7050' : '#a88a64'); R = at(R.M, 0, 0, .1, s * -.06, .42); } } }
  }
  function tortoise(P, d, tm, st, B) {
    const q = life(st, tm), bob = Math.abs(sin(q.ph)) * .04 * q.go, C = Mat.mul(B, T(0, bob, 0, 1, 1, 1, 0, 0, sin(q.ph) * .03 * q.go)), S = at(C, 0, 0, 0); st.lift = bob;
    rigid(C, d, 'body', I => {
      const S = at(I, 0, 0, 0); S('beast.dome', 0, 0, 0, 1, 1, 1, 0, 0, 0, d.shell); S('rbox', 0, .5, 0, 1.7, .16, 1.9, 0, 0, 0, d.c2); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .39; S('ball', cos(a) * .66, 1.06, sin(a) * .7, .5, .3, .5, Math.atan2(cos(a), sin(a)), .8, 0, d.plate); }
      S('cyl', 0, 1.42, 0, 1.3, .16, 1.3, 0, 0, 0, d.stone); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .31, y = i % 2 ? 1.62 : 1.7; S('box', cos(a) * .6, y, sin(a) * .6, .34, i % 2 ? .28 : .46, .14, X - a, 0, 0, i % 2 ? d.stone : shade(d.stone, .1)); }
      for (const s of [-1, 1]) { S('cyl', s * .66, 1.72, -.5, .36, .9, .36, 0, 0, 0, d.stone); S('cone', s * .66, 2.36, -.5, .5, .5, .5, 0, 0, 0, d.flag); S('box', s * .66, 1.85, -.31, .09, .2, .03, 0, 0, 0, '#ffd070', .9); S('cyl', s * .66, 2.78, -.5, .03, .5, .03, 0, 0, 0, '#3a2a20'); }
      S('cone', 0, .56, -1.16, .22, .5, .16, 0, -X - .3, 0, d.c);
    });
    for (const s of [-1, 1]) for (const z of [-.62, .66]) { const [fz, fy] = stride(q, (z > 0 ? 0 : .5) + (s > 0 ? .5 : 0), .22, .16), f = [s * .82, .14 + fy, z + fz]; limb(P, [s * .6, .56 + bob, z], f, .5, d.c); rigid(Mat.mul(B, T(...f, 1, 1, 1)), d, 'foot', I => { const P = at(I, 0, 0, 0); P('rbox', 0, -.04, .03, .36, .2, .4, 0, 0, 0, d.c); for (let j = -1; j <= 1; j++) P('cone', j * .1, -.09, .25, .08, .12, .08, 0, X, 0, '#e8dcc0'); }); }
    const E = chain(Mat.mul(C, T(0, .66, .92, 1, 1, 1, 0, -.35)), 3, .36, .95, .22, i => [(st.steer || 0) * .2, i ? .08 : sin(tm) * .04], d.c), H = at(E, 0, .05, .04, 0, .2); rigid(H.M, d, 'head', I => { const H = at(I, 0, 0, 0); H('beast.bearhead', 0, 0, 0, .9, .85, .8, 0, 0, 0, d.c); H('beast.beak', 0, -.02, .1, 1.3, 1, .75, 0, 0, 0, d.c2); eyes(H, .17, .06, .2, .1, '#30241c'); for (const s of [-1, 1]) H('rbox', s * .15, .14, .18, .13, .045, .2, 0, .2, s * -.3, '#c8d0c0'); });
    /* the castle on its back: the rider stands inside the walls */
    for (const s of [-1, 1]) S('box', s * .66 + .16, 2.92, -.5, .3, .18, .02, sin(tm * 4 + s) * .3, 0, 0, d.flag, .2);
  }
  function snail(P, d, tm, st, B) {
    const q = life(st, tm), sq = sin(q.ph) * .06 * q.go, C = Mat.mul(B, T(0, 0, 0)), S = at(C, 0, 0, 0); st.lift = Math.abs(sq) * .5; S('beast.slug', 0, 0, 0, 1 - sq, 1 + sq, 1 + sq, 0, 0, 0, d.c); S('rbox', 0, .05, -.1, .98, .09, 2.5, 0, 0, 0, d.c2);
    rigid(C, d, 'shell', I => {
      const S = at(I, 0, 0, 0);
      /* a shell of rings that shrink towards the middle */
      for (let i = 0; i < 5; i++) { const r = 1.42 - i * .27, t = .52 + i * .1; S('cyl', 0, 1.0 + i * .02, -.42 + i * .03, r, t, r, 0, 0, X, i % 2 ? d.shell2 : d.shell); if (i < 4) for (const s of [-1, 1]) S('ring', s * t * .5, 1.0 + i * .02, -.42 + i * .03, r * 1.02, .7, r * 1.02, 0, 0, X, i % 2 ? d.shell2 : d.shell); }
      S('rbox', 0, 1.0, -.42, .4, 1.34, 1.0, 0, 0, 0, d.shell);
      /* a rocket on each side, because it is a fast snail */
      for (const s of [-1, 1]) { S('cyl', s * .5, .78, -.55, .24, .8, .24, 0, X, 0, '#c8ccd0'); S('cone', s * .5, .78, -.05, .24, .24, .24, 0, X, 0, '#d8302c'); S('cone', s * .5, .78, -1.0, .3, .2, .3, 0, X, 0, '#4a5056'); }
      saddle(S, 1.72, -.42, .24, '#6a3a22', '#c8a050');
    });
    const E = chain(Mat.mul(C, T(0, .3, 1.0, 1, 1, 1, 0, -.95)), 2, .46, .95, .26, i => [(st.steer || 0) * .25, i ? .3 : sin(tm * 1.6) * .06], d.c), H = at(E, 0, 0, 0, 0, .65); H('ball', 0, .02, .1, .52, .46, .52, 0, 0, 0, d.c); H('rbox', 0, -.08, .345, .2, .04, .04, 0, 0, 0, BLACK); for (const s of [-1, 1]) { const w = sin(tm * 2 + s) * .05, e = [s * .2 + w, .68, .2]; limb(H, [s * .11, .16, .12], e, .11, d.c); H('ball', ...e, .24, .26, .24, 0, 0, 0, '#ffffff', .3); H('ball', e[0], e[1], e[2] + .1, .12, .15, .07, 0, 0, 0, BLACK); limb(H, [s * .1, -.08, .28], [s * .16, -.2, .46], .07, d.c); }
    for (const s of [-1, 1]) if (q.go > .05 || st.photo) flames(S, [[s * .5, .78, -1.25 - q.go * .12, .2, .4 + q.go * .5 + (st.boost ? .5 : 0), -X]], tm + s, '#ff7a1c', '#ffe070', st.photo);
  }
  Items.type('mount', { group: 'ride', view: { r: 2.15, y: 1.45, turn: -.45 }, ride: { speed: 12.5, accel: 2.2, turn: 3.1, grip: 7, hop: 9, r: 1.05, cam: [2.8, .9], seat: [0, 1.62, -.02, .8, 0, 0], lean: .22 }, draw: (P, d, tm, st, B) => (d.kind === 'tortoise' ? tortoise : d.kind === 'snail' ? snail : quad)(P, d, tm, st, B) });
  Items.addCase({ id: 'mounts', name: 'Fantasy mount', group: 'ride', mul: 1.5, look: ['#2c4a3a', '#e8c860', 10, '#e8c860'], blurb: 'Creatures to ride around the central hub. The two with wings can fly.', items: [
    ['mount', 'Rocket Snail', 0, { kind: 'snail', c: '#c8b088', c2: '#a88c64', shell: '#a85a34', shell2: '#e0a860', ride: { speed: 11.5, hop: 6, seat: [0, 1.76, -.42, .8, 0, 0] } }], ['mount', 'Castle Tortoise', 0, { kind: 'tortoise', c: '#6a8a4a', c2: '#c8b070', shell: '#5a4a34', plate: '#7a6444', stone: '#8c9298', flag: '#c8302c', ride: { speed: 9, hop: 6, r: 1.3, seat: [0, 1.5, .02, .8, 0, 0] } }], ['mount', 'Mountain Goat', 0, { kind: 'goat', c: '#e0dacc', c2: '#f8f4ea', sock: '#8a7a68', sad: '#2f5a8a', ride: { hop: 11.5, seat: [0, 1.47, -.02, .8, 0, 0] } }],
    ['mount', 'Dire Wolf', 1, { kind: 'wolf', c: '#5a626c', c2: '#c8ccd0', sock: '#c8ccd0', eye: '#ffc020', sad: '#3a2a24', trim: '#8a3028', ride: { seat: [0, 1.46, -.02, .8, 0, 0] } }], ['mount', 'Forest Stag', 1, { kind: 'horse', c: '#8a5a34', muzzle: '#e0c8a0', mane: ['#4a7a3a', '#6a9a44'], antlers: '#d8c090', leaf: '#6ab83c', sock: '#5a3a24', sad: '#3a5a2c' }],
    ['mount', 'Silver Unicorn', 2, { kind: 'horse', c: '#f0f0f4', muzzle: '#f0c8d0', mane: ['#ff7ab8', '#ffb050', '#ffe860', '#6ae0a0', '#60b0ff', '#b080ff'], maneGlow: .25, horn: '#ffd860', hoof: '#e0b040', eye: '#5a80e0', sad: '#8a4ab0', trim: '#ffd860' }], ['mount', 'Frost Bear', 2, { kind: 'bear', c: '#dce8f0', c2: '#f4fafc', armour: '#5a7a98', runes: '#40d0ff', claw: '#5a6a78', sad: '#2a4058', trim: '#90b8d0', ride: { r: 1.2, seat: [0, 1.7, -.02, .8, 0, 0] } }],
    ['mount', 'Nightmare', 3, { kind: 'horse', c: '#1e1a20', fire: 1, eye: '#ff4a14', hoof: '#ff8a2c', hoofGlow: 1, runes: '#ff5a14', sad: '#3a0c10', trim: '#8a8f96', ride: { speed: 15 } }], ['mount', 'Sun Griffin', 3, { kind: 'horse', head: 'bird', c: '#c88a34', c2: '#f4ead4', c3: '#7a4a24', wing: ['#8a5a2c', '#f0dcb0'], sad: '#7a1c24', ride: { hop: 0, fly: 6.5, grip: 4, cam: [3.6, 1.2] } }],
    ['mount', 'Storm Pegasus', 4, { kind: 'horse', c: '#e4ecf8', muzzle: '#b8c8e0', mane: ['#4a7aff', '#6ae0ff'], maneGlow: .7, wing: ['#6aa8ff', '#f4f8ff'], wem: .2, hoof: '#60d0ff', hoofGlow: 1, spark: '#70d8ff', runes: '#50c0ff', eye: '#40a0ff', sad: '#1c2c5a', trim: '#e8c860', ride: { speed: 15.5, hop: 0, fly: 8, grip: 4, cam: [3.6, 1.2] } }]
  ] });
}
