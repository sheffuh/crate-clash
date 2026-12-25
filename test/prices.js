/* skin prices follow rarity, and cases cannot be farmed: node test/prices.js */
const { open, page } = require('./run.js'); let bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad = 1; };
(async () => {
  const { b, c } = await open(), p = await page(c, 'A');
  const o = await p.evaluate(() => {
    const X = CRATES.map(q => q[1]), W = WEAR.map(q => q[1]), band = BASE.map((q, k) => k === KNIFE ? [q[0] * Math.min(...KNIFE_WEAR), q[1] * Math.max(...KNIFE_WEAR)] : [q[0] * Math.min(...W) * Math.min(...X), q[1] * Math.max(...W) * Math.max(...X)]);
    const r = rng(77), seen = RAR.map(() => [1e9, 0]); for (let i = 0; i < 80000; i++) { const d = roll(r, i % CRATES.length, .05), q = seen[d.k]; q[0] = Math.min(q[0], d.v); q[1] = Math.max(q[1], d.v); }
    const back = CRATES.map((_, k) => { let s = 0; for (let i = 0; i < 20000; i++) s += Math.round(Shop.open1(k, r).v * 10); return s / 20000 / Shop.price[k]; });
    return { band, seen, back, price: CRATES.map((_, k) => Shop.price[k]), start: Shop.coins };
  });
  ok(o.band.every((q, k) => !k || q[0] > o.band[k - 1][1]), 'the cheapest of each rarity beats the dearest of the one below: ' + o.band.map(q => q.map(v => v.toFixed(2)).join('-')).join(', '));
  ok(o.seen.every((q, k) => q[0] >= o.band[k][0] - .01 && q[1] <= o.band[k][1] + .01), 'opened skins stay inside their band');
  ok(o.back.every(v => v > .6 && v < .8), 'selling a case\'s skins returns ' + o.back.map(v => (v * 100).toFixed(0) + '%').join(' ') + ' of its price (' + o.price.join(', ') + ' coins)');
  ok(o.start >= o.price[0], 'a new player can open a first case: ' + o.start + ' coins');
  await p.evaluate(() => Inventory.add({ key: 'karambit/Solar Fade', k: 4, w: 3, v: 245.25 })); await p.reload(); await p.waitForTimeout(600);
  ok(await p.evaluate(() => { const l = Inventory.all(); return l.length === 1 && l[0].v === 245.25 && l[0].s >= 0; }), 'a skin saved at an old price is still there, at that price');
  await b.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
