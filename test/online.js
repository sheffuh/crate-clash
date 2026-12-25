/* node online.js 1|2|3 (independent parts, give each its own PORT): dropping out and coming back: reload, offline, frozen tab, room ended by the platform */
const { open, page } = require('./run.js'); let bad = 0; const part = process.argv[2] || '1'; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
(async () => {
  const { b, c } = await open({ w: 420, h: 320 }), P = []; for (const n of ['Ann', 'Bo', 'Cy']) { const p = await page(c, n); await p.fill('#nick', n); P.push(p); } const [A, B, C] = P, ms = t => A.waitForTimeout(t);
  const st = p => p.evaluate(() => G.g ? { ph: G.g.ph, rd: G.g.rd, ep: G.g.ep, host: G.host, seat: G.seat, ids: G.g.P.map(q => q.id), n: G.g.P.map(q => q.n + (isBot(q) ? '*' : '')).join(), W: G.g.W.join(), room: !!G.room } : { ph: 'home', msg });
  const same = async (l, ps = P) => { const s = await Promise.all(ps.map(st)); ok(s.every(x => x.ph !== 'home' && x.ids.join() === s[0].ids.join() && x.ep === s[0].ep && x.W === s[0].W) && s.filter(x => x.host).length === 1, l + ' ' + s.map(x => x.n + (x.host ? ' H' : '') + ' ' + x.ph + ' ep' + x.ep + ' s' + x.seat).join(' | ')); return s; };
  const host = async () => { for (const p of P) if ((await st(p)).host) return p; };
  /* host jumps the match to a phase */
  const jump = async (ph, o) => { await (await host()).evaluate(([ph, o]) => setPh(ph, o || {}), [ph, o]); await ms(500); };
  await A.click('[data-do=create]'); await ms(400); const code = await A.evaluate(() => G.code); for (const p of [B, C]) { await p.fill('#code', code); await p.click('#joinf button'); await p.waitForFunction(() => G.g); } await ms(500); await same('lobby');
  await A.evaluate(() => { G.g.cf.pool = 8; startMatch(); }); await ms(500); const s0 = await same('match started'); const seatB = s0[1].seat, seatC = s0[2].seat;
  const D = await page(c, 'D'); let s;
  if (part === '1') {
  await jump('play', { mi: 3 });
  await B.reload(); await ms(6500); ok((await st(A)).n.includes('Bo*'), 'a reloaded player is held by a bot'); await D.fill('#nick', 'Di'); await D.fill('#code', code); await D.click('#joinf button'); await D.waitForFunction(() => G.g);
  await jump('res', { sc: [1, 2, 3, 4], W: [seatB] }); await ms(1800); s = await same('reloaded player back', [A, B, C, D]); ok(s[1].seat === seatB && s[3].seat === 3, 'own seat kept, newcomer got the bot seat');
  await jump('open', { rd: 1 }); await C.evaluate(() => net.cut()); await ms(11000); ok(!(await st(C)).host, 'offline player does not take over'); await C.evaluate(() => net.heal()); await ms(5500); await jump('res', { W: [seatB, seatC] }); await ms(800); s = await same('offline player back', [A, B, C, D]); ok(s[2].seat === seatC, 'offline player has own seat');
  } else { await D.fill('#nick', 'Di'); await D.fill('#code', code); await D.click('#joinf button'); await D.waitForFunction(() => G.g); await jump('res', { sc: [1, 2, 3, 4], W: [seatB] }); await ms(700); }
  if (part === '2') {
  await jump('open', { rd: 2 }); await A.evaluate(() => net.cut()); await ms(10500); s = await same('host offline, others carry on', [B, C, D]); await A.evaluate(() => net.heal()); await ms(3500); s = await same('old host back', [A, B, C, D]); ok(!s[0].host, 'old host gave way');
  await jump('res', { W: [seatB, seatC, 0] }); await ms(800); s = await same('old host reseated', [A, B, C, D]); ok(s[0].seat === s0[0].seat, 'old host has own seat');
  await jump('play', { mi: 3 }); await ms(500); const H = await host(); await H.evaluate(() => net.kill('upstream_error')); await ms(3500); s = await same('room ended under the host, rejoined', [A, B, C, D]);
  }
  if (part === '3') {
  await jump('open', { rd: 3 }); const H2 = await host(); await H2.evaluate(() => { const e = performance.now() + 9500; while (performance.now() < e); }); await ms(5000); s = await same('host froze 9.5s', [A, B, C, D]);
  await jump('open', { rd: 0 }); await jump('play', { mi: 3 }); const H3 = await host(), X = H3 === C ? B : C; await X.evaluate(() => { const e = performance.now() + 5500; while (performance.now() < e); }); await ms(700); const xs = (await st(X)).seat; ok(await H3.evaluate(i => !G.S || !G.S.A[i].bot || G.S.A[i].done, xs), 'player who froze takes back control');
  await jump('final', { W: [0] }); await jump('lobby', { W: [], rd: 0 }); await ms(600); s = await same('back to lobby', [A, B, C, D]); ok(!s[0].n.includes('*'), 'four people, no bots');
  await A.click('[data-do=leave]'); await ms(400); await A.click('[data-do=solo]'); await ms(400); ok(await A.evaluate(() => !G.room && G.host && G.g.P.filter(p => !isBot(p)).length === 1), 'solo after leaving');
  await A.evaluate(() => leave()); await A.fill('#code', 'QQQQ'); await A.click('#joinf button'); await ms(200); await A.click('[data-do=solo]'); await ms(4500); ok(await A.evaluate(() => !G.room && G.g && G.g.ph === 'lobby'), 'solo while joining is not interrupted'); await A.evaluate(() => leave()); await A.fill('#code', 'QQQQ'); await A.click('#joinf button'); await ms(5000); ok(/Nobody is hosting/.test((await st(A)).msg), 'empty room message');
  await B.evaluate(() => leave()); await C.evaluate(() => leave()); await ms(9000); s = await st(D); ok(s.host, 'last one in the room hosts'); console.log('biggest presence', await Promise.all([A, B, C, D].map(p => p.evaluate(() => window.maxP))));
  }
  console.log(bad ? bad + ' FAILED' : 'ALL OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
