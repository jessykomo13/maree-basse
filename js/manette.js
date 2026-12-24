// Manette : la disposition par défaut d'ARC Raiders, menus compris
import { clamp } from './util.js';
import { sfx, unlock } from './audio.js';
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, VUE = 8, MENU = 9, L3 = 10, R3 = 11, HAUT = 12, BAS = 13, GAUCHE = 14, DROITE = 15;
const XB = { [A]: 'A', [B]: 'B', [X]: 'X', [Y]: 'Y', [LB]: 'LB', [RB]: 'RB', [LT]: 'LT', [RT]: 'RT', [VUE]: 'Affichage', [MENU]: 'Menu', [L3]: 'Stick gauche', [R3]: 'Stick droit' };
const LONG = .32, DOUBLE = .3, axe = v => { const a = Math.abs(v || 0); return a < .13 ? 0 : Math.sign(v) * Math.min(1, (a - .13) / .82); }, courbe = v => Math.sign(v) * Math.pow(Math.abs(v), 1.7);
export class Manette {
  constructor(g) { this.g = g; this.b = []; this.t = []; this.x = this.y = 0; this.f = this.a = this.sp = false; this.actif = false; this.db = 9; this.rep = 0; this.foc = null; addEventListener('gamepadconnected', () => { this.dit = 1; }); for (const ev of ['keydown', 'mousedown', 'touchstart']) addEventListener(ev, () => this.dort(), true); addEventListener('mousemove', e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) this.dort(); }); }
  // toujours les noms Xbox, quelle que soit la manette
  nom(k) { return XB[k]; } get tir() { return this.nom(RT); } get use() { return this.nom(X); }
  dort() { if (!this.actif) return; this.actif = false; this.g.inp.pad = false; document.body.classList.remove('pad'); this.f = this.a = this.sp = false; this.x = this.y = 0; if (this.foc) this.foc.classList.remove('mf'); }
  reveil() { if (this.actif) return; this.actif = true; const I = this.g.inp; I.pad = true; I.touch = false; document.body.classList.remove('touch'); document.body.classList.add('pad'); }
  vibre(k, ms = 90) { const p = this.gp; if (!this.actif || !p || !p.vibrationActuator || !p.vibrationActuator.playEffect) return; try { const r = p.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(k, 0, 1), weakMagnitude: clamp(k * .8, 0, 1) }); r && r.catch && r.catch(() => {}); } catch (e) { /* pas de vibreur */ } }
  raz() { this.sp = this.f = this.a = false; this.att = null; this.db = 9; if (this.ptt) this.parle(0); }
  tick(dt) {
    const g = this.g, L = navigator.getGamepads ? [...navigator.getGamepads()].filter(q => q && q.connected && q.buttons.length > 8) : [], p = this.gp = L.find(q => q.buttons.some(b => b.pressed)) || L.find(q => this.gp && q.index === this.gp.index) || L[0]; if (!p) { if (this.actif) { this.dort(); if (g.mode === 'raid' && !g.ui.open) g.ui.pause(); } return; }
    if (this.idx !== p.index) this.idx = p.index; const lu = i => { const q = p.buttons[i]; return !!q && (q.pressed || q.value > .35); }, n = []; for (let i = 0; i < 16; i++) n[i] = lu(i); n[VUE] = n[VUE] || lu(17); // pavé tactile
    const lx = axe(p.axes[0]), ly = axe(p.axes[1]), rx = axe(p.axes[2]), ry = axe(p.axes[3]); if (n.some(v => v) || Math.abs(lx) + Math.abs(ly) + Math.abs(rx) + Math.abs(ry) > .35) { if (!this.actif && n.some(v => v)) unlock(); this.reveil(); } if (!this.actif) { this.b = n; return; }
    const bas = i => n[i] && !this.b[i], haut = i => !n[i] && this.b[i]; for (let i = 0; i < 16; i++) this.t[i] = n[i] ? (this.b[i] ? this.t[i] + dt : 0) : this.t[i] || 0; this.db += dt;
    if (this.dit) { this.dit = 0; if (g.mode === 'raid') g.ui.toast('Manette connectée, touches d\'ARC Raiders', 'good'); }
    const jeu = g.mode === 'raid' && !g.ui.open; if (jeu) { if (this.foc) { this.foc.classList.remove('mf'); this.foc = null; } if (this.menu) { this.menu = 0; this.att = null; this.muet = n.map(v => v); } this.raid(dt, n, bas, haut, lx, ly, rx, ry); } else { if (!this.menu) { this.menu = 1; this.fc = this.foc = this.fr = null; this.moi = 0; this.x = this.y = 0; this.raz(); this.rep = .3; } this.menus(dt, n, bas, haut, lx, ly, ry); } this.b = n;
  }
  // ---- en sortie
  raid(dt, n, bas, haut, lx, ly, rx, ry) {
    const g = this.g, P = g.player, I = g.inp, R = g.roue, q = a => I.q.push(a); if (this.muet) { this.muet = this.muet.map((v, i) => v && n[i]); if (!this.muet.some(v => v)) this.muet = null; } const M = i => this.muet && this.muet[i];
    this.x = lx; this.y = ly; this.f = n[RT] && !M(RT) && !R.on; this.a = n[LT] && !M(LT);
    // roue d'objets : maintenir, viser au stick droit, relâcher
    if (bas(LB)) I.roue(1); if (R.on) { const L = Math.hypot(rx, ry); if (L > .3) { R.x = 0; R.y = 0; R.bouger(rx / L * R.R, ry / L * R.R); this.vise = 1; } if (haut(LB)) { I.roue(0, !!this.vise); this.vise = 0; } } else { this.vise = 0; I.lx += courbe(rx) * dt * 3.6; I.ly += courbe(ry) * dt * 2.3; }
    if (bas(L3)) this.sp = !this.sp; if (Math.hypot(lx, ly) < .35 || this.a || this.f && !P.char) this.sp = false;
    if (bas(R3)) P.epaule(); if (bas(A)) { if (this.sp && P.cr) P.cr = false; q('jump'); } if (bas(B)) { if (this.db < DOUBLE) { P.cr = false; q('roll'); this.db = 9; } else { this.db = 0; this.sp = false; q('crouch'); } }
    // X : fouiller d'abord, recharger sinon ; les deux possibles : maintenir recharge
    if (bas(X)) { const r = P.rechargeable; if (P.char || g.near && !r) q('use'); else if (!g.near) q('reload'); else this.att = 1; } if (this.att && n[X] && this.t[X] > LONG) { this.att = null; q('reload'); } if (this.att && haut(X)) { this.att = null; q('use'); }
    if (bas(Y)) this.yl = 0; if (n[Y] && !M(Y) && !this.yl && this.t[Y] > LONG) { this.yl = 1; P.rengainer(); } if (haut(Y) && !M(Y) && !this.yl) P.nu ? P.degainer() : q('swap');
    if (bas(VUE)) this.vl = 0; if (n[VUE] && !M(VUE) && !this.vl && this.t[VUE] > LONG) { this.vl = 1; q('map'); } if (haut(VUE) && !M(VUE) && !this.vl) q('bag'); if (bas(MENU)) q('pause');
    if (bas(RB)) P.repere(); if (bas(HAUT)) q('sign'); if (bas(GAUCHE)) P.corps(); if (bas(DROITE)) P.torche(); if (bas(BAS)) this.parle(1); if (haut(BAS) && this.ptt) this.parle(0);
  }
  parle(v) { const N = this.g.net, m = N.micro; if (v) { if (!N.on) return this.g.ui.toast('Le micro marche en équipe'); if (!m.on) return this.g.ui.toast('Active d\'abord le micro : base, onglet Équipe'); this.ptt = 1; m.muet = false; } else { this.ptt = 0; m.muet = true; } N.panneau(); }
  // ---- menus : la croix ou le stick déplacent le cadre
  choix() { return [...this.g.ui.el.querySelectorAll('button:not(:disabled),input:not(:disabled)')].filter(e => e.offsetParent !== null || e.getClientRects().length); }
  cle(e) { return (e.id || '') + '|' + (e.dataset.a || '') + '|' + (e.dataset.i || ''); }
  mettre(e) { if (this.foc && this.foc !== e) this.foc.classList.remove('mf'); this.foc = e; if (!e) return; e.classList.add('mf'); this.fc = this.cle(e); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = e.getBoundingClientRect(); this.fr = [r.left + r.width / 2, r.top + r.height / 2]; }
  menus(dt, n, bas, haut, lx, ly, ry) {
    const g = this.g, U = g.ui, el = U.el, L = this.choix(); if (!L.length) return; const voulu = !this.moi && L.find(e => e.matches('.go,[data-a=all]')) || !this.moi && (L.find(e => e.matches('[data-a=bi],[data-a=tsel],[data-a=crate]')) || L.find(e => e.matches('.btn[data-a=close]'))); if (voulu && this.foc !== voulu) this.mettre(voulu); else if (!this.foc || !this.foc.isConnected || this.foc.disabled) { const d = this.fr || [0, 0], pr = (this.fc && L.find(e => this.cle(e) === this.fc)) || L.filter(e => !e.matches('.x') || L.length === 1).map(e => { const r = e.getBoundingClientRect(); return [e, Math.hypot(r.left + r.width / 2 - d[0], r.top + r.height / 2 - d[1])]; }).sort((a, b) => a[1] - b[1])[0][0]; this.mettre(pr); } else if (!this.foc.classList.contains('mf')) this.foc.classList.add('mf');
    let dx = (n[DROITE] ? 1 : 0) - (n[GAUCHE] ? 1 : 0), dy = (n[BAS] ? 1 : 0) - (n[HAUT] ? 1 : 0); if (!dx && !dy && Math.hypot(lx, ly) > .55) Math.abs(lx) > Math.abs(ly) ? dx = Math.sign(lx) : dy = Math.sign(ly); this.rep -= dt; if (!dx && !dy) { this.rep = 0; this.pr = 0; } else if (this.rep <= 0) { this.rep = this.pr ? .12 : .34; this.pr = 1; this.bouge(dx, dy, L); }
    const sc = el.querySelector('.body,.card'); if (sc && ry) sc.scrollTop += ry * dt * 900; const e = this.foc;
    if (bas(A) && e) { if (e.type === 'range') return; if (e.type === 'text') { e.focus(); return; } this.moi = e.matches('.tabs button,[data-a=tab],[data-a=home]') ? 0 : 1; const ch = e.matches('[data-a=st],[data-a=bi],[data-a=tsel]'); e.click(); if (ch) { const f = el.querySelector('.info .btn'); if (f) this.mettre(f); } return; } if (bas(X)) { const t = el.querySelector('[data-a=all]:not(:disabled)'); if (t) t.click(); }
    if (g.mode === 'raid') { if (bas(B) || bas(VUE) || bas(MENU)) U.close(); return; }
    if (g.mode === 'hub') { const T = [...el.querySelectorAll('.tabs button')], k = T.findIndex(b => b.classList.contains('on')), s = (bas(RB) ? 1 : 0) - (bas(LB) ? 1 : 0); if (s && T.length) { this.moi = 0; this.fc = null; this.fr = [0, 0]; T[(k + s + T.length) % T.length].click(); this.foc = null; } else if (bas(MENU) && T.length) T[T.length - 1].click(); else if (bas(B) && k > 0) { this.moi = 0; this.fc = null; T[0].click(); this.foc = null; } }
  }
  bouge(dx, dy, L) {
    const c = this.foc; if (c && c.type === 'range' && dx) { c.value = +c.value + dx * (+c.step || 1) * (+c.max > 1.5 && +c.step < .5 ? 2 : 1); c.dispatchEvent(new Event('input', { bubbles: true })); return; } const r0 = c.getBoundingClientRect(), x0 = r0.left + r0.width / 2, y0 = r0.top + r0.height / 2; let b = null, bs = 1e9; for (const e of L) { if (e === c) continue; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, av = dx ? (dx > 0 ? r.left - r0.right : r0.left - r.right) : dy > 0 ? r.top - r0.bottom : r0.top - r.bottom; if (av < -8) continue; const co = dx ? Math.max(0, Math.max(r.top, r0.top) - Math.min(r.bottom, r0.bottom)) : Math.max(0, Math.max(r.left, r0.left) - Math.min(r.right, r0.right)), s = Math.max(0, av) + co * 3 + (dx ? Math.abs(y - y0) : Math.abs(x - x0)) * .25; if (s < bs) { bs = s; b = e; } } if (b) { this.moi = 1; this.mettre(b); sfx('ui'); }
  }
  aide() { const N = k => `<b class="x${this.nom(k)}">${this.nom(k)}</b>`, d = [[N(LT), 'Viser'], [N(RT), 'Tirer, lancer, utiliser l\'objet en main'], [N(A), 'Sauter'], [N(B), 'S\'accroupir. Deux fois vite : rouler'], [N(X), 'Fouiller, monter, sinon recharger. Maintenir : recharger'], [N(Y), 'Changer d\'arme. Maintenir : ranger l\'arme'], [N(LB), 'Maintenir : roue d\'objets, au stick droit'], [N(RB), 'Placer un repère'], [N(VUE), 'Sac. Maintenir : carte'], [N(MENU), 'Pause'], ['<b>Clic stick gauche</b>', 'Courir'], ['<b>Clic stick droit</b>', 'Changer d\'épaule'], ['<b>Croix ↑</b>', 'Faire signe (trêve)'], ['<b>Croix ←</b>', 'Corps à corps'], ['<b>Croix →</b>', 'Lampe'], ['<b>Croix ↓</b>', 'Maintenir : parler à l\'équipe']]; return `<div class="aide">${d.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('')}</div>`; }
}
// ---------------- repères posés dans le monde, partagés avec l'équipe
export class Reperes {
  constructor(g) { this.g = g; this.l = new Map(); }
  pose(qui, p, txt, col) { this.ote(qui); const e = document.createElement('b'); e.className = 'rep'; e.style.color = col; e.innerHTML = '<i></i><span></span>'; this.g.net.tags.append(e); this.l.set(qui, { p: { x: p.x, y: p.y, z: p.z }, txt, col, e, t: 12 }); sfx('sign'); }
  ote(q) { const r = this.l.get(q); if (r) { r.e.remove(); this.l.delete(q); } } vide() { for (const k of [...this.l.keys()]) this.ote(k); }
  tick(dt, v) { const g = this.g; for (const [k, r] of this.l) { if ((r.t -= dt) < 0) { this.ote(k); continue; } if (!r.e.isConnected) g.net.tags.append(r.e); v.set(r.p.x, r.p.y + .5, r.p.z).project(g.cam); if (v.z > 1 || g.mode !== 'raid' || g.ui.open) { r.e.style.display = 'none'; continue; } r.e.style.display = ''; r.e.style.left = (v.x + 1) / 2 * innerWidth + 'px'; r.e.style.top = (1 - v.y) / 2 * innerHeight + 'px'; r.e.style.opacity = Math.min(1, r.t); r.e.lastChild.textContent = `${r.txt} ${Math.round(Math.hypot(r.p.x - g.player.pos.x, r.p.z - g.player.pos.z))} m`; } }
}
