/* node test/hub.js: the hub's own tools with two people: plots, walls, using things, taking over, sharing, events, leaving */
const { open, page } = require('./run.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; }, dir = process.env.SHOTS;
(async () => {
  const { b, c } = await open({ w: 900, h: 560 }), A = await page(c, 'Ann'), B = await page(c, 'Bo'), ms = t => A.waitForTimeout(t); await A.fill('#nick', 'Ann'); await B.fill('#nick', 'Bo');
  await A.click('[data-show=go]'); await A.waitForFunction(() => Show.state.code); const code = await A.evaluate(() => Show.state.code); await B.evaluate(c => { enter(c, false); }, code); await B.waitForFunction(() => Show.on); await ms(800);
  if (dir) await A.screenshot({ path: dir + '/start.png' });
  await A.evaluate(() => { const p = Hub.plots.shop; [Hub.me.x, Hub.me.z] = p.at(0, 1.8); }); await ms(500); ok(await A.isVisible('[data-show=use]'), 'a thing nearby offers a button'); ok(await A.evaluate(() => { const o = { x: Hub.plots.shop.x, y: 0, z: Hub.plots.shop.z }; return Hub.collide(o) && Math.hypot(o.x - Hub.plots.shop.x, o.z - Hub.plots.shop.z) > .5; }), 'walls push out');
  await A.evaluate(() => { const q = Hub.plots.stage.bench0; [Hub.me.x, Hub.me.z] = q.at(0, 1.1); }); await ms(400); await A.keyboard.press('e'); await ms(600); ok(await A.evaluate(() => Hub.mode && Hub.mode.id === 'bench'), 'E sits down'); ok(await B.evaluate(() => { const l = Hub.peers('sit'); return l.length === 1 && l[0].n === 'Ann' && Hub.lead('sit').n === 'Ann'; }), 'the other sees who sits');
  if (dir) await A.screenshot({ path: dir + '/sit.png' }); await A.keyboard.press('Escape'); await ms(500); ok(await B.evaluate(() => !Hub.peers('sit').length) && await A.evaluate(() => !Hub.mode), 'Escape stands up and removes it');
  await B.evaluate(() => { window.got = []; Hub.on('hi', (d, a) => got.push([d, a.n])); }); await A.evaluate(() => { for (let i = 0; i < 4; i++) Hub.emit('hi', i); }); await ms(700); ok(await B.evaluate(() => JSON.stringify(got) === '[[0,"Ann"],[1,"Ann"],[2,"Ann"],[3,"Ann"]]'), 'four events each arrive once');
  ok(await A.evaluate(() => Hub.share('big', 'x'.repeat(3000)) === false), 'too much data is refused');
  await A.keyboard.press('m'); await ms(200); if (dir) await A.screenshot({ path: dir + '/map.png' }); await A.click('[data-hub=garage]'); await ms(500); ok(await A.evaluate(() => Math.hypot(Hub.me.x, Hub.me.z) > 45), 'the map jumps'); if (dir) await A.screenshot({ path: dir + '/garage.png' });
  await A.evaluate(() => { window.bye = 0; Hub.onLeave(() => bye++); }); await A.click('[data-show=leave]'); await ms(300); ok(await A.evaluate(() => bye === 1 && !Show.on && !G.g), 'leaving tells the sections');
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
