// Arcs et armes assemblés à partir de formes, habillés avec les matières cuites des armes d'origine
import * as T from 'three';
import { TAU, clamp, lerp, box, sph, cyl, cap, tor, rbox, lathe, tube } from './util.js';
import { M, pbr } from './assets.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// zones unies des atlas (sur 512) ; dernier champ : sens du fil
const R = {
  tromblon: { bois: [28, 70, 160, 126, 0], laiton: [38, 332, 92, 374, 0], acier: [12, 162, 105, 196, 0], noir: [184, 60, 206, 130, 1] },
  harpon: { bois: [290, 108, 334, 194, 1], laiton: [332, 436, 376, 474, 0], acier: [312, 238, 402, 338, 0], noir: [254, 463, 314, 485, 0], peint: [8, 166, 48, 196, 0] },
  cloueuse: { peint: [12, 64, 84, 138, 0], noir: [380, 150, 408, 330, 1], acier: [332, 12, 356, 120, 1], laiton: [132, 446, 176, 466, 0] }
};
export const addZones = (n, z) => { R[n] = { ...(R[n] || {}), ...z }; };
R.tromblon.peintr = [486, 326, 506, 346, 0];
const mats = {}; export const atlas = n => mats[n] || (mats[n] = (() => { const t = M[n].tex, m = pbr(t.a, t.n, t.o); m.vertexColors = true; m.side = T.DoubleSide; return m; })());
const _q = new T.Quaternion(), _e = new T.Euler(), _m = new T.Matrix4(), _n = new T.Matrix3(), _v = V(), _c = new T.Color();
export class Bld {
  constructor(at) { this.at = at; this.p = []; this.n = []; this.u = []; this.c = []; }
  add(g, reg, o = {}) {
    if (!g.attributes.normal) g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, I = g.index, s = typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s || [1, 1, 1], r = R[this.at][reg] || R[this.at].acier, ct = I ? I.count : P.count;
    _m.compose(_v.fromArray(o.p || [0, 0, 0]).clone(), _q.setFromEuler(_e.set(...(o.r || [0, 0, 0]), (o.r && o.r[3]) || 'XYZ')), V(...s)); _n.getNormalMatrix(_m); _c.set(o.c || '#fff'); if (o.k) _c.multiplyScalar(o.k); g.computeBoundingBox();
    const lo = g.boundingBox.min.toArray().map((v, i) => v * s[i]), ex = g.boundingBox.max.toArray().map((v, i) => Math.max(1e-4, v * s[i] - lo[i])), D = 620;
    for (let t = 0; t < ct; t += 3) {
      const id = [0, 1, 2].map(q => I ? I.getX(t + q) : t + q), a = id.map(i => [P.getX(i) * s[0], P.getY(i) * s[1], P.getZ(i) * s[2]]), e = [0, 1, 2].map(q => a[1][q] - a[0][q]), f = [0, 1, 2].map(q => a[2][q] - a[0][q]), nn = [Math.abs(e[1] * f[2] - e[2] * f[1]), Math.abs(e[2] * f[0] - e[0] * f[2]), Math.abs(e[0] * f[1] - e[1] * f[0])], ax = nn[0] >= nn[1] && nn[0] >= nn[2] ? [1, 2] : nn[1] >= nn[2] ? [0, 2] : [0, 1];
      if (ex[ax[0]] < ex[ax[1]]) ax.reverse(); if (r[4]) ax.reverse(); // le plus long suit le fil
      for (let q = 0; q < 3; q++) {
        const uv = [0, 1].map(k => { const w = r[k + 2] - r[k], L = Math.min(w, ex[ax[k]] * D); return (r[k] + (a[q][ax[k]] - lo[ax[k]]) / ex[ax[k]] * L) / 512; }); this.u.push(uv[0], uv[1]);
        _v.fromBufferAttribute(P, id[q]).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(N, id[q]).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z); this.c.push(_c.r, _c.g, _c.b);
      }
    } return this;
  }
  // raccourcis : barre le long de z, bloc
  z(r, z0, z1, reg, o = {}) { const p = o.p || [0, 0]; return this.add(cyl(o.t || 1, o.d || 16), reg, { ...o, p: [p[0], p[1], (z0 + z1) / 2], r: [-Math.PI / 2, 0, 0], s: [r, Math.abs(z1 - z0), r] }); }
  b(x, y, z, w, h, d, reg, o = {}) { return this.add(rbox(w, h, d, o.e || Math.min(w, h, d) * .22), reg, { ...o, p: [x, y, z] }); }
  geom() { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); g.computeBoundingSphere(); return g; }
  mesh() { const m = new T.Mesh(this.geom(), atlas(this.at)); m.castShadow = m.receiveShadow = true; return m; }
}
// lame souple le long d'une courbe [y, z] : largeur w(t), épaisseur h(t)
export function sweep(pts, w, h, seg = 22, sg = 1) {
  const C = new T.CatmullRomCurve3(pts.map(p => V(0, p[0], p[1]))), pos = [], ix = [], K = 8;
  for (let i = 0; i <= seg; i++) { const t = i / seg, p = C.getPoint(t), d = C.getTangent(t), W = w(t) / 2, H = h(t) / 2; for (let k = 0; k < K; k++) { const a = k / K * TAU + TAU / 16, cx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), .55) * W, cz = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), .55) * H; pos.push(cx, (p.y - d.z * cz) * sg, p.z + d.y * cz); } }
  for (let i = 0; i < seg; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K; sg > 0 ? ix.push(a, b, a + K, b, b + K, a + K) : ix.push(a, a + K, b, b, a + K, b + K); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const glow = c => new T.MeshBasicMaterial({ color: c }), cache = {}, once = (k, f) => cache[k] || (cache[k] = f());
// ---- flèche, pointe vers -Z, encoche à l'origine
export function makeArrow(kind) {
  const m = new T.Mesh(once('fl', () => { const b = new Bld('tromblon'); b.z(.0055, 0, -.62, 'bois', { d: 7, k: 1.7 }); b.add(new T.ConeGeometry(1, 1, 4), 'acier', { p: [0, 0, -.655], r: [-Math.PI / 2, 0, 0], s: [.017, .08, .007], k: 2 }); b.z(.009, -.6, -.63, 'laiton', { d: 8 }); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + Math.PI / 2; b.add(box(), 'laiton', { p: [Math.cos(a) * .017, Math.sin(a) * .017, -.075], r: [0, 0, a], s: [.028, .0025, .11], c: i ? '#fff3dc' : '#ff5a3a', k: 1.5 }); } return b.geom(); }), atlas('tromblon')); m.castShadow = true;
  if (kind === 'arcfoudre') { const g = new T.Mesh(sph(10), glow('#a8fff0')); g.scale.set(.02, .02, .07); g.position.z = -.6; m.add(g); }
  return m;
}
// ---- arcs : poignée en z -.2, corde au repos en z ZR, bandée en z ZF
const ZR = -.03, ZF = .33;
function bow(id) {
  const at = id === 'arc' ? 'tromblon' : 'harpon', G = new T.Group(), H = .13, rz = -.2;
  const L = {
    arc: { pts: [[0, 0], [.13, -.02], [.27, .025], [.4, .095], [.475, .105], [.53, .055]], w: t => lerp(.034, .014, t), h: t => lerp(.024, .01, t), reg: 'bois', bend: .5 },
    arcpou: { pts: [[0, 0], [.1, .012], [.22, .055], [.33, .12]], w: t => .038, h: t => lerp(.02, .012, t), reg: 'noir', bend: .3 },
    arcfoudre: { pts: [[0, 0], [.12, -.045], [.27, -.035], [.4, .05], [.48, .12], [.55, .09]], w: t => lerp(.03, .018, t), h: t => lerp(.026, .013, t), reg: 'laiton', bend: .42 }
  }[id], tip = L.pts[L.pts.length - 1], sw = id === 'arcpou' ? L.pts[3] : L.pts[L.pts.length - 2];
  G.add(new T.Mesh(once(id + 'c', () => {
    const b = new Bld(at);
    if (id === 'arc') { b.add(sweep([[-.16, rz], [-.07, rz - .012], [0, rz + .006], [.07, rz - .012], [.16, rz]], t => .036 - .008 * Math.sin(t * Math.PI), t => .036 + .016 * Math.sin(t * Math.PI)), 'bois', { k: 1.25 }); for (let i = 0; i < 9; i++) b.add(tor(.0245, .0062, TAU, 14), 'noir', { p: [0, -.075 + i * .0115, rz + .002], r: [Math.PI / 2, 0, 0], s: [.82, 1.12, 1], k: 2.2 }); for (const s of [-1, 1]) b.add(tor(.021, .005, TAU, 14), 'laiton', { p: [0, s * .135, rz], r: [Math.PI / 2, 0, 0] }); }
    if (id === 'arcpou') { b.add(sweep([[-.2, rz + .015], [-.12, rz - .04], [-.04, rz + .004], [.05, rz - .012], [.13, rz - .055], [.2, rz + .015]], t => .03, t => .034 + .02 * Math.sin(t * Math.PI)), 'peint'); b.b(0, -.045, rz + .014, .034, .1, .042, 'noir'); b.z(.008, rz - .03, rz - .3, 'acier', { p: [0, -.085] }); b.z(.017, rz - .29, rz - .36, 'noir', { p: [0, -.085] }); b.add(tor(.024, .0035, TAU, 20), 'laiton', { p: [.045, .115, rz - .035] }); b.b(.022, .115, rz - .035, .034, .007, .01, 'acier'); for (const s of [-1, 1]) b.b(0, s * .185, rz + .01, .046, .045, .03, 'acier'); b.b(.03, .02, rz - .02, .014, .012, .03, 'laiton'); }
    if (id === 'arcfoudre') { b.add(sweep([[-.17, rz], [-.08, rz - .03], [0, rz + .004], [.08, rz - .03], [.17, rz]], t => .038, t => .04 + .014 * Math.sin(t * Math.PI)), 'acier', { k: 1.2 }); b.b(0, -.04, rz + .012, .036, .1, .04, 'bois'); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.add(tor(.026, .0055, TAU, 16), 'laiton', { p: [0, s * (.082 + i * .015), rz - .018], r: [Math.PI / 2, 0, 0] }); b.add(cap(.022, .05, 12), 'laiton', { p: [0, .02, rz - .045], r: [Math.PI / 2, 0, 0] }); }
    return b.geom();
  }), atlas(at)));
  const limbs = [1, -1].map(s => {
    const g = new T.Group(); g.position.set(0, s * (id === 'arcpou' ? .19 : H), rz + (id === 'arcpou' ? .015 : 0));
    g.add(new T.Mesh(once(id + s, () => { const b = new Bld(at); b.add(sweep(L.pts, L.w, L.h, 22, s), L.reg, { k: L.reg === 'noir' ? 1.8 : 1.15 }); if (id === 'arcpou') { b.add(cyl(1, 24), 'acier', { p: [0, s * tip[0], tip[1]], r: [0, 0, Math.PI / 2], s: [.042, .012, .042] }); b.add(tor(.04, .005, TAU, 24), 'laiton', { p: [0, s * tip[0], tip[1]], r: [0, Math.PI / 2, 0] }); b.add(cyl(1, 10), 'laiton', { p: [0, s * tip[0], tip[1]], r: [0, 0, Math.PI / 2], s: [.012, .045, .012] }); } else { b.add(tor(.012, .004, TAU, 12), 'laiton', { p: [0, s * sw[0], sw[1]], r: [Math.PI / 2, 0, 0] }); b.add(cap(.009, .02, 8), 'laiton', { p: [0, s * tip[0], tip[1]], r: [s * -.8, 0, 0] }); } return b.geom(); }), atlas(at)));
    if (id === 'arcfoudre') for (let i = 0; i < 3; i++) { const o = new T.Mesh(sph(10), glow('#8ffbe8')); o.scale.setScalar(.012 - i * .002); const q = L.pts[1 + i]; o.position.set(0, s * (q[0] + .03), q[1] - .012); g.add(o); }
    const t = new T.Object3D(); t.position.set(0, s * sw[0], sw[1] + (id === 'arcpou' ? .035 : .008)); g.add(t); g.t = t; G.add(g); return g;
  });
  const sm = id === 'arcfoudre' ? glow('#c8fff4') : new T.MeshStandardMaterial({ color: '#e9dfc8', roughness: .7 }), str = [0, 1].map(() => { const m = new T.Mesh(once('cd', () => new T.CylinderGeometry(.0021, .0021, 1, 5)), sm); G.add(m); return m; }), ar = makeArrow(id); G.add(ar); ar.position.x = .014;
  G.traverse(o => { if (o.isMesh) o.castShadow = true; }); const A = V(), B = V(), U = V(0, 1, 0);
  G.userData.draw = (k, on) => { limbs[0].rotation.x = k * L.bend; limbs[1].rotation.x = -k * L.bend; const z = lerp(ZR, ZF, k); limbs.forEach((l, i) => { l.updateMatrix(); A.copy(l.t.position).applyMatrix4(l.matrix); B.set(0, 0, z).sub(A); const s = str[i], n = B.length(); s.position.copy(A).addScaledVector(B, .5); s.quaternion.setFromUnitVectors(U, B.divideScalar(n)); s.scale.y = n; }); ar.position.z = z; ar.visible = on; }; G.userData.draw(0, true); return G;
}
export const nock = k => lerp(ZR, ZF, k);
// ---- les autres
const BUILD = {
  arbalete() {
    const b = new Bld('tromblon'); b.b(0, .005, -.1, .042, .05, .62, 'bois', { k: 1.2 }); b.add(sweep([[-.0, .16], [-.02, .3], [-.055, .43]], t => .04, t => lerp(.05, .11, t)), 'bois', { k: 1.2 }); b.b(0, -.055, .435, .045, .125, .02, 'laiton'); b.b(0, -.075, .15, .032, .1, .04, 'bois', { r: [.35, 0, 0], k: 1.1 }); b.b(0, .036, -.12, .014, .012, .5, 'acier'); b.b(0, .012, -.42, .06, .05, .05, 'laiton'); b.add(tor(.05, .008, TAU, 18), 'acier', { p: [0, 0, -.485], r: [Math.PI / 2, 0, 0] });
    for (const s of [-1, 1]) b.add(sweep([[0, 0], [.1, -.015], [.22, .03], [.32, .1]], t => lerp(.034, .02, t), t => lerp(.02, .01, t), 18, 1), 'acier', { p: [s * .02, .015, -.43], r: [0, 0, -s * Math.PI / 2], k: 1.3 });
    for (const s of [-1, 1]) b.add(cyl(1, 5), 'bois', { p: [s * .165, .035, -.21], r: [0, 0, 0], s: [.001, .001, .001] }); b.z(.018, -.02, .13, 'acier', { p: [0, .085] }); b.z(.023, .1, .15, 'laiton', { p: [0, .085] }); b.z(.023, -.05, -.01, 'laiton', { p: [0, .085] }); for (const z of [.03, .1]) b.b(0, .058, z, .014, .035, .014, 'acier'); b.add(tor(.026, .004, TAU, 14), 'laiton', { p: [0, -.045, .1], r: [0, Math.PI / 2, 0] });
    const G = new T.Group(); G.add(b.mesh()); const sm = new T.MeshStandardMaterial({ color: '#e9dfc8' }); for (const s of [-1, 1]) { const A = V(s * .335, .015, -.33), B = V(0, .046, .02), m = new T.Mesh(new T.CylinderGeometry(.0022, .0022, A.distanceTo(B), 5), sm); m.position.copy(A).lerp(B, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize()); G.add(m); }
    const a = makeArrow(); a.scale.setScalar(.8); a.position.set(0, .05, .01); G.add(a); return G;
  },
  crecelle() {
    const b = new Bld('cloueuse'), dk = '#6b8f92'; b.b(0, .015, -.02, .07, .1, .36, 'peint', { e: .012 }); b.b(0, .072, -.02, .05, .022, .3, 'noir', { k: 2 }); b.z(.026, -.2, -.52, 'acier'); for (let i = 0; i < 9; i++) b.add(tor(.031, .006, TAU, 16), 'noir', { p: [0, 0, -.23 - i * .032], k: 2.4 }); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; b.z(.0085, -.5, -.74, 'acier', { p: [Math.cos(a) * .024, Math.sin(a) * .024], d: 10, k: 1.2 }); } for (const z of [-.53, -.63, -.735]) b.z(.041, z - .008, z + .008, 'laiton', { d: 20 });
    b.add(cyl(1, 28), 'peint', { p: [0, -.115, -.1], r: [0, 0, Math.PI / 2], s: [.095, .085, .095] }); for (const s of [-1, 1]) { b.add(cyl(1, 24), 'acier', { p: [s * .046, -.115, -.1], r: [0, 0, Math.PI / 2], s: [.062, .008, .062] }); for (let i = 0; i < 6; i++) b.add(sph(8), 'laiton', { p: [s * .051, -.115 + Math.sin(i * TAU / 6) * .044, -.1 + Math.cos(i * TAU / 6) * .044], s: .008 }); }
    b.b(0, -.075, .13, .036, .11, .042, 'noir', { r: [.32, 0, 0], k: 2.2 }); b.b(0, 0, .25, .032, .034, .2, 'acier'); b.b(0, -.035, .36, .042, .15, .035, 'noir', { k: 2.2 }); b.b(0, .12, -.05, .02, .016, .16, 'acier'); for (const z of [-.12, .02]) b.b(0, .1, z, .014, .045, .014, 'acier'); for (const s of [-1, 1]) b.z(.0075, -.46, -.24, 'acier', { p: [s * .034, -.05], d: 8 }); void dk; return b.mesh();
  },
  bombarde() {
    const b = new Bld('tromblon'); b.add(cyl(1, 28), 'laiton', { p: [0, 0, -.06], r: [Math.PI / 2, 0, 0], s: [.085, .15, .085] }); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; b.z(.026, -.145, .02, 'acier', { p: [Math.cos(a) * .058, Math.sin(a) * .058], d: 14 }); b.z(.018, -.147, -.143, 'noir', { p: [Math.cos(a) * .058, Math.sin(a) * .058], d: 14 }); }
    b.add(lathe([[.034, 0], [.036, .2], [.05, .32], [.066, .38], [.058, .385], [.044, .32]], 24), 'laiton', { p: [0, .05, -.15], r: [-Math.PI / 2, 0, 0] }); for (const z of [-.2, -.33]) b.z(.044, z - .012, z + .012, 'acier', { p: [0, .05] }); b.b(0, .1, .0, .03, .03, .28, 'acier'); b.b(0, .02, .07, .06, .11, .06, 'acier'); b.b(0, -.075, .13, .036, .12, .044, 'bois', { r: [.35, 0, 0], k: 1.2 }); b.add(sweep([[.02, .09], [-.0, .24], [-.03, .38]], t => .042, t => lerp(.06, .12, t)), 'bois', { k: 1.2 }); b.b(0, -.03, .39, .046, .135, .02, 'noir', { k: 1.6 });
    b.add(sweep([[-.02, -.2], [-.03, -.26], [-.02, -.34]], t => .05, t => .05), 'bois', { k: 1.2 }); b.b(0, -.09, -.26, .034, .1, .036, 'bois', { k: 1.2 }); b.b(0, .13, -.12, .012, .04, .008, 'laiton'); return b.mesh();
  },
  fusee() {
    const b = new Bld('cloueuse'); b.add(lathe([[.02, 0], [.024, .02], [.024, .15], [.031, .17], [.031, .2], [.022, .2]], 20), 'peint', { p: [0, .04, -.02], r: [-Math.PI / 2, 0, 0] }); b.b(0, .035, .015, .036, .055, .1, 'acier'); b.b(0, -.04, .055, .03, .1, .042, 'noir', { r: [.3, 0, 0], k: 2.2 }); b.add(tor(.024, .0035, TAU, 14), 'laiton', { p: [0, -.012, .005], r: [0, Math.PI / 2, 0] }); b.b(0, .075, .05, .012, .03, .016, 'laiton', { r: [-.5, 0, 0] }); for (const z of [-.05, -.12]) b.z(.0275, z - .006, z + .006, 'laiton', { p: [0, .04], d: 18 }); return b.mesh();
  },
  sabre() {
    const b = new Bld('tromblon'), n = 26, pos = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, z = -.05 - t * .74, y = .1 * t * t, w = i === n ? .001 : lerp(.026, .021, t) + .008 * Math.sin(t * 3), h = .0045 * (1 - t * .6); for (const [a, c] of [[-1, 0], [-.2, 1], [1, .35], [1, -.35], [-.2, -1]]) pos.push(c * h, y + a * w, z); if (i < n) for (let k = 0; k < 5; k++) { const p = i * 5 + k, q = i * 5 + (k + 1) % 5; ix.push(p, p + 5, q, q, p + 5, q + 5); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); const f = g.toNonIndexed(); f.computeVertexNormals(); b.add(f, 'acier', { k: 11, c: '#dfeaf0' });
    b.z(.0165, -.02, .11, 'noir', { k: 1.6 }); for (let i = 0; i < 6; i++) b.add(tor(.0165, .0028, TAU, 12), 'laiton', { p: [0, 0, i * .02] }); b.add(sph(12), 'laiton', { p: [0, 0, .125], s: .023 }); b.add(new T.SphereGeometry(1, 20, 10, 0, TAU, 0, 1.35), 'laiton', { p: [0, 0, .015], r: [-Math.PI / 2, 0, 0], s: [.058, .05, .058] }); b.add(new T.TorusGeometry(.075, .006, 7, 16, Math.PI), 'laiton', { p: [0, -.012, .05], r: [Math.PI, Math.PI / 2, 0], s: [.95, .75, 1] }); return b.mesh();
  }
};
export const NEW_GUNS = {
  arc: { bow: 1, fore: [0, -.03, -.19], muz: [.014, 0, -.35] }, arcpou: { bow: 1, fore: [0, -.045, -.185], muz: [.014, 0, -.35] }, arcfoudre: { bow: 1, fore: [0, -.04, -.185], muz: [.014, 0, -.35] },
  arbalete: { grip: [0, -.07, .15], fore: [0, -.03, -.2], muz: [0, .05, -.5] }, crecelle: { grip: [0, -.07, .13], fore: [0, -.05, -.3], muz: [0, 0, -.77] }, bombarde: { grip: [0, -.07, .13], fore: [0, -.08, -.25], muz: [0, .05, -.55] }, fusee: { grip: [0, -.045, .06], fore: [-.03, -.055, .045], muz: [0, .04, -.24] }, sabre: { melee: 1, grip: [0, 0, .045], muz: [0, .06, -.7] }
};
export function buildGun(id) { if (NEW_GUNS[id].bow) return bow(id); const t = once('g_' + id, BUILD[id]); return t.clone(); }
