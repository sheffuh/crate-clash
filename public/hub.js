/* The central hub: the map of the skin lobby, and how other files add to it. Load after shop.js and before showroom.js,
   which walks people around in it. HUB.md shows how to add a section. Everything others share is untrusted: check it. */
'use strict';
const Hub = window.Hub = (() => {
  const SIZE = 196, INNER = 106, TOP = 45, STEP_UP = .45, ROAD = [35, 47], CAP = 2600, CAP_ALL = 6600, EVENTS = 900;
  /* id: name, centre x and z, width, depth, turn, colour, what it is. A plot has its own space: x runs left to right,
     +z points at its entrance (towards the middle of the hub), and 0,0 is its centre */
  const LAND = {
    casino: ['Casino', 0, -78, 52, 46, 0, '#d9a52a', 'Bet your skins'], poker: ['Poker room', 40, -84, 24, 30, 0, '#3f9a6a', 'Take a seat'], court: ['Basketball court', 77, -77, 46, 46, 0, '#e8742a', 'Up to 5 on 5'],
    range: ['Practice range', 78, 0, 46, 52, -Math.PI / 2, '#57b04a', 'Try your guns on targets'], park: ['Ride park', 77, 77, 50, 50, Math.PI, '#36a7c9', 'Ramps and open ground'],
    garage: ['Garage', 0, 78, 52, 46, Math.PI, '#7d8fd0', 'Boards, bikes, cars and mounts'], lounge: ['Game lounge', -77, 77, 46, 46, Math.PI, '#c94f4f', 'Beer pong and chess'],
    duel: ['1v1 arena', -78, 0, 46, 52, Math.PI / 2, '#b04fd0', 'Settle it with a friend'], garden: ['Garden', -77, -77, 46, 46, 0, '#4fae7a', 'Pets and a place to relax'],
    play: ['Match hall', -40, 84, 24, 30, Math.PI, '#93d562', 'Play a match or a minigame, or watch one'],
    stage: ['Live case openings', 0, 0, 24, 24, 0, '#d98a1f', 'Open a case in front of everyone'],
    track: ['Race track', -160, 0, 140, 72, Math.PI / 2, '#e2483d', 'Race your rides'],
    shop: ['Case shop', 0, 0, 7, 5, 0, '#93d562', 'Buy and sell'], trivia: ['Daily trivia', 0, 0, 7, 5, 0, '#4aa8e8', 'Free coins every day']
  };
  /* twelve places around the plaza, three between each pair of roads: ten stands and two booths */
  const RIM = [...Array(12)].map((_, i) => { const a = (Math.floor(i / 3) * 90 + [22.5, 45, 67.5][i % 3]) * Math.PI / 180, x = Math.sin(a) * 27, z = -Math.cos(a) * 27; return [x, z, Math.atan2(-x, -z)]; });
  [LAND.shop, LAND.trivia].forEach((l, i) => { const r = RIM[i ? 4 : 10]; l[1] = r[0]; l[2] = r[1]; l[5] = r[2]; });
  const RIMS = RIM.filter((_, i) => i !== 4 && i !== 10);

  /* openings in the wall around the middle, each with a road: x, z of the opening, and which way it leads out */
  const GATES = [[-40, -INNER, 0, -1], [40, INNER, 0, 1], [INNER, 39, 1, 0], [-INNER, -39, -1, 0]], GATE_W = 14, onGateRoad = (x, z, pad = 0) => GATES.some(([a, b, u, v]) => u ? x * u > 24 && Math.abs(z - b) < 6 + pad : z * v > 22 && Math.abs(x - a) < 6 + pad);
  /* more places the map can jump to: id -> [name, x, z, direction to look] */
  const spots = {}, worlds = [];
  const sections = {}, things = [], solids = [], wears = {}, ears = {}, models = {}, live = { mode: null, thing: null, sheet: null, here: '', held: {} };
  let who = null, seq = 0, bakedLand = null; /* who: showroom.js gives { me, people, push, redraw, view, input } */
  const mine = {}, gone = new Set(), post = [];

  /* ---------- plots ---------- */
  function frame(x, z, rot, id = '') {
    const s = Math.sin(rot), c = Math.cos(rot), at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
    const M = (a, y, b, w, h, d, ry, rx, rz) => { const p = at(a, b); return T(p[0], y, p[1], w, h, d, rot + ry, rx, rz); };
    return {
      id, x, z, rot, s, c, at, local: (X, Z) => [(X - x) * c - (Z - z) * s, (X - x) * s + (Z - z) * c],
      /* draw(shape, x, y, z, width, height, depth, colour, glow 0..1, turn, tilt, roll). Shapes: box rbox ball cyl cone ring */
      draw: (m, a, y, b, w, h, d, col, em = 0, ry = 0, rx = 0, rz = 0) => Gfx.draw(m, M(a, y, b, w, h, d, ry, rx, rz), col, em),
      glow: (m, a, y, b, w, h, d, col, k = .1) => Gfx.glow(m, M(a, y, b, w, h, d, 0, 0, 0), col, k),
      /* a solid block, h tall from height y. Low ones can be stepped on, and tops can be stood on. Returns it; solid.off = true lets people through */
      solid(a, b, w, d, h = 3, y = 0, ry = 0) { const p = at(a, b), o = { x: p[0], z: p[1], s: Math.sin(rot + ry), c: Math.cos(rot + ry), w: w / 2, d: d / 2, r: Math.hypot(w, d) / 2, y0: y, y1: y + h, off: false }; solids.push(o); return o; },
      /* something to use: { id, x, z, r (reach), y, label: text or function, use(), show: function (optional) } */
      thing(o) { const p = at(o.x, o.z), t = { r: 2.2, y: 1.6, ...o, x: p[0], z: p[1], id: id + '.' + o.id }; things.push(t); return t; },
      /* a smaller space inside this one, for one room or table */
      sub: (a, b, turn = 0) => { const p = at(a, b); return frame(p[0], p[1], rot + turn, id); },
      say: (s2, a, y, b, size = 14, col = INK, w = 0) => { const p = at(a, b); return say(s2, p[0], y, p[1], size, col, w); }
    };
  }
  const plots = {}; for (const id in LAND) { const l = LAND[id]; plots[id] = Object.assign(frame(l[1], l[2], l[5], id), { name: l[0], w: l[3], d: l[4], colour: l[6], about: l[7], ready: false }); }
  const inPlot = (p, X, Z, pad = 0) => { const q = p.local(X, Z); return Math.abs(q[0]) <= p.w / 2 + pad && Math.abs(q[1]) <= p.d / 2 + pad; };
  const away = (p, X, Z) => { const q = p.local(X, Z); return Math.hypot(Math.max(0, Math.abs(q[0]) - p.w / 2), Math.max(0, Math.abs(q[1]) - p.d / 2)); };
  /* fill a plot. o: { setup(p), still(p), draw(p, tm), step(p, dt), words(p, tm), floor(p, x, z, y), enter(p), leave(p), range } */
  function section(id, o) { const p = plots[id]; if (!p) throw Error('No plot called ' + id); (sections[id] = sections[id] || []).push({ range: 62, ...o, p, bake: null }); if (!p.booth) p.ready = true; if (o.setup) o.setup(p); return p; }

  /* ---------- walls and floors ---------- */
  function ground(X, Z, y = 0) {
    let g = 0; for (const o of solids) { if (o.off || o.y1 > y + STEP_UP || o.y1 <= g) continue; const dx = X - o.x, dz = Z - o.z; if (dx * dx + dz * dz > o.r * o.r) continue; if (Math.abs(dx * o.c - dz * o.s) <= o.w && Math.abs(dx * o.s + dz * o.c) <= o.d) g = o.y1; }
    for (const id in sections) for (const q of sections[id]) if (q.floor && inPlot(q.p, X, Z)) { const l = q.p.local(X, Z), h = q.floor(q.p, l[0], l[1], y); if (h > g && h <= y + STEP_UP) g = h; } for (const w of worlds) if (w.floor) { const h = w.floor(X, Z, y); if (h > g && h <= y + STEP_UP) g = h; } return g;
  }
  /* pushes { x, y, z } out of walls, and returns true if it touched one. r: its radius, h: its height */
  function collide(o, r = .5, h = 1.7) {
    let hit = false; const y = o.y || 0;
    for (const b of solids) {
      if (b.off || y >= b.y1 - STEP_UP || y + h <= b.y0) continue; const dx = o.x - b.x, dz = o.z - b.z, R = b.r + r; if (dx * dx + dz * dz > R * R) continue;
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, qx = clamp(lx, -b.w, b.w), qz = clamp(lz, -b.d, b.d), ex = lx - qx, ez = lz - qz, l = Math.hypot(ex, ez); let nx, nz; if (l >= r) continue;
      if (l > 1e-4) { nx = qx + ex / l * r; nz = qz + ez / l * r; } else if (b.w - Math.abs(lx) < b.d - Math.abs(lz)) { nx = (lx < 0 ? -1 : 1) * (b.w + r); nz = lz; } else { nx = lx; nz = (lz < 0 ? -1 : 1) * (b.d + r); }
      o.x = b.x + nx * b.c + nz * b.s; o.z = b.z - nx * b.s + nz * b.c; hit = true;
    }
    const e = SIZE - r; if (Math.abs(o.x) > e || Math.abs(o.z) > e) { o.x = clamp(o.x, -e, e); o.z = clamp(o.z, -e, e); hit = true; } return hit;
  }
  const blocked = (x, y, z) => solids.some(b => { if (b.off || y < b.y0 || y > b.y1) return false; const dx = x - b.x, dz = z - b.z; return dx * dx + dz * dz <= b.r * b.r && Math.abs(dx * b.c - dz * b.s) <= b.w && Math.abs(dx * b.s + dz * b.c) <= b.d; });
  /* how far from a towards b one can see, 0..1 */
  function sight(a, b) { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.ceil(l / .4)); for (let i = 1; i <= n; i++) { const k = i / n; if (blocked(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k))) return Math.max(0, (i - 1) / n); } return 1; }

  /* ---------- what is worth drawing ---------- */
  function inView(x, z, r = 3, y = 1.5) { const c = Gfx.cam, e = c.eye, a = c.at; let fx = a[0] - e[0], fy = a[1] - e[1], fz = a[2] - e[2]; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; const h = Math.hypot(fx, fz) || 1, dx = x - e[0], dy = y - e[1], dz = z - e[2], d = dx * fx + dy * fy + dz * fz, t = c.tan || 1; return d > -r && Math.abs((dx * fz - dz * fx) / h) < Math.max(0, d) * t + r * Math.sqrt(1 + t * t); }
  const near = (x, z, d) => { const e = Gfx.cam.eye; return (x - e[0]) * (x - e[0]) + (z - e[2]) * (z - e[2]) < d * d; };
  function say(s, x, y, z, size = 14, col = INK, w = 0) { const p = Gfx.project(x, y, z); if (p[2] > .5) w ? fitTxt(cx, s, p[0], p[1], size, w, col, 1) : txt(cx, s, p[0], p[1], size, col, 1); return p; }

  /* ---------- sharing with the others here ---------- */
  /* my value under a key: everyone here sees it, and people who arrive later too. null removes it. Under 700 characters if it changes often, 2600 at most */
  function share(key, v) {
    if (v === null || v === undefined) { if (!(key in mine)) return true; delete mine[key]; gone.add(key); if (who) who.push(true); return true; }
    const s = JSON.stringify(v), rest = Object.keys(mine).reduce((n, k) => n + (k === key ? 0 : JSON.stringify(mine[k]).length), 0);
    if (s.length > CAP || rest + s.length > CAP_ALL) { console.warn('Hub.share: too much to send for ' + key + ', ' + s.length); return false; }
    mine[key] = JSON.parse(s); gone.delete(key); if (who) who.push(); return true;
  }
  /* everyone here who shares that key, me included, in the same order for everybody: [{ id, me, a, n, v }]. a is the person as drawn */
  function peers(key) { if (!who) return []; const l = []; for (const [id, a] of who.people) if (a.sh && key in a.sh) l.push({ id, me: false, a, n: a.n, v: a.sh[key] }); if (key in mine) l.push({ id: who.id(), me: true, a: who.me, n: who.me.n, v: mine[key] }); return l.sort((a, b) => a.id < b.id ? -1 : 1); }
  /* the one person who decides things for that key: the first in the list. When they leave, the next one takes over */
  const lead = (key, ok) => peers(key).find(p => !ok || ok(p.v)) || null;
  /* a one-time message to everyone here, for things that happen once. on(name, (data, person) => {}) hears the others', not your own */
  function emit(name, data = 0) { const t = performance.now(); while (post.length && (t - post[0].t > 2500 || post.length > 9)) post.shift(); const e = { t, q: [++seq, name, data] }; if (JSON.stringify(e.q).length > 300) return console.warn('Hub.emit: too long, ' + name); post.push(e); while (post.length > 1 && JSON.stringify(post.map(p => p.q)).length > EVENTS) post.shift(); share('ev', post.map(p => p.q)); }
  function on(name, f) { (ears[name] = ears[name] || []).push(f); }
  /* showroom.js: put my values into what is sent, and take in what someone else sent */
  function pack(o) { for (const k in mine) o['x' + k] = mine[k]; for (const k of gone) o['x' + k] = null; }
  function unpack(a, q, id) {
    const first = !a.sh; a.id = id; a.sh = {}; for (const k in q) if (k[0] === 'x' && k.length > 1) a.sh[k.slice(1)] = q[k];
    const l = Array.isArray(a.sh.ev) ? a.sh.ev.slice(0, 12) : []; for (const e of l) { if (!Array.isArray(e) || !(e[0] > (a.evs || 0))) continue; a.evs = +e[0]; if (first || a.hid) continue; const t = performance.now(); if (t - (a.evT || 0) > 5000) { a.evT = t; a.evN = 0; } if (++a.evN > 14) continue; /* nobody can flood the others with these */ for (const f of ears[e[1]] || []) try { f(e[2], a); } catch (x) { console.error(x); } }
  }

  /* ---------- using things, and taking over ---------- */
  /* m: { id, name, move(me, input, dt), aim(me, view), draw(tm), words(tm), key(code, down), pointer(kind, e), hud(), click(id, button),
     buttons: [{ id, label, key, hold }], pitch: [low, high], bare, hideMe, noExit, leave() }. Everything is optional */
  function take(m) { if (live.mode) release(); live.mode = m; live.held = {}; live.thing = null; sheet(null); if (who) { who.stop(); who.redraw(); } return m; }
  function release(m) { const o = live.mode; if (!o || m && m !== o) return; live.mode = null; live.held = {}; if (who) who.stop(); if (o.leave) try { o.leave(); } catch (e) { console.error(e); } if (who) who.redraw(); }
  function use() { const t = live.thing; if (t && !live.mode) { try { t.use(t); } catch (e) { console.error(e); } if (who) who.redraw(); } }
  /* a panel over the hub. html: text or a function; buttons in it with data-hub="something" call click(something, button) */
  function sheet(title, html, click, closed) { const o = live.sheet; live.sheet = title === null ? null : { title, html, click, closed }; if (o && o.closed) o.closed(); if (who) who.redraw(); }
  /* draws something with every person who shares that key: draw(a, value, tm), and pose(a, value) may return { hide, lift, run, air, tilt, roll }. step(a, value, dt) runs every frame, seen or not */
  function wear(key, o) { wears[key] = o; }
  const worn = (a, f) => { const sh = a === who.me ? mine : a.sh; let all; if (!sh) return; for (const k in wears) if (k in sh && wears[k][f] && !(f === 'draw' && a.lod > 1 && k !== 'ride')) try { const r = wears[k][f](a, sh[k], calm.matches ? 1 : performance.now() / 1000); if (f === 'pose' && r) all = { ...r, ...all }; } catch (e) { console.error(e); } return all; };
  /* items that are not guns: draw(item row from SKINS, x, y, z, size, turn, glow) */
  function model(type, f) { models[type] = f; }
  function item(row, x, y, z, s, ry, em) { models[row[0]] ? models[row[0]](row, x, y, z, s, ry, em) : drawGun3D(row[0], row[2], row[3], x, y, z, s, ry, 0, em); }
  /* a button beside My skins while walking around, with a key of its own: { id, label, key: 'KeyG', press(), show() (optional) } */
  const buttons = []; function button(o) { buttons.push(o); }
  const action = o => button({ ...o, press: o.use }); /* the same with use() in place of press(), for files written before button */
  const press = q => { const b = buttons.find(o => (o.id === q || o.key === q) && (!o.show || o.show())); if (!b) return false; try { b.press(); } catch (e) { console.error(e); } if (who) who.redraw(); return true; };
  /* scenery that belongs to no plot: { draw(tm), step(dt), words(tm), floor(x, z, y) } in world coordinates */
  function world(o) { worlds.push(o); return o; }
  function go(id) { const p = plots[id], me = who.me, sp = spots[id]; release(); if (sp) { me.x = sp[1]; me.z = sp[2]; me.ang = sp[3]; } else if (!p || id === 'stage') { me.x = 0; me.z = 15; me.ang = Math.PI; } else { [me.x, me.z] = p.at(0, p.d / 2 + (p.w < 10 ? 4 : 6)); me.ang = Math.atan2(-p.s, -p.c); } me.y = me.vx = me.vy = me.vz = 0; who.view.yaw = me.ang; who.push(true); }

  /* ---------- the land itself ---------- */
  const tree = (x, z, k) => { const D = Gfx.draw; D('cyl', T(x, 1.1 * k, z, .45 * k, 2.2 * k, .45 * k), '#4a382c'); D('cone', T(x, 3.1 * k, z, 3.2 * k, 2.8 * k, 3.2 * k), '#2f5a42'); D('cone', T(x, 4.5 * k, z, 2.4 * k, 2.4 * k, 2.4 * k), '#3a6a4c'); };
  const lamp = (x, z) => { const D = Gfx.draw; D('cyl', T(x, 2.4, z, .16, 4.8, .16), '#22262b'); D('ball', T(x, 4.9, z, .6, .6, .6), '#ffe2b0', .9); Gfx.glow('ball', T(x, 4.9, z, 2.4, 2.4, 2.4), '#ffc878', .16); };
  const LAMPS = [...Array(16)].map((_, i) => { const a = (i + .5) / 16 * TAU; return [Math.sin(a) * 49.5, Math.cos(a) * 49.5]; }).filter(([x, z]) => !onGateRoad(x, z, 1)), TREES = [...Array(56)].map((_, i) => { const a = i * 2.399, r = 51 + (i * 37 % 52); return [Math.sin(a) * r, Math.cos(a) * r, .8 + (i * 7 % 5) * .14]; }).filter(([x, z]) => Math.abs(x) < 102 && Math.abs(z) < 102 && Math.abs(x) > 5 && Math.abs(z) > 5 && !onGateRoad(x, z, 2.5) && !Object.values(plots).some(p => inPlot(p, x, z, 3)));
  /* flower beds between the stands and the road */
  const BEDS = [...Array(12)].map((_, i) => { const a = (Math.floor(i / 3) * 90 + [15, 33.5, 56.5][i % 3]) * Math.PI / 180; return [Math.sin(a) * 31.4, Math.cos(a) * 31.4, a]; });
  /* the wall round the middle, in two pieces a side */
  const WALLS = GATES.flatMap(([x, z, u, v]) => { const c = u ? z : x, e = INNER + 1, g = GATE_W / 2; return [[-e, c - g], [c + g, e]].map(([a, b]) => u ? [x + u * .5, (a + b) / 2, 1, b - a] : [(a + b) / 2, z + v * .5, b - a, 1]); });
  for (const [x, z, w, d] of WALLS) solids.push({ x, z, s: 0, c: 1, w: w / 2, d: d / 2, r: Math.hypot(w, d) / 2, y0: 0, y1: 3.3, off: false });
  function land() {
    const D = Gfx.draw, parts = []; const bake = (x, z, r, far, f) => parts.push({ x, z, r, far, b: Gfx.bake(f) });
    bake(0, 0, 999, 999, () => {
      /* round floors, top one first: what lies under another is then skipped instead of being shaded twice. [diameter, height, colour, glow] */
      for (const [w, y, c, e] of [[29, .05, '#2f353c'], [30, .035, '#4a525b'], [34.2, .02, '#454d56'], [34.7, 0, '#d98a1f', .7], [ROAD[0] * 2 - 1.6, -.02, '#3c434b'], [ROAD[0] * 2, -.04, '#6a7178'], [ROAD[1] * 2, -.06, '#24282e'], [ROAD[1] * 2 + 3, -.08, '#6a7178'], [640, -.13, '#33483a']]) D('cyl', T(0, y - .25, 0, w, .5, w), c, e);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; D('box', T(Math.sin(a) * 78, -.235, Math.cos(a) * 78, 9, .5, 62, a), '#24282e'); }
      for (const p of Object.values(plots)) if (p.w > 10 && p.id !== 'stage') { p.draw('box', 0, -.23, 0, p.w + .8, .5, p.d + .8, p.colour); p.draw('box', 0, -.21, 0, p.w, .5, p.d, '#3a4048'); }
      /* paving rings and spokes, and a crossing where each path meets the road */
      for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * TAU; D('box', T(Math.sin(a) * 25.7, -.002, Math.cos(a) * 25.7, .1, .01, 16, a), i % 2 ? '#565f69' : '#c98a3a', i % 2 ? 0 : .5); }
      for (let i = 0; i < 4; i++) for (let k = -4; k <= 4; k++) { const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a); D('box', T(41 * s + k * c, -.04, 41 * c - k * s, .5, .02, 9.5, a), '#c9ced2', .1); }
      for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, r = (ROAD[0] + ROAD[1]) / 2; D('box', T(Math.sin(a) * r, -.04, Math.cos(a) * r, .22, .02, 2.4, a + Math.PI / 2), '#d8c88a', .3); }
      for (const [x, z, u, v] of GATES) { const r = 34; D('box', T(u ? u * (INNER - r - 6) : x, -.3, v ? v * (INNER - r - 6) : z, u ? r * 2 + 14 : 12, .5, v ? r * 2 + 14 : 12), '#24282e'); }
      for (const [x, z, w, d] of WALLS) { D('box', T(x, 1.6, z, w, 3.2, d), '#3a4350'); D('box', T(x, 3.3, z, w + .2, .16, d + .2), '#d98a1f', .8); }
    });
    for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bake(q[0] * 60, q[1] * 60, 62, 115, () => { for (const [x, z, k] of TREES) if (x * q[0] >= 0 && z * q[1] >= 0) tree(x, z, k); for (const [x, z] of LAMPS) if (x * q[0] >= 0 && z * q[1] >= 0) lamp(x, z);
      for (const [x, z, a] of BEDS) if (x * q[0] >= 0 && z * q[1] >= 0) { D('box', T(x, .3, z, 4.4, .6, 1.4, a), '#4a525b'); D('box', T(x, .62, z, 4, .1, 1, a), '#2b2119'); for (let i = 0; i < 7; i++) { const u = (i - 3) * .56, v = (i % 2 - .5) * .4; D('ball', T(x + u * Math.cos(a) + v * Math.sin(a), .85, z - u * Math.sin(a) + v * Math.cos(a), .62, .6, .62), ['#3f7a4a', '#4c8f58', '#d8577a', '#e0a83a'][(i * 3 + Math.abs(x | 0)) % 4], .12); } } });
    /* a skyline far outside, except over the sea in the south east */
    for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2, c = Math.cos(a), n = Math.sin(a); bake(n * 218, c * 218, 215, 420, () => { for (let i = -13; i <= 13; i++) { if (s === 0 && i > 0 || s === 1 && i < -8) continue; const h = 18 + (i * i * 31 + s * 17) % 31, u = i * 15, v = 214 + (i * 7 + 98) % 9; D('box', T(u * c + v * n, h / 2, -u * n + v * c, 11, h, 9, a), '#2b3444', .12); for (let k = 0; k < 3; k++) D('box', T(u * c + (v - 4.6) * n, h * (.35 + k * .2), -u * n + (v - 4.6) * c, 8, .5, .1, a), k % 2 ? '#e8b868' : '#7fa8c8', .7); } }); }
    return parts;
  }
  for (const [x, z, k] of TREES) solids.push({ x, z, s: 0, c: 1, w: .3 * k, d: .3 * k, r: .5 * k, y0: 0, y1: 2.5 * k, off: false }); for (const [x, z] of LAMPS) solids.push({ x, z, s: 0, c: 1, w: .1, d: .1, r: .2, y0: 0, y1: 4.8, off: false });

  for (const [x, z, a] of BEDS) solids.push({ x, z, s: Math.sin(a), c: Math.cos(a), w: 2.2, d: .7, r: 2.3, y0: 0, y1: .7, off: false });

  /* ---------- a sign over each plot, and an empty lot until its part is added ---------- */
  function gate(p) { const big = p.w > 10, z = p.d / 2 + (p.id === 'track' ? 1 : 0), w = big ? 12 : p.w, h = big ? 6.2 : 3.6; for (const s of [-1, 1]) p.draw('box', s * w / 2, h / 2, z, big ? .6 : .2, h, big ? .6 : .2, '#2a2f36'); p.draw('box', 0, h, z, w + .6, big ? 1.5 : .8, .5, '#1c2126', .2); for (const s of [-1, 1]) p.draw('box', 0, h + s * (big ? .8 : .45), z, w + .8, .12, .6, p.colour, .9); }
  for (const p of Object.values(plots)) { p.booth = p.w < 10; if (p.id === 'stage') continue; const w = p.booth ? p.w : 12; for (const s of [-1, 1]) p.solid(s * w / 2, p.d / 2 + (p.id === 'track' ? 1 : 0), .6, .6, 5); }

  function draw(tm) {
    const F = (x, z, r) => Math.hypot(who.me.x - x, who.me.z - z) - r > 24; if (Gfx.ok && !bakedLand) bakedLand = land();
    for (const q of bakedLand || []) if (near(q.x, q.z, q.far) && (q.r > 900 || inView(q.x, q.z, q.r, 5))) Gfx.batch(q.b, true);
    const e = Gfx.cam.eye; for (const id in plots) {
      const p = plots[id], R = Math.hypot(p.w, p.d) / 2, d = away(p, e[0], e[2]); if (d > 90 || !inView(p.x, p.z, R + 3, 3)) continue; Gfx.far = away(p, who.me.x, who.me.z) > 20;
      if (id !== 'stage') { if (!p.gate && Gfx.ok) p.gate = Gfx.bake(() => gate(p)); Gfx.batch(p.gate, Gfx.far); }
      for (const s of sections[id] || []) { if (d > s.range) continue; try { if (s.still) { if (!s.bake && Gfx.ok) s.bake = Gfx.bake(() => s.still(p)); if (s.bake) Gfx.batch(s.bake, Gfx.far); } if (s.draw) s.draw(p, tm); } catch (x) { console.error(x); } } Gfx.far = false;
    }
    for (const w of worlds) if (w.draw) try { w.draw(tm); } catch (x) { console.error(x); }
    if (live.mode && live.mode.draw) live.mode.draw(tm); if (live.thing && !live.mode) { const t = live.thing; Gfx.glow('ring', T(t.x, ground(t.x, t.z, who.me.y) + .12, t.z, 1.8, 1, 1.8), UI.go, .5); }
  }
  function words(tm) {
    const e = Gfx.cam.eye, small = Gfx.w < 700; for (const id in plots) { const p = plots[id], d = away(p, e[0], e[2]); if (id === 'stage' || d > 80 || p.booth && d > 30 || !inView(p.x, p.z, Math.hypot(p.w, p.d) / 2)) continue; const f = p.at(0, p.d / 2); if ((e[0] - f[0]) * p.s + (e[2] - f[1]) * p.c < 0) continue; const h = p.booth ? 3.6 : 6.2; p.say(p.name, 0, h, p.d / 2 + .3, clamp((p.booth ? 420 : 900) / (Math.hypot(e[0] - f[0], e[2] - f[1]) + 6), small ? 11 : 13, 34), '#fff'); if (!p.ready && d < 30) p.say('Opening soon', 0, h - 1.4, p.d / 2 + .3, 14, UI.soft); }
    for (const id in sections) for (const s of sections[id]) if (s.words && away(s.p, e[0], e[2]) < 40) try { s.words(s.p, tm); } catch (x) { console.error(x); }
    for (const w of worlds) if (w.words) try { w.words(tm); } catch (x) { console.error(x); }
    if (live.mode && live.mode.words) live.mode.words(tm); else if (live.thing) { const t = live.thing; say(text(t.label), t.x, who.me.y * .5 + t.y + .5, t.z, small ? 14 : 17, UI.go); }
  }
  const text = v => typeof v === 'function' ? v() : v;
  function step(dt) {
    const me = who.me; let best = null, bd = 9; if (!live.mode && !live.sheet) for (const t of things) { const d = Math.hypot(me.x - t.x, me.z - t.z); if (d < t.r && d < bd && Math.abs(me.y - (t.floor || 0)) < 2.5 && (!t.show || t.show())) { best = t; bd = d; } } if (best !== live.thing) { live.thing = best; who.redraw(); }
    const p = Object.values(plots).find(q => inPlot(q, me.x, me.z)), id = p ? p.id : ''; if (id !== live.here) { for (const s of sections[live.here] || []) if (s.leave) s.leave(s.p); live.here = id; for (const s of sections[id] || []) if (s.enter) s.enter(s.p); }
    for (const k in wears) if (wears[k].step) for (const a of [...who.people.values(), me]) { const sh = a === me ? mine : a.sh; if (sh && k in sh) try { wears[k].step(a, sh[k], dt); } catch (x) { console.error(x); } }
    for (const w of worlds) if (w.step) try { w.step(dt); } catch (x) { console.error(x); }
    for (const k in sections) for (const s of sections[k]) if (s.step) try { s.step(s.p, dt); } catch (x) { console.error(x); }
  }
  const bind = o => { who = o; }, byes = [], quit = () => { release(); for (const f of byes) try { f(); } catch (e) { console.error(e); } if (live.sheet) sheet(null); for (const s of sections[live.here] || []) if (s.leave) s.leave(s.p); live.here = ''; live.thing = null; for (const k in mine) delete mine[k]; gone.clear(); post.length = 0; who = null; };
  return {
    /* onLeave(f): f runs whenever this player leaves the hub, for whatever reason, so an open bet can be settled */
    onLeave: f => { byes.push(f); }, SIZE, INNER, GATES, spots, world, TOP, ROAD, plots, RIMS, frame, section, things, ground, collide, sight, inView, near, say, share, peers, lead, emit, on, take, release, use, sheet, wear, model, item, button, action, go, text,
    get me() { return who && who.me; }, get view() { return who && who.view; }, get input() { return who && who.input(); }, get mode() { return live.mode; }, get here() { return live.here; }, get held() { return live.held; }, get id() { return who ? who.id() : ''; }, get people() { return who ? [...who.people.values(), who.me] : []; }, get online() { return !!who && who.online(); },
    _: { live, buttons, press, draw, words, step, bind, quit, pack, unpack, worn, sent: () => gone.clear() }
  };
})();
