/* node test/chess-rules.js: the chess rules against known move counts, each way a game can end, and the bot */
const C = require('../public/chess.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
const fen = f => { const [b, t, c, e] = f.split(' '); return { b: [...b.replace(/\//g, '').replace(/\d/g, n => '.'.repeat(n))], t: t === 'b' ? 1 : 0, c: c === '-' ? '' : c, e: e === '-' ? -1 : C.square(e), h: 0, seen: {}, last: null }; };
const perft = (s, d) => d ? C.moves(s).reduce((n, m) => n + (d === 1 ? 1 : perft(C.play(s, C.text(m)), d - 1)), 0) : 1, run = (s, l) => l.split(' ').reduce((q, m) => q && C.play(q, m), s);
ok(perft(C.start(), 3) === 8902, 'start position, 3 deep');
ok(perft(fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -'), 2) === 2039, 'castling, pins and en passant, 2 deep');
ok(perft(fen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -'), 4) === 43238, 'endgame with en passant pins, 4 deep');
ok(perft(fen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -'), 3) === 9467, 'promotions, 3 deep');
ok(C.over(run(C.start(), 'f2f3 e7e5 g2g4 d8h4')).w === 1, "fool's mate"); ok(run(C.start(), 'e2e5') === null, 'an illegal move is refused');
ok(C.over(fen('7k/5Q2/6K1/8/8/8/8/8 b - -')).why === 'stalemate', 'stalemate'); ok(C.over(fen('7k/8/6K1/8/8/8/8/6N1 b - -')).w === -1, 'a lone knight cannot win'); ok(!C.over(fen('7k/8/6K1/8/8/8/7P/8 b - -')), 'a pawn can');
ok(/three/.test(C.over(run(C.start(), 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')).why), 'threefold repetition');
ok(C.bot(fen('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - -'), 1) === 'd1d8', 'the bot finds a mate in one');
let s = C.start(), n = 0, w = 0; while (!C.over(s) && n < 160) { const t = performance.now(); s = C.play(s, C.bot(s, s.t ? 0 : 1)); w = Math.max(w, performance.now() - t); n++; } const r = C.over(s); console.log('bot game', n, r, 'slowest', Math.round(w) + 'ms'); ok(r && r.w !== 1 && w < 400, 'the normal bot is not beaten by the easy one');
process.exit(bad ? 1 : 0);
