/* node test/poker-rules.js: hand ranking, betting, side pots, and thousands of whole games in which no chip may appear or vanish */
const R = require('../poker-rules.js'); let bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad++; };
const C = s => s.split(' ').map(q => 'A23456789TJQK'.indexOf(q[0]) + 13 * 'shdc'.indexOf(q[1])), S = s => R.score(C(s)), N = s => R.nameOf(S(s));

/* ---------- ranking ---------- */
const order = ['As Ks 9h 7d 5c 3s 2h', '2s 2h 9h 7d 5c 4s Kh', 'As Ah 9h 7d 5c 4s 2h', '3s 3h 2h 2d 9c Ks Jh', 'As Ah 2h 2d 9c Ks Jh', '2s 2h 2d 9c Ks Jh 5d', 'As 2h 3d 4c 5s Kh Kd', '2h 3d 4c 5s 6h Ad Ac', 'As Kh Qd Jc Ts 2h 2d', '2s 4s 6s 8s Ts Ah Ad', '2s 2h 2d 3c 3s Kh Qd', 'As Ah Ad 2c 2s 3h 4d', '2s 2h 2d 2c As Kh Qd', 'As 2s 3s 4s 5s Kh Kd', '5h 6h 7h 8h 9h Ad As', 'Ts Js Qs Ks As 2h 3d'];
ok(order.every((s, i) => !i || S(s) > S(order[i - 1])), 'sixteen hands rank in the right order');
ok(N(order[15]) === 'Royal flush' && N(order[13]) === 'Straight flush to the five' && N(order[10]) === 'Full house, twos over threes' && N(order[6]) === 'Straight to the five' && N(order[4]) === 'Two pair, aces and twos', 'hands are named');
ok(S('As Ks Qh Jd 9c 2s 3h') === S('Ad Kc Qs Jh 9d 3c 2h') && S('Ks Kh 4d 4c 9s 9h 2d') === S('Ks Kh 9s 9h 4d 3c 2d'), 'only the best five cards count');
ok(S('2s 2h 2d 5c 5s 5h Kd') === S('5c 5s 5h 2s 2h 9d Kd'), 'two threes of a kind make a full house');
ok(S('Qs Ks As 2s 3s 9h 9d') < S('2h 2d 2c 3d 3c 9s 8s') && N('Qs Ks As 2h 3d 9h 7d') === 'High card, ace', 'a straight does not go around the ace');
/* every five-card hand: the known number of each kind */
{ const n = Array(9).fill(0); for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) for (let d = c + 1; d < 52; d++) for (let e = d + 1; e < 52; e++) n[Math.floor(R.score([a, b, c, d, e]) / 16 ** 5)]++; ok(n.join() === '1302540,1098240,123552,54912,10200,5108,3744,624,40', 'all 2,598,960 five-card hands: ' + n.join()); }

/* ---------- betting ---------- */
const G = (...c) => ({ p: c.map(chips => ({ chips })), sb: 5, bb: 10 }), sum = g => g.p.reduce((s, p) => s + p.chips + (p.put || 0), 0);
{ const g = G(100, 100); R.start(g); ok(g.btn === 0 && g.p[0].bet === 5 && g.p[1].bet === 10 && g.turn === 0, 'heads up, the dealer posts the small blind and acts first'); R.act(g, 'call'); ok(g.turn === 1 && R.options(g).call === 0, 'the big blind may still act'); R.act(g, 'call'); ok(g.turn === -1, 'a check ends the round'); R.street(g); ok(g.board.length === 3 && g.turn === 1, 'after the flop the other one acts first'); }
{ const g = G(1000, 1000, 1000); R.start(g); ok(g.turn === 0 && R.options(g).min === 20, 'the smallest raise is one big blind'); ok(!R.act(g, 'raise', 15) && !R.act(g, 'raise', 5000) && !R.act(g, 'raise', 20.5) && !R.act(g, 'raise', NaN) && !R.act(g, 'jump') && g.turn === 0, 'wrong raises are refused'); R.act(g, 'raise', 50); ok(R.options(g).min === 90, 'the next raise is at least as big'); }
{ const g = G(1000, 1000, 70); R.start(g); R.act(g, 'raise', 50); R.act(g, 'call'); R.act(g, 'raise', 70); ok(g.turn === 0 && R.options(g).max === 0 && R.options(g).call === 20, 'a short all-in does not let the others raise again'); }
{ const g = G(100, 6, 100); R.start(g); R.act(g, 'fold'); ok(g.p[1].chips === 1 && g.turn === 1, 'folds to the small blind'); R.act(g, 'call'); ok(g.turn === -1 && R.runout(g), 'the big blind has nobody left to bet against'); }

/* ---------- side pots ---------- */
const deckFor = (hands, board, btn, n) => { const d = [], order = []; for (let k = 1; k <= n; k++) order.push(n === 2 ? (btn + k + 1) % n : (btn + k) % n); for (let r = 0; r < 2; r++) for (const i of order) d.push(C(hands[i])[r]); const b = C(board), used = new Set([...d, ...b]), rest = [...Array(52).keys()].filter(c => !used.has(c)); d.push(rest.pop(), b[0], b[1], b[2], rest.pop(), b[3], rest.pop(), b[4]); return [...rest, ...d.reverse()]; };
const allIn = g => { while (g.turn >= 0) { const o = R.options(g); o.max ? R.act(g, 'raise', o.max) : R.act(g, 'call'); } while (g.board.length < 5) R.street(g); return R.finish(g); };
{ const g = G(50, 100, 200); R.start(g, deckFor(['As Ah', 'Ks Kh', 'Qs Qh'], '2c 3d 7h 8s 9c', 0, 3)); allIn(g); ok(g.p.map(p => p.chips).join() === '150,100,100', 'three all in: the best hand wins only what it matched, the rest goes down the line'); }
{ const g = G(100, 100, 100); R.start(g, deckFor(['As Kh', 'Ad Kc', 'Qs Qh'], 'Ac 3d 7h 8s 9c', 0, 3)); allIn(g); ok(g.p.map(p => p.chips).join() === '150,150,0' && g.p[2].out, 'equal hands split the pot'); }
{ const g = G(500, 500, 500); R.start(g); R.act(g, 'raise', 100); R.act(g, 'raise', 300); R.act(g, 'fold'); R.act(g, 'fold'); ok(g.turn < 0 && R.alone(g), 'everyone folds'); R.finish(g); ok(g.p.map(p => p.chips).join() === '400,610,490' && !g.show, 'the last one takes the pot and shows nothing'); }
{ const g = G(500, 500, 500); R.start(g); R.act(g, 'raise', 200); const t = sum(g); R.drop(g, 0); R.act(g, 'raise', 220); ok(g.p[0].chips === 0 && g.p[0].out, 'someone who leaves takes their chips off the table'); while (g.turn >= 0) R.act(g, 'fold'); R.finish(g); ok(sum(g) === t - 300, 'and what they bet stays in the pot'); }

/* ---------- whole games ---------- */
function play(chips, brain, r = Math.random) {
  const g = { p: chips.map(c => ({ chips: c })) }, total = chips.reduce((a, b) => a + b); let hands = 0;
  while (g.p.filter(p => p.chips > 0).length > 1) {
    if (hands > 400) return { fail: 'never ends' }; Object.assign(g, R.blinds(total / chips.length, hands++)); R.start(g); let steps = 0;
    for (; ;) { while (g.turn >= 0) { if (++steps > 500) return { fail: 'stuck' }; const i = g.turn, p = g.p[i], o = R.options(g), [a, to] = brain(g, i, o); if (!R.act(g, a, to)) return { fail: `refused ${a} ${to} ${JSON.stringify(o)}` }; if (g.p.some(q => q.chips < 0 || !Number.isInteger(q.chips)) || sum(g) !== total) return { fail: 'chips changed' }; } if (R.alone(g) || g.board.length === 5) break; R.street(g); }
    if (new Set([...g.board, ...g.p.flatMap(p => p.cards)]).size !== g.board.length + g.p.reduce((s, p) => s + p.cards.length, 0)) return { fail: 'a card came twice' }; R.finish(g); if (sum(g) !== total) return { fail: 'chips changed at the end' };
  }
  return { hands, win: g.p.findIndex(p => p.chips > 0) };
}
const wild = (g, i, o) => { const x = Math.random(); return x < .2 ? ['fold'] : x < .65 || !o.max ? ['call'] : ['raise', o.min + Math.floor(Math.random() ** 3 * (o.max - o.min + 1))]; };
{ let fail = '', n = 0; for (let i = 0; i < 6000 && !fail; i++) { const k = 2 + i % 5, r = play([...Array(k)].map(() => 1 + Math.floor(Math.random() * (i % 3 ? 2000 : 30))), wild); if (r.fail) fail = r.fail; else n += r.hands; } ok(!fail, `6000 random games with uneven stacks, ${n} hands ${fail}`); }
{ const w = [0, 0, 0]; for (let i = 0; i < 9000; i++) w[play([100, 200, 300], (g, j, o) => o.max && Math.random() < .3 ? ['raise', o.max] : ['call']).win]++; ok(Math.abs(w[0] / 9000 - 1 / 6) < .02 && Math.abs(w[2] / 9000 - .5) < .025, 'with equal skill, the chance to win follows the chips: ' + w.map(n => (n / 90).toFixed(1) + '%').join(' ')); }
const brain = style => (g, i, o) => { const p = g.p[i]; return R.bot({ cards: p.cards, board: g.board, rivals: g.p.filter((q, j) => j !== i && R.inHand(q)).length, ...o, cur: g.cur, bet: p.bet, chips: p.chips, pot: R.pot(g), bb: g.bb, style }); };
{ const N = +process.env.GAMES || 100, b = brain({ loose: .5, bold: .5 }), t = Date.now(), meet = foe => { let w = 0; for (let i = 0; i < N; i++) { const r = play([1000, 1000, 1000, 1000], (g, j, o) => j ? b(g, j, o) : foe(g, j, o)); if (r.fail) { ok(false, r.fail); break; } if (r.win === 0) w++; } return w / N; }, caller = meet((g, i, o) => ['call']), rnd = meet(wild), shove = meet((g, i, o) => o.max ? ['raise', o.max] : ['call']);
  console.log(`     against three bots (25% is even): always calls ${(caller * 100).toFixed(0)}%, plays at random ${(rnd * 100).toFixed(0)}%, always all in ${(shove * 100).toFixed(0)}%, ${Date.now() - t} ms`); ok(caller < .25 && rnd < .2 && shove < .3, 'bots beat careless play'); }
console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
