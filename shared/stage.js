import {resolution} from './settings.js?v=12';
// Scena comune a tutti i giochi: renderer, cielo, nebbia, luci, sole con ombra che segue Joker, camera che si adatta allo schermo.
import * as THREE from './three.module.min.js';

// telefoni con pochi core: pelo di Joker meno fitto
export const lowEnd = matchMedia('(pointer: coarse)').matches && (navigator.hardwareConcurrency || 4) <= 4;

export function createStage(canvas, { fog = [30, 70], far = 120, groundLight = 0x8a9a6a } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
  catch (e) { const err = document.getElementById('err'); if (err) err.style.display = 'grid'; throw e; }
  function applyQuality(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,2)*resolution(lowEnd?.81:1));
  }
  applyQuality();
  addEventListener('preferences',applyQuality);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xbfe0ee); scene.fog = new THREE.Fog(0xbfe0ee, fog[0], fog[1]);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, far);
  scene.add(new THREE.HemisphereLight(0xeaf6ff, groundLight, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1d8, 2.0); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 20 }); sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.01;
  scene.add(sun, sun.target);
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 62 : 48; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  // l'ombra copre solo pochi metri: il sole si sposta con Joker (x, z nel mondo 3D)
  const follow = (x, z) => { sun.position.set(x + 2.2, 6, z + 1.6); sun.target.position.set(x, 0, z); };
  return { renderer, scene, camera, sun, follow };
}
