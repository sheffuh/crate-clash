/* The beer pong room in the game lounge: two tables, throwing, bets and watching. Rules are in pong.js, seats and moves in match.js,
   bets in trade.js and swap.js. Load after hub.js, match.js and pong.js, and before showroom.js. Everyone at a table shares the key `pong`. */
'use strict';
/* how long a throw is shown, in seconds: the flight, the cup taken away, and the rest closing up */
const flight = s => s.last ? s.last.path.length / 60 + 1.4 : 0;
Match.KINDS.pong = { start: Pong.start, play: Pong.play, over: Pong.over, turn: s => s.t, win: w => w, bot: Pong.bot, limit: 45, pause: s => flight(s) * 1000 + 700 };
const PongRoom = window.PongRoom = (() => {
  const TABLES = [[-3.9, 0], [3.9, 0]], HALF = 8, STAND = 3.75, RED = '#c3272b', BLUE = '#2459b8', NAMES = ['Red', 'Blue'], KEY = 'pong';
  let q0 = null, mode = null, was = false, watching = -1, aimA = 0, aimP = .5, low = false, drag = null, sig = '', uiAt = 0, said = '', flash = null; const held = {}, shows = new WeakMap(), root = document.createElement('div'); root.id = 'bp'; root.hidden = true; document.body.append(root);
  const W = (x, z) => q0.at(x, z), local = (x, z) => q0.local(x, z), D = (...a) => q0.draw(...a), P = (x, y, z) => { const [X, Z] = W(x, z); return Gfx.project(X, y, Z); };
  const side = s => s ? -1 : 1, seat = () => M.me, table = () => M.me ? M.me.t : watching, active = () => !!mode;
  const M = Match.make({
    key: KEY, tables: ['pong', 'pong'], game: 'Beer pong', id: () => Hub.id, connected: () => Hub.online, people: () => Hub.peers(KEY).filter(p => !p.me).map(p => ({ id: p.id, n: p.n, c: p.a.c, tb: p.v })), send: tb => { if (Hub.me) Hub.share(KEY, tb); }, tell: toast, changed: () => { sig = ''; },
    ended: how => { how === 'win' ? setTimeout(Snd.win, 900) : how === 'lose' ? setTimeout(Snd.lose, 900) : Snd.beep(1); }
  });
  setInterval(() => { if (!Hub.me) { was = false; M.strays(); return; } if (!was && Hub.online) { was = true; if (!seat() && M.restore()) takeOver(); } M.tick(); if (mode && table() < 0) Hub.release(mode); panel(); }, 100);

  /* ---------- sitting down and watching ---------- */
  function takeOver() {
    aimA = 0; aimP = .5; low = false; drag = null;
    mode = Hub.take({
      id: 'pong', noExit: true, hideMe: !!seat(), noStick: true, bare: true, aim: camera, key, pointer,
      move(me, inp, dt) { const m = seat(); me.vx = me.vz = me.vy = 0; me.y = 0; me.on = true; if (m) { const [X, Z] = TABLES[m.t];[me.x, me.z] = W(X, Z - side(m.s) * STAND); me.ang = q0.rot + (m.s ? Math.PI : 0); } steer(dt); },
      leave() { mode = null; drag = null; for (const k in held) held[k] = 0; if (seat()) { const me = Hub.me, m = seat(); if (me) { const [X, Z] = TABLES[m.t];[me.x, me.z] = W(X, Z - side(m.s) * (STAND + .5)); } if (M.playing() && !m.b) toast('You gave up the game'); M.playing() || m.ok ? M.stand() : M.drop(); } watching = -1; panel(true); }
    }); panel(true);
  }
  function join(t) { if (mode || !M.sit(t)) return; watching = -1; takeOver(); }
  function watch(t) { if (mode || seat()) return; watching = t; takeOver(); }
  const leave = () => Hub.release(mode), taken = t => M.slot[t].seats.every(p => p) || M.slot[t].seats.some(p => p && p.tb.b);

  /* what a table is showing right now. Throws are shown one after the other, however fast they arrive: i of them are done or in the air, s is the position after those, was the one before the throw in the air */
  function show(q) {
    const g = q.game; if (!g) return null; let o = shows.get(g); const now = performance.now(), n = g.l.length; if (!o || o.i > n) shows.set(g, o = { i: n, s: g.s, was: g.s, a: null });
    if (o.a) { o.a.e = (now - o.a.t) / 1000; if (o.a.e > flight(o.s)) { o.a = null; sig = ''; } }
    if (!o.a && o.i < n) { if (n - o.i > 3) { const h = Match.KINDS.pong; o.s = h.start(g.first); o.i = 0; while (o.i < n - 2) { o.s = h.play(o.s, g.l[o.i++]) || o.s; } } /* far behind, as after the tab was asleep: only the last two */
      const next = Pong.play(o.s, g.l[o.i++]); if (next) { o.was = o.s; o.s = next; o.a = { ...next.last, t: now, e: 0, hop: 0 }; } sig = ''; }
    return o;
  }
  const landed = a => a.e - (a.path.length - 1) / 60, view = q => { const o = show(q); return o && (o.a && landed(o.a) < 0 ? o.was : o.s); };
  const flying = q => { const o = show(q); return !!(o && (o.a || o.i < q.game.l.length && !q.game.end)); }, myThrow = () => { const m = seat(); return !!m && M.playing() && !M.leaving && M.game.turn === m.s && !flying(M.slot[m.t]) && (!!m.b || Hub.online); };
  /* the hand drifts about a cup's width, so with the whole flight shown the moment of the throw still matters: about two in three go in without watching it */
  const sway = (tm = performance.now() / 1000) => [Math.sin(tm * 1.7) * .016 + Math.sin(tm * 2.9) * .008, Math.sin(tm * 2.3) * .024];
  function toss() { if (!myThrow()) return; const [a, p] = sway(); if (M.move(Pong.aim(aimA + a, clamp(aimP + p, 0, 1), low))) { Snd.dash(); drag = null; panel(true); } }

  /* ---------- the room ---------- */
  function setup(p) {
    q0 = p.sub(-11, -4, Math.PI); q0.solid(0, HALF, HALF * 2, .4, 3.4); for (const s of [-1, 1]) q0.solid(s * HALF, 0, .4, HALF * 2, 3.4); for (const s of [-1, 1]) q0.solid(s * 6.15, HALF - .9, 1.8, .9, 1.1);
    TABLES.forEach(([x, z], t) => { q0.solid(x, z, Pong.WIDE + .1, Pong.LEN + .1, 1.7); q0.thing({ id: 'pong' + t, x, z, r: 4.6, y: 1.7, label: () => { const one = M.slot[t].seats.find(s => s); return taken(t) ? 'Watch beer pong' : one ? 'Play ' + one.n + ' at beer pong' : 'Play beer pong'; }, use: () => taken(t) ? watch(t) : join(t) }); });
  }
  function still() {
    D('box', 0, .03, 0, HALF * 2, .06, HALF * 2, '#3a2a22'); for (let i = -7; i <= 7; i++) D('box', i * 1.06, .062, 0, .03, .01, HALF * 2, '#241a15');
    for (const [x, z, ry] of [[0, HALF, 0], [-HALF, 0, Math.PI / 2], [HALF, 0, Math.PI / 2]]) { D('box', x, 1.7, z, HALF * 2, 3.4, .25, '#4b2f2a', 0, ry); D('box', x * .985, .55, z * .985, HALF * 2 - .3, 1.1, .14, '#2b1d18', 0, ry); D('box', x * .984, 3.25, z * .984, HALF * 2 - .3, .06, .1, '#ff9a3c', .9, ry); }
    for (const [x, c] of [[-1.5, RED], [1.5, BLUE]]) D('box', x, 2.35, HALF - .22, 2.8, 1, .1, c, .25); for (const x of [-6.6, -5.7, 5.7, 6.6]) { D('cyl', x, .5, HALF - .9, .72, 1, .72, '#8f969c'); D('cyl', x, .3, HALF - .9, .76, .06, .76, '#646b70'); D('cyl', x, .72, HALF - .9, .76, .06, .76, '#646b70'); D('cyl', x, 1.03, HALF - .9, .5, .06, .5, '#4a5054'); }
    const H = Pong.TOP, w = Pong.WIDE, L = Pong.LEN; for (const [X, Z] of TABLES) {
      for (let i = 0; i < 9; i++) { const z = (i - 4) * .95; D('box', X + (i & 1 ? 1.5 : -1.5), 3.35 - Math.cos(z * .9) * .12, z, .11, .11, .11, i % 3 ? '#ffcf70' : '#ff8a5a', .9, i, .6); } for (const s of [-1, 1]) D('box', X + s * 1.5, 3.4, 0, .03, .03, 8, '#1c1512');
      D('box', X, H - .05, Z, w, .1, L, '#1f5b43'); D('box', X, H - .06, Z, w + .08, .09, L + .08, '#e9ece8'); D('box', X, H + .002, Z, .03, .006, L, '#dfe6e0'); D('box', X, H + .002, Z, w, .006, .03, '#dfe6e0'); for (const i of [-1, 1]) for (const k of [-1, 1]) D('box', X + i * .74, H / 2 - .05, Z + k * 2.6, .09, H - .1, .09, '#30353a');
    }
  }
  function draw(p, tm) { if (!Hub.near(q0.x, q0.z, 45) || !Hub.inView(q0.x, q0.z, 12)) return; const eye = local(Gfx.cam.eye[0], Gfx.cam.eye[2]), far = Math.hypot(...eye); M.slot.forEach((q, t) => oneTable(q, t, tm, far)); }
  function cup(x, z, col, up = 0, tilt = 0) { const y = Pong.TOP + up; D('beam', x, y + Pong.CUP_H / 2, z, .35, Pong.CUP_H, .35, col, .06, 0, tilt); D('cyl', x, y + .02, z, .24, .03, .24, col); D('cyl', x, y + .33, z, .315, .02, .315, '#e8a92c', .18); D('ring', x, y + Pong.CUP_H, z, .37, .26, .37, '#f4efe6', .1); }
  function oneTable(q, t, tm, far) {
    const [X, Z] = TABLES[t], g = q.game, o = show(q), a = o && o.a, v = view(q), H = Pong.TOP;
    for (const s of [0, 1]) {
      const by = 1 - s, sg = side(by), before = a && a.by === by, m = a && (before || a.over || landed(a) < 0) ? o.was.cups[s] : v ? v.cups[s] : 63, land = before ? landed(a) : -1;
      /* once the hit cups are gone the last few close up: each slides to its new place */
      const left = before ? Pong.list(m).filter(i => !a.took.includes(i)) : [], to = Pong.list(o ? o.s.cups[s] : 0), slide = before && left.length && left.length === to.length && land > .8 ? clamp((land - .8) / .45, 0, 1) : 0, ease = slide * slide * (3 - 2 * slide);
      /* overtime: three cups each come down onto the table, and any that stood elsewhere go up */
      if (a && a.over && landed(a) > .8) { const k = clamp((landed(a) - .8) / .5, 0, 1), was = before ? 0 : m, now = o.s.cups[s]; for (const i of Pong.list(was | now)) { const [x, z] = Pong.at(i), stay = was >> i & 1 && now >> i & 1, up = stay ? 0 : now >> i & 1 ? (1 - k) * (1 - k) * 1.4 : k * k * 1.4; if (stay || up < 1.39) cup(X + x * sg, Z + z * sg, s ? BLUE : RED, up); } continue; }
      for (const i of Pong.list(m)) { let [x, z] = Pong.at(i), up = 0; if (ease && left.includes(i)) { const p = Pong.at(to[left.indexOf(i)]); x = lerp(x, p[0], ease); z = lerp(z, p[1], ease); } if (before && land > 0 && a.took.includes(i)) { up = land * land * 2.6; if (land > .75) continue; } cup(X + x * sg, Z + z * sg, s ? BLUE : RED, up, 0); }
    }
    if (a) {
      const n = a.path.length, f = Math.min(n - 1, a.e * 60), i = Math.floor(f), k = f - i, p = a.path[i], r = a.path[Math.min(n - 1, i + 1)], sg = side(a.by), at = [0, 1, 2].map(j => lerp(p[j], r[j], k)); if (!(a.took.length && f >= n - 1)) { D('ball', X + at[0] * sg, at[1], Z + at[2] * sg, .15, .15, .15, '#ffffff', .4); for (let j = 1; j < 6; j++) { const b = a.path[i - j * 2]; if (b) D('ball', X + b[0] * sg, b[1], Z + b[2] * sg, .13 - j * .02, .13 - j * .02, .13 - j * .02, '#ffffff', .5); } } /* with a short tail, so that the eye can follow it */
      if (i > a.hop) { for (let j = Math.max(1, a.hop); j < i; j++) if (a.path[j][1] < a.path[j - 1][1] && a.path[j + 1] && a.path[j + 1][1] > a.path[j][1] + .004 && t === table()) Snd.tick(); a.hop = i; }
      if (f >= n - 1 && !a.done) { a.done = 1; const near = t === table(); if (a.took.length) { const [x, z] = W(X + a.path[n - 1][0] * sg, Z + a.path[n - 1][2] * sg); Bits.burst(x, H + .5, z, 12, ['#e8a92c', '#ffffff', a.by ? RED : BLUE], 3); if (near) Snd.coin(a.took.length); } if (near) flash = { t: performance.now(), s: a.took.length > 1 ? 'Bounce! Two cups' : a.took.length ? a.back ? 'Both in! Throw again' : 'Sunk it!' : 'Miss', s2: a.over ? 'Overtime, three cups each' : o.s.reb && !g.end && a.took.length ? 'Last cup! ' + NAMES[o.s.t] + ' throws until a miss' : '' }; }
    } else if (g && !g.end) { const s = v.t, sg = side(s), y = 1.5 + Math.sin(tm * 3) * .03; if (!(seat() && seat().t === t && seat().s === s)) D('ball', X + .3 * sg, y, Z - 3.1 * sg, .15, .15, .15, '#ffffff', .4); }
    const pot = q.bet && g ? [...q.bet[0], ...q.bet[1]] : []; if (pot.length && far < 16) pot.forEach((d, i) => { const s = SKINS.find(k => k[0] + '/' + k[1] === d[0]), n = pot.length, [x, z] = W(X, Z + (i - (n - 1) / 2) * .8); if (s && i < 6) Hub.item(s, x, 2.7 + Math.sin(tm * 1.5 + i) * .04, z, .34, q0.rot + tm * .7 + i, .5); });
  }

  /* ---------- camera and text on top ---------- */
  const wide = () => Gfx.w > 760;
  function camera() {
    const t = Math.max(0, table()), [X, Z] = TABLES[t], m = seat(), sg = m ? side(m.s) : 1, e = m ? W(X, Z - 7 * sg) : W(X + (t ? -3.6 : 3.6), Z - 7), a = m ? W(X, Z + .9 * sg) : W(X, Z); /* one end is a metre from the wall, so no further back */
    Object.assign(Gfx.cam, { eye: [e[0], m ? 4.3 : 4, e[1]], at: [a[0], m ? .9 : 1, a[1]], need: m ? 1.85 : 3.6, base: m ? .55 : .66, ox: wide() ? -330 / Gfx.w : 0, oy: wide() ? 0 : .34, dim: 1 });
  }
  function words() {
    const eye = local(Gfx.cam.eye[0], Gfx.cam.eye[2]), mine = mode ? table() : -1, now = performance.now();
    const S = (s, x, y, z, size, col) => { const p = P(x, y, z); if (p[2] > .5) txt(cx, s, p[0], p[1], size, col, 1); };
    if (Math.hypot(...eye) < 24 && mine < 0) { if (eye[1] < HALF) S('Beer pong', 0, 2.45, HALF - .3, 26, '#ffffff'); M.slot.forEach((q, t) => { const [X, Z] = TABLES[t], g = q.game, n = q.seats.map((p, s) => p ? p.n : g && s !== undefined && q.seats[1 - s] && q.seats[1 - s].tb.b ? 'Bot' : ''); S(g ? `${n[0] || '?'} ${Pong.num(view(q).cups[0])} : ${Pong.num(view(q).cups[1])} ${n[1] || '?'}` : n[0] || n[1] ? (n[0] || n[1]) + ' wants a game' : 'Free table', X, 3.05, Z, 17, UI.text); if (q.bet && g) { const v = Match.worth(q.bet[0]) + Match.worth(q.bet[1]); if (v) S(usd(v) + ' at stake', X, 2.25, Z, 15, UI.go); } }); }
    if (mine < 0) return; const mid = P(TABLES[mine][0], 1, TABLES[mine][1])[0], top = Gfx.h * (wide() ? .13 : .16), g = M.slot[mine].game;
    if (g && wide() && !myThrow()) for (const s of [0, 1]) { const p = P(TABLES[mine][0], 1.75, TABLES[mine][1] - side(s) * 2.6); if (p[2] > .5 && !(seat() && seat().s === s)) txt(cx, Pong.num(view(M.slot[mine]).cups[s]) + ' left', p[0], p[1], 17, UI.text, 1); }
    if (flash && now - flash.t < 1700) { const k = (now - flash.t) / 1700; cx.globalAlpha = Math.min(1, (1 - k) * 4); txt(cx, flash.s, mid, top, wide() ? 44 : 32, flash.s === 'Miss' ? UI.text : UI.go, UI.dark); if (flash.s2) txt(cx, flash.s2, mid, top + 40, 20, UI.text, 1); cx.globalAlpha = 1; }
    if (!myThrow()) return; const [sa, sp] = sway(), m = seat(), f = Pong.land(Pong.read(Pong.aim(aimA + sa, clamp(aimP + sp, 0, 1), low)), g.s.cups[1 - m.s]), [X, Z] = TABLES[mine], sg = side(m.s); D('ball', X, Pong.FROM[1], Z + Pong.FROM[2] * sg, .15, .15, .15, '#ffffff', .4);
    /* the whole way to where the ball comes down, its shadow on the table, and a ring there: green in a cup, yellow on a rim, white on the table, red off it */
    const Q = (x, y, z) => P(X + x * sg, y, Z + z * sg), col = { cup: UI.go, rim: '#ffc83d', table: '#ffffff', floor: '#ff6b61' }[f.kind], line = (l, w, c, a) => { cx.beginPath(); l.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); cx.globalAlpha = a; cx.lineWidth = w; cx.strokeStyle = c; cx.stroke(); };
    cx.save(); cx.lineCap = cx.lineJoin = 'round'; const [lx, ly, lz] = f.at, way = f.path.map(p => Q(...p)).filter(p => p[2] > .5), from = Math.max(-Pong.LEN / 2, Pong.FROM[2]), k = (from - Pong.FROM[2]) / (lz - Pong.FROM[2]);
    line([Q(lx * k, Pong.TOP, from), Q(lx, Pong.TOP, Math.min(lz, Pong.LEN / 2))], 4, '#07130d', .4); line(way, 6, UI.dark, .45); line(way, 3, col, .95);
    const ring = (r, w, c, a) => line(Array.from({ length: 33 }, (_, i) => Q(lx + Math.cos(i / 16 * Math.PI) * r, ly, lz + Math.sin(i / 16 * Math.PI) * r)), w, c, a), r = f.kind === 'cup' ? .2 : .13; ring(r, 8, UI.dark, .6); ring(r, 4, col, 1); cx.restore();
    above(f, g.s.cups[1 - m.s], m.s ? RED : BLUE, col);
    const bw = Math.min(260, Gfx.w * .55), by = Gfx.h * (wide() ? .95 : .57); card(cx, mid - bw / 2, by - 12, bw, 24, '#1c2124'); cx.fillStyle = '#4f8a2c'; cx.fillRect(mid - bw / 2 + 3, by - 9, (bw - 6) * clamp(aimP + sp, 0, 1), 18); txt(cx, 'Power ' + Math.round(aimP * 100), mid, by, 14, UI.text, 1);
  }

  /* the other side's cups from straight above, with the spot the ball is heading for */
  function above(f, m, cup, col) {
    const u = wide() ? 104 : 74, w = u * 1.3, h = u * 1.42, x = wide() ? 14 : 12, y = wide() ? 66 : 64, at = (a, b) => [x + w / 2 - a * u, y + h - 24 - (b - 1.85) * u], dot = (p, r, c, a = 1) => { cx.globalAlpha = a; cx.fillStyle = c; cx.beginPath(); cx.arc(p[0], p[1], r, 0, TAU); cx.fill(); };
    cx.save(); card(cx, x, y, w, h, '#1f5b43'); for (const i of Pong.list(m)) { const p = at(...Pong.at(i)), hit = i === f.slot && f.kind === 'cup'; dot(p, Pong.RIM * u, hit ? col : '#f4efe6'); dot(p, Pong.RIM * u - 3, cup); }
    const p = at(f.at[0], f.at[2]), q = [clamp(p[0], x + 8, x + w - 8), clamp(p[1], y + 8, y + h - 24)], r = Math.max(4, Pong.BALL * u); dot(q, r + 2, UI.dark); dot(q, r, col); cx.globalAlpha = 1;
    txt(cx, f.kind === 'cup' ? f.bounced && Pong.num(m) > 1 ? 'Two cups' : 'In the cup' : f.kind === 'rim' ? 'On the rim' : f.at[2] < 1.9 ? 'Too short' : f.at[2] > 2.9 ? 'Too far' : f.kind === 'floor' ? 'Off the table' : 'Misses', x + w / 2, y + h - 10, 13, col, 1); cx.restore();
  }

  /* ---------- throwing ---------- */
  function steer(dt) { if (!myThrow()) return; aimA = clamp(aimA + ((held.ArrowRight || held.KeyD ? 1 : 0) - (held.ArrowLeft || held.KeyA ? 1 : 0)) * dt * -.09, -.2, .2); aimP = clamp(aimP + ((held.ArrowUp || held.KeyW ? 1 : 0) - (held.ArrowDown || held.KeyS ? 1 : 0)) * dt * .22, 0, 1); }
  function pointer(kind, e) {
    if (kind === 'down') { if (myThrow() && !drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, a: aimA, p: aimP }; } else if (drag && drag.id === e.pointerId) { if (kind === 'up') drag = null; else { const k = Settings.aim(e.pointerType !== 'mouse'); aimA = clamp(drag.a - (e.clientX - drag.x) * .0005 * k, -.2, .2); aimP = clamp(drag.p - (e.clientY - drag.y) * .0022 * k, 0, 1); } } return true;
  }
  function key(code, down, e) { if (!down) { held[code] = 0; return true; } if (e && e.repeat) return true; if (code === 'Space' || code === 'Enter') toss(); else if (code === 'KeyB') { low = !low; aimP = low ? .45 : .5; panel(true); } else held[code] = 1; return code !== 'Tab'; }
  addEventListener('blur', () => { for (const k in held) held[k] = 0; drag = null; });

  /* ---------- the panel ---------- */
  const names = l => l.map(q => { const s = SKINS.findIndex(k => k[0] + '/' + k[1] === q[0]); return `<li style="--c:${RAR[q[1]][1]}">${s < 0 ? '' : `<img alt="" src="${iconURL(s)}">`}<b>${esc(q[0].slice(q[0].indexOf('/') + 1))}</b><span>${usd(q[3])}</span></li>`; }).join('');
  const betBox = (h, l, none) => `<div class="bet"><h3>${h}${l.length ? `<span>${usd(Match.worth(l))}</span>` : ''}</h3>${l.length ? `<ul>${names(l)}</ul>` : `<p>${none}</p>`}</div>`;
  const cups = (s, n) => `<p class="cups"><b style="color:${s ? '#7fb0ff' : '#ff8a80'}">${NAMES[s]}</b><span>${esc(n)}</span><strong>${Pong.num(view(M.slot[table()]).cups[s])}</strong></p>`;
  function body() {
    const t = table(), m = seat(), q = M.slot[t], g = q.game, who = [0, 1].map(s => m && m.s === s ? 'You' : q.seats[s] ? q.seats[s].n : q.seats[1 - s] && q.seats[1 - s].tb.b ? 'Bot' : 'Empty');
    if (!m) return `<h2>Watching</h2>${g ? cups(0, who[0]) + cups(1, who[1]) + (g.end && !flying(q) ? `<p class="now">${g.end.w < 0 ? 'A draw' : esc(who[g.end.w]) + ' won'}</p>` : `<p class="now">${esc(who[view(q).t])} to throw</p>`) + (q.bet && q.bet[0].length + q.bet[1].length ? betBox(esc(who[0]) + ' bet', q.bet[0], 'Nothing') + betBox(esc(who[1]) + ' bet', q.bet[1], 'Nothing') : '') : '<p>Nobody is playing yet.</p>'}<div class="btns"><button data-bp="leave">Stop watching</button></div>`;
    const o = q.seats[1 - m.s], foe = o ? esc(o.n) : m.b ? 'the bot' : 'the other player';
    if (!m.g) return `<h2>Beer pong</h2>${o ? `<p>You are playing <b>${foe}</b>. ${o.tb.g ? 'They are still looking at the last game.' : 'Play for fun, or each bet skins and the winner takes them all.'}</p>
      <div class="btns">${m.ok ? '<button data-bp="unready">Wait, not ready</button>' : `<button data-bp="bet" ${o.tb.g || M.asking ? 'disabled' : ''}>Bet skins</button><button class="big" data-bp="ready" ${o.tb.g || M.asking ? 'disabled' : ''}>Play for fun</button>`}</div><p class="now">${M.asking ? 'Agreeing on a bet...' : m.ok ? 'Waiting for ' + foe + ' to agree' : o.tb.ok ? foe + ' wants to play for fun' : ''}</p><p class="fine">With a bet on, leaving or losing connection for a minute counts as a loss.</p>`
      : `<p>Waiting for someone to take the other end. While you wait, play a bot for fun.</p><div class="btns">${['Easy', 'Normal', 'Hard'].map((n, i) => `<button data-bp="bot" data-v="${i + 1}">${n} bot</button>`).join('')}</div>`}<div class="btns"><button data-bp="leave">Leave table</button></div>`;
    const r = M.result, wait = flying(q); if (g.end && !wait) { const e = g.end, why = { R: e.w === m.s ? foe + ' gave up' : 'You gave up', T: 'Time ran out', A: foe + ' left' }[e.how] || (e.how === 'V' ? 'The game was called off' : ''); return `<h2>${e.w < 0 ? 'A draw' : e.w === m.s ? 'You win' : 'You lose'}</h2><p>${why}</p>${cups(0, who[0]) + cups(1, who[1])}${r && r.got.length ? betBox('You won', r.got, '') : ''}${r && r.lost.length ? betBox('You lost', r.lost, '') : ''}${r && r.how === 'draw' && m.w.length ? '<p>Your skins are back in your inventory.</p>' : ''}<div class="btns"><button class="big" data-bp="again">Play again</button><button data-bp="leave">Leave table</button></div>`; }
    const v = view(q), my = v.t === m.s; return `<h2>${my ? 'Your throw' : m.b ? 'Bot to throw' : foe + ' to throw'}</h2>${cups(0, who[0]) + cups(1, who[1])}<p class="now">${M.missing > 2500 ? foe + ' lost connection. You win if they are not back within a minute.' : (v.reb ? my ? 'Last chance: throw until you miss. ' : 'Last chance for them. ' : my ? v.left + (v.left === 1 ? ' ball left. ' : ' balls left. ') : '') + '<span id="bpt"></span>'}</p>
      <div class="btns"><button data-bp="low" aria-pressed="${low}">${low ? 'Bounce shot on' : 'Bounce shot'}</button><button class="big" data-bp="throw" ${my && !wait ? '' : 'disabled'}>Throw</button></div><p class="fine">${touch ? 'Drag up or down for power, sideways to aim, then tap Throw.' : 'Drag or use the arrow keys to aim. Space throws, B is a bounce shot.'} Your hand drifts, so throw while the ring is green. Bounce shots take two cups.</p>
      ${m.w.length ? betBox('At stake', [...M.bet[0], ...M.bet[1]], '') : ''}<div class="btns"><button data-bp="quit">${said === 'quit' ? 'Really give up?' : m.b ? 'Leave table' : 'Give up'}</button></div>`;
  }
  function panel(force) {
    if (!mode || table() < 0) { if (!root.hidden) { root.hidden = true; root.innerHTML = ''; sig = ''; delete document.body.dataset.bp; } return; } root.hidden = false; document.body.dataset.bp = 1; const h = body(); if (force || h !== sig) {
      const f = root.contains(document.activeElement) && document.activeElement.dataset, l = root.querySelector('.pick'), top = l ? l.scrollTop : 0, rt = root.scrollTop; sig = h; root.innerHTML = h; root.scrollTop = rt; if (root.querySelector('.pick')) root.querySelector('.pick').scrollTop = top; if (f) { const e = [...root.querySelectorAll('button')].find(b => b.dataset.bp === f.bp && b.dataset.id === f.id && b.dataset.v === f.v); if (e) e.focus(); }
    }
    const c = $('bpt'), s = seat() ? M.left() : null; if (c) c.textContent = s === null ? '' : s + ' seconds';
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-bp]'); if (!b) return; const { bp, id, v } = b.dataset; if (bp !== 'quit') said = '';
    if (bp === 'leave') leave(); else if (bp === 'quit') { if (seat().b) leave(); else if (said) { said = ''; leave(); } else { said = 'quit'; setTimeout(() => { said = ''; }, 3000); } } else if (bp === 'bot') M.bot(+v); else if (bp === 'bet') M.wager();
    else if (bp === 'ready') M.agree(); else if (bp === 'unready') M.agree(false); else if (bp === 'again') M.again(); else if (bp === 'low') { low = !low; aimP = low ? .45 : .5; } else if (bp === 'throw') { toss(); b.blur(); } panel(true);
  });
  Hub.section('lounge', { setup, still, draw, words, range: 55 });
  return { join, watch, leave, get active() { return active(); }, get match() { return M; }, aim(a, p, l = false) { aimA = a; aimP = p; low = l; }, toss };
})();
