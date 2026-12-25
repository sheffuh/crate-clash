/* the case shop with the real inventory: node test/shop.js */
const { open, page } = require('./run.js'); let bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad = 1; };
(async () => {
  const { b, c } = await open(), p = await page(c, 'A'), at = () => p.evaluate(() => [Shop.coins, Inventory.all().length]), rich = n => p.evaluate(n => { const s = JSON.parse(localStorage.ccShop); s.coins = n; localStorage.ccShop = JSON.stringify(s); }, n);
  const o = await p.evaluate(() => { const n = [0, 0, 0, 0, 0]; let wrong = 0; for (let i = 0; i < 40000; i++) { const c = i % CRATES.length, d = Shop.open1(c); n[d.k]++; if (!POOLS[c][d.k].includes(d.s) || !(d.v > 0)) wrong++; } return { n: n.map(x => x / 40000), wrong, H: Shop.HARD, knife: knifeChance(0, 10, 10), O: ODDS }; });
  ok(!o.wrong && o.n.every((x, k) => Math.abs(x - o.H[k]) < .012), 'openings follow the listed odds and the case contents');
  ok(o.H[4] < o.knife && [1, 2, 3].every(k => o.H[k] < o.O[k] * .7), 'every good rarity is harder than in a match');
  await p.click('[data-open=shop]'); await p.click('[data-case="7"]'); ok(await p.isDisabled('[data-shop=open]'), 'the starting coins cannot buy the dearest case');
  await rich(5000); await p.click('[data-shop=cases]'); await p.click('[data-case="7"]'); await p.click('[data-shop=open]'); const cost = await p.evaluate(() => Shop.price[7]);
  let v = await at(); ok(v[0] === 5000 - cost && v[1] === 1, 'coins go and the skin is saved before the reel stops'); await p.reload(); await p.waitForTimeout(600); ok(String(await at()) === String(v), 'a reload in mid-spin loses nothing');
  await p.evaluate(() => { for (const it of Inventory.all()) Inventory.remove(it.id); const s = SKINS[POOLS[0][4][0]]; Inventory.add({ key: s[0] + '/' + s[1], k: 4, w: 3, v: 200 }); });
  await p.click('[data-open=shop]'); await p.click('[data-tab=sell]'); await p.click('[data-sell]'); ok((await at())[1] === 1, 'a knife asks before it is sold'); await p.click('[data-sell]'); v = await at(); ok(v[0] === 7000 - cost && v[1] === 0, 'selling pays 10 coins a dollar');
  await p.keyboard.press('Escape'); await p.click('[data-do=solo]'); await p.waitForTimeout(300); await p.click('[data-do=start]');
  await p.evaluate(() => setPh('res', { sc: G.g.P.map((_, i) => i ? 0 : 9), W: [G.seat] })); await p.waitForTimeout(500); await p.evaluate(() => setPh('final')); await p.waitForTimeout(500);
  const n = await p.evaluate(() => JSON.parse(localStorage.ccShop).n); ok(n.match === 1 && n.win === 1 && n.round === 1, 'a match counts once toward challenges');
  await p.click('#panel [data-do=leave]'); await p.click('[data-open=shop]'); await p.click('[data-tab=chal]'); const was = (await at())[0]; await p.click('[data-claim=o1]'); ok((await at())[0] === was + 300 && !await p.$('[data-claim=o1]'), 'a challenge pays once');
  await b.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
