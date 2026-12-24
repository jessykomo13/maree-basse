// Charge les modèles sculptés (.mdl + textures cuites)
import * as T from 'three';
export const M = {}; let GEO = null;
const tl = new T.TextureLoader(), tex = (u, srgb) => new Promise((r, j) => tl.load(u, t => { t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; r(t); }, undefined, j));
export function pbr(a, n, o, tint, det) {
  const m = new T.MeshStandardMaterial({ map: a, normalMap: n, roughnessMap: o, metalnessMap: o, aoMap: o, roughness: 1, metalness: 1 }); m.userData.tint = { value: new T.Color(tint || '#fff') }; m.userData.tint2 = { value: new T.Color(1, 1, 1) };
  m.onBeforeCompile = s => {
    s.uniforms.uTint = m.userData.tint; s.uniforms.uTint2 = m.userData.tint2; s.uniforms.uWet = m.userData.wet || (m.userData.wet = { value: 0 });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint;uniform vec3 uTint2;uniform float uWet;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n#ifdef USE_METALNESSMAP\nvec3 orm=texture2D(metalnessMap,vMetalnessMapUv).rgb;diffuseColor.rgb*=mix(vec3(1.),uTint,smoothstep(.36,.14,orm.b))*mix(vec3(1.),uTint2,smoothstep(.36,.42,orm.b)*smoothstep(.64,.56,orm.b));diffuseColor.rgb*=1.-.35*uWet;\n#endif')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*orm.g*(1.-.6*uWet),.04,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=clamp(orm.b*2.-1.,0.,1.);');
    if (det) { // grain fin répété sur les grands volumes
      s.uniforms.dA = { value: det.a }; s.uniforms.dN = { value: det.n }; const K = det.k.toFixed(1);
      s.fragmentShader = s.fragmentShader.replace('uniform vec3 uTint;', 'uniform vec3 uTint;uniform sampler2D dA,dN;').replace('#include <color_fragment>', `diffuseColor.rgb*=mix(vec3(1.),texture2D(dA,vMapUv*${K}).rgb/.25,.75);\n#include <color_fragment>`).replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', `mapN.xy*=normalScale;mapN.xy+=(texture2D(dN,vNormalMapUv*${K}).xy*2.-1.)*.9;`));
    }
  };
  m.customProgramCacheKey = () => 'forge' + (det ? det.k : ''); return m;
}
export async function load(n) {
  const [b, a, no, o] = await Promise.all([(GEO || (GEO = fetch('m/geometrie.json').then(r => { if (!r.ok) throw Error('geometrie'); return r.json(); }))).then(d => { const s = atob(d[n]), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }), tex(`m/${n}_a.webp`, true), tex(`m/${n}_n.webp`), tex(`m/${n}_o.webp`)]);
  const D = new DataView(b), k = D.getInt32(0, true), P = {}; let p = 4;
  for (let i = 0; i < k; i++) {
    const nm = new TextDecoder().decode(new Uint8Array(b, p, 16)).replace(/\0+$/, ''); p += 16; const nv = D.getInt32(p, true), ni = D.getInt32(p + 4, true), sk = D.getInt32(p + 8, true); p += 12; const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(b, p, nv * 3), 3)); p += nv * 12; g.setAttribute('normal', new T.BufferAttribute(new Int8Array(b, p, nv * 4), 4, true)); p += nv * 4; g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(b, p, nv * 2), 2, true)); p += nv * 4;
    if (sk) { const u = new Uint8Array(b, p, nv * 8), I = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4); for (let q = 0; q < nv; q++) for (let c = 0; c < 4; c++) { I[q * 4 + c] = u[q * 8 + c]; W[q * 4 + c] = u[q * 8 + 4 + c]; } g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); p += nv * 8; }
    g.setIndex(new T.BufferAttribute(new Uint32Array(b, p, ni), 1)); p += ni * 4; g.computeBoundingSphere(); g.computeBoundingBox(); P[nm] = g;
  }
  return M[n] = { parts: P, mat: pbr(a, no, o), tex: { a, n: no, o } };
}
export const detail = (n, a, no, k) => { const t = M[n].tex; M[n].mat = pbr(t.a, t.n, t.o, null, { a, n: no, k }); };
export const part = (m, p, mat) => { const x = new T.Mesh(M[m].parts[p], mat || M[m].mat); x.castShadow = x.receiveShadow = true; return x; };

// copie en miroir (gauche / droite) d'une pièce
const mc = new Map();
export function mirror(g) {
  if (mc.has(g)) return mc.get(g); const h = g.clone(), p = h.attributes.position, n = h.attributes.normal, I = h.index; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  for (let i = 0; i < I.count; i += 3) { const a = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, a); } h.computeBoundingSphere(); h.computeBoundingBox(); mc.set(g, h); return h;
}
export const mpart = (m, p, s, mat) => { const x = new T.Mesh(s < 0 ? mirror(M[m].parts[p]) : M[m].parts[p], mat || M[m].mat); x.castShadow = x.receiveShadow = true; return x; };
