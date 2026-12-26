/* Crate Clash fingers that move. Load after hands.js and before body.js.
   A hand near the camera is a palm and fifteen finger joints instead of one fixed shape, so every finger bends by itself. Further away, and in first
   person, it is the fixed shape from hands.js that looks most like it.
   A gesture is seven numbers: how far the index, middle, ring and little finger are bent (0 straight, 1 closed), how far they are spread (0 to 1),
   how far the thumb lies over them (0 to 1) and how far it stands up (0 to 1). NAMES has the usual ones, by name.
     Fingers.free(M, side, gesture)       the parts of an empty hand: { palm, joints: [matrix, ...] }, M as in hands.js
     Fingers.held(M, side, pose, lift)    the same for a hand closed round something in one of the poses of hands.js.
                                          lift: how far each of the five fingers is off the handle, 0 to 1. Below 0 pulls a trigger
     Fingers.flow(id, key, target)        glides to a gesture instead of jumping. id: any object that stays with the person
     Fingers.mood(st)                     what both hands do while standing, running, jumping, sitting and so on, as [left, right] */
'use strict';
const Fingers = (() => {
  const { sin, cos, max, min, hypot, exp, PI } = Math;
  const NAMES = {
    rest: [.2, .26, .32, .38, .1, 0, 0], flat: [0, 0, 0, .02, 0, .15, 0], open: [.02, 0, .02, .06, .8, 0, .15], fist: [1, 1, 1, 1, 0, 1, 0], loose: [.55, .6, .66, .7, 0, .35, 0], point: [0, 1, 1, 1, 0, 1, 0], horns: [0, 1, 1, 0, .3, 1, 0],
    thumb: [1, 1, 1, 1, 0, 0, 1], grab: [.5, .52, .55, .6, .25, .3, 0], ball: [.3, .28, .3, .34, .9, .1, 0], claw: [.45, .45, .48, .5, .9, .2, 0], pinch: [.55, .75, .85, .9, 0, .7, 0], clasp: [.6, .62, .66, .7, 0, .15, .35], snap: [.7, .62, 1, 1, 0, .8, 0], limp: [.32, .38, .42, .46, 0, .05, 0]
  };
  const get = g => typeof g === 'string' ? NAMES[g] || NAMES.rest : g, mix = (a, b, k) => { a = get(a); b = get(b); return a.map((v, i) => v + (b[i] - v) * k); };
  /* a joint: a rounded stick from a to b, r thick, as a matrix */
  const stick = (M, a, b, r) => {
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = hypot(x, y, z) || 1e-6, Y = [x / l, y / l, z / l], q = Math.abs(Y[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let u = [q[1] * Y[2] - q[2] * Y[1], q[2] * Y[0] - q[0] * Y[2], q[0] * Y[1] - q[1] * Y[0]]; const n = hypot(...u); u = u.map(v => v / n);
    const w = [u[1] * Y[2] - u[2] * Y[1], u[2] * Y[0] - u[0] * Y[2], u[0] * Y[1] - u[1] * Y[0]]; return Mat.mul(M, [u[0] * r, u[1] * r, u[2] * r, 0, x, y, z, 0, w[0] * r, w[1] * r, w[2] * r, 0, ...a, 1]);
  };
  /* the shape of one joint: thick 1 at both ends, long 1 between their middles */
  const make = (N, rows) => { const o = [], at = (i, j) => { const [y, r, up] = rows[j], a = i / N * TAU, h = hypot(1, up); return [cos(a) * r, y, sin(a) * r, cos(a) / h, up / h, sin(a) / h]; }; for (let i = 0; i < N; i++) for (let j = 0; j + 1 < rows.length; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j); if (rows[j + 1][1]) o.push(...a, ...b, ...c); if (rows[j][1]) o.push(...a, ...c, ...d); } return o; };
  const JOINT = make(9, [[-.42, 0, -9], [-.3, .62, -1.1], [0, 1, 0], [1, .94, .05], [1.24, .74, .8], [1.38, .4, 2], [1.42, 0, 9]]); JOINT.low = make(6, [[-.35, 0, -9], [-.05, .96, -.3], [1.08, .9, .4], [1.4, 0, 9]]); Gfx.mesh('hand.joint', JOINT);
  /* where each finger starts, how long its three joints are and how thick */
  const ROOTS = [[.138, .97, .049], [.046, 1.08, .052], [-.046, 1.02, .049], [-.132, .84, .043]], LONG = [.118, .092, .062];
  const THUMB = [[[-.02, .08, -.06], [-.05, .165, .03], [-.075, .195, .12], [-.1, .185, .19]], [[-.03, .085, -.05], [-.085, .15, .03], [-.155, .12, .1], [-.165, .045, .135]], [[-.02, .1, -.05], [-.03, .19, .01], [-.035, .285, .03], [-.035, .36, .03]]];
  function free(M, side, g) {
    g = get(g); const joints = [];
    ROOTS.forEach(([y, len, r], i) => { const c = g[i], w = (y * 2.1 + .02) * g[4]; let p = [.02, y, .1], a = .06; [.05 + 1.42 * c, .1 + 1.72 * c, .08 + 1.1 * c].forEach((d, j) => { a += d; const l = LONG[j] * len, q = [p[0] - sin(a) * l, p[1] + sin(w) * cos(a) * l * max(0, 1 - c), p[2] + cos(a) * l]; joints.push([p, q, r * (1.02 - j * .05)]); p = q; }); });
    const T = THUMB[0].map((p, j) => p.map((v, k) => v + (THUMB[1][j][k] - v) * g[5] + (THUMB[2][j][k] - v) * g[6])); for (let j = 0; j < 3; j++) joints.push([T[j], T[j + 1], .055 - j * .0045]);
    return { palm: 'palm.relax', joints: joints.map(([a, b, r]) => stick(M, [a[0] * side, a[1], a[2]], [b[0] * side, b[1], b[2]], r)) };
  }
  const lines = {};
  function held(M, side, pose, lift = [0, 0, 0, 0, 0]) {
    const l = lines[pose] = lines[pose] || Hands.lines(pose), joints = [];
    l.forEach((f, i) => { const k = lift[i] || 0, n = f.length, thumb = i === 4, move = (p, j) => thumb ? [p[0] - .03 * k * j / n, p[1] + .05 * k * j / n, p[2]] : k < 0 ? [p[0], p[1], p[2] + .05 * k * j / n] : [p[0] - .02 * k * max(0, j - 1), p[1], p[2] + [0, .02, .05, .1][j] * k];
      f.forEach(([a, b, r], j) => { a = move(a, j); b = move(b, j + 1); joints.push(stick(M, [a[0] * side, a[1], a[2]], [b[0] * side, b[1], b[2]], r)); }); });
    return { palm: 'palm.' + pose, joints };
  }
  /* ---------- time ---------- */
  const mem = new WeakMap(), calm = matchMedia('(prefers-reduced-motion:reduce)');
  function flow(id, key, to, speed = 13) {
    to = get(to); if (!id || typeof id !== 'object' || calm.matches) return to; let m = mem.get(id); if (!m) mem.set(id, m = {}); const t = performance.now() / 1000, q = m[key]; if (!q || t - q.t > .4 || q.v.length !== to.length) { m[key] = { t, v: [...to] }; return to; }
    const k = 1 - exp(-speed * (t - q.t)); q.t = t; for (let i = 0; i < to.length; i++) q.v[i] += (to[i] - q.v[i]) * k; return q.v;
  }
  const pulse = (t, every, len) => { const u = (t % every + every) % every / len; return u < 1 ? u : -1; }, hump = u => u > 0 && u < 1 ? sin(u * PI) : 0;
  /* fingers one after the other, from the little finger to the index finger */
  const wave = (g, u, by) => g.map((v, i) => i < 4 ? v + by * hump(u * 1.9 - (3 - i) * .28) : v);
  /* breathing: small, slow and different for every finger */
  const alive = (g, t, by = .05) => g.map((v, i) => i < 4 ? v + by * sin(t * 1.25 + i * .8) + by * .5 * sin(t * 2.7 + i * 2.1) : i === 5 ? v + by * .6 * sin(t * .9) : v);
  /* st: run, ph (the phase of the steps), air, fall, sit, sad, cheer, show, punch, both, board, grab, t */
  function mood(st) {
    if (calm.matches) return [st.fist || st.sit > 1 ? NAMES.fist : st.grab ? NAMES.grab : NAMES.rest, st.fist || st.sit > 1 ? NAMES.fist : NAMES.rest]; const t = st.t;
    return [1, -1].map(s => {
      const T = t + (s > 0 ? 0 : 3.3), P = st.punch || 0;
      if (s > 0 && st.grab) return alive(NAMES.grab, T, .03);
      if (P && (st.both || Math.sign(P) === s)) return mix('loose', 'fist', min(1, Math.abs(P) * 2)); if (P) return NAMES.fist;
      if (st.cheer) return mix('open', 'fist', .5 + .5 * sin(t * 6 + s * .6)); if (st.show) return alive(NAMES.open, T * 3, .1);
      if (st.sit > 1) { const u = pulse(T, 5.2, 1.3); return u >= 0 ? wave(NAMES.fist, u, -.4) : NAMES.fist; } /* a new grip on the handlebars or the wheel now and then */
      if (st.sit) { const u = pulse(T, 6.4, 2.4), g = alive(NAMES.rest, T); return u >= 0 ? g.map((v, i) => i < 4 ? v + .34 * hump(u) * max(0, sin(u * 34 + i * .95)) : v) : g; } /* tapping on the knee */
      if (st.air) return alive(mix('open', 'claw', st.fall || 0), T * 4, .06); if (st.board) return alive(NAMES.open, T * 2, .09); if (st.sad) return alive(NAMES.limp, T * .6, .03);
      const u = pulse(T, 7.5, 1.7), g = alive(NAMES.rest, T), idle = u >= 0 ? wave(g, u, .55) : g, r = st.run || 0; return r > .02 ? mix(idle, NAMES.loose.map((v, i) => i < 4 ? v + .16 * sin((st.ph || 0) * s + i * .35) : v), min(1, r * 1.6)) : idle;
    });
  }
  /* the fingers on a handle: a new grip from time to time, a tap on the trigger guard, and the shot */
  function grips(t, gun, fire = 0) {
    if (calm.matches) return [0, 0, 0, 0, 0]; const u = pulse(t, 6.8, 1.5), v = pulse(t + 2.9, 9.5, 1), l = [0, 1, 2, 3].map(i => gun && !i ? 0 : hump(u * 1.9 - (3 - i) * .28) * .75); if (gun) l[0] = fire ? -fire : hump(v * 2) * .5 + hump(v * 2 - 1) * .5; return [...l, hump(u * 1.4 - .3) * .4];
  }
  const HOLDS = new Set(['knife', 'gun', 'cup', 'wrap']); /* poses that held() is meant for */
  return { HOLDS, JOINT, NAMES, get, mix, alive, free, held, flow, mood, grips, pulse, hump };
})();
