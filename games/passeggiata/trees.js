// Silhouettes formed by tapered, bent wood and overlapping branch sprays.
// Textures are built locally. The initial shadow pass needs no image download.
import * as T from '../../shared/three.module.min.js';

const TAU=Math.PI*2, GOLDEN=2.39996323;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const vec=(a,r,y)=>V(r*Math.sin(a),y,r*Math.cos(a));
const offset=(p,a,r,y)=>p.clone().add(vec(a,r,y));
const saturate=x=>Math.min(1,Math.max(0,x));
function random(seed){
  let x=seed|0;
  return ()=>((x=Math.imul(x,1664525)+1013904223|0)>>>0)/4294967296;
}

function map2D(size,draw){
  const c=document.createElement('canvas');
  c.width=c.height=size;
  draw(c.getContext('2d',{willReadFrequently:true}));
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=2;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}

function bark(){
  const rand=random(134);
  return map2D(512,g=>{
    // Wandering plate boundaries, grooves, lichens and cracks. Offset copies
    // wrap across the seam on older trunks and on the slender upper limbs.
    g.fillStyle='#594435';g.fillRect(0,0,512,512);
    for(let i=0;i<1400;i++){
      const x=rand()*512,y=rand()*512,w=1+rand()**2*14,h=(.4+rand())*w*7;
      const shade=rand();
      for(const u of x+w+14>512?[0,-512]:x-w-14<0?[0,512]:[0]){
        for(const v of y+h>512?[0,-512]:[0]){
          const sx=x+u,sy=y+v;
          g.beginPath();g.moveTo(sx,sy);
          for(let j=1;j<=7;j++){
            const t=j/7;
            const prev=sx+4.8*Math.sin(.033*sy+4*t+shade*2)+1.2*Math.sin(j*3.7);
            g.lineTo(prev,sy+h*t);
          }
          g.strokeStyle='rgba(37,25,18,.38)';g.lineWidth=w+1.6;g.stroke();
          g.strokeStyle='rgba('+(72+shade*92)+','+(58+shade*86)+','+(44+shade*84)+',.86)';g.lineWidth=w;g.stroke();
        }
      }
    }
    const data=g.getImageData(0,0,512,512),d=data.data;
    const source=d.slice();
    for(let k=0;k<d.length;k+=4){
      const noise=(rand()-.5)*36+.19*(source[(k+4)%d.length]-source[k]);
      for(let j=0;j<3;j++)d[k+j]+=noise;
    }
    g.putImageData(data,0,0);
  });
}

function foliage(){
  const rand=random(8218);
  return map2D(1024,g=>{
    // Two broadleaf sprays, a stone pine fan and a close upright cypress spray.
    for(let tile=0;tile<4;tile++){
      const conifer=tile>1,slender=tile===3;
      g.save();g.translate((tile%2)*512,(tile>>1)*512);
      g.beginPath();g.rect(6,6,500,500);g.clip();
      const colors=tile===2?
        ['#395938','#46662c','#456e31','#65813a','#79954b','#839b45','#a3ac4b']:
        slender?['#214230','#1f4a32','#2c5e40','#466940','#516e39','#678744','#7c9454']:
        ['#465d27','#496b23','#567827','#638e30','#78a33b','#96b455','#b6c752'];
      function line(x1,y1,x2,y2,w,c){
        g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
      }
      function foliageTip(x,y,angle,n,b){
        for(let i=0;i<n;i++){
          const a=angle+(rand()-.5)*(conifer?2.45:5.7);
          const length=(conifer?21:15)*(rand()*.8+.6);
          const ox=x+(rand()-.5)*(conifer?22:47),oy=y+(rand()-.5)*(conifer?21:43);
          const ax=Math.sin(a)*length,ay=-Math.cos(a)*length;
          const c=colors[Math.floor(Math.min(6,b*2+rand()*5))];
          if(conifer){
            line(ox,oy,ox+ax,oy+ay,1.5+rand()*3.3,c);
          }else{
            const k=.25+rand()*.39;
            g.fillStyle=c;g.beginPath();g.moveTo(ox,oy);
            g.quadraticCurveTo(ox+ax*.61+ay*k,oy+ay*.61-ax*k,ox+ax,oy+ay);
            g.quadraticCurveTo(ox+ax*.37-ay*k,oy+ay*.37+ax*k,ox,oy);
            g.fill();
            if(i%4===0)line(ox,oy,ox+ax*.79,oy+ay*.79,.85,'#d7d769aa');
          }
        }
      }
      const top=slender?22:50;
      const width=slender?171:197;
      let x=250,y=504;
      const shoots=[];
      for(let i=1;i<=16;i++){
        const f=i/16;
        const nx=x+(rand()-.5)*11,ny=504-(504-top)*f;
        line(x,y,nx,ny,6-4.9*f,conifer?'#445433':'#5f4b2d');
        x=nx;y=ny;
        for(const k of [-1,1]){
          const spread=(slender?(.92-f*.74):Math.sin((f*.87+.065)*Math.PI)**.8)*width*(.58+.44*rand());
          const cx=x+k*spread,cy=y-(slender?1.06:.45)*spread*(.43+.75*rand());
          line(x,y,cx,cy,1.8,conifer?'#445433':'#745938');
          const count=3+Math.floor(spread/46);
          for(let j=1;j<=count;j++){
            const t=j/count;
            const sx=x+(cx-x)*t,sy=y+(cy-y)*t;
            const a=k*(slender?.45:1.04)+(j%2?-.67:.65);
            const tx=sx+Math.sin(a)*(8+rand()*41),ty=sy-Math.cos(a)*(10+rand()*43);
            line(sx,sy,tx,ty,1.3,conifer?'#435937':'#635735');
            shoots.push([tx,ty,a,conifer?34:14,.55*f+.45*t]);
          }
        }
      }
      shoots.sort((a,b)=>a[4]-b[4]).forEach(args=>foliageTip(...args));
      g.restore();
    }
  });
}

function buffers(){return {p:[],uv:[],n:[],rgb:[],idx:[]}}
function geometry(b){
  const g=new T.BufferGeometry();
  for(const [name,key,size] of [['position','p',3],['normal','n',3],['color','rgb',3],['uv','uv',2]])
    g.setAttribute(name,new T.Float32BufferAttribute(b[key],size));
  g.setIndex(b.idx);
  return g;
}

function tree(kind,variant,compact){
  const wood=buffers(),green=buffers();
  const pine=kind==='pine',cypress=kind==='cypress';
  const rand=random(34129+501*variant+(pine?1:cypress?2:0)*517);
  const jitter=v=>v*(rand()-.5);
  const spread=.88+rand()*.22;
  const axis=rand()*TAU;
  // A parallel-transport frame follows the centreline through the kinks.
  function limb(points,radii,sides){
    let left=null,dist=rand();
    const start=wood.p.length/3,phase=rand()*TAU;
    for(let j=0;j<points.length;j++){
      const point=points[j],r=radii[j];
      if(j)dist+=point.distanceTo(points[j-1])*6.6;
      const direction=points[Math.min(points.length-1,j+1)].clone().sub(points[Math.max(0,j-1)]).normalize();
      if(!left)left=Math.abs(direction.x)<.75?V(1):V(0,0,1);
      const front=direction.clone().cross(left).normalize();
      left=front.clone().cross(direction).normalize();
      for(let k=0;k<=sides;k++){
        const t=k/sides,a=t*TAU;
        const n=left.clone().multiplyScalar(Math.cos(a)).addScaledVector(front,Math.sin(a));
        const rib=.085*Math.sin(5*a+phase)+.055*Math.cos(3*a+phase+j*.41);
        const radial=r*(1+rib);
        wood.p.push(point.x+n.x*radial,point.y+n.y*radial,point.z+n.z*radial);
        const tone=(.65+rib*1.95+.17*rand())*Math.min(1,.7+point.y*4)*(r<.008?.72:1);
        wood.rgb.push(tone*(pine?1.19:1),tone*(pine?.93:1),tone*(pine?.79:1));
        wood.n.push(n.x,n.y,n.z);
        wood.uv.push(t*(sides>=8?1.55:.64),dist);
        if(k&&j){
          const a=start+j*(sides+1)+k;
          wood.idx.push(a-sides-2,a-sides-1,a,a-sides-2,a,a-1);
        }
      }
    }
  }
  // Bent leaf sprays with curved lighting normals, anchored at twig tips.
  function spray(base,a,lift,h,w,tone){
    const side=vec(a+Math.PI/2,1,0),ray=vec(a,Math.cos(lift),Math.sin(lift));
    const roll=jitter(1.71);
    side.applyAxisAngle(ray,roll);
    const normal=ray.clone().cross(side);
    const tile=cypress?3:pine?2:~~(2*rand());
    const u=(tile%2)*.5,v=tile>=2?0:.5;
    const start=green.p.length/3;
    const r=rand(),incline=jitter(.11);
    for(const [dx,dy] of [[-.5,0],[.5,0],[.5,1],[-.5,1],[0,.51]]){
      const p=base.clone().addScaledVector(ray,h*dy).addScaledVector(side,w*dx);
      if(dx===0)p.addScaledVector(normal,h*(.094+incline));
      const n=vec(a,.48,.75).addScaledVector(side,dx*.82).addScaledVector(normal,.25).normalize();
      const f=tone*(.52+.63*dy)*(.85+.21*rand());
      green.p.push(p.x,p.y,p.z);
      green.n.push(n.x,n.y,n.z);
      green.rgb.push(f*(1.07-r*.17),f,f*(.91+r*.12));
      green.uv.push(u+.25+dx*.5,v+dy*.5);
    }
    for(let i=0;i<4;i++)green.idx.push(start+i,start+(i+1)%4,start+4);
  }
  function tuft(base,azimuth,radial){
    const n=pine?6:5;
    const scale=(pine?.179:.192)*(.79+.33*rand());
    const ao=(.42+.59*saturate((base.y-(pine?.61:.36))*2.1)+.09*radial)*(rand()*.43+.78);
    for(let i=0;i<n;i++){
      const a=azimuth+i*GOLDEN+jitter(.4);
      const angle=pine?.35+jitter(1.25):.35+jitter(2.05);
      const h=scale*(.77+rand()*.42);
      spray(base,a,angle,h,h*(pine?1.22:1.12),ao);
    }
  }
  const bends=[V(0,-.093,0),V()];
  const trunkHeight=cypress?.97:pine?.85:.83;
  const girth=(cypress?.012:pine?.021:.024)*(.92+rand()*.19);
  const radii=[girth*1.64,girth*1.48];
  const lean=(cypress?.016:.068)*rand();
  const steps=9;
  for(let j=1;j<=steps;j++){
    const t=j/steps;
    const p=vec(axis,lean*t,trunkHeight*t);
    const bend=(cypress?.003:.017)*t+.003;
    p.x+=jitter(bend);p.z+=jitter(bend);
    bends.push(p);radii.push(girth*(1.03-.3*t-.68*t**(pine?4:2)));
  }
  limb(bends,radii,compact?9:13);
  if(!compact&&!cypress)for(let k=0;k<6;k++){
    const a=axis+k*GOLDEN;
    limb([offset(bends[1],a,girth*.66,.081),offset(bends[1],a,girth*1.25,.011),
      offset(bends[1],a+.3,girth*2.7,-.006),offset(bends[1],a+.16,girth*4,-.018)],
      [girth*.35,girth*.54,girth*.31,girth*.06],5);
  }
  if(cypress){
    for(let j=0;j<17;j++){
      const f=j/16,t=.13+f*.79;
      const q=t/trunkHeight*steps,ix=Math.min(steps-1,Math.floor(q));
      const base=bends[1+ix].clone().lerp(bends[2+ix],q-ix);
      const size=(.07+.097*Math.sin(Math.PI*(.17+.77*f))**1.25)*spread;
      for(let k=0;k<(compact?7:10);k++){
        const a=(j*10+k)*GOLDEN+jitter(.38);
        const start=offset(base,a,size*.23,jitter(.053));
        const h=size*(.87+.28*rand());
        spray(start,a,1.08+f*.42+jitter(.34),h,h*(.8+rand()*.19),.66+rand()*.56);
      }
    }
  }else{
    const count=pine?9:10;
    for(let j=0;j<count;j++){
      const t=j/(count-1),a=axis+j*GOLDEN+jitter(.49);
      const origin=bends[1+Math.floor((pine?5:3)+(pine?3:5)*t)];
      const reach=(pine?.283-.123*t:.283-.133*t)*spread*(.76+rand()*.37);
      const rise=(pine?.752+t*.11:.461+t*.379)+jitter(.083)-origin.y;
      const elbow=offset(origin,a+jitter(.53),reach*.39,rise*.52+(.45-t)*.057);
      const fork=offset(origin,a,reach*.74,rise*.82);
      const end=offset(origin,a+jitter(.22),reach,rise);
      const r=girth*(.63-.3*t);
      limb([origin,elbow,fork,end],[r,r*.7,r*.4,r*.10],compact?5:7);
      const n=compact?4:5;
      for(let k=0;k<n;k++){
        const start=k<2?elbow:k<4?fork:end;
        const dir=a+(k%2?1:-1)*(.51+rand()*.99);
        const len=.054+rand()*.064;
        const tip=offset(start,dir,len,(pine?.031:.042)+jitter(.115));
        const knee=start.clone().lerp(tip,.5);
        knee.x+=jitter(.023);knee.y+=jitter(.031);knee.z+=jitter(.029);
        limb([start,knee,tip],[r*(k<2?.53:.31),r*.21,.0012],compact?3:4);
        tuft(tip,dir,t);
      }
    }
    tuft(bends[bends.length-1],axis,1);
  }
  return [geometry(wood),geometry(green)];
}

export function addTrees(scene,placements,compact=false,radius=0){
  if(!placements.length)return ()=>{};
  const trunk=new T.MeshLambertMaterial({map:bark(),vertexColors:true});
  const crown=new T.MeshLambertMaterial({map:foliage(),vertexColors:true,side:T.DoubleSide,alphaTest:.32});
  const time={value:0};
  crown.onBeforeCompile=shader=>{
    shader.uniforms.groveTime=time;
    shader.vertexShader='uniform float groveTime;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float phase=instanceMatrix[3].x*.19+instanceMatrix[3].z*.23+position.y*4.;
       transformed.x+=.0035*position.y*sin(groveTime*1.08+phase)
         +.003*fract(.998*uv.y*2.)*sin(groveTime*2.14+phase+position.z*11.);
       transformed.z+=.0027*position.y*sin(groveTime*.87+phase+position.x*9.);`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''))
      .replace('#include <alphatest_fragment>','#include <alphatest_fragment>\n diffuseColor.rgb *= 1.0 + 1.1*(1.0-diffuseColor.a);');
  };
  const sets=new Map();
  for(let i=0;i<placements.length;i++){
    const p=placements[i],seed=Number.isFinite(p.seed)?p.seed:i;
    const rand=random(941+Math.imul(i+1,3319)+Math.imul(seed,7919));
    const kind=p.kind||'oak',variant=~~(rand()*(kind==='cypress'?2:3));
    const key=kind+variant;
    if(!sets.has(key))sets.set(key,{kind,variant,members:[]});
    const scale=p.size,s=scale*(.88+rand()*.24);
    const m=new T.Matrix4().makeRotationY(rand()*TAU);
    m.scale(V(s,scale,s*(.83+.29*rand())));m.setPosition(p.x,p.y,p.z);
    const warmth=rand(),lum=.84+rand()*.33;
    sets.get(key).members.push({m,tint:new T.Color().setRGB(lum*(.92+warmth*.23),lum,lum*(.94+.16*rand()))});
  }
  const batches=[];
  for(const {kind,variant,members} of sets.values()){
    const pair=tree(kind,variant,compact);
    const meshes=[];
    for(let i=0;i<2;i++){
      const mesh=new T.InstancedMesh(pair[i],i?crown:trunk,members.length);
      mesh.name='Alberi • '+kind+(i?' • foglie':' • fusti');
      mesh.receiveShadow=!i;mesh.castShadow=true;
      if(radius){
        mesh.count=0;
        mesh.frustumCulled=false;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        meshes.push(mesh);
      }else members.forEach(({m,tint},index)=>{mesh.setMatrixAt(index,m);if(i)mesh.setColorAt(index,tint)});
      scene.add(mesh);
    }
    if(radius)batches.push({meshes,members});
  }
  // In città il percorso è lungo chilometri. Invia alla GPU solo
  // gli alberi visibili a distanza di gioco e aggiorna per settori.
  let lastX=Infinity,lastZ=Infinity;
  return (seconds,camera)=>{
    time.value=seconds;
    if(!radius)return;
    const {x,z}=camera.position;
    if((x-lastX)**2+(z-lastZ)**2<36)return;
    lastX=x;lastZ=z;
    for(const {meshes,members} of batches){
      let count=0;
      for(const {m,tint} of members){
        if((x-m.elements[12])**2+(z-m.elements[14])**2>radius**2)continue;
        meshes[0].setMatrixAt(count,m);
        meshes[1].setMatrixAt(count,m);
        meshes[1].setColorAt(count,tint);
        count++;
      }
      for(const mesh of meshes){
        mesh.count=count;
        mesh.instanceMatrix.clearUpdateRanges();
        if(count)mesh.instanceMatrix.addUpdateRange(0,count*16);
        mesh.instanceMatrix.needsUpdate=true;
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      }
    }
  };
}
