/* bodies move without snapping, and others in the hub glide between messages. node test/motion.js. SHOTS=folder saves a film strip */
const { open, page } = require('./run.js'), dir = process.env.SHOTS; let bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad = 1; };
(async () => {
  const { b, c } = await open({ w: 700, h: 560 }), p = await page(c, 'A');
  /* a walk through every kind of pose at 60 frames a second on a clock of our own. Returns the furthest that a hand, foot or the hips went in one frame, on top of the walk itself */
  const film = await p.evaluate(() => {
    const real = performance.now, draw = Body.draw, out = {}; let t = 1e7, rig = null; performance.now = () => t; Body.draw = (B, r, ...o) => { rig = [B, r]; return draw(B, r, ...o); };
    const at = (M, q) => [0, 1, 2].map(i => M[i] * q[0] + M[4 + i] * q[1] + M[8 + i] * q[2] + M[12 + i]);
    for (const id of [null, {}]) {
      const a = { x: 0, y: 0, z: 0, ang: 0, v: 0, vy: 0 }, worst = {}; let old = null; const go = (name, n, f) => { for (let i = 0; i < n; i++) { t += 1000 / 60; const st = f(i) || {}; a.x += Math.sin(a.ang) * a.v / 60; a.z += Math.cos(a.ang) * a.v / 60; const hand = drawChar(a.x, a.y, a.z, a.ang, 0, 0, t / 1000, { hold: 1, ...st, ...id && { id } }, .92), [B, r] = rig, U = Mat.mul(B, r.Up), now = [at(U, r.arms[0][2]), at(U, r.arms[1][2]), at(B, r.legs[0][2]), at(B, r.legs[1][2]), at(U, [0, 0, 0])].map(q => [q[0] - a.x, q[1], q[2] - a.z]); if (old) now.forEach((q, k) => { worst[name] = Math.max(worst[name] || 0, Math.hypot(...q.map((v, j) => v - old[k][j]))); }); old = now; if (![...hand].every(Number.isFinite)) worst.nan = 1; } };
      go('stand', 30, () => { }); go('start', 40, () => { a.v = Math.min(5, a.v + .5); return { run: a.v / 5 }; }); go('jump', 60, i => { if (!i) a.vy = 8.4; a.vy -= .4; a.y += a.vy / 60; const air = a.y > 0; if (!air) a.y = a.vy = 0; return { air, run: air ? 0 : 1 }; }); go('turn', 30, () => { a.ang += .1; return { run: 1 }; }); go('stop', 40, () => { a.v = Math.max(0, a.v - .6); return { run: a.v / 5 }; });
      go('sit', 40, () => { a.y = .42; return { sit: 1 }; }); go('get up', 40, () => { a.y = 0; }); go('cheer', 30, () => ({ cheer: 1 })); go('sad', 30, () => ({ sad: 1 })); out[id ? 'fluid' : 'plain'] = worst;
    }
    performance.now = real; Body.draw = draw; return out;
  });
  console.log('plain', JSON.stringify(film.plain), '\nfluid', JSON.stringify(film.fluid)); ok(!film.fluid.nan, 'every pose is a real place'); for (const [k, v] of Object.entries(film.fluid)) ok(v < .2, `${k}: nothing jumps, ${v.toFixed(3)} at most in a frame, ${film.plain[k].toFixed(3)} without`);
  const cost = await p.evaluate(() => { const real = performance.now, l = Array.from({ length: 100 }, () => ({})), z = Array(29).fill(0); let t = 2e7, best = 1e9; for (let r = 0; r < 30; r++) { const s = real.call(performance); performance.now = () => t; t += 16; l.forEach((id, i) => { const q = Motion.track({ id, run: 1 }, i, 0, t / 300, 0, 1); Motion.blend(q, '' + (r / 5 | 0), z); }); performance.now = real; best = Math.min(best, real.call(performance) - s); } return best; }); ok(cost < 2, 'a hundred people cost ' + cost.toFixed(2) + ' ms a frame');
  /* a jump seen from the other side */
  await p.evaluate(() => Show.go()); await p.waitForFunction(() => Show.state.code); const code = await p.evaluate(() => Show.state.code), B = await page(c, 'B'); await B.evaluate(k => Show.go(k), code); await B.waitForFunction(() => Hub.people.length === 2, null, { timeout: 15000 }); await p.waitForTimeout(800);
  await B.evaluate(() => { window.top_ = 0; setInterval(() => { const a = Hub.people.find(q => q !== Hub.me); if (a) { top_ = Math.max(top_, a.y); window.other = a; } }, 10); }); await p.keyboard.press('Space');
  ok(await B.waitForFunction(() => top_ > .9, null, { timeout: 8000 }).then(() => true, () => false), 'another player sees a full jump, ' + (await B.evaluate(() => top_)).toFixed(2)); ok(await B.waitForFunction(() => other.on && other.y < .05, null, { timeout: 8000 }).then(() => true, () => false), 'and the landing');
  await p.evaluate(() => { Hub.me.x += 4; }); await p.waitForTimeout(900); const x = await p.evaluate(() => [Hub.me.x, Hub.me.z]); ok(await B.waitForFunction(([x, z]) => Math.hypot(other.x - x, other.z - z) < .3, x, { timeout: 8000 }).then(() => true, () => false), 'and where they end up');
  await b.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
