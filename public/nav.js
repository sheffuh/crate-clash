/* Finding your way in the hub: the map, the small map in the corner, the compass, and the way to a place you picked.
   Load after every section and before showroom.js. Plots and Hub.spots get their markers by themselves.
   Nav.to(id) leads there, Nav.to(null) stops. A mode of Hub.take that leaves you walking or riding about sets nav: true */
'use strict';
const Nav = window.Nav = (() => {
  const SIZE = Hub.SIZE, PX = 3, CELL = 2, N = SIZE * 2 / CELL, UNSEEN = 1e9, PLACE = { brooklyn: '#c9795a', bridge: '#c4a888', train: '#6fae8c', seaside: '#4ab8e8', cloud: '#d06aff', gallery: '#ffcf50' };
  const diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), el = (tag, id, html) => { const e = document.createElement(tag); e.id = id; e.hidden = true; e.innerHTML = html; document.body.insertBefore(e, $('tools')); return e; };

  /* ---------- the places: { id, name, colour, x, z where the marker is, to: where the way leads } ---------- */
  let places = null; const icons = {};
  function all() {
    if (places) return places; places = [{ id: 'plaza', name: 'Plaza', colour: '#d98a1f', x: 0, z: 0, to: [0, 15] }];
    for (const p of Object.values(Hub.plots)) if (p.id !== 'stage') places.push({ /* the two narrow halls have their marker by the door, so that names do not overlap */ id: p.id, name: p.name, colour: p.colour, x: p.booth ? p.x * 1.2 : p.x, z: (p.booth ? p.z * 1.2 : p.z) * (p.w === 24 && !p.booth ? .62 : 1), booth: p.booth, about: p.about, to: p.at(0, p.d / 2 + (p.booth ? 1.5 : 3)) });
    for (const id in Hub.spots) { const s = Hub.spots[id]; places.push({ id, name: s[0], colour: PLACE[id] || '#c4a888', x: s[1], z: s[2], to: [s[1], s[2]] }); } return places;
  }
  /* the pictures of Brooklyn and the plaza. The sections have theirs in decor.js */
  const DRAWN = {
    plaza(c) { c.strokeRect(20, 40, 60, 42); c.strokeRect(14, 24, 72, 16); c.fillRect(44, 36, 12, 18); }, brooklyn(c) { c.strokeRect(22, 14, 56, 72); for (const x of [34, 56]) for (const y of [26, 46]) c.fillRect(x, y, 11, 12); c.fillRect(43, 66, 14, 20); },
    bridge(c) { for (const x of [30, 70]) { c.moveTo(x, 14); c.lineTo(x, 84); } c.moveTo(6, 66); c.lineTo(94, 66); c.moveTo(6, 60); c.quadraticCurveTo(24, 50, 30, 18); c.quadraticCurveTo(50, 74, 70, 18); c.quadraticCurveTo(76, 50, 94, 60); c.stroke(); },
    train(c) { c.strokeRect(26, 14, 48, 56); c.fillRect(36, 26, 28, 18); c.moveTo(34, 72); c.lineTo(22, 90); c.moveTo(66, 72); c.lineTo(78, 90); c.stroke(); }, seaside(c) { c.arc(50, 44, 30, 0, TAU); for (let i = 0; i < 6; i++) { c.moveTo(50, 44); c.lineTo(50 + Math.cos(i * TAU / 6) * 30, 44 + Math.sin(i * TAU / 6) * 30); } c.moveTo(32, 90); c.lineTo(50, 44); c.lineTo(68, 90); c.stroke(); }
  };
  function icon(p) {
    if (icons[p.id]) return icons[p.id]; const o = Object.assign(document.createElement('canvas'), { width: 72, height: 72 }), c = o.getContext('2d'); c.fillStyle = '#14191d'; c.beginPath(); c.arc(36, 36, 33, 0, TAU); c.fill(); c.strokeStyle = p.colour; c.lineWidth = 5; c.stroke();
    if (DRAWN[p.id]) { c.translate(15, 14); c.scale(.42, .42); c.strokeStyle = c.fillStyle = '#ffffff'; c.lineWidth = 8; c.lineJoin = c.lineCap = 'round'; c.beginPath(); DRAWN[p.id](c); } else if (window.Decor) c.drawImage(Decor.icon(p.id, 128), 13, 13, 46, 46); return icons[p.id] = o;
  }

  /* ---------- the drawn map, once: 3 pixels to a metre, north up ---------- */
  const GROUND = { tile: '#48525b', tar: '#1d2226', grass: '#33573c', wood: '#8a6c48', sand: '#c4aa74', water: '#2a719e' }; let sheet = null, url = '';
  function drawn() {
    if (sheet) return sheet; const W = SIZE * 2 * PX; sheet = Object.assign(document.createElement('canvas'), { width: W, height: W }); const c = sheet.getContext('2d'), I = Hub.INNER; c.setTransform(PX, 0, 0, PX, W / 2, W / 2); c.fillStyle = GROUND.grass; c.fillRect(-SIZE, -SIZE, SIZE * 2, SIZE * 2);
    for (const [x0, z0, x1, z1, m] of Hub.strips) { c.fillStyle = GROUND[m] || GROUND.tile; c.fillRect(x0, z0, x1 - x0, z1 - z0); } c.fillStyle = GROUND.grass; c.fillRect(-I, -I, I * 2, I * 2);
    const line = (x0, z0, x1, z1, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x0, z0); c.lineTo(x1, z1); c.stroke(); };
    for (const p of Hub.PATHS) line(p.x0, p.z0, p.x1, p.z1, p.w, GROUND.tile); for (const a of [[0, -60, 0, 60], [-60, 0, 60, 0]]) line(...a, 9.2, GROUND.tile); for (const [x, z, u, v] of Hub.GATES) u ? line(Math.sign(x) * 24, z, x + u, z, 12, GROUND.tar) : line(x, Math.sign(z) * 22, x, z + v, 12, GROUND.tar);
    c.fillStyle = GROUND.tile; c.beginPath(); c.arc(0, 0, Hub.ROAD[0], 0, TAU); c.fill(); c.strokeStyle = GROUND.tar; c.lineWidth = Hub.ROAD[1] - Hub.ROAD[0]; c.beginPath(); c.arc(0, 0, (Hub.ROAD[0] + Hub.ROAD[1]) / 2, 0, TAU); c.stroke();
    for (const p of Object.values(Hub.plots)) { c.save(); c.transform(p.c, -p.s, p.s, p.c, p.x, p.z); if (p.id === 'stage') { c.fillStyle = p.colour + '66'; c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill(); } else { c.fillStyle = p.colour + '70'; c.fillRect(-p.w / 2, -p.d / 2, p.w, p.d); c.strokeStyle = p.colour; c.lineWidth = .9; c.strokeRect(-p.w / 2, -p.d / 2, p.w, p.d); } c.restore(); }
    if (window.Race) { const T = Race.TR; c.strokeStyle = GROUND.tar; c.lineWidth = 9; c.beginPath(); for (let s = 0; s <= T.len; s += 2) { const w = Race.world(Race.spot(s, 0)); s ? c.lineTo(w.x, w.z) : c.moveTo(w.x, w.z); } c.closePath(); c.stroke(); }
    for (const o of Hub.solids) { if (o.r < .7 || o.off || o.y0 > 3) continue; c.save(); c.transform(o.c, -o.s, o.s, o.c, o.x, o.z); c.fillStyle = o.y1 > 8 ? '#6d7780' : o.y1 > 2 ? '#a9b3ba' : '#77818a'; const w = Math.max(o.w, .3), d = Math.max(o.d, .3); c.fillRect(-w, -d, w * 2, d * 2); c.restore(); } return sheet;
  }
  const picture = () => { if (!url) { url = drawn().toDataURL('image/jpeg', .82); const s = document.createElement('style'); s.textContent = `.hubmap{background-image:url(${url})}`; document.head.append(s); } };

  /* ---------- the way there: how far every 2 metre square is from the goal, by road where that is not much longer ---------- */
  let free = null, far = null, goal = null, way = [], traced = -1e9, marks = [];
  const cell = v => clamp(Math.floor((v + SIZE) / CELL), 0, N - 1), mid = i => (i + .5) * CELL - SIZE, at = (x, z) => cell(z) * N + cell(x);
  function survey() {
    if (free) return; free = new Float32Array(N * N); const tar = Hub.strips.filter(s => s[4] === 'tar');
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = mid(i), z = mid(j), inside = Math.abs(x) < Hub.INNER && Math.abs(z) < Hub.INNER; free[j * N + i] = Hub.road(x, z) && inside || !inside && tar.some(s => x > s[0] + 1 && x < s[2] - 1 && z > s[1] + 1 && z < s[3] - 1) || Math.hypot(x, z) < 34 ? 1 : 1.5; }
    const wet = Hub.strips.filter(s => s[4] === 'water'), o = { x: 0, y: 0, z: 0 }; /* only the squares that something solid touches need the slow check */
    const shut = (i, j) => { o.x = mid(i); o.z = mid(j); o.y = 0; if (Hub.collide(o, 1.05)) free[j * N + i] = 0; }, seen = new Uint8Array(N * N); for (const s of Hub.solids) if (!s.off) for (let j = cell(s.z - s.r - 1.1); j <= cell(s.z + s.r + 1.1); j++) for (let i = cell(s.x - s.r - 1.1); i <= cell(s.x + s.r + 1.1); i++) if (!seen[j * N + i]) { seen[j * N + i] = 1; shut(i, j); }
    for (const [x0, z0, x1, z1] of wet) for (let j = cell(z0); j <= cell(z1 - .1); j++) for (let i = cell(x0); i <= cell(x1 - .1); i++) if (!tar.some(s => mid(j) > s[1] && mid(j) < s[3]) && Math.abs(mid(j) + 150) > 7) free[j * N + i] = 0;
  }
  const open = k => { if (free[k]) return k; const x = k % N, y = k / N | 0; for (let r = 1; r < 7; r++) { let best = -1, bd = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j, d = i * i + j * j; if (X >= 0 && Y >= 0 && X < N && Y < N && d < bd && free[Y * N + X] && (!far || far[Y * N + X] < UNSEEN)) { bd = d; best = Y * N + X; } } if (best >= 0) return best; } return -1; };
  const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  const each = (k, f) => { const x = k % N, y = k / N | 0; for (const [i, j, l] of STEPS) { const X = x + i, Y = y + j, q = Y * N + X; if (X < 0 || Y < 0 || X >= N || Y >= N || !free[q] || i && j && !(free[y * N + X] && free[Y * N + x])) continue; f(q, l); } };
  function flood(x, z) {
    survey(); far = null; const s = open(at(x, z)); far = new Float32Array(N * N).fill(UNSEEN); if (s < 0) return; far[s] = 0; const rows = [[s]]; /* squares by their distance, in steps of a quarter */
    for (let d = 0; d < rows.length; d++) for (const k of rows[d] || []) { if (Math.floor(far[k] * 4) !== d) continue; each(k, (q, l) => { const v = far[k] + l * (free[k] + free[q]) / 2; if (v < far[q] - 1e-4) { far[q] = v; const r = Math.floor(v * 4); (rows[r] = rows[r] || []).push(q); } }); }
  }
  const clear = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l); for (let i = 0; i <= n; i++) if (!free[at(ax + (bx - ax) * i / n, az + (bz - az) * i / n)]) return false; return true; };
  function trace(x, z) {
    way = []; let k = open(at(x, z)); if (k < 0 || far[k] >= UNSEEN) return; const l = [[x, z]]; for (let n = 0; n < 900 && far[k] > 0; n++) { let b = k; each(k, q => { if (far[q] < far[b]) b = q; }); if (b === k) break; k = b; l.push([mid(k % N), mid(k / N | 0)]); } l.push([goal.x, goal.z]);
    /* fewer corners: skip ahead as long as nothing stands between, up to 30 metres so that roads are kept */
    for (let i = 0; i < l.length;) { way.push(l[i]); let j = Math.min(l.length - 1, i + 15); while (j > i + 1 && !clear(...l[i], ...l[j])) j--; i = Math.max(j, i + 1); }
    /* the arrows on the ground, the next 45 metres */
    marks = []; let left = 3, gone = 0; for (let i = 1; i < way.length && gone < 45; i++) { const [ax, az] = way[i - 1], [bx, bz] = way[i], q = Math.hypot(bx - ax, bz - az); while (left < q && gone + left < 45) { const X = ax + (bx - ax) * left / q, Z = az + (bz - az) * left / q; marks.push([X, Hub.ground(X, Z, Hub.me.y + 1.2) + .09, Z, Math.atan2(bx - ax, bz - az)]); left += 3.2; } left -= q; gone += q; }
  }
  const length = () => way.reduce((s, p, i) => i ? s + Math.hypot(p[0] - way[i - 1][0], p[1] - way[i - 1][1]) : 0, 0);
  /* id of a place, '*' for your stand, '@' and an id for a person, or null to stop */
  let from = null, moved = 0; const person = id => from && (from.pals().find(q => q.id === id) || null);
  function to(id) {
    goal = null; way = []; marks = []; if (id === null || !Hub.me) return paintNote(); const p = all().find(q => q.id === id); let g = null;
    if (id === '*') { const s = from && from.stand(); if (s) g = { name: 'Your stand', colour: '#93d562', x: s[0], z: s[1] }; } else if (id[0] === '@') { const a = person(id.slice(1)); if (a) g = { name: a.n, colour: '#93d562', x: a.x, z: a.z, who: a.id }; } else if (p) g = { name: p.name, colour: p.colour, x: p.to[0], z: p.to[1], place: p };
    if (!g) return paintNote(); goal = { id, ...g }; flood(goal.x, goal.z); traced = -1e9; paintNote();
  }

  /* ---------- on screen ---------- */
  const mini = el('button', 'minimap', '<canvas></canvas><b>Map</b>'), bar = el('div', 'compass', '<canvas></canvas><p></p>'), note = bar.querySelector('p'), mc = mini.querySelector('canvas'), bc = bar.querySelector('canvas'); mini.setAttribute('aria-label', 'Open the map'); let said = null, frame = 0, drawnAt = 0;
  mini.addEventListener('click', () => { mini.blur(); Show.map(); }); bar.addEventListener('click', e => { if (e.target.closest('button')) { e.target.blur(); to(null); } });
  function paintNote() { const me = Hub.me, t = !goal ? '' : goal.name + '|' + Math.max(1, Math.round(length() || (me ? Math.hypot(goal.x - me.x, goal.z - me.z) : 1))); if (t === said) return; const was = said; said = t; if (!goal) { note.innerHTML = ''; return; } const [n, m] = [goal.name, t.slice(goal.name.length + 1)]; if (was && was.startsWith(n + '|') && note.firstChild) note.firstChild.lastChild.textContent = m + ' m'; else note.innerHTML = `<span style="--c:${goal.colour}"><b>${esc(n)}</b> <em>${m} m</em></span><button aria-label="Stop guiding me">Stop</button>`; }
  const fit = c => { const w = c.clientWidth, h = c.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); } const q = c.getContext('2d'); q.setTransform(k, 0, 0, k, 0, 0); q.clearRect(0, 0, w, h); return [q, w, h]; };
  /* heading: 0 is north, a quarter turn is east */
  const heading = () => Math.atan2(Math.sin(Hub.view.yaw), -Math.cos(Hub.view.yaw)), bearing = (x, z) => Math.atan2(x - Hub.me.x, -(z - Hub.me.z));
  function compass() {
    const [c, w, h] = fit(bc), me = Hub.me, H = heading(), FOV = w > 380 ? 2.5 : 2.1, X = a => w / 2 + diff(a, H) / FOV * w, edge = x => clamp(Math.min(x, w - x) / 34, 0, 1); if (!w) return; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24, d = diff(a, H); if (Math.abs(d) > FOV / 2) continue; const x = X(a); c.globalAlpha = edge(x); if (i % 3) { c.fillStyle = '#9aa6ac'; c.fillRect(x - .75, h - 8, 1.5, 6); } else { c.fillStyle = i ? '#eef1f0' : '#ff6a5a'; c.font = `800 ${i % 6 ? 12 : 16}px ${UI.font}`; c.fillText(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][i / 3], x, h - 9); } }
    /* the nearest places first; one that would cover another is left out */
    const put = [], l = all().filter(p => !goal || goal.place !== p).map(p => [p, Math.hypot(p.x - me.x, p.z - me.z)]).filter(([, d]) => d > 12 && d < 190).sort((a, b) => a[1] - b[1]); if (goal) l.unshift([goal.place || goal, 0]);
    for (const [p, d] of l) { const mine = goal && !put.length && !d; let x = X(mine ? bearing(goal.x, goal.z) : bearing(p.x, p.z)); if (mine) x = clamp(x, 15, w - 15); else if (x < 10 || x > w - 10) continue; if (put.some(q => Math.abs(q - x) < 26)) continue; put.push(x); const s = mine ? 28 : lerp(24, 17, clamp((d - 30) / 120, 0, 1)); c.globalAlpha = mine ? 1 : edge(x) * lerp(1, .55, clamp((d - 40) / 120, 0, 1)); if (p.to) c.drawImage(icon(p), x - s / 2, 15 - s / 2, s, s); else { c.fillStyle = p.colour; c.beginPath(); c.arc(x, 15, 9, 0, TAU); c.fill(); } }
    c.globalAlpha = 1; c.fillStyle = '#93d562'; c.beginPath(); c.moveTo(w / 2 - 5, h); c.lineTo(w / 2 + 5, h); c.lineTo(w / 2, h - 6); c.fill();
  }
  function small() {
    const [c, w] = fit(mc); if (!w) return; const me = Hub.me, H = heading(), R = w / 2, fast = Math.hypot(me.vx, me.vz); reach = lerp(reach, Hub.mode || fast > 10 || Math.max(Math.abs(me.x), Math.abs(me.z)) > Hub.INNER ? 72 : 46, .06); const k = R / reach, spot = (x, z, pin) => { const dx = (x - me.x) * k, dz = (z - me.z) * k, a = Math.cos(-H), b = Math.sin(-H); let X = dx * a - dz * b, Z = dx * b + dz * a; const l = Math.hypot(X, Z), e = R - 9; if (l > e) { if (!pin) return null; X *= e / l; Z *= e / l; } return [R + X, R + Z]; };
    c.save(); c.translate(R, R); c.rotate(-H); c.scale(k, k); c.translate(-me.x, -me.z); c.fillStyle = '#23323a'; c.fillRect(-999, -999, 1998, 1998); c.drawImage(drawn(), -SIZE, -SIZE, SIZE * 2, SIZE * 2);
    if (way.length) { c.strokeStyle = '#ffe14d'; c.lineWidth = 3.4 / k; c.lineJoin = c.lineCap = 'round'; c.beginPath(); way.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(me.x, me.z)); c.stroke(); } c.restore();
    for (const p of all()) { if (goal && goal.place === p) continue; const q = spot(p.x, p.z); if (q) c.drawImage(icon(p), q[0] - 9, q[1] - 9, 18, 18); }
    for (const a of Hub.people) { if (a === me || a.hid) continue; const q = spot(a.x, a.z); if (q) { c.fillStyle = COLORS[a.c][1]; c.strokeStyle = '#101417'; c.lineWidth = 1; c.beginPath(); c.arc(q[0], q[1], 3, 0, TAU); c.fill(); c.stroke(); } }
    if (goal) { const q = spot(goal.x, goal.z, 1); if (goal.place) c.drawImage(icon(goal.place), q[0] - 12, q[1] - 12, 24, 24); else { c.fillStyle = goal.colour; c.beginPath(); c.arc(q[0], q[1], 6, 0, TAU); c.fill(); } }
    { const x = R + Math.sin(-H) * (R - 9), y = R - Math.cos(-H) * (R - 9); c.fillStyle = '#101417'; c.beginPath(); c.arc(x, y, 8, 0, TAU); c.fill(); c.fillStyle = '#ff6a5a'; c.font = `800 12px ${UI.font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', x, y + .5); }
    c.save(); c.translate(R, R); c.rotate(Math.atan2(Math.sin(me.ang), -Math.cos(me.ang)) - H); c.fillStyle = '#93d562'; c.strokeStyle = '#101417'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -8); c.lineTo(6, 6); c.lineTo(0, 3); c.lineTo(-6, 6); c.closePath(); c.fill(); c.stroke(); c.restore();
  } let reach = 46;

  Hub.world({
    step() {
      const m = Hub.mode, sh = Hub._.live.sheet, on = !m || !!m.nav, t = performance.now(); if (mini.hidden === on) { mini.hidden = bar.hidden = !on; document.body.classList.toggle('nav', on); } if (!on) return; const busy = !!sh || !!$('showbag'); if (mini.classList.contains('under') !== busy) for (const e of [mini, bar]) e.classList.toggle('under', busy);
      const me = Hub.me; if (goal) {
        if (goal.who && t - moved > 2000) { moved = t; const a = person(goal.who); if (!a) { toast(goal.name + ' left the hub'); to(null); } else if (Math.hypot(a.x - goal.x, a.z - goal.z) > 4) { goal.x = a.x; goal.z = a.z; flood(a.x, a.z); } }
        if (goal && Math.hypot(goal.x - me.x, goal.z - me.z) < (goal.place && goal.place.id === 'plaza' ? 14 : 5)) { toast('You are here: ' + goal.name); to(null); } else if (goal && t - traced > 250) { traced = t; trace(me.x, me.z); paintNote(); }
      }
      if (!busy && t - drawnAt > 32) { drawnAt = t; compass(); if (frame++ % 2 === 0) small(); }
      const you = sh && sh.map && document.querySelector('.hubmap .you'); if (you && you.dataset.at !== me.x.toFixed(1) + me.z.toFixed(1)) { you.dataset.at = me.x.toFixed(1) + me.z.toFixed(1); you.style.cssText = where(me.x, me.z) + `;--r:${Math.atan2(Math.sin(me.ang), -Math.cos(me.ang))}rad`; }
    },
    /* arrows along the ground, and a beam where they end */
    draw(tm) {
      if (!goal || Hub.mode && !Hub.mode.nav) return; const run = calm.matches ? 0 : tm * 1.6; marks.forEach(([x, y, z, a], i) => { if (!Hub.inView(x, z, 1.5, y)) return; const s = Math.sin(a), q = Math.cos(a), g = .35 + .6 * Math.max(0, Math.cos((i * .22 - run) * TAU * .5)) ** 6; for (const k of [-1, 1]) Gfx.draw('box', T(x + q * k * .36 - s * .04, y, z - s * k * .36 - q * .04, .24, .05, 1.05, a - k * .8), '#ffd83a', g); });
      const d = Math.hypot(goal.x - Hub.me.x, goal.z - Hub.me.z); if (d < 170 && Hub.inView(goal.x, goal.z, 4, 6)) { Gfx.glow('beam', T(goal.x, 16, goal.z, 2.4, 32, 2.4), '#ffe14d', clamp(d / 30, .15, .5)); Gfx.glow('ring', T(goal.x, .15, goal.z, 3.4, 1, 3.4), '#ffe14d', .7); }
    },
    words() { if (!goal || Hub.mode && !Hub.mode.nav) return; const d = Math.hypot(goal.x - Hub.me.x, goal.z - Hub.me.z); if (d > 9 && d < 60 && Hub.inView(goal.x, goal.z, 1, 4)) Hub.say(`${goal.name}, ${Math.round(d)} m`, goal.x, 3 + d * .05, goal.z, Gfx.w < 700 ? 14 : 17, '#ffe14d'); }
  });
  Hub.onLeave(() => { to(null); mini.hidden = bar.hidden = true; document.body.classList.remove('nav'); from = null; });

  /* ---------- the map menu. o: { all() everyone here, pals() who you may go to, stand() your stand or null, jump(id) } ---------- */
  let wide = false, chosen = ''; const where = (x, z) => { const S = wide ? SIZE : Hub.INNER + 4; return `left:${50 + clamp(x / S, -.98, .98) * 50}%;top:${50 + clamp(z / S, -.98, .98) * 50}%`; };
  function open_(o) {
    from = o; picture(); const me = Hub.me; wide = Math.max(Math.abs(me.x), Math.abs(me.z)) > Hub.INNER + 2; chosen = goal ? goal.id : '';
    const name = id => id === '*' ? 'Your stand' : id[0] === '@' ? (o.pals().find(q => q.id === id.slice(1)) || {}).n : (all().find(p => p.id === id) || {}).name;
    const html = () => {
      const S = wide ? SIZE : Hub.INNER + 4, l = all().filter(p => wide || Math.max(Math.abs(p.x), Math.abs(p.z)) < Hub.INNER), out = p => Math.max(Math.abs(p.x), Math.abs(p.z)) < Hub.INNER, n = chosen && name(chosen), g = goal && goal.id === chosen, pals = o.pals(), about = (all().find(p => p.id === chosen) || {}).about;
      return `<div class="mapkind" role="group" aria-label="How much to show"><button data-hub="#near" aria-pressed="${!wide}">Central hub</button><button data-hub="#far" aria-pressed="${wide}">With Brooklyn</button></div>
      <div class="hubmap${wide ? ' far' : ''}" style="background-size:${SIZE / S * 100}%">${way.length ? `<svg viewBox="${-S} ${-S} ${S * 2} ${S * 2}" aria-hidden="true"><polyline points="${way.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}"/></svg>` : ''}${l.map(p => `<button data-hub="${p.id}" class="${p.booth ? 'booth' : ''}${wide && out(p) ? ' tiny' : ''}" style="${where(p.x, p.z)};--c:${p.colour}" aria-label="${esc(p.name)}" aria-pressed="${chosen === p.id}"><img alt="" src="${pic(p)}"><span>${esc(p.name)}</span></button>`).join('')}${o.all().map(a => `<b style="${where(a.x, a.z)};background:${a.c}" title="${esc(a.n)}"></b>`).join('')}<b class="you" style="${where(me.x, me.z)};--r:${Math.atan2(Math.sin(me.ang), -Math.cos(me.ang))}rad" title="You"></b></div>
      <div class="mapgo">${n ? `<p><b>${esc(n)}</b>${about ? `<span>${esc(about)}</span>` : ''}</p>${g ? '<button data-hub="#stop">Stop guiding me</button>' : '<button class="big" data-hub="#guide">Guide me there</button>'}<button data-hub="#jump">Go there now</button>` : '<p>Pick a place, then walk there with a guide or go straight there.</p>'}</div>
      <div class="hubjump">${o.stand() ? `<button data-hub="*" aria-pressed="${chosen === '*'}">Your stand</button>` : ''}${pals.map(a => `<button data-hub="@${esc(a.id)}" aria-pressed="${chosen === '@' + a.id}">${esc(a.n)}</button>`).join('')}</div>${touch ? '' : '<p class="fine">WASD to walk, Shift to run, drag to look, Space to jump, E to use, F to show off your skin, O for the menu and settings.</p>'}`;
    };
    Hub.sheet('Map', html, id => { if (id === '#near' || id === '#far') wide = id === '#far'; else if (id === '#stop') to(null); else if (id === '#guide') { const c = chosen; Hub.sheet(null); to(c); } else if (id === '#jump') { const c = chosen; Hub.sheet(null); if (goal && goal.id === c) to(null); o.jump(c); } else chosen = id; });
  }
  const pics = {}, pic = p => pics[p.id] = pics[p.id] || icon(p).toDataURL();
  return { to, open: open_, get goal() { return goal; }, get way() { return way; }, length, places: all };
})();
