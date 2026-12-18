import {chime} from '../../shared/sound.js?v=15';
import * as T from '../../shared/three.module.min.js';
import {prop} from '../../shared/props.js';
import {createJoker} from '../../shared/dog.js?v=12';
import {createStage, lowEnd} from '../../shared/stage.js?v=15';
import {createControls} from '../../shared/controls.js?v=15';
import {createWalker} from '../../shared/walker.js?v=15';
import {getBest,setBest} from '../../shared/medals.js';
import {runGame} from '../../shared/session.js?v=15';
import {park} from '../../shared/park.js';

const $=id=>document.getElementById(id);
const {renderer,scene,camera,follow,sun}=createStage($('c'),{far:215,groundLight:0xb0a484});
const ctl=createControls($('c'),$('stick'),$('knob'));
const walk=createWalker(camera,{controls:ctl,dist:2.65,height:1.27,look:.54,minDist:2.47});
const FIELD=30, HOME_R=1.3, ROUND=90, R=.045, G=9.8, BOOST=1.15, REFILL=4;
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
park(scene,lowEnd);
const light=new T.DirectionalLight(0xffeed9,.96);
light.position.set(-2.8,4,-4);scene.add(light);sun.intensity=1.69;

function circle(radius,color,y,inside=0){
  const geom=inside?new T.RingGeometry(inside,radius,64):new T.CircleGeometry(radius,64);
  const c=new T.Mesh(geom,new T.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false}));
  c.rotation.x=-Math.PI/2;c.position.y=y;scene.add(c);return c;
}
const home=circle(HOME_R,0xfffcde,.013,HOME_R-.042);
const cloth=circle(.82,0xd55944,.015);
const ring=circle(.50,0xfff99c,.026,.423);
const spot=circle(.099,0x293d1c,.014);
const ball=new T.Mesh(new T.SphereGeometry(R,16,12),new T.MeshStandardMaterial({color:0xe9f334}));
scene.add(ball);
ball.visible=false;
prop('coperta',m=>{cloth.visible=false;m.receiveShadow=true;scene.add(m)});
prop('palla',m=>{ball.material=m.material;ball.geometry=m.geometry});
const trail=Array.from({length:11},()=>{
  const dot=new T.Mesh(new T.SphereGeometry(1,7,5),new T.MeshBasicMaterial({color:0xffffae}));
  dot.visible=false;scene.add(dot);return dot;
});
const joker=await createJoker({detail:lowEnd?.8:1});
scene.add(joker.group);
document.documentElement.dataset.joker=joker.tripo?'tripo':'classico';
const pos=new T.Vector3(0,0,-2),bp=new T.Vector3(),bv=new T.Vector3(),landing=new T.Vector3(),labelPos=new T.Vector3();
const aim=$('target'),sprint=$('sprint'),msg=$('msg'),arrow=$('arrow');
let playing=false,phase='wait',score=0,wait=0,timeLeft=ROUND,bounces=0,t=0;
let throws=0,delivered=0,doubles=0,bonus=false,boost=0,cool=0,msgT=0,seed=1;
function random(){return (seed=seed*16807%2147483647)/2147483647}
function say(text,life=1.2){msg.textContent=text;msg.classList.add('on');msgT=life}
function throwBall(){
  // Il primo lancio cade nel campo visivo. I successivi cambiano lato.
  const a=throws===0?.12:walk.camYaw+(random()-.5)*Math.PI*1.52;
  const distance=throws===0?8.6:8+random()*Math.min(11,4+throws*1.3);
  const duration=1.23+distance*.029;
  landing.set(Math.sin(a)*distance,R,Math.cos(a)*distance);
  bp.set(0,1.14,0);
  bv.set(landing.x/duration,(R-bp.y)/duration+.5*G*duration,landing.z/duration);
  throws++;bounces=0;phase='ball';ball.visible=true;
  trail.forEach(o=>o.position.copy(bp));
}
function start(){
  seed=Date.now()%2147483646+1;
  pos.set(0,0,-2);walk.face(0);walk.speed=0;
  timeLeft=ROUND;phase='wait';wait=.67;
  boost=cool=score=delivered=doubles=throws=bounces=msgT=0;
  msg.classList.remove('on');playing=true;bonus=false;
  $('start').hidden=$('end').hidden=true;$('hud').hidden=false;
  ball.visible=false;ctl.clear();refresh();
}
function finish(){
  playing=false;$('hud').hidden=true;
  const best=getBest('riporto'),record=score>best;
  if(record)setBest('riporto',score);
  $('summary').textContent=record?'Nuovo record!':'Tempo scaduto';
  $('final').textContent=score+(score===1?' punto':' punti');
  $('results').textContent=delivered+(delivered===1?' riporto':' riporti')+'  ·  '+doubles+(doubles===1?' presa doppia':' prese doppie');
  $('best').textContent='Miglior punteggio · '+Math.max(score,best);
  $('end').hidden=false;$('again').focus();
}
function dash(){
  if(!playing||session.paused||cool>0)return;
  boost=BOOST;cool=REFILL;refresh();
}
function physics(dt){
  if(phase==='wait'){
    wait-=dt;if(wait<=0)throwBall();return;
  }
  if(phase==='carry'){
    if(Math.hypot(pos.x,pos.z)<HOME_R){
      delivered++;if(bonus)doubles++;
      score+=bonus?2:1;chime();
      say(bonus?'Presa doppia!  +2':'Bravo Joker!  +1');
      phase='wait';wait=.76;ball.visible=false;
    }
    return;
  }
  // Individua il contatto col suolo anche fra due fotogrammi.
  let left=dt;
  while(left>1e-7){
    if(bp.y<=R && bv.y===0){
      const k=Math.exp(-2.2*left);
      bp.addScaledVector(bv,(1-k)/2.2);bv.multiplyScalar(k);break;
    }
    const contact=(bv.y+Math.sqrt(bv.y*bv.y+2*G*Math.max(0,bp.y-R)))/G;
    const h=Math.min(contact,left);
    bp.addScaledVector(bv,h);bp.y-=G*h*h*.5;bv.y-=G*h;
    left-=h;
    if(h===contact){
      bp.y=R;bounces++;
      bv.y=bv.y<-.85?-.44*bv.y:0;
      bv.x*=.54;bv.z*=.54;
    }
  }
  const br=Math.hypot(bp.x,bp.z);
  if(br>FIELD-1){bp.x*=(FIELD-1)/br;bp.z*=(FIELD-1)/br;bv.x=bv.z=0}
  if(Math.hypot(bp.x-pos.x,bp.z-pos.z)<.62 && bp.y<.69){
    bonus=bounces<2;phase='carry';
    say(bonus?'Presa! Vale doppio':'Presa!',.86);
  }
}
function refresh(){
  const carried=phase==='carry',thrown=phase==='ball',first=thrown&&bounces===0;
  const goal=first?landing:bp;
  const x=carried?0:goal.x,z=carried?0:goal.z;
  const dx=x-pos.x,dz=z-pos.z,r=Math.hypot(dx,dz);
  arrow.style.transform='rotate('+(walk.camYaw-Math.atan2(dx,dz))+'rad)';
  arrow.style.display=phase==='wait'?'none':'block';
  $('gv').textContent=phase==='wait'?'Pronti…':(carried?'Torna alla coperta':first?'Vai al cerchio':'Prendi la pallina')+' · '+Math.round(r)+' m';
  $('sv').textContent=score;
  const s=Math.ceil(timeLeft);
  $('tv').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  $('time').classList.toggle('urgent',s<=10);
  sprint.disabled=cool>0;sprint.classList.toggle('active',boost>0);
  $('dashLabel').textContent=boost>0?'Vai!':cool>0?Math.ceil(cool)+' s':'Scatto';
  sprint.style.setProperty('--charge',100*(boost>0?boost/BOOST:1-cool/REFILL)+'%');
  ring.visible=thrown;ring.position.set(x,.023,z);
  const scale=(first?1.62:.91)*(reduced?1:1+.105*Math.sin(t*7));ring.scale.set(scale,scale,1);
  home.material.opacity=carried?1:.6;
  home.material.color.setHex(carried?0xffdc50:0xfff9d1);
  spot.visible=thrown;spot.position.set(bp.x,.014,bp.z);spot.material.opacity=.52/(1+bp.y);
  if(carried){
    (joker.mouth||joker.head).getWorldPosition(bp);
    if(!joker.mouth){bp.x+=Math.sin(walk.heading)*.13;bp.z+=Math.cos(walk.heading)*.13;bp.y-=.035}
  }
  ball.position.copy(bp);
  if(carried&&joker.tripo)ball.position.y-=.019;
  ball.scale.setScalar(carried?(joker.tripo?.765:1):1.24);
  for(let i=trail.length-1;i>=0;i--){
    const dot=trail[i];dot.visible=thrown&&bounces<2&&!reduced;
    dot.position.copy(i?trail[i-1].position:bp);dot.scale.setScalar(.032*(1-i/trail.length));
  }
  camera.updateMatrixWorld();
  labelPos.set(x,carried?1.02:first?.64:.52,z).project(camera);
  const sx=(labelPos.x+1)*innerWidth/2,sy=(1-labelPos.y)*innerHeight/2;
  aim.hidden=phase==='wait'||r<2.8||labelPos.z>1||labelPos.z<0||sx<54||sx>innerWidth-54||sy<(innerWidth<=680?151:107)||sy>innerHeight-30;
  if(!aim.hidden){
    aim.style.transform='translate('+sx+'px,'+sy+'px) translate(-50%,-100%)';
    aim.firstElementChild.textContent=carried?'Coperta':first?'Qui!':bounces===1?'×2':'Pallina';
  }
}
let introHeight=0;
const observeCard=new ResizeObserver(([entry])=>{introHeight=entry.target.offsetHeight});
observeCard.observe(document.querySelector('#start .card'));
function preview(dt){
  const small=innerWidth<=680 && (innerHeight>=innerWidth || innerHeight>520);
  const lean=small?-.095:-.226;
  const space=Math.max(.31,1-(introHeight+30)/innerHeight);
  const half=Math.tan(camera.fov*Math.PI/360);
  const scale=small?Math.max(.441/(half*space),.331/(half*camera.aspect)):Math.max(1.27,1.64/camera.aspect);
  joker.group.rotation.y=Math.PI-.61+(reduced?0:.1*Math.sin(t*.56));
  joker.group.position.set(0,0,0);
  joker.update(dt,{speed:0,pant:1});
  camera.position.set(0,.357,-scale);
  camera.lookAt(-lean*camera.aspect,small?.248-scale*half*(1-space):.263,0);
  ring.visible=spot.visible=false;
  follow(0,0);
  renderer.render(scene,camera);
}
function step(dt,draw=true){
  if(session.paused)return;
  if(!playing){
    if(draw&&!$('start').hidden){t+=dt;preview(dt)}
    return;
  }
  t+=dt;
  timeLeft=Math.max(0,timeLeft-dt);
  if(timeLeft===0){finish();return}
  if(msgT>0&&(msgT-=dt)<=0)msg.classList.remove('on');
  cool=Math.max(0,cool-dt);boost=Math.max(0,boost-dt);
  walk.maxV=boost>0?10:5.6;
  const [ix,iy]=ctl.read();walk.steer(dt,ix,iy);
  pos.x+=Math.sin(walk.heading)*walk.speed*dt;pos.z+=Math.cos(walk.heading)*walk.speed*dt;
  if(pos.length()>FIELD)pos.setLength(FIELD);
  const prev=phase;
  physics(dt);
  joker.group.position.copy(pos);joker.group.rotation.y=walk.heading;
  joker.update(dt,{speed:walk.speed,turn:walk.turn,carry:phase==='carry',ears:walk.speed>3?.6:0});
  walk.follow(dt,pos.x,pos.z);follow(pos.x,pos.z);
  const baseFov=innerWidth<innerHeight?62:48;
  const wide=!reduced && phase==='ball' && !bounces ? Math.min(13,Math.max(0,bp.y-1)*7.5) : 0;
  const angle=T.MathUtils.damp(camera.fov,baseFov+wide,6,dt);
  if(Math.abs(angle-camera.fov)>.0001){camera.fov=angle;camera.updateProjectionMatrix()}
  if(draw||prev!==phase)refresh();
  if(draw)renderer.render(scene,camera);
}
const session=runGame({action(hit){if(hit(0)||hit(7))dash()},step,controls:ctl,active:()=>playing,restart:start,title:'Riporto'});
$('go').disabled=false;$('go').textContent='Gioca';
$('go').onclick=$('again').onclick=start;
sprint.addEventListener('pointerdown',e=>{e.preventDefault();dash()});
sprint.addEventListener('click',e=>{if(!e.detail)dash()});
addEventListener('keydown',e=>{if(playing&&e.code==='Space'&&e.target.id!=='pauseGame'){e.preventDefault();if(!e.repeat)dash()}});
window.__g={step,inp:ctl.inp,start,dash,sim:n=>{for(let i=0;i<n;i++)step(1/60,false)},
 st:()=>({yaw:walk.camYaw,pos:pos.toArray(),ball:bp.toArray(),phase,score,timeLeft,playing,paused:session.paused,
  bounces,bonus,boost,cool,delivered,doubles,landing:landing.toArray()})};
