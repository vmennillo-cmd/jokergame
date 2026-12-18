// Da incollare nella console della Passeggiata a Caserta dopo "Inizia": stessa inquadratura, stesso numero di fotogrammi.
// Stampa triangoli, draw call e millisecondi per fotogramma (CPU + GPU, readPixels costringe la GPU a finire).
(async () => {
  const gl = document.getElementById('c').getContext('webgl2'), n = { c: 0 }, px = new Uint8Array(4), out = [];
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = gl[k].bind(gl); gl[k] = (...a) => { n.c++; f(...a); }; }
  for (const [name, x, y, h] of [['Piazza Garibaldi', -1346, -652.7, 1.584], ['via Verdi', -1240, -653.8, 1.584], ['piazza Sant’Anna', -1022, -655, 1.571], ['muro del Macrico', -299.7, -619, 3.1], ['parco', -1385, -622, 2.6]]) {
    __g.tp(x, y, h); for (let i = 0; i < 40; i++) __g.step(1 / 60); await new Promise((r) => setTimeout(r, 600));
    const ms = []; for (let i = 0; i < 90; i++) { const t = performance.now(); n.c = 0; __g.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - t); }
    ms.sort((a, b) => a - b); out.push({ name, tris: __g.st().tris, calls: n.c, ms50: +ms[45].toFixed(1), ms95: +ms[85].toFixed(1) });
  }
  window.misura = out; console.table(out); return out;
})();
