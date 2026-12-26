/* Crate Clash wardrobe: hair, clothes, extras, glasses, capes, sneakers and backpacks from twelve hub cases, and the Character tab where they are put on.
   Load after items.js and before shop.js, which sets the prices. The menu, the shop and the hub are only used once every file is in. The models and their numbers are in body.js: the numbers below are places in
   its lists: h HAIR, f FITS, x EXTRAS, e EYES, c CAPES, s KICKS, b BAGS. Gloves are skins from weapon cases (skins.js) and only worn from here. Never rename an item: saved ones are found by type and name.
   What is worn is folded into Me.h, which everyone already receives as the hat, so it shows in matches and in the hub. */
'use strict';
const Wardrobe = (() => {
  const GROUPS = [['hair', 'Hair', 'Hair'], ['outfit', 'Clothes', 'Clothes'], ['extra', 'Accessories', 'Accessory'], ['eyes', 'Glasses', 'Glasses'], ['cape', 'Capes', 'Cape'], ['shoes', 'Sneakers', 'Sneakers'], ['bag', 'Backpacks', 'Backpack'], ['gloves', 'Gloves', 'Gloves']], SLOT = { hair: 'h', outfit: 'f', extra: 'x', eyes: 'e', cape: 'c', shoes: 's', bag: 'b', gloves: 'g' }, DUMMY = '#8b939d';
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

  const only = (g, n) => Body.pack(0, ...GROUPS.map(q => q[0] === g ? n : 0)), torso = (B, look, tm) => { const { HIP, arm } = Body; Body.draw(B, { Up: T(0, HIP, 0), legs: [], arms: [arm(1, .4, -.08, .05), arm(-1, -.4, -.08, .05)], wind: .3 }, DUMMY, look, tm); };
  Items.type('eyes', { group: 'eyes', view: { r: 1.05, y: 1.0, turn: .25 }, draw: (P, d, tm, st, B) => head(Mat.mul(B, T(0, .95, 0, 1.3)), only('eyes', d.e), tm) });
  Items.type('cape', { group: 'cape', view: { r: 1, y: .62, turn: 3.6 }, draw: (P, d, tm, st, B) => figure(B, only('cape', d.c), tm) });
  Items.type('bag', { group: 'bag', view: { r: .86, y: .98, turn: 3.75 }, draw: (P, d, tm, st, B) => torso(Mat.mul(B, T(0, -.15, 0, 1.25)), only('bag', d.b), tm) });
  /* a pair on their own, one turned a little */
  Items.type('shoes', { group: 'shoes', view: { r: .74, y: .34, turn: 1.75 }, draw(P, d, tm, st, B) { for (const s of [1, -1]) Body.kicks(Mat.mul(B, T(s * .27, .33, s * .12, 2.5, 2.5, 2.5, s * .12)), d.s, tm); } });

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
  add('shades', 'Shady Business', .75, ['#2c5a6c', '#ffd23c', 1, '#17181d'], 'Glasses, shades and goggles. The future is bright.', [
    ['eyes', 'Block Shades', 0, { e: 1 }], ['eyes', 'Sunset Rounds', 0, { e: 2 }], ['eyes', 'Movie Night 3D', 0, { e: 3 }], ['eyes', 'Patrol Aviators', 1, { e: 4 }], ['eyes', 'Heart Eyes', 1, { e: 5 }], ['eyes', 'Party Shutters', 1, { e: 6 }],
    ['eyes', 'Star Struck', 2, { e: 7 }], ['eyes', 'Powder Goggles', 2, { e: 8 }], ['eyes', 'Pixel Cool', 3, { e: 9 }], ['eyes', 'Cyber Visor', 4, { e: 10 }]]);
  add('capes', 'Caped Crew', .85, ['#8c1c2c', '#ffd23c', 3, '#2c1016'], 'Capes for heroes, counts and drifters.', [
    ['cape', 'Hero Red', 0, { c: 1 }], ['cape', 'Squire Capelet', 0, { c: 2 }], ['cape', 'Forest Cloak', 0, { c: 3 }], ['cape', 'Thunder Cape', 1, { c: 4 }], ['cape', 'Lone Star', 1, { c: 5 }], ['cape', 'Torn Drifter', 1, { c: 6 }],
    ['cape', 'Night Count', 2, { c: 7 }], ['cape', 'Royal Ermine', 2, { c: 8 }], ['cape', 'Ember Cape', 3, { c: 9 }], ['cape', 'Galaxy Cape', 4, { c: 10 }]]);
  add('hightops', 'Court Legends', .9, ['#c8202c', '#ffffff', 5, '#17181d'], 'Basketball high-tops with a lightning bolt on the side.', [
    ['shoes', 'Tip-Off Red', 0, { s: 1 }], ['shoes', 'Baseline Blue', 0, { s: 2 }], ['shoes', 'Blacktop Grey', 0, { s: 3 }], ['shoes', 'Buzzer Gold', 1, { s: 4 }], ['shoes', 'Vintage Pine', 1, { s: 5 }], ['shoes', 'Lavender Lob', 1, { s: 6 }],
    ['shoes', 'Cotton Candy Dunk', 2, { s: 7 }], ['shoes', 'Midnight Ember', 2, { s: 8 }], ['shoes', 'Championship Gold', 3, { s: 9 }], ['shoes', 'Overtime Glow', 4, { s: 10 }]]);
  add('runners', 'Street Runners', .9, ['#ff8a1f', '#ffffff', 7, '#22252c'], 'Low runners with air in the heel.', [
    ['shoes', 'Fresh White', 0, { s: 11 }], ['shoes', 'City Black', 0, { s: 12 }], ['shoes', 'Pavement Grey', 0, { s: 13 }], ['shoes', 'Red Light', 1, { s: 14 }], ['shoes', 'Bridge Blue', 1, { s: 15 }], ['shoes', 'Mocha Mile', 1, { s: 16 }],
    ['shoes', 'Volt Sprint', 2, { s: 17 }], ['shoes', 'Bubble Pop', 2, { s: 18 }], ['shoes', 'Chrome Dash', 3, { s: 19 }], ['shoes', 'Afterburner', 4, { s: 20 }]]);
  add('packs', 'Packed Up', .8, ['#4a7a44', '#e8e0c8', 9, '#22301f'], 'Backpacks for school, the trail and orbit.', [
    ['bag', 'Blue Daypack', 0, { b: 1 }], ['bag', 'Canvas Rucksack', 0, { b: 2 }], ['bag', 'Pink Mini', 0, { b: 3 }], ['bag', 'Trail Pack', 1, { b: 4 }], ['bag', 'Guitar Case', 1, { b: 5 }], ['bag', 'Turtle Shell', 1, { b: 6 }],
    ['bag', 'Teddy Pack', 2, { b: 7 }], ['bag', 'Courier Cube', 2, { b: 8 }], ['bag', 'Rocket Pack', 3, { b: 9 }], ['bag', 'Crystal Pack', 4, { b: 10 }]]);
  add('loud', 'Loud Packs', .95, ['#17181d', '#3cff9c', 11, '#ff3cac'], 'Streetwear backpacks with teeth, flames and drips.', [
    ['bag', 'Paint Drip', 0, { b: 11 }], ['bag', 'Checker Flash', 0, { b: 12 }], ['bag', 'Bolt Bag', 0, { b: 13 }], ['bag', 'Fang Grin', 1, { b: 14 }], ['bag', 'Flame Lick', 1, { b: 15 }], ['bag', 'Watching You', 1, { b: 16 }],
    ['bag', 'Deep Sea Bite', 2, { b: 17 }], ['bag', 'Winged Grin', 2, { b: 18 }], ['bag', 'Golden Jaws', 3, { b: 19 }], ['bag', 'Neon Fangs', 4, { b: 20 }]]);
  /* original heroes in the spirit of the big comic worlds: no real names, emblems or logos */
  add('heroes', 'Cape and Cowl', 1, ['#2f6fe0', '#ffd23c', 3, '#a3222e'], 'Superhero suits: flyers, sprinters, night watchers and a crew that trusts none of them.', [
    ['outfit', 'Off the Books', 0, { f: 21 }], ['outfit', 'Rooftop Acrobat', 0, { f: 22 }], ['outfit', 'Redline Sprinter', 0, { f: 23 }], ['outfit', 'First Flight', 1, { f: 24 }], ['outfit', 'Old Guard', 1, { f: 25 }], ['outfit', 'Gargoyle', 1, { f: 26 }],
    ['outfit', 'Star Envoy', 2, { f: 27 }], ['outfit', 'Daybreak', 2, { f: 28 }], ['outfit', 'Company Hero', 3, { f: 29 }], ['outfit', 'Forge Armor', 4, { f: 30 }]]);

  /* ---------- what I wear ---------- */
  const worn = g => { const it = Items.active(g); return it ? Items.part(it.key) : null; };
  function sync() {
    const v = Body.wear(Me.h, Body.pack(Body.read(Me.h).hat, ...GROUPS.map(([g]) => { const d = worn(g); return d ? d[SLOT[g]] : 0; }))); if (v === Me.h) return; Me.h = v; changed();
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
    const L = Body.read(Me.h), now = [L.skin, L.head, L.print, L.paint], dots = (id, l, on) => `<div class="wearcol">${l.map(([n, c], i) => `<button data-menu="${id}:${i}" style="background:${c || COLORS[Me.c][1]}" title="${n}" aria-label="${n}" aria-pressed="${i === on}">${c ? '' : '<span aria-hidden="true">Auto</span>'}</button>`).join('')}</div>`;
    const cards = (id, l, on) => `<div class="wearpick">${l.map(([n], i) => `<button data-menu="${id}:${i}" aria-pressed="${i === on}">${thumb(id, i)}<b>${n}</b></button>`).join('')}</div>`; setTimeout(develop, 60);
    return `<div class="wearme">${portrait()}<div><h3>Skin colour: ${Body.SKINTONES[L.skin][0]}</h3>${dots('skin', Body.SKINTONES, now[0])}<h3>Hat</h3><div class="wearhat">${HATS.map((n, i) => `<button data-menu="hat:${i}" aria-pressed="${L.hat === i}">${n}</button>`).join('')}</div>
    <h3>Head crate</h3>${cards('head', Body.HEADS, now[1])}<h3>Pattern</h3>${L.print ? dots('paint', Body.PAINTS, now[3]) : ''}${cards('print', Body.PRINTS, now[2])}
    <h3>Player colour</h3><p class="fine">For your name, your stand, plain clothes and your marks in minigames. If two players in a match have the same one, the second gets the next free colour.</p>${dots('col', COLORS, Me.c)}</div></div>
    ${GROUPS.map(row).join('')}<p class="fine">Gloves come from the ${CRATES.filter((_, i) => glovesIn(i)).map(q => q[0]).join(', ').replace(/, ([^,]*)$/, ' and $1')} weapon cases, everything else from the cases below. Everyone sees what you wear, in the hub and in matches.</p><div class="wearcases">${Items.cases.filter(c => c.group === 'outfit').map(c => `<button data-menu="case:${c.id}">${Shop.pic(c.id)}<b>${esc(c.name)}</b><small>${Shop.price[c.id].toLocaleString('en-US')} coins</small></button>`).join('')}</div>`;
  }
  /* heads and patterns on a plain figure. Each is photographed once, one at a time, so that opening the menu stays quick */
  const PARTS = ['skin', 'head', 'print', 'paint'], shots = new Map(), thumb = (id, i) => { const u = shots.get(id + i); return u ? `<img alt="" src="${u}">` : `<i data-shot="${id}:${i}"></i>`; };
  let busy = 0;
  function develop() {
    if (busy) return; const e = document.querySelector('#menu [data-shot]'); if (!e) return; const [id, i] = e.dataset.shot.split(':'), look = Body.shaped(id === 'print' ? Body.shaped(0, 3, 4) : 0, PARTS.indexOf(id), +i), url = Items.photo('part:' + id + i, .95, 0, () => drawHead(T(0, -.02, 0, 1.3, 1.3, 1.3, .35), DUMMY, look, .6, {}));
    delete e.dataset.shot; if (url) { shots.set(id + i, url); const m = document.createElement('img'); m.alt = ''; m.src = url; e.replaceWith(m); } busy = setTimeout(() => { busy = 0; develop(); }, 16);
  }
  /* a photo of me as I look now */
  const portrait = () => { const k = 'me:' + Me.c + ':' + Me.h, url = Items.photo(k, 1.9, 1.24, () => drawChar(0, 0, 0, .55, Me.c, Me.h, .6)); return url ? `<img class="wearpic" alt="Your character" src="${url}">` : ''; };
  function click(id) {
    const i = id.indexOf(':'), a = id.slice(0, i), b = id.slice(i + 1); if (a === 'case') { $('menu').close(); if (G.g) return toast('Leave the match first to open cases'); return Shop.show(b); } const part = PARTS.indexOf(a); if (a === 'col') Me.c = colour(+b); else if (a === 'hat') Me.h = Body.wear(Me.h, Body.worn(Me.h) - Body.read(Me.h).hat + +b); else if (part >= 0) Me.h = Body.shaped(Me.h, part, +b); else return Items.use(a, b || null);
    if (Hub.me) Hub.me.c = Me.c; changed();
  }
  return { html, click, sync };
})();
