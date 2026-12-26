/* node showroom.js 1|2 (independent parts, give each its own PORT). 1: joining by code and link, seeing each other's skins, showing off, leaving, reloading.
   2: a full lobby, with every page drawing slowly so ten fit on one machine */
const { open, page } = require('./run.js'); let bad = 0; const part = process.argv[2] || '1'; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; }, dir = process.env.SHOTS;
/* fixed skins in place of what this browser has won */
const stock = seed => { const l = SKINS.map((s, i) => ({ id: 'x' + i, key: s[0] + '/' + s[1], s: i, k: Math.min(4, i / 5 | 0), w: i % 4, v: 10 + (i * 37 + seed * 91) % 700, t: i, m: 1 })).filter((_, i) => (i + seed) % 2).sort((a, b) => b.v - a.v); if (typeof Inventory === 'undefined') window.Inventory = { all: () => l }; else Inventory.all = () => l; };
(async () => {
  const { b, c } = await open(part === '1' ? { w: 900, h: 560 } : { w: 420, h: 320 }), P = [], names = ['Ann', 'Bo', 'Cy'];
  if (part === '2') { names.length = 1; await c.addInitScript(() => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 400); }); }
  const st = p => p.evaluate(() => ({ on: Show.on, code: Show.state.code, slot: Show.state.slot, n: Show.state.people.size, them: [...Show.state.people.values()].map(a => [a.n, a.s, a.dk.length, a.fx, a.hd && a.hd.key, Math.round(a.x * 10) / 10, Math.round(a.z * 10) / 10]) }));
  for (const [i, n] of names.entries()) { const q = await page(c, n); await q.evaluate(stock, i); await q.fill('#nick', n); P.push(q); }
  const [A, B, C] = P, ms = t => A.waitForTimeout(t);
  await A.click('[data-show=private]'); await A.waitForFunction(() => Show.state.code); const code = (await st(A)).code; ok(/^[A-Z]{4}$/.test(code), 'lobby opened ' + code);
  if (part === '1') {
  await B.fill('#code', code); await B.click('#joinf button'); await B.waitForFunction(() => Show.on); await C.evaluate(c => { location.hash = 'room-' + c; }, code); await ms(300); await C.click('#joinf button'); await C.waitForFunction(() => Show.on); await ms(1200);
  let s = await Promise.all(P.map(st)); ok(s.every(x => x.n === 2) && new Set(s.map(x => x.slot)).size === 3, 'three people, three stands'); ok(s.every(x => x.them.every(t => t[2] === 7 && t[4])), "everyone sees the others' skins");
  await B.evaluate(() => { Show.state.me.x = 0; Show.state.me.z = 4; }); await B.keyboard.down('w'); await ms(700); await B.keyboard.up('w'); await B.evaluate(() => pad.dispatchEvent(new PointerEvent('pointerdown', { button: 2, pointerType: 'mouse', bubbles: true }))); const own = await B.evaluate(() => [Show.state.me.x, Show.state.me.z]); let bo; for (let i = 0; i < 60; i++) { await ms(100); bo = (await st(A)).them.find(t => t[0] === 'Bo'); if (bo && bo[3] === 1 && Math.hypot(bo[5] - own[0], bo[6] - own[1]) < .5) break; } ok(bo[3] === 1 && Math.hypot(bo[5] - own[0], bo[6] - own[1]) < .5, 'A sees Bo walk and show off ' + bo.join());
  await A.click('[data-show=bag]'); await A.click('#showbag [data-show=hold] >> nth=3'); await A.click('#showbag li:nth-child(2) [data-show=pick]'); await ms(500); const want = await A.evaluate(() => [Show.state.me.hd.key, Show.state.me.dk.length]), an = (await st(B)).them.find(t => t[0] === 'Ann'); ok(an[4] === want[0] && an[2] === 6 && want[1] === 6, 'held skin and stand changes reach others');
  if (dir) { await A.screenshot({ path: dir + '/bag.png' }); await A.click('[data-show=bag]'); await A.evaluate(() => { const m = Show.state.me; m.x = 0; m.z = -4; }); await ms(500); await A.screenshot({ path: dir + '/stand.png' }); await C.screenshot({ path: dir + '/c.png' }); }
  await C.evaluate(() => net.cut()); await ms(1500); ok((await st(A)).n === 1, 'a dropped person leaves the hall'); await C.evaluate(() => net.heal()); for (let i = 0; i < 80 && !((await st(A)).n === 2 && (await st(C)).n === 2); i++) await ms(100); ok((await st(A)).n === 2 && (await st(C)).n === 2, 'and comes back');
  await B.reload(); await B.waitForFunction(() => window.Show && Show.on && Show.state.code, null, { timeout: 9000 }); await ms(800); ok((await st(B)).code === code && (await st(A)).n === 2, 'reload returns to the lobby');
  await B.click('[data-show=leave]'); await ms(700); ok((await st(A)).n === 1 && await B.evaluate(() => !Show.on && !G.g && !$('panel').hidden), 'leaving goes home');
  await B.click('[data-do=solo]'); await ms(400); ok(await B.evaluate(() => G.g && G.g.ph === 'lobby' && !$('panel').hidden), 'a match can start after the lobby'); await B.evaluate(() => leave());
  } else {
  const rest = await Promise.all([...Array(10)].map((_, i) => page(c, 'P' + i))); for (const p of rest) { await p.evaluate(c => { enter(c, false); }, code); await p.waitForFunction(() => Show.on || /full/.test(msg)); }
  await ms(1500); const s = await Promise.all([A, ...rest].map(st)), here = s.filter(x => x.on); ok(here.length === 10 && here.every(x => x.n === 9) && new Set(here.map(x => x.slot)).size === 10, 'ten people on ten stands'); ok(/full/.test(await rest[9].evaluate(() => msg)), 'the eleventh is told it is full');
  }
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
