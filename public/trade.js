/* Crate Clash trading: the window where players choose skins, for trades and for wagers. swap.js does the moving. Load after swap.js.
     Trade.open(swapId, name)            ask one person, or without arguments show who is here
     Trade.wager(swapIds, game, names)   everyone puts in skins, winner takes all. Resolves to the deal when play may begin, else null.
                                         The invited pages see the same window; there, watch Swap.on(fn) for deal.ph 'play' and deal.game */
'use strict';
const Trade = window.Trade = (() => {
  const MAX = 20, STEP = 60, WAIT = 2000, btn = $('tradeb'), dlg = document.createElement('dialog'), bar = document.createElement('div'); dlg.id = 'trade'; dlg.setAttribute('aria-labelledby', 'trh'); bar.id = 'tradeask'; bar.hidden = true; bar.setAttribute('role', 'alert'); document.body.append(dlg, bar);
  let cur = null, sel = new Set(), more = STEP, note = '', hot = 0, hotT = 0, asked = null, tried = 0, lists = '';
  const many = n => n + (n === 1 ? ' skin' : ' skins'), sum = l => l.reduce((s, i) => s + i.v, 0), li = (i, attr = '') => `<li style="--c:${(RAR[i.k] || RAR[0])[1]}"${attr}>${Inventory.face(i)}</li>`;
  /* trading is for the lobbies and the end of a match, never while something is being played */
  const free = () => Show.on || !!G.room && !!G.g && (G.g.ph === 'lobby' || G.g.ph === 'final');
  const live = () => cur && /ask|offer|hold/.test(cur.ph), mate = d => d.ps.filter((_, i) => i !== d.me), names = d => mate(d).map(p => p.n).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const WHY = { busy: 'They are busy right now. Try again in a moment.', away: 'They are not connected right now.', calm: 'You asked them just now. Give them a moment.', self: 'That is you, in another tab of this browser.', offline: 'Not connected yet. Try again in a moment.', declined: 'said no', left: 'left before it was finished', late: 'It took too long, so it was called off.', cancelled: 'It was called off.', missing: 'One of the skins was no longer there, so nothing moved.', room: 'An inventory is too full, so nothing moved.', restart: 'The server restarted, so nothing moved.' };
  const whyText = d => d.why === 'declined' ? `${names(d)} said no${d.ps.length > 2 ? ', or one of them did' : ''}.` : d.why === 'left' ? 'Someone left before it was finished, so nothing moved.' : WHY[d.why] || 'Nothing moved.';

  /* ---------- screens ---------- */
  const head = (t, close = 'Close') => `<header><h2 id="trh">${t}</h2><button data-tr="close">${close}</button></header>`;
  function peopleHTML() {
    const l = Swap.here(); return `${head('Trade skins')}<p class="lead">Pick someone. You both choose skins, and nothing moves until you both confirm.</p>${note ? `<p class="tnote" role="status">${esc(note)}</p>` : ''}
    ${l.length ? `<ul class="tpeople">${l.map(p => `<li><b>${esc(p.n)}</b><button class="big" data-tr="ask" data-id="${p.id}" data-n="${esc(p.n)}" ${tried ? 'disabled' : ''}>Trade</button></li>`).join('')}</ul>` : `<p class="none">${Swap.up ? 'Nobody else is here yet. Send a friend your invite link to trade with them.' : 'Connecting...'}</p>`}`;
  }
  function askHTML(d) { return `${head(esc(d.game && d.kind === 'wager' ? d.game + ' wager' : 'Trade skins'), 'Cancel')}<p class="none">Waiting for ${esc(names(d))} to answer...</p>`; }
  function side(d, p, me) {
    return `<section class="${p.ok ? 'ok' : ''}" aria-label="${me ? 'You' : esc(p.n)}"><h3>${d.kind === 'wager' ? (me ? 'Your stake' : esc(p.n) + "'s stake") : me ? 'You give' : esc(p.n) + ' gives'}<span>${p.items.length ? usd(sum(p.items)) : ''}</span></h3>
    ${p.items.length ? `<ul class="tgrid">${p.items.map(i => li(i, me ? ` data-tr="pick" data-id="${esc(i.id)}" role="button" tabindex="0" aria-label="Take ${esc(i.key.slice(i.key.indexOf('/') + 1))} back"` : '')).join('')}</ul>` : `<p class="none">${me ? 'Tap your skins below to add them' : 'Nothing yet'}</p>`}<p class="tstate">${p.away ? 'Lost connection, waiting...' : p.ok ? 'Confirmed' : me ? 'Not confirmed' : 'Still choosing'}</p></section>`;
  }
  function offerHTML(d) {
    const me = d.ps[d.me], them = mate(d), wager = d.kind === 'wager', get = them.flatMap(p => p.items), wait = hot > performance.now(), empty = wager ? d.ps.some(p => !p.items.length) : !me.items.length && !get.length, bag = Inventory.all().filter(i => !sel.has(i.id)), moving = d.ph === 'hold';
    const deal = empty ? (wager ? 'Everyone has to put in at least one skin.' : 'Add a skin, or wait for theirs.') : wager ? `The winner takes all ${many(me.items.length + get.length)}, worth ${usd(sum(me.items) + sum(get))}.` : `You give ${me.items.length ? many(me.items.length) + ' worth ' + usd(sum(me.items)) : 'nothing'} and get ${get.length ? many(get.length) + ' worth ' + usd(sum(get)) : 'nothing'}.`;
    return `${head(esc(wager ? (d.game || 'Game') + ' wager' : 'Trade with ' + names(d)), 'Cancel')}
    <div class="tscroll"><div class="tsides">${side(d, me, true)}${them.map(p => side(d, p, false)).join('')}</div>
    <h3>Your skins</h3>${bag.length ? `<ul class="tgrid tbag">${bag.slice(0, more).map(i => li(i, ` data-tr="pick" data-id="${esc(i.id)}" role="button" tabindex="0"`)).join('')}</ul>${bag.length > more ? `<button data-tr="more">Show ${Math.min(STEP, bag.length - more)} more</button>` : ''}` : `<p class="none">${sel.size ? 'Everything you own is on the table.' : 'You have no skins yet. Win a minigame round or open a case.'}</p>`}</div>
    <footer><p role="status">${note ? `<b class="tnote">${esc(note)}</b> ` : ''}${Swap.up ? moving ? 'Moving the skins...' : deal : 'Connection lost. Reconnecting...'}</p><button class="big${me.ok ? ' alt' : ''}" data-tr="ok" ${moving || empty || wait || !Swap.up ? 'disabled' : ''}>${moving ? 'Moving...' : me.ok ? 'Change my mind' : wait ? 'Check the change' : wager ? 'Confirm stake' : !get.length && me.items.length ? 'Give for nothing' : 'Confirm trade'}</button></footer>`;
  }
  function doneHTML(d) {
    const good = d.res === 'swap'; return `${head(good ? 'Trade complete' : 'Trade called off')}${good ? d.gain && d.gain.length ? `<p class="lead">You got ${many(d.gain.length)} worth ${usd(sum(d.gain))}.</p><div class="tscroll"><ul class="tgrid">${d.gain.map(i => li(i)).join('')}</ul></div>` : '<p class="lead">Your skins are theirs now.</p>' : `<p class="none">${esc(whyText(d))}</p>`}`;
  }
  function draw() {
    if (!dlg.open) return; const s = dlg.querySelector('.tscroll'), top = s ? s.scrollTop : 0, a = dlg.contains(document.activeElement) && document.activeElement.dataset, f = a && a.tr ? `[data-tr="${a.tr}"]${a.id ? `[data-id="${CSS.escape(a.id)}"]` : ''}` : '';
    dlg.innerHTML = !cur ? peopleHTML() : cur.ph === 'ask' ? askHTML(cur) : cur.ph === 'done' ? doneHTML(cur) : offerHTML(cur); const n = dlg.querySelector('.tscroll'); if (n) n.scrollTop = top; const e = f && dlg.querySelector(f); if (e && !e.disabled) e.focus({ preventScroll: true });
  }
  function show() { for (const o of document.querySelectorAll('dialog[open]')) if (o !== dlg) o.close(); clearInput(); if (!dlg.open) dlg.showModal(); draw(); }
  function reset(d) { cur = d; sel = new Set(); more = STEP; note = ''; hot = 0; }

  /* ---------- asking and answering ---------- */
  async function begin(to, kind, game, n) {
    if (live() || tried || !Swap.site) return null; tried = 1; note = ''; draw();
    try { const d = await Swap.start({ to, kind, game, names: n }); tried = 0; const o = Swap.deals.get(d); if (o && o.ph !== 'done' && !live()) { reset(o); show(); } return d; } catch (e) { tried = 0; note = WHY[e.why] || 'That did not work. Try again.'; if (dlg.open) draw(); else toast(note); return null; }
  }
  function open(id, n) { if (!Swap.site) return toast('Trading works on the game\'s own website'); if (live()) return show(); if (!free()) return toast('You can trade in a lobby or after the match'); reset(null); show(); if (id) begin([id], 'trade', '', n ? { [id]: n } : {}); }
  async function wager(ids, game, n = {}) { const d = await begin(ids, 'wager', game, n); return d && new Promise(f => { const look = o => { if (o.d !== d || o.ph !== 'play' && o.ph !== 'done') return false; stop(); f(o.ph === 'play' ? o : null); return true; }, stop = Swap.on(look), o = Swap.deals.get(d); if (o) look(o); else { stop(); f(null); } }); }
  function banner(d) { asked = d; if ($('inv').open) $('inv').close(); const n = d.ps[0].n; bar.innerHTML = `<p><b>${esc(n)}</b> ${d.kind === 'wager' ? 'wants to play ' + esc(d.game || 'a game') + ' for skins' : 'wants to trade skins'}</p><button class="big" data-tr="yes">Accept</button><button data-tr="nope">Decline</button>`; bar.hidden = false; Snd.coin(1); buzz(60); }
  const unask = () => { asked = null; bar.hidden = true; };

  function change(d, was) {
    if (d.ph === 'ask' && !d.ps[d.me].in) { if (!was) { if (asked || live() || !free() || Show.hides && Show.hides(d.ps[0].id)) Swap.answer(d.d, false, 'busy'); else banner(d); } return; }
    if (asked && asked.d === d.d && d.ph !== 'ask') unask();
    if (d.ph === 'ask' || d.ph === 'offer' || d.ph === 'hold') {
      if (!free() && d.ph !== 'hold') return Swap.cancel(d.d);
      if (!cur || cur.d !== d.d) { reset(d); sel = new Set(d.ps[d.me].items.map(i => i.id)); return show(); }
      const theirs = o => JSON.stringify(mate(o).map(p => p.items)); if (d.ph === 'offer' && theirs(cur) !== theirs(d)) { if (cur.ps[cur.me].ok) note = 'The offer changed, so check it and confirm again.'; hot = performance.now() + WAIT; clearTimeout(hotT); hotT = setTimeout(draw, WAIT + 20); }
      cur = d; if (dlg.open) draw(); else show(); return;
    }
    const mine = cur && cur.d === d.d; if (d.ph === 'play') { if (mine) { reset(null); dlg.close(); } return; } if (d.ph !== 'done') return;
    if (mine && d.kind === 'trade' && dlg.open) { cur = d; if (d.res === 'swap') Snd.land(Math.max(0, ...d.gain.map(i => i.k))); draw(); return; } if (mine) { reset(null); dlg.close(); }
    /* closed with no window open: a wager, or a trade finished after a reload */
    if (d.kind === 'wager') toast(d.res === 'back' ? (was === 'play' || !was ? 'The wager had no winner, so everyone has their own skins back' : whyText(d)) : d.gain.length ? `You won the wager: ${many(d.gain.length)} worth ${usd(sum(d.gain))}` : 'You lost the wager'); else if (mine || !was || d.res === 'swap') toast(d.res === 'swap' ? `Trade complete. You got ${many(d.gain.length)}.` : whyText(d));
  }
  Swap.on(change);

  /* ---------- hands ---------- */
  function pick(id) { if (!cur || cur.ph !== 'offer') return; if (sel.has(id)) sel.delete(id); else { if (sel.size >= MAX) { note = `You can put in ${MAX} skins at most.`; return draw(); } sel.add(id); } note = ''; Snd.tick(); Swap.offer(cur.d, [...sel]); }
  function quit() { if (live() && cur.ph !== 'hold') { const d = cur.d; reset(null); Swap.cancel(d); } if (cur && cur.ph === 'done') reset(null); }
  function press(e) {
    if (e.target === dlg) { if (!live()) dlg.close(); return; } const b = e.target.closest('[data-tr]'); if (!b || b.disabled) return; const { tr, id, n } = b.dataset;
    if (tr === 'close') { if (!cur || cur.ph !== 'hold') dlg.close(); } else if (tr === 'ask') begin([id], 'trade', '', { [id]: n }); else if (tr === 'pick') pick(id); else if (tr === 'more') { more += STEP; draw(); }
    else if (tr === 'ok') { note = ''; Swap.ok(cur.d, !cur.ps[cur.me].ok); } else if (tr === 'yes' && asked) { const d = asked.d; unask(); Swap.answer(d, true); } else if (tr === 'nope' && asked) { const d = asked.d; unask(); Swap.answer(d, false); }
  }
  dlg.addEventListener('click', press); bar.addEventListener('click', press); btn.addEventListener('click', () => { btn.blur(); open(); });
  dlg.addEventListener('cancel', e => { if (cur && cur.ph === 'hold') e.preventDefault(); }); dlg.addEventListener('close', () => { quit(); clearInput(); });
  for (const n of ['keydown', 'keyup']) dlg.addEventListener(n, e => { e.stopPropagation(); if (n === 'keydown' && /^(Enter|Space)$/.test(e.code) && e.target.getAttribute('role') === 'button') { e.preventDefault(); e.target.click(); } });
  setInterval(() => {
    const f = free(); btn.hidden = !Swap.site || !f || !(Show.on ? Show.state.room : G.room); if (!f) { if (live() && cur.ph !== 'hold') { dlg.close(); toast('The match started, so the trade was called off'); } else if (dlg.open && !live()) dlg.close(); if (asked) { const d = asked.d; unask(); Swap.answer(d, false, 'busy'); } }
    if (dlg.open) { const s = [Swap.up, !cur && Swap.here().map(p => p.id + p.n).join()].join(); if (s !== lists) { lists = s; draw(); } }
  }, 400);
  return { open, wager, get deal() { return cur; } };
})();
