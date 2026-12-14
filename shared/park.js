// Un parco immaginario ispirato ai giardini di Caserta. Tutti gli elementi
// del bordo sono fuori dalla zona di gioco e condividono poche geometrie.
import * as T from './three.module.min.js';

export function park(scene, compact=false) {
  let seed=843;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const tau=Math.PI*2;
  scene.background=new T.Color(0xffefd7);
  scene.fog=new T.Fog(0xe5f2ea,23,117);
  const sky=new T.Mesh(new T.SphereGeometry(160,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
      void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 dir;
    void main(){
      vec3 n=normalize(dir);
      float h=smoothstep(-.045,.52,n.y);
      vec3 c=mix(vec3(1.,.945,.764),vec3(.141,.55,.895),pow(h,.53));
      float a=length(n-normalize(vec3(.64,.36,.78)));
      c+=vec3(1.,.81,.49)*(.42*exp(-a*4.)+.7*(1.-smoothstep(.064,.068,a)));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  }));
  sky.renderOrder=-5;
  scene.add(sky);
  // Fasce di sfalcio e ombre morbide sul prato.
  const tex=document.createElement('canvas');
  tex.width=tex.height=1024;
  const g=tex.getContext('2d');
  g.translate(512,512);g.scale(10,10);
  g.fillStyle='#92be63';g.fillRect(-52,-52,104,104);
  function disk(r,c){g.fillStyle=c;g.beginPath();g.arc(0,0,r,0,tau);g.fill()}
  disk(43,'#c7ae78');disk(40,'#ecd29a');disk(36.8,'#c1a477');disk(36.45,'#82ac57');disk(31.5,'#90be64');
  g.save();g.beginPath();g.arc(0,0,31.5,0,tau);g.clip();
  g.save();g.rotate(.39);
  for(let i=-72;i<=72;i+=6){
    g.fillStyle='#c2d67b40';g.fillRect(i,-74,3,150);
  }
  g.restore();
  for(let i=0;i<6000;i++){
    const x=(rand()-.5)*95,z=(rand()-.5)*95;
    g.fillStyle=i%3?'#64984b28':'#e1e98e28';
    g.beginPath();g.ellipse(x,z,.09+rand()**3*1.35,.04+rand()*.28,rand()*.42,0,tau);g.fill();
  }
  g.restore();
  g.fillStyle='#94bd5f';g.beginPath();g.arc(0,0,30.9,0,tau);g.arc(0,0,30.15,0,tau,true);g.fill();
  function shade(x,z,rx,rz){
    g.save();g.translate(x,z);g.rotate(.25);g.scale(rx,rz);
    const s=g.createRadialGradient(0,0,0,0,0,1.04);s.addColorStop(0,'#163c36a5');s.addColorStop(.68,'#21463685');s.addColorStop(1,'#193d2e00');
    g.fillStyle=s;g.fillRect(-1.1,-1.1,2.2,2.2);g.restore();
  }
  const batches=new Map(),tmp=new T.Object3D();
  function add(shape,x,y,z,w,h,d,c,ry=0,rz=0){
    tmp.position.set(x,y,z);tmp.rotation.set(0,ry,rz,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix();
    if(!batches.has(shape))batches.set(shape,[]);
    batches.get(shape).push([tmp.matrix.clone(),new T.Color(c)]);
  }
  const box=(...a)=>add('box',...a),leaf=(...a)=>add('leaf',...a);
  function pine(x,z,s){
    shade(x-2*s,z-1.6*s,5.1*s,3.55*s);
    add('trunk',x,2.2*s,z,.26*s,4.4*s,.26*s,'#704833');
    for(let i=0;i<5;i++){
      const a=i/5*tau+rand()*.4,dx=Math.sin(a)*s,dz=Math.cos(a)*s;
      add('trunk',x+.84*dx,3.53*s,z+.84*dz,.13*s,2.75*s,.13*s,'#65432e',a-Math.PI/2,-.91);
      leaf(x+dx*1.63,(4.67+rand()*.71)*s,z+dz*1.63,2.3*s,1.29*s,2.15*s,['#407849','#437943','#528c46','#336a48','#437b3a'][i],a);
    }
    leaf(x,5.78*s,z,3.2*s,1.42*s,3.12*s,'#699847');
  }
  function cypress(x,z,s){
    shade(x-s,z-.5*s,2.4*s,s);
    add('trunk',x,.62*s,z,.12*s,1.25*s,.12*s,'#664235');
    leaf(x,3.45*s,z,.89*s,3.11*s,.91*s,'#215744',rand());
    leaf(x+.07,5*s,z,.62*s,2.31*s,.61*s,'#326943',rand());
  }
  function bench(x,z,a){
    shade(x-.21,z-.16,1.66,1);
    const b=(dx,y,dz,w,h,d,c)=>box(x+dx*Math.cos(a)+dz*Math.sin(a),y,z+dz*Math.cos(a)-dx*Math.sin(a),w,h,d,c,a);
    for(const k of [-.88,.88]){
      b(k,.275,0,.085,.55,.49,'#263f3b');b(k,.76,.24,.082,.72,.066,'#263f3b');
    }
    for(let j=0;j<3;j++){
      b(0,.57,.17*j-.17,2.27,.065,.154,'#a85b32');
      b(0,.74+.151*j,.235,2.27,.121,.07,'#bd7042');
    }
  }
  // Facciata in prospettiva, con padiglioni in aggetto e tre portali.
  function palace(){
    const stone='#ffe3b0',coral='#e2a36f',trim='#fff0c7';
    box(0,6.6,64,78,13.2,9,coral);
    for(const x of [-35,0,35]){
      box(x,7,63.4,8.5,14,10,stone);
      box(x,14,63.25,9.12,.66,10.7,trim);
      box(x,14.7,63.25,8.62,.79,10.02,'#a45534');
      for(const j of [-3.6,-1.4,1.4,3.6])box(x+j,8.1,58,.38,11.3,.55,trim);
    }
    for(let j=-15;j<=15;j++){
      const x=j*2.5;
      const z=Math.abs(x)>30.6||Math.abs(x)<4.2?57.85:59.22;
      for(let f=0;f<4;f++){
        const h=[1.89,5.58,8.6,11.4][f],t=[2.5,2.22,1.24,1.78][f];
        box(x,h,z,1.40,t+.31,.31,stone);
        box(x,h,z-.17,1.01,t,.14,'#5f6361');
        box(x,h,z-.25,.075,t,.05,'#b59a79');
        box(x,h-t*.5-.13,z-.18,1.68,.17,.36,trim);
      }
    }
    for(const y of [.37,3.74,7.23,12.93,13.34])box(0,y,59,78.6,.32,.75,trim);
    for(const j of [-1,0,1]){
      const x=j*2.48;
      box(x,1.88,57.56,1.86,3.76,.16,'#514238');
      add('disk',x,3.76,57.54,.93,.93,.93,'#514238');
    }
    for(let i=-15;i<=15;i++)box(i*2.5,13.91,59,.37,.98,.44,stone);
    box(0,16.9,61,.083,3.95,.083,'#715e4b');
    for(let j=0;j<3;j++)box(-.43-j*.76,18.05,61,.77,1.36,.1,['#258355','#fff7db','#d35338'][j]);
  }
  palace();
  for(let i=0;i<58;i++){
    const a=tau*i/58,x=Math.sin(a),z=Math.cos(a);
    leaf(x*96,0,z*96,15,8+rand()*19,17,'#719797',a);
    if(i%3===0) {
      for(let j=0;j<4;j++)add('cloud',x*86+j*3,16+rand()*4,z*86,4+rand()*6,1.3+rand()*2.9,5,'#fffaf1');
    }
    if(z<.83) pine(48*x,48*z,.96+rand()*1.08);
  }
  for(let i=0;i<36;i++){
    const a=tau*i/36,x=Math.sin(a),z=Math.cos(a);
    if(Math.abs(x)>.3||z<0) {
      if(i%3===1)pine(x*36.2,36.2*z,.95+rand()*.55);
      else if(i%3===2)cypress(x*36.2,36.2*z,.77+rand()*.33);
      else bench(x*36.2,36.2*z,a);
    }else if(i!==0)cypress(x*36.2,z*36.2,.82);
    if(i!==0)box(40*x,.64,40*z,7.18,1.36,1.8,'#558244',a);
    if(i!==0&&i%3!==0){
      for(let j=0;j<13;j++){
        const b=a+(rand()-.5)*.11,u=Math.sin(b),v=Math.cos(b);
        leaf(34.8*u,.36,34.8*v,.79,.53,.74,'#478547');
        leaf(34.5*u,.75+rand()*.22,34.5*v,.27,.25,.25,['#ed7658','#ffe193','#fff7da'][j%3]);
      }
    }
  }
  for(const s of [-1,1])for(let i=0;i<4;i++)cypress(6.7*s,38+i*5,1.06);
  const map=new T.CanvasTexture(tex);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const turf=new T.Mesh(new T.PlaneGeometry(102.4,102.4),new T.MeshStandardMaterial({map,roughness:1}));
  turf.rotation.x=-Math.PI/2;turf.receiveShadow=true;scene.add(turf);
  // Ciuffi a tre lame, margherite e papaveri distribuiti a gruppi.
  const blades=new T.BufferGeometry();
  blades.setAttribute('position',new T.Float32BufferAttribute([-.68,0,0,-.18,0,0,-.91,.73,.11,-.26,0,.1,.18,0,.09,.16,1.15,-.17,.09,0,0,.54,0,0,.83,.62,.18],3));
  blades.computeVertexNormals();
  for(let j=0;j<(compact?1800:4400);j++){
    const a=rand()*tau,r=Math.sqrt(2.4+rand()*950),x=Math.sin(a)*r,z=Math.cos(a)*r,s=.062+rand()*.095;
    add('blades',x,0,z,s,s*.68,s,j%2?'#699f43':'#b7d65f',a);
    if(j%28===0)for(let k=0;k<5;k++){
      const dx=x+rand()*.69,dz=z+rand()*.66;
      add('petal',dx,.09+rand()*.04,dz,.054,.032,.048,j%84?'#fff9cf':'#f5623d');
    }
  }
  const shapes={box:new T.BoxGeometry(),trunk:new T.CylinderGeometry(.63,1,1,7),
    leaf:new T.IcosahedronGeometry(1,1),cloud:new T.IcosahedronGeometry(1,1),petal:new T.IcosahedronGeometry(1,0),blades,
    disk:new T.CircleGeometry(1,18)};
  for(const [id,items] of batches){
    const material=['blades','petal','cloud'].includes(id)?new T.MeshBasicMaterial({side:T.DoubleSide}):new T.MeshLambertMaterial({flatShading:true});
    const mesh=new T.InstancedMesh(shapes[id],material,items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
    scene.add(mesh);
  }
}
