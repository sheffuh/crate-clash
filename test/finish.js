/* finishers: every screen in a room shows the same move at the same moment, none repeats within a match, the results follow, and reduced motion gets a still */
const { open, page } = require('./run.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
(async () => {
  const { b, c } = await open({ w: 420, h: 320 }), P = []; for (const n of ['Ann', 'Bo', 'Cy']) { const p = await page(c, n); await p.fill('#nick', n); P.push(p); }
  const [A, B, C] = P; await C.emulateMedia({ reducedMotion: 'reduce' });
  await A.click('[data-do=create]'); await A.waitForFunction(() => G.g && G.code); const code = await A.evaluate(() => G.code);
  for (const p of [B, C]) { await p.fill('#code', code); await p.click('#joinf button'); await p.waitForFunction(() => G.g); } await A.waitForTimeout(1000);
  await A.evaluate(() => { G.g.cf.fill = 10; hostTick(); startMatch(); setPh('res', { sc: G.g.P.map((_, i) => i), W: [2] }); });
  await Promise.all(P.map(p => p.waitForFunction(() => G.g.ph === 'res', null, { polling: 50 })));
  const s = await Promise.all(P.map(p => p.evaluate(() => ({ m: Finish.MOVES[Finish.pick(G.g.seed, G.g.rd)].n, end: G.g.t0 - G.off + Finish.LEN * 1000, w: G.g.W[0], on: Finish.on(), hid: document.getElementById('panel').hidden }))));
  console.log(JSON.stringify(s)); ok(s.every(x => x.m === s[0].m && x.w === s[0].w), 'same move and winner on all three'); ok(Math.max(...s.map(x => x.end)) - Math.min(...s.map(x => x.end)) < 400, 'clocks within 0.4 s'); ok(s.every(x => x.on && x.hid), 'the finisher plays before the results');
  await C.waitForFunction(() => !document.getElementById('panel').hidden); ok(await A.evaluate(() => Finish.on()), 'reduced motion shows its results sooner');
  await A.waitForFunction(() => !document.getElementById('panel').hidden && phT() > Finish.LEN); ok(await A.evaluate(() => /takes/.test(document.querySelector('#panel h2').textContent)), 'results follow');
  await A.waitForFunction(() => G.g.ph === 'open' && G.g.rd === 1, null, { timeout: 20000 }); ok(true, 'the match moves on by itself');
  ok(await A.evaluate(() => { for (let sd = 1; sd < 300; sd++) if (new Set(Array.from({ length: 12 }, (_, r) => Finish.pick(sd, r))).size !== 12) return false; return true; }), 'no repeats within twelve rounds');
  /* draw every move at many moments with 2 and 10 players: page errors would be printed by run.js, thrown ones fail here */
  await A.evaluate(() => leave()); await A.click('[data-do=solo]'); await A.waitForTimeout(300);
  ok(await A.evaluate(() => { const g = G.g; for (const n of [2, 10]) { g.ph = 'lobby'; g.cf.fill = n; hostTick(); for (let m = 0; m < Finish.MOVES.length; m++) { let sd = 1; while (Finish.pick(sd, 0) !== m) sd++; Object.assign(g, { ph: 'res', seed: sd, rd: 0, W: [n - 1], sc: g.P.map(() => 1), n: g.n + 1 }); for (let t = 0; t < Finish.LEN; t += .3) { g.t0 = now() - t * 1000; phaseCheck(); render(performance.now()); } } } return true; }), 'every move draws with 2 and 10 players');
  /* drawing all of that can take longer than the results stay up */ await A.evaluate(() => { Object.assign(G.g, { ph: 'res', rd: 0, t0: now() - 500, n: G.g.n + 1 }); phaseCheck(); }); await A.keyboard.press('Space'); ok(await A.evaluate(() => !Finish.on() && G.g.ph === 'res' && phT() < Finish.LEN + .5), 'against bots, Space skips to the results');
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
