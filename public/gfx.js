/* Small instanced WebGL2 renderer: shapes, one sun with soft shadows, lamps, sky, glow and bloom.
   Quality levels are in LEVELS. main.js picks one by itself from how long frames take. */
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
  let gl, W = 1, H = 1, dpr = 1, vp = null, canvas, progMain, progShadow, progSky, progGlow, progPost, progBlur, shTex, shFbo, ok = false, fov = 1;
  const meshes = {}, FL = 20;
  /* 'box@brick' is a box with a brick surface. Boxes and cylinders come in all of these */
  const MATS = { grass: 1, tar: 2, tile: 3, brick: 4, water: 5, wood: 6, leaf: 7, glass: 8, sand: 9, stone: 10 };
  const layers = []; /* extra model layers (armory.js) drawn with the same camera, sun and shadow map */
  /* sky: { zen, hor, glow, light, amb, stars, night } for places under an open sky: the colours overhead, at the horizon and near the sun, the sun's light,
     how bright the shade is, stars and lit windows 0..1. Without it the background is a plain blend */
  const cam = { eye: [0, 8, 16], at: [0, 1, 0], need: 8, base: .75, ox: 0, oy: 0, top: '#33b5c4', bot: '#c9f0de', rays: 1, dim: 1, sky: null, clear: null }; /* clear: [x, y, z], no leaves are drawn between the camera and this point */

  /* sh: shadow map size, taps: shadow samples, lamps: how many light the scene at once, fine: grain on the ground, bloom: bright things shine,
     px: most pixels per screen point, detail: how far away parts get simpler (smaller is nearer), crowd: how many people are drawn in full */
  const LEVELS = { high: { sh: 2048, taps: 9, lamps: 6, fine: 1, bloom: 1, px: 2, detail: 16, crowd: 14 }, medium: { sh: 1536, taps: 4, lamps: 4, fine: 1, bloom: 0, px: 1.75, detail: 13, crowd: 8 }, low: { sh: 1536, taps: 4, lamps: 3, fine: 0, bloom: 0, px: 1.25, detail: 9, crowd: 6 } }, ORDER = ['low', 'medium', 'high'];
  let level = 'high', pick = 'auto', Q = LEVELS.high;

  const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n;
layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3; layout(location=6) in vec4 col;
uniform mat4 VP, LVP; uniform vec3 Ln, from; uniform vec4 clear; uniform float tm, skin; out vec3 wp, wn, q; out vec4 vc, lp;
void main(){ vec4 w = mat4(m0,m1,m2,m3)*vec4(p,1.); vc=col; q=p;
 /* a glow below zero means leaves and grass: they move in the wind, more the higher they are */
 if(col.a<0.){ float y=max(w.y,0.), s=-col.a*(.026*min(y,9.)+.07*min(y,.7)); w.x+=(sin(tm*1.2+w.x*.3+w.z*.21)+.35*sin(tm*3.3+w.x*1.9+w.y))*s; w.z+=cos(tm*.9+w.z*.33+w.x*.17)*s*.7; vc.a=0.;
  /* leaves between the camera and the player shrink away. That is worked out per plant from its middle, so it costs no extra drawing */
  if(clear.w>.5){ vec3 a=clear.xyz-from, b=m3.xyz-from; float k=clamp(dot(a,b)/max(dot(a,a),1e-4),0.,.9), r=max(length(m0.xyz),max(length(m1.xyz),length(m2.xyz)))*.5; w.xyz=mix(m3.xyz,w.xyz,smoothstep(r*.8,r*1.1+.4,length(b-a*k))); } }
 wp=w.xyz;
 wn = m0.xyz*n.x/max(dot(m0.xyz,m0.xyz),1e-6)+m1.xyz*n.y/max(dot(m1.xyz,m1.xyz),1e-6)+m2.xyz*n.z/max(dot(m2.xyz,m2.xyz),1e-6);
 /* the shadow is looked up a little above the surface, or the surface shades itself in stripes */
 vec3 sn=normalize(wn); lp=LVP*vec4(w.xyz+sn*skin*(1.3-max(dot(sn,Ln),0.)),1.); gl_Position=VP*w; }`;
  /* the colour of the sky in a direction. Far things fade into it, so the haze and the sky always match */
  const SKY = `uniform vec3 top, bot, zen, hor, glow, L; uniform float world, t, dim, stars;
float h2(vec2 p){ p=fract(p*vec2(.1031,.1137)); float a=dot(p,p.yx+33.33); return fract((p.x+p.y+a)*(a+7.31)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
vec3 skyc(vec3 d){ if(world<.5) return mix(bot,top,clamp(d.y*.6+.3,0.,1.)); float g=pow(max(dot(normalize(vec3(d.x,.05,d.z)),normalize(vec3(L.x,.05,L.z))),0.),4.); return mix(mix(hor,glow,g*.7),zen,pow(smoothstep(0.,.62,d.y),.62)); }`;
  const FS = () => `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 wp, wn, q; in vec4 vc, lp; out vec4 o;
uniform sampler2DShadow sh; uniform vec3 eye, sun; uniform float amb, night; uniform vec2 fog; uniform int nl_, mat; uniform vec4 lps[${Q.lamps}]; uniform vec3 lcs[${Q.lamps}];
${SKY}
/* surfaces worked out from the place in the world, so they need no pictures: 1 grass 2 asphalt 3 paving 4 brick 5 water 6 planks 7 leaves 8 windows 9 sand 10 stone blocks */
vec3 surface(vec3 c, inout vec3 n, float d, inout float shine){
 vec2 g=wp.xz; float near=1.-smoothstep(14.,48.,d);
 if(mat==1){ if(n.y<.5) return c*.7; c*=.74+.34*vn(g*.16)+.2*vn(g*1.7)+.42*(vn(g*vec2(11.,13.))-.5)*near; return mix(c,c*vec3(1.35,1.12,.62),smoothstep(.5,.9,vn(g*.06+7.))*.55); }
 if(mat==2){ shine=.5; return c*(.86+.2*vn(g*.35)+.34*(vn(g*19.)-.5)*near); }
 if(mat==3){ vec2 a=g/1.5, f=abs(fract(a)-.5), w=max(fwidth(a),.02), q=clamp((f-.48)/w+.5,0.,1.)*min(vec2(1.),.04/w); float l=max(q.x,q.y); /* lines thinner than a pixel fade instead of breaking up */ return c*(.9+.2*h2(floor(a))+.12*(vn(g*9.)-.5)*near)*(1.-.34*l*(1.-smoothstep(20.,60.,d))); }
 if(mat==4||mat==10){ if(abs(n.y)>.6) return c*(.86+.2*vn(g*2.)); vec2 a=(abs(n.x)>abs(n.z)?wp.zy:wp.xy)/(mat==4?vec2(.62,.22):vec2(1.9,.85)); vec2 w=max(fwidth(a),1e-4); a.x+=.5*mod(floor(a.y),2.); vec2 f=fract(a); float e=mat==4?.1:.05, l=max(step(f.x,e*.5)*min(1.,e*.5/w.x),step(f.y,e*1.6)*min(1.,e*1.6/w.y))*(1.-smoothstep(12.,42.,d)); c*=mix(1.,.8+.4*h2(floor(a)),1.-smoothstep(30.,80.,d)); return mix(c*(.93+.14*vn(a*.23)),vec3(dot(c,vec3(.4)))+.1,l*.55); }
 if(mat==5){ if(n.y<.5) return c; float a=vn(g*.55+t*vec2(.5,.32)), b=vn(g*1.5-t*vec2(.62,.4)), e=vn(g*.55+vec2(.3,0.)+t*vec2(.5,.32)), k=vn(g*1.5+vec2(0.,.2)-t*vec2(.62,.4)); n=normalize(vec3((a-e)*.9,1.,(b-k)*.9)); shine=5.; return mix(c*(.8+.4*a),mix(hor,glow,.25),.18+.5*pow(1.-max(normalize(eye-wp).y,0.),3.)); }
 if(mat==6){ float a=g.x/.42, f=abs(fract(a)-.5), w=max(fwidth(a),.03); return c*(.84+.24*h2(vec2(floor(a),floor(g.y/3.6+h2(vec2(floor(a),1.))*3.))))*(1.-.42*clamp((f-.46)/w+.5,0.,1.)*min(1.,.08/w)*(1.-smoothstep(16.,50.,d)))*(.94+.14*vn(g*vec2(9.,1.3))); }
 if(mat==7){ float a=vn(wp.xz*2.6+wp.y*1.9), b=vn(wp.xy*5.1+wp.z*3.); return c*(.62+.5*a+.34*(b-.5)*near+.2*q.y); }
 if(mat==9) return c*(.86+.2*vn(g*.5)+.26*(vn(g*24.)-.5)*near);
 return c; }
void main(){ vec3 n=normalize(wn), v=eye-wp; float far=length(v), shine=1.; v/=far; vec3 base=mat==0||mat==8?vc.rgb:surface(vc.rgb,n,far,shine); float nl=max(dot(n,L),0.), nv=max(dot(n,v),0.); if(mat==7) nl=nl*.75+.25*(dot(n,L)*.5+.5);
 vec3 s=lp.xyz*.5+.5; float lit=0., b=.0006+.0009*(1.-nl);
 ${Q.taps === 4 ? 'const vec2 k=vec2(1.3,.55)/' + Q.sh + '.; lit=(texture(sh,vec3(s.xy+k.xy,s.z-b))+texture(sh,vec3(s.xy+vec2(-k.y,k.x),s.z-b))+texture(sh,vec3(s.xy-k.xy,s.z-b))+texture(sh,vec3(s.xy+vec2(k.y,-k.x),s.z-b)))*.25;' : 'for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) lit+=texture(sh,vec3(s.xy+vec2(i,j)*1.1/1536.,s.z-b)); lit/=9.;'}
 /* shadows fade out at the edge of their map */
 vec2 e=abs(lp.xy); lit=mix(lit,1.,s.z<1.?smoothstep(.82,1.,max(e.x,e.y)):1.);
 ${Q.fine ? 'if(mat==0&&n.y>.85&&vc.a<.05){ float k=smoothstep(50.,12.,far); base*=1.+(vn(wp.xz*.6)-.5)*.1+(vn(wp.xz*17.+wp.y*7.)-.5)*.045*k; }' : ''}
 vec3 al=base*base;
 /* soft light from the sky above and the ground below; walls darken a little where they meet the floor */
 vec3 up=mix(world>.5?zen:top,vec3(1.),.55), dn=mix(world>.5?hor:bot,vec3(1.),.25); vec3 am=mix(dn*.15+.025,up*.4,n.y*.5+.5)*amb; float side=1.-abs(n.y); am*=1.-.42*side*smoothstep(1.1,0.,abs(wp.y)); lit*=1.-.25*side*smoothstep(.5,0.,abs(wp.y));
 vec3 li=am+sun*nl*lit, sl=min(sun,vec3(1.)); vec3 hv=normalize(L+v);
 vec3 add=sl*pow(max(dot(n,hv),0.),mat==5?160.:48.)*lit*.3*shine;
 for(int i=0;i<nl_;i++){ vec3 d=lps[i].xyz-wp; float r=length(d), a=max(1.-r*r/(lps[i].w*lps[i].w),0.); if(a>0.){ d/=r; float w=max(dot(n,d),0.); a*=a; li+=lcs[i]*a*(w*.85+.15); add+=lcs[i]*a*pow(max(dot(n,normalize(d+v)),0.),40.)*.12*shine; } }
 float fr=pow(1.-nv,4.); if(mat==0||mat==2||mat==3){ vec3 rf=skyc(reflect(-v,n)); add+=rf*rf*fr*.3*(.35+.65*lit); }
 vec3 c=(al*li+add)*dim*dim; if(mat==8){ vec3 rf=skyc(reflect(-v,n)); c=c*.5+rf*rf*(.3+.6*fr); }
 c=sqrt(1.-exp(-1.42*c)); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.1);
 float em=mat==8?vc.a*night:vc.a; c=mix(c,base*1.1,em);
 float f=smoothstep(fog.x,fog.y,far)*(world>.5?.95:.88); vec3 fc=world>.5?skyc(normalize(vec3(-v.x,max(-v.y,0.),-v.z))):bot; c=mix(c,fc*dim,f);
 o=vec4(c,em*(1.-f)); }`;
  const FG = `#version 300 es
precision highp float; in vec3 wp, wn, q; in vec4 vc, lp; uniform vec3 eye; uniform int mat; out vec4 o;
void main(){ if(mat==20){ float k=max(0.,1.-dot(q.xz,q.xz)*4.); o=vec4(vc.rgb*vc.a*k*k,0.); return; } float f=pow(abs(dot(normalize(wn),normalize(eye-wp))),1.6); o=vec4(vc.rgb*vc.a*f,0.); }`;
  const FN = `#version 300 es
precision highp float; void main(){}`;
  const VSky = `#version 300 es
out vec2 u; void main(){ u=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; gl_Position=vec4(u,.9999,1.); }`;
  const FSky = () => `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform float asp,rays; uniform vec3 cr,cu,cf; uniform vec2 off,tn;
${SKY}
void main(){ if(world>.5){ vec3 d=normalize(cf+cr*(u.x-off.x)*tn.x+cu*(u.y-off.y)*tn.y); vec3 c=skyc(d); float s=max(dot(d,L),0.), g=pow(s,4.);
  if(d.y>.015){ float k=0.; vec2 w=d.xz/(d.y+.14)+t*.008; k=vn(w*1.3)*.52+vn(w*2.9+t*.01)*.28${Q.fine ? '+vn(w*6.3)*.13+vn(w*13.)*.07' : '+.1'}; k=smoothstep(.47,.8,k)*smoothstep(.015,.2,d.y); c=mix(c,mix(hor*1.08,glow*1.1,.3+.5*g),k*.6*(1.-.55*stars));
   if(stars>0.){ vec2 e=d.xz/(1.+d.y)*70.; vec2 id=floor(e); float r=h2(id); c+=stars*(1.-k)*step(.955,r)*smoothstep(.32,0.,length(fract(e)-.5))*(.55+.45*sin(t*2.+r*400.))*smoothstep(.05,.25,d.y); } }
  float disc=smoothstep(.9984,.999,s); c+=glow*(disc*.8+pow(s,24.)*.24)*(1.-.4*stars); c+=(h2(gl_FragCoord.xy)-.5)/200.; o=vec4(c*dim,disc*.7); return; }
 float k=smoothstep(-.7,1.,u.y); vec3 c=mix(bot,top,k); vec2 q=vec2(u.x*asp,u.y+.35); float a=atan(q.y,q.x);
 float r=smoothstep(-.06,.06,sin(a*14.+t*.12)); c+=rays*.055*r*smoothstep(.1,1.2,length(q)); c*=1.-.08*dot(u,u); c+=(h2(gl_FragCoord.xy)-.5)/200.; o=vec4(c*dim,0.); }`;
  /* bloom: what glows (kept in the picture's alpha) is blurred at an eighth of the size and added back */
  const FBlur = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D im; uniform vec2 d; uniform float first;
void main(){ vec2 q=u*.5+.5; vec3 c=vec3(0.); float w=0.; for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/14.); vec4 x=texture(im,q+d*float(i)); c+=k*(first>.5?x.rgb*clamp(x.a*1.35-.2,0.,1.):x.rgb); w+=k; } o=vec4(c/w,1.); }`;
  const FPost = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D im, bl;
void main(){ vec2 q=u*.5+.5; vec3 c=texture(im,q).rgb, b=texture(bl,q).rgb; c=1.-(1.-min(c,1.))*(1.-min(b*.85,1.)); c*=1.-.1*dot(u,u)*.5; o=vec4(c,1.); }`;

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
  /* the points of a shape from vb, and where its copies stand from ib */
  function wire(vb, ib) {
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, FL * 4, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
  }
  function addMesh(name, v) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); wire(vb, ib);
    let size = 0; const at = name.indexOf('@'); for (let i = 0; i < v.length; i++) if (i % 6 < 3) size = Math.max(size, Math.abs(v[i]) * 2);
    raw[name] = v; v.size = size; meshes[name] = { mat: v.mat || (at > 0 ? MATS[name.slice(at + 1).replace('-', '')] : 0), size, vao, vb, ib, n: v.length / 6, d: new Float32Array(FL * 32), c: 0, g: new Float32Array(FL * 16), gc: 0, f: new Float32Array(FL * 8), fc: 0 };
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
  /* a shape that is new every frame, such as a cape: n points of [x, y, z, normal], small ones around 0. Returns its name, for draw() in the same frame */
  let cloths = 0;
  function cloth(v, n, size = 1.4) {
    if (!ok) return 'box'; const k = 'cloth' + cloths++; if (!extra[k]) mesh(k, [0, 0, 0, 0, 1, 0]); const m = meshes[k]; m.n = n; m.size = size;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, v.subarray(0, n * 6), gl.DYNAMIC_DRAW); return k;
  }
  function init(c) {
    canvas = c; gl = c.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    try { pick = localStorage.getItem('clash-graphics') || 'auto'; } catch (e) { } if (!LEVELS[pick]) pick = 'auto'; level = pick === 'auto' ? guess() : pick; setup();
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; });
    c.addEventListener('webglcontextrestored', () => { setup(); });
    return true;
  }
  function setup() {
    progShadow = prog(VS, FN); progGlow = prog(VS, FG); progBlur = prog(VSky, FBlur); progPost = prog(VSky, FPost); makeMeshes(); shFbo = gl.createFramebuffer(); shTex = null; post = null; looks = {};
    apply(); for (const l of layers) l.setup(gl, prog); ok = true;
  }
  /* what depends on the quality level. The shaders of a level are kept once made */
  let looks = {}, post = null;
  function apply() {
    Q = LEVELS[level]; const k = looks[level] = looks[level] || [prog(VS, FS()), prog(VSky, FSky())]; [progMain, progSky] = k;
    if (shTex) gl.deleteTexture(shTex); shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, Q.sh, Q.sh, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!Q.bloom) dropPost();
  }
  function setLevel(l) { if (!LEVELS[l] || l === level) return; level = l; if (ok) apply(); }
  /* what the player chose: auto, high, medium or low */
  function setQuality(q) { pick = LEVELS[q] ? q : 'auto'; try { localStorage.setItem('clash-graphics', pick); } catch (e) { } setLevel(pick === 'auto' ? guess() : pick); dispatchEvent(new Event('resize')); }
  /* a first level for this device: main.js corrects it from the time frames take, and that is remembered */
  function guess() {
    try { const was = localStorage.getItem('clash-graphics-auto'); if (LEVELS[was]) return was; } catch (e) { }
    const x = gl.getExtension('WEBGL_debug_renderer_info'), n = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; if (/swiftshader|llvmpipe|software|basic render/i.test(n)) return 'low';
    return matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
  }
  /* one level up or down while the choice is auto. False when there is none left */
  function shift(by) { const l = ORDER[ORDER.indexOf(level) + by]; if (pick !== 'auto' || !l) return false; setLevel(l); try { localStorage.setItem('clash-graphics-auto', l); } catch (e) { } return true; }
  function dropPost() { if (!post) return; for (const f of [post.ms, post.one, ...post.b.map(q => q.f)]) gl.deleteFramebuffer(f); for (const r of post.rb) gl.deleteRenderbuffer(r); for (const t of [post.tex, ...post.b.map(q => q.t)]) gl.deleteTexture(t); post = null; }
  function makePost(w, h) {
    dropPost(); const pic = (w, h) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; };
    const bw = Math.max(1, w >> 3), bh = Math.max(1, h >> 3), full = pic(w, h), b = [pic(bw, bh), pic(bw, bh)], ms = gl.createFramebuffer(), rb = [gl.RGBA8, gl.DEPTH_COMPONENT24].map((k, i) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), k, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r); return r; });
    post = { w, h, bw, bh, tex: full.t, one: full.f, b, ms, rb };
  }
  function bloom() {
    const { w, h, bw, bh } = post, tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, post.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, post.one); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(meshes.box.vao); gl.useProgram(progBlur.p); gl.uniform1i(progBlur.u.im, 0); gl.viewport(0, 0, bw, bh);
    const go = (to, from, dx, dy, first) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.bindTexture(gl.TEXTURE_2D, from); gl.uniform2f(progBlur.u.d, dx, dy); gl.uniform1f(progBlur.u.first, first); tri(); };
    go(post.b[0].f, post.tex, 1 / bw, 0, 1); go(post.b[1].f, post.b[0].t, 0, 1 / bh, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(progPost.p); gl.uniform1i(progPost.u.im, 0); gl.uniform1i(progPost.u.bl, 1); gl.bindTexture(gl.TEXTURE_2D, post.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, post.b[1].t); tri(); gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST);
  }
  function resize(w, h, d) { W = w; H = h; d = Math.min(d, Q.px); dpr = d; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
  function put(m, key, cnt, mat, r, g, b, a) {
    let d = m[key]; const i = m[cnt] * FL;
    if (i + FL > d.length) { const n = new Float32Array(d.length * 2); n.set(d); d = m[key] = n; }
    d.set(mat, i); d[i + 16] = r; d[i + 17] = g; d[i + 18] = b; d[i + 19] = a; m[cnt]++;
  }
  /* bake(f) keeps everything f draws, so that batch() can add it to later frames without working it out again.
     far: things too far away to need a shadow */
  let rec = null, far = false; const into = (name, w) => { if (!rec) return meshes[name]; let m = rec[name]; if (!m) m = rec[name] = { d: new Float32Array(FL * 8), c: 0, g: new Float32Array(FL * 4), gc: 0 }; return m; };
  function bake(f) { const was = rec; let r; rec = Object.defineProperty({}, 'lamps', { value: [] }); try { f(); } finally { r = rec; rec = was; for (const k in r) { r[k].d = r[k].d.slice(0, r[k].c * FL); r[k].g = r[k].g.slice(0, r[k].gc * FL); } return r; } }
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
  /* plain(f) is what f draws as a rough model of one or two thousand triangles, for the back of a crowd: points that share a cell of a grid become one, and only the
     main colours stay. n: cells along the longest side. The result is a list like that of fuse(). Keep it: working it out takes some milliseconds */
  let plains = 0;
  function plain(f, n = 34, colours = 6) {
    const r = bake(f), by = new Map(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const k in r) for (let i = 0; i < r[k].c; i++) {
      const d = r[k].d.subarray(i * FL, i * FL + FL), v = raw[k + '-'] || raw[k], c = [...d.subarray(16)], id = c.join(); if (!by.has(id)) by.set(id, { c, a: 0, p: [] }); const g = by.get(id);
      for (let q = 0; q < v.length; q += 18) { const t = [0, 6, 12].map(o => [0, 1, 2].map(j => d[j] * v[q + o] + d[j + 4] * v[q + o + 1] + d[j + 8] * v[q + o + 2] + d[j + 12])), u = t[1].map((x, j) => x - t[0][j]), w = t[2].map((x, j) => x - t[0][j]); g.a += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]); g.p.push(t); for (const p of t) p.forEach((x, j) => { lo[j] = Math.min(lo[j], x); hi[j] = Math.max(hi[j], x); }); }
    }
    const l = [...by.values()].sort((a, b) => b.a - a.a), top = l.slice(0, colours), S = Math.max(...hi.map((x, j) => x - lo[j])) / n || 1, cells = new Map(), key = p => p.map((x, j) => Math.floor((x - lo[j]) / S)).join();
    for (const g of l.slice(colours)) { const to = top.map(t => [t.c.reduce((s, x, j) => s + (x - g.c[j]) ** 2, 0), t]).sort((a, b) => a[0] - b[0])[0][1]; to.p = to.p.concat(g.p); }
    for (const g of top) for (const t of g.p) for (const p of t) { const k = key(p), q = cells.get(k) || [0, 0, 0, 0]; for (let j = 0; j < 3; j++) q[j] += p[j]; q[3]++; cells.set(k, q); }
    const seenAt = new Set(); return top.map(g => {
      const o = []; for (const t of g.p) { const k = t.map(key); if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue; const f = k.indexOf([...k].sort()[0]), id = [k[f], k[(f + 1) % 3], k[(f + 2) % 3]].join('|'); if (seenAt.has(id)) continue; seenAt.add(id);
        const [a, b, c] = k.map(q => { const w = cells.get(q); return [w[0] / w[3], w[1] / w[3], w[2] / w[3]]; }), u = b.map((x, j) => x - a[j]), w = c.map((x, j) => x - a[j]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], z = Math.hypot(...m); if (z < 1e-9) continue; for (const p of [a, b, c]) o.push(...p, ...m.map(x => x / z)); }
      const m = 'plain' + plains++; if (o.length) mesh(m, o); return o.length ? { m, c: g.c.slice(0, 3), e: g.c[3] } : null;
    }).filter(Boolean);
  }
  function add(m, key, cnt, src, n) { if (!n) return; const i = m[cnt] * FL; let d = m[key]; if (i + n * FL > d.length) { const q = new Float32Array(Math.max(d.length * 2, i + n * FL)); q.set(d); d = m[key] = q; } d.set(src, i); m[cnt] += n; }
  function batch(b, away = far) {
    if (!ok || !b) return; if (b.lamps) for (const l of b.lamps) lamps.push(l); const key = away ? 'f' : 'd', cnt = away ? 'fc' : 'c';
    for (const k in b) {
      const m = meshes[k], w = meshes[k + '-'], q = b[k]; add(m, 'g', 'gc', q.g, q.gc); if (!w) { add(m, key, cnt, q.d, q.c); continue; }
      for (let i = 0, from = 0, was; i <= q.c; i++) { const now = i < q.c && small(m, q.d, i * FL); if (i && (i === q.c || now !== was)) { add(was ? w : m, key, cnt, q.d.subarray(from * FL, i * FL), i - from); from = i; } was = now; }
    }
  }
  /* a lamp that lights what is around it, for one frame, or for good inside bake(). Place as many as you like: the nearest few count, and they fade in and out */
  let lamps = []; function light(x, y, z, col, reach = 9, power = 1) { if (!ok) return; const c = typeof col === 'string' ? hexRGB(col) : col; (rec ? rec.lamps : lamps).push([x, y, z, reach, c[0] * c[0] * power, c[1] * c[1] * power, c[2] * c[2] * power]); }
  function shine(u) {
    const n = Q.lamps, a = cam.at, e = cam.eye, near = []; for (const l of lamps) { const d = Math.min(Math.hypot(l[0] - a[0], l[2] - a[2]), Math.hypot(l[0] - e[0], l[2] - e[2]) + 4); if (d < 46) near.push([d, l]); } near.sort((p, q) => p[0] - q[0]); lamps = [];
    const edge = Math.min(46, near[n] ? near[n][0] : 46), m = Math.min(n, near.length), P = new Float32Array(n * 4), C = new Float32Array(n * 3); for (let i = 0; i < m; i++) { const [d, l] = near[i], k = clamp((edge - d) / 6, 0, 1); P.set(l.slice(0, 4), i * 4); C.set([l[4] * k, l[5] * k, l[6] * k], i * 3); }
    gl.uniform1i(u.nl_, m); gl.uniform4fv(u['lps[0]'], P); gl.uniform3fv(u['lcs[0]'], C);
  }
  /* small or far parts get a simpler shape: the eye cannot tell, and there are many of them */
  const small = (w, m, i = 0) => { const e = cam.eye, x = m[i + 12] - e[0], y = m[i + 13] - e[1], z = m[i + 14] - e[2], q = Math.max(m[i] * m[i] + m[i + 1] * m[i + 1] + m[i + 2] * m[i + 2], m[i + 4] * m[i + 4] + m[i + 5] * m[i + 5] + m[i + 6] * m[i + 6], m[i + 8] * m[i + 8] + m[i + 9] * m[i + 9] + m[i + 10] * m[i + 10]) * w.size * w.size, d = x * x + y * y + z * z; seen = q * 360000 > d; tiny = q < .1; return coarse || q * Q.detail * Q.detail < d; };
  let coarse = false; /* true: the simpler shapes at any distance, for people at the back of a crowd */
  let tiny = false; /* under about 30 cm: too small for its own shadow, except on a table seen up close */
  let seen = true; /* false when the part last asked about is under about a pixel */
  function draw(name, mat, col, emis = 0) {
    if (!ok) return; let off = false; if (!rec) { const s = small(meshes[name], mat); if (!seen) return; if (s && meshes[name + '-']) name += '-'; off = far || cam.sh && (tiny && !table || Math.max(Math.abs(mat[12] - cam.sh[0]), Math.abs(mat[14] - cam.sh[1])) > 30 + meshes[name].size); }
    const c = typeof col === 'string' ? hexRGB(col) : col; put(into(name), off ? 'f' : 'd', off ? 'fc' : 'c', mat, c[0], c[1], c[2], emis);
  }
  function glow(name, mat, col, a = .5) { if (!ok) return; const c = typeof col === 'string' ? hexRGB(col) : col; put(into(name), 'g', 'gc', mat, c[0], c[1], c[2], a); }
  let table = false;
  function setCam() {
    const D = Math.hypot(cam.eye[0] - cam.at[0], cam.eye[1] - cam.at[1], cam.eye[2] - cam.at[2]), asp = W / H;
    table = D < 6.2; const free = 1 - Math.abs(cam.ox);
    const f = Math.min(1.9, Math.max(cam.base, 2 * Math.atan(cam.need / D / asp / free)));
    fov = f; cam.tan = Math.tan(f / 2) * asp * free; vp = Mat.mul(Mat.persp(f, asp, .3, cam.range || 160, cam.ox, cam.oy), Mat.look(cam.eye, cam.at));
  }
  function project(x, y, z) {
    if (!vp) return [0, 0, 1];
    const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w * .5 + .5) * W, (.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w * .5) * H, w];
  }
  /* where the copies stand is sent once a frame: first those with a shadow (d), then the rest (f) */
  function send() {
    for (const k in meshes) { const m = meshes[k], n = m.c * FL, f = m.fc * FL; if (!n && !f) continue; gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); if (!f) gl.bufferData(gl.ARRAY_BUFFER, m.d.subarray(0, n), gl.DYNAMIC_DRAW); else if (!n) gl.bufferData(gl.ARRAY_BUFFER, m.f.subarray(0, f), gl.DYNAMIC_DRAW); else { const all = both.length < n + f ? both = new Float32Array((n + f) * 2) : both; all.set(m.d.subarray(0, n)); all.set(m.f.subarray(0, f), n); gl.bufferData(gl.ARRAY_BUFFER, all.subarray(0, n + f), gl.DYNAMIC_DRAW); } }
  }
  let both = new Float32Array(FL * 64);
  function shadows() {
    for (const k in meshes) {
      const m = meshes[k], w = meshes[k + '-']; if (!m.c) continue; if (w && m.lv !== w.vb) { m.lv = w.vb; m.lvao = gl.createVertexArray(); gl.bindVertexArray(m.lvao); wire(w.vb, m.ib); } /* the simpler shape at the same places */
      gl.bindVertexArray(w ? m.lvao : m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, (w || m).n, m.c);
    }
  }
  function pass(u) { let mat = -1; for (const k in meshes) { const m = meshes[k], n = m.c + m.fc; if (!n) continue; if (m.mat !== mat) gl.uniform1i(u.mat, mat = m.mat); gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, n); } }
  function glows(u) { let mat = -1; for (const k in meshes) { const m = meshes[k]; if (!m.gc) continue; if (m.mat !== mat) gl.uniform1i(u.mat, mat = m.mat); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); gl.bufferData(gl.ARRAY_BUFFER, m.g.subarray(0, m.gc * FL), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, m.gc); } }
  /* a step towards a goal that takes equally long at any frame rate. k is the share per frame at 60 a second */
  let beat = 1 / 60, lastT = 0; const ease = k => 1 - Math.pow(1 - k, beat * 60);
  function flush(t, to = null) {
    if (!ok) return; { const w = performance.now(), d = (w - lastT) / 1000; if (d > .001) { beat = clamp(d, .001, .1); lastT = w; } }
    const l = cam.sun || [.42, .8, .44], n = Math.hypot(...l), L = l.map(v => v / n), top = hexRGB(cam.top), bot = hexRGB(cam.bot), sky = cam.sky;
    let R = cam.sh ? 21 : 17, fz = cam.sh ? cam.sh[1] : Math.abs(cam.at[2]) > 5 ? cam.at[2] : 0, fx = cam.sh ? cam.sh[0] : 0; /* shadows follow a camera that travels, as in Breakthrough */
    { const d = Math.hypot(...cam.eye.map((v, i) => v - cam.at[i])); if (cam.sh && d < 5) { R = Math.max(6, d * 3.4); fx = cam.at[0]; fz = cam.at[2]; } } /* at a table: a smaller, sharper map */
    /* move the shadow map in whole texels, or its edges crawl while walking */
    { const q = Math.hypot(L[0], L[2]) || 1, a = [L[2] / q, -L[0] / q], b = [L[0] / q, L[2] / q], s = 2 * R / Q.sh, u = Math.round((fx * a[0] + fz * a[1]) / s) * s, v = Math.round((fx * b[0] + fz * b[1]) * L[1] / s) * s / (L[1] || 1); fx = a[0] * u + b[0] * v; fz = a[1] * u + b[1] * v; }
    const LVP = Mat.mul(Mat.ortho(R, 1, 78), Mat.look([L[0] * 39 + fx, L[1] * 39, L[2] * 39 + fz], [fx, 0, fz]));
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); send();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shFbo); gl.viewport(0, 0, Q.sh, Q.sh); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(progShadow.p); gl.uniformMatrix4fv(progShadow.u.VP, false, LVP); gl.uniform1f(progShadow.u.tm, t); shadows(); for (const l of layers) l.shadow(LVP);
    const pw = to ? to.w : canvas.width, ph = to ? to.h : canvas.height, shiny = !to && Q.bloom && pw > 1 && ph > 1; if (shiny && (!post || post.w !== pw || post.h !== ph)) makePost(pw, ph);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : shiny ? post.ms : null); gl.viewport(0, 0, pw, ph); if (to) { /* what is drawn leaves a hole in the alpha, which snap() turns round */ gl.clearColor(0, 0, 0, 1); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ZERO, gl.ZERO, gl.ZERO); } gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    const paint = u => { gl.uniform3fv(u.top, top); gl.uniform3fv(u.bot, bot); gl.uniform3fv(u.L, L); gl.uniform1f(u.world, sky ? 1 : 0); gl.uniform1f(u.t, t); if (sky) for (const k of ['zen', 'hor', 'glow']) gl.uniform3fv(u[k], sky[k]); gl.uniform1f(u.dim, cam.dim); };
    gl.useProgram(progMain.p); let u = progMain.u; paint(u); shine(u);
    gl.uniformMatrix4fv(u.VP, false, vp); gl.uniformMatrix4fv(u.LVP, false, LVP); gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.from, cam.eye); gl.uniform4fv(u.clear, cam.clear ? [...cam.clear, 1] : [0, 0, 0, 0]); gl.uniform1f(u.tm, t); gl.uniform3fv(u.Ln, L); gl.uniform1f(u.skin, 3.2 * R / Q.sh);
    gl.uniform3fv(u.sun, (sky ? sky.light : [.72, .676, .615]).map(v => v * v * 2.7)); gl.uniform1f(u.amb, sky ? sky.amb * sky.amb : 1); gl.uniform1f(u.night, sky ? sky.night : 1);
    gl.uniform2fv(u.fog, cam.fog || [34, 95]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.uniform1i(u.sh, 0);
    pass(u); for (const l of layers) l.main({ vp, LVP, eye: cam.eye, L, dim: cam.dim, shTex });
    if (to) { gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); wipe(); return; }
    gl.disable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL); gl.useProgram(progSky.p); u = progSky.u; paint(u);
    if (sky) { const V = Mat.look(cam.eye, cam.at), ty = Math.tan(fov / 2); gl.uniform3f(u.cr, V[0], V[4], V[8]); gl.uniform3f(u.cu, V[1], V[5], V[9]); gl.uniform3f(u.cf, -V[2], -V[6], -V[10]); gl.uniform2f(u.off, cam.ox, cam.oy); gl.uniform2f(u.tn, ty * W / H, ty); gl.uniform1f(u.stars, sky.stars || 0); }
    gl.uniform1f(u.asp, W / H); gl.uniform1f(u.rays, cam.rays);
    gl.bindVertexArray(meshes.box.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.useProgram(progGlow.p); gl.uniformMatrix4fv(progGlow.u.VP, false, vp); gl.uniform3fv(progGlow.u.eye, cam.eye); gl.uniform1f(progGlow.u.tm, t); glows(progGlow.u);
    for (const l of layers) if (l.after) l.after({ vp, eye: cam.eye, dim: cam.dim, fog: cam.fog || [34, 95] }); /* see-through things, such as smoke */
    gl.depthMask(true); gl.disable(gl.BLEND); if (shiny) bloom();
    wipe();
  }
  function wipe() { for (const k in meshes) meshes[k].c = meshes[k].gc = meshes[k].fc = 0; cloths = 0; for (const l of layers) l.clear(); }
  /* a picture of what f draws, w by h, with nothing behind it, on a canvas. Never call it while a frame is being drawn: use a timeout. view: { eye, at, base (how wide) } */
  function snap(w, h, view, f) {
    if (!ok || gl.isContextLost()) return null; const old = { ...cam }, W0 = W, H0 = H, K = 2, pw = w * K, ph = h * K, fb = gl.createFramebuffer(), rb = [gl.RGBA8, gl.DEPTH_COMPONENT24].map((k, i) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, k, pw, ph); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r); return r; }), px = new Uint8ClampedArray(pw * ph * 4);
    try {
      lamps = []; W = w; H = h; Object.assign(cam, { need: 0, base: .5, ox: 0, oy: 0, top: '#c8d4e0', bot: '#6a7078', rays: 0, dim: 1, sky: null, sun: [.5, .8, .6], sh: null, fog: [900, 999], ...view }); setCam(); f(); flush(0, { f: fb, w: pw, h: ph }); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readPixels(0, 0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px.buffer));
    } finally { gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null); gl.deleteFramebuffer(fb); for (const r of rb) gl.deleteRenderbuffer(r); wipe(); W = W0; H = H0; for (const k in cam) if (!(k in old)) delete cam[k]; Object.assign(cam, old); setCam(); }
    for (let i = 3; i < px.length; i += 4) px[i] = 255 - px[i];
    const big = document.createElement('canvas'); big.width = pw; big.height = ph; big.getContext('2d').putImageData(new ImageData(px, pw, ph), 0, 0); const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.translate(0, h); x.scale(1, -1); x.drawImage(big, 0, 0, w, h); return o;
  }
  return { layer(l) { layers.push(l); if (ok) l.setup(gl, prog); }, mesh, cloth, loft, get ok() { return ok; }, init, resize, draw, glow, bake, fuse, plain, batch, snap, get far() { return far; }, set far(v) { far = v; }, flush, setCam, project, light, ease, setQuality, shift, get crowd() { return Q.crowd; }, get coarse() { return coarse; }, set coarse(v) { coarse = v; }, get quality() { return level; }, get qualityPick() { return pick; }, cam, get w() { return W; }, get h() { return H; } };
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

/* ---------- confetti ---------- */
const Bits = {
  l: [], burst(x, y, z, n, cols, p = 7) { for (let i = 0; i < n && this.l.length < 260; i++) { const a = Math.random() * TAU, r = Math.random() * p * .6; this.l.push({ x, y, z, vx: Math.cos(a) * r, vy: p * (.5 + Math.random() * .8), vz: Math.sin(a) * r, c: cols[i % cols.length], r: Math.random() * 6, t: 0, s: .1 + Math.random() * .13 }); } },
  step(dt) { this.l = this.l.filter(b => { b.t += dt; b.vy -= 13 * dt; b.vx *= 1 - dt; b.vz *= 1 - dt; b.x += b.vx * dt; b.y += Math.max(b.vy, -3.5) * dt; b.z += b.vz * dt; b.r += dt * 6; return b.t < 3.4 && b.y > -8; }); },
  draw() { for (const b of this.l) Gfx.draw('box', T(b.x, b.y, b.z, b.s * 1.5, b.s, .03, b.r, b.r * 1.3), b.c, .4); }
};
