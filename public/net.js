/* Crate Clash online play on its own website. It offers the same calls as claude.ai's `room` feature, which main.js uses:
   presence(patch), peers(), onPeers(fn), connected(), leave(), and join(name) on the lobby. server.js is the other end. */
'use strict';
(() => {
  window.CRATE_SITE = true;
  const id16 = () => { const a = crypto.getRandomValues(new Uint8Array(16)); return [...a].map(v => 'abcdefghijklmnopqrstuvwxyz012345'[v & 31]).join(''); };
  const me = id16(), key = id16(), all = new Map(), empty = Object.freeze({});
  const row = (peer, presence, sameTab) => Object.freeze({ peer, by: null, isMe: sameTab, sameTab, kind: 'viewer', guest: false, presence: Object.freeze(presence), updatedAt: Date.now() });
  function open(name, o = {}) {
    if (all.has(name)) return all.get(name).ready;
    const others = new Map(), fns = new Set(), errs = new Set(); let ws = null, mine = empty, sent = null, dirty = false, dead = false, up = false, heard = 0, tries = 0, watch = !!o.watch, snap = Object.freeze([row(me, mine, true)]), queued = false, retry = 0, ok, no;
    const ready = new Promise((a, b) => { ok = a; no = b; });
    const fire = () => { snap = Object.freeze([row(me, mine, true), ...others.values()]); if (!queued) { queued = true; setTimeout(() => { queued = false; if (!dead) for (const f of [...fns]) f({ peers: snap, joined: [], left: [], updated: [] }); }, 0); } };
    const end = code => { if (dead) return; dead = true; up = false; stop(); no({ code }); for (const f of [...errs]) f({ code, message: '' }); };
    const stop = () => { clearInterval(send); clearInterval(ping); clearTimeout(retry); all.delete(name); try { ws && ws.close(1000); } catch { } };
    const dial = () => {
      if (dead) return; const s = ws = new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}/room/${name}?id=${me}&key=${key}${watch ? '&watch=1' : ''}`), slow = setTimeout(() => s.close(), 8000);
      s.onmessage = e => {
        if (s !== ws || dead) return; heard = performance.now(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.adm) dispatchEvent(new CustomEvent('crateadmin', { detail: { ...m.adm, room: name } })); /* an admin's order, see admin.js */
        if (m.all) { clearTimeout(slow); up = true; tries = 0; sent = null; dirty = true; others.clear(); for (const k in m.all) others.set(k, row(k, m.all[k], false)); fire(); ok(room); }
        if (m.again) { sent = null; dirty = true; }
        if (m.u) { for (const k in m.u) { const o = m.u[k], old = others.get(k); if (o.x) others.delete(k); else if (o.f) others.set(k, row(k, o.f, false)); else { const n = { ...(old && old.presence), ...o.p }; for (const q in o.p) if (o.p[q] === null) delete n[q]; others.set(k, row(k, n, false)); } } fire(); }
      };
      s.onclose = e => { clearTimeout(slow); if (s !== ws || dead) return; up = false; if (e.code === 4001) return end('limit_reached'); if (e.code === 4005) return end('removed'); if (++tries > 5 && !sent && !others.size && !room.was) return end('upstream_error'); retry = setTimeout(dial, Math.min(1500, 250 * 2 ** tries) + Math.random() * 300); };
    };
    const send = setInterval(() => {
      if (!dirty || !up || ws.readyState !== 1 || ws.bufferedAmount > 65536) return; dirty = false; if (!sent) { sent = mine; room.was = 1; return ws.send(JSON.stringify({ f: mine })); }
      const p = {}; let any = false; for (const k of new Set([...Object.keys(sent), ...Object.keys(mine)])) if (sent[k] !== mine[k] && JSON.stringify(sent[k]) !== JSON.stringify(mine[k])) { p[k] = k in mine ? mine[k] : null; any = true; } sent = mine; if (any) ws.send(JSON.stringify({ p }));
    }, 40);
    /* notice a dead connection that never closed: no answer to two pings */
    const ping = setInterval(() => { if (!up || ws.readyState !== 1) return; const t = performance.now(); if (room.asked && heard < room.asked && t - room.asked > 7000 && t - room.beat < 6000) { up = false; const s = ws; ws = null; s.close(); room.asked = 0; dial(); return; } room.beat = t; if (!room.asked || heard >= room.asked) room.asked = t; ws.send('ping'); }, 4000);
    const room = {
      name, ready, seat() { watch = false; }, /* from watching to playing: say so when connecting again */ presence: async patch => { if (dead) throw { code: 'invalid_argument' }; const n = { ...mine, ...JSON.parse(JSON.stringify(patch)) }; for (const k in n) if (n[k] === null) delete n[k]; if (JSON.stringify(n).length > 8000) throw { code: 'invalid_argument' }; mine = Object.freeze(n); dirty = true; fire(); },
      peers: () => snap, onPeers: (f, x) => { fns.add(f); if (x) errs.add(x); fire(); return () => { fns.delete(f); errs.delete(x); }; },
      connected: () => up, leave: async () => { if (dead) return; dead = true; up = false; stop(); }
    };
    all.set(name, room); dial(); return ready;
  }
  const lobbyPeers = Object.freeze([row('lobby', empty, true)]);
  const lobby = { presence: async () => { }, peers: () => lobbyPeers, onPeers: () => () => { }, connected: () => true, join: open };
  window.claude = { use: async n => n === 'room' && window.WebSocket ? lobby : null };
  addEventListener('pagehide', () => { for (const r of [...all.values()]) r.leave(); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
})();
