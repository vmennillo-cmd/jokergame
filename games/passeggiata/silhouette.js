import * as T from '../../shared/three.module.min.js';

// Proiezione separata del mantello. Si riutilizzano le ossa già animate.
// L'intera foresta non deve ripetere il passaggio ombre a ogni passo.
export function silhouette(renderer,dog,soil,pier,compact){
  const skin=dog.group.getObjectByName('Mantello');
  if(!skin?.isSkinnedMesh)return ()=>{};
  const cast=new T.Scene(),camera=new T.OrthographicCamera(-.83,.83,.83,-.83,.01,8);
  const size=compact?128:224,mask=new T.WebGLRenderTarget(size,size,{depthBuffer:false});
  const body=new T.SkinnedMesh(skin.geometry,new T.MeshBasicMaterial({depthTest:false,depthWrite:false}));
  body.bind(skin.skeleton,skin.bindMatrix);
  body.matrixAutoUpdate=false;body.frustumCulled=false;
  cast.background=new T.Color(0);cast.add(body);
  const transform={value:new T.Matrix4()},origin={value:new T.Vector3()};
  function receive(mat){
    const previous=mat.onBeforeCompile;
    mat.onBeforeCompile=(shader,renderer)=>{
      previous.call(mat,shader,renderer);
      Object.assign(shader.uniforms,{dogMask:{value:mask.texture},dogProject:transform,dogOrigin:origin});
      shader.vertexShader='varying vec3 dogPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n dogPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 dogPoint; uniform sampler2D dogMask; uniform mat4 dogProject; uniform vec3 dogOrigin;\n'+
        shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 rel=dogPoint-dogOrigin;
          if(dot(rel,rel)<14.){
            vec2 uvDog=(dogProject*vec4(dogPoint,1.)).xy*.5+.5;
            vec2 blur=vec2(.0046,.0031);
            float shade=texture2D(dogMask,uvDog).r*.32;
            shade+=.17*(texture2D(dogMask,uvDog+blur).r+texture2D(dogMask,uvDog-blur).r
                     +texture2D(dogMask,uvDog+vec2(-blur.y,blur.x)).r+texture2D(dogMask,uvDog+vec2(blur.y,-blur.x)).r);
            outgoingLight*=mix(vec3(1.),vec3(.36,.44,.53),shade*(1.-smoothstep(6.,14.,dot(rel,rel))));
          }
          #include <opaque_fragment>`);
    };
  }
  receive(soil);
  const boards=pier.children[0];
  boards.material=boards.material.clone();
  receive(boards.material);
  return (base,direction)=>{
    dog.group.updateWorldMatrix(true,true);
    body.matrix.copy(skin.matrixWorld);
    origin.value.copy(base);origin.value.y+=.32;
    camera.position.copy(origin.value).addScaledVector(direction,3);
    camera.lookAt(origin.value);camera.updateMatrixWorld();
    transform.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const prev=renderer.getRenderTarget(),refresh=renderer.shadowMap.needsUpdate;
    renderer.setRenderTarget(mask);renderer.render(cast,camera);
    renderer.setRenderTarget(prev);renderer.shadowMap.needsUpdate=refresh;
  };
}
