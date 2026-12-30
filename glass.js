'use strict'
/* Mana glass: one set of glass bars, drawn live with WebGL 2.
   Each [data-glass] box on the page is a place for them. The bars spell MANA,
   then rebuild themselves into the logo named by the next box as you scroll.
   No library. Without WebGL the page shows still pictures instead. */
{
const canvas = document.getElementById('glass')
const slots = [...document.querySelectorAll('[data-glass]')]
// The download scene. site.js sets these; the bars follow.
const job = window.manaJob = { el: null, on: false, got: 0, full: false }
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
const calm = matchMedia('(prefers-reduced-motion:reduce)')
if (gl) start()

function start() {
/* ---------- shapes ---------- */
const BASE = 11, N = 46 // 11 bars make every logo; the rest only come out for the ring
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
const mix = (a, b, t) => a + (b - a) * t
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = t => t * t * (3 - 2 * t)
const seed = i => { const s = Math.sin(i * 127.1 + 3) * 43758.5; return s - Math.floor(s) }
const ramp = (stops, u) => { u = clamp(u) * (stops.length - 1); const i = Math.min(stops.length - 2, u | 0); return mix3(hex(stops[i]), hex(stops[i + 1]), u - i) }
const bar = (x1, y1, x2, y2, w, z, c0, c1) => ({ a: [x1, y1, z], b: [x2, y2, z], w, c0, c1, t: 0 })

const BACK = ['#35f2b4', '#14d2e8', '#2fb4ff', '#4aa8ff'], FRONT = ['#12c4ea', '#1a8dff', '#1450ff', '#2358ff'], TOP = ['#1aa0ff', '#1450ff', '#1e46ff', '#1238f0']
function word(two) {
  const t = 2.55, b = -2.75, out = [], put = (x1, y1, x2, y2, z, dy, W, x0) => {
    const pal = [BACK, FRONT, TOP][z]
    out.push(bar(x1 - x0, y1 + dy, x2 - x0, y2 + dy, 2.2, z * .7, ramp(pal, x1 / W), ramp(pal, x2 / W)))
  }
  const M = (x, ...r) => { put(x, b, x + 1.38, t, 0, ...r); put(x + 4.62, t, x + 6, b, 0, ...r); put(x + 1.38, t, x + 3, -1.45, 1, ...r); put(x + 4.62, t, x + 3, -1.45, 2, ...r) }
  const A = (x, ...r) => { put(x, b, x + 2.05, t, 0, ...r); put(x + 2.05, t, x + 4.1, b, 1, ...r) }
  const E = (x, ...r) => { put(x, b, x, t, 0, ...r); put(x + 3.7, b, x + 3.7, t, 1, ...r); put(x, t, x + 3.7, b, 2, ...r) }
  if (two) { M(0, 4.25, 13, 6.4); A(8.75, 4.25, 13, 6.4); E(1, -4.25, 13, 6.4); A(7.65, -4.25, 13, 6.4) }
  else { const W = 26.6; M(0, 0, W, W / 2); A(8.75, 0, W, W / 2); E(15.8, 0, W, W / 2); A(22.45, 0, W, W / 2) }
  return out
}
const orb = (x, y, z, w, c0, c1) => bar(x - w * .02, y, x + w * .02, y, w, z, c0, c1)
const C = Object.fromEntries(Object.entries({ aqua: '#2ff0ff', sky: '#0a9dff', blue: '#0b46ff', azure: '#2f8dff', sun: '#ffc24a', orange: '#ff8a3d', red: '#ff4a38', coral: '#ff8248', ember: '#ff5a2a', pink: '#ff7ad0', rose: '#ff4d8d', crimson: '#e8206b', flame: '#ff4a72', peach: '#ff8a5c', lime: '#c8ff4a', green: '#4fe08a', jade: '#06b48c', mint: '#21d6a4', lemon: '#f4ff8a', leaf: '#b9ea2c', acid: '#d8ff52', grass: '#46cf52', fresh: '#6fe86a', deep: '#16a765', hollow: '#16245c', gold: '#ffdc73', yolk: '#ffb524', apricot: '#ffad66', tang: '#ff7a2c', sea: '#3fe3d0', teal: '#0aa596' }).map(([k, v]) => [k, hex(v)]))
const ring = (n, T, rx, ry, c0, c1, speed = .35) => Array.from({ length: n }, (_, i) => {
  const a = i / n * 6.283 + T * speed, w = .34 + .4 * ((i * 7) % 5) / 5
  return orb(Math.cos(a) * rx, Math.sin(a) * ry, Math.sin(a + 1) * 2.4, w, c0, c1)
})
/* size: how much room the shape needs, in its own units */
const SHAPES = {
  word: { size: [28.8, 7.6], make: () => word(false) },
  word2: { size: [15, 16.2], make: () => word(true) },
  share: { size: [10.5, 9.6], make: T => {
    const s = Math.sin(T * 1.1) * .42, u = [.645, .764]
    return [bar(-2.6 + u[0] * s, -1.75 + u[1] * s, .95 + u[0] * s, 2.45 + u[1] * s, 2.75, 0, C.aqua, C.sky), bar(2.6 - u[0] * s, 1.75 - u[1] * s, -.95 - u[0] * s, -2.45 - u[1] * s, 2.75, 1, C.blue, C.azure), ...ring(9, T, 4.7, 4.2, C.aqua, C.azure)]
  } },
  // 32 bars, one for each part of a real transfer. Pieces fly in from far away and fill them.
  transfer: { size: [14.4, 13.4], make: T => {
    const n = 32, turn = (T % 12.5), f = turn < 8.5 ? turn / 8.5 : turn < 11 ? 1 : 1 - ease(clamp((turn - 11) / 1.3)), at = f * n, o = [], busy = clamp(turn * 2) * clamp((8.7 - turn) * 2)
    filled = f
    const angle = i => Math.PI / 2 - (i + .5) / n * 6.2832, cheer = turn > 8.5 && turn < 11 ? turn - 8.5 : -9
    for (let i = 0; i < n; i++) {
      const a = angle(i), x = Math.cos(a), y = Math.sin(a), behind = at - i, now = busy && behind > 0 && behind < 1, u = .5 - .5 * Math.cos((i + .5) / n * 6.2832)
      const wave = Math.exp(-Math.pow((cheer * 26 - i) / 3, 2)), z = (now ? .9 : behind >= 1 ? .9 * Math.exp(-(behind - 1) * 1.3) * busy : 0) + Math.sin(T * 1.7 - i * .39) * .13 + wave * 1.7
      const r0 = 4.42 - (now ? .1 : 0), r1 = 5.9 + (now ? .32 : 0) + wave * .5, k = .12 + .88 * clamp(behind)
      o.push(bar(x * r0, y * r0, x * r1, y * r1, .76 + (now ? .1 : 0), z, mix3(C.hollow, mix3(C.aqua, C.blue, u), k), mix3(C.hollow, mix3(C.sky, C.azure, u), k)))
    }
    const home = angle(Math.min(n - 1, Math.floor(at)))
    const spot = p => { const q = ease(p), r = mix(12.5, 5.2, Math.pow(q, .7)), a = home + (1 - q) * 3.4; return [Math.cos(a) * r * mix(1.5, 1, q), Math.sin(a) * mix(5, r, q), mix(-22, .6, Math.pow(p, .8))] }
    for (let i = 0; o.length < N; i++) {
      const p = (T * .34 + (i + .75 * seed(i + 5)) / (N - n)) % 1, room = Math.sin(p * Math.PI) * 1.4, jx = (seed(i + 31) - .5) * room, jy = (seed(i + 47) - .5) * room
      const s = spot(p), e = spot(Math.min(1, p + .02)), v = s.map((c, m) => e[m] - c), L = Math.hypot(...v) || 1, h = .25 + .4 * seed(i + 71), w = (.6 + .7 * seed(i + 60)) * Math.min(1, p * 4, (1 - p) * 7) * busy + .001
      const b = bar(0, 0, 0, 0, w, 0, C.aqua, C.azure); b.a = [s[0] + jx - v[0] / L * h, s[1] + jy - v[1] / L * h, s[2] - v[2] / L * h]; b.b = [s[0] + jx + v[0] / L * h, s[1] + jy + v[1] / L * h, s[2] + v[2] / L * h]
      o.push(b)
    }
    return o
  } },
  mic: { size: [10.5, 9.6], make: T => {
    // The three bars rise and fall like the sound itself.
    const hop = (k, s) => .72 + .28 * Math.sin(T * s + k) * Math.sin(T * s * .61 + k * 2.3)
    const up = (x, h, z, c0, c1) => bar(x, h, x, -h, 2.3, z, c0, c1)
    return [up(-3.05, 1.5 * hop(0, 3.1), 0, C.lemon, C.leaf), up(0, 3.1 * hop(1.4, 2.6), .4, C.acid, C.grass), up(3.05, 2.2 * hop(3, 3.4), .8, C.fresh, C.deep), ...ring(8, T, 5.1, 4.4, C.lemon, C.fresh, .3)]
  } },
  // Pieces spiral down and the logo grows as the file arrives. At the end they burst into a ring.
  download: { size: [13, 13.4], make: T => {
    const g = 1 - Math.pow(1 - jobSeen, 1.6), f = ease(clamp(jobEnd / .9)), pop = 1 + Math.sin(clamp(jobEnd / .55) * Math.PI) * .16, app = job.app, [from, to] = { mic: [C.lemon, C.fresh], slides: [C.gold, C.sea] }[app] || [C.aqua, C.azure]
    const grow = (x1, y1, x2, y2, w, z, c0, c1) => { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, l = Math.hypot(x2 - x1, y2 - y1), u = [(x2 - x1) / l, (y2 - y1) / l], L = l / 2 * Math.max(.02, g) * pop; return bar(mx * g - u[0] * L, my * g - u[1] * L, mx * g + u[0] * L, my * g + u[1] * L, w * (.34 + .66 * g) * pop, z, c0, c1) }
    const o = app === 'slides' ? [grow(-2.1, 2.55, 1.2, 2.55, 2.2, 0, C.gold, C.yolk), grow(-2.75, 0, 2.75, 0, 2.2, .5, C.apricot, C.tang), grow(-1.4, -2.55, 1.9, -2.55, 2.2, 1, C.sea, C.teal)] : app === 'mic' ? [grow(-3.05, 1.15, -3.05, -1.15, 2.3, 0, C.lemon, C.leaf), grow(0, 3, 0, -3, 2.3, .4, C.acid, C.grass), grow(3.05, 1.9, 3.05, -1.9, 2.3, .8, C.fresh, C.deep)]
      : [grow(-2.6, -1.75, .95, 2.45, 2.75, 0, C.aqua, C.sky), grow(2.6, 1.75, -.95, -2.45, 2.75, 1, C.blue, C.azure)]
    const n = BASE - o.length, home = ring(n, T, 5.2, 4.7, from, to, .5)
    for (let i = 0; i < n; i++) {
      const at = v => { const a = i * 2.4 + v * 8, R = 5.4 * Math.pow(1 - v, .8); return [Math.cos(a) * R, mix(7.4, .2, Math.pow(v, 1.5)), Math.sin(a) * R] }
      const v = (T * .62 + i / n) % 1, h = home[i], w = .95 * Math.min(1, v * 7, (1 - v) * 3.2) + .01, far = 1 + Math.sin(f * Math.PI) * .7
      const p = bar(0, 0, 0, 0, mix(w, h.w * 1.25, f), 0, from, to)
      p.a = mix3(at(v), h.a.map(m => m * far), f); p.b = mix3(at(Math.min(1, v + .045)), h.b.map(m => m * far), f)
      o.push(p)
    }
    return o
  } },
  slides: { size: [10.5, 9.6], make: T => {
    // every few seconds the lines turn over, one after another: the next slide
    const turn = k => { const p = (T / 4.6 - k * .035) % 1; return ease(clamp((p - .72) / .2)) * Math.PI }
    const o = [bar(-2.1, 2.55, 1.2, 2.55, 2.2, 0, C.gold, C.yolk), bar(-2.75, 0, 2.75, 0, 2.2, .5, C.apricot, C.tang), bar(-1.4, -2.55, 1.9, -2.55, 2.2, 1, C.sea, C.teal)]
    o.forEach((b, k) => { b.t = turn(k); const d = Math.sin(turn(k)) * .8; b.a[2] += d; b.b[2] += d })
    return [...o, ...ring(8, T, 5, 4.3, C.gold, C.sea, -.3)]
  } },
  stream: { size: [10.5, 9.6], make: T => {
    const P = [[-1.9, 2.75], [2.75, 0], [-1.9, -2.75]], o = [bar(-1.9, 2.75, -1.9, -2.75, 2.25, 0, C.pink, C.rose), bar(-1.9, 2.75, 2.75, 0, 2.25, .85, C.crimson, C.flame), bar(2.75, 0, -1.9, -2.75, 2.25, 1.7, C.peach, C.rose)]
    for (let i = 0; i < 8; i++) { // sparks run round the play sign
      const u = (T * .22 + i / 8) % 1 * 3, k = u | 0, f = u - k, A = P[k], B = P[(k + 1) % 3], s = 1.62
      o.push(orb(mix(A[0], B[0], f) * s - .1, mix(A[1], B[1], f) * s, .8, .3 + .3 * (i % 3) / 2, C.peach, C.pink))
    }
    return o
  } },
  notes: { size: [10.5, 9.6], make: T => {
    const p = (T * .2) % 1, x = Math.sin(p * 6.283) * .75, y = Math.abs(Math.sin(p * 25)) * .22
    const o = [bar(-2.7, -2.6, 2.7, -2.6, 2.4, 0, C.jade, C.mint), bar(-1.5 + x, -1.75 + y, 1.6 + x * .7, 2.7 + y, 2.55, 1, C.lime, C.green)]
    return [...o, ...ring(9, T, 4.9, 4.3, C.lime, C.mint, .28)]
  } }
}
// A shape with fewer bars hides the others inside its own, so they burst out of it.
const nth = (P, k) => { if (P[k]) return P[k]; const o = P[k % P.length], m = [0, 1, 2].map(c => (o.a[c] + o.b[c]) / 2); return { a: m, b: [m[0], m[1] + .01, m[2]], w: .001, c0: o.c0, c1: o.c1, t: 0 } }
let filled = 0
const live = document.querySelector('.live b')
let jobSeen = 0, jobEnd = 0, jobMix = 0
const kind = s => { const k = s.dataset.glass; return innerWidth < 700 && SHAPES[k + 2] && s.dataset.stack !== 'no' ? k + 2 : k }

/* ---------- WebGL ---------- */
const HEAD = '#version 300 es\nprecision highp float;\n'
const COMMON = `uniform mat3 uF,uR;uniform vec3 uO,uC;uniform vec4 uS;uniform vec3 uV;uniform float uD;
vec4 place(vec3 p){vec3 q=uR*(uO+uF*p)*uS.w+uC;float w=uD-q.z;return vec4(q.xy*2./uV.xy*uD,(-q.z*.2)*w/uD,w);}`
const VS = HEAD + `layout(location=0) in vec4 aP;out vec3 vN,vW;out float vT;${COMMON}
void main(){float e=.78,c=pow(max(aP.z,0.),e),s=sign(aP.w)*pow(abs(aP.w),e),H=uS.z;
vec2 d=aP.xy;float side=d.x>=0.?1.:-1.;if(abs(d.x)<.0001)side=d.x>0.?1.:-1.;
vec3 p=vec3(d*uS.y*c,H*s);p.x+=side*uS.x;
vec3 n=vec3(d*pow(c,1.56)/uS.y,sign(s)*pow(abs(s),1.56)/H);vN=normalize(uR*(uF*n));
vT=clamp((p.x+uS.x+uS.y)/(2.*(uS.x+uS.y)),0.,1.);gl_Position=place(p);vW=(uR*(uO+uF*p)*uS.w+uC);}`
const FS = HEAD + `in vec3 vN,vW;in float vT;out vec4 o;uniform sampler2D uB;uniform vec3 c0,c1,uV;uniform float uK,uD,uU;
float win(vec3 r,vec3 d,vec3 u,vec2 h,float f){float k=dot(r,d);if(k<=0.)return 0.;vec3 v=cross(d,u);vec2 q=abs(vec2(dot(r,u),dot(r,v))/k)-h;return (1.-smoothstep(-f,f,q.x))*(1.-smoothstep(-f,f,q.y));}
void main(){vec3 N=normalize(vN),V=normalize(vec3(0.,0.,uD)-vW);float nv=clamp(dot(N,V),0.,1.),e=1.-nv;
vec2 uv=gl_FragCoord.xy/(uV.xy*uV.z),off=-N.xy*(.35+e*1.4)*uU/uV.xy;
vec3 bg=vec3(texture(uB,uv+off*.92).r,texture(uB,uv+off).g,texture(uB,uv+off*1.1).b);
vec3 col=mix(c0,c1,smoothstep(0.,1.,vT));
vec3 deep=col*mix(col,vec3(1.),.62);
float low=clamp(dot(N,normalize(vec3(.35,-.8,.35))),0.,1.),top=clamp(dot(N,normalize(vec3(-.4,.85,.4))),0.,1.);
vec3 light=bg*mix(col,deep,.35*e)*1.02+col*.10;
vec3 night=col*.86+bg*col*.7;
vec3 c=mix(light,night,uK);
c=mix(c,c*c*1.02,(1.-low)*.20*(1.-uK*.5));
c+=(vec3(1.)-c)*(low*low*.30+pow(e,3.)*.34);
c*=1.-.10*top*(1.-e);
vec3 R=reflect(-V,N);
float s=win(R,normalize(vec3(-.52,.66,.54)),normalize(vec3(.76,.62,-.03)),vec2(.024,.25),.016)*.9
+win(R,normalize(vec3(.80,-.10,.58)),normalize(vec3(.05,.99,.1)),vec2(.10,.08),.014)*.8
+win(R,normalize(vec3(-.05,-.86,.50)),normalize(vec3(1.,0.,0.)),vec2(.5,.035),.03)*.35
+win(R,normalize(vec3(-.35,.80,.48)),normalize(vec3(1.,.2,0.)),vec2(.7,.30),.35)*.16;
c=mix(c,vec3(1.),clamp(s,0.,1.));o=vec4(clamp(c,0.,1.),1.);}`
const SVS = HEAD + `layout(location=0) in vec2 aQ;out vec2 vQ;${COMMON}
void main(){float m=uS.y*2.6;vec3 p=vec3(sign(aQ.x)*(uS.x+m),aQ.y*m,0.);vQ=p.xy;vec4 q=place(p);q.xy+=vec2(.35,-1.35)*uS.y*uS.w*2./uV.xy*q.w;gl_Position=q;}`
const SFS = HEAD + `in vec2 vQ;out vec4 o;uniform vec4 uS;uniform vec3 c0,c1;uniform float uK,uA;
void main(){float d=length(vec2(max(abs(vQ.x)-uS.x,0.),vQ.y))/uS.y;float a=exp(-d*d*1.15)*uA;vec3 col=mix(c0,c1,clamp(vQ.x/(2.*uS.x+.001)+.5,0.,1.));
vec3 s=mix(vec3(.72,.77,.84),col,.55);o=uK<.5?vec4(mix(vec3(1.),s,a*.55),1.):vec4(col*a*.16,1.);}`
function program(v, f) {
  const p = gl.createProgram()
  for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(p, s)
  }
  gl.linkProgram(p)
  const u = {}
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name) }
  return { p, u }
}
const glass = program(VS, FS), shade = program(SVS, SFS)
// The bar: points round a long pill, times a rounded side profile.
const TH = 24, PH = 26, pts = [], idx = []
const around = []
for (const s of [1, -1]) for (let i = 0; i <= TH; i++) { const a = (s > 0 ? -90 : 90) + 180 * i / TH, r = a * Math.PI / 180; let x = Math.cos(r); if (i === 0 || i === TH) x = s * .0002; around.push([x, Math.sin(r)]) }
for (let j = 0; j <= PH; j++) { const f = -Math.PI / 2 + Math.PI * j / PH; for (const [x, y] of around) pts.push(x, y, Math.cos(f), Math.sin(f)) }
const RW = around.length
for (let j = 0; j < PH; j++) for (let i = 0; i < RW; i++) { const a = j * RW + i, b = j * RW + (i + 1) % RW; idx.push(a, b, a + RW, b, b + RW, a + RW) }
const vao = (data, size, index) => {
  const v = gl.createVertexArray(); gl.bindVertexArray(v)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0)
  if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW) }
  return v
}
const barV = vao(pts, 4, idx), quadV = vao([-1, -1, 1, -1, -1, 1, 1, 1], 2)
const back = gl.createTexture()
gl.bindTexture(gl.TEXTURE_2D, back)
for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)

/* ---------- moving ---------- */
let W = 0, H = 0, dpr = 1, top = matchMedia('(pointer:coarse)').matches ? 1.6 : 1.5, slow = 0
const ptr = { x: 0, y: 0, tx: 0, ty: 0, px: -1e4, py: -1e4 }, spin = { a: 0, v: 0, drag: null }
const push = Array.from({ length: N }, () => [0, 0, 0])
function resize() {
  W = innerWidth; H = innerHeight
  // On phones the bar at the top slides away; keep one size so nothing jumps.
  if (matchMedia('(pointer:coarse)').matches) H = Math.max(H, resize.h && resize.w === W ? resize.h : H)
  resize.w = W; resize.h = H
  dpr = Math.min(devicePixelRatio || 1, top)
  const w = Math.round(W * dpr), h = Math.round(H * dpr)
  canvas.style.height = H + 'px'
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.bindTexture(gl.TEXTURE_2D, back); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, w, h, 0, gl.RGB, gl.UNSIGNED_BYTE, null) }
  gl.viewport(0, 0, w, h)
}
addEventListener('resize', resize); resize()
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { ptr.tx = e.clientX / W * 2 - 1; ptr.ty = e.clientY / H * 2 - 1; ptr.px = e.clientX; ptr.py = e.clientY }
  if (spin.drag !== null) { spin.v = (e.clientX - spin.drag) * .009; spin.a += spin.v; spin.drag = e.clientX }
})
slots.forEach(s => s.addEventListener('pointerdown', e => { spin.drag = e.clientX }))
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { spin.drag = null })

// Colours of the ground come from the page's own CSS.
const probe = document.createElement('i'); probe.hidden = true; document.body.append(probe)
const readCol = v => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(n => n / 255) }
let ground = null, dark = 0, nightNow = null, want = null
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { want = null })
function look(night, gone) {
  if (night !== nightNow) { nightNow = night; want = null; document.documentElement.toggleAttribute('data-night', night) }
  want ??= readCol(night ? '--night' : '--day')
  const k = calm.matches || !ground ? 1 : 1 - Math.exp(-gone * 7)
  ground = ground ? mix3(ground, want, k) : [...want]
  const lum = ground[0] * .3 + ground[1] * .6 + ground[2] * .1
  dark = clamp((.7 - lum) / .4)
}

const mul = (a, b) => { const o = new Float32Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o }
const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c] }
const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c] }

const born = performance.now()
let last = 0, blank = false
function frame(now) {
  requestAnimationFrame(frame)
  if (document.hidden) return
  const real = last ? (now - last) / 1000 : .016, dt = Math.min(.05, real); last = now
  const still = calm.matches, T = still ? .9 : now / 1000
  // Slow device? Use fewer pixels.
  slow = slow * .96 + (dt > .042 ? .04 : 0)
  if (slow > .6 && top > 1 && now - born > 4000) { top = Math.max(1, top - .35); slow = 0; resize() }

  const R = slots.map(s => { const r = s.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } })
  const mid = innerHeight / 2
  let i = 0
  while (i < R.length - 1 && R[i + 1].y < mid) i++
  const j = Math.min(R.length - 1, i + 1), gap = R[j].y - R[i].y
  let t = gap > 0 ? clamp((mid - R[i].y) / gap) : 0
  if (gap > innerHeight * 1.45) t = t < .5 ? 0 : 1 // far apart: change shape out of sight
  else t = clamp((t - .27) / .46)
  if (still) t = t < .5 ? 0 : 1
  const A = R[i], B = R[j], SA = SHAPES[kind(slots[i])], SB = SHAPES[kind(slots[j])], et = ease(t)
  // The download scene takes the bars from wherever they are, and gives them back.
  jobMix = still ? +job.on : clamp(jobMix + (job.on ? dt : -dt) / .95)
  if (job.on) {
    jobSeen += Math.min(job.got - jobSeen, dt * .55) // never faster than the eye can follow
    if (job.full && jobSeen > .995) { jobSeen = 1; if (!jobEnd && !still) spin.v = .5; jobEnd += still ? 9 : dt }
  } else if (!jobMix) jobSeen = jobEnd = 0
  job.seen = jobSeen
  const jm = ease(jobMix), J = jobMix && job.el ? job.el.getBoundingClientRect() : null
  look(job.on || slots[et < .5 ? i : j].hasAttribute('data-night'), real)
  const fit = (r, s) => Math.min(r.w / s.size[0], r.h / s.size[1])
  let scale = mix(fit(A, SA), fit(B, SB), et) * (1 - Math.sin(et * Math.PI) * .12)
  let cx = mix(A.x, B.x, et), cy = mix(A.y, B.y, et)
  if (J) {
    cy = clamp(cy, -H * .6, H * 1.6) // come from just off the screen, not from far down the page
    scale = mix(scale, fit({ w: J.width, h: J.height }, SHAPES.download.size ? SHAPES.download : SA), jm); cx = mix(cx, J.left + J.width / 2, jm); cy = mix(cy, J.top + J.height / 2, jm)
  }
  gl.clearColor(...ground, 1)
  const need = Math.max(A.h, B.h, 200)
  if (!J && (cy < -need || cy > H + need)) { if (!blank || Math.abs(ground[0] - (blank[0] ?? 9)) > .002) gl.clear(gl.COLOR_BUFFER_BIT); blank = [...ground]; return }
  blank = false

  ptr.x += (ptr.tx - ptr.x) * .06; ptr.y += (ptr.ty - ptr.y) * .06
  if (spin.drag === null) { spin.a += spin.v; spin.v *= .93; const home = Math.round(spin.a / 6.28318) * 6.28318; spin.a += (home - spin.a) * .035 }
  const sway = still ? 0 : Math.sin(T * .55) * .1
  const rot = mul(rotX(-.05 + ptr.y * .1), rotY(ptr.x * .17 + sway + spin.a))

  const PA = SA.make(T), PB = t > 0 ? SB.make(T) : PA
  const PJ = J ? SHAPES.download.make(T) : null
  const intro = still ? 9 : (now - born) / 1000, list = []
  for (let k = 0; k < N; k++) {
    const p = nth(PA, k), q = nth(PB, k), tk = ease(clamp(t * 1.5 - .5 * k / N)), fly = Math.sin(tk * Math.PI)
    const o = { a: mix3(p.a, q.a, tk), b: mix3(p.b, q.b, tk), w: mix(p.w, q.w, tk), c0: mix3(p.c0, q.c0, tk), c1: mix3(p.c1, q.c1, tk), t: mix(p.t, q.t, tk) + tk * Math.PI }
    let whirl = 0
    if (PJ) {
      const e = nth(PJ, k), jk = ease(clamp(jm * 1.4 - .4 * k / N)); whirl = Math.sin(jk * Math.PI)
      o.a = mix3(o.a, e.a, jk); o.b = mix3(o.b, e.b, jk); o.w = mix(o.w, e.w, jk); o.c0 = mix3(o.c0, e.c0, jk); o.c1 = mix3(o.c1, e.c1, jk); o.t += jk * Math.PI * 2
    }
    const out = (fly + whirl * 1.3) * (1.2 + seed(k) * 2.6), an = seed(k + 40) * 6.283
    let dx = Math.cos(an) * out, dy = Math.sin(an) * out, dz = (fly + whirl) * (1.5 + seed(k + 9) * 5)
    const g = clamp((intro - .15 - (k % BASE) * .06) / 1.5), far = Math.pow(1 - g, 4) // bars arrive one after another
    dx += Math.cos(an) * 26 * far; dy += Math.sin(an) * 16 * far; dz += (seed(k + 20) * 26 - 6) * far; o.t += far * 5
    // The bars lean away from the pointer.
    const mx = (o.a[0] + o.b[0]) / 2 * scale + cx, my = cy - (o.a[1] + o.b[1]) / 2 * scale, ex = mx - ptr.px, ey = my - ptr.py, r2 = (ex * ex + ey * ey) / (scale * scale * 14)
    const f = still ? 0 : Math.exp(-r2) * 1.1, S = push[k], l = Math.hypot(ex, ey) || 1
    S[0] += (ex / l * f * .5 - S[0]) * .09; S[1] += (-ey / l * f * .5 - S[1]) * .09; S[2] += (f * 1.6 - S[2]) * .09
    for (const e of [o.a, o.b]) { e[0] += dx + S[0]; e[1] += dy + S[1]; e[2] += dz + S[2] }
    o.t += S[2] * .16
    o.z = (o.a[2] + o.b[2]) / 2
    if (o.w > .02) list.push(o)
  }
  if (live && (slots[i].dataset.glass === 'transfer' || slots[j].dataset.glass === 'transfer')) { const v = (filled * 3).toFixed(2); if (live.textContent !== v) live.textContent = v }
  // Farthest first, along the way we look.
  for (const o of list) { const m = [0, 1, 2].map(c => (o.a[c] + o.b[c]) / 2); o.d = rot[2] * m[0] + rot[5] * m[1] + rot[8] * m[2] }
  list.sort((a, b) => a.d - b.d)

  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  const D = Math.max(W, H) * 1.9
  const setup = (P, o) => {
    const v = [0, 1, 2].map(c => o.b[c] - o.a[c]), L = Math.hypot(...v) || 1e-4, x = v.map(c => c / L)
    let z = [0, 0, 1]; const dd = x[2]; z = z.map((c, n) => c - x[n] * dd); const zl = Math.hypot(...z) || 1; z = z.map(c => c / zl)
    let y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]
    const c = Math.cos(o.t), s = Math.sin(o.t), y2 = y.map((q, n) => q * c + z[n] * s), z2 = z.map((q, n) => q * c - y[n] * s)
    const u = P.u
    gl.uniformMatrix3fv(u.uF, false, [...x, ...y2, ...z2]); gl.uniformMatrix3fv(u.uR, false, rot)
    gl.uniform3f(u.uO, ...[0, 1, 2].map(n => (o.a[n] + o.b[n]) / 2)); gl.uniform3f(u.uC, cx - W / 2, H / 2 - cy, 0)
    gl.uniform4f(u.uS, L / 2, o.w / 2, Math.min(.56, o.w / 2) * (L < .1 ? Math.max(1, o.w / 1.12) : 1), scale)
    gl.uniform3f(u.uV, W, H, dpr); gl.uniform1f(u.uD, D); gl.uniform3f(u.c0, ...o.c0); gl.uniform3f(u.c1, ...o.c1); gl.uniform1f(u.uK, dark)
  }
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.disable(gl.CULL_FACE)
  gl.useProgram(shade.p); gl.bindVertexArray(quadV)
  dark < .5 ? gl.blendFunc(gl.DST_COLOR, gl.ZERO) : gl.blendFunc(gl.ONE, gl.ONE)
  for (const o of list) { setup(shade, o); gl.uniform1f(shade.u.uA, clamp(1 - Math.abs(o.z) * .1) * Math.abs(dark - .5) * 2); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CCW)
  gl.useProgram(glass.p); gl.bindVertexArray(barV); gl.bindTexture(gl.TEXTURE_2D, back)
  // Bars that do not cover each other share one copy of what is behind them.
  // Copying the screen is the slow part, so this keeps it to two or three times.
  const flat = p => { const x = rot[0] * p[0] + rot[3] * p[1] + rot[6] * p[2], y = rot[1] * p[0] + rot[4] * p[1] + rot[7] * p[2], z = rot[2] * p[0] + rot[5] * p[1] + rot[8] * p[2], k = D / (D - z * scale); return [x * scale * k, y * scale * k, k] }
  const near = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], u = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)); return Math.hypot(p[0] - a[0] - x * u, p[1] - a[1] - y * u) }
  const turn = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
  list.forEach((o, n) => {
    o.p = flat(o.a); o.q = flat(o.b); o.rad = o.w / 2 * scale * Math.max(o.p[2], o.q[2]); o.level = 0
    for (let m = 0; m < n; m++) {
      const e = list[m], cross = turn(o.p, o.q, e.p) !== turn(o.p, o.q, e.q) && turn(e.p, e.q, o.p) !== turn(e.p, e.q, o.q)
      const gap = cross ? 0 : Math.min(near(o.p, e.p, e.q), near(o.q, e.p, e.q), near(e.p, o.p, o.q), near(e.q, o.p, o.q))
      if (gap < (o.rad + e.rad) * 1.02) o.level = Math.max(o.level, e.level + 1)
    }
  })
  list.sort((a, b) => a.level - b.level)
  let layer = -1
  for (const o of list) {
    if (o.level !== layer) { gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, canvas.width, canvas.height); layer = o.level }
    gl.clear(gl.DEPTH_BUFFER_BIT)
    setup(glass, o); gl.uniform1f(glass.u.uU, scale * o.w * .3)
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0)
  }
}
document.documentElement.classList.add('gl')
requestAnimationFrame(frame)
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); document.documentElement.classList.remove('gl') })
}
}
