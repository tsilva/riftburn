import test from 'node:test';
import assert from 'node:assert/strict';
import {createWeaponView,tintArmor,firingFrame} from '../src/weapon-view.js';

import {model,modelAspect} from '../src/models.js';
import {sideWeapon,pickupFrames,pumpTravel} from '../src/armory.js';

const suit=['#119aab','#6ffdfc','#154169','#48ffee'];
test('only armor paint, highlights and shadows follow the suit',()=>{
 const pixels=new Uint8ClampedArray([0,255,1,255,0,255,2,255,0,255,3,255,0,255,0,255,10,255,1,255,0,0,0,0]);
 tintArmor(pixels,suit);
 assert.deepEqual([...pixels],[17,154,171,255,111,253,252,255,21,65,105,255,0,255,0,255,10,255,1,255,0,0,0,0]);
});

test('each gun has an independent firing cycle and a cached suit-colored strip',()=>{
 let reads=0,slot,frame,facing;
 const strip={
  clearRect(){},putImageData(){},
  drawImage(_,x,y){slot=y/320},
  getImageData(){reads++;return {data:new Uint8ClampedArray(4)}}
 };
 const draw=createWeaponView({naturalWidth:2688,complete:true},()=>strip);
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

test('shot timing follows the arena countdown through the pump stroke',()=>{
 assert.equal(firingFrame(5,.06),0);
 assert.equal(firingFrame(0,.095),0);
 assert.equal(pumpTravel(firingFrame(0,.095-.3)),10);
 assert.equal(pumpTravel(firingFrame(0,.095-.45)),0);
 assert.equal(firingFrame(0,.095-.55),-1);
 assert.equal(pumpTravel(-1),0)
});

test('pickups and projected players use the same weapon art and alternate the Reapers',t=>{
 const old=globalThis.document;
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
 // Record canvas composition without a DOM or a native graphics dependency.
 function surface(){
  const canvas={layers:[],positions:[],getContext:()=>context};
  const context=new Proxy({
   canvas,translate(x){this.x=x},
   drawImage(image){canvas.layers.push(image);canvas.positions.push(this.x)},
   getImageData(){return {data:new Uint8ClampedArray([10,20,30,255,1,2,3,0,10,20,30,255])}},
   putImageData({data}){canvas.pixels=[...data]}
  },{get:(target,key)=>target[key]??(()=>{})});
  return context
 }
 globalThis.document={createElement:()=>surface().canvas};
 const walk=(step,air=false)=>model(2,0,step,air,-1,suit);
 assert.equal(walk(0).width/walk(0).height,modelAspect);
 assert.equal(walk(0),walk(2));
 assert.equal(new Set([walk(0),walk(1),walk(3),walk(0,true)]).size,4);
 // Transparent pixels still advance the original seeded wear pattern.
 assert.deepEqual(walk(0).pixels,[7,17,27,255,1,2,3,0,15,25,35,255]);
 assert.deepEqual(walk(1).pixels,walk(0).pixels);
 assert.notDeepEqual(model(1,0,0,false,-1,suit).pixels,walk(0).pixels);
 for(const gun of [1,5,0,4,3,2]){
  const pose=frame=>model(2,-Math.PI/2,1,false,frame,suit,gun);
  const idle=sideWeapon(gun);
  assert.ok(pose(-1).layers.includes(idle));
  assert.ok(pose(1).layers.includes(sideWeapon(gun,1)));
  assert.equal(pose(1),pose(1));
  assert.notEqual(pose(1),pose(9));
  if(gun===1)continue;
  const frames=pickupFrames(gun,'#ff4863',surface);
  assert.equal(frames.length,8);
  frames.forEach((f,i)=>{
   const sources=f.layers.at(-1).layers;
   assert.equal(sources.length,gun===5?2:1);
   assert.ok(sources.every(src=>src===sideWeapon(gun,-1,i)))
  })
 }
 const left=model(2,0,1,false,1,suit,5,-1);
 const right=model(2,0,1,false,1,suit,5,1);
 // Recoil shifts depth order. Compare the projected attachment points.
 for(const pose of [left,right]){
  assert.equal(pose.layers.length,2);
  assert.ok(pose.layers.includes(sideWeapon(5)));
  assert.ok(pose.layers.includes(sideWeapon(5,1)))
 }
 const firingX=pose=>pose.positions[pose.layers.indexOf(sideWeapon(5,1))];
 assert.ok(firingX(left)<left.width/2);
 assert.ok(firingX(right)>right.width/2);

 // The same blade crosses the body in both views without reading the gun atlas.
 const blade=sideWeapon(6);
 const ready=model(2,0,1,false,-1,suit,6),cut=model(2,0,1,false,4,suit,6);
 assert.deepEqual(ready.layers,[blade]);assert.deepEqual(cut.layers,[blade]);
 assert.ok(ready.positions[0]>cut.positions[0]);
 const draw=createWeaponView({naturalWidth:2688,complete:true},()=>assert.fail('Fang should skip the atlas'));
 const render=burst=>{
  const g=surface();
  draw(g,{gun:6,burst},suit,0,0,0,160,1,()=>{});
  assert.deepEqual(g.canvas.layers,[blade]);return g.canvas.positions[0]
 };
 assert.ok(render(-1)>render(.095-.12));
 assert.equal(render(-1),render(-.4));
});
