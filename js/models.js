// Assemble et anime les modèles sculptés en C++
import * as T from 'three';
import { TAU, clamp, lerp, smooth, damp, angDiff, sph, cyl, ik, boneQuat } from './util.js';
import { M, part, mpart, pbr } from './assets.js';
import { PERSOS, parures } from './persos.js';
import { buildObjet } from './objets.js';
import { buildGun, NEW_GUNS, nock } from './armes.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
// ancres des armes : poignée, garde-main, bouche
export const GUNS = {
  percuteur: { grip: [0, -.055, .05], fore: [-.03, -.06, .035], muz: [0, .05, -.24] }, cloueuse: { grip: [0, -.06, .115], fore: [0, -.05, -.215], muz: [0, .03, -.5] },
  longcours: { grip: [0, -.06, .15], fore: [0, -.02, -.29], muz: [0, .036, -.83] }, tromblon: { grip: [0, -.06, .15], fore: [0, -.04, -.27], muz: [0, .032, -.66] }, harpon: { grip: [0, -.06, .175], fore: [0, -.08, -.18], muz: [0, .05, -.9] },
  ...NEW_GUNS, objet: { objet: 1, grip: [0, 0, 0], muz: [0, .05, -.15] }
};
const gunOf = id => GUNS[id] || (id && id.startsWith('o_') ? GUNS.objet : GUNS.percuteur);
export const makeGun = id => id.startsWith('o_') ? buildObjet(id.slice(2)) : NEW_GUNS[id] ? buildGun(id) : part(id, 'all');
// teintes de la toile (multiplient la couleur cuite)
export const COATS = { corail: [1, .95, .95], ocre: [1.2, 2.3, 1.1], verdigris: [.42, 2.0, 2.9], ardoise: [.55, 1.6, 2.8], prune: [.75, .9, 2.2], sable: [1.25, 2.9, 3.6], nuit: [.16, .55, .95], ivoire: [1.7, 5.2, 7.6], sapin: [.28, 1.5, .95] };
const tintM = {};
const coatMat = (c, w) => tintM[c + w] || (() => { const t = M.diver.tex, m = pbr(t.a, t.n, t.o); m.userData.tint.value.setRGB(...COATS[c]); const p2 = PERSOS[w].p2; if (p2) m.userData.tint2.value.setRGB(...p2); return tintM[c + w] = m; })();
// pose de liaison du squelette, identique à la sculpture
const AD = V(.7071, -.7071, 0), BIND = (() => {
  const l = [], add = (p, d, f) => { const q = new T.Quaternion(); if (d) boneQuat(q, d, f); l.push(new T.Matrix4().compose(p, q, V(1, 1, 1)).invert()); };
  add(V(0, .93, 0)); add(V(0, 1.53, 0)); const S = V(.2, 1.372, .005), E = S.clone().addScaledVector(AD, .265);
  for (const P of [S, E]) for (const s of [-1, 1]) add(V(P.x * s, P.y, P.z), V(AD.x * s, AD.y, 0), V(s * .25, -.15, 1));
  const H = V(.092, .955, 0), K = V(.1, .505, -.008), F = V(.11, .075, .012); for (const [a, b] of [[H, K], [K, F]]) for (const s of [-1, 1]) add(V(a.x * s, a.y, a.z), V((b.x - a.x) * s, b.y - a.y, b.z - a.z), V(0, 0, -1)); for (const s of [-1, 1]) add(V(s * .11, 0, .012)); return l;
})();
// corps sans le casque d'origine : on retire les triangles portés par la tête
let bare; const bareGeo = () => bare || (bare = (() => { const g = M.diver.parts.all, I = g.index, S = g.attributes.skinIndex, W = g.attributes.skinWeight, hd = i => { let w = 0; for (let c = 0; c < 4; c++) if (S.getComponent(i, c) === 1) w += W.getComponent(i, c); return w > .5; }, ix = []; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2); if (!(hd(a) && hd(b) && hd(c))) ix.push(a, b, c); } const q = new T.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(ix); return q; })());
export class Human {
  constructor(o = {}) {
    this.root = new T.Group(); this.in = new T.Group(); this.root.add(this.in); this.ph = Math.random() * 6; this.coat = o.coat || 'corail'; this.who = 'enora'; this.acc = [];
    const B = BIND.map(() => new T.Bone()); this.in.add(...B); [this.body, this.head] = B; this.A = [[B[2], B[4]], [B[3], B[5]]]; this.L = [[B[6], B[8]], [B[7], B[9]]]; this.F = [B[10], B[11]];
    this.mesh = new T.SkinnedMesh(M.diver.parts.all, coatMat(this.coat, 'enora')); this.mesh.castShadow = this.mesh.receiveShadow = true;  this.mesh.boundingSphere = new T.Sphere(V(0, 1, 0), 2); this.in.add(this.mesh); this.mesh.bind(new T.Skeleton(B, BIND), new T.Matrix4());
    this.gun = new T.Group(); this.in.add(this.gun); this.gid = null; this.muz = V(); if (o.who) this.setWho(o.who); this.s = { sp: 0, mx: 0, mz: -1, aim: 0, pitch: 0, cr: 0, spr: 0, air: 0, roll: 0, rel: 0, sign: 0, rec: 0, use: 0, draw: 0, sl: 0, sd: 1, lan: 0 };
  }
  setCoat(c) { this.coat = c; this.mesh.material = coatMat(c, this.who); }
  setWho(w) {
    if (!PERSOS[w] || w === this.who) return; this.who = w; for (const a of this.acc) a.removeFromParent(); this.acc = []; const P = parures(w); this.mesh.geometry = P ? bareGeo() : M.diver.parts.all; this.in.scale.set(...(PERSOS[w].sc || [1, 1, 1])); this.setCoat(this.coat);
    if (P) for (const [l, i] of [[P.tete, 1], [P.corps, 0]]) for (const m of l) { m.updateMatrix(); m.matrix.premultiply(BIND[i]); m.matrixAutoUpdate = false; (i ? this.head : this.body).add(m); this.acc.push(m); }
  }
  show(v) { this.mesh.visible = v; for (const a of this.acc) a.visible = v; }
  setGun(id) { if (id === this.gid) return; this.gid = id; this.gun.clear(); if (id) this.gun.add(makeGun(id)); this.s.draw = this.s.sl = 0; }
  shadow(v) { this.root.traverse(o => { if (o.isMesh) o.castShadow = v && o.material.type !== 'MeshBasicMaterial'; }); }
  update(dt, tm) {
    // foulée : appui (le pied colle au sol, vitesse = celle du corps) puis envol ; la course raccourcit l'appui
    const s = this.s, ru = smooth(2.4, 5.6, s.sp), A = clamp(.22 + s.sp * .062, .2, .59), D = lerp(.6, .36, ru), w = s.sp > .15 ? TAU * D * s.sp / (2 * A) : 0; this.ph += w * dt;
    const mv = smooth(.1, 1, s.sp), ph = this.ph, sn = Math.sin(ph + (.5 - D) * Math.PI), cs = Math.cos(ph + (.5 - D) * Math.PI), bob = lerp(1 - Math.abs(sn), Math.abs(sn), ru) * lerp(.035, .06, ru) * mv, br = Math.sin(tm * 1.7) * .007 * (1 - mv), hy = .905 - s.cr * .34 - mv * lerp(.025, .055, ru) - bob + br - s.air * .02;
    { const y = this.root.rotation.y, v = dt > 0 ? clamp(angDiff(this.ly ?? y, y) / dt, -6, 6) : 0; this.ly = y; this.pen = damp(this.pen || 0, clamp(v * s.sp * .012, -.2, .2), 6, dt); this.acc_ = damp(this.acc_ || 0, clamp((s.sp - (this.lsp ?? s.sp)) / Math.max(dt, .004) * .016, -.14, .16), 7, dt); this.lsp = s.sp; }
    this.in.rotation.set(0, 0, 0); this.in.position.set(0, 0, 0);
    if (s.roll > 0) { const r = s.roll * TAU; this.in.position.y = .52; this.in.rotation.x = -r; this.in.position.addScaledVector(V(0, Math.cos(r), -Math.sin(r)), -.52 - .16 * Math.sin(s.roll * Math.PI)); this.in.position.y += -.0; }
    const cr = Math.max(s.cr, Math.sin(clamp(s.roll, 0, 1) * Math.PI)), b = this.body, lean = -(.05 + s.spr * .24 + ru * .07 + cr * .42 + (mv * .05 + this.acc_ * mv) * -s.mz) + s.aim * .03, GG = gunOf(this.gid), lan = s.lan > 0 ? 1 - s.lan : 0, sw = s.sl > 0 ? smooth(0, 1, 1 - s.sl) : 0, tw = (GG.bow ? -.62 : .22) * s.aim + (s.sl > 0 ? s.sd * (sw - .5) * 1.1 : 0) + cs * lerp(.1, .17, ru) * mv * (1 - s.aim * .7) * -s.mz;
    b.position.set(-sn * lerp(.024, .012, ru) * mv, hy, cr * .1); b.rotation.set(lean + Math.cos(ph * 2) * .014 * mv, tw, -s.mx * mv * .06 + this.pen + sn * .022 * mv, 'YXZ'); b.updateMatrix();
    this.head.position.set(0, .6, 0).applyMatrix4(b.matrix); this.head.rotation.set(s.pitch * .7 + lean * .25 - s.use * .35, Math.sin(tm * .6) * .06 * (1 - s.aim) * (1 - mv) - cs * .1 * mv * (1 - s.aim) * -s.mz, s.aim * -.1 - this.pen * .6 - sn * .015 * mv, 'YXZ');
    for (let i = 0; i < 2; i++) { // jambes
      const sd = i ? 1 : -1, u = ((ph / TAU + (i ? .5 : 0)) % 1 + 1) % 1, hip = V(sd * .092, .025, 0).applyMatrix4(b.matrix); let k, lift = 0, tal;
      if (u < D) { const t = u / D, e = smooth(.62, 1, t); k = A * (1 - 2 * t); tal = .3 * smooth(.16, 0, t) - .8 * e; lift = .085 * e * e; } else { const t = (u - D) / (1 - D), t2 = t * t, t3 = t2 * t, m = -2 * (1 - D) / D; k = A * (-1 * (2 * t3 - 3 * t2 + 1) + m * (t3 - 2 * t2 + t) + (3 * t2 - 2 * t3) + m * (t3 - t2)); lift = .085 * (1 - smooth(0, .5, t)) + Math.sin(Math.PI * Math.pow(t, .82)) * lerp(.085, .3, ru); tal = lerp(-.8, .3, smooth(.1, .85, t)) - Math.sin(Math.PI * t) * .55 * ru; } k *= mv; lift *= mv;
      let f = V(sd * (lerp(.11, .07, ru * mv) + cr * .06) + s.mx * k, .075 + lift, s.mz * k + (1 - mv) * (sd * -.07) * (1 + cr * 2.4) + .02); if (s.air > .01) f.lerp(V(sd * .12, .2 + (i ? .16 : .02), i ? -.16 : .16), s.air);
      const e = ik(this.L[i][0], this.L[i][1], hip, f, .45, .43, V(sd * .12, 0, -1)), F = this.F[i]; F.position.copy(e); F.position.y -= .075; F.rotation.set(tal * mv * (s.mz > .2 ? -.35 : Math.max(.3, -s.mz)) - s.air * .35, -sd * .12, 0);
    }
    // arme et bras
    const g = this.gun, has = this.gid && s.use < .5, G = GG, low = 1 - s.aim;
    g.visible = !!this.gid && !(G.objet && (s.lan > 0 && lan > .35 || s.use > .6)); const bx = lerp(.1, .06, s.aim), by = lerp(.24, .46, s.aim) - s.spr * .02 + Math.sin(ph * 2) * .012 * mv, bz = lerp(-.24, -.3, s.aim) + s.rec * .06;
    g.position.set(bx - sn * .012 * mv, by, bz + cs * .014 * mv); if (G.bow) g.position.set(lerp(-.02, .02, s.aim), lerp(.2, .5, s.aim), lerp(-.22, -.34, s.aim)).applyAxisAngle(UP, -tw); if (G.melee) g.position.set(lerp(.27, .2, s.aim), lerp(-.02, .3, s.aim), lerp(-.16, -.36, s.aim)); if (G.objet) { g.position.set(lerp(.3, .3, s.aim), lerp(.02, .5, s.aim), lerp(-.24, .06, s.aim)); if (s.lan > 0) g.position.set(lerp(.3, .1, lan), .5 + Math.sin(lan * Math.PI) * .34 - lan * .12, lerp(.2, -.56, smooth(0, .55, lan))); } if (s.sl > 0) g.position.set(s.sd * lerp(.38, -.34, sw), lerp(.52, .12, sw), -.3 - Math.sin(sw * Math.PI) * .24).applyAxisAngle(UP, -tw); g.position.applyMatrix4(b.matrix); g.rotation.set(s.pitch * s.aim - low * (.42 + s.spr * .1) + s.rec * .09 - s.rel * .5, low * (.5 + s.spr * .5) , low * .25 + s.rel * .35, 'YXZ'); if (G.bow) g.rotation.set(s.pitch * s.aim - low * .35, low * .75, -.14 * s.aim - low * .75, 'YXZ'); if (G.melee) g.rotation.set(lerp(-.75, .75, s.aim) + s.pitch * s.aim, lerp(.12, .35, s.aim), 0, 'YXZ'); if (G.objet) g.rotation.set(s.pitch * .4 * s.aim, .2, 0, 'YXZ'); if (s.sl > 0) g.rotation.set(lerp(.75, -.45, sw) + s.pitch * .6, s.sd * lerp(-1.35, 1.45, sw), s.sd * 1.25, 'YXZ'); if (s.use > 0) g.position.y -= s.use * .22; g.updateMatrix();
    this.muz.fromArray(G.muz).applyMatrix4(g.matrix);
    const hand = (i, tgt, pole) => { const sd = i ? 1 : -1, sh = V(sd * .2, .442, .005).applyMatrix4(b.matrix); ik(this.A[i][0], this.A[i][1], sh, tgt, .265, .35, pole || V(sd * .7, -1, .45)); };
    const swing = i => { const sd = i ? 1 : -1; return V(sd * .3, -.1 + s.spr * .3, (i ? -1 : 1) * cs * lerp(.17, .32, ru) * mv * -s.mz - .06 - s.spr * .1).applyMatrix4(b.matrix); };
    if (G.bow && this.gid) { const m = this.gun.children[0], nk = s.rel > .05; m.userData.draw(s.draw, !nk && s.ammo !== 0); const t = V(.012, -.012, nock(s.draw) + .035).applyMatrix4(g.matrix); if (s.rel > 0) t.lerp(V(.2, .56, .2).applyMatrix4(b.matrix), Math.min(1, s.rel * 1.1)); if (s.use > 0) t.lerp(swing(1), s.use); hand(1, t, V(1, lerp(-.8, -.3, s.aim), lerp(.5, .9, s.aim))); }
    else hand(1, this.gid ? V(...G.grip).applyMatrix4(g.matrix) : swing(1)); let l = this.gid && G.fore ? V(...G.fore).applyMatrix4(g.matrix) : swing(0);
    if (this.gid && s.rel > 0 && !G.bow && !G.melee && !G.objet) l.lerp(V(-.12, .05, -.2).applyMatrix4(b.matrix), Math.sin(Math.min(1, s.rel) * Math.PI)); if (s.use > 0) l.lerp(V(.02, .25 + Math.sin(tm * 9) * .03, -.3).applyMatrix4(b.matrix), s.use); if (s.sign > 0) l.lerp(V(-.36 + Math.sin(tm * 11) * .13, 1.02, -.08).applyMatrix4(b.matrix), Math.min(1, s.sign * 3)); hand(0, l);
  }
}

// ---- Cormoran
export function makeCormoran() {
  const root = new T.Group(); root.add(part('cormoran', 'corps')); const wing = s => { const a = new T.Group(), t = new T.Group(); a.add(mpart('cormoran', 'aile', s)); t.position.x = s * 1.03; t.add(mpart('cormoran', 'plume', s)); a.add(t); a.position.set(s * .2, .12, -.08); root.add(a); return [a, t]; }, L = wing(-1), R = wing(1), eye = eyeMesh(.06, [0, .4, -1.13]); root.add(eye);
  return { root, eye, flap(a, b) { L[0].rotation.z = -a; R[0].rotation.z = a; L[1].rotation.z = -b; R[1].rotation.z = b; } };
}
export const EYES = { calm: new T.Color('#8ff0dc'), sus: new T.Color('#ffd257'), hot: new T.Color('#ff4a32'), off: new T.Color('#1a2222') };
let glowT; export function glowTex() { if (glowT) return glowT; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return glowT = new T.CanvasTexture(c); }
export function eyeMesh(r, p) { const g = new T.Group(), m = new T.MeshBasicMaterial({ color: '#8ff0dc' }), s = new T.SpriteMaterial({ map: glowTex(), color: '#8ff0dc', blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: .8 }); g.add(new T.Mesh(sph(12), m)); g.children[0].scale.setScalar(r); const sp = new T.Sprite(s); sp.scale.setScalar(r * 9); g.add(sp); g.position.set(...p); g.set = c => { m.color.copy(c); s.color.copy(c); }; return g; }

export class Walker {
  constructor(scene, up, lo, legs, la, lb, o) { this.o = o; this.la = la; this.lb = lb; this.legs = legs.map(l => { const a = up(l), b = lo(l); scene.add(a, b); return { ...l, up: a, lo: b, f: V(), a: V(), b: V(), t: 1, foot: null }; }); this.scene = scene; }
  reset(root, h) { root.updateMatrixWorld(true); for (const l of this.legs) { l.f.fromArray(l.home).applyMatrix4(root.matrixWorld); l.f.y = h(l.f.x, l.f.z); l.t = 1; } }
  update(dt, root, body, vel, h, onStep) {
    root.updateMatrixWorld(true); const o = this.o, tmp = V(), vt = Math.hypot(vel.x, vel.z), dur = o.vif ? o.dur : clamp(.62 * o.step / Math.max(vt, .05), o.dur, o.dur * 2.1);
    this.legs.forEach((l, i) => {
      if (l.t < 1) { l.t = Math.min(1, l.t + dt / dur); if (l.t < .7) { tmp.fromArray(l.home).applyMatrix4(root.matrixWorld).addScaledVector(vel, o.lead + dur * (1 - l.t) * .5); tmp.y = h(tmp.x, tmp.z); l.b.lerp(tmp, 1 - Math.exp(-14 * dt)); } const e = l.t * l.t * (3 - 2 * l.t); l.f.lerpVectors(l.a, l.b, e); l.f.y += Math.sin(Math.pow(l.t, .8) * Math.PI) * o.lift * (.55 + .45 * Math.min(1, vt / 3)); if (l.t === 1 && onStep) onStep(l); }
      else { tmp.fromArray(l.home).applyMatrix4(root.matrixWorld).addScaledVector(vel, o.lead); const d = Math.hypot(tmp.x - l.f.x, tmp.z - l.f.z), free = this.legs.every((q, j) => j === i || q.t === 1 || q.grp === l.grp); if (d > o.step && free || d > o.step * 2.6) { l.t = 0; l.a.copy(l.f); l.b.set(tmp.x, h(tmp.x, tmp.z), tmp.z); } }
      const hip = V(...l.hip).applyMatrix4(body.matrixWorld), pole = V(l.home[0], 0, l.home[2]).applyQuaternion(root.quaternion).normalize().multiplyScalar(o.out).add(V(0, 1, 0)); ik(l.up, l.lo, hip, l.f, this.la, this.lb, pole);
    });
  }
  show(v) { for (const l of this.legs) l.up.visible = l.lo.visible = v; }
  dispose() { for (const l of this.legs) { this.scene.remove(l.up, l.lo); } }
}
// ---- Tourteau
export function makeCrab(scene) {
  const root = new T.Group(), body = new T.Group(); root.add(body); body.add(part('tourteau', 'corps')); const vm = new T.MeshBasicMaterial({ color: '#8ff0dc' });
  for (let i = -1; i <= 1; i++) { const v = new T.Mesh(sph(10), vm); v.scale.set(.062, .15, .03); v.position.set(i * .26, .245, .925); v.rotation.x = .35; body.add(v); }
  const eyes = [-1, 1].map(s => { const e = eyeMesh(.055, [s * .24, .46, -.925]); body.add(e); return e; });
  const claw = s => { const a = new T.Group(); a.position.set(s * .8, .02, -.62); a.add(mpart('tourteau', 'pince', s)); const j = new T.Group(); j.position.set(s * .1, .03, -.92); j.add(mpart('tourteau', 'doigt', s)); a.add(j); body.add(a); return [a, j]; }, cl = [claw(-1), claw(1)];
  const legs = []; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) legs.push({ hip: [s * .95, -.04, -.34 + i * .36], home: [s * 1.75, 0, -.8 + i * .82], grp: (i + (s > 0 ? 1 : 0)) % 2 });
  const w = new Walker(scene, () => part('tourteau', 'cuisse'), () => part('tourteau', 'tibia'), legs, .85, 1.18, { dur: .16, lift: .38, step: .5, lead: .12, out: .35 }); return { root, body, w, eyes, vm, cl };
}
export function makeUrchin() { const root = new T.Group(), b = new T.Group(); root.add(b); b.add(part('oursin', 'all')); const eye = eyeMesh(.1, [0, .38, 0]); b.add(eye); return { root, b, eye }; }
// ---- Le Phare
export function makePhare(scene) {
  const root = new T.Group(), body = new T.Group(); root.add(body); body.add(part('phare', 'corps')); const head = new T.Group(); head.position.y = 7.2; body.add(head); head.add(part('phare', 'tete')); const lamp = eyeMesh(.48, [0, .05, -.15]); lamp.children[1].scale.setScalar(5.5); head.add(lamp);
  const cg = new T.CylinderGeometry(.55, 5.2, 46, 24, 1, true); cg.translate(0, -23, 0); cg.rotateX(Math.PI / 2); // cône vers -Z
  const cm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color('#ffe9b0') }, o: { value: .34 } }, vertexShader: 'varying float d;varying vec3 n,v;void main(){d=-position.z/46.;vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;uniform float o;varying float d;varying vec3 n,v;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(c,o*e*pow(1.-d,1.1));}' });
  const beam = new T.Mesh(cg, cm); beam.position.set(0, .05, -.2); beam.renderOrder = 4; beam.frustumCulled = false; const bp = new T.Group(); bp.add(beam); head.add(bp);
  const legs = []; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; legs.push({ hip: [Math.sin(a) * 2, -.2, -Math.cos(a) * 2], home: [Math.sin(a) * 6.6, 0, -Math.cos(a) * 6.6], grp: i % 2, i }); }
  const knees = [], w = new Walker(scene, () => part('phare', 'cuisse'), () => { const k = new T.Group(); k.add(part('phare', 'tibia')); const m = new T.MeshBasicMaterial({ color: '#8ff0dc' }), s = new T.Mesh(sph(16), m); s.scale.setScalar(.5); k.add(s); k.knee = { m, s, hp: 120, max: 120 }; knees.push(k.knee); return k; }, legs, 7, 9.4, { dur: .75, lift: 2.2, step: 3.2, lead: .55, out: .5 });
  return { root, body, head, lamp, beam, bp, cm, w, knees };
}
// ---- Ballon d'extraction : seize fuseaux gonflés
export function makeBalloon() {
  const root = new T.Group(), bag = new T.Group(), g = new T.SphereGeometry(1, 96, 48), p = g.attributes.position, c = [], A = new T.Color('#c8432c'), B = new T.Color('#e6dcc6'), q = new T.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), f = Math.pow(Math.abs(Math.sin(a * 8)), .55), wr = .006 * Math.sin(y * 60 + Math.sin(a * 5) * 3) * (1 - f), r = 1 - .055 * (1 - f) + wr, k = y < 0 ? 1 - .36 * y * y : 1; p.setXYZ(i, p.getX(i) * r * k, y < 0 ? y * 1.24 : y * .95, p.getZ(i) * r * k); q.copy(y > .1 && y < .42 ? B : A).multiplyScalar(.45 + .55 * f); q.multiplyScalar(.92 + .16 * Math.sin(i * 1.7) * Math.sin(i * .31)); c.push(q.r, q.g, q.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .62, sheen: .4, sheenColor: '#ffb08a', emissive: '#e2543c', emissiveIntensity: .08 })); m.castShadow = true; bag.add(m); root.add(bag);
  const bk = part('bouee', 'nacelle'); root.add(bk); const fl = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: '#ffb45a', blending: T.AdditiveBlending, depthWrite: false })); fl.position.y = 3.4; root.add(fl); return { root, bag, bk, fl, mat: m.material };
}
export const makeBuoy = () => part('bouee', 'bouee');
// ---- contenants
const TOP = { caisse: .57, coffre: .565, casier: .53, arme: .375 };
export function makeCrate(kind) {
  const root = new T.Group(), lid = new T.Group();
  if (kind === 'corps') { const a = part('tourteau', 'corps'); a.scale.setScalar(.62); a.rotation.set(.5, .4, .7); a.position.y = .16; root.add(a); for (let i = 0; i < 4; i++) { const l = part('tourteau', i % 2 ? 'cuisse' : 'tibia'); l.scale.setScalar(.8); l.position.set(Math.cos(i * 1.7) * .9, .1, Math.sin(i * 1.7) * .8); l.rotation.set(1.5, 0, i * 1.3); root.add(l); } const c = part('tourteau', 'pince'); c.scale.setScalar(.7); c.position.set(-.5, .15, -.5); c.rotation.set(.1, .8, 1.2); root.add(c); }
  else { root.add(part('contenants', kind)); if (TOP[kind]) { lid.position.set(0, TOP[kind], kind === 'arme' ? .31 : .34); lid.add(part('contenants', kind + '_c')); root.add(lid); } }
  const gl = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: { coffre: '#ffb070', arme: '#ff8a6a' }[kind] || '#bff5e6', blending: T.AdditiveBlending, depthWrite: false, opacity: .22, transparent: true })); gl.position.y = .8; gl.scale.setScalar(1.3); root.add(gl);
  return { root, lid, gl };
}
