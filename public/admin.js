/* Crate Clash admin panel. Load after friends.js. The password is checked by the server (admin-server.js), and every order goes
   through it: other players' pages only act on what the server passes on, in the 'crateadmin' event. */
'use strict';
const Admin = window.Admin = (() => {
  let key = '', on = false, asked = false; try { key = localStorage.ccAdmin || ''; } catch { }
  const keep = k => { key = k; try { k ? localStorage.ccAdmin = k : delete localStorage.ccAdmin; } catch { } }, live = () => Friends.state.up;
  const order = o => { if (!live()) { toast('Not connected. Try again in a moment.'); return false; } Friends.send({ adm: o }); return true; };

  /* ---------- everything that can be given ---------- */
  const hubItems = () => typeof Items === 'undefined' ? [] : Items.cases.flatMap(c => c.pool.flat()).map(k => Items.of(k));
  function make({ key: k, w }) { /* one real item from "type/Name", or null */
    const h = typeof Items === 'undefined' ? null : Items.of(k); if (h) return { key: k, k: h.k, w: null, v: h.v }; const s = SKINS.find(q => q[0] + '/' + q[1] === k); if (!s) return null;
    w = clamp(w | 0, 0, WEAR.length - 1); const b = baseOf(s), v = (b[0] + b[1]) / 2 * (s[6] === KNIFE ? KNIFE_WEAR[w] : WEAR[w][1] * CRATES[cratesOf(s)[0]][1]); return { key: k, k: s[6], w, v: Math.round(v * 100) / 100 };
  }
  const nameOf = k => k.slice(k.indexOf('/') + 1);
  function receive(c, l, mine) {
    const got = []; if (c) { Shop.earn(c); got.push(c.toLocaleString('en-US') + ' coins'); } for (const q of l) { const i = make(q); if (i && Inventory.add(i, 'gift')) got.push(nameOf(i.key)); }
    if (!got.length) return toast('That could not be added'); toast((mine ? 'Added ' : 'An admin gave you ') + (got.length > 3 ? got.slice(0, 2).join(', ') + ' and ' + (got.length - 2) + ' more' : got.join(' and '))); if (!playing()) Snd.land(2); if (!Show.on) ui(true);
  }

  /* ---------- orders from the server ---------- */
  function act(what) {
    const g = G.g; if (!g || !G.host) return; if (what === 'start') { if (g.ph === 'lobby') startMatch(); return; }
    if (g.ph === 'open') setPh('intro', { mi: g.q[g.rd] }); else if (g.ph === 'intro') setPh('play'); else if (g.ph === 'play' && G.S) G.S.cut = true;
    else if (g.ph === 'res') g.rd + 1 < g.cf.R ? setPh('open', { rd: g.rd + 1 }) : setPh('final'); else if (g.ph === 'final') setPh('lobby', { W: [], rd: 0 });
  }
  addEventListener('crateadmin', e => {
    const m = e.detail, room = m.room; if (!m || typeof m !== 'object') return;
    if (m.gift) return receive(clamp(m.gift.c | 0, 0, 1e6), Array.isArray(m.gift.l) ? m.gift.l.slice(0, 10) : []);
    if (m.act) { if (G.room && G.room.name === room) act(m.act); return; }
    if (m.out) { if (Show.on && Show.state.room && Show.state.room.name === room) Show.leave(); if (G.room && G.room.name === room) leave('An admin removed you from the room.'); return toast('An admin removed you from the room'); }
    if ('ok' in m) { const was = on; on = !!m.ok; if (on) { if (m.key) keep(m.key); if (!was && m.key) toast('You are signed in as admin'); } else { if (m.old) keep(''); if (dlg.open) note(m.wait ? 'Too many wrong tries. Wait 15 minutes.' : m.old ? 'Please sign in again.' : 'That password is not right.'); } return draw(true); }
    if (m.did) note(m.y ? { gift: 'Given.', kick: 'Removed.', start: 'Match started.', skip: 'Skipped.' }[m.did] || 'Done.' : m.why === 'gone' ? 'They are not connected any more.' : 'That did not work.');
  });

  /* ---------- panel ---------- */
  const dlg = document.createElement('dialog'); dlg.id = 'admin'; dlg.setAttribute('aria-labelledby', 'adh'); document.body.append(dlg);
  const btn = document.createElement('button'); btn.id = 'adbtn'; btn.textContent = 'Admin'; btn.dataset.ad = 'open'; btn.hidden = true; $('tools').prepend(btn);
  const enterBtn = document.createElement('button'); enterBtn.className = 'adlink'; enterBtn.textContent = 'Admin sign in'; enterBtn.dataset.ad = 'open'; $('friends').append(enterBtn);
  for (const n of ['keydown', 'keyup']) dlg.addEventListener(n, e => e.stopPropagation()); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  const note = t => { const e = $('adnote'); if (e) e.textContent = t; };
  const code = r => r.name.slice(6).toUpperCase(), roomsNow = () => [G.room, Show.on && Show.state.room].filter(Boolean);
  let whoAsked = 0; const wide = () => Show.on && Show.state.room && Show.state.room.hub ? Show.state.room : null;
  function people() { /* me, everyone in my match room and hub (also those out of sight in the public hub), then friends who are online elsewhere */
    const m = new Map([['me', { n: 'Me' }]]), fc = new Set(); for (const r of roomsNow()) for (const p of r.peers()) if (!p.sameTab && (p.presence.j || p.presence.w)) { const q = m.get(p.peer); if (q) q.rooms.push(code(r)); else m.set(p.peer, { n: String(p.presence.n || 'Player').slice(0, 14), id: p.peer, rooms: [code(r)] }); if (p.presence.fc) fc.add(p.presence.fc); }
    if (wide()) for (const q of wide().hub.who) if (!m.has(q[0])) { m.set(q[0], { n: String(q[1]).slice(0, 14), id: q[0], rooms: [code(wide())] }); if (q[5]) fc.add(q[5]); }
    for (const [c, v] of Friends.state.online) if (!fc.has(c)) m.set(c, { n: String(v.n).slice(0, 14) + ' (friend)', to: c }); return m;
  }
  let shape = '', whoSig = '';
  function draw(force) {
    btn.hidden = !on; const l = on ? 'Admin panel' : 'Admin sign in'; if (enterBtn.textContent !== l) enterBtn.textContent = l; if (!dlg.open) return; const s = on ? 'panel' : 'sign'; if (force || s !== shape) {
      if (s !== shape || !dlg.innerHTML) { whoSig = ''; dlg.innerHTML = `<header><h2 id="adh">Admin</h2><button data-ad="close">Close</button></header>` + (on ? `<label for="adwho">Player</label><select id="adwho"></select>
      <form id="adcoins"><label for="adc">Coins to give</label><input id="adc" type="number" inputmode="numeric" min="1" max="1000000" value="1000"><button class="big">Give coins</button></form>
      <form id="adskin"><label for="adfind">Skin or item to give</label><input id="adfind" autocomplete="off" placeholder="Search by name or type"><select id="ads" size="5" aria-label="Skins and items"></select><select id="adw" aria-label="Wear">${WEAR.map((w, i) => `<option value="${i}" ${i === 3 ? 'selected' : ''}>${w[0]}</option>`).join('')}</select><button class="big">Give skin</button></form>
      <div class="adacts"><button data-ad="kick">Remove from room</button><button data-ad="start">Start match</button><button data-ad="skip">Skip ahead</button></div><p id="adnote" role="status"></p><button class="adlink" data-ad="out">Sign out</button>`
        : `<form id="adsign"><label for="adp">Admin password</label><input id="adp" type="password" autocomplete="current-password" maxlength="200"><button class="big">Sign in</button></form><p id="adnote" role="status"></p>`); shape = s; if (on) fill(); }
    }
    if (on) { const l = [...people()], q = JSON.stringify(l); if (q !== whoSig) { whoSig = q; const was = $('adwho').value; $('adwho').innerHTML = l.map(([v, p]) => `<option value="${esc(v)}">${esc(p.n)}</option>`).join(''); if (was && l.some(p => p[0] === was)) $('adwho').value = was; } }
    if (on) { const p = people().get($('adwho').value), sure = dlg.querySelector('[data-ad=kick]'); sure.disabled = !(p && p.id); dlg.querySelector('[data-ad=start]').disabled = !(G.g && G.g.ph === 'lobby'); dlg.querySelector('[data-ad=skip]').disabled = !(G.g && G.g.ph !== 'lobby'); }
  }
  function fill() {
    const f = $('adfind').value.trim().toLowerCase(), was = $('ads').value, all = [...SKINS.map(s => ({ key: s[0] + '/' + s[1], k: s[6], r: rareOf(s) })), ...hubItems().map(d => ({ key: d.key, k: d.k, r: Items.RARE[d.k] }))].filter(q => !f || (q.key + ' ' + q.r).toLowerCase().includes(f)).sort((a, b) => b.k - a.k);
    $('ads').innerHTML = all.map(q => `<option value="${esc(q.key)}">${esc(nameOf(q.key))}, ${esc(q.key.split('/')[0])}, ${q.r}</option>`).join(''); $('ads').value = was; if ($('ads').selectedIndex < 0) $('ads').selectedIndex = 0;
  }
  function give(c, l) { const p = people().get($('adwho').value); if (!p) return note('They are not here any more.'); if ($('adwho').value === 'me') { receive(c, l, true); return note('Given.'); } note(''); order({ do: 'gift', ...(p.id ? { room: p.rooms[0], id: p.id } : { to: p.to }), c, l }); }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ad]'); if (!b) return; const d = b.dataset.ad;
    if (d === 'open') { $('friends').close(); if (!dlg.open) dlg.showModal(); draw(); note(''); } else if (d === 'close') dlg.close(); else if (d === 'out') { keep(''); on = false; location.reload(); } /* the reload ends the signed-in connection */
    else if (d === 'kick') { const p = people().get($('adwho').value); if (!p || !p.id) return; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really remove?'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Remove from room'; }, 3000); return; } for (const room of p.rooms) order({ do: 'kick', room, id: p.id }); }
    else if (d === 'start' || d === 'skip') { if (G.room) order({ do: d, room: code(G.room) }); else act(d); }
  });
  dlg.addEventListener('submit', e => {
    e.preventDefault(); e.stopPropagation(); if (e.target.id === 'adsign') { const v = $('adp').value; $('adp').value = ''; if (v) { note(''); order({ pass: v }); } }
    else if (e.target.id === 'adcoins') { const c = Math.floor(+$('adc').value); if (c >= 1 && c <= 1e6) give(c, []); else note('Choose 1 to 1,000,000 coins.'); } else if (e.target.id === 'adskin') { const k = $('ads').value; if (k) give(0, [{ key: k, w: +$('adw').value }]); else note('Choose a skin first.'); }
  });
  dlg.addEventListener('input', e => { if (e.target.id === 'adfind') fill(); }); dlg.addEventListener('change', () => draw());
  setInterval(() => { if (!live()) { asked = false; on = false; } else if (key && !asked) { asked = true; order({ key }); } if (on && dlg.open && wide() && performance.now() - whoAsked > 3000) { whoAsked = performance.now(); wide().who(); } draw(); }, 500);
  return { get on() { return on; } };
})();
