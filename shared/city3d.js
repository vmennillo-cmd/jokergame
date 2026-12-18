// Caserta in 3D dai dati di shared/city.js (OpenStreetMap: x = est, y = nord, in metri; nel mondo 3D Z = -y).
// buildCity(scene, CITY) aggiunge alla scena strade, edifici, alberi, auto, persone e insegne,
// e restituisce le funzioni per muoversi in città e disegnare la mappa.
import {addTrees} from '../games/passeggiata/trees.js?v=11';
import * as THREE from './three.module.min.js';
import { hash, texture, createPool, layers } from './caserta/kit.js?v=14';
import { buildFacades } from './caserta/facades.js?v=14';
import { buildStreets, streetPlates, placeCrossings, kerbHeight } from './caserta/street.js?v=14';
import { buildFences } from './caserta/recinti.js?v=14';
import { createShade } from './caserta/shade.js?v=14';
import { createLife } from './caserta/life.js?v=14';
import { landmarks, markLandmarks } from './caserta/luoghi.js?v=14';
import { markShops, shopSigns } from './caserta/botteghe.js?v=14';
import { placeSigns, addSigns } from './caserta/insegne.js?v=14';

// options: cyclists e pigeons = false tolgono le comparse dove bici e piccioni sono già ostacoli del gioco (Corsa)
export function buildCity(scene, CITY, options = {}) {
  const small = matchMedia('(pointer:coarse)').matches, radius = small ? 92 : 136, pool = createPool(scene, small ? 62 : 96);
  // Materiali: superfici opache in Lambert e pochi tipi diversi in tutta la città, perché ogni variante è uno shader in più da compilare all'avvio
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.MeshLambertMaterial({ color: 0xb7b1a2 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const col = new THREE.Color();
  function addMesh(P, C, UV, mat, shadow) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    if (UV) g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = !!shadow; scene.add(m); return m;
  }
  const FOOT = { cycleway: [0xb5533c, 0.05], footway: [0xc4bfb2], path: [0xc4bfb2, 0.029], pedestrian: [0xcbc4b3], track: [0xa89f8a, 0.027] }; // colore e quota; footway e pedestrian prendono la quota da layers
  const CELL = 30, bGrid = new Map(), rGrid = new Map(), cGrid = new Map(), rAll = new Map(), oGrid = new Map(), tGrid = new Map(), pGrid = new Map();
  const key = (cx, cy) => cx * 4096 + cy;
  const put = (grid, x0, y0, x1, y1, v) => { for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) { const k = key(cx, cy); (grid.get(k) || grid.set(k, []).get(k)).push(v); } };
  for (const r of CITY.roads) if (r.t !== 'footway' && r.t !== 'path') for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1]; put(rAll, Math.min(a[0], b[0]) - 8, Math.min(a[1], b[1]) - 8, Math.max(a[0], b[0]) + 8, Math.max(a[1], b[1]) + 8, [a, b, r]); }
  // tutto ciò che sta in un riquadro, senza doppioni
  const within = (grid, x0, y0, x1, y1) => { const out = new Set(); for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) for (const v of grid.get(key(cx, cy)) || []) out.add(v); return [...out]; };
  const crossings = placeCrossings(CITY, (x, y) => rAll.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) || [], segDist);
  { // a terra: marciapiedi, carreggiate, mezzeria, strisce pedonali, prati, linea della pista
    const P = [], C = [], SP = [], SC = [], SV = [];
    const quad = (ax, ay, bx, by, w, y, c, ext = 1) => {
      let dx = bx - ax, dy = by - ay; const l = Math.hypot(dx, dy); if (l < 0.05) return; dx /= l; dy /= l;
      const e = w * 0.5, nx = -dy * e, ny = dx * e, x = e * ext; ax -= dx * x; ay -= dy * x; bx += dx * x; by += dy * x; col.setHex(c);
      const v = [[ax + nx, ay + ny], [ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny]];
      for (const i of [0, 1, 2, 0, 2, 3]) { P.push(v[i][0], y, -v[i][1]); C.push(col.r, col.g, col.b); }
    };
    // Lastricato lungo una via: le lastre continuano da un tratto al successivo, in curva la giunta è larga quanto l'angolo da chiudere, in fondo alla via mezza larghezza.
    // level dà la quota di ogni tratto; cut, facoltativo, dice quali pezzi disegnare
    const pave = (r, w, level, c, cut) => { const p = r.p, e = w / 2, n = p.length - 1, loop = Math.hypot(p[0][0] - p[n][0], p[0][1] - p[n][1]) < 0.05; let run = 0; col.setHex(c);
      const D = p.slice(1).map((b, i) => { const x = b[0] - p[i][0], y = b[1] - p[i][1], l = Math.hypot(x, y); return [x / l, y / l, l]; }), joint = (a, b) => a && b ? Math.min(e, e * Math.tan(Math.min(1.5, Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])) / 2)) + 0.02) : e;
      D.forEach((q, i) => { const [ux, uy, l] = q, a = p[i], s = joint(D[i - 1] || (loop && D[n - 1]), q), t = joint(q, D[i + 1] || (loop && D[0])), m = (l + t - s) / 2, y = level(r, a[0] + ux * m, a[1] + uy * m, ux, uy, (l + s + t) / 2, e);
        for (const [from, to] of (cut && cut(a, p[i + 1], w, s, t)) || [[-s, l + t]]) { const v = [[from, e], [from, -e], [to, -e], [to, e]]; // [lungo, di lato]
          for (const k of [0, 1, 2, 0, 2, 3]) { const [d, o] = v[k]; SP.push(a[0] + ux * d - uy * o, y, -(a[1] + uy * d + ux * o)); SC.push(col.r, col.g, col.b); SV.push((run + d) / 1.6, o / 1.6); } }
        run += l; }); };
    // il lastricato dei percorsi pedonali si ferma al cordolo, sulla carreggiata resta l'asfalto: i pezzi di tratto fuori dalle strade
    const offRoad = (a, b, w, s0, t0) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / (l || 1), uy = (b[1] - a[1]) / (l || 1), e = w / 2, cuts = [];
      for (const [p, q, r] of within(rAll, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))) { if (FOOT[r.t] || r.t === 'service') continue; const R = r.w / 2 + 0.2, L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, vx = (q[0] - p[0]) / L, vy = (q[1] - p[1]) / L, along = ux * vx + uy * vy, skew = ux * vy - uy * vx;
        for (const o of [0, e * 0.95, -e * 0.95]) { const x = a[0] - uy * o - p[0], y = a[1] + ux * o - p[1]; let from = 1e9, to = -1e9; const add = (s, t) => { if (s < t) { from = Math.min(from, s); to = Math.max(to, t); } }; // dove la linea attraversa la strada: i due capi tondi e la fascia in mezzo
          for (const k of [0, L]) { const X = x - vx * k, Y = y - vy * k, m = X * ux + Y * uy, D = R * R - X * X - Y * Y + m * m; if (D > 0) add(-m - Math.sqrt(D), -m + Math.sqrt(D)); }
          const d0 = x * vx + y * vy, c0 = x * vy - y * vx, span = (v, k, lo, hi) => Math.abs(k) < 1e-6 ? (v > lo && v < hi ? [-1e9, 1e9] : [1, 0]) : k > 0 ? [(lo - v) / k, (hi - v) / k] : [(hi - v) / k, (lo - v) / k], A = span(d0, along, 0, L), B = span(c0, skew, -R, R); add(Math.max(A[0], B[0]), Math.min(A[1], B[1]));
          if (to > -s0 && from < l + t0) cuts.push([from, to]); } }
      if (!cuts.length) return null; const parts = []; let d = -s0; for (const [from, to] of cuts.sort((m, n) => m[0] - n[0])) { if (from - d > 0.3) parts.push([d, from]); d = Math.max(d, to); } if (l + t0 - d > 0.3) parts.push([d, l + t0]); return parts; };
    const RANK = ['secondary', 'tertiary', 'tertiary_link', 'unclassified', 'residential'], walks = layers(0.015, 7), ways = layers(0.036, 6); // dove due marciapiedi si incrociano sta sopra quello della via più importante
    for (const r of CITY.roads.filter((q) => !FOOT[q.t] && q.t !== 'service').sort((a, b) => RANK.indexOf(a.t) - RANK.indexOf(b.t))) { pave(r, r.w + 4.4, walks, 0xcfc9bb); for (let i = 0; i + 1 < r.p.length; i++) quad(r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1], r.w + 0.5, 0.016, 0x8e8b84); }
    for (const r of CITY.roads) { const k = FOOT[r.t] || [0x5f6368, 0.02]; if (r.t === 'footway' || r.t === 'pedestrian') pave(r, r.w, ways, k[0], offRoad); else for (let i = 0; i + 1 < r.p.length; i++) quad(r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1], r.t === 'cycleway' ? 1.7 : r.w, k[1], k[0], r.t === 'cycleway' ? 0.3 : 1); }
    for (const r of CITY.roads) if (r.t === 'secondary' || r.t === 'tertiary') { let acc = 0;
      for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.1) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
        for (let d = (8 - acc % 8) % 8; d + 3 < l; d += 8) if (!crossings.some((c) => Math.hypot(c[0] - a[0] - ux * (d + 1.5), c[1] - a[1] - uy * (d + 1.5)) < 3.6)) quad(a[0] + ux * d, a[1] + uy * d, a[0] + ux * (d + 3), a[1] + uy * (d + 3), 0.14, 0.04, 0xe6e2d6, 0); acc += l; } }
    const onZebra = ([x, y, a, w], X, Y) => { const dx = X - x, dy = Y - y, ux = Math.cos(a), uy = Math.sin(a); return Math.abs(dx * ux + dy * uy) < 1.8 && Math.abs(dy * ux - dx * uy) < Math.max(3, Math.floor(w)) / 2 + 0.2; }; // dove due carreggiate si toccano le strisce della seconda si fermano a quelle della prima
    for (const [m, [x, y, a, w]] of crossings.entries()) { const ux = Math.cos(a), uy = Math.sin(a), n = Math.max(3, Math.floor(w)), near = crossings.filter((c, j) => j < m && Math.hypot(c[0] - x, c[1] - y) < 12); for (let k = 0; k < n; k++) { const i = k - (n - 1) / 2, cx = x - uy * i, cy = y + ux * i; if (near.some((c) => [-1.5, 0, 1.5].some((d) => onZebra(c, cx + ux * d, cy + uy * d)))) continue; quad(cx - ux * 1.6, cy - uy * 1.6, cx + ux * 1.6, cy + uy * 1.6, 0.5, 0.045, 0xece8dc, 0); } }
    for (let i = 0; i + 1 < CITY.route.length; i++) quad(CITY.route[i][0], CITY.route[i][1], CITY.route[i + 1][0], CITY.route[i + 1][1], 0.3, 0.07, 0x2f7fc0);
    // Graniglia dell'asfalto in coordinate mondo. Le strisce dipinte
    // condividono la stessa trama della superficie sottostante.
    const grain=tex(512,512,g=>{
      const pixels=g.createImageData(512,512);
      for(let i=0;i<512*512;i++){
        const c=185+70*hash(i,173);
        pixels.data.set([c,c,c,255],i*4);
      }
      g.putImageData(pixels,0,0);
    });
    // in ordine inverso, e suolo e lastre dopo le strade: la scheda grafica scarta subito ciò che sta sotto
    for (const [list, n] of [[P, 9], [C, 9]]) { const copy = list.slice(); for (let i = 0; i < copy.length; i += n) for (let k = 0; k < n; k++) list[copy.length - n - i + k] = copy[i + k]; }
    const uv=new Float32Array(P.length*2/3);
    for(let i=0,j=0;i<P.length;i+=3){uv[j++]=P[i]/5;uv[j++]=P[i+2]/5}
    addMesh(P, C, uv, new THREE.MeshLambertMaterial({ color:new THREE.Color(1.33,1.33,1.33),map:grain,vertexColors:true }),true).renderOrder = 1;
    const slabs = texture(256, 256, (g) => { g.fillStyle = '#8f8a80'; g.fillRect(0, 0, 256, 256); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const x = (c * 64 + (r % 2) * 32) % 256, s = 214 + Math.floor(hash(r, c + 5) * 34); for (const X of [x, x - 256]) { g.fillStyle = `rgb(${s},${s - 3},${s - 9})`; g.fillRect(X + 1.5, r * 64 + 1.5, 61, 61); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(X + 1.5, r * 64 + 1.5, 61, 2); } }
      for (let i = 0; i < 2600; i++) { g.fillStyle = hash(i, 3) < 0.6 ? 'rgba(60,54,46,.13)' : 'rgba(255,255,255,.22)'; g.fillRect(hash(i, 1) * 256, hash(i, 2) * 256, 1.6, 1.6); } }, { anisotropy: 8 });
    // piazzali e cortili: stessa pietra, a passo più largo
    const yard = slabs.clone(); yard.repeat.set(5000 / 2.6, 5000 / 2.6); ground.material.map = yard; ground.material.color.setHex(0xc9c1b0);
    addMesh(SP, SC, SV, new THREE.MeshLambertMaterial({ vertexColors: true, map: slabs }), true).renderOrder = 2; ground.renderOrder = 3;
  }
  function tex(w, h, draw) { return texture(w, h, draw); }
  const nearRoad = (x, y, max) => { const e = max - 8; for (let cx = Math.floor((x - e) / CELL); cx <= Math.floor((x + e) / CELL); cx++) for (let cy = Math.floor((y - e) / CELL); cy <= Math.floor((y + e) / CELL); cy++) for (const q of rAll.get(key(cx, cy)) || []) if (segDist(x, y, q[0], q[1]) < max) return true; return false; };
  markLandmarks(CITY); markShops(CITY, segDist);
  CITY.bld.forEach((b, bi) => {
    b.height = b.tall || (b.h ? Math.max(3.4, b.h) : 3.2 + 3.1 * (1 + Math.floor(hash(bi, 7) * 4)));
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of b.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    b.box = [x0, y0, x1, y1]; const shops = CITY.places.filter((p) => p[0] > x0 - 14 && p[0] < x1 + 14 && p[1] > y0 - 14 && p[1] < y1 + 14); b.sign = (x, y) => shops.some((p) => Math.abs(p[0] - x) < 14 && Math.abs(p[1] - y) < 14); put(bGrid, x0, y0, x1, y1, b);
  });
  // pista, ciclabili e percorsi pedonali, per tenerli sgombri
  const keep = new Map(), keepSeg = (p, kind) => { for (let i = 0; i + 1 < p.length; i++) put(keep, Math.min(p[i][0], p[i + 1][0]) - 4, Math.min(p[i][1], p[i + 1][1]) - 4, Math.max(p[i][0], p[i + 1][0]) + 4, Math.max(p[i][1], p[i + 1][1]) + 4, [p[i], p[i + 1], kind]); };
  keepSeg(CITY.route, 'pista'); for (const r of CITY.roads) if (FOOT[r.t]) keepSeg(r.p, r.t === 'cycleway' ? 'ciclabile' : 'a piedi');
  // distanza da pista e ciclabili (i percorsi pedonali non contano, lì i passanti possono stare) o, con route = true, solo dalla pista
  const pathDist = (x, y, route) => { let d = 9; for (const q of keep.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) || []) if (q[2] === 'pista' || (!route && q[2] === 'ciclabile')) d = Math.min(d, segDist(x, y, q[0], q[1])); return d; };
  const wGrid = new Map(); for (const w of buildFences(scene, CITY, { pool })) put(wGrid, Math.min(w[0][0], w[1][0]) - 1, Math.min(w[0][1], w[1][1]) - 1, Math.max(w[0][0], w[1][0]) + 1, Math.max(w[0][1], w[1][1]) + 1, w);
  const signs = placeSigns(CITY, { buildingAt, roadsAt: (x, y) => rAll.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) || [], segDist }); addSigns(scene, CITY, signs);
  buildFacades(scene, CITY, { addMesh, pool, inBuilding, nearRoad, nearWall, pathDist, signs, small });
  let updateTrees, shade;
  { // alberi, lampioni, auto parcheggiate
    const T = CITY.trees.filter((t) => !inBuilding(t[0], t[1])).map((t) => [t[0], t[1]]);
    for (const t of T) put(tGrid, t[0], t[1], t[0], t[1], t);
    const treeNear = (x, y) => { for (let cx = -1; cx <= 1; cx++) for (let cy = -1; cy <= 1; cy++) { const l = tGrid.get(key(Math.floor(x / CELL) + cx, Math.floor(y / CELL) + cy)); if (l) for (const t of l) if (Math.hypot(t[0] - x, t[1] - y) < 7) return true; } return false; };
    // viali alberati: dove la mappa non segna alberi li pianto ai due lati delle vie principali
    CITY.roads.forEach((r, ri) => { if (r.t !== 'secondary' && r.t !== 'tertiary') return; let acc = 0;
      for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.1) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
        for (let d = (14 - acc % 14) % 14; d < l; d += 14) for (const sd of [1, -1]) { const o = sd * (r.w / 2 + 2.3), x = a[0] + ux * d - uy * o, y = a[1] + uy * d + ux * o;
          if (!inBuilding(x, y) && !nearWall(x, y, 0.4) && !treeNear(x, y) && streetClear(x, y, r)) { const t = [x, y]; T.push(t); put(tGrid, x, y, x, y, t); } } acc += l; } });
    scene.fog.near=radius*.21;
    scene.fog.far=radius-10;
    T.forEach((t,i)=>{t[2]=4.7+hash(i,11)*2.7});
    updateTrees=addTrees(scene,T.map(([x,y,size],i)=>({
      x,y:0,z:-y,kind:hash(i,8)<.14?'cypress':'oak',size
    })),true,radius);
    // niente auto sopra la pista, le ciclabili o i passaggi pedonali
    const clear = (x, y) => { const l = keep.get(key(Math.floor(x / CELL), Math.floor(y / CELL))); if (l) for (const q of l) if (segDist(x, y, q[0], q[1]) < 3.4) return false; return true; };
    const post = (x, y, r) => put(pGrid, x - r - 2, y - r - 2, x + r + 2, y + r + 2, [x, y, r]), trunk = (x, y, m) => within(tGrid, x - m, y - m, x + m, y + m).some((t) => Math.hypot(t[0] - x, t[1] - y) < m); for (const t of T) post(t[0], t[1], 0.22);
    const carList = new Map(), common = { pool, clear, inBuilding, streetClear, segDist, blocked, near, nearWall, pathDist, crossings, post, trunk, bend,
      solid: (x, y, r) => { put(oGrid, x - r - 1.2, y - r - 1.2, x + r + 1.2, y + r + 1.2, [x, y, r]); post(x, y, r); },
      addCar: (c) => { put(cGrid, c[0] - 2.4, c[1] - 2.4, c[0] + 2.4, c[1] + 2.4, c); put(carList, c[0], c[1], c[0], c[1], c); } };
    landmarks(scene, CITY, common); buildStreets(scene, CITY, common); streetPlates(scene, CITY, { inBuilding, signs: [...signs, ...shopSigns] }); pool.seal();
    const paved = new Set(['secondary', 'tertiary', 'residential', 'unclassified']);
    shade = createShade(scene, { radius: small ? 70 : 110, small, buildings: (...b) => within(bGrid, ...b), trees: (...b) => within(tGrid, ...b), cars: (...b) => within(carList, ...b), walls: (...b) => within(wGrid, ...b), roads: (...b) => within(rAll, ...b).filter((q) => paved.has(q[2].t)),
      plain: (x, y) => pathDist(x, y) > 2.4 && !crossings.some((c) => Math.hypot(c[0] - x, c[1] - y) < c[3] / 2 + 2) });
  }
  for (const r of CITY.roads) if (r.n) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1]; put(rGrid, Math.min(a[0], b[0]) - 12, Math.min(a[1], b[1]) - 12, Math.max(a[0], b[0]) + 12, Math.max(a[1], b[1]) + 12, [a, b, r.n]); }
  function inBuilding(x, y) { return !!buildingAt(x, y); }
  function buildingAt(x, y) {
    const list = bGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))); if (!list) return null;
    for (const b of list) { const bx = b.box; if (x < bx[0] || x > bx[2] || y < bx[1] || y > bx[3]) continue; const p = b.p; let ins = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) ins = !ins;
      if (ins) return b; }
    return null;
  }
  function segDist(x, y, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); const ex = x - a[0] - dx * t, ey = y - a[1] - dy * t; return Math.sqrt(ex * ex + ey * ey); }
  // vero se il punto non cade sulla carreggiata di un'altra strada (per non piantare alberi e persone agli incroci)
  // cars = true: contano solo le carreggiate (il cordolo corre anche accanto alla ciclabile)
  function streetClear(x, y, own, cars) { const l = rAll.get(key(Math.floor(x / CELL), Math.floor(y / CELL))); if (l) for (const q of l) if (q[2] !== own && !(cars && FOOT[q[2].t]) && segDist(x, y, q[0], q[1]) < q[2].w / 2 + 0.6) return false; return true; }
  // vero se il punto cade sulla carreggiata di un altro tratto della stessa via: curve strette e anelli. a = primo punto del tratto di partenza
  function bend(x, y, own, a) { const l = rAll.get(key(Math.floor(x / CELL), Math.floor(y / CELL))); return !!l && l.some((q) => q[2] === own && q[0] !== a && segDist(x, y, q[0], q[1]) < own.w / 2 + 0.02); }
  // lampioni, tronchi e arredo che un passante può trovarsi davanti entro due metri: [x, y, raggio]
  const posts = (x, y) => pGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) || [];
  function blocked(x, y) { if (inBuilding(x, y)) return true; const list = cGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL)));
    if (list) for (const c of list) { const dx = x - c[0], dy = y - c[1], along = dx * c[2] + dy * c[3], side = -dx * c[3] + dy * c[2]; if (Math.abs(along) < 2.25 && Math.abs(side) < 1.05) return true; }
    return near(x, y, 0.15); }
  // vero se entro m metri (al massimo 1,2) c'è un oggetto tondo: paletti, cestini, panchine, fioriere, edicola
  function near(x, y, m) { return !!roundAt(x, y, m); }
  function roundAt(x, y, m) { const l = oGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))); if (l) for (const o of l) { const dx = x - o[0], dy = y - o[1], r = o[2] + m; if (dx * dx + dy * dy < r * r) return o; } return null; }
  // vero se entro m metri (al massimo 1) dalla superficie di un muro, di una siepe o di una recinzione
  function nearWall(x, y, m) { const l = wGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))); return !!l && l.some((w) => segDist(x, y, w[0], w[1]) < w[3] + m); }
  // quota della superficie disegnata in un punto, per appoggiarci gli oggetti: cordolo, linea della pista, ciclabile, altro
  function surface(x, y) { return Math.max(kerbHeight(pool, x, y), pathDist(x, y, true) < 0.15 ? 0.07 : pathDist(x, y) < 0.85 ? 0.05 : 0.02); }
  // Passo di Joker da (x, y): restituisce [x, y, fermo]. Lungo muri e auto scivola su un asse alla volta.
  // Attorno agli oggetti tondi gira, anche quando li prende in pieno: sono troppo sottili per la griglia di Odori.
  function move(x, y, mx, my) {
    if (!blocked(x + mx, y + my)) return [x + mx, y + my, false];
    const o = roundAt(x + mx, y + my, 0.15);
    if (o) {
      const ox = x - o[0], oy = y - o[1], d = Math.hypot(ox, oy) || 1, t = (my * ox - mx * oy) / d, k = Math.max(Math.abs(t), Math.hypot(mx, my) * 0.6);
      for (const s of t < 0 ? [-k, k] : [k, -k]) { // prima dal lato verso cui sta già andando
        const ax = ox - oy / d * s, ay = oy + ox / d * s, f = Math.max(1, (o[2] + 0.151) / Math.hypot(ax, ay)); if (!blocked(o[0] + ax * f, o[1] + ay * f)) return [o[0] + ax * f, o[1] + ay * f, false];
      }
    }
    if (!blocked(x + mx, y)) return [x + mx, y, false];
    if (!blocked(x, y + my)) return [x, y + my, false];
    return [x, y, true];
  }
  function placeAt(x, y) { let best = 32, name = ''; for (const p of CITY.places) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; name = p[2]; } } return name; }
  function streetAt(x, y) { const list = rGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))); let best = 14, name = ''; if (list) for (const s of list) { const d = segDist(x, y, s[0], s[1]); if (d < best) { best = d; name = s[2]; } } return name; }
  
  // mappa: tutta l'area disegnata una volta, poi ritagliata attorno a Joker
  const [BX0, BX1, BY0, BY1] = CITY.box, MS = 0.3, big = document.createElement('canvas'); big.width = (BX1 - BX0) * MS; big.height = (BY1 - BY0) * MS;
  { const g = big.getContext('2d'); g.fillStyle = '#eef0e6'; g.fillRect(0, 0, big.width, big.height); g.lineCap = g.lineJoin = 'round';
    const line = (p, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] - BX0) * MS, (BY1 - q[1]) * MS)); g.stroke(); };
    g.fillStyle = '#cfe0bd'; for (const a of CITY.green) { g.beginPath(); a.p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] - BX0) * MS, (BY1 - q[1]) * MS)); g.fill(); }
    for (const r of CITY.roads) line(r.p, Math.max(1.2, r.w * MS), '#b9bcb2'); line(CITY.route, 3.2, '#2f7fc0'); }

  // mappa: ritaglio attorno a Joker; marks(ctx, toMap) disegna punti in più (toMap converte x, y della città in pixel)
  function drawMap(ctx, px, py, heading, marks) {
    const S = ctx.canvas.width, span = 420 * MS, k = S / span;
    ctx.clearRect(0, 0, S, S); ctx.drawImage(big, (px - BX0) * MS - span / 2, (BY1 - py) * MS - span / 2, span, span, 0, 0, S, S);
    if (marks) marks(ctx, (x, y) => [S / 2 + (x - px) * MS * k, S / 2 - (y - py) * MS * k]);
    ctx.save(); ctx.translate(S / 2, S / 2); ctx.rotate(heading); ctx.fillStyle = '#8a4a2b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
  }
  const life = createLife(scene, CITY, { inBuilding, streetClear, blocked, nearWall, pathDist, posts, small, ...options });
  // richiamo unico per fotogramma: alberi, dettagli vicini, ombre a terra e passanti. actor = { x, y } di Joker, facoltativo
  function update(seconds, camera, actor) { updateTrees(seconds, camera); pool.update(camera); shade.update(camera); life.update(seconds, camera, actor); }
  return { updateTrees: update, agents: life.agents, blocked, near, nearWall, surface, move, inBuilding, streetAt, placeAt, segDist, drawMap, box: CITY.box };
}
