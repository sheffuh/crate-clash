/* Skin lobby: a hall people walk around in, with a stand for each person's skins and one skin in their hand.
   Load last. It shares room codes and invite links with matches: a room is a lobby when its people carry `w` in their presence.
   The public hub has the code OPEN_HUB and no limit on people: there the server only passes on the people nearby, and gives out
   the stands (open-hub.js). There is no host. Each person's presence holds their stand number `s`, position `m`, the skin in hand `hd`, whether they
   are showing it off `fx`, and the skins on their stand `dk`. A skin travels as [type/name, rarity, wear, value]. */
'use strict';
const Show = window.Show = (() => {
  const HS = Hub.SIZE, ON_STAND = 7, SPEED = 5.6, FAST = 9;
  /* a stand per person. rot turns its local +z into the room */
  const STANDS = Hub.RIMS.map(([x, z, rot]) => ({ x, z, rot, s: Math.sin(rot), c: Math.cos(rot) }));
  for (const b of STANDS) Hub.frame(b.x, b.z, b.rot).solid(0, .1, 5.4, .4, 3.7);
  const at = (b, x, z) => [b.x + x * b.c + z * b.s, b.z - x * b.s + z * b.c];
  const WALL = [-1, 0, 1].flatMap(c => [[c * 1.62, 2.62], [c * 1.62, 1.42]]), HERO = [0, 1.62, 2.1]; /* where the skins go, in the stand's own space */
  const OPEN = window.OPEN_HUB || '-', isOpen = () => code === OPEN, info = () => room && room.hub, joined = () => !!room && (isOpen() || slot >= 0);
  const people = new Map(); let on = false, room = null, code = '', joining = 0, slot = -1, me = null, bag = [], held = null, flex = 0, open = false, down = 0;
  /* first: the player looks out of their own eyes now. It is a setting, but show off and everything that takes over the hub are seen from outside */
  const view = { yaw: 0, pitch: .3, dist: 0, was: false, get first() { return Hub.mode ? !!Hub.mode.eyes : Settings.get('first') && !flex; }, get range() { return Hub.mode && Hub.mode.pitch || (view.first ? [-1.3, 1.3] : [Shoot.out ? -.5 : .05, 1.1]); } }; let lastM = null, sentRest = '', dragged = -9, going = 0, last = 0, sent = '', sentAt = 0, sig = '', joy = null, jx = 0, jz = 0, jump = 0; const keys = {}, ptr = new Map();

  /* ---------- skins ---------- */
  let index = null; const skinOf = key => { if (!index) index = new Map(SKINS.map((s, i) => [s[0] + '/' + s[1], i])); return index.has(key) ? index.get(key) : -1; };
  const item = q => { if (!Array.isArray(q)) return null; const s = skinOf(q[0]); return s < 0 ? null : { key: q[0], s, k: clamp((Number.isInteger(SKINS[s][6]) ? SKINS[s][6] : q[1]) | 0, 0, RAR.length - 1), w: clamp(q[2] | 0, 0, WEAR.length - 1), v: clamp(+q[3] || 0, 0, 1e7) }; };
  const pack = d => d ? [d.key, d.k, d.w, d.v] : 0;
  let picks = null; try { picks = JSON.parse(localStorage.ccStand || 'null'); } catch { } if (!Array.isArray(picks)) picks = null; /* ids chosen for the stand; null means the most valuable ones */
  function readBag() {
    let l = []; try { l = typeof Inventory !== 'undefined' ? Inventory.all() : []; } catch (e) { console.error(e); }
    bag = l.map(d => { const q = item([d.key, d.k, d.w, d.v]); return q && Object.assign(q, { id: String(d.id) }); }).filter(Boolean).sort((a, b) => b.v - a.v);
  }
  /* what someone starts with in hand: the best skin on the stand that can be held, so no gloves */
  const holds = d => !!d && !isGlove(SKINS[d.s]), inHand = () => shown().find(holds) || null;
  function shown() { const l = picks && bag.filter(d => picks.includes(d.id)); return (l && l.length ? l : bag).slice(0, ON_STAND); }
  function togglePick(id) {
    const now = shown().map(d => d.id), has = now.includes(id); if (!has && now.length >= ON_STAND) return toast('Your stand holds ' + ON_STAND + ' skins. Take one off first.'); if (has && now.length === 1) return toast('Keep at least one skin on your stand');
    picks = has ? now.filter(x => x !== id) : [...now, id]; try { localStorage.ccStand = JSON.stringify(picks); } catch { } me.dk = shown(); push(); draw(true);
  }

  /* ---------- coming and going ---------- */
  const keep = c => { try { c ? sessionStorage.ccShow = c : delete sessionStorage.ccShow; } catch { } };
  function begin(kept) {
    if (!kept && (G.g || G.room || G.joining)) leave(); G.pend = ''; on = true; readBag(); held = inHand(); flex = 0; open = false; down = 0; slot = -1; sent = sig = ''; people.clear(); drop0();
    me = { n: myName(), c: Me.c, h: Me.h, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ang: 0, on: true, dk: shown(), hd: held, fx: 0, s: 0 }; Gfx.cam.dim = 1; Gfx.cam.fog = [55, 165]; Gfx.cam.range = 460;
    Hub._.bind({ get me() { return me; }, people, view, push, id: () => { const p = room && room.peers().find(q => q.sameTab); return p ? p.peer : 'me'; }, online: () => !!room && room.connected(), redraw: () => draw(true), stop: drop0, input: () => { const [x, z] = stick(); return { x, z, jump: !!keys.Space, run: !!(keys.ShiftLeft || keys.ShiftRight), keys }; } });
  }
  const drop0 = () => { for (const k in keys) keys[k] = 0; if (on) for (const k in Hub.held) Hub.held[k] = false; ptr.clear(); joy = null; jx = jz = jump = 0; };
  /* start at your own stand, looking at it */
  function sit(k) { slot = me.s = k; const b = STANDS[k];[me.x, me.z] = at(b, 2.4, 5); me.ang = view.yaw = Math.atan2(b.x - me.x, b.z - me.z); me.y = me.vy = 0; view.pitch = .3; }
  /* somewhere on the plaza, looking at the middle, so that a crowd does not start on one spot */
  function land() { slot = me.s = -1; const a = Math.random() * TAU, d = 15.5 + Math.random() * 4; me.x = Math.sin(a) * d; me.z = Math.cos(a) * d; me.ang = view.yaw = a + Math.PI; me.y = me.vy = 0; view.pitch = .3; }
  /* next to a friend, by friend code, wherever they are in the public hub */
  function find(fc) { if (!info()) return; const r = room, since = info().whoAt; r.who(); let n = 0; const t = setInterval(() => { if (room !== r || !on || ++n > 30) return clearInterval(t); if (r.hub && r.hub.whoAt > since) { clearInterval(t); const q = r.hub.who.find(q => q[5] === fc); if (!q) return toast('They have just left the hub'); beside(+q[3] || 0, +q[4] || 0); } }, 100); }
  function beside(x, z) { Hub.release(); me.x = clamp(x, -HS, HS) + 1.5; me.z = clamp(z, -HS, HS) + 1.5; me.y = 0; me.vx = me.vz = 0; push(true); draw(true); }
  async function go(c, kept, fc) { /* fc: go to this friend.  kept: stay in the match room while walking around here */
    if (on) out(); const fresh = !c; begin(kept); c === OPEN ? land() : sit(0); if (c === OPEN) code = c; draw(true); if (netState !== 'on') return toast('Not connected, so only you are here');
    if (!c) { c = ''; while (c.length < 4) c += 'BCDFGHJKLMNPQRSTVWXZ'[Math.random() * 20 | 0]; }
    const tk = joining = {}; try { const r = await Lobby.join('clash-' + c.toLowerCase()); if (joining !== tk) { r.leave().catch(() => { }); return; } joining = 0; attach(r, c, !fresh); if (fc && c === OPEN) setTimeout(() => find(fc), 400); } catch { if (joining === tk) { joining = 0; code = ''; keep(''); toast('Could not open the lobby to friends. Only you are here.'); draw(true); } }
  }
  /* main.js calls this while joining a code: true when that room turns out to be a lobby */
  function adopt(r, c) {
    if (!r.peers().some(p => !p.sameTab && p.presence.w)) return false;
    G.room = null; G.joining = 0; G.code = ''; r.presence({ j: null, u: null, v: null }).catch(() => { }); begin(); attach(r, c); return true;
  }
  function attach(r, c) {
    room = r; code = c; sent = ''; r.onPeers(() => { if (room === r) peers(); }, () => { if (room === r) lost(r); }); peers(true);
    if (c === OPEN) { keep(c); push(true); return draw(true); }
    const k = free(); if (k < 0) return out('That lobby is full. It holds ' + STANDS.length + ' people.'); if (k !== slot) sit(k); keep(c); push(true); draw(true);
  }
  async function lost(r) {
    for (const ms of [500, 1500, 4000, 8000]) { await new Promise(f => setTimeout(f, ms)); if (room !== r || !on) return; try { const q = await Lobby.join('clash-' + code.toLowerCase()); if (room !== r || !on) { q.leave().catch(() => { }); return; } attach(q, code); return; } catch { } }
    room = null; code = ''; keep(''); people.clear(); toast('The connection to the lobby ended. Only you are here.'); draw(true);
  }
  function out(m) { if (!on) return; const r = room; Hub._.quit(); Gfx.cam.fog = Gfx.cam.range = Gfx.cam.sh = Gfx.cam.sky = null; view.at = null; on = false; room = null; code = ''; joining = 0; open = false; keep(''); people.clear(); drop0(); if (r) r.leave().catch(() => { }); Bits.l = []; $('wait').hidden = true; root.hidden = true; say(m || ''); ui(true); }
  const free = () => STANDS.findIndex((_, i) => ![...people.values()].some(p => p.s === i));

  /* ---------- everyone else ---------- */
  function peers(first) {
    const here = new Set(), num = v => Number.isFinite(+v) ? +v : 0; let mine = '';
    const wide = isOpen(); if (wide) stands();
    for (const p of room.peers()) {
      if (p.sameTab) { mine = p.peer; continue; } const q = p.presence; if (!q.w || !wide && (!Number.isInteger(q.s) || !STANDS[q.s])) continue; here.add(p.peer);
      let a = people.get(p.peer); const isNew = !a; if (isNew) people.set(p.peer, a = { x: 0, y: 0, z: 0, ang: 0 });
      a.n = String(q.n || 'Player').slice(0, 14); a.c = colour(q.c); a.h = cleanLook(q.h); a.s = wide ? -1 : q.s; a.hid = hides(q.fc) || hides(q.sw); Hub._.unpack(a, q, p.peer);
      if (q.m !== a.raw && Array.isArray(q.m)) { a.raw = q.m; const v = q.m.slice(0, 7).map(num); while (v.length < 7) v.push(0); v[0] = clamp(v[0], -HS, HS); v[1] = clamp(v[1], -5, Hub.TOP + 5); v[2] = clamp(v[2], -HS, HS); a.net = v; a.t = performance.now(); if (isNew || Math.hypot(v[0] - a.x, v[2] - a.z) > 30) [a.x, a.y, a.z, a.ang] = v; }
      if (q.dk !== a.dkRaw) { a.dkRaw = q.dk; a.dk = Array.isArray(q.dk) ? q.dk.slice(0, ON_STAND).map(item).filter(Boolean) : []; } a.dk = a.dk || [];
      if (q.hd !== a.hdRaw) { a.hdRaw = q.hd; a.hd = item(q.hd); if (!holds(a.hd)) a.hd = null; } const fx = q.fx ? 1 : 0; if (fx && !a.fx && !isNew) cheer(a); a.fx = fx; if (isNew && !first && !wide) toast(a.n + ' joined');
    }
    for (const [k, a] of people) if (!here.has(k)) { people.delete(k); if (!wide) toast(a.n + ' left'); }
    /* two people who took the same stand at once: the earlier id keeps it */
    if (slot >= 0 && mine && !first && !wide) for (const [k, a] of people) if (a.s === slot && k < mine) { const f = free(); if (f < 0) return out('That lobby is full. It holds ' + STANDS.length + ' people.'); sit(f); push(true); break; }
  }
  /* the public hub's ten stands: whose they are, as the server says */
  let owners = new Map(), ownRaw = null; const texts = v => String(v || 'Player').slice(0, 14);
  function stands() {
    const h = info(); if (!h || h.st === ownRaw) return; ownRaw = h.st; owners = new Map(); let mine = -1;
    STANDS.forEach((_, i) => { const q = h.st[i]; if (!Array.isArray(q)) return; if (q[0] === room.id) { mine = i; return; } owners.set(i, { id: q[0], n: texts(q[1]), c: colour(q[2]), dk: Array.isArray(q[3]) ? q[3].slice(0, ON_STAND).map(item).filter(Boolean) : [] }); });
    if (mine !== slot) { slot = me.s = mine; if (mine >= 0) toast('You have a stand on the plaza. Your best skins are on it.'); draw(true); }
  }
  const shownBy = () => { if (!isOpen()) return new Map([...people.values(), me].map(a => [a.s, a])); const m = new Map([...owners].filter(([, a]) => !(people.get(a.id) || {}).hid)); if (slot >= 0) m.set(slot, me); return m; };
  /* people this player does not want to see: their friend code or swap id, kept in this browser */
  let hidden = new Map(); try { hidden = new Map(JSON.parse(localStorage.ccHide || '[]').filter(q => Array.isArray(q) && typeof q[0] === 'string').slice(-300)); } catch { }
  const hides = c => !!c && hidden.has(c), keepHide = () => { try { localStorage.ccHide = JSON.stringify([...hidden].slice(-300)); } catch { } if (on && room) peers(true); };
  function hide(id) { for (const r of [room, G.room]) for (const p of r ? r.peers() : []) if (!p.sameTab && (p.peer === id || p.presence.fc === id)) for (const c of [p.presence.fc, p.presence.sw]) if (typeof c === 'string' && c.length < 20) hidden.set(c, texts(p.presence.n)); keepHide(); }
  function unhide() { hidden.clear(); keepHide(); }

  /* send what changed, at most about twelve times a second */
  function push(force) {
    if (!joined()) return; const t = performance.now(), wide = isOpen(); if (!force && t - sentAt < 95) return;
    const o = { w: 1, s: slot, n: me.n, c: me.c, h: me.h, m: [me.x, me.y, me.z, me.ang, me.vx, me.vz, me.on ? 1 : 0].map(r2), hd: pack(me.hd), fx: me.fx, dk: me.dk.map(pack) }; Hub._.pack(o); const s = JSON.stringify(o);
    if (s === sent) return;
    /* the others carry a movement on by themselves for a quarter of a second, so a steady one needs few messages. It saves most of the traffic */
    const { m, ...rest } = o, still = JSON.stringify(rest), l = lastM, e = (t - sentAt) / 1000;
    if (!force && l && still === sentRest && e < (wide ? .8 : .24) && m[6] === l[6] && Math.hypot(l[0] + l[4] * e - m[0], l[2] + l[5] * e - m[2]) < .12 && Math.abs(m[1] - l[1]) < .08 && Math.abs(diff(m[3], l[3])) < .12 && Math.hypot(m[4], m[5]) > .1) return;
    lastM = m; sentRest = still; sent = s; sentAt = t; Hub._.sent(); room.presence(o).catch(() => { sent = ''; });
  }
  function cheer(a) { const k = a.hd ? a.hd.k : 0; Snd.land(k); if (a.hd) Bits.burst(a.x, a.y + 2.8, a.z, 12 + k * 12, [RAR[k][1], '#ffffff', SUN], 6); }
  function showOff() { flex = me.fx = flex ? 0 : 1; if (flex) { cheer(me); buzz(40); } push(true); draw(true); }
  function hold(id) { const d = bag.find(q => q.id === id); if (!d) return; held = me.hd = me.hd && me.hd.id === id ? null : d; push(true); draw(true); }

  /* ---------- walking ---------- */
  const EYE = 1.5, diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  /* nobody walks while a panel or dialog is open, so keys pressed there move nothing */
  const busy = () => !!Hub._.live.sheet || open && !Hub.mode || document.body.dataset.ph === 'arena' || !!document.querySelector('dialog[open]'), MOVES = /^(Space|KeyZ|KeyX|ShiftLeft|ShiftRight)$/;
  const stick = () => { if (busy()) return [0, 0]; let x = jx, z = jz; for (const k in DIR) if (keys[k]) { x += DIR[k][0]; z += DIR[k][1]; } const l = Math.hypot(x, z), k = l > 1 ? 1 / l : 1; return [x * k, z * k]; };
  function walkAbout(dt) {
    const mode = Hub.mode; if (keys.KeyZ) view.yaw += dt * 2.2; if (keys.KeyX) view.yaw -= dt * 2.2; if (mode && mode.move) { mode.move(me, { x: stick()[0], z: stick()[1], jump: !!keys.Space, run: !!(keys.ShiftLeft || keys.ShiftRight), keys }, dt); jump = 0; return; }
    /* holding a direction for a while turns into a run, since the hub is big */
    const [x, z] = stick(), l = Math.hypot(x, z); going = l > .8 ? going + dt : 0; const v = keys.ShiftLeft || keys.ShiftRight ? FAST : lerp(SPEED, FAST, clamp((going - 1.2) / .8, 0, 1)), fx = Math.sin(view.yaw), fz = Math.cos(view.yaw), tx = (-fz * x - fx * z) * v, tz = (fx * x - fz * z) * v, f = Math.min(1, dt * (me.on ? 12 : 5));
    me.vx += (tx - me.vx) * f; me.vz += (tz - me.vz) * f; if (l < .05 && Math.hypot(me.vx, me.vz) < .05) me.vx = me.vz = 0;
    if (view.first) me.ang = diff(view.yaw, 0); else if (l > .15) { me.ang += diff(Math.atan2(tx, tz), me.ang) * Math.min(1, dt * 12); if (performance.now() - dragged > 1200 && !Look.locked) { const d = diff(me.ang, view.yaw); view.yaw += Math.sin(d) * dt * 1.1; } }
    if ((jump || mode && mode.jumps && (keys.Space || Hub.held.jump)) && me.on) { me.vy = 8.4; me.on = false; Snd.jump(); } jump = 0;
    me.x += me.vx * dt; me.z += me.vz * dt; me.vy -= 24 * dt; me.y += me.vy * dt; const g = Hub.ground(me.x, me.z, Math.max(me.y, 0)); if (me.y <= g || me.on && me.y < g + .4) { me.y = g; me.vy = 0; me.on = true; } else me.on = false;
    const push = (cx, cz, r) => { const dx = me.x - cx, dz = me.z - cz, d = Math.hypot(dx, dz); if (d < r && d > .001) { me.x = cx + dx / d * r; me.z = cz + dz / d * r; } };
    for (const b of STANDS) push(...at(b, HERO[0], HERO[2]), 1.3); if (!isOpen()) for (const a of people.values()) if (Math.abs(a.y - me.y) < 1) push(a.x, a.z, .9); /* strangers cannot block a door */ Hub.collide(me);
  }
  /* other people between two messages: they carry on at their speed and drift to where they really are, so neither a late message nor a correction jerks them */
  function follow(a, dt) {
    if (!a.net) return; const v = a.net, e = Math.min(isOpen() ? 1.1 : .25, (performance.now() - a.t) / 1000), n = k => Motion.near(k, dt), k = n(8), s = n(14); a.vx = (a.vx || 0) + (v[4] - (a.vx || 0)) * s; a.vz = (a.vz || 0) + (v[5] - (a.vz || 0)) * s;
    a.x += a.vx * dt; a.z += a.vz * dt; a.x += (v[0] + v[4] * e - a.x) * k; a.z += (v[2] + v[5] * e - a.z) * k; a.ang += diff(v[3], a.ang) * n(11);
    /* a jump is worked out here from the moment it starts, because the messages about it are too far apart to look like one */
    if (a.rd || a.y > 9) { a.jump = 0; a.y += (v[1] - a.y) * n(12); a.on = !!v[6]; return; }
    if (v[6]) a.jumped = 0; else if (!a.jumped && !a.jump) { a.jumped = a.jump = 1; a.vy = v[1] - a.y > -.05 ? 8.4 : 0; } /* 0: off an edge */
    if (!a.jump) { if (!v[6] && performance.now() - a.t < 400) return; /* down already, and the message about it is still on its way */ a.y += (v[1] - a.y) * n(12); a.on = !!v[6] || Math.abs(v[1] - a.y) < .3; return; }
    a.y += a.vy * dt - 12 * dt * dt; a.vy -= 24 * dt; a.on = false; const g = Hub.ground(a.x, a.z, Math.max(a.y, 0)); if (a.vy < 0 && a.y <= g) { a.y = g; a.vy = a.jump = 0; a.on = true; }
  }

  /* ---------- drawing ---------- */
  const gun = (d, x, y, z, s, ry, em) => Hub.item(SKINS[d.s], x, y, z, s, ry, em);
  const seen = b => Hub.inView(b.x, b.z, 4), front = b => (Gfx.cam.eye[0] - b.x) * b.s + (Gfx.cam.eye[2] - b.z) * b.c > .5;
  /* dusk, unless something else has set a sky: see cam.sky in gfx.js */
  const DUSK = { zen: [.1, .16, .36], hor: [.5, .43, .56], glow: [1, .6, .36], light: [1.06, .86, .7], amb: 1, stars: .6, night: .85 };
  function aim() {
    const mode = Hub.mode; Object.assign(Gfx.cam, { need: 2.6, base: .92, ox: 0, oy: 0, top: '#26344e', bot: '#56607a', rays: 0, dim: 1, sun: [.5, .7, .34], sh: [me.x, me.z], sky: Gfx.cam.sky || DUSK }); const first = view.first; if (first !== view.was) { view.was = first; view.pitch = first ? .06 : clamp(view.pitch, .05, .3); view.dist = .6; view.at = null; } if (mode && mode.aim) { mode.aim(me, view); Gfx.setCam(); return; }
    /* the camera trails a little behind, more so up and down, and moves back at a run. It takes the same time at any frame rate */
    const f = view.at, fast = clamp((Math.hypot(me.vx, me.vz) - SPEED) / (FAST - SPEED || 1), 0, 1); if (!f || Math.hypot(f[0] - me.x, f[2] - me.z) > 3 || Math.abs(f[1] - me.y) > 3) view.at = [me.x, me.y, me.z]; else { const k = Gfx.ease(.3), j = Gfx.ease(me.on ? .2 : .12); f[0] += (me.x - f[0]) * k; f[1] += (me.y - f[1]) * j; f[2] += (me.z - f[2]) * k; }
    view.wide = lerp(view.wide || 0, fast, Gfx.ease(.05)); const [X, Y, Z] = view.at; if (first) { const c = Math.cos(view.pitch), y = Y + EYE; Object.assign(Gfx.cam, { eye: [me.x, y, me.z], at: [me.x + Math.sin(view.yaw) * c * 7, y - Math.sin(view.pitch) * 7, me.z + Math.cos(view.yaw) * c * 7], need: Gfx.w < Gfx.h ? 2.8 : .1, base: (1.12 + view.wide * .06) * Shoot.fov }); if (Shoot.fov < 1) Gfx.cam.need *= Shoot.fov; Gfx.setCam(); return; } const near = view.near = lerp(view.near || 0, Shoot.out ? 1 : 0, Gfx.ease(.12)); let dist = mode && mode.close ? mode.close : lerp((tallView() ? 7.4 : 6.6) + view.wide * .7, tallView() ? 4.6 : 3.6, near); const s = Math.sin(view.yaw), q = Math.cos(view.yaw), c = Math.cos(view.pitch), u = Math.sin(view.pitch), H = view.high = lerp(view.high || 1.7, mode && mode.close ? 1.1 : 1.7, Gfx.ease(.08)), side = near * .75 * Hub.sight([X, Y + H, Z], [X - q * 1.1, Y + H, Z + s * 1.1]), head = [X - q * side, Y + H, Z + s * side], eye = d => [head[0] - s * c * d, Math.max(Y + .25, Y + H + u * d), head[2] - q * c * d]; /* over the right shoulder while shooting */
    /* come closer when a wall is in the way */
    const k = Math.max(1.2, Hub.sight(head, eye(dist)) * dist); view.dist = k < view.dist && !(mode && mode.close) ? k : lerp(view.dist || k, k, Gfx.ease(.08)); dist = view.dist; Object.assign(Gfx.cam, { eye: eye(dist), at: [head[0] + s * 1.5, Y + H, head[2] + q * 1.5], base: .92 + view.wide * .06, clear: head }); Gfx.setCam();
  }
  function stand1(b, a, tm) {
    if (Hub.unseen(b.x, 0, b.z) || !seen(b) || !Hub.near(b.x, b.z, 90)) return; const D = Gfx.draw, P = (m, x, y, z, w, h, d, col, em) => { const [X, Z] = at(b, x, z); D(m, T(X, y, Z, w, h, d, b.rot), col, em); }, tint = a ? COLORS[a.c][1] : '#3a3e45';
    P('box', 0, 2.05, .12, 5.2, 3, .16, '#3a4149', .3); P('box', 0, 3.62, .16, 5.2, .16, .26, tint, a ? .45 : 0); for (const s of [-1, 1]) P('box', s * 2.62, 2.05, .16, .08, 3.3, .24, '#4a5058');
    if (!a && window.Decor) { const [X, Z] = at(b, 0, .23); Decor.show('wide' + STANDS.indexOf(b), X, 2.1, Z, b.rot, 4.9, 1.885, .3); } if (!front(b)) return; P('cyl', HERO[0], .35, HERO[2], 1.7, .7, 1.7, '#22262b'); P('cyl', HERO[0], .74, HERO[2], 1.8, .1, 1.8, tint, a ? .25 : 0); if (!a) return;
    const near = Math.hypot(Gfx.cam.eye[0] - b.x, Gfx.cam.eye[2] - b.z) < 19;
    a.dk.forEach((d, i) => {
      const col = RAR[d.k][1]; if (!i) { const [X, Z] = at(b, HERO[0], HERO[2]); gun(d, X, HERO[1] + Math.sin(tm * 1.4 + b.x) * .05, Z, .62, tm * .8 + b.x, .9); Gfx.glow('beam', T(X, 1.95, Z, 1.6, 2.3, 1.6), col, .05 + .03 * d.k); return; }
      const [x, y] = WALL[i - 1]; P('box', x, y, .21, 1.5, 1, .04, '#59636d', .4); P('box', x, y - .47, .24, 1.5, .06, .05, col, .8); if (near) { const [X, Z] = at(b, x - .02, .42); gun(d, X, y + .04, Z, .37, b.rot, 1.3); }
    });
  }
  /* with many people about only the nearest are drawn in full: a.lod 1 is simpler shapes, 2 a plain body without pets and things in hand */
  function crowd(all) {
    const e = Gfx.cam.eye, n = Gfx.crowd; for (const a of all) a.off = a === me ? -1 : Math.hypot(a.x - e[0], a.z - e[2]) + (Hub.inView(a.x, a.z, 5, a.y) ? 0 : 500);
    let i = 0; [...all].sort((a, b) => a.off - b.off).forEach(a => { i += a.sh && a.sh.ride ? 2 : 1; /* a ride costs more than a person */ const was = a.lod || 0, k = i <= n && a.off < 45 || a === me ? 0 : i < n * 1.8 && a.off < 70 ? 1 : 2; if (a.lod === undefined) a.lod = k; else if (k === was) a.wait = 0; else if ((a.wait = (a.wait || 0) + 1) > 12) { a.lod = k; a.wait = 0; } }); /* a moment's wait, so nobody flickers between two looks */
  }
  function person(a, tm, seed) {
    if (a.hid || a !== me && Hub.unseen(a.x, a.y, a.z)) return; const close = Math.hypot(a.x - Gfx.cam.eye[0], a.y + 1 - Gfx.cam.eye[1], a.z - Gfx.cam.eye[2]) < (view.first ? .8 : 1.8), mode = Hub.mode; if (a === me ? view.first || mode && mode.hideMe : close) return; if (!Hub.inView(a.x, a.z, 5, a.y) || !Hub.near(a.x, a.z, 130)) return; Gfx.far = !Hub.near(a.x, a.z, 32);
    Gfx.coarse = a.lod > 0; Gfx.far = Gfx.far || a.lod > 1; Hub._.worn(a, 'draw'); const pose = Hub._.worn(a, 'pose') || {}; if (pose.hide) { Gfx.far = Gfx.coarse = false; return; } const run = Math.min(1, Math.hypot(a.vx || 0, a.vz || 0) / 5), hand = drawChar(a.x, a.y + (pose.lift || 0), a.z, a.ang, a.c, a.h, tm + seed, { id: a, run: a.on ? run : 0, air: !a.on, show: a.fx, hold: a.hd && !pose.empty && a.lod < 2 ? 1 : 0, item: a.hd && !a.fx && SKINS[a.hd.s] && SKINS[a.hd.s][0], ...pose, far: a.lod > 1 }, .92); Gfx.far = Gfx.coarse = false; if (a.lod > 1 || !a.hd || pose.empty || !Hub.near(a.x, a.z, 40)) return;
    if (a.fx) { gun(a.hd, a.x, a.y + 2.8 + Math.sin(tm * 3) * .06, a.z, .72, tm * 1.7, .8); Gfx.glow('beam', T(a.x, a.y + 2.4, a.z, 1.7, 4.4, 1.7), RAR[a.hd.k][1], .06 + .035 * a.hd.k); }
    else Hub.carry(a, hand);
  }
  /* what the player holds, as they see it themselves. It sways with the steps, trails a turn a little, dips on landing and is pulled in close to a wall */
  const sway = { ph: 0, run: 0, x: 0, y: 0, yaw: 0, pitch: 0, fall: 0, dip: 0, wall: 0, draw: 0, hd: null };
  function mine(dt, tm) {
    const d = me.hd, q = d && SKINS[d.s], w = sway, v = Math.hypot(me.vx, me.vz), f = Motion.near(9, dt), still = calm.matches; if (d !== w.hd) { w.hd = d; w.draw = 1; }
    w.run += ((me.on ? Math.min(1, v / FAST) : 0) - w.run) * f; w.ph += dt * (5 + v * .75); w.draw = Math.max(0, w.draw - dt * 3.2); const turn = clamp(diff(view.yaw, w.yaw), -.5, .5), nod = view.pitch - w.pitch; w.yaw = view.yaw; w.pitch = view.pitch;
    w.x += (clamp(turn * 1.2, -.07, .07) - w.x) * f; w.y += (clamp(nod * 1.2, -.05, .05) - w.y) * f; if (!me.on) w.fall = Math.min(0, me.vy); else if (w.fall < -2) { w.dip = Math.min(.09, -w.fall * .009); w.fall = 0; } w.dip *= Math.exp(-7 * dt);
    if (!q || !Inspect.can(q[0])) return; const e = Gfx.cam.eye, s = Math.sin(view.yaw), c = Math.cos(view.yaw), p = Math.cos(view.pitch), far = [e[0] + s * p * 1.7, e[1] - Math.sin(view.pitch) * 1.7, e[2] + c * p * 1.7]; w.wall += (1 - Math.min(1, Hub.sight(e, far)) - w.wall) * f;
    const b = still ? 0 : w.run, dx = Math.sin(w.ph) * .02 * b + (still ? 0 : w.x), dy = -Math.abs(Math.cos(w.ph)) * .02 * b + (still ? 0 : Math.sin(tm * 1.7) * .003 - w.dip - w.y), C = T(...e, 1, 1, 1, view.yaw, view.pitch);
    Inspect.view({ C, M: Shoot.held(q[0], C, dx, dy - w.draw * .3, w.wall), type: q[0], c1: q[2], c2: q[3], q: Inspect.of(me), look: me.h, c: me.c, tm, em: .06 });
  }
  const say2 = (s, x, y, z, size, col, w = 0) => { const p = Gfx.project(x, y, z); if (p[2] > .5) w ? fitTxt(cx, s, p[0], p[1], size, w, col, 1) : txt(cx, s, p[0], p[1], size, col, 1); return p; };
  function words(all) {
    const small = Gfx.w < 700, fx = Math.sin(view.yaw), fz = Math.cos(view.yaw);
    for (const [s, a] of shownBy()) {
      const b = STANDS[s]; if (!b || Hub.unseen(b.x, 0, b.z) || !seen(b) || !front(b)) continue; const far = Math.hypot(b.x - me.x, b.z - me.z), [X, Z] = at(b, 0, .3), sum = a.dk.reduce((s, d) => s + d.v, 0);
      if (far < 15) say2(a === me ? 'Your stand' + (sum ? ', ' + usd(sum) : '') : a.n + (sum ? ', ' + usd(sum) : ''), X, 4.02, Z, small ? 14 : 18, a === me ? UI.go : INK); if (!a.dk.length && far < 9) say2(a === me ? 'Skins you win go here' : 'No skins yet', X, 2.2, Z, 14, UI.soft);
      if (far > 7.5) continue; let best = -1, bd = 9; const px = me.x + fx * 1.2, pz = me.z + fz * 1.2, sp = a.dk.map((d, i) => { const w = i ? WALL[i - 1] : [0, .5], [x, z] = at(b, w[0], i ? .45 : 3), q = Math.hypot(x - px, z - pz) + (i ? 0 : .3) + (i && w[1] < 2 ? .1 : 0); if (q < bd) { bd = q; best = i; } return [x, i ? w[1] - .33 : .5, z]; });
      const ppu = Math.abs(Gfx.project(...sp[0] || [X, 1, Z])[0] - Gfx.project((sp[0] || [X])[0] + b.c, 1, (sp[0] || [0, 0, Z])[2] - b.s)[0]);
      a.dk.forEach((d, i) => { if (i !== best) say2(usd(d.v), ...sp[i], small ? 11 : 13, '#fff', i ? ppu * 1.4 : 0); }); if (best >= 0) { const d = a.dk[best], p = Gfx.project(...sp[best]); if (p[2] > .5) plate(d, p[0], p[1]); }
    }
    for (const a of all) if ((a !== me || a.fx) && !a.hid && !Hub.unseen(a.x, a.y, a.z) && Hub.near(a.x, a.z, a.lod > 1 ? 14 : 45)) { const y = a.y + (a.fx && a.hd ? 3.75 : 2.35), p = Gfx.project(a.x, y, a.z); if (p[2] < .5) continue; if (a !== me) txt(cx, a.n, p[0], p[1] - (a.fx && a.hd ? 40 : 0), small ? 13 : 15, INK, 1); if (a.fx && a.hd) plate(a.hd, p[0], p[1]); }
  }
  /* name, wear, rarity and price of one skin */
  function plate(d, x, y) {
    const a = SKINS[d.s][1], b = WEAR[d.w][0] + ' ' + rareOf(SKINS[d.s]).toLowerCase(), v = usd(d.v); cx.font = `700 18px ${UI.font}`; const w = Math.max(cx.measureText(a + '   ' + v).width, 110) + 26; x = clamp(x, w / 2 + 6, Gfx.w - w / 2 - 6);
    card(cx, x - w / 2, y - 22, w, 44, '#1c2124'); cx.fillStyle = RAR[d.k][1]; cx.fillRect(x - w / 2, y + 19, w, 3); txt(cx, a, x - w / 2 + 10, y - 8, 16, UI.text, 0, 'left'); txt(cx, v, x + w / 2 - 10, y - 8, 16, UI.go, 0, 'right'); txt(cx, b, x - w / 2 + 10, y + 9, 12, UI.soft, 0, 'left');
  }
  function paint(ms) {
    const dt = clamp((ms - last) / 1000, 0, .1), tm = calm.matches ? 1 : ms / 1000; last = ms; for (let q = dt; q > 0; q -= .02) walkAbout(Math.min(q, .02)); for (const a of people.values()) follow(a, dt); Hub._.step(dt); if (!on) return; push(); if (Hub.mode && Hub.mode.covers) return; /* a panel hides the whole hub, so drawing it would only drain the battery */ aim(); if (Hub.jolt) Hub.jolt();
    const all = [...people.values(), me], own = shownBy(); Hub._.draw(tm); STANDS.forEach((b, i) => stand1(b, own.get(i), tm)); crowd(all); all.forEach((a, i) => person(a, calm.matches ? 1 : ms / 1000, i)); if (view.first && !(Hub.mode && Hub.mode.fallen) && !Shoot.scoped()) mine(dt, tm); Hub._.words(tm); if (!(Hub.mode && Hub.mode.bare) && !Inspect.of(me)) words(all); Bits.draw(); Gfx.flush(tm); Gfx.cam.sun = Gfx.cam.clear = null;
    if (touch && !(Hub.mode && Hub.mode.noStick)) { const H2 = Gfx.h, j = joy || [84, H2 - 96]; cx.globalAlpha = joy ? .75 : .45; disc(cx, j[0], j[1], 52, INK); disc(cx, j[0] + jx * 34, j[1] + jz * 34, 25, CREAM); cx.globalAlpha = 1; }
  }

  /* ---------- buttons and the skin list ---------- */
  const root = document.createElement('div'); root.id = 'show'; root.hidden = true; document.body.insertBefore(root, $('tools'));
  /* a button that is replaced while a finger is on it would lose the press, so new contents wait until it is let go */
  let pressed = 0, owed = false; root.addEventListener('pointerdown', e => { if (e.target.closest('button:not([data-hold])')) pressed = performance.now(); }, true);
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (!pressed) return; pressed = 0; if (owed) setTimeout(() => { if (owed) draw(true); }); }, true);
  /* after a press with a mouse or finger the keys belong to the game again: Space jumps and doesn't press the button once more */
  root.addEventListener('click', e => { if (e.detail) setTimeout(() => { const b = document.activeElement; if (b && b.tagName === 'BUTTON' && root.contains(b)) b.blur(); }); });
  /* ---------- My skins: a tab each for weapon skins, clothes, rides and pets, in a small panel or, with `big`, over the whole screen ---------- */
  let tab = 'skins', big = false; const pics = new Map();
  /* every group that is worn (wardrobe.js) is a part of the Clothes tab, so a new one shows up here by itself */
  const TABS = [['skins', 'Skins'], ['clothes', 'Clothes'], ['ride', 'Rides'], ['pet', 'Pets']], groupsIn = t => Items.groups.filter(g => t === 'clothes' ? g.use === 'Wear' : g.id === t);
  const EMPTY = { clothes: 'You have no clothes yet. Hair, outfits, glasses, capes, sneakers, backpacks and gloves come out of cases in the case shop.', ride: 'You have no rides yet. Skateboards, cars, bikes, mounts and dragons come out of the ride cases in the case shop.', pet: 'You have no pets yet. They come out of the pet cases in the case shop.' }, HELP = { clothes: 'Tap something to put it on or take it off.', ride: 'Tap a ride to pick the one you use in the hub.', pet: 'Tap a pet to take it out or send it home.' }, NOW = { clothes: 'Wearing', ride: 'Your ride', pet: 'With you' };
  const skinCard = (d, st) => `<li style="--c:${RAR[d.k][1]}"><button data-show="${holds(d) ? 'hold' : 'wear'}" data-id="${esc(d.id)}" aria-pressed="${holds(d) ? !!me.hd && me.hd.id === d.id : (Items.active('gloves') || {}).id === d.id}"><img alt="" src="${iconURL(d.s)}"><b>${esc(SKINS[d.s][1])}</b><span>${usd(d.v)}</span></button><button data-show="pick" data-id="${esc(d.id)}" aria-pressed="${st.includes(d.id)}">${st.includes(d.id) ? 'On stand' : 'Put on stand'}</button></li>`;
  function itemsHTML(all) {
    const gs = groupsIn(tab).map(g => { const on = Items.active(g.id), seen = new Map(); for (const q of all) { const d = Items.part(q.key); if (!d || d.group !== g.id) continue; const o = seen.get(q.key); if (!o) seen.set(q.key, { q, d, n: 1 }); else { o.n++; if (on && q.id === on.id) o.q = q; } } return { g, on, l: [...seen.values()].sort((a, b) => b.d.k - a.d.k || b.q.v - a.q.v) }; }).filter(o => o.l.length);
    if (!gs.length) return `<p class="lead">${EMPTY[tab]}</p><button data-show="bagshop">Open the case shop</button>`; setTimeout(develop);
    return `<p class="fine">${HELP[tab]}</p>` + gs.map(({ g, on, l }) => `${tab === 'clothes' ? `<h3>${esc(g.name)}</h3>` : ''}<ul>${l.map(({ q, d, n }) => { const mine = !!on && on.id === q.id, u = pics.get(q.key), s = skinOf(q.key); return `<li style="--c:${RAR[d.k][1]}"><button data-show="wear" data-id="${esc(q.id)}" aria-pressed="${mine}">${s >= 0 ? `<img alt="" src="${iconURL(s)}">` : u ? `<img class="photo" alt="" src="${u}">` : `<i class="photo" data-shot="${esc(q.key)}"></i>`}<b>${esc(d.name)}</b><span>${usd(q.v)}</span><small>${mine ? NOW[tab] : s >= 0 ? rareOf(SKINS[s]) : Items.RARE[d.k]}${n > 1 ? `, you have ${n}` : ''}</small></button></li>`; }).join('')}</ul>`).join('');
  }
  function bagHTML(wide, st) {
    const skins = () => bag.length ? `<p class="fine">Tap a skin to hold it, or gloves to wear them. ${wide && slot < 0 ? 'All ten stands on the plaza are taken. You get one when somebody leaves.' : `Your stand holds ${ON_STAND}.`}</p><ul>${bag.slice(0, 200).map(d => skinCard(d, st)).join('')}</ul>` : '<p class="lead">You have no skins yet. Win a round in a match and everything in the pot is yours to show here.</p>';
    return `<section id="showbag" class="${big ? 'full' : ''}" aria-label="My skins"><header><h2>My skins</h2><button data-show="big" aria-pressed="${big}">${big ? 'Small view' : 'Big view'}</button>${big ? '<button data-show="bag" data-id="close">Close</button>' : ''}</header><div class="seg" role="group" aria-label="Kind">${TABS.map(([id, n]) => `<button data-show="tab" data-id="${id}" aria-pressed="${id === tab}">${n}</button>`).join('')}</div>${tab === 'skins' ? skins() : itemsHTML(Inventory.all())}</section>`;
  }
  /* pictures of items are taken one at a time after the panel is up, because a full wardrobe takes a while */
  let developing = 0;
  function develop() {
    if (developing) return; const e = root.querySelector('#showbag [data-shot]'); if (!e) return; const key = e.dataset.shot, u = Items.icon(key); delete e.dataset.shot;
    if (u) { pics.set(key, u); const m = document.createElement('img'); m.className = 'photo'; m.alt = ''; m.src = u; e.replaceWith(m); } developing = setTimeout(() => { developing = 0; develop(); }, 16);
  }
  function wear(id) { const q = Inventory.all().find(q => q.id === id), d = q && Items.part(q.key); if (!d) return draw(true); const o = Items.active(d.group); Items.use(d.group, o && o.id === id ? null : id); draw(true); }
  Items.on(() => { if (open) draw(true); }); /* also when it was changed in the menu, the garage or another tab */
  const bagTop = () => { const e = $('showbag'); if (e) e.scrollTop = 0; };

  function draw(force) {
    if (!on) return; if (pressed && performance.now() - pressed < 1500) { owed = owed || !!force; return; } pressed = 0; owed = false; const off = !!room && !room.connected(); down = off ? down || performance.now() : 0; $('wait').hidden = !(down && performance.now() - down > 1500); if (!$('wait').hidden) $('wait').textContent = 'Connection lost. Reconnecting...';
    const s = [code, people.size, info() && info().n, open, flex, touch, !!joining, me.hd && me.hd.id, Hub._.live.thing && Hub.text(Hub._.live.thing.label), Hub.mode && Hub.mode.hud && Hub.mode.hud(), Hub._.buttons.map(b => (!b.show || b.show()) && Hub.text(b.label))].join(); if (!force && s === sig) return; sig = s; $('panel').hidden = $('hud').hidden = $('quit').hidden = true; document.body.dataset.ph = 'show'; root.hidden = false;
    const old = $('showbag'), top = old ? old.scrollTop : 0, act = root.contains(document.activeElement) && document.activeElement.dataset, focus = act && [act.show, act.id], wide = isOpen(), n = wide && info() ? Math.max(info().n, people.size + 1) : people.size + 1, st = shown().map(d => d.id), M = Hub.mode, H = Hub._.live.sheet, U = Hub._.live.thing, oldS = $('hubsheet'), topS = oldS ? oldS.scrollTop : 0;
    root.innerHTML = `<div class="showtop"><p>${wide ? '<span class="open">Public hub</span>' : code ? `Hub <span class="code">${esc(code)}</span>` : 'Central hub'}<span>${joining ? 'Connecting...' : wide ? n.toLocaleString('en-US') + ' here' : code ? n + ' of ' + STANDS.length + ' here' : 'Only you'}</span></p>${M ? '' : `<button data-show="map">Map</button>${code ? '<button data-show="copy" aria-label="Copy invite link"><span class="long">Copy invite link</span><span class="short">Invite</span></button>' : ''}<button data-show="leave">Leave</button>`}</div>
    ${H ? `<section id="hubsheet" class="hubsheet" aria-label="${esc(H.title)}"><header><h2>${esc(H.title)}</h2><button data-show="shut">Close</button></header>${Hub.text(H.html) || ''}</section>` : ''}${M && M.hud ? `<div class="hubhud">${M.hud()}</div>` : ''}
    ${open && !M ? bagHTML(wide, st) : ''}
    ${M ? `<div class="showacts">${(M.buttons || []).map(b => `<button data-hold="${esc(b.id)}" class="${b.big === false ? '' : 'big'}">${esc(Hub.text(b.label))}</button>`).join('')}${M.noExit ? '' : `<button data-show="exit">${esc(M.exit || 'Leave')}${touch || Look.desk() || M.exitKey === false ? '' : ' (E)'}</button>`}</div>` : `<div class="showacts">${U ? `<button class="big" data-show="use">${esc(Hub.text(U.label))}${touch ? '' : ' (E)'}</button>` : ''}${Hub._.buttons.filter(b => b.label && (!b.show || b.show())).map(b => `<button data-show="extra" data-id="${esc(b.id)}">${esc(Hub.text(b.label))}</button>`).join('')}${touch ? '<button data-show="jump">Jump</button>' : ''}<button data-show="bagshop" aria-label="Case shop"><span class="long">Case shop</span><span class="short">Shop</span></button><button data-show="bag" aria-expanded="${open}">${open ? 'Close' : 'My skins'}</button><button class="big" data-show="flex" aria-pressed="${!!flex}">${flex ? 'Put it down' : 'Show off'}</button></div>${touch ? '' : '<p class="showkeys">WASD to walk, Shift to run, ' + Look.hint() + ', click or J to shoot, C for ' + (Settings.get('first') ? 'third' : 'first') + ' person, F to inspect, right click to show off, M for the map, Esc for the menu</p>'}`}`; if ($('hubsheet')) $('hubsheet').scrollTop = topS;
    if ($('showbag')) $('showbag').scrollTop = top; if (focus) { const e = [...root.querySelectorAll('button')].find(b => b.dataset.show === focus[0] && b.dataset.id === focus[1]); if (e) e.focus(); }
  }
  /* who the map can take you to: everyone in a hub of friends, and only your friends in the public one */
  const pals = () => info() ? info().who.filter(q => window.Friends && Friends.state.my.l.some(f => f.ok && f.id === q[5])).map(q => ({ id: q[0], n: texts(q[1]), x: +q[3] || 0, z: +q[4] || 0 })) : [...people.values()];
  /* the map (nav.js) with everyone on it, not only the closest */
  function map() {
    if (Hub._.live.sheet && Hub._.live.sheet.map) return Hub.sheet(null); if (info()) room.who();
    Nav.open({ all: () => info() ? info().who.map(q => ({ id: q[0], n: texts(q[1]), c: COLORS[colour(q[2])][1], x: +q[3] || 0, z: +q[4] || 0 })) : [...people.values()].map(a => ({ id: a.id, n: a.n, c: COLORS[a.c][1], x: a.x, z: a.z })), pals,
      stand: () => { const b = STANDS[slot]; return b ? at(b, 0, 5) : null; },
      jump(id) { if (id === '*') { Hub.release(); sit(slot < 0 ? 0 : slot); } else if (id[0] === '@') { const a = pals().find(q => q.id === id.slice(1)); if (a) { Hub.release(); beside(a.x, a.z); } } else Hub.go(id === 'plaza' ? '' : id); push(true); } });
    Hub._.live.sheet.map = 1; if (info()) { const r = room, was = r.hub.whoAt, t = setInterval(() => { if (room !== r || !Hub._.live.sheet || !Hub._.live.sheet.map) return clearInterval(t); if (r.hub && r.hub.whoAt !== was) { clearInterval(t); draw(true); } }, 100); }
  }
  root.addEventListener('click', e => { const b = e.target.closest('[data-hub]'); if (!b || !on) return; const S = Hub._.live.sheet, M = Hub.mode; if (S && b.closest('#hubsheet')) { if (S.click) S.click(b.dataset.hub, b); } else if (M && M.click) M.click(b.dataset.hub, b); if (on) draw(true); });
  /* a mode's own buttons can be held down */
  const holdBtn = (id, v) => { const M = Hub.mode; if (!M) return; Hub.held[id] = v; const b = (M.buttons || []).find(q => q.id === id); if (b && b.press && v) b.press(); };
  root.addEventListener('pointerdown', e => { const b = e.target.closest('[data-hold]'); if (!b) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } holdBtn(b.dataset.hold, true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(n, e => { const b = e.target.closest && e.target.closest('[data-hold]'); if (b && Hub.held[b.dataset.hold]) holdBtn(b.dataset.hold, false); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-show]'); if (!b) return; const d = b.dataset; if (d.show === 'go') return go(window.OPEN_HUB); if (d.show === 'private') return go(); if (!on) return;
    if (d.show === 'leave') out(); else if (d.show === 'use') Hub.use(); else if (d.show === 'exit') Hub.release(); else if (d.show === 'shut') Hub.sheet(null); else if (d.show === 'map') map(); else if (d.show === 'extra') Hub._.press(d.id); else if (d.show === 'bag') { open = !open; if (open) { drop0(); readBag(); } draw(true); } else if (d.show === 'tab') { tab = d.id; bagTop(); draw(true); } else if (d.show === 'big') { big = !big; bagTop(); draw(true); } else if (d.show === 'wear') wear(d.id); else if (d.show === 'bagshop') { open = false; drop0(); draw(true); Shop.show(); } else if (d.show === 'flex') showOff(); else if (d.show === 'jump') jump = 1; else if (d.show === 'hold') hold(d.id); else if (d.show === 'pick') togglePick(d.id);
    else if (d.show === 'copy') { const u = PAGE + (isOpen() ? '#hub' : '#room-' + code), no = () => toast('Copy this link: ' + u); try { navigator.clipboard.writeText((isOpen() ? 'Come find me in the Crate Clash hub: ' : 'Come see my skins in Crate Clash, lobby ' + code + ': ') + u).then(() => toast('Invite link copied'), no); } catch { no(); } }
    if (d.show === 'flex' || d.show === 'jump') b.blur();
  });
  addEventListener('keydown', e => {
    if (!on || document.querySelector('dialog[open]') || /INPUT|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; const M = Hub.mode; if (e.code === 'Escape' && Hub._.live.sheet) return Hub.sheet(null); if ((DIR[e.code] || MOVES.test(e.code) || M && (M.buttons || []).some(b => b.key === e.code)) && busy()) return; if (M) { if (e.code === 'Escape') { if (!M.noExit) Hub.release(); return; } if (M.nav && e.code === 'KeyM') { if (!e.repeat) map(); return; } if (/BUTTON/.test(e.target.tagName) && /Space|Enter/.test(e.code)) return; const b = (M.buttons || []).find(q => q.key === e.code); if (b) { e.preventDefault(); if (!e.repeat) holdBtn(b.id, true); keys[e.code] = 1; return; } if (M.key && M.key(e.code, true, e)) { e.preventDefault(); return; } if (e.code === 'KeyE' && !M.noExit && !Look.desk()) { if (!e.repeat) Hub.release(); return; } /* Escape is the menu */ if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); keys[e.code] = 1; return; }
    if (e.code === 'Escape' && open) { open = false; draw(true); return; } if (open && big) return; /* the hub is out of sight, so nobody walks blind */
    if (/BUTTON/.test(e.target.tagName) && /Space|Enter/.test(e.code)) return; if (DIR[e.code] || /^(Space|KeyZ|KeyX|ShiftLeft|ShiftRight)$/.test(e.code)) { e.preventDefault(); if (e.code === 'Space') { keys.Space = 1; if (!e.repeat) jump = 1; } else keys[e.code] = 1; } else if (e.code === 'KeyE' && !e.repeat) Hub.use(); else if (e.code === 'KeyM' && !e.repeat) map(); else if (!e.repeat) Hub._.press(e.code);
  });
  addEventListener('keyup', e => { keys[e.code] = 0; const M = on && Hub.mode; if (M) { const b = (M.buttons || []).find(q => q.key === e.code); if (b) holdBtn(b.id, false); else if (M.key) M.key(e.code, false, e); } }, true); addEventListener('blur', drop0); document.addEventListener('visibilitychange', drop0);
  pad.addEventListener('pointerdown', e => { if (!on) return; e.preventDefault(); if (e.pointerType === 'mouse' && e.button === 2 && !Hub.mode) { if (!busy()) showOff(); return; } if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); try { pad.setPointerCapture(e.pointerId); } catch { } if (Hub.mode && Hub.mode.pointer && Hub.mode.pointer('down', e)) return; const stick = e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 && !joy; if (stick) joy = [e.clientX, e.clientY]; ptr.set(e.pointerId, stick ? 0 : [e.clientX, e.clientY]); });
  pad.addEventListener('pointermove', e => {
    if (on && Hub.mode && Hub.mode.pointer && Hub.mode.pointer('move', e)) return; if (!on || !ptr.has(e.pointerId)) return; const q = ptr.get(e.pointerId); if (q) { const k = Settings.look(e.pointerType !== 'mouse'); view.yaw -= (e.clientX - q[0]) * .0065 * k; view.pitch = clamp(view.pitch + (e.clientY - q[1]) * .004 * k * Settings.up, ...view.range); q[0] = e.clientX; q[1] = e.clientY; dragged = performance.now(); return; }
    let x = (e.clientX - joy[0]) / 48, y = (e.clientY - joy[1]) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } jx = x; jz = y;
  });
  for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (on && Hub.mode && Hub.mode.pointer) Hub.mode.pointer('up', e); if (ptr.get(e.pointerId) === 0) { joy = null; jx = jz = 0; } ptr.delete(e.pointerId); });

  Hub.button({ id: 'view', label: () => Settings.get('first') ? '3rd person' : '1st person', key: 'KeyC', press() { Settings.set('first', !Settings.get('first')); if (flex) showOff(); } });

  /* reloaded in a lobby: go back in once the rooms are ready */
  let back = ''; try { back = sessionStorage.ccShow || ''; } catch { } if (!back && window.OPEN_HUB && /^#hub$/i.test(location.hash)) { back = OPEN; history.replaceState(null, '', location.pathname + location.search); } /* a link straight into the public hub */
  if (/^[A-Z]{4}$/.test(back)) { const t = setInterval(() => { if (netState === 'wait') return; clearInterval(t); if (netState === 'on' && !G.g && !G.joining && !on) go(back); }, 100); setTimeout(() => clearInterval(t), 8000); }
  /* skins came or went while the lobby was open, as in a trade */
  function refresh() { if (!on) return; readBag(); me.dk = shown(); if (!(Hub.mode && Hub.mode.eyes) && (!me.hd || !bag.some(d => d.id === me.hd.id))) held = me.hd = me.hd ? inHand() : null; push(true); draw(true); }
  return { onLeave: Hub.onLeave, map, adopt, go, find, hide, hides, unhide, get hidden() { return [...new Set(hidden.values())]; }, get open() { return on && isOpen(); }, paint, refresh, ui: draw, leave: out, get on() { return on; }, get state() { return { code, room, slot, me, people, bag }; } };
})();

/* while the lobby is open it draws and handles the screen in place of the menus */
render = (menu => ms => { if (!Show.on) return menu(ms); cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, Gfx.w, Gfx.h); Show.paint(ms); })(render);
ui = (menu => force => Show.on ? Show.ui(force) : menu(force))(ui);
