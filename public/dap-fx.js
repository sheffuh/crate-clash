/* The timing and the special effects of a dap up. emotes.js runs the dap itself. Load between hub.js and emotes.js.
   Each player presses when a closing ring meets a still one on their own screen, and only how many milliseconds they were
   off is sent. So a slow connection never costs anyone a good dap, and every screen works out the same outcome. */
'use strict';
const DapFx = (() => {
  const { sin, cos, abs, PI, hypot, max, min, exp } = Math;
  const AT = 2.3, BEATS = [.8, 1.3, 1.8], OPEN = .55, LATE = .35, MISSED = 999; /* seconds: when to press, the beeps that lead up to it, how early a press counts, and when it is too late */
  const PERFECT = 45, GOOD = 110, OK = 220; /* most milliseconds off */
  const NAMES = ['Awkward...', 'Dap up', 'Crispy dap up!', 'Legendary dap up!'], TINTS = ['#a9b3b6', '#ffffff', '#ffd257', '#ff8a2e'];
  const sec = () => performance.now() / 1000, out = u => 1 - Math.pow(1 - clamp(u, 0, 1), 3), at = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

  /* ms: milliseconds off, early ones below zero. 3 perfect, 2 good, 1 fair, 0 missed */
  const grade = ms => { const e = abs(ms); return e <= PERFECT ? 3 : e <= GOOD ? 2 : e <= OK ? 1 : 0; };
  const valid = ms => Number.isInteger(ms) && abs(ms) <= MISSED;
  /* the less exact of the two decides: a legendary dap takes two perfect presses */
  const outcome = (a, b) => min(grade(a), grade(b));
  const tell = ms => grade(ms) === 3 ? 'perfect' : abs(ms) >= MISSED ? 'missed' : abs(ms) + ' ms ' + (ms < 0 ? 'early' : 'late');

  /* ---------- the rings to time ---------- */
  function cue(x, y, z, left, mine) {
    const p = Gfx.project(x, y, z); if (p[2] < .5) return; const r = Gfx.w < 700 ? 34 : 42, off = mine === null ? left : -mine / 1000, col = mine === null ? (abs(left) < OK / 1000 ? UI.go : '#ffffff') : ['#ff8478', '#ffffff', '#ffd257', UI.go][grade(mine)];
    const ring = (R, w, c) => { cx.beginPath(); cx.arc(p[0], p[1], max(2, R), 0, TAU); cx.lineWidth = w + 4; cx.strokeStyle = '#0d1011b0'; cx.stroke(); cx.lineWidth = w; cx.strokeStyle = c; cx.stroke(); };
    ring(r, 6, UI.go); if (abs(mine) < MISSED || mine === null) ring(r + off * 105, 5, col);
  }

  /* ---------- the big ones ---------- */
  let blasts = [], jolt = -99, power = 0;
  /* cracks run out from the middle, bending as they go: [x, z, length, direction, width, how far out it starts] */
  function cracks(n) {
    const l = []; for (let i = 0; i < n; i++) { let a = (i + Math.random() * .6) / n * TAU, x = 0, z = 0, d = 0; const far = 3.2 + Math.random() * 3; while (d < far) { const s = .5 + Math.random() * .6; a += (Math.random() - .5) * 1.1; l.push([x + sin(a) * s / 2, z + cos(a) * s / 2, s + .08, a, .2 * (1 - d / far) + .04, d]); x += sin(a) * s; z += cos(a) * s; d += s; } } return l;
  }
  /* the shockwave: a wall of air that leans outwards, 1 wide and 1 high, for any size */
  { const o = [], N = 72, H = [[0, 0], [.012, .3], [.034, .62], [.07, .86], [.12, 1]], P = (i, k) => { const a = -i / N * TAU, R = .5 + H[k][0]; return [cos(a) * R, H[k][1], sin(a) * R, cos(a), -.25, sin(a)]; };
    for (let i = 0; i < N; i++) for (let k = 0; k < H.length - 1; k++) { const a = P(i, k), b = P(i + 1, k), c = P(i + 1, k + 1), d = P(i, k + 1); o.push(...a, ...b, ...c, ...a, ...c, ...d); } Gfx.mesh('shockwave', o);
    /* and a hoop much thinner than the ring in gfx.js, which would grow into a broad band */
    const h = [], Q = (i, k) => { const a = -i / N * TAU, b = k / 5 * TAU, R = .5 + .006 * cos(b); return [cos(a) * R, .5 * sin(b), sin(a) * R, cos(a) * cos(b), sin(b), sin(a) * cos(b)]; };
    for (let i = 0; i < N; i++) for (let k = 0; k < 5; k++) { const a = Q(i, k), b = Q(i + 1, k), c = Q(i + 1, k + 1), d = Q(i, k + 1); h.push(...a, ...b, ...c, ...a, ...c, ...d); } Gfx.mesh('hoop', h); }
  /* it bursts from the hands, waits a blink, then rolls over the ground at an even speed, so people can watch it come. front: how far it is after u seconds */
  const FAR = 42, SPEED = 21, front = u => max(0, u - .07) * SPEED;
  function wave(b, u) {
    const D = Gfx.draw, L = Gfx.glow, R = front(u), k = 1 - at(R, FAR * .45, FAR), Y = b.y + 1;
    /* a white hoop from the hands, facing the camera of the two */
    const was = Gfx.far; Gfx.far = true; /* hoops of light cast no shadow */
    const q = at(u, 0, .4), h = .6 + out(q) * 10; if (q < 1) D('hoop', T(b.x, Y, b.z, h, .3 * (1 - q) + .02, h, b.dir, 0, PI / 2), '#ffffff', 1);
    if (R < .8 || k <= 0) { Gfx.far = was; return; } const H = (1.2 + 2.2 * min(1, R / 7)) * (.35 + .65 * k), g = b.y + .04;
    L('shockwave', T(b.x, g, b.z, R * 2, H, R * 2), b.cols[1], .2 * k); L('shockwave', T(b.x, g, b.z, R * 1.9, H * .7, R * 1.9), b.cols[0], .4 * k); L('shockwave', T(b.x, g, b.z, R * 1.76, H * .4, R * 1.76), b.cols[0], .2 * k);
    /* its bright foot and crest */
    D('hoop', T(b.x, g + .05, b.z, R * 2, .16, R * 2), '#ffffff', 1); L('hoop', T(b.x, g + H, b.z, R * 2.48, .14 * k + .03, R * 2.48), b.cols[1], 1.1 * k); Gfx.far = was;
    /* paving stones leap up as it passes beneath and drop back behind it */
    const gap = Gfx.quality === 'low' ? 2.6 : 1.7; for (let i = Math.ceil((R - 4) / gap); i * gap <= R; i++) { const d = i * gap; if (d < 2.4 || d > 30) continue; const w = (R - d) / 4, up = sin(w * PI) * (1.1 - d / 40), n = Math.round(TAU * d / (gap * 1.25)); for (let j = 0; j < n; j++) { const v = abs(sin(i * 53.1 + j * 17.7)), a = (j + v * .5) / n * TAU, s = .5 + v * .6; if (v > .2) D('box@stone', T(b.x + sin(a) * d, b.y + up * (.35 + v * .75) - .2, b.z + cos(a) * d, s * 1.3, .3, s, a, -.7 * up * v - .15, .5 * (v - .5) * up), v > .6 ? '#7d868d' : '#626b73'); } }
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + b.dir, d = R - .8 - i % 3 * .5; L('ball', T(b.x + sin(a) * d, b.y + .5, b.z + cos(a) * d, 2.6 + d * .1, 1.5, 2.6 + d * .1), '#c8b49a', .05 * k); }
  }
  /* the earthquake. dir: the way the two are facing */
  function quake(x, y, z, dir, cols) {
    blasts.push({ x, y, z, dir, cols, t: sec(), hop: false, cracks: cracks(9), rocks: [...Array(14)].map((_, i) => [(i + Math.random() * .5) / 14 * TAU, 2 + Math.random() * 1.3, .4 + Math.random() * .5, Math.random() * 3]) }); if (blasts.length > 4) blasts.shift();
    const d = Hub.me ? hypot(x - Hub.me.x, z - Hub.me.z) : 99; if (d > 50) return; const v = 1 - d / 60; jolt = sec(); power = v;
    Snd.tone(75, 1.5, 'sine', 2.4 * v, 24); Snd.tone(150, .5, 'sawtooth', .9 * v, 26); Snd.tone(900, .16, 'square', .35 * v, 90); Snd.puff(1.2 * v); Snd.tone(48, 1.6, 'triangle', 1.4 * v, 22, .18); Snd.tone(320, 1.1, 'sine', .5 * v, 34, .08); if (d < 12) buzz([90, 40, 160]);
  }
  Hub.world({
    step() {
      const t = sec(), me = Hub.me; blasts = blasts.filter(b => t - b.t < 8); if (calm.matches || !me) return;
      /* the ground wave lifts whoever stands close, if their hands are free */
      for (const b of blasts) { const d = hypot(b.x - me.x, b.z - me.z); if (b.hop || front(t - b.t) < d) continue; b.hop = true; if (d > 1.5 && d < 16 && !Hub.mode && me.on && abs(me.y - b.y) < 1.5) { me.vy = 5.5 * (1 - d / 24); me.on = false; } }
    },
    draw() {
      const D = Gfx.draw, L = Gfx.glow, now = sec(), still = calm.matches;
      for (const b of blasts) {
        if (!Hub.near(b.x, b.z, 90)) continue; const u = now - b.t, grow = still ? 9 : 26 * u, sink = at(u, 6, 8), heat = 1 - at(u, .6, 4), g = b.y + .05 - sink * .12;
        for (const [x, z, l, a, w, d] of b.cracks) if (d < grow) { D('box', T(b.x + x, g, b.z + z, w * 1.7, .05, l, a), '#14100e'); if (heat > 0) D('box', T(b.x + x, g + .012, b.z + z, w * .7, .05, l, a), b.cols[0], heat); }
        for (const [a, r, s, k] of b.rocks) { const up = out(u / .16) * (1 - sink); D('box@stone', T(b.x + sin(a) * r, b.y + s * (.3 * up - .35), b.z + cos(a) * r, s * 1.5, s, s, a, -.6 * up, .2 * sin(k)), k > 1.5 ? '#7d868d' : '#626b73'); }
        if (still) continue; if (u < 2.2) wave(b, u); if (u > 1.7) continue;
        /* the sonic boom: a dome of air, and rings shooting out to both sides */
        const Y = b.y + 1, f = out(u / 1.2); if (u < .8) L('ball', T(b.x, Y, b.z, 24 * out(u / .8)), b.cols[1], .13 * (1 - u / .8));
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const v = at(u, i * .09, .7 + i * .09), q = out(v) * (4 + i * 3.4) * s, R = 1.5 + out(v) * (7 - i * .9); if (v > 0 && v < 1) L('ring', T(b.x + cos(b.dir) * q, Y + .4, b.z - sin(b.dir) * q, R, .8, R, b.dir, 0, PI / 2), i % 2 ? b.cols[0] : '#ffffff', (1 - v) * .32); }
        const k = 1 - at(u, .25, 1); if (k > 0) { L('cyl', T(b.x, b.y + 14, b.z, 1.7 * k, 28, 1.7 * k), b.cols[1], .5 * k); L('beam', T(b.x, b.y + 14, b.z, 4.6 * k, 28, 4.6 * k), b.cols[0], .4 * k); }
        for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 1.5 + f * (6 + i % 5); L('ball', T(b.x + sin(a) * r, b.y + .4 + f, b.z + cos(a) * r, 1 + f * 2.6), '#c8b49a', .06 * (1 - at(u, .3, 1.7))); }
        for (let i = 0; i < 22; i++) { const a = i * 2.4 + 1, v = 3 + i * 7 % 9, y = b.y + (6 + i * 5 % 7) * u - 9 * u * u, s = .14 + i % 4 * .09; if (y > b.y) D('box', T(b.x + sin(a) * v * u, y, b.z + cos(a) * v * u, s, s, s, u * 9 + i, u * 7), i % 3 ? '#6d7780' : b.cols[0], i % 3 ? .1 : .8); }
      }
    }
  });
  /* called after the camera is set. It shakes for people walking about or dapping, and leaves games alone */
  Hub.jolt = () => { const u = sec() - jolt; if (calm.matches || u > 1.6 || Hub.mode && !/^(dap|emote)$/.test(Hub.mode.id)) return; const c = Gfx.cam, k = .42 * power * exp(-u * 2.6), dx = sin(u * 71) * k, dy = sin(u * 83 + 1) * k, dz = sin(u * 64 + 2) * k; c.eye = [c.eye[0] + dx, max(.2, c.eye[1] + dy), c.eye[2] + dz]; c.at = [c.at[0] + dx * .5, c.at[1] - dy * .6, c.at[2] + dz * .5]; Gfx.setCam(); };

  /* ---------- drawn over the picture ---------- */
  /* rays from the edges towards a point, as when an anime holds its breath. k: 0..1 */
  function lines(x, y, z, k, col) {
    if (k <= 0 || calm.matches) return; const p = Gfx.project(x, y, z), R = hypot(Gfx.w, Gfx.h), n = Math.floor(sec() * 18); cx.save(); cx.globalAlpha = .8 * k; cx.fillStyle = col; cx.beginPath();
    for (let i = 0; i < 46; i++) { const h = abs(sin(i * 91.7 + n * 37.3)), a = (i + h) / 46 * TAU, w = .006 + .014 * h, r = R * (.3 + .2 * abs(sin(i * 17.1 + n * 5.9))); cx.moveTo(p[0] + cos(a) * r, p[1] + sin(a) * r); cx.lineTo(p[0] + cos(a - w) * R, p[1] + sin(a - w) * R); cx.lineTo(p[0] + cos(a + w) * R, p[1] + sin(a + w) * R); } cx.fill(); cx.restore();
  }
  /* one white flash that fades, never more */
  const flash = u => { if (u < 0 || u > .35 || calm.matches) return; cx.save(); cx.globalAlpha = .6 * (1 - u / .35); cx.fillStyle = '#fff'; cx.fillRect(0, 0, Gfx.w, Gfx.h); cx.restore(); };
  /* the outcome in big letters over the two. u: seconds since the hands met */
  function title(tier, x, y, z, u) {
    if (u < 0 || u > 1.8) return; const p = Gfx.project(x, y, z); if (p[2] < .5) return; const pop = calm.matches ? 1 : 1 + .3 * (1 - out(u / .18)), size = min((Gfx.w < 700 ? 30 : 46) + tier * 6, Gfx.w / 8.5) * min(1, 9 / p[2] + .25);
    cx.save(); cx.globalAlpha = 1 - at(u, 1.4, 1.8); const wide = min(Gfx.w * .86, size * 8.5) / 2; cx.translate(clamp(p[0], wide + Gfx.w * .05, Gfx.w * .95 - wide), max(p[1], 150)); if (tier > 1) cx.rotate(-.06); cx.scale(pop, pop); fitTxt(cx, NAMES[tier], 0, 0, size, wide * 2 / pop, TINTS[tier], '#0d1011'); cx.restore();
  }
  return { AT, BEATS, OPEN, LATE, MISSED, NAMES, grade, valid, outcome, tell, cue, quake, lines, flash, title, get blasts() { return blasts; } };
})();
