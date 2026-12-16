import {controller} from './gamepad.js';
const poll=controller();
function padFrame(){poll();requestAnimationFrame(padFrame)}
requestAnimationFrame(padFrame);
import {MEDAL,getBest,medalFor} from './medals.js';
import {settings,change,prefs,volume} from './settings.js?v=12';
import {chime} from './sound.js?v=12';

const games=[
  ['passeggiata','Passeggiata','Esplora il Lago delle Ginestre','∞','#d5eddf'],
  ['riporto','Riporto','Riporta la pallina alla coperta','1:30','#fff0ad'],
  ['raccolta','Raccolta','Trova i 12 ossi sulla pista','5:00','#ffebc6'],
  ['corsa','Corsa','Schiva gli ostacoli e passa le 5 porte','5:00','#ffddd0'],
  ['odori','Caccia agli odori','Segui le tracce e trova 5 oggetti','5:00','#e1e6fe'],
];
const icons={
  riporto:`<ellipse cx="34" cy="51" rx="22" ry="4" fill="#844e1928"/><g transform="rotate(32 31 30)"><circle cx="31" cy="30" r="21.5" fill="#a2bc28"/><circle cx="29" cy="28" r="19.5" fill="#cfe039"/><path d="M17 14q20 16 0 32m28-32Q25 30 45 46" fill="none" stroke="#fffde1" stroke-width="3"/><circle cx="31" cy="30" r="21.5" fill="none" stroke="#495e29" stroke-width="2"/><ellipse cx="28" cy="16" rx="6" ry="2" fill="#eaff86"/></g>`,
  passeggiata:`<path d="M6 48Q26 24 31 37 44 14 58 47L56 52H9z" fill="#91be64"/><path d="M31 51c18-12-20-4 3-17" stroke="#ffedba" stroke-width="6" fill="none"/><g stroke="#225040" stroke-width="2"><path d="M16 43V31m31 3V23"/><path d="M7 32Q8 16 16 10q8 6 9 22-7 6-18 0Z" fill="#55a47a"/><circle cx="47" cy="17" r="9" fill="#ff8750"/><path d="M47 25l-4-4h8Z" fill="#ff8750" stroke="none"/></g><circle cx="47" cy="17" r="3" fill="#fff"/>`,
  raccolta:`<ellipse cx="32" cy="50" rx="20" ry="3" fill="#8f55222d"/><g transform="rotate(-37 32 32)"><path d="M21 25C21 11 2 17 9 32 2 47 21 53 21 39h22c0 14 19 8 12-7 7-15-12-21-12-7Z" fill="#e1bf91" stroke="#67472d" stroke-width="2"/><path d="M21 26C20 15 4 17 11 32 6 43 18 46 20 34h24c2 12 14 9 9-2 7-15-9-17-10-6Z" fill="#fffdf0"/></g><path d="M12 9v9m-4-4h8m33 26v9m-4-4h8" stroke="#e79326" stroke-width="3" stroke-linecap="round"/>`,
  corsa:`<ellipse cx="34" cy="52" rx="23" ry="3.7" fill="#962e1624"/><g stroke="#6b3b2b" stroke-width="2" stroke-linejoin="round"><path d="M11 45h42v6H11z" fill="#de6235"/><path d="M27 11h10l12 34H15Z" fill="#ff7843"/></g><path d="M25 20h14l2.4 7H22.6Zm-4.1 12h22.2l2.5 7H18.4Z" fill="ivory"/><path d="M29 14 19 42" stroke="#ffffff67" stroke-width="3" stroke-linecap="round"/>`,
  odori:`<g stroke="#44476e" stroke-width="2"><path d="M9 42q0-16 12-18 12-3 23 0 11 2 11 18c0 12-13 12-23 6-10 6-23 6-23-6Z" fill="#d79b6b"/><path d="M18 29c0-9 28-9 28 0 0 7-9 13-14 13s-14-6-14-13Z" fill="#53404a"/></g><path d="M25 28q4-3 10-2" stroke="#ac979b" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M13 18Q8 14 13 9m15 6q-5-5 0-10m16 12q-5-4 0-8" stroke="#7b82c4" stroke-width="3" stroke-linecap="round" fill="none"/>`
};
function result(id,duration){
  const best=getBest(id);
  if(!best)return duration;
  const rank=['odori','corsa'].includes(id)?medalFor(id,best):-1;
  const badge=rank<0?'':'<i title="'+MEDAL[rank][0]+'" style="background:'+MEDAL[rank][1]+'"></i>';
  const text=id==='riporto'?String(best):Math.floor(best/60)+':'+String(Math.floor(best%60)).padStart(2,'0');
  return '<span>'+badge+text+'</span><small>Record</small>';
}
function menu(){
  document.getElementById('list').innerHTML=games.map(([id,name,desc,duration,color])=>
    `<li><a class="game" href="games/${id}/"><span class="ico" style="--tile:${color}"><svg viewBox="0 0 64 64" aria-hidden="true">${icons[id]}</svg></span>
    <span class="words"><span class="name">${name}</span><span class="desc">${desc}</span></span>
    <span class="meta">${result(id,duration)}</span><span class="play"><svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><path d="M4 1.8Q3 1 3 2.4v9.2q0 1.4 1 .6l7.2-4.3q1.6-.9 0-1.8z"/></svg></span></a></li>`
  ).join('');
}
menu();
addEventListener('pageshow',e=>{if(e.persisted)menu()});
const audio=document.querySelector('#audio');
const sync=()=>audio.setAttribute('aria-pressed',String(!!volume()));
sync();
addEventListener('preferences',sync);
audio.onclick=()=>{change({sound:!volume(),volume:prefs.volume||75});chime()};
document.querySelector('#gear').onclick=()=>{settings();chime()};
addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||!['ArrowUp','ArrowDown'].includes(e.key))return;
  const items=[...document.querySelectorAll('.game')],i=items.indexOf(document.activeElement);
  e.preventDefault();
  items[i<0?0:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
});
