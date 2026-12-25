/* the casino in the hub, with a friend watching: node test/casino-hub.js */
const { open, page } = require('./run.js'); let bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad = 1; }, dir = process.env.SHOTS;
(async () => {
  const { b, c } = await open({ w: 1100, h: 700 }), A = await page(c, 'Ann'), B = await (async () => { const q = await b.newContext({ viewport: { width: 700, height: 500 } }); return page(q, 'Bo'); })(), ms = t => A.waitForTimeout(t);
  await A.fill('#nick', 'Ann'); await B.fill('#nick', 'Bo'); await A.click('[data-show=go]'); await A.waitForFunction(() => Show.state.code); const code = await A.evaluate(() => Show.state.code); await B.evaluate(c => { enter(c, false); }, code); await B.waitForFunction(() => Show.on);
  const shot = async (n, x, z, X, Z) => { if (!dir) return; await A.evaluate(([x, z, X, Z]) => { const p = Hub.plots.casino, a = p.at(x, z), t = p.at(X, Z); [Hub.me.x, Hub.me.z] = a; Hub.me.ang = Hub.view.yaw = Math.atan2(t[0] - a[0], t[1] - a[1]); }, [x, z, X, Z]); await ms(900); await A.screenshot({ path: `${dir}/${n}.jpg`, type: 'jpeg' }); };
  await shot('front', 0, 33, 0, 0); await shot('hall', 0, 14, 0, -10); await shot('crash', -8, -3, -17, -3); await shot('roulette', 8, -3, 17, -3); await shot('wheel', 0, -9, 0, -17);
  /* the friend stands in the casino too: the public hub tells people far away less often */
  await B.evaluate(() => { [Hub.me.x, Hub.me.z] = Hub.plots.casino.at(3, 9); }); const sees = n => B.waitForFunction(n => Hub.peers('cas').length === n, n, { timeout: 2500 }).then(() => true, () => false);
  for (const [id, x, z] of [['crash', -14.4, -3], ['roulette', 14.8, -3], ['wheel', 0, -14.8], ['blackjack', 0, 3.2]]) {
    await A.evaluate(([x, z]) => { const p = Hub.plots.casino; [Hub.me.x, Hub.me.z] = p.at(x, z); }, [x, z]); await ms(500); await A.keyboard.press('e'); await ms(500);
    ok(await A.evaluate(id => Casino.open && document.querySelector('#casinotabs [aria-pressed=true]').dataset.tab === id, id), 'the ' + id + ' stand opens ' + id); ok(await sees(1), 'the friend sees it'); await A.keyboard.press('Escape'); await ms(900);
  }
  ok(await A.evaluate(() => Show.on && !Casino.open) && await sees(0), 'closing goes back to the hub');
  await A.evaluate(() => { Shop.earn(5000); Casino.show('crash'); }); await A.click('[data-alone="1"]'); await A.click('[data-mode=coins]').catch(() => { }); await A.fill('#stakecoins', '4000'); await A.fill('#autoat', '1.2'); await A.click('[data-act=go]'); await A.evaluate(() => { const s = JSON.parse(localStorage.ccCasino); s.open.crash.end = 50; localStorage.ccCasino = JSON.stringify(s); }); await A.waitForSelector('.outcome.gain', { timeout: 9000 }); await ms(500);
  ok((await B.textContent('#toast')).includes('Ann won $80.00 at crash'), 'a friend hears about a good win');
  await A.keyboard.down('w'); await ms(300); const at = await A.evaluate(() => [Hub.me.x, Hub.me.z].join()); await ms(500); ok(at === await A.evaluate(() => [Hub.me.x, Hub.me.z].join()), 'keys typed in the casino do not walk'); await A.keyboard.up('w');
  await b.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
