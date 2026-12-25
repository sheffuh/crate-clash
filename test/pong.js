/* node pong.js: the beer pong rules, that throws can hit and miss, and how often the bots do */
const P = require('../public/pong.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
/* find a throw that takes the slot, straight in or off the table, and one that misses */
const find = (cups, low, slot) => { for (let a = -.12; a <= .12; a += .004) for (let p = 0; p <= 1; p += .01) { const t = P.aim(a, p, low), f = P.fly(P.read(t), cups); if ((slot === undefined ? f.hit >= 0 : f.hit === slot) && f.bounced === low) return t; } return ''; }, MISS = '900,300,100';
for (let i = 0; i < 6; i++) ok(find(63, false, i), 'cup ' + i + ' can be hit'); ok(find(63, true), 'a bounce shot can go in'); ok(P.play(P.start(0), 'x') === null, 'nonsense is refused');
let n = 0, all = 0; for (let a = -.1; a <= .1; a += .005) for (let p = 0; p <= 1; p += .02) { all++; if (P.fly(P.read(P.aim(a, p, true)), 63).hit >= 0) n++; } console.log('bounce shots that go in, over all aims:', (100 * n / all).toFixed(1) + '%');
let s = P.start(0); s = P.play(s, find(63, false)); ok(s.t === 0 && s.left === 1 && P.num(s.cups[1]) === 5, 'one cup gone, one ball left'); const two = P.play(s, find(s.cups[1], false)); ok(two.t === 0 && two.left === 2, 'both in: throw again'); ok(P.play(s, MISS).t === 1, 'a miss passes the turn');
ok(P.num(P.play(P.start(0), find(63, true)).cups[1]) === 4, 'a bounce takes two cups');
let e = { ...P.start(0), cups: [1, 1] }; e = P.play(e, find(1, false)); ok(e.reb && e.t === 1 && !e.end, 'last cup: the other side gets a last chance'); ok(P.play(e, MISS).end.w === 0, 'a miss there ends it'); const o = P.play(e, find(1, false)); ok(!o.end && o.cups.join() === '7,7' && o.t === 0, 'clearing it forces overtime');
for (const k of [0, 1, 2]) { let h = 0, t = 0, len = 0; for (let g = 0; g < 60; g++) { let q = P.start(g & 1); while (!q.end) { q = P.play(q, P.bot(q, k)); t++; if (q.last.took.length) h++; } len += q.n; } console.log('bot', k, 'hits', (100 * h / t).toFixed(0) + '%', 'throws a game', (len / 60).toFixed(0)); }
process.exit(bad ? 1 : 0);
