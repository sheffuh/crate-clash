/* Skin lobby: a hall people walk around in, with a stand for each person's skins and one skin in their hand.
   Load last. It shares room codes and invite links with matches: a room is a lobby when its people carry `w` in their presence.
   There is no host. Each person's presence holds their stand number `s`, position `m`, the skin in hand `hd`, whether they
   are showing it off `fx`, and the skins on their stand `dk`. A skin travels as [type/name, rarity, wear, value]. */
'use strict';
const Show = window.Show = (() => {
  const HX = 14, HZ = 10.5, STAGE = 2.7, STAGE_H = .34, ON_STAND = 7, SPEED = 5.6;
  /* a stand per person. rot turns its local +z into the room */
  const STANDS = [[0, -HZ, 0], [-9, -HZ, 0], [9, -HZ, 0], [-HX, -4, Math.PI / 2], [HX, -4, -Math.PI / 2], [-HX, 4, Math.PI / 2], [HX, 4, -Math.PI / 2], [0, HZ, Math.PI], [-9, HZ, Math.PI], [9, HZ, Math.PI]].map(([x, z, rot]) => ({ x, z, rot, s: Math.sin(rot), c: Math.cos(rot) }));
  const at = (b, x, z) => [b.x + x * b.c + z * b.s, b.z - x * b.s + z * b.c];
  const WALL = [-1, 0, 1].flatMap(c => [[c * 1.62, 2.62], [c * 1.62, 1.42]]), HERO = [0, 1.62, 2.1]; /* where the skins go, in the stand's own space */
  const people = new Map(); let on = false, room = null, code = '', joining = 0, slot = -1, me = null, bag = [], held = null, flex = 0, open = false, down = 0;
  let yaw = 0, pitch = .3, dragged = -9, last = 0, sent = '', sentAt = 0, sig = '', joy = null, jx = 0, jz = 0, jump = 0; const keys = {}, ptr = new Map();

  /* ---------- skins ---------- */
  let index = null; const skinOf = key => { if (!index) index = new Map(SKINS.map((s, i) => [s[0] + '/' + s[1], i])); return index.has(key) ? index.get(key) : -1; };
  const item = q => { if (!Array.isArray(q)) return null; const s = skinOf(q[0]); return s < 0 ? null : { key: q[0], s, k: clamp((Number.isInteger(SKINS[s][6]) ? SKINS[s][6] : q[1]) | 0, 0, RAR.length - 1), w: clamp(q[2] | 0, 0, WEAR.length - 1), v: clamp(+q[3] || 0, 0, 1e7) }; };
  const pack = d => d ? [d.key, d.k, d.w, d.v] : 0;
  let picks = null; try { picks = JSON.parse(localStorage.ccStand || 'null'); } catch { } if (!Array.isArray(picks)) picks = null; /* ids chosen for the stand; null means the most valuable ones */
  function readBag() {
    let l = []; try { l = typeof Inventory !== 'undefined' ? Inventory.all() : []; } catch (e) { console.error(e); }
    bag = l.map(d => { const q = item([d.key, d.k, d.w, d.v]); return q && Object.assign(q, { id: String(d.id) }); }).filter(Boolean).sort((a, b) => b.v - a.v);
  }
  function shown() { const l = picks && bag.filter(d => picks.includes(d.id)); return (l && l.length ? l : bag).slice(0, ON_STAND); }
  function togglePick(id) {
    const now = shown().map(d => d.id), has = now.includes(id); if (!has && now.length >= ON_STAND) return toast('Your stand holds ' + ON_STAND + ' skins. Take one off first.'); if (has && now.length === 1) return toast('Keep at least one skin on your stand');
    picks = has ? now.filter(x => x !== id) : [...now, id]; try { localStorage.ccStand = JSON.stringify(picks); } catch { } me.dk = shown(); push(); draw(true);
  }

  /* ---------- coming and going ---------- */
  const keep = c => { try { c ? sessionStorage.ccShow = c : delete sessionStorage.ccShow; } catch { } };
  function begin() {
    if (G.g || G.room || G.joining) leave(); G.pend = ''; on = true; readBag(); held = shown()[0] || null; flex = 0; open = false; down = 0; slot = -1; sent = sig = ''; people.clear(); drop0();
    me = { n: myName(), c: Me.c, h: Me.h, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ang: 0, on: true, dk: shown(), hd: held, fx: 0, s: 0 }; Gfx.cam.dim = 1;
  }
  const drop0 = () => { for (const k in keys) keys[k] = 0; ptr.clear(); joy = null; jx = jz = jump = 0; };
  /* start at your own stand, looking at it */
  function sit(k) { slot = me.s = k; const b = STANDS[k];[me.x, me.z] = at(b, 2.4, 5); me.ang = yaw = Math.atan2(b.x - me.x, b.z - me.z); me.y = me.vy = 0; pitch = .3; }
  async function go(c) {
    const fresh = !c; begin(); sit(0); draw(true); if (netState !== 'on') return toast('Not connected, so only you are here');
    if (!c) { c = ''; while (c.length < 4) c += 'BCDFGHJKLMNPQRSTVWXZ'[Math.random() * 20 | 0]; }
    const tk = joining = {}; try { const r = await Lobby.join('clash-' + c.toLowerCase()); if (joining !== tk) { r.leave().catch(() => { }); return; } joining = 0; attach(r, c, !fresh); } catch { if (joining === tk) { joining = 0; keep(''); toast('Could not open the lobby to friends. Only you are here.'); draw(true); } }
  }
  /* main.js calls this while joining a code: true when that room turns out to be a lobby */
  function adopt(r, c) {
    if (!r.peers().some(p => !p.sameTab && p.presence.w)) return false;
    G.room = null; G.joining = 0; G.code = ''; r.presence({ j: null, u: null }).catch(() => { }); begin(); attach(r, c); return true;
  }
  function attach(r, c) {
    room = r; code = c; sent = ''; r.onPeers(() => { if (room === r) peers(); }, () => { if (room === r) lost(r); }); peers(true);
    const k = free(); if (k < 0) return out('That lobby is full. It holds ' + STANDS.length + ' people.'); if (k !== slot) sit(k); keep(c); push(true); draw(true);
  }
  async function lost(r) {
    for (const ms of [500, 1500, 4000, 8000]) { await new Promise(f => setTimeout(f, ms)); if (room !== r || !on) return; try { const q = await Lobby.join('clash-' + code.toLowerCase()); if (room !== r || !on) { q.leave().catch(() => { }); return; } attach(q, code); return; } catch { } }
    room = null; code = ''; keep(''); people.clear(); toast('The connection to the lobby ended. Only you are here.'); draw(true);
  }
  function out(m) { const r = room; on = false; room = null; code = ''; joining = 0; open = false; keep(''); people.clear(); drop0(); if (r) r.leave().catch(() => { }); Bits.l = []; $('wait').hidden = true; root.hidden = true; say(m || ''); ui(true); }
  const free = () => STANDS.findIndex((_, i) => ![...people.values()].some(p => p.s === i));

  /* ---------- everyone else ---------- */
  function peers(first) {
    const here = new Set(), num = v => Number.isFinite(+v) ? +v : 0; let mine = '';
    for (const p of room.peers()) {
      if (p.sameTab) { mine = p.peer; continue; } const q = p.presence; if (!q.w || !Number.isInteger(q.s) || !STANDS[q.s]) continue; here.add(p.peer);
      let a = people.get(p.peer); const isNew = !a; if (isNew) people.set(p.peer, a = { x: 0, y: 0, z: 0, ang: 0 });
      a.n = String(q.n || 'Player').slice(0, 14); a.c = colour(q.c); a.h = clamp(q.h | 0, 0, 6); a.s = q.s;
      if (q.m !== a.raw && Array.isArray(q.m)) { a.raw = q.m; const v = q.m.slice(0, 7).map(num); while (v.length < 7) v.push(0); v[0] = clamp(v[0], -HX, HX); v[1] = clamp(v[1], 0, 4); v[2] = clamp(v[2], -HZ, HZ); a.net = v; a.t = performance.now(); if (isNew) [a.x, a.y, a.z, a.ang] = v; }
      if (q.dk !== a.dkRaw) { a.dkRaw = q.dk; a.dk = Array.isArray(q.dk) ? q.dk.slice(0, ON_STAND).map(item).filter(Boolean) : []; } a.dk = a.dk || [];
      if (q.hd !== a.hdRaw) { a.hdRaw = q.hd; a.hd = item(q.hd); } const fx = q.fx ? 1 : 0; if (fx && !a.fx && !isNew) cheer(a); a.fx = fx; if (isNew && !first) toast(a.n + ' joined');
    }
    for (const [k, a] of people) if (!here.has(k)) { people.delete(k); toast(a.n + ' left'); }
    /* two people who took the same stand at once: the earlier id keeps it */
    if (slot >= 0 && mine && !first) for (const [k, a] of people) if (a.s === slot && k < mine) { const f = free(); if (f < 0) return out('That lobby is full. It holds ' + STANDS.length + ' people.'); sit(f); push(true); break; }
  }
  /* send what changed, at most about twelve times a second */
  function push(force) {
    if (!room || slot < 0) return; const t = performance.now(); if (!force && t - sentAt < 80) return;
    const o = { w: 1, s: slot, n: me.n, c: me.c, h: me.h, m: [me.x, me.y, me.z, me.ang, me.vx, me.vz, me.on ? 1 : 0].map(r2), hd: pack(me.hd), fx: me.fx, dk: me.dk.map(pack) }, s = JSON.stringify(o);
    if (s === sent) return; sent = s; sentAt = t; room.presence(o).catch(() => { sent = ''; });
  }
  function cheer(a) { const k = a.hd ? a.hd.k : 0; Snd.land(k); if (a.hd) Bits.burst(a.x, a.y + 2.8, a.z, 12 + k * 12, [RAR[k][1], '#ffffff', SUN], 6); }
  function showOff() { flex = me.fx = flex ? 0 : 1; if (flex) { cheer(me); buzz(40); } push(true); draw(true); }
  function hold(id) { const d = bag.find(q => q.id === id); if (!d) return; held = me.hd = me.hd && me.hd.id === id ? null : d; push(true); draw(true); }

  /* ---------- walking ---------- */
  const ground = (x, z) => Math.hypot(x, z) < STAGE ? STAGE_H : 0, diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  function walkAbout(dt) {
    let x = jx, z = jz; for (const k in DIR) if (keys[k]) { x += DIR[k][0]; z += DIR[k][1]; } if (keys.KeyQ) { yaw += dt * 2.2; } if (keys.KeyE) { yaw -= dt * 2.2; }
    const l = Math.hypot(x, z), k = l > 1 ? 1 / l : 1, fx = Math.sin(yaw), fz = Math.cos(yaw), tx = (-fz * x - fx * z) * k * SPEED, tz = (fx * x - fz * z) * k * SPEED, f = Math.min(1, dt * (me.on ? 12 : 5));
    me.vx += (tx - me.vx) * f; me.vz += (tz - me.vz) * f; if (l < .05 && Math.hypot(me.vx, me.vz) < .05) me.vx = me.vz = 0;
    if (l > .15) { me.ang += diff(Math.atan2(tx, tz), me.ang) * Math.min(1, dt * 12); if (performance.now() - dragged > 1200) { const d = diff(me.ang, yaw); yaw += Math.sin(d) * dt * 1.1; } }
    if (jump && me.on) { me.vy = 8.4; me.on = false; Snd.jump(); } jump = 0;
    me.x = clamp(me.x + me.vx * dt, -HX + .8, HX - .8); me.z = clamp(me.z + me.vz * dt, -HZ + .8, HZ - .8); me.vy -= 24 * dt; me.y += me.vy * dt; const g = ground(me.x, me.z); if (me.y <= g || me.on && me.y < g + .4) { me.y = g; me.vy = 0; me.on = true; } else me.on = false;
    const push = (cx, cz, r) => { const dx = me.x - cx, dz = me.z - cz, d = Math.hypot(dx, dz); if (d < r && d > .001) { me.x = cx + dx / d * r; me.z = cz + dz / d * r; } };
    for (const b of STANDS) push(...at(b, HERO[0], HERO[2]), 1.3); for (const a of people.values()) if (Math.abs(a.y - me.y) < 1) push(a.x, a.z, .9);
  }
  function follow(a, dt) { if (!a.net) return; const v = a.net, e = Math.min(.25, (performance.now() - a.t) / 1000), k = Math.min(1, dt * 12); a.x += (v[0] + v[4] * e - a.x) * k; a.y += (v[1] - a.y) * k; a.z += (v[2] + v[5] * e - a.z) * k; a.ang += diff(v[3], a.ang) * k; a.vx = v[4]; a.vz = v[5]; a.on = !!v[6]; }

  /* ---------- drawing ---------- */
  const gun = (d, x, y, z, s, ry, em) => { const k = SKINS[d.s]; drawGun3D(k[0], k[2], k[3], x, y, z, s, ry, 0, em); };
  const seen = b => (Gfx.cam.eye[0] - b.x) * b.s + (Gfx.cam.eye[2] - b.z) * b.c > .5; /* a wall between the camera and the hall is left out */
  function aim() {
    const dist = tallView() ? 7.4 : 6.6, c = Math.cos(pitch) * dist, x = me.x, z = me.z; Object.assign(Gfx.cam, { eye: [x - Math.sin(yaw) * c, me.y + 1.7 + Math.sin(pitch) * dist, z - Math.cos(yaw) * c], at: [x + Math.sin(yaw) * 1.5, me.y + 1.7, z + Math.cos(yaw) * 1.5], need: 2.6, base: .92, ox: 0, oy: 0, top: '#39424e', bot: '#3c434d', rays: 0, dim: 1, sun: [.2, .9, .26] }); Gfx.setCam();
  }
  function hall(tm) {
    const D = Gfx.draw; D('box', T(0, -.5, 0, HX * 2 + .8, 1, HZ * 2 + .8), '#2b2f35'); for (let i = -3; i <= 3; i++) D('box', T(i * 4, .003, 0, .04, .01, HZ * 2), '#1f2227'); for (let i = -2; i <= 2; i++) D('box', T(0, .003, i * 4, HX * 2, .01, .04), '#1f2227');
    for (const [x, z, w, rot] of [[0, -HZ, HX * 2, 0], [0, HZ, HX * 2, Math.PI], [-HX, 0, HZ * 2, Math.PI / 2], [HX, 0, HZ * 2, -Math.PI / 2]]) { const s = Math.sin(rot), c = Math.cos(rot); if (!seen({ x, z, s, c })) continue; D('box', T(x - s * .2, 2.6, z - c * .2, w + .8, 5.2, .4, rot), '#343b44', .25); D('box', T(x + s * .02, .12, z + c * .02, w, .24, .1, rot), '#3a3e45'); D('box', T(x + s * .03, 4.7, z + c * .03, w, .07, .08, rot), '#d98a1f', .7); }
    for (const [x, z, q] of [[-HX + 1, -HZ + 1, '#5d6844'], [HX - 1, -HZ + 1, '#34546f'], [-HX + 1, HZ - 1, '#74262a'], [HX - 1, HZ - 1, '#544931']]) { crateFar(x, 0, z, q, 1); crateFar(x, .97, z, q, .9); }
    D('cyl', T(0, STAGE_H / 2, 0, STAGE * 2, STAGE_H, STAGE * 2), '#3a3e45'); D('ring', T(0, STAGE_H - .02, 0, STAGE * 2.05, .5, STAGE * 2.05), SUN, .2); D('cyl', T(0, STAGE_H + .005, 0, STAGE * 1.2, .02, STAGE * 1.2), '#4a5058');
    if (Math.hypot(Gfx.cam.eye[0], Gfx.cam.eye[2]) > 3) Gfx.glow('beam', T(0, 3.6, 0, 4.4, 6.6, 4.4), '#ffe2b0', .045);
  }
  function stand1(b, a, tm) {
    if (!seen(b)) return; const D = Gfx.draw, P = (m, x, y, z, w, h, d, col, em) => { const [X, Z] = at(b, x, z); D(m, T(X, y, Z, w, h, d, b.rot), col, em); }, tint = a ? COLORS[a.c][1] : '#3a3e45';
    P('box', 0, 2.05, .12, 5.2, 3, .16, '#3a4149', .3); P('box', 0, 3.62, .16, 5.2, .16, .26, tint, a ? .45 : 0); for (const s of [-1, 1]) P('box', s * 2.62, 2.05, .16, .08, 3.3, .24, '#4a5058');
    P('cyl', HERO[0], .35, HERO[2], 1.7, .7, 1.7, '#22262b'); P('cyl', HERO[0], .74, HERO[2], 1.8, .1, 1.8, tint, a ? .25 : 0); if (!a) return;
    const near = Math.hypot(Gfx.cam.eye[0] - b.x, Gfx.cam.eye[2] - b.z) < 19;
    a.dk.forEach((d, i) => {
      const col = RAR[d.k][1]; if (!i) { const [X, Z] = at(b, HERO[0], HERO[2]); gun(d, X, HERO[1] + Math.sin(tm * 1.4 + b.x) * .05, Z, .62, tm * .8 + b.x, .9); Gfx.glow('beam', T(X, 1.95, Z, 1.6, 2.3, 1.6), col, .05 + .03 * d.k); return; }
      const [x, y] = WALL[i - 1]; P('box', x, y, .21, 1.5, 1, .04, '#59636d', .4); P('box', x, y - .47, .24, 1.5, .06, .05, col, .8); if (near) { const [X, Z] = at(b, x - .02, .42); gun(d, X, y + .04, Z, .37, b.rot, 1.3); }
    });
  }
  function person(a, tm, seed) {
    if (a !== me && Math.hypot(a.x - Gfx.cam.eye[0], a.z - Gfx.cam.eye[2]) < 1.8) return; /* right in front of the camera */ const run = Math.min(1, Math.hypot(a.vx || 0, a.vz || 0) / 5); drawChar(a.x, a.y, a.z, a.ang, a.c, a.h, tm + seed, { run: a.on ? run : 0, air: !a.on || a.fx }, .92); if (!a.hd) return; const s = Math.sin(a.ang), c = Math.cos(a.ang);
    if (a.fx) { gun(a.hd, a.x, a.y + 2.75 + Math.sin(tm * 3) * .06, a.z, .72, tm * 1.7, .8); Gfx.glow('beam', T(a.x, a.y + 2.4, a.z, 1.7, 4.4, 1.7), RAR[a.hd.k][1], .06 + .035 * a.hd.k); }
    else gun(a.hd, a.x - c * .66 + s * .35, a.y + .62, a.z + s * .66 + c * .35, .46, a.ang - Math.PI / 2, .2);
  }
  const say2 = (s, x, y, z, size, col, w = 0) => { const p = Gfx.project(x, y, z); if (p[2] > .5) w ? fitTxt(cx, s, p[0], p[1], size, w, col, 1) : txt(cx, s, p[0], p[1], size, col, 1); return p; };
  function words(all) {
    const small = Gfx.w < 700, fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (const a of all) {
      const b = STANDS[a.s]; if (!b || !seen(b)) continue; const far = Math.hypot(b.x - me.x, b.z - me.z), [X, Z] = at(b, 0, .3), sum = a.dk.reduce((s, d) => s + d.v, 0);
      if (far < 15) say2(a === me ? 'Your stand' + (sum ? ', ' + usd(sum) : '') : a.n + (sum ? ', ' + usd(sum) : ''), X, 4.02, Z, small ? 14 : 18, a === me ? UI.go : INK); if (!a.dk.length && far < 9) say2(a === me ? 'Skins you win go here' : 'No skins yet', X, 2.2, Z, 14, UI.soft);
      if (far > 7.5) continue; let best = -1, bd = 9; const px = me.x + fx * 1.2, pz = me.z + fz * 1.2, sp = a.dk.map((d, i) => { const w = i ? WALL[i - 1] : [0, .5], [x, z] = at(b, w[0], i ? .45 : 3), q = Math.hypot(x - px, z - pz) + (i ? 0 : .3) + (i && w[1] < 2 ? .1 : 0); if (q < bd) { bd = q; best = i; } return [x, i ? w[1] - .33 : .5, z]; });
      const ppu = Math.abs(Gfx.project(...sp[0] || [X, 1, Z])[0] - Gfx.project((sp[0] || [X])[0] + b.c, 1, (sp[0] || [0, 0, Z])[2] - b.s)[0]);
      a.dk.forEach((d, i) => { if (i !== best) say2(usd(d.v), ...sp[i], small ? 11 : 13, '#fff', i ? ppu * 1.4 : 0); }); if (best >= 0) { const d = a.dk[best], p = Gfx.project(...sp[best]); if (p[2] > .5) plate(d, p[0], p[1]); }
    }
    for (const a of all) if (a !== me || a.fx) { const y = a.y + (a.fx && a.hd ? 3.75 : 2.35), p = Gfx.project(a.x, y, a.z); if (p[2] < .5) continue; if (a !== me) txt(cx, a.n, p[0], p[1] - (a.fx && a.hd ? 40 : 0), small ? 13 : 15, INK, 1); if (a.fx && a.hd) plate(a.hd, p[0], p[1]); }
  }
  /* name, wear, rarity and price of one skin */
  function plate(d, x, y) {
    const a = SKINS[d.s][1], b = WEAR[d.w][0] + ' ' + RAR[d.k][0].toLowerCase(), v = usd(d.v); cx.font = `700 18px ${UI.font}`; const w = Math.max(cx.measureText(a + '   ' + v).width, 110) + 26; x = clamp(x, w / 2 + 6, Gfx.w - w / 2 - 6);
    card(cx, x - w / 2, y - 22, w, 44, '#1c2124'); cx.fillStyle = RAR[d.k][1]; cx.fillRect(x - w / 2, y + 19, w, 3); txt(cx, a, x - w / 2 + 10, y - 8, 16, UI.text, 0, 'left'); txt(cx, v, x + w / 2 - 10, y - 8, 16, UI.go, 0, 'right'); txt(cx, b, x - w / 2 + 10, y + 9, 12, UI.soft, 0, 'left');
  }
  function paint(ms) {
    const dt = clamp((ms - last) / 1000, 0, .1), tm = calm.matches ? 1 : ms / 1000; last = ms; for (let q = dt; q > 0; q -= .02) walkAbout(Math.min(q, .02)); for (const a of people.values()) follow(a, dt); push(); aim();
    const all = [...people.values(), me], own = new Map(all.map(a => [a.s, a])); hall(tm); STANDS.forEach((b, i) => stand1(b, own.get(i), tm)); all.forEach((a, i) => person(a, calm.matches ? 1 : ms / 1000, i)); words(all); Bits.draw(); Gfx.flush(tm); Gfx.cam.sun = null;
    if (touch) { const H2 = Gfx.h, j = joy || [84, H2 - 96]; cx.globalAlpha = joy ? .75 : .45; disc(cx, j[0], j[1], 52, INK); disc(cx, j[0] + jx * 34, j[1] + jz * 34, 25, CREAM); cx.globalAlpha = 1; }
  }

  /* ---------- buttons and the skin list ---------- */
  const root = document.createElement('div'); root.id = 'show'; root.hidden = true; document.body.insertBefore(root, $('tools'));
  function draw(force) {
    if (!on) return; const off = !!room && !room.connected(); down = off ? down || performance.now() : 0; $('wait').hidden = !(down && performance.now() - down > 1500); if (!$('wait').hidden) $('wait').textContent = 'Connection lost. Reconnecting...';
    const s = [code, people.size, open, flex, touch, !!joining, me.hd && me.hd.id].join(); if (!force && s === sig) return; sig = s; $('panel').hidden = $('hud').hidden = $('quit').hidden = true; document.body.dataset.ph = 'show'; root.hidden = false;
    const old = $('showbag'), top = old ? old.scrollTop : 0, act = root.contains(document.activeElement) && document.activeElement.dataset, focus = act && [act.show, act.id], n = people.size + 1, st = shown().map(d => d.id);
    root.innerHTML = `<div class="showtop"><p>${code ? `Lobby <span class="code">${esc(code)}</span>` : 'Skin lobby'}<span>${joining ? 'Connecting...' : code ? n + ' of ' + STANDS.length + ' here' : 'Only you'}</span></p>${code ? '<button data-show="copy">Copy invite link</button>' : ''}<button data-show="leave">Leave</button></div>
    ${open ? `<section id="showbag" aria-label="My skins"><h2>My skins</h2>${bag.length ? `<p class="fine">Tap a skin to hold it. Your stand holds ${ON_STAND}.</p><ul>${bag.slice(0, 200).map(d => `<li style="--c:${RAR[d.k][1]}"><button data-show="hold" data-id="${esc(d.id)}" aria-pressed="${!!me.hd && me.hd.id === d.id}"><img alt="" src="${iconURL(d.s)}"><b>${esc(SKINS[d.s][1])}</b><span>${usd(d.v)}</span></button><button data-show="pick" data-id="${esc(d.id)}" aria-pressed="${st.includes(d.id)}">${st.includes(d.id) ? 'On stand' : 'Put on stand'}</button></li>`).join('')}</ul>` : '<p class="lead">You have no skins yet. Win a round in a match and everything in the pot is yours to show here.</p>'}</section>` : ''}
    <div class="showacts">${touch ? '<button data-show="jump">Jump</button>' : ''}<button data-show="bag" aria-expanded="${open}">${open ? 'Close' : 'My skins'}</button><button class="big" data-show="flex" aria-pressed="${!!flex}">${flex ? 'Put it down' : 'Show off'}</button></div>${touch ? '' : '<p class="showkeys">WASD to walk, drag to look, Space to jump, F to show off</p>'}`;
    if ($('showbag')) $('showbag').scrollTop = top; if (focus) { const e = [...root.querySelectorAll('button')].find(b => b.dataset.show === focus[0] && b.dataset.id === focus[1]); if (e) e.focus(); }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-show]'); if (!b) return; const d = b.dataset; if (d.show === 'go') return go(); if (!on) return;
    if (d.show === 'leave') out(); else if (d.show === 'bag') { open = !open; draw(true); } else if (d.show === 'flex') showOff(); else if (d.show === 'jump') jump = 1; else if (d.show === 'hold') hold(d.id); else if (d.show === 'pick') togglePick(d.id);
    else if (d.show === 'copy') { const u = PAGE + '#room-' + code, no = () => toast('Copy this link: ' + u); try { navigator.clipboard.writeText('Come see my skins in Crate Clash, lobby ' + code + ': ' + u).then(() => toast('Invite link copied'), no); } catch { no(); } }
    if (d.show === 'flex' || d.show === 'jump') b.blur();
  });
  addEventListener('keydown', e => {
    if (!on || document.querySelector('dialog[open]') || /INPUT|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Escape' && open) { open = false; draw(true); return; }
    if (/BUTTON/.test(e.target.tagName) && /Space|Enter/.test(e.code)) return; if (DIR[e.code] || /^(Space|KeyQ|KeyE)$/.test(e.code)) { e.preventDefault(); if (e.code === 'Space') { if (!e.repeat) jump = 1; } else keys[e.code] = 1; } else if (e.code === 'KeyF' && !e.repeat) showOff();
  });
  addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', drop0);
  pad.addEventListener('pointerdown', e => { if (!on) return; e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); try { pad.setPointerCapture(e.pointerId); } catch { } const stick = e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 && !joy; if (stick) joy = [e.clientX, e.clientY]; ptr.set(e.pointerId, stick ? 0 : [e.clientX, e.clientY]); });
  pad.addEventListener('pointermove', e => {
    if (!on || !ptr.has(e.pointerId)) return; const q = ptr.get(e.pointerId); if (q) { yaw -= (e.clientX - q[0]) * .0065; pitch = clamp(pitch + (e.clientY - q[1]) * .004, .05, 1.1); q[0] = e.clientX; q[1] = e.clientY; dragged = performance.now(); return; }
    let x = (e.clientX - joy[0]) / 48, y = (e.clientY - joy[1]) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } jx = x; jz = y;
  });
  for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (ptr.get(e.pointerId) === 0) { joy = null; jx = jz = 0; } ptr.delete(e.pointerId); });

  /* reloaded in a lobby: go back in once the rooms are ready */
  let back = ''; try { back = sessionStorage.ccShow || ''; } catch { }
  if (/^[A-Z]{4}$/.test(back)) { const t = setInterval(() => { if (netState === 'wait') return; clearInterval(t); if (netState === 'on' && !G.g && !G.joining && !on) go(back); }, 100); setTimeout(() => clearInterval(t), 8000); }
  /* skins came or went while the lobby was open, as in a trade */
  function refresh() { if (!on) return; readBag(); me.dk = shown(); if (!me.hd || !bag.some(d => d.id === me.hd.id)) held = me.hd = me.hd ? shown()[0] || null : null; push(true); draw(true); }
  return { adopt, go, paint, refresh, ui: draw, leave: out, get on() { return on; }, get state() { return { room, code, slot, me, people, bag }; } };
})();

/* while the lobby is open it draws and handles the screen in place of the menus */
render = (menu => ms => { if (!Show.on) return menu(ms); cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, Gfx.w, Gfx.h); Show.paint(ms); })(render);
ui = (menu => force => Show.on ? Show.ui(force) : menu(force))(ui);
