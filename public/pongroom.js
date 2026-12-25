/* The beer pong room: two tables, throwing, bets and watching. Rules are in pong.js, seats and bets in match.js.
   The place that holds the room calls setup(host) once, then every frame draw(tm) and, after the camera is set, words(tm).
   host: { x, z, rot: where the middle of the room is, id(), connected(), people(): [{ id, n, c, tb }] without me, send(tb): publish my record,
   walk(x, z, ang): put my character there, stakes: holds and pays out bets (Match.stakes if left out) }.
   near(x, z) gives the table someone is standing at. While `active`, this file takes the camera, keys and touches. */
'use strict';
Match.KINDS.pong = { start: Pong.start, play: Pong.play, over: Pong.over, turn: s => s.t, win: w => w, bot: Pong.bot, limit: 45, pause: 3000 };
const PongRoom = window.PongRoom = (() => {
  const TABLES = [[-3.9, 0], [3.9, 0]], HALF = 8, STAND = 3.75, RED = '#c3272b', BLUE = '#2459b8', NAMES = ['Red', 'Blue'];
  let host = null, M = null, watching = -1, sin = 0, cos = 1, aimA = 0, aimP = .5, low = false, drag = null, picking = false, sig = '', uiAt = 0, said = '', flash = null; const held = {}, shows = new WeakMap(), root = document.createElement('div'); root.id = 'bp'; root.hidden = true; document.body.append(root);
  const W = (x, z) => [host.x + x * cos + z * sin, host.z - x * sin + z * cos], local = (x, z) => { x -= host.x; z -= host.z; return [x * cos - z * sin, x * sin + z * cos]; };
  const D = (m, x, y, z, w, h, d, col, em, ry = 0, rx = 0, rz = 0) => { const [X, Z] = W(x, z); Gfx.draw(m, T(X, y, Z, w, h, d, host.rot + ry, rx, rz), col, em); }, P = (x, y, z) => { const [X, Z] = W(x, z); return Gfx.project(X, y, Z); };
  const side = s => s ? -1 : 1, seat = () => M && M.me, table = () => M && M.me ? M.me.t : watching, active = () => table() >= 0;

  function setup(h) {
    host = h; host.rot = h.rot || 0; sin = Math.sin(host.rot); cos = Math.cos(host.rot); const stakes = h.stakes || Match.stakes; if (stakes.sweep) { const n = stakes.sweep(); if (n) toast('You left a beer pong bet unfinished, so it was lost'); }
    M = Match.make({ key: 'pong', tables: ['pong', 'pong'], id: h.id, connected: h.connected, people: h.people, send: h.send, tell: toast, changed: () => { sig = ''; }, stakes, ended: how => { how === 'win' ? Snd.win() : how === 'lose' ? Snd.lose() : Snd.beep(1); } });
  }
  const place = () => { const m = seat(); if (!m) return; const [x, z] = W(TABLES[m.t][0], TABLES[m.t][1] - side(m.s) * STAND); host.walk(x, z, host.rot + (m.s ? Math.PI : 0)); };
  function join(t) { if (!M || active()) return; if (!M.sit(t)) return; place(); aimA = 0; aimP = .5; low = false; picking = false; drag = null; watching = -1; panel(true); }
  function watch(t) { if (seat()) return; watching = t; panel(true); }
  function leave() { drag = null; for (const k in held) held[k] = 0; if (seat()) { M.stand(); } watching = -1; panel(true); }
  function near(x, z) { if (!host) return -1; const [a, b] = local(x, z); return TABLES.findIndex(([X, Z]) => Math.abs(a - X) < 2.6 && Math.abs(b - Z) < 5.2); }
  /* things people walk into, as boxes in the hub: [x, z, half width, half depth] for a room that is turned by quarter turns */
  const solids = () => TABLES.map(([x, z]) => { const [X, Z] = W(x, z), q = Math.abs(cos) > .5; return q ? [X, Z, 1.15, 3.2] : [X, Z, 3.2, 1.15]; });

  /* what a table is showing right now: the last throw flies before its result is shown */
  function show(q) { const g = q.game; if (!g) return null; let o = shows.get(g); if (!o) shows.set(g, o = { n: g.l.length, a: null }); if (g.s.n !== o.k) { if (o.k !== undefined && g.s.last && g.l.length > o.n) { o.a = { ...g.s.last, t: performance.now(), hop: 0 }; } o.k = g.s.n; o.n = g.l.length; } if (o.a) { const e = (performance.now() - o.a.t) / 1000; o.a.e = e; if (e > o.a.path.length / 60 + 1) { o.a = null; sig = ''; } } return o; }
  const flying = q => { const o = show(q); return !!(o && o.a); }, myThrow = () => { const m = seat(); return !!m && M.playing() && !M.leaving && M.game.turn === m.s && !flying(M.slot[m.t]) && (m.b || host.connected()); };
  const sway = (tm = performance.now() / 1000) => [Math.sin(tm * 1.7) * .008 + Math.sin(tm * 2.9) * .004, Math.sin(tm * 2.3) * .012];
  function toss() { if (!myThrow()) return; const [a, p] = sway(); if (M.move(Pong.aim(aimA + a, clamp(aimP + p, 0, 1), low))) { Snd.dash(); drag = null; panel(true); } }

  /* ---------- the room ---------- */
  function draw(tm) {
    if (!host) return; if (seat() && M.game && M.game.end && drag) drag = null; const eye = local(Gfx.cam.eye[0], Gfx.cam.eye[2]), far = Math.hypot(...eye);
    D('box', 0, .012, 0, HALF * 2, .02, HALF * 2, '#3a2a22'); for (let i = -7; i <= 7; i++) D('box', i * 1.06, .025, 0, .03, .01, HALF * 2, '#241a15');
    /* walls that stand between the camera and the room are left out */
    for (const [x, z, w, ry] of [[0, HALF, HALF * 2, 0], [-HALF, 0, HALF * 2, Math.PI / 2], [HALF, 0, HALF * 2, Math.PI / 2]]) { if (x * eye[0] / HALF > HALF - .4 || z * eye[1] / HALF > HALF - .4) continue; D('box', x, 1.7, z, w, 3.4, .25, '#4b2f2a', 0, ry); D('box', x * .985, .55, z * .985, w - .3, 1.1, .14, '#2b1d18', 0, ry); D('box', x * .984, 3.25, z * .984, w - .3, .06, .1, '#ff9a3c', .9, ry); }
    if (eye[1] < HALF - .4) { for (const [x, c] of [[-1.5, RED], [1.5, BLUE]]) D('box', x, 2.35, HALF - .22, 2.8, 1, .1, c, .25); for (const x of [-6.6, -5.7, 5.7, 6.6]) { D('cyl', x, .5, HALF - .9, .72, 1, .72, '#8f969c'); D('cyl', x, .3, HALF - .9, .76, .06, .76, '#646b70'); D('cyl', x, .72, HALF - .9, .76, .06, .76, '#646b70'); D('cyl', x, 1.03, HALF - .9, .5, .06, .5, '#4a5054'); } }
    if (far < 30) for (const [x] of TABLES) for (let i = 0; i < 9; i++) { const z = (i - 4) * .95, on = calm.matches ? .9 : .65 + .3 * Math.sin(tm * 2 + i * 1.3 + x); D('ball', x + (i & 1 ? 1.5 : -1.5), 3.35 - Math.cos(z * .9) * .12, z, .13, .13, .13, i % 3 ? '#ffcf70' : '#ff8a5a', on); }
    M.tick(); M.slot.forEach((q, t) => oneTable(q, t, tm, far)); place(); input(); if (performance.now() - uiAt > 200) { uiAt = performance.now(); panel(); }
  }
  function cup(x, z, col, up = 0, tilt = 0) { const y = Pong.TOP + up; D('beam', x, y + Pong.CUP_H / 2, z, .35, Pong.CUP_H, .35, col, .06, 0, tilt); D('cyl', x, y + .02, z, .24, .03, .24, col); D('cyl', x, y + .33, z, .315, .02, .315, '#e8a92c', .18); D('ring', x, y + Pong.CUP_H, z, .37, .26, .37, '#f4efe6', .1); }
  function oneTable(q, t, tm, far) {
    const [X, Z] = TABLES[t], g = q.game, o = show(q), a = o && o.a, H = Pong.TOP, w = Pong.WIDE, L = Pong.LEN;
    D('box', X, H - .05, Z, w, .1, L, '#1f5b43'); D('box', X, H - .06, Z, w + .08, .09, L + .08, '#e9ece8'); D('box', X, H + .002, Z, .03, .006, L, '#dfe6e0'); D('box', X, H + .002, Z, w, .006, .03, '#dfe6e0'); for (const i of [-1, 1]) for (const k of [-1, 1]) D('box', X + i * .74, H / 2 - .05, Z + k * 2.6, .09, H - .1, .09, '#30353a');
    for (const s of [0, 1]) {
      const by = 1 - s, sg = side(by), before = a && a.by === by, m = before ? a.cups : g ? g.s.cups[s] : 63, land = before ? a.e - (a.path.length - 1) / 60 : -1;
      for (const i of Pong.list(m)) { const [x, z] = Pong.at(i); let up = 0; if (before && land > 0 && a.took.includes(i)) { up = land * land * 2.6; if (land > .75) continue; } cup(X + x * sg, Z + z * sg, s ? BLUE : RED, up, 0); }
    }
    if (a) {
      const n = a.path.length, f = Math.min(n - 1, a.e * 60), i = Math.floor(f), k = f - i, p = a.path[i], r = a.path[Math.min(n - 1, i + 1)], sg = side(a.by), at = [0, 1, 2].map(j => lerp(p[j], r[j], k)); if (!(a.took.length && f >= n - 1)) D('ball', X + at[0] * sg, at[1], Z + at[2] * sg, .15, .15, .15, '#ffffff', .4);
      if (i > a.hop) { for (let j = Math.max(1, a.hop); j < i; j++) if (a.path[j][1] < a.path[j - 1][1] && a.path[j + 1] && a.path[j + 1][1] > a.path[j][1] + .004 && t === table()) Snd.tick(); a.hop = i; }
      if (f >= n - 1 && !a.done) { a.done = 1; const near = t === table(); if (a.took.length) { const [x, z] = W(X + a.path[n - 1][0] * sg, Z + a.path[n - 1][2] * sg); Bits.burst(x, H + .5, z, 12, ['#e8a92c', '#ffffff', a.by ? RED : BLUE], 3); if (near) Snd.coin(a.took.length); } if (near) flash = { t: performance.now(), s: a.took.length > 1 ? 'Bounce! Two cups' : a.took.length ? a.back ? 'Both in! Throw again' : 'Sunk it!' : 'Miss', s2: a.over ? 'Overtime, three cups each' : g.s.reb && !g.end && a.took.length ? 'Last cup! ' + NAMES[g.turn] + ' throws until a miss' : '' }; }
    } else if (g && !g.end) { const s = g.turn, sg = side(s), y = 1.5 + Math.sin(tm * 3) * .03; if (!(seat() && seat().t === t && seat().s === s)) D('ball', X + .3 * sg, y, Z - 3.1 * sg, .15, .15, .15, '#ffffff', .4); }
    const pot = q.bet && g ? [...q.bet[0], ...q.bet[1]] : []; if (pot.length && far < 16) pot.forEach((d, i) => { const s = SKINS.find(k => k[0] + '/' + k[1] === d[0]), n = pot.length, [x, z] = W(X, Z + (i - (n - 1) / 2) * .8); if (s) drawGun3D(s[0], s[2], s[3], x, 2.7 + Math.sin(tm * 1.5 + i) * .04, z, .34, host.rot + tm * .7 + i, 0, .5); });
  }

  /* ---------- camera and text on top ---------- */
  const wide = () => Gfx.w > 760;
  function camera() {
    const t = table(); if (t < 0) return false; const [X, Z] = TABLES[t], m = seat(), sg = m ? side(m.s) : 1, e = m ? W(X, Z - 5.7 * sg) : W(X + (t ? 6 : -6), Z - 2.6), a = m ? W(X, Z + 1.7 * sg) : W(X, Z), tall = tallView();
    Object.assign(Gfx.cam, { eye: [e[0], m ? 3.1 : 4, e[1]], at: [a[0], m ? .9 : .8, a[1]], need: m ? 1.75 : 3.6, base: m ? .56 : .66, ox: wide() ? -330 / Gfx.w : 0, oy: wide() ? 0 : .34, dim: 1 }); Gfx.setCam(); return true;
  }
  const hides = id => !!seat() && id === host.id(); /* my own character would stand in front of the camera */
  function words(tm) {
    if (!host) return; const eye = local(Gfx.cam.eye[0], Gfx.cam.eye[2]), mine = table(), now = performance.now();
    const S = (s, x, y, z, size, col) => { const p = P(x, y, z); if (p[2] > .5) txt(cx, s, p[0], p[1], size, col, 1); };
    if (Math.hypot(...eye) < 24 && mine < 0) { if (eye[1] < HALF) S('Beer pong', 0, 2.45, HALF - .3, 26, '#ffffff'); M.slot.forEach((q, t) => { const [X, Z] = TABLES[t], g = q.game, n = q.seats.map((p, s) => p ? p.n : g && s !== undefined && q.seats[1 - s] && q.seats[1 - s].tb.b ? 'Bot' : ''); S(g ? `${n[0] || '?'} ${Pong.num(g.s.cups[0])} : ${Pong.num(g.s.cups[1])} ${n[1] || '?'}` : n[0] || n[1] ? (n[0] || n[1]) + ' wants a game' : 'Free table', X, 3.05, Z, 17, UI.text); if (q.bet && g) { const v = Match.worth(q.bet[0]) + Match.worth(q.bet[1]); if (v) S(usd(v) + ' at stake', X, 2.25, Z, 15, UI.go); } }); }
    if (mine < 0) return; const mid = P(TABLES[mine][0], 1, TABLES[mine][1])[0], top = Gfx.h * (wide() ? .13 : .16), g = M.slot[mine].game;
    if (g && wide()) for (const s of [0, 1]) { const p = P(TABLES[mine][0], 1.75, TABLES[mine][1] - side(s) * 2.6); if (p[2] > .5 && !(seat() && seat().s === s)) txt(cx, Pong.num(g.s.cups[s]) + ' left', p[0], p[1], 17, UI.text, 1); }
    if (flash && now - flash.t < 1700) { const k = (now - flash.t) / 1700; cx.globalAlpha = Math.min(1, (1 - k) * 4); txt(cx, flash.s, mid, top, wide() ? 44 : 32, flash.s === 'Miss' ? UI.text : UI.go, UI.dark); if (flash.s2) txt(cx, flash.s2, mid, top + 40, 20, UI.text, 1); cx.globalAlpha = 1; }
    if (!myThrow()) return; const [sa, sp] = sway(), v = Pong.read(Pong.aim(aimA + sa, clamp(aimP + sp, 0, 1), low)), [X, Z] = TABLES[mine], sg = side(seat().s); let [x, y, z] = Pong.FROM, vy = v[1], n = 0; D('ball', X, y, Z + z * sg, .15, .15, .15, '#ffffff', .4);
    /* the first half of the flight is shown; the rest is up to you */
    cx.fillStyle = '#ffffff'; for (let i = 0; i < 200 && z < -.35; i++) { x += v[0] / 60; vy -= 9.8 / 60; y += vy / 60; z += v[2] / 60; if (y < Pong.TOP + .07) { y = Pong.TOP + .07; vy = -vy * .82; } if (i % 3) continue; const p = P(X + x * sg, y, Z + z * sg); if (p[2] < .5) continue; cx.globalAlpha = .9 - n++ * .055; cx.beginPath(); cx.arc(p[0], p[1], Math.max(2, 22 / p[2]), 0, TAU); cx.fill(); } cx.globalAlpha = 1;
    const bw = Math.min(260, Gfx.w * .55), by = Gfx.h * (wide() ? .93 : .55); card(cx, mid - bw / 2, by - 9, bw, 18, '#1c2124'); cx.fillStyle = UI.go; cx.fillRect(mid - bw / 2 + 3, by - 6, (bw - 6) * clamp(aimP + sp, 0, 1), 12); txt(cx, 'Power ' + Math.round(aimP * 100), mid, by - 24, 16, UI.text, 1);
  }

  /* ---------- throwing ---------- */
  let inAt = performance.now();
  function input() { const t = performance.now(), dt = Math.min(.1, (t - inAt) / 1000); inAt = t; if (!myThrow()) return; aimA = clamp(aimA + ((held.ArrowRight || held.KeyD ? 1 : 0) - (held.ArrowLeft || held.KeyA ? 1 : 0)) * dt * -.09, -.2, .2); aimP = clamp(aimP + ((held.ArrowUp || held.KeyW ? 1 : 0) - (held.ArrowDown || held.KeyS ? 1 : 0)) * dt * .22, 0, 1); }
  const eat = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  addEventListener('pointerdown', e => { if (!active() || e.target !== pad) return; Snd.wake(); touch = e.pointerType !== 'mouse'; eat(e); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); if (!myThrow() || drag) return; try { pad.setPointerCapture(e.pointerId); } catch { } drag = { id: e.pointerId, x: e.clientX, y: e.clientY, a: aimA, p: aimP, far: 0 }; }, true);
  addEventListener('pointermove', e => { if (!active() || e.target !== pad) return; e.stopImmediatePropagation(); if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far = Math.max(drag.far, Math.hypot(dx, dy)); aimA = clamp(drag.a - dx * .0005, -.2, .2); aimP = clamp(drag.p - dy * .0022, 0, 1); }, true);
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (!active() || e.target !== pad) return; e.stopImmediatePropagation(); if (!drag || drag.id !== e.pointerId) return; drag = null; }, true);
  addEventListener('keydown', e => {
    if (!active() || document.querySelector('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Tab' || /BUTTON/.test(e.target.tagName) && /Space|Enter/.test(e.code)) return; e.stopImmediatePropagation();
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.code === 'Escape' && !e.repeat) { if (picking) { picking = false; panel(true); } else if (!M.playing()) leave(); return; } if (e.repeat) return; if (e.code === 'Space' || e.code === 'Enter') toss(); else if (e.code === 'KeyB') { low = !low; panel(true); } else held[e.code] = 1;
  }, true);
  addEventListener('keyup', e => { held[e.code] = 0; }, true); addEventListener('blur', () => { for (const k in held) held[k] = 0; drag = null; });

  /* ---------- the panel ---------- */
  const names = l => l.map(q => { const s = SKINS.findIndex(k => k[0] + '/' + k[1] === q[0]); return `<li style="--c:${RAR[q[1]][1]}">${s < 0 ? '' : `<img alt="" src="${iconURL(s)}">`}<b>${esc(q[0].slice(q[0].indexOf('/') + 1))}</b><span>${usd(q[3])}</span></li>`; }).join('');
  const betBox = (h, l, none) => `<div class="bet"><h3>${h}${l.length ? `<span>${usd(Match.worth(l))}</span>` : ''}</h3>${l.length ? `<ul>${names(l)}</ul>` : `<p>${none}</p>`}</div>`;
  const cups = (s, n) => `<p class="cups"><b style="color:${s ? '#7fb0ff' : '#ff8a80'}">${NAMES[s]}</b><span>${esc(n)}</span><strong>${Pong.num(M.slot[table()].game.s.cups[s])}</strong></p>`;
  function body() {
    const t = table(), m = seat(), q = M.slot[t], g = q.game, who = [0, 1].map(s => m && m.s === s ? 'You' : q.seats[s] ? q.seats[s].n : q.seats[1 - s] && q.seats[1 - s].tb.b ? 'Bot' : 'Empty');
    if (!m) return `<h2>Watching</h2>${g ? cups(0, who[0]) + cups(1, who[1]) + (g.end ? `<p class="now">${g.end.w < 0 ? 'A draw' : esc(who[g.end.w]) + ' won'}</p>` : `<p class="now">${esc(who[g.turn])} to throw</p>`) + (q.bet && q.bet[0].length + q.bet[1].length ? betBox(esc(who[0]) + ' bet', q.bet[0], 'Nothing') + betBox(esc(who[1]) + ' bet', q.bet[1], 'Nothing') : '') : '<p>Nobody is playing yet.</p>'}<div class="btns"><button data-bp="leave">Stop watching</button></div>`;
    const o = q.seats[1 - m.s], foe = o ? esc(o.n) : m.b ? 'the bot' : 'the other player';
    if (picking && !m.g) { const all = Inventory.all().filter(d => d.s >= 0); return `<h2>Choose your bet</h2><p>Up to ${Match.MAX_BET} skins. You lose them if you lose.</p><ul class="pick">${all.slice(0, 200).map(d => `<li style="--c:${RAR[d.k][1]}"><button data-bp="pick" data-id="${esc(d.id)}" aria-pressed="${M.ids.includes(d.id)}"><img alt="" src="${iconURL(d.s)}"><b>${esc(SKINS[d.s][1])}</b><span>${usd(d.v)}</span></button></li>`).join('')}</ul><div class="btns"><button class="big" data-bp="picked">Done${m.w.length ? ', ' + usd(Match.worth(m.w)) : ''}</button></div>`; }
    if (!m.g) return `<h2>Beer pong</h2>${o ? `<p>You are playing <b>${foe}</b>. ${o.tb.g ? 'They are still looking at the last game.' : 'Bet skins, or play for fun.'}</p>${betBox('Your bet', m.w, 'Nothing yet')}${betBox(foe + (/s$/.test(o.n) ? "'" : "'s") + ' bet', o.tb.w, 'Nothing yet')}
      <div class="btns">${m.ok ? `<button data-bp="unready">Wait, not ready</button>` : `<button data-bp="bet">${m.w.length ? 'Change bet' : 'Bet skins'}</button><button class="big" data-bp="ready" ${o.tb.g ? 'disabled' : ''}>${m.w.length || o.tb.w.length ? 'Agree to bet' : 'Play for fun'}</button>`}</div><p class="now">${m.ok ? 'Waiting for ' + foe + ' to agree' : o.tb.ok ? foe + ' is ready' : ''}</p>${m.w.length || o.tb.w.length ? '<p class="fine">The winner takes both bets. Leaving, or losing connection for a minute, counts as a loss.</p>' : ''}`
      : `<p>Waiting for someone to take the other end. While you wait, play a bot for fun.</p><div class="btns">${['Easy', 'Normal', 'Hard'].map((n, i) => `<button data-bp="bot" data-v="${i + 1}">${n} bot</button>`).join('')}</div>`}<div class="btns"><button data-bp="leave">Leave table</button></div>`;
    const r = M.result, wait = flying(q); if (g.end && !wait) { const e = g.end, why = { R: e.w === m.s ? foe + ' gave up' : 'You gave up', T: 'Time ran out', A: foe + ' left' }[e.how] || (e.how === 'V' ? 'The game was called off' : ''); return `<h2>${e.w < 0 ? 'A draw' : e.w === m.s ? 'You win' : 'You lose'}</h2><p>${why}</p>${cups(0, who[0]) + cups(1, who[1])}${r && r.got.length ? betBox('You won', r.got, '') : ''}${r && r.lost.length ? betBox('You lost', r.lost, '') : ''}${r && r.how === 'draw' && m.w.length ? '<p>Your skins are back in your inventory.</p>' : ''}<div class="btns"><button class="big" data-bp="again">Play again</button><button data-bp="leave">Leave table</button></div>`; }
    const my = g.turn === m.s; return `<h2>${my ? 'Your throw' : m.b ? 'Bot to throw' : foe + ' to throw'}</h2>${cups(0, who[0]) + cups(1, who[1])}<p class="now">${M.missing > 2500 ? foe + ' lost connection. You win if they are not back within a minute.' : (g.s.reb ? my ? 'Last chance: throw until you miss. ' : 'Last chance for them. ' : my ? g.s.left + (g.s.left === 1 ? ' ball left. ' : ' balls left. ') : '') + '<span id="bpt"></span>'}</p>
      <div class="btns"><button data-bp="low" aria-pressed="${low}">${low ? 'Bounce shot on' : 'Bounce shot'}</button><button class="big" data-bp="throw" ${my && !wait ? '' : 'disabled'}>Throw</button></div><p class="fine">${touch ? 'Drag up or down for power, sideways to aim, then tap Throw.' : 'Drag or use the arrow keys to aim. Space throws, B is a bounce shot.'} A bounce shot is harder and takes two cups.</p>
      ${m.w.length ? betBox('At stake', [...M.bet[0], ...M.bet[1]], '') : ''}<div class="btns"><button data-bp="quit">${said === 'quit' ? 'Really give up?' : m.b ? 'Leave table' : 'Give up'}</button></div>`;
  }
  function panel(force) {
    const t = table(); if (t < 0) { if (!root.hidden) { root.hidden = true; root.innerHTML = ''; sig = ''; delete document.body.dataset.bp; } return; } root.hidden = false; document.body.dataset.bp = 1; const h = body(); if (force || h !== sig) {
      const f = root.contains(document.activeElement) && document.activeElement.dataset, l = root.querySelector('.pick'), top = l ? l.scrollTop : 0, rt = root.scrollTop; sig = h; root.innerHTML = h; root.scrollTop = rt; if (root.querySelector('.pick')) root.querySelector('.pick').scrollTop = top; if (f) { const e = [...root.querySelectorAll('button')].find(b => b.dataset.bp === f.bp && b.dataset.id === f.id && b.dataset.v === f.v); if (e) e.focus(); }
    }
    const c = $('bpt'), s = seat() ? M.left() : null; if (c) c.textContent = s === null ? '' : s + ' seconds';
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-bp]'); if (!b) return; const { bp, id, v } = b.dataset; if (bp !== 'quit') said = '';
    if (bp === 'leave') leave(); else if (bp === 'quit') { if (seat().b) leave(); else if (said) { said = ''; M.stand(); } else { said = 'quit'; setTimeout(() => { said = ''; }, 3000); } } else if (bp === 'bot') M.bot(+v); else if (bp === 'bet') picking = true; else if (bp === 'picked') picking = false;
    else if (bp === 'pick') { const all = Inventory.all(), l = M.ids.includes(id) ? M.ids.filter(i => i !== id) : [...M.ids, id]; M.setBet(l.map(i => all.find(d => d.id === i)).filter(Boolean)); }
    else if (bp === 'ready') { M.agree(); picking = false; } else if (bp === 'unready') M.agree(false); else if (bp === 'again') { M.again(); picking = false; } else if (bp === 'low') { low = !low; aimP = low ? .45 : .5; } else if (bp === 'throw') { toss(); b.blur(); } panel(true);
  });
  return { setup, draw, words, camera, hides, near, solids, join, watch, leave, get active() { return active(); }, get match() { return M; }, get size() { return HALF * 2; }, aim(a, p, l = false) { aimA = a; aimP = p; low = l; }, toss };
})();
