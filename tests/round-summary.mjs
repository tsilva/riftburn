import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import simulate from './simulation.cjs';
import {createRoundSummary} from '../src/round-summary.js';
import {createOfflineRecap} from '../src/offline-recap.js';

const check=body=>simulate(`
 ${createRoundSummary}
 const saved=new Map();
 let writes=0;
 const localStorage={getItem:key=>saved.get(key),setItem(key,value){writes++;saved.set(key,value)}};
 recap=createRoundSummary();
 ${body}
`);

test('a seated player gets one recap from the final accepted snapshot, even after a death',()=>check(`
 const fire='#ff3212';
 startMatch();room={};
 arena.roster('self',[['other',{suit:2,nickname:'VIPER'}]]);
 const state=JSON.parse(JSON.stringify(arena.snapshot()));
 const self=state.p[0],other=state.p.find(r=>r[1]==='other');
 const accept=()=>assert(arena.receive('self',state));
 accept();
 self[3][7]=3;state.t=1;accept();accept();
 self[3][8]=1;self[3][9]=2;state.t=2;accept();
 assert.equal(streak,0);assert.equal(writes,0);
 self[3][9]=0;state.t=6;accept();
 self[3][7]=4;other[3][7]=4;state.t=7;
 state.left=0;state.nextIn=5;state.w=other[0];
 assert(!arena.receive('self',{...state,nextIn:6}));assert.equal(writes,0);
 accept();
 const result=recap.result;
 assert.equal(result.place,'2 / 2');assert.equal(result.outcome,'VIPER WINS');
 assert.equal(result.deaths,1);assert.equal(result.frags,4);assert.equal(result.peak,3);
 assert.deepEqual(result.highlights,['TRIPLE KILL']);
 assert(result.newFrags&&result.newStreak);
 state.nextIn=4;accept();assert.equal(recap.result,result);assert.equal(writes,1);
 assert.deepEqual([...saved.keys()],['riftburn.best.public.0']);
 assert.deepEqual(JSON.parse([...saved.values()][0]),{frags:4,streak:3});
 state.r++;accept();assert.equal(recap.result,null);assert.equal(writes,1);
 state.r++;state.left=120;state.nextIn=0;state.w=-1;accept();
 state.left=0;state.nextIn=5;accept();
 assert.equal(recap.result.peak,0);assert.equal(recap.result.newFrags,false);
 assert.equal(writes,1)
`));

test('offline wins include the final frag and reset the streak on a new map',()=>check(`
 startMatch();me.kills=limit-1;
 const enemy=players[1];enemy.immune=0;
 damage(enemy,me,300);damage(enemy,me,300);
 assert.equal(recap.result.outcome,'VICTORY');
 assert.equal(recap.result.frags,20);assert.equal(recap.result.peak,1);
 assert.equal(recap.result.place,'1 / 8');
 startMatch(1);assert.equal(recap.best.frags,0);assert.equal(recap.result,null);
 startMatch(0);assert.equal(recap.best.frags,20);
 opts.skill=(opts.skill+1)%3;startMatch(0);assert.equal(recap.best.frags,0)
`));

test('personal records survive reloads, respect ties and isolate modes and maps',()=>check(`
 const p={kills:7,deaths:3},order=[p,{...p}];
 saved.set('riftburn.best.private.0','invalid');
 recap.start('private',0);recap.frag(3,2,true,true);recap.finish(p,order,'DRAW');
 assert.equal(recap.result.place,'1 / 2');
 assert.deepEqual(recap.result.highlights,['DOUBLE KILL','AIRBORNE X1','REVENGE X1']);
 recap=createRoundSummary();
 recap.start('public',0);assert.equal(recap.best.frags,0);
 recap.start('private',1);assert.equal(recap.best.frags,0);
 recap.start('private',0);assert.deepEqual(recap.best,{frags:7,streak:3});
 recap.frag(3,1);recap.finish(p,order,'DRAW');
 assert(!recap.result.newFrags&&!recap.result.newStreak);assert.equal(writes,1);
 recap.start('private',0);p.kills=6;recap.frag(4,1);recap.finish(p,order,'LOSS');
 assert(!recap.result.newFrags&&recap.result.newStreak);
 assert.deepEqual(recap.best,{frags:7,streak:4});
 localStorage.getItem=localStorage.setItem=()=>{throw Error('disabled')};
 recap.start('public',0);recap.frag(2,1);recap.finish(p,order,'LOSS');
 recap.start('public',0);assert.deepEqual(recap.best,{frags:6,streak:2})
`));

test('offline countdown waits for a ready arena, advances once and stops on exit',()=>check(`
 for(let i=0;i<layouts.length;i++){
  startMatch(i);menu('end');
  const level={id:nextMap()};
  assert.equal(recapTime,5);
  document.hidden=true;advanceRecap(10,level);assert.equal(recapTime,5);
  document.hidden=false;
  for(let n=4;n>0;n--){advanceRecap(1,level);assert.equal(recapTime,n)}
  advanceRecap(1,level);assert.equal(mode,'menu');
  level.cells={};
  advanceRecap(.01,level);
  const pilot=me;
  advanceRecap(6,level);assert.equal(me,pilot);
  assert.equal(mapId,(i+1)%layouts.length);
  assert.equal(mode,'play');assert.equal(recap.result,null);
  menu('end');menu();advanceRecap(6,level);assert.equal(mode,'menu');assert.equal(me,pilot)
 }
`));

test('every ordered pair reuses the two arena illustrations across countdown ticks',()=>{
 const arenas=JSON.parse(readFileSync('src/arenas.json','utf8'));
 const images=new Map(arenas.map(({sheet})=>[sheet,readFileSync('src/'+sheet+'-gate.webp')]));
 const noop=()=>{},layers=[],labels=[];
 const g={save:noop,restore:noop,translate:noop,drawImage:noop};
 const draw=createOfflineRecap({
  surface:()=>({fillRect:noop,createLinearGradient:()=>({addColorStop:noop}),drawImage:image=>layers.push(image)}),
  recapArt:{peek:sheet=>images.get(sheet)},rect:noop,heavy:noop,gradient:noop,txt:text=>labels.push(text)
 });
 for(const from of arenas)for(const to of arenas){
  layers.length=labels.length=0;
  for(const count of [5,4])draw(g,640,360,from,to,{outcome:'VICTORY',highlights:[]},[],count);
  assert.equal(layers.length,2);
  assert.equal(layers[0],images.get(from.sheet));assert.equal(layers[1],images.get(to.sheet));
  assert.ok(labels.includes(from.name)&&labels.includes(to.name))
 }
});
