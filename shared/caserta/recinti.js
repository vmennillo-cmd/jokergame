// Prati, siepi, muri e recinzioni di CITY.green e CITY.walls. La mappa dà la linea e il tipo: altezza, spessore e materiale sono indicativi.
// Sono scena: non fermano Joker. Chi sceglie un posto per un oggetto può evitarli con city.nearWall.
import * as THREE from '../three.module.min.js';
import { hash, texture, merge, box, paint } from './kit.js?v=14';

// m = muro del Macrico, w = muro, h = siepe, f = recinzione: altezza e mezzo spessore in metri
export const FENCE = { m: [3.2, 0.22], w: [2.2, 0.14], h: [1.2, 0.34], f: [1.5, 0.04] };
const TILE = 128; // le siepi sono divise in riquadri: fuori campo non costano nulla

// facce piane raccolte in una geometria sola; i vertici sono [est, nord, quota, u, v] in senso antiorario visti da fuori
function sheet() {
  const P = [], N = [], V = [], C = [], I = [], k = new THREE.Color();
  return {
    quad(list, color = 0xffffff) {
      const [a, b, , d] = list, n = P.length / 3, A = [b[0] - a[0], b[2] - a[2], a[1] - b[1]], D = [d[0] - a[0], d[2] - a[2], a[1] - d[1]], m = [A[1] * D[2] - A[2] * D[1], A[2] * D[0] - A[0] * D[2], A[0] * D[1] - A[1] * D[0]], l = Math.hypot(...m) || 1; k.set(color);
      for (const q of list) { P.push(q[0], q[2], -q[1]); N.push(m[0] / l, m[1] / l, m[2] / l); V.push(q[3], q[4]); C.push(k.r, k.g, k.b); } I.push(n, n + 1, n + 2, n, n + 2, n + 3);
    },
    add(scene, mat, name) {
      const g = new THREE.BufferGeometry(); for (const [key, list, size] of [['position', P, 3], ['normal', N, 3], ['uv', V, 2], ['color', C, 3]]) g.setAttribute(key, new THREE.Float32BufferAttribute(list, size)); g.setIndex(I);
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = name; scene.add(m); return m;
    },
  };
}
// la linea spostata di e metri a sinistra e a destra, con gli angoli raccordati; s = metri percorsi
function rails(line, e) {
  const p = line.filter((a, i) => !i || Math.hypot(a[0] - line[i - 1][0], a[1] - line[i - 1][1]) > 0.05), n = p.length; if (n < 2) return null;
  const closed = n > 3 && Math.hypot(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]) < 0.05, dir = (i) => { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); return [(p[i + 1][0] - p[i][0]) / l, (p[i + 1][1] - p[i][1]) / l]; };
  let s = 0; const pts = p.map((a, i) => {
    const d = i < n - 1 ? dir(i) : closed ? dir(0) : dir(n - 2), c = i ? dir(i - 1) : closed ? dir(n - 2) : d; if (i) s += Math.hypot(a[0] - p[i - 1][0], a[1] - p[i - 1][1]);
    let x = -(c[1] + d[1]), y = c[0] + d[0]; const l = Math.hypot(x, y); if (l < 0.4) { x = -d[1]; y = d[0]; } else { const t = l * Math.max(0.5, (-x * d[1] + y * d[0]) / l); x /= t; y /= t; }
    return { s, l: [a[0] + x * e, a[1] + y * e], r: [a[0] - x * e, a[1] - y * e] };
  });
  return { closed, pts };
}
// dove una via o la pista attraversa il muro resta un varco: la mappa disegna le due linee una sull'altra
function openings(line, ways) {
  const at = [0], cuts = [], X = line.map((q) => q[0]), Y = line.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]));
  for (const { p, half, box: w } of ways) if (w[0] <= x1 && w[2] >= x0 && w[1] <= y1 && w[3] >= y0) for (let j = 0; j + 1 < p.length; j++) { const c = p[j], d = p[j + 1], sx = d[0] - c[0], sy = d[1] - c[1]; if (Math.max(c[0], d[0]) < x0 || Math.min(c[0], d[0]) > x1 || Math.max(c[1], d[1]) < y0 || Math.min(c[1], d[1]) > y1) continue;
    for (let i = 0; i + 1 < line.length; i++) { const rx = X[i + 1] - X[i], ry = Y[i + 1] - Y[i], k = rx * sy - ry * sx; if (Math.abs(k) < 1e-6) continue; const t = ((c[0] - X[i]) * sy - (c[1] - Y[i]) * sx) / k, u = ((c[0] - X[i]) * ry - (c[1] - Y[i]) * rx) / k; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const s = at[i] + t * (at[i + 1] - at[i]), h = Math.min(9, half * Math.hypot(rx, ry) * Math.hypot(sx, sy) / Math.abs(k)); cuts.push([s - h, s + h]); } }
  if (!cuts.length) return [line]; cuts.sort((a, b) => a[0] - b[0]); cuts.push([at[at.length - 1], 0]);
  const point = (s) => { let i = 1; while (i < line.length - 1 && at[i] < s) i++; const t = (s - at[i - 1]) / (at[i] - at[i - 1] || 1); return [X[i - 1] + (X[i] - X[i - 1]) * t, Y[i - 1] + (Y[i] - Y[i - 1]) * t]; }, out = [];
  let from = 0; for (const [a, b] of cuts) { if (a - from > 0.6) out.push([point(from), ...line.filter((_, i) => at[i] > from + 0.01 && at[i] < a - 0.01), point(a)]); from = Math.max(from, b); } return out;
}
// le due facce lunghe fra quota y0 e y1, con la texture da v0 a v1 e una ripetizione ogni w metri
function sides(out, a, b, y0, y1, v0, v1, w, color) {
  const ua = a.s / w, ub = b.s / w; out.quad([[...b.l, y0, -ub, v0], [...a.l, y0, -ua, v0], [...a.l, y1, -ua, v1], [...b.l, y1, -ub, v1]], color); out.quad([[...a.r, y0, ua, v0], [...b.r, y0, ub, v0], [...b.r, y1, ub, v1], [...a.r, y1, ua, v1]], color);
}
const top = (out, a, b, y, v0, v1, w, color) => out.quad([[...a.r, y, a.s / w, v0], [...b.r, y, b.s / w, v0], [...b.l, y, b.s / w, v1], [...a.l, y, a.s / w, v1]], color);
function ends(out, { closed, pts }, y1, v0, v1, u, color) { // le due testate, se la linea è aperta
  if (closed) return; const a = pts[0], b = pts[pts.length - 1]; out.quad([[...a.l, 0, 0, v0], [...a.r, 0, u, v0], [...a.r, y1, u, v1], [...a.l, y1, 0, v1]], color); out.quad([[...b.r, 0, 0, v0], [...b.l, 0, u, v0], [...b.l, y1, u, v1], [...b.r, y1, 0, v1]], color);
}

// Foglie: 288 pixel di siepe alta 1,2 m, più scura in basso, e sopra 72 pixel di frangia trasparente che rompe il bordo dritto
const LEAF_W = 2.13, LEAF = { base: 12 / 384, crest: 300 / 384, tip: 372 / 384 };
const leaves = () => texture(512, 384, (g) => {
  const leaf = (x, y, r, a, c) => { g.fillStyle = c; for (const X of x < 16 ? [x, x + 512] : x > 496 ? [x, x - 512] : [x]) { g.beginPath(); g.ellipse(X, y, r, r * 0.5, a, 0, 7); g.fill(); } };
  g.fillStyle = '#1d3319'; g.fillRect(0, 84, 512, 300);
  for (let i = 0; i < 2900; i++) { const y = 84 + hash(i, 2) * 300, up = 1 - (y - 84) / 300, l = 17 + up * 13 + hash(i, 5) * 15; leaf(hash(i, 1) * 512, y, 5 + hash(i, 3) * 5, hash(i, 4) * 3.14, `hsl(${92 + hash(i, 6) * 22} ${34 + hash(i, 7) * 14}% ${l}%)`); }
  for (let i = 0; i < 620; i++) { const h = hash(i, 12) * hash(i, 13) * 70; leaf(hash(i, 11) * 512, 88 - h, 5 + hash(i, 14) * 5, hash(i, 15) * 3.14, `hsl(${90 + hash(i, 16) * 20} ${36 + hash(i, 17) * 12}% ${28 + hash(i, 18) * 14}%)`); }
}, { anisotropy: 8 });
// Conci di tufo: 12 corsi in 3,2 m, umido alla base e colature sotto la copertina. Il colore vero arriva dai vertici
const tufa = () => texture(512, 512, (g) => {
  g.fillStyle = '#b8b09f'; g.fillRect(0, 0, 512, 512); const H = 512 / 12;
  for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) { const j = (n) => (hash(r * 31 + (n + 8) % 8, 7) - 0.5) * 14, x = c * 64 + (r % 2) * 32 + j(c), w = 64 + j(c + 1) - j(c), l = 84 + hash(r, c + 20) * 13;
    for (const X of [x, x - 512]) { g.fillStyle = `hsl(40 ${12 + hash(r, c + 40) * 14}% ${l}%)`; g.fillRect(X + 1.5, r * H + 1.5, w - 3, H - 3); g.fillStyle = 'rgba(70,55,35,.2)'; g.fillRect(X + 1.5, (r + 1) * H - 4, w - 3, 2.5); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(X + 1.5, r * H + 1.5, w - 3, 2); } }
  for (let i = 0; i < 2400; i++) { g.fillStyle = hash(i, 3) < 0.7 ? `rgba(70,58,42,${0.1 + hash(i, 4) * 0.22})` : 'rgba(255,252,240,.3)'; const s = 1 + hash(i, 5) * 2.4; g.fillRect(hash(i, 1) * 512, hash(i, 2) * 512, s, s * 0.8); }
  const wet = g.createLinearGradient(0, 512, 0, 380); wet.addColorStop(0, 'rgba(48,44,32,.62)'); wet.addColorStop(0.35, 'rgba(58,56,38,.28)'); wet.addColorStop(1, 'rgba(58,56,38,0)'); g.fillStyle = wet; g.fillRect(0, 380, 512, 132);
  for (let i = 0; i < 26; i++) { const x = hash(i, 61) * 500, h = 40 + hash(i, 62) * 170, s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(50,44,34,.26)'); s.addColorStop(1, 'rgba(50,44,34,0)'); g.fillStyle = s; g.fillRect(x, 0, 4 + hash(i, 63) * 12, h); }
}, { anisotropy: 8 });
const PLAIN = [0.19, 0.48]; // un punto in mezzo a un concio: tinta unita per le copertine
const grass = () => texture(512, 512, (g) => {
  g.fillStyle = '#a7ae8a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) { const x = hash(i, 21) * 512, y = hash(i, 22) * 512, r = 40 + hash(i, 23) * 70; for (const X of [x, x - 512, x + 512]) for (const Y of [y, y - 512, y + 512]) { if (X < -r || X > 512 + r || Y < -r || Y > 512 + r) continue; const s = g.createRadialGradient(X, Y, 0, X, Y, r), c = hash(i, 24) < 0.5 ? '60,72,36' : '214,212,150'; s.addColorStop(0, `rgba(${c},.2)`); s.addColorStop(1, `rgba(${c},0)`); g.fillStyle = s; g.fillRect(X - r, Y - r, 2 * r, 2 * r); } }
  for (let i = 0; i < 9000; i++) { const x = hash(i, 1) * 512, y = hash(i, 2) * 512, l = hash(i, 3); g.strokeStyle = l < 0.45 ? 'rgba(62,74,38,.42)' : l < 0.9 ? 'rgba(196,208,142,.5)' : 'rgba(226,214,158,.6)'; g.lineWidth = 1 + hash(i, 4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (hash(i, 5) - 0.5) * 7, y - 4 - hash(i, 6) * 7); g.stroke(); }
}, { anisotropy: 8 });

// restituisce i tratti [a, b, altezza, mezzo spessore], che servono per le ombre a terra e per nearWall
export function buildFences(scene, CITY, { pool }) {
  const hedges = new Map(), stone = sheet(), list = [];
  const hedge = (a) => { const k = Math.floor(a[0] / TILE) * 4096 + Math.floor(a[1] / TILE); return hedges.get(k) || hedges.set(k, sheet()).get(k); };
  pool.kind('lesena', merge([[box(0.5, 3.2, 0.62, 0, 1.6, 0), 0xffffff], [box(0.62, 0.16, 0.74, 0, 3.28, 0), 0xf4efe2]]), paint());
  pool.kind('cancellata', merge([[box(0.07, 1.5, 0.07, 0, 0.75, 0), 0x3d4649], [box(2, 0.04, 0.03, 1, 1.36, 0), 0x3d4649], [box(2, 0.04, 0.03, 1, 0.14, 0), 0x3d4649], ...[...Array(13)].map((_, i) => [box(0.022, 1.36, 0.022, 0.14 + i * 0.142, 0.75, 0), 0x3d4649])]), paint());
  const ways = [...CITY.roads.map((r) => ({ p: r.p, half: r.w / 2 + 0.6 })), { p: CITY.route, half: 2.2 }]; for (const w of ways) { const b = w.box = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of w.p) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } }
  CITY.walls.forEach((w, wi) => { for (const p of openings(w.p, ways)) {
    const [tall, half] = FENCE[w.k], line = rails(p, half); if (!line) continue; const { pts } = line;
    for (let i = 0; i + 1 < p.length; i++) list.push([p[i], p[i + 1], tall, half]);
    if (w.k === 'f') { for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 2)); for (let j = 0; j < n; j++) pool.put('cancellata', a[0] + (b[0] - a[0]) * j / n, 0, -(a[1] + (b[1] - a[1]) * j / n), Math.atan2(b[1] - a[1], b[0] - a[0]), l / n / 2, 1, 1); } continue; }
    if (w.k === 'h') {
      for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], out = hedge(p[0].map((_, k) => (a.l[k] + b.r[k]) / 2)), { base, crest, tip } = LEAF, fringe = tall + 0.3;
        sides(out, a, b, 0, tall, base, crest, LEAF_W); top(out, a, b, tall, 0.5, 0.78, LEAF_W, 0xe9f2dc); sides(out, a, b, tall, fringe, crest, tip, LEAF_W); }
      ends(hedge(p[0]), line, tall, LEAF.base, LEAF.crest, 2 * half / LEAF_W); continue;
    }
    // il Macrico ha il colore del tufo; gli altri muri cambiano tinta da uno all'altro
    const color = w.k === 'm' ? 0xf0d79f : [0xe6dcc6, 0xdccba4, 0xd8d3c8][Math.floor(hash(wi, 3) * 3)], lip = rails(p, half + 0.07).pts;
    for (let i = 0; i + 1 < pts.length; i++) { sides(stone, pts[i], pts[i + 1], 0, tall + 0.1, 0, tall / 3.2, 3.2, color); // arriva fin dentro la copertina: da sotto non si vede il cielo
      const flat = (q) => q.map((v) => [v[0], v[1], v[2], ...PLAIN]), one = { quad: (q, c) => stone.quad(flat(q), c) }; sides(one, lip[i], lip[i + 1], tall, tall + 0.11, 0, 0, 1, 0xd9d2c2); top(one, lip[i], lip[i + 1], tall + 0.11, 0, 0, 1, 0xe6e0d2); }
    ends(stone, line, tall + 0.1, 0, tall / 3.2, 2 * half / 3.2, color);
    if (w.k === 'm') for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 7); for (let j = 0; j < n; j++) pool.put('lesena', a[0] + (b[0] - a[0]) * (j + 0.5) / n, 0, -(a[1] + (b[1] - a[1]) * (j + 0.5) / n), Math.atan2(b[1] - a[1], b[0] - a[0]), 1, 1, 1, 0xdcc48c); }
  } });
  stone.add(scene, new THREE.MeshLambertMaterial({ map: tufa(), vertexColors: true }), 'muri');
  const green = new THREE.MeshLambertMaterial({ map: leaves(), vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }), tiles = [...hedges.values()].map((h) => h.add(scene, green, 'siepi'));
  if (tiles[0]) { const m = tiles[0]; m.frustumCulled = false; m.onAfterRender = () => { m.frustumCulled = true; m.onAfterRender = () => {}; }; } // la prima si disegna una volta anche fuori campo: il suo shader si compila all'avvio e non a metà partita

  // prati: erba su CITY.green. I triangoli guardano in alto, altrimenti la scheda grafica li scarta
  const P = [], C = [], V = [], k = new THREE.Color();
  for (const g of CITY.green) { k.setHex(g.k === 'p' ? 0xa3c27f : 0xb3cd8a); for (const f of THREE.ShapeUtils.triangulateShape(g.p.map((q) => new THREE.Vector2(q[0], q[1])), [])) { const [a, b, c] = f.map((i) => g.p[i]), left = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0; for (const q of left ? [a, b, c] : [a, c, b]) { P.push(q[0], 0.006, -q[1]); C.push(k.r, k.g, k.b); V.push(q[0] / 3.4, q[1] / 3.4); } } }
  const geo = new THREE.BufferGeometry(); for (const [name, data, n] of [['position', P, 3], ['color', C, 3], ['uv', V, 2], ['normal', P.map((_, i) => i % 3 === 1 ? 1 : 0), 3]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(data, n));
  const lawn = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: grass(), vertexColors: true })); lawn.receiveShadow = true; lawn.renderOrder = 2; lawn.name = 'prati'; scene.add(lawn);
  return list;
}
