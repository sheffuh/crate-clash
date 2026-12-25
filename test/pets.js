/* node test/pets.js 1|2 (give each its own PORT to run both at once). 1: the pet cases and how pets follow, sit, ride along and catch up.
   2: two people in the hub, and the pet corner. SHOTS=folder saves pictures */
const { open, page } = require('./run.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
(async () => {
  const { b, c } = await open(); if ((process.argv[2] || '1') === '1') {
  const p = await page(c, 'pets');
  const reg = await p.evaluate(() => ({ n: Pets.ALL.size, all: [...Pets.ALL.keys()].every(k => Items.of(k)), full: Pets.CASES.every(c => Items.caseOf(c.id).pool.every(l => l.length)), icon: Items.icon('pet/Corgi').length > 2000 }));
  ok(reg.n === 32 && reg.all && reg.full && reg.icon, 'four cases of eight pets, every rarity in each ' + JSON.stringify(reg));
  const r = await p.evaluate(() => {
    const out = {}, dt = 1 / 60, a = { x: 0, y: 0, z: 0, ang: 0, n: 'T' }, go = (key, x, z, v, o) => { const d = Math.hypot(x - a.x, z - a.z), n = Math.ceil(d / v / dt), sx = (x - a.x) / n, sz = (z - a.z) / n; a.ang = Math.atan2(sx, sz); for (let i = 0; i < n; i++) { a.x += sx; a.z += sz; Pets.step(a, key, dt, o); const q = Pets.at(a); out.far = Math.max(out.far || 0, Math.hypot(q.x - a.x, q.z - a.z)); if (![q.x, q.y, q.z, q.ang].every(Number.isFinite)) out.nan = 1; if (out.track) out.track(q); } }, wait = (key, s, o) => { for (let i = 0; i < s * 60; i++) Pets.step(a, key, dt, o); };
    /* round the end of a wall that stands on x 3, z below 10 */
    wait('pet/Corgi', 1); let through = 0, was = 0; out.track = q => { if ((was < 3) !== (q.x < 3) && q.z < 9.8) through++; was = q.x; }; was = Pets.at(a).x; go('pet/Corgi', 0, 11, 5.6); go('pet/Corgi', 6, 11, 5.6); go('pet/Corgi', 6, 0, 5.6); out.track = null; out.through = through; out.walkFar = out.far;
    wait('pet/Corgi', 4); let q = Pets.at(a); out.sit = q.sit; out.gap = Math.hypot(q.x - a.x, q.z - a.z); const x0 = q.x; wait('pet/Corgi', 2); out.still = Math.abs(q.x - x0);
    out.far = 0; go('pet/Corgi', 6, -60, 16); out.fast = out.far; a.x = 200; wait('pet/Corgi', .1); q = Pets.at(a); out.jump = Math.hypot(q.x - a.x, q.z - a.z);
    a.y = 0; wait('pet/Corgi', 1, { ride: 1, seat: .6 }); q = Pets.at(a); out.ride = [Math.hypot(q.x - a.x, q.z - a.z), q.y]; wait('pet/Corgi', 2); out.off = Pets.at(a).y; a.y = 20; wait('pet/Moss Drake', 2, { ride: 1 }); out.fly = Pets.at(a).y; a.y = 0; wait('pet/Corgi', 1); a.y = 0; const g = () => 1; for (let i = 0; i < 60; i++) Pets.step(a, 'pet/Corgi', dt, { ground: g }); out.up = Pets.at(a).y; for (let i = 0; i < 60; i++) Pets.step(a, 'pet/Corgi', dt); out.down = Pets.at(a).y;
    let odd = 0; for (const k of Pets.ALL.keys()) for (const st of [{ run: 1, ph: 2 }, { sit: 1 }, { joy: 1, air: 1 }, { far: 1 }]) try { Pets.show(k, T(0, 0, 0), 1, st); } catch { odd++; } out.odd = odd; Gfx.flush(1); return out;
  });
  ok(!r.nan && !r.odd, 'every pet draws in every pose'); ok(!r.through, 'goes round a wall, not through it'); ok(r.walkFar < 4 && r.gap < 2.6 && r.gap > .7, `stays close: ${r.walkFar.toFixed(1)} walking, ${r.gap.toFixed(1)} standing`); ok(r.sit > .95 && r.still < .02, 'sits still when you stop');
  ok(r.fast < 12, `keeps up at vehicle speed: ${r.fast.toFixed(1)}`); ok(r.jump < 3, 'comes along when you are moved far away'); ok(r.ride[0] < 1.6 && Math.abs(r.ride[1] - .6) < .01 && r.off === 0, 'rides behind you and hops off'); ok(r.fly > 20.5, 'a dragon flies up with you'); ok(r.up === 1 && r.down === 0, 'steps up and drops down');
  } else {
  /* in the hub: Bo sees Ann's pet follow her, and a sold pet goes home */
  const A = await page(c, 'Ann'), B = await page(c, 'Bo'), dir = process.env.SHOTS, ms = t => A.waitForTimeout(t); await A.fill('#nick', 'Ann'); await B.fill('#nick', 'Bo');
  await A.evaluate(() => { for (const k of ['pet/Corgi', 'pet/Kitsune', 'pet/Ember Drake']) { const d = Items.of(k); Inventory.add({ key: k, k: d.k, w: null, v: d.v }, 'shop'); } Items.use('pet', Items.mine('pet').find(q => q.key === 'pet/Corgi').id); });
  await A.click('[data-show=go]'); await A.waitForFunction(() => Show.state.code); const code = await A.evaluate(() => Show.state.code); await B.evaluate(q => { enter(q, false); }, code); await B.waitForFunction(() => Show.on); await ms(1200);
  const pet = () => B.evaluate(() => { const a = [...Show.state.people.values()][0], q = a && Pets.at(a); return q ? [q.id, Math.hypot(q.x - a.x, q.z - a.z), q.x, q.z] : null; }), one = await pet(); ok(one && one[0] === 'pet/Corgi' && one[1] < 3, "Bo sees Ann's corgi beside her");
  await A.keyboard.down('w'); await ms(1500); await A.keyboard.up('w'); await ms(900); const two = await pet(); ok(two && two[1] < 4 && Math.hypot(two[2] - one[2], two[3] - one[3]) > 2, 'and it walks along when she does');
  if (dir) await B.evaluate(() => { const a = [...Show.state.people.values()][0], q = Pets.at(a); Hub.me.x = q.x + 3; Hub.me.z = q.z + 3; Hub.view.yaw = Math.atan2(-1, -1); }), await ms(900), await B.screenshot({ path: dir + '/follow.png' });
  await A.evaluate(() => { const g = Hub.plots.garden; [Hub.me.x, Hub.me.z] = g.at(-19.6, 16.2); Hub.view.yaw = g.rot; }); await ms(700); ok(await A.isVisible('[data-show=use]'), 'the pet counter offers a choice'); await A.keyboard.press('e'); await ms(900); if (dir) await A.screenshot({ path: dir + '/choose.png' }); await A.click('.petlist li:first-child button'); await ms(900); ok((await pet())[0] === 'pet/Kitsune', 'choosing another pet swaps it for everyone');
  if (dir) for (const [n, x, z, yaw] of [['stands', -11.7, -5, Math.PI], ['yard', -13, 17, Math.PI]]) { await A.evaluate(([x, z, yaw]) => { const g = Hub.plots.garden; [Hub.me.x, Hub.me.z] = g.at(x, z); Hub.view.yaw = Hub.me.ang = g.rot + yaw; Hub.view.pitch = .3; }, [x, z, yaw]); await ms(1800); await A.screenshot({ path: dir + '/' + n + '.png' }); }
  await A.evaluate(() => { const g = Hub.plots.garden; [Hub.me.x, Hub.me.z] = g.at(-18.6, -12.2); }); await ms(600); await A.keyboard.press('e'); await ms(700); ok(await A.evaluate(() => /Alley Cats case/.test($('shop').textContent) && $('shop').open), 'a stand opens its own case'); if (dir) await A.screenshot({ path: dir + '/case.png' }); await A.keyboard.press('Escape');
  await A.evaluate(() => { for (const q of Items.mine('pet')) Inventory.remove(q.id); }); await ms(1900); ok(await B.evaluate(() => !Hub.peers('pt').length), 'a pet that is sold stops following');
  ok(await A.evaluate(() => { for (const v of [{ bad: [1] }, 7, null, 'pet/Nobody', 'constructor']) { const a = { x: 0, y: 0, z: 0, ang: 0 }; Pets.step(a, v, .016); if (Pets.at(a)) return false; Pets.draw(a, 1); } return Show.on; }), 'nonsense from someone else is ignored');
  }
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
