/* The match hall in the hub: start a match, play a single minigame, or watch a match that is running.
   Load after hub.js and before showroom.js. The matches listed are the one that belongs to this hub and those of friends
   who are online; friends-server.js answers what is going on in each. Watching itself is in main.js (G.watch). */
'use strict';
const Play = window.Play = (() => {
  const CODE = /^[A-Z]{4}$/, TABS = [['match', 'Full match'], ['game', 'One minigame'], ['watch', 'Watch']];
  let tab = 'match', R = 5, shown = '', asked = 0, called = -1e9;
  const hubCode = () => Show.on && !Show.open && CODE.test(Show.state.code) ? Friends.pair(Show.state.code) : '', open = () => !!Hub._.live.sheet && !!Hub._.live.sheet.play;

  /* ---------- matches that can be watched ---------- */
  /* room code: whose match it is */
  function sources() { const m = new Map(), h = hubCode(); if (h) m.set(h, 'People from this hub'); for (const [id, v] of Friends.state.online) { const f = Friends.state.my.l.find(q => q.id === id), c = v.at && v.at.ph && v.at.m; if (f && CODE.test(c) && !m.has(c)) m.set(c, f.n); } return m; }
  /* what the server said about a room, checked, or null when no match is running there */
  function look(c) {
    const q = Friends.lives.get(c); if (!q || !['open', 'intro', 'play', 'res'].includes(q.ph) || !Array.isArray(q.P)) return null; const n = (v, b) => clamp(v | 0, 0, b), w = n(q.w, 99);
    return { rd: n(q.rd, MAXR - 1) + 1, R: Math.max(1, n(q.R, MAXR)), game: q.ph === 'open' || !GAMES[q.mi] ? 'opening crates' : GAMES[q.mi].name, w, full: w >= n(q.max, 99), P: q.P.slice(0, MAXP).filter(Array.isArray).map(p => ({ n: String(p[0]).slice(0, 14), c: colour(p[1]), bot: !!p[3] })) };
  }
  const running = c => !!look(c), list = () => [...sources()].map(([c, who]) => ({ c, who, m: look(c) })).filter(q => q.m);
  /* friends.js calls this four times a second */
  function poll(t) { if (!Show.on || t - asked < 2500 || !open() && Hub.here !== 'play' && !(hubCode() && !G.room)) { if (open()) refresh(); return; } asked = t; Friends.live(open() || Hub.here === 'play' ? [...sources().keys()] : [hubCode()]); }
  async function watch(c) {
    if (!CODE.test(c)) return; if (netState !== 'on') return toast('Not connected to other players right now'); const from = Show.on ? Show.state.code : ''; for (const d of document.querySelectorAll('dialog[open]')) d.close();
    if (G.g || G.room || G.joining) leave(); if (Show.on) Show.leave(); await enter(c, false, false, true); if (G.watch && G.g) { G.from = from; ui(true); } else if (!G.room && !G.joining) { const m = msg || 'That match has ended.'; if (from) Show.go(from); toast(m); }
  }

  /* ---------- starting something ---------- */
  /* mi: one minigame, or -1 for a full match with all of them */
  const setup = mi => mi < 0 ? { R, pool: ALLGAMES } : { R: 1, pool: 2 ** mi };
  function bots(mi) {
    const from = Show.on ? Show.state.code : ''; if (G.g || G.room || G.joining) leave(); if (Show.on) Show.leave();
    G.id = 'solo'; G.host = true; G.g = freshG(); Object.assign(G.g.cf, setup(mi)); hostTick(); startMatch(); G.from = from;
  }
  async function together(mi) {
    if (netState !== 'on') return toast('Not connected, so you can only play bots'); const c = hubCode(); if (c && !G.room && running(c)) return watch(c);
    const was = !!G.room; if (!was) await Friends.hubMatch(); if (!Show.on || !G.g) return; if (!G.host) { Hub.sheet(null); return toast('You are in the match room. Its host picks what to play.'); }
    if (G.g.ph !== 'lobby') return; Object.assign(G.g.cf, setup(mi)); hostTick(); pub(true); Hub.sheet(null); if (was) return startMatch(); Hub.emit('play', [mi, R, G.code]); toast(Hub.people.length > 1 ? 'Everyone here is asked to join. Press Start match when you are ready.' : 'Match room open. Press Start match when you are ready.');
  }
  Hub.on('play', (d, a) => {
    /* in the public hub only people close by are asked, and at most once a minute */
    const wide = Show.open; if (wide && Array.isArray(d) && (!CODE.test(d[2]) || Hub.mode || !Hub.me || Math.hypot(a.x - Hub.me.x, a.z - Hub.me.z) > 30 || performance.now() - called < 60000)) return;
    if (!Array.isArray(d) || G.room || G.joining || performance.now() - called < 5000) return; called = performance.now(); const g = Number.isInteger(d[0]) && GAMES[d[0]];
    Friends.ask('play', { text: `${a.n} is starting ${g ? g.name : 'a match'}. Join in?`, yes: 'Join', no: 'Not now', gone: () => !!G.room || (wide ? !Show.open : !hubCode() || running(hubCode())), run: () => { if (!G.room) Friends.hubMatch(wide ? d[2] : ''); } });
  });

  /* ---------- the panel ---------- */
  /* rooms of people nearby that are still filling up */
  const roomsHTML = () => { const l = G.room ? [] : Friends.openRooms(); return l.length ? `<span class="lb">Open to join</span><ul class="watchl">${l.slice(0, 8).map(([c, n, who]) => `<li><span><b>${esc(who)}</b><small>${n} of ${MAXP} in the room</small></span><button class="big" data-hub="join:${c}">Join</button></li>`).join('')}</ul>` : ''; };
  const go = mi => { const host = G.room && G.host; return `<div class="acts"><button class="big" data-hub="with:${mi}">${host ? 'Start with this room' : 'Play together'}</button><button class="big alt" data-hub="bots:${mi}">Play bots now</button></div>`; };
  let mi = 0;
  function matchHTML() { return `${roomsHTML()}<p class="lead">Everyone opens a crate each round, and one minigame decides who keeps the lot.</p><span class="lb">Rounds</span><div class="seg" role="group" aria-label="Rounds">${[3, 5, 7, 10, 15, 20, 25].map(n => `<button data-hub="R:${n}" aria-pressed="${n === R}">${n}</button>`).join('')}</div>${go(-1)}`; }
  function gameHTML() { const m = GAMES[mi]; return `<p class="lead">One round of the minigame you pick. The winner still keeps the crates.</p><div class="pool">${GAMES.map((g, i) => `<button data-hub="game:${i}" aria-pressed="${i === mi}">${esc(g.name)}<small>${g.kind}</small></button>`).join('')}</div><div class="playpick"><p><b>${esc(m.name)}</b></p><p>${rulesOf(m).do}</p>${go(mi)}</div>`; }
  function watchList() {
    const l = list(); if (netState !== 'on') return '<p class="lead">You are not connected, so there is nothing to watch.</p>'; if (!l.length) return '<p class="lead">No match is running right now. Matches from this hub and from your friends show up here.</p>';
    return `<ul class="watchl">${l.map(({ c, who, m }) => { const p = m.P.filter(q => !q.bot); return `<li><span><b>${esc(who)}</b><small>Round ${m.rd} of ${m.R}, ${esc(m.game)}</small><small>${p.length} playing${m.w ? ', ' + m.w + ' watching' : ''}</small><span class="faces">${p.map(face).join('')}</span></span><button class="big" data-play="watch" data-id="${c}" ${m.full ? 'disabled' : ''}>${m.full ? 'Full' : 'Watch'}</button></li>`; }).join('')}</ul>`;
  }
  const html = () => `<div class="seg" role="group" aria-label="What to do">${TABS.map(([k, l]) => `<button data-hub="tab:${k}" aria-pressed="${k === tab}">${l}</button>`).join('')}</div>${tab === 'match' ? matchHTML() : tab === 'game' ? gameHTML() : watchList()}`;
  function click(q) {
    const [k, v] = q.split(':'); if (k === 'tab') { tab = v; if (v === 'watch') asked = 0; } else if (k === 'R') R = +v; else if (k === 'game') mi = +v; else if (k === 'join') { Hub.sheet(null); return Friends.hubMatch(v); } else if (k === 'with') return together(+v); else if (k === 'bots') return bots(+v); shown = html();
  }
  function show(t) { tab = t || tab; asked = 0; shown = html(); Hub.sheet('Match hall', html, click); Hub._.live.sheet.play = 1; }
  function refresh() { if (tab !== 'watch') return; const h = html(); if (h === shown) return; show(); }
  document.addEventListener('click', e => { const b = e.target.closest('[data-play=watch]'); if (b) watch(b.dataset.id); });

  /* ---------- the hall: three gates, and the matches that are running listed in the third ---------- */
  const GATES = [['match', -7.6, -3, .45, '#93d562', 'Full match', 'Play a match'], ['game', 0, -7.4, 0, '#ffc040', 'One minigame', 'Pick a minigame'], ['watch', 7.6, -3, -.45, '#4aa8e8', 'Watch', 'Watch a match']]; let q = null;
  Hub.section('play', {
    setup(p) {
      p.solid(0, -14.4, 24, .6, 8); q = GATES.map(([id, x, z, t, , , label]) => { const s = p.sub(x, z, t); for (const k of [-1, 1]) s.solid(k * 2.1, 0, .6, .8, 4.4); s.thing({ id, x: 0, z: .4, r: 2.6, label, use: () => show(id) }); return s; });
    },
    still(p) {
      const D = p.draw; D('box', 0, .02, 0, 23.4, .04, 29.4, '#262c33'); for (const s of [-1, 1]) D('box', s * 11.5, .05, 0, .16, .03, 29, '#93d562', .6); D('box', 0, .05, 5, 2.6, .03, 19, '#323a43');
      D('box', 0, 4, -14.4, 24, 8, .6, '#2a3038'); for (let i = -5; i <= 5; i++) D('box', i * 2.1, 4, -14.05, .3, 7.4, .12, i % 2 ? '#343c45' : '#20262c'); D('box', 0, 7.75, -14, 23.4, .14, .3, '#93d562', .8);
      q.forEach((s, i) => { const c = GATES[i][4]; s.draw('cyl', 0, .07, 0, 5.4, .1, 5.4, '#1c2126'); s.draw('cyl', 0, .1, 0, 4.4, .1, 4.4, c, .25); for (const k of [-1, 1]) { s.draw('box', k * 2.1, 2.2, 0, .6, 4.4, .8, '#2f363e'); s.draw('box', k * 1.76, 2.2, 0, .08, 4.2, .5, c, .9); } s.draw('box', 0, 4.7, 0, 5.2, .9, .9, '#2f363e'); s.draw('box', 0, 4.2, 0, 3.6, .08, .5, c, .9); });
    },
    draw(p, tm) {
      const t = calm.matches ? 0 : tm; q.forEach((s, i) => { if (!Hub.inView(s.x, s.z, 4)) return; const c = GATES[i][4]; s.glow('box', 0, 2.1, 0, 3.4, 4.1, .06, c, .16 + .05 * Math.sin(t * 2 + i)); for (let k = 0; k < 3; k++) { const u = (t * .35 + k / 3) % 1; s.glow('box', 0, .2 + u * 3.8, .05, 3.4, .06, .06, c, .5 * (1 - u)); } });
      /* what each gate is for, in one picture: a crate, a cube of tiles, a screen */
      const [a, b, w] = q, bob = Math.sin(t * 1.5) * .1; if (Hub.near(p.x, p.z, 45)) { crateFar(a.x, 5.5 + bob, a.z, CRATES[0][2], 1.1); for (let k = 0; k < 4; k++) b.draw('box', (k & 1 ? .36 : -.36), 5.9 + (k > 1 ? .72 : 0) + bob, 0, .62, .62, .3, ['#ff5a4e', '#ffc91f', '#2f8fff', '#5fd068'][k], .4); w.draw('box', 0, 6.2 + bob, 0, 1.9, 1.15, .16, '#0b0e11'); w.draw('box', 0, 6.2 + bob, .1, 1.7, .95, .04, '#4aa8e8', .7); }
    },
    words(p) {
      if (Hub.near(p.x, p.z, 34)) q.forEach((s, i) => s.say(GATES[i][5], 0, 4.7, .5, Gfx.w < 700 ? 13 : 18, '#fff', 4.6 * 30));
      const w = q[2]; if (!Hub.near(w.x, w.z, 16)) return; const l = list(); if (!l.length) return w.say('No match running', 0, 2.4, .1, 14, UI.soft); l.slice(0, 3).forEach(({ who, m }, i) => { w.say(who, 0, 3.6 - i, .1, 14, '#fff', 170); w.say(`Round ${m.rd} of ${m.R}, ${m.game}`, 0, 3.25 - i, .1, 12, UI.soft, 170); });
    }
  });
  return { show, watch, running, poll, list, bots, together };
})();
