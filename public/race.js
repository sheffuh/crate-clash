/* Crate Clash race track: races between the people in the hub, on whatever they ride. Load after garage.js, before showroom.js.
   There is no host. Each person in it shares 'race': { s: 'w' waiting, 'r' racing or 'f' finished, ok: ready, id, sd, b, p, t }. The first one
   waiting (Hub.lead) starts a race by sharing go: { id, sd: seed, b: bots, who: [ids in grid order] }, and everyone named in it counts down
   from the moment they see it. Bots are worked out from the seed and the time alone, so every screen shows them in the same place.
   In a race every ride has the same speed and stays on the ground, so the driving decides it and not the case. */
'use strict';
if (Hub.plots.track) {
  const LAPS = 3, WIDE = 6, EDGE = 8.2, MAXN = 10, FILL = 5, WAIT = 20, LATE = 40, P = Hub.plots.track, MY = 'race';
  const LOANERS = ['car/Corner Shop Hatch', 'car/Commuter Hatch', 'moto/Mint Scooter', 'car/Kei Hauler'], BOTS = [['Pixel', 'car/Tofu Runner'], ['Turbo', 'car/Box Flare'], ['Gasket', 'moto/Lime Racer'], ['Clutch', 'car/Rotary Dream']];
  const diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), num = v => Number.isFinite(v) ? v : 0;

  /* ---------- the track: a closed curve cut into even steps. x, z in the plot, tangent tx, tz; side + is to the right ---------- */
  const PTS = [[-42, 20], [-14, 20], [14, 20], [42, 20], [57, 11], [58, -7], [54, -21], [37, -25.5], [21, -20], [13, -6], [0, 1], [-13, -6], [-21, -20], [-37, -25.5], [-54, -20], [-59, -3], [-56, 13]];
  const TR = (() => {
    const fine = []; PTS.forEach((b, i) => { const n = PTS.length, a = PTS[(i + n - 1) % n], c = PTS[(i + 1) % n], d = PTS[(i + 2) % n]; for (let j = 0; j < 40; j++) { const t = j / 40, f = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); fine.push([f(0), f(1)]); } });
    let len = 0; const cum = fine.map((q, i) => { const o = len, r = fine[(i + 1) % fine.length]; len += Math.hypot(r[0] - q[0], r[1] - q[1]); return o; }), n = Math.round(len / 1.25), l = []; let k = 0;
    for (let i = 0; i < n; i++) { const s = i / n * len; while (k + 1 < cum.length && cum[k + 1] <= s) k++; const a = fine[k], b = fine[(k + 1) % fine.length], e = (k + 1 < cum.length ? cum[k + 1] : len) - cum[k], t = (s - cum[k]) / e; l.push({ x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t) }); }
    l.forEach((q, i) => { const a = l[(i + n - 1) % n], b = l[(i + 1) % n], d = Math.hypot(b.x - a.x, b.z - a.z); q.tx = (b.x - a.x) / d; q.tz = (b.z - a.z) / d; }); l.forEach((q, i) => { const b = l[(i + 3) % n], a = l[(i + n - 3) % n]; q.bend = Math.asin(clamp(a.tx * b.tz - a.tz * b.tx, -1, 1)) / (6 * len / n); });
    /* how long a good driver takes to each point, for the bots */
    let v = l.map(q => clamp(23.5 - Math.abs(q.bend) * 95, 11.5, 20.5)); for (let r = 0; r < 14; r++) v = v.map((x, i) => (v[(i + n - 1) % n] + x + v[(i + 1) % n]) / 3); let t = 0; l.forEach((q, i) => { q.t = t; t += len / n / v[i]; }); return { l, n, len, step: len / n, lap: t };
  })();
  const LINE = 34; /* the start line is this far along */
  const wrap = i => (i % TR.n + TR.n) % TR.n, hill = (x, z) => Math.max(0, 2.6 * Math.exp(-(x * x + (z - 1) * (z - 1)) / 98) - .1);
  /* a place `pr` metres after the start line, `lat` to the right of the middle */
  function spot(pr, lat) { const f = (pr + LINE) / TR.step, i = Math.floor(f), t = f - i, a = TR.l[wrap(i)], b = TR.l[wrap(i + 1)], tx = lerp(a.tx, b.tx, t), tz = lerp(a.tz, b.tz, t); return { x: lerp(a.x, b.x, t) - tz * lat, z: lerp(a.z, b.z, t) + tx * lat, tx, tz, bend: a.bend }; }
  const world = q => { const [x, z] = P.at(q.x, q.z), dx = q.tx * P.c + q.tz * P.s, dz = -q.tx * P.s + q.tz * P.c; return { x, z, ang: Math.atan2(dx, dz) }; };
  const gridSpot = i => [-5 - i * 3.4, i % 2 ? 2.6 : -2.6];

  /* ---------- bots ---------- */
  function bot(sd, i, n, t) {
    const r = rng(hash(sd, i, 77)), pace = lerp(.9, 1.06, r()), lane = (r() - .5) * 5, [g0, l0] = gridSpot(n + i), u = Math.max(0, t), w = u - 1.1 * (1 - Math.exp(-u / 1.1)), T0 = TR.l[wrap(Math.round(LINE / TR.step))].t, q = w * pace + T0, lap = Math.floor(q / TR.lap), rest = q - lap * TR.lap; let a = 0, b = TR.n; while (b - a > 1) { const m = a + b >> 1; TR.l[m].t <= rest ? a = m : b = m; }
    const e = (a + 1 < TR.n ? TR.l[a + 1].t : TR.lap) - TR.l[a].t, pr = lap * TR.len + (a + (rest - TR.l[a].t) / e) * TR.step - LINE + g0, k = Math.min(1, u / 4), c = TR.l[a].bend; return { pr, lat: clamp(lerp(l0, lane + clamp(c * 26, -2.4, 2.4) + Math.sin(u * .5 + i * 2) * .7, k), -WIDE + 1.2, WIDE - 1.2), v: u ? TR.step / e * pace : 0 };
  }
  const botEnd = new Map(); function botTime(sd, i, n) { const k = [sd, i, n].join(); if (!botEnd.has(k)) { if (botEnd.size > 60) botEnd.clear(); let a = 0, b = 400; for (let j = 0; j < 24; j++) { const m = (a + b) / 2; bot(sd, i, n, m).pr < LAPS * TR.len ? a = m : b = m; } botEnd.set(k, b); } return botEnd.get(k); }
  const botCars = new Map(); /* the drawn bots of the race on show */

  /* ---------- what others say, checked ---------- */
  function read(v) {
    if (!v || typeof v !== 'object' || !/^[wrf]$/.test(v.s)) return null; const g = v.go;
    return { s: v.s, ok: v.ok ? 1 : 0, id: num(v.id), sd: num(v.sd) >>> 0, b: clamp(num(v.b) | 0, 0, BOTS.length), n: clamp(num(v.n) | 0, 1, MAXN), p: clamp(num(v.p), -60, LAPS * TR.len + 5), t: clamp(num(v.t), 0, 900), go: g && typeof g === 'object' && Array.isArray(g.who) && Number.isFinite(g.id) ? { id: g.id, sd: num(g.sd) >>> 0, b: clamp(num(g.b) | 0, 0, BOTS.length), who: g.who.slice(0, MAXN).map(String) } : null };
  }
  const field = () => Hub.peers(MY).map(q => ({ id: q.id, me: q.me, a: q.a, n: q.me ? 'You' : q.n, v: read(q.v) })).filter(q => q.v);

  /* ---------- my own race ---------- */
  let last = 0, mode = null, st = null, saw = null, tab = null;
  const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); }, nth = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
  const best = v => { let b = 0; try { b = +localStorage.ccLap || 0; if (v && (!b || v < b)) localStorage.ccLap = v.toFixed(2); } catch { } return b; };
  const tell = () => { const s = st; if (!s) return; Hub.share(MY, s.s === 'w' ? { s: 'w', ok: s.ok, ...s.go ? { go: s.go } : {} } : { s: s.s, id: s.id, sd: s.sd, b: s.b, n: s.n, p: Math.round(s.pr * 10) / 10, t: Math.round(s.t * 100) / 100, ...s.go ? { go: s.go } : {} }); };
  function pickRide(key) { const it = Items.active('ride'), k = key || (it ? it.key : LOANERS[Math.random() * LOANERS.length | 0]); Hub.me.rd = k; Hub.share('ride', k); }
  function join() {
    if (mode) return; if (field().length >= MAXN) return toast('The race is full. It holds ' + MAXN + ' drivers.');
    mode = Hub.take({ id: 'race', exit: 'Leave the race', noStick: false, hud: panel, click, move, aim, words, buttons: [], leave, key(code, down) { if (code === 'KeyR' && down && st.s === 'r') { reset(); return true; } return false; } }); pickRide(); wait(); Snd.jump();
  }
  /* a place beside the track, while waiting */
  function wait() {
    st = { s: 'w', ok: 0, go: null, since: performance.now(), note: 0 }; tab = null; Hub.sheet(null); mode.buttons = []; const me = Hub.me, i = Math.max(0, field().filter(q => q.v.s === 'w' && !q.me).length);
    [me.x, me.z] = P.at(-26 + (i % 5) * 5, 31); me.y = 0; me.on = true; me.vx = me.vz = me.vy = 0; me.boost = me.brake = 0; me.ang = P.rot + Math.PI; Hub.view.yaw = me.ang; Hub.view.pitch = .4; tell();
  }
  Items.on(() => { if (st && st.s === 'w' && Items.active('ride')) pickRide(); }); /* another ride picked in the menu while waiting for the start */
  function leave() { const me = Hub.me; mode = st = tab = null; me.rd = ''; me.boost = me.brake = 0; Hub.share(MY, null); Hub.share('ride', null); [me.x, me.z] = P.at(0, 32); me.y = 0; me.vx = me.vy = me.vz = 0; me.on = true; }
  const waiting = () => field().filter(q => q.v.s === 'w'), running = () => field().some(q => q.v.s === 'r');
  function panel() {
    if (st && st.s === 'f' && !Hub._.live.sheet) return '<button class="big" data-hub="again">Race again</button>'; if (!st || st.s !== 'w') return ''; const w = waiting(), ok = w.filter(q => q.v.ok).length, left = Math.ceil(WAIT - (performance.now() - st.note) / 1000), busy = running(), me = Items.look({ key: Hub.me.rd });
    return `<b>${busy ? 'A race is on. You are in the next one' : w.length > 1 ? `${w.length} drivers, ${ok} ready${st.note ? ', starting in ' + Math.max(0, left) : ''}` : 'Nobody else is waiting. Bots fill the grid'}</b><br><span>${LAPS} laps on ${esc(me.name)}. Every ride is equally fast here.</span><br><button class="big" data-hub="ready" ${st.ok ? 'disabled' : ''}>${st.ok ? 'Ready' : w.length > 1 ? 'I am ready' : 'Start the race'}</button> <button data-hub="ride">Change ride</button>`;
  }
  function click(id) { if (!st) return; if (id === 'again') return wait(); if (id === 'ready' && st.s === 'w') { st.ok = 1; tell(); } else if (id === 'ride' && st.s === 'w') choose(); }
  function choose() {
    const own = [...new Set(Items.mine('ride').map(q => q.key))], row = (k, t) => { const l = Items.look({ key: k }); return `<li style="--c:${l.colour}"><button data-hub="${esc(k)}" aria-pressed="${Hub.me.rd === k}"><img alt="" src="${l.img}"><b>${esc(l.name)}</b><small>${t || l.rare}</small></button></li>`; };
    Hub.sheet('Race on', () => `<ul class="ridelist">${own.map(k => row(k)).join('')}${LOANERS.filter(k => !own.includes(k)).map(k => row(k, 'Loaner')).join('')}</ul>`, k => { Hub.sheet(null); if (st && st.s === 'w' && (own.includes(k) || LOANERS.includes(k))) pickRide(k); });
  }
  function begin(g, place) {
    const [pr, lat] = gridSpot(place), q = spot(pr, lat), w = world(q), me = Hub.me; Hub.sheet(null); last = g.id; Object.assign(st, { s: 'r', id: g.id, sd: g.sd, b: g.b, n: g.who.length, pr, i: wrap(Math.round((pr + LINE) / TR.step)), whole: Math.round((pr + LINE) / TR.step), late: 0, t: 0, t0: performance.now() + 3600, boost: .4, steer: 0, dash: 0, lat, beep: 4, lap: 0, lapAt: 0, wrong: 0, sent: 0, place: 0 });
    if (!g.who.includes(Hub.id) || st.go && st.go.id !== g.id) st.go = null; me.x = w.x; me.z = w.z; me.y = Hub.ground(w.x, w.z, 3); me.ang = Hub.view.yaw = w.ang; me.vx = me.vy = me.vz = 0; me.on = true; me.rise = 0; st.cam = w.ang;
    mode.buttons = [{ id: 'brake', label: touch ? 'Brake / reverse' : 'Brake', key: touch ? '' : 'KeyS', big: false }, { id: 'drift', label: 'Drift', key: 'Space', big: false }, { id: 'boost', label: 'Boost', key: 'ShiftLeft' }]; tell(); Hub._.live.mode === mode && Show.ui(true);
  }
  function reset() { const q = world(spot(st.pr, 0)), me = Hub.me; me.x = q.x; me.z = q.z; me.ang = q.ang; me.vx = me.vz = me.vy = 0; me.y = Hub.ground(q.x, q.z, 4); me.on = true; }

  /* the person who decides starts a race once everyone is ready, or some time after a second driver came */
  function plan() {
    const w = waiting(), others = field(); if (st.s !== 'w') return;
    for (const q of others) { const g = q.v.go; if (g && g.id !== last && q.v.s !== 'f' && g.who.includes(Hub.id)) return begin(g, g.who.indexOf(Hub.id)); }
    if (w.length > 1) { if (!st.note) st.note = performance.now(); } else st.note = 0; const boss = w[0]; if (!boss || !boss.me || running()) { if (running()) st.note = 0; return; }
    if (w.every(q => q.v.ok) || st.note && performance.now() - st.note > WAIT * 1000) { const who = w.map(q => q.id).slice(0, MAXN), g = { id: 1 + (Math.random() * 1e9 | 0), sd: Math.random() * 1e9 | 0, b: clamp(FILL - who.length, 0, BOTS.length), who }; st.go = g; begin(g, who.indexOf(Hub.id)); }
  }
  function move(me, inp, dt) {
    const s = st; if (!s) return; if (s.s === 'w') { me.vx = me.vz = 0; return; }
    const h = Hub.held, now = performance.now(), go = now >= s.t0, auto = s.s === 'f'; if (s.s === 'r') s.t = Math.max(0, (now - s.t0) / 1000);
    if (!go) { const n = Math.ceil((s.t0 - now) / 1000); if (n < s.beep && n <= 3) { s.beep = n; Snd.beep(0); } } else if (s.beep) { s.beep = 0; Snd.beep(1); }
    let turn = inp.x, gas = touch ? (h.brake ? -1 : 1) : h.brake || inp.z > .3 ? -1 : inp.z < -.2 ? 1 : 0, drift = !!h.drift, want = !!(h.boost || inp.run); const here = TR.l[s.i];
    if (auto) { const a = world(spot(s.pr + 9, 2.5)), d = diff(Math.atan2(a.x - me.x, a.z - me.z), me.ang); turn = clamp(-d * 2.2, -1, 1); gas = Math.hypot(me.vx, me.vz) < 11 ? 1 : 0; drift = want = false; } if (!go) { gas = 0; turn = 0; want = false; }
    /* driving: gas, brake and steering, the same for every ride */
    const sn = Math.sin(me.ang), cs = Math.cos(me.ang); let v = me.vx * sn + me.vz * cs, side = me.vx * cs - me.vz * sn; const grass = Math.abs(s.lat) > WIDE + .2, on = want && s.boost > .02 && gas > 0; s.dash = Math.max(0, s.dash - dt); const fast = on || s.dash > 0, top = (fast ? 27 : 20) * (grass ? .55 : 1);
    s.boost = clamp(s.boost + dt * (on ? -.42 : drift && Math.abs(side) > 1.5 && v > 9 ? .3 : .025), 0, 1); s.steer += (turn - s.steer) * Math.min(1, dt * 9);
    const pull = gas > 0 ? (top - v) * (v > top ? 1.6 : fast ? 1.9 : 1.05) : gas < 0 ? v > .3 ? -24 : (-8 - v) * 2 : -v * .7; v += pull * dt; me.ang -= s.steer * (drift ? 2.5 : 1.95) * clamp(v / 7, -.7, 1) * (1 - clamp(v - 14, 0, 14) * .018) * dt;
    const a = Math.sin(me.ang), c = Math.cos(me.ang), grip = Math.exp(-dt * (drift ? 1.5 : grass ? 4 : 6.5)), nx = sn * v + cs * side, nz = cs * v - sn * side; let f = nx * a + nz * c, l = (nx * c - nz * a) * grip; me.vx = a * f + c * l; me.vz = c * f - a * l;
    /* soft bumps against the others */
    const cars = [...botCars.values()]; for (const q of Hub.peers(MY)) if (!q.me && q.a.rd && q.v && q.v.s === 'r' && q.v.id === s.id) cars.push(q.a); if (!auto) for (const o of cars) { const dx = me.x - o.x, dz = me.z - o.z, d = Math.hypot(dx, dz); if (d < 2.3 && d > .01 && Math.abs(me.y - o.y) < 1.5) { const k = (2.3 - d) * 5; me.vx += dx / d * k; me.vz += dz / d * k; if (d < 1.9 && now - (s.hit || 0) > 500) { s.hit = now; Snd.bump(1); } } }
    me.x += me.vx * dt; me.z += me.vz * dt; me.brake = gas < 0 && v > 1 ? 1 : 0; me.boost = fast ? 1 : 0;
    /* where on the track that is. Looking only nearby means that a corner cannot be cut */
    const [X, Z] = P.local(me.x, me.z); let bi = s.i, bd = 1e9; for (let k = -6; k <= 6; k++) { const i = wrap(s.i + k), q = TR.l[i], d = (X - q.x) ** 2 + (Z - q.z) ** 2; if (d < bd) { bd = d; bi = i; } } let di = bi - s.i; if (di > TR.n / 2) di -= TR.n; if (di < -TR.n / 2) di += TR.n; s.i = bi;
    const q = TR.l[bi], along = (X - q.x) * q.tx + (Z - q.z) * q.tz; s.lat = -(X - q.x) * q.tz + (Z - q.z) * q.tx; s.whole += di; s.pr = s.whole * TR.step + clamp(along, -1.5, 1.5) - LINE;
    if (Math.abs(s.lat) > EDGE) { const m = Math.sign(s.lat) * EDGE, e = P.at(q.x + q.tx * along - q.tz * m, q.z + q.tz * along + q.tx * m); me.x = e[0]; me.z = e[1]; const ox = -q.tz * Math.sign(m), oz = q.tx * Math.sign(m), wx = ox * P.c + oz * P.s, wz = -ox * P.s + oz * P.c, k = me.vx * wx + me.vz * wz; if (k > 0) { me.vx -= wx * k; me.vz -= wz * k; me.vx *= 1 - Math.min(.5, dt * 1.2); me.vz *= 1 - Math.min(.5, dt * 1.2); if (k > 6 && now - (s.hit || 0) > 400) { s.hit = now; Snd.bump(3); } } s.lat = m; }
    if (!auto && go) for (const [pad, lane] of PADS) { const d = ((s.pr - pad) % TR.len + TR.len) % TR.len; if (d < 3 && Math.abs(s.lat - lane) < 1.7 && !s.dash) { s.dash = 1.1; Snd.dash(); } }
    const g = Hub.ground(me.x, me.z, me.y + .3), rise = me.rise || 0; if (me.on && g < me.y - .1 && rise > 2.4) { me.vy = Math.min(7, rise); me.on = false; } me.vy -= 24 * dt; const y0 = me.y; me.y += me.vy * dt; if (me.y <= g || me.on) { me.y = g; me.vy = 0; me.rise = lerp(rise, (g - y0) / dt, .4); me.on = true; } else me.rise = 0;
    s.wrong = go && !auto && f > 0 && (f * (a * (q.tx * P.c + q.tz * P.s) + c * (-q.tx * P.s + q.tz * P.c))) < -2 ? s.wrong + dt : 0;
    if (s.s === 'r') { const lap = Math.floor(s.pr / TR.len); if (lap > s.lap) { const t = s.t - s.lapAt; s.lapAt = s.t; s.lap = lap; const b = best(); best(t); if (lap < LAPS) toast(`Lap ${lap} in ${fmt(t)}` + (!b || t < b ? ', your best yet' : '')); Snd.coin(1); } if (s.pr >= LAPS * TR.len) finish(); }
    if (now - s.sent > 250) { s.sent = now; tell(); }
  }
  function finish() { const s = st; s.s = 'f'; s.pr = LAPS * TR.len; tell(); s.place = table().findIndex(r => r.me) + 1; s.done = performance.now(); mode.buttons = []; s.place === 1 ? Snd.win() : Snd.coin(2); if (s.place === 1) Bits.burst(Hub.me.x, Hub.me.y + 3, Hub.me.z, 90, ['#ffc040', '#ff5a4e', '#4aa8e8', '#93d562'], 9); results(); }
  /* everyone in my race, best first: finished ones by time, the rest by distance */
  function table(id = st.id, sd = st.sd, n = st.n, b = st.b, t = st.t) {
    const l = field().filter(q => q.v.id === id && q.v.s !== 'w').map(q => ({ n: q.n, me: q.me, end: q.v.s === 'f' ? q.v.t : 0, pr: q.me && st ? st.pr : q.v.p, a: q.a })); for (let i = 0; i < b; i++) { const e = botTime(sd, i, n), q = bot(sd, i, n, t); l.push({ n: BOTS[i][0], bot: i, end: t >= e ? e : 0, pr: q.pr, a: botCars.get(i) }); }
    return l.sort((x, y) => x.end && y.end ? x.end - y.end : x.end ? -1 : y.end ? 1 : y.pr - x.pr);
  }
  const clock = s => s.s === 'f' ? s.t + (performance.now() - s.done) / 1000 : s.t;
  function results() {
    const s = st;
    tab = () => { const l = table(s.id, s.sd, s.n, s.b, clock(s)); return `<ol class="racers">${l.map((r, i) => `<li${r.me ? ' class="me"' : ''}><b>${nth(i + 1)}</b><span>${esc(r.n)}${r.bot === undefined ? '' : ' <small>bot</small>'}</span><em>${r.end >= 899 ? 'did not finish' : r.end ? fmt(r.end) : 'racing'}</em></li>`).join('')}</ol><p class="fine">Your best lap here is ${fmt(best())}.</p><button class="big" data-hub="again">Race again</button> <button data-hub="stop">Leave the track</button>`; };
    Hub.sheet('Race result', () => tab ? tab() : '', id => { if (id === 'again') wait(); else if (id === 'stop') { Hub.sheet(null); Hub.release(mode); } });
  }
  function aim(me, v) {
    const s = st, far = tallView() ? 8.6 : 7.6; if (!s || s.s === 'w') { const c = Math.cos(v.pitch), a = Math.sin(v.yaw), b = Math.cos(v.yaw); Object.assign(Gfx.cam, { eye: [me.x - a * c * 9, me.y + 2 + Math.sin(v.pitch) * 9, me.z - b * c * 9], at: [me.x + a * 2, me.y + 1, me.z + b * 2] }); return; }
    s.cam += diff(me.ang, s.cam) * Gfx.ease(.09); v.yaw = s.cam; const a = Math.sin(s.cam), b = Math.cos(s.cam), d = far + (me.boost ? 1 : 0); s.dist = lerp(s.dist || d, d, Gfx.ease(.06)); Object.assign(Gfx.cam, { eye: [me.x - a * s.dist, me.y + 3.5, me.z - b * s.dist], at: [me.x + a * 5, me.y + .9, me.z + b * 5], base: me.boost ? 1.06 : .95 });
  }
  function words() {
    const s = st, W = Gfx.w, H = Gfx.h, small = W < 700; if (!s || s.s === 'w') return; const l = table(s.id, s.sd, s.n, s.b, clock(s)), i = l.findIndex(r => r.me), now = performance.now(), y = small ? 118 : 72;
    for (const r of l) if (r.a && r.bot !== undefined && Hub.near(r.a.x, r.a.z, 40)) Hub.say(r.n, r.a.x, r.a.y + 2.6, r.a.z, small ? 12 : 14, INK); if (s.s === 'f') return;
    const left = now < s.t0 ? Math.ceil((s.t0 - now) / 1000) : 0; if (left) txt(cx, left > 3 ? 'Get ready' : String(left), W / 2, H * .34, left > 3 ? 48 : 120, UI.go, 1); else if (now - s.t0 < 900) txt(cx, 'Go!', W / 2, H * .34, 120, UI.go, 1);
    txt(cx, nth(i + 1), 18, y + 14, small ? 40 : 58, i ? '#fff' : '#ffcf40', 1, 'left'); txt(cx, 'of ' + l.length, 26 + cx.measureText(nth(i + 1)).width, y + 22, small ? 16 : 20, '#fff', 1, 'left'); txt(cx, `Lap ${clamp(Math.floor(s.pr / TR.len) + 1, 1, LAPS)} of ${LAPS}`, 18, y + (small ? 46 : 60), small ? 17 : 22, '#fff', 1, 'left'); txt(cx, fmt(s.t), 18, y + (small ? 68 : 86), small ? 16 : 20, '#fff', 1, 'left');
    /* boost, and the track from above */
    const bw = small ? 110 : 190, bx = 20, by = y + (small ? 100 : 124); cx.fillStyle = '#0d1011c0'; cx.fillRect(bx - 3, by - 3, bw + 6, 16); cx.fillStyle = s.dash || Hub.me.boost ? '#ffcf40' : UI.go; cx.fillRect(bx, by, bw * s.boost, 10); txt(cx, 'Boost', bx - 2, by - 13, 14, '#fff', 1, 'left');
    const k = small ? 1.05 : 1.5, mx = W - 74 * k - 14, my = y + 38 * k; cx.lineJoin = 'round'; cx.beginPath(); TR.l.forEach((q, j) => { if (j % 3 === 0) cx.lineTo(mx + q.x * k, my + q.z * k); }); cx.closePath(); cx.strokeStyle = '#0d1011c0'; cx.lineWidth = 9 * k; cx.stroke(); cx.strokeStyle = '#8b959c'; cx.lineWidth = 5 * k; cx.stroke();
    for (const r of [...l].reverse()) if (r.a) { const [x, z] = P.local(r.a.x, r.a.z); disc(cx, mx + x * k, my + z * k, r.me ? 6 : 4.5, '#0d1011'); disc(cx, mx + x * k, my + z * k, r.me ? 4.5 : 3.2, r.me ? UI.go : r.bot === undefined ? COLORS[r.a.c][1] : '#fff'); }
    if (s.wrong > .8) txt(cx, 'Wrong way', W / 2, H * .3, 44, UI.out, 1); if (now - s.t0 < 5000 && !touch) txt(cx, 'WASD to drive, S to brake and reverse, Space to drift, Shift to boost, R to reset', W / 2, H - 92, 17, '#fff', 1);
  }

  /* ---------- shapes made once ---------- */
  const road = [], line = [], red = [], white = [], rail = [], post = [], land = [], up = (x, z, y = 0) => [x, hill(x, z) + y, z];
  /* four corners, turned so that it faces `n`; both: seen from either side */
  const quad = (o, a, b, c, d, n, both) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), k = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2], f = l => { for (const q of l) o.push(...q, ...n); }; if (k > 0 || both) f([a, b, c, a, c, d]); if (k <= 0 || both) f([a, c, b, a, d, c]); };
  const side = (q, lat, y) => up(q.x - q.tz * lat, q.z + q.tx * lat, y), Y = [0, 1, 0];
  const PADS = [[TR.len * .235, 0], [TR.len * .47, -2.4], [TR.len * .74, 2.4]];
  TR.l.forEach((q, i) => {
    const r = TR.l[wrap(i + 1)], s = (o, a, b, y) => quad(o, side(q, a, y), side(q, b, y), side(r, b, y), side(r, a, y), Y); for (let k = 0; k < 4; k++) s(road, -WIDE + k * 3, -WIDE + k * 3 + 3, .1); for (const m of [-1, 1]) { s(line, m * (WIDE - .35), m * (WIDE - .15), .13); if (Math.abs(q.bend) > .022 || Math.abs(r.bend) > .022) s(i >> 1 & 1 ? red : white, m * WIDE, m * (WIDE + .75), .14); }
    /* the rail outside the corners. The front straight is open for people to walk across */
    if (!(q.z > 12 && Math.abs(q.x) < 34)) { const L = -(EDGE + .9) * SIDE(q), a = side(q, L, .35), b = side(r, L, .35); quad(rail, a, b, [b[0], b[1] + .55, b[2]], [a[0], a[1] + .55, a[2]], [-q.tz, 0, q.tx], true); if (i % 4 === 0) quad(post, side(q, L * 1.01 - .1, 0), side(q, L * 1.01 + .1, 0), side(q, L * 1.01 + .1, .9), side(q, L * 1.01 - .1, .9), [q.tx, 0, q.tz], true); }
  });
  /* which side is outside: the curve runs clockwise seen from above or not */
  function SIDE() { if (SIDE.v) return SIDE.v; let a = 0; PTS.forEach((p, i) => { const q = PTS[(i + 1) % PTS.length]; a += p[0] * q[1] - q[0] * p[1]; }); return SIDE.v = a > 0 ? 1 : -1; }
  for (let x = -20; x < 20; x += 1.25) for (let z = -18; z < 21; z += 1.25) { const h = [[x, z], [x + 1.25, z], [x + 1.25, z + 1.25], [x, z + 1.25]].map(([a, b]) => up(a, b, .062)); if (h.some(q => q[1] > .07)) quad(land, ...h, Y); }
  for (const [n, v] of Object.entries({ road, line, red, white, rail, post, land })) Gfx.mesh('race.' + n, v);

  /* ---------- the plot ---------- */
  Hub.section('track', {
    setup(p) {
      const n = Math.round(TR.len / 5); for (let i = 0; i < n; i++) { const q = TR.l[wrap(Math.round(i * TR.n / n))]; if (q.z > 12 && Math.abs(q.x) < 34) continue; const L = -(EDGE + .9) * SIDE(); p.solid(q.x - q.tz * L, q.z + q.tx * L, 5.4, .3, .9, 0, Math.atan2(-q.tz, q.tx)); }
      for (const x of [-46, 46]) p.solid(x, 32, 26, 5, 2.4); p.solid(18, 33, 8, 3, 3.2); for (const s of [-1, 1]) p.solid(spot(0, 0).x, spot(0, 0).z + s * 7.6, .6, .6, 6);
      p.thing({ id: 'race', x: -8, z: 31, r: 4.5, label: () => { const w = field(); return w.some(q => q.v.s === 'r') ? 'Join the next race' : w.length ? 'Join the race, ' + w.length + ' waiting' : 'Start a race'; }, use: join }); p.thing({ id: 'race2', x: 7, z: 31, r: 4.5, label: 'Race here', use: join });
    },
    floor: (p, x, z) => hill(x, z),
    still(p) {
      const M = (n, c, e) => p.draw('race.' + n, 0, 0, 0, 1, 1, 1, c, e); p.draw('box', 0, -.2, 0, p.w, .5, p.d, '#3f5f45'); p.draw('box', 0, -.18, 31.5, p.w - 2, .5, 8.6, '#565d66'); M('land', '#3f5f45'); M('road', '#2c3036'); M('line', '#e8eaea', .2); M('red', '#c8282c', .1); M('white', '#e8eaea', .1); M('rail', '#aab2b8'); M('post', '#4a5058');
      /* start line, grid and gantry */ const o = spot(0, 0); for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) p.draw('box', o.x - .8 + j * .8, .125, o.z - 5.5 + i, .8, .02, 1, (i + j) % 2 ? '#f2f3f3' : '#15171a', .15); for (let i = 0; i < 10; i++) { const [a, b] = gridSpot(i), q = spot(a + 2.4, b); p.draw('box', q.x, .13, q.z, .14, .02, 2.4, '#e8eaea', .3); }
      for (const s of [-1, 1]) p.draw('box', o.x, 3, o.z + s * 7.6, .5, 6, .5, '#2a2f36'); p.draw('box', o.x, 5.9, o.z, .7, 1.3, 15.6, '#15181c'); for (let i = -7; i <= 7; i++) for (const s of [0, 1]) p.draw('box', o.x + .37 * (s ? 1 : -1), 5.45 + (i & 1) * .3, o.z + i, .03, .3, 1, '#e8eaea', .3); for (let i = -2; i <= 2; i++) p.draw('ball', o.x - .4, 6.2, o.z + i * 1.1, .55, .55, .55, i < 2 ? '#ff3a2a' : '#4ae060', .9);
      /* boost pads */ for (const [a, b] of PADS) for (let i = 0; i < 3; i++) { const q = spot(a + i, b), t = Math.atan2(q.tx, q.tz), y = hill(q.x, q.z) + .15; for (const s of [-1, 1]) p.draw('box', q.x - q.tz * s * .55, y, q.z + q.tx * s * .55, .3, .03, 1.4, '#ffcf40', .9, t + s * .75); }
      /* stands, a race office, tyres and arrows on the corners */
      for (const x of [-46, 46]) for (let i = 0; i < 4; i++) { p.draw('box', x, .3 + i * .55, 30 + i * 1.25, 26, .6 + i * 1.1, 1.25, i % 2 ? '#8c2a2a' : '#d8dcdf'); } for (const x of [-46, 46]) { p.draw('box', x, 5.2, 32.6, 27, .2, 6, '#36a7c9', .2); for (const s of [-12.5, 0, 12.5]) p.draw('box', x + s, 2.6, 35.2, .25, 5.2, .25, '#2a2f36'); }
      p.draw('box', 18, 1.6, 33, 8, 3.2, 3, '#2b3138'); p.draw('box', 18, 1.9, 31.46, 6.6, 1.3, .05, '#8fd0f0', .5); p.draw('box', 18, 3.3, 32.6, 8.8, .2, 4, '#e8742a', .5);
      TR.l.forEach((q, i) => { if (Math.abs(q.bend) < .045 || i % 5) return; const L = -Math.sign(q.bend) * (WIDE + 1.7), x = q.x - q.tz * L, z = q.z + q.tx * L; if (Math.abs(L + (EDGE + .9) * SIDE()) > 3) return; const y = hill(x, z), t = Math.atan2(q.tx, q.tz); for (let k = -1; k <= 1; k++) p.draw('box', x + k * .55 * Math.cos(t), y + 1.1, z - k * .55 * Math.sin(t), .56, .8, .12, k ? '#d8302a' : '#f2f3f3', .3, t); p.draw('box', x, y + .35, z, 1.5, .7, .5, '#17181b', 0, t); });
      for (const [x, z] of [[-66, -33], [66, -33], [-66, 27], [66, 27], [0, -20], [-34, 2], [34, 2]]) { p.draw('box', x, 5, z, .3, 10, .3, '#2a2f36'); p.draw('box', x, 10, z, 2.6, .5, .8, '#fff2d8', 1); }
    },
    draw(p, tm) {
      /* the bots of my race, or of one I am watching */
      let id = 0, sd = 0, b = 0, n = 0, t = 0; if (st && st.s !== 'w') { ({ id, sd, b, n } = st); t = clock(st); } else { const q = field().find(o => o.v.s === 'r') || field().find(o => o.v.s === 'f'); if (q) { ({ id, sd, b, n } = q.v); const now = performance.now() / 1000; if (!saw || saw.id !== id) saw = { id, at: now - q.v.t, end: 0 }; if (q.v.s === 'r' && Math.abs(now - saw.at - q.v.t) > 1.5) saw.at = now - q.v.t; t = q.v.t > 0 ? now - saw.at : 0; } }
      if (!id) { botCars.clear(); return; } for (let i = 0; i < BOTS.length; i++) {
        if (i >= b) { botCars.delete(i); continue; } const q = bot(sd, i, n, t), w = world(spot(q.pr, q.lat)), old = botCars.get(i), a = old || { c: (i * 3 + 1) % COLORS.length, h: 1 + i, on: true, rd: BOTS[i][1] }, y = Hub.ground(w.x, w.z, 4); Object.assign(a, { x: w.x, y, z: w.z, ang: w.ang, vx: Math.sin(w.ang) * q.v, vz: Math.cos(w.ang) * q.v }); botCars.set(i, a);
        if (Hub.inView(a.x, a.z, 4, a.y) && Hub.near(a.x, a.z, 110)) { const f = Gfx.far; Gfx.far = !Hub.near(a.x, a.z, 32); Riding.paint(a, tm, .016); Gfx.far = f; }
      }
    },
    words(p) { if (st) return; p.say('Race here', -8, 2.2, 31, 16, UI.go); const r = field().filter(q => q.v.s === 'r'); if (r.length) { const l = r.map(q => q.n).join(', '); p.say('Racing: ' + l, 0, 7.4, 20, 16, '#fff'); } },
    step(p, dt) { if (!st) return; tick += dt; if (tick < .2) return; tick = 0; if (st.s === 'w') plan(); else if (st.s === 'f') { if (Hub._.live.sheet && tab && tab() !== st.drawn) { st.drawn = tab(); Show.ui(true); } } else if (st.s === 'r' && field().some(q => q.v.id === st.id && q.v.s === 'f' && !q.me) && !st.late) st.late = performance.now(); if (st && st.s === 'r' && st.late && performance.now() - st.late > LATE * 1000) { toast('The race is over'); st.t = Math.max(st.t, 0); st.s = 'f'; st.done = performance.now(); st.t = 899; tell(); mode.buttons = []; results(); } }
  }); let tick = 0;
  window.Race = { join, TR, bot, botTime, spot, world, LAPS, get state() { return st; }, table };
}
