/* skins and coins saved by the first release (27 minigames, no hub items) are still there, unchanged, and can be used */
const { open, page } = require('./run.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
(async () => {
  const { b } = await open(), c = await b.newContext({ viewport: { width: 900, height: 600 } });
  const inv = { l: [['karambit/Solar Fade', 4, 3, 243.1], ['pistol/Gravel', 0, 1, 9.52], ['sniper/Golden Wyrm', 3, 2, 141.77]].map(([key, k, w, v], i) => ({ id: 'old' + i, key, k, w, v, t: 1766600000000 + i, src: 'match', m: 12345 })), d: ['12345.0', '12345.1'] };
  const shop = { coins: 1234, n: { match: 5, win: 2, round: 7, cash: 900, rare: 3, knife: 1, big: 0, full: 0, friend: 1, open: 4 }, day: 20261225, base: {}, got: ['o1'], seen: ['12345.0', '12345.end'] };
  await c.addInitScript(([i, s]) => { if (!localStorage.ccInv) { localStorage.ccInv = i; localStorage.ccShop = s; } }, [JSON.stringify(inv), JSON.stringify(shop)]);
  const p = await page(c, 'old'), all = () => p.evaluate(() => Inventory.all().map(({ id, key, k, w, v, t, s }) => ({ id, key, k, w, v, t, s })));
  const a = await all(); ok(a.length === 3 && inv.l.every(o => a.some(n => ['id', 'key', 'k', 'w', 'v', 't'].every(f => n[f] === o[f]) && n.s >= 0)), 'every saved skin is there with its old value');
  ok(await p.evaluate(() => Shop.coins) >= 1234, 'coins are there'); ok(await p.evaluate(() => { const s = JSON.parse(localStorage.ccShop); return s.got.includes('o1') && s.n.match === 5 && s.n.open === 4; }), 'challenge progress is there');
  const sold = await p.evaluate(() => { Inventory.remove('old1'); return Inventory.all().length; }); ok(sold === 2, 'an old skin can be sold');
  await p.click('[data-show=go]'); await p.waitForFunction(() => Show.on); await p.waitForTimeout(800); ok(await p.evaluate(() => Show.state.me.dk.length === 2), 'old skins are on the stand in the hub');
  await p.reload(); await p.waitForTimeout(800); ok((await all()).length === 2, 'and still there after a reload'); console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
