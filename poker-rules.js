/* Crate Clash poker, the rules only: no-limit Texas hold'em for 2 to 6 players. poker.js runs the tables and the clock.
   A card is 0 to 51: c % 13 is the rank (0 is the ace, 12 the king), Math.floor(c / 13) the suit (spades, hearts, diamonds, clubs).
   A game is { p: [players], btn, sb, bb, ... } and a player { chips, out }. Everything else in both is set here. */
'use strict';
const crypto = require('crypto');
const high = c => c % 13 || 13, suit = c => Math.floor(c / 13); /* high: 1 for a two up to 13 for an ace */
const shuffled = (r = n => crypto.randomInt(n)) => { const d = [...Array(52).keys()]; for (let i = 51; i > 0; i--) { const j = r(i + 1); [d[i], d[j]] = [d[j], d[i]]; } return d; };

/* ---------- what a hand is worth: a number, higher is better, equal is a tie. For 5 to 7 cards ---------- */
const cnt = new Uint8Array(14), suits = new Uint8Array(4);
/* the highest card of a straight in a mask of ranks, or 0. The ace also counts below the two */
const run = m => { m = m << 1 | m >> 12 & 1; for (let h = 13; h >= 4; h--) if ((m >> h - 4 & 31) === 31) return h; return 0; };
function score(l) {
  cnt.fill(0); suits.fill(0); let mask = 0; for (const c of l) { const h = high(c); cnt[h]++; suits[suit(c)]++; mask |= 1 << h - 1; }
  const put = (cat, ...k) => { let v = cat; for (let i = 0; i < 5; i++) v = v * 16 + (k[i] || 0); return v; };
  const f = suits.findIndex(n => n >= 5); let fm = 0; if (f >= 0) { for (const c of l) if (suit(c) === f) fm |= 1 << high(c) - 1; const s = run(fm); if (s) return put(8, s); }
  let four = 0, three = 0, three2 = 0, pair = 0, pair2 = 0; for (let h = 13; h; h--) { const n = cnt[h]; if (n === 4) four = four || h; else if (n === 3) { if (!three) three = h; else three2 = three2 || h; } else if (n === 2) { if (!pair) pair = h; else pair2 = pair2 || h; } }
  const rest = (n, m, ...no) => { const o = []; for (let h = 13; h && o.length < n; h--) if (m >> h - 1 & 1 && !no.includes(h)) o.push(h); return o; };
  if (four) return put(7, four, ...rest(1, mask, four)); if (three && (three2 || pair)) return put(6, three, Math.max(three2, pair));
  if (fm) return put(5, ...rest(5, fm)); const s = run(mask); if (s) return put(4, s); if (three) return put(3, three, ...rest(2, mask, three));
  if (pair2) return put(2, pair, pair2, ...rest(1, mask, pair, pair2)); if (pair) return put(1, pair, ...rest(3, mask, pair)); return put(0, ...rest(5, mask));
}
const ONE = ['', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace'], MANY = ONE.map(n => n === 'six' ? 'sixes' : n + 's');
function nameOf(v) {
  const k = i => Math.floor(v / 16 ** (4 - i)) % 16, a = k(0), b = k(1);
  return [() => `High card, ${ONE[a]}`, () => `Pair of ${MANY[a]}`, () => `Two pair, ${MANY[a]} and ${MANY[b]}`, () => `Three ${MANY[a]}`, () => `Straight to the ${ONE[a]}`, () => `Flush, ${ONE[a]} high`, () => `Full house, ${MANY[a]} over ${MANY[b]}`, () => `Four ${MANY[a]}`, () => a === 13 ? 'Royal flush' : `Straight flush to the ${ONE[a]}`][Math.floor(v / 16 ** 5)]();
}

/* ---------- one hand ---------- */
const next = (g, i, ok) => { for (let k = 1; k <= g.p.length; k++) { const j = (i + k) % g.p.length; if (ok(g.p[j])) return j; } return -1; };
const inHand = p => p.live && !p.fold, can = p => inHand(p) && p.chips > 0;
function pay(g, p, n) { n = Math.min(n, p.chips); p.chips -= n; p.bet += n; p.put += n; return n; }

/* deals the hole cards and posts the blinds. deck is only passed in by tests */
function start(g, deck = shuffled()) {
  g.deck = [...deck]; g.board = []; g.show = null; g.win = null; g.hands = (g.hands || 0) + 1;
  for (const p of g.p) Object.assign(p, { live: !p.out && p.chips > 0, fold: false, bet: 0, put: 0, at: -1, cards: [], last: '' });
  const on = p => p.live, n = g.p.filter(on).length; if (n < 2) throw Error('A hand needs two players');
  g.btn = next(g, g.btn === undefined ? -1 : g.btn, on); g.iSb = n === 2 ? g.btn : next(g, g.btn, on); g.iBb = next(g, g.iSb, on);
  for (let r = 0; r < 2; r++) for (let k = 0, i = g.iSb; k < n; k++, i = next(g, i, on)) g.p[i].cards.push(g.deck.pop());
  pay(g, g.p[g.iSb], g.sb); pay(g, g.p[g.iBb], g.bb); g.p[g.iSb].last = 'Small blind'; g.p[g.iBb].last = 'Big blind'; g.cur = g.bb; g.raise = g.bb; turnAfter(g, g.iBb);
}
/* whose turn it is after seat i, or -1 when this round of betting is over */
function turnAfter(g, i) {
  const live = g.p.filter(inHand); if (live.length < 2) return g.turn = -1;
  g.turn = next(g, i, p => can(p) && (p.bet < g.cur || p.at < 0 && g.p.some(q => q !== p && can(q)))); return g.turn;
}
/* what the player whose turn it is may do. to is always their whole bet this round, not what is added */
function options(g) {
  const p = g.p[g.turn]; if (!p) return null; const call = Math.min(g.cur - p.bet, p.chips), rivals = g.p.filter(q => q !== p && can(q)), top = Math.min(p.bet + p.chips, Math.max(0, ...rivals.map(q => q.bet + q.chips)));
  /* after an all-in smaller than a full raise, someone who already acted may call but not raise again */
  const open = p.at < 0 || g.cur - p.at >= g.raise, raise = open && top > g.cur; return { call, min: raise ? Math.min(g.cur + g.raise, top) : 0, max: raise ? top : 0 };
}
/* plays a move for the player whose turn it is. false if it is not allowed, and then nothing changes */
function act(g, a, to = 0) {
  const p = g.p[g.turn], o = options(g); if (!o) return false; const i = g.turn;
  if (a === 'fold') { if (o.call) { p.fold = true; p.last = 'Fold'; } else p.last = 'Check'; }
  else if (a === 'call') { p.last = o.call ? 'Call' : 'Check'; pay(g, p, o.call); }
  else if (a === 'raise') {
    if (!o.max || !Number.isInteger(to) || to < o.min || to > o.max) return false; const by = to - g.cur; p.last = (g.cur ? 'Raise to ' : 'Bet ') + to; pay(g, p, to - p.bet);
    if (by >= g.raise) g.raise = by; g.cur = to;
  } else return false;
  if (inHand(p) && !p.chips) p.last = 'All in'; p.at = g.cur; turnAfter(g, i); return true;
}
/* someone leaves for good: their chips go with them, what they bet stays in the pot */
function drop(g, i) { const p = g.p[i]; p.out = true; p.chips = 0; if (p.live && !p.fold && g.deck && !g.win) { p.fold = true; p.last = 'Left'; if (g.turn === i || g.p.filter(inHand).length < 2) turnAfter(g, i); } }

const pot = g => g.p.reduce((s, p) => s + (p.put || 0), 0), alone = g => g.p.filter(inHand).length < 2;
/* no more betting is possible, so the hands are turned over before the last cards come */
const runout = g => g.turn < 0 && !alone(g) && g.p.filter(can).length < 2;
function street(g) { for (const p of g.p) { p.bet = 0; p.at = -1; if (inHand(p) && p.chips) p.last = ''; } g.cur = 0; g.raise = g.bb; g.deck.pop(); const n = g.board.length ? 1 : 3; for (let i = 0; i < n; i++) g.board.push(g.deck.pop()); turnAfter(g, g.btn); }
/* the pots, smallest first: [{ n: chips, who: seats that can win it }] */
function pots(g) {
  const live = g.p.filter(inHand), out = []; let low = 0; for (const top of [...new Set(live.map(p => p.put))].sort((a, b) => a - b)) { const n = g.p.reduce((s, p) => s + Math.min(p.put, top) - Math.min(p.put, low), 0); out.push({ n, who: live.filter(p => p.put >= top).map(p => g.p.indexOf(p)) }); low = top; }
  /* what someone who left had bet above everybody else */
  const extra = pot(g) - out.reduce((s, o) => s + o.n, 0); if (extra > 0 && out.length) out[out.length - 1].n += extra; return out;
}
/* pays the pots and closes the hand. g.win: [{ i: seat, n: chips won }], g.show: the seats that turn their cards over */
function finish(g) {
  const put = g.p.map(p => p.put).sort((a, b) => b - a), best = g.p.find(p => p.put === put[0]); if (inHand(best) && put[0] > put[1]) { const back = put[0] - put[1]; best.put -= back; best.chips += back; best.bet = Math.max(0, best.bet - back); }
  const won = new Map(), one = alone(g), v = g.p.map(p => !one && inHand(p) ? score([...p.cards, ...g.board]) : -1); if (!one) { g.show = g.p.map((p, i) => i).filter(i => v[i] >= 0); for (const i of g.show) g.p[i].last = nameOf(v[i]); }
  for (const o of pots(g)) { const top = Math.max(...o.who.map(i => v[i])), l = o.who.filter(i => v[i] === top); let odd = o.n % l.length; const each = Math.floor(o.n / l.length); for (let i = g.btn, k = 0; k < l.length;) { i = (i + 1) % g.p.length; if (!l.includes(i)) continue; k++; won.set(i, (won.get(i) || 0) + each + (odd-- > 0 ? 1 : 0)); } }
  for (const [i, n] of won) g.p[i].chips += n; g.win = [...won].filter(w => w[1]).map(([i, n]) => ({ i, n })); for (const p of g.p) { p.put = 0; p.bet = 0; if (!p.chips) p.out = true; } g.turn = -1; return g.win;
}

/* ---------- bots. They get only what a person in their seat would see ---------- */
/* the chance to win against n unknown hands, by playing the rest out many times */
function equity(cards, board, n, tries = 160) {
  const used = new Set([...cards, ...board]), d = []; for (let c = 0; c < 52; c++) if (!used.has(c)) d.push(c); let w = 0; const need = 5 - board.length + 2 * n;
  for (let t = 0; t < tries; t++) {
    for (let i = 0; i < need; i++) { const j = i + Math.floor(Math.random() * (d.length - i)), c = d[i]; d[i] = d[j]; d[j] = c; }
    const b = [...board, ...d.slice(2 * n, need)], me = score([...cards, ...b]); let ties = 1; for (let k = 0; k < n; k++) { const s = score([d[2 * k], d[2 * k + 1], ...b]); if (s > me) { ties = 0; break; } if (s === me) ties++; } if (ties) w += 1 / ties;
  }
  return w / tries;
}
/* q: { cards, board, rivals, call, min, max, cur, bet, chips, pot, bb, style: { loose, bold } 0..1 } */
function bot(q) {
  const r = Math.random(), e = equity(q.cards, q.board, q.rivals), fair = 1 / (q.rivals + 1), { loose, bold } = q.style, size = k => Math.max(q.min, Math.min(q.max, Math.round(q.cur + (q.pot + q.call) * k))), early = !q.board.length;
  /* a big bet usually means a good hand */
  const fear = q.call ? .03 + .13 * Math.min(1, q.call / Math.max(1, q.pot)) * (q.call > q.bb ? 1 : .3) : 0, mine = e - fear, price = q.call / (q.pot + q.call);
  const strong = mine > fair + (1 - fair) * (early ? .2 : .42) - bold * .05; if (q.max && strong && r < .55 + bold * .3) { const to = size((early ? .7 : .5) + Math.random() * .4); return to > q.max * .75 && mine > .72 ? ['raise', q.max] : ['raise', to]; }
  if (!q.call) return q.max && r < .05 + bold * .12 && !early ? ['raise', size(.5)] : ['call']; if (mine + loose * .05 > price + (early ? .02 : 0)) return ['call'];
  return q.max && r < bold * .04 && q.call <= q.bb * 3 ? ['raise', size(.8)] : ['fold'];
}
/* the blinds grow every eight hands, so that a game always ends */
const LEVELS = [1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 200, 300, 500], EVERY = 8;
function blinds(average, hands) { const l = Math.min(LEVELS.length - 1, Math.floor(hands / EVERY)), bb = Math.max(2, Math.round(average / 50 * LEVELS[l])); return { bb, sb: Math.max(1, Math.floor(bb / 2)), left: EVERY - hands % EVERY }; }
module.exports = { score, nameOf, shuffled, start, options, act, drop, street, finish, pots, pot, alone, runout, inHand, equity, bot, blinds };
