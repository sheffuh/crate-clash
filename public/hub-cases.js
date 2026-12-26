/* Live case openings: four places in the middle of the hub where a case from the shop is opened in front of everyone.
   Load after hub.js and before showroom.js. Works with every case the shop sells: weapon cases (a number), the knife cases (an id, skins.js) and hub cases (an id, items.js).
   The opener pays and gets the items before anything moves, then shares live: [turn, case, [key, rarity, wear, value], seed, landed, place, more, fast],
   where more lists the other items when up to Shop.MOST cases are opened together. In here ds is all of them and d the most valuable.
   Each page spins the same reel from that seed, starting when it hears of it, and best: the best item the person opened here today. */
'use strict';
const LiveCases = (() => {
  const PADS = 4, FAR = 6.6, SHAKE = .5, HIT = 40, END = o => calm.matches ? .8 : o.fast ? 1.5 : 6.2, REST = 25; /* REST: seconds after landing until the place is freed */
  const num = n => n.toLocaleString('en-US'), runs = new Map(), told = new Map(); let many = 1, P = null, pads = [], now = [], own = null, mode = null, watch = null, best = null, turn = 0, sure = false, quiet = 0, shows = false;

  /* ---------- what others share is checked before use ---------- */
  function item(q) {
    if (!Array.isArray(q) || typeof q[0] !== 'string') return null; const o = Items.of(q[0]); if (o) return { key: o.key, s: -1, k: o.k, w: null, v: o.v };
    const s = SKINS.findIndex(x => x[0] + '/' + x[1] === q[0]); return s < 0 ? null : { key: q[0], s, k: SKINS[s][6], w: clamp(q[2] | 0, 0, WEAR.length - 1), v: clamp(+q[3] || 0, 0, 1e4) };
  }
  const pack = d => [d.key, d.k, d.w, d.v], kind = c => knifeCase(c) ? knifeCase(c).kind : typeof c === 'string' ? (Items.caseOf(c) || {}).kind : Number.isInteger(c) ? CRATES[c] : null;
  function read(p) { const v = p.v; if (!Array.isArray(v) || !kind(v[1])) return null; const ds = [v[2], ...(Array.isArray(v[6]) ? v[6].slice(0, Shop.MOST - 1) : [])].map(item); if (ds.includes(null)) return null; const d = finest(ds); return { id: p.id, me: p.me, a: p.a, n: p.me ? 'You' : p.n, turn: v[0], c: v[1], d, ds, fast: !!v[7], seed: v[3] >>> 0, down: !!v[4], pad: clamp(v[5] | 0, 0, PADS - 1) }; }
  const finest = l => l.reduce((a, b) => b.v > a.v ? b : a), total = l => l.reduce((t, d) => t + d.v, 0), cases = (c, n) => n > 1 ? n + ' ' + Shop.title(c) + 's' : 'a ' + Shop.title(c);
  /* the reel: the same on every screen */
  function reel(c, seed, d) { const r = rng(seed), l = []; for (let i = 0; i < HIT + 6; i++) l.push(Shop.open1(c, r)); l[HIT] = d; return l; }

  /* ---------- who is opening what. Two people at one place at once: the later id moves to the next free one ---------- */
  function look() {
    const t = performance.now(), used = new Set(), l = []; for (const p of Hub.peers('live')) { const o = read(p); if (!o) continue; let k = 0; while (k < PADS && used.has((o.pad + k) % PADS)) k++; if (k === PADS) continue; o.pad = (o.pad + k) % PADS; used.add(o.pad); l.push(o); }
    for (const id of runs.keys()) if (!l.some(o => o.id === id)) runs.delete(id);
    for (const o of l) {
      let r = runs.get(o.id); if (!r || r.turn !== o.turn || r.seed !== o.seed) { runs.set(o.id, r = { turn: o.turn, seed: o.seed, t, L: o.ds.map((d, i) => reel(o.c, o.seed + i * 7919 >>> 0, d)), tick: -1, hit: false }); start(o); }
      /* the opener's reel stopped well before mine, as when I came in halfway */
      if (o.down && t - r.t < END(o) * 1000 - 700) r.t = t - END(o) * 1000 + 300; o.r = r; o.t = (t - r.t) / 1000;
      const u = clamp((o.t - SHAKE) / (END(o) - SHAKE), 0, 1), j = (rng(o.seed ^ 77)() - .5) * .6; o.pos = 2 + (HIT - 2 + j) * (1 - Math.pow(1 - u, 4)); o.done = o.t >= END(o);
    }
    now = l;
  }
  const main = () => { if (!now.length) return null; const at = own && now.find(o => o.me) || null; if (at) return at; const e = Gfx.cam.eye; return now.reduce((b, o) => { const f = q => { const x = pads[q.pad]; return (x.x - e[0]) ** 2 + (x.z - e[2]) ** 2; }; return !b || f(o) < f(b) ? o : b; }, null); };
  const close = (d = 22) => !!Hub.me && Math.hypot(Hub.me.x, Hub.me.z) < d;
  function start(o) { if (o.me || close() || watch) return; const t = performance.now(); if (t - (told.get(o.id) || -1e9) < 45000) return; told.set(o.id, t); toast(o.n + ' is opening ' + cases(o.c, o.ds.length) + ' on the plaza'); }
  function landed(o) {
    const q = Items.look(o.d), p = pads[o.pad]; if (close(40) || watch) { Snd.land(o.d.k); if (o.d.k === KNIFE) Snd.knife(); Bits.burst(p.x, 2.6, p.z, 14 + o.d.k * 16, [q.colour, '#ffffff', SUN], 7); } if (o.me && o.d.k >= 3) buzz(150);
    if (!o.me && o.d.k >= 3 && !close() && !watch) toast(`${o.n} opened ${q.name}, worth ${usd(o.d.v)}`);
  }
  function step(p, dt) {
    look(); const m = main(); for (const o of now) { const n = Math.round(o.pos); if (n !== o.r.tick) { o.r.tick = n; if (o === m && !o.done && (close(24) || watch)) Snd.tick(); } if (o.done && !o.r.hit) { o.r.hit = true; landed(o); } }
    if (own) { const o = now.find(q => q.me); if (o && o.done && !own.done) finish(); if (own && own.done && performance.now() - own.done > REST * 1000) Hub.release(mode); }
    if (watch) { quiet = now.length ? 0 : quiet + dt; if (quiet > 6) { toast('No more openings right now'); Hub.release(watch); } }
    const s = canWatch(); if (s !== shows) { shows = s; Show.ui(true); }
  }

  /* ---------- opening one ---------- */
  const busy = i => now.find(o => o.pad === i);
  function choose(i) {
    const list = [...CRATES.keys(), ...KNIFE_CASES.map(c => c.id), ...Items.cases.map(c => c.id)].sort((a, b) => Shop.price[a] - Shop.price[b]);
    Hub.sheet('Open a case live', () => { const have = Shop.coins; return `<p class="fine">Everyone nearby sees what you get. You have ${num(have)} coins.</p><div class="seg many" role="group" aria-label="How many to open at once">${[...Array(Shop.MOST)].map((_, i) => `<button data-hub="n${i + 1}" aria-pressed="${many === i + 1}">${i + 1}</button>`).join('')}</div>${Shop.fastHTML('data-hub="fast"')}<ul class="livepick">${list.map(c => { const p = Shop.price[c] * many; return `<li><button data-hub="${typeof c === 'number' ? '#' + c : 'c:' + esc(c)}" ${knifeCase(c) ? 'class="vipcase" ' : ''}style="--c:${kind(c)[2]}" ${have < p ? 'disabled' : ''}>${Shop.pic(c)}<b>${esc(Shop.title(c))}</b><span>${num(p)} coins</span></button></li>`; }).join('')}</ul><p class="fine">Need coins? Sell skins or finish challenges in the case shop. The odds are the same there.</p>`; },
      id => { if (id === 'fast') { Shop.setFast(!Shop.fast); return Show.ui(true); } if (/^n\d$/.test(id)) { many = clamp(+id[1], 1, Shop.MOST); return Show.ui(true); } const c = id[0] === '#' ? +id.slice(1) : id.slice(2); if (!kind(c)) return; look(); if (busy(i)) { i = [0, 1, 2, 3].find(k => !busy(k)); if (i === undefined) return toast('All four places are taken. Wait for one to finish.'); } Hub.sheet(null); open(c, i, many); });
  }
  function open(c, i, n = 1) {
    if (own && !own.done) return; const r = Shop.buyCase(c, n); if (!r) return toast(Shop.coins < Shop.price[c] * n ? 'You need more coins for ' + (n > 1 ? 'that many cases' : 'that case') : 'That case could not be opened. You kept your coins.');
    const seed = Math.random() * 4294967296 >>> 0, again = !!mode; own = { c, ds: r.all.map(q => q.d), ids: r.all.map(q => q.id), d: finest(r.all.map(q => q.d)), fast: Shop.fast, seed, pad: i, done: 0, left: true, turn: ++turn }; sure = false;
    if (!again) {
      const p = pads[i], me = Hub.me; [me.x, me.z] = p.at(2.3, .9); me.y = .3; me.vx = me.vy = me.vz = 0; me.ang = p.rot - .5;
      mode = Hub.take({ id: 'livecase', exit: 'Step down', noStick: true, hud, click, move() { }, aim: () => cam(own ? place() : i), leave: stop });
    }
    if (!share(0)) { const l = names(own.ds); Hub.release(mode); return toast('Could not show it to the others. You got ' + l + '.'); } look(); Show.ui(true);
  }
  const share = down => Hub.share('live', [own.turn, own.c, pack(own.ds[0]), own.seed, down, own.pad, own.ds.slice(1).map(pack), own.fast ? 1 : 0]), names = l => l.map(d => Items.look(d).name).join(', '), place = () => (now.find(o => o.me) || own).pad;
  function finish() { own.done = performance.now(); share(1); if (Show.refresh) Show.refresh(); if (!best || own.d.v > best.v) { best = own.d; Hub.share('best', pack(best)); } Show.ui(true); }
  function stop() {
    const o = own, p = pads[o ? place() : 0], me = Hub.me; mode = own = null; Hub.share('live', null); if (!o) return; if (!o.done) { toast('You got ' + names(o.ds) + '. ' + (o.ds.length > 1 ? 'They are' : 'It is') + ' in your inventory.'); if (Show.refresh) Show.refresh(); } [me.x, me.z] = p.at(0, 4); me.y = 0;
  }
  function hud() {
    if (!own) return ''; if (!own.done) return `<b class="livecase">${esc(Shop.title(own.c))}${own.ds.length > 1 ? ' x' + own.ds.length : ''}</b>`; const d = own.d, q = Items.look(d), n = own.ds.length, p = Shop.price[own.c] * n, few = Shop.coins < p;
    if (n > 1) return `<div class="livewon five" style="--c:${q.colour}"><b>${n} cases, worth ${usd(total(own.ds))}</b><ul>${[...own.ds].sort((a, b) => b.v - a.v).map(d => { const l = Items.look(d); return `<li style="--c:${l.colour}">${esc(l.name)} <span>${usd(d.v)}</span></li>`; }).join('')}</ul><span class="said">${own.left ? 'They are in your inventory.' : 'Sold.'}</span><p><button class="big" data-hub="again" ${few ? 'disabled' : ''}>${few ? 'Not enough coins' : `Open ${n} more for ${num(p)}`}</button>${own.left ? `<button data-hub="sell">${sure ? 'Really sell all?' : 'Sell all for ' + num(own.ds.reduce((t, d) => t + Shop.worth(d.v), 0))}</button>` : ''}</p></div>`;
    return `<div class="livewon" style="--c:${q.colour}"><b>${esc(q.name)}</b><span>${q.wear ? q.wear + ' ' + q.rare.toLowerCase() : q.rare}, worth ${usd(d.v)}. ${own.left ? 'It is in your inventory.' : 'Sold.'}</span><p><button class="big" data-hub="again" ${few ? 'disabled' : ''}>${few ? 'Not enough coins' : 'Open another for ' + num(p)}</button>${own.left ? `<button data-hub="sell">${sure ? 'Really sell?' : 'Sell for ' + num(Shop.worth(d.v))}</button>` : ''}</p></div>`;
  }
  function click(id) {
    if (!own || !own.done) return; if (id === 'again') return open(own.c, place(), own.ds.length);
    if (id === 'sell' && own.left) { own.done = performance.now(); if (own.ds.some(d => d.k >= 3) && !sure) { sure = true; return; } let coins = 0; for (const id of own.ids) { const it = Inventory.remove(id); if (it) coins += Shop.worth(it.v); } if (!coins) return toast('That is not in your inventory any more'); own.left = false; Shop.earn(coins); Snd.coin(1); if (Show.refresh) Show.refresh(); }
  }

  /* ---------- the camera in front of a place, for the opener and for people watching from elsewhere ---------- */
  function cam(i) { const p = pads[i], tall = tallView(), [x, z] = p.at(tall ? 0 : -.6, tall ? 11.5 : 9), [X, Z] = p.at(0, 0); Object.assign(Gfx.cam, { eye: [x, 3.7, z], at: [X, 2.75, Z], need: tall ? 3.3 : 2.6 }); }
  const canWatch = () => now.length > 0 && !close() && !Hub.mode;
  Hub.action({ id: 'watch', label: () => 'Watch opening' + (touch ? '' : ' (V)'), key: 'KeyV', show: canWatch, use() {
    if (!canWatch()) return; let i = now[0].pad; quiet = 0; const me = Hub.me; me.vx = me.vy = me.vz = 0; me.y = Hub.ground(me.x, me.z, me.y);
    watch = Hub.take({ id: 'watch', exit: 'Stop watching', noStick: true, hideMe: true, move() { }, aim() { if (now.length && !busy(i)) i = now[0].pad; cam(i); }, leave() { watch = null; } });
  } });

  /* ---------- drawing ---------- */
  /* any item, about `size` across, turned to face ry */
  function draw1(d, x, y, z, size, ry, em, tm) { const o = Items.of(d.key); if (!o) return Hub.item(SKINS[d.s], x, y, z, size, ry, em); const v = Items.types[o.type].view, s = size * .95 / v.r; Items.paint(o.key, T(x, y - v.y * s, z, s, s, s, ry + (v.turn || 0)), tm, { photo: 1 }); }
  const face = p => Math.atan2(Gfx.cam.eye[0] - p.x, Gfx.cam.eye[2] - p.z);
  function one(o, big, tm) {
    const p = pads[o.pad], k = kind(o.c), col = RAR[o.d.k][1], open = o.done ? clamp((o.t - END(o)) / .9, 0, 1) : 0; crate(p.x, .32, p.z, k[2], open, o.done ? 0 : clamp(o.t * 2, .15, 1), tm, 1, col, k);
    const f = Hub.frame(p.x, p.z, face(p));
    const N = o.ds.length; if (o.done) {
      const e = 1 - Math.pow(1 - clamp((o.t - END(o) - .25) / .8, 0, 1), 3), gap = Math.min(1.6, 4.4 / N), size = N > 1 ? gap * .42 : .95;
      if (e > .02) o.ds.forEach((d, i) => { const [X, Z] = f.at((i - (N - 1) / 2) * gap * e, 0); draw1(d, X, 1.2 + e * 1.65, Z, size * e, f.rot + Math.sin(tm * 1.3) * .6, .5, tm); if (N > 1) f.draw('box', (i - (N - 1) / 2) * gap * e, 1.2 + e * 1.65 - size * .75, 0, gap * .84 * e, .06, .06, RAR[d.k][1], .9); }); Gfx.glow('beam', T(p.x, 2.7, p.z, 2, 4 * e, 2), col, .07 + .04 * o.d.k); return; }
    /* a reel that faces whoever is looking. Only the nearest one shows its neighbours, because items are costly to draw */
    /* several reels sit above each other, smaller, and only weapon skins, which are one draw each, get neighbours then */
    const z = [1, 1, .8, .66, .55, .48][N], gap = 1.6 * z, n = Math.round(o.pos), side = !big ? 0 : N === 1 ? tallView() ? 1 : 2 : o.ds[0].s >= 0 ? 1 : 0, high = 1.24 * z, y0 = N === 1 ? 3.35 : 3.3 + (N - 1) / 2 * high;
    o.r.L.forEach((L, j) => {
      const y = y0 - j * high; for (let i = n - side; i <= n + side; i++) { const d = L[i]; if (!d) continue; const x = (i - o.pos) * gap, mid = clamp(1 - Math.abs(x) / gap, 0, 1); f.draw('box', x, y, -.35, 1.52 * z, 1.12 * z, .06, '#3a434a', .3); f.draw('box', x, y - .52 * z, -.3, 1.52 * z, .09 * z, .06, RAR[d.k][1], .9); const [X, Z] = f.at(x, 0); draw1(d, X, y + .03, Z, (.42 + mid * .08) * z, f.rot, 1, tm); }
    });
    for (const s of [-1, 1]) f.draw('box', 0, s > 0 ? y0 + .72 * z : y0 - (N - 1) * high - .72 * z, -.2, .1, .22 * z, .1, '#ffffff', 1);
  }
  Hub.section('stage', {
    setup(p) {
      P = p; pads = [...Array(PADS)].map((_, i) => { const a = i * Math.PI / 2, q = p.sub(Math.sin(a) * FAR, Math.cos(a) * FAR, a); q.solid(0, 0, 3, 3, .3); q.solid(0, 0, 1.6, 1.2, 1.3);
        q.thing({ id: 'open' + i, x: 0, z: 2.3, r: 2.3, y: 1.9, label: 'Open a case live', show: () => !busy(i), use: () => choose(i) }); return q; }); p.solid(0, 0, 1.7, 1.7, .9);
    },
    still(p) {
      for (const q of pads) { q.draw('cyl', 0, .15, 0, 3.8, .3, 3.8, '#22272c'); q.draw('ring', 0, .3, 0, 3.9, .7, 3.9, '#d98a1f', .8); q.draw('box', 0, .1, 1.95, 1.4, .2, .5, '#3a4149'); }
      p.draw('cyl', 0, .45, 0, 1.7, .9, 1.7, '#22272c'); p.draw('ring', 0, .92, 0, 1.8, .8, 1.8, '#d98a1f', .8);
    },
    draw(p, tm) {
      const m = main(); pads.forEach((q, i) => { const o = busy(i); if (!Hub.inView(q.x, q.z, 6, 3)) return; if (o) one(o, o === m, tm); else crateFar(q.x, .3, q.z, CRATES[(i * 2 + 1) % CRATES.length][2], 1.05); });
      const b = top(); if (b && Hub.near(0, 0, 34)) { draw1(b.d, 0, 1.85, 0, .6, tm * .7, .5, tm); Gfx.glow('beam', T(0, 2, 0, 1.6, 2.2, 1.6), RAR[b.d.k][1], .08); }
    },
    words(p) {
      const small = Gfx.w < 700, z = small ? 13 : 17; for (const o of now) { const q = pads[o.pad]; if (o.me && mode) continue; const l = Items.look(o.d); if (!o.done) p2(o.n + (o.me ? ' are' : ' is') + ' opening ' + cases(o.c, o.ds.length), q, o.ds.length > 1 ? 5.15 : 4.45, z, INK); else p2(o.n + ' got ' + l.name + ', ' + usd(o.d.v) + (o.ds.length > 1 ? ', best of ' + o.ds.length : ''), q, 4.45, z, l.colour); }
      const b = top(); if (b && Hub.near(0, 0, 22) && !Hub.mode) { p2('Best live pull: ' + Items.look(b.d).name + ', ' + usd(b.d.v), P, 3.05, z - 2, INK); p2(b.n, P, 2.65, z - 4, UI.soft); }
    },
    step
  });
  Hub.wear('live', { pose(a) { const o = now.find(q => q.a === a); return !o || !o.done || o.t > END(o) + 4 ? null : o.d.k >= 2 ? { cheer: 1 } : o.d.k ? null : { sad: 1 }; } });
  const p2 = (s, q, y, z, col) => Hub.say(s, q.x, y, q.z, z, col);
  const top = () => { let b = null; for (const p of Hub.peers('best')) { const d = item(p.v); if (d && (!b || d.v > b.d.v)) b = { d, n: p.me ? 'You' : p.n }; } return b; };
  Hub.onLeave(() => { best = null; now = []; runs.clear(); told.clear(); shows = false; });
  return { watching: () => !!Hub.me && (!!mode || !!watch || now.length > 0 && close(26)), choose, open, get now() { return now; } };
})();
