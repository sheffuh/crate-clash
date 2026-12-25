/* node test/wardrobe.js: hair, clothes, extras, glasses, capes, sneakers and backpacks. Cases, wearing, selling what is worn, old saves, and that a friend in the hub, a
   friend in the friends list, a player and a watcher all see the same look. Made-up numbers from others must not break drawing */
const { open, page } = require('./run.js'); let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; }, dir = process.env.SHOTS;
(async () => {
  const { b, c } = await open({ w: 900, h: 640 }), pages = [], join = async n => { const x = await b.newContext({ viewport: { width: 900, height: 640 } }), p = await page(x, n); await p.fill('#nick', n); pages.push(p); return p; };
  /* someone who played before: a hat was a number from 0 to 6 */
  await c.addInitScript(() => { if (!localStorage.crateClash) localStorage.crateClash = JSON.stringify({ n: 'Ann', c: 3, h: 5 }); }); const A = await page(c, 'Ann'), until = (p, f, a) => p.waitForFunction(f, a, { timeout: 20000 }).then(() => true, () => false);
  ok(await A.evaluate(() => Me.h === 5 && Me.c === 3), 'an old save keeps its hat and colour');
  const lists = await A.evaluate(() => { const l = Items.cases.filter(c => c.group === 'outfit').map(c => c.pool.flat().map(k => Items.of(k))), all = l.flat(), once = (g, k, n) => { const s = new Set(all.filter(d => d.group === g).map(d => d[k])); return s.size === n - 1 && ![...s].some(v => !(v > 0 && v < n)); }; return { n: l.map(x => x.length), h: once('hair', 'h', Body.HAIR.length), f: once('outfit', 'f', Body.FITS.length), x: once('extra', 'x', Body.EXTRAS.length), more: once('eyes', 'e', Body.EYES.length) && once('cape', 'c', Body.CAPES.length) && once('shoes', 's', Body.KICKS.length) && once('bag', 'b', Body.BAGS.length), price: Items.cases.every(c => Shop.price[c.id] > 0 && Shop.price[c.id] <= 1000), first: Items.cases.filter(c => c.group === 'outfit').every(c => Shop.price[c.id] <= 400) }; });
  ok(lists.n.length === 11 && lists.n.every(n => n === 10), 'eleven cases of ten'); ok(lists.h && lists.f && lists.x && lists.more, 'every model is in one case, and every item has a model'); ok(lists.price && lists.first, 'the starting coins open any of them');
  ok(await A.evaluate(() => { for (let i = 0; i < 400; i++) { const v = Math.floor(Math.random() * Body.MAX); const q = cleanLook(v); if (cleanLook(q) !== q || !Body.read(v)) return false; } return [undefined, null, 'x', -1, 1e15, 1.5, NaN, {}, [3]].every(v => cleanLook(v) === 0); }), 'numbers that mean nothing are tidied');
  ok(await A.evaluate(() => Shop.earn(1e5) && [...Array(8)].every(() => { const r = Shop.buyCase('neon'); return r && Items.of(r.d.key).case === 'neon'; })), 'a case can be opened');

  /* wearing: through the menu */
  await A.evaluate(() => { for (const k of ['hair/Final Form Blaze', 'outfit/Slayer Haori', 'extra/Fox Mask', 'eyes/Heart Eyes', 'cape/Ember Cape', 'shoes/Volt Sprint', 'bag/Neon Fangs']) { const d = Items.of(k); Inventory.add({ key: k, k: d.k, w: null, v: d.v }); } Menu.show('look'); });
  for (const n of ['Final Form Blaze', 'Slayer Haori', 'Fox Mask', 'Heart Eyes', 'Ember Cape', 'Volt Sprint', 'Neon Fangs']) await A.click(`#menu .wearlist button:has-text("${n}")`); if (dir) await A.screenshot({ path: dir + '/menu.png' }); const look = await A.evaluate(() => Me.h);
  ok(await A.evaluate(() => { const l = Body.read(Me.h); return l.hat === 5 && l.hair.s === 'blaze' && l.fit === Body.FITS[11] && l.extra === Body.EXTRAS[5] && l.eyes === Body.EYES[5] && l.cape === Body.CAPES[9] && l.kicks === Body.KICKS[17] && l.bag === Body.BAGS[20]; }), 'the menu puts all seven on and leaves the hat'); await A.click('#menu [data-menu="hat:1"]'); ok(await A.evaluate(v => Me.h === v - 4, look), 'and changes the hat alone'); await A.click('#menu [data-menu="hat:5"]'); await A.evaluate(() => document.getElementById('menu').close());
  await A.reload(); await A.waitForTimeout(700); ok(await A.evaluate(() => Me.h) === look, 'still on after a reload');
  ok(await A.evaluate(() => { const v = 5 | 4 << 3 | 11 << 9 | 5 << 15, l = Body.read(v); return cleanLook(v) === v && l.hair.s === 'blaze' && l.fit === Body.FITS[11] && !l.eyes && !l.cape && !l.kicks && !l.bag; }), 'a look from before glasses and bags means the same');

  /* friends list and hub */
  const B = await join('Bo'); ok(await until(A, () => Friends.state.up) && await until(B, () => Friends.state.up), 'both are online'); const [ca, cb] = await Promise.all([A, B].map(p => p.evaluate(() => Friends.state.my.code)));
  await A.click('#frbtn'); await A.fill('#frin', cb); await A.click('#fradd button'); await until(B, () => Friends.state.asks.size === 1); await B.click('#frbtn'); await B.click('#frl [data-fr=add]'); await B.click('[data-fr=close]'); await A.click('[data-fr=close]');
  ok(await until(B, ([id, v]) => (Friends.state.online.get(id) || {}).h === v || Friends.state.my.l.some(f => f.id === id && f.h === v), [ca, look]), 'the friends list keeps it');
  await A.click('[data-show=go]'); await A.waitForFunction(() => Show.state.code); const code = await A.evaluate(() => Show.state.code); await B.evaluate(c => { enter(c, false); }, code); await B.waitForFunction(() => Show.on);
  ok(await until(B, v => [...Show.state.people.values()].some(a => a.n === 'Ann' && a.h === v), look), 'a friend in the hub sees it');
  /* sold while worn */
  await A.evaluate(() => { const it = Items.active('extra'); Inventory.remove(it.id); }); ok(await A.evaluate(() => !Body.read(Me.h).extra && !!Body.read(Me.h).hair && !!Body.read(Me.h).bag), 'selling something takes it off'); ok(await until(B, () => [...Show.state.people.values()].some(a => a.n === 'Ann' && Body.read(a.h).hair && !Body.read(a.h).extra)), 'and the others see that too'); const now = await A.evaluate(() => Me.h);
  /* nonsense from someone else */
  const rogue = await B.evaluate(async () => { const a = [...Show.state.people.values()][0]; let n = 0; for (const v of [NaN, -5, 99999999, 'x', null, 1 << 21, Body.MAX - 1, Body.MAX]) { drawChar(0, 0, 0, 0, a.c, v, 1); drawChar(0, 0, 0, 0, a.c, v, 1, { far: true }); n++; } return n; }); ok(rogue === 8, 'drawing survives made-up looks');
  await B.evaluate(() => { Me.h = Body.MAX - 1; Hub.me.h = Me.h; }); ok(await until(A, () => [...Show.state.people.values()].some(a => a.n === 'Bo' && a.h === 6)), 'a made-up look arrives as plain clothes'); await B.evaluate(() => { Me.h = 2; });

  /* a match, with a player and a watcher */
  await A.click('[data-show=leave]'); await A.click('[data-do=create]'); ok(await until(A, () => G.g && G.room && G.code), 'a match room opens'); const mc = await A.evaluate(() => G.code); await B.click('[data-show=leave]'); await B.fill('#code', mc); await B.click('#joinf button:not([type])');
  ok(await until(B, v => G.room && G.g && G.g.P.some(p => p.n === 'Ann' && p.h === v), now), 'a player in the match sees it'); const C = await join('Cy'); await C.fill('#code', mc); await C.click('[data-do=watch]'); ok(await until(C, v => G.watch && G.g && G.g.P.some(p => p.n === 'Ann' && p.h === v), now), 'and so does someone who watches');
  await b.close(); console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
