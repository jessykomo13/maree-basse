// Version fichier unique : les textures et modèles sont rangés dans la page
import * as T from 'three';
import { Peer } from 'peerjs';
window.PeerMB = Peer;
const lu = {};
const lire = p => lu[p] || (() => { const e = document.querySelector(`script[data-f="${p}"]`); if (!e) return null; const s = 'data:image/webp;base64,' + e.textContent.trim(); e.remove(); return lu[p] = s; })();
T.DefaultLoadingManager.setURLModifier(u => { const i = u.indexOf('m/'); return !u.startsWith('data:') && i >= 0 && lire(u.slice(i)) || u; });
const vrai = window.fetch.bind(window);
window.fetch = (u, o) => { if (String(u) === 'm/geometrie.json') { const e = document.getElementById('geo'), t = e.textContent; e.remove(); return Promise.resolve({ ok: true, json: async () => JSON.parse(t) }); } return vrai(u, o); };
