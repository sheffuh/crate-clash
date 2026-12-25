/* node full.js [rounds]: three separate browsers play one whole match online, nothing skipped. One hosts, one joins by link, one by code */
const { open, page } = require('./run.js'), R = process.argv[2] || '3'; let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
(async () => {
  const { b } = await open(), ctx = () => b.newContext({ viewport: { width: 420, height: 320 } });
  const A = await page(await ctx(), 'Ann'); await A.fill('#nick', 'Ann'); await A.click('[data-do=create]'); await A.waitForFunction(() => G.g && G.code); const code = await A.evaluate(() => G.code);
  const B = await page(await ctx(), 'Bo', '#room-' + code), C = await page(await ctx(), 'Cy'); await B.waitForTimeout(800);
  if (!await B.evaluate(() => !!G.g)) { await B.fill('#nick', 'Bo'); ok(await B.inputValue('#code') === code, 'link fills in the code'); await B.click('#joinf button'); }
  await C.fill('#nick', 'Cy'); await C.fill('#code', code); await C.click('#joinf button'); const P = [A, B, C];
  for (const p of [B, C]) await p.waitForFunction(() => G.g); await A.waitForTimeout(1000);
  await A.click(`[data-set=R][data-v="${R}"]`);
  /* the game's own bot brain moves each person, through the normal input path */
  for (const p of P) await p.evaluate(() => { const o = myInput; myInput = function () { return { ...o(), ...G.S.def.ai(G.S.me, G.S.st, G.S) }; }; });
  await A.click('[data-do=start]');
  const st = p => p.evaluate(() => ({ people: G.g.P.filter(q => !isBot(q)).length, W: G.g.W.join(), sc: G.g.sc.join(), cash: G.g.P.map((_, i) => cash(i).toFixed(2)).join(), pot: G.g.W.reduce((a, _, r) => a + potOf(r), 0), sum: G.g.P.reduce((a, _, i) => a + cash(i), 0), bets: G.g.P.reduce((a, _, i) => a + Bets.net(i), 0), B: JSON.stringify(G.g.B), game: GAMES[G.g.mi].name }));
  const same = async l => { const s = await Promise.all(P.map(st)); ok(s.every(x => x.people === 3 && x.W === s[0].W && x.sc === s[0].sc && x.cash === s[0].cash && x.B === s[0].B) && Math.abs(s[0].pot + s[0].bets - s[0].sum) < .01 && s[0].cash.split(',').every(v => +v >= 0), `${l}: ${s[0].game}, winners ${s[0].W}, money ${s.map(x => x.cash).join(' | ')}, bets ${s[0].bets}`); };
  for (let r = 0; r < +R; r++) { await Promise.all(P.map(p => p.waitForFunction(r => G.g.ph === 'res' && G.g.rd === r && phT() > .8, r, { timeout: 150000, polling: 100 }))); await same('round ' + (r + 1)); }
  await Promise.all(P.map(p => p.waitForFunction(() => G.g.ph === 'final' && phT() > 1, null, { timeout: 60000, polling: 100 }))); await same('final');
  await A.click('[data-do=again]'); await A.waitForTimeout(1200); ok((await Promise.all(P.map(p => p.evaluate(() => G.g.ph)))).every(x => x === 'lobby'), 'everyone back in the lobby');
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
