import {controller} from './gamepad.js';
import {settings,prefs,volume} from './settings.js?v=15';
import {chime} from './sound.js?v=15';
// Un solo ciclo per animazione e logica. Durante la pausa non scorre il tempo
// di gioco, nemmeno se la pagina resta in background a lungo.
export function runGame({step, controls, active, restart, title, onPause, action}) {
  const button=document.createElement('button');
  button.id='pauseGame';
  button.hidden=true;
  button.type='button';
  button.title='Pausa (P o Esc)';
  button.setAttribute('aria-label','Pausa');
  button.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>';
  const dialog=document.createElement('dialog');
  dialog.className='breakMenu';
  dialog.setAttribute('aria-labelledby','pauseLabel');
  dialog.innerHTML=`<div class="gameName"></div><h2 id="pauseLabel">In pausa</h2>
    <button class="go" autofocus>Riprendi</button>
    <button class="menu">Ricomincia</button>
    <button class="menu" id="options">Impostazioni</button>
    <a class="menu" href="../../">Tutti i giochi</a>`;
  dialog.querySelector('.gameName').textContent=title;
  document.body.append(button,dialog);
  const music=new Audio();
  music.loop=true;
  music.preload='none';
  music.src=new URL('../assets/audio/passeggiata.mp3',import.meta.url).href;
  let requested=false;
  function soundtrack(){
    const enabled=active()&&!paused&&!document.hidden&&prefs.music&&volume()>0;
    music.volume=volume()*.19;
    if(!enabled){music.pause();requested=false}
    else if(!requested){requested=true;music.play().catch(()=>{})}
  }
  addEventListener('preferences',soundtrack);
  document.addEventListener('click',()=>{if(music.paused)requested=false;soundtrack()});
  document.addEventListener('pointerdown',()=>{if(music.paused)requested=false;soundtrack()});
  let last=performance.now(),paused=false;
  const sync=()=>button.hidden=paused || !active();
  function pause(){
    if(!active()||paused)return;
    paused=true;soundtrack();controls.clear();sync();onPause?.(true);
    dialog.showModal();
  }
  function resume(again=false){
    if(!paused)return;
    dialog.close();controls.clear();
    if(again) restart();
    last=performance.now();paused=false;sync();onPause?.(false);
    document.querySelector('#c').focus({preventScroll:true});
  }
  document.querySelector('#c').tabIndex=-1;
  button.onclick=pause;
  dialog.querySelector('#options').onclick=settings;
  document.addEventListener('click',e=>{
    if(e.target.closest('.go,.menu,#pauseGame,#go,#options'))chime();
  });
  dialog.querySelector('.go').onclick=()=>resume();
  dialog.querySelector('button.menu').onclick=()=>resume(true);
  dialog.addEventListener('cancel',e=>{ e.preventDefault();resume() });
  addEventListener('keydown',e=>{
    if(document.querySelector('#settings[open]')){e.stopImmediatePropagation();return}
    if((e.code==='KeyP'||e.key==='Escape')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&active()){
      e.stopImmediatePropagation();e.preventDefault();
      if(!e.repeat)paused?resume():pause();
    }else if(paused)e.stopImmediatePropagation();
  },true);
  addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  addEventListener('pagehide',pause);
  const poll=controller({active,pause,resume,action(hit){if(hit(10))controls.center?.();action?.(hit)}});
  function frame(now){
    poll();
    const elapsed=Math.max(0,(now-last)/1000);
    last=now;
    if(!paused&&!document.hidden)step(Math.min(.05,elapsed),true,elapsed,now);
    if(requested!==(!paused&&active()&&prefs.music&&volume()>0&&!document.hidden))soundtrack();
    sync();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {get paused(){return paused}};
}
