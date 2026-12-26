/* Crate Clash mouse look: in the hub the mouse is locked to the game, so moving it turns the camera without holding a button.
   Load after showroom.js and menu.js. The checkbox for it is in the Settings tab (Settings.get('lock')). Phones are not affected.
     Q frees the mouse, and Escape frees it and opens the menu. Q, a click on the world, or closing a panel locks it again.
     While it is locked, a click uses what is in front of the player, like E, or else fires what they hold (shoot.js).
   The mouse is let go by itself whenever there is something to click: a panel, a dialog, a full screen game, or a Hub.take mode
   with its own pointer(), covers, noStick, or buttons in its hud. A mode can decide for itself with look: true or look: false.
     Look.desk()   the player is at something that needs the cursor, such as a table game
     Look.locked   the mouse turns the camera now      Look.hint()   the line of help for the bottom of the hub */
'use strict';
const Look = (() => {
  const SPEED = .0035, able = !!pad.requestPointerLock, locked = () => able && document.pointerLockElement === pad; let freed = false, mine = false, asking = false, told = false;
  const desk = () => { const m = Hub.mode; return !!m && !!(m.look === undefined ? m.pointer || m.covers || m.noStick : !m.look) || !!document.querySelector('.hubhud [data-hub]'); };
  const wanted = () => {
    if (!able || touch || !Settings.get('lock') || !Show.on || document.body.dataset.ph !== 'show' || document.querySelector('dialog[open],#showbag') || /INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName)) return false;
    if (desk() || document.querySelector('#hubsheet')) return false;
    const top = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !top || top === pad || !!top.closest('#show,#toast,#wait'); /* a full screen game covers the middle */
  };
  function lock() {
    if (asking || locked() || !document.hasFocus()) return; asking = true; const done = () => { asking = false; };
    try { const p = pad.requestPointerLock(); if (p && p.then) p.then(done, done); else setTimeout(done, 300); } catch { done(); } /* refused right after Esc or without a key or click: the next one tries again */
  }
  const free = () => { if (locked()) { mine = true; document.exitPointerLock(); } }; /* the browser can tell of it late, so remember who ended the lock */
  /* follows whatever opens and closes. Browsers let a page that let go of the mouse by itself take it back without a click */
  function sync() { if (!wanted()) free(); else if (!freed) lock(); }
  setInterval(sync, 100);

  const redraw = () => { if (Show.on) Show.ui(true); };
  document.addEventListener('pointerlockchange', () => {
    const own = mine; mine = false; if (locked()) { freed = false; if (!told) { told = true; setTimeout(() => { if (locked()) toast('The mouse moves the camera. Press Q to free it.'); else told = false; }, 4500); /* after the welcome message */ } } else if (!own && !freed && document.hasFocus() && wanted()) Menu.escape(); /* not Q and not this file, so it was Escape */ redraw();
  });
  addEventListener('keydown', e => {
    if (e.code !== 'KeyQ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !wanted()) return; e.preventDefault(); e.stopImmediatePropagation(); if (locked()) { freed = true; free(); } else { freed = false; lock(); } redraw();
  }, true);
  pad.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button === 2 || !wanted()) return; if (!locked()) { freed = false; lock(); } else if (e.button === 0 && (Hub.mode || !Hub._.live.thing) && Shoot.press('mouse')) return; else if (e.button === 0 && !Hub.mode) Hub.use();
  });
  document.addEventListener('mousemove', e => {
    if (!locked() || !wanted()) return; const v = Hub.view, k = Settings.look(false) * SPEED, x = clamp(e.movementX, -400, 400), y = clamp(e.movementY, -400, 400);
    v.yaw -= x * k; v.pitch = clamp(v.pitch + y * k * .65 * Settings.up, ...Hub.view.range);
  });
  return { desk, get locked() { return locked(); }, hint: () => locked() ? 'mouse to look, Q to free it' : able && Settings.get('lock') ? 'Q or click to look' : 'drag to look' };
})();
