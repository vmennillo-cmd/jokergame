import {clamp,floorY,outer,shore,smooth} from './terrain.js?v=12';

const {atan2,cos,sin,hypot,abs,min,max,PI}=Math;
const wrap=a=>atan2(sin(a),cos(a));
const home={x:.89,z:4.7};
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const onPier=p=>abs(p.x)<1.65&&p.z<.38&&p.z>-13;
function relative(p,forward,right){
  const s=sin(p.heading),c=cos(p.heading);
  return {x:p.x+forward*s-right*c,z:p.z+forward*c+right*s};
}

// La compagna ha il proprio passo e le proprie pause. Non modifica mai
// i comandi del giocatore né lo blocca contro un ostacolo.
export function companion(luna,obstacles,place,tracks){
  let active,waiting,elapsed,speed,side,inviting,bow,response;
  let previous,stuck,rest,started,reply,auto,view;
  const p={...home,heading:-.9};
  function reset(){
    Object.assign(p,home,{heading:-.9});
    active=waiting=inviting=false;
    elapsed=speed=stuck=rest=0;
    previous=reply=null;auto=false;view=0;bow=response=Infinity;side=1;started=true;
  }
  function safe(q){
    if(onPier(q)||outer(q.x,q.z)>.986||shore(q.x,q.z)<.56||floorY(q.x,q.z)<.01)return false;
    for(const o of obstacles){
      if((q.x-o.x)**2+(q.z-o.z)**2<(o.r+.21)**2)return false;
    }
    return true;
  }
  function target(j){
    if(onPier(j))return {x:.86,z:1.04};
    if(!safe(j)){
      // Mantieni una via d'uscita anche quando Joker guada l'acqua.
      for(let d=.9;d<6;d+=.6){
        const q=relative({...j,heading:atan2(j.x*.34,j.z+29)},d,.54);
        if(safe(q))return q;
      }
    }
    const run=j.speed>.18;
    const forward=run?.72+.54*sin(2*elapsed):.88;
    const right=run?.89+.18*sin(3.2*elapsed):.48;
    for(const k of [side,-side]){
      const q=relative(j,forward,k*right);
      if(safe(q)){side=k;return q}
    }
    return j;
  }
  function arrive(j){
    // Dopo il viaggio rapido riparti da un punto libero vicino alla meta.
    const center=target(j);
    for(const angle of [PI,2,-2,1,-1,0]){
      const q=relative({...center,heading:PI-j.yaw+angle},3.7,side);
      if(!safe(q)||distance(q,j)<1.4)continue;
      Object.assign(p,q,{heading:atan2(center.x-q.x,center.z-q.z)});
      speed=stuck=0;return;
    }
  }
  function toggle(j){
    active=!active;
    inviting=active;reply=null;bow=response=Infinity;
    waiting=active&&(onPier(j)||shore(j.x,j.z)<.56);
    if(active&&distance(p,j)>12)arrive(j);
    rest=0;
    return active;
  }
  function steer(dt,j,q,pace){
    const gap=distance(p,j),d=distance(p,q);
    const avoid=gap<.65;
    let desired=atan2(q.x-p.x,q.z-p.z);
    if(avoid)desired=atan2(p.x-j.x,p.z-j.z);
    const moving=avoid||d>.14;
    if(!moving)desired=active?atan2(j.x-p.x,j.z-p.z):p.heading;
    const error=wrap(desired-p.heading);
    const turn=clamp(error,-1,1);
    p.heading+=clamp(error,-6*dt,6*dt);
    const goal=avoid?3.5:moving?min(pace,d*4)*clamp(1.38-abs(error)*.68):0;
    speed+=(goal-speed)*(1-Math.exp(-dt*(goal>speed?7:13)));
    const step=min(dt*speed,avoid?.78-gap:d);
    if(step<.0005)return {turn,speed:0};
    // Sonda anche ai lati per girare intorno a tronchi e panchine.
    for(const a of [0,.48,-.48,.96,-.96,1.52,-1.52]){
      const h=(avoid?desired:p.heading)+a;
      const next=relative({...p,heading:h},step,0);
      if(distance(next,j)<min(.65,gap)||!safe(next))continue;
      Object.assign(p,next);
      p.heading+=a*min(1,dt*5);
      return {turn,speed:step/dt};
    }
    return {turn,speed:0};
  }
  function update(dt,j){
    if(!started){luna.group.visible=false;return}
    elapsed+=dt;bow+=dt;response+=dt;
    if(j.teleport&&active){arrive(j);bow=response=Infinity;reply=null}
    const gap=distance(p,j);
    waiting=active&&(onPier(j)||shore(j.x,j.z)<.56);
    const close=active&&!waiting&&gap<1.6;
    if(close&&j.clip!==previous&&['Abbaia','Salta'].includes(j.clip)){
      reply=j.clip==='Salta'?'Salta':'Invito';
      bow=-.37;
    }
    previous=j.clip;
    const still=j.speed<.15&&!j.clip&&!j.sniff;
    if(close&&inviting&&still&&gap<1.17&&distance(p,target(j))<.32&&bow>=2.4){
      inviting=false;auto=true;reply='Invito';bow=0;response=-.42;
    }
    if(!still||!close)response=Infinity;
    if(j.teleport)view=0;
    else if(response<3)view=smooth(-.42,.51,response)*smooth(2.95,1.97,response);
    else view=max(0,view-dt*3);
    if(gap>2.2||j.speed>.3&&reply!=='Salta')bow=Infinity;
    if(bow>=(reply==='Salta'?1:2.4))reply=null;
    const play=reply&&bow>=0;
    let q,pace;
    if(!active){
      const wander=max(0,elapsed-4);
      q={x:home.x+1.6*sin(.34*wander),z:home.z+.67*sin(.53*wander)};
      pace=.77;
    }else{
      q=play&&j.speed<.3?p:target(j);
      pace=waiting?2.45:min(4.4,max(1.42,j.speed+.46,distance(p,q)*1.6));
    }
    const motion=steer(dt,j,q,pace);
    stuck=active&&!waiting&&gap>4&&motion.speed<.05?stuck+dt:0;
    if((stuck>2.4&&gap>5||gap>14)&&active&&!waiting)arrive(j);
    rest=motion.speed<.14?rest+dt:0;
    const clip=play?reply:null;
    const gait=tracks(dt,{...p,speed:motion.speed,clip,clipTime:bow,teleport:j.teleport,
      gain:.52*(1-smooth(1,6,gap))});
    const angle=wrap(atan2(j.x-p.x,j.z-p.z)-p.heading);
    const watching=active&&gap<3&&!play&&abs(angle)<1.4;
    luna.group.visible=gap<32;
    if(luna.group.visible){
      place(dt,p,clip, bow);
      luna.update(dt,{...motion,...gait,happy:close,pant:true,
        calm:!play&&rest>.4&&(!active||j.sniff>0||rest%9>7),
        interest:watching?{yaw:clamp(angle,-.61,.61)}:null,
        clip,clipTime:bow,firstFrame:j.teleport});
    }
    if(still&&active&&gap<3){
      const yaw=wrap(atan2(p.x-j.x,p.z-j.z)-j.heading);
      const interest=abs(yaw)<1.4?{yaw:clamp(yaw,-.59,.59),nod:play&&reply==='Invito'?.1:0}:null;
      return {interest,happy:true,clip:response>=0&&response<2.4?'Invito':null,clipTime:response};
    }
  }
  function frame(j){
    if(!auto||!view)return j;
    const mix=view;
    const portrait=innerWidth<innerHeight;
    const angle=PI-j.heading-side*(portrait?.53:.91);
    const distance=portrait?max(innerHeight/innerWidth*1.54,2.1):max(1.38,2.35*innerHeight/innerWidth);
    return {...j,x:j.x+(p.x-j.x)*.46*mix,z:j.z+(p.z-j.z)*.46*mix,
      yaw:j.yaw+wrap(angle-j.yaw)*mix,pitch:j.pitch+(.14-j.pitch)*mix,
      distance:j.distance+(distance-j.distance)*mix};
  }
  return {reset,toggle,update,frame,cancelView(){auto=false},status:()=>({...p,active,waiting,speed,action:reply,answer:response>=0&&response<2.4})};
}
