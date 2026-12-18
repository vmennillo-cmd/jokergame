import * as T from '../../shared/three.module.min.js';
import {prefs} from '../../shared/settings.js?v=15';

// Il disco solare, le ombre e il riflesso sull'acqua condividono la direzione.
// I valori sono impostazioni di scena e non dipendono dall'orologio reale.
const skies={
  dawn:  {dir:[.47,.36,-1],sun:0xffd5aa,power:2.55,top:0xc2dcff,bottom:0xa49998,sky:1.55,haze:0xeacac0,glow:0xffb185,heat:.68},
  day:   {dir:[-.84,.93,.35],sun:0xfff0d7,power:2.74,top:0xd3e6ff,bottom:0xa59376,sky:1.48,haze:0xaecde5,glow:0xffefd6,heat:0},
  dusk:  {dir:[-.21,.34,-1],sun:0xffb170,power:3.3,top:0xffe6d3,bottom:0x9c8a93,sky:1.28,haze:0xf9b582,glow:0xff913c,heat:1}
};

export function daylight(scene,sun,hemi,clouds){
  clouds.wrapS=T.RepeatWrapping;
  const light={direction:{value:new T.Vector3()},glow:{value:new T.Color()},heat:{value:0}};
  const sky=new T.Mesh(new T.SphereGeometry(1,44,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{...light,clouds:{value:clouds}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*ray,1.)).xyww;
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D clouds;
      uniform vec3 direction,glow;
      uniform float heat;
      void main(){
        vec3 r=normalize(ray);
        vec2 uv=vec2(atan(r.z,r.x)*.15915494+.7992,asin(clamp(r.y,-1.,1.))*.31830989+.5);
        vec3 sky=texture2D(clouds,uv).rgb;
        float d=distance(direction,r);
        float horizon=1.-smoothstep(.0,.8,r.y);
        float cloud=smoothstep(-.05,.34,sky.r-.60*sky.b);
        vec3 air=mix(vec3(.05,.13,.31),glow*.91+.18,pow(horizon,1.58));
        vec3 lit=mix(air,mix(vec3(.52,.25,.32),glow+vec3(.18,.16,.12),horizon),cloud);
        lit*=.48+.85*sky.r;
        vec3 color=mix(sky*1.03,lit,heat);
        color+=(glow+.08)*(exp(-d*6.4)*.68+exp(-d*32.)*.92);
        color+=vec3(1.,.96,.82)*(1.-smoothstep(.019,.023,d))*1.65;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;sky.name='Volta celeste';sky.renderOrder=5;
  scene.add(sky);
  let mode;
  function apply(){
    if(mode&&mode===prefs.light)return;
    mode=prefs.light;
    const preset=skies[mode]||skies.dusk;
    light.direction.value.fromArray(preset.dir).normalize();
    light.glow.value.set(preset.glow);
    light.heat.value=preset.heat;
    scene.fog.color.set(preset.haze);
    sun.color.set(preset.sun);sun.intensity=preset.power;
    hemi.color.set(preset.top);hemi.groundColor.set(preset.bottom);hemi.intensity=preset.sky;
    return true;
  }
  apply();
  return {light,apply};
}
