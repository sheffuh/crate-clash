/* the skin lobby with several people: joining by code and link, seeing each other's skins, showing off, leaving, reloading, a full lobby */
const { open, page } = require('./run.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; }, dir = process.env.SHOTS;
/* fixed skins in place of what this browser has won */
const stock = seed => { const l = SKINS.map((s, i) => ({ id: 'x' + i, key: s[0] + '/' + s[1], s: i, k: Math.min(4, i / 5 | 0), w: i % 4, v: 10 + (i * 37 + seed * 91) % 700, t: i, m: 1 })).filter((_, i) => (i + seed) % 2).sort((a, b) => b.v - a.v); if (typeof Inventory === 'undefined') window.Inventory = { all: () => l }; else Inventory.all = () => l; };
(async () => {
  const { b, c } = await open({ w: 900, h: 560 }), P = [], names = ['Ann', 'Bo', 'Cy'];
  const st = p => p.evaluate(() => ({ on: Show.on, code: Show.state.code, slot: Show.state.slot, n: Show.state.people.size, them: [...Show.state.people.values()].map(a => [a.n, a.s, a.dk.length, a.fx, a.hd && a.hd.key, Math.round(a.x * 10) / 10, Math.round(a.z * 10) / 10]) }));
  for (const [i, n] of names.entries()) { const q = await page(c, n); await q.evaluate(stock, i); await q.fill('#nick', n); P.push(q); }
  const [A, B, C] = P, ms = t => A.waitForTimeout(t);
  await A.click('[data-show=go]'); await A.waitForFunction(() => Show.state.code); const code = (await st(A)).code; ok(/^[A-Z]{4}$/.test(code), 'lobby opened ' + code);
  await B.fill('#code', code); await B.click('#joinf button'); await B.waitForFunction(() => Show.on); await C.evaluate(c => { location.hash = 'room-' + c; }, code); await ms(300); await C.click('#joinf button'); await C.waitForFunction(() => Show.on); await ms(1200);
  let s = await Promise.all(P.map(st)); ok(s.every(x => x.n === 2) && new Set(s.map(x => x.slot)).size === 3, 'three people, three stands'); ok(s.every(x => x.them.every(t => t[2] === 7 && t[4])), "everyone sees the others' skins");
  await B.evaluate(() => { Show.state.me.x = 0; Show.state.me.z = 4; }); await B.keyboard.down('w'); await ms(700); await B.keyboard.up('w'); await B.keyboard.press('f'); await ms(900); const bo = (await st(A)).them.find(t => t[0] === 'Bo'), own = await B.evaluate(() => [Show.state.me.x, Show.state.me.z]); ok(bo[3] === 1 && Math.hypot(bo[5] - own[0], bo[6] - own[1]) < .5, 'A sees Bo walk and show off ' + bo.join());
  await A.click('[data-show=bag]'); await A.click('#showbag li:nth-child(4) [data-show=hold]'); await A.click('#showbag li:nth-child(2) [data-show=pick]'); await ms(500); const want = await A.evaluate(() => [Show.state.me.hd.key, Show.state.me.dk.length]), an = (await st(B)).them.find(t => t[0] === 'Ann'); ok(an[4] === want[0] && an[2] === 6 && want[1] === 6, 'held skin and stand changes reach others');
  if (dir) { await A.screenshot({ path: dir + '/bag.png' }); await A.click('[data-show=bag]'); await A.evaluate(() => { const m = Show.state.me; m.x = 0; m.z = -4; }); await ms(500); await A.screenshot({ path: dir + '/stand.png' }); await C.screenshot({ path: dir + '/c.png' }); }
  await C.evaluate(() => net.cut()); await ms(1500); ok((await st(A)).n === 1, 'a dropped person leaves the hall'); await C.evaluate(() => net.heal()); await ms(3500); ok((await st(A)).n === 2 && (await st(C)).n === 2, 'and comes back');
  await B.reload(); await B.waitForFunction(() => window.Show && Show.on && Show.state.code, null, { timeout: 9000 }); await ms(800); ok((await st(B)).code === code && (await st(A)).n === 2, 'reload returns to the lobby');
  await B.click('[data-show=leave]'); await ms(700); ok((await st(A)).n === 1 && await B.evaluate(() => !Show.on && !G.g && !$('panel').hidden), 'leaving goes home');
  await B.click('[data-do=solo]'); await ms(400); ok(await B.evaluate(() => G.g && G.g.ph === 'lobby' && !$('panel').hidden), 'a match can start after the lobby'); await B.evaluate(() => leave());
  /* fill the hall: seven more, then one too many. they only need a connection, so drawing is off */
  const rest = []; for (let i = 0; i < 9; i++) { const p = await page(c, 'P' + i); await p.evaluate(() => { render = () => { }; Gfx.resize(8, 8, 1); }); await p.fill('#code', code); await p.click('#joinf button'); rest.push(p); await p.waitForTimeout(400); }
  await ms(1500); s = await Promise.all([A, C, ...rest].map(st)); ok(s.filter(x => x.on).length === 10 && new Set(s.filter(x => x.on).map(x => x.slot)).size === 10, 'ten people on ten stands'); ok(/full/.test(await rest[8].evaluate(() => msg)), 'the eleventh is told it is full');
  if (dir) { await C.evaluate(() => { Show.state.me.x = 0; Show.state.me.z = 6; }); await ms(600); await C.screenshot({ path: dir + '/ten.png' }); }
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
