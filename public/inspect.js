/* Inspect: turning the gun or knife in your hand to look at its skin, and what your own hands and weapon look like in first person.
   Load between emotes.js and showroom.js. The hub (showroom.js) and the arena (arena.js) both use it.
     Inspect.can(type)                 is it a gun or knife
     Inspect.len(type)                 how many seconds it takes
     Inspect.at(type, t)               where it is t seconds in, or null when it is over (see below)
     Inspect.held(type, c1, c2, H, s, em, ang, q)   heldGun for someone who inspects. H: their hand, ang: the way they face, q: what at() gave
     Inspect.pose(q)                   the same for drawChar, to spread into its st
     Inspect.blade(type, x, y, z, q)   a knife held ready in first person, moved and turned by an arm
     Inspect.view(o)                   your own weapon and hands in front of the camera
     Inspect.ticks(type, a, b)         plays the clicks between two moments
   In the hub, `ins` is shared: a new number each time someone starts, and null when it is over. */
'use strict';
const Inspect = window.Inspect = (() => {
  const { sin, cos, PI, min, max, hypot, acos, abs } = Math, calm = matchMedia('(prefers-reduced-motion:reduce)'), smooth = k => k * k * (3 - 2 * k);
  const { mul } = Mat;

  /* ---------- the moves ----------
     The arm leads and the weapon follows, so nothing can bend further than a real arm does. A row is
     [seconds, yaw, pitch, roll, bend, side, spin, lift, slip, fold]; between two rows everything glides.
     yaw, pitch: where the forearm points, 0 is straight ahead, + to the left and up. roll: the forearm turned about its own length, 0 with the thumb on top,
     + until the palm is up, - until it is down (at most 1.6 each way). bend: the wrist towards the palm (at most .8), side: towards the thumb (at most .35, and .6 back).
     spin: the weapon round its pivot on the model, in turns. lift: thrown up, in model units.
     slip: it moves from the closed hand onto the index finger, for spins. fold: how far a butterfly knife is closed, 1 is shut.
     First the forearm lies across the chest and shows one side, then it is raised and turned over, which shows the other */
  const LONG = [[0, .9, .3, 0], [1.4, 1.1, .22, .15, .15], [2.4, .7, .85, -1.25, 0], [3.7, .85, .95, -1.45, -.15]];
  const SIDE = [[0, .85, .35, .05], [1.1, 1.1, .25, .2, .2], [1.95, .45, .85, -1.25, 0], [2.9, .6, .95, -1.5, -.15]];
  /* a blade is up in the fist, so turning the forearm swings it from one side to the other */
  const flip = (t, ...s) => [[t, .55, .7, -1.15, 0, 0, ...s], [t + .7, .65, .8, -1.45, .1, 0, ...s], [t + 1.6, .35, .75, .9, 0, 0, ...s], [t + 2.5, .3, .85, 1.15, .1, .1, ...s]];
  const MOVES = {
    rifle: { len: 4.3, rows: LONG, ticks: [.15, 1.9, 3.95] }, carbine: { len: 4.3, rows: LONG, ticks: [.15, 1.9, 3.95] }, smg: { len: 3.9, rows: LONG, ticks: [.15, 1.9, 3.6] }, shotgun: { len: 4.3, rows: LONG, ticks: [.15, 1.9, 3.95] }, sniper: { len: 4.5, rows: LONG, ticks: [.15, 1.9, 4.1] },
    pistol: { len: 3.5, rows: SIDE, ticks: [.12, 1.45, 3.2] },
    /* two or three turns around the trigger finger, then both sides */
    handcannon: { len: 4.4, pivot: [-.02, -.06], rows: [[0, .95, .3, 0], [.35, 1, .35, 0, 0, 0, 0, 0, 1], [1.35, 1, .35, 0, 0, 0, -2, 0, 1], [1.6, 1, .3, 0, 0, 0, -2], [2.4, 1.1, .25, .2, .2, 0, -2], [3.2, .45, .85, -1.25, 0, 0, -2], [3.9, .6, .95, -1.5, -.15, 0, -2]], ticks: [.15, .6, 1.05, 1.5, 4.1] },
    revolver: { len: 4.7, pivot: [-.05, -.08], rows: [[0, .95, .3, 0], [.35, 1, .35, 0, 0, 0, 0, 0, 1], [1.6, 1, .35, 0, 0, 0, -3, 0, 1], [1.85, 1, .3, 0, 0, 0, -3], [2.6, 1.1, .25, .2, .2, 0, -3], [3.4, .45, .85, -1.25, 0, 0, -3], [4.1, .6, .95, -1.5, -.15, 0, -3]], ticks: [.15, .55, .95, 1.35, 1.75, 4.4] },
    knife: { len: 3.7, rows: flip(.2), ticks: [.12, 1.3, 2.8] },
    /* thrown up out of an open hand, once round and caught by the handle */
    bowie: { len: 5, pivot: [-.05, .1], rows: [[0, .7, .35, 0], [.35, .75, .2, 0, 0, -.2], [.55, .75, .4, 0, 0, .1, 0, 0], [.95, .75, .42, 0, 0, .1, .5, 1.1], [1.35, .75, .4, 0, 0, .1, 1, 0], [1.5, .75, .24, 0, 0, -.2, 1, 0], ...flip(2.1, 1)], ticks: [.12, .55, 1.37, 2.9] },
    dagger: { len: 5, pivot: [-.1, .15], rows: [[0, .7, .35, 0], [.35, .75, .2, 0, 0, -.2], [.55, .75, .4, 0, 0, .1, 0, 0], [.98, .75, .42, 0, 0, .1, 1, 1], [1.4, .75, .4, 0, 0, .1, 2, 0], [1.55, .75, .24, 0, 0, -.2, 2, 0], ...flip(2.1, 2)], ticks: [.12, .55, 1.42, 2.9] },
    karambit: { len: 5.3, pivot: [-.97, -.32], rows: [[0, .8, .4, 0], [.5, .95, .4, 0, 0, 0, 0, 0, 0], [.8, .95, .4, 0, 0, 0, 0, 0, 1], [2.1, .95, .4, 0, 0, 0, -4, 0, 1], [2.4, .9, .4, 0, 0, 0, -4], ...flip(2.9, -4)], ticks: [.12, 1.1, 1.4, 1.7, 2, 2.4] },
    /* flicks of the wrist open and shut it */
    butterfly: { len: 5.4, rows: [[0, .6, .4, -.5], [.35, .7, .4, -.6, 0, -.3], [.75, .75, .45, -.5, .1, .25, 0, 0, 0, 1], [1.05, .75, .4, -.7, .3, 0, 0, 0, 0, 1], [1.45, .7, .4, -.6, -.1, -.3], [1.6, .7, .4, -.6, 0, -.25], [1.95, .75, .45, -.5, .3, .25, 0, 0, 0, 1], [2.3, .7, .4, -.6, 0, -.3], ...flip(2.8)], ticks: [.7, 1.4, 1.9, 2.28, 2.36] }
  };
  const can = type => typeof type === 'string' && Object.hasOwn(MOVES, type), len = type => can(type) ? MOVES[type].len : 0;
  /* { k: 0 as it is normally held, 1 held up to look at, and the numbers of a row by name } */
  function at(type, t) {
    const m = can(type) && MOVES[type]; if (!m || !(t >= 0) || t >= m.len) return null; const l = m.rows, still = calm.matches; /* asked for less motion: held up to look at, and nothing else */
    const k = min(1, t / .35, (m.len - t) / .4); let i = 0; if (still) t = 0; while (i < l.length - 1 && l[i + 1][0] <= t) i++;
    const a = l[i], b = l[i + 1] || a, w = b === a ? 0 : (t - a[0]) / (b[0] - a[0]), wild = (a[6] || 0) !== (b[6] || 0), e = smooth(w), q = j => lerp(a[j] || 0, b[j] || 0, j === 6 ? lerp(w, e, .5) : e), sway = still ? 0 : 1;
    /* a throw goes up fast and slows down on the way, as anything that falls does */
    const fly = (a[7] || 0) < (b[7] || 0) ? lerp(a[7] || 0, b[7], w * (2 - w)) : lerp(a[7] || 0, b[7] || 0, w * w);
    const ease = still ? 0 : max(min(.7, abs((b[3] || 0) - (a[3] || 0)) * .4), (a[9] || 0) !== (b[9] || 0) ? .8 : 0) * 4 * w * (1 - w);
    return { type, ease, k: still ? +(k > 0) : smooth(max(0, k)), yaw: q(1) + sin(t * 1.3) * .02 * sway, pitch: q(2) + sin(t * 1.9) * .015 * sway, roll: q(3), bend: q(4), side: q(5), spin: q(6) * TAU, lift: fly, slip: q(8), fold: q(9), fast: wild, pivot: m.pivot };
  }
  function ticks(type, a, b) { if (can(type)) for (const [i, t] of MOVES[type].ticks.entries()) if (t > a && t <= b) Snd.tone(i % 2 ? 2100 : 1500, .035, 'triangle', .35, 900); }

  /* ---------- from one place and angle to another ---------- */
  function quat(m) { /* of a matrix without stretching */
    const s = hypot(m[0], m[1], m[2]) || 1, [a, b, c, , d, e, f, , g, h, i] = [...m].map(v => v / s), t = a + e + i; let q;
    if (t > 0) { const r = Math.sqrt(t + 1) * 2; q = [(f - h) / r, (g - c) / r, (b - d) / r, r / 4]; } else if (a > e && a > i) { const r = Math.sqrt(1 + a - e - i) * 2; q = [r / 4, (d + b) / r, (g + c) / r, (f - h) / r]; }
    else if (e > i) { const r = Math.sqrt(1 + e - a - i) * 2; q = [(d + b) / r, r / 4, (h + f) / r, (g - c) / r]; } else { const r = Math.sqrt(1 + i - a - e) * 2; q = [(g + c) / r, (h + f) / r, r / 4, (b - d) / r]; } return q;
  }
  function between(A, B, k) {
    if (k <= 0) return A; if (k >= 1) return B; const a = quat(A); let b = quat(B), d = a.reduce((s, v, i) => s + v * b[i], 0); if (d < 0) { b = b.map(v => -v); d = -d; }
    const w = acos(min(1, d)), u = w < .001 ? 1 - k : sin((1 - k) * w) / sin(w), v = w < .001 ? k : sin(k * w) / sin(w), q = a.map((n, i) => n * u + b[i] * v), l = hypot(...q), [x, y, z, n] = q.map(c => c / l), s = lerp(hypot(A[0], A[1], A[2]), hypot(B[0], B[1], B[2]), k);
    return new Float32Array([(1 - 2 * (y * y + z * z)) * s, 2 * (x * y + z * n) * s, 2 * (x * z - y * n) * s, 0, 2 * (x * y - z * n) * s, (1 - 2 * (x * x + z * z)) * s, 2 * (y * z + x * n) * s, 0, 2 * (x * z + y * n) * s, 2 * (y * z - x * n) * s, (1 - 2 * (x * x + y * y)) * s, 0, lerp(A[12], B[12], k), lerp(A[13], B[13], k), lerp(A[14], B[14], k), 1]);
  }

  /* ---------- the arm ----------
     All of it for the right hand, in a space where +z is ahead, +x to the left and +y up */
  /* which way the hand faces, without its place, as in hands.js. and the way the forearm points */
  const facing = q => mul(T(0, 0, 0, 1, 1, 1, q.yaw, -q.pitch, q.roll), T(0, 0, 0, 1, 1, 1, q.bend, -q.side)), ahead = q => [sin(q.yaw) * cos(q.pitch), sin(q.pitch), cos(q.yaw) * cos(q.pitch)];
  const own = type => SITS[type] ? 'gun' : 'knife', FINGER = [.19, .138, .16], I4 = T(0, 0, 0);
  /* a hand of size s with its wrist at w */
  const handAt = (w, F, s, pose) => { const W = Hands.WRIST[pose]; return mul(mul(T(...w), F), T(0, 0, 0, s, s, s)).map((v, i, m) => i < 12 || i > 14 ? v : v + m[i - 12] * W[0] - m[i - 8] * W[1] - m[i - 4] * W[2]); };
  /* the weapon as the hand sees it: in the fist, or by its pivot on the index finger */
  function inHand(type, q) {
    const P = Hands.place(type, I4)[0], R = new Float32Array([P[0], P[4], P[8], 0, P[1], P[5], P[9], 0, P[2], P[6], P[10], 0, 0, 0, 0, 1]), k = q && q.pivot ? q.slip * q.k : 0, by = (x, y) => [0, 1, 2].map(i => R[i] * x + R[4 + i] * y);
    const g = by(P[12], P[13]), p = q && q.pivot ? by(...q.pivot) : g; for (let i = 0; i < 3; i++) R[12 + i] = lerp(-g[i], FINGER[i] - p[i], k);
    return q && q.pivot && q.spin ? mul(R, about(q.pivot, (q.spin - TAU * Math.round(q.spin / TAU)) * q.k)) : R;
  }
  /* the fingers: they open under something in the air and close as it comes down, straighten the index finger for a spin, take it off the trigger while a gun is looked at,
     and let go a little each time the weapon is turned over */
  function poseOf(type, q) {
    const gun = own(type) === 'gun', base = gun ? 'ready' : 'knife'; if (!q) return own(type); if (q.lift > .01) return Hands.between(base, 'relax', q.lift / .3 * q.k); if (q.slip > .01) return Hands.between(base, 'spin', q.slip * 1.3 * q.k);
    return q.ease > .08 && q.k > .99 ? Hands.between(base, 'loose', q.ease) : gun ? Hands.between('gun', 'ready', q.k) : base;
  }
  /* the arm of someone who inspects. S: the space, M: where the weapon is while nobody inspects it, w: where the wrist should be, a: the shoulder, up, low: how long the two halves of
     the arm are, s: the size of the hand, free: how much further or nearer than `up` the elbow may be. Returns the weapon, the hand to draw, and the wrist and elbow, seen from S */
  function reach(S, M, type, q, w, a, up, low, s, free = 0) {
    const d = ahead(q), e = w.map((v, i) => v - d[i] * low - a[i]), l = hypot(...e) || 1, r = clamp(l, up - free, up + free) / l, E = e.map((v, i) => a[i] + v * r), pose = own(type), at = E.map((v, i) => v + d[i] * low);
    const H = between(mul(M, Hands.place(type, I4)[0]), mul(S, handAt(at, facing(q), s, pose)), q.k), shown = poseOf(type, q), n = Hands.WRIST[pose], m = Hands.WRIST[shown];
    const W = mul(H, inHand(type, q)); W[13] += q.lift * q.k * hypot(H[0], H[1], H[2]); return { W, hand: shown === pose ? H : mul(H, T(m[0] - n[0], n[1] - m[1], n[2] - m[2])), pose: shown, wrist: at, elbow: E };
  }

  /* ---------- drawing the weapon ---------- */
  const PA = [-.16, .23], PB = [-.16, .04], about = ([x, y], a) => mul(T(x, y, 0, 1, 1, 1, 0, 0, a), T(-x, -y, 0));
  function weapon(type, c1, c2, M, em, q) {
    if (!Armory.ready) return; const f = FINISH[c1 + c2] || [4, '#15171b'], put = (n, W) => Armory.put(n, W, c1, c2, f[1], f[0], .12, em); if (type !== 'butterfly' || !q || !q.fold) return put(type, M);
    /* the lower handle stays in the hand. The blade swings back over it, and the other handle swings twice as far to end up beside it */
    const a = q.fold * PI, B = mul(M, about(PB, a)); put('butterfly1', M); put('butterfly0', B); put('butterfly2', mul(B, about(PA, a)));
  }
  /* someone seen from outside: drawChar has already worked out where the weapon is (H.weapon), see pose */
  function held(type, c1, c2, H, s, em, ang, q) { if (!q || !H || !H.weapon) return heldGun(type, c1, c2, H, s, em); weapon(type, c1, c2, H.weapon, em, q); }
  /* what drawChar needs to know, so that the arm goes along. The arm is held lower than in first person, or the weapon would be in the face. put(U, H, a, len): U: the chest, H: the hand as it is otherwise, a: the shoulder, len: half an arm */
  const pose = q => q ? { inspect: q.k, put: (U, H, a, len) => reach(U, heldAt(q.type, H, .5), q.type, { ...q, pitch: q.pitch * .7, yaw: q.yaw + max(0, -q.roll) * .15 }, SITS[q.type] ? [-.2, .13, .5] : [-.14, .17, .5], a, len, len, .5) } : null;

  /* how a weapon sits in view: size, and place from the eye (x to the left). x and y: added sway, wall: 0..1 pulled in and tipped up because something is in the way */
  const SITS = { pistol: [.42, -.25, -.27, .82], handcannon: [.42, -.25, -.28, .82], revolver: [.42, -.25, -.27, .8], smg: [.32, -.25, -.26, .8], rifle: [.3, -.24, -.26, .86], carbine: [.3, -.24, -.26, .84], shotgun: [.3, -.24, -.25, .88], sniper: [.28, -.24, -.27, .88] };
  function rest(type, x = 0, y = 0, wall = 0) { const g = SITS[type]; return g ? T(g[1] + x, g[2] + y - wall * .1, g[3] - wall * .1, g[0], g[0], g[0], -PI / 2, 0, wall * .9) : blade(type, x, y - wall * .08, -wall * .12, { pitch: .5 + wall * .5 }); }
  /* a knife held ready. x y z: moved from there, and any of yaw, pitch, roll, bend and side as in a row of a move */
  const READY = { yaw: .3, pitch: .5, roll: -.45, bend: .1, side: -.5 };
  const blade = (type, x = 0, y = 0, z = 0, q = {}) => mul(handAt([-.27 + x, -.33 + y, .64 + z], facing({ ...READY, ...q }), .36, 'knife'), inHand(type));

  /* ---------- your own hands ----------
     o: { C: the camera as a matrix (+z ahead, +x left), M: where the weapon is when nobody inspects it, type, c1, c2, q: what at() gave or null, look, c: the player's colour, tm, em } */
  const LONGS = /^(rifle|carbine|smg|shotgun|sniper)$/, SHOULDER = [-.34, -.52, -.05], ELBOW = [-.42, -.62, .3];
  const spot = (C, p) => [0, 1, 2].map(i => C[i] * p[0] + C[4 + i] * p[1] + C[8 + i] * p[2] + C[12 + i]);
  /* the shapes of the hand that a move goes through take a moment to make, so they are made one by one before they are needed: in first person, one in a frame */
  const queued = new Set(), queue = [];
  function warm(type, look, ci, tm) {
    const L = Body.read(look), key = type + (L.gloves ? L.gloves.type : ''); if (!queued.has(key)) { queued.add(key); const n = new Set(); for (let t = 0; t < len(type); t += .015) n.add(poseOf(type, at(type, t))); n.delete(own(type)); for (const p of n) queue.push([-1, p]); if (LONGS.test(type)) for (let i = 1; i <= Hands.STEPS; i++) queue.push([1, Hands.between('cup', 'relax', i / Hands.STEPS)]); }
    if (queue.length) Body.hand(T(0, -500, 0, .001), ...queue.shift(), look, ci, tm, true);
  }
  function view(o) {
    const { C, type, q, look, c: ci, tm } = o, s = hypot(o.M[0], o.M[1], o.M[2]), tall = clamp((.95 - Gfx.w / Gfx.h) / .5, 0, 1), was = Gfx.far, col = Body.tones(look, ci, tm); Gfx.far = true; warm(type, look, ci, tm); let W = o.M, e = ELBOW, hand = mul(W, Hands.place(type, I4)[0]), pose = own(type);
    if (q) { const r = reach(C, W, type, q, LONGS.test(type) ? [-.24, -.27, .82 + tall * .2] : SITS[type] ? [-.2, -.25, .7 + tall * .2] : [-.2 + sin(max(0, q.roll)) * .26, -.27, .86 + tall * .2], SHOULDER, .52, .55, s, .2); W = r.W; hand = r.hand; pose = r.pose; e = ELBOW.map((v, i) => lerp(v, r.elbow[i], q.k)); }
    Gfx.far = was; weapon(type, o.c1, o.c2, W, o.em, q); Gfx.far = true;
    const el = limb(Body.hand(hand, -1, pose, look, ci, tm, true), spot(C, e), hand, col.fore); if (q) bone('b.limb', spot(C, SHOULDER), el, .15, col.sleeve);
    /* the other hand goes along with a long gun until it is turned over. It lets go of a pistol at once, and drops out of view */
    const away = !q ? 0 : LONGS.test(type) ? q.k * smooth(clamp(-q.roll / .6, 0, 1)) : q.k; if (SITS[type] && away < .98) {
      const [x, y, z] = [0, 1, 2].map(i => C[i] * .25 * away - C[4 + i] * .8 * away), l = Hands.place(type, mul(T(x, y, z), LONGS.test(type) ? W : o.M), true); if (away && l[2] === 'cup') l[2] = Hands.between('cup', 'relax', away * 2.5); limb(Body.hand(...l, look, ci, tm, true), spot(C, [.34, -.62 - .8 * away, .34]), l[0], col.fore); }
    Gfx.far = was;
  }
  function bone(m, a, b, w, col) { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2], l = hypot(x, y, z) || .001; Gfx.draw(m, T((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, l + w * .3, w, Math.atan2(x, z), acos(clamp(y / l, -1, 1))), col); }
  /* a forearm from the wrist w towards the elbow e, but never at more than BENT to the hand H. Returns where the elbow ended up */
  const BENT = .7;
  function limb(w, e, H, col) {
    const s = hypot(H[8], H[9], H[10]), h = [H[8] / s, H[9] / s, H[10] / s], v = w.map((n, i) => n - e[i]), l = hypot(...v) || 1, d = v.map(n => n / l), c = clamp(d[0] * h[0] + d[1] * h[1] + d[2] * h[2], -1, 1); let u = d;
    if (c < cos(BENT)) { const p = d.map((n, i) => n - h[i] * c), n = hypot(...p) || 1; u = h.map((n0, i) => n0 * cos(BENT) + p[i] / n * sin(BENT)); }
    const E = w.map((n, i) => n - u[i] * l); bone('b.low', E, w, .14, col); return E;
  }
  return { can, len, at, held, pose, view, rest, blade, between, reach, facing, ahead, SITS, ticks, MOVES };
})();

/* ---------- in the hub ---------- */
(() => {
  const sec = () => performance.now() / 1000, began = new WeakMap(), typeOf = a => a.hd && SKINS[a.hd.s] && SKINS[a.hd.s][0]; let n = Math.floor(Math.random() * 1e6), t0 = -1, was = 0, mode = null, what = null;
  /* how far someone is: counted from when their number was first seen here */
  function now(a, v) {
    if (!Number.isInteger(v)) return null; const type = typeOf(a); if (a === Hub.me) return t0 < 0 || a.hd !== what ? null : Inspect.at(type, sec() - t0);
    let b = began.get(a); if (!b || b.v !== v) began.set(a, b = { v, t: sec() }); return Inspect.at(type, sec() - b.t);
  }
  Inspect.of = a => { const v = a === Hub.me ? n : a.sh && a.sh.ins; return v === undefined ? null : now(a, v); };
  Hub.wear('ins', { step(a, v) { now(a, v); }, pose(a, v) { const q = !a.fx && now(a, v); return Inspect.pose(q); } });
  function stop() { if (t0 < 0) return; t0 = -1; Hub.share('ins', null); const m = mode; mode = null; if (m) Hub.release(m); }
  function start() {
    const me = Hub.me, type = me && typeOf(me); if (!type) return; if (Hub.mode && Hub.mode !== mode) return; if (!Inspect.can(type)) return toast('Hold a gun or a knife to inspect it'); if (me.fx) return toast('Put it down first');
    t0 = sec(); was = 0; what = me.hd; Hub.share('ins', ++n); if (Hub.view.first || mode) return; if (!me.on) return;
    /* seen from outside: turn round to the camera, which comes closer. Walking away ends it */
    let t = 0, free = false; const m = mode = Hub.take({
      id: 'inspect', exit: 'Stop', buttons: [{ id: 'inspect', label: 'Again', key: 'KeyF', big: false, press: start }],
      key(code, down) { if (code !== 'KeyC') return false; if (down) { Hub.release(m); Hub._.press('view'); } return true; },
      move(p, input, dt) {
        t += dt; const l = Math.hypot(input.x, input.z), f = Math.min(1, dt * 9), d = Hub.view.yaw + Math.PI - .35 - p.ang; if (l < .1) free = true; if (input.jump || l > .3 && (free || t > .4)) return Hub.release(m);
        p.ang += Math.atan2(Math.sin(d), Math.cos(d)) * f; p.vx = p.vz = 0; const g = Hub.ground(p.x, p.z, Math.max(p.y, 0)); p.y = Math.max(g, p.y - dt * 9); p.vy = 0; p.on = true;
      },
      close: 2.5, leave() { if (mode === m) { mode = null; stop(); } }
    });
    me.vx = me.vz = 0;
  }
  Inspect.stop = stop; /* shooting ends it */
  Hub.button({ id: 'inspect', label: 'Inspect', key: 'KeyF', show: () => !!Hub.me && !Hub.me.fx && Inspect.can(typeOf(Hub.me)), press: start });
  Hub.world({ step() { if (t0 < 0) return; const me = Hub.me, t = sec() - t0; if (!me || me.fx || me.hd !== what || t >= Inspect.len(typeOf(me)) || Hub.mode && Hub.mode !== mode) return stop(); Inspect.ticks(typeOf(me), was, t); was = t; } });
  Hub.onLeave(() => { t0 = -1; mode = null; });
})();
