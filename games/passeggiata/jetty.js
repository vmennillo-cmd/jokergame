// Pontile e panchina. Misure in metri, piano di calpestio a quota zero.
import * as T from '../../shared/three.module.min.js';
import { mergeGeometries } from '../../shared/BufferGeometryUtils.js';

const tau = Math.PI * 2;
const v = (x,y,z) => new T.Vector3(x,y,z);
const color = value => new T.Color(value);
const random = seed => () => (seed = Math.imul(seed,16807) >>> 0) / 4294967296;
let materials, benchModel, dockModel;

// La stessa trama è campionata in zone diverse per ogni asse e tronco.
function timberMap() {
  const rand = random(82011);
  const c = document.createElement('canvas'), w=c.width=2048,h=c.height=1024;
  const g = c.getContext('2d'), pixels=g.createImageData(w,h);
  const field=new Float32Array(w*h);
  // Strati periodici lungo la fibra, ossidazione, pori e striature.
  for(const [nx,ny,amp] of [[6,30,34],[26,68,31],[15,188,28],[78,512,44],[22,1024,23],[7,7,23]]){
    const src = Float32Array.from({length:nx*ny},()=>rand()-.5);
    for(let j=0;j<h;j++){
      const y=j*ny/h,row=Math.floor(y),b=y-row;
      let a=src[row*nx]*(1-b)+src[((row+1)%ny)*nx]*b;
      for(let i=0;i<nx;i++){
        const end=(i+1)%nx, next=src[row*nx+end]*(1-b)+src[((row+1)%ny)*nx+end]*b;
        for(let x=Math.ceil(i*w/nx);x<(i+1)*w/nx;x++){
          const f=x*nx/w-i;
          field[j*w+x]+=amp*(a+(next-a)*f);
        }
        a=next;
      }
    }
  }
  const knotWarp=new Float32Array(w*h);
  for(let i=0;i<20;i++){
    const cx=rand()*w|0,cy=rand()*h|0,rx=12+26*rand(),ry=6+14*rand();
    for(let y=-55;y<=55;y++)for(let x=-160;x<=160;x++){
      const idx=(cy+y+h)%h*w+(cx+x+w)%w, d2=(x/rx)**2+(y/ry)**2;
      if(d2<20)knotWarp[idx]-=y*.93*Math.exp(-d2*.4);
      if(d2<5)field[idx]+=(14*Math.sin(d2*9)-75*Math.exp(-d2*2)-16*Math.cos(d2*4))*Math.exp(-d2*.4);
    }
  }
  const warp=Float32Array.from({length:w},(_,x)=>Math.sin(x*tau/w)*6+2*Math.cos(x*tau*4/w));
  for(let j=0;j<h;j++){
    const k=1.1*Math.cos(j*.086);
    for(let i=0;i<w;i++){
      const idx=j*w+i,dy=j+warp[i]*k+knotWarp[idx];
      const f=field[(Math.round(dy+h)%h)*w+i]*.77+field[idx]*.38;
      const grain= Math.sin(dy*.72+f*.02);
      const a=221+f+(rand()-.5)*34-38*Math.max(0,grain-.59);
      pixels.data[4*idx]=a+7;
      pixels.data[4*idx+1]=a;
      pixels.data[4*idx+2]=a-13;
      pixels.data[4*idx+3]=255;
    }
  }
  g.putImageData(pixels,0,0);
  for(let i=0;i<1900;i++){
    const x=rand()*w,y=rand()*h;
    g.beginPath();g.moveTo(x,y);
    for(let j=1;j<=7;j++)g.lineTo(x+j*12,y+rand()*1.7+j*.07);
    g.strokeStyle=i%6?'#5e3b1b22':'#29190866';g.lineWidth=.28+rand()**3*1.6;g.stroke();
  }
  return repeatTexture(c);
}
function repeatTexture(canvas){
  const t=new T.CanvasTexture(canvas);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return t;
}
function ropeMap(){
  const c=document.createElement('canvas');c.width=128;c.height=256;
  const ctx=c.getContext('2d'),rand=random(718);
  const data=ctx.createImageData(c.width,c.height);
  for(let j=0;j<256;j++)for(let i=0;i<128;i++){
    const wrap=(i/128*2-j/256*3)*tau;
    const hair=Math.sin(wrap*11+j/256*tau*5);
    const tone=194+41*Math.sin(wrap)-49*Math.max(0,-Math.sin(wrap))**8+hair*12+30*(rand()-.5);
    data.data.set([tone+14,tone,tone-9,255],(j*128+i)*4);
  }
  ctx.putImageData(data,0,0);
  return repeatTexture(c);
}
function surfaces(){
  if(!materials){
    const wood=timberMap(), cord=ropeMap();
    materials={
      wood:new T.MeshStandardMaterial({map:wood,bumpMap:wood,bumpScale:.0018,roughness:.89,vertexColors:true}),
      cord:new T.MeshStandardMaterial({map:cord,bumpMap:cord,bumpScale:.0026,roughness:.96,vertexColors:true}),
      iron:new T.MeshStandardMaterial({roughness:.54,metalness:.28,vertexColors:true})
    };
  }
  return materials;
}
function workshop(seed) {
  const rand=random(seed), parts={wood:[],iron:[],cord:[]};
  function keep(id,geometry,tint) {
    const n=geometry.attributes.position.count;
    if(!geometry.attributes.color){
      const rgb=new Float32Array(n*3);
      for(let i=0;i<n;i++)tint.toArray(rgb,3*i);
      geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
    }
    parts[id].push(geometry);
  }
  function cast(name) {
    const mat=surfaces(), group=new T.Group();
    group.name=name;
    for(const id of Object.keys(parts)){
      if(!parts[id].length)continue;
      const geometry=mergeGeometries(parts[id]);
      const mesh=new T.Mesh(geometry,mat[id]);
      mesh.name=name+' · '+({wood:'Legno',iron:'Ferramenta',cord:'Canapa'})[id];
      mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    }
    return group;
  }
  function tube(points,r,tint,steps=14,rope=false,sides=8) {
    const line=new T.CatmullRomCurve3(points);
    const g=new T.TubeGeometry(line,steps,r,sides,false);
    if(rope){
      const uv=g.attributes.uv,length=line.getLength();
      for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*length/(r*3.2));
    }
    keep(rope?'cord':'iron',g,color(tint));
  }
  function bar(a,b,r,tint,sides=10,upper=r) {
    const axis=b.clone().sub(a);
    const g=new T.CylinderGeometry(upper,r,axis.length(),sides);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,1,0),axis.normalize()));
    g.translate((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5);
    keep('iron',g,color(tint));
  }
  // Tavole smussate. L'asse locale x segue la venatura.
  function plank(x,y,z,length,depth,breadth,tint,angle=0,rotate=false) {
    const d=breadth*.5, h=depth*.5, b=Math.min(.005,d*.14,h*.17);
    const rim=[[h,d-b],[h,-d+b],[h-b,-d],[-h+b,-d],[-h,-d+b],[-h,d-b],[-h+b,d],[h-b,d]];
    const p=[],t=[],cols=[],tri=[];
    const u=rand(),uv=rand(),base=color(tint).multiplyScalar(.83+.31*rand());
    const half=length*.5;
    const xs=length>1.5?[-half,-half+.008,-half+.13,-half+.37,0,half-.37,half-.13,half-.008,half]:[-half,0,half];
    const weather=length>1.5?[.46,.86,.96,.93,1,.95,.94,.87,.46]:[.7,1,.7];
    let row=0;
    for(let j=0;j<8;j++){
      const a=rim[j], c=rim[(j+1)%8];
      const dist=Math.hypot(a[0]-c[0],a[1]-c[1]);
      let idx=p.length/3;
      xs.forEach((xx,i)=>{
        const wash=weather[i]*(.94+rand()*.12)*(j===0?1:j===1||j===7?.89:.68);
        for(const [k,pt] of [a,c].entries()){
          p.push(xx,pt[0],pt[1]);t.push(u+xx*.306,uv+(row+k*dist)*.556);
          cols.push(base.r*wash,base.g*wash,base.b*wash);
        }
        if(i)tri.push(idx-2,idx,idx+1,idx-2,idx+1,idx-1);
        idx+=2;
      });
      row+=dist;
    }
    for(const sign of [-1,1]){
      const idx=p.length/3;
      for(const [y0,z0] of rim){
        p.push(sign*half,y0,z0);t.push(y0*1.6+u,z0*.56+uv);cols.push(.5*base.r,.5*base.g,.5*base.b);
      }
      for(let i=1;i<7;i++)sign===1?tri.push(idx,idx+i,idx+i+1):tri.push(idx,idx+i+1,idx+i);
    }
    const geometry=new T.BufferGeometry();
    for(const [name,arr,size] of [['position',p,3],['uv',t,2],['color',cols,3]])geometry.setAttribute(name,new T.Float32BufferAttribute(arr,size));
    geometry.setIndex(tri);geometry.computeVertexNormals();
    geometry.rotateX(angle);if(rotate)geometry.rotateY(Math.PI/2);
    geometry.translate(x,y,z);keep('wood',geometry);
  }
  function post(x,z) {
    const tall=rand()*.06-.03, centers=[[-2,.122,.27],[-.61,.12,.34],[-.49,.117,.52],[-.24,.117,.74],[0,.113,.72],[.12,.111,.91],[.67,.10,.9],[.824+tall,.098,.94],[.834+tall,.091,.93]];
    const profile=centers.map(([h,r])=>new T.Vector2(r,h));
    const n=14;
    const g=new T.LatheGeometry(profile,n),u=rand(),vv=rand();
    const col=[],base=color('#896648').lerp(color('#b19878'),rand()*.6);
    for(let i=0;i<=n;i++)for(let j=0;j<centers.length;j++){
      const k=i*centers.length+j, [h,r,shade]=centers[j],theta=i*tau/n;
      const f=1+.031*Math.sin(3*theta+u*24)+.021*Math.cos(5*theta+vv*6);
      g.attributes.position.setXYZ(k,Math.sin(theta)*r*f,h,Math.cos(theta)*r*f);
      g.attributes.uv.setXY(k,u+h*.42,vv+.38*i/n);
      col.push(base.r*shade,base.g*shade,base.b*shade);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.translate(x,0,z);keep('wood',g);
    const cap=new T.CircleGeometry(.091,n).rotateX(-Math.PI/2).translate(x,.834+tall,z);
    for(let i=0;i<cap.attributes.uv.count;i++)cap.attributes.uv.setXY(i,u+.10*cap.attributes.uv.getX(i),vv+.126*cap.attributes.uv.getY(i));
    keep('wood',cap,color('#b99c76'));
    bar(v(x,.771+tall,z),v(x,.804+tall,z),.103,'#665340',n);
    bar(v(x,.039,z),v(x,.092,z),.117,'#50473a',n);
    for(let s of [-1,1]){
      bar(v(x,.065,z),v(x+s*.129,.065,z),.017,'#786954',6);
      bar(v(x,.786+tall,z),v(x+s*.112,.786+tall,z),.009,'#9b8a72',6);
    }
    const twist=[];
    for(let k=0;k<=50;k++){
      const a=k*tau/15;
      twist.push(v(x+Math.cos(a)*.12,.622+k*.00242,z+Math.sin(a)*.12));
    }
    tube(twist,.0185,'#c7aa7c',48,true,7);
  }
  return {cast,plank,bar,post,tube,rand};
}
function buildJetty() {
  const {cast,plank,bar,post,tube,rand}=workshop(765311);
  const n=56,pitch=12/n;
  const palette=['#b9a489','#bd9e7d','#bda888','#bba687','#a99480','#b8a483','#c8ae8a','#a89274'];
  for(let i=0;i<n;i++){
    const z=-(i+.5)*pitch;
    const gap=i===0||i===n-1?0:.006+rand()*.004;
    plank(0,-.038,z,3-rand()*.022,.076,pitch-gap,palette[rand()*palette.length|0]);
    for(const x of [-1.226,1.226]){
      for(const side of [-1,1]){
        const zz=z+side*.052+rand()*.009;
        const xx=x+rand()*.013;
        bar(v(xx,-.003,zz),v(xx,.0017,zz),.0105,'#574d40',7,.0086);
      }
    }
  }
  for(const side of [-1,1]){
    plank(side*1.222,-.175,-6,12,.216,.16,'#84664a',0,true);
    const x=side*1.384;
    for(let j=0;j<=5;j++){
      const z=-.21-2.316*j;
      post(x,z);
      if(j<5){
        const points=[v(x,.695,z)];
        for(let k=1;k<12;k++)points.push(v(x-.038*side*Math.sin(k*Math.PI/12),.696-.24*(1-((k-6)/6)**2),z-2.316*k/12));
        points.push(v(x,.695,z-2.316));tube(points,.020,'#d7c299',29,true);
      }
    }
  }
  for(let i=0;i<=5;i++)plank(0,-.355,-.21-2.316*i,2.95,.15,.17,'#786043');
  // Una scala sul lato esterno e una cima avvolta attorno alla bitta.
  for(const z of [-8.52,-9.03]){
    tube([v(1.279,-.044,z),v(1.279,.234,z),v(1.38,.354,z),v(1.556,.355,z),v(1.671,.226,z),v(1.685,-.3,z),v(1.685,-1.3,z)],.023,'#b3b0a7',19);
    bar(v(1.279,0,z),v(1.279,.024,z),.054,'#908e88',12,.04);
  }
  for(let i=0;i<5;i++)bar(v(1.685,-.095-.267*i,-8.52),v(1.685,-.095-.267*i,-9.03),.029,'#7c7970');
  for(const side of [-1,1]){
    const x=side*1.29,z=-10.64;
    for(const sign of [-1,1])bar(v(x,0,z+sign*.063),v(x,.083,z+sign*.063),.022,'#645744',9);
    bar(v(x,.081,z-.151),v(x,.081,z+.151),.021,'#837665',11);
  }
  const coil=[];
  for(let j=0;j<119;j++){
    const a=j*tau/22,r=.067+j*.00092;
    coil.push(v(-1.16+Math.cos(a)*r,.014+Math.sin(a*.5)*.003,-10.141+1.23*Math.sin(a)*r));
  }
  coil.push(v(-1.29,.018,-10.46),v(-1.281,.045,-10.577),v(-1.256,.065,-10.646));
  tube(coil,.012,'#d8be91',130,true,6);
  return cast('Pontile');
}
function buildBench(){
  const {cast,plank,bar,tube}=workshop(703);
  const metal='#385249';
  for(let j=0;j<5;j++){
    const z=.278-.112*j, y=.453-j*.005;
    plank(0,y,z,1.974,.043,.104,'#b57542',-.037);
    for(const x of [-.78,.78])bar(v(x,y+.018,z),v(x,y+.025,z),.0085,'#67533e',7);
  }
  for(let j=0;j<3;j++){
    const z=-.247-.024*j, y=.569+.124*j;
    plank(0,y,z,1.974,.045,.112,'#bd824f',1.375);
    for(const x of [-.78,.78])bar(v(x,y,z+.016),v(x,y,z+.026),.0085,'#67533e',7);
  }
  for(const x of [-.78,.78]){
    tube([v(x,.017,.302),v(x,.057,.231),v(x,.277,.152),v(x,.409,.247),v(x,.415,.053),v(x,.397,-.168),v(x,.424,-.262),v(x,.681,-.306),v(x,.841,-.336)],.025,metal,24);
    tube([v(x,.016,-.291),v(x,.059,-.232),v(x,.253,-.16),v(x,.398,-.205)],.026,metal,10);
    tube([v(x,.407,.275),v(x,.526,.266),v(x,.623,.191),v(x,.644,.043),v(x,.641,-.126),v(x,.553,-.26)],.021,metal,19);
    tube([v(x,.183,-.192),v(x,.261,-.02),v(x,.193,.181)],.016,metal,12);
    for(const sign of [-1,1])bar(v(x,0,sign*.275),v(x,.022,sign*.275),.045,metal,10);
  }
  bar(v(-.79,.325,-.139),v(.79,.325,-.139),.024,metal);
  return cast('Panchina');
}
export function createJetty(){dockModel??=buildJetty();return dockModel.clone()}
export function createBench(){benchModel??=buildBench();return benchModel.clone()}
