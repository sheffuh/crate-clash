/* ten players. node ten.js 1|2, each part on its own PORT */
const { open, page } = require('./run.js'); const part = process.argv[2] || '1'; let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
(async () => {
  const { b, c } = await open({ w: 300, h: 240 }), ms = t => new Promise(f => setTimeout(f, t));
  const add = async (n, code, sel = '#joinf button') => { const p = await page(c, n); await p.evaluate(() => { render = () => { }; }); await p.fill('#nick', n); if (code) { await p.fill('#code', code); await p.click(sel); await p.waitForFunction(() => G.g); } return p; };
  const st = p => p.evaluate(() => G.g ? { ph: G.g.ph, seat: G.seat, host: G.host, n: G.g.P.map(q => q.n + (isBot(q) ? '*' : '')), c: G.g.P.map(q => q.c), W: G.g.W.join(), cash: G.g.P.map((_, i) => cash(i)).join() } : { ph: 'home', msg });
  const A = await add('P0'); await A.click('[data-do=create]'); await A.waitForFunction(() => G.g); const code = await A.evaluate(() => G.code), P = [A]; const fake = (id, o) => A.evaluate(([code, id, o]) => { const bc = new BroadcastChannel('r-clash-' + code.toLowerCase()), f = () => bc.postMessage(JSON.stringify({ id, p: { j: 1, n: id, c: 1, h: 1, u: id, ...o } })); f(); (window.fk ||= []).push(setInterval(f, 1000)); }, [code, id, o]);
  if (part === '1') { /* ten real pages */
    for (let i = 1; i < 10; i += 3) P.push(...await Promise.all([0, 1, 2].map(k => add('P' + (i + k), code)))); await ms(900);
    let s = await st(A); ok(s.n.length === 10 && !s.n.join().includes('*'), 'ten people seated: ' + s.n); ok(new Set(s.c).size === 10, 'ten different colours');
    const Q0 = await add('Eve'); await Q0.fill('#code', code); await Q0.click('#joinf button'); await ms(3500); ok(await Q0.evaluate(() => G.watch && G.seat < 0), "the eleventh watches"); await Q0.evaluate(() => leave());
    await P[4].evaluate(() => leave()); await ms(5200); await Q0.fill('#code', code); await Q0.click('#joinf button'); await ms(3000); ok((await st(Q0)).seat >= 0, 'a freed seat can be taken'); const V = Q0;
    await A.evaluate(() => { G.g.cf.pool = 1 << GAMES.findIndex(g => g.name === 'Payday'); startMatch(); }); await ms(300); await A.evaluate(() => setPh('intro', { mi: G.g.q[0] })); await ms(300); await A.evaluate(() => setPh('play')); await ms(9000);
    const all = [...P.filter(p => p !== P[4]), V]; s = await Promise.all(all.map(st)); ok(s.every(x => x.ph === 'play' && x.n.join() === s[0].n.join()), 'all ten pages in the same round');
    const mv = async p => p.evaluate(() => G.S.A.map(a => [a.x, a.z])), x = await mv(A), y = await mv(V); ok(x.every((q, i) => Math.hypot(q[0] - y[i][0], q[1] - y[i][1]) < 4), 'a guest sees everyone where they are');
    await A.evaluate(() => setPh('res', { sc: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], W: [9] })); await ms(600); s = await Promise.all(all.map(st)); ok(s.every(x => x.W === '9' && x.cash === s[0].cash && +x.cash.split(',')[9] > 0), 'seat ten wins the same pot on every page'); console.log('biggest presence, people', Math.max(...await Promise.all(all.map(p => p.evaluate(() => window.maxP)))));
  }
  if (part === '2') { /* ten seats, nine bots: message size, on every minigame */
    await A.evaluate(() => { G.g.cf.fill = 10; hostTick(); startMatch(); }); const n = await A.evaluate(() => GAMES.length), sz = [];
    for (let i = 0; i < n; i++) { await A.evaluate(i => { maxP = 0; G.S = null; G.g.rd = 0; G.g.q[0] = i; setPh('intro', { mi: i }); setPh('play', {}); }, i); await ms(7000); sz.push(await A.evaluate(() => GAMES[G.g.mi].name + ' ' + maxP + (G.S && G.S.A.length === 10 && G.S.A.every(a => [a.x, a.z, a.score].every(Number.isFinite)) ? '' : ' BROKEN'))); } console.log(sz.join(', ')); ok(!sz.join().includes('BROKEN'), 'every minigame runs with ten');
    const worst = await A.evaluate(() => { const g = JSON.parse(JSON.stringify(G.g)); g.P.forEach(p => { p.n = '\u5b57'.repeat(14); p.id = 'k3v6q2rt7wacd4fn'; p.u = 'abcdefghij'; p.by = 'x'.repeat(36); }); g.W = g.q = Array(10).fill(9); g.sc = Array(10).fill(123.456); const a = [-12.34, -12.34, -12.34, -12.34, -12.34, -12.34, -12.34, 123.456, 1, 123456, [...Array(20).keys()]]; return new TextEncoder().encode(JSON.stringify({ n: g.P[0].n, c: 1, h: 1, u: 'abcdefghij', j: 1, g, ht: Date.now(), b: { k: G.S.key, l: Array(9).fill(a) }, m: { k: G.S.key, t: 99999, q: a } })).length; }); ok(worst < 4096, 'worst case message ' + worst + ' of 4096 bytes');
  }
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
