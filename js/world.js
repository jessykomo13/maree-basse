// Le fond marin découvert : relief, eau, ciel, épaves
import * as T from 'three';
import { TAU, clamp, lerp, smooth, rng, fbm, noise, Geo, MAT, box, sph, cyl, cone, cap, tor, ico, rbox, lathe, tube } from './util.js';
import { Phys } from './phys.js';
import { M, part, pbr, mirror, detail } from './assets.js';
import { MAPS, SITES, lave, palmier, pic } from './maps.js';
export let HALF = 220, NC = 220, CELL = 2, K1 = 1; // K1 : taille de la carte (1 = 440 m)
export let MAP = MAPS.estran, POIS = MAP.pois, EXITS = MAP.exits, SPAWNS = MAP.spawns;
const bump = (h, x, z, p, f) => lerp(p.h, h, smooth(p.r * f, p.r * f * 1.75, Math.hypot(x - p.x, z - p.z)));
function raw(x, z) {
  const n = fbm(x * .011 + 40, z * .011 + 7, 4) * 2 - 1;
  let h = n * 9 + 1.2 + (1 - Math.abs(Math.sin(x * .045 + z * .018 + n * 3))) * 1.1;
  h += (noise(x * .12, z * .12) - .5) * .7;
  const d = Math.abs(z - (42 * Math.sin(x * .021 + .6) - 22)); h -= 3.6 * smooth(17, 3, d);
  const r = Math.hypot(x, z) / K1 + (fbm(x * .02, z * .02, 2) - .5) * 46; h = lerp(h, -17, smooth(156, 208, r));
  if (MAP.relief) h = MAP.relief(x, z, h);
  const L = PLATS.get(Math.floor(x / 64) * 4096 + Math.floor(z / 64)); if (L) for (const [k, p, f] of L) h = k ? Math.max(h, bump(-99, x, z, p, f)) : bump(h, x, z, p, f);
  return h + (fbm(x * .3, z * .3, 2) - .5) * .28;
}
// zones aplanies, rangées par cases pour ne tester que les voisines
const PLATS = new Map(); function plats() { PLATS.clear(); const L = [...POIS.filter(p => p.id !== 'cratere').map(p => [0, p, .85]), ...EXITS.map(e => [0, { ...e, r: 9 }, 1]), ...(MAP.geante ? SPAWNS.map(s => [1, { x: s[0], z: s[1], h: -1.6, r: 6 }, 1]) : []), ...(MAP.hub[2] ? [[0, { x: MAP.hub[0], z: MAP.hub[1], h: MAP.hub[2], r: 9 }, 1]] : [])]; for (const l of L) { const p = l[1], R = p.r * l[2] * 1.75 + 1; for (let i = Math.floor((p.x - R) / 64); i <= Math.floor((p.x + R) / 64); i++) for (let j = Math.floor((p.z - R) / 64); j <= Math.floor((p.z + R) / 64); j++) { const k = i * 4096 + j; let a = PLATS.get(k); if (!a) PLATS.set(k, a = []); a.push(l); } } }
let W1 = NC + 1, HM = new Float32Array(W1 * W1);
export function setMap(id) { MAP = MAPS[id] || MAPS.estran; MAP.id = MAPS[id] ? id : 'estran'; POIS = MAP.pois; EXITS = MAP.exits; SPAWNS = MAP.spawns; K1 = MAP.k || 1; HALF = 220 * K1; CELL = MAP.cell || 2; NC = Math.round(HALF * 2 / CELL); plats(); if (W1 !== NC + 1) { W1 = NC + 1; HM = new Float32Array(W1 * W1); } for (let j = 0; j < W1; j++) for (let i = 0; i < W1; i++) HM[j * W1 + i] = raw(i * CELL - HALF, j * CELL - HALF); }
// climats des cartes colossales : neige au nord, jungle à l'est
export function climat(x, z) { if (!MAP.climats) return [0, 0]; const q = (fbm(x * .004 + 11, z * .004 + 5, 2) - .5) * .55, n = smooth(-.24, -.36, z / HALF + q); return [n, smooth(.2, .32, x / HALF - q) * (1 - n)]; }
export function height(x, z) {
  const u = clamp((x + HALF) / CELL, 0, NC - .001), v = clamp((z + HALF) / CELL, 0, NC - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W1 + i;
  const p = HM[k], q = HM[k + 1], r = HM[k + W1], s = HM[k + W1 + 1];
  return a + b < 1 ? p + (q - p) * a + (r - p) * b : s + (r - s) * (1 - a) + (q - s) * (1 - b);
}
export const U = { uW: { value: -4 }, uT: { value: 0 } };
export const SKIES = {
  aube: { n: 'Aube claire', top: '#4f9db0', hor: '#f1cfb4', sun: '#ffd9ac', si: 3.5, hemi: .5, gnd: '#a98d77', fog: .0062, dir: [-.62, .36, -.5], vis: 1, loot: 1, lamp: 0 },
  brume: { n: 'Brume salée', top: '#a5bcbc', hor: '#cdd6cd', sun: '#f4f1de', si: 1.7, hemi: .85, gnd: '#93887b', fog: .0175, dir: [-.3, .6, .5], vis: .62, loot: 1.15, lamp: 0 },
  soir: { n: 'Couchant rouge', top: '#4a5480', hor: '#e8a588', sun: '#ffb98c', si: 3.3, hemi: .6, gnd: '#86695f', fog: .0078, dir: [.75, .2, .35], vis: .9, loot: 1.25, lamp: 0 },
  nuit: { n: 'Nuit de vive-eau', top: '#0c2431', hor: '#2f5d63', sun: '#a9d6dc', si: 1.15, hemi: .6, gnd: '#26343a', fog: .0115, dir: [-.4, .55, .5], vis: .55, loot: 1.6, lamp: 1 }
};
// ciel de la carte : teinte propre mêlée au temps choisi
export function ciel(k) { const w = SKIES[k], c = MAP.ciel; if (!c) return w; const m = c.k * { aube: 1, brume: .7, soir: .45, nuit: .16 }[k], x = (a, b) => '#' + new T.Color(a).lerp(new T.Color(b), m).getHexString(); return { ...w, top: x(w.top, c.top), hor: x(w.hor, c.hor), gnd: x(w.gnd, c.gnd), sun: x(w.sun, c.sun), fog: w.fog * c.fog, si: w.si * (c.si || 1), hemi: w.hemi * (c.he || 1), loot: w.loot * MAP.loot }; }
const NOISE_GL = `float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}`;

let detOk = 0; const VERT = ['#7f9a4e', '#a3a862'].map(c => new T.Color(c)), NEI = ['#dcebf4', '#f6fbff', '#8fb6cc'].map(c => new T.Color(c));
export class World {
  constructor(scene, renderer, sand) {
    this.sand = sand; if (!detOk) { detOk = 1; detail('roches', MAT.s.map, MAT.s.normalMap, 7); detail('ruines', MAT.s.map, MAT.s.normalMap, 9); detail('os', MAT.s.map, MAT.s.normalMap, 5); }
    this.root = scene; this.scene = new T.Group(); scene.add(this.scene); this.fumees = []; this.r = renderer; this.phys = new Phys(height); this.spots = []; this.level = -4; this.rand = rng(77);
    this.sky(); this.terrain(); this.water(); this.sites(); this.scatter(); this.far(); this.meteo(); this.setSky('aube'); this.trier();
  }
  // ---- ciel et lumière
  sky() {
    const s = this.scene; this.root.fog = this.root.fog || new T.FogExp2('#ccc', .006);
    this.su = { top: { value: new T.Color() }, hor: { value: new T.Color() }, sc: { value: new T.Color() }, sd: { value: new T.Vector3() }, uT: U.uT };
    this.dome = new T.Mesh(new T.SphereGeometry(700, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: this.su,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 top,hor,sc,sd;uniform float uT;varying vec3 d;${NOISE_GL}
      void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,h),.72));float s=max(dot(n,sd),0.);
      c+=sc*(pow(s,6.)*.16+pow(s,60.)*.35+smoothstep(.9988,.9993,s)*3.);
      vec2 p=n.xz/(h+.12)*1.5+uT*.006;float f=ns(p*vec2(1.,2.6))*.55+ns(p*vec2(2.3,5.))*.3+ns(p*vec2(5.,11.))*.15;
      float k=smoothstep(.5,.82,f)*smoothstep(.02,.2,h);c=mix(c,mix(hor*1.12,sc,.35+.4*pow(s,3.)),k*.62);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
    }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -5; s.add(this.dome);
    this.hemi = new T.HemisphereLight('#fff', '#a88', 1); s.add(this.hemi);
    const L = this.sun = new T.DirectionalLight('#fff', 3); L.castShadow = true; L.shadow.mapSize.set(1536, 1536); const c = L.shadow.camera; c.left = c.bottom = -38; c.right = c.top = 38; c.near = 5; c.far = 190; L.shadow.bias = -.0006; L.shadow.normalBias = .06; L.shadow.intensity = .86;
    s.add(L, L.target); this.pm = new T.PMREMGenerator(this.r);
  }
  setSky(k) {
    const w = this.wx = ciel(k), s = this.su; this.wk = k; s.top.value.set(w.top); s.hor.value.set(w.hor); s.sc.value.set(w.sun); s.sd.value.fromArray(w.dir).normalize();
    this.root.fog.color.set(w.hor); this.brume(); this.hemi.color.set(w.top).lerp(new T.Color(w.hor), .5); this.hemi.groundColor.set(w.gnd); this.hemi.intensity = w.hemi; this.sun.color.set(w.sun); this.sun.intensity = w.si;
    const e = new T.Scene(), d = this.dome.clone(); e.add(d); if (this.env) this.env.dispose(); this.env = this.pm.fromScene(e, 0, 1, 1000); this.root.environment = this.env.texture; this.root.environmentIntensity = k === 'nuit' ? .6 : .42;
    if (this.wu) { this.wu.hor.value.set(w.hor); this.wu.top.value.set(w.top); this.wu.sc.value.set(w.sun); this.wu.sd.value.copy(s.sd.value); this.brume(); }
  }
  brume() { const d = this.wx.fog / (this.lod || 1); this.root.fog.density = d; if (this.wu) this.wu.fd.value = d; }
  ombre(n) { const s = this.sun.shadow; if (s.mapSize.x === n) return; s.mapSize.set(n, n); if (s.map) { s.map.dispose(); s.map = null; } }
  // ---- relief
  terrain() {
    const [c1, c2, c3, c4, c5] = MAP.sol.map(q => new T.Color(q)), c = new T.Color(), feu = !!MAP.feu;
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
    mat.onBeforeCompile = s => {
      s.uniforms.uW = U.uW; s.uniforms.sA = { value: this.sand.a }; s.uniforms.sN = { value: this.sand.n }; s.uniforms.sO = { value: this.sand.o }; s.uniforms.uGr = { value: MAP.grain }; s.uniforms.uT = U.uT; s.vertexShader = 'attribute float lv;varying float vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=lv;');
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying float vL;uniform float uW,uGr,uT;float lva;uniform sampler2D sA,sN,sO;float wt;float nr;${NOISE_GL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        nr=smoothstep(75.,10.,length(vViewPosition));vec2 su=vW.xz*.32,sv=mat2(.8,.6,-.6,.8)*vW.xz*.083;vec3 ta=mix(texture2D(sA,su).rgb,texture2D(sA,sv).rgb,.42);diffuseColor.rgb*=mix(vec3(1.),ta/vec3(.50,.40,.29)*mix(.8,1.,nr),uGr);float n1=ns(vW.xz*.55),n2=ns(vW.xz*3.7),n3=ns(vW.xz*17.);
        wt=smoothstep(2.1,.05,vW.y-uW+n1*1.1-.5);
        wt=max(wt,smoothstep(.62,.78,ns(vW.xz*.09+9.))*smoothstep(3.4,.6,vW.y)*.75);
        diffuseColor.rgb*=.84+.2*n1+.14*(n2-.5)+.1*(n3-.5)*nr;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.5,.53,.55),wt);
        lva=vL<.02?0.:smoothstep(.42,.62,vL+(ns(vW.xz*.8)-.5)*.3+(ns(vW.xz*3.1)-.5)*.12);diffuseColor.rgb*=1.-.85*smoothstep(.1,.5,vL);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(lva>0.){vec2 q=vW.xz*.55+vec2(uT*.07,uT*.045);float c=ns(q+ns(q*1.7+uT*.05)*1.6),k=ns(vW.xz*2.4-uT*.06);float cr=smoothstep(.36,.62,c*.75+k*.32);vec3 lf=mix(vec3(3.4,1.05,.16),vec3(.42,.05,.012),cr);lf+=vec3(1.6,1.1,.35)*smoothstep(.34,.2,c);float bord=smoothstep(0.,.5,lva)*(1.-smoothstep(.5,1.,lva));totalEmissiveRadiance+=lf*lva*step(uW,vW.y+.3)+vec3(.7,.12,.02)*bord;}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(texture2D(sO,su).g,.16,wt);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {float w=2.2*ns(vW.xz*.22)*3.+vW.x*1.1+vW.z*4.6;float a=cos(w)*.2*nr*(1.-wt*.75);vec3 g=vec3(a*.24,0.,a);vec2 tn=(texture2D(sN,su).xy*2.-1.)*nr+(texture2D(sN,sv).xy*2.-1.)*.55;g=vec3(tn.x,0.,tn.y)*(1.-wt*.72)*.95+g*.45;normal=normalize(normal+(viewMatrix*vec4(g,0.)).xyz);}`);
    };
    const S = 44, K = Math.round(NC / S); this.tm = mat; const s2 = MAP.sol2 && MAP.sol2.map(q => new T.Color(q)), cb = new T.Color();
    for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) {
      const p = [], cl = [], nn = [], ix = [], lv = [], w = S + 1;
      for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) {
        const I = a * S + i, J = b * S + j, x = I * CELL - HALF, z = J * CELL - HALF, h = HM[J * W1 + I]; p.push(x, h, z);
        const g = (u, v) => HM[clamp(v, 0, NC) * W1 + clamp(u, 0, NC)], n = new T.Vector3(g(I - 1, J) - g(I + 1, J), 2 * CELL, g(I, J - 1) - g(I, J + 1)).normalize(); nn.push(n.x, n.y, n.z);
        const f = fbm(x * .035, z * .035, 3), k = fbm(x * .06 + 50, z * .06, 3);
        c.copy(c1).lerp(c2, smooth(.35, .7, f)).lerp(c3, smooth(.5, -3.5, h) * .75).lerp(c4, smooth(.56, .74, k) * smooth(6, 1, h) * .7).lerp(c5, smooth(.6, .76, fbm(x * .05, z * .05 + 90, 3)) * .5).lerp(c3, smooth(.93, .75, n.y) * .8);
        if (s2) { const m = smooth(.47, .6, fbm(x * .0052 + 3, z * .0052 + 60, 2)); if (m > 0) c.lerp(cb.copy(s2[0]).lerp(s2[1], smooth(.35, .7, f)).lerp(s2[2], smooth(.5, -3.5, h) * .75 + smooth(.93, .75, n.y) * .25), m); } if (MAP.climats) { const [nx, j] = climat(x, z); if (j) c.lerp(cb.copy(VERT[0]).lerp(VERT[1], smooth(.35, .7, f)).lerp(c3, smooth(.93, .75, n.y) * .6), j * .85 * smooth(-2.5, -.5, h)); if (nx) c.lerp(cb.copy(NEI[0]).lerp(NEI[1], smooth(.35, .7, f)).lerp(NEI[2], smooth(.94, .78, n.y) * .7), nx); } cl.push(c.r, c.g, c.b); lv.push(feu ? lave(x, z) : 0); if (i < S && j < S) { const q = j * w + i; ix.push(q, q + w, q + 1, q + w, q + w + 1, q + 1); }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); g.setAttribute('lv', new T.Float32BufferAttribute(lv, 1)); g.setIndex(ix);
      const m = new T.Mesh(g, mat); m.receiveShadow = true; this.scene.add(m);
    }
  }
  water() {
    const d = new Uint16Array(W1 * W1); for (let i = 0; i < d.length; i++) d[i] = T.DataUtils.toHalfFloat(HM[i]);
    const tx = new T.DataTexture(d, W1, W1, T.RedFormat, T.HalfFloatType); tx.minFilter = tx.magFilter = T.LinearFilter; tx.needsUpdate = true;
    this.wu = { uH: { value: tx }, uW: U.uW, uT: U.uT, hor: { value: new T.Color() }, top: { value: new T.Color() }, sc: { value: new T.Color() }, sd: { value: new T.Vector3() }, fd: { value: .006 }, dee: { value: new T.Color() }, sha: { value: new T.Color() } }; const ea = MAP.eau; if (ea) { this.wu.dee.value.set(ea[0]); this.wu.sha.value.set(ea[1]); } else { this.wu.dee.value.setRGB(.02, .13, .16); this.wu.sha.value.setRGB(.13, .36, .36); }
    this.sea = new T.Mesh(new T.PlaneGeometry(1500 * K1, 1500 * K1).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: this.wu,
      vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `precision highp float;uniform sampler2D uH;uniform float uW,uT,fd;uniform vec3 hor,top,sc,sd,dee,sha;varying vec3 w;${NOISE_GL}
      void main(){vec2 uv=(w.xz+${HALF.toFixed(3)}+${(CELL/2).toFixed(3)})/${(W1 * CELL).toFixed(3)};float b=(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)?-17.:texture2D(uH,uv).r;float dp=uW-b;
      vec3 V=cameraPosition-w;float L=length(V);V/=L;float nr=smoothstep(140.,10.,L);
      vec2 a=w.xz*.32+vec2(uT*.35,uT*.22),c=w.xz*.9-vec2(uT*.3,uT*.55);float e=.12;
      float n0=ns(a)+.45*ns(c),nx=ns(a+vec2(e,0))+.45*ns(c+vec2(e*2.8,0)),nz=ns(a+vec2(0,e))+.45*ns(c+vec2(0,e*2.8));
      vec3 N=normalize(vec3((n0-nx)*1.1*(.25+.75*nr),1.,(n0-nz)*1.1*(.25+.75*nr)));if(V.y<0.)N=-N;
      float F=.04+.96*pow(1.-max(dot(N,V),0.),4.);vec3 R=reflect(-V,N);vec3 sk=mix(hor,top,pow(clamp(R.y,0.,1.),.6));
      vec3 deep=mix(dee,top*.35,.35),shal=mix(sha,hor*.4,.25);vec3 col=mix(shal,deep,smoothstep(0.,5.,dp));
      col=mix(col,sk,clamp(F,0.,.85));col+=sc*pow(max(dot(R,sd),0.),180.)*2.4;
      float fo=ns(w.xz*1.7+uT*.3)*.6+ns(w.xz*4.-uT*.4)*.4;float ed=smoothstep(.75,0.,dp+sin(uT*.9+w.x*.15+w.z*.1)*.12);float foam=smoothstep(.95-ed*.75,1.1-ed*.6,fo+ed*.35)*ed;
      col=mix(col,mix(hor,vec3(1.),.5),foam*.85);
      float al=clamp(smoothstep(0.,2.4,dp)*.62+.3+F*.4,0.,.96)*smoothstep(-.02,.1,dp);al=max(al,foam*.8);
      float fg=1.-exp(-fd*fd*L*L);col=mix(col,hor,fg);gl_FragColor=vec4(col,mix(al,1.,fg*step(0.,dp)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
    })); this.sea.frustumCulled = false; this.sea.renderOrder = 2; this.scene.add(this.sea);
  }
  // ---- lieux
  site(id, yaw = 0) {
    const p = this.PS.find(q => q.id === id) || id, G = new Geo(), W = this, c = Math.cos(yaw), s = Math.sin(yaw), by = p.h;
    const S = {
      G, by, yaw, pt: (x, z) => [p.x + x * c + z * s, p.z - x * s + z * c],
      // forme décorative en repère local
      add(g, col, o = {}) { const m = new T.Matrix4().makeTranslation(p.x, by, p.z).multiply(new T.Matrix4().makeRotationY(yaw)), l = new T.Matrix4().compose(new T.Vector3(...(o.p || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(o.r || [0, 0, 0]))), typeof o.s === 'number' ? new T.Vector3(o.s, o.s, o.s) : new T.Vector3(...(o.s || [1, 1, 1]))); G.add(g, col, { ...o, m: m.multiply(l) }); },
      // bloc plein : base y, collision incluse
      box(x, y, z, w, h, d, col, o = {}) { const ry = o.ry || 0; S.add(box(), col, { p: [x, y + h / 2, z], s: [w, h, d], r: [0, ry, 0], ao: .35, j: .06, ...o }); if (!o.no) { const q = S.pt(x, z); W.phys.box(q[0], q[1], w / 2, d / 2, yaw + ry, by + y, by + y + h); } },
      post(x, y, z, r, h, col, o = {}) { S.add(cyl(o.tp || 1, o.d || 12), col, { p: [x, y + h / 2, z], s: [r, h, r], ao: .3, ...o }); if (!o.no) { const q = S.pt(x, z); W.phys.cyl(q[0], q[1], r, by + y, by + y + h); } },
      // rampe de (x,y,z) vers (x2,y2,z2), largeur w
      ramp(x, y, z, x2, y2, z2, w, col, k = 'm') {
        const dx = x2 - x, dz = z2 - z, L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), H = Math.hypot(L, y2 - y), q = S.pt((x + x2) / 2, (z + z2) / 2);
        S.add(box(), col, { p: [(x + x2) / 2, (y + y2) / 2 - .1, (z + z2) / 2], s: [w, .2, H], r: [-Math.atan2(y2 - y, L), ry, 0, 'YXZ'], k });
        const e = new T.Euler(-Math.atan2(y2 - y, L), ry, 0, 'YXZ'); for (let i = 1; i < H / .8; i++) { const t = i * .8 / H; S.add(box(), '#5b524b', { p: [lerp(x, x2, t), lerp(y, y2, t) + .02, lerp(z, z2, t)], s: [w, .06, .1], r: [e.x, e.y, e.z, 'YXZ'] }); }
        W.phys.ramp(q[0], q[1], w / 2, L / 2, yaw + ry, by + y, by + y2);
      },
      loot(x, y, z, kind, ry = 0, tier = 1) { const q = S.pt(x, z); W.spots.push({ x: q[0], y: y === null ? null : by + y, z: q[1], kind, yaw: yaw + ry, tier, poi: p.id }); },
      done() { const g = G.build(); W.scene.add(g); return g; }
    }; return S;
  }
  container(S, x, y, z, ry, col, open) {
    const w = 2.5, h = 2.6, l = 6.2, c = Math.cos(ry), s = Math.sin(ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], q0 = S.pt(x, z), G = new T.Group();
    const mt = this.cm || (this.cm = {}), m = mt[col] || (mt[col] = pbr(M.conteneur.tex.a, M.conteneur.tex.n, M.conteneur.tex.o, new T.Color(col).lerp(new T.Color('#8a8a84'), .22).multiplyScalar(1.9)));
    G.add(part('conteneur', 'caisson', m)); for (const d of [-1, 1]) { const p = part('conteneur', 'porte', m); p.scale.x = -d; p.position.set(d * 1.2, 0, 3.02); p.rotation.y = open ? d * (d > 0 ? 1.9 : 2.3) : 0; G.add(p); }
    G.position.set(q0[0], S.by + y, q0[1]); G.rotation.y = S.yaw + ry; this.scene.add(G); G.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });
    const bx = (a, b, ww, dd, y0, y1) => { const q = at(a, b), r = S.pt(q[0], q[1]); this.phys.box(r[0], r[1], ww / 2, dd / 2, S.yaw + ry, S.by + y0, S.by + y1); };
    if (!open) bx(0, 0, w, l, y, y + h); else { for (const a of [-1, 1]) bx(a * (w / 2 - .06), 0, .14, l, y, y + h); bx(0, -l / 2 + .06, w, .14, y, y + h); bx(0, 0, w, l, y + h - .12, y + h); bx(0, 0, w - .2, l, y, y + .14); }
  }
  // les cartes géantes ont certains lieux en plusieurs exemplaires (bis)
  sites() {
    for (let b = 0; b < 12; b++) { this.PS = POIS.filter(p => (p.bis || 0) === b); if (this.PS.length) this.lieux(); }
    if (MAP.immeubles) this.immeubles(MAP.immeubles);
    // butin isolé dans les dunes
    const Q = rng(5), N = 26 * K1 * K1; for (let i = 0; i < N; i++) { const a = Q() * TAU, r = K1 > 1 ? Math.sqrt(Q()) * 150 * K1 : 30 + Q() * 120, x = Math.cos(a) * r, z = Math.sin(a) * r; if (POIS.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 4) || height(x, z) < -4) continue; this.spots.push({ x, z, y: null, kind: ['casier', 'corps', 'caisse', 'casier'][i % 4], yaw: Q() * 6, tier: 1 + (K1 > 1 && i % 5 === 0), poi: null }); }
  }
  // pâtés d'immeubles entre les lieux, sur une trame de rues un peu tordue
  immeubles(n) {
    const Q = rng(77), C = ['#a8a294', '#8f9696', '#b8a890', '#7f8a90', '#c2b8a4', '#9a7f70'], pas = 34, M_ = Math.floor(150 * K1 / pas), L = []; for (let i = -M_; i <= M_; i++) for (let j = -M_; j <= M_; j++) { const x = i * pas + Math.sin(j * .7) * 7, z = j * pas + Math.sin(i * .6) * 7; if (Math.hypot(x, z) > 148 * K1 || fbm(x * .006 + 9, z * .006 + 3, 2) < .44) continue; if (POIS.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 13) || [...EXITS, { x: MAP.hub[0], z: MAP.hub[1] }, ...SPAWNS.map(s => ({ x: s[0], z: s[1] })), ...MAP.repaire.map(s => ({ x: s[0], z: s[1] }))].some(p => Math.hypot(p.x - x, p.z - z) < 22)) continue; const h = [[-6, -6], [6, -6], [-6, 6], [6, 6]].map(d => height(x + d[0], z + d[1])); if (Math.max(...h) - Math.min(...h) > 4.5 || Math.min(...h) < -3) continue; L.push([x, z, Math.min(...h), Q()]); }
    L.sort((a, b) => a[3] - b[3]); for (const [x, z, y] of L.slice(0, n)) {
      const S = this.site({ id: null, x, z, h: y, r: 9 }, (Q() - .5) * .3), k = Q(), w = 9 + Q() * 7, d = 9 + Q() * 6, H = k < .3 ? 5 + Q() * 4 : k < .8 ? 10 + Q() * 12 : 24 + Q() * 18, c = C[Q() * 6 | 0], pen = Q() < .16; S.box(0, -2, 0, w, H + 2, d, c, { k: 't', j: .1 }); S.box(0, H, 0, w + .5, .7, d + .5, '#6f6a62', { k: 's' }); if (Q() < .6) S.box((Q() - .5) * w * .4, H + .7, (Q() - .5) * d * .4, 2.4, 2, 2, '#8a5a48', { k: 'm' }); for (let e = 1.7; e < H - 1.4; e += 3.1) { for (const [a, b, l, r] of [[0, d / 2 + .02, w, 0], [0, -d / 2 - .02, w, 0], [w / 2 + .02, 0, d, 1], [-w / 2 - .02, 0, d, 1]]) { const lum = Q() < .05; S.add(box(), lum ? '#ffe2a0' : '#1c2a2e', { p: [a, e + .6, b], s: r ? [.06, 1.35, l * .84] : [l * .84, 1.35, .06], k: lum ? 'g' : 'm' }); } }
      if (H < 9.5) { S.ramp(w / 2 + 1.2, 0, d / 2 + 5, w / 2 + 1.2, H + .7, -d / 2 + 1, 1.8, '#8b5a46'); S.box(w / 2 + .9, H + .4, -d / 2, 2.4, .3, 2.2, '#8b5a46', { k: 'm' }); S.loot(-w * .25, H + .7, 0, Q() < .3 ? 'arme' : 'coffre', Q() * 6, 2); } S.loot((Q() - .5) * w, 0, d / 2 + 2.2, ['casier', 'caisse', 'corps'][Q() * 3 | 0], Q() * 6, 1); if (pen) S.add(rbox(3.6, 1.2, 1.7, .4), ['#c8412e', '#4f9a88', '#d8a13e'][Q() * 3 | 0], { p: [-w / 2 - 2.4, .5, 1], r: [.2, .6, .1], k: 'p' }); S.done();
    }
  }
  lieux() {
    const R = this.rand, RUST = '#8e3d2c', RUST2 = '#6a3127', HULL = '#c2412d', DARK = '#33403f', PALE = '#d9d3c3', OXY = '#4f9a88';
    const ici = id => this.PS.some(p => p.id === id);
    if (ici('cargo')) { // Cargo : deux moitiés de coque ouvertes
      const S = this.site('cargo', .5);
      const half = (ox, oz, ry, L, dir, bow) => {
        const n = 14, c = Math.cos(ry), s = Math.sin(ry), W = t => bow ? 7.2 * Math.pow(Math.max(0, 1 - t), .55) + .25 : 7.2 * (t > .8 ? 1 - (t - .8) * .9 : 1);
        for (const sd of [-1, 1]) {
          const pos = [], ix = [], col = [], N = 34, K = 12, TOP = bow ? 9.6 : 8.2, P3 = []; const ca = new T.Color('#8f3a2b'), cb = new T.Color('#3d5254'), cc = new T.Color('#d8d2c2');
          for (let i = 0; i <= N; i++) for (let k = 0; k <= K; k++) {
            const v = k / K, y = -.8 + v * (TOP + .8), f = .3 + .7 * Math.pow(Math.min(1, v * 2.3), .55) + (bow ? .16 * v * v * (i / N) : .03 * v), tear = Math.max(0, 1 - i / 5) * (noise(k * .9 + (bow ? 3 : 40), sd * 5 + 9) * 4.4 + noise(k * 2.7, 7 + sd) * 1.6) * (.35 + .65 * v), t = clamp((i / N) + tear / L, 0, 1), rake = bow ? Math.pow(t, 3) * v * 3 : 0, dent = (fbm(t * 9 + sd * 3, v * 5 + (bow ? 0 : 20), 3) - .5) * .5;
            const lx = sd * (W(t) * f + dent * (1 - t * .6)), lz = dir * (t * L + rake), up = bow ? v * v * t * t * 2 : 0; pos.push(ox + lx * c + lz * s, y + up, oz - lx * s + lz * c); const q = v < .34 ? ca : v > .93 ? cc : cb, g = .85 + R() * .2; col.push(q.r * g, q.g * g, q.b * g); if (k === K) P3.push([pos[pos.length - 3], y + up, pos[pos.length - 1]]);
          }
          for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const q = i * (K + 1) + k, u = q + K + 1; sd * dir > 0 ? ix.push(q, q + 1, u, u, q + 1, u + 1) : ix.push(q, u, q + 1, u, u + 1, q + 1); }
          const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); S.add(g, '#fff', { k: 'p', vc: col });
          S.add(tube(P3.filter((_, i) => i % 2 === 0), .13, 60, 7), '#d8d2c2', { k: 'p' }); for (let i = 2; i < P3.length - 1; i += 2) if (R() < .8) S.add(cyl(1, 6), '#d8d2c2', { p: [P3[i][0], P3[i][1] + .5, P3[i][2]], s: [.035, 1.05, .035], r: [(R() - .5) * .3, 0, (R() - .5) * .3], k: 'm' }); S.add(tube(P3.filter((_, i) => i > 2 && i % 3 === 0).map(p => [p[0], p[1] + 1 - R() * .16, p[2]]), .035, 50, 5), '#d8d2c2', { k: 'm' });
          for (let i = 6; i < N - 3; i += 4) { const q = (i * (K + 1) + 8) * 3; S.add(tor(.34, .07, TAU, 18), '#b8a06a', { p: [pos[q], pos[q + 1], pos[q + 2]], r: [0, ry + Math.PI / 2, 0], k: 'm' }); S.add(sph(12), '#16282a', { p: [pos[q], pos[q + 1], pos[q + 2]], s: [.31, .31, .31], k: 'm' }); }
          for (let i = 0; i < n; i++) { const t = (i + .5) / n, w0 = W(i / n), w1 = W((i + 1) / n), wm = (w0 + w1) / 2 * .97, lx = sd * wm, lz = dir * t * L, seg = Math.hypot(L / n, w1 - w0), a = Math.atan2(sd * (w1 - w0), dir * L / n), q = S.pt(ox + lx * c + lz * s, oz - lx * s + lz * c); this.phys.box(q[0], q[1], .25, seg / 2 + .1, .5 + ry + a, S.by - 1, S.by + 8.2); 
            const rx = ox + lx * .97 * c + lz * s, rz = oz - lx * .97 * s + lz * c; S.add(box(), '#8f857c', { p: [rx - sd * .45 * c, 5.2, rz + sd * .45 * s], s: [.3, 5.2, .16], r: [0, ry, sd * -.05], ao: .3, k: 'm' }); } if (!bow) { const lz = dir * L, w1 = W(1); S.add(box(), '#3d5254', { p: [ox + lz * s, 3.6, oz + lz * c], s: [w1 * 2, 8.8, .3], r: [0, ry, 0], k: 'p' }); const q = S.pt(ox + lz * s, oz + lz * c); this.phys.box(q[0], q[1], w1, .3, .5 + ry, S.by - 1, S.by + 8.2); S.add(cyl(1, 12), '#8f857c', { p: [ox + (lz - 1.6) * s, .8, oz + (lz - 1.6) * c], s: [.35, 3, .35], r: [1.57, 0, ry], k: 'm' }); for (let i = 0; i < 4; i++) { const a = i * 1.57 + .4; S.add(sph(12), '#b8a06a', { p: [ox + (lz - 2.6) * s + Math.cos(a) * 1.3 * c, .9 + Math.sin(a) * 1.3, oz + (lz - 2.6) * c - Math.cos(a) * 1.3 * s], s: [1.25, .5, .12], r: [.35, ry, a, 'YXZ'], k: 'm' }); } }
        } return (x, z) => [ox + x * c + z * s, oz - x * s + z * c];
      };
      const A = half(-3, 5, .12, 30, 1, true), B = half(3, -5, -.1, 34, -1, false);
      // cales
      this.container(S, ...[A(-3.6, 6)].flatMap(q => [q[0], 0, q[1]]), .3, '#3f8d8a', true); this.container(S, ...[A(3.4, 9)].flatMap(q => [q[0], 0, q[1]]), .1, '#d8a13e'); this.container(S, ...[A(3.2, 9.2)].flatMap(q => [q[0], 2.62, q[1]]), .22, '#c25a48'); this.container(S, ...[A(-1.4, 17)].flatMap(q => [q[0], 0, q[1]]), 1.5, '#7d8b8c');
      let q = A(0, 23); S.loot(q[0], 0, q[1], 'coffre', 3.3, 2); q = A(-3.7, 4.6); S.loot(q[0], .1, q[1], 'caisse', .3, 1); q = A(4, 14.6); S.loot(q[0], 0, q[1], 'casier', 1);
      // poupe : pont plein, passerelle
      q = B(0, -19); S.box(q[0], 5.2, q[1], 13.4, .35, 21, '#9a958a', { ry: -.1, k: 'm' }); q = B(0, -26); S.box(q[0], 5.55, q[1], 9.5, 2.9, 6.5, PALE, { ry: -.1, k: 'p' }); S.box(q[0], 8.45, q[1], 11.5, .3, 7.4, '#c9c1ae', { ry: -.1, k: 'p' }); q = B(0, -26.6); S.box(q[0], 8.75, q[1], 7.5, 2.6, 4, PALE, { ry: -.1, k: 'p' }); S.box(q[0], 11.35, q[1], 8.4, .25, 4.9, HULL, { ry: -.1, k: 'p' });
      for (let i = -3; i <= 3; i++) { q = B(i * 1.02, -24.56); S.add(box(), '#22383a', { p: [q[0], 10.2, q[1]], s: [.85, 1, .1], r: [0, -.1, 0], k: 'm' }); q = B(i * 1.25, -22.72); S.add(box(), '#22383a', { p: [q[0], 7.3, q[1]], s: [.7, .8, .1], r: [0, -.1, 0], k: 'm' }); }
      q = B(2.2, -28); S.post(q[0], 11.5, q[1], 1.3, 4.2, HULL, { tp: .85, no: 1, k: 'p' }); S.add(cyl(.87, 12), PALE, { p: [q[0], 14.2, q[1]], s: [1.26, .9, 1.26] });
      q = B(-3.4, -8); let q2 = B(-3.4, -17.4); S.ramp(q[0], 0, q[1], q2[0], 5.55, q2[1], 2.2, '#80523f'); q = B(-5.7, -17.5); q2 = B(-5.7, -24.5); S.ramp(q[0], 5.55, q[1], q2[0], 8.75, q2[1], 1.2, '#80523f');
      q = B(3.4, -21); S.loot(q[0], 5.55, q[1], 'caisse', 1.4, 2); q = B(4.6, -25); S.loot(q[0], 8.75, q[1], 'arme', -1.6, 2); q = B(2.8, -14); S.loot(q[0], 0, q[1], 'coffre', -1.5, 1); q = B(-3, -25); S.loot(q[0], 0, q[1], 'coffre', 0, 2);
      const cols = ['#c25a48', '#3f8d8a', '#d8a13e', '#7d8b8c', '#5d7aa0', '#b98a74'];
      [[17, 3, .7, 0], [21, 5, 1.1, 1], [-19, -6, 2, 0], [-22, 8, .4, 1], [15, -19, 1.8, 0], [15.4, -18.6, 1.6, 2], [24, -10, .2, 0], [-16, 22, 2.6, 0], [-14, -24, .9, 1], [12, 26, .3, 0], [28, 16, 2.1, 0]].forEach((k, i) => this.container(S, k[0], k[3] === 2 ? 2.62 : -.12, k[1], k[2], cols[i % 6], k[3] === 1));
      S.loot(21, 0, 5, 'caisse', 1.1); S.loot(-22, 0, 8, 'caisse', .4); S.loot(-14, 0, -24, 'casier', .9); S.loot(12, 0, 14, 'coffre', 1.5);
      S.add(tor(2.1, .28, TAU, 22), '#b9a898', { k: 'm', p: [-13, .4, 2], r: [1.25, .3, 0] }); S.add(cyl(), '#b9a898', { k: 'm', p: [-13, 2, -1], s: [.3, 7, .3], r: [1.3, .2, 0] }); // ancre
      S.done();
    }
    if (ici('village')) { // Bourg englouti
      const S = this.site('village', -.25), ST = ['#b9aa93', '#a79c8d', '#c4b49a', '#9d9484'];
      const MU = { mur: [], porte: [], fenetre: [], toit: [], tour: [] }, put = (k, x, z, ry, y = 0, s = 1) => { const q = S.pt(x, z); MU[k].push({ x: q[0], y: S.by + y, z: q[1], ry: S.yaw + ry, s, c: ['#fff', '#efe6da', '#dfe0dc'][R() * 3 | 0], g: 2.1 }); return q; };
      // maison de nx par nz travées de 4 m, porte au milieu de la façade
      const house = (x, z, nx, nz, ry, roof) => {
        const c = Math.cos(ry), s = Math.sin(ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], mod = (k, a, b, r) => {
          const q = at(a, b), p = put(k, q[0], q[1], ry + r), yw = S.yaw + ry + r, col = (o, w, y0, y1) => this.phys.box(p[0] + o * Math.cos(yw), p[1] - o * Math.sin(yw), w / 2, .27, yw, S.by + y0, S.by + y1); if (k === 'porte') { col(-1.5, 1.2, -1, 3.2); col(1.5, 1.2, -1, 3.2); col(0, 1.9, 2.55, 3.2); } else if (k === 'fenetre') { col(-1.28, 1.5, -1, 3.2); col(1.28, 1.5, -1, 3.2); col(0, 1.2, -1, 1.2); col(0, 1.2, 2.5, 3.2); } else col(0, 4.1, -1, 3.2);
        };
        const W = nx * 4, D = nz * 4; for (let i = 0; i < nx; i++) { const a = -W / 2 + 2 + i * 4; mod(i === (nx >> 1) ? 'porte' : 'fenetre', a, D / 2, 0); if (!(i === 0 && nx > 1 && R() < .3)) mod(R() < .5 ? 'fenetre' : 'mur', a, -D / 2, Math.PI); } for (let j = 0; j < nz; j++) { const b = -D / 2 + 2 + j * 4; mod(R() < .5 ? 'mur' : 'fenetre', -W / 2, b, -Math.PI / 2); if (!(j === nz - 1 && nz > 1)) mod(R() < .5 ? 'mur' : 'fenetre', W / 2, b, Math.PI / 2); }
        if (roof) for (let i = 0; i < nx; i++) { const q = at(-W / 2 + 2 + i * 4, -D / 2 + 2); put('toit', q[0], q[1], ry, 3.35 - i * .2, 1); } return at;
      };
      let a = house(-13, -10, 2, 2, 0, 1), q = a(-2.4, -2.2); S.loot(q[0], 0, q[1], 'casier', 0); a = house(-13, 6, 2, 2, 1.57); q = a(0, -2.6); S.loot(q[0], 0, q[1], 'caisse', 0, 1); a = house(13, 10, 2, 2, 3.14, 1); q = a(2.4, -2.4); S.loot(q[0], 0, q[1], 'coffre', 0, 2);
      a = house(16, -4, 1, 2, -1.57); q = a(0, -2); S.loot(q[0], 0, q[1], 'casier', 0); a = house(-1, 20, 2, 1, 3.3, 1); q = a(-2, 0); S.loot(q[0], 0, q[1], 'caisse', 0, 1); a = house(-26, -2, 1, 1, 1.4); S.loot(...[a(0, -.6)].flatMap(v => [v[0], 0, v[1]]), 'casier', 0);
      { const p = put('tour', 3, -14, 0); for (const [x, z, w, d] of [[-2.7, 0, .7, 6], [2.7, 0, .7, 6], [0, -2.7, 6, .7], [-1.95, 2.7, 2, .7], [1.95, 2.7, 2, .7]]) { const v = S.pt(3 + x, -14 + z); this.phys.box(v[0], v[1], w / 2, d / 2, S.yaw, S.by - 1, S.by + 12.6); } const v = S.pt(3, -11.3); this.phys.box(v[0], v[1], 1, .35, S.yaw, S.by + 2.7, S.by + 12.6); void p; }
      for (const k in MU) this.inst(M.ruines.parts[k], MU[k], M.ruines.mat); S.loot(3, 0, -14.9, 'coffre', 0, 3);
      S.post(1, 0, 0, 1.25, .9, '#8a8072', { k: 't', d: 24 }); S.add(cyl(1, 14), '#33504f', { p: [1, .92, 0], s: [.9, .06, .9], k: 'm' }); // puits
      for (let i = 0; i < 5; i++) S.post(-20 + i * 9, 0, 13.5 - i * .4, .09, 3.6, '#7e7060', { no: 1, k: 'w' });
      S.done();
    }
    if (ici('rig')) { // Plateforme sur pieds
      const S = this.site('rig', .35), D = 9;
      for (const x of [-9, 9]) for (const z of [-7, 7]) { S.post(x, -2, z, 1.25, D + 2, HULL, { d: 16, k: 'p' }); S.add(cyl(1.04, 16), '#e9e0cb', { k: 'p', p: [x, 3.4, z], s: [1.3, 1.6, 1.3] }); S.add(cyl(1.1, 16), RUST2, { p: [x, .3, z], s: [1.7, 1.4, 1.7] }); for (let i = 0; i < 14; i++) S.add(sph(6), R() < .5 ? '#d8cdb8' : '#5d6b46', { p: [x + Math.cos(i) * 1.28, .8 + R() * 1.7, z + Math.sin(i) * 1.28], s: .12 + R() * .14 }); }
      const br = (a, b) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), m = A.clone().add(B).multiplyScalar(.5), d = B.clone().sub(A), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); S.add(cyl(1, 8), '#c25a48', { p: m.toArray(), s: [.24, d.length(), .24], r: [e.x, e.y, e.z], k: 'p' }); };
      br([-9, 3.5, -7], [9, 8.5, -7]); br([9, 3.5, -7], [-9, 8.5, -7]); br([-9, 3.5, 7], [-9, 8.5, -7]); br([9, 3.5, 7], [9, 8.5, -7]);
      S.box(0, D, -1.5, 24, .5, 19, '#b5b0a4', { k: 'm' }); S.box(-5, D, 9.5, 14, .5, 3, '#b5b0a4', { k: 'm' });
      S.ramp(15.5, 0, 14, 15.5, 4.6, 2, 2.4, '#8b5a46'); S.box(15.5, 4.2, .4, 3, .4, 3.2, '#b5b0a4', { k: 'm' }); for (const x of [14.2, 16.8]) S.post(x, 0, .4, .16, 4.2, '#a83a2b'); S.ramp(13.9, 4.6, .4, 15.5, 4.6, .4, 2.8, '#b5b0a4', { k: 'm' }); S.ramp(15.5, 4.6, -1, 15.5, 9.5, -12.6, 2.4, '#8b5a46'); S.box(14, D, -13.6, 5.2, .5, 3.2, '#b5b0a4', { k: 'm' }); S.box(11, D, -12, 3, .5, 3, '#b5b0a4', { k: 'm' });
      for (let i = -11; i <= 11; i += 2) { S.add(cyl(1, 5), '#e0b04c', { p: [i, D + 1.05, -10.8], s: [.04, 1.1, .04] }); if (Math.abs(i) < 9) S.add(cyl(1, 5), '#e0b04c', { p: [-11.9, D + 1.05, i - 1.5], s: [.04, 1.1, .04] }); } S.add(cyl(1, 5), '#e0b04c', { p: [-1, D + 1.6, -10.8], s: [.05, 21, .05], r: [0, 0, 1.57] }); S.add(cyl(1, 5), '#e0b04c', { p: [-11.9, D + 1.6, -1.5], s: [.05, 18, .05], r: [1.57, 0, 0] });
      S.box(-6.5, D + .5, -6.5, 7, 3, 5, PALE, { k: 'p' }); S.box(-6.5, D + 3.5, -6.5, 7.6, .25, 5.6, HULL, { k: 'p' }); for (let i = 0; i < 4; i++) S.add(box(), '#22383a', { p: [-9 + i * 1.7, D + 2.3, -3.97], s: [1.1, .8, .08], k: 'm' });
      this.container(S, -7.5, D + .5, 1.5, 1.57, '#3f8d8a', true); this.container(S, 4, D + .5, -7, 1.4, '#d8a13e'); 
      S.post(8.5, D + .5, 3.5, .9, 4.5, '#d8a13e', { k: 'p' }); S.add(box(), '#d8a13e', { p: [2.8, D + 7.2, 6.8], s: [.8, .8, 15], r: [-.22, -1.05, 0], k: 'p' }); S.add(cyl(1, 5), '#222', { p: [-3.4, D + 5, 10.4], s: [.04, 8, .04] });
      S.add(lathe([[0, 0], [.5, .1], [.5, 3.5], [.3, 9], [.12, 13]], 4), '#c25a48', { p: [6, D + .5, -1.5], s: [2, 1, 2], k: 'p' });
      S.loot(-6.8, D + .6, 1.5, 'arme', 1.57, 3); S.loot(-1, D + .5, -8.5, 'coffre', 0, 3); S.loot(9, D + .5, -8.2, 'caisse', .4, 2); S.loot(-9.5, D + .5, 9.4, 'caisse', 1.2, 2); S.loot(-3, 0, 0, 'coffre', .5, 1); S.loot(3, 0, -9, 'casier', 2);
      S.done();
    }
    if (ici('whale')) { // Ossuaire de baleines
      const S = this.site('whale', .9), BN = '#ddd3bd', B2 = '#c5b79c';
      const R0 = [], V0 = [], put = (l, x, y, z, ry, sc, rz = 0) => { const q = S.pt(x, z); l.push({ x: q[0], y: S.by + y, z: q[1], ry: S.yaw + ry, rz, s: sc, c: '#fff' }); };
      const whale = (x, z, ry, L, k) => {
        const c = Math.cos(ry), s = Math.sin(ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], n = 14;
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1), r = k * (2.2 + 2.9 * Math.sin(Math.PI * (t * .85 + .1))), zz = (t - .5) * L; let q = at(0, zz); put(V0, q[0], r * 1.58, q[1], ry, k * 2);
          if (i % 7 === 5) continue; for (const sd of [-1, 1]) { put(R0, q[0], r * .62, q[1], ry, [sd * r, r * 1.02, r * .95]); const f = at(sd * r * .72, zz), w = S.pt(f[0], f[1]); this.phys.cyl(w[0], w[1], .3 * k, S.by - 1, S.by + 1.6 * k); }
        }
        const q = at(0, -L / 2 - 2.9 * k), w = S.pt(q[0], q[1]), m = part('os', 'crane'); m.position.set(w[0], S.by - .15 * k, w[1]); m.rotation.y = S.yaw + ry; m.scale.setScalar(k * 1.15); this.scene.add(m); this.phys.cyl(w[0], w[1], 1.5 * k, S.by - 1, S.by + 1.8 * k); const e = at(0, -L / 2 - 5.8 * k), v = S.pt(e[0], e[1]); this.phys.cyl(v[0], v[1], .55 * k, S.by - 1, S.by + .8 * k);
      };
      whale(0, -2, 0, 24, 1); whale(16, 12, 1.9, 13, .55); whale(-17, -8, -.7, 11, .5); this.inst(M.os.parts.cote, R0.filter(q => q.s[0] > 0), M.os.mat); this.inst(M.os.parts.cote, R0.filter(q => q.s[0] < 0), M.os.mat); this.inst(M.os.parts.vertebre, V0, M.os.mat);
      S.loot(0, 0, 0, 'coffre', .2, 2); S.loot(.6, 0, 7.5, 'casier', 1); S.loot(-15, 0, -7, 'caisse', .4, 1); S.loot(14, 0, 13, 'casier', 2); S.loot(6, 0, -15, 'corps', .7, 1); S.done();
    }
    if (ici('dorsale')) { // Dorsale : nœuds de données
      const S = this.site('dorsale', .2);
      S.box(0, 0, 0, 7, .6, 7, '#46504f'); S.post(0, .6, 0, 1.8, 6.5, '#6f938d', { d: 24, k: 'p', tp: .9 }); for (let i = 0; i < 5; i++) S.add(tor(1.78, .1, TAU, 24), i % 2 ? '#9ff0dc' : '#2b3938', { p: [0, 1.6 + i * 1.15, 0], r: [1.57, 0, 0], k: i % 2 ? 'g' : 'm' }); S.add(sph(20), '#6f938d', { p: [0, 7, 0], s: [1.65, 1.1, 1.65], k: 'p' }); S.ramp(0, 0, 6, 0, .6, 3.4, 2.4, '#59605a');
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU + .2, r = 12 + (i % 3) * 3.5, x = Math.cos(a) * r, z = Math.sin(a) * r;
        S.add(cap(1, 3.4, 14), i % 2 ? '#7fa39c' : '#b5ad94', { kk: 1, p: [x, .85, z], r: [1.57, -a + Math.PI / 2, 0, 'YXZ'], k: 'p' }); const q = S.pt(x, z); this.phys.box(q[0], q[1], .95, 2.6, .2 - a + Math.PI / 2, S.by - 1, S.by + 1.85); for (const e of [-1, 0, 1]) S.add(tor(1.02, .07, TAU, 18), e ? '#33403f' : '#9ff0dc', { p: [x + Math.cos(a) * e * 1.2, .85, z + Math.sin(a) * e * 1.2], r: [0, -a + Math.PI / 2, 0], k: e ? 'm' : 'g' });
        for (let k = 0; k < 2; k++) S.add(tube([[Math.cos(a) * 3, .3, Math.sin(a) * 3], [Math.cos(a + .2 * (k ? 1 : -1)) * r * .45, .15, Math.sin(a + .2 * (k ? 1 : -1)) * r * .45], [Math.cos(a - .1) * r * .7, .28, Math.sin(a - .1) * r * .7], [x - Math.cos(a) * 2.6, .85, z - Math.sin(a) * 2.6]], .13, 18, 6), k ? '#2c3534' : '#4b3f55');
        S.add(tube([[x + Math.cos(a) * 2.6, .85, z + Math.sin(a) * 2.6], [Math.cos(a + .1) * (r + 6), .2, Math.sin(a + .1) * (r + 6)], [Math.cos(a - .08) * (r + 13), .1, Math.sin(a - .08) * (r + 13)], [Math.cos(a) * (r + 22), -.7, Math.sin(a) * (r + 22)]], .2, 18, 6), '#2c3534');
        if (i % 2) S.loot(x + Math.cos(a + 1.57) * 1.9, 0, z + Math.sin(a + 1.57) * 1.9, i === 5 ? 'coffre' : 'caisse', a, i === 5 ? 2 : 1);
      } S.loot(-2.6, .6, 0, 'coffre', 1.57, 2); S.done();
    }
    if (ici('bouchots')) { // Bouchots : rangées de pieux
      const S = this.site('bouchots', .1);
      for (let r = 0; r < 7; r++) for (let i = 0; i < 13; i++) { if (R() < .13) continue; const x = -18 + r * 6 + R() * .5, z = -18 + i * 3 + R() * .5, h = 2.6 + R() * 1.5; S.add(cyl(.8, 9), '#8c7b6a', { k: 'w', p: [x, h / 2 - .2, z], s: [.17, h + .4, .17], r: [(R() - .5) * .14, 0, (R() - .5) * .14] }); S.add(cap(.3, .7, 8), R() < .5 ? '#22282f' : '#2f3037', { p: [x, .8 + R() * .3, z], s: [1, 1 + R() * .4, 1] }); const q = S.pt(x, z); this.phys.cyl(q[0], q[1], .3, S.by - 1, S.by + h); }
      const boat = (x, z, ry, col) => { S.box(x, 0, z, 2.6, .5, 7, '#a59c8b', { ry, k: 'w' }); for (const a of [-1, 1]) S.box(x + a * 1.3 * Math.cos(ry), 0, z - a * 1.3 * Math.sin(ry), .14, 1, 7, col, { ry, no: 1, k: 'p' }); S.box(x - 2.4 * Math.sin(ry), .5, z - 2.4 * Math.cos(ry), 1.6, 2, 1.6, PALE, { ry, k: 'p' }); };
      boat(9, 21, .7, HULL); boat(-14, 22, -.5, OXY); S.loot(9.6, .5, 21.8, 'caisse', .7, 1); S.loot(-14.6, .5, 22.8, 'casier', -.5, 1); S.loot(-3, 0, 0, 'coffre', 0, 1); S.loot(15, 0, -9, 'casier', 1); S.loot(-9, 0, -14, 'corps', 1); S.done();
    }
    if (ici('sub')) { // Sous-marin en deux tronçons
      const S = this.site('sub', 1.1), H = '#5f7f80', prof = L => lathe([[0, 0], [1.5, .5], [2.9, 2], [3.6, 4.5], [3.8, 8], [3.8, L]], 22);
      S.add(prof(17), H, { p: [0, 2.2, 20], r: [-1.57, 0, 0], k: 'p' }); S.add(prof(15), H, { p: [-1.5, 1.9, -19], r: [1.57, .1, 0], k: 'p' });
      for (const [z, r] of [[3.2, 1], [-4.2, 1]]) { S.add(new T.CircleGeometry(3.7, 22), '#1b2425', { p: [z < 0 ? -1.4 : 0, z < 0 ? 1.9 : 2.2, z] }); for (const k of [3.7, 2.6]) S.add(tor(k, .12, TAU, 22), '#8d6b3e', { p: [z < 0 ? -1.4 : 0, z < 0 ? 1.9 : 2.2, z + (z < 0 ? .05 : -.05)], k: 'm' }); }
      let q = S.pt(0, 10.8); this.phys.box(q[0], q[1], 3.4, 7.7, 1.1, S.by - 2, S.by + 5.7); q = S.pt(-1.5, -11.2); this.phys.box(q[0], q[1], 3.4, 7.2, 1.1, S.by - 2, S.by + 5.4);
      S.box(0, 5.6, 9.5, 2, 3.3, 5, '#5a7778', { k: 'p' }); S.add(cyl(1, 8), '#8d6b3e', { p: [0, 10.4, 9], s: [.13, 3.4, .13], k: 'm' }); for (const x of [-2.4, 2.4]) S.add(box(), '#5a7778', { p: [x, 7.8, 9.5], s: [3, .16, 1.4], k: 'm' });
      S.ramp(6.8, 0, 16, 2, 5.7, 14.5, 1.8, '#80523f'); for (let i = 0; i < 4; i++) S.add(box(), '#8d6b3e', { p: [-1.5 + Math.cos(i * 1.57 + .7) * 1.4, 2 + Math.sin(i * 1.57 + .7) * 1.4, -20.6], s: [2.6, .7, .16], r: [.4, 0, i * 1.57 + .7], k: 'm' });
      S.loot(0, 0, -1, 'coffre', .3, 3); S.loot(-3.4, 0, 1.4, 'arme', 1.2, 2); S.loot(.4, 5.7, 5, 'caisse', .2, 2); S.loot(7, 0, -12, 'corps', 1, 1); S.loot(-8, 0, 8, 'casier', 2); S.done();
    }
    for (const p of this.PS) if (SITES[p.id]) { const S = this.site(p.id, { station: .3, iglous: -.4, cathedrale: 0, temple: .35, galion: .7, pilotis: -.3, cratere: 0, orgues: .4, fonderie: .25 }[p.id]); SITES[p.id](this, S); S.done(); }
  }
  inst(geo, list, mat, sh = true) {
    if (!list.length) return; if (Array.isArray(list[0].s) && list[0].s[0] < 0) geo = mirror(geo); const im = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(), c = new T.Color();
    list.forEach((l, i) => { o.position.set(l.x, l.y, l.z); o.rotation.set(l.rx || 0, l.ry, l.rz || 0); if (Array.isArray(l.s)) o.scale.set(Math.abs(l.s[0]), l.s[1], l.s[2]); else o.scale.setScalar(l.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(l.c).multiplyScalar(l.g || 1)); }); im.castShadow = sh; im.receiveShadow = true; im.computeBoundingSphere(); this.scene.add(im); return im;
  }
  free(x, z, m) { return !POIS.some(p => Math.hypot(p.x - x, p.z - z) < p.r * m) && !EXITS.some(p => Math.hypot(p.x - x, p.z - z) < 12) && !SPAWNS.some(p => Math.hypot(p[0] - x, p[1] - z) < 7); }
  scatter() {
    const R = rng(21), inst = (...a) => this.inst(...a), RO = M.roches, rk = {}, NG = Math.ceil(6 * K1), Q2 = K1 * K1, cel = (x, z) => clamp((x + 30 * NG) / 60 | 0, 0, NG - 1) + NG * clamp((z + 30 * NG) / 60 | 0, 0, NG - 1), G36 = () => Array.from({ length: NG * NG }, () => []); let n = 0;
    for (let i = 0; i < 1500 * Q2 && n < 240 * Q2; i++) { const x = (R() - .5) * 360 * K1, z = (R() - .5) * 360 * K1, h = height(x, z); if (h < -6 || !this.free(x, z, 1.05) || fbm(x * .03, z * .03 + 30, 2) < .46) continue; n++; const s = R() < .2 ? 1.8 + R() * 2.6 : .4 + R() * R() * 1.6, k = cel(x, z); (rk[k] = rk[k] || []).push({ x, y: h + s * .1, z, s: [s * (.9 + R() * .4), s * (.8 + R() * .5), s], ry: R() * 6, rx: (R() - .5) * .4, c: (MAP.roche ? MAP.roche.c : ['#fff', '#e6dccf', '#d6d2cc', '#f3e2d2'])[R() * 4 | 0], g: MAP.roche ? MAP.roche.g : 1.45 }); if (climat(x, z)[0] > .5) Object.assign(rk[k][rk[k].length - 1], { c: '#cfe4f5', g: 3.2 }); if (s > .7) this.phys.cyl(x, z, s * .82, h - 2, h + s * .72); }
    for (const k in rk) inst(RO.parts['roche' + (k % 3)], rk[k], RO.mat);
    const sp = []; for (let i = 0; i < 90 * Q2 && sp.length < 16 * Q2; i++) { const x = (R() - .5) * 290 * K1, z = (R() - .5) * 290 * K1, h = height(x, z); if (!this.free(x, z, 1.35) || h < -3 || this.spots.some(s => Math.hypot(s.x - x, s.z - z) < 5)) continue; const s = 1.5 + R() * 1.5; sp.push({ x, y: h, z, s: [s, s * (.9 + R() * .5), s], ry: R() * 6, c: MAP.roche ? MAP.roche.c[1] : '#f0e4d6', g: MAP.roche ? MAP.roche.g : 1.4 }); this.phys.cyl(x, z, s * 1.02, h - 2, h + s * 4); } { const g = G36(); for (const q of sp) g[cel(q.x, q.z)].push(q); g.forEach(q => inst(RO.parts.aiguille, q, RO.mat)); }
    // laminaires ondulantes
    const bl = new Geo(); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + (k % 2) * .3, H = .35 + (k % 4) * .24, Ln = 1.1 + (k % 3) * .45, pos = [], ix = []; for (let j = 0; j <= 6; j++) { const t = j / 6, w = .075 * Math.pow(Math.sin(Math.PI * (t * .93 + .05)), .6), o = .04 + Ln * Math.pow(t, 1.35), y = .03 + H * Math.sin(Math.PI * Math.min(1, t * 1.12)) * (1 - t * .25), wv = Math.sin(j * 1.9 + k * 2) * .035, cu = a + Math.sin(t * 3 + k) * .28 * t; for (const s of [-1, 0, 1]) pos.push(Math.cos(cu) * o - Math.sin(cu) * w * s, y + (s ? wv * s : -.018), Math.sin(cu) * o + Math.cos(cu) * w * s); if (j < 6) { const q = j * 3; ix.push(q, q + 1, q + 3, q + 1, q + 4, q + 3, q + 1, q + 2, q + 4, q + 2, q + 5, q + 4); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); bl.add(g, '#fff', { ao: .5 }); } bl.add(sph(8), '#8a7a50', { s: [.09, .06, .09] });
    const km = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: T.DoubleSide }); km.onBeforeCompile = s => { s.uniforms.uT = U.uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec4 q=instanceMatrix*vec4(0.,0.,0.,1.);float k=position.y*position.y*.1;transformed.x+=sin(uT*1.6+q.x+position.y*2.)*k;transformed.z+=cos(uT*1.3+q.z)*k;}'); };
    const kl = G36(); this.kelp = [];
    for (let i = 0; i < 900 * Q2; i++) { const x = (R() - .5) * 340 * K1, z = (R() - .5) * 340 * K1, h = height(x, z); if (h < -4 || h > 5 || !this.free(x, z, .75) || fbm(x * .06 + 50, z * .06, 3) < .5 || MAP.algue === null || climat(x, z)[0] > .3) continue; for (let k = 0; k < 2; k++) { const a = x + (R() - .5) * 3, b = z + (R() - .5) * 3; kl[cel(a, b)].push({ x: a, y: height(a, b) - .05, z: b, s: .9 + R() * 1.1, ry: R() * 6, c: (MAP.algue || ['#8a9142', '#a08c40', '#7c8440', '#a5603e', '#b0823a'])[R() * 5 | 0] }); } this.kelp.push([x, z]); }
    { const g = bl.geom(); kl.forEach(l => { const m = l.length && inst(g, l, km, false); if (m) m.userData.petit = 1; }); }
    // coraux et coquillages
    const cl = G36(); for (let i = 0; i < 300 * Q2; i++) { const x = (R() - .5) * 330 * K1, z = (R() - .5) * 330 * K1, h = height(x, z); if (h < -4 || !this.free(x, z, .6) || MAP.corail === null || climat(x, z)[0] > .3) continue; cl[cel(x, z)].push({ x, y: h - .06, z, s: .5 + R() * 1.1, ry: R() * 6, c: ['#e8897a', '#f0b796', '#f3ead9', '#c98aa4', '#edc983'][R() * 5 | 0] }); } cl.forEach(l => { const m = inst(M.corail.parts.all, l, M.corail.mat, false); if (m) m.userData.petit = 1; });
    if (MAP.corail === 'geant') { const g = G36(); for (let i = 0; i < 260 * Q2; i++) { const x = (R() - .5) * 310 * K1, z = (R() - .5) * 310 * K1, h = height(x, z); if (h < -4.5 || h > 5 || !this.free(x, z, .95) || fbm(x * .03 + 5, z * .03, 2) < .5 || climat(x, z)[0] > .3) continue; const s = 2.2 + R() * 4.6; g[cel(x, z)].push({ x, y: h - .2, z, s: [s, s * (.9 + R() * .5), s], ry: R() * 6, c: ['#ff6f7d', '#ff9a4a', '#ffd45a', '#c56be0', '#5fd6c8', '#ff86b8'][R() * 6 | 0], g: 1.5 }); if (s > 3) this.phys.cyl(x, z, s * .26, h - 1, h + s * .5); } g.forEach(l => inst(M.corail.parts.all, l, M.corail.mat)); }
    if (MAP.palmes) { const [tr, fe] = palmier(), l = []; for (let i = 0; i < 500 * Q2 && l.length < 95 * Q2; i++) { const x = (R() - .5) * 300 * K1, z = (R() - .5) * 300 * K1, h = height(x, z); if (h < 2.2 || !this.free(x, z, 1)) continue; if (MAP.climats) { const [n, j] = climat(x, z); if (n > .2 || j < .5 && R() < .75) continue; } l.push({ x, y: h, z, s: .85 + R() * .6, ry: R() * 6, rz: (R() - .5) * .16, c: '#fff' }); this.phys.cyl(x, z, .3, h - 1, h + 4); } const g = G36(); for (const q of l) g[cel(q.x, q.z)].push(q); g.forEach(q => { inst(tr, q, MAT.w); inst(fe, q, km); }); }
  }
  far() { if (MAP.colosse) return; // silhouettes échouées au large
    const G = new Geo(), ship = (x, z, ry, s, sink) => { const c = '#4a5552', m = new T.Matrix4().compose(new T.Vector3(x, -9 - sink, z), new T.Quaternion().setFromEuler(new T.Euler(.05, ry, .13)), new T.Vector3(s, s, s)), a = (g, p, q, r = [0, 0, 0]) => G.add(g, c, { m: m.clone().multiply(new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...q))) }); a(box(), [0, 5, 0], [12, 14, 60]); a(cone(4), [0, 6, 36], [8.5, 14, 8.5], [1.57, 0, 0]); a(box(), [0, 17, -20], [11, 12, 9]); a(cyl(), [0, 27, -21], [2, 9, 2]); a(cyl(), [0, 20, 12], [.5, 20, .5]); a(cyl(), [0, 22, 16], [.4, 18, .4], [.9, 0, 0]); };
    ship(-270, -190, .6, 1.4, 2); ship(250, 230, 2.2, 1.2, 1); ship(310, -120, -.5, 1.6, 6); ship(-240, 240, 1.4, 1.1, 0); const R = rng(4); if (MAP.loin === 'icebergs') for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + R() * .2, r = 260 + R() * 160, h = 26 + R() * 60; G.add(pic(R), i % 2 ? '#dff1fb' : '#b9dcef', { p: [Math.cos(a) * r, h / 2 - 16, Math.sin(a) * r], r: [(R() - .5) * .3, R() * 6, (R() - .5) * .3], s: [h * (.6 + R() * .5), h, h * (.5 + R() * .5)] }); } if (MAP.loin === 'iles') for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R() * .4, r = 290 + R() * 140, h = 18 + R() * 40; G.add(sph(16), i % 2 ? '#5f8a5a' : '#7da06a', { p: [Math.cos(a) * r, -14, Math.sin(a) * r], s: [h * 2, h, h * 1.7] }); } if (MAP.loin === 'volcan') { G.add(lathe([[260, -20], [150, 40], [80, 100], [44, 148], [30, 150], [22, 138]], 30), '#2e2729', { p: [150, 0, -440] }); G.add(cyl(1, 20), '#ff6a20', { p: [150, 140, -440], s: [27, 2, 27], k: 'g' }); for (const o of [-.5, .1, .6]) G.add(tube([[150 + o * 40, 146, -404], [150 + o * 90, 100, -356], [150 + o * 150, 40, -290], [150 + o * 190, -10, -220]], 3.4, 30, 6), '#ff5a18', { k: 'g' }); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = 300 + R() * 90, h = 24 + R() * 50; G.add(pic(R), '#332b2e', { p: [Math.cos(a) * r, h / 2 - 18, Math.sin(a) * r], s: [h * .8, h, h * .8] }); } } { const g = G.build(false); g.scale.set(K1, K1, K1); g.userData.loin = 1; this.scene.add(g); }
  }
  // neige ou cendres autour de la caméra
  meteo() {
    if (!MAP.meteo) return; const n = MAP.meteo === 'neige', N = 900, p = new Float32Array(N * 3), R = rng(2); for (let i = 0; i < p.length; i++) p[i] = R(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); this.fl = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.uT, c1: { value: new T.Color(n ? '#ffffff' : '#ffb25a') }, c2: { value: new T.Color(n ? '#eaf4ff' : '#4a4346') } }, vertexShader: `uniform float uT;varying float a;varying float k;void main(){vec3 B=vec3(44.,24.,44.),v=position*B;v+=vec3(${n ? '1.7' : '1.1'},${n ? '-2.2' : '.9'},.6)*uT;v.x+=sin(uT*.9+position.y*40.)*.8;v.z+=cos(uT*.7+position.x*40.)*.8;v=mod(v-cameraPosition,B)-B*.5+cameraPosition;vec4 q=viewMatrix*vec4(v,1.);float d=-q.z;a=smoothstep(22.,14.,d)*smoothstep(.4,1.6,d);k=step(.72,fract(position.x*91.));gl_PointSize=clamp((${n ? '46.' : '34.'}+30.*position.z)/max(d,.5),1.5,14.);gl_Position=projectionMatrix*q;}`, fragmentShader: `uniform vec3 c1,c2;varying float a;varying float k;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(mix(c2,c1,${n ? '.7' : 'k'}),a*smoothstep(.5,.15,r)*${n ? '.85' : 'mix(.6,1.,k)'});
      #include <colorspace_fragment>
      }` })); this.fl.frustumCulled = false; this.fl.renderOrder = 6; this.scene.add(this.fl);
  }
  dispose() { this.root.remove(this.scene); const own = new Set([...Object.values(MAT), this.tm]); this.scene.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry && (own.has(o.material) || o.material.isShaderMaterial)) o.geometry.dispose(); }); if (this.env) this.env.dispose(); this.pm.dispose(); if (this.sun.shadow.map) this.sun.shadow.map.dispose(); this.wu.uH.value.dispose(); }
  chaud(p) { return MAP.feu && p.y < height(p.x, p.z) + .35 && height(p.x, p.z) > this.level - .2 ? lave(p.x, p.z) : 0; }
  // au-delà de la brume on ne dessine plus rien : indispensable sur les cartes géantes
  trier() { const b = new T.Box3(), s = new T.Sphere(); this.scene.updateMatrixWorld(true); this.vus = []; for (const o of this.scene.children) { if (o.isLight || o === this.dome || o === this.sea || o === this.fl || o.userData.loin || !(o.isMesh || o.isGroup)) continue; if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); s.copy(o.boundingSphere); } else { b.setFromObject(o); if (b.isEmpty()) continue; b.getBoundingSphere(s); } this.vus.push([o, s.center.x, s.center.z, s.radius, o.userData.petit]); } this.vt = 0; }
  voir(p) { if (this.fl && MAP.climats) this.fl.visible = climat(p.x, p.z)[0] > .5; const q = this.lod || 1, L = Math.min(560 * q, 2 / this.wx.fog * q); this.lim = L; for (const v of this.vus) v[0].visible = Math.hypot(v[1] - p.x, v[2] - p.z) < (v[4] ? Math.min(L, 105 * q) : L) + v[3]; }
  follow(p) { if (--this.vt < 0) { this.vt = 14; this.voir(p); } const d = this.su.sd.value; const s = 38 * 2 / 1536; const x = Math.round(p.x / s) * s, z = Math.round(p.z / s) * s; this.sun.target.position.set(x, p.y, z); this.sun.position.set(x + d.x * 95, p.y + d.y * 95, z + d.z * 95); this.dome.position.set(p.x, 0, p.z); if (this.rotors) for (const r of this.rotors) if (r.visible) r.rotation.z = U.uT.value * r.userData.v; }
  setLevel(y) { this.level = U.uW.value = y; this.sea.position.y = y; }
  inKelp(p) { for (const k of this.kelp) if (Math.abs(k[0] - p.x) < 2 && Math.abs(k[1] - p.z) < 2) return true; return false; }
}
