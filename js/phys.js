// Collisions : boîtes orientées, cylindres, rampes, rangés dans une grille
import { clamp } from './util.js';
const CS = 8;
export class Phys {
  constructor(h) { this.h = h; this.g = new Map(); this.st = 0; }
  _put(c, r) {
    c.s = 0; for (let i = Math.floor((c.x - r) / CS); i <= Math.floor((c.x + r) / CS); i++) for (let j = Math.floor((c.z - r) / CS); j <= Math.floor((c.z + r) / CS); j++) {
      const k = i * 1000 + j; let a = this.g.get(k); if (!a) this.g.set(k, a = []); a.push(c);
    } return c;
  }
  box(x, z, hx, hz, yaw, y0, y1) { return this._put({ t: 0, x, z, hx, hz, c: Math.cos(yaw), n: Math.sin(yaw), y0, y1 }, Math.hypot(hx, hz)); }
  cyl(x, z, r, y0, y1) { return this._put({ t: 1, x, z, r, y0, y1 }, r); }
  // rampe : ya au bord -z local, yb au bord +z local
  ramp(x, z, hx, hz, yaw, ya, yb) { return this._put({ t: 2, x, z, hx, hz, c: Math.cos(yaw), n: Math.sin(yaw), ya, yb, y0: Math.min(ya, yb) - .4, y1: Math.max(ya, yb) }, Math.hypot(hx, hz)); }
  near(x, z, r, f) {
    const s = ++this.st;
    for (let i = Math.floor((x - r) / CS); i <= Math.floor((x + r) / CS); i++) for (let j = Math.floor((z - r) / CS); j <= Math.floor((z + r) / CS); j++) {
      const a = this.g.get(i * 1000 + j); if (a) for (const c of a) if (c.s !== s) { c.s = s; f(c); }
    }
  }
  ground(x, z, y, step = .62) {
    let g = this.h(x, z);
    this.near(x, z, .3, c => {
      const dx = x - c.x, dz = z - c.z; let top;
      if (c.t === 1) { if (dx * dx + dz * dz > (c.r + .1) ** 2) return; top = c.y1; }
      else {
        const lx = dx * c.c - dz * c.n, lz = dx * c.n + dz * c.c;
        if (Math.abs(lx) > c.hx + .1 || Math.abs(lz) > c.hz + .1) return;
        top = c.t === 2 ? c.ya + (c.yb - c.ya) * clamp((lz + c.hz) / (2 * c.hz), 0, 1) : c.y1;
      }
      if (top <= y + (c.t === 2 ? .95 : step) && top > g) g = top;
    });
    return g;
  }
  // repousse un cylindre hors des obstacles ; renvoie vrai si contact
  push(p, r, h) {
    let hit = false, top = null; // sur une rampe, on traverse le bord du pont où elle mène
    this.near(p.x, p.z, .3, c => { if (c.t !== 2) return; const dx = p.x - c.x, dz = p.z - c.z, lx = dx * c.c - dz * c.n, lz = dx * c.n + dz * c.c; if (Math.abs(lx) > c.hx + .15 || Math.abs(lz) > c.hz + .4) return; const y = c.ya + (c.yb - c.ya) * clamp((lz + c.hz) / (2 * c.hz), 0, 1); if (Math.abs(y - p.y) < .8) top = Math.max(c.ya, c.yb); });
    for (let k = 0; k < 2; k++) this.near(p.x, p.z, r + .1, c => {
      if (c.t === 2 || c.y0 > p.y + h * .95 || c.y1 < p.y + .6 || top !== null && c.t === 0 && Math.abs(c.y1 - top) < .45) return;
      const dx = p.x - c.x, dz = p.z - c.z;
      if (c.t === 1) { const d = Math.hypot(dx, dz), m = c.r + r; if (d < m) { const q = d > .001 ? (m - d) / d : 0; p.x += dx * q; p.z += dz * q; hit = true; } return; }
      const lx = dx * c.c - dz * c.n, lz = dx * c.n + dz * c.c, qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
      let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez); if (d >= r) return;
      if (d > 1e-4) { ex *= (r - d) / d; ez *= (r - d) / d; }
      else { const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz); if (px < pz) { ex = (px + r) * Math.sign(lx || 1); ez = 0; } else { ez = (pz + r) * Math.sign(lz || 1); ex = 0; } }
      p.x += ex * c.c + ez * c.n; p.z += -ex * c.n + ez * c.c; hit = true;
    });
    return hit;
  }
  // rayon contre obstacles et terrain : distance ou max
  ray(o, d, max, terrain = true) {
    let best = max; const s = ++this.st, H = Math.hypot(d.x, d.z);
    const test = c => {
      const dx = o.x - c.x, dz = o.z - c.z;
      if (c.t === 1) {
        const a = d.x * d.x + d.z * d.z, b = dx * d.x + dz * d.z, q = dx * dx + dz * dz - c.r * c.r; let t0 = -1e9, t1 = 1e9;
        if (a > 1e-9) { const D = b * b - a * q; if (D < 0) return; const e = Math.sqrt(D); t0 = (-b - e) / a; t1 = (-b + e) / a; } else if (q > 0) return;
        if (Math.abs(d.y) > 1e-9) { let u = (c.y0 - o.y) / d.y, v = (c.y1 - o.y) / d.y; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); } else if (o.y < c.y0 || o.y > c.y1) return;
        if (t0 <= t1 && t1 > 0 && t0 > 0 && t0 < best) best = t0; return;
      }
      const lx = dx * c.c - dz * c.n, lz = dx * c.n + dz * c.c, vx = d.x * c.c - d.z * c.n, vz = d.x * c.n + d.z * c.c;
      if (c.t === 2) { // plan incliné
        const k = (c.yb - c.ya) / (2 * c.hz), den = d.y - k * vz; if (Math.abs(den) < 1e-6) return;
        const t = (c.ya + k * (lz + c.hz) - o.y) / den; if (t > 0 && t < best && Math.abs(lx + vx * t) < c.hx && Math.abs(lz + vz * t) < c.hz) best = t; return;
      }
      let t0 = 0, t1 = best;
      for (const [a, v, l, h] of [[lx, vx, -c.hx, c.hx], [lz, vz, -c.hz, c.hz], [o.y, d.y, c.y0, c.y1]]) {
        if (Math.abs(v) < 1e-9) { if (a < l || a > h) return; continue; }
        let u = (l - a) / v, w = (h - a) / v; if (u > w) [u, w] = [w, u]; if (u > t0) t0 = u; if (w < t1) t1 = w; if (t0 > t1) return;
      }
      if (t0 > 0 && t0 < best) best = t0;
    };
    const seen = new Set();
    for (let t = 0; ; t += CS * .45) {
      const tt = Math.min(t, max), i = Math.floor((o.x + d.x * tt) / CS), j = Math.floor((o.z + d.z * tt) / CS);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (a && b) continue; const k = (i + a) * 1000 + j + b; if (seen.has(k)) continue; seen.add(k); const A = this.g.get(k); if (A) for (const c of A) if (c.s !== s) { c.s = s; test(c); } }
      if (t >= max || t > best + CS || H < .05) break;
    }
    if (terrain) {
      let p = 0; for (let t = .5; t < best + 1.5; t += t < 20 ? .7 : 1.8) {
        const q = Math.min(t, best), y = o.y + d.y * q; if (y > 24 && d.y >= 0) break;
        if (y < this.h(o.x + d.x * q, o.z + d.z * q)) { let a = p, b = q; for (let k = 0; k < 7; k++) { const m = (a + b) / 2; if (o.y + d.y * m < this.h(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } best = Math.min(best, b); break; } p = q; if (q === best) break;
      }
    }
    return best;
  }
}
