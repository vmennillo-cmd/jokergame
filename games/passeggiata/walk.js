import {pad} from '../../shared/gamepad.js';
import {bindTouch} from '../../shared/controls.js?v=15';
import {prefs,change,volume} from '../../shared/settings.js?v=15';
import {prepareBark,unlock,silence,bark,landing,breath,whistle} from '../../shared/sound.js?v=15';
import {makeWorld} from './world.js?v=15';
import {stops} from './scenery.js?v=12';
import {clamp,smooth,shore,floorY,outer,trail,PIER} from './terrain.js?v=12';
import {createAmbience} from './ambience.js?v=15';
import {runGame} from '../../shared/session.js?v=15';

const $=id=>document.getElementById(id);
const {abs,sin,cos,hypot,atan2,PI}=Math;
const canvas=$('c'),map=$('map'),ambience=createAmbience();
$('city').search=location.search;
prepareBark();
const world=await makeWorld(canvas).catch(error=>{$('err').style.display='grid';throw error});
const keys=new Set(),pointers=new Map(),inp={x:0,y:0};
let exertion=0,nextBreath=0;
let playing=false,walked=0,time=0,running=false,clean=false,stick=null,tips=0,toastTimer;
const state={clip:null,clipTime:0,x:0,z:7.3,yaw:-.21,pitch:.28,distance:2.38,heading:.67,speed:0,sniff:0,turn:0};

function toast(message){
  clearTimeout(toastTimer);
  $('toast').textContent=message;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,2400);
}
function clear(){
  keys.clear();pointers.clear();stick=null;inp.x=inp.y=0;
  $('stick').style.display='none';$('pad').style.visibility='';
}
function sprint(value){
  running=value;$('run').setAttribute('aria-pressed',String(value));
}
const actions=[...document.querySelectorAll('[data-clip]')];
const durations={'Pipì':3.8,Cacca:4.8,Abbaia:1.3,Salta:1};
let autoView=false,activeButton,actionStart;
function stopAction(){
  if(activeButton){
    activeButton.setAttribute('aria-pressed','false');
    activeButton.style.removeProperty('--progress');
    activeButton=null;
  }
  state.clip=null;state.clipTime=0;autoView=false;
}
function beginAction(button){
  if(!playing||map.open||session.paused)return;
  unlock();silence();
  stopAction();
  activeButton=button;actionStart=performance.now();
  state.clip=button.dataset.clip;
  state.sniff=0;
  if(state.clip!=='Salta')state.turn=state.speed=0;
  autoView=prefs.camera && ['Pipì','Cacca'].includes(state.clip);
  button.setAttribute('aria-pressed','true');
  tips=0;$('guide').classList.add('fade');canvas.focus({preventScroll:true});
}
for(const button of actions)bindTouch(button,()=>beginAction(button));
function tickAction(elapsed){
  const {clip,clipTime:prev}=state;
  const duration=durations[clip];
  // Non saltare la posa fondamentale se il telefono perde fotogrammi.
  let t=prev+elapsed;
  const cues=clip==='Salta'?[.45]:clip==='Abbaia'?[.18,.64]:[1.65];
  for(const cue of cues){
    if(prev<cue && t>cue+.12){t=cue;break}
  }
  if(clip==='Abbaia'){
    if(prev<.1&&t>=.1)bark(false);
    if(prev<.56&&t>=.56)bark(true);
  }
  if(clip==='Salta'&&prev<.7&&t>=.7)landing();
  if(t>=duration){stopAction();return}
  state.clipTime=t;
  activeButton.style.setProperty('--progress',(100*t/duration)+'%');
}
// La camera si sposta sul fianco e torna alla direzione di marcia.
// Anche durante la sosta si può prendere il controllo con il dito o il mouse.
function framed(){
  if(!autoView)return prefs.camera&&world.friend?world.friend.frame(state):state;
  const {clip,clipTime:t,yaw,heading,pitch,distance}=state;
  const remaining=durations[clip]-t;
  const mix=smooth(0,1.22,t)*smooth(0,.84,remaining);
  const a=-heading-(clip==='Pipì'?2.17:1.55)-yaw;
  return {...state,yaw:yaw+atan2(sin(a),cos(a))*mix,pitch:pitch+(.18-pitch)*mix,
    distance:distance+((innerWidth<innerHeight?Math.max(2.22,innerHeight/innerWidth):1.57)-distance)*mix};
}
function manually(){
  if(!autoView){
    const {yaw,pitch,distance}=framed();
    Object.assign(state,{yaw,pitch,distance});
    world.friend?.cancelView();
    return;
  }
  Object.assign(state,framed());autoView=false;
}
function locate(s){
  stopAction();
  exertion=nextBreath=0;
  clear();
  Object.assign(state,{x:s.x,z:s.z,yaw:s.yaw,pitch:.245,distance:2.53,
    heading:PI-s.yaw,speed:0,sniff:0,turn:0});
  world.place(0,{...state,teleport:true});
  refresh();
}
const friendButton=$('friend');
function syncFriend(){
  friendButton.hidden=!world.friend;
  const active=world.friend?.status().active||false;
  const label=active?'Saluta Luna':'Gioca con Luna';
  friendButton.setAttribute('aria-pressed',String(active));
  friendButton.querySelector('span').textContent=label;
  friendButton.title=label+' (L)';
}
function invite(){
  if(!world.friend||!playing||session.paused||map.open)return;
  tips=0;$('guide').classList.add('fade');
  const active=world.friend.toggle(state);
  if(active)whistle();
  if(!clean)toast(!active?'A presto, Luna!':world.friend.status().waiting?'Luna ti aspetta a riva':'Luna sta arrivando!');
  syncFriend();
  canvas.focus({preventScroll:true});
}
bindTouch(friendButton,invite);
function start(){
  world.friend?.reset();syncFriend();
  playing=true;unlock();syncSound();time=0;walked=0;tips=7;sprint(false);
  $('intro').hidden=true;$('hud').hidden=false;
  $('guide').classList.toggle('fade',!prefs.hints);
  $('toast').hidden=true;
  clean=false;
  locate({...stops[0],z:7.3});
  canvas.focus({preventScroll:true});
}
function refresh(){
  const {x,z}=state;
  const nearest=stops.find(s=>hypot(s.x-x,s.z-z)<13);
  const onPier=abs(x)<1.6&&z>=-12&&z<=0;
  const title=onPier?'Il pontile':floorY(x,z)<0?'Acqua bassa':shore(x,z)<2?'Lungolago':
    nearest?.name||(trail(x,z)<1.6?'Sentiero':'Prato');
  if($('location').textContent!==title)$('location').textContent=title;
  const text=walked<1000?Math.floor(walked)+' m':(walked/1000).toFixed(2).replace('.',',')+' km';
  if($('metres').textContent!==text)$('metres').textContent=text;
}
// Il pontile si imbocca da terra. Dal fianco non si sale attraverso le corde.
function legal(x,z){
  const onDeck=abs(state.x)<=PIER.width&&state.z<0&&state.z>=PIER.end;
  if(onDeck&&z<0)return abs(x)<=PIER.width&&z>=PIER.end;
  if(abs(x)<1.62&&z<0&&z>=-12)return abs(x)<=PIER.width&&state.z>=0&&abs(state.x)<=PIER.width+.06;
  if(outer(x,z)>.99||floorY(x,z)<-.065)return false;
  for(const p of world.obstacles){
    const dx=p.x-x,dz=p.z-z;
    if(dx*dx+dz*dz<(p.r+.13)**2)return false;
  }
  return true;
}
function advance(dt,elapsed){
  if(pad.rx||pad.ry){
    manually();
    state.yaw-=pad.rx*dt*2.7*prefs.sensitivity/100;
    state.pitch=clamp(state.pitch-pad.ry*dt*1.6*prefs.sensitivity/100,.045,1.04);
  }
  if(state.clip){
    tickAction(elapsed);
    if(state.clip&&state.clip!=='Salta')return;
  }
  const left=keys.has('KeyA')||keys.has('ArrowLeft'),right=keys.has('KeyD')||keys.has('ArrowRight');
  const up=keys.has('KeyW')||keys.has('ArrowUp'),down=keys.has('KeyS')||keys.has('ArrowDown');
  const dx=clamp(inp.x+pad.x+right-left,-1,1),dy=clamp(inp.y+pad.y+up-down,-1,1);
  const magnitude=Math.min(1,hypot(dx,dy));
  if(keys.has('KeyE')||keys.has('KeyQ'))manually();
  state.yaw+=dt*1.95*(keys.has('KeyE')-keys.has('KeyQ'));
  let desired=0;
  if(magnitude>.075){
    tips=0;state.sniff=0;
    const goal=PI-state.yaw-atan2(dx,dy);
    const error=atan2(sin(goal-state.heading),cos(goal-state.heading));
    state.heading+=error*(1-Math.exp(-dt*12.3));
    state.turn=clamp(error,-1,1);
    const fast=pad.fast||running||keys.has('ShiftLeft')||keys.has('ShiftRight');
    const traction=.64+.36*smooth(-.065,.07,floorY(state.x,state.z));
    desired=(fast?3.26:1.49)*traction*magnitude*clamp(1.32-abs(error)*.43);
  }else{
    state.turn=0;
    state.sniff=Math.max(0,state.sniff-dt);
  }
  state.speed+=(desired-state.speed)*(1-Math.exp(-dt*(desired===0?13:7)));
  if(state.speed<.013)state.speed=0;
  if(!state.speed)return;
  const x=state.x,z=state.z;
  const steps=Math.ceil(state.speed*dt/.065);
  for(let i=0;i<steps;i++){
    const d=state.speed*dt/steps;
    const nx=state.x+sin(state.heading)*d,nz=state.z+cos(state.heading)*d;
    if(legal(nx,nz)){state.x=nx;state.z=nz}
    else if(legal(nx,state.z))state.x=nx;
    else if(legal(state.x,nz))state.z=nz;
  }
  const moved=hypot(state.x-x,state.z-z);
  if(moved<.0001){
    state.speed=0;
    if(outer(x,z)>.987&&$('toast').hidden&&!clean)toast('Fine del sentiero · Torna verso il lago');
  }
  walked+=moved;
}
function photo(){
  clean=!clean;
  $('hud').hidden=clean;$('pauseGame').style.visibility=clean?'hidden':'';
  if(clean)toast('Tocca la scena o premi H per rivedere i comandi');
  else $('toast').hidden=true;
}
function behind(){
  world.friend?.cancelView();
  autoView=false;
  state.yaw=PI-state.heading;state.pitch=.245;state.distance=2.53;
}
function sniff(){
  stopAction();silence();
  unlock();nextBreath=0;state.sniff=1.4;state.speed=0;clear();canvas.focus({preventScroll:true});
}
function zoom(d){manually();state.distance=clamp(d,1.05,6)}
function around(dx,dy){
  manually();
  const sensitivity=prefs.sensitivity/100;
  state.yaw-=dx*sensitivity*3.7/Math.min(innerWidth,850);state.pitch=clamp(state.pitch+dy*sensitivity*.004,.045,1.04);
}
canvas.addEventListener('wheel',e=>{
  if(!playing||session.paused||map.open)return;
  e.preventDefault();zoom(state.distance*Math.exp(clamp(e.deltaY*.0012,-.25,.25)));
},{passive:false});
canvas.addEventListener('pointerdown',e=>{
  if(!playing||session.paused||map.open||e.button!==0)return;
  canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
  const x=e.clientX,y=e.clientY;
  if(e.pointerType!=='mouse'&&x<innerWidth*.5&&!stick&&!pointers.size){
    stick={id:e.pointerId,x,y};
    Object.assign($('stick').style,{left:x+'px',top:y+'px',display:'block'});
    $('knob').style.transform='none';$('pad').style.visibility='hidden';
  }else pointers.set(e.pointerId,{x,y});
  if(pointers.size>1)for(const p of pointers.values())p.pinch=true;
  tips=0;
});
canvas.addEventListener('pointermove',e=>{
  const x=e.clientX,y=e.clientY;
  if(stick?.id===e.pointerId){
    const dx=x-stick.x,dy=y-stick.y,len=Math.max(4100/prefs.sensitivity,hypot(dx,dy));
    inp.x=dx/len;inp.y=-dy/len;
    $('knob').style.transform='translate('+inp.x*35+'px,'+(-inp.y*35)+'px)';
    if(hypot(dx,dy)>6)stick.moved=true;
    return;
  }
  const p=pointers.get(e.pointerId);if(!p)return;
  const dx=x-p.x,dy=y-p.y;
  if(pointers.size===2){
    const other=Array.from(pointers.values()).find(q=>p!==q);
    zoom(state.distance*hypot(p.x-other.x,p.y-other.y)/Math.max(1,hypot(x-other.x,y-other.y)));
  }else if(!p.pinch)around(dx,dy);
  p.moved=p.moved||abs(dx)+abs(dy)>1;p.x=x;p.y=y;
});
function release(e){
  const p=stick?.id===e.pointerId?stick:pointers.get(e.pointerId);
  if(p===stick&&stick){stick=null;inp.x=inp.y=0;$('stick').style.display='none';$('pad').style.visibility=''}
  pointers.delete(e.pointerId);
  if(clean&&e.type==='pointerup'&&p&&!p.moved&&!p.pinch)photo();
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
function syncSound(){
  const enabled=volume()>0;
  if(playing)ambience.set(enabled&&prefs.nature);
  $('sound').setAttribute('aria-pressed',String(enabled));
  $('sound').querySelector('use').setAttribute('href',enabled?'#volume':'#silent');
}
addEventListener('preferences',()=>{
  syncSound();
  if(!prefs.camera)manually();
  $('guide').classList.toggle('fade',!prefs.hints||tips<=0);
});
$('sound').onclick=()=>{change({sound:!volume(),volume:prefs.volume||75});unlock()};
$('photo').onclick=photo;$('center').onclick=behind;
bindTouch($('run'),()=>sprint(!running));bindTouch($('sniff'),sniff);
function showMap(){clear();tips=0;drawMap();map.showModal()}
$('showMap').onclick=showMap;$('closeMap').onclick=()=>map.close();
map.onclose=()=>{clear();canvas.focus({preventScroll:true})};
addEventListener('keydown',e=>{
  if(!playing||e.metaKey||e.ctrlKey||e.altKey||session.paused)return;
  if(map.open){
    if(['Escape','KeyM','KeyP'].includes(e.code)){
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat)map.close();
    }
    return;
  }
  if(clean&&['Escape','KeyP'].includes(e.code))photo();
  if(e.repeat)return;
  if(e.code==='Digit1'||e.code==='Numpad1')beginAction(actions[0]);
  if(e.code==='Digit2'||e.code==='Numpad2')beginAction(actions[1]);
  if(e.code==='KeyB')beginAction(actions[2]);
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();beginAction(actions[3])}
  if(e.code==='KeyL')invite();
  if(e.code==='KeyF')sniff();
  if(e.code==='KeyH')photo();
  if(e.code==='KeyR')sprint(!running);
  if(e.code==='KeyC')behind();
  if(e.code==='KeyM')showMap();
  if(e.code==='Minus')zoom(state.distance*1.2);
  if(e.code==='Equal')zoom(state.distance/1.2);
  if(e.code.startsWith('Arrow'))e.preventDefault();
  keys.add(e.code);
},true);
addEventListener('keyup',e=>keys.delete(e.code));
$('go').onclick=start;

let baseMap;
function drawMap(){
  const paper=$('paper'),g=paper.getContext('2d');
  if(!baseMap){
    const w=paper.width,h=paper.height;
    const img=g.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const x=(i%w-w/2)/3.52,z=(Math.floor(i/w)-h/2)/3.52-28;
      const r=outer(x,z),d=shore(x,z),a=trail(x,z);
      const c=r>.99?[151,180,132]:d<0?[99,172,184]:d<2?[226,217,174]:a<1.37?[255,251,222]:[192,212,162];
      const b=d<0?4+.85*Math.max(d,-13):a<1.37?0:6*sin(.25*x+.12*z)+2*cos(x*.53)+4*cos(z*.31);
      img.data.set([c[0]+b,c[1]+b,c[2]+b,255],i*4);
    }
    baseMap=img;
  }
  g.putImageData(baseMap,0,0);
  g.save();g.translate(340,300+28*3.52);
  g.fillStyle='#956439';g.fillRect(-6,-42,12,43);
  g.textAlign='center';g.textBaseline='middle';g.font='bold 25px system-ui';
  for(const [i,p] of stops.entries()){
    const x=p.x*3.52,z=p.z*3.52;
    g.beginPath();g.arc(x,z,23,0,2*PI);g.fillStyle='#185244';g.fill();
    g.lineWidth=4;g.strokeStyle='white';g.stroke();g.fillStyle='#fff';g.fillText(i+1,x,z);
  }
  g.translate(state.x*3.52,state.z*3.52);g.rotate(state.yaw);
  g.beginPath();g.moveTo(0,-26);g.lineTo(15,14);g.lineTo(0,8);g.lineTo(-15,14);g.closePath();
  g.lineJoin='round';g.lineWidth=5;g.strokeStyle='#fff';g.stroke();g.fillStyle='#d2512c';g.fill();g.restore();
}
stops.forEach((s,i)=>{
  const b=document.createElement('button');b.innerHTML='<b>'+(i+1)+'</b>'+s.name;
  b.onclick=()=>{map.close();locate(s);time+=.2};
  $('dest').appendChild(b);
});
// Il respiro segue lo sforzo senza imporre limiti al giocatore.
function respiration(dt){
  const effort=smooth(1.7,3.2,state.speed);
  exertion+=(effort-exertion)*(1-Math.exp(-dt*(effort>exertion?.56:.19)));
  nextBreath-=dt;
  if(state.clip||nextBreath>0)return;
  if(state.sniff>.65){
    breath(true);
    nextBreath=.24+Math.random()*.1;
  }else if(!state.sniff&&exertion>.29){
    breath(false,exertion);
    nextBreath=.71-.31*exertion+Math.random()*.06;
  }
}
let slow=0,frames=0;
function step(dt,draw=true,elapsed=dt,now){
  if(session.paused||map.open)return;
  time+=Math.min(.18,elapsed);
  if(playing){
    // Limita il primo intervallo al tempo trascorso dal tocco.
    const actionDt=state.clip&&now!=null?Math.min(elapsed,Math.max(0,(now-actionStart)/1000)):elapsed;
    advance(Math.min(.12,elapsed),actionDt);refresh();tips-=elapsed;
    if(tips<=0)$('guide').classList.add('fade');
    respiration(Math.min(.2,elapsed));
    ambience.update(Math.min(.2,elapsed),Math.max(0,shore(state.x,state.z)),state);
  }
  world.place(Math.min(.12,elapsed),state);
  if(!draw)return;
  world.render(time,framed());
  if(frames++<160&&dt>=.042&&++slow===12)world.adapt(.77);
}
function gamepadAction(hit){
  if(hit(8))return showMap();
  if(hit(10))behind();
  if(hit(11))photo();
  if(hit(3))invite();
  if(hit(0)||hit(6))sniff();
  if(hit(1))beginAction(actions[2]);
  if(hit(2))beginAction(actions[3]);
  if(hit(14))beginAction(actions[0]);
  if(hit(15))beginAction(actions[1]);
}
const session=runGame({action:gamepadAction,step,controls:{clear},active:()=>playing,restart:start,title:'Lago delle Ginestre',
  onPause(paused){if(paused)silence();if(map.open)map.close();if(clean)photo();ambience.pause(paused)}});
step(0);
$('go').disabled=false;$('go').querySelector('span').textContent='Passeggia con Joker';
window.__g={step,inp,start,friend:()=>world.friend?.status(),st:()=>({...state,y:-state.z,walked,playing,paused:session.paused}),
  tp(x,y,h){locate({x,z:-y,yaw:PI-h})},sim(n){for(let i=0;i<n;i++)step(1/60,false)}};
