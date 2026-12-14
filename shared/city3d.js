// Caserta in 3D dai dati di shared/city.js (OpenStreetMap: x = est, y = nord, in metri; nel mondo 3D Z = -y).
// buildCity(scene, CITY) aggiunge alla scena strade, edifici, alberi, auto, persone e insegne,
// e restituisce le funzioni per muoversi in città e disegnare la mappa.
import {addTrees} from '../games/passeggiata/trees.js?v=11';
import * as THREE from './three.module.min.js';

export function buildCity(scene, CITY) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.MeshStandardMaterial({ color: 0xb7b1a2, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const hash = (a, b) => { let h = Math.imul(a * 73856093 ^ b * 19349663, 2654435761) >>> 0; return (h % 10007) / 10007; };
  const col = new THREE.Color();
  function addMesh(P, C, UV, mat, shadow) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    if (UV) g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = !!shadow; scene.add(m); return m;
  }
  const FOOT = { cycleway: [0xb5533c, 0.05], footway: [0xc4bfb2, 0.03], path: [0xc4bfb2, 0.03], pedestrian: [0xcbc4b3, 0.03], track: [0xa89f8a, 0.03] };
  { // a terra: marciapiedi, carreggiate, mezzeria, strisce pedonali, prati, linea della pista
    const P = [], C = [];
    const quad = (ax, ay, bx, by, w, y, c, ext = 1) => {
      let dx = bx - ax, dy = by - ay; const l = Math.hypot(dx, dy); if (l < 0.05) return; dx /= l; dy /= l;
      const e = w * 0.5, nx = -dy * e, ny = dx * e, x = e * ext; ax -= dx * x; ay -= dy * x; bx += dx * x; by += dy * x; col.setHex(c);
      const v = [[ax + nx, ay + ny], [ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny]];
      for (const i of [0, 1, 2, 0, 2, 3]) { P.push(v[i][0], y, -v[i][1]); C.push(col.r, col.g, col.b); }
    };
    for (const g of CITY.green) for (const f of THREE.ShapeUtils.triangulateShape(g.p.map((q) => new THREE.Vector2(q[0], q[1])), [])) { col.setHex(g.k === 'p' ? 0x7fae62 : 0x8fb56c);
      const t = [g.p[f[0]], g.p[f[1]], g.p[f[2]]], cw = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) < 0;
      for (const q of cw ? t : [t[0], t[2], t[1]]) { P.push(q[0], 0.006, -q[1]); C.push(col.r, col.g, col.b); } }
    for (const r of CITY.roads) if (!FOOT[r.t] && r.t !== 'service') for (let i = 0; i + 1 < r.p.length; i++) { quad(r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1], r.w + 3.6, 0.012, 0xcdc9be); quad(r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1], r.w + 0.5, 0.016, 0x8e8b84); }
    for (const r of CITY.roads) { const k = FOOT[r.t] || [0x5f6368, 0.02]; for (let i = 0; i + 1 < r.p.length; i++) quad(r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1], r.t === 'cycleway' ? 1.7 : r.w, k[1], k[0], r.t === 'cycleway' ? 0.3 : 1); }
    for (const r of CITY.roads) if (r.t === 'secondary' || r.t === 'tertiary') { let acc = 0;
      for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.1) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
        for (let d = (8 - acc % 8) % 8; d + 3 < l; d += 8) quad(a[0] + ux * d, a[1] + uy * d, a[0] + ux * (d + 3), a[1] + uy * (d + 3), 0.14, 0.04, 0xe6e2d6, 0); acc += l; } }
    for (const [x, y, a] of CITY.cross) { const ux = Math.cos(a), uy = Math.sin(a); for (let i = -3; i <= 3; i++) { const cx = x - uy * i * 1.0, cy = y + ux * i * 1.0; quad(cx - ux * 1.6, cy - uy * 1.6, cx + ux * 1.6, cy + uy * 1.6, 0.5, 0.045, 0xece8dc, 0); } }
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
    const uv=new Float32Array(P.length*2/3);
    for(let i=0,j=0;i<P.length;i+=3){uv[j++]=P[i]/5;uv[j++]=P[i+2]/5}
    addMesh(P, C, uv, new THREE.MeshStandardMaterial({ color:new THREE.Color(1.33,1.33,1.33),map:grain,vertexColors:true,roughness:1 }),true);
  }
  const CELL = 30, bGrid = new Map(), rGrid = new Map(), cGrid = new Map(), rAll = new Map();
  const key = (cx, cy) => cx * 4096 + cy;
  const put = (grid, x0, y0, x1, y1, v) => { for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) { const k = key(cx, cy); (grid.get(k) || grid.set(k, []).get(k)).push(v); } };
  for (const r of CITY.roads) if (r.t !== 'footway' && r.t !== 'path') for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1]; put(rAll, Math.min(a[0], b[0]) - 8, Math.min(a[1], b[1]) - 8, Math.max(a[0], b[0]) + 8, Math.max(a[1], b[1]) + 8, [a, b, r]); }
  function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
  { // edifici: facciate con finestre, persiane e balconi; piano terra con vetrine e portoni; tetto piatto
    const floor = (sh, balc, wide) => tex(256, 256, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#d5d2cb'; g.fillRect(0, 0, 256, 9);
      const x0 = wide ? 56 : 92, w = wide ? 144 : 72, y0 = balc ? 68 : 84, h = balc ? 128 : 96;
      if (sh) { g.fillStyle = sh; g.fillRect(x0 - 30, y0 - 2, 24, h + 4); g.fillRect(x0 + w + 6, y0 - 2, 24, h + 4); }
      g.fillStyle = '#e4e1da'; g.fillRect(x0 - 6, y0 - 6, w + 12, h + 12); g.fillStyle = wide ? '#55697a' : '#46586a'; g.fillRect(x0, y0, w, h);
      g.fillStyle = '#e4e1da'; for (let k = 1; k < (wide ? 3 : 2); k++) g.fillRect(x0 + (w * k) / (wide ? 3 : 2) - 2, y0, 4, h);
      if (balc) { g.fillStyle = '#b9b6ae'; g.fillRect(x0 - 42, 226, w + 84, 9); g.fillStyle = '#3d3d3d'; g.fillRect(x0 - 42, 186, w + 84, 4); for (let x = x0 - 40; x < x0 + w + 42; x += 11) g.fillRect(x, 186, 3, 42); }
      else { g.fillStyle = '#cfccc4'; g.fillRect(x0 - 10, y0 + h + 6, w + 20, 7); } });
    const floors = [floor('#5f7658', true, false), floor('#7a5a3c', false, false), floor(null, true, true), floor('#5f7658', false, false), floor('#8a8f94', true, false)];
    const gBase = (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#c9c6be'; g.fillRect(0, 232, 512, 24); g.fillStyle = '#d5d2cb'; g.fillRect(0, 0, 512, 8); };
    const door = (g, cx, c) => { g.fillStyle = '#d9d2c2'; g.beginPath(); g.moveTo(cx - 62, 256); g.lineTo(cx - 62, 110); g.arc(cx, 110, 62, Math.PI, 0); g.lineTo(cx + 62, 256); g.fill();
      g.fillStyle = c; g.beginPath(); g.moveTo(cx - 50, 256); g.lineTo(cx - 50, 112); g.arc(cx, 112, 50, Math.PI, 0); g.lineTo(cx + 50, 256); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(cx - 2, 66, 4, 190); };
    const grounds = [
      tex(512, 256, (g) => { gBase(g); g.fillStyle = '#a8463c'; g.fillRect(22, 36, 212, 30); g.fillStyle = '#e4e1da'; g.fillRect(26, 66, 204, 168); g.fillStyle = '#3c4c58'; g.fillRect(34, 74, 188, 152); g.fillStyle = '#e4e1da'; g.fillRect(150, 74, 6, 152); door(g, 384, '#5b4232'); }),
      tex(512, 256, (g) => { gBase(g); g.fillStyle = '#2f6b4f'; g.fillRect(22, 36, 212, 30); g.fillStyle = '#e4e1da'; g.fillRect(26, 66, 204, 168); g.fillStyle = '#3c4c58'; g.fillRect(34, 74, 90, 152); g.fillRect(132, 74, 90, 152);
        g.fillStyle = '#8f949a'; g.fillRect(296, 70, 176, 186); g.fillStyle = '#7b8086'; for (let y = 78; y < 256; y += 14) g.fillRect(296, y, 176, 3); }),
      tex(512, 256, (g) => { gBase(g); for (const cx of [128, 384]) { g.fillStyle = '#e4e1da'; g.fillRect(cx - 50, 70, 100, 120); g.fillStyle = '#46586a'; g.fillRect(cx - 42, 78, 84, 104); g.fillStyle = '#3d3d3d'; for (let x = cx - 40; x < cx + 42; x += 12) g.fillRect(x, 78, 3, 104); g.fillRect(cx - 42, 128, 84, 3); } }),
      tex(512, 256, (g) => { gBase(g); g.fillStyle = '#2d4f7a'; g.fillRect(22, 36, 212, 30); g.fillStyle = '#e4e1da'; g.fillRect(26, 66, 204, 168); g.fillStyle = '#3c4c58'; g.fillRect(34, 74, 188, 152); door(g, 384, '#3f5a44'); })];
    const mk = () => ({ P: [], C: [], V: [] }), Us = floors.map(mk), Gs = grounds.map(mk), Rf = { P: [], C: [] };
    const WALL = [0xf0d894, 0xeccb8a, 0xe9b98c, 0xf2e6cf, 0xe7c7b3, 0xf0c27e, 0xe3d9c6, 0xf4dfae, 0xdcc3a2, 0xf1ede2], ROOF = [0xa5644a, 0x9a8f85, 0xb07a5c, 0x8f8a84];
    const wallQuad = (o, a, c, y0, y1, u1, v1, k) => { const X = [[a[0], y0, -a[1], 0, 0], [c[0], y0, -c[1], u1, 0], [c[0], y1, -c[1], u1, v1], [a[0], y1, -a[1], 0, v1]];
      for (const i of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) { o.P.push(X[i][0], X[i][1], X[i][2]); o.C.push(k.r, k.g, k.b); o.V.push(X[i][3], X[i][4]); } };
    CITY.bld.forEach((b, bi) => {
      const p = b.p, n = p.length, h = b.h ? Math.max(3.4, b.h) : 3.2 + 3.1 * (1 + Math.floor(hash(bi, 7) * 4)), r1 = hash(bi, 1);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      b.box = [x0, y0, x1, y1]; put(bGrid, x0, y0, x1, y1, b);
      const wc = new THREE.Color(WALL[Math.floor(r1 * WALL.length)]).multiplyScalar(0.9 + 0.1 * hash(bi, 3)), gc = wc.clone().multiplyScalar(0.86), small = (x1 - x0) * (y1 - y0) < 60, hg = Math.min(3.2, h), U = Us[Math.floor(hash(bi, 13) * Us.length)], big = (x1 - x0) * (y1 - y0) > 500, Gd = Gs[big ? (hash(bi, 17) < 0.5 ? 0 : 3) : Math.floor(hash(bi, 17) * Gs.length)];
      for (let i = 0; i < n; i++) { const a = p[i], c = p[(i + 1) % n], len = Math.hypot(c[0] - a[0], c[1] - a[1]), m = small || len < 1.7 ? 0 : Math.max(1, Math.round(len / 3.2));
        wallQuad(Gd, a, c, 0, hg, m / 2, m ? 1 : 0, gc); if (h > hg) wallQuad(U, a, c, hg, h, m, m ? (h - hg) / 3.1 : 0, wc); }
      const rc = new THREE.Color(ROOF[Math.floor(hash(bi, 5) * ROOF.length)]);
      for (const f of THREE.ShapeUtils.triangulateShape(p.map((q) => new THREE.Vector2(q[0], q[1])), [])) for (const i of [0, 1, 2, 0, 2, 1]) { const q = p[f[i]]; Rf.P.push(q[0], h, -q[1]); Rf.C.push(rc.r, rc.g, rc.b); }
    });
    // muri, recinzioni e siepi (il muro del Macrico è più alto, color tufo)
    const WK = { m: [3.2, 0xcbb682], w: [2.2, 0xd6cab0], h: [1.2, 0x5f8a4b], f: [1.5, 0x8d9296] };
    for (const w of CITY.walls) { const [hh, c] = WK[w.k]; col.setHex(c); for (let i = 0; i + 1 < w.p.length; i++) { const a = w.p[i], b = w.p[i + 1], X = [[a[0], 0, -a[1]], [b[0], 0, -b[1]], [b[0], hh, -b[1]], [a[0], hh, -a[1]]];
      for (const j of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) { Rf.P.push(X[j][0], X[j][1], X[j][2]); Rf.C.push(col.r, col.g, col.b); } } }
    Us.forEach((o, i) => o.P.length && addMesh(o.P, o.C, o.V, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: floors[i] })));
    Gs.forEach((o, i) => o.P.length && addMesh(o.P, o.C, o.V, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: grounds[i] })));
    addMesh(Rf.P, Rf.C, null, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  }
  function inst(geo, mat, list, colors) { const im = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D();
    list.forEach((o, i) => { d.position.set(o[0], o[1], o[2]); d.rotation.set(0, o[3] || 0, 0); d.scale.set(o[4] || 1, o[5] || o[4] || 1, o[4] || 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix); if (colors) im.setColorAt(i, col.setHex(colors[i])); });
    scene.add(im); return im; }
  let updateTrees;
  { // alberi, lampioni, auto parcheggiate
    const T = CITY.trees.filter((t) => !inBuilding(t[0], t[1])), tGrid = new Map();
    for (const t of T) put(tGrid, t[0], t[1], t[0], t[1], t);
    const treeNear = (x, y) => { for (let cx = -1; cx <= 1; cx++) for (let cy = -1; cy <= 1; cy++) { const l = tGrid.get(key(Math.floor(x / CELL) + cx, Math.floor(y / CELL) + cy)); if (l) for (const t of l) if (Math.hypot(t[0] - x, t[1] - y) < 7) return true; } return false; };
    // viali alberati: dove la mappa non segna alberi li pianto ai due lati delle vie principali
    CITY.roads.forEach((r, ri) => { if (r.t !== 'secondary' && r.t !== 'tertiary') return; let acc = 0;
      for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.1) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
        for (let d = (14 - acc % 14) % 14; d < l; d += 14) for (const sd of [1, -1]) { const o = sd * (r.w / 2 + 2.3), x = a[0] + ux * d - uy * o, y = a[1] + uy * d + ux * o;
          if (!inBuilding(x, y) && !treeNear(x, y) && streetClear(x, y, r)) { const t = [x, y]; T.push(t); put(tGrid, x, y, x, y, t); } } acc += l; } });
    const mobile=matchMedia('(pointer:coarse)').matches;
    const radius=mobile?92:136;
    scene.fog.near=radius*.21;
    scene.fog.far=radius-10;
    updateTrees=addTrees(scene,T.map(([x,y],i)=>({
      x,y:0,z:-y,kind:hash(i,8)<.14?'cypress':'oak',size:4.7+hash(i,11)*2.7
    })),true,radius);
    // niente auto sopra la pista, le ciclabili o i passaggi pedonali
    const keep = new Map(), keepSeg = (p) => { for (let i = 0; i + 1 < p.length; i++) put(keep, Math.min(p[i][0], p[i + 1][0]) - 4, Math.min(p[i][1], p[i + 1][1]) - 4, Math.max(p[i][0], p[i + 1][0]) + 4, Math.max(p[i][1], p[i + 1][1]) + 4, [p[i], p[i + 1]]); };
    keepSeg(CITY.route); for (const r of CITY.roads) if (FOOT[r.t]) keepSeg(r.p);
    const clear = (x, y) => { const l = keep.get(key(Math.floor(x / CELL), Math.floor(y / CELL))); if (l) for (const q of l) if (segDist(x, y, q[0], q[1]) < 3.4) return false; return true; };
    const lamps = [], heads = [], cars = [], cabs = [], cc = [], wheels = [], legs = [], torsos = [], headsP = [], tc = [], SHIRT = [0xc94f4f, 0x2f5d8a, 0xe8e3d6, 0x3f7a57, 0xd9a441, 0x6b5b95, 0x2b2f36, 0xd77a61], PAINT = [0xdcdcdc, 0x2b2f36, 0x8d9299, 0xb3272d, 0x2f5d8a, 0xf2f0ea, 0x55585c, 0x6b7f5a];
    CITY.roads.forEach((r, ri) => { const main = r.t === 'secondary' || r.t === 'tertiary', park = main || r.t === 'residential' || r.t === 'unclassified'; if (!park) return; let acc = 0;
      for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.1) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, ang = Math.atan2(uy, ux);
        if (main) for (let d = (30 - acc % 30) % 30; d < l; d += 30) { const x = a[0] + ux * d - uy * (r.w / 2 + 1.2), y = a[1] + uy * d + ux * (r.w / 2 + 1.2); if (!inBuilding(x, y)) { lamps.push([x, 3, -y]); heads.push([x - (-uy) * 0.5, 6, -(y - ux * 0.5), ang]); } }
        for (let d = 9; d + 9 < l; d += 6.2) { const hsh = hash(ri * 131 + i, Math.round(d)); if (hsh > 0.38) continue; const side = hsh > 0.19 ? 1 : -1, off = side * (r.w / 2 - 1.05), x = a[0] + ux * d - uy * off, y = a[1] + uy * d + ux * off; if (!clear(x, y) || inBuilding(x, y)) continue;
          cars.push([x, 0.72, -y, ang]); cabs.push([x, 1.36, -y, ang]); for (const [wa, ws] of [[1.3, 0.8], [1.3, -0.8], [-1.3, 0.8], [-1.3, -0.8]]) wheels.push([x + ux * wa - uy * ws, 0.32, -(y + uy * wa + ux * ws), ang]); cc.push(PAINT[Math.floor(hash(ri + i, Math.round(d) + 5) * PAINT.length)]); put(cGrid, x - 2.4, y - 2.4, x + 2.4, y + 2.4, [x, y, ux, uy]); }
        // persone ferme o a passeggio sui marciapiedi
        for (let d = 6; d < l; d += 11) { const hp = hash(ri * 977 + i, Math.round(d) + 3); if (hp > 0.16) continue; const sd = hp > 0.08 ? 1 : -1, o = sd * (r.w / 2 + 1.1), x = a[0] + ux * d - uy * o, y = a[1] + uy * d + ux * o;
          if (inBuilding(x, y) || !streetClear(x, y, r)) continue; const k = 0.92 + 0.16 * hash(ri, Math.round(d)), ry = hash(i, Math.round(d)) * 6.28;
          legs.push([x, 0.42 * k, -y, ry, k]); torsos.push([x, 1.13 * k, -y, ry, k]); headsP.push([x, 1.6 * k, -y, ry, k]); tc.push(SHIRT[Math.floor(hash(ri + 7, i * 31 + Math.round(d)) * SHIRT.length)]); }
        acc += l; } });
    inst(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 7, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 1 }), wheels);
    inst(new THREE.BoxGeometry(0.34, 0.84, 0.22), new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 1 }), legs);
    inst(new THREE.BoxGeometry(0.42, 0.6, 0.26), new THREE.MeshStandardMaterial({ roughness: 1 }), torsos, tc);
    inst(new THREE.SphereGeometry(0.13, 6, 4), new THREE.MeshStandardMaterial({ color: 0xd9b08c, roughness: 1 }), headsP);
    inst(new THREE.CylinderGeometry(0.06, 0.09, 6, 4, 1, true), new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 1 }), lamps);
    inst(new THREE.BoxGeometry(0.3, 0.12, 1.1), new THREE.MeshStandardMaterial({ color: 0x3a3e43, roughness: 1 }), heads);
    inst(new THREE.BoxGeometry(4.1, 0.7, 1.75), new THREE.MeshStandardMaterial({ roughness: 0.5 }), cars, cc);
    inst(new THREE.BoxGeometry(2.3, 0.62, 1.62), new THREE.MeshStandardMaterial({ color: 0x9fb2c0, roughness: 0.25 }), cabs);
  }
  for (const r of CITY.roads) if (r.n) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1]; put(rGrid, Math.min(a[0], b[0]) - 12, Math.min(a[1], b[1]) - 12, Math.max(a[0], b[0]) + 12, Math.max(a[1], b[1]) + 12, [a, b, r.n]); }
  function inBuilding(x, y) {
    const list = bGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))); if (!list) return false;
    for (const b of list) { const bx = b.box; if (x < bx[0] || x > bx[2] || y < bx[1] || y > bx[3]) continue; const p = b.p; let ins = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) ins = !ins;
      if (ins) return true; }
    return false;
  }
  function segDist(x, y, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); }
  // vero se il punto non cade sulla carreggiata di un'altra strada (per non piantare alberi e persone agli incroci)
  function streetClear(x, y, own) { const l = rAll.get(key(Math.floor(x / CELL), Math.floor(y / CELL))); if (l) for (const q of l) if (q[2] !== own && segDist(x, y, q[0], q[1]) < q[2].w / 2 + 0.6) return false; return true; }
  { const COLS = 8, CW = 256, CH = 56, rows = Math.ceil(CITY.places.length / COLS), P = [], V = [], SIGN = ['#a8463c', '#2f6b4f', '#2d4f7a', '#3a3a3a', '#8a5a2b'];
    const t = tex(COLS * CW, rows * CH, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; CITY.places.forEach((p, i) => { const x = (i % COLS) * CW, y = Math.floor(i / COLS) * CH;
      g.fillStyle = SIGN[i % SIGN.length]; g.fillRect(x + 2, y + 2, CW - 4, CH - 4); g.fillStyle = '#fff'; let fs = 26; g.font = `700 ${fs}px system-ui,sans-serif`; while (g.measureText(p[2]).width > CW - 20 && fs > 12) { fs -= 2; g.font = `700 ${fs}px system-ui,sans-serif`; } g.fillText(p[2], x + CW / 2, y + CH / 2 + 1); }); });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    CITY.places.forEach((p, i) => { const l = rAll.get(key(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL))); let best = 60, nx = 0, ny = 0; if (l) for (const q of l) { const a = q[0], b = q[1], dx = b[0] - a[0], dy = b[1] - a[1], tt = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), cx = a[0] + dx * tt - p[0], cy = a[1] + dy * tt - p[1], d = Math.hypot(cx, cy); if (d < best && d > 0.5) { best = d; nx = cx / d; ny = cy / d; } }
      if (best >= 60) return; let x = p[0], y = p[1], n = 0; while (inBuilding(x, y) && n++ < 40) { x += nx * 0.5; y += ny * 0.5; } if (n === 0 || n > 40) return; x += nx * 0.12; y += ny * 0.12;
      const tx = -ny * 1.5, ty = nx * 1.5, u0 = (i % COLS) / COLS, u1 = u0 + 1 / COLS, v1 = 1 - Math.floor(i / COLS) / rows, v0 = v1 - 1 / rows, X = [[x - tx, 3.0, -(y - ty), u1, v0], [x + tx, 3.0, -(y + ty), u0, v0], [x + tx, 3.66, -(y + ty), u0, v1], [x - tx, 3.66, -(y - ty), u1, v1]];
      for (const j of [0, 1, 2, 0, 2, 3]) { P.push(X[j][0], X[j][1], X[j][2]); V.push(X[j][3], X[j][4]); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }))); window.__signs = P.length / 18; }
  function blocked(x, y) { if (inBuilding(x, y)) return true; const list = cGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL)));
    if (list) for (const c of list) { const dx = x - c[0], dy = y - c[1], along = dx * c[2] + dy * c[3], side = -dx * c[3] + dy * c[2]; if (Math.abs(along) < 2.25 && Math.abs(side) < 1.05) return true; } return false; }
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
  return { updateTrees, blocked, inBuilding, streetAt, placeAt, segDist, drawMap, box: CITY.box };
}
