/* Easter eggs: five things hidden around the hub and Brooklyn. Looking closely at one pays coins once, and the fifth find pays extra.
   Load after shop.js, hub.js, props.js and brooklyn.js, and before decor.js, which leaves room around them. They stay off the map and the compass on purpose.
   Finds are kept with the claimed challenges in localStorage.ccShop (Shop.once), so they follow an account. Never change an id.
   To add one: a row in LIST and its drawing in ART. All designs and names here are our own. */
'use strict';
const Eggs = window.Eggs = (() => {
  const EACH = 250, ALL = 1500, DONE = 'oe-all';
  /* x, z, turn: where it stands. solid: width, depth, height. at: where to stand, in its own space, when that is not right in front */
  const LIST = [
    { id: 'oe-mc', name: 'The Owl MC', clue: 'He plays to an empty alley, right behind the loudest house in the hub.', x: 4, z: -104.4, turn: 0, solid: [1.9, 1.5, 3.4], at: [0, 1.3] },
    { id: 'oe-hare', name: 'Duskhopper', clue: 'Long ears and a soft glow, in the corner furthest from the crowd.', x: -103.2, z: -103.2, turn: Math.PI / 4, solid: [.9, 1.3, 1.2], at: [0, 1.4] },
    { id: 'oe-suv', name: 'Moorhauler V8', clue: 'Too much engine for the avenue. Somebody parked it between the warehouses and the flats.', x: -146, z: 116, turn: .12, solid: [2.2, 4.9, 1.8], at: [0, 3] },
    { id: 'oe-duck', name: 'Captain Puddle', clue: 'A small yellow captain. The sea was too big, so look for calmer water.', x: -158, z: -87.6, turn: 0, at: [0, 3.2], r: 3 },
    { id: 'oe-crate', name: 'The Snoring Crate', clue: 'It sleeps behind the shops, where the train is only a rumble.', x: 179, z: -34, turn: -Math.PI / 2, solid: [1.5, 1.2, 1.2], at: [0, 1.4] }
  ];
  for (const e of LIST) e.F = Hub.frame(e.x, e.z, e.turn, 'egg');
  const has = id => Shop.has(id), found = () => LIST.filter(e => has(e.id)).length;

  /* ---------- still(D): drawn once. move(D, tm, e): every frame. D takes what Hub.section's p.draw takes ---------- */
  const X = Math.PI / 2, ART = {
    /* a bronze statue in a long coat, with a jade owl mask, on a stack of records */
    'oe-mc': { still(D) {
      const B = '#8a6a3e', K = '#6e5230', J = '#3fae8a', G = '#e8c060';
      for (let i = 0; i < 4; i++) { D('cyl', 0, .1 + i * .2, 0, 1.8 - i * .08, .17, 1.8 - i * .08, '#1b1d20'); D('cyl', 0, .1 + i * .2, 0, .7, .176, .7, ['#c9483c', '#3f7fc0', '#d8a030', '#7a4ab0'][i]); }
      for (const s of [-1, 1]) { D('box', s * .15, .93, .06, .2, .22, .4, K); D('cyl', s * .14, 1.25, 0, .22, .6, .22, K); }
      D('cone', 0, 1.62, -.02, .95, 1.5, .75, B); D('rbox', 0, 1.95, 0, .66, .66, .4, B); D('box', 0, 1.75, .2, .05, .9, .04, G); for (const s of [-1, 1]) D('box', s * .13, 2.18, .2, .1, .34, .06, K, 0, 0, 0, s * .4);
      D('cyl', -.42, 1.9, 0, .17, .7, .17, B, 0, 0, 0, -.25); D('ball', -.5, 1.55, .02, .17, .17, .17, K); D('cyl', .4, 2.02, .1, .17, .42, .17, B, 0, 0, 0, .5); D('cyl', .36, 2.1, .3, .15, .46, .15, B, 0, 0, X * .8); D('cyl', .27, 2.2, .42, .06, .3, .06, '#2a2d31', 0, 0, .3); D('ball', .27, 2.37, .4, .15, .15, .15, '#c8ccd0');
      D('ball', 0, 2.53, 0, .42, .46, .42, K); D('cyl', 0, 2.72, -.01, .82, .04, .82, B); D('cyl', 0, 2.84, -.02, .44, .24, .44, B); D('cyl', 0, 2.75, -.02, .46, .06, .46, J);
      D('ball', 0, 2.52, .1, .38, .4, .28, J); for (const s of [-1, 1]) { D('cyl', s * .09, 2.57, .235, .15, .03, .15, G, .2, 0, X); D('cyl', s * .09, 2.57, .25, .08, .03, .08, '#15181a', 0, 0, X); D('cone', s * .16, 2.7, .12, .1, .2, .08, J, 0, 0, 0, -s * .5); } D('cone', 0, 2.47, .26, .08, .13, .08, G, .2, 0, Math.PI);
      D('box', 0, .42, .93, .8, .26, .04, G, .15);
    } },
    /* a plum hare with feathered moth ears and teal crescents that breathe light */
    'oe-hare': { move(D, tm, e) {
      const P = '#5a2e5e', L = '#8a5088', C = '#48e0c8', b = Math.sin(tm * 1.8) * .012, g = .55 + .4 * Math.sin(tm * 1.8), q = Math.sin(tm * .6) * .35;
      D('ball', 0, .4 + b, -.12, .62, .66 + b, .8, P); D('ball', 0, .42, .2, .46, .5, .4, L); D('ball', 0, .5, -.56, .28, .28, .28, '#e8d0e0'); for (const s of [-1, 1]) { D('ball', s * .24, .2, -.22, .24, .36, .5, P); D('rbox', s * .16, .07, .22, .15, .13, .36, L); }
      const H = e.F.sub(0, .22, q).draw; H('ball', 0, .92 + b, 0, .42, .4, .44, P); H('ball', 0, .85 + b, .17, .24, .18, .2, L); H('ball', 0, .89 + b, .27, .06, .05, .05, '#2a1230');
      for (const s of [-1, 1]) {
        H('ball', s * .13, .96 + b, .16, .09, .12, .09, '#f4b860', .5); H('ball', s * .135, .96 + b, .2, .04, .09, .03, '#2a1230');
        for (let i = 0; i < 4; i++) H('ball', s * (.12 + i * .075), 1.2 + i * .16 + b, -.06 - i * .03, .2 - i * .02, .3, .07, i % 2 ? L : P, 0, 0, 0, -s * (.35 + Math.sin(tm * 1.1 + s) * .05)); H('ball', s * .4, 1.73 + b, -.16, .08, .08, .06, C, g);
        for (let i = 0; i < 5; i++) { const a = (i - 2) * .42; D('ball', s * (.27 + Math.cos(a) * .035), .44 + Math.sin(a) * .15, -.16 + Math.cos(a) * .15, .045, .075, .075, C, g); }
      }
    } },
    /* a tall fast SUV of no real make: moss green, bronze wheels, one wide mouth with upright bars */
    'oe-suv': { still(D) {
      const G = '#3f5a3c', K = '#16191b', W = '#22303a', Z = '#a8763a', R = '#e03a30', S = '#fff0c8';
      D('rbox', 0, .78, 0, 1.98, .72, 4.7, G); D('box', 0, .42, 0, 1.9, .2, 4.4, K); D('rbox', 0, 1.12, 1.35, 1.8, .24, 1.8, G); for (const s of [-1, 1]) D('box', s * .42, 1.25, 1.3, .3, .05, 1.2, K);
      D('rbox', 0, 1.42, -.62, 1.7, .72, 2.9, W); D('rbox', 0, 1.77, -.72, 1.6, .12, 2.5, G); D('box', 0, 1.42, .7, 1.56, .72, .06, W, 0, 0, -.62); D('box', 0, 1.86, -2, 1.55, .07, .5, K); for (const z of [.35, -.72, -1.75]) for (const s of [-1, 1]) D('box', s * .84, 1.45, z, .06, .62, .13, G);
      D('box', 0, .82, 2.33, 1.25, .42, .08, K); for (let i = -4; i <= 4; i++) D('box', i * .14, .82, 2.38, .04, .36, .04, Z, .1); D('box', 0, .48, 2.32, 1.7, .16, .12, K);
      for (const s of [-1, 1]) {
        for (const y of [.92, 1.02]) D('box', s * .79, y, 2.3, .3, .05, .12, S, .9); D('box', s * .6, .98, -2.34, .66, .09, .06, R, .8); D('box', s * .95, .84, -2.3, .06, .3, .1, R, .8); for (const x of [.5, .72]) D('cyl', s * x, .44, -2.34, .15, .16, .15, '#9aa0a4', 0, 0, X);
        D('rbox', s * 1.1, 1.28, .62, .26, .17, .14, K); D('box', s * .8, 1.87, -.7, .06, .07, 2.2, K);
        for (const z of [-1.45, 1.5]) { D('cyl', s * .86, .42, z, .98, .3, .98, K, 0, 0, 0, X); D('cyl', s * .88, .4, z, .8, .3, .8, '#0e1011', 0, 0, 0, X); D('cyl', s * .9, .4, z, .56, .3, .56, Z, 0, 0, 0, X); D('cyl', s * .91, .4, z, .15, .32, .15, K, 0, 0, 0, X); for (let i = 0; i < 3; i++) D('box', s * 1.06, .4, z, .02, .5, .06, '#6a4820', 0, 0, i * Math.PI / 3); }
      }
      D('box', 0, .62, 2.38, .5, .13, .03, '#e8e4d8', .1); D('box', 0, .7, -2.37, .5, .13, .03, '#e8e4d8', .1);
    } },
    /* a rubber duck in a captain's cap, going round in a small circle */
    'oe-duck': { move(D, tm, e) {
      const a = tm * .35, F = e.F.sub(Math.sin(a) * .7, Math.cos(a) * .5, a + X), y = .24 + Math.sin(tm * 2) * .03, Y = '#ffd030', d = F.draw;
      d('ball', 0, y, 0, .62, .46, .8, Y); d('ball', 0, y + .16, -.38, .26, .24, .3, Y); d('ball', 0, y + .4, .2, .44, .42, .42, Y); d('ball', 0, y + .36, .43, .22, .09, .2, '#f07a28'); for (const s of [-1, 1]) { d('ball', s * .28, y + .06, -.04, .12, .28, .44, '#f0b820'); d('ball', s * .11, y + .46, .36, .07, .09, .06, '#17191c'); }
      d('cyl', 0, y + .62, .17, .36, .12, .36, '#f6f4ee'); d('cyl', 0, y + .57, .18, .38, .05, .38, '#24406a'); d('box', 0, y + .55, .38, .28, .03, .16, '#17191c'); d('ball', 0, y + .61, .37, .07, .07, .04, '#e8b840', .3);
    } },
    /* a wooden crate asleep under a blanket. Its lid is its mouth */
    'oe-crate': { move(D, tm) {
      const o = (Math.sin(tm * 1.3) + 1) / 2, W = '#a87848', K = '#6e4a2a';
      D('box@wood', 0, .4, 0, 1.3, .76, 1, W); for (const s of [-1, 1]) { D('box', s * .6, .4, .5, .13, .78, .06, K); D('box', s * .28, .56, .515, .2, .035, .02, '#1c1410'); D('box', s * .28, .53, .515, .06, .05, .02, '#1c1410'); } D('box', 0, .78, 0, 1.2, .02, .92, '#2a1a12');
      D('box@wood', 0, .86 + o * .07, -.02, 1.36, .13, 1.06, W, 0, 0, -o * .13); D('rbox', 0, .24, 0, 1.44, .42, 1.14, '#4a6ab0'); for (const x of [-.42, 0, .42]) D('box', x, .24, 0, .12, .4, 1.15, '#e8d8a0'); D('cone', .3, 1.1 + o * .07, -.05, .4, .45, .4, '#c84a4a', 0, 0, 0, -.4); D('ball', .41, 1.3 + o * .07, -.05, .13, .13, .13, '#f4f0e8');
    }, words(e, tm) { for (let i = 0; i < 3; i++) { const u = (tm * .35 + i / 3) % 1; e.F.say('Z', -.3 - u * .4, 1.2 + u * 1.3, 0, 12 + u * 12, `rgba(255,255,255,${(1 - u).toFixed(2)})`); } } }
  };

  /* ---------- finding one ---------- */
  function find(e) {
    if (!Shop.once(e.id, EACH)) return toast(e.name + '. You found this one already');
    const n = found(), all = n === LIST.length && Shop.once(DONE, ALL), me = Hub.me; Snd.coin(2); if (all) Snd.knife(); if (me) Bits.burst(e.x, 2, e.z, all ? 90 : 45, ['#ffc040', '#93d562', '#4aa8e8'], 6);
    toast(all ? `You found ${e.name}, the last easter egg! ${EACH} coins, and ${ALL.toLocaleString('en-US')} more for all five` : `Easter egg found: ${e.name}. ${EACH} coins, ${n} of ${LIST.length} found`);
  }
  for (const e of LIST) { if (e.solid) e.F.solid(0, 0, ...e.solid); e.F.thing({ id: e.id, x: e.at[0], z: e.at[1], r: e.r || 2, y: 1.4, label: () => has(e.id) ? e.name : 'Take a closer look', use: () => find(e) }); }
  const seen = (e, d) => Hub.near(e.x, e.z, d) && Hub.inView(e.x, e.z, 3);
  Hub.world({
    draw(tm) { for (const e of LIST) { if (!seen(e, 55) || Hub.unseen(e.x, 1, e.z)) continue; const a = ART[e.id]; if (a.still) { if (!e.bake && Gfx.ok) e.bake = Gfx.bake(() => a.still(e.F.draw)); if (e.bake) Gfx.batch(e.bake); } if (a.move) a.move(e.F.draw, calm.matches ? 1 : tm, e); } },
    words(tm) { for (const e of LIST) if (ART[e.id].words && seen(e, 20)) ART[e.id].words(e, calm.matches ? 1 : tm); }
  });

  /* for the Challenges tab of the case shop: a clue for each, and its name once found */
  function html() {
    const n = found(); return `<h3>Easter eggs</h3><p class="lead">Five things are hidden in the hub and in Brooklyn. They are not on the map. Walk up to one and look closer. ${n} of ${LIST.length} found.</p><ul class="chal">${LIST.map(e => { const f = has(e.id); return `<li class="${f ? 'paid' : ''}"><span><b>${f ? e.name : 'Not found yet'}</b><small>${e.clue}</small></span>${f ? '<em>Found</em>' : Shop.amount(EACH)}</li>`; }).join('')}<li class="${has(DONE) ? 'paid' : ''}"><span><b>Find all five</b><span class="bar"><i style="width:${n / LIST.length * 100}%"></i></span><small>${n} of ${LIST.length}</small></span>${has(DONE) ? '<em>Collected</em>' : Shop.amount(ALL)}</li></ul>`;
  }
  return { LIST, html, find, found, coins: id => id === DONE ? ALL : LIST.some(e => e.id === id) ? EACH : 0 };
})();
