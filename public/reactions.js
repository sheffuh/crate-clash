/* Crate Clash reactions: emoji sent while cases are being opened, in the crate opening of a match and at the live openings in the hub.
   Load last. In a match they travel in the player's presence as re: [how many sent so far, ...the newest few], in the hub through Hub.emit.
   An emoji travels as its number in LIST. Both ends limit how many one person can send. */
'use strict';
const Reactions = (() => {
  const LIST = [['🔥', 'Fire'], ['😂', 'Laughing'], ['😱', 'Shocked'], ['🤑', 'Rich'], ['👏', 'Clapping'], ['❤️', 'Love'], ['😭', 'Crying'], ['💀', 'Dead']];
  const KEEP = 5, LIFE = 2400, MOST = 36, FACE = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  /* so many at once, then one more every so many milliseconds. Others get a little slack, because the network bunches messages up */
  const limit = (most, every) => { let n = most, t = performance.now(); return { left() { const q = performance.now(); n = Math.min(most, n + (q - t) / every); t = q; return n >= 1; }, take() { if (!this.left()) return false; n--; return true; } }; };
  const mine = limit(4, 700), theirs = new Map(), allowed = id => { if (!theirs.has(id)) { if (theirs.size > 60) theirs.clear(); theirs.set(id, limit(6, 550)); } return theirs.get(id).take(); };
  let fly = [], room = null, seen = new Map(), sent = [], count = 0, was = '';

  /* where reactions are on: 'match', 'hub' or '' */
  const place = () => document.querySelector('dialog[open]') ? '' : Show.on ? (LiveCases.watching() ? 'hub' : '') : G.g && G.g.ph === 'open' ? 'match' : '';
  /* spot() gives the screen position of the sender, or null when they cannot be seen: those rise along the side of the screen with a name */
  function add(i, name, spot) { if (!LIST[i]) return; if (fly.length >= MOST) fly.shift(); fly.push({ e: LIST[i][0], n: name, spot, t: performance.now(), dx: Math.random() * 2 - 1, side: null }); }
  const onScreen = (x, y, z) => { const p = Gfx.project(x, y, z); return p[2] > .5 && p[0] > 20 && p[0] < Gfx.w - 20 && p[1] > 90 && p[1] < Gfx.h - 70 ? p : null; };
  const seatSpot = i => () => { const g = G.g; if (!g || !g.P[i]) return null; const [x, y, z] = spot(i, g.P.length, rows2(g.P.length)); return onScreen(x, y + 2.4, z); };
  const headSpot = a => () => Hub.near(a.x, a.z, 40) ? onScreen(a.x, a.y + 2.7, a.z) : null;

  function send(i) {
    const at = place(); if (!at || !LIST[i] || !mine.take()) return false;
    if (at === 'hub') { Hub.emit('react', i); add(i, 'You', Hub.mode && Hub.mode.hideMe ? () => null : headSpot(Hub.me)); }
    else { count++; sent = [...sent, i].slice(-KEEP); if (G.room) G.room.presence({ re: [count, ...sent] }).catch(() => { }); add(i, 'You', seatSpot(G.seat)); }
    bar(); return true;
  }
  Hub.on('react', (i, a) => { if (Number.isInteger(i) && allowed(a.id) && place() === 'hub') add(i, a.n, headSpot(a)); });
  /* what the others in a match sent since the last look. Someone new starts from where they are, so old reactions do not play again */
  function listen() {
    if (G.room !== room) { room = G.room; seen = new Map(); if (room && count) room.presence({ re: [count, ...sent] }).catch(() => { }); } if (!room || !G.g) return;
    for (const p of room.peers()) {
      if (p.sameTab) continue; const q = p.presence.re, n = Array.isArray(q) && Number.isSafeInteger(q[0]) ? q[0] : 0, old = seen.get(p.peer); seen.set(p.peer, n); if (old === undefined || n <= old || place() !== 'match') continue;
      const l = q.slice(1, KEEP + 1), i = G.g.P.findIndex(s => s.id === p.peer); for (const e of l.slice(-Math.min(n - old, l.length))) if (Number.isInteger(e) && allowed(p.peer)) add(e, i < 0 ? String(p.presence.n || 'Player').slice(0, 14) : G.g.P[i].n, i < 0 ? () => null : seatSpot(i));
    }
  }

  /* drawn over the finished frame */
  function paint() {
    listen(); const now = performance.now(), at = place(); if (at !== was) { was = at; fly = []; bar(); } fly = fly.filter(f => now - f.t < LIFE); if (!fly.length) return;
    const small = Gfx.w < 700, z = small ? 30 : 38; cx.save(); cx.textAlign = 'center'; cx.textBaseline = 'middle';
    for (const f of fly) {
      const u = (now - f.t) / LIFE, up = calm.matches ? .4 : 1 - Math.pow(1 - u, 2), pop = calm.matches ? 1 : u < .08 ? u / .08 * 1.25 : Math.max(1, 1.25 - (u - .08) * 3); let p = f.side === true ? null : f.spot(); if (f.side === null) f.side = !p; if (!p && !f.side) f.side = true;
      const x = (f.side ? Gfx.w - (small ? 44 : 90) : p[0]) + f.dx * 22 + (calm.matches ? 0 : Math.sin(u * 7 + f.dx * 3) * 7), y = f.side ? Gfx.h * .72 - up * Gfx.h * .36 : p[1] - up * (small ? 70 : 100);
      cx.globalAlpha = clamp((1 - u) / .3, 0, 1); cx.fillStyle = '#fff'; cx.font = `${Math.round(z * pop)}px ${FACE}`; cx.fillText(f.e, x, y); if (f.side) txt(cx, f.n, x, y + z * .8, 13, INK, 1);
    }
    cx.restore();
  }

  /* ---------- the row of buttons ---------- */
  const box = document.createElement('div'); box.id = 'react'; box.hidden = true; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'React');
  box.innerHTML = LIST.map(([e, n], i) => `<button data-react="${i}" aria-label="${n}" title="${n} (${i + 1})">${e}</button>`).join(''); document.body.append(box);
  function bar() { const on = !!place(); if (box.hidden === on) { box.hidden = !on; document.body.classList.toggle('reacting', on); } if (on) { box.classList.toggle('rest', !mine.left()); box.classList.toggle('low', !Show.on || !!Hub.mode); } }
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; send(+b.dataset.react); if (e.detail) b.blur(); }); /* a mouse or finger leaves no focus behind, so Space still works in the game */
  addEventListener('keydown', e => { const m = /^(?:Digit|Numpad)([1-8])$/.exec(e.code); if (!m || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || !place()) return; e.preventDefault(); send(m[1] - 1); });
  render = (f => ms => { f(ms); paint(); })(render); ui = (f => force => { f(force); bar(); })(ui);
  return { LIST, send, get flying() { return fly.map(f => ({ e: f.e, n: f.n, side: f.side })); } };
})();
