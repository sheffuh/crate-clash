/* node test/eggs.js: the five easter eggs can be walked to, pay once, follow an account, and stay off the map */
const { open, page } = require('./run.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
(async () => {
  const { b, c } = await open({ w: 700, h: 420 }), A = await page(c, 'Ann'), enter = async p => { await p.click('[data-show=go]'); await p.waitForFunction(() => Show.state.code); }; await enter(A);
  /* a fresh page on the home screen, not back in the hub */
  const home = async wipe => { await A.evaluate(w => { sessionStorage.clear(); if (w) localStorage.clear(); history.replaceState(null, '', '/'); }, wipe); await A.reload(); await A.waitForSelector('[data-open=shop]', { state: 'visible' }); };
  /* walks out from the plaza over the whole hub and Brooklyn, a metre at a time */
  const lost = await A.evaluate(() => { const S = 195, N = S * 2 + 1, seen = new Uint8Array(N * N), q = [[0, 14]], near = new Set(); while (q.length) { const [x, z] = q.pop(), i = (x + S) * N + z + S; if (Math.abs(x) > S || Math.abs(z) > S || seen[i]) continue; seen[i] = 1; if (Hub.collide({ x, y: 0, z }, .5)) continue; for (const e of Eggs.LIST) { const t = Hub.things.find(t => t.id === 'egg.' + e.id); if (Math.hypot(t.x - x, t.z - z) < t.r - .3) near.add(e.id); } q.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]); } return Eggs.LIST.filter(e => !near.has(e.id)).map(e => e.id); });
  ok(!lost.length, 'every egg can be reached on foot ' + lost.join(', '));
  ok(await A.evaluate(() => !Eggs.LIST.some(e => Hub.spots[e.id])), 'none is a place on the map');
  const stand = i => A.evaluate(i => { const e = Eggs.LIST[i], me = Hub.me; [me.x, me.z] = e.F.at(...e.at); me.y = me.vx = me.vz = 0; }, i), at = id => A.waitForFunction(id => Hub._.live.thing && Hub._.live.thing.id === 'egg.' + id, id, { timeout: 20000 }), coins = () => A.evaluate(() => Shop.coins);
  let was = await coins(); const ids = await A.evaluate(() => Eggs.LIST.map(e => e.id));
  for (let i = 0; i < 5; i++) { await stand(i); await at(ids[i]); await A.keyboard.press('e'); await A.waitForFunction(id => Shop.has(id), ids[i]); const n = await coins(); ok(n - was === (i < 4 ? 250 : 1750), ids[i] + ' pays ' + (n - was)); was = n; }
  await A.keyboard.press('e'); await A.waitForTimeout(400); ok(await coins() === was, 'looking again pays nothing');
  ok(await A.evaluate(() => { const s = JSON.parse(localStorage.ccShop); s.day = 20200101; localStorage.ccShop = JSON.stringify(s); return Eggs.found() === 5 && Shop.has('oe-all'); }), 'finds outlast the day'); was = await coins();
  await home(); ok(await A.evaluate(() => Eggs.found()) === 5 && await coins() === was, 'and a reload');
  await A.click('[data-open=shop]'); await A.click('[data-tab=chal]'); ok(await A.evaluate(() => { const t = document.getElementById('shop').textContent; return Eggs.LIST.every(e => t.includes(e.name)) && t.includes('5 of 5 found'); }), 'the Challenges tab lists them');
  await home(true); await A.click('[data-open=shop]'); await A.click('[data-tab=chal]'); ok(await A.evaluate(() => { const t = document.getElementById('shop').textContent; return !Eggs.LIST.some(e => t.includes(e.name)) && Eggs.LIST.every(e => t.includes(e.clue)); }), 'and gives only clues before that');
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
