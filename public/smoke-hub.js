/* Smoking in the central hub: the vape or bong each player has out, the Smoke button, and the lounge in the right half of the garden.
   Load after hub.js and smoke.js, before showroom.js. Only [item key, puffs taken] travels, as `smoke`; the clouds are made on every screen. */
'use strict';
(() => {
  /* ---------- what people hold ---------- */
  const clean = v => Array.isArray(v) && Number.isFinite(v[1]) && Smoke.get(v[0]) ? v : null, pose = a => Hub._.worn(a, 'pose') || {};
  Hub.wear('smoke', {
    step(a, v, dt) { const q = clean(v); if (q) Smoke.step(a, q[0], dt, q[1], pose(a).lift || 0); },
    pose(a, v) { const h = clean(v) ? Smoke.lift(a) : 0; return h ? { hand: h } : null; },
    draw(a, v, tm) { const q = clean(v), s = q && !a.fx && pose(a); if (s && !s.hide) Smoke.draw(a, q[0], tm, s.lift || 0); }
  });

  /* mine. It is put away by itself during rides and games, which need the hands */
  let puffs = 0, out = '', who = null, next = 0, own = false; const FREE = /^(sofa|bench)$/;
  const active = () => { const it = Items.active('smoke'); return it ? it.key : ''; };
  function tell() {
    if (!Hub.me) return; own = Items.mine('smoke').length > 0; const key = Hub.mode && !FREE.test(Hub.mode.id) ? '' : active(); if (who === Hub.me && key === out) return; who = Hub.me; out = key; Hub.share('smoke', key ? [key, puffs] : null);
  }
  function puff() { tell(); if (!out) return choose(); if (Smoke.ready(Hub.me)) Hub.share('smoke', [out, ++puffs]); }
  Items.on(tell); Hub.onLeave(() => { who = null; out = ''; Smoke.clear(); });
  Hub.action({ id: 'smoke', label: () => active() ? touch ? 'Smoke' : 'Smoke (C)' : 'Smokes', key: 'KeyC', show: () => own || Hub.here === 'garden', use: puff });

  function choose() {
    const seen = new Set(), l = Items.mine('smoke').filter(q => !seen.has(q.key) && seen.add(q.key)).sort((a, b) => b.k - a.k || b.v - a.v), now = active();
    const card = q => { const v = Items.look(q); return `<li style="--c:${v.colour}"><button data-hub="${esc(q.id)}" aria-pressed="${q.key === now}"><img alt="" src="${v.img}"><b>${esc(v.name)}</b><small>${q.key === now ? 'In your hand' : v.rare}</small></button></li>`; };
    Hub.sheet('Your vapes and bongs', () => l.length ? `<ul class="ridelist">${l.map(card).join('')}</ul>${now ? '<button data-hub="away">Put it away</button>' : ''}` : `<p>You have no vapes or bongs yet. They come out of these two cases.</p>${Smoke.CASES.map(c => `<button data-hub="case:${c.id}">Open the ${c.name} case</button>`).join(' ')}`, id => {
      Hub.sheet(null); if (id.startsWith('case:')) return Shop.show(id.slice(5)); const q = l.find(x => x.id === id); Items.use('smoke', q ? q.id : null); if (q) Snd.land(q.k);
    });
  }

  /* ---------- the lounge ---------- */
  const MID = [12.5, 4], SOFAS = [0, 1, 2, 3].map(i => i * Math.PI / 2 + Math.PI / 4), SEATS = [-.85, .85], PADS = Smoke.CASES.map((c, i) => ({ c, x: i ? 18.2 : 6.8, z: -13.4 })), SHELF = -17.4;
  function sit(q, i) {
    const me = Hub.me, seat = SEATS.find(x => !Hub.peers('sofa').some(o => Array.isArray(o.v) && o.v[0] === i && o.v[1] === x)); if (seat === undefined) return toast('This sofa is full');
    [me.x, me.z] = q.at(seat, .15); me.y = 0; me.vx = me.vz = 0; me.on = true; me.ang = Hub.view.yaw = q.rot; Hub.share('sofa', [i, seat]);
    const m = Hub.take({
      id: 'sofa', exit: 'Stand up', move(me, inp) { if (inp.jump) Hub.release(m); }, leave() { Hub.share('sofa', null); [me.x, me.z] = q.at(seat, 1.5); },
      buttons: [{ id: 'puff', label: () => active() ? 'Smoke' : 'Smokes', key: 'KeyC', press: puff }]
    });
  }
  Hub.wear('sofa', { pose: () => ({ lift: .36, sit: 1 }) });
  Hub.section('garden', { house: 'cloud',
    range: 58,
    setup(p) {
      p.solid(12.5, -18.2, 20, .4, 4.2); p.solid(12.5, SHELF, 19, 1, 2.4); p.solid(...MID, 2.2, 2.2, .5); for (const x of [3.4, 21.6]) for (const z of [-5.4, 13.4]) p.solid(x, z, .3, .3, 4.6);
      for (const q of PADS) { p.solid(q.x, q.z, 2, 2, .5); p.thing({ id: q.c.id, x: q.x, z: q.z + 1.7, r: 2.1, y: 2.1, label: 'Open the ' + q.c.name + ' case', use: () => Shop.show(q.c.id) }); }
      p.solid(12.5, -13.4, 3.4, 1.1, 1.1); p.thing({ id: 'smokes', x: 12.5, z: -11.9, r: 2.2, label: 'Choose what to smoke', use: choose });
      SOFAS.forEach((a, i) => { const q = p['sofa' + i] = p.sub(MID[0] + Math.sin(a) * 5, MID[1] + Math.cos(a) * 5, a + Math.PI); q.solid(0, -.1, 3.9, 1.3, .55); q.thing({ id: 'sofa' + i, x: 0, z: 1.2, r: 1.7, label: 'Sit on the sofa', use: () => sit(q, i) }); });
    },
    still(p) {
      const B = (x, y, z, w, h, d, c, e = 0, ry = 0, rx = 0, rz = 0) => p.draw('box', x, y, z, w, h, d, c, e, ry, rx, rz);
      B(12.4, .045, 0, 20.6, .03, 45, '#2e3a4c'); p.draw('cyl', MID[0], .065, MID[1], 14.6, .03, 14.6, '#4a3458'); p.draw('cyl', MID[0], .075, MID[1], 13.6, .03, 13.6, '#3a2a4a');
      /* the shelf wall: every vape and bong there is, each over the colour of its rarity */
      B(12.5, 2.1, -18.2, 20, 4.2, .4, '#262b36'); B(12.5, 4.3, -17.6, 20.6, .16, 1.8, '#1a1e26'); B(12.5, 4.18, -16.75, 20.6, .1, .08, '#d06aff', .9); B(12.5, .35, SHELF, 19, .7, 1, '#1e2229');
      Smoke.CASES.forEach((c, r) => { const y = r ? .74 : 2.16; if (!r) B(12.5, y - .05, SHELF, 19, .08, .9, '#3a4150'); c.items.forEach(([name, k], i) => { const x = 4.4 + i * 2.31, [X, Z] = p.at(x, SHELF + .1), s = r ? 1.25 : 1.35; B(x, y + .015, SHELF + .34, 1.5, .05, .16, RAR[k][1], .8); Items.paint(c.type + '/' + name, T(X, y, Z, s, s, s, p.rot + .3), .6, { photo: 1 }); }); });
      B(12.5, .55, -13.4, 3.4, 1.1, 1.1, '#22272c'); B(12.5, 1.13, -13.4, 3.6, .08, 1.3, '#d06aff', .5); for (const q of PADS) { p.draw('cyl', q.x, .25, q.z, 2, .5, 2, '#22262b'); p.draw('ring', q.x, .48, q.z, 2.05, .7, 2.05, q.c.look[1], .5); }
      /* sofas around a fire bowl, under a frame with strings of lamps */
      SOFAS.forEach((_, i) => { const q = p['sofa' + i], c = ['#7a3a8a', '#3a5a9a', '#2f7a6a', '#a04a5a'][i]; q.draw('rbox', 0, .28, 0, 3.7, .5, 1.3, c); q.draw('rbox', 0, .78, -.62, 3.7, 1, .4, c); for (const s of [-1, 1]) { q.draw('rbox', s * 1.8, .52, 0, .4, .76, 1.3, c); q.draw('rbox', s * .82, .56, .06, 1.56, .16, 1.1, '#e8dfd0'); } });
      p.draw('cyl', MID[0], .22, MID[1], 2.3, .44, 2.3, '#4a4f58'); p.draw('cyl', MID[0], .46, MID[1], 1.7, .06, 1.7, '#ff8a30', .8);
      for (const x of [3.4, 21.6]) { for (const z of [-5.4, 13.4]) B(x, 2.3, z, .26, 4.6, .26, '#5a4030'); B(x, 4.6, 4, .24, .24, 19, '#5a4030'); } for (const z of [-5.4, 4, 13.4]) B(12.5, 4.72, z, 18.6, .2, .22, '#5a4030');
      for (let r = 0; r < 4; r++) for (let i = 1; i < 9; i++) { const u = i / 9; B(3.4 + 18.2 * u, 4.5 - Math.sin(u * Math.PI) * .55, -3 + r * 4.7, .15, .19, .15, ['#ffd890', '#ff9ad8', '#9ae0ff'][(i + r) % 3], 1); }
      for (const [X, Z] of [[4.2, -9.4], [21.4, -9.4], [21.4, 18], [4.2, 18]]) { p.draw('cyl', X, .4, Z, 1.1, .8, 1.1, '#5a5f68'); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; p.draw('cone', X + Math.sin(a) * .34, 1.35, Z + Math.cos(a) * .34, .34, 1.4, .34, i % 2 ? '#3a8a52' : '#2f6a44', 0, 0, Math.cos(a) * .4, -Math.sin(a) * .4); } }
    },
    draw(p, tm) {
      const [mx, mz] = p.at(...MID); if (Hub.near(mx, mz, 34) && Hub.inView(mx, mz, 2)) for (let i = 0; i < 4; i++) { const t = (tm * .9 + i / 4) % 1; p.draw('cone', MID[0] + Math.sin(i * 2.3 + tm) * .3, .6 + t * .5, MID[1] + Math.cos(i * 2.3 + tm) * .3, .5 * (1 - t), .8 * (1 - t * .5), .5 * (1 - t), i % 2 ? '#ffb040' : '#ff6a20', 1); }
      for (const q of PADS) { const [X, Z] = p.at(q.x, q.z); if (Hub.near(X, Z, 30) && Hub.inView(X, Z, 2)) crateFar(X, .5, Z, q.c.look[0], .85, p.rot + Math.sin(tm * .4 + q.x) * .4); }
    },
    step(p, dt) { const t = performance.now(); if (who !== Hub.me || t > next || (out && Hub.mode && !FREE.test(Hub.mode.id))) { next = t + 500; tell(); } Smoke.air(dt); }, /* also notices one that was sold or traded, and the end of a game */
    words(p) {
      const [x, z] = p.at(12.5, -14); if (Hub.near(x, z, 34)) p.say('Cloud Lounge', 12.5, 3.75, -17.9, 26, '#e8b0ff');
      if (Hub.near(x, z, 17)) for (const q of PADS) { p.say(q.c.name + ' case', q.x, 2.3, q.z, 15, '#fff'); p.say(Shop.price[q.c.id].toLocaleString('en-US') + ' coins', q.x, 1.95, q.z, 13, UI.go); }
    }
  });
})();
