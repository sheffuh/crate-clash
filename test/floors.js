/* node test/floors.js: no two floors in the hub lie at the same height over each other, because such a pair flickers (about 1 minute) */
const { open, page } = require('./run.js');
(async () => {
  const { b, c } = await open({ w: 300, h: 200 }), A = await page(c, 'Ann');
  /* the scripts are read once more with a recorder in the renderer, which keeps every level box and cylinder that belongs to the hub */
  await A.route(/\/gfx\.js/, async r => { const q = await r.fetch(), t = await q.text(), at = 'function draw(name, mat, col, emis = 0) {'; if (!t.includes(at)) throw Error('gfx.js has another draw() now'); r.fulfill({ response: q, body: t.replace(at, at + " if (window.REC && (rec || window.IN) && /^(box|cyl)(@|$)/.test(name) && Math.abs(mat[4]) + Math.abs(mat[6]) < 1e-3) { const c = String(col); REC.set(name + mat.map(v => v.toFixed(2)) + c, [name, [...mat], c]); }") }); });
  await A.addInitScript(() => { window.REC = new Map(); }); await A.reload();
  await A.fill('#nick', 'Ann'); await A.waitForFunction(() => Armory.ready);
  await A.click('[data-show=go]'); await A.waitForFunction(() => Show.state.code); await A.waitForTimeout(1500); await A.evaluate(() => { window.IN = true; });
  const spots = await A.evaluate(() => [...Hub.houses.map(h => [h.F, h.d]), ...Object.values(Hub.plots).map(p => [p, p.d])].flatMap(([F, d]) => [[0, 0, 0], [0, .3, Math.PI]].map(([x, z, y]) => [...F.at(x, z * d), F.rot + y])));
  for (const s of spots) { await A.evaluate(([x, z, yaw]) => { Object.assign(Hub.me, { x, z, y: 0, vx: 0, vy: 0, vz: 0 }); Hub.view.yaw = yaw; }, s); await A.waitForTimeout(300); }
  const all = await A.evaluate(() => [...REC.values()]); await b.close();
  const S = []; for (const [n, m, col] of all) { const w = Math.hypot(m[0], m[2]), d = Math.hypot(m[8], m[10]), h = Math.abs(m[5]) / 2, y = m[13] + h; if (y < 1.2 && y > -.4 && w > .3 && d > .3) S.push({ n, col, w, d, y, low: m[13] - h, x: m[12], z: m[14], a: [m[0] / w / w, m[2] / w / w], b: [m[8] / d / d, m[10] / d / d], m }); }
  const holds = (q, x, z) => { x -= q.x; z -= q.z; const u = x * q.a[0] + z * q.a[1], v = x * q.b[0] + z * q.b[1]; return q.n.startsWith('cyl') ? u * u + v * v < .249 : Math.abs(u) < .499 && Math.abs(v) < .499; };
  S.sort((p, q) => p.y - q.y); let bad = 0, pairs = 0; const N = 24;
  S.forEach((p, i) => { for (let j = i + 1; j < S.length && S[j].y - p.y < .0015; j++) {
    const q = S[j]; if (p.col === q.col && p.n === q.n || Math.hypot(p.x - q.x, p.z - q.z) > (Math.hypot(p.w, p.d) + Math.hypot(q.w, q.d)) / 2) continue; pairs++; const [s, o] = p.w * p.d < q.w * q.d ? [p, q] : [q, p]; let hit = 0, at;
    for (let k = 0; k < N * N; k++) { const u = (k % N + .5) / N - .5, v = ((k / N | 0) + .5) / N - .5, x = s.x + u * s.m[0] + v * s.m[8], z = s.z + u * s.m[2] + v * s.m[10]; if (!holds(o, x, z)) continue; let under = false; for (let l = j + 1; l < S.length && !under; l++) under = S[l].y > q.y + .003 && S[l].low <= q.y + .02 && holds(S[l], x, z); if (!under) { hit++; at = [x.toFixed(1), z.toFixed(1)]; } }
    const area = hit / N / N * s.w * s.d; if (area > .5) { bad++; console.log('FAIL', `${area.toFixed(1)} square metres of ${p.n} ${p.col} and ${q.n} ${q.col} both at height ${p.y.toFixed(3)}, near ${at}`); }
  } });
  if (S.length < 200) { bad++; console.log('FAIL only', S.length, 'floors seen'); }
  if (!bad) console.log('ok  ', S.length, 'level surfaces, none flickers'); console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
