/* Crate Clash hands, and the smooth shapes that hands and feet are made of. Load after gfx.js and before body.js.
   A hand lives in its own space, in the units of the weapon models (drawn at .5 of a body's size, so give M that scale):
     the origin is the middle of whatever is held, inside the closed fingers (for 'relax': the middle of the palm)
     +y runs along the handle, from the little finger to the index finger: the barrel or blade is on that side
     +z is where the forearm points, and the wrist is at Hands.WRIST, behind the origin
     the back of the hand faces away from the body: -x on the right hand (side -1), +x on the left (side 1), and the palm the other way.
   Poses: relax, fist (closed on itself or a thin bar), knife (round a handle), gun (round a pistol grip, the index finger on the trigger),
   cup (the other hand under a barrel, with the handle direction along the barrel), wrap (the other hand round the first one on a pistol).
   spin (closed, with the index finger out for something to turn on), loose (half open),
   ready (a pistol grip with the index finger along the gun, off the trigger). Hands.between(a, b, k) is a pose on the way from a to b, for fingers that move.
   Hands.verts(pose, side, fat, fine) gives the triangles, six numbers a corner (place, then the way it faces), with .low for far away.
   fat makes the same hand thicker all round, which is what a glove needs. fine: more detail, for a hand right in front of the camera. Hands.mesh(pose, side, fat, fine) registers it and returns its name for Gfx.draw.
   Hands.place(type, W, off) puts a hand on a weapon: W is the matrix the weapon is drawn with, and the answer is [M, side, pose]. */
'use strict';
/* A smooth skin round a list of groups. A group is { k, l: [[a, b, ra, rb], ...] }: rounded sticks from a to b, melted together over a width k.
   join: how much the groups melt into the first one, while the others keep a crease between them. cell: the size of one step.
   floor: everything below this height is cut off flat */
function smoothSkin(groups, cell, join = .03, fat = 0, floorY = -9) {
  const { min, max, sqrt, ceil, hypot } = Math, lo = [9, 9, 9], hi = [-9, -9, -9], pack = groups.map(g => ({ k: g.k, l: g.l.map(([a, b, ra, rb = ra]) => { const d = b.map((v, i) => v - a[i]); for (const [p, r] of [[a, ra], [b, rb]]) for (let i = 0; i < 3; i++) { lo[i] = min(lo[i], p[i] - r); hi[i] = max(hi[i], p[i] + r); } return [...a, ...d, d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9, ra, rb - ra]; }) }));
  const melt = (a, b, k) => { const h = max(k - Math.abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
  const at = (x, y, z) => {
    let first = 9, rest = 9; for (let i = 0; i < pack.length; i++) {
      let d = 9; const { k, l } = pack[i]; for (const c of l) { const X = x - c[0], Y = y - c[1], Z = z - c[2], t = clamp((X * c[3] + Y * c[4] + Z * c[5]) / c[6], 0, 1), p = X - c[3] * t, q = Y - c[4] * t, r = Z - c[5] * t; d = melt(d, sqrt(p * p + q * q + r * r) - c[7] - c[8] * t, k); }
      if (i) rest = melt(rest, d, join * .46); else first = d;
    } const d = (pack.length > 1 ? melt(first, rest, join) : first) - fat; return floorY > -9 ? -melt(-d, y - floorY, cell * .8) : d;
  };
  const m = fat + cell * 1.6 + max(...pack.map(g => g.k)) * .45, n = [0, 1, 2].map(i => ceil((hi[i] - lo[i] + 2 * m) / cell) + 1), o = lo.map(v => v - m), [A, B, C] = n, v = new Float32Array(A * B * C), id = (i, j, k) => i + A * (j + B * k);
  for (let k = 0; k < C; k++) for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) v[id(i, j, k)] = at(o[0] + i * cell, o[1] + j * cell, o[2] + k * cell);
  const pts = new Map(), slope = (x, y, z) => { const e = cell * .3, g = [at(x + e, y, z) - at(x - e, y, z), at(x, y + e, z) - at(x, y - e, z), at(x, y, z + e) - at(x, y, z - e)], l = hypot(...g) || 1; return g.map(q => q / l); };
  /* one corner in every step the skin passes through, pulled onto the skin */
  const point = (i, j, k) => { const key = id(i, j, k); let p = pts.get(key); if (p) return p; let c = 0; const s = [0, 0, 0];
    for (let a = 0; a < 3; a++) for (let q = 0; q < 4; q++) { const u = [i, j, k]; u[(a + 1) % 3] += q & 1; u[(a + 2) % 3] += q >> 1; const f = v[id(...u)], w = [...u]; w[a]++; const g = v[id(...w)]; if (f < 0 === g < 0) continue; c++; for (let d = 0; d < 3; d++) s[d] += u[d] + (d === a ? f / (f - g) : 0); }
    p = s.map((q, d) => o[d] + q / (c || 1) * cell); for (let r = 0; r < 2; r++) { const g = slope(...p), d = clamp(at(...p), -cell * .5, cell * .5); p = p.map((q, a) => q - g[a] * d); } pts.set(key, p = [...p, ...slope(...p)]); return p; };
  const out = [];
  for (let k = 1; k < C - 1; k++) for (let j = 1; j < B - 1; j++) for (let i = 1; i < A - 1; i++) { const f = v[id(i, j, k)] < 0; for (let a = 0; a < 3; a++) {
    const u = [i, j, k]; u[a]++; if (f === v[id(...u)] < 0) continue; const b = (a + 1) % 3, c = (a + 2) % 3, q = (x, y) => { const w = [i, j, k]; w[b] -= x; w[c] -= y; return point(...w); }, l = [q(1, 1), q(0, 1), q(0, 0), q(1, 0)]; if (!f) l.reverse();
    out.push(...l[0], ...l[1], ...l[2], ...l[0], ...l[2], ...l[3]); } }
  return out;
}

const Hands = (() => {
  const ROWS = [.138, .046, -.046, -.132], FAT = [.049, .052, .049, .043];
  /* o: outwards, the way the back of the hand faces. a, b: half the depth and half the width of what is held */
  function closed(a, b, { trigger = false, cup = false, out = false, along = false, tight = 1 } = {}) {
    const g = [{ k: .07, l: [] }], add = (l, r, k = .02) => g.push({ k, l: l.slice(1).map((p, i) => [l[i], p, r * (1.04 - i * .06), r * (.98 - i * .06)]) });
    ROWS.forEach((y, i) => { const r = FAT[i], R = b + r, d = a + r, w = y * .96;
      g[0].l.push([[R * .62, y * .5, -a - .1], [R * 1.02, y, a * .3], .066, .056]);
      if (out && !i) return add([[R, y, a * .4], [R * .7, y, a + .12], [-.1, y, a + .11], [-.27, y, a + .06]], r * .92);
      if (along && !i) return add([[R, y, a * .4], [R, y + .03, a + .13], [R * .9, y + .035, a + .25], [R * .75, y + .03, a + .35]], r * .92);
      if (trigger && !i) return add([[R, y, a * .4], [R * .98, y + .02, a + .13], [R * .62, y + .025, a + .22], [.0, y + .025, a + .215]], r * .92);
      const s = i === 3 ? .95 : 1; add([[R * 1.02, y, a * .3], [R * .88, w, d * s], [-R * (cup ? .7 : .55), w, d * s], cup ? [-R * .95, w, a * .8] : [-R * tight, w, a * .02]], r); });
    const W = [b * .55, 0, -a - .1]; g[0].l.push([W, [b * .45, -.01, -a - .24], .1, .088], [[b * .5, -.06, -a - .09], [b * .8, -.1, -a * .2], .07, .06]);
    if (cup) add([[b * .2, .05, -a - .1], [-b * .35, .13, -a - .07], [-b * 1.15, .17, -a - .035], [-b * 1.75, .185, -a * .85]], .056, .04);
    else add([[b * .4, .04, -a - .1], [-b * .35, .15, -a - .05], [-b - .05, .19, -a * .35], trigger ? [-b - .05, .195, a + .06] : [-b * .75 - .06, .13, a * .95 + .02]], .055, .04);
    return g;
  }
  function open() {
    const g = [{ k: .07, l: [] }], add = (l, r) => g.push({ k: .02, l: l.slice(1).map((p, i) => [l[i], p, r * (1.04 - i * .06), r * (.98 - i * .06)]) });
    ROWS.forEach((y, i) => { const r = FAT[i], L = [.94, 1.04, .98, .8][i], c = 1 + i * .12; g[0].l.push([[0, y * .5, -.1], [.02, y, .1], .062, .054]); add([[.02, y, .1], [.005 - .02 * c, y * 1.02, .1 + .115 * L], [-.05 * c - .01, y, .1 + .2 * L], [-.115 * c, y * .97, .1 + .245 * L]], r); });
    g[0].l.push([[0, 0, -.1], [0, 0, -.24], .098, .088], [[-.015, .06, -.08], [-.03, .1, .02], .062, .05]); add([[-.02, .08, -.06], [-.05, .165, .03], [-.075, .195, .12], [-.1, .185, .19]], .054);
    return g;
  }
  const POSES = { relax: open, fist: () => closed(.045, .035, { tight: 1.1 }), knife: () => closed(.105, .085), gun: () => closed(.125, .09, { trigger: true }), cup: () => closed(.12, .09, { cup: true }), wrap: () => closed(.17, .15), spin: () => closed(.105, .085, { out: true, tight: 1.1 }), loose: () => closed(.16, .13), ready: () => closed(.125, .09, { along: true }) };
  /* where the forearm meets the hand: the same place in every pose, seen from the origin */
  const WRIST = { relax: [0, 0, -.2], fist: [.02, 0, -.24], knife: [.045, 0, -.3], gun: [.045, 0, -.32], cup: [.045, 0, -.32], wrap: [.08, 0, -.36], spin: [.045, 0, -.3], loose: [.07, 0, -.36], ready: [.045, 0, -.32] };
  /* part of the way from one pose to another, in STEPS, as the name of a new pose: every one is a shape of its own, made when it is first needed.
     The points of the fingers move over and keep their distances, so a finger bends and doesn't shrink */
  const STEPS = 6;
  function between(a, b, k) {
    const n = Math.round(clamp(k, 0, 1) * STEPS); if (!n || a === b) return a; if (n === STEPS) return b; const id = [a, b, n].join('~'); if (POSES[id]) return id; const w = n / STEPS, mix = (p, q) => p.map((v, i) => lerp(v, q[i], w));
    WRIST[id] = mix(WRIST[a], WRIST[b]); POSES[id] = () => {
      const A = POSES[a](), B = POSES[b](); return A.map((g, i) => { let end = null; return { k: g.k, l: g.l.map((c, j) => {
        const d = B[i].l[j]; if (!i) return [mix(c[0], d[0]), mix(c[1], d[1]), ...mix(c.slice(2), d.slice(2))]; /* the palm */
        const p = end || mix(c[0], d[0]), far = q => Math.hypot(...q[1].map((v, m) => v - q[0][m])), u = mix(c[1].map((v, m) => (v - c[0][m]) / far(c)), d[1].map((v, m) => (v - d[0][m]) / far(d))), l = lerp(far(c), far(d), w) / (Math.hypot(...u) || 1);
        end = p.map((v, m) => v + u[m] * l); return [p, end, ...mix(c.slice(2), d.slice(2))]; }) }; });
    }; return id;
  }
  const made = {};
  /* 'palm.' before a pose is that hand without its fingers, and lines(pose) are those fingers and the thumb, each a list of [from, to, thickness]. For fingers.js */
  const groups = pose => pose.startsWith('palm.') ? POSES[pose.slice(5)]().slice(0, 1) : POSES[pose](), lines = pose => POSES[pose]().slice(1).map(g => g.l);
  for (const p in POSES) if (WRIST[p]) WRIST['palm.' + p] = WRIST[p];
  function verts(pose, side, fat = 0, fine = false) {
    const skin = c => { const l = smoothSkin(groups(pose).map(g => ({ k: g.k, l: g.l.map(([a, b, ...r]) => [[a[0] * side, a[1], a[2]], [b[0] * side, b[1], b[2]], ...r]) })), c, .035, fat); return l; };
    const v = skin(fine ? .027 : .046); v.low = skin(pose.startsWith('palm.') ? .078 : .062); return v;
  }
  function mesh(pose, side, fat = 0, fine = false) { const n = 'hand.' + pose + (side > 0 ? 'L' : 'R') + (fat || '') + (fine ? '!' : ''); if (!made[n]) { made[n] = 1; Gfx.mesh(n, verts(pose, side, fat, fine)); } return n; }
  /* the wrist of a hand drawn with M, and M itself from a weapon's matrix */
  const wrist = (M, side, pose) => { const [x, y, z] = WRIST[pose], X = x * side; return [0, 1, 2].map(i => M[i] * X + M[4 + i] * y + M[8 + i] * z + M[12 + i]); };
  /* how a hand sits on each weapon, in the space of its model (x to the muzzle, y up, +z on the right): GRIPS in armory.js has the places */
  function place(type, W, off = false) {
    const g = GRIPS[type]; if (!g || off && !g[4]) return null;
    if (!off) { const l = g[3] || 0, s = Math.sin(l), c = Math.cos(l); return [Mat.mul(W, [0, 0, -1, 0, s, c, 0, 0, c, -s, 0, 0, g[0], g[1], 0, 1]), -1, isBlade(type) ? 'knife' : 'gun']; }
    const [x, y, pose, turn = 0] = g[4], s = Math.sin(turn), c = Math.cos(turn);
    if (pose === 'cup') return [Mat.mul(W, [0, -c, s, 0, 1, 0, 0, 0, 0, s, c, 0, x, y, 0, 1]), 1, pose]; /* from below, turned up on the left */
    return [Mat.mul(W, [0, 0, -1, 0, Math.sin(turn), c, 0, 0, c, -s, 0, 0, x, y, 0, 1]), 1, pose];
  }
  const isBlade = t => !(GRIPS[t] && GRIPS[t][4]);
  return { POSES: Object.keys(POSES), STEPS, between, WRIST, lines, verts, mesh, wrist, place };
})();
