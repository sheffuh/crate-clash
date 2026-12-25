/* Crate Clash casino: crash, roulette, wheel of fortune and blackjack, played against the house with skins or coins.
   In the hub, everyone at a game plays the same round: casino-live.js is the connection, and the server draws the results. "Alone",
   and outside the hub, the rounds are played right here. The odds of both are in casino-odds.js.
   Load after stakes.js, which takes the stake and pays the wins, and after those two. Casino.show('crash' | 'roulette' | 'wheel' | 'blackjack') opens it.
   Every game shows its odds. The house keeps a few percent on average, and it is a game currency only.
   A stake leaves the inventory before a game starts. Roulette and the wheel pay out before they start to spin, and an unfinished
   crash round or blackjack hand is kept in localStorage.ccCasino, so closing the page never loses or repeats a win. A bet at a shared
   table is kept there too, under its own id, until the server says how it ended. */
'use strict';
const Casino = (() => {
  const num = n => n.toLocaleString('en-US'), pct = p => (p * 100).toFixed(p < .1 ? 1 : 0) + '%', times = m => (m % 1 ? m.toFixed(2).replace(/0$/, '') : m) + '×';
  const { EDGE, TOP, GROW, crashPoint, climb, reach, least, POCKETS, hue, PAYS, WHEEL, BJ_BACK, rank, hand } = CasinoOdds, TINT = { 0: '#2b3236', 1.5: '#4b69ff', 2: '#8847ff', 3: '#d32ce6', 5: '#ffcf40' };
  const deal = (r = Stakes.rnd) => CasinoOdds.deal(r);
  /* plays the dealer's cards out and says what the stake pays */
  function judge(q) { if (CasinoOdds.contests(q.P, q.D)) CasinoOdds.dealer(q.D, q.deck); return CasinoOdds.worth(q.P, q.D); }

  /* ---------- saved data: open = the unfinished round of each game, and each bet at a shared table under its id, log = the latest results ---------- */
  let mem = { open: {}, log: {} }, works = true;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  function load() { if (works) try { const q = obj(JSON.parse(localStorage.ccCasino || '{}')); mem = { open: obj(q.open), log: obj(q.log) }; } catch { } return mem; }
  function save() { try { localStorage.ccCasino = JSON.stringify(mem); works = true; } catch { works = false; } }
  const note = (k, v) => { load(); mem.log[k] = [v, ...(Array.isArray(mem.log[k]) ? mem.log[k] : [])].slice(0, 12); save(); };
  const unfinished = k => { const o = load().open[k]; return o && o.bet && Array.isArray(o.bet.skins) ? o : null; };
  /* closes a round. Only the first caller gets it, so two tabs cannot both be paid */
  function finish(k, id) { load(); const o = mem.open[k]; if (!o || o.id !== id) return null; delete mem.open[k]; save(); return o; }

  /* ---------- screen ---------- */
  const box = document.createElement('dialog'); box.id = 'casino'; box.setAttribute('aria-label', 'Casino'); document.body.append(box);
  const NAMES = { crash: 'Crash', roulette: 'Roulette', wheel: 'Wheel of fortune', blackjack: 'Blackjack' };
  let game = 'crash', act = null, res = {}, pick = 'red', auto = '2', shownCoins = null, from = null;
  const bet = Stakes.picker(() => refresh());
  const coin = '<i class="coin" aria-hidden="true"></i>', amount = n => `<span class="amt">${coin}${num(n)}<span class="sr"> coins</span></span>`;
  /* while something is still spinning, the balance does not give the result away */
  const hold = () => { shownCoins = Shop.coins; }, let_go = () => { shownCoins = null; };
  const target = () => { const v = parseFloat(auto.replace(',', '.')); return v >= 1.01 ? Math.min(TOP, Math.floor(v * 100 + 1e-6) / 100) : 0; };
  const locked = () => !!act || !!unfinished(game) || live() && (!!record(game) || !!entry());

  /* ---------- the shared tables ---------- */
  let alone = false, bjTable = 0, spin = null, busy = '', drawnAs = null; const rounds = {};
  /* a round that was started alone is finished alone */
  const live = () => Tables.able && !alone && !act && !unfinished(game), tableNo = () => game === 'blackjack' ? bjTable : 0;
  const table = () => { const t = live() && Tables.view; return t && t.g === game && t.i === tableNo() ? t : null; }, entry = () => { const t = table(); return t ? t.bets.find(b => b.id === Tables.id) : null; };
  const records = () => Object.values(load().open).filter(o => o && o.live && o.bet && Array.isArray(o.bet.skins)), record = g => records().find(o => o.live === g);
  const secs = t => Math.max(0, Math.ceil((t.till - performance.now()) / 1000)), much = b => b.s ? usd(b.v / Stakes.RATE) : num(b.v) + ' coins';
  /* the line above the button: what everybody is waiting for */
  function clock() {
    const t = table(); if (Tables.stolen) return 'The casino is open in another tab. Close and open it here to go on'; if (!t) return 'Connecting to the table...'; if (t.ph === 'open') return t.bets.length ? `Bets close in ${secs(t)}s` : 'The round starts 15 seconds after the first bet, or sooner once everyone here has bet';
    return t.ph === 'over' ? `Next round in ${secs(t)}s` : game === 'blackjack' ? t.ph === 'deal' ? 'The dealer plays' : `${secs(t)}s left to play` : '';
  }
  const how = b => b.m === null ? '' : b.m > 1 ? `<em class="up">${game === 'crash' ? 'Out at ' + times(b.m) + ', ' : ''}won ${much({ ...b, v: Math.round(b.v * (b.dbl ? 2 : 1) * (b.m - 1)) })}</em>` : b.m === 1 ? '<em>Bet back</em>' : '<em class="down">Lost</em>';
  function mates() {
    const t = table(); if (!t) return ''; const l = [...t.bets].sort((a, b) => (b.id === Tables.id) - (a.id === Tables.id)); return `<section class="mates"><h3>${t.here === 1 ? 'You are the only one at this table' : t.here + ' people at this table'}</h3>${l.length ? `<ul>${l.slice(0, 12).map(b => `<li${b.id === Tables.id ? ' class="me"' : ''}><b>${esc(b.n)}</b><span>${much(b)}${b.p && PAYS[b.p] ? ` on <i class="${b.p}">${b.p}</i>` : ''}</span>${how(b)}</li>`).join('')}${l.length > 12 ? `<li>and ${l.length - 12} more</li>` : ''}</ul>` : '<p class="fine">Nobody has bet yet</p>'}</section>`;
  }
  /* a cash out has to leave a profit: 1.05 times 10 coins would only pay the 10 coins back */
  function badAuto() { if (game !== 'crash' || !auto.trim() || bet.why()) return false; const low = Math.max(1.01, least(bet.worth())); if (target() >= low) return false; toast(`For this bet the cash out has to be ${times(low)} or more, or empty`); return true; }
  /* takes the stake, writes the bet down, and only then tells the server */
  async function join() {
    const t = table(); if (!t || t.ph !== 'open' || locked()) return; if (badAuto()) return;
    const b = stakeUp(); if (!b) return; const id = 'b' + newId(), q = { id, live: game, i: tableNo(), bet: b, auto: game === 'crash' ? target() : 0, pick, extra: 0 }; delete res[game]; load(); mem.open[id] = q; save(); Snd.coin(1); draw();
    if (window.Account && !await Account.sure()) return result({ id, r: 'back', why: 'save' }); if (load().open[id]) Tables.send({ t: 'bet', id, g: q.live, i: q.i, v: Stakes.value(b), s: b.skins.length > 0, p: q.pick, auto: q.auto });
  }
  const WHY = { closed: 'Bets had just closed', full: 'This table is full for this round', save: 'Your bet could not be saved', twice: 'You already have a bet in this round' };
  /* the server says how a bet ended. Only the first to take the record out pays it */
  function result(m) {
    if (m.r === 'live') return; const q = finish(m.id, m.id); if (!q) return; const back = m.r === 'back', k = q.live; busy = '';
    if (q.extra) { if (!back && m.d) q.bet.coins += q.extra; else Shop.earn(q.extra); } const mult = back ? 1 : +m.r || 0, paid = Stakes.pay(q.bet, mult);
    if (back) { toast((WHY[m.why] || 'The round was called off') + ', so your bet is back'); return draw(); } tell(k, q, mult, paid);
  }
  function play(a) {
    const e = entry(), q = record('blackjack'), t = table(); if (!e || !q || !t || t.ph !== 'play' || e.end || busy) return; busy = q.id; const go = () => { if (!Tables.send({ t: 'act', id: q.id, a, n: e.P.length })) busy = ''; }; if (a !== 'double') { go(); return draw(); }
    const n = Stakes.value(q.bet); if (e.P.length !== 2 || q.extra || !Shop.spend(n)) { busy = ''; return toast('You do not have enough coins to double'); }
    load(); const o = mem.open[q.id]; if (!o) { busy = ''; return Shop.earn(n); } o.extra = n; save(); draw(); /* if the double comes too late, these coins come back with the result */
    if (window.Account) Account.sure().then(y => { if (y) go(); else busy = ''; }); else go();
  }
  let cards = '', wasUp = false;
  /* something changed at the table. The whole screen is only drawn again when the round moves on */
  function changed() {
    if (Tables.up !== wasUp) { wasUp = Tables.up; busy = ''; } if (!box.open) return; const t = table(), e = entry(), now = t && t.rid + t.ph + t.g + t.i; if (e && e.P && e.P.join() + e.end !== cards) { cards = e.P.join() + e.end; busy = ''; }
    if (t && t.ph === 'play' && rounds[t.g + t.i] !== t.rid) { rounds[t.g + t.i] = t.rid; if (!e) delete res[t.g]; if (t.k !== undefined) spin = { rid: t.rid, game: t.g, at: t.k, t: t.start, dur: calm.matches ? 400 : 5000, off: (Stakes.rnd() - .5) * .7, n: -1 }; if (t.g === 'blackjack') Snd.tick(); }
    if (t && t.ph === 'over' && t.k !== undefined) { const off = spin && spin.rid === t.rid && spin.game === t.g ? spin.off : 0; spin = null; if (t.g === 'wheel') rested = wheelEnd({ at: t.k, off }); else beltOff = off; }
    if (now !== drawnAs || !t || game === 'blackjack') { drawnAs = now; if (game === 'blackjack' && t && t.ph === 'deal') Snd.tick(); draw(); } else { const m = box.querySelector('.mates'); if (m) m.outerHTML = mates(); bet.draw(locked()); refresh(); paint(); } run();
  }
  const moving = () => { const t = box.open && table(); return !!t && t.ph === 'play' && game !== 'blackjack'; };
  function outcome(k) {
    const r = res[k]; if (!r || act || !!r.rec.live !== live()) return '<div class="outcome" role="status"></div>'; const { mult, bet: b, paid } = r, inSkins = b.skins.length > 0;
    if (mult <= 1) return `<div class="outcome ${mult < 1 ? 'lost' : ''}" role="status"><h2>${mult === 1 ? 'A draw. Your bet comes back' : `You lose ${Stakes.text(b)}`}</h2></div>`;
    const plus = paid.coins - (b.coins || 0), back = [b.skins.length > 1 ? b.skins.length + ' skins' : inSkins ? 'skin' : '', b.coins ? num(b.coins) + ' coins' : ''].filter(Boolean).join(' and ');
    return `<div class="outcome gain" role="status"><h2>${wonText(r)}</h2><p>Your profit, on top of your bet:</p><ul>${paid.won.map(i => `<li style="--c:${RAR[i.k][1]}"><img alt="" src="${iconURL(i.s)}"><b>${esc(SKINS[i.s][1])}</b><span>+ ${usd(i.v)}</span></li>`).join('')}${plus > 0 ? `<li class="plus"><b>+ ${amount(plus)}</b></li>` : ''}</ul><p>The ${back} you bet ${b.skins.length === 1 && !b.coins ? 'is' : 'are'} back too. You now have ${num(Shop.coins)} coins${paid.won.length ? ', and the new skins are in your inventory' : ''}.</p></div>`;
  }
  const wonText = ({ mult, bet: b }) => { const gain = Stakes.value(b) * (mult - 1); return 'You win ' + (b.skins.length ? usd(gain / Stakes.RATE) : num(Math.floor(gain + 1e-6)) + ' coins'); };
  const odds = (head, rows, back, extra = '') => `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th>${c}</th>`).join('')}</tr>`).join('')}</tbody></table><p class="fine">${extra}On average ${back} of what is bet comes back, so the house wins over time.</p>`;
  const past = (k, f) => { const l = live() ? (table() || past).past || [] : load().log[k]; return `<ul class="past" aria-label="Latest results, newest first">${(Array.isArray(l) && !act ? l : past[k] || []).map(f).join('')}</ul>`; };

  const VIEW = {
    crash: {
      stage: () => `${past('crash', v => `<li class="${v >= 2 ? 'hi' : ''}">${times(v)}</li>`)}<div class="sky"><canvas></canvas><p class="mult" aria-live="off"></p></div>
      <div class="play"><div><label for="autoat">Cash out by itself at</label><input id="autoat" type="text" inputmode="decimal" autocomplete="off" placeholder="Off" value="${esc(auto)}" ${locked() ? 'disabled' : ''}></div><button class="big" data-act="go"></button></div>`,
      odds: () => odds(['Cash out at', 'Chance to get there'], [1.2, 1.5, 2, 3, 5, 10, 50, 100].map(m => [times(m), pct((1 - EDGE) / m)]), '96%', `The multiplier climbs until it crashes. Cash out first and your bet is multiplied; crash first and it is lost. It stops at ${TOP}×. `)
    },
    roulette: {
      stage: () => `${past('roulette', n => `<li class="${hue(n)}">${n}</li>`)}<div class="belt"><div class="pockets">${[...Array(75)].map((_, i) => { const n = POCKETS[i % 15]; return `<span class="${hue(n)}">${n}</span>`; }).join('')}</div></div>
      <div class="colours" role="group" aria-label="Bet on">${['red', 'green', 'black'].map(c => `<button class="${c}" data-colour="${c}" aria-pressed="${c === pick}" ${act ? 'disabled' : ''}><b>${c[0].toUpperCase() + c.slice(1)}</b> pays ${PAYS[c]}×</button>`).join('')}</div><div class="play"><button class="big" data-act="go"></button></div>`,
      odds: () => odds(['Colour', 'Pays', 'Pockets', 'Chance'], [['Red, 1 to 7', '2×', '7 of 15', pct(7 / 15)], ['Black, 8 to 14', '2×', '7 of 15', pct(7 / 15)], ['Green, 0', '14×', '1 of 15', pct(1 / 15)]], '93%')
    },
    wheel: {
      stage: () => `${past('wheel', m => `<li style="background:${TINT[m]};color:${m === 5 ? '#14181a' : '#fff'}">${times(m)}</li>`)}<div class="wheel"><canvas></canvas></div><div class="play"><button class="big" data-act="go"></button></div>`,
      odds: () => odds(['Lands on', 'Slices', 'Chance'], [5, 3, 2, 1.5, 0].map(m => { const n = WHEEL.filter(x => x === m).length; return [m ? times(m) : '0×, bet lost', n + ' of ' + WHEEL.length, pct(n / WHEEL.length)]; }), '96%')
    },
    blackjack: {
      stage: () => live() ? felts() : felt(), odds: () => odds(['Result', 'Pays'], [['Blackjack, an ace and a ten in the first two cards', '2.5×'], ['Beat the dealer', '2×'], ['Same total', '1×, bet back'], ['Lose or go over 21', '0×']], 'about ' + pct(BJ_BACK), 'Six decks, shuffled for every hand. The dealer draws to 16 and stands on every 17. You can double on your first two cards, but not split. That average is with careful play; guessing gives back less. ')
    }
  };
  function cardHTML(c, back) { if (back) return '<li class="card back"><span class="sr">Face-down card</span></li>'; const s = Math.floor(c / 13), r = rank(c), n = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[r] || r; return `<li class="card ${s === 1 || s === 2 ? 'red' : ''}"><b>${n}</b><i aria-hidden="true">${'♠♥♦♣'[s]}</i><span class="sr">${['spades', 'hearts', 'diamonds', 'clubs'][s]}</span></li>`; }
  const total = h => h.bj ? 'Blackjack' : h.t > 21 ? h.t + ', over 21' : h.soft && h.t < 21 ? 'Soft ' + h.t : h.t, dealerHTML = D => `<h3>Dealer <b>${total(hand(D))}</b></h3><ul class="cards">${D.map(c => cardHTML(c)).join('')}${D.length < 2 ? cardHTML(0, 1) : ''}</ul>`;
  /* playing alone */
  function felt() {
    const o = unfinished('blackjack'), last = res.blackjack && !res.blackjack.rec.live && res.blackjack.rec, q = act || o || last, open = !act && !!o; if (!q) return `<div class="felt"><p class="lead">Get closer to 21 than the dealer without going over.</p></div><div class="play"><button class="big" data-act="go"></button></div>`;
    const D = open ? q.D.slice(0, 1) : act ? q.D.slice(0, act.seen) : q.D;
    return `<div class="felt">${dealerHTML(D)}<h3>You <b>${total(hand(q.P))}</b></h3><ul class="cards">${q.P.map(c => cardHTML(c)).join('')}</ul></div>
    <div class="play">${open ? `<button class="big" data-act="hit">Hit</button><button class="big alt" data-act="stand">Stand</button>${q.P.length === 2 ? `<button class="big alt" data-act="double" ${Shop.coins < Stakes.value(q.bet) ? 'disabled' : ''}>Double for ${num(Stakes.value(q.bet))} coins</button>` : ''}` : '<button class="big" data-act="go"></button>'}</div>${open && q.P.length === 2 && Shop.coins < Stakes.value(q.bet) ? `<p class="fine">Doubling takes ${num(Stakes.value(q.bet))} coins, and you have ${num(Shop.coins)}.</p>` : ''}`;
  }
  /* a shared table: one dealer, and everyone's hand */
  function felts() {
    const t = table(), e = entry(), q = record('blackjack'), ct = t && t.ct || [], pickT = `<div class="seg tables" role="group" aria-label="Table">${[0, 1, 2].map(k => `<button data-table="${k}" aria-pressed="${k === bjTable}" ${q ? 'disabled' : ''}>Table ${k + 1}<small>${ct[k] ? ct[k] + (ct[k] === 1 ? ' person' : ' people') : 'Empty'}</small></button>`).join('')}</div>`;
    if (!t || t.ph === 'open') return `${pickT}<div class="felt"><p class="lead">Get closer to 21 than the dealer without going over. Up to six people play against the same dealer.</p></div><div class="play"><button class="big" data-act="go"></button></div>`;
    const l = [...t.bets].sort((a, b) => (b === e) - (a === e)), mine = e && q && t.ph === 'play' && !e.end, need = q ? Stakes.value(q.bet) : 0, off = busy ? 'disabled' : '';
    return `${pickT}<div class="felt">${dealerHTML(t.D)}<div class="hands">${l.map(b => `<section class="${b === e ? 'me' : ''}"><h3>${b === e ? 'You' : esc(b.n)} <b>${total(hand(b.P))}</b></h3><ul class="cards">${b.P.map(c => cardHTML(c)).join('')}</ul><p>${much(b)}${b.dbl ? ', doubled' : ''} ${how(b) || (t.ph === 'play' && !b.end ? 'Playing' : '')}</p></section>`).join('')}</div></div>
    <div class="play">${mine ? `<button class="big" data-act="hit" ${off}>Hit</button><button class="big alt" data-act="stand" ${off}>Stand</button>${e.P.length === 2 ? `<button class="big alt" data-act="double" ${busy || Shop.coins < need ? 'disabled' : ''}>Double for ${num(need)} coins</button>` : ''}` : '<button class="big" data-act="go"></button>'}</div>`;
  }
  function draw() {
    if (!box.open) return; Tables.sit(live() ? game : '', tableNo()); const a = box.contains(document.activeElement) && document.activeElement, ds = a ? a.dataset : {}, f = a && (a.id ? '#' + a.id : ['tab', 'act', 'colour', 'table', 'alone'].filter(k => ds[k]).map(k => `[data-${k}="${ds[k]}"]`)[0]), inBet = a && bet.el.contains(a), top = box.scrollTop, caret = a && a.id === 'autoat' ? a.selectionStart : -1, t = live();
    if (!$('casinostage')) {
      box.innerHTML = '<header><h1>Casino</h1><span id="casinocoins"></span><button data-act="close">Close</button></header><div class="seg" role="group" aria-label="Game" id="casinotabs"></div><div id="casinomode"></div><div class="floor"><section id="casinostage"></section><aside></aside><section id="casinoodds"></section></div><p class="fine">Skins and coins are part of the game only. They cannot be bought with money or cashed out.</p>'; box.querySelector('aside').append(bet.el);
    }
    $('casinotabs').innerHTML = Object.entries(NAMES).map(([k, t]) => `<button data-tab="${k}" aria-pressed="${k === game}" ${act ? 'disabled' : ''}>${t}</button>`).join('');
    const kept = !!act || !!unfinished(game) || !!record(game); $('casinomode').innerHTML = Tables.able ? `<div class="seg" role="group" aria-label="Play">${[[0, 'With everyone here'], [1, 'Alone']].map(([k, n]) => `<button data-alone="${k}" aria-pressed="${!t === !!k}" ${kept ? 'disabled' : ''}>${n}</button>`).join('')}</div>` : '<p class="fine">You are playing alone. In the hub, everyone at a game plays the same round.</p>';
    const stage = VIEW[game].stage(), won = outcome(game); /* at blackjack the result stands between the cards and the buttons */
    $('casinostage').innerHTML = `<h2 class="sr">${NAMES[game]}</h2>${game === 'blackjack' && won ? stage.replace('<div class="play">', () => won + '<div class="play">') : stage}${t ? '<p class="tclock"></p>' : ''}${game === 'blackjack' ? '' : won}${t && (game !== 'blackjack' || !table() || table().ph === 'open') ? mates() : ''}`; $('casinoodds').innerHTML = `<details ${oddsOpen ? 'open' : ''}><summary>Odds and rules</summary>${VIEW[game].odds()}</details>`;
    bet.draw(locked()); refresh(); paint(); box.scrollTop = top;
    if (!inBet && a) { const e = f && box.querySelector(f) || box.querySelector('.play .big'); if (e && !e.disabled) { e.focus({ preventScroll: true }); if (caret >= 0 && e.id === 'autoat') e.setSelectionRange(caret, caret); } }
  }
  let oddsOpen = true;
  /* the parts that change without a full redraw */
  function refresh() {
    if (!box.open || !$('casinocoins')) return; $('casinocoins').innerHTML = amount(shownCoins ?? Shop.coins); if (live()) return refreshLive(); const b = box.querySelector('[data-act=go]'); if (!b) return; const o = unfinished(game);
    if (game === 'crash' && o) { const m = Math.min(climb((Date.now() - o.t0) / 1000), TOP); b.disabled = Date.now() >= o.t0 && m < least(Stakes.value(o.bet)); b.textContent = Date.now() < o.t0 ? 'Get ready' : worthAt(o.bet, m); return; }
    const why = bet.why(); b.disabled = !!act || !!why; b.textContent = act ? 'Good luck' : why || offer();
  }
  const offer = () => (game === 'roulette' ? `Bet ${bet.label()} on ${pick}` : game === 'wheel' ? `Spin for ${bet.label()}` : game === 'blackjack' ? `Deal for ${bet.label()}` : `Bet ${bet.label()}`);
  function refreshLive() {
    const c = box.querySelector('.tclock'), says = clock(); if (c && c.textContent !== says) c.textContent = says; const b = box.querySelector('[data-act=go]'); if (!b) return; const t = table(), e = entry(), q = record(game), why = bet.why();
    if (game === 'crash' && e && e.m === null && q && t.ph === 'play') { b.disabled = busy === q.id || risen(t) < least(Stakes.value(q.bet)); b.textContent = worthAt(q.bet, risen(t)); return; }
    b.disabled = !t || t.ph !== 'open' || locked() || !!why; b.textContent = !t ? 'Connecting' : t.ph === 'over' ? 'Next round soon' : e ? e.m !== null ? 'Wait for the next round' : t.ph === 'open' ? 'Your bet is in' : 'Good luck' : q ? 'Placing your bet' : t.ph !== 'open' ? 'This round has started' : why || offer();
  }
  const risen = t => Math.min(TOP, climb((performance.now() - t.start) / 1000));
  /* what a cash out pays right now, and how much of it is profit */
  const worthAt = (b, m) => { const v = Stakes.value(b), all = Math.floor(v * m + 1e-6), t = b.skins.length ? n => usd(n / Stakes.RATE) : num; return m < least(v) ? 'Climbing...' : `Cash out ${t(all)}${b.skins.length ? '' : ' coins'}, profit ${t(all - v)}`; };

  /* in the hub, the others see which game someone is at, and hear about good wins (casino-floor.js shows both) */
  const inHub = () => !!window.Show && Show.on, seat = () => { if (inHub()) Hub.share('cas', box.open ? Object.keys(NAMES).indexOf(game) : null); };
  function brag(k, b, mult) { const v = Stakes.value(b) * (mult - 1) / Stakes.RATE; if (inHub() && v >= 20) Floor.win({ g: Object.keys(NAMES).indexOf(k), m: Math.round(mult * 100) / 100, v: Math.round(v * 100) / 100 }); }

  /* ---------- playing ---------- */
  function done(k, rec, mult, paid) { if (act && k === 'wheel') rested = wheelEnd(act); if (act && k === 'roulette') beltOff = act.off; act = null; let_go(); tell(k, rec, mult, paid); }
  function tell(k, rec, mult, paid) { res[k] = { mult, bet: rec.bet, paid, rec }; brag(k, rec.bet, mult); if (mult > 1) { mult >= 5 ? Snd.knife() : Snd.win(); buzz(60); } else if (mult < 1) Snd.lose(); const seen = box.open && game === k; if (box.open) draw(); if (!seen) toast(`${NAMES[k]}: ${mult > 1 ? wonText(res[k]).replace('You win', 'you won') : mult === 1 ? 'a draw' : 'you lost'}`); }
  function stakeUp() { const why = bet.why(); if (why) { toast(why); return null; } const s = Stakes.take(bet.get()); if (!s) { toast('Part of that bet is no longer yours. Pick again.'); draw(); } return s; }
  const newId = () => Date.now().toString(36) + Math.floor(Stakes.rnd() * 1e9).toString(36);
  function go() {
    if (live()) return join(); if (act || locked()) return; if (badAuto()) return; past[game] = load().log[game] || [];
    const b = stakeUp(); if (!b) return; delete res[game];
    if (game === 'crash') { load(); mem.open.crash = { id: newId(), bet: b, end: crashPoint(1 - Stakes.rnd()), auto: target(), t0: Date.now() + 900 }; save(); draw(); run(); return; }
    if (game === 'blackjack') { const deck = deal(), q = { id: newId(), bet: b, P: [deck[0], deck[2]], D: [deck[1], deck[3]], deck: deck.slice(4) }; load(); mem.open.blackjack = q; save(); Snd.tick(); if (hand(q.P).bj || hand(q.D).bj) stand(); else draw(); return; }
    hold(); const at = Math.floor(Stakes.rnd() * (game === 'wheel' ? WHEEL.length : 15)), n = POCKETS[at], mult = game === 'wheel' ? WHEEL[at] : hue(n) === pick ? PAYS[pick] : 0, paid = Stakes.pay(b, mult);
    note(game, game === 'wheel' ? mult : n); act = { game, at, rec: { bet: b }, mult, paid, t: performance.now(), dur: calm.matches ? 400 : game === 'wheel' ? 5200 : 5000, off: (Stakes.rnd() - .5) * .7, n: -1 }; draw(); run();
  }
  function cashOut(m) {
    const o = unfinished('crash'); if (!o) return; const q = finish('crash', o.id); if (!q) return draw(); const mult = m && m <= q.end ? m : 0, paid = Stakes.pay(q.bet, mult); note('crash', q.end); q.out = mult; done('crash', q, mult, paid);
  }
  /* crash runs on the clock, so it carries on through a reload, and a bet left alone is settled by its own cash out */
  function crashTick() {
    const o = unfinished('crash'); if (!o) return false; const m = climb((Date.now() - o.t0) / 1000), stop = o.auto && o.auto <= o.end ? o.auto : o.end >= TOP ? TOP : 0;
    if (stop && m >= stop) cashOut(stop); else if (Date.now() - o.t0 >= reach(o.end) * 1000) cashOut(0); else return true; return false;
  }
  function hit() { const q = unfinished('blackjack'); if (!q || act) return; q.P.push(q.deck.shift()); save(); Snd.tick(); if (hand(q.P).t >= 21) stand(); else draw(); }
  function double() { const q = unfinished('blackjack'); if (!q || act || q.P.length !== 2) return; const n = Stakes.value(q.bet); if (!Shop.spend(n)) return toast('You do not have enough coins to double'); load(); const o = mem.open.blackjack; if (!o || o.id !== q.id || o.P.length !== 2) { Shop.earn(n); return draw(); } o.bet.coins += n; o.P.push(o.deck.shift()); save(); Snd.tick(); stand(); }
  /* the hand is settled at once, and the dealer's cards are then turned over one by one */
  function stand() {
    const o = unfinished('blackjack'); if (!o || act) return; const q = finish('blackjack', o.id); if (!q) return draw(); hold(); const mult = judge(q), paid = Stakes.pay(q.bet, mult);
    act = { game: 'blackjack', P: q.P, D: q.D, seen: 1, rec: q, mult, paid }; draw(); const wait = calm.matches ? 60 : 650, mine = act;
    const next = () => { if (act !== mine) return; if (act.seen < q.D.length && (hand(q.P).t <= 21 || act.seen < 2)) { act.seen++; Snd.tick(); draw(); setTimeout(next, wait); } else done('blackjack', q, mult, paid); }; setTimeout(next, wait);
  }

  /* ---------- moving pictures ---------- */
  let running = false; function run() { if (!running) { running = true; requestAnimationFrame(loop); } }
  function loop() {
    running = false; if (act && act.dur) { if (performance.now() - act.t > act.dur + 350) done(act.game, act.rec, act.mult, act.paid); else { if (box.open) paint(); run(); } return; }
    if (crashTick() || moving()) { if (box.open && (game === 'crash' || moving())) { refresh(); paint(); } run(); }
  }
  setInterval(() => { if (act && act.dur || unfinished('crash')) loop(); if (box.open && wasLive !== live()) { wasLive = live(); draw(); } else if (wasLive) refresh(); }, 500); let wasLive = false; /* a tab in the background gets no animation frames */
  function fit(c) { const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h]; }
  const ease = u => 1 - Math.pow(1 - clamp(u, 0, 1), 4);
  function paint() { if (box.open) ({ crash: paintCrash, roulette: paintBelt, wheel: paintWheel, blackjack: () => { } })[game](); }
  /* a shared crash in the same form as one played alone: [the round that is running, the round that ended] */
  function sky() { const t = table(), e = entry(), q = record('crash'); if (!t || t.ph === 'open') return []; return t.ph === 'play' ? [{ t0: Date.now() - (performance.now() - t.start), auto: q ? q.auto : 0, got: e && e.m || 0 }, null] : [null, { end: t.crash, out: e && e.m || 0 }]; }
  function paintCrash() {
    const c = box.querySelector('.sky canvas'); if (!c) return; const [x, w, h] = fit(c), [o, r] = live() ? sky() : [unfinished('crash'), !unfinished('crash') && res.crash && !res.crash.rec.live && res.crash.rec], t = o ? Math.max(0, (Date.now() - o.t0) / 1000) : r ? reach(r.end) : 0, m = o ? Math.min(TOP, climb(t)) : r ? r.end : 1, T = Math.max(8, t * 1.12), M = Math.max(2, m * 1.15), L = 46, B = 26, px = s => L + s / T * (w - L - 14), py = v => h - B - (v - 1) / (M - 1) * (h - B - 18), bad = r && !r.out;
    x.font = '600 13px Barlow, system-ui'; x.fillStyle = '#a9b3b6'; x.strokeStyle = '#3a4349'; x.lineWidth = 1; x.textAlign = 'right'; x.textBaseline = 'middle'; const st = [.25, .5, 1, 5, 10, 20, 50].find(s => (M - 1) / s <= 5) || 50; for (let v = 1; v <= M; v = st > 1 && v === 1 ? st : v + st) { x.fillText(v + '×', L - 8, py(v)); x.beginPath(); x.moveTo(L, py(v)); x.lineTo(w - 8, py(v)); x.stroke(); }
    x.textAlign = 'center'; const ss = [2, 5, 10, 20].find(s => T / s <= 6) || 20; for (let s = 0; s <= T; s += ss) x.fillText(s + 's', px(s), h - 10);
    if (t > 0) { x.beginPath(); for (let i = 0; i <= 80; i++) x.lineTo(px(t * i / 80), py(Math.min(m, Math.exp(GROW * t * i / 80)))); x.strokeStyle = bad ? '#ff8478' : '#93d562'; x.lineWidth = 4; x.lineJoin = 'round'; x.stroke(); x.lineTo(px(t), h - B); x.lineTo(px(0), h - B); x.fillStyle = bad ? '#ff847826' : '#93d56226'; x.fill(); }
    const mark = r ? r.out : o && (o.got || o.auto); if (mark && mark <= M) { x.setLineDash([6, 6]); x.strokeStyle = '#ffcf40'; x.lineWidth = 2; x.beginPath(); x.moveTo(L, py(mark)); x.lineTo(w - 8, py(mark)); x.stroke(); x.setLineDash([]); }
    const e = box.querySelector('.mult'), s = o ? Date.now() < o.t0 ? 'Starting' : times2(m) + (o.got ? `<small>You cashed out at ${times2(o.got)}</small>` : '') : r ? (r.out ? times2(r.out) + '<small>You cashed out here<br>It crashed at ' + times2(r.end) + '</small>' : times2(r.end) + '<small>Crashed</small>') : 'Place a bet<small>Cash out before it crashes</small>'; if (e.sig !== s) { e.sig = s; e.innerHTML = s; } e.className = 'mult' + (bad ? ' bad' : r ? ' good' : '');
  }
  let beltOff = 0; const times2 = m => m.toFixed(2) + '×';
  function paintBelt() {
    const st = box.querySelector('.pockets'); if (!st) return; const w = st.children[0].offsetWidth + 6, S = act || live() && spin && spin.game === 'roulette' && spin, t = table(), l = live() ? t ? t.past : [] : load().log.roulette, rest = S ? 0 : Array.isArray(l) && l.length ? POCKETS.indexOf(l[0]) : 0; let pos = 30 + Math.max(0, rest) + beltOff;
    if (S) { const from = act ? past.roulette : l, was = from && from.length ? Math.max(0, POCKETS.indexOf(from[0])) : 0, to = 60 + S.at + S.off; pos = lerp(15 + was + beltOff, to - 15 * (S.at > 8 ? 1 : 0), ease((performance.now() - S.t) / S.dur)); const n = Math.round(pos); if (n !== S.n) { S.n = n; Snd.tick(); } }
    st.style.transform = `translateX(${st.parentElement.clientWidth / 2 - (pos + .5) * w + 3}px)`;
  }
  let rested = 0; const wheelEnd = S => Math.PI * 12 - (S.at + S.off) * Math.PI * 2 / WHEEL.length;
  function paintWheel() {
    const c = box.querySelector('.wheel canvas'); if (!c) return; const [x, w, h] = fit(c), R = Math.min(w, h) / 2 - 14, N = WHEEL.length, a = Math.PI * 2 / N; const S = act || live() && spin && spin.game === 'wheel' && spin; let turn = rested;
    if (S) { turn = lerp(rested % (Math.PI * 2), wheelEnd(S), ease((performance.now() - S.t) / S.dur)); const n = Math.floor(turn / a + .5); if (n !== S.n) { S.n = n; Snd.tick(); } }
    x.save(); x.translate(w / 2, h / 2 + 6); x.rotate(turn); WHEEL.forEach((m, i) => { x.save(); x.rotate(i * a); x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, -Math.PI / 2 - a / 2, -Math.PI / 2 + a / 2); x.closePath(); x.fillStyle = m ? TINT[m] : i % 2 ? '#2b3236' : '#343c41'; x.fill(); x.strokeStyle = '#111416'; x.lineWidth = 2; x.stroke(); x.fillStyle = m === 5 ? '#14181a' : m ? '#fff' : '#a9b3b6'; x.font = `700 ${Math.round(R * .095)}px "Barlow Condensed", system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(times(m), 0, -R * .86); x.restore(); });
    x.beginPath(); x.arc(0, 0, R * .3, 0, 7); x.fillStyle = '#171b1e'; x.fill(); x.lineWidth = 4; x.strokeStyle = '#e9b93a'; x.stroke(); x.beginPath(); x.arc(0, 0, R, 0, 7); x.stroke(); x.restore();
    x.fillStyle = '#eef1f0'; x.beginPath(); x.moveTo(w / 2 - 12, 0); x.lineTo(w / 2 + 12, 0); x.lineTo(w / 2, 30); x.fill(); const t = table(), r = live() ? t && t.ph === 'over' && { mult: WHEEL[t.k] } : !act && res.wheel; if (r) { x.fillStyle = '#eef1f0'; x.font = `700 ${Math.round(R * .22)}px "Barlow Condensed", system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(times(r.mult), w / 2, h / 2 + 8); }
  }

  /* ---------- opening and closing ---------- */
  const behind = on => { for (const id of ['panel', 'tools', 'hud', 'show', 'shop']) if ($(id)) $(id).inert = on; };
  function show(g) { if (G.g) return; if (NAMES[g] && !act) game = g; const mine = record('blackjack'); if (mine) bjTable = mine.i; if (box.open) return draw(); from = document.activeElement; if (typeof clearInput === 'function') clearInput(); behind(true); box.show(); seat(); box.scrollTop = 0; if (unfinished('crash')) run(); draw(); const t = box.querySelector('#casinotabs [aria-pressed=true]:not(:disabled)'); if (t) t.focus(); }
  const close = () => { if (box.open) box.close(); };
  box.addEventListener('close', () => { Tables.sit(''); behind(false); seat(); ui(true); const e = from && from.isConnected ? from : document.querySelector('[data-open=casino]'); if (e && e.focus) e.focus(); });
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const { tab, act: a, colour: c, alone: al, table: tb } = b.dataset; if (al) { alone = al === '1'; draw(); } else if (tb) { bjTable = +tb; draw(); } else if (live() && ['hit', 'stand', 'double'].includes(a)) play(a); else if (tab) { game = tab; seat(); draw(); } else if (c) { pick = c; draw(); }
    else if (a === 'close') close(); else if (a === 'hit') hit(); else if (a === 'stand') stand(); else if (a === 'double') double();
    else if (a === 'go' && live() && game === 'crash' && record('crash') && entry() && table().ph === 'play') { const q = record('crash'); busy = q.id; if (!Tables.send({ t: 'out', id: q.id, m: risen(table()) })) busy = ''; refresh(); }
    else if (a === 'go') { const o = game === 'crash' && unfinished('crash'); if (o) { const t = (Date.now() - o.t0) / 1000; if (t >= 0 && climb(t) >= least(Stakes.value(o.bet))) cashOut(Math.min(TOP, climb(t))); } else go(); }
  });
  box.addEventListener('input', e => { if (e.target.id === 'autoat') auto = e.target.value; });
  box.addEventListener('toggle', e => { if (e.target.tagName === 'DETAILS') oddsOpen = e.target.open; }, true);
  box.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && box.open) { e.stopImmediatePropagation(); close(); } }, true);
  addEventListener('storage', e => { if (box.open && !act && !live() && ['ccCasino', 'ccInv', 'ccShop'].includes(e.key)) draw(); });
  addEventListener('resize', () => { if (box.open) paint(); });
  { const f = phaseCheck; phaseCheck = function () { f(); if (G.g && box.open) close(); }; } /* a match that starts takes over */
  homeHTML = (f => () => f().replace('<p id="msg"', () => '<button class="toshop" data-open="casino"><span>Casino</span><small>Bet skins or coins</small></button><p id="msg"'))(homeHTML);
  /* the 3D scene behind rests. In the hub it still moves twice a second, so friends see this player standing still */
  let drawn = 0; render = (f => ms => { if (!box.open || window.Show && Show.on && ms - drawn > 500) { drawn = ms; f(ms); } })(render);
  document.addEventListener('click', e => { if (e.target.closest('[data-open=casino]')) show(); });
  Tables.on({ waiting: () => records().map(o => o.id), result, change: changed });
  if (unfinished('crash')) run(); if (!G.g) ui(true);
  return { show, close, get open() { return box.open; }, odds: { crashPoint, climb, reach, POCKETS, PAYS, hue, WHEEL, hand, deal, judge, BJ_BACK, EDGE, TOP } };
})();
