// Ombre a terra di edifici, alberi e auto, con contatto lungo i muri, tombini e rappezzi.
// Il suolo è coperto da tessere disegnate una volta sola quando Joker si avvicina: una tessera per fotogramma.
import * as THREE from '../three.module.min.js';
import { hash } from './kit.js?v=14';

const SIZE = 48, SX = -0.367, SY = 0.267;             // scostamento dell'ombra per metro di altezza (stesso sole di stage.js)
export function createShade(scene, { buildings, roads, trees, cars, walls, plain, radius, small }) {
  const px = small ? 256 : 512, k = px / SIZE, tiles = new Map(), geo = new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2);
  function draw(tx, ty) {
    const x0 = tx * SIZE, y1 = (ty + 1) * SIZE, c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d', { willReadFrequently: true }), X = (x) => (x - x0) * k, Y = (y) => (y1 - y) * k, b4 = [x0 - 12, ty * SIZE - 12, x0 + SIZE + 12, y1 + 12];
    const bl = buildings(...b4), tr = trees(...b4), ca = cars(...b4), wa = walls(...b4), rd = roads(...b4), path = (p, ox = 0, oy = 0) => { p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0] + ox), Y(q[1] + oy))); g.closePath(); };
    g.fillStyle = '#1b2233'; g.lineJoin = 'round';
    for (const b of bl) { const ox = SX * b.height, oy = SY * b.height, p = b.p; g.beginPath(); path(p, ox, oy); g.fill();
      for (let i = 0; i < p.length; i++) { const a = p[i], d = p[(i + 1) % p.length]; g.beginPath(); path([a, d, [d[0] + ox, d[1] + oy], [a[0] + ox, a[1] + oy]]); g.fill(); } }
    for (const [a, d, h] of wa) { const ox = SX * h, oy = SY * h; g.beginPath(); path([a, d, [d[0] + ox, d[1] + oy], [a[0] + ox, a[1] + oy]]); g.fill(); }
    // chiome: macchie di luce irregolari, non un disco
    for (const t of tr) { const s = t[2] || 5.5, n = Math.round(t[0] * 10), r = s * 0.34, cx = t[0] + SX * s * 0.62, cy = t[1] + SY * s * 0.62; for (let i = 0; i < 26; i++) { const a = hash(n, i) * 6.283, d = Math.sqrt(hash(n, i + 40)) * r; g.beginPath(); g.ellipse(X(cx + Math.cos(a) * d), Y(cy + Math.sin(a) * d), k * (0.22 + 0.34 * hash(n, i + 80)), k * (0.16 + 0.25 * hash(n, i + 90)), a, 0, 7); g.fill(); } }
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, px, px); g.globalCompositeOperation = 'source-over';
    for (const [a, b, r] of rd) { // bordo sporco, rappezzi e tombini sulla carreggiata, mai sulla pista né sulle strisce. I rappezzi sono più chiari dell'asfalto: scuri sembrerebbero l'ombra di un'auto che non c'è
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.5) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, n = Math.round(a[0] * 7 + a[1] * 3), P = (d, o) => [X(a[0] + ux * d - uy * o), Y(a[1] + uy * d + ux * o)];
      for (const s of [1, -1]) for (const [w, al] of [[0.9, 0.05], [0.35, 0.09]]) { g.strokeStyle = `rgba(38,32,26,${al})`; g.lineWidth = w * k; g.beginPath(); g.moveTo(...P(0, s * (r.w / 2 - w / 2 + 0.2))); g.lineTo(...P(l, s * (r.w / 2 - w / 2 + 0.2))); g.stroke(); }
      for (let d = 5 + hash(n, 1) * 9, i = 0; d < l - 2; d += 13 + hash(n, i + 2) * 16, i++) { const o = (hash(n, i + 30) - 0.5) * (r.w - 2), [x, y] = P(d, o); if (!plain(a[0] + ux * d - uy * o, a[1] + uy * d + ux * o)) continue; g.save(); g.translate(x, y); g.rotate(-Math.atan2(uy, ux));
        if (hash(n, i + 60) < 0.45) { g.fillStyle = 'rgba(20,20,22,.4)'; g.beginPath(); g.arc(0, 0, 0.42 * k, 0, 7); g.fill(); g.fillStyle = 'rgba(150,146,138,.5)'; g.beginPath(); g.arc(0, 0, 0.35 * k, 0, 7); g.fill(); g.fillStyle = 'rgba(40,40,42,.45)'; for (let v = -3; v <= 3; v++) g.fillRect(-0.24 * k, (v * 0.085 - 0.018) * k, 0.48 * k, 0.036 * k); }
        else { const w = (1 + hash(n, i + 70) * 2.6) * k, h = (0.6 + hash(n, i + 75)) * k; g.fillStyle = 'rgba(176,172,164,.2)'; g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = 'rgba(16,16,18,.34)'; g.lineWidth = 0.1 * k; g.strokeRect(-w / 2, -h / 2, w, h); } g.restore(); } }
    for (const b of bl) for (const [w, al] of [[2.2, 0.06], [1.2, 0.09], [0.5, 0.16]]) { g.strokeStyle = `rgba(24,20,22,${al})`; g.lineWidth = w * k; g.beginPath(); path(b.p); g.stroke(); }
    for (const [a, d, , e] of wa) for (const [w, al] of [[1.1, 0.08], [0.4, 0.16]]) { g.strokeStyle = `rgba(24,20,22,${al})`; g.lineWidth = (2 * e + w) * k; g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(d[0]), Y(d[1])); g.stroke(); }
    for (const t of tr) for (const [r, al] of [[0.75, 0.16], [0.42, 0.3]]) { g.fillStyle = `rgba(30,24,16,${al})`; g.beginPath(); g.arc(X(t[0]), Y(t[1]), r * k, 0, 7); g.fill(); }
    for (const q of ca) { g.save(); g.translate(X(q[0]), Y(q[1])); g.rotate(-Math.atan2(q[3], q[2])); for (const [w, h, al] of [[4.9, 2.4, 0.12], [4.5, 2.05, 0.2], [4, 1.6, 0.42]]) { g.fillStyle = `rgba(12,13,18,${al})`; g.beginPath(); g.ellipse(0, 0, w * k / 2, h * k / 2, 0, 0, 7); g.rect(-w * k * 0.42, -h * k * 0.42, w * k * 0.84, h * k * 0.84); g.fill(); } g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(x0 + SIZE / 2, 0.074, -(y1 - SIZE / 2)); m.renderOrder = -1; scene.add(m); return m;
  }
  let ready = false;
  return { update(camera) {
    const x = camera.position.x, y = -camera.position.z, cx = Math.floor(x / SIZE), cy = Math.floor(y / SIZE), n = Math.ceil(radius / SIZE), want = [], SEEN = radius + SIZE * 0.6;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const id = (cx + i) * 4096 + cy + j, d = Math.hypot((cx + i + 0.5) * SIZE - x, (cy + j + 0.5) * SIZE - y); if (d < SEEN && !tiles.has(id)) want.push([d, id, cx + i, cy + j]); }
    want.sort((a, b) => a[0] - b[0]); for (const w of ready ? want.slice(0, 1) : want) tiles.set(w[1], draw(w[2], w[3])); ready = true;
    for (const [id, m] of tiles) { const d = Math.hypot(m.position.x - x, -m.position.z - y); m.visible = d < SEEN; if (d > radius + SIZE * 2.5) { scene.remove(m); m.material.map.dispose(); m.material.dispose(); tiles.delete(id); } } // oltre SEEN la tessera è già nella nebbia: resta pronta ma non si disegna
  } };
}
