// Insegne dei posti reali di CITY.places: nome e posto vengono da OpenStreetMap, colore e forma sono indicativi.
import * as THREE from '../three.module.min.js';
import { texture } from './kit.js?v=14';
import { bays } from './facades.js?v=14';

// Stanno sopra la vetrina, dove c'è la fascia dipinta: più in alto le coprirebbero le mensole dei balconi, che partono da 3,27 m
const WIDE = 3, TALL = 0.66, LOW = 2.47, OUT = 0.16, COLORS = ['#a8463c', '#2f6b4f', '#2d4f7a', '#3a3a3a', '#8a5a2b'];

// Dal posto va verso la strada più vicina finché esce dall'edificio, poi sceglie la vetrina o la finestra più vicina su quel muro:
// sono le campate pari, nelle dispari ci sono portoni e serrande. Una campata porta una sola insegna.
// Restituisce { i, b, x, y, ux, uy, w }: indice del posto, edificio, centro sul muro, verso di lettura e larghezza.
export function placeSigns(CITY, { buildingAt, roadsAt, segDist }) {
  const out = [];
  CITY.places.forEach((p, i) => {
    let best = 60, nx = 0, ny = 0;
    for (const [a, c] of roadsAt(p[0], p[1])) { const dx = c[0] - a[0], dy = c[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), ex = a[0] + dx * t - p[0], ey = a[1] + dy * t - p[1], d = Math.hypot(ex, ey); if (d < best && d > 0.5) { best = d; nx = ex / d; ny = ey / d; } }
    let [x, y] = p, b = null, n = 0; if (best < 60) for (let q; n < 41 && (q = buildingAt(x, y)); n++) { b = q; x += nx * 0.5; y += ny * 0.5; }
    if (!b || n > 40) return;
    let area = 0, wall = null; b.p.forEach((q, k) => { const r = b.p[(k + 1) % b.p.length]; area += q[0] * r[1] - r[0] * q[1]; });
    const ring = area > 0 ? b.p : b.p.slice().reverse(); // giro antiorario: la destra del verso di marcia è l'esterno
    ring.forEach((a, k) => { const c = ring[(k + 1) % ring.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / len, uy = (c[1] - a[1]) / len, d = segDist(x, y, a, c); if (len > 1 && uy * nx - ux * ny > 0.3 && (!wall || d < wall.d)) wall = { a, len, ux, uy, d }; });
    if (!wall) return;
    const { a, len, ux, uy } = wall, w = Math.min(WIDE, len - 0.06), m = bays(b, len), here = (x - a[0]) * ux + (y - a[1]) * uy, fit = (s) => Math.max(w / 2 + 0.03, Math.min(len - w / 2 - 0.03, s)), at = (s) => [a[0] + ux * s, a[1] + uy * s];
    const free = ([s]) => { const [X, Y] = at(s); return !out.some((o) => Math.hypot(o.x - X, o.y - Y) < (o.w + w) / 2 + 0.1) && !b.shops?.some((q) => Math.hypot(q.at[0] - X, q.at[1] - Y) < 1.9 + w / 2) && ![-1, 0, 1].some((k) => buildingAt(X + ux * k * w / 2 + uy * 0.5, Y + uy * k * w / 2 - ux * 0.5)); };
    const spot = (m ? [...Array(m)].map((_, k) => { const s = fit((k + 0.5) * len / m); return [s, Math.abs(s - here) + (k % 2) * 6]; }) : [[fit(here), 0]]).sort((q, r) => q[1] - r[1]).find(free);
    if (spot) { const [X, Y] = at(spot[0]); out.push({ i, b, x: X, y: Y, ux, uy, w }); }
  });
  return out;
}

export function addSigns(scene, CITY, spots) {
  const COLS = 8, CW = 256, CH = 56, rows = Math.ceil(CITY.places.length / COLS), P = [], V = [];
  const map = texture(COLS * CW, rows * CH, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; CITY.places.forEach((p, i) => { const x = (i % COLS) * CW, y = Math.floor(i / COLS) * CH;
    g.fillStyle = COLORS[i % COLORS.length]; g.fillRect(x + 2, y + 2, CW - 4, CH - 4); g.fillStyle = '#fff'; let fs = 26; g.font = `700 ${fs}px system-ui,sans-serif`; while (g.measureText(p[2]).width > CW - 20 && fs > 12) { fs -= 2; g.font = `700 ${fs}px system-ui,sans-serif`; } g.fillText(p[2], x + CW / 2, y + CH / 2 + 1); }); }, { repeat: false });
  for (const { i, x, y, ux, uy, w } of spots) { const h = LOW + TALL * w / WIDE, u = (i % COLS) / COLS, U = u + 1 / COLS, v = 1 - Math.floor(i / COLS) / rows, v0 = v - 1 / rows, X = [[-w / 2, LOW, u, v0], [w / 2, LOW, U, v0], [w / 2, h, U, v], [-w / 2, h, u, v]];
    for (const j of [0, 1, 2, 0, 2, 3]) { const q = X[j]; P.push(x + ux * q[0] + uy * OUT, q[1], -(y + uy * q[0] - ux * OUT)); V.push(q[2], q[3]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, transparent: true })));
}
