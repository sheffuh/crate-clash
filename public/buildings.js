/* The buildings of the hub: a shell with a doorway, a roof one can land on, a ceiling with lamps, and what makes each inside its own.
   Load after every section and before decor.js, which hangs the pictures. Open-air plots (track, court, park, soccer, garden) have none.
   Only the insides that can be seen are drawn: h.open says so for this frame. Hub.indoors is the building the player is in */
'use strict';
{
  const PI = Math.PI, P = Hub.plots, DARK = '#1b2026', GOLD = '#d8a848', THICK = .5, pick = Props.pick;
  /* F: a frame with its door at +z. w, d: inner size. A plot has its entrance sign at its front edge, so its front wall stands .7 further in. o: { H height, gap half the doorway's width, gapH, wall [surface, colour], trim, fin colour of the uprights, ceil, floor, warm colour of the lamps,
     win windows or false, lamps [[x, z]], roof what stands on it, inside(D, F) } */
  function house(id, F, w, d, o) {
    const front = d / 2 + (P[id] ? -.45 : .25), h = { id, F, w, d, front, H: o.H, l: [], open: true, holds: (x, z) => { const [a, b] = F.local(x, z); return Math.abs(a) < w / 2 && b > -d / 2 && b < front - .25; }, put(f) { h.l.push(f); h.things = null; } }, H = o.H, gap = o.gap || 5.6, gapH = o.gapH || 5.2, X = w / 2 + .25, B = d / 2 + .25, Z = front, L = B + Z + .5, C = (Z - B) / 2, side = X - gap; /* B back wall, Z front wall, L length, C middle */
    F.solid(0, -B, w + 1, THICK, H + .6); for (const s of [-1, 1]) { F.solid(s * X, C, THICK, L, H + .6); F.solid(s * (gap + side / 2), Z, side, THICK, H + .6); } F.solid(0, Z, gap * 2, THICK, H + .6 - gapH, gapH); F.solid(0, C, w + 1, L, .6, H);
    h.shell = () => {
      const D = F.draw, [m, c] = o.wall, W = w + 1, T0 = .5; D(m, 0, H / 2, -B, W, H, T0, c); for (const s of [-1, 1]) { D(m, s * X, H / 2, C, T0, H, L, c); D(m, s * (gap + side / 2), H / 2, Z, side + .25, H, T0, c); } D(m, 0, (H + gapH) / 2, Z, gap * 2, H - gapH, T0, c);
      /* foot, cornice, and a frame round the doorway */
      const band = (y, hh, out, col, em = 0, foot) => { D('box', 0, y, -B, W + out, hh, T0 + out, col, em); for (const s of [-1, 1]) { D('box', s * X, y, C, T0 + out, hh, L + out, col, em); if (foot) D('box', s * (gap + side / 2), y, Z, side + out, hh, T0 + out, col, em); } if (!foot) D('box', 0, y, Z, W + out, hh, T0 + out, col, em); };
      band(.35, .7, .24, DARK, 0, 1); band(H + .1, .5, .5, o.trim); band(H - .55, .14, .16, o.fin, .7); for (const s of [-1, 1]) D('box', s * (gap + .1), gapH / 2, Z, .4, gapH, .8, o.trim); D('box', 0, gapH + .05, Z, gap * 2 + .6, .3, .8, o.trim); D('box', 0, gapH - .12, Z, gap * 2 - .2, .08, .6, o.fin, 1);
      /* uprights with windows between them, on every side */
      const runs = [[F.sub(0, -B, PI), W], [F.sub(-X, C, -PI / 2), L], [F.sub(X, C, PI / 2), L]]; runs.forEach(([G, len], k) => { const n = Math.max(2, Math.round(len / 6.2)); for (let i = 0; i <= n; i++) { const a = (i / n - .5) * (len - .6); G.draw(m, a, H / 2, .32, .7, H - .2, .36, o.up || c); G.draw('box', a, H - 1.3, .54, .34, .9, .1, o.fin, .75); } if (o.win) for (let i = 0; i < n; i++) { const a = ((i + .5) / n - .5) * (len - .6), [y, hh, ww] = o.win, lit = (i * 5 + k * 3) % 4; pane(G, a, y, 0, ww, hh, lit ? o.warm : '#3a5468', lit ? .55 : .15); } });
      for (const s of [-1, 1]) { const n = Math.round((side - 1) / 5); for (let i = 0; i < n; i++) { const a = s * (gap + 1 + (i + .5) * (side - 1) / n); if (o.win) pane(F, a, Math.min(o.win[0], 3.4), Z, Math.min(3, (side - 1) / n - 1), Math.max(o.win[1], 2.2), o.warm, .6); } D(m, s * (X - .2), H / 2, Z + .2, .9, H - .2, .5, o.up || c); }
      function pane(G, a, y, z, ww, hh, col, em) { G.draw('box', a, y, z, ww + .3, hh + .3, .66, o.trim); G.draw('box@glass', a, y, z, ww, hh, .78, col, em); G.draw('box', a, y, z, .1, hh, .84, o.trim); G.draw('box', a, y + hh * .15, z, ww, .1, .84, o.trim); }
      /* the roof: gravel, a skylight, and machines */
      D('box@tar', 0, H + .3, C, W, .6, L, o.roofCol || '#565e66'); const sky = Math.min(w, d) * .42; D('box', 0, H + .7, -d * .08, sky + .5, .3, sky + .5, o.trim); D('box@glass', 0, H + .8, -d * .08, sky, .3, sky, o.warm, .35); for (let i = -1; i <= 1; i++) { D('box', i * sky / 3, H + .98, -d * .08, .14, .06, sky, o.trim); D('box', 0, H + .98, -d * .08 + i * sky / 3, sky, .06, .14, o.trim); }
      for (const [a, b, k] of [[-.36, -.36, 0], [.36, .3, 1], [.34, -.38, 2]]) { const x = a * w, z = b * d; if (k === 1 && w > 30) { D('cyl', x, H + 2.6, z, 2.6, 2.4, 2.6, '#8a5a3c'); D('cone', x, H + 4.3, z, 2.9, 1, 2.9, '#5a4034'); for (const s of [-1, 1]) for (const t of [-1, 1]) D('box', x + s * .8, H + 1, z + t * .8, .16, 1.4, .16, '#39424b'); } else { D('box', x, H + 1.1, z, 2.4, 1.1, 1.8, '#9aa3aa'); D('cyl', x, H + 1.7, z, 1.3, .12, 1.3, '#4a525a'); } }
    };
    h.room = () => { const D = F.draw; D('box', 0, H - .06, C, w, .1, L - 1, o.ceil); if (o.floor) D(o.floor[0], 0, -.2, 0, w, .5, d, o.floor[1]); for (const [a, b] of o.lamps) { const [x, z] = F.at(a, b); Gfx.light(x, H - 1.6, z, o.warm, o.reach || 13, 1.1); } if (o.inside) o.inside(D, F, h); }; /* overhead, so without shadows */
    F.house = h; Hub.houses.push(h); return h;
  }

  /* ---------- pieces for ceilings and corners ---------- */
  const beams = (D, H, w, d, n, col, across = true) => { for (let i = 0; i < n; i++) { const t = ((i + .5) / n - .5); D('box', across ? 0 : t * w, H - .3, across ? t * d : 0, across ? w : .4, .4, across ? .4 : d, col); } };
  const strip = (D, a, y, b, len, col, along = false, em = 1) => D('box', a, y, b, along ? .14 : len, .1, along ? len : .14, col, em);
  const chandelier = (D, a, b, y, r, top, col = GOLD, bulb = '#ffe2a0') => { D('cyl', a, (y + top) / 2, b, .08, top - y, .08, col); for (const [k, R] of [[0, r], [.55, r * .6]]) { D('ring', a, y + k, b, R * 2, R * 1.2, R * 2, col, .2); const n = Math.round(R * 7); for (let i = 0; i < n; i++) { const t = i / n * TAU; D('box', a + Math.sin(t) * R, y + k + .2, b + Math.cos(t) * R, .12, .28, .12, bulb, 1); } } D('ball', a, y - .1, b, .5, .5, .5, bulb, .8); };
  const pendant = (D, a, b, y, top, col, r = 1.5, bulb = '#ffe0a0') => { D('cyl', a, (y + top) / 2, b, .06, top - y, .06, DARK); D('cone', a, y, b, r, r * .5, r, col); D('cyl', a, y - r * .24, b, r * .7, .06, r * .7, bulb, 1); };
  const lantern = (D, a, b, y, top, col, r = .9) => { D('cyl', a, (y + top) / 2, b, .04, top - y, .04, DARK); D('ball', a, y, b, r, r * 1.1, r, col, .85); for (const s of [-1, 1]) D('cyl', a, y + s * r * .55, b, r * .5, .1, r * .5, DARK); };
  const banner = (D, a, b, y, w, h, col, col2, ry = 0) => { D('box', a, y + h / 2 + .06, b, ry ? .1 : w + .3, .1, ry ? w + .3 : .1, GOLD); D('box', a, y, b, ry ? .06 : w, h, ry ? w : .06, col, .12); D('box', a, y - h / 2 + .3, b, ry ? .08 : w, .16, ry ? w : .08, col2, .5); D('box', a, y + h / 2 - .3, b, ry ? .08 : w, .16, ry ? w : .08, col2, .5); };
  const cup = (D, a, y, b, s, col = '#f0c860') => { D('box', a, y + .1 * s, b, .6 * s, .2 * s, .6 * s, DARK); D('cyl', a, y + .4 * s, b, .16 * s, .5 * s, .16 * s, col); D('ball', a, y + .8 * s, b, .62 * s, .62 * s, .62 * s, col, .1); D('cyl', a, y + 1.02 * s, b, .66 * s, .3 * s, .66 * s, col, .1); for (const k of [-1, 1]) D('ring', a + k * .4 * s, y + .9 * s, b, .4 * s, .6 * s, .4 * s, col, .1, 0, PI / 2); };
  const plant = (D, a, b, s = 1) => { D('cyl', a, .4 * s, b, .9 * s, .8 * s, .9 * s, '#c0b6a4'); for (let i = 0; i < 7; i++) { const t = i / 7 * TAU; D('cone', a + Math.sin(t) * .35 * s, 1.5 * s, b + Math.cos(t) * .35 * s, .34 * s, 1.7 * s, .34 * s, pick(Props.LEAF, i), 0, 0, Math.cos(t) * .45, -Math.sin(t) * .45); } };
  /* something solid against a wall. Left out where people have to get by */
  const stand = (h, a, b, w, d, H, f) => { const F = h.F; F.solid(a, b, w, d, H); h.put(() => f(F.sub(a, b).draw)); };

  /* ---------- casino: deep red and gold, chandeliers under a coffered ceiling ---------- */
  house('casino', P.casino, 52, 46, { H: 9, wall: ['box@stone', '#7a2f3e'], up: '#5c2230', trim: '#e0b458', fin: '#ffcf50', ceil: '#3a1620', warm: '#ffc878', reach: 16, lamps: [[-14, -10], [14, -10], [0, 2], [-14, 12], [14, 12]], inside(D, F, h) {
    beams(D, h.H, 52, 46, 6, '#c89a40'); beams(D, h.H, 52, 46, 7, '#c89a40', false); for (const [a, b] of [[-14, -10], [14, -10], [-14, 12], [14, 12]]) chandelier(D, a, b, 6.3, 1.5, 9); chandelier(D, 0, 2, 6.2, 2.4, 9);
    for (let i = -4; i <= 4; i++) { if (Math.abs(i) < 1) continue; D('box', i * 5.6, 7.9, -22.75, 3.2, 1.6, .2, '#8a1c2c'); D('box', i * 5.6, 7.15, -22.7, 3.3, .12, .26, GOLD, .5); } strip(D, 0, 7.15, -22.05, 51, '#ff5a6a'); for (const s of [-1, 1]) strip(D, s * 25.05, 7.15, 0, 45, '#ff5a6a', true);
  } });
  /* ---------- poker: a green club with a lamp over every table, a bar and shelves ---------- */
  {
    const h = house('poker', P.poker, 24, 30, { H: 8.2, wall: ['box@brick', '#3d6a56'], up: '#2c4e40', trim: '#d8b468', fin: '#7ff0c0', ceil: '#2e2018', warm: '#ffd090', win: [6.9, 1.1, 3], lamps: [[-5, -8], [5, 0], [-5, 7.5]], inside(D, F, h) {
      beams(D, h.H, 24, 30, 6, '#5a3e2a'); for (const [a, b] of [[-5, -8], [5, 0], [-5, 7.5]]) { pendant(D, a, b, 4.6, h.H, '#1f6a4c', 2.6); D('cyl', a, 4.36, b, 2.62, .08, 2.62, GOLD); } for (const s of [-1, 1]) D('box@wood', s * 11.1, 1.1, 0, .12, 2.1, 29, '#6a442c'); strip(D, 0, 6.15, -14.1, 23, '#ffd070');
    } });
    if (true) stand(h, 9.2, -11, 3.6, 1, 1.15, D => { D('box@wood', 0, .55, 0, 3.6, 1.1, 1, '#6a442c'); D('box', 0, 1.13, 0, 3.8, .08, 1.2, GOLD, .2); for (let i = 0; i < 5; i++) { D('cyl', -1.4 + i * .7, 1.35, -.2, .18, .4, .18, pick(['#3a8a5a', '#a8442c', '#d8a848', '#4a6ab0'], i), .3); } });
  }
  /* ---------- game lounge: brick and neon, lanterns over the chess tables, strips of light over the pong room ---------- */
  house('lounge', P.lounge, 46, 46, { H: 8.2, wall: ['box@brick', '#a2513f'], up: '#7c3a2e', trim: '#e6d6b8', fin: '#ff7a5a', ceil: '#241c28', warm: '#ffb07a', win: [5.4, 2, 3], reach: 15, lamps: [[-11, -4], [12.5, -6], [12.5, 7], [0, 16]], inside(D, F, h) {
    beams(D, h.H, 46, 46, 6, '#4a3230'); ['#ff5a8a', '#5ad8ff', '#ffd050', '#8af070'].forEach((c, i) => { strip(D, 0, h.H - .56, -17 + i * 11.5, 44, c); }); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) lantern(D, 7.5 + j * 9, -9 + i * 6, 5.4 - (i + j) % 2 * .5, h.H, pick(['#ff9a4a', '#ff6a5a', '#ffd070'], i + j));
    D('box', 0, 6.7, -22.7, 14, 2.1, .3, '#17141c'); for (const s of [-1, 1]) D('box', 0, 6.7 + s * 1.05, -22.55, 14.2, .1, .3, '#ff5a8a', 1); for (let i = 0; i < 9; i++) D('box', -5.6 + i * 1.4, 6.7 + Math.sin(i * 1.2) * .3, -22.5, .8, .8, .1, pick(['#ffd050', '#5ad8ff', '#ff5a8a', '#8af070'], i), .8, 0, 0, i * .3);
    plant(D, 21.4, -21.2, 1.2); plant(D, -21.4, 21, 1.1); plant(D, 21.4, 21, 1.1);
  } });
  /* ---------- garage: steel, strip lights, racing banners and a checkered line ---------- */
  house('garage', P.garage, 52, 46, { H: 8.2, wall: ['box', '#5b6573'], up: '#454e5a', trim: '#aab4c0', fin: '#8fa4ff', ceil: '#2b3138', warm: '#dfe8ff', win: [7, .9, 4], reach: 16, lamps: [[-14, -12], [14, -12], [0, 0], [-14, 12], [14, 12]], inside(D, F, h) {
    for (let i = -3; i <= 3; i++) D('cyl', i * 7.4 + 1, h.H - .7, 0, .3, 44, .3, i % 2 ? '#c05a3a' : '#8a949e', 0, 0, PI / 2); for (let i = 0; i < 6; i++) { const x = -20 + i * 8; banner(D, x, 9.5 * (i % 2 ? 1 : -1), 6.2, 1.9, 2.6, pick(['#d8323c', '#2f5fa8', '#e0a030'], i), '#ffffff'); }
    for (let i = 0; i < 26; i++) for (let k = 0; k < 2; k++) D('box', -5.4 + (i % 13) * .9, .06, 19 + k * .9 + (i > 12 ? 0 : 0), .9, .02, .9, (i + k) % 2 ? '#14181c' : '#f0f2f4'); strip(D, 0, 6.4, -22, 50, '#8fa4ff'); for (const s of [-1, 1]) strip(D, s * 25, 6.4, 0, 44, '#8fa4ff', true);
  } });
  /* ---------- match hall: a small stadium. A cube of screens hangs over the middle, cups line the walls ---------- */
  {
    const h = house('play', P.play, 24, 30, { H: 9.4, wall: ['box', '#38424d'], up: '#2a323b', trim: '#c8d4dc', fin: '#a8ff60', ceil: '#1c2228', warm: '#e6ffd0', win: [7.4, 1.1, 3], lamps: [[-6, -5], [6, -5], [0, 6]], inside(D, F, h) {
      beams(D, h.H, 24, 30, 5, '#39434d'); D('cyl', 0, 8.6, 4, .2, 1.8, .2, '#8a949e'); D('box', 0, 7, 4, 3.4, 1.9, 3.4, '#0e1216'); for (let i = 0; i < 4; i++) { const t = i * PI / 2; D('box', Math.sin(t) * 1.72, 7, 4 + Math.cos(t) * 1.72, 3, 1.5, .06, ['#4aa8e8', '#93d562', '#ffc040', '#ff5a6a'][i], .75, t); } for (const y of [5.98, 8.02]) D('box', 0, y, 4, 3.6, .12, 3.6, '#a8ff60', .9);
      for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) banner(D, s * 11.6, -9 + i * 8.5, 6.5, 2.2, 3.4, pick(['#2f7a3a', '#1f5a8a', '#a8761c'], i + (s > 0 ? 1 : 0)), '#ffffff', 1); strip(D, s * 11.8, 4.2, 0, 29, '#a8ff60', true); }
    } });
    for (const s of [-1, 1]) for (const z of [5, 10]) stand(h, s * 11, z, 1.2, 3, 2.6, D => { D('box', 0, .5, 0, 1.2, 1, 3, '#262e36'); D('box', 0, 1.04, 0, 1.3, .08, 3.1, '#a8ff60', .5); for (let i = -1; i <= 1; i++) cup(D, 0, 1.08, i * .95, i ? 1 : 1.35, i ? '#c8d0d8' : '#f0c860'); });
  }
  /* ---------- practice range and 1v1 arena: a lobby in front of the doors that were there already ---------- */
  const lobby = (id, o, inside) => { const h = house(id, P[id], 46, 52, { H: 10.2, gapH: 5.2, win: [6.4, 2.2, 3], reach: 15, lamps: [[-13, 20], [0, 20], [13, 20]], ...o, inside }); for (const s of [-1, 1]) stand(h, s * 22.2, 13.6, 2.5, .4, 10, D => { D('box', 0, 5, 0, 2.6, 10, .4, o.up); D('box', 0, .3, .1, 2.6, .6, .4, DARK); }); return h; }; /* nobody gets behind the doors */
  {
    const h = lobby('range', { wall: ['box', '#59645c'], up: '#454f48', trim: '#c8d0c0', fin: '#8af070', ceil: '#2a302c', warm: '#f0ffd8' }, (D, F, h) => {
      beams(D, h.H, 46, 52, 9, '#454f48'); for (let i = 0; i < 5; i++) { const x = -18 + i * 9; D('box', x, 8.6, 20, 4, .16, .7, '#3a423c'); D('box', x, 8.5, 20, 3.8, .08, .5, '#f4ffe8', 1); D('cyl', x, 9.4, 20, .06, 1.6, .06, DARK); } for (let i = 0; i < 24; i++) D('box', -22 + i * 1.9, .05, 25, .9, .03, .5, i % 2 ? '#14181c' : '#f0c030', .1, .5);
      for (const s of [-1, 1]) for (const [x, z] of [[21.4, 16.4]]) { for (let k = 0; k < 3; k++) D('box@wood', s * x, .5 + k * .95, z, 1.9 - k * .3, .9, 1.7 - k * .3, pick(['#8a6a3a', '#5f7a44', '#9a7a48'], k), 0, k * .2); }
    }); for (const s of [-1, 1]) { stand(h, s * 21.4, 16.4, 2.1, 1.9, 2.8, () => { }); stand(h, s * 22.2, 21, 1, 4.4, 2.9, D => { D('box@wood', 0, 1.5, 0, .6, 2.8, 4.4, '#5a4634'); for (let i = 0; i < 4; i++) { D('box', -s * .36, .6 + i * .62, 0, .12, .1, 4, '#c8d0c0'); D('box', -s * .42, .74 + i * .62, .2, .14, .2, 2.6, pick(['#3a4440', '#6a4a2c', '#2c3a4a', '#8a3a2c'], i)); D('box', -s * .42, .62 + i * .62, -.5, .14, .4, .3, '#20262a'); } }); }
  }
  {
    const h = lobby('duel', { wall: ['box@stone', '#6a4a7c'], up: '#4c3460', trim: '#e0c8f0', fin: '#e07aff', ceil: '#221a2c', warm: '#f0c8ff' }, (D, F, h) => {
      beams(D, h.H, 46, 52, 9, '#3c2c4c'); for (const s of [-1, 1]) { const c = s < 0 ? '#4f9ae8' : '#ff6a5a'; for (let i = 0; i < 4; i++) strip(D, s * 11.5, 9.4, 15.5 + i * 2.8, 20, c); banner(D, s * 7, 17, 7, 2.6, 3.6, s < 0 ? '#23508a' : '#a02c30', '#ffffff'); banner(D, s * 18, 17, 7, 2.6, 3.6, s < 0 ? '#23508a' : '#a02c30', '#ffffff'); D('box', s * 11.5, .05, 20, 20, .03, 8, s < 0 ? '#2a3a5c' : '#5c2a34'); D('cyl', s * 12, 1.6, 20, 2.2, .08, 2.2, c, .8); }
      D('box', 0, .06, 20, .3, .03, 10, '#ffffff', .7);
    }); for (const s of [-1, 1]) stand(h, s * 21.8, 20, 1.5, 6, 1.1, D => { D('box', 0, .5, 0, 1.5, 1, 6, '#2c2236'); D('box', 0, 1.03, 0, 1.6, .08, 6.1, s < 0 ? '#4f9ae8' : '#ff6a5a', .7); for (let i = -1; i <= 1; i++) cup(D, 0, 1.06, i * 1.9, i ? 1.1 : 1.6, i ? '#c8d0d8' : '#f0c860'); });
  }
  /* ---------- cloud lounge: its own house in the garden, with the door towards the pets ---------- */
  if (P.garden) {
    const F = P.garden.sub(12.4, .2, -PI / 2), h = house('cloud', F, 38, 20.9, { H: 6.6, gap: 4.2, gapH: 4, wall: ['box', '#4a4470'], up: '#38325a', trim: '#cbb8f0', fin: '#d06aff', ceil: '#1c1830', warm: '#e0a8ff', win: [4.6, 1.5, 3], lamps: [[-8, 0], [6, 0], [14, 0]], inside(D, F, h) {
      beams(D, h.H, 38, 20.9, 6, '#2e2848', false); for (let i = 0; i < 9; i++) lantern(D, -15 + i * 3.8, (i % 3 - 1) * 5.4, 5.3 - i % 2 * .3, h.H, pick(['#ff9ad8', '#9ae0ff', '#ffd890', '#b89aff'], i), .8); for (const s of [-1, 1]) strip(D, 0, 6.1, s * 10.2, 37, '#d06aff'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) D('box', s * (4.6 + i * .5), 2, 10.2, .4, 3.9, .16, i % 2 ? '#7a3a9a' : '#5a2a7a');
    } }); Hub.spots.cloud = ['Cloud Lounge', ...F.at(0, 13), Math.atan2(-F.s, -F.c)]; h.name = 'Cloud Lounge'; h.of = P.garden;
  }
  /* ---------- skin gallery: white walls and picture lights ---------- */
  {
    const F = Hub.frame(80.8, -36.2, -PI / 2), h = house('gallery', F, 15.2, 35.6, { H: 6.6, gap: 4.2, gapH: 4, wall: ['box@stone', '#e6e0d4'], up: '#cfc6b4', trim: '#c8a860', fin: '#ffd070', ceil: '#efe9dc', floor: ['box@wood', '#a88a60'], warm: '#fff0d0', win: false, lamps: [[0, -11], [0, 0], [0, 11]], inside(D, F, h) {
      for (const s of [-1, 1]) { D('box', s * 4.2, 6.2, 0, .12, .12, 34, DARK); for (let i = 0; i < 9; i++) { D('cyl', s * 4.2, 5.95, -16 + i * 4, .22, .4, .22, DARK); D('box', s * 4.2, 5.72, -16 + i * 4, .2, .08, .2, '#fff4d8', 1); } } D('box', 0, .06, 0, 3, .03, 34, '#8a2c3a'); for (const s of [-1, 1]) D('box', s * 1.5, .07, 0, .1, .03, 34, GOLD, .3);
      D('box@glass', 0, 6.5, 0, 5, .06, 22, '#e8f4ff', .8);
    } }); Hub.spots.gallery = ['Skin gallery', ...F.at(0, 20.5), Math.atan2(-F.s, -F.c)]; h.name = 'Skin gallery';
  }

  /* ---------- drawing: which insides can be seen, and the light in a room ---------- */
  let blend = 0; const was = Hub.sky;
  Hub.sky = () => {
    if (was) was(); const c = Gfx.cam, e = c.eye, me = Hub.me; Hub.indoors = null; for (const h of Hub.houses) { const [a, b] = h.F.local(e[0], e[2]), [x, z] = h.F.at(0, h.front + .3); h.near = Math.hypot(e[0] - h.F.x, e[2] - h.F.z) < 140 && Hub.inView(h.F.x, h.F.z, Math.hypot(h.w, h.d) / 2 + 2, 4); if (me.y < h.H && h.holds(me.x, me.z)) Hub.indoors = h; const inside = Math.abs(a) < h.w / 2 + .4 && b > -h.d / 2 - .4 && b < h.front + .4 && e[1] < h.H; h.open = inside || b > h.front && Math.hypot(e[0] - x, e[2] - z) < 58 && Hub.inView(x, z, 7, 3); if (inside) h.in = true; else h.in = false; }
    const h = Hub.indoors; if (h) { const [x, z] = h.F.at(0, h.front); h.open = true; h.shut = h.in && !Hub.inView(x, z, 6.5, 3); if (h.shut) for (const q of Hub.houses) if (q !== h) q.open = false; }
    blend = lerp(blend, h ? 1 : 0, Gfx.ease(.07)); const s = c.sky; if (blend < .01 || !s) return; const k = blend, w = h || last; last = w; const L = w.tone || (w.tone = [1.02, .96, .86]); s.light = s.light.map((v, i) => lerp(v, L[i] * 1.05, k)); s.amb = lerp(s.amb, 1.3, k); s.hor = s.hor.map((v, i) => lerp(v, .62, k * .6)); s.sun = s.sun.map((v, i) => lerp(v, [.22, .95, .3][i], k)); c.sun = s.sun;
  }; let last = null;
  for (const h of Hub.houses) h.tone = { casino: [1.12, .92, .74], poker: [.98, .94, .78], lounge: [1.1, .9, .82], garage: [.98, 1.02, 1.1], play: [.96, 1.06, .94], range: [1, 1.06, .92], duel: [1.02, .88, 1.12], cloud: [.98, .78, 1.12], gallery: [1.14, 1.08, .98] }[h.id];
  Hub.world({ draw() {
    if (!Gfx.ok) return; const at = Hub.indoors; for (const h of Hub.houses) { if (at && at.shut && h !== at) continue; if (h.near || h === at) { if (!h.outer) h.outer = Gfx.bake(h.shell); Gfx.batch(h.outer, !!at || Math.hypot(Hub.me.x - h.F.x, Hub.me.z - h.F.z) > 58); } if (h.open) { if (!h.inner) h.inner = Gfx.bake(h.room); Gfx.batch(h.inner, true); if (!h.things) h.things = Gfx.bake(() => { for (const f of h.l) f(); }); Gfx.batch(h.things, h !== at); } }
  } });
}
