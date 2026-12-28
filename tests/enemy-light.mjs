import test from 'node:test';
import {crc32} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {paintCell} from '../scripts/enemy-rigs.mjs';
import {checkSilhouettes} from '../scripts/silhouettes.mjs';
import arenas from '../src/arenas.json' with {type:'json'};
import assert from 'node:assert/strict';
import {createEnemyLighting} from '../src/enemy-light.js';
import {createBlood} from '../src/blood.js';
import {poseEnemy} from '../src/enemy-motion.js';
import {actorFacings,fallTicks} from '../src/actor-frames.js';
import {mapSprites} from '../src/map-art.js';
import {createPowerEffects} from '../src/power-effects.js';

test('all newer enemies have 59 distinct silhouettes in the shipped WebPs',t=>{
 // The runtime has no native image dependencies. Use the local art tools
 // when available, and keep the authoring command's check unconditional.
 let decoder;
 for(const bin of ['magick','convert']){
  try{
   const version=execFileSync(bin,['-version'],{encoding:'utf8'});
   if(version.includes('ImageMagick')&&version.includes('webp')){decoder=bin;break}
  }catch(e){if(e.code!=='ENOENT')throw e}
 }
 if(!decoder)return t.skip('Requires ImageMagick with WebP support');
 for(const sheet of ['mint','orchard','meridian']){
  const {enemies}=arenas.find(arena=>arena.sheet===sheet);
  const pixels=execFileSync(decoder,['src/'+sheet+'-enemies.webp','-depth','8','rgba:-'],{maxBuffer:32e6});
  checkSilhouettes(pixels,enemies);
  // Check the actual focus on every painted front pose before rendering
  // a flash. A synthetic marker alone wouldn't catch a shifted drawing.
  const id=arenas.findIndex(arena=>arena.sheet===sheet);
  const {enemy}=mapSprites(id,{}, {},surface);
  for(const tier of [3,5])for(const state of [
   ...Array.from({length:8},(_,i)=>({anim:i/2})),{windup:.2},{burst:.095},{burst:-.05},{hurt:.1}
  ]){
   const img=enemy({angle:0,x:0,y:0,anim:0,burst:-1,immune:0,...state},{x:1,y:0},tier);
   if(!img.muzzle)continue;
   const [x,y]=img.muzzle;
   const pixel=(u,v)=>((img.y+v)*3200+img.x+u)*4;
   assert.equal(pixels[pixel(x,y)+3],255, sheet+' muzzle outside body');
   if(img.frame===11){
    const i=pixel(x,y);
    assert(pixels[i+1]>175,sheet+' flash misses highlight');
    for(let u=135;u<160;u++)assert.equal(pixels[pixel(u,y)+3],0,'side barrel in frontal pose')
   }
  }
 }
});

function surface(width,height){
 return {canvas:{width,height},drawImage(){},clearRect(){},putImageData(){},
  createImageData(){return {data:new Uint8ClampedArray(width*height*4)}},
  getImageData(){return this.createImageData()}}
}

test('Parallax sights follow the painted rifle and converge on the simulated shot',()=>{
 const art=mapSprites(5,{width:3200},{},surface);
 const powers=Object.fromEntries(['OVERDRIVE','VAMPIRE','PHANTOM','HASTE','FROSTBITE'].map(k=>[k,{}]));
 const parallaxSight=Array.from({length:8},(_,i)=>i);
 const effects=createPowerEffects((width,height)=>({...surface(width,height),fillRect(){}}),powers,
  {parallaxSight,laserFade:.18});
 const camera={viewX:0,viewY:0,eye:.55,cs:1,sn:0,c:1,s:0};
 function shot(angle,left,range=2){
  const laser={at:1,dx:Math.cos(angle),dy:Math.sin(angle),slope:0,range};
  const p={x:2,y:0,z:0,angle,anim:0,immune:0,burst:.095+left,laser};
  const img=art.enemy(p,{x:0,y:0},3,1-left);
  const lines=[],lights=[];
  function segment(last,x,y,z,tint,width,alpha){
   const pt={d:x,X:320*y/x,Y:320*(camera.eye-z)/x};
   if(last)lines.push({last,pt,x,y,z,tint,width,alpha});
   return pt
  }
  effects.projectParallax(p,segment,(pos,z,size,frame)=>lights.push({...pos,z,size,frame}),
   1-left,p,img,1.28,camera);
  return {lines,lights}
 }
 const tracking=shot(Math.PI,.75),locked=shot(Math.PI,.3);
 const muzzle=tracking.lights[0];
 assert.equal(muzzle.frame,0);
 assert(Math.abs(muzzle.y-.025)<1e-6&&Math.abs(muzzle.z-.595)<1e-6);
 assert.equal(locked.lights[0].frame,7);
 assert(locked.lines[0].alpha>tracking.lines[0].alpha);
 assert(locked.lines.some((line,i)=>i&&line.last!==locked.lines[i-1].pt));
 for(const {last,pt,tint} of locked.lines){
  assert.equal(tint,'#4efbff');
  assert(Math.hypot(pt.X-last.X,pt.Y-last.Y)<=5.001)
 }
 const hit=shot(Math.PI,-.04);
 assert(Math.abs(hit.lights[0].y-.045)<1e-6&&Math.abs(hit.lights[0].z-.575)<1e-6);
 assert.equal(hit.lights.length,1,'no impact sprite on the camera');
 assert(hit.lines.every((line,i)=>!i||line.last===hit.lines[i-1].pt));
 assert(Math.abs(hit.lines.at(-1).x-.28)<1e-6);
 for(const sign of [-1,1]){
  const side=shot(sign*Math.PI/2,-.04);
  assert(Math.abs(side.lights[0].y-sign*.445)<1e-6);
  const end=side.lines.at(-1);
  assert(Math.abs(end.x-2)<1e-6&&end.y===sign*2&&end.z===.54)
 }
 assert.deepEqual(shot(Math.PI,-.19),{lines:[],lights:[]})
});

test('a turn after firing preserves the shot facing for every observer',()=>{
 for(let id=0;id<6;id++){
  const {enemy}=mapSprites(id,{}, {},surface);
  for(const tier of [3,4,5])for(const facing of actorFacings){
   const a=.7,view=a-facing.turn*Math.PI/8;
   const actor={x:0,y:0,angle:a+Math.PI/2,shotAngle:a,burst:.095,immune:0,anim:0};
   const viewer={x:Math.cos(view),y:Math.sin(view)};
   const pose=enemy(actor,viewer,tier);
   assert.equal(pose.view,facing.view);
   assert.equal(pose.flip,facing.flip);
   assert.equal(pose.frame,11);
   assert.equal(enemy({...actor,hurt:.1},viewer,tier),pose);
   if(!facing.turn)assert.equal(enemy({...actor,burst:-1},viewer,tier).column,2)
  }
 }
});

test('Mirror and Scrivener fire from the visible focus along the locked ray',()=>{
 const powers=Object.fromEntries(['OVERDRIVE','VAMPIRE','PHANTOM','HASTE','FROSTBITE'].map(k=>[k,{}]));
 const effects=createPowerEffects((w,h)=>({...surface(w,h),fillRect(){}}),powers,
  {foci:[[],[],[]],laserFade:.18,skirmisherCharge:.7});
 for(const id of [1,3]){
  const {enemy}=mapSprites(id,{}, {},surface);
  const laser={dx:-1,dy:0,slope:0,range:2,at:1};
  const p={x:3,y:0,z:0,angle:Math.PI/2,laser,burst:.095,immune:0,hurt:.1};
  const img=enemy(p,{x:0,y:0},3,1);
  assert.equal(img.view,0);
  assert.equal((img.aimPose??img).pose,id===1?6:7);
  const origin=effects.laserOrigin(p,img,1.28,{cs:1,sn:0,c:1,s:0});
  const line=[];
  effects.projectLaser(p,(_,x,y,z)=>line.push({x,y,z}),()=>{},1,origin,id===1?'mirror':'scrivener');
  assert.deepEqual(line[0],origin);
  assert.deepEqual(line.at(-1),{x:1,y:0,z:.54})
 }
});

test('laser foci follow their caster and the shears close on the original shot',()=>{
 const powers=Object.fromEntries(['OVERDRIVE','VAMPIRE','PHANTOM','HASTE','FROSTBITE'].map(k=>[k,{}]));
 const kinds=['mirror','scrivener','grafter'];
 const effects=createPowerEffects((w,h)=>({...surface(w,h),fillRect(){}}),powers,
  {foci:kinds.map(k=>Array(8).fill(k)),laserFade:.18,skirmisherCharge:.7});
 for(const kind of kinds){
  const laser={dx:1,dy:0,slope:.2,range:4,at:1};
  function render(clock){
   const line=[],shots=[];
   effects.projectLaser({x:0,y:0,z:0,laser},(_,x,y,z)=>line.push({x,y,z}),
    (p,z,h,img)=>{assert.equal(img,kind);shots.push({...p,z})},clock,undefined,kind);
   return {line,shots}
  }
  const {line,shots}=render(1);
  assert(line.every(p=>p.y===0));
  assert.deepEqual(line.at(-1),{x:4,y:0,z:.54+.2*4});
  assert.deepEqual(shots[1],line.at(-1));
  assert(!render(1.19).shots.length);
  if(kind==='grafter'){
   const spread=t=>Math.max(...render(t).line.filter(p=>p.x>1).map(p=>Math.abs(p.y)));
   assert(spread(.45)>.4&&spread(.97)<.1)
  }
 }
});

test('frontal gun flashes end at the bore and leave the side views alone',()=>{
 const scratch={source:new Uint32Array(160*128)};
 for(const [id,tier,tail] of [[0,5,138],[1,5,138],[2,5,24],[3,3,131],[3,5,132],[5,3,120]]){
  const {enemy}=mapSprites(id,{}, {},surface);
  const actor={x:0,y:0,angle:0,anim:0,burst:.095,immune:0};
  const img=enemy(actor,{x:1,y:0},tier);
  const [x,y]=img.muzzle;
  const pixels=new Uint32Array(160*128);
  pixels[y*160+tail]=0xff112233;
  poseEnemy(img,id,pixels,scratch);
  // The new front-facing paintings need no erasure around the barrel.
  assert.equal(pixels[y*160+tail],id>=3?0xff112233:0);
  assert.equal(pixels[y*160+x],0xffedffff);
  for(const side of [-1,1]){
   const profile=enemy(actor,{x:0,y:side},tier);
   assert.equal(profile.muzzle,undefined);
   assert.equal(profile.flip,side<0)
  }
 }
});

test('front barrels stay foreshortened from approach through recovery, including both half turns',()=>{
 const scratch={source:new Uint32Array(160*128)};
 for(const [id,tier] of [[0,5],[3,3],[3,5],[5,3]])for(const turn of [-1,0,1]){
  const {enemy}=mapSprites(id,{}, {},surface);
  const angle=turn*Math.PI/8,viewer={x:1,y:0};
  const p={x:0,y:0,angle,anim:0,burst:-1,immune:0};
  const wind=tier===3?{laser:{at:1,dx:Math.cos(angle),dy:Math.sin(angle)}}:{intent:{kind:'shot',at:1}};
  const stages=[
   ...Array.from({length:8},(_,i)=>[i,{anim:i/2}]),
   [10,wind],[11,{angle:Math.PI,shotAngle:angle,burst:.095}],
   [12,{angle:Math.PI,shotAngle:angle,burst:-.05}],[8,{burst:-.16}]
  ];
  for(const [frame,state] of stages){
   const img=enemy({...p,...state},viewer,tier,.9);
   assert.equal(img.frame,frame);
   assert.equal(img.flip,turn>0);
   const [x,y]=img.muzzle;
   assert(Math.abs(x-80)<=(tier===3?11:id===3?29:26),'bore stays at the grip');
   const pixels=new Uint32Array(160*128),tail=0xff112233;
   const edge=id===0?122:id===5?102:115;
   if(id<3)pixels.fill(tail,y*160+edge,y*160+140);
   else for(let j=y-2;j<=y+2;j++)pixels.fill(0xffaa9933,j*160+x-2,j*160+x+3);
   const project=poseEnemy(img,id,pixels,scratch);
   const [u,v]=project(x,y);
   assert(pixels[v*160+Math.round(u)]>>>24);
   assert(!pixels.includes(tail),'no painted side barrel remains');
  }
  const body=enemy({...p,lifetime:1,t:.5},viewer,tier);
  assert.equal(body.muzzle,undefined)
 }
});

test('cannons rise for a projectile warning without hiding the High Judge volley',()=>{
 for(const id of [0,3])for(const [gun,duration] of [[1,.32],[2,.42]]){
  const {enemy}=mapSprites(id,{}, {},surface);
  const p={x:0,y:0,angle:0,anim:0,burst:-1,immune:0,gun,intent:{kind:'heavy',at:1,age:0}};
  const pose=clock=>enemy(p,{x:1,y:0},5,clock);
  assert.equal(pose(1-duration).motion,0);
  assert.equal(pose(.99).motion,4);
  p.intent.age=duration-.01;
  assert.equal(pose(1-duration),pose(.99));
  p.burst=.095;
  assert.equal(pose(1).frame,11);
  if(id===0){
   p.intent={kind:'heavy',at:1.115,age:0};
   p.shotAngle=0;
   assert.equal(pose(1).frame,11);
   p.burst=-.005;
   assert.equal(pose(1.1).frame,12)
  }else{
   p.strike={kind:'mintmaster',age:-.45};
   assert(pose(.55).transition,'the press attack still opens with its own ready pose')
  }
 }
});

const game=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
test('Parallax shows the bore to a close target and keeps the profile for a miss',()=>{
 const art=mapSprites(5,{}, {},surface);
 const render=new Function('currentArt','q','m',`
  const {abs}=Math,meridian=true,view=m,victim=null,tier=3,clock=1,phase=0;
  ${game.slice(game.indexOf('function railDistance('),game.indexOf('function plasmaDistance('))}
  ${game.slice(game.indexOf('  const ray=meridian'),game.indexOf('  const blast=charged&&inBlast(m,q);'))}
  return sprite
 `);
 for(const side of [-1,1])for(const at of [1.2,1,.86]){
  const angle=Math.PI+side*34*Math.PI/180;
  const laser={at,dx:Math.cos(angle),dy:Math.sin(angle),slope:0,range:4};
  const q={x:.55,y:0,z:0,angle:0,laser,burst:.095+at-1,immune:0};
  const m={x:0,y:0,z:0},hit=render(art,q,m);
  assert(hit.muzzle);
  assert.equal(hit.flip,side>0);
  assert.equal(render(art,q,{...m,x:-2}).column,1);
  assert.equal(render(art,q,{...m,z:1}).column,1);
  laser.range=.2;
  assert.equal(render(art,q,m).column,1)
 }
});

test('Welder jet starts at the mirrored spark and ends on the true ray even near a wall',()=>{
 const {enemy}=mapSprites(2,{}, {},surface);
 const powers=Object.fromEntries(['OVERDRIVE','VAMPIRE','PHANTOM','HASTE','FROSTBITE'].map(k=>[k,{}]));
 const effects=createPowerEffects((w,h)=>({...surface(w,h),fillRect(){}}),powers);
 const torch=new Function('powerArt',`
  const {min,max,cos,sin,hypot,floor}=Math,clock=.9,viewTime=.9,items={torch:[]};
  const clamp=x=>max(0,min(1,x));
  ${game.slice(game.indexOf('const torchRadius='),game.indexOf('function sweepTorch('))}
  ${game.slice(game.indexOf('const torchTips='),game.indexOf('function projectOrb('))}
  return projectTorch
 `)(effects);
 for(const compact of [false,true])for(const degrees of [-15,0,15])for(const range of [.4,4]){
  const angle=Math.PI+degrees*Math.PI/180,slope=.1;
  const p={x:1.25,y:0,z:0,angle,anim:0,torch:{at:0,phase:'burn',range,slope}};
  const img=enemy(p,{x:0,y:0},3,.9),pose={...p,y:.02},points=[];
  const pixels=new Uint32Array(160*128);
  pixels[87*160+99]=0xffffffff;
  const project=poseEnemy(img,2,pixels,{source:new Uint32Array(160*128)});
  const [u,v]=project(79,87);
  assert.equal(pixels[v*160+Math.round(u)],0xffffffff);
  torch(p,()=>{},({x,y},z)=>points.push({x,y,z}),compact,pose,img,1.144,{cs:1,sn:0,c:1,s:0});
  const first=points[0],last=points.at(-1),scale=1.144/128;
  assert(Math.abs((first.y-pose.y)/scale-(u-79.5)*(img.flip?-1:1))<=.51);
  assert(Math.abs(first.z-(127.5-v)*scale)<1e-8);
  assert.deepEqual(last,{x:p.x+range*Math.cos(angle),y:range*Math.sin(angle),z:.54+slope*range})
 }
});

test('all 30 enemies brighten their own features before an attack',()=>{
 const draw=createEnemyLighting(surface);
 for(const id of [0,1,2,3,4,5]){
  const art=mapSprites(id,{width:3200},{},surface);
  for(let tier=1;tier<=5;tier++){
   function sample(threat,angle=0,pose={}){
    const actor={slot:1,x:0,y:0,angle,anim:0,burst:-1,immune:0,threat,...pose};
    const image=art.enemy(actor,{x:1,y:0},tier);
    const lights=[],context={drawImage(){},save(){},restore(){},fillRect(){}};
    draw(context,image,id,actor,1,80,64,160,128,(x,y,r,color)=>{
     assert(x>0&&x<160&&y>0&&y<128&&r>0);
     assert(context.globalAlpha>0&&context.globalAlpha<=1);
     lights.push({x,y,r,color})
    });
    return lights
   }
   for(const angle of [0,Math.PI/4,-Math.PI/4]){
    const idle=sample(0,angle),warning=sample(.9,angle);
    assert(idle.length>0&&warning[0].r>idle[0].r);
    assert.equal(warning[0].x,idle[0].x);
    assert.equal(warning[0].y,idle[0].y)
   }
   assert.deepEqual(sample(1,Math.PI),[]);
   assert.deepEqual(sample(0,0,{immune:.5}),[]);
   if(tier===2||tier===3)assert(sample(.9,0,{windup:.1}).length)
  }
 }
});

test('fighter auras follow a single sprite draw and leave feature lights unchanged',()=>{
 const draw=createEnemyLighting(surface);
 const art=mapSprites(0,{width:3200},{},surface);
 const actor={slot:1,x:0,y:0,angle:0,anim:0,burst:-1,immune:0};
 const monster=art.enemy(actor,{x:1,y:0},1);
 const pilot={width:192,height:128};
 const stack=[],sprites=[];
 const g={
  shadowColor:'transparent',shadowBlur:0,
  save(){stack.push([this.shadowColor,this.shadowBlur])},
  restore(){[this.shadowColor,this.shadowBlur]=stack.pop()},
  drawImage(sprite){sprites.push([sprite,this.shadowColor,this.shadowBlur])},
  fillRect(){assert.equal(this.shadowBlur,0)}
 };
 let lights=0;
 function glow(){lights++;assert.equal(g.shadowBlur,0)}
 draw(g,monster,0,actor,1,80,64,160,128,glow,10);
 assert(lights>0);
 const rival={...actor,peer:'pilot'};
 draw(g,pilot,0,rival,1,80,64,96,64,glow,5);
 draw(g,pilot,0,rival,1,80,64,96,64,glow,0);
 assert.deepEqual(sprites,[
  [draw.prepare(monster,0),'#ffdbb0e6',10],
  [pilot,'#9aeaffe6',5],
  [pilot,'transparent',0]
 ]);
 assert.equal(stack.length,0)
});

test('wounds follow health and pulse orange with the monster without filling gaps',()=>{
 const {palette}=createBlood(1,()=>0);
 let reads=0;
 const draw=createEnemyLighting((w,h)=>{
  const c=surface(w,h);
  c.canvas.getContext=()=>c;
  c.getImageData=()=>{
   if(c.canvas.data)return {data:c.canvas.data.slice()};
   reads++;
   const pixels=c.createImageData(),out=new Uint32Array(pixels.data.buffer);
   // Low, asymmetric body with gaps and translucent edges.
   for(let y=68;y<125;y++)for(let x=29;x<103;x++){
    if(x%9)out[y*w+x]=x%5?0xff444444:0x88444444
   }
   return pixels
  };
  c.putImageData=({data})=>{c.canvas.data=data};
  return c
 },palette);
 for(let id=0;id<6;id++){
  const art=mapSprites(id,{width:3200},{},surface);
  for(let tier=1;tier<=5;tier++){
   const img=art.hurt(tier),spawnHealth=tier===1?28:100;
   const frame=hp=>draw.prepare(img,id,{hp,spawnHealth});
   const fresh=frame(spawnHealth),light=frame(spawnHealth-1),medium=frame(spawnHealth*.6),critical=frame(1);
   assert.equal(frame(spawnHealth),fresh);
   assert.equal(frame(spawnHealth*.5),tier===1?critical:medium);
   const base=new Uint32Array(fresh.data.buffer);
   const ink=palette(id),opaque=new Set([ink.edge,ink.pool,ink.trail,ink.wet,ink.shine]);
   function changed(canvas){
    const data=new Uint32Array(canvas.data.buffer);
    let count=0;
    for(let i=0;i<data.length;i++)if(data[i]!==base[i]){
     assert.ok(base[i]>>>24);
     assert.equal(data[i]>>>24,base[i]>>>24);
     assert.ok(!opaque.has(data[i]&0xffffff));
     count++
    }
    return count
   }
   const first=changed(light),second=changed(medium);
   assert.ok(first>0&&second>first&&changed(critical)>second*3);
   const layers=[],g={drawImage(c){layers.push(c)},save(){},restore(){},fillRect(){}};
   draw(g,img,id,{slot:0,hp:1,spawnHealth},0,80,64,160,128,()=>{},0,1);
   assert.equal(layers[0],critical);
   const orange=layers[1].data,normal=new Uint32Array(critical.data.buffer);
   for(let i=0;i<normal.length;i++){
    const k=i*4;
    assert.equal(orange[k+3],normal[i]>>>24);
    if(normal[i]===base[i])continue;
    assert.ok(orange[k]>=165&&orange[k]>orange[k+1]&&orange[k+1]>orange[k+2],
     'Glory Kill pulse must cover blood on map '+id+', tier '+tier)
   }
  }
 }
 assert.equal(reads,30)
});

test('enemy blood runs from forehead to jaw and stays on the crown in rear views',()=>{
 const draw=createEnemyLighting((w,h)=>{
  const c=surface(w,h);
  c.getImageData=()=>{
   const pixels=c.createImageData(),out=new Uint32Array(pixels.data.buffer);
   for(let y=12;y<120;y++){
    const r=y<52?14:38;
    out.fill(0xff777777,y*w+80-r,y*w+80+r)
   }
   return pixels
  };
  c.putImageData=({data})=>{c.canvas.data=data};
  return c
 },createBlood(1,()=>0).palette);
 const art=mapSprites(0,{width:3200},{},surface);
 for(const angle of [0,Math.PI]){
  const img=art.enemy({x:0,y:0,angle,anim:0,burst:-1},{x:1,y:0},5);
  const frame=hp=>new Uint32Array(draw.prepare(img,0,{hp,spawnHealth:100}).data.buffer);
  const clean=frame(100);
  const jaw=[];
  let last=0;
  for(const hp of [95,50,10]){
   const pixels=frame(hp);
   let count=0;
   for(let i=0;i<160*40;i++)if(pixels[i]!==clean[i]){
    assert.ok(clean[i]);
    count++
   }
   assert.ok(count>last);
   last=count
   let drops=0;
   for(let y=41;y<48;y++)for(let x=76;x<=84;x++){
    if(pixels[y*160+x]!==clean[y*160+x])drops++
   }
   jaw.push(drops)
  }
  if(angle)assert.deepEqual(jaw,[0,0,0]);
  else assert.ok(jaw[0]===0&&jaw[1]>0&&jaw[2]>jaw[1]);
  assert.deepEqual(frame(100),clean)
 }
});

test('enemy runoff reaches both legs at critical health and follows the painted stance',()=>{
 const draw=createEnemyLighting((w,h)=>{
  const c=surface(w,h);
  c.getImageData=()=>{
   const pixels=c.createImageData(),out=new Uint32Array(pixels.data.buffer);
   for(let y=18;y<120;y++){
    const row=y*w;
    if(y<76)out.fill(0xff777777,row+44,row+116);
    else{
     const bend=Math.round((y-76)*.45);
     out.fill(0xff777777,row+54-bend,row+74-bend);
     if(y<112)out.fill(0xff777777,row+86+bend,row+106+bend)
    }
   }
   return pixels
  };
  c.putImageData=({data})=>{c.canvas.data=data};
  return c
 },createBlood(1,()=>0).palette);
 const art=mapSprites(0,{width:3200},{},surface);
 for(const angle of [0,Math.PI]){
  const img=art.enemy({x:0,y:0,angle,anim:0,burst:-1},{x:1,y:0},2);
  const frame=hp=>new Uint32Array(draw.prepare(img,0,{hp,spawnHealth:100}).data.buffer);
  const clean=frame(100);
  function legs(hp){
   const pixels=frame(hp),counts=[0,0];
   for(let i=160*96;i<pixels.length;i++)if(pixels[i]!==clean[i]){
    assert.ok(clean[i]);
    counts[i%160<80?0:1]++
   }
   return counts
  }
  assert.deepEqual(legs(90),[0,0]);
  assert.ok(legs(10).every(n=>n>20))
 }
});

test('critical wounds retain lighting and one-pixel texture on an angled stride',()=>{
 const art=mapSprites(0,{width:3200},{},surface);
 const img=art.enemy({x:0,y:0,angle:Math.PI/8,anim:.5,burst:-1},{x:1,y:0},2);
 assert.ok(img.yaw&&img.frame===1);
 const {palette}=createBlood(1,()=>0);
 function sample(gray,texture=0){
  const draw=createEnemyLighting((w,h)=>{
   const c=surface(w,h);
   c.getImageData=()=>{
    const pixels=c.createImageData(),out=new Uint32Array(pixels.data.buffer);
    for(let i=0;i<out.length;i++){
     const value=gray+((i+Math.floor(i/w))%2?texture:-texture);
     out[i]=0xff000000+value*0x10101
    }
    return pixels
   };
   c.putImageData=({data})=>{c.canvas.data=data};
   return c
  },palette);
  const frame=hp=>draw.prepare(img,0,{hp,spawnHealth:100}).data;
  return [frame(100),frame(1)]
 }
 const [clean,flat]=sample(110),[,bright]=sample(150),[pattern,stained]=sample(110,6);
 let checked=0;
 for(let i=0;i<flat.length;i+=4)if(flat[i]!==clean[i]){
  assert.ok(bright[i]>flat[i]);
  const contrast=pattern[i]-clean[i];
  assert.ok((stained[i]-flat[i])/contrast>.75);
  checked++
 }
 assert.ok(checked>500)
});

test('stun pulses reuse an orange pose without recoloring the normal sprite',()=>{
 const draw=createEnemyLighting((w,h)=>{
  const c=surface(w,h);
  c.canvas.getContext=()=>c;
  c.canvas.data=c.createImageData().data;
  c.getImageData=()=>({data:c.canvas.data.slice()});
  c.putImageData=({data})=>{c.canvas.data=data};
  return c
 });
 const img=mapSprites(1,{width:3200},{},surface).hurt(1);
 const normal=draw.prepare(img,1);
 // Sample the finished pose, independently of how the rig moves source pixels.
 normal.data.set([0,0,45,255,170,215,255,128,0,0,0,0]);
 const original=normal.data.slice();
 const layers=[],stack=[],g={
  globalAlpha:1,save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
  drawImage(sprite){layers.push([sprite,this.globalAlpha])},fillRect(){}
 };
 for(const alpha of [1,.38,0])draw(g,img,1,{slot:1},0,80,64,160,128,()=>{},0,alpha);
 const orange=layers[1][0],a=orange.data;
 assert.deepEqual(layers,[[normal,1],[orange,1],[normal,1],[orange,.38],[normal,1]]);
 assert.deepEqual(normal.data,original);
 for(const i of [0,4])assert(a[i]>a[i+1]&&a[i+1]>a[i+2]&&a[i]>=160);
 assert(a[5]>a[1]);
 assert.deepEqual([a[3],a[7],a[11]],[255,128,0])
});

test('native shading reuses a tile across mirrored views and sizes, never across sheets',()=>{
 let shaded=0;
 const draw=createEnemyLighting((w,h)=>{shaded++;return surface(w,h)});
 const g={drawImage(){},save(){},restore(){},fillRect(){}};
 for(const id of [0,1]){
  const art=mapSprites(id,{width:3200},{},surface);
  for(const angle of [-Math.PI/4,Math.PI/4]){
   const actor={slot:3,x:0,y:0,angle,anim:1,burst:-1,immune:0};
   const image=art.enemy(actor,{x:1,y:0},1);
   draw.prepare(image,id);
   assert.equal(shaded,id+1);
   for(const scale of [.2,1,2])draw(g,image,id,actor,1,80,64,160*scale,128*scale,()=>{})
  }
  assert.equal(shaded,id+1)
 }
});

test('half steps reuse one lit drawing without modifying the original pose',()=>{
 let reads=0;
 const draw=createEnemyLighting((w,h)=>{
  const c=surface(w,h);
  c.getImageData=()=>{
   reads++;
   const pixels=c.createImageData();
   pixels.data.fill(255);
   return pixels
  };
  c.putImageData=({data})=>{c.canvas.data=data};
  return c
 });
 const art=mapSprites(0,{width:3200},{},surface);
 const frame=anim=>art.enemy({x:0,y:0,angle:0,anim,burst:-1,immune:0},{x:1,y:0},1);
 const half=draw.prepare(frame(.5),0);
 const full=draw.prepare(frame(0),0);
 assert.equal(reads,1);
 assert.notEqual(half.data,full.data);
 assert(full.data.every((v,i)=>i%4!==3||v===255));
 assert(half.data.some((v,i)=>i%4===3&&v===0));
 draw.prepare(frame(2),0);
 assert.equal(reads,2)
});

test('enemy frames keep painted axes fixed and lift only the leading foot',()=>{
 const width=160,height=128,scratch={source:new Uint32Array(width*height)};
 const tile=new Uint32Array(width*height);
 for(let y=16;y<120;y++)for(let x=28;x<132;x++)tile[y*width+x]=0xff000000+y*width+x;
 for(const facing of actorFacings.slice(0,9))for(const tier of [1,2,3,4,5]){
  for(const [frame,motion] of [[0,0],[1,0],[5,0],[10,4],[11,1],[12,0],[14,1],[15,1],[17,1],[18,0]]){
   const pixels=tile.slice();
   const project=poseEnemy({width,height,tier,...facing,frame,motion},2,pixels,scratch);
   const shift=project(80,48)[1]-48;
   for(const [x,y] of [[35,26],[80,48],[58,93],[110,74],[50,114],[108,114]]){
    const [u,v]=project(x,y);
    const lift=tier!==4&&y===114&&(frame===1&&x<80||frame===5&&x>80)?4:0;
    assert.equal(u,79.5+(x-79.5)*Math.cos(facing.yaw*Math.PI/8)+facing.yaw*5);
    assert.equal(v,y+shift-lift);
    const color=pixels[v*width+Math.round(u)]&0xffffff;
    assert.equal(Math.floor(color/width),y);
    assert(Math.abs(color%width-x)<=1)
   }
   if(!facing.yaw&&(frame===0||frame===18))assert.deepEqual(pixels,tile)
  }
 }
});

test('baked strides move parts independently of the chest and leave the wreck intact',()=>{
 const body=new Uint32Array(160*128),wreck=new Uint32Array(body.length);
 for(let y=12;y<120;y++)for(let x=27;x<=133;x++)body[y*160+x]=0xff000000+y*160+x;
 wreck.fill(0xffaa3322,160*102);
 const cells=[...Array(7).fill(body),wreck];
 for(const {enemies} of arenas.slice(3))for(const name of enemies){
  const first=paintCell(cells,name,0,0),passing=paintCell(cells,name,0,2);
  // A wing or staff can cross the chest. Most of the central panel
  // must still match the source texels exactly in both passing poses.
  for(const pose of [first,passing]){
   let fixed=0;
   for(let y=24;y<64;y++)for(let x=76;x<84;x++){
    if(pose[y*160+x]===body[y*160+x])fixed++
   }
   assert(fixed>160,name)
  }
  assert.notDeepEqual(first,passing,name);
  assert.deepEqual(paintCell(cells,name,0,14),wreck,name)
 }
});

test('long attacks bracket contact with ready and recoil art in each direction',()=>{
 for(const [id,kind] of [[1,'tusk'],[3,'striker'],[4,'tine']])for(let turn=0;turn<16;turn++){
  const {enemy}=mapSprites(id,{}, {},surface);
  const at=age=>enemy({x:0,y:0,angle:turn*Math.PI/8,strike:{age,kind}},{x:1,y:0},2);
  const poses=[-.65,-.06,0,.89].map(age=>at(age).pose);
  assert.deepEqual(poses,at(0).column?[2,4,5,2]:[4,6,7,8])
 }
});

test('all sixteen directions render complete strides, combat poses and nine distinct fall poses',()=>{
 // Give each source tile an asymmetric texture. Compare the resulting
 // pixels so duplicate poses cannot pass by using different cache keys.
 function textured(w,h){
  const ctx=surface(w,h);
  ctx.drawImage=(_,x,y)=>{
   const data=new Uint8ClampedArray(w*h*4);
   for(let v=8;v<h-4;v++)for(let u=24;u<w-24;u++){
    const i=4*(v*w+u);
    data[i]=u;data[i+1]=v;data[i+2]=(x/w+20*y/h)%256;data[i+3]=255
   }
   ctx.getImageData=()=>({data})
  };
  ctx.putImageData=({data})=>{ctx.canvas.data=data};
  return ctx
 }
 const draw=createEnemyLighting(textured);
 for(const id of [0,1,2,3,4,5]){
  const art=mapSprites(id,{width:3200},{},surface);
  for(let tier=1;tier<=5;tier++){
   const steps=8;
   const states=[
    ...Array.from({length:steps},(_,i)=>({anim:i*4/steps})),
    {burst:tier>=4?-.12:-.20},{hurt:-.03},{windup:.3},{burst:.095},{burst:tier>=4?-.02:-.08},{hurt:.1},
    ...fallTicks.map(tick=>({lifetime:8,t:8-tick/30}))
   ];
   const seen=new Set();
   for(let turn=0;turn<16;turn++)for(const [i,state] of states.entries()){
    const actor={x:0,y:0,angle:turn*Math.PI/8,anim:0,burst:-1,immune:0,...state};
    const img=art.enemy(actor,{x:1,y:0},tier);
    if(i<steps+6)assert.equal(img.frame,i<steps?Math.floor(i*8/steps):i-steps+8);
    else{
     assert.equal(img.sample,i-steps-6);
     assert(img.frame>=14&&img.frame<=18&&!img.brow)
    }
    if(i<steps)assert.equal(art.enemy(actor,{x:1,y:0},tier,0,actor.anim+4+3.99/steps),img);
    const {width,height,data}=draw.prepare(img,id);
    assert.equal(width,160);assert.equal(height,128);
    const pixels=new Uint32Array(data.slice().buffer);
    if(img.flip)for(let y=0;y<height;y++)pixels.subarray(y*width,(y+1)*width).reverse();
    seen.add(crc32(pixels))
   }
   assert.equal(seen.size,16*states.length,`theme ${id} tier ${tier}`)
  }
 }
});

test('windups and contact use painted weapons with glints only on visible faces',()=>{
 const draw=createEnemyLighting(surface);
 const context={drawImage(){},save(){},restore(){},fillRect(){}};
 for(const [id,tier,kind] of [[1,1,'skitter'],[1,2,'tusk'],[2,1,'clamp'],[2,2,'piston'],
  [0,2,'penitent'],[0,1,'wick'],[2,4,'bellows'],[0,5,'high-judge'],[1,5,'whiteout'],[2,5,'foreman'],[2,5,'rotary']]){
  const art=mapSprites(id,{}, {},surface);
  function frame(angle,age){
   const actor={x:0,y:0,slot:1,angle,threat:.8,strike:{age,kind}};
   const img=art.enemy(actor,{x:1,y:0},tier);
   const spots=[];
   draw(context,img,id,actor,1,80,64,160,128,(x,y,r,color)=>{
    assert(x>=0&&x<160&&y>=0&&y<128&&r>0,kind);
    if(color.endsWith('99')||color==='#ffed91')spots.push([x,y])
   });
   return {pose:img.pose,spots}
  }
  for(const angle of [0,Math.PI/8,Math.PI/4,Math.PI/2]){
   const wind=frame(angle,-.05),hit=frame(angle,.05);
   assert(wind.spots.length&&hit.spots.length,kind);
   assert.notEqual(wind.pose,hit.pose,kind);
   assert.deepEqual(frame(-angle,-.05),wind,'Mirroring reuses the same lit pose')
  }
  assert.deepEqual(frame(Math.PI,-.05).spots,[]);
  if(kind==='piston')assert.deepEqual([frame(0,-.05).pose,frame(0,0).pose],[7,8])
 }
});

test('attack poses track windup, impact, repeated shots and recovery',()=>{
 const viewer={x:1,y:0};
 for(const [id,kind,wind,hit,laser] of [[0,'penitent',.39,.2,.7],[1,'tusk',.48,.88,.7],[2,'piston',.54,.26,.7],
  [3,'striker',.5,.8,.65],[4,'tine',.65,.9,.6],[5,'pendulum',.65,.32,.75]]){
  const art=mapSprites(id,{width:3200},{},surface);
  function pose(tier,state){
   return art.enemy({x:0,y:0,angle:0,anim:0,burst:-1,immune:0,...state},viewer,tier,2)
  }
  function sequence(frame,count,sample){
   const poses=Array.from({length:count},(_,i)=>sample((i+.5)/count));
   assert(poses.every(img=>img.frame===frame));
   assert.equal(new Set(poses.map(img=>img.motion)).size,count)
  }
  sequence(10,5,t=>pose(2,{strike:{kind,age:(t-1)*wind}}));
  sequence(11,Math.min(5,Math.round(hit*15)),t=>pose(2,{strike:{kind,age:t*hit}}));
  sequence(10,5,t=>pose(3,{laser:{at:2+laser*(1-t)}}));
  assert.equal(pose(2,{strike:{kind,age:0}}).motion,0);
  for(const tier of [3,4,5]){
   const strike=tier===3?.11:.075,recoil=tier===3?.13:.09;
   sequence(11,tier===3?2:1,t=>pose(tier,{burst:.095-t*strike}));
   sequence(12,tier===3?2:1,t=>pose(tier,{burst:.095-strike-t*recoil}));
   sequence(8,tier===3?1:2,t=>pose(tier,{burst:.095-strike-recoil-t*(.2-recoil)}))
  }
  if(id===2){
   for(const [phase,frame,start,length,count] of [['prime',10,-.5,.5,5],['burn',11,0,1.2,5],['vent',12,1.2,.85,3]]){
    sequence(frame,count,t=>pose(3,{torch:{phase,at:2-start-t*length}}))
   }
   assert.equal(pose(2,{strike:{kind,age:-.01}}).pose,7);
   assert.equal(pose(2,{strike:{kind,age:0}}).pose,8);
   assert.equal(pose(2,{burst:.095}).pose,7)
  }
  if(id===0||id===2){
   for(const [kind,interval] of id===0?[['high-judge',.39]]:[['foreman',.33],['rotary',.09]]){
    const kick=age=>pose(5,{strike:{kind,age}});
    assert.equal(kick(0),kick(interval));
    assert.notEqual(kick(interval-.01),kick(interval))
   }
  }
  if(id<4)continue;
  const volley=age=>pose(id===4?5:4,{strike:{kind:id===4?'the-widow':'orrery',age}});
  for(const time of id===4?[.5]:[.22,.44]){
   assert.notEqual(volley(time-.01),volley(0));
   assert.equal(volley(time),volley(0))
  }
 }
});
