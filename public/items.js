/* Crate Clash hub items: things from cases that are not weapon skins, such as rides and pets. Load after inventory.js, before shop.js.
   They are saved in the same Inventory as skins, with a key of "type/Name" and no wear (w is null). Inventory.all() gives them s: -1,
   so a screen that filters on s >= 0 shows weapon skins only. They are never in the crates of a match.

   To add your own, in a file loaded after this one:
     Items.group({ id: 'pet', name: 'Pets', use: 'Take out', off: 'Put away' });          a tab in the inventory; one item per group is in use
     Items.type('cat', { group: 'pet', view: { r: .6, y: .4 }, draw(P, it, tm, st) { P('ball', x, y, z, sx, sy, sz, ry, rx, rz, colour, glow); } });
     Items.addCase({ id: 'cats', name: 'Cats', group: 'pet', mul: 1, look: ['#5d6844', '#e6dfcc', 0, '#000000'], blurb: 'They follow you around the hub.',
       items: [['cat', 'Tabby', 0, { any: 'data' }], ...] });                               type, name, rarity 0 to 4, your own data
   Never rename an item once it has shipped: saved ones are found by type and name. Then:
     Items.of(key)             { key, type, name, k, v, group, case, ...your data }, or null for a weapon skin
     Items.part(key)           the same, and also { ..., group: 'gloves', g } for a pair of gloves, which is a weapon case skin that is worn
     Items.look(saved)         { name, img, rare, colour, wear } for a skin or an item, for any screen that lists both
     Items.active(group)       the saved item in use, or null     Items.use(group, id | null)     Items.on(fn) runs after every change
     Items.paint(key, matrix, tm, st)   draws it with its feet or wheels at the matrix's origin, facing +z */
'use strict';
const Items = (() => {
  const RARE = ['Common', 'Rare', 'Epic', 'Legendary', 'Exotic'], WORTH = [12, 32, 80, 190, 480]; /* dollars before the case's own multiplier */
  const groups = [], types = {}, cases = [], defs = new Map(), shots = new Map(), fns = new Set();
  const group = g => { groups.push(g); }, type = (id, t) => { types[id] = t; };
  function addCase(c) {
    c.pool = RARE.map(() => []); cases.push(c); c.kind = [c.name, c.mul, ...c.look];
    c.items.forEach(([t, name, k, data]) => { const d = { ...data, key: t + '/' + name, type: t, name, k, group: types[t].group, case: c.id }; const n = c.pool[k].length; d.v = Math.round(WORTH[k] * c.mul * (1 + .12 * n)); if (defs.has(d.key)) throw Error('two items are called ' + d.key); defs.set(d.key, d); c.pool[k].push(d.key); });
  }
  const of = key => defs.get(key) || null, caseOf = id => cases.find(c => c.id === id) || null;
  /* like of(), but also for gloves, which are weapon case skins that are worn: { key, type, name, k, group: 'gloves', g: their place in Body.GLOVES } */
  const gloves = new Map(SKINS.filter(isGlove).map(s => [s[0] + '/' + s[1], { key: s[0] + '/' + s[1], type: s[0], name: s[1], k: s[6], group: 'gloves', g: Body.GLOVES.findIndex(q => q && q.type === s[0] && q.name === s[1]) }]));
  const part = key => of(key) || gloves.get(key) || null;
  /* an opened item, from the shop's odds. A rarity the case does not have passes its chance to the one below */
  function roll(c, k, r = Math.random) { while (k > 0 && !c.pool[k].length) k--; const p = c.pool[k], d = defs.get(p[r() * p.length | 0]); return { s: -1, key: d.key, k: d.k, w: null, v: d.v }; }

  /* ---------- drawing ---------- */
  function paint(key, B, tm = 0, st = {}) {
    const d = of(key); if (!d) return;
    types[d.type].draw((m, x, y, z, sx, sy, sz, ry, rx, rz, col, em) => Gfx.draw(m, Mat.mul(B, T(x, y, z, sx, sy, sz, ry, rx, rz)), col, em), d, tm, st, B);
  }
  /* the same thing as a rough, still model, for the back of a crowd */
  const rough = new Map(); function plain(key, B) { let l = rough.get(key); if (!l) { if (!Gfx.ok || !of(key)) return; rough.set(key, l = Gfx.plain(() => paint(key, T(0, 0, 0), .6, { v: 4, dist: 1 }))); } for (const q of l) Gfx.draw(q.m, B, q.c, q.e); }
  /* a photo taken with the game's own renderer. Call it from an event, not in the middle of drawing a frame */
  function photo(key, r, y, fn) {
    if (shots.has(key)) return shots.get(key); if (!Gfx.ok || !Armory.ready) return ''; const c = Gfx.cam, old = { ...c, eye: [...c.eye], at: [...c.at] }, gl = $('gl'); let url = '';
    try {
      Object.assign(c, { eye: [r * 3, y + r * 1.5, r * 3.6], at: [0, y, 0], need: 0, base: gl.width > gl.height ? .42 : 2 * Math.atan(Math.tan(.21) * gl.height / gl.width), top: '#4a555d', bot: '#2b3236', rays: 0, ox: 0, oy: 0, dim: 1, sun: null, sh: null, sky: null }); Gfx.setCam(); fn(); Gfx.flush(0);
      const o = document.createElement('canvas'); o.width = 360; o.height = 240; const s = Math.min(gl.width, gl.height), h = s * 2 / 3; o.getContext('2d').drawImage(gl, (gl.width - s) / 2, (gl.height - h) / 2, s, h, 0, 0, 360, 240); url = o.toDataURL('image/jpeg', .88); shots.set(key, url);
    } catch (e) { console.error(e); } Object.assign(c, old); return url;
  }
  function icon(key) { const d = of(key), v = d && types[d.type].view; return d ? photo(key, v.r, v.y, () => paint(key, T(0, 0, 0, 1, 1, 1, v.turn || 0), .6, { photo: 1 })) : ''; }
  /* the case, open, with its best item standing behind it */
  function caseIcon(id) {
    const c = caseOf(id), key = [...c.pool].reverse().find(p => p.length)[0], v = types[of(key).type].view;
    return photo('case:' + id, 1.5, .85, () => { crate(-.1, 0, .5, c.look[0], 1, 0, 0, .8, '#ffd9a0', c.kind); const s = 1.05 / v.r; paint(key, T(.15, 1.25 - v.y * s * .55, -.1, s, s, s, (v.turn || 0) + .15), .6, { photo: 1 }); });
  }
  function look(q) {
    const d = of(q.key); if (d) return { name: d.name, img: icon(d.key), rare: RARE[d.k], colour: RAR[d.k][1], wear: '' };
    const s = SKINS.findIndex(x => x[0] + '/' + x[1] === q.key), r = RAR[q.k] || RAR[0], w = WEAR[q.w]; return { name: q.key.slice(q.key.indexOf('/') + 1), img: s < 0 ? '' : iconURL(s), rare: s < 0 ? r[0] : rareOf(SKINS[s]), colour: r[1], wear: w ? w[0] : '' };
  }

  /* ---------- what is in use, kept in this browser as { group: saved id } ---------- */
  let mem = null; const load = () => { if (mem) return mem; try { mem = JSON.parse(localStorage.ccUse || '{}'); } catch { } return mem = mem && typeof mem === 'object' && !Array.isArray(mem) ? mem : {}; };
  function active(g) { const id = load()[g]; if (!id) return null; const it = Inventory.all().find(q => q.id === id), d = it && part(it.key); return d && d.group === g ? it : null; }
  function use(g, id) { mem = { ...load(), [g]: id || undefined }; try { localStorage.ccUse = JSON.stringify(mem); } catch { } for (const f of [...fns]) f(g); }
  addEventListener('storage', e => { if (e.key === 'ccUse') { mem = null; for (const f of [...fns]) f(''); } });
  const mine = g => Inventory.all().filter(q => g ? (part(q.key) || {}).group === g : of(q.key));
  return { RARE, groups, cases, types, photo, group, type, addCase, caseOf, of, part, roll, paint, plain, icon, caseIcon, look, active, use, mine, on: f => { fns.add(f); return () => fns.delete(f); } };
})();
