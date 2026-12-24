// Aéroglisseurs : sable, neige ou mer, quatre places. Le pilote fait foi pour toute l'équipe.
import * as T from 'three';
import { TAU, clamp, damp, angDamp, dist2, rand, rng, Geo, box, sph, cyl, tor, rbox, tube } from './util.js';
import { height, MAP, K1 } from './world.js';
import { sfx, moteur } from './audio.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), SIEGES = [[0, -.35], [-.62, .75], [.62, .75], [0, 1.45]], PONT = .62, COUL = ['#c8412e', '#d8a13e', '#4f9a88', '#5d7aa0'], mod = {};
function modele(i) {
  const k = i % 4; if (!mod[k]) {
    const G = new Geo(), a = (g, c, o) => G.add(g, c, o), C = COUL[k]; a(rbox(2.9, .62, 5.2, .3), '#22282f', { p: [0, .3, 0], k: 's' }); for (const z of [-1.7, -.6, .6, 1.7]) for (const s of [-1, 1]) a(sph(10), '#2c3338', { p: [s * 1.32, .26, z], s: [.32, .3, .62], k: 's' }); a(rbox(2.6, .2, 4.9, .09), C, { p: [0, .56, 0], k: 'p' }); a(rbox(1.5, .7, 1, .2), C, { p: [0, .85, -1.75], k: 'p' }); a(rbox(1.3, .5, .06, .02), '#9fd8d8', { p: [0, 1.42, -1.45], r: [-.4, 0, 0], k: 'm' });
    a(tube([[0, .7, -1], [0, 1.25, -.95]], .05, 4, 6), '#33403f', { k: 'm' }); a(tor(.23, .035, TAU, 18), '#c79a4e', { p: [0, 1.3, -.92], r: [-.5, 0, 0], k: 'm' }); for (const s of [-1, 1]) { a(tube([[s * 1.2, .62, -1.1], [s * 1.2, 1.35, -.9], [s * 1.2, 1.35, 1.5], [s * 1.2, .62, 1.7]], .045, 26, 6), '#d8d2c2', { k: 'm' }); a(cyl(1, 6), '#d8d2c2', { p: [s * 1.2, .98, .3], s: [.035, .75, .035], k: 'm' }); a(sph(10), '#ffe9b0', { p: [s * .5, .95, -2.27], s: [.16, .16, .08], k: 'g' }); a(rbox(.06, .6, .4, .03), C, { p: [s * .36, 1.36, 2.7], r: [0, s * .12, 0], k: 'p' }); }
    a(tor(.7, .07, TAU, 30), '#c79a4e', { p: [0, 1.36, 2.3], k: 'm' }); a(rbox(.5, .7, .7, .1), '#4b5a58', { p: [0, 1.0, 1.95], k: 'm' }); a(rbox(.7, .4, .5, .06), '#8a5a3c', { p: [-.8, .84, 1.7], k: 'w' }); mod[k] = G.build(); const h = new Geo(); for (let q = 0; q < 4; q++) h.add(box(), '#e8e2d2', { p: [Math.cos(q * 1.571) * .32, Math.sin(q * 1.571) * .32, 0], s: [.62, .16, .04], r: [.35, 0, q * 1.571], k: 'p' }); h.add(sph(10), '#c79a4e', { s: .13, k: 'm' }); mod[k + 'h'] = h.build();
  }
  const root = new T.Group(), inn = mod[k].clone(), hel = mod[k + 'h'].clone(); hel.position.set(0, 1.36, 2.3); inn.add(hel); root.add(inn); return { root, inn, hel };
}
export class Glisseur {
  constructor(g, i, x, z, yaw) { this.g = g; this.i = i; this.m = modele(i); this.pos = V(x, this.sol(x, z, 90), z); this.yaw = yaw; this.vx = this.vz = 0; this.vy = 0; this.pl = [null, null, null, null]; this.cd = 0; this.t = rand(0, 9); this.p = this.r = 0; this.dedans = false; this.nz = 0; this.poser(0); }
  sol(x, z, y) { return Math.max(this.g.world.phys.ground(x, z, y, .7), this.g.world.level); }
  libre() { return this.pl.findIndex(p => !p); } place(id) { return this.pl.indexOf(id); }
  // position d'un passager sur le pont
  siege(s, o) { const [x, z] = SIEGES[s] || SIEGES[0], c = Math.cos(this.yaw), n = Math.sin(this.yaw); return o.set(this.pos.x + x * c + z * n, this.pos.y + PONT + this.p * -z * .9 + this.r * -x, this.pos.z - x * n + z * c); }
  get v() { return Math.hypot(this.vx, this.vz); }
  piloter(dt, i) {
    const g = this.g, P = this.pos, c = Math.cos(this.yaw), n = Math.sin(this.yaw), f = clamp(-i.y, -1, 1), av = -(this.vx * n + this.vz * c); this.yaw -= clamp(i.x, -1, 1) * dt * (1.15 + Math.min(1, Math.abs(av) / 9) * .75) * (av < -1 ? -1 : 1); const F = f > 0 ? f * (i.sp ? 17 : 12.5) : f * 9; this.vx += -n * F * dt; this.vz += -c * F * dt;
    const lat = this.vx * c - this.vz * n, k = 1 - Math.exp(-dt * 1.9); this.vx -= lat * c * k; this.vz += lat * n * k; const fr = Math.exp(-dt * (f ? .55 : 1.1)); this.vx *= fr; this.vz *= fr; this.bouge(dt, true);
    this.cd -= dt; if (this.v > 8 && this.cd < 0) for (const e of g.foes) if (e.alive && !e.big && !e.air && e.rel !== 'allie' && dist2(e.pos, P) < 2.5 && Math.abs(e.pos.y - P.y) < 2) { this.cd = .5; e.hurt(this.v * 5, g.player, {}); g.ui.num(e.pos.clone().setY(e.pos.y + 1.2), this.v * 5, 'crit'); this.vx *= .72; this.vz *= .72; sfx('big'); g.trauma = Math.min(1, g.trauma + .4); break; }
    if ((this.nz -= dt) < 0) { this.nz = .8; if (this.v > 3) g.noise(P.x, P.z, 34, g.player); }
  }
  bouge(dt, moi) {
    const g = this.g, P = this.pos, N = Math.max(1, Math.ceil(this.v * dt / .4)); for (let q = 0; q < N; q++) { P.x += this.vx * dt / N; P.z += this.vz * dt / N; const ox = P.x, oz = P.z; if (g.world.phys.push(P, 1.35, 1.7) && moi) { const dx = P.x - ox, dz = P.z - oz, L = Math.hypot(dx, dz) || 1, vn = (this.vx * dx + this.vz * dz) / L; if (vn < 0) { if (vn < -6) { sfx('clank'); g.trauma = Math.min(1, g.trauma + .3); g.fx.sparks(P.clone().setY(P.y + .6), 10); } this.vx -= dx / L * vn * 1.25; this.vz -= dz / L * vn * 1.25; } } }
    const R = 212 * K1, r = Math.hypot(P.x, P.z); if (r > R) { P.x *= R / r; P.z *= R / r; this.vx *= .5; this.vz *= .5; } this.hauteur(dt);
  }
  hauteur(dt) { const P = this.pos, c = Math.cos(this.yaw), n = Math.sin(this.yaw), H = (x, z) => this.sol(P.x + x * c + z * n, P.z - x * n + z * c, P.y + 1.3), a = H(0, -2), b = H(0, 2), l = H(-1.1, 0), d = H(1.1, 0), y = Math.max((a + b) / 2, (l + d) / 2, H(0, 0)) + .1; if (P.y > y + .05) { this.vy -= 17 * dt; P.y = Math.max(y, P.y + this.vy * dt); } else { this.vy = Math.max(0, (y - P.y) / Math.max(dt, .008) * .5); this.vy = Math.min(this.vy, 5); P.y = damp(P.y, y, 14, dt); if (P.y < y - .7) P.y = y - .7; } this.p = damp(this.p, clamp((a - b) / 4, -.6, .6), 6, dt); this.r = damp(this.r, clamp((l - d) / 2.2, -.5, .5), 6, dt); }
  update(dt) {
    this.t += dt; const g = this.g, W = g.player; if (this.pl[0] !== g.net.nomMoi) { if (this.net && this.pl[0]) { const e = this.net, a = Math.min(.5, (performance.now() - e.t) / 1000), x = e.x + e.vx * a, z = e.z + e.vz * a; this.vx = e.vx; this.vz = e.vz; if (Math.hypot(x - this.pos.x, z - this.pos.z) > 20) this.pos.set(x, e.y, z); this.pos.x = damp(this.pos.x, x, 11, dt); this.pos.z = damp(this.pos.z, z, 11, dt); this.yaw = angDamp(this.yaw, e.yaw, 11, dt); this.hauteur(dt); } else { const f = Math.exp(-dt * 1.6); this.vx *= f; this.vz *= f; if (this.v > .1) this.bouge(dt, true); else if (dist2(this.pos, W.pos) < 130) this.hauteur(dt); } }
    this.poser(dt); const d = dist2(this.pos, (g.spec || W).pos); this.vu(d < Math.min(230, g.world.lim || 230)); if (!this.dedans) return; const on = !!this.pl[0]; this.m.hel.rotation.z += dt * (on ? 16 + this.v * 2 : this.v); if (on && d < 60 && Math.random() < dt * (8 + this.v * 3)) { const e = this.pos, w = e.y < g.world.level + .3, s = Math.random() < .5 ? -1 : 1, c = Math.cos(this.yaw), n = Math.sin(this.yaw), x = e.x + s * 1.5 * c + 1.6 * n, z = e.z - s * 1.5 * n + 1.6 * c; w ? g.fx.splash(V(x, e.y + .1, z), 3) : g.fx.dust(V(x, e.y, z), 1, MAP.glace ? '#eef6fa' : '#d9c3a0', 1.3); }
  }
  poser(dt) { const m = this.m; m.root.position.copy(this.pos); m.root.position.y += .04 + (this.pl[0] ? .07 + Math.sin(this.t * 5) * .025 : 0); m.root.rotation.y = this.yaw; m.inn.rotation.set(this.p, 0, -this.r, 'YXZ'); void dt; }
  vu(v) { if (v === this.dedans) return; this.dedans = v; v ? this.g.scene.add(this.m.root) : this.g.scene.remove(this.m.root); }
}
// un près de chaque départ d'équipe, les autres semés près des lieux
export function semer(g, sid, sp) { const R = rng(sid ^ 0x5eed), L = [], libre = (x, z) => height(x, z) > -3.8 && Math.hypot(x, z) < 165 * K1 && !L.some(q => dist2(q.pos, { x, z }) < 14); const tente = (cx, cz, a, b) => { for (let i = 0; i < 40; i++) { const t = R() * 6.28, d = a + R() * (b - a), p = { x: cx + Math.cos(t) * d, y: 0, z: cz + Math.sin(t) * d }; p.y = height(p.x, p.z); const o = { ...p }; if (!libre(p.x, p.z) || g.world.phys.push(p, 2.2, 2) || Math.abs(height(o.x + 2, o.z) - height(o.x - 2, o.z)) > 1.6 || Math.abs(height(o.x, o.z + 2) - height(o.x, o.z - 2)) > 1.6) continue; L.push(new Glisseur(g, L.length, o.x, o.z, R() * 6.28)); return; } }; tente(sp[0], sp[1], 9, 18); if (K1 > 1) tente(sp[0], sp[1], 9, 22); const N = Math.round(2 + K1 * 3); for (let i = 0; i < N; i++) { const p = MAP.pois[R() * MAP.pois.length | 0]; tente(p.x, p.z, p.r + 3, p.r + 14); } return L; }
export { moteur };
