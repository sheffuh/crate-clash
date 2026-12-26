/* The casino's shared tables, the part without a screen: the connection to /casino.js on the server, which runs one round for everyone
   in the same hub. casino.js draws it and holds the stakes. Load after swap.js and before casino.js.

   Tables.sit(game, number) says which table is on the screen, and Tables.view is what the server last said about it. Tables.on(hooks):
     waiting() -> ids of the bets that still need a result     result(m)  a bet ended: { id, r: multiplier or 'back', d: doubled, why }
     change()  the table, the connection or the hub changed */
'use strict';
const Tables = (() => {
  let ws = null, up = false, id = '', tries = 0, next = 0, heard = 0, stolen = false, g = '', i = 0, told = '', view = null, hooks = { waiting: () => [], result() { }, change() { } };
  const inHub = () => !!window.Show && Show.on && !!Show.state.code, able = () => Swap.site && inHub(), ready = () => !window.Account || Account.ready;
  const place = () => ({ room: g && inHub() ? Show.state.code : '', g, i }), send = o => { if (!up || ws.readyState !== 1) return false; ws.send(JSON.stringify(o)); return true; };
  function dial() {
    const s = ws = new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}/casino`); heard = performance.now();
    s.onopen = () => { if (s !== ws) return; const p = place(); told = JSON.stringify(p); s.send(JSON.stringify({ t: 'hi', key: Swap.key, n: myName(), l: hooks.waiting(), ...p })); };
    s.onmessage = e => {
      if (s !== ws) return; heard = performance.now(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'hi') { up = true; tries = 0; id = m.id; hooks.change(); } else if (m.t === 'res') hooks.result(m); else if (m.t === 'table' && m.g === g && m.i === i) { m.till = heard + m.left; m.start = heard - (m.at || 0); view = m; hooks.change(); }
    };
    s.onclose = e => { if (s !== ws) return; ws = null; up = false; view = null; next = performance.now() + Math.min(8000, 400 * 2 ** tries++) + Math.random() * 400; if (e.code === 4005) stolen = true; hooks.change(); };
  }
  /* connected while a table is on the screen, or while a bet is waiting for its result */
  function tick() {
    if (!Swap.site) return; const t = performance.now(), p = place(), want = !stolen && ready() && (!!p.room || hooks.waiting().length > 0); if (ws && t - heard > 20000) { const s = ws; s.onclose({}); s.close(); }
    if (!ws) { if (want && t > next) dial(); } else if (up && !want) { const s = ws; ws = null; up = false; view = null; s.close(); } else if (up && told !== JSON.stringify(p)) { told = JSON.stringify(p); send({ t: 'at', ...p }); }
  }
  setInterval(tick, 500); setInterval(() => { if (up && ws.readyState === 1) ws.send('ping'); }, 7000);
  return {
    send, on(h) { hooks = { ...hooks, ...h }; }, sit(game, n = 0) { if (game === g && n === i) return; g = game; i = n; view = null; if (g) stolen = false; tick(); },
    get able() { return able(); }, get up() { return up; }, get id() { return id; }, get view() { return view; }, get stolen() { return stolen; }
  };
})();
