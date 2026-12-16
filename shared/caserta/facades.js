// Facciate di Caserta: intonaci, persiane, portoni e vetrine disegnati; balconi, portali, tende e cornicioni in volume.
// La pianta degli edifici viene da OpenStreetMap. Colori, aperture e negozi senza nome sono una ricostruzione indicativa.
import * as THREE from '../three.module.min.js';
import { hash, pick, texture, merge, box, rod, paint } from './kit.js?v=14';
import { shopKinds, shopfront } from './botteghe.js?v=14';

const GROUND_H = 3.3, FLOOR_H = 3.1, BAY = 3.2;
// campate di una parete lunga len: nessuna sulle costruzioni piccole e sul santuario. Nelle pari ci sono vetrine e finestre, nelle dispari portoni e serrande
export const bays = (b, len) => (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) < 60 || b.kind === 'chiesa' || len < 1.9 ? 0 : Math.max(1, Math.round(len / BAY));
const WALL = [0xecd39a, 0xe6c388, 0xe0b08d, 0xeee2cc, 0xdcbba6, 0xe6b976, 0xd9cdb8, 0xeedba9, 0xd2b794, 0xebe6d8], ROOF = [0xa5644a, 0x9a8f85, 0xb07a5c, 0x8f8a84];
const CLOTH = [0x9b3b32, 0x2f5f49, 0x33527a, 0xd8ccb0, 0xb98432, 0x6d3a3f];
// portoni e vetrine per campata doppia: [metà sinistra, metà destra]
const GROUNDS = [['shop', 'door'], ['shop', 'shutter'], ['window', 'window'], ['shop', 'door'], ['window', 'door']];
const SHOP = [['#7d342c', '#f0e7d4'], ['#2b5a45', '#ece7d8'], null, ['#2c4869', '#e9e6dc'], null];
const DOORS = [['#57402f', '#6b5140'], null, null, ['#34503f', '#446552'], ['#4a3a30', '#5e4a3d']];
const FLOORS = [{ shutter: '#566b50', balcony: true }, { shutter: '#70543a' }, { shutter: null, balcony: true, wide: true }, { shutter: '#566b50' }, { shutter: '#7e858a', balcony: true }];

function plaster(g, w, h, seed) { // macchie larghe, colature e grana: su base bianca, il colore arriva dai vertici
  g.fillStyle = '#fbfaf7'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { const x = hash(i, seed) * w, y = hash(i, seed + 1) * h, r = 18 + hash(i, seed + 2) * 70, q = g.createRadialGradient(x, y, 0, x, y, r), c = hash(i, seed + 3) < 0.6 ? '95,80,60' : '255,255,255'; q.addColorStop(0, `rgba(${c},.09)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 1500; i++) { g.fillStyle = hash(i, seed + 5) < 0.5 ? 'rgba(70,55,40,.07)' : 'rgba(255,255,255,.3)'; g.fillRect(hash(i, seed + 6) * w, hash(i, seed + 7) * h, 1.5, 1.5); }
}
function glass(g, x, y, w, h, seed) { // cielo riflesso in alto, stanza scura in basso
  const q = g.createLinearGradient(x, y, x + w * 0.3, y + h); q.addColorStop(0, '#8ea6b3'); q.addColorStop(0.35, '#566b78'); q.addColorStop(1, '#25323b'); g.fillStyle = q; g.fillRect(x, y, w, h);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = 'rgba(220,235,240,.13)'; const o = x + w * (0.1 + 0.5 * hash(seed, 3)); g.beginPath(); g.moveTo(o, y); g.lineTo(o + w * 0.25, y); g.lineTo(o - w * 0.2, y + h); g.lineTo(o - w * 0.45, y + h); g.fill(); g.restore();
}
function slats(g, x, y, w, h, color, step = 5) {
  g.fillStyle = color; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.3)'; for (let k = y + 6; k < y + h - 4; k += step) g.fillRect(x + 3, k, w - 6, 1.8);
  g.fillStyle = 'rgba(255,255,255,.16)'; for (let k = y + 8; k < y + h - 4; k += step) g.fillRect(x + 3, k, w - 6, 1); g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1.5; g.strokeRect(x + 0.7, y + 0.7, w - 1.4, h - 1.4);
}
// una campata di piano superiore in un riquadro di 256 unità (3,2 × 3,1 m)
function bay(g, st, v) {
  const w = st.wide ? 132 : 74, x = 128 - w / 2, y = st.balcony ? 62 : 74, h = st.balcony ? 160 : 104;
  g.fillStyle = 'rgba(40,30,20,.2)'; g.fillRect(x - 9, y - 4, w + 20, h + 8);
  g.fillStyle = '#e9e4d8'; g.fillRect(x - 9, y - 11, w + 18, h + 13); g.fillStyle = '#f7f3ea'; g.fillRect(x - 14, y - 17, w + 28, 7); g.fillStyle = 'rgba(30,22,15,.3)'; g.fillRect(x - 12, y - 10, w + 24, 3);
  const n = st.wide ? 3 : 2; g.fillStyle = '#ddd6c8'; g.fillRect(x, y, w, h);
  for (let k = 0; k < n; k++) { const px = x + 4 + k * (w - 4) / n, pw = (w - 4) / n - 4; glass(g, px, y + 4, pw, h - 8, v * 9 + k);
    if (v % 3 !== 1) { g.fillStyle = 'rgba(238,232,218,.5)'; g.fillRect(k % 2 ? px + pw * 0.55 : px, y + 4, pw * 0.45, h - 8); }
    if (st.balcony) { g.fillStyle = '#ddd6c8'; g.fillRect(px, y + h * 0.66, pw, 4); } }
  g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(x, y, w, 6);
  if (st.shutter) { const closed = v === 2, sw = closed ? w / 2 - 1 : 35;
    slats(g, closed ? x : x - sw - 5, y - 2, sw, h + 2, st.shutter); slats(g, closed ? x + w / 2 + 1 : x + w + 5, y - 2, sw, h + 2, st.shutter); }
  else if (v % 2) slats(g, x, y, w, h * (0.25 + 0.2 * v), '#c9c4b6', 7); // avvolgibile a mezza altezza
  if (st.balcony) { const bx = x - 40, bw = w + 80; g.fillStyle = '#c9c3b4'; g.fillRect(bx, 224, bw, 10); g.fillStyle = 'rgba(30,22,15,.28)'; g.fillRect(bx + 3, 234, bw - 6, 12); }
  else { g.fillStyle = '#ebe5d8'; g.fillRect(x - 13, y + h, w + 26, 8); g.fillStyle = 'rgba(50,38,25,.22)'; g.fillRect(x - 10, y + h + 8, w + 20, 5);
    const q = g.createLinearGradient(0, y + h + 10, 0, 256); q.addColorStop(0, 'rgba(80,66,50,.16)'); q.addColorStop(1, 'rgba(80,66,50,0)'); g.fillStyle = q; g.fillRect(x - 8, y + h + 10, 9, 70); g.fillRect(x + w, y + h + 10, 9, 70); }
}
function shop(g, i) {
  const [c, frame] = SHOP[i]; g.fillStyle = c; g.fillRect(14, 30, 228, 34); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(14, 30, 228, 3); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(14, 64, 228, 5);
  g.fillStyle = frame; g.fillRect(18, 69, 220, 170); glass(g, 25, 75, 132, 138, i); glass(g, 167, 75, 64, 160, i + 4);
  // merce in vetrina, senza marchi: libri e scatole, pane e frutta, abiti
  const tone = (k) => pick(['#c98a4b', '#b8574b', '#7b9a78', '#d9c487', '#6f8aa3', '#e4ddcc'], hash(k, i + 5)); g.globalAlpha = 0.8;
  if (i === 3) for (let k = 0; k < 3; k++) { const x = 50 + k * 40; g.fillStyle = tone(k + 2); g.beginPath(); g.moveTo(x - 13, 112); g.lineTo(x + 13, 112); g.lineTo(x + 9, 142); g.lineTo(x + 16, 186); g.lineTo(x - 16, 186); g.lineTo(x - 9, 142); g.fill(); g.fillStyle = '#d8cdb8'; g.fillRect(x - 3, 98, 6, 14); g.fillStyle = '#8b8576'; g.fillRect(x - 1.5, 186, 3, 26); }
  else for (let s = 0; s < 2; s++) { const y = 158 + s * 54; g.fillStyle = '#cdb88e'; g.fillRect(25, y, 132, 3);
    if (i === 1) for (let k = 0; k < 4; k++) { g.fillStyle = '#8f6a43'; g.fillRect(29 + k * 32, y - 9, 27, 9); g.fillStyle = s ? tone(k + 3) : '#c9914f'; for (let n = 0; n < 4; n++) { g.beginPath(); g.ellipse(33 + k * 32 + n * 6.3, y - 11, 4.4, s ? 4.4 : 3, 0, 0, 7); g.fill(); } }
    else for (let k = 0; k < 9; k++) { const h = 12 + hash(k + s * 9, i) * 24; g.fillStyle = tone(k + s * 9); g.fillRect(29 + k * 14, y - h, 6 + hash(k, s) * 7, h); } }
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(25, 75, 206, 6); g.fillStyle = c; g.fillRect(25, 215, 132, 18); g.fillStyle = '#b9ae96'; g.fillRect(219, 150, 4, 34);
}
function door(g, i) {
  const [c, light] = DOORS[i], arch = (r, top) => { g.beginPath(); g.moveTo(128 - r, 256); g.lineTo(128 - r, top); g.arc(128, top, r, Math.PI, 0); g.lineTo(128 + r, 256); g.closePath(); };
  arch(68, 100); g.fillStyle = '#d5cbb7'; g.fill(); g.strokeStyle = 'rgba(70,55,38,.4)'; g.lineWidth = 1.5; for (let y = 108; y < 256; y += 24) { g.beginPath(); g.moveTo(60, y); g.lineTo(76, y); g.moveTo(180, y); g.lineTo(196, y); g.stroke(); }
  g.save(); arch(52, 102); g.fillStyle = c; g.fill(); g.clip(); glass(g, 70, 46, 116, 52, i); g.strokeStyle = '#2b2b2b'; g.lineWidth = 3; for (let k = 0; k <= 6; k++) { const a = Math.PI * (1 + k / 6); g.beginPath(); g.moveTo(128, 100); g.lineTo(128 + Math.cos(a) * 56, 100 + Math.sin(a) * 56); g.stroke(); }
  g.fillStyle = c; g.fillRect(70, 98, 116, 8); for (const x of [82, 134]) for (const [y, h] of [[114, 58], [182, 56]]) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y, 40, h); g.fillStyle = light; g.fillRect(x + 3, y + 3, 37, h - 3); g.fillStyle = c; g.fillRect(x + 7, y + 7, 29, h - 11); }
  g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(126.5, 106, 3, 150); g.fillStyle = '#c9a650'; for (const x of [119, 137]) { g.beginPath(); g.arc(x, 180, 3.2, 0, 7); g.fill(); } const q = g.createLinearGradient(0, 52, 0, 130); q.addColorStop(0, 'rgba(0,0,0,.4)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(70, 50, 116, 80); g.restore();
  g.fillStyle = '#8d8a82'; g.fillRect(205, 138, 17, 27); g.fillStyle = '#34383a'; for (let k = 0; k < 4; k++) g.fillRect(208, 143 + k * 5, 11, 2); // citofono
}
function window0(g, i) { g.fillStyle = '#e6dfd0'; g.fillRect(74, 62, 108, 124); glass(g, 82, 70, 92, 108, i); g.fillStyle = '#e6dfd0'; g.fillRect(126, 70, 4, 108); g.fillStyle = '#f2ecdf'; g.fillRect(68, 186, 120, 8); g.fillStyle = '#2e3032'; for (let x = 82; x <= 174; x += 11.5) g.fillRect(x - 1.5, 64, 3, 122); for (const y of [84, 124, 166]) g.fillRect(80, y, 96, 3); }
function shutter(g) { g.fillStyle = '#6d7175'; g.fillRect(24, 56, 208, 200); const q = g.createLinearGradient(0, 62, 0, 256); q.addColorStop(0, '#7f858a'); q.addColorStop(1, '#a0a5a8'); g.fillStyle = q; g.fillRect(31, 62, 194, 194); for (let y = 64; y < 256; y += 8) { g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(31, y, 194, 2); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(31, y + 2, 194, 1.5); } g.fillStyle = '#44484b'; g.fillRect(112, 240, 32, 7); }

// Ogni edificio: pareti rivolte fuori (una sola faccia), tetto, e i volumi sulle facciate che danno sulla strada.
export function buildFacades(scene, CITY, { addMesh, pool, inBuilding, nearRoad, nearWall, pathDist, signs, small }) {
  const K = small ? 1 : 2, opts = { anisotropy: small ? 4 : 8 };
  const floors = FLOORS.map((st, i) => texture(512 * K, 512 * K, (g) => { g.scale(K, K); plaster(g, 512, 512, i * 11); for (let v = 0; v < 4; v++) { g.save(); g.translate((v % 2) * 256, v > 1 ? 256 : 0); bay(g, st, v); g.restore(); } }, opts));
  const grounds = GROUNDS.map((pair, i) => texture(512 * K, 256 * K, (g) => { g.scale(K, K); plaster(g, 512, 256, 70 + i * 13); g.strokeStyle = 'rgba(80,66,48,.2)'; g.lineWidth = 2; for (let y = 40; y < 225; y += 37) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    g.fillStyle = '#b5afa2'; g.fillRect(0, 222, 512, 34); g.fillStyle = 'rgba(40,32,24,.28)'; g.fillRect(0, 246, 512, 10); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, 221, 512, 2);
    pair.forEach((k, s) => { g.save(); g.translate(s * 256, 0); if (k === 'shop') shop(g, i); else if (k === 'door') door(g, i); else if (k === 'shutter') shutter(g); else window0(g, i); g.restore(); }); }, opts));
  const plain = texture(256 * K, 256 * K, (g) => { g.scale(K, K); plaster(g, 256, 256, 300); }, opts);
  const maps = [...floors, ...grounds, plain], out = maps.map(() => ({ P: [], C: [], V: [] })), roof = { P: [], C: [] }, NF = floors.length, PLAIN = maps.length - 1;

  const bars = texture(128, 64, (g) => { g.fillStyle = '#26282a'; g.fillRect(0, 0, 128, 5); g.fillRect(0, 56, 128, 4); for (let x = 4; x < 128; x += 10.6) { g.fillRect(x, 0, 3, 64); } for (let x = 9; x < 128; x += 21.2) { g.beginPath(); g.arc(x + 0.5, 32, 4, 0, 7); g.fill(); } }, { repeat: false, anisotropy: 8 });
  const rail = new THREE.BufferGeometry(); { const P = [], U = [], N = [], q = (a, b) => { const nx = b[1] - a[1], nz = a[0] - b[0], l = Math.hypot(nx, nz); for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [b, 1, 1], [a, 0, 0], [b, 1, 1], [a, 0, 1]]) { P.push(p[0], 0.08 + v * 0.95, p[1]); U.push(u, v); N.push(-nx / l, 0, -nz / l); } };
    q([-0.5, 0.82], [0.5, 0.82]); q([-0.5, 0], [-0.5, 0.82]); q([0.5, 0.82], [0.5, 0]); rail.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); rail.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); rail.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); }
  pool.kind('balcone', merge([[box(1, 0.13, 0.9, 0, 0, 0.45), 0xd8d1c1], [box(0.94, 0.07, 0.8, 0, -0.1, 0.4), 0xb9b1a0], [box(0.06, 0.28, 0.6, -0.36, -0.24, 0.3), 0xc2baa9], [box(0.06, 0.28, 0.6, 0.36, -0.24, 0.3), 0xc2baa9]]), paint());
  pool.kind('ringhiera', rail, new THREE.MeshLambertMaterial({ map: bars, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), 2);
  pool.kind('cornice', merge([[box(1, 0.12, 0.42, 0, -0.06, 0.2), 0xffffff], [box(1, 0.14, 0.28, 0, -0.19, 0.14), 0xe2dccf], [box(1, 0.1, 0.14, 0, -0.31, 0.07), 0xcfc8b8]]), paint());
  pool.kind('fascia', merge([[box(1, 0.09, 0.14, 0, 0, 0.07), 0xf1ebde], [box(1, 0.07, 0.08, 0, -0.08, 0.04), 0xcfc7b7]]), paint());
  pool.kind('zoccolo', merge([[box(1, 0.42, 0.06, 0, 0.21, 0.03), 0xa39d91], [box(1, 0.04, 0.085, 0, 0.44, 0.0425), 0xbdb7aa]]), paint());
  const ring = new THREE.Shape(); ring.moveTo(-0.85, 0); ring.lineTo(-0.85, 1.95); ring.absarc(0, 1.95, 0.85, Math.PI, 0, true); ring.lineTo(0.85, 0); ring.lineTo(0.66, 0); ring.lineTo(0.66, 1.93); ring.absarc(0, 1.93, 0.66, 0, Math.PI, false); ring.lineTo(-0.66, 0);
  pool.kind('portale', merge([[new THREE.ExtrudeGeometry(ring, { depth: 0.16, bevelEnabled: false, curveSegments: 8 }), 0xcfc4ae], [box(0.24, 0.36, 0.24, 0, 2.74, 0.12), 0xdbd1bd], [box(1.9, 0.1, 0.42, 0, 0.05, 0.2), 0xaaa497], [box(0.24, 0.5, 0.22, -0.76, 0.25, 0.11), 0xb9b09e], [box(0.24, 0.5, 0.22, 0.76, 0.25, 0.11), 0xb9b09e]]), paint());
  // tenda inclinata con mantovana, visibile anche da sotto; le righe chiare sono spicchi di un altro colore
  const cloth = []; for (let k = 0; k < 8; k++) { const x0 = -1.4 + k * 0.35, x1 = x0 + 0.35, g = new THREE.BufferGeometry(), P = []; for (const [a, b] of [[[2.92, 0.04], [2.5, 1.05]], [[2.5, 1.05], [2.3, 1.05]]]) P.push(x0, a[0], a[1], x0, b[0], b[1], x1, b[0], b[1], x0, a[0], a[1], x1, b[0], b[1], x1, a[0], a[1]); for (let i = P.length - 3; i >= 0; i -= 3) P.push(P[i], P[i + 1], P[i + 2]); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); cloth.push([g, k % 2 ? 0xffffff : 0xd9d3c6]); }
  for (const x of [-1.36, 1.36]) cloth.push([rod([x, 2.4, 0.04], [x, 2.5, 1.04], 0.018, 5), 0x85898c]); // bracci
  pool.kind('tenda', merge(cloth), paint());
  pool.kind('lanterna', merge([[box(0.05, 0.05, 0.36, 0, 2.62, 0.18), 0x2b2d2f], [box(0.18, 0.26, 0.18, 0, 2.45, 0.36), 0xf3e2b0], [box(0.24, 0.05, 0.24, 0, 2.6, 0.36), 0x2b2d2f], [box(0.2, 0.04, 0.2, 0, 2.31, 0.36), 0x2b2d2f]]), paint());
  pool.kind('pluviale', merge([[rod([0, 0, 0.09], [0, 1, 0.09], 0.05, 6), 0x8d7a68]]), paint());
  pool.kind('clima', merge([[box(0.78, 0.54, 0.28, 0, 0, 0.2), 0xe6e4dd], [new THREE.CylinderGeometry(0.2, 0.2, 0.02, 12).rotateX(Math.PI / 2).translate(-0.12, 0, 0.35), 0x6f7375]]), paint());
  pool.kind('vaso', merge([[new THREE.CylinderGeometry(0.15, 0.1, 0.22, 8).translate(0, 0.11, 0), 0xb26a45], [new THREE.IcosahedronGeometry(0.22, 0).scale(1, 0.85, 1).translate(0, 0.36, 0), 0x5d8347], [new THREE.IcosahedronGeometry(0.08, 0).translate(0.1, 0.5, 0.08), 0xc9525a], [new THREE.IcosahedronGeometry(0.07, 0).translate(-0.1, 0.46, 0.1), 0xd9697a]]), paint());

  shopKinds(pool);

  // santuario: portone pieno e finestre alte, forma indicativa
  const leaf = new THREE.Shape(); leaf.moveTo(-0.66, 0); leaf.lineTo(0.66, 0); leaf.lineTo(0.66, 1.93); leaf.absarc(0, 1.93, 0.66, 0, Math.PI, false);
  const arch = new THREE.ShapeGeometry(leaf, 8).translate(0, 0, 0.03); arch.computeVertexNormals();
  pool.kind('portone', merge([[arch, 0x5a412e], [box(0.03, 2.5, 0.03, 0, 1.25, 0.04), 0x2c2018], ...[-0.34, 0.34].flatMap((x) => [0.65, 1.55].map((y) => [box(0.46, 0.72, 0.03, x, y, 0.04), 0x6b4f39]))]), paint());
  pool.kind('finestrone', merge([[arch.clone(), 0x3b4d5a], [box(0.03, 2.5, 0.03, 0, 1.25, 0.04), 0xd9d1bf], [box(1.3, 0.03, 0.03, 0, 1.1, 0.04), 0xd9d1bf]]), paint());
  const wall = (o, a, c, y0, y1, u, v, k, shade) => { const X = [[a, y0, 0, 0], [c, y0, u, 0], [c, y1, u, v], [a, y1, 0, v]]; for (const i of [0, 1, 2, 0, 2, 3]) { const [q, y, s, t] = X[i], f = y === y0 ? shade : 1; o.P.push(q[0], y, -q[1]); o.C.push(k.r * f, k.g * f, k.b * f); o.V.push(s, t); } };
  let fronts = 0;
  CITY.bld.forEach((b, bi) => {
    // giro antiorario: la destra del verso di marcia è l'esterno
    let area = 0; b.p.forEach((q, i) => { const r = b.p[(i + 1) % b.p.length]; area += q[0] * r[1] - r[0] * q[1]; });
    const p = area > 0 ? b.p : b.p.slice().reverse(), h = b.height, sz = (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]), hg = Math.min(GROUND_H, h), church = b.kind === 'chiesa', station = b.kind === 'stazione';
    const wc = new THREE.Color(pick(WALL, hash(bi, 1))).multiplyScalar(0.9 + 0.1 * hash(bi, 3)); if (station) wc.set(0xe2c79a); if (church) wc.set(0xe9dfca); const gc = wc.clone().multiplyScalar(0.9);
    const fi = station ? 3 : Math.floor(hash(bi, 13) * NF), gi = station ? 4 : sz > 500 ? pick([0, 3, 4], hash(bi, 17)) : Math.floor(hash(bi, 17) * GROUNDS.length), st = FLOORS[fi];
    const levels = h - hg < 1.5 ? 0 : Math.round((h - hg) / FLOOR_H), lh = levels && (h - hg) / levels, named = signs.filter((q) => q.b === b);
    for (let i = 0; i < p.length; i++) {
      const a = p[i], c = p[(i + 1) % p.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]); if (len < 0.05) continue;
      const m = bays(b, len), ux = (c[0] - a[0]) / len, uy = (c[1] - a[1]) / len, nx = uy, ny = -ux, ry = Math.atan2(uy, ux);
      wall(out[m ? NF + gi : PLAIN], a, c, 0, hg, m ? m / 2 : len / BAY, 1, gc, 0.76); if (h > hg) wall(out[m && levels ? fi : PLAIN], a, c, hg, h, m && levels ? m / 2 : len / BAY, levels ? levels / 2 : (h - hg) / BAY, wc, 0.97);
      const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2; if (len < 1.9 || inBuilding(mx + nx * 1.6, my + ny * 1.6) || !nearRoad(mx + nx * 3, my + ny * 3, church ? 45 : 17)) continue;
      fronts++;
      const put = (name, s, y, d, sx = 1, sy = 1, zz = 1, color) => pool.put(name, a[0] + ux * s + nx * d, y, -(a[1] + uy * s + ny * d), ry, sx, sy, zz, color), tint = wc.clone().lerp(new THREE.Color(0xffffff), 0.45).getHex();
      if (h > 4.5) put('cornice', len / 2, h + 0.02, 0, len + 0.3, 1, 1, tint); if (h > hg + 1) put('fascia', len / 2, hg, 0, len, 1, 1, tint);
      if (church) { const n = Math.max(1, Math.round(len / 7)), front = len < 30; put('zoccolo', len / 2, 0, 0, len); for (let k = 0; k < n; k++) { const s = (k + 0.5) * len / n, mid = front && k === (n >> 1); if (mid) { put('portale', s, 0, 0, 1.7, 1.6, 1.3); put('portone', s, 0, 0, 1.7, 1.6, 1); } put('finestrone', s, mid ? 6.6 : 4.6, 0, 1.1, 1.15, 1); put('portale', s, mid ? 6.6 : 4.6, 0, 1.1, 1.15, 0.7); } continue; }
      if (!m) { put('zoccolo', len / 2, 0, 0, len); continue; }
      const bw = len / m, gk = bw / BAY; if (len > 7 && h > 5) put('pluviale', 0.1, 0, 0, 1, h - 0.3, 1); // nella striscia di muro fra lo spigolo e la vetrina
      for (let k = 0; k < m; k++) { const s = (k + 0.5) * bw, kind = GROUNDS[gi][k % 2], r = hash(bi * 31 + i, k + 40), own = b.shops?.find((q) => Math.hypot(a[0] + ux * s - q.at[0], a[1] + uy * s - q.at[1]) < 1.2);
        if (own) shopfront(own, put, s, len);
        else if ([0.2, 0.9].some((o) => nearWall(a[0] + ux * s + nx * o, a[1] + uy * s + ny * o, 0.4))) { /* un muro davanti copre il piano terra: portali, vasi e tende lo bucherebbero */ }
        else if (kind === 'door') { put('portale', s, 0, 0, gk, 1, 1); if (r < 0.35) put('lanterna', s + 1.15 * gk, 0, 0); if (r > 0.72) for (const at of [s - 1.12 * gk, s + 1.12 * gk]) if (pathDist(a[0] + ux * at + nx * 0.26, a[1] + uy * at + ny * 0.26) > 1.1) put('vaso', at, 0, 0.26); } // i vasi mai sulla pista
        else if (kind === 'window' || kind === 'shutter') { if (kind === 'window') put('zoccolo', s, 0, 0, bw); else { put('zoccolo', s - bw * 0.455, 0, 0, bw * 0.09); put('zoccolo', s + bw * 0.455, 0, 0, bw * 0.09); } }
        else if (r < 0.5 && !b.sign?.(a[0] + ux * s, a[1] + uy * s) && !named.some((q) => Math.hypot(a[0] + ux * s - q.x, a[1] + uy * s - q.y) < 3)) { const cc = pick(CLOTH, hash(bi, 23)); put('tenda', s, 0, 0, gk * 0.88, 1, 1, cc); }
        for (let f = 0; f < levels; f++) { const y = hg + f * lh, rr = hash(bi * 17 + i, k * 9 + f);
          if (st.balcony && !station) { const w = ((st.wide ? 132 : 74) + 80) / 256 * bw; put('balcone', s, y + 0.35, 0, w, 1, 1); put('ringhiera', s, y + 0.38, 0, w, 1, 1); if (rr < 0.28) { put('vaso', s - w * 0.33, y + 0.42, 0.62, 0.9); if (rr < 0.12) put('vaso', s + w * 0.3, y + 0.42, 0.6, 0.8); } }
          else if (rr > 0.9) put('clima', s + bw * 0.36, y + 0.55, 0); } }
    }
    const rc = new THREE.Color(pick(ROOF, hash(bi, 5)));
    for (const f of THREE.ShapeUtils.triangulateShape(p.map((q) => new THREE.Vector2(q[0], q[1])), [])) { const [A, B, D] = f.map((i) => p[i]), ccw = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]) > 0; for (const q of ccw ? [A, B, D] : [A, D, B]) { roof.P.push(q[0], h, -q[1]); roof.C.push(rc.r, rc.g, rc.b); } }
  });
  out.forEach((o, i) => o.P.length && addMesh(o.P, o.C, o.V, new THREE.MeshLambertMaterial({ vertexColors: true, map: maps[i] }), true));
  addMesh(roof.P, roof.C, null, paint());
  return { fronts };
}
