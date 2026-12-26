/* The odds and rules of the casino's games. Nothing here draws or talks to the network: casino.js plays with it when someone is
   alone, and /casino.js on the server plays the shared tables with it, so both always give the same odds. Load before casino.js. */
'use strict';
const CasinoOdds = (() => {
  const EDGE = .04, TOP = 100, GROW = .1; /* crash: the house's share, the highest multiplier, how fast it climbs */
  /* the chance to reach x is (1 - EDGE) / x, so every target gives back the same on average. u is above 0, up to 1 */
  const crashPoint = u => Math.min(TOP, Math.max(1, Math.floor((1 - EDGE) * 100 / u + 1e-9) / 100));
  const climb = s => Math.floor(100 * Math.exp(GROW * Math.max(0, s)) + 1e-9) / 100, reach = m => Math.log(m) / GROW;
  /* the lowest cash out that leaves a profit of one whole coin on a bet of v coins. Below it, a win would pay nothing */
  const least = v => Math.ceil((1 + 1 / v) * 100 - 1e-6) / 100;
  /* roulette: 15 pockets in the order they pass. 0 green, 1 to 7 red, 8 to 14 black */
  const POCKETS = [0, 11, 5, 10, 6, 9, 7, 8, 1, 14, 2, 13, 3, 12, 4], hue = n => n ? n < 8 ? 'red' : 'black' : 'green', PAYS = { red: 2, black: 2, green: 14 };
  const WHEEL = [5, 0, 1.5, 0, 2, 0, 1.5, 0, 1.5, 0, 0, 2, 0, 3, 0, 1.5, 0, 1.5, 0, 2, 0, 1.5, 0, 0];
  /* blackjack: six decks, shuffled for every round. A card is 0 to 51 */
  const BJ_BACK = .99; /* average return with good play, worked out in test/casino.js */
  const rank = c => c % 13 + 1, points = c => Math.min(10, rank(c));
  function hand(l) { let t = l.reduce((s, c) => s + points(c), 0); const soft = t <= 11 && l.some(c => rank(c) === 1); if (soft) t += 10; return { t, soft, bj: l.length === 2 && t === 21 }; }
  /* the first n cards of the shuffled decks. r gives a random number from 0 up to 1 */
  function deal(r, n = 40) { const d = [...Array(312)].map((_, i) => i % 52); for (let i = 0; i < n; i++) { const j = i + Math.floor(r() * (312 - i)); [d[i], d[j]] = [d[j], d[i]]; } return d.slice(0, n); }
  /* whether the dealer has to draw because of this hand, and what the hand pays once the dealer is finished */
  const contests = (P, D) => { const p = hand(P); return !p.bj && !hand(D).bj && p.t <= 21; };
  function worth(P, D) { const p = hand(P), d = hand(D); if (p.bj || d.bj) return p.bj && d.bj ? 1 : p.bj ? 2.5 : 0; return p.t > 21 ? 0 : d.t > 21 || p.t > d.t ? 2 : p.t === d.t ? 1 : 0; }
  const dealer = (D, deck) => { while (hand(D).t < 17) D.push(deck.shift()); };
  return { EDGE, TOP, GROW, crashPoint, climb, reach, least, POCKETS, hue, PAYS, WHEEL, BJ_BACK, rank, hand, deal, contests, worth, dealer };
})();
if (typeof module !== 'undefined') module.exports = CasinoOdds;
