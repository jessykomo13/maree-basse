// Outils communs : maths, bruit, fusion de géométries, IK deux os
import * as T from 'three';
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const angDamp = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
export const yawTo = (dx, dz) => Math.atan2(-dx, -dz);           // avant = -Z
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) { const X = Math.floor(x), Y = Math.floor(y); let a = x - X, b = y - Y; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return lerp(lerp(h2(X, Y), h2(X + 1, Y), a), lerp(h2(X, Y + 1), h2(X + 1, Y + 1), a), b); }
export function fbm(x, y, o = 4) { let s = 0, a = .5, n = 0; while (o--) { s += a * noise(x, y); n += a; x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s / n; }

// Matières répétables cuites en C++ (p peinture rouillée, t pierre, w bois, m métal, s béton) ; g = lumineux
export const MAT = { g: new T.MeshBasicMaterial({ vertexColors: true }) };
const PER = { p: 5, t: 2.6, w: 2, m: 2.4, s: 3.2 }, NAME = { p: 'peint', t: 'pierre', w: 'bois', m: 'metal', s: 'beton' }, MEAN = { t: .22, w: .14, m: .075 * 1.15, s: .25 };
for (const k in NAME) {
  const m = MAT[k] = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: k === 'p' ? T.DoubleSide : T.FrontSide });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '').replace('#include <color_fragment>', `vec3 tx=texture2D(map,vMapUv).rgb;` + (k === 'p' ? 'float sat=max(tx.r,max(tx.g,tx.b))-min(tx.r,min(tx.g,tx.b));diffuseColor.rgb*=tx*mix(vColor*1.25,vec3(1.),smoothstep(.09,.2,sat));' : `diffuseColor.rgb*=tx*vColor/${MEAN[k].toFixed(2)};`)).replace('#include <metalnessmap_fragment>', 'float metalnessFactor=clamp(texture2D(metalnessMap,vMetalnessMapUv).b*2.-1.,0.,1.);'); }; m.customProgramCacheKey = () => 'tuile' + k;
}
export async function loadTiles() {
  const L = new T.TextureLoader(), g = (n, c) => L.loadAsync(`m/t_${n}.webp`).then(t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = false; t.anisotropy = 4; if (c) t.colorSpace = T.SRGBColorSpace; return t; });
  await Promise.all(Object.keys(NAME).map(async k => { const m = MAT[k], [a, n, o] = await Promise.all([g(NAME[k] + '_a', 1), g(NAME[k] + '_n'), g(NAME[k] + '_o')]); m.map = a; m.normalMap = n; m.roughnessMap = m.metalnessMap = m.aoMap = o; }));
  const [a, n, o] = await Promise.all([g('sable_a', 1), g('sable_n'), g('sable_o')]); return { a, n, o };
}
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(), _v = new T.Vector3(), _n = new T.Matrix3(), _c = new T.Color();
// Accumule des formes colorées dans une seule géométrie par matière
export class Geo {
  constructor() { this.b = {}; }
  // o : p position, r rotation, s échelle, k matière (s|m|g), ao assombrissement du bas, j variation de teinte
  add(g, col, o = {}) {
    const k = o.k || 's', B = this.b[k] || (this.b[k] = { p: [], n: [], c: [], u: [] }), pe = PER[k] || 1;
    if (o.m) _m.copy(o.m); else {
      _p.fromArray(o.p || [0, 0, 0]); _q.setFromEuler(_e.fromArray(o.r || [0, 0, 0]));
      if (typeof o.s === 'number') _s.setScalar(o.s); else _s.fromArray(o.s || [1, 1, 1]);
      _m.compose(_p, _q, _s);
    }
    _m.decompose(_p, _q, _s); const sx = _s.x, sy = _s.y, sz = _s.z, ox = (_p.x * .37) % 7, oz = (_p.z * .53) % 7;
    _n.getNormalMatrix(_m); _c.set(col); if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, I = g.index; g.computeBoundingBox(); const lo = g.boundingBox.min.y, hi = g.boundingBox.max.y - lo || 1;
    const jj = 1 + (o.j || 0) * (Math.random() * 2 - 1), ct = I ? I.count : P.count;
    for (let t = 0; t < ct; t += 3) {
      const id = [0, 1, 2].map(q => I ? I.getX(t + q) : t + q), a = id.map(i => [P.getX(i) * sx, P.getY(i) * sy, P.getZ(i) * sz]);
      const e = [0, 1, 2].map(q => a[1][q] - a[0][q]), f = [0, 1, 2].map(q => a[2][q] - a[0][q]), nx = Math.abs(e[1] * f[2] - e[2] * f[1]), ny = Math.abs(e[2] * f[0] - e[0] * f[2]), nz = Math.abs(e[0] * f[1] - e[1] * f[0]);
      for (let q = 0; q < 3; q++) {
        const i = id[q], h = (o.ao ? lerp(1 - o.ao, 1, (P.getY(i) - lo) / hi) : 1) * jj, l = a[q];
        _v.fromBufferAttribute(P, i).applyMatrix4(_m); B.p.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); B.n.push(_v.x, _v.y, _v.z);
        const cc = o.vc; B.c.push((cc ? cc[i * 3] : _c.r) * h, (cc ? cc[i * 3 + 1] : _c.g) * h, (cc ? cc[i * 3 + 2] : _c.b) * h);
        if (ny >= nx && ny >= nz) B.u.push((l[0] + ox) / pe, (l[2] + oz) / pe); else if (nx > nz) B.u.push((l[2] + ox) / pe, (-l[1]) / pe); else B.u.push((l[0] + oz) / pe, (-l[1]) / pe);
      }
    }
    return this;
  }
  geom(k = 's') {
    const B = this.b[k], g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(B.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(B.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(B.u, 2)); g.computeBoundingSphere(); return g;
  }
  build(shadow = true) {
    const G = new T.Group();
    for (const k in this.b) { const m = new T.Mesh(this.geom(k), MAT[k]); if (k !== 'g') { m.castShadow = shadow; m.receiveShadow = true; } G.add(m); }
    return G;
  }
}
const cache = {};
const C = (k, f) => cache[k] || (cache[k] = f());
export const box = () => C('b', () => new T.BoxGeometry(1, 1, 1));
export const sph = (d = 14) => C('s' + d, () => new T.SphereGeometry(1, d, Math.max(6, d * .7 | 0)));
export const cyl = (a = 1, d = 12) => C('c' + a + d, () => new T.CylinderGeometry(a, 1, 1, d));
export const cone = (d = 10) => C('k' + d, () => new T.ConeGeometry(1, 1, d));
export const cap = (r, l, d = 10) => C('p' + r + l + d, () => new T.CapsuleGeometry(r, l, 5, d));
export const tor = (r, t, a = TAU, d = 18) => C('t' + r + t + a + d, () => new T.TorusGeometry(r, t, 7, d, a));
export const ico = (d = 1) => C('i' + d, () => new T.IcosahedronGeometry(1, d));
// Boîte aux arêtes adoucies
export const rbox = (w, h, d, r = .04) => C('r' + [w, h, d, r], () => {
  const s = new T.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.moveTo(-x, -h / 2 + r * .0); s.lineTo(x, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -y); s.lineTo(w / 2, y); s.quadraticCurveTo(w / 2, h / 2, x, h / 2); s.lineTo(-x, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, y); s.lineTo(-w / 2, -y); s.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2);
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, d - 2 * r), bevelEnabled: true, bevelSize: 0, bevelThickness: r, bevelSegments: 1, curveSegments: 3 }); g.translate(0, 0, -d / 2 + r); return g;
});
export const lathe = (pts, d = 16) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), d);
export function tube(pts, r, seg = 24, d = 6) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), seg, r, d); }

// Oriente un os dessiné vers -Y selon dir, face avant vers fwd
const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), D = new T.Vector3(), B2 = new T.Vector3(), EL = new T.Vector3(), M4 = new T.Matrix4();
export function boneQuat(q, dir, fwd) {
  Y.copy(dir).negate().normalize(); Z.copy(fwd).negate(); Z.addScaledVector(Y, -Z.dot(Y)); if (Z.lengthSq() < 1e-6) Z.set(0, 0, 1); Z.normalize(); X.crossVectors(Y, Z); return q.setFromRotationMatrix(M4.makeBasis(X, Y, Z));
}
export function ik(up, lo, hip, foot, la, lb, pole) {
  D.subVectors(foot, hip); let d = D.length(); d = clamp(d, Math.abs(la - lb) + .01, la + lb - .002); D.normalize();
  const a = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - a * a));
  B2.copy(pole).addScaledVector(D, -pole.dot(D)); if (B2.lengthSq() < 1e-6) B2.set(0, 0, -1); B2.normalize();
  EL.copy(hip).addScaledVector(D, a).addScaledVector(B2, h);
  up.position.copy(hip); lo.position.copy(EL);
  const end = hip.clone().addScaledVector(D, d);
  boneQuat(up.quaternion, _v.subVectors(EL, hip), B2); boneQuat(lo.quaternion, _v.subVectors(end, EL), B2); return end;
}
