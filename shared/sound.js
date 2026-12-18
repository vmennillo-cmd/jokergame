import {volume} from './settings.js?v=15';
let ctx,bus,noise;
const voices=new Set();
export function unlock(){
  if(!volume())return;
  try{
    if(!ctx){
      ctx=new AudioContext();
      bus=ctx.createGain();bus.gain.value=volume();bus.connect(ctx.destination);
      noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
      const a=noise.getChannelData(0);
      for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1;
    }
    if(recording)decodeBark();
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch{}
}
addEventListener('preferences',()=>{if(bus)bus.gain.setTargetAtTime(volume(),ctx.currentTime,.01)});
export function silence(){for(const source of voices)if(source.buffer!==null)source.stop();voices.clear()}
function play(source,start,duration){
  voices.add(source);source.onended=()=>voices.delete(source);
  source.start(start);source.stop(start+duration);
}
function envelope(start,duration,peak){
  const gain=ctx.createGain(),v=gain.gain;
  v.setValueAtTime(0,start);
  v.linearRampToValueAtTime(peak,start+.012);
  v.exponentialRampToValueAtTime(.0001,start+duration);
  gain.connect(bus);
  return gain;
}
export function chime(){
  unlock();
  if(!bus||!volume())return;
  const t=ctx.currentTime,osc=ctx.createOscillator();
  osc.frequency.setValueAtTime(490,t);osc.frequency.exponentialRampToValueAtTime(790,t+.07);
  osc.connect(envelope(t,.18,.13));play(osc,t,.18);
}
export function landing(){
  if(!bus||!volume())return;
  for(const dt of [0,.063]){
    const t=ctx.currentTime+dt,n=ctx.createBufferSource(),f=ctx.createBiquadFilter();
    n.buffer=noise;f.frequency.value=dt?560:340;
    n.connect(f).connect(envelope(t,.22,.46));play(n,t,.22);
  }
}
// Registrazione di Joker, con i due attacchi sincronizzati alla mandibola.
let recording;
export function prepareBark(){
  recording??=fetch(new URL('../assets/audio/joker.wav',import.meta.url))
    .then(r=>r.arrayBuffer()).catch(()=>null);
}
let decoded;
function decodeBark(){
  decoded??=recording.then(data=>data&&ctx.decodeAudioData(data)).catch(()=>null);
}
export function bark(second){
  if(!bus||!volume())return;
  prepareBark();
  decodeBark();
  const source=ctx.createBufferSource();
  voices.add(source);
  decoded.then(buffer=>{
    if(!buffer||!voices.has(source)){voices.delete(source);return}
    source.buffer=buffer;
    const gain=ctx.createGain(),t=ctx.currentTime;
    gain.gain.setValueAtTime(.77,t);
    if(!second)gain.gain.setTargetAtTime(0,t+.26,.035);
    source.connect(gain).connect(bus);
    source.onended=()=>voices.delete(source);
    source.start(t,second?.4:0,second?.525:.39);
  });
}

// Appoggio dei cuscinetti, fruscio e risonanza del tavolato. La coppia
// diagonale ha un unico attacco, per non sommare suoni identici.
export function footfall(surface,force,side){
  if(!bus||!volume()||ctx.state!=='running')return;
  const t=ctx.currentTime,variation=.87+Math.random()*.24;
  const stereo=ctx.createStereoPanner();
  stereo.pan.value=.11*side;stereo.connect(bus);
  function voice(hz,duration,gain,tonal=false,delay=0){
    const start=t+delay;
    const source=tonal?ctx.createOscillator():ctx.createBufferSource();
    const env=ctx.createGain(),v=env.gain;
    v.setValueAtTime(0,start);
    v.linearRampToValueAtTime(gain*force*variation,start+.006);
    v.exponentialRampToValueAtTime(.00005,start+duration);
    if(tonal){
      source.frequency.setValueAtTime(hz*variation,start);
      source.frequency.exponentialRampToValueAtTime(hz*.76,start+duration);
      source.connect(env);
    }else{
      source.buffer=noise;source.playbackRate.value=variation;
      const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=hz*variation;
      f.Q.value=.85;source.connect(f).connect(env);
    }
    env.connect(stereo);play(source,start,duration);
  }
  if(surface==='water'){
    voice(275,.18,.22);voice(1900,.24,.14,false,.021);voice(4600,.13,.08,false,.046);
  }else if(surface==='wood'){
    voice(224,.11,.08,true);voice(495,.071,.032,true,.013);voice(1440,.058,.095);
  }else if(surface==='grass'){
    voice(440,.1,.11);voice(4100,.18,.066,false,.014);
  }else{
    voice(surface==='shore'?310:520,.12,.19);
    voice(surface==='shore'?920:2400,.13,.09,false,.013);
    if(surface==='trail')voice(3700,.048,.045,false,.034);
  }
}

// Fiuto breve in inspirazione e ansimo più lungo in espirazione.
export function breath(sniff,effort=1){
  if(!bus||!volume()||ctx.state!=='running')return;
  const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),amp=ctx.createGain();
  const t=ctx.currentTime,d=(sniff?.135:.235)*(.92+Math.random()*.16);
  n.buffer=noise;n.playbackRate.value=.83+.27*Math.random();
  f.type='bandpass';f.Q.value=sniff?1.4:.82;
  f.frequency.setValueAtTime(sniff?1200:930,t);
  f.frequency.exponentialRampToValueAtTime(sniff?2900:370,t+d);
  const peak=sniff?.073:.109*effort;
  amp.gain.setValueCurveAtTime([0,.44*peak,peak,.82*peak,.48*peak,.2*peak,0],t,d);
  n.connect(f).connect(amp).connect(bus);play(n,t,d);
}

// Due brevi fischi con una piccola flessione finale.
export function whistle(){
  unlock();
  if(!bus||!volume())return;
  for(const offset of [0,.205]){
    const t=ctx.currentTime+offset,osc=ctx.createOscillator();
    osc.frequency.setValueAtTime(1160,t);
    osc.frequency.linearRampToValueAtTime(1570,t+.061);
    osc.frequency.linearRampToValueAtTime(offset?1000:1450,t+.16);
    osc.connect(envelope(t,.19,.085));play(osc,t,.19);
  }
}
