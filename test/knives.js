/* the knife cases and the gem knives: node test/knives.js. SHOTS=folder saves pictures */
const { open, page } = require('./run.js'), dir = process.env.SHOTS; let bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad = 1; };
(async () => {
  const { b, c } = await open(), p = await page(c, 'A'), shot = n => dir && p.screenshot({ path: `${dir}/${n}.png` });
  const all = await p.evaluate(() => KNIFE_CASES.map(K => {
    const N = 200000, r = rng(4242), seen = new Set(), gem = [1e9, 0]; let knife = 0, red = 0, other = 0, sum = 0;
    for (let i = 0; i < N; i++) { const d = Shop.open1(K.id, r), s = SKINS[d.s]; seen.add(d.key); sum += Shop.worth(d.v); if (isGem(s)) { red++; if (gemOf(s) !== K.stone) other++; gem[0] = Math.min(gem[0], d.v); gem[1] = Math.max(gem[1], d.v); } if (BLADES.includes(s[0])) knife++; else if (s[1] !== 'Gravel') other++; }
    const low = Math.min(...POOLS.flatMap((l, c) => l[0].map(i => baseOf(SKINS[i])[0] * CRATES[c][1]))), g = SKINS[K.cheap];
    return { id: K.id, stone: K.stone, knife: knife / N, red: red / N, other, kinds: seen.size, back: sum / N / Shop.price[K.id], mean: K.mean() * 10 / Shop.price[K.id], price: Shop.price[K.id], dear: Math.max(...CRATES.map((_, i) => Shop.price[i]), ...Items.cases.map(c => Shop.price[c.id])), gem, cheapest: baseOf(g)[0] * CRATES[0][1] === low && POOLS[0][0].includes(K.cheap), types: new Set(K.gems.map(i => SKINS[i][0])).size };
  }));
  for (const o of all) {
    console.log(JSON.stringify(o)); ok(Math.abs(o.knife - .05) < .002 && Math.abs(o.red - .005) < .0007 && !o.other && o.cheapest && o.kinds === 21, `${o.id}: ${(o.knife * 100).toFixed(2)}% knives, ${(o.red * 100).toFixed(2)}% ${o.stone}, the rest Gravel, the cheapest skin`);
    ok(o.price > o.dear * 1.5 && o.back > .15 && o.back < .5 && Math.abs(o.back - o.mean) < .03, `  costs ${o.price} coins (the dearest other case ${o.dear}) and gives back ${(o.back * 100).toFixed(1)}%, so opening it over and over loses coins`); ok(o.gem[0] > 2000 && o.gem[1] < 4000 && o.types === 5, `  one for each kind of knife, worth $${o.gem.join(' to $')}`);
  }
  const o = await p.evaluate(() => ({ inMatch: POOLS.flat(2).some(i => isGem(SKINS[i])), keys: new Set(SKINS.map(s => s[0] + '/' + s[1])).size === SKINS.length, looks: new Set(SKINS.map(s => s[2] + s[3])).size === SKINS.length, paid: [280, 2500, 5000].some(v => isGem(SKINS[Stakes.skinWorth(v).s])), price: Shop.price.knives }));
  ok(!o.inMatch, 'no gem is in a match crate'); ok(!o.paid, 'casino winnings are never paid in gems'); ok(o.keys && o.looks, 'no two skins share a name or colours');
  /* rubies from before they were worth thousands, and a gem as a bet */
  await p.evaluate(() => { localStorage.ccInv = JSON.stringify({ l: [['karambit/Ruby Karambit', 0, 266], ['dagger/Ruby Dagger', 3, 345.6], ['karambit/Solar Fade', 3, 243.1]].map(([key, w, v], i) => ({ id: 'old' + i, key, k: 4, w, v, t: 1766600000000 + i, src: 'shop' })), d: [] }); });
  await p.reload(); await p.waitForTimeout(600); const v = await p.evaluate(() => ['old0', 'old1', 'old2'].map(id => Inventory.all().find(i => i.id === id).v)); ok(v[0] === 2090 && v[1] === 3024 && v[2] === 243.1, 'rubies saved at $266 and $345.60 are now worth $' + v.slice(0, 2).join(' and $') + ', and nothing else changed');
  const bet = await p.evaluate(() => { const sum = () => Math.round(Inventory.all().reduce((t, i) => t + i.v, 0) * 10) + Shop.coins, a = sum(), q = Stakes.take({ ids: ['old1'] }), at = Stakes.value(q); Stakes.pay(q, 2); return { up: sum() - a, at, back: Inventory.all().some(i => i.id === 'old1') }; }); ok(bet.back && bet.at === 30240 && Math.abs(bet.up - bet.at) <= 1, 'a gem can be bet, comes back, and a double pays exactly its value');
  await p.reload(); await p.waitForTimeout(600); ok(await p.evaluate(() => Inventory.all().find(i => i.id === 'old1').v) === 3024, 'and its value is raised only once');
  await p.evaluate(() => { localStorage.ccInv = '{"l":[],"d":[]}'; }); await p.reload(); await p.waitForTimeout(600);
  await p.evaluate(() => { const s = JSON.parse(localStorage.ccShop); s.coins = 5000; localStorage.ccShop = JSON.stringify(s); }); await p.click('[data-open=shop]'); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-case=knives]').scrollIntoView({ block: 'nearest' })); await shot('shop'); await p.click('[data-case=knives]'); await shot('case'); await p.click('[data-shop=cases]'); await p.click('[data-case=emerald]'); await shot('case-emerald'); await p.click('[data-shop=cases]'); await p.click('[data-case=knives]');
  ok(await p.evaluate(() => document.querySelectorAll('.inside li').length) === 21 && /95%[^]*4\.5%[^]*0\.5%/.test(await p.textContent('#shop table')), 'the case page lists the odds and all 21 skins');
  await p.evaluate(() => { Math.random = () => .001; }); await p.click('[data-shop=open]'); await p.click('[data-shop=skip]'); await shot('won'); const text = await p.textContent('.won');
  ok(/Ruby/.test(text) && /ruby knife/.test(text) && await p.evaluate(q => Shop.coins === 5000 - q && Inventory.all().length === 1 && Inventory.all()[0].s >= 0, o.price), 'a ruby is paid for, named and saved');
  await p.reload(); await p.waitForTimeout(600); await p.evaluate(() => { const l = JSON.parse(localStorage.ccShop); l.coins = 1e8; localStorage.ccShop = JSON.stringify(l); }); await p.click('[data-open=shop]'); await p.click('[data-case=knives]');
  const real = await p.evaluate(() => {
    const box = document.getElementById('shop'), keep = Inventory.all()[0].id, N = 3000; let knife = 0, wrong = 0;
    for (let i = 0; i < N; i++) { box.querySelector('[data-shop=open]').click(); const at = box.querySelectorAll('.strip .gun img')[40].src; box.querySelector('[data-shop=skip]').click(); const it = Inventory.all().find(q => q.id !== keep); if (box.querySelector('.won .gun img').src !== at || box.querySelector('.won h2').textContent !== it.key.split('/')[1]) wrong++; if (it.k === KNIFE) knife++; Inventory.remove(it.id); }
    return { rate: knife / N, wrong };
  });
  ok(Math.abs(real.rate - .05) < .016 && !real.wrong, `3,000 presses of the real button gave ${(real.rate * 100).toFixed(1)}% knives, and the reel always stopped on what was saved`);
  await p.reload(); await p.waitForTimeout(600); ok(await p.evaluate(() => isGem(SKINS[Inventory.all()[0].s])), 'and is still there after a reload');
  if (dir) { await p.evaluate(() => { const l = KNIFE_CASES.flatMap(c => c.gems), d = document.createElement('div'); d.id = 'sheet'; d.style = 'position:fixed;inset:0;z-index:99;background:#2b3236;display:grid;grid-template-columns:repeat(5,1fr);place-items:center'; d.innerHTML = l.map(i => `<div style="text-align:center;color:#fff"><img width="185" src="${iconURL(i)}"><br>${SKINS[i][1]}</div>`).join(''); document.body.append(d); }); await p.waitForTimeout(300); await shot('gems'); }
  await b.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
