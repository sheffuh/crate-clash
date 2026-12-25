/* skins you win are saved, shown and kept. node inventory.js 1|2 (alone, online), each part on its own PORT */
const run = require('./run.js'), { open } = run, part = process.argv[2] || '1', still = p => p.evaluate(() => { render = () => { }; }), page = async (...a) => { const p = await run.page(...a); await still(p); return p; }; let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
(async () => {
  const { b } = await open(), ctx = (w = 1000, h = 640) => b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 }), ms = t => new Promise(f => setTimeout(f, t));
  const inv = p => p.evaluate(() => JSON.parse(localStorage.ccInv || '{"l":[]}').l);
  const win = (p, seat) => p.evaluate(s => setPh('res', { sc: G.g.P.map((_, i) => i === s ? 9 : 1), W: [...G.g.W, s] }), seat);
  if (part === '1') {
  const c = await ctx(), p = await page(c, 'solo');
  await p.click('#bag'); ok(await p.isVisible('#inv .none'), 'empty inventory says how to fill it'); await p.keyboard.press('Escape'); ok(!await p.isVisible('#inv'), 'Escape closes it');
  await p.click('[data-do=solo]'); await p.click('[data-do=start]'); await ms(500);
  const seat = await p.evaluate(() => G.seat), pot = await p.evaluate(() => potOf(0)); await win(p, seat); await ms(600);
  let l = await inv(p); ok(l.length === 4 && Math.abs(l.reduce((a, i) => a + i.v, 0) - pot) < .01, 'a win saves the whole pot'); ok(l.every(i => /^\w+\/.+/.test(i.key) && i.id), 'saved by type and name: ' + l[0].key);
  await p.click('#bag'); const t = await p.evaluate(() => phT()); await ms(2500); ok(Math.abs(await p.evaluate(() => phT()) - t) < .3, 'a match against bots waits while it is open'); ok(await p.locator('#invl li').count() === 4, 'shows this match'); await p.click('[data-inv=close]');
  await p.evaluate(() => setPh('open', { rd: 1 })); await win(p, (seat + 1) % 4); await ms(600); ok((await inv(p)).length === 4, 'a lost round adds nothing');
  await p.evaluate(() => leave()); await p.reload(); await still(p); await ms(700); ok((await inv(p)).length === 4 && await p.textContent('#bagn') === '4', 'kept after a reload'); await p.click('.bagrow[data-do=inv]'); ok(await p.isVisible('#inv'), 'opens from the home screen'); await p.click('[data-inv=close]');
  await p.click('[data-do=solo]'); await p.click('[data-do=start]'); await ms(300); ok(await p.evaluate(() => cash(G.seat)) === 0, 'past wins are not money in a new match'); await p.evaluate(() => leave());
  await p.evaluate(() => { const o = JSON.parse(localStorage.ccInv); o.l.push({ id: 'x1', key: 'pistol/Gone Skin', k: 1, w: 1, v: 5, t: 1 }); localStorage.ccInv = JSON.stringify(o); }); await p.click('#bag'); ok(await p.locator('#invl li').count() === 5, 'a skin that no longer exists does not break it');  await p.click('[data-inv=close]');
  const api = await p.evaluate(() => { const n = Inventory.all().length, a = Inventory.add({ key: 'karambit/Solar Fade', k: 4, w: 2, v: 215 }, 'shop'), m = Inventory.all(), one = Inventory.remove(a.id), two = Inventory.remove(a.id); return { n, m: m.length, src: m.find(i => i.id === a.id).src, one: one && one.v, two, end: Inventory.all().length }; }); ok(api.m === api.n + 1 && api.src === 'shop' && api.one === 215 && api.two === null && api.end === api.n, 'add, list, remove once');
  }
  if (part === '2') { /* online: separate browsers */
 
  const A = await page(await ctx(), 'Ann'), B = await page(await ctx(390, 780), 'Bo'); await A.click('[data-do=create]'); await A.waitForFunction(() => G.g && G.code); const code = await A.evaluate(() => G.code); await B.fill('#code', code); await B.click('#joinf button'); await B.waitForFunction(() => G.g); await ms(800); await A.click('[data-do=start]'); await ms(700);
  await win(A, await B.evaluate(() => G.seat)); await B.waitForFunction(() => Inventory.all().length, null, { timeout: 6000 }).catch(() => { }); await ms(300); const n = (await inv(B)).length; ok(n === 4 && !(await inv(A)).length, 'online, only the winner gets the skins');
  const own = await B.evaluate(() => G.seat); await B.reload(); await still(B); await B.waitForFunction(() => G.g && G.seat >= 0, null, { timeout: 15000 }); await ms(1500); ok(await B.evaluate(() => G.seat) === own, 'a quick reload gets the same seat back'); ok((await inv(B)).length === n, 'a reload during the match does not add them twice');
  await B.click('#bag'); await A.evaluate(() => setPh('intro', { rd: 1, mi: 0 })); await ms(600); ok(await B.isVisible('#inv'), 'online it stays open between minigames'); await A.evaluate(() => setPh('play')); await ms(900); ok(!await B.isVisible('#inv') && await B.isDisabled('#bag'), 'online it closes when the minigame starts');
  /* a newcomer in a bot's seat does not get the bot's win */
  const C = await page(await ctx(), 'Cy'); await A.evaluate(() => setPh('res', { sc: [1, 1, 9, 1], W: [G.g.W[0], 2] })); await C.fill('#code', code); await C.click('#joinf button'); await C.waitForFunction(() => G.g && G.seat === 2, null, { timeout: 8000 }); await ms(1200); ok(!(await inv(C)).length, "taking over a bot's seat does not give its earlier wins");
  }
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
