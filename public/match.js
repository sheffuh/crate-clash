/* Two-player games at a table: seats, bets, moves and results, with no drawing. Add the rules of a game to Match.KINDS.
   There is no host. Everyone at a table publishes one record, `tb`, in their presence, under a key of the game's own:
     t table, s seat (0 or 1), nc a word made up on sitting down, w skins bet, ok the terms agreed to, g the game's id once it starts,
     l the moves so far, b bot level (0 none), dr a draw offered after this many moves, plus one.
   A game is only its list of moves. Both players hold a copy, the longer valid one wins, and every page replays it to the same result.
   Besides moves the list can end in: R0/R1 that seat gave up, T0/T1 ran out of time, A0/A1 went missing, D draw agreed, V called off. */
'use strict';
const Match = (() => {
  const MAX_BET = 6, ABSENT = 60000, LATE = 15000;
  /* the rules, by the game's name. first is the seat that begins.
     start(first): the opening position. play(s, move): the next position, or null if the move is not allowed. over(s): null, or { w: winner or -1, why }.
     turn(s, first): the seat to move. win(w, first): turns over()'s winner into a seat. bot(s, skill 0 to 2): a move. limit: seconds for a move. pause: how long, in ms, a bot waits after a move */
  const KINDS = {};
  const hashOf = str => { let a = 5381, b = 52711; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const firstOf = g => parseInt(hashOf(g + '!').slice(-1), 36) & 1, word = () => Math.random().toString(36).slice(2, 10), ENDS = /^([RTA])([01])$|^[DV]$/;

  /* a game replayed from its moves */
  class Game {
    constructor(kind, id) { this.kind = kind; this.k = KINDS[kind]; this.id = id; this.first = firstOf(id); this.l = []; this.s = this.k.start(this.first); this.end = null; this.at = performance.now(); }
    get turn() { return this.k.turn(this.s, this.first); }
    /* adds one entry; false if it is not allowed */
    add(e) {
      if (this.end || typeof e !== 'string') return false; const m = ENDS.exec(e);
      if (m) this.end = m[1] ? { w: 1 - m[2], how: m[1] } : e === 'D' ? { w: -1, how: 'D', why: 'both agreed' } : this.l.length ? null : { w: -1, how: 'V', why: 'the game was called off' };
      else { const n = this.k.play(this.s, e); if (!n) return false; this.s = n; const o = this.k.over(n); if (o) this.end = { w: o.w < 0 ? -1 : this.k.win(o.w, this.first), how: '', why: o.why }; }
      if (m && !this.end) return false; this.l.push(e); this.at = performance.now(); return true;
    }
    /* takes over a better copy: one that goes further, or that ends the game where this one still goes on. by: only that seat may have added to it */
    merge(l, by) {
      if (!Array.isArray(l) || this.end) return false; let same = 0; while (same < l.length && same < this.l.length && l[same] === this.l[same]) same++;
      if (same < this.l.length) { /* the copies differ: only a game that ended just as the last move was made is taken */ if (same !== l.length - 1 || !ENDS.test(l[same])) return false; const g = new Game(this.kind, this.id); for (const e of l) if (!g.add(e)) return false; Object.assign(this, { l: g.l, s: g.s, end: g.end, at: g.at }); return true; }
      let any = false; for (const e of l.slice(same, same + 600)) { if (by !== undefined && !ENDS.test(e) && this.turn !== by || by !== undefined && e === 'R' + (1 - by) || !this.add(e)) break; any = true; } return any;
    }
  }

  /* skins as they travel: [type/name, rarity, wear, value] */
  const pack = d => [d.key, d.k, d.w, d.v], worth = l => l.reduce((s, q) => s + q[3], 0);
  function clean(l) {
    if (!Array.isArray(l)) return []; return l.slice(0, MAX_BET).map(q => { if (!Array.isArray(q)) return null; const s = SKINS.find(k => k[0] + '/' + k[1] === q[0]); if (!s) return null; const k = Number.isInteger(s[6]) ? s[6] : clamp(q[1] | 0, 0, RAR.length - 1), top = BASE[k] ? BASE[k][1] * 1.51 : 1e4; return [q[0], k, clamp(q[2] | 0, 0, WEAR.length - 1), Math.round(clamp(+q[3] || 0, 0, top) * 100) / 100]; }).filter(Boolean);
  }
  function tidy(tb, tables) {
    if (!tb || typeof tb !== 'object' || !tables[tb.t] || (tb.s !== 0 && tb.s !== 1)) return null; const str = v => String(v || '').slice(0, 24);
    return { t: tb.t, s: tb.s, nc: str(tb.nc), w: clean(tb.w), ok: str(tb.ok), g: str(tb.g), l: Array.isArray(tb.l) ? tb.l : [], b: clamp(tb.b | 0, 0, 3), dr: tb.dr | 0 };
  }

  /* env: { key: a name for this set of tables, tables: ['pong', ...], id(), connected(), people(): [{ id, n, tb }] without me, send(tb), tell(text), changed(), stakes } */
  function make(env) {
    const games = new Map(), tidied = new WeakMap(), slot = env.tables.map(() => ({ seats: [null, null], game: null, bet: [[], []] })); let me = null, game = null, bet = null, ids = [], missing = 0, botAt = 0, settled = '', result = null, shown = '', leaving = 0, resume = 0, signed = null;
    const other = () => me ? slot[me.t].seats[1 - me.s] : null, save = () => { try { me && me.g && !(game && game.end) ? sessionStorage['ccTable.' + env.key] = JSON.stringify(me) : delete sessionStorage['ccTable.' + env.key]; } catch { } };
    const send = () => { save(); env.send(me ? { ...me, w: me.w, l: game ? game.l : [] } : null); shown = ''; env.changed(); };
    const terms = (a, b, t) => hashOf(JSON.stringify([t, a.nc, b.nc, a.w, b.w])), agreed = o => me.s ? terms(o, me, me.t) : terms(me, o, me.t);

    /* who sits where, and the game at each table */
    function look() {
      const seen = env.tables.map(() => [[], []]); for (const p of env.people()) { if (!p.tb || typeof p.tb !== 'object') continue; let tb = tidied.get(p.tb); if (tb === undefined) tidied.set(p.tb, tb = tidy(p.tb, env.tables)); if (tb) seen[tb.t][tb.s].push({ id: p.id, n: p.n, c: p.c, tb }); }
      if (me) seen[me.t][me.s].push({ id: env.id(), n: 'You', tb: me, me: true });
      slot.forEach((q, t) => {
        const before = q.seats.map(p => p && p.id).join();
        /* a seat goes to whoever is in a game there, then to the lower id */
        q.seats = seen[t].map((l, s) => l.sort((a, b) => !!b.tb.g - !!a.tb.g || (me && t === me.t && s !== me.s && me.g ? (b.tb.g === me.g) - (a.tb.g === me.g) : 0) || (a.id < b.id ? -1 : 1))[0] || null);
        if (before !== q.seats.map(p => p && p.id).join()) env.changed();
        if (me && me.t === t) { q.game = game; q.bet = bet || [0, 1].map(s => q.seats[s] ? q.seats[s].tb.w : []); return; }
        const [a, b] = q.seats, live = [a, b].filter(p => p && p.tb.g), id = live.length ? (a && b && a.tb.g === b.tb.g ? a : live.find(p => { const o = p === a ? b : a; return !p.tb.b && (!o || !o.tb.g); }) || live[0]).tb.g : '';
        if (!id) { q.game = null; q.bet = [a ? a.tb.w : [], b ? b.tb.w : []]; return; } if (!q.game || q.game.id !== id) { q.game = new Game(env.tables[t], id); q.game.old = true; env.changed(); }
        for (const p of live) if (p.tb.g === id && p.tb.l !== p.did) { if (q.game.merge(p.tb.l)) env.changed(); } if (!q.game.end || q.seats.every(p => p)) q.bet = [a ? a.tb.w : q.bet[0], b ? b.tb.w : q.bet[1]];
      });
    }
    const reset = o => { game = bet = result = null; missing = 0; ids = []; Object.assign(me, { nc: word(), w: [], ok: '', g: '', b: 0, dr: 0 }, o); };
    function sit(t, s) {
      if (me || leaving) return false; look(); const q = slot[t]; if (q.seats.some(p => p && p.tb.b)) { env.tell(q.seats.find(p => p).n + ' is playing the bot here'); return false; }
      if (s === undefined) s = q.seats[0] ? 1 : 0; if (q.seats[s]) s = 1 - s; if (q.seats[s]) { env.tell('Both places at this table are taken'); return false; }
      me = { t, s }; reset(); send(); look(); return true;
    }
    function stand() {
      if (!me || leaving) return; const m = me; if (me.ok && !me.g) { /* the other side may be starting this very moment */ agree(false); leaving = setTimeout(() => { leaving = 0; if (me !== m) return; if (me.g) stand(); else drop(); }, 700); return; }
      if (playing() && !me.b) { game.add('R' + me.s); finish(); send(); /* let the other side see it before the seat empties */ leaving = setTimeout(() => { leaving = 0; if (me === m) drop(); }, 1200); return; } drop();
    }
    function drop() { clearTimeout(leaving); leaving = 0; signed = null; me = null; game = bet = result = null; send(); look(); }
    const playing = () => !!(me && game && !game.end);

    /* ---------- the bet and the agreement ---------- */
    const mineOk = () => !!me && !!me.ok;
    function setBet(list) { if (!me || me.g || me.b) return; if (list.length > MAX_BET) return env.tell('A bet holds ' + MAX_BET + ' skins'); ids = list.map(d => d.id); me.w = clean(list.map(pack)); me.ok = ''; me.nc = word(); send(); }
    function agree(yes = true) {
      const o = other(); if (!me || me.g) return; if (!yes) { me.ok = ''; me.nc = word(); return send(); } if (!o || o.tb.b) return;
      if (o.tb.g) return env.tell(o.n + ' has not finished the last game yet'); if (!me.w.length !== !o.tb.w.length) return env.tell(me.w.length ? o.n + ' has not bet anything. Take your bet back or wait for theirs.' : 'To match the bet, add at least one skin of yours');
      if (me.w.length && !env.stakes.has(ids)) { setBet([]); return env.tell('A skin in your bet is no longer in your inventory'); } me.ok = agreed(o); signed = { id: me.ok, w: me.w, ids, nc: me.nc }; send(); tick();
    }
    function begin(id, theirs) {
      signed = null; const b = me.s ? [theirs, me.w] : [me.w, theirs]; if (me.w.length && !env.stakes.hold(id, ids, me.w, theirs)) { me.g = id; game = new Game(env.tables[me.t], id); game.add('V'); bet = [[], []]; finish(); env.tell('Your skins could not be put up, so the game was called off'); return send(); }
      me.g = id; me.dr = 0; bet = b; result = null; missing = 0; game = new Game(env.tables[me.t], id); send();
    }
    function bot(level) { if (!me || me.g || other()) return; reset({ g: 'b' + word(), b: level }); game = new Game(env.tables[me.t], me.g); bet = [[], []]; botAt = performance.now() + 900; send(); }
    function again() { if (!me || !game || !game.end) return; const b = me.b; reset(); send(); look(); if (b && !other()) bot(b); }

    /* ---------- playing ---------- */
    function move(e) { if (!playing() || leaving || !me.b && !env.connected() || game.turn !== me.s || !game.add(e)) return false; me.dr = 0; botAt = performance.now() + (game.k.pause || 700); if (game.end) finish(); send(); return true; }
    function offerDraw() { if (!playing() || me.b) return; me.dr = game.l.length + 1; send(); tick(); }
    const drawOffered = () => { const o = other(), n = game ? game.l.length + 1 : 0; return { mine: playing() && me.dr === n, theirs: playing() && !!o && o.tb.g === me.g && o.tb.dr === n }; };
    function finish() {
      if (!game || !game.end || settled === game.id) return; settled = game.id; const w = game.end.w, how = w < 0 ? 'draw' : w === me.s ? 'win' : 'lose'; result = { how, got: how === 'win' ? bet[1 - me.s] : [], lost: how === 'lose' ? bet[me.s] : [] };
      if (bet[me.s].length) env.stakes.close(game.id, how, bet[1 - me.s]); if (env.ended) env.ended(how, env.tables[me.t], bet);
    }
    function tick() {
      look(); const t = performance.now(); if (!me) return;
      if (slot[me.t].seats[me.s] && !slot[me.t].seats[me.s].me && !me.g) { const m = me; me = null; look(); const free = [0, 1].find(s => !slot[m.t].seats[s]); if (free === undefined) { drop(); return env.tell('Someone else sat down first'); } me = m; me.s = free; reset(); send(); look(); }
      const o = other();
      if (!me.g) {
        /* taken back too late: the other side had already started on the agreed terms */
        if (signed && !me.ok && o && o.tb.g === signed.id) { me.w = signed.w; me.nc = signed.nc; me.ok = signed.id; ids = signed.ids; }
        if (me.ok && (!o || agreed(o) !== me.ok && o.tb.g !== me.ok)) { me.ok = ''; send(); return; }
        if (me.ok && (o.tb.ok === me.ok || o.tb.g === me.ok)) begin(me.ok, o.tb.w); return;
      }
      if (!game || game.end) return; if (me.b) { if (game.turn !== me.s && t > botAt) { game.add(game.k.bot(game.s, me.b - 1)); if (game.end) finish(); send(); } return; }
      if (!env.connected()) { missing = 0; game.at = t; return; }
      const here = o && o.tb.g === me.g; if (here) { missing = 0; if (game.merge(o.tb.l, o.tb.s)) { me.dr = 0; if (game.end) finish(); send(); } } else { missing = missing || t; if (t - missing > (resume ? Math.min(ABSENT, 20000) : ABSENT)) { game.add(resume && !game.met ? 'V' : 'A' + (1 - me.s)) || game.add('A' + (1 - me.s)); finish(); send(); } }
      if (game.end) return; if (here) { game.met = true; const d = drawOffered(); if (d.mine && d.theirs && game.add('D')) { finish(); return send(); } }
      const spent = t - game.at, lim = game.k.limit * 1000; if (here && spent > lim + (game.turn === me.s ? 0 : LATE)) { game.add('T' + game.turn); finish(); send(); }
      if (env.stakes.alive && bet[me.s].length) env.stakes.alive(game.id);
    }
    /* after a reload: sit down again in the game this tab was playing */
    function restore() {
      let m = null; try { m = JSON.parse(sessionStorage['ccTable.' + env.key] || 'null'); } catch { } const q = m && tidy(m, env.tables); if (!q || !q.g || me) return false;
      const id = q.g; me = { ...q, w: q.w, l: undefined, dr: 0 }; delete me.l; game = new Game(env.tables[me.t], id); game.merge(m.l || []); const h = env.stakes.held && env.stakes.held(id); bet = me.s ? [h ? h.theirs : [], me.w] : [me.w, h ? h.theirs : []]; resume = performance.now(); botAt = resume + 1200; if (game.end) { drop(); return false; } send(); return true;
    }
    const left = () => !playing() || me.b ? null : Math.max(0, Math.ceil(game.k.limit - (performance.now() - game.at) / 1000));
    return { slot, sit, stand, drop, setBet, agree, bot, again, move, offerDraw, drawOffered, tick, look, restore, left, playing, get me() { return me; }, get game() { return game; }, get bet() { return bet; }, get ids() { return ids; }, get result() { return result; }, get other() { return other(); }, get missing() { return missing ? performance.now() - missing : 0; }, get leaving() { return !!leaving; } };
  }

  /* stand-in for the shared way of moving skins between players. A held bet is out of the inventory and kept in localStorage.ccBets,
     so a reload cannot bring it back. close(id, 'win' | 'lose' | 'draw') pays out once */
  const stakes = (() => {
    const read = () => { try { const o = JSON.parse(localStorage.ccBets || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }, write = o => { try { localStorage.ccBets = JSON.stringify(o); return true; } catch { return false; } };
    return {
      has: ids => { const l = new Set(Inventory.all().map(d => String(d.id))); return ids.every(i => l.has(i)) && new Set(ids).size === ids.length; },
      hold(id, ids, mine, theirs) { if (!this.has(ids) || ids.length !== mine.length) return false; const o = read(); if (o[id]) return true; o[id] = { mine, theirs, at: Date.now() }; if (!write(o)) return false; const out = []; for (const i of ids) { const d = Inventory.remove(i); if (!d) { for (const q of out) Inventory.add(q, 'bet'); delete o[id]; write(o); return false; } out.push(d); } return true; },
      held: id => read()[id] || null,
      alive(id) { const o = read(); if (o[id] && Date.now() - o[id].at > 4000) { o[id].at = Date.now(); write(o); } },
      close(id, how) { const o = read(), h = o[id]; if (!h) return false; delete o[id]; if (!write(o)) return false; const back = how === 'lose' ? [] : how === 'win' ? [...h.mine, ...h.theirs] : h.mine; for (const [key, k, w, v] of back) Inventory.add({ key, k, w, v }, 'bet'); return true; },
      /* bets from games left more than a minute ago count as lost, which is what the other player saw */
      sweep() { const o = read(); let n = 0; for (const id in o) if (!(Date.now() - o[id].at < ABSENT + 30000)) { delete o[id]; n++; } if (n) write(o); return n; }
    };
  })();
  return { make, Game, stakes, clean, worth, pack, MAX_BET, KINDS };
})();
