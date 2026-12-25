/* Mini Brooklyn: the streets outside the hub's wall. An avenue runs all the way round, joined to the ring road by four gates.
   North: brownstones and the bridge. East: shops under the elevated train. South east: the seaside. South west: warehouses.
   The race track lies along the west side. Load after hub.js. Everything that stands still is kept in 48 metre squares. */
'use strict';
{
  const N = -150, E = 150, S = 150, W = -116, CELL = 48, cells = new Map(), P0 = Hub.frame(0, 0, 0), solid = (x, z, w, d, h = 3, y = 0) => P0.solid(x, z, w, d, h, y), D = (...a) => Gfx.draw(...a);
  /* f draws something standing near x, z. It is run once, when the page first shows that square */
  const put = (x, z, f) => { const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); let c = cells.get(k); if (!c) cells.set(k, c = { x: (Math.floor(x / CELL) + .5) * CELL, z: (Math.floor(z / CELL) + .5) * CELL, l: [], b: null }); c.l.push(f); };
  const pickOf = (l, n) => l[(n % l.length + l.length) % l.length], signs = [];

  /* ---------- the bridge's shape: height of the road at x ---------- */
  const B0 = 44, B1 = 74, B2 = 114, B3 = 142, RISE = 6.6, ease = t => t * t * (3 - 2 * t), high = x => x <= B0 || x >= B3 ? 0 : x < B1 ? RISE * ease((x - B0) / (B1 - B0)) : x > B2 ? RISE * ease((B3 - x) / (B3 - B2)) : RISE + Math.sin((x - B1) / (B2 - B1) * Math.PI) * .5;

  /* ---------- streets ---------- */
  const strip = (x0, z0, x1, z1, top, col, em = 0) => { /* cut into pieces so that far ones are left out */ const nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL), w = (x1 - x0) / nx, d = (z1 - z0) / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + w * (i + .5), z = z0 + d * (j + .5); put(x, z, () => D('box', T(x, top - .1, z, w, .2, d), col, em)); } };
  const PAVE = '#5c6168', TAR = '#23262b', SAND = '#c9ae7a', SEA = '#22507a';
  strip(-196, -196, 73, -107, -.1, PAVE); strip(115, -196, 196, -107, -.1, PAVE); strip(107, -107, 196, 107, -.1, PAVE); strip(-196, 107, 196, 158, -.1, PAVE); strip(-196, 158, 22, 196, -.1, PAVE); strip(-124, -107, -107, 107, -.1, PAVE); strip(-196, -107, -124, -72, -.1, '#3d6a45'); strip(-196, 72, -124, 107, -.1, PAVE);
  strip(22, 158, 196, 172, -.04, '#9a7650'); strip(22, 172, 196, 184, -.08, SAND); strip(22, 184, 196, 232, -.12, SEA, .1); strip(73, -232, 115, -107, -.12, SEA, .1);
  strip(W - 6, N - 7, B0, N + 7, -.05, TAR); strip(B3, N - 7, E + 7, N + 7, -.05, TAR); strip(E - 7, N + 7, E + 7, S + 7, -.05, TAR); strip(W - 6, S - 7, E - 7, S + 7, -.05, TAR); strip(W - 6, N + 7, W + 6, S - 7, -.05, TAR);
  strip(-46, N + 7, -34, -107, -.05, TAR); strip(34, 107, 46, S - 7, -.05, TAR); strip(107, 33, E - 7, 45, -.05, TAR); strip(W + 6, -45, -107, -33, -.05, TAR);
  const dash = (x, z, along) => put(x, z, () => D('box', T(x, -.04, z, along ? 3 : .2, .04, along ? .2 : 3), '#e0c060', .25));
  for (let x = W + 10; x < E - 8; x += 8) { if (x < B0 - 2 || x > B3 + 2) dash(x, N, 1); dash(x, S, 1); } for (let z = N + 11; z < S - 8; z += 8) { dash(E, z, 0); dash(W, z, 0); }
  const zebra = (x, z, along) => put(x, z, () => { for (let k = -5; k <= 5; k++) D('box', T(x + (along ? 0 : k * 1.15), -.04, z + (along ? k * 1.15 : 0), along ? 3 : .6, .04, along ? .6 : 3), '#d5d8da', .1); }); zebra(-40, N + 9.5, 0); zebra(40, S - 9.5, 0); zebra(E - 9.5, 39, 1); zebra(W + 8.2, -39, 1);

  /* ---------- buildings. rot turns the front (+z) to the street ---------- */
  const row = (x0, z0, x1, z1, rot, kind, seed = 0, deep = 12) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / kind.w), w = len / n, ux = (x1 - x0) / len, uz = (z1 - z0) / len, c = Math.cos(rot), s = Math.sin(rot);
    solid((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(c) > .5 ? len : deep, Math.abs(c) > .5 ? deep : len, 12);
    for (let i = 0; i < n; i++) { const x = x0 + ux * w * (i + .5), z = z0 + uz * w * (i + .5), k = i * 7 + seed * 13; put(x, z, () => { const F = Hub.frame(x, z, rot); kind.f((m, a, y, b, ...r) => F.draw(m, a, y, b, ...r), w, deep, k, F); }); }
  };
  const lit = k => (k * 37 + 11) % 5 < 2 ? ['#ffd890', .85] : ['#28323e', .15];
  const BROWN = ['#6e3f2e', '#84503a', '#5c3a30', '#9a6248', '#74493a', '#8c4434'], BRICK = ['#8a3f34', '#7a4a3e', '#6b6460', '#94604a', '#585f6a'];
  const stone = { w: 8.2, f(P, w, d, k) {
    const h = 9.4 + (k % 3) * .7, col = pickOf(BROWN, k), z = d / 2, dk = '#3c2620'; P('box', 0, h / 2, 0, w - .06, h, d, col); P('box', 0, h + .15, z + .1, w - .1, .5, .9, dk); P('box', 0, 2.55, z + .04, w - .3, .14, .16, dk);
    /* the stoop */ for (let i = 0; i < 4; i++) P('box', -w * .24, .2 + i * .38, z + 2.1 - i * .52, 2, .4 + i * .02, .56, '#8d6a58'); for (const s of [-1, 1]) P('box', -w * .24 + s * 1.05, 1.15, z + 1.1, .12, .1, 2.6, '#1e2126', 0, 0, .62); P('box', -w * .24, 2.75, z + .06, 1.3, 2.3, .16, pickOf(['#24463a', '#5c1f24', '#1f3350', '#2a2a2e'], k)); P('box', -w * .24, 4.1, z + .16, 1.8, .24, .5, dk);
    for (let f = 0; f < 3; f++) for (let j = 0; j < 3; j++) { if (!f && !j) continue; const x = (j - 1) * w * .27, y = 3.1 + f * 2.5 - (f ? 0 : .1); P('box', x, y, z + .03, 1.15, 1.7, .1, ...lit(k * 3 + f * 5 + j)); P('box', x, y - .95, z + .12, 1.4, .14, .3, dk); }
    for (const s of [-1, 1]) P('box', s * w * .22, 5.4, -z - .03, 1.1, 1.6, .1, ...lit(k * 5 + s)); P('box', 0, 8, -z - .03, 1.1, 1.4, .1, ...lit(k + 3));
    if (k % 4 === 0) tower(P, 0, h, -1);
  } };
  const tower = (P, x, h, z) => { for (const a of [-1, 1]) for (const b of [-1, 1]) P('box', x + a, h + 1, z + b, .16, 2, .16, '#2a2522'); P('cyl', x, h + 3.2, z, 2.8, 2.6, 2.8, '#6b4a34'); P('cone', x, h + 5, z, 3.1, 1.1, 3.1, '#4a3428'); };
  const NAMES = ['Bagels', 'Pizza by the slice', 'Laundry', 'Records', 'Corner deli', 'Barber', 'Flowers', 'Hot dogs', 'Books', 'Sneakers', 'Coffee', 'Hardware'];
  const shops = { w: 10, f(P, w, d, k, F) {
    const h = 7 + (k % 4) * 1.4, z = d / 2, col = pickOf(BRICK, k), aw = pickOf(['#c23a34', '#2f7a4a', '#2a5a9a', '#d08a24', '#7a3a8a'], k); P('box', 0, h / 2, 0, w - .06, h, d, col); P('box', 0, h + .1, z, w, .5, .5, '#2b2e33'); P('box', 0, 1.5, z + .04, w - 1.4, 2.4, .12, '#ffdf9a', .7); P('box', w * .3, 1.4, z + .1, 1.2, 2.6, .12, '#23262b'); P('box', 0, 3.15, z + .9, w - .8, .14, 2, aw, .1, 0, .3); P('box', 0, 3.9, z + .1, w - 1.2, .9, .2, '#17191c', .2); P('box', 0, 3.42, z + .16, w - 1.2, .06, .2, aw, .9);
    for (let y = 5.6; y < h - .8; y += 2.2) for (let j = -1; j <= 1; j++) P('box', j * w * .28, y, z + .03, 1.5, 1.4, .1, ...lit(k + j * 3 + y * 5 | 0)); if (k % 5 === 0) tower(P, 1, h, -1);
  } };
  const flats = { w: 15, f(P, w, d, k) { const h = 15 + (k % 5) * 2.6, z = d / 2; P('box', 0, h / 2, 0, w - .8, h, d, pickOf(BRICK, k + 2)); P('box', 0, h + .2, 0, w - .4, .5, d + .4, '#33363b'); for (let y = 2.4; y < h - 1; y += 2.7) for (let j = -2; j <= 2; j++) if ((k + j + (y | 0)) % 6) P('box', j * 2.6, y, z + .03, 1.4, 1.5, .1, ...lit(k + j * 7 + y * 3 | 0)); for (let y = 3.9; y < h - 2; y += 2.7) { P('box', 2.6, y, z + .7, 4, .08, 1.3, '#1d1f23'); P('box', 2.6, y + 1.3, z + .7, .1, 2.9, .1, '#1d1f23', 0, 0, 0, .9); } if (k % 2 === 0) tower(P, -3, h, 0); } };
  const sheds = { w: 24, f(P, w, d, k) { const h = 8 + (k % 3) * 1.5, z = d / 2; P('box', 0, h / 2, 0, w - .5, h, d, pickOf(['#7a4a3e', '#5f5a58', '#88493a'], k)); P('box', 0, h + .15, 0, w, .4, d + .3, '#2b2e33'); for (let j = -2; j <= 2; j++) P('box', j * 4.2, h - 2.2, z + .04, 3, 1.8, .1, ...lit(k + j)); P('box', -w * .28, 1.9, z + .05, 5, 3.6, .12, '#39434c');
    /* a mural of plain shapes */ const c = [['#e0483c', '#f0b030', '#2a8ac0'], ['#3aa06a', '#f2e6c8', '#d85a90'], ['#7a4ac0', '#40c0c8', '#f08030']][k % 3]; P('box', w * .2, 2.4, z + .05, 9.6, 4.2, .08, c[0], .15); P('box', w * .2 - 2, 2.6, z + .1, 3.4, 3.4, .06, c[1], .15, 0, 0, .78); P('cyl', w * .2 + 2.4, 2.2, z + .1, 3, .06, 3, c[2], .15, 0, Math.PI / 2); if (k % 2) tower(P, 6, h, 0); } };
  /* north: the brownstone streets */
  row(-104, -134, -47, -134, Math.PI, stone, 1); row(-33, -134, B0 - 1, -134, Math.PI, stone, 2); row(-190, -166, B0 - 2, -166, 0, stone, 3); row(-190, -187, 66, -187, 0, flats, 4);
  row(124, -187, 192, -187, 0, flats, 5); row(170, -168, 170, -110, -Math.PI / 2, shops, 6);
  /* east: shops under the train, flats behind */
  row(133, -134, 133, 30, Math.PI / 2, shops, 7); row(133, 48, 133, 134, Math.PI / 2, shops, 8); row(167, -106, 167, 134, -Math.PI / 2, shops, 9); row(188, -160, 188, 140, -Math.PI / 2, flats, 10);
  /* south */
  row(47, 134, 125, 134, 0, stone, 11); row(-104, 134, 33, 134, 0, stone, 12); row(-190, 167, 16, 167, Math.PI, sheds, 13, 14); row(-190, 188, 16, 188, Math.PI, flats, 14); row(-132, 82, -132, 138, Math.PI / 2, sheds, 15, 12); row(-160, 92, -160, 140, Math.PI / 2, flats, 16);
  /* north west: a small park */
  const tree = (x, z, k = 1) => { solid(x, z, .5, .5, 3); put(x, z, () => { D('cyl', T(x, 1.2 * k, z, .4 * k, 2.4 * k, .4 * k), '#4a382c'); D('ball', T(x, 3.5 * k, z, 3 * k, 2.8 * k, 3 * k), '#3f7a48'); D('ball', T(x + .8 * k, 4.3 * k, z + .3, 2 * k, 1.8 * k, 2 * k), '#54915a'); }); };
  for (let i = 0; i < 16; i++) tree(-188 + (i * 23 % 58), -103 + (i * 11 % 28), .9 + i % 3 * .15); for (let x = -100; x < 40; x += 18) if (Math.abs(x + 40) > 12) { tree(x, N + 9, .8); tree(x + 7, N - 9, .8); } for (let x = -96; x < 120; x += 20) if (Math.abs(x - 40) > 14) tree(x, S - 9, .8);

  /* ---------- lamps, cabs, a sign over each gate ---------- */
  const lamp = (x, z, dx, dz) => { solid(x, z, .24, .24, 5); put(x, z, () => { D('box', T(x, 2.7, z, .16, 5.4, .16), '#1d2024'); D('box', T(x + dx * .9, 5.3, z + dz * .9, dx ? 2 : .12, .12, dz ? 2 : .12), '#1d2024'); D('box', T(x + dx * 1.7, 5.18, z + dz * 1.7, .5, .14, .5), '#ffe2b0', 1); Gfx.glow('ball', T(x + dx * 1.7, 5.1, z + dz * 1.7, 2, 2, 2), '#ffc878', .16); }); };
  for (let x = -105; x < 142; x += 26) { if (x < B0) lamp(x, N + 7.8, 0, -1); lamp(x + 6, S + 7.8, 0, -1); } for (let z = -130; z < 140; z += 26) lamp(W + 6.8, z, -1, 0);
  const cab = (x, z, rot, col = '#f0b41c') => { const F = Hub.frame(x, z, rot); F.solid(0, 0, 2, 4.4, 1.5); put(x, z, () => { F.draw('box', 0, .62, 0, 1.9, .6, 4.4, col); F.draw('box', 0, 1.2, -.2, 1.65, .62, 2.3, '#1f262d', .1); F.draw('box', 0, 1.54, -.2, 1.6, .08, 2.1, col); if (col === '#f0b41c') F.draw('box', 0, 1.7, -.2, .7, .24, .3, '#fff2c0', .9); for (const s of [-1, 1]) { F.draw('box', s * .65, .68, 2.21, .4, .2, .04, '#fff2d0', 1); F.draw('box', s * .65, .7, -2.21, .4, .18, .04, '#e03028', .9); for (const t of [-1.4, 1.4]) F.draw('box', s * .9, .34, t, .24, .68, .68, '#141518'); } }); };
  [[-90, N + 5.8, 1], [-62, N - 5.8, -1], [8, N + 5.8, 1], [-10, N - 5.8, -1], [-80, S - 5.8, 1], [-24, S + 5.8, -1], [84, S - 5.8, 1]].forEach(([x, z, d], i) => cab(x, z, d * Math.PI / 2, i % 3 === 2 ? pickOf(['#3a4a60', '#7a2a2a', '#d8dce0'], i) : undefined));
  for (const [x, z, u, v] of Hub.GATES) { const w = 7.6; for (const s of [-1, 1]) { const a = x + (u ? 0 : s * w), b = z + (u ? s * w : 0); solid(a, b, 1.4, 1.4, 8); put(a, b, () => { D('box', T(a, 4, b, 1.4, 8, 1.4), '#7a4a3e'); D('box', T(a, 8.2, b, 1.8, .4, 1.8), '#c9b89a'); }); } put(x, z, () => { D('box', T(x, 7, z, u ? .6 : 14, 1.5, u ? 14 : .6), '#1f5a3c', .25); for (const s of [-1, 1]) D('box', T(x, 7 + s * .8, z, u ? .7 : 14, .1, u ? 14 : .7), '#f2efe4', .7); }); signs.push(['Brooklyn', x, 7, z, 26, 90]); }

  /* ---------- the bridge ---------- */
  {
    const seg = (a, b, y0, y1, z, w, h, col, em = 0) => { const x = (a + b) / 2, l = Math.hypot(b - a, y1 - y0); put(x, z, () => D('box', T(x, (y0 + y1) / 2, z, l + .05, h, w, 0, 0, Math.atan2(y1 - y0, b - a)), col, em)); };
    for (let x = B0; x < B3; x += 3.5) { const a = x, b = Math.min(B3, x + 3.5), y0 = high(a), y1 = high(b); seg(a, b, y0 - .3, y1 - .3, N, 16, .6, '#2a2d33'); for (const s of [-1, 1]) { seg(a, b, y0 + .75, y1 + .75, N + s * 7.9, .16, .16, '#b8a888'); seg(a, b, y0 + .35, y1 + .35, N + s * 7.9, .1, .1, '#8c8474'); P0.solid((a + b) / 2, N + s * 7.9, b - a, .4, Math.max(y0, y1) + 2.1, -1); if (b < B1 || a > B2) put(a, N, () => D('box', T((a + b) / 2, (y0 + y1) / 4 - .35, N + s * 7.4, b - a, (y0 + y1) / 2 - .1, 1), '#8a7a66')); } if (((x - B0) / 3.5 | 0) % 2) seg(a, b, y0 + .02, y1 + .02, N, .22, .04, '#e0c060', .25); }
    const TX = [79, 109], top = 25; for (const x of TX) { for (const s of [-1, 0, 1]) if (s) { solid(x, N + s * 9.6, 3.4, 3, top); put(x, N, () => { D('box', T(x, top / 2 - .5, N + s * 9.6, 3.4, top + 1, 3), '#a08a70'); D('box', T(x, 1, N + s * 9.6, 4.6, 2.4, 4.2), '#7d6b58'); }); }
      put(x, N, () => { D('box', T(x, top - 1.4, N, 3.4, 4.8, 18), '#a08a70'); D('box', T(x, top + 1.2, N, 4, .6, 23), '#8a765e'); for (let k = -8; k <= 8; k++) { const low = 13 + 7.4 * (1 - Math.pow(Math.abs(k) / 8.5, 1.7)); D('box', T(x, (low + top - 3.6) / 2, N + k, 3.1, top - 3.6 - low, 1.02), '#968068'); } D('box', T(x, 12, N + 9.6, 3.6, .4, 3.2), '#8a765e'); D('box', T(x, 12, N - 9.6, 3.6, .4, 3.2), '#8a765e'); }); }
    const sag = x => x < TX[0] ? lerp(1.2, top, Math.pow((x - B0) / (TX[0] - B0), 1.7)) : x > TX[1] ? lerp(1.2, top, Math.pow((B3 - x) / (B3 - TX[1]), 1.7)) : 9.4 + (top - 9.4) * Math.pow((x - 94) / 15, 2);
    for (const s of [-1, 1]) for (let x = B0; x < B3 - .1; x += 2.45) { const b = x + 2.45, y0 = sag(x), y1 = sag(Math.min(b, B3)); seg(x, b, y0, y1, N + s * 8.3, .26, .26, '#d8ccb4', .25); if (y0 > high(x) + 1.4) put(x, N, () => D('box', T(x, (y0 + high(x)) / 2, N + s * 8.3, .07, y0 - high(x), .07), '#c8bca4', .15)); }
    /* the river banks. The rail keeps people out of the water, except under the bridge where its ramps do */
    for (const x of [72.6, 115.4]) for (const [z0, z1] of [[-196, N - 8.4], [N + 8.4, -107]]) { const z = (z0 + z1) / 2, l = z1 - z0; solid(x, z, .4, l, 4); put(x, z, () => { D('box', T(x, .9, z, .14, .12, l), '#2b3036'); D('box', T(x, .5, z, .1, .08, l), '#2b3036'); D('box', T(x, .05, z, .8, .4, l), '#7d8187'); for (let q = z0 + 1; q < z1; q += 4) D('box', T(x, .5, q, .16, 1, .16), '#2b3036'); }); }
  }

  /* ---------- the elevated line over the east avenue ---------- */
  const TZ = 126; for (let z = -TZ; z <= TZ; z += 14) { /* no pillar in the mouth of the street from the east gate */ const legs = z === 42 ? [1] : [-1, 1]; for (const s of legs) solid(E + s * 6.6, z, .5, .5, 7); put(E, z, () => { for (const s of legs) D('box', T(E + s * 6.6, 3.4, z, .5, 7, .5), '#3f5a4c'); D('box', T(E, 7, z, 14, .7, .6), '#3f5a4c'); }); if (z < TZ) put(E, z + 7, () => { for (const s of [-1, 1]) { D('box', T(E + s * 5, 7.6, z + 7, .5, .7, 14), '#35493f'); D('box', T(E + s * 1.2, 7.98, z + 7, .16, .16, 14), '#9aa0a6'); } for (let i = 0; i < 7; i++) D('box', T(E, 7.8, z + 1 + i * 2, 5, .14, .7), '#4a3a30'); }); }
  { const x = E - 7.4, z = 60; put(x, z, () => { D('box', T(x + 1, 8, z, 3.4, .3, 40), '#6a6f76'); D('box', T(x, 11, z, 5, .2, 40), '#3f5a4c'); for (let i = -2; i <= 2; i++) D('box', T(x - .2, 9.5, z + i * 9, .2, 3, .2), '#2b3036'); D('box', T(x + 1.4, 10.4, z, .1, .8, 8), '#17191c', .3); }); signs.push(['Seaside line', x + 1.6, 10.4, z, 15, 45]); }
  function train(tm) { /* there and back, resting at each end */ const L = 96, T0 = 26, u = tm / T0 % 2, k = u < 1 ? u : 2 - u, z = lerp(-L, L, ease(clamp((k - .12) / .76, 0, 1))); for (let i = -1; i <= 1; i++) { const q = z + i * 15.4; if (!Hub.near(E, q, 130) || !Hub.inView(E, q, 9, 9)) continue; D('box', T(E, 9.9, q, 3, 2.9, 15), '#b9bfc5'); D('box', T(E, 11.4, q, 2.6, .2, 14.6), '#8a9096'); D('box', T(E, 8.7, q, 3.04, .3, 15.04), '#2a6ac0', .3); for (let j = -2; j <= 2; j++) D('box', T(E, 10.3, q + j * 2.9, 3.06, 1, 1.9), '#ffe6a8', .8); } }

  /* ---------- the seaside: boardwalk, wheel and coaster ---------- */
  const WHEEL = [84, 176, 15.4, 13.6], CARS = 12, carAt = (i, tm) => { const a = tm * .16 + i / CARS * TAU; return [WHEEL[0] + Math.sin(a) * WHEEL[3], WHEEL[2] - Math.cos(a) * WHEEL[3]]; }, wheelTime = () => Date.now() / 1000 % 86400;
  const COLS = ['#e0483c', '#f0b030', '#2a8ac0', '#3aa06a'];
  put(WHEEL[0], WHEEL[1], () => { const [x, z, y] = WHEEL; for (const s of [-1, 1]) for (const t of [-1, 1]) D('box', T(x + t * 3.6, y / 2, z + s * 2.4, .5, y + 1.4, .5, 0, 0, t * .24), '#e8e4da', .1); D('cyl', T(x, y, z, 1.8, 5.6, 1.8, 0, Math.PI / 2), '#e0483c', .3); D('box', T(x, .12, z, 10, .3, 8), '#6a5038'); }); solid(WHEEL[0], WHEEL[1], 7, 6, 2.2);
  function wheel(tm) {
    const [x, z, y, r] = WHEEL; if (!Hub.near(x, z, 175) || !Hub.inView(x, z, 18, y)) return; const near = Hub.near(x, z, 100);
    for (let i = 0; i < CARS; i++) { const a = tm * .16 + i / CARS * TAU, m = a + Math.PI / CARS; for (const s of [-1, 1]) { D('box', T(x + Math.sin(m) * r * .97, y - Math.cos(m) * r * .97, z + s * 1.5, r * .535, .24, .2, 0, 0, m), '#f2efe4', .5); if (near) D('box', T(x + Math.sin(a) * r / 2, y - Math.cos(a) * r / 2, z + s * 1.5, .14, r, .14, 0, 0, a), COLS[i % 4], .5); } const [cx0, cy] = carAt(i, tm); D('box', T(cx0, cy - 1.15, z, 1.9, 1, 2.2), COLS[i % 4], .2); D('box', T(cx0, cy + .5, z, 2, .14, 2.3), COLS[i % 4], .2); if (near) for (const s of [-1, 1]) D('box', T(cx0 + s * .9, cy - .2, z, .1, 1.5, .1), '#e8e4da'); }
  }
  const ride = t => [156 + Math.cos(t) * 22, 5.6 + Math.sin(t * 3 + 1) * 3 + Math.sin(t * 2) * 1.6, 177 + Math.sin(t) * 6.5];
  for (let i = 0; i < 44; i++) { const a = ride(i / 44 * TAU), b = ride((i + 1) / 44 * TAU), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2, l = Math.hypot(b[0] - a[0], b[2] - a[2]); put(x, z, () => { D('box', T(x, y, z, .9, .2, Math.hypot(l, b[1] - a[1]) + .1, Math.atan2(b[0] - a[0], b[2] - a[2]), -Math.atan2(b[1] - a[1], l)), '#d8463a', .25); D('box', T(x, y / 2 - .1, z, .2, y, .2), '#e6dcc4'); if (y > 4) D('box', T(x, y / 2, z, .14, l * 1.1, .14, Math.atan2(b[0] - a[0], b[2] - a[2]), .9), '#e6dcc4'); }); }
  for (const [x, z, w, d] of [[156, 169.6, 48, .3], [156, 184.4, 48, .3], [132, 177, .3, 15], [180, 177, .3, 15]]) { solid(x, z, w, d, 1.6); put(x, z, () => { D('box', T(x, 1, z, w, .12, d), '#e8e4da', .1); D('box', T(x, .5, z, w, .1, d), '#e8e4da', .1); }); }
  function coaster(tm) { if (!Hub.near(156, 177, 130)) return; for (let i = 0; i < 4; i++) { const t = tm * .55 - i * .075, a = ride(t), b = ride(t + .02); D('box', T(a[0], a[1] + .55, a[2], 1.1, .8, 1.5, Math.atan2(b[0] - a[0], b[2] - a[2]), -Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]))), COLS[i], .2); } }
  /* stalls along the boardwalk, with the sea behind a rope */
  [[34, 'Hot dogs'], [48, 'Ice cream'], [62, 'Ring toss'], [108, 'Cotton candy'], [122, 'Arcade']].forEach(([x, n], i) => { const z = 170; solid(x, z, 6, 3.4, 3.4); put(x, z, () => { D('box', T(x, .7, z, 6, 1.4, 3.4), '#f2e6cc'); D('box', T(x, 1.9, z + 1.4, 6, 2.6, .4), '#c8b48c'); D('box', T(x, 2, z - .2, 5.6, 1.1, 2.6), '#ffe2a0', .6); for (let k = -3; k <= 3; k++) D('box', T(x + k * .92, 3.4, z - .3, .92, .16, 4.4, 0, -.12), k % 2 ? '#f5f0e2' : COLS[i % 4], .1); }); signs.push([n, x, 4.1, z - 1.6, 15, 38]); });
  solid(109, 184.4, 174, .3, 3.4); for (let x = 24; x < 130; x += 7) put(x, 184, () => { D('box', T(x, .5, 184.4, .2, 1.1, .2), '#8a6a48'); D('box', T(x + 3.5, .8, 184.4, 7, .08, .08), '#d8c8a0'); });
  P0.thing({ id: 'wheel', x: WHEEL[0], z: WHEEL[1] - 4.4, r: 3, label: 'Ride the wheel', use() {
    let i = 0, best = 99; for (let k = 0; k < CARS; k++) { const y = carAt(k, wheelTime())[1]; if (y < best) { best = y; i = k; } } const me = Hub.me; let m = null; me.ang = Hub.view.yaw = Math.PI; Hub.view.pitch = .2;
    m = Hub.take({ id: 'wheel', exit: 'Get off', move(me) { const [x, y] = carAt(i, wheelTime()); me.x = x; me.y = y - 1.1; me.z = WHEEL[1]; me.vx = me.vz = me.vy = 0; me.on = true; }, leave() { me.x = WHEEL[0]; me.y = 0; me.z = WHEEL[1] - 5; } });
  } });
  /* the shop signs, on a few fronts */
  for (let i = 0; i < 12; i++) { const west = i % 2, z = -124 + i * 20; if (Math.abs(z - 39) > 14) signs.push([NAMES[i], west ? E - 10.7 : E + 10.7, 3.9, z + (west ? 0 : 3), 15, 34]); }

  Object.assign(Hub.spots, { brooklyn: ['Brownstones', -40, -138, Math.PI], bridge: ['Bridge', 36, N + 3, Math.PI / 2], train: ['Elevated train', E, 112, Math.PI], seaside: ['Seaside', 84, 160, 0] });

  /* ---------- a lap: eight points around the avenue, either way. Only counted at riding speed ---------- */
  const MARKS = [[20, S], [E, 90], [E, -90], [10, N], [-90, N], [W, -90], [W, 60], [-70, S]], lap = { n: 0, last: -1, way: 0, t: 0, from: 0 };
  function laps() {
    const me = Hub.me, i = MARKS.findIndex(m => Math.abs(me.x - m[0]) < 8 && Math.abs(me.z - m[1]) < 8); if (i < 0 || i === lap.last) return; const t = performance.now(), d = (i - lap.last + 8) % 8, way = d === 1 ? 1 : d === 7 ? -1 : 0;
    if (Math.hypot(me.vx, me.vz) < 7.5 || lap.last < 0 || !way || lap.way && way !== lap.way || t - lap.seen > 45000) { lap.n = 0; lap.way = 0; lap.last = i; lap.t = lap.seen = t; return; }
    lap.last = i; lap.seen = t; lap.way = way; if (++lap.n < 8) { if (lap.n === 1) toast('Lap of Brooklyn started'); return; }
    const s = ((t - lap.t) / 1000).toFixed(1); let best = 0; try { best = +localStorage.ccLap || 0; if (!best || +s < best) localStorage.ccLap = s; } catch { } toast(`Lap of Brooklyn: ${s} seconds` + (best ? +s < best ? ', a new best' : `. Your best is ${best}` : '')); Snd.coin(2); lap.n = 0; lap.t = t;
  }

  Hub.world({
    floor: (x, z) => x > B0 && x < B3 && Math.abs(z - N) < 8 ? high(x) : 0,
    draw(tm) {
      if (!Gfx.ok) return; const me = Hub.me; for (const c of cells.values()) { if (!Hub.near(c.x, c.z, 190) || !Hub.inView(c.x, c.z, 40, 8)) continue; if (!c.b) c.b = Gfx.bake(() => { for (const f of c.l) f(); }); Gfx.batch(c.b, Math.abs(me.x - c.x) > 40 || Math.abs(me.z - c.z) > 40); }
      const was = Gfx.far, t = calm.matches ? 40 : wheelTime(); Gfx.far = true; train(t); wheel(wheelTime()); coaster(t); Gfx.far = was;
    },
    words() { for (const [s, x, y, z, size, far] of signs) if (Hub.near(x, z, far) && Hub.inView(x, z, 2, y)) { const e = Gfx.cam.eye, d = Math.hypot(e[0] - x, e[2] - z); Hub.say(s, x, y, z, clamp(size * 22 / (d + 8), 9, size * 1.3), '#fff'); } },
    step() { laps(); }
  });
}
