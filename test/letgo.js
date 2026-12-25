/* walking and riding stop when a menu, panel or game opens, when the window loses focus, and on phones. node test/letgo.js */
const { open, page } = require('./run.js'); let bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad = 1; };
(async () => {
  const { b, c } = await open({ w: 1000, h: 640 }), p = await page(c, 'A'), ms = t => p.waitForTimeout(t);
  await p.evaluate(() => { const d = Items.of(Items.cases.find(c => c.group === 'ride').pool.flat()[0]), it = Inventory.add({ key: d.key, k: d.k, w: null, v: d.v }); Items.use('ride', it.id); }); await p.click('[data-show=go]'); await p.waitForFunction(() => Show.on); await ms(1500);
  const home = q => q.evaluate(() => { Object.assign(Hub.me, { x: 0, y: 0, z: 60, vx: 0, vz: 0 }); }), wants = q => q.evaluate(() => { const i = Hub.input; return Math.hypot(i.x, i.z); });
  /* k is down, the thing opens, k is let go in it and pressed again, the thing closes. Nothing may be left held */
  const run = async (name, show, hide) => {
    await home(p); await p.keyboard.down('w'); await ms(250); const walked = await wants(p); await show(); await ms(150); const during = await wants(p); await p.keyboard.up('w'); await p.keyboard.down('a'); await ms(100); const typed = await wants(p); await p.keyboard.up('a');
    await ms(1200); const still = await p.evaluate(() => Math.hypot(Hub.me.vx, Hub.me.vz)); await hide(); await ms(200); const after = await wants(p); ok(walked === 1 && !during && (!typed || name === 'table game') && still < .6 && !after, `${name}: ${[walked, during, typed, still.toFixed(2), after]}`);
  }, js = f => () => p.evaluate(f), esc = () => p.keyboard.press('Escape'), key = k => () => p.keyboard.press(k);
  for (const [n, w] of [['', 'on foot'], ['ride', 'on a ride']]) {
    if (n) { await home(p); await p.keyboard.press('r'); await ms(400); ok(await p.evaluate(() => Hub.mode && Hub.mode.id === 'ride'), 'on a ride'); }
    await run('menu ' + w, key('o'), esc); await run('friends ' + w, js(() => document.querySelector('#frbtn').click()), js(() => $('friends').close())); await run('panel ' + w, js(() => Hub.sheet('Test', '<p>Test</p>')), js(() => Hub.sheet(null)));
    await run('case shop ' + w, js(() => Shop.show()), esc);
  }
  await p.evaluate(() => Hub.release()); await run('map', key('m'), key('m')); await run('my skins', js(() => document.querySelector('[data-show=bag]').click()), esc); await run('daily trivia', js(() => Daily.show()), js(() => document.querySelector('[data-daily=close]').click())); await run('casino', js(() => Casino.show()), esc);
  await run('table game', js(() => { window.md = Hub.take({ id: 'x', move() { }, pointer: () => true }); }), js(() => Hub.release(md))).catch(e => ok(0, e.message));
  await home(p); await p.keyboard.down('w'); await ms(200); await p.evaluate(() => Arena.open({ mode: 'range' })); await ms(300); await p.keyboard.up('w'); await p.evaluate(() => document.querySelector('[data-ar=leave]').click()); await ms(300); ok(!await wants(p), 'the arena');
  await p.keyboard.down('w'); await ms(100); await p.evaluate(() => dispatchEvent(new Event('blur'))); ok(!await wants(p), 'another window'); await p.keyboard.up('w'); await p.keyboard.down('w'); await ms(100); ok(await wants(p) === 1, 'and walking works again'); await p.keyboard.up('w');
  const t = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), q = await page(t, 'T'); await q.tap('[data-show=go]'); await q.waitForFunction(() => Show.on); await q.waitForTimeout(1200);
  const f = (n, y) => q.evaluate(([n, y]) => $('over').dispatchEvent(new PointerEvent(n, { pointerId: 7, pointerType: 'touch', clientX: 84, clientY: y, bubbles: true })), [n, y]);
  for (const [n, s, h] of [['menu', () => Menu.show(), () => Menu.close()], ['panel', () => Hub.sheet('Test', 'Test'), () => Hub.sheet(null)]]) { await f('pointerdown', 740); await f('pointermove', 690); const on = await wants(q); await q.evaluate(s); await f('pointermove', 680); const off = await wants(q); await q.evaluate(h); await f('pointermove', 670); ok(on === 1 && !off && !await wants(q), 'phone stick, ' + n); await f('pointerup', 670); }
  await b.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', e.message.slice(0, 400)); process.exit(1); });
