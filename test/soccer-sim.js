/* node test/soccer-sim.js: plays whole street soccer games between bots, with no browser, and checks that they end and score sensibly */
const H = require('../public/soccer-sim.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
function play(n, lv, min, lv1 = lv) {
  const S = H.game({ gid: 'x', n, lv, min, R: Array.from({ length: n * 2 }, () => ({ id: '' })) }), dt = 1 / 50, c = {}; let seen = 0, t = 0, idle = 0, still = 0; H.start(S);
  while (S.ph === 'live' && t < 1800) {
    t += dt; for (const a of S.A) H.drive(S, a, H.think(S, a, dt, t), dt, e => { c['do ' + e[0]] = (c['do ' + e[0]] || 0) + 1; H.deed(S, a.i, e); }, H.LEVELS[lv].speed); H.host(S, dt); for (const e of S.ev) if (e[0] > seen) { seen = e[0]; c[e[1]] = (c[e[1]] || 0) + 1; }
    for (const a of S.A) if (![a.x, a.y, a.z, a.ang].every(Number.isFinite) || Math.abs(a.x) > H.HALF || Math.abs(a.z) > H.WIDE) throw Error('lost a player'); const b = S.b; if (![b.x, b.y, b.z].every(Number.isFinite) || Math.abs(b.x) > H.HALF + 1 || Math.abs(b.z) > H.WIDE || b.y > 6) throw Error('lost the ball ' + JSON.stringify(b)); still = b.st === H.FREE ? still + dt : 0; idle = Math.max(idle, still);
  }
  return { S, t, c, idle };
}
for (const n of [1, 2, 3, 4, 5]) for (const lv of [0, 1, 2]) {
  const N = 6, r = Array.from({ length: N }, () => play(n, lv, 2)), avg = f => r.reduce((s, x) => s + f(x), 0) / N, k = q => avg(x => x.c[q] || 0).toFixed(1), goals = avg(x => x.S.sc[0] + x.S.sc[1]), idle = Math.max(...r.map(x => x.idle));
  ok(r.every(x => x.S.ph === 'end' && x.S.sc[0] !== x.S.sc[1]) && goals > 3 && goals < 25 && idle < 12, `${n}v${n} level ${lv}: ${goals.toFixed(1)} goals (${k('power')} power), shots ${k('do s')}, saves ${k('save')}, blocks ${k('block')}, steals ${k('steal')}, tricks ${k('trick')}, passes ${k('do p')}, off the wall ${k('bank')}, volleys ${k('volley')}+${k('bike')}, longest loose ball ${idle.toFixed(1)}s, ${avg(x => x.t).toFixed(0)}s`);
}
console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
