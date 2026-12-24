// Personnages jouables : tête, équipement et talent de chacun
import * as T from 'three';
import { TAU, lerp, box, sph, cyl, cap, tor, rbox, lathe, tube, rng } from './util.js';
import { Bld, atlas, addZones } from './armes.js';
addZones('diver', { olive: [4, 12, 38, 58, 0], gris: [126, 20, 154, 62, 1], ecru: [284, 8, 332, 23, 0], cuir: [368, 402, 403, 415, 0], noir: [246, 262, 268, 274, 0], ciree: [44, 112, 100, 138, 0] });
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// t : talent. fouille, arc, arm (blindage), end (endurance), pas (bruit), boum, tenue (résistance aux explosions), sac, air, vit
export const PERSOS = {
  enora: { n: 'Enora', r: 'La glaneuse', d: 'Fouille deux fois plus vite.', coat: 'corail', t: { fouille: 2 } },
  titouan: { n: 'Titouan', r: 'L\'archer', d: 'Bande les arcs 40 % plus vite et retrouve toutes ses flèches.', coat: 'verdigris', p2: [.95, 1.05, .8], sc: [1, 1.03, 1], t: { arc: 1.4 } },
  berthe: { n: 'Berthe', r: 'La soudeuse', d: 'Blindage +40, mais marche un peu moins vite.', coat: 'ocre', p2: [1.2, .95, .75], sc: [1.1, 1, 1.12], t: { arm: 40, vit: .94 } },
  nils: { n: 'Nils', r: 'Le trappeur polaire', d: 'Endurance +50 %, pas feutrés, ne glisse jamais sur la glace.', coat: 'ardoise', p2: [1.5, 1.6, 1.7], sc: [1.04, 1, 1.06], t: { end: 1.5, pas: .5, glace: 1 } },
  zelie: { n: 'Zélie', r: 'L\'artificière', d: 'Explosions +50 %, elle en encaisse moitié moins. Part toujours avec 2 charges.', coat: 'prune', p2: [1.25, .9, 1.1], sc: [.95, .94, .95], t: { boum: 1.5, tenue: .5, charges: 2 } },
  morvan: { n: 'Capitaine Morvan', r: 'Le vieux scaphandrier', d: 'Sac +4 places et deux fois plus d\'air sous l\'eau.', coat: 'sable', p2: [1.1, 1.1, 1.25], sc: [1.06, 1.04, 1.08], t: { sac: 4, air: 2 } }
};
const lens = {}, verre = (c, e = .35) => lens[c] || (lens[c] = new T.MeshStandardMaterial({ color: c, roughness: .07, metalness: .55, emissive: c, emissiveIntensity: e }));
// anneaux [demi-largeur, demi-hauteur, z, décalage y] : capuches et casques souples
function coque(rings, y0, wob = 0, K = 26) {
  const p = [], ix = []; rings.forEach(([a, b, z, dy], i) => { for (let k = 0; k <= K; k++) { const t = k / K * TAU, w = 1 + wob * Math.sin(t * 5 + i * 1.7) * Math.min(1, i * .6); p.push(Math.cos(t) * a * w, y0 + dy + Math.sin(t) * b * w, z); } });
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const oval = (a, b, y, z, r, n = 40) => tube(Array.from({ length: n + 1 }, (_, i) => [Math.cos(i / n * TAU) * a, y + Math.sin(i / n * TAU) * b, z]), r, n * 2, 7);
// pièces communes, en coordonnées de la pose de liaison (avant = -Z, tête vers y 1.64)
function visage(D, B, S) { D.add(sph(22), 'noir', { p: [0, 1.635, -.02], s: [.097, .125, .1] }); D.add(cyl(1, 16), 'noir', { p: [0, 1.5, .005], s: [.066, .16, .066] }); // respirateur
  B.add(cyl(1, 20), 'acier', { p: [0, 1.552, -.118], r: [Math.PI / 2 - .25, 0, 0], s: [.043, .05, .04] }); B.add(tor(.041, .006, TAU, 20), 'laiton', { p: [0, 1.546, -.142], r: [-.25, 0, 0] }); for (const s of [-1, 1]) { B.add(cyl(1, 14), 'laiton', { p: [s * .055, 1.535, -.105], r: [Math.PI / 2, 0, s * .9], s: [.021, .05, .021] }); } void S; }
function lunettes(B, X, c, r = .036, y = 1.662, gap = .043, z = -.112) { for (const s of [-1, 1]) { B.add(tor(r, .0085, TAU, 24), 'laiton', { p: [s * gap, y, z], r: [0, s * .22, 0] }); B.add(cyl(1, 22), 'acier', { p: [s * gap, y, z + .012], r: [Math.PI / 2, 0, -s * .22], s: [r * .98, .03, r * .98] }); const m = new T.Mesh(sph(18), verre(c)); m.scale.set(r * .93, r * .93, .012); m.position.set(s * gap, y, z - .003); m.rotation.y = s * .22; X.push(m); } B.b(0, y, z + .003, .018, .012, .012, 'laiton'); }
const sangle = (D, y, a, b, r = .011) => D.add(tube(Array.from({ length: 25 }, (_, i) => { const t = i / 24 * TAU; return [Math.sin(t) * a, y, Math.cos(t) * b - .012]; }), r, 48, 6), 'cuir', { s: [1, 1, 1] });
const HEAD = {
  titouan(D, B, X, bD, bB) {
    visage(D, B); const c = '#5f8a5a', k = 1.25; D.add(coque([[.098, .128, -.112, 0], [.112, .142, -.108, 0], [.134, .16, -.06, .004], [.144, .166, .0, .01], [.138, .155, .07, .018], [.105, .118, .13, .03], [.05, .055, .175, .035], [.001, .001, .195, .03]], 1.64, .018), 'ecru', { c, k }); D.add(oval(.104, .134, 1.64, -.114, .0105), 'ecru', { c: '#4a7048', k });
    D.add(lathe([[.1, .1], [.128, .06], [.165, .0], [.205, -.05], [.22, -.075], [.212, -.08]], 30), 'ecru', { p: [0, 1.46, .015], s: [1.08, 1, .82], c, k }); lunettes(B, X, '#ffb640', .031); B.add(tor(.012, .004, TAU, 14), 'laiton', { p: [0, 1.475, -.135] });
    // carquois en travers du dos
    bD.add(cyl(.86, 18), 'cuir', { p: [.17, 1.3, .3], r: [.25, 0, -.38], s: [.06, .5, .06], k: 1.3 }); for (const o of [-.2, 0, .2]) bB.add(tor(.0585, .006, TAU, 20), 'laiton', { p: [.17 + Math.sin(.38) * o * 1.1, 1.3 + o, .3 + o * .25], r: [Math.PI / 2 + .25, .38, 0] }); const R = rng(3); for (let i = 0; i < 7; i++) { const x = .27 + (R() - .5) * .06, z = .365 + (R() - .5) * .06, h = .1 + R() * .06; bB.add(cyl(1, 6), 'bois', { p: [x, 1.55 + h / 2, z], r: [.25, 0, -.38], s: [.005, .22, .005], k: 1.8 }); for (let q = 0; q < 2; q++) bB.add(box(), 'laiton', { p: [x + .035, 1.62 + h / 2 + .02, z + .02], r: [.25, q * 1.57, -.38], s: [.036, .075, .003], c: i % 2 ? '#ff5a3a' : '#fff3dc', k: 1.6 }); }
  },
  berthe(D, B, X, bD, bB) {
    D.add(sph(20), 'cuir', { p: [0, 1.66, .01], s: [.122, .132, .13], k: 1.5 }); D.add(cyl(1, 16), 'noir', { p: [0, 1.5, .005], s: [.07, .16, .07] }); // masque à souder
    const g = coque([[.118, .16, .0, 0], [.124, .165, -.06, 0], [.118, .16, -.11, -.004], [.092, .135, -.158, -.012], [.062, .1, -.172, -.016], [.001, .001, -.174, -.016]], 1.632, 0, 8); g.rotateZ(0); const f = g.toNonIndexed(); f.computeVertexNormals(); B.add(f, 'acier', { k: 1.7 });
    B.b(0, 1.672, -.168, .15, .07, .024, 'laiton', { e: .006 }); const v = new T.Mesh(rbox(.124, .046, .012, .004), verre('#3dff9a', .8)); v.position.set(0, 1.672, -.18); X.push(v); for (const s of [-1, 1]) { B.add(cyl(1, 18), 'laiton', { p: [s * .126, 1.665, -.015], r: [0, 0, Math.PI / 2], s: [.032, .022, .032] }); B.add(sph(8), 'acier', { p: [s * .139, 1.665, -.015], s: .012 }); for (const y of [1.57, 1.6]) B.b(s * .032, y - .02, -.17, .04, .007, .01, 'noir', { k: .7 }); }
    sangle(D, 1.7, .126, .135, .009); // épaulières et tablier
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) bB.add(new T.SphereGeometry(1, 20, 10, 0, TAU, 0, 1.25), 'acier', { p: [s * (.195 + i * .036), 1.43 - i * .04, .0], r: [0, 0, -s * (.45 + i * .16)], s: [.112 - i * .006, .085, .12 - i * .006], k: 1.5 }); bB.add(sph(10), 'laiton', { p: [s * .235, 1.505, 0], s: .017 }); }
    bD.add(rbox(.27, .4, .02, .009), 'cuir', { p: [0, .99, -.2], r: [.05, 0, 0], k: 1.6 }); for (const s of [-1, 1]) bB.add(sph(8), 'laiton', { p: [s * .115, 1.17, -.205], s: .011 }); bB.add(cyl(1, 14), 'laiton', { p: [.21, .98, -.06], s: [.035, .16, .035] }); bB.z(.012, -.17, -.08, 'acier', { p: [.21, 1.08], d: 10 });
  },
  nils(D, B, X, bD, bB) {
    visage(D, B); const c = '#e9eef0', k = 1.15; D.add(coque([[.11, .14, -.095, 0], [.135, .162, -.06, .002], [.148, .172, .0, .008], [.142, .162, .07, .01], [.11, .13, .125, .006], [.05, .06, .155, 0], [.001, .001, .16, 0]], 1.64, .012), 'ecru', { c, k });
    const R = rng(9); for (let i = 0; i < 210; i++) { const a = i / 210 * TAU + R() * .05, t = R(), rx = .115 + t * .035, ry = .145 + t * .03, l = .045 + R() * .035; const g = new T.ConeGeometry(1, 1, 4); D.add(g, 'ecru', { p: [Math.cos(a) * rx, 1.64 + Math.sin(a) * ry, -.108 - R() * .02], r: [-.5 + R() * -.5, 0, a - Math.PI / 2 + (R() - .5) * .5, 'ZXY'], s: [.011, l, .011], c: R() < .35 ? '#d9cbb8' : '#fff9f0', k: 3.2 }); }
    B.add(rbox(.185, .078, .05, .02), 'noir', { p: [0, 1.665, -.108], k: 1.6 }); const v = new T.Mesh(new T.CapsuleGeometry(.029, .1, 6, 16).rotateZ(Math.PI / 2), verre('#ff7a2e', .3)); v.scale.z = .5; v.position.set(0, 1.665, -.13); X.push(v);
    for (let i = 0; i < 3; i++) D.add(tor(.118 + (i % 2) * .008, .03, TAU, 28), 'ecru', { p: [0, 1.475 - i * .032, -.0], r: [Math.PI / 2 + (i - 1) * .1, 0, 0], s: [1.05, .95, 1], c: i % 2 ? '#e9e2d2' : '#c8412e', k: 1.35 }); bD.add(rbox(.075, .3, .028, .012), 'ecru', { p: [-.1, 1.27, -.19], r: [.08, 0, .1], c: '#c8412e', k: 1.35 }); bD.add(rbox(.078, .05, .03, .01), 'ecru', { p: [-.115, 1.15, -.196], r: [.08, 0, .1], c: '#e9e2d2', k: 1.35 });
    // peau de bête sur les épaules
    for (let i = 0; i < 260; i++) { const a = R() * TAU, q = R(), r = .13 + q * .14, y = 1.485 - q * q * .12; bD.add(new T.ConeGeometry(1, 1, 4), 'ecru', { p: [Math.cos(a) * r * 1.12, y, Math.sin(a) * r * .8 + .02], r: [Math.sin(a) * 2, 0, -Math.cos(a) * 2], s: [.017, .085, .017], c: R() < .4 ? '#b8a68e' : '#efe4d0', k: 2.4 }); }
  },
  zelie(D, B, X, bD, bB) {
    visage(D, B); D.add(sph(24), 'cuir', { p: [0, 1.668, .012], s: [.12, .125, .122], k: 1.7 }); for (const s of [-1, 1]) { D.add(rbox(.03, .15, .1, .014), 'cuir', { p: [s * .108, 1.585, .0], r: [0, 0, s * .1], k: 1.7 }); B.add(tor(.018, .004, TAU, 14), 'laiton', { p: [s * .125, 1.6, .0], r: [0, Math.PI / 2, 0] }); // couettes tressées
      for (let i = 0; i < 9; i++) D.add(sph(9), 'ecru', { p: [s * (.118 + Math.sin(i * .5) * .025 + i * .004), 1.575 - i * .034, .045 + Math.sin(i * 1.57) * .01], s: [.024 - i * .0008, .025, .024 - i * .0008], c: '#ff7a24', k: 1.25 }); D.add(tor(.02, .007, TAU, 10), 'ecru', { p: [s * .165, 1.29, .05], r: [Math.PI / 2, 0, 0], c: '#58c7b0', k: 1.4 }); D.add(new T.ConeGeometry(1, 1, 8), 'ecru', { p: [s * .167, 1.25, .05], r: [Math.PI, 0, 0], s: [.022, .06, .022], c: '#ff7a24', k: 1.25 }); }
    for (let i = 0; i < 7; i++) D.add(sph(8), 'ecru', { p: [(i - 3) * .027, 1.742 - Math.abs(i - 3) * .008, -.09 + Math.abs(i - 3) * .006], s: [.02, .026, .018], c: '#ff7a24', k: 1.25 }); lunettes(B, X, '#4fd8ff', .041, 1.665, .047, -.113); sangle(D, 1.67, .123, .128, .01);
    // cartouchière de dynamite
    for (let i = 0; i < 6; i++) { const t = i / 5, x = lerp(-.13, .13, t), y = lerp(1.38, 1.08, t), z = -.185 - Math.sin(t * Math.PI) * .012; bB.add(cyl(1, 12), 'peintr', { p: [x, y, z - .012], r: [.05, 0, .16], s: [.0185, .115, .0185], c: '#ff6a4a', k: 1 }); bB.add(cyl(1, 12), 'laiton', { p: [x - .009, y + .058, z - .012], r: [.05, 0, .16], s: [.0195, .008, .0195] }); bB.add(cyl(1, 5), 'noir', { p: [x - .013, y + .082, z - .012], r: [.05, 0, .3], s: [.003, .045, .003], k: 2 }); } bD.add(tube([[-.2, 1.44, -.1], [-.13, 1.38, -.185], [0, 1.23, -.205], [.13, 1.08, -.19], [.2, 1.0, -.1]], .02, 24, 6), 'cuir', { k: 1.4 });
  },
  morvan(D, B, X, bD, bB) {
    D.add(cyl(1, 16), 'noir', { p: [0, 1.5, .005], s: [.07, .16, .07] }); B.add(sph(34), 'laiton', { p: [0, 1.665, -.005], s: [.168, .172, .168] }); B.add(lathe([[.125, .0], [.15, .02], [.17, .0], [.215, -.055], [.235, -.1], [.225, -.108]], 34), 'laiton', { p: [0, 1.505, .0], s: [1, 1, .9] }); for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU; B.add(cyl(1, 6), 'acier', { p: [Math.cos(a) * .2, 1.463, Math.sin(a) * .18], s: [.013, .022, .013], k: 1.4 }); } B.add(tor(.142, .013, TAU, 34), 'acier', { p: [0, 1.53, 0], r: [Math.PI / 2, 0, 0], k: 1.3 });
    const hub = (x, y, z, ry, rx, r, c) => { const q = new T.Euler(rx, ry, 0, 'YXZ'), at = (a, b, d) => V(a, b, d).applyEuler(q).add(V(x, y, z)).toArray(); B.add(cyl(1, 26), 'laiton', { p: at(0, 0, 0), r: [Math.PI / 2 + rx, 0, -ry, 'XYZ'], s: [r, .05, r] }); B.add(new T.TorusGeometry(r * .97, .012, 8, 28), 'acier', { p: at(0, 0, -.027), r: [rx, ry, 0], k: 1.5 }); const m = new T.Mesh(sph(22), verre(c)); m.scale.set(r * .9, r * .9, .016); m.position.set(...at(0, 0, -.024)); m.rotation.copy(q); X.push(m); for (const o of [-.4, .4]) { B.add(cyl(1, 8), 'laiton', { p: at(r * o, 0, -.043), r: [rx, ry, 0], s: [.006, r * 1.8, .006] }); } B.add(cyl(1, 8), 'laiton', { p: at(0, 0, -.043), r: [rx, ry, Math.PI / 2], s: [.006, r * 1.9, .006] }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5; B.add(sph(7), 'acier', { p: at(Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, -.036), s: .009, k: 1.6 }); } };
    hub(0, 1.665, -.155, 0, 0, .082, '#8fe6d2'); hub(-.155, 1.675, -.02, Math.PI / 2, 0, .052, '#8fe6d2'); hub(.155, 1.675, -.02, -Math.PI / 2, 0, .052, '#8fe6d2'); B.add(cyl(1, 14), 'laiton', { p: [0, 1.7, .165], r: [Math.PI / 2, 0, 0], s: [.034, .05, .034] });
    // la casquette, par-dessus le casque, évidemment
    D.add(lathe([[.0, .062], [.11, .06], [.128, .045], [.13, .02], [.104, .0], [.104, -.028]], 30), 'ecru', { p: [.012, 1.845, .0], r: [-.1, 0, -.09], c: '#f4f0e6', k: 1.6 }); D.add(cyl(1, 30), 'noir', { p: [.014, 1.83, .002], r: [-.1, 0, -.09], s: [.107, .032, .107], k: .8 }); D.add(new T.CylinderGeometry(1, 1.08, 1, 26, 1, false, Math.PI * .68, Math.PI * .64), 'noir', { p: [.012, 1.818, -.01], r: [.12, 0, -.09], s: [.15, .008, .16], k: .7 }); B.add(tor(.106, .004, TAU, 30), 'laiton', { p: [.014, 1.82, .002], r: [Math.PI / 2 - .1, .09, 0] }); B.add(tor(.012, .004, TAU, 14), 'laiton', { p: [.01, 1.843, -.112] }); B.b(.01, 1.836, -.113, .005, .034, .005, 'laiton');
  }
};
const cacheP = {};
// renvoie les pièces à accrocher : { tete: [...], corps: [...] }
export function parures(who) {
  if (!HEAD[who]) return null; if (!cacheP[who]) { const D = new Bld('diver'), B = new Bld('tromblon'), bD = new Bld('diver'), bB = new Bld('tromblon'), X = []; HEAD[who](D, B, X, bD, bB); const ms = l => l.filter(b => b.p.length).map(b => new T.Mesh(b.geom(), atlas(b.at))); cacheP[who] = { tete: [...ms([D, B]), ...X], corps: ms([bD, bB]) }; }
  const c = l => l.map(m => { const q = m.clone(); q.castShadow = true; q.receiveShadow = true; return q; }); return { tete: c(cacheP[who].tete), corps: c(cacheP[who].corps) };
}
