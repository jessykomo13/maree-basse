// Roue d'objets : menu radial tenu avec Tab (ou le bouton tactile)
import { IT, RAR, icon, count } from './items.js';
export const NB = 8;
const RI = 104, RE = 224, MORT = 26, PAS = Math.PI * 2 / NB; // rayons de l'anneau (repère SVG de 460), zone morte en px
const pt = (r, a) => `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`; // angle 0 en haut, sens horaire
const part = i => { const a = (i - .5) * PAS, b = (i + .5) * PAS, e = 2.5 / RE, f = 2.5 / RI; return `M${pt(RE, a + e)}A${RE} ${RE} 0 0 1 ${pt(RE, b - e)}L${pt(RI, b - f)}A${RI} ${RI} 0 0 0 ${pt(RI, a + f)}Z`; };
const CSS = `#roue{--D:min(74vmin,460px);position:absolute;inset:0;pointer-events:none;display:grid;place-items:center;visibility:hidden;opacity:0;background:radial-gradient(circle at center,#0b2428b3 0,#0b242873 calc(var(--D)*.55),#0b242800 calc(var(--D)*.95))}
#roue.on{visibility:visible;opacity:1;transition:opacity .12s ease-out}#roue .rd{position:relative;width:var(--D);height:var(--D);transform:scale(.9)}#roue.on .rd{transform:none;transition:transform .12s ease-out}
#roue .rd>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}#roue .pa{fill:var(--pan);stroke:#ffffff2e;stroke-width:1.5}#roue .fd{fill:#0b242800}#roue .vi .pa{fill:#0f2f33b8}#roue .vi .pl{fill:#ffffff40}
#roue .no .ob{opacity:.36}#roue text{font:700 25px "Saira Condensed",sans-serif;fill:var(--foam);text-anchor:middle}
#roue .vu .pa{stroke:var(--foam);stroke-width:3}#roue .vu.ok .pa{fill:var(--coral);stroke:#fff}#roue .vu.ok .fd{fill:var(--ink)}#roue .vu.ok text{fill:var(--ink);text-shadow:none}#roue .vu.ok~.fl{fill:var(--foam)}
#roue .ce{fill:var(--ink);fill-opacity:.94;stroke:#ffffff2e;stroke-width:1.5}#roue .c0 .ce{stroke:var(--coral);stroke-width:4}#roue .fl{fill:var(--coral);stroke:var(--foam);stroke-width:2}#roue .c0 .fl,#roue .c0 .tr{display:none}#roue .tr{stroke:var(--coral);stroke-width:4;stroke-linecap:round;opacity:.55}#roue .cu{fill:var(--foam);stroke:var(--coral);stroke-width:4}
#roue .tx{position:absolute;z-index:1;left:50%;top:50%;width:calc(var(--D)*.37);transform:translate(-50%,-50%);display:grid;justify-items:center;gap:3px;text-align:center;text-shadow:0 0 4px var(--ink),0 0 4px var(--ink)}#roue .tx b{font-size:max(17px,calc(var(--D)*.056));font-weight:700;line-height:1.02;text-wrap:balance}#roue .tx span{font-size:max(13px,calc(var(--D)*.033));line-height:1.15;color:var(--dim);text-wrap:balance}
#roue .c0 .tx:not(.vd){top:0;height:100%;transform:translateX(-50%);grid-template-rows:1fr 1fr;gap:calc(var(--D)*.075)}#roue .c0 .tx:not(.vd) b{align-self:end}#roue .vd b,#roue .vd~svg{display:none}#roue .vd span{color:var(--foam)}
@media(prefers-reduced-motion:reduce){#roue.on,#roue.on .rd{transition:none}#roue .rd{transform:none}}`;
export class Roue {
  constructor(g) {
    this.g = g; this.on = false; this.x = this.y = 0; this.i = -1; this.R = 80;
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);
    const e = this.el = document.createElement('div'); e.id = 'roue'; e.innerHTML = '<div class="rd"></div>'; document.getElementById('hud').append(e); this.rd = e.firstChild;
  }
  id(i) { const id = i < 0 ? null : (this.g.S.roue || [])[i]; return id && IT[id] ? id : null; }
  nb(id) { const P = this.g.player; return count(P.bag, id) || (IT[id].k === 'wpn' && P.w.includes(id) ? 1 : 0); }
  ouvrir() {
    let h = '', n = 0;
    for (let i = 0; i < NB; i++) {
      const id = this.id(i), q = id ? this.nb(id) : 0, arme = id && IT[id].k === 'wpn', [x, y] = pt((RI + RE) / 2, i * PAS).split(' ').map(Number); if (id) n++;
      h += `<g class="se ${!id ? 'vi' : q ? 'ok' : 'no'}"><path class="pa" d="${part(i)}"/>${id ? `<circle class="fd" cx="${x}" cy="${y - 11}" r="33"/><g class="ob">${icon(id).replace('<svg ', `<svg x="${x - 25}" y="${y - 36}" width="50" height="50" `)}${arme && q ? `<circle cx="${x}" cy="${y + 34}" r="4" fill="${RAR[IT[id].r]}"/>` : `<text x="${x}" y="${y + 43}">${q}</text>`}</g>` : `<circle class="pl" cx="${x}" cy="${y}" r="4"/>`}</g>`;
    }
    this.vide = !n;
    this.rd.innerHTML = `<svg viewBox="-230 -230 460 460" aria-hidden="true">${h}<circle class="ce" r="${RI - 5}"/><path class="tr"/><path class="fl" d="M-13 ${8 - RI}L0 ${-RI - 9}L13 ${8 - RI}Z"/></svg><div class="tx"><b></b><span></span></div><svg viewBox="-230 -230 460 460" aria-hidden="true"><circle class="cu" r="8"/></svg>`;
    const q = s => this.rd.querySelector(s); this.se = [...this.rd.querySelectorAll('.se')]; this.tx = q('.tx'); this.fl = q('.fl'); this.tr = q('.tr'); this.cu = q('.cu');
    this.ech = 460 / Math.min(Math.min(innerWidth, innerHeight) * .74, 460); this.R = Math.max(MORT + 14, (RI - 22) / this.ech); // course du pointeur : reste dans le moyeu
    this.x = this.y = 0; this.i = -2; this.on = true; this.maj(); this.el.classList.add('on');
  }
  bouger(dx, dy) { if (!this.on) return; this.x += dx; this.y += dy; const L = Math.hypot(this.x, this.y); if (L > this.R) { this.x *= this.R / L; this.y *= this.R / L; } this.maj(); }
  maj() {
    const { x, y } = this, L = Math.hypot(x, y), a = Math.atan2(x, -y), i = L < MORT ? -1 : Math.round(a / PAS + NB) % NB, X = x * this.ech, Y = y * this.ech;
    this.cu.setAttribute('transform', `translate(${X.toFixed(1)} ${Y.toFixed(1)})`); this.fl.setAttribute('transform', `rotate(${(a * 57.29578).toFixed(1)})`); this.tr.setAttribute('d', `M${X.toFixed(1)} ${Y.toFixed(1)}L${pt(RI - 10, a)}`);
    if (i === this.i) return; this.i = i; this.se.forEach((s, k) => s.classList.toggle('vu', k === i)); if (i >= 0) this.se[i].parentNode.insertBefore(this.se[i], this.rd.querySelector('.ce')); // contour au-dessus des voisins
    this.rd.classList.toggle('c0', i < 0); this.tx.classList.toggle('vd', this.vide); const [b, s] = this.tx.children, id = this.id(i), t = document.body.classList.contains('touch'), c = t ? 'Tir' : this.g.inp.pad ? this.g.man.tir : 'Clic';
    if (this.vide) { s.textContent = `Ouvre ton sac${t || this.g.inp.pad ? '' : ' (I)'} et mets des objets dans la roue`; return; }
    if (i < 0) { b.textContent = 'Reprendre l\'arme'; s.textContent = 'Vise un objet'; return; }
    if (!id) { b.textContent = 'Case vide'; s.textContent = ''; return; }
    b.textContent = IT[id].n; s.textContent = !this.nb(id) ? 'Tu n\'en as plus' : IT[id].k === 'wpn' ? 'Arme' : `${c} : ${id === 'bandage' ? 'se soigner' : id === 'plaque' ? 'réparer le blindage' : 'lancer loin'}`;
  }
  fermer(choisir) {
    if (!this.on) return; this.on = false; this.el.classList.remove('on'); if (!choisir) return;
    if (this.i < 0) return this.g.player.prendre(null); const id = this.id(this.i); if (id && this.nb(id)) this.g.player.prendre(id);
  }
}
// Les 8 cases, à plat, pour la base et le sac
export function rangee(S, bag, action) {
  return Array.from({ length: NB }, (_, i) => {
    const id = (S.roue || [])[i], o = id && IT[id]; if (!o) return '<div class="sl"></div>'; const arme = o.k === 'wpn', n = count(bag, id);
    return `<button class="sl" data-a="${action}" data-i="${i}" style="border-color:${RAR[o.r]}${arme || n ? '' : ';opacity:.45'}" aria-label="Retirer ${o.n} de la roue" title="Retirer ${o.n} de la roue">${icon(id)}${arme ? '' : `<span>${n}</span>`}</button>`;
  }).join('');
}
