import test from 'node:test';
import assert from 'node:assert/strict';
import {createWeaponView,tintArmor,firingFrame} from '../src/weapon-view.js';

import {model,modelAspect} from '../src/models.js';
import {equipArt,sideWeapon,pickupFrames,pumpTravel} from '../src/armory.js';

import {mapSprites,regions} from '../src/map-art.js';
import {weaponTiers} from '../src/combat-catalog.js';
import {readFileSync} from 'node:fs';

const slots=weaponTiers.map(t=>t.id);
function testMap(id){
 const surface=(width,height)=>({
  canvas:{width,height},drawImage(){},getImageData(){return {data:[]}},putImageData(){}
 });
 const art=mapSprites(id,{}, {},surface);
 equipArt(art,slots);
 return art
}

test('each map ships transparent sprites for all poses, gear and projectiles',()=>{
 for(const [id,name] of ['crucible','frost','cinder'].entries()){
  const {enemy}=testMap(id),mobs=[];
  for(let tier=1;tier<=5;tier++)for(const [anim,burst] of [[0,-1],[1,-1],[0,.095]]){
   for(let i=0;i<5;i++){
    const {x,y,width,height}=enemy({x:0,y:0,angle:-i*Math.PI/4,anim,burst,immune:0},{x:1,y:0},tier);
    mobs.push([x,y,width,height])
   }
  }
  assert.equal(new Set(mobs.map(String)).size,75);
  for(const [group,rects,count] of [['enemies',mobs,75],['weapons',regions[id].flat(),16]]){
   const data=readFileSync('src/'+name+'-'+group+'.webp');
   assert.equal(data.toString('ascii',8,16),'WEBPVP8X');
   assert(data[20]&16);
   const w=1+data.readUIntLE(24,3),h=1+data.readUIntLE(27,3);
   assert.equal(rects.length,count);
   for(const [x,y,width,height] of rects){
    assert(width>80&&height>80&&x>=0&&y>=0&&x+width<=w&&y+height<=h)
   }
  }
 }
});

test('enemy faces the target, shows its back to a pursuer and turns in eight sectors',()=>{
 for(const id of [0,1,2]){
  const {enemy}=testMap(id);
  const actor={x:5,y:2,angle:Math.PI,burst:-1,anim:0,immune:0};
  for(const [view,column] of [0,1,2,3,4,3,2,1].entries()){
   for(const offset of [-.39,0,.39]){
    const a=actor.angle+view*Math.PI/4+offset;
    const observer={x:5+Math.cos(a),y:2+Math.sin(a),angle:1.6};
    for(let tier=1;tier<=5;tier++){
     const pose=enemy(actor,observer,tier);
     assert.equal(pose.x,column*pose.width);
     assert.equal(pose.flip,view>4);
     if(column>=3||tier<5)assert(!pose.brow);
     const firing=enemy({...actor,burst:.07},observer,tier);
     assert.equal(firing.x,pose.x);assert.equal(firing.flip,pose.flip);
     assert.equal(firing.y,pose.y+pose.height*10);
     assert.equal(enemy({...actor,burst:.07},observer,tier,true),pose)
    }
   }
  }
  // Looking east, an enemy moving south crosses from left to right.
  const right=enemy({...actor,angle:Math.PI/2},{x:0,y:2},1);
  assert.equal(right.flip,false);assert.equal(right.x,2*right.width);
  assert.equal(enemy({...actor,angle:-Math.PI/2},{x:0,y:2},1).flip,true)
 }
});

const suit=['#119aab','#6ffdfc','#154169','#48ffee'];
test('wrist tint preserves transparent pixels, bright metal and saturated colors',()=>{
 const pixels=new Uint8ClampedArray([80,80,80,255,255,0,20,255,80,80,80,255,80,80,80,0]);
 tintArmor(pixels,suit,2,2);
 assert.deepEqual([...pixels.slice(0,8)],[80,80,80,255,255,0,20,255]);
 assert(pixels[8]<80&&pixels[9]>80&&pixels[10]>80);
 assert.deepEqual([...pixels.slice(12)],[80,80,80,0])
});

test('first-person weapon poses follow map, suit, hand, shot and recovery',()=>{
 let reads=0,source,flashes;
 const draw=createWeaponView((width,height)=>({
  canvas:{width,height},drawImage(image){source=image},putImageData(){},
  getImageData(){reads++;return {data:new Uint8ClampedArray(0)}}
 }));
 const g=new Proxy({},{get:()=>()=>{}});
 const player={ammo:Array(6).fill(2)};
 const render=(burst,swap=0,colors=suit)=>{
  player.burst=burst;flashes=0;
  return draw(g,player,colors,0,swap,0,160,1,()=>flashes++)
 };
 for(let id=0;id<3;id++){
  const art=testMap(id);
  for(const [tier,gun] of slots.entries()){
   const before=reads;
   player.gun=gun;
   const rest=render(-1);
   assert.equal(source,art.hands[tier]);
   assert.equal(flashes,0);
   const shot=render(gun===5?.06:.095);
   assert.equal(flashes,1);assert.notDeepEqual(shot,rest);
   if(tier!==0&&tier!==2){
    assert.equal(rest.x,0);assert.equal(shot.x,0);
    assert(rest.y>24&&shot.y>rest.y)
   }
   assert.deepEqual(render(-1),rest);
   assert.equal(reads,before+1);
   if(tier===0)assert(render(-.025).x<rest.x);
   if(tier===2){
    assert(shot.x>0);player.ammo[gun]=1;
    assert(render(.06).x<0);player.ammo[gun]=2
   }
   assert.deepEqual(render(.05,.2),rest);
   player.immune=2;
   assert.deepEqual(render(.05),rest);player.immune=0
  }
  const before=reads;
  render(-1,0,['#e42b1b','#ff9763','#891322']);
  assert.equal(reads,before+1)
 }
});

test('both pistols converge on the reticle during bob and recoil',()=>{
 const draw=createWeaponView(()=>({
  canvas:{},drawImage(){},getImageData(){return {data:[]}},putImageData(){}
 }));
 const rotations=[];
 const g=new Proxy({rotate(angle){rotations.push(angle)}},{get:(target,key)=>target[key]??(()=>{})});
 for(let id=0;id<3;id++){
  testMap(id);
  for(const scale of [.75,1,2.4])for(const rounds of [1,2]){
   const player={gun:slots[2],ammo:[0,0,0,0,0,rounds],burst:.035};
   rotations.length=0;
   const tip=draw(g,player,suit,158*scale,0,320,319*scale,scale,()=>{});
   const angle=rotations[rounds===1?0:1];
   const projectedX=tip.x+(rounds===1?-1:1)*Math.tan(angle)*(tip.y-158*scale);
   assert(Math.abs(projectedX-320)<1e-8)
  }
 }
});

test('shot timing follows the arena countdown through the pump stroke',()=>{
 assert.equal(firingFrame(5,.06),0);
 assert.equal(firingFrame(0,.095),0);
 assert.equal(pumpTravel(firingFrame(0,.095-.3)),10);
 assert.equal(pumpTravel(firingFrame(0,.095-.45)),0);
 assert.equal(firingFrame(0,.095-.55),-1);
 assert.equal(pumpTravel(-1),0)
});

test('pickups and projected players use the same weapon art and alternate the dual pistols',t=>{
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
 testMap(0);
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
 const prior=walk(0);
 testMap(1);
 assert.notEqual(walk(0),prior);
 assert.notEqual(sideWeapon(6),blade)
});
