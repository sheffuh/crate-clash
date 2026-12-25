/* Crate Clash daily trivia: five questions a day for 500 shop coins. Load after shop.js.
   A missed question comes back at the end, so everyone who finishes earns the full amount.
   The day's progress is kept in localStorage.ccDaily, and goes along with an account (account-store.js). Without one, clearing the browser's data, a private
   window, another device or a changed clock can therefore earn the coins again. Nothing here is sent to a room. */
'use strict';
const Daily = (() => {
  const PAY = 500;
  /* days since 1970 by the player's own calendar, so that a new set starts at their midnight */
  const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  /* the same five questions for everybody on one day, easiest first and each from its own category. The categories take turns, and
     each list is walked in a fixed mixed order, so nothing repeats until a list runs out */
  const LEVELS = ['easy', 'easy', 'medium', 'medium', 'hard'], ALL = LEVELS.length;
  const order = shuffle(Object.values(TRIVIA.cats), rng(2612)).map((c, i) => Object.fromEntries(TRIVIA.levels.map((v, k) => [v, shuffle([...c[v]], rng(hash(i * 3 + k, 2612)))])));
  const N = order.length, STEP = Math.floor(N / ALL);
  const questions = d => LEVELS.map((v, i) => { const l = order[(d + i * STEP) % N][v], per = LEVELS.filter(x => x === v).length, nth = i - LEVELS.indexOf(v); return l[(Math.floor((d + i * STEP) / N) * per + nth) % l.length]; });

  /* ---------- saved: { day, left: numbers of the questions still to answer }. Read again before every change, for two open tabs ---------- */
  let D = null, kept = true;
  function load() {
    let q = D; if (kept) try { q = JSON.parse(localStorage.ccDaily || 'null'); } catch { }
    const d = today(), good = q && q.day === d && Array.isArray(q.left) && q.left.every(i => Number.isInteger(i) && i >= 0 && i < ALL);
    return D = good ? { day: d, left: [...new Set(q.left)] } : { day: d, left: [...Array(ALL).keys()] };
  }
  function save() { try { localStorage.ccDaily = JSON.stringify(D); kept = true; } catch { kept = false; } }
  const done = () => !load().left.length;

  /* ---------- screen ---------- */
  const box = document.createElement('dialog'); box.id = 'daily'; box.setAttribute('aria-label', 'Daily trivia'); document.body.append(box);
  let cur = null, won = false; /* cur: the question on screen { day, i, q, opt, pick } */
  const coins = n => `<span class="amt"><i class="coin" aria-hidden="true"></i>${n.toLocaleString('en-US')}<span class="sr"> coins</span></span>`;
  function next() { load(); if (!D.left.length) { cur = null; return; } const i = D.left[0], q = questions(D.day)[i]; cur = { day: D.day, i, q, opt: shuffle(q.slice(1), Math.random), pick: -1 }; }
  function body() {
    if (!cur) return `<h2>${won ? 'All five right' : 'Done for today'}</h2><p class="lead">${won ? `${PAY} coins are in your balance. ` : ''}Five new questions arrive at midnight.</p><p>You have ${coins(Shop.coins)}</p><div class="acts"><button class="big" data-daily="shop">Open a case</button><button class="big alt" data-daily="close">Done</button></div>`;
    const said = cur.pick >= 0, ok = said && cur.opt[cur.pick] === cur.q[1], n = ALL - D.left.length;
    return `<p class="lead">Answer five questions to earn ${PAY} coins. A question you miss comes back at the end.</p>
    <p class="step"><span>${n} of ${ALL} right</span><span class="bar"><i style="width:${n / ALL * 100}%"></i></span></p><p class="topic">${esc(cur.q.cat)}, ${cur.q.level}</p><h2 id="dailyq">${esc(cur.q[0])}</h2>
    <div class="answers" role="group" aria-labelledby="dailyq">${cur.opt.map((o, i) => `<button data-answer="${i}" ${said ? 'disabled' : ''} class="${!said ? '' : o === cur.q[1] ? 'right' : i === cur.pick ? 'wrong' : 'rest'}"><i aria-hidden="true">${i + 1}</i>${esc(o)}</button>`).join('')}</div>
    <div class="after"><p role="status">${!said ? '' : ok ? 'Correct.' : `The answer is ${esc(cur.q[1])}. This one will come back.`}</p>${said ? `<button class="big" data-daily="next">${D.left.length ? 'Next question' : `Collect ${PAY} coins`}</button>` : ''}</div>`;
  }
  function draw() {
    box.innerHTML = `<header><h1>Daily trivia</h1><button data-daily="close">Close</button></header><section>${body()}</section>${kept ? '' : '<p class="fine">This browser is not saving data, so today\'s progress lasts only until you close the page.</p>'}`;
    const e = box.querySelector('[data-daily=next],[data-daily=shop]') || box.querySelector('[data-answer]'); if (e) e.focus({ preventScroll: true });
  }
  function answer(i) {
    if (!cur || cur.pick >= 0 || !(i < cur.opt.length)) return; load();
    if (D.day !== cur.day || !D.left.includes(cur.i)) { next(); return draw(); } /* midnight passed, or another tab got here first */
    cur.pick = i; const ok = cur.opt[i] === cur.q[1]; D.left = D.left.filter(v => v !== cur.i); if (!ok) D.left.push(cur.i); save();
    /* paid with the last right answer, not with the button, so closing the page then loses nothing */
    if (ok && !D.left.length) { won = true; Shop.earn(PAY); }
    ok ? Snd.coin(D.left.length ? 1 : 3) : Snd.hit(); draw();
  }

  const behind = on => { for (const id of ['panel', 'tools', 'hud']) $(id).inert = on; };
  function show() { if (G.g || box.open) return; won = false; next(); behind(true); box.show(); draw(); }
  function close() { if (box.open) box.close(); }
  box.addEventListener('close', () => { if ($('shop').open) return; /* Open a case */ behind(false); ui(true); const b = document.querySelector('[data-open=daily]'); if (b) b.focus(); });
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.answer) answer(+d.answer); else if (d.daily === 'next') { next(); draw(); } else if (d.daily === 'close') close(); else if (d.daily === 'shop') { close(); Shop.show(); }
  });
  /* first in line for keys, so that nothing behind the questions reacts to them */
  addEventListener('keydown', e => {
    if (!box.open) return; const m = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
    if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } else if (m && !e.repeat) { e.stopImmediatePropagation(); answer(m[1] - 1); }
  }, true);

  /* the way in: a button on the home screen. A match that starts closes it, and the 3D scene behind it rests */
  homeHTML = (f => () => f().replace('<p id="msg"', () => `<button class="toshop" data-open="daily"><span>Daily trivia</span>${done() ? '<small>Done, back at midnight</small>' : `<span class="earn">Earn ${coins(PAY)}</span>`}</button><p id="msg"`))(homeHTML);
  phaseCheck = (f => () => { f(); if (G.g) close(); })(phaseCheck);
  render = (f => ms => { if (!box.open) f(ms); })(render);
  document.addEventListener('click', e => { if (e.target.closest('[data-open=daily]')) show(); });
  if (!G.g) ui(true);
  return { show, done, questions, PAY };
})();
