import test from 'node:test';
import assert from 'node:assert/strict';
import {stick,controller,pad} from '../shared/gamepad.js';

test('Zona morta e diagonali',()=>{
  assert.deepEqual(stick(.1,.1),[0,0]);
  assert.ok(Math.abs(Math.hypot(...stick(1,1))-1)<1e-6);
  assert.deepEqual(stick(0,-1),[0,1]);
});

test('Pressione singola, rilascio, disconnessione',t=>{
  const device={index:0,connected:true,mapping:'standard',axes:[0,-1],buttons:[{pressed:false}]};
  const globals={navigator:{getGamepads:()=>[device]},document:{querySelector:()=>null},addEventListener:()=>{}};
  for(const [key,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key]);
  }
  let actions=0,pauses=0;
  const poll=controller({active:()=>true,pause:()=>pauses++,action:hit=>{if(hit(0))actions++}});
  poll();assert.equal(pad.y,1);
  device.buttons[0].pressed=true;
  poll();poll();assert.equal(actions,1);
  device.buttons[0].pressed=false;poll();
  device.buttons[0].pressed=true;poll();assert.equal(actions,2);
  device.connected=false;poll();poll();
  assert.equal(pad.y,0);assert.equal(pauses,1);
});
