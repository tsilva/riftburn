import test from 'node:test';
import assert from 'node:assert/strict';
import {createBlood} from '../src/blood.js';
import {animateChamber,relicFrames,plumeFrames} from '../src/relics.js';
import {matchPanel} from '../src/match-panel.js';

test('all chambers have eight landmark and weather frames, isolated animated tiles and reversible skies',()=>{
 const draw={};
 for(const k of ['rect','poly','bevel','line','glow','circ','stud'])draw[k]=()=>{};
 const sprite=(w,h,paint)=>{paint();return {w,h}};
 for(let theme=0;theme<3;theme++){
  const tex=Object.fromEntries([...'BP~'].map(k=>[k,Uint32Array.from({length:8192},(_,i)=>i)]));
  const horizon=new Uint32Array(1536*256),art={tex,horizon};
  const cycle=animateChamber(art,theme);
  assert.equal(relicFrames(theme,draw,sprite).length,8);
  assert.equal(plumeFrames(theme,draw,sprite).length,8);
  if(theme!==1){
   const k=theme?'P':'B';
   assert.notDeepEqual(cycle.frames[0][k],cycle.frames[2][k]);
   assert.equal(tex[k][2048],2048);
   assert.notDeepEqual(cycle.frames[0]['~'],cycle.frames[1]['~'])
  }
  cycle.update(0);const first=horizon.slice();
  cycle.update(83);cycle.update(0);assert.deepEqual(horizon,first)
 }
});

test('torch spill does not accumulate or drift when revisiting an animation frame',()=>{
 const lights={floor:new Uint32Array(1024),walls:new Uint32Array(1024),torches:[{x:2,y:2}]};
 const cycle=animateChamber({tex:{},horizon:[]},1);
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
 assert(marks.tiles.some(Boolean));
 assert.equal(marks.walls.size,1);
 const patch=marks.walls.get(4);
 assert(patch.some(Boolean));assert.equal(patch[0],0);
 assert.equal(marks.walls.get(5),undefined);
 for(let i=0;i<60;i++)marks.mark(level,art,i%12+.5,1.05+Math.floor(i/12),1,0,.1,2);
 assert.equal(marks.walls.size,48);assert(!marks.walls.has(4));assert([...marks.walls.values()].includes(patch));
 assert(tile.every(value=>value===0xff112233));
 marks.clear();assert.equal(marks.walls.size,0);assert(!marks.tiles.some(Boolean))
});

test('the coronation follows the countdown, uses winner colors and never crowns a draw',()=>{
 const noop=()=>{},eyes=[],g={save:noop,restore:noop,translate:noop,scale:noop,beginPath:noop,rect:noop,clip:noop,drawImage:noop};
 const panel=matchPanel({sprite:noop,rect:noop,bevel:noop,glow:noop,pilotRow:()=>true,human:()=>true,
  palette:()=>['#000000','#12aabc'],king:(_r,_x,_y,eye)=>eyes.push(eye),breakSeconds:5});
 const recap={result:{}};
 const paint=(time,left,winner)=>panel.throne(g,320,310,640,false,time,recap,0,0,left,winner,null,{});
 paint(0,5,{});assert.deepEqual(eyes,[]);
 paint(1.1,4,{});paint(3.1,2,{});assert.deepEqual(eyes,['#12aabc','#12aabc']);
 paint(3.5,2,null);assert.equal(eyes.length,2)
});
