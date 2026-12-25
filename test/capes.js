/* node test/capes.js: capes move like cloth. They stream back when running, hang again after stopping, stay out of the body with every outfit and with a backpack, and cost little */
const { open, page } = require('./run.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
(async () => {
  const { b, c } = await open({ w: 600, h: 400 }), p = await page(c, 'A'); await p.waitForFunction(() => Armory.ready);
  const out = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; const clock = performance.now.bind(performance); let now = 1e7; performance.now = () => now;
    let pts = [], at = null, U = null, B0 = null, names = 0; const cloth = Gfx.cloth, draw = Gfx.draw; Gfx.cloth = (v, n) => { pts = v.slice(0, n * 6); names++; return 'cloth!'; }; Gfx.draw = (m, M) => { if (m === 'cloth!') at = [...M]; if (m === 'b.torso') U = [...M]; };
    /* one person for a while; every frame: how far back the end of the cape is, how high, and how many of its points are inside the chest */
    const go = (h, f, secs) => { const id = {}, l = []; for (let i = 0; i < secs * 60; i++) { now += 1000 / 60; const q = f(i / 60); Object.assign(Gfx.cam, { eye: [q.x || 0, 2, q.z + 6], at: [q.x || 0, 1, q.z] }); Gfx.cam.need = 3; Gfx.setCam(); pts = []; drawChar(q.x || 0, q.y || 0, q.z, q.ang || 0, 3, h, i / 60, q.st.sit ? { ...q.st, cloth: id } : { ...q.st, id });
      let end = 9, low = 9, inside = 0, wrong = 0; for (let k = 0; k < pts.length; k += 6) { const w = [0, 1, 2].map(d => pts[k + d] + at[12 + d] - U[12 + d]), x = U[0] * w[0] + U[1] * w[1] + U[2] * w[2], y = U[4] * w[0] + U[5] * w[1] + U[6] * w[2], z = U[8] * w[0] + U[9] * w[1] + U[10] * w[2]; if (!(Math.abs(x + y + z) < 9)) wrong++; end = Math.min(end, z); low = Math.min(low, y); if (y > .02 && y < .4 && (x / .17) ** 2 + (z / .125) ** 2 < 1) inside++; }
      l.push({ n: pts.length / 6, end, low, inside, wrong }); } return l; };
    const run = t => ({ z: t < 2 ? 6 * t : 12, st: { run: t < 2 ? 1 : 0 } }), champ = Body.pack(0, 0, 4), a = go(champ, run, 5), late = a[a.length - 1], mid = a[110], res = { made: a.every(q => q.n > 100), run: mid.end < -.55 && mid.low > -.45, stop: late.end > -.45 && late.low < -.4, all: [] };
    const moves = { run, turn: t => ({ z: 0, ang: t * 6, st: {} }), jump: t => { const y = Math.max(0, 7 * (t % 1.2) - 9 * (t % 1.2) ** 2); return { z: 3 * t, y, st: { run: .6, air: y > 0 } }; }, back: t => ({ z: -5 * t, st: { run: 1 } }), ride: t => ({ z: 24 * t, y: .6, ang: 0, st: { sit: 2 } }), chair: () => ({ z: 0, y: .4, st: { sit: 1 } }) };
    for (let f = 0; f < Body.FITS.length; f++) for (const m in moves) { const l = go(Body.pack(0, 0, f, 0, 0, 1 + f % (Body.CAPES.length - 1), 0, f % 3 ? 0 : 1 + f % 20), moves[m], 1.6), worst = Math.max(...l.map(q => q.inside)), wrong = l.some(q => q.wrong || !q.n); if (worst > 0 || wrong) res.all.push([f, m, worst, wrong].join(' ')); }
    /* other things: a car seat has none, nobody remembered has a stiff one, far away too */
    names = 0; drawChar(0, 0, 0, 0, 3, champ, 1, { cloth: {}, sit: 3 }); drawChar(0, 0, 0, 0, 3, champ, 1, {}); Gfx.cam.eye = [0, 2, 40]; drawChar(0, 0, 0, 0, 3, champ, 1, { id: {} }); res.still = names === 0;
    /* a crowd: only the nearest few move */
    Gfx.cam.eye = [0, 2, 6]; const ids = Array.from({ length: 30 }, () => ({})); let most = 0; for (let i = 0; i < 240; i++) { now += 17; names = 0; ids.forEach((id, k) => drawChar(k % 6 - 3, 0, -(k / 6 | 0), 0, 3, champ, i / 60, { id })); if (i > 200) most = Math.max(most, names); } res.most = most;
    const id = {}; now += 9000; for (let i = 0; i < 60; i++) { now += 17; drawChar(0, 0, i * .1, 0, 3, champ, i / 60, { id, run: 1 }); } const time = h => { const t = clock(); for (let i = 0; i < 400; i++) { now += 17; Gfx.cam.eye = [0, 2, i * .1 + 6]; drawChar(0, 0, 6 + i * .1, 0, 3, h, i / 60, { id, run: 1 }); } return (clock() - t) / 400; }; const with1 = time(champ), without = time(Body.pack(0, 0, 3)); res.ms = with1 - without; return res;
  });
  ok(out.made, 'a cape near the camera is cloth'); ok(out.run, 'it streams back when running'); ok(out.stop, 'and hangs again after stopping'); ok(!out.all.length, 'never inside the body: every outfit, six ways to move ' + out.all.slice(0, 12).join(', '));
  ok(out.still, 'stiff or gone in a car, in pictures and far away'); ok(out.most > 0 && out.most <= 12, 'a crowd of 30: ' + out.most + ' capes move'); ok(out.ms < 1.5, 'a cape takes ' + out.ms.toFixed(2) + ' ms a frame');
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})();
