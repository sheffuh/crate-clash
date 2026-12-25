/* Crate Clash vapes and bongs: the items of the two smoke cases, their models, the puff animation and the smoke itself.
   Load after items.js and before shop.js. smoke-hub.js puts them in people's hands and builds the lounge.
   Smoke.step(person, key, dt, count) once a frame for each person: a puff starts when their count rises, so only the item's key and
   that count travel between players and every screen makes its own smoke. Smoke.air(dt) once a frame before Gfx.flush draws it. */
'use strict';
const Smoke = (() => {
  /* name, rarity 0 to 4, look. trick: what the cloud does. Never rename one: saved inventories find it by name */
  const CASES = [
    { id: 'vapes', type: 'vape', name: 'Cloud Chaser', mul: .8, look: ['#1f3f5c', '#7af0e0', 3, '#48f0f0'], blurb: 'Vapes to smoke in the central hub. From quiet little sticks to clouds in six colours.', items: [
      ['Blue Razz Stick', 0, { shape: 'stick', a: '#2a78e0', b: '#7ac8ff', led: '#60d0ff', smoke: ['#dcecff'] }], ['Mango Stick', 0, { shape: 'stick', a: '#ff9a28', b: '#ffd860', led: '#ffe060', smoke: ['#fff0d8'] }],
      ['Graphite Pod', 0, { shape: 'pod', a: '#3a4048', b: '#7a848e', led: '#ffffff', smoke: ['#eef0f2'] }], ['Mint Pod', 1, { shape: 'pod', a: '#5cd8b0', b: '#e8fff6', led: '#b0ffe0', smoke: ['#c8ffe8', '#f0fffa'] }],
      ['Brass Boiler', 1, { shape: 'steam', a: '#b8823a', b: '#5a3418', led: '#ff9030', smoke: ['#f4e8d8'], trick: 'rings' }], ['Neon Box', 2, { shape: 'box', a: '#1c1838', b: '#e044c8', led: '#48f0f0', smoke: ['#ff9aec', '#9af4ff'], trick: 'rings' }],
      ['Dragon\'s Breath', 3, { shape: 'box', a: '#8c1a10', b: '#f0a020', led: '#ffd040', smoke: ['#ffb070', '#ff7050', '#ffe0a0'], trick: 'nostrils', horns: 1 }], ['Rainbow Wings', 4, { shape: 'box', a: '#f4f0ff', b: '#ffc840', led: '#ff80d0', smoke: ['#ff90b0', '#ffd080', '#fff090', '#90f0b0', '#90c8ff', '#d0a0ff'], trick: 'rainbow', wings: 1 }]] },
    { id: 'bongs', type: 'bong', name: 'Blown Glass', mul: 1, look: ['#3c6a2e', '#d8f0a0', 9, '#ffe070'], blurb: 'Bongs to smoke in the central hub. They bubble, glow and make the biggest clouds.', items: [
      ['Green Beaker', 0, { shape: 'beaker', a: '#3aa85a', b: '#8ae0a0', water: '#4ac8b0', smoke: ['#e8ece6'] }], ['Amber Tube', 0, { shape: 'tube', a: '#c87820', b: '#ffc870', water: '#d8a050', smoke: ['#f0ebe0'] }],
      ['Cobalt Bubble', 0, { shape: 'bubble', a: '#2850c8', b: '#80a8ff', water: '#48a0f0', smoke: ['#e4eaf4'] }], ['Pineapple', 1, { shape: 'pineapple', a: '#e8b030', b: '#a86a18', water: '#ffe080', smoke: ['#fff4c8', '#f4f0e0'] }],
      ['Prickly Pete', 1, { shape: 'cactus', a: '#3c9a48', b: '#e85a90', water: '#a0e8a0', smoke: ['#dcf4d8'] }], ['Lava Lamp', 2, { shape: 'lava', a: '#6a28b0', b: '#ff7028', water: '#ff4880', smoke: ['#ffb8a0', '#e0a0ff'], trick: 'rings' }],
      ['Skull King', 3, { shape: 'skull', a: '#ece4d0', b: '#2c2420', water: '#50ff90', smoke: ['#a0ffc0', '#d8ffe4'], trick: 'nostrils' }], ['Golden Wizard', 4, { shape: 'wizard', a: '#d8a020', b: '#4a28a0', water: '#a070ff', smoke: ['#c8a0ff', '#ffd880', '#a0d0ff'], trick: 'rainbow' }]] }
  ];

  /* ---------- models. The mouthpiece is at the origin and the item hangs below it, front towards +z. hot 0..1: being used ---------- */
  const part = (M, m, x, y, z, w, h, d, col, em = 0, rx = 0, ry = 0, rz = 0) => Gfx.draw(m, Mat.mul(M, T(x, y, z, w, h, d, ry, rx, rz)), col, em);
  function vape(M, L, hot, tm) {
    const led = .35 + .65 * hot;
    if (L.shape === 'stick') { part(M, 'rbox', 0, -.03, 0, .06, .08, .04, '#22262a'); part(M, 'rbox', 0, -.22, 0, .1, .34, .075, L.a); part(M, 'rbox', 0, -.33, 0, .104, .14, .079, L.b); part(M, 'box', 0, -.39, .04, .04, .012, .006, L.led, led); return; }
    if (L.shape === 'pod') { part(M, 'rbox', 0, -.03, 0, .08, .08, .05, '#16181b'); part(M, 'rbox', 0, -.2, 0, .15, .28, .07, L.a); part(M, 'rbox', 0, -.12, .004, .11, .09, .07, L.b); part(M, 'box', 0, -.23, .036, .012, .07, .006, L.led, led); return; }
    if (L.shape === 'steam') { part(M, 'cyl', 0, -.03, 0, .05, .08, .05, '#2a1c12'); part(M, 'cyl', 0, -.12, 0, .1, .12, .1, '#ffb050', .3 + .6 * hot); for (const y of [-.06, -.18]) part(M, 'cyl', 0, y, 0, .13, .025, .13, L.a); part(M, 'cyl', 0, -.33, 0, .13, .28, .13, L.b); for (const y of [-.24, -.33, -.42]) part(M, 'cyl', 0, y, 0, .142, .022, .142, L.a); part(M, 'cyl', .075, -.3, 0, .07, .03, .07, L.a, 0, 0, 0, Math.PI / 2); part(M, 'ring', .09, -.3, 0, .08, .05, .08, L.a, 0, 0, tm, Math.PI / 2); return; }
    part(M, 'cyl', 0, -.03, 0, .05, .07, .05, '#16181b'); part(M, 'cyl', 0, -.11, 0, .1, .1, .1, L.smoke[0], .25 + .5 * hot); for (const y of [-.055, -.165]) part(M, 'cyl', 0, y, 0, .112, .02, .112, L.b); part(M, 'rbox', 0, -.31, 0, .2, .27, .12, L.a); part(M, 'rbox', 0, -.31, 0, .206, .06, .126, L.b); part(M, 'box', 0, -.245, .062, .12, .055, .006, L.led, led); part(M, 'ball', 0, -.385, .06, .045, .045, .02, L.led, .3 + .6 * hot);
    if (L.horns) for (const s of [-1, 1]) part(M, 'cone', s * .1, -.17, 0, .05, .12, .05, '#ffe0a0', 0, 0, 0, -s * .5); if (L.wings) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) part(M, 'rbox', s * (.14 + i * .035), -.25 - i * .05, -.03, .12 - i * .02, .045, .02, '#ffffff', .3, 0, 0, s * (.5 + Math.sin(tm * 5) * .12 - i * .2));
  }
  /* glass is a solid tinted frame with a see-through shell that glows a little */
  function bong(M, L, hot, tm) {
    const g = (m, x, y, z, w, h, d, k = .3, rx = 0, rz = 0) => Gfx.glow(m, Mat.mul(M, T(x, y, z, w, h, d, 0, rx, rz)), L.b, k), rim = (y, w) => part(M, 'ring', 0, y, 0, w, w * .8, w, L.b, .15), N = L.shape, slosh = Math.sin(tm * 14) * .012 * hot;
    /* bowl and stem, lit while in use */
    const bowl = (y, z) => { part(M, 'cyl', 0, y, z, .035, .24, .035, L.b, .1, .75); part(M, 'cone', 0, y + .12, z + .1, .11, .12, .11, L.a, 0, Math.PI); part(M, 'ball', 0, y + .165, z + .1, .085, .05, .085, hot > .1 ? '#ff7a20' : '#4a6a30', hot); if (hot > .1) Gfx.glow('ball', Mat.mul(M, T(0, y + .18, z + .1, .24, .24, .24)), '#ff8030', .5 * hot); };
    const neck = (top, len, w, col = L.a) => { for (let i = 0; i < 2; i++) part(M, 'cyl', 0, top - len * (.32 + .42 * i), 0, w * 1.02, .02, w * 1.02, col); part(M, 'cyl', 0, top - len / 2, 0, w * .82, len, w * .82, col, .06); g('cyl', 0, top - len / 2, 0, w * 1.05, len, w * 1.05); rim(top, w * 1.35); };
    const bubbles = (y, r) => { if (hot > .1) for (let i = 0; i < 5; i++) { const t = (tm * 2.2 + i / 5) % 1; part(M, 'ball', Math.cos(i * 2.5) * r, y + t * .14, Math.sin(i * 2.5) * r, .035, .035, .035, '#ffffff', .7); } };
    if (N === 'beaker') { neck(0, .4, .13); part(M, 'cone', 0, -.45, 0, .4, .36, .4, L.a, .05); part(M, 'cone', 0, -.515 + slosh, 0, .415, .24, .415, L.water, .3); part(M, 'cyl', 0, -.645, 0, .42, .035, .42, L.b); bubbles(-.52, .15); bowl(-.4, .15); }
    if (N === 'tube') { neck(0, .6, .16); part(M, 'cyl', 0, -.53 + slosh, 0, .165, .15, .165, L.water, .3); part(M, 'cyl', 0, -.63, 0, .32, .045, .32, L.a); bubbles(-.56, .085); bowl(-.42, .12); }
    if (N === 'bubble') { neck(0, .36, .13); part(M, 'ball', 0, -.47, 0, .36, .34, .36, L.a, .05); part(M, 'ball', 0, -.5 + slosh, 0, .37, .25, .37, L.water, .3); g('ball', 0, -.47, 0, .42, .4, .42, .35); part(M, 'cyl', 0, -.65, 0, .24, .04, .24, L.a); bubbles(-.46, .17); bowl(-.4, .17); }
    if (N === 'pineapple') { neck(0, .2, .12, '#3f8a38'); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; part(M, 'cone', Math.cos(a) * .09, -.17, Math.sin(a) * .09, .07, .22, .07, i % 2 ? '#3f8a38' : '#5cae48', 0, Math.sin(a) * .7, 0, -Math.cos(a) * .7); } part(M, 'ball', 0, -.45, 0, .36, .46, .36, L.a); for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { const a = (i + r % 2 / 2) / 7 * TAU, y = -.31 - r * .095, w = .18 * Math.sqrt(Math.max(0, 1 - ((y + .45) / .23) ** 2)); part(M, 'ball', Math.cos(a) * w, y, Math.sin(a) * w, .06, .06, .06, L.b); } bowl(-.42, .17); }
    if (N === 'cactus') { neck(0, .12, .12, L.b); part(M, 'rbox', 0, -.34, 0, .24, .44, .24, L.a); for (let i = 0; i < 4; i++) part(M, 'rbox', 0, -.34, 0, .05, .43, .27, shade(L.a, .15), 0, 0, i * Math.PI / 4); for (const s of [-1, 1]) { part(M, 'rbox', s * .17, -.34 + s * .04, 0, .16, .09, .1, L.a); part(M, 'rbox', s * .22, -.27 + s * .04, 0, .09, .2, .1, L.a); part(M, 'ball', s * .22, -.16 + s * .04, 0, .08, .06, .08, L.b, .1); } for (const s of [-1, 1]) part(M, 'ball', s * .05, -.27, .135, .035, .05, .02, '#1a2014'); part(M, 'rbox', 0, -.33, .137, .07, .018, .015, '#1a2014'); part(M, 'cyl', 0, -.6, 0, .28, .12, .28, '#b8603a'); part(M, 'cyl', 0, -.55, 0, .32, .04, .32, '#d07848'); bowl(-.48, .15); }
    if (N === 'lava') { neck(0, .14, .11, '#c0c6d0'); part(M, 'cone', 0, -.2, 0, .26, .24, .26, L.a, .25); part(M, 'cyl', 0, -.4, 0, .25, .22, .25, L.a, .25); for (let i = 0; i < 5; i++) { const t = (tm * (.12 + hot * .5) + i * .21) % 1, r = .07 + .04 * Math.sin(i * 3); part(M, 'ball', Math.cos(i * 2.2) * .085, -.5 + t * .32, Math.sin(i * 2.2) * .085, r * 1.5, r * 1.8, r * 1.5, i % 2 ? L.b : L.water, .9); } g('cyl', 0, -.38, 0, .33, .32, .33, .4); part(M, 'cone', 0, -.56, 0, .38, .2, .38, '#c0c6d0'); part(M, 'cyl', 0, -.65, 0, .4, .04, .4, '#8a929e'); bowl(-.46, .16); }
    if (N === 'skull') { neck(0, .26, .13, '#8a7a60'); part(M, 'ball', 0, -.4, 0, .4, .38, .42, L.a); part(M, 'rbox', 0, -.56, .05, .25, .16, .25, L.a); for (const s of [-1, 1]) { part(M, 'ball', s * .085, -.41, .17, .115, .12, .08, L.b); part(M, 'ball', s * .085, -.41, .205, .05, .05, .03, L.water, .5 + .5 * hot); Gfx.glow('ball', Mat.mul(M, T(s * .085, -.41, .21, .16, .16, .16)), L.water, .15 + .5 * hot); } part(M, 'cone', 0, -.49, .195, .05, .06, .03, L.b); for (let i = -2; i <= 2; i++) part(M, 'box', i * .042, -.6, .18, .008, .08, .01, L.b); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; part(M, 'cone', Math.cos(a) * .1, -.2, Math.sin(a) * .1, .06, .1, .06, '#ffc91f', .2); } part(M, 'cyl', 0, -.25, 0, .27, .05, .27, '#ffc91f', .15); bowl(-.42, .22); }
    if (N === 'wizard') { neck(0, .34, .13); part(M, 'cone', 0, -.34, 0, .3, .3, .3, L.b); part(M, 'cyl', 0, -.47, 0, .42, .03, .42, L.b); part(M, 'cyl', 0, -.44, 0, .25, .045, .25, L.a, .2); part(M, 'ball', 0, -.6, 0, .34, .32, .34, '#1c1040'); for (let i = 0; i < 7; i++) { const a = i * 2.4 + tm * (.6 + hot * 3), y = -.6 + Math.sin(i * 1.9) * .11, r = Math.sqrt(Math.max(.002, .0289 - (y + .6) ** 2)) + .008; part(M, 'ball', Math.cos(a) * r, y, Math.sin(a) * r, .035, .035, .035, i % 2 ? '#ffe070' : L.water, 1); } g('ball', 0, -.6, 0, .42, .4, .42, .4 + .4 * hot); part(M, 'cyl', 0, -.76, 0, .28, .05, .28, L.a, .1); for (let i = 0; i < 4; i++) { const a = tm * 1.5 + i / 4 * TAU; part(M, 'ball', Math.cos(a) * .28, -.36 + Math.sin(a * 2) * .06, Math.sin(a) * .28, .03, .03, .03, '#ffe070', 1); } bowl(-.55, .17); }
  }
  /* M: matrix of the mouthpiece */
  const model = (d, M, hot, tm) => (d.type === 'vape' ? vape : bong)(M, d, hot, tm);
  Items.group({ id: 'smoke', name: 'Smokes', use: 'Take out', off: 'Put away' });
  /* standing on its own, for cases, pictures and shelves: [size, height of the mouthpiece] */
  const STAND = { vape: [1.9, .48], bong: [1.15, .785] };
  for (const c of CASES) {
    const [k, y] = STAND[c.type]; Items.type(c.type, { group: 'smoke', view: { r: .68, y: .52, turn: .35 }, draw: (P, d, tm, st, M) => model(d, Mat.mul(M, T(0, y * k, 0, k, k, k)), 0, tm) });
    Items.addCase({ id: c.id, name: c.name, group: 'smoke', mul: c.mul, look: c.look, blurb: c.blurb, items: c.items.map(([name, rare, look]) => [c.type, name, rare, look]) });
  }
  const get = key => { const d = typeof key === 'string' ? Items.of(key) : null; return d && d.group === 'smoke' ? d : null; };

  /* ---------- smoke: soft round sprites, one draw call for all of them ---------- */
  const MAX = 240; let small = false; let gl = null, prog = null, vao = null, buf = null, drawing = false; const puffs = [], data = new Float32Array(MAX * 9);
  const VS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 c; layout(location=2) in float r; uniform mat4 VP; uniform vec3 X, Y; out vec2 u; out vec4 k; out float s;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; u=q; k=c; s=r; gl_Position=VP*vec4(a.xyz+(X*q.x+Y*q.y)*a.w,1.); }`;
  const FS = `#version 300 es
precision mediump float; in vec2 u; in vec4 k; in float s; out vec4 o;
void main(){ float l=dot(u,u); if(l>1.) discard; float a=s; vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*u;
 float n=sin(q.x*4.+s*3.+sin(q.y*3.+s))*sin(q.y*5.-s*2.+sin(q.x*4.)); float f=(1.-l); f=f*f*(.82+.3*n); o=vec4(k.rgb*(.86+.16*u.y+.08*n),k.a*f); }`;
  Gfx.layer({
    setup(g, make) { gl = g; prog = make(VS, FS); vao = g.createVertexArray(); g.bindVertexArray(vao); buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, data.byteLength, g.DYNAMIC_DRAW); [[0, 4, 0], [1, 4, 16], [2, 1, 32]].forEach(([i, n, o]) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 36, o); g.vertexAttribDivisor(i, 1); }); },
    shadow() { }, main() { }, clear() { },
    after(v) {
      if (!drawing) return; drawing = false; if (!puffs.length) return; const e = v.eye, m = v.vp; let n = 0;
      for (const p of puffs) p.d = (p.x - e[0]) ** 2 + (p.y - e[1]) ** 2 + (p.z - e[2]) ** 2; puffs.sort((a, b) => b.d - a.d);
      for (const p of puffs) { const u = p.t / p.life, w = lerp(p.s0, p.s1, 1 - (1 - u) * (1 - u)), d = Math.sqrt(p.d), near = clamp((d - w * .6) / 2.2, 0, 1), a = p.a * Math.min(1, p.t * 7) * (1 - u) ** 1.4 * near * clamp((60 - d) / 20, 0, 1); if (a < .004 || n >= MAX) continue; data.set([p.x, p.y, p.z, w, p.c[0] * v.dim, p.c[1] * v.dim, p.c[2] * v.dim, a, p.r + p.t * p.sp], n++ * 9); }
      if (!n) return; const lx = Math.hypot(m[0], m[4], m[8]), ly = Math.hypot(m[1], m[5], m[9]); gl.useProgram(prog.p); gl.uniformMatrix4fv(prog.u.VP, false, m); gl.uniform3f(prog.u.X, m[0] / lx, m[4] / lx, m[8] / lx); gl.uniform3f(prog.u.Y, m[1] / ly, m[5] / ly, m[9] / ly);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * 9)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
  });
  /* when there is too much in the air the oldest goes first */
  function add(o) { const max = small ? 110 : MAX; while (puffs.length >= max) { let k = 0; for (let i = 1; i < puffs.length; i++) if (puffs[i].t / puffs[i].life > puffs[k].t / puffs[k].life) k = i; puffs.splice(k, 1); } puffs.push(Object.assign({ t: 0, r: Math.random() * 6, sp: (Math.random() - .5) * .8, drag: 1.5, up: .16 }, o)); }
  function move(dt) { for (let i = puffs.length; i--;) { const p = puffs[i]; p.t += dt; if (p.t >= p.life) { puffs.splice(i, 1); continue; } const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k + p.up * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } }

  /* ---------- one puff: hand up, breathe in, hand down, breathe out ---------- */
  const mem = new WeakMap(), LIFT = .4, IN = 1.5, DOWN = 1.9, OUT = 3.1, WAIT = 3.4, R = () => Math.random() - .5, SC = .92, FAR = 45, soft = v => v * v * (3 - 2 * v);
  const of = a => { let s = mem.get(a); if (!s) mem.set(a, s = { t: 9, id: '', out: 0, seen: null }); return s; };
  const ready = a => of(a).t >= WAIT;
  const near = a => clamp(1 - Math.hypot(a.x - Gfx.cam.eye[0], a.y - Gfx.cam.eye[1], a.z - Gfx.cam.eye[2]) / 22, 0, 1);
  /* up is above 0 for someone sitting */
  const face = up => up ? -.12 : .46, mouth = (a, f = .5, y = .8, up = 0) => { const s = Math.sin(a.ang), c = Math.cos(a.ang); return [a.x + s * f * SC, a.y + up + (y + face(up)) * SC, a.z + c * f * SC, s, c]; };
  function breathe(a, p, s, up = 0) {
    const L = p, few = calm.matches ? .4 : small ? .6 : 1, big = p.type === 'bong' ? 1.35 : 1, [x, y, z, S, C] = mouth(a, .48, .8, up), vx = a.vx || 0, vz = a.vz || 0, col = i => hexRGB(L.smoke[i % L.smoke.length]), u = clamp((s.t - DOWN) / (OUT - DOWN), 0, 1), want = Math.floor(u * 20 * few);
    if (L.trick === 'rings') { const rings = Math.floor(u * 3.01); while (s.out < rings) { const k = s.out++, c = col(k), n = few < 1 ? 9 : 14; for (let i = 0; i < n; i++) { const q = i / n * TAU, cx = Math.cos(q), cy = Math.sin(q), v = 2.3 - k * .3, g = .3; add({ x: x + C * cx * .1, y: y + cy * .1, z: z - S * cx * .1, vx: S * v + C * cx * g + vx * .6, vy: .25 + cy * g, vz: C * v - S * cx * g + vz * .6, life: 2.6, s0: .07, s1: .2, a: .62, c, drag: .75, up: .05 }); } } return; }
    while (s.out < want) {
      const i = s.out++, c = L.trick === 'rainbow' ? col(Math.floor(i / 20 / few * L.smoke.length)) : col(Math.random() * L.smoke.length | 0);
      if (L.trick === 'nostrils') { const d = i % 2 ? 1 : -1, v = 2.1 + Math.random() * .5; add({ x: x + C * d * .08, y: y + .06, z: z - S * d * .08, vx: S * v + C * d * 1.1 + vx * .5, vy: -.75, vz: C * v - S * d * 1.1 + vz * .5, life: 2.6 + Math.random(), s0: .07, s1: .5 * big, a: .55, c, drag: 1.9, up: .5 }); continue; }
      const v = 1.7 + Math.random() * 1.1; add({ x, y, z, vx: S * v + R() * .7 + vx * .5, vy: .15 + R() * .5, vz: C * v + R() * .7 + vz * .5, life: 2.8 + Math.random() * 1.6, s0: .08, s1: (.5 + Math.random() * .35) * big, a: .5, c });
    }
  }
  /* once a frame for each person. n: how many puffs they have taken. A rise starts one, unless the last is still going */
  function step(a, key, dt, n, up = 0) {
    const s = of(a), p = get(key); if (s.seen !== null && n > s.seen && p && s.t >= WAIT) { s.t = 0; s.id = key; s.out = s.snd = 0; } s.seen = n; if (s.t > 9) return; s.t += dt; if (!p || key !== s.id) { s.t = 9.1; return; }
    const v = near(a); if (s.snd < 1 && s.t > LIFT) { s.snd = 1; if (v > .05) p.type === 'bong' ? Snd.bubble(v) : Snd.puff(.5 * v, 1); } if (s.snd < 2 && s.t > DOWN) { s.snd = 2; if (v > .05) Snd.puff(v, 0); }
    if (s.t > DOWN && s.t < OUT + .1 && Hub.near(a.x, a.z, FAR)) breathe(a, p, s, up);
  }
  /* how far the hand is up, for drawChar's st.hand */
  const lift = a => { const s = mem.get(a); return !s || s.t > DOWN ? 0 : s.t < LIFT ? soft(s.t / LIFT) : s.t < IN ? 1 : soft(1 - (s.t - IN) / (DOWN - IN)); };
  /* the item in the person's hand, at rest or at the mouth. up: how far they are lifted, such as on a sofa */
  function draw(a, key, tm, up = 0) {
    const p = get(key); if (!p || !Hub.near(a.x, a.z, FAR)) return; const h = lift(a), hot = h >= 1 ? 1 : 0, bg = p.type === 'bong', S = Math.sin(a.ang), C = Math.cos(a.ang);
    const m = .9 + face(up), at = bg ? [lerp(up ? .24 : .38, .06, h), lerp(up ? .55 : .86, m, h), lerp(up ? .42 : .2, .5, h)] : [lerp(up ? .22 : .38, .05, h), lerp(up ? .24 : .62, m, h), lerp(up ? .42 : .16, .47, h)], x = at[0] * SC, z = at[2] * SC, k = SC * (bg ? .95 : 1.15);
    model(p, T(a.x + x * C + z * S, a.y + up + at[1] * SC, a.z - x * S + z * C, k, k, k, a.ang, bg ? lerp(0, -.28, h) : lerp(.1, -1.15, h), 0), hot, tm); if (hot && !bg) { const [X, Y, Z] = mouth(a, .7, .75, up); Gfx.glow('ball', T(X, Y, Z, .35, .35, .35), p.led, .35); }
  }
  /* once a frame, before Gfx.flush. Smoke shows only in frames that ask for it, so never in item pictures */
  function air(dt) { small = touch || innerWidth < 700; move(dt); drawing = true; }
  return { CASES, get, step, draw, ready, lift, air, clear() { puffs.length = 0; drawing = false; }, get count() { return puffs.length; } };
})();
