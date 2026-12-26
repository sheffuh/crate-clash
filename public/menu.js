/* Crate Clash menu: one panel with tabs, opened by the Menu button or Escape on every screen, or by O in the hub and the arena.
   Escape closes whatever is open first. Only when nothing is, it opens the menu.
   It holds the ride picker and the settings. Load after items.js and riding.js.

   Another file can add its own tab, loaded after this one:
     Menu.tab({ id: 'look', name: 'Character', at: 1, html: () => '...', click(id, button) { }, input(id, element) { }, key(code) { }, open(box) { }, close() { } });
       at      its place in the row of tabs; Rides is 0 and Settings is 9
       part    instead of `at`: the id of the tab this is a page of. It gets no button in the row, and is opened with Menu.show
       html    drawn when the tab opens and after every click. Buttons and inputs in it carry data-menu="id"
       click   a button was pressed (its own data-... values are on `button`)      input   a slider, checkbox or select changed. This does not redraw
       key     a key was pressed while the tab is open
       open    runs after each drawing, with the element that holds the tab       close   the player went to another tab or closed the menu
     Menu.show('look') opens the menu on that tab, Menu.show() on the last one, Menu.draw() draws it again.

   Settings (localStorage.ccSet) are read with:
     Settings.look(byTouch)          how much faster than normal the camera turns in the hub and on rides
     Settings.aim(byTouch, zoom)     the same for aiming; zoom 0 to 1 is how far the player has aimed down the sights
     Settings.up                     1, or -1 when looking up and down is inverted */
'use strict';
const Settings = (() => {
  const LOW = .2, HIGH = 3, START = { lookMouse: 1, aimMouse: 1, zoomMouse: 1, lookTouch: 1, aimTouch: 1, zoomTouch: 1, invert: false, lock: true, first: false, duels: true }, fit = v => clamp(Math.round(v * 20) / 20, LOW, HIGH);
  const read = () => {
    const o = { ...START }; let q = null; try { q = JSON.parse(localStorage.ccSet || 'null'); } catch { }
    if (q && typeof q === 'object') { for (const k in START) if (typeof START[k] === 'number' ? Number.isFinite(q[k]) : typeof q[k] === 'boolean') o[k] = typeof q[k] === 'number' ? fit(q[k]) : q[k]; }
    else try { o.aimMouse = o.aimTouch = [.6, 1, 1.6][JSON.parse(localStorage.ccArena || '{}').aim] || 1; } catch { } /* the arena's old slow, normal and fast */
    return o;
  };
  let now = read(); addEventListener('storage', e => { if (e.key === 'ccSet') { now = read(); Menu.draw(); } });
  const save = () => { try { localStorage.ccSet = JSON.stringify(now); } catch { } };
  return {
    LOW, HIGH, get: k => now[k], set(k, v) { if (!(k in START)) return; now[k] = typeof START[k] === 'number' ? fit(+v || 1) : !!v; save(); }, reset() { now = { ...START, invert: now.invert, lock: now.lock, first: now.first, duels: now.duels }; save(); },
    look: t => now[t ? 'lookTouch' : 'lookMouse'], aim: (t, zoom = 0) => now[t ? 'aimTouch' : 'aimMouse'] * lerp(1, now[t ? 'zoomTouch' : 'zoomMouse'], zoom), get up() { return now.invert ? -1 : 1; }
  };
})();

const Menu = (() => {
  const dlg = document.createElement('dialog'), btn = document.createElement('button'), tabs = []; let cur = '', shut = null;
  dlg.id = 'menu'; dlg.setAttribute('aria-labelledby', 'menuh'); document.body.append(dlg);
  btn.id = 'menub'; btn.innerHTML = '<i aria-hidden="true"></i><span>Menu</span>'; btn.setAttribute('aria-label', 'Menu'); $('tools').insertBefore(btn, $('quit'));

  const tab = t => { tabs.push(t); tabs.sort((a, b) => (a.at || 0) - (b.at || 0)); if (dlg.open) draw(); }, find = id => tabs.find(t => t.id === id);
  const leave = () => { const t = shut; shut = null; if (t && t.close) t.close(); };
  function draw() {
    if (!dlg.open) return; const t = find(cur), old = $('menubox'), same = old && old.dataset.tab === cur, top = same ? old.scrollTop : 0, a = dlg.contains(document.activeElement) ? document.activeElement : null, had = a && a.dataset.menu !== undefined && ['menu', 'id'].map(k => a.dataset[k]), was = a && a.dataset.tabto;
    dlg.innerHTML = `<header><h2 id="menuh">Menu</h2><button data-tabto="" autofocus>Close</button></header><div class="seg" role="group" aria-label="Part of the menu">${tabs.filter(q => !q.part).map(q => `<button data-tabto="${q.id}" aria-pressed="${q.id === (t.part || t.id)}">${esc(q.name)}</button>`).join('')}</div><div id="menubox" data-tab="${cur}">${t.html()}</div>`;
    const box = $('menubox'); box.scrollTop = top; if (had) { const e = [...box.querySelectorAll('[data-menu]')].find(b => b.dataset.menu === had[0] && b.dataset.id === had[1]) || dlg.querySelector(`[data-tabto="${cur}"]`); if (e) e.focus({ preventScroll: true }); } else { /* keys only reach the menu while something in it has the focus */ const e = dlg.querySelector(`[data-tabto="${was || ''}"]`); if (e) e.focus({ preventScroll: true }); }
    shut = t; if (t.open) t.open(box);
  }
  function show(id) {
    if (find(id)) { if (id !== cur) leave(); cur = id; } else if (!find(cur)) cur = tabs[0].id;
    if (!dlg.open) { if (document.querySelector('dialog[open]')) return; if (document.pointerLockElement) document.exitPointerLock(); dispatchEvent(new Event('blur')); /* lets go of every key and finger the game thinks is down */ clearInput(); dlg.showModal(); } draw();
  }
  /* Escape. With a locked mouse the browser keeps the key for itself and only tells the page that the lock ended, so mouselook.js and
     arena.js call this then. Should the key arrive as well, it must not close the menu it just opened */
  let escAt = -999; const byEscape = () => { if (dlg.open || document.querySelector('dialog[open]')) return; escAt = performance.now(); show(); };
  const shuts = () => { const ph = document.body.dataset.ph, m = Hub.mode; return ph === 'arena' ? !!document.querySelector('#arena .arbag,#arena .arduel') : ph === 'show' && (!!document.querySelector('#hubsheet,#showbag') || !!m && !m.noExit && Look.desk()); };
  addEventListener('keydown', e => {
    if (e.code !== 'Escape' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (dlg.open) { if (e.repeat || performance.now() - escAt < 250) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    if (e.repeat || document.querySelector('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || shuts()) return; e.preventDefault(); e.stopImmediatePropagation(); byEscape();
  }, true);
  btn.addEventListener('click', () => { btn.blur(); show(); });
  dlg.addEventListener('close', () => { leave(); clearInput(); });
  for (const n of ['keydown', 'keyup']) dlg.addEventListener(n, e => { e.stopPropagation(); if (n !== 'keydown' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT/.test(e.target.tagName)) return; const t = find(cur); if (e.code === 'KeyO') dlg.close(); else if (t && t.key) t.key(e.code); });
  dlg.addEventListener('click', e => {
    if (e.target === dlg) return dlg.close(); const b = e.target.closest('button'); if (!b) return; const { tabto, menu } = b.dataset;
    if (tabto === '') return dlg.close(); if (tabto) return show(tabto); if (menu === undefined) return; const t = find(cur); if (t.click) t.click(menu, b); if (find(cur) === t) draw();
  });
  dlg.addEventListener('input', e => { const t = find(cur), id = e.target.dataset.menu; if (id !== undefined && t.input) t.input(id, e.target); });
  /* first in line, because the arena keeps every key to itself */
  addEventListener('keydown', e => { if (e.code !== 'KeyO' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !/^(show|arena)$/.test(document.body.dataset.ph) || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; const layer = document.elementFromPoint(innerWidth / 2, innerHeight / 2); if (layer && layer.closest('#shop,#daily,#casino,#poker')) return; e.preventDefault(); e.stopImmediatePropagation(); show(); }, true);

  /* ---------- rides: the switcher behind the hub's Rides button. The one in use is what R gets on ---------- */
  const riding = () => Riding.hub && Riding.hub.on(), inHub = () => !!Riding.hub && typeof Hub !== 'undefined' && !!Hub.me && document.body.dataset.ph === 'show';
  tab({
    id: 'rides', name: 'Rides', at: 0,
    html() {
      const on = Items.active('ride'), seen = new Map(); for (const q of Items.mine('ride')) if (!seen.has(q.key) || on && q.id === on.id) seen.set(q.key, q); const l = [...seen.values()].sort((a, b) => b.k - a.k || b.v - a.v);
      if (!l.length) return '<p class="fine">You have no rides yet. Skateboards, cars, bikes, mounts and dragons come out of the ride cases in the case shop.</p><button data-menu="shop">Open the case shop</button>';
      const free = inHub() && (!Hub.mode || riding());
      return `<p class="fine">${on ? `Your ride is <b>${esc(Items.look(on).name)}</b>.` : 'No ride picked.'} ${riding() ? 'Pick another to switch to it now.' : on ? 'Pick another to switch.' : 'Pick the one you want to use in the hub.'}</p>${free && on ? `<div class="menuacts first"><button class="big" data-menu="ride">${riding() ? 'Get off' : 'Get on'}${touch ? '' : ' (R)'}</button></div>` : ''}<ul class="ridelist">${l.map(q => { const v = Items.look(q), mine = !!on && on.key === q.key; return `<li style="--c:${v.colour}"><button data-menu="use" data-id="${esc(q.id)}" aria-pressed="${mine}"><img alt="" src="${v.img}"><b>${esc(v.name)}</b><small>${mine ? 'Equipped' : v.rare}</small></button></li>`; }).join('')}</ul>
      <div class="menuacts">${on ? '<button data-menu="none">Unequip</button>' : ''}<button data-menu="shop">Get more rides</button></div>`;
    },
    key(code) { const b = code === 'KeyR' && dlg.querySelector('[data-menu=ride]'); if (b) b.click(); else if (code === 'KeyT') dlg.close(); },
    click(id, b) { if (id === 'use') { Items.use('ride', b.dataset.id); Snd.jump(); } else if (id === 'none') Items.use('ride', null); else if (id === 'ride') { dlg.close(); Riding.hub.toggle(); } else if (id === 'shop') { dlg.close(); if (typeof Shop !== 'undefined') Shop.show(); } }
  });

  /* ---------- settings ---------- */
  const SLIDE = [['look', 'Looking around', 'The camera in the hub and on rides'], ['aim', 'Aiming', 'The practice range, 1v1 and beer pong'], ['zoom', 'Aiming down sights', 'On top of the aiming speed']];
  const num = v => v.toFixed(2) + 'x', say = v => v === 1 ? 'Normal, ' + num(v) : num(v);
  const slider = (k, name, note) => { const v = Settings.get(k); return `<div class="slide"><label for="set-${k}">${name}<small>${note}</small></label><output for="set-${k}">${num(v)}</output><input type="range" id="set-${k}" data-menu="${k}" min="${Settings.LOW}" max="${Settings.HIGH}" step=".05" value="${v}" aria-valuetext="${say(v)}"></div>`; };
  tab({
    id: 'settings', name: 'Settings', at: 9,
    html() {
      const fine = matchMedia('(any-pointer:fine)').matches || !touch, finger = touch || navigator.maxTouchPoints > 0, part = (h, s) => `<h3>${h}</h3>${SLIDE.map(([k, n, d]) => slider(k + s, n, d)).join('')}`, l = [fine && part('Mouse sensitivity', 'Mouse'), finger && part('Touch sensitivity', 'Touch')].filter(Boolean);
      return `${(touch ? l.reverse() : l).join('')}${typeof Crosshair !== 'undefined' ? '<h3>Crosshair</h3><button data-menu="cross">Change crosshair</button>' : ''}${Gfx.setQuality ? `<h3>Graphics</h3><div class="seg" role="group" aria-label="Graphics">${['auto', 'high', 'medium', 'low'].map(q => `<button data-menu="quality" data-id="${q}" aria-pressed="${Gfx.qualityPick === q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}</div>` : ''}<h3>Other</h3><label class="tick"><input type="checkbox" data-menu="invert"${Settings.get('invert') ? ' checked' : ''}>Invert looking up and down</label>${fine ? `<label class="tick"><input type="checkbox" data-menu="lock"${Settings.get('lock') ? ' checked' : ''}>Move the camera without clicking (hub)</label>` : ''}<label class="tick"><input type="checkbox" data-menu="first"${Settings.get('first') ? ' checked' : ''}>First person view (hub)</label><label class="tick"><input type="checkbox" data-menu="duels"${Settings.get('duels') ? ' checked' : ''}>Let people challenge me to a 1v1 (hub)</label><label class="tick"><input type="checkbox" data-menu="sound"${Snd.on ? ' checked' : ''}>Sound</label><div class="menuacts"><button data-menu="reset">Reset sensitivity</button></div><p class="fine">Saved in this browser. 1.00x is the normal speed.</p>`;
    },
    click(id, b) { if (id === 'reset') Settings.reset(); else if (id === 'cross') show('cross'); else if (id === 'quality') Gfx.setQuality(b.dataset.id); },
    input(id, el) {
      if (id === 'sound') { if (el.checked !== Snd.on) muteUI(Snd.toggle()); return; } if (id === 'invert' || id === 'lock' || id === 'first' || id === 'duels') return Settings.set(id, el.checked);
      Settings.set(id, el.value); const v = Settings.get(id); el.setAttribute('aria-valuetext', say(v)); el.closest('.slide').querySelector('output').textContent = num(v);
    }
  });
  return { tab, show, escape: byEscape, draw, close: () => dlg.close(), get open() { return dlg.open; } };
})();
