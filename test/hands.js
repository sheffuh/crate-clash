/* a held gun or knife stays in the hand whatever the hand does. node test/hands.js. SHOTS=folder saves pictures */
const { open, page } = require('./run.js'), dir = process.env.SHOTS; let bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad = 1; };
(async () => {
  const { b, c } = await open({ w: 700, h: 560 }), p = await page(c, 'A'), ms = t => p.waitForTimeout(t);
  /* the distance between the hand that was drawn and the grip of the weapon that was drawn after it */
  await p.evaluate(() => {
    const { grip } = Body, { put } = Armory; let H = null; window.seen = [];
    Body.grip = (...a) => H = grip(...a);
    Armory.put = (n, M, ...r) => { if (H && GRIPS[n]) { const [x, y] = GRIPS[n], at = [0, 1, 2].map(i => M[i] * x + M[4 + i] * y + M[12 + i]); seen.push({ off: Math.hypot(...at.map((v, i) => v - H[12 + i])), y: at[1], up: M[1] / Math.hypot(M[0], M[1], M[2]) }); H = null; } return put(n, M, ...r); };
  });
  const near = l => l.length > 0 && l.every(q => q.off < .01), look = () => p.evaluate(() => { const l = seen.filter(q => q); seen = []; return l; });
  const give = t => p.evaluate(t => { const s = SKINS.findIndex(k => k[0] === t); Inventory.add({ key: t + '/' + SKINS[s][1], s, k: SKINS[s][6], w: .1, v: 5 }); }, t); await give('rifle'); await p.evaluate(() => Show.go()); await ms(1500);
  await look(); await ms(400); const rest = await look(); ok(near(rest), 'the rifle is in the hand at rest');
  await p.evaluate(() => { const f = Hub.me; f.vy = 9; f.on = false; }); await p.waitForFunction(() => seen.length > 1 && !Hub.me.on); if (dir) await p.screenshot({ path: dir + '/jump.png' }); const air = await look(); ok(near(air) && Math.max(...air.map(q => q.up)) > .5 && rest[0].up < .3, 'jumping lifts it with the arm and points it up');
  await p.keyboard.down('w'); await p.keyboard.down('a'); await ms(700); await p.keyboard.up('a'); await p.keyboard.up('w'); ok(near(await look()), 'running and turning');
  for (const e of ['griddy', 'wave', 'flip']) { await ms(200); await p.evaluate(e => { Hub.share('em', [e, 1]); seen = []; }, e); await ms(600); ok(near(await look()), 'emote ' + e); } await p.evaluate(() => Hub.share('em', null));
  await p.evaluate(() => { Hub.share('sofa', 1); seen = []; }); await ms(400); ok(near(await look()), 'sitting'); await p.evaluate(() => Hub.share('sofa', null));
  await p.evaluate(() => { const s = SKINS.findIndex(k => k[0] === 'bowie'); Hub.me.hd = { ...Hub.me.hd, s }; Hub.me.vy = 9; Hub.me.on = false; seen = []; }); await p.waitForFunction(() => seen.length > 1); ok(near(await look()), 'a knife in the air');
  /* every weapon: the middle of its handle is the middle of the hand, and the wrist is a forearm's end away from it */
  const all = await p.evaluate(() => Object.keys(GRIPS).map(t => { const W = heldAt(t, Mat.trs(1, 2, 3, 1, 1, 1, .7, .2), .5), out = []; for (const off of [false, true]) { const h = Hands.place(t, W, off); if (!h) { if (off && GRIPS[t][4]) out.push(9); continue; }
    const [M, side, pose] = h, g = off ? GRIPS[t][4] : GRIPS[t], at = [0, 1, 2].map(i => W[i] * g[0] + W[4 + i] * g[1] + W[12 + i]), w = Hands.wrist(M, side, pose), v = Hands.verts(pose, side); out.push(Math.hypot(...at.map((q, i) => q - M[12 + i])), Math.abs(Math.hypot(...at.map((q, i) => q - w[i])) - .17), v.every(Number.isFinite) && v.length > 9000 && v.low.length < v.length ? 0 : 9); } return [t, Math.max(...out)]; }));
  for (const [t, d] of all) ok(d < .05, 'hands fit the ' + t);
  /* moving fingers and the legs: every gesture is finite and has 15 joints, fingers differ over time, legs are straight at rest and bend in a step */
  const f = await p.evaluate(() => { const M = Mat.trs(0, 0, 0, 1), flat = g => Fingers.free(M, 1, g).joints.flatMap(j => [...j]), st = t => Fingers.mood({ t, run: 0 })[0], [a, j, b] = Body.leg(1, 0, Body.HIP, 0, .11, 0, 0), h = Math.hypot(...a.map((v, i) => (v + b[i]) / 2 - j[i])), [c, k, d] = Body.leg(1, 0, Body.HIP, 0, .11, .24, 0), up = k[2] - (c[2] + d[2]) / 2;
    return { all: Object.keys(Fingers.NAMES).every(n => { const l = flat(n); return l.length === 15 * 16 && l.every(Number.isFinite); }), held: [...Fingers.HOLDS].every(n => Fingers.held(M, -1, n, [.5, 0, 0, 0, 0]).joints.length > 13), moves: st(1).some((v, i) => Math.abs(v - st(1.6)[i]) > .02), h, up }; });
  ok(f.all && f.held, 'every gesture and grip has its joints'); ok(f.moves, 'fingers move while someone stands still'); ok(f.h < .06 && f.up > .1, 'legs are straight at rest, and a raised knee points forward');
  await b.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
