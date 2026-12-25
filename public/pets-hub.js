/* Pets in the central hub: the one each player has out follows them, and the pet corner fills the left half of the garden.
   Load after hub.js and pets.js. Only the pet's key travels, as `pt`; every screen works out for itself where the pet is. */
'use strict';
(() => {
  /* ---------- following ---------- */
  const HIGH = 2.5; /* an owner this far above the floor is flying, so a pet without wings sits behind them */
  Hub.wear('pt', {
    step(a, key, dt) { const g = Hub.ground(a.x, a.z, a.y); Pets.step(a, key, dt, { ground: Hub.ground, ride: a.y - g > HIGH, seat: .95, back: .7 }); },
    draw(a, key, tm) { if (Pets.at(a) && Pets.at(a).id === key) Pets.draw(a, tm); }
  });
  Hub.model('pet', (row, x, y, z, s, ry) => Pets.show('pet/' + row[1], T(x, y - .45 * s * 1.4, z, s * 1.4, s * 1.4, s * 1.4, ry), performance.now() / 1000));
  let told = '', who = null, next = 0;
  function tell(force) { if (!Hub.me) return; const k = Pets.key(); if (!force && k === told && who === Hub.me) return; told = k; who = Hub.me; Hub.share('pt', k || null); }
  Items.on(() => tell());

  /* ---------- the pet corner ---------- */
  /* the best pet of each case on a stand. Two more run around the yard with nobody to follow */
  const PADS = Pets.CASES.map((c, i) => ({ c, key: 'pet/' + c.pets[c.pets.length - 1][0], x: -18.6 + i * 4.6, z: -14 })), YARD = [-13, 6, 7.6];
  const loose = ['pet/Corgi', 'pet/Ginger Tabby'].map((key, i) => ({ key, i, a: { x: 0, y: 0, z: 0, ang: 0, n: 'yard' + i } }));
  function choose() {
    const seen = new Set(), l = Items.mine('pet').filter(q => !seen.has(q.key) && seen.add(q.key)).sort((a, b) => b.k - a.k || b.v - a.v), now = Pets.key(); const card = q => { const v = Items.look(q); return `<li style="--c:${v.colour}"><button data-hub="${esc(q.id)}" aria-pressed="${q.key === now}"><img alt="" src="${v.img}"><b>${esc(v.name)}</b><span>${q.key === now ? 'With you' : v.rare}</span></button></li>`; };
    Hub.sheet('Your pets', () => l.length ? `<ul class="petlist">${l.map(card).join('')}</ul>${now ? '<button data-hub="home">Send your pet home</button>' : ''}` : '<p>You have no pets yet. Open one of the four pet cases on the stands here.</p>', id => { const q = l.find(x => x.id === id); Items.use('pet', q ? q.id : null); if (q) Snd.land(q.k); Hub.sheet(null); });
  }
  Hub.section('garden', {
    range: 58,
    setup(p) {
      for (const q of PADS) { p.solid(q.x, q.z, 1.9, 1.9, .5); p.thing({ id: q.c.id, x: q.x, z: q.z + 1.6, r: 2, y: 2.1, label: 'Open the ' + q.c.name + ' case', use: () => Shop.show(q.c.id) }); }
      p.solid(-11.7, -18.2, 20, .4, 3.6); p.solid(-19.6, 18.6, 4.2, 1.2, 1.1); p.thing({ id: 'pets', x: -19.6, z: 16.9, r: 2.4, label: 'Choose your pet', use: choose });
      const [x, z, r] = YARD; for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * TAU; if (i === 3 || i === 4) continue; p.solid(x + Math.sin(a) * r, z + Math.cos(a) * r, 3.05, .16, .8, 0, a); }
    },
    still(p) {
      const B = (x, y, z, w, h, d, c, e = 0, ry = 0, rx = 0, rz = 0) => p.draw('box', x, y, z, w, h, d, c, e, ry, rx, rz), [x, z, r] = YARD;
      B(-12.4, .045, 0, 20.6, .03, 45, '#3c6a48'); p.draw('cyl', x, .065, z, r * 2 + .6, .03, r * 2 + .6, '#5c8a4a');
      B(-11.7, 1.8, -18.2, 20, 3.6, .4, '#2b3138'); B(-11.7, 3.7, -17.4, 20.6, .16, 2.4, '#1c2126'); B(-11.7, 3.58, -16.2, 20.6, .1, .08, '#4fae7a', .9);
      for (const q of PADS) { p.draw('cyl', q.x, .25, q.z, 1.9, .5, 1.9, '#22262b'); p.draw('ring', q.x, .48, q.z, 1.95, .7, 1.95, q.c.look[0], .5); B(q.x, 2.5, -17.96, 3.6, 1.1, .08, q.c.look[0], .3); }
      for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * TAU, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (i !== 3 && i !== 4) for (const y of [.32, .68]) B(X, y, Z, 3.05, .12, .08, '#d8c8a8', 0, a); const b = i / 16 * TAU; if (i !== 4) B(x + Math.sin(b) * r, .42, z + Math.cos(b) * r, .16, .84, .16, '#b8a684', 0, b); }
      /* two dog houses, a hoop, a water bowl, a ball and the pet counter */
      for (const [hx, hz, c, a] of [[-17.2, 3.4, '#b84a3a', .7], [-17, 9.4, '#3a78b0', 2.2]]) { const h = p.sub(hx, hz, a); h.draw('box', 0, .55, 0, 1.5, 1.1, 1.5, '#8a6440'); h.draw('box', 0, .42, .76, .7, .8, .02, '#1a1410'); for (const s of [-1, 1]) h.draw('box', s * .45, 1.35, 0, 1.2, .1, 1.8, c, 0, 0, 0, -s * .7); }
      for (const s of [-1, 1]) B(-12.4 + s * .8, .55, 9.8, .12, 1.1, .12, '#d98a1f'); p.draw('ring', -12.4, 1.2, 9.8, 1.5, 1.2, 1.5, '#f0c040', .3, 0, Math.PI / 2); p.draw('cyl', -9, .12, 2, .8, .16, .8, '#4a78b8'); p.draw('cyl', -9, .21, 2, .68, .02, .68, '#8ad0f0', .4); p.draw('ball', -11, .3, 4.6, .5, .5, .5, '#e84a5a');
      B(-19.6, .55, 18.6, 4.2, 1.1, 1.2, '#22272c'); B(-19.6, 1.12, 18.6, 4.4, .08, 1.4, '#4fae7a', .5); for (let i = 0; i < 3; i++) { const X = -20.9 + i * 1.3; B(X, 1.5, 18.8, .7, .66, .5, ['#c9742c', '#2f6e9c', '#6a3ab0'][i]); B(X, 1.5, 18.53, .4, .4, .02, '#f4efe4', .3); }
      for (const [X, Z] of [[-4.4, -9], [-4.4, 16], [-22, -5]]) { B(X, .22, Z, 1.4, .44, 1.4, '#6a5038'); p.draw('ball', X, .85, Z, 1.5, 1.2, 1.5, '#2f6a44'); for (let i = 0; i < 5; i++) p.draw('ball', X + Math.sin(i * 1.3) * .6, 1 + (i % 2) * .3, Z + Math.cos(i * 1.3) * .6, .2, .2, .2, ['#f08ab0', '#ffd860', '#ffffff'][i % 3], .3); }
    },
    draw(p, tm) {
      for (const q of PADS) { const [X, Z] = p.at(q.x, q.z); if (!Hub.near(X, Z, 34) || !Hub.inView(X, Z, 2)) continue; const fly = /drakes|fables/.test(q.c.id); Pets.show(q.key, T(X, .5 + (fly ? .3 + Math.sin(tm * 2 + q.x) * .08 : 0), Z, 1.35, 1.35, 1.35, p.rot + Math.sin(tm * .4 + q.x) * .6), tm + q.x, { sit: fly ? 0 : 1, far: !Hub.near(X, Z, 16) }); }
      const [yx, yz] = p.at(YARD[0], YARD[1]); if (Hub.near(yx, yz, 38) && Hub.inView(yx, yz, 9)) for (const l of loose) Pets.draw(l.a, tm);
    },
    step(p, dt) {
      const t = performance.now(); if (who !== Hub.me || t > next) { next = t + 1000; tell(who !== Hub.me); } /* also notices a pet that was sold or traded */
      const [yx, yz] = p.at(YARD[0], YARD[1]); if (!Hub.near(yx, yz, 42)) return;
      /* they chase a point that walks round the yard and stops now and then */
      for (const l of loose) { l.t = (l.t || l.i * 9) + dt * (Math.sin(t / 2600 + l.i * 2.4) > -.2 ? 1 : 0); const u = l.t * (l.i ? -.42 : .55), r = 4.2 + Math.sin(l.t * .7 + l.i) * 1.2, [x, z] = p.at(YARD[0] + 1 + Math.sin(u) * r, YARD[1] + Math.cos(u) * r * .55); if (x !== l.a.x || z !== l.a.z) l.a.ang = Math.atan2(x - l.a.x, z - l.a.z); l.a.x = x; l.a.z = z; Pets.step(l.a, l.key, dt); }
    },
    words(p) {
      const [x, z] = p.at(-11.7, -14), [dx, dz] = p.at(-19.6, 18.4); if (Hub.near(x, z, 17)) for (const q of PADS) { p.say(q.c.name, q.x, 2.76, -17.8, 15, '#fff'); p.say(Shop.price[q.c.id].toLocaleString('en-US') + ' coins', q.x, 2.2, -17.8, 13, UI.go); }
      if (Hub.near(dx, dz, 17)) p.say('Your pets', -19.6, 2.3, 18.4, 15, '#fff');
    }
  });
})();
