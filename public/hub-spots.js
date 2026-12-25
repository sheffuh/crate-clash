/* Small places in the hub: the case shop booth and the plaza benches. Also the shortest example of adding to the hub (see HUB.md). */
'use strict';
Hub.section('shop', {
  setup(p) { p.solid(0, 0, 5, 1.2, 1.1); p.solid(0, -2, 6.4, .3, 3.4); p.thing({ id: 'open', x: 0, z: 1.4, r: 2.6, label: 'Open the case shop', use: () => Shop.show() }); },
  /* still: drawn once and kept, so it costs almost nothing */
  still(p) { p.draw('box', 0, 1.7, -2, 6.4, 3.4, .3, '#2b3138'); p.draw('box', 0, .5, 0, 5, 1, 1.2, '#22272c'); p.draw('box', 0, 1.04, 0, 5.2, .1, 1.4, '#93d562', .5); p.draw('box', 0, 3.5, -.6, 7, .16, 3.4, '#1c2126'); },
  /* draw: every frame while it is close enough to see */
  draw(p, tm) { [0, 3, 6].forEach((c, i) => { const [x, z] = p.at((i - 1) * 1.7, -1.1); crateFar(x, 1.1, z, CRATES[c][2], .7); }); }
});
/* benches: sitting takes over the controls and the camera, and the others see you sit */
Hub.section('stage', {
  setup(p) {
    [45, 135, 225, 315].forEach((deg, i) => {
      const a = deg * Math.PI / 180, q = p.sub(Math.sin(a) * 15.5, Math.cos(a) * 15.5, a + Math.PI); q.solid(0, 0, 3, .8, .55); p['bench' + i] = q;
      q.thing({ id: 'bench' + i, x: 0, z: .9, r: 1.6, label: 'Sit down', use() {
        const me = Hub.me, seat = [-.9, 0, .9].find(x => !Hub.peers('sit').some(o => o.v && o.v[0] === i && o.v[1] === x)); if (seat === undefined) return toast('This bench is full');
        [me.x, me.z] = q.at(seat, .1); me.y = 0; me.ang = Hub.view.yaw = q.rot; me.vx = me.vz = 0; Hub.share('sit', [i, seat]);
        const up = () => Hub.release(m), m = Hub.take({ id: 'bench', exit: 'Stand up', move(me, inp) { if (inp.jump) up(); }, leave() { Hub.share('sit', null); [me.x, me.z] = q.at(seat, 1.2); } });
      } });
    });
  },
  still(p) { for (let i = 0; i < 4; i++) { const q = p['bench' + i]; q.draw('box', 0, .45, 0, 3, .12, .8, '#8a6440'); q.draw('box', 0, .85, -.36, 3, .5, .1, '#8a6440', 0, 0, -.15); for (const s of [-1, 1]) q.draw('box', s * 1.2, .2, 0, .14, .4, .7, '#22262b'); } }
});
Hub.wear('sit', { pose: () => ({ lift: .42, sit: 1 }) });

/* ---------- landmarks: a giant crate turning over the plaza, rings in the sky to fly through, and launch pads ---------- */
{
  const RINGS = [...Array(12)].map((_, i) => { const a = i / 12 * TAU; return { a, x: Math.sin(a) * 64, z: Math.cos(a) * 64, y: 20 + Math.sin(a * 3) * 7 }; }), PADS = [45, 135, 225, 315].map(d => { const a = d * Math.PI / 180; return [Math.sin(a) * 20.3, Math.cos(a) * 20.3]; });
  let kept = null, next = -1, count = 0, began = 0, was = null;
  Hub.section('stage', {
    range: 400,
    draw(p, tm) {
      const D = Gfx.draw, me = Hub.me, cat = Math.floor(tm / 12) % CRATES.length, k = CRATES[cat], y = 17 + Math.sin(tm * .5) * .6, was = Gfx.far; Gfx.far = true;
      if (Hub.inView(0, 0, 7, 19)) { D('ring', T(0, y - 1, 0, 13, 4, 13, tm * .3, .12), k[3], .8); D('ring', T(0, y + 6, 0, 10, 3, 10, -tm * .3, -.12), k[3], .8); Armory.ready && Armory.put('crateFar', Mat.trs(0, y, 0, 5, 5, 5, tm * .25), k[2], k[3], k[5], k[4], .3); Gfx.glow('beam', T(0, 9, 0, 9, 17, 9), k[3], .035); }
      if (!kept && Gfx.ok) kept = Gfx.bake(() => { for (const [x, z] of PADS) { D('cyl', T(x, .12, z, 2.6, .2, 2.6), '#1c2126'); D('ring', T(x, .2, z, 2.5, 1.2, 2.5), '#4aa8e8', .9); } }); if (kept) Gfx.batch(kept);
      for (const [x, z] of PADS) if (Hub.near(x, z, 45)) for (let i = 0; i < 2; i++) { const u = (tm * .7 + i / 2) % 1; Gfx.glow('ring', T(x, .3 + u * 2.4, z, 2.2 - u, .6, 2.2 - u), '#4aa8e8', .8 * (1 - u)); }
      RINGS.forEach((r, i) => { if (Hub.near(r.x, r.z, 125) && Hub.inView(r.x, r.z, 5, r.y)) D('ring', T(r.x, r.y, r.z, 9, 9, 9, r.a + Math.PI / 2, Math.PI / 2), i === next ? '#93d562' : '#ffc040', .9); }); Gfx.far = was;
    },
    step(p, dt) {
      const me = Hub.me; if (me.on && !Hub.mode) for (const [x, z] of PADS) if (Math.hypot(me.x - x, me.z - z) < 1.3 && me.y < 1) { me.vy = 19; me.on = false; Snd.jump(); }
      /* flying through a ring: the rest of the circle becomes a race against the clock */
      if (me.y < 8) { was = null; return; } const now = [me.x, me.y, me.z]; if (was) RINGS.forEach((r, i) => {
        const tx = Math.cos(r.a), tz = -Math.sin(r.a), a = (was[0] - r.x) * tx + (was[2] - r.z) * tz, b = (now[0] - r.x) * tx + (now[2] - r.z) * tz; if (a * b > 0 || a === b || Math.abs(a - b) > 20) return; const k = a / (a - b), x = lerp(was[0], now[0], k) - r.x, z = lerp(was[2], now[2], k) - r.z, y = lerp(was[1], now[1], k) - r.y; if (Math.hypot(x, y, z) > 4.6) return;
        Snd.coin(1); if (i !== next && next >= 0 && performance.now() - began < 9e4) { if (count > 1 && i !== (next - 2 * (p.way || 1) + 24) % 12) toast('Next ring: the green one'); return; }
        if (next < 0 || performance.now() - began >= 9e4) { count = 0; began = performance.now(); p.way = b > a ? 1 : -1; toast('Sky race: fly through all 12 rings'); } count++; next = (i + p.way + 12) % 12;
        if (count >= 12) { const s = ((performance.now() - began) / 1000).toFixed(1); let best = 0; try { best = +localStorage.ccSky || 0; if (!best || +s < best) localStorage.ccSky = s; } catch { } toast(`Sky race done in ${s} seconds` + (best ? +s < best ? ', a new best' : `. Your best is ${best}` : '')); Bits.burst(me.x, me.y + 2, me.z, 60, ['#ffc040', '#93d562', '#4aa8e8'], 7); next = -1; }
      }); was = now;
    },
    words() { const me = Hub.me; if (next >= 0 && me.y > 8 && performance.now() - began < 9e4) Hub.say(count + ' of 12', RINGS[next].x, RINGS[next].y, RINGS[next].z, 18, UI.go); }
  });
}
