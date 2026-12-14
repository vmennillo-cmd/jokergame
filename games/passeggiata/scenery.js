import * as T from '../../shared/three.module.min.js';
import {height,shore,trail,rng,outer,suitability,PIER} from './terrain.js?v=12';
import {addTrees} from './trees.js';
import {addMeadow} from './meadow.js';
import {createJetty,createBench} from './jetty.js';
import {addForest} from './forest.js';

const {cos,sin,abs,hypot}=Math;
export const stops=[
  {name:'Il pontile',x:0,z:5.95,yaw:0},
  {name:'La pineta',x:59,z:-29,yaw:-Math.PI*.42},
  {name:'La riva nord',x:0,z:-68,yaw:Math.PI},
  {name:'La quercia',x:-54,z:-45,yaw:Math.PI*.61},
  {name:'Il belvedere',x:20,z:34,yaw:-.31}
];
export function createScenery(scene,textures,compact){
  const rand=rng(7744),obstacles=[],placements=[];
  const block=(x,z,r,h)=>obstacles.push({x,z,r,h});
  const clear=(x,z,r)=>!obstacles.some(p=>hypot(x-p.x,z-p.z)<r+p.r)&&
     !stops.some(p=>hypot(x-p.x,z-p.z)<r+1.6);
  const pier=createJetty();pier.position.y=PIER.h;scene.add(pier);
  const benches=[[-3.14,5.48,2.77],[21,36.1,-.28],[-57.8,-45,1.08],[61.8,-26.5,-1.62],[-9.5,-63.5,.15]];
  for(const [x,z,theta] of benches){
    const bench=createBench();bench.rotation.y=theta;
    bench.position.set(x,height(x,z)-.028,z);scene.add(bench);
    for(let i=-1;i<=1;i++) block(x+i*.72*cos(theta),z-i*.72*sin(theta),.44,1);
  }
  function plant(x,z,kind,size){
    placements.push({x,z,y:height(x,z)-.08,kind,size,seed:placements.length+826});
    block(x,z,kind==='cypress'?.069*size:.031*size,kind==='cypress'?size:size*.6);
  }
  for(const tree of [[-5.8,4.4,'pine',10],[5,4.8,'oak',8.4],[8,3.8,'pine',11],
    [-13.3,1.5,'oak',8],[-17,2,'cypress',9],[-19.1,2.2,'cypress',7.4],
    [-55.8,-49,'oak',13],[63,-31,'pine',12],[62,-36,'pine',9.4],
    [54,-23,'pine',10],[49,-14,'pine',10.6],[52,-17,'pine',12.6],
    [-21,-60,'pine',12.6],[-24,-61,'pine',10],[-18,-63,'pine',11],
    [13,-59,'cypress',10],[14.5,-61,'cypress',8.1],[12,-62,'cypress',10.7],
    [-2.7,17.4,'oak',11.1],[4.4,17,'pine',9.9],[16,34.8,'pine',12],[26,33,'oak',9]]){
    if(shore(tree[0],tree[1])>1.3&&trail(tree[0],tree[1])>1.55)plant(...tree);
  }
  for(let i=0;i<1800&&placements.length<(compact?107:138);i++){
    const x=(rand()-.5)*178,z=(rand()-.5)*159-28;
    if(outer(x,z)>1.05||shore(x,z)<2.5||trail(x,z)<2.6||!clear(x,z,4.3))continue;
    if(z>-10&&z<14&&abs(x)<12||z>10&&z<34&&x>10&&x<25)continue;
    const kind=rand()<.16?'cypress':rand()<(x>38?.82:.35)?'pine':'oak';
    plant(x,z,kind,6.3+rand()*7.2);
  }
  const trees=addTrees(scene,placements,compact);
  addForest(scene,height,compact);
  // Rocce smussate e ciottoli con variazione continua del profilo.
  for(let k=0;k<4;k++){
    const big=k<2;
    const geo=new T.IcosahedronGeometry(1,big?3:1);
    const p=geo.attributes.position,n=geo.attributes.normal;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const f=1+.09*sin(5*x+2*z+k*3.1)*cos(y*5+k)+.053*sin(6*z+4*y)+.034*sin(x*11+3*z);
      p.setXYZ(i,x*f,y*f,z*f);
    }
    const mat=new T.MeshLambertMaterial({map:big?textures.rock:textures.stones});
    const mesh=new T.InstancedMesh(geo,mat,big?58:395);
    mesh.castShadow=big;mesh.receiveShadow=true;
    const obj=new T.Object3D();
    let count=0;
    for(let i=0;i<8000&&count<mesh.count;i++){
      const a=rand()*6.2832,r=big?.97+rand()*.65:.91+rand()*.23;
      const x=cos(a)*48*r,z=-29+sin(a)*28*r;
      const s=shore(x,z);
      if(abs(x)<3.8&&z>-17||s< -2||!big&&abs(s)>1.2)continue;
      if(big&&(trail(x,z)<2.5||!clear(x,z,1.2)||s>5&&rand()<.69))continue;
      const v=big?.41+rand()**2*1.46:.036+rand()**2*.21;
      obj.position.set(x,height(x,z)-v*.12,z);
      obj.rotation.set(rand()*.54,rand()*6.28,rand()*.47-.22);
      obj.scale.set(v,v*(.32+.54*rand()),v*(.74+.4*rand()));
      obj.updateMatrix();
      mesh.setMatrixAt(count,obj.matrix);
      mesh.setColorAt(count++,new T.Color(.95,1.02,1.11).multiplyScalar(.78+rand()*.86));
      if(big)block(x,z,v*.92,v*.9);
    }
    mesh.count=count;mesh.name=big?'Massi':'Ciottoli';scene.add(mesh);
  }
  // Ombra diffusa delle chiome, dei massi e degli oggetti a contatto col terreno.
  const canvas=document.createElement('canvas'),s=compact?5:10;
  canvas.width=canvas.height=200*s;
  const ctx=canvas.getContext('2d');ctx.scale(s,s);ctx.translate(100,128);
  ctx.fillStyle='white';ctx.fillRect(-100,-128,200,200);
  function patch(x,z,r,a){
    const g=ctx.createRadialGradient(x,z,0,x,z,r);
    g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.fillRect(x-r,z-r,2*r,2*r);
  }
  for(const p of obstacles)patch(p.x,p.z,p.r*2.9,.7);
  for(const p of placements){
    patch(p.x,p.z,p.size*.52,.51);
    patch(p.x+p.size*.42,p.z-p.size*.23,p.size*.46,.46);
  }
  const shade=new T.CanvasTexture(canvas);shade.flipY=false;textures.soil.userData.shade=shade;
  const herbs=addMeadow(scene,{height,compact,bounds:[-90,90,-108,52],
    suitability(x,z){
      const cover=suitability(x,z);
      return cover>0&&benches.some(([bx,bz])=>(bx-x)**2+(bz-z)**2<1.46)?0:cover;
    }});
  return {pier,obstacles,placements,update(t,camera){trees(t,camera);herbs(t,camera)}};
}
