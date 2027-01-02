import test from 'node:test';
import assert from 'node:assert/strict';
import {createBlood} from '../src/blood.js';
import {animateChamber,king,relicFrames,plumeFrames} from '../src/relics.js';
import {matchPanel} from '../src/match-panel.js';
import {attackArt} from '../src/attack-art.js';
import {createMint,createFrost,createFoundry,orchardCanopy,sluiceEye} from '../src/rotation-art.js';
import {createCathedral} from '../src/environments.js';

function sceneAtlas(create){
 const sheet={width:2048,height:640};
 const {tex,horizon,dressCell}=create(sheet,(w,h)=>({
  drawImage(src){assert.equal(src,sheet)},
  getImageData(x,y,width,height){
   assert(x+width<=w&&y+height<=h);
   return {data:new Uint32Array(width*height).fill(y*w+x)}
  }
 }));
 assert.equal(horizon.pixels.length,2048*512);
 for(const kind of '#PBWT')assert.equal(tex[kind].length,64*128);
 const cell=extra=>{
  const tile={bx:0,by:0,base:0,kind:'.',...extra};
  dressCell(tile);
  return tile
 };
 return {cell,tex,sheet}
}

test('The Crucible uses separate altar carvings, a turning stair runner and recessed crypt walls',()=>{
 const {cell,tex,sheet}=sceneAtlas(createCathedral);
 const wall=(kind,bx,by)=>cell({solid:true,kind,bx,by}).wallArt??tex[kind];
 assert.equal(wall('T',17,12),tex.T);
 assert.notEqual(wall('T',6,12),tex.T);
 assert.notEqual(wall('B',16,12),tex.B);
 assert.equal(wall('B',2,21),tex.B);
 assert.equal(cell({kind:'~'}).floorArt,undefined);
 assert.equal(cell({grate:true}).floorArt,tex.d);
 const floor=(bx,by)=>cell({bx,by}).floorArt[0];
 assert.equal(floor(11,14),floor(10,13)+64*sheet.width+64);
 assert.notEqual(floor(12,13),floor(10,13));
 assert.notEqual(floor(12,15),floor(12,13));
 assert.equal(floor(12,15),floor(12,17));
 const crypt={bx:16,by:16,span:{kind:'crypt'}};
 assert.notEqual(cell({...crypt,under:true}).floorArt,cell(crypt).floorArt);
 assert.equal(cell({bx:18,by:17}).riserArt.length,64*128);
 assert.equal(cell(crypt).riserArt,undefined)
});

test('Cinder Spire separates the twin stacks, moving pistons, lava and walkable decks',()=>{
 const {cell,tex,sheet}=sceneAtlas(createFoundry);
 const tower=top=>cell({kind:'T',solid:true,top}).wallArt??tex.T;
 assert.notEqual(tower(5.76),tower(3.85));
 assert.equal(cell({kind:'P',solid:true}).wallArt,undefined);
 assert.equal(cell({kind:'~'}).floorArt,undefined);
 assert.equal(tex['~'].length,4096);
 const deck={span:{kind:'crane'},grate:true};
 assert.equal(cell({}).floorArt,tex.f);
 assert.equal(cell({grate:true}).floorArt,tex.d);
 assert.notEqual(cell(deck).floorArt,tex.d);
 assert.equal(cell({...deck,under:true,grate:false}).floorArt,tex.f);
 assert.equal(cell({bx:1,by:1}).floorArt[0],tex.f[0]+64+64*sheet.width)
});

test('Frost Vault keeps the sky separate from the walls and the crossing distinct from the floor underneath',()=>{
 const sheet={width:2048,height:768};
 function surface(w,h){
  return {
   drawImage(src){assert.equal(src,sheet)},
   getImageData(x,y,width,height){
    assert(x+width<=w&&y+height<=h);
    return {data:Uint32Array.from({length:width*height},(_,i)=>
     (y+Math.floor(i/width))*w+x+i%width)}
   }
  }
 }
 const {tex,horizon,dressCell}=createFrost(sheet,surface);
 assert.equal(horizon.pixels.at(-1),512*2048-1);
 assert.equal(tex['#'][0],512*2048);
 for(const key of ['#','P','W','B','T','edge'])assert.equal(tex[key].length,64*128);
 function tile(bx,by,extra){
  const cell={bx,by,kind:'.',top:0,...extra};
  dressCell(cell);
  assert.equal(cell.floorArt.length,64*64);
  return cell
 }
 const start=640*2048;
 assert.equal(tile(0,0).floorArt[0],start);
 assert.equal(tile(1,1).floorArt[0],start+64*2048+64);
 assert.equal(tile(2,2).floorArt,tex.f);
 assert.equal(tile(2,2,{grate:true}).floorArt,tex.d);
 const bridge={span:{kind:'knife'},grate:true};
 assert.equal(tile(2,2,bridge).floorArt[0],start+256);
 assert.equal(tile(2,2,{...bridge,under:true,top:-1.44}).floorArt[0],start+384);
 assert.equal(tile(2,2,{...bridge,under:true,ceiling:true}).floorArt[0],start+256);
 assert.notEqual(tile(0,0,{kind:'W'}).wallArt,tile(1,0,{kind:'W'}).wallArt)
});

test('the aurora pulses over teal pixels without tinting stars or accumulating brightness',()=>{
 const horizon=new Uint32Array(2048*512),k=240*2048;
 horizon[k]=0xffa08018;horizon[k+1]=0xfffcffff;
 const cycle=animateChamber({tex:{},horizon:{width:2048,pixels:horizon}},1);
 cycle.update(26);
 assert.notEqual(horizon[k],0xffa08018);
 assert.equal(horizon[k+1],0xfffcffff);
 cycle.update(0);
 assert.equal(horizon[k],0xffa08018)
});

test('Orchard bark stays at its world coordinates when turning and respects cover',()=>{
 const bark=0xff552211,leaf=0xffbb1133;
 const paint=orchardCanopy([{x:0,y:5,base:0,width:4,height:3,w:2,h:1,pixels:[bark,leaf]}]);
 const buf=new Uint32Array(100*60),depth=new Float32Array(buf.length).fill(100);
 const camera={f:60,mid:30,c:1,s:0,project:(d,r,z)=>({X:50+60*r/d,Y:30-60*z/d})};
 for(const yaw of [-.25,0,.25]){
  const cs=Math.sin(yaw),sn=Math.cos(yaw);
  function draw(){
   buf.fill(0);paint(buf,depth,100,60,1,1,100,camera,0,0,1.5,cs,sn)
  }
  const column=x=>Math.floor(camera.project(cs*x+sn*5,cs*5-sn*x,0).X);
  draw();
  for(const x of [-2.2,-1.8,-.2,.2,1.8,2.2])
   assert.equal(buf[3000+column(x)],Math.abs(x)>2?0:x<0?bark:leaf);
  depth.fill(1);draw();assert(!buf.some(Boolean));depth.fill(100)
 }
});

test('all chambers have eight weather frames, isolated animated tiles and reversible skies',()=>{
 const draw={};
 for(const k of ['rect','poly','bevel','line','glow','circ','stud'])draw[k]=()=>{};
 const sprite=(w,h,paint)=>{paint();return {w,h}};
 for(let theme=0;theme<3;theme++){
  const tex=Object.fromEntries([...'BP~'].map(k=>[k,Uint32Array.from({length:8192},(_,i)=>i)]));
  const horizon=new Uint32Array(2048*512),art={tex,horizon:{width:2048,pixels:horizon}};
  const cycle=animateChamber(art,theme);
  assert.equal(plumeFrames(theme,draw,sprite).length,8);
  if(theme!==1){
   const k=theme?'P':'B';
   assert.notDeepEqual(cycle.frames[0][k],cycle.frames[2][k]);
   assert.equal(tex[k][2048],2048);
   assert.notDeepEqual(cycle.frames[0]['~'],cycle.frames[1]['~'])
  }
  cycle.update(0);const first=horizon.slice();
  cycle.update(83);
  if(!theme){
   const {start,end}=cycle.skyBand;
   assert.equal(Math.floor(horizon.findIndex(Boolean)/2048),start);
   assert(horizon.findLastIndex(Boolean)<end*2048);
   cycle.update(14);
   assert.equal(Math.floor(horizon.findLastIndex(Boolean)/2048),end-1)
  }
  cycle.update(0);assert.deepEqual(horizon,first)
 }
});

test('the landmark atlas keeps each chamber within its cell and the ram strikes the anvil',()=>{
 const sheet={width:448,height:128};
 function surface(width,height){
  const canvas={width,height,parts:[],lights:[]};
  return {canvas,fillRect(){},createRadialGradient(...args){
   canvas.lights.push(args);return {addColorStop(){}}
  },drawImage(source,...coords){
   assert.equal(source,sheet);
   canvas.parts.push(coords)
  }}
 }
 for(const [theme,left,width] of [[0,0,192],[1,192,128],[2,320,128]]){
  const frames=relicFrames(theme,sheet,surface);
  assert.equal(frames.length,8);
  for(const frame of frames){
   assert.equal(frame.width,width);assert.equal(frame.height,128);
   assert(frame.parts.length>0);
   for(const [x,y,w,h,u,v,a,b] of frame.parts){
    assert(x>=left&&x+w<=left+width&&y>=0&&y+h<=128);
    assert(u>=0&&v>=0&&a>0&&b>0&&u+a<=width&&v+b<=128)
   }
  }
  if(theme===0){
   assert.equal(new Set(frames).size,1);
   assert.deepEqual(frames[0].lights,[])
  }
  if(theme===1)assert.notDeepEqual(frames[0].lights,frames[2].lights);
  if(theme===2){
   const bottoms=frames.map(frame=>{
    const shaft=frame.parts.filter(([x,y])=>x===355&&y===29);
    const head=frame.parts.find(([x,y])=>x===355&&y===37);
    let top=29;
    for(const part of shaft){
     assert.equal(part[5],top);
     assert.equal(part[3],part[7]);
     top+=part[7]
    }
    assert.equal(top,head[5]);
    return head[5]+head[7]
   });
   assert.equal(Math.max(...bottoms),96);
   assert(Math.min(...bottoms)<80)
  }
 }
 const portrait=surface(58,40);
 king(sheet)(portrait);
 assert.equal(portrait.fillStyle,undefined);
 assert.deepEqual(portrait.canvas.parts,[[48,0,85,59,-29,-20,58,40]])
});

test('torch spill does not accumulate or drift when revisiting an animation frame',()=>{
 const lights={floor:new Uint32Array(1024),walls:new Uint32Array(1024),torches:[{x:2,y:2}]};
 const cycle=animateChamber({tex:{},horizon:{width:0,pixels:[]}},1);
 cycle.flicker(lights,0,8);
 const first=lights.floor.slice();
 cycle.flicker(lights,2,8);assert.notDeepEqual(lights.floor,first);
 cycle.flicker(lights,8,8);assert.deepEqual(lights.floor,first);
 assert.equal(lights.floor[0],0)
});

test('impact textures belong to one face, evict at 48 and clear with floor debris',()=>{
 const tile=new Uint32Array(8192).fill(0xff112233),width=32;
 const level={id:0,cells:Array(width*width).fill({kind:'#',solid:true,base:0,top:2}),spans:[]};
 const art={tex:{'#':tile}},marks=createBlood(width,x=>x>=1?2:0);
 marks.shot({x:.5,y:.5,z:0},level,art,0,0,1,8);
 assert(marks.debrisTiles.some(Boolean));
 assert.equal(marks.walls.size,1);
 const patch=marks.walls.get(4);
 assert(patch.some(Boolean));assert.equal(patch[0],0);
 assert.equal(marks.walls.get(5),undefined);
 for(let i=0;i<60;i++)marks.mark(level,art,i%12+.5,1.05+Math.floor(i/12),1,0,.1,2);
 assert.equal(marks.walls.size,48);assert(!marks.walls.has(4));assert([...marks.walls.values()].includes(patch));
 assert(tile.every(value=>value===0xff112233));
 marks.clear();assert.equal(marks.walls.size,0);assert(!marks.debrisTiles.some(Boolean))
});

test('debris silhouettes differ by material and stop at changes in height',()=>{
 const level={spans:[]},shapes=new Set();
 for(const kind of ['blast','brass','armor','ice']){
  const marks=createBlood(8,x=>x<2?0:1);
  marks.debris({x:1.98,y:2,z:0},level,kind);
  const filled=[];
  marks.debrisTiles.forEach((tile,i)=>{
   if(!tile)return;
   assert(i%8<4);
   assert.equal(tile.length,256);
   tile.forEach((pixel,j)=>{if(pixel)filled.push(i*256+j)})
  });
  assert(filled.length>3);
  shapes.add(filled.join(','))
 }
 assert.equal(shapes.size,4)
});

test('wall hits and scattered debris fade independently of newer impacts',()=>{
 const level={spans:[],cells:Array(64).fill({solid:true,base:0,top:2})};
 const marks=createBlood(8,()=>0),art={theme:0};
 const hit=y=>marks.mark(level,art,1.01,y,1,.1,0,1);
 const hole=y=>marks.walls.get(4)[64*64+Math.floor(y*64)];
 const brightness=pixel=>marks.blendDebris(0xff000000,0xffffffff,pixel)&255;
 for(const kind of ['brass','armor','ice','blast']){
  marks.debris({x:2,y:2,z:0},level,kind);
  const debris=()=>marks.debrisTiles.find(Boolean)?.find(Boolean);
  hit(.25);
  const initial=marks.revision;
  marks.advance(4,level,2);
  assert.equal(marks.revision,initial);
  assert.equal(brightness(hole(.25)),255);assert.equal(brightness(debris()),255);
  hit(.75);
  marks.advance(1,level,2);
  assert.equal(brightness(hole(.25)),128);assert.equal(brightness(debris()),128);
  assert.equal(brightness(hole(.75)),255);
  marks.advance(1,level,2);
  assert.equal(hole(.25),0);assert(hole(.75));assert(!marks.debrisTiles.some(Boolean));
  marks.advance(4,level,2);
  assert.equal(marks.walls.size,0)
 }
});

test('Cinder Spire oil and red pilot blood coexist and fade on the same wall',()=>{
 const level={art:{theme:2},spans:[],cells:Array(64).fill({solid:true,base:0,top:2})};
 const marks=createBlood(8,x=>x>=1?2:0),oil=marks.palette(2),red=marks.pilot();
 assert.equal(oil.body,'#1b1924');
 assert.equal(red.body,'#c40d1a');
 const spill=(y,ink)=>marks.stain({x:.5,y,z:0},level,ink);
 spill(.16,oil);
 marks.advance(1,level,2);
 spill(.84,red);
 const colors=()=>new Set(Array.from(marks.wallBlood.get(4),pixel=>oil.wall[pixel&255]));
 assert(colors().has(0xff000000+oil.pool));
 assert(colors().has(0xff000000+red.pool));
 marks.advance(3,level,2);
 assert(!colors().has(0xff000000+oil.pool));
 assert(colors().has(0xff000000+red.pool));
 marks.advance(1,level,2);
 assert(!marks.wallBlood.size)
});

test('fresh blood only renews the floor and wall pixels it covers',()=>{
 const level={spans:[],cells:Array(64).fill({solid:true,base:0,top:2})};
 const marks=createBlood(8,()=>0),art={theme:0},ink=marks.palette(0);
 const splash=y=>{
  marks.stain({x:.25,y,z:0},level,ink);
  marks.mark(level,art,1.01,y,1,.1,0,'blood')
 };
 const wall=y=>marks.wallBlood.get(4)[64*64+Math.floor(y*64)];
 const floor=y=>marks.tiles[0][8+Math.floor(y*32)*16];
 splash(.0625);
 marks.advance(2,level,2);
 splash(.4375);
 marks.advance(1,level,2);
 const half=age=>marks.blend(0xff000000,0xffffffff,age)>>>0;
 assert.equal(half(wall(.0625)>>8),0xff808080);
 assert.equal(half(floor(.0625)>>>24),0xff808080);
 assert.equal(half(wall(.4375)>>8),0xffffffff);
 assert.equal(half(floor(.4375)>>>24),0xffffffff);
 marks.advance(1,level,2);
 assert.equal(wall(.0625),0);assert.equal(floor(.0625),0);
 assert(wall(.4375)&&floor(.4375));
 marks.advance(2,level,2);
 assert(!marks.wallBlood.size&&!marks.tiles.some(Boolean));
 const revision=marks.revision;
 marks.advance(1,level,2);assert.equal(marks.revision,revision)
});

test('split bodies fade independently of floor and wall blood, including after wall damage eviction',()=>{
 const width=32,art={theme:1};
 const level={art,cells:Array(width*width).fill({solid:true,base:0,top:2}),spans:[]};
 const marks=createBlood(width,x=>x>=6?2:0),ink=marks.palette(1);
 const victim={x:5.1,y:4.5,z:0,slot:1},pilot={x:4,y:4.5,finish:{move:'slice',angle:0}};
 marks.stain({...victim,x:2},level,ink);
 assert(!marks.wallBlood.size);
 marks.finish(victim,level,ink,pilot,2,0);
 const key=(6+4*width/2)*4;
 assert(marks.wallBlood.get(key)?.some(Boolean));
 assert(!marks.wallBlood.has(key+1));
 // The landing adds low splashes, closer to the floor than the blade strike.
 const bottom=()=>Math.max(...Array.from(marks.wallBlood.values(),pixels=>pixels.findLastIndex(Boolean)>>6));
 const strike=bottom();
 const remainsLife=2;
 marks.advance(1.5,level,remainsLife);
 assert(bottom()>strike);
 const floor=()=>marks.tiles.map(p=>p?.map(color=>color&0xffffff)),fresh=floor();
 assert.equal(marks.halves.length,2);
 marks.advance(.5,level,remainsLife);assert.equal(marks.halves.length,0);
 assert.deepEqual(floor(),fresh);
 const walls=Array.from(marks.wallBlood,([face,pixels])=>[face,pixels.slice()]);
 for(let i=0;i<60;i++)marks.mark(level,art,i%12+.5,1.05+Math.floor(i/12),1,0,.1,2);
 assert.deepEqual([...marks.wallBlood],walls);
 marks.advance(4,level,remainsLife);
 assert(!marks.wallBlood.size&&!marks.tiles.some(Boolean));
 assert.equal(marks.walls.size,48);assert(marks.debrisTiles.some(Boolean));
 marks.advance(2,level,remainsLife);
 assert(!marks.walls.size&&!marks.debrisTiles.some(Boolean))
});

test('match preparation shares pickup icons with the minimap and draws the lower floor',()=>{
 const noop=()=>{},drawn=[],labels=[];
 const surface=(width,height)=>({canvas:{width,height},fillRect:noop,drawImage:noop});
 const panel=matchPanel({surface,sprite:noop,rect:noop,txt:text=>labels.push(text),colors:[],tierColors:[]});
 const map=panel.createMinimap({
  N:4,layouts:[{theme:1,portals:[],ramps:[],fields:[]}],lifts:[],humanColors:[],ammoColors:[],
  indexAt:()=>0,levelOf:()=>0,wall:()=>false,free:()=>true,poly:noop,needsAmmo:()=>true
 });
 const level={id:0,map:Array(4).fill('....'),spans:[{low:-1,top:2}],steps:[0],terrain:[2],
  drops:[{x:1,y:2,k:'h',t:0},{x:2,y:2,k:'i',gun:0,t:0}]};
 level.mini=map.mapFloor(level);
 level.lowerMini=map.mapFloor(level,true);
 const g={save:noop,restore:noop,translate:noop,rotate:noop,drawImage:icon=>drawn.push(icon)};
 map.draw(g,level,{x:2,y:2,z:-1,angle:0},[],[],null,null,0);
 assert.deepEqual(labels,['VAULT','B1']);
 assert.equal(drawn[0],level.lowerMini);
 assert.equal(drawn[1],map.mapItems.h);
 assert.equal(drawn[2],map.mapAmmo[0])
});

test('the bronze frame is reused while health and armor drain on the same baseline',()=>{
 const noop=()=>{},bronze={},frame={},fills=[],labels=[];
 let builds=0;
 const surface=(w,h)=>{
  assert.deepEqual([w,h],[2111,201]);builds++;
  return {canvas:frame,drawImage:noop,clearRect:noop,beginPath:noop,lineTo:noop,closePath:noop,clip:noop}
 };
 const panel=matchPanel({bronze,surface,sprite:noop,rect:noop,bevel:noop,heavy:noop,gradient:noop,
  armorCap:200,slots:[6],txt:(text,x,y)=>{if(typeof text==='string')labels.push([text,y])}});
 assert.equal(builds,1,'Prepare the bronze frame before the first HUD draw');
 const g={clearRect:noop,drawImage(image,...args){
  if(image===bronze)fills.push(args);
  else assert.equal(image,frame)
 }};
 const paint=(hp,armor)=>panel.paintStatus(g,{gun:6,hp,armor,kills:2},100,0,[]);
 paint(50,100);
 assert.deepEqual(labels,[['HEALTH',159],['ARMOR',159],['FRAGS',166]]);
 assert.deepEqual(fills,[[175,201,175,37,626,152,175,37],[350,201,175,37,1312,152,175,37]]);
 fills.length=0;
 paint(150,0);
 assert.deepEqual(fills,[[0,201,350,37,451,152,350,37]]);
 assert.equal(builds,1)
});

test('the coronation follows the countdown, uses winner colors and never crowns a draw',()=>{
 const noop=()=>{},portraits=[],lights=[],crops=[],g={save:noop,restore:noop,translate:noop,scale:noop,beginPath:noop,rect:noop,clip:noop,drawImage:(_, ...args)=>crops.push(args)};
 const panel=matchPanel({sprite:noop,rect:noop,bevel:noop,glow:(...args)=>lights.push(args),pilotRow:()=>({height:80}),human:()=>true,
  palette:()=>['#000000','#12aabc'],king:(...args)=>portraits.push(args),breakSeconds:5});
 const recap={result:{}};
 const paint=(time,left,winner)=>panel.throne(g,320,310,640,false,time,recap,0,0,left,winner,null,{});
 paint(0,5,{});assert.deepEqual(portraits,[]);
 assert.deepEqual(crops,[[0,0,88,80,-22,-20,44,40]]);
 paint(1.1,4,{});paint(3.1,2,{});assert.deepEqual(portraits,[[g],[g]]);
 assert.deepEqual(lights,[[0,1,29,'#12aabc82'],[0,1,29,'#12aabc82']]);
 paint(3.5,2,null);assert.equal(portraits.length,2)
});

test('HUD expressions use the full source frame and keep the same overlay coordinates',()=>{
 const noop=()=>{},draws=[],moves=[],wounds=[];
 const g={save:noop,restore:noop,scale:noop,beginPath:noop,lineTo:noop,closePath:noop,clip:noop,
  translate:(...args)=>moves.push(args),drawImage:(_,...args)=>draws.push(args)};
 let strip;
 const panel=matchPanel({sprite:noop,rect:noop,frenzy:()=>false,empowered:()=>false,
  palette:noop,pilotRow:()=>strip,bloodArt:{portrait:(_,hp)=>wounds.push(hp)}});
 for(const height of [40,80]){
  const width=height*44/40;
  strip={width:4*width,height};
  for(let frame=0;frame<4;frame++){
   panel.portrait(g,{suit:35,hp:70,angle:0,dead:frame===3},1,null,frame===2,frame===1,0,Math.PI/2);
   assert.deepEqual(draws.pop(),[frame*width,0,width,height,0,0,44,40]);
   if(frame===2)assert.deepEqual(moves.at(-1),[2,1]);
   assert.equal(wounds.pop(),70)
  }
 }
});

test('projectile cycles and explosions have distinct drawings on a fixed grid',()=>{
 function surface(width,height){
  const canvas={width,height,marks:[]};
  return new Proxy({canvas,
   createLinearGradient(){return {addColorStop(){}}},
   fillRect(...rect){canvas.marks.push([this.fillStyle,...rect])},
   drawImage(){canvas.marks.push(['base'])}
  },{get:(g,k)=>g[k]??((...args)=>canvas.marks.push([k,...args]))})
 }
 const art=attackArt(surface);
 assert.equal(art.mantaBlades.length,2);
 assert.equal(art.thorns.length,3);
 for(const frames of [art.sun,...art.foci,art.orrery,art.judge,art.round,...art.mantaBlades,...art.crescent,...art.thorns,...art.briars,art.corona,...art.spires,art.iceShard,art.prism,art.parallaxSight,art.rocketMotor,art.rocketNose,
   art.exhaust,art.torch,art.steam,art.nozzle,art.fireball]){
  assert.equal(frames.length,frames===art.fireball?11:8);
  assert.equal(new Set(frames.map(f=>JSON.stringify(f.marks))).size,frames.length);
  for(const frame of frames){
   assert.equal(frame.width,frames[0].width);assert.equal(frame.height,frames[0].height);
   assert(frame.marks.length>0)
  }
 }
 // Both detail modes span the full cut, stop at cover and expire
 // without adding a second cue during the enemy's recovery.
 for(const compact of [false,true])for(const kind of ['tick','striker','tine']){
  function strike(age,wall=Infinity){
   const points=[],track={half:.6,reach:{striker:1.38,tine:3}};
   const at=(x,y)=>x<wall?{x,y,z:0}:null;
   art.projectMelee({kind,age},track,at,(last,x,y,z)=>{
    const point={x,y,z};points.push(point);return point
   },(p,z,h,img)=>{
    assert(img.marks.length&&h>0);points.push({...p,z})
   },compact);
   return points
  }
  assert(!strike(-.01).length&&!strike(.21).length);
  assert(strike(.04,.7).every(({x})=>x<.7));
  const points=strike(.04);
  assert(points.length&&points.every(({z})=>z>=0&&Number.isFinite(z)));
  if(kind==='tine'){
   assert(points.some(({x,y})=>x===3&&y===0));
   for(const side of [-.6,.6])assert(points.some(({x,y})=>x===3&&y===side))
  }
 }
 const impacts=new Set();
 for(let impact=0;impact<8;impact++){
  const origin={x:1,y:2,z:3},p={origin,impact,life:.45,t:.4,chip:0,size:.03,z:3.1};
  const shots=[],project=(point,z,h,img)=>shots.push({point,img});
  art.projectImpact(p,project);
  assert.deepEqual(shots.map(s=>s.point),[origin,p]);
  impacts.add(JSON.stringify(shots[0].img.marks));
  shots.length=0;
  art.projectImpact({...p,t:.1},project);
  assert.equal(shots.length,1);assert.equal(shots[0].point.z,p.z)
 }
 assert.equal(impacts.size,8);
 const area=art.fireball.map(f=>f.marks.length);
 assert(area[3]>area[0]*2&&area[10]<area[3]/3);
 const img={width:354,height:150};
 for(const end of [art.rocketMotor,art.rocketNose])for(let exposure=0;exposure<=4;exposure++){
  const drawn=[],noop=()=>{};
  const g={translate:noop,rotate:noop,save:noop,restore:noop,beginPath:noop,rect:noop,clip:noop,
   drawImage(image,x,y,w,h){
    if(image===img)assert.equal(w/h,img.width/img.height);
    drawn.push(image)
   }};
  const view={end,exposure,angle:0,length:1+1.36*exposure/4};
  art.drawRocket(g,img,0,0,50,view,true,noop,3);
  assert.equal(drawn.includes(img),exposure>0);
  assert.equal(drawn.includes(end[3]),exposure<4);
  assert(drawn.some(frame=>frame!==img))
 }
});

test('the submerged eye follows the viewer slowly and matches the sluice at every edge',()=>{
 const pool=Uint32Array.from({length:4096},(_,i)=>0xff000000+i);
 const {pixels,update}=sluiceEye(pool);
 const dark=x=>(pixels[96*256+128+x]&255)<60;
 update(0,9.5,15.5);
 assert(dark(0)&&!dark(36));
 const initial=pixels.slice();
 update(0,15,15.5);
 assert.deepEqual(pixels,initial);
 update(1,15,15.5);
 assert(dark(0)&&!dark(36));
 update(24,15,15.5);
 assert(!dark(0)&&dark(36));
 update(48,4,15.5);
 assert(!dark(0)&&dark(-36));
 for(let y=0;y<192;y++)for(let x=0;x<256;x++){
  if(x===0||x===255||y===0||y===191)
   assert.equal(pixels[y*256+x],pool[((x+32)&63)+64*((y+48)&63)])
 }
});

test('Mint blades keep four exposed tips and falling presses throw sparks on impact',()=>{
 function surface(width,height){
  const canvas={width,height,marks:[]};
  return new Proxy({canvas,
   getImageData(){return {data:new Uint8Array(0)}},
   createLinearGradient(){return {addColorStop(){}}},
   drawImage(image,...args){canvas.base=image;canvas.marks.push(args)},
   fillRect(...rect){canvas.marks.push([this.fillStyle,...rect])}
  },{get:(g,k)=>g[k]??(()=>{})})
 }
 const {blades,tally,mintmaster}=createMint({},surface).attacks;
 for(const frames of [blades,tally.strike,mintmaster.strike]){
  assert.equal(new Set(frames.map(f=>JSON.stringify(f.marks))).size,frames.length);
  assert(frames.every(f=>f.width===frames[0].width&&f.height===frames[0].height))
 }
 assert.equal(blades.length,8);
 for(const frame of blades){
  const tips=new Set();
  for(const [,x,y] of frame.marks){
   const dx=x-31.5,dy=y-31.5;
   if(Math.hypot(dx,dy)>28)tips.add(Math.floor(Math.atan2(dy,dx)*2/Math.PI+.5)&3)
  }
  assert.equal(tips.size,4);
  assert(frame.marks.length<frame.width*frame.height/2)
 }
 assert.notDeepEqual(tally.press.marks,mintmaster.press.marks);
 for(const {press,strike} of [tally,mintmaster]){
  assert(press.marks.length>0);
  assert.equal(strike.length,5);
  for(const frame of strike){
   assert.equal(frame.base,press);
   assert.deepEqual(frame.marks[0],[(frame.width-press.width)/2,0])
  }
 }
});
