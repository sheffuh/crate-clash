/* Crate Clash crosshair: the player's own crosshair, and the page in the menu where they change it. Load after menu.js.
   Kept in localStorage.ccCross, and in the player's account when they have one. Wherever people aim a gun, draw it once a frame with

     Crosshair.draw(cx, x, y, { spread, hit })
       cx      a 2D canvas      x, y   the point aimed at, in CSS pixels
       spread  how many pixels a shot can stray right now, so it opens up while running and firing. Players can turn that off
       hit     true for a moment after a hit, which turns it green

   Menu.show('cross') opens the page. */
'use strict';
const Crosshair = (() => {
  const SHAPES = [['cross', 'Cross'], ['t', 'T shape'], ['circle', 'Circle'], ['dot', 'Dot']], COLOURS = [['#ffffff', 'White'], ['#4dff4d', 'Green'], ['#36e0ff', 'Cyan'], ['#ffe14a', 'Yellow'], ['#ff9a2e', 'Orange'], ['#ff4b4b', 'Red'], ['#ff5ad9', 'Pink'], ['#111416', 'Black']];
  /* id: [name, lowest, highest, step, unit, the shapes that use it] */
  const RANGE = { len: ['Size', 1, 30, 1, ' px'], thick: ['Thickness', 1, 8, 1, ' px', 'cross t circle'], gap: ['Gap in the middle', 0, 20, 1, ' px', 'cross t'], alpha: ['Opacity', 20, 100, 5, '%'] };
  const TICK = { dot: ['Dot in the middle', 'cross t circle'], line: ['Dark outline'], move: ['Open up while running and shooting', 'cross t circle'] };
  const START = { shape: 'cross', col: '#ffffff', len: 7, thick: 2, gap: 5, alpha: 100, dot: false, line: true, move: true };
  const fit = (k, v) => { const [, lo, hi, st] = RANGE[k]; return clamp(Math.round(v / st) * st, lo, hi); }, uses = (l, s) => !l || l.split(' ').includes(s);
  const clean = q => { const o = { ...START }; if (!q || typeof q !== 'object') return o; if (SHAPES.some(s => s[0] === q.shape)) o.shape = q.shape; if (/^#[0-9a-f]{6}$/.test(q.col)) o.col = q.col; for (const k in RANGE) if (Number.isFinite(q[k])) o[k] = fit(k, q[k]); for (const k in TICK) if (typeof q[k] === 'boolean') o[k] = q[k]; return o; };
  const read = () => { let q = null; try { q = JSON.parse(localStorage.ccCross || 'null'); } catch { } return clean(q); };
  let now = read(); addEventListener('storage', e => { if (e.key === 'ccCross') { now = read(); Menu.draw(); } });
  const set = o => { now = clean({ ...now, ...o }); try { localStorage.ccCross = JSON.stringify(now); } catch { } };

  function draw(c, x, y, { spread = 0, hit = false } = {}) {
    const q = now, e = q.move ? Math.max(0, spread) : 0, w = q.thick, col = hit ? UI.go : q.col, edge = parseInt(q.col.slice(1, 3), 16) * .3 + parseInt(q.col.slice(3, 5), 16) * .59 + parseInt(q.col.slice(5), 16) * .11 < 60 && !hit ? '#eef1f0' : '#0d1011'; /* a dark one gets a light outline */
    c.save(); c.globalAlpha *= q.alpha / 100; c.lineCap = 'butt';
    if (q.shape === 'circle') { const r = Math.max(q.len + e, w / 2 + .5); c.beginPath(); c.arc(x, y, r, 0, TAU); if (q.line) { c.strokeStyle = edge; c.lineWidth = w + 2; c.stroke(); } c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
    const bars = [], a = q.gap + e, l = q.len; if (q.shape === 'cross' || q.shape === 't') { bars.push([x + a, y - w / 2, l, w], [x - a - l, y - w / 2, l, w], [x - w / 2, y + a, w, l]); if (q.shape === 'cross') bars.push([x - w / 2, y - a - l, w, l]); }
    if (q.line) { c.fillStyle = edge; for (const [X, Y, W, H] of bars) c.fillRect(X - 1, Y - 1, W + 2, H + 2); } c.fillStyle = col; for (const b of bars) c.fillRect(...b);
    const r = q.shape === 'dot' ? q.len / 2 : q.dot ? Math.max(1, w / 2) : 0; if (r) { if (q.line) { c.fillStyle = edge; c.beginPath(); c.arc(x, y, r + 1, 0, TAU); c.fill(); } c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    c.restore();
  }

  /* ---------- the page in the menu ---------- */
  let kick = 0, raf = 0, last = 0; const say = k => now[k] + RANGE[k][4];
  /* the real thing at its real size, over a light and a dark part, because a colour can vanish on one of them */
  function preview() {
    const cv = $('crossview'); if (!cv) return; const w = cv.clientWidth, h = cv.clientHeight, d = devicePixelRatio || 1; if (!w) return; if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#9fb4c4'; c.fillRect(0, 0, w, h); c.fillStyle = '#39424c'; c.fillRect(w / 2, 0, w / 2, h); c.fillStyle = '#6d7a58'; c.fillRect(0, h * .72, w / 2, h); c.fillStyle = '#23282d'; c.fillRect(w / 2, h * .72, w / 2, h);
    for (const x of [w / 6, w / 2, w * 5 / 6]) draw(c, x, h / 2, { spread: kick * 14 });
  }
  function shoot() { kick = 1; last = performance.now(); cancelAnimationFrame(raf); const f = t => { kick = Math.max(0, kick - Math.max(0, t - last) / 350); last = t; preview(); if (kick && $('crossview')) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
  Menu.tab({
    id: 'cross', name: 'Crosshair', part: 'settings',
    html() {
      const seg = SHAPES.map(([id, t]) => `<button data-menu="shape" data-id="${id}" aria-pressed="${now.shape === id}">${t}</button>`).join(''), own = !COLOURS.some(c => c[0] === now.col);
      return `<div class="crosstop"><canvas id="crossview" role="img" aria-label="Your crosshair, on light and dark"></canvas></div><h3>Shape</h3><div class="seg" role="group" aria-label="Shape">${seg}</div>
      <h3>Colour</h3><div class="crosscol">${COLOURS.map(([c, t]) => `<button data-menu="col" data-id="${c}" style="background:${c}" aria-label="${t}" aria-pressed="${now.col === c}"></button>`).join('')}<label class="${own ? 'on' : ''}">Other<input type="color" data-menu="own" value="${now.col}"></label></div>
      ${Object.entries(RANGE).filter(([, r]) => uses(r[5], now.shape)).map(([k, r]) => `<div class="slide"><label for="cross-${k}">${r[0]}</label><output for="cross-${k}">${say(k)}</output><input type="range" id="cross-${k}" data-menu="${k}" min="${r[1]}" max="${r[2]}" step="${r[3]}" value="${now[k]}" aria-valuetext="${say(k)}"></div>`).join('')}
      ${Object.entries(TICK).filter(([, t]) => uses(t[1], now.shape)).map(([k, t]) => `<label class="tick"><input type="checkbox" data-menu="${k}"${now[k] ? ' checked' : ''}>${t[0]}</label>`).join('')}
      <div class="menuacts"><button data-menu="back">Back to settings</button>${now.move && now.shape !== 'dot' ? '<button data-menu="shoot">Test shot</button>' : ''}<button data-menu="reset">Reset crosshair</button></div>`;
    },
    open: preview, close() { cancelAnimationFrame(raf); kick = 0; },
    click(id, b) { if (id === 'shape') set({ shape: b.dataset.id }); else if (id === 'col') set({ col: b.dataset.id }); else if (id === 'reset') set(START); else if (id === 'shoot') shoot(); else if (id === 'back') Menu.show('settings'); },
    input(id, el) {
      if (id === 'own') { set({ col: el.value.toLowerCase() }); for (const b of document.querySelectorAll('.crosscol button')) b.setAttribute('aria-pressed', b.dataset.id === now.col); el.parentNode.classList.toggle('on', !COLOURS.some(c => c[0] === now.col)); } else if (id in TICK) set({ [id]: el.checked }); else if (id in RANGE) { set({ [id]: +el.value }); el.setAttribute('aria-valuetext', say(id)); el.closest('.slide').querySelector('output').textContent = say(id); }
      preview();
    }
  });
  addEventListener('resize', preview);
  return { draw, set, get look() { return { ...now }; } };
})();
