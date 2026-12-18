// Luoghi riconoscibili. Posizione, pianta e nomi vengono da OpenStreetMap; altezza, facciate e chioschi sono indicativi.
import * as THREE from '../three.module.min.js';
import { texture, merge, box, tube, paint } from './kit.js?v=14';

const MARKS = [[-1435, -680, 'stazione', 9.4], [-995, -600, 'chiesa', 12]];
export const CENTRES = [[-1400, -670], [-1335, -650], [-1335, -601], [-1194, -523]];   // stazione, piazza, taxi ed edicola: qui passa più gente
const inside = (p, x, y) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
export function markLandmarks(CITY) { for (const [x, y, kind, tall] of MARKS) { const b = CITY.bld.find((q) => inside(q.p, x, y)); if (b) Object.assign(b, { kind, tall }); } }

const board = (text, bg, fg, w = 1024) => texture(w, 128, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, 128); g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, 112); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = 78; do g.font = `700 ${f--}px system-ui,sans-serif`; while (g.measureText(text).width > w - 60); g.fillText(text, w / 2, 68); }, { repeat: false, anisotropy: 8 });
export function landmarks(scene, CITY, { solid, inBuilding }) {
  const sign = (text, w, h, x, z, y, ry, bg, fg, px) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: board(text, bg, fg, px) })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); };
  // lato della stazione verso la piazza: insegna sui due tratti di facciata
  const st = CITY.bld.find((b) => b.kind === 'stazione');
  if (st) for (let i = 0; i < st.p.length; i++) { const a = st.p[i], c = st.p[(i + 1) % st.p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < 24) continue; const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2; let nx = (c[1] - a[1]) / l, ny = -(c[0] - a[0]) / l; if (inBuilding(mx + nx, my + ny)) { nx = -nx; ny = -ny; } if (ny < 0.5) continue;
    sign('STAZIONE DI CASERTA', 9, 1.1, mx + nx * 0.2, -(my + ny * 0.2), 5.9, Math.atan2(nx, -ny), '#f1ede2', '#26313a'); }
  // edicola e posteggio taxi, dove li segna la mappa
  const kiosk = [-1194, -523], g = new THREE.Mesh(merge([[box(2.6, 0.12, 2, 0, 0.06, 0), 0x8d8a82], [box(2.4, 2.1, 1.8, 0, 1.1, 0), 0x2f5a48], [box(2, 0.95, 0.06, 0, 1.45, 0.91), 0x2b3339], [box(2.2, 0.1, 0.5, 0, 0.92, 1.1), 0xc8c2b4], ...[0, 1, 2, 3, 4, 5].map((i) => [box(0.26, 0.34, 0.03, -0.8 + i * 0.32, 1.35, 0.96), [0xc9574a, 0xe4d9b9, 0x4d7ea6, 0xd9a441, 0xe9e7df, 0x6f9a72][i]]), [box(3, 0.14, 2.5, 0, 2.24, 0.1), 0x24473a], [box(2, 0.3, 1.5, 0, 2.45, 0), 0x2f5a48]]), paint());
  if (!inBuilding(...kiosk)) { g.position.set(kiosk[0], 0, -kiosk[1]); scene.add(g); solid(...kiosk, 1.5); sign('EDICOLA', 1.9, 0.24, kiosk[0], -kiosk[1] + 1.37, 2.24, 0, '#24473a', '#f3ecd8', 1024); }
  const taxi = [-1335, -601]; if (!inBuilding(...taxi)) { const p = new THREE.Mesh(merge([[tube(0.04, 0.04, 2.9, 0, 0, 0), 0x9ba0a3]]), paint()); p.position.set(taxi[0], 0, -taxi[1]); scene.add(p); solid(...taxi, 0.1); for (const r of [0, Math.PI]) sign('TAXI', 0.9, 0.36, taxi[0], -taxi[1] + (r ? -0.05 : 0.05), 2.65, r, '#f4f2ea', '#1b1d1f', 360); }
}
