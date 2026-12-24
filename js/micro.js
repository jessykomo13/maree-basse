// Voix de l'équipe : micro → 16 kHz → ADPCM 4 bits → réseau → haut-parleurs
import { ctx, sortie } from './audio.js';
const SR = 16000, PAS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], IDX = [-1, -1, -1, -1, 2, 4, 6, 8];
const pas = (e, c) => { const s = PAS[e.i]; let d = s >> 3; if (c & 4) d += s; if (c & 2) d += s >> 1; if (c & 1) d += s >> 2; e.p = Math.max(-32768, Math.min(32767, e.p + (c & 8 ? -d : d))); e.i = Math.max(0, Math.min(88, e.i + IDX[c & 7])); return e.p; };
// chaque paquet porte son état de départ : en perdre un ne casse pas la suite
export function coder(f, e) { const n = f.length & ~1, o = new Uint8Array(3 + n / 2); o[0] = e.p & 255; o[1] = e.p >> 8 & 255; o[2] = e.i; for (let k = 0; k < n; k++) { const v = Math.max(-1, Math.min(1, f[k])) * 32767 | 0, s = PAS[e.i]; let d = v - e.p, c = 0; if (d < 0) { c = 8; d = -d; } if (d >= s) { c |= 4; d -= s; } if (d >= s >> 1) { c |= 2; d -= s >> 1; } if (d >= s >> 2) c |= 1; pas(e, c); o[3 + (k >> 1)] |= k & 1 ? c << 4 : c; } let t = ''; for (const b of o) t += String.fromCharCode(b); return btoa(t); }
export function decoder(t) { const s = atob(t), e = { p: (s.charCodeAt(0) | s.charCodeAt(1) << 8) << 16 >> 16, i: Math.min(88, s.charCodeAt(2)) }, f = new Float32Array((s.length - 3) * 2); for (let k = 3; k < s.length; k++) { const b = s.charCodeAt(k); f[(k - 3) * 2] = pas(e, b & 15) / 32768; f[(k - 3) * 2 + 1] = pas(e, b >> 4) / 32768; } return f; }
export class Micro {
  constructor(net) { this.net = net; this.on = false; this.muet = false; this.tete = new Map(); this.parle = 0; }
  async ouvrir() {
    const C = ctx(); if (!C || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'absent';
    try { this.flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { return e && e.name === 'NotFoundError' ? 'introuvable' : 'refus'; }
    const s = this.src = C.createMediaStreamSource(this.flux), n = this.noeud = C.createScriptProcessor(2048, 1, 1), muet = this.fin = C.createGain(); muet.gain.value = 0; this.reste = []; this.ph = 0; this.e = { p: 0, i: 0 }; this.garde = 0;
    n.onaudioprocess = v => this.prise(v.inputBuffer.getChannelData(0), C.sampleRate); s.connect(n); n.connect(muet); muet.connect(C.destination); this.on = true; this.muet = false; return 'ok';
  }
  prise(d, sr) {
    if (this.muet) return; const r = sr / SR; let m = 0; for (const v of d) m += v * v; m = Math.sqrt(m / d.length); this.niv = m; if (m > .009) this.garde = 9; else this.garde--; // on n'envoie que quand ça parle
    if (this.garde < 0) { this.reste.length = 0; this.ph = 0; return; } this.parle = .4;
    for (; this.ph < d.length; this.ph += r) { const a = Math.floor(this.ph), b = Math.min(d.length, Math.max(a + 1, Math.floor(this.ph + r))); let s = 0; for (let i = a; i < b; i++) s += d[i]; this.reste.push(s / (b - a)); } this.ph -= d.length;
    const T = this.net.lien && this.net.lien.trame || 2560; while (this.reste.length >= T) this.net.voix(coder(this.reste.splice(0, T), this.e));
  }
  entendre(de, t) {
    const C = ctx(); if (!C || typeof t !== 'string' || t.length > 4000) return false; let f; try { f = decoder(t); } catch (e) { return false; } if (!f.length) return false; const b = C.createBuffer(1, f.length, SR); b.copyToChannel(f, 0); const s = C.createBufferSource(); s.buffer = b; let g = this.tete.get(de); if (!g) { g = { g: C.createGain(), t: 0 }; g.g.gain.value = 1.35; g.g.connect(sortie()); this.tete.set(de, g); }
    s.connect(g.g); const now = C.currentTime; if (g.t < now + .02) g.t = now + .14; if (g.t > now + 1.2) return true; s.start(g.t); g.t += b.duration; return true;
  }
  couper() { this.on = false; if (this.flux) for (const t of this.flux.getTracks()) t.stop(); for (const n of [this.src, this.noeud, this.fin]) if (n) n.disconnect(); this.flux = this.src = this.noeud = this.fin = null; }
}
