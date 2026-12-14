// Bosco sui pendii oltre il percorso. Otto sagome generate localmente, una
// sola trama e due triangoli per albero. Le radici seguono il rilievo 3D.
import * as T from '../../shared/three.module.min.js';

function random(seed) {
  return () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
}

function groveAtlas(compact) {
  const rand=random(813);
  const canvas=(w,h=w)=>{
    const c=document.createElement('canvas');
    c.width=w;c.height=h;return c;
  };
  const n=compact?128:256;
  const atlas=canvas(n*4,n*2), g=atlas.getContext('2d');
  g.scale(n/256,n/256);
  const tint=v=>{
    const f=Math.max(0,Math.min(1,v));
    return 'rgb('+[26+123*f,43+118*f,32+39*f].map(Math.round).join(',')+')';
  };
  // Fronde minute. Il bordo è composto da foglie singole, il centro è denso.
  const sprays=Array.from({length:24},(_,i)=>{
    const c=canvas(48), b=c.getContext('2d');
    const light=i/28;
    b.fillStyle=tint(light-.15);
    b.beginPath(); b.arc(24,25,11,0,Math.PI*2); b.fill();
    for(let k=0;k<110;k++){
      const a=rand()*6.2832, r=19*Math.sqrt(rand());
      const dx=Math.cos(a)*r, dy=Math.sin(a)*r;
      b.fillStyle=tint(light-.016*dy+.006*dx+rand()*.41-.19);
      b.beginPath();
      b.ellipse(24+dx,24+dy,1.3+rand()*2.9,.9+rand()*1.7,a,0,6.284);
      b.fill();
    }
    return c;
  });
  for(let id=0;id<8;id++){
    const slender=id>=6;
    g.save();
    g.translate(id%4*256,Math.floor(id/4)*256);
    g.beginPath();g.rect(5,5,246,246);g.clip();
    const bend=(rand()-.5)*17, fork=slender?218:178+rand()*30;
    function limb(x,y,u,v,w){
      g.strokeStyle='#352e20';g.lineCap='round';g.lineWidth=w;
      g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(.65*x+.35*u+rand()*9-4,.5*(y+v),u,v);
      g.stroke();
    }
    limb(128,251,128+bend,fork,slender?19:8);
    limb(128+bend,fork,128,62,slender?12:5);
    const clusters=[];
    for(let j=0;j<36;j++){
      const f=j/36,a=j*2.39996+rand()*.42;
      const r=slender?75*Math.sin(.63+2.42*f):85*Math.sqrt(1-(1.55*f-.55)**2);
      const x=128+Math.cos(a)*r*(.64+.37*rand())+bend*(1-f);
      const y=(slender?203:153+13*Math.cos(id))*(1-f)+36*f+rand()*14-7;
      const z=Math.sin(a)*r;
      limb(128+bend*(1-f),y+.34*Math.abs(128-x)+16,x,y,slender?4:2.5);
      clusters.push({x,y,z,light:.14+.32*f+.05*Math.sin(a)+rand()*.16});
    }
    clusters.sort((a,b)=>a.z-b.z);
    for(const {x,y,light} of clusters){
      const size=slender?20+rand()*10:24+rand()*11;
      for(let j=0;j<24;j++){
        const a=rand()*6.2832, r=Math.sqrt(rand());
        const dx=r*Math.cos(a),dy=r*Math.sin(a);
        const lum=light-.23*dy+.08*dx-.2*r+rand()*.25;
        const w=size*(.52+rand()*.42),h=w*(slender?1.12:.9);
        g.drawImage(sprays[Math.min(23,Math.max(0,Math.round(lum*24)))],
          x+dx*size*.8-w/2,y+dy*size*.67-h/2,w,h);
      }
    }
    g.restore();
  }
  const map=new T.CanvasTexture(atlas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=compact?1:4;
  return map;
}

export function addForest(scene,height,compact=false) {
  const rand=random(34662);
  const roots=[],shape=[],colors=[];
  const max=compact?3400:5200;
  for(let i=0;i<max;i++){
    const a=rand()*Math.PI*2;
    const r=Math.sqrt(1.05**2+rand()*(2.45**2-1.05**2));
    const x=85*r*Math.cos(a), z=74*r*Math.sin(a)-28;
    const y=height(x,z);
    if(!Number.isFinite(y)||y<.8)continue;
    // Le radure variano con la quota. Alcuni crinali restano scoperti.
    const patch=Math.sin(.14*x+.072*z)+Math.cos(.17*z-.082*x)+.7*Math.sin(.32*x+.2*z);
    if(rand()>.82+.19*patch-T.MathUtils.smoothstep(y,26,63)*.95)continue;
    const column=rand() < .16+.095*Math.sin(.11*x-.14*z);
    const id=column?6+Math.floor(rand()*2):Math.floor(rand()*6);
    const h=(6+8*rand())*(1-.39*T.MathUtils.smoothstep(y,22,56));
    const w=h*(column?.23+rand()*.15:.84+rand()*.46);
    const lum=.72+.43*rand()+.065*patch, warmth=rand();
    roots.push(x,y-.07*h,z);
    shape.push(w,h*1.1,id%4,1-Math.floor(id/4));
    colors.push(lum*(.73+.39*warmth),lum,lum*(1.16-.37*warmth));
  }

  const plane=new T.PlaneGeometry(1,1);
  const geo=new T.InstancedBufferGeometry();
  geo.setIndex(plane.index);
  for(const name of ['position','normal','uv'])geo.setAttribute(name,plane.attributes[name]);
  geo.setAttribute('forestRoot',new T.InstancedBufferAttribute(new Float32Array(roots),3));
  geo.setAttribute('forestShape',new T.InstancedBufferAttribute(new Float32Array(shape),4));
  geo.setAttribute('color',new T.InstancedBufferAttribute(new Float32Array(colors),3));
  geo.instanceCount=roots.length/3;
  const mat=new T.MeshBasicMaterial({map:groveAtlas(compact),alphaTest:.39,vertexColors:true});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 forestRoot; attribute vec4 forestShape;\n'+shader.vertexShader
      .replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vMapUv=(forestShape.zw+uv*.99+.005)*vec2(.25,.5);
      `)
      .replace('#include <begin_vertex>',`
        vec2 axis=cameraPosition.xz-forestRoot.xz;
        vec2 side=vec2(axis.y,-axis.x)/max(.001,length(axis));
        vec3 transformed=forestRoot;
        transformed.xz+=side*position.x*forestShape.x;
        transformed.y+=uv.y*forestShape.y;
      `);
  };
  const forest=new T.Mesh(geo,mat);
  forest.name='Bosco lontano';
  forest.frustumCulled=false;
  forest.raycast=()=>{};
  scene.add(forest);
}
