/* The chess tables in the game lounge. First the rules and a bot, with no drawing, then the tables themselves.
   Everything is in one block, so nothing here becomes a global name. Seats, moves between players, time limits and draws are in match.js. */
'use strict';
{
/* ---------- rules and bot ----------
   Squares are 0 to 63, a8 first, h1 last. A move is text such as "e2e4", with the new piece on the end of a promotion: "e7e8q". */
const Chess = (() => {
  const START = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR', FILES = 'abcdefgh';
  const name = i => FILES[i & 7] + (8 - (i >> 3)), square = s => FILES.indexOf(s[0]) + (8 - s[1]) * 8;
  const white = p => p >= 'A' && p <= 'Z', side = p => p === '.' ? -1 : white(p) ? 0 : 1; /* 0 white, 1 black */
  const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]], DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]], ALL = [...DIAG, ...LINE];
  /* b board, t side to move, c castling rights still held (KQkq), e square a pawn just skipped or -1, h half moves since a pawn move or capture */
  const start = () => ({ b: [...START], t: 0, c: 'KQkq', e: -1, h: 0, seen: {}, last: null });

  function attacked(b, sq, by) {
    const x = sq & 7, y = sq >> 3, at = (X, Y) => X < 0 || Y < 0 || X > 7 || Y > 7 ? '' : b[Y * 8 + X], own = p => by ? p : p.toUpperCase(), P = own('p'), d = by ? -1 : 1;
    if (at(x - 1, y + d) === P || at(x + 1, y + d) === P) return true;
    for (const [i, j] of KNIGHT) if (at(x + i, y + j) === own('n')) return true;
    for (const [i, j] of ALL) if (at(x + i, y + j) === own('k')) return true;
    for (const [dirs, q] of [[DIAG, own('b')], [LINE, own('r')]]) for (const [i, j] of dirs) for (let X = x + i, Y = y + j, p; p = at(X, Y); X += i, Y += j) if (p !== '.') { if (p === q || p === own('q')) return true; break; }
    return false;
  }
  const inCheck = (s, t = s.t) => attacked(s.b, s.b.indexOf(t ? 'k' : 'K'), 1 - t);

  /* moves as [from, to, new piece or ''], before checking that the king is safe */
  function rough(s, takes) {
    const { b, t } = s, out = [];
    for (let i = 0; i < 64; i++) {
      const p = b[i]; if (side(p) !== t) continue; const x = i & 7, y = i >> 3, k = p.toLowerCase();
      if (k === 'p') {
        const d = t ? 1 : -1, end = t ? 7 : 0, add = to => { if (to >> 3 === end) for (const q of takes ? 'q' : 'qrbn') out.push([i, to, q]); else out.push([i, to, '']); };
        const f = i + d * 8; if (b[f] === '.' && (!takes || f >> 3 === end)) { add(f); if (!takes && y === (t ? 1 : 6) && b[f + d * 8] === '.') out.push([i, f + d * 8, '']); }
        for (const j of [-1, 1]) if (x + j >= 0 && x + j < 8) { const to = f + j; if (side(b[to]) === 1 - t || to === s.e) add(to); }
        continue;
      }
      const far = k === 'b' || k === 'r' || k === 'q';
      for (const [dx, dy] of k === 'n' ? KNIGHT : k === 'b' ? DIAG : k === 'r' ? LINE : ALL) for (let X = x + dx, Y = y + dy; X >= 0 && Y >= 0 && X < 8 && Y < 8; X += dx, Y += dy) { const to = Y * 8 + X, o = side(b[to]); if (o === t) break; if (o >= 0 || !takes) out.push([i, to, '']); if (o >= 0 || !far) break; }
      if (k === 'k' && !takes && i === (t ? 4 : 60) && !attacked(b, i, 1 - t)) {
        if (s.c.includes(t ? 'k' : 'K') && b[i + 1] === '.' && b[i + 2] === '.' && !attacked(b, i + 1, 1 - t)) out.push([i, i + 2, '']);
        if (s.c.includes(t ? 'q' : 'Q') && b[i - 1] === '.' && b[i - 2] === '.' && b[i - 3] === '.' && !attacked(b, i - 1, 1 - t)) out.push([i, i - 2, '']);
      }
    }
    return out;
  }
  const HOME = { 0: 'q', 7: 'k', 56: 'Q', 63: 'K', 4: 'kq', 60: 'KQ' };
  function apply(s, [from, to, up]) {
    const b = [...s.b], p = b[from], k = p.toLowerCase(), hit = b[to] !== '.'; b[from] = '.'; b[to] = up ? (s.t ? up : up.toUpperCase()) : p; let c = s.c, e = -1;
    if (k === 'p') { if (to === s.e) b[to + (s.t ? -8 : 8)] = '.'; if (Math.abs(to - from) === 16) e = (from + to) / 2; }
    if (k === 'k' && Math.abs(to - from) === 2) { const r = to > from ? to + 1 : to - 2, n = (from + to) / 2; b[n] = b[r]; b[r] = '.'; }
    if (c) for (const i of [from, to]) if (HOME[i]) for (const q of HOME[i]) c = c.replace(q, '');
    return { b, t: 1 - s.t, c, e, h: k === 'p' || hit ? 0 : s.h + 1, seen: s.seen, last: [from, to] };
  }
  const safe = (s, m) => { const n = apply(s, m); return !attacked(n.b, n.b.indexOf(s.t ? 'k' : 'K'), 1 - s.t); };
  const moves = s => rough(s).filter(m => safe(s, m));
  const text = m => name(m[0]) + name(m[1]) + m[2];
  /* two positions are the same for the repetition rule only if the same moves are open, so a skipped square counts only when a pawn can take there */
  const place = s => s.b.join('') + s.t + s.c + (s.e >= 0 && moves(s).some(m => m[1] === s.e && s.b[m[0]].toLowerCase() === 'p') ? s.e : '');
  /* plays a move given as text and returns the new position, or null if it is not allowed */
  function play(s, str) { const m = moves(s).find(q => text(q) === str); if (!m) return null; const n = apply(s, m), k = place(n), o = n.h ? s.seen : {}; n.seen = { ...o, [k]: (o[k] || 0) + 1 }; if (s.last === null) n.seen[place(s)] = 1; n.key = k; return n; }
  /* null while the game goes on, else { w: winning side or -1 for a draw, why } */
  function over(s) {
    if (!moves(s).length) return inCheck(s) ? { w: 1 - s.t, why: 'checkmate' } : { w: -1, why: 'stalemate' };
    if (s.h >= 100) return { w: -1, why: 'fifty moves without a capture' }; if (s.key && s.seen[s.key] >= 3) return { w: -1, why: 'the same position three times' };
    const l = []; s.b.forEach((p, i) => { if (!'.kK'.includes(p)) l.push([p.toLowerCase(), (i >> 3) + i & 1]); });
    if (!l.length || l.length === 1 && 'bn'.includes(l[0][0]) || l.every(q => q[0] === 'b' && q[1] === l[0][1])) return { w: -1, why: 'too few pieces left to win' };
    return null;
  }

  /* ---------- bot: looks a few moves ahead within a time limit ---------- */
  const WORTH = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  function score(s) {
    let v = 0, heavy = 0; for (const p of s.b) if ('nbrqNBRQ'.includes(p)) heavy += WORTH[p.toLowerCase()];
    for (let i = 0; i < 64; i++) {
      const p = s.b[i]; if (p === '.') continue; const k = p.toLowerCase(), w = white(p), x = Math.abs((i & 7) - 3.5), up = w ? 7 - (i >> 3) : i >> 3, mid = 7 - x - Math.abs((i >> 3) - 3.5); let q = WORTH[k];
      if (k === 'p') q += up * up * (heavy < 2600 ? 3 : 1.4) + (x < 1 ? up * 5 : 0); else if (k === 'n') q += mid * 9 - 20; else if (k === 'b') q += mid * 5; else if (k === 'r') q += up === 6 ? 20 : 3 - x; else if (k === 'q') q += mid * 2; else q += heavy > 2600 ? (up ? -25 * up : x > 1.6 ? 25 : 0) : mid * 8;
      v += w ? q : -q;
    }
    return s.t ? -v : v;
  }
  let stop = 0, count = 0; const LATE = {}, order = (s, l) => { const g = m => (s.b[m[1]] === '.' ? 0 : 10 * WORTH[s.b[m[1]].toLowerCase()] - WORTH[s.b[m[0]].toLowerCase()] + 1e4) + (m[2] ? 9e3 : 0); return l.map(m => [g(m), m]).sort((a, b) => b[0] - a[0]).map(q => q[1]); };
  function look(s, d, a, b, ply) {
    if (!(++count & 255) && performance.now() > stop) throw LATE; const quiet = d <= 0; if (quiet) { const v = score(s); if (v >= b || d < -5) return v; if (v > a) a = v; } let any = quiet;
    for (const m of order(s, rough(s, quiet))) { const n = apply(s, m); if (attacked(n.b, n.b.indexOf(s.t ? 'k' : 'K'), 1 - s.t)) continue; any = true; const v = -look(n, d - 1, -b, -a, ply + 1); if (v > a) a = v; if (a >= b) return a; }
    return any ? a : inCheck(s) ? ply - 1e5 : 0;
  }
  /* skill 0 easy, 1 normal, 2 hard */
  function bot(s, skill = 1, rand = Math.random) {
    let l = order(s, moves(s)); if (!l.length) return ''; if (skill === 0 && rand() < .22) return text(l[rand() * l.length | 0]);
    const wob = [70, 18, 3][skill]; stop = performance.now() + [40, 90, 220][skill]; let best = l[0];
    try { for (let d = 1; d <= [1, 3, 6][skill]; d++) { const r = []; let top = -1e9; for (const m of l) { const n = apply(s, m), again = s.seen[place(n)] || 0, v = (again > 1 ? 0 : -look(n, d - 1, -1e9, wob - top, 1)) + rand() * wob; r.push([v, m]); if (v > top) top = v; } r.sort((a, b) => b[0] - a[0]); l = r.map(q => q[1]); best = l[0]; } } catch (e) { if (e !== LATE) throw e; }
    return text(best);
  }
  return { start, play, moves, text, over, inCheck, bot, name, square, side };
})();

if (typeof module !== 'undefined') module.exports = Chess;
if (typeof Hub !== 'undefined') {
  const KEY = 'chess', Q = .13, TOP = .84, SEAT = 1.12, NAMES = ['White', 'Black'], LEVELS = ['Easy', 'Normal', 'Hard'];
  const SPOTS = [[12.5, 7], [12.5, -6]]; /* the two tables, in the lounge's own space */
  Match.KINDS.chess = { start: () => Chess.start(), play: Chess.play, over: Chess.over, turn: (s, first) => s.t ^ first, win: (w, first) => w ^ first, bot: Chess.bot, limit: 120, pause: 700 };

  /* ---------- sending: two letters a move, so that a long game still fits. A promotion or an ending has a mark in front ---------- */
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', UPS = { '!': 'q', '*': 'r', '(': 'b', ')': 'n' }, MARK = { q: '!', r: '*', b: '(', n: ')' };
  const squeeze = l => l.map(e => /^[a-h]/.test(e) ? (e[4] ? MARK[e[4]] : '') + ABC[Chess.square(e)] + ABC[Chess.square(e.slice(2))] : '.' + e.padEnd(2, '.')).join('');
  function unfold(str) { const l = []; if (typeof str !== 'string') return l; for (const m of str.slice(0, 2600).matchAll(/\.([RTADV][01.])|([!*()]?)([\w-])([\w-])/g)) l.push(m[1] ? m[1].replace('.', '') : Chess.name(ABC.indexOf(m[3])) + Chess.name(ABC.indexOf(m[4])) + (UPS[m[2]] || '')); return l; }
  const opened = new WeakMap(), read = v => { if (!v || typeof v !== 'object' || (v.t !== 0 && v.t !== 1)) return null; let tb = opened.get(v); if (!tb) opened.set(v, tb = { ...v, w: [], l: unfold(v.l) }); return tb; };

  let seat = null, picked = -1, cursor = -1, from = -1, promo = null, sure = 0, watching = -1, checked = false, ready = false; const shown = SPOTS.map(() => ({ key: '', len: 0 }));
  /* chess is played for fun: no skins change hands */
  const table = Match.make({
    key: KEY, game: 'Chess', tables: ['chess', 'chess'], id: () => Hub.id, connected: () => Hub.online, tell: t => toast(t), changed: () => { if (Show.on) Show.ui(); },
    people: () => Hub.peers(KEY).filter(p => !p.me).map(p => ({ id: p.id, n: p.n, c: p.a.c, tb: read(p.v) })),
    send: tb => { Hub.share(KEY, tb ? { t: tb.t, s: tb.s, nc: tb.nc, ok: tb.ok, g: tb.g, b: tb.b, dr: tb.dr, l: squeeze(tb.l) } : null); },
    ended(how) { how === 'win' ? Snd.win() : how === 'lose' ? Snd.lose() : Snd.coin(1); if (how === 'win' && seat) { const [x, z] = seat.f.at(0, seat.s ? 2.6 : -2.6); /* beyond the board, not in front of the camera */ Bits.burst(x, 1, z, 40, ['#ffc040', '#93d562', '#ffffff'], 4); } clear(); sure = 0; }
  });
  const clear = () => { picked = from = -1; promo = null; };
  const white = g => g ? g.first : 0, moving = g => g && !g.end ? g.turn : -1; /* the seat with the white pieces, and the seat to move */
  const myTurn = () => table.playing() && table.game.turn === table.me.s && (table.me.b || Hub.online) && !table.leaving;
  const options = i => i < 0 || !myTurn() ? [] : Chess.moves(table.game.s).filter(m => m[0] === i);

  /* ---------- sitting down, watching ---------- */
  const place = (f, s) => { const me = Hub.me; [me.x, me.z] = f.at(0, s ? -SEAT : SEAT); me.y = me.vx = me.vz = 0; me.ang = f.rot + (s ? 0 : Math.PI); };
  function sit(t) { table.look(); if (table.sit(t)) { ready = true; settle(); } }
  function settle() {
    const { t, s } = table.me, f = tables[t]; clear(); cursor = -1; sure = 0; place(f, s);
    seat = { t, s, f, id: KEY, exit: 'Stand up', bare: true, hideMe: true, noStick: true, hud, click, key,
      get noExit() { return table.playing() && !table.me.b; },
      get buttons() { const l = []; if (table.playing()) { if (!table.me.b) l.push({ id: 'draw', big: false, label: drawLabel, press: () => { table.offerDraw(); Show.ui(true); } }); l.push({ id: 'resign', big: false, label: () => performance.now() < sure ? 'Tap again to resign' : 'Resign', press: resign }); } return l; },
      move(me) { if (table.me && table.me.s !== seat.s) { seat.s = table.me.s; place(f, seat.s); } }, aim: () => look(f, seat.s ? -1 : 1), pointer,
      leave() { seat = null; clear(); ready = false; if (table.me) table.stand(); const me = Hub.me; if (me) [me.x, me.z] = f.at(1.5, s ? -SEAT : SEAT); }
    };
    Hub.take(seat);
  }
  function resign() { if (performance.now() < sure) { sure = 0; table.move('R' + table.me.s); } else sure = performance.now() + 5000; Show.ui(true); }
  const drawLabel = () => { const d = table.drawOffered(); return d.theirs ? 'Accept draw' : d.mine ? 'Draw offered' : 'Offer draw'; };
  function watch(t) { const f = tables[t]; watching = t; Hub.take({ id: 'chesswatch', exit: 'Stop watching', bare: true, hideMe: false, noStick: true, hud: () => board(table.slot[t], -1) + (table.slot[t].game ? '</div>' : ''), aim: () => look(f, 1), move() { }, leave() { watching = -1; } }); }
  function look(f, side) {
    const tall = Gfx.w < Gfx.h, e = f.at(0, side * (tall ? .78 : .92)), a = f.at(0, side * (tall ? .06 : .03));
    Object.assign(Gfx.cam, { eye: [e[0], TOP + (tall ? 1.75 : 1.32), e[1]], at: [a[0], TOP, a[1]], need: .62, base: .78, ox: tall ? 0 : clamp((280 - (Gfx.w - Gfx.h * 1.12) / 2) / Gfx.w, 0, .24), oy: tall ? -.05 : .1 });
  }

  /* ---------- choosing a move ---------- */
  function choose(i) {
    if (!myTurn() || i < 0) return; const g = table.game, mine = Chess.side(g.s.b[i]) === g.s.t, l = options(picked).filter(m => m[1] === i); promo = null;
    if (l.length > 1) promo = [picked, i]; else if (l.length) play(Chess.text(l[0])); else { picked = mine && i !== picked ? i : -1; if (mine) Snd.tick(); } Show.ui(true);
  }
  function play(str) { clear(); if (table.move(str)) buzz(15); }
  const spot = (f, g, i) => { const k = white(g) ? -1 : 1; return f.at(((i & 7) - 3.5) * Q * k, ((i >> 3) - 3.5) * Q * k); };
  /* the square under a point on the screen. A piece is taller than its square, so its upper half counts too */
  function squareAt(X, Y) {
    const g = table.game, f = seat.f, on = (i, y) => { const [x, z] = spot(f, g, i); return Gfx.project(x, y, z); }; let flat = -1, best = 1e9; const size = Math.abs(on(56, TOP)[0] - on(63, TOP)[0]) / 7 || 40;
    for (let i = 0; i < 64; i++) { const p = on(i, TOP), d = Math.hypot(p[0] - X, p[1] - Y); if (d < best) { best = d; flat = i; } } if (best > size * .8) flat = -1; if (!g || !g.s) return flat;
    const want = i => i >= 0 && (Chess.side(g.s.b[i]) === g.s.t || options(picked).some(m => m[1] === i)); if (want(flat)) return flat;
    let top = -1; best = size * .42; for (let i = 0; i < 64; i++) if (g.s.b[i] !== '.' && want(i)) { const p = on(i, TOP + Q), d = Math.hypot(p[0] - X, p[1] - Y); if (d < best) { best = d; top = i; } } return top < 0 ? flat : top;
  }
  function pointer(kind, e) {
    if (!table.playing()) return true; if (kind === 'down') { cursor = -1; const i = squareAt(e.clientX, e.clientY), had = picked; choose(i); from = picked >= 0 && picked === i && had !== i ? i : -1; }
    else if (kind === 'up' && from >= 0) { const i = squareAt(e.clientX, e.clientY); if (i !== from && options(from).some(m => m[1] === i)) choose(i); from = -1; } return true;
  }
  const STEP = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 };
  function key(code, down) {
    if (!down || !table.playing()) return false; if (code === 'Enter' || code === 'Space') { choose(cursor); return true; } if (!STEP[code]) return false; const back = white(table.game) !== table.me.s ? -1 : 1, d = STEP[code] * back;
    if (cursor < 0) cursor = back < 0 ? 12 : 52; else if (Math.abs(d) === 1 ? (cursor & 7) + d >= 0 && (cursor & 7) + d < 8 : cursor + d >= 0 && cursor + d < 64) cursor += d; return true;
  }

  /* ---------- the panel ---------- */
  const COUNT = { p: 8, n: 2, b: 2, r: 2, q: 1 }, GLYPH = { q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
  function taken(g, side) { let s = ''; for (const k in GLYPH) { const n = g.s.b.filter(p => p === (side ? k : k.toUpperCase())).length; s += GLYPH[k].repeat(Math.max(0, COUNT[k] - n)); } return s; }
  const WHY = { R: 'resigned', T: 'ran out of time', A: 'left the game' };
  const nameOf = (q, s) => { const p = q.seats[s], o = q.seats[1 - s]; if (p) return p.me ? 'You' : p.n; return o && o.tb.b ? LEVELS[o.tb.b - 1] + ' bot' : 'Empty seat'; };
  function result(q, g) {
    const e = g.end; if (e.w < 0) return e.how === 'V' ? 'The game was called off' : 'Draw: ' + e.why; const w = nameOf(q, e.w), l = nameOf(q, 1 - e.w), win = w === 'You' ? 'You win' : w + ' wins';
    return e.how ? `${win}. ${l === 'You' && e.how !== 'R' && e.how !== 'T' ? 'You were away too long' : l + ' ' + WHY[e.how]}` : win + ' by ' + e.why;
  }
  function board(q, mine) {
    const g = q.game, two = q.seats[0] && q.seats[1]; if (!g) return `<div class="chess"><p class="say">${two ? 'Getting ready' : 'Waiting for players'}</p></div>`;
    const row = s => { const side = s === white(g) ? 0 : 1, lost = taken(g, 1 - side); return `<p class="who${moving(g) === s ? ' on' : ''}"><i class="${side ? 'dark' : 'light'}"></i><b>${esc(nameOf(q, s))}</b><span class="took">${lost}</span></p>`; }, a = mine < 0 ? 0 : mine;
    const t = moving(g), left = mine >= 0 ? table.left() : null, off = mine >= 0 && table.playing() && table.missing > 2500, check = !g.end && Chess.inCheck(g.s);
    const say = g.end ? result(q, g) : off ? `${nameOf(q, 1 - mine)} lost connection. Waiting for them to come back` : (check ? 'Check. ' : '') + (t === mine ? 'Your move' : nameOf(q, t) + (table.me && table.me.b || q.seats.some(p => p && p.tb.b) ? ' is thinking' : ' to move')) + (left !== null && left <= 30 ? `, ${left} seconds left` : '');
    return `<div class="chess">${row(1 - a)}${row(a)}<p class="say" role="status">${esc(say)}</p>`;
  }
  function hud() {
    if (!table.me) return ''; const q = table.slot[table.me.t], g = table.game, o = table.other;
    if (promo) return `<div class="chess"><p class="say">Promote to</p><div class="row">${[['q', 'Queen'], ['r', 'Rook'], ['b', 'Bishop'], ['n', 'Knight']].map(p => `<button data-hub="up${p[0]}">${p[1]}</button>`).join('')}</div></div>`;
    if (g && g.end) return board(q, table.me.s) + `<div class="row"><button class="go" data-hub="again">Play again</button></div></div>`; if (g) { const d = table.drawOffered(); return board(q, table.me.s) + (d.theirs ? `<p class="fine">${esc(nameOf(q, 1 - table.me.s))} offers a draw</p>` : d.mine ? '<p class="fine">You offered a draw</p>' : '') + (performance.now() < sure ? '<p class="fine">Resigning gives the other side the win</p>' : '') + '</div>'; }
    if (o) return `<div class="chess"><p class="say">${o.tb.g ? esc(o.n) + ' has not pressed Play again yet' : 'Starting the game with ' + esc(o.n)}</p></div>`;
    return `<div class="chess"><p class="say">Waiting for a friend to sit down</p><p class="fine">The game starts when they do. Each move has a limit of 2 minutes. Or play the bot now:</p><div class="row">${LEVELS.map((n, i) => `<button data-hub="bot${i + 1}">${n}</button>`).join('')}</div></div>`;
  }
  function click(id) {
    if (document.activeElement) document.activeElement.blur(); /* so that Enter goes to the board and not to a button */
    if (id.startsWith('bot')) table.bot(+id[3]); else if (id === 'again') { ready = true; table.again(); } else if (id.startsWith('up') && promo) { const [a, b] = promo; play(Chess.name(a) + Chess.name(b) + id[2]); }
  }

  /* ---------- pieces: a few simple shapes each, all in squares ---------- */
  function piece(put, k, c, trim) {
    const S = (m, x, y, z, w, h, d, tilt = 0, col = c) => put(m, x, y, z, w, h, d, col, tilt); S('cyl', 0, .08, 0, .76, .16, .76); S('cyl', 0, .19, 0, .6, .08, .6, 0, trim);
    if (k === 'p') { S('cone', 0, .5, 0, .52, .66, .52); S('ball', 0, .82, 0, .4, .4, .4); }
    else if (k === 'r') { S('cyl', 0, .58, 0, .46, .72, .46); S('cyl', 0, 1, 0, .62, .16, .62); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S('box', x * .18, 1.15, z * .18, .17, .16, .17); }
    else if (k === 'n') { S('box', 0, .5, .06, .3, .62, .38, -.18); S('box', 0, .92, -.02, .29, .5, .34, .2); S('box', 0, .98, -.24, .25, .24, .42, .32); for (const x of [-1, 1]) S('box', x * .08, 1.24, .08, .07, .18, .09); S('box', 0, .78, .2, .1, .7, .1, -.1, trim); }
    else if (k === 'b') { S('cone', 0, .68, 0, .54, 1, .54); S('ball', 0, 1.08, 0, .4, .54, .4); S('ball', 0, 1.4, 0, .13, .13, .13, 0, trim); }
    else if (k === 'q') { S('cone', 0, .78, 0, .6, 1.24, .6); S('cyl', 0, 1.18, 0, .32, .1, .32, 0, trim); S('cone', 0, 1.34, 0, .54, .42, .54, Math.PI); S('ball', 0, 1.6, 0, .2, .2, .2, 0, trim); }
    else { S('cone', 0, .8, 0, .62, 1.28, .62); S('cyl', 0, 1.26, 0, .34, .1, .34, 0, trim); S('cyl', 0, 1.42, 0, .44, .24, .44); S('box', 0, 1.72, 0, .1, .4, .1, 0, trim); S('box', 0, 1.76, 0, .3, .1, .1, 0, trim); }
  }
  const COLS = [['#f0e4c8', '#c9a45c'], ['#33343d', '#8d5f3a']];
  /* one piece on a table: turned to face the other side */
  function stand(f, g, p, x, z, y = TOP, size = Q) { const b = Chess.side(p), turn = f.rot + (b ^ white(g) ? Math.PI : 0) + (p === 'n' || p === 'N' ? .7 : 0), /* a knight is easier to know from the side */ M = Mat.trs(x, y, z, size, size, size, turn); piece((m, a, h, c, w, H, d, col, tilt) => Gfx.draw(m, Mat.mul(M, T(a, h, c, w, H, d, 0, tilt)), col, .06), p.toLowerCase(), ...COLS[b]); }

  function drawTable(t, tm) {
    const f = tables[t], q = table.slot[t], g = q.game, busy = seat && seat.t === t || watching === t; if (!busy && (!Hub.near(f.x, f.z, 26) || !Hub.inView(f.x, f.z, 2))) return;
    const s = g ? g.s : OPEN, len = g ? g.l.length : 0, id = (g ? g.id : '') + len, v = shown[t], now = performance.now();
    if (v.key !== id) { const next = g && v.id === g.id && len === v.len + 1 && s.last && !calm.matches; if (g && v.id === g.id && len > v.len && (busy || Hub.near(f.x, f.z, 9))) Snd.bump(Chess.inCheck(s) ? 9 : 2); Object.assign(v, { key: id, id: g ? g.id : '', len, slide: next ? { a: s.last[0], b: s.last[1], at: now } : null, bake: null }); }
    if (v.slide && now - v.slide.at > 260) { v.slide = null; v.bake = null; }
    if (!v.bake && Gfx.ok) v.bake = Gfx.bake(() => s.b.forEach((p, i) => { if (p !== '.' && !(v.slide && v.slide.b === i)) stand(f, g, p, ...spot(f, g, i)); })); if (v.bake) Gfx.batch(v.bake);
    if (v.slide) { const k = clamp((now - v.slide.at) / 240, 0, 1), e = k * k * (3 - 2 * k), a = spot(f, g, v.slide.a), b = spot(f, g, v.slide.b); stand(f, g, s.b[v.slide.b], lerp(a[0], b[0], e), lerp(a[1], b[1], e), TOP + Math.sin(k * Math.PI) * .09); }
    if (!g) return; const mark = (i, col, h = .004, size = 1, shape = 'box', em = .55) => { const [x, z] = spot(f, g, i); Gfx.draw(shape, T(x, TOP + h / 2, z, Q * size, h, Q * size, f.rot), col, em); };
    if (s.last) for (const i of s.last) mark(i, '#c9b04a', .003, .98); if (Chess.inCheck(s)) mark(s.b.indexOf(s.t ? 'k' : 'K'), '#e0503f', .005, .98);
    if (seat && seat.t === t && myTurn()) { if (picked >= 0) { mark(picked, '#93d562', .006, .98); for (const m of options(picked)) s.b[m[1]] === '.' ? mark(m[1], '#5fae35', .009, .34, 'cyl', .8) : mark(m[1], '#d8803a', .006, .98); } if (cursor >= 0) mark(cursor, '#4aa8e8', .008, 1.02); }
  }
  const OPEN = Chess.start();

  /* ---------- the corner of the lounge ---------- */
  let tables = [];
  Hub.section('lounge', {
    setup(p) {
      tables = SPOTS.map(([x, z]) => p.sub(x, z, Math.PI / 2)); tables.forEach((f, t) => {
        f.solid(0, 0, 1.36, 1.36, TOP); const q = () => table.slot[t], free = () => !table.me && !q().seats.some(o => o && o.tb.b) && !(q().seats[0] && q().seats[1]);
        f.thing({ id: 'chess' + t, x: 0, z: 0, r: 2.6, y: 1.2, show: free, label: () => q().seats.some(o => o) ? 'Play chess with ' + q().seats.find(o => o).n : 'Play chess', use: () => sit(t) });
        f.thing({ id: 'watch' + t, x: 0, z: 0, r: 3.2, y: 1.2, show: () => !free() && !!q().game, label: 'Watch this game', use: () => watch(t) });
      });
      p.solid(20, 0, 2.2, 2.2, 4); p.solid(5.2, .5, 2.2, 2.2, 3);
    },
    still(p) {
      p.draw('box', 12.5, .025, .5, 15, .05, 24, '#4a2f33'); p.draw('box', 12.5, .035, .5, 14.4, .05, 23.4, '#5b3a3d');
      for (const f of tables) {
        f.draw('cyl', 0, .4, 0, .3, .74, .3, '#3a2a20'); f.draw('cyl', 0, .09, 0, .9, .08, .9, '#3a2a20'); f.draw('box', 0, TOP - .06, 0, 1.34, .1, 1.34, '#5a3a26'); f.draw('box', 0, TOP - .012, 0, 1.12, .016, 1.12, '#2c1d14');
        for (let i = 0; i < 64; i++) f.draw('box', ((i & 7) - 3.5) * Q, TOP - .007, ((i >> 3) - 3.5) * Q, Q, .014, Q, (i ^ i >> 3) & 1 ? '#8d6242' : '#dcc7a0', .1);
        for (const s of [-1, 1]) { f.draw('box', 0, .4, s * SEAT, .72, .1, .62, '#7a3b3b'); f.draw('box', 0, .82, s * (SEAT + .33), .72, .8, .1, '#7a3b3b', 0, 0, s * .12); for (const x of [-1, 1]) for (const z of [-1, 1]) f.draw('box', x * .3, .2, s * SEAT + z * .24, .07, .36, .07, '#2a1d15'); }
      }
      /* two giant pieces, so the place can be seen from far away */
      const big = (x, z, k, c, ry) => { p.draw('box', x, .2, z, 2.2, .4, 2.2, '#2a2f36'); const o = p.sub(x, z, ry); piece((m, a, h, b, w, H, d, col, tilt) => o.draw(m, a * 2.3, .4 + h * 2.3, b * 2.3, w * 2.3, H * 2.3, d * 2.3, col, .1, 0, tilt), k, ...COLS[c]); };
      big(20, 0, 'k', 0, 0); big(5.2, .5, 'n', 1, Math.PI);
    },
    draw(p, tm) { tables.forEach((f, t) => drawTable(t, tm)); },
    words() { if (seat || watching >= 0) return; tables.forEach((f, t) => { const q = table.slot[t]; if (!Hub.near(f.x, f.z, 16) || !q.seats.some(o => o)) return; Hub.say(q.game && q.game.end ? result(q, q.game) : nameOf(q, 0) + ' against ' + nameOf(q, 1), f.x, 2.75, f.z, 15, UI.go); }); }
  });
  /* a timer and not the drawing, so that a game goes on while its tab is in the background */
  setInterval(() => {
    if (!Hub.me) return; if (!checked && Hub.online) { checked = true; if (!Hub.mode && !table.me && table.restore()) { ready = false; settle(); } } table.tick();
    /* both are seated: no need to press anything to start */
    const o = table.other; if (ready && seat && table.me && !table.me.g && !table.me.ok && o && !o.tb.g && !o.tb.b) table.agree(); if (seat && !table.me) Hub.release(seat); if (watching >= 0) { const q = table.slot[watching]; if (!q.game && !q.seats.some(s => s)) Hub.release(); }
  }, 100);
  Hub.onLeave(() => { checked = false; });
  Hub.wear(KEY, { pose: () => ({ lift: .3, sit: 1, empty: true }) });
}
}
