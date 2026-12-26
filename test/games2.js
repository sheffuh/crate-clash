/* the minigames in games2.js and games4.js. node games2.js 1|2|3: 1 = full rounds against bots with 2, 6 and 10 seats, 2 = two real pages in a room, 3 = screenshots, desktop and phone (OUT=folder, PHONE=1 or wide). IDS=bomb,snow picks games, NS=3,5 the numbers of seats */
const { open, page } = require('./run.js'); const part = process.argv[2] || '1'; let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
const IDS = process.env.IDS ? process.env.IDS.split(',') : ['break', 'walls', 'bomb', 'paint', 'snow', 'split', 'copy', 'count', 'three', 'street'], ms = t => new Promise(f => setTimeout(f, t));
(async () => {
  const phone = part === '3' && process.env.PHONE, { b, c } = await open(phone ? (phone === 'wide' ? { w: 740, h: 360, touch: 1 } : { w: 390, h: 760, touch: 1 }) : part === '3' ? {} : { w: 300, h: 240 });
  const go = (p, id) => p.evaluate(id => { const i = GAMES.findIndex(g => g.id === id); G.S = null; G.g.rd = 0; G.g.seed = Math.random() * 4e9 >>> 0; G.g.W = []; G.g.q[0] = i; setPh('intro', { mi: i }); setPh('play', {}); }, id);
  if (part === '1') { /* whole rounds on a fast clock, every seat a bot */
    const p = await page(c, 'A'); await p.click('[data-do=solo]'); await ms(300);
    const out = await p.evaluate(([IDS, NS]) => { requestAnimationFrame = () => 0; setInterval = () => 0; const res = []; render = () => { }; for (const id of IDS) for (const n of NS) for (const sk of [0, 2]) for (let run = 0; run < 3; run++) {
      const def = GAMES.find(g => g.id === id); G.g.cf.fill = n; G.g.cf.sk = sk; G.g.ph = 'lobby'; hostTick(); G.g.ph = 'play'; G.g.mi = GAMES.indexOf(def); G.g.rd = run; G.g.seed = 1000 + n * 7 + run; makeRound(); const S = G.S; S.A.forEach(a => { a.bot = true; a.me = false; }); S.me = null; let t = 0, tick = 0;
      for (; t < def.dur; t += 1 / 120) { tick++; for (const a of S.A) { if (a.done) continue; if (tick & 1) a.inp = def.ai(a, t, S); def.step(a, a.inp || {}, 1 / 120, t, S); a.inp = { x: a.inp.x, z: a.inp.z, a: a.inp.a }; } if (def.surv && S.A.filter(a => !a.done).length < 2) break; }
      res.push({ id, n, sk, t: +t.toFixed(1), live: S.A.filter(a => !a.done).length, sc: S.A.map(a => Math.round(a.score * 10) / 10).join(' '), fin: S.A.every(a => [a.x, a.y, a.z, a.score, a.th || 0].every(Number.isFinite)) }); } return res; }, [IDS, (process.env.NS || '2,6,10').split(',').map(Number)]);
    for (const r of out) console.log(r.id, 'n' + r.n, 'sk' + r.sk, r.t + 's', 'left ' + r.live, '|', r.sc); ok(out.every(r => r.fin), 'every number stays finite');
  }
  if (part === '2') {
    const A = await page(c, 'A'), B = await page(c, 'B'); for (const p of [A, B]) await p.evaluate(() => { render = () => { if (G.S && (G.g.ph === 'play')) { const S = G.S; S.top = 60; S.def.draw ? S.def.draw(Math.max(0, phT() - 3), S) : S.def.draw2(cx, Math.max(0, phT() - 3), S, 300, 240); Gfx.flush(0); } }; });
    await A.fill('#nick', 'Ann'); await B.fill('#nick', 'Bo'); await A.click('[data-do=create]'); await A.waitForFunction(() => G.g); await B.fill('#code', await A.evaluate(() => G.code)); await B.click('#joinf button'); await B.waitForFunction(() => G.g); await ms(600); await A.evaluate(() => startMatch()); await ms(300);
    for (const id of IDS) {
      await go(A, id); await ms(3300); for (const p of [A, B]) await p.evaluate(() => { const S = G.S, d = S.def; window.tk && clearInterval(tk); const me = S.me; me.r = me.r || Math.random; myInput = () => me.done ? { x: 0, z: 0 } : d.ai(me, S.st, S); }); await ms(9000);
      const st = p => p.evaluate(() => ({ id: G.S.def.id, ph: G.g.ph, a: G.S.A.map(a => [a.x, a.z, a.score, a.done, a.th || 0]), h: G.S.has ? (G.S.has(G.S.fuse(G.S.st)) || {}).i : 0, o: G.S.o, m: maxP })), [x, y] = await Promise.all([st(A), st(B)]);
      const far = Math.max(...x.a.map((q, i) => q[3] || y.a[i][3] || ['split', 'copy', 'count'].includes(id) ? 0 : Math.hypot(q[0] - y.a[i][0], q[1] - y.a[i][1]))), same = x.o ? x.o.filter((v, i) => v !== y.o[i]).length : 0; ok(x.id === id && y.id === id && far < 4.5 && x.a.every((q, i) => q[3] === y.a[i][3]), id + ' same on both pages: gap ' + far.toFixed(1) + ', scores ' + x.a.map(q => q[2]) + ' / ' + y.a.map(q => q[2]) + (x.o ? ', tiles that differ ' + same : '') + (id === 'bomb' ? ', bomb ' + x.h + '/' + y.h : '') + ', message ' + Math.max(x.m, y.m)); await ms(200);
    }
  }
  if (part === '3') {
    const p = await page(c, 'A'), dir = process.env.OUT || '/tmp', n = +process.env.N || 6; await p.click('[data-do=solo]'); await p.evaluate(n => { G.g.cf.fill = n; hostTick(); startMatch(); }, n); await ms(300);
    for (const id of IDS) for (const at of (id === 'split' ? [2.5, 4.6] : id === 'count' ? [3, 6.5] : [6])) { await go(p, id); await p.evaluate(at => { phaseCheck(); G.g.t0 -= (3 + at) * 1000; const S = G.S; for (let t = 0, k = 1; t < at; t += 1 / 120, k++) for (const a of S.A) { if (a.done) continue; if (k & 1) a.inp = S.def.ai(a, t, S); S.def.step(a, a.inp || {}, 1 / 120, t, S); a.inp = { x: (a.inp || {}).x, z: (a.inp || {}).z, a: (a.inp || {}).a }; } S.st = at; S.tick = at * 120 | 0; }, at); await ms(900); await p.screenshot({ path: `${dir}/${phone ? 'phone' : 'desk'}-${id}-${at}.jpg`, type: 'jpeg', quality: 80 }); }
  }
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
