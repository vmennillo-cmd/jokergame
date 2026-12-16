// Passanti, ciclisti e piccioni attorno a Joker. Sono scena: non fermano Joker e non cambiano le regole dei giochi.
// I passanti restano sui marciapiedi, rallentano e si fermano quando il cane è davanti; i piccioni si scansano e tornano a terra più in là.
import * as THREE from '../three.module.min.js';
import { hash, pick, paint, texture } from './kit.js?v=13';
import { personParts, createCyclist, pigeonParts, THIGH, SHIN, HIP } from './figures.js?v=13';

const CLOTHES = [0xa84842, 0x35597e, 0xdcd6c6, 0x4b765a, 0xc9963f, 0x675b86, 0x2d3138, 0xbf6f58, 0x8a9aa6], PANTS = [0x2c3442, 0x3f4650, 0x6d5f4d, 0x23262b, 0x56627a, 0x9a8d76];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), move = (v, to, d) => v + Math.max(-d, Math.min(d, to - v));

export function createLife(scene, CITY, { inBuilding, streetClear, blocked, pathDist, small, cyclists = true, pigeons = true }) {
  const m = new THREE.Matrix4(), root = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
  const REACH = small ? 46 : 68, MAXP = small ? 14 : 30;
  function batch(geo, n, mat = paint()) { const b = new THREE.InstancedMesh(geo, mat, n); b.count = 0; b.frustumCulled = false; b.receiveShadow = true; b.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); scene.add(b); return b; }
  const add = (b, matrix, color = 0xffffff) => { b.setMatrixAt(b.count, matrix); b.setColorAt(b.count++, c.set(color)); }, flush = (b) => { b.visible = b.count > 0; b.instanceMatrix.needsUpdate = b.instanceColor.needsUpdate = true; };
  const part = (b, x, y, z, rx, rz, color, scale = one) => add(b, m.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, 0, rz)), scale).premultiply(root), color);

  // tratti di marciapiede liberi: lontani da muri, incroci e pista
  const people = [], lanes = [];
  CITY.roads.forEach((r, ri) => { if (!['secondary', 'tertiary', 'residential', 'unclassified', 'pedestrian'].includes(r.t)) return;
    for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 12) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; if (r.t === 'secondary' || r.t === 'tertiary') lanes.push({ a, ux, uy, l, w: r.w });
      for (const sd of [1, -1]) { const o = sd * (r.w / 2 + 1.35), X = a[0] - uy * o, Y = a[1] + ux * o; let from = 0, best = [0, 0];
        for (let d = 0; d <= l + 2; d += 2) { const x = X + ux * d, y = Y + uy * d, ok = d < l && !blocked(x, y) && !inBuilding(x + 0.5, y) && !inBuilding(x - 0.5, y) && !inBuilding(x, y + 0.5) && !inBuilding(x, y - 0.5) && streetClear(x, y, r) && pathDist(x, y) > 1.7; if (!ok) { if (d - from > best[1] - best[0]) best = [from, d]; from = d + 2; } }
        const len = best[1] - best[0] - 2; if (len < 9) continue;
        for (let n = 0; n < Math.ceil(len / 30); n++) { const h = hash(ri * 977 + i, n * 2 + (sd > 0 ? 1 : 0)); if (h > 0.62) continue; const stand = h < 0.1;
          people.push({ x0: X + ux * (best[0] + 1), y0: Y + uy * (best[0] + 1), ux, uy, len, s: hash(ri + n, i + 9) * len, dir: h > 0.3 ? 1 : -1, v: 0, vmax: stand ? 0 : 1 + hash(i + n, ri + 4) * 0.5, yaw: stand ? Math.atan2(uy * sd, ux * sd) : null, k: 0.93 + 0.13 * hash(ri, i + n), ph: h * 60, coat: pick(CLOTHES, hash(ri + 3, i + n)), pants: pick(PANTS, hash(ri + 8, i + n)), hair: pick([0xffffff, 0xffe2bd, 0xd0c4bb], hash(ri + 2, i + n)), look: 0 }); } } } });
  const PP = personParts(), body = { torso: batch(PP.torso, MAXP), head: batch(PP.head, MAXP), thigh: batch(PP.thigh, MAXP * 2), shin: batch(PP.shin, MAXP * 2), arm: batch(PP.arm, MAXP * 2) };
  const blobMap = texture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(16,17,24,.62)'); r.addColorStop(0.5, 'rgba(16,17,24,.26)'); r.addColorStop(1, 'rgba(16,17,24,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, { repeat: false });
  const blob = batch(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), MAXP + 24, new THREE.MeshBasicMaterial({ map: blobMap, transparent: true, depthWrite: false })); blob.receiveShadow = false;
  const shadow = (x, y, w, l, yaw) => { if (blob.count < blob.instanceMatrix.count) add(blob, m.compose(v.set(x, 0.079, -y), q.setFromEuler(e.set(0, yaw, 0)), s.set(w, 1, l))); };

  function walkers(dt, t, cx, cy, J) {
    const near = []; for (const p of people) { const x = p.x0 + p.ux * p.s, y = p.y0 + p.uy * p.s, d = Math.hypot(x - cx, y - cy); if (d < REACH) near.push([d, p]); }
    near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, MAXP);
    for (const [, p] of near) {
      if (p.vmax) { if (p.s > p.len - 0.4) p.dir = -1; else if (p.s < 0.4) p.dir = 1; }
      const fx = p.ux * p.dir, fy = p.uy * p.dir, want = p.vmax ? Math.atan2(fx, -fy) : p.yaw; if (p.yaw === null) p.yaw = want; const turn = wrap(want - p.yaw); p.yaw += Math.max(-3.2 * dt, Math.min(3.2 * dt, turn));
      let x = p.x0 + p.ux * p.s, y = p.y0 + p.uy * p.s; const jx = J.x - x, jy = J.y - y, jd = Math.hypot(jx, jy), ahead = jx * fx + jy * fy, side = Math.abs(jx * fy - jy * fx);
      const stop = Math.abs(turn) > 0.7 || (ahead > -0.2 && ahead < 2.3 && side < 0.75), old = p.v; p.v = move(p.v, stop ? 0 : p.vmax, dt * (stop ? 4 : 1.4)); p.s = Math.max(0, Math.min(p.len, p.s + p.dir * p.v * dt)); p.ph += p.v * dt * Math.PI * 2 / 1.38;
      x = p.x0 + p.ux * p.s; y = p.y0 + p.uy * p.s; const g = Math.min(1, p.v / 0.9), A = 0.46 * g, lookTo = jd < 5 ? Math.max(-1, Math.min(1, wrap(Math.atan2(jx, -jy) - p.yaw))) : 0; p.look += (lookTo - p.look) * Math.min(1, dt * 4);
      const breathe = Math.sin(t * 1.5 + p.k * 40) * 0.004, bob = Math.abs(Math.cos(p.ph)) * 0.026 * g - 0.022 * g;
      root.compose(v.set(x, 0.005, -y), q.setFromEuler(e.set(0, p.yaw, 0)), s.setScalar(p.k));
      part(body.torso, 0, HIP + 0.04 + bob + breathe, 0, 0.045 * g, Math.sin(p.ph) * 0.022 * g, p.coat);
      m.compose(v.set(0, HIP + 0.75 + bob + breathe, 0.015 + 0.02 * g), q.setFromEuler(e.set(jd < 5 ? 0.22 : 0.02, p.look, 0)), one).premultiply(root); add(body.head, m, p.hair);
      for (const sd of [1, -1]) { const a = p.ph + (sd > 0 ? 0 : Math.PI), th = A * Math.sin(a) + 0.04 * g, flex = 0.05 + 0.85 * g * Math.max(0, Math.cos(a)) ** 1.4, ky = HIP + bob - Math.cos(th) * THIGH, kz = Math.sin(th) * THIGH;
        part(body.thigh, sd * 0.088, HIP + bob, 0, -th, 0, p.pants); part(body.shin, sd * 0.088, ky, kz, flex - th, 0, p.pants); part(body.arm, sd * 0.205, HIP + 0.5 + bob, 0, 0.42 * g * Math.sin(a) + 0.03, sd * 0.07, p.coat); }
      shadow(x, y, 0.75, 0.75, 0);
    }
  }

  const riders = []; if (cyclists && lanes.length) for (let i = 0; i < (small ? 1 : 3); i++) { const r = createCyclist(CLOTHES[i * 2], [0x2f6b5a, 0x8f3a33, 0x37587c][i]); r.group.visible = false; scene.add(r.group); riders.push({ ...r, lane: null, d: 0, v: 0, wait: i * 4, dir: 1 }); }
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clearLane = (L, d, o) => { const x = L.a[0] + L.ux * d - L.uy * o, y = L.a[1] + L.uy * d + L.ux * o; return !blocked(x, y); };
  function cycle(dt, cx, cy, J) {
    for (const r of riders) {
      if (!r.lane) { if ((r.wait -= dt) > 0) continue; // entra da lontano, sul lato destro e fuori dalla pista
        const around = lanes.filter((L) => L.l >= 30 && Math.hypot(L.a[0] + L.ux * L.l / 2 - cx, L.a[1] + L.uy * L.l / 2 - cy) < REACH * 1.7 + L.l / 2);
        for (let n = 0; n < 10 && !r.lane && around.length; n++) { const L = around[Math.floor(rnd() * around.length)]; const dir = rnd() < 0.5 ? 1 : -1, o = -dir * (L.w / 2 - 2.5 > 0.4 ? L.w / 2 - 2.5 : 0.8), d = dir > 0 ? 1 : L.l - 1, x = L.a[0] + L.ux * d - L.uy * o, y = L.a[1] + L.uy * d + L.ux * o, far = Math.hypot(x - cx, y - cy); if (far < 34 || far > REACH * 1.7) continue;
          let ok = true; for (let k = 0; k < L.l && ok; k += 2) if (!clearLane(L, k, o) || pathDist(L.a[0] + L.ux * k - L.uy * o, L.a[1] + L.uy * k + L.ux * o) < 1.3) ok = false; if (!ok) continue; Object.assign(r, { lane: L, d, o, dir, v: 3.6, top: 3.6 + rnd() * 1.4 }); r.group.visible = true; }
        if (!r.lane) { r.wait = 2; continue; } }
      const L = r.lane, x = L.a[0] + L.ux * r.d - L.uy * r.o, y = L.a[1] + L.uy * r.d + L.ux * r.o, fx = L.ux * r.dir, fy = L.uy * r.dir, jx = J.x - x, jy = J.y - y, ahead = jx * fx + jy * fy, side = Math.abs(jx * fy - jy * fx);
      r.v = move(r.v, ahead > 0 && ahead < 7 && side < 1.2 ? 0 : r.top, dt * (ahead > 0 && ahead < 7 ? 6 : 1.5)); r.d += r.dir * r.v * dt; r.ride(r.v * dt); r.group.position.set(x, 0, -y); r.group.rotation.y = Math.atan2(fx, -fy); shadow(x, y, 0.6, 1.7, r.group.rotation.y);
      if (r.d < 0 || r.d > L.l || Math.hypot(x - cx, y - cy) > REACH * 1.9) { r.lane = null; r.group.visible = false; r.wait = 3 + rnd() * 8; }
    }
  }

  const NB = pigeons ? (small ? 8 : 15) : 0, BP = NB && pigeonParts(), bird = NB && { body: batch(BP.body, NB), head: batch(BP.head, NB), wing: batch(BP.wing, NB * 2) }, birds = [];
  for (let i = 0; i < NB; i++) birds.push({ flock: Math.floor(i / 5), x: 1e9, y: 0, z: 0, yaw: rnd() * 6, fly: -1, act: 0, ph: rnd() * 9, v: 0, tint: pick([0x9aa1ac, 0x858d99, 0xb4b6ba, 0x777d86], rnd()) });
  const open = (x, y) => !blocked(x, y) && !inBuilding(x + 0.6, y) && !inBuilding(x - 0.6, y) && !inBuilding(x, y + 0.6) && !inBuilding(x, y - 0.6);
  const spot = (x, y, r0, r1, a0, spread) => { for (let n = 0; n < 24; n++) { const a = a0 + (rnd() - 0.5) * spread, r = r0 + rnd() * (r1 - r0), X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (open(X, Y)) return [X, Y]; } return null; };
  const homes = [];
  function flocks(dt, t, J) {
    for (let f = 0; f * 5 < NB; f++) { const h = homes[f]; if (h && Math.hypot(h[0] - J.x, h[1] - J.y) < 62) continue; const p = spot(J.x, J.y, h ? 24 : 9 + f * 11, h ? 46 : 18 + f * 12, rnd() * 6.28, 6.28); if (!p) continue; homes[f] = p; for (const b of birds) if (b.flock === f) { const at = spot(p[0], p[1], 0.2, 1.7, 0, 6.28) || p; b.x = at[0]; b.y = at[1]; b.z = 0; b.fly = -1; } }
    for (const b of birds) { if (b.x > 1e8) continue; const jd = Math.hypot(b.x - J.x, b.y - J.y);
      if (b.fly < 0 && jd < 2.6 + (b.ph % 1)) { const to = spot(b.x, b.y, 11, 18, Math.atan2(b.y - J.y, b.x - J.x), 1.5); if (to) { b.from = [b.x, b.y]; b.to = to; b.fly = 0; b.dur = Math.hypot(to[0] - b.x, to[1] - b.y) / 5.2; b.top = 2.2 + rnd() * 1.6; homes[b.flock] = to; } }
      let pitch = 0, neck = 0, flap = null, hop = 0;
      if (b.fly >= 0) { b.fly += dt; const k = Math.min(1, b.fly / b.dur), w = k * k * (3 - 2 * k), dx = b.to[0] - b.from[0], dy = b.to[1] - b.from[1]; b.x = b.from[0] + dx * w; b.y = b.from[1] + dy * w; b.z = Math.sin(Math.PI * Math.pow(k, 0.72)) * b.top; b.yaw += wrap(Math.atan2(dx, -dy) - b.yaw) * Math.min(1, dt * 9); pitch = -0.5 * Math.cos(Math.PI * k); flap = Math.sin(t * (k < 0.35 ? 46 : 30) + b.ph) * (k > 0.8 ? 0.55 : 0.95) + 0.15; if (k >= 1) { b.fly = -1; b.z = 0; b.act = 0.4; homes[b.flock] = homes[b.flock] || [b.x, b.y]; } }
      else { b.act -= dt; if (b.act <= 0) { const r = rnd(); b.mode = r < 0.45 ? 'becca' : r < 0.8 ? 'cammina' : 'guarda'; b.act = 0.7 + rnd() * 1.6; if (b.mode === 'cammina') { const h = homes[b.flock]; b.aim = Math.hypot(b.x - h[0], b.y - h[1]) > 2 ? Math.atan2(h[0] - b.x, -(h[1] - b.y)) : b.yaw + (rnd() - 0.5) * 2.4; } }
        if (b.mode === 'cammina') { b.yaw += wrap(b.aim - b.yaw) * Math.min(1, dt * 5); const nx = b.x + Math.sin(b.yaw) * 0.28 * dt, ny = b.y - Math.cos(b.yaw) * 0.28 * dt; if (open(nx, ny)) { b.x = nx; b.y = ny; } else b.aim += 2; neck = Math.sin(t * 15 + b.ph) * 0.22; hop = Math.abs(Math.sin(t * 15 + b.ph)) * 0.004; }
        else if (b.mode === 'becca') { const w = Math.max(0, Math.sin(t * 7 + b.ph)); pitch = 0.5 * w; neck = 1.15 * w; } }
      root.compose(v.set(b.x, 0.075 + b.z + hop, -b.y), q.setFromEuler(e.set(pitch, b.yaw, 0, 'YXZ')), one); e.order = 'XYZ'; add(bird.body, root, b.tint); part(bird.head, 0, 0.175, 0.085, neck - pitch * 0.4, 0, 0xffffff);
      if (flap !== null) { part(bird.wing, 0.03, 0.175, 0, 0, flap, b.tint); m.compose(v.set(-0.03, 0.175, 0), q.setFromEuler(e.set(0, 0, -flap)), s.set(-1, 1, 1)).premultiply(root); add(bird.wing, m, b.tint); } else shadow(b.x, b.y, 0.24, 0.36, b.yaw); }
  }

  let last = null; const all = [...Object.values(body), ...(bird ? Object.values(bird) : []), blob], dir = new THREE.Vector3();
  return { people: () => people.length, update(seconds, camera, actor) {
    const dt = last === null ? 0 : Math.max(0, Math.min(0.05, seconds - last)); last = seconds; for (const b of all) b.count = 0;
    // senza il terzo argomento Joker è circa 3 m davanti alla camera
    let J = actor; if (!J) { camera.getWorldDirection(dir); const l = Math.hypot(dir.x, dir.z) || 1; J = { x: camera.position.x + dir.x / l * 3, y: -(camera.position.z + dir.z / l * 3) }; }
    walkers(dt, seconds, camera.position.x, -camera.position.z, J); cycle(dt, camera.position.x, -camera.position.z, J); if (NB) flocks(dt, seconds, J); all.forEach(flush);
  } };
}
