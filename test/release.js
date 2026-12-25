/* one online match on the finished game: three separate browsers and seven bots, three short minigames. Money agrees everywhere,
   the winner's skins land in their own inventory, and the case shop's challenges count for the right people */
const { open, page } = require('./run.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
(async () => {
  const { b } = await open(), P = []; for (const n of ['Ann', 'Bo', 'Cy']) { const p = await page(await b.newContext({ viewport: { width: 380, height: 300 } }), n); await p.fill('#nick', n); P.push(p); }
  const [A, B, C] = P; await A.click('[data-do=create]'); await A.waitForFunction(() => G.g && G.code); const code = await A.evaluate(() => G.code);
  for (const p of [B, C]) { await p.fill('#code', code); await p.click('#joinf button'); await p.waitForFunction(() => G.g); } await A.waitForTimeout(1200);
  for (const p of P) await p.evaluate(() => { const o = myInput; myInput = function () { return { ...o(), ...G.S.def.ai(G.S.me, G.S.st, G.S) }; }; });
  await A.evaluate(() => { const c = G.g.cf; c.fill = 10; c.R = 3; c.pool = ['draw', 'safe', 'rain'].reduce((m, id) => m | 1 << GAMES.findIndex(g => g.id === id), 0); hostTick(); }); await A.click('[data-do=start]');
  await Promise.all(P.map(p => p.waitForFunction(() => G.g.ph === 'final' && phT() > 2, null, { timeout: 330000, polling: 200 })));
  const s = await Promise.all(P.map(p => p.evaluate(() => { const shop = JSON.parse(localStorage.ccShop || '{}'); return { seat: G.seat, n: G.g.P.length, W: G.g.W.join(), cash: G.g.P.map((_, i) => cash(i)).join(), top: standings()[0].i, inv: Inventory.all().length, val: Inventory.all().reduce((t, i) => t + i.v, 0), mine: potsOf(G.seat), won: G.g.W.filter(w => w === G.seat).length, c: shop.n }; })));
  console.log(JSON.stringify(s)); ok(s.every(x => x.n === 10 && x.W === s[0].W && x.cash === s[0].cash), 'same winners and money on all three'); ok(new Set(s.map(x => x.seat)).size === 3, 'three different seats');
  ok(s.every(x => x.inv === x.won * 10 && Math.abs(x.val - x.mine) < .01), 'each inventory holds exactly the skins that player won');
  ok(s.every(x => x.c.match === 1 && x.c.friend === 1), 'the finished match counts for everyone'); ok(s.every(x => x.c.round === x.won && x.c.win === (x.top === x.seat ? 1 : 0)), 'round and match wins count for the winners only');
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
