// Joker — modello 3D procedurale e animato (riusabile nel gioco).
// v4: corpo modellato a sezioni, pelo a ciocche sottili, muso rifatto sulle foto e ricostruibile con parametri.
// Avanti = +Z, alto = +Y, unità = metri. Altezza al garrese ≈ 0,47 m.
//
// Uso:
//   const joker = createJoker({ detail: 1, harness: true, fine: true, face: {...} });
//       detail 0.3–1.5 = densità del pelo; fine = texture del pelo ad alta definizione; face = vedi FACE_DEFAULT
//   scene.add(joker.group);
//   joker.update(dt, { speed, sit, turn, pant, calm, ears });   // speed in m/s; sit bool; turn -1..1; pant 0..1 (facoltativo);
//                                                         // calm = testa ferma; ears 0..1 = orecchie dritte → rilassate all'indietro
//   joker.setFace({ muzzleLen: 0.3 });              // ricostruisce il muso con nuovi valori (-1..1)
//   joker.setTint(1.1, 0.2);                        // mantello più chiaro/scuro (1 = normale) e più rossiccio/grigio (-1..1)
//   joker.setHarness(false);  joker.head            // gruppo della testa (per agganciare la camera)
// Il renderer deve avere antialias: true (i bordi del pelo usano l'alpha-to-coverage).
import * as THREE from './three.module.min.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2;
const C = (h) => new THREE.Color(h);
const PAL = {
  coat: C(0x7f5842), dark: C(0x61402d), light: C(0xae8a6c), cream: C(0xd3bb9c), white: C(0xf3ece1),
  rust: C(0x82533a),   // orecchie e zampe, appena più rossiccio
  grey: C(0xbaa58c),   // barba e baffi grigio-beige
  nose: C(0x7b5850), nosePink: C(0xa67b74), lip: C(0x2f1d18), mouth: C(0x7a2f3a), earIn: C(0xcd9c8f), tongue: C(0xe58a9c), tooth: C(0xefe6d2),
};

// Regolazioni del muso, tutte da -1 a +1 (0 = come l'ho modellato io guardando le foto).
export const FACE_DEFAULT = {
  muzzleLen: 0,   // muso più corto / più lungo
  muzzleWide: 0,  // muso più stretto / più largo
  headWide: 0,    // testa più stretta / più larga
  eyeGap: 0,      // occhi più vicini / più distanti
  eyeSize: 0,     // occhi più piccoli / più grandi
  earSize: 0,     // orecchie più piccole / più grandi
  earTilt: 0,     // orecchie più dritte / più aperte
  noseSize: 0,    // tartufo più piccolo / più grande
  beard: 0,       // barba e baffi più corti / più lunghi
  tuft: 0,        // ciuffo e sopracciglia più corti / più lunghi
  light: 0,       // muso e sopracciglia più scuri / più chiari
};

// Valori scelti da Vincenzo con i cursori (22/11): sono il nuovo punto zero del muso e del mantello.
const FACE_BASE = { muzzleLen: 0.6, muzzleWide: -0.5, headWide: -0.8, eyeGap: 0.3, eyeSize: 0, earSize: 0, earTilt: 0, noseSize: 0.3, beard: -0.6, tuft: -0.8, light: -0.9 };
const TINT_BASE = 0.82, WARM_BASE = 0.6;
const withBase = (nf = {}) => { const o = {}; for (const k in FACE_BASE) o[k] = FACE_BASE[k] + (nf[k] || 0); return o; };

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.clone().lerp(b, clamp01(t));

// =====================================================================
// Texture delle ciocche: 4 varianti affiancate + una striscia di "pelo corto" per la pelle.
// RGB = colore relativo dei singoli peli, A = sagoma (radice piena, punta sfilacciata).
// Le coordinate sono in frazioni: la stessa mappa vale a 512 px (k = 1) e a 1024 px (k = 2).
// =====================================================================
const TILE_F = 112 / 512, PAD_F = 6 / 512, SHORT_U0 = (456 + 5) / 512, SHORT_DU = (512 - 456 - 10) / 512;
const tri = (x) => 1 - Math.abs((((x % 2) + 2) % 2) - 1);
function makeFurTexture(k = 2) {
  const TS = 512 * k, TILE = 112 * k, PAD = 6 * k, SHORT_X0 = 456 * k, fine = k > 1;
  const data = new Uint8Array(TS * TS * 4);
  for (let i = 0; i < TS * TS; i++) { const o = i * 4; data[o] = data[o + 1] = data[o + 2] = 140; data[o + 3] = 0; }
  const styles = [
    { n: 20, len: [0.66, 1.0], hw: [1.9, 3.2], conv: 0.26, wav: 2.2 },   // ciocca normale
    { n: 17, len: [0.52, 1.0], hw: [1.8, 3.0], conv: 0.18, wav: 3.4 },   // più sfilacciata
    { n: 9, len: [0.5, 1.0], hw: [1.4, 2.4], conv: 0.1, wav: 5.0 },      // peli radi (ciuffi volanti, baffi)
    { n: 25, len: [0.8, 1.0], hw: [2.0, 3.2], conv: 0.34, wav: 1.6 },    // fitta
  ];
  styles.forEach((st, ti) => {
    const rnd = mulberry(4000 + ti * 17), cx = TILE / 2, usable = TILE - PAD * 2;
    const n = Math.round(st.n * (fine ? 1.45 : 1)), hwK = fine ? 1.35 : 1;
    const sx0 = new Float32Array(n), sL = new Float32Array(n), sHw = new Float32Array(n), sB = new Float32Array(n), sLi = new Float32Array(n);
    const sAmp = new Float32Array(n), sFr = new Float32Array(n), sPh = new Float32Array(n), sCv = new Float32Array(n);
    const X = new Float32Array(n), Wd = new Float32Array(n), Lm = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      sx0[i] = PAD + usable * (i + 0.5 + (rnd() - 0.5) * 0.7) / n;
      const central = 1 - Math.abs(sx0[i] - cx) / (usable / 2);
      sL[i] = Math.min(1, lerp(st.len[0], st.len[1], rnd()) * (0.86 + 0.2 * central));
      sHw[i] = lerp(st.hw[0], st.hw[1], rnd()) * hwK; sB[i] = 0.46 + 0.2 * rnd(); sLi[i] = rnd() < 0.36 ? 0.84 + 0.16 * rnd() : 0;
      sAmp[i] = st.wav * k * (0.4 + rnd()); sFr[i] = 4 + rnd() * 6; sPh[i] = rnd() * TAU; sCv[i] = st.conv * (0.6 + 0.8 * rnd());
      if (sLi[i]) sHw[i] *= 0.8;
    }
    for (let y = 0; y < TS; y++) {
      const v = y / (TS - 1), v14 = Math.pow(v, 1.4);
      for (let i = 0; i < n; i++) {
        X[i] = sx0[i] + (cx - sx0[i]) * sCv[i] * v14 + sAmp[i] * Math.sin(v * sFr[i] + sPh[i]) * v;
        const te = v / sL[i];
        Wd[i] = te >= 1 ? 0 : sHw[i] * (1 - te * te * te);
        Lm[i] = sB[i] * (0.94 + 0.06 * Math.sin(v * 11 + sPh[i] * 2));
      }
      const rootFill = 1 - sstep(0.12, 0.3, v);
      for (let x = 0; x < TILE; x++) {
        let a = 0, lum = 0.55, li = 0, best = 1e9, lumN = 0.55;
        for (let i = 0; i < n; i++) {
          const d = Math.abs(x - X[i]);
          if (d < best) { best = d; lumN = Lm[i]; }
          const w = Wd[i];
          if (w > 0 && d < w + 0.7) { const c = Math.min(1, (w + 0.7 - d) / 1.4); if (c > a || (c > 0.5 && sLi[i] && !li)) { if (c > a) a = c; lum = Lm[i]; li = sLi[i]; } }
        }
        const edge = sstep(PAD - 3 * k, PAD + 5 * k, x) * sstep(TILE - PAD + 3 * k, TILE - PAD - 5 * k, x);
        const rf = rootFill * edge;
        if (a <= 0.02) { lum = lumN * 0.82; li = 0; }
        if (rf > a) a = rf;
        const o = (y * TS + ti * TILE + x) * 4;
        // filo normale = grigio (prende il colore del mantello); filo chiaro = schiarisce e desatura verso il beige
        data[o] = Math.round(255 * clamp01(li ? 0.78 * li : lum));
        data[o + 1] = Math.round(255 * clamp01(li ? 0.9 * li : lum));
        data[o + 2] = Math.round(255 * clamp01(li ? 0.98 * li : lum));
        data[o + 3] = Math.round(255 * a);
      }
    }
  });
  {   // striscia "pelo corto": opaca, striature fini e poco contrastate
    const rnd = mulberry(7777), W = TS - SHORT_X0, ns = fine ? 32 : 20, streaks = [];
    for (let i = 0; i < ns; i++) streaks.push({ x0: (i + 0.5 + (rnd() - 0.5) * 0.8) * W / ns, b: 0.5 + 0.16 * rnd(), light: rnd() < 0.2 ? 0.76 + 0.12 * rnd() : 0, ph: rnd() * TAU, fr: 5 + rnd() * 6 });
    for (let y = 0; y < TS; y++) {
      const v = y / (TS - 1);
      for (const st of streaks) st.x = st.x0 + 1.3 * k * Math.sin(v * st.fr + st.ph);
      for (let x = 0; x < W; x++) {
        let best = 1e9, q = streaks[0];
        for (const st of streaks) { const d = Math.abs(x - st.x); if (d < best) { best = d; q = st; } }
        const o = (y * TS + SHORT_X0 + x) * 4, l = q.b * (0.95 + 0.05 * Math.sin(v * 23 + q.ph));
        data[o] = Math.round(255 * (q.light ? 0.8 * q.light : l)); data[o + 1] = Math.round(255 * (q.light ? 0.9 * q.light : l));
        data[o + 2] = Math.round(255 * (q.light ? 0.97 * q.light : l)); data[o + 3] = 255;
      }
    }
  }
  const tex = new THREE.DataTexture(data, TS, TS, THREE.RGBAFormat);
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

function makeFurMaterial(U, k) {
  const mat = new THREE.MeshStandardMaterial({
    map: makeFurTexture(k), vertexColors: true, roughness: 0.92, metalness: 0,
    side: THREE.DoubleSide, alphaToCoverage: true,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFurTime = U.time; sh.uniforms.uFurSway = U.sway; sh.uniforms.uFurTint = U.tint; sh.uniforms.uFurRim = U.rim;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFurTime;\nuniform float uFurSway;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float fw = smoothstep( 0.3, 1.0, uv.y ); fw *= fw; float fp = dot( position, vec3( 23.0, 17.0, 29.0 ) );
          transformed += vec3( sin( uFurTime * 5.3 + fp ), 0.4 * sin( uFurTime * 4.1 + fp * 1.3 ), cos( uFurTime * 4.7 + fp ) ) * ( fw * uFurSway ); }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uFurTint;\nuniform float uFurRim;')
      // le ciocche usano la normale del corpo su entrambe le facce: ombreggiatura liscia, non a spicchi
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      // colore per filo, bordi morbidi (alpha → copertura)
      .replace('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.rgb *= 1.6667 * uFurTint;\n\tdiffuseColor.a = min( 1.0, diffuseColor.a * 1.7 );\n\tif ( diffuseColor.a < 0.05 ) discard;')
      // alone morbido in controluce, come il pelo vero
      .replace('#include <opaque_fragment>', '\t{ float rimF = pow( 1.0 - saturate( abs( dot( normal, normalize( vViewPosition ) ) ) ), 2.6 ); outgoingLight += diffuseColor.rgb * rimF * uFurRim; }\n#include <opaque_fragment>');
  };
  return mat;
}

// =====================================================================
// Loft: superficie liscia definita da sezioni [z, yCentro, semiLarghezza, sopra, sotto, (squadratura sotto)].
// =====================================================================
const _sec = [0, 0, 0, 0, 0, 2];
const _a = new V3(), _b = new V3(), _c2 = new V3(), _d2 = new V3();
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
class Loft {
  constructor(secs, orient = 'z') { this.s = secs; this.n = secs.length; this.orient = orient; }
  sec(u, out = _sec) {
    const f = clamp01(u) * (this.n - 1), i = Math.min(this.n - 2, Math.floor(f)), t = f - i;
    const a = this.s[Math.max(0, i - 1)], b = this.s[i], c = this.s[i + 1], d = this.s[Math.min(this.n - 1, i + 2)];
    for (let k = 0; k < 5; k++) out[k] = catmull(a[k], b[k], c[k], d[k], t);
    for (let k = 2; k < 5; k++) out[k] = Math.max(out[k], 5e-4);
    out[5] = lerp(b[5] || 2, c[5] || 2, t);
    return out;
  }
  _o(v) {
    if (this.orient === 'up') v.set(v.x, v.z, -v.y);
    else if (this.orient === 'down') v.set(v.x, -v.z, v.y);
    return v;
  }
  point(u, th, out) {
    const s = this.sec(u), c = Math.cos(th), sn = Math.sin(th);
    if (sn < 0 && s[5] > 2.01) {
      const e = 2 / s[5];
      return this._o(out.set(s[2] * Math.sign(c) * Math.pow(Math.abs(c), e), s[1] - s[4] * Math.pow(-sn, e), s[0]));
    }
    return this._o(out.set(s[2] * c, s[1] + (sn >= 0 ? s[3] : s[4]) * sn, s[0]));
  }
  center(u, out) { const s = this.sec(u); return this._o(out.set(0, s[1], s[0])); }
  axis(sign, out) { return this._o(out.set(0, 0, sign)); }
  normal(u, th, out) {
    const e = 0.004;
    this.point(Math.min(1, u + e), th, _a); this.point(Math.max(0, u - e), th, _b); _a.sub(_b);
    this.point(u, th + 0.02, _c2); this.point(u, th - 0.02, _d2); _c2.sub(_d2);
    out.crossVectors(_c2, _a);
    this.point(u, th, _b); this.center(u, _d2); _b.sub(_d2);
    if (out.lengthSq() < 1e-16) out.copy(_b);
    out.normalize();
    if (out.dot(_b) < 0) out.negate();
    return out;
  }
  uAt(z) {            // inverte z(u) (monotona) per bisezione
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (this.sec(m)[0] < z) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
}

// =====================================================================
// Builder: accumula corpo + ciocche in un'unica geometria per parte.
// =====================================================================
const DEF = {
  len: 0.04, width: 0.02, lift: 0.4, droop: 0.8, hug: 0.3, wave: 0.25, jit: 0.12, tip: 0.14, tipTo: null,
  cover: 2.2, density: 1, nb: 0.75, fin: 0.2, cross: false, rootShade: 0.8, tiles: [0, 1, 0, 1, 3], v0: 0, uSpan: 1,
  flow: [0, -0.4, -1], flowLocal: null, base: PAL.coat,
};
const _f = new V3(), _t = new V3(), _d = new V3(), _c = new V3(), _s = new V3(), _e = new V3();
const _m = new V3(), _pm = new V3(), _s2 = new V3(), _sT = new V3(), _mT = new V3(), _N = new V3(), _v = new V3(), _nn = new V3();
const _cr = new THREE.Color(), _ct = new THREE.Color(), _col = new THREE.Color();

class Builder {
  constructor(rnd) {
    this.rnd = rnd; this.detail = 1; this.p = []; this.n = []; this.c = []; this.uv = []; this.i = []; this.locks = 0;
    this._pts = Array.from({ length: 7 }, () => new V3()); this._dirs = Array.from({ length: 7 }, () => new V3());
  }
  get count() { return this.p.length / 3; }
  vert(p, n, c, u, v) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.uv.push(u, v); return this.count - 1; }

  loft(L, colorFn, rings = 18, radial = 14, texRep = 2) {
    const base = this.count, P = new V3(), N = new V3();
    for (let r = 0; r <= rings; r++) for (let j = 0; j < radial; j++) {
      const u = r / rings, th = (j / radial) * TAU;
      L.point(u, th, P); L.normal(u, th, N);
      this.vert(P, N, colorFn(u, th), SHORT_U0 + SHORT_DU * tri((j / radial) * 2 * texRep), 0.035 + 0.19 * tri(u * 2));
    }
    for (let r = 0; r < rings; r++) for (let j = 0; j < radial; j++) {
      const a = base + r * radial + j, b = base + r * radial + (j + 1) % radial;
      this.i.push(a, b, a + radial, b, b + radial, a + radial);
    }
    for (const [u, ring, sg] of [[0, 0, -1], [1, rings, 1]]) {
      L.center(u, P); L.axis(sg, N);
      const ci = this.vert(P, N, colorFn(u, 0), SHORT_U0 + SHORT_DU * 0.5, 0.04);
      for (let j = 0; j < radial; j++) this.i.push(ci, base + ring * radial + j, base + ring * radial + (j + 1) % radial);
    }
  }

  // griglia generica (orecchie): rows[r][j] = {p, n, c}
  grid(rows) {
    const base = this.count, R = rows.length, M = rows[0].length;
    rows.forEach((row, r) => row.forEach((q, j) => this.vert(q.p, q.n, q.c, SHORT_U0 + SHORT_DU * tri((j / (M - 1)) * 2), 0.035 + 0.19 * (r / (R - 1)))));
    for (let r = 0; r < R - 1; r++) for (let j = 0; j < M - 1; j++) {
      const a = base + r * M + j;
      this.i.push(a, a + 1, a + M, a + 1, a + M + 1, a + M);
    }
  }

  lock(p, n, part, o) {
    const rnd = this.rnd, len = o.len, seg = len > 0.042 ? 5 : len > 0.024 ? 4 : 3;
    if (o.flowLocal) _f.copy(o.flowLocal).normalize(); else _f.fromArray(o.flow).applyQuaternion(part.qi).normalize();
    const g = part.g;
    const t = _t.copy(_f).addScaledVector(n, -_f.dot(n));
    if (t.lengthSq() < 1e-4) { t.copy(g).addScaledVector(n, -g.dot(n)); if (t.lengthSq() < 1e-4) t.set(1, 0, 0).addScaledVector(n, -n.x); }
    t.normalize();
    const lift = o.lift * (0.75 + 0.5 * rnd());
    const d = _d.copy(t).multiplyScalar(Math.cos(lift)).addScaledVector(n, Math.sin(lift));
    d.x += (rnd() - 0.5) * 2 * o.jit; d.y += (rnd() - 0.5) * 2 * o.jit; d.z += (rnd() - 0.5) * 2 * o.jit; d.normalize();
    const c = _c.copy(p).addScaledVector(n, -0.003);
    const step = len / seg, h0 = rnd() * 0.006, wph = rnd() * TAU;
    for (let i = 0; i <= seg; i++) {
      this._pts[i].copy(c); this._dirs[i].copy(d);
      if (i === seg) break;
      c.addScaledVector(d, step);
      _s.crossVectors(d, n); if (_s.lengthSq() < 1e-6) _s.crossVectors(d, t); _s.normalize();
      d.addScaledVector(g, o.droop / seg).addScaledVector(t, o.hug / seg).addScaledVector(_s, o.wave * Math.sin(wph + i * 1.9) * 1.4 / seg).normalize();
      const hmin = h0 * (i + 1) / seg, h = _e.copy(c).sub(p).dot(n);
      if (h < hmin) { c.addScaledVector(n, hmin - h); const dn = d.dot(n); if (dn < 0) d.addScaledVector(n, -dn * 0.9).normalize(); }
    }
    const jl = 1 + (rnd() - 0.5) * 0.06;
    _cr.copy(o.base).multiplyScalar(o.rootShade * jl);
    _ct.copy(o.base).lerp(o.tipTo || PAL.cream, o.tip).multiplyScalar(jl);
    const fin = rnd() < o.fin;
    const tw = fin ? (0.75 + rnd() * 0.8) * (rnd() < 0.5 ? -1 : 1) : (rnd() - 0.5) * 0.9;
    const pick = () => o.tiles[Math.floor(rnd() * o.tiles.length)];
    this._ribbon(seg, n, t, tw, o, fin && rnd() < 0.5 ? 2 : pick());
    if (o.cross) this._ribbon(seg, n, t, tw + Math.PI / 2, o, pick());
    this.locks++;
  }

  _ribbon(seg, n, t, tw, o, tile) {
    const rnd = this.rnd, base = this.count;
    let u0 = tile * TILE_F + PAD_F, u1 = (tile + 1) * TILE_F - PAD_F;
    if (o.uSpan < 1) { const us = (u1 - u0) * o.uSpan; u0 += rnd() * (u1 - u0 - us); u1 = u0 + us; }
    if (rnd() < 0.5) { const x = u0; u0 = u1; u1 = x; }
    const v0 = o.v0;
    const twGrow = (rnd() - 0.5) * 0.6;
    let hasPrev = false;
    for (let i = 0; i <= seg; i++) {
      const f = i / seg, d = this._dirs[i], c = this._pts[i];
      _m.copy(n).addScaledVector(d, -n.dot(d));
      if (_m.lengthSq() < 0.02) { if (hasPrev) _m.copy(_pm).addScaledVector(d, -_pm.dot(d)); else _m.copy(t).addScaledVector(d, -t.dot(d)); }
      if (_m.lengthSq() < 1e-8) _m.set(d.y, -d.x, 0);
      _m.normalize(); _pm.copy(_m); hasPrev = true;
      _s2.crossVectors(d, _m).normalize();
      const a = tw + twGrow * f, ca = Math.cos(a), sa = Math.sin(a);
      _sT.copy(_s2).multiplyScalar(ca).addScaledVector(_m, sa);
      _mT.copy(_m).multiplyScalar(ca).addScaledVector(_s2, -sa);
      const w = o.width * 0.5 * (1 - 0.2 * f) * (i === 0 ? 0.85 : 1);
      _N.copy(n).multiplyScalar(o.nb).addScaledVector(_mT, 1 - o.nb).normalize();
      _col.copy(_cr).lerp(_ct, Math.pow(f, 0.8));
      _v.copy(c).addScaledVector(_sT, -w); _nn.copy(_N).addScaledVector(_sT, -0.28).normalize(); this.vert(_v, _nn, _col, u0, v0 + f * (1 - v0));
      _v.copy(c).addScaledVector(_sT, w); _nn.copy(_N).addScaledVector(_sT, 0.28).normalize(); this.vert(_v, _nn, _col, u1, v0 + f * (1 - v0));
    }
    for (let i = 0; i < seg; i++) { const a = base + i * 2; this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}

// trasformazione di una parte rispetto al cane (non al mondo): il pelo si orienta sulla posa di riposo
function ctxOf(group, root) {
  const m = new THREE.Matrix4();
  for (let o = group; o && o !== root; o = o.parent) { o.updateMatrix(); m.premultiply(o.matrix); }
  const q = new THREE.Quaternion(), p = new V3(), s = new V3(); m.decompose(p, q, s);
  const qi = q.clone().invert();
  return { q, qi, mw: m, g: new V3(0, -1, 0).applyQuaternion(qi) };
}
function makeInfo(L, part, rnd) {
  const info = { p: new V3(), n: new V3(), pw: new V3(), nw: new V3(), u: 0, th: 0, rnd };
  info.at = (u, th) => {
    L.point(u, th, info.p); L.normal(u, th, info.n);
    info.pw.copy(info.p).applyMatrix4(part.mw); info.nw.copy(info.n).applyQuaternion(part.q);
    info.u = u; info.th = th; return info;
  };
  return info;
}
function growLoft(B, L, part, fn, info, nu, nt) {
  const rnd = B.rnd, P = new V3(), P2 = new V3();
  for (let iu = 0; iu < nu; iu++) for (let it = 0; it < nt; it++) {
    const u0 = iu / nu, u1 = (iu + 1) / nu, t0 = (it / nt) * TAU, t1 = ((it + 1) / nt) * TAU, um = (u0 + u1) / 2, tm = (t0 + t1) / 2;
    L.point(u0, tm, P); L.point(u1, tm, P2); const du = P.distanceTo(P2);
    L.point(um, t0, P); L.point(um, t1, P2); const dt = P.distanceTo(P2);
    const o0 = fn(info.at(um, tm));
    if (!o0) continue;
    const o = Object.assign({}, DEF, o0);
    let k = Math.floor((du * dt * o.cover * o.density * B.detail) / (o.len * o.width * 0.6) + rnd());
    while (k-- > 0) {
      const oo = fn(info.at(u0 + rnd() * (u1 - u0), t0 + rnd() * (t1 - t0)));
      if (oo) B.lock(info.p, info.n, part, Object.assign({}, DEF, oo));
    }
  }
}

// =====================================================================
// Joker
// =====================================================================
export function createJoker(opts = {}) {
  const U = { time: { value: 0 }, sway: { value: 0.0012 }, tint: { value: new THREE.Color(1, 1, 1) }, rim: { value: 0.55 } };
  const tintOf = (v, warm) => { v *= TINT_BASE; warm += WARM_BASE; U.tint.value.setRGB(v * (1 + 0.12 * warm), v * (1 + 0.01 * warm), v * (1 - 0.14 * warm)); };
  tintOf(1, 0);
  const fur = makeFurMaterial(U, opts.fine === false ? 1 : 2);
  const solid = (c, rough = 0.6) => new THREE.MeshStandardMaterial({ color: c, roughness: rough });
  // Il pelo usa l'alpha solo come copertura dei bordi: non deve finire nel canale alpha della tela,
  // altrimenti lo sfondo della pagina traspare e il mantello sbiadisce.
  const alphaOff = (r) => r.getContext().colorMask(true, true, true, false);
  const alphaOn = (r) => r.getContext().colorMask(true, true, true, true);
  const mesh = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
    if (mat === fur) { m.onBeforeRender = alphaOff; m.onAfterRender = alphaOn; }
    return m;
  };
  const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const stats = { locks: 0, tris: 0 };
  const DETAIL = Math.min(1.5, Math.max(0.3, opts.detail ?? 1));   // densità del pelo: 1 = piena, 0.6 = telefoni lenti
  const F = withBase(opts.face);

  // ---------------- scheletro ----------------
  const root = new THREE.Group();
  const SH_Y = 0.365;
  const body = grp(root, 0, SH_Y, 0.17);          // perno alle spalle
  const torsoG = grp(body), harness = grp(body);
  const neck = grp(body, 0, 0.035, 0.07);
  const head = grp(neck, 0, 0.15, 0.005);
  // le parti del muso sono create da buildHead() e si possono ricostruire
  let jaw = null, tongue = null, teethLo = null, teethUp = null, ears = [], eyes = [], earRest = { x: -0.08, z: 0.26 }, tongueZ0 = 0;
  const legs = {};
  const FU = 0.165, FL = 0.17, TH = 0.15, SK = 0.15, MT = 0.10;
  for (const [name, sx] of [['fl', -1], ['fr', 1]]) {
    const up = grp(body, sx * 0.054, -0.01, -0.005), lo = grp(up, 0, -FU, 0), pw = grp(lo, 0, -FL, 0);
    legs[name] = { up, lo, pw, sx };
  }
  for (const [name, sx] of [['hl', -1], ['hr', 1]]) {
    const up = grp(body, sx * 0.058, -0.005, -0.37), lo = grp(up, 0, -TH, 0), mt = grp(lo, 0, -SK, 0), pw = grp(mt, 0, -MT, 0);
    legs[name] = { up, lo, mt, pw, sx };
  }
  const tailBase = grp(body, 0, 0.045, -0.412); tailBase.rotation.order = 'YXZ';
  const tail = [tailBase], TSEG = 0.038;
  for (let i = 1; i < 6; i++) tail.push(grp(tail[i - 1], 0, -TSEG, 0));

  // ---------------- animazione ----------------
  const S = { t: 0, phase: 0, move: 0, run: 0, sit: 0, blink: 0, nextBlink: 2, open: 0, lastBlink: -1, ears: 0 };
  const damp = (cur, target, rate, dt) => lerp(cur, target, 1 - Math.exp(-rate * dt));
  let lastSt = {};

  function update(dt, st = {}) {
    lastSt = st;
    // Le due soste hanno le stesse durate delle azioni del rig di Joker 4.
    const relief=st.clip==='Pipì'||st.clip==='Cacca';
    if(st.clip!==S.clip || st.firstFrame){S.clip=st.clip;S.elapsed=0}
    const duration=st.clip==='Pipì'?3.8:4.8;
    S.elapsed=st.clip?(st.clipTime??((S.elapsed+dt)%duration)):0;
    const pulse=(a,b,c,d)=>sstep(a,b,S.elapsed)*(1-sstep(c,d,S.elapsed));
    const sniff=relief?pulse(.02,.47,.68,1.08):0;
    const lifted=st.clip==='Pipì'?pulse(.84,1.48,duration-.86,duration-.25):0;
    const squat=st.clip==='Cacca'?pulse(.82,1.57,duration-.99,duration-.23):0;
    const pose=lifted+squat;
    body.position.x=-.028*lifted;
    const speed = st.speed || 0;                       // m/s
    const sitT = st.sit && speed < 0.05 ? 1 : 0;
    const turn = st.turn || 0;                         // -1..1, piega il corpo in curva
    S.t += dt;
    S.move = damp(S.move, speed > 0.05 ? 1 : 0, 9, dt);
    S.run = damp(S.run, sstep(1.8, 4.2, speed), 6, dt);
    S.sit = damp(S.sit, sitT, 6, dt);
    const m = S.move, r = S.run, s = S.sit, t = S.t;
    S.phase += dt * TAU * (1.5 + Math.min(speed, 7) * 0.5) * (speed > 0.05 ? 1 : 0);
    const ph = S.phase, A = lerp(0.36, 0.78, r) * m;
    U.time.value = t; U.sway.value = 0.0012 + 0.0022 * m + 0.004 * r * m;

    // corpo
    const bob = m * lerp(0.008, 0.022, r) * Math.sin(ph * 2 + 0.6);
    body.position.y = SH_Y + bob - s * 0.012;
    body.rotation.x = -0.6 * s + m * r * 0.09 * Math.sin(ph + 0.4);
    body.rotation.z = m * 0.03 * Math.sin(ph) * (1 - r) + turn * -0.12 * m;
    body.rotation.y = turn * 0.12 * m;
    const breath = 1 + 0.012 * Math.sin(t * (2.2 + 6 * r));
    torsoG.scale.set(breath, breath, 1);

    // zampe: trotto (diagonali insieme) → galoppo quando corre
    const off = { fl: 0, hr: lerp(0, Math.PI * 0.95, r), fr: lerp(Math.PI, 0.55, r), hl: lerp(Math.PI, Math.PI * 0.95 + 0.55, r) };
    for (const k of ['fl', 'fr']) {
      const L = legs[k], p = ph + off[k], flex = Math.max(0, -Math.cos(p));
      L.up.rotation.x = 0.08 + A * Math.sin(p) + 0.55 * s;
      L.lo.rotation.x = -0.1 + flex * A * 1.5 + s * 0.02;
      L.pw.rotation.x = 0.02 - flex * A * 0.9 - A * 0.25 * Math.sin(p);
      L.up.rotation.z = L.sx * -0.02;
    }
    for (const k of ['hl', 'hr']) {
      const L = legs[k], p = ph + off[k], flex = Math.max(0, -Math.cos(p));
      L.up.rotation.x = lerp(-0.42 + A * Math.sin(p), -0.98, s);
      L.lo.rotation.x = lerp(1.15 + flex * A * 1.1 - A * 0.25 * Math.sin(p), 2.72, s);
      L.mt.rotation.x = lerp(-0.98 - flex * A * 0.55 + A * 0.2 * Math.sin(p), -1.55, s);
      L.pw.rotation.x = lerp(0.25 - flex * A * 0.6, 0.37, s);
      L.up.rotation.z = L.sx * lerp(0.02, 0.32, s);
    }

    if(relief){
      body.position.y-=.016*squat+.011*lifted+.014*sniff;
      body.rotation.x-=.305*squat;
      body.rotation.z+=.071*lifted;
      for(const side of ['l','r']){
        const f=legs['f'+side],h=legs['h'+side];
        f.up.rotation.x+=.22*squat+.11*sniff+.13*pose;
        f.lo.rotation.x-=.12*pose+.21*sniff;
        f.pw.rotation.x+=.075*squat+.1*sniff;
        h.up.rotation.x-=.59*squat;
        h.up.rotation.z+=h.sx*.13*squat;
        h.lo.rotation.x+=1.11*squat;
        h.mt.rotation.x-=.56*squat;
        h.pw.rotation.x+=.35*squat;
      }
      legs.hr.up.rotation.z+=1.07*lifted;
      legs.hr.up.rotation.x-=.22*lifted;
      legs.hr.lo.rotation.x+=.52*lifted;
      legs.hr.mt.rotation.x-=.24*lifted;
      legs.hr.pw.rotation.x+=.32*lifted;
    }

    if(st.clip==='Salta'){
      const lift=4.905*Math.max(0,(S.elapsed-.2)*(.7-S.elapsed));
      body.position.y+=lift-.024*(pulse(0,.1,.11,.2)+pulse(.7,.79,.8,1));
      for(const leg of Object.values(legs)){
        leg.up.rotation.x-=lift*1.6;
        leg.lo.rotation.x+=lift*2.7;
      }
    }
    // collo e testa
    const calm = st.calm ? 0.1 : 1;                    // calm: da fermo tiene la testa quasi immobile (confronto con le foto)
    const look = (1 - m) * 0.22 * calm * Math.sin(t * 0.55) + turn * 0.35;
    neck.rotation.x = 0.6 + 0.36 * s + m * (0.12 + 0.2 * r) + m * 0.04 * Math.sin(ph * 2);
    neck.rotation.y = look * 0.5;
    head.rotation.x = -neck.rotation.x - body.rotation.x + 0.08 + (1 - m) * 0.05 * calm * Math.sin(t * 0.8) - m * 0.03 * Math.sin(ph * 2 + 1);
    head.rotation.y = look * 0.6;
    head.rotation.z = (1 - m) * 0.14 * calm * Math.sin(t * 0.37 + 1) * (1 - s * 0.3);

    if(relief){
      neck.rotation.x+=1.11*sniff+.56*squat;
      head.rotation.x-=.21*sniff+.08*squat;
      head.rotation.y+=.31*pose;
    }

    // bocca: da fermo alterna bocca chiusa e respiro a lingua fuori; in movimento ansima
    const pant = 0.5 + 0.5 * Math.sin(t * (9 + 6 * r));
    const idle = 0.6 * sstep(-0.3, 0.3, Math.sin(t * 0.42 + 0.9));
    const open = relief ? 0 : st.pant != null ? st.pant : Math.max(idle * (1 - m), m * (0.6 + 0.4 * r));   // 0 = chiusa, 1 = ansima
    const bark=st.clip==='Abbaia'?pulse(.08,.18,.22,.38)+pulse(.53,.64,.68,.91):0;
    neck.rotation.x-=bark*.22;
    head.rotation.x-=bark*.15;
    S.open = st.clip==='Abbaia'?bark:damp(S.open, open, 4, dt);
    if (jaw) {
      jaw.rotation.x = -0.012 + S.open * (0.27 + 0.05 * pant) + 0.008 * (1 - S.open) * (0.5 + 0.5 * Math.sin(t * 2.2));
      tongue.visible = S.open > 0.05; teethLo.visible = teethUp.visible = S.open > 0.08;
      tongue.position.z = tongueZ0 + 0.036 * sstep(0.08, 0.6, S.open) + 0.004 * pant * S.open;
      tongue.rotation.x = 0.03 + 0.05 * pant * S.open;
      tongue.userData.bend(0.08 + 0.46 * sstep(0.15, 0.65, S.open) + 0.12 * pant * S.open);
    }

    // orecchie (st.ears: 0 = dritte e attente, 1 = rilassate, aperte e all'indietro)
    S.ears = damp(S.ears, clamp01(st.ears || 0), 5, dt);
    for (const e of ears) {
      const fl = m * (0.08 + 0.2 * r) * Math.sin(ph * 2 + (e.sx > 0 ? 0.5 : 0)) + 0.04 * Math.sin(t * 1.3 + e.sx);
      e.g.rotation.set(earRest.x - r * 0.45 * m + fl, e.sx * 0.5, -e.sx * (earRest.z + 0.04 * Math.sin(t * 0.9 + e.sx) + 0.12 * r * m));
      if (S.ears > 0.002) e.g.quaternion.slerp(e.qRelax, S.ears);
      e.g.scale.setScalar(1 - 0.16 * S.ears);            // piegate sembrano più corte
    }

    // occhi: battito
    S.nextBlink -= dt;
    if (S.nextBlink < 0) { S.blink = 1; S.nextBlink = 2 + Math.random() * 3.5; }
    S.blink = Math.max(0, S.blink - dt * 7);
    const bl = Math.sin(S.blink * Math.PI);
    if (bl !== S.lastBlink) { for (const e of eyes) e.setLids(bl); S.lastBlink = bl; }

    // coda
    const wagAmp = lerp(0.55, 0.22, m) * (1 - 0.3 * s), wagF = lerp(8.5, 5, m);
    tailBase.rotation.y = wagAmp * Math.sin(t * wagF);
    tailBase.rotation.x = lerp(lerp(0.22, 0.85, m), 1.45, r * m) * (1 - s) + 2.0 * s;
    tailBase.rotation.x+=1.25*lifted+1.77*squat;
    tailBase.rotation.y*=1-.8*pose;
    for (let i = 1; i < tail.length; i++) {
      tail[i].rotation.z = wagAmp * 0.45 * Math.sin(t * wagF - i * 0.55);
      tail[i].rotation.x = lerp(0.035, 0.04, r * m) * (1 - s) + 0.02 * s + m * 0.05 * Math.sin(ph * 2 - i * 0.5);
    }
  }

  // posa di riposo, per orientare il pelo secondo la gravità reale
  update(0, {});
  tailBase.rotation.y = 0; for (let i = 1; i < tail.length; i++) tail[i].rotation.z = 0;
  const restHead = () => { body.rotation.set(0, 0, 0); neck.rotation.set(0.6, 0, 0); head.rotation.set(-0.52, 0, 0); };
  restHead();

  const _bc = new THREE.Color();
  const furPart = (group, L, fn, { seed, rings = 18, radial = 12, nu = 10, nt = 14, skin = 0.8, nullColor = () => PAL.lip, extra = null } = {}) => {
    const part = ctxOf(group, root), B = new Builder(mulberry(seed)), info = makeInfo(L, part, B.rnd); B.detail = DETAIL;
    B.loft(L, (u, th) => { const o = fn(info.at(u, th)); return o ? _bc.copy(o.base || PAL.coat).multiplyScalar(o.skin ?? skin) : nullColor(info); }, rings, radial, radial / 2);
    growLoft(B, L, part, fn, info, nu, nt);
    if (extra) extra(B, part);
    const m = mesh(B.geometry(), fur); group.add(m);
    stats.locks += B.locks; stats.tris += B.i.length / 3;
    return m;
  };

  // ---------------- tronco ----------------
  const TORSO = new Loft([
    [-0.432, 0.040, 0.010, 0.010, 0.010],
    [-0.414, 0.034, 0.040, 0.040, 0.044],
    [-0.374, 0.028, 0.061, 0.058, 0.068],
    [-0.310, 0.030, 0.063, 0.058, 0.072],
    [-0.236, 0.033, 0.062, 0.056, 0.074],
    [-0.162, 0.030, 0.068, 0.064, 0.086],
    [-0.090, 0.023, 0.074, 0.076, 0.098],
    [-0.015, 0.020, 0.073, 0.082, 0.104],
    [0.045, 0.022, 0.061, 0.068, 0.090],
    [0.090, 0.022, 0.036, 0.044, 0.058],
    [0.110, 0.022, 0.010, 0.010, 0.010],
  ]);
  const REAR_Z = -0.078, strapZ = (th) => 0.04 - 0.045 * Math.sin(th);
  const torsoFur = (i) => {
    const p = i.p, top = i.n.y, rnd = i.rnd;
    const base = mix(PAL.coat, PAL.dark, sstep(0.3, 0.95, top) * 0.35);
    base.lerp(PAL.light, sstep(-0.2, -0.9, top) * 0.45);
    const chest = sstep(0.0, 0.08, p.z) * sstep(0.45, -0.3, top);
    base.lerp(PAL.cream, chest * 0.3);
    if (Math.abs(p.x) < 0.017 * (0.6 + 0.4 * rnd()) && p.z > 0.05 && p.y < -0.004 && p.y > -0.075 && top < 0.2)      // macchia bianca sullo sterno
      return { len: 0.03 + 0.016 * rnd(), width: 0.011, lift: 0.5, droop: 1, hug: 0.3, flow: [i.n.x * 0.2, -1, 0.1], base: mix(PAL.cream, PAL.white, 0.75), tip: 0.5, tipTo: PAL.white, wave: 0.5, jit: 0.15, cover: 2.8, rootShade: 0.95, tiles: [1, 2, 0], skin: 0.95 };
    const s1 = 1 - Math.abs(p.z - 0.012 - REAR_Z) / 0.03, s2 = 1 - Math.abs(p.z - 0.012 - strapZ(i.th)) / 0.03;
    const sm = clamp01(Math.max(s1, s2) * 1.6);
    if (top > 0.55 && sm < 0.2 && rnd() < 0.08)          // peli sottili che si alzano lungo la schiena
      return { len: 0.034 + 0.02 * rnd(), width: 0.016, lift: 0.95, droop: 0.25, hug: 0.5, flow: [i.n.x * 0.3, 0.2, -1], base, tip: 0.3, tiles: [2], wave: 0.5, jit: 0.25, fin: 0.6 };
    const len = 0.056 + 0.02 * sstep(0.4, -0.7, top) + 0.014 * chest + 0.012 * sstep(-0.28, -0.41, p.z);
    let lift = 0.24, droop = 0.7, hug = 0.6, flow = [i.n.x * 0.2, -0.45, -1];
    if (top < -0.5) { flow = [0, -0.7, -0.7]; lift = 0.5; droop = 1; }
    else if (p.z > 0.035 && top < 0.55) { flow = [i.n.x * 0.35, -1, -0.2]; lift = 0.42; droop = 1; }
    if (sm < 0.3 && rnd() < 0.13)                          // fili chiari sottili sparsi nel mantello (brizzolato, come nelle foto)
      return { len: len * (0.8 + 0.5 * rnd()), width: 0.009, lift: lift * 1.25, droop, hug: hug * 0.85, flow, base: mix(base, PAL.grey, 0.6), tip: 0.4, tipTo: PAL.cream, wave: 0.5, jit: 0.12, fin: 0.2, cover: 2.7, density: 0.45, rootShade: 0.95, tiles: [2, 1], v0: 0.28 };
    return { len: len * (0.75 + 0.5 * rnd()) * (1 - 0.3 * sm), width: 0.0125 + 0.006 * rnd(), lift: lift * (1 - 0.8 * sm), droop, hug, flow, base, tip: 0.3, wave: 0.45, jit: 0.08 * (1 - 0.6 * sm), fin: 0.1 * (1 - sm), cover: 2.7, rootShade: 0.9, tipTo: PAL.grey };
  };
  furPart(torsoG, TORSO, torsoFur, { seed: 11, rings: 30, radial: 18, nu: 22, nt: 18 });

  // ---------------- pettorina (gialla con due righe blu, come nelle foto) ----------------
  {
    const yel = C(0xdcb93e), blu = C(0x2c6aa8);
    const prof = [[-1, yel], [-0.62, yel], [-0.62, blu], [-0.3, blu], [-0.3, yel], [0.3, yel], [0.3, blu], [0.62, blu], [0.62, yel], [1, yel]];
    const pos = [], nor = [], col = [], idx = [];
    const band = (pts, closed, halfW = 0.0095) => {
      const base = pos.length / 3, K = pts.length, M = prof.length;
      for (const q of pts) for (const [tt, cc] of prof) {
        pos.push(q.c.x + q.w.x * tt * halfW, q.c.y + q.w.y * tt * halfW, q.c.z + q.w.z * tt * halfW);
        nor.push(q.n.x, q.n.y, q.n.z); col.push(cc.r, cc.g, cc.b);
      }
      const last = closed ? K : K - 1;
      for (let k = 0; k < last; k++) for (let j = 0; j < M; j += 2) {
        const a = base + k * M + j, b = base + ((k + 1) % K) * M + j;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    };
    const OFF = 0.012, P = new V3(), N = new V3();
    const onTorso = (z, th) => { const u = TORSO.uAt(z); TORSO.point(u, th, P); TORSO.normal(u, th, N); return { c: P.clone().addScaledVector(N, OFF), n: N.clone(), w: new V3() }; };
    const ring = (zf) => {
      const pts = []; for (let k = 0; k < 44; k++) { const th = (k / 44) * TAU; pts.push(onTorso(zf(th), th)); }
      pts.forEach((q, k) => { const tan = pts[(k + 1) % 44].c.clone().sub(pts[(k + 43) % 44].c).normalize(); q.w.crossVectors(q.n, tan).normalize(); });
      band(pts, true);
    };
    ring(() => REAR_Z); ring(strapZ);
    const line = (z0, z1, th) => {
      const pts = []; for (let k = 0; k <= 8; k++) { const q = onTorso(lerp(z0, z1, k / 8), th); q.c.addScaledVector(q.n, 0.0015); q.w.set(1, 0, 0); pts.push(q); }
      band(pts, false);
    };
    line(REAR_Z, strapZ(Math.PI / 2), Math.PI / 2); line(REAR_Z, strapZ(-Math.PI / 2), -Math.PI / 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    harness.add(mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })));
    const top = onTorso(REAR_Z + 0.02, Math.PI / 2);
    const dring = mesh(new THREE.TorusGeometry(0.011, 0.0026, 6, 16), solid(0xc2c6cb, 0.35));
    dring.position.copy(top.c).addScaledVector(top.n, 0.005); dring.rotation.y = Math.PI / 2; dring.rotation.z = 0.6; harness.add(dring);
  }

  // ---------------- collo: criniera lunga e morbida ----------------
  const NECK = new Loft([
    [-0.045, 0, 0.010, 0.010, 0.010],
    [-0.020, 0, 0.052, 0.054, 0.060],
    [0.040, 0, 0.050, 0.052, 0.060],
    [0.090, 0, 0.044, 0.046, 0.051],
    [0.135, 0, 0.039, 0.041, 0.043],
    [0.165, 0, 0.028, 0.029, 0.030],
    [0.180, 0, 0.008, 0.008, 0.008],
  ], 'up');
  const neckFur = (i) => {
    const nw = i.nw, rnd = i.rnd, front = sstep(-0.1, 0.7, nw.z);
    if (i.u > 0.87) return null;
    const topK = sstep(0.66, 0.87, i.u);                               // in cima il collo entra nella testa: pelo più corto e appoggiato
    const base = mix(PAL.coat, PAL.light, front * 0.4); if (nw.z < -0.2) base.lerp(PAL.dark, 0.15);
    const pale = rnd() < 0.24; if (pale) base.lerp(PAL.grey, 0.55);      // fili chiari mescolati nella criniera
    return { len: (0.09 - 0.022 * front) * (0.6 + 0.6 * rnd()) * (1 - 0.45 * topK), width: pale ? 0.009 : 0.012 + 0.006 * rnd(), lift: 0.6 * (1 - 0.7 * topK), droop: 0.9, hug: 0.35 + 0.4 * topK, flow: [nw.x * 0.4, -1, -0.6 + 0.45 * front], base, tip: 0.38, tipTo: PAL.grey, wave: 0.65, jit: 0.2, cover: 2.8, v0: pale ? 0.3 : 0, tiles: pale ? [2, 1] : [0, 1, 0, 1, 3] };
  };
  furPart(neck, NECK, neckFur, { seed: 21, rings: 16, radial: 16, nu: 10, nt: 16 });

  // ---------------- testa e muso (ricostruibili con i parametri F) ----------------
  let headMats = [];
  function buildHead() {
    head.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    for (const m of headMats) m.dispose();
    headMats = []; head.clear(); ears = []; eyes = [];
    const own = (m) => { headMats.push(m); return m; };

    const ml = 0.9 * (1 + 0.2 * F.muzzleLen), mw = 1.04 * (1 + 0.22 * F.muzzleWide), hw = 1.04 * (1 + 0.16 * F.headWide);
    const BE = 1 + 0.55 * F.beard, TU = 1 + 0.55 * F.tuft, LI = F.light;      // barba, ciuffo, chiarezza del muso
    const Z0 = 0.064, zm = (z) => Z0 + (z - Z0) * ml, NZ = zm(0.128);        // Z0 = stop; oltre lo stop il muso si allunga/accorcia
    const eye = { x: 0.0245 * (1 + 0.2 * F.eyeGap), y: 0.014, z: 0.052, r: 0.0101 * (1 + 0.25 * F.eyeSize) };
    const w50 = (eye.x + 0.0045) / 0.85;                                      // la fronte segue la distanza degli occhi
    const HEAD = new Loft([
      [-0.046, 0.006, 0.008, 0.008, 0.008],
      [-0.038, 0.007, 0.030 * hw, 0.028, 0.026],
      [-0.022, 0.008, 0.045 * hw, 0.038, 0.034],
      [-0.002, 0.008, 0.0485 * hw, 0.043, 0.036],
      [0.018, 0.007, 0.048 * hw, 0.0435, 0.037],
      [0.036, 0.005, Math.max(0.044 * hw, w50 + 0.003), 0.040, 0.0375],
      [0.050, 0.000, w50, 0.029, 0.0345],
      [Z0, -0.005, Math.min(0.030 * mw, w50), 0.022, 0.0255, 3.2],
      [zm(0.088), -0.0052, 0.027 * mw, 0.021, 0.0253, 3.6],
      [zm(0.112), -0.0057, 0.0245 * mw, 0.0205, 0.0243, 3.4],
      [zm(0.124), -0.0055, 0.0212 * mw, 0.019, 0.0225, 2.8],
      [zm(0.131), -0.006, 0.006, 0.006, 0.006],
    ]);
    // colori del viso: muso e lista chiari, maschera castana attorno agli occhi, ciuffo dorato-castano
    const cMuzzle = mix(PAL.light, PAL.grey, 0.35 + 0.4 * LI).lerp(PAL.cream, 0.3 * Math.max(0, LI)), cBlaze = mix(PAL.light, PAL.grey, 0.8).lerp(PAL.cream, 0.15 + 0.35 * LI);
    const cLip = mix(PAL.coat, PAL.light, 0.35 + 0.2 * LI);        // lati del muso verso le labbra: più castani
    const cMask = mix(PAL.coat, PAL.dark, 0.7), cTop = mix(PAL.coat, PAL.light, 0.4 + 0.25 * LI), cBrow = mix(PAL.light, PAL.grey, 0.6).lerp(PAL.cream, 0.2 + 0.3 * LI);
    const mask = (p, ax) => {      // 0..1: macchia scura sotto e dietro l'occhio, sfuma verso la guancia
      const dx = (ax - eye.x) / 0.02, dy = (p.y - (eye.y - 0.007)) / 0.017, dz = (p.z - (eye.z - 0.016)) / 0.034;
      return clamp01(1.3 - Math.sqrt(dx * dx + dy * dy + dz * dz));
    };
    const headFur = (i) => {
      const p = i.p, n = i.n, rnd = i.rnd, ax = Math.abs(p.x), sx = p.x < 0 ? -1 : 1, top = n.y;
      if (p.z > NZ - 0.013) return null;                                      // tartufo
      const de = Math.hypot(ax - eye.x, p.y - eye.y, p.z - eye.z);
      if (de < eye.r * 1.06) return null;                                     // occhi
      if (p.z > Z0 - 0.003) {                                                 // --- muso ---
        if (top < -0.58) return null;                                         // labbra / palato
        if (top > 0.72 && ax < 0.013 * mw)                                    // dorso del naso: corto e chiaro, pettinato all'indietro
          return { len: 0.016 + 0.009 * rnd(), width: 0.008, lift: 0.35, droop: 0.3, hug: 0.45, flow: [sx * 0.6, 0.2, -1], base: mix(cMuzzle, cBlaze, 0.6), tip: 0.3, tipTo: PAL.cream, cover: 3, rootShade: 0.9, fin: 0.1, skin: 0.92, tiles: [1, 2, 1], wave: 0.3, jit: 0.18, v0: 0.12 };
        const low = sstep(0.5, -0.5, top), near = sstep(NZ - 0.05, NZ - 0.02, p.z);   // baffi: a ventaglio in fuori e in giù, più lunghi in basso
        const wisp = rnd() < 0.3;
        return { len: (0.022 + 0.02 * low + 0.012 * rnd()) * BE, width: wisp ? 0.007 : 0.009 + 0.004 * rnd(), lift: 0.95, droop: 0.75, hug: 0.05,
          flow: [sx * (0.85 - 0.25 * low), -0.45 - 0.55 * low, -0.1 + 0.4 * near], base: wisp ? mix(cMuzzle, PAL.cream, 0.35) : mix(cMuzzle, cLip, 0.25 + 0.6 * low * rnd()), tip: 0.25, tipTo: PAL.cream, cover: 3.3, wave: 0.5, jit: 0.24, tiles: wisp ? [2, 1] : [1, 2, 1, 0], rootShade: 0.86, skin: 0.85, fin: 0.3, v0: wisp ? 0.3 : 0.16 };
      }
      const mk = mask(p, ax);
      if (p.z > 0.016 && top > 0.1) {
        const bw = 0.0065 * sstep(0.03, 0.062, p.z);                         // lista chiara tra gli occhi: sfuma salendo sulla fronte
        if (ax < bw) return { len: 0.019 + 0.008 * rnd(), width: 0.009, lift: 0.45, droop: 0.3, hug: 0.4, flow: [sx * 0.25, 0.5, -1], base: mix(cBlaze, cTop, 0.35 * rnd()), tip: 0.2, tipTo: PAL.cream, cover: 2.8, rootShade: 0.88, jit: 0.2, tiles: [1, 2, 1], skin: 0.9, v0: 0.14 };
        if (p.z > 0.034 && p.y > eye.y + 0.0095 && ax < eye.x + 0.02)        // sopracciglia: ciuffi chiari in su e in fuori
          return { len: (0.02 + 0.012 * rnd()) * TU, width: 0.007 + 0.003 * rnd(), lift: 0.6, droop: 0.2, hug: 0.3, flow: [sx * 0.8, 0.7, -0.25],
            base: rnd() < 0.35 ? PAL.coat : cBrow, tip: 0.3, tipTo: PAL.cream, cover: 3.2, jit: 0.25, tiles: [2, 1, 1], rootShade: 0.85, fin: 0.4, wave: 0.4, v0: 0.12 };
      }
      if (top > 0.3) {                                                         // fronte e sommità: ciuffo fine e arruffato
        const pale = rnd() < 0.22, fr = sstep(-0.02, 0.03, p.z), bk = sstep(0.0, -0.03, p.z);   // fr = verso la fronte: sta più dritto; bk = nuca: si appoggia
        const base = (pale ? mix(PAL.light, PAL.grey, 0.35) : mix(cTop, PAL.coat, 0.3 + rnd() * 0.6)).lerp(cMask, mk * 0.8);
        return { len: (0.03 + 0.016 * rnd()) * TU * (1 - 0.5 * mk), width: pale ? 0.008 : 0.011 + 0.006 * rnd(), lift: (0.5 + 0.35 * rnd()) * (0.85 + 0.3 * fr) * (1 - 0.55 * bk), droop: 0.55 + 0.3 * bk, hug: 0.4, flow: [sx * (0.2 + ax * 7), 0.35, -1 + 0.3 * fr], base, tip: 0.3, tipTo: PAL.grey, jit: 0.22, wave: 0.7, fin: 0.25, tiles: pale ? [2, 1] : [1, 0, 1], cover: 3.2, v0: pale ? 0.3 : 0.14, rootShade: 0.86 };
      }
      if (top > -0.55) {                                                       // guance e lati
        const pale = rnd() < 0.2 * (1 - mk), bk = sstep(0.0, -0.03, p.z);
        const base = (pale ? mix(PAL.light, PAL.grey, 0.3) : mix(PAL.coat, PAL.light, 0.1)).lerp(cMask, mk * 0.85);
        return { len: (0.06 + 0.024 * rnd()) * (0.7 + 0.3 * rnd()) * (1 - 0.72 * mk), width: (pale ? 0.008 : 0.011 + 0.006 * rnd()) * (1 - 0.35 * mk), lift: 0.8 * (1 - 0.6 * mk) * (1 - 0.6 * bk), droop: 0.95, hug: 0.25 + 0.3 * bk, flow: [sx * 0.75, -0.7 - 0.3 * bk, -0.45], base, tip: 0.35 * (1 - mk), tipTo: PAL.grey, jit: 0.22 * (1 - 0.6 * mk), wave: 0.6, fin: 0.3 * (1 - mk), cover: 2.9, skin: 0.8, v0: pale ? 0.3 : 0.14, tiles: pale ? [2, 1] : [0, 1, 0, 1, 3] };
      }
      return { len: 0.045, width: 0.02, lift: 0.45, droop: 1, flow: [0, -0.8, -0.6], base: mix(PAL.coat, PAL.light, 0.5), tip: 0.25, tipTo: PAL.grey };
    };
    furPart(head, HEAD, headFur, {
      seed: 31, rings: 34, radial: 24, nu: 26, nt: 24,
      nullColor: (q) => {
        if (q.p.z > NZ - 0.02 && q.n.y > -0.5) return _bc.copy(cMuzzle).multiplyScalar(0.85);                           // attorno al tartufo
        if (q.p.z > Z0 - 0.003 && q.n.y < -0.58) return Math.abs(q.p.x) < 0.011 * mw && q.p.z < NZ - 0.03 ? PAL.mouth : PAL.lip;   // palato / labbra
        return _bc.copy(cMask).multiplyScalar(0.85);                                                                    // contorno occhi
      },
      extra: (B, part) => {        // vibrisse: pochi fili lunghi e chiari ai lati del muso
        const P = new V3(), N = new V3();
        for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) {
          const th = sx > 0 ? -0.1 - 0.13 * k : Math.PI + 0.1 + 0.13 * k, u = HEAD.uAt(NZ - 0.024 - 0.0035 * k);
          HEAD.point(u, th, P); HEAD.normal(u, th, N);
          B.lock(P, N, part, Object.assign({}, DEF, { len: 0.04 + 0.02 * B.rnd(), width: 0.006, lift: 1.0, droop: 0.15, hug: 0, wave: 0.1, jit: 0.05, flowLocal: new V3(sx * 0.9, 0.12 - 0.13 * k, 0.35), base: PAL.cream, tip: 0.5, tipTo: PAL.white, tiles: [2], v0: 0.34, uSpan: 0.22, fin: 0, nb: 0.4, rootShade: 1 }));
        }
      },
    });

    // ---- mandibola con barba corta ----
    jaw = grp(head, 0, -0.030, 0.030);
    const JL = zm(0.122) - 0.030;
    const JAWL = new Loft([
      [-0.012, -0.001, 0.006, 0.003, 0.004],
      [0, -0.001, 0.021 * mw, 0.004, 0.011],
      [0.3 * JL, -0.001, 0.019 * mw, 0.004, 0.012],
      [0.6 * JL, 0, 0.0165 * mw, 0.004, 0.011],
      [0.8 * JL, 0.001, 0.0135 * mw, 0.004, 0.009],
      [0.92 * JL, 0.001, 0.009 * mw, 0.003, 0.006],
      [JL, 0.001, 0.003, 0.002, 0.002],
    ]);
    const jawFur = (i) => {
      const p = i.p, rnd = i.rnd, sx = p.x < 0 ? -1 : 1;
      if (i.n.y > 0.08) return null;
      return { len: (0.026 + 0.02 * rnd()) * BE, width: 0.009 + 0.004 * rnd(), lift: 0.6, droop: 0.9, hug: 0.1, flow: [sx * 0.4, -1, 0.2], base: mix(cMuzzle, cLip, 0.3 * rnd()), tip: 0.3, tipTo: PAL.cream, cover: 3, jit: 0.22, wave: 0.45, tiles: [1, 2, 1], rootShade: 0.86, skin: 0.85, v0: 0.16 };
    };
    furPart(jaw, JAWL, jawFur, { seed: 43, rings: 12, radial: 12, nu: 8, nt: 12,
      nullColor: (q) => (q.n.y > 0.85 && Math.abs(q.p.x) < 0.011 * mw && q.p.z < 0.78 * JL ? PAL.mouth : PAL.lip) });

    // ---- denti (pochi e piccoli) e fondo della bocca, visibili solo a bocca aperta ----
    {
      const toothM = own(solid(PAL.tooth, 0.35)), inM = own(solid(0x4a1c24, 0.9));
      teethLo = grp(jaw); teethUp = grp(head);
      const cone = (r, h) => new THREE.ConeGeometry(r, h, 8);
      for (const sx of [-1, 1]) {
        const c1 = mesh(cone(0.0021, 0.0062), toothM); c1.position.set(sx * 0.0108 * mw, 0.0056, 0.86 * JL); c1.rotation.z = sx * -0.12; teethLo.add(c1);
        const c2 = mesh(cone(0.0022, 0.0066), toothM); c2.rotation.x = Math.PI; c2.position.set(sx * 0.0128 * mw, -0.0318, zm(0.108)); teethUp.add(c2);
      }
      const throat = mesh(new THREE.SphereGeometry(1, 12, 8), inM); throat.scale.set(0.017 * mw, 0.009, 0.02); throat.position.set(0, -0.0305, 0.047); teethUp.add(throat);
    }

    // ---- lingua: un solo nastro largo, con solco, che si piega in avanti-giù oltre gli incisivi ----
    {
      const TLEN = 0.062, LT = TLEN + 0.026, NR = 22, NS = 12, W = 0.0142 * mw, cT = PAL.tongue, cTd = C(0xb9586e), cc = new THREE.Color();
      const pos = new Float32Array((NR + 1) * NS * 3), col = new Float32Array((NR + 1) * NS * 3), idx = [];
      const prof = [];
      for (let r = 0; r <= NR; r++) {
        const l = (r / NR) * LT, f = l / LT, end = l > LT - 0.015 ? Math.sqrt(Math.max(0, 1 - Math.pow((l - (LT - 0.015)) / 0.015, 2))) : 1;
        prof.push({ l, w: W * lerp(0.62, 1, sstep(TLEN - 0.01, TLEN + 0.008, l)) * (0.8 + 0.2 * sstep(0, 0.3, f)) * end,
          h: 0.0033 * (1 - 0.3 * sstep(0.6, 1, f)) * Math.max(0.12, end), g: 0.0013 * sstep(0.08, 0.3, f) * (1 - sstep(0.72, 0.98, f)) });
        for (let k = 0; k < NS; k++) {
          const a = (k / NS) * TAU, gr = Math.sin(a) > 0 ? Math.exp(-Math.pow(Math.cos(a), 2) / 0.07) : 0;
          cc.copy(cT).lerp(cTd, 0.45 * gr * (prof[r].g / 0.0013) + 0.3 * (1 - f) * (1 - f));
          col.set([cc.r, cc.g, cc.b], (r * NS + k) * 3);
        }
      }
      for (let r = 0; r < NR; r++) for (let k = 0; k < NS; k++) { const a = r * NS + k, b = r * NS + (k + 1) % NS; idx.push(a, a + NS, b, b, a + NS, b + NS); }
      const tgeo = new THREE.BufferGeometry();
      tgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tgeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); tgeo.setIndex(idx);
      let lastBend = -9;
      const setBend = (th) => {          // th = angolo della punta rispetto al corpo
        if (Math.abs(th - lastBend) < 0.004) return; lastBend = th;
        let cy = 0, cz = 0, pl = 0;
        for (let r = 0; r <= NR; r++) {
          const q = prof[r], phm = th * sstep(TLEN - 0.016, TLEN + 0.008, (q.l + pl) / 2);
          cy -= Math.sin(phm) * (q.l - pl); cz += Math.cos(phm) * (q.l - pl); pl = q.l;
          const ph = th * sstep(TLEN - 0.016, TLEN + 0.008, q.l), ny = Math.cos(ph), nz = Math.sin(ph);
          for (let k = 0; k < NS; k++) {
            const a = (k / NS) * TAU, sa = Math.sin(a), gr = sa > 0 ? Math.exp(-Math.pow(Math.cos(a), 2) / 0.07) : 0;
            const up = q.h * sa - q.g * gr + 0.0022 * Math.sin(Math.PI * clamp01(q.l / TLEN)) * (r < NR ? 1 : 0);
            pos.set([q.w * Math.cos(a), cy + ny * up, cz + nz * up], (r * NS + k) * 3);
          }
        }
        tgeo.attributes.position.needsUpdate = true; tgeo.computeVertexNormals();
      };
      setBend(0.08); tgeo.computeBoundingSphere(); tgeo.boundingSphere.radius = LT;
      tongue = grp(jaw, 0, 0.0056, 0); tongueZ0 = JL - TLEN - 0.036;
      tongue.add(mesh(tgeo, own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }))));
      tongue.userData.bend = setBend;
    }

    // ---- tartufo scolpito: fegato-rosato, fronte piatta, narici incavate, solco centrale ----
    {
      const ns = 1.3 * (1 + 0.2 * F.noseSize);
      const ng = new THREE.SphereGeometry(1, 36, 24), np = ng.attributes.position, cols = [];
      const cD = C(0x1c100d), cc = new THREE.Color();
      for (let k = 0; k < np.count; k++) {
        let x = np.getX(k), y = np.getY(k), z = np.getZ(k), dark = 0, pink = 0;
        if (z > 0) {
          z *= 0.86 - 0.08 * y;                                                       // fronte piatta, leggermente inclinata
          const groove = Math.exp(-(x * x) / 0.012) * sstep(0.35, -0.5, y);
          z -= 0.09 * groove; dark = 0.5 * groove;
          for (const sx of [-1, 1]) {
            const d2 = (x - sx * 0.43) * (x - sx * 0.43) / 0.05 + (y + 0.12) * (y + 0.12) / 0.028;
            const h = Math.exp(-d2); z -= 0.3 * h; dark = Math.max(dark, Math.min(1, h * 1.6));
            pink = Math.max(pink, Math.exp(-d2 / 3.2) - h);                            // alone rosato attorno alle narici
          }
        }
        x *= 1 + 0.16 * y;
        np.setXYZ(k, x * 0.0108 * ns, y * 0.0094 * ns, z * 0.0088 * ns);
        const grain = 0.94 + 0.12 * (((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1);   // grana della pelle
        cc.copy(PAL.nose).lerp(PAL.nosePink, clamp01(pink * 0.9)).multiplyScalar(grain).lerp(cD, dark); cols.push(cc.r, cc.g, cc.b);
      }
      ng.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); ng.computeVertexNormals();
      const nose = mesh(ng, own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46 })));
      nose.position.set(0, 0.0025, NZ - 0.0015); nose.rotation.x = 0.06; head.add(nose);
    }

    // ---- occhi: iride ambrata sfumata, cornea lucida, palpebre a mandorla che battono ----
    {
      const ballM = own(solid(0x21130c, 0.25)), glintM = own(new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const corneaM = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05 }));
      const lidM = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
      const ramp = [[0, 0x040302], [0.33, 0x040302], [0.39, 0x44260d], [0.55, 0x7e4c1d], [0.7, 0x603714], [0.79, 0x2b170b], [0.87, 0x1c100a], [1, 0x241510]].map(([t, h]) => [t, C(h)]);
      const cc = new THREE.Color();
      const rampAt = (t) => { for (let k = 1; k < ramp.length; k++) if (t <= ramp[k][0]) return cc.copy(ramp[k - 1][1]).lerp(ramp[k][1], (t - ramp[k - 1][0]) / (ramp[k][0] - ramp[k - 1][0])); return cc.copy(ramp[ramp.length - 1][1]); };
      const rimC = C(0x1a0f0a), lidC = mix(cMask, rimC, 0.2), skinC = mix(PAL.coat, PAL.dark, 0.55);
      for (const sx of [-1, 1]) {
        const e = grp(head, sx * (eye.x - 0.0007), eye.y, eye.z - 0.0022), R = eye.r;   // un filo incassati sotto l'arcata
        e.quaternion.setFromUnitVectors(new V3(0, 0, 1), new V3(sx * 0.32, 0.04, 1).normalize());
        e.add(mesh(new THREE.SphereGeometry(R, 16, 12), ballM));
        const cap = new THREE.SphereGeometry(R * 1.02, 30, 18, 0, TAU, 0, 1.05); cap.rotateX(Math.PI / 2);
        const cp = cap.attributes.position, ccol = [];
        for (let k = 0; k < cp.count; k++) { const z = cp.getZ(k) / (R * 1.02); rampAt(Math.acos(Math.min(1, Math.max(-1, z))) / 1.05); ccol.push(cc.r, cc.g, cc.b); }
        cap.setAttribute('color', new THREE.Float32BufferAttribute(ccol, 3));
        e.add(mesh(cap, corneaM));
        const gl = new THREE.Mesh(new THREE.SphereGeometry(R * 0.1, 8, 6), glintM); gl.position.set(R * 0.3, R * 0.38, R * 0.985); e.add(gl);
        // palpebre: anelli appoggiati al bulbo, bordo scuro; la palpebra superiore scende per il battito
        const N = 28, RINGS = 6, A = R * 0.97, HU = R * 0.64, HL = R * 0.58, RL = R * 1.06, tl = sx * 0.16, ct = Math.cos(tl), st = Math.sin(tl);
        const pos = new Float32Array(N * RINGS * 3), nor = new Float32Array(N * RINGS * 3), col = new Float32Array(N * RINGS * 3), idx = [];
        const ringC = [rimC, lidC, lidC, lidC, skinC, skinC];
        for (let k = 0; k < N; k++) for (let r = 0; r < RINGS; r++) { const o = (k * RINGS + r) * 3, c = ringC[r]; col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b; }
        for (let k = 0; k < N; k++) for (let r = 0; r < RINGS - 1; r++) { const a = k * RINGS + r, b = ((k + 1) % N) * RINGS + r; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        const lg = new THREE.BufferGeometry();
        lg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); lg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        lg.setAttribute('color', new THREE.BufferAttribute(col, 3)); lg.setIndex(idx);
        const put = (o, x0, y0, z, nz) => { const x = x0 * ct - y0 * st, y = x0 * st + y0 * ct, l = Math.hypot(x, y, nz) || 1; pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; nor[o] = x / l; nor[o + 1] = y / l; nor[o + 2] = nz / l; };
        const setLids = (blink) => {
          for (let k = 0; k < N; k++) {
            const ph = (k / N) * TAU, c = Math.cos(ph), s = Math.sin(ph), sp = Math.pow(Math.abs(s), 1.25);
            const x0 = A * c, yOpen = s >= 0 ? HU * sp : -HL * sp, yEdge = s >= 0 ? lerp(yOpen, -HL * sp + R * 0.05 * sp, blink) : yOpen;
            for (let r = 0; r < 4; r++) {
              const y0 = lerp(yEdge, yOpen, r / 3), z = Math.sqrt(Math.max(1e-9, RL * RL - x0 * x0 - y0 * y0));
              put((k * RINGS + r) * 3, x0, y0, z, z);
            }
            put((k * RINGS + 4) * 3, 1.14 * A * c, (s >= 0 ? HU + R * 0.2 : HL + R * 0.16) * s, R * 0.72, R * 1.2);
            put((k * RINGS + 5) * 3, 1.27 * A * c, 1.14 * R * s, R * 0.34, R * 1.2);
          }
          lg.attributes.position.needsUpdate = true; lg.attributes.normal.needsUpdate = true;
        };
        setLids(0); lg.computeBoundingSphere();
        e.add(mesh(lg, lidM));
        eyes.push({ setLids });
      }
    }

    // ---- orecchie: grandi e dritte, punta arrotondata, pelo corto dietro e frange sottili ai bordi ----
    earRest = { x: -0.08, z: 0.19 + 0.25 * F.earTilt };
    for (const sx of [-1, 1]) {
      const es = 1 + 0.25 * F.earSize, ex = 0.042 * hw;
      HEAD.sec(HEAD.uAt(-0.022));
      const ey = _sec[1] + _sec[3] * Math.sqrt(Math.max(0.05, 1 - (ex / _sec[2]) * (ex / _sec[2]))) - 0.002;   // appoggiato sul cranio
      const g = grp(head, sx * ex, ey, -0.022); g.rotation.set(earRest.x, sx * 0.5, -sx * earRest.z);
      const tR = new V3(sx * 0.5, -0.3, -0.81).normalize(), iR = new V3(-sx * 0.25, -0.93, -0.25);    // rilassate: punta indietro-fuori, lato peloso in su
      iR.addScaledVector(tR, -iR.dot(tR)).normalize();
      const qRelax = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3().crossVectors(tR, iR), tR, iR));
      ears.push({ g, sx, qRelax });
      const part = ctxOf(g, root), B = new Builder(mulberry(600 + sx)), rnd = B.rnd; B.detail = DETAIL;
      const H = 0.09 * es, W = 0.035 * es;
      const hwE = (a) => W * Math.pow(Math.max(0, 1 - Math.pow(a, 1.35)), 0.86);      // triangolo largo alla base, punta arrotondata
      const surf = (a, b, out, inner) => out.set(b * hwE(a) * (inner ? 0.84 : 1), a * H * (inner ? 0.9 : 1) + (inner ? 0.004 : 0),
        -0.012 * es * (1 - b * b) * (1 - 0.5 * a) + 0.013 * a * a * a + (inner ? 0.0035 : 0));
      const A1 = new V3(), A2 = new V3(), B1 = new V3(), B2 = new V3();
      const nrm = (a, b, out, inner) => {
        surf(Math.min(0.99, a + 0.02), b, A1, inner).sub(surf(Math.max(0, a - 0.02), b, A2, inner));
        surf(a, Math.min(1, b + 0.05), B1, inner).sub(surf(a, Math.max(-1, b - 0.05), B2, inner));
        out.crossVectors(A1, B1).normalize();
        if (inner ? out.z < 0 : out.z > 0) out.negate();
        return out;
      };
      const backC = mix(PAL.rust, PAL.light, 0.18), inC = mix(PAL.earIn, PAL.cream, 0.18);
      for (const inner of [false, true]) {
        const rows = [];
        for (let ia = 0; ia <= 12; ia++) {
          const row = [];
          for (let ib = 0; ib <= 6; ib++) {
            const a = (ia / 12) * 0.985, b = (ib / 6) * 2 - 1, p = surf(a, b, new V3(), inner), n = nrm(a, b, new V3(), inner);
            const c = inner ? inC.clone().multiplyScalar(0.9 + 0.18 * a - 0.3 * (1 - b * b) * (1 - a) * (1 - a)) : backC.clone().multiplyScalar(0.92);
            row.push({ p, n, c });
          }
          rows.push(row);
        }
        B.grid(rows);
      }
      const p = new V3(), n = new V3();
      const earLock = (o) => B.lock(p, n, part, Object.assign({}, DEF, o));
      for (let k = 0; k < 80 * DETAIL; k++) {    // dorso: pelo corto e liscio verso la punta
        const a = 0.02 + 0.92 * rnd(), b = (rnd() * 2 - 1) * 0.8; surf(a, b, p, false); nrm(a, b, n, false);
        const edge = Math.abs(b);
        if (a > 0.86) continue;                    // in punta l'orecchio è più stretto di una ciocca
        earLock({ len: (0.014 + 0.007 * rnd()) * (1 - 0.3 * a) * (1 - 0.75 * edge * edge), width: Math.min(0.01, 0.9 * hwE(a)) * (1 - 0.45 * edge), lift: 0.06, droop: 0.02, hug: 0.6, wave: 0.1, jit: 0.02, flowLocal: new V3(b * (0.2 - 0.3 * edge), 1, -0.05), base: backC, tip: 0.12, tipTo: PAL.grey, rootShade: 0.9, fin: 0, tiles: [0, 1], v0: 0.08 });
      }
      for (let k = 0; k < 26 * DETAIL; k++) {    // bordi: frangia sottile e setosa, più lunga verso la base
        const a = 0.03 + 0.95 * rnd(), side = rnd() < 0.5 ? -1 : 1; surf(a, side * 0.97, p, false); n.set(side * 0.85, 0.15, -0.5).normalize();
        earLock({ len: (0.008 + 0.009 * rnd()) * (1 + 1.6 * (1 - a) * (1 - a)), width: 0.008, lift: 0.14, droop: 0.12 + 0.3 * (1 - a), hug: 0.45, flowLocal: new V3(side * 0.7, 0.7 - 0.5 * (1 - a), -0.1), base: mix(backC, PAL.grey, 0.7), tip: 0.5, tipTo: PAL.cream, tiles: [2, 2, 1], rootShade: 1, fin: 0, wave: 0.4, v0: 0.34, uSpan: 0.5 });
      }
      for (let k = 0; k < 26 * DETAIL; k++) {    // base esterna: ciuffi che si fondono con la testa
        const b = (rnd() * 2 - 1) * 0.95, a = 0.02 + 0.14 * rnd(); surf(a, b, p, false); nrm(a, b, n, false);
        earLock({ len: 0.03 + 0.015 * rnd(), width: 0.013, lift: 0.5, droop: 0.5, hug: 0.2, flowLocal: new V3(b * 0.6, -0.5, -0.7), base: mix(PAL.coat, PAL.light, 0.15), tip: 0.25, tipTo: PAL.grey, wave: 0.45, jit: 0.25 });
      }
      for (let k = 0; k < 22 * DETAIL; k++) {    // interno: ciuffi chiari che salgono dalla base
        const a = 0.02 + 0.42 * rnd(), b = (rnd() * 2 - 1) * 0.75; surf(a, b, p, true); nrm(a, b, n, true);
        earLock({ len: 0.022 + 0.016 * rnd(), width: 0.008, lift: 0.45, droop: 0.1, hug: 0.3, flowLocal: new V3(b * 0.5, 1, 0.3), base: mix(PAL.light, PAL.cream, 0.55), tip: 0.3, tipTo: PAL.cream, tiles: [2, 1], rootShade: 0.9, wave: 0.35, v0: 0.3 });
      }
      g.add(mesh(B.geometry(), fur));
    }
    S.lastBlink = -1;
  }
  buildHead();

  // ---------------- zampe: snelle, pelo corto in basso ----------------
  const tube = (secs) => new Loft(secs, 'down');
  const legFur = (len, back, tone, lift = 0.2, width = 0.014) => (i) => {
    const nw = i.nw, rnd = i.rnd, b = sstep(0.1, -0.7, nw.z);
    return { len: (len + back * b) * (0.8 + 0.4 * rnd()), width, lift: lift + 0.15 * b, droop: 0.9, hug: 0.5, flow: [0, -1, -0.2 - 0.3 * b], base: mix(PAL.rust, PAL.light, tone), tip: 0.12, cover: 1.9, rootShade: 0.86, fin: 0.1, wave: 0.2, skin: 0.9 };
  };
  const thighFur = (i) => {
    const nw = i.nw, rnd = i.rnd, b = sstep(0.2, -0.6, nw.z);
    if (rnd() < 0.12)
      return { len: (0.036 + 0.022 * b) * (0.8 + 0.5 * rnd()), width: 0.009, lift: 0.32, droop: 0.9, hug: 0.45, flow: [nw.x * 0.2, -0.9, -0.55], base: mix(PAL.coat, PAL.grey, 0.6), tip: 0.4, tipTo: PAL.cream, wave: 0.5, fin: 0.2, jit: 0.12, density: 0.45, rootShade: 0.95, tiles: [2, 1], v0: 0.28 };
    return { len: (0.036 + 0.022 * b) * (0.75 + 0.5 * rnd()), width: 0.0125 + 0.0055 * rnd(), lift: 0.26, droop: 0.9, hug: 0.5, flow: [nw.x * 0.2, -0.9, -0.55], base: mix(PAL.coat, PAL.light, 0.12 + 0.18 * b), tip: 0.28, tipTo: PAL.grey, wave: 0.35, fin: 0.1, jit: 0.08 };
  };
  const pawFur = (i) => {
    const rnd = i.rnd, toe = sstep(-0.006, 0.006, i.p.z);
    return { len: 0.011 + 0.005 * rnd(), width: 0.011, lift: 0.2, droop: 0.5, hug: 0.6, flow: [0, -0.5, 1], base: mix(PAL.light, PAL.white, toe), tip: 0.4, tipTo: PAL.white, cover: 1.8, rootShade: 0.92, fin: 0.05, skin: 0.95 };
  };
  const FU_L = tube([[-0.03, 0, 0.01, 0.01, 0.01], [-0.012, 0, 0.025, 0.03, 0.036], [0.05, 0, 0.022, 0.024, 0.029], [0.12, 0, 0.0175, 0.0175, 0.021], [0.165, 0, 0.016, 0.0155, 0.018], [0.182, 0, 0.006, 0.006, 0.006]]);
  const FL_L = tube([[-0.018, 0, 0.006, 0.006, 0.006], [0, 0, 0.0155, 0.0155, 0.018], [0.07, 0, 0.0135, 0.013, 0.0145], [0.14, 0, 0.0125, 0.0125, 0.0135], [0.17, 0, 0.0135, 0.0135, 0.0135], [0.183, 0, 0.005, 0.005, 0.005]]);
  const TH_L = tube([[-0.04, 0, 0.01, 0.01, 0.01], [-0.015, 0, 0.033, 0.044, 0.052], [0.05, 0, 0.033, 0.042, 0.05], [0.115, 0, 0.026, 0.029, 0.033], [0.15, 0, 0.022, 0.024, 0.025], [0.168, 0, 0.006, 0.006, 0.006]]);
  const SK_L = tube([[-0.02, 0, 0.006, 0.006, 0.006], [0, 0, 0.019, 0.021, 0.022], [0.07, 0, 0.0155, 0.016, 0.018], [0.15, 0, 0.013, 0.0135, 0.0145], [0.164, 0, 0.005, 0.005, 0.005]]);
  const MT_L = tube([[-0.014, 0, 0.005, 0.005, 0.005], [0, 0, 0.013, 0.0125, 0.0135], [0.05, 0, 0.0118, 0.0115, 0.012], [0.1, 0, 0.013, 0.013, 0.013], [0.111, 0, 0.005, 0.005, 0.005]]);
  const PAW_L = new Loft([[-0.026, -0.012, 0.005, 0.004, 0.004], [-0.016, -0.012, 0.019, 0.014, 0.012], [0.008, -0.013, 0.025, 0.016, 0.012], [0.03, -0.015, 0.023, 0.012, 0.01], [0.043, -0.017, 0.012, 0.007, 0.007], [0.047, -0.018, 0.004, 0.003, 0.003]]);
  let sd = 70;
  for (const k of ['fl', 'fr']) {
    const L = legs[k];
    furPart(L.up, FU_L, legFur(0.022, 0.014, 0.3, 0.18, 0.015), { seed: sd++, rings: 12, radial: 12, nu: 8, nt: 12 });
    furPart(L.lo, FL_L, legFur(0.012, 0.01, 0.45, 0.12, 0.011), { seed: sd++, rings: 12, radial: 12, nu: 8, nt: 10 });
    furPart(L.pw, PAW_L, pawFur, { seed: sd++, rings: 10, radial: 12, nu: 6, nt: 10 });
  }
  for (const k of ['hl', 'hr']) {
    const L = legs[k];
    furPart(L.up, TH_L, thighFur, { seed: sd++, rings: 12, radial: 12, nu: 8, nt: 12 });
    furPart(L.lo, SK_L, legFur(0.018, 0.014, 0.35, 0.16, 0.013), { seed: sd++, rings: 12, radial: 12, nu: 8, nt: 10 });
    furPart(L.mt, MT_L, legFur(0.012, 0.006, 0.45, 0.12, 0.011), { seed: sd++, rings: 8, radial: 8, nu: 5, nt: 10 });
    furPart(L.pw, PAW_L, pawFur, { seed: sd++, rings: 10, radial: 12, nu: 6, nt: 10 });
  }

  // ---------------- coda: pennacchio lungo ----------------
  tail.forEach((g, i) => {
    const r0 = 0.015 - i * 0.0017, r1 = 0.015 - (i + 1) * 0.0017;
    const L = tube([[-0.01, 0, 0.004, 0.004, 0.004], [0, 0, r0, r0, r0], [TSEG, 0, r1, r1, r1], [TSEG + 0.008, 0, 0.003, 0.003, 0.003]]);
    const plume = Math.sin(Math.PI * (i + 0.6) / 6.4);
    furPart(g, L, (q) => ({ len: (0.05 + 0.03 * plume) * (0.7 + 0.5 * q.rnd()), width: 0.018 + 0.006 * q.rnd(), lift: 0.55, droop: 1.0, hug: 0.3, flow: [0, -1, -0.35], base: mix(PAL.coat, PAL.light, 0.06 + i * 0.05), tip: 0.3, tipTo: PAL.grey, cross: true, cover: 2.0, fin: 0.5, wave: 0.5, jit: 0.18 }),
      { seed: 90 + i, rings: 5, radial: 8, nu: 4, nt: 8 });
  });

  function setHarness(v) { harness.visible = !!v; }
  function setFace(nf) { Object.assign(F, withBase(nf)); restHead(); buildHead(); update(0, lastSt); }   // ricostruisce il muso (~0,1 s)
  function setTint(v = 1, warm = 0) { tintOf(v, warm); }   // v: 1 = normale, >1 più chiaro; warm: >0 rossiccio, <0 grigio
  if (opts.harness === false) setHarness(false);
  update(1 / 60, {});
  return { group: root, head, update, setHarness, setFace, setTint, face: F, stats };
}
