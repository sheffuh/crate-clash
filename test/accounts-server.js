/* accounts on the server: names, passwords, sessions, saves, leases, bad saves and a restart. Needs an empty database that may be wiped:
   TEST_DATABASE_URL=postgres://... node test/accounts-server.js */
const { spawn } = require('child_process'), path = require('path'), WebSocket = require('ws'), { Pool } = require('pg'), URL_ = process.env.TEST_DATABASE_URL, PORT = process.env.PORT || 8141, AT = 'http://localhost:' + PORT;
let bad = 0; const ok = (c, l) => { console.log(c ? 'ok  ' : 'FAIL', l); if (!c) bad++; }, ms = t => new Promise(f => setTimeout(f, t));
if (!URL_) { console.log('Set TEST_DATABASE_URL to a database that may be wiped'); process.exit(1); }
let srv, log = ''; const up = async env => { srv = spawn('node', [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT, DATABASE_URL: URL_, ACCOUNT_WAIT: 600, ACCOUNT_TRIES: 1, ...env } }); for (const s of [srv.stdout, srv.stderr]) s.on('data', d => { log += d; }); await ms(700); }, down = () => new Promise(f => { srv.on('exit', f); srv.kill(); });
process.on('exit', () => srv && srv.kill());
/* a browser: keeps its cookie. ip: where it says it comes from */
function browser(ip) { let jar = ''; const f = async (op, m = {}, h = {}) => { const r = await fetch(AT + '/account/' + op, { method: 'POST', headers: { 'content-type': 'application/json', origin: AT, cookie: jar, 'x-forwarded-for': ip, ...h }, body: typeof m === 'string' ? m : JSON.stringify(m) }), c = r.headers.get('set-cookie'); if (c) { f.set = c; jar = c.split(';')[0]; } return { status: r.status, ...await r.json() }; }; f.jar = () => jar; f.steal = j => { jar = j; }; return f; }
const skin = (id, v = 20) => ({ id, key: 'pistol/Gravel', k: 0, w: 1, v, t: 1 }), sv = (l, coins = 400, more = {}) => ({ ccInv: JSON.stringify({ l, d: [], h: [], x: [] }), ccShop: JSON.stringify({ coins }), ccSwapKey: 'a'.repeat(32), ...more });
(async () => {
  const db = new Pool({ connectionString: URL_ }); await db.query('drop table if exists sessions; drop table if exists accounts'); await up();
  const A = browser('1.1.1.1'), B = browser('2.2.2.2'), PW = 'correct horse 9';
  ok((await A('me')).out === 1, 'a guest is told they are not logged in');
  for (const [n, p, w] of [['ab', PW, 'name'], ['a b c', PW, 'name'], ['<b>hey', PW, 'name'], ['hitler', PW, 'badname'], ['admin', PW, 'badname'], ['Ann', 'short', 'short'], ['Ann', 'password123', 'weak'], ['Ann', 'aaaaaaaaaa', 'weak']]) ok((await A('signup', { n, p, data: sv([]) })).why === w, `refuses ${n} with ${p}: ${w}`);
  const a = await A('signup', { n: 'Ann', p: PW, data: sv([skin('s1')], 900) }); ok(a.lease && /^(\w{5}-){3}\w{5}$/.test(a.code), 'sign up gives a lease and a recovery code'); ok(/HttpOnly/.test(A.set) && /SameSite=Strict/.test(A.set), 'the cookie is hidden from scripts and other sites');
  await A('me', {}, { 'x-forwarded-proto': 'https' }); ok(/Secure/.test(A.set), 'and only sent over https');
  ok((await B('signup', { n: 'ANN', p: PW, data: sv([]) })).why === 'taken', 'one account for a name, whatever its capitals');
  const row = (await db.query('select * from accounts')).rows[0], ses = (await db.query('select * from sessions')).rows, all = JSON.stringify([row, ses]); ok(row.pass.startsWith('scrypt$32768$8$3$') && !all.includes(PW) && !all.includes(a.code) && !all.includes(a.code.replace(/-/g, '')) && !all.includes(A.jar().slice(3)), 'the database holds no password, code or login token as such');

  ok((await A('save', { lease: a.lease, seq: 1, data: sv([skin('s1'), skin('s2')], 950) })).ok === 1, 'saves'); ok((await A('save', { lease: a.lease, seq: 1, data: sv([]) })).old === 1, 'an older save that comes late is refused');
  for (const [l, d] of [['an unknown name', { ...sv([]), ccAdmin: 'x' }], ['a prototype name', JSON.parse('{"__proto__":"x"}')], ['a price that is too high', sv([skin('q', 1e9)])], ['negative coins', sv([], -5)], ['text that is not a save', { ccInv: 'hello' }], ['a skin without a name', sv([{ id: 'z', v: 3 }])], ['too many skins', sv(Array.from({ length: 5300 }, (_, i) => skin('m' + i)))], ['a number', { ccInv: 5 }]]) ok((await A('save', { lease: a.lease, seq: 5, data: d })).why === 'bad', 'refuses ' + l);
  ok((await A('save', 'x'.repeat(1.5e6))).why === 'big', 'refuses a save that is too large'); ok((await A('save', '{nope')).why === 'bad', 'refuses broken text');
  ok((await A('save', { lease: a.lease, seq: 6, data: sv([skin('s1'), skin('s2'), skin('s1')], 950) })).ok === 1, 'takes a save with one skin twice');
  ok((await A('me', {}, { origin: 'https://evil.example' })).status === 403 && (await A('me', {}, { 'content-type': 'text/plain' })).status === 403, 'other sites are refused'); ok((await B('save', { lease: a.lease, seq: 9, data: sv([]) })).why === 'out', 'nobody saves without being logged in');

  /* two devices */
  const ws = new WebSocket(`ws://localhost:${PORT}/account/live`, { headers: { origin: AT, cookie: A.jar() } }), heard = []; ws.on('message', m => heard.push(JSON.parse(m))); await new Promise(f => ws.on('open', f)); ws.send(JSON.stringify({ lease: a.lease })); await ms(200); ok(heard[0].ok === 1, 'the first device listens');
  ws.on('message', async m => { if (JSON.parse(m).release) { await A('save', { lease: a.lease, seq: 7, data: sv([skin('s1'), skin('s2'), skin('s3')], 990) }); ws.send('freed'); } });
  const b = await B('login', { n: 'ann', p: PW }); ok(b.n === 'Ann' && JSON.parse(b.data.ccInv).l.map(i => i.id).join() === 's1,s2,s3' && JSON.parse(b.data.ccShop).coins === 990, 'the second device gets what the first saved at the last moment, without the double skin'); await ms(100); ok(heard.some(m => m.gone), 'the first is told'); ok((await A('save', { lease: a.lease, seq: 99, data: sv([]) })).why === 'gone', 'and cannot save any more');
  const l2 = new WebSocket(`ws://localhost:${PORT}/account/live`, { headers: { origin: AT, cookie: B.jar() } }); await new Promise(f => l2.on('open', f)); l2.send(JSON.stringify({ lease: b.lease })); await ms(200);
  ok((await A('claim', {})).busy === 1, 'it cannot silently take over from a device that is playing'); const t0 = Date.now(), c = await A('claim', { force: 1 }); ok(c.lease && Date.now() - t0 >= 550, 'taking over works even when the other does not answer'); l2.close();
  const two = await Promise.all([A('claim', { force: 1 }), B('claim', { force: 1 })]), now = (await db.query('select lease from accounts')).rows[0].lease; ok(two[0].lease !== two[1].lease && two.filter(q => q.lease === now).length === 1, 'two devices at the same time: one lease');

  /* a restart of the server */
  const kept = two.find(q => q.lease === now), W = kept === two[0] ? A : B; await W('save', { lease: now, seq: 1, data: sv([skin('s9')], 77) }); await down(); await up(); const me = await W('me', { lease: now }); ok(me.n === 'Ann' && me.same === 1, 'still logged in after a restart'); const back = await W('login', { n: 'Ann', p: PW }); ok(JSON.parse(back.data.ccInv).l[0].id === 's9' && JSON.parse(back.data.ccShop).coins === 77, 'the save is still there'); ok((await W('login', { n: 'Ann', p: PW, lease: back.lease })).same === 1, 'logging in again in the same browser keeps its save');

  /* passwords */
  const X = browser('6.6.6.6'); let last; for (let i = 0; i < 9; i++) last = await X('login', { n: 'Ann', p: 'wrong pass ' + i }); ok(last.why === 'wait', 'eight wrong tries, then a wait'); ok((await X('login', { n: 'Ann', p: PW })).why === 'wait', 'also for the right password'); ok((await browser('7.7.7.7')('login', { n: 'Ann', p: PW })).n === 'Ann', 'someone else is not locked out');
  const time = async n => { const t = performance.now(); await browser('8.8.8.' + n.length)('login', { n, p: 'nothing like it' }); return performance.now() - t; }, t1 = await time('Ann'), t2 = await time('Nobody99'); ok(t2 > t1 * .5 && t2 < t1 * 2, `an unknown name takes as long as a wrong password (${t1 | 0} and ${t2 | 0} ms)`);
  ok((await W('password', { p: 'no', q: 'another good 1' })).why === 'wrong' && (await W('password', { p: PW, q: 'another good 1' })).ok === 1, 'changing the password needs the old one'); ok((await W('me', { lease: '' })).n === 'Ann' && (await (W === A ? B : A)('me')).out === 1, 'and logs out the other devices');
  const R = browser('9.9.9.9'); ok((await R('reset', { n: 'Ann', code: 'AAAAA-BBBBB-CCCCC-DDDDD', q: 'brand new 22' })).why === 'code', 'a wrong recovery code does nothing'); const re = await R('reset', { n: 'ann', code: a.code.toLowerCase().replace(/-/g, ' '), q: 'brand new 22' }); ok(re.code && re.code !== a.code, 'the right one sets a new password and gives a new code');
  ok((await W('me')).out === 1, 'every login ended'); ok((await R('reset', { n: 'Ann', code: a.code, q: 'brand new 33' })).why === 'code', 'the old code is used up'); ok((await R('login', { n: 'Ann', p: 'brand new 22' })).n === 'Ann', 'the new password works');
  await R('logout'); ok((await R('me')).out === 1, 'logging out'); await R('login', { n: 'Ann', p: 'brand new 22' }); ok((await R('remove', { p: 'x' })).why === 'wrong' && (await R('remove', { p: 'brand new 22' })).ok === 1 && !(await db.query('select 1 from accounts')).rows.length, 'deleting the account needs the password and leaves nothing');
  ok((await A('constructor')).status === 404 && (await fetch(AT + '/account/me')).status === 405, 'nothing else can be called'); ok(!/horse|brand new|s1|cc=/.test(log), 'nothing private in the log');
  await down();
  /* without a database, or with one that is down, the game still runs */
  await up({ DATABASE_URL: '' }); ok((await A('me')).off === 1 && (await fetch(AT + '/')).status === 200, 'without a database: accounts are off, the game is there'); await down();
  await up({ DATABASE_URL: 'postgres://u:secretword@localhost:1/x' }); ok((await browser('3.3.3.3')('login', { n: 'Ann', p: PW })).why === 'down' && (await fetch(AT + '/healthz')).status === 200, 'with a database that is down: a clear answer, the game is there'); ok(!log.includes('secretword'), 'and its address is not in the log');
  await db.end(); console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e); console.log(log.slice(-600)); process.exit(1); });
