import {volume} from './settings.js';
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
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch{}
}
addEventListener('preferences',()=>{if(bus)bus.gain.setTargetAtTime(volume(),ctx.currentTime,.01)});
export function silence(){for(const source of voices)source.stop();voices.clear()}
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
// Due richiami sintetici con attacco rumoroso e risonanze della bocca.
export function bark(second){
  if(!bus||!volume())return;
  const t=ctx.currentTime,d=second?.33:.27;
  const throat=ctx.createOscillator(),breath=ctx.createBufferSource(),mix=ctx.createGain();
  throat.type='sawtooth';breath.buffer=noise;
  const pitch=second?300:352;
  throat.frequency.setValueCurveAtTime([145,pitch,pitch*.92,pitch*.69,165,129,90],t,d);
  throat.connect(mix);
  const air=ctx.createGain();air.gain.value=.32;
  breath.connect(air).connect(mix);
  for(const [hz,q,level] of [[635,2,.61],[1270,3,.44],[2480,4,.27],[3700,4,.16]]){
    const f=ctx.createBiquadFilter(),amp=ctx.createGain();
    f.type='bandpass';f.Q.value=q;
    f.frequency.setValueAtTime(hz,t);f.frequency.exponentialRampToValueAtTime(hz*.65,t+d);
    amp.gain.setValueCurveAtTime([0,level,level*.93,level*.6,level*.23,0],t,d);
    mix.connect(f).connect(amp).connect(bus);
  }
  play(throat,t,d);play(breath,t,d);
}
