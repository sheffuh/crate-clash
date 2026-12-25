/* Crate Clash admin: what someone with the admin password may do. The password is only in the server's ADMIN_PASSWORD
   setting, never in these files; without it nobody is an admin. Signing in gives that browser a key made from the password,
   so changing the password signs everyone out. Every order is checked here, and players only obey orders the server passes on. */
'use strict';
const crypto = require('crypto');
const PASS = process.env.ADMIN_PASSWORD || '', WINDOW = 15 * 60000, PER_IP = 5, ALL = 60, BAN = 10 * 60000, MAX_COINS = 1e6, MAX_ITEMS = 10;
const mac = (k, s) => crypto.createHmac('sha256', k).update(s).digest(), KEY = PASS && mac(PASS, 'crate-clash-admin').toString('hex');
const same = (a, b) => { const k = crypto.randomBytes(32); return crypto.timingSafeEqual(mac(k, a), mac(k, b)); }, obj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const ipOf = q => String(q.headers['x-forwarded-for'] || '').split(',')[0].trim().slice(0, 60) || q.socket.remoteAddress || '';

/* rooms: server.js's rooms. userSocket(code): an open friends connection of the player with that friend code */
module.exports = (rooms, userSocket) => {
  const admins = new WeakSet(), bans = new Map(); let wrong = []; const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify({ adm: o })); };
  const roomOf = code => typeof code === 'string' && /^[A-Z]{4}$/.test(code) ? rooms.get('clash-' + code.toLowerCase()) : null;
  function sign(ws, ip, m) {
    const t = Date.now(); wrong = wrong.filter(w => t - w.t < WINDOW); if (typeof m.key === 'string') { if (KEY && same(m.key, KEY)) { admins.add(ws); return send(ws, { ok: 1 }); } return send(ws, { ok: 0, old: 1 }); } /* a key is far too long to guess */
    if (wrong.length >= ALL || wrong.filter(w => w.ip === ip).length >= PER_IP) return send(ws, { ok: 0, wait: 1 });
    if (PASS && same(String(m.pass).slice(0, 200), PASS)) { admins.add(ws); return send(ws, { ok: 1, key: KEY }); } wrong.push({ t, ip }); send(ws, { ok: 0 });
  }
  function order(ws, ip, m) {
    if (!obj(m)) return; if ('pass' in m || 'key' in m) return sign(ws, ip, m); if (!admins.has(ws)) return send(ws, { ok: 0, old: 1 });
    const r = roomOf(m.room), p = r && r.people.get(m.id), done = (y, why = '') => send(ws, { did: m.do, y: y ? 1 : 0, why });
    if (m.do === 'gift') {
      const to = p ? p.ws : typeof m.to === 'string' ? userSocket(m.to) : null, c = Number.isInteger(m.c) ? Math.max(0, Math.min(MAX_COINS, m.c)) : 0, l = (Array.isArray(m.l) ? m.l : []).filter(q => obj(q) && typeof q.key === 'string' && q.key.length <= 60).slice(0, MAX_ITEMS).map(q => ({ key: q.key, w: Number.isInteger(q.w) ? Math.max(0, Math.min(3, q.w)) : 3 }));
      if (!to || to.readyState !== 1) return done(0, 'gone'); if (!c && !l.length) return done(0); send(to, { gift: { c, l } }); return done(1);
    }
    if (m.do === 'kick') {
      if (!p) return done(0, 'gone'); const until = Date.now() + BAN; bans.set(r.name + ' ' + m.id, until);
      /* also keep them from coming back by reloading, unless someone else here shares their connection */
      if (p.ip && p.ip !== ip && ![...r.people.values()].some(o => o !== p && o.ip === p.ip)) bans.set(r.name + ' ' + p.ip, until);
      send(p.ws, { out: 1 }); p.ws.close(4005, 'removed'); return done(1);
    }
    if (m.do === 'start' || m.do === 'skip') { if (!r || !r.people.size) return done(0, 'gone'); for (const o of r.people.values()) send(o.ws, { act: m.do }); return done(1); } /* the host's page carries it out */
  }
  const banned = (name, id, ip) => { const t = Date.now(); for (const [k, u] of bans) if (u < t) bans.delete(k); return bans.has(name + ' ' + id) || bans.has(name + ' ' + ip); };
  return { order, banned };
};
module.exports.ipOf = ipOf;
