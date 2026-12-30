// Les amis glaneurs : ils te suivent, se battent avec toi, montent à bord, et reviennent aux sorties suivantes
import * as T from 'three';
import { clamp, dist2, pick, rand } from './util.js';
import { height, MAP } from './world.js';
import { PERSOS } from './persos.js';
import { IT } from './items.js';
import { Rival } from './enemies.js';
import { sfx } from './audio.js';
const V3 = new T.Vector3(), MAX = 4, INV = 3, MOTS = ['« On fait équipe ? Je prends les cailloux, tu prends le reste. »', '« Parfait. Si ça tourne mal, tu cours moins vite que moi, hein ? »', '« Un ami ! Et moi qui parlais à une moule depuis lundi. »', '« D\'accord. Mais c\'est toi qui portes la ferraille. »', '« Tope là. Attends, j\'ai du goudron sur les doigts. »'];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export class Copains {
  constructor(g) { this.g = g; this.att = []; this.tags = new Map(); const e = this.el = document.createElement('div'); e.id = 'copains'; e.hidden = true; document.getElementById('game').append(e); this.tp = 0; }
  get moi() { return this.g.net.nomMoi; }
  tous() { return this.g.rivals.filter(r => r.cop && r.alive && !r.gone); }
  miens() { return this.tous().filter(r => r.cop === this.moi); }
  chef(f) { const g = this.g; return f.cop === this.moi ? g.player : g.net.amis.get(f.cop) || null; }
  fiche(f) { return { id: f.fiche ? f.fiche.id : 'c' + Date.now().toString(36) + (Math.random() * 999 | 0), n: f.name, who: f.h.who, coat: f.h.coat, w: f.w, s: f.fiche ? f.fiche.s : 0 }; }
  propre(d) { return d && typeof d === 'object' && { id: String(d.id || 'x').slice(0, 24), n: String(d.n || 'Glaneur').slice(0, 14), who: PERSOS[d.who] ? d.who : 'enora', coat: /^[a-z]{2,12}$/.test(d.coat) ? d.coat : 'ocre', w: IT[d.w] && IT[d.w].k === 'wpn' && !IT[d.w].w.melee ? d.w : 'cloueuse', s: clamp(+d.s || 0, 0, 999) | 0 }; }
  // le lien d'amitié, posé à l'identique chez toute l'équipe
  lier(f, chef, d) { f.cop = chef; f.fiche = d; f.name = d.n; f.rel = f.nr = 'allie'; f.mood = 'paix'; f.eq = null; f.leave = 1e9; f.warn = 0; f.goal = null; f.wait = 0; f.foe = null; if (f.h.who !== d.who) f.h.setWho(d.who); try { f.h.setCoat(d.coat); } catch (e) { f.h.setCoat('ocre'); } f.w = d.w; f.h.setGun(d.w); f.max = 220 + Math.min(12, d.s) * 15; f.hp = Math.max(f.hp, f.max); }
  dire(f, d) { const g = this.g; if (g.net.enRaid) g.net.sur('cop', { sid: g.net.sid, i: f.nid, p: f.cop, x: Math.round(f.pos.x), z: Math.round(f.pos.z), f: d }); }
  offrir(f) {
    const g = this.g, S = g.S; if (this.miens().length >= MAX) { g.ui.toast(`${MAX} amis à la fois, c'est déjà une chorale`, 'warn'); sfx('no'); return; }
    const d = this.fiche(f); this.lier(f, this.moi, d); this.dire(f, d); f.h.s.sign = 1.8; const L = S.copains || (S.copains = []); L.unshift({ ...d, on: L.filter(c => c.on).length < INV ? 1 : 0 }); if (L.length > 24) L.splice(L.findLastIndex(c => !c.on), 1); g.stat('ami'); g.save(); sfx('win'); g.ui.toast(`${f.name} est ton ami`, 'good'); setTimeout(() => g.mode === 'raid' && g.ui.toast(`${f.name} : ${pick(MOTS)}`), 1300);
  }
  naitre(nid, x, z, chef, d) { const g = this.g; let f = g.foes.find(q => q.nid === nid); if (!f) { const p = { x, y: height(x, z), z }; g.world.phys.push(p, .5, 1.8); f = g.fait(Rival, nid, p.x, p.z, null); if (!f) return; f.pos.y = g.world.phys.ground(p.x, p.z, p.y + 2); } this.lier(f, chef, d); return f; }
  // début de sortie : les amis invités descendent avec toi
  depart() { const g = this.g, P = g.player.pos, L = (g.S.copains || []).filter(c => c.on).slice(0, INV); L.forEach((c, i) => { const a = g.player.yaw + 2.2 + i * .9, d = this.propre(c), f = this.naitre(3000 + (Math.random() * 950 | 0), P.x + Math.sin(a) * 2.6, P.z + Math.cos(a) * 2.6, this.moi, d); if (f) { f.pos.y = Math.max(f.pos.y, P.y - .5); f.yaw = g.player.yaw; this.dire(f, d); } }); for (const m of this.att.splice(0)) this.recu(m); if (L.length) setTimeout(() => g.mode === 'raid' && g.ui.toast(`${L.map(c => c.n).join(', ')} descend${L.length > 1 ? 'ent' : ''} avec toi`, 'good'), 700); }
  recu(m) { const g = this.g; if (!m || !(m.i > 0)) return; if (!g.net.enRaid || m.sid !== g.net.sid) { this.att.push(m); if (this.att.length > 40) this.att.shift(); return; } const d = this.propre(m.f); if (!d || g.net.finis.has(m.i)) return; const n = 1, R = 2200, f = this.naitre(m.i | 0, clamp(+m.x || 0, -R, R), clamp(+m.z || 0, -R, R), String(m.p).slice(0, 64), d); void n; if (f && m.neuf) f.h.s.sign = 1.5; }
  relever(f, qui) { const g = this.g; if (!f || !(f.ko > 0)) return; if (!g.net.meneur) { g.net.sur('relv', f.nid, g.net.meneurId); f.ko = 0; } else { f.ko = 0; f.safe = false; f.hp = f.max * .6; } f.h.s.sign = 1.2; sfx('heal'); if (!qui) g.ui.toast(`${f.name} : « Merci. Je faisais une sieste, bien sûr. »`, 'good'); }
  // retour réussi : l'amitié grandit
  rentres() { const S = this.g.S, L = this.g.rivals.filter(r => r.cop === this.moi && (r.alive || r.gone)); for (const r of L) { const c = (S.copains || []).find(q => q.id === r.fiche.id); if (c) c.s = (c.s || 0) + 1; } }
  tick(dt) {
    const g = this.g, vu = new Set(), P = g.player, W = innerWidth, H = innerHeight; if (g.mode === 'raid' || g.spec) for (const f of this.tous()) {
      const k = f.nid; let t = this.tags.get(k); if (!t) { t = document.createElement('b'); g.net.tags.append(t); this.tags.set(k, t); } vu.add(k); V3.set(f.pos.x, f.pos.y + (f.ko > 0 ? .9 : 2.05), f.pos.z).project(g.cam); const d = dist2(f.pos, P.pos); if (!f.vis_ || V3.z > 1 || g.ui.open || d > 90) { t.style.display = 'none'; continue; } const s = f.ko > 0 ? `${f.name} à terre : ${Math.ceil(f.ko)} s` : f.name; if (t.textContent !== s) t.textContent = s; t.style.display = ''; t.style.color = f.ko > 0 ? '#ff9a84' : '#7fd8c0'; t.style.left = (V3.x + 1) / 2 * W + 'px'; t.style.top = (1 - V3.y) / 2 * H + 'px';
    }
    for (const [k, t] of this.tags) if (!vu.has(k)) { t.remove(); this.tags.delete(k); }
    if ((this.tp -= dt) > 0) return; this.tp = .25; const L = g.mode === 'raid' ? this.miens() : [], e = this.el; e.hidden = !L.length; if (e.hidden) return; e.style.marginTop = (g.net.el.hidden ? 0 : g.net.el.offsetHeight + 8) + 'px'; const h = L.map(f => `<div class="${f.ko > 0 ? 'ko' : ''}"><b>${esc(f.name)}</b><i><u style="transform:scaleX(${f.ko > 0 ? 0 : clamp(f.hp / f.max, 0, 1).toFixed(2)})"></u></i><span>${f.ko > 0 ? 'à terre, relève-le' : f.bord ? 'à bord' : f.foe ? 'se bat' : Math.round(dist2(f.pos, P.pos)) + ' m'}</span></div>`).join(''); if (h !== this.hh) e.innerHTML = this.hh = h;
  }
  // onglet Équipe de la base
  liste() { const L = this.g.S.copains || [], n = L.filter(c => c.on).length; return `<h3>Tes amis glaneurs</h3>${L.length ? `<p class="dim">Jusqu'à ${INV} amis descendent avec toi. ${n} choisi${n > 1 ? 's' : ''}. Plus vous rentrez ensemble, plus ils sont solides.</p>` + L.map((c, i) => `<div class="row"><div><b>${esc(c.n)}</b><span class="dim">${PERSOS[c.who] ? PERSOS[c.who].r : 'Glaneur'}, ${IT[c.w] ? IT[c.w].n : 'Cloueuse'}. ${c.s ? `${c.s} retour${c.s > 1 ? 's' : ''} ensemble` : 'Rencontre toute fraîche'}</span></div><button class="btn ${c.on ? '' : 'alt'}" data-a="cinv" data-i="${i}">${c.on ? 'Vient avec toi' : 'Reste à la base'}</button><button class="btn alt" data-a="coub" data-i="${i}" aria-label="Oublier ${esc(c.n)}">×</button></div>`).join('') : `<p>Personne pour l'instant. En sortie, approche un glaneur, fais-lui signe, puis deviens son ami : il te suit, se bat avec toi et revient aux sorties suivantes.</p>`}`; }
  clic(a, i) { const L = this.g.S.copains || [], c = L[i]; if (!c) return; if (a === 'coub') L.splice(i, 1); else if (c.on) c.on = 0; else if (L.filter(q => q.on).length < INV) c.on = 1; else sfx('no'); this.g.save(); }
}
