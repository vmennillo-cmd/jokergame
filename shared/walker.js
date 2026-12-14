// Andatura di Joker e camera, comuni a tutti i giochi. Coordinate del mondo 3D: avanti = (sin, cos) su X, Z.
// steer(): il comando è relativo alla camera (su = avanti rispetto a dove guarda), Joker gira e accelera.
// follow(): la camera ruota per restare dietro a Joker; se lui torna verso di te gira più piano, per non capovolgere i comandi.
import * as THREE from './three.module.min.js';

export function createWalker(camera, { maxV = 5.6, dist = 3.9, height = 2.1, look = 0.45, minDist = 0 } = {}) {
  const tmp = new THREE.Vector3(), camP = new THREE.Vector3(), camL = new THREE.Vector3();
  const w = {
    heading: 0, camYaw: 0, speed: 0, turn: 0, maxV,
    steer(dt, ix, iy, active = true) {
      const mag = active ? Math.min(1, Math.hypot(ix, iy)) : 0;
      w.turn = 0;
      if (mag > 0.08) { const want = w.camYaw + Math.atan2(-ix, iy), d = Math.atan2(Math.sin(want - w.heading), Math.cos(want - w.heading)); w.heading += d * Math.min(1, dt * 9); w.turn = Math.max(-1, Math.min(1, d * 1.2)); }
      w.speed += ((mag > 0.08 ? mag * maxV : 0) - w.speed) * Math.min(1, dt * 7);
    },
    follow(dt, x, z) {
      const d = Math.atan2(Math.sin(w.heading - w.camYaw), Math.cos(w.heading - w.camYaw));
      w.camYaw += d * Math.min(1, dt * 2.2 * (w.speed / maxV) * (0.25 + 0.75 * Math.max(0, Math.cos(d))));
      const sx = Math.sin(w.camYaw), cz = Math.cos(w.camYaw);
      tmp.set(x - sx * dist, height, z - cz * dist); if (camP.lengthSq() === 0) camP.copy(tmp); camP.lerp(tmp, 1 - Math.exp(-dt * 6));
      // In inversione di marcia la camera arretra prima che Joker esca dal quadro.
      if(minDist>0){
        const back=Math.max(0,minDist-((x-camP.x)*sx+(z-camP.z)*cz));
        camP.x-=back*sx;camP.z-=back*cz;
      }
      camera.position.copy(camP);
      camL.set(x + sx * 1.3, look, z + cz * 1.3); camera.lookAt(camL);
    },
    // gira Joker e camera verso h e rimette la camera subito dietro (dopo un salto di posizione)
    face(h) { w.heading = w.camYaw = h; camP.set(0, 0, 0); },
  };
  return w;
}
