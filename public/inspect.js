/* Inspect: turning the gun or knife in your hand to look at its skin, and what your own hands and weapon look like in first person.
   Load between emotes.js and showroom.js. The hub (showroom.js) and the arena (arena.js) both use it.
     Inspect.can(type)                 is it a gun or knife
     Inspect.len(type)                 how many seconds it takes
     Inspect.at(type, t)               where it is t seconds in, or null when it is over (see below)
     Inspect.held(type, c1, c2, H, s, em, ang, q)   heldGun for someone who inspects. H: their hand, ang: the way they face, q: what at() gave
     Inspect.pose(q, ang)              the same for drawChar, to spread into its st
     Inspect.view(o)                   your own weapon and hands in front of the camera
     Inspect.ticks(type, a, b)         plays the clicks between two moments
   In the hub, `ins` is shared: a new number each time someone starts, and null when it is over. */
'use strict';
const Inspect = window.Inspect = (() => {
  const { sin, cos, PI, min, max, hypot, acos } = Math, calm = matchMedia('(prefers-reduced-motion:reduce)'), smooth = k => k * k * (3 - 2 * k);
  const { mul } = Mat;

  /* ---------- the moves ----------
     A row is [seconds, turn, bank, up, spin, lift, slip, fold]; between two rows everything glides.
     turn: 0 points the barrel or blade straight ahead, 1 across to the left, -1 to the right, which shows the other side. bank: rolled about its own length.
     up: how far the front is raised. spin: round the pivot on the model, in turns. lift: thrown up, in model units.
     slip: the hand moves from the grip to the pivot, for spins around a finger. fold: how far a butterfly knife is closed, 1 is shut */
  const LONG = [[0, .85, .1, .3], [1.5, 1.05, -.15, .22], [2.4, -.62, .08, 1], [3.7, -.8, -.1, .92]];
  const SIDE = [[0, .85, .05, .25], [1.1, 1.05, -.12, .2], [1.9, -.62, .06, .8], [2.9, -.82, -.08, .7]];
  const MOVES = {
    rifle: { len: 4.3, rows: LONG, ticks: [.15, 1.9, 3.95] }, carbine: { len: 4.3, rows: LONG, ticks: [.15, 1.9, 3.95] }, smg: { len: 3.9, rows: LONG, ticks: [.15, 1.9, 3.6] }, shotgun: { len: 4.3, rows: LONG, ticks: [.15, 1.9, 3.95] }, sniper: { len: 4.5, rows: LONG, ticks: [.15, 1.9, 4.1] },
    pistol: { len: 3.5, rows: SIDE, ticks: [.12, 1.45, 3.2] },
    /* two turns around the trigger finger, then both sides */
    handcannon: { len: 4.4, pivot: [-.02, -.06], rows: [[0, .95, 0, .1, 0, 0, 0], [.35, 1, 0, .1, 0, 0, 1], [1.35, 1, 0, .15, -2, 0, 1], [1.6, 1, 0, .2, -2, 0, 0], [2.5, 1.05, -.1, .2, -2], [3.2, -.62, .06, .8, -2], [3.9, -.82, -.08, .7, -2]], ticks: [.15, .6, 1.05, 1.5, 4.1] },
    revolver: { len: 4.7, pivot: [-.05, -.08], rows: [[0, .95, 0, .1, 0, 0, 0], [.35, 1, 0, .1, 0, 0, 1], [1.6, 1, 0, .15, -3, 0, 1], [1.85, 1, 0, .2, -3, 0, 0], [2.7, 1.05, -.1, .2, -3], [3.4, -.62, .06, .8, -3], [4.1, -.82, -.08, .7, -3]], ticks: [.15, .55, .95, 1.35, 1.75, 4.4] },
    knife: { len: 3.9, pivot: [-.4, .13], rows: [[0, .9, 0, .35], [1, 1.05, -.1, .3], [1.6, .9, -2.6, .35], [2.4, 1, -3, .3], [3.1, .9, 0, .4, 0, 0, 0]], ticks: [.12, 1.3, 2.8] },
    bowie: { len: 4.3, pivot: [-.05, .1], rows: [[0, .9, 0, .3], [.9, 1, -.1, .3], [1.15, 1, 0, .25, 0, -.12], [1.55, 1, 0, .25, .5, 1.15], [1.95, 1, 0, .25, 1, -.1], [2.15, 1, 0, .3, 1, 0], [2.8, .9, -2.7, .35, 1], [3.7, 1, -3, .3, 1]], ticks: [.12, 1.2, 1.97, 2.5] },
    dagger: { len: 4.1, pivot: [-.1, .15], rows: [[0, .9, 0, .3], [.5, 1, 0, .25, 0, 0, 0], [.75, 1, 0, .25, 0, 0, 1], [1.7, 1, 0, .3, 3, 0, 1], [1.95, 1, 0, .3, 3, 0, 0], [2.6, .9, -2.7, .35, 3], [3.5, 1, -3, .3, 3]], ticks: [.12, .95, 1.25, 1.55, 1.9] },
    karambit: { len: 4.6, pivot: [-.97, -.32], rows: [[0, .9, 0, .2], [.7, 1, -.1, .2, 0, 0, 0], [.95, 1, 0, .2, 0, 0, 1], [2.25, 1, 0, .2, -4, 0, 1], [2.5, 1, 0, .25, -4, 0, 0], [3.2, .9, -2.6, .3, -4], [4, 1, -3, .25, -4]], ticks: [.12, 1.1, 1.4, 1.7, 2, 2.4] },
    butterfly: { len: 4.9, rows: [[0, .95, 0, .3], [.35, 1, 0, .3], [.75, 1, 0, .3, 0, 0, 0, 1], [1.05, 1, -.2, .3, 0, 0, 0, 1], [1.45, 1, 0, .3, 0, 0, 0, 0], [1.6, 1, 0, .3, 0, 0, 0, 0], [1.95, 1, -.4, .3, 0, 0, 0, 1], [2.3, 1, 0, .3, 0, 0, 0, 0], [3, 1.05, -.1, .3], [3.5, .9, -2.7, .35], [4.3, 1, -3, .3]], ticks: [.7, 1.4, 1.9, 2.28, 2.36] }
  };
  const can = type => typeof type === 'string' && Object.hasOwn(MOVES, type), len = type => can(type) ? MOVES[type].len : 0;
  /* { k: 0 as it is normally held, 1 held up to look at, and the seven numbers of a row by name } */
  function at(type, t) {
    const m = can(type) && MOVES[type]; if (!m || !(t >= 0) || t >= m.len) return null; const l = m.rows, still = calm.matches; /* asked for less motion: held up to look at, and nothing else */
    const k = min(1, t / .35, (m.len - t) / .4); let i = 0; if (still) t = 0; while (i < l.length - 1 && l[i + 1][0] <= t) i++;
    const a = l[i], b = l[i + 1] || a, w = b === a ? 0 : (t - a[0]) / (b[0] - a[0]), wild = (a[4] || 0) !== (b[4] || 0), e = smooth(w), q = j => lerp(a[j] || 0, b[j] || 0, j === 4 ? lerp(w, e, .5) : e), sway = still ? 0 : 1;
    return { type, k: still ? +(k > 0) : smooth(max(0, k)), turn: q(1) + sin(t * 1.3) * .02 * sway, bank: q(2), up: q(3) + sin(t * 1.9) * .015 * sway, spin: q(4) * TAU, lift: q(5), slip: q(6), fold: q(7), fast: wild, pivot: m.pivot };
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

  /* ---------- drawing the weapon. M: where the model is before its own tricks ---------- */
  const PA = [-.16, .23], PB = [-.16, .04], about = ([x, y], a, up = 0) => mul(T(x, y + up, 0, 1, 1, 1, 0, 0, a), T(-x, -y, 0));
  function weapon(type, c1, c2, M, em, q) {
    if (!Armory.ready) return; const f = FINISH[c1 + c2] || [4, '#15171b'], put = (n, W) => Armory.put(n, W, c1, c2, f[1], f[0], .12, em); if (!q) return put(type, M);
    if (q.pivot && (q.spin || q.lift)) M = mul(M, about(q.pivot, q.spin * q.k, q.lift * q.k)); if (type !== 'butterfly' || !q.fold) return put(type, M);
    /* the lower handle stays in the hand. The blade swings back over it, and the other handle swings twice as far to end up beside it */
    const a = q.fold * PI, B = mul(M, about(PB, a)); put('butterfly1', M); put('butterfly0', B); put('butterfly2', mul(B, about(PA, a)));
  }
  /* the weapon turned for looking at, within a space where +z is ahead and +x to the left. x y z: where the grip goes */
  const looked = (S, q, x, y, z, s, g) => mul(mul(S, T(x, y, z, s, s, s, -PI / 2 + q.turn * PI / 2, q.bank, q.up)), T(-g[0], -g[1], 0));
  /* in the hand H of someone who faces ang: where the model is while they inspect it, before spins and throws */
  const place = (type, H, s, ang, q) => { const z = hypot(H[0], H[1], H[2]); return between(heldAt(type, H, s), looked(T(H[12], H[13], H[14], z, z, z, ang), q, 0, 0, 0, s, GRIPS[type]), q.k); };
  function held(type, c1, c2, H, s, em, ang, q) { if (!q || !H) return heldGun(type, c1, c2, H, s, em); weapon(type, c1, c2, place(type, H, s, ang, q), em, q); }
  /* what drawChar needs to know, so that the arm and the hand go along */
  const pose = (q, ang) => q ? { inspect: q.k, put: H => place(q.type, H, .5, ang, q) } : null;

  /* how a weapon sits in view: size, and place from the eye (x to the left). x and y: added sway, wall: 0..1 pulled in and tipped up because something is in the way */
  const SITS = { pistol: [.42, -.25, -.27, .82], handcannon: [.42, -.25, -.28, .82], revolver: [.42, -.25, -.27, .8], smg: [.32, -.25, -.26, .8], rifle: [.3, -.24, -.26, .86], carbine: [.3, -.24, -.26, .84], shotgun: [.3, -.24, -.25, .88], sniper: [.28, -.24, -.27, .88] };
  function rest(type, x = 0, y = 0, wall = 0) { const g = SITS[type]; return g ? T(g[1] + x, g[2] + y - wall * .1, g[3] - wall * .1, g[0], g[0], g[0], -PI / 2, 0, wall * .9) : T(-.27 + x, -.24 + y - wall * .08, .74 - wall * .12, .36, .36, .36, -PI / 2 + .25, 0, .75); }

  /* ---------- your own hands ----------
     o: { C: the camera as a matrix (+z ahead, +x left), M: where the weapon is when nobody inspects it, type, c1, c2, q: what at() gave or null, look, c: the player's colour, tm, em } */
  const LONGS = /^(rifle|carbine|smg|shotgun|sniper)$/;
  function view(o) {
    const { C, type, q } = o; let M = o.M;
    if (q) { const s = hypot(M[0], M[1], M[2]), long = LONGS.test(type), g = GRIPS[type], tall = clamp((.95 - Gfx.w / Gfx.h) / .5, 0, 1); M = between(M, looked(C, q, long ? -.2 : -.12, long ? -.2 : -.17, (long ? 1.02 : .82) + tall * .25, s, g), q.k); }
    weapon(type, o.c1, o.c2, M, o.em, q); hands(o, M, q);
  }
  const taper = (a, b, w, col, em) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2], l = hypot(x, y, z) || .001; Gfx.draw('b.low', T((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, l, w, Math.atan2(x, z), acos(clamp(y / l, -1, 1))), col, em); };
  /* the hands of hands.js on the weapon, and an arm from each wrist to an elbow below the screen */
  function hands(o, M, q) {
    const { look, c: ci, tm, C } = o, fore = Body.tones(look, ci, tm).fore, g = GRIPS[o.type], p = q && q.pivot, k = q && p ? q.slip * q.k : 0, was = Gfx.far, out = (x, y, z) => [0, 1, 2].map(i => C[i] * x + C[4 + i] * y + C[8 + i] * z + C[12 + i]); Gfx.far = true;
    const main = Body.holding(o.type, k ? mul(M, T((p[0] - g[0]) * k, (p[1] - g[1]) * k, 0)) : M, { look, ci, tm, main: true }).main; if (main) taper(out(-.42, -.62, .3), main, .14, fore);
    /* the other hand lets go of a pistol for the whole move, and of a long gun while its right side is shown, or the arm would be in the way */
    const away = !q ? 0 : LONGS.test(o.type) ? q.k * smooth(clamp((.7 - q.turn) / .7, 0, 1)) : q.k; if (!SITS[o.type] || away > .98) { Gfx.far = was; return; }
    const [x, y, z] = [0, 1, 2].map(i => C[i] * .25 * away - C[4 + i] * .8 * away), off = Body.holding(o.type, mul(T(x, y, z), M), { look, ci, tm, off: true }).off; if (off) taper(out(.34, -.62 - .8 * away, .34), off, .14, fore); Gfx.far = was;
  }
  return { can, len, at, held, pose, view, rest, SITS, ticks, MOVES };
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
  Hub.wear('ins', { step(a, v) { now(a, v); }, pose(a, v) { const q = !a.fx && now(a, v); return Inspect.pose(q, a.ang); } });
  function stop() { if (t0 < 0) return; t0 = -1; Hub.share('ins', null); const m = mode; mode = null; if (m) Hub.release(m); }
  function start() {
    const me = Hub.me, type = me && typeOf(me); if (!type) return; if (Hub.mode && Hub.mode !== mode) return; if (!Inspect.can(type)) return toast('Hold a gun or a knife to inspect it'); if (me.fx) return toast('Put it down first');
    t0 = sec(); was = 0; what = me.hd; Hub.share('ins', ++n); if (Hub.view.first || mode) return; if (!me.on) return;
    /* seen from outside: turn round to the camera, which comes closer. Walking away ends it */
    let t = 0, free = false; const m = mode = Hub.take({
      id: 'inspect', exit: 'Stop', buttons: [{ id: 'inspect', label: 'Again', key: 'KeyI', big: false, press: start }],
      key(code, down) { if (code !== 'KeyP') return false; if (down) { Hub.release(m); Hub._.press('view'); } return true; },
      move(p, input, dt) {
        t += dt; const l = Math.hypot(input.x, input.z), f = Math.min(1, dt * 9), d = Hub.view.yaw + Math.PI - .35 - p.ang; if (l < .1) free = true; if (input.jump || l > .3 && (free || t > .4)) return Hub.release(m);
        p.ang += Math.atan2(Math.sin(d), Math.cos(d)) * f; p.vx = p.vz = 0; const g = Hub.ground(p.x, p.z, Math.max(p.y, 0)); p.y = Math.max(g, p.y - dt * 9); p.vy = 0; p.on = true;
      },
      close: 2.5, leave() { if (mode === m) { mode = null; stop(); } }
    });
    me.vx = me.vz = 0;
  }
  Inspect.stop = stop; /* shooting ends it */
  Hub.button({ id: 'inspect', label: 'Inspect', key: 'KeyI', show: () => !!Hub.me && !Hub.me.fx && Inspect.can(typeOf(Hub.me)), press: start });
  Hub.world({ step() { if (t0 < 0) return; const me = Hub.me, t = sec() - t0; if (!me || me.fx || me.hd !== what || t >= Inspect.len(typeOf(me)) || Hub.mode && Hub.mode !== mode) return stop(); Inspect.ticks(typeOf(me), was, t); was = t; } });
  Hub.onLeave(() => { t0 = -1; mode = null; });
})();
