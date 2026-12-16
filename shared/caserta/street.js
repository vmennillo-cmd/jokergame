// Cordoli, auto in sosta, lampioni, segnali e arredo. Posizione di strade e attraversamenti da OpenStreetMap; l'arredo è indicativo.
import * as THREE from '../three.module.min.js';
import { hash, pick, texture, merge, box, tube, rod, paint } from './kit.js?v=14';

function wedge() { // cordolo: faccia verso la strada alta 8 cm, poi scende verso il marciapiede (Joker cammina a quota zero)
  const g = new THREE.BufferGeometry(), y = 0.085, P = [], U = [], q = (a, b, c, d, v, w) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); U.push(0, v, 1, v, 1, w, 0, v, 1, w, 0, w); };
  q([-0.5, 0, 0], [0.5, 0, 0], [0.5, y, 0.02], [-0.5, y, 0.02], 1, 0.875); q([-0.5, y, 0.02], [0.5, y, 0.02], [0.5, y, -0.2], [-0.5, y, -0.2], 0.875, 0.547); q([-0.5, y, -0.2], [0.5, y, -0.2], [0.5, 0, -0.55], [-0.5, 0, -0.55], 0.547, 0);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}
// altezza del cordolo sotto il punto (x, y) della città, con il profilo di wedge: 0 dove non c'è
export function kerbHeight(pool, x, y) { let h = 0; pool.around('cordolo', x, -y, (kx, ky, kz, ry, long) => { const dx = x - kx, dz = -y - kz; if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.5) return; const c = Math.cos(ry), s = Math.sin(ry), z = dx * s + dz * c; if (Math.abs(dx * c - dz * s) < long / 2 && z < 0.02 && z > -0.55) h = Math.max(h, z > -0.2 ? 0.085 : 0.085 * (z + 0.55) / 0.35); }); return h; }
// in alto il granito del cordolo (faccia e bordo), in basso le lastre del marciapiede a cui si raccorda
const kerbstone = () => texture(256, 128, (g) => {
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 256, 58); g.fillStyle = '#8f8a80'; g.fillRect(0, 56, 256, 72);
  for (let c = 0; c < 5; c++) { const s = 214 + Math.floor(hash(c, 23) * 34); g.fillStyle = `rgb(${s},${s - 3},${s - 9})`; g.fillRect(c * 51.2 + 1, 58, 49.4, 70); }
  for (let i = 0; i < 2400; i++) { g.fillStyle = hash(i, 13) < 0.6 ? 'rgba(60,54,46,.15)' : 'rgba(255,255,255,.3)'; g.fillRect(hash(i, 11) * 256, hash(i, 12) * 128, 1.5, 1.5); }
}, { anisotropy: 8 });
const extrude = (pts, w) => { const s = new THREE.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 1 }).translate(0, 0, -w / 2); };
export function carParts() { // utilitaria a due volumi, muso verso +X: scocca (colore a istanza), vetri e dettagli
  const body = merge([
    [extrude([[-1.98, 0.3], [-2.02, 0.62], [-1.94, 0.92], [-1.2, 0.98], [0.82, 0.96], [1.72, 0.8], [1.98, 0.62], [1.98, 0.3]], 1.58), 0xffffff],
    [extrude([[-1.72, 1.42], [-1.6, 1.48], [0.02, 1.49], [0.14, 1.44]], 1.22), 0xffffff],
    ...[-0.71, 0.71].flatMap((z) => [[rod([0.1, 1.44, z * 0.93], [0.92, 0.96, z * 1.06], 0.035, 5), 0xffffff], [rod([-0.62, 1.46, z * 0.94], [-0.62, 0.96, z * 1.07], 0.035, 5), 0xffffff], [rod([-1.72, 1.42, z * 0.92], [-1.94, 0.94, z * 1.05], 0.05, 5), 0xffffff]]), [box(0.14, 0.11, 0.16, 0.62, 1.02, 0.93), 0xffffff], [box(0.14, 0.11, 0.16, 0.62, 1.02, -0.93), 0xffffff]]);
  const trim = merge([[extrude([[-1.9, 0.94], [-1.68, 1.43], [0.1, 1.45], [0.9, 0.94]], 1.24), 0x35434c], [box(3.7, 0.16, 1.68, 0, 0.27, 0), 0x1b1c1e],
    ...[0.62, -0.62].flatMap((z) => [[box(0.1, 0.14, 0.34, 2, 0.68, z), 0xf1f0e6], [box(0.07, 0.24, 0.2, -2.06, 0.76, z * 1.08), 0xb02a24]]), [box(0.06, 0.16, 0.8, 2.04, 0.46, 0), 0x202225], [box(0.04, 0.11, 0.5, 2.08, 0.4, 0), 0xe9e9e2], [box(0.04, 0.11, 0.5, -2.1, 0.5, 0), 0xe9e9e2],
    ...[[1.26, 0.79], [1.26, -0.79], [-1.26, 0.79], [-1.26, -0.79]].flatMap(([x, z]) => [[new THREE.CylinderGeometry(0.31, 0.31, 0.2, 14).rotateX(Math.PI / 2).translate(x, 0.31, z), 0x17181a], [new THREE.CylinderGeometry(0.19, 0.19, 0.03, 8).rotateX(Math.PI / 2).translate(x, 0.31, z + Math.sign(z) * 0.1), 0xa9adb1]])]);
  return { body, trim };
}
const PAINT = [0xd9dadb, 0x2b2f36, 0x8d9299, 0x9f2b2c, 0x2f5479, 0xefeee9, 0x55585c, 0x7b8670, 0xc7b48c, 0x3f6f74];

// Attraversamenti come [x, y, direzione della strada, larghezza, strada]: larghi quanto la carreggiata e, se il punto della mappa cade dentro un incrocio,
// fatti scorrere lungo la loro via fin fuori dall'altra. Due punti a meno di 3,6 m sulla stessa via contano una volta. I dati di CITY.cross non cambiano.
// Dove la ciclabile taglia un passo carrabile la mappa dà la direzione della strada accanto: le strisce seguono quella del passo.
export function placeCrossings(CITY, around, segDist) {
  const cars = (q) => !['footway', 'path', 'cycleway', 'pedestrian', 'track', 'service'].includes(q[2].t), out = [];
  for (const [x, y, dir] of CITY.cross) { let a = dir, ux = Math.cos(a), uy = Math.sin(a), w = 7, best = 1e9, seg = null, own = null; const skew = (q) => Math.abs((q[1][0] - q[0][0]) * uy - (q[1][1] - q[0][1]) * ux) / (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) || 1);
    for (const q of around(x, y)) { const d = segDist(x, y, q[0], q[1]), k = d + 2 * skew(q) + (q[2].t === 'pedestrian' ? 3 : 0); if (d < 4 && k < best && !['footway', 'path', 'cycleway'].includes(q[2].t)) { best = k; seg = q; own = q[2]; w = own.w; } }
    if (seg && skew(seg) > 0.25) { a = Math.atan2(seg[1][1] - seg[0][1], seg[1][0] - seg[0][0]); ux = Math.cos(a); uy = Math.sin(a); }
    const inside = (X, Y) => [-1.7, 0, 1.7].some((k) => around(X + ux * k, Y + uy * k).some((q) => q[2] !== own && cars(q) && skew(q) > 0.5 && segDist(X + ux * k, Y + uy * k, q[0], q[1]) < q[2].w / 2 + 0.2)), along = (X, Y) => around(X, Y).some((q) => (cars(q) || q[2] === own) && skew(q) < 0.3 && segDist(X, Y, q[0], q[1]) < 0.8);
    let at = [x, y]; if (own && own.t !== 'pedestrian' && inside(x, y)) for (let k = 0.5; k <= 8; k += 0.5) { const p = [k, -k].map((n) => [x + ux * n, y + uy * n]).find((q) => along(...q) && !inside(...q)); if (p) { at = p; break; } }
    if (!out.some((c) => Math.hypot(c[0] - at[0], c[1] - at[1]) < 3.6 && Math.abs(Math.sin(c[2] - a)) < 0.5)) out.push([...at, a, w, own]); }
  return out;
}

export function buildStreets(scene, CITY, { pool, solid, post, clear, inBuilding, streetClear, blocked, near, nearWall, pathDist, trunk, bend, crossings, addCar }) {
  const { body, trim } = carParts();
  pool.kind('cordolo', wedge(), new THREE.MeshLambertMaterial({ color: 0xcfcabd, map: kerbstone() }));
  pool.kind('auto', body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.15 })); pool.kind('auto2', trim, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }));
  pool.kind('lampione', merge([[tube(0.15, 0.11, 0.7, 0, 0, 0), 0x32383b], [tube(0.07, 0.05, 5.3, 0, 0.7, 0), 0x3b4246], [rod([0, 5.95, 0], [0, 6.2, 1.1], 0.035), 0x3b4246], [box(0.24, 0.1, 0.62, 0, 6.2, 1.25), 0x2c3134], [box(0.18, 0.03, 0.5, 0, 6.14, 1.25), 0xf4ecd2]]), paint());
  pool.kind('paletto', merge([[tube(0.06, 0.055, 0.82, 0, 0, 0), 0x3a4144], [tube(0.065, 0.065, 0.07, 0, 0.64, 0), 0xe7e2d3], [new THREE.SphereGeometry(0.075, 8, 5).translate(0, 0.86, 0), 0x3a4144]]), paint());
  pool.kind('cestino', merge([[tube(0.2, 0.23, 0.72, 0, 0.1, 0, 12), 0x3f5c4c], [tube(0.25, 0.25, 0.05, 0, 0.82, 0, 12), 0x2d3b33], [tube(0.17, 0.17, 0.01, 0, 0.868, 0, 12), 0x151817], [tube(0.16, 0.16, 0.1, 0, 0, 0), 0x5c5f60]]), paint());
  pool.kind('panchina', merge([...[0, 1, 2].map((i) => [box(1.7, 0.045, 0.12, 0, 0.45, -0.15 + i * 0.15), 0x8a623f]), ...[0, 1].map((i) => [box(1.7, 0.12, 0.04, 0, 0.64 + i * 0.16, -0.28 - i * 0.03), 0x8a623f]), ...[-0.68, 0.68].flatMap((x) => [[box(0.06, 0.45, 0.06, x, 0.225, 0.14), 0x2f3335], [box(0.06, 0.86, 0.06, x, 0.43, -0.26), 0x2f3335], [box(0.06, 0.05, 0.44, x, 0.41, -0.04), 0x2f3335]])]), paint());
  pool.kind('fioriera', merge([[box(1.15, 0.5, 0.5, 0, 0.25, 0), 0xb7aea0], [box(1.2, 0.07, 0.55, 0, 0.5, 0), 0xc9c1b3], ...[-0.36, 0, 0.36].flatMap((x, i) => [[new THREE.IcosahedronGeometry(0.27, 1).scale(1, 0.85, 0.85).translate(x, 0.68, 0), [0x587b42, 0x66894a, 0x4f7040][i]], [new THREE.IcosahedronGeometry(0.06, 0).translate(x + 0.08, 0.86, 0.14), 0xd8636f], [new THREE.IcosahedronGeometry(0.05, 0).translate(x - 0.1, 0.82, 0.18), 0xf0d58a]])]), paint());
  pool.kind('rastrelliera', merge([-0.6, 0, 0.6].map((x) => [new THREE.TorusGeometry(0.34, 0.025, 6, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 1.2, 1).translate(x, 0.28, 0), 0x8f979b]).concat([-0.6, 0, 0.6].flatMap((x) => [-0.34, 0.34].map((z) => [tube(0.025, 0.025, 0.3, x, 0, z, 6), 0x8f979b])))), paint());
  const signal = texture(128, 128, (g) => { g.fillStyle = '#1f5fa8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(6, 6, 116, 116); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 20); g.lineTo(108, 104); g.lineTo(20, 104); g.fill(); g.fillStyle = '#15181b'; g.beginPath(); g.arc(66, 46, 6, 0, 7); g.fill(); g.strokeStyle = '#15181b'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(65, 55); g.lineTo(62, 74); g.lineTo(74, 94); g.moveTo(62, 74); g.lineTo(51, 94); g.moveTo(65, 58); g.lineTo(78, 70); g.moveTo(64, 58); g.lineTo(51, 69); g.stroke(); }, { repeat: false });
  pool.kind('palo', merge([[tube(0.03, 0.03, 2.75, 0, 0, 0, 6), 0x9ba0a3], [box(0.6, 0.6, 0.02, 0, 2.45, -0.04), 0x8b9093]]), paint()); pool.kind('pedonale', new THREE.PlaneGeometry(0.6, 0.6).translate(0, 2.45, 0.032), new THREE.MeshLambertMaterial({ map: signal }));

  const lamps = [], free = (x, y, r) => clear(x, y) && !nearWall(x, y, r) && !inBuilding(x, y) && !inBuilding(x + r, y) && !inBuilding(x - r, y) && !inBuilding(x, y + r) && !inBuilding(x, y - r);
  // fra due oggetti restano almeno 45 cm: Joker passa o gira attorno, senza incastrarsi
  const item = (name, x, y, ry, r, own) => { if (!free(x, y, r + 0.15) || near(x, y, r + 0.45) || trunk(x, y, r + 0.3) || [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some((o) => blocked(x + o[0], y + o[1])) || !streetClear(x, y, own)) return false; pool.put(name, x, 0, -y, ry); solid(x, y, r); return true; };
  // cordolo interrotto agli incroci, dove si attraversa e dove la pista corre sul bordo della strada
  const ramp = (list, x, y) => list.some((c) => Math.abs(c[0] - x) < 9 && Math.abs(c[1] - y) < 9 && Math.abs((x - c[0]) * Math.cos(c[2]) + (y - c[1]) * Math.sin(c[2])) < 2.4);
  CITY.roads.forEach((r, ri) => { const main = r.t === 'secondary' || r.t === 'tertiary'; if (!main && r.t !== 'residential' && r.t !== 'unclassified') return; let acc = 0;
    for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.1) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, ang = Math.atan2(uy, ux), at = (d, o) => [a[0] + ux * d - uy * o, a[1] + uy * d + ux * o];
      const n = Math.max(1, Math.round(l / 2)), sl = l / n, mid = at(l / 2, 0), cross = crossings.filter((c) => Math.hypot(c[0] - mid[0], c[1] - mid[1]) < l / 2 + 14);
      for (const sd of [1, -1]) for (let j = 0; j < n; j++) { const o = sd * (r.w / 2 + 0.22), [x, y] = at((j + 0.5) * sl, o); if (ramp(cross, x, y) || !streetClear(x, y, r, true) || inBuilding(x, y) || (pathDist(x, y) < 2.4 && [0, 0.5, 1].some((k) => [0.2, 0.77].some((o) => pathDist(...at((j + k) * sl, sd * (r.w / 2 + o))) < 0.9)))) continue;
        let k0 = 0, k1 = 1; const out = [0.05, 0.28, 0.5, 0.72, 0.95].filter((k) => !bend(...at((j + k) * sl, o), r, a)); if (out.length < 5) { if (out.length < 2 || out[out.length - 1] - out[0] > 0.24 * out.length) continue; k0 = out[0] < 0.1 ? 0 : out[0]; k1 = out[out.length - 1] > 0.9 ? 1 : out[out.length - 1]; } // all'interno di una curva il pezzo si ferma dove comincia l'altro tratto
        const [X, Y] = at((j + (k0 + k1) / 2) * sl, o); pool.put('cordolo', X, 0, -Y, ang + (sd > 0 ? 0 : Math.PI), (k1 - k0) * sl - 0.015, 1, 1, pick([0xffffff, 0xf3f1ea, 0xe6e3da], hash(ri + j, i + 2))); }
      if (main) for (let d = (30 - acc % 30) % 30; d < l; d += 30) for (const [sd, o] of [[1, 0.6], [-1, 0.6], [1, 1.2], [-1, 1.2]]) { const [x, y] = at(d, sd * (r.w / 2 + o)); if (inBuilding(x, y) || nearWall(x, y, 0.3) || !clear(x, y) || !streetClear(x, y, r, true) || trunk(x, y, 0.6)) continue; pool.put('lampione', x, 0, -y, ang + (sd > 0 ? 0 : Math.PI)); lamps.push([x, y]); post(x, y, 0.14); break; } // sul ciglio, fuori dal passaggio dei pedoni; mai sulla pista: se serve, dall'altro lato
      // stessi posti auto di prima, meno i pochi dentro un muro o una siepe: niente auto sopra la pista, le ciclabili o i passaggi pedonali
      for (let d = 9; d + 9 < l; d += 6.2) { const h = hash(ri * 131 + i, Math.round(d)); if (h > 0.38) continue; const [x, y] = at(d, (h > 0.19 ? 1 : -1) * (r.w / 2 - 1.05)); if (!clear(x, y) || inBuilding(x, y) || [0, 1.6, -1.6].some((k) => nearWall(x + ux * k, y + uy * k, 0.95))) continue;
        const ry = ang + (h > 0.19 ? Math.PI : 0), s = 0.96 + 0.08 * hash(ri, Math.round(d)); pool.put('auto', x, 0, -y, ry, s, s, s, pick(PAINT, hash(ri + i, Math.round(d) + 5))); pool.put('auto2', x, 0, -y, ry, s); addCar([x, y, ux, uy]); }
      // arredo sul lato interno del marciapiede, uno ogni 17 m
      for (let d = 8 + hash(ri, i) * 8; d < l - 5; d += 17) for (const sd of [1, -1]) { const h = hash(ri * 61 + i, Math.round(d) * 2 + sd); if (h > 0.55) continue; const name = h < 0.16 ? 'cestino' : h < 0.28 ? 'panchina' : h < 0.43 ? 'fioriera' : 'rastrelliera', [x, y] = [0, 1.8, -1.8].map((k) => at(d + k, sd * (r.w / 2 + 2.35))).find((q) => !trunk(...q, name === 'cestino' ? 0.55 : 1.2)) || [1e6, 1e6]; if (x > 1e5 || lamps.some((q) => Math.abs(q[0] - x) < 1.5 && Math.abs(q[1] - y) < 1.5)) continue; item(name, x, y, ang + (sd > 0 ? 0 : Math.PI), name === 'cestino' ? 0.25 : 0.6, r); }
      acc += l; } });
  for (const [x, y, a, w, own] of crossings) { const ux = Math.cos(a), uy = Math.sin(a);
    for (const s of [1, -1]) { for (const e of [1, -1]) { const X = x - uy * s * (w / 2 + 0.62) + ux * e * 2.15, Y = y + ux * s * (w / 2 + 0.62) + uy * e * 2.15; item('paletto', X, Y, 0, 0.12, own); }
      const X = x - uy * s * (w / 2 + 0.8) + ux * s * 2.9, Y = y + ux * s * (w / 2 + 0.8) + uy * s * 2.9; if (item('palo', X, Y, a + Math.PI / 2 * s, 0.1, own)) pool.put('pedonale', X, 0, -Y, a + Math.PI / 2 * s); } }
}

// Targhe con i nomi veri delle vie (OpenStreetMap), appese al primo muro vicino ai capi della strada.
// Le targhe stanno sopra portoni e tende (fino a 2,92 m) e sotto le mensole dei balconi (da 3,27 m), lontano dalle insegne e dai pluviali: così si leggono sempre
export function streetPlates(scene, CITY, { inBuilding, signs }) {
  const names = [], COLS = 8, W = 256, H = 64, P = [], V = [], done = new Map(); // nella texture solo i nomi che trovano un muro
  const hang = (n, x, y, dx, dy, half) => { if (done.get(n)?.some((q) => Math.hypot(q[0] - x, q[1] - y) < 40)) return; let d = 0; while (d < 9 && !inBuilding(x + dx * d, y + dy * d)) d += 0.6; if (d >= 9 || d < 1.2) return; d -= 0.6; while (!inBuilding(x + dx * d, y + dy * d)) d += 0.02; d -= 0.09; const e = [x + dx * d, y + dy * d];
    const tx = dy, ty = -dx; for (const s of [-half, half]) if (!inBuilding(e[0] + tx * s + dx * 0.4, e[1] + ty * s + dy * 0.4) || inBuilding(e[0] + tx * s - dx * 0.05, e[1] + ty * s - dy * 0.05)) return; // serve un muro piano
    if (signs.some((q) => Math.hypot(q.x - e[0], q.y - e[1]) < q.w / 2 + 0.75)) return;
    const l = done.get(n) || done.set(n, []).get(n); if (l.some((q) => Math.hypot(q[0] - e[0], q[1] - e[1]) < 45)) return; l.push(e); let i = names.indexOf(n); if (i < 0) i = names.push(n) - 1; const u = i % COLS, v = Math.floor(i / COLS); // in caselle, dall'alto
    const X = [[-0.6, 2.93, u, v + 1], [0.6, 2.93, u + 1, v + 1], [0.6, 3.23, u + 1, v], [-0.6, 3.23, u, v]]; for (const j of [0, 1, 2, 0, 2, 3]) { const q = X[j]; P.push(e[0] + tx * q[0], q[1], -(e[1] + ty * q[0])); V.push(q[2], q[3]); } };
  // prima dove ci sono 1,8 m di muro; alle vie rimaste senza targa ne bastano 1,3
  for (const half of [0.92, 0.62]) { const named = new Set(done.keys()); for (const r of CITY.roads) if (r.n && r.t !== 'service' && !named.has(r.n)) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 8) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; for (let d = 4; d < l - 2; d += 4) { hang(r.n, a[0] + ux * d, a[1] + uy * d, -uy, ux, half); hang(r.n, a[0] + ux * d, a[1] + uy * d, uy, -ux, half); } } }
  const rows = Math.max(1, Math.ceil(names.length / COLS)); for (let k = 0; k < V.length; k += 2) { V[k] /= COLS; V[k + 1] = 1 - V[k + 1] / rows; }
  const map = texture(COLS * W, rows * H, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; names.forEach((n, i) => { const x = (i % COLS) * W, y = Math.floor(i / COLS) * H; g.fillStyle = '#eeeae0'; g.fillRect(x + 2, y + 2, W - 4, H - 4); g.strokeStyle = '#5b6064'; g.lineWidth = 3; g.strokeRect(x + 7, y + 7, W - 14, H - 14); g.fillStyle = '#24292d'; g.font = '600 27px Georgia,serif'; const f = Math.max(11, Math.min(27, Math.floor(27 * (W - 30) / g.measureText(n.toUpperCase()).width))); if (f < 27) g.font = `600 ${f}px Georgia,serif`; g.fillText(n.toUpperCase(), x + W / 2, y + H / 2 + 1); }); }, { repeat: false });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map })));
  return P.length / 18;
}
