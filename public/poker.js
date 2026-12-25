/* Crate Clash poker: the room in the hub and the screen at a table. The cards, the clock and the bots are on the server (/poker.js), so
   this page only knows its own cards and those already turned over. Load after hub.js and before showroom.js; swap.js, trade.js,
   stakes.js and inventory.js are used once the page has loaded.
   Coins, and skins staked alone against bots, are taken here with Stakes.take and kept in localStorage.ccPoker under the game's id
   until the server says how it ended. Skins staked between friends are held by swap.js, and the server names the winner itself. */
'use strict';
const Poker = window.Poker = (() => {
  const SEATS = 6, BUYS = [50, 100, 250, 500, 1000, 2500, 5000], HOUSE = .9, FELT = '#1d5a42', WOOD = '#3a2418', GOLD = '#d9a52a', num = n => n.toLocaleString('en-US'), touch = matchMedia('(pointer:coarse)').matches;
  const T = []; let ws = null, up = false, tries = 0, next = 0, heard = 0, room = '', stolen = false, near = false, cur = -1, mode = null, bet = null, raise = 0, turnKey = '', done = null, sure = false, handled = '', seenBoard = [0, ''], got = 0, wasTurn = '';

  /* ---------- stakes of unfinished games ---------- */
  const load = () => { try { const o = JSON.parse(localStorage.ccPoker || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } }, save = o => { try { localStorage.ccPoker = JSON.stringify(o); return true; } catch { return false; } };
  const fresh = () => { if (window.Show && Show.on && Show.refresh) Show.refresh(); };
  /* the game starts once the stake is stored for good, also in an account */
  const staked = gid => Account.sure().then(y => { const q = load()[gid]; if (q) send(y ? { t: 'staked', gid, v: Stakes.value(q.bet) } : { t: 'fail', gid }); });
  function takeStake(t) {
    const own = t.mode === 'coins' ? { coins: t.buy, ids: [] } : { ids: picker().get().ids, coins: 0 }; if (t.mode === 'skins' && !own.ids.length) return send({ t: 'fail', gid: t.gid }); const b = Stakes.take(own); if (!b) return send({ t: 'fail', gid: t.gid, why: t.mode });
    if (!save({ ...load(), [t.gid]: { bet: b, t: Date.now() } })) { Stakes.pay(b, 1); return send({ t: 'fail', gid: t.gid }); } fresh(); staked(t.gid);
  }
  /* the first to remove the record pays it, so nothing is paid twice */
  function result(gid, r) {
    if (r === 'live') return; const o = load(), q = o[gid]; if (!q || !q.bet) return; delete o[gid]; if (!save(o)) return; const mult = r === 'back' ? 1 : +r || 0, paid = Stakes.pay(q.bet, mult, 'casino'); fresh(); done = { mult, bet: q.bet, paid, back: r === 'back' };
    if (mult > 1) { Snd.win(); buzz(60); } else if (!mult) Snd.lose(); if (cur < 0) toast(r === 'back' ? 'Your poker stake is back' : mult ? 'You won at poker: ' + gain() : 'You lost your poker stake'); draw();
  }
  const gain = () => done.bet.skins.length ? usd(Stakes.value(done.bet) * (done.mult - 1) / Stakes.RATE) + ' of skins' : num(done.paid.coins - done.bet.coins) + ' coins';
  const picker = () => bet || (bet = Stakes.picker(() => draw()));

  /* ---------- connection: open in the poker room, or while a stake is waiting for its result ---------- */
  const send = o => { if (!up || ws.readyState !== 1) return false; ws.send(JSON.stringify(o)); return true; };
  const inHub = () => !!window.Show && Show.on, seated = () => T.some(t => t && t.me >= 0), held = () => Inventory.holds().some(h => h.game === 'Poker'), waiting = () => Object.keys(load()).length > 0;
  const wantRoom = () => inHub() && Show.state.code && (near || cur >= 0 || seated() || waiting() || held()) ? Show.state.code : '';
  function dial() {
    const s = ws = new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}/poker`); heard = performance.now(); room = wantRoom();
    s.onopen = () => { if (s !== ws) return; s.send(JSON.stringify({ t: 'hi', key: Swap.key, room, n: myName(), l: Object.keys(load()) })); };
    s.onmessage = e => { if (s !== ws) return; heard = performance.now(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'hi') { up = true; tries = 0; draw(); } else if (m.t === 'res') result(m.gid, m.r); else if (m.t === 'table') table(m); };
    s.onclose = e => { if (s !== ws) return; ws = null; up = false; next = performance.now() + Math.min(8000, 400 * 2 ** tries++) + Math.random() * 400; if (e.code === 4005) { stolen = true; if (cur >= 0) { toast('Poker is open in another tab'); shut(); } T.length = 0; } draw(); };
  }
  function tick() {
    if (!Swap.site) return; if (cur >= 0 && T[cur] && T[cur].ph === 'open') draw(); /* coins or skins may have changed */ const t = performance.now(), r = wantRoom(), want = !stolen && Account.ready && (r || waiting()); if (ws && t - heard > 20000) { const s = ws; s.onclose({}); s.close(); } if (!ws && want && t > next) dial();
    else if (ws && up && !want) { const s = ws; ws = null; up = false; s.close(); T.length = 0; } else if (up && r !== room) { room = r; if (!r) T.length = 0; send({ t: 'room', room: r }); }
  }

  /* ---------- a table changed ---------- */
  function table(m) {
    const old = T[m.i]; T[m.i] = m; m.at = performance.now(); if (m.me >= 0 && inHub()) {
      if (cur !== m.i) open(m.i); if (m.ph === 'stake' && m.seats[m.me] && !m.seats[m.me].ready) stake(m); if (m.can && wasTurn !== m.hands + '.' + m.board.length + '.' + m.pot) { wasTurn = m.hands + '.' + m.board.length + '.' + m.pot; Snd.coin(1); buzz(30); }
    }
    if (cur !== m.i) return; if (m.ph === 'stake' && old && old.ph !== 'stake') done = null; if (m.ph === 'over' && old && old.ph === 'play' && m.mode === 'free' && m.me >= 0) m.champ === m.seats[m.me].n ? Snd.win() : Snd.lose(); if (mode) { mode.noExit = playing(m); sit(m); } draw();
  }
  const playing = t => t.me >= 0 && t.ph !== 'open' && !(t.seats[t.me].out || t.ph === 'over');
  const people = t => t.seats.filter(s => s && !s.bot), friends = t => t.mode === 'skins' && people(t).length > 1;
  async function stake(t) {
    if (handled === t.gid) { if (load()[t.gid]) staked(t.gid); return; } handled = t.gid; if (!friends(t)) return takeStake(t); if (t.host !== t.seats[t.me].id) return;
    const l = people(t).filter(s => s.id !== t.host), d = await Trade.wager(l.map(s => s.id), 'Poker', Object.fromEntries(l.map(s => [s.id, s.n]))); if (!d) send({ t: 'fail', gid: t.gid });
  }
  /* everyone's skins are set aside: any of the pages may tell the poker table, which checks it with swap.js on the server */
  addEventListener('load', () => { if (window.Swap) { Swap.on(d => { if (d.game === 'Poker' && d.ph === 'play') { const go = n => { if (!send({ t: 'deal', d: d.d }) && n) setTimeout(go, 700, n - 1); }; go(20); } }); setInterval(tick, 500); setInterval(() => { if (up && ws.readyState === 1) ws.send('ping'); }, 7000); } });

  /* ---------- the screen ---------- */
  const box = document.createElement('div'); box.id = 'poker'; box.hidden = true; box.tabIndex = -1; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Poker table'); document.body.append(box);
  function open(i) { if (!Swap.site) return toast('Poker works on the game\'s own website'); stolen = false; cur = i; done = null; sure = false; if (!mode) mode = Hub.take({ id: 'poker', bare: true, noStick: true, covers: true, exit: 'Leave the table', move() { }, leave: gone }); const t = T[i]; mode.noExit = !!t && playing(t); box.hidden = false; box.innerHTML = ''; draw(); box.focus({ preventScroll: true }); tick(); }
  /* the thing next to each table: take a free seat, or watch when a game is on */
  function come(i) { const t = T[i]; open(i); if (cur !== i) return; const k = t && t.ph === 'open' && t.me < 0 ? t.seats.indexOf(null) : -1; if (k >= 0) send({ t: 'sit', i, k }); }
  function gone() { const i = cur, t = T[i]; mode = null; cur = -1; box.hidden = true; sure = false; Hub.share('pk', null); const p = tables[i]; if (Hub.me && p) { [Hub.me.x, Hub.me.z] = p.at(0, 4.6); Hub.me.y = 0; } if (t && t.me >= 0 && inHub() && !playing(t)) { send({ t: 'up' }); t.me = -1; } }
  const shut = () => { if (mode) Hub.release(mode); };
  function sit(t) { if (!Hub.me) return; const q = Hub.peers('pk').find(p => p.me); if (t.me < 0) { if (q) Hub.share('pk', null); return; } if (q && q.v[0] === t.i && q.v[1] === t.me) return; const c = chair(t.me), p = tables[t.i]; [Hub.me.x, Hub.me.z] = p.at(c[0], c[1]); Hub.me.y = 0; Hub.me.vx = Hub.me.vz = 0; Hub.me.ang = p.rot + Math.atan2(-c[0], -c[1]); Hub.share('pk', [t.i, t.me]); }

  const SUIT = ['spades', 'hearts', 'diamonds', 'clubs'], RANK = ['A', 2, 3, 4, 5, 6, 7, 8, 9, 10, 'J', 'Q', 'K'];
  const card = (c, cls = '') => { const s = Math.floor(c / 13); return `<li class="card s${s} ${cls}"><b>${RANK[c % 13]}</b><i aria-hidden="true">${'♠♥♦♣'[s]}</i><span class="sr">${SUIT[s]}</span></li>`; }, back = '<li class="card back"><span class="sr">Hidden card</span></li>';
  const coin = '<i class="coin" aria-hidden="true"></i>', set = (id, html) => { const e = $(id); if (e && e.src0 !== html) { e.src0 = html; e.innerHTML = html; return true; } return false; };
  const forWhat = t => t.mode === 'free' ? 'For fun' : t.mode === 'coins' ? num(t.buy) + ' coins each' : 'For skins';
  function seatHTML(t, k) {
    const s = t.seats[k], slot = t.me >= 0 ? (k - t.me + SEATS) % SEATS : k; if (!s) return `<div class="pseat p${slot} empty">${t.ph === 'open' ? `<button data-pk="sit" data-k="${k}">Sit here</button>` : ''}</div>`;
    const inGame = s.chips !== undefined, turn = t.ph === 'play' && t.turn === k, cards = Array.isArray(s.cards) ? s.cards.map(c => card(c)).join('') : s.cards ? back + back : '';
    return `<div class="pseat p${slot}${turn ? ' turn' : ''}${s.fold || s.out ? ' dim' : ''}${s.won ? ' won' : ''}${k === t.me ? ' me' : ''}"><ul class="pcards${s.cards ? '' : ' none'}">${cards}</ul><div class="pwho"><b>${esc(s.n)}${s.btn ? ' <em title="Dealer">D</em>' : ''}</b><span>${s.out && !s.live ? 'Out' : inGame ? num(s.chips) : s.away ? 'Away' : t.ph === 'stake' ? (s.ready || s.bot ? 'Ready' : 'Staking...') : k === t.me ? 'You' : t.host === s.id ? 'Host' : 'Ready'}</span>${turn ? '<u class="ptime"><s></s></u>' : ''}</div>
    <p class="plast">${s.won ? 'Wins ' + num(s.won) : s.away && inGame ? 'Away' : esc(s.last || '')}</p>${s.bet ? `<p class="pbet">${num(s.bet)}</p>` : ''}</div>`;
  }
  function feltHTML(t) {
    const b = t.board || [], key = t.i + '.' + t.hands, from = seenBoard[1] === key ? seenBoard[0] : 0; seenBoard = [b.length, key]; const c = t.champ, mid = t.ph === 'open' ? `<p class="pmsg">${t.me < 0 ? 'Take a seat to play' : people(t).length < 2 ? 'Friends in this hub can walk up and sit down' : 'Waiting for the host to start'}</p>` : t.ph === 'stake' ? '<p class="pmsg">Everyone is putting in their stake...</p>' : t.ph === 'over' ? `<p class="pmsg big2">${c ? esc(c) + ' wins the table' : 'The game ended without a winner'}</p>` : '';
    return `<div class="poval"></div><div class="pmid">${b.length ? `<ul class="pboard">${b.map((x, i) => card(x, i >= from ? 'new' : '')).join('')}</ul>` : ''}${t.pot ? `<p class="ppot">Pot <b>${num(t.pot)}</b></p>` : ''}${mid}</div>${t.seats.map((_, k) => seatHTML(t, k)).join('')}`;
  }
  /* the row of buttons under the table */
  function controls(t) {
    if (t.ph === 'open') { if (t.me < 0) return `<p class="phand">${T[cur].seats.includes(null) ? 'Pick a free seat' : 'This table is full'}</p>`; const w = why(t); return t.host !== t.seats[t.me].id ? '<p class="phand">The host chooses the stake and starts the game</p>' : `<button class="big" data-pk="start" ${w ? 'disabled' : ''}>${w || (t.mode === 'coins' ? `Start for ${num(t.buy)} coins` : t.mode === 'free' ? 'Start for fun' : friends(t) ? 'Start and choose stakes' : 'Start with these skins')}</button>`; }
    if (t.ph === 'over') return t.me >= 0 ? '<button class="big" data-pk="again">Back to the table</button>' : ''; if (t.ph !== 'play') return ''; const me = t.me >= 0 && t.seats[t.me]; if (!me) return '<p class="phand">You are watching</p>'; if (me.out && !me.live) return '<p class="phand">You are out. You can keep watching or leave</p>';
    const h = `<p class="phand" role="status">${t.hand ? esc(t.hand) : ''}</p>`, o = t.can; if (!o) return h; const all = me.chips + me.bet;
    return `${h}<div class="pacts">${o.call ? '<button class="big alt" data-pk="fold">Fold</button>' : ''}<button class="big${o.call ? '' : ' alt'}" data-pk="call">${o.call ? (o.call === me.chips ? 'All in ' : 'Call ') + num(o.call) : 'Check'}</button>${o.max ? `<button class="big" data-pk="raise" id="praise">${raiseText(t)}</button>` : ''}</div>
    ${o.max > o.min ? `<div class="praise"><input id="pslide" type="range" min="${o.min}" max="${o.max}" value="${raise}" aria-label="Bet size"><div>${[['min', 'Least'], ['half', 'Half pot'], ['pot', 'Pot'], ['max', o.max >= all ? 'All in' : 'Most']].map(([k, n]) => `<button data-pk="size" data-k="${k}">${n}</button>`).join('')}</div></div>` : ''}`;
  }
  const curBet = t => Math.max(0, ...t.seats.map(s => s && s.bet || 0)), raiseText = t => { const s = t.seats[t.me]; return raise >= s.chips + s.bet ? 'All in ' + num(raise) : (curBet(t) ? 'Raise to ' : 'Bet ') + num(raise); };
  const why = t => people(t).length + (friends(t) ? 0 : t.bots) < 2 ? 'Add a bot or wait for a friend' : t.mode === 'coins' && Shop.coins < t.buy ? 'Not enough coins' : t.mode === 'skins' && !friends(t) && !picker().get().ids.length ? 'Pick skins to stake' : '';
  const seg = (name, l, now, off = () => false) => `<div class="seg" role="group" aria-label="${name}">${l.map(([v, n]) => `<button data-pk="set" data-f="${name}" data-v="${v}" aria-pressed="${String(v) === String(now)}" ${off(v) ? 'disabled' : ''}>${n}</button>`).join('')}</div>`;
  function sideHTML(t) {
    const host = t.me >= 0 && t.host === t.seats[t.me].id, n = people(t).length, fr = friends(t), bots = fr ? 0 : Math.min(t.bots, SEATS - n), prize = (n + bots * HOUSE) * t.buy;
    if (t.ph === 'open' && host) return `<h2>Set up the table</h2><span class="lb">Play for</span>${seg('mode', [['coins', 'Coins'], ['skins', 'Skins'], ['free', 'Fun']], t.mode)}
      ${t.mode === 'coins' ? `<span class="lb">Everyone pays</span>${seg('buy', BUYS.map(b => [b, num(b)]), t.buy, b => b > Shop.coins)}` : ''}${fr ? '' : `<span class="lb">Bots</span>${seg('bots', [0, 1, 2, 3, 4, 5].map(b => [b, b]), t.bots)}`}
      <p class="lead">${t.mode === 'coins' ? `The last player with chips wins ${coin} <b>${num(Math.floor(prize))}</b> coins.` : t.mode === 'free' ? 'Nothing is at stake. Everyone starts with 1,000 chips.' : fr ? 'Everyone picks the skins they want to put in, and gets 10 chips for every dollar. The last player with chips wins every skin.' : `You get 10 chips for every dollar of skins, and each bot gets as many. Win, and your skins come back with ${((bots * HOUSE)).toFixed(1).replace('.0', '')} times their value in new skins and change.`}</p>${t.mode !== 'free' && bots ? '<p class="fine">A bot adds 90% of a stake to the prize.</p>' : ''}`;
    if (t.ph === 'open') return `<h2>${forWhat(t)}</h2><p class="lead">${t.host ? `${esc((t.seats.find(s => s && s.id === t.host) || {}).n || 'The host')} is setting up this table.` : 'The first to sit down sets up the table.'}</p>`;
    return `<h2>${forWhat(t)}</h2>${t.bb ? `<dl><dt>Blinds</dt><dd>${num(t.sb)} and ${num(t.bb)}</dd><dt>They go up in</dt><dd>${t.up} ${t.up === 1 ? 'hand' : 'hands'}</dd><dt>Hand</dt><dd>${t.hands}</dd>${t.mode === 'coins' ? `<dt>The winner gets</dt><dd>${num(Math.floor(t.prize * t.buy))} coins</dd>` : t.mode === 'skins' ? t.prize ? `<dt>Profit if you win</dt><dd>${(t.prize - 1).toFixed(1).replace('.0', '')}× your stake</dd>` : '<dt>The winner gets</dt><dd>every staked skin</dd>' : ''}</dl>` : ''}`;
  }
  const RULES = `<details><summary>How to play</summary><p>Everyone gets two cards that only they can see. Five more are dealt face up for everyone: three, then one, then one. Your best five of the seven make your hand.</p><p>Before and after each deal you can check or call to stay in, raise to make it dearer, or fold to give up the hand. If everyone else folds, you take the pot without showing. When your chips are gone you are out, and the last player left wins.</p><p>If you lose your connection, your turns are folded for you. In a game with friends, being away for a minute gives up your seat. Alone against bots, the game waits ten minutes for you.</p>${touch ? '' : '<p>Keys: F folds, C checks or calls, R raises.</p>'}</details>
    <details><summary>Which hand wins</summary><ol>${['Royal flush: ten to ace in one suit', 'Straight flush: five in a row in one suit', 'Four of a kind', 'Full house: three of a kind and a pair', 'Flush: five of one suit', 'Straight: five in a row', 'Three of a kind', 'Two pair', 'Pair', 'High card'].map(s => `<li>${s}</li>`).join('')}</ol></details><p class="fine">Skins and coins are part of the game only. They cannot be bought with money or cashed out.</p>`;
  function outcomeHTML(t) {
    if (!done || t.ph === 'play' && t.me >= 0 && !t.seats[t.me].out) return ''; const { mult, bet: b, paid } = done; if (done.back) return `<h2>Your stake is back</h2><p>${esc(t.note || 'The game did not go ahead.')}</p>`; if (!mult) return `<h2>You lost ${esc(Stakes.text(b))}</h2>`;
    return `<h2>You won ${gain()}</h2>${b.skins.length ? `<p>Your own ${b.skins.length > 1 ? 'skins are' : 'skin is'} back too.</p><ul>${paid.won.map(i => `<li style="--c:${RAR[i.k][1]}"><img alt="" src="${iconURL(i.s)}"><b>${esc(SKINS[i.s][1])}</b><span>${usd(i.v)}</span></li>`).join('')}</ul>` : ''}`;
  }
  function draw() {
    if (cur < 0 || box.hidden) return; const t = T[cur], a = document.activeElement, f = a && box.contains(a) && a.dataset.pk ? `[data-pk="${a.dataset.pk}"]${a.dataset.k ? `[data-k="${a.dataset.k}"]` : ''}${a.dataset.v ? `[data-f="${a.dataset.f}"][data-v="${a.dataset.v}"]` : ''}` : a && a.id === 'pslide' ? '#pslide' : '';
    if (!$('pfelt')) box.innerHTML = `<header id="phead"></header><div class="pgrid"><section class="pplay"><div id="pfelt"></div><div id="pctl"></div></section><aside><div id="pout" role="status"></div><div id="pside"></div><div id="ppick" class="onlyskins"></div>${RULES}</aside></div>`;
    const live = t && playing(t) && t.ph === 'play'; set('phead', `<h1>Poker</h1><span class="amt">${coin}${num(Shop.coins)}<span class="sr"> coins</span></span>${sure && live ? `<span class="psure">${t.mode === 'free' ? 'Leave the game?' : 'Leave and lose your stake?'}</span><button data-pk="out">Leave</button><button data-pk="stay">Stay</button>` : `<button data-pk="leave" ${t && t.ph === 'stake' && t.me >= 0 && t.seats[t.me].ready ? 'disabled' : ''}>${t && t.me >= 0 ? 'Leave table' : 'Close'}</button>`}`);
    if (!t || !up) { set('pctl', `<p class="phand">${stolen ? 'Poker is open in another tab' : 'Connecting to the table...'}</p>`); if (!t) return; }
    if (t.can) { const k = [t.gid, t.hands, t.board.length, t.pot].join('.'); if (k !== turnKey) { turnKey = k; raise = t.can.min; } raise = clamp(raise, t.can.min, t.can.max); }
    got = performance.now(); set('pfelt', feltHTML(t)); if (up) set('pctl', (t.note && t.ph === 'open' ? `<p class="pnote" role="status">${esc(t.note)}</p>` : '') + controls(t)); set('pside', sideHTML(t)); const o = $('pout'); set('pout', outcomeHTML(t)); o.className = done && !done.back ? done.mult ? 'gain' : 'lost' : '';
    const own = t.ph === 'open' && t.mode === 'skins' && !friends(t) && t.me >= 0 && t.host === t.seats[t.me].id, pp = $('ppick'); pp.hidden = !own; if (own) pick(pp); clock();
    if (f && !box.contains(document.activeElement)) { const e = box.querySelector(f); if (e && !e.disabled) e.focus({ preventScroll: true }); else box.focus({ preventScroll: true }); } else if (!document.activeElement || document.activeElement === document.body) box.focus({ preventScroll: true });
  }
  /* a new picker whenever the inventory changed, since it remembers choosing coins once there was nothing else to choose */
  function pick(pp) { const sig = 'i' + Inventory.all().map(i => i.id).join(); if (pp.sig === sig && bet && bet.el.parentNode === pp) return; const same = bet && bet.sig === sig; if (!same) { bet = null; picker().sig = sig; } pp.sig = sig; const p = picker(); p.draw(); pp.replaceChildren(p.el.querySelector('[data-pick]') ? p.el : Object.assign(document.createElement('p'), { className: 'lead', textContent: 'You have no skins to stake yet. Win a round in a match or open a case.' })); if (!same) set('pctl', controls(T[cur])); }
  function clock() { const t = T[cur], e = box.querySelector('.ptime s'); if (!t || !e) return; const l = t.limit && t.left ? clamp((t.left - (performance.now() - t.at)) / t.limit, 0, 1) : 1; e.style.transform = `scaleX(${l})`; e.className = l < .25 ? 'low' : ''; }
  setInterval(() => { if (cur >= 0) clock(); }, 100);

  /* ---------- hands ---------- */
  function play(a) { const t = T[cur]; if (!t || !t.can) return; if (send({ t: 'act', h: t.hands, b: t.board.length, a, to: raise })) { t.can = null; Snd.tick(); draw(); } }
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-pk]'), t = T[cur]; if (!b || b.disabled) return; const { pk, k, f, v } = b.dataset;
    if (pk === 'leave') { if (t && playing(t)) { sure = true; draw(); box.querySelector('[data-pk=stay]')?.focus(); } else shut(); } else if (pk === 'stay') { sure = false; draw(); } else if (pk === 'out') { send({ t: 'up' }); if (t) t.me = -1; shut(); }
    else if (pk === 'sit') send({ t: 'sit', i: cur, k: +k }); else if (pk === 'set') { Snd.tick(); send({ t: 'set', [f]: f === 'mode' ? v : +v }); } else if (pk === 'start') { done = null; send({ t: 'start' }); } else if (pk === 'again') { done = null; send({ t: 'again' }); } else if (pk === 'fold' || pk === 'call' || pk === 'raise') play(pk);
    else if (pk === 'size' && t.can) { const o = t.can, me = t.seats[t.me], c = curBet(t), p = t.pot + o.call; raise = clamp(k === 'min' ? o.min : k === 'max' ? o.max : Math.round(c + p * (k === 'half' ? .5 : 1)), o.min, o.max); $('pslide').value = raise; $('praise').textContent = raiseText(t); }
  });
  box.addEventListener('input', e => { if (e.target.id !== 'pslide') return; raise = +e.target.value; $('praise').textContent = raiseText(T[cur]); });
  /* typing here must not walk the player around the hub */
  box.addEventListener('keydown', e => { if (e.code !== 'Escape') e.stopPropagation(); if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.type === 'text') return; const t = T[cur], a = { KeyF: 'fold', KeyC: 'call', KeyR: 'raise' }[e.code]; if (!a || !t || !t.can || a === 'fold' && !t.can.call || a === 'raise' && !t.can.max) return; e.preventDefault(); play(a); });

  /* ---------- the room in the hub: 24 wide, 30 deep, the entrance at +z ---------- */
  const tables = [], chair = k => { const a = k / SEATS * TAU; return [Math.sin(a) * 3.05, Math.cos(a) * 2.35]; };
  Hub.section('poker', {
    setup(p) {
      p.solid(0, -14.6, 24, .8, 6); for (const s of [-1, 1]) { p.solid(s * 11.6, 0, .8, 30, 6); p.solid(s * 9.2, 14.6, 4.4, .8, 1.1); }
      [[-5, -8, 0], [5, 0, 0], [-5, 7.5, 0]].forEach(([x, z, r], i) => { const q = tables[i] = p.sub(x, z, r); q.solid(0, 0, 3.6, 2.6, 1); q.thing({ id: 'table' + i, x: 0, z: 0, r: 4.6, label: () => { const t = T[i]; return t && t.ph !== 'open' && t.me < 0 ? 'Watch the poker game' : 'Sit down at poker'; }, use: () => come(i) }); });
    },
    still(p) {
      const D = p.draw; D('box', 0, .02, 0, 24, .04, 30, '#1b2a26'); D('box', 0, 3, -14.6, 24, 6, .8, '#24443a', .3); D('box', 0, 5.7, -14.1, 24, .16, .2, GOLD, .6); D('box', 0, .3, -14.1, 24, .6, .2, '#14201c'); for (const s of [-1, 1]) { D('box', s * 11.6, 3, 0, .8, 6, 30, '#24443a', .3); D('box', s * 11.1, 5.7, 0, .2, .16, 30, GOLD, .6); D('box', s * 9.2, .55, 14.6, 4.4, 1.1, .8, '#1b2a26'); D('box', s * 9.2, 1.14, 14.6, 4.4, .08, .9, GOLD, .4); for (const z of [-8, 2]) D('box', s * 11.05, 3.4, z, .12, 2, .5, '#ffd88a', 1); }
      /* the four suits on the back wall */
      [-6, -2, 2, 6].forEach((x, i) => { const c = i % 2 ? '#d8434a' : '#eef1f0', y = 3.2; if (i === 1) { D('box', x, y, -14.1, 1, 1, .1, c, .4, 0, 0, Math.PI / 4); for (const s of [-1, 1]) D('ball', x + s * .36, y + .36, -14.1, 1, 1, .1, c, .4); } else if (i === 3) D('box', x, y, -14.1, 1.15, 1.15, .1, c, .4, 0, 0, Math.PI / 4); else { D('box', x, y - .7, -14.1, .2, .7, .1, c, .4); if (i) { for (const [a, b] of [[-.42, -.1], [.42, -.1], [0, .5]]) D('ball', x + a, y + b, -14.1, .85, .85, .1, c, .4); } else { D('box', x, y + .1, -14.1, 1, 1, .1, c, .4, 0, 0, Math.PI / 4); for (const s of [-1, 1]) D('ball', x + s * .36, y - .26, -14.1, 1, 1, .1, c, .4); } } });
      for (const q of tables) { q.draw('box', 0, .03, 0, 8, .04, 6.8, '#4d1f28'); q.draw('cyl', 0, .4, 0, 1.6, .8, 1.2, '#22262b'); q.draw('cyl', 0, .88, 0, 5.2, .16, 3.8, WOOD); q.draw('cyl', 0, .97, 0, 4.7, .06, 3.3, FELT); q.draw('box', .95, 1.02, -.85, .4, .06, .54, '#74262a'); for (let i = 0; i < 3; i++) q.draw('cyl', -1.1 + i * .3, 1.04 + i * .02, -.85, .24, .1 + i * .04, .24, ['#b52b30', '#4b69ff', '#14181a'][i], .1); for (let k = 0; k < SEATS; k++) { const [x, z] = chair(k); q.draw('cyl', x, .46, z, .8, .12, .8, '#7a2630'); q.draw('box', x, .22, z, .14, .44, .14, '#22262b'); } }
    },
    draw(p) {
      tables.forEach((q, i) => { const t = T[i]; if (!t || !Hub.near(q.x, q.z, 26)) return; (t.board || []).forEach((c, k) => { const s = Math.floor(c / 13), x = -1 + k * .5; q.draw('box', x, 1.015, .05, .42, .02, .6, '#f4f2ec', .3); q.draw('box', x, 1.03, .05, .16, .01, .22, s === 1 || s === 2 ? '#c4252f' : '#14181a', .3); }); if (t.pot) for (let k = 0; k < Math.min(5, 1 + Math.floor(t.hands / 4)); k++) q.draw('cyl', 0, 1.04 + k * .07, .75, .28, .06, .28, k % 2 ? '#eef1f0' : '#b52b30', .1); });
    },
    words(p) { tables.forEach((q, i) => { const t = T[i]; if (!t || !Hub.near(q.x, q.z, 24)) return; const n = t.seats.filter(Boolean).length; q.say(t.ph === 'play' ? `${forWhat(t)}, pot ${num(t.pot)}` : t.ph === 'over' ? (t.champ ? t.champ + ' wins' : 'Game over') : n ? `${n} at the table` : 'Free table', 0, 2.9, 0, 15, t.ph === 'play' ? GOLD : INK); }); },
    enter() { near = true; tick(); }, leave() { near = false; }
  });
  Hub.wear('pk', { pose: () => ({ lift: .42, sit: 1, empty: true }) });
  Hub.onLeave(() => { near = false; });
  return { open, get tables() { return T; }, get at() { return cur; }, get up() { return up; }, _: { cut() { if (ws) ws.close(); } } };
})();
