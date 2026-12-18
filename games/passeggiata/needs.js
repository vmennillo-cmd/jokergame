import * as T from '../../shared/three.module.min.js';
import {floorY,clamp,smooth} from './terrain.js?v=12';

export function needs(scene,dog,root){
  const tail=dog.group.getObjectByName('Coda');
  const foam=new T.MeshBasicMaterial({color:0xffdf70,transparent:true,opacity:.76,depthWrite:false});
  const drop=new T.SphereGeometry(1,7,5);
  const stream=new T.InstancedMesh(drop,foam,52);
  stream.name='Getto';stream.frustumCulled=false;scene.add(stream);
  const point=new T.Object3D(),origin=new T.Vector3(),end=new T.Vector3();
  const marks=[];
  let last,prev=0,wet;
  function ground(x,z){return Math.max(.002,floorY(x,z))}
  function mark(mesh){
    scene.add(mesh);marks.push({mesh,age:0});
    if(marks.length>20)remove(0);
    return mesh;
  }
  function remove(i){
    const {mesh}=marks.splice(i,1)[0];
    scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();
  }
  function puddle(){
    const geo=new T.CircleGeometry(1,36),p=geo.attributes.position;
    for(let i=1;i<p.count;i++){
      const a=(i-1)*Math.PI/18,r=1+.09*Math.sin(5*a)+.06*Math.cos(9*a);
      p.setXYZ(i,r*Math.cos(a),r*Math.sin(a),0);
    }
    const mesh=mark(new T.Mesh(geo,new T.MeshStandardMaterial({color:0xb78718,roughness:.16,
      transparent:true,opacity:.61,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})));
    mesh.name='Bagnato';mesh.position.copy(end);mesh.rotation.x=-Math.PI/2;
    const x=end.x,z=end.z;
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(
      ground(x-.08,z)-ground(x+.08,z),.16,ground(x,z-.08)-ground(x,z+.08)).normalize());
    return mesh;
  }
  function solid(i){
    const geo=new T.CapsuleGeometry(.019,.046,5,12),p=geo.attributes.position;
    for(let j=0;j<p.count;j++){
      const y=p.getY(j);
      p.setX(j,p.getX(j)*(1+.09*Math.cos(y*240))+y*y*4);
    }
    geo.computeVertexNormals();
    const mesh=mark(new T.Mesh(geo,new T.MeshStandardMaterial({color:[0x613720,0x56301c,0x70422a][i],roughness:.82,transparent:true})));
    mesh.name='Bisogno';
    const target=root.localToWorld(new T.Vector3((i-1)*.039,0,-.326-.026*(i%2)));
    target.y=ground(target.x,target.z)+.019;
    mesh.userData={from:origin.clone(),target,index:i};
  }
  return (dt,state)=>{
    const {clip,clipTime:t}=state;
    stream.count=0;
    if(state.teleport){while(marks.length)remove(0);last=null}
    if(last!==clip||t<prev){prev=0;wet=null}
    if(clip==='Pipì'&&t>1.28&&t<3.19){
      origin.set(.013,.181,-.115);root.localToWorld(origin);
      end.set(.35,0,-.139);root.localToWorld(end);
      end.y=ground(end.x,end.z)+.006;
      const flight=Math.sqrt(2*Math.max(.01,origin.y-end.y)/9.81);
      for(let i=0;i<52;i++){
        const u=(i+(t*210)%1)/52;
        const born=t-u*flight;
        if(born<1.28||born>2.91||i>38&&i%3===0)continue;
        point.position.lerpVectors(origin,end,u);
        point.position.y=origin.y+(end.y-origin.y)*u*u+.002*u*Math.sin(93*born);
        point.position.x+=.006*u*Math.sin(19*born);
        point.scale.setScalar(.0055+.001*Math.sin(41*born));
        point.updateMatrix();stream.setMatrixAt(stream.count++,point.matrix);
      }
      stream.instanceMatrix.needsUpdate=true;
      if(t>1.28+flight){
        wet??=puddle();
        const r=.025+.105*Math.sqrt(clamp((t-1.28-flight)/1.62));
        wet.scale.set(r,.78*r,1);
      }
    }
    if(clip==='Cacca'){
      if(tail){tail.getWorldPosition(origin);origin.y-=.036}
      else root.localToWorld(origin.set(0,.15,-.23));
      for(const [i,time] of [1.73,2.38,3.04].entries())if(prev<time&&t>=time)solid(i);
    }
    for(let i=marks.length-1;i>=0;i--){
      const m=marks[i],{mesh}=m,{from,target,index}=mesh.userData;
      m.age+=dt;
      if(m.age>=36){remove(i);continue}
      mesh.material.opacity=(from?1:.61)*smooth(36,30,m.age);
      if(!from||m.age>.85)continue;
      const u=clamp(m.age/.24),f=clamp((m.age-.24)/.16);
      mesh.scale.set(1,Math.max(.05,u),1);
      mesh.position.copy(from).lerp(target,.28*u+.72*f);
      mesh.position.y=Math.max(target.y,from.y-.04*u-4.905*Math.max(0,m.age-.24)**2);
      mesh.rotation.set((1.12+.32*index)*f,state.heading+index*.6,.08*u,'YXZ');
    }
    last=clip;prev=t;
  };
}
