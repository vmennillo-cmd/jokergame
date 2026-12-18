// Attrezzi comuni ai moduli di Caserta: numeri ripetibili, texture disegnate, geometrie fuse e istanze vicine alla camera.
import * as THREE from '../three.module.min.js';

// valore fisso fra 0 e 1 per una coppia di interi: la città è uguale a ogni avvio
export const hash = (a, b) => { const h = Math.imul(a * 73856093 ^ b * 19349663, 2654435761) >>> 0; return (h % 10007) / 10007; };
export const pick = (list, v) => list[Math.min(list.length - 1, Math.floor(v * list.length))];

// willReadFrequently tiene il disegno in memoria: passarlo alla scheda grafica costa meno, e nascono texture anche durante il gioco
export function texture(w, h, draw, { repeat = true, anisotropy = 4 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Unisce geometrie colorate in una sola: parts = [[geometria, colore], ...]
export function merge(parts) {
  const P = [], N = [], C = [], c = new THREE.Color();
  for (const [geo, color] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array, n = g.attributes.normal.array; c.set(color);
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); C.push(c.r, c.g, c.b); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return out;
}
export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const tube = (r0, r1, h, x = 0, y = 0, z = 0, n = 8) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);
// cilindro fra due punti
export function rod(a, b, r, n = 6) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  return new THREE.CylinderGeometry(r, r, d.length(), n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}
// Superfici piane sovrapposte: alla stessa quota la scheda grafica le mescola a strisce. Ogni rettangolo (via, x, y, ux, uy, mezza lunghezza, mezza larghezza)
// prende una delle n quote da top in giù, a passi di 1 mm, diversa da quella di chi tocca; fra vie diverse chi è posato prima sta sopra, finché c'è posto.
export function layers(top, n) {
  const CELL = 40, grid = new Map(), reach = (a, x, y) => Math.abs(a[2] * x + a[3] * y) * a[4] + Math.abs(a[2] * y - a[3] * x) * a[5];
  const apart = (a, b) => [[a[2], a[3]], [-a[3], a[2]], [b[2], b[3]], [-b[3], b[2]]].some(([x, y]) => Math.abs((b[0] - a[0]) * x + (b[1] - a[1]) * y) > reach(a, x, y) + reach(b, x, y) - 0.02);
  return (own, ...r) => {
    const ex = reach(r, 1, 0), ey = reach(r, 0, 1), cells = [], over = new Set();
    for (let i = Math.floor((r[0] - ex) / CELL); i <= Math.floor((r[0] + ex) / CELL); i++) for (let j = Math.floor((r[1] - ey) / CELL); j <= Math.floor((r[1] + ey) / CELL); j++) { const k = i * 4096 + j, l = grid.get(k) || grid.set(k, []).get(k); cells.push(l); for (const q of l) if (!over.has(q) && !apart(r, q)) over.add(q); }
    const used = new Set(); let k = 0; for (const q of over) { used.add(q[6]); if (q[7] !== own) k = Math.max(k, q[6] + 1); }
    while (used.has(k)) k++; if (k >= n) { k = 0; while (used.has(k) && k < n - 1) k++; }
    r.push(k, own); for (const l of cells) l.push(r); return top - k * 0.001;
  };
}
export const paint = (extra) => new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });

// Istanze divise in celle: si disegnano solo quelle vicine, con una draw call per tipo. Il cerchio è spostato in avanti, dove la camera guarda:
// alle spalle bastano pochi metri, davanti i dettagli compaiono quando la foschia li copre già quasi del tutto.
export function createPool(scene, radius) {
  const CELL = 24, N = 8, kinds = new Map(), colors = new Map();
  const rgb = (hex) => colors.get(hex) || colors.set(hex, new THREE.Color(hex)).get(hex);
  const key = (cx, cy) => (cx + 2048) * 4096 + cy + 2048, reach = Math.ceil(radius / CELL);
  const near = []; for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) if (Math.hypot(i, j) * CELL <= radius) near.push([i, j]);
  const ahead = new THREE.Vector3(); let lx = 1e9, lz = 1e9;
  return {
    kind(name, geo, mat, order = 0) { kinds.set(name, { geo, mat, order, cells: new Map(), mesh: null }); },
    // x, z nel mondo 3D; ry = rotazione; scala per asse; colore facoltativo
    put(name, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, color = 0xffffff) {
      const cells = kinds.get(name).cells, k = key(Math.floor(x / CELL), Math.floor(z / CELL)), l = cells.get(k) || cells.set(k, []).get(k);
      l.push(x, y, z, ry, sx, sy, sz, color);
    },
    // istanze di un tipo nella cella di (x, z) e nelle otto attorno: f(x, y, z, ry, scala x)
    around(name, x, z, f) { const { cells } = kinds.get(name), cx = Math.floor(x / CELL), cy = Math.floor(z / CELL); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = cells.get(key(cx + i, cy + j)) || []; for (let o = 0; o < l.length; o += N) f(l[o], l[o + 1], l[o + 2], l[o + 3], l[o + 4]); } },
    seal() {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const { cells } of kinds.values()) for (const id of cells.keys()) { const cx = Math.floor(id / 4096), cy = id % 4096; x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy); }
      const W = y1 - y0 + 1 + 2 * reach, count = new Int32Array((x1 - x0 + 1 + 2 * reach) * W), at = (id) => (Math.floor(id / 4096) - x0 + reach) * W + id % 4096 - y0 + reach, round = near.map(([i, j]) => i * W + j); // quante istanze per cella, con un margine largo quanto la ricerca
      for (const [name, k] of kinds) {
        let max = 0; count.fill(0); for (const [id, l] of k.cells) count[at(id)] = l.length; for (const id of k.cells.keys()) { const o = at(id); let n = 0; for (const r of round) n += count[o + r]; max = Math.max(max, n); }
        if (!max) continue;
        // margine: il centro della ricerca può cadere in una cella vuota
        const cap = Math.ceil(max / N * 1.25) + 8, mesh = k.mesh = new THREE.InstancedMesh(k.geo, k.mat, cap);
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); mesh.name = name; mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = k.order; scene.add(mesh);
      }
    },
    update(camera) {
      camera.getWorldDirection(ahead); const f = radius * 0.55 / (Math.hypot(ahead.x, ahead.z) || 1), x = camera.position.x + ahead.x * f, z = camera.position.z + ahead.z * f; if (Math.hypot(x - lx, z - lz) < 6) return; lx = x; lz = z;
      const cx = Math.floor(x / CELL), cy = Math.floor(z / CELL);
      for (const k of kinds.values()) { if (!k.mesh) continue; const M = k.mesh.instanceMatrix.array, C = k.mesh.instanceColor.array, cap = C.length / 3; let n = 0;
        for (const [i, j] of near) { const l = k.cells.get(key(cx + i, cy + j)); if (l) for (let o = 0; o < l.length && n < cap; o += N, n++) { // rotazione attorno alla verticale e scala, scritte direttamente nella matrice
          const t = n * 16, sn = Math.sin(l[o + 3]), cs = Math.cos(l[o + 3]), w = rgb(l[o + 7]); M[t] = cs * l[o + 4]; M[t + 1] = 0; M[t + 2] = -sn * l[o + 4]; M[t + 3] = 0; M[t + 4] = 0; M[t + 5] = l[o + 5]; M[t + 6] = 0; M[t + 7] = 0; M[t + 8] = sn * l[o + 6]; M[t + 9] = 0; M[t + 10] = cs * l[o + 6]; M[t + 11] = 0; M[t + 12] = l[o]; M[t + 13] = l[o + 1]; M[t + 14] = l[o + 2]; M[t + 15] = 1; C[n * 3] = w.r; C[n * 3 + 1] = w.g; C[n * 3 + 2] = w.b; } }
        k.mesh.count = n; k.mesh.visible = n > 0; for (const [a, size] of [[k.mesh.instanceMatrix, 16], [k.mesh.instanceColor, 3]]) { a.clearUpdateRanges(); if (n) a.addUpdateRange(0, n * size); a.needsUpdate = true; } } // alla scheda grafica solo le istanze in uso
    },
  };
}
