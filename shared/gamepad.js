// Mapping standard W3C. La zona morta radiale conserva la direzione diagonale.
export function stick(x=0,y=0){
  const r=Math.hypot(x,y);
  if(r<=.15)return [0,0];
  const scale=Math.min(1,(r-.15)/.85)/r;
  return [x*scale,-y*scale];
}
export const pad={x:0,y:0,rx:0,ry:0,fast:false};
function clear(){Object.assign(pad,{x:0,y:0,rx:0,ry:0,fast:false})}

function menu(dialog,pressed){
  if(![0,12,13,14,15].some(pressed))return;
  const root=dialog||document;
  const items=[...root.querySelectorAll(dialog?'button,input,select,a[href]':
    '.game,#gear,#audio,#go,#again,.acts a,#city,#intro a')].filter(el=>!el.disabled&&el.getClientRects().length);
  if(!items.length)return;
  const focus=document.activeElement;
  let index=items.indexOf(focus);
  if(index<0)index=Math.max(0,items.findIndex(el=>el.matches('.game,#go,#again')));
  const horizontal=Number(pressed(15))-Number(pressed(14));
  const vertical=Number(pressed(13))-Number(pressed(12));
  if(horizontal&&(focus.type==='range'||focus.tagName==='SELECT')){
    if(focus.type==='range')focus.stepUp(horizontal);
    else focus.selectedIndex=Math.max(0,Math.min(focus.length-1,focus.selectedIndex+horizontal));
    focus.dispatchEvent(new Event('input',{bubbles:true}));
    return;
  }
  const i=(index+(vertical||horizontal)+items.length)%items.length;
  if(vertical||horizontal||pressed(0))items[i].focus();
  if(pressed(0)&&items[i].tagName!=='SELECT')items[i].click();
}

export function controller({active=()=>false,pause,resume,action}={}){
  let index,previous=[],blocked=false;
  function lost(){
    index=undefined;previous=[];clear();
    if(active())pause();
  }
  addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===index)lost()});
  addEventListener('blur',()=>{clear();blocked=true});
  return function poll(){
    if(!navigator.getGamepads||document.hidden)return;
    let devices;
    try{devices=navigator.getGamepads()}catch{clear();return}
    const device=index==null?Array.from(devices).find(d=>d?.mapping==='standard'):devices[index];
    if(!device?.connected){
      if(index!=null)lost();
      return;
    }
    const buttons=device.buttons.map(b=>b.pressed||b.value>.5);
    const pressed=i=>!!buttons[i]&&!previous[i];
    try{
      clear();
      if(index==null){
        index=device.index;
        // Una conferma tenuta premuta nella pagina precedente non avvia il gioco.
        if(buttons.some(Boolean))return;
      }
      if(blocked){blocked=buttons.some(Boolean);return}
      const dialog=document.querySelector('#settings[open]')||document.querySelector('dialog[open]');
      if(dialog?.id==='settings'&&!dialog.querySelector('.padHelp')){
        const help=document.createElement('fieldset');
        help.className='padHelp';
        help.innerHTML='<legend>Controller</legend>Levetta sinistra per muoverti. Start per la pausa. Nei menu usa le frecce, A / ✕ per confermare e B / ○ per tornare indietro.<p>Al lago usa la levetta destra per guardarti intorno, RT per correre e LT per fiutare. X / □ salta, B / ○ abbaia, Y / △ chiama Luna. Frecce ← e → per i bisogni. Select apre la mappa.</p>Negli altri giochi premi A / ✕ per l’azione principale.';
        dialog.querySelector('footer').before(help);
      }
      if(dialog){
        if(pressed(1)||pressed(9)){
          if(dialog.classList.contains('breakMenu'))resume();
          else dialog.close();
        }else menu(dialog,pressed);
        return;
      }
      if(!active()){menu(null,pressed);return}
      if(pressed(9)){pause();return}
      [pad.x,pad.y]=stick(...device.axes);
      [pad.rx,pad.ry]=stick(device.axes[2],device.axes[3]);
      pad.fast=!!buttons[7];
      action?.(pressed);
    }finally{previous=buttons}
  };
}
