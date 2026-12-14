// Comandi comuni: joystick che compare dove si tocca, frecce/WASD.
// inp è il joystick (x a destra, y in avanti, -1..1): il pilota automatico lo scrive direttamente.
export function createControls(canvas, stick, knob) {
  const inp = { x: 0, y: 0 }, keys = new Set();
  let sid = null, sx0 = 0, sy0 = 0;
  canvas.addEventListener('pointerdown', (e) => { if (sid !== null) return; sid = e.pointerId; canvas.setPointerCapture(sid); sx0 = e.clientX; sy0 = e.clientY;
    stick.style.display = 'block'; stick.style.left = sx0 + 'px'; stick.style.top = sy0 + 'px'; knob.style.transform = ''; });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerId !== sid) return; let dx = (e.clientX - sx0) / 50, dy = (e.clientY - sy0) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    inp.x = dx; inp.y = -dy; knob.style.transform = `translate(${dx * 34}px,${dy * 34}px)`; });
  const rel = (e) => { if (e.pointerId !== sid) return; sid = null; inp.x = inp.y = 0; stick.style.display = 'none'; };
  canvas.addEventListener('pointerup', rel); canvas.addEventListener('pointercancel', rel);
  addEventListener('keydown', (e) => { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }); addEventListener('keyup', (e) => keys.delete(e.code));
  const K = (...c) => c.some((k) => keys.has(k));
  // joystick + tastiera
  const read = () => [inp.x + (K('ArrowRight', 'KeyD') ? 1 : 0) - (K('ArrowLeft', 'KeyA') ? 1 : 0), inp.y + (K('ArrowUp', 'KeyW') ? 1 : 0) - (K('ArrowDown', 'KeyS') ? 1 : 0)];
  function clear(){
    keys.clear();
    const id=sid;sid=null;inp.x=inp.y=0;stick.style.display='none';
    if(id!==null && canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  }
  canvas.addEventListener('lostpointercapture',rel);
  addEventListener('blur',clear);
  return { inp, read, clear };
}
