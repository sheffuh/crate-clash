/* Crate Clash: skins, rooms, round flow and screens.
   Netcode: everything travels as room *presence* (works for every share level). The host's presence
   holds the match state `g`, its clock `ht` and the bots `b`; each player's holds their own actor `m`. */
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const usd = v => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const chipUsd = v => v < 1000 ? usd(v) : '$' + Math.floor(v).toLocaleString('en-US'); /* thousands without cents, so ten fit beside each other on a phone */
const calm = matchMedia('(prefers-reduced-motion:reduce)');

/* ---------- what each seat opens (skins, crates and prices are in skins.js) ---------- */
const hash = (...a) => { let h = 2166136261; for (const v of a) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } return h >>> 0; };
const memo = new Map();
/* crate of a round. cf.stk: 0 rising (any crate when there is one round only), 1 mixed, 2 and up one crate for the whole match */
function crateOf(rd) {
  const g = G.g, c = g.cf, n = CRATES.length; if (c.stk > 1) return c.stk - 2; if (!c.stk && c.R > 1) return RISING[Math.min(n - 1, Math.floor(rd / (c.R - 1) * (n - .01)))];
  return shuffle([...CRATES.keys()], rng(hash(g.seed, Math.floor(rd / n), 41)))[rd % n];
}
function drop(rd, seat) { const g = G.g, c = crateOf(rd), n = g.P.length, k = [g.seed, rd, seat, c, g.cf.R, n].join(); if (!memo.has(k)) { if (memo.size > 4000) memo.clear(); memo.set(k, roll(rng(hash(g.seed, rd, seat, 77)), c, knifeChance(rd, g.cf.R, n))); } return memo.get(k); }
/* how many knives or pairs of gloves are in a round */
const knivesIn = rd => G.g.P.filter((_, i) => drop(rd, i).k === KNIFE).length;
/* the rare ones of a round in words. A crate has knives or gloves, never both */
const rareText = rd => { const n = knivesIn(rd), g = glovesIn(crateOf(rd)); return n > 1 ? n + (g ? ' pairs of gloves' : ' knives') : g ? 'a pair of gloves' : 'a knife'; };
const potOf = rd => G.g.P.reduce((s, _, i) => s + drop(rd, i).v, 0);
/* what a seat has after the first n rounds: the pots it won, and that plus its bets (bets.js) */
const potsOf = (seat, n = G.g.W.length) => G.g.W.reduce((s, w, rd) => s + (rd < n && w === seat ? potOf(rd) : 0), 0);
const cash = (seat, n) => potsOf(seat, n) + Bets.net(seat, n);
const icons = {};
function icon(s) { if (icons[s]) return icons[s]; const c = document.createElement('canvas'); c.width = 440; c.height = 192; const x = c.getContext('2d'); x.translate(220, 96); x.scale(2, 2); const k = SKINS[s]; drawGun2D(x, k[0], k[2], k[3], k[4], 212, 88); return icons[s] = c; }
const iconURL = s => icon(s).url || (icon(s).url = icon(s).toDataURL());

/* ---------- sound ---------- */
const Snd = (() => {
  let ac, out, on = true, vol = 1; /* vol: the player's volume for effects, set by music.js */ try { on = localStorage.ccMute !== '1'; } catch { }
  const wake = () => { if (!on) return; if (!ac) { try { ac = new (window.AudioContext || webkitAudioContext)(); out = ac.createGain(); out.gain.value = .22 * vol; out.connect(ac.destination); } catch { return; } } if (ac.state === 'suspended') ac.resume().catch(() => { }); };
  const tone = (f, d, ty = 'triangle', v = 1, f2 = f, at = 0) => { if (!on || !ac || ac.state !== 'running') return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = ty; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d); };
  const arp = (n, s, ty) => n.forEach((f, i) => tone(f, .22, ty, .8, f, i * s));
  /* breath: filtered noise. up: breathing in */
  const breath = (d, v, f1, f2) => { if (!on || !ac || ac.state !== 'running') return; const n = Math.ceil(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), q = b.getChannelData(0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; for (let i = 0; i < n; i++) q[i] = Math.random() * 2 - 1; s.buffer = b; f.type = 'bandpass'; f.Q.value = .7; f.frequency.setValueAtTime(f1, t); f.frequency.linearRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(v, t + d * .25); g.gain.linearRampToValueAtTime(.001, t + d); s.connect(f).connect(g).connect(out); s.start(t); };
  return {
    puff: (v = 1, up) => up ? breath(1.1, .5 * v, 900, 2200) : breath(1.2, .8 * v, 1500, 500),
    bubble: (v = 1) => { breath(1.1, .25 * v, 400, 800); for (let i = 0; i < 16; i++) tone(150 + Math.random() * 160, .07, 'sine', .5 * v, 330 + Math.random() * 200, i * .066 + Math.random() * .03); },
    wake, get level() { return vol; }, set level(v) { vol = v; if (out) out.gain.value = .22 * v; }, get on() { return on; }, toggle() { on = !on; try { localStorage.ccMute = on ? '0' : '1'; } catch { } if (on) wake(); return on; },
    tone, tick: () => tone(1500, .03, 'square', .16), jump: () => tone(300, .16, 'triangle', .6, 620), hit: () => tone(210, .28, 'sawtooth', .5, 50), out: () => tone(420, .6, 'triangle', .8, 60), dash: () => tone(180, .2, 'sawtooth', .35, 500), bump: j => tone(140 + j * 9, .16, 'square', .4, 60),
    coin: v => arp(v > 1 ? [880, 1174, 1568] : [880, 1318], .055, 'square'), land: k => arp([392, 523, 659, 784, 1046].slice(0, k + 1), .07), knife: () => arp([523, 784, 1046, 1318, 1568, 2093], .09, 'square'), beep: h => tone(h ? 1046 : 523, h ? .4 : .14, 'square', .5), win: () => arp([523, 659, 784, 1046, 784, 1046, 1318], .1), lose: () => arp([392, 349, 294], .16)
  };
})();
const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch { } };

/* ---------- state ---------- */
const store = (() => { try { return JSON.parse(localStorage.crateClash || '{}'); } catch { return {}; } })();
/* a room holds ten players */
const MAXP = 10, MAXR = 25 /* rounds in the longest match */, colour = (v, d = 0) => Number.isInteger(v) && COLORS[v] ? v : d;
const Me = { n: String(store.n || '').slice(0, 14), c: colour(store.c, Math.random() * COLORS.length | 0), h: Number.isInteger(store.h) || typeof store.h === 'string' ? cleanLook(store.h) : 1 + (Math.random() * 6 | 0) }; /* h: the hat and what is worn, see body.js */
const save = () => { try { localStorage.crateClash = JSON.stringify(Me); } catch { } };
const BOTS = ['Biscuit', 'Wobble', 'Pogo', 'Turnip', 'Zippy', 'Mango', 'Pickle', 'Noodle', 'Bandit', 'Clover'];
const G = { g: null, host: false, off: 0, id: 'solo', room: null, code: '', seat: -1, key: '', S: null, lag: [], lost: 0, hostPeer: '', down: 0, joining: 0, re: 0, watch: false, from: '' };
/* a private-ish id for this tab that survives a reload, so a player who comes back gets their own seat */
const myTok = (() => { let t = ''; try { t = sessionStorage.ccTok || ''; } catch { } if (!t) t = Math.random().toString(36).slice(2, 12); try { sessionStorage.ccTok = t; } catch { } return t; })();
const keepRoom = c => { try { c ? sessionStorage.ccRoom = c : delete sessionStorage.ccRoom; c && G.watch ? sessionStorage.ccWatch = '1' : delete sessionStorage.ccWatch; } catch { } };
/* people who watch: `v` in their presence and no `j`, so the host never seats them */
const MAXW = 8, watchers = () => G.room ? G.room.peers().filter(p => p.presence.v && !p.presence.j).length : 0;
const linked = () => !G.room || !G.re && (!G.room.connected || G.room.connected());
let Lobby = null, netState = 'wait';
/* invite links: this page's address with #room-CODE on the end */
/* net.js sets CRATE_SITE on the separate website, where anyone with the link can join */
const SITE = !!window.CRATE_SITE, PAGE = SITE ? location.origin + location.pathname : 'https://claude.ai/artifact/GtMur4JgCqRwL2Mpxrn1ML', invited = () => (/^#room-([a-z]{4})$/i.exec(location.hash) || [])[1]?.toUpperCase() || '';
const NEEDS = SITE ? 'This browser cannot connect to other players. Try a current version of Chrome, Edge, Firefox or Safari. Playing bots works here.' : 'Online rooms open only for people invited to this page by email. If a friend sent you the link, ask them to invite you, accept it signed in to Claude, then open this page again. Playing bots works for everyone.';
const shut = e => e && ['not_permitted', 'not_granted', 'revoked', 'capability_disabled', 'capability_removed'].includes(e.code);
const now = () => Date.now() + G.off;
const phT = () => (now() - G.g.t0) / 1000;
const isBot = p => p.id.startsWith('bot:');
const myName = () => Me.n.trim() || 'Player';

/* one bit for each minigame */
const ALLGAMES = 2 ** GAMES.length - 1;
function cleanG(q) {
  if (!q || !Array.isArray(q.P) || !q.cf || !Array.isArray(q.W)) return null; const N = (v, d = 0) => Number.isFinite(+v) ? +v : d, I = (v, a, b) => clamp(N(v) | 0, a, b);
  return {
    ep: N(q.ep), n: N(q.n), ph: ['lobby', 'open', 'intro', 'play', 'res', 'final'].includes(q.ph) ? q.ph : 'lobby', rd: I(q.rd, 0, MAXR - 1), seed: N(q.seed) >>> 0, t0: N(q.t0), mi: I(q.mi, 0, GAMES.length - 1), W: q.W.slice(0, MAXR).map(v => I(v, 0, Math.max(0, Math.min(MAXP, q.P.length) - 1))), sc: Array.isArray(q.sc) ? q.sc.slice(0, MAXP).map(v => N(v)) : [], q: Array.isArray(q.q) ? q.q.slice(0, MAXR).map(v => I(v, 0, GAMES.length - 1)) : [], B: Bets.clean(q.B),
    cf: { R: I(q.cf.R, 1, MAXR), stk: I(q.cf.stk, 0, CRATES.length + 1), fill: I(q.cf.fill, 0, MAXP), sk: I(q.cf.sk, 0, 2), pool: I(q.cf.pool, 1, ALLGAMES) }, P: q.P.slice(0, MAXP).map(p => ({ id: String(p.id).slice(0, 60), n: String(p.n).slice(0, 14), c: colour(p.c), h: cleanLook(p.h), u: String(p.u || '').slice(0, 12), by: String(p.by || '').slice(0, 60) }))
  };
}
const freshG = () => ({ ep: 1, n: 1, ph: 'lobby', rd: 0, seed: 1, t0: now(), mi: 0, W: [], sc: [], q: [], B: [], cf: { R: 5, stk: 0, fill: 4, sk: 1, pool: ALLGAMES }, P: [] });
function setPh(ph, o) { Object.assign(G.g, { ph, t0: now(), n: G.g.n + 1 }, o); pub(true); }

/* ---------- network ---------- */
let lastPub = 0;
function pub(force) {
  if (!G.room || !G.g) return; const t = performance.now(), play = G.g.ph === 'play' || G.g.ph === 'intro'; if (!force && t - lastPub < (play ? (G.g.P.length > 6 ? 80 : 60) : 300)) return; lastPub = t; const o = {};
  if (G.host) { o.g = G.g; o.ht = Math.round(now()); o.b = play && G.S ? { k: G.S.key, l: G.S.A.map(a => a.bot ? enc(a) : 0), ...(G.S.def.give ? { x: G.S.def.give(G.S) } : {}) } : null; }
  if (play && G.S && G.S.me) o.m = { k: G.S.key, t: G.S.tick, q: enc(G.S.me) };
  if (Object.keys(o).length) G.room.presence(o).catch(() => { });
}
const r2 = v => Math.round((v || 0) * 100) / 100;
const enc = a => [r2(a.x), r2(a.y), r2(a.z), r2(a.ang), r2(a.vx), r2(a.vy), r2(a.vz), Math.round(a.score * 1000) / 1000, a.done ? 1 : 0, a.th || 0, a.cl || 0];
function dec(a, q) {
  if (!Array.isArray(q) || q === a.raw) return; a.raw = q; const v = q.slice(0, 10).map(x => Number.isFinite(+x) ? +x : 0); a.net = v; a.nt = performance.now();
  a.vx = v[4]; a.vy = v[5]; a.vz = v[6]; a.score = v[7]; if (v[8] && !a.done) a.done = 1; a.th = v[9];
  if (Array.isArray(q[10]) && G.S.taken) for (const i of q[10].slice(0, 20)) if (Number.isInteger(i) && !G.S.taken.has(i)) G.S.taken.set(i, 1);
  if (!a.seen) { a.seen = 1; a.x = v[0]; a.y = v[1]; a.z = v[2]; a.ang = v[3]; }
}
function smooth(a, dt) { if (!a.net) return; const v = a.net, e = Math.min(.25, (performance.now() - a.nt) / 1000), k = Math.min(1, dt * 14), fl = a.done || v[1] < -.1; a.x += (v[0] + v[4] * e - a.x) * k; a.y += (v[1] + (Math.abs(v[5]) > .1 || fl ? v[5] * e : 0) - a.y) * k; a.z += (v[2] + v[6] * e - a.z) * k; let d = v[3] - a.ang; a.ang += Math.atan2(Math.sin(d), Math.cos(d)) * k; a.on = Math.abs(v[5]) < .1; }

function onPeers() {
  if (!G.room) return; const ps = G.room.peers(), me = ps.find(p => p.sameTab); if (me) G.id = me.peer;
  let best = null, bg = null; for (const p of ps) { if (p.sameTab) continue; const q = p.presence && p.presence.g && cleanG(p.presence.g); if (q && !(G.g && q.ep < G.g.ep) && (!best || q.ep > bg.ep || q.ep === bg.ep && p.peer < best.peer)) { best = p; bg = q; } }
  if (best && G.hostPeer === best.peer && best.presence.ht === G.lht && performance.now() - G.lhtAt > 6000) G.lost = G.lost || performance.now(); /* host is listed but frozen */
  else if (best && (!G.host || bg.ep > G.g.ep || bg.ep === G.g.ep && best.peer < G.id)) {
    if (G.host) { G.host = false; G.room.presence({ g: null, b: null, ht: null }).catch(() => { }); lastOpen = ''; if (Lobby) Lobby.presence({ open: null }).catch(() => { }); }
    G.lost = 0; const pr = best.presence; if (G.hostPeer !== best.peer) { G.hostPeer = best.peer; G.lag = []; }
    if (Number.isFinite(pr.ht) && pr.ht !== G.lht) { G.lht = pr.ht; G.lhtAt = performance.now(); G.lag.push(Date.now() - pr.ht); if (G.lag.length > 40) G.lag.shift(); G.off = -Math.min(...G.lag); }
    G.g = bg; if (G.S && pr.b && pr.b.k === G.S.key && Array.isArray(pr.b.l)) pr.b.l.slice(0, MAXP).forEach((q, i) => { const a = G.S.A[i]; if (!a || a.me) return; if (q) { a.bot = true; dec(a, q); } else if (a.bot && !isBot(bg.P[i] || { id: 'bot:' })) a.bot = false; });
    if (G.S && pr.b && pr.b.k === G.S.key && G.S.def.take) G.S.def.take(G.S, pr.b.x); /* things only the host moves, such as a ball */
  } else if (!G.host && G.g && !G.lost) G.lost = performance.now();
  if (G.S) for (const a of G.S.A) if (!a.bot && !a.me) { const p = ps.find(q => q.peer === a.id), m = p && p.presence.m; if (m && m.k === G.S.key) dec(a, m.q); }
  /* a player who went quiet and is moving again takes over from the stand-in bot */
  if (G.host && G.S) for (const a of G.S.A) if (a.quiet && !a.done) { const p = ps.find(q => q.peer === a.id), m = p && p.presence.m; if (m && m.k === G.S.key && m.t !== a.quiet) { a.quiet = 0; a.bot = false; a.raw = null; dec(a, m.q); toast(a.n + ' is back'); } }
}
function attach(r) {
  G.room = r; G.re = 0; G.lhtAt = performance.now(); G.lost = 0; for (const k in gone) delete gone[k];
  r.onPeers(() => { if (G.room === r) onPeers(); }, e => { if (G.room === r) dropped(r, e); });
  r.presence({ n: myName(), c: Me.c, h: Me.h, ...(G.watch ? { v: 1, j: null, u: null } : { u: myTok, j: 1, v: null }) }).catch(() => { });
}
async function enter(code, host, again, watch) {
  if (code.toUpperCase() === window.OPEN_HUB && window.Show) return Show.go(window.OPEN_HUB); if (!Lobby || G.joining || G.room) return; let full = false; const tk = G.joining = {}; say('Connecting to room ' + code + '...');
  try {
    const r = await Lobby.join('clash-' + code.toLowerCase(), { watch }); if (G.joining !== tk) { r.leave().catch(() => { }); return; }
    G.code = code; G.host = false; G.g = null; G.off = 0; G.lag = []; G.hostPeer = ''; G.lht = 0; G.down = 0; G.watch = !!watch; G.eye = -1; attach(r);
    if (host) { G.host = true; G.g = freshG(); keepRoom(code); pub(true); say(''); }
    else {
      /* the host may be changing over right now, so wait longer while other people are in the room */
      for (const t = performance.now(); !G.g && G.room === r && performance.now() - t < (r.peers().some(p => !p.sameTab) ? 12000 : 3500);) { if (window.Show && Show.adopt(r, code)) return; /* the code belongs to a skin lobby */ await new Promise(f => setTimeout(f, 250)); }
      if (G.room === r) { if (G.g) { keepRoom(code); say(''); if (watch) return; await new Promise(f => setTimeout(f, 1500)); if (G.room === r && G.g && !G.host && roomFull()) { leave(); full = true; } } else leave(again ? 'Room ' + code + ' has closed.' : 'Nobody is hosting room ' + code + '. Check the code, or create a room.'); }
    }
  } catch (e) { if (G.joining === tk) { G.room = null; if (e && e.code === 'limit_reached' && !watch) full = true; else say(e && e.code === 'limit_reached' ? 'All ' + MAXW + ' places to watch room ' + code + ' are taken.' : shut(e) ? NEEDS : e && e.code === 'removed' ? 'An admin removed you from this room. Try again in ten minutes.' : 'Could not join the room. Try again in a moment.'); } }
  finally { if (G.joining === tk) G.joining = 0; }
  if (full && !G.room && !G.joining) { toast('Room ' + code + ' is full, so you are watching'); await enter(code, false, false, true); }
}
/* stop watching. Someone who came from the hub goes back there */
function unwatch(m) { const h = G.from; leave(m); if (h && window.Show) { Show.go(h); if (m) toast(m); } }
/* a watcher asks for a seat: at once in the lobby, otherwise when the round ends */
const seatFree = () => { const g = G.g, wait = G.room ? G.room.peers().filter(p => p.presence.j && !g.P.some(q => q.id === p.peer)).length : 0; return g.ph === 'lobby' ? g.P.filter(p => !isBot(p)).length + wait < MAXP : g.ph !== 'final' && g.rd + (g.ph === 'open' ? 0 : 1) < g.cf.R && g.P.filter(p => isBot(p) && !p.u).length > wait; };
function sitDown() { if (!G.watch || !G.g || !seatFree()) return; G.watch = false; G.from = ''; if (G.room.seat) G.room.seat(); keepRoom(G.code); G.room.presence({ v: null, j: 1, u: myTok }).catch(() => { }); if (G.g.ph !== 'lobby' && G.g.ph !== 'open') toast('You get a seat when this round ends'); ui(true); }
/* the platform ended this room under us: keep the match on screen and join again, unless it is final */
async function dropped(r, e) {
  if (!G.g || !Lobby || !e || !['upstream_error', 'limit_reached'].includes(e.code)) return leave('The connection to the room ended.');
  G.re = 1; G.down = performance.now(); G.lost = G.lost || G.down;
  for (const ms of [500, 1500, 3000, 6000, 10000]) {
    await new Promise(f => setTimeout(f, ms)); if (G.room !== r || !Lobby) return;
    try { const q = await Lobby.join('clash-' + G.code.toLowerCase(), { watch: G.watch }); if (G.room !== r) { if (!G.room || G.room !== q) q.leave().catch(() => { }); return; } attach(q); if (G.host) pub(true); return; } catch (x) { if (x && x.code === 'not_permitted') break; }
  }
  if (G.room === r) leave('The connection to the room ended.');
}
function leave(msg) { const r = G.room; keepRoom(''); lastOpen = ''; Object.assign(G, { g: null, room: null, host: false, S: null, seat: -1, code: '', off: 0, key: '', lost: 0, down: 0, joining: 0, re: 0, watch: false, from: '' }); if (r) r.leave().catch(() => { }); if (Lobby) Lobby.presence({ open: null }).catch(() => { }); Gfx.cam.dim = 1; say(msg || ''); ui(true); }
let lastOpen = '';
function advertise() {
  if (!Lobby || !G.host || !G.room || !G.g) return; const o = { code: G.code, n: myName(), k: G.g.P.filter(p => !isBot(p)).length, ph: G.g.ph === 'lobby' ? 0 : 1 }, s = JSON.stringify(o); if (s !== lastOpen) { lastOpen = s; Lobby.presence({ open: o }).catch(() => { }); }
}
async function boot() {
  setTimeout(() => { if (netState === 'wait') { netState = 'slow'; ui(); } }, 8000); addEventListener('hashchange', () => { if (!G.g) { const c = $('code'); if (c && invited()) c.value = invited(); ui(true); } });
  try { Lobby = window.claude && window.claude.use ? await window.claude.use('room') : null; } catch { Lobby = null; }
  netState = Lobby ? 'on' : 'off'; const pend = G.pend; G.pend = ''; if (pend && !G.g) { msg = ''; if (Lobby) enter(pend, false); } if (Lobby) Lobby.onPeers(() => { if (!G.g) ui(); }, () => { Lobby = null; netState = 'off'; ui(true); }); ui(true);
  let c = '', w = false; try { c = sessionStorage.ccRoom || ''; w = sessionStorage.ccWatch === '1'; } catch { } if (Lobby && /^[A-Z]{4}$/.test(c) && !G.g) enter(c, false, true, w); /* reloaded mid-game: go back in */
}

/* ---------- host: seats, phases, results ---------- */
/* no room for me: every seat is a person's, counting people who are waiting for a bot's seat */
const roomFull = () => { const g = G.g; return !g.P.some(p => p.id === G.id || p.u === myTok) && g.P.filter(p => !isBot(p)).length + G.room.peers().filter(p => !p.sameTab && p.presence.j && !g.P.some(q => q.id === p.peer)).length >= MAXP; };
const gone = {}, tokOf = p => p.sameTab ? myTok : String(p.presence.u || '').slice(0, 12), tag = (p, s) => { s.u = tokOf(p) || p.peer.slice(0, 12); s.by = p.by || ''; };
function hostTick() {
  const g = G.g; if (!g) return; const t = performance.now();
  if (G.room) {
    /* offline or just woken up: nobody else can be judged absent until we have heard from them again */
    const nap = t - (G.tickAt || t) > 2000; G.tickAt = t; if (!linked()) G.down = G.down || t;
    if (G.down || nap) { for (const k in gone) delete gone[k]; if (G.S) for (const a of G.S.A) if (a.seen) a.nt = t; if (!linked()) { if (t - G.down > 1200) G.lost = G.lost || t; return; } G.down = 0; G.lost = 0; G.lhtAt = t; G.backAt = t; }
    if (t - (G.backAt || -9e9) < 2000) { pub(); return; } /* let the room settle first */
  }
  if (!G.host) { if (G.room && !G.lost && performance.now() - G.lhtAt > 6000) G.lost = performance.now(); if (G.watch) { if (G.lost && t - G.lost > (G.room.peers().some(p => p.presence.j) ? 45000 : 6000)) unwatch('The match has ended.'); return; } if (G.lost && G.room) { const here = G.room.peers().filter(p => (p.presence.j || p.sameTab) && p.peer !== G.hostPeer).map(p => p.peer), line = [...g.P.map(p => p.id).filter(id => here.includes(id)), ...here.filter(id => !g.P.some(p => p.id === id)).sort()], turn = line.indexOf(G.id); if (turn >= 0 && performance.now() - G.lost > 2500 + turn * 3500) { G.host = true; G.lost = 0; for (const k in gone) delete gone[k]; g.ep++; toast('The host left, so you are hosting now'); pub(true); } } return; }
  const ps = G.room ? G.room.peers().filter(p => p.presence.j || p.sameTab) : [{ peer: 'solo', presence: Me, sameTab: true }], ids = new Set(ps.map(p => p.peer));
  if (G.room && !ps.length) return;
  const dress = (p, seat) => { const q = p.sameTab ? { n: myName(), c: Me.c, h: Me.h } : p.presence; seat.n = String(q.n || 'Player').slice(0, 14); seat.h = cleanLook(q.h); let c = colour(q.c); for (let k = COLORS.length; k-- && g.P.some(o => o !== seat && !isBot(o) && o.c === c);) c = (c + 1) % COLORS.length; seat.c = c; };
  for (const p of g.P) if (!isBot(p)) { if (ids.has(p.id)) gone[p.id] = 0; else { gone[p.id] = gone[p.id] || t; if (t - gone[p.id] > 4000) { p.id = 'bot:' + p.id.slice(0, 8); if (g.ph !== 'lobby') toast(p.n + ' left, a bot took over'); if (G.S) { const a = G.S.A[g.P.indexOf(p)]; if (a) a.bot = true; } } } }
  if (g.ph === 'lobby') {
    g.P = g.P.filter(p => !isBot(p)); for (const p of ps) { let s = g.P.find(q => q.id === p.peer); if (!s && g.P.length < MAXP) { s = { id: p.peer }; g.P.push(s); } if (s) { dress(p, s); tag(p, s); } }
    for (let i = 0; g.P.length < g.cf.fill; i++) { let c = 0; while (c < COLORS.length - 1 && g.P.some(q => q.c === c)) c++; g.P.push({ id: 'bot:' + i, n: BOTS[i], c, h: 1 + (i * 2 + 3) % 6 }); }
  } else if (g.ph !== 'play') {
    /* people coming back get their own seat; only then may newcomers take a seat no person has held */
    const out = ps.filter(p => !g.P.some(q => q.id === p.peer)), sit = (p, s) => { s.id = p.peer; s.n = String((p.sameTab ? myName() : p.presence.n) || 'Player').slice(0, 14); tag(p, s); };
    const left = out.filter(p => { const u = tokOf(p), s = g.P.find(q => u && q.u === u && (isBot(q) || !ids.has(q.id))) || g.P.find(q => isBot(q) && p.by && q.by === p.by); if (s) { sit(p, s); toast(s.n + ' is back'); } return !s; });
    if (g.ph === 'res' || g.ph === 'open') for (const p of left) { const s = g.P.find(q => isBot(q) && !q.u); if (s) sit(p, s); }
  }
  const T0 = phT(), n = g.P.length;
  if (g.ph === 'open' && T0 > landAt(n - 1) + 3) setPh('intro', { mi: g.q[g.rd] });
  else if (g.ph === 'intro') { Bets.collect(); if (T0 > readTime() || T0 > 1 && allReady()) setPh('play'); }
  else if (g.ph === 'play' && G.S) judge(T0 - 3);
  else if (g.ph === 'res' && T0 > 8 + Finish.LEN) g.rd + 1 < g.cf.R ? setPh('open', { rd: g.rd + 1 }) : setPh('final');
  advertise(); pub();
}
const solo = () => !!G.g && !G.room;
/* the rules stay up for READ seconds, or until every person in the match has pressed Ready */
const READ = 18, readTime = () => READ + (Bets.possible() ? 7 : 0) /* longer when someone can bet */, roundKey = () => G.g.seed + '.' + G.g.rd;
const readyList = () => { const k = roundKey(), ps = G.room ? G.room.peers() : []; return G.g.P.filter(p => !isBot(p)).map(p => p.id === G.id ? G.rdy === k : ps.some(q => q.peer === p.id && q.presence.r === k)); };
const allReady = () => { const l = readyList(); return l.length > 0 && l.every(Boolean); };
function ready() { if (!G.g || G.g.ph !== 'intro' || G.seat < 0 || phT() < .5) return; G.rdy = roundKey(); if (G.room) G.room.presence({ r: G.rdy }).catch(() => { }); ui(true); }
/* against bots there is nobody to wait for, so a press moves on from the reveal and the result */
function skip() {
  const g = G.g; if (g && g.ph === 'intro') return ready(); if (!solo()) return; const t = phT(), end = landAt(g.P.length - 1);
  if (g.ph === 'open') { if (t > .3 && t < end) { g.t0 = now() - end * 1000; } else if (t > end + .6) g.t0 -= 9e3; }
  else if (g.ph === 'res') { if (Finish.on()) g.t0 = now() - Finish.span() * 1000; else if (t > Finish.span() + .6) g.t0 -= 2e4; }
}
function judge(t) {
  /* a player whose device has gone quiet is played by a bot for the rest of the round */
  if (t > 3) for (const a of G.S.A) if (!a.bot && !a.me && !a.done && (!a.seen || performance.now() - a.nt > 4000)) { a.bot = true; const p = G.room && G.room.peers().find(q => q.peer === a.id), m = p && p.presence.m; a.quiet = m && m.k === G.S.key && m.t || -1; toast(a.n + ' went quiet, a bot is filling in'); }
  const S = G.S, d = S.def, A = S.A, live = A.filter(a => !a.done); let end = t > d.dur + (d.surv ? 0 : .7) || !!d.end && t > 1 && d.end(S);
  if (d.surv && t > 1) { if (live.length <= 1) end = true; else if (!live.some(a => !a.bot)) { S.dull = S.dull || t; if (t - S.dull > 4) end = true; } }
  if (d.ended && d.ended(S, t) || S.cut) end = true; /* a minigame may finish before its time is up */
  if (!end) { S.endT = 0; return; } S.endT = S.endT || t; if (t - S.endT < .9) return;
  /* once every person is out the round is cut short, and the remaining bots get a skill-weighted finish time */
  const sc = A.map(a => d.surv && !a.done ? (S.dull && live.length > 1 ? Math.round((t + (.3 + a.sk) * a.r() * 14) * 10) / 10 : 999) : Math.round(a.score * 1000) / 1000), rk = ranks(sc, G.g.rd); setPh('res', { sc, W: [...G.g.W, rk[0]] });
}
/* ties go to whoever opened the cheaper skin */
const ranks = (sc, rd) => sc.map((_, i) => i).sort((a, b) => sc[b] - sc[a] || drop(rd, a).v - drop(rd, b).v || a - b);
function startMatch() {
  const g = G.g; if (!G.host || g.P.length < 2) return; const pool = GAMES.map((_, i) => i).filter(i => g.cf.pool >> i & 1); let q = []; while (q.length < g.cf.R) { const s = shuffle([...pool], Math.random); if (s.length > 1 && s[0] === q[q.length - 1]) s.push(s.shift()); q.push(...s); }
  setPh('open', { seed: Math.random() * 4294967296 >>> 0, rd: 0, W: [], sc: [], B: [], q: q.slice(0, g.cf.R) });
}

/* ---------- entering phases ---------- */
function makeRound() {
  const g = G.g, def = GAMES[g.mi], sk = [.2, .5, .85][g.cf.sk], seed = hash(g.seed, g.rd, g.mi, 5), S = { def, seed, key: g.seed + '.' + g.rd, st: 0, tick: 0, top: 120 };
  S.A = g.P.map((p, i) => { const r = rng(hash(seed, i, 9)); return { i, id: p.id, n: p.n, c: p.c, h: p.h, bot: isBot(p), me: p.id === G.id, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ang: 0, score: 0, done: 0, r, sk: clamp(sk + (r() - .5) * .25, .05, 1) }; });
  def.start(S); S.A.forEach((a, i) => def.spawn(a, i, S.A.length)); S.me = S.A.find(a => a.me) || null; G.S = S;
}
function phaseCheck() {
  const g = G.g; if (!g) return; G.seat = g.P.findIndex(p => p.id === G.id);
  /* a seat changed hands while a round is set up */
  if (G.S) { let ch = 0; g.P.forEach((p, i) => { const a = G.S.A[i]; if (a && a.id !== p.id) { ch = 1; a.id = p.id; a.n = p.n; a.bot = isBot(p); a.me = p.id === G.id; a.quiet = 0; a.raw = null; a.seen = 0; } }); if (ch) G.S.me = G.S.A.find(a => a.me) || null; }
  const k = g.ph + g.n + '.' + g.ep; if (k === G.key) return; const was = G.key; G.key = k; Bits.l = [];
  if (g.ph === 'open') { G.S = null; tickN = {}; landed = {}; } if (g.ph === 'intro' || g.ph === 'play' && (!G.S || G.S.key !== g.seed + '.' + g.rd)) makeRound(); if (g.ph === 'play') { cd = 9; clearInput(); }
  if (g.ph === 'final') Snd.win(); if (was) say(''); ui(true);
}

/* ---------- input ---------- */
const K = {}, In = { a: 0, p: 0, tap: null, step: null, joy: null, jx: 0, jz: 0, ptr: new Map() };
function clearInput() { for (const k in K) K[k] = 0; In.a = In.p = 0; In.tap = In.step = In.joy = null; In.jx = In.jz = 0; In.ptr.clear(); }
const DIR = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const playing = () => G.g && G.g.ph === 'play' && G.S;
addEventListener('keydown', e => { Snd.wake(); if (!e.repeat && (e.code === 'Space' || e.code === 'Enter') && G.g && !playing() && !/INPUT|SELECT|BUTTON|SUMMARY/.test(e.target.tagName)) { e.preventDefault(); skip(); return; } if (!playing() || /INPUT|SELECT/.test(e.target.tagName)) return; if (DIR[e.code] || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (e.repeat) return; K[e.code] = 1; KeyNav = true; if (DIR[e.code]) In.step = DIR[e.code]; else { In.p = 1; In.a = 1; } } });
addEventListener('keyup', e => { K[e.code] = 0; if (e.code === 'Space' || e.code === 'Enter') In.a = 0; }); addEventListener('blur', clearInput);
/* a dialog hides the keyup of a key that was down when it opened, so every game lets go of its keys and fingers first, as it does when the window loses focus */
for (const f of ['show', 'showModal']) { const real = HTMLDialogElement.prototype[f]; HTMLDialogElement.prototype[f] = function () { if (!this.open) dispatchEvent(new Event('blur')); return real.call(this); }; }
const pad = $('over');
pad.addEventListener('pointerdown', e => {
  Snd.wake(); if (!playing()) { if (G.g && G.g.ph !== 'intro') skip(); return; } e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch { } const d = G.S.def; KeyNav = false;
  if (d.kind === '2D') { In.p = 1; In.a = 1; In.tap = [e.clientX, e.clientY]; In.ptr.set(e.pointerId, 'a'); }
  else if (d.still || e.pointerType === 'mouse' || e.clientX > innerWidth * .6) { In.p = 1; In.a = 1; In.ptr.set(e.pointerId, 'a'); } else if (!In.joy) { In.joy = [e.clientX, e.clientY]; In.ptr.set(e.pointerId, 'j'); }
});
pad.addEventListener('pointermove', e => { if (In.ptr.get(e.pointerId) !== 'j' || !In.joy) return; let x = (e.clientX - In.joy[0]) / 48, y = (e.clientY - In.joy[1]) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } In.jx = x; In.jz = y; });
for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { const k = In.ptr.get(e.pointerId); In.ptr.delete(e.pointerId); if (k === 'j') { In.joy = null; In.jx = In.jz = 0; } if (k === 'a') In.a = 0; });
pad.addEventListener('contextmenu', e => e.preventDefault());
function myInput() { let x = In.jx, z = In.jz; for (const k in DIR) if (K[k]) { x += DIR[k][0]; z += DIR[k][1]; } const o = { x, z, a: In.a, p: In.p, tap: In.tap, step: In.step }; In.p = 0; In.tap = In.step = null; return o; }

/* ---------- simulation ---------- */
let cd = 9; const IDLE = { x: 0, z: 0 }, H = 1 / 120;
function sim(dt) {
  phaseCheck(); if (!playing()) return; const S = G.S, t = phT() - 3, c = Math.ceil(-t); if (c !== cd && c >= 0 && c < 4) { cd = c; Snd.beep(c === 0); }
  for (const a of S.A) if (!a.me && !(a.bot && G.host)) smooth(a, dt); if (t < 0) { In.p = 0; In.tap = In.step = null; return; }
  const lim = S.def.surv ? t : Math.min(t, S.def.dur); if (lim - S.st > 1.5) S.st = lim - 1.5;
  while (S.st + H <= lim) {
    S.st += H; const ev = S.tick++ & 1;
    for (const a of S.A) {
      const mine = a.me || a.bot && G.host; if (!mine) continue; if (a.done) { if (S.def.kind === '3D' && a.y > -30) { a.vy -= 24 * H; a.y += a.vy * H; } continue; }
      if (ev) a.inp = a.me && !a.bot ? myInput() : S.def.ai(a, S.st, S); const i = a.inp || IDLE; S.def.step(a, i, H, S.st, S); if (a.inp) a.inp = { x: i.x, z: i.z, a: i.a };
    }
  }
}

/* ---------- 3D stage ---------- */
let tickN = {}, landed = {};
const SPIN0 = .9, landAt = i => 4.8 + i * Math.min(.5, 2.5 / Math.max(1, G.g.P.length - 1)), REEL = 34;
const strips = new Map();
function strip(rd, i) { const k = [G.g.seed, rd, i].join(); let s = strips.get(k); if (!s) { if (strips.size > 40) strips.clear(); const r = rng(hash(G.g.seed, rd, i, 31)); s = [...Array(REEL + 6)].map(() => roll(r, crateOf(rd), .035)); s[REEL] = drop(rd, i); strips.set(k, s); } return s; }
/* dark warehouse: concrete floor, steel deck, corrugated wall, racks of crates, work lights */
const STACK = ['#3f4832', '#2b3b4a', '#4a2224', '#34363a', '#544931'];
function set(tm, wide) {
  const D = Gfx.draw; D('box', T(0, -.5, -2, 80, 1, 30), '#26282c'); D('box', T(0, .05, .6, wide * 2 + 3, .5, 6.6), '#3a3e45'); D('box', T(0, -.05, .6, wide * 2 + 3.6, .4, 7.2), '#1b1d21'); for (let x = -Math.floor(wide + 1); x <= wide + 1; x++) D('box', T(x, .302, .6, .025, .01, 6.5), '#24272c'); D('box', T(0, .2, 3.92, wide * 2 + 3.02, .06, .02), '#d98a1f', .5);
  D('box', T(0, 6, -13.5, 80, 13, .4), '#1d2025'); for (let i = -26; i <= 26; i++) D('box', T(i * 1.1, 6, -13.2, .5, 13, .25), '#23272d'); for (let i = -3; i <= 3; i++) { D('box', T(i * 7.4 + 3.7, 5, -11.6, .35, 11, .35), '#30343a'); D('box', T(i * 7.4, 9.4, -9, 2.6, .14, .5), '#dfe9f5', 1); Gfx.glow('beam', Mat.mul(T(i * 7.4, 6.6, -9, 5, -5.6, 2.4), T(0, 0, 0)), '#8fa8c8', .05); }
  for (let i = -6; i <= 6; i++) { const nk = 1 + (i * 53 % 4 + 4) % 4, c = STACK[(i * 3 + 30) % 5]; for (let k = 0; k < nk; k++) crateFar(i * 3.1 + (k & 1) * .2, k * 1.7, -8.5 - (i & 1) * 1.5, k & 1 ? STACK[(i * 3 + 31) % 5] : c, 1.8); }
}
const seatX = (i, n) => (i - (n - 1) / 2) * 2.55;
/* where seat i of n stands: one row, or a front row and a raised back row when the screen is narrow or half covered by a menu */
const tallView = () => Gfx.w / Gfx.h < .95, rows2 = (n, home) => n > 5 && (home || tallView()), RISE = 2.7;
function spot(i, n, two) { const f = Math.ceil(n / 2); return !two ? [seatX(i, n), 0, 0] : i < f ? [seatX(i, f), 0, 0] : [seatX(i - f, n - f), RISE, -2.7]; }
const spanOf = (n, two) => two ? Math.ceil(n / 2) : n;
function riser(n) { const w = Math.ceil(n / 2) * 2.55 + .6; Gfx.draw('box', T(0, RISE / 2 + .1, -2.8, w, RISE + .3, 2.4), '#2f333a'); Gfx.draw('box', T(0, RISE + .2, -1.58, w, .08, .04), '#d98a1f', .5); }
function stand(p, x, y, z, tm, pose) { Gfx.draw('cyl', T(x, y + .75, z - .1, 1.7, 1, 1.7), COLORS[p.c][1]); Gfx.draw('cyl', T(x, y + 1.22, z - .1, 1.8, .12, 1.8), CREAM); drawChar(x, y + 1.28, z - .1, pose.turn || 0, p.c, p.h, tm, pose); }
function stageCam(n, home) { const W = Gfx.w, Hh = Gfx.h, tall = W / Hh < .95; Object.assign(Gfx.cam, { eye: [0, 4.4, 17], at: [0, 3.1, 0], need: n * 1.28 + .5, base: .62, top: '#0d1016', bot: '#2a2f38', rays: 0, ox: 0, oy: tall ? -.3 : -.12 }); if (home) { if (tall) Object.assign(Gfx.cam, { oy: home === 1 ? .82 : .62, need: Math.max(3.4, n * 1.34) }); else Object.assign(Gfx.cam, { ox: .36, oy: 0, need: Math.max(4, home === 2 ? n * 1.28 * 1.45 : 4), base: .56 }); } }

const over = $('over'), cx = over.getContext('2d'); let DPR = 1;
function label(a, x, y, z, me, size = 14, room = 0) { const p = Gfx.project(x, y, z); if (p[2] < 0) return; const c = me ? UI.go : INK, w = room && Gfx.project(x + room, y, z)[0] - p[0]; w ? fitTxt(cx, a.n, p[0], p[1], me ? 16 : size, w, c, 1) : txt(cx, a.n, p[0], p[1], me ? 16 : size, c, 1); if (me) { cx.fillStyle = UI.go; cx.strokeStyle = UI.dark; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(p[0] - 7, p[1] + 12); cx.lineTo(p[0] + 7, p[1] + 12); cx.lineTo(p[0], p[1] + 20); cx.closePath(); cx.stroke(); cx.fill(); } }

function drawOpen(tm) {
  const g = G.g, n = g.P.length, t = phT(), W = Gfx.w, cr = CRATES[crateOf(g.rd)], all = t > landAt(n - 1); Gfx.cam.dim = t < landAt(n - 1) ? lerp(1, .74, clamp(t, 0, 1)) : lerp(.74, 1, clamp(t - landAt(n - 1), 0, 1));
  const two = rows2(n), m = spanOf(n, two); stageCam(m); if (two) Gfx.cam.oy -= .1; Gfx.setCam(); set(tm, m * 1.28); if (two) riser(n);
  const hp = Gfx.project(0, two ? 3.25 + RISE : 3.25, two ? -2.7 : 0)[1], sp = Gfx.project(seatX(1, m), 2, 0)[0] - Gfx.project(seatX(0, m), 2, 0)[0], w = Math.min(sp * .92, 168), top = topPx + 74, bot = hp - 8, R = two ? 2 : 1, hr = (bot - top - 34 - (R - 1) * 66) / R, h = Math.max(w * .8, Math.min(hr, w * 2.7)), cy0 = Math.max(top + h / 2, bot - 34 - h / 2 - (R - 1) * (h + 66)); let pot = 0;
  g.P.forEach((p, i) => {
    const [x, Y, Z] = spot(i, n, two), row = two && i >= m ? 0 : R - 1, cy = cy0 + row * (h + 66), la = landAt(i), d = drop(g.rd, i), dn = t > la, op = clamp((t - la) * 1.5, 0, 1), col = RAR[d.k][1]; stand(p, x, Y, Z, tm + i, { cheer: dn && d.k >= 3 && t < la + 2.5 ? 1 : 0, sad: dn && !d.k }); crate(x, Y + .3, Z + (Y ? 1.1 : 2.1), cr[2], op, dn ? 0 : clamp(t - .4, 0, 1), tm, .92, col, cr);
    if (dn) { pot += d.v; const s = SKINS[d.s], e = 1 - Math.pow(1 - clamp((op - .3) / .7, 0, 1), 3); if (e > .02) drawGun3D(s[0], s[2], s[3], x, Y + .9 + e * .95, Z + (Y ? 1.5 : 2.5), .62 * e, Math.sin(tm * 1.6 + i) * .7, .1, .22); Gfx.glow('beam', T(x, Y + 1.9, Z + (Y ? 1.1 : 2.1), 1.7, 2.8 * e, 1.2), col, .05 + .035 * d.k); if (!landed[i]) { landed[i] = 1; Snd.land(d.k); if (d.k >= 2) Bits.burst(x, Y + 2, Z + 2.2, 20 + d.k * 18, [col, '#ffffff', SUN], 8); if (d.k === KNIFE) Snd.knife(); if (d.k === KNIFE || i === G.seat && d.k >= 3) buzz(150); } }
    /* reel */
    const px = Gfx.project(x, 2, 0)[0], u = clamp((t - SPIN0) / (la - SPIN0), 0, 1), ez = 1 - Math.pow(1 - u, 4), j = (rng(hash(g.seed, g.rd, i, 3))() - .5) * .6, pos = ez * (REEL + j) - (dn ? j * clamp((t - la) * 3, 0, 1) : 0), ch = w * .78, L = strip(g.rd, i), y0 = cy - h / 2;
    if (i === Math.max(0, G.seat)) { const f = Math.floor(pos + .5); if (f !== tickN[i]) { tickN[i] = f; if (!dn) Snd.tick(); } }
    drawReel(px, y0, w, h, cy, ch, L, pos, dn ? REEL : -1);
    fitTxt(cx, p.n, px, y0 - 17, 16, w, i === G.seat ? CORAL : INK, 1); if (dn) { fitTxt(cx, usd(d.v), px, y0 + h + 21, 22, w, INK, 1); if (w > 74) { const by = cy + ch * .5; fitTxt(cx, SKINS[d.s][1], px, Math.min(y0 + h - 12, by + 14), 14, w - 12, '#fff'); if (h > w * 1.7) fitTxt(cx, w < 110 ? rareOf(SKINS[d.s]) : WEAR[d.w][0] + ' ' + rareOf(SKINS[d.s]).toLowerCase(), px, by + 32, 13, w - 12, RAR[d.k][1]); } }
  });
  Gfx.cam.dim > .9 || 0; txt(cx, t < SPIN0 ? cr[0] + ' crate' : 'Pot ' + usd(pot), W / 2, topPx + 14, Math.min(34, W * .075), INK, 1);
  /* a knife or gloves were pulled: hold a banner over the stage */
  const kt = Math.min(...g.P.map((_, i) => drop(g.rd, i).k === KNIFE && t > landAt(i) ? t - landAt(i) : 99)); if (kt < 99) { const z = Math.min(64, W * .11) * (1 + .6 * Math.pow(clamp(1 - kt * 3, 0, 1), 2)); txt(cx, knivesIn(g.rd) > 1 && all ? rareText(g.rd) + ' in the pot!' : glovesIn(crateOf(g.rd)) ? 'Gloves in the pot!' : 'Knife in the pot!', W / 2, Gfx.h * .93 - z * .3, z, RAR[KNIFE][1], UI.dark); }
}
function drawRes(tm) {
  if (Finish.on()) return Finish.draw(tm); /* the winner's finisher comes first, then the skins and the results */
  const g = G.g, n = g.P.length, w = g.W[g.rd] || 0, t = phT() - Finish.span(); Gfx.cam.dim = 1; const two = rows2(n), m = spanOf(n, two), [wx, wY, wZ] = spot(w, n, two); stageCam(m); Gfx.cam.oy -= tallView() ? (two ? .2 : .05) : .3; Gfx.setCam(); set(tm, m * 1.28); if (two) riser(n); if (t < 4 && Math.random() < .3) Bits.burst(wx + Math.random() * 4 - 2, wY + 5, wZ, 3, [SUN, CORAL, '#fff', COLORS[g.P[w].c][1]], 5);
  g.P.forEach((p, i) => {
    const [x, Y, Z] = spot(i, n, two); stand(p, x, Y, Z, tm, i === w ? { cheer: 1 } : { sad: 1 });
    const d = drop(g.rd, i), s = SKINS[d.s], u = clamp((t - .5 - i * Math.min(.16, .9 / n)) / .8, 0, 1), e = u * u * (3 - 2 * u), a = i / n * TAU + tm * 1.1, tx = wx + Math.cos(a) * 1.55, tz = wZ + Math.sin(a) * 1.1 + .4; drawGun3D(s[0], s[2], s[3], lerp(x, tx, e), lerp(Y + 2, wY + 2.6 + Math.sin(tm * 2 + i) * .15, e) + Math.sin(e * Math.PI) * 2, lerp(Z + 2.5, tz, e), .5, a, .1, .22);
  }); Gfx.glow('beam', T(wx, wY + 4.4, wZ - .1, 2.6, 7, 2.6), SUN, .3);
}
function drawFinal(tm) {
  const g = G.g, o = standings(), n = o.length; Gfx.cam.dim = 1; const big = n > 6; stageCam(big ? (n - 3) * .86 : n > 5 ? 6 : n > 3 ? 5 : 3, 2); Gfx.setCam(); set(tm, 6); if (Math.random() < .16) Bits.burst(Math.random() * 10 - 5, 7, 0, 4, [SUN, CORAL, '#fff', TEAL], 4);
  o.forEach((q, r) => { const p = g.P[q.i], low = big && r > 2, X = low ? (r - 3 - (n - 4) / 2) * 2.1 : [0, -2.2, 2.2, -4.4, 4.4, 6.5][r] - (n === 6 ? 1.05 : 0), hh = low ? .3 : [2.4, 1.7, 1.1, .5, .5, .5][r] + (big ? 2.3 : 0), Z = low ? 1.6 : big ? -1.2 : 0; /* more than six: the rest line up in front of the podium */ Gfx.draw('rbox', T(X, .2 + hh / 2, Z, 2, hh, 2), [SUN, '#cfd6dc', '#e39a5b'][r] || CREAM); drawChar(X, .2 + hh, Z, 0, p.c, p.h, tm + r, r < 1 ? { cheer: 1 } : r > 2 ? { sad: 1 } : {}, 1); label(p, X, hh + 2.7, Z, q.i === G.seat, 14, 2); });
}
const standings = () => G.g.P.map((_, i) => ({ i, v: cash(i) })).sort((a, b) => b.v - a.v || a.i - b.i);
function drawHome(tm) {
  Gfx.cam.dim = 1; const L = G.g ? G.g.P : [{ id: G.id, n: myName(), c: Me.c, h: Me.h }], n = L.length || 1, two = rows2(n, 1), m = spanOf(n, two); stageCam(m, G.g ? 2 : 1); if (two) { Gfx.cam.at = [0, 4.2, 0]; Gfx.cam.oy -= tallView() ? .16 : 0; } Gfx.setCam(); set(tm, Math.max(3, m * 1.28)); if (two) riser(n);
  L.forEach((p, i) => { const [x, Y, Z] = spot(i, n, two); stand(p, x, Y, Z, tm + i, { turn: Math.sin(tm * .8 + i) * .35 }); if (n > 1) label(p, x, Y + 3.75, Z, p.id === G.id, 14, 2.4); });
  if (n === 1) { const op = .5 + .5 * Math.sin(tm * 1.1), k = Math.floor((tm * 1.1 + Math.PI / 2) / TAU), s = SKINS[(k * 23 + 19) % SKINS.length], c = CRATES[(k + 7) % CRATES.length], c2 = CRATES[6], c3 = CRATES[4]; crate(2.7, .3, 1.2, c[2], clamp(op * 1.4 - .3, 0, 1), 0, tm, 1, RAR[s[6]][1], c); crate(-2.7, .3, 1, c2[2], 0, 0, tm, 1.15, '', c2); crate(-2.6, 1.38, 1, c3[2], 0, 0, tm, 1.1, '', c3); if (op > .25) { const e = clamp((op - .25) * 2, 0, 1); drawGun3D(s[0], s[2], s[3], 2.7, 1.3 + e * 1.6, 1.4, .8 * e, tm * 1.3, .1, .25); Gfx.glow('beam', T(2.7, 2.6, 1.2, 2.2, 3.6, 1.6), SUN, .12 * e); } }
}

/* ---------- play view ---------- */
/* minigames that show one player's view. A watcher picks whose */
const FOLLOW = ['safe', 'odd', 'draw', 'break', 'three', 'street'];
function drawPlay(tm) {
  const S = G.S; S.eye = S.me ? null : S.A[G.eye] || null; const d = S.def, intro = G.g.ph === 'intro', t = intro ? -3 : phT() - 3, tv = intro ? 0 : d.surv ? Math.max(0, t) : clamp(t, 0, d.dur), W = Gfx.w, Hh = Gfx.h; S.top = topPx + 8;
  if (d.kind === '3D') {
    d.draw(tv, S); Gfx.setCam();
    const many = S.A.length > 6; for (const a of S.A) { if (a.y < -20) continue; if (Body.read(a.h).skin && a.y > -.5) Gfx.draw('ring', T(a.x, Math.max(.05, a.y + .05), a.z, 1.15, .5, 1.15), COLORS[a.c][1], .3); /* the player's colour, when the skin does not show it */ const run = Math.min(1, Math.hypot(a.vx, a.vz) / 5); d.actor ? d.actor(a, tm, S) : drawChar(a.x, a.y, a.z, a.ang, a.c, a.h, tm + a.i, { id: a, run: a.on || Math.abs(a.y) < .05 ? run : 0, air: a.y > .15 || a.y < -.3, roll: a.stun > 0 ? a.stun * 5 : 0 }, .92); if (!a.done && !a.me && !(many && W < 560)) label(a, a.x, a.y + 2.35, a.z, 0, many ? 11 : 14); }
    if (S.me && !S.me.done) label(S.me, S.me.x, S.me.y + 2.35, S.me.z, 1); /* yours goes on top */
    if (d.over && t >= 0 && !intro) d.over(cx, tv, S, W, Hh);
  } else if (intro) fillBG(cx, W, Hh, '#0d1218', '#26384a'); /* the first question stays hidden while the rules are up */
  else d.draw2(cx, tv, S, W, Hh);
  if (intro) return;
  if (t < 0) txt(cx, Math.ceil(-t), W / 2, Hh * .45, 130 * (1 + (Math.ceil(-t) + t) * -.25), SUN, INK); else if (t < .7) txt(cx, 'Go!', W / 2, Hh * .45, 120, SUN, INK);
  if (S.me && S.me.done && d.surv && G.g.ph === 'play') txt(cx, 'You are out', W / 2, Hh - 40, 28, CORAL, 1); if (!S.me && !G.watch) txt(cx, FOLLOW.includes(d.id) ? 'Watching ' + (S.eye || S.A[0]).n : 'Spectating', W / 2, d.id === 'quiz' ? S.top + 8 : Hh - 15, 16, INK, 1);
  if (touch && S.me && !S.me.done && d.kind === '3D') { const j = In.joy || [84, Hh - 96]; if (!d.still) { cx.globalAlpha = In.joy ? .75 : .45; disc(cx, j[0], j[1], 52, INK); disc(cx, j[0] + In.jx * 34, j[1] + In.jz * 34, 25, CREAM); } cx.globalAlpha = .75; const bx = W - 72, by = Hh - 88, wait = (d.id === 'bump' || d.wait) && S.me.cd > 0; disc(cx, bx, by, 48, INK); disc(cx, bx, by, 42, wait ? '#8b7a92' : CORAL); txt(cx, d.act, bx, by, 20, '#fff'); cx.globalAlpha = 1; }
}
let touch = matchMedia('(pointer:coarse)').matches; addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; }, true);

/* ---------- screens ---------- */
let msg = '', topPx = 64, uiSig = '';
function say(m) { msg = m; const e = $('msg'); if (e) e.textContent = m; }
let toastT = 0; function toast(m) { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 3200); }
const face = p => `<i class="face" style="--c:${COLORS[p.c][1]}"></i>`;
const opts = (id, list, cur, dis) => `<div class="seg" role="group" aria-label="${id}">${list.map(([v, l]) => `<button data-set="${id}" data-v="${v}" aria-pressed="${v === cur}" ${dis ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
const rooms = () => { const s = new Map(); if (Lobby) for (const p of Lobby.peers()) { const o = p.presence && p.presence.open; if (o && !p.sameTab && /^[A-Z]{4}$/.test(o.code)) s.set(o.code, { code: o.code, n: String(o.n || 'Someone').slice(0, 14), k: clamp(o.k | 0, 0, MAXP), ph: o.ph ? 1 : 0 }); } return [...s.values()].slice(0, 6); };
function homeHTML() {
  const rs = rooms(); return `<h1>Crate Clash</h1><p class="lead">Everyone opens a crate. One minigame decides who keeps the lot. Richest player at the end wins.</p>
  <label for="nick">Your name</label><input id="nick" maxlength="14" autocomplete="off" placeholder="Player" value="${esc(Me.n)}">
  <div class="row2"><div><span class="lb">Your character</span><button class="custom" data-do="look">Customize</button></div>
  <div><span class="lb">Hat</span><div class="hat"><button data-hat="-1" aria-label="Previous hat">&#8249;</button><b>${HATS[Body.read(Me.h).hat]}</b><button data-hat="1" aria-label="Next hat">&#8250;</button></div></div></div>
  <div class="acts"><button class="big" data-do="create" ${netState === 'on' ? '' : 'disabled'}>Create a room</button><button class="big alt" data-do="solo">Play vs bots</button></div>
  <button class="golobby" data-show="go">${SITE ? 'Enter the hub' : 'Central hub'}${window.Friends && Friends.crowd ? ` <small>${Friends.crowd.toLocaleString('en-US')} inside</small>` : ''}</button>${SITE ? '<button class="goprivate" data-show="private">Private hub with a code</button>' : ''}
  <p id="msg" role="status">${esc(msg || (netState === 'wait' ? 'Connecting to online rooms...' : netState === 'slow' ? 'Still connecting. ' + NEEDS : netState === 'off' ? NEEDS : invited() ? 'You are invited to room ' + invited() + '. Pick a name, then press Join.' : ''))}</p>
  ${window.Friends ? Friends.home() : ''}
  <label for="code">Join a friend's room</label><form id="joinf"><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" value="${invited()}" placeholder="4-letter code" aria-label="Room code"><button>Join</button><button type="button" data-do="watch">Watch</button></form>
  ${rs.length ? `<span class="lb">Open rooms</span><ul class="rooms">${rs.map(r => `<li><span><b>${esc(r.n)}</b> ${r.k} of ${MAXP} players${r.ph ? ', in a match' : ''}</span><button data-join="${r.code}">Join ${r.code}</button></li>`).join('')}</ul>` : ''}
  ${typeof Inventory === 'undefined' ? '' : Inventory.home()}
  <p class="fine">All money and skins are pretend.</p>`;
}
function lobbyHTML() {
  const g = G.g, c = g.cf, d = !G.host, hum = g.P.filter(p => !isBot(p)).length; return `<h2>${G.room ? `Room <span class="code">${esc(G.code)}</span>` : 'Play vs bots'}</h2>
  ${G.room ? `<p class="lead">${hum} of ${MAXP} players here so far${watchers() ? `, ${watchers()} watching` : ''}.</p><button class="copy" data-do="copy">Copy invite link</button><details class="how" ${howOpen ? 'open' : ''} id="how"><summary>How friends get in</summary>${SITE ? `<p>Send them the invite link. They open it, pick a name and press Join. No account is needed.</p><p>Or they open this page and type ${esc(G.code)}. Keep your game open while they join.</p>` : `<p>1. The page's owner opens Share, picks Invite people by email and adds each friend. A public link alone lets people play bots, not join rooms.</p><p>2. Each friend accepts while signed in to a Claude account.</p><p>3. They open your invite link, or this page, and enter ${esc(G.code)}.</p>`}</details>` : ''}
  ${window.Friends ? Friends.lobby() : ''}
  <ul class="seats${g.P.length > 6 ? ' many' : ''}">${g.P.map(p => `<li>${face(p)}<b>${esc(p.n)}</b>${p.id === G.id ? '<em>you</em>' : isBot(p) ? '<em>bot</em>' : ''}</li>`).join('')}</ul>
  <div class="row2"><div><span class="lb">Rounds</span>${opts('R', [[1, '1'], [3, '3'], [5, '5'], [7, '7'], [10, '10'], [15, '15'], [20, '20'], [25, '25']], c.R, d)}</div><div><span class="lb">Bot skill</span>${opts('sk', [[0, 'Easy'], [1, 'Fair'], [2, 'Hard']], c.sk, d)}</div></div>
  <span class="lb">Crates</span>${opts('stk', [[0, 'Rising'], [1, 'Mixed'], ...CRATES.map((q, i) => [i + 2, q[0]])], c.stk, d)}<p class="fine">Knives and gloves are worth about $165, enough to bring anyone back into the match. They get likelier every round. ${CRATES.filter((_, i) => glovesIn(i)).map(q => q[0]).join(', ').replace(/, ([^,]*)$/, ' and $1')} have gloves in place of knives.</p>
  <span class="lb">Fill with bots to</span>${opts('fill', [[0, 'None'], [2, '2'], [4, '4'], [6, '6'], [8, '8'], [10, '10']], c.fill, d)}
  <details ${poolOpen ? 'open' : ''} id="pool"><summary>Minigames (${GAMES.filter((_, i) => c.pool >> i & 1).length} of ${GAMES.length})</summary><div class="pool">${GAMES.map((m, i) => `<button data-pool="${i}" aria-pressed="${!!(c.pool >> i & 1)}" ${d ? 'disabled' : ''}>${m.name}<small>${m.kind}</small></button>`).join('')}</div></details>
  <div class="acts">${G.host ? `<button class="big" data-do="start" ${g.P.length < 2 ? 'disabled' : ''}>Start match</button>` : G.watch ? `<button class="big" data-do="sit" ${seatFree() ? '' : 'disabled'}>${seatFree() ? 'Take a seat' : 'All seats taken'}</button>` : '<p class="lead">Waiting for the host to start.</p>'}<button class="big alt" data-do="leave">Leave</button></div><p id="msg" role="status">${esc(msg)}</p>`;
}
let poolOpen = false, howOpen = false;
/* what winning this round would do for you */
function chase() { const g = G.g, me = G.seat; if (me < 0) return ''; const best = Math.max(...g.P.map((_, i) => i === me ? 0 : cash(i))); return best > 0 && cash(me) <= best && cash(me) + potOf(g.rd) > best ? '<p class="fine">Win this one and you take the lead.</p>' : ''; }
function introHTML() {
  const g = G.g, m = GAMES[g.mi], r = rulesOf(m), k = knivesIn(g.rd), done = G.rdy === roundKey();
  return `<div>${Bets.showing() ? Bets.html() : `<span class="kind">${m.kind} minigame</span><h2>${m.name}</h2><dl class="rules"><dt>What to do</dt><dd>${r.do}</dd>${r.win ? `<dt>How to win</dt><dd>${r.win}</dd>` : ''}<dt>Controls</dt><dd class="ctl">${r.keys}</dd></dl>`}</div>
  <div><p class="pot">Winner takes <b>${usd(potOf(g.rd))}</b></p>${k ? `<p class="knife">There ${k > 1 ? 'are' : 'is'} ${rareText(g.rd)} in this pot.</p>` : ''}${chase()}<div class="bar"><i id="ibar"></i></div>${G.seat < 0 ? '' : `<div class="go2">${Bets.button()}<button class="big rdy" data-do="ready" ${done ? 'disabled' : ''}>${solo() ? 'Start' : done ? 'Waiting for others' : 'Ready'}</button></div>`}<p class="fine" id="rdn"></p></div>`;
}
function resHTML() {
  const g = G.g, w = g.W[g.rd], m = GAMES[g.mi], pot = potOf(g.rd), rk = ranks(g.sc, g.rd), tie = rk.length > 1 && g.sc[rk[0]] === g.sc[rk[1]], st = standings();
  return `<h2>${w === G.seat ? 'You take' : esc(g.P[w].n) + ' takes'} ${usd(pot)}</h2>${Bets.mine()}${knivesIn(g.rd) ? `<p class="knife">${w === G.seat ? 'You' : esc(g.P[w].n)} won ${rareText(g.rd)}.</p>` : ''}${tie ? '<p class="tie">Tied, so the cheaper skin wins.</p>' : ''}<ol class="rank${rk.length > 6 ? ' many' : ''}">${rk.map(i => `<li class="${i === w ? 'w' : ''}">${face(g.P[i])}<b>${esc(g.P[i].n)}</b><span>${g.sc[i] === 999 ? 'Survived' : m.fmt(g.sc[i])}</span><strong>${usd(st.find(s => s.i === i).v)}</strong></li>`).join('')}</ol>${Bets.others()}`;
}
function finalHTML() {
  const g = G.g, st = standings(), w = st[0]; return `<h2>${w.i === G.seat ? 'You win the match' : esc(g.P[w.i].n) + ' wins the match'}</h2><ol class="fin">${st.map(s => { const it = []; g.W.forEach((x, rd) => { if (x === s.i) g.P.forEach((_, i) => it.push(drop(rd, i))); }); it.sort((a, b) => b.v - a.v); return `<li>${face(g.P[s.i])}<b>${esc(g.P[s.i].n)}</b><strong>${usd(s.v)}</strong><div class="inv">${it.slice(0, 8).map(d => `<span style="--c:${RAR[d.k][1]}" title="${SKINS[d.s][1]} ${usd(d.v)}"><img alt="${SKINS[d.s][1]}" src="${iconURL(d.s)}"></span>`).join('')}${it.length > 8 ? `<small>+${it.length - 8}</small>` : ''}${Bets.total(s.i)}</div></li>`; }).join('')}</ol>
  <div class="acts">${G.host ? '<button class="big" data-do="again">Back to lobby</button>' : '<p class="lead">Waiting for the host.</p>'}<button class="big alt" data-do="leave">Leave</button></div>`;
}
/* the row under the round and the clock: who is watching, and a watcher's own buttons */
function watchHTML() {
  const g = G.g, w = watchers(), S = G.S; if (!G.watch) return Bets.reminder() + (w ? `<span>${w} watching</span>` : ''); const view = S && !S.me && g.ph === 'play' && FOLLOW.includes(S.def.id);
  return `<span>${view && (S.eye || S.def.id !== 'break') ? 'Watching ' + esc((S.eye || S.A[0]).n) : w > 1 ? 'Watching with ' + (w - 1) + (w > 2 ? ' others' : ' other') : 'Watching'}</span>${view ? '<button data-do="next">Next player</button>' : ''}${seatFree() ? '<button data-do="sit">Take a seat</button>' : ''}`;
}
function ui(force) {
  const g = G.g, ph = g ? g.ph : 'home', sig = JSON.stringify([ph, g && ph !== 'play' && [g.n, g.P, ph === 'lobby' && g.cf], G.host, G.seat, G.watch, g && watchers(), netState, !g && rooms(), !g && [Me.c, Me.h], G.code, window.Friends && Friends.sig(), Finish.on()]);
  const typing = !force && !g && /^(code|nick)$/.test((document.activeElement || {}).id) && document.body.dataset.ph === 'home'; /* a redraw would close a phone's keyboard */
  if (force || sig !== uiSig && !typing) {
    uiSig = sig; document.body.dataset.ph = ph; const p = $('panel'), act = document.activeElement, id = act && p.contains(act) && (act.id || act.dataset.set && `[data-set="${act.dataset.set}"][data-v="${act.dataset.v}"]` || act.dataset.pool && `[data-pool="${act.dataset.pool}"]` || act.dataset.hat && `[data-hat="${act.dataset.hat}"]`), code = $('code') && $('code').value, top = p.scrollTop, sel = act && act.id === 'nick' && act.selectionStart;
    p.hidden = ph === 'open' || ph === 'play' || Finish.on(); p.innerHTML = { home: homeHTML, lobby: lobbyHTML, intro: introHTML, res: resHTML, final: finalHTML }[ph]?.() || ''; p.scrollTop = top; if (code && $('code')) $('code').value = code; if (id) { const e = id[0] === '[' ? p.querySelector(id) : $(id); if (e) { e.focus(); if (sel !== false && e.id === 'nick') e.setSelectionRange(sel, sel); } }
  }
  if (ph === 'intro') { Bets.sync(); $('ibar').style.width = clamp(100 - phT() / readTime() * 100, 0, 100) + '%'; const q = readyList(), l = solo() ? '' : q.filter(Boolean).length + ' of ' + q.length + ' ready'; if ($('rdn').textContent !== l) $('rdn').textContent = l; }
  const hud = g && ph !== 'lobby' && ph !== 'final'; $('hud').hidden = !hud; $('quit').hidden = !hud;
  if (hud) { const S = G.S, live = ph === 'play' && S, t = live ? phT() - 3 : 0; $('rnd').textContent = live ? `${S.def.name}, ${g.rd + 1} of ${g.cf.R}` : `Round ${g.rd + 1} of ${g.cf.R}`; $('clock').textContent = live ? (S.def.surv ? Math.max(0, t).toFixed(0) + 's' : Math.max(0, Math.ceil((S.def.clock || S.def.dur) - Math.max(0, t))) + 's') : '';
    const h = g.P.map((p, i) => { const a = live && S.A[i]; return `<li class="${a && a.done ? 'out' : ''} ${i === G.seat ? 'me' : ''}" style="--c:${COLORS[p.c][1]}">${face(p)}<b>${esc(p.n)}</b><span>${live ? (S.def.surv ? (a.done ? 'Out' : 'In') : S.def.fmt(a.score).replace(/ .*/, '')) : chipUsd(cash(i, ph === 'res' && phT() < Finish.span() + 1.6 ? g.rd : undefined))}</span></li>`; }).join(''); $('chips').className = g.P.length > 6 ? 'many' : ''; if ($('chips').innerHTML !== h && $('chips').sig !== h) { $('chips').sig = h; $('chips').innerHTML = h; } topPx = $('hud').getBoundingClientRect().bottom + 8; document.body.style.setProperty('--top', topPx + 4 + 'px'); }
    const bar = hud ? watchHTML() : ''; if ($('watch').sig !== bar) { const f = $('watch').contains(document.activeElement) && document.activeElement.dataset.do; $('watch').sig = bar; $('watch').innerHTML = bar; $('watch').hidden = !bar; if (f) { const b = $('watch').querySelector(`[data-do="${f}"]`); if (b) b.focus(); } }
  const wt = linked() ? 'The host dropped out. Finding a new one...' : 'Connection lost. Reconnecting...'; if ($('wait').textContent !== wt) $('wait').textContent = wt;
  $('wait').hidden = !(G.lost && performance.now() - G.lost > 1200);
}
document.addEventListener('click', e => {
  Snd.wake(); const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.do === 'look') Menu.show('look'); else if (d.hat) { const hat = Body.read(Me.h).hat; Me.h = Body.wear(Me.h, Body.worn(Me.h) - hat + (hat + +d.hat + 7) % 7); save(); me2room(); ui(true); }
  else if (d.join) enter(d.join, false); else if (d.set && G.host) { G.g.cf[d.set] = +d.v; hostTick(); pub(true); ui(); }
  else if (d.pool && G.host) { const v = G.g.cf.pool ^ 1 << +d.pool; if (v) { G.g.cf.pool = v; pub(true); ui(true); } else toast('Keep at least one minigame on'); }
  else if (d.do === 'create') { let c = ''; while (c.length < 4) c += 'BCDFGHJKLMNPQRSTVWXZ'[Math.random() * 20 | 0]; b.disabled = true; enter(c, true).then(() => ui(true)); }
  else if (d.do === 'solo') { G.pend = ''; if (G.room || G.joining) leave(); G.id = 'solo'; G.host = true; G.g = freshG(); hostTick(); } else if (d.do === 'copy') { const u = PAGE + '#room-' + G.code, no = () => { say('Copy this link: ' + u); }; try { navigator.clipboard.writeText('Join my Crate Clash room ' + G.code + ': ' + u).then(() => toast('Invite link copied'), no); } catch { no(); } } else if (d.do === 'start') startMatch(); else if (d.do === 'ready') ready(); else if (d.do === 'again') setPh('lobby', { W: [], rd: 0 }); else if (d.do === 'leave') unwatch(); else if (d.do === 'sit') sitDown(); else if (d.do === 'next') { if (G.S) G.eye = (Math.max(0, G.eye) + 1) % G.S.A.length; b.blur(); ui(); }
  else if (d.do === 'watch') { const c = $('code').value.trim(); if (c.length !== 4) say('Type the room code first, then press Watch.'); else if (netState === 'on') enter(c, false, false, true); else say(NEEDS); }
  else if (b.id === 'mute') muteUI(Snd.toggle()); else if (b.id === 'quit') { if (G.watch) unwatch(); else if (b.dataset.sure) { delete b.dataset.sure; b.textContent = 'Leave'; unwatch(); } else { b.dataset.sure = 1; b.textContent = 'Really leave?'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Leave'; }, 2500); } }
  if (b.id === 'quit' || b.id === 'mute') b.blur();
});
const muteUI = on => { $('mute').textContent = on ? 'Sound on' : 'Sound off'; $('mute').setAttribute('aria-pressed', on); };
const me2room = () => { if (G.room) G.room.presence({ n: myName(), c: Me.c, h: Me.h }).catch(() => { }); };
document.addEventListener('input', e => { if (e.target.id === 'nick') { Me.n = e.target.value.slice(0, 14); save(); } if (e.target.id === 'code') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
document.addEventListener('submit', e => { e.preventDefault(); const c = $('code').value.trim(); if (c.length !== 4) say('Room codes are four letters.'); else if (netState === 'on') enter(c, false); else if (netState === 'off') say(NEEDS); else { G.pend = c; say('Still connecting. You will join room ' + c + ' as soon as it is ready.'); } });
document.addEventListener('toggle', e => { if (e.target.id === 'pool') poolOpen = e.target.open; if (e.target.id === 'how') howOpen = e.target.open; }, true);

/* ---------- loop ---------- */
{ const burst = Bits.burst; Bits.burst = function (...a) { if (!calm.matches) burst.apply(this, a); }; }
let warm = 0; /* skin pictures are drawn ahead of time, one by one, so reels don't stutter */
let last = performance.now(), slow = .016, quick = 0, bad = 0, drops = 0, scale = 1, uiT = 0;
function size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2); DPR = d; Gfx.resize(w, h, d * scale); over.width = Math.round(w * d); over.height = Math.round(h * d); }
function render(ms) {
  const tm = calm.matches && !G.g ? 1 : ms / 1000, ph = G.g ? G.g.ph : 'home'; cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, Gfx.w, Gfx.h);
  if (ph === 'home' || ph === 'lobby') drawHome(tm); else if (ph === 'open') drawOpen(tm); else if (ph === 'res') drawRes(tm); else if (ph === 'final') drawFinal(tm); else if (G.S) drawPlay(tm);
  Bits.draw(); if (G.S && (ph === 'intro' || ph === 'play') && G.S.def.kind === '2D') return; Gfx.flush(tm);
}
function step() { const t = performance.now(), dt = Math.min(1.5, (t - last) / 1000); last = t; sim(dt); hostTick(); phaseCheck(); if (!G.host) pub(); Bits.step(Math.min(dt, .05)); return dt; }
function frame(ms) {
  requestAnimationFrame(frame); const dt = step(); try { if (ms - uiT > 90) { uiT = ms; ui(); if (warm < SKINS.length && Armory.ready) icon(warm++); } render(ms); } catch (e) { console.error(e); }
  if (dt > .4 || document.hidden) { slow = .016; quick = 0; return; } /* a gap from switching tabs is not a slow frame */
  /* keep it smooth: first a simpler look (LEVELS in gfx.js), then fewer pixels. When there is time to spare the other way round, but not back and forth for ever */
  /* keep it smooth. When frames stay slow: first a simpler look (LEVELS in gfx.js), then fewer pixels. With time to spare the other way round, after a longer wait each time it had to go down.
     A level the player chose stays as it is */
  slow = lerp(slow, dt, .03); quick = slow < .0185 ? quick + dt : 0; if (Gfx.qualityPick !== 'auto') { if (scale < 1) { scale = 1; size(); render(ms); } return; }
  if (ms < 4000) return; bad = slow > .024 ? bad + dt : 0; const other = () => { slow = .016; quick = bad = 0; size(); render(ms); };
  if (bad > 1.5 && Gfx.shift(-1)) { drops++; other(); } else if (bad > 1.5 && slow > .034 && scale > .55) { scale *= .85; drops++; other(); }
  else if (quick > 8 * 4 ** Math.max(0, drops - 1)) { quick = 0; if (scale < 1) { scale = Math.min(1, scale / .85); other(); } else if (Gfx.shift(1)) other(); }
}
setInterval(() => { if (performance.now() - last > 400 && !(document.hidden && solo())) step(); }, 250);
/* a match against bots waits for you while the tab is in the background */
let hidAt = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) { hidAt = Date.now(); clearInput(); } else if (hidAt) { if (solo()) G.g.t0 += Date.now() - hidAt; hidAt = 0; last = performance.now(); } });
if (!Gfx.init($('gl'))) { $('panel').innerHTML = '<h1>Crate Clash</h1><p>This browser cannot show 3D graphics (WebGL 2). Try a current version of Chrome, Edge, Firefox or Safari.</p>'; }
else { addEventListener('resize', size); size(); muteUI(Snd.on); boot(); ui(true); requestAnimationFrame(frame); }
