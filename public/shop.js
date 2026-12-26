/* Crate Clash case shop: open cases outside matches with coins. Load last, after inventory.js.
   Coins come only from selling skins, from challenges and from the daily trivia (daily.js, through Shop.earn). They never touch the money that decides a match.
   Skins live in Inventory (inventory.js); coins, counters and claimed challenges live here, in localStorage.ccShop.
   Nothing in here is sent to a room. */
'use strict';
const Shop = (() => {
  /* ---------- odds and prices ---------- */
  /* chance of each rarity in a shop case. Every rarity above Mil-spec is rarer than in any match */
  const HARD = [.745, .18, .056, .015, .004];
  const RATE = 10, BACK = .7, WELCOME = 400; /* coins for one dollar of skin, share of a case's price its skins sell for on average, coins to start with */
  /* roll() decides the rarity from its first numbers, so hand it ones that land on k; skin, wear and value stay its own business */
  function pull(c, k, r) { let n = 0, q = 0; for (let i = 0; i < k; i++) q += ODDS[i] || 0; q += (ODDS[k] || 0) / 2; return roll(() => (n++, n === 1 ? 0 : n === 2 && k !== KNIFE ? q : r()), c, k === KNIFE ? 1 : 0); }
  const keyOf = s => SKINS[s][0] + '/' + SKINS[s][1];
  function open1(c, r = Math.random) {
    const K = knifeCase(c); if (K) { const d = K.roll(r); return { ...d, key: keyOf(d.s) }; }
    let q = r(), k = 0; while (k < 4 && q >= HARD[k]) q -= HARD[k++]; if (typeof c === 'string') return Items.roll(Items.caseOf(c), k, r); const d = pull(c, k, r); return { ...d, key: keyOf(d.s) };
  }
  const mean = CRATES.map((_, c) => HARD.reduce((s, p, k) => { const r = rng(hash(c, k, 5)); let t = 0; for (let i = 0; i < 300; i++) t += pull(c, k, r).v; return s + p * t / 300; }, 0));
  const price = mean.map(v => Math.round(v * RATE / BACK / 5) * 5);
  /* a case is a number for weapon cases and an id for the hub cases in items.js, which cost what their contents earn back in the same way */
  for (const c of Items.cases) price[c.id] = Math.round(HARD.reduce((s, p, k) => { while (k > 0 && !c.pool[k].length) k--; return s + p * c.pool[k].reduce((t, q) => t + Items.of(q).v, 0) / c.pool[k].length; }, 0) * RATE / BACK / 5) * 5;
  for (const c of KNIFE_CASES) price[c.id] = c.price; /* the knife cases have their own odds and set prices */
  const hub = c => typeof c === 'string' ? Items.caseOf(c) : null, title = c => (knifeCase(c) || hub(c) || { name: CRATES[c] && CRATES[c][0] }).name + ' case', rare = d => Items.of(d.key) ? Items.RARE[d.k] : Items.look(d).rare, nameOf = d => Items.look(d).name, about = d => d.w == null ? rare(d) : WEAR[d.w][0] + ' ' + rare(d).toLowerCase();
  const worth = v => Math.max(1, Math.round(v * RATE));
  const inMatch = (() => { const k = knifeChance(2, 5, 4); return [...ODDS.map(o => o * (1 - k)), k]; })(); /* halfway through a four-player match */
  const pct = p => (p * 100).toFixed(p < .01 ? 2 : 1).replace(/\.?0+$/, '') + '%', num = n => n.toLocaleString('en-US');

  /* ---------- challenges ---------- */
  /* key, coins, goal, counter, text */
  const DAILY = [['d1', 150, 1, 'match', 'Finish a match'], ['d2', 250, 3, 'match', 'Finish 3 matches'], ['d3', 200, 2, 'round', 'Win 2 minigames'], ['d4', 350, 5, 'round', 'Win 5 minigames'], ['d5', 350, 1, 'win', 'Win a match'], ['d6', 250, 400, 'cash', 'Win $400 of skins in matches'], ['d7', 300, 1, 'rare', 'Win a Covert skin, a knife or gloves in a match'], ['d8', 200, 1, 'big', 'Finish a match with 6 or more players']];
  const ONCE = [['o1', 300, 1, 'win', 'Win your first match'], ['o2', 400, 1, 'friend', 'Finish a match with a friend'], ['o3', 500, 1, 'knife', 'Win a knife or gloves in a match'], ['o4', 600, 25, 'round', 'Win 25 minigames'], ['o5', 400, 10, 'open', 'Open 10 shop cases'], ['o6', 1000, 10, 'win', 'Win 10 matches'], ['o7', 1000, 1, 'full', 'Win a ten-player match'], ['o8', 1500, 100, 'round', 'Win 100 minigames']];
  const today = () => { const d = new Date(); return d.getFullYear() * 1e4 + d.getMonth() * 100 + 100 + d.getDate(); };
  const pickDay = d => { const l = DAILY.map((_, i) => i), out = []; shuffle(l, rng(hash(d, 91))); for (const i of l) if (out.length < 3 && !out.some(o => DAILY[o][3] === DAILY[i][3])) out.push(i); return out.sort((a, b) => a - b).map(i => DAILY[i]); };

  /* ---------- saved data. Read again before every change, so two open tabs do not undo each other ---------- */
  let S = null, kept = true;
  function load() {
    let q = S; try { const t = localStorage.ccShop; if (t) q = JSON.parse(t); else if (kept) q = null; } catch { }
    const n = (v, d = 0) => Number.isFinite(v) && v >= 0 ? Math.floor(v) : d, o = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}; q = q && typeof q === 'object' ? q : { coins: WELCOME };
    const c = Object.fromEntries(['match', 'win', 'round', 'cash', 'rare', 'knife', 'big', 'full', 'friend', 'open'].map(k => [k, n(o(q.n)[k])]));
    S = { coins: n(q.coins), n: c, day: n(q.day), base: o(q.base), got: Array.isArray(q.got) ? q.got.filter(v => typeof v === 'string').slice(0, 40) : [], seen: Array.isArray(q.seen) ? q.seen.slice(-40) : [] };
    const d = today(); if (S.day !== d) { let paid = 0; if (S.day) for (const x of pickDay(S.day)) if (done(x) && !S.got.includes(x[0])) paid += x[1]; S.coins += paid; S.got = S.got.filter(v => v[0] === 'o'); S.day = d; S.base = { ...S.n }; save(); if (paid) toast(num(paid) + ' coins added from yesterday\'s challenges'); }
    return S;
  }
  function save() { try { localStorage.ccShop = JSON.stringify(S); kept = true; } catch { kept = false; } }
  const have = x => Math.min(x[2], x[0][0] === 'd' ? S.n[x[3]] - (S.base[x[3]] || 0) : S.n[x[3]]), done = x => have(x) >= x[2];
  const list = () => [...pickDay(S.day), ...ONCE], ready = () => list().filter(x => done(x) && !S.got.includes(x[0])).length;

  /* ---------- counting what happens in matches ---------- */
  function count(key, add) {
    load(); if (S.seen.includes(key)) return; const was = list().filter(done).map(x => x[0]); S.seen.push(key); for (const k in add) S.n[k] += Math.floor(add[k]); save();
    const now = list().filter(x => done(x) && !was.includes(x[0])); if (now.length) setTimeout(() => toast('Challenge done: ' + now[0][4] + '. Collect ' + num(now[0][1]) + ' coins in the case shop'), 1500);
  }
  function watch() {
    const g = G.g; if (!g || G.seat < 0) return;
    if (g.ph === 'res' && g.W[g.rd] === G.seat) { const l = g.P.map((_, i) => drop(g.rd, i)); count(g.seed + '.' + g.rd, { round: 1, cash: potOf(g.rd), rare: l.filter(d => d.k >= 3).length, knife: l.filter(d => d.k === KNIFE).length }); }
    if (g.ph === 'final' && g.cf.R > 2) { /* a single minigame is not a match */ const n = g.P.length, won = standings()[0].i === G.seat ? 1 : 0; count(g.seed + '.end', { match: 1, win: won, big: n >= 6 ? 1 : 0, full: n >= 10 ? won : 0, friend: g.P.filter(p => !isBot(p)).length > 1 ? 1 : 0 }); }
  }
  { const f = phaseCheck; let k = ''; phaseCheck = function () { f(); if (G.key !== k) { k = G.key; if (G.g && box.open) close(); try { watch(); } catch (e) { console.error(e); } } }; }

  /* ---------- screens ---------- */
  const box = document.createElement('dialog'); box.id = 'shop'; box.setAttribute('aria-label', 'Case shop'); document.body.append(box);
  const MOST = 5; /* cases of one kind opened together */
  /* fast openings, in here and live in the hub. A habit of this device, so it does not follow an account */
  let quick = false; try { quick = localStorage.ccFast === '1'; } catch { }
  const setFast = v => { quick = !!v; try { localStorage.ccFast = quick ? '1' : '0'; } catch { } }, fastHTML = attr => `<button class="fast" ${attr} aria-pressed="${quick}">Fast opening: ${quick ? 'on' : 'off'}</button>`;
  let tab = 'cases', sel = 0, many = 1, busy = null, got = null, sure = '', art = null;
  const coin = '<i class="coin" aria-hidden="true"></i>', amount = n => `<span class="amt">${coin}${num(n)}<span class="sr"> coins</span></span>`;
  /* photos of the real 3D crates, taken with the game's own renderer between two frames */
  function photos() {
    if (art) return art; art = []; if (!Gfx.ok || !Armory.ready) return art; const c = Gfx.cam, old = { ...c, eye: [...c.eye], at: [...c.at] }, gl = $('gl');
    try { for (const k of [...CRATES, ...KNIFE_CASES.map(c => c.kind)]) { const land = gl.width > gl.height; Object.assign(c, { eye: [1.5, 1.95, 4.2], at: [0, .42, 0], need: 0, base: land ? .42 : .42 * gl.height / gl.width, top: '#262c30', bot: '#262c30', rays: 0, ox: 0, oy: 0, dim: 1, sky: null }); Gfx.setCam(); crate(0, 0, 0, k[2], 0, 0, 0, 1, '', k); Gfx.flush(0); const o = document.createElement('canvas'); o.width = 360; o.height = 240; const s = Math.min(gl.width, gl.height), h = s * 2 / 3; o.getContext('2d').drawImage(gl, (gl.width - s) / 2, (gl.height - h) / 2, s, h, 0, 0, 360, 240); art.push(o.toDataURL('image/jpeg', .9)); } art.splice(CRATES.length).forEach((a, i) => { art[KNIFE_CASES[i].id] = a; }); }
    catch (e) { console.error(e); } Object.assign(c, old); return art;
  }
  const pic = c => hub(c) ? `<img class="case" alt="" src="${Items.caseIcon(c)}">` : art && art[c] ? `<img class="case" alt="" src="${art[c]}">` : `<span class="case" style="background:${(knifeCase(c) ? knifeCase(c).kind : CRATES[c])[2]}"></span>`;
  const gun = d => { const q = Items.look(d); return `<span class="gun${Items.of(d.key) ? ' photo' : ''}" style="--c:${q.colour}"><img alt="" src="${q.img}"></span>`; };
  const mine = () => Inventory.all().filter(it => it.s >= 0 || Items.of(it.key));
  function casesHTML() {
    const vip = K => `<button class="vip" data-case="${K.id}" style="--e:${K.tint[0]};--d:${K.tint[1]};--l:${K.tint[2]}">${pic(K.id)}<span><small>Exclusive</small><b>${title(K.id)}</b><span>The only case with ${K.stone.toLowerCase()} knives, worth ${usd(GEMS[K.stone][0] * KNIFE_WEAR[0]).slice(0, -3)} and up. ${pct(K.knife)} chance of a knife.</span>${amount(price[K.id])}</span><img class="gem" alt="" src="${iconURL(K.gems[0])}"></button>`;
    return `<div class="vips">${KNIFE_CASES.map(vip).join('')}</div><ul class="cases">${CRATES.map((k, c) => `<li><button data-case="${c}">${pic(c)}<b>${k[0]} case${glovesIn(c) ? '<small>Gloves</small>' : ''}</b>${amount(price[c])}</button></li>`).join('')}</ul>${Items.cases.length ? `<h3>For the central hub</h3><p class="lead">These never turn up in a match.</p><ul class="cases">${Items.cases.map(c => `<li><button data-case="${c.id}">${pic(c.id)}<b>${title(c.id)}</b>${amount(price[c.id])}</button></li>`).join('')}</ul>` : ''}`;
  }
  /* the odds and contents of a knife case */
  function knivesHTML(K) {
    const row = (n, col, p) => `<tr style="--c:${col}"><th>${n}</th><td>${pct(p)}</td></tr>`;
    return [`<table><thead><tr><th>Rarity</th><th>This case</th></tr></thead><tbody>${row(nameOf({ key: keyOf(K.cheap), k: 0 }) + ', Mil-spec', RAR[0][1], 1 - K.knife)}${row('Knife', RAR[KNIFE][1], K.knife - K.gem)}${row(K.stone + ' knife', SKINS[K.gems[0]][3], K.gem)}</tbody></table><p class="fine">One opening in twenty is a knife, on average. Every knife is as likely as the others of its kind. What comes out sells for about ${num(Math.round(K.mean() * RATE / 5) * 5)} coins on average, so this is a case for collectors.</p>`, [K.cheap, ...K.knives, ...K.gems].map(s => ({ s, key: keyOf(s), k: SKINS[s][6] }))];
  }
  function caseHTML() {
    const c = sel, p = price[c] * many, short = p - S.coins, h = hub(c), K = knifeCase(c), kc = K && knivesHTML(K), own = h && new Set(Inventory.all().map(q => q.key)), odds = h ? RAR.map((_, k) => h.pool[k].length ? HARD[k] + (k < 4 && !h.pool[k + 1].length ? HARD[k + 1] : 0) : 0) : HARD;
    return `<button class="back" data-shop="cases">All cases</button><div class="one${kc ? ' viponly' : ''}"><div>${pic(c)}<h2>${title(c)}</h2>${h || kc || glovesIn(c) ? `<p class="lead">${h ? h.blurb : !kc ? 'This case has gloves in place of knives. You wear them on your hands, everywhere in the game.' : `An exclusive case: a knife or nothing much. It and its ${K.stone.toLowerCase()} knives never turn up in a match.`}</p>` : ''}
    <div class="seg many" role="group" aria-label="How many to open at once">${[...Array(MOST)].map((_, i) => `<button data-many="${i + 1}" aria-pressed="${many === i + 1}">${i + 1}</button>`).join('')}</div>${fastHTML('data-shop="fast"')}
    <button class="big" data-shop="open" ${short > 0 ? 'disabled' : ''}>Open ${many > 1 ? many + ' ' : ''}for ${num(p)} coins</button>${short > 0 ? `<p class="fine">You need ${num(short)} more coins. Sell a skin, finish a challenge or play the daily trivia.</p>` : ''}
    ${kc ? kc[0] : `<table><thead><tr><th>Rarity</th><th>This case</th>${h ? '' : '<th>In a match</th>'}</tr></thead><tbody>${RAR.map((r, k) => odds[k] ? `<tr style="--c:${r[1]}"><th>${h ? Items.RARE[k] : k === KNIFE && glovesIn(c) ? 'Gloves' : r[0]}</th><td>${pct(odds[k])}</td>${h ? '' : `<td>${pct(inMatch[k])}</td>`}</tr>` : '').join('')}</tbody></table>${h ? '' : '<p class="fine">Good skins are rarer here than in a match. The match column is halfway through a four-player match.</p>'}`}</div>
    <div><h3>What can be inside</h3><ul class="inside">${(h ? h.pool.flat().map(key => Items.of(key)) : kc ? kc[1] : POOLS[c].flatMap((l, k) => l.map(s => ({ key: SKINS[s][0] + '/' + SKINS[s][1], k })))).reverse().map(d => `<li>${gun(d)}<b>${esc(nameOf(d))}</b><small>${rare(d)}${K && baseOf(SKINS[d.s]) === GEMS[K.stone] ? ', ' + usd(GEMS[K.stone][0] * KNIFE_WEAR[0]).slice(0, -3) + ' to ' + usd(GEMS[K.stone][1] * KNIFE_WEAR[3]).slice(0, -3) : ''}${h ? ', ' + usd(d.v) + (own.has(d.key) ? ', owned' : '') : ''}</small></li>`).join('')}</ul></div></div>`;
  }
  function spinHTML() { return `<div class="spin"><h2>${title(busy.c)}${busy.all.length > 1 ? ' x' + busy.all.length : ''}</h2><div class="reels" style="--n:${busy.all.length}">${busy.all.map(q => `<div class="reel"><div class="strip">${q.L.map(gun).join('')}</div></div>`).join('')}</div><button data-shop="skip">Skip</button></div>`; }
  function wonHTML() {
    if (got.all.length > 1) return allHTML(); const { d, id, c } = got, left = Inventory.all().some(it => it.id === id), p = price[c];
    return `<div class="won" style="--c:${RAR[d.k][1]}">${gun(d)}<h2>${esc(nameOf(d))}</h2><p>${about(d)}, worth ${usd(d.v)}</p><p class="lead">${left ? 'It is in your inventory.' + (hub(c) ? ' Use it in the central hub.' : '') : 'Sold for ' + num(worth(d.v)) + ' coins.'}</p>
    <div class="acts"><button class="big" data-shop="open" ${S.coins < p ? 'disabled' : ''}>Open another for ${num(p)}</button>${left ? `<button class="big alt" data-sell="${esc(id)}">Sell for ${num(worth(d.v))}</button>` : ''}<button class="big alt" data-shop="cases">Done</button></div></div>`;
  }
  /* several opened together, the best first */
  const owned = q => Inventory.all().some(it => it.id === q.id), rest = () => got.all.filter(owned);
  function allHTML() {
    const { c, all } = got, own = new Set(Inventory.all().map(it => it.id)), l = [...all].sort((a, b) => b.d.v - a.d.v), left = l.filter(q => own.has(q.id)), n = all.length, p = price[c] * n;
    return `<div class="won lots"><h2>${n} cases opened</h2><p>Worth ${usd(l.reduce((t, q) => t + q.d.v, 0))} together. ${left.length ? 'What you keep is in your inventory.' : 'All sold.'}</p>
    <ul>${l.map(({ d, id }) => `<li>${gun(d)}<b>${esc(nameOf(d))}</b><small>${about(d)}, ${usd(d.v)}</small>${own.has(id) ? `<button data-sell="${esc(id)}" aria-label="Sell ${esc(nameOf(d))} for ${num(worth(d.v))} coins">${sure === id ? 'Really sell?' : 'Sell for ' + num(worth(d.v))}</button>` : `<em>Sold for ${num(worth(d.v))}</em>`}</li>`).join('')}</ul>
    <div class="acts"><button class="big" data-shop="open" ${S.coins < p ? 'disabled' : ''}>Open ${n} more for ${num(p)}</button>${left.length > 1 ? `<button class="big alt" data-shop="all">${sure === 'all' ? 'Really sell all?' : `Sell ${left.length === n ? 'all' : 'the other ' + left.length} for ${num(left.reduce((t, q) => t + worth(q.d.v), 0))}`}</button>` : ''}<button class="big alt" data-shop="cases">Done</button></div></div>`;
  }
  function sellHTML() {
    const l = mine(); if (!l.length) return `<p class="none">You have nothing to sell yet. Win a minigame round in a match and every skin in that pot is yours to keep or sell.</p>`;
    const low = l.filter(it => it.k === 0 && it.s >= 0), sum = low.reduce((t, it) => t + worth(it.v), 0);
    return `<p class="lead">Selling removes an item from your inventory for good. Each dollar of value pays ${RATE} coins.</p>${low.length > 1 ? `<button data-shop="low">${sure === 'low' ? 'Press again to sell all ' + low.length : `Sell all ${low.length} Mil-spec skins for ${num(sum)} coins`}</button>` : ''}
    <ul class="sell">${l.slice(0, 200).map(it => `<li>${gun(it)}<span><b>${esc(nameOf(it))}</b><small>${about(it)}, ${usd(it.v)}</small></span><button data-sell="${esc(it.id)}" aria-label="Sell ${esc(nameOf(it))} for ${num(worth(it.v))} coins">${sure === String(it.id) ? 'Really sell?' : 'Sell for ' + num(worth(it.v))}</button></li>`).join('')}</ul>${l.length > 200 ? `<p class="fine">Showing your 200 most valuable items of ${num(l.length)}.</p>` : ''}`;
  }
  function chalHTML() {
    const row = x => { const h = have(x), ok = done(x), paid = S.got.includes(x[0]), t = x[3] === 'cash' ? `$${h} of $${x[2]}` : `${h} of ${x[2]}`; return `<li class="${paid ? 'paid' : ''}"><span><b>${x[4]}</b><span class="bar"><i style="width:${h / x[2] * 100}%"></i></span><small>${t}</small></span>${paid ? '<em>Collected</em>' : ok ? `<button class="big" data-claim="${x[0]}">Collect ${num(x[1])}</button>` : amount(x[1])}</li>`; };
    return `<h3>Today</h3><p class="lead">Three new challenges every day at midnight.</p><ul class="chal">${pickDay(S.day).map(row).join('')}</ul><h3>One time</h3><ul class="chal">${ONCE.map(row).join('')}</ul>${window.Eggs ? Eggs.html() : ''}`;
  }
  function draw(keep) {
    load(); const top = keep ? box.scrollTop : 0, act = box.contains(document.activeElement) && document.activeElement, ds = act && act.dataset, q = ds && ['tab', 'case', 'many', 'sell', 'claim', 'shop'].filter(k => ds[k]).map(k => `[data-${k}="${CSS.escape(ds[k])}"]`)[0], n = ready();
    const tabs = [['cases', 'Cases'], ['sell', 'Sell'], ['chal', 'Challenges' + (n ? ` (${n})` : '')]];
    box.innerHTML = `<header><h1>Case shop</h1>${amount(S.coins)}<button data-shop="close" ${busy ? 'disabled' : ''}>Close</button></header>
    ${busy || got ? '' : `<div class="seg" role="group" aria-label="Shop section">${tabs.map(([k, l]) => `<button data-tab="${k}" aria-pressed="${tab === k || tab === 'one' && k === 'cases'}">${l}</button>`).join('')}</div>`}
    <section>${busy ? spinHTML() : got ? wonHTML() : { cases: casesHTML, one: caseHTML, sell: sellHTML, chal: chalHTML }[tab]()}</section>${kept ? '' : '<p class="fine">This browser is not saving data, so coins last only until you close the page.</p>'}`;
    box.scrollTop = top; const e = q && box.querySelector(q) || box.querySelector('.spin button, .won .acts button:not(:disabled), [aria-pressed=true]'); if (e && !e.disabled) e.focus({ preventScroll: true });
  }
  /* not a modal dialog, because those would cover the game's own notices */
  const behind = on => { for (const id of ['panel', 'tools', 'hud']) $(id).inert = on; };
  /* c: a case to open the shop at */
  function show(c) { if (G.g || box.open) return; photos(); tab = c === undefined ? 'cases' : (sel = c, 'one'); got = null; sure = ''; behind(true); box.show(); draw(); }
  function close() { if (busy) finishSpin(); got = null; box.close(); }

  /* ---------- buying: the coins go and the skin is saved before the reel moves, so closing the page loses nothing ---------- */
  /* pays for n of the same case (1 to MOST) and saves everything in them in one go: all of them or none. Every case has its own odds.
     Returns { c, all: [{ d, id }, ...] } with d and id of the first one beside it, or null. Also for openings outside this screen */
  function take(c, n = 1) {
    n = clamp(Math.floor(n) || 1, 1, MOST); const p = price[c] * n; load(); if (!(S.coins >= p)) return null;
    const l = [...Array(n)].map(() => open1(c)); S.coins -= p; S.n.open += n; save(); const its = Inventory.addAll(l, 'shop');
    if (!its) { S.coins += p; S.n.open -= n; save(); toast('Your inventory could not save it, so your coins are back'); return null; }
    const all = l.map((d, i) => ({ d, id: its[i].id })); return { c, ...all[0], all };
  }
  function buy() {
    if (busy) return; const c = sel, q = take(c, got ? got.all.length : many); if (!q) return draw(true); sure = '';
    for (const o of q.all) { o.L = [...Array(46)].map(() => open1(c)); o.L[40] = o.d; o.off = (Math.random() - .5) * .7; o.n = -1; } got = null; busy = { ...q, t: performance.now() }; draw(); requestAnimationFrame(spin);
  }
  function spin() {
    if (!busy) return; const b = busy, st = [...box.querySelectorAll('.strip')], w = st[0] && st[0].children[0].offsetWidth + 6, mid = st[0] && st[0].parentNode.clientWidth / 2; let moving = false, tick = false;
    /* they start together and stop one after the other. Only the first one still moving ticks */
    b.all.forEach((q, i) => {
      const u = clamp((performance.now() - b.t) / (calm.matches ? 300 : quick ? 900 + i * 130 : 5600 + i * 450), 0, 1), pos = 2 + (38 + q.off) * (1 - Math.pow(1 - u, 4)), n = Math.round(pos); if (st[i]) st[i].style.transform = `translateX(${mid - (pos + .5) * w + 3}px)`;
      if (n !== q.n) { if (!moving) tick = true; q.n = n; } if (u < 1) moving = true;
    });
    if (tick) Snd.tick(); if (moving) requestAnimationFrame(spin); else { b.end = b.end || setTimeout(() => { if (busy === b) { finishSpin(); draw(); } }, quick ? 150 : 450); }
  }
  function finishSpin() { const b = busy; busy = null; got = b; clearTimeout(b.end); const k = Math.max(...b.all.map(q => q.d.k)); Snd.land(k); if (k === KNIFE) Snd.knife(); if (k >= 3) buzz(150); }
  function sell(id) { const it = Inventory.remove(id); if (!it) return 0; const n = worth(it.v); load(); S.coins += n; save(); return n; }

  /* coins from outside the shop, such as the daily trivia */
  function earn(n) { load(); S.coins += Math.max(0, Math.floor(n) || 0); save(); if (box.open && !busy) draw(true); return S.coins; }

  /* something that pays a single time, such as an easter egg (eggs.js). True the first time, when the coins are added. Ids start with an o, which keeps them past the day */
  const has = id => load().got.includes(id), once = (id, n) => { if (has(id)) return false; S.got.push(id); S.coins += n; save(); if (box.open && !busy) draw(true); return true; };

  let sureT = 0; const ask = k => { sure = k; clearTimeout(sureT); sureT = setTimeout(() => { if (sure === k) { sure = ''; if (box.open && !busy) draw(true); } }, 3000); draw(true); };
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, was = sure; if (d.shop !== 'low' && d.shop !== 'all' && !d.sell) sure = '';
    if (d.tab) { tab = d.tab; draw(); } else if (d.case) { sel = Items.caseOf(d.case) || knifeCase(d.case) ? d.case : +d.case; tab = 'one'; draw(); } else if (d.many) { many = clamp(+d.many || 1, 1, MOST); draw(true); }
    else if (d.sell) { const it = mine().find(x => String(x.id) === d.sell); if (it && it.k >= 3 && was !== d.sell) return got && got.all.length === 1 ? (sure = d.sell, b.textContent = 'Really sell?') : ask(d.sell); sure = ''; if (sell(it ? it.id : d.sell)) Snd.coin(1); draw(true); }
    else if (d.claim) { load(); const x = list().find(q => q[0] === d.claim); if (x && done(x) && !S.got.includes(x[0])) { S.got.push(x[0]); S.coins += x[1]; save(); Snd.coin(2); } draw(true); }
    else if (d.shop === 'low') { if (was !== 'low') return ask('low'); sure = ''; let n = 0; for (const it of mine()) if (it.k === 0 && it.s >= 0) n += sell(it.id); if (n) { Snd.coin(2); toast('Sold for ' + num(n) + ' coins'); } draw(true); }
    else if (d.shop === 'fast') { setFast(!quick); draw(true); }
    else if (d.shop === 'all') { const l = rest(); if (was !== 'all' && l.some(q => q.d.k >= 3)) return ask('all'); sure = ''; let n = 0; for (const q of l) n += sell(q.id); if (n) { Snd.coin(2); toast('Sold for ' + num(n) + ' coins'); } draw(true); }
    else if (d.shop === 'open') buy(); else if (d.shop === 'skip') { if (busy) { finishSpin(); draw(); } } else if (d.shop === 'cases') { got = null; tab = 'cases'; draw(); } else if (d.shop === 'close') close();
  });
  addEventListener('keydown', e => { if (e.key !== 'Escape' || !box.open) return; if (busy) { finishSpin(); draw(); } else close(); });
  box.addEventListener('close', () => { behind(false); ui(true); const b = document.querySelector('[data-open=shop]'); if (b) b.focus(); });
  addEventListener('storage', e => { if (e.key === 'ccShop' && box.open && !busy) draw(true); });

  /* the way in: a button on the home screen. The 3D scene behind the open shop rests */
  homeHTML = (f => () => { load(); const n = ready(); return f().replace('<p id="msg"', () => `<button class="toshop" data-open="shop"><span>Case shop${n ? `<small>${n} to collect</small>` : ''}</span>${amount(S.coins)}</button><p id="msg"`); })(homeHTML);
  render = (f => ms => { if (!box.open) f(ms); })(render);
  document.addEventListener('click', e => { if (e.target.closest('[data-open=shop]')) show(); });
  load(); if (!G.g) ui(true);
  /* for the hub. earn(n) adds coins; spend(n) takes them and says whether there were enough; buyCase(c, n) pays for n cases (one if left out), a number for weapon
      cases or the id of a knife case or a hub case, and saves what was in them, returning { c, d: the item, id: its place in the inventory, all: every { d, id } }, or null */
  const spend = n => { n = Math.ceil(n); load(); if (!(n >= 0) || S.coins < n) return false; S.coins -= n; save(); return true; };
  const buyCase = take;
  return { MOST, fastHTML, setFast, get fast() { return quick; }, show, pic: c => (photos(), pic(c)), get coins() { return load().coins; }, worth, price, HARD, open1, take, title, earn, spend, buyCase, has, once, amount };
})();
