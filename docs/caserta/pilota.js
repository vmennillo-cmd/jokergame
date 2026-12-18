// Piloti automatici per provare i giochi di Caserta senza disegnare ogni fotogramma.
// Dalla console del gioco aperto in locale: (await import('/docs/caserta/pilota.js')).corsa(10)
// A parità di semi le partite sono ripetibili, quindi si possono confrontare due versioni.
// I record salvati nel browser tornano com'erano.
const DT = 1 / 60, G = () => window.__g, round = (v, n = 1) => +v.toFixed(n);

// il comando è relativo alla camera: su = avanti rispetto a dove guarda
function aim(tx, ty) { const s = G().st(), a = Math.atan2(tx - s.x, -(ty - s.y)) - s.yaw; steer(a); }
function steer(a) { G().inp.x = -Math.sin(a); G().inp.y = Math.cos(a); }

function games(n, seed, play) {
  const saved = { ...localStorage }, now = Date.now, out = [];
  try { for (let i = 0; i < n; i++) { Date.now = () => seed + i * 7919; G().start(); out.push({ seme: seed + i * 7919, ...play() }); } }
  finally { Date.now = now; G().inp.x = G().inp.y = 0; localStorage.clear(); for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v); }
  return out;
}
// dove si è fermato e da che lato è chiuso (0 = est, poi in senso antiorario ogni 45 gradi)
function stuck(s) { return { x: round(s.x), y: round(s.y), chiuso: G().blocked ? [0, 1, 2, 3, 4, 5, 6, 7].filter((k) => G().blocked(s.x + Math.cos(k * Math.PI / 4) * 0.4, s.y + Math.sin(k * Math.PI / 4) * 0.4)) : null }; }

export function corsa(n = 10, { schiva = true, seme = 1000 } = {}) {
  return games(n, seme, () => {
    let best = 0, since = 0, fermo = null;
    for (let i = 0; i < 60 * 310; i++) {
      const s = G().st(); if (!s.playing) break;
      if (s.prog > best + 1) { best = s.prog; since = i; } else if (i - since > 480) { fermo = stuck(s); break; }
      let [x, y, ux, uy] = G().routeAt(s.prog + 7);
      if (schiva) {
        const o = G().obstacles(); let hit = null;
        for (const q of [...o.cones, ...o.pigeons, ...o.puddles, ...o.bikes]) { const dx = q[0] - s.x, dy = q[1] - s.y, al = dx * ux + dy * uy, la = -dx * uy + dy * ux; if (al > 0 && al < 13 && Math.abs(la) < 2 && (!hit || al < hit[0])) hit = [al, la, q]; }
        if (hit) { // dal lato più comodo, a meno che lì ci sia un muro
          const r = (hit[2][2] || 0.6) + 1.3, side = (k) => [hit[2][0] - uy * k * r, hit[2][1] + ux * k * r], k = hit[1] > 0 ? -1 : 1, shut = ([a, b]) => [0, 0.25, 0.5, 0.75, 1].some((t) => G().blocked(s.x + (a - s.x) * t, s.y + (b - s.y) * t));
          [x, y] = !shut(side(k)) ? side(k) : !shut(side(-k)) ? side(-k) : [x, y];
        }
      }
      aim(x, y); G().step(DT, false);
    }
    const s = G().st(); return { t: round(s.time), porte: s.taken, saltate: s.missed, urti: s.hits, fermo };
  });
}

export function raccolta(n = 5, { seme = 1000 } = {}) {
  const R = G().route, cum = [0]; for (let i = 1; i < R.length; i++) cum.push(cum[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]));
  const at = (d) => { let i = 1; while (i < R.length - 1 && cum[i] < d) i++; const a = R[i - 1], b = R[i], t = Math.min(1, (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const project = (x, y, p) => { let best = 1e9, o = p; for (let i = 1; i < R.length; i++) { if (cum[i] < p - 30 || cum[i - 1] > p + 40) continue; const a = R[i - 1], b = R[i], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (d < best) { best = d; o = cum[i - 1] + t * Math.hypot(dx, dy); } } return o; };
  return games(n, seme, () => {
    let p = 0, last = [0, 0], since = 0, fermo = null;
    for (let i = 0; i < 60 * 305; i++) {
      const s = G().st(); if (!s.playing) break;
      if (Math.hypot(s.x - last[0], s.y - last[1]) > 1) { last = [s.x, s.y]; since = i; } else if (i - since > 360) { fermo = stuck(s); break; }
      p = project(s.x, s.y, p); let b = null, bd = 16; for (const o of G().bones()) if (!o.got) { const d = Math.hypot(o.x - s.x, o.y - s.y); if (d < bd) { bd = d; b = o; } }
      if (b) aim(b.x, b.y); else aim(...at(p + 7)); G().step(DT, false);
    }
    const s = G().st(); return { t: round(s.time), ossi: s.got, fermo };
  });
}

export function odori(n = 10, { seme = 1000 } = {}) {
  return games(n, seme, () => {
    let last = [0, 0], since = 0, fermo = null;
    for (let i = 0; i < 60 * 305; i++) {
      const s = G().st(); if (!s.playing) break;
      if (Math.hypot(s.x - last[0], s.y - last[1]) > 1) { last = [s.x, s.y]; since = i; } else if (i - since > 360) { const q = G().src(); fermo = { ...stuck(s), odore: [round(q.x), round(q.y)] }; break; }
      steer(G().hint() - s.yaw); G().step(DT, false);
    }
    const s = G().st(); return { t: round(s.time), odori: s.got, fermo };
  });
}

// Passanti, ciclisti e piccioni: segue la pista con una camera alle spalle di Joker, senza disegnare, e conta ciò che non deve succedere.
// Va bene da qualunque pagina, anche dal menu: costruisce una città a parte. ogni(t, chi è in scena, Joker) viene chiamata a ogni fotogramma.
export async function vita({ secondi = 240, passo = 1 / 30, velocita = 4, da = 0, seme = 11, ogni } = {}) {
  const THREE = await import('/shared/three.module.min.js'), { buildCity } = await import('/shared/city3d.js?v=14'), CITY = (await import('/shared/city.js')).default;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xffffff, 90, 420); const camera = new THREE.PerspectiveCamera(innerWidth < innerHeight ? 62 : 48, innerWidth / innerHeight, 0.1, 600), city = buildCity(scene, CITY, { seed: seme }), R = CITY.route.slice();
  // come nei giochi: via i tre vicoli ciechi del tracciato, dove Joker si girerebbe di colpo
  for (let i = 1; i < R.length - 1;) { const [a, b, c] = [R[i - 1], R[i], R[i + 1]], ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1]; if (ux * vx + uy * vy < -0.5 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) { R.splice(i, 1); i = Math.max(1, i - 1); } else i++; }
  const cum = [0]; for (let i = 1; i < R.length; i++) cum.push(cum[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]));
  const at = (d) => { let i = 1; while (i < R.length - 1 && cum[i] < d) i++; const a = R[i - 1], b = R[i], t = Math.min(1, (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const n = { fotogrammi: 0, passantiInVista: 0, conCiclistaVicino: 0, ciclistiDiversi: 0, apparsi: [], spariti: [], salti: [], urti: [], addosso: [], coperto: [], sovrapposti: 0, conPiccioni: 0, voliVicini: 0, piccioniApparsi: [], msMedio: 0 }, was = new Map(), wings = new Map(), P = new THREE.Vector3();
  const framed = (x, y, z) => { P.set(x, z + 0.12, -y).project(camera); return Math.abs(P.x) < 1 && Math.abs(P.y) < 1 && P.z < 1; }; let yaw = null, seen = new Set(), ms = 0;
  const episode = (map, list, q, hit, first, next) => { const e = map.get(q); if (hit && !e) { map.set(q, first); list.push(first); } else if (hit) next(e); else if (hit === false) map.delete(q); }, inside = new Map(), close = new Map(), front = new Map(); // urti: fotogrammi dentro un ostacolo; addosso: distanza minima da Joker; coperto: secondi fra la camera e Joker
  const far2 = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - dx * k, py - ay - dy * k); };
  // il corpo (mezzo metro di larghezza, la bici lunga 1,7 m) taglia la linea che va dalla camera alla schiena di Joker
  const covers = (q, L, x, y) => { const X = camera.position.x, Y = -camera.position.z, ex = X + (x - X) * 0.88, ey = Y + (y - Y) * 0.88, hx = Math.sin(q.yaw) * L, hy = -Math.cos(q.yaw) * L, ax = q.x - hx, ay = q.y - hy, bx = q.x + hx, by = q.y + hy, side = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
    if (side(X, Y, ex, ey, ax, ay) * side(X, Y, ex, ey, bx, by) < 0 && side(ax, ay, bx, by, X, Y) * side(ax, ay, bx, by, ex, ey) < 0) return true; return Math.min(far2(ax, ay, X, Y, ex, ey), far2(bx, by, X, Y, ex, ey), far2(X, Y, ax, ay, bx, by), far2(ex, ey, ax, ay, bx, by)) < 0.25; };
  for (let t = 0; t < secondi; t += passo) {
    const d = Math.min(cum.at(-1) - 10, da + t * velocita), [x, y] = at(d), [a, b] = at(d + 8), want = Math.atan2(a - x, b - y); yaw = yaw === null ? want : yaw + Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * Math.min(1, passo * 2.2);
    camera.position.set(x - Math.sin(yaw) * 3.05, 1.57, -(y - Math.cos(yaw) * 3.05)); camera.lookAt(x + Math.sin(yaw) * 1.3, 0.39, -(y + Math.cos(yaw) * 1.3)); camera.updateMatrixWorld();
    const t0 = performance.now(); city.updateTrees(t, camera, { x, y }); const took = performance.now() - t0; ms += took; if (t > 1) n.msMassimo = round(Math.max(n.msMassimo || 0, took), 1); n.fotogrammi++; n.passanti = city.agents().total; n.massimoVicini = Math.max(n.massimoVicini || 0, city.agents().people.length);
    ogni?.(t, city.agents(), { x, y }); const { people, riders, birds, hidden } = city.agents(), now = new Map(), far = (q) => Math.hypot(q.x - camera.position.x, q.y + camera.position.z); let vicino = false, vis = 0;
    for (const [list, kind, top] of [[people, 'passante', 1.6], [riders, 'ciclista', 5.2]]) for (const q of list) {
      now.set(q, [q.x, q.y, kind]); const old = was.get(q), e = far(q);
      if (old) { const j = Math.hypot(q.x - old[0], q.y - old[1]); if (j > top * passo * 1.05 + 1e-3) n.salti.push([kind, round(t), round(j, 2)]); } else if (t > 1 && e < scene.fog.far - 1 && !hidden(q.x, q.y)) n.apparsi.push([kind, round(t), round(e)]);
      if (!hidden(q.x, q.y)) { if (kind === 'passante') { n.passantiInVista++; vis++; } else { seen.add(q); if (e < 45) vicino = true; } }
      const j = Math.hypot(q.x - x, q.y - y); episode(close, n.addosso, q, j < 0.6 ? true : j > 2 ? false : null, [kind, round(t), round(j, 2)], (o) => { o[2] = Math.min(o[2], round(j, 2)); });
      episode(front, n.coperto, q, e < 6 && covers(q, kind === 'ciclista' ? 0.85 : 0, x, y), [kind, round(t), round(passo, 2)], (o) => { o[2] = round(o[2] + passo, 2); });
      episode(inside, n.urti, q, city.blocked(q.x, q.y), [kind, round(t), round(q.x), round(q.y), round(e), 1], (o) => { o[5]++; }); }
    for (const [q, [X, Y, kind]] of was) if (!now.has(q) && Math.hypot(X - camera.position.x, Y + camera.position.z) < scene.fog.far - 1 && !hidden(X, Y)) n.spariti.push([kind, round(t), round(Math.hypot(X - camera.position.x, Y + camera.position.z))]);
    // piccioni: in vista entro 30 m, voli partiti vicino a Joker, e comparse o sparizioni dentro l'inquadratura
    let pigeon = false; for (const b of birds) if (framed(b.x, b.y, b.z) && !hidden(b.x, b.y) && far(b) < 30) { pigeon = true; break; } if (pigeon) n.conPiccioni++;
    for (const b of birds) { const o = wings.get(b); if (o ? Math.hypot(b.x - o[0], b.y - o[1], b.z - o[2]) > 13 * passo + 0.02 : t > 1) if ((framed(b.x, b.y, b.z) && !hidden(b.x, b.y)) || (o && framed(...o) && !hidden(o[0], o[1]))) n.piccioniApparsi.push([round(t), round(far(b)), b.kind]); if (o && o[3] < 0 && b.fly >= 0 && Math.hypot(b.x - x, b.y - y) < 8) n.voliVicini++; }
    for (const [b, o] of wings) if (!birds.includes(b) && framed(...o) && !hidden(o[0], o[1])) n.piccioniApparsi.push([round(t), 'sparito']); wings.clear(); for (const b of birds) wings.set(b, [b.x, b.y, b.z, b.fly]);
    for (let i = 0; i < people.length; i++) for (let j = 0; j < i; j++) if (Math.hypot(people[i].x - people[j].x, people[i].y - people[j].y) < 0.35) n.sovrapposti++;
    n.massimoInVista = Math.max(n.massimoInVista || 0, vis); if (vicino) n.conCiclistaVicino++; was.clear(); for (const [q, v] of now) was.set(q, v);
  }
  n.passantiInVista = round(n.passantiInVista / n.fotogrammi); n.conCiclistaVicino = Math.round(100 * n.conCiclistaVicino / n.fotogrammi) + '%'; n.conPiccioni = Math.round(100 * n.conPiccioni / n.fotogrammi) + '%'; n.ciclistiDiversi = seen.size; n.msMedio = round(ms / n.fotogrammi, 2); return n;
}
