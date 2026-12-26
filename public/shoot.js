/* Shooting guns and swinging knives anywhere in the hub. It is for show: nobody is hurt or pushed, except the two people in a fight (fight.js).
   Load after inspect.js and before showroom.js. Weapons, sounds and damage are those of the arena (arena.js), so skins change nothing here either.
     Shoot.press(by), Shoot.let(by)   the trigger goes down (false if nothing can be fired) and up. by: 'mouse', 'key', 'touch', any name
     Shoot.type                       the kind of gun or knife in hand, or ''
     Shoot.out                        a shot was fired a moment ago, so the camera is over the shoulder and there is a crosshair
     Shoot.rules                      set by fight.js during a fight: { live(), foe(), hit(damage, head, point) }. Only then is there ammo, aiming and damage
     Shoot.ray(from, direction, max)  how far until a wall or the ground
   Shared as `sh`: [a number that goes up with every pull of the trigger, 1 while an automatic gun keeps firing, how far up it points, 1 for a stab]. An automatic gun sends its start
   and its end, not every bullet, so that a crowd that shoots costs little traffic. */
'use strict';
const Shoot = window.Shoot = (() => {
  const { sin, cos, min, max, hypot, atan2, asin, sqrt, exp, PI } = Math, EYE = 1.5, FAR = 70, SEEN = 60, HEARD = 45, CALM = 2.5, SWING = .4, sec = () => performance.now() / 1000;
  const guns = () => Arena.GUN, typeOf = a => a && a.hd && SKINS[a.hd.s] ? SKINS[a.hd.s][0] : '', isGun = t => Object.hasOwn(guns(), t), armed = t => !!t && Inspect.can(t);
  const by = new Set(), W = { cool: 0, kick: 0, heat: 0, swing: 9, heavy: 0, load: 0, zoom: 0, ammo: {}, fresh: 0, aim: 0, out: 0, high: 0 };
  let shots = Math.floor(Math.random() * 1e5), pulls = shots, hold = 0, told = null, toldAt = 0, rules = null, lines = [], marks = [], hits = [], mark = 0, breath = 12;

  /* ---------- where a shot goes ---------- */
  function ray(o, d, far = FAR) {
    let t = d[1] < 0 ? min(far, max(0, .02 - o[1]) || (.02 - o[1]) / d[1]) : far; const l = hypot(d[0], d[2]) || 1e-6, u = d[0] / l, v = d[2] / l;
    for (const b of Hub.solids) {
      if (b.off) continue; const x = o[0] - b.x, z = o[2] - b.z, k = -(x * u + z * v); if (k < -b.r || k - b.r > t * l || Math.abs(x * v - z * u) > b.r) continue;
      t = min(t, Arena.slab([x * b.c - z * b.s, o[1], x * b.s + z * b.c], [d[0] * b.c - d[2] * b.s, d[1], d[0] * b.s + d[2] * b.c], -b.w, b.y0, -b.d, b.w, b.y1, b.d));
    }
    return max(0, t);
  }
  const dirOf = (yaw, up) => [sin(yaw) * cos(up), sin(up), cos(yaw) * cos(up)], along = (o, d, t) => o.map((v, i) => v + d[i] * t), diff = (a, b) => atan2(sin(a - b), cos(a - b));
  /* the arena measures people at their size there. People in the hub are a little smaller */
  const SMALL = .9; function body(a, o, d) { const p = { x: a.x, y: a.y, z: a.z, yaw: a.ang }, [t, head] = Arena.bodyAt(p, [a.x + (o[0] - a.x) / SMALL, a.y + (o[1] - a.y) / SMALL, a.z + (o[2] - a.z) / SMALL], d); return [t * SMALL, head]; }
  /* the direction the player aims in. From outside it goes to whatever is in the middle of the screen */
  function aimed() {
    const me = Hub.me, v = Hub.view, o = [me.x, me.y + EYE, me.z]; if (v.first) return { o, yaw: v.yaw, level: -v.pitch, up: -v.pitch + W.kick * .5 };
    const e = Gfx.cam.eye, a = Gfx.cam.at, l = hypot(a[0] - e[0], a[1] - e[1], a[2] - e[2]) || 1, c = [0, 1, 2].map(i => (a[i] - e[i]) / l), near = max(0, (me.x - e[0]) * c[0] + (o[1] - e[1]) * c[1] + (me.z - e[2]) * c[2]) + .7, s = along(e, c, near), p = along(s, c, max(1.5, ray(s, c))), d = p.map((q, i) => q - o[i]);
    const level = atan2(d[1], hypot(d[0], d[2])); return { o, yaw: atan2(d[0], d[2]), level, up: level + W.kick * .5 };
  }

  /* ---------- pulling the trigger ---------- */
  const usual = () => !Hub.mode || rules && rules.mode === Hub.mode, can = () => {
    const me = Hub.me; return !!me && armed(typeOf(me)) && !me.fx && usual() && (!rules || rules.live()) && !Hub._.live.sheet && document.body.dataset.ph === 'show' && !document.querySelector('dialog[open],#showbag');
  };
  function press(who) {
    const m = Hub.mode; if (m && m.id === 'inspect') Hub.release(m); if (!can()) return !!rules; Inspect.stop(); by.add(who); W.fresh = sec(); W.high = who === 'stab' ? 1 : 0; return true;
  }
  const letGo = who => { who ? by.delete(who) : by.clear(); };
  const reload = () => { const g = guns()[typeOf(Hub.me)]; if (!rules || !g || W.load || ammo() >= g.mag) return; W.load = g.rl; Arena.Bang.click(); }, ammo = () => { const t = typeOf(Hub.me), g = guns()[t]; return !g ? 0 : W.ammo[t] === undefined ? g.mag : W.ammo[t]; };
  function fire(tm) {
    const me = Hub.me, t = typeOf(me), g = guns()[t], a = aimed(); shots++; W.out = tm; W.fresh = 0; Arena.Bang.shot(t); if (!Hub.view.first) me.ang = a.yaw;
    if (!g) {
      const w = W.high ? Arena.STAB : Arena.CUT; W.heavy = W.high; W.cool = w.gap; W.swing = 0; if (!rules) return; const f = rules.foe(); if (!f) return; let best = null;
      /* a swing is wide: a small fan, and the nearest hit counts */
      for (const s of [0, -.18, .18, -.34, .34]) { const d = dirOf(a.yaw + s, a.up), [q] = body(f, a.o, d); if (q < Arena.REACH && q < ray(a.o, d, Arena.REACH) && (!best || q < best[0])) best = [q, d]; }
      if (best) land(w.dmg * (cos(f.ang - a.yaw) > .5 ? 2 : 1), 0, along(a.o, best[1], best[0])); return;
    }
    const run = hypot(me.vx, me.vz), zoom = W.zoom > .5; W.cool = g.gap; if (rules) { W.ammo[t] = ammo() - 1; if (W.ammo[t] <= 0) reload(); }
    const from = muzzle(me, t, a), foe = rules && rules.foe(); for (let i = 0; i < (g.n || 1); i++) {
      const r = sqrt(Math.random()) * spread(g, run, zoom), q = Math.random() * TAU; let yaw = a.yaw + cos(q) * r, up = a.up + sin(q) * r; if (foe && touch) [yaw, up] = lean(foe, a.o, yaw, up);
      const d = dirOf(yaw, up), wall = ray(a.o, d), [b, head] = foe ? body(foe, a.o, d) : [Infinity, 0], k = min(wall, b), e = along(a.o, d, k);
      if (b < wall) land(g.dmg * (head ? Arena.HEAD : 1) * (b > g.far ? max(.35, 1 - (b - g.far) * .04) : 1), head, e); else if (wall < FAR) strike(e, i < 3); lines.push({ a: from, b: e, t: 0 });
    }
    W.kick = min(.16, W.kick + g.kick); W.heat = min(1, W.heat + (g.auto ? .16 : .3)); Hub.view.yaw += (Math.random() - .5) * g.kick * .35;
  }
  const spread = (g, run, zoom) => (g.scope ? zoom ? .001 : rules ? g.sp : .012 : g.sp * (zoom ? .6 : 1)) + (Hub.me.on ? run * .002 : .05) + W.heat * .012;
  /* thumbs are less exact than a mouse, so a near miss is pulled onto the other one */
  function lean(f, o, yaw, up) { const x = f.x - o[0], z = f.z - o[2], l = hypot(x, z), y = diff(atan2(x, z), yaw), u = atan2(f.y + 1.1 - o[1], l) - up, e = hypot(y, u); return e < .045 + .5 / max(1, l) ? [yaw + clamp(y, -.045, .045), up + clamp(u, -.045, .045)] : [yaw, up]; }
  function land(n, head, p) { n = max(1, Math.round(n)); mark = 1; const h = hits.find(h => h.t < .05); if (h) { h.n += n; h.head |= head; } else hits.push({ n, head, x: p[0], y: p[1] + .4, z: p[2], t: 0 }); Arena.Bang.ping(head); if (!calm.matches) Bits.burst(...p, 3, ['#ffd070', '#ffffff'], 2); rules.hit(n, head, p); }
  function strike(e, dust) { marks.push({ e, t: sec() }); if (marks.length > 40) marks.shift(); if (dust && !calm.matches) Bits.burst(...e, 2, ['#c8c0a8'], 1.5); }
  /* the end of the barrel: in first person where the gun is in view, and otherwise ahead of the hands */
  function muzzle(p, t, a) {
    const me = p === Hub.me && Hub.view.first; if (me) { const s = Inspect.SITS[t], M = Mat.mul(T(...a.o, 1, 1, 1, a.yaw, -a.up), T(s[1] * (1 - W.zoom), s[2] + .1, s[3] + .45)); return [M[12], M[13], M[14]]; }
    const d = dirOf(a.yaw, a.up), l = /^(rifle|carbine|sniper|shotgun|smg)$/.test(t) ? .95 : .8; return [p.x + d[0] * l - cos(a.yaw) * .13, p.y + 1.22 + d[1] * l, p.z + d[2] * l + sin(a.yaw) * .13];
  }
  /* tell the others, at most five times a second */
  function tell() {
    const t = sec(), v = [pulls, hold, Math.round(aimUp * 10) / 10, W.heavy], o = told; if (t - toldAt < .2 || o && v.every((q, i) => q === o[i])) return;
    if (o && v[0] === o[0] && v[1] === o[1] && (!hold || t - toldAt < .6)) return; /* where it points matters only while it fires */ told = v; toldAt = t; Hub.share('sh', v);
  }

  let aimUp = 0;
  function step(dt) {
    const me = Hub.me, tm = sec(), t = typeOf(me), g = isGun(t) ? guns()[t] : null, down = by.size > 0 || W.fresh > 0; /* also a tap that was over before this frame */
    W.cool = max(0, W.cool - dt); W.kick *= exp(-dt * 7); W.heat = max(0, W.heat - dt * 2.6); W.swing += dt; mark = max(0, mark - dt * 4); breath = min(12, breath + dt * 24);
    if (W.load && (W.load -= dt) <= 0) { W.load = 0; if (g) W.ammo[t] = g.mag; Arena.Bang.click(); } W.zoom += ((rules && W.aim && g && !W.load ? 1 : 0) - W.zoom) * min(1, dt * 14);
    const go = down && can(); if (!go && down && !can() && !rules) by.clear();
    /* automatic guns, knives and thumbs may hold the trigger. A click just before the weapon is ready still counts */
    if (go && !W.cool && !W.load && (W.fresh || !g || g.auto || touch)) { if (rules && g && ammo() <= 0) reload(); else fire(tm); } if (W.fresh && tm - W.fresh > .12) W.fresh = 0;
    const on = tm - W.out < CALM && usual(); if (on) { aimUp = clamp(aimed().level, -1.3, 1.3); if (!Hub.view.first) { me.ang += diff(Hub.view.yaw, me.ang) * min(1, dt * 18); } }
    else if (!Hub.view.first && !Hub.mode && Hub.view.pitch < .05) Hub.view.pitch += (.08 - Hub.view.pitch) * min(1, dt * 5);
    { const was = hold; hold = go && by.size && g && g.auto && !W.load && tm - W.out < .5 ? 1 : 0; if (hold && !was) pulls = shots; else if (!g || !g.auto) pulls = shots; else if (!hold && !was && tm === W.out) pulls = shots; } if (told || W.out) tell();
    for (const a of Hub.people) if (a !== me) others(a, dt); hits = hits.filter(h => (h.t += dt) < .9); lines = lines.filter(l => (l.t += dt) < .07); if (marks.length && tm - marks[0].t > 12) marks.shift();
  }

  /* ---------- everyone else ---------- */
  const recs = new WeakMap(), valid = v => Array.isArray(v) && Number.isInteger(v[0]) && Number.isFinite(v[2]);
  function others(a, dt) {
    const v = a.sh && valid(a.sh.sh) ? a.sh.sh : null; let r = recs.get(a); if (!r) recs.set(a, r = { n: v ? v[0] : null, q: 0, cool: 0, out: -9, swing: 9, up: 0, heavy: 0 }); r.cool = max(0, r.cool - dt); r.swing += dt; if (!v) return;
    if (v[0] !== r.n) { r.q = min(4, r.q + (r.n === null ? 1 : clamp(v[0] - r.n, 1, 3))); r.n = v[0]; } const t = typeOf(a); r.up += (clamp(v[2], -1.4, 1.4) - r.up) * min(1, dt * 14); r.heavy = v[3] === 1;
    if (a.hid || !armed(t)) { r.q = 0; return; } const g = isGun(t) ? guns()[t] : null; if (r.cool || !r.q && !(v[1] === 1 && g && g.auto)) return; r.q = max(0, r.q - 1); r.cool = g ? g.gap : .4; r.out = sec(); r.swing = 0;
    const d = hypot(a.x - Hub.me.x, a.z - Hub.me.z); if (d < (g ? HEARD : 14) && breath >= 1) { breath--; Arena.Bang.shot(t, 2 + d); } if (!g || d > SEEN || a.lod > 1) return;
    for (let i = 0; i < min(3, g.n || 1); i++) { const s = g.sp, k = dirOf(a.ang + (Math.random() - .5) * s, r.up + (Math.random() - .5) * s), o = [a.x, a.y + EYE, a.z], e = ray(o, k); lines.push({ a: muzzle(a, t, { yaw: a.ang, up: r.up }), b: along(o, k, e), t: 0 }); if (e < FAR && d < 25) strike(along(o, k, e), !i && breath > 6); } if (lines.length > 60) lines.splice(0, lines.length - 60);
  }

  /* ---------- how it looks ---------- */
  /* the right hand in a swing, from the hips: back and up, then across or straight ahead. u: 0..1 */
  const REST = [-.36, .06, .3], CUTS = [[0, REST], [.24, [-.62, .44, .06]], [.6, [.12, .2, .52]], [1, REST]], STABS = [[0, REST], [.3, [-.42, .24, -.04]], [.55, [-.1, .32, .66]], [1, REST]];
  function path(l, u) { let i = 0; while (i < l.length - 2 && u > l[i + 1][0]) i++; const [a, p] = l[i], [b, q] = l[i + 1], k = clamp((u - a) / (b - a), 0, 1), e = k * k * (3 - 2 * k); return p.map((v, j) => lerp(v, q[j], e)); }
  Hub.wear('sh', { pose(a) {
    const me = a === Hub.me, r = me ? { out: W.out, up: aimUp + W.kick, swing: W.swing, heavy: W.heavy } : recs.get(a), t = typeOf(a); if (!r || !armed(t) || a.fx || sec() - r.out > (isGun(t) ? CALM : SWING)) return null;
    if (isGun(t)) return { hold: 2, aim: r.up, point: [a.ang, -r.up] }; return { strike: path(r.heavy ? STABS : CUTS, r.swing / SWING) };
  } });
  /* first person: where the weapon is in view, in the space C of the camera. x, y: sway, wall: 0..1 when something is right in front.
     A knife is moved by the arm (Inspect.blade), so that the wrist never bends further than a real one */
  function held(type, C, x, y, wall) {
    const g = Inspect.SITS[type], u = clamp(W.swing / .3, 0, 1), k = u < 1 ? sin(u * PI) : 0;
    if (!g) return Mat.mul(C, !k ? Inspect.rest(type, x, y, wall) : W.heavy ? Inspect.blade(type, k * .14 + x, y + k * .1, k * .22, { pitch: .5 + sin(u * TAU) * .55, roll: -.45 + k * .35 }) : Inspect.blade(type, k * .32 + x, y + k * .1, k * .12, { yaw: .3 + k * .75, roll: -.45 - k * .8 }));
    const z = W.zoom, n = guns()[type], low = W.load ? min(1, min(W.load, n.rl - W.load) * 5) : 0; return Mat.mul(Mat.mul(Mat.mul(C, T(-g[1] * z, -g[2] * .28 * z - low * .2, -W.kick * 1.2)), Inspect.rest(type, x, y, wall)), T(0, 0, 0, 1, 1, 1, 0, 0, W.kick * 1.6 - low * .7));
  }
  function draw() {
    for (const m of marks) if (Hub.near(...[m.e[0], m.e[2]], 30)) Gfx.draw('box', T(...m.e, .06, .06, .06, m.t), '#0d0f11');
    for (const q of lines) { const d = q.b.map((v, i) => v - q.a[i]), n = hypot(...d); if (n < .5) continue; Gfx.glow('box', T(...q.a.map((v, i) => v + d[i] / 2), .025, .025, n, atan2(d[0], d[2]), -asin(clamp(d[1] / n, -1, 1))), '#ffd890', .8 * (1 - q.t / .07)); if (q.t < .035) Gfx.glow('ball', T(...q.a, .3), '#ffb040', .7); }
  }
  const scoped = () => { const g = guns()[typeOf(Hub.me)]; return !!g && !!g.scope && W.zoom > .75; };
  function words() {
    const X = Gfx.w / 2, Y = Gfx.h / 2, me = Hub.me, t = typeOf(me), g = isGun(t) ? guns()[t] : null; for (const q of hits) { const p = Gfx.project(q.x, q.y + q.t * 1.1, q.z); if (p[2] > .3) { cx.globalAlpha = clamp((.9 - q.t) * 3, 0, 1); txt(cx, q.n, p[0], p[1], q.head ? 26 : 20, q.head ? SUN : '#fff', UI.dark); } } cx.globalAlpha = 1;
    if (!armed(t) || me.fx || !(rules ? rules.live() : usual() && sec() - W.out < CALM)) return;
    if (scoped()) { const r = min(Gfx.w, Gfx.h) * .43; cx.fillStyle = cx.strokeStyle = '#060708'; cx.beginPath(); cx.rect(0, 0, Gfx.w, Gfx.h); cx.arc(X, Y, r, 0, TAU, true); cx.fill(); cx.lineWidth = 2; cx.beginPath(); cx.moveTo(X - r, Y); cx.lineTo(X + r, Y); cx.moveTo(X, Y - r); cx.lineTo(X, Y + r); cx.stroke(); return; }
    const wide = g ? spread(g, hypot(me.vx, me.vz), W.zoom > .5) * Gfx.h * .75 : 0; if (typeof Crosshair !== 'undefined') return Crosshair.draw(cx, X, Y, { spread: wide, hit: mark > 0 });
    for (const [c, w] of [['#0d1011', 4], [mark ? UI.go : '#fff', 2]]) { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { cx.moveTo(X + a * (5 + wide), Y + b * (5 + wide)); cx.lineTo(X + a * (12 + wide), Y + b * (12 + wide)); } cx.stroke(); }
  }
  Hub.world({ step, draw, words });
  const quiet = () => { by.clear(); W.aim = hold = 0; }; Hub.onLeave(() => { quiet(); told = null; W.out = 0; lines = []; marks = []; hits = []; });

  /* ---------- mouse, key and thumb. mouselook.js calls press('mouse') for a click with nothing to use in front of the player ---------- */
  addEventListener('mouseup', e => { if (e.button === 0) letGo('mouse'); else if (e.button === 2) { letGo('stab'); W.aim = 0; } }, true); addEventListener('blur', quiet);
  /* in a fight the right button aims or stabs. With the mouse not locked to the camera, a click fires too */
  pad.addEventListener('pointerdown', e => { if (!rules || e.pointerType !== 'mouse') return; if (e.button === 2) { if (isGun(typeOf(Hub.me))) W.aim = 1; else press('stab'); } else if (e.button === 0 && !(pad.requestPointerLock && Settings.get('lock'))) press('mouse'); });
  addEventListener('keydown', e => { if (e.code !== 'KeyJ' || e.repeat || !Show.on || !Hub.me || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; press('key'); }); addEventListener('keyup', e => { if (e.code === 'KeyJ') letGo('key'); }, true);
  /* on phones a round button of its own, because the row of buttons is full. Sliding the thumb on it turns the camera */
  const box = document.createElement('div'); box.id = 'gunpad'; box.hidden = true; box.innerHTML = '<button data-gun="fire"></button>'; document.body.insertBefore(box, $('tools')); const btn = box.firstChild; let at = null;
  btn.addEventListener('pointerdown', e => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch { } at = [e.pointerId, e.clientX, e.clientY]; press('touch'); });
  btn.addEventListener('pointermove', e => { if (!at || e.pointerId !== at[0] || !Hub.me) return; const v = Hub.view, k = rules ? Settings.aim(true) : Settings.look(true); v.yaw -= (e.clientX - at[1]) * .0065 * k; v.pitch = clamp(v.pitch + (e.clientY - at[2]) * .004 * k * Settings.up, ...v.range); at[1] = e.clientX; at[2] = e.clientY; });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(n, () => { at = null; letGo('touch'); }); btn.addEventListener('contextmenu', e => e.preventDefault());
  setInterval(() => {
    const me = typeof Arena !== 'undefined' && Show.on && Hub.me, t = typeOf(me), on = !!me && touch && armed(t) && !me.fx && usual() && document.body.dataset.ph === 'show' && !document.querySelector('dialog[open],#showbag,#hubsheet'); if (box.hidden === on) { box.hidden = !on; if (!on) letGo('touch'); } if (!on) return;
    const s = isGun(t) ? 'Fire' : 'Slash'; if (btn.textContent !== s) btn.textContent = s; const r = document.querySelector('.showacts'), h = r ? innerHeight - r.getBoundingClientRect().top + 12 : 90, b = h + 'px'; if (box.style.bottom !== b) box.style.bottom = b;
  }, 150);

  return {
    press, let: letGo, ray, held, reload, scoped, ammo, W, typeOf, isGun, dirOf, get type() { return typeOf(Hub.me); }, get out() { return !!Hub.me && sec() - W.out < CALM && usual(); }, get rules() { return rules; }, set rules(r) { rules = r; by.clear(); W.aim = W.load = 0; W.ammo = {}; },
    /* how much narrower the view is while aiming */ get fov() { const g = W.zoom > .01 && guns()[typeOf(Hub.me)]; return g ? lerp(1, g.zoom, W.zoom) : 1; }, get state() { return { shots, hold, lines, marks, recs }; }
  };
})();
