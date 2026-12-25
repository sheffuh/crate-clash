/* Crate Clash accounts, the screens: signing up, logging in, a forgotten password, and the notice when another device takes over.
   account-store.js does the work. Load last. Playing without an account stays possible, and without a database on the server nothing here is shown. */
'use strict';
(() => {
  const dlg = document.createElement('dialog'), wait = document.createElement('dialog'); dlg.id = 'account'; dlg.setAttribute('aria-labelledby', 'acch'); wait.id = 'accwait'; wait.setAttribute('aria-labelledby', 'accwh'); document.body.append(dlg, wait);
  const WHY = {
    net: 'The server did not answer. Check your connection and try again.', down: 'Accounts are not reachable right now. Your skins are still in this browser. Try again in a moment.', busy: 'Many people are logging in right now. Try again in a moment.', wait: 'Too many tries. Wait 15 minutes and try again.',
    name: 'A username has 3 to 14 letters, numbers or underscores.', badname: 'Please choose another username.', taken: 'That username is taken.', short: 'A password needs at least 8 characters.', weak: 'That password is too easy to guess.', wrong: 'The username or password is not right.', code: 'The username or recovery code is not right.',
    full: 'Your account and this browser together have more than 5,000 skins, which does not fit. Sell some first, or leave these in this browser.', room: 'This browser is not letting the game save.', unsaved: 'Your latest changes are not saved to your account yet. Try again in a moment.', out: 'Please log in again.', bad: 'The save in this browser could not be read.'
  }, why = r => r.off ? 'This site has no accounts right now.' : WHY[r.why] || 'That did not work. Try again in a moment.';
  let view = 'signup', note = '', busy = false, code = '', choice = null, typed = '';
  /* logging in and out loads the page again, so not in the middle of something */
  const placed = () => !G.g && !Show.on, many = (n, w) => n.toLocaleString('en-US') + ' ' + w + (n === 1 ? '' : 's'), state = () => Account.phase === 'off' ? '' : Account.phase === 'out' ? 'Not saving. Log in again' : Account.trouble === 'bad' ? 'Not saved: something is wrong with this save' : Account.trouble ? 'Not saved yet, trying again' : Account.saved ? 'Saved to your account' : 'Saving...';

  const field = (id, label, type, auto, more = '') => `<label for="${id}">${label}</label><input id="${id}" type="${type}" autocomplete="${auto}" ${more}>`, nameField = () => field('accn', 'Username', 'text', 'username', `maxlength="14" autocapitalize="none" spellcheck="false" value="${esc(typed)}"`), say = () => `<p class="accnote" role="status">${esc(note)}</p>`;
  const PASS = 'maxlength="200"', two = `<div class="seg" role="group" aria-label="Account">${[['signup', 'Sign up'], ['login', 'Log in']].map(([k, t]) => `<button data-acc="${k}" data-tab>${t}</button>`).join('')}</div>`;
  const VIEW = {
    signup: () => ['Your account', `${two}<p class="lead">Your skins, coins and items come along, and you can play with them on any device.</p><form id="accup">${nameField()}${field('accp', 'Password, at least 8 characters', 'password', 'new-password', PASS)}<button class="big">Sign up</button></form>${say()}<p class="fine">No email needed. Pick a password you don't use anywhere else.</p>`],
    login: () => ['Your account', `${Account.name ? '<p class="lead">You were logged out. Log in again to keep saving to your account.</p>' : two}<form id="accin">${nameField()}${field('accp', 'Password', 'password', 'current-password', PASS)}<button class="big">Log in</button></form>${say()}<button class="acclink" data-acc="reset">I forgot my password</button>${Account.name ? ' <button class="acclink" data-acc="forget">Play without the account</button>' : ''}`],
    reset: () => ['New password', `<p class="lead">Enter the recovery code you got when you signed up. It ends every other login.</p><form id="accre">${nameField()}${field('accc', 'Recovery code', 'text', 'off', 'maxlength="40" autocapitalize="characters" spellcheck="false"')}${field('accq', 'New password, at least 8 characters', 'password', 'new-password', PASS)}<button class="big">Set new password</button></form>${say()}<p class="fine">Without the code the account cannot be opened again: there is no email address to send a link to.</p><button class="acclink" data-acc="login">Back</button>`],
    code: () => ['Keep this code', `<p>This recovery code is the only way back in if you forget your password. Write it down or take a screenshot. It is not shown again.</p><b class="acccode" id="acccode">${esc(code)}</b><div class="accbtns"><button data-acc="copy">Copy the code</button><button class="big" data-acc="kept">I saved it</button></div>${say()}`],
    choose: () => { const g = choice.choose, what = [g.skins && many(g.skins, 'item'), g.coins && many(g.coins, 'coin')].filter(Boolean).join(' and ') || 'something'; return ['Skins in this browser', `<p>You also have ${what} in this browser from playing without an account.</p><div class="accbtns">${g.open ? '' : '<button class="big" data-acc="add">Add them to my account</button>'}<button class="${g.open ? 'big' : ''}" data-acc="leave">Leave them in this browser</button></div>${say()}<p class="fine">${g.open ? 'They cannot be added yet, because a trade or bet with them is still open. ' : ''}What you leave here comes back when you log out.</p>`]; },
    me: () => [esc(Account.name), `<p class="lead">${esc(state())}.</p><div class="accbtns"><button class="big alt" data-acc="logout">Log out</button></div>${say()}<h3>Change password</h3><form id="accpw"><input type="text" autocomplete="username" value="${esc(Account.name)}" hidden>${field('accp', 'Password now', 'password', 'current-password', PASS)}${field('accq', 'New password, at least 8 characters', 'password', 'new-password', PASS)}<button>Change password</button></form><h3>Delete account</h3><p class="fine">This deletes the account with every skin, coin and item in it, for good.</p><form id="accdel">${field('accd', 'Password', 'password', 'current-password', PASS)}<button>Delete my account</button></form>`]
  };
  function draw() {
    if (!dlg.open) return; const old = document.activeElement, id = dlg.contains(old) && (old.id || old.dataset.acc && `[data-acc="${old.dataset.acc}"]`), kept = [...dlg.querySelectorAll('input[id]')].map(e => [e.id, e.value]), same = dlg.dataset.view === view, [head, html] = VIEW[view]();
    dlg.dataset.view = view; dlg.innerHTML = `<header><h2 id="acch">${head}</h2>${view === 'code' || view === 'choose' ? '' : '<button data-acc="close">Close</button>'}</header>${html}`; for (const b of dlg.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.acc === view);
    if (same) for (const [k, v] of kept) if ($(k)) $(k).value = v; if (busy) for (const b of dlg.querySelectorAll('button')) b.disabled = true;
    const e = id && (id[0] === '[' ? dlg.querySelector(id) : $(id)); if (e && !e.disabled) e.focus(); else if (!same) { const f = dlg.querySelector('input:not([hidden]),.big'); if (f) f.focus(); }
  }
  const go = v => { view = v; note = ''; draw(); };
  function open() { if (dlg.open || !Account.able) return; if (!placed()) return toast(Show.on ? 'Leave the hub first' : 'Finish your match first'); note = ''; typed = Account.name || typed || (/^\w{3,14}$/.test(Me.n) ? Me.n : ''); view = Account.phase === 'on' || Account.phase === 'check' ? 'me' : Account.name ? 'login' : 'signup'; dlg.showModal(); draw(); }
  /* runs one request with the buttons off, and shows what went wrong */
  async function run(f, done) { if (busy) return; busy = true; note = ''; draw(); let r; try { r = await f(); } catch (e) { console.error(e); r = { why: 'error' }; } busy = r && r.moving ? true : false; if (r && (r.why || r.off)) { note = why(r); draw(); } else if (!r.moving) { done(r); draw(); } else { note = 'Loading...'; draw(); } }

  const val = id => $(id) ? $(id).value : '', SEND = {
    accup() { typed = val('accn').trim(); const p = val('accp'); run(() => Account.signup(typed, p), r => { code = r.code; view = 'code'; Me.n = r.n; save(); if (!G.g) ui(true); }); },
    accin() { typed = val('accn').trim(); const p = val('accp'); run(() => Account.login(typed, p), r => { if (r.choose) { choice = r; view = 'choose'; } else { dlg.close(); toast('You are logged in'); } }); },
    accre() { typed = val('accn').trim(); const c = val('accc'), q = val('accq'); run(() => Account.reset(typed, c, q), r => { code = r.code; view = 'code'; }); },
    accpw() { const p = val('accp'), q = val('accq'); run(() => Account.password(p, q), () => { $('accp').value = $('accq').value = ''; note = 'Your password is changed. Other devices have to log in again.'; }); },
    accdel() { const p = val('accd'), b = dlg.querySelector('#accdel button'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really delete everything?'; return; } run(() => Account.remove(p), () => { }); }
  };
  dlg.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); if (SEND[e.target.id]) SEND[e.target.id](); });
  dlg.addEventListener('click', e => {
    if (e.target === dlg && !['code', 'choose'].includes(view) && !busy) return dlg.close(); const b = e.target.closest('[data-acc]'); if (!b || busy) return; const d = b.dataset.acc; if ($('accn')) typed = val('accn').trim();
    if (d === 'close') dlg.close(); else if (['signup', 'login', 'reset'].includes(d)) go(d); else if (d === 'kept') { code = ''; if (Account.phase === 'on') { dlg.close(); toast('Your account is ready'); } else { go('login'); note = 'Log in with your new password.'; draw(); } }
    else if (d === 'copy') { const no = () => { note = 'Select the code above to copy it.'; draw(); }; try { navigator.clipboard.writeText(code).then(() => { note = 'Copied.'; draw(); }, no); } catch { no(); } }
    else if (d === 'add' || d === 'leave') run(async () => choice.go(d === 'add'), () => { }); else if (d === 'logout') run(() => Account.logout(), () => { });
    else if (d === 'forget') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Anything not saved is lost. Really?'; return; } Account.forget(); }
  });
  dlg.addEventListener('cancel', e => { if (busy || ['code', 'choose'].includes(view)) e.preventDefault(); }); dlg.addEventListener('close', () => { if (view === 'code' && code || view === 'choose' && !Account.moving && !Account.name) { dlg.showModal(); draw(); return; } clearInput(); });
  for (const box of [dlg, wait]) for (const n of ['keydown', 'keyup']) box.addEventListener(n, e => e.stopPropagation());
  document.addEventListener('click', e => { if (e.target.closest('[data-open=account]')) { if (Menu.open) Menu.close(); open(); } });

  /* ---------- in front of everything: while the server is asked whose turn it is, and when another device plays ---------- */
  let late = false, taking = false, wnote = ''; setTimeout(() => { late = true; cover(); }, 6000);
  function cover() {
    const p = Account.phase, on = p === 'gone' || Account.moving && !dlg.open || p === 'check' && !late, html = p === 'gone' && !Account.moving ? `<h2 id="accwh">Playing on another device</h2><p>${esc(Account.name)} is being used on another device. Everything up to then is saved.</p><button class="big" data-take ${taking ? 'disabled' : ''}>Play here instead</button><p class="accnote" role="status">${esc(wnote)}</p>` : '<h2 id="accwh">Getting your skins...</h2>';
    if (wait.was !== html) { wait.was = html; wait.innerHTML = html; } if (on && !wait.open) { for (const d of document.querySelectorAll('dialog[open]')) if (d.matches(':modal')) d.close(); if (document.pointerLockElement) document.exitPointerLock(); dispatchEvent(new Event('blur')); clearInput(); wait.showModal(); } else if (!on && wait.open) wait.close();
  }
  wait.addEventListener('cancel', e => e.preventDefault()); wait.addEventListener('close', () => setTimeout(cover, 0));
  wait.addEventListener('click', async e => { if (!e.target.closest('[data-take]') || taking) return; taking = true; wnote = ''; cover(); const r = await Account.claim(true); taking = false; if (r.why) wnote = why(r); cover(); });

  /* ---------- the ways in: the home screen and the menu ---------- */
  const row = () => !Account.able ? '' : `<button class="accrow${Account.phase === 'out' || Account.trouble ? ' warn' : ''}" data-open="account"><span>${Account.name ? esc(Account.name) : 'Log in or sign up'}</span><small>${Account.name ? state() : 'Save your skins'}</small></button>`;
  homeHTML = (f => () => f().replace('<label for="nick">', () => row() + '<label for="nick">'))(homeHTML);
  let tabbed = false, sig = ''; const addTab = () => { if (tabbed || !Account.able) return; tabbed = true; Menu.tab({ id: 'account', name: 'Account', at: 8, html: () => !Account.able ? '<p class="fine">This site has no accounts right now.</p>' : Account.name ? `<h3>${esc(Account.name)}</h3><p>${esc(state())}.</p><div class="menuacts"><button class="big alt" data-open="account">Log out or change password</button></div>` : '<p>Your skins are only in this browser. With an account you can play with them on any device.</p><div class="menuacts"><button class="big" data-open="account">Log in or sign up</button></div>' }); };
  function changed() {
    cover(); addTab(); if (Account.phase === 'off' && dlg.open && !busy) dlg.close(); const s = [Account.able, Account.phase, Account.name, state()].join(); if (s === sig) return; const was = sig; sig = s; if (!G.g) ui(true); if (Menu.open && $('menubox').dataset.tab === 'account') Menu.draw(); if (dlg.open && view === 'me' && !busy) { if (Account.phase === 'out') view = 'login'; draw(); }
    if (was && Account.phase === 'out' && was.split(',')[1] !== 'out') toast('You were logged out. Log in again to keep saving');
  }
  Account.on(changed); changed(); setInterval(changed, 1000);
})();
