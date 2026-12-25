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
  const strip = (x0, z0, x1, z1, top, [col, m], em = 0) => { Hub.strips.push([x0, z0, x1, z1, m]); /* cut into pieces so that far ones are left out */ const nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL), w = (x1 - x0) / nx, d = (z1 - z0) / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + w * (i + .5), z = z0 + d * (j + .5); put(x, z, () => D('box@' + m, T(x, top - .1, z, w, .2, d), col, em)); } };
  const PAVE = ['#949a9e', 'tile'], TAR = ['#3a3f45', 'tar'], SAND = ['#dcc08a', 'sand'], SEA = ['#2f9fe0', 'water'], LAWN = ['#437538', 'grass'], DECK = ['#a8825a', 'wood'];
  strip(-196, -196, 73, -107, -.1, PAVE); strip(115, -196, 196, -107, -.1, PAVE); strip(107, -107, 196, 107, -.1, PAVE); strip(-196, 107, 196, 158, -.1, PAVE); strip(-196, 158, 22, 196, -.1, PAVE); strip(-124, -107, -107, 107, -.1, PAVE); strip(-196, -107, -124, -72, -.1, LAWN); strip(-196, 72, -124, 107, -.1, PAVE);
  strip(22, 158, 196, 172, -.04, DECK); strip(22, 172, 196, 184, -.08, SAND); strip(22, 184, 196, 232, -.12, SEA); strip(73, -232, 115, -107, -.12, SEA);
  strip(W - 6, N - 7, B0, N + 7, -.05, TAR); strip(B3, N - 7, E + 7, N + 7, -.05, TAR); strip(E - 7, N + 7, E + 7, S + 7, -.05, TAR); strip(W - 6, S - 7, E - 7, S + 7, -.05, TAR); strip(W - 6, N + 7, W + 6, S - 7, -.05, TAR);
  strip(-46, N + 7, -34, -107, -.05, TAR); strip(34, 107, 46, S - 7, -.05, TAR); strip(107, 33, E - 7, 45, -.05, TAR); strip(W + 6, -45, -107, -33, -.05, TAR);
  const dash = (x, z, along) => put(x, z, () => D('box', T(x, -.04, z, along ? 3 : .2, .04, along ? .2 : 3), '#f0d070', .14));
  for (let x = W + 10; x < E - 8; x += 8) { if (x < B0 - 2 || x > B3 + 2) dash(x, N, 1); dash(x, S, 1); } for (let z = N + 11; z < S - 8; z += 8) { dash(E, z, 0); dash(W, z, 0); }
  const zebra = (x, z, along) => put(x, z, () => { for (let k = -5; k <= 5; k++) D('box', T(x + (along ? 0 : k * 1.15), -.04, z + (along ? k * 1.15 : 0), along ? 3 : .6, .04, along ? .6 : 3), '#e4e7e8', .06); }); zebra(-40, N + 9.5, 0); zebra(40, S - 9.5, 0); zebra(E - 9.5, 39, 1); zebra(W + 8.2, -39, 1);

  /* ---------- buildings. rot turns the front (+z) to the street ---------- */
  const row = (x0, z0, x1, z1, rot, kind, seed = 0, deep = 12) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / kind.w), w = len / n, ux = (x1 - x0) / len, uz = (z1 - z0) / len, c = Math.cos(rot), s = Math.sin(rot);
    solid((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(c) > .5 ? len : deep, Math.abs(c) > .5 ? deep : len, 12);
    for (let i = 0; i < n; i++) { const x = x0 + ux * w * (i + .5), z = z0 + uz * w * (i + .5), k = i * 7 + seed * 13; put(x, z, () => { const F = Hub.frame(x, z, rot); kind.f((m, a, y, b, ...r) => F.draw(m, a, y, b, ...r), w, deep, k, F); /* the end walls of a row */ const e = ux * c - uz * s > 0 ? 1 : -1; for (const q of [i ? 0 : -e, i === n - 1 ? e : 0]) if (q) side(F.sub(q * w / 2, 0, q * Math.PI / 2), kind, deep, k); }); }
  };
  const lit = k => (k * 37 + 11) % 5 < 2 ? ['#ffd890', .8] : ['#34506a', .1];
  const BROWN = ['#8a4f3a', '#a0644a', '#7a4a40', '#b07a5a', '#946050', '#a4523e'], BRICK = ['#a04c3e', '#93594a', '#8a7a70', '#ac6e54', '#74808e'], TRIM = ['#e0d2b8', '#cbb99c', '#d8d4c8'], SLATE = ['#4a5866', '#5a5260', '#46605a'];
  /* an arched window with a stone frame. lo: a plain sill below */
  const pane = (P, x, y, z, w, h, k) => { P('arch@stone', x, y + .05, z, w + .34, h + .3, .16, pickOf(TRIM, k >> 2)); P('arch@glass', x, y, z - .39, w, h, 1, ...lit(k)); P('box', x, y - h / 2 - .1, z + .14, w + .5, .14, .34, pickOf(TRIM, k >> 2)); };
  const flowers = (P, x, y, z, w, i) => { P('box', x, y, z, w, .24, .34, '#7a5638'); for (let j = 0; j < 4; j++) { const X = x + (j / 3 - .5) * w * .8; P('tuft', X, y + .28, z, .5, .4, .4, '#5a9a4a', -1, j); P('bloom', X, y + .4, z + .08, .32, .3, .32, pickOf(Props.PETALS, i + (j & 1)), -.6, j); } };
  const ADS = [['#2f6a5a', '#f2e0b0', '#d8663a'], ['#28507e', '#f2c84a', '#f4efe0'], ['#8a3a34', '#f0dcb4', '#3a7a80']];
  const side = (F, kind, d, k) => { const P = F.draw, c = pickOf(ADS, k); if (kind === sheds || kind === flats) { for (let y = 3; y < 13; y += 2.9) for (const s of [-1, 0, 1]) if (kind === flats || y < 6) pane(P, s * d * .28, y, kind === flats ? -.38 : -.23, 1.3, 1.6, k + s + (y | 0)); return; }
    /* a faded painted advertisement, and ivy up one corner */ P('box', .6, 4.2, 0, d * .62, 4.6, .1, c[0]); P('box', .6, 4.2, .03, d * .57, 4.2, .1, c[1]); P('cyl', .6, 4.4, .08, 3, .1, 3, c[2], 0, 0, Math.PI / 2); P('bay', .6, 4.4, .12, 1.7, .7, .06, c[0]); P('box', .6, 2.5, .06, d * .45, .3, .1, c[0]); for (let i = 0; i < 4; i++) P('crown', -d * .4 + (i % 2) * .5, 1 + i * 1.7, 0, 1.9, 2.4, .5, pickOf(Props.LEAF, i + k), -.3); P('crown', d * .4, .5, .5, 1.3, 1, 1, '#4f9a4c', -.6); };
  const roof = (P, w, d, h, k) => { P('mansard', 0, h + 1.25, 0, w, 2.5, d, pickOf(SLATE, k)); for (const s of [-1, 1]) { P('box', s * w * .22, h + 1.1, d / 2 - .7, 1.3, 1.7, 1.2, pickOf(TRIM, k)); P('arch@glass', s * w * .22, h + 1.05, d / 2 - .58, .9, 1.3, 1, ...lit(k + s)); P('gable', s * w * .22, h + 2.2, d / 2 - .7, 1.4, .55, 1.6, pickOf(SLATE, k), 0, Math.PI / 2); } };
  const stone = { w: 8.2, f(P, w, d, k) {
    const h = 9.4 + (k % 3) * .7, col = pickOf(BROWN, k), z = d / 2, dk = pickOf(TRIM, k), bay = k % 2, bx = w * .2; P(k % 3 === 1 ? 'box@stone' : 'box@brick', 0, h / 2, 0, w - .06, h, d, col); P('box', 0, h - .1, z + .16, w - .1, .3, .7, dk); P('box', 0, h + .18, z + .22, w, .26, .95, dk); for (let i = -3; i <= 3; i++) P('box', i * w * .14, h - .42, z + .2, .16, .4, .45, dk); P('box', 0, 2.55, z + .05, w - .2, .16, .2, dk);
    /* the stoop, its railings and an arched door */ for (let i = 0; i < 4; i++) P('box@stone', -w * .24, .2 + i * .38, z + 2.1 - i * .52, 2, .4 + i * .02, .56, '#b09078'); for (const s of [-1, 1]) { P('box', -w * .24 + s * 1.05, 1.35, z + 1.1, .08, .08, 2.6, '#22272c', 0, 0, .62); P('cyl-', -w * .24 + s * 1.05, .75, z + 2.3, .16, 1.3, .16, '#22272c'); P('ball-', -w * .24 + s * 1.05, 1.45, z + 2.3, .28, .28, .28, '#d8a848'); } P('arch@stone', -w * .24, 3, z + .06, 1.9, 2.9, .2, dk); P('arch', -w * .24, 2.92, z + .15, 1.35, 2.5, .1, pickOf(['#2a5a48', '#7a2830', '#28446a', '#c08a34'], k)); P('ball-', -w * .24 + .45, 2.8, z + .24, .12, .12, .12, '#e8c060');
    if (bay) { P(k % 3 === 1 ? 'bay' : 'bay@brick', bx, h / 2 - .2, z - .02, 3.5, h - .5, 1.05, col); P('bay', bx, h - .4, z, 3.8, .26, 1.25, dk); P('bay', bx, .6, z, 3.8, .3, 1.2, dk); for (let f = 0; f < 3; f++) { const y = 2.3 + f * 2.5; P('bay', bx, y - 1, z, 3.65, .14, 1.15, dk); P('box@glass', bx, y, z + 1.02, 1.15, 1.6, .1, ...lit(k * 3 + f * 5)); for (const s of [-1, 1]) P('box@glass', bx + s * 1.28, y, z + .72, .8, 1.6, .1, ...lit(k * 3 + f * 5 + s), s * .85); } }
    for (let f = 0; f < 3; f++) for (let j = 0; j < (bay ? 1 : 3); j++) { if (!f && !j) continue; const x = bay ? -w * .24 : (j - 1) * w * .28, y = 3.2 + f * 2.45 - (f ? 0 : .1); pane(P, x, y, z, 1.1, 1.6, k * 3 + f * 5 + j); if ((k + f + j) % 3 === 0 && f) flowers(P, x, y - .98, z + .3, 1.4, k + j); }
    for (const s of [-1, 1]) P('box@glass', s * w * .22, 5.4, -z - .03, 1.1, 1.6, .1, ...lit(k * 5 + s));
    P('crown', w * .4, .5, z + .5, 1.1, 1, .9, pickOf(Props.LEAF, k), -.6); if (!bay) P('crown', w * .1, .45, z + .5, 1.2, .9, .9, pickOf(Props.LEAF, k + 1), -.6); if (k % 5 === 2) { P('crown', w * .43, 3, z + .02, 1.6, 4.6, .4, '#4f8a4a', -.3); P('crown', w * .36, 5.6, z + .02, 1.5, 3, .4, '#5a9a50', -.3); }
    if (k % 3 === 0) roof(P, w - .1, d, h, k); else if (k % 4 === 1) tower(P, 0, h, -1);
  } };
  const tower = (P, x, h, z) => { for (const a of [-1, 1]) for (const b of [-1, 1]) P('box', x + a, h + 1, z + b, .16, 2, .16, '#3a332e'); P('cyl', x, h + 3.2, z, 2.8, 2.6, 2.8, '#8a6244'); for (const y of [2.4, 3.9]) P('cyl-', x, h + y, z, 2.88, .1, 2.88, '#3a332e'); P('cone', x, h + 5, z, 3.1, 1.1, 3.1, '#5c4232'); };
  const NAMES = ['Bagels', 'Pizza by the slice', 'Laundry', 'Records', 'Corner deli', 'Barber', 'Flowers', 'Hot dogs', 'Books', 'Sneakers', 'Coffee', 'Hardware'];
  const shops = { w: 10, f(P, w, d, k, F) {
    const h = 7 + (k % 4) * 1.4, z = d / 2, col = pickOf(BRICK, k), dk = pickOf(TRIM, k), aw = pickOf(['#d2453e', '#36905a', '#2f6ab4', '#e0992c', '#8a4aa0'], k); P('box@brick', 0, h / 2, 0, w - .06, h, d, col); P('box', 0, h + .1, z + .05, w, .4, .7, dk); P('box', 0, h - .25, z + .05, w - .2, .2, .4, dk); if (k % 3 === 1) { P('cyl', 0, h + .1, z, 3.4, .34, 3.4, dk, 0, 0, Math.PI / 2); }
    P('box', 0, 1.75, z + .03, w - .6, 3.5, .1, '#2a3036'); P('box@glass', -w * .1, 1.65, z + .08, w * .62, 2.3, .1, '#ffe0a0', .75); P('arch', w * .33, 1.6, z + .1, 1.4, 2.9, .14, aw); P('box@glass', w * .33, 1.8, z + .19, .8, 1.4, .04, '#ffe0a0', .7); P('box@stone', -w * .1, .3, z + .14, w * .66, .5, .2, '#8a8078');
    /* a rounded striped awning, then the name */ for (let i = 0; i < 7; i++) P('bay', (i - 3) * (w - .9) / 7, 3.05, z + .08, .95, (w - .9) / 7, 1.5, i % 2 ? '#f6efe0' : aw, 0, 0, 0, Math.PI / 2); P('box', 0, 4.1, z + .12, w - .8, 1, .24, '#15191d'); for (const y of [3.6, 4.6]) P('box', 0, y, z + .16, w - .7, .08, .3, aw, .9); { const [X, Z] = F.at(0, z + .12); signs.push([pickOf(NAMES, k), X, 4.12, Z, F.rot, 1.15, w - 1.2, .13, 60]); }
    for (let y = 6; y < h - .6; y += 2.2) for (let j = -1; j <= 1; j++) pane(P, j * w * .28, y, z, 1.3, 1.5, k + j * 3 + y * 5 | 0);
    /* on the pavement */ if (k % 3 === 0) for (const s of [-1, 1]) { P('cyl-', w * .33 + s * 1.05, .3, z + .55, .6, .6, .6, '#9a6a4a'); P('crown', w * .33 + s * 1.05, .95, z + .55, .75, .9, .75, pickOf(Props.LEAF, k), -.6); } else if (k % 3 === 1) for (let i = 0; i < 3; i++) { const x = -w * .32 + i * 1.1; P('box@wood', x, .3, z + .6, .95, .6, .7, '#b08a5a'); for (let q = 0; q < 4; q++) P('ball-', x + (q % 2 - .5) * .42, .68, z + .45 + (q >> 1) * .3, .3, .28, .3, pickOf(['#e8803a', '#d8443a', '#8ab83a'], i + k)); } else P('box', -w * .3, .6, z + .9, .9, 1.15, .08, '#23282d', 0, .2, -.16);
    if (k % 5 === 0) tower(P, 1, h, -1);
  } };
  const flats = { w: 15, f(P, w, d, k) {
    const h = 15 + (k % 5) * 2.6, z = d / 2, col = pickOf(BRICK, k + 2), dk = pickOf(TRIM, k), round = k % 2; P('box@brick', 0, h / 2, 0, w - .8, h, d, col); P('box', 0, h + .1, 0, w - .2, .4, d + .6, dk); P('box', 0, 3.4, z + .05, w - .7, .2, .3, dk); if (round) { P('bay@brick', 0, h / 2 + .3, z - .05, 5.6, h + .6, 1.7, col); P('bay', 0, h + .7, z, 6, .3, 1.95, dk); }
    P('arch@stone', round ? 0 : -5, 1.7, z + (round ? 1.7 : .05), 2.2, 3.2, .3, dk); P('arch@glass', round ? 0 : -5, 1.6, z + (round ? 1.38 : -.28), 1.6, 2.7, 1, '#ffe0a0', .8);
    for (let y = 5; y < h - 1; y += 2.7) for (let j = -2; j <= 2; j++) { const l = lit(k + j * 7 + y * 3 | 0); if (round && Math.abs(j) < 2) P('box@glass', j * 1.7, y, z + (j ? 1.12 : 1.63), j ? 1.1 : 1.5, 1.6, .12, ...l, j * .62); else { P('box', j * 2.6, y, z + .03, 1.75, 1.95, .1, dk); P('box@glass', j * 2.6, y, z + .07, 1.4, 1.6, .1, ...l); } }
    if (!round) for (let y = 3.9; y < h - 2; y += 2.7) { P('box', 2.6, y, z + .7, 4, .08, 1.3, '#23272c'); P('box', 2.6, y + .8, z + 1.32, 4, .06, .06, '#23272c'); P('box', 2.6, y + .4, z + 1.32, 4, .05, .05, '#23272c'); P('box', 2.6, y + 1.3, z + .7, .1, 2.9, .1, '#23272c', 0, 0, 0, .9); if (y < 14) flowers(P, 3.8, y + .2, z + 1.1, 1.2, k); }
    if (k % 3 === 0) P('mansard', 0, h + 1.8, 0, w - .8, 3, d, pickOf(SLATE, k)); else if (round) { P('cyl-', -4, h + .9, 0, 2, 1.6, 2, '#8a9096'); P('crown', 3, h + .8, 1, 2.4, 1.6, 2.2, '#5a9a50', -.4); } else tower(P, -3, h, 0);
  } };
  const sheds = { w: 24, f(P, w, d, k) {
    const h = 8 + (k % 3) * 1.5, z = d / 2, col = pickOf(['#a05c4a', '#8a827c', '#b0604c'], k), dk = pickOf(TRIM, k); P('box@brick', 0, h / 2, 0, w - .5, h, d, col); P('box', 0, h + .1, z, w - .2, .4, .7, dk); for (let i = 0; i < 3; i++) P('gable', (i - 1) * w * .32, h + 1.2, 0, d - .3, 2.2, w * .31, pickOf(SLATE, k), 0, Math.PI / 2);
    for (let j = -2; j <= 2; j++) { P('box@brick', j * 4.4 + 2.2, h / 2, z + .1, .5, h, .3, col); pane(P, j * 4.4, h - 2.2, z, 2.6, 2.6, k + j); } P('arch@stone', -w * .28, 2.1, z + .05, 5.4, 4.2, .3, dk); P('arch', -w * .28, 2, z + .17, 4.8, 3.8, .1, '#4a5a66'); for (let y = 1; y < 3.4; y += .6) P('box', -w * .28, y, z + .24, 4.6, .06, .06, '#33404a');
    /* a mural: a sun over waves */ const c = [['#2f86c4', '#f6c23c', '#f2f0e4'], ['#e86a4a', '#f6e2b0', '#3a9a8a'], ['#6a4ab8', '#f29ac0', '#40c0c8']][k % 3]; P('box', w * .2, 2.4, z + .05, 9.8, 4.2, .08, c[0]); P('cyl', w * .2 + 1.6, 2.9, z + .08, 2.6, .06, 2.6, c[1], .1, 0, Math.PI / 2); for (let i = 0; i < 6; i++) P('cyl', w * .2 - 4 + i * 1.6, .55 + (i % 2) * .15, z + .1, 1.7, .06, 1.4, i % 2 ? c[2] : c[1], 0, 0, Math.PI / 2); if (k % 2) tower(P, 6, h, -2);
  } };
  /* north: the brownstone streets */
  row(-104, -134, -47, -134, Math.PI, stone, 1); row(-33, -134, B0 - 1, -134, Math.PI, stone, 2); row(-190, -166, B0 - 2, -166, 0, stone, 3); row(-190, -187, 66, -187, 0, flats, 4);
  row(124, -187, 192, -187, 0, flats, 5); row(170, -168, 170, -110, -Math.PI / 2, shops, 6);
  /* east: shops under the train, flats behind */
  row(133, -134, 133, 30, Math.PI / 2, shops, 7); row(133, 48, 133, 134, Math.PI / 2, shops, 8); row(167, -106, 167, 134, -Math.PI / 2, shops, 9); row(188, -160, 188, 140, -Math.PI / 2, flats, 10);
  /* south */
  row(47, 134, 125, 134, 0, stone, 11); row(-104, 134, 33, 134, 0, stone, 12); row(-190, 167, 16, 167, Math.PI, sheds, 13, 14); row(-190, 188, 16, 188, Math.PI, flats, 14); row(-132, 82, -132, 138, Math.PI / 2, sheds, 15, 12); row(-160, 92, -160, 140, Math.PI / 2, flats, 16);
  /* north west: a small park */
  const tree = (x, z, k = 1) => { solid(x, z, .5, .5, 3); put(x, z, () => { Props.tree(x, z, k, [0, 0, 2, 0, 1][Math.abs(x * 3 + z | 0) % 5]); for (let i = 0; i < 7; i++) { const a = i * .9; Props.tuft(x + Math.sin(a) * .6, z + Math.cos(a) * .6, .8, i, -.05); if (i % 2) Props.flower(x + Math.sin(a) * .5, .3, z + Math.cos(a) * .5, 1.1, i + (x | 0)); } }); };
  /* its pond, with flowers and benches round it */
  { const x = -158, z = -90; put(x, z, () => { D('cyl@stone', T(x, -.05, z, 17, .3, 11), '#b8b0a0'); D('cyl@water', T(x, -.02, z, 15.6, .3, 9.8), '#2f9fe0'); for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, X = x + Math.sin(a) * 9.4, Z = z + Math.cos(a) * 6.6; Props.tuft(X, Z, 1.3, i); if (i % 2) Props.flower(X, .4, Z + .3, 1.6, i >> 2); if (i % 7 === 0) Props.bush(X * 1.004, Z, 1.1, i); } }); solid(x, z, 11.5, 7.4, .9); }
  for (let i = 0; i < 16; i++) { const x = -188 + (i % 8) * 7.6 + (i * 5 % 3), z = i < 8 ? -102 + i % 3 : -76 + i % 3; if (Math.hypot((x + 158) / 11, (z + 90) / 8) > 1) tree(x, z, .9 + i % 3 * .15); } for (let x = -100; x < 40; x += 18) if (Math.abs(x + 40) > 12) { tree(x, N + 9, .8); tree(x + 7, N - 9, .8); } for (let x = -96; x < 120; x += 20) if (Math.abs(x - 40) > 14) tree(x, S - 9, .8);

  /* ---------- lamps, cabs, a sign over each gate ---------- */
  const shine = Props.squares(CELL), lamp = (x, z, dx, dz) => { solid(x, z, .24, .24, 5); put(x, z, () => Props.lamp(x, z, dx, dz)); shine.put(x, z, () => Props.shine(x, z, dx, dz)); };
  for (let x = -105; x < 142; x += 26) { if (x < B0) lamp(x, N + 7.8, 0, -1); lamp(x + 6, S + 7.8, 0, -1); } for (let z = -130; z < 140; z += 26) lamp(W + 6.8, z, -1, 0);
  const cab = (x, z, rot, col = '#f6bc24') => { const F = Hub.frame(x, z, rot); F.solid(0, 0, 2, 4.4, 1.5); put(x, z, () => Props.car(F, col, col === '#f6bc24')); };
  [[-90, N + 5.8, 1], [-62, N - 5.8, -1], [8, N + 5.8, 1], [-10, N - 5.8, -1], [-80, S - 5.8, 1], [-24, S + 5.8, -1], [84, S - 5.8, 1]].forEach(([x, z, d], i) => cab(x, z, d * Math.PI / 2, i % 3 === 2 ? pickOf(['#3a4a60', '#7a2a2a', '#d8dce0'], i) : undefined));
  for (const [x, z, u, v] of Hub.GATES) { const w = 7.6; for (const s of [-1, 1]) { const a = x + (u ? 0 : s * w), b = z + (u ? s * w : 0); solid(a, b, 1.4, 1.4, 8); put(a, b, () => { D('box@brick', T(a, 4, b, 1.4, 8, 1.4), '#a04c3e'); D('box', T(a, 8.2, b, 1.8, .4, 1.8), '#e0d2b8'); D('ball', T(a, 8.9, b, 1, 1, 1), '#ffe6b8', .9); }); } put(x, z, () => { D('box', T(x, 7, z, u ? .6 : 14, 1.5, u ? 14 : .6), '#1f6a46'); for (const s of [-1, 1]) D('box', T(x, 7 + s * .8, z, u ? .7 : 14, .1, u ? 14 : .7), '#f2efe4', .7); }); signs.push(['Brooklyn', x, 7, z, u ? Math.PI / 2 : 0, 1.7, 12, .38, 90]); }

  /* ---------- the bridge ---------- */
  {
    const seg = (a, b, y0, y1, z, w, h, col, em = 0) => { const x = (a + b) / 2, l = Math.hypot(b - a, y1 - y0); put(x, z, () => D('box', T(x, (y0 + y1) / 2, z, l + .05, h, w, 0, 0, Math.atan2(y1 - y0, b - a)), col, em)); };
    for (let x = B0; x < B3; x += 3.5) { const a = x, b = Math.min(B3, x + 3.5), y0 = high(a), y1 = high(b); seg(a, b, y0 - .3, y1 - .3, N, 16, .6, '#4a5056'); for (const s of [-1, 1]) { seg(a, b, y0 + .75, y1 + .75, N + s * 7.9, .16, .16, '#b8a888'); seg(a, b, y0 + .35, y1 + .35, N + s * 7.9, .1, .1, '#8c8474'); P0.solid((a + b) / 2, N + s * 7.9, b - a, .4, Math.max(y0, y1) + 2.1, -1); if (b < B1 || a > B2) put(a, N, () => D('box@stone', T((a + b) / 2, (y0 + y1) / 4 - .35, N + s * 7.4, b - a, (y0 + y1) / 2 - .1, 1), '#b09a80')); } if (((x - B0) / 3.5 | 0) % 2) seg(a, b, y0 + .02, y1 + .02, N, .22, .04, '#f0d070', .14); }
    const TX = [79, 109], top = 25; for (const x of TX) { for (const s of [-1, 0, 1]) if (s) { solid(x, N + s * 9.6, 3.4, 3, top); put(x, N, () => { D('box@stone', T(x, top / 2 - .5, N + s * 9.6, 3.4, top + 1, 3), '#c4a888'); D('box@stone', T(x, 1, N + s * 9.6, 4.6, 2.4, 4.2), '#a08a70'); D('mansard', T(x, 2.7, N + s * 9.6, 4.6, 1, 4.2), '#b09a80'); }); }
      put(x, N, () => { D('gothic@stone', T(x, 0, N, 1, 1, 1), '#c4a888'); D('box@stone', T(x, top - .9, N, 3.4, 5, 18), '#c4a888'); D('box', T(x, top + 1.8, N, 4, .5, 23), '#d8c0a0'); D('mansard', T(x, top + 2.4, N, 3.6, .8, 22.4), '#b09a80'); D('box', T(x, 12, N + 9.6, 3.6, .4, 3.2), '#d8c0a0'); D('box', T(x, 12, N - 9.6, 3.6, .4, 3.2), '#d8c0a0'); }); }
    const sag = x => x < TX[0] ? lerp(1.2, top, Math.pow((x - B0) / (TX[0] - B0), 1.7)) : x > TX[1] ? lerp(1.2, top, Math.pow((B3 - x) / (B3 - TX[1]), 1.7)) : 9.4 + (top - 9.4) * Math.pow((x - 94) / 15, 2);
    for (const s of [-1, 1]) for (let x = B0; x < B3 - .1; x += 2.45) { const b = x + 2.45, y0 = sag(x), y1 = sag(Math.min(b, B3)); seg(x, b, y0, y1, N + s * 8.3, .26, .26, '#d8ccb4', .25); if (y0 > high(x) + 1.4) put(x, N, () => D('box', T(x, (y0 + high(x)) / 2, N + s * 8.3, .07, y0 - high(x), .07), '#c8bca4', .15)); }
    /* the river banks. The rail keeps people out of the water, except under the bridge where its ramps do */
    for (const x of [72.6, 115.4]) for (const [z0, z1] of [[-196, N - 8.4], [N + 8.4, -107]]) { const z = (z0 + z1) / 2, l = z1 - z0; solid(x, z, .4, l, 4); put(x, z, () => { D('box', T(x, .9, z, .14, .12, l), '#2b3036'); D('box', T(x, .5, z, .1, .08, l), '#2b3036'); D('box', T(x, .05, z, .8, .4, l), '#7d8187'); for (let q = z0 + 1; q < z1; q += 4) D('box', T(x, .5, q, .16, 1, .16), '#2b3036'); }); }
  }

  /* ---------- the elevated line over the east avenue ---------- */
  const TZ = 126; for (let z = -TZ; z <= TZ; z += 14) { /* no pillar in the mouth of the street from the east gate */ const legs = z === 42 ? [1] : [-1, 1]; for (const s of legs) solid(E + s * 6.6, z, .5, .5, 7); put(E, z, () => { for (const s of legs) D('box', T(E + s * 6.6, 3.4, z, .5, 7, .5), '#3f5a4c'); D('box', T(E, 7, z, 14, .7, .6), '#3f5a4c'); }); if (z < TZ) put(E, z + 7, () => { for (const s of [-1, 1]) { D('box', T(E + s * 5, 7.6, z + 7, .5, .7, 14), '#35493f'); D('box', T(E + s * 1.2, 7.98, z + 7, .16, .16, 14), '#9aa0a6'); } for (let i = 0; i < 7; i++) D('box', T(E, 7.8, z + 1 + i * 2, 5, .14, .7), '#4a3a30'); }); }
  { const x = E - 7.4, z = 60; put(x, z, () => { D('box', T(x + 1, 8, z, 3.4, .3, 40), '#6a6f76'); D('box', T(x, 11, z, 5, .2, 40), '#3f5a4c'); for (let i = -2; i <= 2; i++) D('box', T(x - .2, 9.5, z + i * 9, .2, 3, .2), '#2b3036'); D('box', T(x + 1.4, 10.4, z, .1, .8, 8), '#17191c', .3); }); signs.push(['Seaside line', x + 1.4, 10.4, z, Math.PI / 2, .85, 7.6, .08, 60]); }
  function train(tm) { /* there and back, resting at each end */ const L = 96, T0 = 26, u = tm / T0 % 2, k = u < 1 ? u : 2 - u, z = lerp(-L, L, ease(clamp((k - .12) / .76, 0, 1))); for (let i = -1; i <= 1; i++) { const q = z + i * 15.4; if (!Hub.near(E, q, 130) || !Hub.inView(E, q, 9, 9)) continue; D('rbox', T(E, 9.95, q, 3.1, 3, 15.2), '#d2d8dc'); D('box', T(E, 8.9, q, 3.14, .34, 13), '#2f78d0', .3); D('cyl-', T(E, 11.5, q, 1.2, .3, 1.2), '#9aa0a6'); for (let j = -2; j <= 2; j++) D('box', T(E, 10.3, q + j * 2.9, 3.06, 1, 1.9), '#ffe6a8', .8); } }

  /* ---------- the seaside: boardwalk, wheel and coaster ---------- */
  const WHEEL = [84, 176, 15.4, 13.6], CARS = 12, carAt = (i, tm) => { const a = tm * .16 + i / CARS * TAU; return [WHEEL[0] + Math.sin(a) * WHEEL[3], WHEEL[2] - Math.cos(a) * WHEEL[3]]; }, wheelTime = () => Date.now() / 1000 % 86400;
  const COLS = ['#e0483c', '#f0b030', '#2a8ac0', '#3aa06a'];
  put(WHEEL[0], WHEEL[1], () => { const [x, z, y] = WHEEL; for (const s of [-1, 1]) for (const t of [-1, 1]) D('box', T(x + t * 3.6, y / 2, z + s * 2.4, .5, y + 1.4, .5, 0, 0, t * .24), '#e8e4da', .1); D('cyl', T(x, y, z, 1.8, 5.6, 1.8, 0, Math.PI / 2), '#e0483c', .3); D('box', T(x, .12, z, 10, .3, 8), '#6a5038'); }); solid(WHEEL[0], WHEEL[1], 7, 6, 2.2);
  function wheel(tm) {
    const [x, z, y, r] = WHEEL; if (!Hub.near(x, z, 175) || !Hub.inView(x, z, 18, y)) return; const near = Hub.near(x, z, 100);
    for (let i = 0; i < CARS; i++) { const a = tm * .16 + i / CARS * TAU, m = a + Math.PI / CARS; for (const s of [-1, 1]) { D('box', T(x + Math.sin(m) * r * .97, y - Math.cos(m) * r * .97, z + s * 1.5, r * .535, .24, .2, 0, 0, m), '#f2efe4', .5); if (near) D('box', T(x + Math.sin(a) * r / 2, y - Math.cos(a) * r / 2, z + s * 1.5, .14, r, .14, 0, 0, a), COLS[i % 4], .5); } const [cx0, cy] = carAt(i, tm); D('rbox', T(cx0, cy - 1.15, z, 1.9, 1.1, 2.2), COLS[i % 4], .2); D('box', T(cx0, cy + .5, z, 2, .14, 2.3), COLS[i % 4], .2); if (near) for (const s of [-1, 1]) D('box', T(cx0 + s * .9, cy - .2, z, .1, 1.5, .1), '#e8e4da'); }
  }
  const ride = t => [156 + Math.cos(t) * 22, 5.6 + Math.sin(t * 3 + 1) * 3 + Math.sin(t * 2) * 1.6, 177 + Math.sin(t) * 6.5];
  for (let i = 0; i < 44; i++) { const a = ride(i / 44 * TAU), b = ride((i + 1) / 44 * TAU), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2, l = Math.hypot(b[0] - a[0], b[2] - a[2]); put(x, z, () => { D('box', T(x, y, z, .9, .2, Math.hypot(l, b[1] - a[1]) + .1, Math.atan2(b[0] - a[0], b[2] - a[2]), -Math.atan2(b[1] - a[1], l)), '#d8463a', .25); D('box', T(x, y / 2 - .1, z, .2, y, .2), '#e6dcc4'); if (y > 4) D('box', T(x, y / 2, z, .14, l * 1.1, .14, Math.atan2(b[0] - a[0], b[2] - a[2]), .9), '#e6dcc4'); }); }
  for (const [x, z, w, d] of [[156, 169.6, 48, .3], [156, 184.4, 48, .3], [132, 177, .3, 15], [180, 177, .3, 15]]) { solid(x, z, w, d, 1.6); put(x, z, () => { D('box', T(x, 1, z, w, .12, d), '#e8e4da', .1); D('box', T(x, .5, z, w, .1, d), '#e8e4da', .1); }); }
  function coaster(tm) { if (!Hub.near(156, 177, 130)) return; for (let i = 0; i < 4; i++) { const t = tm * .55 - i * .075, a = ride(t), b = ride(t + .02); D('rbox', T(a[0], a[1] + .55, a[2], 1.1, .8, 1.6, Math.atan2(b[0] - a[0], b[2] - a[2]), -Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]))), COLS[i], .2); } }
  /* stalls along the boardwalk, with the sea behind a rope */
  [[34, 'Hot dogs'], [48, 'Ice cream'], [62, 'Ring toss'], [108, 'Cotton candy'], [122, 'Arcade']].forEach(([x, n], i) => { const z = 170; solid(x, z, 6, 3.4, 3.4); put(x, z, () => { D('box@wood', T(x, .7, z, 6, 1.4, 3.4), '#d09a62'); D('box', T(x, 4.5, z - 1.7, 5.6, .9, .14), COLS[(i + 1) % 4]); for (const s of [-1, 1]) D('box', T(x + s * 2.6, 3.7, z - 1.66, .12, 1.4, .12), '#e8dcc4'); D('box', T(x, 1.9, z + 1.4, 6, 2.6, .4), '#c8b48c'); D('box', T(x, 2, z - .2, 5.6, 1.1, 2.6), '#ffe2a0', .6); for (let k = -3; k <= 3; k++) D('box', T(x + k * .92, 3.4, z - .3, .92, .16, 4.4, 0, -.12), k % 2 ? '#f5f0e2' : COLS[i % 4], .1); }); signs.push([n, x, 4.5, z - 1.7, 0, .95, 5.4, .1, 45]); });
  solid(109, 184.4, 174, .3, 3.4); for (let x = 24; x < 130; x += 7) put(x, 184, () => { D('box', T(x, .5, 184.4, .2, 1.1, .2), '#8a6a48'); D('box', T(x + 3.5, .8, 184.4, 7, .08, .08), '#d8c8a0'); });
  P0.thing({ id: 'wheel', x: WHEEL[0], z: WHEEL[1] - 4.4, r: 3, label: 'Ride the wheel', use() {
    let i = 0, best = 99; for (let k = 0; k < CARS; k++) { const y = carAt(k, wheelTime())[1]; if (y < best) { best = y; i = k; } } const me = Hub.me; let m = null; me.ang = Hub.view.yaw = Math.PI; Hub.view.pitch = .2;
    m = Hub.take({ id: 'wheel', exit: 'Get off', move(me) { const [x, y] = carAt(i, wheelTime()); me.x = x; me.y = y - 1.1; me.z = WHEEL[1]; me.vx = me.vz = me.vy = 0; me.on = true; }, leave() { me.x = WHEEL[0]; me.y = 0; me.z = WHEEL[1] - 5; } });
  } });
  Object.assign(Hub.spots, { brooklyn: ['Brownstones', -40, -138, Math.PI], bridge: ['Bridge', 36, N + 3, Math.PI / 2], train: ['Elevated train', E, 112, Math.PI], seaside: ['Seaside', 84, 160, 0] });

  /* ---------- a lap: eight points around the avenue, either way. Only counted at riding speed ---------- */
  const MARKS = [[20, S], [E, 90], [E, -90], [10, N], [-90, N], [W, -90], [W, 60], [-70, S]], lap = { n: 0, last: -1, way: 0, t: 0, from: 0 };
  function laps() {
    const me = Hub.me, i = MARKS.findIndex(m => Math.abs(me.x - m[0]) < 8 && Math.abs(me.z - m[1]) < 8); if (i < 0 || i === lap.last) return; const t = performance.now(), d = (i - lap.last + 8) % 8, way = d === 1 ? 1 : d === 7 ? -1 : 0;
    if (Math.hypot(me.vx, me.vz) < 7.5 || lap.last < 0 || !way || lap.way && way !== lap.way || t - lap.seen > 45000) { lap.n = 0; lap.way = 0; lap.last = i; lap.t = lap.seen = t; return; }
    lap.last = i; lap.seen = t; lap.way = way; if (++lap.n < 8) { if (lap.n === 1) toast('Lap of Brooklyn started'); return; }
    const s = ((t - lap.t) / 1000).toFixed(1); let best = 0; try { best = +localStorage.ccLap || 0; if (!best || +s < best) localStorage.ccLap = s; } catch { } toast(`Lap of Brooklyn: ${s} seconds` + (best ? +s < best ? ', a new best' : `. Your best is ${best}` : '')); Snd.coin(2); lap.n = 0; lap.t = t;
  }

  /* ---------- traffic: cars go round the avenue both ways by the clock, and wait for whoever stands in front of them ---------- */
  const R = 9, LANE = 3, WAY = [[W, N], [E, N], [E, S], [W, S]];
  /* the point s metres along the avenue, corners rounded: [x, z, direction] */
  const route = (o => { const l = []; let at = 0; for (let i = 0; i < 4; i++) { const [x0, z0] = WAY[i], [x1, z1] = WAY[(i + 1) % 4], n = Math.hypot(x1 - x0, z1 - z0), u = (x1 - x0) / n, v = (z1 - z0) / n; l.push({ at, n: n - 2 * R, x: x0 + u * R, z: z0 + v * R, u, v }); at += n - 2 * R + R * Math.PI / 2; } o.long = at; o.f = (s, side) => { s = (s % at + at) % at; let i = 3; while (l[i].at > s) i--; const q = l[i], t = s - q.at; let x, z, u = q.u, v = q.v; if (t <= q.n) { x = q.x + u * t; z = q.z + v * t; } else { const a = (t - q.n) / R, c = Math.cos(a), k = Math.sin(a), cx = q.x + u * q.n - v * R, cz = q.z + v * q.n + u * R; x = cx + v * R * c + u * R * k; z = cz - u * R * c + v * R * k; const U = u * c - v * k; v = u * k + v * c; u = U; } return [x - v * side, z + u * side, u, v]; }; return o; })({});
  const cars = [...Array(12)].map((_, i) => { const d = i % 2 ? 1 : -1, body = solid(0, 0, 1.9, 4.4, 1.55); body.off = true; return { i, d, s0: (i >> 1) * route.long / 6 + (d > 0 ? 0 : 70), v: 7.5, lag: 0, body, x: 0, z: 0, y: 0, rot: 0, tilt: 0, col: i % 3 === 0 ? '#f6bc24' : pickOf(['#d2453e', '#3a6ab0', '#e4e6e8', '#3a8a6a', '#4a5058', '#e08a3a'], i) }; });
  function drive(dt) {
    const me = Hub.me, off = !!Hub.quiet; for (const c of cars) {
      const p = route.f(c.d * (c.s0 + clock() * c.v - c.lag), c.d * LANE), dx = me.x - p[0], dz = me.z - p[1], u = p[2] * c.d, v = p[3] * c.d, a = dx * u + dz * v, b = Math.abs(dx * v - dz * u); if (a > 1 && a < 7.5 && b < 2 && Math.abs(me.y - c.y) < 3 && c.lag < 60) c.lag += c.v * dt; else c.lag = Math.max(0, c.lag - 2.5 * dt);
      c.x = p[0]; c.z = p[1]; c.rot = Math.atan2(u, v); const o = c.body, on = Math.abs(c.z - N) < 8; c.y = on ? high(c.x) : 0; c.tilt = on ? -Math.atan(high(c.x + u) - high(c.x - u)) / 2 : 0; o.x = c.x; o.z = c.z; o.s = Math.sin(c.rot); o.c = Math.cos(c.rot); o.y0 = c.y - .5; o.y1 = c.y + 1.55; o.off = off;
    }
  }
  /* people out for a walk: [x, z from, x, z to, how many] */
  const WALKS = [[26, 163.5, 130, 163.5, 5], [-100, 158.9, 14, 158.9, 3], [141.2, -106, 141.2, 26, 4], [158.8, -100, 158.8, 120, 5], [141.2, 54, 141.2, 126, 2]], folk = WALKS.flatMap(([x0, z0, x1, z1, n], w) => [...Array(n)].map((_, i) => ({ x0, z0, x1, z1, l: Math.hypot(x1 - x0, z1 - z0), at: i / n * 2, v: 1.1 + (i * 7 + w * 3) % 5 * .12, i: i * 5 + w * 3 })));
  const SKIN = ['#8a5a3c', '#f0c8a0', '#c68a5e', '#5c3a28', '#e0aa80'], COAT = ['#d2453e', '#3a6ab0', '#e0a83a', '#3a8a6a', '#8a5aa8', '#e8e2d4', '#4a5460'], HAIR = ['#2a1e18', '#6a4426', '#c89a4a', '#1c1c20'];
  const clock = () => calm.matches ? 40 : Date.now() / 1000 % 86400;
  function streets() {
    const t = clock(), me = Hub.me, was = Gfx.far; if (!Hub.quiet) for (const c of cars) { if (!Hub.near(c.x, c.z, 140) || !Hub.inView(c.x, c.z, 3, c.y + 1)) continue; Gfx.far = Math.hypot(me.x - c.x, me.z - c.z) > 20; Props.car(Hub.frame(c.x, c.z, c.rot), c.col, c.col === '#f6bc24', c.y, c.tilt); }
    for (const p of folk) {
      const k = (p.at + t * p.v / p.l) % 2, back = k > 1, q = back ? 2 - k : k, x = lerp(p.x0, p.x1, q), z = lerp(p.z0, p.z1, q); if (!Hub.near(x, z, 65) || !Hub.inView(x, z, 1.2)) continue; Gfx.far = Math.hypot(me.x - x, me.z - z) > 20;
      const F = Hub.frame(x, z, Math.atan2(p.x1 - p.x0, p.z1 - p.z0) + (back ? Math.PI : 0)), a = Math.sin(t * p.v * 4.4 + p.i) * .5, b = Math.abs(Math.cos(t * p.v * 4.4 + p.i)) * .04, coat = pickOf(COAT, p.i), skin = pickOf(SKIN, p.i), hair = pickOf(HAIR, p.i), P = F.draw;
      for (const s of [-1, 1]) { P('cyl-', s * .11, .42, Math.sin(a * s) * .2, .17, .86, .17, '#333c4a', 0, 0, -a * s); P('box', s * .11, .05, Math.sin(a * s) * .42 + .05, .15, .1, .3, '#20242a'); P('cyl-', s * .27, 1.14 + b, -Math.sin(a * s) * .13, .12, .62, .12, coat, 0, 0, a * s, s * .12); }
      P('ball-', 0, 1.15 + b, 0, .5, .86, .34, coat); P('ball-', 0, 1.72 + b, .01, .3, .34, .32, skin); P('ball-', 0, 1.79 + b, -.04, .34, .3, .33, hair); if (p.i % 3 === 0) P('ball-', 0, 1.62 + b, -.1, .36, .5, .24, hair); if (p.i % 4 === 1) P('box', .36, .7 + b, 0, .1, .3, .34, '#c08a4a');
    }
    Gfx.far = was;
  }

  const FINE = new Set(['tuft', 'bloom', 'arch', 'bay', 'ball', 'cyl-', 'ball-', 'cone', 'ring', 'carTop', 'carBody', 'box@wood', 'cyl@stone', 'cyl@water']);
  Hub.world({
    floor: (x, z) => x > B0 && x < B3 && Math.abs(z - N) < 8 ? high(x) : 0,
    draw(tm) {
      if (!Gfx.ok || Hub.indoors && Hub.indoors.shut) return; const me = Hub.me; for (const c of cells.values()) { if (!Hub.near(c.x, c.z, 190) || !Hub.inView(c.x, c.z, 40, 8)) continue; if (!c.b) { c.b = Gfx.bake(() => { for (const f of c.l) f(); }); /* the same without its small shapes, for far away: each kind of shape costs a draw */ c.far = Object.fromEntries(Object.entries(c.b).filter(([k]) => !FINE.has(k))); } Gfx.batch(Hub.near(c.x, c.z, 62) ? c.b : c.far, Math.abs(me.x - c.x) > 40 || Math.abs(me.z - c.z) > 40); }
      const was = Gfx.far, t = calm.matches ? 40 : wheelTime(); Gfx.far = true; train(t); wheel(wheelTime()); coaster(t); Gfx.far = was; streets(t);
      if (Gfx.cam.sky && Gfx.cam.sky.night > .3) shine.draw(95); const e = Gfx.cam.eye; for (const [s, x, y, z, turn, h, wide, off, far] of signs) if (Hub.near(x, z, far) && Hub.inView(x, z, 4, y)) Props.board(s, x, y, z, turn, h, '#ffffff', wide, off);
    },
    step(dt) { laps(); drive(dt); }
  });
}
