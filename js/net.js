// Jeu en équipe : un code, quatre joueurs au plus. Chacun simule sa partie ; un joueur (le meneur) fait foi pour les machines.
import * as T from 'three';
import { clamp, damp, angDamp, angDiff, dist2, rand, yawTo, lerp } from './util.js';
import { height, MAP, SPAWNS } from './world.js';
import { MAPS } from './maps.js';
import { SKIES } from './world.js';
import { Human } from './models.js';
import { PERSOS } from './persos.js';
import { IT, addTo, icon } from './items.js';
import { Micro } from './micro.js';
import { sfx } from './audio.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), $ = i => document.getElementById(i), num = (v, a, b, d = 0) => Number.isFinite(v) ? clamp(v, a, b) : d, r1 = v => Math.round(v * 10), txt = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').slice(0, n) : '';
const AL = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', hasard = () => Array.from({ length: 5 }, () => AL[Math.random() * AL.length | 0]).join(''), MAXI = 4, SS = 'maree-basse-equipe';
export const propre = s => String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O|0/g, 'Q').replace(/I|1/g, 'J').slice(0, 5);
const COUL = ['#7fd8c0', '#ffd257', '#ff9a84', '#b9a2ff'];
// ---------------- liaisons
// a) dans Claude : le salon de l'artefact
class Salle {
  constructor(net) { this.net = net; this.trame = 2560; this.vus = new Map(); this.f = null; }
  async ouvrir(code, hote) {
    const ns = await Promise.race([window.claude.use('room'), new Promise(r => setTimeout(() => r(null), 12000))]); if (!ns) throw Error('salon'); const r = this.r = await ns.join('mb-' + code.toLowerCase()), net = this.net; await r.presence({ h: hote ? 1 : 0 });
    const pairs = () => r.peers().filter(p => p.kind !== 'agent'); for (let i = 0; i < 25 && !pairs().some(p => p.sameTab); i++) await new Promise(q => setTimeout(q, 200)); const me = pairs().find(p => p.sameTab); if (!me) throw Error('salon'); this.id = me.peer; await new Promise(q => setTimeout(q, 1600));
    const autres = pairs().filter(p => !p.sameTab); if (!hote && !autres.length) { this.quitter(); throw Error('vide'); } if (autres.length >= MAXI) { this.quitter(); throw Error('plein'); }
    const lu = p => { const q = p.presence, v = this.vus.get(p.peer) || {}; if (q.f && q.f !== v.f) net.vuFiche(p.peer, q.f); if (q.e && q.e !== v.e) net.vuEtat(p.peer, q.e); if (q.v && q.v !== v.v) net.entendre(p.peer, q.v[1]); if (Array.isArray(q.q)) { let m = v.n || 0; for (const x of q.q) if (x && x[0] > m) { m = x[0]; net.recu(p.peer, x[1]); } v.n = m; } this.vus.set(p.peer, { ...v, f: q.f, e: q.e, v: q.v }); };
    const fin = () => net.perdu('La liaison avec l\'équipe est coupée');
    r.on('m', m => { if (!m.sameTab) net.recu(m.peer, m.data); }, fin); r.on('v', m => { if (!m.sameTab) net.entendre(m.peer, m.data); }); r.onPeers(c => { for (const p of c.left) { this.vus.delete(p.peer); net.parti(p.peer); } for (const p of [...c.joined, ...c.updated]) if (!p.sameTab && p.kind !== 'agent') lu(p); }); for (const p of autres) lu(p);
  }
  pousse(t, d) { const s = () => { this.q = this.q || []; this.qn = (this.qn || Date.now()); this.q.push([++this.qn, d]); while (this.q.length > 1 && JSON.stringify(this.q).length > 1650) this.q.shift(); this.r.presence({ q: this.q }).catch(() => {}); }; if (t === 'm' && this.lect) return s(); this.r.emit(t, d).catch(e => { if (e && e.code === 'not_permitted') { this.lect = 1; if (t === 'm') s(); else this.r.presence({ v: [Math.random(), d] }).catch(() => {}); } }); }
  envoie(m) { if (this.lect && m.t === 'i') m = { t: 'i', d: { ...m.d, s: m.d.s.slice(0, 22) } }; this.pousse('m', m); }
  etat(e) { this.r.presence({ e }).catch(() => {}); } fiche(f) { this.r.presence({ f }).catch(() => {}); } voix(b) { this.lect ? this.r.presence({ v: [Math.random(), b] }).catch(() => {}) : this.pousse('v', b); }
  quitter() { try { this.r && this.r.leave(); } catch (e) { /* déjà parti */ } }
}
// b) hors de Claude (fichier dans le navigateur) : liaison directe, l'hôte relaie
class Direct {
  constructor(net) { this.net = net; this.trame = 1280; this.cs = new Map(); }
  ouvrir(code, hote) {
    const P = window.PeerMB, net = this.net, o = window.PEER_OPT || { debug: 0 }; this.hote = hote; if (!P) return Promise.reject(Error('salon'));
    return new Promise((ok, ko) => {
      const pre = 'maree-basse-v1-', p = this.p = hote ? new P(pre + code, o) : new P(o), t = setTimeout(() => { p.destroy(); ko(Error('reseau')); }, 15000); let pret = 0;
      p.on('error', e => { if (pret) return; clearTimeout(t); p.destroy(); ko(Error(e.type === 'peer-unavailable' ? 'vide' : e.type === 'unavailable-id' ? 'pris' : 'reseau')); }); p.on('disconnected', () => { if (pret && !p.destroyed) try { p.reconnect(); } catch (e) { /* tant pis */ } });
      p.on('open', id => { this.id = id; if (hote) { pret = 1; clearTimeout(t); ok(); return; } const c = p.connect(pre + code, { serialization: 'json', reliable: true }); this.brancher(c, () => { pret = 1; clearTimeout(t); ok(); }, ko); });
      if (hote) p.on('connection', c => { if (this.cs.size >= MAXI - 1) { c.on('open', () => { c.send({ t: 'plein!' }); setTimeout(() => c.close(), 400); }); return; } this.brancher(c); });
    });
  }
  brancher(c, ouvert, ko) {
    const net = this.net; c.on('open', () => { this.cs.set(c.peer, c); if (this.hote && this.fi) c.send({ t: 'f', de: this.id, d: this.fi }); ouvert && ouvert(); });
    c.on('data', m => { if (!m || typeof m !== 'object') return; if (m.t === 'plein!') { ko && ko(Error('plein')); return net.perdu('Cette équipe est complète'); } if (this.hote) { m.de = c.peer; if (m.a !== this.id) for (const [k, q] of this.cs) if (k !== c.peer && (!m.a || m.a === k) && q.open) q.send(m); if (m.a && m.a !== this.id) return; } const de = String(m.de || c.peer); if (de === this.id) return; if (m.t === 'f') net.vuFiche(de, m.d); else if (m.t === 'e') net.vuEtat(de, m.d); else if (m.t === 'v') net.entendre(de, m.d); else if (m.t === 'part') net.parti(String(m.d)); else net.recu(de, m); });
    const f = () => { if (!this.cs.delete(c.peer)) return; if (this.hote) { net.parti(c.peer); this.envoie({ t: 'part', d: c.peer }); } else net.perdu('L\'hôte est parti'); }; c.on('close', f); c.on('error', f); if (c.peerConnection) c.peerConnection.addEventListener('connectionstatechange', () => { if (['failed', 'closed'].includes(c.peerConnection.connectionState)) f(); });
  }
  envoie(m) { m = { ...m, de: this.id }; for (const [k, c] of this.cs) if (c.open && (!this.hote || !m.a || m.a === k)) c.send(m); }
  etat(d) { this.envoie({ t: 'e', d }); } fiche(d) { this.fi = d; this.envoie({ t: 'f', d }); } voix(d) { this.envoie({ t: 'v', d }); }
  quitter() { try { this.p && this.p.destroy(); } catch (e) { /* déjà parti */ } }
}
// ---------------- un allié humain, vu d'ici
class Ami {
  constructor(g, id, n) { this.g = g; this.id = id; this.type = 'ami'; this.rang = n; this.col = COUL[n % 4]; this.pos = V(0, -50, 0); this.but = V(); this.vel = V(); this.eh = 1.5; this.vis = 1; this.hp = 100; this.sh = 0; this.alive = true; this.safe = false; this.rolling = 0; this.cr = false; this.yaw = this.ty = 0; this.pit = 0; this.fl = 0; this.n = null; this.f = {}; this.vu = Date.now(); this.t = rand(0, 9); this.dt = 0; this.h = new Human({ coat: 'corail' }); this.dedans = false; }
  get nom() { return this.f.nom || 'Glaneur'; } hurt() { /* seul son propre jeu décide de ses dégâts */ }
  monter(v) { if (v === this.dedans) return; this.dedans = v; v ? this.g.scene.add(this.h.root) : this.g.scene.remove(this.h.root); }
  lire(e) {
    if (!Array.isArray(e)) return; const R = 260 * (MAP.k || 1), x = num(e[0] / 10, -R, R), y = num(e[1] / 10, -60, 400), z = num(e[2] / 10, -R, R), now = performance.now(), dt = Math.min(1, (now - (this.te || now)) / 1000); this.te = now; const f = num(e[5], 0, 65535) | 0; this.but.set(x, y, z);
    if (dt > .02 && this.la) this.vel.set(clamp((x - this.la.x) / dt, -14, 14), 0, clamp((z - this.la.z) / dt, -14, 14)); this.la = { x, z }; if (this.pos.distanceTo(this.but) > 14 || !this.frais) { this.pos.copy(this.but); this.frais = 1; } this.ty = num(e[3] / 100, -99, 99); this.pit = num(e[4] / 100, -1.6, 1.6); this.fl = f; this.cr = !!(f & 1); this.alive = !!(f & 128); this.safe = !!(f & 256); this.rolling = f & 16 ? .4 : 0; this.hp = num(e[6], 0, 100); this.sh = num(e[7], 0, 200); this.vis = num(e[10] / 100, .2, 2, 1);
    const id = txt(e[9], 24); if (!id && this.gid) { this.gid = null; this.h.setGun(null); } const o = id.startsWith('o_') ? IT[id.slice(2)] : IT[id] && IT[id].k === 'wpn'; if (o && id !== this.gid) { this.gid = id; this.h.setGun(id); } const n = num(e[8], 0, 1e9); if (this.n === null) this.n = n; this.tirs = Math.min(3, n - this.n); this.n = n;
  }
  update(dt) {
    this.t += dt; const g = this.g, s = this.h.s, f = this.fl, P = this.pos, d = dist2(P, g.player.pos); P.x = damp(P.x, this.but.x + this.vel.x * .08, 13, dt); P.z = damp(P.z, this.but.z + this.vel.z * .08, 13, dt); P.y = damp(P.y, this.but.y, 15, dt); this.yaw = angDamp(this.yaw, this.ty, 14, dt); this.monter(d < Math.max(120, g.world.lim || 200) && !(f & 512)); if (!this.dedans) { this.tirs = 0; return; }
    const sh = this.alive ? Math.hypot(this.vel.x, this.vel.z) : 0, a = Math.cos(this.yaw), b = Math.sin(this.yaw); s.sp = damp(s.sp, f & 8 ? sh * .3 : sh, 10, dt); if (sh > .3) { s.mx = damp(s.mx, (this.vel.x * a - this.vel.z * b) / sh, 10, dt); s.mz = damp(s.mz, (this.vel.x * b + this.vel.z * a) / sh, 10, dt); }
    const k = (n, b_, v = 10) => { s[n] = damp(s[n], f & b_ ? 1 : 0, v, dt); }; k('aim', 2, 14); k('spr', 4, 8); k('air', 8); k('cr', 1); k('use', 32); k('rel', 64); s.pitch = damp(s.pitch, f & 2 ? this.pit : 0, 12, dt); this.ro = f & 16 ? Math.min(.99, (this.ro || 0) + dt / .62) : 0; s.roll = this.ro; s.sign = f & 1024 ? .5 : Math.max(0, s.sign - dt); s.rec = damp(s.rec, 0, 12, dt); s.sl = Math.max(0, s.sl - dt * 3.1); s.lan = Math.max(0, s.lan - dt * 2.1); const w = this.gid && IT[this.gid] && IT[this.gid].w; if (w && w.bow) s.draw = damp(s.draw, f & 2 ? 1 : 0, 6, dt);
    for (const v of g.glis) { const q = v.place(this.id); if (q >= 0) { v.siege(q, P); s.sp = 0; if (q === 0) this.yaw = v.yaw; } } this.h.root.position.copy(P); this.h.root.rotation.y = this.yaw; if (this.alive) this.dt = 0; else { this.dt += dt; s.aim = 0; } this.h.update(dt, this.t); if (!this.alive) { const q = Math.min(1, this.dt * 1.3); this.h.in.rotation.x = q * 1.5; this.h.in.position.y = q * .16; }
    while (this.tirs-- > 0) this.tir(w, d); this.tirs = 0;
  }
  tir(w, d) { // tir d'un allié : son et traînée, les dégâts viennent de chez lui
    const g = this.g, s = this.h.s; if (!w || !this.alive) { s.lan = 1; return; } s.rec = 1; sfx(this.gid, d); if (g.net.meneur) g.noise(this.pos.x, this.pos.z, w.noise, this); if (w.melee) { s.sd = -s.sd; s.sl = 1; return; } if (w.bow) s.draw = 0; this.h.root.updateMatrixWorld(true); const m = this.h.muz.clone().applyMatrix4(this.h.in.matrixWorld), c = Math.cos(this.pit); if (!w.bow) g.fx.flash(m, 14);
    for (let i = 0; i < Math.min(5, w.pel || 1); i++) { const e = (w.spr || .01) * 1.2, q = V(-Math.sin(this.yaw) * c + rand(-e, e), Math.sin(this.pit) + rand(-e, e), -Math.cos(this.yaw) * c + rand(-e, e)).normalize(), L = Math.min(60, w.rng), t = g.world.phys.ray(m, q, L); g.fx.trace(m, m.clone().addScaledVector(q, t), w.pierce ? '#9ff0dc' : '#ffe2ac', w.pel ? .7 : 1); }
  }
  bye() { this.monter(false); this.h.mesh.skeleton.dispose(); }
}
// ---------------- l'équipe
export class Net {
  constructor(g) {
    this.g = g; this.lien = null; this.on = false; this.moi = null; this.hote = false; this.code = null; this.amis = new Map(); this.meneurId = null; this.att = new Map(); this.deja = new Map(); this.cnt = Date.now() % 1e6; this.sid = 0; this.snap = new Map(); this.finis = new Set(); this.degats = []; this.tirs = 0; this.te = this.tf = this.ti = this.tr = this.td = 0; this.tour = 0; this.micro = new Micro(this); this.app = false; this.mute = false; this.msg = '';
    const e = this.el = document.createElement('div'); e.id = 'amis'; e.hidden = true; $('game').append(e); const n = this.tags = document.createElement('div'); n.id = 'noms'; $('game').append(n); e.addEventListener('pointerdown', v => { if (v.target.closest('[data-mic]')) { v.stopPropagation(); v.preventDefault(); this.basculer(); } });
    addEventListener('keydown', v => { if (v.code === 'KeyV' && !v.repeat && this.on && !/INPUT/.test(document.activeElement && document.activeElement.tagName)) this.basculer(); }); addEventListener('pagehide', () => this.lien && this.lien instanceof Direct && this.lien.quitter());
  }
  get nomMoi() { return this.moi || 'moi'; }
  siege(v, s, on) { if (this.enRaid) this.sur('gm', { i: v.i, s, on, e: this.etatG(v) }); }
  etatG(v) { return [r1(v.pos.x), r1(v.pos.y), r1(v.pos.z), Math.round(v.yaw % 6.2832 * 100), r1(v.vx), r1(v.vz)]; }
  piloter(v, dt) { if (!this.enRaid || !this.amis.size) return; if ((this.tg = (this.tg || 0) - dt) < 0) { this.tg = .1; this.env('g', [v.i, ...this.etatG(v)]); } }
  poseG(v, e, net) { if (!Array.isArray(e) || !e.every(Number.isFinite)) return; const o = { t: performance.now(), x: clamp(e[0] / 10, -2200, 2200), y: clamp(e[1] / 10, -60, 300), z: clamp(e[2] / 10, -2200, 2200), yaw: e[3] / 100, vx: clamp(e[4] / 10, -40, 40), vz: clamp(e[5] / 10, -40, 40) }; if (net) v.net = o; else { v.pos.set(o.x, o.y, o.z); v.yaw = o.yaw; v.vx = o.vx; v.vz = o.vz; } }
  r_g(d, a) { const v = this.g.glis[d && d[0]]; if (!v || !this.enRaid) return; if (v.pl[0] !== a.id) { if (v.pl[0] === this.nomMoi) return; this.g.monte(v, 0, a.id); } this.poseG(v, d.slice(1), 1); if (this.meneur && Math.random() < .12 && v.v > 3) this.g.noise(v.pos.x, v.pos.z, 34, a); }
  r_gm(d, a) { const g = this.g, v = g.glis[d && d.i], s = num(d.s, 0, 3) | 0; if (!v || !this.enRaid) return; if (d.on) { if (v.pl[s] === this.nomMoi) { if (this.moi < a.id) return; g.player.char = null; v.pl[s] = null; g.ui.toast('Place déjà prise', 'warn'); } g.monte(v, s, a.id); } else if (v.pl[s] === a.id) { v.pl[s] = null; if (s === 0) { v.net = null; this.poseG(v, d.e); } } }
  get possible() { return !!(window.PeerMB || window.claude && window.claude.use); } get dansClaude() { return !window.PeerMB; }
  get enRaid() { return this.on && !!this.sid && this.g.exits.length > 0; } get meneur() { return !this.enRaid || this.meneurId === this.moi; }
  monCode() { const S = this.g.S; if (!S.code) { S.code = hasard(); this.g.save(); } return S.code; }
  monNom() { return this.g.S.nom || PERSOS[this.g.S.who].n; }
  async creer() { return this.entrer(this.monCode(), true); }
  async entrer(code, hote = false) {
    code = hote ? code : propre(code); if (this.on || this.ca) return; if (code.length !== 5) { this.dire('Le code a 5 caractères'); return; } if (!this.possible) { this.dire('Le mode en ligne n\'est pas disponible ici'); return; } this.ca = 1; this.dire(hote ? 'Création de l\'équipe…' : 'Connexion à l\'équipe…');
    let L; for (let i = 0; i < 3; i++) { L = this.lien = new (this.dansClaude ? Salle : Direct)(this); try { await L.ouvrir(code, hote); this.err = 0; break; } catch (e) { this.err = e.message || 'salon'; if (e.code) this.err = e.code; if (this.err !== 'pris') break; await new Promise(r => setTimeout(r, 2500)); } }
    this.ca = 0; if (this.err) { this.lien = null; this.dire({ vide: 'Personne avec ce code. Ton ami doit d\'abord créer son équipe.', plein: 'Cette équipe est déjà complète (4 joueurs).', pris: 'Ton code est encore occupé. Réessaie dans une minute.', reseau: 'Connexion impossible. Vérifie internet et réessaie.' }[this.err] || 'Le mode en ligne n\'est pas disponible ici. Il faut être connecté à Claude et invité sur le jeu.'); try { sessionStorage.removeItem(SS); } catch (e) { /* rien */ } return; }
    this.on = true; this.moi = L.id; this.hote = hote; this.code = code; this.msg = ''; this.retenir(); this.fiche(1); sfx('bell'); this.maj(); return true;
  }
  retenir() { try { sessionStorage.setItem(SS, JSON.stringify({ c: this.code, h: this.hote, t: Date.now() })); } catch (e) { /* rien */ } }
  // après le rechargement demandé par le micro, on retrouve l'équipe
  reprise() { try { const s = JSON.parse(sessionStorage.getItem(SS)); if (s && Date.now() - s.t < 90000) { this.g.ui.tab = 'equipe'; this.entrer(s.c, s.h); } } catch (e) { /* rien */ } }
  quitter(m) { if (!this.on) return; const L = this.lien; for (const a of [...this.amis.keys()]) this.parti(a, 1); this.on = false; this.lien = null; this.meneurId = null; this.micro.couper(); for (const p of [...this.att.values()]) p.ko && p.ko(); this.att.clear(); try { sessionStorage.removeItem(SS); } catch (e) { /* rien */ } L && L.quitter(); this.dire(m || ''); this.el.hidden = true; this.tags.innerHTML = ''; }
  perdu(m) { if (!this.on) return; const r = this.g.mode === 'raid'; this.quitter(m); if (r) this.g.ui.toast(m + ' : tu continues seul', 'warn'); }
  dire(m) { this.msg = m; this.maj(); } maj() { const g = this.g; if (g.mode === 'hub' && g.ui && g.ui.tab === 'equipe') g.ui.hub(); if (g.mode === 'hub' && g.ui && g.ui.tab === 'sortie') g.ui.hub(); }
  async basculer() {
    const m = this.micro, g = this.g, dit = t => g.mode === 'raid' ? g.ui.toast(t) : this.dire(t); if (m.on) { m.muet = !m.muet; dit(m.muet ? 'Micro coupé' : 'Micro ouvert'); this.panneau(); return; }
    let ok = 0; try { ok = localStorage.getItem('maree-basse-micro'); } catch (e) { /* rien */ } if (g.mode === 'raid' && this.dansClaude && !ok) { dit('Active d\'abord le micro depuis la base, onglet Équipe'); return; }
    this.retenir(); const r = await m.ouvrir(); if (r === 'ok') { try { localStorage.setItem('maree-basse-micro', '1'); } catch (e) { /* rien */ } dit('Micro ouvert, ton équipe t\'entend'); } else dit(r === 'refus' ? 'Micro refusé. Autorise-le, puis touche encore le bouton.' : 'Aucun micro trouvé sur cet appareil'); this.panneau(); this.maj();
  }
  voix(b) { if (this.on) this.lien.voix(b); } entendre(de, b) { const a = this.amis.get(de); if (a && !a.sourd && this.micro.entendre(de, b)) a.parle = .5; }
  // ---- messages
  env(t, d, a) { if (this.on) this.lien.envoie(a ? { t, d, a } : { t, d }); }
  // message sûr : répété jusqu'à l'accusé de réception
  sur(t, d, a, ko) { if (!this.on) { ko && ko(); return; } const qui = new Set(a ? [a] : this.amis.keys()); if (!qui.size) { ko && ko(); return; } const n = ++this.cnt, m = { t, d, n }; if (a) m.a = a; this.att.set(n, { m, qui, t: 0, k: 0, ko }); this.lien.envoie(m); }
  recu(de, m) {
    if (!m || typeof m !== 'object' || !this.on) return; if (m.a && m.a !== this.moi) return; if (m.t === 'ok') { const p = this.att.get(m.d); if (p) { p.qui.delete(de); if (!p.qui.size) this.att.delete(m.d); } return; }
    if (m.n) { this.lien.envoie({ t: 'ok', d: m.n, a: de }); let s = this.deja.get(de); if (!s) this.deja.set(de, s = new Set()); if (s.has(m.n)) return; s.add(m.n); if (s.size > 600) for (const x of s) { s.delete(x); if (s.size < 400) break; } } const a = this.ami(de); if (!a) return; a.vu = Date.now(); if (m.n && m.d && (m.t === 'c' || m.t === 'gm' || m.t === 'b')) { const k = m.t + (m.t === 'c' ? m.d.k : m.d.i), o = a.ord || (a.ord = new Map()); if (o.get(k) > m.n) return; o.set(k, m.n); } const f = this['r_' + m.t]; if (f) try { f.call(this, m.d, a); } catch (e) { console.warn('message ignoré', m.t, e); }
  }
  ami(id) { let a = this.amis.get(id); if (!a && this.amis.size < MAXI - 1) { const pris = new Set([...this.amis.values()].map(q => q.rang)); let n = 0; while (pris.has(n)) n++; a = new Ami(this.g, id, n); this.amis.set(id, a); } return a; }
  vuFiche(de, f) {
    if (!f || typeof f !== 'object') return; const a = this.ami(de); if (!a) return; const neuf = !a.f.nom; a.vu = Date.now(); const o = a.f; a.f = { nom: txt(f.nom, 14) || 'Glaneur', who: PERSOS[f.who] ? f.who : 'enora', coat: txt(f.coat, 12), w: [0, 1].map(i => f.w && IT[f.w[i]] && IT[f.w[i]].k === 'wpn' ? f.w[i] : null), sid: num(f.sid, 0, 4e9), sim: !!f.sim, tj: num(f.tj, 0, 9999), l: !!f.l, zone: txt(f.zone, 40), kills: num(f.k, 0, 9999) | 0, val: num(f.v, 0, 1e7) | 0, etat: txt(f.et, 12), mic: num(f.mic, 0, 2), code: propre(f.c), map: MAPS[f.map] ? f.map : null, wx: SKIES[f.wx] ? f.wx : 'aube' };
    if (a.f.who !== a.h.who) a.h.setWho(a.f.who); if (a.f.coat && a.f.coat !== a.h.coat && /^[a-z]+$/.test(a.f.coat)) try { a.h.setCoat(a.f.coat); } catch (e) { /* couleur inconnue */ } if (!a.gid && a.f.w[0]) { a.gid = a.f.w[0]; a.h.setGun(a.gid); }
    if (neuf) { sfx('sign'); this.g.mode === 'raid' ? this.g.ui.toast(`${a.nom} a rejoint l'équipe`, 'good') : 0; if (a.f.code.length === 5) { const S = this.g.S; S.amis = [{ n: a.f.nom, c: a.f.code }, ...(S.amis || []).filter(q => q.c !== a.f.code)].slice(0, 8); this.g.save(); } this.fiche(1); }
    if (neuf || JSON.stringify(o) !== JSON.stringify(a.f)) this.maj(); if (neuf && !this.hote && !this.arrive && a.f.sid && a.f.sim && this.g.mode === 'hub') { this.arrive = 1; this.rejoindre(); }
  }
  vuEtat(de, e) { const a = this.ami(de); if (a) { a.vu = Date.now(); a.lire(e); } }
  parti(id, muet) { const a = this.amis.get(id); if (!a) return; if (!muet) { this.g.mode === 'raid' && this.g.ui.toast(`${a.nom} a quitté l'équipe`, 'warn'); sfx('lose'); } for (const v of this.g.glis) { const s = v.place(id); if (s >= 0) { v.pl[s] = null; v.net = null; } } a.bye(); if (a.tag) a.tag.remove(); this.amis.delete(id); for (const c of this.g.crates) if (c.par === id) c.par = null; for (const p of this.att.values()) p.qui.delete(id) && p.ko && !p.qui.size && p.ko(); this.maj(); }
  ici() { return [...this.amis.values()].filter(a => a.f.sid && a.f.sid === this.sid && a.f.sim); } // alliés dans la même sortie
  raidEnCours() { for (const a of this.amis.values()) if (a.f.sid && a.f.sim && a.f.map) return a; return null; }
  // ---- départ et arrivée
  lancer() { const S = this.g.S, a = this.raidEnCours(); if (a) return this.rejoindre(); const d = { sid: 1 + (Math.random() * 2e9 | 0), map: MAP.id, wx: S.wx, sp: Math.random() * SPAWNS.length | 0 }; this.sur('go', d); this.partir(d, 1); }
  async partir(d, l = 0) { const g = this.g; if (g.mode === 'end') g.toHub(); if (g.mode !== 'hub') return; if (d.map !== MAP.id) { await g.voyage(d.map); } g.S.wx = d.wx; this.finis.clear(); this.snap.clear(); this.degats = []; this.sid = d.sid; this.lanceur = l; this.tj = d.t || 0; this.meneurId = d.men || (l ? this.moi : null); g.start(d); this.fiche(1); this.elire(); }
  r_go(d, a) { if (!d || !MAPS[d.map] || !SKIES[d.wx] || !(d.sid > 0)) return; if (this.g.mode === 'raid') return; this.meneurId = a.id; this.partir({ sid: d.sid >>> 0, map: d.map, wx: d.wx, sp: d.sp | 0, men: a.id }); }
  rejoindre() { const a = this.raidEnCours(); if (!a) return; this.g.ui.voile(`Tu rejoins ${a.nom}…`); this.att_ = setTimeout(() => this.g.ui.voile(null), 9000); this.sur('ouest', 1, a.id); }
  r_ouest(d, a) { const g = this.g; if (!this.enRaid) return; const m = this.meneurId; if (m !== this.moi && m && this.amis.has(m)) return this.sur('plein', { rd: m }, a.id); const P = [g.player, ...this.ici()].find(p => p.alive && !p.safe) || g.player; this.sur('plein', { sid: this.sid, map: MAP.id, wx: g.S.wx, sp: g.sp | 0, t: Math.round(g.time), p: [r1(P.pos.x), r1(P.pos.y), r1(P.pos.z)] }, a.id); }
  async r_plein(d, a) { clearTimeout(this.att_); if (d.rd) { if (this.amis.has(d.rd)) this.sur('ouest', 1, d.rd); return; } if (!MAPS[d.map] || !SKIES[d.wx] || !(d.sid > 0)) return; await this.partir({ sid: d.sid >>> 0, map: d.map, wx: d.wx, sp: d.sp | 0, t: num(d.t, 0, 3000), p: Array.isArray(d.p) ? d.p.map(v => num(v / 10, -2200, 2200)) : null, men: a.id }); this.g.ui.voile(null); this.sur('suite', 1, a.id); }
  r_suite(d, a) { // tout ce qui a changé depuis le début de la sortie
    const g = this.g, m = [...this.finis]; for (let i = 0; i < m.length; i += 300) this.sur('maj', { m: m.slice(i, i + 300) }, a.id); const c = g.crates.filter(q => q.ch); for (let i = 0; i < c.length; i += 6) this.sur('maj', { c: c.slice(i, i + 6).map(q => this.colis(q)) }, a.id); for (let i = 0; i < g.glis.length; i += 8) this.sur('maj', { g: g.glis.slice(i, i + 8).map(v => [v.i, this.etatG(v), v.pl.map(p => p || 0)]) }, a.id); for (const f of g.copains.tous()) this.sur('cop', { sid: this.sid, i: f.nid, p: f.cop, x: Math.round(f.pos.x), z: Math.round(f.pos.z), f: f.fiche }, a.id); this.sur('maj', { b: g.exits.map((e, i) => [i, e.st, r1(e.ti)]).filter(e => e[1]) }, a.id);
  }
  r_maj(d) { if (d.m) for (const i of d.m) { const f = this.g.foes.find(q => q.nid === i); this.finis.add(i); if (f) this.oter(f); } if (d.c) for (const c of d.c) this.r_c(c); if (d.g) for (const [i, e, pl] of d.g) { const v = this.g.glis[i]; if (!v || v.pl[0]) continue; this.poseG(v, e); (Array.isArray(pl) ? pl : []).slice(0, 4).forEach((p, s) => { if (p && (this.amis.has(p))) v.pl[s] = p; }); } if (d.b) for (const [i, st, ti] of d.b) this.r_b({ i, st, ti }); }
  fin() { this.sid = 0; this.snap.clear(); this.meneurId = null; this.fiche(1); }
  elire() { if (!this.enRaid) { this.meneurId = null; return; } const now = Date.now(), cl = (tj, l, id) => [tj, l ? 0 : 1, id], L = [cl(this.tj, this.lanceur, this.moi), ...this.ici().filter(a => now - a.vu < 6000).map(a => cl(a.f.tj, a.f.l, a.id))].sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : 1)); const m = L[0][2]; if (m !== this.meneurId) { this.meneurId = m; if (m === this.moi) for (const f of this.g.foes) { if (f.nr !== undefined) f.rel = f.nr; f.sn = null; } } }
  // ---- machines et glaneurs : le meneur dit où ils sont, les autres recalent
  habiller(f) {
    const net = this, g = this.g, h = f.hurt.bind(f), m = f.die.bind(f), dr = f.drop.bind(f);
    f.hurt = (d, s, i) => { if (net.enRaid) { if (net.meneur) { if (s && s.type === 'ami' && !net.app) return; } else { if (!net.mute && s === g.player) net.degats.push([f.nid, Math.round(d * 10) / 10, i && i.tag ? i.tag : 0]); return; } } return h(d, s, i); };
    f.die = (s, i) => { if (!f.alive) return; if (net.enRaid) { if (net.meneur) { net.finis.add(f.nid); net.sur('m', { i: f.nid, q: s === g.player ? net.moi : s && s.type === 'ami' ? s.id : 0 }); } else if (!net.mute) { if (f.type !== 'oursin' || f.tgt !== g.player) { f.life = 2; return; } net.finis.add(f.nid); net.sur('boum', f.nid); net.mute = true; try { m(s, i); } finally { net.mute = false; } return; } } return m(s, i); };
    f.drop = () => { if (net.meneur) dr(); };
  }
  oter(f) { const g = this.g; f.alive = false; f.rm(); const i = g.foes.indexOf(f); if (i >= 0) g.foes.splice(i, 1); }
  perte(f) { if (this.enRaid && this.meneur) { this.finis.add(f.nid); this.sur('m', { i: f.nid, r: 1 }); } }
  r_m(d) { const g = this.g, f = g.foes.find(q => q.nid === d.i); this.finis.add(d.i); if (!f || !f.alive) return; if (d.r) return this.oter(f); this.mute = true; try { f.die(d.q === this.moi ? g.player : this.amis.get(d.q) || null, {}); } finally { this.mute = false; } if (d.q && d.q !== this.moi && f.big) g.ui.toast(`${(this.amis.get(d.q) || { nom: 'Ton équipe' }).nom} a eu ${f.name}`, 'good'); }
  r_boum(i) { if (!this.meneur) return; const f = this.g.foes.find(q => q.nid === i); if (f && f.alive) f.die(null); }
  r_d(L, a) { if (!this.meneur || !Array.isArray(L)) return; this.app = true; try { for (const [i, D, t] of L.slice(0, 60)) { const f = this.g.foes.find(q => q.nid === i); if (f && f.alive) f.hurt(num(D, 0, 600), a, { tag: typeof t === 'string' ? t : undefined }); } } finally { this.app = false; } }
  r_z([i, z, b], a) { const f = this.g.foes.find(q => q.nid === i); if (!f) return; if (z) f.zapT = Math.max(f.zapT || 0, num(z, 0, 3)); if (b) { f.burn = num(b, 0, 6); f.bs = a; } }
  photo() {
    const g = this.g, H = g.humains(), prox = [], loin = []; for (const f of g.foes) if (f.alive) (f.big || H.some(p => dist2(p.pos, f.pos) < 125) ? prox : loin).push(f); const q = [this.moi, ...this.amis.keys()], idx = t => !t ? 0 : t === g.player ? 1 : t.type === 'ami' ? q.indexOf(t.id) + 1 : t.nid ? 1000 + t.nid : 0, T_ = this.tour++, tr = (L, n) => { if (L.length <= n) return L; const o = []; for (let i = 0; i < n; i++) o.push(L[(T_ * n + i) % L.length]); return o; };
    const s = [...tr(prox, 32), ...tr(loin, 18)].map(f => [f.nid, g.types.indexOf(f.constructor), r1(f.pos.x), r1(f.pos.y), r1(f.pos.z), Math.round(f.yaw % 6.2832 * 100), f.st === 'hot' ? 2 : f.st === 'sus' ? 1 : 0, idx(f.tgt), Math.ceil(f.hp), f.type === 'rival' ? { neutre: 0, allie: 1, ennemi: 2 }[f.rel] + (f.wait > 0 ? 4 : 0) + (f.ko > 0 ? 8 : 0) : f.type === 'phare' ? f.m.knees.reduce((a, k, i) => a | (k.hp <= 0 ? 1 << i : 0), 0) | (f.down > 0 ? 16 : 0) : f.type === 'leviathan' ? ['rode', 'vise', 'bond', 'souffle'].indexOf(f.ph) : f.type === 'cachalot' ? f.hpe.reduce((a, h, i) => a | (h <= 0 ? 1 << i : 0), 0) : f.hide > 0 ? 1 : 0]);
    this.env('i', { t: Math.round(g.time * 10) / 10, q, s });
  }
  r_i(d, a) {
    const g = this.g; if (!this.enRaid || a.id !== this.meneurId || a.f.sid && a.f.sid !== this.sid || !Array.isArray(d.s)) return; const now = performance.now(), dh = num(d.t, 0, 4000) - g.time; if (Math.abs(dh) > 1.5) g.time += dh; else g.time += dh * .1; const q = Array.isArray(d.q) ? d.q : [];
    for (const e of d.s.slice(0, 80)) {
      if (!Array.isArray(e) || !e.every(Number.isFinite)) continue; const [id, ty, x, y, z, yw, st, tg, hp, ex] = e; if (this.finis.has(id)) continue; let f = g.foes.find(k => k.nid === id); const p = V(num(x / 10, -2200, 2200), num(y / 10, -60, 300), num(z / 10, -2200, 2200)); if (!f) { const C = g.types[ty]; if (!C) continue; f = g.fait(C, id, p.x, p.z); if (!f) continue; f.pos.copy(p); if (f.m && f.m.w) { f.m.root.position.copy(p); f.m.w.reset(f.m.root, height); } }
      const o = f.sn, dt = o ? Math.max(.05, (now - o.t) / 1000) : 1; f.sn = { p, t: now, yw: yw / 100, vx: o && dt < 2 ? clamp((p.x - o.p.x) / dt, -15, 15) : 0, vz: o && dt < 2 ? clamp((p.z - o.p.z) / dt, -15, 15) : 0 }; f.hp = Math.max(1, hp); const s2 = ['calm', 'sus', 'hot'][st] || 'calm'; f.aware = s2 === 'hot' ? 1.15 : s2 === 'sus' ? Math.max(.4, Math.min(.75, f.aware)) : Math.min(f.aware, .3);
      const tgt = tg >= 1000 ? g.foes.find(k => k.nid === tg - 1000) : tg ? q[tg - 1] === this.moi ? g.player : this.amis.get(q[tg - 1]) : null; if (s2 === 'hot' && tgt) { f.tgt = tgt; f.lost = 0; if (f.type === 'rival') f.foe = tgt.type === 'ami' || tgt === g.player ? null : tgt; } if (s2 !== f.st) { const h = f.st; f.st = s2; if (s2 === 'hot' && h !== 'hot' && f.onAlert && dist2(f.pos, g.player.pos) < 90) f.onAlert(); }
      if (f.type === 'rival') { const r = ['neutre', 'allie', 'ennemi'][ex & 3] || 'neutre'; if (r === 'allie' && f.nr !== 'allie' && g.t - (this.signe || -99) < 4) { g.stat('truce'); g.ui.toast(`${f.name} accepte la trêve`, 'good'); } f.nr = f.rel = r; f.nw = ex & 4; if (f.cop) { f.nr = f.rel = 'allie'; if (ex & 8) { if (!(f.ko > 0)) { f.ko = 25; if (f.cop === this.nomMoi) g.ui.toast(`${f.name} est à terre : va le relever !`, 'bad'); } } else { f.ko = 0; f.safe = false; } } } else if (f.type === 'phare') { f.m.knees.forEach((k, i) => { if (ex >> i & 1 && k.hp > 0) { k.hp = 0; k.m.color.set('#1a2222'); g.fx.boom(f.m.w.legs[i].lo.position, 1); } }); f.down = ex & 16 ? Math.max(f.down, .6) : Math.min(f.down, 0); } else if (f.type === 'leviathan') { f.nx = ex & 3; if (!f.nx) f.dj = 0; } else if (f.type === 'cachalot') f.hpe.forEach((h, i) => { if (ex >> i & 1 && h > 0) { f.hpe[i] = 0; f.evs[i].visible = false; g.fx.boom(f.pos.clone(), 1.3); } }); else if (f.type === 'bernard' && ex) f.hide = Math.max(f.hide, .5);
    }
  }
  // recalage en douceur, juste après le calcul local
  recale(f, dt) {
    const s = f.sn; if (!s) return; const a = (performance.now() - s.t) / 1000; if (a > 22) { this.oter(f); return; } if (a > 5) return; const k = Math.min(a, .8), x = s.p.x + s.vx * k, z = s.p.z + s.vz * k, dx = x - f.pos.x, dz = z - f.pos.z, D = Math.hypot(dx, dz), P = this.g.player; if (f.type === 'rival') f.rel = f.nr;
    if (D > 16) { f.pos.x = x; f.pos.z = z; if (!f.air) f.pos.y = f.nage ? height(x, z) : s.p.y; if (f.m && f.m.w) { f.m.root.position.copy(f.pos); f.m.w.reset(f.m.root, height); } return; } const mien = f.tgt === P && f.st === 'hot' && dist2(f.pos, P.pos) < 13, q = 1 - Math.exp(-(mien ? .8 : 3) * dt); f.pos.x += dx * q; f.pos.z += dz * q; if (f.air) f.pos.y += (s.p.y - f.pos.y) * q;
    const ax = s.p.x + s.vx * 1.6, az = s.p.z + s.vz * 1.6; if (f.type === 'rival') { f.goal = { x: ax, z: az }; f.gt = 9; f.wait = f.nw || Math.hypot(s.vx, s.vz) < .4 ? .3 : 0; } else if (f.st === 'calm') { f.way = V(ax, 0, az); f.wt = 2; } else if (f.st === 'sus') f.inv = V(ax, 0, az);
  }
  // ---- caisses, sacs, ballons, explosions
  colis(c) { return { k: c.cle, o: c.open ? 1 : 0, r: c.rev, p: c.par || 0, it: c.items.slice(0, 24).map(s => [s.id, s.n]), ...(c.larg ? { l: r1(Math.max(0, c.vol)) } : {}), ...(c.drop ? { d: [r1(c.x), r1(c.y), r1(c.z), c.kind] } : {}) }; }
  caisse(c, par) { c.ch = 1; c.par = par ? this.moi : null; if (this.enRaid) this.sur('c', this.colis(c)); }
  r_c(d) {
    const g = this.g; if (!this.enRaid || !d) return; const it = (Array.isArray(d.it) ? d.it : []).filter(s => IT[s[0]] && s[1] > 0).map(s => ({ id: s[0], n: num(s[1], 1, 999) | 0 })), k = typeof d.k === 'number' ? d.k : txt(d.k, 60); let c = g.crates.find(q => q.cle === k); if (!c) { if (!Array.isArray(d.d) || !['sac', 'caisse', 'coffre', 'casier', 'arme', 'corps'].includes(d.d[3])) return; c = g.pose({ x: num(d.d[0] / 10, -2200, 2200), y: num(d.d[1] / 10, -60, 300), z: num(d.d[2] / 10, -2200, 2200) }, it, d.d[3], k); if (d.l !== undefined) g.largue(c, num(d.l / 10, 0, 12)); }
    c.items = it; c.open = !!d.o; c.rev = num(d.r, 0, it.length) | 0; c.ch = 1; c.par = d.p && this.amis.has(d.p) ? d.p : null; if (g.ui.cr === c) c.par ? g.ui.close() : g.ui.loot(c);
  }
  ballon(e) { if (this.enRaid) this.sur('b', { i: this.g.exits.indexOf(e), st: e.st, ti: r1(e.ti), d: e.dep === undefined ? -1 : r1(e.dep) }); }
  r_b(d) { const g = this.g, e = g.exits[d.i]; if (!e || !this.enRaid) return; const st = num(d.st, 0, 3) | 0, ti = num(d.ti / 10, -60, 60); if (st >= 1 && !e.b) g.gonfle(e, 1); if (st >= e.st || st === 0) { if (st === 3 && e.st !== 3) e.ti = 0; else e.ti = ti; e.st = Math.max(1, st); } if (d.d >= 0 && e.dep === undefined) { e.dep = num(d.d / 10, 0, 30); if (g.out !== e) g.ui.toast(`Un allié embarque à ${e.n} : ${Math.ceil(e.dep)} s pour le rejoindre`, 'warn'); } }
  boum(p, r) { if (this.enRaid) this.env('x', [r1(p.x), r1(p.y), r1(p.z), r1(r)]); }
  r_x(d) { const g = this.g; if (!this.enRaid) return; const p = V(num(d[0] / 10, -2200, 2200), num(d[1] / 10, -60, 300), num(d[2] / 10, -2200, 2200)); g.fx.boom(p, num(d[3] / 10, .5, 9) / 4.6); sfx('boom', dist2(p, g.player.pos)); g.shake(p, 1.2); if (this.meneur) g.noise(p.x, p.z, 70, null); }
  r_signe(d, a) { if (this.meneur) for (const r of this.g.rivals) if (r.alive && r.signed(a)) break; }
  r_cop(d) { this.g.copains.recu(d); } r_relv(i, a) { if (this.meneur) this.g.copains.relever(this.g.foes.find(f => f.nid === i), a); }
  // ---- échanges
  donner(id, n, a) { const g = this.g; this.sur('don', { id, n, sid: g.mode === 'raid' && !g.player.safe && g.player.alive ? this.sid : 0 }, a.id, () => { this.recevoir(id, n); g.ui.toast(`${a.nom} n'a rien reçu : c'est revenu chez toi`, 'warn'); }); sfx('take'); this.dit(`Donné à ${a.nom} : ${IT[id].n}${n > 1 ? ' × ' + n : ''}`, 'good'); }
  dit(t, k) { this.g.mode === 'raid' ? this.g.ui.toast(t, k) : this.dire(t); }
  recevoir(id, n) { const g = this.g, P = g.player; if (g.mode === 'raid' && P.alive && !P.safe) { const k = addTo(P.bag, P.cap, id, n); if (k) g.dropBag(P.pos, [{ id, n: k }], 'sac'); if (g.ui.open === 'troc' || g.ui.open === 'bag') g.ui.redraw(); } else { addTo(g.S.stash, 999, id, n); g.save(); this.maj(); } }
  r_don(d, a) { const n = num(d.n, 0, 999) | 0; if (!IT[d.id] || d.id === 'percuteur' || n < 1) return; this.recevoir(d.id, n); sfx('win'); const m = `${a.nom} te donne : ${IT[d.id].n}${n > 1 ? ' × ' + n : ''}`; this.dit(this.g.mode === 'raid' ? m : m + ' (au coffre)', 'good'); }
  r_txt(d, a) { if (d === 'sac') this.dit(`${a.nom} a coulé : son sac est resté sur place`, 'warn'); }
  repere(p, t, e) { if (this.enRaid) this.sur('rep', [r1(p.x), r1(p.y), r1(p.z), t, e ? 1 : 0]); }
  r_rep(d, a) { if (!this.enRaid || !Array.isArray(d)) return; this.g.reps.pose(a.id, { x: num(d[0] / 10, -2200, 2200), y: num(d[1] / 10, -60, 300), z: num(d[2] / 10, -2200, 2200) }, `${a.nom} : ${txt(d[3], 30)}`, d[4] ? '#ff7d62' : a.col); }
  r_veut(d, a) { if (!IT[d]) return; sfx('sign'); this.dit(`${a.nom} voudrait ton ${IT[d].n}`, 'warn'); }
  // ---- cadence
  fiche(tout) {
    if (!this.on) return; const g = this.g, S = g.S, P = g.player, r = g.mode === 'raid' || g.mode === 'end' && g.exits.length; let v = 0; if (r) for (const s of [...P.bag, ...P.pocket]) v += IT[s.id].v * s.n; const f = { nom: this.monNom(), who: S.who, coat: S.coat, w: r ? P.w : [S.w1, S.w2 || 'percuteur'], sid: r ? this.sid : 0, sim: r ? 1 : 0, tj: this.tj || 0, l: this.lanceur ? 1 : 0, zone: r ? g.zoneN || MAP.n : '', k: g.kills || 0, v, et: g.mode === 'raid' ? P.safe ? 'ballon' : P.alive ? 'jeu' : 'coule' : r ? g.out ? 'rentre' : 'coule' : 'base', mic: this.micro.on ? this.micro.muet ? 1 : 2 : 0, c: S.code || '', map: r ? MAP.id : null, wx: S.wx }, j = JSON.stringify(f); if (!tout && j === this.fj) return; this.fj = j; this.lien.fiche(f);
  }
  etat() {
    const P = this.g.player, s = P.h.s, g = this.g; if (g.mode !== 'raid' && !(g.mode === 'end' && g.exits.length)) return; const f = (P.cr ? 1 : 0) | (s.aim > .4 ? 2 : 0) | (s.spr > .5 ? 4 : 0) | (P.on ? 0 : 8) | (P.rolling ? 16 : 0) | (P.use ? 32 : 0) | (P.reT > 0 ? 64 : 0) | (P.alive ? 128 : 0) | (P.safe ? 256 : 0) | (g.mode === 'end' && g.out ? 512 : 0) | (s.sign > 0 ? 1024 : 0);
    this.lien.etat([r1(P.pos.x), r1(P.pos.y), r1(P.pos.z), Math.round(P.yaw % 6.2832 * 100), Math.round(P.cam.pit * 100), f, Math.ceil(P.hp), Math.ceil(P.shield), this.tirs, P.h.gid || '', Math.round(P.vis * 100)]);
  }
  tick(dt) {
    if (!this.on) return; const g = this.g; this.micro.parle -= dt; if ((this.te -= dt) < 0) { this.te = .09; this.etat(); } if ((this.tf -= dt) < 0) { this.tf = .7; this.fiche(); this.elire(); this.panneau(); if ((this.tk = (this.tk || 0) + 1) % 6 === 0) this.fiche(1); if (this.tk % 20 === 0) this.retenir(); }
    if ((this.tr -= dt) < 0) { this.tr = .4; const lent = this.dansClaude ? 2 : 6; for (const [n, p] of this.att) if (++p.t >= lent) { p.t = 0; if (++p.k > 14) { this.att.delete(n); p.ko && p.ko(); } else for (const a of p.qui) this.lien.envoie({ ...p.m, a }); } }
    if (this.enRaid) { if (this.meneur) { if ((this.ti -= dt) < 0) { this.ti = .16; if (this.amis.size) this.photo(); } } else if ((this.td -= dt) < 0) { this.td = .1; if (this.degats.length) { const o = new Map(); for (const [i, d, t] of this.degats) { const k = i + '|' + t; o.set(k, [i, (o.get(k) ? o.get(k)[1] : 0) + d, t]); } this.degats = []; if (this.meneurId) this.sur('d', [...o.values()].slice(0, 50), this.meneurId); } for (const f of g.foes) { const z = f.zapT > .1, b = f.burn > .1 && f.bs === g.player; if ((z || b) && !f.zs) { f.zs = 1; if (this.meneurId) this.sur('z', [f.nid, z ? f.zapT : 0, b ? f.burn : 0], this.meneurId); } else if (!z && !b) f.zs = 0; } } }
    let i = 0; for (const a of this.amis.values()) { a.parle = (a.parle || 0) - dt; const r = this.enRaid && a.f.sid === this.sid; if (r) a.update(dt); else if (g.mode === 'hub' && a.f.nom) { const p = g.player.pos, o = [[-.25, 1.5], [-1.15, .2], [-1.75, 1.75]][i % 3], x = p.x + o[0], z = p.z + o[1]; a.pos.set(x, g.world.phys.ground(x, z, p.y + 1), z); a.monter(a.f.etat !== 'jeu' && !a.f.sid); a.h.root.position.copy(a.pos); a.h.root.rotation.y = -.95; const s = a.h.s; for (const k of ['sp', 'aim', 'spr', 'air', 'cr', 'use', 'rel', 'roll', 'pitch']) s[k] = 0; if (a.f.w[0] && a.gid !== a.f.w[0]) { a.gid = a.f.w[0]; a.h.setGun(a.gid); } a.t += dt; a.h.in.position.set(0, 0, 0); a.h.update(dt, a.t); a.frais = 0; } else a.monter(false); i++; } this.noms();
  }
  noms() { const g = this.g, W = innerWidth, H = innerHeight, v = _v; for (const a of this.amis.values()) { if (!a.tag) { a.tag = document.createElement('b'); this.tags.append(a.tag); } const t = a.tag, on = a.dedans && (g.mode === 'raid' || g.mode === 'hub' || g.spec); if (on) { v.set(a.pos.x, a.pos.y + (a.alive ? 2.05 : .7), a.pos.z).project(g.cam); } if (!on || v.z > 1 || g.ui.open && g.mode === 'raid') { t.style.display = 'none'; continue; } const s = a.nom + (a.alive ? '' : ' (à terre)'); if (t.textContent !== s) t.textContent = s; t.style.display = ''; t.style.color = a.col; t.style.left = (v.x + 1) / 2 * W + 'px'; t.style.top = (1 - v.y) / 2 * H + 'px'; t.classList.toggle('cause', a.parle > 0); } }
  // l'avancée de l'équipe, en haut à gauche
  panneau() {
    const g = this.g, e = this.el, m = this.micro; e.hidden = !this.on || g.mode === 'hub' || g.mode === 'end' && !g.spec; if (e.hidden) return; while (e.children.length > this.amis.size + 1) e.lastChild.remove(); while (e.children.length < this.amis.size + 1) { const d = document.createElement('div'); d.innerHTML = '<b></b><i><u></u></i><span></span>'; e.append(d); }
    const k = e.lastChild; if (!k.dataset.mic) { k.dataset.mic = 1; } k.className = 'mic' + (m.on && !m.muet ? ' ok' : '') + (m.parle > 0 ? ' cause' : ''); k.children[0].textContent = m.on ? m.muet ? 'Micro coupé' : 'Micro ouvert' : 'Micro éteint'; k.children[2].textContent = g.inp.touch ? 'Touche ici' : g.inp.pad ? 'Maintiens croix ↓' : 'Touche V'; let i = 0;
    for (const a of this.amis.values()) { const d = e.children[i++]; delete d.dataset.mic; const r = a.f.sid && a.f.sid === this.sid, dd = r ? Math.round(dist2(a.pos, g.player.pos)) : 0, et = { ballon: 'dans le ballon', coule: 'à terre', rentre: 'remonté, sauvé', base: 'à la base' }[a.f.etat]; d.className = (a.parle > 0 ? 'cause ' : '') + (r && a.f.etat === 'jeu' ? '' : 'loin'); d.style.setProperty('--c', a.col); d.children[0].textContent = a.nom; d.children[1].firstChild.style.transform = `scaleX(${r && a.alive ? clamp(a.hp / 100, 0, 1) : 0})`; d.children[2].textContent = et || (r ? `${dd} m, ${a.f.zone}. ${a.f.kills} machine${a.f.kills > 1 ? 's' : ''}, ${a.f.val} pièces` : 'dans une autre sortie'); }
  }
}
const _v = V(); void lerp; void angDiff; void yawTo; void icon;
