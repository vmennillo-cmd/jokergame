const defaults={
  light:'dusk', sound:true, volume:75, music:true, nature:true, quality:'auto', sensitivity:100,
  camera:!matchMedia('(prefers-reduced-motion: reduce)').matches, hints:true
};
export const prefs={...defaults};
const key='joker.preferences.v1';
function read(){
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    for(const k in defaults)if(typeof saved?.[k]===typeof defaults[k])prefs[k]=saved[k];
  }catch{}
}
read();
export function change(values){
  Object.assign(prefs,values);
  try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}
  dispatchEvent(new Event('preferences'));
}
addEventListener('pageshow',e=>{if(e.persisted){read();dispatchEvent(new Event('preferences'))}});
export const volume=()=>prefs.sound?prefs.volume/100:0;
export const resolution=adaptive=>prefs.quality==='low'?.68:prefs.quality==='high'?1:adaptive;
let dialog;
export function settings(){
  if(!dialog){
    dialog=document.createElement('dialog');
    dialog.id='settings';
    dialog.setAttribute('aria-labelledby','settingsTitle');
    const toggle=(id,text)=>'<label>'+text+'<input name="'+id+'" type="checkbox"></label>';
    const range=(id,text,min,max)=>'<label>'+text+'<span><input name="'+id+'" type="range" min="'+min+'" max="'+max+'" step="5"><output></output></span></label>';
    dialog.innerHTML=`<form method="dialog">
      <header><h2 id="settingsTitle">Impostazioni</h2><button aria-label="Chiudi" autofocus>×</button></header>
      <fieldset><legend>Audio</legend>
        ${toggle('sound','Suoni di gioco')}${range('volume','Volume',0,100)}
        ${toggle('music','Musica di sottofondo')}
        ${toggle('nature','Suoni della natura al lago')}
      </fieldset>
      <fieldset><legend>Schermo e comandi</legend>
        <label>Grafica<select name="quality"><option value="auto">Automatica</option><option value="low">Fluida</option><option value="high">Dettagliata</option></select></label>
        <label>Luce al lago<select name="light"><option value="dawn">Mattino</option><option value="day">Giorno</option><option value="dusk">Tramonto</option></select></label>
        ${range('sensitivity','Sensibilità',50,175)}
        ${toggle('camera','Inquadra le soste al lago')}
        ${toggle('hints','Suggerimenti al lago')}
      </fieldset>
      <footer><button type="button" id="resetPrefs">Ripristina</button><button>Fatto</button></footer>
    </form>`;
    document.body.append(dialog);
    dialog.oninput=({target:t})=>{
      const value=t.type==='checkbox'?t.checked:t.type==='range'?t.valueAsNumber:t.value;
      change({[t.name]:value});
    };
    dialog.querySelector('#resetPrefs').onclick=()=>change(defaults);
    addEventListener('preferences',fill);
  }
  fill();
  dialog.showModal();
}
function fill(){
  for(const field of dialog.querySelectorAll('[name]')){
    const value=prefs[field.name];
    if(field.type==='checkbox')field.checked=value;
    else field.value=value;
    if(field.type==='range')field.nextElementSibling.value=value+'%';
  }
}
