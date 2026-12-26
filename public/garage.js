/* Crate Clash rides in the hub: the ride button, the garage where they are chosen and the park with its ramps.
   Load after hub.js and every file that adds rides, before showroom.js. */
'use strict';
{
  /* ---------- getting on and off ---------- */
  let mode = null, yaw = 0, turned = 0;
  const world = { ground: (x, z, y) => Hub.ground(x, z, y), top: Hub.TOP, wall(me, r) {
    let hit = Hub.collide(me, r); if (me.y < 1.4) for (const [x, z, rot] of Hub.RIMS) { const cx0 = x + Math.sin(rot) * 2.1, cz = z + Math.cos(rot) * 2.1, dx = me.x - cx0, dz = me.z - cz, d = Math.hypot(dx, dz), R = r + .9; if (d < R && d > .001) { me.x = cx0 + dx / d * R; me.z = cz + dz / d * R; hit = true; } } return hit;
  } };
  /* the ride switcher: the Rides tab of the menu, which can also get on or off */
  const rides = () => Menu.show('rides');
  function ride() {
    if (mode) return Hub.release(mode); const me = Hub.me, key = Riding.mount(me); if (key === null) return pick(); const s = Riding.spec(me), extra = Riding.cam(me); me.y = Math.max(me.y, 0); me.rise = 0; yaw = Hub.view.yaw; Hub.share('ride', key); Snd.jump(); let dist = 6; const t0 = performance.now();
    mode = Hub.take({
      id: 'ride', exit: 'Get off', nav: true, pitch: s.fly ? [-.5, 1.2] : [.05, 1.1],
      buttons: [...s.fly ? [{ id: 'down', label: 'Down', key: 'KeyC', big: false }, { id: 'up', label: 'Up', key: 'Space' }] : [{ id: 'up', label: s.hop ? 'Jump' : 'Drift', key: 'Space' }], { id: 'boost', label: 'Boost', key: 'ShiftLeft' }, { id: 'rides', label: 'Rides', key: 'KeyT', big: false, press: rides }],
      hud: () => { const n = Items.of(key).name; return performance.now() - t0 > 8000 ? '' : touch ? esc(n) + '. Pull back to brake, then reverse' : esc(n) + '. WASD to ride, S to brake and reverse, ' + (s.fly ? 'Space to climb, C to go down' : s.hop ? 'Space to jump' : 'Space to drift') + ', Shift to boost, R to get off, T to switch'; },
      key(code, down) { if (code === 'KeyR' && down) { Hub.release(mode); return true; } return false; },
      move(me, inp, dt) {
        const v = Hub.view, h = Hub.held; if (Math.abs(v.yaw - yaw) > 1e-6) turned = performance.now(); Riding.step(me, dt, { x: inp.x, z: inp.z, yaw: v.yaw, jump: h.up, down: h.down, boost: h.boost || inp.run }, world);
        /* the camera swings round behind the ride, unless the player is looking around */
        if (performance.now() - turned > 1200 && Math.hypot(me.vx, me.vz) > 1) v.yaw += Math.sin(me.ang - v.yaw) * dt * 1.5; yaw = v.yaw;
      },
      aim(me, v) {
        const a = Math.sin(v.yaw), b = Math.cos(v.yaw), c = Math.cos(v.pitch), u = Math.sin(v.pitch), far = (tallView() ? 7.4 : 6.6) + extra.dist + Math.min(2.5, Math.hypot(me.vx, me.vz) * .08), top = me.y + 1.7 + extra.up, eye = d => [me.x - a * c * d, Math.max(.4, top + u * d), me.z - b * c * d], k = Math.max(2.5, Hub.sight([me.x, top, me.z], eye(far)) * far);
        dist = k < dist ? k : lerp(dist, k, Gfx.ease(.08)); Object.assign(Gfx.cam, { eye: eye(dist), at: [me.x + a * 1.5, top, me.z + b * 1.5] });
      },
      leave() { mode = null; me.rd = ''; me.rise = me.boost = me.brake = 0; Hub.share('ride', null); me.x += Math.cos(me.ang) * (extra.r + .4); me.z -= Math.sin(me.ang) * (extra.r + .4); me.vx = me.vz = 0; me.on = false; Hub.collide(me); }
    });
  }
  /* the menu (menu.js) can start a ride, and picking another one while riding swaps it on the spot */
  Riding.hub = { on: () => !!mode, toggle: ride };
  Items.on(() => { if (!mode) return; const it = Items.active('ride'), me = Hub.me; if (it && it.key === me.rd) return; const { x, y, z, ang } = me, { yaw: a, pitch } = Hub.view; Hub.release(mode); if (!it) return; Object.assign(me, { x, y, z, ang }); Object.assign(Hub.view, { yaw: a, pitch }); ride(); Hub.collide(me); });
  /* what others share is checked before it is drawn */
  Hub.wear('ride', { step(a, v, dt) { a.rd = Riding.clean(v); a.rdt = dt; }, draw(a, v, tm) { if (a.rd) Riding.paint(a, tm, a.rdt || .016); }, pose: a => a.rd ? { hide: true } : null });
  /* the button opens the switcher and R gets on or off. The key has no button of its own, so the menu shows it */
  Hub.button({ id: 'rides', label: 'Rides', key: 'KeyT', press: rides });
  Hub.button({ id: 'ride', label: '', key: 'KeyR', press: ride });

  function pick() {
    Hub.sheet('Your rides', () => {
      const seen = new Map(), on = Items.active('ride'); for (const q of Items.mine('ride')) if (!seen.has(q.key) || on && q.id === on.id) seen.set(q.key, q);
      return `<p class="fine">${seen.size ? 'Choose one to get on.' : 'You have no rides yet. Skateboards, cars, bikes and more come out of the hub cases in the case shop.'}</p>${seen.size ? `<ul class="ridelist">${[...seen.values()].map(q => { const l = Items.look(q); return `<li style="--c:${l.colour}"><button data-hub="${esc(q.id)}" aria-pressed="${!!on && on.key === q.key}"><img alt="" src="${l.img}"><b>${esc(l.name)}</b><small>${l.rare}</small></button></li>`; }).join('')}</ul>` : ''}<button data-hub="shop">Open the case shop</button>`;
    }, id => { Hub.sheet(null); if (id === 'shop') return Shop.show(); Items.use('ride', id); ride(); });
  }

  /* ---------- the garage: the best ride of every case on show ---------- */
  const shown = Items.cases.filter(c => c.group === 'ride').map(c => ({ c, d: Items.of([...c.pool].reverse().find(p => p.length)[0]) })).slice(0, 7), SPOT = [[-17, -12], [0, -14], [17, -12], [-18, 2], [18, 2], [-17, 15], [17, 15]];
  Hub.section('garage', {
    setup(p) {
      p.solid(0, -22.4, 51, .8, 6); for (const s of [-1, 1]) p.solid(s * 25.4, 0, .8, 45, 6); shown.forEach((q, i) => { p.solid(...SPOT[i], 6.4, 6.4, .3); }); p.solid(0, 1, 4.4, 1.2, 1.1);
      p.thing({ id: 'pick', x: 0, z: 2.6, r: 2.8, label: 'Choose a ride', use: pick });
    },
    still(p) {
      p.draw('box', 0, 3, -22.4, 51.6, 6, .8, '#39424c'); for (const s of [-1, 1]) p.draw('box', s * 25.4, 3, 0, .8, 6, 45, '#39424c'); p.draw('box', 0, 5.4, -21.95, 50, .16, .1, '#7d8fd0', .9); for (const s of [-1, 1]) p.draw('box', s * 24.95, 5.4, 0, .1, .16, 44, '#7d8fd0', .9);
      for (let i = -2; i <= 2; i++) p.draw('box', i * 10, 6.2, 0, .5, .5, 45, '#262b31'); for (let i = -1; i <= 1; i++) for (const x of [-10, 0, 10]) p.draw('box', x, 5.9, i * 14, 3, .1, .5, '#fff2d8', 1);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) p.draw('box', -22 + i * 5.5, .046, -19 + j * 5.5, 5.5, .02, 5.5, '#434b55');
      p.draw('rbox', 0, .55, 1, 4.4, 1.1, 1.2, '#22272c'); p.draw('box', 0, 1.13, 1, 4.6, .08, 1.4, '#7d8fd0', .5);
      for (const s of [-1, 1]) { p.draw('box', s * 8, .5, -21.4, 5, 1, 1.2, '#8c2a24'); for (let i = 0; i < 3; i++) p.draw('box', s * 8, .25 + i * .3, -20.78, 4.6, .03, .04, '#c9ced3'); for (let i = 0; i < 4; i++) p.draw('ring', s * 23.6, .2 + i * .26, -19, 1, 1.9, 1, '#17181b'); }
    },
    /* each ride is kept on its own: only those in view are drawn, and only those close by cast a shadow, because a ride is many shapes */
    draw(p) {
      const me = Hub.me; if (Gfx.ok) shown.forEach((q, i) => {
        const [x, z] = SPOT[i], [X, Z] = p.at(x, z); if (!Hub.inView(X, Z, 5, 2)) return;
        if (!q.kept) q.kept = Gfx.bake(() => { const t = Items.types[q.d.type], s = Math.min(1.7, 2.6 / t.view.r); p.draw('cyl', x, .15, z, 6.4, .3, 6.4, '#1f242a'); p.draw('ring', x, .3, z, 6.5, 1.2, 6.5, RAR[q.d.k][1], .8); Items.paint(q.d.key, T(X, .3, Z, s, s, s, p.rot + (x ? -Math.sign(x) * .7 : .5) + (t.view.turn || 0) * .3), .6, { photo: 1 }); });
        Gfx.batch(q.kept, Gfx.far || Math.hypot(me.x - X, me.z - Z) > 11);
      });
    },
    words(p) { shown.forEach((q, i) => { const [x, z] = SPOT[i], [X, Z] = p.at(x, z); if (Hub.near(X, Z, 24)) { p.say(q.d.name, x, 4.1, z, 17, '#fff'); p.say(q.c.name + ' case', x, 3.65, z, 13, UI.soft); } }); if (Hub.near(p.x, p.z, 26)) p.say('Choose a ride', 0, 1.75, 1, 15, UI.go); }
  });

  /* ---------- the park. Ramps: x, z, width, length, height, quarter turns, length of the flat top (then down the other side) ---------- */
  const RAMP = [[-14, 14, 6, 6, 1.7, 2, 0], [0, 8, 7, 7, 2.2, 2, 5], [14, 14, 6, 6, 1.7, 2, 0], [-16, -10, 5, 6, 1.6, 1, 0], [16, -10, 5, 6, 1.6, 3, 0], [0, -17, 9, 8, 2.8, 0, 0], [-19, 2, 4, 4, 1, 0, 3], [19, 2, 4, 4, 1, 0, 3]].map(([x, z, w, l, h, q, flat]) => ({ x, z, w, l, h, flat, s: Math.round(Math.sin(q * Math.PI / 2)), c: Math.round(Math.cos(q * Math.PI / 2)), a: q * Math.PI / 2 }));
  const wedge = []; for (const f of [[[-.5, 0, -.5], [-.5, 1, .5], [.5, 1, .5], [.5, 0, -.5]], [[-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5]], [[.5, 0, -.5], [.5, 1, .5], [.5, 0, .5]], [[-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, .5]]]) { const [a, b, c] = f, u = b.map((v, i) => v - a[i]), v = c.map((k, i) => k - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); for (let i = 1; i + 1 < f.length; i++) for (const q of [f[0], f[i], f[i + 1]]) wedge.push(...q, ...n.map(k => k / l)); } Gfx.mesh('wedge', wedge);
  const HOOPS = [[0, 5.6, -11], [-14, 4.4, 6.5], [14, 4.4, 6.5]];
  Hub.section('park', {
    setup(p) {
      /* the sides and the tall end are walls to anyone on the ground, and nothing to someone already up there */
      for (const r of RAMP) { const q = p.sub(r.x, r.z, r.a); r.q = q; for (const s of [-1, 1]) { for (const k of [1, 2]) q.solid(s * (r.w / 2 - .1), r.l * (k / 3 - .5) + r.l / 6, .2, r.l / 3, r.h * k / 3); if (r.flat) { q.solid(s * (r.w / 2 - .1), r.l / 2 + r.flat / 2, .2, r.flat, r.h - .3); for (const k of [1, 2]) q.solid(s * (r.w / 2 - .1), r.l / 2 + r.flat + r.l * (1 - k / 3) - r.l / 6, .2, r.l / 3, r.h * k / 3); } } if (!r.flat) q.solid(0, r.l / 2 - .1, r.w, .2, r.h - .6); }
      p.thing({ id: 'ride', x: 0, z: 21, r: 3, label: 'Choose a ride', use: pick });
    },
    floor(p, x, z) { let g = 0; for (const r of RAMP) { const dx = x - r.x, dz = z - r.z, a = dx * r.c - dz * r.s, b = dx * r.s + dz * r.c + r.l / 2; if (Math.abs(a) > r.w / 2 || b < 0) continue; const h = b <= r.l ? b / r.l * r.h : b <= r.l + r.flat ? r.h : r.flat && b <= r.l * 2 + r.flat ? (r.l * 2 + r.flat - b) / r.l * r.h : 0; if (h > g) g = h; } return g; },
    still(p) {
      for (const r of RAMP) { const q = r.q; q.draw('wedge', 0, 0, 0, r.w, r.h, r.l, '#8a6a48'); for (const s of [-1, 1]) q.draw('box', s * (r.w / 2 + .03), r.h / 2, 0, .08, .12, Math.hypot(r.l, r.h), '#36a7c9', .7, 0, -Math.atan2(r.h, r.l)); if (r.flat) { q.draw('box', 0, r.h / 2, r.l / 2 + r.flat / 2, r.w, r.h, r.flat, '#7a5c3e'); q.draw('wedge', 0, 0, r.l + r.flat, r.w, r.h, r.l, '#8a6a48', 0, Math.PI); } for (let i = 0; i < 3; i++) for (const s of [-1, 1]) q.draw('box', s * r.w * .14, r.h * (.3 + i * .2) + .02, r.l * (-.2 + i * .2), r.w * .3, .02, .3, '#f0e2c4', .3, s * .6, -Math.atan2(r.h, r.l)); }
      for (let i = 0; i < 9; i++) { const x = -20 + i * 5, z = -3 + (i % 2) * 2; p.draw('cone', x, .4, z, .5, .8, .5, '#f07a1c'); p.draw('box', x, .06, z, .6, .06, .6, '#f07a1c'); p.draw('cyl', x, .42, z, .3, .12, .3, '#ffffff'); }
      for (const [x, y, z] of HOOPS) { p.draw('ring', x, y, z, 5, 2.2, 5, '#36e0ff', .9, 0, Math.PI / 2); p.draw('box', x + 2.9, y / 2, z, .16, y, .16, '#2a2f36'); p.draw('box', x - 2.9, y / 2, z, .16, y, .16, '#2a2f36'); for (const s of [-1, 1]) p.draw('box', x + s * 2.65, y, z, .5, .12, .12, '#2a2f36'); }
    }
  });
}
