/* Skin displays: glass cases with the real 3D skins inside, on walls and on their own in the plaza. Load after buildings.js and before decor.js, which places them.
   Only cases that are near, in view and seen from the front get the 3D model (SHOW says how many), a rough one a few steps away. Further off
   the case shows a photo of the same model, which costs next to nothing. All skins of one kind of weapon are one draw */
'use strict';
const Displays = window.Displays = (() => {
  const PI = Math.PI, DARK = '#14191e', GOLD = '#d8a848';
  /* reach: metres within which a skin is real, most: how many of them at once */
  const SHOW = { high: [32, 40], medium: [24, 26], low: [17, 16] }, FAR = 80;
  /* the finest skins: knives and guns in turn, so that no wall is all knives, with two of each gem and a pair of gloves from each crate that has them first */
  const LIST = (() => { const all = SKINS.map((s, i) => i).filter(i => (GUNS[SKINS[i][0]] || isGlove(SKINS[i])) && typeof SKINS[i][1] === 'string'), kn = all.filter((i, _, l) => SKINS[i][6] === KNIFE && (!isGem(SKINS[i]) || /^(karambit|butterfly)$/.test(SKINS[i][0])) && (!isGlove(SKINS[i]) || !l.some(j => j < i && isGlove(SKINS[j]) && SKINS[j][7] === SKINS[i][7]))).sort((a, b) => isGem(SKINS[b]) - isGem(SKINS[a]) || isGlove(SKINS[b]) - isGlove(SKINS[a]) || a - b), gn = all.filter(i => SKINS[i][6] !== KNIFE).sort((a, b) => SKINS[b][6] - SKINS[a][6] || a - b), o = []; for (let i = 0; i < 13; i++) o.push(kn[i], gn[i]); return o; })(), N = LIST.length;
  const cases = [], glass = []; let changed = true, real = 0;

  /* one skin. x, y, z is where its middle hangs, w how much room it has, h how high. spin: it turns, for cases seen from all sides */
  function hang(n, x, y, z, turn, w, h, d, spin) {
    const s = SKINS[LIST[n]], b = Armory.bounds[s[0]], L = b[3] - b[0], H = b[4] - b[1], k = Math.min(w / L, h / H), f = FINISH[s[2] + s[3]] || [4, '#15171b'];
    cases.push({ n, x, y, z, turn, w, h, k, spin, px: x + Math.sin(turn) * d, pz: z + Math.cos(turn) * d, mid: Mat.trs(-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0), row: null, make: () => Armory.row(s[0], null, s[2], s[3], f[1], f[0], .08, .16), was: false, r: w * 3.2 + 2.5 });
  }
  const pane = (x, y, z, turn, w, h) => { glass.push(x, y, z, turn, w, h); changed = true; };

  /* a case on a wall, on the +z side of F at depth z, w wide and two thirds as high. put draws once and for good, pic hangs a picture (both from decor.js) */
  function wall(F, put, pic, n, a, y, z, w, col = GOLD) {
    n = (n % N + N) % N; const h = w / 1.5, d = clamp(.12 + w * .11, .22, .42), t = .05 + w * .018, k = SKINS[LIST[n]][6], tint = RAR[k][1];
    put(F, a, z, () => {
      F.draw('box', a, y, z + .02, w + t * 2, h + t * 2, .05, DARK); for (const s of [-1, 1]) { F.draw('box', a + s * (w + t) / 2, y, z + d / 2, t, h + t * 2, d, col); F.draw('box', a, y + s * (h + t) / 2, z + d / 2, w, t, d, col); }
      F.draw('box', a, y + h / 2 - .02, z + d * .62, w * .86, .035, .07, '#fff4dc', 1); F.draw('box', a, y - h / 2 + .02, z + d * .62, w * .94, .03, .05, tint, .9);
    });
    const at = q => F.at(a, z + q), [bx, bz] = at(.05), [nx, nz] = at(.075), [gx, gz] = at(d * .52), [px, pz] = at(d - .015); pic('back' + k, bx, y, bz, F.rot, w, h, .5); pic('name' + n, nx, y - h * .385, nz, F.rot, w * .8, h * .15, .85);
    hang(n, gx, y + h * .09, gz, F.rot, w * .88, h * .66, 0, false); pane(px, y, pz, F.rot, w, h);
  }
  /* a tower: a plinth with the names, and two skins turning one above the other behind glass on all four sides. 1.7 wide, 3.9 high */
  function tower(F, put, pic, a, b, n, col) {
    const S = .74, y0 = .98, y1 = 3.5, m = (y0 + y1) / 2, l = [n * 2 % N, (n * 2 + 1) % N];
    put(F, a, b, () => {
      F.draw('box@stone', a, .16, b, 1.9, .32, 1.9, '#b8ae9c'); F.draw('box', a, .62, b, 1.6, .7, 1.6, '#1b2229'); F.draw('box', a, y0 - .02, b, 1.72, .07, 1.72, col, .85); F.draw('box', a, m, b, S * 2, .05, S * 2, '#3a464f'); F.draw('box', a, m + .03, b, S * 1.7, .02, S * 1.7, '#fff0d0', .55); F.draw('box', a, y0 + .025, b, S * 1.7, .02, S * 1.7, '#fff0d0', .55);
      for (const s of [-1, 1]) for (const t of [-1, 1]) F.draw('box', a + s * S, m, b + t * S, .07, y1 - y0, .07, GOLD); F.draw('box', a, y1 + .05, b, 1.72, .1, 1.72, GOLD); F.draw('box', a, y1 - .01, b, 1.3, .03, 1.3, '#fff4dc', 1); F.draw('box', a, y1 + .22, b, 1.5, .26, 1.5, DARK); F.draw('box', a, y1 + .37, b, 1.6, .06, 1.6, col, .85);
    });
    const [x, z] = F.at(a, b); l.forEach((q, i) => hang(q, x, i ? 1.62 : 2.92, z, F.rot + i, 1.4, 1, 0, true));
    for (let i = 0; i < 4; i++) { const r = F.rot + i * PI / 2, s = Math.sin(r), c = Math.cos(r); l.forEach((q, j) => pic('name' + q, x + s * .815, j ? .5 : .77, z + c * .815, r, 1.4, .24, .85)); pane(x + s * S, m, z + c * S, r, S * 2, y1 - y0); }
  }

  /* every frame: which cases get the real thing. show(id, ...) puts up a picture for this frame only */
  function draw(tm, show) {
    if (!Armory.ready) return; const e = Gfx.cam.eye, [reach, most] = SHOW[Gfx.quality] || SHOW.medium, l = [], still = calm.matches; real = 0;
    for (const q of cases) {
      const dx = e[0] - q.x, dz = e[2] - q.z, d = Math.hypot(dx, e[1] - q.y, dz), was = q.was; q.was = false; if (d > FAR || !q.spin && dx * Math.sin(q.turn) + dz * Math.cos(q.turn) < 0 || !Hub.inView(q.x, q.z, q.w * .7, q.y) || Hub.unseen(q.x, 1, q.z)) continue;
      q.d = d; if (d < reach * (was ? 1.06 : 1)) { q.o = d * (was ? .9 : 1); l.push(q); } else photo(q, show);
    }
    l.sort((a, b) => a.o - b.o); l.forEach((q, i) => {
      if (i >= most) return photo(q, show); q.was = true; real++; const r = q.row = q.row || q.make(), a = q.spin ? q.turn + (still ? .5 : tm * .55) : q.turn + (still ? .1 : Math.sin(tm * .8 + q.x + q.y) * .13);
      r.M = Mat.mul(Mat.trs(q.x, q.y + (q.spin && !still ? Math.sin(tm * 1.3 + q.x) * .03 : 0), q.z, q.k, q.k, q.k, a, 0, q.spin ? .3 : .06), q.mid); r.fine = q.d < q.r; Armory.show(r);
    });
  }
  /* the photo is 1.5 times as wide as high, and the skin fills 94% of it. Around a tower it faces whoever looks */
  function photo(q, show) { const w = q.w / .9, e = Gfx.cam.eye; show('skin' + q.n, q.x, q.y, q.z, q.spin ? Math.atan2(e[0] - q.x, e[2] - q.z) : q.turn, w, w / 1.5, .3); }

  /* ---------- the glass: light that slides over it as one walks by. One draw for all of it ---------- */
  {
    let gl, P, vao, buf; const VS = `#version 300 es
layout(location=0) in vec2 p; layout(location=1) in vec4 a; layout(location=2) in vec2 b; uniform mat4 VP; uniform vec3 eye; out vec2 q; out vec3 n, wp;
void main(){ float c=cos(a.w), s=sin(a.w); q=(p-.5)*b; wp=a.xyz+vec3(q.x*c,q.y,-q.x*s); n=vec3(s,0.,c); vec3 v=eye-a.xyz; gl_Position=dot(v,v)>1600.||dot(v,n)<0.?vec4(0.,0.,-9.,1.):VP*vec4(wp,1.); }`, FS = `#version 300 es
precision highp float; in vec2 q; in vec3 n, wp; out vec4 o; uniform vec3 eye, sky; uniform float dim;
void main(){ vec3 v=eye-wp; float d=length(v); v/=d; vec3 r=reflect(-v,n); float nv=max(dot(n,v),0.), k=q.x+q.y*.8+(r.x*n.z-r.z*n.x)*.8, f=fract(k*.55), s=smoothstep(.1,.13,f)*smoothstep(.34,.31,f)+.6*smoothstep(.4,.42,f)*smoothstep(.48,.46,f);
 o=vec4((sky*(.03+.55*pow(1.-nv,4.))+vec3(.085,.095,.105)*s)*dim*smoothstep(40.,16.,d),0.); }`;
    Gfx.layer({
      setup(g, prog) { gl = g; P = prog(VS, FS); changed = true; vao = gl.createVertexArray(); gl.bindVertexArray(vao); const c = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, c); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(1, 1); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16); gl.vertexAttribDivisor(2, 1); gl.bindVertexArray(null); },
      shadow() { }, main() { }, clear() { me.on = false; },
      after(o) {
        const K = Gfx.cam.sky; if (!me.on || !K || !glass.length) return; gl.useProgram(P.p); gl.bindVertexArray(vao); if (changed) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(glass), gl.STATIC_DRAW); changed = false; }
        gl.uniformMatrix4fv(P.u.VP, false, o.vp); gl.uniform3fv(P.u.eye, o.eye); gl.uniform3fv(P.u.sky, K.hor); gl.uniform1f(P.u.dim, o.dim); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, glass.length / 6); gl.bindVertexArray(null);
      }
    });
  }
  const me = { on: false, wall, tower, draw, LIST, cases, SHOW, get real() { return real; } }; return me;
})();
