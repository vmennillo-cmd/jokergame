// Esegui con Node 22.7+ tramite node --test tests/luna.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {companion} from '../games/passeggiata/companion.js';
import {floorY,shore} from '../games/passeggiata/terrain.js';

function setup(){
  let animation;
  const joker={x:0,z:7.3,speed:0,heading:Math.PI,yaw:0,clip:null};
  const luna={group:{},update(dt,motion){animation=motion.clip}};
  const friend=companion(luna,[],()=>{},()=>({}));
  friend.reset();
  friend.toggle(joker);
  function step(count,dt=1/60){
    let result;
    for(let i=0;i<count;i++)result=friend.update(dt,joker);
    return {answer:result?.clip,animation,...friend.status()};
  }
  return {joker,friend,step};
}

test('I cani si inchinano a turno, poi il giocatore può interrompere il saluto',()=>{
  const {joker,friend,step}=setup();
  let first,second;
  for(let i=0;i<150;i++){
    const s=step(1);
    if(s.animation==='Invito')first??=i;
    if(s.answer)second??=i;
  }
  assert.ok(first>0&&second>first);
  joker.clip='Salta';
  const jump=step(40);
  assert.equal(jump.animation,'Salta');
  assert.equal(jump.answer,false);
  step(60);
  joker.clip='Abbaia';
  assert.equal(step(42).animation,'Invito');
  assert.equal(friend.toggle(joker),false);
  assert.equal(step(1).animation,null);
  friend.reset();
  assert.equal(friend.status().active,false);
});

for(const dt of [1/60,.12]){
  test('Luna aspetta a riva e riparte con Joker, passo '+dt,()=>{
    const {joker,step}=setup();
    step(Math.ceil(4/dt),dt);
    for(const dir of [-1,1]){
      joker.heading=dir<0?Math.PI:0;
      joker.speed=1.49;
      for(let i=0;i<Math.floor(18.9/(joker.speed*dt));i++){
        joker.z+=dir*dt*joker.speed;
        const s=step(1,dt);
        assert.ok(s.z>.37&&shore(s.x,s.z)>.55&&floorY(s.x,s.z)>0);
      }
      joker.speed=0;
      const s=step(Math.ceil(4/dt),dt);
      assert.equal(s.waiting,dir<0);
      if(dir>0)assert.ok(Math.hypot(s.x-joker.x,s.z-joker.z)<1.5);
    }
  });
}
