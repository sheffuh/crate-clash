/* node test/casino-profit.js: every win has to leave a profit, with coins and with skins, and the screen has to say so. Blackjack is
   played with set cards, the other games until they win */
const { open, page } = require('./run.js'); let bad = 0; const ok = (v, t) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad = 1; };
(async () => {
  const { b, c } = await open(), dir = process.env.SHOTS, p = await page(c, 'A');
  const r = await p.evaluate(() => {
    const O = Casino.odds, net = () => Shop.coins + Inventory.all().reduce((s, i) => s + Math.round(i.v * 10), 0), out = []; let n = 0; const k = SKINS[0];
    for (const v of [10, 15, 50, 123, 1000]) for (const m of [CasinoOdds.least(v), 1.5, 2, 2.5, 5, 14, 100]) { Shop.earn(v); const a = net(); Stakes.pay(Stakes.take({ coins: v }), m); const g = net() - a; n++; if (g < 1 || Math.abs(g - v * (m - 1)) >= 1) out.push([v, m, g]); }
    for (const v of [4.9, 14.72, 16, 61.3, 189, 1240.5]) for (const m of [CasinoOdds.least(v * 10), 1.5, 2, 2.5, 5, 14]) { for (const i of Inventory.all()) Inventory.remove(i.id); const i = Inventory.add({ key: k[0] + '/' + k[1], k: 0, w: 2, v }), a = net(); Stakes.pay(Stakes.take({ ids: [i.id] }), m); const g = net() - a; n++; if (g < 1 || Math.abs(g - v * 10 * (m - 1)) > 1 + m / 2 || !Inventory.all().some(q => q.id === i.id)) out.push(['$' + v, m, g]); }
    return { out, n };
  }); ok(!r.out.length, `${r.n} wins with coins and skins all leave the right profit ${JSON.stringify(r.out)}`);
  const net = () => p.evaluate(() => [Shop.coins, Inventory.all().reduce((s, i) => s + Math.round(i.v * 10), 0)]), ready = (kind, v) => p.evaluate(([kind, v]) => { for (const i of Inventory.all()) Inventory.remove(i.id); const k = SKINS[0]; if (kind === 'skins') Inventory.add({ key: k[0] + '/' + k[1], k: 0, w: 2, v }); const s = JSON.parse(localStorage.ccShop); s.coins = 20000; localStorage.ccShop = JSON.stringify(s); }, [kind, v]);
  const play = async (g, kind, v, cards, move) => {
    for (let i = 0; i < 40; i++) {
      await ready(kind, v); await p.evaluate(g => Casino.show(g), g); await p.click(`[data-tab=${g}]`).catch(() => { }); if (kind === 'skins' && !await p.$('[data-mode=skins]')) throw Error('no skins'); await p.click(`[data-mode=${kind}]`); if (kind === 'skins') { await p.click('[data-pick]'); } else await p.fill('#stakecoins', '100'); if (g === 'crash') await p.fill('#autoat', '1.2');
      const a = await net(); await p.click('.play [data-act=go]'); if (g === 'blackjack') { await p.waitForTimeout(80); if (!await p.$('[data-act=hit]')) { await p.waitForSelector('.outcome h2', { timeout: 15000 }); continue; } await p.evaluate(q => { const s = JSON.parse(localStorage.ccCasino); Object.assign(s.open.blackjack, q); localStorage.ccCasino = JSON.stringify(s); Casino.show('blackjack'); }, cards); await p.click(`[data-act=${move}]`); }
      await p.waitForSelector('.outcome h2', { timeout: 15000 }); const z = await net(), won = await p.$('.outcome.gain'); if (!won) continue; const gain = z[0] - a[0] + z[1] - a[1], text = (await p.innerText('.outcome')).replace(/\s+/g, ' '), shown = await p.$$eval('.outcome li', l => l.map(e => e.textContent)), sum = shown.reduce((s, t) => s + (t.includes('$') ? Math.round(+t.replace(/.*\$([\d.,]+).*/, '$1').replace(/,/g, '') * 10) : +t.replace(/\D/g, '')), 0), now = +(await p.innerText('#casinocoins')).replace(/\D/g, '');
      ok(gain > 0 && Math.abs(sum - gain) <= 1 && now === z[0], `${g}, ${kind === 'skins' ? '$' + v : '100 coins'}${move === 'double' ? ' doubled' : ''}: ${gain} coins ahead. "${text}"`); if (dir) await p.screenshot({ path: `${dir}/${g}-${kind}-${v || ''}${move || ''}.png` }); return;
    } ok(false, g + ' never won');
  };
  const win = { P: [9, 22], D: [9, 7], deck: [3] }, dbl = { P: [4, 5], D: [9, 7], deck: [8, 9] };
  const only = process.argv[2]; if (!only || only === 'blackjack') { await play('blackjack', 'coins', 0, win, 'stand'); await play('blackjack', 'coins', 0, dbl, 'double'); for (const v of [8.4, 61.3, 1240.5]) { await play('blackjack', 'skins', v, win, 'stand'); await play('blackjack', 'skins', v, dbl, 'double'); } }
  for (const g of ['crash', 'roulette', 'wheel']) if (!only || only === 'others') for (const [k, v] of [['coins', 0], ['skins', 8.4], ['skins', 61.3]]) await play(g, k, v);
  await b.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
