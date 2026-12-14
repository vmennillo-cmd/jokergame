import * as T from '../../shared/three.module.min.js';

// Un gruppo di cerchi per appoggio. La superficie del terreno nasconde
// automaticamente la parte di ogni onda che incontrerebbe la riva.
export function splashes(scene){
  const n=14,geometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const age=new T.InstancedBufferAttribute(new Float32Array(n).fill(1),1);
  geometry.setAttribute('age',age);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float age;
      varying vec2 offset;
      varying float t;
      void main(){
        t=age;
        offset=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 offset;
      varying float t;
      void main(){
        float r=length(offset);
        float d=r-.035-.43*t;
        float crest=exp(-abs(d)*86.)+.65*exp(-abs(d+.058)*124.);
        float foam=(1.-smoothstep(.0,.13,r))*(1.-smoothstep(.02,.21,t));
        float trough=exp(-abs(d+.021)*110.);
        vec3 color=mix(vec3(.03,.13,.14),vec3(.87,.91,.85),smoothstep(.03,.37,crest+foam));
        gl_FragColor=vec4(color,(.48*crest+.33*trough+.65*foam)*(1.-t));
        #include <colorspace_fragment>
      }`
  });
  const rings=new T.InstancedMesh(geometry,material,n);
  rings.layers.set(1);rings.renderOrder=3;rings.frustumCulled=false;
  rings.name='Onde delle zampe';scene.add(rings);
  let index=0;
  const stamp=new T.Object3D();
  return {
    add(x,z,size){
      stamp.position.set(x,.008,z);stamp.scale.setScalar(size);
      stamp.updateMatrix();rings.setMatrixAt(index,stamp.matrix);
      rings.instanceMatrix.needsUpdate=true;
      age.setX(index,0);age.needsUpdate=true;
      index=(index+1)%n;rings.visible=true;
    },
    update(dt){
      let visible=false;
      for(let i=0;i<n;i++){
        const a=dt?Math.min(1,age.getX(i)+dt/.84):1;
        age.setX(i,a);
        if(a<1)visible=true;
      }
      rings.visible=visible;
      if(visible)age.needsUpdate=true;
    }
  };
}
