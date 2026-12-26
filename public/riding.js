/* Crate Clash riding: getting on a ride, moving it and drawing it with its rider, for the central hub. Load after items.js, before rides.js.
   A person `a` is { x, y, z, ang, vx, vy, vz, on, c, h } as in showroom.js, plus rd: the key of the ride they are on, or ''.
     Riding.mount(me)            gets on the ride picked in the inventory, or off again. Returns the key, '' when off, null when they own none in use
     Riding.step(me, dt, inp, w) moves it instead of walking. inp: { x, z } like DIR in main.js (z -1 is forward, pulling back brakes and then reverses), yaw of the camera, jump and down (held), boost.
                                 w: { ground(x, z, y) => floor height, wall(me, r) keeps me out of solid things and says if it touched one, top: highest flight }
     Riding.paint(a, tm, dt)     draws the ride and its rider. Call it in place of drawChar while a.rd is set
     Riding.cam(a)               { dist, up, r }: extra camera distance and height, and the size of the ride for collisions
   Send only a.rd to others (with position, angle and speed as now) and run Riding.clean on what comes in. The wheels, legs and lean are worked out on each screen.
   A ride type sets ride: { back: top speed in reverse, about 0.45 of speed if left out, speed, accel, turn, grip, hop, fly, r, cam: [dist, up], seat: [x, y, z, size, turn, tilt] or null for a hidden driver, drive: 1 with the legs under a dashboard, lean } in Items.type.
   Its draw gets st: { v speed (negative in reverse), back 1 while reversing, dist travelled, steer -1..1, air, boost, brake, climb, photo } */
'use strict';
const Riding = (() => {
  const base = { speed: 9, accel: 2.5, turn: 3, grip: 8, hop: 0, fly: 0, r: .8, cam: [2, .3], seat: null, lean: 0 }, state = new WeakMap(), diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const clean = key => { const d = typeof key === 'string' ? Items.of(key) : null; return d && d.group === 'ride' ? key : ''; };
  const spec = a => { const d = a && a.rd ? Items.of(a.rd) : null; return d ? { ...base, ...Items.types[d.type].ride, ...d.ride } : null; };
  function mount(me) { if (me.rd) return me.rd = ''; const it = Items.active('ride'); if (!it) return null; me.rd = it.key; return it.key; }
  function step(me, dt, inp, w) {
    const s = spec(me); if (!s) return false; const l = Math.hypot(inp.x, inp.z), k = l > 1 ? 1 / l : 1, fx = Math.sin(inp.yaw), fz = Math.cos(inp.yaw), dx = (-fz * inp.x - fx * inp.z) * k, dz = (fx * inp.x - fz * inp.z) * k, sn = Math.sin(me.ang), cs = Math.cos(me.ang), fwd = me.vx * sn + me.vz * cs;
    /* pulling back brakes, then reverses. Sideways then swings the tail that way, as in a car. The camera has no say in it */
    const back = me.rev = l > .1 && inp.z > l * (me.rev ? .25 : .5), stop = back && fwd > .4;
    let want = 0; if (back) { me.ang -= inp.x * k * s.turn * .6 * clamp(fwd / 3, -1, 1) * dt; want = stop ? 0 : -Math.min(1, l) * (s.back || clamp(s.speed * .45, 3, 7)); } else if (l > .1) { const e = diff(Math.atan2(dx, dz), me.ang), rate = s.turn * (.45 + .55 * Math.min(1, Math.abs(fwd) / 3)); me.ang += clamp(e, -rate * dt, rate * dt); want = Math.min(1, l) * s.speed * (inp.boost ? 1.45 : 1) * Math.max(.18, Math.cos(e * .6)); }
    me.brake = back ? fwd > .5 ? 1 : 0 : l < .1 && fwd > .5 || want < fwd - 2 ? 1 : 0; me.boost = inp.boost && fwd > s.speed * .7 ? 1 : 0;
    const v = stop ? Math.max(0, fwd - (8 + fwd * 1.5) * dt) : fwd + (want - fwd) * Math.min(1, dt * (l > .1 ? s.accel : 2.2)), n = Math.sin(me.ang), c = Math.cos(me.ang), side = me.vx * c - me.vz * n, hold = Math.exp(-dt * s.grip * (inp.jump && !s.hop && !s.fly ? .18 : 1)); me.vx = n * v + c * side * hold; me.vz = c * v - n * side * hold; if (Math.abs(v) < .04 && l < .1) me.vx = me.vz = 0;
    const ox = me.x, oz = me.z; me.x += me.vx * dt; me.z += me.vz * dt; if (w.wall && w.wall(me, s.r)) { me.vx = (me.x - ox) / dt; me.vz = (me.z - oz) / dt; }
    const g = w.ground(me.x, me.z, Math.max(me.y, 0));
    if (s.fly) { const up = inp.jump ? 1 : inp.down ? -1 : 0; me.vy += (up * s.fly - me.vy) * Math.min(1, dt * 3); me.y = clamp(me.y + me.vy * dt, g, Math.max(g, w.top || 14)); if (me.y <= g + .02) { me.y = g; me.vy = Math.max(0, me.vy); me.on = true; } else me.on = false; }
    else { if (s.hop && inp.jump && me.on) { me.vy = s.hop; me.on = false; } /* going up a ramp stores its rise, and running off the end of it is a jump */
      const rise = me.rise || 0; if (me.on && g < me.y - .12 && rise > 2) { me.vy = Math.min(11, rise * 1.15); me.on = false; } me.vy -= 24 * dt; const y0 = me.y; me.y += me.vy * dt;
      if (me.y <= g || me.on && me.y < g + .45) { me.y = g; me.vy = 0; me.rise = me.on ? lerp(rise, (g - y0) / dt, .4) : 0; me.on = true; } else { me.on = false; me.rise = 0; } }
    return true;
  }
  function paint(a, tm, dt) {
    const s = spec(a); if (!s) return false; let q = state.get(a); if (!q) state.set(a, q = { st: { v: 0, dist: 0, steer: 0, climb: 0 }, ang: a.ang, y: a.y, lean: 0, pitch: 0 }); const st = q.st, d = Math.max(dt, 1e-3), f = Math.min(1, dt * 9);
    st.v = (a.vx || 0) * Math.sin(a.ang) + (a.vz || 0) * Math.cos(a.ang); st.dist += st.v * dt; st.steer += (clamp(diff(a.ang, q.ang) / d / s.turn, -1, 1) * (st.v < -.3 ? -1 : 1) - st.steer) * f; const vy = (a.y - q.y) / d; st.climb += (clamp(vy / 6, -1, 1) - st.climb) * f; st.air = !a.on; st.boost = a.boost || Math.abs(st.v) > s.speed * 1.15 ? 1 : 0; st.brake = a.brake || 0; st.back = st.v < -.6 ? 1 : 0; q.ang = a.ang; q.y = a.y;
    q.lean += (-st.steer * s.lean * Math.min(1, Math.abs(st.v) / 5) - q.lean) * f; q.pitch += (clamp(-Math.atan2(vy, Math.max(4, Math.abs(st.v))) * (st.air ? .6 : 1), -.6, .6) - q.pitch) * f;
    const B = T(a.x, a.y, a.z, 1, 1, 1, a.ang, q.pitch, q.lean); if (a.lod > 1) Items.plain(a.rd, B); else Items.paint(a.rd, B, tm, st);
    if (s.seat) { const [x, y, z, size, turn, tilt] = s.seat, up = st.lift || 0, p = [0, 1, 2].map(i => B[i] * x + B[4 + i] * (y + up) + B[8 + i] * z + B[12 + i]); drawChar(...p, a.ang + turn, a.c, a.h, tm, { sit: turn ? 0 : s.drive ? 3 : 2, board: turn, tilt: turn ? 0 : q.pitch + tilt, roll: turn ? 0 : q.lean, cloth: a }, size); }
    return true;
  }
  const cam = a => { const s = spec(a); return s ? { dist: s.cam[0], up: s.cam[1], r: s.r } : { dist: 0, up: 0, r: 0 }; };
  return { mount, step, paint, cam, clean, spec };
})();
