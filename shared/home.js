import {MEDAL,getBest,medalFor} from './medals.js';
import {choice,remember} from './dog.js';

const games=[
  ['riporto','Riporto','Prendi la pallina e torna alla coperta','1:30','#fff0ad'],
  ['passeggiata','Passeggiata','Esplora il Lago delle Ginestre','Libera','#d5eddf'],
  ['raccolta','Raccolta','Trova i 12 ossi della pista ciclabile','5:00','#ffebc6'],
  ['corsa','Corsa','Supera 5 porte e schiva gli ostacoli','5:00','#ffddd0'],
  ['odori','Caccia agli odori','Fiuta le tracce di 5 oggetti nascosti','5:00','#e1e6fe'],
];
const icons={
  riporto:`<ellipse cx="34" cy="51" rx="22" ry="4" fill="#844e1928"/><g transform="rotate(32 31 30)"><circle cx="31" cy="30" r="21.5" fill="#a2bc28"/><circle cx="29" cy="28" r="19.5" fill="#cfe039"/><path d="M17 14q20 16 0 32m28-32Q25 30 45 46" fill="none" stroke="#fffde1" stroke-width="3"/><circle cx="31" cy="30" r="21.5" fill="none" stroke="#495e29" stroke-width="2"/><ellipse cx="28" cy="16" rx="6" ry="2" fill="#eaff86"/></g>`,
  passeggiata:`<path d="M6 48Q26 24 31 37 44 14 58 47L56 52H9z" fill="#91be64"/><path d="M31 51c18-12-20-4 3-17" stroke="#ffedba" stroke-width="6" fill="none"/><g stroke="#225040" stroke-width="2"><path d="M16 43V31m31 3V23"/><path d="M7 32Q8 16 16 10q8 6 9 22-7 6-18 0Z" fill="#55a47a"/><circle cx="47" cy="17" r="9" fill="#ff8750"/><path d="M47 25l-4-4h8Z" fill="#ff8750" stroke="none"/></g><circle cx="47" cy="17" r="3" fill="#fff"/>`,
  raccolta:`<ellipse cx="32" cy="50" rx="20" ry="3" fill="#8f55222d"/><g transform="rotate(-37 32 32)"><path d="M21 25C21 11 2 17 9 32 2 47 21 53 21 39h22c0 14 19 8 12-7 7-15-12-21-12-7Z" fill="#e1bf91" stroke="#67472d" stroke-width="2"/><path d="M21 26C20 15 4 17 11 32 6 43 18 46 20 34h24c2 12 14 9 9-2 7-15-9-17-10-6Z" fill="#fffdf0"/></g><path d="M12 9v9m-4-4h8m33 26v9m-4-4h8" stroke="#e79326" stroke-width="3" stroke-linecap="round"/>`,
  corsa:`<ellipse cx="34" cy="52" rx="23" ry="3.7" fill="#962e1624"/><g stroke="#6b3b2b" stroke-width="2" stroke-linejoin="round"><path d="M11 45h42v6H11z" fill="#de6235"/><path d="M27 11h10l12 34H15Z" fill="#ff7843"/></g><path d="M25 20h14l2.4 7H22.6Zm-4.1 12h22.2l2.5 7H18.4Z" fill="ivory"/><path d="M29 14 19 42" stroke="#ffffff67" stroke-width="3" stroke-linecap="round"/>`,
  odori:`<g stroke="#44476e" stroke-width="2"><path d="M9 42q0-16 12-18 12-3 23 0 11 2 11 18c0 12-13 12-23 6-10 6-23 6-23-6Z" fill="#d79b6b"/><path d="M18 29c0-9 28-9 28 0 0 7-9 13-14 13s-14-6-14-13Z" fill="#53404a"/></g><path d="M25 28q4-3 10-2" stroke="#ac979b" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M13 18Q8 14 13 9m15 6q-5-5 0-10m16 12q-5-4 0-8" stroke="#7b82c4" stroke-width="3" stroke-linecap="round" fill="none"/>`
};
function result(id,duration){
  const best=getBest(id);
  if(!best)return duration;
  const rank=['odori','corsa'].includes(id)?medalFor(id,best):-1;
  const badge=rank<0?'':'<i title="'+MEDAL[rank][0]+'" style="background:'+MEDAL[rank][1]+'"></i>';
  const text=id==='riporto'?String(best):Math.floor(best/60)+':'+String(Math.floor(best%60)).padStart(2,'0');
  return '<span>'+badge+text+'</span><small>Record</small>';
}
const version=choice();
remember(version);
for(const button of document.querySelectorAll('#models button')){
  button.setAttribute('aria-pressed',String(button.value===version));
  button.onclick=()=>{
    if(button.value===version)return;
    remember(button.value);
    location.replace('?modello='+button.value);
  };
}
function menu(){
  document.getElementById('list').innerHTML=games.map(([id,name,desc,duration,color])=>
    `<li><a class="game" href="games/${id}/?modello=${version}"><span class="ico" style="--tile:${color}"><svg viewBox="0 0 64 64" aria-hidden="true">${icons[id]}</svg></span>
    <span class="words"><span class="name">${name}</span><span class="desc">${desc}</span></span>
    <span class="meta">${result(id,duration)}</span><span class="play"><svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><path d="M4 1.8Q3 1 3 2.4v9.2q0 1.4 1 .6l7.2-4.3q1.6-.9 0-1.8z"/></svg></span></a></li>`
  ).join('');
}
menu();
addEventListener('pageshow',e=>{if(e.persisted)menu()});
async function preview(){
  const T=await import('./three.module.min.js');
  const {createJoker}=await import('./dog.js');
  const {park}=await import('./park.js');
  const {prop}=await import('./props.js');
  const canvas=document.getElementById('dog');
  const renderer=new T.WebGLRenderer({canvas,antialias:true});
  renderer.setPixelRatio(Math.min(1.7,devicePixelRatio));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.05,220);
  const key=new T.DirectionalLight(0xffefd6,2.1);
  key.position.set(1.8,3.8,-3.3);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-1.6,right:1.6,top:1.6,bottom:-1.6,near:.1,far:12});
  key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.002;
  const rim=new T.DirectionalLight(0xffe6bc,1.3);
  rim.position.set(-1,1,1);
  scene.add(key,rim,new T.HemisphereLight(0xfafaff,0xf5dec6,1.55));
  park(scene,true);
  const dog=await createJoker({model:version,detail:.85});
  scene.add(dog.group);
  if(!dog.tripo)dog.group.scale.setScalar(.76);
  let dirty=true,visible=true,ball;
  prop('palla',m=>{ball=m;fit();m.castShadow=true;scene.add(m);dirty=true});
  prop('coperta',m=>{m.receiveShadow=true;scene.add(m);dirty=true});
  function fit(){
    const w=canvas.clientWidth,h=canvas.clientHeight,r=w/h;
    renderer.setSize(w,h,false);camera.aspect=r;camera.updateProjectionMatrix();
    if(ball)ball.position.set(r>1?.316:.226,.053,r>1?-.112:-.174);
    camera.position.set(0,.348,-Math.max(h<320?1.18:1.04,.982/r));
    camera.lookAt(-.025,.226,0);dirty=true;
  }
  new ResizeObserver(fit).observe(canvas);fit();
  new IntersectionObserver(([e])=>visible=e.isIntersecting).observe(canvas);
  let yaw=.70,prev=null,now=0;
  canvas.onpointerdown=e=>{prev=e.clientX;canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(prev!==null){yaw+=(e.clientX-prev)*.013;prev=e.clientX;dirty=true}};
  canvas.onlostpointercapture=()=>prev=null;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function frame(t){
    if(visible && (dirty||(!reduced.matches&&t-now>=32))){
      const dt=reduced.matches?0:Math.min(.066,(t-now)/1000);
      dog.group.rotation.y=Math.PI+yaw;
      dog.update(dt,{speed:0,pant:1});
      renderer.render(scene,camera);dirty=false;now=t;
      canvas.style.opacity='1';
      document.getElementById('load').hidden=true;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
preview().catch(()=>{document.getElementById('load').textContent='Anteprima 3D non disponibile'});
