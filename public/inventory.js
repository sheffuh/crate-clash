/* Crate Clash inventory: every skin you win is kept in this browser (localStorage.ccInv), across matches.
   For someone who is logged in, account-store.js copies it to their account.
   It is a collection only: nothing here feeds into the money of a match.
   A skin is saved as "type/Name", never by its index, so adding or reordering SKINS keeps old wins valid.
   Load after main.js. */
'use strict';
const Inventory = (() => {
  const CAP = 5000, STEP = 60, dlg = $('inv'), btn = $('bag');
  let mem = { l: [], d: [], h: [], x: [] }, works = true, view = 'all', sort = 'new', shown = STEP, group = '', held = null, lobbied = '', cached = null;

  /* ---------- saved data: l = items { id, key "type/Name", k rarity, w wear, v value, t won at, src, m match }, d = rounds already added,
     h = skins put aside for a trade or wager { d deal, t when, out items, ... }, x = deals already closed { d, r result, t } (see swap.js) ---------- */
  const fine = i => i && typeof i.id === 'string' && typeof i.key === 'string' && Number.isFinite(i.v);
  function read() {
    if (cached) return cached; if (!works) return cached = mem; let q = null; try { q = JSON.parse(localStorage.ccInv || 'null'); } catch { }
    if (q && Array.isArray(q.l)) mem = { l: q.l.filter(fine).map(regem), d: Array.isArray(q.d) ? q.d : [], h: Array.isArray(q.h) ? q.h.filter(h => h && typeof h.d === 'string' && Array.isArray(h.out)) : [], x: Array.isArray(q.x) ? q.x : [] };
    return cached = mem;
  }
  function write(o) { const q = read(); cached = mem = o = { ...o, l: o.l.map(regem), h: o.h || q.h, x: o.x || q.x }; try { localStorage.ccInv = JSON.stringify(o); works = true; } catch { works = false; } badge(); if (dlg.open) draw(); return works; }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  addEventListener('storage', e => { if (e.key === 'ccInv') { cached = null; badge(); if (dlg.open) draw(); } });

  /* the first round that counts for this tab: someone who takes over a bot's seat does not get the bot's earlier wins */
  function since(g) {
    const m = G.code + '.' + g.seed; let s = null; try { s = JSON.parse(sessionStorage.ccInvFrom || 'null'); } catch { }
    if (s && s.m === m) return s.r; if (since.m === m) return since.r;
    const r = lobbied === G.code + '.' ? 0 : g.W.length; since.m = m; since.r = r; try { sessionStorage.ccInvFrom = JSON.stringify({ m, r }); } catch { } return r;
  }
  /* past the cap the cheapest skins go first */
  function trim(l) { if (l.length <= CAP) return l; const cut = new Set([...l].sort((a, b) => a.v - b.v).slice(0, l.length - CAP)); return l.filter(i => !cut.has(i)); }
  function collect() {
    const g = G.g; if (!g) { lobbied = ''; return; } const seat = g.P.findIndex(p => p.id === G.id); if (seat < 0) return;
    if (g.ph === 'lobby') { lobbied = G.code + '.'; return; }
    const from = since(g); lobbied = ''; const has = r => read().d.includes(g.seed + '.' + r), mine = g.W.map((w, r) => r).filter(r => r >= from && g.W[r] === seat);
    if (!mine.some(r => !has(r))) return;
    cached = null; /* another tab may have saved since */
    const o = read(), t = Date.now(), add = [], d = [...o.d];
    for (const r of mine) if (!has(r)) { d.push(g.seed + '.' + r); g.P.forEach((_, i) => { const q = drop(r, i), s = SKINS[q.s]; add.push({ id: uid(), key: s[0] + '/' + s[1], k: q.k, w: q.w, v: q.v, t, src: 'match', m: g.seed }); }); }
    write({ l: trim([...o.l, ...add]), d: d.slice(-200) });
  }

  /* ---------- screen ---------- */
  const sum = l => l.reduce((s, i) => s + i.v, 0), many = (n, l = read().l) => { const w = l.some(i => def(i)) ? ' item' : ' skin'; return n + w + (n === 1 ? '' : 's'); };
  /* things that are not weapon skins come from items.js, which loads after this file */
  const extra = () => typeof Items !== 'undefined', def = i => extra() ? Items.of(i.key) : null;
  const find = key => SKINS.findIndex(s => s[0] + '/' + s[1] === key);
  const inMatch = () => !!G.g && G.g.ph !== 'lobby';
  function badge() { const n = read().l.length; $('bagn').textContent = n > 999 ? '999+' : n || ''; btn.setAttribute('aria-label', 'Inventory, ' + many(n)); }
  function faceHTML(i) {
    if (def(i)) { const q = Items.look(i); return `<div><img class="photo" alt="" src="${q.img}"></div><b>${esc(q.name)}</b><small>${q.rare}</small><strong>${usd(i.v)}</strong>`; }
    const s = find(i.key), name = i.key.slice(i.key.indexOf('/') + 1), r = RAR[i.k] || RAR[0], w = WEAR[i.w];
    return `<div>${s < 0 ? '' : `<img alt="" src="${iconURL(s)}">`}</div><b>${esc(name)}</b><small>${s < 0 ? r[0] : rareOf(SKINS[s])}${w ? ', ' + w[0].toLowerCase() : ''}</small><strong>${usd(i.v)}</strong>`;
  }
  function cardHTML(i) {
    const d = extra() ? Items.part(i.key) : null, g = d && Items.groups.find(x => x.id === d.group), on = d && (Items.active(d.group) || {}).id === i.id;
    return `<li style="--c:${d ? Items.look(i).colour : (RAR[i.k] || RAR[0])[1]}">${faceHTML(i)}${d ? `<button data-inv="use" data-v="${esc(i.id)}" aria-pressed="${on}" aria-label="${on ? g.off : g.use}, ${esc(Items.look(i).name)}">${on ? g.off : g.use}</button>` : ''}</li>`;
  }
  function draw() {
    const all = read().l, match = inMatch(), now = match && view === 'match', gs = extra() && !now ? Items.groups.filter(g => all.some(i => (def(i) || {}).group === g.id)) : [], pick = gs.length && (group === 'skin' || gs.some(g => g.id === group)) ? group : '', l = now ? all.filter(i => i.m === G.g.seed) : all.filter(i => !pick || (def(i) || { group: 'skin' }).group === pick), top = $('invl') ? $('invl').scrollTop : 0, f = dlg.contains(document.activeElement) && document.activeElement.dataset;
    l.reverse(); if (sort === 'val') l.sort((a, b) => b.v - a.v);
    dlg.innerHTML = `<header><div><h2 id="invh">Inventory</h2><p>${l.length ? `${many(l.length, l)} worth <b>${usd(sum(l))}</b>` : now ? 'Nothing won this match yet' : 'No skins yet'}</p></div><button data-inv="close" autofocus>Close</button></header>
    <div class="invf">${match ? `<div class="seg" role="group" aria-label="Show">${[['match', 'This match'], ['all', 'All']].map(([v, t]) => `<button data-inv="view" data-v="${v}" aria-pressed="${v === view}">${t}</button>`).join('')}</div>` : ''}${gs.length ? `<div class="seg" role="group" aria-label="Kind">${[['', 'All'], ['skin', 'Weapon skins'], ...gs.map(g => [g.id, g.name])].map(([v, t]) => `<button data-inv="group" data-v="${v}" aria-pressed="${v === pick}">${t}</button>`).join('')}</div>` : ''}${l.length > 1 ? `<div class="seg" role="group" aria-label="Sort">${[['new', 'Newest'], ['val', 'Top value']].map(([v, t]) => `<button data-inv="sort" data-v="${v}" aria-pressed="${v === sort}">${t}</button>`).join('')}</div>` : ''}</div>
    <div id="invl" tabindex="-1">${l.length ? `<ul>${l.slice(0, shown).map(cardHTML).join('')}</ul>${l.length > shown ? `<button data-inv="more">Show ${Math.min(STEP, l.length - shown)} more</button>` : ''}` : `<p class="none">Win a minigame and every skin in the pot lands here.</p>`}</div>
    ${read().h.length ? `<p class="fine held">${many(read().h.reduce((n, h) => n + h.out.length, 0))} set aside for a trade or wager that is still open.</p>` : ''}<p class="fine">${works ? window.Account ? esc(Account.place) : 'Saved in this browser on this device.' : 'This browser is not letting the game save, so these will be gone when you close the page.'} Past wins do not add to your money in a match.</p>`;
    $('invl').scrollTop = top; if (f && f.inv) { const e = dlg.querySelector(`[data-inv="${f.inv}"]${f.v ? `[data-v="${f.v}"]` : ''}`); if (e) e.focus(); }
  }
  /* against bots the match waits while the inventory is open. Online it cannot, so it opens only when you have nothing to play */
  const busy = () => !!G.g && !solo() && G.g.ph === 'play' && !!(G.S && G.S.me && !G.S.me.done);
  function open() { if (busy() || dlg.open) return; cached = null; view = inMatch() ? 'match' : 'all'; shown = STEP; clearInput(); held = solo() && inMatch() ? { g: G.g, t: phT() } : null; draw(); dlg.showModal(); }
  function hold() { if (held && dlg.open && held.g === G.g) G.g.t0 = now() - held.t * 1000; }
  function tick() { collect(); const b = busy(); if (btn.disabled !== b) btn.disabled = b; if (b && dlg.open) dlg.close(); }

  dlg.addEventListener('close', () => { held = null; clearInput(); });
  /* keys and taps in here are not moves in the game */
  for (const n of ['keydown', 'keyup']) dlg.addEventListener(n, e => e.stopPropagation());
  dlg.addEventListener('click', e => {
    if (e.target === dlg) return dlg.close(); const b = e.target.closest('[data-inv]'); if (!b) return; const { inv, v } = b.dataset;
    if (inv === 'close') return dlg.close(); if (inv === 'more') { shown += STEP; draw(); return; }
    if (inv === 'use') { const d = Items.part((read().l.find(i => i.id === v) || { key: '' }).key); if (d) { const on = (Items.active(d.group) || {}).id === v; Items.use(d.group, on ? null : v); draw(); } return; }
    if (inv === 'view') view = v; else if (inv === 'group') group = v; else sort = v; shown = STEP; $('invl').scrollTop = 0; draw();
  });
  document.addEventListener('click', e => { if (e.target.closest('[data-do=inv]')) open(); });
  sim = (f => dt => { hold(); tick(); f(dt); })(sim);
  hostTick = (f => () => { hold(); f(); })(hostTick);
  setInterval(collect, 1000); /* a tab in the background draws nothing but still collects */
  badge();
  const home = () => { const l = read().l; return `<button class="bagrow" data-do="inv"><span>Inventory</span><small>${l.length ? many(l.length) + ', ' + usd(sum(l)) : 'Skins you win are kept here'}</small></button>`; };
  /* ---------- for the other screens ---------- */
  const fresh = () => { cached = null; return read(); };
  /* every skin you own, most valuable first. s is its place in SKINS, or -1 if that skin is no longer in the game */
  const all = () => fresh().l.map(i => ({ ...i, s: find(i.key) })).sort((a, b) => b.v - a.v);
  /* saves one skin { key, k, w, v } and returns it with its id, or null if it could not be saved */
  function add(q, src = 'shop') { const o = fresh(), i = { id: uid(), key: q.key, k: q.k, w: q.w, v: q.v, t: Date.now(), src }; if (!fine(i)) return null; if (write({ l: trim([...o.l, i]), d: o.d })) return { ...i }; write(o); return null; }
  /* several at once in one write, so that either all of them are saved or none. Returns them with their ids, or null */
  function addAll(l, src = 'shop') { const o = fresh(), t = Date.now(), add = l.map(q => ({ id: uid(), key: q.key, k: q.k, w: q.w, v: q.v, t, src })); if (!add.every(fine)) return null; if (write({ l: trim([...o.l, ...add]), d: o.d })) return add.map(i => ({ ...i })); write(o); return null; }
  /* returns the removed skin, or null if it is already gone */
  function remove(id) { const o = fresh(), i = o.l.find(q => q.id === id); if (!i) return null; if (write({ l: o.l.filter(q => q !== i), d: o.d })) return { ...i }; write(o); return null; }
  /* ---------- for swap.js: skins put aside for a trade or a wager. Each step is one save, so a page closed halfway leaves either all of it or none ---------- */
  /* take these skins out of the inventory and keep them under the deal's name. info is kept with them. false: a skin is gone or it could not be saved */
  function setAside(d, ids, info) {
    const o = fresh(); if (o.h.some(h => h.d === d)) return true; if (o.x.some(x => x.d === d)) return false; const out = ids.map(id => o.l.find(i => i.id === id)); if (out.includes(undefined)) return false;
    if (write({ ...o, l: o.l.filter(i => !out.includes(i)), h: [...o.h, { ...info, d, t: Date.now(), out }] })) return true; write(o); return false;
  }
  /* close a deal once: own gives the held skins back, gain is what came from others. null: nothing was held, or it is closed already */
  function settle(d, res, own, gain) {
    const o = fresh(), h = o.h.find(q => q.d === d); if (!h) return null; const t = Date.now(), add = gain.map((q, i) => ({ ...q, id: 'x' + d + '.' + i, t, src: h.kind })).filter(fine);
    if (write({ ...o, l: [...o.l, ...(own ? h.out : []), ...add], h: o.h.filter(q => q !== h), x: [...o.x, { d, r: res, t }].slice(-100) })) return add; write(o); return null;
  }
  const holds = () => fresh().h, closed = () => fresh().x.filter(x => Date.now() - x.t < 4 * 864e5);
  /* puts back a skin that remove() returned, with the same id and in its old place, so it stays on its owner's stand. Null if it could not be saved */
  function restore(q) { const { s, ...i } = q, o = fresh(); if (!fine(i)) return null; if (o.l.some(x => x.id === i.id)) return { ...i }; const n = o.l.findIndex(x => x.t > i.t), l = [...o.l]; l.splice(n < 0 ? l.length : n, 0, i); if (write({ l: trim(l), d: o.d })) return { ...i }; write(o); return null; }
  return { home, open, all, add, addAll, remove, restore, hold: setAside, settle, holds, closed, face: faceHTML, count: () => fresh().l.length, CAP };
})();
ui(true); /* the home screen was first drawn before this file loaded */
