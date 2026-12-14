import * as T from '../../shared/three.module.min.js';
import {height,shore} from './terrain.js?v=12';

// Riflessione planare. Il piano obliquo esclude il fondale dal secondo
// punto di vista. Aggiornamento limitato ai soli movimenti della camera.
export function addLake(scene,renderer,compact,light){
  const mirror=new T.PerspectiveCamera();
  const target=new T.WebGLRenderTarget(compact?480:864,compact?320:512);
  const clip=new T.Plane(),v=new T.Vector4(),q=new T.Vector4();
  const worldUp=new T.Vector3(0,1,0),look=new T.Vector3();
  const proj=new T.Matrix4(), old=new T.Matrix4();
  const plane=new T.PlaneGeometry(116,76,156,104);
  plane.rotateX(-Math.PI*.5);plane.translate(0,0,-29);
  const p=plane.attributes.position,waterData=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    waterData.push(-height(x,z),shore(x,z));
  }
  plane.setAttribute('waterData',new T.Float32BufferAttribute(waterData,2));
  const seconds={value:0};
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{...light,reflection:{value:target.texture},mirrorMatrix:{value:proj},seconds},
    vertexShader:`
      attribute vec2 waterData;
      varying vec3 pos;
      varying vec2 depthBank;
      varying vec4 projected;
      uniform mat4 mirrorMatrix;
      void main(){
        pos=position;depthBank=waterData;
        projected=mirrorMatrix*vec4(pos,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      uniform sampler2D reflection;
      uniform float seconds,heat;
      uniform vec3 direction,glow;
      varying vec3 pos;
      varying vec4 projected;
      varying vec2 depthBank;
      float hash(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.103,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 view=normalize(cameraPosition-pos);
        float dist=length(pos-cameraPosition);
        float t=seconds;
        vec2 p=pos.xz;
        float a=noise(p*vec2(1.7,6.1)+vec2(.16*t,.84*t))-.5;
        float b=noise(p*vec2(5.3,1.73)-vec2(.47*t,.61*t))-.5;
        float c=noise(p*vec2(5.,19.)+vec2(-.5*t,1.43*t))-.5;
        vec2 wave=vec2(.95*b-.2*a+.38*c,a+.58*c+.18*b);
        vec3 N=normalize(vec3(wave.x*.16,1.,wave.y*.19));
        float fresnel=pow(1.-clamp(dot(view,N),.0,1.),3.);
        vec2 uv=projected.xy/projected.w*.5+.5;
        uv+=wave*vec2(.032,.069)*clamp(9./dist,.11,1.);
        vec3 refl=texture2D(reflection,clamp(uv,vec2(.002),vec2(.998))).rgb;
        float depth=clamp(depthBank.x*.69,0.,1.);
        vec3 water=mix(vec3(.047,.285,.235),vec3(.007,.112,.153),depth);
        water*=.96+.12*a+.09*b;
        vec3 rgb=mix(water,refl*vec3(.74,.97,1.03),.16+.58*fresnel);
        float spec=pow(max(0.,dot(N,normalize(view+direction))),620.);
        rgb=mix(rgb,rgb*vec3(1.,.78,.67)+vec3(.04,.003,.001),heat*.85);
        float scatter=pow(max(0.,dot(N,normalize(view+direction))),96.);
        rgb+=(1.98*spec+.36*scatter)*(glow+.12);
        float alpha=clamp(.17+depth*1.35+.59*fresnel,.15,1.);
        gl_FragColor=vec4(rgb,alpha);
        #include <colorspace_fragment>
      }`
  });
  const lake=new T.Mesh(plane,mat); lake.name='Lago';lake.renderOrder=1;scene.add(lake);
  let stamp=-10,heat=-1;
  return function update(time,camera,swimming){
    seconds.value=time;
    if(heat!==light.heat.value){heat=light.heat.value;stamp=-10;old.identity()}
    camera.updateMatrixWorld();
    if(old.equals(camera.matrixWorld)&&mirror.aspect===camera.aspect&&mirror.fov===camera.fov+7){
      if(!swimming||time-stamp<(compact?.24:.12))return;
    }
    if(time>=stamp && time-stamp<(compact?.11:.056))return;
    if(camera.position.y<=0)return;
    camera.getWorldDirection(look);
    const dx=-camera.position.x,dz=-29-camera.position.z;
    if(dx*look.x+dz*look.z < -55)return;
    stamp=time;old.copy(camera.matrixWorld);
    mirror.aspect=camera.aspect;mirror.fov=camera.fov+7;mirror.far=camera.far;
    mirror.updateProjectionMatrix();
    mirror.position.copy(camera.position);mirror.position.y*=-1;
    look.y*=-1;mirror.up.set(0,-1,0);
    mirror.lookAt(look.add(mirror.position));mirror.updateMatrixWorld();
    proj.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    clip.set(worldUp,.015).applyMatrix4(mirror.matrixWorldInverse);
    v.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
    const m=mirror.projectionMatrix.elements;
    q.set((Math.sign(v.x)+m[8])/m[0],(Math.sign(v.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
    v.multiplyScalar(2/v.dot(q));m[2]=v.x;m[6]=v.y;m[10]=v.z+1;m[14]=v.w;
    const prev=renderer.getRenderTarget();
    lake.visible=false;
    renderer.setRenderTarget(target); renderer.render(scene,mirror);
    renderer.setRenderTarget(prev);lake.visible=true;
  };
}
