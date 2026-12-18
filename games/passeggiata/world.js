import {needs} from './needs.js?v=15';
import {companion} from './companion.js?v=13';
import {addMallards} from './mallards.js';
import {createTracks} from './tracks.js?v=15';
import {daylight} from './daylight.js?v=15';
import {silhouette} from './silhouette.js?v=13';
import {prefs,resolution} from '../../shared/settings.js?v=15';
import * as T from '../../shared/three.module.min.js';
import {createJoker,choice} from '../../shared/dog.js?v=13';
import {floorY,makeTerrain,clamp,smooth} from './terrain.js?v=12';
import {createScenery} from './scenery.js?v=12';
import {addLake} from './lake.js?v=12';

export async function makeWorld(canvas){
  const compact=matchMedia('(pointer:coarse)').matches||innerWidth<740;
  const renderer=new T.WebGLRenderer({canvas,antialias:!compact||choice()==="classico",powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.05,780);
  scene.fog=new T.FogExp2(0xaecde5,.00455);
  const sun=new T.DirectionalLight(0xfff0d7,2.74);
  sun.shadow.mapSize.setScalar(compact?1024:2048);
  sun.castShadow=true;
  const radius=compact?19:26;
  Object.assign(sun.shadow.camera,{left:-radius,right:radius,bottom:-radius,top:radius,near:.5,far:132});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.023;sun.shadow.bias=-.00022;
  const hemi=new T.HemisphereLight();
  scene.add(hemi,sun,sun.target);
  const [maps,dog,luna]=await Promise.all([makeTerrain(scene,compact),createJoker({detail:compact&&choice()==="classico"?.63:1}),
    createJoker({model:'luna'})]);
  const scenery=createScenery(scene,maps,compact);
  const {light,apply}=daylight(scene,sun,hemi,maps.sky);
  const flock=addMallards(scene);
  camera.layers.enable(1);
  const lake=addLake(scene,renderer,compact,light);
  const shade=silhouette(renderer,dog,maps.soil,scenery.pier,compact,luna);
  document.documentElement.dataset.joker=dog.tripo?'tripo':'classico';
  // Le ombre della vegetazione restano ferme fra un settore e l'altro.
  // Una penombra aderente al terreno si muove con il cane.
  dog.group.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=false;o.receiveShadow=true;
    if(compact&&o.name==='Ciuffi')o.material.color.multiplyScalar(.72);
  });
  const tracks=createTracks(scene);
  const footprint=new T.Group();
  scene.add(footprint);footprint.add(dog.group);
  const relief=needs(scene,dog,footprint);
  const disc=document.createElement('canvas');disc.width=disc.height=128;
  const g=disc.getContext('2d'),grad=g.createRadialGradient(64,64,3,64,64,64);
  grad.addColorStop(0,'rgba(24,16,7,.66)');grad.addColorStop(.58,'rgba(23,21,11,.4)');grad.addColorStop(1,'rgba(26,35,12,0)');
  g.fillStyle=grad;g.fillRect(0,0,128,128);
  const shadow=new T.Mesh(new T.PlaneGeometry(.61,1.12),new T.MeshBasicMaterial({map:new T.CanvasTexture(disc),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
  shadow.rotation.x=-Math.PI*.5;shadow.position.y=.019;footprint.add(shadow);
  let quality=1;
  function size(){
    const w=innerWidth,h=innerHeight;
    renderer.setPixelRatio(resolution(quality)*Math.min(compact?1.4:1.75,devicePixelRatio,Math.sqrt((compact?1.13e6:2.1e6)/w/h)));
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.fov=camera.aspect<.82?65:camera.aspect>2?50:54;
    camera.updateProjectionMatrix();
  }
  size();addEventListener('resize',size);addEventListener('preferences',size);
  function ground(root,dt,{x,z,heading}){
    const h=floorY(x,z);
    root.position.set(x,h+.007,z);
    const fx=Math.sin(heading)*.23,fz=Math.cos(heading)*.23;
    const pitch=clamp(Math.atan2(floorY(x-fx,z-fz)-floorY(x+fx,z+fz),.46),-.42,.42);
    const tilt=clamp(Math.atan2(floorY(x+fz,z-fx)-floorY(x-fz,z+fx),.46),-.32,.32);
    const follow=dt?1-Math.exp(-dt*20):1;
    const r=root.rotation;
    r.set(r.x+(pitch-r.x)*follow,heading,r.z+(tilt-r.z)*follow,'YXZ');
  }
  function contactShadow(mesh,clip,t){
    const jump=clip==='Salta'?Math.max(0,(t-.2)*(.7-t))*16:0;
    mesh.material.opacity=1-.6*jump;
    mesh.scale.setScalar(1+.25*jump);
  }
  let friend,partner;
  if(luna){
    dog.addClip?.(luna.invite);
    partner=new T.Group();
    scene.add(partner);
    const contact=shadow.clone();
    contact.material=shadow.material.clone();
    partner.add(luna.group,contact);
    luna.group.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}});
    friend=companion(luna,scenery.obstacles,(dt,p,clip,time)=>{
      ground(partner,dt,p);
      contactShadow(contact,clip,time);
    },createTracks(scene,true));
    partner.visible=false;
  }
  let tx=Infinity,tz=Infinity;
  function place(dt,state){
    const {x,z,heading,speed}=state;
    const h=floorY(x,z);
    ground(footprint,dt,state);
    const greeting=friend?.update(dt,state);
    if(partner)partner.visible=luna.group.visible;
    contactShadow(shadow,state.clip,state.clipTime);
    const bird=flock.update(dt,state);
    let interest;
    if(bird&&!state.clip&&!state.sniff&&speed<.26){
      const offset=Math.atan2(bird.x-x,bird.z-z)-heading;
      const yaw=Math.atan2(Math.sin(offset),Math.cos(offset));
      if(Math.abs(yaw)<1.32)interest={yaw:clamp(yaw,-.66,.66),nod:Math.atan2(h+.17,Math.hypot(x-bird.x,z-bird.z))};
    }
    const bow=dog.tripo&&greeting?.clip;
    dog.update(dt,{...tracks(dt,state),interest:greeting?.interest||interest,happy:greeting?.happy,
      clip:bow||state.clip,clipTime:bow?greeting.clipTime:state.clipTime,
      speed,pant:true,calm:state.sniff>0,turn:state.turn});
    relief(dt,state);
    if(apply()||Math.hypot(tx-x,tz-z)>8){
      tx=x;tz=z;sun.target.position.set(x,h,z);sun.position.copy(sun.target.position).addScaledVector(light.direction.value,65);
      renderer.shadowMap.needsUpdate=true;
    }
  }
  const {obstacles}=scenery;
  function render(time,state){
    const {x,z,yaw,distance}=state;
    const overlook=prefs.camera?smooth(8,11.6,-z)*(1-smooth(1.2,1.8,Math.abs(x))):0;
    const pitch=state.pitch+.095*overlook*smooth(.6,1,Math.cos(yaw));
    const dx=Math.sin(yaw),dz=-Math.cos(yaw);
    const h=floorY(x,z)+.31;
    let length=distance*Math.cos(pitch);
    // Ritrai la camera se un tronco si interpone tra l'obiettivo e Joker.
    for(const obs of obstacles){
      const vx=x-obs.x,vz=z-obs.z,k=vx*dx+vz*dz;
      if(k<.1||k>length+obs.r||Math.abs(vx*dz-vz*dx)>obs.r+.17)continue;
      if(floorY(obs.x,obs.z)+obs.h>h+k*Math.tan(pitch)-.04)length=Math.min(length,Math.max(.66,k-obs.r-.18));
    }
    const cx=x-dx*length,cz=z-dz*length;
    const eye=Math.max(h+length*Math.tan(pitch),floorY(cx,cz)+.32,.37);
    camera.position.set(cx,eye,cz);
    camera.lookAt(x+dx*.5,h+(eye-h)*.50,z+dz*.5);
    shade(footprint.position,light.direction.value);
    scenery.update(time,camera);lake(time,camera,flock.water.visible&&Math.hypot(x,z+15)<15);
    renderer.render(scene,camera);
  }
  function adapt(value){
    const v=clamp(value,.65,1);if(quality!==v){quality=v;size()}
  }
  return {place,render,obstacles,adapt,compact,friend};
}
