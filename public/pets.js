/* Crate Clash pets: the animals from the pet cases, how they look and how they follow their owner. Load after items.js, before shop.js.
   A pet is worked out on every screen from where its owner walks, so nothing about it is sent except its key ("pet/Name").
   Hub code: Pets.step(owner, key, dt, opts) once a frame for each person, then Pets.draw(owner, tm). Pets.key() is the one this player has out. */
'use strict';
const Pets = (() => {
  /* name, rarity 0 to 4, build, look. Never rename one: saved inventories find it by name */
  const CASES = [
    { id: 'cats', name: 'Alley Cats', mul: 1, look: ['#c9742c', '#fff0d8', 0, '#5a2c0c'], blurb: 'They follow you around the hub, sit when you stop and ignore you on purpose.', pets: [
      ['Ginger Tabby', 0, 'cat', { a: '#e08a3a', b: '#fbe3c0', eye: '#4c9a3c', stripe: '#b85f1e' }], ['House Panther', 0, 'cat', { a: '#26262c', b: '#33333b', eye: '#f0c030' }],
      ['Tuxedo', 0, 'cat', { a: '#202228', b: '#f4f2ee', eye: '#58b060', socks: '#f4f2ee', bow: '#c02a3a' }], ['Siamese', 1, 'cat', { a: '#eadcc4', b: '#f6eee0', eye: '#3a8ee0', socks: '#4a342a', ear: '#4a342a', mask: '#4a342a', tail: '#4a342a' }],
      ['Calico', 1, 'cat', { a: '#f6f0e6', b: '#fffaf2', eye: '#c08a2a', spots: ['#e08a3a', '#2c2a2e'], ear: '#e08a3a' }], ['Snow Leopard Cub', 2, 'cat', { a: '#d6dbe0', b: '#ffffff', eye: '#58b8d8', spots: ['#5a626c', '#5a626c'], fluff: 1 }],
      ['Bengal Prince', 3, 'cat', { a: '#d98a34', b: '#f6dcb0', eye: '#38c078', spots: ['#4a2412', '#6e3616'], stripe: '#4a2412', crown: 1 }], ['Nebula Cat', 4, 'cat', { a: '#2a1a5c', b: '#6a3ad0', eye: '#7af0ff', spots: ['#e85ad0', '#58c8ff'], glow: '#a070ff', stars: 1 }]] },
    { id: 'dogs', name: 'Good Dogs', mul: 1.05, look: ['#2f6e9c', '#f2f6fa', 10, '#16202a'], blurb: 'Loyal company. They wag, they sit and they sprint to keep up.', pets: [
      ['Golden Pup', 0, 'dog', { a: '#dca850', b: '#f2d498', eye: '#2a1a12', flop: 1, tail: '#eac07a', collar: '#c83a3a' }], ['Dachshund', 0, 'dog', { a: '#7a4424', b: '#c08448', eye: '#1c120c', flop: 1, long: 1.45, leg: .62, thin: 1, collar: '#3a8a5a' }],
      ['Dalmatian', 0, 'dog', { a: '#f4f3f0', b: '#ffffff', eye: '#2a1a12', flop: 1, ear: '#26262a', spots: ['#26262a', '#26262a'], thin: 1, collar: '#d03030' }], ['Corgi', 1, 'dog', { a: '#d98a3c', b: '#fff6ea', eye: '#20140e', long: 1.2, leg: .6, socks: '#fff6ea', stub: 1, blaze: 1, collar: '#3a70d0' }],
      ['Shiba', 1, 'dog', { a: '#dd8c40', b: '#fff0dc', eye: '#20140e', curl: 1, brows: '#fff0dc', socks: '#fff0dc', scarf: '#2c9a7a' }], ['Husky', 2, 'dog', { a: '#5c6672', b: '#f6f8fa', eye: '#48b0f0', curl: 1, blaze: 1, fluff: 1, socks: '#f6f8fa', collar: '#d89a2a' }],
      ['Robo Hound', 3, 'dog', { a: '#8f9aa6', b: '#3c4650', eye: '#38e8ff', eyeGlow: 1, robot: 1, thin: 1, socks: '#3c4650', collar: '#ff8a2a' }], ['Cerberus Pup', 4, 'dog', { a: '#2a1c20', b: '#5a2420', eye: '#ff7a20', eyeGlow: 1, heads: 3, long: 1.05, socks: '#ff6a1c', glow: '#ff6a1c', ember: 1, spikes: '#d8b048' }]] },
    { id: 'drakes', name: 'Mini Dragons', mul: 1.2, look: ['#1a6a4c', '#ffd878', 9, '#ffe08a'], blurb: 'Pocket-size dragons that flap along behind your shoulder.', pets: [
      ['Moss Drake', 0, 'drake', { a: '#5a8a3c', b: '#c8cc84', eye: '#f0b020', wing: '#7aa84a' }], ['Sand Drake', 0, 'drake', { a: '#c89a5a', b: '#f0dcae', eye: '#3a7a8a', wing: '#a8703a' }],
      ['Tide Drake', 0, 'drake', { a: '#2a80a8', b: '#b0e4e0', eye: '#ffd050', wing: '#4ab8c8' }], ['Ember Drake', 1, 'drake', { a: '#c03a20', b: '#f8c070', eye: '#ffe060', wing: '#f08028' }],
      ['Frost Drake', 1, 'drake', { a: '#a8d8ec', b: '#f4fcff', eye: '#3060d0', wing: '#6ab0e8', horn: '#5a9ad8' }], ['Bone Drake', 2, 'drake', { a: '#e4dcc4', b: '#5a4c44', eye: '#50f090', eyeGlow: 1, wing: '#4a4048', horn: '#8a7c68' }],
      ['Storm Drake', 3, 'drake', { a: '#343a6a', b: '#8a90e0', eye: '#fff070', eyeGlow: 1, wing: '#5a4ad0', horn: '#ffe050', glow: '#8090ff' }], ['Royal Wyrmling', 4, 'drake', { a: '#d8a020', b: '#fff0b0', eye: '#e02840', eyeGlow: 1, wing: '#a01830', horn: '#fff4d0', glow: '#ffc840', crown: 1 }]] },
    { id: 'fables', name: 'Fantasy Friends', mul: 1.3, look: ['#6a3ab0', '#ffc8f0', 3, '#48e6f0'], blurb: 'Slimes, spirits and other friends you will not find in a pet store.', pets: [
      ['Lime Slime', 0, 'slime', { a: '#6ad048', b: '#c8ff90', eye: '#183010' }], ['Jackalope', 0, 'cat', { a: '#a8805a', b: '#f0e0cc', eye: '#241610', bunny: 1, antler: '#e8d8b8' }],
      ['Pebble Golem', 0, 'golem', { a: '#80868c', b: '#5c8a48', eye: '#60e0ff' }], ['Lantern Ghost', 1, 'ghost', { a: '#eef4ff', b: '#a8c0f0', eye: '#20243c', glow: '#90b0ff' }],
      ['Griffin Chick', 1, 'griffin', { a: '#b8803c', b: '#fbf4e4', eye: '#2a1c10', wing: '#8a5a28' }], ['Unicorn Foal', 2, 'pony', { a: '#fbf4fa', b: '#ffffff', eye: '#5a3a9a', mane: ['#ff80b8', '#ffc860', '#70d8e8', '#a080f0'], glow: '#ffb0e0' }],
      ['Kitsune', 3, 'dog', { a: '#f4f0ec', b: '#ffffff', eye: '#d02838', tails: 5, tip: '#e8384a', ear: '#e8384a', brows: '#e8384a', socks: '#e8384a', glow: '#ff7080', thin: 1 }], ['Phoenix Chick', 4, 'bird', { a: '#f05a18', b: '#ffd040', eye: '#301008', wing: '#ff9020', glow: '#ff8020', ember: 1 }]] }
  ];
  const ALL = new Map(CASES.flatMap(c => c.pets.map(([name, k, build, look]) => ['pet/' + name, { key: 'pet/' + name, name, k, build, look }])));
  const FLY = { drake: 1.15, ghost: .75, bird: 1.2 }; /* how high the ones that fly stay */

  /* ---------- models. They face +z and stand on y 0, about .8 tall. far: leave out the small parts ---------- */
  const part = (M, m, x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0, em = 0) => Gfx.draw(m, Mat.mul(M, T(x, y, z, w, h, d, ry, rx, rz)), col, em);
  const joint = (M, x, y, z, rx = 0, ry = 0, rz = 0) => Mat.mul(M, T(x, y, z, 1, 1, 1, ry, rx, rz));
  const blink = (tm, s) => (tm * .6 + s * .37) % 2.6 < .1 ? .12 : 1;
  function eyes(H, L, x, y, z, r, q) { for (const s of [-1, 1]) { part(H, 'ball', s * x, y, z, r, r * 1.25 * blink(q.tm, q.seed), r * .5, L.eye, 0, 0, 0, L.eyeGlow ? .9 : .1); if (!q.far && !L.eyeGlow) part(H, 'ball', s * x + r * .16, y + r * .3, z + r * .22, r * .32, r * .32, r * .14, '#ffffff', 0, 0, 0, .8); } }
  function crown(H, y, z) { part(H, 'cyl', 0, y, z, .2, .06, .2, '#ffc91f', 0, 0, 0, .2); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; part(H, 'cone', Math.cos(a) * .08, y + .06, z + Math.sin(a) * .08, .05, .08, .05, '#ffc91f', 0, 0, 0, .2); } }
  /* a chain of pieces, each bent a little more than the one before */
  function chain(M, n, x, y, z, rx, bend, wag, len, w0, w1, col, tip) { let J = joint(M, x, y, z, rx, 0, 0); for (let i = 0; i < n; i++) { const w = lerp(w0, w1, n > 1 ? i / (n - 1) : 0); part(J, 'rbox', 0, len * .5, 0, w, len * 1.25, w, i === n - 1 && tip || col); if (i < n - 1) J = joint(J, 0, len, 0, bend, 0, wag); } return J; }
  function wing(M, x, y, z, side, flap, L, big, far) {
    const A = Mat.mul(M, T(x * side, y, z, side, 1, 1, 0, -.15, 0)), up = (a, b) => Mat.mul(A, T(0, 0, 0, 1, 1, 1, 0, 0, a)), I = up(flap), c = L.wing;
    part(I, 'rbox', .17 * big, 0, -.02, .38 * big, .035, .34 * big, c); const O = joint(I, .34 * big, 0, 0, 0, .25, -flap * .7 - .15); part(O, 'rbox', .15 * big, 0, -.04, .34 * big, .03, .25 * big, c);
    if (far) return; const d = L.horn || L.a; part(I, 'rbox', .17 * big, .012, .14 * big, .4 * big, .055, .05, d); part(O, 'rbox', .16 * big, .012, .08 * big, .36 * big, .045, .04, d); part(O, 'cone', .34 * big, .01, .09 * big, .05, .1, .05, d, 0, 0, -Math.PI / 2);
  }
  function legs(B, L, q, hw, hz, len, w) {
    const s = q.sit, sw = Math.sin(q.ph) * .75 * q.run, foot = L.socks || shade(L.a, -.12);
    for (const x of [-1, 1]) {
      const f = joint(B, x * hw, len + .04 + .1 * s, hz, q.air ? .7 : x * sw * (1 - s)), fl = len * (1 + .28 * s); part(f, 'rbox', 0, -fl * .45, 0, w, fl * 1.1, w, L.a); part(f, 'rbox', 0, -fl * .9, .025, w * 1.12, w * .75, w * 1.4, foot);
      const b = joint(B, x * (hw + .03 * s), lerp(len + .04, .1, s), lerp(-hz, -hz + .02, s), q.air ? -.7 : lerp(-x * sw, -1.35, s)); part(b, 'rbox', 0, -len * .42, 0, w * 1.1, len * 1.1, w * 1.15, L.a); part(b, 'rbox', 0, -len * .9, .025, w * 1.12, w * .75, w * 1.4, foot);
    }
  }
  function beast(M, L, q, kind) {
    const dog = kind === 'dog', pony = kind === 'pony', drake = kind === 'drake', grif = kind === 'griffin', far = q.far, long = (L.long || 1) * (pony ? 1.05 : 1), len = .25 * (L.leg || 1) * (pony ? 1.45 : drake ? .75 : 1), hz = .2 * long, w = L.thin ? .1 : .125, s = q.sit, bob = Math.abs(Math.sin(q.ph)) * .04 * q.run + Math.sin(q.tm * 2.2 + q.seed) * .006;
    const bw = (L.thin ? .27 : .33) * (L.fluff ? 1.12 : 1), bh = (L.thin ? .25 : .3) * (L.fluff ? 1.1 : 1), by = len + bh * .5 + bob, bl = .58 * long;
    legs(M, L, q, bw * .32, hz, len, w);
    const C = joint(M, 0, by - .03 * s, -.03 * s, -.6 * s + (q.air ? -.15 : 0)); part(C, 'rbox', 0, 0, 0, bw, bh, bl, L.a); part(C, 'rbox', 0, -bh * .2, .05 * long, bw * .9, bh * .72, bl * .93, L.b);
    if (!far) {
      if (L.stripe) for (let i = -1; i <= 1; i++) part(C, 'rbox', 0, bh * .14, i * .15 * long, bw * 1.04, bh * .8, .05, L.stripe);
      if (L.spots) for (const [i, [x, y, z, r]] of [[.5, .2, .16, .13], [-.5, .1, -.02, .15], [.5, .05, -.17, .11], [-.18, .5, .12, .13], [.2, .5, -.12, .15], [-.5, .22, -.2, .1]].entries()) part(C, 'ball', x * bw, y * bh, z * long, Math.abs(x) > .4 ? .03 : r, Math.abs(x) > .4 ? r : .03, r, L.spots[i % 2], 0, 0, 0, L.stars ? .8 : 0);
      if (L.robot) { part(C, 'box', 0, bh * .5, 0, .1, .04, bl * .7, '#ff8a2a', 0, 0, 0, .5); for (const x of [-1, 1]) part(C, 'cyl', x * bw * .5, 0, .16, .12, .03, .12, '#38e8ff', 0, 0, Math.PI / 2, .7); }
      if (L.spikes || drake) for (let i = 0; i < 4; i++) part(C, 'cone', 0, bh * .56, .2 * long - i * .13 * long, .07, .12, .1, L.spikes || L.horn || L.wing, -.35);
    }
    /* tail */
    const wag = Math.sin(q.tm * (dog ? 11 : 2.6) + q.seed) * (dog ? .3 : .16) * (dog ? .5 + .5 * Math.max(s, q.joy) : 1), tz = -bl * .47, tc = L.tail || L.a;
    if (L.tails) { for (let i = 0; i < L.tails; i++) { const a = (i - (L.tails - 1) / 2) * .42; chain(joint(C, 0, bh * .2, tz, 0, 0, -a + wag * .4), 3, 0, 0, 0, -.75 + .55 * s, -.05 + Math.sin(q.tm * 1.8 + i) * .1, a * .2, .17, .13, .15, tc, L.tip); } }
    else if (L.stub || L.bunny) part(C, 'ball', 0, bh * .3, tz - .02, .13, .13, .13, L.b);
    else if (L.curl) chain(C, 3, 0, bh * .3, tz + .02, -.35, .95, wag * .5, .11, .13, .12, tc, L.b);
    else if (pony) for (let i = 0; i < 3; i++) chain(joint(C, (i - 1) * .04, bh * .3, tz, 0, 0, (i - 1) * .15 + wag), 3, 0, 0, 0, -1.5 - i * .1, -.45, wag * .3, .12, .07, .06, L.mane[i % 4]);
    else if (drake) { const J = chain(C, 4, 0, 0, tz + .03, -1.75 + .5 * s, .22, wag, .13, .15, .06, L.a); if (!far) part(J, 'cone', 0, .19, 0, .15, .16, .05, L.wing); }
    else if (grif) { const J = chain(C, 3, 0, bh * .2, tz, -.9, .25, wag, .12, .06, .06, L.a); part(J, 'ball', 0, .14, 0, .13, .16, .13, L.wing); }
    else chain(C, dog ? 3 : 4, 0, bh * .3, tz + .02, dog ? -.75 : -.95 + .5 * s, dog ? .12 : .32, wag, dog ? .11 : .115, L.fluff ? .13 : dog && !L.thin ? .11 : .07, L.fluff ? .12 : dog ? .06 : .06, tc, L.tip);
    if (L.wing) { const f = q.fly ? Math.sin(q.tm * 9 + q.seed) * .75 + .2 : .95 + Math.sin(q.tm * 2 + q.seed) * .06 + q.joy * Math.sin(q.tm * 16) * .4; for (const x of [-1, 1]) wing(C, bw * .4, bh * .4, .08, x, f, L, drake ? .9 : .85, far); }
    /* head or heads */
    const n = L.heads || 1, hy = by + bh * .32 + (pony ? .2 : .13) + .12 * s, hz2 = bl * .42 + .06 - .1 * s; if (pony) part(M, 'rbox', 0, by + bh * .35 + .08 * s, bl * .42 - .07 * s, .17, .34, .2, L.a, .45);
    for (let i = 0; i < n; i++) {
      const o = i - (n - 1) / 2, H = joint(M, o * .25, hy - Math.abs(o) * .06, hz2 - Math.abs(o) * .05, q.nod + Math.sin(q.tm * 1.7 + i * 2) * .03, q.look + o * .42, q.tilt + (n > 1 ? Math.sin(q.tm * 1.3 + i * 2.1) * .06 : 0)), hw = (n > 1 ? .3 : .38) * (L.fluff ? 1.06 : 1), hh = n > 1 ? .27 : .32, hd = n > 1 ? .27 : .3;
      if (n > 1) part(M, 'rbox', o * .17, by + bh * .3, bl * .38, .16, .24, .18, L.a, .3, 0, -o * .5);
      part(H, 'rbox', 0, 0, 0, hw, hh, hd, grif ? L.b : L.a); const mz = hd * .5;
      if (grif) { part(H, 'cone', 0, -.04, mz + .07, .13, .18, .13, '#f0a828', Math.PI / 2 + .25); for (const x of [-1, 1]) part(H, 'cone', x * .13, .19, -.02, .08, .16, .08, L.wing, -.3, 0, -x * .3); }
      else {
        const mw = dog || drake || pony ? .2 : .17, ml = pony ? .2 : drake ? .19 : dog ? .16 : .06, mc = L.mask || (drake || L.robot ? shade(L.a, .12) : L.b); part(H, 'rbox', 0, -.065, mz + ml * .4, mw * (n > 1 ? .85 : 1), .14, ml + .04, mc);
        if (drake) { if (!far) for (const x of [-1, 1]) part(H, 'ball', x * .05, -.02, mz + ml * .9 - .01, .03, .025, .03, '#2a1a1a'); } else if (!pony) part(H, 'ball', 0, -.02 - (dog ? 0 : .01), mz + ml * .9 + .01, dog ? .075 : .05, .045, .04, L.bunny || !dog && !L.mask ? '#e8808c' : '#1a1416', 0, 0, 0, .05);
        if (L.blaze && !far) part(H, 'rbox', 0, .07, mz - .01, .07, .19, .05, L.b); if (L.brows && !far) for (const x of [-1, 1]) part(H, 'ball', x * .09, .115, mz - .005, .07, .04, .03, L.brows);
        if (dog && !far && !L.robot) part(H, 'rbox', 0, -.135, mz + .1, .07, .03, .1 + .05 * q.joy, '#f07888', .35);
        if (!dog && !drake && !pony && !far) for (const x of [-1, 1]) for (const y of [0, 1]) part(H, 'box', x * .15, -.06 - y * .03, mz + .03, .13, .006, .006, '#ffffff', 0, x * .25, x * (.12 - y * .2), .5);
        const ec = L.ear || (L.robot ? L.b : L.a);
        for (const x of [-1, 1]) {
          if (L.bunny) { part(H, 'rbox', x * .09, .3, -.04, .09, .34, .06, ec, -.15 - q.run * .5, 0, -x * .16); if (!far) part(H, 'rbox', x * .09, .3, -.012, .05, .26, .03, '#f0b8b0', -.15 - q.run * .5, 0, -x * .16); if (!far) { part(H, 'rbox', x * .16, .24, .02, .03, .22, .03, L.antler, 0, 0, -x * .5); part(H, 'rbox', x * .2, .31, .02, .025, .11, .025, L.antler, 0, 0, x * .35); part(H, 'rbox', x * .25, .28, .02, .025, .1, .025, L.antler, 0, 0, -x * 1); } }
          else if (L.flop) part(H, 'rbox', x * (hw * .5 + .02), -.01, -.01, .06, .24, .15, L.ear || shade(L.a, -.22), 0, 0, x * (.14 + q.run * .5 * Math.abs(Math.sin(q.ph))));
          else if (drake) { part(H, 'cone', x * .11, .2, -.08, .08, .22, .08, L.horn || L.b, -.55, 0, -x * .22); part(H, 'cone', x * (hw * .5 + .05), .02, -.06, .13, .17, .04, L.wing, 0, 0, -x * 1.3); }
          else { const e = pony ? .1 : .15; part(H, 'cone', x * hw * .32, hh * .5 + e * .38, -.02, e, e * 1.35, e * .6, ec, 0, 0, -x * .12); if (!far) part(H, 'cone', x * hw * .32, hh * .5 + e * .3, .012, e * .55, e * .9, e * .45, L.robot ? '#38e8ff' : L.eyeGlow ? L.eye : '#e89a9a', 0, 0, -x * .12, L.robot || L.eyeGlow ? .6 : 0); }
        }
        if (pony) { part(H, 'cone', 0, .29, .08, .08, .34, .08, '#ffd878', .3, 0, 0, .35); for (let j = 0; j < 5; j++) part(H, 'ball', 0, .17 - j * .1, -.1 - (j > 1 ? .06 : j * .03), .12, .15, .15, L.mane[j % 4]); }
      }
      eyes(H, L, hw * (dog || drake ? .27 : .26), .045, mz - .005, (n > 1 ? .07 : .085), q); if (L.crown) crown(H, hh * .5 + .03, 0);
      if (L.stripe && !far) for (const x of [-1, 0, 1]) part(H, 'rbox', x * .08, hh * .46, .06, .03, .05, .16, L.stripe);
    }
    if (L.collar || L.scarf || L.bow) { const y = by + bh * .28 + .05 * s, z = bl * .4 - .07 * s; part(M, 'rbox', 0, y, z, bw * .92, .06, .2, L.collar || L.scarf || L.bow, .5); if (far) return; if (L.collar) part(M, 'ball', 0, y - .09, z + .13, .06, .06, .03, '#ffd040', 0, 0, 0, .2); if (L.scarf) part(M, 'rbox', .08, y - .1, z + .1, .09, .18, .03, L.scarf, -.2, 0, .2); if (L.bow) for (const x of [-1, 1]) part(M, 'cone', x * .05, y - .05, z + .13, .1, .1, .05, L.bow, 0, 0, x * Math.PI / 2); }
  }
  const BUILD = {
    cat: beast, dog: beast, drake: beast, pony: beast, griffin: beast,
    slime(M, L, q) { const p = q.run > .1 ? Math.sin(q.ph) : Math.sin(q.tm * 2.4 + q.seed) * .35, k = 1 + p * .16, y = Math.max(0, p) * .18 * q.run, w = .62 / Math.sqrt(k), h = .5 * k; part(M, 'ball', 0, y + h * .46, 0, w, h, w, L.a, 0, 0, 0, .15); part(M, 'ball', 0, y + h * .16, 0, w * 1.12, h * .32, w * 1.12, shade(L.a, -.1)); part(M, 'ball', -.12, y + h * .76, .1, .16, .08, .12, L.b, .4, 0, .4, .5); const H = joint(M, 0, y + h * .5, w * .4, 0, q.look * .3); eyes(H, L, .1, .03, .04, .1, q); if (!q.far) { part(H, 'rbox', 0, -.055, .065, .09, .03, .03, L.eye); part(M, 'cone', 0, y + h * .98, 0, .05, .14, .05, '#4a8a30', .25); part(M, 'ball', .06, y + h * 1.08, 0, .13, .04, .08, '#58b040', 0, 0, .35); } },
    golem(M, L, q) { const s = Math.sin(q.ph) * q.run, b = Math.abs(s) * .05; for (const x of [-1, 1]) { part(M, 'rbox', x * .13, .1, x * s * .12, .18, .22, .2, shade(L.a, -.18)); part(joint(M, x * .28, .46 + b, 0, -x * s * .9 - q.joy * 1.6), 'rbox', 0, -.12, 0, .15, .34, .17, shade(L.a, -.08), 0, 0, x * .15); } part(M, 'rbox', 0, .38 + b, 0, .44, .36, .34, L.a); const H = joint(M, 0, .66 + b, .03, q.nod, q.look, q.tilt); part(H, 'rbox', 0, 0, 0, .4, .28, .32, shade(L.a, .1)); part(H, 'rbox', 0, .13, -.02, .41, .08, .33, L.b); part(H, 'box', 0, .01, .155, .29, .1, .02, '#22262c'); eyes(H, { eye: L.eye, eyeGlow: 1 }, .075, .01, .16, .07, q); if (q.far) return; part(M, 'rbox', .13, .53 + b, .1, .2, .08, .18, L.b); part(H, 'cone', .08, .21, 0, .03, .1, .03, '#4a7a38'); part(H, 'ball', .08, .28, 0, .1, .07, .1, '#f08ab0', 0, 0, 0, .2); part(H, 'ball', .08, .29, .03, .04, .04, .06, '#ffe070', 0, 0, 0, .3); for (const x of [-1, 1]) part(M, 'box', x * .1, .4 + b, .172, .08, .02, .01, '#4a5056', 0, 0, x * .6); },
    ghost(M, L, q) { const H = joint(M, 0, .42, 0, q.run * .3 + q.nod, q.look * .5, Math.sin(q.tm * 1.6) * .06); part(H, 'ball', 0, .1, 0, .5, .52, .46, L.a, 0, 0, 0, .35); part(H, 'cyl', 0, -.06, 0, .49, .26, .45, L.a, 0, 0, 0, .35); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; part(H, 'cone', Math.cos(a) * .17, -.27 + Math.sin(q.tm * 4 + i * 1.7) * .025, Math.sin(a) * .155, .19, .24, .19, L.a, Math.PI, 0, 0, .35); } eyes(H, L, .09, .1, .215, .1, q); if (!q.far) { part(H, 'ball', 0, -.02, .215, .07, .09, .04, L.eye); for (const x of [-1, 1]) part(H, 'ball', x * .16, .03, .195, .07, .04, .03, '#ffa8c0', 0, 0, 0, .3); } const A = joint(H, .27, -.02, .1, 0, 0, Math.sin(q.tm * 2) * .12); part(A, 'ball', 0, 0, 0, .13, .1, .1, L.a, 0, 0, 0, .35); part(A, 'cyl', .02, -.09, .03, .015, .1, .015, '#3a3028'); part(A, 'cyl', .02, -.14, .03, .13, .03, .13, '#6a4a28'); part(A, 'cyl', .02, -.21, .03, .1, .12, .1, '#ffc850', 0, 0, 0, .95); part(A, 'cyl', .02, -.28, .03, .13, .03, .13, '#6a4a28'); part(H, 'ball', -.27, -.04, .08, .12, .1, .1, L.a, 0, 0, 0, .35); q.lamp = [.3, .22, .13]; },
    bird(M, L, q) { const B = joint(M, 0, .3, 0, q.fly ? .35 : -.1), f = q.fly ? Math.sin(q.tm * 12 + q.seed) * .8 + .15 : 1.15 + q.joy * Math.sin(q.tm * 18) * .5; part(B, 'ball', 0, 0, 0, .4, .4, .46, L.a, 0, 0, 0, .15); part(B, 'ball', 0, -.04, .06, .34, .32, .4, L.b, 0, 0, 0, .2); for (const x of [-1, 1]) { wing(B, .16, .06, .04, x, f, { wing: L.wing, a: '#ffd860' }, .85, q.far); if (!q.far) { part(B, 'cyl', x * .08, -.22, -.02, .025, .14, .025, '#e0a030', q.fly ? .9 : 0); part(B, 'rbox', x * .08, -.29, .02 - (q.fly ? .1 : 0), .07, .025, .1, '#e0a030'); } }
      for (let i = -1; i <= 1; i++) chain(joint(B, i * .06, .02, -.2, 0, 0, -i * .3), 3, 0, 0, 0, -1.75, -.12 + Math.sin(q.tm * 3 + i) * .1, i * .08, .15, .09, .07, i ? L.wing : L.a, L.b); const H = joint(M, 0, .55, q.fly ? .2 : .1, q.nod, q.look, q.tilt); part(H, 'ball', 0, 0, 0, .33, .32, .32, L.a, 0, 0, 0, .15); part(H, 'cone', 0, -.02, .19, .1, .14, .09, '#ffc030', Math.PI / 2 + .15); eyes(H, L, .09, .04, .13, .075, q); for (let i = -1; i <= 1; i++) part(H, 'cone', i * .05, .22, -.03, .08, .24 - Math.abs(i) * .05, .06, i ? L.wing : L.b, -.4, 0, -i * .4, .5); }
  };
  /* draw one pet on its own, for case reveals and pictures. st is optional and comes from step() */
  const still = { run: 0, ph: 0, sit: 0, look: 0, nod: 0, tilt: 0, joy: 0, seed: 1, air: false, fly: false, far: false };
  function show(key, M, tm = 0, st) {
    const p = ALL.get(key); if (!p) return; const L = p.look, q = Object.assign({}, still, { fly: !!FLY[p.build] }, st, { tm }); BUILD[p.build](M, L, q, p.build); if (!L.glow || q.far) return;
    const at = (x, y, z, w, h = w) => Mat.mul(M, T(x, y, z, w, h, w)); Gfx.glow('ball', at(0, .4, 0, 1.05, 1), L.glow, .08 + .03 * Math.sin(tm * 2)); if (q.lamp) Gfx.glow('ball', at(...q.lamp, .5), '#ffb040', .3);
    if (L.ember || L.stars) for (let i = 0; i < 6; i++) { const t = (tm * (L.ember ? .7 : .25) + i / 6) % 1, a = i * 2.4 + tm * (L.stars ? .8 : .3), r = .3 + .25 * (L.stars ? 1 : t); part(M, L.ember ? 'box' : 'ball', Math.cos(a) * r, L.stars ? .4 + .35 * Math.sin(i * 2 + tm) : .2 + t * .9, Math.sin(a) * r, .06 * (1 - t) + .01, .06 * (1 - t) + .01, .06 * (1 - t) + .01, L.stars ? '#e8f0ff' : i % 2 ? '#ffd040' : '#ff7020', a, a, 0, 1); }
  }

  /* ---------- following. The owner leaves a trail and the pet walks along it, so it goes round walls and through doors as they did ---------- */
  const mem = new WeakMap(), diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), GAP = 1.55, STEP = .35, LOST = 16;
  /* a: anything with x, y, z, ang, and optionally fx (showing off). o.ground(x, z, y): floor height there. o.ride: the owner is on
     a vehicle, so a pet that cannot fly sits behind them. o.seat: how high that is */
  function step(a, id, dt, o = {}) {
    const p = ALL.get(id); if (!p) { mem.delete(a); return; } const high = FLY[p.build] || 0, floor = o.ground || (() => 0); let s = mem.get(a);
    if (!s || s.id !== id || Math.hypot(a.x - s.x, a.z - s.z) > LOST || Math.abs(a.y - s.y) > LOST) {
      let seed = 0; for (const c of id + (a.n || '')) seed = (seed * 31 + c.charCodeAt(0)) % 997; const S = Math.sin(a.ang || 0), C = Math.cos(a.ang || 0), x = a.x - S * 1.1 + C * .5, z = a.z - C * 1.1 - S * .5;
      s = { id, x, z, y: a.y + high, vx: 0, vz: 0, vy: 0, ang: a.ang || 0, trail: [[a.x, a.z]], ph: seed, run: 0, sit: 0, idle: 0, look: 0, nod: 0, tilt: 0, joy: 0, hop: 0, seed: seed % 17, new: 1, air: false, fly: !!high, far: false }; mem.set(a, s);
    }
    dt = Math.min(dt, .1); if (s.new > 0) s.new = Math.max(0, s.new - dt * 2.5); s.joy += ((a.fx ? 1 : 0) - s.joy) * Math.min(1, dt * 6); const tr = s.trail, end = tr[tr.length - 1];
    if (o.ride && !high) { const S = Math.sin(a.ang), C = Math.cos(a.ang), b = o.back === undefined ? .75 : o.back, k = Math.min(1, dt * 14); s.x += (a.x - S * b - s.x) * k; s.z += (a.z - C * b - s.z) * k; s.x = clamp(s.x, a.x - 1.5, a.x + 1.5); s.z = clamp(s.z, a.z - 1.5, a.z + 1.5); s.y = a.y + (o.seat === undefined ? .55 : o.seat); s.ang += diff(a.ang, s.ang) * k; s.sit += (1 - s.sit) * k; s.run *= 1 - k; s.vy = s.look = 0; s.air = false; s.trail = [[a.x, a.z]]; s.rode = true; return; }
    if (s.rode) { s.rode = false; s.vy = 3; }
    if (Math.hypot(a.x - end[0], a.z - end[1]) > STEP) { tr.push([a.x, a.z]); if (tr.length > 60) tr.shift(); }
    /* the spot on the trail that is GAP behind the owner; points nearer than that are for later */
    while (tr.length > 1 && (Math.hypot(tr[0][0] - s.x, tr[0][1] - s.z) < .5 || Math.hypot(tr[1][0] - s.x, tr[1][1] - s.z) < Math.hypot(tr[0][0] - s.x, tr[0][1] - s.z))) tr.shift();
    const away = Math.hypot(a.x - s.x, a.z - s.z), go = away > GAP + (s.run > .15 ? 0 : .55), dx = tr[0][0] - s.x, dz = tr[0][1] - s.z, l = Math.hypot(dx, dz) || 1, v = go ? clamp((away - GAP) * 3.4 + 1.2, 0, 22) : 0;
    let tx = dx / l * v, tz = dz / l * v; if (away < .8 && away > .01) { tx = (s.x - a.x) / away * 1.6; tz = (s.z - a.z) / away * 1.6; } /* out from under their feet */
    const k = Math.min(1, dt * 9); s.vx += (tx - s.vx) * k; s.vz += (tz - s.vz) * k; s.x += s.vx * dt; s.z += s.vz * dt; const sp = Math.hypot(s.vx, s.vz); s.run += (clamp(sp / 4.5, 0, 1) - s.run) * Math.min(1, dt * 10); s.ph += dt * (4 + Math.min(sp, 9) * 2.1);
    if (sp > .4) { s.ang += diff(Math.atan2(s.vx, s.vz), s.ang) * Math.min(1, dt * 9); s.idle = 0; } else { s.idle += dt; const f = Math.atan2(a.x - s.x, a.z - s.z); if (Math.abs(diff(f, s.ang)) > 1.1 && s.idle > .5) s.ang += diff(f, s.ang) * Math.min(1, dt * 3); }
    s.sit += ((s.idle > 1.6 && !s.air && s.joy < .4 && !high ? 1 : 0) - s.sit) * Math.min(1, dt * 5);
    const f = Math.atan2(a.x - s.x, a.z - s.z), wander = Math.sin(s.idle * .5 + s.seed) > .35; s.look += (clamp(sp > .4 ? 0 : wander ? Math.sin(s.idle * .9 + s.seed) * .7 : diff(f, s.ang), -.9, .9) - s.look) * Math.min(1, dt * 4); s.nod += ((sp > .4 || wander ? 0 : -.22) - s.nod) * Math.min(1, dt * 4); s.tilt += ((s.idle > 3 && Math.sin(s.idle * .7) > .8 ? .3 : 0) - s.tilt) * Math.min(1, dt * 5);
    const g = floor(s.x, s.z, s.y);
    if (high) { const h = Math.max(g, a.y) + high + (o.ride ? .6 : 0); s.y += (h - s.y) * Math.min(1, dt * 5); }
    else { if (!s.air && s.joy > .5) { s.vy = 3.4; s.air = true; } if (g < s.y - .3) s.air = true; if (g > s.y) { s.y = !s.air && g - s.y < .6 ? lerp(s.y, g, Math.min(1, dt * 16)) : g; if (s.air) { s.air = false; s.vy = 0; } } else if (s.air) { s.vy -= 20 * dt; s.y += s.vy * dt; if (s.y <= g && s.vy <= 0) { s.y = g; s.vy = 0; s.air = false; } } else s.y = g; }
  }
  /* phones leave out the small parts sooner */
  const phone = matchMedia('(pointer:coarse)').matches, FAR = phone ? 9 : 15, GONE = phone ? 36 : 55;
  function draw(a, tm) {
    const s = mem.get(a); if (!s) return; const e = Gfx.cam.eye, d = Math.hypot(s.x - e[0], s.y - e[1], s.z - e[2]); if (d > GONE || d < .9) return; const p = Gfx.project(s.x, s.y + .4, s.z); if (p[2] < .3 && d > 3 || p[2] > 0 && d > 6 && (p[0] < -.25 * Gfx.w || p[0] > 1.25 * Gfx.w)) return; /* not on screen */
    s.far = d > FAR; const n = 1 - s.new * s.new, bob = s.fly ? Math.sin(tm * 2.6 + s.seed) * .07 : 0; const k = Math.max(.05, n); show(s.id, T(s.x, s.y + bob, s.z, k, k, k, s.ang), tm + s.seed, s);
  }
  Items.group({ id: 'pet', name: 'Pets', use: 'Take out', off: 'Send home' });
  Items.type('pet', { group: 'pet', view: { r: .62, y: .46, turn: .25 }, draw: (P, it, tm, st, M) => show(it.key, M, tm, st) });
  for (const c of CASES) Items.addCase({ id: c.id, name: c.name, group: 'pet', mul: c.mul, look: c.look, blurb: c.blurb, items: c.pets.map(([name, k]) => ['pet', name, k]) });
  const key = () => { const it = Items.active('pet'); return it ? it.key : ''; };
  return { CASES, ALL, key, show, step, draw, get: id => ALL.get(id), at: a => mem.get(a), forget: a => mem.delete(a) };
})();
