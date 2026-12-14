// Vegetazione del sottobosco. Atlante originale di steli, fronde e fiori.
// Radici e dimensioni restano in coordinate del mondo, anche con la brezza.
import * as T from '../../shared/three.module.min.js';

const TAU=Math.PI*2;
function generator(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296;
}

function meadowAtlas(compact){
  const side=compact?256:512, c=document.createElement('canvas');
  c.width=c.height=4*side;
  const g=c.getContext('2d'),rand=generator(31872),pick=list=>list[Math.floor(rand()*list.length)];
  const range=(a,b)=>a+(b-a)*rand();
  const summer=['#748433','#9da33a','#a7aa53','#859238','#ccd06e','#828a2e','#5e762e'];
  const leaves=['#657a27','#486329','#839142','#466229','#8b9b41','#314e26','#97a856'];
  const roots=['#373f17','#4a5418','#263914','#53561a','#40401a'];
  const straw=['#baa34c','#cdb65a','#e3c97f','#c3bd64','#afa34c','#988739'];
  function oval(x,y,rx,ry,a,col){
    g.fillStyle=col;g.beginPath();g.ellipse(x,y,rx,ry,a,0,TAU);g.fill();
  }
  function line(x,y,cx,cy,dx,dy,w,col){
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(cx,cy,dx,dy);
    g.strokeStyle=col;g.lineWidth=w;g.stroke();
  }
  function leaf(x,y,dx,dy,w,base,tip){
    const l=Math.hypot(dx,dy)+.01, nx=-dy*w/l, ny=dx*w/l;
    const hue=g.createLinearGradient(x,y,x+dx,y+dy);
    hue.addColorStop(0,base);hue.addColorStop(1,tip);
    g.fillStyle=hue;g.beginPath();g.moveTo(x,y);
    g.quadraticCurveTo(x+.34*dx+nx,y+.34*dy+ny,x+dx,y+dy);
    g.quadraticCurveTo(x+.51*dx-nx*.68,y+.51*dy-ny*.68,x,y);g.fill();
    if(w>6)line(x,y,x+.35*dx,y+.35*dy,x+.91*dx,y+.91*dy,1,'#e1dd8940');
  }
  function grass(count,tall,gold){
    for(let i=0;i<count;i++){
      const side=rand()<.5?1:-1;
      const x=range(143,369), y=502;
      const tip=Math.max(15,Math.min(497,x+side*range(9,203)));
      const height=range(.27,1)*tall*(1-.23*Math.abs((tip-256)/237));
      const end=y-height, bend=range(.2,.62);
      const cx=x+(tip-x)*bend,cy=end-range(-.15,.42)*height;
      const w=range(2,7);
      const hue=g.createLinearGradient(x,y,x,end);
      hue.addColorStop(0,pick(roots));hue.addColorStop(.55,pick(gold?summer:leaves));
      hue.addColorStop(1,pick(gold||rand()<.15?straw:summer));
      g.fillStyle=hue;g.beginPath();g.moveTo(x-w,y);
      g.quadraticCurveTo(cx-w,cy,tip,end);
      g.quadraticCurveTo(cx+w,cy,x+w,y);g.fill();
      if(i%4===0)line(x,y,cx,cy,tip,end,.8,'#fff5b443');
    }
  }
  function panicles(count){
    for(let i=0;i<count;i++){
      const y=range(66,201),x=range(57,455),dx=range(157,350),cx=(x+dx)*.5+range(-29,29);
      line(dx,502,cx,241,x,y,range(1.7,3.8),pick(straw));
      for(let j=0;j<10;j++){
        const a=x+(j%2?1:-1)*range(4,17)+(x-cx)*j*.013;
        const b=y-4*j;
        line(x+(x-cx)*j*.01,b+8,a,b-5,a,b-11,1.3,'#c8a75e');
        oval(a,b-10,2.4,8,(a-x)*.04,pick(straw));
      }
    }
  }
  function blossom(x,y,r,kind){
    g.save();g.translate(x,y);g.rotate(range(-.79,.79));g.scale(r,range(.43,.98)*r);
    const poppy=kind===4, daisy=kind===5;
    const petals=poppy?5:daisy?13:6;
    for(let i=0;i<petals;i++){
      g.rotate(TAU/petals);
      const palette=poppy?['#b51f17','#ed321b','#f7391b','#d9281c','#ff5032']:
      daisy?['#fffdf2','#f4f4ed','#e6e1d3']:kind===6?['#ffc41b','#ffe243','#feb113']:['#fff3ee','#f1b6ba','#fbe4d9'];
      const w=poppy?.66:daisy?.145:.38;
      oval(0,-.52,w,range(.44,.57),range(-.16,.16),pick(palette));
      oval(0,-.34,w*.67,.29,0,poppy?'#6c132351':'#ffb72260');
    }
    oval(0,0,.275,.26,0,poppy?'#361f21':'#f1a218');
    oval(0,-.05,.17,.17,0,poppy?'#78803a':'#ffe77a');
    g.restore();
  }
  function flowers(kind){
    for(let j=0;j<(kind===4?5:kind===7?14:10);j++){
      const x=range(58,454),y=range(kind===7?116:54,336),bx=range(171,337);
      const c=(x+bx)/2+range(-48,48);
      line(bx,500,c,355,x,y,kind===4?3.7:3,pick(leaves));
      for(let i=0;i<10;i++){
        const u=range(.05,.81), v=1-u;
        const px=v*v*bx+2*u*v*c+u*u*x,py=v*v*500+2*u*v*355+u*u*y;
        leaf(px,py,(i%2?1:-1)*range(16,54),-range(10,48),range(5,15),pick(roots),pick(summer));
      }
      if(kind===7){
        const slope=(x-bx)*.002;
        for(let i=0;i<16;i++){
          const h=4.5*i;
          oval(x+Math.sin(i*3)*6+h*slope,y-h,range(4,8),8,slope,pick(['#76629c','#8b6eb6','#a185c6','#b79ae0']));
        }
      } else if(j===0)oval(x,y,7,13,x*.01,pick(leaves));
      else blossom(x,y,kind===4?range(23,39):range(12,21),kind);
    }
  }
  function fern(){
    for(let j=-4;j<=4;j++){
      const b=range(223,289),tip=256+j*52,ty=44+12*j*j+range(-8,26),cx=256+41*j;
      const cy=ty-26*j*j*.36;
      line(b,502,cx,cy,tip,ty,3.9,pick(summer));
      for(let i=0;i<19;i++){
        const u=.135+i*.046,v=1-u;
        const x=v*v*b+2*u*v*cx+u*u*tip,y=v*v*502+2*u*v*cy+u*u*ty;
        const a=Math.atan2(v*(cy-502)+u*(ty-cy),v*(cx-b)+u*(tip-cx));
        for(const s of [-1,1]){
          const l=57*Math.sin(u*Math.PI)**.72*range(.75,1.25);
          leaf(x,y,l*Math.cos(a+s*1.14),l*Math.sin(a+s*1.14),10,pick(leaves),pick(summer));
        }
      }
    }
  }
  function bush(kind){
    for(let i=0;i<24;i++){
      const x=range(80,432),y=range(67,335),bx=range(212,300),cx=range(123,389);
      line(bx,500,cx,286,x,y,5.4,'#544828');
      for(let k=0;k<34;k++){
        const u=range(.10,1),v=1-u;
        const px=v*v*bx+2*u*v*cx+u*u*x,py=v*v*500+2*u*v*286+u*u*y;
        const light=py<275&&rand()<.52;
        leaf(px,py,(k%2?1:-1)*range(13,57),range(-56,24),range(13,35),pick(roots),pick(light?summer:leaves));
      }
      if(kind===10&&rand()>.43)blossom(x,y,range(11,17),kind);
    }
  }
  for(let i=0;i<16;i++){
    g.save();g.translate((i%4)*side,Math.floor(i/4)*side);g.scale(side/512,side/512);
    g.beginPath();g.rect(6,7,500,498);g.clip();
    if(i===8)fern();
    else if([9,10,15].includes(i))bush(i);
    else if(i>=4&&i<=7){flowers(i);grass(35,169,false)}
    else if(i===12){
      for(let n=0;n<40;n++){
        const dx=range(-207,207);
        leaf(range(222,292),500,dx,range(-463,-153)+Math.abs(dx)*.54,range(31,83),pick(roots),pick(leaves));
      }
    }else{
      const gold=[1,11,13].includes(i);
      if(gold)panicles(i===11?18:7);
      grass(gold?72:128,gold?322:443,gold);
    }
    g.restore();
  }
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=2;
  return map;
}

export function addMeadow(scene,env){
  const {height,suitability,compact,bounds}=env;
  const [minX,maxX,minZ,maxZ]=bounds;
  const size=5,extent=compact?5:7,maxPlants=compact?12500:26000;
  const clock={value:0},cache=new Map();
  const geometry=new T.InstancedBufferGeometry();
  const plane=new T.PlaneGeometry(1,1,2,1);
  plane.translate(0,.5,0);
  geometry.setIndex(plane.index);
  geometry.setAttribute('position',plane.attributes.position);
  geometry.setAttribute('uv',plane.attributes.uv);
  const normal=plane.attributes.normal;
  for(let i=0;i<normal.count;i++)normal.setXYZ(i,0,1,0);
  geometry.setAttribute('normal',normal);
  function slot(name){
    const attribute=new T.InstancedBufferAttribute(new Float32Array(maxPlants*4),4);
    attribute.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name,attribute);
    return attribute;
  }
  const roots=slot('plantRoot'), leaves=slot('plantLeaf'), details=slot('plantData');
  const material=new T.MeshLambertMaterial({
    map:meadowAtlas(compact),side:T.DoubleSide,alphaTest:.265
  });
  material.onBeforeCompile=shader=>{
    shader.uniforms.seconds=clock;
    shader.vertexShader=`
      attribute vec4 plantRoot, plantLeaf, plantData;
      uniform float seconds;
      varying vec3 vLeafTint;
    `+shader.vertexShader
    .replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec2 tile=vec2(mod(plantLeaf.z,4.),3.-floor(plantLeaf.z*.25));
      vMapUv=(tile+.014+.972*uv)*.25;
    `)
    .replace('#include <begin_vertex>',`
      vec2 root=plantRoot.xz;
      float farLimit=plantData.x;
      float scale=1.-smoothstep(.72*farLimit,farLimit,length(cameraPosition.xz-root));
      float u=position.x, v=position.y;
      float phase=dot(root,vec2(.65,.39));
      float sway=sin(seconds*1.72+phase)+.47*sin(seconds*3.1+phase*.9+plantData.y);
      vec2 stem=plantLeaf.xy;
      vec2 tangent=vec2(-stem.y,stem.x);
      float arch=(plantData.z*v + plantData.w*(.12-u*u));
      vec2 offset=(stem*u+tangent*arch)+plantRoot.w*v*sway*vec2(.059,.021);
      vec3 transformed=plantRoot.xyz+scale*vec3(offset.x,v*plantRoot.w,offset.y);
      float warm=.5+.5*sin(phase*1.4);
      vLeafTint=plantLeaf.w*mix(vec3(.78,.89,.82),vec3(1.09,1.04,.98),warm);
    `);
    shader.fragmentShader='varying vec3 vLeafTint;\n'+shader.fragmentShader
    .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=vLeafTint;')
    .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;');
  };
  const field=new T.Mesh(geometry,material);
  field.frustumCulled=false;field.receiveShadow=true;
  field.raycast=()=>{};field.name='Erbe e fioriture';
  geometry.instanceCount=0;scene.add(field);
  // Ogni zona ha un proprio seme. Il paesaggio non cambia tornando sullo stesso sentiero.
  function grow(cx,cz){
    const seed=(Math.imul(cx,92837111)^Math.imul(cz,689287499)^0x871bc8f);
    const rand=generator(seed),buf=[];
    function tuft(id,x,y,z,w,h,reach,layers,light){
      const angle=rand()*TAU;
      for(let j=0;j<layers;j++){
        const a=angle+j*2.15+rand()*.45,scale=.85+rand()*.3;
        const below=Math.min(.09,.085*h+.013);
        buf.push(x,y-below,z,h*scale+below,Math.cos(a)*w*scale,Math.sin(a)*w*scale,id,
          light*(.86+rand()*.3),reach*far,rand()*TAU,(rand()-.5)*.49,(rand()-.5)*1.13);
      }
    }
    const far=compact?.7:1;
    const density=compact?115:177;
    for(let i=0;i<density;i++){
      const x=(cx+rand())*size,z=(cz+rand())*size;
      if(x<minX||x>maxX||z<minZ||z>maxZ)continue;
      const cover=suitability(x,z);
      if(cover<=0||rand()>cover)continue;
      const lush=.5+.21*Math.sin(x*1.08+z*.8)+.15*Math.sin(z*1.65-x*.54)+.13*Math.cos(x*3+z*.61);
      if(rand()>lush+.35)continue;
      const y=height(x,z);
      const gold=.5+.29*Math.sin(x*.45-z*.1)+.21*Math.sin(z*1.35+x*.41);
      const light=.95+.16*gold;
      const a=rand(),v=rand();
      const rank=a<.12?31:a<.38?20:a<.68?14:9;
      const h=(.072+v*v*.16+lush*.087)*(.56+.44*cover);
      const dry=rand()<gold*.27;
      const id=dry?(rand()<.52?1:13):[0,2,3,14][Math.floor(rand()*4)];
      tuft(id,x,y,z,.27+h*.86,h*(dry?1.57:1),rank,1,light);
      if(cover<.49)continue;
      if(rand()<.09*lush){
        tuft(gold>.6?11:12,x,y,z,.19+v*.24,h*(gold>.6?2:1.04),22,2,light);
      }
      const patch=Math.sin(.86*x+.23*z)+Math.cos(z*1.14-.35*x)+Math.sin(z*2.1+x*1.27)*.62;
      if(patch>1.41&&rand()<.25 || rand()<.009){
        const season=Math.sin(x*.23+z*.073)+.58*Math.cos(z*.39);
        const kind=season>.74?4:season>.03?5:season>-.73?6:7;
        tuft(kind,x,y,z,.27+v*.19,.22+h*(kind===4?.94:.55),26,1,1.09);
      }
    }
    for(let i=0;i<6;i++){
      const x=(cx+rand())*size,z=(cz+rand())*size;
      if(x<minX||x>maxX||z<minZ||z>maxZ)continue;
      const cover=suitability(x,z);
      if(cover<.85||rand()>.42)continue;
      const y=height(x,z),id=rand()<.55?8:rand()<.26?10:9;
      const w=id===8?.58+rand()*.49:.82+rand()*.91;
      tuft(id,x,y,z,w,w*(id===8?.45:.60),31,3,.94);
      if(id!==8)tuft(15,x,y,z,w*.83,w*.43,31,2,.81);
    }
    return Float32Array.from(buf);
  }
  let prevX=Infinity,prevZ=Infinity;
  return function update(timeSeconds,camera){
    clock.value=timeSeconds;
    const cx=Math.floor(camera.position.x/size),cz=Math.floor(camera.position.z/size);
    if(prevX===cx&&prevZ===cz)return;
    prevX=cx;prevZ=cz;
    for(const [key,q] of cache)if(Math.abs(q.x-cx)>extent+2||Math.abs(q.z-cz)>extent+2)cache.delete(key);
    let count=0;
    for(let x=cx-extent;x<=cx+extent;x++)for(let z=cz-extent;z<=cz+extent;z++){
      const key=x*65536+z;
      if(!cache.has(key))cache.set(key,{x,z,data:grow(x,z)});
      const m=cache.get(key).data;
      for(let i=0;i<m.length&&count<maxPlants;i+=12){
        const dx=m[i]-(cx+.5)*size,dz=m[i+2]-(cz+.5)*size;
        if(dx*dx+dz*dz>(m[i+8]+3.6)**2)continue;
        roots.setXYZW(count,m[i],m[i+1],m[i+2],m[i+3]);
        leaves.setXYZW(count,m[i+4],m[i+5],m[i+6],m[i+7]);
        details.setXYZW(count,m[i+8],m[i+9],m[i+10],m[i+11]);
        count++;
      }
    }
    for(const attr of [roots,leaves,details]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,count*4);attr.needsUpdate=true;
    }
    geometry.instanceCount=count;
  };
}
