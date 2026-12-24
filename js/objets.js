// Objets d'inventaire tenus en main ou lancés : un modèle par id, origine dans la paume, haut +Y, belle face vers +Z (côté joueur et caméra)
import * as T from 'three';
import { TAU, lerp, box, sph, cyl, cap, tor, rbox, lathe, tube, rng } from './util.js';
import { Bld, atlas } from './armes.js';
import './persos.js'; // déclare les zones de l'atlas « diver »
const PI = Math.PI, H = PI / 2, AT = { t: 'tromblon', h: 'harpon', c: 'cloueuse', d: 'diver' }, sin = Math.sin, cos = Math.cos;
// matières unies, teintées par sommet : p mat, m métal clair, v verni, g lueur, w verre translucide
const MAT = {
  p: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: T.DoubleSide }),
  v: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .13, metalness: .25, side: T.DoubleSide }),
  m: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .45, side: T.DoubleSide }),
  g: () => new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  w: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .06, metalness: .1, transparent: true, opacity: .5 })
}, mats = {}, mat = k => AT[k] ? atlas(AT[k]) : mats[k] || (mats[k] = MAT[k]());
// ---- outils de forme
const surf = (f, nu, nv, flat) => { const p = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); if (flat) g = g.toNonIndexed(); g.computeVertexNormals(); return g; };
const ext = (pts, d, bev = .002, holes = []) => { const s = pts.isShape ? pts : new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))); for (const [x, y, r] of holes) s.holes.push(new T.Path().absarc(x, y, r, 0, TAU, true)); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 1, curveSegments: 7 }).translate(0, 0, -d / 2); };
const ring = (r, t, n = 22, a = TAU) => new T.TorusGeometry(r, t, 6, n, a);
const cone = n => new T.ConeGeometry(1, 1, n), hexa = () => cyl(1, 6);
const disc = (b, z, x, y, zz, r, h, o = {}) => b.add(cyl(o.t || 1, o.d || 20), z, { ...o, p: [x, y, zz], r: [H, 0, 0], s: [r, h, r] });
const bar = (b, z, a, c, r, o = {}) => { const A = new T.Vector3(...a), B = new T.Vector3(...c), d = B.clone().sub(A), L = d.length(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); return b.add(cyl(o.t || 1, o.d || 8), z, { ...o, p: A.add(B).multiplyScalar(.5).toArray(), r: [e.x, e.y, e.z], s: [r, L, r] }); };
const boulon = (b, x, y, z, r, o = {}) => { const e = o.r || [H, 0, 0]; b.add(hexa(), 'acier', { k: 3, ...o, p: [x, y, z], r: e, s: [r, r * .9, r] }); };
const ECLAIR = [[.004, .03], [-.016, -.004], [-.002, -.004], [-.006, -.03], [.016, .006], [.002, .006]];
const croix = (b, x, y, z, s, o) => { b.add(rbox(s, s * .34, .004, .001), 'ecru', { ...o, p: [x, y, z] }); b.add(rbox(s * .34, s, .0044, .001), 'ecru', { ...o, p: [x, y, z] }); };
const spire = (r0, r1, n, x, t = .0012) => tube(Array.from({ length: n * 10 + 1 }, (_, i) => { const a = i / 10 * TAU, r = lerp(r0, r1, i / n / 10); return [x, cos(a) * r, sin(a) * r]; }), t, n * 14, 3);

const F = {
  // ---- matériaux
  ferraille(b) {
    const t = b('m'), d = b('d'), R = rng(5), tole = (w, h, cb, j) => { const N = Array.from({ length: 60 }, () => (R() - .5) * j); return surf((u, v) => { const n = N[(u * 6 | 0) + (v * 4 | 0) * 7], x = (u - .5) * w, y = (v - .5) * h * (1 - .35 * u); return [x + (v === 0 || v === 1 ? n * .6 : 0), y + (u === 0 || u === 1 ? n : 0), sin(u * 4) * cb + v * u * cb + n * .5]; }, 6, 4, true); };
    t.add(tole(.19, .13, .024, .022), 'acier', { p: [-.005, .04, 0], r: [-.2, .2, .35], c: '#8f9c9c' }); d.add(tole(.17, .1, -.03, .02), 'ecru', { p: [.015, .045, .03], r: [.3, -.3, -.5], c: '#c0673a', k: 1.5 }); t.add(tole(.14, .11, .03, .024), 'acier', { p: [.01, .03, -.03], r: [.2, .3, 1.2], c: '#5f6f73' });
    d.add(surf((u, v) => [(u - .5) * .15, (v - .5) * .07 + sin(u * 5) * .008, sin(u * TAU * 4.5) * .0065], 36, 1), 'ecru', { p: [-.02, -.005, .035], r: [-.4, .1, .15], c: '#b9d0c8', k: 2 });
    t.add(new T.CylinderGeometry(.014, .014, .16, 12, 1, true), 'acier', { p: [.045, .06, .005], r: [.3, 0, -.6], c: '#9a5232' }); t.add(ring(.0145, .0035, 12), 'acier', { p: [.09, .125, .028], r: [H + .3, .6, 0], c: '#c98a5c' });
    for (const [x, y, z, s] of [[-.055, .06, .034, .012], [.0, .03, .062, .013], [.05, .025, .055, .01]]) { boulon(t, x, y, z, s, { r: [1.3, 0, .2], k: 1, c: '#c3ccca' }); bar(t, 'acier', [x, y, z - .03], [x, y, z + .012], s * .45, { c: '#8a9492' }); }
    boulon(t, -.07, .0, .05, .016, { r: [.9, .2, .5], c: '#d08a55', k: 1 });
  },
  cuivre(b) {
    const t = b('t'), m = b('m'), R = rng(2), o = { c: '#c9744a' }; for (let i = 0; i < 9; i++) { const a = i * 2.4, q = .009 * Math.sqrt(i); m.add(new T.TorusGeometry(.064 + cos(a) * q, .0062, 5, 26), 'laiton', { ...o, k: .75 + R() * .5, p: [(R() - .5) * .006, .045 + (R() - .5) * .006, sin(a) * q], r: [(R() - .5) * .1, (R() - .5) * .1, i] }); }
    for (const a of [.5, 2.6, 4.7]) t.add(tor(.021, .0045, TAU, 12), 'noir', { p: [cos(a) * .066, .045 + sin(a) * .066, 0], r: [H, 0, a, 'ZXY'], k: 2.5});
    m.add(tube([[.06, .07, .012], [.085, .04, .03], [.095, 0, .03], [.08, -.035, .02], [.1, -.055, .015]], .0055, 18, 5), 'laiton', o);
  },
  toile(b) {
    const d = b('d'), t = b('t'), c = '#f2b53c'; d.add(surf((u, v) => { const a = u * TAU * 1.12, r = .046 + u * .008; return [(v - .5) * .24, .03 + cos(a) * r, sin(a) * r]; }, 34, 2), 'ecru', { c, k: 1.9 }); for (const s of [-1, 1]) { d.add(cyl(1, 24), 'ecru', { p: [s * .116, .03, 0], r: [0, 0, H], s: [.046, .004, .046], c: '#b98428', k: 1.5 }); d.add(spire(.007, .043, 4, s * .1185, .0016), 'cuir', { p: [0, .03, 0], k: .8 }); }
    for (const s of [-1, 1]) { for (const e of [-.006, .006]) t.add(ring(.0555, .0036, 24), 'bois', { p: [s * .06 + e, .03, 0], r: [0, H, 0], k: 2 }); for (const q of [-1, 1]) t.add(tor(.011, .0034, TAU, 12), 'bois', { p: [s * .06 + q * .012, .083, .024], r: [-.9, q * .5, 0], s: [1.2, .8, 1], k: 2 }); }
  },
  algue(b) {
    const p = b('p'), R = rng(8), C = ['#8d9a42', '#6d7f35', '#a39a4c', '#5b6b31', '#b08a45']; for (let i = 0; i < 11; i++) { const a = (i / 10 - .5) * 1.7, L = .14 + R() * .07, w = .017 + R() * .012, f = R() * 6, z = (R() - .5) * .05, tw = (R() - .5) * 1.6; p.add(surf((u, v) => { const s = v * L, k = (u - .5) * w * (sin(Math.min(1, v * 1.15) * PI * .86 + .3)), fr = sin(v * 26 + f + (u > .5 ? 2 : 0)) * .006 * Math.abs(u - .5) * 2 * v, x = sin(a) * s + sin(v * 7 + f) * .008 * v, y = cos(a) * s * (1 - .12 * v * Math.abs(a)); return [x + k * cos(a) * cos(v * tw), y - k * sin(a), z * (.4 + v) + fr + k * sin(v * tw)]; }, 2, 18), 'bois', { p: [0, .0, 0], c: C[i % 5] }); }
    for (let i = 0; i < 6; i++) p.add(sph(7), 'bois', { p: [(R() - .5) * .13, .09 + R() * .07, .012 + R() * .02], s: [.0065, .009, .0065], c: '#c2b25a' }); for (let i = 0; i < 6; i++) { const a = (i / 5 - .5) * 1.3; bar(p, 'bois', [0, .01, 0], [sin(a) * .06, -.055 - R() * .015, (R() - .5) * .03], .0045, { d: 5, c: C[(i + 2) % 5] }); } for (const y of [-.008, 0, .008]) b('t').add(ring(.0165, .0042, 14), 'bois', { p: [0, y, 0], r: [H, 0, 0], k: 2.3 });
  },
  engrenage(b) {
    const t = b('t'), N = 12, P = []; for (let i = 0; i < N; i++) for (const [q, r] of [[-.29, .064], [-.17, .083], [.17, .083], [.29, .064]]) { const a = (i + q) / N * TAU; P.push([cos(a) * r, sin(a) * r]); }
    const ho = [[0, 0, .012]]; for (let i = 0; i < 6; i++) ho.push([cos(i * TAU / 6) * .038, sin(i * TAU / 6) * .038, .0115]); t.add(ext(P, .017, .0025, ho), 'laiton', { p: [0, .045, 0], k: 1.25 }); for (const s of [-1, 1]) { t.add(ring(.056, .003, 30), 'laiton', { p: [0, .045, s * .011], k: 1.5 }); t.add(ring(.0165, .0055, 18), 'acier', { p: [0, .045, s * .012], k: 3 }); }
  },
  pile(b) {
    const h = b('h'), g = b('g'), y = .035; h.add(cyl(1, 24), 'peint', { p: [0, y, 0], s: [.037, .105, .037], k: 1.5 }); for (const s of [-1, 1]) { h.add(cyl(1, 24), 'laiton', { p: [0, y + s * .058, 0], s: [.0395, .014, .0395], k: 1.2 }); h.add(ring(.038, .003, 24), 'acier', { p: [0, y + s * .046, 0], r: [H, 0, 0], k: 2.6 }); } h.add(cyl(.9, 14), 'laiton', { p: [0, y + .073, 0], s: [.014, .018, .014], k: 1.5 }); h.add(cyl(1, 18), 'noir', { p: [0, y + .066, 0], s: [.026, .006, .026], k: 1.5 });
    for (const s of [0, PI]) g.add(ext(ECLAIR, .003, 0), 'acier', { p: [0, y, s ? -.038 : .038], r: [0, s, 0], s: [1.15, 1.15, 1], c: '#ffd84a' }); for (const s of [-1, 1]) h.b(s * .038, y, 0, .006, .09, .014, 'acier', { k: 2.4 });
  },
  resine(b) {
    const t = b('t'), v = b('v'), c = '#e8902a'; t.add(lathe([[0, -.035], [.044, -.035], [.05, -.025], [.052, .03], [.047, .042], [.05, .048], [.046, .05], [.043, .04], [0, .036]], 24), 'bois', { c: '#c98a5c', k: 1.5 }); for (const y of [-.02, .03]) t.add(ring(.052, .003, 24), 'laiton', { p: [0, y, 0], r: [H, 0, 0] });
    v.add(sph(18), 'bois', { p: [0, .042, 0], s: [.045, .018, .045], c }); const R = rng(4); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + R() * .3, l = .018 + R() * .045; v.add(cyl(1, 8), 'bois', { p: [cos(a) * .049, .046 - l / 2, sin(a) * .049], s: [.0075, l, .0075], c }); v.add(sph(8), 'bois', { p: [cos(a) * .0505, .046 - l, sin(a) * .0505], s: [.0092, .012, .0092], c }); }
    bar(t, 'bois', [.005, .045, 0], [.05, .145, -.01], .0065, { k: 2 }); v.add(cap(.0098, .02, 8), 'bois', { p: [.015, .068, -.002], r: [0, 0, -.42], c });
  },
  circuit(b) {
    const t = b('t'), p = b('p'), g = b('g'), Y = .045, or = { c: '#ffd479', k: 1.6 }; p.add(ext([[-.075, -.05], [.075, -.05], [.075, .042], [.066, .05], [-.075, .05]], .004, .001, [[-.066, -.041, .004], [.066, -.041, .004], [-.066, .041, .004]]), 'bois', { p: [0, Y, 0], c: '#1f7a5c' });
    t.b(-.008, Y + .004, .008, .044, .044, .011, 'noir', { k: 1.7, e: .002 }); g.add(sph(12), 'bois', { p: [-.008, Y + .004, .014], s: [.009, .009, .003], c: '#ff7a3a' }); t.add(ring(.0105, .002, 16), 'laiton', { p: [-.008, Y + .004, .0142], ...or });
    for (let i = 0; i < 6; i++) { const q = -.0165 + i * .0066; for (const s of [-1, 1]) { t.add(box(), 'laiton', { p: [-.008 + s * .025, Y + .004 + q, .0045], s: [.01, .0028, .003], ...or }); t.add(box(), 'laiton', { p: [-.008 + q, Y + .004 + s * .025, .0045], s: [.0028, .01, .003], ...or }); } }
    for (const [x, y, w, h] of [[-.05, .014, .032, .0024], [-.05, -.006, .032, .0024], [-.065, -.014, .0024, .04], [.034, .016, .034, .0024], [.034, 0, .034, .0024], [.05, -.012, .0024, .026], [-.004, .036, .0024, .018], [-.014, -.032, .0024, .02], [.006, -.032, .0024, .02], [.02, .042, .05, .0024]]) t.add(box(), 'laiton', { p: [x, Y + y, .0032], s: [w, h, .0014], ...or });
    for (const [x, y, c] of [[.038, .028, '#d9563f'], [.056, .028, '#3f86c9'], [-.048, .034, '#e8c15a']]) { p.add(cyl(1, 14), 'bois', { p: [x, Y + y, .013], r: [H, 0, 0], s: [.0072, .02, .0072], c }); disc(t, 'acier', x, Y + y, .0236, .0062, .002, { k: 4, d: 14 }); } for (let i = 0; i < 4; i++) p.b(.033 + i * .011, Y - .03, .005, .006, .013, .005, 'bois', { c: i % 2 ? '#e9dfc8' : '#20262a' });
    for (let i = 0; i < 9; i++) t.add(box(), 'laiton', { p: [-.044 + i * .011, Y - .054, 0], s: [.006, .011, .0066], ...or }); for (const [x, c] of [[-.05, '#7dffcf'], [-.04, '#ff5a4a']]) g.add(sph(8), 'bois', { p: [x, Y - .028, .006], s: .0042, c });
  },
  acier(b) {
    const m = b('m'), h = b('h'), P = (o) => { m.add(ext([[-.1, -.05], [-.09, -.06], [.09, -.06], [.1, -.05], [.1, .05], [.09, .06], [-.09, .06], [-.1, .05]], .013, .003), 'acier', o); };
    const pl = (z, a, k, c) => { P({ p: [0, .045, z], r: [0, 0, a], k, c }); for (let i = 0; i < 8; i++) { const x = [-.084, -.028, .028, .084][i % 4], y = i < 4 ? .046 : -.046; m.add(sph(8), 'acier', { p: [x * cos(a) - y * sin(a), .045 + x * sin(a) + y * cos(a), z + .0095], s: [.0075, .0075, .005], k: k * 1.2, c }); } }; pl(-.013, -.22, .7, '#8fa6b0'); pl(.012, .08, 1, '#9db4bd');
    h.add(rbox(.12, .012, .004, .0015), 'peint', { p: [0, .045, .0215], r: [0, 0, .08], k: 1.8 });
  },
  oeil(b) {
    const h = b('h'), v = b('v'), g = b('g'), y = .04; h.add(sph(16), 'acier', { p: [0, y, -.004], s: .055, k: 2.2 }); h.add(ring(.045, .008, 28), 'laiton', { p: [0, y, .032], k: 1.2 }); for (let i = 0; i < 8; i++) h.add(sph(6), 'acier', { p: [cos(i * TAU / 8) * .046, y + sin(i * TAU / 8) * .046, .0395], s: .0042, k: 4 });
    v.add(sph(16), 'bois', { p: [0, y, .025], s: [.039, .039, .024], c: '#0d2f33' }); g.add(ring(.021, .0048, 26), 'bois', { p: [0, y, .0455], c: '#6ff5dd' }); g.add(ring(.0125, .0012, 18), 'bois', { p: [0, y, .0482], c: '#2fae9c' }); g.add(sph(12), 'bois', { p: [0, y, .0475], s: [.0075, .0075, .004], c: '#f4fffc' });
    h.add(new T.SphereGeometry(1, 22, 5, 0, TAU, 0, .95), 'peint', { p: [0, y, 0], r: [.25, 0, 0], s: .0595, k: 1.1 }); [['#d9563f', -.02], ['#e8c15a', 0], ['#3a4a52', .018]].forEach(([c, x], i) => v.add(tube([[x * .6, y - .03, -.035], [x, y - .055, -.06], [x * 1.8, y - .085, -.045], [x * 2.4 + .008, y - .115 - i * .008, -.03]], .0036, 12, 5), 'bois', { c }));
  },
  carapace(b) {
    const c = b('c'), t = b('t'), Y = .03, f = k => (u, v) => { const a = (u - .5) * 2, w = lerp(.105, .06, v * v), y = (v - .5) * .17; return [a * w, y + (1 - a * a) * .022 * (v > .5 ? 1 : .2), (cos(a * 1.35) - .22) * .062 * (1 - .45 * v * v) - k + (k ? 0 : .0035 * Math.max(0, cos(v * PI * 6)))]; };
    c.add(surf(f(0), 16, 18), 'peint', { p: [0, Y, 0], c: '#e6bda6', k: 1.25 }); t.add(surf(f(.008), 12, 6), 'acier', { p: [0, Y, 0], k: 1.6 }); const bord = [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]]; for (const [a, d, e, h] of bord) t.add(tube(Array.from({ length: 9 }, (_, i) => { const q = f(.004)(lerp(a, e, i / 8), lerp(d, h, i / 8)); return [q[0], q[1] + Y, q[2]]; }), .0052, 14, 6), 'laiton', { k: .9 });
    for (const v of [.17, .5, .83]) for (const u of [.12, .88]) { const q = f(0)(u, v); t.add(sph(8), 'laiton', { p: [q[0], q[1] + Y, q[2] + .002], s: .008, k: 1.4 }); } for (const v of [.33, .66]) { const q = f(0)(.5, v); c.add(cone(8), 'peint', { p: [0, q[1] + Y, q[2] + .008], r: [H, 0, 0], s: [.014, .026, .014], c: '#ffd0b0', k: 2.1 }); } for (let i = 0; i < 5; i++) { const q = f(0)(.14 + i * .18, 1); c.add(cone(7), 'peint', { p: [q[0], q[1] + Y + .009, q[2] - .004], r: [0, 0, -(i - 2) * .2], s: [.01, .026, .01], c: '#ffd0b0', k: 1.9 }); }
  },
  detonateur(b) {
    const t = b('t'), p = b('v'), g = b('g'), y = .045; p.add(sph(18), 'bois', { p: [0, y, 0], s: .045, c: '#7a4468' }); t.add(ring(.0455, .0045, 26), 'laiton', { p: [0, y, 0], r: [H, 0, 0] }); const N = 26; for (let i = 0; i < N; i++) { const q = 1 - 2 * (i + .5) / N, a = i * 2.39996, r = Math.sqrt(1 - q * q), d = [r * cos(a), q, r * sin(a)]; if (d[2] > .82) continue; const L = i % 3 ? .036 : .046; bar(p, 'bois', [d[0] * .042, y + d[1] * .042, d[2] * .042], [d[0] * (.045 + L), y + d[1] * (.045 + L), d[2] * (.045 + L)], .0062, { t: .08, d: 6, c: i % 2 ? '#d8cdb8' : '#a8749a' }); }
    t.add(ring(.018, .005, 20), 'laiton', { p: [0, y, .043], k: 1.3 }); g.add(sph(12), 'bois', { p: [0, y, .041], s: [.0155, .0155, .009], c: '#ff6a3a' }); g.add(sph(8), 'bois', { p: [0, y, .047], s: [.006, .006, .004], c: '#ffe0b0' });
  },
  // ---- trésors
  lentille(b) {
    const t = b('t'), v = b('w'), g = b('g'), Y = .075, pr = s => lathe([[.001, s * .03], [.012, s * .029], [.022, s * .024], [.0225, s * .013], [.024, s * .021], [.037, s * .015], [.0375, s * .009], [.039, s * .017], [.052, s * .011], [.0525, s * .006], [.054, s * .013], [.069, s * .007]], 22);
    for (const s of [-1, 1]) v.add(pr(s), 'bois', { p: [0, Y, 0], r: [H, 0, 0], c: s > 0 ? '#ffcf70' : '#ffe9b8' }); g.add(cyl(1, 24), 'bois', { p: [0, Y, 0], r: [H, 0, 0], s: [.066, .002, .066], c: '#f0b448' }); for (const s of [-1, 1]) for (const [r, e] of [[.0225, .027], [.0385, .02], [.0535, .016]]) g.add(new T.TorusGeometry(r, .0013, 4, 26), 'bois', { p: [0, Y, s * e], c: '#8a4f12' }); g.add(sph(12), 'bois', { p: [0, Y, 0], s: [.017, .017, .018], c: '#fff6d8' });
    t.add(lathe([[.068, -.013], [.078, -.013], [.081, -.007], [.081, .007], [.078, .013], [.068, .013], [.068, -.013]], 28), 'laiton', { p: [0, Y, 0], r: [H, 0, 0], k: 1.25 }); for (let i = 0; i < 8; i++) { const a = (i + .5) * TAU / 8; t.add(cyl(1, 6), 'acier', { p: [cos(a) * .0745, Y + sin(a) * .0745, .0145], r: [H, 0, 0], s: [.0042, .004, .0042], k: 3.6 }); }
    t.add(cyl(.8, 14), 'laiton', { p: [0, -.01, 0], s: [.016, .02, .016] }); t.add(lathe([[0, -.07], [.012, -.069], [.015, -.055], [.011, -.035], [.013, -.02], [.01, -.012]], 14), 'bois', { k: 1.6 });
  },
  encrier(b) {
    const v = b('v'), t = b('t'), g = b('g'), R = rng(6); v.add(surf((u, w) => { const a = u * TAU, r = Math.pow(sin(Math.pow(w, .72) * PI), .8) * .058 * (1 + .05 * sin(a * 5 + w * 3)) + .001 + (w > .82 ? .009 * (1 - w) / .18 : 0); return [cos(a) * r, -.045 + w * .15, sin(a) * r * .92]; }, 30, 15), 'bois', { c: '#3b2f6b' });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, P = []; for (let j = 0; j <= 7; j++) { const w = .2 + j * .085, r = (Math.pow(sin(Math.pow(w, .72) * PI), .8) * .058) * (1 + .05 * sin((a + .16 * sin(j * 1.7 + i)) * 5 + w * 3)) + .0005, A = a + .16 * sin(j * 1.7 + i); P.push([cos(A) * r, -.045 + w * .15, sin(A) * r * .92]); } v.add(tube(P, .0022, 14, 4), 'bois', { c: '#8f7be0' }); }
    for (const y of [.083, .089]) t.add(ring(.0125, .0036, 14), 'bois', { p: [0, y, 0], r: [H, 0, 0], k: 2.6 }); v.add(surf((u, w) => { const a = u * TAU, r = .009 + w * .017 + .004 * sin(a * 4) * w; return [cos(a) * r, .092 + w * .02, sin(a) * r]; }, 24, 3), 'bois', { c: '#5a478f' }); g.add(sph(10), 'bois', { p: [0, .107, 0], s: .0085, c: '#ff8058' });
    for (let i = 0; i < 3; i++) { const x = (i - 1) * .02, l = [.012, .024, .009][i]; v.add(cap(.0045, .012, 6), 'bois', { p: [x, -.043 - l / 2, .01], c: '#17112e', s: [1, l / .01, 1] }); } v.add(sph(8), 'bois', { p: [0, -.077, .01], s: [.006, .009, .006], c: '#17112e' });
  },
  bouteille(b) {
    const v = b('v'), t = b('t'), d = b('d'); v.add(lathe([[0, -.055], [.03, -.06], [.036, -.055], [.037, -.045], [.037, .055], [.033, .075], [.018, .095], [.0145, .11], [.0135, .145], [.0165, .147], [.0165, .155], [.0125, .156]], 26), 'bois', { c: '#2f8a5e' });
    d.add(new T.CylinderGeometry(.0378, .0378, .062, 20, 1, true, -1.25, 2.5), 'ecru', { p: [0, .005, 0], c: '#fff3d6', k: 1.6 }); d.add(new T.CylinderGeometry(.0382, .0382, .005, 18, 1, true, -1.1, 2.2), 'ecru', { p: [0, .026, 0], c: '#a8432e', k: 1.4 }); d.add(new T.CylinderGeometry(.0382, .0382, .003, 18, 1, true, -.9, 1.8), 'ecru', { p: [0, -.018, 0], c: '#a8432e', k: 1.4 }); // ancre de l'étiquette
    const n = { c: '#2c3a44', k: 1.2 }; d.b(0, .003, .0385, .003, .026, .002, 'ecru', n); d.b(0, .01, .0385, .013, .003, .002, 'ecru', n); d.add(ring(.009, .0014, 10, PI), 'ecru', { p: [0, 0, .038], r: [0, 0, PI], ...n });
    d.add(cyl(.9, 14), 'ecru', { p: [0, .162, 0], s: [.012, .02, .012], c: '#c79a63', k: 1.5 }); v.add(lathe([[.0175, .128], [.0185, .14], [.0185, .158], [.012, .166], [0, .168]], 16), 'bois', { c: '#b8301f' }); for (let i = 0; i < 4; i++) v.add(cap(.0042, .01, 6), 'bois', { p: [cos(i * 1.6) * .0165, .124 - (i % 2) * .006, sin(i * 1.6) * .0165], c: '#b8301f' });
    for (let i = 0; i < 3; i++) t.add(ring(.0165, .0026, 14), 'bois', { p: [0, .1 + i * .005, 0], r: [H, 0, 0], k: 2.4 });
  },
  montre(b) {
    const t = b('t'), p = b('p'), Y = .045, L = { k: 1.25 }; disc(t, 'laiton', 0, Y, 0, .056, .018, { ...L, d: 32 }); t.add(ring(.053, .0055, 34), 'laiton', { p: [0, Y, .01], k: 1.5 }); t.add(sph(20), 'laiton', { p: [0, Y, -.007], s: [.053, .053, .011], ...L }); disc(p, 'bois', 0, Y, .0085, .05, .004, { d: 30, c: '#f8f0dc' });
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; p.add(box(), 'bois', { p: [sin(a) * .041, Y + cos(a) * .041, .0112], r: [0, 0, -a], s: [i % 3 ? .0022 : .0046, i % 3 ? .007 : .011, .0012], c: '#20282c' }); }
    const aig = (a, l, w, c) => p.add(box(), 'bois', { p: [sin(a) * l * .42, Y + cos(a) * l * .42, .013], r: [0, 0, -a], s: [w, l, .0014], c }); aig((4 + 12 / 60) / 12 * TAU, .027, .0052, '#1c2a3c'); aig(12 / 60 * TAU, .04, .0034, '#1c2a3c'); aig(3.6, .038, .0014, '#d0432c'); disc(t, 'laiton', 0, Y, .0142, .0042, .003, { d: 12, k: 1.5 });
    t.add(cyl(1, 14), 'laiton', { p: [0, Y + .062, 0], s: [.0075, .014, .0075], ...L }); t.add(cyl(.9, 12), 'laiton', { p: [0, Y + .072, 0], s: [.0105, .009, .0105], k: 1.5 }); t.add(ring(.0145, .0026, 16), 'laiton', { p: [0, Y + .078, 0], ...L });
    const C = new T.CatmullRomCurve3([[.013, .125, 0], [.045, .13, .004], [.069, .1, .006], [.073, .05, .004], [.069, .0, 0], [.074, -.045, 0]].map(q => new T.Vector3(...q))), M = 17; for (let i = 0; i < M; i++) { const q = C.getPointAt(i / (M - 1)), d = C.getTangentAt(i / (M - 1)); t.add(new T.TorusGeometry(.0062, .0016, 4, 8), 'laiton', { p: q.toArray(), r: [i % 2 ? H * .8 : 0, 0, Math.atan2(d.y, d.x), 'ZXY'], s: [1.25, .8, 1], k: 1.4 }); }
  },
  sextant(b) {
    const t = b('t'), v = b('v'), o = { k: 1.25 }, Y = .115, L = .165, A = .56, S = (r, a) => [sin(a) * r, Y - cos(a) * r]; // sommet en haut, limbe gradué en bas
    const P = []; for (let i = 0; i <= 16; i++) P.push(S(L + .012, lerp(-A, A, i / 16))); for (let i = 16; i >= 0; i--) P.push(S(L - .008, lerp(-A, A, i / 16))); t.add(ext(P, .006, .0012), 'laiton', { p: [0, 0, 0], ...o }); for (let i = 0; i <= 16; i++) { const a = lerp(-A * .94, A * .94, i / 16), q = S(L + (i % 4 ? .006 : .003), a); t.add(box(), 'noir', { p: [q[0], q[1], .0048], r: [0, 0, a], s: [.0015, i % 4 ? .007 : .013, .001], k: .6 }); }
    for (const s of [-1, 1]) bar(t, 'laiton', [0, Y, 0], [...S(L - .004, s * A * .96), 0], .0055, o); t.add(ring(.066, .0034, 20, 1.1), 'laiton', { p: [0, Y, 0], r: [0, 0, -H - .55], ...o }); bar(t, 'laiton', [...S(.105, -A), 0], [...S(.105, A), 0], .004, o); disc(t, 'laiton', 0, Y, .004, .016, .016, o); disc(t, 'acier', 0, Y, .013, .007, .006, { d: 6, k: 3.6 });
    const a = .2; bar(t, 'laiton', [0, Y, .011], [...S(L + .014, a), .011], .0056, { c: '#fff0c0', k: 1.7 }); const e = S(L + .006, a); t.b(e[0], e[1], .013, .03, .02, .008, 'laiton', { r: [0, 0, a], k: 1.6 }); disc(t, 'acier', S(L + .02, a)[0], S(L + .02, a)[1], .012, .0085, .012, { k: 3, d: 12 }); // lunette et miroirs
    bar(t, 'laiton', [-.085, .05, .022], [.02, .05, .022], .0115, { d: 16, k: 1.3 }); bar(t, 'noir', [-.108, .05, .022], [-.083, .05, .022], .015, { d: 16, k: 1.6 }); t.add(ring(.012, .003, 16), 'laiton', { p: [.02, .05, .022], r: [0, H, 0], k: 1.6 }); t.b(-.035, .05, .01, .012, .012, .018, 'laiton', o);
    t.b(.0, Y + .016, .016, .034, .034, .005, 'laiton', { r: [0, .7, 0], ...o }); v.add(box(), 'bois', { p: [.002, Y + .016, .0195], r: [0, .7, 0], s: [.028, .028, .003], c: '#cfe6ee' }); v.add(box(), 'bois', { p: [.052, .052, .014], r: [0, -.7, 0], s: [.02, .026, .003], c: '#d9563f' }); v.add(box(), 'bois', { p: [.066, .052, .014], r: [0, -.7, 0], s: [.02, .026, .003], c: '#2f8a6e' });
    t.add(lathe([[.0, -.05], [.011, -.049], [.0135, -.03], [.0115, 0], [.0135, .03], [.011, .049], [0, .05]], 14), 'bois', { p: [0, .0, -.028], k: 1.6 }); for (const y of [-.036, .036]) bar(t, 'laiton', [0, y, -.028], [0, y, 0], .0042, o);
  },
  perle(b) {
    const p = b('p'), v = b('v'), Y = .0, coq = (g, dy) => (u, w) => { const a = lerp(-1.28, 1.28, u), rr = .088 * (1 - .14 * a * a * .5) * (.97 + .03 * cos(u * PI * 18)), r = .006 + w * rr, h = Math.pow(1 - w, 1.6) * .034 + (g ? 0 : .0028 * cos(u * PI * 18) * w); return [sin(a) * r, h + dy, cos(a) * r - .045]; };
    for (const [s, rx] of [[-1, .1], [1, -1.4]]) { const o = { p: [0, Y + (s > 0 ? .022 : 0), s > 0 ? -.012 : 0], r: [rx, 0, 0] }, m = f => { const g = surf(f, 36, 6), q = g.attributes.position; if (s < 0) for (let i = 0; i < q.count; i++) q.setY(i, -q.getY(i)); g.computeVertexNormals(); return g; }; p.add(m(coq(0, .003)), 'bois', { ...o, c: s > 0 ? '#d9b48e' : '#c99f7c' }); v.add(m(coq(1, 0)), 'bois', { ...o, c: '#f6e6e4' }); }
    v.add(sph(16), 'bois', { p: [0, .002, .01], s: [.036, .013, .028], c: '#e8a9a0' }); v.add(sph(24), 'bois', { p: [0, .024, .012], s: .0225, c: '#1b1b2b' }); p.add(cap(.009, .03, 8), 'bois', { p: [0, .008, -.05], r: [0, 0, H], c: '#8f6a4c' });
  },
  cloche(b) { // tenue par l'anse de corde, pend sous la main
    const t = b('t'), Y = -.185; t.add(lathe([[.004, .128], [.022, .127], [.032, .12], [.037, .105], [.04, .07], [.047, .035], [.06, .01], [.068, 0], [.067, -.004], [.059, -.002], [.05, .016], [.04, .04], [.034, .07], [.03, .1], [.004, .112]], 26), 'laiton', { p: [0, Y, 0], k: 1.3 }); for (const [y, r] of [[.1, .0378], [.094, .0385], [.026, .0515], [.01, .0605]]) t.add(ring(r, .002, 24), 'laiton', { p: [0, Y + y, 0], r: [H, 0, 0], k: 1.7 });
    bar(t, 'acier', [0, Y + .1, 0], [.012, Y - .004, 0], .0035, { k: 2.6 }); t.add(sph(12), 'acier', { p: [.013, Y - .01, 0], s: .013, k: 2.8 }); t.add(cyl(.8, 14), 'laiton', { p: [0, Y + .134, 0], s: [.013, .014, .013] }); t.add(ring(.015, .0048, 16), 'laiton', { p: [0, Y + .153, 0], k: 1.4 });
    t.add(tube([[0, Y + .148, .008], [.03, -.012, .008], [.036, .012, 0], [0, .03, 0], [-.036, .012, 0], [-.03, -.012, -.008], [0, Y + .148, -.008]], .0068, 26, 6), 'bois', { k: 2.4 }); for (let i = 0; i < 5; i++) t.add(ring(.0085, .0028, 9), 'bois', { p: [(i - 2) * .0085, .028 - Math.abs(i - 2) * .003, 0], r: [0, H, 0], c: '#d9563f', k: 2.6 }); t.add(ring(.012, .005, 12), 'bois', { p: [0, Y + .168, 0], r: [H, 0, 0], k: 2.6 });
  },
  // ---- soins
  bandage(b) {
    const d = b('d'), t = b('t'), Y = .035, bl = { c: '#ffffff', k: 2.1 }, rg = { c: '#d81e14', k: 1.6 }; d.add(rbox(.175, .115, .062, .02), 'ecru', { p: [0, Y, 0], ...bl }); d.add(rbox(.179, .012, .067, .005), 'ecru', { p: [0, Y + .024, 0], c: '#d9d2c2', k: 1.6 }); for (const s of [-1, 1]) croix(d, 0, Y - .014, s * .032, .058, rg); croix(d, 0, Y - .014, .0321, .058, rg);
    for (const s of [-1, 1]) { d.b(s * .058, Y, 0, .014, .119, .067, 'cuir', { k: 1.5, e: .003 }); t.add(ext([[-.011, -.008], [.011, -.008], [.011, .008], [-.011, .008]], .002, .001, [[0, 0, .005]]), 'laiton', { p: [s * .058, Y + .024, .0355], k: 1.3 }); }
    d.add(cyl(1, 24), 'ecru', { p: [0, Y + .083, 0], r: [0, 0, H], s: [.027, .1, .027], ...bl }); for (const s of [-1, 1]) d.add(spire(.004, .024, 4, s * .0505, .0012), 'cuir', { p: [0, Y + .083, 0], k: 1.6 }); d.add(cyl(1, 24), 'ecru', { p: [0, Y + .083, 0], r: [0, 0, H], s: [.0278, .017, .0278], ...rg }); d.add(surf((u, w) => [(w - .5) * .1, Y + .084 - u * .036, .0268 + sin(u * 5) * .005 + u * .008], 8, 1), 'ecru', { ...bl, k: 1.9 });
  },
  plaque(b) {
    const m = b('m'), h = b('h'), d = b('d'), Y = .04, W = v => v < .55 ? lerp(.028, .088, Math.pow(v / .55, .7)) : lerp(.088, .07, (v - .55) / .45), f = k => (u, v) => { const a = (u - .5) * 2, y = (v - .5) * .22; return [a * W(v), y - (v > .8 ? (v - .8) * .16 * Math.max(0, cos(a * 2)) : 0), .035 * (1 - a * a) + .012 * Math.max(0, 1 - Math.abs(a) * 5) - .012 - k]; };
    m.add(surf(f(0), 16, 14), 'acier', { p: [0, Y, 0], c: '#6fa3b4' }); h.add(surf(f(.008), 10, 8), 'noir', { p: [0, Y, 0], k: 1.3 }); const B = []; for (const [n, e] of [[10, u => [u, 0]], [12, u => [1, u]], [10, u => [1 - u, 1]], [12, u => [0, 1 - u]]]) for (let i = 0; i < n; i++) { const q = f(.004)(...e(i / n)); B.push([q[0], q[1] + Y, q[2]]); } B.push(B[0]); h.add(tube(B, .0055, 70, 6), 'laiton', { k: 1.2 });
    for (const [u, v] of [[.12, .93], [.88, .93], [.1, .55], [.9, .55], [.2, .2], [.8, .2]]) { const q = f(0)(u, v); h.add(sph(8), 'laiton', { p: [q[0], q[1] + Y, q[2] + .002], s: [.0075, .0075, .005], k: 1.6 }); } for (const v of [.36, .68]) m.add(tube(Array.from({ length: 9 }, (_, i) => { const q = f(-.001)(.1 + i * .1, v - .06 * Math.abs(i - 4) / 4); return [q[0], q[1] + Y, q[2]]; }), .0032, 16, 5), 'peint', { c: '#bfe0e6' });
    for (const s of [-1, 1]) { d.add(tube([[s * .05, Y + .1, .0], [s * .056, Y + .125, -.018], [s * .05, Y + .09, -.05], [s * .045, Y + .03, -.045], [s * .05, Y - .03, -.012]], .0065, 18, 6), 'cuir', { k: 1.6, s: [1, 1, 1] }); }
  },
  // ---- lancers
  leurre(b) {
    const d = b('d'), t = b('t'), g = b('g'), Y = .035, j = { c: '#ffc23a', k: 1.9 }; d.add(rbox(.112, .125, .066, .012), 'ecru', { p: [0, Y, 0], ...j }); for (const x of [-1, 1]) for (const y of [-1, 1]) t.b(x * .048, Y + y * .054, 0, .02, .022, .071, 'noir', { k: 2.2, e: .004 });
    for (const s of [-1, 1]) { t.add(lathe([[.001, -.004], [.011, -.003], [.015, -.012], [.034, .004], [.04, .007], [.043, .003], [.043, -.004]], 26), 'noir', { p: [0, Y - .01, s * .036], r: [s * H, 0, 0], k: 1.7 }); t.add(ring(.041, .0045, 26), 'laiton', { p: [0, Y - .01, s * .038], k: 1.3 }); disc(t, 'laiton', 0, Y - .01, s * .036, .011, .008, { k: 1.5 }); for (const r of [.021, .031]) t.add(new T.TorusGeometry(r, .0014, 4, 20), 'acier', { p: [0, Y - .01, s * .041], k: 3 }); for (let i = 0; i < 2; i++) t.add(box(), 'acier', { p: [0, Y - .01, s * .0415], r: [0, 0, i * H + H / 2], s: [.08, .0024, .002], k: 3 }); }
    bar(t, 'acier', [.036, Y + .06, 0], [.052, Y + .15, 0], .0024, { k: 3.6 }); g.add(sph(10), 'bois', { p: [.053, Y + .154, 0], s: .0065, c: '#ff5a3a' }); g.add(sph(8), 'bois', { p: [-.036, Y + .046, .034], s: .0055, c: '#7dffcf' }); t.add(cyl(1, 12), 'laiton', { p: [-.03, Y + .068, 0], s: [.012, .012, .012], k: 1.4 });
    t.add(tube([[-.05, Y + .05, 0], [-.066, Y + .035, 0], [-.066, Y - .035, 0], [-.05, Y - .05, 0]], .0048, 14, 6), 'noir', { k: 2.4 });
  },
  charge(b) {
    const t = b('t'), d = b('d'), g = b('g'), Y = .045; t.add(sph(26), 'acier', { p: [0, Y, 0], s: .07, c: '#9fb4b6', k: 1.5 }); d.add(lathe([[.0695, -.012], [.0718, -.01], [.0725, 0], [.0718, .01], [.0695, .012]], 32), 'ecru', { p: [0, Y - .004, 0], c: '#e0301c', k: 1.7 }); for (let i = 0; i < 8; i++) t.add(sph(6), 'laiton', { p: [cos(i * TAU / 8) * .0725, Y - .004, sin(i * TAU / 8) * .0725], s: .005, k: 1.5 });
    t.add(lathe([[.026, 0], [.026, .01], [.019, .013], [.018, .024], [.012, .025], [.011, .01]], 20), 'laiton', { p: [0, Y + .064, 0], k: 1.3 }); d.add(tube([[0, Y + .075, 0], [.002, Y + .1, 0], [.02, Y + .117, .004], [.042, Y + .11, .008], [.055, Y + .124, .01]], .005, 22, 6), 'ecru', { c: '#d8b684', k: 1.7 }); for (let i = 0; i < 5; i++) d.add(ring(.0052, .0013, 8), 'cuir', { p: [[.0005, .004, .013, .026, .038][i], Y + [.092, .105, .114, .1165, .112][i], [0, .001, .003, .005, .007][i]], r: [H, [0, -.5, -1, -1.6, -1.8][i], 0], k: 1.2 });
    g.add(sph(10), 'bois', { p: [.057, Y + .127, .01], s: .0085, c: '#ffb23a' }); g.add(sph(8), 'bois', { p: [.057, Y + .127, .01], s: .0055, c: '#fff4c8' }); for (let i = 0; i < 7; i++) { const a = i * TAU / 7; g.add(cone(4), 'bois', { p: [.057 + cos(a) * .012, Y + .127 + sin(a) * .012, .01], r: [0, 0, a - H], s: [.003, .014, .003], c: i % 2 ? '#ff7a2a' : '#ffd060' }); }
  },
  // ---- munitions
  clous(b) {
    const m = b('m'), t = b('t'), d = b('d'), R = rng(3), w = .12, h = .062, p = .076, bo = { k: 1.7 }; t.b(0, -.012, 0, w, .006, p, 'bois', bo); for (const s of [-1, 1]) { t.b(0, .018, s * p / 2, w + .006, h, .007, 'bois', { ...bo, k: 1.9 }); t.b(s * w / 2, .018, 0, .007, h, p, 'bois', bo); d.add(rbox(.06, .034, .002, .0008), 'ecru', { p: [0, .018, s * (p / 2 + .0042)], c: '#fff0d0', k: 1.7 }); t.add(box(), 'noir', { p: [-.003, .018, s * (p / 2 + .0056)], r: [0, 0, H], s: [.0045, .036, .001], k: .7 }); t.add(box(), 'noir', { p: [.017, .018, s * (p / 2 + .0056)], s: [.004, .015, .001], k: .7 }); t.add(box(), 'noir', { p: [s * .054, .018, p / 2 + .004], s: [.004, h * .8, .0012], k: 1.5 }); }
    t.b(0, .033, 0, w - .006, .004, p - .006, 'noir', { k: .8 }); for (let i = 0; i < 24; i++) { const x = (i % 6 - 2.5) * .0175 + (R() - .5) * .006, z = ((i / 6 | 0) - 1.5) * .016 + (R() - .5) * .006, l = .035 + R() * .03, a = (R() - .5) * .036, c = (R() - .5) * .024, T0 = [x + a, .034 + l, z + c]; bar(m, 'acier', [x, .03, z], T0, .0026, { d: 5, c: '#a9b4b4' }); m.add(cyl(1, 8), 'acier', { p: T0, r: [c / l, 0, -a / l], s: [.0065, .003, .0065], c: '#cdd6d4' }); }
  },
  cartouches(b) {
    const t = b('t'), d = b('d'), w = .118, p = .066; for (const s of [-1, 1]) { d.b(0, .003, s * p / 2, w, .06, .004, 'ecru', { c: '#c9a06a', k: 1.5, e: .001 }); d.b(s * w / 2, .003, 0, .004, .06, p, 'ecru', { c: '#b58c58', k: 1.4, e: .001 }); d.b(0, .003, s * (p / 2 + .0024), w * .98, .024, .002, 'ecru', { c: '#c8361f', k: 1.5, e: .0008 }); disc(t, 'laiton', 0, .003, s * (p / 2 + .004), .0085, .002, { k: 1.6 }); } d.b(0, -.025, 0, w, .004, p, 'ecru', { c: '#a88050', e: .001 });
    d.add(surf((u, v) => [(u - .5) * w, .033 + v * .034, -p / 2 - v * .024], 1, 1), 'ecru', { c: '#d8b07a', k: 1.5 }); for (let i = 0; i < 8; i++) { const x = (i % 4 - 1.5) * .0275, z = (i < 4 ? -1 : 1) * .0148, y = i === 5 ? .02 : 0; d.add(cyl(1, 14), 'ecru', { p: [x, .02 + y, z], s: [.0125, .07, .0125], c: '#e0321e', k: 1.6 }); t.add(cyl(1, 14), 'laiton', { p: [x, .061 + y, z], s: [.0128, .02, .0128], k: 1.4 }); t.add(cyl(1, 14), 'laiton', { p: [x, .0715 + y, z], s: [.0142, .003, .0142], k: 1.6 }); t.add(cyl(1, 8), 'acier', { p: [x, .0735 + y, z], s: [.0045, .002, .0045], k: 4 }); }
  },
  fleches(b) { // fagot dressé, pointes en haut
    const m = b('m'), t = b('t'); for (let i = 0; i < 7; i++) { const a = i * TAU / 6, r = i < 6 ? .0145 : 0, x = cos(a) * r, z = sin(a) * r, dy = (i % 3) * .008, X = x * 2, Z = z * 2; bar(t, 'bois', [x * 1.25, -.115 + dy, z * 1.25], [X, .165 + dy, Z], .0042, { d: 6, k: 2.3 }); m.add(cone(4), 'acier', { p: [X, .185 + dy, Z], r: [0, i, 0], s: [.0125, .044, .0065], c: '#b9c6c6' }); t.add(cyl(1, 7), 'laiton', { p: [X, .163 + dy, Z], s: [.0062, .011, .0062], k: 1.4 }); for (let q = 0; q < 3; q++) { const e = q * TAU / 3 + a; t.add(ext([[.002, -.03], [.016, -.034], [.017, .012], [.002, .03]], .0012, 0), 'laiton', { p: [x * 1.25, -.078 + dy, z * 1.25], r: [0, e, 0], c: q ? '#fff3dc' : '#ff4a2a', k: 1.7 }); } }
    for (const y of [-.008, 0, .008]) t.add(ring(.0268, .0042, 18), 'noir', { p: [0, y, 0], r: [H, 0, 0], k: 2.8 });
  },
  obus(b) {
    const t = b('t'), c = b('c'); for (let i = -1; i < 2; i++) { const o = { p: [i * .052, 0, 0] }; t.add(lathe([[0, -.05], [.0245, -.05], [.0245, -.045], [.022, -.043], [.0235, -.038], [.0235, .035], [.021, .058], [.015, .078], [.008, .09], [0, .094]], 18), 'laiton', { ...o, k: 1.35 }); t.add(cyl(1, 18), 'acier', { p: [i * .052, .03, 0], s: [.0243, .008, .0243], k: 2.8 }); c.add(cyl(1, 18), 'peint', { p: [i * .052, -.022, 0], s: [.0242, .014, .0242], c: '#ffc0a8', k: 1.7 }); t.add(cone(10), 'acier', { p: [i * .052, .093, 0], s: [.008, .014, .008], k: 3.6 }); }
    t.b(0, -.056, 0, .165, .016, .06, 'bois', { k: 1.7, e: .004 }); for (const s of [-1, 1]) t.b(0, .006, s * .0255, .15, .012, .004, 'noir', { k: 2.6, e: .001 }); for (const s of [-1, 1]) t.b(s * .0775, .006, 0, .004, .012, .05, 'noir', { k: 2.6, e: .001 });
  },
  fusees(b) {
    const d = b('d'), t = b('t'), a0 = H; for (let i = 0; i < 3; i++) { const a = a0 + i * TAU / 3, x = cos(a) * .0245, z = -sin(a) * .0245, y = .02 + (i % 2) * .008; d.add(cyl(1, 16), 'ecru', { p: [x, y, z], s: [.021, .13, .021], c: '#e8321c', k: 1.7 }); d.add(cyl(1, 16), 'ecru', { p: [x, y + .035, z], s: [.0214, .012, .0214], c: '#fff6e0', k: 1.9 }); d.add(cone(16), 'ecru', { p: [x, y + .081, z], s: [.0225, .034, .0225], c: '#ffe2a0', k: 1.7 }); t.add(cyl(1, 16), 'laiton', { p: [x, y - .062, z], s: [.0225, .012, .0225], k: 1.4 }); d.add(tube([[x, y - .068, z], [x * 1.2, y - .082, z * 1.2], [x * 1.7, y - .09, z * 1.4]], .0024, 6, 4), 'ecru', { c: '#fff0d0', k: 1.6 }); }
    for (const y of [-.012, .034]) { const P = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * TAU, q = .0375 + .0098 * cos(3 * (a - a0)); P.push([cos(a) * q, y - .004, -sin(a) * q]); } t.add(tube(P, .0036, 40, 5), 'noir', { k: 2.8 }); }
  },
  harpons(b) { // fagot dressé, barbelures en haut
    const m = b('m'), h = b('h'), c = b('c'); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .5, x = cos(a) * .0125, z = sin(a) * .0125, X = cos(a) * .034, dy = (i % 2) * .02, Z = sin(a) * .024; const P = q => [lerp(x, X, q), lerp(-.11, .13 + dy, q), lerp(z, Z, q)], e = P(1); bar(m, 'acier', P(0), e, .0056, { d: 8, c: '#7f9094' }); m.add(ext([[0, .052], [.008, .026], [.019, -.008], [.017, -.014], [.005, .004], [.005, -.016], [-.005, -.016], [-.005, .004], [-.017, -.014], [-.019, -.008], [-.008, .026]], .0045, .0012), 'acier', { p: [e[0], e[1] + .012, e[2]], r: [0, (i - 1.5) * .5, -(e[0] - x) * 4], c: '#c3d0d0' }); bar(c, 'peint', P(.76), P(.86), .0085, { d: 10, c: '#ffb09a', k: 1.8 }); h.add(ring(.0085, .0025, 10), 'laiton', { p: [x, -.118, z], r: [0, a, 0], k: 1.4 }); }
    for (const y of [-.008, 0, .008]) h.add(ring(.0255, .0042, 18), 'noir', { p: [0, y, 0], r: [H, 0, 0], s: [1, .9, 1], k: 2.4 }); h.add(ring(.0215, .004, 16), 'noir', { p: [0, -.08, 0], r: [H, 0, 0], k: 2.4 });
  },
  // ---- inconnu : petit sac noué
  sac(b) {
    const d = b('d'), t = b('t'), pl = (u, k) => 1 + k * sin(u * TAU * 7) + k * .5 * sin(u * TAU * 3 + 1); d.add(surf((u, w) => { const a = u * TAU, r = (w < .06 ? w / .06 * .045 : lerp(.02, .068, Math.pow(sin(lerp(.75, PI, (w - .06) / .94)), .8))) * pl(u, .012 + w * .05); return [cos(a) * r, -.04 + w * .115, sin(a) * r]; }, 34, 14), 'ecru', { c: '#c9a676', k: 1.5 });
    d.add(surf((u, w) => { const a = u * TAU, r = (.017 + w * .024) * pl(u, .1 * w + .03); return [cos(a) * r, .074 + w * .034, sin(a) * r]; }, 34, 4), 'ecru', { c: '#d8b888', k: 1.6 }); for (const y of [.071, .078]) t.add(ring(.0205, .004, 18), 'bois', { p: [0, y, 0], r: [H, 0, 0], c: '#ff9a7a', k: 2.2 }); for (const s of [-1, 1]) { t.add(ring(.013, .0032, 14), 'bois', { p: [s * .014, .07, .023], r: [-.2, 0, s * .4], s: [1.2, .75, 1], c: '#ff9a7a', k: 2.2 }); t.add(tube([[s * .003, .072, .023], [s * .012, .05, .046], [s * .015, .03, .062]], .0032, 8, 5), 'bois', { c: '#ff9a7a', k: 2.2 }); }
  }
};
// géométries en cache ; chaque appel rend un nouveau groupe, donc rien n'est partagé que les formes et les matières
const cache = {};
export function buildObjet(id) {
  if (!Object.hasOwn(F, id)) id = 'sac'; const L = cache[id] || (cache[id] = (() => { const B = {}; F[id](k => B[k] || (B[k] = new Bld(AT[k] || 'tromblon'))); return Object.entries(B).map(([k, b]) => [k, b.geom()]); })());
  const G = new T.Group(); for (const [k, g] of L) { const m = new T.Mesh(g, mat(k)); m.castShadow = k !== 'g'; m.receiveShadow = k !== 'g' && k !== 'w'; G.add(m); } return G;
}
