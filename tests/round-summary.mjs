import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import simulate from './simulation.cjs';
import {createRoundSummary} from '../src/round-summary.js';
import {createRecapView} from '../src/recap-view.js';

const arenas=JSON.parse(readFileSync('src/arenas.json','utf8'));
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

test('a late private join follows the server countdown and only records the next round',()=>check(`
 const fire='#ff3212';
 // The Worker simulation strips the browser's media keys.
 const sheets=${JSON.stringify(arenas.map(a=>a.sheet))};
 layouts.forEach((layout,i)=>layout.sheet=sheets[i]);
 startMatch(sheets.length-1);room={code:'PRIVATE',privateMatch:true};
 arena.roster('self',[['other',{suit:2,nickname:'VIPER'}]]);
 const state=JSON.parse(JSON.stringify(arena.snapshot()));
 const requested=[];
 recapArt=async sheet=>requested.push(sheet);
 state.left=0;state.nextIn=3;state.w=-1;
 for(const count of [3,2,1]){
  state.nextIn=count;
  assert(arena.receive('self',state));
  assert.equal(nextIn,count);assert.equal(roundOutcome(),'DRAW');
  assert.equal(recap.result,null);assert.equal(writes,0)
 }
 assert.deepEqual(requested,[sheets.at(-1),sheets[0]]);
 resetArena(0);
 const next=JSON.parse(JSON.stringify(arena.snapshot()));
 next.r++; // The fixture uses the same simulation to send and receive.
 assert(arena.receive('self',next));assert.equal(nextIn,0);
 assert.deepEqual(requested,[sheets.at(-1),sheets[0],sheets[0],sheets[1]]);
 next.p[0][3][7]=1;next.left=0;next.nextIn=5;next.w=next.p[0][0];
 assert(arena.receive('self',next));
 assert.equal(recap.result.outcome,'VICTORY');
 assert.deepEqual([...saved.keys()],['riftburn.best.private.0'])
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

const noop=()=>{};
function recapContext(detail=1){
 return {
  canvas:{width:640*detail},save:noop,restore:noop,translate:noop,drawImage:noop,
  scale(x,y){assert.equal(x,1/(this.canvas.width/640));assert.equal(x,y)}
 }
}

test('every ordered pair reuses the two arena illustrations across countdown ticks',()=>{
 const images=new Map(arenas.map(({sheet})=>[sheet,readFileSync('src/'+sheet+'-gate.webp')]));
 const layers=[],labels=[],titles=[],landmarks={},crystals=[];
 const g=recapContext();
 const draw=createRecapView({
  landmarks,surface:()=>({fillRect:noop,createLinearGradient:()=>({addColorStop:noop}),
   drawImage:(image,...coords)=>image===landmarks?crystals.push(coords):layers.push(image)}),
  recapArt:{peek:sheet=>images.get(sheet)},txt:text=>labels.push(text),
  gradient:()=>({}),rect:(x,y,w,h,paint)=>{
   if(typeof paint==='object')titles.push([x,y,w,h])
  }
 });
 for(const from of arenas)for(const to of arenas){
  layers.length=labels.length=crystals.length=0;
  for(const count of [5,4]){
   titles.length=0;
   draw(g,640,360,from,to,{outcome:'VICTORY',highlights:[],peak:0,place:'1 / 8'},[],count);
   assert.ok(titles.some(([x,y])=>x<220&&y<90));
   assert.ok(titles.some(([x,y])=>x>320&&y>250&&y<290));
   assert.ok(titles.some(([x,y])=>x>450&&y>290));
   assert.ok(titles.flat().every(Number.isInteger))
  }
  assert.equal(layers.length,2);
  assert.equal(layers[0],images.get(from.sheet));assert.equal(layers[1],images.get(to.sheet));
  assert.equal(crystals.length,[from,to].filter(a=>a.sheet==='frost').length);
  for(const coords of crystals)assert.deepEqual(coords.slice(0,4),[192,0,128,128]);
  assert.ok(labels.includes(from.name)&&labels.includes('UP NEXT'))
 }
});

test('recaps retain the canvas pixel density across resize and release the cached painting',()=>{
 const sizes=[];
 const g={...recapContext(2),drawImage:(img,x,y,w,h)=>assert.deepEqual([x,y,w,h],[0,0,640,360])};
 const draw=createRecapView({
  surface:(w,h)=>{sizes.push([w,h]);return {scale:(x,y)=>assert.equal(x*640,w),fillRect:noop,createLinearGradient:()=>({addColorStop:noop})}},
  recapArt:{peek:noop},rect:noop,gradient:noop,txt:noop
 });
 const tick=()=>draw(g,640,360,arenas[0],arenas[1],{outcome:'DRAW'},[],3);
 tick();tick();g.canvas.width=1920;tick();draw.release();tick();
 assert.deepEqual(sizes,[[1280,720],[1920,1080],[1920,1080]])
});

test('recap portraits use the full idle frame, reuse thumbnails and accept late pages',()=>{
 const requests=[],crops=[],faces=[],g=recapContext(2),paint=['#123456','#abcdef'];
 const previewPage=async page=>requests.push(page);
 previewPage.peek=noop;
 const portraitPage={peek:page=>page===0?()=>({width:352,height:80}):null};
 const draw=createRecapView({
  previewPage,portraitPage,recapArt:{peek:noop},rect:noop,gradient:noop,txt:noop,
  surface:(width,height)=>({canvas:{width,height},scale:noop,fillRect:noop,
   createLinearGradient:()=>({addColorStop:noop}),drawImage:(strip,...args)=>crops.push([strip.width,...args])})
 });
 g.drawImage=(img,x,y,w,h)=>{if(w<640)faces.push([img.width,img.height,w,h])};
 const tick=()=>draw(g,640,360,arenas[0],arenas[1],{outcome:'DRAW'},
  [0,35,null].map(avatar=>({name:'ACE',kills:4,deaths:2,avatar,paint})),3);
 tick();tick();
 assert.deepEqual(requests,[0,4]);
 assert.deepEqual(crops,[[352,0,0,88,80,0,0,36,32]]);
 previewPage.peek=page=>page===4?(color,index)=>{
  assert.equal(color,paint);assert.equal(index,3);return {width:88,height:80}
 }:null;
 tick();tick();
 assert.deepEqual(crops[1],[88,0,0,88,80,0,0,36,32]);
 assert.equal(crops.length,2);
 assert.deepEqual(faces,Array(6).fill([36,32,18,16]));
 draw.release();tick();assert.equal(crops.length,4)
});

test('standings keep whole pixels and separate columns at every canvas density',()=>{
 for(const detail of [1,2,3]){
  const calls=[],faces=[],g=recapContext(detail);
  g.drawImage=(img,x,y,w,h)=>{if(w<640)faces.push({img,x,y,w,h})};
  const draw=createRecapView({
   portraitPage:{peek:()=>()=>({width:352,height:80})},
   surface:(width,height)=>({canvas:{width,height},drawImage:noop,scale:noop,fillRect:noop,createLinearGradient:()=>({addColorStop:noop})}),
   recapArt:{peek:noop},rect:noop,gradient:noop,
   txt(value,x,y,cell,color,align,bold,spacing){
    const n=String(value).length,advance=cell*(5+spacing)+bold;
    const width=advance*(n-1)+5*cell+bold;
    assert.ok([x,y,cell,bold].every(Number.isInteger)&&cell>0);
    assert.ok(Math.abs(advance-Math.round(advance))<1e-8);
    if(x<320*detail&&y>=110*detail)calls.push([value,x,y,width])
   }
  });
  for(const n of [8,12,13,20,31,32]){
   const rows=Array.from({length:n},(_,i)=>({name:'PLAYER'+String(i).padStart(2,'0'),kills:130-i,deaths:i,self:i===2,avatar:i,paint:['red','gold']}));
   calls.length=faces.length=0;
   draw(g,640,360,arenas[0],arenas[1],{outcome:'WWWW8888 WINS'},rows,3);
   assert.equal(calls.length,n*3);
   assert.equal(faces.length,n);
   const positions=new Set(),columns=new Set();
   for(const [i,row] of rows.entries()){
    const [[name,x,y,width],[kills,kx,ky,kw],[deaths,dx,dy,dw]]=calls.slice(i*3,i*3+3);
    const face=faces[i];
    assert.equal(face.img.width,face.w*Math.max(2,detail));
    assert.equal(face.img.height,face.h*Math.max(2,detail));
    assert.ok((face.x+face.w)*detail<x);
    if(i&&face.x===faces[i-1].x)assert.ok(faces[i-1].y+faces[i-1].h<face.y);
    assert.equal(y,ky);assert.equal(y,dy);
    assert.ok(x+width<kx-kw/2&&kx+kw/2<dx-dw/2);
    assert.deepEqual([name,kills,deaths],[row.name,row.kills,row.deaths]);
    assert.ok(y+7*detail<276*detail);
    positions.add(x+','+y);columns.add(x)
   }
   assert.equal(positions.size,n);
   assert.equal(columns.size,n>12?2:1)
  }
 }
});

test('joining uses only the assigned gate and clears it on reconnect',async()=>{
 const {createConnectionView}=await import('../src/connection-view.js');
 let loads=0;
 const portal={width:1280,height:720},images=[],labels=[],cache=new Map();
 const g={canvas:{width:1280},save:noop,restore:noop,scale:noop,translate:noop,
  drawImage:image=>images.push(image)};
 const draw=createConnectionView({
  art:()=>images.push('cover'),logo:'logo',loadPortal:async()=>{loads++;return portal},
  portrait:(suit,color)=>{assert.equal(suit,2);assert.equal(color,3)},
  recapArt:{peek:sheet=>cache.get(sheet)},
  rect:(...args)=>assert(args.slice(0,4).every(Number.isFinite)),
  glow:noop,poly:noop,gradient:noop,heavy:text=>labels.push(text),txt:noop
 });
 function render(status,destination){
  images.length=labels.length=0;
  return draw(g,640,360,{status,nickname:'TEST',color:3,attempt:2,attemptLimit:4},destination,2,false,1)
 }
 assert.match(render('CONNECTING'),/PUBLIC ARENA/);
 assert.deepEqual(images,['cover','logo']);assert(labels.includes('TEST'));assert.equal(loads,0);
 for(const arena of arenas){
  // A prior map can still be resident while this one is loading.
  assert.match(render('',arena),/CONNECTING/);
  assert.deepEqual(images,['cover','logo']);
  const gate={width:1024,height:1024,sheet:arena.sheet};
  await Promise.resolve();
  cache.set(arena.sheet,gate);
  assert(render('',arena).includes(arena.name));
  assert.deepEqual(images,[gate]);
  assert.match(render('RECONNECTING'),/ATTEMPT 2 OF 4/);
  assert.deepEqual(images,[portal])
 }
 assert.match(render('ALL ARENAS FULL'),/Auto retry/);
 assert(labels.includes('AUTO RETRY'));assert.equal(loads,1)
});
