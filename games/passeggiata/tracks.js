import {splashes} from './splashes.js';
import * as T from '../../shared/three.module.min.js';
import {floorY,shore,trail,PIER} from './terrain.js?v=12';
import {footfall} from '../../shared/sound.js?v=15';

// Fasi ricavate dalle quote dei quattro metacarpi/metatarsi nel GLB.
// [fotogramma di appoggio, lato, posizione lungo l'asse del cane, accento]
const trot={stride:.356,frames:14,beats:[[0,-1,.272,true],[.45,1,-.128],[7,1,.272,true],[7.45,-1,-.128]]};
const gallop={stride:.64,frames:16,beats:[[2.8,1,.116,true],[3.9,-1,.17],[5.8,1,-.103,true],[8,-1,-.09]]};
function surface(x,z){
  if(Math.abs(x)<1.52&&z<=0&&z>=PIER.end-.35)return 'wood';
  if(floorY(x,z)<0)return 'water';
  if(shore(x,z)<2&&Math.abs(x)>1.6)return 'shore';
  return trail(x,z)<1.2?'trail':'grass';
}

function padMap(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');
  // Quattro dita sfalsate, piccole punte e cuscinetto palmare trilobato.
  g.filter='blur(1.7px)';
  for(const [color,y] of [['#fff4c986',2],['#281a11db',0]]){
    g.fillStyle=color;
    for(const [x,z,r] of [[26,58,-.41],[50,36,-.16],[78,36,.16],[102,58,.41]]){
      g.beginPath();g.ellipse(x,z+y,11,16,r,0,Math.PI*2);g.fill();
      g.beginPath();g.ellipse(x+r*18,z-19+y,2.1,4.2,r,0,Math.PI*2);g.fill();
    }
    g.save();g.translate(0,y);
    g.beginPath();g.moveTo(34,94);
    g.bezierCurveTo(32,85,54,60,64,61);g.bezierCurveTo(76,60,99,85,94,97);
    g.bezierCurveTo(91,113,73,102,64,103);g.bezierCurveTo(56,102,36,113,34,94);
    g.fill();g.restore();
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}

export function createTracks(scene,partner=false){
  const count=72,geo=new T.PlaneGeometry(.057,.066).rotateX(-Math.PI/2).rotateY(Math.PI);
  const alpha=new T.InstancedBufferAttribute(new Float32Array(count),1);
  geo.setAttribute('strength',alpha);
  const material=new T.MeshBasicMaterial({map:padMap(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  material.onBeforeCompile=s=>{
    s.vertexShader='attribute float strength; varying float intensity;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n intensity=strength;');
    s.fragmentShader='varying float intensity;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.a*=intensity;');
  };
  const tracks=new T.InstancedMesh(geo,material,count);
  tracks.name=partner?'Orme di Luna':'Orme';tracks.frustumCulled=false;tracks.count=0;scene.add(tracks);
  const lifetime=new Float32Array(count),stamp=new T.Object3D();
  const ripples=partner?null:splashes(scene);
  let wet=0,index=0,phase=0,gait=trot,lastX,lastZ,lastClip,lastTime;
  function print(x,z,dir,ground){
    if(ground==='water'){
      wet=3.4; ripples?.add(x,z,gait===trot?.56:.78);
      return;
    }
    if(!wet&&(ground==='wood'||ground==='grass'))return;
    lifetime[index]=ground==='shore'?11:ground==='trail'?6:wet*1.6;
    stamp.position.set(x,floorY(x,z)+.003,z);
    const slope=(a,b)=>Math.atan2(floorY(x+a,z+b)-floorY(x-a,z-b),.08);
    const dx=.04*Math.sin(dir),dz=.04*Math.cos(dir);
    stamp.rotation.set(-slope(dx,dz),dir,slope(dz,-dx),'YXZ');
    stamp.updateMatrix();tracks.setMatrixAt(index,stamp.matrix);
    tracks.instanceMatrix.needsUpdate=true;
    index=(index+1)%count;tracks.count=Math.min(count,tracks.count+1);
  }
  return (dt,state)=>{
    const {x,z,heading,speed,clip,gain=1}=state;
    if(lastX===undefined||state.teleport){
      wet=0;lastX=x;lastZ=z;phase=0;tracks.count=index=0;lastClip=null;
    }
    const dx=x-lastX,dz=z-lastZ,d=Math.hypot(dx,dz);
    lastX=x;lastZ=z;
    wet=Math.max(0,wet-d-dt*.17);
    if(dt||state.teleport)ripples?.update(dt);
    const onGround=!clip&&!state.sniff;
    if(onGround&&d>.0001&&d<1&&speed>=.16){
      gait=speed>2.12?gallop:speed<1.86?trot:gait;
      const next=phase+d/gait.stride;
      const sx=Math.sin(heading),cz=Math.cos(heading);
      for(const [frame,side,off,accent] of gait.beats){
        let at=frame/gait.frames;
        if(at<phase)at++;
        if(at>=next)continue;
        const f=(next-at)/(next-phase);
        const px=x-f*dx+off*sx+side*.037*cz,pz=z-f*dz+off*cz-side*.037*sx;
        const ground=surface(px,pz);
        print(px,pz,heading+side*.06,ground);
        if(accent&&gain>0)footfall(ground,gain*Math.min(1,.32+speed*.19),side);
      }
      phase=next%1;
    }else if(lastClip==='Salta'&&clip==='Salta'&&state.clipTime>=.70&&lastTime<.70){
      const ground=surface(x,z);
      if(gain>0)footfall(ground,1.3*gain,1);
      for(const side of [-1,1])print(x+.19*Math.sin(heading)+side*.04*Math.cos(heading),
        z+.19*Math.cos(heading)-side*.04*Math.sin(heading),heading,ground);
    }
    lastClip=clip;lastTime=state.clipTime;
    for(let i=0;i<tracks.count;i++){
      lifetime[i]=Math.max(0,lifetime[i]-dt);
      alpha.setX(i,Math.min(.64,lifetime[i]*.15));
    }
    alpha.needsUpdate=true;
    return {phase,galloping:gait===gallop};
  };
}
