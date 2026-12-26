import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {matchLoader} from '../src/match-loader.js';

function setup(){
 const status={},button={},dialog=Object.assign(new EventTarget(),{
  open:false,
  querySelector:name=>name==='p'?status:button,
  showModal(){this.open=true},
  close(){this.open=false;this.dispatchEvent(new Event('close'))}
 });
 const loads=[],games=[];
 const loader=matchLoader(()=>{
  const load=Promise.withResolvers();
  loads.push(load);
  return load.promise
 },dialog);
 return {dialog,status,button,loads,games,warm:loader.warm,start:()=>loader.start(data=>games.push(data))}
}

test('match assets load once on intent and are reused on replay',async()=>{
 const {dialog,loads,games,warm,start}=setup();
 assert.equal(loads.length,0);
 const wait=warm();
 assert.equal(warm(),wait);
 const game=start();
 assert.equal(dialog.open,true);
 assert.deepEqual(games,[]);
 loads[0].resolve('assets');
 await game;
 assert.equal(dialog.open,false);
 await start();
 assert.deepEqual(games,['assets','assets']);
 assert.equal(loads.length,1)
});

test('returning to the menu cancels pending play without wasting the download',async()=>{
 const {button,loads,games,start}=setup();
 const game=start();
 button.onclick();
 loads[0].resolve('assets');
 await game;
 assert.deepEqual(games,[]);
 await start();
 assert.deepEqual(games,['assets']);
 assert.equal(loads.length,1)
});

test('preparation failure offers a way back and allows a fresh attempt',async()=>{
 const {status,button,loads,games,start}=setup();
 const game=start();
 loads[0].reject(new Error('offline'));
 await game;
 assert.match(status.textContent,/try again/);
 assert.deepEqual(games,[]);
 button.onclick();
 const next=start();
 loads[1].resolve('retry');
 await next;
 assert.deepEqual(games,['retry'])
});

test('the lava bake yields on slow devices without changing the animated texture',async()=>{
 const {createLava}=await import('../src/environments.js');
 let yields=0,clock=0;
 const uninterrupted=await createLava(()=>assert.fail('unnecessary yield'),()=>0);
 const sliced=await createLava(async()=>{yields++},()=>clock++);
 assert.ok(yields>0);
 for(let i=0;i<256;i++){
  const pose=[i*2.7-8,i/5,3+i*1.1,i/2];
  assert.equal(sliced(...pose),uninterrupted(...pose))
 }
});

test('cold frames start at reduced detail and settle using measured work',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 for(const [ms,interval,expected] of [[22,25,.55],[9,16,2/3],[3,50,2/3],[5,16,.8]]){
  const scale=renderScale();
  assert.equal(scale.value,2/3);
  for(let i=0;i<12;i++)scale.sample(ms,interval);
  assert.equal(scale.value,expected);
  for(let i=0;i<12;i++)scale.sample(5,16);
  assert.equal(scale.value,expected===.8?1:expected)
 }
});

test('warmup budgets for the projected scenery pixel count and ignores one cold outlier',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 for(const touch of [false,true]){
  const scale=renderScale(touch);
  scale.warmup([85,1,1.5]);
  assert.equal(scale.value,touch?.4:2/3);
  scale.warmup([3,91,2]);
  assert.equal(scale.value,.4);
  scale.warmup([8,5,4]);
  assert.equal(scale.value,.3);
  scale.warmup([24,9,21]);
  assert.equal(scale.value,.3);
  for(let i=0;i<12;i++)scale.sample(4,16);
  assert.equal(scale.value,.4)
 }
});

test('match preparation yields to the browser or a timer between batches',async()=>{
 const source=readFileSync('src/game.js','utf8');
 const step=source.slice(source.indexOf('const yieldPaint='),source.indexOf('const loadRoster='));
 const run=new Function('globalThis','setTimeout',step+'return yieldPaint()');
 const pending=Promise.withResolvers();
 const scheduler={yield(){assert.equal(this,scheduler);return pending.promise}};
 assert.equal(run({scheduler},assert.fail),pending.promise);
 pending.resolve();
 for(const browser of [{},{scheduler:{}}]){
  let resume;
  const timer=run(browser,(resolve,ms)=>{assert.equal(ms,0);resume=resolve});
  resume();await timer
 }
});

test('solo starts at spawn even with two queued timestamps from loading',()=>{
 const source=readFileSync('src/game.js','utf8');
 const start=source.slice(source.indexOf('function startPrepared('),source.indexOf('const inviteDialog='));
 const loop=source.slice(source.indexOf('function loop(time)'),source.indexOf(' smirk=max(0,smirk-delta);',source.indexOf('function loop(time)')));
 const run=new Function('offline',`
  let last=100,tNow,now=230;
  const performance={now:()=>now},ac=null,match={start:play=>play()};
  const density=1,devicePixelRatio=1,stepWheel=()=>{},min=Math.min;
  ${start}
  ${loop}
   return delta
  }
  startPrepared(()=>{now=240});
  now=242;const first=loop(120);
  now=249;const second=loop(235);
  now=262;return [first,second,loop(260)]
 `);
 assert.deepEqual(run(true),[.002,.007,.011]);
 assert.deepEqual(run(false),[.02,.09,.025])
});

test('opening preview uses the latest live camera and never publishes partial cells',async()=>{
 const source=readFileSync('src/game.js','utf8');
 const prepare=source.slice(source.indexOf('let viewPrepared='),source.indexOf('async function prepareScenery('));
 const run=new Function('assert','leave',`
  const level={id:0,starts:[{x:1,y:2}]},cells=[],me={peer:'local'},players=[me],layouts=[{theme:0}];
  const canvas={},ground=()=>0,spawnAngle=()=>0,look=.15,visibleGun=()=>1,palette=()=>[];
  let g=canvas,activeLevel=level,probes=0,previews=0,framed=false,nextIn=0,primed=false;
  function drawStatus(p,heat,prepareOnly){
   assert.equal(p,me);assert(prepareOnly);assert(!level.cells);primed=true
  }
  const resolution={value:.4,warmup(times){assert.equal(times.length,3)}};
  const room={ready:true,motion:{frame(){framed=true}}};
  const standings=()=>players,leaderboard=()=>{};
  const secondsLeft=120,clockCenter=n=>n,clockTime=t=>t;
  const matchClock=(n,t,warm)=>{assert.deepEqual([n,t,warm],[1,120,true])};
  const yieldPaint=async()=>{if(leave&&probes===3)activeLevel={}};
  function renderView(actor,pitch,scale,geometry,preview){
   assert.equal(level.cells,undefined);
   assert.equal(geometry,cells);
   if(!preview){assert.equal(scale,.3);probes++;return}
   assert(framed);assert.equal(actor,me);assert.equal(pitch,look);
   assert.equal(scale,resolution.value);previews++;g={}
  }
  ${prepare}
  return prepareView(level,cells,{}).then(()=>{
   assert.equal(g,canvas);assert.equal(probes,3);assert.equal(previews,leave?0:1);assert.equal(primed,!leave)
  })
 `);
 await run(assert,false);
 await run(assert,true)
});

test('online weapon preparation overlaps scenery and stops when the active arena changes',async()=>{
 const source=readFileSync('src/game.js','utf8');
 const bake=source.slice(source.indexOf('async function bakeScene('),source.indexOf('// Run both projection loops'));
 const run=new Function('assert','leave',`
  const level={id:0},layouts=[{}],residentMaps=new Set([0]),room={ready:true};
  const offline=false,window={},me={color:7},palette=p=>p.color,prepareGPU=null;
  const scenery=Promise.withResolvers(),prepareScenery=()=>scenery.promise;
  const loadRoster=async()=>({}),showArt=()=>{},renderCells=()=>[],prepareView=async()=>{};
  let activeLevel=level,batches=0;
  const drawWeapon={prepare(color){
   assert.equal(color,7);assert.equal(level.cells,undefined);
   return ++batches===2
  }};
  const yieldPaint=async()=>{if(batches&&leave)activeLevel=null};
  ${bake}
  const pending=bakeScene(level);
  return new Promise(resolve=>setImmediate(resolve)).then(async()=>{
   assert.equal(batches,leave?1:2);
   assert.equal(level.cells,undefined);
   scenery.resolve();await pending;
   assert.deepEqual(level.cells,[])
  })
 `);
 await run(assert,false);
 await run(assert,true)
});

test('GPU uploads use the loading arena or the announced intermission destination',async()=>{
 const source=readFileSync('src/game.js','utf8');
 const bake=source.slice(source.indexOf('async function bakeScene('),source.indexOf('// Run both projection loops'));
 const run=new Function('assert','active','nextIn','destination',`
  const offline=true,room=null,level={id:1,steps:[2],lighting:{}},layouts=[null,{art:{}}];
  const activeLevel=active?level:{},nextMap=()=>destination,residentMaps=new Set([1]);
  const cells=[],portals=[],powerArt={trackArt:{}},lavaSea={},uploads=[];
  const loadRoster=async()=>({}),prepareScenery=()=>{},renderCells=()=>cells,showArt=()=>{};
  const upload=input=>{
   assert.equal(level.cells,undefined);
   assert.equal(input.steps,level.steps);
   assert.equal(input.lighting,level.lighting);
   assert.equal(input.cells,cells);
   uploads.push(input)
  };
  // The device becomes available during the Canvas preview.
  let prepareGPU=active?undefined:upload;
  const prepareView=async()=>{prepareGPU=upload};
  ${bake}
  return bakeScene(level).then(()=>{assert.equal(level.cells,cells);return uploads.length})
 `);
 assert.equal(await run(assert,true,0,2),1);
 assert.equal(await run(assert,false,0,1),0);
 assert.equal(await run(assert,false,3,2),0);
 assert.equal(await run(assert,false,3,1),1)
});

test('solo warmup prepares spawn routes, portraits and weapons only for the active level',async()=>{
 const source=readFileSync('src/game.js','utf8');
 const prepare=source.slice(source.indexOf('async function prepareView('),source.indexOf('async function prepareScenery('));
 const run=new Function('leave',`
  const level={id:4,starts:['start']},layouts={4:{theme:4}},room=null,offline=true,viewPrepared=true;
  const colors=['a','b','c','d'],prepared=[];
  let activeLevel=level;
  const pilotRow=(color,id)=>prepared.push([color,id]);
  const walkCosts=(spawn,reverse)=>prepared.push([spawn,reverse]);
  const W=640,clockTime=t=>t,matchClock=(x,t,warm)=>prepared.push([x,t,warm]);
  const capacities=[0,50],arsenal=[null,{magazine:10}];
  const drawStatus=(p,heat,warm)=>prepared.push([p.ammo[1],p.mag[1],heat,warm]);
  const drawWeapon={prepare(color){prepared.push(["arsenal",color]);return true}};
  const yieldPaint=async()=>{if(leave&&prepared.length===6)activeLevel=null};
  const drawFighter={prepare(sprite,theme){prepared.push([sprite,theme])}};
  ${prepare}
  return prepareView(level,[],{enemy:p=>p.angle}).then(()=>prepared)
 `);
 const first=[['start',true],[320,0,true],['a',0],['arsenal','a'],['b',1],['arsenal','b']];
 const views=Array.from({length:9},(_,i)=>[i*Math.PI/8,4]);
 assert.deepEqual(await run(false),[...first,['c',2],['arsenal','c'],['d',3],['arsenal','d'],[50,10,false,true],...views]);
 assert.deepEqual(await run(true),first)
});

test('opening scenery reserves half a refresh before the first live sample',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 for(const rapid of [false,true]){
  const scale=renderScale();
  const opening=renderScale();
  opening.warmup([4.1,5,6],rapid);
  assert.equal(opening.value,rapid?.25:.3);
  scale.warmup([4,3,18],rapid);
  assert.equal(scale.value,rapid?.3:.4);
  scale.warmup([9,11,10],rapid);
  assert.equal(scale.value,rapid?.25:.3)
 }
});

test('only three slow startup probes lower the initial floor to 25%',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 for(const touch of [false,true]){
  const scale=renderScale(touch);
  scale.warmup([50,27,15]);
  assert.equal(scale.value,.3);
  scale.warmup([50,27,19]);
  assert.equal(scale.value,.25);
  for(let i=0;i<12;i++)scale.sample(3,16);
  assert.equal(scale.value,.3)
 }
});

test('severe consecutive render stalls trigger an early step even across sample windows',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 const scale=renderScale();
 const run=(n,ms)=>{for(let i=0;i<n;i++)scale.sample(ms,50)};
 run(2,45);run(8,3);run(2,45);
 assert.equal(scale.value,2/3);
 run(1,45);
 assert.equal(scale.value,.55);
 run(3,45);
 assert.equal(scale.value,.4);
 run(9,45);
 assert.equal(scale.value,.2);
 run(11,45);
 assert.equal(scale.value,.2);
 run(1,45);
 assert.equal(scale.value,.15)
});

test('sustained misses after a long frame get relief before the window ends',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 const scale=renderScale();
 for(const work of [39,5,21,19,36,26])scale.sample(work,16.67);
 assert.equal(scale.value,2/3);
 scale.sample(21,33);
 assert.equal(scale.value,.55);
 for(const work of [20,18,19])scale.sample(work,33);
 assert.equal(scale.value,.55,'One spike cannot trigger two immediate reductions')
});

test('scene scale ignores outliers and recovers after sustained headroom',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 const scale=renderScale();
 const run=(n,ms,interval)=>{for(let i=0;i<n;i++)scale.sample(ms,interval)};
 run(24,5,16);
 run(1,100,100);run(11,5,16);
 run(12,4,50); // A throttled tab alone should not reduce detail.
 assert.equal(scale.value,1);
 run(12,15,16);
 assert.equal(scale.value,.8);
 run(12,18,24);
 assert.equal(scale.value,2/3);
 run(12,13,16); // Keep two-thirds when frames still fit the budget.
 assert.equal(scale.value,2/3);
 run(12,18,24);
 assert.equal(scale.value,.55);
 run(12,4,50); // A throttled tab cannot recover or drop a level.
 assert.equal(scale.value,.55);
 run(120,5,16);
 assert.equal(scale.value,2/3);
 run(108,5,16);
 assert.equal(scale.value,2/3);
 run(12,5,16);
 assert.equal(scale.value,.8);
 run(120,5,16);
 assert.equal(scale.value,1)
});

test('touch rendering responds to sustained combat without chasing isolated stalls',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 const scale=renderScale(true);
 const run=(n,ms,interval=16.67)=>{for(let i=0;i<n;i++)scale.sample(ms,interval)};
 assert.equal(scale.value,.4);
 run(2,32,33);run(10,8);
 run(24,2,50);
 assert.equal(scale.value,.4);
 run(3,14);assert.equal(scale.value,.3);
 run(3,9,33);assert.equal(scale.value,.25);
 run(3,13);assert.equal(scale.value,.2);
 run(4,22);run(8,9);assert.equal(scale.value,.2);
 run(24,22);assert.equal(scale.value,.15);
 run(108,4);assert.equal(scale.value,.15);
 run(12,4);assert.equal(scale.value,.2);
 run(108,4);assert.equal(scale.value,.2);
 run(12,4);assert.equal(scale.value,.25);
 run(720,4);assert.equal(scale.value,1);
 const fast=renderScale(true);
 for(let i=0;i<48;i++)fast.sample(3,16.67);
 assert.equal(fast.value,1)
});

test('fighter masks preserve holes under bridges without drawing across the slab',async()=>{
 const {depthLookup}=await import('../src/render-scale.js');
 const w=89,h=65;
 for(const scale of [1,.55,.3,.15]){
  const width=Math.round(w*scale),height=Math.round(h*scale);
  const depth=Float32Array.from({length:width*height},(_,i)=>{
   const x=i%width,y=Math.floor(i/width);
   return x<3||y===3||y>=height-2||x%4===0&&y===6?2:10
  });
  const lookup=depthLookup(depth,width,height,w,h);
  const mask=new Uint8Array(w*h);
  const g={save(){},beginPath(){},rect(x,y,width,height){
   for(let i=y;i<y+height;i++)mask.fill(1,i*w+x,i*w+x+width)
  }};
  assert(!lookup.clipActor(g,2,w-3,1,h-1,11));
  assert(lookup.clipActor(g,2,w-3,1,h-1,5));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   assert.equal(!!mask[y*w+x],x>=2&&x<w-3&&y>=1&&y<h-1&&lookup(x,y)>=5)
  }
 }
});

test('depth follows the visible world through odd sizes and partial cover',async()=>{
 const {depthLookup}=await import('../src/render-scale.js');
 const {badgeAnchor}=await import('../src/badges.js');
 for(const [w,h] of [[640,310],[843,311],[550,363]])for(const scale of [1,.8,2/3,.55,.4,.3,.25,.2,.15]){
  const width=Math.round(w*scale),height=Math.round(h*scale);
  const buffer=Float32Array.from({length:width*height},(_,i)=>i);
  const get=depthLookup(buffer,width,height,w,h);
  for(let y=0;y<h;y+=17)for(let x=0;x<w;x+=11){
   const row=Math.floor((y+.5)*height/h),col=Math.floor((x+.5)*width/w);
   assert.equal(get(x,y),row*width+col)
  }
  assert.equal(get(w-1,h-1),buffer.length-1);
  // Walk the exact same column groups used by the sprite clipper.
  for(let x=0;x<w;x=get.ends[x]){
   const end=get.ends[x];
   assert(end>x&&end<=w);
   for(let i=x;i<end;i++)assert.equal(get(i,5),get(x,5));
   if(end<w)assert.notEqual(get(end,5),get(x,5))
  }
  for(let i=0;i<buffer.length;i++)buffer[i]=Math.sin(i)*10+5;
  for(let x=0;x<w;x+=7)for(const d of [1,5,9]){
   let top=x%17,bottom=h-x%29;
   while(top<bottom){
    const y=(top+bottom)>>1;
    if(get(x,y)+.002>=d)top=y+1;
    else bottom=y
   }
   assert.equal(get.bottom(x,x%17,h-x%29,d),top)
  }
  buffer.fill(2);
  assert(!badgeAnchor(320,150,80,5,get,w,h));
  buffer.fill(100,0,Math.round(130*height/h)*width);
  assert(badgeAnchor(320,150,80,5,get,w,h));
  assert.equal(get(320,150),2)
 }
});

test('WebP atlases decode to a bitmap and fall back to an image when unavailable',async t=>{
 const {decodeSheet}=await import('../src/match-art.js');
 const url='data:image/webp;base64,AP+A',bitmap={};
 for(const [object,key] of [[globalThis,'Image'],[globalThis,'createImageBitmap'],[Uint8Array,'fromBase64']]){
  const saved=Object.getOwnPropertyDescriptor(object,key);
  t.after(()=>{
   if(saved)Object.defineProperty(object,key,saved);
   else delete object[key]
  })
 }
 let decoded=0,blob;
 globalThis.Image=class {async decode(){decoded++}};
 Uint8Array.fromBase64??=value=>Buffer.from(value,'base64');
 globalThis.createImageBitmap=async source=>{blob=source;return bitmap};
 assert.equal(await decodeSheet(url),bitmap);
 assert.equal(blob.type,'image/webp');
 assert.deepEqual([...new Uint8Array(await blob.arrayBuffer())],[0,255,128]);
 assert.equal(decoded,0);
 assert.equal((await decodeSheet('/sheet.webp')).src,'/sheet.webp');
 globalThis.createImageBitmap=async()=>{throw Error('unsupported')};
 assert.equal((await decodeSheet(url)).src,url);
 globalThis.createImageBitmap=undefined;
 assert.equal((await decodeSheet(url)).src,url);
 assert.equal(decoded,3)
});

test('match art loads only the requested roster and retries failed transfers',async()=>{
 const {rosterLoader}=await import('../src/match-art.js');
 const calls=[],images=[];
 const loads=[0,1,2].map(id=>async()=>{
  calls.push(id);
  if(id===1&&calls.filter(x=>x===1).length===1)throw Error('offline');
  return {enemies:'enemy'+id}
 });
 const load=rosterLoader((id,...parts)=>[id,...parts],null,loads,async name=>{
  images.push(name);return name
 },async()=>'arsenal');
 const first=load(2);
 assert.equal(first,load(2));
 assert.deepEqual(await first,[2,'enemy2','arsenal',null]);
 assert.deepEqual(calls,[2]);
 await assert.rejects(load(1),/offline/);
 assert.equal(await load(2),await first);
 assert.deepEqual(await load(1),[1,'enemy1','arsenal',null]);
 assert.deepEqual(calls,[2,1,1]);
 assert.deepEqual(images,['enemy2','arsenal','enemy1'])
});

test('two maps share a pending arsenal download and can retry a failed decode',async()=>{
 const {rosterLoader}=await import('../src/match-art.js');
 let calls=0;
 const loaders=[0,1].map(enemies=>async()=>({enemies}));
 const load=rosterLoader((id,mobs,guns)=>guns,null,loaders,async src=>{
  if(src==='gear'&&calls===1)throw Error('decode');
  return src
 },async()=>{calls++;return 'gear'});
 const failures=await Promise.allSettled([load(0),load(1)]);
 assert(failures.every(r=>r.reason.message==='decode'));
 assert.equal(calls,1);
 assert.deepEqual(await Promise.all([load(0),load(1)]),['gear','gear']);
 assert.equal(calls,2)
});

test('spare a missed refresh on fast displays without downscaling idle tabs',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 const scale=renderScale();
 const run=(n,ms,hz)=>{for(let i=0;i<n;i++)scale.sample(ms,1000/hz)};
 run(12,6.8,120);
 assert.equal(scale.value,2/3);
 run(120,4,120);
 assert.equal(scale.value,.8);
 run(12,9.5,120);
 assert.equal(scale.value,2/3);
 run(12,4,20);
 assert.equal(scale.value,2/3);
 run(12,24,30);
 assert.equal(scale.value,.55);
 run(12,22,25);
 assert.equal(scale.value,.4);
 run(12,6,120);
 assert.equal(scale.value,.4,'A nearly doubled pixel count would miss the next refresh');
 run(12,3,120);
 assert.equal(scale.value,.55)
});

test('a short burst of expensive tilted frames at 60 Hz lowers only the larger scene sizes',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 const scale=renderScale();
 function turn(frames){
  for(let i=0;i<12;i++){
   const tilted=i>=12-frames;
   scale.forView(tilted);
   scale.sample(tilted?18:6,1000/60,!tilted)
  }
 }
 turn(2);assert.equal(scale.value,2/3);
 turn(3);assert.equal(scale.value,.55);
 turn(3);assert.equal(scale.value,.4);
 turn(3);assert.equal(scale.value,.4)
});

test('high refresh detail leaves room for bursts without reacting to a single slow pose',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 const scale=renderScale();
 const run=ms=>{for(let i=0;i<12;i++)scale.sample(ms(i),1000/120)};
 run(i=>i===6?11:6);
 assert.equal(scale.value,2/3);
 run(i=>i%4===2?9:6);
 assert.equal(scale.value,.55);
 run(i=>i%4===2?9:6);
 assert.equal(scale.value,.4);
 run(()=>3.8);
 assert.equal(scale.value,.4);
 run(i=>i%6===0?6:3);
 assert.equal(scale.value,.4,'A costly snapshot every six frames leaves no room to double the pixel count');
 run(()=>3);
 assert.equal(scale.value,.55)
});

test('level play reserves time for the very first tilted view without degrading fast cameras',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 const scale=renderScale();
 function level(n,ms){
  for(let i=0;i<n;i++){scale.forView(false);scale.sample(ms,8.33,true)}
 }
 level(12,5.6);
 assert.equal(scale.value,2/3);
 assert.equal(scale.forView(true),.55);
 for(let i=0;i<20;i++){
  scale.sample(5.6,8.33);
  level(1,5.6);
  assert.equal(scale.forView(true),.55)
 }
 level(144,1);
 const promoted=scale.value;
 assert(promoted>.55);
 assert.equal(scale.forView(true),promoted);
 const fast=renderScale();
 for(let i=0;i<60;i++)fast.sample(2,8.33,true);
 assert.equal(fast.forView(true),1)
});

test('a turn keeps room for snapshots even when the first one opens the window',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 for(const bursts of [1,2]){
  const scale=renderScale();
  for(let i=0;i<12;i++){
   scale.forView(false);
   scale.sample(i%6===0&&i<6*bursts?4:3,1000/120,true)
  }
  assert.equal(scale.forView(true),bursts===2?.55:2/3)
 }
});

test('a 120 Hz burst gets relief before the third frame at every window alignment',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 for(const touch of [false,true])for(const gap of [8.4,16.67,25])for(let offset=0;offset<12;offset++){
  const scale=renderScale(touch);
  scale.warmup([2,2,2],true);
  for(let i=0;i<12+offset;i++)scale.sample(5,8.33);
  scale.sample(12.1,8.5);
  assert.equal(scale.value,.4);
  scale.sample(9.6,gap);
  assert.equal(scale.value,.3);
  scale.sample(15.1,8.4);
  assert.equal(scale.value,.3,'The previous overrun cannot trigger a second reduction')
 }
});

test('the fast burst rule needs expensive work on both frames at high refresh',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 for(const [interval,first,second] of [[16.67,12.1,9.6],[8.33,20,5],[8.33,5,20],[8.33,9,9]]){
  const scale=renderScale();
  for(let i=0;i<4;i++)scale.sample(4,interval);
  scale.sample(first,interval);
  scale.sample(second,interval);
  assert.equal(scale.value,2/3)
 }
 const switched=renderScale();
 for(let i=0;i<12;i++)switched.sample(5,8.33);
 switched.sample(12.1,16.67);
 switched.sample(9.6,16.67);
 assert.equal(switched.value,2/3,'Two 60 Hz frames supersede the previous window')
});

test('a missed refresh stays in the fast display budget for the rest of the window',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 const scale=renderScale();
 for(let i=0;i<12;i++)scale.sample(9,i%3?16.67:8.33);
 assert.equal(scale.value,.55);
 for(let i=0;i<24;i++)scale.sample(9,16.67);
 assert.equal(scale.value,.55)
});

test('high refresh displays can leave emergency resolution without reaching 120 FPS',async()=>{
 const {renderScale}=await import('../src/render-scale.js');
 const scale=renderScale();
 for(let i=0;i<27;i++)scale.sample(50,50);
 assert.equal(scale.value,.15);
 for(let i=0;i<120;i++)scale.sample(6,8.33);
 assert.equal(scale.value,.2)
});

test('hundreds of avatar pages stay lazy and a stale rejection cannot evict a retry',async()=>{
 const {pageCache}=await import('../src/page-cache.js');
 const calls=[];
 const pages=pageCache(8,key=>{
  const task=Promise.withResolvers();
  calls.push({key,...task});
  return task.promise
 });
 const stale=pages(0);
 assert.equal(pages(0),stale);
 for(let i=1;i<=128;i++){
  const pending=pages(i);
  calls.at(-1).resolve(i);
  assert.equal(await pending,i)
 }
 assert.equal(calls.length,129);
 for(let i=0;i<=128;i++)assert.equal(pages.peek(i),i<=120?undefined:i);
 const retry=pages(0);
 calls[0].reject(Error('stale'));
 await assert.rejects(stale,/stale/);
 assert.equal(pages(0),retry);
 calls.at(-1).resolve('new');
 assert.equal(await retry,'new')
});

test('256 map rosters share one weapon decode and retain only two enemy sheets',async()=>{
 const {rosterLoader}=await import('../src/match-art.js');
 const transfers=[];
 const load=rosterLoader((id,enemy)=>enemy,null,async id=>({enemies:id}),
  async value=>{transfers.push(value);return value},async()=>'gear');
 assert.deepEqual(transfers,[]);
 await load.arsenal();
 assert.deepEqual(transfers,['gear']);
 for(let id=0;id<256;id++)assert.equal(await load(id),id);
 assert.equal(transfers.length,257);
 await load(254);
 await load(255);
 assert.equal(transfers.length,257);
 await load(0);
 assert.equal(transfers.length,258);
 assert.equal(transfers.filter(k=>k==='gear').length,1)
});

test('unchanged WebP pages survive release changes without fetching or trusting code',async()=>{
 const {cachedArt}=await import('../src/art-cache.js');
 const {mediaPacks}=await import('../scripts/media.mjs');
 const {readFile}=await import('node:fs/promises');
 const hashes=JSON.parse(mediaPacks().config().define.__ART_HASHES__);
 const entries=new Map();
 const storage=()=>({open:async name=>{
  assert.equal(name,'riftburn-art-v1');
  return {
   match:async key=>entries.get(key)?.clone(),
   put:async(key,value)=>entries.set(key,value),
   keys:async()=>Array.from(entries.keys()),
   delete:async key=>entries.delete(key)
  }
 }});
 let requests=0;
 const read=async (name,version,store=storage)=>{
  const data='data:image/webp;base64,'+await readFile('src/avatars/'+version+'.webp','base64');
  const result=await cachedArt(name,hashes[version],async()=>{
   requests++;
   return {default:data}
  },store);
  assert.equal(result.default,data)
 };
 await read('preview-0','preview-0');
 await read('preview-0','preview-0');
 assert.equal(requests,1);
 await read('preview-0','preview-1');
 await read('preview-0','preview-1');
 assert.equal(requests,2);
 assert.equal(entries.size,1);
 entries.set('/riftburn-art/preview-0',new Response('data:image/webp;base64,AAAA'));
 await read('preview-0','preview-1');
 await read('preview-0','preview-1',()=>{throw Error('disabled')});
 assert.equal(requests,4);
 for(let i=1;i<=16;i++)await read('preview-'+i,'preview-0');
 assert.equal(entries.size,16);
 assert(!entries.has('/riftburn-art/preview-0'));
 assert(!Object.keys(hashes).some(key=>key.endsWith('.mp3')))
});
