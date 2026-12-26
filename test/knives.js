/* the Knife case and the ruby knives: node test/knives.js. SHOTS=folder saves pictures */
const { open, page } = require('./run.js'), dir = process.env.SHOTS; let bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad = 1; };
(async () => {
  const { b, c } = await open(), p = await page(c, 'A'), shot = n => dir && p.screenshot({ path: `${dir}/${n}.png` });
  const o = await p.evaluate(() => {
    const K = KNIFE_CASE, N = 200000, r = rng(4242), seen = new Set(), ruby = [1e9, 0]; let knife = 0, red = 0, other = 0, sum = 0;
    for (let i = 0; i < N; i++) { const d = Shop.open1(K.id, r), s = SKINS[d.s]; seen.add(d.key); sum += Shop.worth(d.v); if (isRuby(s)) { red++; ruby[0] = Math.min(ruby[0], d.v); ruby[1] = Math.max(ruby[1], d.v); } if (d.k === KNIFE) knife++; else if (s[1] !== 'Gravel') other++; }
    const low = Math.min(...SKINS.flatMap(s => cratesOf(s).map(c => s[6] === KNIFE ? 1e9 : BASE[s[6]][0] * CRATES[c][1]))), g = SKINS[K.cheap];
    return { knife: knife / N, red: red / N, other, kinds: seen.size, back: sum / N / Shop.price[K.id], price: Shop.price[K.id], dear: Math.max(...CRATES.map((_, i) => Shop.price[i]), ...Items.cases.map(c => Shop.price[c.id])), ruby, top: BASE[KNIFE][1] * Math.max(...KNIFE_WEAR), cheapest: BASE[g[6]][0] * CRATES[0][1] === low && g[7].includes('0'),
      types: new Set(K.rubies.map(i => SKINS[i][0])).size, blades: new Set(SKINS.filter(s => s[6] === KNIFE && !isGlove(s)).map(s => s[0])).size, inMatch: POOLS.flat(2).some(i => isRuby(SKINS[i])), keys: new Set(SKINS.map(s => s[0] + '/' + s[1])).size === SKINS.length, looks: new Set(SKINS.map(s => s[2] + s[3])).size === SKINS.length,
      paid: [280, 300, 5000].some(v => isRuby(SKINS[Stakes.skinWorth(v).s])) };
  });
  console.log(JSON.stringify(o)); ok(Math.abs(o.knife - .05) < .002 && Math.abs(o.red - .005) < .0007, `one opening in twenty is a knife (${(o.knife * 100).toFixed(2)}%), one in two hundred a ruby (${(o.red * 100).toFixed(2)}%)`); ok(!o.other && o.cheapest, 'everything else is Gravel, the cheapest skin'); ok(o.kinds === 21, 'all 20 knives can come out');
  ok(o.price > o.dear * 1.5, `it costs far more than every other case (${o.price}, next ${o.dear})`); ok(o.back > .1 && o.back < .7, `selling what comes out returns ${(o.back * 100).toFixed(1)}% of the ${o.price} coins`); ok(o.ruby[0] > o.top, 'every ruby is worth more than every other knife'); ok(o.types === o.blades, 'each kind of knife has a ruby');
  ok(!o.inMatch, 'no ruby is in a match crate'); ok(!o.paid, 'casino winnings are never paid in rubies'); ok(o.keys && o.looks, 'no two skins share a name or colours');
  await p.evaluate(() => { const s = JSON.parse(localStorage.ccShop); s.coins = 5000; localStorage.ccShop = JSON.stringify(s); }); await p.click('[data-open=shop]'); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-case=knives]').scrollIntoView({ block: 'nearest' })); await shot('shop'); await p.click('[data-case=knives]'); await shot('case');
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
  await p.reload(); await p.waitForTimeout(600); ok(await p.evaluate(() => isRuby(SKINS[Inventory.all()[0].s])), 'and is still there after a reload');
  if (dir) { await p.evaluate(() => { const l = KNIFE_CASE.rubies, d = document.createElement('div'); d.id = 'sheet'; d.style = 'position:fixed;inset:0;z-index:99;background:#2b3236;display:grid;grid-template-columns:1fr 1fr;place-items:center'; d.innerHTML = l.map(i => `<div style="text-align:center;color:#fff"><img height="150" src="${iconURL(i)}"><br>${SKINS[i][1]}</div>`).join(''); document.body.append(d); }); await p.waitForTimeout(300); await shot('rubies'); }
  await b.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
