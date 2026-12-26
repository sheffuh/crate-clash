/* The practice range and the 1v1 room: first person, with the guns and knives from your own inventory.
   Load after showroom.js. The hub opens it with Arena.open({ code, mode, onLeave }):
     code     four letters. Everyone who opens the arena with the same code meets in it. Leave it out to be alone (bots only)
     mode     'range', 'duel' to choose an opponent first, or 'queue' to start looking for one at once
     onLeave  called once when the player walks out
   People in the arena use a room of their own, 'duel-CODE', so the hub's room does not carry their movements.

   Each person's presence: a 1, n c h name colour hat, md 'range' | 'wait' | 'duel', o who they are paired with, m where they
   are, g the weapon in hand, sh how many shots so far, dm [match, round, damage dealt to o], rf the match as its referee sees it.
   Damage is a running total for each round, so a lost or merged update never loses a hit. Of two opponents the one with the
   lower id is the referee: it alone moves the match from phase to phase. */
'use strict';
const Arena = window.Arena = (() => {
  /* ---------- weapons: skins change the look only, so an expensive one is never stronger ---------- */
  /* dmg to the body (a head hit is HEAD times that), gap seconds between shots, mag size, rl reload seconds, sp spread, kick recoil,
     far metres before damage starts to drop, auto held trigger, zoom view when aiming. How it sits in view (s x y z) is in inspect.js */
  const HEAD = 1.5, GUN = {
    pistol: { nm: 'Pistol', dmg: 25, gap: .17, mag: 12, rl: 1.3, sp: .009, kick: .016, far: 18, zoom: .85, f: 900 },
    handcannon: { nm: 'Hand cannon', dmg: 46, gap: .32, mag: 7, rl: 1.6, sp: .01, kick: .05, far: 24, zoom: .85, f: 420 },
    revolver: { nm: 'Revolver', dmg: 52, gap: .42, mag: 6, rl: 1.9, sp: .007, kick: .055, far: 28, zoom: .8, f: 380 },
    smg: { nm: 'SMG', dmg: 18, gap: .072, mag: 30, rl: 1.7, sp: .02, kick: .008, far: 11, auto: 1, zoom: .85, f: 1100 },
    rifle: { nm: 'Rifle', dmg: 27, gap: .1, mag: 30, rl: 2, sp: .011, kick: .013, far: 40, auto: 1, zoom: .7, f: 650 },
    carbine: { nm: 'Carbine', dmg: 24, gap: .088, mag: 30, rl: 1.9, sp: .01, kick: .011, far: 40, auto: 1, zoom: .65, f: 750 },
    shotgun: { nm: 'Shotgun', dmg: 13, n: 8, gap: .8, mag: 6, rl: 2.2, sp: .06, kick: .06, far: 7, zoom: .9, f: 300 },
    sniper: { nm: 'Sniper', dmg: 82, gap: 1.2, mag: 5, rl: 2.6, sp: .05, kick: .07, far: 99, zoom: .28, scope: 1, f: 260 }
  };
  for (const t in GUN) [GUN[t].s, GUN[t].x, GUN[t].y, GUN[t].z] = Inspect.SITS[t];
  const BLADE = { knife: 'Knife', karambit: 'Karambit', butterfly: 'Butterfly knife', bowie: 'Bowie knife', dagger: 'Dagger' }, CUT = { dmg: 40, gap: .42 }, STAB = { dmg: 70, gap: .95 }, REACH = 2.5;
  const isGun = t => !!GUN[t];
  /* everyone can borrow a plain one of each gun, so nobody turns up without a rifle */
  const LOAN = ['#7d8288', '#5d6268']; finish(LOAN[0], LOAN[1], 0, '#33373b');
  const loans = [...Object.keys(GUN), 'knife'].map(t => ({ id: 'loan/' + t, key: 'loan/' + t, type: t, name: isGun(t) ? GUN[t].nm : BLADE[t], c1: LOAN[0], c2: LOAN[1], k: -1, v: 0 }));
  let index = null;
  function item(key) {
    key = String(key); const l = loans.find(q => q.key === key); if (l) return l; if (!index) index = new Map(SKINS.map((s, i) => [s[0] + '/' + s[1], i]));
    const i = index.get(key), s = SKINS[i]; return s && (isGun(s[0]) || BLADE[s[0]]) ? { key, type: s[0], name: s[1], c1: s[2], c2: s[3], k: s[6], s: i } : null;
  }
  let bag = []; const keepSake = {}; try { Object.assign(keepSake, JSON.parse(localStorage.ccArena || '{}')); } catch { }
  const keep = o => { Object.assign(keepSake, o); try { localStorage.ccArena = JSON.stringify(keepSake); } catch { } };
  function readBag() {
    let l = []; try { l = typeof Inventory !== 'undefined' ? Inventory.all() : []; } catch (e) { console.error(e); }
    bag = l.map(d => { const q = item(d.key); return q && { ...q, id: String(d.id), v: +d.v || 0 }; }).filter(Boolean);
    const pick = (id, guns) => { const all = [...bag, ...loans].filter(q => isGun(q.type) === guns); return all.find(q => q.id === id) || (guns && all.find(q => q.type === 'rifle')) || all[0]; };
    W.gun = pick(keepSake.gun, true); W.blade = pick(keepSake.blade, false);
  }
  const pics = {}; function pic(q) { if (pics[q.key]) return pics[q.key]; if (!Armory.ready) return ''; const c = document.createElement('canvas'); c.width = 220; c.height = 96; const x = c.getContext('2d'); x.translate(110, 48); drawGun2D(x, q.type, q.c1, q.c2, 0, 212, 88); return pics[q.key] = c.toDataURL(); }

  /* ---------- sound ---------- */
  const Bang = (() => {
    let ac = null, out, loud, noise; const up = () => { if (!Snd.on) return null; if (!ac) try { ac = new (window.AudioContext || webkitAudioContext)(); out = ac.createDynamicsCompressor(); loud = ac.createGain(); out.connect(loud).connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch { return null; } loud.gain.value = Snd.level; if (ac.state === 'suspended') ac.resume().catch(() => { }); return ac.state === 'running' ? ac : null; };
    const puff = (f, len, vol, type = 'lowpass') => { const c = up(); if (!c) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f * 4, t); b.frequency.exponentialRampToValueAtTime(f * .5, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5, len + .05); };
    const tone = (f, to, len, vol, ty = 'sine') => { const c = up(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = ty; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); };
    return {
      up, shot(type, far = 0) { const w = GUN[type], v = 1 / (1 + far * .12); if (!w) return puff(1500, .12, .12 * v, 'bandpass'); puff(w.f, .1 + 60 / w.f, .3 * v); tone(w.f * .3, 40, .12, .3 * v); },
      ping: h => tone(h ? 1900 : 1250, h ? 1500 : 1000, .07, .13, 'triangle'), click: () => puff(3000, .03, .15, 'highpass'), ouch: () => tone(160, 60, .18, .35, 'square')
    };
  })();

  /* ---------- places. A box is [x, z, width, height, depth, colour, crate?]; everything stands on the floor ---------- */
  const both = l => l.flatMap(b => b[0] || b[1] ? [b, [-b[0], -b[1], ...b.slice(2)]] : [b]);
  const MAPS = {
    range: { x0: -11, x1: 11, z0: -31, z1: 8, boxes: [[-9.8, 6.8, 1.6, 1, 1.05, '#5d6844', 1], [9.8, 6.8, 1.6, 1, 1.05, '#74262a', 1], [-9.8, -7.5, 1.6, 1, 1.05, '#34546f', 1], [9.8, -12.5, 1.6, 1, 1.05, '#544931', 1], [-9.8, -20, 1.6, 1, 1.05, '#74262a', 1], [-6.4, 2.4, 3.6, 1, .5, '#4a5058'], [0, 2.4, 3.6, 1, .5, '#4a5058'], [6.4, 2.4, 3.6, 1, .5, '#4a5058']] },
    duel: { x0: -10, x1: 10, z0: -14, z1: 14, boxes: both([[0, 0, 4.6, 2.7, 1.7, '#3f5a72'], [-6, 3.6, 1.62, 1.02, 1.1, '#5d6844', 1], [-7.7, 3.6, 1.62, 1.02, 1.1, '#74262a', 1], [4.6, 5.2, 3.6, 1.1, .5, '#5a616a'], [8.4, 1.6, 1.4, 2.7, 3, '#8a4a34'], [-2.8, 8.2, 1.2, 2.7, 2.4, '#4a5058'], [2.6, 10.6, 3.2, 1.1, .5, '#5a616a'], [-8.2, 9.6, 1.62, 1.02, 1.1, '#34546f', 1]]) }
  };
  for (const k in MAPS) MAPS[k].boxes = MAPS[k].boxes.map(([x, z, w, h, d, c, crate]) => ({ x, z, w, h, d, c, crate, x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }));
  const R = .45, TALL = 1.85, EYE = 1.42, SC = 1.02, WALL = 5;

  /* move a body through a map: slides along walls, lands on boxes */
  function walk(b, map, wx, wz, jump, dt) {
    const f = Math.min(1, dt * (b.on ? 13 : 3)); b.vx += (wx - b.vx) * f; b.vz += (wz - b.vz) * f; if (jump && b.on) { b.vy = 8; b.on = false; }
    const hit = () => map.boxes.find(q => b.y < q.h - .02 && b.x + R > q.x0 && b.x - R < q.x1 && b.z + R > q.z0 && b.z - R < q.z1);
    b.x = clamp(b.x + b.vx * dt, map.x0 + R, map.x1 - R); let q = hit(); if (q) { b.x = b.x > q.x ? q.x1 + R + .001 : q.x0 - R - .001; b.vx = 0; }
    b.z = clamp(b.z + b.vz * dt, map.z0 + R, map.z1 - R); q = hit(); if (q) { b.z = b.z > q.z ? q.z1 + R + .001 : q.z0 - R - .001; b.vz = 0; }
    b.vy -= 23 * dt; const was = b.y; b.y += b.vy * dt; let g = 0; for (const q of map.boxes) if (was >= q.h - .03 && b.x + R > q.x0 && b.x - R < q.x1 && b.z + R > q.z0 && b.z - R < q.z1) g = Math.max(g, q.h); if (b.y <= g) { b.y = g; b.vy = 0; b.on = true; } else b.on = false;
  }
  /* distance along a ray to a box, or Infinity */
  function slab(o, d, x0, y0, z0, x1, y1, z1) { let a = 0, b = Infinity; const lo = [x0, y0, z0], hi = [x1, y1, z1]; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return Infinity; continue; } let p = (lo[i] - o[i]) / d[i], q = (hi[i] - o[i]) / d[i]; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); b = Math.min(b, q); if (a > b) return Infinity; } return a; }
  function wallAt(map, o, d, max = 99) {
    let t = max; for (const q of map.boxes) t = Math.min(t, slab(o, d, q.x0, 0, q.z0, q.x1, q.h, q.z1));
    for (const [i, lo, hi] of [[0, map.x0, map.x1], [1, 0, WALL], [2, map.z0, map.z1]]) if (d[i]) t = Math.min(t, ((d[i] > 0 ? hi : lo) - o[i]) / d[i]); return Math.max(0, t);
  }
  /* where a shot meets a person or a dummy: the crate head, or the body below it */
  function bodyAt(a, o, d) {
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw), x = o[0] - a.x, z = o[2] - a.z, O = [x * c - z * s, o[1] - a.y, x * s + z * c], D = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c];
    const [h, b] = 'lie' in a ? [slab(O, D, -.64, .84, -.55, .64, 1.88, .57), slab(O, D, -.55, 0, -.32, .55, .84, .32)] : [slab(O, D, -.37, 1.33, -.33, .37, 1.95, .33), slab(O, D, -.42, 0, -.28, .42, 1.33, .28)]; return h <= b ? [h, 1] : [b, 0];
  }
  const dirOf = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), sees = (map, a, b) => { const d = [b.x - a.x, b.y - a.y, b.z - a.z], l = Math.hypot(...d); return wallAt(map, [a.x, a.y + EYE, a.z], d.map(v => v / l)) > l - .1; };

  /* ---------- state ---------- */
  let on = false, room = null, code = '', token = 0, onLeave = null, md = 'range', last = 0, sig = '', panel = '', tab = 'gun', myPeer = '', sent = '', sentAt = 0, lastMatch = '', level = 1, before = {};
  const people = new Map(), W = { gun: null, blade: null, slot: 'gun', ammo: {}, cool: 0, load: 0, heat: 0, kick: 0, swing: 9, heavy: 0, draw: 0, sh: 0, zoom: 0, look: -1 };
  const me = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, on: true, yaw: Math.PI, pitch: 0 };
  let D = null, pair = null; /* D is the running match, pair the person I am offering to play */
  let hits = [], lines = [], marks = [], mark = 0, markHead = 0, hurt = 0, note = null, shown = 100, looks = 0;
  const held = () => W.slot === 'gun' ? W.gun : W.blade, map = () => D ? MAPS.duel : MAPS.range;
  const canFight = () => !D || D.p === 'live' && hpMe() > 0, say2 = (t, c = UI.text, for_ = 1.6) => { note = { t, c, at: performance.now(), for_ }; };

  /* ---------- dummies ---------- */
  const DUMMY = [[-7, -2.5], [7, -2.5], [-3, -8], [3, -8], [0, -13, 7, 1.3], [-6, -18], [6, -18], [0, -23, 8, .9], [-3, -28.5], [3, -28.5]].map(([x, z, run = 0, sp = 0], i) => ({ i, x, x0: x, y: 0, z, run, sp, yaw: 0, hp: 100, down: 0, shake: 0, lie: 0 }));
  const stats = { shots: 0, hit: 0, head: 0, dmg: 0, downs: 0 }; let drill = null;
  function startDrill() { drill = { t: -3, n: 0, i: -1, beep: 4 }; for (const d of DUMMY) { d.hp = 100; d.down = 1; } fill(); panel = ''; draw(true); }
  function nextTarget() { let i; do i = Math.random() * DUMMY.length | 0; while (i === drill.i); drill.i = i; const d = DUMMY[i]; d.down = 0; d.hp = 100; }
  function dummies(dt, tm) {
    if (drill) {
      const was = drill.t; drill.t += dt; const c = Math.ceil(-drill.t); if (drill.t < 0 && c < drill.beep) { drill.beep = c; Snd.beep(false); } if (was < 0 && drill.t >= 0) { Snd.beep(true); nextTarget(); }
      if (drill.t >= 30) { const best = keepSake.best | 0, n = drill.n; if (n > best) keep({ best: n }); say2(n > best ? 'New best: ' + n + ' targets' : n + ' targets. Your best is ' + best, n > best ? UI.go : UI.text, 4); n > best ? Snd.win() : Snd.land(1); drill = null; for (const d of DUMMY) { d.down = 0; d.hp = 100; } draw(true); }
    }
    for (const d of DUMMY) { if (d.run && !d.down) d.x = d.x0 + Math.sin(tm * d.sp + d.i) * d.run; d.shake = Math.max(0, d.shake - dt * 3); d.lie += ((d.down ? 1 : 0) - d.lie) * Math.min(1, dt * 11); if (d.down && !drill && (d.down += dt) > 2.4) { d.down = 0; d.hp = 100; } }
  }
  function hitDummy(d, n) { stats.dmg += Math.min(n, d.hp); d.hp -= n; d.shake = 1; if (d.hp > 0) return; d.down = .01; stats.downs++; Bang.ping(1); if (drill && drill.t >= 0) { drill.n++; nextTarget(); } }

  /* ---------- shooting ---------- */
  function fill() { for (const t in GUN) W.ammo[t] = GUN[t].mag; W.load = W.cool = W.heat = 0; }
  function reload() { const g = GUN[W.gun.type]; if (W.slot !== 'gun' || W.load || W.ammo[W.gun.type] >= g.mag) return; W.load = g.rl; W.look = -1; Bang.click(); }
  /* a look at the skin. Shooting, aiming, reloading or changing the weapon ends it at once */
  function inspect() { if (W.load || inp.aim || inp.fire || fell()) return; W.look = 0; looks++; push(true); }
  function swap(to) { if (to === W.slot) return; W.slot = to; W.look = -1; W.load = 0; W.draw = .3; W.cool = Math.max(W.cool, .25); inp.aim = 0; push(true); draw(true); }
  function target(o, d, max) { /* the nearest thing a shot meets: { t, who, head } */
    let best = { t: wallAt(map(), o, d, max) }; for (const a of D ? [D.foe] : DUMMY) { if (a.down || D && hpFoe() <= 0) continue; const [t, h] = bodyAt(a, o, d); if (t < best.t) best = { t, who: a, head: h }; } return best;
  }
  function land(q, dmg, p) {
    const n = Math.max(1, Math.round(dmg)); mark = 1; markHead = q.head; if (D) { D.dealt += n; push(true); if (hpFoe() <= 0) { Snd.land(3); say2('Got ' + D.foe.n, UI.go); } } else hitDummy(q.who, n);
    const same = hits.find(h => h.who === q.who && h.t < .05); if (same) { same.n += n; same.head |= q.head; } else hits.push({ who: q.who, n, head: q.head, x: p[0], y: Math.max(p[1], q.who.y + 1.2) + .3, z: p[2], t: 0 }); Bang.ping(q.head); Bits.burst(...p, 3, ['#ffd070', '#fff'], 2);
  }
  function fire() {
    const gun = W.slot === 'gun', o = [me.x, me.y + EYE, me.z]; W.look = -1; W.sh++; Bang.shot(held().type);
    if (!gun) {
      const w = inp.heavy ? STAB : CUT; W.heavy = inp.heavy; W.cool = w.gap; W.swing = 0; if (!D) stats.shots++;
      /* a swing is wide: try a small fan and take the nearest body */
      let best = null; for (const a of [0, -.18, .18, -.34, .34]) { const d = dirOf(me.yaw + a, me.pitch), q = target(o, d, REACH); if (q.who && (!best || q.t < best.q.t)) best = { q, d }; }
      if (best) { const { q, d } = best, behind = Math.cos(q.who.yaw - me.yaw) > .5 && !!D; q.head = 0; if (!D) stats.hit++; land(q, w.dmg * (behind ? 2 : 1), o.map((v, i) => v + d[i] * q.t)); } push(true); return;
    }
    const t = W.gun.type, g = GUN[t]; W.ammo[t]--; W.cool = g.gap; const run = Math.hypot(me.vx, me.vz), sp = (g.scope && W.zoom > .8 ? .001 : g.sp) * (W.zoom > .5 && !g.scope ? .6 : 1) + (me.on ? run * .0035 : .06) + W.heat * .012; if (!D) stats.shots++;
    const c = view(), from = Mat.mul(c, T(g.x * (1 - W.zoom * .8), g.y + .08, g.z + .5)), M = [from[12], from[13], from[14]]; let any = 0, hd = 0;
    for (let i = 0; i < (g.n || 1); i++) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * sp; let y = me.yaw + Math.cos(a) * r, p = me.pitch + W.kick * .5 + Math.sin(a) * r; if (byTouch) [y, p] = lean(y, p); const d = dirOf(y, p), q = target(o, d, 60), e = o.map((v, k) => v + d[k] * q.t);
      if (q.who) { any = 1; hd |= q.head; land(q, g.dmg * (q.head ? HEAD : 1) * (q.t > g.far ? Math.max(.35, 1 - (q.t - g.far) * .04) : 1), e); } else { marks.push(e); if (marks.length > 60) marks.shift(); if (i < 3) Bits.burst(...e, 2, ['#c8c0a8'], 1.5); } lines.push({ a: M, b: e, t: 0 });
    }
    if (!D) { stats.hit += any; stats.head += hd; } W.kick = Math.min(.16, W.kick + g.kick); W.heat = Math.min(1, W.heat + (g.auto ? .16 : .3)); me.yaw += (Math.random() - .5) * g.kick * .35; if (!W.ammo[t]) reload(); push(true);
  }
  /* thumbs are less exact than a mouse, so a near miss is pulled onto the target */
  function lean(y, p) {
    let best = null, near = .045; const o = [me.x, me.y + EYE, me.z]; for (const a of D ? [D.foe] : DUMMY) { if (a.down) continue; const dx = a.x - o[0], dz = a.z - o[2], l = Math.hypot(dx, dz); if (l > 40) continue; const ty = Math.atan2(dx, dz), tp = Math.atan2(a.y + 1.25 - o[1], l), e = Math.hypot(diff(ty, y), tp - p); if (e < near + .5 / l && e > .2 / l && sees(map(), me, a)) { near = e; best = [y + clamp(diff(ty, y), -.045, .045), p + clamp(tp - p, -.045, .045)]; } } return best || [y, p];
  }
  function weapons(dt) {
    W.cool = Math.max(0, W.cool - dt); W.draw = Math.max(0, W.draw - dt); W.kick *= Math.exp(-dt * 7); W.heat = Math.max(0, W.heat - dt * 2.6); W.swing += dt; mark = Math.max(0, mark - dt * 4); hurt = Math.max(0, hurt - dt * 1.6);
    if (W.look >= 0) { const t = W.look, y = held().type; W.look += dt; Inspect.ticks(y, t, W.look); if (inp.aim || W.look >= Inspect.len(y) || fell()) { W.look = -1; push(true); } }
    if (W.load) { W.load -= dt; if (W.load <= 0) { W.load = 0; W.ammo[W.gun.type] = GUN[W.gun.type].mag; Bang.click(); } }
    const aim = inp.aim && W.slot === 'gun' && !W.load ? 1 : 0; W.zoom += (aim - W.zoom) * Math.min(1, dt * 14); const gun = W.slot === 'gun', g = GUN[W.gun.type];
    if ((inp.fire && (inp.fresh || !gun || g.auto || byTouch) || inp.heavy && !gun) && !W.cool && canFight()) { if (!gun) fire(); else if (W.load) { } else if (W.ammo[W.gun.type] > 0) fire(); else reload(); inp.fresh = 0; }
    if (inp.fresh && W.cool > .12) inp.fresh = 0; /* a click just before the gun is ready still counts */
    hits = hits.filter(h => (h.t += dt) < .9); lines = lines.filter(l => (l.t += dt) < .07);
  }

  /* ---------- 1v1 ---------- */
  const COUNT = 3, LIMIT = 90, WINS = 5, taken = () => D && D.foe.dm && D.foe.dm[0] === D.id && D.foe.dm[1] === D.n ? clamp(+D.foe.dm[2] || 0, 0, 999) : 0;
  const hpMe = () => D ? Math.max(0, 100 - taken()) : 100, hpFoe = () => D ? Math.max(0, 100 - D.dealt) : 100;
  function place() { const far = (D.ref ? 0 : 1) ^ D.n & 1, z = far ? -12.8 : 12.8; Object.assign(me, { x: far ? -.6 : .6, y: 0, z, vx: 0, vy: 0, vz: 0, on: true, yaw: far ? 0 : Math.PI, pitch: 0 }); if (D.bot) { Object.assign(D.foe, { x: -me.x, y: 0, z: -z, vx: 0, vy: 0, vz: 0, on: true, yaw: far ? Math.PI : 0, pitch: 0 }); Bot.reset(); } }
  function round(n) { D.n = n; D.dealt = 0; D.dead = 0; shown = 100; hurt = 0; fill(); marks = []; W.kick = W.swing = 0; W.swing = 9; place(); }
  function phase(p) {
    D.p = p; D.t = 0; if (p === 'count') { D.beep = 4; } if (p === 'live') { Snd.beep(true); say2('Fight', SUN, .8); }
    if (p === 'end') { const w = D.w; say2(w < 0 ? 'Both down, no point' : w ? D.foe.n + ' takes the round' : 'You take the round', w < 0 ? UI.text : w ? UI.out : UI.go, 2.3); w === 0 ? Snd.land(2) : w > 0 && Snd.out(); }
    if (p === 'over') { free(); D.s[0] > D.s[1] ? Snd.win() : Snd.lose(); if (!D.bot && !D.quit && D.s[0] > D.s[1]) tell('duelwon', [D.foe.n, D.s[0], D.s[1]]); } push(true); draw(true);
  }
  function begin(foe, bot) {
    pair = null; md = 'duel'; panel = ''; drill = null; D = { foe, bot, ref: bot || myPeer < foe.peer, id: '', n: 0, p: 'sync', t: 0, s: [0, 0], w: -1, dealt: 0, away: 0, dead: 0 }; hits = []; foe.sh0 = foe.sh;
    if (D.ref) { D.id = Math.random().toString(36).slice(2, 9); round(0); phase('count'); } else { round(0); push(true); draw(true); } if (!bot) { Snd.coin(2); buzz(80); }
  }
  function end(next) { if (D) lastMatch = D.id; D = null; md = next; pair = null; panel = ''; marks = []; hits = []; toRange(); push(true); draw(true); }
  function toRange() { Object.assign(me, { x: (Math.random() - .5) * 8, y: 0, z: 5, vx: 0, vy: 0, vz: 0, on: true, yaw: Math.PI, pitch: 0 }); shown = 100; hurt = 0; fill(); for (const d of DUMMY) { d.down = 0; d.hp = 100; } }
  function award() { const a = hpMe(), b = hpFoe(); D.w = a === b ? -1 : a > b ? 0 : 1; if (D.w >= 0) D.s[D.w]++; phase('end'); }
  function match(dt) {
    D.t += dt; const f = D.foe; if (D.p === 'count') { const c = Math.ceil(COUNT - D.t); if (c < D.beep && c > 0) { D.beep = c; Snd.beep(false); } }
    if (D.p === 'live') { const h = hpMe(); if (h < shown) { hurt = 1; Bang.ouch(); buzz(h ? 40 : 160); if (!h) { say2(f.n + ' got you', UI.out); inp.aim = 0; } } shown = h; }
    if (D.ref) {
      if (D.p === 'count' && D.t >= COUNT) phase('live');
      /* wait a moment after a knock-out, in case the other shot is already on its way */
      else if (D.p === 'live') { if (!hpMe() || !hpFoe()) { if ((D.dead += dt) > (D.bot ? .02 : .35)) award(); } else if (D.t > LIMIT) award(); }
      else if (D.p === 'end' && D.t > 2.4) { if (Math.max(...D.s) >= WINS) phase('over'); else { round(D.n + 1); phase('count'); } }
    } else {
      const r = f.rf; if (r && typeof r === 'object' && r.i !== lastMatch && (!D.id || r.i === D.id) && D.p !== 'over') { const fresh = !D.id; D.id = String(r.i); if (fresh || r.n !== D.n) round(r.n | 0); if (r.p !== D.p && ['count', 'live', 'end', 'over'].includes(r.p)) { const s = Array.isArray(r.s) ? r.s : [0, 0]; D.s = [s[1] | 0, s[0] | 0]; D.w = r.w === 0 ? 1 : r.w === 1 ? 0 : -1; phase(r.p); } }
    }
    if (D.bot || D.p === 'over') return; const here = people.get(f.peer) === f && f.o === myPeer && f.md === 'duel'; D.away = here ? 0 : D.away + dt;
    const lim = people.has(f.peer) ? 1.2 : 5; if (D.away > lim || D.p === 'sync' && D.t > 6) { if (D.p === 'sync' || !D.n && D.p === 'count') { toast(f.n + ' left'); return end('wait'); } if (room && !room.connected()) return; D.s[0] = WINS; D.quit = 1; lastMatch = D.id; phase('over'); }
  }
  /* everyone who wants a match points at the waiting person with the lowest id. Two who point at each other are a pair */
  function look() {
    if (md !== 'wait' || !room || !myPeer) return; const open = [...people.values()].filter(a => a.md === 'wait' || a.md === 'duel' && a.o === myPeer).filter(a => { const b = a.o && a.o !== myPeer && people.get(a.o); return !(b && b.o === a.peer); }).sort((a, b) => a.peer < b.peer ? -1 : 1);
    const p = open.find(a => a.md === 'duel') || open[0] || null; if (p !== pair) { pair = p; push(true); draw(true); } if (pair && pair.o === myPeer) begin(pair);
  }

  /* tell the people walking around the hub */
  const inHub = () => typeof Hub !== 'undefined' && typeof Show !== 'undefined' && Show.on, tell = (name, v) => { if (inHub()) Hub.emit(name, v); };

  /* ---------- a bot to fight ---------- */
  const Bot = (() => {
    const SKILL = [{ off: .1, react: .75, slow: 2 }, { off: .06, react: .45, slow: 1.45 }, { off: .034, react: .26, slow: 1.12 }]; let seen = 0, cool = 0, side = 1, turn = 0, path = null, think = 0, ammo = 0, dealt = 0, wob = 0;
    const m = MAPS.duel, NX = 20, NZ = 28, bad = Array.from({ length: NX * NZ }, (_, i) => { const x = i % NX + .5 + m.x0, z = (i / NX | 0) + .5 + m.z0; return m.boxes.some(q => x + R > q.x0 && x - R < q.x1 && z + R > q.z0 && z - R < q.z1); });
    const cell = a => clamp(a.x - m.x0 | 0, 0, NX - 1) + NX * clamp(a.z - m.z0 | 0, 0, NZ - 1), mid = c => [c % NX + .5 + m.x0, (c / NX | 0) + .5 + m.z0];
    function route(a, b) { const s = cell(b), g = cell(a), from = new Int16Array(NX * NZ).fill(-1), q = [s]; from[s] = s; for (let i = 0; i < q.length && from[g] < 0; i++) { const c = q[i], x = c % NX; for (const [d, ok] of [[1, x < NX - 1], [-1, x > 0], [NX, 1], [-NX, 1]]) { const n = c + d; if (ok && n >= 0 && n < bad.length && from[n] < 0 && (!bad[n] || n === g)) { from[n] = c; q.push(n); } } } return from[g] < 0 ? null : from[g]; }
    return {
      reset() { seen = cool = turn = think = dealt = 0; path = null; ammo = GUN[D.foe.item.type].mag; D.foe.dm = [D.id, D.n, 0]; D.foe.sh = D.foe.sh || 0; },
      make() { const l = SKINS.filter(s => isGun(s[0])), s = l[Math.random() * l.length | 0], i = Math.random() * BOTS.length | 0; return { peer: 'bot', n: BOTS[i], c: (Me.c + 1 + i % (COLORS.length - 1)) % COLORS.length, h: 1 + i % 6, item: item(s[0] + '/' + s[1]), sh: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, on: true }; },
      step(dt) {
        const b = D.foe, k = SKILL[level], g = GUN[b.item.type]; cool = Math.max(0, cool - dt); let wx = 0, wz = 0, jump = 0; if (D.p !== 'live' || !hpFoe() || !hpMe()) return walk(b, m, 0, 0, 0, dt);
        const dx = me.x - b.x, dz = me.z - b.z, l = Math.hypot(dx, dz), vis = sees(m, b, me); seen = vis ? seen + dt : Math.max(0, seen - dt * 2); turn -= dt; if (turn <= 0) { turn = .4 + Math.random() * .8; side = Math.random() < .5 ? -1 : 1; if (vis && Math.random() < .12) jump = 1; wob = Math.random() * TAU; }
        if (vis) { const near = g.n || g.far < 12 ? 5 : 9, f = l > near + 2 ? .8 : l < near - 3 ? -.7 : 0; wx = (dx * f - dz * side) / l; wz = (dz * f + dx * side) / l; path = null; }
        else { think -= dt; if (path == null || think <= 0 || cell(b) === path) { think = .5; path = route(b, me); } if (path != null) { const [x, z] = mid(path), n = Math.hypot(x - b.x, z - b.z) || 1; wx = (x - b.x) / n; wz = (z - b.z) / n; } }
        const n = Math.max(1, Math.hypot(wx, wz)), v = 3.6 + level * .6; walk(b, m, wx / n * v, wz / n * v, jump, dt); const ty = vis ? Math.atan2(dx, dz) : Math.atan2(wx, wz); b.yaw += diff(ty, b.yaw) * Math.min(1, dt * (5 + level * 4)); b.pitch = vis ? Math.atan2(me.y - b.y - .1, l) : 0;
        if (!vis || seen < k.react || cool || Math.abs(diff(ty, b.yaw)) > .25) return; cool = g.gap * k.slow + (g.auto ? 0 : .12); b.sh++; if (--ammo <= 0) { ammo = g.mag; cool = g.rl; } const o = [b.x, b.y + EYE, b.z], tgt = { x: me.x, y: me.y, z: me.z, yaw: me.yaw };
        for (let i = 0; i < (g.n || 1); i++) { const r = k.off * (.4 + Math.random()) + (g.n ? g.sp * .5 : 0), a = Math.random() * TAU, d = dirOf(b.yaw + Math.cos(a) * r, b.pitch + Math.sin(a) * r * .7), w = wallAt(m, o, d), [t, h] = bodyAt(tgt, o, d); if (t < w) dealt += Math.round(g.dmg * (h ? HEAD : 1) * (t > g.far ? Math.max(.35, 1 - (t - g.far) * .04) : 1)); } b.dm = [D.id, D.n, dealt];
      }
    };
  })();

  /* ---------- the room ---------- */
  /* a room holds 14 people, so the public hub has several, filled one after another */
  const roomsOf = c => c === window.OPEN_HUB ? [...Array(12)].map((_, i) => 'duel-open' + (i || '')) : ['duel-' + c.toLowerCase()];
  async function into(c) { let e; for (const n of roomsOf(c)) try { return await Lobby.join(n); } catch (x) { e = x; if (!x || x.code !== 'limit_reached') break; } throw e; }
  async function join(c) {
    const tk = token = {}; try { const r = await into(c); if (token !== tk || !on) { r.leave().catch(() => { }); return; } attach(r); } catch { if (token === tk && on) { toast('Could not reach the others. You can still use the range and fight bots.'); draw(true); } }
  }
  function attach(r) { room = r; sent = ''; r.onPeers(() => { if (room === r) peers(); }, () => { if (room === r) lost(r); }); peers(); push(true); draw(true); }
  async function lost(r) { for (const ms of [500, 1500, 4000, 8000]) { await new Promise(f => setTimeout(f, ms)); if (room !== r || !on) return; try { const q = await into(code); if (room !== r || !on) { q.leave().catch(() => { }); return; } attach(q); return; } catch { } } room = null; people.clear(); if (md === 'wait') md = 'range'; toast('The connection ended. Only you are here.'); draw(true); }
  function peers() {
    const here = new Set(), num = v => Number.isFinite(+v) ? +v : 0;
    for (const p of room.peers()) {
      if (p.sameTab) { myPeer = p.peer; continue; } const q = p.presence; if (!q.a) continue; here.add(p.peer); let a = people.get(p.peer); const isNew = !a; if (isNew) people.set(p.peer, a = D && !D.bot && D.foe.peer === p.peer ? D.foe : { peer: p.peer, x: 0, y: 0, z: 5, yaw: 0, pitch: 0, vx: 0, vz: 0, on: true, sh: num(q.sh) });
      a.n = String(q.n || 'Player').slice(0, 14); a.c = colour(q.c); a.h = cleanLook(q.h); const was = a.md; a.md = ['wait', 'duel'].includes(q.md) ? q.md : 'range'; a.o = typeof q.o === 'string' ? q.o : ''; a.dm = Array.isArray(q.dm) ? q.dm : null; a.rf = q.rf; if (q.g !== a.g) { a.g = q.g; a.item = item(q.g) || loans[0]; }
      if (Array.isArray(q.m) && q.m !== a.raw) { a.raw = q.m; const v = q.m.slice(0, 8).map(num); while (v.length < 8) v.push(0); v[0] = clamp(v[0], -12, 12); v[1] = clamp(v[1], 0, 5); v[2] = clamp(v[2], -32, 16); v[4] = clamp(v[4], -1.5, 1.5); a.net = v; a.t = performance.now(); if (isNew || Math.hypot(v[0] - a.x, v[2] - a.z) > 4) [a.x, a.y, a.z, a.yaw] = v; }
      a.want = num(q.sh); if (isNew) a.sh = a.want; const ins = num(q.ins); if (ins !== a.ins) { a.ins = ins; a.insAt = ins && !isNew ? performance.now() : 0; } if (a.md === 'wait' && was !== 'wait' && md === 'range' && !D) { toast(a.n + ' wants a 1v1'); Snd.coin(1); }
    }
    for (const [k, a] of people) if (!here.has(k)) people.delete(k); look();
  }
  function push(force) {
    if (!room) return; const t = performance.now(); if (!force && t - sentAt < 50) return; const r3 = v => Math.round(v * 1000) / 1000;
    const o = { a: 1, n: myName(), c: Me.c, h: Me.h, md, o: D && !D.bot ? D.foe.peer : pair ? pair.peer : null, m: [r2(me.x), r2(me.y), r2(me.z), r3(me.yaw), r3(me.pitch), r2(me.vx), r2(me.vz), me.on ? 1 : 0], g: held().key, sh: W.sh, ins: W.look >= 0 ? looks : 0, dm: D && !D.bot ? [D.id, D.n, D.dealt] : null, rf: D && !D.bot && D.ref ? { i: D.id, n: D.n, p: D.p, s: D.s, w: D.w } : null };
    if (D && D.bot) o.md = 'busy'; const s = JSON.stringify(o); if (s === sent) return; sent = s; sentAt = t; room.presence(o).catch(() => { sent = ''; });
  }
  function follow(a, dt) { if (a.net) { const v = a.net, e = Math.min(.15, (performance.now() - a.t) / 1000), k = Math.min(1, dt * 18); a.x += (v[0] + v[5] * e - a.x) * k; a.y += (v[1] - a.y) * k; a.z += (v[2] + v[6] * e - a.z) * k; a.yaw += diff(v[3], a.yaw) * k; a.pitch += (v[4] - a.pitch) * k; a.vx = v[5]; a.vz = v[6]; a.on = !!v[7]; if (a.want < a.sh) a.sh = a.want; if (a.want - a.sh > 6) a.sh = a.want - 1; } }

  /* ---------- drawing ---------- */
  const view = () => T(me.x, me.y + EYE, me.z, 1, 1, 1, me.yaw, -(me.pitch + W.kick * .5));
  const fell = () => D && !hpMe() ? clamp(D.dead * 3 + (D.p === 'live' ? 0 : 1), 0, 1) : 0;
  function aimCam() {
    const p = me.pitch + W.kick * .5, d = dirOf(me.yaw, p), y = me.y + EYE - fell() * 1.05, g = GUN[W.gun.type], z = lerp(1, g.zoom, W.zoom), asp = Gfx.w / Gfx.h; Object.assign(Gfx.cam, { eye: [me.x, y, me.z], at: [me.x + d[0] * 6, y + d[1] * 6, me.z + d[2] * 6], need: asp < .95 ? 6 * .4 * z : .1, base: 1.12 * z, ox: 0, oy: 0, top: '#1c2128', bot: '#39414b', rays: 0, dim: 1, sun: [.25, .9, .2], fog: null, range: null, sh: [me.x + d[0] * 9, me.z + d[2] * 9] }); Gfx.setCam();
  }
  function hall(m, tint) {
    const B = Gfx.draw, w = m.x1 - m.x0, d = m.z1 - m.z0, cz = (m.z0 + m.z1) / 2; B('box', T(0, -.5, cz, w + 1, 1, d + 1), '#2f343a'); /* no roof: it would put the whole room in its shadow */
    for (let x = Math.ceil(m.x0 / 4) * 4; x <= m.x1; x += 4) B('box', T(x, .003, cz, .04, .01, d), '#1f2227'); for (let z = Math.ceil(m.z0 / 4) * 4; z <= m.z1; z += 4) { B('box', T(0, .003, z, w, .01, .04), '#1f2227'); B('box', T(0, WALL - .06, z, 3.4, .1, .5), '#dfe9f5', 1); }
    for (const [x, z, l, r] of [[0, m.z0, w, 0], [0, m.z1, w, Math.PI], [m.x0, cz, d, Math.PI / 2], [m.x1, cz, d, -Math.PI / 2]]) { const s = Math.sin(r), c = Math.cos(r); B('box', T(x - s * .2, WALL / 2, z - c * .2, l + .8, WALL, .4, r), '#3a424c', .2); B('box', T(x + s * .02, .14, z + c * .02, l, .28, .08, r), '#262a30'); B('box', T(x + s * .02, 3.6, z + c * .02, l, .12, .06, r), r === 0 ? tint[0] : r === Math.PI ? tint[1] : '#4a525c', .6); }
    for (const q of m.boxes) { if (q.crate) { crateFar(q.x, 0, q.z, q.c, q.w / 1.62); continue; } B('box', T(q.x, q.h / 2, q.z, q.w, q.h, q.d), q.c); B('box', T(q.x, q.h - .05, q.z, q.w + .05, .1, q.d + .05), shade(q.c, .25)); B('box', T(q.x, .09, q.z, q.w + .05, .18, q.d + .05), shade(q.c, -.45)); if (q.h > 2) for (const s of [-1, 0, 1]) { const long = q.w > q.d; B('box', T(q.x + (long ? s * q.w * .33 : 0), q.h / 2, q.z + (long ? 0 : s * q.d * .33), long ? .12 : q.w + .08, q.h - .3, long ? q.d + .08 : .12), shade(q.c, -.2)); } }
    for (const p of marks) B('ball', T(...p, .07), '#0d0f11');
  }
  function dummy(d) {
    const B = T(d.x, 0, d.z, 1, 1, 1, d.yaw, -d.lie * 1.5 + Math.sin(d.shake * 14) * .12 * d.shake), P = (n, x, y, z, a, b, c, col, em, rx = 0) => Gfx.draw(n, Mat.mul(B, T(x, y, z, a, b, c, 0, rx)), col, em), cloth = '#a98d5f', hot = drill && drill.i === d.i;
    if (d.run) Gfx.draw('box', T(d.x0, .03, d.z, d.run * 2 + 1.2, .05, .16), '#8a9199'); Gfx.draw('cyl', T(d.x, .06, d.z, .9, .12, .9), '#33383f'); P('cyl', 0, .25, 0, .14, .5, .14, '#6b737d'); P('rbox', 0, .56, 0, .74, .6, .52, cloth); P('rbox', 0, .56, 0, .78, .09, .56, '#5c4a30'); P('cyl', 0, .72, 0, 1.1, .1, .1, '#6b737d'); for (const s of [-1, 1]) P('rbox', s * .47, .62, 0, .2, .34, .22, cloth);
    P('rbox', 0, 1.36, 0, 1.24, 1, 1.06, '#b89a68'); for (const y of [1, 1.72]) P('box', 0, y, 0, 1.27, .1, 1.09, '#5c4a30'); for (const [r, c, z] of [[.74, '#eef1f0', .535], [.5, '#d83c34', .55], [.24, '#eef1f0', .565]]) P('cyl', 0, 1.36, z, r, .02, r, c, hot ? .8 : .15, Math.PI / 2);
  }
  function person(a, tm) {
    const down = D && a === D.foe && !hpFoe(), run = Math.min(1, Math.hypot(a.vx || 0, a.vz || 0) / 5), it = a.item || loans[0], g = isGun(it.type), seeing = a.insAt ? Inspect.at(it.type, (performance.now() - a.insAt) / 1000) : null, hand = drawChar(a.x, a.y, a.z, a.yaw, a.c, a.h, tm + a.c, { id: a, run: a.on ? run : 0, tilt: down ? -1.45 : 0, sad: down, hold: g ? 2 : 1, item: it.type, aim: a.pitch, point: g ? [a.yaw, -a.pitch] : null, fire: g && a.shotT ? Math.max(0, 1 - (tm - a.shotT) / .16) : 0, ...Inspect.pose(seeing, a.yaw) }, SC); if (down || !hand) return;
    /* a gun sits in the hand but points exactly where they aim, so that shots leave from it. A knife turns with the hand */
    const x = hand[12], y = hand[13], z = hand[14]; Inspect.held(it.type, it.c1, it.c2, hand, .5, .06, a.yaw, seeing);
    while (a.sh < (a.want == null ? a.sh0 || 0 : a.want) || a.peer === 'bot' && a.sh > (a.sh0 || 0)) { if (a.peer === 'bot') a.sh0 = (a.sh0 || 0) + 1; else a.sh++; const d = dirOf(a.yaw, a.pitch), o = [a.x, a.y + EYE, a.z]; a.shotT = tm; Bang.shot(it.type, Math.hypot(a.x - me.x, a.z - me.z)); if (g) lines.push({ a: [x + d[0], y + .15 + d[1], z + d[2]], b: o.map((v, i) => v + d[i] * wallAt(map(), o, d)), t: 0 }); }
  }
  function inHand(tm) {
    const q = held(), g = GUN[q.type], z = W.zoom, C = view(), run = Math.min(1, Math.hypot(me.vx, me.vz) / 5) * (me.on ? 1 : 0) * (1 - z * .8), bx = Math.sin(tm * 9) * .012 * run, by = Math.abs(Math.cos(tm * 9)) * .014 * run, low = Math.max(W.draw / .3, W.load ? Math.min(1, Math.min(W.load, GUN[W.gun.type].rl - W.load) * 5) : 0), near = clamp((1.75 - wallAt(map(), [me.x, me.y + EYE, me.z], dirOf(me.yaw, me.pitch))) / 1.1, 0, 1);
    if (fell() || g && g.scope && z > .75) return; let M;
    if (g) M = Mat.mul(C, T(lerp(g.x, 0, z) + bx, lerp(g.y, g.y * .72, z) + by - low * .2 - near * .1, g.z - W.kick * 1.2 - near * .1, g.s, g.s, g.s, -Math.PI / 2, 0, W.kick * 1.6 - low * .7 + near * .9));
    /* a slash comes across from the right, a heavy one down from above */
    else { const u = clamp(W.swing / .3, 0, 1), k = u < 1 ? Math.sin(u * Math.PI) : 0; M = Mat.mul(C, W.heavy ? Inspect.blade(q.type, k * .14 + bx, by + k * .1 - low * .3, k * .22, { pitch: .5 + Math.sin(u * Math.PI * 2) * .55 * +(u < 1), roll: -.45 + k * .35 }) : Inspect.blade(q.type, k * .32 + bx, by + k * .1 - low * .3, k * .12, { yaw: .3 + k * .75, roll: -.45 - k * .8 })); }
    Inspect.view({ C, M, type: q.type, c1: q.c1, c2: q.c2, q: Inspect.at(q.type, W.look), look: Me.h, c: Me.c, tm, em: .05 });
  }
  const at2 = (s, x, y, z, size, col) => { const p = Gfx.project(x, y, z); if (p[2] > .5) txt(cx, s, p[0], p[1], size, col, 1); };
  function words() {
    const w = Gfx.w, h = Gfx.h, X = w / 2, Y = h / 2, small = w < 700, g = GUN[W.gun.type], gun = W.slot === 'gun';
    if (!D) { for (const m of [10, 20, 30]) at2(m + ' m', -10.6, 2.5, 2 - m, 15, UI.soft); for (const d of DUMMY) if (d.hp < 100 && !d.down) bar3(d.x, 2.25, d.z, d.hp); for (const a of people.values()) if (a.md !== 'duel' && Math.hypot(a.x - me.x, a.z - me.z) < 25) at2(a.n, a.x, a.y + 2.5, a.z, 15, INK); }
    else if (hpFoe() && sees(map(), me, D.foe)) at2(D.foe.n, D.foe.x, D.foe.y + 2.5, D.foe.z, 15, UI.out);
    for (const q of hits) { const p = Gfx.project(q.x, q.y + q.t * 1.1, q.z); if (p[2] > .3) { cx.globalAlpha = clamp((.9 - q.t) * 3, 0, 1); txt(cx, q.n, p[0], p[1], q.head ? 26 : 20, q.head ? SUN : '#fff', UI.dark); } } cx.globalAlpha = 1;
    if (hurt) { const r = cx.createRadialGradient(X, Y, Math.min(X, Y) * .7, X, Y, Math.hypot(X, Y)); r.addColorStop(0, 'rgba(200,30,20,0)'); r.addColorStop(1, `rgba(200,30,20,${.65 * hurt})`); cx.fillStyle = r; cx.fillRect(0, 0, w, h); }
    if (gun && g.scope && W.zoom > .75) { const r = Math.min(w, h) * .43; cx.fillStyle = '#060708'; cx.beginPath(); cx.rect(0, 0, w, h); cx.arc(X, Y, r, 0, TAU, true); cx.fill(); cx.strokeStyle = '#060708'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(X - r, Y); cx.lineTo(X + r, Y); cx.moveTo(X, Y - r); cx.lineTo(X, Y + r); cx.stroke(); }
    else if (canFight() || D && D.p === 'count') Crosshair.draw(cx, X, Y, { hit: !!mark, spread: gun ? (Math.hypot(me.vx, me.vz) * .0035 + W.heat * .012 + g.sp * (1 - W.zoom * .4)) * h * .75 : 1 });
    if (mark) { cx.globalAlpha = mark; cx.strokeStyle = markHead ? SUN : '#fff'; cx.lineWidth = 3; cx.beginPath(); for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { cx.moveTo(X + a * 9, Y + b * 9); cx.lineTo(X + a * 17, Y + b * 17); } cx.stroke(); cx.globalAlpha = 1; }
    /* ammo and what is in your hand */
    const q = held(), rx = byTouch ? 24 : w - 24, al = byTouch ? 'left' : 'right', by = h - (byTouch ? 196 : 44); txt(cx, gun ? W.load ? 'Reloading' : W.ammo[W.gun.type] + ' / ' + g.mag : GUN[q.type] ? '' : BLADE[q.type], rx, by, gun && !W.load ? 30 : 22, gun && !W.load && W.ammo[W.gun.type] <= g.mag / 4 ? UI.out : UI.text, 1, al); txt(cx, q.k < 0 ? 'Loaner' : q.name, rx, by + 26, 15, q.k < 0 ? UI.soft : RAR[q.k][1], 1, al);
    if (D) {
      const bw = Math.min(280, w * .34), ty = w < 1240 ? 72 : 30, L = X - 44, r = X + 44, f = D.foe; for (const [x, hp, s, n, c] of [[L, hpMe(), -1, 'You', UI.go], [r, hpFoe(), 1, f.n, UI.out]]) { const x0 = s < 0 ? x - bw : x; cx.fillStyle = '#0d1011d0'; cx.fillRect(x0 - 3, ty - 3, bw + 6, 20); cx.fillStyle = c; const v = bw * hp / 100; cx.fillRect(s < 0 ? x - v : x, ty, v, 14); fitTxt(cx, n + '  ' + hp, x + s * bw / 2, ty + 31, 16, bw, '#fff', 1); } txt(cx, D.s[0] + ' : ' + D.s[1], X, ty + 8, 30, '#fff', 1); if (D.p === 'live') txt(cx, Math.max(0, Math.ceil(LIMIT - D.t)), X, ty + 34, 16, UI.soft, 1);
      if (D.p === 'sync') txt(cx, 'Getting ready', X, h * .36, 30, '#fff', 1); if (D.p === 'count') { txt(cx, Math.max(1, Math.ceil(COUNT - D.t)), X, h * .34, 84, SUN, UI.dark); txt(cx, 'Round ' + (D.n + 1) + ', first to ' + WINS, X, h * .34 + 66, 20, '#fff', 1); }
    } else {
      const t = w < 760 ? 126 : 82; if (drill) { txt(cx, drill.t < 0 ? 'Shoot the glowing target' : drill.n + ' down', X, t, 28, '#fff', 1); txt(cx, drill.t < 0 ? Math.ceil(-drill.t) : Math.ceil(30 - drill.t) + 's', X, t + 34, 26, SUN, UI.dark); }
      else if (stats.shots) txt(cx, `${Math.round(stats.hit / stats.shots * 100)}% hit, ${stats.head} headshots, ${stats.downs} down`, X, t, 17, UI.text, 1);
    }
    if (note) { const t = (performance.now() - note.at) / 1000; if (t > note.for_) note = null; else fitTxt(cx, note.t, X, Math.max(h * .27, D ? 158 : 0), Math.min(44, w * .07), w - 40, note.c, 1); }
    if (byTouch && stick) { cx.globalAlpha = .7; disc(cx, stick[0], stick[1], 52, INK); disc(cx, stick[0] + inp.x * 34, stick[1] + inp.z * 34, 25, CREAM); cx.globalAlpha = 1; } else if (byTouch && !panel) { cx.globalAlpha = .4; disc(cx, 84, h - 100, 52, INK); disc(cx, 84, h - 100, 25, CREAM); cx.globalAlpha = 1; }
  }
  function bar3(x, y, z, hp) { const p = Gfx.project(x, y, z); if (p[2] < .5) return; const w = clamp(420 / p[2], 24, 90); cx.fillStyle = '#0d1011d0'; cx.fillRect(p[0] - w / 2 - 2, p[1] - 2, w + 4, 9); cx.fillStyle = hp > 40 ? UI.go : UI.out; cx.fillRect(p[0] - w / 2, p[1], w * hp / 100, 5); }
  /* the hub goes on while you are in here: you may be the one who deals the cards for the others */
  let pump = 0; function idle(dt) { if (!inHub()) return; Hub._.step(dt); if (on && (pump += dt) > .2) { pump = 0; Hub.share('ar', [md === 'wait' ? 1 : md === 'duel' ? 2 : 0]); } }
  function paint(ms) {
    const dt = clamp((ms - last) / 1000, 0, .1), tm = ms / 1000; last = ms; idle(dt); if (keysDown.ArrowLeft) turnBy(-dt * 700, 0); if (keysDown.ArrowRight) turnBy(dt * 700, 0);
    if (D) match(dt); let wx = inp.x, wz = inp.z; for (const k in WASD) if (keysDown[k]) { wx += WASD[k][0]; wz += WASD[k][1]; } const l = Math.hypot(wx, wz), stop = D && (D.p !== 'live' && D.p !== 'end' || !hpMe()), v = stop || !l ? 0 : (W.slot === 'gun' ? 5.4 : 6.4) * (1 - W.zoom * .45) / Math.max(1, l), s = Math.sin(me.yaw), c = Math.cos(me.yaw), jump = inp.jump && !stop; inp.jump = 0;
    for (let q = dt; q > 0; q -= .017) { const e = Math.min(q, .017); walk(me, map(), (-c * wx - s * wz) * v, (s * wx - c * wz) * v, jump && q === dt, e); if (D && D.bot) Bot.step(e); } if (jump) Bang.click();
    for (const a of people.values()) follow(a, dt); if (D && !D.bot && !people.has(D.foe.peer)) follow(D.foe, dt); weapons(dt); if (!D) dummies(dt, tm); push(); aimCam();
    hall(map(), D ? [UI.out, '#4f9ae8'] : ['#d98a1f', '#d98a1f']); if (!D) { DUMMY.forEach(dummy); for (const m of [10, 20, 30]) Gfx.draw('box', T(0, .006, 2 - m, 22, .012, .08), '#d98a1f', .5); }
    if (D) person(D.foe, tm); else for (const a of people.values()) if (a.md === 'range' || a.md === 'wait') { if (Math.hypot(a.x - me.x, a.z - me.z) > .9) person(a, tm); } else a.sh = a.want;
    inHand(tm); for (const q of lines) { const d = q.b.map((v, i) => v - q.a[i]), n = Math.hypot(...d); if (n < .5) continue; Gfx.glow('box', T(...q.a.map((v, i) => v + d[i] / 2), .025, .025, n, Math.atan2(d[0], d[2]), -Math.asin(d[1] / n)), '#ffd890', .8 * (1 - q.t / .07)); if (q.t < .035) Gfx.glow('ball', T(...q.a, .32), '#ffb040', .7); }
    Bits.draw(); words(); Gfx.flush(tm); Gfx.cam.sun = null;
  }

  /* ---------- controls ---------- */
  const inp = { x: 0, z: 0, fire: 0, fresh: 0, heavy: 0, aim: 0, jump: 0 }, keysDown = {}, WASD = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }, ptr = new Map(); let stick = null, noLock = false, byTouch = false;
  const locked = () => document.pointerLockElement === root, free = () => { calmDown(); if (locked()) { mine = true; document.exitPointerLock(); } };
  function calmDown() { for (const k in keysDown) keysDown[k] = 0; Object.assign(inp, { x: 0, z: 0, fire: 0, fresh: 0, heavy: 0, aim: 0, jump: 0 }); ptr.clear(); stick = null; }
  function lock() { if (locked() || noLock || !root.requestPointerLock) { noLock = noLock || !root.requestPointerLock; return; } try { const p = root.requestPointerLock(); if (p && p.catch) p.catch(e => { if (e && e.name !== 'SecurityError' && e.name !== 'InvalidStateError') { noLock = true; draw(true); } }); } catch { noLock = true; } }
  function turnBy(x, y, k = .0022) { const s = k * Settings.aim(byTouch, W.zoom) * lerp(1, GUN[W.gun.type].zoom, W.zoom); me.yaw -= x * s; me.yaw = diff(me.yaw, 0); me.pitch = clamp(me.pitch - y * s * Settings.up, -1.4, 1.4); }
  const pulling = b => { if (b === 2) { if (W.slot === 'gun') inp.aim = 1; else inp.heavy = 1; } else { inp.fire = 1; inp.fresh = 1; } }, closed = () => !panel && !(D && D.p === 'over');

  const root = document.createElement('div'); root.id = 'arena'; root.hidden = true; document.body.insertBefore(root, $('tools'));
  root.addEventListener('contextmenu', e => e.preventDefault());
  root.addEventListener('pointerdown', e => {
    if (!on) return; Bang.up(); Snd.wake(); byTouch = e.pointerType !== 'mouse'; const hold = e.target.closest('[data-hold]'); if (!hold && e.target.closest('button,section')) return; e.preventDefault(); if (!closed()) { if (panel) { panel = ''; draw(true); } return; }
    if (!byTouch) { if (!locked() && !noLock) return lock(); return pulling(e.button); }
    try { root.setPointerCapture(e.pointerId); } catch { } const h = hold && hold.dataset.hold; if (h === 'jump') { inp.jump = 1; return; } if (h === 'load') return reload(); if (h === 'look') return inspect(); if (h === 'swap') return swap(W.slot === 'gun' ? 'blade' : 'gun');
    if (h === 'aim') { if (W.slot === 'gun') inp.aim = inp.aim ? 0 : 1; else { inp.heavy = 1; setTimeout(() => { inp.heavy = 0; }, 80); } return; }
    if (h === 'fire') { inp.fire = inp.fresh = 1; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, fire: 1 }); } else if (e.clientX < innerWidth * .42 && !stick) { stick = [e.clientX, e.clientY]; ptr.set(e.pointerId, { stick: 1 }); } else ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  root.addEventListener('pointermove', e => {
    if (!on || e.pointerType === 'mouse') return; const q = ptr.get(e.pointerId); if (!q) return; if (q.stick) { let x = (e.clientX - stick[0]) / 48, y = (e.clientY - stick[1]) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } inp.x = x; inp.z = y; return; } turnBy(e.clientX - q.x, e.clientY - q.y, .0058); q.x = e.clientX; q.y = e.clientY;
  });
  for (const n of ['pointerup', 'pointercancel']) root.addEventListener(n, e => { const q = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (!q) return; if (q.stick) { stick = null; inp.x = inp.z = 0; } if (q.fire) inp.fire = 0; });
  document.addEventListener('mousemove', e => { if (on && !byTouch && closed() && !Menu.open && (locked() || noLock)) turnBy(clamp(e.movementX, -400, 400), clamp(e.movementY, -400, 400)); });
  /* the second mouse button gives no pointerdown while the first is held */
  document.addEventListener('mousedown', e => { if (on && !byTouch && (locked() || noLock) && closed() && e.button === 2) pulling(2); });
  document.addEventListener('mouseup', e => { if (!on) return; if (e.button === 2) inp.aim = inp.heavy = 0; else inp.fire = 0; });
  document.addEventListener('wheel', e => { if (on && closed() && (locked() || noLock)) swap(e.deltaY > 0 ? 'blade' : 'gun'); }, { passive: true });
  let had = false, mine = false; document.addEventListener('pointerlockchange', () => { const was = had && !mine; had = locked(); mine = false; if (!on) return; if (!locked()) { calmDown(); if (was && closed() && document.hasFocus()) Menu.escape(); /* the browser took Escape to end the lock */ } draw(true); });
  /* first in line, so that the hub under the arena does not also act on these keys */
  addEventListener('keydown', e => {
    if (!on || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return; e.stopImmediatePropagation(); if (e.code === 'Escape') { if (panel) { panel = ''; draw(true); } return; } if (/BUTTON/.test(e.target.tagName) && /Space|Enter/.test(e.code) || e.code === 'Tab') return;
    if (!closed()) { if (e.code === 'KeyB' && panel === 'bag') { panel = ''; draw(true); } return; } if (WASD[e.code] || /^(Arrow|Space|Key[BRQF]$|Digit[123])/.test(e.code)) e.preventDefault(); if (e.repeat) return; byTouch = false; keysDown[e.code] = 1;
    if (e.code === 'Space') inp.jump = 1; else if (e.code === 'KeyR') reload(); else if (e.code === 'KeyF') inspect(); else if (e.code === 'Digit1') swap('gun'); else if (e.code === 'Digit2' || e.code === 'Digit3') swap('blade'); else if (e.code === 'KeyQ') swap(W.slot === 'gun' ? 'blade' : 'gun'); else if (e.code === 'KeyB') show('bag'); else if (e.code === 'Enter' && !D) show('duel');
  }, true);
  addEventListener('keyup', e => { keysDown[e.code] = 0; }); addEventListener('blur', () => { if (on) calmDown(); });

  /* ---------- buttons and panels ---------- */
  function show(p) { panel = panel === p ? '' : p; free(); if (panel === 'bag') readBag(); draw(true); }
  const others = () => [...people.values()], seg = (k, l, cur) => `<div class="seg" role="group" aria-label="${k}">${l.map((t, i) => `<button data-ar="${k}" data-v="${i}" aria-pressed="${i === cur}">${t}</button>`).join('')}</div>`;
  function bagHTML() {
    const guns = tab === 'gun', l = [...bag, ...loans].filter(q => isGun(q.type) === guns), cur = W[tab]; return `<section class="arbag" aria-label="Weapons"><h2>Weapons</h2><div class="seg" role="group" aria-label="Kind"><button data-ar="tab" data-v="gun" aria-pressed="${guns}">Guns</button><button data-ar="tab" data-v="blade" aria-pressed="${!guns}">Knives</button></div>
    <p class="fine">${bag.some(q => isGun(q.type) === guns) ? 'Skins change the look only, never the damage.' : guns ? 'You own no gun skins yet. Win or open some, or use a loaner.' : 'You own no knives yet, so here is a loaner.'}</p>
    <ul>${l.slice(0, 200).map(q => `<li style="--c:${q.k < 0 ? '#6b737d' : RAR[q.k][1]}"><button data-ar="pick" data-id="${esc(q.id)}" aria-pressed="${q.id === cur.id}"><img alt="" src="${pic(q)}"><b>${esc(q.name)}</b><span>${q.k < 0 ? 'Loaner' : (GUN[q.type] || {}).nm || BLADE[q.type]}</span></button></li>`).join('')}</ul><button data-ar="aim">Sensitivity</button><button data-ar="cross">Crosshair</button><button class="big" data-ar="shut">Done</button></section>`;
  }
  function duelHTML() {
    const n = others().length; return `<section class="arduel" aria-label="1v1"><h2>1v1</h2><p class="lead">First to ${WINS} rounds, with your own skins.</p><button class="big" data-ar="wait" ${room ? '' : 'disabled'}>Find an opponent</button><p class="fine">${!room ? 'You are alone here, so only bots can fight you.' : n ? n + (n === 1 ? ' other person is' : ' other people are') + ' here.' : 'Nobody else is here yet. You can use the range while you wait.'}</p>
    <button data-ar="bot">Fight a bot</button>${seg('level', ['Easy', 'Fair', 'Hard'], level)}<button data-ar="shut">Back</button></section>`;
  }
  function overHTML() { const w = D.s[0] > D.s[1]; return `<section class="arduel" aria-label="Result"><h2>${w ? 'You win' : esc(D.foe.n) + ' wins'}</h2><p class="lead">${D.quit ? esc(D.foe.n) + ' left the match.' : D.s[0] + ' to ' + D.s[1]}</p><button class="big" data-ar="again">Play again</button><button data-ar="range">Back to the range</button></section>`; }
  function draw(force) {
    if (!on) return; const asks = !D && md === 'range' && others().find(a => a.md === 'wait'), over = D && D.p === 'over', ready = byTouch || noLock || locked() || panel || over, off = room && !room.connected(), s = [panel, tab, md, D && D.p, D && D.bot, others().length, asks && asks.peer, byTouch, touch, ready, !!drill, !!room, level, off, W.slot].join(); if (!force && s === sig) return; sig = s; const byT = byTouch || touch && !locked() && !noLock;
    document.body.dataset.ph = 'arena'; $('panel').hidden = $('hud').hidden = $('quit').hidden = true; root.hidden = false; $('wait').hidden = !off; if (off) $('wait').textContent = 'Connection lost. Reconnecting...'; const old = root.querySelector('.arbag ul'), top = old ? old.scrollTop : 0, act = root.contains(document.activeElement) && document.activeElement.dataset, focus = act && act.ar && [act.ar, act.id, act.v];
    root.innerHTML = `<div class="artop"><p>${D ? '1v1' : 'Practice range'}<span>${D ? D.bot ? 'Bot' : 'Online' : room ? others().length + 1 + ' here' : 'Only you'}</span></p>${D ? '' : `<button data-ar="duel">1v1</button><button data-ar="drill">${drill ? 'Stop drill' : '30 second drill'}</button>`}<button data-ar="bag">Weapons</button><button data-ar="${D ? 'range' : 'leave'}">Leave</button></div>
    ${md === 'wait' && !D ? '<p class="arwait" role="status">Looking for an opponent<button data-ar="stop">Stop</button></p>' : asks && !panel ? `<p class="arwait" role="status">${esc(asks.n)} wants a 1v1<button class="go" data-ar="wait">Fight</button></p>` : ''}
    ${over ? overHTML() : panel === 'bag' ? bagHTML() : panel === 'duel' ? duelHTML() : ''}
    ${!ready && !byT ? '<div class="arclick"><b>Click to aim</b><span>WASD to move, Space to jump</span><span>Click to shoot, right click to aim or stab</span><span>R to reload, Q to switch to your knife, F to inspect it</span><span>B for weapons, Enter for 1v1, Esc for the menu</span></div>' : ''}
    ${byT && !panel && !over ? `<div class="arpad"><button data-hold="swap">${W.slot === 'gun' ? 'Knife' : 'Gun'}</button><button data-hold="load"${W.slot === 'gun' ? '' : ' disabled'}>Reload</button><button data-hold="aim">${W.slot === 'gun' ? 'Aim' : 'Stab'}</button><button data-hold="look">Inspect</button><button data-hold="jump">Jump</button><button data-hold="fire">${W.slot === 'gun' ? 'Fire' : 'Slash'}</button></div>` : ''}`;
    const l = root.querySelector('.arbag ul'); if (l) l.scrollTop = top; if (focus) { const e = [...root.querySelectorAll('[data-ar]')].find(b => b.dataset.ar === focus[0] && b.dataset.id === focus[1] && b.dataset.v === focus[2]); if (e) e.focus({ preventScroll: true }); }
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-ar]'); if (!b) return; const { ar, v, id } = b.dataset;
    if (ar === 'leave') return close(); if (ar === 'bag' || ar === 'duel') show(ar); else if (ar === 'shut') { panel = ''; draw(true); if (!byTouch) lock(); } else if (ar === 'tab') { tab = v; draw(true); } else if (ar === 'level') { level = +v; draw(true); } else if (ar === 'aim') Menu.show('settings'); else if (ar === 'cross') Menu.show('cross');
    else if (ar === 'pick') { const q = [...bag, ...loans].find(q => q.id === id); if (!q) return; W[tab] = q; keep({ [tab]: id }); W.slot = tab; W.look = -1; W.load = 0; W.draw = .3; push(true); draw(true); }
    else if (ar === 'drill') { if (drill) { drill = null; for (const d of DUMMY) { d.down = 0; d.hp = 100; } draw(true); } else startDrill(); b.blur(); if (!byTouch) lock(); }
    else if (ar === 'wait') { if (!room) return; md = 'wait'; panel = ''; tell('duel', 1); push(true); draw(true); look(); if (!byTouch) lock(); } else if (ar === 'stop') { md = 'range'; pair = null; push(true); draw(true); } else if (ar === 'bot') { begin(Bot.make(), true); if (!byTouch) lock(); }
    else if (ar === 'range') end('range'); else if (ar === 'again') { if (D.bot) { const f = D.foe; end('range'); f.sh = f.sh0 = 0; begin(f, true); if (!byTouch) lock(); } else { end('wait'); look(); } }
  });

  /* ---------- coming and going ---------- */
  function open(o = {}) {
    dispatchEvent(new Event('blur')); /* the hub lets go of its keys */
    if (on) close(); on = true; onLeave = o.onLeave || null; before = { fog: Gfx.cam.fog, range: Gfx.cam.range, sh: Gfx.cam.sh, sky: Gfx.cam.sky }; Gfx.cam.sky = null; code = String(o.code || '').toUpperCase(); D = pair = drill = null; md = 'range'; panel = ''; sig = sent = ''; people.clear(); myPeer = ''; calmDown(); last = performance.now(); readBag(); W.slot = 'gun'; for (const k in stats) stats[k] = 0; hits = []; lines = []; marks = []; note = null; byTouch = touch; Bits.l = []; toRange();
    if (/^[A-Z]{4}$/.test(code) && Lobby) join(code); if (o.mode === 'queue' && code && Lobby) md = 'wait'; else if (o.mode) panel = o.mode === 'range' ? '' : 'duel'; draw(true);
  }
  function close() {
    if (!on) return; const r = room, f = onLeave; free(); on = false; room = null; token = 0; onLeave = null; D = pair = drill = null; people.clear(); Bits.l = []; root.hidden = true; root.innerHTML = ''; $('wait').hidden = true; if (r) r.leave().catch(() => { }); Object.assign(Gfx.cam, before, { sun: null, dim: 1 }); if (f) f(); ui(true);
  }
  return { open, close, paint, ui: draw, MAPS, GUN, HEAD, CUT, STAB, REACH, Bang, bodyAt, slab, /* for shoot.js and fight.js */ get on() { return on; }, get state() { return { room, code, md, me, W, D, people, bag, stats, drill, DUMMY, inp, hp: [hpMe(), hpFoe()], myPeer }; } };
})();

/* while the arena is open it draws the screen in place of the hub and the menus */
render = (rest => ms => { if (!Arena.on) return rest(ms); cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, Gfx.w, Gfx.h); Arena.paint(ms); })(render);
ui = (rest => force => Arena.on ? Arena.ui(force) : rest(force))(ui);

/* ---------- the two buildings in the hub ---------- */
if (typeof Hub !== 'undefined') {
  const inside = kind => Hub.peers('ar').filter(q => Array.isArray(q.v) && (kind === 'duel') === (q.v[0] === 1 || q.v[0] === 2)), plural = (n, a) => n + (n === 1 ? ' person ' : ' people ') + a;
  const building = (id, dark, mid, thing) => Hub.section(id, {
    setup(p) {
      p.solid(0, -4, 42, 36, 9);
      p.thing({ id: 'door', x: 0, z: 15.4, r: 3, label: thing, use() {
        const me = Hub.me; [me.x, me.z] = p.at(0, 0); me.vx = me.vz = 0; Hub.share('ar', [0]);
        Arena.open({ code: Show.state.code, mode: id, onLeave() { if (!Show.on || !Hub.me) return; Hub.share('ar', null); const me = Hub.me; [me.x, me.z] = p.at(0, 16.5); me.y = 0; me.vx = me.vz = 0; me.ang = Hub.view.yaw = Math.atan2(p.s, p.c); } });
      } });
    },
    still(p) {
      const B = (...a) => p.draw('box', ...a); B(0, 4.5, -4, 42, 9, 36, dark); B(0, 9.1, -4, 43, .5, 37, mid); B(0, .3, -4, 42.6, .6, 36.6, '#1c2126'); for (let i = -5; i <= 5; i++) if (i) B(i * 3.8, 4.6, 14.1, .5, 8, .3, mid);
      B(0, 2.1, 14.15, 6, 4.2, .4, '#14171b'); B(0, 2, 14.4, 5, 4, .1, p.colour, .35); B(0, 2, 14.47, .12, 4, .06, '#14171b'); for (const s of [-1, 1]) B(s * 2.8, 2.2, 14.6, .5, 4.4, .7, p.colour, .5); B(0, 4.5, 14.6, 6.1, .5, .7, p.colour, .5);
      B(0, .03, 20, 5, .04, 11, '#2a2f36'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) B(s * 2.4, .05, 16.4 + i * 2.4, .16, .05, 1.4, p.colour, .8);
      if (id === 'range') for (const s of [-1, 1]) { for (const [r, c, z] of [[4.6, '#eef1f0', 14.4], [3.1, '#d83c34', 14.5], [1.6, '#eef1f0', 14.6], [.6, '#d83c34', 14.7]]) p.draw('cyl', s * 12, 4.7, z, r, .12, r, c, .3, 0, Math.PI / 2); for (const x of [9, 15]) { p.draw('cyl', s * x, .4, 20, .16, .8, .16, '#6b737d'); p.draw('rbox', s * x, .9, 20, .74, .6, .52, '#a98d5f'); p.draw('rbox', s * x, 1.7, 20, 1.24, 1, 1.06, '#b89a68'); p.draw('cyl', s * x, 1.7, 20.54, .6, .03, .6, '#d83c34', .2, 0, Math.PI / 2); } }
      else for (const s of [-1, 1]) { B(s * 12, 4.7, 14.4, 5.4, 5.4, .3, '#14171b'); B(s * 12, 4.7, 14.6, 4.8, 4.8, .1, s < 0 ? '#4f9ae8' : '#ff8478', .45); p.draw('cyl', s * 12, .5, 20, 3.2, 1, 3.2, '#2a2f36'); p.draw('cyl', s * 12, 1.03, 20, 3.4, .1, 3.4, s < 0 ? '#4f9ae8' : '#ff8478', .5); }
    },
    draw(p, tm) {
      if (id === 'range') { const [x, z] = p.at(0, 14.9); if (Hub.near(x, z, 50)) drawGun3D('rifle', '#8c1410', '#f07818', x, 6.4, z, 1.7, p.rot, 0, .5); return; }
      [['karambit', '#ffc02a', '#e8306a'], ['bowie', '#50f0a0', '#3890f0']].forEach((g, i) => { const [x, z] = p.at(i ? 12 : -12, 20); if (Hub.near(x, z, 50) && Hub.inView(x, z, 3)) drawGun3D(...g, x, 2.7, z, 1, tm * .7 + i, 0, .5); });
    },
    words(p) { const l = inside(id), w = l.find(q => q.v[0] === 1); if (l.length) p.say(id === 'duel' && w ? w.n + ' wants a 1v1' : plural(l.length, 'inside'), 0, 5.3, 14.8, 16, UI.go); }
  });
  building('range', '#39424c', '#4a5560', 'Enter the practice range'); building('duel', '#352f42', '#4a4060', 'Enter the 1v1 arena');
  Hub.wear('ar', { pose: () => ({ hide: true }) });
  Hub.on('duel', (d, a) => { if (!Arena.on) toast(a.n + ' wants a 1v1 at the arena'); });
  Hub.on('duelwon', (d, a) => { if (Array.isArray(d)) toast(a.n + ' beat ' + String(d[0]).slice(0, 14) + ' ' + (d[1] | 0) + ' to ' + (d[2] | 0)); });
}
