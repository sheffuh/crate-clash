/* node test/casino-server.js: the shared casino tables on the real server, with plain connections instead of browsers. It reads every
   message and fails if anyone could know a result before the bets close. No browser needed. */
const { spawn } = require('child_process'), path = require('path'), crypto = require('crypto'), WebSocket = require('ws'), O = require('../public/casino-odds.js');
const PORT = process.env.PORT || 8132; let srv, bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad++; }, ms = t => new Promise(f => setTimeout(f, t));
const boot = async () => { srv = spawn('node', [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT, CASINO_SCALE: '.1' }, stdio: ['ignore', 'ignore', 'inherit'] }); await ms(700); }; process.on('exit', () => srv.kill());
const until = async (f, t = 60000) => { const e = Date.now() + t; for (; ;) { const v = f(); if (v) return v; if (Date.now() > e) return null; await ms(4); } }; let leaks = 0, seen = 0, n = 0;
const leak = (m, why) => { leaks++; console.log('LEAK', why, JSON.stringify(m)); };
function person(name, room, key = crypto.randomBytes(16).toString('hex')) {
  const p = { name, key, id: crypto.createHash('sha256').update('crate-clash:' + key).digest('hex').slice(0, 16), res: {}, why: {}, t: null, all: [] };
  p.dial = (g = '', i = 0, l = [], origin = `http://localhost:${PORT}`) => new Promise(f => {
    const ws = p.ws = new WebSocket(`ws://localhost:${PORT}/casino`, { origin }); ws.on('open', () => { ws.send(JSON.stringify({ t: 'hi', key, room, n: name, l, g, i })); setTimeout(f, 40, true); }); ws.on('close', c => p.code = c); ws.on('error', () => f(false));
    ws.on('message', d => {
      if (String(d) === 'pong') return; const m = JSON.parse(d); if (m.t === 'res') { p.res[m.id] = m.r; p.why[m.id] = m.why; p.dbl = m.d; } if (m.t !== 'table') return; p.t = m; p.all.push(m); seen++;
      if (/deck|auto|"end":\d/.test(d)) leak(m, 'secret'); if (m.ph === 'open' && ('k' in m || 'crash' in m || m.D)) leak(m, 'early'); if (m.g === 'crash' && m.ph !== 'over' && 'crash' in m) leak(m, 'crash'); if (m.g === 'blackjack' && m.ph === 'play' && m.D.length !== 1) leak(m, 'dealer');
    });
  }); p.send = o => p.ws.send(JSON.stringify(o)); p.at = (g, i = 0) => { p.send({ t: 'at', room, g, i }); return ms(40); };
  p.bet = (o = {}) => { const id = 'bet' + (++n) + 'xxx'; p.send({ t: 'bet', id, g: p.t.g, i: p.t.i, v: 100, s: false, ...o }); return id; }; p.mine = () => p.t.bets.find(b => b.id === p.id); return p;
}
(async () => {
  await boot(); const A = person('Ann', 'ABCD'), B = person('Bo', 'ABCD'), C = person('Cy', 'ABCD'), X = person('Far', 'WXYZ'); ok(!await person('Evil', 'ABCD').dial('crash', 0, [], 'http://evil.example'), 'other sites cannot connect');
  await A.dial('roulette'); await B.dial('roulette'); await C.dial('roulette'); await X.dial('roulette'); const open = async (...l) => { for (const p of l) await until(() => p.t.ph === 'open' && !p.t.bets.length); };

  /* ---------- roulette: one spin for everybody ---------- */
  let a = A.bet({ p: 'red' }); await ms(60); ok(B.t.bets.length === 1 && B.t.bets[0].n === 'Ann' && B.t.bets[0].p === 'red' && B.t.here === 3, 'the others see who bet what'); ok(!X.t.bets.length, 'another hub sees nothing of it');
  const left = A.t.left; ok(left > 1000, 'the table waits for the others'); let b = B.bet({ p: 'black', v: 250, s: true }), c = C.bet({ p: 'green' }); await ms(60); ok(A.t.left <= 250, 'and stops waiting once everybody has bet'); const again = A.bet({ p: 'green' }); await ms(30); ok(A.res[again] === 'back' && A.why[again] === 'twice', 'one bet each');
  await until(() => A.t.ph === 'play'); const late = X.bet({ p: 'purple' }), late2 = C.bet({ p: 'red' }); await ms(30); ok(X.res[late] === 'back' && C.res[late2] === 'back' && C.why[late2] === 'closed', 'late and wrong bets go back'); ok(A.t.k === B.t.k && A.res[a] === 'live', 'everybody sees the same spin'); await until(() => A.t.ph === 'over');
  const pays = (p, id) => p.res[id] === (O.hue(O.POCKETS[p.t.k]) === p.mine().p ? O.PAYS[p.mine().p] : 0); ok(pays(A, a) && pays(B, b) && pays(C, c), 'each is paid for their own colour'); await open(A);

  /* ---------- the wheel, many people and many rounds ---------- */
  const L = [...Array(12)].map((_, i) => person('P' + i, 'QQQQ')); await Promise.all(L.map(p => p.dial('wheel'))); let good = true, sums = new Set(); for (let r = 0; r < 8; r++) { await open(...L); const ids = L.map(p => p.bet()); await until(() => L.every(p => p.t.ph === 'over')); const v = O.WHEEL[L[0].t.k]; sums.add(L[0].t.rid + ':' + v); good = good && L.every((p, i) => p.res[ids[i]] === v && p.t.k === L[0].t.k && p.t.past[0] === v); } ok(good && sums.size === 8, 'twelve people, eight spins, the same result for all');

  /* ---------- crash ---------- */
  /* these three climb at real speed, so they play in a hub of their own while the rest goes on */
  const climbers = (async (A, B, C) => {
    let a, b, c; await Promise.all([A, B, C].map(p => p.dial('crash'))); let hand = 0, autos = 0, lost = 0, same = true, fair = true; for (let r = 0; r < 18 && !(hand > 2 && autos > 2 && lost > 1); r++) {
    await open(A, B, C); a = A.bet({ auto: 1.1 }); b = B.bet({}); c = C.bet({ auto: 1.35 }); await until(() => B.t.ph !== 'open'); await ms(500); if (B.t.ph === 'play' && B.res[b] === 'live') B.send({ t: 'out', id: b, m: 99 }); await until(() => [A, B, C].every(p => p.t.ph === 'over')); const end = A.t.crash;
    same = same && B.t.crash === end && C.t.crash === end; fair = fair && A.res[a] === (end >= 1.1 ? 1.1 : 0) && C.res[c] === (end >= 1.35 ? 1.35 : 0) && B.res[b] <= Math.min(end, 1.12) && (B.res[b] > 1 || end < 1.1); if (A.res[a]) autos++; if (B.res[b]) hand++; if (!C.res[c]) lost++;
  } ok(same && fair, `crash pays what was reached and never more: ${autos} by themselves, ${hand} by hand, ${lost} lost`); await open(A, B, C);
  })(person('Di', 'CCCC'), person('Ed', 'CCCC'), person('Flo', 'CCCC'));
  await A.at('crash');
  A.bet({ auto: .5 }); A.bet({ v: 10, auto: 1.05 }); const nan = A.bet({ auto: 'x' }), neg = A.bet({ v: -5 }); await ms(60); ok(!A.t.bets.length && A.res[nan] === 'back' && A.res[neg] === 'back', 'wrong amounts are refused');

  /* ---------- a lost connection ---------- */
  await Promise.all([A, B, C].map(p => p.at('wheel'))); await open(A); a = A.bet(); await ms(40); A.ws.terminate(); await ms(60); ok(B.t.bets.length === 1 && B.t.here === 2, 'a bet stays when its player drops out'); await A.dial('wheel', 0, [a, 'neversent1']); ok(A.res[a] === 'live' && A.res.neversent1 === 'back', 'coming back finds the bet, and one that never arrived goes back'); A.ws.terminate(); await until(() => B.t.ph === 'over'); const v = O.WHEEL[B.t.k]; A.res = {}; await A.dial('', 0, [a]); ok(A.res[a] === v, 'the result waits for a player who was away');
  A.send({ t: 'bet', id: a, g: 'wheel', i: 0, v: 100 }); await ms(40); ok(A.res[a] === v, 'the same bet cannot be played twice'); const thief = person('Thief', 'ABCD'); await thief.dial('', 0, [a]); ok(thief.res[a] === 'back', "nobody hears of someone else's bet");

  /* ---------- blackjack ---------- */
  await Promise.all([A, B, C].map(p => p.at('blackjack', 1))); const W = person('Watcher', 'ABCD'); await W.dial('blackjack', 0); ok(W.t.ct.join() === '1,3,0', 'every table says how many sit there'); let rounds = 0, right = true, dbl = 0, dealt = 0;
  for (; rounds < 25; rounds++) {
    await open(A, B, C); const ids = [A, B, C].map((p, i) => p.bet({ v: 100 * (i + 1) })); await until(() => [A, B, C].every(p => p.t.ph !== 'open')); const want = [false, false, false];
    for (; ;) { const l = [A, B, C].filter(p => p.t.ph === 'play' && !p.mine().end); if (!l.length) break; for (const p of l) { const i = [A, B, C].indexOf(p), e = p.mine(), h = O.hand(e.P).t; const act = p === A ? h < 17 ? 'hit' : 'stand' : p === B ? h < 12 ? 'double' : 'stand' : 'hit', a = act === 'double' && e.P.length > 2 ? 'hit' : act; p.send({ t: 'act', id: ids[i], a, n: e.P.length }); p.send({ t: 'act', id: ids[i], a, n: e.P.length }); if (a === 'double') want[i] = true; await until(() => p.t.ph !== 'play' || p.mine().end || p.mine().P.length > e.P.length, 3000); } }
    await until(() => [A, B, C].every(p => p.t.ph === 'over')); [A, B, C].forEach((p, i) => { const e = p.mine(); right = right && p.res[ids[i]] === O.worth(e.P, p.t.D) && e.dbl === want[i]; dbl += want[i]; if (p.dbl !== want[i]) right = false; }); const D = A.t.D; if (A.t.bets.some(b => O.contests(b.P, D))) { dealt++; right = right && O.hand(D).t >= 17; }
  } ok(right && dealt > 5 && dbl > 1, `${rounds} rounds of blackjack, three hands against one dealer, ${dbl} doubled, clicks that came twice counted once`);
  await open(A, B, C); a = A.bet(); await until(() => A.t.ph === 'over', 9000); ok(typeof A.res[a] === 'number', 'someone who does nothing stands when the time is up');
  const G = [...Array(7)].map((_, i) => person('G' + i, 'GGGG')); await Promise.all(G.map(p => p.dial('blackjack', 0))); const ids = G.map(p => p.bet()); await ms(60); ok(G.filter((p, i) => p.res[ids[i]] === 'live').length === 6 && G.some((p, i) => p.why[ids[i]] === 'full'), 'six at a table, and the seventh bet goes back');
  await climbers; ok(!leaks && seen > 500, `nothing was ever told too early in ${seen} messages`);

  a = 'gone12345'; await open(A, B); await A.at('wheel'); await open(A); a = A.bet(); await ms(40); srv.kill(); await ms(300); await boot(); A.res = {}; await A.dial('wheel', 0, [a]); ok(A.res[a] === 'back', 'after a restart the bet goes back');
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
