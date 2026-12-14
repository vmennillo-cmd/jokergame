// Unità in metri. L'acqua coincide con il piano XZ. Rendering, mappa,
// vegetazione e movimento usano la stessa funzione di quota.
import * as T from '../../shared/three.module.min.js';

const {sin,cos,min,max,abs,hypot,floor}=Math;
export const clamp=(v,l=0,h=1)=>max(l,min(h,v));
export function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296}
const rand=rng(276218),lut=Float32Array.from({length:65536},()=>rand()*2-1);
function noise(x,z){
  const u=floor(x),v=floor(z),a=u&255,b=(u+1)&255,c=(v&255)<<8,d=((v+1)&255)<<8;
  x-=u;z-=v;x=x*x*(3-2*x);z=z*z*(3-2*z);
  return ((1-x)*lut[a+c]+x*lut[b+c])*(1-z)+((1-x)*lut[a+d]+x*lut[b+d])*z;
}
export function outer(x,z){return hypot(x/85,(z+28)/74)}
export function shore(x,z){
  const q=(hypot(x/48,(z+29)/28)-1)*28;
  if(abs(q)>14)return q;
  return q+(1-smooth(8,14,abs(q)))*(
    sin(x*.165)*cos(z*.07)*1.62+sin(z*.25)*1.15+sin(x*.38+z*.13)*.75
    +noise(x*.37,z*.37)*.63+noise(x*1.17,z*1.17)*.24)*smooth(2,9,hypot(x,z));
}
export function trail(x,z){
  const r=(hypot(x/59,(z+29)/39)-1)*39;
  const loop=abs(r+1.8*sin(x*.124-z*.05)+1.4*sin(z*.23+x*.07)+.87*cos(x*.29+z*.018));
  const pier=hypot(x-.65*sin(z*.3),max(-z,z-10,0));
  const spur=hypot(x+.9*sin(z*.22)+sin((z-10)*.36)*2,max(9-z,z-26.5,0));
  const upper=abs(hypot((x-20)*.77,z-14)-20);
  return min(loop,pier,spur+.12,(z>10 && x>0)||(z>-6 && x>33)?upper+.26:30);
}
function alpine(x,z,r){
  const u=x+noise(x*.019,z*.019)*12,v=z+noise(x*.022,z*.022)*14;
  const ridges=1-abs(noise(u*.0102,v*.0102));
  const strata=1-abs(noise(u*.026,v*.024));
  const relief=ridges*ridges*55+strata*20+noise(x*.055,z*.055)*8+noise(x*.127,z*.127)*3.9
    +noise(x*.25,z*.25)*1.6+noise(x*.43,z*.43)*.74;
  const low=6+noise(x*.043,z*.043)*4+noise(x*.17,z*.17)*1.7;
  const valley=1-.63*Math.exp(-((x-12)**2)/2400);
  return low+smooth(1,2.4,r)*(relief+4)*valley*.79+smooth(2.4,4.35,r)*(30+46*noise(x*.012,z*.014));
}
export function height(x,z){
  const r=outer(x,z);
  if(r>1.16)return alpine(x,z,r);
  const d=shore(x,z);
  const around=1-smooth(1.45,3.8,abs(x));
  const approach=around*(1-smooth(1.2,5,abs(z)));
  let h=clamp(d,-9,3)*.255;
  if(d>0){
    const hill=5.1*Math.exp(-(((x+51)/18)**2+((z+45)/24)**2))+
      5.2*Math.exp(-(((x-21)/26)**2+((z-37)/15)**2));
    const wave=1.1+.61*sin(x*.18+z*.108)+.61*noise(x*.12,z*.12);
    h+=smooth(1,15,d)*(wave+hill)+max(0,d-13)*.115;
    const fine=.104*noise(x*.51,z*.51)+.035*noise(x*1.61,z*1.61)+.024*noise(x*3.9,z*3.9);
    h+=fine*(.16+.84*smooth(.75,2,trail(x,z)))*smooth(.1,2,d);
  }
  h+=approach*(.65+.045*z+min(z,0)*.39-h);
  h+=(1.68+.086*(z-7.3)-h)*(1-smooth(.6,3.8,hypot(x,z-7.3)));
  if(r>.88)h+=(alpine(x,z,r)-h)*smooth(.88,1.16,r);
  return h;
}
export function suitability(x,z){
  const t=trail(x,z),d=shore(x,z);
  if(t<.97||d<1.6)return 0;
  return smooth(1.02,1.72,t+.24*noise(x*2,z*2))*smooth(1.6,3,d);
}
export const PIER={h:.65,end:-11.65,width:1.13};
let groundHeight=height;
export function floorY(x,z){return abs(x)<1.52&&z<=0&&z>=-12?PIER.h:groundHeight(x,z)}

export async function makeTerrain(scene,compact){
  const loader=new T.TextureLoader();
  const files=['gravelly_sand','leafy_grass','river_small_rocks','rock_face_03','aerial_rocks_01','kloofendal_38d_partly_cloudy_puresky'];
  const textures=await Promise.all(files.map(n=>loader.loadAsync(new URL('maps/'+n+'.jpg',import.meta.url).href)));
  const [sand,grass,stones,rock,cliffs,sky]=textures;
  for(const tex of textures){
    tex.colorSpace=T.SRGBColorSpace;
    if(tex!==sky){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=compact?2:4}
  }
  sky.mapping=T.EquirectangularReflectionMapping;
  scene.background=sky;
  scene.backgroundRotation.y=1.88;
  scene.backgroundIntensity=1.07;
  // Maglia più fitta sul sentiero e in prossimità dell'acqua, più larga in quota.
  const inside=compact?124:172,edge=compact?65:88,n=2*(inside+edge);
  const geometry=new T.PlaneGeometry(1,1,n,n),p=geometry.attributes.position;
  function stretch(i,half){
    const a=abs(i)/inside,t=max(0,(a-1)*inside/edge);
    return Math.sign(i)*(half*a+350*t*t);
  }
  const weights=new T.BufferAttribute(new Float32Array(p.count*4),4);
  for(let i=0;i<p.count;i++){
    const x=stretch(i%(n+1)-n*.5,92),z=stretch(floor(i/(n+1))-n*.5,81)-28;
    const y=height(x,z),r=outer(x,z);
    p.setXYZ(i,x,y,z);
    const dust=1+noise(x*.36,z*.36)*.24+noise(x*1.75,z*1.75)*.18;
    const path=r<1.05?min(3,trail(x,z)/dust):3;
    const growth=noise(x*.14,z*.14)*.45+noise(x*.046,z*.046)*.67;
    const beach=r<1.05?clamp(shore(x,z),-4,5):5;
    weights.setXYZW(i,path,beach,growth,smooth(.9,1.75,r));
  }
  // Sulle pendenze segui i triangoli effettivi della griglia, anche
  // quando il telefono usa una maglia più larga della versione desktop.
  groundHeight=(x,z)=>{
    if(abs(x)>=92||abs(z+28)>=81)return height(x,z);
    const u=x*inside/92+n/2,v=(z+28)*inside/81+n/2;
    const i=floor(u),j=floor(v),a=u-i,b=v-j,stride=n+1,k=i+j*stride;
    const right=p.getY(k+1),below=p.getY(k+stride);
    if(a+b<=1)return (1-a-b)*p.getY(k)+a*right+b*below;
    return (a+b-1)*p.getY(k+stride+1)+(1-b)*right+(1-a)*below;
  };
  geometry.setAttribute('layer',weights);
  geometry.computeVertexNormals();
  const soil=new T.MeshLambertMaterial();
  soil.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{ambientCover:{value:soil.userData.shade},gravel:{value:sand},grass:{value:grass},stones:{value:stones},cliffs:{value:cliffs},wall:{value:rock}});
    const varyings='varying vec3 vGround; varying vec4 vLayer; varying vec3 vSlope;\n';
    s.vertexShader=varyings+'attribute vec4 layer;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vGround=position;vSlope=normal;vLayer=layer;');
    s.fragmentShader=varyings+'uniform sampler2D ambientCover,gravel,grass,stones,cliffs,wall;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 uv0=vGround.xz;
      vec3 moss=texture2D(grass,uv0*.43).rgb;
      vec3 gravel1=texture2D(gravel,uv0*.37).rgb;
      vec3 ground=texture2D(stones,uv0*.28).rgb;
      float fleck=(gravel1.r-.38)*1.2+(moss.g-.31)*1.9;
      float path=1.-smoothstep(.78,1.57,vLayer.x+fleck*.55);
      float beach=1.-smoothstep(1.35,2.77,vLayer.y+fleck);
      vec3 meadow=moss*mix(vec3(.21,.56,.18),vec3(.95,.94,.46),clamp(.42+vLayer.z,0.,1.));
      vec3 grit=gravel1*vec3(1.64,1.82,1.91);
      grit=mix(grit,ground*vec3(1.7,1.52,1.26),.31+.23*vLayer.z);
      grit*=.87+.15*(1.-smoothstep(.0,1.13,vLayer.x))+.16*vLayer.z;
      vec3 bank=ground*vec3(1.47,1.52,1.5)*(.57+.43*smoothstep(-.05,.48,vGround.y));
      vec3 base=mix(mix(meadow,bank,beach),grit,path);
      vec3 ridge=texture2D(cliffs,uv0*.032).rgb;
      vec3 stone=texture2D(wall,vec2(uv0.x+.42*uv0.y,vGround.y-.33*uv0.y)*.048).rgb;
      float steep=1.-smoothstep(.5,.91,vSlope.y-.28*ridge.g);
      vec3 wood=ridge*vec3(.31,.53,.27);
      vec3 face=stone*vec3(1.58,1.75,2.01)*(.58+ridge.g*1.9);
      vec3 hill=mix(wood,face,clamp(steep+smoothstep(50.,88.,vGround.y)*.55,0.,1.));
      diffuseColor.rgb*=mix(base,hill,vLayer.w)*texture2D(ambientCover,uv0/200.+vec2(.5,.64)).r;
    `);
  };
  const land=new T.Mesh(geometry,soil);
  land.receiveShadow=true;land.name='Bacino e crinali';
  scene.add(land);
  return {rock,stones,soil};
}
