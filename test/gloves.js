/* the cases with gloves, wearing them, and who sees it: node test/gloves.js. SHOTS=folder saves pictures */
const { open, page } = require('./run.js'), dir = process.env.SHOTS; let bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad = 1; };
(async () => {
  const { b, c } = await open(), p = await page(c, 'A'), shot = (n, q = p) => dir && q.screenshot({ path: `${dir}/${n}.png` });
  const o = await p.evaluate(() => {
    const G0 = CRATES.map((_, c) => c).filter(glovesIn), all = SKINS.filter(isGlove), seen = c => { const r = rng(c + 9), l = [0, 0]; for (let i = 0; i < 4000; i++) { const d = roll(r, c, .5); if (d.k === KNIFE) l[isGlove(SKINS[d.s]) ? 0 : 1]++; } return l; };
    const was = G.g; G.g = { seed: 5, cf: { R: 11, stk: 0 }, P: [{}, {}], W: [] }; const rising = [...Array(11)].map((_, r) => crateOf(r)); G.g = was;
    return { n: G0.length, crates: CRATES.map((_, c) => seen(c)).every(([g, k], c) => G0.includes(c) ? g > 1500 && !k : k > 1500 && !g), full: G0.every(c => POOLS[c].every(l => l.length)), guns: G0.every(c => POOLS[c].flat().every(i => cratesOf(SKINS[i]).length === 1)),
      looks: all.length === Body.GLOVES.length - 1 && all.every((s, i) => Items.part(s[0] + '/' + s[1]).g === i + 1), rising: new Set(rising).size === 11 && rising.every((c, i) => !i || CRATES[c][1] > CRATES[rising[i - 1]][1]),
      far: Body.read(Body.clean(Body.pack(6, 20, 30, 10, 10, 10, 20, 20, 12) + '.777')), top: Number.isSafeInteger(Body.MAX) };
  });
  ok(o.n === 3 && o.crates, 'three crates have gloves and no knives, the others knives and no gloves'); ok(o.full && o.guns, 'each has every rarity, and only new skins'); ok(o.looks, 'every pair has its place in a look'); ok(o.rising, 'rising crates go from the cheapest to the dearest');
  ok(o.top && o.far.gloves.name === 'Pit Crew' && o.far.hair && o.far.bag && o.far.skin, 'the largest look survives being tidied');
  await p.evaluate(() => { const s = JSON.parse(localStorage.ccShop); s.coins = 9000; localStorage.ccShop = JSON.stringify(s); }); await p.click('[data-open=shop]'); await p.waitForTimeout(300); ok(await p.locator('.cases b small').count() === 3, 'the shop marks the cases with gloves'); if (dir) { await p.evaluate(() => document.querySelector('[data-case="10"]').scrollIntoView({ block: 'end' })); await shot('shop'); }
  await p.click('[data-case="8"]'); const odds = await p.textContent('#shop table'); ok(/Gloves\s*0\.4%/.test(odds) && !/Knife/.test(odds) && await p.locator('.inside li').count() === 14, 'the case page lists gloves, not knives'); await shot('case');
  await p.evaluate(() => { let n = 0; Math.random = () => n++ ? .3 : .9999; }); await p.click('[data-shop=open]'); await p.click('[data-shop=skip]'); await shot('won'); const it = await p.evaluate(() => Inventory.all()[0]); ok(it.k === 4 && it.s >= 0 && it.v > 147 && it.v < 190 && /gloves|wraps/.test(await p.textContent('.won p')), `gloves are won, saved and named: ${it.key}, $${it.v}`);
  await p.reload(); await p.waitForTimeout(600); const look = () => p.evaluate(() => (Body.read(Me.h).gloves || {}).name || ''); ok(!await look(), 'nothing on the hands yet');
  await p.evaluate(() => Inventory.open()); await p.click('#inv [data-inv=use]'); ok(it.key.endsWith('/' + await look()), 'Wear in the inventory puts them on'); await p.click('#inv [data-inv=use]'); ok(!await look(), 'and takes them off'); await p.keyboard.press('Escape');
  /* in the hub, seen by someone else */
  await p.click('[data-show=private]'); await p.waitForFunction(() => Show.state.code); ok(await p.evaluate(() => !Hub.me.hd), 'gloves are never held'); await p.click('.showacts [data-show=bag]'); await p.click('#showbag [data-show=wear]'); ok(await look() && await p.evaluate(() => Hub.me.h === Me.h && !Hub.me.hd), 'a tap in My skins puts them on'); await shot('bag');
  await p.click('#showbag [data-show=tab][data-id=clothes]'); ok(await p.locator('#showbag [data-show=wear][aria-pressed=true] img').count() === 1, 'the Clothes tab has them too'); await p.click('.showacts [data-show=bag]');
  const q = await page(await b.newContext({ viewport: { width: 700, height: 460 } }), 'B'); await q.fill('#code', await p.evaluate(() => Show.state.code)); await q.click('#joinf button');
  await q.waitForFunction(n => Show.on && [...Show.state.people.values()].some(a => (Body.read(a.h).gloves || {}).name === n), await look(), { timeout: 30000 }); ok(true, 'a friend in the hub gets them');
  await p.evaluate(() => { window.worn = []; const f = Armory.put; Armory.put = (n, ...r) => { if (/^worn/.test(n)) worn.push(n); return f(n, ...r); }; }); await p.waitForFunction(() => worn.length > 3, null, { timeout: 30000 }); ok(await p.evaluate(() => new Set(worn).size >= 2), 'both hands are drawn in them'); await shot('hub');
  /* bets and payouts know them */
  ok(await p.evaluate(() => { let n = 0; const r = rng(4); for (let i = 0; i < 400; i++) { const d = Stakes.skinWorth(170, r); if (isGlove(SKINS[d.s])) n++; } return n > 20; }), 'casino winnings can be gloves');
  await p.evaluate(() => { Inventory.remove(Inventory.all()[0].id); }); ok(!await look(), 'selling them takes them off');
  await b.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
