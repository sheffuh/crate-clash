/* Crate Clash accounts: a username and a password that bring your skins, coins and items to any browser.
   They live in a PostgreSQL database, because the web server's own disk is wiped by every restart. Its address is only in the
   DATABASE_URL setting. Without that setting accounts are off, and the game keeps everything in the browser as it always did.

   What an account holds is one save: the texts the game keeps in the browser under the names in SAVES. One browser at a time may
   write it, the one with the current lease:
     claim   a browser takes over. The one that had the lease is asked to save what it has first (release), and after that its saves are
             refused (gone). So two devices never both play with the same skins
     save    carries the lease and a number that goes up with each save. An older one that arrives late is refused
   public/account-store.js is the other end.

   Passwords are kept only as slow salted hashes, and login tokens and recovery codes as hashes. None of them, nor a save, is ever logged. */
'use strict';
const crypto = require('crypto'), zlib = require('zlib'), { promisify } = require('util'), cleanName = require('./names.js'), { ipOf } = require('./admin-server.js');
const scrypt = promisify(crypto.scrypt), gzip = promisify(zlib.gzip), gunzip = promisify(zlib.gunzip);

const DAY = 86400e3, SESSION = 180 * DAY, SMALL = 4096, BIG = 1.3e6, MAX_BIG = 8, MAX_HASHES = 12, WAIT = +process.env.ACCOUNT_WAIT || 4000, TRIES = +process.env.ACCOUNT_TRIES || 1; /* TRIES: tests make many accounts from one address */
const COST = { N: 32768, r: 8, p: 3 }, MEM = 64 * 1024 * 1024; /* 32 MB for each hash, one at a time */
const COMMON = new Set(['password', 'password1', 'password12', 'password123', 'passw0rd', '12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', '88888888', 'qwertyui', 'qwertyuiop', 'qwerty123', 'qwerty12', '1q2w3e4r', '1qaz2wsx', 'abc12345', 'abcd1234', 'asdfghjkl', 'iloveyou', 'sunshine', 'princess', 'football', 'baseball', 'basketball', 'superman', 'pokemon1', 'minecraft', 'fortnite', 'letmein1', 'welcome1', 'crateclash', 'trustno1', 'whatever', 'starwars', 'computer', 'dragon123']);
const obj = v => !!v && typeof v === 'object' && !Array.isArray(v), sha = v => crypto.createHash('sha256').update(v).digest('hex'), token = () => crypto.randomBytes(32).toString('base64url');

/* ---------- what may be in a save ---------- */
const json = f => s => { let v; try { v = JSON.parse(s); } catch { return null; } return f(v) ? s : null; }, like = re => s => re.test(s) ? s : null, plain = json(obj);
function inventory(s) {
  let o; try { o = JSON.parse(s); } catch { return null; } if (!obj(o) || !Array.isArray(o.l) || o.l.length > 5200) return null;
  const h = o.h === undefined ? [] : o.h; if (!Array.isArray(h) || h.length > 60 || !h.every(q => obj(q) && typeof q.d === 'string' && q.d.length <= 32 && Array.isArray(q.out) && q.out.length <= 60)) return null;
  const fine = i => obj(i) && typeof i.id === 'string' && !!i.id && i.id.length <= 64 && typeof i.key === 'string' && /^[^/]{1,24}\/.{1,39}$/.test(i.key) && Number.isFinite(i.v) && i.v >= 0 && i.v <= 1e6 && Object.keys(i).length <= 24;
  if (!o.l.every(fine) || !h.every(q => q.out.every(fine))) return null;
  /* one skin, one place: a second copy with the same id is dropped */
  const seen = new Set(h.flatMap(q => q.out.map(i => i.id))), l = o.l.filter(i => !seen.has(i.id) && seen.add(i.id)); return l.length === o.l.length ? s : JSON.stringify({ ...o, l });
}
const shop = json(o => obj(o) && (o.coins === undefined || Number.isFinite(o.coins) && o.coins >= 0 && o.coins <= 1e12));
/* name -> [longest text, check]. The check returns the text to keep, or null when it cannot be right */
const SAVES = {
  ccInv: [1.2e6, inventory], ccShop: [2e4, shop], ccDaily: [500, plain], ccCasino: [4e4, plain], ccPoker: [4e4, plain], ccSwapKey: [32, like(/^[0-9a-f]{32}$/)],
  ccUse: [4000, plain], ccStand: [4e4, json(v => v === null || Array.isArray(v))], ccFriends: [4e4, json(o => obj(o) && /^[a-z0-9]{32}$/.test(o.s))], ccHide: [4e4, json(Array.isArray)],
  crateClash: [2000, plain], ccLap: [20, like(/^\d+(\.\d+)?$/)], ccSky: [20, like(/^\d+(\.\d+)?$/)], ccCross: [400, plain]
};
function check(data) {
  if (!obj(data)) return null; const out = {};
  for (const k of Object.keys(data)) { const rule = Object.prototype.hasOwnProperty.call(SAVES, k) && SAVES[k], v = data[k]; if (!rule || typeof v !== 'string' || v.length > rule[0]) return null; const t = rule[1](v); if (t === null) return null; out[k] = t; }
  return out.ccInv || !Object.keys(data).includes('ccInv') ? out : null;
}

/* ---------- passwords ---------- */
let hashing = Promise.resolve(), waiting = 0;
/* one at a time, so that logins cannot take the processor or the memory away from the game */
function slow(pass, salt, c = COST) { if (waiting >= MAX_HASHES) throw new No('busy', 503); waiting++; const p = hashing.then(() => scrypt(pass.normalize('NFKC'), salt, 32, { ...c, maxmem: MEM })); hashing = p.catch(() => { }); return p.finally(() => { waiting--; }); }
async function lock(pass) { const salt = crypto.randomBytes(16); return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64'), (await slow(pass, salt)).toString('base64')].join('$'); }
const NOBODY = ['scrypt', COST.N, COST.r, COST.p, crypto.randomBytes(16).toString('base64'), crypto.randomBytes(32).toString('base64')].join('$'); /* an unknown name takes as long as a wrong password */
async function fits(pass, kept) { const [, N, r, p, salt, want] = kept.split('$'), got = await slow(pass, Buffer.from(salt, 'base64'), { N: +N, r: +r, p: +p }); return crypto.timingSafeEqual(got, Buffer.from(want, 'base64')); }
const ABC = 'BCDFGHJKLMNPQRSTVWXZ23456789', newCode = () => Array.from({ length: 20 }, () => ABC[crypto.randomInt(ABC.length)]).join('').replace(/(.{5})(?=.)/g, '$1-'), codeHash = c => sha('recovery:' + String(c).toUpperCase().replace(/[^A-Z0-9]/g, ''));

class No extends Error { constructor(why, status = 400) { super(why); this.why = why; this.status = status; } }

/* ---------- limits: how often something happened lately, kept in memory only ---------- */
const lately = new Map();
function limit(key, max, ms) { const t = Date.now(), q = lately.get(key); if (!q || q.end < t) { lately.set(key, { n: 1, end: t + ms }); return; } if (q.n >= max * TRIES) throw new No('wait', 429); q.n++; }
setInterval(() => { const t = Date.now(); for (const [k, q] of lately) if (q.end < t) lately.delete(k); }, 60000).unref();
/* every try counts before the password is looked at, so many at once do not get around it */
function guard(ip, key) { const M = 15 * 60000; limit('in all', 200, M); limit('in ' + ip, 30, M); limit(`in ${ip} ${key}`, 8, M); limit('in name ' + key, 30, M); }
const forgive = (ip, key) => { for (const k of [`in ${ip} ${key}`, 'in name ' + key, 'in ' + ip]) { const q = lately.get(k); if (q && q.n) q.n--; } };

/* ---------- the database ---------- */
const URL_ = process.env.DATABASE_URL || '', on = !!URL_; let pool = null, made = null;
const TABLES = `create table if not exists accounts (id bigint generated always as identity primary key, name text not null, key text not null unique, pass text not null, code text not null,
    lease text not null, seq bigint not null default 0, data bytea not null, made timestamptz not null default now(), saved timestamptz not null default now());
  create table if not exists sessions (hash text primary key, account bigint not null references accounts on delete cascade, ends timestamptz not null);
  create index if not exists sessions_account on sessions (account)`;
if (on) {
  const { Pool } = require('pg'); /* idle connections close, so that a free database can go to sleep. The certificate is always checked. No named statements or session settings: the address may be a shared pooler's */
  pool = new Pool({ connectionString: URL_.replace(/([?&]sslmode=)(require|prefer|verify-ca)\b/, '$1verify-full'), enableChannelBinding: true, max: 4, idleTimeoutMillis: 20000, connectionTimeoutMillis: 10000, query_timeout: 15000, keepAlive: true }); pool.on('error', () => { });
}
let lastSaid = 0; const said = e => { if (Date.now() - lastSaid > 60000) { lastSaid = Date.now(); console.error('Accounts: the database did not answer (' + String(e.code || e.name || 'error').slice(0, 40) + ')'); } }; /* only the kind of error: its text could hold what was sent */
async function db(text, values) {
  try { if (!made) { made = pool.query(TABLES); made.catch(() => { made = null; }); } await made; return (await pool.query(text, values)).rows; }
  catch (e) { if (e.code === '23505') throw e; said(e); throw new No('down', 503); }
}

/* ---------- who is logged in ---------- */
const sessions = new Map(); /* hash of a token -> { id, name, t }, so that a save does not ask the database who it is */
const cookie = q => (/(?:^|;\s*)cc=([\w-]{43})(?:;|$)/.exec(q.headers.cookie || '') || [])[1] || '';
const setCookie = (q, v) => `cc=${v}; Path=/account; HttpOnly; SameSite=Strict; Max-Age=${v ? SESSION / 1000 : 0}${/^https/.test(q.headers['x-forwarded-proto'] || '') ? '; Secure' : ''}`;
async function whoIs(q) {
  const t = cookie(q); if (!t) return null; const h = sha(t), c = sessions.get(h); if (c && Date.now() - c.t < 600000) return c;
  const r = (await db('select a.id, a.name, s.ends from sessions s join accounts a on a.id = s.account where s.hash = $1 and s.ends > now()', [h]))[0]; if (!r) { sessions.delete(h); return null; }
  if (r.ends - Date.now() < SESSION - DAY) await db('update sessions set ends = $2 where hash = $1', [h, new Date(Date.now() + SESSION)]);
  if (sessions.size > 5000) sessions.clear(); const s = { id: r.id, name: r.name, t: Date.now() }; sessions.set(h, s); return s;
}
async function begin(id) { const t = token(); await db('delete from sessions where ends < now()'); await db('insert into sessions (hash, account, ends) values ($1, $2, $3)', [sha(t), id, new Date(Date.now() + SESSION)]); return t; }
async function endAll(id) { await db('delete from sessions where account = $1', [id]); for (const [h, s] of sessions) if (s.id === id) sessions.delete(h); for (const l of [...(lives.get(id) || [])]) { say(l.ws, { out: 1 }); l.ws.close(4000, 'logged out'); } }

/* ---------- open pages of each account, and handing the lease over ---------- */
const lives = new Map(), say = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); }; /* account id -> set of { ws, lease, freed } */
const others = (id, lease) => [...(lives.get(id) || [])].filter(l => l.lease && l.lease !== lease);
const turns = new Map(); /* one claim at a time for each account */
function claim(id) {
  const p = (turns.get(id) || Promise.resolve()).then(async () => {
    const old = others(id, ''); if (old.length) { await Promise.race([Promise.all(old.map(l => new Promise(f => { l.freed = f; say(l.ws, { release: 1 }); }))), new Promise(f => setTimeout(f, WAIT))]); }
    const lease = crypto.randomBytes(12).toString('hex'), r = (await db('update accounts set lease = $2, seq = 0 where id = $1 returning name, data', [id, lease]))[0]; if (!r) throw new No('out', 401);
    for (const l of others(id, lease)) { say(l.ws, { gone: 1 }); l.lease = ''; }
    return { n: r.name, lease, data: JSON.parse(await gunzip(r.data)) };
  }); const quiet = p.catch(() => { }); turns.set(id, quiet); quiet.then(() => { if (turns.get(id) === quiet) turns.delete(id); }); return p;
}
/* a page that is logged in keeps this open, so that it hears at once when another device takes over */
async function live(ws, q) {
  ws.on('error', () => { }); let me = null, alive = true, n = 0; const first = new Promise(f => ws.once('message', f)); ws.on('pong', () => { alive = true; });
  const beat = setInterval(() => { if (!alive) return ws.terminate(); alive = false; n = 0; if (ws.readyState === 1) ws.ping(); }, 25000);
  const late = setTimeout(() => { if (!me) ws.terminate(); }, 20000);
  ws.on('close', () => { clearInterval(beat); clearTimeout(late); if (!me) return; if (me.freed) me.freed(); const l = lives.get(me.id); if (l) { l.delete(me); if (!l.size) lives.delete(me.id); } });
  ws.on('message', raw => { if (++n > 40) return ws.close(4004, 'too fast'); if (me && me.freed && String(raw) === 'freed') me.freed(); });
  try {
    if (!on) return ws.close(4000, 'off'); const s = await whoIs(q); if (!s) { say(ws, { out: 1 }); return ws.close(4000, 'logged out'); }
    let lease = ''; try { lease = String(JSON.parse(String(await first)).lease); } catch { return ws.close(4000, 'bad hello'); }
    const r = (await db('select lease from accounts where id = $1', [s.id]))[0]; if (!r || r.lease !== lease) { say(ws, { gone: 1 }); return ws.close(4000, 'gone'); }
    if (ws.readyState !== 1) return; if (!lives.has(s.id)) lives.set(s.id, new Set()); if (lives.get(s.id).size >= 12) return ws.close(4001, 'full'); me = { id: s.id, ws, lease }; lives.get(s.id).add(me); say(ws, { ok: 1 });
  } catch { ws.close(1011, 'try again'); }
}

/* ---------- requests ---------- */
const keyOf = n => String(n).trim().toLowerCase();
function goodName(v) { const n = String(v == null ? '' : v).trim(); if (!/^[A-Za-z0-9_]{3,14}$/.test(n)) throw new No('name'); if (cleanName(n) !== n || /^(admin|administrator|moderator|crateclash|player)$/i.test(n)) throw new No('badname'); return n; }
function goodPass(p, name) { if (typeof p !== 'string' || p.length < 8 || p.length > 200) throw new No('short'); const l = p.toLowerCase(); if (COMMON.has(l) || l === keyOf(name) || new Set(l).size < 3) throw new No('weak'); return p; }
const anyPass = p => { if (typeof p !== 'string' || !p || p.length > 200) throw new No('wrong', 403); return p; };
const pack = data => { const d = check(data); if (!d) throw new No('bad'); return gzip(JSON.stringify(d)); };
async function mine(q) { const s = await whoIs(q); if (!s) throw new No('out', 401); return s; }
async function prove(q, s, p) { const ip = ipOf(q), key = keyOf(s.name); guard(ip, key); const r = (await db('select pass from accounts where id = $1', [s.id]))[0]; if (!r || !await fits(anyPass(p), r.pass)) throw new No('wrong', 403); forgive(ip, key); }

const ops = {
  /* is anyone logged in here, and is this browser still the one that may save? */
  async me(q, m) { const s = await whoIs(q); if (!s) return { out: 1 }; const r = (await db('select lease from accounts where id = $1', [s.id]))[0]; if (!r) return { out: 1 }; return { n: s.name, same: r.lease === m.lease ? 1 : 0, cookie: cookie(q) }; },
  async signup(q, m) {
    const n = goodName(m.n), p = goodPass(m.p, n), data = await pack(m.data); if ((await db('select 1 from accounts where key = $1', [keyOf(n)])).length) throw new No('taken', 409);
    limit('up ' + ipOf(q), 6, 3600e3); limit('up all', 200, 3600e3); const pass = await lock(p), code = newCode(), lease = crypto.randomBytes(12).toString('hex'); let r;
    try { r = (await db('insert into accounts (name, key, pass, code, lease, data) values ($1, $2, $3, $4, $5, $6) returning id', [n, keyOf(n), pass, codeHash(code), lease, data]))[0]; } catch (e) { if (e.code === '23505') throw new No('taken', 409); throw e; }
    return { n, lease, code, cookie: await begin(r.id) };
  },
  /* logging in takes over from any other device: whoever knows the password wants to play here */
  async login(q, m) {
    const key = keyOf(m.n).slice(0, 40), ip = ipOf(q), p = anyPass(m.p); guard(ip, key); const r = (await db('select id, name, pass, lease from accounts where key = $1', [key]))[0], ok = await fits(p, r ? r.pass : NOBODY); if (!r || !ok) throw new No('wrong', 403); forgive(ip, key);
    const t = await begin(r.id); if (m.lease && m.lease === r.lease) return { n: r.name, lease: r.lease, same: 1, cookie: t }; return { ...await claim(r.id), cookie: t };
  },
  /* carry on in this browser. Unless told to, not while another device is playing */
  async claim(q, m) { const s = await mine(q); limit('claim ' + s.id, 30, 60000); return !m.force && others(s.id, '').length ? { busy: 1 } : claim(s.id); },
  async save(q, m, s) {
    if (typeof m.lease !== 'string' || !Number.isSafeInteger(m.seq) || m.seq < 1) throw new No('bad'); const data = await pack(m.data);
    if ((await db('update accounts set data = $4, seq = $3, saved = now() where id = $1 and lease = $2 and seq < $3 returning id', [s.id, m.lease, m.seq, data])).length) return { ok: 1 };
    const r = (await db('select lease, seq from accounts where id = $1', [s.id]))[0]; if (!r) throw new No('out', 401); if (r.lease !== m.lease) throw new No('gone', 409); return { old: 1, seq: +r.seq };
  },
  async logout(q) { const t = cookie(q); if (t) { sessions.delete(sha(t)); await db('delete from sessions where hash = $1', [sha(t)]); } return { ok: 1, cookie: '' }; },
  /* a new password ends every other login */
  async password(q, m) { const s = await mine(q); goodPass(m.q, s.name); await prove(q, s, m.p); await db('update accounts set pass = $2 where id = $1', [s.id, await lock(m.q)]); await db('delete from sessions where account = $1 and hash <> $2', [s.id, sha(cookie(q))]); for (const [h, o] of sessions) if (o.id === s.id && h !== sha(cookie(q))) sessions.delete(h); return { ok: 1 }; },
  /* forgot it: the recovery code shown at sign up sets a new one, and is replaced */
  async reset(q, m) {
    const key = keyOf(m.n).slice(0, 40), ip = ipOf(q); guard(ip, key); const r = (await db('select id, name, code from accounts where key = $1', [key]))[0], h = codeHash(m.code || ''); if (!r || !crypto.timingSafeEqual(Buffer.from(h), Buffer.from(r.code))) throw new No('code', 403);
    goodPass(m.q, r.name); const code = newCode(), pass = await lock(m.q); if (!(await db('update accounts set pass = $2, code = $3 where id = $1 and code = $4 returning id', [r.id, pass, codeHash(code), h])).length) throw new No('code', 403); forgive(ip, key); await endAll(r.id); return { n: r.name, code };
  },
  async remove(q, m) { const s = await mine(q); await prove(q, s, m.p); await endAll(s.id); await db('delete from accounts where id = $1', [s.id]); return { ok: 1, cookie: '' }; }
};

let bigs = 0;
function body(q, max) {
  return new Promise((yes, no) => {
    const l = []; let n = 0; const stop = e => { clearTimeout(late); no(e); }, late = setTimeout(() => { stop(new No('slow', 408)); q.destroy(); }, 30000); if (+q.headers['content-length'] > max) return stop(new No('big', 413));
    q.on('data', c => { n += c.length; if (n > max) { l.length = 0; q.pause(); return stop(new No('big', 413)); } l.push(c); }); q.on('error', () => stop(new No('bad'))); q.on('aborted', () => stop(new No('bad')));
    q.on('end', () => { clearTimeout(late); try { const m = JSON.parse(Buffer.concat(l)); if (!obj(m)) throw 0; yes(m); } catch { no(new No('bad')); } });
  });
}
/* every request is a POST from this site's own page: another site cannot make a visitor's browser use their account */
async function handle(q, s) {
  const op = q.url.split('?')[0].slice(9); let status = 200, out, big = false;
  try {
    let from = ''; try { from = new URL(q.headers.origin).host; } catch { } if (q.method !== 'POST') throw new No('post', 405); if (from !== q.headers.host || !/^application\/json/.test(q.headers['content-type'] || '')) throw new No('origin', 403);
    if (!Object.prototype.hasOwnProperty.call(ops, op)) throw new No('unknown', 404);
    if (!on) out = { off: 1 };
    else {
      let who; if (op === 'save') { who = await mine(q); limit('save ' + who.id, 60, 60000); } else limit('ask ' + ipOf(q), 120, 60000); /* checked before a large body is read */
      if (op === 'save' || op === 'signup') { if (bigs >= MAX_BIG) throw new No('busy', 503); big = true; bigs++; }
      out = await ops[op](q, await body(q, big ? BIG : SMALL), who);
    }
  } catch (e) { if (!(e instanceof No)) said(e); status = e instanceof No ? e.status : 500; out = { why: e instanceof No ? e.why : 'error' }; } finally { if (big) bigs--; }
  if (s.destroyed) return; const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }; if (out && out.cookie !== undefined) { h['set-cookie'] = setCookie(q, out.cookie); delete out.cookie; } if (status === 413 || status === 408) h.connection = 'close';
  const text = Buffer.from(JSON.stringify(out)), gz = text.length > 1000 && /\bgzip\b/.test(q.headers['accept-encoding'] || ''); if (gz) h['content-encoding'] = 'gzip'; const send = gz ? await gzip(text) : text; h['content-length'] = send.length; s.writeHead(status, h); s.end(send);
}

module.exports = { on, handle, live, check, close: () => { if (pool) setTimeout(() => pool.end().catch(() => { }), 1500).unref(); } };
