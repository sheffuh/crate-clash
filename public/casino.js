/* Crate Clash casino: crash, roulette, wheel of fortune and blackjack, played against the house with skins or coins.
   Load after stakes.js, which takes the stake and pays the wins. Casino.show('crash' | 'roulette' | 'wheel' | 'blackjack') opens it.
   Every game shows its odds. The house keeps a few percent on average, and it is a game currency only.
   A stake leaves the inventory before a game starts. Roulette and the wheel pay out before they start to spin, and an unfinished
   crash round or blackjack hand is kept in localStorage.ccCasino, so closing the page never loses or repeats a win. */
'use strict';
const Casino = (() => {
  const num = n => n.toLocaleString('en-US'), pct = p => (p * 100).toFixed(p < .1 ? 1 : 0) + '%', times = m => (m % 1 ? m.toFixed(2).replace(/0$/, '') : m) + '×';
  /* ---------- the games' odds ---------- */
  const EDGE = .04, TOP = 100, GROW = .1; /* crash: the house's share, the highest multiplier, how fast it climbs */
  /* the chance to reach x is (1 - EDGE) / x, so every target gives back the same on average */
  const crashPoint = u => Math.min(TOP, Math.max(1, Math.floor((1 - EDGE) * 100 / u + 1e-9) / 100));
  const climb = s => Math.floor(100 * Math.exp(GROW * Math.max(0, s)) + 1e-9) / 100, reach = m => Math.log(m) / GROW;
  /* roulette: 15 pockets in the order they pass. 0 green, 1 to 7 red, 8 to 14 black */
  const POCKETS = [0, 11, 5, 10, 6, 9, 7, 8, 1, 14, 2, 13, 3, 12, 4], hue = n => n ? n < 8 ? 'red' : 'black' : 'green', PAYS = { red: 2, black: 2, green: 14 };
  const WHEEL = [5, 0, 1.5, 0, 2, 0, 1.5, 0, 1.5, 0, 0, 2, 0, 3, 0, 1.5, 0, 1.5, 0, 2, 0, 1.5, 0, 0], TINT = { 0: '#2b3236', 1.5: '#4b69ff', 2: '#8847ff', 3: '#d32ce6', 5: '#ffcf40' };
  /* blackjack: six decks, shuffled for every hand. A card is 0 to 51 */
  const BJ_BACK = .99; /* average return with good play, worked out in test/casino.js */
  const rank = c => c % 13 + 1, points = c => Math.min(10, rank(c));
  function hand(l) { let t = l.reduce((s, c) => s + points(c), 0); const soft = t <= 11 && l.some(c => rank(c) === 1); if (soft) t += 10; return { t, soft, bj: l.length === 2 && t === 21 }; }
  function deal(r = Stakes.rnd) { const d = [...Array(312)].map((_, i) => i % 52); for (let i = 0; i < 40; i++) { const j = i + Math.floor(r() * (312 - i)); [d[i], d[j]] = [d[j], d[i]]; } return d.slice(0, 40); }
  /* plays the dealer's cards out and says what the stake pays */
  function judge(q) {
    const p = hand(q.P), d0 = hand(q.D); if (p.bj || d0.bj) return p.bj && d0.bj ? 1 : p.bj ? 2.5 : 0; if (p.t > 21) return 0;
    while (hand(q.D).t < 17) q.D.push(q.deck.shift()); const d = hand(q.D).t; return d > 21 || p.t > d ? 2 : p.t === d ? 1 : 0;
  }

  /* ---------- saved data: open = the unfinished round of each game, log = the latest results ---------- */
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
  const locked = () => !!act || !!unfinished(game);
  function outcome(k) {
    const r = res[k]; if (!r || act) return '<div class="outcome" role="status"></div>'; const { mult, bet: b, paid } = r, gain = Stakes.value(b) * (mult - 1), inSkins = b.skins.length > 0;
    const head = mult > 1 ? `You win ${inSkins ? usd(gain / Stakes.RATE) : num(Math.floor(gain + 1e-6)) + ' coins'}` : mult === 1 ? 'A draw. Your bet comes back' : `You lose ${Stakes.text(b)}`;
    const more = mult > 1 && inSkins ? `<p>Your ${b.skins.length > 1 ? b.skins.length + ' skins are' : 'skin is'} back${paid.won.length ? ', and you get:' : `, with ${num(paid.coins)} coins.`}</p>${paid.won.length ? `<ul>${paid.won.map(i => `<li style="--c:${RAR[i.k][1]}"><img alt="" src="${iconURL(i.s)}"><b>${esc(SKINS[i.s][1])}</b><span>${usd(i.v)}</span></li>`).join('')}${paid.coins ? `<li class="plus">${amount(paid.coins)}</li>` : ''}</ul>` : ''}` : '';
    return `<div class="outcome ${mult > 1 ? 'gain' : mult < 1 ? 'lost' : ''}" role="status"><h2>${head}</h2>${more}</div>`;
  }
  const odds = (head, rows, back, extra = '') => `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th>${c}</th>`).join('')}</tr>`).join('')}</tbody></table><p class="fine">${extra}On average ${back} of what is bet comes back, so the house wins over time.</p>`;
  const past = (k, f) => { const l = load().log[k]; return `<ul class="past" aria-label="Latest results, newest first">${(Array.isArray(l) && !act ? l : past[k] || []).map(f).join('')}</ul>`; };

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
      stage: table, odds: () => odds(['Result', 'Pays'], [['Blackjack, an ace and a ten in the first two cards', '2.5×'], ['Beat the dealer', '2×'], ['Same total', '1×, bet back'], ['Lose or go over 21', '0×']], 'about ' + pct(BJ_BACK), 'Six decks, shuffled for every hand. The dealer draws to 16 and stands on every 17. You can double on your first two cards, but not split. That average is with careful play; guessing gives back less. ')
    }
  };
  function cardHTML(c, back) { if (back) return '<li class="card back"><span class="sr">Face-down card</span></li>'; const s = Math.floor(c / 13), r = rank(c), n = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[r] || r; return `<li class="card ${s === 1 || s === 2 ? 'red' : ''}"><b>${n}</b><i aria-hidden="true">${'♠♥♦♣'[s]}</i><span class="sr">${['spades', 'hearts', 'diamonds', 'clubs'][s]}</span></li>`; }
  function table() {
    const o = unfinished('blackjack'), q = act || o || res.blackjack && res.blackjack.rec, live = !act && !!o; if (!q) return `<div class="felt"><p class="lead">Get closer to 21 than the dealer without going over.</p></div><div class="play"><button class="big" data-act="go"></button></div>`;
    const D = live ? q.D.slice(0, 1) : act ? q.D.slice(0, act.seen) : q.D, p = hand(q.P), d = hand(D), tot = h => h.bj ? 'Blackjack' : h.t > 21 ? h.t + ', over 21' : h.soft && h.t < 21 ? 'Soft ' + h.t : h.t;
    return `<div class="felt"><h3>Dealer <b>${tot(d)}</b></h3><ul class="cards">${D.map(c => cardHTML(c)).join('')}${D.length < 2 ? cardHTML(0, 1) : ''}</ul><h3>You <b>${tot(p)}</b></h3><ul class="cards">${q.P.map(c => cardHTML(c)).join('')}</ul></div>
    <div class="play">${live ? `<button class="big" data-act="hit">Hit</button><button class="big alt" data-act="stand">Stand</button>${q.P.length === 2 ? `<button class="big alt" data-act="double" ${Shop.coins < Stakes.value(q.bet) ? 'disabled' : ''}>Double for ${num(Stakes.value(q.bet))} coins</button>` : ''}` : '<button class="big" data-act="go"></button>'}</div>${live && q.P.length === 2 && Shop.coins < Stakes.value(q.bet) ? `<p class="fine">Doubling takes ${num(Stakes.value(q.bet))} coins, and you have ${num(Shop.coins)}.</p>` : ''}`;
  }
  function draw() {
    if (!box.open) return; const a = box.contains(document.activeElement) && document.activeElement, ds = a ? a.dataset : {}, f = a && (a.id ? '#' + a.id : ['tab', 'act', 'colour'].filter(k => ds[k]).map(k => `[data-${k}="${ds[k]}"]`)[0]), inBet = a && bet.el.contains(a), top = box.scrollTop;
    if (!$('casinostage')) {
      box.innerHTML = '<header><h1>Casino</h1><span id="casinocoins"></span><button data-act="close">Close</button></header><div class="seg" role="group" aria-label="Game" id="casinotabs"></div><div class="floor"><section id="casinostage"></section><aside></aside><section id="casinoodds"></section></div><p class="fine">Skins and coins are part of the game only. They cannot be bought with money or cashed out.</p>'; box.querySelector('aside').append(bet.el);
    }
    $('casinotabs').innerHTML = Object.entries(NAMES).map(([k, t]) => `<button data-tab="${k}" aria-pressed="${k === game}" ${act ? 'disabled' : ''}>${t}</button>`).join('');
    $('casinostage').innerHTML = `<h2 class="sr">${NAMES[game]}</h2>${VIEW[game].stage()}${outcome(game)}`; $('casinoodds').innerHTML = `<details ${oddsOpen ? 'open' : ''}><summary>Odds and rules</summary>${VIEW[game].odds()}</details>`;
    bet.draw(locked()); refresh(); paint(); box.scrollTop = top;
    if (!inBet && a) { const e = f && box.querySelector(f) || box.querySelector('.play .big'); if (e && !e.disabled) e.focus({ preventScroll: true }); }
  }
  let oddsOpen = true;
  /* the parts that change without a full redraw */
  function refresh() {
    if (!box.open || !$('casinocoins')) return; $('casinocoins').innerHTML = amount(shownCoins ?? Shop.coins); const b = box.querySelector('[data-act=go]'); if (!b) return; const o = unfinished(game);
    if (game === 'crash' && o) { const m = Math.min(climb((Date.now() - o.t0) / 1000), TOP); b.disabled = false; b.textContent = Date.now() < o.t0 ? 'Get ready' : 'Cash out ' + worthAt(o.bet, m); return; }
    const why = bet.why(); b.disabled = !!act || !!why; b.textContent = act ? 'Good luck' : why || (game === 'roulette' ? `Bet ${bet.label()} on ${pick}` : game === 'wheel' ? `Spin for ${bet.label()}` : game === 'blackjack' ? `Deal for ${bet.label()}` : `Bet ${bet.label()}`);
  }
  const worthAt = (b, m) => b.skins.length ? usd(Math.floor(Stakes.value(b) * m + 1e-6) / Stakes.RATE) : num(Math.floor(b.coins * m + 1e-6)) + ' coins';

  /* in the hub, the others see which game someone is at, and hear about good wins (casino-floor.js shows both) */
  const inHub = () => !!window.Show && Show.on, seat = () => { if (inHub()) Hub.share('cas', box.open ? Object.keys(NAMES).indexOf(game) : null); };
  function brag(k, b, mult) { const v = Stakes.value(b) * (mult - 1) / Stakes.RATE; if (inHub() && v >= 20) Floor.win({ g: Object.keys(NAMES).indexOf(k), m: Math.round(mult * 100) / 100, v: Math.round(v * 100) / 100 }); }

  /* ---------- playing ---------- */
  function done(k, rec, mult, paid) { if (act && k === 'wheel') rested = wheelEnd(); if (act && k === 'roulette') beltOff = act.off; res[k] = { mult, bet: rec.bet, paid, rec }; act = null; let_go(); brag(k, rec.bet, mult); if (mult > 1) { mult >= 5 ? Snd.knife() : Snd.win(); buzz(60); } else if (mult < 1) Snd.lose(); if (box.open) draw(); else { bet.draw(); toast(`${NAMES[k]}: ${mult > 1 ? 'you won, ' + times(mult) : mult === 1 ? 'a draw' : 'you lost'}`); } }
  function stakeUp() { const why = bet.why(); if (why) { toast(why); return null; } const s = Stakes.take(bet.get()); if (!s) { toast('Part of that bet is no longer yours. Pick again.'); draw(); } return s; }
  const newId = () => Date.now().toString(36) + Math.floor(Stakes.rnd() * 1e9).toString(36);
  function go() {
    if (act || locked()) return; if (game === 'crash' && auto.trim() && !target()) return toast('The cash out has to be 1.01× or more, or empty'); past[game] = load().log[game] || [];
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
    if (crashTick()) { if (box.open && game === 'crash') { refresh(); paint(); } run(); }
  }
  setInterval(() => { if (act && act.dur || unfinished('crash')) loop(); }, 500); /* a tab in the background gets no animation frames */
  function fit(c) { const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h]; }
  const ease = u => 1 - Math.pow(1 - clamp(u, 0, 1), 4);
  function paint() { if (box.open) ({ crash: paintCrash, roulette: paintBelt, wheel: paintWheel, blackjack: () => { } })[game](); }
  function paintCrash() {
    const c = box.querySelector('.sky canvas'); if (!c) return; const [x, w, h] = fit(c), o = unfinished('crash'), r = !o && res.crash && res.crash.rec, t = o ? Math.max(0, (Date.now() - o.t0) / 1000) : r ? reach(r.end) : 0, m = o ? climb(t) : r ? r.end : 1, T = Math.max(8, t * 1.12), M = Math.max(2, m * 1.15), L = 46, B = 26, px = s => L + s / T * (w - L - 14), py = v => h - B - (v - 1) / (M - 1) * (h - B - 18), bad = r && !r.out;
    x.font = '600 13px Barlow, system-ui'; x.fillStyle = '#a9b3b6'; x.strokeStyle = '#3a4349'; x.lineWidth = 1; x.textAlign = 'right'; x.textBaseline = 'middle'; const st = [.25, .5, 1, 5, 10, 20, 50].find(s => (M - 1) / s <= 5) || 50; for (let v = 1; v <= M; v = st > 1 && v === 1 ? st : v + st) { x.fillText(v + '×', L - 8, py(v)); x.beginPath(); x.moveTo(L, py(v)); x.lineTo(w - 8, py(v)); x.stroke(); }
    x.textAlign = 'center'; const ss = [2, 5, 10, 20].find(s => T / s <= 6) || 20; for (let s = 0; s <= T; s += ss) x.fillText(s + 's', px(s), h - 10);
    if (t > 0) { x.beginPath(); for (let i = 0; i <= 80; i++) x.lineTo(px(t * i / 80), py(Math.min(m, Math.exp(GROW * t * i / 80)))); x.strokeStyle = bad ? '#ff8478' : '#93d562'; x.lineWidth = 4; x.lineJoin = 'round'; x.stroke(); x.lineTo(px(t), h - B); x.lineTo(px(0), h - B); x.fillStyle = bad ? '#ff847826' : '#93d56226'; x.fill(); }
    const mark = r ? r.out : o && o.auto; if (mark && mark <= M) { x.setLineDash([6, 6]); x.strokeStyle = '#ffcf40'; x.lineWidth = 2; x.beginPath(); x.moveTo(L, py(mark)); x.lineTo(w - 8, py(mark)); x.stroke(); x.setLineDash([]); }
    const e = box.querySelector('.mult'), s = o ? Date.now() < o.t0 ? 'Starting' : times2(m) : r ? (r.out ? times2(r.out) + '<small>You cashed out here<br>It crashed at ' + times2(r.end) + '</small>' : times2(r.end) + '<small>Crashed</small>') : 'Place a bet<small>Cash out before it crashes</small>'; if (e.sig !== s) { e.sig = s; e.innerHTML = s; } e.className = 'mult' + (bad ? ' bad' : r ? ' good' : '');
  }
  let beltOff = 0; const times2 = m => m.toFixed(2) + '×';
  function paintBelt() {
    const st = box.querySelector('.pockets'); if (!st) return; const w = st.children[0].offsetWidth + 6, l = load().log.roulette, rest = act ? 0 : Array.isArray(l) && l.length ? POCKETS.indexOf(l[0]) : 0; let pos = 30 + Math.max(0, rest) + beltOff;
    if (act) { const was = past.roulette && past.roulette.length ? Math.max(0, POCKETS.indexOf(past.roulette[0])) : 0, to = 60 + act.at + act.off; pos = lerp(15 + was + beltOff, to - 15 * (act.at > 8 ? 1 : 0), ease((performance.now() - act.t) / act.dur)); const n = Math.round(pos); if (n !== act.n) { act.n = n; Snd.tick(); } }
    st.style.transform = `translateX(${st.parentElement.clientWidth / 2 - (pos + .5) * w + 3}px)`;
  }
  let rested = 0; const wheelEnd = () => Math.PI * 12 - (act.at + act.off) * Math.PI * 2 / WHEEL.length;
  function paintWheel() {
    const c = box.querySelector('.wheel canvas'); if (!c) return; const [x, w, h] = fit(c), R = Math.min(w, h) / 2 - 14, N = WHEEL.length, a = Math.PI * 2 / N; let turn = rested;
    if (act) { turn = lerp(rested % (Math.PI * 2), wheelEnd(), ease((performance.now() - act.t) / act.dur)); const n = Math.floor(turn / a + .5); if (n !== act.n) { act.n = n; Snd.tick(); } }
    x.save(); x.translate(w / 2, h / 2 + 6); x.rotate(turn); WHEEL.forEach((m, i) => { x.save(); x.rotate(i * a); x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, -Math.PI / 2 - a / 2, -Math.PI / 2 + a / 2); x.closePath(); x.fillStyle = m ? TINT[m] : i % 2 ? '#2b3236' : '#343c41'; x.fill(); x.strokeStyle = '#111416'; x.lineWidth = 2; x.stroke(); x.fillStyle = m === 5 ? '#14181a' : m ? '#fff' : '#a9b3b6'; x.font = `700 ${Math.round(R * .095)}px "Barlow Condensed", system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(times(m), 0, -R * .86); x.restore(); });
    x.beginPath(); x.arc(0, 0, R * .3, 0, 7); x.fillStyle = '#171b1e'; x.fill(); x.lineWidth = 4; x.strokeStyle = '#e9b93a'; x.stroke(); x.beginPath(); x.arc(0, 0, R, 0, 7); x.stroke(); x.restore();
    x.fillStyle = '#eef1f0'; x.beginPath(); x.moveTo(w / 2 - 12, 0); x.lineTo(w / 2 + 12, 0); x.lineTo(w / 2, 30); x.fill(); const r = !act && res.wheel; if (r) { x.fillStyle = '#eef1f0'; x.font = `700 ${Math.round(R * .22)}px "Barlow Condensed", system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(times(r.mult), w / 2, h / 2 + 8); }
  }

  /* ---------- opening and closing ---------- */
  const behind = on => { for (const id of ['panel', 'tools', 'hud', 'show', 'shop']) if ($(id)) $(id).inert = on; };
  function show(g) { if (G.g) return; if (NAMES[g] && !act) game = g; if (box.open) return draw(); from = document.activeElement; if (typeof clearInput === 'function') clearInput(); behind(true); box.show(); seat(); box.scrollTop = 0; if (unfinished('crash')) run(); draw(); const t = box.querySelector('#casinotabs [aria-pressed=true]:not(:disabled)'); if (t) t.focus(); }
  const close = () => { if (box.open) box.close(); };
  box.addEventListener('close', () => { behind(false); seat(); ui(true); const e = from && from.isConnected ? from : document.querySelector('[data-open=casino]'); if (e && e.focus) e.focus(); });
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const { tab, act: a, colour: c } = b.dataset; if (tab) { game = tab; seat(); draw(); } else if (c) { pick = c; draw(); }
    else if (a === 'close') close(); else if (a === 'hit') hit(); else if (a === 'stand') stand(); else if (a === 'double') double();
    else if (a === 'go') { const o = game === 'crash' && unfinished('crash'); if (o) { const t = (Date.now() - o.t0) / 1000; if (t >= 0) cashOut(Math.min(TOP, climb(t))); } else go(); }
  });
  box.addEventListener('input', e => { if (e.target.id === 'autoat') auto = e.target.value; });
  box.addEventListener('toggle', e => { if (e.target.tagName === 'DETAILS') oddsOpen = e.target.open; }, true);
  box.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && box.open) { e.stopImmediatePropagation(); close(); } }, true);
  addEventListener('storage', e => { if (box.open && !act && ['ccCasino', 'ccInv', 'ccShop'].includes(e.key)) draw(); });
  addEventListener('resize', () => { if (box.open) paint(); });
  { const f = phaseCheck; phaseCheck = function () { f(); if (G.g && box.open) close(); }; } /* a match that starts takes over */
  homeHTML = (f => () => f().replace('<p id="msg"', () => '<button class="toshop" data-open="casino"><span>Casino</span><small>Bet skins or coins</small></button><p id="msg"'))(homeHTML);
  /* the 3D scene behind rests. In the hub it still moves twice a second, so friends see this player standing still */
  let drawn = 0; render = (f => ms => { if (!box.open || window.Show && Show.on && ms - drawn > 500) { drawn = ms; f(ms); } })(render);
  document.addEventListener('click', e => { if (e.target.closest('[data-open=casino]')) show(); });
  if (unfinished('crash')) run(); if (!G.g) ui(true);
  return { show, close, get open() { return box.open; }, odds: { crashPoint, climb, reach, POCKETS, PAYS, hue, WHEEL, hand, deal, judge, BJ_BACK, EDGE, TOP } };
})();
