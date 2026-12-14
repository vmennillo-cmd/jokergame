import * as T from '../../shared/three.module.min.js';
import {mergeGeometries} from '../../shared/BufferGeometryUtils.js';
import {shore,rng,clamp} from './terrain.js?v=12';

const {sin,cos,hypot,atan2,PI}=Math;

// Le geometrie di corpo e testa sono unite separatamente per permettere
// al collo di ruotare mentre il corpo mantiene la rotta.
function mallard(kind){
  const male=kind==='drake',chick=kind==='chick',rand=rng(317);
  const material=new T.MeshLambertMaterial({vertexColors:true});
  const body=new T.Group();body.name='Germano reale';
  const parts=[];
  const base=male?0xb7b2a1:chick?0xfacd65:0xad804b;
  function lobe(x,y,z,w,h,d,color,angle=0,fine=false){
    const g=new T.SphereGeometry(1,fine?8:18,fine?6:14);
    const p=g.attributes.position,c=new T.Color(),colors=[];
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),f=p.getZ(i);
      c.set(typeof color==='function'?color(u,v,f):color);
      c.multiplyScalar(.94+rand()*.1+.09*v);
      colors.push(c.r,c.g,c.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.scale(w,h,d);g.rotateX(angle);g.translate(x,y,z);
    parts.push(g);
  }
  function assemble(){
    const mesh=new T.Mesh(mergeGeometries(parts),material);
    mesh.receiveShadow=true;parts.length=0;return mesh;
  }
  lobe(0,.055,0,.113,.098,.218,(x,y,z)=>male?(z>.54?0x773b28:z<-.69?0x272424:base):
      chick?(y>.47?0x513524:base):(y>.41?0x775030:base));
  lobe(0,.112,-.173,.073,.028,.111,male?0x282522:0x62432e,.29);
  for(const sign of [-1,1]){
    lobe(sign*.069,.104,-.041,.051,.056,.159,male?0x908879:0x654328,.08);
    if(!chick){
      for(let j=0;j<6;j++){
        lobe(sign*(.112-.003*j),.098+.007*j,-.036-.012*j,.009,.012,.071,
          j===1?0x3c517d:j===2?0xe5d9c0:male?0x6d6357:0x95623c,.29,true);
      }
    }
  }
  lobe(0,.128,.145,.072,.089,.073,male?0x763a25:base,-.12);
  body.add(assemble());
  const face=male?0x134537:chick?0xffdc7d:0xc39863;
  lobe(0,.016,0,.056,.067,.054,male?0x114435:face);
  if(male)lobe(0,-.015,0,.061,.013,.055,0xfffcde);
  lobe(0,.067,.015,.069,.069,.076,(x,y,z)=>y>.56&&!male?0x533728:face);
  lobe(0,.049,.112,.036,.014,.06,male?0xffc33c:chick?0x60402a:0xbf7026,.14);
  lobe(0,.041,.117,.034,.007,.054,0x704126,.14,true);
  for(const side of [-1,1]){
    if(!male)lobe(side*.062,.078,.008,.008,.011,.036,0x392321,.14,true);
    lobe(side*.061,.079,.041,.009,.01,.009,0x100b07,0,true);
    lobe(side*.069,.083,.045,.002,.002,.002,0xfef1cc,0,true);
  }
  const head=assemble();head.position.set(0,.165,.147);body.add(head);
  if(chick)body.scale.set(.39,.46,.34);
  return body;
}

function wakeMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{time:{value:0},speed:{value:0}},
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform float time,speed;
      void main(){
        vec2 p=vec2((st.x-.5)*1.8,st.y*2.-.42);
        float r=length(p*vec2(1.7,1.));
        float w=abs(p.x)-.37*p.y;
        float line=sin(w*62.+time*4.+sin(p.y*27.+time)*.7);
        float crest=pow(.5+.5*line,5.)*smoothstep(.0,.13,w)*(1.-smoothstep(.15,.31,w));
        float ripple=pow(.5+.5*sin(r*48.-time*6.),6.)*(1.-smoothstep(.19,.62,r));
        float fade=(1.-smoothstep(.35,1.55,p.y))*smoothstep(-.4,.03,p.y);
        float strength=(crest*fade*(.22+.2*speed)+.31*ripple);
        float shade=1.-smoothstep(.16,.33,r);
        gl_FragColor=vec4(mix(vec3(.92,.88,.71),vec3(.014,.037,.036),shade),strength+shade*.52);
        #include <colorspace_fragment>
      }`
  });
}

export function addMallards(scene){
  const models=['drake','hen','chick'].map(mallard);
  const plane=new T.PlaneGeometry(1.8,2).rotateX(-PI/2).translate(0,.012,-.58);
  const birds=[];
  const water=new T.Group();water.name='Germani sul lago';scene.add(water);
  for(const [kind,x,z,size] of [[0,1.13,-14.55,1],[1,-.60,-13.93,.96],[2,-1.15,-14.16,.52],[2,-1.40,-13.69,.55],[2,-1.78,-14.25,.49]]){
    const model=models[kind].clone(),wake=new T.Mesh(plane,wakeMaterial());
    wake.renderOrder=3;wake.scale.set(size,1,size);
    // La scia è sovrapposta all'acqua e non entra nella riflessione.
    wake.layers.set(1);
    water.add(model,wake);
    birds.push({model,wake,x,z,angle:PI/2,speed:.28,fear:0});
  }
  let time=0;
  function update(dt,state){
    time+=dt;
    const distance=hypot(state.x,state.z+15);
    water.visible=distance<39;
    if(!water.visible)return null;
    const hen=birds[1];
    let nearest=null,best=6.5;
    for(const [i,b] of birds.entries()){
      const {x,z,model,wake}=b;
      const dx=x-state.x,dz=z-state.z,d=hypot(dx,dz);
      if(d<best){nearest=b;best=d}
      if(state.clip==='Abbaia'&&d<10)b.fear=3.1;
      else if(d<1.9||state.speed>2&&d<3.6)b.fear=Math.max(1.25,b.fear);
      else b.fear=Math.max(0,b.fear-dt);
      const chick=i>=2;
      const targetX=chick?hen.x-.56*sin(hen.angle)+.47*(i-3):2.32*sin(time*.23+i*.47)+.95-i*1.52;
      const targetZ=chick?hen.z-.56*cos(hen.angle)+.38*cos(time+i*3):-15.18+.76*cos(time*.37+i*.72)+.66*i;
      let vx=targetX-x,vz=targetZ-z;
      const goal=hypot(vx,vz);
      if(b.fear>0){
        vx=dx*.47;vz=dz-.65;
        if(chick){vx+=(hen.x-x)*2;vz+=hen.z-z}
      }
      for(const other of birds){
        if(b===other)continue;
        const ax=x-other.x,az=z-other.z;
        const gap=hypot(ax,az),limit=chick?.42:.65;
        if(gap<limit){
          const push=3*(limit-gap)/Math.max(gap,.01);
          vx+=ax*push;vz+=az*push;
        }
      }
      if(z> -13.1&&Math.abs(x)<2.5)vz-=2;
      const delta=atan2(vx,vz)-b.angle;
      const turn=atan2(sin(delta),cos(delta));
      b.angle+=clamp(turn,-2.35,2.35)*dt;
      const cruise=chick?clamp(goal*.87,.10,.95):clamp(goal*.46,.1,.54);
      const speed=(b.fear>0?1.06:cruise)*clamp(1.24-Math.abs(turn)*.4,.25,1);
      b.speed+=(speed-b.speed)*(1-Math.exp(-dt*3));
      const nx=x+sin(b.angle)*b.speed*dt,nz=z+cos(b.angle)*b.speed*dt;
      if(shore(nx,nz)<-.55&&(nz<-12.45||Math.abs(nx)>2)){
        b.x=nx;b.z=nz;
      }
      model.position.set(b.x,.007*sin(time*3+i*1.4),b.z);
      model.rotation.set(.028*sin(time*4+i),b.angle,.046*sin(time*2.7+i),'YXZ');
      model.children[1].rotation.y=.34*sin(time*1.72+i)+.17*turn;
      model.children[1].rotation.x=.045*cos(time*4+i)+.83*Math.pow(Math.max(0,cos(time*.72+i*3)),40)*(b.fear?0:1);
      wake.position.set(b.x,0,b.z);wake.rotation.y=b.angle;
      wake.material.uniforms.time.value=time+i;
      wake.material.uniforms.speed.value=b.speed;
    }
    return nearest;
  }
  return {update,water,birds};
}
