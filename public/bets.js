/* Bets on who wins the next minigame, placed on the rules card with money won earlier in the match.
   The host keeps every accepted bet in the match state: g.B[round] = [seat, pick, stake, seat, pick, stake, ...]. Everyone works out the
   money from g.W and g.B (cash() in main.js), so all pages agree, also after joining again. A player's own wish travels as `bt` in their presence.
   Rules: one bet each, whole dollars, on anyone. A right bet returns the stake times the number of players, which is a fair price when all
   are equally good. It never returns more than the pot, so winning always beats losing on purpose for a bet. Load before main.js. */
'use strict';
const Bets = (() => {
  const dollars = v => '$' + Math.abs(v).toLocaleString('en-US'), signed = v => (v < 0 ? '\u2212' : '+') + dollars(v);
  let open = false, stake = 0, stakeOf = '';

  /* ---------- the bets of a round ---------- */
  const list = rd => { const q = G.g.B[rd] || [], l = []; for (let i = 0; i + 2 < q.length; i += 3) l.push({ s: q[i], t: q[i + 1], a: q[i + 2] }); return l; };
  const of = (rd, seat) => { const q = G.g.B[rd] || []; for (let i = 0; i + 2 < q.length; i += 3) if (q[i] === seat) return { s: seat, t: q[i + 1], a: q[i + 2] }; };
  const gain = (b, rd) => b.t === G.g.W[rd] ? b.a * (G.g.P.length - 1) : -b.a;
  /* what a seat won or lost by betting in the first n rounds */
  function net(seat, n = G.g.W.length) { let v = 0; for (let rd = 0; rd < n; rd++) { const b = of(rd, seat); if (b) v += gain(b, rd); } return v; }
  /* the highest stake for this round */
  const most = seat => seat < 0 ? 0 : Math.max(0, Math.floor(Math.min(cash(seat, G.g.rd), potOf(G.g.rd) / G.g.P.length)));
  const possible = () => G.g.rd > 0 && G.g.P.some((p, i) => !isBot(p) && most(i) > 0);
  /* match state from another player, checked */
  const clean = q => !Array.isArray(q) ? [] : q.slice(0, MAXR).map(l => { const o = []; if (Array.isArray(l)) for (let i = 0; i + 2 < Math.min(l.length, MAXP * 3); i += 3) { const [s, t, a] = l.slice(i, i + 3); if ([s, t, a].every(Number.isInteger) && s >= 0 && s < MAXP && t >= 0 && t < MAXP && a > 0 && a < 1e5) o.push(s, t, a); } return o; });

  /* ---------- host ---------- */
  /* about half the bots bet, more often on whoever has won more minigames. A bot that stands in for a person leaves their money alone */
  function botBets() {
    const g = G.g, o = [], w = g.P.map((_, i) => 1 + g.W.filter(x => x === i).length), all = w.reduce((a, b) => a + b, 0);
    g.P.forEach((p, i) => { const m = most(i); if (!isBot(p) || p.u || m < 1 || Math.random() < .5) return; let r = Math.random() * all, t = 0; while (t < w.length - 1 && (r -= w[t]) > 0) t++; o.push(i, t, 1 + Math.floor(Math.random() * m)); }); return o;
  }
  /* called while the rules card is up. A bet that breaks the rules is ignored, and one that arrives after the start never gets here */
  function collect() {
    const g = G.g, ps = G.room ? G.room.peers() : [], k = roundKey(); while (g.B.length < g.rd) g.B.push([]); if (!g.B[g.rd]) g.B[g.rd] = botBets();
    g.P.forEach((p, i) => {
      if (isBot(p)) return; const q = p.id === G.id ? G.bet : (ps.find(x => x.peer === p.id) || { presence: {} }).presence.bt; if (!q || q.r !== k) return;
      const { t, a } = q, was = of(g.rd, i); if (!Number.isInteger(t) || !g.P[t] || !Number.isInteger(a) || a < 0 || a > most(i) || (was ? was.t === t && was.a === a : !a)) return;
      g.B[g.rd] = [...list(g.rd).filter(b => b.s !== i), ...(a ? [{ s: i, t, a }] : [])].flatMap(b => [b.s, b.t, b.a]);
    });
  }

  /* ---------- your own bet ---------- */
  const wish = () => { if (G.bet && G.bet.r === roundKey()) return G.bet.a ? { t: G.bet.t, a: G.bet.a } : null; const b = of(G.g.rd, G.seat); return b ? { t: b.t, a: b.a } : null; };
  function place(t, a) { if (G.g.ph !== 'intro' || a > most(G.seat)) return; G.bet = { r: roundKey(), t, a }; if (G.room) G.room.presence({ bt: G.bet }).catch(() => { }); sync(); }
  const who = t => t === G.seat ? 'yourself' : G.g.P[t].n;
  function amount() { const m = most(G.seat), k = roundKey(); if (stakeOf !== k) { stakeOf = k; open = false; const b = wish(); stake = b ? b.a : Math.ceil(m / 2); } return stake = clamp(stake, Math.min(1, m), m); }

  /* ---------- screens ---------- */
  const can = () => G.seat >= 0 && G.g.rd > 0 && most(G.seat) > 0, showing = () => { amount(); return open && can(); };
  const button = () => can() ? `<button class="big alt" id="betb" data-bet="open" aria-expanded="${showing()}"></button>` : '';
  function html() {
    const g = G.g, m = most(G.seat), n = g.P.length;
    return `<h2>Who will win?</h2><p class="lead">A right guess pays back ${n} times your bet.</p>
    <div class="betamt"><button data-bet="less" aria-label="Bet less">&#8722;</button><input type="range" id="stake" min="1" max="${m}" value="${amount()}" aria-label="Your bet in dollars"><button data-bet="more" aria-label="Bet more">+</button><output id="stakev"></output></div>
    <div class="picks${n > 6 ? ' many' : ''}" role="group" aria-label="Bet on">${g.P.map((p, i) => `<button data-bet="${i}">${face(p)}<b>${i === G.seat ? 'You' : esc(p.n)}</b><small></small></button>`).join('')}</div><p class="fine" id="betn"></p>`;
  }
  /* keeps the open card up to date without drawing it again, so a finger on the slider is not disturbed */
  function sync() {
    const e = $('betb'); if (!e || G.g.ph !== 'intro') return; const w = wish(), put = (x, s) => { if (x && x.textContent !== s) x.textContent = s; }, n = G.g.P.length;
    put(e, open ? 'Back to rules' : w ? 'Bet: ' + dollars(w.a) : 'Place a bet'); if (!open) return;
    put($('stakev'), `${dollars(stake)} returns ${dollars(stake * n)}`); if ($('stake') && +$('stake').value !== stake) $('stake').value = stake;
    put($('betn'), w ? `You bet ${dollars(w.a)} on ${who(w.t)}. Tap again to take it back.` : `Pick a player to place your bet. The most you can bet this round is ${dollars(most(G.seat))}.`);
    for (const b of document.querySelectorAll('.picks button')) { const i = +b.dataset.bet, wins = G.g.W.filter(x => x === i).length; b.setAttribute('aria-pressed', !!w && w.t === i); put(b.querySelector('small'), wins ? `${wins} ${wins === 1 ? 'win' : 'wins'}` : ''); }
  }
  function setStake(v) { stake = clamp(v, 1, most(G.seat)); const w = wish(); if (w) place(w.t, stake); sync(); }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-bet]'); if (!b || !G.g || G.g.ph !== 'intro' || !can()) return; const v = b.dataset.bet;
    if (v === 'open') { open = !showing(); ui(true); } else if (v === 'less') setStake(stake - 1); else if (v === 'more') setStake(stake + 1);
    else { const w = wish(), t = +v; place(t, w && w.t === t ? 0 : amount()); }
    if (e.detail && document.activeElement && document.activeElement.dataset.bet) document.activeElement.blur(); /* after a click, Space means Ready again */
  });
  document.addEventListener('input', e => { if (e.target.id === 'stake' && G.g && G.g.ph === 'intro') setStake(+e.target.value | 0); });
  /* under the round number while the minigame runs */
  const reminder = () => { const g = G.g, b = g.ph === 'play' && G.seat >= 0 && of(g.rd, G.seat); return b ? `<span>You bet ${dollars(b.a)} on ${esc(who(b.t))}</span>` : ''; };
  /* on the results: your own bet above the ranking, everybody else's below it */
  function mine() { const b = G.seat >= 0 && of(G.g.rd, G.seat), v = b && gain(b, G.g.rd); return b ? `<p class="mybet ${v < 0 ? 'lost' : 'won'}">Your ${dollars(b.a)} bet on ${esc(who(b.t))} ${v < 0 ? 'lost' : 'won ' + dollars(v)}.</p>` : ''; }
  function others() {
    const rd = G.g.rd, l = list(rd), me = l.find(b => b.s === G.seat), rest = l.filter(b => b !== me).map(b => [esc(G.g.P[b.s].n), gain(b, rd)]).sort((a, b) => b[1] - a[1]);
    return rest.length ? `<p class="fine bets">${me ? 'Other bets' : 'Bets'}: ${rest.map(([n, x]) => `${n} ${signed(x)}`).join(', ')}</p>` : '';
  }
  const total = seat => { if (!G.g.W.some((_, rd) => of(rd, seat))) return ''; const v = net(seat); return `<small class="betsum">Bets ${v ? signed(v) : '$0'}</small>`; };
  return { clean, net, most, possible, collect, place, showing, button, html, sync, reminder, mine, others, total, list };
})();
