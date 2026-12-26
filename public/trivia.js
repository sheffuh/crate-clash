/* Killhouse quiz: three trivia questions, each followed by a trap, then a run for the exit.
   Wrong answer: survive the trap or drop through the floor and carry on as a ghost. Right answer: beat the same trap for a bonus step.
   The score is the player's step on the way to the exit. First one out wins; if nobody gets out, whoever got furthest.
   Everything but the players' own picks comes from the round's seed and the shared clock.
   What travels between devices, in the shared actor fields:
   x = slot * 10 + pick + 1, y = slot of death + 1 (0 alive), z = items sorted in the run, ang = 1 while stumbling,
   th = two bits per slot (1 good, 2 bad), score. */
'use strict';
{
let quizKey = 0;
addEventListener('keydown', e => { const m = /^(?:Digit|Numpad)([1-4])$/.exec(e.code); if (m && !e.repeat && playing() && G.S.def.id === 'quiz') { quizKey = +m[1]; KeyNav = true; } });

GAMES.push((() => {
  const EXIT = 15, LEAD = 3, RUN = 26, START = 1.8, REVEAL = 2.2, PICK = 3.3, OUT = 2, TRAPS = 56 - START, DUR = 56 + 2 + RUN;
  const RED = '#ff5a4e', GRN = '#93d562', AMB = '#ffc91f', PAL = [['Red', '#e5483e'], ['Yellow', '#f2c230'], ['Blue', '#3f8cff'], ['Green', '#52b848']], LET = 'ABCD';
  const LINES = ['Take your time. You have so little of it.', 'The floor is freshly oiled.', 'I have seen crates with better instincts.', 'No pressure. Only gravity.', 'Somebody always picks the wrong one.', 'The last group cleaned up nicely.', 'Your insurance does not cover this.', 'Think fast. Fall faster.', 'I wrote this one just for you.', 'Try not to look down.', 'The exit is real. Probably.', 'Guessing is allowed. So is falling.'];
  const mine = a => a.me || a.bot && G.host;
  /* the true values of an actor: ours are exact, everyone else's are the last ones received (x, y and z get smoothed) */
  const view = a => { if (mine(a) || !a.net) return a; a.own = 0; const v = a.net; return { x: v[0], y: v[1], z: v[2], ang: v[3], th: v[9], score: v[7] }; };
  /* a stand-in bot carries on from where the player it replaces had got to */
  const own = a => { if (a.own) return; a.own = 1; if (a.net) { [a.x, a.y, a.z, a.ang] = a.net; a.th = a.net[9]; a.score = a.net[7]; } a.vx = a.vy = a.vz = 0; };
  const pickOf = (v, s) => Math.floor(v.x / 10) === s.i ? v.x % 10 - 1 : -1, mark = (v, i) => v.th >> i * 2 & 3;
  const slotAt = (S, t) => { let c = null; for (const s of S.sl) if (t >= s.t) c = s; return c; };
  const near = (n, r) => { const o = [n]; while (o.length < 4) { const v = n + (1 + (r() * 4 | 0)) * (r() < .5 ? -1 : 1); if (v > 0 && !o.includes(v)) o.push(v); } return shuffle(o, r); };

  const TRAP = {
    shell(r) { const sw = []; for (let i = 0; i < 6; i++) { let a = r() * 4 | 0, b = (a + 1 + (r() * 3 | 0)) % 4; sw.push([a, b]); } const from = r() * 4 | 0; let at = from; for (const [a, b] of sw) at = at === a ? b : at === b ? a : at; return { name: 'Follow the round', ask: 'Which cup hides the round?', show: 3.5, from, sw, opt: ['1', '2', '3', '4'], safe: [0, 1, 2, 3].map(i => i === at) }; },
    count(r) { const n = 7 + (r() * 8 | 0), opt = near(n, r); return { name: 'Count the rounds', ask: 'How many were there?', show: 2.4, n, cell: shuffle([...Array(24).keys()], r).slice(0, n), opt: opt.map(String), safe: opt.map(v => v === n) }; },
    order(r) { const seq = shuffle([0, 1, 2, 3], r), k = r() * 4 | 0; return { name: 'Watch the lights', ask: 'Which light came ' + ['first', 'second', 'third', 'last'][k] + '?', show: 3, seq, opt: PAL.map(p => p[0]), col: 1, safe: PAL.map((_, i) => i === seq[k]) }; },
    wires(r) { const s = shuffle([1, 1, 0, 0], r); return { name: 'Cut a wire', ask: 'Two are safe. Two are not.', show: .9, opt: PAL.map(p => p[0]), col: 1, luck: 1, safe: s.map(v => !!v) }; },
    sums(r) { const a = 3 + (r() * 7 | 0), b = 3 + (r() * 7 | 0), c = 2 + (r() * 16 | 0), m = r() < .5 && a * b > c ? -1 : 1, n = a * b + m * c, opt = near(n, r); return { name: 'Crack the code', ask: `${a} \u00d7 ${b} ${m < 0 ? '\u2212' : '+'} ${c}`, show: .9, opt: opt.map(String), safe: opt.map(v => v === n) }; }
  };

  function resolve(a, s, S) {
    const p = pickOf(a, s), good = p >= 0 && s.safe[p]; a.th |= (good ? 1 : 2) << s.i * 2;
    if (s.k === 'q') { if (good) a.score++; if (a.me) good ? Snd.coin(3) : (Snd.hit(), buzz(70)); return; }
    const danger = mark(a, s.i - 1) === 2;
    if (good) { if (!danger) a.score++; if (a.me) Snd.coin(1); }
    else if (danger) { if (!a.y) { a.y = s.i + 1; a.score = Math.max(0, a.score - LEAD); if (a.me) { Snd.out(); buzz(160); } } else { a.score = Math.max(0, a.score - 1); if (a.me) Snd.hit(); } }
    else if (a.me) Snd.hit();
  }
  /* which button was chosen: a tap, a number key, or the cursor plus Space. S.box is what is on screen right now */
  function choose(a, inp, S, id) {
    if (inp.bot) return inp.bot - 1; if (!a.me || a.bot) return -1; const key = quizKey; quizKey = 0; const B = S.box; if (!B || B.id !== id) return -1; if (key && key <= B.length) return key - 1;
    if (inp.tap) return B.findIndex(b => inp.tap[0] >= b.x && inp.tap[0] <= b.x + b.w && inp.tap[1] >= b.y && inp.tap[1] <= b.y + b.h);
    if (inp.step) { const [dx, dy] = inp.step, c = B.cols; if (id === 'run') return dx < 0 ? 0 : dx > 0 ? 1 : -1; const q = a.cur + dx + dy * c; if (q >= 0 && q < 4 && (dy || (a.cur / c | 0) === (q / c | 0))) { a.cur = q; Snd.tick(); } return -1; }
    return inp.p && id !== 'run' ? a.cur : -1;
  }

  /* ---------- drawing ---------- */
  function lines(c, s, z, w) { c.font = `700 ${Math.round(z * 1.12)}px ${UI.font}`; const o = []; let l = ''; for (const q of s.split(' ')) { const n = l ? l + ' ' + q : q; if (l && c.measureText(n).width > w) { o.push(l); l = q; } else l = n; } o.push(l); return o; }
  function para(c, s, x, y, z, w, h, col) { let L; for (; z > 12; z--) { L = lines(c, s, z, w); if (L.length * z * 1.2 <= h) break; } L = lines(c, s, z, w); L.forEach((q, i) => fitTxt(c, q, x, y + (i - (L.length - 1) / 2) * z * 1.2, z, w, col)); }
  const box = (c, x, y, w, h, f, st, r = 5) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); if (st) { c.lineWidth = 2; c.strokeStyle = st; c.stroke(); } };
  function round(c, x, y, s) { box(c, x - s * .17, y - s * .16, s * .34, s * .62, '#d9a441', 0, 2); c.fillStyle = '#b9683c'; c.beginPath(); c.moveTo(x - s * .15, y - s * .18); c.quadraticCurveTo(x - s * .13, y - s * .5, x, y - s * .56); c.quadraticCurveTo(x + s * .13, y - s * .5, x + s * .15, y - s * .18); c.fill(); c.fillStyle = '#8f6a25'; c.fillRect(x - s * .2, y + s * .4, s * .4, s * .08); }
  /* sel: my pick, cur: keyboard cursor, tell: show which were right */
  function buttons(c, S, id, R, cols, s, me, tell, dim) {
    const n = s.opt.length, rows = Math.ceil(n / cols), g = 8, w = (R.w - g * (cols - 1)) / cols, h = (R.h - g * (rows - 1)) / rows, B = []; B.id = dim ? '' : id; B.cols = cols; const sel = me ? pickOf(view(me), s) : -1;
    for (let i = 0; i < n; i++) {
      const x = R.x + i % cols * (w + g), y = R.y + (i / cols | 0) * (h + g), ok = tell && s.safe[i], bad = tell && i === sel && !ok; B.push({ x, y, w, h }); c.globalAlpha = dim ? .35 : tell && !ok && !bad ? .4 : sel >= 0 && !tell && i !== sel ? .5 : 1;
      box(c, x, y, w, h, ok ? '#2f5a22' : bad ? '#6d231f' : i === sel ? '#45525a' : '#262c30', ok ? GRN : bad ? RED : i === sel || KeyNav && me && sel < 0 && !dim && i === me.cur ? '#eef1f0' : '#3a4349');
      const k = Math.min(26, h * .5), tag = tell && (s.k === 'q' || w > 110) ? ok ? '\u2713' : bad ? '\u2715' : '' : s.k === 'q' ? LET[i] : ''; let l = 10; if (s.col) { c.fillStyle = PAL[i][1]; c.fillRect(x + 2, y + h - 7, w - 4, 5); }
      if (tag || s.k === 'q') { box(c, x + 7, y + h / 2 - k / 2, k, k, '#0d1011', 0, 3); txt(c, tag, x + 7 + k / 2, y + h / 2 + 1, k * .62, ok ? GRN : bad ? RED : AMB); l = k + 14; }
      if (s.k === 'q') para(c, s.opt[i], x + (l + w - 8) / 2, y + h / 2 + 1, Math.min(22, h * .42), w - l - 10, h - 6, '#eef1f0'); else fitTxt(c, s.opt[i], x + (l + w - 8) / 2, y + h / 2 + 1, Math.min(26, h * .42), w - l - 10, '#eef1f0'); c.globalAlpha = 1;
    } S.box = B;
  }
  function trapArt(c, s, u, R) {
    const m = R.x + R.w / 2, y = R.y + R.h / 2, sz = Math.min(R.h * .8, R.w / 5), X = i => R.x + (i + .5) * R.w / 4;
    if (s.id === 'shell') {
      const sz = Math.min(R.h * .56, R.w / 5), y = R.y + R.h - sz * .5;
      const each = .4, t0 = 1, k = (u - t0) / each, at = [0, 1, 2, 3], P = [0, 1, 2, 3].map(X), dy = [0, 0, 0, 0]; let cup = [0, 1, 2, 3]; s.sw.forEach(([a, b], i) => { if (k >= i + 1) { const q = cup[a]; cup[a] = cup[b]; cup[b] = q; } else if (k > i) { const f = k - i, e = f * f * (3 - 2 * f), p = cup[a], q = cup[b]; P[p] = null; P[q] = null; at[p] = [a, b, e, 1]; at[q] = [b, a, e, -1]; } });
      const tell = u > s.show + PICK, lift = tell ? 1 : clamp(1 - (u - .45) / .4, 0, 1), end = s.safe.indexOf(true);
      cup.forEach((q, i) => { let x = X(i), o = 0; if (P[q] === null) { const [a, b, e, d] = at[q]; x = lerp(X(a), X(b), e); o = Math.sin(e * Math.PI) * d * sz * .22; } const has = tell ? i === end : q === s.from, up = has || tell ? lift * sz * .5 : 0; if (has && lift > 0) round(c, x, y + sz * .18, sz * .55); c.fillStyle = '#7c8a9e'; c.beginPath(); c.moveTo(x - sz * .24, y - sz * .4 + o - up); c.lineTo(x + sz * .24, y - sz * .4 + o - up); c.lineTo(x + sz * .36, y + sz * .42 + o - up); c.lineTo(x - sz * .36, y + sz * .42 + o - up); c.fill(); c.fillStyle = '#4e5a6b'; c.fillRect(x - sz * .36, y + sz * .32 + o - up, sz * .72, sz * .1); });
    } else if (s.id === 'count') {
      if (u < s.show || u > s.show + PICK) { const w = R.w / 8, h = R.h / 3; for (const k of s.cell) round(c, R.x + (k % 8 + .5) * w, R.y + ((k / 8 | 0) + .5) * h, Math.min(w, h) * .85); } else para(c, s.ask, m, y, 30, R.w, R.h, '#eef1f0');
    } else if (s.id === 'order') {
      if (u < s.show) { const k = Math.floor((u - .2) / .7), on = (u - .2) / .7 % 1 < .8; if (k >= 0 && k < 4 && on) { box(c, m - sz * 1.3, R.y, sz * 2.6, R.h, PAL[s.seq[k]][1], 0, 6); txt(c, PAL[s.seq[k]][0], m, y, Math.min(34, R.h * .4), '#0d1011'); } } else if (u > s.show + PICK) s.seq.forEach((q, i) => { box(c, X(i) - sz * .4, y - sz * .3, sz * .8, sz * .6, PAL[q][1], 0, 5); txt(c, i + 1, X(i), y, sz * .3, '#0d1011'); }); else para(c, s.ask, m, y, 30, R.w, R.h, '#eef1f0');
    } else if (s.id === 'wires') {
      const cut = u > s.show + PICK; box(c, R.x, R.y, R.w, R.h * .22, '#3a4349', 0, 4); PAL.forEach((p, i) => { const x = X(i); c.lineWidth = Math.max(5, sz * .1); c.strokeStyle = p[1]; c.beginPath(); c.moveTo(x, R.y + R.h * .22); c.bezierCurveTo(x + sz * .3, y, x - sz * .3, y + R.h * .1, x, R.y + R.h); c.stroke(); if (cut) { const g = s.safe[i]; disc(c, x, y + R.h * .08, sz * .2, '#0d1011'); txt(c, g ? '\u2713' : '\u2715', x, y + R.h * .08, sz * .24, g ? GRN : RED); } }); fitTxt(c, s.ask, m, R.y + R.h * .12, Math.min(18, R.h * .17), R.w - 10, '#eef1f0');
    } else para(c, s.ask + (u > s.show + PICK ? ' = ' + s.opt[s.safe.indexOf(true)] : ''), m, y, 46, R.w, R.h, '#eef1f0');
  }
  /* fit a scene (hgt tall, need = half its width, around at) into the band y0..y1 of the screen */
  function camera(W, H, y0, y1, at, dir, need, hgt) { const D = 24, l = Math.hypot(...dir), hb = Math.max(40, y1 - y0); Object.assign(Gfx.cam, { eye: at.map((v, i) => v + dir[i] / l * D), at, need, base: 2 * Math.atan(hgt * H / hb / (2 * D)), ox: 0, oy: 1 - (y0 + y1) / H, rays: 0, dim: 1 }); Gfx.setCam(); }
  function ghost(x, y, z, ci, tm) { const col = COLORS[ci][1], b = Math.sin(tm * 2.2 + ci * 2) * .12; Gfx.glow('ball', T(x, y + 1.25 + b, z, 1.1, 1.05, 1), '#cfe6ff', .5); Gfx.glow('ball', T(x, y + 1.25 + b, z, 1.35, 1.3, 1.2), col, .6); Gfx.glow('beam', T(x, y + .6 + b, z, 1, -1.1, .9), col, .35); for (const s of [-1, 1]) Gfx.draw('ball', T(x + s * .2, y + 1.3 + b, z + .5, .16, .24, .08), '#10141d', 1); }
  function tag2(c, a, x, y, z, room, small) { const p = Gfx.project(x, y, z), w = Math.max(24, Gfx.project(x + room, y, z)[0] - p[0]); fitTxt(c, a.n, p[0], p[1], a.me ? 15 : small ? 11 : 13, w, a.me ? UI.go : INK, 1); return p; }
  function warden(x, y, z, tm, hot) {
    const D = Gfx.draw, sw = Math.sin(tm * .9) * .06, col = hot ? RED : '#7fd6ff', px = Math.sin(tm * .8) * .32, bl = tm * .45 % 2 < .05 ? .15 : 1; D('box', T(x, y + 2.6, z, .12, 4, .12), '#1b1f26'); D('rbox', T(x, y, z, 2.5, 1.6, 1, 0, 0, sw), '#4a5261'); D('box', T(x, y, z + .5, 2.1, 1.2, .06, 0, 0, sw), '#0a0d12', .6);
    D('ball', T(x + px * .4, y, z + .55, .95, .95 * bl, .2), col, 1); D('ball', T(x + px, y, z + .68, .36, .5 * bl, .1), '#0a0d12', 1); Gfx.glow('ball', T(x, y, z + .5, 3.2, 2.4, 1), col, .16); for (const s of [-1, 1]) D('cyl', T(x + s * 1.35, y - .1, z, .22, .7, .22), '#d98a1f');
  }
  function hall(c, S, t, W, H, y1, s) {
    const n = S.A.length, y0 = S.top, two = n > 5 && W / (y1 - y0) < 3, m = two ? Math.ceil(n / 2) : n, gap = 1.75, D = Gfx.draw, hot = s && s.k === 't', wide = m * gap / 2 + .4, hy = two ? 6.9 : 4.1;
    Gfx.cam.top = '#0a0d13'; Gfx.cam.bot = hot ? '#4a1a1c' : '#28303c'; const h = two ? 8.6 : 5.7; camera(W, H, y0, y1, [0, h / 2 - .75, 0], [0, .24, 1], wide, h); const ww = Math.max(26, wide * 4);
    D('box', T(0, 2, -7, ww, 20, .4), hot ? '#2c1a1e' : '#1d222b'); for (let i = -12; i <= 12; i++) D('box', T(i * ww / 25, 2, -6.75, .14, 20, .14), '#2f3641'); for (const k of [-1, 1]) { const f = hot ? .6 + .4 * Math.sin(t * 7) : .5; D('box', T(k * wide * .7, hy + .6, -6.6, 1.6, .16, .1), hot ? RED : '#dfe9f5', f); Gfx.glow('ball', T(k * wide * .7, hy + .6, -6.4, 4, 2, 1), hot ? RED : '#8fa8c8', .2 * f); }
    warden(0, hy, -3.2, t, hot);
    S.A.forEach((a, i) => {
      const v = view(a), back = two && i < n - m, k = two ? back ? i : i - (n - m) : i, cnt = two ? back ? n - m : m : n, x = (k - (cnt - 1) / 2) * gap, Y = back ? 2.6 : 0, Z = back ? -2.4 : 0, ds = v.y ? S.sl[v.y - 1] : null, u = ds ? t - ds.lock - .35 : -1;
      /* the hatch under each player: two doors that swing down */
      const o = u > 0 ? Math.min(1.45, u * 9) * clamp((2.4 - u) * 2, 0, 1) : 0, hw = .78; for (const q of [-1, 1]) D('box', T(x + q * (hw - Math.cos(o) * hw / 2), Y - .06 - Math.sin(o) * hw / 2, Z, hw - .03, .12, 1.5, 0, 0, q * o), ds ? '#7a2b28' : '#5d687e'); D('box', T(x, Y - .2, Z + .82, gap, .4, .12), '#2b313b'); D('box', T(x, Y - .03, Z + .89, gap, .06, .02), AMB, .5); D('box', T(x - gap / 2, Y - .15, Z, .16, .3, 1.7), '#39404c'); if (k === cnt - 1) D('box', T(x + gap / 2, Y - .15, Z, .16, .3, 1.7), '#39404c'); if (back) D('box', T(x, Y / 2 - 1, Z - 1, gap, Y + 2, .2), '#232831');
      let lx = 0; if (s && t >= s.lock && mark(v, s.i) === 2 && !v.y) lx = Math.sin(t * 40) * .03;
      if (!ds || u < 0) drawChar(x + lx, Y, Z, 0, a.c, a.h, t + i, s && t >= s.lock ? mark(v, s.i) === 1 ? { cheer: 1 } : { sad: 1 } : {}, .95); else if (u < 1.3) { drawChar(x, Y - 11 * u * u, Z, u * 5, a.c, a.h, t, { air: 1, roll: u * 2 }, .95); if (!S.bang[i]) { S.bang[i] = 1; Bits.burst(x, Y + .6, Z, 16, [RED, AMB, '#4a5261'], 6); } } else ghost(x, Y, Z, a.c, t);
      const p = tag2(c, a, x, Y + 2.35, Z, gap * .92, n > 6); if (s) { const pk = pickOf(v, s), py = p[1] - 19, q = t >= s.lock, g = mark(v, s.i) === 1; if (q ? mark(v, s.i) : pk >= 0) { box(c, p[0] - 11, py - 10, 22, 20, q ? g ? '#2f5a22' : '#6d231f' : '#45525a', 0, 4); txt(c, q ? s.k === 'q' && pk >= 0 ? LET[pk] : g ? '\u2713' : '\u2715' : '\u2022\u2022', p[0], py + 1, 13, '#fff'); } }
    });
  }
  function track(c, S, t, W, H, y1, f) {
    const n = S.A.length, y0 = S.top, side = W > (y1 - y0) * 1.15, D = Gfx.draw, lg = side ? .95 : 1.15, st = side ? 1.45 : 1.15, L = EXIT * st, lane = i => (i - (n - 1) / 2) * lg, half = n * lg / 2 + .5, at = (p, i) => side ? [p * st - L / 2, 0, lane(i)] : [lane(i), 0, L / 2 - p * st]; Gfx.cam.top = '#0a0d13'; Gfx.cam.bot = '#3d1a1c';
    if (side) camera(W, H, y0, y1, [.4, .7, 0], [0, .62, 1], L / 2 + 2, half * 2 * .53 + 2.8); else camera(W, H, y0, y1, [0, .4, .9], [0, 1, .75], Math.max(3.4, half + 2.4), (L + 3) * .92 + 2);
    const slab = (p, len, wd, y, col, em) => { const q = at(p, (n - 1) / 2); D('box', side ? T(q[0], y, 0, len, .3, wd) : T(0, y, q[2], wd, .3, len), col, em); };
    for (let k = -1; k <= EXIT; k++) slab(k, st - .05, half * 2, -.15, k === EXIT ? '#3f7a30' : k & 1 ? '#465063' : '#3a4354'); slab(EXIT / 2 - .5, L + 5, half * 2 + 9, -3, '#1a1114'); for (let k = 0; k < EXIT; k += 3) for (const q of [-1, 1]) { const p = at(k, 0), o = q * (half + 1.1), X = side ? p[0] : o, Z = side ? o : p[2]; Gfx.draw('cone', T(X, -1.4, Z, .9, 2, .9), '#59616f'); Gfx.glow('ball', T(X, -2, Z, 3, 1.6, 3), RED, .14); }
    /* the exit */
    const e = at(EXIT + .75, (n - 1) / 2); if (side) { for (const q of [-1, 1]) D('box', T(e[0], 1.4, q * half, .4, 3, .4), '#2b313b'); D('box', T(e[0], 3, 0, .4, .4, half * 2 + .4), GRN, .8); Gfx.glow('box', T(e[0], 1.4, 0, .5, 2.8, half * 2), GRN, .3); } else { for (const q of [-1, 1]) D('box', T(q * half, 1.4, e[2], .4, 3, .4), '#2b313b'); D('box', T(0, 3, e[2], half * 2 + .4, .4, .4), GRN, .8); Gfx.glow('box', T(0, 1.4, e[2], half * 2, 2.8, .5), GRN, .3); }
    const ep = side ? Gfx.project(e[0], 3.4, 0) : Gfx.project(0, 3.1, e[2]); txt(c, 'Exit', ep[0], ep[1], 17, GRN, 1);
    const nowT = performance.now(), dt = Math.min(.1, (nowT - (S.dt || nowT)) / 1000); S.dt = nowT;
    S.A.forEach((a, i) => { const v = view(a), go = v.score >= 1000 ? EXIT + .7 : v.score, d = S.at[i] === undefined ? S.at[i] = go : S.at[i] += (go - S.at[i]) * Math.min(1, dt * 7), run = Math.min(1, Math.abs(go - d) * 4), p = at(d, i), ang = side ? Math.PI / 2 : Math.PI; if (v.y) ghost(p[0], 0, p[2], a.c, t); else drawChar(p[0], 0, p[2], v.score >= 1000 ? 0 : ang - (side ? .5 : 0), a.c, a.h, t + i, v.score >= 1000 ? { id: a, cheer: 1 } : { id: a, run, sad: v.ang ? 1 : 0, roll: v.ang ? Math.sin(t * 14) * .25 : 0 }, .9); });
    S.A.forEach((a, i) => { if (!a.me && n > 6 && W < 560) return; const p = at(S.at[i], i); tag2(c, a, p[0], 2.15, p[2], side ? 3 : lg * .95, n > 6); });
  }

  return {
    id: 'quiz', name: 'Killhouse quiz', kind: '2D', dur: DUR, act: '',
    how: 'Answer wrong and a trap decides if you drop. Ghosts can still win: race everyone to the exit.', keys: 'Click or tap, or use 1 to 4, or arrows and Space',
    start(S) {
      /* an easy, a medium and a hard question, in that order, from three different categories */
      const r = rng(S.seed), qs = shuffle(Object.values(TRIVIA.cats), r).slice(0, 3).map((c, i) => { const l = c[TRIVIA.levels[i]]; return l[r() * l.length | 0]; }), kinds = shuffle(Object.keys(TRAP), r).slice(0, 3); S.sl = []; const tr = kinds.map(k => ({ id: k, ...TRAP[k](r) }));
      /* questions stretch a little so that the run always starts at the same time */
      const ask = (TRAPS - tr.reduce((s, q) => s + q.show + PICK + OUT, 0)) / 3 - REVEAL; let t = START;
      tr.forEach((q, i) => {
        const [text, ans, ...bad] = qs[i], opt = shuffle([ans, ...bad], r); S.sl.push({ k: 'q', i: i * 2, no: i + 1, t, open: t + .5, lock: t + ask, text, cat: qs[i].cat, level: qs[i].level, opt, safe: opt.map(o => o === ans), line: LINES[r() * LINES.length | 0] }); t += ask + REVEAL;
        S.sl.push({ k: 't', i: i * 2 + 1, no: i + 1, t, open: t + q.show, lock: t + q.show + PICK, ...q }); t += q.show + PICK + OUT;
      });
      S.run = t; S.go = t + 2; const cats = shuffle([...TRIVIA.sort], r); S.items = []; for (const k of cats.slice(0, 10)) S.items.push(...shuffle([...shuffle([...k.yes], r).slice(0, 4).map(s => ({ s, cat: k.name, yes: 1 })), ...shuffle([...k.no], r).slice(0, 4).map(s => ({ s, cat: k.name, yes: 0 }))], r).slice(0, 6)); S.bang = {}; S.at = []; S.box = null; quizKey = 0;
    },
    spawn(a) { a.x = a.y = a.z = a.ang = a.th = 0; a.score = LEAD; a.wt = 0; a.fb = 0; a.cur = 0; a.own = 1; },
    step(a, inp, dt, t, S) {
      own(a); for (const s of S.sl) if (t >= s.lock && !mark(a, s.i)) resolve(a, s, S);
      if (t < S.run) {
        const s = slotAt(S, t); if (!s) return; if (a.me) { if (a.sl !== s.i) { a.sl = s.i; a.cur = 0; } const l = Math.ceil(s.lock - t); if (l !== a.bp && l > 0 && l < 4 && pickOf(a, s) < 0) Snd.tick(); a.bp = l; }
        if (t < s.open || t >= s.lock || pickOf(a, s) >= 0) { if (a.me) quizKey = 0; return; } const p = choose(a, inp, S, s.i); if (p >= 0) { a.x = s.i * 10 + p + 1; if (a.me) Snd.dash(); } return;
      }
      if (t < S.go || a.score >= 1000) return; if (t < a.wt) { if (a.me) quizKey = 0; return; } a.ang = 0; a.fb = 0; const q = S.items[a.z % S.items.length], p = choose(a, inp, S, 'run'); if (p < 0) return;
      a.z++; if (p === q.yes) { a.score += a.y ? 1.25 : 1; a.fb = 1; a.wt = t + .22; if (a.score >= EXIT) { a.score = 1000 + DUR - t; if (a.me) Snd.win(); } else if (a.me) Snd.coin(1); } else { a.fb = -1; a.ang = 1; a.wt = t + 2; if (a.me) { Snd.hit(); buzz(70); } }
    },
    ai(a, t, S) {
      own(a); const no = { x: 0, z: 0 };
      if (t < S.run) { const s = slotAt(S, t); if (!s) return no; if (a.as !== s.i) { a.as = s.i; const span = s.lock - s.open; a.at = s.open + span * (.2 + a.r() * .65); const ok = s.luck ? 0 : a.r() < (s.k === 'q' ? .32 + .55 * a.sk : .45 + .48 * a.sk), l = [0, 1, 2, 3].filter(i => s.luck || s.safe[i] === !!ok); a.ch = l[a.r() * l.length | 0]; } return t >= a.at ? { x: 0, z: 0, bot: a.ch + 1 } : no; }
      if (a.ak !== a.z) { a.ak = a.z; a.at = Math.max(t, S.go, a.wt) + 1.15 - .5 * a.sk + a.r() * .55; } if (t < a.at) return no; const q = S.items[a.z % S.items.length]; return { x: 0, z: 0, bot: 1 + (a.r() < .74 + .22 * a.sk ? q.yes : 1 - q.yes) };
    },
    /* the host ends the round shortly after somebody gets out */
    ended(S, t) { if (S.A.some(a => a.score >= 1000)) S.esc = S.esc || t; return !!S.esc && t > S.esc + .8; },
    draw2(c, t, S, W, H) {
      const me = S.me, v = me && view(me), avail = H - S.top, low = avail < 340, pw = Math.min(W - 16, 880), px = (W - pw) / 2, s = t < S.run ? slotAt(S, t) : null, fin = t >= S.run;
      const ph = Math.round(fin ? clamp(avail * .42, 128, 230) : low ? avail * .6 : Math.min(avail * .54, 340)), py = H - ph - (low ? 6 : 12), cx0 = W / 2, pd = low ? 8 : 14, R = { x: px + pd, w: pw - pd * 2 };
      fin ? track(c, S, t, W, H, py - 6) : hall(c, S, t, W, H, py - 6, s); Gfx.flush(t);
      box(c, px, py, pw, ph, 'rgba(17,20,22,.95)', s && s.k === 't' ? '#8a2f2a' : '#3a4349', 6); S.box = null; const hd = low ? 20 : 30, hy = py + pd * .5 + hd / 2, head = (l, r, col) => { txt(c, l, R.x, hy, low ? 14 : 17, col || '#a9b3b6', 0, 'left'); if (r) txt(c, r, R.x + R.w, hy, low ? 14 : 17, '#a9b3b6', 0, 'right'); }, top = py + pd * .5 + hd, bot = py + ph - pd;
      if (!s && !fin) { para(c, 'Welcome to the killhouse', cx0, py + ph * .4, 38, R.w, ph * .5, '#eef1f0'); para(c, 'Three questions. Three traps. One way out.', cx0, py + ph * .7, 19, R.w, ph * .3, '#a9b3b6'); return; }
      if (s) {
        const tell = t >= s.lock, left = clamp((s.lock - t) / (s.lock - s.open), 0, 1), mk = v ? mark(v, s.i) : 0, wide = s.k === 't' || W > 700 && ph < 230, cols = wide ? 4 : 2, bh = clamp((bot - top) * (cols === 4 ? .38 : .58), cols === 4 ? 40 : 88, cols === 4 ? 70 : 150), Q = { x: R.x, w: R.w, y: bot - bh, h: bh }, A = { x: R.x, w: R.w, y: top + 2, h: bot - bh - top - 10 };
        if (s.k === 'q') {
          head(s.no + '/3 ' + s.cat + ', ' + s.level, tell ? '' : Math.ceil(s.lock - t) + 's'); const note = low ? 0 : 24; para(c, s.text, cx0, A.y + (A.h - note) / 2, W < 560 ? 24 : 30, A.w, A.h - note, '#eef1f0');
          if (note) { const m = tell && mk ? mk === 1 ? 'Correct. One step closer to the exit.' : v.y ? 'Wrong. The trap can cost you a step.' : 'Wrong. Survive the trap or drop.' : '\u201c' + s.line + '\u201d'; fitTxt(c, m, cx0, A.y + A.h - 10, 16, A.w, tell && mk ? mk === 1 ? GRN : '#ff8478' : '#a9b3b6'); } else if (tell && mk) txt(c, mk === 1 ? 'Correct' : 'Wrong', R.x + R.w, hy, 14, mk === 1 ? GRN : '#ff8478', 0, 'right');
          buttons(c, S, s.i, Q, cols, s, me, tell, t < s.open);
        } else {
          const dg = v && mark(v, s.i - 1) === 2, rs = !tell || !mk ? '' : mk === 1 ? dg ? 'You live' : 'Bonus step' : !dg ? 'Safe, no bonus' : v.y === s.i + 1 ? 'You drop' : 'You lose a step'; head(s.name, rs || !v ? '' : dg ? v.y ? 'Fail and lose a step' : 'Fail and you drop' : 'Safe: win a bonus step', dg ? '#ff8478' : AMB); if (rs) txt(c, rs, R.x + R.w, hy, low ? 14 : 17, mk === 1 ? GRN : dg ? '#ff8478' : '#a9b3b6', 0, 'right');
          trapArt(c, s, t - s.t, A); buttons(c, S, s.i, Q, 4, s, me, tell, t < s.open);
        }
        if (!tell && t >= s.open) { c.fillStyle = left < .3 ? RED : AMB; c.fillRect(px + 6, py + 2, (pw - 12) * left, 3); } return;
      }
      if (t < S.go) { para(c, v && v.y ? 'Ghosts run faster. Go and take their exit.' : 'The door is open. Run!', cx0, py + ph * .36, 34, R.w, ph * .45, '#eef1f0'); para(c, 'Does it belong? Each right answer is a step. A wrong one trips you.', cx0, py + ph * .72, 18, R.w, ph * .35, '#a9b3b6'); return; }
      if (!me) { const l = S.A.map(a => [view(a).score, a.n]).sort((a, b) => b[0] - a[0])[0]; para(c, l[0] >= 1000 ? l[1] + ' is out!' : l[1] + ' is in front', cx0, py + ph / 2, 32, R.w, ph * .7, '#eef1f0'); return; }
      if (v.score >= 1000) { para(c, 'You made it out!', cx0, py + ph / 2, 42, R.w, ph * .7, GRN); return; }
      const won = S.A.find(a => view(a).score >= 1000), busy = t < me.wt, q = S.items[(me.z - (busy ? 1 : 0) + S.items.length) % S.items.length], left = Math.max(0, EXIT - v.score) / (v.y ? 1.25 : 1); if (won) { para(c, won.n + ' is out!', cx0, py + ph / 2, 36, R.w, ph * .7, '#eef1f0'); return; }
      const bh = clamp((bot - top) * .42, 44, 72), Q = { x: R.x, w: R.w, y: bot - bh, h: bh }, mid = Q.y - top; head('Belongs here?', Math.ceil(left) + (Math.ceil(left) === 1 ? ' step to go' : ' steps to go'));
      fitTxt(c, q.cat, cx0, top + mid * .2, Math.min(20, mid * .27), R.w, AMB); fitTxt(c, busy && me.fb < 0 ? 'You tripped' : q.s, cx0, top + mid * .68, Math.min(38, mid * .42), R.w, busy ? me.fb < 0 ? '#ff8478' : GRN : '#eef1f0');
      buttons(c, S, 'run', Q, 2, { i: -9, opt: ['\u2190  No', 'Yes  \u2192'], safe: [], k: 'r' }, null, 0, busy && me.fb < 0); if (busy && me.fb < 0) { c.fillStyle = RED; c.fillRect(px + 6, py + 2, (pw - 12) * clamp((me.wt - t) / 2, 0, 1), 3); }
    },
    fmt: s => s >= 1000 ? 'Exit reached' : Math.floor(s) + ' steps'
  };
})());
}
