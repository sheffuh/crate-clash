/* Emotes in the hub: dances and moves (G or the Emotes button), and a dap up that two people do together (H).
   Load between hub.js and showroom.js. Shared keys: `em` is [emote id, number], a new number each time.
   `dap` is ['ask', their id, number] for an offer, then ['ok', their id, number, x, z, angle, side] from both once it is accepted.
   Then both press in time with the rings (dap-fx.js), and each adds how many milliseconds they were off as an eighth value.
   Everything others share is checked before use. */
'use strict';
(() => {
  const { sin, cos, abs, PI, hypot, floor, max, min, sqrt, acos, atan2 } = Math;
  const ease = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, bump = (a, b, v) => v <= a || v >= b ? 0 : sin((v - a) / (b - a) * PI);

  /* ---------- the body ----------
     A pose is a flat object. +x is the character's left, +z is forward.
     x y z: shift of the hips. turn lean roll: of the upper body. ht hx hr: turn, nod and tilt of the head.
     lx ly lz, rx ry rz: hands, measured from the hips, so they follow the upper body.
     ax ay az af, bx by bz bf: left and right foot on the ground, and how far the toes point down.
     fl fr: what the fingers of the left and right hand do, a gesture of fingers.js.
     spin py: the whole body turned head over heels, and raised. face: 1 is a cheering mouth */
  const REST = { x: 0, y: 0, z: 0, turn: 0, lean: 0, roll: 0, ht: 0, hx: -.04, hr: 0, lx: .37, ly: -.15, lz: .06, rx: -.37, ry: -.15, rz: .06, ax: .17, ay: 0, az: 0, af: 0, bx: -.17, by: 0, bz: 0, bf: 0, spin: 0, py: 0, face: 0 };
  const { HIP } = Body, KEYS = Object.keys(REST);
  const mix = (p, k) => { const o = {}; for (const n of KEYS) o[n] = lerp(REST[n], n in p ? p[n] : REST[n], k); return o; };
  /* the fingers of each emote, as [left, right] */
  const { mix: blend, alive } = Fingers, FINGERS = {
    griddy: t => { const g = ease(0, .8, t / .27 % 16 - 11.6) * (1 - ease(0, .5, t / .27 % 16 - 15.4)), h = blend(blend('loose', 'open', .5 + .5 * sin(t * 11.6)), [.75, .8, 0, 0, .3, .8, 0], g); return [h, h]; },
    floss: () => ['fist', 'fist'], running: () => ['fist', 'fist'], squat: t => { const h = blend('fist', 'loose', .5 + .5 * sin(t * 15.7)); return [h, h]; },
    moonwalk: t => { const h = q => blend('flat', 'loose', .5 + .5 * sin(t * 5.7 + q)); return [h(0), h(PI)]; },
    /* stiff, one step at a time */
    robot: t => { const i = floor(t / .5); return [['flat', 'claw', 'flat', 'fist'][i % 4], ['claw', 'flat', 'fist', 'flat'][i % 4]]; },
    disco: t => ['loose', blend('point', 'fist', .5 - .5 * cos(t / .5 * PI))],
    /* the left hand walks over the frets, the right one strums */
    guitar: t => [[0, 1, 2, 3].map(i => .42 + .3 * sin(t * 9 + i * 1.9)).concat(.3, .2, 0), blend('pinch', 'claw', .35 + .35 * sin(t * 13))],
    worm: () => ['flat', 'flat'], dab: t => { const h = blend('rest', 'flat', ease(.1, .3, t)); return [h, h]; }, wave: t => ['rest', [0, 1, 2, 3].map(i => .1 + .1 * sin(t * 11 - i * .7)).concat(.8, 0, .15)], clap: () => ['flat', 'flat'],
    flip: t => { const h = t > .3 && t < 1 ? 'fist' : t > 1 ? 'open' : 'loose'; return [h, h]; }, laugh: () => ['point', 'grab'], salute: () => ['fist', 'flat'], bow: () => ['open', 'flat']
  };
  /* k: 0 stands still, 1 is the pose */
  function rig(p) {
    const hip = HIP + p.y;
    return { hip, Up: T(p.x, hip, p.z, 1, 1, 1, p.turn, p.lean, p.roll), arms: [Body.arm(1, p.lx, p.ly, p.lz), Body.arm(-1, p.rx, p.ry, p.rz)], legs: [Body.leg(1, p.x, hip, p.z, p.ax, p.ay, p.az, p.af), Body.leg(-1, p.x, hip, p.z, p.bx, p.by, p.bz, p.bf)] };
  }
  function body(x, y, z, ang, c, hat, tm, pose, k = 1, id = null) { /* id: whose cape it is */
    const p = mix(pose, k), r = rig(p), S = .92;
    let B = T(x, y + p.py * S, z, S, S, S, ang); if (p.spin) B = Mat.mul(Mat.mul(B, T(0, .75, 0, 1, 1, 1, 0, p.spin)), T(0, -.75, 0));
    if (!Hub.near(x, z, 40)) return void drawChar(x, y, z, ang, c, hat, tm, { far: true, cheer: p.ry > .5 }, S);
    r.wind = .2; r.id = id; r.fingers = [pose.fl, pose.fr].map((g, i) => k > .3 && g || alive(Fingers.get('rest'), tm + i * 3)); if (id && id.hd && !id.fx && SKINS[id.hd.s]) r.item = SKINS[id.hd.s][0]; const U = Body.draw(B, r, c, hat, tm); drawHead(Mat.mul(U, T(0, Body.HEAD, 0, 1, 1, 1, p.ht, p.hx, p.hr)), c, hat, tm, { cheer: p.face > .5 }); return Body.grip(U, r.arms[1]);
  }

  /* ---------- the emotes: at(t in seconds) gives a pose. len: how long a move lasts, dances go on until you stop. go: walking speed while dancing ---------- */
  const both = (x, y, z) => ({ lx: x, ly: y, lz: z, rx: -x, ry: y, rz: z });
  const EMOTES = [
    { id: 'griddy', name: 'Griddy', go: 2.7, pic: 3.75, at(t) {
      const b = t / .27, i = floor(b), hop = bump(0, 1, b - i), l = i % 2 === 0, sw = cos(b * PI), g = ease(0, .8, b % 16 - 11.6) * (1 - ease(0, .5, b % 16 - 15.4)), o = { y: .07 * hop, lean: .14, turn: .16 * sw, roll: .06 * sw, hx: .04 * sw, face: g };
      /* one foot hops while the other taps its heel in front, arms swing together, then the hands go up to the eyes */
      const tap = [.13, .02, .06 + .36 * hop, -.75 * hop], jump = [.15, .1 * hop, -.06, .15 * hop], [a, c] = l ? [tap, jump] : [jump, tap]; [o.ax, o.ay, o.az, o.af] = a; [o.bx, o.by, o.bz, o.bf] = c; o.bx = -o.bx;
      o.lx = lerp(.44, .25, g); o.rx = -o.lx; o.ly = o.ry = lerp(-.06 + .14 * abs(sw), .8, g); o.lz = o.rz = lerp(.42 * sw, .58, g); return o; } },
    { id: 'floss', name: 'Floss', pic: 0, at(t) { const b = t / .3, s = cos(b * PI), f = cos(b * PI / 2 + PI / 4) > 0 ? 1 : -1, q = s * .62, z = .36 * f * min(1, abs(s) * 2.5); return { x: -s * .12, y: .02 * abs(s), roll: s * .1, hr: -s * .08, lx: q + .1, ly: -.04, lz: z, rx: q - .1, ry: -.04, rz: -z, ax: .22, bx: -.22 }; } },
    { id: 'moonwalk', name: 'Moonwalk', go: 2, back: true, pic: .35, at(t) { const b = t / .55, i = floor(b), f = b - i, slide = lerp(.26, -.24, ease(0, 1, f)), push = lerp(-.24, .26, ease(0, 1, f)), l = i % 2 === 0, s = cos(b * PI); return { lean: .16, turn: s * .12, hx: .1 + .06 * bump(0, 1, f), y: -.03, ax: .12, az: l ? slide : push, ay: l ? 0 : .02, af: l ? 0 : .65 * bump(-.5, 1.2, f), bx: -.12, bz: l ? push : slide, by: l ? .02 : 0, bf: l ? .65 * bump(-.5, 1.2, f) : 0, lx: .45, ly: 0, lz: .28 * s, rx: -.45, ry: 0, rz: -.28 * s }; } },
    { id: 'running', name: 'Running man', pic: .17, at(t) { const b = t / .38, i = floor(b), f = b - i, l = i % 2 === 0, up = bump(0, 1, f), a = { z: lerp(-.26, .24, ease(.1, 1, f)), y: .3 * up, f: .3 * up }, c = { z: lerp(.24, -.26, ease(0, .9, f)), y: 0, f: 0 }, [q, r] = l ? [a, c] : [c, a], s = cos(b * PI); return { y: .08 * up, lean: .1, az: q.z, ay: q.y, af: q.f, bz: r.z, by: r.y, bf: r.f, lx: .42, ly: .14 + .12 * s, lz: .34 * s + .1, rx: -.42, ry: .14 - .12 * s, rz: -.34 * s + .1, hx: .08 * up }; } },
    { id: 'robot', name: 'Robot', pic: .4, at(t) {
      const S = [[.5, .5, .3, -.5, -.1, .3, .5], [.5, -.1, .35, -.5, .5, .3, -.5], [.66, .36, .1, -.66, .36, .1, 0], [.62, .8, .1, -.62, -.1, .1, .35], [.62, -.1, .1, -.62, .8, .1, -.35], [.4, .3, .5, -.4, .3, .5, 0]], b = t / .5, i = floor(b), k = ease(0, .3, b - i), A = S[(i + 5) % 6], B = S[i % 6], v = A.map((a, j) => lerp(a, B[j], k)), jolt = .03 * bump(.25, .5, b - i);
      return { lx: v[0], ly: v[1] + jolt, lz: v[2], rx: v[3], ry: v[4] + jolt, rz: v[5], turn: v[6], ht: -v[6] * 1.4, y: -jolt, ax: .2, bx: -.2 }; } },
    { id: 'squat', name: 'Squat kicks', pic: .2, at(t) { const b = t / .4, i = floor(b), f = b - i, k = bump(0, 1, f), l = i % 2 === 0, kick = [.17, .16 * k, .52 * k, -.8 * k], stay = [.14, 0, -.02, 0], [q, r] = l ? [kick, stay] : [stay, kick]; return { y: -.2 + .1 * k, lean: -.1, lx: .3, ly: .3, lz: .36, rx: -.3, ry: .24, rz: .38, ax: q[0], ay: q[1], az: q[2], af: q[3], bx: -r[0], by: r[1], bz: r[2], bf: r[3], face: 1 }; } },
    { id: 'disco', name: 'Disco', pic: .1, at(t) { const b = t / .5, s = cos(b * PI), k = s * .5 + .5; return { x: -.08 * s, y: .04 * abs(s), roll: .12 * s, turn: -.25 * s, ht: .3 * s, rx: lerp(.28, -.74, k), ry: lerp(-.02, 1.02, k), rz: lerp(.4, .16, k), lx: .42, ly: .06, lz: .1, ax: .24, bx: -.24, bf: .5 * (1 - k), by: .03 * (1 - k), face: k }; } },
    { id: 'guitar', name: 'Air guitar', pic: .1, at(t) { const s = sin(t * 13), n = sin(t * 6.5), h = abs(n); return { lean: -.12 + .16 * h, y: -.02 - .05 * h, turn: -.3, hx: .35 * h, hr: .08 * n, lx: .66, ly: .34 + .06 * sin(t * 3.2), lz: .32, rx: -.16, ry: .06 + .12 * s, rz: .42, ax: .28, az: .14, bx: -.26, bz: -.12, face: 1 }; } },
    { id: 'worm', name: 'The worm', pic: 0, at(t) { const w = t * 6.5; return { spin: 1.5 + .3 * sin(w), py: -.3 + .13 * (1 + sin(w + .9)), z: .1 * sin(w + 2), lean: -.3 * sin(w + 1.4), hx: -.75 + .25 * sin(w + 1), lx: .56, ly: .42, lz: .4 + .12 * sin(w), rx: -.56, ry: .42, rz: .4 + .12 * sin(w), az: -.12 - .22 * sin(w - 1), bz: -.12 - .22 * sin(w - 1), af: .9, bf: .9 }; } },
    { id: 'dab', name: 'Dab', len: 1.7, pic: .8, at(t) { const k = ease(.1, .3, t) * (1 - ease(1.3, 1.6, t)); return { x: .05 * k, y: -.05 * k, roll: .16 * k, turn: .1 * k, hx: .5 * k, ht: -.35 * k, lx: lerp(.37, .86, k), ly: lerp(-.15, .86, k), lz: lerp(.06, .1, k), rx: lerp(-.37, .1, k), ry: lerp(-.15, .72, k), rz: lerp(.06, .6, k), ax: .17 + .1 * k, bx: -.17 - .08 * k }; } },
    { id: 'wave', name: 'Wave', len: 2.4, pic: .75, at(t) { const k = ease(0, .3, t) * (1 - ease(2, 2.3, t)), s = sin(t * 11); return { roll: .07 * k, hr: .1 * k, rx: lerp(-.37, -.74 + .16 * s, k), ry: lerp(-.15, .92, k), rz: .1, face: k }; } },
    { id: 'clap', name: 'Clap', len: 2.6, pic: .1, at(t) { const k = ease(0, .2, t) * (1 - ease(2.3, 2.6, t)), g = .09 + .22 * abs(sin(t * 10)); return { ...both(lerp(.37, g, k), lerp(-.15, .3, k), lerp(.06, .56, k)), y: .02 * abs(sin(t * 10)) * k, hx: .06 * k, face: k }; } },
    { id: 'flip', name: 'Backflip', len: 1.5, pic: .55, at(t) { const c = bump(0, .34, t) + bump(1.02, 1.4, t) * .8, a = clamp((t - .32) / .7, 0, 1), u = bump(0, 1, a); return { y: -.17 * c, lean: .2 * c, spin: -TAU * (a * a * (3 - 2 * a)), py: 1.55 * u, ...both(lerp(.5, .56, u), lerp(-.1 - .1 * c, .55, ease(.25, .4, t) * (1 - ease(.8, 1.1, t))), lerp(.06, .25, u) - .25 * c), ay: .2 * u, by: .2 * u, az: .12 * u, bz: .12 * u, face: ease(1, 1.1, t) }; } },
    { id: 'laugh', name: 'Laugh', len: 2.6, pic: 1, at(t) { const k = ease(0, .3, t) * (1 - ease(2.2, 2.5, t)), s = abs(sin(t * 12)); return { lean: k * (.3 + .06 * s), hx: -.3 * k + .1 * s * k, y: -.05 * k + .02 * s * k, rx: lerp(-.37, -.12, k), ry: lerp(-.15, .1, k), rz: lerp(.06, .4, k), lx: lerp(.37, .72, k), ly: lerp(-.15, .1, k), lz: lerp(.06, .5, k), face: k }; } },
    { id: 'salute', name: 'Salute', len: 2, pic: 1, at(t) { const k = ease(.1, .3, t) * (1 - ease(1.6, 1.85, t)); return { lean: -.04 * k, hx: -.06, lx: lerp(.37, .42, k), ly: -.12, lz: 0, rx: lerp(-.37, -.56, k), ry: lerp(-.15, .9, k), rz: lerp(.06, .46, k), ax: .17 - .05 * k, bx: -.17 + .05 * k }; } },
    { id: 'bow', name: 'Bow', len: 2.2, pic: 1, at(t) { const k = ease(.1, .6, t) * (1 - ease(1.4, 2, t)); return { lean: .75 * k, z: -.1 * k, hx: .25 * k, rx: lerp(-.37, .12, k), ry: lerp(-.15, .12, k), rz: lerp(.06, .4, k), lx: lerp(.37, .82, k), ly: lerp(-.15, .3, k), lz: lerp(.06, -.2, k), bz: -.2 * k }; } }
  ];
  const at = (e, t) => { const p = e.at(t), f = FINGERS[e.id]; if (f) [p.fl, p.fr] = f(t); return p; };
  const BY = new Map(EMOTES.map(e => [e.id, e])), sec = () => performance.now() / 1000;
  const valid = v => Array.isArray(v) && typeof v[0] === 'string' ? BY.get(v[0]) : null;

  /* when each person's current emote was first seen here. Dances use one clock, so people doing the same dance are in step */
  const began = new WeakMap(), since = (a, v) => { const k = v[0] + '/' + v[1]; let b = began.get(a); if (!b || b.k !== k) began.set(a, b = { k, t: sec() }); return sec() - b.t; };
  Hub.wear('em', {
    step(a, v) { if (valid(v)) since(a, v); }, pose: (a, v) => valid(v) ? { hide: true } : null,
    draw(a, v, tm) { const e = valid(v); if (!e) return; const t = since(a, v), still = calm.matches, k = still ? 1 : min(1, t / .18, e.len ? max(0, e.len - t) / .18 : 1); const hand = body(a.x, a.y, a.z, a.ang, a.c, a.h, tm, at(e, still ? e.pic : e.len ? min(t, e.len) : tm), k, a); if (!a.fx && (a === Hub.me || Hub.near(a.x, a.z, 40))) Hub.carry(a, hand); }
  });

  /* ---------- doing one ---------- */
  let count = floor(Math.random() * 1e6), mode = null;
  const redraw = () => { if (Show.on) Show.ui(true); };
  function stand(me, dt) { const g = Hub.ground(me.x, me.z, max(me.y, 0)); me.y = max(g, me.y - dt * 9); me.vy = 0; me.on = true; }
  function start(id) {
    const e = BY.get(id), me = Hub.me; if (!e || !me) return; if (Hub.mode && Hub.mode !== mode) return toast('Finish what you are doing first'); if (!me.on) return toast('Land first, then emote'); Hub.sheet(null); cancel();
    let t = 0, free = false, m; const again = !!Hub.mode, dir = me.ang; m = mode = Hub.take({
      id: 'emote', exit: 'Stop', get buttons() { const b = [{ id: 'emotes', label: 'Emotes', key: 'KeyG', big: false, press: menu }]; if (offer) b.unshift({ id: 'dap', label: dapLabel, key: 'KeyH', press: dapPress }); return b; },
      key(code, down) { const q = down && digit(code); if (q) { start(q.id); return true; } },
      move(p, input, dt) {
        t += dt; const l = hypot(input.x, input.z); if (l < .1) free = true; if (input.jump || e.len && t > e.len || !e.go && l > .3 && (free || t > .4)) return Hub.release(m);
        const f = min(1, dt * 10), yaw = Hub.view.yaw, fx = sin(yaw), fz = cos(yaw), go = e.go && l > .15 ? e.go : 0, X = -fz * input.x - fx * input.z, Z = fx * input.x - fz * input.z;
        p.vx += (X * go - p.vx) * f; p.vz += (Z * go - p.vz) * f; if (go) { const d = atan2(X, Z) + (e.back ? PI : 0) - p.ang; p.ang += atan2(sin(d), cos(d)) * f; } else if (hypot(p.vx, p.vz) < .05) p.vx = p.vz = 0;
        if (p.vx || p.vz) { p.x += p.vx * dt; p.z += p.vz * dt; Hub.collide(p); } stand(p, dt);
      },
      leave() { if (mode === m) mode = null; Hub.share('em', null); if (Hub.me) Hub.me.vx = Hub.me.vz = 0; }
    });
    me.vx = me.vz = 0; me.ang = again ? dir : Hub.view.yaw + PI; /* face the camera, so you see yourself */
    Hub.share('em', [e.id, ++count]); redraw();
  }

  /* ---------- the menu ---------- */
  const digit = c => { const n = /^Digit(\d)$/.exec(c); return n && !document.body.classList.contains('reacting') ? EMOTES[(+n[1] + 9) % 10] : null; };
  /* a small figure in the emote's own pose, seen from the front and a little to the side */
  function icon(e) {
    const p = mix(e.at(e.pic), 1), r = rig(p); let M = T(0, p.py > .5 ? 0 : p.py, 0, 1, 1, 1, -.5); if (p.spin) M = Mat.mul(Mat.mul(M, T(0, .75, 0, 1, 1, 1, 0, p.spin)), T(0, -.75, 0)); const U = Mat.mul(M, r.Up);
    const at = (m, q) => [32 + 27 * (m[0] * q[0] + m[4] * q[1] + m[8] * q[2] + m[12]), 64 - 27 * (m[1] * q[0] + m[5] * q[1] + m[9] * q[2] + m[13])], line = (m, l) => 'M' + l.map(q => at(m, q).map(v => v.toFixed(1)).join(' ')).join('L'), h = at(U, [0, Body.HEAD, 0]), tilt = atan2(U[1], U[0]) * -57.3;
    return `<svg viewBox="8 8 50 58" aria-hidden="true"><path d="${r.arms.map(a => line(U, a)).join('')}${r.legs.map(a => line(M, a.slice(0, 3))).join('')}${line(U, [[0, 0, 0], [0, .36, 0]])}"/><rect x="-11" y="-10" width="22" height="20" rx="4" transform="translate(${h[0].toFixed(1)} ${h[1].toFixed(1)}) rotate(${tilt.toFixed(0)})"/></svg>`;
  }
  const icons = {}, list = l => `<div class="emotes">${l.map(e => { const i = EMOTES.indexOf(e); return `<button data-hub="${e.id}">${icons[e.id] || (icons[e.id] = icon(e))}<span>${touch || i > 9 ? '' : `<i>${(i + 1) % 10}</i> `}${e.name}</span></button>`; }).join('')}</div>`;
  function menu() {
    if (mode) Hub.release(mode); if (Hub._.live.sheet && Hub._.live.sheet.title === 'Emotes') return Hub.sheet(null); if (Hub.mode) return;
    Hub.sheet('Emotes', () => `<h3>Dances</h3>${list(EMOTES.filter(e => !e.len))}<h3>Moves</h3>${list(EMOTES.filter(e => e.len))}<p class="fine">Dances go on until you stop. You can walk around while doing the Griddy and the Moonwalk. To dap someone up, stand next to them${touch ? '' : ' and press H'}. Then you both ${touch ? 'tap' : 'press H'} when the rings meet: the closer you both are, the better the dap up.</p>`, start);
  }
  Hub.button({ id: 'emotes', label: 'Emotes', key: 'KeyG', press: menu });
  EMOTES.slice(0, 10).forEach((e, i) => Hub.button({ id: 'em-' + e.id, label: '', key: 'Digit' + (i + 1) % 10, show: () => !document.body.classList.contains('reacting'), press: () => start(e.id) }));

  /* ---------- the dap up ---------- */
  const REACH = 4, LENS = [2.1, 2.4, 2.8, 3.8], GAP = .8, WAIT = 12, BUSY = ['sit', 'ride', 'sofa', 'bb', 'ar'];
  let ask = null, offer = null, near = null, joined = null, shown = '', told = 0; const pairs = new Map(); /* number: { t: when both were first seen ready, r: when both results were in, tier, ms: [side 0, side 1], did: effects played } */
  const dapOf = a => a && a.sh && Array.isArray(a.sh.dap) ? a.sh.dap : null, nick = a => String(a.n || 'Someone').slice(0, 14), gone = a => !a || !Hub.people.includes(a);
  const dist = a => hypot(a.x - Hub.me.x, a.z - Hub.me.z) + (abs(a.y - Hub.me.y) > 1 ? 99 : 0);
  const others = () => Hub.people.filter(a => a !== Hub.me);
  const agreed = v => Array.isArray(v) && v[0] === 'ok' && typeof v[1] === 'string' && Number.isInteger(v[2]) && [v[3], v[4], v[5]].every(Number.isFinite) && (v[6] === 0 || v[6] === 1);
  const spotOf = (v, side) => { const s = side ? 1 : -1; return [v[3] + sin(v[5]) * GAP * s, v[4] + cos(v[5]) * GAP * s, v[5] + (side ? PI : 0)]; };
  /* where someone in a dap stands and how far it has got, or null when what they share makes no sense */
  function dapState(a, v) {
    if (!agreed(v)) return null; const p = spotOf(v, v[6]); if (hypot(p[0] - a.x, p[1] - a.z) > 8) return null; const id = a === Hub.me ? Hub.id : a.id, o = Hub.people.find(q => (q === Hub.me ? Hub.id : q.id) === v[1]), w = o && (o === Hub.me ? joined && joined.v : dapOf(o));
    const ready = agreed(w) && w[1] === id && w[2] === v[2] && w[6] !== v[6]; if (ready && !pairs.has(v[2])) { pairs.set(v[2], { t: sec(), r: 0, tier: 0, ms: [], did: 0 }); if (pairs.size > 40) pairs.delete(pairs.keys().next().value); }
    const q = pairs.get(v[2]); if (q && !q.r) { for (const o of ready ? [v, w] : [v]) if (DapFx.valid(o[7])) q.ms[o[6]] = o[7]; if (q.ms[0] !== undefined && q.ms[1] !== undefined) { q.r = max(sec(), q.t + DapFx.AT); q.tier = DapFx.outcome(q.ms[0], q.ms[1]); } }
    return { p, side: v[6], pair: q, t: q ? sec() - q.t : -1, u: q && q.r ? sec() - q.r : -1 };
  }
  /* side 0 and side 1 mirror each other by facing, so one pose does both. hug: how close they pull in. Even numbers end in a fist bump, odd ones in a finger snap */
  const HIT = .95;
  function dapPose(t, fist) {
    const up = ease(.35, .7, t) * (1 - ease(.78, HIT, t)), on = ease(.78, HIT, t), hug = ease(1.25, 1.5, t) * (1 - ease(2.05, 2.3, t)), off = ease(2.75, 3.05, t), shake = bump(HIT, 1.25, t) * .1, pat = hug * .09 * sin(t * 22), last = fist ? bump(2.3, 2.8, t) : 0, pull = fist ? bump(2.2, 2.45, t) * .3 : 0;
    /* the right hand winds up beside the head, meets theirs in the middle, stays there through the hug, and lets go */
    const mid = GAP / .92, hz = mid - .3 * hug - (fist ? 0 : bump(2.35, 2.75, t) * .35), o = { z: .3 * hug, turn: -.3 * up + .14 * on * (1 - off) + .2 * hug, lean: .1 * on * (1 - off), roll: -.12 * hug, hx: -.05 + .12 * shake * 10 * .3, hr: .1 * hug, face: on, bz: .1 * on * (1 - off), az: -.08 * on * (1 - off) };
    o.hand = on * (1 - off); o.hz = hz - pull; o.hy = 1 + shake - .1 * hug + .02 * last; o.rx = lerp(-.37, -.7, up); o.ry = lerp(-.15, .72, up); o.rz = lerp(.06, -.05, up);
    /* an open hand closes round theirs, and ends in a fist or a snap */
    o.fr = t < .8 ? 'open' : t < 2.25 ? 'clasp' : fist ? 'fist' : t < 2.55 ? 'snap' : 'point'; o.fl = hug > .1 ? 'flat' : 'loose';
    o.lx = lerp(.5, .5, hug); o.ly = lerp(-.1, .3 + pat, hug); o.lz = lerp(.06, .92, hug); return o;
  }
  /* the other endings. u: seconds since both results were in. HITS: when the hands meet, for each tier */
  const HITS = [[], [HIT - .74, 1.8], [.22, 1.62], [1]], mid = GAP / .92;
  /* nobody's hands meet: both swing past, stumble, and scratch their heads */
  function dapMiss(u) {
    const go = ease(0, .22, u), past = ease(.12, .34, u) * (1 - ease(.6, .95, u)), oops = ease(.8, 1.1, u) * (1 - ease(1.75, 2, u)), s = sin(u * 16) * oops;
    return { fl: oops ? 'limp' : 'open', fr: oops > .3 ? Fingers.get('claw').map((v, i) => i < 4 ? v + .2 * sin(u * 16 + i) : v) : 'open', turn: lerp(-.3, .75 * past, go), lean: .5 * past, z: .16 * past, y: -.05 * past, hx: .1 * past + .22 * oops, ht: -.3 * oops, bz: .3 * past, ay: .12 * past, az: -.2 * past, rx: lerp(lerp(-.7, -.05, go), -.3 + .05 * s, oops), ry: lerp(lerp(.72, .1 * past, go), .95, oops), rz: lerp(lerp(-.05, .8 * past, go), .14, oops), lx: .5, ly: -.1 + .4 * past, lz: -.3 * past };
  }
  /* crisp: a hard slap and a held grip, shoulders in, a full spin each, and a high clap to finish */
  function dapCrisp(u) {
    const a = ease(.08, .22, u) * (1 - ease(.82, .95, u)), b = ease(1.46, 1.62, u) * (1 - ease(2.35, 2.6, u)), hug = ease(.42, .56, u) * (1 - ease(.7, .85, u)), sp = clamp((u - .9) / .56, 0, 1), up = bump(.9, 1.46, u), ring = u > .22 && u < .42 ? .05 * sin(u * 120) : u > 1.62 && u < 1.8 ? .05 * sin(u * 120) : 0, wind = 1 - ease(0, .08, u) * .4;
    return { fl: hug > .1 ? 'flat' : 'loose', fr: u < .15 ? 'open' : u < .9 ? 'clasp' : u < 1.46 ? 'fist' : u < 1.6 ? 'open' : 'clasp', yaw: TAU * sp * sp * (3 - 2 * sp), py: .3 * up, y: -.08 * a - .1 * bump(1.4, 1.7, u), z: .12 * a + .26 * hug + .16 * b, turn: -.35 * wind * (1 - a) * (1 - b) + .2 * a + .2 * b, lean: .14 * a + .06 * b, roll: -.1 * hug, hx: -.1 * b, face: u > .22 ? 1 : 0, bz: .14 * max(a, b), az: -.14 * max(a, b), ay: .14 * up, by: .14 * up,
      hand: max(a, b), hz: mid - .2 * hug, hy: (u < 1.2 ? 1.02 : 1.36) + ring, rx: lerp(-.7, -.3, up), ry: lerp(.72, .3, up), rz: lerp(-.05, .3, up), lx: lerp(.5, .3, up), ly: lerp(-.1, .3, max(up, hug)), lz: lerp(.06, .85, hug) };
  }
  /* legendary: both sink back and gather power, then the hands crash together and hold while the ground breaks */
  function dapLegend(u) {
    const c = ease(0, .35, u) * (1 - ease(.86, 1, u)), on = ease(.88, 1, u) * (1 - ease(3.3, 3.55, u)), hold = ease(1, 1.12, u) * (1 - ease(2.5, 2.8, u)), hug = ease(2.6, 2.8, u) * (1 - ease(3.1, 3.3, u)), jit = sin(u * 90) * (.02 * c + .035 * hold * max(0, 1 - (u - 1) / 1.1));
    return { fl: c > .1 ? Fingers.get('claw').map((v, i) => i < 4 ? v + .12 * sin(u * 70 + i * 2) : v) : 'fist', fr: u < .92 ? Fingers.get('claw').map((v, i) => i < 4 ? v + .12 * sin(u * 80 + i * 2) : v) : 'clasp', z: -.4 * c + .14 * on + .2 * hug, y: -.2 * c - .13 * hold, turn: -.75 * c + .24 * on, lean: .3 * c + .16 * hold, roll: -.1 * hug, hx: .1 * c - .12 * hold, ht: .5 * c, face: u > 1 ? 1 : 0, az: -.1 * c + .22 * hold, bz: -.55 * c - .3 * hold, ax: .17 + .12 * max(c, hold), bx: -.17 - .12 * max(c, hold),
      hand: on, hz: mid - .22 * hug, hy: 1.08 + jit, rx: lerp(-.7, -.52, c), ry: lerp(.72, .02 + jit, c), rz: lerp(-.05, -.5, c), lx: lerp(.5, .3, max(c, hug)), ly: lerp(-.1, .3, max(c, hug)) + .15 * hold, lz: lerp(.06, .5, c) + .7 * hug - .2 * hold };
  }
  /* hands stay up until both results are in, moving with the beeps */
  const dapWait = t => { const o = dapPose(min(t, .72), false), b = DapFx.BEATS.reduce((m, q) => max(m, bump(q - .04, q + .26, t)), 0); o.y = -.07 * b; o.lean = .06 * b; return o; };
  const dapNow = (d, v) => d.u < 0 ? dapWait(max(0, d.t)) : [dapMiss, u => dapPose(u + .74, v[2] % 2 === 0), dapCrisp, dapLegend][d.pair.tier](d.u);
  const STILLS = [1.2, .36, 1.8, 1.6]; /* the moment shown with reduced motion */
  /* put the right hand on a point in the space of the feet, so that both hands truly meet whatever the shoulders do */
  function reach(o) { if (!o.hand) return o; const c = cos(o.turn), s = sin(o.turn), cl = cos(o.lean), sl = sin(o.lean), cr = cos(o.roll), sr = sin(o.roll), X = 0, Y = o.hy - HIP, Z = o.hz - (o.z || 0), a = X * c - Z * s, b = X * s + Z * c, y = Y * cl - b * sl, z = Y * sl + b * cl, x = a * cr + y * sr, w = -a * sr + y * cr; o.rx = lerp(o.rx, x, o.hand); o.ry = lerp(o.ry, w, o.hand); o.rz = lerp(o.rz, z, o.hand); return o; }
  Hub.wear('dap', {
    pose(a, v) { if (agreed(v)) return dapState(a, v) ? { hide: true } : null; return asking(a, v) ? { hide: true } : null; },
    draw(a, v, tm) {
      if (!agreed(v)) { if (asking(a, v)) { body(a.x, a.y, a.z, a.ang, a.c, a.h, tm, { rx: -.26, ry: .4 + .04 * sin(tm * 5), rz: .62, turn: .12, face: 1, fr: 'open' }, 1, a); const to = v[1] === Hub.id; if (to && !Hub.mode || to && mode) Hub.say(nick(a) + ' wants to dap you up', a.x, a.y + 2.65, a.z, Gfx.w < 700 ? 13 : 16, UI.go); } return; }
      const d = dapState(a, v); if (!d) return; const len = d.u < 0 ? 99 : LENS[d.pair.tier]; if (d.u > len + 1) return body(a.x, a.y, a.z, a.ang, a.c, a.h, tm, {}, 0, a);
      const k = ease(0, .35, d.t), q = d.p[2] - a.ang, still = calm.matches ? d.u < 0 ? { pair: d.pair, t: .72, u: -1 } : { pair: d.pair, u: STILLS[d.pair.tier] } : d, pose = reach(dapNow(still, v)), x = lerp(a.x, d.p[0], k), z = lerp(a.z, d.p[1], k);
      body(x, a.y, z, a.ang + atan2(sin(q), cos(q)) * k + (pose.yaw || 0), a.c, a.h, tm, pose, min(1, max(0, d.t) / .3, max(0, len - d.u) / .2), a); if (d.u < 0 || calm.matches) return;
      /* power gathers around both before the biggest one, and a spin leaves a golden trail */
      if (d.pair.tier === 3 && d.u < 1.9) { const c = COLORS[a.c][1], g = ease(0, .8, d.u) * (1 - ease(1.2, 1.9, d.u)), w = 1 + .14 * sin(d.t * 47 + d.side); Gfx.glow('ball', T(x, a.y + .9, z, 2.1 * w, 3 * w, 2.1 * w), c, .4 * g); Gfx.glow('cone', T(x, a.y + 1.7, z, 1.9 * w, 3.6 * w, 1.9 * w), c, .4 * g); for (let i = 0; i < 9; i++) { const f = (d.t * 1.5 + i / 9) % 1, r = .5 + i % 3 * .22; Gfx.draw('box', T(x + sin(i * 2.4) * r, a.y + f * 2.8, z + cos(i * 2.4) * r, .06, .3, .06), c, 1); } }
      if (d.pair.tier === 2 && d.u > .9 && d.u < 1.6) for (let i = 0; i < 2; i++) Gfx.glow('ring', T(x, a.y + .6 + i * .55, z, 1.7, 1, 1.7, 0, .15, .1), '#ffd257', .8 * bump(.9, 1.6, d.u));
    },
    step(a, v) {
      const d = dapState(a, v); if (!d || !d.pair) return; const X = v[3], Z = v[4], Y = a.y + .95, near = hypot(X - Hub.me.x, Z - Hub.me.z), q = d.pair; if (d.u < 0) return;
      const tier = q.tier, n = tier ? HITS[tier].filter(h => d.u >= h).length : 1; if (n <= q.did) return; q.did = n; q.hit = sec(); const loud = near < 18, own = joined && joined.v[2] === v[2], late = d.u - HITS[tier][n - 1] > .6; if (late) return; /* came into view after it happened */
      if (!tier) { if (loud) { Snd.tone(300, .3, 'triangle', .6, 150); Snd.tone(220, .4, 'triangle', .6, 90, .22); } if (own) redraw(); return; }
      const cols = tier === 3 ? ['#ff8a2e', '#fff0c8'] : tier === 2 ? ['#ffd257', '#ffffff', '#fff3b0'] : ['#ffffff', SUN, COLORS[a.c][1]]; if (!calm.matches) Bits.burst(X, Y, Z, [0, 14, n > 1 ? 40 : 26, 60][tier], cols, [0, 4, 6, 10][tier]); if (own) { buzz(40); redraw(); }
      if (tier === 3) DapFx.quake(X, a.y, Z, v[5], cols); else if (loud) { Snd.hit(); if (tier === 2) { Snd.tone(1900, .07, 'square', .7, 500); Snd.puff(.7); if (n > 1) Snd.land(4); } }
    }
  });
  /* the outcome over the pair, for everyone close by, and the flash of the hit */
  Hub.world({ words() {
    const done = new Set(); for (const { a, v } of Hub.peers('dap')) { if (!agreed(v) || done.has(v[2])) continue; const q = pairs.get(v[2]); if (!q || !q.r || !Hub.near(v[3], v[4], 32)) continue; done.add(v[2]); const u = sec() - q.r, first = HITS[q.tier][0] || .3, own = joined && joined.v[2] === v[2]; if (own || !Hub.mode) DapFx.title(q.tier, v[3], a.y + 3, v[4], u - first); if (own && q.tier === 2 && u > .22) DapFx.lines(v[3], a.y + 1, v[4], .8 - (u - .22) * 2, '#fff3b0'); }
  } });
  /* the hand goes out while the one who asks stands still */
  const asking = (a, v) => Array.isArray(v) && v[0] === 'ask' && a.on !== false && hypot(a.vx || 0, a.vz || 0) < .3 && !(a.sh && BUSY.concat('em').some(k => k in a.sh));

  function cancel() { if (ask) { ask = null; Hub.share('dap', null); } }
  function dapPress() {
    if (offer) return accept(offer); if (ask) { cancel(); return redraw(); } if (!near || Hub.mode) return; const a = near;
    ask = { a, n: 1 + floor(Math.random() * 1e9), t: sec() }; Hub.me.ang = atan2(a.x - Hub.me.x, a.z - Hub.me.z); Hub.share('dap', ['ask', a.id, ask.n]); toast('You offered ' + nick(a) + ' a dap up'); redraw();
  }
  /* the one who accepts picks the spot: between the two, turned so that nobody ends up in a wall */
  function accept(o) {
    const a = o.a, me = Hub.me; if (gone(a) || !me.on || Hub.mode && Hub.mode !== mode) return; const x = (a.x + me.x) / 2, z = (a.z + me.z) / 2, dir = atan2(me.x - a.x, me.z - a.z);
    const clear = r => [0, 1].every(s => { const p = spotOf([0, 0, 0, x, z, r], s), q = { x: p[0], y: me.y, z: p[1] }; return !Hub.collide(q) && abs(Hub.ground(p[0], p[1], me.y) - me.y) < .5; }), r = [0, .5, -.5, 1, -1, PI / 2].map(d => dir + d).find(clear);
    if (r === undefined) return toast('No room for a dap up here. Move to open ground.'); cancel(); offer = null; join(a, ['ok', a.id, o.n, +x.toFixed(2), +z.toFixed(2), +r.toFixed(3), 1]);
  }
  function join(a, v) {
    v = v.slice(0, 7); let t = 0, m, eye = null, mine = null; const pair = () => pairs.get(v[2]), left = () => pair() ? DapFx.AT - (sec() - pair().t) : 9; let beeps = 0;
    /* only the first press counts, and one long before the time is left out, so a double tap on the offer does no harm */
    function hit() { const l = left(); if (mine !== null || l > DapFx.OPEN) return; score(clamp(Math.round(-l * 1000), -DapFx.MISSED, DapFx.MISSED)); }
    function score(ms) { mine = ms; v = joined.v = [...v, ms]; Hub.share('dap', v); if (abs(ms) < DapFx.MISSED) { [Snd.out, Snd.tick, Snd.beep, () => Snd.beep(1)][DapFx.grade(ms)](); buzz(20); } redraw(); }
    const other = q => q.ms[1 - v[6]], title = s => s[0].toUpperCase() + s.slice(1); const p = spotOf(v, v[6]), from = [...Gfx.cam.eye], look = [...Gfx.cam.at], me = Hub.me, y = me.y, X = v[3], Z = v[4];
    /* watch from the side, whichever is nearer and not behind a wall */
    const sides = [1, -1].map(s => [X + cos(v[5]) * 4 * s, y + 2, Z - sin(v[5]) * 4 * s]).sort((b, c) => hypot(b[0] - from[0], b[2] - from[2]) - hypot(c[0] - from[0], c[2] - from[2])); eye = sides.find(e => Hub.sight([X, y + 1.4, Z], e) === 1) || null; if (!eye) { const e = sides[0], k = max(.45, Hub.sight([X, y + 1.4, Z], e)); eye = [lerp(X, e[0], k), e[1], lerp(Z, e[2], k)]; }
    m = Hub.take({
      id: 'dap', noExit: true, noStick: true, left, hit, get buttons() { return mine === null ? [{ id: 'dapnow', label: 'Dap' + (touch ? '' : ' (H)'), key: 'KeyH', press: hit }] : []; },
      key(code, down, e) { if (code !== 'Space') return false; if (down && !(e && e.repeat)) hit(); return true; }, pointer(kind) { if (kind === 'down') hit(); return true; },
      hud: () => { const q = pair(); return '<span class="dapup">' + (mine === null ? (touch ? 'Tap' : 'Press H') + ' when the rings meet' : q && q.r ? 'You: ' + DapFx.tell(mine) + '<br>' + esc(nick(a)) + ': ' + DapFx.tell(other(q)) : title(DapFx.tell(mine)) + '. Waiting for ' + esc(nick(a))) + '</span>'; },
      move(q, input, dt) { t += dt; const f = min(1, dt * 9), d = p[2] - q.ang; q.x += (p[0] - q.x) * f; q.z += (p[1] - q.z) * f; q.ang += atan2(sin(d), cos(d)) * f; q.vx = q.vz = 0; stand(q, dt); 
        const s = pair(), l = left(); if (!s) { if (t > 4) { toast(nick(a) + ' walked off'); Hub.release(m); } return; } if (s.r) { if (sec() - s.r > LENS[s.tier]) Hub.release(m); return; }
        while (beeps < DapFx.BEATS.length && DapFx.AT - l >= DapFx.BEATS[beeps]) { beeps++; Snd.tone(620, .07, 'square', .4); }
        if (mine === null && l < -DapFx.LATE) score(DapFx.MISSED); if (gone(a) || l < -3) { toast(nick(a) + ' walked off'); Hub.release(m); }
      },
      aim() {
        const k = calm.matches ? 1 : ease(0, .6, t), s = pair(), u = s && s.r && !calm.matches ? sec() - s.r : -1, at = [X, y + 1.1, Z]; let e = eye;
        /* the biggest one: creep in low while they gather power, then thrown back by the blast. The crisp one gets a short push in */
        if (u >= 0 && s.tier === 3) { const c = ease(0, .95, u) * .42, b = ease(1, 1.3, u) * (1 - ease(2.7, 3.7, u)); e = eye.map((q, i) => lerp(q, at[i], c * (1 - ease(1, 1.15, u)))); e[1] -= .7 * ease(0, .9, u) * (1 - ease(1, 1.2, u)); if (b) { const w = [lerp(X, eye[0], 2.1), y + 3.6, lerp(Z, eye[2], 2.1)], g = Hub.sight(eye, w); e = eye.map((q, i) => lerp(q, w[i], b * g)); } Gfx.cam.dim = 1 - .45 * ease(0, .8, u) * (1 - ease(.98, 1.02, u)); }
        else if (u >= 0 && s.tier === 2) { const c = .22 * ease(.15, .24, u) * (1 - ease(.5, .9, u)) + .22 * ease(1.55, 1.64, u) * (1 - ease(2, 2.5, u)); e = eye.map((q, i) => lerp(q, at[i], c)); }
        Gfx.cam.eye = from.map((b, i) => lerp(b, e[i], k)); Gfx.cam.at = look.map((b, i) => lerp(b, at[i], k));
      },
      words() { const s = pair(); if (!s) return; if (!s.r) return DapFx.cue(X, y + 1.05, Z, left(), mine); if (s.tier === 3) { const u = sec() - s.r; DapFx.lines(X, y + 1, Z, u < 1 ? u : 1.5 - u, '#ffffff'); DapFx.flash(u - 1); } },
      leave() { joined = null; Hub.share('dap', null); }
    });
    joined = { m, v }; Hub.share('dap', v); redraw();
  }
  const dapLabel = () => offer ? 'Dap back ' + nick(offer.a) + (touch ? '' : ' (H)') : ask ? 'Take back dap' : near ? 'Dap up ' + nick(near) + (touch ? '' : ' (H)') : 'Dap up';
  Hub.button({ id: 'dap', label: dapLabel, key: 'KeyH', press: dapPress, show: () => !!(offer || ask || near) });
  Hub.onLeave(() => { ask = offer = near = joined = null; shown = ''; });
  Hub.section('stage', { step() {
    const me = Hub.me, l = others(), free = !Hub.mode || Hub.mode === mode;
    if (ask) {
      const a = ask.a, v = dapOf(a); if (gone(a) || Hub.mode || sec() - ask.t > WAIT || dist(a) > REACH * 2) { if (!gone(a) && !Hub.mode) toast(nick(a) + ' did not dap back'); cancel(); }
      else if (agreed(v) && v[1] === Hub.id && v[2] === ask.n && v[6] === 1 && hypot(v[3] - me.x, v[4] - me.z) < 8 && abs(v[3]) < Hub.SIZE && abs(v[4]) < Hub.SIZE) { ask = null; join(a, ['ok', a.id, v[2], v[3], v[4], v[5], 0]); return; }
      /* both asked each other: one of the two accepts */
      else if (v && v[0] === 'ask' && v[1] === Hub.id && Number.isInteger(v[2]) && Hub.id < a.id) { accept({ a, n: v[2] }); return; }
    }
    let best = null, bd = REACH; near = null; for (const a of l) { const d = dist(a), v = dapOf(a); if (free && !joined && v && v[0] === 'ask' && v[1] === Hub.id && Number.isInteger(v[2]) && d < REACH * 2) best = { a, n: v[2] }; if (d < bd && !v && !(a.sh && BUSY.some(k => k in a.sh))) { bd = d; near = a; } }
    offer = best; if (Hub.mode) near = null;
    const s = (offer ? offer.n : '') + '/' + !!ask + '/' + (near ? near.id : ''); if (s !== shown) { const fresh = offer && !shown.startsWith(offer.n + '/'); shown = s; if (fresh && sec() - told > 3) { told = sec(); Snd.beep(); buzz(30); toast(nick(offer.a) + ' wants to dap you up' + (touch ? '' : '. Press H')); } redraw(); }
  } });
})();
