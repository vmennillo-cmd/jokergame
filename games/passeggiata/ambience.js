import {volume} from '../../shared/settings.js?v=12';
// Paesaggio sonoro locale. Il contesto nasce solo dal pulsante dell'audio.
export function createAmbience() {
  let ctx, master, wind, shore, swell, spray, enabled=false, paused=false, suspendTimer;
  let nextCall=0;
  let untilWave=0, untilSong=2, untilGust=0, lastDistance=-1;
  const range=(a,b)=>a+(b-a)*Math.random();

  function init() {
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    master=ctx.createGain();
    master.gain.value=0;
    master.connect(ctx.destination);
    shore=ctx.createGain();
    shore.gain.value=0;
    shore.connect(master);

    // Un'unica riserva di rumore. Ogni strato ne legge una sezione diversa.
    const noise=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=range(-1,1);
    function layer(type,hz,level,pan,output) {
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
      const gain=ctx.createGain(),panner=ctx.createStereoPanner();
      source.buffer=noise;
      source.loop=true;
      source.playbackRate.value=range(.9,1.1);
      filter.type=type;
      filter.frequency.value=hz;
      filter.Q.value=.72;
      gain.gain.value=level;
      panner.pan.value=pan;
      source.connect(filter).connect(gain).connect(panner).connect(output);
      source.start(0,range(0,5));
      return gain.gain;
    }
    wind=layer('lowpass',400,.19,-.25,master);
    layer('bandpass',900,.031,.45,master);
    layer('lowpass',680,.12,.08,shore);
    swell=layer('bandpass',1500,.013,-.27,shore);
    spray=layer('bandpass',3400,.002,.32,shore);
  }

  // Fischi brevi, legati e leggermente irregolari, come il canto del merlo.
  function song(now) {
    const pan=range(-.88,.88),base=range(1430,2000),volume=range(.009,.021);
    const phrase=Math.random()<.6
      ? [[1,1.28,1.15,.18],[1.35,1.24,.97,.15],[1.18,1.52,1.64,.11],[1.43,1.37,1.22,.13]]
      : [[1.63,1.34,1.17,.12],[1.1,1.28,1.52,.21]];
    let t=now+.018;
    for(const [a,b,c,length] of phrase) {
      const note=ctx.createOscillator(),gain=ctx.createGain(),panner=ctx.createStereoPanner();
      const dur=length*range(.85,1.23);
      panner.pan.value=pan;
      note.frequency.setValueAtTime(base*a,t);
      note.frequency.exponentialRampToValueAtTime(base*b,t+.58*dur);
      note.frequency.exponentialRampToValueAtTime(base*c,t+dur);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(volume*range(.55,1),t+dur*.23);
      gain.gain.exponentialRampToValueAtTime(.0001,t+dur);
      note.connect(gain).connect(panner).connect(master);
      note.start(t);
      note.stop(t+dur);
      t+=dur+range(.025,.11);
    }
  }

  function call(now,distance,pan){
    // Breve richiamo nasale della femmina vicino al pontile.
    const n=ctx.createOscillator(),f=ctx.createBiquadFilter();
    const amp=ctx.createGain(),p=ctx.createStereoPanner();
    p.pan.value=pan;n.type='sawtooth';
    f.type='bandpass';f.Q.value=2.8;
    f.frequency.setValueAtTime(1310,now);
    f.frequency.exponentialRampToValueAtTime(758,now+.21);
    n.frequency.setValueCurveAtTime([260,350,312,258,233,196],now,.22);
    const v=.12/(1+distance*.22);
    amp.gain.setValueCurveAtTime([0,v,v*.95,v*.77,v*.51,0],now,.22);
    n.connect(f).connect(amp).connect(p).connect(master);
    n.start(now);n.stop(now+.23);
  }

  function sync() {
    if(!ctx)return;
    clearTimeout(suspendTimer);
    const live=enabled&&!paused;
    master.gain.setTargetAtTime(live ? volume()*.82 : 0,ctx.currentTime,live ? .17 : .018);
    if(live)return ctx.resume();
    // Il breve rilascio evita uno scatto. Poi l'audio non usa più la CPU.
    suspendTimer=setTimeout(()=>ctx.suspend().catch(()=>{}),130);
  }

  return {
    async set(value) {
      if(!value&&!ctx)return false;
      try {
        if(!ctx)init();
        enabled=value;
        await sync();
      } catch {
        enabled=false;
        sync();
      }
      return enabled;
    },
    pause(value) {
      paused=value;
      sync()?.catch(()=>{});
    },
    update(dt,distance,state) {
      if(!enabled||paused)return;
      const now=ctx.currentTime;
      const d=Math.max(0,distance);
      const near=Math.hypot(state.x,state.z+15);
      nextCall=Math.max(0,nextCall-dt);
      if(near<8&&nextCall===0){
        const pan=Math.sin(Math.atan2(-state.x,state.z+15)-state.yaw)*.65;
        call(now,near,pan);
        if(state.clip==='Abbaia'||Math.random()<.42)call(now+.31,near+1,pan);
        nextCall=range(8,18);
      }
      if(Math.abs(lastDistance-d)>.12) {
        shore.gain.setTargetAtTime(1/(1+.08*d*d),now,.28);
        lastDistance=d;
      }
      if((untilGust-=dt)<=0) {
        wind.setTargetAtTime(range(.10,.28),now,range(.9,2.1));
        untilGust=range(1.7,4.2);
      }
      if((untilWave-=dt)<=0) {
        const crest=now+range(.26,.64);
        swell.setValueAtTime(.013,now);
        swell.linearRampToValueAtTime(range(.058,.096),crest);
        swell.exponentialRampToValueAtTime(.013,crest+.95);
        spray.setValueAtTime(.002,crest-.17);
        spray.linearRampToValueAtTime(range(.013,.029),crest+.08);
        spray.exponentialRampToValueAtTime(.002,crest+.58);
        untilWave=range(1.7,3.8);
      }
      if((untilSong-=dt)<=0) {
        song(now);
        untilSong=range(5,15);
      }
    }
  };
}
