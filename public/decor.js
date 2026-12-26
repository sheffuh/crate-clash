/* What fills the hub: walls, half walls, hedges, skins in glass cases, adverts, neon signs with pictures, and the insides of the buildings.
   Load after displays.js (the cases) and adverts.js (what the billboards show), and before showroom.js.
   Pictures are kept on two sheets, small ones and adverts, and each sheet is one draw. Decor.pic(id, x, y, z, turn, w, h, glow) hangs one:
   the id of a place in ART for its neon sign, 'wide' or 'tall' for an advert that is picked by itself, or 'wide:casino' for a certain one */
'use strict';
const Decor = window.Decor = (() => {
  const Decor0 = { on: false, words: [], paint() { } };
  const D = (...a) => Gfx.draw(...a), PI = Math.PI, pick = Props.pick;

  /* ---------- pictures: drawn once on canvas. c is a 2D context scaled so that a picture is always 100 by 100 ---------- */
  const neon = (c, col, w = 5) => { c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 9; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; };
  const line = (c, l, shut) => { c.beginPath(); l.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (shut) c.closePath(); c.stroke(); };
  const ring = (c, x, y, r, a = 0, b = TAU) => { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); }, dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const say = (c, s, x, y, z, col, font = '"Barlow Condensed","Arial Narrow",system-ui,sans-serif', w = 92) => { c.font = `800 ${z}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y, w); };
  const W1 = '#ffffff', ART = {
    casino(c) { neon(c, '#ffd050'); c.save(); c.translate(36, 56); c.rotate(-.25); c.strokeRect(-20, -20, 40, 40); for (const [x, y] of [[-10, -10], [10, 10], [0, 0], [10, -10], [-10, 10]]) dot(c, x, y, 3.6, W1); c.restore(); neon(c, '#ff5a6a', 7); line(c, [[58, 22], [84, 22], [68, 60]]); neon(c, '#ffd050', 3); for (const [x, y] of [[20, 16], [88, 74], [52, 88]]) { line(c, [[x - 6, y], [x + 6, y]]); line(c, [[x, y - 6], [x, y + 6]]); } },
    poker(c) { for (const [r, s, col] of [[-.3, '\u2660', '#7ff0c0'], [.22, '\u2665', '#ff5a7a']]) { c.save(); c.translate(50, 60); c.rotate(r); c.translate(r * 45, -12); c.fillStyle = '#10221a'; c.fillRect(-19, -28, 38, 56); neon(c, col, 4); c.strokeRect(-19, -28, 38, 56); c.shadowBlur = 5; say(c, s, 0, 2, 36, col, 'system-ui,sans-serif'); c.restore(); } },
    court(c) { neon(c, '#ff9a3a'); ring(c, 50, 50, 35); line(c, [[50, 15], [50, 85]]); line(c, [[15, 50], [85, 50]]); neon(c, '#ff9a3a', 4); ring(c, -2, 50, 34, -.72, .72); ring(c, 102, 50, 34, PI - .72, PI + .72); },
    soccer(c) { neon(c, '#5af090'); ring(c, 50, 50, 36); neon(c, W1, 4); line(c, [0, 1, 2, 3, 4].map(i => [50 + Math.sin(i * TAU / 5) * 14, 50 - Math.cos(i * TAU / 5) * 14]), 1); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; line(c, [[50 + Math.sin(a) * 14, 50 - Math.cos(a) * 14], [50 + Math.sin(a) * 34, 50 - Math.cos(a) * 34]]); } },
    cloud(c) { neon(c, '#d08aff'); c.beginPath(); c.arc(32, 58, 17, PI * .5, PI * 1.45); c.arc(50, 40, 20, PI * 1.1, PI * 1.85); c.arc(70, 56, 19, PI * 1.5, PI * .5); c.closePath(); c.stroke(); neon(c, W1, 4); for (const x of [36, 52, 68]) line(c, [[x, 82], [x - 5, 92]]); },
    gallery(c) { neon(c, '#ffd070'); c.strokeRect(14, 28, 72, 54); neon(c, W1, 4); line(c, [[24, 72], [42, 48], [54, 62], [64, 52], [77, 72]]); dot(c, 66, 41, 5, '#ff7a5a'); neon(c, '#ffd070', 3); line(c, [[32, 28], [50, 10], [68, 28]]); },
    range(c) { neon(c, '#8af070'); ring(c, 50, 50, 34); neon(c, W1, 4); ring(c, 50, 50, 20); dot(c, 50, 50, 6, '#ff5a4a'); neon(c, '#8af070', 4); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(c, [[50 + a * 28, 50 + b * 28], [50 + a * 44, 50 + b * 44]]); },
    park(c) { neon(c, '#5ad8ff'); c.save(); c.translate(52, 42); c.rotate(-.45); line(c, [[-38, -8], [-28, 0], [28, 0], [38, -8]]); neon(c, '#ffd050', 5); ring(c, -20, 10, 6); ring(c, 20, 10, 6); c.restore(); neon(c, '#5ad8ff', 4); c.beginPath(); c.moveTo(10, 88); c.quadraticCurveTo(66, 88, 88, 54); c.lineTo(88, 88); c.closePath(); c.stroke(); },
    garage(c) { neon(c, '#a8b8ff'); c.beginPath(); c.moveTo(10, 64); c.lineTo(12, 50); c.quadraticCurveTo(26, 46, 34, 34); c.lineTo(62, 34); c.quadraticCurveTo(72, 46, 88, 50); c.lineTo(90, 64); c.closePath(); c.stroke(); neon(c, W1, 4.5); ring(c, 29, 66, 9); ring(c, 71, 66, 9); neon(c, '#ff5a7a', 3); line(c, [[2, 44], [14, 44]]); line(c, [[0, 34], [20, 34]]); },
    lounge(c) { neon(c, '#ff6a5a'); line(c, [[14, 26], [22, 80], [44, 80], [52, 26]], 1); line(c, [[17, 44], [49, 44]]); neon(c, W1, 4.5); c.beginPath(); c.moveTo(58, 82); c.lineTo(92, 82); c.lineTo(86, 70); c.quadraticCurveTo(92, 34, 74, 28); c.lineTo(70, 20); c.lineTo(68, 32); c.lineTo(56, 46); c.lineTo(62, 52); c.lineTo(72, 48); c.lineTo(63, 70); c.closePath(); c.stroke(); dot(c, 36, 14, 6, '#ffd050'); },
    duel(c) { for (const [s, col] of [[1, '#e07aff'], [-1, '#5ad8ff']]) { neon(c, col, 5.5); const X = v => 50 + v * s; line(c, [[X(-32), 14], [X(20), 70]]); line(c, [[X(8), 76], [X(26), 58]]); line(c, [[X(20), 70], [X(31), 84]]); } },
    garden(c) { neon(c, '#6af0a0'); c.beginPath(); c.ellipse(50, 66, 19, 15, 0, 0, TAU); c.stroke(); for (const [x, y] of [[22, 46], [39, 28], [61, 28], [78, 46]]) { c.beginPath(); c.ellipse(x, y, 7, 10, (x - 50) * .012, 0, TAU); c.stroke(); } },
    play(c) { neon(c, '#b8ff70'); line(c, [[26, 18], [74, 18], [70, 48], [58, 60], [42, 60], [30, 48]], 1); ring(c, 26, 32, 11, PI * .6, PI * 1.6); ring(c, 74, 32, 11, -PI * .6, PI * .4); line(c, [[50, 60], [50, 76]]); line(c, [[32, 84], [68, 84]]); say(c, '1', 50, 38, 28, W1); },
    track(c) { neon(c, '#ff5a50', 4); line(c, [[16, 8], [16, 94]]); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#15181c' : W1; c.shadowBlur = 0; c.fillRect(20 + i * 13, 14 + j * 13 + Math.sin(i * .9) * 5, 13.4, 13.4); } },
    shop(c) { neon(c, '#b8ff70'); line(c, [[14, 40], [86, 40], [86, 86], [14, 86]], 1); line(c, [[14, 40], [26, 16], [74, 16], [86, 40]]); neon(c, '#ffd050', 5); ring(c, 50, 62, 13); line(c, [[50, 55], [50, 69]]); },
    trivia(c) { neon(c, '#5ac8ff', 7); ring(c, 50, 34, 18, PI, PI * 2.35); line(c, [[61, 48], [50, 58], [50, 68]]); dot(c, 50, 84, 5.5, W1); neon(c, '#ffd050', 3); ring(c, 50, 50, 46); }
  };
  const N = Displays.LIST.length, rowOf = i => SKINS[Displays.LIST[i]];
  /* where each picture is. s: which sheet, r: its place there (x, y, width, height, all 0 to 1), k: how wide it is for its height */
  const PICS = {}, order = [], CELL = 256; let cell = 0;
  const addPic = (id, f, k = 1, part = 0, parts = 1) => { const h = CELL / parts, x = cell % 8 * CELL, y = (cell >> 3) * CELL + part * h, S = CELL * 8; PICS[id] = { s: 0, k, r: [(x + 2) / S, (y + 1) / S, (CELL - 4) / S, (h - 2) / S] }; order.push([f, x, y, CELL, h]); if (part === parts - 1) cell++; };
  for (const id in ART) addPic(id, ART[id]);
  /* photos of the skins on show, for cases too far away for the real thing; what is behind them, one for each rarity; and their names, four to a square */
  for (let i = 0; i < N; i++) addPic('skin' + i, c => { const s = rowOf(i); c.save(); c.translate(50, 50); drawGun2D(c, s[0], s[2], s[3], 0, 104, 104); c.restore(); }, 1.5);
  RAR.forEach((r, i) => addPic('back' + i, c => { c.fillStyle = '#0d1115'; c.fillRect(0, 0, 100, 100); const g = c.createRadialGradient(50, 48, 3, 50, 48, 62); g.addColorStop(0, r[1] + '98'); g.addColorStop(.55, r[1] + '3c'); g.addColorStop(1, r[1] + '08'); c.fillStyle = g; c.fillRect(0, 0, 100, 100); c.strokeStyle = r[1] + '38'; c.lineWidth = 1.2; for (let k = -6; k < 12; k++) { c.beginPath(); c.moveTo(k * 11, 100); c.lineTo(k * 11 + 40, 0); c.stroke(); } }, 1.5));
  for (let i = 0; i < N; i++) addPic('name' + i, c => { const s = rowOf(i); c.save(); c.translate(50, 50); c.scale(.62, 4); say(c, s[1], 0, 1, 19, W1, undefined, 150); c.restore(); }, 6, i % 4, 4);

  /* the sheet of adverts, in units of its width: two columns of wide ones, 2.6 times as wide as high, and tall ones on the right and below */
  { const w = .4, h = w / 2.6, t = .2, q = t / .7, put = (id, x, y, a, b, k) => { PICS[id] = { s: 1, k, r: [x + .001, y / 2 + .0005, a - .002, b / 2 - .001] }; }; Adverts.WIDE.forEach((id, i) => put('wide:' + id, i % 2 * w, (i >> 1) * h, w, h, 2.6)); const down = Math.floor(2 / q), low = Math.ceil(Adverts.WIDE.length / 2) * h; Adverts.TALL.forEach((id, i) => i < down ? put('tall:' + id, .8, i * q, t, q, .7) : put('tall:' + id, (i - down) * t, low, t, q, .7)); }
  /* 'wide' and 'tall' become an advert: the one hung least so far, not twice close together, and not right beside the place it is for */
  const ads = [], count = {};
  function choose(kind, x, z) { let best = null, low = 1e9; (kind === 'wide' ? Adverts.WIDE : Adverts.TALL).forEach((id, i) => { const p = Adverts.place(id), v = (count[kind + id] || 0) * 8 + (Math.hypot(p.x - x, p.z - z) < 44 ? 30 : 0) + ads.reduce((n, a) => n + (a[0] === id && Math.hypot(a[1] - x, a[2] - z) < 30 ? 14 : 0), 0) + (i * 7 + ads.length * 5) % 11 * .3; if (v < low) { low = v; best = id; } }); count[kind + best] = (count[kind + best] || 0) + 1; ads.push([best, x, z]); return kind + ':' + best; }

  const FL = 12, hung = [[], []], brief = [[], []], changed = [true, true]; /* every picture on a wall as twelve numbers, for each sheet. brief: only for this frame */
  const into = (l, p, x, y, z, turn, w, h, glow) => { l[p.s].push(x, y, z, turn, w, h, glow, 0, ...p.r); };
  /* for this frame only. 'wide' and a number is an advert that stays the same */
  const show = (id, x, y, z, turn, w, h, glow = 0) => { const n = /^wide(\d+)$/.exec(id), p = PICS[n ? 'wide:' + Adverts.WIDE[n[1] * 3 % Adverts.WIDE.length] : id]; if (p) into(brief, p, x, y, z, turn, w, h, glow); };
  function pic(id, x, y, z, turn, w, h, glow = 0) { const p = PICS[id === 'wide' || id === 'tall' ? choose(id, x, z) : id]; if (p) { into(hung, p, x, y, z, turn, w, h, glow); changed[p.s] = true; } }
  {
    let gl, P, sheets = [], made = 0, cv = null, busy = false, turn = 0;
    const VS = `#version 300 es
layout(location=0) in vec2 p; layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec4 r; uniform mat4 VP; uniform vec3 eye; out vec2 uv; out vec3 n, wp; out float em;
void main(){ float c=cos(a.w), s=sin(a.w); vec2 q=(p-.5)*b.xy; wp=a.xyz+vec3(q.x*c,q.y,-q.x*s); n=vec3(s,0.,c); em=b.z; uv=r.xy+vec2(p.x,1.-p.y)*r.zw; gl_Position=distance(eye,a.xyz)>130.||dot(eye-a.xyz,n)<0.?vec4(0.,0.,-9.,1.):VP*vec4(wp,1.); }`, FS = `#version 300 es
precision highp float; in vec2 uv; in vec3 n, wp; in float em; out vec4 o; uniform sampler2D tx; uniform vec3 L, sun, hor, eye; uniform float amb, dim; uniform vec2 fog;
void main(){ vec4 t=texture(tx,uv); if(t.a<.3) discard; vec3 c=t.rgb/t.a, li=vec3(.5*amb)+sun*max(dot(n,L),0.)*.8; c=mix(sqrt(1.-exp(-1.42*c*c*li)),c,em); float f=smoothstep(fog.x,fog.y,distance(wp,eye))*.95; o=vec4(mix(c,hor,f)*dim,em*max(c.r,max(c.g,c.b))*(1.-f)); }`;
    const canvas = (w, h) => { cv = cv || document.createElement('canvas'); cv.width = w; cv.height = h; return cv.getContext('2d'); };
    const send = (tex, x, y) => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.activeTexture(gl.TEXTURE0); };
    const finish = s => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE0); s.ready = true; };
    function small(i) { const [f, x, y, w, h] = order[i], c = canvas(w, h); c.save(); c.scale(w / 100, h / 100); try { f(c); } catch (e) { console.error(e); } c.restore(); send(sheets[0].tex, x, y); }
    /* a few pictures a frame while people arrive, then one advert at a time in between frames, because its photo needs the renderer to itself */
    Decor0.paint = () => { if (!gl || !Gfx.ok || !Armory.ready) return; if (made < order.length) { for (let k = 0; k < 3 && made < order.length; k++) small(made++); if (made === order.length) finish(sheets[0]); } else if (!sheets[1].ready && !busy) { busy = true; adverts(++turn); } };
    async function adverts(me) {
      const nap = ms => new Promise(f => setTimeout(f, ms)), s = sheets[1]; try { if (document.fonts) await Promise.race([Promise.all([document.fonts.load('700 40px "Barlow Condensed"'), document.fonts.load('italic 700 40px "Barlow Condensed"')]), nap(2500)]); } catch (e) { }
      let took = 20; for (const id of Adverts.WIDE) { /* resting four times as long as the last one took, so a slow phone stays playable */
        await nap(Math.max(24, took * 4)); if (me !== turn || !Gfx.ok || gl.isContextLost()) return; const t0 = performance.now(), im = Adverts.photo(id);
        for (const kind of ['wide', 'tall']) { const p = PICS[kind + ':' + id]; if (!p) continue; const x = Math.round(p.r[0] * s.w) - 1, y = Math.round(p.r[1] * s.h) - 1, w = Math.round(p.r[2] * s.w) + 2, h = Math.round(p.r[3] * s.h) + 2, tall = kind === 'tall', c = canvas(w, h); c.save(); c.scale(w / (tall ? 70 : 260), h / 100); try { Adverts.paint(c, id, tall, im, ART[id] ? icon(id, 96) : null); } catch (e) { console.error(e); } c.restore(); send(s.tex, Math.max(0, x), Math.max(0, y)); } took = performance.now() - t0;
      }
      finish(s); busy = false;
    }
    Gfx.layer({
      setup(g, prog) {
        gl = g; P = prog(VS, FS); made = 0; busy = false; turn++; const A = Gfx.quality === 'high' ? 2048 : 1024; sheets = [[CELL * 8, CELL * 8, 5], [A, A * 2, 4]].map(([w, h, most]) => {
          const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, most); { const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); } gl.activeTexture(gl.TEXTURE0);
          const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const i of [1, 2, 3]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FL * 4, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return { tex, vao, buf, w, h, ready: false, room: 0 };
        }); changed.fill(true);
      },
      shadow() { }, clear() { brief[0].length = brief[1].length = 0; Decor0.on = false; },
      main(o) {
        const K = Gfx.cam.sky, u = P.u; if (!Decor0.on || !K) return; gl.useProgram(P.p); gl.uniformMatrix4fv(u.VP, false, o.vp); gl.uniform3fv(u.eye, o.eye); gl.uniform3fv(u.L, o.L); gl.uniform3fv(u.sun, K.light); gl.uniform3fv(u.hor, K.hor); gl.uniform1f(u.amb, K.amb); gl.uniform1f(u.dim, o.dim); gl.uniform2fv(u.fog, Gfx.cam.fog || [34, 95]); gl.uniform1i(u.tx, 1); gl.activeTexture(gl.TEXTURE1);
        sheets.forEach((s, i) => {
          const h = hung[i], b = brief[i]; if (!s.ready || !h.length && !b.length) return; gl.bindVertexArray(s.vao); gl.bindBuffer(gl.ARRAY_BUFFER, s.buf);
          if (changed[i] || h.length + b.length > s.room) { s.room = h.length + b.length + 60 * FL; gl.bufferData(gl.ARRAY_BUFFER, s.room * 4, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(h)); changed[i] = false; } if (b.length) gl.bufferSubData(gl.ARRAY_BUFFER, h.length * 4, new Float32Array(b));
          gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, (h.length + b.length) / FL);
        }); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
      }
    });
    Object.defineProperty(Decor0, 'ready', { get: () => sheets.length === 2 && sheets.every(s => s.ready) });
  }

  /* ---------- the kit. F is a frame (Hub.frame or a plot): x along, z out ---------- */
  const set = Props.squares(28), W0 = Hub.frame(0, 0, 0), skipped = [], put = (F, a, b, f) => { const [x, z] = F.at(a, b), h = Hub.houses.find(q => q.holds(x, z)); h ? h.put(f) : set.put(x, z, f); }; /* what is inside a building is drawn with it */
  /* true when a block fits: not in a wall, a road, a path or within reach of something people use */
  function fits(F, a, b, w, d, road = true) {
    const n = Math.max(1, Math.ceil(w / 1)), m = Math.max(1, Math.ceil(d / 1)); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const [x, z] = F.at(a + (i / n - .5) * w, b + (j / m - .5) * d); if (Hub.collide({ x, y: 0, z }, .25) || road && Hub.road(x, z)) return false; }
    return !Hub.things.some(t => { const q = F.local(t.x, t.z), dx = Math.max(0, Math.abs(q[0] - a) - w / 2), dz = Math.max(0, Math.abs(q[1] - b) - d / 2); return Math.hypot(dx, dz) < Math.min(t.r, 3) + .3; });
  }
  const block = (F, a, b, w, d, h, road) => { if (!fits(F, a, b, w, d, road)) { skipped.push([F.id, ...F.at(a, b).map(Math.round)].join(' ')); return false; } F.solid(a, b, w, d, h); return true; };
  const GOLD = '#d8a848', DARK = '#1b2026';
  /* an advert in a frame, on the +z side of F at depth z. With a number, a skin in a glass case instead */
  function frame(F, id, a, y, z, w, col = GOLD, glow = .22) {
    if (typeof id === 'number') return Displays.wall(F, put, pic, id, a, y, z, w, col);
    const h = w / (id.startsWith('tall') ? .7 : 2.6), o = z + .075, [x, Z] = F.at(a, o); put(F, a, z, () => F.draw('box', a, y, z + .03, w + .22, h + .22, .07, col)); pic(id, x, y, Z, F.rot, w, h, glow);
  }
  const both = (F, id, id2, a, y, half, w, col, glow) => { frame(F, id, a, y, half, w, col, glow); const G = F.sub(0, 0, PI); frame(G, id2, -a, y, half, w, col, glow); };
  /* walls run along x. style: brick, plaster, wood, stone */
  const LOOK = { brick: ['box@brick', '#a25c4a'], stone: ['box@stone', '#b8ae9c'], wood: ['box@wood', '#a87850'], plaster: ['box', '#d8cdb8'], dark: ['box', '#39424d'] };
  function wall(F, a, b, w, h = 3, style = 'brick', trim = '#d8cbb4', road = true, tint) { if (!block(F, a, b, w, .5, h, road)) return false; const [m, c] = LOOK[style]; put(F, a, b, () => { F.draw(m, a, h / 2 - .05, b, w, h + .1, .42, tint || c); F.draw('box', a, .2, b, w + .08, .4, .56, DARK); F.draw('box', a, h + .07, b, w + .16, .16, .62, trim); for (const s of [-1, 1]) F.draw(m, a + s * (w / 2 - .2), h / 2, b, .46, h + .3, .62, tint || c); }); return true; }
  /* a half wall with plants along its top */
  function half(F, a, b, w, style = 'stone', road = true, i = 0) { if (!block(F, a, b, w, .8, 1.05, road)) return false; const [m, c] = LOOK[style]; put(F, a, b, () => { F.draw(m, a, .5, b, w, 1, .8, c); F.draw('box', a, 1.02, b, w + .1, .1, .94, '#d8cbb4'); const n = Math.max(1, Math.round(w / 1.5)); for (let k = 0; k < n; k++) { const x = a + ((k + .5) / n - .5) * (w - .3); F.draw('crown', x, 1.3, b, 1.7, .8, .85, pick(Props.LEAF, k + i), -.4, k); if (k % 2 === i % 2) { const [X, Z] = F.at(x + .3, b + .3); Props.flower(X, 1.62, Z, 1.4, i + k); } } }); return true; }
  function hedge(F, a, b, w, h = 1.6, road = true) { if (!block(F, a, b, w, .9, h, road)) return false; put(F, a, b, () => { F.draw('box', a, h * .45, b, w - .3, h * .9, .8, '#3c7a40', -.1); const n = Math.max(1, Math.round(w / 1.55)); for (let k = 0; k < n; k++) F.draw('crown', a + ((k + .5) / n - .5) * (w - .5), h * .55, b, 2.3, h * 1.1, 1.35, pick(Props.LEAF, k * 3 + (F.x | 0)), -.35, k * 1.3); }); return true; }
  const bench = (F, a, b) => { if (block(F, a, b, 2.6, .8, .5)) put(F, a, b, () => { F.draw('box@wood', a, .46, b, 2.6, .12, .75, '#b88a5a'); F.draw('box@wood', a, .86, b - .34, 2.6, .5, .1, '#b88a5a', 0, 0, -.15); for (const s of [-1, 1]) F.draw('box', a + s, .2, b, .14, .4, .66, DARK); }); };
  const planter = (F, a, b, s = 1.1, i = 0, road = true) => { if (block(F, a, b, s, s, .8, road)) put(F, a, b, () => { F.draw('box@stone', a, .35, b, s, .7, s, '#c0b6a4'); F.draw('crown', a, 1.15, b, s * 1.25, 1.3, s * 1.25, pick(Props.LEAF, i), -.5); for (let k = 0; k < 4; k++) { const [x, z] = F.at(a + Math.sin(k * 1.6) * s * .45, b + Math.cos(k * 1.6) * s * .45); Props.flower(x, 1, z, 1.3, i); } }); };
  /* two skins turning behind glass, one above the other (displays.js) */
  function column(F, a, b, n, col) { if (block(F, a, b, 1.7, 1.7, 3.9, false)) Displays.tower(F, put, pic, a, b, n, col); }

  /* ---------- signs: a neon medallion over every entrance, and bulbs that run round the board ---------- */
  const PL = Hub.plots, bulbs = [null, null], blink = [[], []];
  for (const id in PL) { const p = PL[id]; if (id === 'stage') continue; const big = !p.booth, z = p.d / 2 + (id === 'track' ? 1 : 0), h = big ? 6.4 : 3.8, H = big ? 2.3 : .95, r = big ? 1.75 : .85, y = h + H / 2 + r * .82, w = big ? 12.7 : p.w + .7, n = big ? 15 : 9;
    put(p, 0, z, () => { p.draw('cyl', 0, y, z, r * 2, big ? .4 : .3, r * 2, '#12171b', 0, 0, PI / 2); p.draw('ring', 0, y, z, r * 2.08, r * (big ? 3.4 : 4), r * 2.08, p.colour, .95, 0, PI / 2); for (const s of [-1, 1]) p.draw('box', s * (w / 2 - r * .3), h + H / 2 + r * .3, z, r * .5, r * .5, .3, p.colour, .8, 0, 0, PI / 4); for (let i = 0; i < n; i++) for (const s of [-1, 1]) p.draw('box', (i / (n - 1) - .5) * (w - .5), h + s * (H / 2 - .16), z, .2, .2, .56, '#6a5636'); });
    for (const s of [0, PI]) { const [X, Z] = p.at(0, z + (s ? -1 : 1) * (big ? .23 : .18)); pic(id, X, y, Z, p.rot + s, r * 1.55, r * 1.55, .9); if (big) for (const e of [-1, 1]) { const [A, B] = p.at(e * 5.05, z + (s ? -1 : 1) * .26); pic(id, A, h, B, p.rot + s, 1.75, 1.75, .85); } }
    blink.forEach((l, k) => l.push(() => { for (let i = 0; i < n; i++) for (const s of [0, 1]) if ((i + s) % 2 === k) p.draw('box', (i / (n - 1) - .5) * (w - .5), h + (s ? 1 : -1) * (H / 2 - .16), z, .22, .22, .6, '#ffe2a0', 1); })); }

  /* ---------- where it all goes ---------- */
  /* half walls either side of every wide section's entrance; walls or hedges round the open ones, with a way through on each side */
  const SIDE = { garden: ['hedge'], court: ['brick', '#b0644e'], park: ['stone', '#b4b0a8'] };
  for (const id of ['garden', 'court', 'lounge', 'park', 'duel', 'range', 'garage']) {
    const p = PL[id], w = p.w / 2, d = p.d / 2; for (const s of [-1, 1]) for (let x = 9.6; x < w - 1; x += 5) half(p, s * (x + 1.6), d + (p.house ? 1.5 : .1), 3.9, id === 'court' ? 'brick' : id === 'lounge' ? 'wood' : 'stone', true, x | 0); const S = SIDE[id]; if (!S) continue;
    const run = (F, from, to, back) => { for (let x = from, i = 0; x < to - 2; x += 7, i++) { const len = Math.min(6.4, to - x), a = x + len / 2; if (S[0] === 'hedge') { hedge(F, a, 0, len, 2.2); continue; } if (!wall(F, a, 0, len, 3, S[0], '#e0d4bc', true, S[1])) continue; const k = (id.length + i * 3 + (back ? 2 : 0)) % 8; if (i % 2 === 0) both(F, 'wide', 'wide', a, 1.65, .22, 5, DARK); else for (const e of [-1, 1]) { both(F, id === 'lounge' ? (k * 3 + e + 2) : 'tall', (k + e + 11), a + e * 1.6, 1.7, .22, id === 'lounge' ? 2.2 : 1.35, GOLD); } } };
    for (const s of [-1, 1]) { const F = p.sub(s * (w + .1), 0, -s * PI / 2); run(F, -d + 1, -4, false); run(F, 4, d - 2, false); } run(p.sub(0, -d, 0), -w + .5, w - .5, true);
  }
  /* planters and towers of skins between the stands on the plaza, and adverts on the backs of the stands */
  for (let i = 0; i < 8; i++) { const a = ((i >> 1) * 90 + (i % 2 ? 56.25 : 33.75)) * PI / 180, F = Hub.frame(Math.sin(a) * 28, Math.cos(a) * 28, a); column(F, 0, 0, i, pick(['#ffcf40', '#4aa8e8', '#e86ab0', '#93d562'], i)); half(Hub.frame(Math.sin(a) * 21.3, Math.cos(a) * 21.3, a), 0, 0, 2.6, 'stone', false, i); }
  Hub.RIMS.forEach(([x, z, r], i) => { const F = Hub.frame(x, z, r + PI); frame(F, 'wide', 0, 2.1, .1, 4.7, DARK); });
  { const s = PL.shop.sub(0, 0, PI), t = PL.trivia.sub(0, 0, PI); frame(s, 'wide', 0, 2, 2.2, 5.6, '#93d562'); frame(t, 'tall', -1.8, 1.9, 2.2, 1.7, '#4aa8e8'); frame(t, 'tall', 1.8, 1.9, 2.2, 1.7, '#4aa8e8'); }
  const house = id => Hub.houses.find(h => h.id === id), inner = (h, s) => h.F.sub(s * (h.w / 2 - .02), 0, -s * PI / 2); /* the long walls of a building from the inside, s: -1 left, 1 right. x runs along them */
  /* the skin gallery: walls of skins in cases on both sides, free-standing ones between them, a golden crate in the middle */
  {
    const h = house('gallery'), G = h.F; let n = 0; for (const s of [-1, 1]) { const F = inner(h, s); for (let i = 0; i < 8; i++) { frame(F, n, -14.7 + i * 4.2, 2.3, .03, 2.7, GOLD, .4); n++; } } { const F = G.sub(0, -h.d / 2 + .02, 0); frame(F, 'wide', 0, 2.6, .03, 7.6, GOLD, .2); for (const s of [-1, 1]) frame(F, 'tall', s * 5.8, 2.4, .03, 1.7, GOLD, .2); }
    for (const b of [-9, 5.5]) for (const s of [-1, 1]) { const F = G.sub(s * 3.1, b, PI / 2); if (!wall(F, 0, 0, 6, 3.1, 'plaster', '#c8a860', false, s > 0 ? '#4a5562' : '#8a3a44')) continue; for (const e of [-1, 1]) { both(F, n, (n + 13), e * 1.45, 1.8, .22, 2.4, GOLD, .4); n++; } }
    if (block(G, 0, -1.8, 2.2, 2.2, 1.3, false)) put(G, 0, -1.8, () => { const D2 = (m, a, y, b, ...r) => G.draw(m, a, y, b - 1.8, ...r); D2('box@stone', 0, .45, 0, 2.2, .9, 2.2, '#c8bca8'); D2('box', 0, 1.5, 0, 1.5, .9, 1, GOLD); D2('box', 0, 2.05, 0, 1.6, .34, 1.1, '#f0c860'); D2('box', 0, 1.75, .52, .3, .4, .1, DARK); }); for (const s of [-1, 1]) { bench(G.sub(s * 4.4, -1.8, -s * PI / 2), 0, 0); planter(G, s * 6.4, 16.4, 1.1, s + 1, false); planter(G, s * 6.4, -16.4, 1.1, s + 2, false); }
  }
  /* a board with a name and a picture over the doors of the buildings that have no entrance sign of their own */
  for (const h of Hub.houses) if (h.name) { const G = h.F.sub(0, h.d / 2 + .75, 0), col = h.id === 'cloud' ? '#d06aff' : '#ffcf50', w = 7.4; put(G, 0, .6, () => { G.draw('box', 0, 5.1, 0, w, 1.7, .3, '#12171b'); for (const s of [-1, 1]) { G.draw('box', 0, 5.1 + s * .86, 0, w + .1, .1, .4, col, .95); G.draw('box', s * w / 2, 5.1, 0, .1, 1.7, .4, col, .95); } G.draw('cyl', 0, 7.1, 0, 2.5, .3, 2.5, '#12171b', 0, 0, PI / 2); G.draw('ring', 0, 7.1, 0, 2.6, 2.4, 2.6, col, .95, 0, PI / 2); }); const [x, z] = G.at(0, .2); pic(h.id, x, 7.1, z, G.rot, 2.1, 2.1, .9); Decor0.words.push([h.name, x, 5.1, z, G.rot, 1.35, w - .8, .06]); }
  /* hedges along the roads to Brooklyn, and small corners with billboards where there was only grass */
  for (const [x, z, u, v] of Hub.GATES) for (let r = 53; r < 100; r += 7) for (const s of [-1, 1]) hedge(Hub.frame(u ? u * r : x + s * 8.7, u ? z + s * 8.7 : v * r, u ? 0 : PI / 2), 0, 0, 5, 1.15);
  const BILL = [[-21, -51.5, .5, 0], [21, -51.5, -.5, 5], [-22, 51.5, PI - .5, 2], [22, 51.5, PI + .5, 3], [50.5, 19, -PI / 2 - .35, 1], [-50.5, -19, PI / 2 - .35, 7], [55, 30, PI, 6]];
  /* a billboard at height y, with lamps over both sides */
  const board = (F, y) => { F.draw('box', 0, y, 0, 6.5, 2.7, .34, DARK); for (const s of [-1, 1]) { F.draw('box', 0, y + s * 1.38, 0, 6.6, .1, .44, '#ffcf70', .8); for (const k of [-2, 0, 2]) { F.draw('box', k, y + 1.56, s * .42, .07, .07, .8, DARK); F.draw('box', k, y + 1.52, s * .82, .8, .1, .2, '#fff0c8', 1); } } };
  for (const [x, z, r, m] of BILL) { const F = Hub.frame(x, z, r); if (!block(F, 0, 0, 6.4, .6, 4.6)) continue; set.put(x, z, () => { for (const s of [-1, 1]) F.draw('cyl', s * 2.6, 1, 0, .26, 2, .26, '#39424b'); board(F, 3.1); for (let k = -2; k <= 2; k++) F.draw('crown', k * 1.3, .45, 0, 1.7, 1, 1.1, pick(Props.LEAF, k + m), -.4); }); both(F, 'wide', 'wide', 0, 3.1, .15, 6.1, DARK, .5); }
  /* billboards on a pole along the pavements of Brooklyn's avenue, facing the traffic. Each takes the first free place near where it is wanted */
  { let n = 0; for (const [x, z, u, v] of [[-88, -150, 0, 1], [-60, -150, 0, 1], [16, -150, 0, 1], [-84, 150, 0, -1], [-30, 150, 0, -1], [30, 150, 0, -1], [96, 150, 0, -1], [-116, 92, -1, 0], [-116, 122, -1, 0], [-116, -92, -1, 0], [150, -80, 1, 0]]) for (const [o, off] of [11.9, 9.2, -9.2].flatMap(q => [0, 2, -2, 4, -4, 6, -6, 8, -8, 10, -10, 12, -12, 15, -15, 18, -18].map(k => [k, q]))) {
    const X = x + (u ? u * off : o), Z = z + (v ? v * off : o); if (Hub.collide({ x: X, y: 0, z: Z }, 1.1) || Hub.strips.some(s => s[4] === 'tar' && X > s[0] - 1.6 && X < s[2] + 1.6 && Z > s[1] - 1.6 && Z < s[3] + 1.6)) continue; const F = Hub.frame(X, Z, u ? 0 : PI / 2); F.solid(0, 0, .7, .7, 5.4); set.put(X, Z, () => { F.draw('cyl', 0, 2.6, 0, .5, 5.2, .5, '#39424b'); F.draw('cyl', 0, .2, 0, 1, .4, 1, '#8a9096'); board(F, 6.4); }); both(F, 'wide', 'wide', 0, 6.4, .15, 6.1, DARK, .5); n++; break;
  } Decor0.town = n; }
  /* adverts along the city wall, inside */
  for (let k = 0; k < 4; k++) { const F = Hub.frame(0, 0, k * PI / 2); for (let x = -96, i = 0; x <= 96; x += 16, i++) { const [X, Z] = F.at(x, -Hub.INNER + .02); if (Hub.GATES.some(g => Math.hypot(g[0] - X, g[1] - Z) < 13)) continue; frame(F, 'wide', x, 1.65, -Hub.INNER + .04, 5.6, DARK); } }
  /* inside: slot machines and booths in the casino, arcade machines in the lounge */
  function cabinet(F, a, b, i, r = 0) { const G = F.sub(a, b, r); if (!block(G, 0, 0, 1.1, 1, 2.2, false)) return; const col = pick(['#d8453a', '#2f6ab4', '#8a4aa0', '#e0992c', '#2f8a5a'], i), art = pick(Object.keys(ART), i * 5 + 2); put(G, 0, 0, () => { G.draw('box', 0, 1.05, -.1, 1.05, 2.1, .8, col); G.draw('box', 0, 2.25, 0, 1.1, .34, .9, col, .35); G.draw('box', 0, 1.5, .31, .84, .8, .06, '#0c1014'); G.draw('box', 0, .95, .42, 1, .12, .5, DARK, 0, 0, .25); for (const s of [-1, 1]) G.draw('box', s * .25, 1.04, .46, .12, .08, .12, s > 0 ? '#ff5a4a' : '#5ad8ff', .8); }); const [X, Z] = G.at(0, .36); pic(art, X, 1.5, Z, G.rot, .74, .74, .85); }
  { const c = PL.casino; for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { cabinet(c, s * (11 + i * 1.5), 14, i, 0); cabinet(c, s * (11 + i * 1.5), 12.6, i + 2, PI); } half(c.sub(s * 7.4, 14, PI / 2), 0, 0, 6, 'dark', false, s + 1); half(c, s * 15, 8.6, 9, 'dark', false, 2); planter(c, s * 23.5, 20.5, 1.3, 4, false); planter(c, s * 23.5, -20.5, 1.3, 1, false); if (block(c.sub(s * 12.6, -13, s * .5), 0, 0, 6, .5, 2.8, false)) { const F = c.sub(s * 12.6, -13, s * .5); put(F, 0, 0, () => { F.draw('box', 0, 1.4, 0, 6, 2.8, .42, '#4a1c28'); F.draw('box', 0, 2.85, 0, 6.2, .14, .6, GOLD, .3); }); both(F, (s + 2), (s + 6), 0, 1.55, .22, 3, GOLD, .25); } for (const [x, z] of [[8.5, 18], [20, 6], [8.5, 6]]) { if (block(c, s * x, z, 1, 1, 5, false)) put(c, s * x, z, () => { c.draw('cyl', s * x, 2.5, z, .8, 5, .8, '#8a3a48'); c.draw('cyl', s * x, .2, z, 1.1, .4, 1.1, GOLD); c.draw('cyl', s * x, 4.9, z, 1.1, .3, 1.1, GOLD); }); } for (let i = 0; i < 4; i++) frame(c.sub(s * 24.85, 0, -s * PI / 2), (i * 2 + (s > 0 ? 1 : 0)), s * (i < 2 ? 12 + i * 5 : -8 - i * 4), 2.6, .06, 2.6, GOLD, .25); } }
  { const l = PL.lounge; for (let i = 0; i < 6; i++) { cabinet(l, 8 + i * 1.7, 17.5, i, PI); cabinet(l, -8 - i * 1.7, 17.5, i + 3, PI); } for (const s of [-1, 1]) { half(l, s * 13, 14, 7, 'wood', false, s + 1); planter(l, s * 6.6, 14, 1, 3, false); } }
  { const h = house('lounge'); for (const s of [-1, 1]) { const F = inner(h, s); for (let i = 0; i < 7; i++) { const x = -19.8 + i * 6.6; i % 2 ? frame(F, 'wide', x, 2, .03, 4.9, DARK, .15) : frame(F, (i * 3 + s + 2), x, 2.1, .03, 2.9, GOLD, .25); } } const B = h.F.sub(0, -h.d / 2 + .02, 0); for (let i = 0; i < 6; i++) frame(B, 'tall', -20 + i * 8, 2.3, .03, 1.9, GOLD, .2); }
  { const h = house('poker'); for (const s of [-1, 1]) { const F = h.F.sub(s * 11.18, 0, -s * PI / 2); for (let i = 0; i < 5; i++) frame(F, i % 2 ? 'tall' : (i + s * 5 + 8), -11 + i * 5.5, 3.9, .03, i % 2 ? 1.7 : 2.7, GOLD, .25); } }
  { const h = house('play'); for (const s of [-1, 1]) { const F = inner(h, s); for (let i = 0; i < 3; i++) frame(F, 'tall', -9 + i * 8, 2.4, .03, 1.9, DARK, .3); } }
  { const h = house('cloud'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) if (s > 0) frame(h.F.sub(-6 + i * 9, -h.d / 2 + .02, 0), 'wide', 0, 2.2, .03, 5.4, DARK, .3); else frame(h.F.sub(i ? -4 - i * 5.5 : 9, h.d / 2 - .02, PI), 'tall', 0, 2.3, .03, 1.8, GOLD, .3); }
  for (const id of ['range', 'duel']) { const h = house(id); for (const s of [-1, 1]) { const F = h.F.sub(s * (h.w / 2 - .02), 20, -s * PI / 2); frame(F, 'tall', s * 3.4, 4.6, .03, 2.2, DARK, .25); frame(F, id === 'range' ? 3 : 9, -s * 2.6, 5, .03, 3.6, GOLD, .3); const B = h.F.sub(s * 13, h.front - .28, PI); for (const e of [-1, 1]) frame(B, 'wide', e * 4.2, 2.6, .03, 5.6, DARK, .2); } }
  { const q = PL.court; for (const s of [-1, 1]) { half(q, s * 15.5, 13.5, 7, 'brick', false, s + 2); column(q, s * 9.5, 16.5, 3 + s, '#ff9a3a'); planter(q, s * 21, 20, 1.2, 5, false); bench(q, s * 15.5, 16); } }
  { const g = PL.garage; for (const s of [-1, 1]) if (block(g, s * 14.5, 15.5, 5, 1, 1.9, false)) { put(g, s * 14.5, 15.5, () => { g.draw('box', s * 14.5, .95, 15.5, 5, 1.8, .9, s > 0 ? '#c23a34' : '#2f5fa8'); g.draw('box', s * 14.5, 1.9, 15.5, 5.1, .1, 1, '#aab0b6'); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) g.draw('box', s * 14.5, .35 + i * .42, 15.5 + e * .46, 4.6, .06, .05, '#d8dce0'); }); } for (let i = 0; i < 6; i++) frame(g.sub(0, -g.d / 2, 0), 'tall', pick([-22, -18.5, -5.5, 5.5, 18.5, 22], i), 3, 1.12, 1.6, GOLD, .15); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) frame(g.sub(s * (g.w / 2), 0, -s * PI / 2), 'wide', -13 + i * 13, 2.6, 1.5, 4.8, DARK, .1); }

  Hub.world({ draw(tm) {
    if (!Gfx.ok) return; Decor0.paint(); Decor0.on = Displays.on = true; Displays.draw(tm, show); if (Hub.indoors && Hub.indoors.shut) return; set.draw(82, 5, 5); const k = calm.matches ? 0 : Math.floor(tm * 2.2) % 2, e = Gfx.cam.eye;
    if (!bulbs[0]) blink.forEach((l, i) => { bulbs[i] = Object.keys(PL).filter(id => id !== 'stage').map((id, j) => [PL[id], Gfx.bake(l[j])]); }); for (const [p, b] of bulbs[k]) { const [x, z] = p.at(0, p.d / 2); if (Hub.near(x, z, p.booth ? 40 : 75) && Hub.inView(x, z, 7, 6)) Gfx.batch(b, true); }
    for (const [s, x, y, z, turn, h, w, o] of Decor0.words) if (Hub.near(x, z, 70) && Hub.inView(x, z, 4, y)) Props.board(s, x, y, z, turn, h, '#ffffff', w, o);
  } });
  /* the picture of a section by itself, on a canvas of n by n pixels */
  const icon = (id, n) => { const o = Object.assign(document.createElement('canvas'), { width: n, height: n }), c = o.getContext('2d'); c.scale(n / 100, n / 100); if (ART[id]) ART[id](c); return o; };
  return { get ready() { return Decor0.ready; }, ads, town: Decor0.town, icon, pic, show, frame, wall, half, hedge, column, cabinet, bench, planter, fits, skipped, PICS, hung };
})();
