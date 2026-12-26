/* The casino's place in the hub: a hall with one stand for each game. Walking up to a stand and using it opens casino.js.
   Load after hub.js and before showroom.js. */
'use strict';
const Floor = (() => {
  const GAMES4 = [['crash', 'Crash', 'crash'], ['roulette', 'Roulette', 'roulette'], ['wheel', 'Wheel of fortune', 'the wheel of fortune'], ['blackjack', 'Blackjack', 'blackjack']];
  const GOLD = '#d9a52a', TILE = ['#2f7d3b', '#b52b30', '#4a545b'], RING = [5, 0, 1.5, 0, 2, 0, 1.5, 0, 1.5, 0, 0, 2, 0, 3, 0, 1.5, 0, 1.5, 0, 2, 0, 1.5, 0, 0], TINT = { 0: '#343c41', 1.5: '#4b69ff', 2: '#8847ff', 3: '#d32ce6', 5: '#ffcf40' };
  const wins = []; let q = null;
  /* a win worth telling the others about: g game, m multiplier, v dollars. Others' messages are checked before use */
  const clean = d => d && GAMES4[d.g] && Number.isFinite(d.m) && Number.isFinite(d.v) && d.m > 1 && d.m <= 100 && d.v > 0 && d.v <= 1e8 ? { g: d.g, m: d.m, v: d.v } : null;
  const post = (n, w) => { wins.unshift({ n, ...w }); wins.length = Math.min(wins.length, 5); };
  function win(d) { const w = clean(d); if (!w) return; post(Hub.me.n, w); Hub.emit('caswin', w); }
  Hub.on('caswin', (d, a) => { const w = clean(d); if (!w) return; post(a.n, w); toast(`${a.n} won ${usd(w.v)} at ${GAMES4[w.g][2]}`); });

  Hub.section('casino', {
    setup(p) {
      p.solid(0, -22.6, 52, .8, 7); for (const s of [-1, 1]) { p.solid(s * 25.6, 0, .8, 46, 7); p.solid(s * 15.5, 22.6, 20.2, .8, 1.1); p.solid(s * 5.6, 22.6, 1.2, 1.2, 6); }
      q = { crash: p.sub(-17, -3, Math.PI / 2), roulette: p.sub(17, -3, -Math.PI / 2), wheel: p.sub(0, -17), blackjack: p.sub(0, 1) };
      q.crash.solid(0, -2, 9, 1, 6); q.crash.solid(0, 1.2, 5, 1, 1.1); q.roulette.solid(0, 0, 9, 2.6, 1); q.wheel.solid(0, -1, 7, 3, 1.1); q.blackjack.solid(0, 0, 5, 2.4, 1);
      const z = { crash: 2.6, roulette: 2.2, wheel: 2, blackjack: 2.1 }; for (const [id, name] of GAMES4) q[id].thing({ id, x: 0, z: z[id], r: 3.4, label: 'Play ' + name.toLowerCase(), use: () => Casino.show(id) });
    },
    still(p) {
      const D = p.draw; D('box', 0, .05, 6, 5, .03, 33, '#7a2630'); for (const s of [-1, 1]) D('box', s * 2.6, .06, 6, .14, .03, 33, GOLD, .3);
      D('box', 0, 3.5, -22.6, 52, 7, .8, '#5a3340', .3); D('box', 0, 6.7, -22.1, 52, .16, .2, GOLD, .6); D('box', 0, .3, -22.1, 52, .6, .2, '#171216');
      for (const s of [-1, 1]) { D('box', s * 25.6, 3.5, 0, .8, 7, 46, '#5a3340', .3); D('box', s * 25.1, 6.7, 0, .2, .16, 46, GOLD, .6); D('box', s * 15.5, .55, 22.6, 20.2, 1.1, .8, '#2a2026'); D('box', s * 15.5, 1.14, 22.6, 20.2, .08, .9, GOLD, .4); D('box', s * 5.6, 3, 22.6, 1.2, 6, 1.2, '#3a2a30'); for (const z of [-14, 8]) D('box', s * 25.05, 3.6, z, .12, 2.4, .5, '#ffd88a', 1); }
      D('box', 0, 6.4, 22.6, 12.6, 1.4, 1, '#2a2026'); D('box', 0, 7.2, 22.6, 12.8, .14, 1.2, GOLD, .7); D('box', 0, 5.65, 22.6, 12.8, .1, 1.2, GOLD, .7);
      for (const x of [-22, -7, 7, 22]) { D('box', x, 3.4, -21.9, .7, 6.4, .5, '#3a2229', .2); D('box', x, 6.3, -21.8, 1, .3, .7, GOLD, .4); D('box', x, .75, -21.8, 1, .3, .7, GOLD, .4); }
      /* the board of the latest wins, left and right of the wheel */
      D('box', -13, 3.7, -22.05, 11, 4, .2, '#101315'); D('box', 13, 3.7, -22.05, 11, 4, .2, '#101315');
      const c = q.crash; c.draw('box', 0, 3.2, -2, 9, 5.4, .4, '#0d1011'); c.draw('box', 0, 5.95, -1.95, 9.2, .14, .5, GOLD, .5); c.draw('box', 0, .5, -2, 9.2, .5, .9, '#22262b'); c.draw('box', 0, .5, 1.2, 5, 1, 1, '#22262b'); c.draw('box', 0, 1.04, 1.2, 5.2, .1, 1.2, '#93d562', .4);
      const r = q.roulette; r.draw('box', 0, .45, 0, 9, .9, 2.6, '#3a2418'); r.draw('box', 0, .93, 0, 9.3, .1, 2.9, '#1d5a42'); r.draw('box', 0, 1.6, -1.2, 9, 1.4, .2, '#0d1011'); r.draw('box', 0, 2.36, -1.2, 9.2, .12, .3, GOLD, .5);
      const b = q.blackjack; b.draw('box', 0, .45, 0, 4.4, .9, 1.8, '#3a2418'); b.draw('box', 0, .93, 0, 5, .1, 2.4, '#1d5a42'); b.draw('box', 0, .95, 1.15, 5.1, .16, .2, '#5a3822'); [[-.9, -.5], [-.45, -.5], [-.5, .45], [-.05, .45]].forEach(([x, z], i) => b.draw('box', x, 1, z, .38, .02, .54, i === 1 ? '#74262a' : '#f4f2ec', .2)); b.draw('box', 1.7, 1.12, -.5, .5, .3, .7, '#171b1e'); for (let i = 0; i < 4; i++) b.draw('cyl', 1 + i * .3, 1.04 + i * .02, .5, .24, .12 + i * .04, .24, ['#b52b30', '#4b69ff', '#2f7d3b', '#14181a'][i], .1); for (const s of [-1.6, 0, 1.6]) { b.draw('cyl', s, .62, 2, .7, .12, .7, '#7a2630'); b.draw('box', s, .3, 2, .14, .6, .14, '#22262b'); }
      q.wheel.draw('box', 0, .55, -1, 7, 1.1, 3, '#3a2418'); q.wheel.draw('box', 0, 1.12, -1, 7.2, .1, 3.2, GOLD, .3); q.wheel.draw('box', 0, 2.6, -1.9, .8, 3.4, .5, '#22262b');
    },
    draw(p, tm) {
      const w = q.wheel, turn = calm.matches ? 0 : tm * .35, R = 2.5; if (Hub.inView(w.x, w.z, 5, 4)) { RING.forEach((m, i) => { const a = i / 24 * TAU + turn; w.draw('box', Math.sin(a) * R, 4.3 + Math.cos(a) * R, -1.3, .62, 1.1, .16, TINT[m], .45, 0, 0, -a); }); w.draw('cyl', 0, 4.3, -1.3, 3.6, .2, 3.6, '#171b1e', 0, 0, Math.PI / 2); w.draw('cyl', 0, 4.3, -1.15, 1, .24, 1, GOLD, .4, 0, Math.PI / 2); w.draw('box', 0, 7.5, -1.2, .3, .6, .2, '#eef1f0', .5); }
      /* a crash that climbs, stops and starts over. It is a picture, not a game that is being played */
      const c = q.crash, t = calm.matches ? 6 : tm % 9, n = Math.min(12, Math.floor(t * 2)); if (Hub.inView(c.x, c.z, 6, 3)) for (let i = 0; i < n; i++) { const h = .25 * Math.exp(i * .24); c.draw('box', -3.6 + i * .65, .9 + h / 2, -1.74, .5, h, .08, t > 6.4 ? '#ff6a5c' : '#93d562', .7); }
      const r = q.roulette, s = calm.matches ? 0 : tm * .9 % 1.16; if (Hub.inView(r.x, r.z, 6, 2)) for (let i = 0; i < 7; i++) { const k = i + Math.floor(calm.matches ? 0 : tm * .9 / 1.16); r.draw('box', -3.5 + i * 1.16 - s + .3, 1.6, -1.05, 1, 1, .08, k % 15 === 0 ? TILE[0] : TILE[1 + k % 2], .45); }
    },
    words(p) {
      const h = Hub.indoors; if (!h || h.F !== p && h.of !== p) return; /* words are drawn over everything, so from outside they would show through the walls */
      const top = { crash: [6.5, -2], roulette: [2.9, -1.2], wheel: [8.4, -1.2], blackjack: [2.2, 0] }; const at = Hub.peers('cas').filter(o => !o.me); GAMES4.forEach(([id, name], i) => { const n = at.filter(o => o.v === i).length; q[id].say(name, 0, ...top[id], 18, INK); if (n) q[id].say(n + ' playing, join in', 0, top[id][0] - .5, top[id][1], 14, GOLD); });
      if (Hub.near(p.at(-13, -22)[0], p.at(-13, -22)[1], 34)) { p.say('Latest wins', -13, 5.2, -21.9, 16, GOLD); if (!wins.length) p.say('None yet', -13, 4.4, -21.9, 14, UI.soft); wins.forEach((w, i) => p.say(`${w.n}, ${usd(w.v)} at ${GAMES4[w.g][1]}`, -13, 4.6 - i * .55, -21.9, 14, INK)); }
      if (Hub.near(p.at(13, -22)[0], p.at(13, -22)[1], 34)) { p.say('What comes back on average', 13, 5.2, -21.9, 16, GOLD);[['Blackjack', 'about 99%'], ['Crash', '96%'], ['Wheel of fortune', '96%'], ['Roulette', '93%']].forEach(([a, b], i) => p.say(a + ', ' + b, 13, 4.6 - i * .55, -21.9, 14, INK)); }
      for (const o of Hub.peers('cas')) if (!o.me && GAMES4[o.v]) Hub.say('Playing ' + GAMES4[o.v][2], o.a.x, (o.a.y || 0) + 2.75, o.a.z, 13, GOLD);
    }
  });
  return { win };
})();
