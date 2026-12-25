/* Crate Clash server: hands out the game's files and runs its rooms. In a room, every player's state is passed on to
   the others. Nothing about a room is stored, so a restart only means that everyone's page connects again by itself. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), { WebSocketServer } = require('ws'), swap = require('./swap.js'), poker = require('./poker.js'), accounts = require('./accounts-server.js');

const PORT = process.env.PORT || 3000, MAX_PEOPLE = 14, MAX_WATCH = 8, SLOW = 200, MAX_ROOMS = 200, MAX_BYTES = 8192, TICK = 50, QUIET = 25000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const casino = require('./casino.js'); process.on('SIGTERM', casino.close); /* the shared casino tables */

/* ---------- files: read once, sent compressed ---------- */
const files = new Map(), dir = path.join(__dirname, 'public');
for (const f of fs.readdirSync(dir)) { const type = TYPES[path.extname(f)]; if (!type) continue; const raw = fs.readFileSync(path.join(dir, f)); files.set('/' + f, { type, raw, gz: zlib.gzipSync(raw, { level: 9 }), tag: '"' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"' }); }
files.set('/', files.get('/index.html'));

const server = http.createServer((q, s) => {
  const url = q.url.split('?')[0]; if (url === '/healthz') { s.writeHead(200, { 'content-type': 'text/plain' }); return s.end('ok'); }
  if (url.startsWith('/account/')) return accounts.handle(q, s); /* logging in and saves, see accounts-server.js */
  const f = files.get(url); if (!f || !['GET', 'HEAD'].includes(q.method)) { s.writeHead(f ? 405 : 404, { 'content-type': 'text/plain' }); return s.end('Not found'); }
  const h = { 'content-type': f.type, etag: f.tag, 'cache-control': 'no-cache', vary: 'accept-encoding', 'x-content-type-options': 'nosniff' };
  if (q.headers['if-none-match'] === f.tag) { s.writeHead(304, h); return s.end(); }
  const gz = /\bgzip\b/.test(q.headers['accept-encoding'] || ''); if (gz) h['content-encoding'] = 'gzip'; const body = gz ? f.gz : f.raw; h['content-length'] = body.length; s.writeHead(200, h); s.end(q.method === 'HEAD' ? undefined : body);
});

/* ---------- rooms ---------- */
const rooms = new Map(), sockets = new WebSocketServer({ noServer: true, maxPayload: MAX_BYTES, perMessageDeflate: { threshold: 300, serverMaxWindowBits: 12, serverNoContextTakeover: false, zlibDeflateOptions: { level: 3, memLevel: 6 }, concurrencyLimit: 4 } }), obj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const send = (ws, o) => { if (ws.readyState === 1) ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };

/* who is online, for the friends list (friends-server.js) */
const roomOf = code => rooms.get('clash-' + code.toLowerCase()), sizeOf = code => { const r = roomOf(code); return r && r.open ? r.people.size : r ? [...r.people.values()].filter(p => !watches(p)).length : 0; };
const friends = require('./friends-server.js')(sizeOf, code => live(roomOf(code)), (ws, q, m) => admin.order(ws, adminServer.ipOf(q), m));
const adminServer = require('./admin-server.js'), admin = adminServer(rooms, code => friends.socketOf(code));

/* people who only watch a match say so in the address they connect to, and with `v` in their state until they take a seat (`j`).
   They have places of their own, so they never keep a player out, and get their updates less often to save traffic */
function watches(p) { return p.state ? !!p.state.v && !p.state.j : p.watch; }
/* how someone looks: a number, or two of them as text. See public/body.js */
const look = v => Number.isInteger(v) && v >= 0 && v < 2 ** 45 || typeof v === 'string' && /^\d{1,14}\.\d{1,8}$/.test(v) ? v : 0;
/* what the hub shows about a match: whether it is running, the round, the minigame, and who plays */
function live(r) {
  if (!r || r.open) return 0; const people = [...r.people.values()], h = people.find(p => p.state && obj(p.state.g)); if (!h) return 0; const g = h.state.g, int = (v, b) => Number.isInteger(v) && v >= 0 && v <= b ? v : 0;
  return { ph: String(g.ph).slice(0, 6), rd: int(g.rd, 25), R: int(obj(g.cf) && g.cf.R, 25), mi: int(g.mi, 200), w: people.filter(watches).length, max: MAX_WATCH, P: (Array.isArray(g.P) ? g.P : []).slice(0, 10).filter(obj).map(p => [String(p.n).slice(0, 14), int(p.c, 30), look(p.h), String(p.id).startsWith('bot:') ? 1 : 0]) };
}

server.on('upgrade', (q, sock, head) => {
  const no = (code, why) => { sock.end(`HTTP/1.1 ${code} ${why}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); }; sock.on('error', () => { });
  let u, from = ''; try { u = new URL(q.url, 'http://x'); from = new URL(q.headers.origin).host; } catch { return no(400, 'Bad Request'); }
  if (u.pathname === '/swap') return from === q.headers.host ? swap.upgrade(q, sock, head) : no(403, 'Forbidden'); /* trades and wagers, see swap.js */
  if (u.pathname === '/poker') return from === q.headers.host ? poker.upgrade(q, sock, head) : no(403, 'Forbidden'); /* the poker tables, see poker.js */
  if (u.pathname === '/account/live') return from === q.headers.host ? sockets.handleUpgrade(q, sock, head, ws => accounts.live(ws, q)) : no(403, 'Forbidden');
  if (u.pathname === '/friends') return from === q.headers.host ? sockets.handleUpgrade(q, sock, head, friends.enter) : no(403, 'Forbidden');
  if (u.pathname === '/casino') return from === q.headers.host ? casino.upgrade(q, sock, head) : no(403, 'Forbidden'); /* the shared casino tables, see casino.js */
  const name = (/^\/room\/([a-z0-9][a-z0-9_.-]{0,47})$/.exec(u.pathname) || [])[1], id = u.searchParams.get('id') || '', key = u.searchParams.get('key') || '';
  if (!name || !/^[a-z0-9]{16}$/.test(id) || !/^[a-z0-9]{16}$/.test(key)) return no(400, 'Bad Request');
  if (from !== q.headers.host) return no(403, 'Forbidden'); /* only this site's own page may use the rooms */
  sockets.handleUpgrade(q, sock, head, ws => enter(ws, name, id, key, adminServer.ipOf(q), u.searchParams.get('watch') === '1'));
});

/* the public hub: always there, and never full */
const hub = require('./open-hub.js')('clash-open', send); rooms.set(hub.name, hub);

function enter(ws, name, id, key, ip, watch) {
  ws.on('error', () => { }); if (admin.banned(name, id, ip)) return ws.close(4005, 'removed'); if (name === hub.name) return hub.enter(ws, id, key, ip); let r = rooms.get(name); const old = r && r.people.get(id);
  if (old && old.key !== key) return ws.close(4003, 'taken'); if (r ? !old && [...r.people.values()].filter(p => watches(p) === watch).length >= (watch ? MAX_WATCH : MAX_PEOPLE) : rooms.size >= MAX_ROOMS) return ws.close(4001, 'full');
  if (!r) rooms.set(name, r = { name, people: new Map(), out: new Map(), timer: null, late: new Map(), lateT: null });
  if (old) old.ws.terminate(); flush(r); const me = { ws, key, ip, watch, state: old ? old.state : null, heard: Date.now(), n: 0 }; r.people.set(id, me);
  send(ws, { all: Object.fromEntries([...r.people].filter(([k, p]) => k !== id && p.state).map(([k, p]) => [k, p.state])) });
  ws.on('message', (raw, bin) => {
    if (r.people.get(id) !== me || bin) return; me.heard = Date.now(); const text = raw.toString(); if (text === 'ping') return send(ws, 'pong'); if (++me.n > 400) return ws.close(4004, 'too fast');
    let m; try { m = JSON.parse(text); } catch { return; } if (!obj(m)) return;
    if (r.lateT && watches(me)) { clearTimeout(r.lateT); flushLate(r); } /* someone taking a seat must not miss what was still on its way */
    if (obj(m.f)) { me.state = m.f; r.out.set(id, { f: m.f }); }
    else if (obj(m.p)) {
      if (!me.state) return send(ws, { again: 1 }); const n = { ...me.state }; for (const k of Object.keys(m.p)) if (m.p[k] === null) delete n[k]; else n[k] = m.p[k]; if (Object.keys(n).length > 48) return;
      me.state = n; const o = r.out.get(id); if (o && o.f) o.f = n; else r.out.set(id, { p: { ...(o && o.p), ...m.p } });
    } else return;
    if (!r.timer) r.timer = setTimeout(flush, TICK, r);
  });
  ws.on('close', () => { if (r.people.get(id) === me) leave(r, id); });
}
function leave(r, id) { r.people.delete(id); r.out.set(id, { x: 1 }); flush(r); if (!r.people.size) { clearTimeout(r.timer); clearTimeout(r.lateT); if (rooms.get(r.name) === r) rooms.delete(r.name); } }
function flush(r) {
  clearTimeout(r.timer); r.timer = null; if (!r.out.size) return; let slow = false; for (const p of r.people.values()) if (watches(p)) slow = true;
  if (slow) { for (const [id, o] of r.out) r.late.set(id, join(r.late.get(id), o)); if (!r.lateT) r.lateT = setTimeout(flushLate, SLOW, r); }
  pass(r, r.out, false); r.out.clear();
}
function flushLate(r) { r.lateT = null; pass(r, r.late, true); r.late.clear(); }
/* two updates of one person as one. The newest value of everything wins */
function join(a, b) { if (!a || b.f || b.x) return b; if (a.x) return b; if (!a.f) return { p: { ...a.p, ...b.p } }; const f = { ...a.f }; for (const k in b.p) if (b.p[k] === null) delete f[k]; else f[k] = b.p[k]; return { f }; }
function pass(r, out, watching) {
  const rows = [...out].map(([id, o]) => [id, JSON.stringify(id) + ':' + JSON.stringify(o)]);
  for (const [id, p] of r.people) { if (watches(p) !== watching) continue; if (p.ws.bufferedAmount > 1e6) { p.ws.terminate(); continue; } const them = rows.filter(q => q[0] !== id); if (them.length) send(p.ws, '{"u":{' + them.map(q => q[1]).join() + '}}'); }
}
/* a phone that lost its signal never says goodbye */
setInterval(() => { const t = Date.now(); for (const r of [...rooms.values()]) for (const [id, p] of [...r.people]) { p.n = 0; if (t - p.heard > QUIET) { p.ws.terminate(); if (r.people.get(id) === p) r.open ? r.leave(id) : leave(r, id); } } }, 5000).unref();

server.listen(PORT, '0.0.0.0', () => console.log('Crate Clash is running on port ' + PORT));
process.on('SIGTERM', () => { swap.close(); poker.close(); accounts.close(); for (const ws of sockets.clients) ws.close(1012, 'restarting'); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); });
