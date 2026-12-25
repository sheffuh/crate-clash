/* the casino's odds and a round of each game in a real page: node test/casino.js */
const { open, page } = require('./run.js'); let bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad = 1; };
/* the best possible average return of the blackjack rules: stand on 17, 3 to 2, double on two cards, no split */
function best() {
  const P = r => r === 10 ? 4 / 13 : 1 / 13, add = (t, s, c) => { t += c; if (c === 1 && !s && t <= 11) return [t + 10, true]; return t > 21 && s ? [t - 10, false] : [t, s]; };
  const dealer = up => { const o = {}; const go = (t, s, p, n) => { if (t >= 17) { o[t] = (o[t] || 0) + p; return; } for (let c = 1; c <= 10; c++) if (!(n === 1 && (up === 1 && c === 10 || up === 10 && c === 1))) go(...add(t, s, c), p * P(c), n + 1); }; go(...add(0, false, up), 1, 1); const T = Object.values(o).reduce((a, b) => a + b); for (const k in o) o[k] /= T; return o; };
  let ev = 1; for (let up = 1; up <= 10; up++) {
    const D = dealer(up), bj = up === 1 ? 4 / 13 : up === 10 ? 1 / 13 : 0, st = t => t > 21 ? -1 : Object.entries(D).reduce((e, [d, p]) => e + p * (d > 21 || t > d ? 1 : t == d ? 0 : -1), 0), m = {}, V = (t, s) => { if (t > 21) return -1; const k = t + ',' + s; if (k in m) return m[k]; let h = 0; for (let c = 1; c <= 10; c++) h += P(c) * V(...add(t, s, c)); return m[k] = Math.max(st(t), h); };
    for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) { const [t, s] = add(...add(0, false, a), b), p = P(up) * P(a) * P(b); if (t === 21) { ev += p * (1 - bj) * 1.5; continue; } let d = 0; for (let c = 1; c <= 10; c++) d += P(c) * 2 * st(add(t, s, c)[0]); ev += p * (-bj + (1 - bj) * Math.max(V(t, s), d)); }
  } return ev;
}
(async () => {
  const { b, c } = await open(), p = await page(c, 'A'), rich = n => p.evaluate(n => { const s = JSON.parse(localStorage.ccShop); s.coins = n; localStorage.ccShop = JSON.stringify(s); }, n), coins = () => p.evaluate(() => Shop.coins);
  const o = await p.evaluate(() => {
    const O = Casino.odds, N = 400000, at = [1.5, 2, 10, 50], hits = at.map(() => 0); let col = { red: 0, black: 0, green: 0 }; for (let i = 0; i < N; i++) { const e = O.crashPoint(1 - Stakes.rnd()); at.forEach((t, k) => { if (e >= t) hits[k]++; }); col[O.hue(O.POCKETS[Math.floor(Stakes.rnd() * 15)])]++; }
    let bj = 0, n = 200000; for (let i = 0; i < n; i++) { const d = O.deal(), q = { P: [d[0], d[2]], D: [d[1], d[3]], deck: d.slice(4) }; if (!O.hand(q.P).bj && !O.hand(q.D).bj) while (O.hand(q.P).t < 17) q.P.push(q.deck.shift()); bj += O.judge(q); }
    let off = 0, worst = 1; for (let i = 0; i < 4000; i++) { const v = Math.floor(Stakes.rnd() ** 3 * 9000), s = Stakes.split(v), t = Stakes.value({ skins: s.skins }) + s.coins; off = Math.max(off, Math.abs(t - v)); for (const q of s.skins) { const k = SKINS[q.s]; if (k[0] + '/' + k[1] !== q.key || k[6] !== q.k || !(q.v > 4)) worst = 0; } }
    return { crash: at.map((t, k) => hits[k] / N * t), red: col.red / N * 2, green: col.green / N * 14, wheel: O.WHEEL.reduce((a, b) => a + b) / O.WHEEL.length, bj: bj / n, off, worst };
  });
  console.log(JSON.stringify(o)); ok(o.crash.every((v, i) => Math.abs(v - .96) < [.01, .01, .03, .07][i]), 'crash gives back 96% at every target'); ok(Math.abs(o.red - 14 / 15) < .01 && Math.abs(o.green - 14 / 15) < .04, 'roulette gives back 93%'); ok(Math.abs(o.wheel - .958) < .001, 'the wheel gives back 96%');
  const top = best(); ok(Math.abs(top - .99) < .005 && o.bj > .9 && o.bj < top, `blackjack gives back ${(top * 100).toFixed(1)}% at best, ${(o.bj * 100).toFixed(1)}% when copying the dealer`); ok(o.off === 0 && o.worst, 'winnings paid in skins are worth exactly the win');

  /* pays: skins come back with their ids, and nothing appears from nowhere */
  const s = await p.evaluate(() => { const k = SKINS[0], a = Inventory.add({ key: k[0] + '/' + k[1], k: 0, w: 2, v: 12.5 }), c0 = Shop.coins, t = Stakes.take({ ids: [a.id] }), gone = Inventory.all().length === 0, twice = Stakes.take({ ids: [a.id] }), r = Stakes.pay(t, 2), all = Inventory.all(); return { gone, twice, same: all.some(i => i.id === a.id), sum: Math.round(all.reduce((s, i) => s + i.v, 0) * 10) + Shop.coins - c0, over: Stakes.take({ coins: Shop.coins + 1 }), won: r.won.length }; });
  ok(s.gone && !s.twice && s.same && s.sum === 250 && !s.over, 'a skin stake leaves, comes back once and doubles in worth');

  await p.evaluate(() => { for (const i of Inventory.all()) Inventory.remove(i.id); }); await rich(1000); await p.click('[data-open=casino]'); ok(await p.isVisible('#casino') && (await p.textContent('.stake')).includes('Coins to bet'), 'opens, with coins chosen when there are no skins');
  /* roulette */
  await p.click('[data-tab=roulette]'); await p.click('[data-colour=black]'); await p.click('[data-act=go]'); await p.waitForTimeout(300); ok((await p.textContent('#casinocoins')).includes('900') && await p.isDisabled('[data-act=go]'), 'the balance hides the result while it spins');
  await p.waitForSelector('.outcome h2', { timeout: 9000 }); let l = await p.evaluate(() => JSON.parse(localStorage.ccCasino).log.roulette[0]); ok(await coins() === (l > 7 ? 1100 : 900), 'roulette pays the number it shows');
  const mid = await p.evaluate(() => { const b = document.querySelector('.belt').getBoundingClientRect(), e = [...document.querySelectorAll('.pockets span')].find(s => { const r = s.getBoundingClientRect(); return r.left - 4 <= b.left + b.width / 2 && r.right + 4 >= b.left + b.width / 2; }); return +e.textContent; }); ok(mid === l, 'the marker points at that number');
  /* wheel */
  await rich(1000); await p.click('[data-tab=wheel]'); await p.click('[data-act=go]'); await p.waitForSelector('.outcome h2', { timeout: 9000 }); l = await p.evaluate(() => JSON.parse(localStorage.ccCasino).log.wheel[0]); ok(await coins() === 900 + 100 * l, 'the wheel pays the slice it shows');
  /* crash */
  const crash = async (end, auto) => { await rich(1000); await p.click('[data-tab=crash]'); await p.fill('#autoat', auto); await p.click('[data-act=go]'); await p.evaluate(e => { const s = JSON.parse(localStorage.ccCasino); s.open.crash.end = e; localStorage.ccCasino = JSON.stringify(s); }, end); };
  await crash(50, '1.2'); await p.waitForSelector('.outcome h2', { timeout: 9000 }); ok(await coins() === 1020, 'crash cashes out by itself at 1.2');
  await crash(1.1, ''); await p.waitForSelector('.outcome.lost', { timeout: 9000 }); ok(await coins() === 900, 'a crash loses the bet');
  await crash(50, ''); await p.waitForTimeout(3000); await p.click('[data-act=go]'); await p.waitForSelector('.outcome h2'); let v = await coins(); ok(v > 1010 && v < 1080, 'cashing out by hand pays the multiplier shown: ' + v);
  await crash(50, '1.6'); await p.waitForTimeout(1200); await p.reload(); await p.waitForTimeout(6500); ok(await coins() === 1060, 'a reload does not lose a running crash bet');
  /* blackjack, with the cards set so that nothing is left to luck */
  await p.click('[data-open=casino]'); await p.click('[data-tab=blackjack]'); const hand = async (P, D, deck) => { for (; ;) { await rich(1000); await p.click('[data-act=go]'); await p.waitForTimeout(100); if (await p.isVisible('[data-act=hit]')) break; await p.waitForSelector('.outcome h2', { timeout: 15000 }); } await p.evaluate(([P, D, deck]) => { const s = JSON.parse(localStorage.ccCasino); Object.assign(s.open.blackjack, { P, D, deck }); localStorage.ccCasino = JSON.stringify(s); Casino.show('blackjack'); }, [P, D, deck]); };
  await hand([4, 5], [9, 7], [8, 9]); await p.click('[data-act=double]'); await p.waitForSelector('.outcome h2', { timeout: 9000 }); ok(await coins() === 1200, 'doubling eleven to twenty wins twice the bet');
  await hand([9, 5], [9, 7], [9]); await p.click('[data-act=hit]'); await p.waitForSelector('.outcome.lost', { timeout: 9000 }); ok(await coins() === 900, 'going over 21 loses');
  await hand([9, 22], [9, 7], [3]); await p.reload(); await p.waitForTimeout(600); await p.click('[data-open=casino]'); await p.click('[data-tab=blackjack]'); await p.click('[data-act=stand]'); await p.waitForSelector('.outcome.gain', { timeout: 9000 }); ok(await coins() === 1100, 'a hand is still there after a reload');
  /* skins */
  await p.evaluate(() => { const k = SKINS[0]; Inventory.add({ key: k[0] + '/' + k[1], k: 0, w: 2, v: 12.5 }); Casino.show('crash'); }); await p.click('[data-mode=skins]'); await p.click('[data-pick]'); await crash(50, '1.2'); await p.waitForSelector('.outcome.gain', { timeout: 9000 }); ok(await coins() === 1025 && await p.evaluate(() => Inventory.all().length) === 1, 'a small skin win is paid in coins and the skin comes back');
  await p.keyboard.press('Escape'); ok(!await p.isVisible('#casino') && await p.isVisible('#panel'), 'Escape closes it');
  await b.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
