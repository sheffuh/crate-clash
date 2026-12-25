/* What moves in the hub without anybody touching it: the time of day, birds, blossom, fireflies, balloons and drifting light. Load after hub.js.
   The time comes from the clock, so everybody sees the same sky. Hub.hour = 0..1 holds it still (0 noon, .5 sunset, .72 midnight, .95 sunrise), null lets it run */
'use strict';
{
  const DAY = 14 * 60, K = (at, o) => ({ at, ...o }), KEYS = [
    K(0, { zen: [.2, .44, .78], hor: [.72, .84, .9], glow: [1, .93, .76], light: [1.24, 1.13, .94], amb: 1.2, stars: 0, night: 0, sun: [.42, .8, .44] }),
    K(.36, { zen: [.22, .42, .74], hor: [.8, .82, .82], glow: [1, .86, .62], light: [1.26, 1.05, .8], amb: 1.12, stars: 0, night: .1, sun: [.62, .62, .4] }),
    K(.5, { zen: [.2, .24, .5], hor: [.92, .62, .5], glow: [1, .62, .34], light: [1.2, .82, .56], amb: 1.02, stars: .15, night: .7, sun: [.78, .42, .36] }),
    K(.6, { zen: [.09, .14, .33], hor: [.44, .38, .54], glow: [.9, .5, .4], light: [.62, .56, .68], amb: .95, stars: .7, night: 1, sun: [.6, .55, .4] }),
    K(.72, { zen: [.05, .09, .24], hor: [.2, .28, .48], glow: [.5, .6, .85], light: [.4, .5, .74], amb: .86, stars: 1, night: 1, sun: [-.4, .75, .3] }),
    K(.86, { zen: [.08, .13, .32], hor: [.4, .4, .58], glow: [.9, .56, .5], light: [.56, .56, .72], amb: .94, stars: .6, night: 1, sun: [-.5, .6, .3] }),
    K(.95, { zen: [.24, .38, .68], hor: [.95, .74, .62], glow: [1, .74, .5], light: [1.12, .88, .68], amb: 1.06, stars: 0, night: .35, sun: [-.1, .6, .45] })], END = { ...KEYS[0], at: 1 };
  const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], k)) : lerp(a, b, k), sky = {}; Hub.hour = null;
  const hour = () => Hub.hour !== null ? ((+Hub.hour || 0) % 1 + 1) % 1 : Date.now() / 1000 / DAY % 1;
  function setSky() { const h = hour(); let i = KEYS.length - 1; while (KEYS[i].at > h) i--; const a = KEYS[i], b = KEYS[i + 1] || END, k = (h - a.at) / (b.at - a.at); for (const n of ['zen', 'hor', 'glow', 'light', 'amb', 'stars', 'night', 'sun']) sky[n] = mix(a[n], b[n], k); Gfx.cam.sky = sky; Gfx.cam.sun = sky.sun; }

  const D = (...a) => Gfx.draw(...a), clock = () => calm.matches ? 40 : Date.now() / 1000 % 86400;
  /* a flock: each bird is two wings. Around x, z at height y, on a circle r wide */
  const FLOCKS = [[0, 10, 24, 40, 9, .16], [-70, -60, 19, 22, 6, -.2], [90, 172, 12, 30, 9, .19], [94, -150, 16, 26, 6, -.17]];
  function birds(t) {
    if (sky.night > .9) return; FLOCKS.forEach(([x, z, y, r, n, w], f) => { if (!Hub.near(x, z, 110)) return; for (let i = 0; i < n; i++) {
      const a = t * w + f * 2 - Math.sign(w) * i * .1, q = r + Math.sin(i * 2.4 + t * .3) * 2.6, X = x + Math.sin(a) * q, Z = z + Math.cos(a) * q, Y = y + Math.sin(t * .4 + i) * 1.4 + (i % 3) * .5, yaw = a + (w > 0 ? Math.PI / 2 : -Math.PI / 2); if (!Hub.inView(X, Z, 1, Y)) continue;
      const glide = Math.sin(t * .7 + i * 1.3) > .5, fl = glide ? .15 : Math.sin(t * 9 + i * 2) * .7, c = Math.cos(yaw), s = Math.sin(yaw), col = f > 1 ? '#f2f4f4' : '#38424c'; for (const k of [-1, 1]) D('box', T(X + c * k * .34 * Math.cos(fl), Y + .34 * Math.sin(fl), Z - s * k * .34 * Math.cos(fl), .7, .05, .26, yaw, 0, k * fl), col); D('box', T(X, Y, Z, .14, .13, .66, yaw), col);
    } });
  }
  /* blossom on the wind by day, fireflies by night, both around whoever is looking */
  function air(t) {
    const e = Hub.me, low = Gfx.quality === 'low' ? 10 : 26, night = sky.night > .8; for (let i = 0; i < low; i++) {
      const w = 34, X = e.x + (((i * 7.31 + t * (night ? .12 : .7) + 9e3 - e.x) % w) + w) % w - w / 2, Z = e.z + (((i * 11.17 + t * (night ? .1 : .35) + 9e3 - e.z) % w) + w) % w - w / 2; if (!Hub.inView(X, Z, .5, 1)) continue;
      if (night) { if (!Hub.lawn(X, Z)) continue; const b = Math.max(0, Math.sin(t * 1.7 + i * 2.1)); if (b > .1) Gfx.glow('ball-', T(X + Math.sin(t + i) * .5, .8 + Math.sin(t * .8 + i * 3) * .5, Z, .3, .3, .3), '#d8ff70', b * .8); }
      else { const y = 5 - (t * .45 + i * .83) % 5; D('box', T(X + Math.sin(t * 1.3 + i) * .4, y, Z, .13, .02, .09, t + i, t * 1.4 + i, i), i % 3 ? '#f4bccf' : '#fbe6ec'); }
    }
  }
  const BALLOONS = [['#e0483c', '#f5efe0', 70, 0], ['#2a8ac0', '#f2c33c', 100, 2.4], ['#7a4ac0', '#f5efe0', 130, 4.4]];
  function balloons(t) { BALLOONS.forEach(([c, d, r, a0], i) => { const a = a0 + t * .006, x = Math.sin(a) * r, z = Math.cos(a) * r, y = 46 + i * 7 + Math.sin(t * .2 + i) * 2; if (!Hub.inView(x, z, 9, y)) return; D('ball-', T(x, y, z, 11, 13, 11, t * .02), c, .08); D('cyl-', T(x, y, z, 11.15, 1.6, 11.15, t * .02), d, .08); D('cone-', T(x, y - 6.4, z, 6.6, 5, 6.6, 0, Math.PI), c, .08); D('box', T(x, y - 10.4, z, 1.7, 1.4, 1.7), '#8a6440'); }); }

  Hub.world({ draw() { if (!Gfx.ok || Hub.indoors && Hub.indoors.shut) return; const t = clock(), was = Gfx.far; Gfx.far = true; birds(t); if (!Hub.indoors) air(t); balloons(t); Gfx.far = was; } });
  Hub.sky = setSky;
}
