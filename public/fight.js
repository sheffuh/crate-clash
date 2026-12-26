/* A 1v1 on the spot, anywhere in the hub: walk up to someone, challenge them, and once they say yes the two fight right there. Load after shoot.js.
   Nobody else can hurt them or be hurt; others see the fight, with a ring on the ground and the health over both heads. First to WINS rounds.
   Weapons and damage are the arena's (arena.js): skins change nothing, and everyone can use every kind of gun, a plain one if they own none.

   Shared as `du`:
     ['ask', id, n]                                   a challenge for the player with that id. n is its number
     ['ok', id, n, side, round, damage, x, z, ref]    in a fight with that id. side 0 asked and is the referee. damage: what they did to the
                                                      other this round, a running total, so a lost message never loses a hit. x, z: the middle of the ring
     ref, only from side 0: [phase, wins 0, wins 1, winner of the round or -1, x0, z0, x1, z1 where both start]
   Hits are decided on the shooter's page, as in the arena, so nothing of value may ever depend on who wins.

   Strangers meet here, so a challenge is easy to refuse and hard to repeat: it needs someone within a few steps, shows a small card that goes away
   by itself, and never takes the mouse or the keys. Whoever was refused or ignored can't ask that person again for a while, and someone who gets many
   challenges is left alone for some minutes. "Let people challenge me" in the settings turns them off. */
'use strict';
const Fight = window.Fight = (() => {
  const { sin, cos, min, max, hypot, atan2, abs, ceil, floor, PI } = Math, WINS = 3, COUNT = 3, LIMIT = 60, RING = 14, NEAR = 5, WAIT = 12, AGAIN = 45, sec = () => performance.now() / 1000, PH = ['sync', 'count', 'live', 'end', 'over'];
  const BUSY = ['sit', 'ride', 'sofa', 'bb', 'fb', 'ar', 'dap', 'du', 'pk']; let ask = null, offer = null, near = null, D = null, asked = 0, note = null, hurt = 0, sig = ''; const later = new Map(), quiet = new Map(), seen = new Map(); let refused = [];
  const nick = a => String(a && a.n || 'Someone').slice(0, 14), duOf = a => a && a.sh && Array.isArray(a.sh.du) ? a.sh.du : null, dist = a => hypot(a.x - Hub.me.x, a.z - Hub.me.z) + (abs(a.y - Hub.me.y) > 1.5 ? 99 : 0), here = a => !!a && Hub.people.includes(a), say = (t, c = UI.text, long = 1.7) => { note = { t, c, at: sec(), long }; };
  const agreed = v => !!v && v[0] === 'ok' && typeof v[1] === 'string' && Number.isInteger(v[2]) && (v[3] === 0 || v[3] === 1) && Number.isInteger(v[4]) && Number.isInteger(v[5]) && v[5] >= 0 && Number.isFinite(v[6]) && Number.isFinite(v[7]);
  const okRef = r => Array.isArray(r) && PH.includes(r[0]) && [r[1], r[2]].every(n => Number.isInteger(n) && n >= 0 && n <= WINS) && [-1, 0, 1].includes(r[3]) && r.slice(4, 8).length === 4 && r.slice(4, 8).every(Number.isFinite);

  /* ---------- challenging someone ---------- */
  /* two places facing each other around x, z that are level, free, and in sight of each other. turn makes each round start differently */
  function places(x, z, y, turn) {
    for (const d of [6, 4.5, 3, 1.6]) for (let i = 0; i < 12; i++) {
      const a = turn + i * PI / 12 * (i % 2 ? 1 : -1), p = [x + sin(a) * d, z + cos(a) * d], q = [x - sin(a) * d, z - cos(a) * d];
      if ([p, q].every(([X, Z]) => !Hub.collide({ x: X, y, z: Z }, .6) && abs(Hub.ground(X, Z, y + .3) - y) < .4) && Hub.sight([p[0], y + 1.4, p[1]], [q[0], y + 1.4, q[1]]) === 1) return [...p, ...q].map(v => Math.round(v * 100) / 100);
    } return null;
  }
  const middle = a => [(a.x + Hub.me.x) / 2, (a.z + Hub.me.z) / 2], room = a => { const [x, z] = middle(a); return places(x, z, Hub.me.y, atan2(a.x - Hub.me.x, a.z - Hub.me.z)); };
  function cancel() { if (ask) { ask = null; Hub.share('du', null); } }
  function challenge() {
    if (offer) return accept(); if (ask) { cancel(); return; } const a = near, me = Hub.me; if (!a || Hub.mode || D) return; const t = sec();
    if (t < (later.get(a.id) || 0)) return toast('Give ' + nick(a) + ' a moment before you ask again'); if (t - asked < 4) return toast('Not so fast'); if (!me.on || !room(a)) return toast('No room for a 1v1 here. Move to open, level ground.');
    asked = t; ask = { a, n: 1 + floor(Math.random() * 1e9), t }; Hub.share('du', ['ask', a.id, ask.n]); toast('You challenged ' + nick(a) + ' to a 1v1');
  }
  /* the challenge is over without a fight: they can't come right back, and too many of them in a row switch challenges off for a while */
  function dismiss(said) {
    if (!offer) return; const { a, n } = offer, t = sec(), q = quiet.get(a.id) || { times: 0 }; q.times++; q.till = t + (q.times > 1 ? 600 : AGAIN); quiet.set(a.id, q); refused = [...refused.filter(s => t - s < 120), t]; if (said) Hub.emit('duno', [a.id, n]); offer = null;
  }
  const calmNow = () => refused.length >= 3 && sec() - refused[refused.length - 1] < 180;
  function accept() {
    if (!offer || Hub.mode || D) return; const { a, n } = offer; if (!Hub.me.on || !room(a)) return toast('No room for a 1v1 here. Move to open, level ground.'); offer = null; cancel(); begin(a, n, 1, middle(a));
  }
  Hub.on('duno', (d, a) => { if (!ask || !Array.isArray(d) || d[0] !== Hub.id || d[1] !== ask.n || a !== ask.a) return; later.set(a.id, sec() + AGAIN); cancel(); toast(nick(a) + ' does not want to fight right now'); });

  /* ---------- the fight ---------- */
  const types = () => Object.keys(Arena.GUN);
  /* the best skin the player has of a kind, or a plain one to borrow */
  function skin(want) { const own = Show.state.bag.find(d => want(SKINS[d.s][0])); if (own) return own; let k = -1; SKINS.forEach((s, i) => { if (want(s[0]) && (k < 0 || (s[6] || 0) < (SKINS[k][6] || 0))) k = i; }); return { id: 'loan', key: SKINS[k][0] + '/' + SKINS[k][1], s: k, k: SKINS[k][6] | 0, w: 2, v: 0 }; }
  const blade = t => !Shoot.isGun(t) && Inspect.can(t), kind = () => SKINS[D.gun.s][0];
  function take(slot) { if (!D) return; D.slot = slot; Hub.me.hd = D[slot]; Shoot.W.load = 0; Shoot.W.aim = 0; Shoot.W.cool = max(Shoot.W.cool, .25); }
  function nextGun() { if (!D) return; if (D.slot === 'gun') { const l = types(), t = l[(l.indexOf(kind()) + 1) % l.length]; D.gun = skin(q => q === t); } take('gun'); }
  const swap = () => take(D.slot === 'gun' ? 'knife' : 'gun');
  const foeV = () => { const v = duOf(D.foe); return agreed(v) && v[1] === Hub.id && v[2] === D.n ? v : null; }, hpMe = () => { const v = foeV(); return v && v[4] === D.round ? max(0, 100 - v[5]) : 100; }, hpFoe = () => max(0, 100 - D.dealt);
  function push() { Hub.share('du', ['ok', D.foe.id, D.n, D.side, D.round, D.dealt, r2(D.x), r2(D.z), ...(D.side ? [] : [[D.p, D.s[0], D.s[1], D.w, ...(D.spots || [D.x, D.z, D.x, D.z])]])]); }
  function begin(foe, n, side, [x, z]) {
    const me = Hub.me, was = me.hd, m = Hub.take({
      id: 'fight', eyes: true, jumps: true, exit: 'Give up', exitKey: false, /* E is too close to the keys for walking to lose a fight with */ get fallen() { return !!D && !hpMe(); }, hud: () => '',
      get buttons() { return touch ? [{ id: 'swap', label: () => D && D.slot === 'gun' ? 'Knife' : 'Gun', big: false, press: swap }, { id: 'next', label: 'Next gun', big: false, press: nextGun }, { id: 'load', label: 'Reload', big: false, press: Shoot.reload }, { id: 'jump', label: 'Jump', big: false }] : []; },
      key(code, down) { if (!down) return false; if (code === 'Digit1') nextGun(); else if (code === 'Digit2') take('knife'); else if (code === 'KeyR') Shoot.reload(); else return code === 'KeyE'; return true; },
      leave() { const d = D; D = null; Shoot.rules = null; Hub.share('du', null); if (Hub.me) { Hub.me.hd = was && Show.state.bag.some(q => q.id === was.id) ? was : null; Hub.view.pitch = .06; } if (d && d.p !== 'over' && d.p !== 'sync') { toast('You gave up'); Snd.lose(); } }
    });
    offer = ask = null; hurt = 0; note = null; const t = Shoot.typeOf(me); D = { mode: m, foe, n, side, x, z, round: 0, dealt: 0, p: 'sync', t: 0, s: [0, 0], w: -1, away: 0, dead: 0, spots: null, slot: 'gun', gun: Shoot.isGun(t) ? was : skin(q => q === 'rifle'), knife: blade(t) ? was : skin(blade), shown: 100, beep: 9 };
    Shoot.rules = { mode: m, live: () => !!D && D.p === 'live' && hpMe() > 0, foe: () => D && hpFoe() > 0 ? D.foe : null, hit(k) { D.dealt = min(999, D.dealt + k); push(); if (!hpFoe()) { Snd.land(3); say('Got ' + nick(D.foe), UI.go); } } }; take(blade(t) ? 'knife' : 'gun');
    if (!side) { round(1); phase('count'); } else push(); Snd.coin(2); buzz(80);
  }
  /* side 0 decides where both start, and tells the other */
  function round(n, spots) {
    D.round = n; D.dealt = D.dead = 0; D.shown = 100; hurt = 0; Shoot.rules = Shoot.rules; /* full magazines */ const y = D.y === undefined ? D.y = Hub.me.y : D.y, me = Hub.me; D.spots = spots || places(D.x, D.z, y, D.round * 1.3) || [me.x, me.z, D.foe.x, D.foe.z];
    const o = D.side * 2, [x, z] = [D.spots[o], D.spots[o + 1]], [fx, fz] = [D.spots[2 - o], D.spots[3 - o]]; Object.assign(me, { x, z, y, vx: 0, vy: 0, vz: 0, on: true }); Hub.view.yaw = me.ang = atan2(fx - x, fz - z); Hub.view.pitch = .06;
  }
  function phase(p) {
    D.p = p; D.t = 0; D.beep = COUNT + 1; if (p === 'live') { Snd.beep(true); say('Fight', SUN, .8); }
    if (p === 'end') { const w = D.w; say(w < 0 ? 'No point' : w === D.side ? 'You take the round' : nick(D.foe) + ' takes the round', w < 0 ? UI.text : w === D.side ? UI.go : UI.out, 2.2); w === D.side ? Snd.land(2) : w >= 0 && Snd.out(); }
    if (p === 'over') { const won = D.s[D.side] > D.s[1 - D.side]; say(won ? 'You beat ' + nick(D.foe) : nick(D.foe) + ' wins', won ? UI.go : UI.out, 4); won ? Snd.win() : Snd.lose(); if (won) Hub.emit('duwon', [nick(D.foe), D.s[D.side], D.s[1 - D.side]]); } push();
  }
  const over = why => { D.s[D.side] = WINS; D.s[1 - D.side] = min(D.s[1 - D.side], WINS - 1); D.gone = 1; phase('over'); if (why) toast(nick(D.foe) + ' ' + why); };
  function match(dt) {
    const me = Hub.me; D.t += dt; hurt = max(0, hurt - dt * 1.6); if (Hub.mode !== D.mode) return; if (me.hd !== D[D.slot]) me.hd = D[D.slot];
    if (D.p === 'over') { if (D.t > 3.2) Hub.release(D.mode); me.vx = me.vz = 0; return; }
    const v = here(D.foe) && !D.foe.hid ? foeV() : null; D.away = v ? 0 : D.away + dt;
    if (D.away > (here(D.foe) && !(duOf(D.foe) === null && D.p === 'sync') ? 1.5 : 5)) { if (D.p === 'sync' || D.p === 'count' && D.round < 2) { toast(nick(D.foe) + ' is gone'); D.p = 'sync'; return Hub.release(D.mode); } return over('left the fight'); }
    if (!D.side) {
      if (D.p === 'count' && D.t >= COUNT && v && v[4] === D.round) phase('live');
      /* after a knock-out wait a moment, in case the other shot is already on its way */
      else if (D.p === 'live') { const a = hpMe(), b = hpFoe(); if (!a || !b ? (D.dead += dt) > .35 : D.t > LIMIT) { D.w = a === b ? -1 : a > b ? 0 : 1; if (D.w >= 0) D.s[D.w]++; phase('end'); } }
      else if (D.p === 'end' && D.t > 2.3) { if (max(...D.s) >= WINS) phase('over'); else { round(D.round + 1); phase('count'); } }
    } else if (v && okRef(v[8])) {
      const r = v[8], spots = r.slice(4, 8), p = r[0]; if (v[4] !== D.round && p === 'count') { if (v[4] < D.round || [0, 2].some(i => hypot(spots[i] - D.x, spots[i + 1] - D.z) > RING + 3)) return Hub.release(D.mode); D.s = [r[1], r[2]]; round(v[4], spots); phase('count'); }
      else if (v[4] === D.round && p !== D.p && PH.indexOf(p) > PH.indexOf(D.p)) { D.s = [r[1], r[2]]; D.w = r[3]; phase(p); }
    }
    if (!D || D.p !== 'sync' && D.t > LIMIT + 10) return D && over('stopped answering');
    if (D.p === 'sync' && D.t > 6) { toast('That fight did not start'); return Hub.release(D.mode); }
    if (D.p === 'count') { const c = ceil(COUNT - D.t); if (c < D.beep && c > 0) { D.beep = c; Snd.beep(false); } const o = D.side * 2; me.x = D.spots[o]; me.z = D.spots[o + 1]; }
    const h = hpMe(); if (h < D.shown) { hurt = 1; Arena.Bang.ouch(); buzz(h ? 40 : 160); if (!h) say(nick(D.foe) + ' got you', UI.out); } D.shown = h; if (D.p !== 'live' || !h) { me.vx = me.vz = 0; if (D.p === 'live' || D.p === 'end') { me.x = D.at ? D.at[0] : me.x; me.z = D.at ? D.at[1] : me.z; } }
    /* nobody walks out of the ring */
    const x = me.x - D.x, z = me.z - D.z, l = hypot(x, z); if (l > RING - .5) { me.x = D.x + x / l * (RING - .5); me.z = D.z + z / l * (RING - .5); } D.at = [me.x, me.z];
  }
  Hub.on('duwon', (d, a) => { if (!Hub.mode && !D && Array.isArray(d) && dist(a) < 40) toast(nick(a) + ' beat ' + String(d[0]).slice(0, 14) + ' ' + (d[1] | 0) + ' to ' + (d[2] | 0)); });

  function look(dt) {
    const me = Hub.me; if (D) return match(dt); const t = sec(), free = !Hub.mode && document.body.dataset.ph === 'show';
    if (ask) {
      const a = ask.a, v = duOf(a); if (!here(a) || Hub.mode || t - ask.t > WAIT || dist(a) > NEAR * 2.5) { if (here(a)) { later.set(a.id, t + AGAIN); if (!Hub.mode) toast('No answer from ' + nick(a)); } cancel(); }
      else if (agreed(v) && v[1] === Hub.id && v[2] === ask.n && v[3] === 1 && hypot(v[6] - me.x, v[7] - me.z) < 10) return begin(a, ask.n, 0, [v[6], v[7]]);
      /* both asked each other: one of the two says yes */
      else if (v && v[0] === 'ask' && v[1] === Hub.id && Number.isInteger(v[2]) && Hub.id < a.id) { offer = { a, n: v[2], t }; return accept(); }
    }
    if (offer) { const v = duOf(offer.a); if (!here(offer.a) || !v || v[0] !== 'ask' || v[1] !== Hub.id || v[2] !== offer.n || t - offer.t > WAIT || Hub.mode || offer.a.hid) dismiss(); }
    near = null; let d = NEAR; for (const a of Hub.people) {
      if (a === me || a.hid) continue; const v = duOf(a), k = dist(a);
      if (!offer && !ask && free && k < NEAR * 2 && v && v[0] === 'ask' && v[1] === Hub.id && Number.isInteger(v[2]) && seen.get(a.id) !== v[2]) { seen.set(a.id, v[2]); const q = quiet.get(a.id); if (Settings.get('duels') && !calmNow() && !(q && t < q.till)) { offer = { a, n: v[2], t }; Snd.beep(); buzz(40); } }
      if (free && k < d && !(a.sh && BUSY.some(q => q in a.sh))) { d = k; near = a; }
    }
  }

  /* ---------- what everyone sees ---------- */
  /* the health of someone in a fight that both sides confirm, or -1 */
  function health(a, v) { if (!agreed(v)) return -1; const o = Hub.people.find(q => (q === Hub.me ? Hub.id : q.id) === v[1]), w = !o ? null : o === Hub.me ? D && ['ok', D.foe.id, D.n, D.side, D.round, D.dealt, D.x, D.z] : duOf(o); return agreed(w) && w[2] === v[2] && w[1] === (a === Hub.me ? Hub.id : a.id) ? w[4] === v[4] ? max(0, 100 - w[5]) : 100 : -1; }
  Hub.wear('du', { pose(a, v) { return health(a, v) === 0 ? { tilt: -1.45, lift: .12, sad: true, hold: 0, empty: true } : null; } });
  const rings = () => Hub.peers('du').filter(q => agreed(q.v) && q.v[3] === 0 && !q.a.hid && hypot(q.v[6] - q.a.x, q.v[7] - q.a.z) < RING + 6);
  function bar(x, y, z, hp) { const p = Gfx.project(x, y, z); if (p[2] < .5) return; const w = clamp(420 / p[2], 24, 90); cx.fillStyle = '#0d1011d0'; cx.fillRect(p[0] - w / 2 - 2, p[1] - 2, w + 4, 9); cx.fillStyle = hp > 40 ? UI.go : UI.out; cx.fillRect(p[0] - w / 2, p[1], w * hp / 100, 5); }
  Hub.world({
    step(dt) { look(dt); card(); },
    draw(tm) { for (const { a, v } of rings()) if (Hub.near(v[6], v[7], 80)) { const y = D && D.foe === a || a === Hub.me ? D.y || 0 : a.on ? Hub.ground(v[6], v[7], a.y + .3) : a.y; for (let i = 0; i < 44; i++) { const q = i / 44 * TAU; Gfx.glow('box', T(v[6] + sin(q) * RING, y + .12, v[7] + cos(q) * RING, 1.3, .1, .12, q), '#ff5a4e', .7); } } },
    words() {
      for (const { me, a, v } of Hub.peers('du')) if (!me && !a.hid && a.lod !== 2 && Hub.near(a.x, a.z, 45) && !Hub.unseen(a.x, a.y, a.z)) { const h = health(a, v); if (h > 0 && Hub.sight(Gfx.cam.eye, [a.x, a.y + 1.6, a.z]) === 1) bar(a.x, a.y + 2.2, a.z, h); }
      if (!D) return; const w = Gfx.w, h = Gfx.h, X = w / 2, small = w < 700, top = small ? 122 : w < 1200 ? 86 : 30, W2 = small ? 118 : 190, t = Shoot.type, g = Arena.GUN[t];
      if (hurt) { const r = cx.createRadialGradient(X, h / 2, min(X, h / 2) * .7, X, h / 2, hypot(X, h / 2)); r.addColorStop(0, 'rgba(200,30,20,0)'); r.addColorStop(1, `rgba(200,30,20,${.65 * hurt})`); cx.fillStyle = r; cx.fillRect(0, 0, w, h); }
      /* both players, health and rounds won */
      cx.fillStyle = '#111416e0'; cx.beginPath(); cx.roundRect(X - W2 - 34, top - 18, W2 * 2 + 68, 50, 6); cx.fill(); [[hpMe(), 'You', D.side, -1], [hpFoe(), nick(D.foe), 1 - D.side, 1]].forEach(([hp, n, i, s]) => { const x0 = s < 0 ? X - W2 - 22 : X + 44, L = W2 - 22; fitTxt(cx, n, x0 + L / 2, top - 3, 18, L, UI.text); cx.fillStyle = '#39424b'; cx.fillRect(x0, top + 12, L, 9); cx.fillStyle = hp > 40 ? UI.go : UI.out; const f = L * hp / 100; cx.fillRect(s < 0 ? x0 + L - f : x0, top + 12, f, 9); txt(cx, D.s[i], X + s * 24, top + 6, 30, s < 0 ? UI.go : UI.out); });
      if (D.p === 'live') txt(cx, max(0, ceil(LIMIT - D.t)), X, top + 24, 14, UI.soft); if (D.p === 'count') { txt(cx, max(1, ceil(COUNT - D.t)), X, h * .36, 76, SUN, UI.dark); txt(cx, 'First to ' + WINS, X, h * .36 + 52, 20, '#fff', UI.dark); } if (D.p === 'sync') txt(cx, 'Get ready', X, h * .36, 40, SUN, UI.dark);
      if (note && sec() - note.at < note.long) fitTxt(cx, note.t, X, D.p === 'count' ? h * .24 : h * .3, small ? 34 : 44, w - 30, note.c, UI.dark);
      const y = small ? h * .62 : h - 40, al = 'left', x = 16; txt(cx, g ? Shoot.W.load ? 'Reloading' : Shoot.ammo() + ' / ' + g.mag : 'Knife', x, y - 22, 26, '#fff', UI.dark, al); if (g) txt(cx, g.nm, x, y + 2, 15, UI.text, UI.dark, al); if (!touch) fitTxt(cx, '1 next gun, 2 knife, R reload, right click to aim or stab', X, h - 14, 14, w - 420, UI.soft, UI.dark);
    }
  });
  const reset = () => { ask = offer = near = D = null; sig = ''; note = null; box.hidden = true; box.innerHTML = ''; };

  /* ---------- the card and the button. Both stay out of the way of the hub's own buttons ---------- */
  const box = document.createElement('div'); box.id = 'fightcard'; box.hidden = true; document.body.insertBefore(box, $('tools')); const k = s => touch ? '' : ` <kbd>${s}</kbd>`;
  function card() {
    const free = !D && !Hub.mode && !Hub._.live.sheet && document.body.dataset.ph === 'show' && !document.querySelector('#showbag'), html = !free ? '' : offer ? `<p><b>${esc(nick(offer.a))}</b> wants a 1v1 right here</p><button class="go" data-fight="yes">Fight${k('Y')}</button><button data-fight="no">No thanks${k('N')}</button>` : ask ? `<p>Waiting for <b>${esc(nick(ask.a))}</b></p><button data-fight="ask">Take it back${k('B')}</button>` : near ? `<button data-fight="ask">1v1 ${esc(nick(near))}${k('B')}</button>` : '';
    if (html === sig) return; sig = html; box.hidden = !html; box.classList.toggle('small', !offer && !ask); box.innerHTML = html;
  }
  box.addEventListener('click', e => { const b = e.target.closest('[data-fight]'); if (!b || !Hub.me) return; b.blur(); const id = b.dataset.fight; id === 'yes' ? accept() : id === 'no' ? dismiss(true) : challenge(); });
  Hub.button({ id: 'fight', label: '', key: 'KeyB', press: challenge }); Hub.button({ id: 'fightyes', label: '', key: 'KeyY', press: accept }); Hub.button({ id: 'fightno', label: '', key: 'KeyN', press: () => dismiss(true) });
  Hub.onLeave(reset); /* hub.js has already released the mode by then */
  return { challenge, accept, decline: () => dismiss(true), get state() { return { D, ask, offer, near, later, quiet, hp: D ? [hpMe(), hpFoe()] : null }; }, places };
})();
