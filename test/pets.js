/* node test/pets.js: the pet cases and how pets follow, sit, ride along and catch up. SHOTS=folder saves pictures */
const { open, page } = require('./run.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
(async () => {
  const { b, c } = await open(), p = await page(c, 'pets');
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
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
