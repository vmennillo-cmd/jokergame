// Persone, ciclisti e piccioni in pochi triangoli. Davanti = +Z, misure in metri, zampe e scarpe a quota zero.
import * as THREE from '../three.module.min.js';
import { merge, box, tube, rod, paint } from './kit.js?v=13';

const limb = (r0, r1, h, n = 7) => new THREE.CylinderGeometry(r0, r1, h, n).translate(0, -h / 2, 0);
export const THIGH = 0.43, SHIN = 0.41, HIP = 0.9;
const profile = (pts, n = 10) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), n);
export const personParts = () => ({
  // bianco = prende il colore del vestito
  torso: merge([[profile([[0.001, -0.04], [0.165, -0.03], [0.175, 0.08], [0.15, 0.24], [0.185, 0.42], [0.18, 0.5], [0.07, 0.56], [0.001, 0.57]]).scale(1, 1, 0.68), 0xffffff]]),
  head: merge([[tube(0.052, 0.048, 0.12, 0, -0.14, 0), 0xc99a78], [new THREE.SphereGeometry(0.1, 10, 8).scale(0.88, 1.18, 1), 0xd6a784], [box(0.026, 0.04, 0.035, 0, -0.008, 0.102), 0xcd9b78], [new THREE.SphereGeometry(0.109, 10, 6, 0, 7, 0, 1.75).scale(0.94, 1.14, 1).rotateX(-0.42).translate(0, 0.016, -0.012), 0x3a2a20]]),
  thigh: merge([[limb(0.082, 0.06, THIGH), 0xffffff]]),
  shin: merge([[limb(0.06, 0.044, SHIN - 0.03), 0xffffff], [box(0.085, 0.075, 0.25, 0, -SHIN + 0.0, 0.05), 0x2c2825], [box(0.09, 0.022, 0.26, 0, -SHIN - 0.037, 0.05), 0xd9d5ca]]),
  arm: merge([[limb(0.052, 0.04, 0.28), 0xffffff], [limb(0.04, 0.033, 0.24).rotateX(-0.35).translate(0, -0.27, 0), 0xffffff], [new THREE.SphereGeometry(0.043, 6, 5).translate(0, -0.53, 0.09), 0xd0a07d]]),
});

const R = 0.34, HUB = 0.52;                           // ruote da bici e distanza del mozzo dal centro
export function createCyclist(shirt = 0x2f5d8a, frame = 0x9b3b32) {
  const g = new THREE.Group(), mat = paint(), wheelGeo = merge([[new THREE.TorusGeometry(R - 0.02, 0.022, 6, 22).rotateY(Math.PI / 2), 0x1b1c1e], [new THREE.TorusGeometry(R - 0.045, 0.01, 4, 22).rotateY(Math.PI / 2), 0xc3c7ca], ...[0, 1, 2, 3, 4].map((i) => { const a = i * Math.PI / 5, y = Math.cos(a) * (R - 0.04), z = Math.sin(a) * (R - 0.04); return [rod([0, y, z], [0, -y, -z], 0.004, 3), 0xb9bdc0]; })]);
  const wheels = [HUB, -HUB].map((z) => { const w = new THREE.Mesh(wheelGeo, mat); w.position.set(0, R, z); g.add(w); return w; });
  const bb = [0, 0.3, -0.08], seat = [0, 0.84, -0.24], neck = [0, 0.82, 0.36];
  const upper = new THREE.Mesh(merge([
    [rod(bb, [0, 0.76, -0.215], 0.02), frame], [rod([0, 0.74, -0.2], neck, 0.02), frame], [rod(bb, [0, 0.7, 0.385], 0.024), frame], [rod(bb, [0, R, -HUB], 0.015), frame], [rod([0, 0.72, -0.21], [0, R, -HUB], 0.013), frame], [rod([0, 0.96, 0.33], [0, R, HUB], 0.018), 0x2a2c2e],
    [rod([-0.25, 1, 0.33], [0.25, 1, 0.33], 0.014), 0x2a2c2e], [box(0.13, 0.05, 0.26, 0, seat[1], seat[2]), 0x1f1d1c], [box(0.07, 0.06, 0.05, 0, 0.88, 0.4), 0xf6f0d2], [box(0.06, 0.05, 0.03, 0, 0.72, -0.31), 0xc22e27],
    [profile([[0.001, -0.04], [0.16, -0.02], [0.165, 0.1], [0.15, 0.24], [0.185, 0.42], [0.175, 0.5], [0.07, 0.55], [0.001, 0.56]]).scale(1, 1, 0.7).rotateX(0.5).translate(0, 0.94, -0.2), shirt],
    ...[-1, 1].flatMap((s) => [[rod([s * 0.185, 1.34, 0.04], [s * 0.235, 1.12, 0.18], 0.047), shirt], [rod([s * 0.235, 1.12, 0.18], [s * 0.22, 1.02, 0.33], 0.036), 0xd0a07d], [new THREE.SphereGeometry(0.042, 6, 5).translate(s * 0.22, 1.02, 0.34), 0xd0a07d]]),
    [rod([0, 1.4, 0.06], [0, 1.52, 0.12], 0.05), 0xc99a78], [new THREE.SphereGeometry(0.1, 10, 8).scale(0.88, 1.15, 1).translate(0, 1.6, 0.15), 0xd6a784], [new THREE.SphereGeometry(0.125, 10, 5, 0, 7, 0, 1.5).scale(0.9, 0.95, 1.18).translate(0, 1.635, 0.135), 0xeeebe1], [box(0.02, 0.02, 0.2, 0, 1.755, 0.13), frame]]), mat);
  upper.castShadow = true; g.add(upper);
  const crank = new THREE.Mesh(merge([[rod([-0.02, 0, 0], [0.02, 0, 0], 0.09, 10), 0x3b3e40], [rod([0.07, 0, 0], [0.07, 0.17, 0], 0.012), 0xaab0b3], [rod([-0.07, 0, 0], [-0.07, -0.17, 0], 0.012), 0xaab0b3], [box(0.09, 0.025, 0.09, 0.12, 0.17, 0), 0x222426], [box(0.09, 0.025, 0.09, -0.12, -0.17, 0), 0x222426]]), mat); crank.position.set(...bb); g.add(crank);
  const TG = merge([[limb(0.078, 0.058, 0.43), 0x343d4c]]), SG = merge([[limb(0.056, 0.042, 0.42), 0x343d4c], [box(0.08, 0.07, 0.24, 0, -0.42, 0.05), 0xe4e0d6]]);
  const legs = [1, -1].map((s) => { const t = new THREE.Mesh(TG, mat), k = new THREE.Mesh(SG, mat); t.position.set(s * 0.1, 0.92, -0.2); g.add(t, k); return { s, t, k }; });
  let roll = 0;
  // distanza percorsa dall'ultimo fotogramma: ruote, pedali e gambe seguono i metri veri
  function ride(dist) {
    roll += dist / R; for (const w of wheels) w.rotation.x = roll; const a = roll * 0.42; crank.rotation.x = a;
    for (const { s, t, k } of legs) { const fy = bb[1] + s * Math.cos(a) * 0.17 + 0.07, fz = bb[2] + s * Math.sin(a) * 0.17 - 0.04, dy = fy - 0.92, dz = fz + 0.2, d = Math.min(0.845, Math.hypot(dy, dz)), dir = Math.atan2(dz, -dy), bend = Math.acos(Math.max(-1, Math.min(1, (0.43 * 0.43 + d * d - 0.42 * 0.42) / (2 * 0.43 * d)))), th = dir + bend;
      t.rotation.x = -th; const ky = 0.92 - Math.cos(th) * 0.43, kz = -0.2 + Math.sin(th) * 0.43; k.position.set(s * 0.1, ky, kz); k.rotation.x = -Math.atan2(fz - kz, ky - fy); }
  }
  ride(0); return { group: g, ride };
}

export function pigeonParts() {
  const wing = new THREE.BufferGeometry(), P = []; for (const f of [1, -1]) { const v = [[0, 0, 0.07], [0.17, 0, 0.085], [0.31, 0, -0.03], [0.14, 0, -0.07], [0, 0, -0.09]]; for (const t of [[0, 1, 4], [1, 3, 4], [1, 2, 3]]) for (const i of f > 0 ? t : [t[0], t[2], t[1]]) P.push(...v[i]); } wing.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wing.computeVertexNormals();
  return {
    body: merge([[new THREE.SphereGeometry(0.075, 9, 7).scale(0.9, 0.9, 1.55).rotateX(-0.25).translate(0, 0.145, 0), 0xffffff], [box(0.075, 0.014, 0.13, 0, 0.125, -0.155), 0x737a84], [box(0.078, 0.016, 0.03, 0, 0.12, -0.21), 0x2d3137], [box(0.137, 0.05, 0.03, 0, 0.152, -0.045), 0x363a41], [rod([0.028, 0, 0.02], [0.028, 0.09, 0], 0.007, 4), 0xc06a5a], [rod([-0.028, 0, 0.02], [-0.028, 0.09, 0], 0.007, 4), 0xc06a5a], [box(0.025, 0.006, 0.05, 0.028, 0.003, 0.03), 0xc06a5a], [box(0.025, 0.006, 0.05, -0.028, 0.003, 0.03), 0xc06a5a]]),
    // testa e collo ruotano attorno alla base del collo: beccata e cenno a ogni passo
    head: merge([[rod([0, -0.02, -0.01], [0, 0.075, 0.03], 0.034, 7), 0x55766d], [new THREE.SphereGeometry(0.036, 7, 6).translate(0, 0.1, 0.04), 0x69727e], [new THREE.ConeGeometry(0.011, 0.04, 5).rotateX(Math.PI / 2).translate(0, 0.096, 0.09), 0x2c2a2a], [new THREE.SphereGeometry(0.007, 4, 3).translate(0.031, 0.107, 0.052), 0xd9772b], [new THREE.SphereGeometry(0.007, 4, 3).translate(-0.031, 0.107, 0.052), 0xd9772b]]),
    wing: merge([[wing, 0xffffff]]),
  };
}
