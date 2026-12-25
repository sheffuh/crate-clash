/* Small instanced WebGL2 renderer: shapes, one sun with soft shadows, sky, glow pass. */
'use strict';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const hexRGB = (() => { const c = {}; return h => c[h] || (c[h] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)); })();

const Mat = {
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  /* translate * rotY * rotX * rotZ * scale */
  trs(x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) {
    const cy = Math.cos(ry), sY = Math.sin(ry), cx = Math.cos(rx), sX = Math.sin(rx), cz = Math.cos(rz), sZ = Math.sin(rz);
    return new Float32Array([
      (cy * cz + sY * sX * sZ) * sx, cx * sZ * sx, (-sY * cz + cy * sX * sZ) * sx, 0,
      (-cy * sZ + sY * sX * cz) * sy, cx * cz * sy, (sY * sZ + cy * sX * cz) * sy, 0,
      sY * cx * sz, -sX * sz, cy * cx * sz, 0,
      x, y, z, 1]);
  },
  persp(f, asp, n, fa, ox, oy) {
    const t = 1 / Math.tan(f / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, -ox, -oy, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]);
  },
  ortho(r, n, f) { return new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); },
  look(e, c) {
    let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; let l = Math.hypot(...z); z = z.map(v => v / l);
    let x = [z[2], 0, -z[0]]; l = Math.hypot(...x) || 1; x = x.map(v => v / l);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    const d = v => -(v[0] * e[0] + v[1] * e[1] + v[2] * e[2]);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]);
  }
};

const Gfx = (() => {
  let gl, W = 1, H = 1, dpr = 1, vp = null, canvas, progMain, progShadow, progSky, progGlow, shTex, shFbo, ok = false;
  const meshes = {}, SH = 1536, FL = 20;
  /* 'box@brick' is a box with a brick surface. Boxes and cylinders come in all of these */
  const MATS = { grass: 1, tar: 2, tile: 3, brick: 4, water: 5, wood: 6, leaf: 7, glass: 8, sand: 9, stone: 10 };
  const layers = []; /* extra model layers (armory.js) drawn with the same camera, sun and shadow map */
  const cam = { eye: [0, 8, 16], at: [0, 1, 0], need: 8, base: .75, ox: 0, oy: 0, top: '#33b5c4', bot: '#c9f0de', rays: 1, dim: 1 };

  const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n;
layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3; layout(location=6) in vec4 col;
uniform mat4 VP, LVP; uniform vec2 sway; uniform float t; out vec3 wp, wn, q; out vec4 vc, lp;
void main(){ vec4 w = mat4(m0,m1,m2,m3)*vec4(p,1.); q=p;
 if(sway.x>0.){ float k=(p.y+.5)*sway.x, a=t*1.5+w.x*.33+w.z*.21; w.x+=(sin(a)+.45*sin(a*2.3+w.z))*k; w.z+=cos(a*.8+w.x*.4)*k*.6; }
 if(sway.y>0.){ float k=(p.x+.5)*sway.y; w.xyz+=normalize(m2.xyz)*sin(t*4.2-p.x*5.+m3.x+m3.z)*k; w.y-=k*.18; }
 wp=w.xyz;
 wn = m0.xyz*n.x/max(dot(m0.xyz,m0.xyz),1e-6)+m1.xyz*n.y/max(dot(m1.xyz,m1.xyz),1e-6)+m2.xyz*n.z/max(dot(m2.xyz,m2.xyz),1e-6);
 vc=col; lp=LVP*w; gl_Position=VP*w; }`;
  const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 wp, wn, q; in vec4 vc, lp; out vec4 o;
uniform sampler2DShadow sh; uniform vec3 eye, L, top, bot, sun, fogc, glow; uniform float dim, t, ao, amb, night, thick; uniform vec2 fog; uniform int mat;
/* surfaces worked out from the place in the world, so they need no pictures: 1 grass 2 asphalt 3 paving 4 brick 5 water 6 planks 7 leaves 8 windows 9 sand 10 stone blocks */
float h2(vec2 p){ p=fract(p*vec2(.1031,.1137)); float a=dot(p,p.yx+33.33); return fract((p.x+p.y+a)*(a+7.31)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec3 surface(vec3 c, inout vec3 n, float d, inout float shine){
 vec2 g=wp.xz; float near=1.-smoothstep(14.,48.,d);
 if(mat==1){ if(n.y<.5) return c*.7; c*=.74+.34*vn(g*.16)+.2*vn(g*1.7)+.42*(vn(g*vec2(11.,13.))-.5)*near; return mix(c,c*vec3(1.35,1.12,.62),smoothstep(.5,.9,vn(g*.06+7.))*.55); }
 if(mat==2){ shine=.5; return c*(.86+.2*vn(g*.35)+.34*(vn(g*19.)-.5)*near); }
 if(mat==3){ vec2 a=g/1.5, f=abs(fract(a)-.5); float l=smoothstep(.47,.49,max(f.x,f.y)); return c*(.9+.2*h2(floor(a))+.12*(vn(g*9.)-.5)*near)*(1.-.34*l*(1.-smoothstep(20.,60.,d))); }
 if(mat==4||mat==10){ if(abs(n.y)>.6) return c*(.86+.2*vn(g*2.)); vec2 a=(abs(n.x)>abs(n.z)?wp.zy:wp.xy)/(mat==4?vec2(.62,.22):vec2(1.9,.85)); a.x+=.5*mod(floor(a.y),2.); vec2 f=fract(a); float e=mat==4?.1:.05, l=max(step(f.x,e*.5),step(f.y,e*1.6))*(1.-smoothstep(12.,42.,d)); c*=mix(1.,.8+.4*h2(floor(a)),1.-smoothstep(30.,80.,d)); return mix(c*(.93+.14*vn(a*.23)),vec3(dot(c,vec3(.4)))+.1,l*.55); }
 if(mat==5){ if(n.y<.5) return c; float a=vn(g*.55+t*vec2(.5,.32)), b=vn(g*1.5-t*vec2(.62,.4)), e=vn(g*.55+vec2(.3,0.)+t*vec2(.5,.32)), k=vn(g*1.5+vec2(0.,.2)-t*vec2(.62,.4)); n=normalize(vec3((a-e)*.9,1.,(b-k)*.9)); shine=5.; return mix(c*(.8+.4*a),mix(fogc,glow,.25),.18+.5*pow(1.-max(normalize(eye-wp).y,0.),3.)); }
 if(mat==6){ float a=g.x/.42, f=abs(fract(a)-.5); return c*(.84+.24*h2(vec2(floor(a),floor(g.y/3.6+h2(vec2(floor(a),1.))*3.))))*(1.-.42*smoothstep(.44,.48,f)*(1.-smoothstep(16.,50.,d)))*(.94+.14*vn(g*vec2(9.,1.3))); }
 if(mat==7){ float a=vn(wp.xz*2.6+wp.y*1.9), b=vn(wp.xy*5.1+wp.z*3.); return c*(.62+.5*a+.34*(b-.5)*near+.2*q.y); }
 if(mat==9) return c*(.86+.2*vn(g*.5)+.26*(vn(g*24.)-.5)*near);
 return c; }
void main(){ vec3 n=normalize(wn), v=eye-wp; float dist=length(v), shine=1.; v/=dist; vec3 base=mat==0||mat==8?vc.rgb:surface(vc.rgb,n,dist,shine); float nl=max(dot(n,L),0.); if(mat==7) nl=nl*.75+.25*max(dot(n,L)*.5+.5,0.);
 vec3 s=lp.xyz*.5+.5; float lit=0.;
 if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.){ float b=.0012+.003*(1.-nl);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) lit+=texture(sh,vec3(s.xy+vec2(i,j)*1.1/${SH}.,s.z-b)); lit/=9.; } else lit=1.;
 vec3 hemi=mix(bot*.42+.12,mix(top,vec3(1.),.62),n.y*.5+.5)*.62;
 vec3 c=base*(hemi*amb*mix(1.,.62+.38*smoothstep(-.05,1.3,wp.y),ao*(1.-abs(n.y)))+sun*nl*lit)*dim;
 float sp=pow(max(dot(n,normalize(L+v)),0.),mat==5?110.:40.)*lit*.28*dim*shine*min(1.,sun.g*1.4);
 float rim=mat==0?pow(1.-max(dot(n,v),0.),3.)*.22*dim*amb:0.;
 c+=sp+rim*mix(top,vec3(1.),.5);
 if(mat==8){ vec3 r=reflect(-v,n); vec3 sky=mix(fogc,top,clamp(r.y*1.6+.2,0.,1.))*(.35+.3*amb); c=mix(c*.6+sky*.42,vc.rgb*1.12,vc.a*night); } else c=mix(c,base*1.12,vc.a);
 float f=smoothstep(fog.x,fog.y,dist); o=vec4(mix(c,mix(fogc,glow,pow(max(dot(-v,normalize(vec3(L.x,.05,L.z))),0.),5.)*.7)*dim,f*thick),1.); }`;
  const FG = `#version 300 es
precision highp float; in vec3 wp, wn, q; in vec4 vc, lp; uniform vec3 eye; uniform int mat; out vec4 o;
void main(){ if(mat==20){ float k=max(0.,1.-dot(q.xz,q.xz)*4.); o=vec4(vc.rgb*vc.a*k*k,0.); return; } float f=pow(abs(dot(normalize(wn),normalize(eye-wp))),1.6); o=vec4(vc.rgb*vc.a*f,0.); }`;
  const FN = `#version 300 es
precision highp float; void main(){}`;
  const VSky = `#version 300 es
out vec2 u; void main(){ u=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; gl_Position=vec4(u,.9999,1.); }`;
  const FSky = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform vec3 top,bot,zen,hor,glow,sun,cr,cu,cf; uniform float t,asp,rays,dim,world,stars;
float h2(vec2 p){ p=fract(p*vec2(.1031,.1137)); float a=dot(p,p.yx+33.33); return fract((p.x+p.y+a)*(a+7.31)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){ if(world>.5){ vec3 d=normalize(cf+u.x*cr+u.y*cu); float y=max(d.y,0.), s=max(dot(d,sun),0.), g=pow(max(dot(normalize(vec3(d.x,.05,d.z)),normalize(vec3(sun.x,.05,sun.z))),0.),5.);
  vec3 c=mix(mix(hor,glow,g*.7),zen,pow(smoothstep(0.,.62,y),.62)); if(d.y>.015){ vec2 q=d.xz/(d.y+.12); float k=vn(q*1.3+t*.012)*.55+vn(q*2.9+t*.02)*.3+vn(q*6.3)*.15; k=smoothstep(.5,.78,k)*smoothstep(.015,.16,d.y); c=mix(c,mix(hor*1.08,glow*1.1,.35+.4*g),k*.62*(1.-.55*stars));
   vec2 e=d.xz/(1.+d.y)*70.; vec2 id=floor(e); float r=h2(id); c+=stars*(1.-k)*step(.955,r)*smoothstep(.32,0.,length(fract(e)-.5))*(.55+.45*sin(t*2.+r*400.))*smoothstep(.05,.25,d.y); }
  c+=glow*(pow(s,700.)*1.6+pow(s,24.)*.28)*(1.-.4*stars); o=vec4(c*dim,1.); return; }
 float k=smoothstep(-.7,1.,u.y); vec3 c=mix(bot,top,k); vec2 q=vec2(u.x*asp,u.y+.35); float a=atan(q.y,q.x);
 float r=smoothstep(-.06,.06,sin(a*14.+t*.12)); c+=rays*.055*r*smoothstep(.1,1.2,length(q)); o=vec4(c*dim,1.); }`;

  function prog(vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  const raw = {}; /* the points of every shape, for fuse() */
  function addMesh(name, v) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, FL * 4, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
    let size = 0; const at = name.indexOf('@'); for (let i = 0; i < v.length; i++) if (i % 6 < 3) size = Math.max(size, Math.abs(v[i]) * 2);
    raw[name] = v; v.size = size; meshes[name] = { mat: v.mat || (at > 0 ? MATS[name.slice(at + 1).replace('-', '')] : 0), sway: v.sway || [0, 0], size, vao, ib, n: v.length / 6, d: new Float32Array(FL * 32), c: 0, g: new Float32Array(FL * 16), gc: 0, f: new Float32Array(FL * 8), fc: 0 };
  }
  /* parametric surface -> triangles with normals from fn(u,v) => [pos, nor] */
  function surf(nu, nv, fn, out) {
    const g = []; for (let i = 0; i <= nu; i++) { g[i] = []; for (let j = 0; j <= nv; j++) { const [p, n] = fn(i / nu, j / nv); g[i][j] = [...p, ...n]; } } /* each point once: neighbours share them */
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = g[i][j], b = g[i + 1][j], c = g[i + 1][j + 1], d = g[i][j + 1]; out.push(...a, ...b, ...c, ...a, ...c, ...d); }
    return out;
  }
  function cube(rad, seg) {
    const out = [], ax = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
    for (const [a, b, c] of ax) for (const s of [1, -1]) surf(seg, seg, (u, v) => {
      const p = [0, 0, 0]; p[a] = s * .5; p[b] = (u - .5) * s; p[c] = v - .5;
      if (!rad) { const n = [0, 0, 0]; n[a] = s; return [p, n]; }
      const k = p.map(x => clamp(x, -.5 + rad, .5 - rad)); const d = p.map((x, i) => x - k[i]); const l = Math.hypot(...d) || 1; const n = d.map(x => x / l);
      return [k.map((x, i) => x + n[i] * rad), n];
    }, out);
    return out;
  }
  function makeMeshes() {
    const ring = (N, K) => surf(N, K, (u, v) => { const a = -u * TAU, b = v * TAU, r = .43 + .07 * Math.cos(b); return [[Math.cos(a) * r, .07 * Math.sin(b), Math.sin(a) * r], [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]]; }, []);
    const low = (k, v) => { addMesh(k + '-', v); };
    addMesh('box', cube(0, 1)); addMesh('rbox', cube(.16, 6));
    const ball = (N, K) => surf(N, K, (u, v) => { const a = -u * TAU, b = (v - .5) * Math.PI, n = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; return [n.map(x => x * .5), n]; }, []); addMesh('ball', ball(20, 12));
    const lathe = (r0, r1, N) => {
      const o = surf(N, 1, (u, v) => { const a = -u * TAU, r = lerp(r0, r1, v), s = (r0 - r1), l = Math.hypot(1, s); return [[Math.cos(a) * r, v - .5, Math.sin(a) * r], [Math.cos(a) / l, s / l, Math.sin(a) / l]]; }, []);
      for (const [y, r, s] of [[.5, r1, 1], [-.5, r0, -1]]) if (r) surf(N, 1, (u, v) => { const a = -u * TAU * s; return [[Math.cos(a) * r * (1 - v), y, Math.sin(a) * r * (1 - v)], [0, s, 0]]; }, o);
      return o;
    };
    addMesh('cyl', lathe(.5, .5, 40)); addMesh('cone', lathe(.5, 0, 20)); low('rbox', cube(.16, 2)); low('ball', ball(10, 6)); low('cyl', lathe(.5, .5, 12)); low('cone', lathe(.5, 0, 8)); low('ring', ring(16, 4)); addMesh('beam', surf(24, 1, (u, v) => { const a = -u * TAU, r = lerp(.35, .5, v); return [[Math.cos(a) * r, v - .5, Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)]]; }, []));
    addMesh('ring', ring(40, 8));
    for (const k in MATS) { addMesh('box@' + k, cube(0, 1)); addMesh('cyl@' + k, lathe(.5, .5, 64)); }
    { const v = surf(24, 1, (u, w) => { const a = -u * TAU; return [[Math.cos(a) * .5 * (1 - w), 0, Math.sin(a) * .5 * (1 - w)], [0, 1, 0]]; }, []); v.mat = 20; addMesh('pool', v); } /* light on the ground, for glow() */
    for (const k in extra) addMesh(k, extra[k]);
  }
  /* smooth body lofted through stations [z, bottom, top, half width, p, taper] in z order. p: 1 round to .3 boxy; taper narrows the top.
     patch = [a0, a1, z0, z1, off] keeps the part between two angles (0 is +x, 90 the top) and two z, pushed out by off, for windows and stripes */
  function loft(st, patch = null, both = false, N = 28, W = 6) {
    const n = st.length, get = c => { const v = st.map(q => q[c] === undefined ? (c === 4 ? .6 : 0) : q[c]), d = v.slice(1).map((x, i) => (x - v[i]) / (st[i + 1][0] - st[i][0])), m = v.map((_, i) => !i ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); return z => { let i = 0; while (i < n - 2 && z > st[i + 1][0]) i++; const h = st[i + 1][0] - st[i][0], t = clamp((z - st[i][0]) / h, 0, 1), u = t * t, w = u * t; return v[i] * (2 * w - 3 * u + 1) + m[i] * h * (w - 2 * u + t) + v[i + 1] * (3 * u - 2 * w) + m[i + 1] * h * (w - u); }; };
    const lo = get(1), hi = get(2), hw = get(3), pw = get(4), tp = get(5), pt = (a, z) => { const p = pw(z), c = Math.cos(a), s = Math.sin(a), y = Math.sign(s) * Math.pow(Math.abs(s), p), k = 1 - tp(z) * (y + 1) / 2; return [Math.sign(c) * Math.pow(Math.abs(c), p) * hw(z) * k, (lo(z) + hi(z)) / 2 + y * (hi(z) - lo(z)) / 2, z]; };
    const z0 = st[0][0], z1 = st[n - 1][0], E = .004, nor = (a, z) => { const a1 = pt(a + .03, z), a0 = pt(a - .03, z), b1 = pt(a, Math.min(z1, z + E)), b0 = pt(a, Math.max(z0, z - E)), u = a1.map((x, i) => x - a0[i]), v = b1.map((x, i) => x - b0[i]), q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...q) || 1; return q.map(x => x / l); };
    const out = []; if (W > 2) out.low = loft(st, patch, both, Math.max(8, Math.round(N * .4)), 2); /* for shadows and from far away */
    if (patch) { const R = Math.PI / 180, go = (a0, a1) => surf(W > 2 ? 14 : 5, W > 2 ? Math.max(8, Math.ceil((patch[3] - patch[2]) / .1)) : 4, (u, v) => { const a = lerp(a0, a1, u), z = lerp(patch[2], patch[3], v), q = pt(a, z), m = nor(a, z); return [q.map((x, i) => x + m[i] * patch[4]), m]; }, out); go(patch[0] * R, patch[1] * R); if (both) go((180 - patch[1]) * R, (180 - patch[0]) * R); return out; }
    const zs = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < W; j++) zs.push(lerp(st[i][0], st[i + 1][0], j / W)); zs.push(z1); const nz = zs.length - 1;
    surf(N, nz, (u, v) => { const a = u * TAU + .02, z = zs[Math.round(v * nz)]; return [pt(a, z), nor(a, z)]; }, out);
    for (const [z, s] of [[z0, -1], [z1, 1]]) surf(N, 1, (u, v) => { const a = u * TAU * s + .02, q = pt(a, z), y = (lo(z) + hi(z)) / 2; return [[q[0] * (1 - v), lerp(q[1], y, v), z], [0, 0, s]]; }, out);
    return out;
  }
  const extra = {}; /* shapes other files add, kept so they can be made again after a lost context */
  function mesh(name, v) { if (v.low) mesh(name + '-', v.low); extra[name] = v; if (ok) { addMesh(name, v); gl.bindVertexArray(null); } }
  function init(c) {
    canvas = c; gl = c.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    setup();
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; });
    c.addEventListener('webglcontextrestored', () => { setup(); });
    return true;
  }
  function setup() {
    progMain = prog(VS, FS); progShadow = prog(VS, FN); progSky = prog(VSky, FSky); progGlow = prog(VS, FG); makeMeshes();
    shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SH, SH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    shFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (const l of layers) l.setup(gl, prog); ok = true;
  }
  function resize(w, h, d) { W = w; H = h; dpr = d; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
  function put(m, key, cnt, mat, r, g, b, a) {
    let d = m[key]; const i = m[cnt] * FL;
    if (i + FL > d.length) { const n = new Float32Array(d.length * 2); n.set(d); d = m[key] = n; }
    d.set(mat, i); d[i + 16] = r; d[i + 17] = g; d[i + 18] = b; d[i + 19] = a; m[cnt]++;
  }
  /* bake(f) keeps everything f draws, so that batch() can add it to later frames without working it out again.
     far: things too far away to need a shadow */
  let rec = null, far = false; const into = (name, w) => { if (!rec) return meshes[name]; let m = rec[name]; if (!m) m = rec[name] = { d: new Float32Array(FL * 8), c: 0, g: new Float32Array(FL * 4), gc: 0 }; return m; };
  function bake(f) { const was = rec; let r; rec = {}; try { f(); } finally { r = rec; rec = was; for (const k in r) { r[k].d = r[k].d.slice(0, r[k].c * FL); r[k].g = r[k].g.slice(0, r[k].gc * FL); } return r; } }
  /* fuse(f) turns everything f draws, for things that never move against each other, into one shape per colour: [{ m shape, c colour, e glow }].
     Draw each with one matrix. The same parts in other colours share their shapes */
  const fused = new Map();
  function fuse(f) {
    const r = bake(f), by = new Map(); for (const k in r) for (let i = 0; i < r[k].c; i++) { const d = r[k].d.subarray(i * FL, i * FL + FL), c = [...d.subarray(16)].join(); if (!by.has(c)) by.set(c, []); by.get(c).push([k, d]); }
    return [...by].map(([c, l]) => {
      const id = l.map(([k, d]) => k + [...d.subarray(0, 16)].map(v => v.toFixed(3))).join('|'), q = c.split(',').map(Number); let m = fused.get(id);
      if (!m) {
        const make = (far, tiny) => { const o = []; for (const [k, d] of l) {
          const S = [0, 4, 8].map(j => d[j] * d[j] + d[j + 1] * d[j + 1] + d[j + 2] * d[j + 2]), big = Math.sqrt(Math.max(...S)) * raw[k].size; if (far && big < tiny) continue; const v = (far || big < .6) && raw[k + '-'] || raw[k];
          for (let i = 0; i < v.length; i += 6) { const n = [0, 1, 2].map(j => d[j] * v[i + 3] / S[0] + d[j + 4] * v[i + 4] / S[1] + d[j + 8] * v[i + 5] / S[2]), z = Math.hypot(...n) || 1; for (let j = 0; j < 3; j++) o.push(d[j] * v[i] + d[j + 4] * v[i + 1] + d[j + 8] * v[i + 2] + d[j + 12]); for (const x of n) o.push(x / z); }
        } return o; };
        const v = make(false); let size = 0; for (let i = 0; i < v.length; i++) if (i % 6 < 3) size = Math.max(size, Math.abs(v[i]) * 2); v.low = make(true, size * .05); m = 'fused' + fused.size; fused.set(id, m); mesh(m, v);
      }
      return { m, c: q.slice(0, 3), e: q[3] };
    });
  }
  function add(m, key, cnt, src, n) { if (!n) return; const i = m[cnt] * FL; let d = m[key]; if (i + n * FL > d.length) { const q = new Float32Array(Math.max(d.length * 2, i + n * FL)); q.set(d); d = m[key] = q; } d.set(src, i); m[cnt] += n; }
  function batch(b, away = far) {
    if (!ok || !b) return; const key = away ? 'f' : 'd', cnt = away ? 'fc' : 'c';
    for (const k in b) {
      const m = meshes[k], w = meshes[k + '-'], q = b[k]; add(m, 'g', 'gc', q.g, q.gc); if (!w) { add(m, key, cnt, q.d, q.c); continue; }
      for (let i = 0, from = 0, was; i <= q.c; i++) { const now = i < q.c && small(m, q.d, i * FL); if (i && (i === q.c || now !== was)) { add(was ? w : m, key, cnt, q.d.subarray(from * FL, i * FL), i - from); from = i; } was = now; }
    }
  }
  /* small or far parts get a simpler shape: the eye cannot tell, and there are many of them */
  const SMALL = 14, small = (w, m, i = 0) => { const e = cam.eye, x = m[i + 12] - e[0], y = m[i + 13] - e[1], z = m[i + 14] - e[2], q = Math.max(m[i] * m[i] + m[i + 1] * m[i + 1] + m[i + 2] * m[i + 2], m[i + 4] * m[i + 4] + m[i + 5] * m[i + 5] + m[i + 6] * m[i + 6], m[i + 8] * m[i + 8] + m[i + 9] * m[i + 9] + m[i + 10] * m[i + 10]) * w.size * w.size; return q * SMALL * SMALL < x * x + y * y + z * z; };
  function draw(name, mat, col, emis = 0) { if (!ok) return; if (!rec && meshes[name + '-'] && small(meshes[name], mat)) name += '-'; const c = typeof col === 'string' ? hexRGB(col) : col, off = far && !rec; put(into(name), off ? 'f' : 'd', off ? 'fc' : 'c', mat, c[0], c[1], c[2], emis); }
  function glow(name, mat, col, a = .5) { if (!ok) return; const c = typeof col === 'string' ? hexRGB(col) : col; put(into(name), 'g', 'gc', mat, c[0], c[1], c[2], a); }
  function setCam() {
    const D = Math.hypot(cam.eye[0] - cam.at[0], cam.eye[1] - cam.at[1], cam.eye[2] - cam.at[2]), asp = W / H;
    const free = 1 - Math.abs(cam.ox);
    const f = Math.min(1.9, Math.max(cam.base, 2 * Math.atan(cam.need / D / asp / free)));
    cam.tan = Math.tan(f / 2) * asp * free; vp = Mat.mul(Mat.persp(f, asp, .3, cam.range || 160, cam.ox, cam.oy), Mat.look(cam.eye, cam.at));
  }
  function project(x, y, z) {
    if (!vp) return [0, 0, 1];
    const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w * .5 + .5) * W, (.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w * .5) * H, w];
  }
  function pass(cnt, key, simple, u = {}) {
    let mat = 0, sx = 0, sy = 0; if (u.mat) gl.uniform1i(u.mat, 0); if (u.sway) gl.uniform2f(u.sway, 0, 0);
    for (const k in meshes) {
      const m = meshes[k]; if (!m[cnt]) continue; const q = simple && meshes[k + '-'] || m; if (u.mat && m.mat !== mat) gl.uniform1i(u.mat, mat = m.mat); if (u.sway && (m.sway[0] !== sx || m.sway[1] !== sy)) gl.uniform2f(u.sway, sx = m.sway[0], sy = m.sway[1]);
      gl.bindVertexArray(q.vao); gl.bindBuffer(gl.ARRAY_BUFFER, q.ib); gl.bufferData(gl.ARRAY_BUFFER, m[key].subarray(0, m[cnt] * FL), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, q.n, m[cnt]);
    }
  }
  function flush(t) {
    if (!ok) return;
    const l = cam.sun || [.42, .8, .44], n = Math.hypot(...l), L = l.map(v => v / n), top = hexRGB(cam.top), bot = hexRGB(cam.bot);
    const fz = cam.sh ? cam.sh[1] : Math.abs(cam.at[2]) > 5 ? cam.at[2] : 0, fx = cam.sh ? cam.sh[0] : 0; /* shadows follow a camera that travels, as in Breakthrough */
    const LVP = Mat.mul(Mat.ortho(17, 1, 70), Mat.look([L[0] * 35 + fx, L[1] * 35, L[2] * 35 + fz], [fx, 0, fz]));
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shFbo); gl.viewport(0, 0, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(progShadow.p); gl.uniformMatrix4fv(progShadow.u.VP, false, LVP); gl.uniform1f(progShadow.u.t, t); pass('c', 'd', true, progShadow.u); for (const l of layers) l.shadow(LVP);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.useProgram(progMain.p); let u = progMain.u;
    gl.uniformMatrix4fv(u.VP, false, vp); gl.uniformMatrix4fv(u.LVP, false, LVP); gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.L, L);
    gl.uniform3fv(u.top, top); gl.uniform3fv(u.bot, bot); gl.uniform1f(u.dim, cam.dim); gl.uniform2fv(u.fog, cam.fog || [34, 95]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.uniform1i(u.sh, 0);
    /* cam.sky: { zen, hor, glow, light, amb, stars, night } gives a place its own sky and light. Without it everything looks as it always did */
    const K = cam.sky; gl.uniform3fv(u.sun, K ? K.light : [.72, .684, .605]); gl.uniform1f(u.amb, K ? K.amb : 1); gl.uniform1f(u.ao, K ? 1 : 0); gl.uniform1f(u.night, K ? K.night : 1); gl.uniform1f(u.thick, K ? .94 : .85); gl.uniform3fv(u.fogc, K ? K.hor : bot); gl.uniform3fv(u.glow, K ? K.glow : bot); gl.uniform1f(u.t, t);
    pass('c', 'd', false, u); pass('fc', 'f', false, u); for (const l of layers) l.main({ vp, LVP, eye: cam.eye, L, dim: cam.dim, shTex });
    gl.disable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL); gl.useProgram(progSky.p); u = progSky.u;
    gl.uniform3fv(u.top, top); gl.uniform3fv(u.bot, bot); gl.uniform1f(u.t, t); gl.uniform1f(u.asp, W / H); gl.uniform1f(u.rays, cam.rays); gl.uniform1f(u.dim, cam.dim); gl.uniform1f(u.world, K ? 1 : 0);
    if (K) { let f = cam.at.map((v, i) => v - cam.eye[i]); const l = Math.hypot(...f) || 1; f = f.map(v => v / l); const h = Math.hypot(f[0], f[2]) || 1, r = [-f[2] / h, 0, f[0] / h], up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], ty = cam.tan * H / W; gl.uniform3fv(u.cf, f); gl.uniform3fv(u.cr, r.map(v => v * cam.tan)); gl.uniform3fv(u.cu, up.map(v => v * ty)); gl.uniform3fv(u.zen, K.zen); gl.uniform3fv(u.hor, K.hor); gl.uniform3fv(u.glow, K.glow); gl.uniform3fv(u.sun, L); gl.uniform1f(u.stars, K.stars); }
    gl.bindVertexArray(meshes.box.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.useProgram(progGlow.p); gl.uniformMatrix4fv(progGlow.u.VP, false, vp); gl.uniform3fv(progGlow.u.eye, cam.eye); gl.uniform1f(progGlow.u.t, t); pass('gc', 'g', false, progGlow.u);
    for (const l of layers) if (l.after) l.after({ vp, eye: cam.eye, dim: cam.dim, fog: cam.fog || [34, 95] }); /* see-through things, such as smoke */
    gl.depthMask(true); gl.disable(gl.BLEND);
    for (const k in meshes) meshes[k].c = meshes[k].gc = meshes[k].fc = 0; for (const l of layers) l.clear();
  }
  return { layer(l) { layers.push(l); if (ok) l.setup(gl, prog); }, mesh, loft, get ok() { return ok; }, init, resize, draw, glow, bake, fuse, batch, get far() { return far; }, set far(v) { far = v; }, flush, setCam, project, cam, get w() { return W; }, get h() { return H; } };
})();
const T = Mat.trs;

/* ---------- words in the world: signs that walls hide and distance shrinks. Up to 64 different ones ----------
   Gfx.sign(text, x, y, z, turn, height, colour, widest): read from both sides. Draw it again every frame, like everything else */
{
  const CW = 512, CH = 96, COLS = 4, ROWS = 16, slots = new Map(); let gl, P, tex, vao, list = [], fresh = [], cv = null;
  const VS = `#version 300 es
layout(location=0) in vec2 p; uniform mat4 VP, M; uniform vec4 r; out vec2 uv; out float d; uniform vec3 eye;
void main(){ vec4 w=M*vec4(p.x-.5,.5-p.y,0.,1.); d=distance(w.xyz,eye); uv=r.xy+p*r.zw; gl_Position=VP*w; }`, FS = `#version 300 es
precision highp float; in vec2 uv; in float d; out vec4 o; uniform sampler2D tx; uniform vec3 col; uniform vec2 fog;
void main(){ vec4 c=texture(tx,uv); float k=1.-.75*smoothstep(fog.x,fog.y,d); o=vec4(c.rgb*col,c.a)*k; }`;
  const paint = (s, i) => {
    cv = cv || Object.assign(document.createElement('canvas'), { width: CW, height: CH }); const c = cv.getContext('2d'); c.clearRect(0, 0, CW, CH); let z = 74; c.font = `700 ${z}px "Barlow Condensed","Arial Narrow",system-ui,sans-serif`; const m = c.measureText(s).width; if (m > CW - 20) { z = z * (CW - 20) / m; c.font = `700 ${z}px "Barlow Condensed","Arial Narrow",system-ui,sans-serif`; }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = 'rgba(8,10,12,.85)'; c.strokeText(s, CW / 2, CH / 2 + 4); c.fillStyle = '#fff'; c.fillText(s, CW / 2, CH / 2 + 4);
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, i % COLS * CW, (i / COLS | 0) * CH, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); return Math.min(CW, m * Math.min(1, z / 74) + 24) / CW;
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { for (const q of slots.values()) q.done = false; });
  Gfx.sign = (s, x, y, z, turn, h, col = '#ffffff', wide = 99) => { let q = slots.get(s); if (!q) { if (slots.size >= COLS * ROWS) return; slots.set(s, q = { s, i: slots.size, w: 1, done: false }); } const w = h * CW / CH * q.w, k = Math.min(1, wide / w); list.push([q, T(x, y, z, w * k, h * k, 1, turn), hexRGB(col)]); };
  Gfx.layer({
    setup(g, prog) { gl = g; P = prog(VS, FS); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, CW * COLS, CH * ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D); for (const q of slots.values()) q.done = false;
      vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); },
    shadow() { }, main() { }, clear() { list = []; },
    after(o) {
      if (!list.length) return; gl.activeTexture(gl.TEXTURE1); let made = false; for (const [q] of list) if (!q.done) { q.w = paint(q.s, q.i); q.done = made = true; } gl.bindTexture(gl.TEXTURE_2D, tex); if (made) gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(P.p); const u = P.u; gl.uniformMatrix4fv(u.VP, false, o.vp); gl.uniform3fv(u.eye, o.eye); gl.uniform2fv(u.fog, o.fog); gl.uniform1i(u.tx, 1); gl.bindVertexArray(vao); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const e = o.eye; for (const [q, M, c] of list) { /* turned to whichever side is looked at */ const back = (e[0] - M[12]) * M[8] + (e[2] - M[14]) * M[10] < 0, x = (q.i % COLS + .5 - q.w / 2) / COLS, w = q.w / COLS; gl.uniformMatrix4fv(u.M, false, M); gl.uniform3fv(u.col, c); gl.uniform4f(u.r, back ? x + w : x, (q.i / COLS | 0) / ROWS, back ? -w : w, 1 / ROWS); gl.drawArrays(gl.TRIANGLES, 0, 6); }
      gl.blendFunc(gl.ONE, gl.ONE); gl.activeTexture(gl.TEXTURE0);
    }
  });
}

/* ---------- characters ---------- */
const COLORS = [['Coral', '#ff5a4e'], ['Lemon', '#ffc91f'], ['Sky', '#2f8fff'], ['Violet', '#9a4dff'], ['Orange', '#ff8a1f'], ['Bubblegum', '#ff6fb5'], ['Teal', '#0fa3a3'], ['Snow', '#f3ece0'], ['Lime', '#7ddc3c'], ['Cocoa', '#a5673a']];
const HATS = ['None', 'Crown', 'Party', 'Cap', 'Antenna', 'Horns', 'Phones'];
const shade = (h, k) => { const c = hexRGB(h); return k < 0 ? c.map(v => v * (1 + k)) : c.map(v => v + (1 - v) * k); };
/* A crate-headed racer. st: run 0..1, air, sad, cheer, hand 0..1 (the arm on +x up to the mouth) */
function drawChar(x, y, z, ang, ci, hat, tm, st = {}, sc = 1) {
  const col = COLORS[ci % COLORS.length][1], dk = shade(col, -.32), lt = shade(col, .35), D = Gfx.draw;
  const run = st.run || 0, ph = tm * 13, bob = st.air ? 0 : Math.abs(Math.sin(ph)) * .1 * run + Math.sin(tm * 2.4 + ci) * .018;
  const hop = st.cheer ? Math.abs(Math.sin(tm * 6 + ci)) * .55 : 0;
  const B = T(x, y + hop * sc, z, sc, sc, sc, ang, st.tilt || 0, st.roll || 0), P = (m, a, b, c, d, e, f, ry, rx, rz, co, em) => D(m, Mat.mul(B, T(a, b, c, d, e, f, ry, rx, rz)), co, em);
  const sw = Math.sin(ph) * .8 * run;
  P('rbox', -.17, .15, Math.sin(ph) * .2 * run, .24, .32, .3, 0, 0, 0, '#3a2145'); P('rbox', .17, .15, -Math.sin(ph) * .2 * run, .24, .32, .3, 0, 0, 0, '#3a2145');
  P('rbox', 0, .46 + bob, 0, .62, .46, .46, 0, 0, 0, dk);
  const up = st.cheer || st.air ? 2.5 : 0, jab = st.punch || 0, jr = Math.max(0, jab), jl = st.both ? jr : Math.max(0, -jab); /* punch: 1 right arm out, -1 left; both: both arms */
  P('rbox', -.4 + jl * .1, .5 + bob + (up ? .16 : 0), jl * .42, .17, .42 + jl * .2, .2, 0, lerp(sw, -1.5, jl), (-.35 - up * .9) * (1 - jl), lt);
  if (st.hand) { const q = -st.hand * 1.95; P('rbox', .4 - st.hand * .06, .66 + bob - .17 * Math.cos(q), -.17 * Math.sin(q), .17, .42, .2, 0, q, .35 - st.hand * .75, lt); }
  else P('rbox', .4 - jr * .1, .5 + bob + (up ? .16 : 0), jr * .42, .17, .42 + jr * .2, .2, 0, lerp(-sw, -1.5, jr), (.35 + up * .9) * (1 - jr), lt);
  const hy = 1.08 + bob * 1.6 - (st.sad ? .1 : 0), hx = st.sad ? .3 : -.04;
  drawHead(Mat.mul(B, T(0, hy, 0, 1, 1, 1, 0, hx, 0)), ci, hat, tm, st);
}
/* the head on its own, for bodies that are animated elsewhere (emotes.js). Hd: where it is, as a matrix */
function drawHead(Hd, ci, hat, tm, st = {}) {
  const col = COLORS[ci % COLORS.length][1], dk = shade(col, -.32), D = Gfx.draw, Q = (m, a, b, c, d, e, f, ry, rx, rz, co, em) => D(m, Mat.mul(Hd, T(a, b, c, d, e, f, ry, rx, rz)), co, em);
  Q('rbox', 0, 0, 0, 1.02, .84, .88, 0, 0, 0, col);
  Q('box', 0, .29, 0, 1.05, .1, .91, 0, 0, 0, dk); Q('box', 0, -.31, 0, 1.05, .1, .91, 0, 0, 0, dk);
  const bl = (tm * .7 + ci * .37) % 3 < .09 ? .1 : 1;
  for (const s of [-1, 1]) { Q('ball', s * .22, .02, .42, .25, .32 * bl, .12, 0, 0, 0, '#ffffff', .35); Q('ball', s * .2, st.sad ? -.05 : .01, .478, .12, .18 * bl, .06, 0, 0, 0, '#1d1024'); }
  Q('rbox', 0, -.2, .45, st.sad ? .16 : .24, st.cheer ? .12 : .06, .04, 0, 0, 0, '#1d1024');
  if (hat === 1) { Q('cyl', 0, .5, 0, .62, .14, .62, 0, 0, 0, '#ffc91f', .15); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; Q('cone', Math.cos(a) * .25, .65, Math.sin(a) * .25, .16, .22, .16, 0, 0, 0, '#ffc91f', .15); } }
  if (hat === 2) { Q('cone', 0, .72, 0, .5, .66, .5, 0, 0, 0, '#12b5b0'); Q('ball', 0, 1.06, 0, .18, .18, .18, 0, 0, 0, '#ffffff', .3); Q('ring', 0, .5, 0, .56, .5, .56, 0, 0, 0, '#ffffff'); }
  if (hat === 3) { Q('rbox', 0, .5, 0, .84, .26, .74, 0, 0, 0, '#2b1736'); Q('rbox', 0, .42, .5, .7, .07, .42, 0, 0, 0, '#2b1736'); }
  if (hat === 4) { Q('cyl', 0, .62, 0, .05, .44, .05, 0, 0, 0, '#2b1736'); Q('ball', 0, .88, 0, .2, .2, .2, 0, 0, 0, '#ff5a4e', .7); }
  if (hat === 5) for (const s of [-1, 1]) Q('cone', s * .38, .56, 0, .22, .42, .22, 0, 0, -s * .4, '#fff3dc');
  if (hat === 6) { Q('ring', 0, .1, 0, 1.24, .9, 1.24, 0, Math.PI / 2, 0, '#2b1736'); for (const s of [-1, 1]) Q('cyl', s * .56, 0, 0, .42, .16, .42, 0, 0, Math.PI / 2, '#ff5a4e'); }
}

/* ---------- confetti ---------- */
const Bits = {
  l: [], burst(x, y, z, n, cols, p = 7) { for (let i = 0; i < n && this.l.length < 260; i++) { const a = Math.random() * TAU, r = Math.random() * p * .6; this.l.push({ x, y, z, vx: Math.cos(a) * r, vy: p * (.5 + Math.random() * .8), vz: Math.sin(a) * r, c: cols[i % cols.length], r: Math.random() * 6, t: 0, s: .1 + Math.random() * .13 }); } },
  step(dt) { this.l = this.l.filter(b => { b.t += dt; b.vy -= 13 * dt; b.vx *= 1 - dt; b.vz *= 1 - dt; b.x += b.vx * dt; b.y += Math.max(b.vy, -3.5) * dt; b.z += b.vz * dt; b.r += dt * 6; return b.t < 3.4 && b.y > -8; }); },
  draw() { for (const b of this.l) Gfx.draw('box', T(b.x, b.y, b.z, b.s * 1.5, b.s, .03, b.r, b.r * 1.3), b.c, .4); }
};
