/* Crate Clash friends, and moving between a match room and the hub (showroom.js) with the people you are with. Load last.
   Friends: the list lives in this browser. friends-server.js only knows who is online, and shows two people to each other
   when each has added the other. Invites are always a question; nobody is moved without pressing a button.
   Hub: a match room and its hub have paired codes, so nobody types one. Players stay in the match room while they walk the
   hub, so seats and settings are kept. In the match room's presence `hb` means "in the hub", `cl` changes when that person
   asks the others along, `go` is the host's countdown, and `fc` is a friend code (also sent in the hub's presence). */
'use strict';
const Friends = window.Friends = (() => {
  const LET = 'BCDFGHJKLMNPQRSTVWXZ', CODE = /^[B-DF-HJ-NP-TV-XZ2-9]{10}$/, ROOM = /^[A-Z]{4}$/, MAX = 100, ASK_MS = 90000, COUNT = 5000;
  const pair = c => [...c].map(q => LET[(LET.indexOf(q) + 10) % 20] || q).join(''); /* works both ways */
  const newRoom = () => [0, 0, 0, 0].map(() => LET[Math.random() * 20 | 0]).join(''), nice = c => c.slice(0, 5) + ' ' + c.slice(5), clean = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const name = v => String(v || 'Player').slice(0, 14), who = q => ({ n: name(q.n), c: colour(q.c), h: cleanLook(q.h) });

  /* ---------- what this browser keeps ---------- */
  let my = null;
  const read = () => { let d = null; try { d = JSON.parse(localStorage.ccFriends || 'null'); } catch { } return d && /^[a-z0-9]{32}$/.test(d.s) ? { s: d.s, code: CODE.test(d.code) ? d.code : '', vis: d.vis !== false, l: (Array.isArray(d.l) ? d.l : []).filter(f => f && CODE.test(f.id)).slice(0, MAX).map(f => ({ id: f.id, ok: !!f.ok, ...who(f) })), no: (Array.isArray(d.no) ? d.no : []).filter(c => CODE.test(c)).slice(-MAX) } : null; };
  const keep = () => { try { localStorage.ccFriends = JSON.stringify(my); } catch { } };
  my = read(); if (!my) { my = { s: [...crypto.getRandomValues(new Uint8Array(32))].map(v => 'abcdefghijklmnopqrstuvwxyz012345'[v & 31]).join(''), code: '', vis: true, l: [], no: [] }; keep(); }
  const friend = id => my.l.find(f => f.id === id), lists = () => ({ fr: my.l.map(f => f.id), no: my.no });
  addEventListener('storage', e => { if (e.key !== 'ccFriends') return; const d = read(); if (d && d.s === my.s) { my = d; tell({ ...lists(), vis: my.vis }); draw(); } });

  /* ---------- connection ---------- */
  const online = new Map(), asks = new Map(), size = {}, lives = new Map(); let ws = null, up = false, tries = 0, heard = 0, sentMe = '', sentAt = '';
  const tell = set => { if (up) ws.send(JSON.stringify({ set })); };
  const meNow = () => ({ n: myName(), c: Me.c, h: Me.h });
  function where() { const a = {}; if (G.room && G.g && ROOM.test(G.code)) { a.m = G.code; a.ph = G.g.ph === 'lobby' ? 0 : 1; a.k = G.g.P.filter(p => !isBot(p)).length; if (G.watch) a.v = 1; } if (Show.on && Show.state.code) a.h = Show.state.code; return a.m || a.h ? a : 0; }
  function dial() {
    if (!SITE || !window.WebSocket) return; const s = ws = new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}/friends`);
    s.onopen = () => { heard = performance.now(); sentMe = JSON.stringify(meNow()); sentAt = JSON.stringify(where()); s.send(JSON.stringify({ hi: my.s, ...meNow(), ...lists(), vis: my.vis, at: where() })); };
    s.onmessage = e => { if (s !== ws) return; heard = performance.now(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } got(m); };
    s.onclose = () => { if (s !== ws) return; up = false; online.clear(); asks.clear(); draw(); setTimeout(dial, Math.min(30000, 1000 * 2 ** Math.min(tries++, 5)) * (.7 + Math.random() * .6)); };
  }
  function got(m) {
    if (m.adm) dispatchEvent(new CustomEvent('crateadmin', { detail: m.adm }));
    if (m.me) { up = true; tries = 0; if (my.code !== m.me) { my.code = m.me; keep(); } }
    if (m.u) for (const id in m.u) {
      const v = m.u[id]; online.delete(id); if (!v || !v.ask) asks.delete(id); if (!v) continue;
      if (v.on) { online.set(id, v); const f = friend(id); if (f) { if (!f.ok) toast(name(v.n) + ' is now your friend'); Object.assign(f, who(v), { ok: true }); keep(); } }
      else { if (!asks.has(id) && !playing() && !Show.hides(id)) toast(name(v.n) + ' wants to be friends'); asks.set(id, who(v)); }
    }
    if (m.size) Object.assign(size, m.size); if (m.live) for (const c in m.live) lives.set(c, m.live[c]);
    if ('sent' in m) { const f = friend(m.to); toast(m.sent ? 'Invite sent to ' + (f ? f.n : 'your friend') : m.wait ? 'You just invited them. Give them a moment.' : 'They are not online any more'); }
    if (m.inv && friend(m.inv.from) && ROOM.test(m.inv.code)) question('inv' + m.inv.from, { text: `${name(m.inv.n)} invites you to ${m.inv.k === 'hub' ? 'the hub' : 'their match room'}`, yes: 'Join', no: 'Not now', run: () => visit(m.inv.k, m.inv.code, m.inv.from) });
    draw();
  }
  function add(id, w) {
    id = clean(id); if (!CODE.test(id)) return 'Friend codes are ten letters and numbers.'; if (id === my.code) return 'That is your own code.'; if (friend(id)) return name(friend(id).n) + ' is already on your list.'; if (my.l.length >= MAX) return 'Your list is full. It holds ' + MAX + ' friends.';
    const a = asks.get(id); my.l.push({ id, ok: false, ...(a || w || { n: nice(id), c: 0, h: 0 }) }); my.no = my.no.filter(c => c !== id); asks.delete(id); keep(); tell(lists()); draw(); return a ? '' : 'Request sent. They see it when you are both online.';
  }
  function remove(id) { my.l = my.l.filter(f => f.id !== id); my.no = [...my.no.filter(c => c !== id), id].slice(-MAX); online.delete(id); asks.delete(id); keep(); tell(lists()); draw(); }

  /* ---------- questions: invites and "come along" ---------- */
  const qs = new Map(), box = document.createElement('div'); box.id = 'asks'; box.setAttribute('role', 'status'); document.body.append(box);
  function question(id, q) { qs.delete(id); qs.set(id, { ...q, t: performance.now() }); while (qs.size > 3) qs.delete(qs.keys().next().value); if (!playing()) buzz(30); draw(); }
  const askHTML = () => [...qs].map(([id, q]) => `<div class="ask"><p>${esc(q.text)}</p><button class="big" data-fr="yes" data-id="${esc(id)}">${q.yes}</button><button data-fr="no" data-id="${esc(id)}">${q.no}</button></div>`).join('');

  /* ---------- going places ---------- */
  const OPEN = window.OPEN_HUB || '-', openHub = () => Show.on && Show.state.code === OPEN;
  /* the hub that goes with my match room: the private one with its paired code if I am in that, and otherwise the public one */
  const inMatch = () => !!G.g && !['lobby', 'final'].includes(G.g.ph), partyHub = () => G.room && G.g && ROOM.test(G.code) ? Show.on && Show.state.code === pair(G.code) || !SITE ? pair(G.code) : OPEN : '';
  const leaveHub = () => { if (Show.on) Show.leave(); };
  const closeAll = () => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); };
  async function visit(kind, code, fc) {
    if (netState !== 'on') return toast('Not connected to other players right now'); closeAll();
    if (kind === 'watch') return Play.watch(code); if (kind === 'hub') { if (Show.on && Show.state.code === code) return fc && Show.find(fc); const kept = partyHub() === code || !!G.room && !!G.g && pair(G.code) === code; leaveHub(); return Show.go(code, kept, fc); }
    if (G.room && G.code === code) return leaveHub(); if (Show.on && Show.state.code !== pair(code)) leaveHub();
    if (G.g || G.room || G.joining) leave(); await enter(code, false); if (!G.g && Show.on && msg) toast(msg);
  }
  /* open the match room that belongs to this hub, or join it when a friend already has */
  async function hubMatch(join) { /* join: a room someone in the public hub opened */
    const wide = openHub(), code = wide ? join || newRoom() : pair(Show.state.code); if (!Lobby || G.room || G.joining || !ROOM.test(code)) return;
    if (wide) { await enter(code, !join); if (!G.g && msg) toast(msg); return draw(); }
    try { const r = await Lobby.join('clash-' + code.toLowerCase()); if (G.room || G.joining) return; await enter(code, !r.peers().some(p => !p.sameTab && (p.presence.j || p.presence.g))); } catch { return toast('Could not open the match room. Try again in a moment.'); }
    if (!G.g && msg) toast(msg); draw();
  }
  function toHub() { const c = partyHub(); if (!c || G.watch || inMatch()) return; G.room.presence({ cl: Date.now() }).catch(() => { }); Show.go(c, true); draw(); }
  async function invite(id) {
    if (!up) return toast('Not connected. Trying again.'); if (netState !== 'on') return toast('Not connected to other players right now');
    let k = 'match', code = ''; if (Show.on && Show.state.code) { k = 'hub'; code = Show.state.code; }
    else if (G.room && G.g) code = G.code; else if (inMatch()) return toast('Finish this match first');
    else { if (G.joining) return; if (G.g || G.room) leave(); await enter(newRoom(), true); if (!G.room) return toast('Could not open a room. Try again in a moment.'); code = G.code; ui(true); }
    if (up) ws.send(JSON.stringify({ inv: { to: id, k, code } }));
  }

  /* the host starts the match while someone is in the hub: count down so that everyone can finish what they are doing */
  let startAt = 0;
  const peersIn = () => G.room ? G.room.peers().filter(p => !p.sameTab && p.presence.j) : [], hubbers = () => peersIn().filter(p => p.presence.hb).map(p => name(p.presence.n));
  startMatch = (begin => () => {
    if (!G.host || !G.g || G.g.P.length < 2) return; if (!G.room || startAt || !Show.on && !hubbers().length) { stopCount(); return begin(); }
    startAt = now() + COUNT; G.room.presence({ go: Math.round(startAt) }).catch(() => { }); draw(); if (!Show.on) ui(true);
  })(startMatch);
  const beginNow = startMatch;
  function stopCount() { if (startAt && G.room) G.room.presence({ go: null }).catch(() => { }); startAt = 0; }
  function countdown() { if (!G.room || !G.g || G.g.ph !== 'lobby') return 0; let t = startAt; if (!G.host) { const h = G.room.peers().find(p => p.peer === G.hostPeer); t = h && Number.isFinite(h.presence.go) ? h.presence.go : 0; } const l = t - now(); return l > -1500 && l < COUNT + 3000 ? Math.max(1, Math.ceil(l / 1000)) : 0; }

  /* ---------- keeping up, four times a second ---------- */
  let back = ''; try { back = sessionStorage.ccShow || ''; } catch { } const bootAt = performance.now(), told = new WeakMap(); let calls = null, callRoom = null, mrSent = '', counted = -1e9, hbSent = null, polled = 0, pinged = 0;
  function tick() {
    const t = performance.now(), hub = partyHub(), inIt = !!hub && Show.on && Show.state.code === hub;
    if (back && (Show.on || t - bootAt > 15000)) back = ''; if (back && G.g && G.g.ph === 'lobby' && hub === back) { back = ''; Show.go(hub, true); } /* reloaded in the hub with a match room open */
    if (Show.on && G.g && inMatch()) { closeAll(); Show.leave(); toast('The match is starting'); }
    for (const r of [G.room, Show.on && Show.state.room]) if (r && my.code && told.get(r) !== my.code) { told.set(r, my.code); r.presence({ fc: my.code }).catch(() => told.delete(r)); }
    if (G.room) {
      const key = inIt ? 1 : 0, first = callRoom !== G.room; if (first) { callRoom = G.room; calls = new Map(); hbSent = 0; } if (hbSent !== key) { hbSent = key; G.room.presence({ hb: key || null }).catch(() => { }); }
      for (const p of peersIn()) { const c = p.presence.cl || 0; if (G.watch) break; if (!calls.has(p.peer)) { calls.set(p.peer, first || !G.g ? c : 0); if (first || !G.g) continue; } if (calls.get(p.peer) === c) continue; calls.set(p.peer, c); if (c && G.g && G.g.ph === 'lobby' && !inIt) question('hub', { text: name(p.presence.n) + ' is going to the hub. Come along?', yes: 'Go to the hub', no: 'Stay here', room: G.room, run: () => { if (partyHub()) { closeAll(); leaveHub(); Show.go(partyHub(), true); } } }); }
    } else { callRoom = null; startAt = 0; }
    /* in the public hub, people nearby can join a match room that is still in its lobby */
    if (openHub()) { const mr = G.room && G.g && G.g.ph === 'lobby' && !G.watch ? JSON.stringify([G.code, G.g.P.filter(p => !isBot(p)).length]) : ''; if (mr !== mrSent) { mrSent = mr; Hub.share('mr', mr ? JSON.parse(mr) : null); } } else mrSent = '';
    if (startAt) { if (!G.host || G.g.ph !== 'lobby') stopCount(); else if (now() >= startAt) beginNow(); }
    for (const [id, q] of qs) if (t - q.t > ASK_MS || q.gone && q.gone() || q.room && (q.room !== G.room || inIt || inMatch())) qs.delete(id);
    if (up) {
      const m = JSON.stringify(meNow()), a = JSON.stringify(where()), set = {}; if (m !== sentMe) { sentMe = m; Object.assign(set, meNow()); } if (a !== sentAt) { sentAt = a; set.at = where(); } if ('at' in set || 'n' in set) tell(set);
      if (!Show.on && !G.g && SITE && t - counted > 8000) { counted = t; ws.send(JSON.stringify({ size: [OPEN] })); }
      if (Show.on && Show.state.code && !openHub() && !G.room && t - polled > 2500) { polled = t; ws.send(JSON.stringify({ size: [pair(Show.state.code)] })); }
      Play.poll(t);
      if (t - pinged > 15000) { pinged = t; ws.send('ping'); }
      if (t - heard > 50000 && !document.hidden) ws.close();
    }
    draw();
  }

  /* match rooms that people nearby in the public hub have open: [code, players, whose] */
  const openRooms = () => openHub() ? Hub.peers('mr').filter(p => !p.me && !p.a.hid && Array.isArray(p.v) && ROOM.test(p.v[0]) && p.v[1] >= 1 && p.v[1] < MAXP).map(p => [p.v[0], p.v[1] | 0, p.n]) : [];

  /* ---------- screens ---------- */
  const with1 = v => !!v && !!v.at && (G.room && v.at.m === G.code || Show.on && Show.state.code && v.at.h === Show.state.code);
  const status = (f, v) => !v ? f.ok ? 'Offline' : 'Not accepted yet' : with1(v) ? 'Here with you' : !v.at ? 'Online' : v.at.m ? v.at.v ? 'Watching a match' : v.at.ph ? 'In a match' : `In a match room, ${v.at.k | 0} of ${MAXP}` : 'In the hub';
  const joinable = v => v && v.at && !with1(v) ? v.at.m && (v.at.ph || (v.at.k | 0) >= MAXP) ? ['watch', v.at.m] : v.at.m ? ['match', v.at.m] : v.at.h ? ['hub', v.at.h] : null : null;
  const sorted = () => my.l.map(f => [f, online.get(f.id)]).sort((a, b) => !!b[1] - !!a[1] || a[0].n.localeCompare(b[0].n));
  const joinBtn = (f, v) => { if (openHub() && v && v.at && v.at.h === OPEN) return `<button data-fr="join" data-k="hub" data-id="${OPEN}" data-fc="${f.id}" aria-label="Go to ${esc(f.n)}">Go to them</button>`; const j = joinable(v); return j && ROOM.test(j[1]) ? `<button data-fr="join" data-k="${j[0]}" data-id="${j[1]}" data-fc="${f.id}" aria-label="${j[0] === 'watch' ? 'Watch' : 'Join'} ${esc(f.n)}">${j[0] === 'watch' ? 'Watch' : 'Join'}</button>` : ''; };
  const rowHTML = ([f, v]) => `<li class="${v ? 'on' : ''}">${face(f)}<span><b>${esc(f.n)}</b><small>${status(f, v)}</small></span>${joinBtn(f, v)}${v && !with1(v) ? `<button data-fr="invite" data-id="${f.id}" aria-label="Invite ${esc(f.n)}">Invite</button>` : ''}<button class="x" data-fr="drop" data-id="${f.id}" aria-label="Remove ${esc(f.n)}">&#215;</button></li>`;
  const personHTML = (id, w, btns) => `<li class="on">${face(w)}<span><b>${esc(w.n)}</b></span>${btns.map(([d, l]) => `<button data-fr="${d}" data-id="${id}">${l}</button>`).join('')}</li>`;
  function nearby() { const m = new Map(); for (const r of [G.room, Show.on && Show.state.room]) if (r) for (const p of r.peers()) { const c = p.presence.fc; if (!p.sameTab && CODE.test(c) && c !== my.code && !friend(c) && !asks.has(c) && !Show.hides(c)) m.set(c, who(p.presence)); } return m; }

  const dlg = document.createElement('dialog'); dlg.id = 'friends'; dlg.setAttribute('aria-labelledby', 'frh');
  dlg.innerHTML = `<header><h2 id="frh">Friends</h2><button data-fr="close">Close</button></header><div id="frask"></div>
    <div class="frme"><p>Your friend code <span class="code" id="frcode"></span></p><button data-fr="copy">Copy friend link</button></div>
    <form id="fradd"><input id="frin" maxlength="14" autocomplete="off" autocapitalize="characters" placeholder="Friend's code" aria-label="Friend's code"><button>Add friend</button></form><p id="frmsg" role="status"></p>
    <div id="frl"></div><label class="frvis"><input type="checkbox" id="frvis">Friends can see me online and join me</label>
    <p class="fine">Your list is saved with your account, or in this browser when you play without one. Requests and invites arrive while you both have the game open.</p>`; document.body.append(dlg);
  for (const n of ['keydown', 'keyup']) dlg.addEventListener(n, e => e.stopPropagation());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  const btn = document.createElement('button'); btn.id = 'frbtn'; btn.dataset.fr = 'open'; btn.innerHTML = '<i aria-hidden="true"></i><span>Friends</span><b></b>'; btn.hidden = !SITE; $('tools').prepend(btn);
  const bar = document.createElement('div'); bar.id = 'partybar'; bar.hidden = true; document.body.insertBefore(bar, $('tools'));

  /* redraws only what changed and keeps the keyboard focus */
  function put(el, html) {
    if (el.was === html) return; el.was = html; const a = document.activeElement, f = el.contains(a) && a.dataset ? [a.dataset.fr, a.dataset.id] : null; el.innerHTML = html;
    if (f) { const b = [...el.querySelectorAll('button')].find(q => q.dataset.fr === f[0] && q.dataset.id === f[1]); if (b) b.focus(); }
  }
  function barHTML() {
    const n = countdown(), hub = Show.on && Show.state.code; if (n) return `<p>Match starts in ${n}</p>${G.host ? '<button data-fr="start">Start now</button>' : ''}`; if (!hub || netState !== 'on' || Hub.mode) return ''; /* out of the way while someone plays or rides */
    if (G.room && G.g && (pair(G.code) === hub || openHub())) return `<p><span>Match room, </span>${G.g.P.filter(p => !isBot(p)).length} of ${MAXP}</p><button data-fr="back">Match lobby</button>${G.host ? '<button class="big" data-fr="start">Start match</button>' : ''}`;
    if (openHub()) { const q = openRooms()[0]; return q ? `<p>${esc(q[2])}'s match room, ${q[1]} of ${MAXP}</p><button class="big" data-fr="match" data-id="${q[0]}" ${G.joining ? 'disabled' : ''}>Join</button><button data-fr="match" ${G.joining ? 'disabled' : ''}>Start another</button>` : `<button data-fr="match" ${G.joining ? 'disabled' : ''}>Start a match together</button>`; }
    const k = size[pair(hub)] | 0; return k ? Play.running(pair(hub)) ? `<p>Match in progress</p><button class="big" data-play="watch" data-id="${pair(hub)}">Watch</button>` : `<p>Match room open, ${k} in it</p><button class="big" data-fr="match">Join</button>` : `<button data-fr="match" ${G.joining ? 'disabled' : ''}>Start a match together</button>`;
  }
  function draw() {
    const quiet = playing(), b = quiet ? '' : barHTML(); put(bar, b); bar.hidden = !b; document.body.classList.toggle('counting', !!b && !Show.on);
    const a = quiet ? '' : askHTML(); put(box, dlg.open ? '' : a); box.hidden = dlg.open || !a;
    const on = my.l.filter(f => online.has(f.id)).length, w = [...asks.keys()].filter(c => !Show.hides(c)).length; put(btn.lastChild, String(w || on || '')); btn.classList.toggle('new', !!w); btn.setAttribute('aria-label', `Friends, ${on} online${w ? `, ${w} asking to be friends` : ''}`);
    if (!dlg.open) return; put($('frask'), a); put($('frcode'), my.code ? nice(my.code) : up ? '' : 'Connecting...'); $('frvis').checked = my.vis; const near = nearby();
    put($('frl'), (w ? `<span class="lb">Friend requests</span><ul>${[...asks].map(([id, q]) => personHTML(id, q, [['add', 'Accept'], ['drop', 'Decline']])).join('')}</ul>` : '') + (near.size ? `<span class="lb">${openHub() ? 'Near you in the hub' : 'Playing with you now'}</span><ul>${[...near].map(([id, q]) => personHTML(id, q, [['add', 'Add friend'], ['hide', 'Hide']])).join('')}</ul>` : '')
      + `<span class="lb">Your friends</span>${my.l.length ? `<ul>${sorted().map(rowHTML).join('')}</ul>` : '<p class="lead">Nobody yet. Send your friend link, or type a friend\'s code above.</p>'}${Show.hidden.length ? `<span class="lb">Hidden players</span><p class="fine">${Show.hidden.slice(-20).map(esc).join(', ')}</p><button data-fr="unhide">Show them again</button>` : ''}`);
  }
  function open() { if (dlg.open) return; $('frmsg').textContent = ''; dlg.showModal(); draw(); }
  const copy = (text, done) => { const no = () => toast('Copy this: ' + text); try { navigator.clipboard.writeText(text).then(() => toast(done), no); } catch { no(); } };

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-fr]'); if (!b) return; const d = b.dataset, sure = label => { if (d.sure) return true; const old = b.textContent; d.sure = 1; b.textContent = label; setTimeout(() => { if (b.isConnected) { delete d.sure; b.textContent = old; } }, 3000); return false; };
    if (d.fr === 'open') open(); else if (d.fr === 'close') dlg.close();
    else if (d.fr === 'copy') { if (my.code) copy('Add me in Crate Clash: ' + PAGE + '#friend-' + my.code, 'Friend link copied'); }
    else if (d.fr === 'add') { const m = add(d.id, nearby().get(d.id)); if (m) $('frmsg').textContent = m; } else if (d.fr === 'drop') { if (!friend(d.id) || sure('Remove?')) remove(d.id); }
    else if (d.fr === 'join') { if (!inMatch() || sure('Leave match?')) visit(d.k, d.id, d.fc); } else if (d.fr === 'hide') { Show.hide(d.id); if (asks.has(d.id)) remove(d.id); toast('You will not see or hear them any more'); draw(); } else if (d.fr === 'unhide') { Show.unhide(); draw(); } else if (d.fr === 'invite') invite(d.id);
    else if (d.fr === 'yes') { const q = qs.get(d.id); if (q && (!inMatch() || !q.run || sure('Leave match?'))) { qs.delete(d.id); q.run(); draw(); } } else if (d.fr === 'no') { qs.delete(d.id); draw(); }
    else if (d.fr === 'hub') toHub(); else if (d.fr === 'match') hubMatch(ROOM.test(d.id) ? d.id : ''); else if (d.fr === 'back') leaveHub(); else if (d.fr === 'start') startMatch();
    if (b.isConnected && !dlg.open) b.blur();
  });
  document.addEventListener('submit', e => { if (e.target.id !== 'fradd') return; e.preventDefault(); e.stopImmediatePropagation(); const m = add($('frin').value); $('frmsg').textContent = m; if (friend(clean($('frin').value))) $('frin').value = ''; }, true);
  $('frvis').addEventListener('change', e => { my.vis = e.target.checked; keep(); tell({ vis: my.vis }); });
  dlg.addEventListener('close', draw);

  /* a friend link: this page's address with #friend-CODE on the end */
  function link() { const c = (/^#friend-([a-z0-9]{10})$/i.exec(location.hash) || [])[1]; if (!c || !SITE) return; history.replaceState(null, '', location.pathname + location.search); const id = c.toUpperCase(); if (!CODE.test(id) || id === my.code || friend(id)) return; question('add' + id, { text: `Add the person who sent you this link as a friend?`, yes: 'Add friend', no: 'No thanks', run: () => { const m = add(id); if (m) toast(m); } }); }
  addEventListener('hashchange', link);

  /* ---------- parts of the menus in main.js ---------- */
  function home() { if (!SITE) return ''; const l = sorted().filter(q => q[1]).slice(0, 3); return `<div class="frhome"><button data-fr="open" class="bagrow"><b>Friends</b><small>${asks.size ? asks.size + (asks.size > 1 ? ' requests' : ' request') : online.size ? online.size + ' online' : my.l.length ? 'Nobody online' : 'Add friends'}</small></button>${l.length ? `<ul class="frl">${l.map(([f, v]) => `<li class="on">${face(f)}<span><b>${esc(f.n)}</b><small>${status(f, v)}</small></span>${joinBtn(f, v) || `<button data-fr="invite" data-id="${f.id}" aria-label="Invite ${esc(f.n)}">Invite</button>`}</li>`).join('')}</ul>` : ''}</div>`; }
  function lobby() { if (!G.room || G.watch) return ''; const h = hubbers(); return `<div class="frlobby">${SITE ? '<button data-fr="open">Invite friends</button>' : ''}<button data-fr="hub">Go to the hub</button></div>${h.length ? `<p class="fine">${h.length > 2 ? h.length + ' players are' : esc(h.join(' and ')) + (h.length > 1 ? ' are' : ' is')} in the hub. The match brings everyone back when it starts.</p>` : ''}`; }
  const sig = () => G.g ? G.g.ph === 'lobby' ? hubbers().join() : '' : [asks.size, my.l.length, size[OPEN], ...[...online].map(([id, v]) => id + JSON.stringify(v))].join();

  link(); dial(); setInterval(tick, 250);
  return { openRooms, get crowd() { return size[OPEN] | 0; }, home, lobby, sig, pair, visit, hubMatch, ask: question, live: l => { if (up && l.length) ws.send(JSON.stringify({ live: l.slice(0, 8) })); }, lives, send: o => { if (up) ws.send(JSON.stringify(o)); }, get state() { return { my, online, asks, qs, up }; } };
})();
ui(true);
