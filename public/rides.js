/* Crate Clash rides: skateboards, motorcycles, cars, mounts and dragons for the central hub. Load after items.js.
   Every model stands on y = 0, faces +z and is drawn from the shapes in gfx.js. Makers and models are invented. */
'use strict';
Items.group({ id: 'ride', name: 'Rides', use: 'Pick this ride', off: 'Put away' });

/* ---------- skateboards ---------- */
Items.type('board', { group: 'ride', view: { r: .8, y: .1, turn: 1.1 }, draw(P, d, tm, st) {
  const [deck, art, wheel] = d.c, r = (st.dist || 0) / .07; let lift = 0;
  if (d.hover) { lift = .12 + Math.sin(tm * 3) * .02; for (const z of [-.42, .42]) P('cyl', 0, .1 + lift - .06, z, .2, .05, .2, 0, 0, 0, wheel, .9); }
  P('box', 0, .15 + lift, 0, .3, .035, .9, 0, 0, 0, deck); for (const s of [-1, 1]) { P('box', 0, .185 + lift, s * .54, .28, .035, .24, 0, -s * .32, 0, deck); P('cyl', 0, .215 + lift, s * .645, .28, .035, .16, 0, -s * .32, 0, deck); }
  P('box', 0, .171 + lift, 0, .27, .008, .88, 0, 0, 0, '#17181a');
  /* the picture is on top, where people in the hub can see it */
  if (d.art === 0) for (const z of [-.24, 0, .24]) P('box', 0, .177 + lift, z, .27, .008, .09, .5, 0, 0, art, .2);
  if (d.art === 1) { P('box', 0, .177 + lift, 0, .07, .008, .88, 0, 0, 0, art, .2); }
  if (d.art === 2) for (let i = 0; i < 7; i++) P('cone', (i % 2 ? 1 : -1) * .07, .176 + lift, -.36 + i * .12, .13, .012, .13, 0, 0, 0, art, .35);
  if (d.art === 3) for (let i = 0; i < 9; i++) P('box', 0, .177 + lift, -.4 + i * .1, .27, .008, .1, 0, 0, 0, d.fade[Math.min(d.fade.length - 1, i * d.fade.length / 9 | 0)], .35);
  if (d.art === 4) { P('ball', 0, .178 + lift, .05, .22, .012, .2, 0, 0, 0, art, .3); P('box', 0, .178 + lift, -.09, .12, .01, .12, 0, 0, 0, art, .3); for (const s of [-1, 1]) P('ball', s * .05, .186 + lift, .05, .055, .01, .06, 0, 0, 0, '#17181a'); }
  if (!d.hover) for (const z of [-.36, .36]) { P('box', 0, .12, z, .09, .05, .12, 0, 0, 0, '#8a9096'); P('cyl', 0, .08, z, .03, .28, .03, 0, 0, Math.PI / 2, '#8a9096'); for (const s of [-1, 1]) { P('cyl', s * .125, .07, z, .14, .07, .14, 0, r, Math.PI / 2, wheel); P('cyl', s * .125, .07, z, .05, .076, .05, 0, r, Math.PI / 2, '#d8dce0'); } }
  if (d.flame) for (let i = 0; i < 3; i++) P('cone', (i - 1) * .08, .2 + lift, -.74, .07, .2 + .07 * Math.sin(tm * 17 + i * 2), .07, 0, -Math.PI / 2, 0, i === 1 ? '#ffe070' : '#ff7a1c', .9);
} });
Items.addCase({ id: 'boards', name: 'Skateboard', group: 'ride', mul: .8, look: ['#3a3f46', '#f0a030', 10, '#e0481c'], blurb: 'Boards to skate around the central hub.', items: [
  ['board', 'Corner Store', 0, { c: ['#b08050', '#d04030', '#e8e4da'], art: 0 }], ['board', 'Plain Maple', 0, { c: ['#c89a62', '#8a5a30', '#d8c060'], art: 1 }], ['board', 'Wet Paint', 0, { c: ['#2f6fae', '#f0f0f0', '#f0f0f0'], art: 0 }],
  ['board', 'Shark Teeth', 1, { c: ['#4a5a68', '#f4f4f4', '#e04848'], art: 2 }], ['board', 'Green Machine', 1, { c: ['#2c8a3c', '#d8f060', '#202020'], art: 1 }],
  ['board', 'Bone Yard', 2, { c: ['#5a2a80', '#f0e8d8', '#70e060'], art: 4 }], ['board', 'Sunset Strip', 2, { c: ['#e8306a', '#ffc02a', '#ffffff'], art: 3, fade: ['#5a24a8', '#a02c90', '#e8306a', '#ff8a3c', '#ffd050'] }],
  ['board', 'Hellrider', 3, { c: ['#2a0c0c', '#ff5a1c', '#ff7a1c'], art: 4, flame: 1 }], ['board', 'Zero Gravity', 4, { c: ['#e8ecf0', '#40f0ff', '#40f0ff'], art: 3, fade: ['#40f0ff', '#5a90ff', '#b050ff', '#ff50c0'], hover: 1 }]
] });
