// Particules, traînées, projectiles, ondes
import * as T from 'three';
import { rand } from './util.js';
import { glowTex } from './models.js';
const N = 520;
export class FX {
  constructor(scene) {
    this.s = scene; this.i = 0; const g = new T.BufferGeometry(); this.p = new Float32Array(N * 3).fill(-999); this.c = new Float32Array(N * 4); this.z = new Float32Array(N); this.d = Array.from({ length: N }, () => ({ l: 0, m: 1, v: new T.Vector3(), g: 0, s: 0, gr: 0, a: 1 }));
    g.setAttribute('position', new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('col', new T.BufferAttribute(this.c, 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('sz', new T.BufferAttribute(this.z, 1).setUsage(T.DynamicDrawUsage)); this.g = g; this.hs = { value: 800 };
    this.m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { t: { value: glowTex() }, h: this.hs }, vertexShader: 'attribute vec4 col;attribute float sz;uniform float h;varying vec4 c;void main(){c=col;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(sz*h/max(.1,-p.z),220.);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform sampler2D t;varying vec4 c;void main(){float a=texture2D(t,gl_PointCoord).a;float k=abs(c.a);a*=k;gl_FragColor=vec4(c.rgb*a,c.a<0.?0.:a);}' })); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m);
    this.tr = Array.from({ length: 26 }, () => { const m = new T.Mesh(new T.CylinderGeometry(.018, .018, 1, 5).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending })); m.visible = false; scene.add(m); return { m, l: 0 }; }); this.ti = 0; this.rings = []; this.shots = [];
    this.fl = new T.PointLight('#ffc27a', 0, 14, 1.8); scene.add(this.fl);
  }
  // add<0 : particule lumineuse
  put(x, y, z, vx, vy, vz, col, size, life, o = {}) { const i = this.i = (this.i + 1) % N, d = this.d[i], c = _c.set(col); d.l = d.m = life; d.v.set(vx, vy, vz); d.g = o.g || 0; d.s = size; d.gr = o.gr || 0; d.a = o.a || 1; d.dr = o.dr || 0; d.add = o.add; this.p.set([x, y, z], i * 3); this.c.set([c.r, c.g, c.b, 0], i * 4); }
  sparks(p, n, col = '#ffc070') { for (let i = 0; i < n; i++) this.put(p.x, p.y, p.z, rand(-4, 4), rand(0, 5), rand(-4, 4), col, .1, rand(.2, .5), { g: 12, add: 1, a: 2 }); }
  dust(p, n, col = '#cdb594', s = 1) { for (let i = 0; i < n; i++) this.put(p.x + rand(-.2, .2) * s, p.y + .1, p.z + rand(-.2, .2) * s, rand(-1, 1) * s, rand(.3, 1.4) * s, rand(-1, 1) * s, col, .5 * s, rand(.5, 1.1), { gr: 1.3 * s, a: .35, dr: 2 }); }
  splash(p, n) { for (let i = 0; i < n; i++) this.put(p.x, p.y, p.z, rand(-1.6, 1.6), rand(1, 3.4), rand(-1.6, 1.6), '#dff2ee', .16, rand(.3, .6), { g: 9, a: .7 }); }
  boom(p, s = 1) { this.sparks(p, 24); for (let i = 0; i < 22; i++) { this.put(p.x, p.y + .3, p.z, rand(-5, 5) * s, rand(0, 6) * s, rand(-5, 5) * s, i % 2 ? '#ff9a4a' : '#ffd890', rand(1, 2) * s, rand(.2, .45), { add: 1, a: 1.4, dr: 4 }); this.put(p.x, p.y + .4, p.z, rand(-3, 3) * s, rand(1, 4) * s, rand(-3, 3) * s, '#5b544c', 1.4 * s, rand(.8, 1.9), { gr: 2 * s, a: .55, dr: 2 }); } this.flash(p, 60 * s); }
  flash(p, k = 14) { this.fl.position.copy(p); this.fl.intensity = k; }
  trace(a, b, col = '#ffe2ac', w = 1) { const t = this.tr[this.ti = (this.ti + 1) % 26], L = a.distanceTo(b); t.m.position.copy(a).lerp(b, .5); t.m.lookAt(b); t.m.scale.set(w, w, L); t.m.material.color.set(col); t.m.visible = true; t.l = t.k = .09; }
  ring(x, y, z, r, life, col = '#ff5a3c') { const m = new T.Mesh(new T.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, side: 2 })); m.position.set(x, y + .12, z); m.scale.setScalar(r); m.renderOrder = 3; this.s.add(m); this.rings.push({ m, l: life, k: life, r }); }
  update(dt) {
    this.fl.intensity *= Math.exp(-dt * 16);
    for (let i = 0; i < N; i++) { const d = this.d[i]; if (d.l <= 0) { if (this.z[i]) { this.z[i] = 0; this.p[i * 3 + 1] = -999; } continue; } d.l -= dt; const f = Math.max(0, d.l / d.m), q = i * 3; d.v.y -= d.g * dt; if (d.dr) d.v.multiplyScalar(Math.exp(-d.dr * dt)); this.p[q] += d.v.x * dt; this.p[q + 1] += d.v.y * dt; this.p[q + 2] += d.v.z * dt; d.s += d.gr * dt; this.z[i] = d.s; this.c[i * 4 + 3] = d.a * Math.min(1, f * 1.6) * (d.add ? -1 : 1); }
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
    for (const t of this.tr) if (t.l > 0) { t.l -= dt; t.m.material.opacity = Math.max(0, t.l / t.k); if (t.l <= 0) t.m.visible = false; }
    this.rings = this.rings.filter(r => { r.l -= dt; r.m.material.opacity = .35 + .5 * Math.abs(Math.sin(r.l * 9)); if (r.l > 0) return true; this.s.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); return false; });
  }
  clear() { for (const r of this.rings) r.l = 0; for (const d of this.d) d.l = 0; this.update(.001); }
}
const _c = new T.Color();
