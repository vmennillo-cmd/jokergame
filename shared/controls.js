import {pad} from './gamepad.js';
import {prefs} from './settings.js?v=15';
// Comandi comuni: joystick che compare dove si tocca, frecce/WASD.
// inp è il joystick (x a destra, y in avanti, -1..1): il pilota automatico lo scrive direttamente.
export function createControls(canvas, stick, knob) {
  const inp = { x: 0, y: 0 }, keys = new Set();
  const fingers=new Map();
  let lastTap=null,yaw=0,pitch=0,zoom=0,center=false;
  const scale=()=>prefs.sensitivity/100;
  const span=()=>{
    const [a,b]=fingers.values();
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  };
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();zoom+=e.deltaY*.0012;
  },{passive:false});
  function view(dt){
    const dx=yaw+dt*(pad.rx*2.7+1.95*(keys.has('KeyE')-keys.has('KeyQ')));
    const dy=pitch-dt*pad.ry*1.6;
    const result={dx:dx*scale(),dy:dy*scale(),zoom,center};
    yaw=pitch=zoom=0;center=false;
    return result;
  }
  let sid = null, sx0 = 0, sy0 = 0;
  canvas.addEventListener('pointerdown', (e) => { if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    if(e.pointerType==='mouse'||e.clientX>=innerWidth/2||sid!==null){
      if(fingers.size)for(const p of fingers.values())p.moved=true;
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,moved:fingers.size>0});return;
    }
    sid=e.pointerId; sx0 = e.clientX; sy0 = e.clientY;
    stick.style.display = 'block'; stick.style.left = sx0 + 'px'; stick.style.top = sy0 + 'px'; knob.style.transform = ''; });
  canvas.addEventListener('pointermove', (e) => { const point=fingers.get(e.pointerId);
    if(point){
      const pinch=fingers.size===2,old=pinch?span():0;
      if(Math.hypot(e.clientX-point.x0,e.clientY-point.y0)>5)point.moved=true;
      if(!pinch){
        yaw+=(e.clientX-point.x)*3.7/Math.min(innerWidth,850);
        pitch+=(e.clientY-point.y)*.004;
      }
      point.x=e.clientX;point.y=e.clientY;
      if(pinch)zoom+=Math.log(old/span());
      return;
    }
    if (e.pointerId !== sid) return; let dx = (e.clientX - sx0) * prefs.sensitivity / 5000, dy = (e.clientY - sy0) * prefs.sensitivity / 5000; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    inp.x = dx; inp.y = -dy; knob.style.transform = `translate(${dx * 34}px,${dy * 34}px)`; });
  const rel = (e) => {
    const p=fingers.get(e.pointerId);
    if(p&&!p.moved&&e.type==='pointerup'){
      if(lastTap&&e.timeStamp-lastTap.time<330&&Math.hypot(p.x-lastTap.x,p.y-lastTap.y)<36){
        center=true;lastTap=null;
      }else lastTap={x:p.x,y:p.y,time:e.timeStamp};
    }
    fingers.delete(e.pointerId); if (e.pointerId !== sid) return; sid = null; inp.x = inp.y = 0; stick.style.display = 'none'; };
  canvas.addEventListener('pointerup', rel); canvas.addEventListener('pointercancel', rel);
  addEventListener('keydown', (e) => { if(document.querySelector('dialog[open]'))return; if(e.code==='KeyC')center=true; keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }); addEventListener('keyup', (e) => keys.delete(e.code));
  const K = (...c) => c.some((k) => keys.has(k));
  // joystick + tastiera
  const read = () => [inp.x + pad.x + (K('ArrowRight', 'KeyD') ? 1 : 0) - (K('ArrowLeft', 'KeyA') ? 1 : 0), inp.y + pad.y + (K('ArrowUp', 'KeyW') ? 1 : 0) - (K('ArrowDown', 'KeyS') ? 1 : 0)];
  function clear(){
    keys.clear();lastTap=null;yaw=pitch=zoom=0;center=false;
    for(const id of fingers.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    fingers.clear();
    const id=sid;sid=null;inp.x=inp.y=0;stick.style.display='none';
    if(id!==null && canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  }
  canvas.addEventListener('lostpointercapture',rel);
  addEventListener('blur',clear);
  return { inp, read, clear, view, center(){center=true} };
}

// Un altro dito può tenere il joystick. Su Android il secondo tocco
// non produce sempre click. Evita il doppio avvio al rilascio del dito.
export function bindTouch(button,fn){
  let touched=false;
  button.onpointerdown=e=>{
    touched=e.pointerType==='touch'||e.pointerType==='pen';
    if(touched){e.preventDefault();fn()}
  };
  button.onclick=e=>{if(!touched||e.detail===0)fn();touched=false};
}
