// Passanti, ciclisti e piccioni attorno a Joker. Sono scena: non fermano Joker e non cambiano le regole dei giochi.
// I passanti vanno da un marciapiede all'altro tenendo la destra e girano attorno al cane; i ciclisti seguono la rete delle strade;
// i piccioni si scansano e tornano a terra più in là. Chi entra o esce di scena lo fa dove la camera non vede.
import * as THREE from '../three.module.min.js';
import { hash, pick, paint, texture } from './kit.js?v=14';
import { CENTRES } from './luoghi.js?v=14';
import { personParts, createCyclist, pigeonParts, THIGH, SHIN, HIP } from './figures.js?v=14';

const CLOTHES = [0xa84842, 0x35597e, 0xdcd6c6, 0x4b765a, 0xc9963f, 0x675b86, 0x2d3138, 0xbf6f58, 0x8a9aa6], PANTS = [0x2c3442, 0x3f4650, 0x6d5f4d, 0x23262b, 0x56627a, 0x9a8d76];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, m) => Math.max(-m, Math.min(m, v)), move = (v, to, d) => v + clamp(to - v, d);

export function createLife(scene, CITY, { inBuilding, streetClear, blocked, pathDist, small, cyclists = true, pigeons = true }) {
  const m = new THREE.Matrix4(), root = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
  const MAXP = small ? 24 : 48, FAR = scene.fog ? scene.fog.far : 120;   // persone disegnate insieme al massimo, e distanza oltre cui la foschia copre tutto
  function batch(geo, n, mat = paint()) { const b = new THREE.InstancedMesh(geo, mat, n); b.count = 0; b.frustumCulled = false; b.receiveShadow = true; b.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); scene.add(b); return b; }
  const add = (b, matrix, color = 0xffffff) => { b.setMatrixAt(b.count, matrix); b.setColorAt(b.count++, c.set(color)); }, flush = (b) => { b.visible = b.count > 0; b.instanceMatrix.needsUpdate = b.instanceColor.needsUpdate = true; };
  const part = (b, x, y, z, rx, rz, color, scale = one) => add(b, m.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, 0, rz)), scale).premultiply(root), color);

  // la camera: dove sta, dove guarda e quanto è largo il suo campo
  const eye = { x: 0, y: 0, fx: 0, fy: 1, cos: 0 };
  const inView = (x, y, d) => ((x - eye.x) * eye.fx + (y - eye.y) * eye.fy) / (d || 1) > eye.cos;
  function hidden(x, y) { const dx = x - eye.x, dy = y - eye.y, d = Math.hypot(dx, dy); if (d > FAR || !inView(x, y, d)) return true; // nella nebbia, fuori campo o dietro un edificio
    for (let k = 3; k < d; k += 2.5) if (inBuilding(eye.x + dx * k / d, eye.y + dy * k / d)) return true; return false; }
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // tratti di marciapiede liberi: lontani da muri, incroci e pista
  const people = [], ends = new Map(), END = 14, endKey = (x, y) => Math.floor(x / END) * 4096 + Math.floor(y / END);
  const room = (x, y, m) => !blocked(x, y) && !inBuilding(x + m, y) && !inBuilding(x - m, y) && !inBuilding(x, y + m) && !inBuilding(x, y - m);
  const shops = new Map(), near40 = (x, y) => { let n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += shops.get(Math.floor(x / 25 + i) * 4096 + Math.floor(y / 25 + j)) || 0; return n; };
  for (const p of CITY.places) { const k = Math.floor(p[0] / 25) * 4096 + Math.floor(p[1] / 25); shops.set(k, (shops.get(k) || 0) + 1); } for (const [x, y] of CENTRES) { const k = Math.floor(x / 25) * 4096 + Math.floor(y / 25); shops.set(k, (shops.get(k) || 0) + 6); }
  function strip(x, y, ux, uy, len, h, sd, narrow) {
    const st = { x, y, ux, uy, len, keep: narrow ? 0.16 : 0.3, link: [] }, busy = near40(x + ux * len / 2, y + uy * len / 2), gap = busy > 5 ? 8 : busy > 1 ? 16 : 34; // una persona ogni tot metri: di più dove ci sono negozi
    for (const f of [0, 1]) { const X = x + ux * len * f, Y = y + uy * len * f, k = endKey(X, Y); (ends.get(k) || ends.set(k, []).get(k)).push([st, f, X, Y]); }
    for (let n = 0; n * gap < len; n++) { const a = h(n, 1); if (a > 0.7 * Math.min(1, (len - n * gap) / gap + 0.1)) continue; const at = Math.min(len, (n + 0.15 + 0.7 * h(n, 2)) * gap), stand = a < 0.1, e = a > 0.3 ? 1 : 0;
      let X = x + ux * at, Y = y + uy * at; if (stand) { const o = (narrow ? [0.2] : [0.75, -0.75]).map((v) => v * sd).find((v) => room(X - uy * v, Y + ux * v, 0.3)); if (!o) continue; X -= uy * o; Y += ux * o; } // chi è fermo sta contro il muro o sul ciglio
      people.push({ st, e, x: X, y: Y, v: 0, join: false, cross: false, back: null, dodge: 0, still: 0, vmax: stand ? 0 : 1 + h(n, 3) * 0.5, yaw: stand ? Math.atan2(uy * sd, ux * sd) : Math.atan2(e ? ux : -ux, e ? -uy : uy), k: 0.93 + 0.13 * h(n, 4), ph: a * 60, coat: pick(CLOTHES, h(n, 5)), pants: pick(PANTS, h(n, 6)), hair: pick([0xffffff, 0xffe2bd, 0xd0c4bb], h(n, 7)), look: 0 }); } }
  CITY.roads.forEach((r, ri) => { const foot = r.t === 'footway' || r.t === 'path'; if (!foot && !['secondary', 'tertiary', 'residential', 'unclassified', 'pedestrian'].includes(r.t)) return; // sui due marciapiedi, o in mezzo ai percorsi pedonali
    for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 6) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
      const rows = foot ? [[0, 0.5]] : [[r.w / 2 + 1.35, 0.5], [r.w / 2 + 0.85, 0.3]]; // [distanza dal centro, spazio attorno]: la seconda fila serve dove il marciapiede è stretto
      for (const sd of foot ? [1] : [1, -1]) { let from = 0, was = -1;
        for (let d = 0; d <= l + 2; d += 2) { const row = d < l ? rows.findIndex(([o, m]) => { const x = a[0] + ux * d - uy * o * sd, y = a[1] + uy * d + ux * o * sd; return room(x, y, m) && streetClear(x, y, r) && pathDist(x, y) > 1.7; }) : -1; if (row === was) continue;
          if (was >= 0 && d - from >= 5) { const o = rows[was][0] * sd, at = from; strip(a[0] + ux * (at + 0.5) - uy * o, a[1] + uy * (at + 0.5) + ux * o, ux, uy, d - 3 - at, (n, k) => hash(ri * 977 + i + k * 131, n * 2 + (sd > 0 ? 1 : 0) + at), sd, was > 0); } from = d; was = row; } } } });
  // dove si può proseguire dal capo e di un tratto: altri marciapiedi vicini, raggiungibili in linea retta senza tornare indietro
  function onward(st, e) { if (st.link[e]) return st.link[e]; const x = st.x + st.ux * st.len * e, y = st.y + st.uy * st.len * e, g = e ? 1 : -1, list = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [q, f, X, Y] of ends.get(endKey(x + i * END, y + j * END)) || []) { const dx = X - x, dy = Y - y, d = Math.hypot(dx, dy), h = f ? -1 : 1;
      if (q === st || d > END || (d > 1 && (dx * st.ux + dy * st.uy) * g < -0.3 * d) || (q.ux * st.ux + q.uy * st.uy) * g * h < -0.5) continue;
      let ok = true, near = 0, cross = false; for (let k = 0.6; k < d && ok; k += 0.6) { const a = x + dx * k / d, b = y + dy * k / d; ok = room(a, b, 0.35) && (pathDist(a, b) > 1.2 || ++near < 9); cross ||= pathDist(a, b, true) < 1.5; } if (ok) list.push([q, 1 - f, cross]); }
    return st.link[e] = list; }
  const PP = personParts(), body = { torso: batch(PP.torso, MAXP), head: batch(PP.head, MAXP), thigh: batch(PP.thigh, MAXP * 2), shin: batch(PP.shin, MAXP * 2), arm: batch(PP.arm, MAXP * 2) };
  const blobMap = texture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(16,17,24,.62)'); r.addColorStop(0.5, 'rgba(16,17,24,.26)'); r.addColorStop(1, 'rgba(16,17,24,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, { repeat: false });
  const blob = batch(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), MAXP + 24, new THREE.MeshBasicMaterial({ map: blobMap, transparent: true, depthWrite: false })); blob.receiveShadow = false;
  const shadow = (x, y, w, l, yaw) => { if (blob.count < blob.instanceMatrix.count) add(blob, m.compose(v.set(x, 0.079, -y), q.setFromEuler(e.set(0, yaw, 0)), s.set(w, 1, l))); };

  function stroll(p, crowd, dt, J) { // un passo avanti: punta un metro e mezzo più in là sul suo tratto e tiene la destra
    let { st } = p; const left = () => p.e ? st.len - (p.x - st.x) * st.ux - (p.y - st.y) * st.uy : (p.x - st.x) * st.ux + (p.y - st.y) * st.uy;
    const jd = Math.hypot(J.x - p.x, J.y - p.y);
    if (!p.join && left() < 0.5) { const on = onward(st, p.e).filter((o) => !o[2] || jd > 45); if (on.length) { p.back = [st, p.e]; [p.st, p.e, p.cross] = on[Math.floor(rnd() * on.length)]; ({ st } = p); p.join = true; } else p.e = 1 - p.e; }
    const g = p.e ? 1 : -1, ax = st.ux * g, ay = st.uy * g, ox = p.e ? st.x : st.x + st.ux * st.len, oy = p.e ? st.y : st.y + st.uy * st.len;
    if (p.join && Math.hypot(ox - p.x, oy - p.y) < 0.9) p.join = false;
    const fx = Math.sin(p.yaw), fy = -Math.cos(p.yaw); let side = 0, top = p.vmax;
    for (const o of crowd) { const dx = o.x - p.x, dy = o.y - p.y; if (o === p || Math.abs(dx) > 1.9 || Math.abs(dy) > 1.9) continue; const ahead = dx * fx + dy * fy, right = dx * fy - dy * fx; if (ahead < 0.1 || ahead > 1.9 || Math.abs(right) > 0.5) continue;
      if (o.v > 0.2 && Math.sin(o.yaw) * fx - Math.cos(o.yaw) * fy > 0.3) top = Math.min(top, o.v * 0.92); else side = right > 0 ? -0.5 : 0.5; } // dietro a chi va piano rallenta, gli altri li schiva
    { const dx = J.x - p.x, dy = J.y - p.y, ahead = dx * fx + dy * fy, right = dx * fy - dy * fx; if (ahead > 0 && ahead < 2.8 && Math.abs(right) < 0.8) { side = right > 0 ? -0.85 : 0.85; top *= ahead < 1 && Math.abs(right) < 0.5 ? 0 : 0.5; } }
    // attraversa la pista solo se Joker è lontano: se arriva aspetta sul ciglio, e dopo un po' torna da dove veniva
    if (p.join && p.cross && jd < 40 && pathDist(p.x, p.y, true) > 1.5 && pathDist(p.x + fx, p.y + fy, true) <= 1.5) { top = 0; if ((p.still += dt) > 5) { p.still = 0; p.cross = false; p.st = p.back[0]; p.e = 1 - p.back[1]; } }
    const k = p.join ? 0 : Math.min(st.len, Math.max(0, st.len - left()) + 1.5), at = (o) => [ox + ax * k + ay * o, oy + ay * k - ax * o]; if (side && blocked(...at(st.keep + side))) side = -side;
    p.dodge += (side - p.dodge) * Math.min(1, dt * 3); const [tx, ty] = at(st.keep + p.dodge), turn = wrap(Math.atan2(tx - p.x, p.y - ty) - p.yaw);
    p.yaw += clamp(turn * Math.min(1, dt * 7), 3 * dt); const want = top * Math.max(0.2, Math.cos(turn)); p.v = move(p.v, want, dt * (want < p.v ? 4 : 1.4));
    const x = p.x + Math.sin(p.yaw) * p.v * dt, y = p.y - Math.cos(p.yaw) * p.v * dt; if (!blocked(x, y) || blocked(p.x, p.y)) { p.x = x; p.y = y; if (p.v > 0.1) p.still = 0; } else { p.v = 0; if ((p.still += dt) > 0.6) { p.still = 0; p.join = false; p.e = 1 - p.e; } } // muso contro un ostacolo: torna indietro
    p.ph += p.v * dt * Math.PI * 2 / 1.38;
  }
  let crowd = [];
  function walkers(dt, t, J) {
    crowd = []; for (const p of people) { p.d = Math.hypot(p.x - eye.x, p.y - eye.y); if (p.d < FAR) crowd.push(p); }
    crowd.sort((a, b) => a.d - b.d);
    for (const p of crowd) {
      if (p.vmax) stroll(p, crowd, dt, J); const { x, y } = p; if ((p.d > 5 && !inView(x, y, p.d)) || body.torso.count === MAXP) continue; // fuori campo cammina ma non si disegna
      const jx = J.x - x, jy = J.y - y, jd = Math.hypot(jx, jy), g = Math.min(1, p.v / 0.9), A = 0.46 * g, lookTo = jd < 5 ? clamp(wrap(Math.atan2(jx, -jy) - p.yaw), 1) : 0; p.look += (lookTo - p.look) * Math.min(1, dt * 4);
      const breathe = Math.sin(t * 1.5 + p.k * 40) * 0.004, bob = Math.abs(Math.cos(p.ph)) * 0.026 * g - 0.022 * g;
      root.compose(v.set(x, 0.005, -y), q.setFromEuler(e.set(0, p.yaw, 0)), s.setScalar(p.k));
      part(body.torso, 0, HIP + 0.04 + bob + breathe, 0, 0.045 * g, Math.sin(p.ph) * 0.022 * g, p.coat);
      m.compose(v.set(0, HIP + 0.75 + bob + breathe, 0.015 + 0.02 * g), q.setFromEuler(e.set(jd < 5 ? 0.22 : 0.02, p.look, 0)), one).premultiply(root); add(body.head, m, p.hair);
      for (const sd of [1, -1]) { const a = p.ph + (sd > 0 ? 0 : Math.PI), th = A * Math.sin(a) + 0.04 * g, flex = 0.05 + 0.85 * g * Math.max(0, Math.cos(a)) ** 1.4, ky = HIP + bob - Math.cos(th) * THIGH, kz = Math.sin(th) * THIGH;
        part(body.thigh, sd * 0.088, HIP + bob, 0, -th, 0, p.pants); part(body.shin, sd * 0.088, ky, kz, flex - th, 0, p.pants); part(body.arm, sd * 0.205, HIP + 0.5 + bob, 0, 0.42 * g * Math.sin(a) + 0.03, sd * 0.07, p.coat); }
      shadow(x, y, 0.75, 0.75, 0);
    }
  }

  // rete delle strade per le bici: un arco per ogni senso di marcia, con la corsia a destra e fuori dalle auto in sosta
  const riders = [], arcs = [], out = [], into = [], ids = new Map(), ROADS = ['secondary', 'tertiary', 'tertiary_link', 'residential', 'unclassified'];
  const node = (q) => { const k = q.join(); if (!ids.has(k)) { ids.set(k, out.length); out.push([]); into.push([]); } return ids.get(k); };
  if (cyclists) { for (const r of CITY.roads) if (ROADS.includes(r.t)) for (let n = 0; n + 1 < r.p.length; n++) for (const [a, b] of [[r.p[n], r.p[n + 1]], [r.p[n + 1], r.p[n]]]) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.01) continue;
      const c = { a, b, i: node(a), j: node(b), ux: (b[0] - a[0]) / l, uy: (b[1] - a[1]) / l, l, w: r.w, o: r.w / 2 - 2.5 > 0.4 ? r.w / 2 - 2.5 : 0.8 }; arcs.push(c); out[c.i].push(c); into[c.j].push(c); }
    for (let i = 0; i < (small ? 2 : 4); i++) { const r = createCyclist(CLOTHES[i * 2], [0x2f6b5a, 0x8f3a33, 0x37587c, 0xb08a3c][i]); r.group.visible = false; scene.add(r.group); riders.push({ ...r, path: null, met: false, past: false, x: 0, y: 0, yaw: 0, v: 0, lean: 0, dodge: 0, side: 0, tick: 0, wait: i * 3 }); } }
  const lane = (c, d, o = 0) => [c.a[0] + c.ux * d + c.uy * (c.o + o), c.a[1] + c.uy * d - c.ux * (c.o + o)];
  // corsia libera: niente ostacoli, e la pista al massimo si attraversa. Dove la pista corre in mezzo alla via non ci sono auto in sosta: si sta più a destra
  const open = (c) => { if (c.ok === undefined) { c.ok = false; for (const o of [c.o, 1.7, 2.2, 2.7]) { if (o > c.w / 2 - 0.7 && o !== c.o) break; let run = 0, ok = true; for (let d = 0; d <= c.l && ok; d += 2) { const [x, y] = lane(c, d, o - c.o); run = pathDist(x, y, true) < 1.3 ? run + 1 : 0; ok = run < 4 && !blocked(x, y); } if (ok) { c.o = o; c.ok = true; break; } } } return c.ok; };
  // strada fino al punto in cui Joker sarà fra 6 secondi, lungo le corsie libere: hits = archi che ci passano accanto, dist = metri da ogni nodo
  const goal = { x: 1e9, y: 0, hits: new Map(), dist: new Map(), near: [] }, gait = { x: 0, y: 0, vx: 0, vy: 0, px: null, py: 0 };   // gait: velocità di Joker mediata su un secondo (x, y) e su un decimo (vx, vy)
  function aimAt(dt, at) {
    if (gait.px !== null && dt > 0) { const vx = (at.x - gait.px) / dt, vy = (at.y - gait.py) / dt, ok = Math.hypot(vx, vy) < 12, k = ok ? Math.min(1, dt) : 0, q = ok ? Math.min(1, dt * 10) : 0; gait.x += (vx - gait.x) * k; gait.y += (vy - gait.y) * k; gait.vx += (vx - gait.vx) * q; gait.vy += (vy - gait.vy) * q; } gait.px = at.x; gait.py = at.y; // oltre 12 m/s è un salto di posizione
    const J = { x: at.x + gait.x * 6, y: at.y + gait.y * 6 }; if (Math.hypot(J.x - goal.x, J.y - goal.y) < 8) return; const hits = new Map(), dist = new Map(), todo = []; Object.assign(goal, { x: J.x, y: J.y, hits, dist, near: [] });
    for (const c of arcs) { const s = (J.x - c.a[0]) * c.ux + (J.y - c.a[1]) * c.uy, off = Math.abs((J.x - c.a[0]) * c.uy - (J.y - c.a[1]) * c.ux), k = Math.max(0, Math.min(c.l, s)), d = Math.hypot(s - k, off); if (d > FAR + 10) continue; goal.near.push(c); if (d < 9 && open(c)) { hits.set(c, k); todo.push([k, c.i]); } }
    while (todo.length) { let m = 0; for (let n = 1; n < todo.length; n++) if (todo[n][0] < todo[m][0]) m = n; const [d, i] = todo[m]; todo[m] = todo[todo.length - 1]; todo.pop(); if (dist.has(i) || d > 220) continue; dist.set(i, d); for (const c of into[i]) if (!dist.has(c.i) && open(c)) todo.push([d + c.l, c.i]); } }
  const toJoker = (c, d = 0) => goal.hits.has(c) && goal.hits.get(c) > d ? goal.hits.get(c) - d : c.l - d + (goal.dist.get(c.j) ?? 1e6);
  // prima va incontro a Joker per la via più breve, poi di solito tira dritto; in fondo a un vicolo torna indietro sulla stessa linea
  function after(c, r) { let best = null, top = -1e9; for (const n of out[c.j]) { if (n.j === c.i || !open(n)) continue; const w = r.met ? rnd() * (1.25 + n.ux * c.ux + n.uy * c.uy) * (!r.past && (gait.px - c.b[0]) * n.ux + (gait.py - c.b[1]) * n.uy > 0 ? 3 : 1) : -toJoker(n); if (w > top) { top = w; best = n; } } return best || (c.back ||= { ...c, a: c.b, b: c.a, i: c.j, j: c.i, ux: -c.ux, uy: -c.uy, o: -c.o, back: c }); }
  const unseen = (x, y, c) => hidden(x, y) && hidden(x + c.ux, y + c.uy) && hidden(x - c.ux, y - c.uy);
  // entra dove la camera non vede, il più vicino possibile; se Joker corre, solo da davanti, perché da dietro non lo raggiungerebbe
  function enter(r, J) { let top = 1e5, c, x, y; for (let n = 0; n < 60 && goal.near.length; n++) { const q = goal.near[Math.floor(rnd() * goal.near.length)], d = rnd() * q.l; if (!open(q)) continue; const w = toJoker(q, d) + rnd() * 70; if (w >= top) continue; const [X, Y] = lane(q, d); if (Math.hypot(J.x - X, J.y - Y) > 26 && Math.hypot(eye.x - X, eye.y - Y) < FAR + 12 && (X - J.x) * gait.x + (Y - J.y) * gait.y >= 0 && unseen(X, Y, q)) { top = w; c = q; x = X; y = Y; } }
    if (!c) return false; Object.assign(r, { path: [{ c, from: 0, to: c.l }], met: false, past: false, x, y, yaw: Math.atan2(c.ux, -c.uy), top: 3.6 + rnd() * 1.4, lean: 0, dodge: 0, side: 0, tick: 0 }); r.v = r.top; return r.group.visible = true; }
  // aggiunge un arco al percorso: la curva comincia dove le due corsie si incrociano, prima del nodo a destra e dopo a sinistra
  function join(path, c) { const p = path[path.length - 1], q = p.c, k = q.ux * c.uy - q.uy * c.ux, dx = c.uy * c.o - q.uy * q.o, dy = q.ux * q.o - c.ux * c.o; let from = 0;
    if (Math.abs(k) > 0.2) { p.to = Math.max(p.from, q.l + clamp((dx * c.uy - dy * c.ux) / k, 6)); from = clamp((dx * q.uy - dy * q.ux) / k, 6); } path.push({ c, from, to: Math.max(from, c.l) }); }
  function cycle(dt, J) {
    if (riders.length) aimAt(dt, J); for (const r of riders) {
      if (!r.path) { if ((r.wait -= dt) > 0) continue; if (!enter(r, J)) { r.wait = 1; continue; } }
      const { path } = r, along = ({ c }) => (r.x - c.a[0]) * c.ux + (r.y - c.a[1]) * c.uy; let s0 = along(path[0]);
      while (path.reduce((n, p) => n + p.to - p.from, path[0].from - s0) < 12) join(path, after(path[path.length - 1].c, r));
      while (path.length > 1 && (s0 > path[0].to || (s0 > path[0].to - 4 && along(path[1]) > path[1].from + 0.3))) { path.shift(); s0 = along(path[0]); }
      const fx = Math.sin(r.yaw), fy = -Math.cos(r.yaw), dx = J.x - r.x, dy = J.y - r.y, ahead = dx * fx + dy * fy, right = dx * fy - dy * fx; if (dx * dx + dy * dy < 250) r.met = r.past = true; else if (Math.hypot(goal.x - r.x, goal.y - r.y) < 14) r.met = true; let i = 0, d = Math.max(0, s0) + 2 + r.v * 0.45, side = 0, top = r.top, brake = 5; while (d > path[i].to && i < path.length - 1) d += path[i + 1].from - path[i++].to; d = Math.min(d, path[i].to); const { c } = path[i];
      // Joker sulla corsia: rallenta, gli passa a 1,3 m dal lato più comodo che sia libero e torna in corsia solo dopo averlo superato
      const jl = (J.x - c.a[0]) * c.ux + (J.y - c.a[1]) * c.uy, jo = (J.x - c.a[0]) * c.uy - (J.y - c.a[1]) * c.ux - c.o, gap = jl - along(path[i]);
      if (gap > -1.4 && gap < 10 && Math.abs(jo) < 1.3) { const free = (o) => !blocked(...lane(c, jl, o)) && !blocked(...lane(c, d, o)), near = (o) => Math.abs(o) - (r.side && Math.sign(o - jo) === r.side ? 1.5 : 0);
        side = [1.3, 0.9].flatMap((w) => [jo - w, jo + w].filter(free).sort((a, b) => near(a) - near(b)))[0]; if (side === undefined) { side = 0; top = 0; } else { r.side = Math.sign(side - jo); if (gap > 0) top *= gap < 2 && Math.abs(right) < 0.9 ? 0.16 : 0.55; } } else r.side = 0;
      const wx = gait.vx - fx * r.v, wy = gait.vy - fy * r.v, when = -(dx * wx + dy * wy) / (wx * wx + wy * wy || 1); // fra quanto saranno più vicini: se gli taglia la strada frena, a meno che sia già sulla pista
      if (when > 0 && when < 2.8 && Math.hypot(dx + wx * when, dy + wy * when) < 1.3 && Math.abs(gait.vx * fy - gait.vy * fx) > 1.5 && pathDist(r.x, r.y, true) > 1.4) { top *= 0.1; brake = 9; }
      for (const o of riders) if (o !== r && o.path) { const ox = o.x - r.x, oy = o.y - r.y, a = ox * fx + oy * fy; if (a > 0 && a < 4.5 && Math.abs(ox * fy - oy * fx) < 0.7 && Math.sin(o.yaw) * fx - Math.cos(o.yaw) * fy > 0.5) top = Math.min(top, o.v * 0.9); } // non tampona chi ha davanti
      r.dodge += (side - r.dodge) * Math.min(1, dt * 2.5); const [tx, ty] = lane(c, d, r.dodge); let turn = wrap(Math.atan2(tx - r.x, r.y - ty) - r.yaw);
      const jd = Math.hypot(dx, dy), bear = wrap(Math.atan2(dx, -dy) - r.yaw), half = Math.asin(Math.min(1, 1.1 / (jd || 1))); // anche in curva la direzione resta fuori dal metro attorno a Joker
      if (jd < 4 && Math.abs(bear) < 1.7 && Math.abs(wrap(turn - bear)) < half) { const way = [bear - half, bear + half].sort((a, b) => Math.abs(a - turn) - Math.abs(b - turn)).find((a) => !blocked(r.x + Math.sin(r.yaw + a) * 1.4, r.y - Math.cos(r.yaw + a) * 1.4)); if (way === undefined) top = 0; else { turn = way; if (jd < 2.4) top = Math.min(top, 0.9); } }
      const rate = clamp(turn * 3.2, 0.5 + r.v / 1.8);
      r.yaw += rate * dt; r.lean += (clamp(r.v * rate / 9.8, 0.3) - r.lean) * Math.min(1, dt * 5); top *= 1 - 0.55 * Math.min(1, Math.abs(turn)); r.v = move(r.v, top, dt * (top < r.v ? brake : 1.5));
      r.x += Math.sin(r.yaw) * r.v * dt; r.y -= Math.cos(r.yaw) * r.v * dt; r.ride(r.v * dt); r.group.position.set(r.x, 0, -r.y); r.group.rotation.set(0, r.yaw, -r.lean); shadow(r.x, r.y, 0.6, 1.7, r.yaw);
      if ((r.tick += dt) > 0.4) { r.tick = 0; const far = Math.hypot(r.x - eye.x, r.y - eye.y); if (far > FAR + 16 || (far > 40 && ahead < 0 && unseen(r.x, r.y, path[0].c))) { r.path = null; r.group.visible = false; r.wait = 2 + rnd() * 8; } } // esce quando è lontano e non si vede più
    }
  }

  const NB = pigeons ? (small ? 8 : 15) : 0, BP = NB && pigeonParts(), bird = NB && { body: batch(BP.body, NB), head: batch(BP.head, NB), wing: batch(BP.wing, NB * 2) }, birds = [];
  for (let i = 0; i < NB; i++) birds.push({ flock: Math.floor(i / 5), x: 1e9, y: 0, z: 0, yaw: rnd() * 6, fly: -1, act: 0, ph: rnd() * 9, v: 0, tint: pick([0x9aa1ac, 0x858d99, 0xb4b6ba, 0x777d86], rnd()) });
  const spot = (x, y, r0, r1, a0, spread) => { for (let n = 0; n < 24; n++) { const a = a0 + (rnd() - 0.5) * spread, r = r0 + rnd() * (r1 - r0), X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (room(X, Y, 0.6)) return [X, Y]; } return null; };
  const homes = [];
  function flocks(dt, t, J) {
    for (let f = 0; f * 5 < NB; f++) { const h = homes[f]; if (h && Math.hypot(h[0] - J.x, h[1] - J.y) < 62) continue; const p = spot(J.x, J.y, h ? 24 : 9 + f * 11, h ? 46 : 18 + f * 12, rnd() * 6.28, 6.28); if (!p || (h && !hidden(...p))) continue; homes[f] = p; for (const b of birds) if (b.flock === f) { const at = spot(p[0], p[1], 0.2, 1.7, 0, 6.28) || p; b.x = at[0]; b.y = at[1]; b.z = 0; b.fly = -1; } }
    for (const b of birds) { if (b.x > 1e8) continue; const jd = Math.hypot(b.x - J.x, b.y - J.y);
      if (b.fly < 0 && jd < 2.6 + (b.ph % 1)) { const to = spot(b.x, b.y, 11, 18, Math.atan2(b.y - J.y, b.x - J.x), 1.5); if (to) { b.from = [b.x, b.y]; b.to = to; b.fly = 0; b.dur = Math.hypot(to[0] - b.x, to[1] - b.y) / 5.2; b.top = 2.2 + rnd() * 1.6; homes[b.flock] = to; } }
      let pitch = 0, neck = 0, flap = null, hop = 0;
      if (b.fly >= 0) { b.fly += dt; const k = Math.min(1, b.fly / b.dur), w = k * k * (3 - 2 * k), dx = b.to[0] - b.from[0], dy = b.to[1] - b.from[1]; b.x = b.from[0] + dx * w; b.y = b.from[1] + dy * w; b.z = Math.sin(Math.PI * Math.pow(k, 0.72)) * b.top; b.yaw += wrap(Math.atan2(dx, -dy) - b.yaw) * Math.min(1, dt * 9); pitch = -0.5 * Math.cos(Math.PI * k); flap = Math.sin(t * (k < 0.35 ? 46 : 30) + b.ph) * (k > 0.8 ? 0.55 : 0.95) + 0.15; if (k >= 1) { b.fly = -1; b.z = 0; b.act = 0.4; homes[b.flock] = homes[b.flock] || [b.x, b.y]; } }
      else { b.act -= dt; if (b.act <= 0) { const r = rnd(); b.mode = r < 0.45 ? 'becca' : r < 0.8 ? 'cammina' : 'guarda'; b.act = 0.7 + rnd() * 1.6; if (b.mode === 'cammina') { const h = homes[b.flock]; b.aim = Math.hypot(b.x - h[0], b.y - h[1]) > 2 ? Math.atan2(h[0] - b.x, -(h[1] - b.y)) : b.yaw + (rnd() - 0.5) * 2.4; } }
        if (b.mode === 'cammina') { b.yaw += wrap(b.aim - b.yaw) * Math.min(1, dt * 5); const nx = b.x + Math.sin(b.yaw) * 0.28 * dt, ny = b.y - Math.cos(b.yaw) * 0.28 * dt; if (room(nx, ny, 0.6)) { b.x = nx; b.y = ny; } else b.aim += 2; neck = Math.sin(t * 15 + b.ph) * 0.22; hop = Math.abs(Math.sin(t * 15 + b.ph)) * 0.004; }
        else if (b.mode === 'becca') { const w = Math.max(0, Math.sin(t * 7 + b.ph)); pitch = 0.5 * w; neck = 1.15 * w; } }
      root.compose(v.set(b.x, 0.075 + b.z + hop, -b.y), q.setFromEuler(e.set(pitch, b.yaw, 0, 'YXZ')), one); e.order = 'XYZ'; add(bird.body, root, b.tint); part(bird.head, 0, 0.175, 0.085, neck - pitch * 0.4, 0, 0xffffff);
      if (flap !== null) { part(bird.wing, 0.03, 0.175, 0, 0, flap, b.tint); m.compose(v.set(-0.03, 0.175, 0), q.setFromEuler(e.set(0, 0, -flap)), s.set(-1, 1, 1)).premultiply(root); add(bird.wing, m, b.tint); } else shadow(b.x, b.y, 0.24, 0.36, b.yaw); }
  }

  let last = null; const all = [...Object.values(body), ...(bird ? Object.values(bird) : []), blob], dir = new THREE.Vector3();
  // agents: chi è in scena adesso, per le prove
  return { agents: () => ({ total: people.length, people: crowd, riders: riders.filter((r) => r.path), birds: birds.filter((b) => b.x < 1e8), hidden }), update(seconds, camera, actor) {
    const dt = last === null ? 0 : Math.max(0, Math.min(0.05, seconds - last)); last = seconds; for (const b of all) b.count = 0;
    // senza il terzo argomento Joker è circa 3 m davanti alla camera
    camera.getWorldDirection(dir); const l = Math.hypot(dir.x, dir.z) || 1; Object.assign(eye, { x: camera.position.x, y: -camera.position.z, fx: dir.x / l, fy: -dir.z / l, cos: Math.cos(Math.min(1.5, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.14)) });
    const J = actor || { x: eye.x + eye.fx * 3, y: eye.y + eye.fy * 3 };
    walkers(dt, seconds, J); cycle(dt, J); if (NB) flocks(dt, seconds, J); all.forEach(flush);
  } };
}
