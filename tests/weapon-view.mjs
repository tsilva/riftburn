import test from 'node:test';
import assert from 'node:assert/strict';
import {createWeaponView,tintArmor,firingFrame} from '../src/weapon-view.js';
import {createBlood} from '../src/blood.js';
import arenas from '../src/arenas.json' with {type:'json'};
import {fallTicks} from '../src/actor-frames.js';
import {ammoHands,createSupplyMotion} from '../src/supply-motion.js';
import {createAirMotion} from '../src/air-motion.js';

import {model as playerModel,modelAspect,tintedSprites} from '../src/models.js';
import {equipment,equipArt,muzzleFrames,sideWeapon,pickupFrames,pumpTravel,collectibleArt,drawCasing} from '../src/armory.js';

import {mapSprites,regions,motionRegions} from '../src/map-art.js';
import {weaponTiers,weapons} from '../src/combat-catalog.js';
import {readFileSync} from 'node:fs';

const slots=weaponTiers.map(t=>t.id);
function testMap(id){
 const surface=(width,height)=>({
  canvas:{width,height},fillRect(){},drawImage(){},getImageData(){return {data:[]}},putImageData(){}
 });
 const art=mapSprites(id,{}, {},surface);
 equipArt(art,slots,surface);
 return art
}

test('all chambers reuse the same hands, profiles, reloads and rocket',()=>{
 const gear={},surface=(width,height)=>({
  canvas:{width,height},drawImage(){},getImageData(){return {data:[]}},putImageData(){}
 });
 const first=mapSprites(0,{},gear,surface);
 assert.notEqual(first.spite,first.profiles[2]);
 assert.notEqual(first.spiteHand,first.hands[2]);
 for(const id of [1,2]){
  const art=mapSprites(id,{},gear,surface);
  assert.notEqual(first.enemy,art.enemy);
  for(const key of ['hands','profiles','spite','spiteHand','reload','cuts','rocket','flashes']){
   assert.equal(first[key],art[key])
  }
 }
});

test('every weapon, reload and melee pose is tinted before play for all four starting suits',()=>{
 const art=testMap(0);
 const sources=new Set([...art.hands,art.spiteHand,...art.reload,...art.cuts]);
 sources.delete(equipment[3].hand); // The rail barrel stays untinted.
 const reads=[];
 const draw=createWeaponView((width,height)=>({
  canvas:{width,height},drawImage(source){reads.push(source)},putImageData(){},
  getImageData(){return {data:new Uint8ClampedArray(width*height*4)}}
 }),{});
 const g=new Proxy({},{get:()=>()=>{}});
 const suits=['#bf2200','#1594ee','#aa0123','#9900ff'].map(color=>[color,'#ffffff','#333333']);
 for(const paint of suits){
  while(!draw.prepare(paint)){}
  assert.deepEqual(new Set(reads),sources);
  assert.equal(reads.length,sources.size);
  reads.length=0
 }
 for(const paint of suits){
  assert(draw.prepare(paint));
  for(const gun of slots){
   const player={gun,ammo:Array(6).fill(20),burst:-1,immune:0};
   const render=()=>draw(g,player,paint,158,0,320,313,1,()=>{},gun,undefined,1.5);
   render();
   player.burst=.095;
   render();
   player.burst=-.12;
   render();
   player.mag=Array(6).fill(0);
   player.cool=.65;
   render()
  }
  assert.equal(reads.length,0)
 }
});

test('online warmup resumes in slices and keeps only the assigned palette',t=>{
 testMap(0);
 let reads=0;
 t.mock.method(performance,'now',()=>reads*2);
 const draw=createWeaponView((width,height)=>({
  canvas:{width,height},drawImage(){},putImageData(){},getImageData(){reads++;return {data:[]}}
 }),{},null,null,1);
 const other=['#bf2200','#ffccee','#885555'];
 assert.equal(draw.prepare(suit),false);
 assert.equal(reads,2);
 while(!draw.prepare(suit)){}
 const total=reads;
 assert.equal(total,19);
 assert(draw.prepare(suit));
 assert.equal(reads,total);
 for(const paint of [other,suit])while(!draw.prepare(paint)){}
 assert.equal(reads,3*total);
 testMap(1);
 while(!draw.prepare(suit)){}
 assert.equal(reads,4*total,'a new sheet must replace the old poses')
});

test('each map ships transparent sprites for all poses, gear and projectiles',()=>{
 for(const [id,{sheet:name}] of arenas.entries()){
  const {enemy}=testMap(id),mobs=[];
  const states=[
   ...[0,1,2,3].map(anim=>({anim})),{burst:-.17},{burst:-.22},{hurt:-.03},{windup:.3},
   {burst:.095},{burst:-.08},{burst:-.04},{hurt:.1},
   ...[0,.25,.4,.6,1].map(age=>({lifetime:8,t:8-age}))
  ];
  for(let tier=1;tier<=5;tier++)for(let i=0;i<5;i++){
   const tiles=new Set();
   for(const state of states){
    const actor={x:0,y:0,angle:-i*Math.PI/4,anim:0,burst:-1,immune:0,...state};
    const {x,y,width,height}=enemy(actor,{x:1,y:0},tier);
    tiles.add([x,y,width,height].join(','))
   }
   assert.equal(tiles.size,i===0?15:11);
   for(const tile of tiles)mobs.push(tile.split(',').map(Number))
  }
  assert.equal(new Set(mobs.map(String)).size,295);
  for(const [group,rects,count] of [['enemies',mobs,295],['weapons',regions.flat(),17],['weapons',motionRegions,12]]){
   const data=readFileSync(group==='weapons'?'src/kings-arsenal.webp':'src/'+name+'-enemies.webp');
   assert.equal(data.toString('ascii',8,16),'WEBPVP8X');
   assert(data[20]&16);
   const w=1+data.readUIntLE(24,3),h=1+data.readUIntLE(27,3);
   assert.equal(rects.length,count);
   for(const [x,y,width,height] of rects){
    assert(width>80&&height>64&&x>=0&&y>=0&&x+width<=w&&y+height<=h)
   }
  }
 }
});

test('enemy faces the target, shows its back to a pursuer and turns in sixteen sectors',()=>{
 for(const id of arenas.keys()){
  const {enemy}=testMap(id);
  // The newer rigs start at the first key in every column. Legacy
  // angled cycles start at the third key (the passing pose).
  const start=id>=3?15:17,steps=8;
  const actor={x:5,y:2,angle:Math.PI,burst:-1,anim:0,immune:0};
  for(let view=0;view<16;view++){
   const facing=Math.min(view,16-view),column=[0,0,1,1,2,3,3,4,4][facing];
   for(const offset of [-.499,0,.499]){
    const a=actor.angle+(view+offset)*Math.PI/8;
    const observer={x:5+Math.cos(a),y:2+Math.sin(a),angle:1.6};
    for(let tier=1;tier<=5;tier++){
     const pose=enemy(actor,observer,tier);
     const tile=pose.y/pose.height*20+pose.x/pose.width;
     assert.equal(tile,(tier-1)*60+(column?start+(column-1)*11:0));
     assert.equal(pose.view,facing);
     assert.equal(pose.flip,view>8);
     const walk=Array.from({length:steps},(_,i)=>enemy({...actor,anim:i*4/steps},observer,tier));
     assert.equal(new Set(walk).size,steps);
     if(column>=3||tier<5)assert(!pose.brow);
     const firing=enemy({...actor,burst:.07},observer,tier);
     assert.equal(firing.flip,pose.flip);
     assert.notEqual(firing,pose);
     const fall=age=>enemy({...actor,lifetime:8,t:8-age,hurt:1},observer,tier);
     const fallen=fallTicks.map(tick=>fall(tick/30));
     assert.equal(new Set(fallen).size,9);
     assert.equal(new Set(fallen.map(img=>img.pose)).size,5);
     assert.equal(fall(.699),fallen[7]);
     assert.equal(fall(.7),fallen[8]);
     assert.equal(fall(7),fallen[8]);
     assert(fallen.every(frame=>frame.flip===pose.flip&&!frame.brow))
    }
   }
  }
  // Looking east, an enemy moving south crosses from left to right.
  const right=enemy({...actor,angle:Math.PI/2},{x:0,y:2},1);
  assert.equal(right.flip,false);assert.equal(right.x,(id>=3?6:8)*right.width);
  assert.equal(enemy({...actor,angle:-Math.PI/2},{x:0,y:2},1).flip,true)
 }
});

test('movement, hit recovery, windup and volleys use the simulation timeline',()=>{
 const {enemy}=testMap(0);
 const frame=(overrides,tier=5)=>enemy({x:0,y:0,angle:0,burst:-1,anim:0,immune:0,...overrides},{x:1,y:0},tier,2);
 const walk=Array.from({length:17},(_,i)=>frame({anim:i/4}));
 assert.equal(new Set(walk).size,8);
 assert.equal(walk[0],walk[16]);
 for(let i=0;i<16;i+=2)assert.equal(walk[i],walk[i+1]);
 const hit=frame({hurt:.12}),shot=frame({burst:.095}),charged=frame({charging:2.1});
 assert.equal(frame({windup:.3}).frame,charged.frame);
 assert(frame({windup:.3}).motion<charged.motion);
 assert.equal(frame({charging:1.9}),walk[0]);
 assert.equal(frame({burst:.095,hurt:.1}),hit);
 assert.equal(frame({stagger:2.2}),hit);
 assert.equal(frame({burst:.095,immune:1}),walk[0]);
 assert.equal(frame({hurt:-.07}),walk[0]);
 // An uninjured spawn crosses the same timer range as hit recovery.
 for(const hp of [24,100]){
  assert.equal(frame({hp,spawnHealth:hp,hurt:-.008}),walk[0]);
  assert.equal(frame({hp:hp-1,spawnHealth:hp,hurt:-.008}).frame,9)
 }
 assert.equal(new Set([walk[0],hit,charged,shot,frame({burst:.005}),frame({hurt:-.03})]).size,6);
 assert.equal(frame({burst:.005},2).frame,frame({burst:.095},2).frame);
 assert(frame({burst:.005},2).motion>frame({burst:.095},2).motion);
 assert.notEqual(frame({burst:.005},4),frame({burst:.095},4));
});

const suit=['#119aab','#6ffdfc','#154169','#48ffee'];
test('wrist tint preserves transparent pixels, bright metal and saturated colors',()=>{
 const pixels=new Uint8ClampedArray([80,80,80,255,255,0,20,255,80,80,80,255,80,80,80,0]);
 tintArmor(pixels,suit,2,2);
 assert.deepEqual([...pixels.slice(0,8)],[80,80,80,255,255,0,20,255]);
 assert(pixels[8]<80&&pixels[9]>80&&pixels[10]>80);
 assert.deepEqual([...pixels.slice(12)],[80,80,80,0])
});

test('Kingslayer seats two gauntlets on the handles and frees only the loading hand',()=>{
 const art=testMap(0),gloves=[],gun=3;
 const draw=createWeaponView((width,height)=>({
  canvas:{width,height},drawImage(src){this.canvas.src=src},
  getImageData(){return {data:[]}},putImageData(){}
 }));
 let facing,body;
 const g=new Proxy({
  scale(x){facing=x},
  drawImage(image,...args){
   if(image===art.hands[5])body=image;
   if(art.reload.includes(image.src))gloves.push([image.src,facing])
  }
 },{get:(target,key)=>target[key]??(()=>{})});
 const frame=extra=>{
  gloves.length=0;body=null;
  const p={gun,ammo:Array(6).fill(2),mag:Array(6).fill(2),burst:-1,...extra};
  draw(g,p,suit,158,0,320,313,1,()=>{},gun,null,1.3);
  assert.equal(body,art.hands[5],'the metal housing uses the untinted sprite');
  return gloves
 };
 const fist=art.reload[5];
 for(const pose of [{},{charge:1.2},{burst:.095},{burst:-.1}]){
  assert.deepEqual(frame(pose),[[fist,-1],[fist,1]])
 }
 const reload=frame({mag:Array(6).fill(0),cool:.28});
 assert.deepEqual(reload.map(([source])=>source),[fist,art.reload[7]]);
 assert.deepEqual(frame({hook:{},cable:{age:0,cast:.24}}),[[fist,-1]]);
 assert.deepEqual(frame({}),[[fist,-1],[fist,1]])
});

test('the free hand takes the suit color on the glove and cuff throughout a reload',()=>{
 const art=testMap(0),painted=new Map();
 const steel=[80,70,72,255],red=[118,49,54,255],gold=[220,158,68,255];
 const samples={glove:[90,80,steel],cuff:[60,172,red],trim:[70,140,gold],
  shell:[155,55,red],ring:[158,26,steel],fin:[123,136,red]};
 const draw=createWeaponView((width,height)=>({
  canvas:{width,height},drawImage(source){this.source=source},
  getImageData(){
   const data=new Uint8ClampedArray(width*height*4);
   if(art.reload.includes(this.source)){
    const pixels={};
    for(const [name,[x,y,color]] of Object.entries(samples)){
     const i=(y*width+x)*4;
     data.set(color,i);
     pixels[name]=data.subarray(i,i+4)
    }
    painted.set(this.source,pixels)
   }
   return {data}
  },
  putImageData(){}
 }),{});
 const g=new Proxy({},{get:()=>()=>{}});
 for(const {id:gun,base} of weaponTiers.slice(1)){
  const player={gun,ammo:Array(6).fill(2),mag:Array(6).fill(0),burst:-1};
  for(const cool of [.4,.25,.1]){
   draw(g,{...player,cool},suit,158,0,320,319,1,()=>{},gun,null,weapons[base].reload)
  }
 }
 for(const pose of art.reload){
  const {glove,cuff,trim,shell}=painted.get(pose);
  assert(glove[2]>glove[0]&&cuff[2]>cuff[0]);
  assert.deepEqual([...trim],gold);
  assert.deepEqual([...shell],red)
 }
 assert.deepEqual([...painted.get(art.reload[3]).ring],steel);
 assert.deepEqual([...painted.get(art.reload[4]).fin],red)
});

test('Chainbreaker stays in front of the pound trail, flames and sparks',()=>{
 const art=testMap(0),flame={};
 const draw=createWeaponView((width,height)=>({
  canvas:{width,height},drawImage(image){this.canvas.source=image},putImageData(){},
  getImageData(){return {data:new Uint8ClampedArray(0)}}
 }),null,null,()=>flame);
 const layers=[];
 const g=new Proxy({
  drawImage(image,x,y,w,h){
   if(image===flame)assert(Math.abs(w-h*.8)<1e-6);
   layers.push(image===flame?flame:image.source)
  },
  stroke(){layers.push('stroke')},fill(){layers.push('fill')}
 },{get:(target,key)=>target[key]??(()=>{})});
 const player={gun:6,ammo:[],pound:true,air:true,burst:-1};
 for(const pose of [{vz:1},{vz:-14},{air:false,pound:false,slam:true,burst:.095},{burst:0},{burst:-.11}]){
  Object.assign(player,pose);
  layers.length=0;
  draw(g,player,suit,158,0,320,313,1,()=>layers.push('glow'));
  assert(layers.includes(flame));
  assert(art.cuts.includes(layers.at(-1)),'The weapon must cover every fire layer');
 }
});

test('first-person weapon poses follow map, suit, hand, shot and recovery',()=>{
 let reads=0,source,flashes;
 const flames=[];
 const draw=createWeaponView((width,height)=>({
  canvas:{width,height},drawImage(image){source=image},putImageData(){},
  getImageData(){reads++;return {data:new Uint8ClampedArray(0)}}
 }),null,null,(time,index)=>{flames.push({time,index});return {}});
 const rings=[];
 const g=new Proxy({},{get:(_,key)=>key==='ellipse'?(x,y,r)=>rings.push(r):()=>{}});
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
   assert.equal(source,gun===3?art.reload[5]:tier===0?art.cuts[0]:art.hands[tier]);
   assert.equal(flashes,0);
   const shot=render(gun===5?.06:.095);
   assert.equal(flashes,tier===0?0:tier===6?2:1);assert.notDeepEqual(shot,rest);
   if(tier!==0&&tier!==2){
    assert.equal(rest.x,0);assert.equal(shot.x,0);
    assert(rest.y>24&&shot.y>rest.y)
   }
   assert.deepEqual(render(-2),rest);
   assert.equal(reads,before+(tier===0||tier===2?2:1));
   if(tier===0){
    rings.length=flames.length=0;
    const slash=render(-.025);
    assert(slash.x<rest.x);
    assert.equal(flashes,1);
    assert.equal(rings.length,0);
    assert.equal(flames.length,0);
    player.pound=player.air=true;player.vz=1;
    const raised=render(-1);
    player.vz=-14;const dive=render(-1);
    assert(dive.y>raised.y&&dive.x<raised.x);
    player.air=false;player.vz=0;
    assert(render(-1).y>raised.y);
    assert.equal(rings.length,0);
    assert(flames.length>0);
    flames.length=0;
    player.pound=false;player.slam=true;
    const slam=render(.095);
    assert(slam.y>raised.y&&slam.x<raised.x);
    assert.notDeepEqual(slam,slash);
    const impact=rings.at(-1),jet=flames.at(-1);
    assert(new Set(flames.map(f=>f.index)).size>1);
    render(-.11);
    assert.equal(flames.at(-1).index,jet.index);
    assert(flames.at(-1).time>jet.time);
    assert(impact>0&&rings.at(-1)>impact,'Only the charged strike sends out a growing fire ring');
    flames.length=0;
    assert.deepEqual(render(-2),rest);
    assert.equal(flames.length,0);
    player.slam=false
   }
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

test('timed magazines and legacy reloads animate on every map',()=>{
 for(const map of arenas.keys()){
  const art=testMap(map),layers=[];
  const draw=createWeaponView(()=>({
   canvas:{},drawImage(image){this.canvas.source=image},
   getImageData(){return {data:[]}},putImageData(){}
  }));
  const g=new Proxy({drawImage(image){layers.push(image.source)}},{get:(target,key)=>target[key]??(()=>{})});
  for(const {id:gun,base} of weaponTiers){
   const ammo=Object.freeze(Array(6).fill(2));
   const render=(age,extra={},swap=0)=>{
    layers.length=0;
    const player=Object.freeze({gun,ammo,burst:(gun===5?.06:.095)-age,...extra});
    draw(g,player,suit,158,swap,320,319,1,()=>{},gun,null,weapons[base].reload);
    const hands=layers.filter(image=>art.reload.includes(image));
    if(gun!==3)return hands;
    assert.equal(hands[0],art.reload[5],'right hand stays on the railgun');
    // Count only the left hand while it is away from its grip.
    return hands.slice(1).filter(image=>image!==art.reload[5])
   };
   if(gun===6){
    for(const [i,t] of [2,0,.12,.19,.32].entries()){
     render(t);assert.deepEqual(layers,[art.cuts[i]])
    }
    continue
   }
   const delay=weapons[base].cooldown;
   const insert=[.91,.69,1.24,1.05,.89,.54][gun];
   const item=[2,1,4,7,3,6][gun];
   assert.deepEqual(render(insert),[]);
   for(let i=0;i<3;i++){
    assert.deepEqual(render(0),[]);
    assert.deepEqual(render(delay-.001),[])
   }
   assert.deepEqual(render(insert),[art.reload[item]]);
   if(gun===5)assert.deepEqual(render(insert+.44),[art.reload[item]]);
   assert.deepEqual(render(0),[]);
   assert.deepEqual(render(insert),[art.reload[item]]);
   assert.deepEqual(render(insert+.01,{},.2),[]);
   assert.deepEqual(render(insert+.02),[]);
   if(gun===3){
    render(0);assert.deepEqual(render(insert,{charge:.2}),[]);
    assert.deepEqual(render(insert+.03),[])
   }
   render(0);
   if(gun===0)assert.deepEqual(render(.3),[art.reload[5]]);
   assert.deepEqual(render(insert+(gun===5?.1:.18)),gun===3?[]:[art.reload[5]]);
   assert.deepEqual(render(2),[]);
   // Timed magazines only show the hand on an empty gun. Returning to a
   // holstered reload uses remaining time even if the last shot was unseen.
   const mag=[];
   mag[gun]=1;
   render(0,{mag});
   assert.deepEqual(render(insert,{mag}),[]);
   mag[gun]=0;
   assert.deepEqual(render(2,{mag,cool:weapons[base].reload*.25}),[art.reload[item]]);
   assert.deepEqual(render(2,{mag,cool:0}),[])
  }
 }
});

test('recoil moves the upper barrel without changing its width',()=>{
 const art=testMap(0);
 const draw=createWeaponView((width,height)=>({
  canvas:{width,height},drawImage(src){this.canvas.src=src},
  getImageData(){return {data:[]}},putImageData(){}
 }));
 const widths=[];
 const g=new Proxy({drawImage(img,sx,sy,sw,sh,x,y,w){
  if((img.src??img)===art.hands[1]&&sy===0)widths.push(w)
 }},{get:(target,key)=>target[key]??(()=>{})});
 for(const burst of [-1,.095,.07,.045,0,-.045]){
  draw(g,{gun:1,ammo:[0,12],burst},suit,158,0,320,313,1,()=>{})
 }
 assert.equal(widths.length,6);
 assert.equal(new Set(widths).size,1)
});

test('first-person reloads move the action without rolling or resizing the gun',()=>{
 const art=testMap(0);
 for(const gun of slots.slice(1)){
  const draw=createWeaponView((width,height)=>({
   canvas:{width,height},drawImage(src){this.canvas.src=src},
   getImageData(){return {data:[]}},putImageData(){}
  }));
  const hand=art.hands[slots.indexOf(gun)];
  const widths=new Set(),offsets=new Set(),angles=[];
  const g=new Proxy({
   rotate(a){angles.push(a)},
   drawImage(image,sx,sy,sw,sh,x,y,w,h){
    if((image.src??image)!==hand)return;
    widths.add(w);
    if(sy>0)offsets.add(y)
   }
  },{get:(target,key)=>target[key]??(()=>{})});
  for(let i=0;i<36;i++){
   const player={gun,burst:-2,mag:Array(7).fill(0),cool:1.04*(1-i/35)};
   draw(g,player,suit,158,0,320,313,1,()=>{},gun,null,2)
  }
  assert.equal(widths.size,1);
  assert(offsets.size>=4);
  // Dual guns still aim independently toward the reticle.
  if(gun!==5)assert(angles.every(a=>a===0))
 }
});

test('the starting pistol rests low with part of its bracer visible and keeps its scale during recoil',()=>{
 testMap(0);
 const bronze={},draw=createWeaponView((width,height)=>({
  canvas:{width,height},drawImage(){},getImageData(){return {data:[]}},putImageData(){}
 }),{},bronze);
 const player={gun:1,ammo:[0,48],mag:[0,12],burst:-1};
 const frames=[];
 const g=new Proxy({drawImage(image,...args){
  if(image===bronze&&args[0]===700)frames.push(args.slice(4))
 }},{get:(target,key)=>target[key]??(()=>{})});
 const render=()=>draw(g,player,suit,158,0,320,313,1,()=>{});
 const idle=render();
 player.burst=.055;
 const kick=render();
 assert(kick.y<idle.y);
 assert.equal(frames.length,2);
 const [x,y,width,height]=frames[0];
 assert.equal(x+width/2,0);
 assert.equal(width,36*1.1);
 assert.deepEqual(frames[1].slice(2),[width,height]);
 const portraitTop=360-640*201/2111;
 const visible=portraitTop-(idle.y+1.32*y);
 assert(visible>12&&visible<15);
 assert(idle.y+1.32*(y+height)>=portraitTop)
});

test('both forearms reach behind the HUD throughout alternating pistol recoil',()=>{
 testMap(0);
 const bronze={},draw=createWeaponView((width,height)=>({
  canvas:{width,height},drawImage(){},getImageData(){return {data:[]}},putImageData(){}
 }),{},bronze);
 let y,angle,count=0;
 const g=new Proxy({
  translate(x,dy){y=dy},
  rotate(a){angle=a},
  drawImage(image,sx,sy,sw,sh,x,top,width,height){
   if(image!==bronze||sx!==720)return;
   const edge=y+Math.cos(angle)*(top+height)-Math.abs(Math.sin(angle))*width/2;
   assert(313+1.32*edge>=360-640*201/2111*.22);
   count++
  }
 },{get:(target,key)=>target[key]??(()=>{})});
 for(const rounds of [2,1])for(let tick=0;tick<=20;tick++){
  const player={gun:5,ammo:Array(6).fill(rounds),burst:.06-tick/60};
  draw(g,player,suit,158,0,320,313,1,()=>{})
 }
 assert.equal(count,84)
});

test('larger guns stay below the reticle through recoil and reload',()=>{
 const draw=createWeaponView(()=>({
  canvas:{},drawImage(){},getImageData(){return {data:[]}},putImageData(){}
 }));
 const g=new Proxy({},{get:()=>()=>{}});
 for(const map of arenas.keys()){
  testMap(map);
  for(const gun of slots.slice(1)){
   const player={gun,ammo:Array(6).fill(2)};
   // Allow two extra pixels above the resting position.
   const aim=310*.51;
   for(let tick=0;tick<=108;tick++){
    player.burst=(gun===5?.06:.095)-tick/60;
    const tip=draw(g,player,suit,aim,0,320,311,1,()=>{});
    assert(tip.y>=aim+12,`map ${map}, gun ${gun}, tick ${tick}`);
    if(tick===108){
     // Halo fires from the center of its ring, below the top of the sprite.
     const gap=tip.y-aim;
     const [low,high]=gun===4?[50,54]:gun===5?[70,73]:[30,34];
     assert(gap>low&&gap<high,`gun ${gun}, resting gap ${gap}`);
     if(gun!==5)assert.equal(tip.x,320)
    }
   }
  }
 }
});

function movementView(gun){
 const draw=createWeaponView((width,height)=>({
  canvas:{width,height},drawImage(){},getImageData(){return {data:[]}},putImageData(){}
 }));
 const g=new Proxy({},{get:()=>()=>{}});
 return (motion,burst=-4,rounds=2,charge=0)=>{
  const player=Object.freeze({gun,burst,charge,ammo:Object.freeze(Array(6).fill(rounds))});
  return draw(g,player,suit,158,0,320,313,1,()=>{},gun,motion)
 }
}
function strideAt(now,speed){
 return {now,speed,walk:now*speed*2.5}
}

function flightAt(now,round=1){
 return Object.freeze({now,round,walk:0,speed:0,dashDuration:.16,w:640,h:310})
}
test('idle poses across all maps breathe over four seconds and settle more gently with heavy weapons',()=>{
 for(const map of arenas.keys()){
  testMap(map);
  const travel=[];
  for(const gun of slots){
   const render=movementView(gun),still=render(null);
   const start=render(flightAt(0)),ys=[];
   for(let frame=0;frame<240;frame++){
    const tip=render(flightAt(frame/60));
    ys.push(tip.y);
    if(gun!==6)assert(tip.y>178)
   }
   const rise=ys.indexOf(Math.min(...ys))/60;
   assert(rise>1.5&&rise<1.8);
   travel[gun]=Math.max(...ys)-Math.min(...ys);
   assert(travel[gun]>4.8&&travel[gun]<7.5);
   assert.deepEqual(render(flightAt(4)),start);
   const paused=render(flightAt(5.5));
   assert.deepEqual(render(flightAt(5.5)),paused);
   assert.deepEqual(render(null),still);
   const burst=gun===5?.06:.095;
   assert.deepEqual(render(flightAt(5.5),burst),render(null,burst));
   if(gun===3)assert.deepEqual(render(flightAt(6),-4,2,.1),still)
  }
  assert(travel[2]<travel[0]&&travel[0]<travel[1])
 }
});
test('breathing keeps every sight on target and staggers the two wrists',()=>{
 const draw=createWeaponView(()=>({
  canvas:{},drawImage(){},getImageData(){return {data:[]}},putImageData(){}
 }));
 const angles=[];
 const g=new Proxy({rotate(angle){angles.push(angle)}},{get:(target,key)=>target[key]??(()=>{})});
 for(const map of arenas.keys())for(const gun of slots.slice(1)){
  testMap(map);
  const player={gun,ammo:Array(6).fill(2),burst:-4};
  for(const scale of [.75,1,2.4])for(let i=0;i<80;i++){
   const tips=[];
   for(const side of gun===5?[-1,1]:[1]){
    player.ammo[5]=side<0?1:2;
    angles.length=0;
    const tip=draw(g,player,suit,158*scale,0,320,313*scale,scale,()=>{},gun,flightAt(i/20));
    const angle=angles[side<0?0:angles.length-1];
    assert(Math.abs(tip.x+side*Math.tan(angle)*(tip.y-158*scale)-320)<1e-8);
    tips.push(tip)
   }
   if(gun===5&&i===16)assert(tips[0].y>tips[1].y)
  }
 }
});
function switchView(){
 const draw=createWeaponView((width,height)=>({
  canvas:{width,height},drawImage(src){this.canvas.src=src},
  getImageData(){return {data:[]}},putImageData(){}
 }));
 const layers=[];
 const g=new Proxy({drawImage(image){layers.push(image.src??image)},createLinearGradient(){return {addColorStop(){}}}},
  {get:(target,key)=>target[key]??(()=>{})});
 return (now,gun,extra={},motion=flightAt(now),swap=0)=>{
  layers.length=0;
  const player=Object.freeze({gun,burst:-1,deaths:0,ammo:Object.freeze(Array(6).fill(2)),...extra});
  const tip=draw(g,player,suit,158,swap,320,313,1,()=>{},gun,motion);
  return {tip,layers:[...new Set(layers)]}
 }
}
test('opening draws and quicker respawns settle into the existing pose for every weapon',()=>{
 for(const map of arenas.keys()){
  const art=testMap(map);
  for(const gun of slots){
   const peaks=[];
   for(const respawn of [false,true]){
    const render=switchView(),arrival=Object.freeze({gun,respawn});
    const at=(age,extra={})=>render(10+age,gun,{arrival,immune:2.5-age,...extra});
    assert(at(0).tip.y>310);
    peaks.push(at(.12).tip.y);
    const hands=at(.155).layers;
    assert.equal(hands.includes(art.reload[0])||hands.includes(art.reload[5]),gun!==5);
    if(gun===1)assert(Math.abs(at(.28).tip.x-320)<.3);
    assert.deepEqual(at(.51),switchView()(10.51,gun,{immune:1.99}));
    assert.deepEqual(at(.8),switchView()(10.8,gun,{immune:1.7}));
    const next={arrival:{gun,respawn:true},immune:2.5,deaths:1};
    assert(render(12,gun,next).tip.y>310)
   }
   assert(peaks[1]<peaks[0])
  }
 }
});
test('a shot, switch, jump, charge, hit or reduced motion cancels the draw for this life',()=>{
 testMap(0);
 for(const gun of slots)for(const action of ['fire','switch','jump','charge','hurt','disabled']){
  const render=switchView(),arrival={gun,respawn:true};
  const extra={fire:{burst:.06},switch:{},jump:{air:true,vz:6},charge:{charge:.3},
   hurt:{flinch:{age:.08,power:1,angle:1}},disabled:{}}[action];
  const active=action==='switch'?(gun+1)%7:gun,motion=action==='disabled'?null:flightAt(.1);
  render(0,gun,{arrival,immune:2.5});
  const result=render(.1,active,{arrival,...extra},motion);
  const baseline=switchView();
  assert.deepEqual(result,baseline(.1,active,extra,motion));
  assert.deepEqual(render(.16,active,{arrival}),baseline(.16,active))
 }
});
test('all seven weapons on each map brace, rebound and settle for eight directions without delaying a shot',()=>{
 for(const map of arenas.keys()){
  const art=testMap(map);
  for(const gun of slots){
   const render=switchView(),rest=render(1,gun);
   const impact=(angle,age=.085,power=1)=>({flinch:Object.freeze({angle,age,power})});
   for(let i=0;i<8;i++){
    const angle=i*Math.PI/4;
    const {tip,layers}=render(1,gun,impact(angle));
    assert(Number.isFinite(tip.x)&&Number.isFinite(tip.y));
    assert.equal(layers.includes(art.reload[gun===1||gun===6?0:5]),gun!==5);
    if(i%4){
     const direction=Math.sign(Math.sin(angle));
     assert((tip.x-rest.tip.x)*direction<-8);
     assert((render(1,gun,impact(angle,.22)).tip.x-rest.tip.x)*direction>0)
    }else if(gun===6&&i===4)assert(tip.y>rest.tip.y&&tip.y<rest.tip.y+15); // The blade recedes.
    else assert((tip.y-rest.tip.y)*Math.cos(angle)>0)
    assert.deepEqual(render(1,gun,impact(angle,.46)),rest)
   }
   const right=Math.PI/2;
   assert(render(1,gun,impact(right,.08,1.3)).tip.x<render(1,gun,impact(right,.08,.55)).tip.x);
   assert.deepEqual(render(1,gun,impact(right),null),render(1,gun,{},null));
   const shot={burst:gun===5?.06:.095};
   assert.deepEqual(render(1,gun,{...shot,...impact(right)}),switchView()(1,gun,shot))
  }
 }
});
test('all 21 weapons fall in eight directions, release the grip and reset on respawn',()=>{
 for(const map of arenas.keys()){
  const art=testMap(map);
  for(const gun of slots){
   const render=switchView(),rest=render(1,gun);
   for(let i=0;i<8;i++){
    const angle=i*Math.PI/4;
    const death=(age,power=1,extra={})=>render(1+age,gun,{
     dead:2-age,deaths:1,flinch:Object.freeze({angle,age,power}),...extra
    });
    const first=death(.085);
    if(i%4)assert((first.tip.x-rest.tip.x)*Math.sign(Math.sin(angle))<-8);
    if(i===2)assert(death(.085,1.3).tip.x<death(.085,.55).tip.x);
    if(gun!==5){
     assert(first.layers.includes(art.reload[gun===1||gun===6?0:5]));
     assert(death(.32).layers.includes(art.reload[0]))
    }
    if(gun===5&&i===2)assert(death(.38).tip.y>death(.38,1,{ammo:[0,0,0,0,0,1]}).tip.y);
    assert.deepEqual(death(.25,1,{air:true,charge:1,burst:.09}),death(.25));
    for(const power of [.55,1,1.3]){
     const {x,y}=death(.74,power).tip;
     assert(Number.isFinite(x)&&Number.isFinite(y)&&y>310)
    }
    assert.deepEqual(render(2,gun,{deaths:1}),switchView()(2,gun,{deaths:1}))
   }
  }
 }
});
test('all 126 switches lower the old sprite, clear the view and settle at the original aim',()=>{
 for(const map of arenas.keys()){
  const art=testMap(map);
  const sprite=k=>k===6?art.cuts[0]:art.hands[slots.indexOf(k)];
  for(const a of slots)for(const b of slots){
   if(a===b)continue;
   const render=switchView(),rest=render(.1,a);
   assert.deepEqual(render(.1,b,{},flightAt(.1),.105),rest);
   const lower=render(.15,b);
   assert(lower.layers.includes(sprite(a))&&!lower.layers.includes(sprite(b)));
   assert(lower.tip.y>rest.tip.y+35);
   assert(render(.1799,b).tip.y>310);
   assert(render(.1801,b).tip.y>310);
   const draw=render(.245,b),catchGrip=render(.305,b);
   assert(draw.layers.includes(sprite(b))&&!draw.layers.includes(sprite(a)));
   const glove=art.reload[b===1||b===6?0:5];
   assert.equal(catchGrip.layers.includes(glove),b!==5);
   const settled=render(.5,b);
   assert.deepEqual(settled,switchView()(.5,b));
   assert(draw.tip.y>settled.tip.y);
   assert(catchGrip.tip.y<settled.tip.y);
   assert.deepEqual(settled.layers,b===5?[art.spiteHand,sprite(b)]:b===3?[sprite(b),art.reload[5]]:[sprite(b)])
  }
 }
});
test('switches yield to attacks and reset across lives, rounds and reduced motion',()=>{
 testMap(0);
 for(const b of slots){
  const a=b===1?2:1;
  for(const delay of [.055,.105,.23]){
   const render=switchView();
   render(0,a);render(.01,b);
   const shot={burst:b===5?.06:.095};
   assert.deepEqual(render(.01+delay,b,shot),switchView()(0,b,shot))
  }
 }
 for(const [extra,motion] of [[{charge:.3},flightAt(.15)],[{deaths:1},flightAt(.15)],
   [{},flightAt(.15,2)],[{},null]]){
  const render=switchView();
  render(0,1);render(.1,3);
  assert.deepEqual(render(.15,3,extra,motion),switchView()(.15,3,extra,motion))
 }
 const slash=switchView();
 slash(0,1);
 slash(.02,6,{gun:1,lastGun:6,burst:.095});
 assert.deepEqual(slash(.30,1,{lastGun:6,burst:-.18}),switchView()(.30,1))
});
test('scrolling retargets a drop and the two pistols draw in sequence',()=>{
 const art=testMap(2),render=switchView();
 render(0,1);render(.01,2);render(.04,4);
 assert(render(.07,5).layers.includes(art.hands[1]));
 const right=render(.135,5),left=render(.135,5,{ammo:[0,0,0,0,0,1]});
 assert(right.layers.includes(art.hands[2]));
 assert(left.tip.y>right.tip.y+10);
 assert(render(.136,0).tip.y>230);
 assert.deepEqual(render(.6,0),switchView()(.6,0))
});
test('flight survives fresh snapshots, a second jump and a refunded dash without replaying spent impulses',()=>{
 const advance=createAirMotion();
 const snapshot=(now,dash,extra={})=>advance(Object.freeze({
  deaths:0,angle:Math.PI/2,air:true,vz:17.2,dash,...extra
 }),flightAt(now));
 const right=Object.freeze({x:-1,y:0,t:.16});
 const first=snapshot(1,right);
 assert.equal(first.lateral,1);
 assert.equal(first.dash,0);
 const repeated=snapshot(1.25,{...right,t:0},{angle:0,airJumped:true});
 assert.equal(repeated.dash,.25);
 assert.equal(repeated.lateral,1);
 assert.equal(repeated.second,0);
 const hold=snapshot(1.5,null,{airJumped:true});
 assert.equal(hold.second,.25);
 const restored=snapshot(1.75,{x:0,y:1,t:.16},{airJumped:true,vz:-18});
 assert.equal(restored.forward,1);
 assert.equal(restored.dash,0);
 assert.equal(restored.second,.5);
 const landing=snapshot(2,null,{air:false,vz:0});
 assert.equal(landing.landed,0);
 assert(landing.impact>1);
 assert.equal(snapshot(2.5,null,{air:false,vz:0}),null);
 snapshot(3,right);
 assert.equal(snapshot(3.1,null,{air:false,deaths:1}),null);
 snapshot(4,right);
 assert.equal(advance({air:false,deaths:0},flightAt(4.1,2)),null);
 snapshot(5,right);
 assert.equal(advance({air:true},null),null)
});

test('every weapon dips, banks in four directions, lands and settles without moving a shot',()=>{
 for(const map of arenas.keys()){
  const art=testMap(map);
  for(const gun of slots){
   const layers=[];
   const draw=createWeaponView((width,height)=>({
    canvas:{width,height},drawImage(src){this.canvas.src=src},
    getImageData(){return {data:[]}},putImageData(){}
   }));
   const g=new Proxy({
    drawImage(image){if(art.reload.includes(image.src))layers.push(image.src)}
   },{get:(target,key)=>target[key]??(()=>{})});
   const render=(now,extra={},motion=flightAt(now))=>{
    layers.length=0;
    const player=Object.freeze({gun,burst:-4,ammo:Object.freeze(Array(6).fill(2)),
     angle:0,vz:0,air:true,...extra});
    return draw(g,player,suit,158,0,320,313,1,()=>{},gun,motion)
   };
   const idle=render(0,{air:false});
   render(.1,{vz:17.2});
   assert(render(.17,{vz:14}).y>idle.y+10);
   const apex=render(.46);
   assert.notDeepEqual(apex,idle);
   assert.deepEqual(layers,gun===5?[]:gun===3?[art.reload[5],art.reload[5]]:[art.reload[gun===1||gun===6?0:5]]);
   render(.47,{airJumped:true,vz:17.2});
   assert(render(.54,{airJumped:true,vz:14}).y>apex.y+10);
   render(1.3,{airJumped:true,vz:-23});
   render(1.35,{air:false});
   assert(render(1.42,{air:false}).y>idle.y+18);
   assert.deepEqual(render(1.9,{air:false}),movementView(gun)(flightAt(1.9)));
   function dash(x,y){
    render(0,{air:false},null);
    render(.1,{vz:17.2});
    return render(.46,{dash:Object.freeze({x,y,t:.06})})
   }
   assert(dash(0,1).x<apex.x-10);
   assert(dash(0,-1).x>apex.x+10);
   assert.notDeepEqual(dash(1,0),dash(-1,0));
   const shot={burst:gun===5?.06:.095};
   const moving=render(.47,shot);
   assert.deepEqual(layers,gun===3?[art.reload[5],art.reload[5]]:[]);
   if(gun===0){
    render(.77,{burst:.095-.3});
    assert.deepEqual(layers,[art.reload[5]])
   }
   if(gun!==6){
    const age=[.91,.69,1.24,1.05,.89,.54][gun];
    render(.47+age,{burst:shot.burst-age});
    assert.equal(layers.length,gun===3?2:1)
   }
   assert.deepEqual(moving,render(0,shot,null));
   assert.deepEqual(render(0,{},null),movementView(gun)(null))
  }
 }
});

test('all seven weapons on each map sway more at a sprint and settle when ground travel stops',()=>{
 for(const map of arenas.keys()){
  testMap(map);
  for(const gun of slots){
   const render=movementView(gun),still=render(null);
   let walkRange=0;
   for(const speed of [4.65,6.6]){
    const cycle=[];
    for(let i=0;i<=120;i++){
     const tip=render(strideAt(i/60,speed));
     if(i>=60)cycle.push(tip)
    }
    const xs=cycle.map(t=>t.x),ys=cycle.map(t=>t.y);
    const range=Math.max(...xs)-Math.min(...xs);
    assert(range>12&&range>walkRange*1.35);
    assert(Math.max(...ys)-Math.min(...ys)>6);
    if(gun!==6)assert(Math.min(...ys)>168);
    walkRange=range;
    const stop=Object.freeze({...strideAt(2,speed),speed:0});
    let settled;
    for(let i=1;i<=60;i++)settled=render({...stop,now:2+i/60});
    const idle=movementView(gun)(flightAt(3));
    assert(Math.hypot(idle.x-settled.x,idle.y-settled.y)<.01);
    assert.deepEqual(render(null),still)
   }
  }
 }
});

test('held weapons use sixteen distinct poses per steady walk at high refresh rates',()=>{
 testMap(0);
 for(const gun of slots){
  const render=movementView(gun),poses=new Set();
  for(let i=0;i<256;i++){
   const tip=render(strideAt(i/128,4.65));
   if(i>=128)poses.add(JSON.stringify(tip))
  }
  assert.equal(poses.size,16);
  const idle=movementView(gun);
  assert.deepEqual(idle(flightAt(0)),idle(flightAt(.06)));
  assert.notDeepEqual(idle(flightAt(.063)),idle(flightAt(.06)))
 }
});

test('stride timing is frame independent and the pistols alternate on each step',()=>{
 testMap(1);
 for(const speed of [4.65,6.6]){
  const sample=(fps,strides)=>{
   const render=movementView(5);
   const n=Math.round(fps*strides/(speed===4.65?1:1.5));
   for(let i=0;i<n;i++)render(strideAt(i/fps,speed));
   const at=strideAt(n/fps,speed);
   return [render(at,-4,1),render(at,-4,2)]
  };
  const a=sample(30,3),b=sample(120,3),c=sample(60,3.5);
  assert(a[0].y<a[1].y&&c[0].y>c[1].y);
  for(const i of [0,1])assert(Math.hypot(a[i].x-b[i].x,a[i].y-b[i].y)<1e-6)
 }
});

test('sprint poses give way to centered shots, rail charging and melee strikes',()=>{
 testMap(2);
 for(const gun of slots){
  const run=movementView(gun),still=movementView(gun);
  for(let i=0;i<60;i++)run(strideAt(i/60,6.6));
  assert.notDeepEqual(run(strideAt(1,6.6)),still(null));
  if(gun===3)assert.deepEqual(run(strideAt(1,6.6),-4,2,.4),still(null,-4,2,.4));
  for(const age of [0,.03,.1,.18]){
   const burst=(gun===5?.06:.095)-age;
   assert.deepEqual(run(strideAt(1+age,6.6),burst),still(null,burst))
  }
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
   const tip=draw(g,player,suit,158*scale,0,320,319*scale,scale,()=>{},player.gun,strideAt(.22,6.6));
   const angle=rotations[rounds===1?0:1];
   const projectedX=tip.x+(rounds===1?-1:1)*Math.tan(angle)*(tip.y-158*scale);
   assert(Math.abs(projectedX-320)<1e-8)
  }
 }
});

test('each ranged muzzle has a distinct silhouette and three centered exposures',()=>{
 const surface=()=>({canvas:new Map(),fillRect(x,y){this.canvas.set(y*64+x,this.fillStyle)}});
 const shapes=new Set();
 for(const gun of slots.slice(1)){
  const frames=muzzleFrames(surface,gun,equipment[gun].fire);
  assert.equal(frames.length,3);
  assert.equal(new Set(frames.map(f=>JSON.stringify([...f]))).size,3);
  for(const frame of frames)assert.equal(frame.get(32*64+32),'#fffdec');
  shapes.add([...frames[0].keys()].join(','))
 }
 assert.equal(shapes.size,6)
});

test('shot timing follows the arena countdown through the pump stroke',()=>{
 assert.equal(firingFrame(5,.06),0);
 assert.equal(firingFrame(0,.095),0);
 assert.equal(pumpTravel(firingFrame(0,.095-.3)),10);
 assert.equal(pumpTravel(firingFrame(0,.095-.45)),0);
 assert.equal(firingFrame(0,.095-.55),-1);
 assert.equal(pumpTravel(-1),0)
});

test('idle and HUD pages cover every live ID with 88 × 80 frames',()=>{
 const {characters,portraits}=JSON.parse(readFileSync('image-assets/avatars/roster.json','utf8'));
 const total=characters.length+4;
 assert.deepEqual([portraits.frameWidth,portraits.rowHeight],[88,80]);
 for(const [kind,rows,frames] of [['preview',8,1],['portraits',4,4]]){
  for(let i=0;i<total;i+=rows){
   const page=readFileSync('src/avatars/'+kind+'-'+i/rows+'.webp');
   assert.equal(page.toString('ascii',8,16),'WEBPVP8 ');
   assert.equal(page.readUInt16LE(26)&0x3fff,88*frames);
   assert.equal(page.readUInt16LE(28)&0x3fff,80*Math.min(rows,total-i))
  }
 }
});

test('lossless pilot, suit and head sheets cover the full roster',()=>{
 const folder='image-assets/avatars/';
 const {characters,rowHeight}=JSON.parse(readFileSync(folder+'roster.json','utf8'));
 const rosterHeight=characters.length*rowHeight;
 const pages=[['src/avatars/originals.webp',120,160,true]];
 for(let i=0;i<characters.length;i+=8){
  const height=Math.min(8,characters.length-i)*rowHeight;
  pages.push(['src/avatars/faces-'+i/8+'.webp',200,height,true])
 }
 const play=readFileSync('src/suits-play.webp');
 assert.equal(play.toString('ascii',8,16),'WEBPVP8X');
 assert.equal(play.readUIntLE(24,3)+1,5*160);
 assert.equal(play.readUIntLE(27,3)+1,40+16*128);
 for(const [file,width,height,alpha] of [
  ...pages,['src/pilots.webp',176,160,false],['src/suits.webp',5*160,40+16*128,true],
  [folder+'heads.webp',2*40,rosterHeight,true],
  [folder+'turns.webp',3*40,rosterHeight+4*rowHeight,true],
  [folder+'portraits.webp',4*88,(characters.length+4)*80,false]
 ]){
  const data=readFileSync(file);
  assert.equal(data.toString('ascii',8,16),'WEBPVP8L');
  const header=data.readUInt32LE(21);
  assert.equal((header&0x3fff)+1,width);
  assert.equal(((header>>14)&0x3fff)+1,height);
  assert.equal(!!(header&0x10000000),alpha)
 }
});

test('pilot sheets tint enamel only and cache by suit row and player color',()=>{
 const image={width:176,height:160};
 const row=tintedSprites(image,()=>({
  canvas:{},
  drawImage(source,x,y,w,h){assert.equal(source,image);this.canvas.crop=[x,y,w,h]},
  getImageData(){return {data:new Uint8ClampedArray([10,30,145,255,90,60,35,255,10,30,255,120])}},
  putImageData({data}){this.canvas.pixels=[...data]}
 }),40);
 const face=row(suit,2);
 assert.deepEqual(face.crop,[0,80,176,40]);
 assert.deepEqual(face.pixels,[17,154,171,255,90,60,35,255,111,253,252,120]);
 assert.equal(row(suit,2),face);
 assert.notEqual(row(suit,3),face);
 assert.notEqual(row(['#ed5555','#fffaaa'],2),face)
});

test('only the requested body tile is tinted and cached, skipping the head strip',()=>{
 const tile=tintedSprites({width:800,height:2088},(w,h)=>({
  canvas:{w,h},drawImage(src,x,y){this.canvas.crop=[x,y]},
  getImageData(){return {data:[]}},createImageData(){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(){}
 }),128,160,40);
 const first=tile(suit,0);
 assert.deepEqual(first,{w:160,h:128,crop:[0,40]});
 assert.equal(tile(suit,0),first);
 assert.deepEqual(tile(suit,79).crop,[640,1960]);
 assert.notEqual(tile(['#ff8844','#ffeeaa'],0),first)
});

test('body masks keep recent strides and reuse one output without carrying over the last tint',()=>{
 let reads=0,outputs=0;
 const source=[24,39,55,225,182,76,15,255,4,14,251,255];
 const surface=()=>({
  canvas:{},drawImage(){},
  getImageData(){reads++;return {data:Uint8ClampedArray.from(source)}},
  createImageData(){outputs++;return {data:new Uint8ClampedArray(source.length)}},
  putImageData({data}){this.canvas.pixels=[...data]}
 });
 const tile=tintedSprites({width:800},surface,128,160,40);
 const red=tile(['#ff3311','#ffee99'],2);
 const blue=tile(['#3366ff','#eeeeff'],2);
 assert.equal(reads,1);
 assert.notDeepEqual(red.pixels,blue.pixels);
 assert.deepEqual(red.pixels.slice(4,8),source.slice(4,8));
 const fresh=tintedSprites({width:800},surface,40,160);
 assert.deepEqual(blue.pixels,fresh(['#3366ff','#eeeeff'],2).pixels);
 for(let i=3;i<32;i++)tile(suit,i);
 const before=reads;
 tile(['#99cc00','#eeeeff'],2);
 assert.equal(reads,before);
 tile(suit,32);
 tile(['#6633ff','#eeeeff'],2);
 assert.equal(reads,before+1);
 tile(['#6633ff','#eeeeff'],3);
 assert.equal(reads,before+2);
 assert.equal(outputs,1)
});

test('a prepared suit keeps all neutral poses after releasing the atlas and recycling tinted tiles',async()=>{
 for(const [height,width,count] of [[128,160,80],[40,320,1]]){
  const image={width:800};
  const prepared=new Set();
  let reads=0,paints=0,outputs=0,closed=false;
  const tile=tintedSprites(image,()=>({
   canvas:{},fillRect(){prepared.add(this.canvas)},clearRect(){this.occupied=false},
   drawImage(sheet,x,y){
    assert(!closed&&!this.occupied);
    prepared.add(this.canvas);
    this.occupied=true;
    this.index=height===128?(y-40)/128*5+x/160:0;
    assert.equal(this.index,reads)
   },
   getImageData(){
    reads++;
    return {data:Uint8ClampedArray.of(this.index,2,0,255,0,0,145,255)}
   },
   createImageData(){outputs++;return {data:new Uint8ClampedArray(8)}},
   putImageData({data}){paints++;this.canvas.pixels=[...data]}
  }),height,width,height===128?40:0);
  await tile.prepare(count,async()=>{});
  closed=true;
  assert.equal(reads,count);
  assert.equal(outputs,1);
  assert.equal(paints,0);
  const capacity=height===128?96:32;
  assert.equal(prepared.size,capacity,'Back the bounded cache before the first hit');
  const canvases=new Set();
  for(let i=0;i<200;i++){
   const index=i%count;
   const wound={key:i,draw({data}){data[0]=255}};
   const hit=tile(suit,index,wound);
   canvases.add(hit);
   assert.equal(hit.pixels[0],255);
   const clean=tile(['#112233','#ffffff'],index);
   canvases.add(clean);
   assert.deepEqual(clean.pixels,[index,2,0,255,17,34,51,255])
  }
  assert.equal(canvases.size,capacity);
  for(const canvas of canvases)assert(prepared.has(canvas),'No fresh canvas during combat');
  assert.equal(reads,count)
 }
});

test('damage warmup paints a wounded torso and helmet without loading custom avatars',()=>{
 const ink=createBlood(74,()=>0).palette(0);
 const parts=[];
 function draw(part,width,height){
  return (paint,index,mask)=>{
   assert.equal(paint,suit);
   const data=new Uint8ClampedArray(width*height*4).fill(255);
   mask.draw({width,height,data},index);
   assert(data.some(value=>value!==255));
   parts.push(part)
  }
 }
 playerModel.prepareDamage({blood:()=>ink,body:draw('body',160,128),base:draw('helmet',320,40)},suit);
 assert.deepEqual(parts,['body','helmet'])
});

test('tinting restores the entire tile when switching poses, including the last pixel',()=>{
 const size=160*128*4;
 const tile=tintedSprites({width:800},()=>({
  canvas:{},drawImage(_,x){this.x=x},
  getImageData(){
   const data=new Uint8ClampedArray(size);
   data.set(this.x?[21,6,1,77]:[0,0,145,255],size-4);
   return {data}
  },
  createImageData(){return {data:new Uint8ClampedArray(size)}},
  putImageData({data}){this.canvas.last=Array.from(data.slice(-4))}
 }),128,160,40);
 assert.deepEqual(tile(['#ff3311','#ffee99'],0).last,[255,51,17,255]);
 assert.deepEqual(tile(suit,1).last,[21,6,1,77]);
 assert.deepEqual(tile(['#11aaff','#eeeeff'],0).last,[17,170,255,255])
});

test('armor ramps retain fractional tones until the final enamel blend',()=>{
 const source=new Uint8ClampedArray(256*4*4);
 for(let i=0;i<source.length;i+=4){
  const blue=i>>4,red=Math.max(0,blue-[6,7,23,32][(i>>2)&3]);
  source.set([red,red>>1,blue,i%251],i)
 }
 const shade=tintedSprites({width:8},()=>({
  canvas:{},drawImage(){},getImageData(){return {data:source.slice()}},
  createImageData(){return {data:new Uint8ClampedArray(source.length)}},
  putImageData({data}){this.canvas.pixels=data.slice()}
 }),128,8);
 for(const [paint,rim] of [[0x119aab,0x6ffdfc],[0xcc711a,0xff8844],[0x119aab,0xffffff]]){
  const expected=source.slice();
  for(let i=0;i<source.length;i+=4){
   const blue=source[i+2],chroma=blue-source[i];
   if(chroma<=6)continue;
   const light=Math.min(1,blue/145),shine=Math.max(0,(blue-145)/110);
   for(let j=0;j<3;j++){
    const shift=16-8*j;
    const tone=((paint>>shift)&255)*light*(1-shine)+((rim>>shift)&255)*shine;
    expected[i+j]+=(tone-source[i+j])*Math.min(1,chroma/32)
   }
  }
  assert.deepEqual(shade([paint,rim].map(n=>'#'+n.toString(16))).pixels,expected)
 }
});

function playerCanvas(t,blood=()=>createBlood(1,()=>0).palette(0)){
 const old=globalThis.document;
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
 // Record canvas composition without a DOM or a native graphics dependency.
 const sheets={blood,body:(paint,tile,mask)=>({tile,mask}),base:(paint,i,mask)=>({index:-1,mask}),
  faces:(paint,index,mask)=>({index,mask}),turns:(paint,index,mask)=>({index,turn:true,paint,mask})};
 const model=(...args)=>playerModel(sheets,...args);
 function surface(width,height){
  const canvas={width,height,layers:[],positions:[],getContext:()=>context};
  const rotations=[];
  const context=new Proxy({
   angle:0,save(){rotations.push(this.angle)},
   restore(){this.angle=rotations.pop()},
   clearRect(x,y,w,h){
    assert.deepEqual([x,y,w,h],[0,0,canvas.width,canvas.height]);
    canvas.layers=[];canvas.positions=[];canvas.transforms=[];canvas.heights=[];
    for(const k of ['bodyParts','bodyMasks','headParts','face','turnPaint','tile','headScale','flashX'])delete canvas[k];
    this.angle=0;this.scaleX=1
   },
   canvas,translate(x,y){this.x=x;this.y=y},scale(x){this.scaleX=x},
   transform(...args){(canvas.transforms??=[]).push(args)},
   rotate(angle){this.angle=angle},
   drawImage(image,x,y,...crop){
    if(equipment.some(w=>w.flash?.includes(image)))canvas.flashX=this.x;
    if(Number.isInteger(image.index)){
     assert.equal(this.angle??0,0,'Keep the helmet aligned to its painted view');
     canvas.face??=[image.index,x,y];
     canvas.headMask=image.mask;
     (canvas.headParts??=[]).push([image.index,x,y,...crop]);
     canvas.headScale=this.scaleX;
     if(image.turn)canvas.turnPaint=image.paint;
     return
    }
    if(Number.isInteger(image.tile)){
     (canvas.bodyParts??=[]).push([image.tile,this.angle,x,y,...crop]);
     (canvas.bodyMasks??=[]).push(image.mask);
     canvas.tile=image.tile;canvas.mask=image.mask;canvas.flip=this.scaleX<0;
     return
    }
    canvas.layers.push(image);canvas.positions.push(this.x);(canvas.heights??=[]).push(this.y)
   },
   getImageData(){return {data:new Uint8ClampedArray([10,20,30,255,1,2,3,0,10,20,30,255])}},
   putImageData({data}){canvas.pixels=[...data]}
  },{get:(target,key)=>target[key]??(()=>{})});
  return context
 }
 globalThis.document={createElement:()=>surface().canvas};
 return {model,surface}
}

test('pilot damage follows current health across poses, healing and collapse',t=>{
 const {model}=playerCanvas(t);
 testMap(0);
 const pose=(hp,actor={},shot=-1)=>model(3,0,.5,false,shot,suit,1,1,{hp,...actor});
 const clean=pose(126),cut=pose(99),hit=pose(64),critical=pose(29);
 assert.equal(new Set([clean,cut,hit,critical]).size,4);
 assert.equal(pose(100),clean);
 assert.equal(pose(65),cut);
 assert.equal(pose(30),hit);
 assert.ok(!clean.mask);
 assert.equal(new Set([cut.mask.key,hit.mask.key,critical.mask.key]).size,3);
 for(const frame of [pose(10,{vx:4,vy:0}),pose(10,{vx:4,vy:0},1),pose(10,{hurt:.1}),
  pose(undefined,{lifetime:2,t:1})]){
  assert.equal(frame.mask.key,critical.mask.key)
 }
 assert.equal(pose(100,{immune:2}),clean)
});

test('pilot blood reaches the jaw only in views showing the face and clears on healing',t=>{
 const {model}=playerCanvas(t);
 testMap(0);
 for(const id of [1,4])for(let i=0;i<5;i++){
  const pose=hp=>model(id,i*Math.PI/4,0,false,-1,suit,1,1,{hp});
  const width=i===0||i===2?(id<4?320:80):120;
  const offset=pose(100).face[1];
  const chin=offset+20-i*4,jaw=[];
  let last=0;
  for(const hp of [90,50,10]){
   const {mask,headMask}=pose(hp);
   assert.equal(headMask.key,mask.key);
   const pixels=new Uint32Array(width*40).fill(0xff777777);
   pixels[9*width+offset+12]=0;
   headMask.draw({width,data:new Uint8ClampedArray(pixels.buffer)});
   assert.equal(pixels[9*width+offset+12],0);
   let count=0,drops=0;
   for(let y=0;y<40;y++)for(let x=offset;x<offset+40;x++){
    const color=pixels[y*width+x];
    if(!color||color===0xff777777)continue;
    count++;
    if(y>=30&&y<=36&&Math.abs(x-chin)<=4)drops++
   }
   assert.ok(count>last);
   jaw.push(drops);
   last=count
  }
  if(i<3)assert.ok(jaw[0]===0&&jaw[1]>0&&jaw[2]>jaw[1]);
  else assert.deepEqual(jaw,[0,0,0]);
  assert.ok(!pose(100).headMask)
 }
});

test('translucent runoff follows both legs from front and back, including running shots',t=>{
 const {model}=playerCanvas(t);
 testMap(0);
 for(const angle of [0,Math.PI]){
  const pose=(hp,step=0,shot=-1,vx=0)=>model(2,angle,step,false,shot,suit,1,1,{hp,vx,vy:0});
  function lowerBody(hp){
   const {mask,tile}=pose(hp);
   const pixels=new Uint32Array(160*128).fill(0xff000000);
   const shaded=new Uint32Array(pixels.length).fill(0xffffffff);
   for(const source of [pixels,shaded])mask.draw({data:new Uint8ClampedArray(source.buffer)},tile);
   // Even the intersections of two streaks retain some of the armor lighting.
   for(let i=0;i<pixels.length;i++)assert.notEqual(pixels[i],shaded[i]);
   return [-1,1].map(dir=>{
    let count=0;
    for(let y=72;y<115;y++)for(let x=1;x<50;x++){
     if(pixels[y*160+80+x*dir]!==0xff000000)count++
    }
    return count
   })
  }
  assert.deepEqual(lowerBody(80),[0,0]);
  const [left,right]=lowerBody(50);
  assert.ok(angle?left>0&&right===0:right>0&&left===0);
  assert.ok(lowerBody(15).every(count=>count>60));
  for(let i=0;i<8;i++){
   const frame=pose(15,i/2,1,4);
   assert.ok(frame.bodyMasks.length>=2);
   assert.ok(frame.bodyMasks.every(mask=>mask&&mask===frame.mask))
  }
 }
});

test('a one-pixel armor seam keeps its contrast under blood without a silhouette halo',t=>{
 const {model}=playerCanvas(t);
 testMap(0);
 const {mask,tile}=model(2,0,0,false,-1,suit,1,1,{hp:15});
 const center=38*160+91;
 function sample(value,neighbor=0xff808080){
  const pixels=new Uint32Array(160*128).fill(0xff808080);
  pixels[center]=0xff000000+value*0x10101;
  pixels[center+1]=neighbor;
  mask.draw({data:new Uint8ClampedArray(pixels.buffer)},tile);
  assert.equal(pixels[center]>>>24,255);
  return pixels[center]&255
 }
 const flat=sample(128);
 assert.notEqual(flat,128);
 assert.ok(flat-sample(108)>=16);
 assert.ok(sample(148)-flat>=16);
 assert.equal(sample(128,0),flat);
 assert.equal(sample(128,0x00ffffff),flat)
});

test('overlapping wound strokes blend once across bit boundaries and the last armor pixel',()=>{
 const ink=createBlood(1,()=>0).palette(0);
 const pixels=new Uint32Array(160*128);
 const image={data:new Uint8ClampedArray(pixels.buffer)};
 const spots=[-50,-50,0,0,0,0];
 const last=pixels.length-1;
 const points=[0,31,32,last];
 for(const i of points)pixels[i]=0x80000000;
 ink.wounds(image,1,spots,2,({streak})=>{
  for(let n=0;n<2;n++){
   for(const x of [0,31,32])streak(x,0,x,0,1,1);
   streak(158,127,158,127,1,1)
  }
 });
 for(const i of points){
  const color=i===31?ink.edge:ink.trail;
  const opacity=i===31?.75:.6;
  const expected=Uint8ClampedArray.of((color&255)*opacity,(color>>8&255)*opacity,(color>>16&255)*opacity,128);
  assert.deepEqual(image.data.slice(i*4,i*4+4),expected)
 }
 assert.equal(pixels[30],0);
 assert.equal(pixels[last-1],0)
});

test('body tiles recycle cold canvases without bleeding into fresh crops or evicting active poses',()=>{
 let created=0,cleared=0;
 const tile=tintedSprites({width:800},()=>{
  created++;
  return {
   canvas:{},clearRect(){cleared++;this.used=false},
   drawImage(){assert(!this.used);this.used=true},
   createImageData:()=>({data:new Uint8ClampedArray(4)}),
   getImageData:()=>({data:new Uint8ClampedArray([10,30,145,255])}),
   putImageData(){this.used=true}
  }
 },128,160,40);
 const first=tile(suit,0);
 for(let i=1;i<200;i++){
  tile(suit,1+i%79,{key:i,draw(){}});
  assert.equal(tile(suit,0),first)
 }
 assert.equal(created,96);
 assert(cleared>0)
});

test('the original helmet strip reuses clean pixels across all pilot colors',()=>{
 let reads=0;
 const tile=tintedSprites({width:320},()=>({
  canvas:{},drawImage(){},createImageData:()=>({data:new Uint8ClampedArray(4)}),
  getImageData(){reads++;return {data:new Uint8ClampedArray([0,0,145,255])}},
  putImageData({data}){this.canvas.red=data[0]}
 }),40);
 const colors=Array.from({length:32},(_,i)=>['#'+(16+i).toString(16)+'0000','#ffffff']);
 const strips=colors.map(paint=>tile(paint));
 for(const [i,strip] of strips.entries()){
  assert.equal(strip.red,16+i);
  assert.equal(tile(colors[i]),strip)
 }
 assert.equal(reads,1)
});

test('turn and profile strips reuse source rows and clear damage when a canvas is recycled',()=>{
 for(const width of [80,120]){
  let reads=0,created=0;
  const tile=tintedSprites({width:200},()=>{
   created++;
   return {canvas:{},drawImage(){},clearRect(){},
    getImageData(){reads++;return {data:new Uint8ClampedArray([0,0,145,255])}},
    createImageData:()=>({data:new Uint8ClampedArray(4)}),
    putImageData({data}){this.canvas.red=data[0]}
   }
  },40,width,0,width===120?80:0,1);
  for(let i=0;i<32;i++){
   const paint=['#'+(16+i).toString(16)+'0000','#ffffff'];
   const damage=i<16?{key:1,draw({data}){data[0]=255}}:null;
   assert.equal(tile(paint,i%8,damage).red,damage?255:16+i)
  }
  assert.equal(reads,8);assert.equal(created,16)
 }
});

test('pilot masks preserve the silhouette and share clean source pixels across stages and arenas',t=>{
 const blood=createBlood(1,()=>0);
 let theme=0,reads=0;
 const {model}=playerCanvas(t,()=>blood.palette(theme));
 const mask=hp=>model(1,Math.PI,0,false,-1,suit,1,1,{hp}).mask;
 const source=new Uint32Array(160*128).fill(0x80111111);
 // Leave transparent gaps across every plate.
 for(let i=0;i<source.length;i+=3)source[i]=0;
 const tile=tintedSprites({width:800},()=>({
  canvas:{},drawImage(){},clearRect(){},
  getImageData(){reads++;return {data:new Uint8ClampedArray(source.buffer.slice(0))}},
  createImageData(){return {data:new Uint8ClampedArray(source.byteLength)}},
  putImageData({data}){this.canvas.pixels=new Uint32Array(data.buffer.slice(0))}
 }),128,160,40);
 testMap(0);
 const levels=[85,50,10].map(mask);
 for(let i=0;i<80;i++){
  let count=0;
  for(const overlay of levels){
   const {pixels}=tile(suit,i,overlay);
   let changed=0;
   for(let j=0;j<pixels.length;j++)if(pixels[j]!==source[j]){
    assert.equal(pixels[j]>>>24,128);
    assert.ok(source[j]);
    changed++
   }
   assert.ok(changed>count,'Additional damage on tile '+i);
   count=changed
  }
  assert.deepEqual(tile(suit,i).pixels,source)
 }
 assert.equal(reads,80);
 const red=tile(suit,79,mask(10));
 testMap(++theme);
 const blue=tile(suit,79,mask(10));
 assert.notDeepEqual(blue.pixels,red.pixels);
 assert.equal(reads,80)
});

test('crowded fights reuse a bounded pool of pose canvases and retain a frequently drawn pilot',t=>{
 const {model}=playerCanvas(t);
 testMap(0);
 const draw=id=>model(id,0,0,false,-1,suit);
 const first=draw(0),surfaces=new Set([first]);
 for(let i=1;i<=360;i++){
  const c=draw(i);
  surfaces.add(c);
  assert.equal(c.headParts.length,1);
  assert.equal(c.headParts[0][0],i<4?-1:i-4);
  assert.equal(draw(0),first)
 }
 assert.equal(surfaces.size,160)
});

test('pilot recovery reuses identical poses without merging flashes, pumps, shells or swings',t=>{
 const {model}=playerCanvas(t);
 testMap(0);
 const pose=(gun,shot,side=1)=>model(1,Math.PI/8,1,false,shot,suit,gun,side);
 for(const gun of [1,2,3,4,5]){
  assert.notEqual(pose(gun,1),pose(gun,2));
  assert.notEqual(pose(gun,5),pose(gun,6));
  assert.equal(pose(gun,6),pose(gun,7));
  assert.notEqual(pose(gun,7),pose(gun,8));
  for(let shot=9;shot<16;shot++)assert.equal(pose(gun,8),pose(gun,shot));
  assert.notEqual(pose(gun,15),pose(gun,-1))
 }
 assert.notEqual(pose(5,9,-1),pose(5,9,1));
 assert.notEqual(pose(0,6),pose(0,7));
 assert.notEqual(pose(0,12),pose(0,13));
 assert.notEqual(pose(6,10),pose(6,11))
});

test('all avatars have 16 distinct armor and helmet views independent of the weapon',t=>{
 const {model}=playerCanvas(t);
 testMap(0);
 const extra=JSON.parse(readFileSync('image-assets/avatars/roster.json')).characters;
 for(let id=0;id<4+extra.length;id++){
  const bodies=new Set(),helmets=new Set();
  const draw=turn=>model(id,turn*Math.PI/8,0,false,-1,suit);
  for(let view=0;view<16;view++){
   const pose=draw(view);
   const column=[0,0,1,1,2,3,3,4,4][Math.min(view,16-view)];
   assert.equal(draw(view-.499),pose);
   assert.equal(draw(view+.499),pose);
   assert.equal(draw(view-16),pose);
   assert.notEqual(draw(view+.501),pose);
   assert.equal(pose.tile,column);
   assert.equal(pose.flip,view>0&&view<8);
   bodies.add(JSON.stringify([pose.flip,pose.bodyParts]));
   helmets.add(JSON.stringify([pose.flip,pose.headParts]));
   assert.equal(pose.bodyParts.length,1);
   assert.equal(pose.headParts.length,1);
   const base=column===0||column===2,profile=column===2;
   const [strip,start]=base?(id<4?[-1,(id+(profile?4:0))*40]:[id-4,profile?40:0])
    :[id,{1:0,3:40,4:80}[column]];
   if(!base)assert.equal(pose.turnPaint,suit);
   for(const [index,x,y,width] of pose.headParts){
    assert.equal(index,strip);
    assert.equal(y,0);
    assert.ok(x>=start&&width>0&&x+width<=start+40)
   }
   if(column>0&&column<4)assert.equal(pose.headScale,-1)
  }
  assert.equal(bodies.size,16);
  assert.equal(helmets.size,16)
 }
});

test('human and AI pilots run through eight poses per cycle in every direction',t=>{
 const {model}=playerCanvas(t);
 testMap(1);
 for(const [id,peer] of [[1,'human'],[12,'pilot:1']]){
  for(let view=0;view<16;view++){
   const actor={peer,vx:4.65,vy:0};
   const draw=(step,air=false)=>model(id,view*Math.PI/8,step,air,-1,suit,1,1,actor);
   const frames=Array.from({length:8},(_,i)=>draw(i/2));
   assert.equal(new Set(frames).size,8);
   assert.equal(new Set(frames.map(c=>JSON.stringify(c.bodyParts))).size,8);
   for(const [i,frame] of frames.entries()){
    assert.equal(draw(4+i/2),frame);
    assert.equal(draw(i/2+.499),frame);
    assert.equal(frame.bodyParts.length,i%2===0?1:3);
    for(const [,angle,,,w,h,,,dw,dh] of frame.bodyParts){
     assert.equal(angle??0,0);
     // A full tile includes the fixed half-facing projection. Cutout
     // poses apply the same projection once around the assembled body.
     assert.equal(dw,i%2===0&&view%2?148:w);
     assert.equal(h,dh)
    }
    assert.deepEqual(frame.face,frames[0].face)
   }
   assert.equal(draw(.5,true),draw(1.5,true));
   actor.vx=0;
   assert.equal(draw(.5),draw(1.5));
   assert.ok(!frames.includes(draw(.5)))
  }
 }
});

test('running shots preserve the stride below the firing chest and never skew the gun',t=>{
 const {model}=playerCanvas(t);
 testMap(0);
 for(let turn=0;turn<16;turn++){
  const pose=(step,shot)=>model(1,turn*Math.PI/8,step,false,shot,suit,0,1,{vx:5,vy:0});
  for(let i=0;i<8;i++){
   const shot=pose(i/2,1),walk=pose(i/2,-1);
   assert.equal(Math.floor(shot.tile/5),4);
   assert.equal(shot.bodyParts[0][0],walk.bodyParts[0][0]);
   assert.equal(shot.transforms?.length??0,0)
  }
 }
});

test('head-on pilot flashes line up with the grip and profile shots point to the correct side',t=>{
 const {model}=playerCanvas(t);
 testMap(0);
 for(const gun of slots.filter(k=>k!==6))for(const hand of gun===5?[-1,1]:[1]){
  for(const turn of [-4,-1,0,1,4]){
   const pose=model(0,turn*Math.PI/8,1,false,1,suit,gun,hand,{vx:2,vy:0});
   const grip=pose.positions[pose.layers.indexOf(sideWeapon(gun,1,0,hand))];
   assert.equal(Math.sign(pose.flashX-grip),turn===0?0:-Math.sign(turn))
  }
 }
});

test('pickups and projected players use the same weapon art and alternate the dual pistols',t=>{
 const {model,surface}=playerCanvas(t);
 const art=testMap(0);
 const walk=(step,air=false)=>model(2,0,step,air,-1,suit,1,1,{vx:1,vy:0});
 assert.equal(walk(0).width/walk(0).height,modelAspect);
 assert.equal(walk(0),walk(4));
 assert.deepEqual([0,1,2,3].map(i=>walk(i).tile),[60,5,65,10]);
 // A newer idle packet must not stop a stride still playing on screen.
 const running={vx:5,vy:0},idle={vx:0,vy:0};
 assert.equal(model(2,0,1.2,false,-1,suit,1,1,idle,running),walk(1));
 assert.equal(model(2,0,1.2,false,-1,suit,1,1,running,idle).tile,0);
 assert.equal(model(2,0,1.2,false,-1,suit,1,1,{hurt:.1},running).tile,30);
 assert.equal(walk(0,true).tile,15);
 assert.equal(model(2,0,0,false,1,suit).tile,20);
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
  frames.forEach(f=>{
   assert(f.width>idle.width*2);
   const sources=f.layers[0].layers.at(-1).layers;
   const profile=art.profiles[slots.indexOf(gun)];
   assert.deepEqual(sources,gun===5?[art.spite,profile]:[profile])
  })
 }
 const left=model(2,0,1,false,1,suit,5,-1);
 const right=model(2,0,1,false,1,suit,5,1);
 // Recoil shifts depth order. Compare the projected attachment points.
 for(const pose of [left,right]){
  const side=pose===left?-1:1;
  assert.equal(pose.layers.length,3);
  assert.ok(pose.layers.includes(equipment[5].flash[1]));
  assert.ok(pose.layers.includes(sideWeapon(5,-1,0,-side)));
  assert.ok(pose.layers.includes(sideWeapon(5,1,0,side)))
 }
 const firingX=pose=>pose.positions[pose.layers.indexOf(sideWeapon(5,1,0,pose===left?-1:1))];
 assert.ok(firingX(left)<left.width/2);
 assert.ok(firingX(right)>right.width/2);

 // The windup, strike, extension and return have different drawings.
 const blade=sideWeapon(6);
 const ready=model(2,0,1,false,-1,suit,6),cut=model(2,0,1,false,4,suit,6);
 assert.deepEqual(ready.layers,[blade]);
 for(let turn=0;turn<16;turn++){
  const swing=shot=>model(2,turn*Math.PI/8,1,false,shot,suit,6);
  assert.deepEqual([0,4,7,11].map(shot=>swing(shot).layers[0]),art.cuts.slice(1));
  assert.deepEqual([0,4,7,11].map(shot=>Math.floor(swing(shot).tile/5)),[4,5,5,15]);
  assert.deepEqual(swing(15).layers,[blade])
 }
 assert.equal(cut.tile,25);
 assert.ok(ready.positions[0]>cut.positions[0]);
 const prior=walk(0);
 testMap(1);
 assert.notEqual(walk(0),prior);
 assert.notEqual(sideWeapon(6),blade)
});

test('players face their target, flinch, recover and collapse across all 16 aim angles',t=>{
 const {model}=playerCanvas(t);
 testMap(2);
 const pose=(angle,actor,shot=-1,air=false)=>model(2,angle,0,air,shot,suit,1,1,actor);
 const hit={hurt:.12,hitAngle:1.5};
 const ready=pose(0,{});
 assert.equal(pose(0,{hurt:0}),ready);
 assert.equal(pose(0,{...hit,immune:1}),ready);
 assert.equal(pose(0,{...hit,hurt:-.15}),ready);
 assert.equal(pose(0,hit).flip,true);
 assert.equal(pose(0,{...hit,hitAngle:-1.5}).flip,false);
 assert.equal(pose(0,{...hit,hitAngle:0}).tile,30);
 assert.ok(pose(0,hit,1,true).layers.includes(sideWeapon(1,1)));
 for(let i=0;i<16;i++){
  const angle=i*Math.PI/8;
  const [idle,impact,brace,recover]=[{},hit,{...hit,hurt:-.02},{...hit,hurt:-.1}].map(actor=>pose(angle,actor));
  assert.deepEqual([idle,impact,brace,recover].map(c=>Math.floor(c.tile/5)),[0,14,7,15]);
  if(i%2===0){
   assert.equal(idle.tile,[0,1,2,3,4,3,2,1][i/2]);
   assert.equal(idle.flip,i>0&&i<8)
  }
  const fall=age=>pose(angle,{...hit,lifetime:8,t:8-age});
  const frames=[0,.25,.4,.55,.75].map(fall);
  for(const pose of [impact,brace,recover,...frames.slice(0,4)])assert.deepEqual(pose.face,idle.face);
  assert.equal(frames[4].face,undefined);
  assert.deepEqual(frames.map(c=>Math.floor(c.tile/5)),[6,8,9,10,11]);
  const sequence=fallTicks.map(tick=>fall(tick/30));
  const poses=sequence.map(c=>JSON.stringify(c.bodyParts));
  assert.equal(new Set(poses).size,9);
  for(const [j,c] of sequence.entries()){
   assert.equal(c.bodyParts.length,j===3||j===5?2:1);
   for(const [,angle,x,y,w,h,dx,dy,dw,dh] of c.bodyParts){
    assert.equal(angle??0,0,'The pilot must not roll as a single sprite');
    assert.equal(w,dw);
    assert.equal(h,dh)
   }
   if(j===5)assert.deepEqual(c.bodyParts.map(([tile])=>Math.floor(tile/5)),[10,9]);
   assert.equal(c.transforms?.length??0,0);
   assert.equal(fall((fallTicks[j]+1)/30),c)
  }
  assert.equal(fall(.699),sequence[7]);
  assert.equal(fall(.7),sequence[8]);
  assert.equal(fall(7.9),frames[4]);
  assert.ok(frames.every(c=>c.layers.includes(sideWeapon(1))))
 }
});

test('fallen pilots release each weapon, bounce once and leave it at rest',t=>{
 const {model}=playerCanvas(t);
 testMap(2);
 for(const gun of slots){
  const drop=tick=>model(3,0,0,false,-1,suit,gun,1,{lifetime:10,t:10-tick/30});
  const first=drop(0),impact=drop(11),bounce=drop(14),rest=drop(21);
  assert.ok(first.heights.every(y=>y<80));
  assert.equal(impact.heights.at(-1),112);
  assert.ok(bounce.heights.at(-1)<112);
  assert.deepEqual(rest.positions,gun===5?[57,135]:[135]);
  assert.ok(rest.heights.every(y=>y===112));
  assert.equal(drop(90),rest);
  if(gun===5){
   assert.ok(impact.heights[0]<112);
   assert.equal(drop(13).heights[0],112)
  }
 }
});

test('fire warnings keep their radius and elevated cues as the fuse closes',async()=>{
 const {createPowerEffects}=await import('../src/power-effects.js');
 const palette=Object.fromEntries(powers.map(kind=>[kind,{color:'#abcdef'}]));
 const fireball=Array.from({length:11},()=>({})),steam=Array.from({length:8},()=>({}));
 const art=createPowerEffects((width,height)=>({canvas:{width,height},fillRect(){}}),palette,{fireball,steam});
 const rule={radius:1.28,delay:.86,duration:2.45,height:1};
 function frame(kind,age,compact){
  const radii=[],sprites=[];
  function segment(last,x,y,z){
   if(last)radii.push(Math.hypot(x-3,y-4));
   return {x,y,z}
  }
  const project=(point,z,h,img,options)=>sprites.push({point,z,h,img,...options});
  art.projectFire({kind,x:3,y:4,z:0,age},rule,segment,project,compact,1);
  return {radii,sprites}
 }
 for(const compact of [false,true]){
  for(const remaining of [.8,.2]){
   const {radii,sprites}=frame('thurible',-rule.delay*remaining,compact);
   assert(Math.abs(Math.max(...radii)-rule.radius)<1e-8);
   assert(Math.abs(Math.min(...radii)-rule.radius*remaining)<1e-8);
   assert(sprites.some(s=>s.img&&s.z>.4),'the fuse stays visible above the floor');
  }
  const mortar=frame('foreman',.15,compact).sprites;
  assert(mortar.some(s=>fireball.includes(s.img))&&mortar.some(s=>steam.includes(s.img)));
  assert(mortar.some(s=>s.fragment)&&!mortar.some(s=>s.img===art.cinder(1)));
  assert(!frame('foreman',-.1,compact).sprites.some(s=>fireball.includes(s.img)));
  const pool=frame('thurible',.6,compact).sprites;
  assert(pool.some(s=>s.img===art.cinder(1)));
  assert(pool.some(s=>s.img===art.cinder(1,1)));
  assert.notEqual(art.cinder(1),art.cinder(1.1));
  assert.notEqual(art.slamFlame(1),art.cinder(1));
  assert.notEqual(art.slamFlame(1),art.slamFlame(1.1));
  assert.equal(art.slamFlame(0),art.slamFlame(12/18));
  assert(!pool.some(s=>s.pillar));
  assert(frame('high-judge',.1,compact).sprites.some(s=>s.pillar&&s.h===rule.height));
 }
});

test('drop overlays animate distinct shapes, balance canvas state and mask the arena for Phantom',async()=>{
 const {createPowerEffects}=await import('../src/power-effects.js');
 const kinds=['OVERDRIVE','PHANTOM','VAMPIRE','HASTE','FROSTBITE'];
 const powers=Object.fromEntries(kinds.map(kind=>[kind,{color:'#abcdef'}]));
 let ops=[],depth=0;
 const surface=(width,height)=>new Proxy({
  canvas:{width,height},save(){depth++},restore(){depth--;assert(depth>=0)},
  createRadialGradient(){return {addColorStop(_,color){assert(color.startsWith('#abcdef'))}}}
 },{get:(g,k)=>g[k]??((...args)=>{
  assert(args.every(n=>typeof n!=='number'||Number.isFinite(n)));
  ops.push([k,...args])
 })});
 const art=createPowerEffects(surface,powers),g=surface(640,310);
 function frame(kind,time){
  ops=[];art.overlay(g,kind,640,310,time,time,false);assert.equal(depth,0);
  return ops
 }
 const shapes=new Set();
 for(const kind of kinds){
  assert(art.marks[kind]);
  const early=frame(kind,.1),late=frame(kind,.8);
  assert.notDeepEqual(early,late);
  shapes.add(early.map(([op])=>op).join(','))
 }
 assert.equal(shapes.size,kinds.length);
 ops=[];const suit={};art.cloak(g,suit,120,100,45,75,.25);
 const images=ops.filter(([op])=>op==='drawImage').map(([,image])=>image);
 assert.deepEqual(images.slice(0,-2),[g.canvas]);
 assert.equal(images.at(-2),suit);
 assert.notEqual(images.at(-1),suit);assert.equal(depth,0)
});

const powers=['BERSERK','OVERDRIVE','VAMPIRE','PHANTOM','HASTE','FROSTBITE'];
test('pilot auras trace each pose in the power color without painting over the suit',async()=>{
 const {createPowerEffects}=await import('../src/power-effects.js');
 const palette=Object.fromEntries(powers.map((kind,i)=>[kind,{color:'#ab12c'+i}]));
 const passes=[],rims=[],sparks=[];
 let depth=0;
 const surface=(width,height)=>({
  canvas:{width,height},clearRect(){},
  drawImage(img){passes.push([this.globalCompositeOperation,img])},
  fillRect(){if(this.globalCompositeOperation==='source-in')rims.push(this.fillStyle)}
 });
 const art=createPowerEffects(surface,palette);
 const g={
  save(){depth++},restore(){depth--},
  drawImage(mask,...bounds){
   assert.notEqual(mask,pose);assert(bounds.every(Number.isFinite));
   assert.equal(this.filter,'none');assert.equal(this.shadowColor,rims.at(-1));
   assert(this.shadowBlur>0&&this.globalAlpha>0&&this.globalAlpha<=1)
  },
  fillRect(...box){assert(box.every(Number.isInteger));sparks.push([this.fillStyle,...box])}
 };
 const pose={};
 for(const kind of powers){
  const draw=(img,t)=>art.aura(g,img,kind,320,155,90,60,t);
  passes.length=sparks.length=0;
  draw(pose,0);
  assert.equal(rims.at(-1),palette[kind].color);
  assert.deepEqual(passes.at(-1),['destination-out',pose]);
  const count=passes.length,first=sparks.splice(0);
  draw(pose,.25);assert.equal(passes.length,count);
  assert(sparks.length>0&&sparks.every(([color])=>color===palette[kind].color));
  assert.notDeepEqual(first,sparks);
  draw({},.5);assert(passes.length>count);
  assert.equal(depth,0)
 }
});
test('collectibles have distinct transparent atlas cells and matching color rims',()=>{
 const bytes=readFileSync('src/collectibles.webp');
 assert.equal(bytes.toString('ascii',8,16),'WEBPVP8X');
 assert(bytes[20]&16);
 const w=bytes.readUIntLE(24,3)+1,h=bytes.readUIntLE(27,3)+1;
 const sheet={},cells=new Set();
 const surface=(width,height)=>({
  canvas:{width,height},
  drawImage(src,x,y,cw,ch){
   if(src!==sheet){this.canvas.cell=src.cell;return}
   assert(x>=0&&y>=0&&x+cw<=w&&y+ch<=h);
   this.canvas.cell=Math.floor((y+ch/2)/192)*4+Math.floor((x+cw/2)/192);
   cells.add(this.canvas.cell)
  },
  fillRect(){this.canvas.rim=this.fillStyle}
 });
 const colors=['red','cyan','orange','violet','green','gold'];
 const catalog=Object.fromEntries(powers.map(color=>[color,{color}]));
 const loot=collectibleArt(surface,sheet,colors,catalog,{h:'red',a:'blue'});
 assert.equal(cells.size,16);
 assert.deepEqual([loot.h,loot.a,...loot.ammo,...powers.map(k=>loot.orbs[k])].map(a=>a.cell),
  Array.from({length:14},(_,i)=>i));
 assert.deepEqual(loot.ammo.map(a=>a.rim),colors);
 assert.deepEqual(powers.map(k=>loot.orbs[k].rim),powers);
 assert.deepEqual([loot.plate.cell,loot.kit.cell],[14,15])
});

const handArt={kit:{src:'kit'},plate:{src:'plate'},
 ammo:Array.from({length:6},(_,i)=>({src:'pack'+i,width:120,height:160}))};
function powerView(gun,kind){
 const layers=new Set(),balance=new Map();
 function context(width,height){
  const ctx=new Proxy({canvas:{width,height},
   drawImage(src){if(src.src)layers.add(src.src);else this.canvas.src=src},
   getImageData(){return {data:[]}},createLinearGradient(){return {addColorStop(){}}},
   createRadialGradient(){return {addColorStop(){}}},
   save(){balance.set(ctx,(balance.get(ctx)||0)+1)},
   restore(){assert(balance.get(ctx)>0);balance.set(ctx,balance.get(ctx)-1)}
  },{get:(target,key)=>target[key]??(()=>{})});
  return ctx
 }
 const draw=createWeaponView(context,handArt),g=context(640,310);
 const cue=kind?Object.freeze({kind,gun,color:'#55caff',elapsed:0}):null;
 return (t,extra={},motion=flightAt(t),event=cue)=>{
  layers.clear();
  const p={gun,deaths:0,burst:-1,ammo:Array(6).fill(2),mag:Array(6).fill(2),...extra};
  const tip=draw(g,p,suit,158,0,320,313,1,()=>{},p.gun,motion,1,event);
  for(const depth of balance.values())assert.equal(depth,0);
  assert(Number.isFinite(tip.x)&&Number.isFinite(tip.y));
  return {tip,layers:[...layers]}
 }
}
test('six distinct pickup gestures settle on every weapon and map without an extra dual hand',()=>{
 for(const map of arenas.keys()){
  const art=testMap(map);
  for(const gun of slots){
   const signatures=new Set();
   for(const kind of powers){
    const render=powerView(gun,kind),idle=powerView(gun);
    render(0);
    const pose=render(.163);
    signatures.add(JSON.stringify(pose.tip));
    assert.equal(pose.layers.includes(art.reload[0])||pose.layers.includes(art.reload[5]),gun!==5);
    for(let i=11;i<48;i++){
     const {tip}=render(i/60);
     if(gun!==6)assert(tip.y>158+12)
    }
    assert.deepEqual(render(.82),idle(.82));
    assert.deepEqual(render(1),idle(1))
   }
   assert.equal(signatures.size,powers.length)
  }
 }
});
test('a pickup yields to combat, jumps, switches and Shake settings without resuming',()=>{
 testMap(0);
 for(const kind of powers)for(const action of ['fire','charge','reload','air','switch','flinch','dead','disabled']){
  const gun=action==='charge'?3:1;
  const render=powerView(gun,kind),idle=powerView(gun);
  const extra={fire:{burst:.08},charge:{charge:.3},reload:{mag:Array(6).fill(0),cool:.67},
   air:{air:true,vz:6},switch:{gun:2},flinch:{flinch:{age:.08,power:1,angle:1}},dead:{dead:1},disabled:{}}[action];
  const motion=action==='disabled'?null:flightAt(.15);
  render(0);idle(0);
  assert.deepEqual(render(.15,extra,motion),idle(.15,extra,motion));
  assert.deepEqual(render(.25),idle(.25));
 }
});
test('a late pickup starts partway through and cannot replay after Shake is re-enabled',()=>{
 testMap(0);
 const cue={gun:1,kind:'VAMPIRE',color:'#c153ff',elapsed:.25};
 const render=powerView(1),idle=powerView(1);
 const at=(t,event=cue,motion=flightAt(t))=>render(t,{},motion,event);
 assert.equal(at(8).tip.pickupAge,.25);
 assert.equal(at(8.25).tip.pickupAge,.5);
 assert.deepEqual(at(8.6),idle(8.6));
 assert.deepEqual(at(9),idle(9));
 const next={...cue,elapsed:0};
 assert.deepEqual(at(10,next,null),idle(10,{},null));
 assert.deepEqual(at(10.1,next),idle(10.1));
 assert.equal(at(11,{...next}).tip.pickupAge,0)
});

test('supply gestures show the collected item across every map and loadout, then settle',()=>{
 for(const map of arenas.keys()){
  const art=testMap(map);
  for(const gun of slots){
   const signatures=new Set();
   for(const [item,hand] of [[-1,0],[-2,5],[0,2],[1,1],[2,4],[3,7],[4,3],[5,6]]){
    const kind=item===-1?'health':item===-2?'armor':'ammo';
    const extra={supplyPickup:{gun,kind,item,elapsed:0}};
    const render=powerView(gun),idle=powerView(gun);
    render(0,extra);idle(0);
    const t=.14+(gun===5?.081:0),pose=render(t,extra);
    if(kind==='ammo'&&item!==gun){
     const normal=idle(t);
     assert.deepEqual(pose.tip,normal.tip);
     assert.deepEqual(pose.layers,[...normal.layers,'pack'+item])
    }else assert(pose.layers.includes(art.reload[hand]));
    if(item<0)assert(pose.layers.includes(item===-1?'kit':'plate'));
    signatures.add(JSON.stringify(pose.tip));
    if(gun!==6)assert(pose.tip.y>158);
    assert.deepEqual(render(.61,extra),idle(.61))
   }
   assert.equal(signatures.size,gun===6?3:4)
  }
 }
});
test('raised pickup cuffs extend behind the lowered HUD, including the power-up layer',()=>{
 const art=testMap(0),clip=360-550*201/2111*.22;
 const edges=new Map();
 // Track vertical bounds in the 310px view. The free hand translates
 // and scales independently of the weapon's rotation.
 function surface(width,height){
  let y=0,scale=1;
  const stack=[];
  return new Proxy({canvas:{width,height},
   save(){stack.push([y,scale])},restore(){[y,scale]=stack.pop()},
   translate(x,dy){y+=scale*dy},scale(x,sy){scale*=sy},
   transform(a,b,c,d,x,dy){y+=scale*dy;scale*=d},
   getImageData(){return {data:[]}},
   createLinearGradient(){return {addColorStop(){}}},
   createRadialGradient(){return {addColorStop(){}}},
   drawImage(image,...args){
    if(args.length===2){this.canvas.source=image;return}
    const source=image.source;
    if(!art.reload.includes(source)&&source!==art.cuts[0])return;
    const [,top,,h]=args.slice(-4);
    const edge=Math.min(height,y+scale*(top+h));
    edges.set(source,Math.max(edges.get(source)??0,edge))
   }
  },{get:(target,key)=>target[key]??(()=>{})})
 }
 const g=surface(550,360);
 for(const [kind,gun,hand] of [
  ['health',1,0],['armor',1,5],...ammoHands.map((hand,gun)=>['ammo',gun,hand]),
  ['VAMPIRE',6,0],['OVERDRIVE',1,5],['BERSERK',6,0],['HASTE',1,5],
  ['PHANTOM',6,0],['FROSTBITE',1,0]
 ]){
  const draw=createWeaponView(surface,handArt);
  const event={kind,gun,item:gun,elapsed:0,color:'#55caff'},power=powers.includes(kind);
  const player={gun,burst:-1,ammo:Array(6).fill(2),mag:Array(6).fill(2),supplyPickup:power?null:event};
  for(let frame=0;frame<=(power?15:10);frame++){
   const now=frame/20;
   edges.clear();
   draw(g,player,suit,158,0,275,313,1,()=>{},gun,{...flightAt(now),w:550},1,power?event:null);
   if(frame===(gun===5?4:3))assert(edges.has(art.reload[hand]),kind+' hand');
   for(const [source,edge] of edges){
    // The railgun's other fist attaches to a separate bronze sleeve.
    if(gun===3&&source===art.reload[5])continue;
    assert(edge>=clip,kind+' cuff, gun '+gun+' at '+now)
   }
  }
 }
});

test('supply motions yield immediately and stay cancelled until a fresh pickup',()=>{
 testMap(0);
 for(const action of ['fire','charge','reload','dash','switch','flinch','dead','disabled']){
  const gun=action==='charge'?3:1;
  const render=powerView(gun),idle=powerView(gun);
  const supplyPickup={gun,item:-2,kind:'armor',elapsed:0};
  const extra={fire:{burst:.08},charge:{charge:.3},reload:{mag:Array(6).fill(0),cool:.67},
   dash:{dash:{t:.12,x:1,y:0}},switch:{gun:2},flinch:{flinch:{age:.08,power:1,angle:1}},dead:{dead:1},disabled:{}}[action];
  const motion=action==='disabled'?null:flightAt(.15);
  render(0,{supplyPickup});idle(0);
  assert.deepEqual(render(.15,{...extra,supplyPickup},motion),idle(.15,extra,motion));
  assert.deepEqual(render(.25,{supplyPickup}),idle(.25));
  assert.notDeepEqual(render(1,{supplyPickup:{...supplyPickup,elapsed:.14}}),idle(1))
 }
});

test('grappling reuses the tinted open hand and fist without rendering a third hand',()=>{
 const draw=createWeaponView((width,height)=>{
  const canvas={width,height};
  return {canvas,drawImage(source){canvas.source=source},getImageData(){return {data:[]}},putImageData(){}}
 });
 const layers=[];
 const g=new Proxy({drawImage(image){layers.push(image.source)}},{get:(target,key)=>target[key]??(()=>{})});
 for(const id of arenas.keys()){
  const art=testMap(id);
  for(const gun of slots)for(const age of [.12,.45]){
   const player={gun,ammo:Array(6).fill(1),air:true,hook:{fixed:true},cable:{age,cast:.24},burst:-1};
   layers.length=0;
   const tip=draw(g,player,suit,158,0,320,313,1,()=>{},gun,flightAt(2,gun));
   assert.equal(tip.glove.source,art.reload[age<.2?0:5]);
   assert(!layers.includes(art.spiteHand));
   assert.deepEqual(layers.filter(sprite=>art.reload.includes(sprite)),gun===3?[art.reload[5]]:[])
  }
 }
});

test('both Glory Kill cuts split the frontal sprite on every map and tier',()=>{
 for(let map=0;map<arenas.length;map++){
  const art=testMap(map),bronze={};
  let leather;
  const draw=createWeaponView((width,height)=>new Proxy({
   canvas:{width,height},drawImage(src,...args){
    if(src===bronze){
     if(leather)assert.equal(this.canvas,leather,'Reuse the same sleeve across all poses');
     leather=this.canvas;
     assert(args.every(Number.isFinite))
    }else this.canvas.src=src
   },
   createLinearGradient(){return {addColorStop(){}}},
   getImageData(){return {data:[]}},putImageData(){}
  },{get:(target,key)=>target[key]??(()=>{})}),{},bronze);
  const blood=createBlood(1,()=>0);
  function render(tier,age,move,landed=age>=.38,shake=true,angle=move==='slice'?.34:-1){
   const ink=blood.palette(arenas[map].theme);
   const rotations=[];
   const layers=[],poses=[],tiles=[],debris=[];let depth=0,rings=0,strokes=0,glows=0;
   let jolt=false,sleeves=0,blade,scale=1,tx=0,ty=0,body;
   const stack=[];
   const g=new Proxy({
    imageSmoothingEnabled:true,
    save(){stack.push([this.imageSmoothingEnabled,scale,tx,ty]);depth++},
    restore(){[this.imageSmoothingEnabled,scale,tx,ty]=stack.pop();depth--;assert(depth>=0)},
    translate(x,y){assert(Number.isFinite(x+y));poses.push([x,y]);tx+=x*scale;ty+=y*scale},
    scale(x,y){assert.equal(x,y);scale*=x},
    transform(a,b,c,d,x,y){
     assert([a,b,c,d,x,y].every(Number.isFinite));
     if(a>1)jolt=true
    },
    fillRect(...box){
     if(depth!==1||this.fillStyle!==ink.rim)return;
     assert(box.every(v=>Number.isInteger(v)&&v%3===0),'Impact spray stays on the pixel grid');
     assert(box[2]>0&&box[3]>0);
     debris.push(box)
    },
    drawImage(image,...args){
     assert(args.every(Number.isFinite));
     if(image===leather){
      sleeves++;
      assert.equal(this.imageSmoothingEnabled,true);
      const span=-args[0];
      assert(span>=50&&span<=72);
      assert(Math.abs(args[2]/args[3]-leather.width/leather.height)<1e-6,'Preserve sleeve proportions');
     }else if(image.src){
      layers.push(image.src);
      if(art.cuts.includes(image.src)){
       // The cuff translation follows the hand origin in arm().
       const [x,y]=poses.at(-2);
       blade=x*Math.cos(angle)+y*Math.sin(angle)
      }
      assert.equal(this.imageSmoothingEnabled,true);
      const width=args[2];
      if(art.reload.includes(image.src))assert(width>=100&&width<=130,'Keep fists near the gameplay glove size');
      else assert(width<=205,'Keep blade hands in proportion');
     }else{
      assert.equal(image,art.hurt(tier).sheet);
      assert.equal(this.imageSmoothingEnabled,false,'Keep monster pixels sharp during Glory Kills');
      if(!landed)body=[tx+args[4]*scale,ty+args[5]*scale,args[6]*scale,args[7]*scale];
      tiles.push(args)
     }
    },
    rotate(a){assert(Number.isFinite(a));rotations.push(a)},
    ellipse(){rings++},stroke(){strokes++}
   },{get:(target,key)=>target[key]??(()=>{})});
   draw.execute(g,art,suit,tier,640,310,age,{landed,move,angle},shake,()=>glows++,ink);
   assert.equal(depth,0);
   assert.equal(g.imageSmoothingEnabled,true);
   assert.equal(sleeves,layers.length);
   return {layers,poses,tiles,rings,strokes,glows,debris,jolt,rotations,blade,body}
  }
  for(let tier=1;tier<=5;tier++){
   for(const move of ['slice','cleave']){
    assert(render(tier,.18,move).layers.includes(art.reload[0]));
    const windup=render(tier,.28,move),impact=render(tier,.4,move);
    // Compare equal 40 ms windows along the actual direction of each cut.
    const at=t=>render(tier,t,move,t>=.38,false).blade;
    const contact=at(.38),resisted=contact-at(.42);
    assert.equal(at(.419),contact);
    assert(resisted>0,'The blade keeps moving under load');
    assert(at(.34)-contact>5*resisted,'The blade catches on impact');
    assert(at(.48)-at(.52)>4*resisted,'The blade accelerates out of the cut');
    assert.equal(impact.blade,at(.4),'Camera shake must not drive the swing');
    assert.notDeepEqual(impact.poses,windup.poses);
    assert(impact.layers.includes(art.reload[5]));
    const sweep=[.18,.28,.4,.48,.5,.56].flatMap(t=>render(tier,t,move).layers)
     .filter(layer=>art.cuts.includes(layer));
    assert(new Set(sweep).size>=3,'A close-up cut must change the weapon drawing');
    assert(impact.jolt&&!render(tier,.4,move,true,false).jolt);
    assert(impact.debris.length>50);
    assert.notDeepEqual(impact.poses,render(tier,.5,move).poses);
    assert.equal(impact.layers.includes(art.cuts[1]),move==='cleave');
    assert.equal(impact.layers.includes(art.cuts[2]),move==='slice');
    const {X,Y,s}=draw.executionFrame(art,tier,640,310);
    const bounds=[X-s*160/256,Y-s/2,s*160/128,s];
    for(const age of [.24,.28,.315,.345,.379,.5]){
     const held=render(tier,age,move,false);
     assert.equal(held.tiles.length,1);
     assert.deepEqual(held.tiles[0],impact.tiles[0],'Hold the stunned painting until confirmed impact');
     assert(held.body.every((v,i)=>Math.abs(v-bounds[i])<1e-8),'Keep the same position and scale through the windup')
    }
    assert.equal(impact.tiles.length,2);
    for(const tile of impact.tiles){
     assert.equal(tile[0],9*160);
     assert.deepEqual(tile.slice(2,4),[160,128])
    }
    if(move==='slice'){
     const reverse=render(tier,.4,move,true,true,-.42);
     assert.equal(reverse.rotations.filter(a=>a===-.42).length,2,'Cut plane and flash');
     assert.equal(reverse.rotations.filter(a=>a===.42).length,2,'Both sprites undo the tilt');
     assert.notDeepEqual(reverse.poses,impact.poses);
     assert.notDeepEqual(reverse.debris,impact.debris)
    }
    assert.equal(impact.rings,0);
    const pending=render(tier,.365,move,false);
    assert.equal(pending.debris.length,0);
    assert.notDeepEqual(impact.debris,render(tier,.5,move).debris);
    assert.notDeepEqual(impact.debris,render(tier,.4,move==='cleave'?'slice':'cleave').debris);
    assert.equal(pending.tiles.length,1);assert.equal(pending.glows,0);
    assert.equal(impact.glows,1);
    assert(impact.strokes>render(tier,.4,move,true,false).strokes);
    assert(!render(tier,.61,move).layers.length)
   }
  }
  for(const move of ['slice','cleave']){
   const positions=t=>[1,2,3,4,5].map(tier=>render(tier,t,move,true,false).blade);
   const contact=positions(.38);
   assert.equal(new Set(contact).size,1,'All tiers meet the blade at the same point');
   const [swarm,charger,skirmisher,gunship,hunter]=positions(.47).map((x,i)=>contact[i]-x);
   assert(swarm>gunship&&gunship>skirmisher&&skirmisher>charger&&charger>hunter&&hunter>0);
   assert(charger<swarm/3,'Large targets hold the blade near the entry point');
   assert(positions(.54).every((x,i)=>contact[i]-x>150),'Both cuts clear even the largest target')
  }
 }
});

test('reserve ammo drops into the belt at a fixed size without turning',()=>{
 const image={width:120,height:160},motion=createSupplyMotion({ammo:[image]});
 const cue={gun:1,item:0,kind:'ammo',elapsed:0},positions=[],marks=[],widths=[];
 const g={save(){},restore(){},translate(x,y){positions.push([x,y])},
  scale(x,y){assert.deepEqual([x,y],[1,1])},
  drawImage(pack,x,y,w,h){assert.equal(pack,image);widths.push(w)},
  fillRect(...rect){marks.push(rect)}};
 for(let i=0;i<8;i++)motion(cue,{now:i/20},false,1).pack(g,320,313,1);
 assert.equal(new Set(widths).size,1);assert.equal(new Set(positions.map(String)).size,8);
 assert(marks.length>0);assert.equal(motion(cue,{now:.39},false,1),null)
});

test('ejected shells cycle through eight distinct pixel drawings in both views',()=>{
 for(const gun of [0,1,5])for(const pixel of [1,2]){
  const frames=Array.from({length:9},(_,frame)=>{
   const cells=[];
   drawCasing({fillRect(x,y,w,h){
    assert.equal(w,pixel);assert.equal(h,pixel);
    cells.push([x,y,this.fillStyle])
   }},frame,gun,pixel);
   return JSON.stringify(cells)
  });
  assert.equal(new Set(frames).size,8);
  assert.equal(frames[0],frames[8])
 }
});
