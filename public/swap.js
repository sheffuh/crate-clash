/* Crate Clash swaps, this browser's side: moves skins between players for trades and wagers. The other end is /swap.js on the server.
   Load after inventory.js and showroom.js. Both sides agree on exact skins, each browser sets its own aside (Inventory.hold), and
   each closes the deal once when the server says how it ended (Inventory.settle). A reload, a lost connection or a server restart in
   between only delays that: this file asks again how every deal it still holds ended.

   For other screens (a "swap id" names a browser and stays the same after a reload; ids of rooms do not):
     Swap.id, Swap.here() -> [{ id, peer, n }] others in this room, Swap.idOf(peer)
     Swap.start({ to: [ids], kind: 'trade' | 'wager', game, names }) -> promise of a deal id, rejects with { why }
     Swap.answer(d, yes), Swap.offer(d, inventoryIds), Swap.ok(d, on), Swap.cancel(d)
     Swap.finish(d, winnerId or null)   a wager's result. Every player's page calls it; null is a draw and gives all skins back.
                                        The first answer counts, and it is sent again if the connection was down
     Swap.quit(d)                       give up a wager that is being played
     Swap.on(fn) -> stop                fn(deal, was) on every change. deal.ph: ask, offer, hold, play, done. Once done: deal.res
                                        'swap' | 'back' | 'to:<id>', deal.why, and deal.gain, the skins that came in
   trade.js has a ready-made window for choosing skins: Trade.wager(ids, game, names) resolves to the deal when play may begin. */
'use strict';
const Swap = window.Swap = (() => {
  const deals = new Map(), fns = new Set(), asks = new Map(), agreed = new Map(), votes = new Map(), site = !!window.CRATE_SITE && !!window.WebSocket;
  let ws = null, id = '', up = false, tries = 0, next = 0, q = 0, heard = 0, told = null, key = '';
  try { key = localStorage.ccSwapKey || ''; } catch { }
  if (!/^[0-9a-f]{32}$/.test(key)) { key = [...crypto.getRandomValues(new Uint8Array(16))].map(v => v.toString(16).padStart(2, '0')).join(''); try { localStorage.ccSwapKey = key; } catch { } }
  const send = o => { if (!up || ws.readyState !== 1) return false; ws.send(JSON.stringify(o)); return true; };
  const room = () => Show.on ? Show.state.room : G.room;
  const facts = () => ({ holds: Inventory.holds().map(h => ({ d: h.d, kind: h.kind, game: h.game, ps: h.ps, t: h.t })), done: Inventory.closed().map(x => ({ d: x.d, r: x.r })) });
  const slim = i => { const { s, t, src, m, ...o } = i; return o; }, sig = d => JSON.stringify(d.ps.map(p => [p.id, p.items]));

  /* ---------- connection: open while in a room, or while a deal may still need an answer from this browser ---------- */
  /* not while another device may be playing with the same account: it would hear this browser's answers */
  const wanted = () => site && Account.ready && (room() || deals.size || Inventory.holds().length || Inventory.closed().length);
  function dial() {
    const s = ws = new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}/swap`); heard = performance.now();
    s.onopen = () => s.send(JSON.stringify({ t: 'hi', key, ...facts() }));
    s.onmessage = e => { if (s !== ws) return; heard = performance.now(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } hear(m); };
    s.onclose = () => { if (s !== ws) return; ws = null; up = false; next = performance.now() + Math.min(8000, 400 * 2 ** tries++) + Math.random() * 400; for (const [k, a] of asks) { asks.delete(k); a.no({ why: 'away' }); } };
  }
  function tick() {
    const t = performance.now(); if (ws && t - heard > 20000) { const s = ws; s.onclose(); s.close(); }
    if (!ws && t > next && wanted()) dial(); else if (ws && up && !wanted()) { const s = ws; ws = null; up = false; s.close(); }
    const r = room(); if (r && id && told !== r) { told = r; r.presence({ sw: id }).catch(() => { told = null; }); } if (!r) told = null;
  }
  setInterval(tick, 500); setInterval(() => { if (up && ws.readyState === 1) ws.send('ping'); }, 7000);

  /* ---------- what the server says ---------- */
  function hear(m) {
    if (m.t === 'hi') { id = m.id; up = true; tries = 0; tick(); return; } if (m.t === 'mine') return send({ t: 'mine', ...facts() });
    /* what is not on this list was forgotten in a restart, before anything was set aside */
    if (m.t === 'now') { for (const [k, d] of deals) if (d.ph !== 'done' && !m.l.includes(k)) hear({ ...d, ph: 'done', res: 'back', why: 'restart' }); return; }
    if (m.t === 'yes' || m.t === 'no') { const a = asks.get(m.q); asks.delete(m.q); if (a) m.t === 'yes' ? a.yes(m.d) : a.no({ why: m.why }); return; }
    if (m.t !== 'deal' || !Array.isArray(m.ps)) return; const old = deals.get(m.d), d = m, was = old ? old.ph : ''; d.me = d.ps.findIndex(p => p.id === id); if (d.me < 0) return; if (was === 'done') return surely({ t: 'ack', d: d.d });
    deals.set(d.d, d); if (d.ph === 'hold' && !d.ps[d.me].held) aside(d); if (d.ph === 'play' && votes.has(d.d)) send({ t: 'finish', d: d.d, win: votes.get(d.d) }); if (d.ph === 'done') close(d); for (const f of [...fns]) try { f(d, was); } catch (e) { console.error(e); }
    if (d.ph === 'done') setTimeout(() => deals.delete(d.d), 5000);
  }
  /* put my skins aside, but only for the exact deal I said ok to */
  function aside(d) {
    const own = d.ps[d.me].items, had = Inventory.holds().some(h => h.d === d.d); if (had) return surely({ t: 'held', d: d.d });
    if (agreed.get(d.d) !== sig(d)) return send({ t: 'fail', d: d.d }); const all = d.ps.reduce((n, p) => n + p.items.length, 0); if (Inventory.count() + all > Inventory.CAP) return send({ t: 'fail', d: d.d, why: 'room' });
    const kept = Inventory.hold(d.d, own.map(i => i.id), { kind: d.kind, game: d.game, ps: d.ps.map(p => p.id), me: d.me, stakes: d.ps.map(p => p.items) }); if (kept && Show.refresh) Show.refresh();
    kept ? surely({ t: 'held', d: d.d }, { t: 'fail', d: d.d }) : send({ t: 'fail', d: d.d });
  }
  function close(d) {
    const h = Inventory.holds().find(x => x.d === d.d); d.gain = []; agreed.delete(d.d); votes.delete(d.d);
    if (h) { const all = d.res === 'to:' + id, others = h.stakes.filter((_, i) => i !== h.me).flat(), r = Inventory.settle(d.d, d.res, d.res === 'back' || all, d.res === 'swap' || all ? others : []); if (!r) return; /* not saved: no ack, so the server keeps the result and it is tried again on the next connection */ d.gain = r; }
    if (h && Show.refresh) Show.refresh(); surely({ t: 'ack', d: d.d });
  }

  /* with an account, a step counts only once the account's save has it. Otherwise a second device could bring back skins that were given away */
  const surely = (o, no) => Account.sure().then(y => { if (y) send(o); else if (no) send(no); });
  const act = (t, d, o) => send({ t, d, ...o });
  return {
    get id() { return id; }, get key() { return key; }, /* poker.js signs in with the same key */ get up() { return up; }, site, deals, sig,
    here() { const r = room(); return r && id ? r.peers().filter(p => !p.sameTab && /^[0-9a-f]{16}$/.test(p.presence.sw) && p.presence.sw !== id).map(p => ({ id: p.presence.sw, peer: p.peer, n: String(p.presence.n || 'Player').slice(0, 14) })) : []; },
    idOf(peer) { const o = this.here().find(p => p.peer === peer); return o ? o.id : ''; },
    start({ to, kind = 'trade', game = '', names = {} }) { return new Promise((yes, no) => { const k = ++q; for (const p of this.here()) if (to.includes(p.id) && !names[p.id]) names = { ...names, [p.id]: p.n }; if (!send({ t: 'ask', q: k, to, kind, game, names: { ...names, [id]: myName() } })) return no({ why: 'offline' }); asks.set(k, { yes, no }); setTimeout(() => { if (asks.delete(k)) no({ why: 'away' }); }, 8000); }); },
    answer: (d, yes, why) => act('join', d, { yes: !!yes, why }),
    offer(d, ids) { const l = Inventory.all().filter(i => ids.includes(i.id)); return act('offer', d, { items: l.map(slim) }); },
    ok(d, on = true) { const o = deals.get(d); if (!o) return false; if (on) agreed.set(d, sig(o)); return act('ok', d, { rev: o.rev, on }); },
    cancel: d => act('cancel', d), finish(d, win) { if (!votes.has(d)) votes.set(d, win || ''); return act('finish', d, { win: votes.get(d) }); }, quit: d => act('quit', d),
    on(f) { fns.add(f); return () => fns.delete(f); }
  };
})();
