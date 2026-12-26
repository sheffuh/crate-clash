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
    soccer: ['Street soccer', -87.5, 37.75, 21, 33, Math.PI / 2, '#3fc46a', 'Up to 5 on 5'],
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
  const sections = {}, things = [], solids = [], wears = {}, ears = {}, models = {}, live = { paved: [], mode: null, thing: null, sheet: null, here: '', held: {} };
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
  function take(m) { if (live.mode) release(); live.mode = m; live.held = {}; live.thing = null; sheet(null); if (who) { if (m.pointer || m.noStick || m.covers) who.me.vx = who.me.vz = 0; who.stop(); who.redraw(); } return m; }
  function release(m) { const o = live.mode; if (!o || m && m !== o) return; live.mode = null; live.held = {}; if (who) who.stop(); if (o.leave) try { o.leave(); } catch (e) { console.error(e); } if (who) who.redraw(); }
  function use() { const t = live.thing; if (t && !live.mode) { try { t.use(t); } catch (e) { console.error(e); } if (who) who.redraw(); } }
  /* a panel over the hub. html: text or a function; buttons in it with data-hub="something" call click(something, button) */
  function sheet(title, html, click, closed) { const o = live.sheet; if (title !== null && !o && who) who.stop(); live.sheet = title === null ? null : { title, html, click, closed }; if (o && o.closed) o.closed(); if (who) who.redraw(); }
  /* draws something with every person who shares that key: draw(a, value, tm), and pose(a, value) may return { hide, lift, run, air, tilt, roll }. step(a, value, dt) runs every frame, seen or not */
  function wear(key, o) { wears[key] = o; }
  const worn = (a, f) => { const sh = a === who.me ? mine : a.sh; let all; if (!sh) return; for (const k in wears) if (k in sh && wears[k][f] && !(f === 'draw' && a.lod > 1 && k !== 'ride')) try { const r = wears[k][f](a, sh[k], calm.matches ? 1 : performance.now() / 1000); if (f === 'pose' && r) all = { ...r, ...all }; } catch (e) { console.error(e); } return all; };
  /* items that are not guns: draw(item row from SKINS, x, y, z, size, turn, glow) */
  function model(type, f) { models[type] = f; }
  function item(row, x, y, z, s, ry, em) { models[row[0]] ? models[row[0]](row, x, y, z, s, ry, em) : drawGun3D(row[0], row[2], row[3], x, y, z, s, ry, 0, em); }
  /* the skin a person has in hand, in the hand matrix that drawChar returns with st.hold */
  function carry(a, H) { const q = a.hd && SKINS[a.hd.s]; if (!q || !H) return; models[q[0]] ? models[q[0]](q, H[12], H[13], H[14], .46, a.ang - Math.PI / 2, .2) : Inspect.held(q[0], q[2], q[3], H, .5, .05, a.ang, a.fx ? null : Inspect.of(a)); }
  /* a button beside My skins while walking around, with a key of its own: { id, label, key: 'KeyG', press(), show() (optional) } */
  const buttons = []; function button(o) { buttons.push(o); }
  const action = o => button({ ...o, press: o.use }); /* the same with use() in place of press(), for files written before button */
  const press = q => { const b = buttons.find(o => (o.id === q || o.key === q) && (!o.show || o.show())); if (!b) return false; try { b.press(); } catch (e) { console.error(e); } if (who) who.redraw(); return true; };
  /* scenery that belongs to no plot: { draw(tm), step(dt), words(tm), floor(x, z, y) } in world coordinates */
  function world(o) { worlds.push(o); return o; }
  function go(id) { const p = plots[id], me = who.me, sp = spots[id]; release(); if (sp) { me.x = sp[1]; me.z = sp[2]; me.ang = sp[3]; } else if (!p || id === 'stage') { me.x = 0; me.z = 15; me.ang = Math.PI; } else { [me.x, me.z] = p.at(0, p.d / 2 + (p.w < 10 ? 4 : 6)); me.ang = Math.atan2(-p.s, -p.c); } me.y = me.vx = me.vy = me.vz = 0; who.view.yaw = me.ang; who.push(true); }

  /* ---------- the land itself ---------- */
  /* paths from the road to the plots that no straight road reaches: [x, z at the plot, x, z at the road, whose it is] */
  const PATHS = [['garden', -72, -53, -35, -33.5], ['court', 72, -53, 35, -33.5], ['lounge', -77, 53.2, -35, 33.5], ['park', 72, 51, 35, 33.5], ['poker', 40, -68, 40, -27.5], ['play', -40, 68, -40, 27.5], ['soccer', -70, 37.75, -39, 21], ['gallery', 61, -36.2, 38, -25.5]].map(([id, x0, z0, x1, z1]) => { const l = Math.hypot(x1 - x0, z1 - z0); return { id, x0, z0, x1, z1, l, u: (x1 - x0) / l, v: (z1 - z0) / l, a: Math.atan2(x1 - x0, z1 - z0), w: 6 }; });
  const pathGap = (x, z) => Math.min(...PATHS.map(p => { const t = clamp((x - p.x0) * p.u + (z - p.z0) * p.v, 0, p.l); return Math.hypot(x - p.x0 - p.u * t, z - p.z0 - p.v * t) - p.w / 2; }));
  const onPlot = (x, z, pad) => Object.values(plots).some(p => p.w > 10 && inPlot(p, x, z, pad)), avenue = (x, z, pad) => Math.min(Math.abs(x), Math.abs(z)) < 4.6 + pad;
  /* open grass inside the wall, at least pad from anything */
  const lawn = (x, z, pad = 0) => Math.hypot(x, z) > ROAD[1] + 1.8 + pad && Math.abs(x) < INNER - 1 - pad && Math.abs(z) < INNER - 1 - pad && !onGateRoad(x, z, pad + .3) && !avenue(x, z, pad) && pathGap(x, z) > pad + .3 && !onPlot(x, z, pad + .6) && !(Math.abs(x - 80.8) < 18.6 + pad && Math.abs(z + 36.2) < 8.4 + pad); /* the last is the skin gallery (buildings.js) */
  /* true on a road or path, where nothing solid may stand */
  const road = (x, z) => { const r = Math.hypot(x, z); return r > ROAD[0] - 1 && r < ROAD[1] + 1 || onGateRoad(x, z, 1.4) || avenue(x, z, .8) && r > 30 && !onPlot(x, z, -2) || pathGap(x, z) < .5; };
  /* streetlights: [x, z, which way the arm leans, whose colour it carries] */
  const LAMPS = [...Array(16)].map((_, i) => { const a = (i + .5) / 16 * TAU; return [Math.sin(a) * 49.3, Math.cos(a) * 49.3, -Math.sin(a), -Math.cos(a), null]; });
  for (let i = 0; i < 8; i++) { const a = (i >> 1) * Math.PI / 2 + (i % 2 ? .23 : -.23); LAMPS.push([Math.sin(a) * 22.6, Math.cos(a) * 22.6, -Math.sin(a), -Math.cos(a), null]); }
  for (const p of PATHS) for (let t = 3, i = 0; t < p.l - 3; t += 9, i++) { const s = i % 2 ? 1 : -1, o = p.w / 2 + .9; LAMPS.push([p.x0 + p.u * t + p.v * o * s, p.z0 + p.v * t - p.u * o * s, -p.v * s, p.u * s, p.id]); }
  for (const [x, z, u, v] of GATES) for (let r = 56, i = 0; r < INNER - 4; r += 12, i++) { const s = i % 2 ? 7 : -7; LAMPS.push([u ? u * r : x + s, u ? z + s : v * r, u ? 0 : -Math.sign(s), u ? -Math.sign(s) : 0, null]); }
  { const ok = LAMPS.filter(([x, z], i) => Math.hypot(x, z) < 23 || !onGateRoad(x, z, .5) && !avenue(x, z, .4) && pathGap(x, z) > .6 && !onPlot(x, z, .8) && Math.max(Math.abs(x), Math.abs(z)) < INNER - 2 && !LAMPS.some((q, j) => j < i && Math.hypot(q[0] - x, q[1] - z) < 4)); LAMPS.length = 0; LAMPS.push(...ok); }
  /* trees: thinly over the lawn, then in rows along the paths. Every fifth one blossoms */
  const TREES = [...Array(150)].map((_, i) => { const a = i * 2.399, r = 51 + (i * 37 % 92); return [Math.sin(a) * r, Math.cos(a) * r, .85 + (i * 7 % 5) * .13]; }).filter(([x, z]) => lawn(x, z, 2)); { const ok = TREES.filter(([x, z], i) => !TREES.some((q, j) => j < i && Math.hypot(q[0] - x, q[1] - z) < 6.5) && !LAMPS.some(l => Math.hypot(l[0] - x, l[1] - z) < 3)).slice(0, 52); TREES.length = 0; TREES.push(...ok); }
  /* flower beds between the stands and the road */
  const BEDS = [...Array(12)].map((_, i) => { const a = (Math.floor(i / 3) * 90 + [15, 33.5, 56.5][i % 3]) * Math.PI / 180; return [Math.sin(a) * 31.4, Math.cos(a) * 31.4, a]; });
  /* signposts where the plaza meets the road: each arm points at a section */
  const POSTS = [['garden', 'casino', 'poker', 'court'], ['court', 'range', 'park'], ['play', 'garage', 'park', 'lounge', 'soccer'], ['lounge', 'soccer', 'duel', 'garden']].map((l, i) => { const a = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][i], x = Math.sin(a) * 33 + Math.cos(a) * 6, z = Math.cos(a) * 33 - Math.sin(a) * 6; return { x, z, arms: l.map((id, k) => { const p = plots[id], g = p.at(0, p.d / 2), d = Math.atan2(-(g[1] - z), g[0] - x); return { id, y: 4.1 - k * .62, a: d, x: x + Math.cos(d) * 1.45, z: z - Math.sin(d) * 1.45 }; }) }; });
  /* the wall round the middle, in two pieces a side */
  const WALLS = GATES.flatMap(([x, z, u, v]) => { const c = u ? z : x, e = INNER + 1, g = GATE_W / 2; return [[-e, c - g], [c + g, e]].map(([a, b]) => u ? [x + u * .5, (a + b) / 2, 1, b - a] : [(a + b) / 2, z + v * .5, b - a, 1]); });
  for (const [x, z, w, d] of WALLS) solids.push({ x, z, s: 0, c: 1, w: w / 2, d: d / 2, r: Math.hypot(w, d) / 2, y0: 0, y1: 3.3, off: false });
  const yard = Props.squares(28), lights = Props.squares(56), meadow = Props.squares(12), blooms = Props.squares(28);
  for (const [x, z, k] of TREES) yard.put(x, z, () => Props.tree(x, z, k, (Math.abs(x * 7 + z * 3) | 0) % 5 === 0 ? 1 : 0)); for (const [x, z, u, v, id] of LAMPS) { yard.put(x, z, () => Props.lamp(x, z, u, v, id && plots[id].colour)); lights.put(x, z, () => Props.shine(x, z, u, v)); }
  for (const [x, z, a] of BEDS) yard.put(x, z, () => { const D = Gfx.draw, c = Math.cos(a), s = Math.sin(a); D('box@stone', T(x, .28, z, 4.4, .56, 1.4, a), '#7f8890'); D('box', T(x, .57, z, 4, .06, 1, a), '#33271d'); Props.bush(x + 1.7 * c, z - 1.7 * s, .8, 1); Props.bush(x - 1.7 * c, z + 1.7 * s, .8, 2); });
  for (const [x, z, a] of BEDS) blooms.put(x, z, () => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 26; i++) { const u = (i / 25 - .5) * 3.7, v = ((i * 7 % 5) / 4 - .5) * .7, X = x + u * c + v * s, Z = z - u * s + v * c; Props.tuft(X, Z, .8, i, .55); Props.flower(X + .1, 1.02 + (i % 3) * .06, Z, 1.1, i * 5 + (x | 0)); } });
  for (const q of POSTS) yard.put(q.x, q.z, () => { const D = Gfx.draw; D('cyl', T(q.x, 2.3, q.z, .16, 4.6, .16), '#2b3238'); D('cyl', T(q.x, .1, q.z, .7, .2, .7), '#2b3238'); for (const m of q.arms) { D('box', T(m.x, m.y, m.z, 2.7, .5, .1, m.a), '#1b2126'); D('box', T(m.x + Math.cos(m.a) * 1.42, m.y, m.z - Math.sin(m.a) * 1.42, .16, .5, .12, m.a), plots[m.id].colour, .6); } });
  /* grass and flowers close by: along both sides of every path, and here and there on the lawn */
  { const r = Props.rnd(4242); for (let x = -INNER; x < INNER; x += 1.45) for (let z = -INNER; z < INNER; z += 1.45) { const X = x + r() * 1.4, Z = z + r() * 1.4, i = r() * 60 | 0, k = .8 + r() * .7, f = r(); if (!lawn(X, Z, .1) || LAMPS.some(l => Math.abs(l[0] - X) < .5 && Math.abs(l[1] - Z) < .5)) continue; meadow.put(X, Z, () => { if (live.paved.some(q => Math.abs(X - q[0]) < q[2] && Math.abs(Z - q[1]) < q[3])) return; Props.tuft(X, Z, k, i, -.13); if (f < .1 || Math.sin(X * .21) * Math.sin(Z * .17) > .62 && f < .5) Props.flower(X + .3, .32, Z + .2, 1.3 + f, Math.sin(X * .1 + Z * .07) > 0 ? i : (X * .1 | 0) + 3); }); }
    for (const p of PATHS) for (let t = .4; t < p.l - .5; t += .42) for (const s of [-1, 1]) { const o = p.w / 2 + .5 + r() * .5, X = p.x0 + p.u * t + p.v * o * s, Z = p.z0 + p.v * t - p.u * o * s, i = r() * 60 | 0; if (onGateRoad(X, Z, .2) || pathGap(X, Z) < .3 || onPlot(X, Z, .5) || Math.hypot(X, Z) < ROAD[1] + 1.6) continue; meadow.put(X, Z, () => { if (live.paved.some(q => Math.abs(X - q[0]) < q[2] && Math.abs(Z - q[1]) < q[3])) return; Props.tuft(X, Z, 1, i, -.12); if (i % 3) Props.flower(X, .32 + (i % 4) * .04, Z, 1.55, i % 2 ? i : (t / 6 | 0)); }); } }
  function land() {
    const D = Gfx.draw, parts = []; const bake = (x, z, r, far, f) => parts.push({ x, z, r, far, b: Gfx.bake(f) });
    bake(0, 0, 999, 999, () => {
      /* round floors, top one first: what lies under another is then skipped instead of being shaded twice. [diameter, height, colour, glow, surface] */
      for (const [w, y, c, e, m] of [[29, .05, '#59636d', 0, '@tile'], [30, .035, '#8b949c', 0, '@tile'], [34.2, .02, '#6c7680', 0, '@tile'], [34.7, 0, '#e8a03a', .9, ''], [ROAD[0] * 2 - 1.6, -.02, '#626c76', 0, '@tile'], [ROAD[0] * 2, -.04, '#9aa2a8', 0, '@tile'], [ROAD[1] * 2, -.06, '#3a3f45', 0, '@tar'], [ROAD[1] * 2 + 3, -.08, '#8f979d', 0, '@tile'], [640, -.13, '#437538', 0, '@grass']]) D('cyl' + m, T(0, y - .25, 0, w, .5, w), c, e);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; D('box@tile', T(Math.sin(a) * 78, -.235, Math.cos(a) * 78, 9, .5, 62, a), '#8d8478'); }
      for (const p of PATHS) { const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2; D('box@tile', T(x, -.325, z, p.w, .5, p.l + 2, p.a), '#a09684'); for (const s of [-1, 1]) D('box', T(x + p.v * s * (p.w / 2 + .1), -.312, z - p.u * s * (p.w / 2 + .1), .22, .5, p.l, p.a), (plots[p.id] || { colour: '#ffcf50' }).colour, .12); }
      for (const p of Object.values(plots)) if (p.w > 10 && p.id !== 'stage') { /* the top of this floor is at .04: a section that lays its own floor or carpet over it must stay above that, or the two flicker */ p.draw('box', 0, -.23, 0, p.w + 1.4, .5, p.d + 1.4, p.colour, .3); const [m, c] = { casino: ['box', '#471a22'], poker: ['box', '#1b2a26'], lounge: ['box@wood', '#8a6448'], park: ['box@tar', '#5a626a'], play: ['box', '#262c33'] }[p.id] || ['box@tile', '#5d666f']; p.draw(m, 0, -.21, 0, p.w, .5, p.d, c); }
      /* paving rings and spokes, and a crossing where each path meets the road */
      for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * TAU; D('box', T(Math.sin(a) * 25.7, -.002, Math.cos(a) * 25.7, .12, .01, 16, a), i % 2 ? '#a0a8ae' : '#e8a03a', i % 2 ? 0 : .7); }
      for (let i = 0; i < 4; i++) for (let k = -4; k <= 4; k++) { const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a); D('box', T(41 * s + k * c, -.032, 41 * c - k * s, .5, .02, 9.5, a), '#e4e7e8', .06); }
      for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, r = (ROAD[0] + ROAD[1]) / 2; D('box', T(Math.sin(a) * r, -.04, Math.cos(a) * r, .22, .02, 2.4, a + Math.PI / 2), '#f0d890', .14); }
      for (const [x, z, u, v] of GATES) { const r = 34, X = u ? u * (INNER - r - 6) : x, Z = v ? v * (INNER - r - 6) : z, L = r * 2 + 14; D('box@tar', T(X, -.3, Z, u ? L : 12, .5, v ? L : 12), '#3a3f45'); for (let k = 50; k < INNER - 2; k += 7) D('box', T(u ? u * k : x, -.045, v ? v * k : z, u ? 2.6 : .2, .02, u ? .2 : 2.6), '#f0d890', .14); for (const s of [-1, 1]) for (const [a, b] of [[49, INNER]]) D('box', T(u ? u * (a + b) / 2 : x + s * 6.15, -.26, v ? v * (a + b) / 2 : z + s * 6.15, u ? b - a : .3, .5, v ? b - a : .3), '#9aa2a8'); }
      for (const [x, z, w, d] of WALLS) { D('box@brick', T(x, 1.5, z, w, 3, d), '#8a5244'); D('box', T(x, 3.08, z, w + .3, .2, d + .3), '#d8cbb4'); D('box', T(x, 3.24, z, w > d ? w : .16, .12, w > d ? .16 : d), '#e8a03a', .9); }
    });
    /* a skyline far outside, except over the sea in the south east */
    for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2, c = Math.cos(a), n = Math.sin(a), P = (m, u, y, v, w, h, d, col, e = 0) => D(m, T(u * c + v * n, y, -u * n + v * c, w, h, d, a), col, e); bake(n * 218, c * 218, 215, 420, () => { for (let i = -13; i <= 13; i++) { if (s === 0 && i > 0 || s === 1 && i < -8) continue; const h = 20 + (i * i * 31 + s * 17) % 38, u = i * 15, v = 214 + (i * 7 + 98) % 9, col = Props.pick(['#5c6c84', '#6c7488', '#7a7078', '#566a7c'], i + s), kind = (i * 5 + s * 3 + 70) % 4; P('box', u, h / 2, v, 11, h, 9, col); if (kind === 1) { P('box', u, h + 3, v, 7.4, 6, 6, col); P('cone-', u, h + 10, v, 2, 9, 2, col); } if (kind === 2) P('mansard', u, h + 1.6, v, 11, 3.2, 9, '#46566a'); if (kind === 3) { P('cyl-', u, h + 1.5, v, 8, 3, 8, col); P('crown', u, h + 3, v, 8, 6, 8, '#6a8a90'); }
      for (let k = 0; k < 7; k++) { const lit = (i * 7 + k * 5 + s * 3) % 5; P('box@glass', u, h * (.16 + k * .12), v - 4.55, 9.2, h * .07, .1, lit < 2 ? '#ffdc96' : '#4a6078', lit < 2 ? .8 : .1); } } }); }
    return parts;
  }
  for (const [x, z, k] of TREES) solids.push({ x, z, s: 0, c: 1, w: .3 * k, d: .3 * k, r: .5 * k, y0: 0, y1: 2.5 * k, off: false }); for (const [x, z] of [...LAMPS, ...POSTS.map(q => [q.x, q.z])]) solids.push({ x, z, s: 0, c: 1, w: .1, d: .1, r: .2, y0: 0, y1: 4.8, off: false });
  for (const [x, z, a] of BEDS) solids.push({ x, z, s: Math.sin(a), c: Math.cos(a), w: 2.2, d: .7, r: 2.3, y0: 0, y1: .7, off: false });

  /* ---------- a lit board over each plot's entrance ---------- */
  function gate(p) {
    const big = p.w > 10, z = p.d / 2 + (p.id === 'track' ? 1 : 0), w = big ? 12 : p.w, h = big ? 6.4 : 3.8, H = big ? 2.3 : .95; for (const s of [-1, 1]) { p.draw(big ? 'cyl' : 'box', s * w / 2, (h - H / 2) / 2, z, big ? .56 : .2, h - H / 2, big ? .56 : .2, '#39424b'); if (big) { p.draw('cyl', s * w / 2, .3, z, 1, .6, 1, '#59636d'); p.draw('box', s * w / 2, 2.95, z, .16, 4.2, .62, p.colour, .8); p.draw('crown', s * (w / 2 + 1.1), .5, z + .2, 1.3, 1.1, 1.2, '#4f9a4c', -.6); } }
    p.draw('box', 0, h, z, w + .7, H, .4, '#12171b'); p.draw('box', 0, h, z, w + .5, H - .2, .46, hexRGB(p.colour).map(v => v * .28)); for (const s of [-1, 1]) { p.draw('box', 0, h + s * H / 2, z, w + .8, .13, .56, p.colour, .95); p.draw('box', s * (w / 2 + .38), h, z, .13, H, .56, p.colour, .95); }
  }
  for (const p of Object.values(plots)) { p.booth = p.w < 10; if (p.id === 'stage') continue; const w = p.booth ? p.w : 12; for (const s of [-1, 1]) p.solid(s * w / 2, p.d / 2 + (p.id === 'track' ? 1 : 0), .6, .6, 5); }

  function draw(tm) {
    if (Hub.sky) Hub.sky(); const F = (x, z, r) => Math.hypot(who.me.x - x, who.me.z - z) - r > 24; if (Gfx.ok && !bakedLand) bakedLand = land();
    const shut = Hub.indoors && Hub.indoors.shut; for (const q of shut ? (bakedLand || []).slice(0, 1) : bakedLand || []) if (near(q.x, q.z, q.far) && (q.r > 900 || inView(q.x, q.z, q.r, 5))) Gfx.batch(q.b, true); if (!shut) { yard.draw(105, 6); blooms.draw(60, -99, 1); if (Gfx.cam.sky && Gfx.cam.sky.night > .3) lights.draw(75); if (Gfx.quality !== 'low') meadow.draw(24, -99, 1); }
    const e = Gfx.cam.eye; for (const id in plots) {
      const p = plots[id], R = Math.hypot(p.w, p.d) / 2, d = away(p, e[0], e[2]); if (shut && Hub.indoors.F !== p && Hub.indoors.of !== p) continue; if (d > 90 || !inView(p.x, p.z, R + 3, 3)) continue; Gfx.far = away(p, who.me.x, who.me.z) > 20;
      if (id !== 'stage') { if (!p.gate && Gfx.ok) p.gate = Gfx.bake(() => gate(p)); Gfx.batch(p.gate, Gfx.far); }
      for (const s of sections[id] || []) { if (d > s.range || !shown(s)) continue; try { if (s.still) { if (!s.bake && Gfx.ok) s.bake = Gfx.bake(() => s.still(p)); if (s.bake) Gfx.batch(s.bake, Gfx.far); } if (s.draw) s.draw(p, tm); } catch (x) { console.error(x); } } Gfx.far = false;
    }
    if (!shut) signs(e);
    for (const w of worlds) if (w.draw) try { w.draw(tm); } catch (x) { console.error(x); }
    if (live.mode && live.mode.draw) live.mode.draw(tm); if (live.thing && !live.mode) { const t = live.thing; Gfx.glow('ring', T(t.x, ground(t.x, t.z, who.me.y) + .12, t.z, 1.8, 1, 1.8), UI.go, .5); }
  }
  /* what stands in a building (buildings.js) is only drawn when one can see inside. A section of an open plot names its building: o.house */
  const shown = s => { const h = s.house ? Hub.houses.find(q => q.id === s.house) : s.p.house; return !h || h.open; };
  /* true when walls hide whatever is at x, z */
  function unseen(x, y, z) { for (const h of Hub.houses) if (y < h.H && h.holds(x, z)) return !h.open; return !!Hub.indoors && Hub.indoors.shut; }
  /* names on the boards, a beam of light over every entrance to steer by, and the arms of the signposts */
  function signs(e) {
    const night = Gfx.cam.sky ? Gfx.cam.sky.night : 1; for (const id in plots) {
      const p = plots[id]; if (id === 'stage') continue; const z = p.d / 2 + (id === 'track' ? 1 : 0), f = p.at(0, z), d = Math.hypot(e[0] - f[0], e[2] - f[1]), big = !p.booth, h = big ? 6.4 : 3.8; if (d > (big ? 130 : 45) || !inView(f[0], f[1], 7, h)) continue;
      Props.board(p.name, f[0], h, f[1], p.rot, big ? 2.7 : 1.15, '#ffffff', big ? 8.3 : p.w - .6, .23); if (big && d < 42) Props.board(p.ready ? p.about : 'Opening soon', f[0], h - 1.75, f[1], p.rot, 1.05, '#f2e8d0', 11, .1);
      if (big && d > 9) Gfx.glow('beam', T(f[0], 21, f[1], 3.4, 27, 3.4), p.colour, clamp((d - 9) / 30, 0, 1) * (.07 + .13 * night));
    }
    for (const q of POSTS) if (Math.hypot(e[0] - q.x, e[2] - q.z) < 34 && inView(q.x, q.z, 3, 3)) for (const m of q.arms) Props.board(plots[m.id].name, m.x, m.y, m.z, m.a, .56, '#ffffff', 2.4, .05);
  }
  function words(tm) {
    if (Inspect.of(who.me)) return; /* nothing is written over a weapon you are looking at */
    const e = Gfx.cam.eye, small = Gfx.w < 700;
    for (const id in sections) for (const s of sections[id]) if (s.words && shown(s) && away(s.p, e[0], e[2]) < 40) try { s.words(s.p, tm); } catch (x) { console.error(x); }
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
    onLeave: f => { byes.push(f); }, SIZE, INNER, GATES, spots, world, TOP, ROAD, LAMPS, TREES, PATHS, lawn, road, paved: live.paved, plots, RIMS, frame, section, things, solids, strips: [], houses: [], indoors: null, unseen, ground, collide, sight, inView, near, say, share, peers, lead, emit, on, take, release, use, sheet, wear, model, item, carry, button, action, go, text,
    get me() { return who && who.me; }, get view() { return who && who.view; }, get input() { return who && who.input(); }, get mode() { return live.mode; }, get here() { return live.here; }, get held() { return live.held; }, get id() { return who ? who.id() : ''; }, get people() { return who ? [...who.people.values(), who.me] : []; }, get online() { return !!who && who.online(); },
    _: { live, buttons, press, draw, words, step, bind, quit, pack, unpack, worn, sent: () => gone.clear() }
  };
})();
