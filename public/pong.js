/* Beer pong rules, the flight of the ball and a bot. No drawing here: tables.js shows the table.
   Six cups each and two throws a turn. Sink both and you throw again. A throw that bounces off the table first takes two cups.
   When a side's last cup goes, that side throws until it misses; clearing the other side's cups forces overtime with three cups each.
   A throw is three whole numbers, "x,y,z", the ball's speed in hundredths. Every page works out the flight from them with
   plain arithmetic only, so everyone sees the same result. Flights are worked out as if the thrower always throws towards +z. */
'use strict';
const Pong = (() => {
  const LEN = 6, WIDE = 1.8, TOP = .98, CUP_H = .42, RIM = .16, BALL = .068, FROM = [0, 1.72, -3.35], G = 9.8, DT = 1 / 240, MOST = 120;
  const SLOTS = [[0, 2.12], [-.18, 2.42], [.18, 2.42], [-.36, 2.72], [0, 2.72], [.36, 2.72]];
  const num = m => { let n = 0; for (; m; m &= m - 1) n++; return n; }, list = m => SLOTS.map((_, i) => i).filter(i => m >> i & 1);
  /* closes the gaps when three cups or one are left */
  const tidy = m => num(m) === 3 ? 7 : num(m) === 1 ? 1 : m;

  /* flight of a ball at a set of cups: { hit: slot or -1, bounced, path: [x, y, z] sixty times a second } */
  function fly(v, cups) {
    let [x, y, z] = FROM, [vx, vy, vz] = v, hops = 0, bounced = false, touched = false, hit = -1, cap = 0; const c = list(cups), path = [[x, y, z]], rim = TOP + CUP_H;
    for (let i = 1; i < 900 && hit < 0; i++) {
      vy -= G * DT; x += vx * DT; y += vy * DT; z += vz * DT;
      if (y < TOP + BALL && y > TOP - .1 && vy < 0 && x > -WIDE / 2 && x < WIDE / 2 && z > -LEN / 2 && z < LEN / 2) { y = TOP + BALL; vy = -vy * .82; vx *= .94; vz *= .94; if (!touched) bounced = true; if (++hops > 3) break; }
      if (y > TOP && y < rim + BALL && z > 1.8) for (const k of c) {
        const dx = x - SLOTS[k][0], dz = z - SLOTS[k][1], d = Math.sqrt(dx * dx + dz * dz); if (d > RIM + BALL) continue;
        if (d < RIM - .02 && y < rim - .03) { hit = k; break; }
        if (d < .0001) continue; const ux = dx / d, uz = dz / d; let nx, ny, nz, e;
        if (y > rim - .02) { const h = d - RIM, up = y - rim, q = Math.sqrt(h * h + up * up); if (q > BALL || q < .0001) continue; nx = ux * h / q; ny = up / q; nz = uz * h / q; e = 1.42; x += nx * (BALL - q); y += ny * (BALL - q); z += nz * (BALL - q); }
        else if (d > RIM) { nx = ux; ny = 0; nz = uz; e = 1.35; x += ux * (RIM + BALL - d); z += uz * (RIM + BALL - d); } else continue;
        touched = true; const s = vx * nx + vy * ny + vz * nz; if (s < 0) { vx -= e * s * nx; vy -= e * s * ny; vz -= e * s * nz; if (++cap > 40) i = 900; }
      }
      if (!(i & 3)) path.push([x, y, z]); if (y < BALL) break;
    }
    if (hit >= 0) path.push([SLOTS[hit][0], TOP + .12, SLOTS[hit][1]]); return { hit, bounced: bounced && hit >= 0, path };
  }

  /* where a throw comes down, for the aiming guide: { kind: 'cup' it goes in, 'rim' it clips a cup, 'table' or 'floor'; slot, bounced, at: [x, y, z], path up to there } */
  function land(v, cups) {
    const f = fly(v, cups), path = fly(v, 0).path, rim = TOP + CUP_H, on = p => p[0] > -WIDE / 2 && p[0] < WIDE / 2 && p[2] < LEN / 2, cut = (i, y) => { const a = path[i - 1], b = path[i], k = a[1] === b[1] ? 1 : (a[1] - y) / (a[1] - b[1]); return [a[0] + (b[0] - a[0]) * k, y, a[2] + (b[2] - a[2]) * k]; };
    if (f.hit >= 0) { const at = [SLOTS[f.hit][0], rim, SLOTS[f.hit][1]]; return { kind: 'cup', slot: f.hit, bounced: f.bounced, at, path: [...f.path.slice(0, -1).filter(p => p[1] > rim || p[2] < at[2] - .4), at] }; }
    for (let i = 1; i < path.length; i++) {
      const b = path[i], a = path[i - 1], z = b[2]; if (z > 1.8) for (const k of list(cups)) { const c = SLOTS[k], q = a[1] > rim && b[1] <= rim ? cut(i, rim) : b, d = Math.hypot(q[0] - c[0], q[2] - c[1]); if (q[1] <= rim + .001 && d < RIM + BALL) return { kind: 'rim', slot: k, bounced: false, at: q, path: [...path.slice(0, i), q] }; }
      /* a ball that turns back up has bounced; the first bounce of a low throw before the cups is on purpose */
      if (i > 1 && b[1] > a[1] && a[1] <= path[i - 2][1] && a[1] < TOP + .2 && !(a[2] < 1.4 && v[1] < 0)) return { kind: 'table', slot: -1, bounced: false, at: [a[0], TOP, a[2]], path: path.slice(0, i) };
      if (b[1] < TOP && !on(b)) return { kind: 'floor', slot: -1, bounced: false, at: cut(i, TOP), path: [...path.slice(0, i), cut(i, TOP)] };
    }
    const e = path[path.length - 1]; return { kind: 'floor', slot: -1, bounced: false, at: e, path };
  }

  /* cups: each seat's own cups as bits, t whose throw, left balls this turn, got cups this turn, reb the last-chance throws */
  const start = first => ({ cups: [63, 63], t: first, left: 2, got: 0, reb: false, n: 0, end: null, last: null });
  const read = str => { const m = /^(-?\d{1,4}),(-?\d{1,4}),(-?\d{1,4})$/.exec(str); return m ? [m[1] / 100, m[2] / 100, m[3] / 100] : null; };
  function play(s, str) {
    const v = read(str); if (!v || s.end) return null; const me = s.t, foe = 1 - me, f = fly(v, s.cups[foe]), n = { ...s, cups: [...s.cups], n: s.n + 1 }, took = []; let m = s.cups[foe];
    if (f.hit >= 0) { took.push(f.hit); m &= ~(1 << f.hit); if (f.bounced && m) { const k = list(m)[0]; took.push(k); m &= ~(1 << k); } }
    n.last = { by: me, cups: s.cups[foe], took, path: f.path, bounced: f.bounced }; n.cups[foe] = tidy(m); n.left--; n.got += took.length ? 1 : 0; const pass = () => { n.t = foe; n.left = 2; n.got = 0; };
    if (s.reb) { if (!took.length) n.end = { w: foe, why: 'the last cup' }; else if (!m) { n.cups = [7, 7]; n.reb = false; n.last.over = true; pass(); } else { n.left = 1; n.got = 0; } }
    else if (!m) { pass(); n.reb = true; n.left = 1; }
    else if (!n.left) { if (n.got > 1) { n.left = 2; n.got = 0; n.last.back = true; } else pass(); }
    if (!n.end && n.n >= MOST) { const a = num(n.cups[0]), b = num(n.cups[1]); n.end = { w: a === b ? -1 : a > b ? 0 : 1, why: 'cups left after ' + MOST + ' throws' }; }
    return n;
  }
  /* turn an aim into a throw. a: angle to the side, p: power 0 to 1, low: a bounce shot */
  function aim(a, p, low) { const f = low ? 5 + 4 * p : (6.1 + 2.7 * p) * .67, up = low ? -2.2 : (6.1 + 2.7 * p) * .742; return [Math.sin(a) * f, up, Math.cos(a) * f].map(v => Math.round(v * 100)).join(); }
  const at = i => SLOTS[i];
  /* skill 0 easy, 1 normal, 2 hard */
  function bot(s, skill = 1, rand = Math.random) {
    const l = list(s.cups[1 - s.t]), k = l[rand() * l.length | 0], [x, z] = SLOTS[k], a = Math.atan2(x, z - FROM[2]); let lo = 0, hi = 1;
    for (let i = 0; i < 12; i++) { const p = (lo + hi) / 2, v = read(aim(a, p, false)), h = TOP + CUP_H - FROM[1], t = (v[1] + Math.sqrt(v[1] * v[1] - 2 * G * h)) / G; if (v[2] * t + FROM[2] < z) lo = p; else hi = p; }
    const g = () => (rand() + rand() + rand() + rand() - 2) * 1.73, off = [1, .62, .34][skill]; return aim(a + g() * .034 * off, clampP(lo + g() * .062 * off), false);
  }
  const clampP = v => v < 0 ? 0 : v > 1 ? 1 : v;
  return { LEN, WIDE, TOP, CUP_H, RIM, BALL, FROM, start, play, over: s => s.end, aim, read, fly, land, list, num, at, bot };
})();
if (typeof module !== 'undefined') module.exports = Pong;
