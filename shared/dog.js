import * as T from './three.module.min.js';
import { GLTFLoader } from './GLTFLoader.js';
import { createJoker as classic } from './joker.js?v=11';

export function choice() {
  let m = new URLSearchParams(location.search).get('modello');
  return m === 'classico' ? 'classico' : 'tripo';
}
export function remember(model) {
  try { localStorage.setItem('joker.modello', model); } catch {}
}

export async function createJoker(opts = {}) {
  const model = opts.model || choice();
  if (model === 'classico') return classic(opts);
  try {
    const companion=model==='luna';
    const asset=new URL(companion?'../assets/luna.glb?v=13':model==='v3'?'../assets/joker-v3.glb':'../assets/joker.glb?v=11',import.meta.url);
    const go=!companion&&document.querySelector('#go:disabled');
    const {scene:group, animations}=await new GLTFLoader().loadAsync(asset.href,e=>{
      if(!go||!e.total)return;
      const label=go.querySelector('span')||go;
      const percent=Math.min(100,Math.floor(100*e.loaded/e.total));
      label.textContent=percent===100?'Preparo il gioco…':'Carico Joker · '+percent+'%';
    });
    const mouth = group.getObjectByName('Presa'), head = group.getObjectByName('Testa');
    const mixer = new T.AnimationMixer(group);
    const actions = Object.fromEntries(animations.map(clip => [clip.name, mixer.clipAction(clip)]));
    if (!mouth || !head || !['Fermo','Passo','Corsa','Fiuto',...(companion?['Invito','Salta']:model==='v3'?[]:['Pipì','Cacca','Salta','Abbaia'])].every(k => actions[k])) throw Error('Rig incompleto');
    group.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.name !== 'Ciuffi';
      o.frustumCulled = false;
      if (opts.detail < .75 && o.name === 'Ciuffi') o.visible = false;
    });
    const ears = [];
    if(model!=='classico'){
      const skin=group.getObjectByName('Mantello').skeleton;
      for(const sign of [-1,1]){
        const bone=group.getObjectByName(sign>0?'OrecchioD':'OrecchioS');
        const axis=new T.Vector3(-1,0,-.32*sign).transformDirection(skin.boneInverses[skin.bones.indexOf(bone)]);
        ears.push({bone,axis,sign,base:bone.quaternion.clone()});
      }
    }
    const rot=new T.Quaternion();
    const neckPose=head.quaternion.clone();
    const crown=group.getObjectByName('Mantello').skeleton;
    const turn=new T.Vector3(1,0,0).transformDirection(crown.boneInverses[crown.bones.indexOf(head)]);
    const gazeAxis=new T.Vector3(0,1,0).transformDirection(crown.boneInverses[crown.bones.indexOf(head)]);
    let yaw=0,nod=0,earSwing=0;
    const tail=group.getObjectByName('Coda');
    const tailPose=tail?.quaternion.clone();
    const wagAxis=tail&&new T.Vector3(0,0,1).transformDirection(crown.boneInverses[crown.bones.indexOf(tail)]);
    let wag=0,clock=0;
    const jaw=group.getObjectByName('Mandibola'),tongue=group.getObjectByName('Lingua');
    // La presa esclude la lingua e tiene la mandibola aperta sulla pallina.
    const jawPose=jaw?.quaternion.clone();
    const jawAxis=jaw && new T.Vector3(1,0,0).transformDirection(crown.boneInverses[crown.bones.indexOf(jaw)]);
    let current, still=0, grip=0;
    function update(dt, state={}) {
      const speed=state.speed || 0;
      still=(speed<.16 && !state.calm && !state.carry && !state.clip) ? (still+dt)%17 : 0;
      const idle=state.interest?'Fermo':actions.Sguardo && still>11.65 && still<16.45 ? 'Sguardo' : actions.Curioso && still>5.5 && still<11.2 ? 'Curioso' : actions.Respiro && state.pant && !state.carry ? 'Respiro' : 'Fermo';
      const gait=state.galloping??(speed>=2.8);
      const name=state.clip || (state.calm ? 'Fiuto' : speed < .16 ? idle : gait ? 'Corsa' : 'Passo');
      const action=actions[name] || actions.Fermo;
      if(state.firstFrame){mixer.stopAllAction();current=null}
      if (action !== current) {
        if (dt===0) mixer.stopAllAction();
        action.reset().play();
        if (current && dt>0) { current.fadeOut(.16); action.fadeIn(.16); }
        current=action;
      }
      action.timeScale=state.clip ? 1 : name==='Corsa' ? Math.min(1.95,.9+.14*speed) : name==='Passo' ? Math.min(1.47,.40+.54*speed) : 1;
      for(const e of ears)e.bone.quaternion.copy(e.base);
      head.quaternion.copy(neckPose);
      if(tail)tail.quaternion.copy(tailPose);
      if(tongue)tongue.scale.setScalar(1);
      if(jaw)jaw.quaternion.copy(jawPose);
      if(state.clip && state.clipTime!=null){
        action.time=state.clipTime;
        action.timeScale=0;
      }
      if(state.phase!=null&&!state.clip&&(name==='Passo'||name==='Corsa')){
        action.time=state.phase*action.getClip().duration;
        action.timeScale=0;
      }
      mixer.update(dt);
      neckPose.copy(head.quaternion);
      if(jaw && tongue){
        jawPose.copy(jaw.quaternion);
        grip=T.MathUtils.damp(grip,state.carry?1:0,26,dt);
        if(grip>.001){
          jaw.quaternion.slerp(rot.setFromAxisAngle(jawAxis,.54),grip);
          tongue.scale.multiplyScalar(1-.97*grip);
        }
      }
      // L'interesse per un animale vicino si somma alla posa del collo.
      // Ripristiniamo la posa dell'animazione prima di ogni aggiornamento.
      yaw=dt?T.MathUtils.damp(yaw,state.interest?.yaw||0,5.6,dt):0;
      nod=dt?T.MathUtils.damp(nod,state.interest?.nod||0,5.6,dt):0;
      if(Math.abs(yaw)+Math.abs(nod)>.001){
        head.quaternion.multiply(rot.setFromAxisAngle(gazeAxis,yaw));
        head.quaternion.multiply(rot.setFromAxisAngle(turn,nod));
      }
      if(state.lift)head.quaternion.multiply(rot.setFromAxisAngle(turn, -state.lift));
      // Il rimbalzo segue il contatto delle zampe. In curva le due orecchie
      // reagiscono in modo diverso e tornano gradualmente a riposo.
      const moving=!state.clip&&state.phase!=null?Math.min(1,speed/1.6):0;
      const beat=(state.phase||0)*Math.PI*(gait?2:4);
      earSwing=dt?T.MathUtils.damp(earSwing,moving*(state.turn||0),9,dt):0;
      clock+=dt;
      wag=dt?T.MathUtils.damp(wag,state.happy&&!state.clip?1:0,7,dt):0;
      if(tail){
        tailPose.copy(tail.quaternion);
        tail.quaternion.multiply(rot.setFromAxisAngle(wagAxis,.37*wag*Math.sin(clock*(companion?17:14))));
      }
      for(const e of ears){
        e.base.copy(e.bone.quaternion);
        const bounce=(gait?.23:.12)*moving*Math.sin(beat-.8+e.sign*.21);
        const swing=bounce+e.sign*(.2*earSwing+.12*yaw);
        if(swing)e.bone.quaternion.multiply(rot.setFromAxisAngle(e.axis,swing));
        if(state.relax)e.bone.quaternion.multiply(rot.setFromAxisAngle(e.axis,Math.max(0,(state.earAngle || 1.04)-(name==='Respiro'?.65:name==='Curioso'?.55:0))));
      }
    }
    update(0);
    return {group, mouth, head, update, tripo:true,model,
      invite:actions.Invito?.getClip(),
      addClip(clip){actions[clip.name]=mixer.clipAction(clip)}
    };
  } catch (e) {
    if(model==='luna')return null;
    console.warn('Joker Tripo non disponibile, uso il classico',e);
    return classic(opts);
  }
}
