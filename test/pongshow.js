/* node test/pongshow.js [bot level 1 to 3] [late: start with few cups left, when the rest closes up]: against a bot, no cup may change on screen without its throw being shown. Reads what the table draws, frame by frame */
process.env.PORT = process.env.PORT || '8265'; const run = require('./run.js'), level = +process.argv[2] || 3; let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; };
(async () => {
  const { b, c } = await run.open({ w: 700, h: 450 }); await c.addInitScript(() => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 90); }); const p = await run.page(c, 'Ann'); await p.fill('#nick', 'Ann'); await p.click('[data-show=go]'); await p.waitForFunction(() => Show.state.code); await p.waitForTimeout(800);
  /* a cup is one 'ring' of a cup's size: note where they stand in every frame */
  await p.evaluate(() => {
    window.frames = []; let now = null; const d = Gfx.draw; Gfx.draw = (m, mat, ...r) => { if (now && m === 'ring' && Math.abs(Math.hypot(mat[0], mat[1], mat[2]) - .37) < .002) now.push([mat[12], mat[13], mat[14]]); return d(m, mat, ...r); };
    const w = window.requestAnimationFrame; window.requestAnimationFrame = f => w(t => { now = []; f(t); if (now.length) window.frames.push(now); now = null; });
    PongRoom.join(0);
  });
  await p.waitForSelector('[data-bp=bot]'); await p.click(`[data-bp=bot][data-v="${level}"]`); await p.waitForFunction(() => PongRoom.match.playing());
  if (process.argv[3] === 'late') { await p.evaluate(() => { const g = PongRoom.match.game; for (let i = 0; i < 80 && Math.min(...g.s.cups.map(Pong.num)) > 4; i++) g.add(Pong.bot(g.s, 2)); }); await p.waitForTimeout(8000); }
  await p.evaluate(() => { window.frames.length = 0; window.t0 = performance.now(); window.log = []; let n = PongRoom.match.game.l.length; setInterval(() => { const g = PongRoom.match.game; if (g && g.l.length > n) { log.push([performance.now(), g.l.length - n]); n = g.l.length; } if (PongRoom.match.playing()) { PongRoom.aim(0, .47); PongRoom.toss(); } }, 100); });
  await p.waitForTimeout(+process.env.MS || 45000);
  const r = await p.evaluate(() => {
    /* between two frames every cup must have a neighbour from the frame before; a cup may only go once it has been lifted */
    let jumps = 0, gone = 0, frames = window.frames; const near = (c, l) => l.reduce((m, q) => { const d = Math.hypot(q[0] - c[0], q[2] - c[2]); return d < m[0] ? [d, q] : m; }, [9, null]);
    for (let i = 1; i < frames.length; i++) { for (const c of frames[i]) if (near(c, frames[i - 1])[0] > .14) jumps++; for (const c of frames[i - 1]) if (near(c, frames[i])[0] > .14 && c[1] < 1.55) gone++; }
    const g = Math.min(...log.slice(1).map((q, i) => q[0] - log[i][0])); return { frames: frames.length, throws: log.length, hits: 12 - Pong.num(PongRoom.match.game.s.cups[0]) - Pong.num(PongRoom.match.game.s.cups[1]), jumps, gone, gap: Math.round(g) };
  });
  console.log(JSON.stringify(r)); ok(r.throws > 5 && r.frames > 100, 'throws were made and drawn'); ok(!r.gone, 'no cup vanishes without being lifted away'); ok(!r.jumps, 'no cup jumps to another place'); ok(r.gap > 1500, 'the bot waits until a throw has been seen'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack.slice(0, 900)); process.exit(1); });
