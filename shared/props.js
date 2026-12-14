import { GLTFLoader } from './GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();
// Per questi GLB statici ogni oggetto usa una mesh, in metri e con origine già calibrata.
// Le copie riutilizzano geometria, materiali e texture.
export function prop(name, apply) {
  if (!cache.has(name)) {
    const url = new URL('../assets/' + name + '.glb', import.meta.url);
    cache.set(name, loader.loadAsync(url.href).then(({scene}) => {
      const obj = scene.getObjectByName(name);
      if (!obj?.isMesh) throw new Error('Mesh assente in ' + name);
      return obj;
    }));
  }
  return cache.get(name).then(obj => apply(obj.clone())).catch(e => {
    console.warn('Resta la versione semplice di ' + name, e);
  });
}
