/* node test/speed.js [draw|crowd|load|net]: how heavy the game is, in counts that do not depend on this computer. Run it alone.
   draw  the hub with ten people: triangles, draw calls and data sent to the graphics card per frame, and the page's own work
   crowd only the last part of draw: ten people at the garage, on foot, dressed up and on the heaviest rides, then forty. About a minute. FOOT=1 leaves out the rides and the forty
   load  the size of the page, and how long it takes to open on a slow phone connection
   net   what ten people cost the server: traffic, processor and memory
   A number after a dash is over its limit in LIMITS. There is no graphics card here, so frames per second are not measured. */
'use strict';
const run = require('./run.js'), { WebSocket } = require('ws'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const PORT = process.env.PORT || 8123, what = process.argv[2] || 'all', wait = ms => new Promise(f => setTimeout(f, ms));
const LIMITS = { tris: 400000, calls: 250, upload: 700, js: 8, page: 600, gbHour: .33 };
const over = (v, k, d = 0) => v.toFixed(d) + (v > LIMITS[k] ? ' - over ' + LIMITS[k] : ''), id16 = () => [...Array(16)].map(() => 'abcdefghijklmnopqrstuvwxyz'[Math.random() * 26 | 0]).join('');

/* a person who joins a room without a browser */
function bot(code, state) {
  const ws = new WebSocket(`ws://localhost:${PORT}/room/clash-${code.toLowerCase()}?id=${id16()}&key=${id16()}`, { origin: `http://localhost:${PORT}` }), b = { ws, state, set(p) { Object.assign(state, p); ws.send(JSON.stringify({ p })); }, get read() { return ws._socket.bytesRead; }, get wrote() { return ws._socket.bytesWritten; } };
  const beat = setInterval(() => ws.readyState === 1 && ws.send('ping'), 4000); ws.on('close', () => clearInterval(beat)); ws.on('error', e => console.log('bot', e.message)); ws.on('message', m => { if (String(m).includes('"again"')) ws.send(JSON.stringify({ f: state })); });
  return new Promise(f => ws.on('open', () => { ws.send(JSON.stringify({ f: state })); f(b); }));
}
const person = (i, skins) => ({ w: 1, s: i, n: 'Bot ' + i, c: i % 10, h: i % 7, m: [i, 0, 9, 0, 0, 0, 1], hd: skins[i % skins.length], fx: 0, dk: [...Array(7)].map((_, k) => skins[(i * 7 + k) % skins.length]) });
const costly = () => { const best = SKINS.map((s, i) => i).filter(i => typeof SKINS[i][1] === 'string').slice(-40); return best.map(i => [SKINS[i][0] + '/' + SKINS[i][1], 3, 1, 200]); };

/* counts everything sent to the graphics card, and lets the test run frames one at a time */
const counters = () => {
  const P = WebGL2RenderingContext.prototype, C = window.GPU = { tris: 0, shadow: 0, calls: 0, upload: 0, off: false }, wrap = (n, f) => { const o = P[n]; P[n] = function (...a) { f(...a); return o.apply(this, a); }; };
  wrap('bindFramebuffer', (t, f) => { C.off = !!f; }); const add = n => { C[C.off ? 'shadow' : 'tris'] += n; C.calls++; }; wrap('drawArrays', (m, s, n) => add(n / 3)); wrap('drawArraysInstanced', (m, s, n, k) => add(n / 3 * k)); wrap('bufferData', (t, d) => { C.upload += d && d.byteLength || 0; });
  const real = window.requestAnimationFrame.bind(window); let held = null; window.FR = { stop: false, one() { const l = held; held = []; const t = performance.now(); for (const f of l || []) f(t); return performance.now() - t; } };
  window.requestAnimationFrame = f => { if (!FR.stop) return real(f); (held = held || []).push(f); return 0; };
};
const med = l => [...l].sort((a, b) => a - b)[l.length >> 1];

async function hub(o = {}) {
  const { b, c } = await run.open({ w: 390, h: 844, touch: true, ...o }); await c.addInitScript(counters); const A = await run.page(c, 'Ann'); await A.fill('#nick', 'Ann'); await A.waitForFunction(() => Armory.ready); await A.click('[data-show=go]'); await A.waitForFunction(() => Show.state.code); return { b, A, code: await A.evaluate(() => Show.state.code) };
}

async function draw() {
  const { b, A, code } = await hub(), skins = await A.evaluate(costly), bots = []; for (let i = 1; i < 10; i++) bots.push(await bot(code, person(i, skins)));
  await A.waitForFunction(() => Show.state.people.size === 9); await wait(1000); const seen = await A.evaluate(() => Show.state.people.size); if (seen !== 9) throw Error('only ' + seen + ' of 9 people are there');
  const extra = await A.evaluate(() => { /* the heaviest thing of each kind that a person can bring along */
    if (typeof Items === 'undefined') return { list: [], keep: {} }; const n = {}, was = Gfx.draw, size = {}; const g = Gfx.bake, out = [];
    for (const c of Items.cases) for (const k of c.pool.flat()) { const d = Items.of(k), r = g(() => Items.paint(k, T(0, 0, 0, 1, 1, 1, 0), 1, {})), S = { box: 12, rbox: 432, ball: 480, cyl: 240, cone: 80, ring: 640, beam: 48 }; let t = 0, q = 0; for (const m in r) { t += (S[m] || 300) * r[m].c; q += r[m].c; } out.push({ k, group: d.group, type: d.type, tris: t, parts: q }); }
    const keep = {}; for (const r of out.sort((a, b) => b.tris - a.tris)) if (!keep[r.group]) keep[r.group] = r; const types = {}; for (const r of out) if (!types[r.type]) types[r.type] = r; return { list: Object.values(types), keep };
  });
  if (extra.list.length) { console.log('\nHeaviest item of each kind (estimate)'); for (const r of extra.list) console.log(`  ${r.type.padEnd(12)} ${r.k.padEnd(28)} ${Math.round(r.tris)} triangles, ${r.parts} parts`); }
  await A.waitForFunction(() => typeof Decor === 'undefined' || Decor.ready !== false, null, { timeout: 90000 }); /* the adverts take photos while people arrive */
  await A.evaluate(() => { if (Gfx.setQuality) { Gfx.setQuality('medium'); } FR.stop = true; }); await wait(100); /* what a phone starts with */
  const look = (n, x, z, yaw, group, rides) => A.evaluate(([n, x, z, yaw, group]) => {
    const { me, people } = Show.state; Object.assign(me, { x, z, y: 0, vx: 0, vy: 0, vz: 0 }); Hub.view.yaw = yaw; Hub.view.pitch = .3; let i = 0; for (const a of people.values()) { const k = i++, r = 3 + (people.size > 9 ? (k / 5 | 0) * 2.2 : k % 3 * 2), t = yaw + ((k % 5) - 2) * .22, p = group ? [x + Math.sin(t) * r, 0, z + Math.cos(t) * r, yaw + Math.PI, .1, 0, 1] : [Math.sin(k) * 20, 0, Math.cos(k) * 20, 0, 0, 0, 1]; a.net = p; a.t = performance.now(); a.x = p[0]; a.y = 0; a.z = p[2]; a.ang = p[3]; }
    const T0 = [], add = {}; let base; for (let q = 0; q < n; q++) { for (const a of people.values()) a.t = performance.now(); if (q === (n > 3 ? 2 : n - 1)) base = { ...GPU }; if (n > 3 || q < n - 1 || 1) T0.push(FR.one()); } const f = n > 3 ? n - 2 : 1; for (const k of ['tris', 'shadow', 'calls', 'upload']) add[k] = (GPU[k] - base[k]) / f; const s = [...T0].sort((a, b) => a - b); return { ...add, js: s[s.length >> 1] };
  }, [n, x, z, yaw, group]);
  const hubby = await A.evaluate(() => typeof Hub !== 'undefined'); if (!hubby) { /* the hall before the hub */
    await b.close(); return console.log('no hub in this version'); }
  const places = await A.evaluate(() => [['plaza', 0, 0], ['plaza edge', 0, 31], ...Hub.SIZE > 150 ? [['north street', -40, -150], ['bridge', 60, -165], ['elevated train', 150, 39], ['seaside', 150, 150], ['warehouses', -150, 150]] : [], ...Object.values(Hub.plots).filter(p => p.id !== 'stage').flatMap(p => { const a = p.at(0, p.d / 2 + 6), c = p.at(0, 0); return p.w > 10 ? [[p.id + ' gate', ...a], [p.id + ' inside', ...c]] : [[p.id, ...a]]; })]);
  const row = (l, r) => console.log(`  ${l.padEnd(30)} ${over(r.tris + r.shadow, 'tris').padStart(8)} triangles (${Math.round(r.shadow)} for shadows), ${over(r.calls, 'calls')} calls, ${over(r.upload / 1024, 'upload')} KB uploaded`);
  const scan = async (group, title) => { const all = []; for (const [n, x, z] of places) { let top = null; for (let k = 0; k < 8; k++) { const r = await look(3, x, z, k * Math.PI / 4, group); r.yaw = k * Math.PI / 4; if (!top || r.tris + r.shadow > top.tris + top.shadow) top = r; } all.push({ n, x, z, ...top }); } all.sort((a, b) => b.tris + b.shadow - a.tris - a.shadow); console.log('\n' + title + ', worst direction at each place'); for (const r of all) row(r.n, r); return all; };
  if (what !== 'crowd') await scan(false, 'Alone'); const gate = places.find(p => p[0] === 'garage gate'), top = what === 'crowd' ? { n: gate[0], x: gate[1], z: gate[2], yaw: Math.PI } : (await scan(true, 'Ten people together, on foot'))[0], cdp = await A.context().newCDPSession(A), time = async (l, group = true) => { const w = await look(40, top.x, top.z, top.yaw, group); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); const s = await look(40, top.x, top.z, top.yaw, group); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); row(l, w); console.log(`  ${''.padEnd(30)} page's own work ${over(w.js, 'js', 1)} ms a frame, ${s.js.toFixed(1)} ms with the processor slowed four times`); };
  console.log('\nAt ' + top.n + ', the heaviest place'); await time('nobody else in sight', false); await time('on foot'); if (process.env.SHOTS) { await A.screenshot({ path: process.env.SHOTS + '/speed-foot.png' }); }
  if (await A.evaluate(() => typeof Body !== 'undefined')) { /* everyone in different things, seven each, with a skin, head and pattern of their own: the most shapes at once */
    const h = await A.evaluate(() => [...Array(9)].map((_, i) => [[0, i + 1], [1, i + 1], [2, i + 1], [3, i]].reduce((v, [k, n]) => Body.shaped(v, k, n), Body.pack(0, ...[Body.HAIR, Body.FITS, Body.EXTRAS, Body.EYES, Body.CAPES, Body.KICKS, Body.BAGS].map(l => (i * (l.length > 12 ? 2 : 1)) % (l.length - 1) + 1))))); await Promise.all(bots.map((q, i) => q.set({ h: h[i] }))); await wait(400); await time('on foot, all dressed up'); if (process.env.SHOTS) await A.screenshot({ path: process.env.SHOTS + '/speed-dressed.png' }); }
  if (process.env.FOOT) return b.close();
  const K = extra.keep, share = o => Promise.all(bots.map(q => q.set(o))); if (K.pet) { await share({ xpt: K.pet.k }); await wait(400); await time('with pets'); }
  if (!process.env.MANY) for (const r of extra.list.filter(r => r.group === 'ride')) { await share({ xride: r.k, xpt: K.pet ? K.pet.k : null }); await wait(400); await time('all on ' + r.k.split('/')[1] + (K.pet ? ' and pets' : '')); if (process.env.SHOTS) await A.screenshot({ path: process.env.SHOTS + '/speed-' + r.type + '.png' }); }
  /* a busy public hub: dressed copies of the nine others, on foot and with every second one on the heaviest ride. Also counts how many got the plain body */
  const heavy = extra.list.find(r => r.group === 'ride'), copies = (n, ride) => A.evaluate(([n, ride]) => {
    const P = Show.state.people, l = [...P].filter(([k]) => !k.startsWith('copy')); for (const k of [...P.keys()]) if (k.startsWith('copy')) P.delete(k);
    for (let i = 0; P.size < n - 1; i++) { const [, a] = l[i % l.length], H = typeof Body !== 'undefined' ? ((i * 2 + 1) % Body.HAIR.length + 1) << 3 | ((i * 3 + 1) % Body.FITS.length + 1) << 9 | (i % Body.EXTRAS.length + 1) << 15 : i % 7, c = { ...a, id: 'copy' + i, c: i % 10, h: H, sh: { ...a.sh }, lod: undefined, rd: null }; if (ride && i % 2) c.sh.ride = ride; else delete c.sh.ride; P.set('copy' + i, c); }
  }, [n, ride]);
  const levels = async () => { const r = await A.evaluate(() => { const n = [0, 0, 0]; for (const a of Show.state.people.values()) n[a.lod || 0]++; if (typeof Body === 'undefined') return { n }; const was = Body.far; let far = 0; Body.far = (...q) => { far++; return was(...q); }; FR.one(); Body.far = was; return { n, far }; }); console.log(`  ${''.padEnd(30)} ${r.n[0]} people in full, ${r.n[1]} simpler, ${r.n[2]} plain; plain bodies drawn in one frame: ${r.far}`); };
  await share({ xride: null, xpt: K.pet ? K.pet.k : null }); await wait(400);
  for (const n of [40, 80]) for (const ride of [null, heavy && heavy.k]) { await copies(n, ride); await look(20, top.x, top.z, top.yaw, true); await time(n + ' dressed people, ' + (ride ? 'half on ' + ride.split('/')[1] : 'on foot')); await levels(); if (process.env.SHOTS) await A.screenshot({ path: process.env.SHOTS + '/speed-' + n + (ride ? '-ride' : '') + '.png' }); }
  await b.close();
}

async function load() {
  const dir = path.join(__dirname, '../public'), files = fs.readdirSync(dir).map(f => { const r = fs.readFileSync(path.join(dir, f)); return [f, r.length, zlib.gzipSync(r, { level: 9 }).length]; }).sort((a, b) => b[2] - a[2]), sum = i => files.reduce((n, f) => n + f[i], 0) / 1024;
  console.log(`\nPage: ${files.length} files, ${over(sum(2), 'page')} KB sent (${sum(1).toFixed(0)} KB unpacked). Largest: ${files.slice(0, 5).map(f => f[0] + ' ' + (f[2] / 1024).toFixed(0)).join(', ')} KB`);
  for (const [l, down, up, delay, cpu] of [['this computer', -1, -1, 0, 1], ['slow 4G, slow phone', 1.6e6 / 8 * .9, 750e3 / 8, 150, 4]]) {
    const { b, c } = await run.open({ w: 390, h: 844, touch: true }), p = await c.newPage(), s = await c.newCDPSession(p); await p.route(/googleapis|gstatic/, r => r.abort()); await s.send('Network.enable'); await s.send('Network.emulateNetworkConditions', { offline: false, latency: delay, downloadThroughput: down, uploadThroughput: up }); await s.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    const t = Date.now(); await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'commit' }); await p.waitForSelector('[data-show=go]'); const menu = Date.now() - t; await p.waitForFunction(() => Armory.ready); const ready = Date.now() - t, t2 = Date.now(); await p.reload({ waitUntil: 'commit' }); await p.waitForSelector('[data-show=go]'); console.log(`  ${l}: menu after ${(menu / 1000).toFixed(1)} s, 3D ready after ${(ready / 1000).toFixed(1)} s, second visit ${((Date.now() - t2) / 1000).toFixed(1)} s`); await b.close();
  }
}

/* one real page walks in a curve to see what it sends; then robots send the same in full rooms */
async function net() {
  const { b, A } = await hub({ w: 900, h: 560, touch: false }), skins = await A.evaluate(costly); await A.evaluate(() => { const o = WebSocket.prototype.send; window.TX = []; WebSocket.prototype.send = function (d) { if (d !== 'ping') TX.push([performance.now(), d]); return o.call(this, d); }; });
  await A.keyboard.down('w'); await A.keyboard.down('a'); await wait(8000); await A.keyboard.up('w'); await A.keyboard.up('a'); const tx = await A.evaluate(() => TX.splice(0)); await wait(1000); await A.evaluate(() => TX.splice(0)); await wait(4000); const still = (await A.evaluate(() => TX)).length; await b.close();
  const rate = 10, len = tx.reduce((n, m) => n + m[1].length, 0) / tx.length; console.log(`\nOne person walking in a curve sends ${(tx.length / 8).toFixed(1)} updates a second of ${len.toFixed(0)} characters, and ${still} in 4 seconds of standing still. Example: ${tx[tx.length >> 1][1].slice(0, 110)}`);
  const pid = run.srv.pid, cpu = () => { const f = fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' '); return (+f[11] + +f[12]) / 100; }, mem = () => +/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'))[1] / 1024;
  await wait(1500); console.log(`  server with nobody in it: ${mem().toFixed(0)} MB`); const rooms = [];
  for (const want of [1, 5, 15]) { /* everybody at ten updates a second, the most the hub sends */
    while (rooms.length < want) { const code = 'B' + 'BCDFGHJKLM'[rooms.length % 10] + 'BCDFGHJKLM'[rooms.length / 10 | 0] + 'Z', l = []; for (let i = 0; i < 10; i++) l.push(await bot(code, person(i, skins))); rooms.push(l); }
    const all = rooms.flat(); const go = all.map((q, i) => { let k = 0, t = 0; const step = () => { const a = ++k * .09 + i; if (q.ws.readyState === 1) q.ws.send(JSON.stringify({ p: { m: [Math.cos(a) * 9.13, 0, Math.sin(a) * 9.13, a % 6.28, -Math.sin(a) * 9, Math.cos(a) * 9, 1].map(v => Math.round(v * 100) / 100) } })); }; /* everyone at their own moment, as real people */ setTimeout(() => { t = setInterval(step, 1000 / rate); }, Math.random() * 1000 / rate); return () => clearInterval(t); });
    await wait(2000); const r0 = all.reduce((n, q) => n + q.read, 0), c0 = cpu(), t0 = Date.now(); await wait(15000); const s = (Date.now() - t0) / 1000, out = (all.reduce((n, q) => n + q.read, 0) - r0) / s, used = (cpu() - c0) / s; go.forEach(f => f()); await wait(500);
    const gb = out * 3600 / 1e9 / want; console.log(`  ${want} full room${want > 1 ? 's' : ''} (${want * 10} people, all moving): ${(out / 1024).toFixed(0)} KB a second out, ${(gb * 1000 / 10).toFixed(0)} MB per person-hour, ${over(gb, 'gbHour', 2)} GB an hour per room, ${(used * 100).toFixed(1)}% of one processor here, ${mem().toFixed(0)} MB`);
  }
  for (const q of rooms.flat()) q.ws.close(); await wait(1500); console.log(`  after everyone left: ${mem().toFixed(0)} MB`);
}

(async () => { for (const [n, f] of [['draw', draw], ['load', load], ['net', net]]) if (what === 'all' || what === n || what === 'crowd' && n === 'draw') await f(); process.exit(0); })().catch(e => { console.log('FAIL', e.stack || e.message); process.exit(1); });
