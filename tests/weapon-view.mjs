import test from 'node:test';
import assert from 'node:assert/strict';
import {createWeaponView,tintArmor} from '../src/weapon-view.js';

const suit=['#119aab','#6ffdfc','#154169','#48ffee'];
test('only armor paint, highlights and shadows follow the suit',()=>{
 const pixels=new Uint8ClampedArray([0,255,1,255,0,255,2,255,0,255,3,255,0,255,0,255,10,255,1,255,0,0,0,0]);
 tintArmor(pixels,suit);
 assert.deepEqual([...pixels],[17,154,171,255,111,253,252,255,21,65,105,255,0,255,0,255,10,255,1,255,0,0,0,0]);
});

test('each gun has an independent firing cycle and a cached suit-colored strip',t=>{
 const old=globalThis.Image;
 t.after(()=>{if(old)globalThis.Image=old;else delete globalThis.Image});
 globalThis.Image=class {naturalWidth=2688;complete=true};
 let reads=0,slot,frame,facing;
 const strip={
  clearRect(){},putImageData(){},
  drawImage(_,x,y){slot=y/320},
  getImageData(){reads++;return {data:new Uint8ClampedArray(4)}}
 };
 const draw=createWeaponView('fixture',()=>strip);
 const g={
  save(){},restore(){},translate(){},scale(x){facing=x},
  drawImage(_,x,y){frame=y/160*12+x/224}
 };
 const player={ammo:Array(6).fill(2)};
 const render=(burst,swap=0,colors=suit)=>{
  player.burst=burst;
  draw(g,player,colors,0,swap,0,160,1,()=>{});
  return frame;
 };
 for(const [index,gun] of [1,5,0,4,3,2].entries()){
  player.gun=gun;
  assert.equal(render(0),16);
  assert.equal(slot,index);
  assert.equal(render(gun===5?.06:.095),0);
  assert.ok(render(-.06)>0&&frame<16);
  assert.equal(render(-1),16);
  assert.equal(reads,index+1);
 }
 player.gun=5;
 render(.06);
 assert.equal(facing,1);
 player.ammo[5]--;
 render(.06);
 assert.equal(facing,-1);
 player.gun=0;
 assert.equal(render(.05,.2),16);
 assert.equal(render(-.1),16);
 assert.equal(render(.095),0);
 player.immune=2;
 assert.equal(render(0),16);
 const before=reads;
 render(0,0,['#e42b1b','#ff9763','#891322']);
 assert.equal(reads,before+1);
});
