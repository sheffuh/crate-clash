/* Crate Clash wardrobe: anime hair, clothes and extras from five hub cases, and the Character tab where they are put on.
   Load after items.js and before shop.js, which sets the prices. The menu, the shop and the hub are only used once every file is in. The models and their numbers are in body.js: h, f and x below are places in
   Body.HAIR, Body.FITS and Body.EXTRAS. Never rename an item: saved ones are found by type and name.
   What is worn is folded into Me.h, which everyone already receives as the hat, so it shows in matches and in the hub. */
'use strict';
const Wardrobe = (() => {
  const GROUPS = [['hair', 'Hair', 'Hair'], ['outfit', 'Clothes', 'Clothes'], ['extra', 'Accessories', 'Accessory']], DUMMY = '#8b939d';
  for (const [id, name] of GROUPS) Items.group({ id, name, use: 'Wear', off: 'Take off' });
  /* on a plain figure, for cases, pictures and live openings */
  const head = (B, look, tm) => drawHead(B, DUMMY, look, tm, {});
  /* the clothes on their own, on a body without a head, so they are easy to see */
  function figure(B, look, tm) {
    const { HIP, leg, arm } = Body; Body.draw(B, { Up: T(0, HIP, 0), legs: [leg(1, 0, HIP, 0, .15, 0, .04), leg(-1, 0, HIP, 0, -.15, 0, -.02)], arms: [arm(1, .42, -.06, .1), arm(-1, -.42, -.06, .1)], wind: .15 }, DUMMY, look, tm);
  }
  Items.type('hair', { group: 'hair', view: { r: 1.35, y: 1.02, turn: .4 }, draw: (P, d, tm, st, B) => head(Mat.mul(B, T(0, .95, 0, 1.25)), Body.pack(0, d.h, 0, 0), tm) });
  Items.type('outfit', { group: 'outfit', view: { r: 1, y: .62, turn: .3 }, draw: (P, d, tm, st, B) => figure(B, Body.pack(0, 0, d.f, 0), tm) });
  Items.type('extra', { group: 'extra', view: { r: 1.15, y: 1.02, turn: .3 }, draw(P, d, tm, st, B) { const w = Body.EXTRAS[d.x]; if (w.h) head(Mat.mul(B, T(0, .95, 0, 1.25)), Body.pack(0, 0, 0, d.x), tm); else figure(Mat.mul(B, T(0, .2, 0, 1.25, 1.25, 1.25, /wings|blades/.test(w.t[0][0]) ? 2.6 : 0)), Body.pack(0, 0, 0, d.x), tm); } });

  const add = (id, name, mul, look, blurb, items) => Items.addCase({ id, name, group: 'outfit', mul, look, blurb, items });
  add('shonen', 'Shonen Heroes', .8, ['#c85a1c', '#ffe08a', 2, '#24408c'], 'Big hair, training clothes and a hero to grow into.', [
    ['hair', 'Night Spikes', 0, { h: 1 }], ['hair', 'Rival Ponytail', 0, { h: 2 }], ['outfit', 'White Belt Gi', 0, { f: 2 }],
    ['hair', 'Golden Sweep', 1, { h: 3 }], ['outfit', 'Turtle Peak Gi', 1, { f: 1 }], ['extra', 'Fighter Headband', 1, { x: 1 }],
    ['outfit', 'Crimson Tracksuit', 2, { f: 3 }], ['extra', 'Heroic Scarf', 2, { x: 2 }], ['hair', 'Final Form Blaze', 3, { h: 4 }], ['outfit', 'Champion of Dawn', 4, { f: 4 }]]);
  add('magical', 'Magical Girls', .85, ['#c85a94', '#fff0f8', 4, '#7a2c5a'], 'Ribbons, frills and starlight.', [
    ['hair', 'Violet Bob', 0, { h: 6 }], ['outfit', 'Harbour Sailor', 0, { f: 5 }], ['extra', 'Cat Ears', 0, { x: 3 }],
    ['hair', 'Moonlit Buns', 1, { h: 7 }], ['outfit', 'Cafe Maid', 1, { f: 7 }],
    ['hair', 'Candy Twin Tails', 2, { h: 5 }], ['outfit', 'Heartlight Dress', 2, { f: 6 }], ['extra', 'Angel Halo', 2, { x: 4 }], ['hair', 'Dream Drills', 3, { h: 8 }], ['outfit', 'Celestial Gown', 4, { f: 8 }]]);
  add('shadow', 'Blade and Shadow', .85, ['#2a2c34', '#c8302c', 6, '#0d0e12'], 'Wandering swords, hidden villages and one demon lord.', [
    ['hair', 'Ronin Topknot', 0, { h: 9 }], ['hair', 'Long Braid', 0, { h: 11 }], ['outfit', 'Wandering Ronin', 0, { f: 10 }],
    ['hair', 'Silver Shag', 1, { h: 10 }], ['outfit', 'Leaf Shadow Vest', 1, { f: 9 }], ['extra', 'Fox Mask', 1, { x: 5 }],
    ['outfit', 'Slayer Haori', 2, { f: 11 }], ['extra', 'Twin Katana', 2, { x: 6 }], ['hair', 'Crimson Mane', 3, { h: 12 }], ['outfit', 'Demon Lord Robe', 4, { f: 12 }]]);
  add('academy', 'Academy Days', .75, ['#28406c', '#f2f2ea', 8, '#141c30'], 'Uniforms, delinquents and the student council.', [
    ['hair', 'Bed Head', 0, { h: 13 }], ['outfit', 'Class Blazer', 0, { f: 13 }], ['outfit', 'After School Hoodie', 0, { f: 14 }],
    ['hair', 'Delinquent Pompadour', 1, { h: 14 }], ['extra', 'Round Glasses', 1, { x: 7 }], ['extra', 'Mystery Eyepatch', 1, { x: 8 }],
    ['hair', 'Midnight Princess', 2, { h: 15 }], ['outfit', 'Gang Leader Coat', 2, { f: 15 }], ['outfit', 'Council President', 3, { f: 16 }], ['hair', 'Aurora Flow', 4, { h: 16 }]]);
  add('neon', 'Neon Idols', 1, ['#2a1c50', '#3cd8ff', 10, '#ff3cac'], 'Stage lights, pilot suits and hair that glows.', [
    ['hair', 'Mint Bob', 0, { h: 17 }], ['hair', 'Volt Spikes', 0, { h: 18 }], ['outfit', 'Hazard Streetwear', 0, { f: 17 }],
    ['outfit', 'Center Stage', 1, { f: 20 }], ['extra', 'Oni Horns', 1, { x: 9 }],
    ['hair', 'Synth Twin Tails', 2, { h: 19 }], ['outfit', 'Pilot Suit', 2, { f: 18 }], ['outfit', 'Neon Runner', 3, { f: 19 }], ['extra', 'Hologram Wings', 3, { x: 10 }], ['hair', 'Prism Mane', 4, { h: 20 }]]);

  /* ---------- what I wear ---------- */
  const worn = g => { const it = Items.active(g); return it ? Items.of(it.key) : null; };
  function sync() {
    const h = worn('hair'), f = worn('outfit'), x = worn('extra'), v = cleanLook(Body.pack(Me.h & 7, h ? h.h : 0, f ? f.f : 0, x ? x.x : 0)); if (v === Me.h) return; Me.h = v; changed();
  }
  function changed() { save(); if (Hub.me) Hub.me.h = Me.h; if (!(typeof Show !== 'undefined' && Show.on)) { me2room(); ui(true); } }
  Items.on(sync);
  /* something worn can be sold, traded or bet away */
  for (const n of ['remove', 'hold']) { const f = Inventory[n]; Inventory[n] = (...a) => { const r = f(...a); sync(); return r; }; }
  addEventListener('DOMContentLoaded', () => { if (typeof Menu !== 'undefined') Menu.tab({ id: 'look', name: 'Character', at: 1, html, click }); sync(); });

  /* ---------- the Character tab ---------- */
  function html() {
    const row = ([g, , name]) => { const on = Items.active(g), seen = new Map(); for (const q of Items.mine(g)) if (!seen.has(q.key) || on && q.id === on.id) seen.set(q.key, q);
      return `<h3>${GROUPS.find(q => q[0] === g)[1]}</h3>${seen.size ? `<ul class="wearlist"><li><button data-menu="${g}:" aria-pressed="${!on}"><i></i><b>None</b><small>${name === 'Clothes' ? 'Plain clothes' : 'Nothing on'}</small></button></li>${[...seen.values()].map(q => { const l = Items.look(q); return `<li style="--c:${l.colour}"><button data-menu="${g}:${esc(q.id)}" aria-pressed="${!!on && on.id === q.id}"><img alt="" src="${l.img}"><b>${esc(l.name)}</b><small>${l.rare}</small></button></li>`; }).join('')}</ul>` : `<p class="fine">None yet.</p>`}`; };
    return `<div class="wearme">${portrait()}<div><h3>Crate colour</h3><div class="wearcol">${COLORS.map((c, i) => `<button data-menu="col:${i}" style="background:${c[1]}" aria-label="${c[0]}" aria-pressed="${i === Me.c}"></button>`).join('')}</div><h3>Hat</h3><div class="wearhat">${HATS.map((n, i) => `<button data-menu="hat:${i}" aria-pressed="${(Me.h & 7) === i}">${n}</button>`).join('')}</div></div></div>
    ${GROUPS.map(row).join('')}<p class="fine">Hair, clothes and accessories come from the cases below. Everyone sees what you wear, in the hub and in matches.</p><div class="wearcases">${Items.cases.filter(c => c.group === 'outfit').map(c => `<button data-menu="case:${c.id}">${Shop.pic(c.id)}<b>${esc(c.name)}</b><small>${Shop.price[c.id].toLocaleString('en-US')} coins</small></button>`).join('')}</div>`;
  }
  /* a photo of me as I look now */
  const portrait = () => { const k = 'me:' + Me.c + ':' + Me.h, url = Items.photo(k, 1.5, 1.08, () => drawChar(0, 0, 0, .55, Me.c, Me.h, .6)); return url ? `<img class="wearpic" alt="Your character" src="${url}">` : ''; };
  function click(id) {
    const i = id.indexOf(':'), a = id.slice(0, i), b = id.slice(i + 1); if (a === 'case') { $('menu').close(); if (G.g) return toast('Leave the match first to open cases'); return Shop.show(b); } if (a === 'col') Me.c = colour(+b); else if (a === 'hat') Me.h = cleanLook(Me.h - (Me.h & 7) + +b); else return Items.use(a, b || null);
    if (Hub.me) Hub.me.c = Me.c; changed();
  }
  return { html, click, sync };
})();
