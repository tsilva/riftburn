const powerSource=require('node:fs').readFileSync('src/power-effects.js','utf8').replace('export ','')
 .replace("import {groundArt} from './ground-art.js';",()=>require('node:fs').readFileSync('src/ground-art.js','utf8').replace('export ',''));
require('./simulation.cjs')(`
 console.log(map.map(s=>s.length))
 startMatch();let reachable=0;for(let x=1;x<N-1;x++)for(let y=1;y<N-1;y++)if(!wall(x,y)){if(x!==floor(me.x)||y!==floor(me.y))assert(route(me,{x,y}).length);reachable++}
 console.log(reachable,'walkable tiles, all connected');

 // Verify the exact frag threshold and rematch with player and bot wins.
 for(let scorer of [0,2]){
 startMatch();
 const killer=players[scorer],target=players[1];
 if(scorer){killer.id=ravagerId;spawn(killer,starts[scorer])}
 assert.equal(limit,20);
 for(let i=0;i<limit;i++){
 target.immune=0;damage(target,killer,300);assert(target.dead&&!target.stagger);assert.equal(killer.kills,i+1);
 if(i<limit-1){assert(!winner);spawn(target)}
 }
 assert.equal(winner,killer);assert.equal(page,'end');assert.equal(mode,'menu');
 startMatch();assert(!winner);assert.equal(mode,'play');assert(players.every(p=>!p.kills&&!p.deaths&&!p.dead));assert(!orbs.length&&!feed.length&&!corpses.length)
 }
 for(let k=0;k<6;k++){
 startMatch();
 Object.assign(players[1],{x:10.5+inset,y:15.5+inset,immune:0,armor:0});
 me.cool=0;me.gun=k;me.owned|=1<<k;me.ammo[k]=packs[k];
 let before=me.ammo[k];shoot(me,me.angle);assert.equal(me.ammo[k],before-1);
 if(k===2||k===3)for(let t=0;t<40;t++)tick(.01);
 assert(players[1].hp<100);
 }
 console.log('Player win, bot win, rematches, and six weapon hit checks passed.');
 for(let level=0;level<3;level++){
 opts.skill=level;startMatch();
 for(let t=0;t<60*300&&!winner;t++){
 let v=players.filter(p=>p!==me&&!p.dead&&sight(me,p)).sort((a,b)=>dist(a,me)-dist(b,me))[0]
 if(v)me.angle=atan2(v.y-me.y,v.x-me.x);
 else if(t%120===0)jump(me);
 keys={KeyW:!v,KeyJ:!!v&&(me.gun!==3||!me.charge),ArrowRight:!v&&t%70<17};
 tick(1/60);
 for(let p of players){
  if(human(p)||p.id===bastionId&&!free(p.x,p.y)&&!aloft(p)){
   assert(p.x>=.23&&p.x<=N-.23&&p.y>=.23&&p.y<=N-.23);
   assert(p.z+.002>=standingZ(p.x,p.y,activeLevel,playerRadius,p.z)&&p.z<=14);
   assert(p.z<=headroom(p.x,p.y,p.z)+.002)
  }else if(aloft(p)){
   const spot=landingPoint(p);
   assert(p.z>=6&&p.z<=14&&p.x>=1&&p.y>=1&&p.x<N-1&&p.y<N-1);
   assert(free(spot.x,spot.y))
  }else assert(free(p.x,p.y),JSON.stringify([p.id,p.x,p.y,p.z,p.dead]));
  assert(p.hp>=0&&p.hp<=100);assert(p.ammo.every(n=>n>=0))
 }
 }
 console.log('Difficulty',level,clock.toFixed(2),players.map(p=>p.kills),winner?.name);assert(winner)
 }

`);

// Exercise the menu grid and pointer mapping without a browser canvas.
const panelSource=require('node:fs').readFileSync('src/match-panel.js','utf8');
const source=require('node:fs').readFileSync('src/game.js','utf8');
{
 const assert=require('node:assert/strict');
 const rows=[{name:'ACE',peer:'one'},{name:'OWL',peer:'pilot:1'}];
 const labels=new Function('location','rows',`
  const room={},me=null,human=p=>!!p.peer,dim='',gold='',bone='',W=640,H=360,page='',g={save(){},restore(){},translate(){},scale(){}};
  const min=Math.min,palette=()=>[],rect=()=>{},skull=()=>{},names=[];
  const txt=label=>names.push(label),heavy=txt;
  ${source.slice(source.indexOf('const seatName='),source.indexOf('const standings='))}
  ${source.slice(source.indexOf('let scorePanel,'),source.indexOf('function drawMedal('))}
  ${source.slice(source.indexOf('function scores('),source.indexOf('let minimap;'))}
  paintStandings(rows,16,scoreColumnWidth,1);
  scores(0,rows);
  return names.filter(label=>typeof label==='string'&&/ACE|OWL/.test(label))
 `);
 for(const search of ['','?showPilots=1']){
  assert.deepEqual(labels({search},rows),['ACE','OWL','ACE','OWL'])
 }
}
const menus=source.slice(source.indexOf('const crtModes='),source.indexOf('function browsing()'));
const settings=source.slice(source.indexOf('function change(delta)'),source.indexOf('const joinDialog='));
const actions=source.slice(source.indexOf('function action()'),source.indexOf('function art()'));
require('./simulation.cjs')(`
 const offline=false;
 let from='home',asked=0;
 function audioInit(){}
 function askName(value=null){invitation=value;asked++}
 ${menus}
 ${settings}
 ${actions}
 assert.deepEqual(names.home,['JOIN ARENA','CONTROLS','OPTIONS']);
 assert.deepEqual(names.pause,['RESUME','CONTROLS','OPTIONS','END MATCH']);
 assert.deepEqual(names.unavailable,['TRY AGAIN','MAIN MENU']);
 action();assert.equal(asked,1);assert.equal(invitation,null);
 sel=1;action();assert.equal(page,'controls');back();sel=2;action();assert.equal(page,'options');
 assert.equal(names.options[0],'MOUSE SPEED');
 const before=opts.sens;
 action();assert.equal(opts.sens,before+1);assert.equal(opts.skill,1);
 sel=names.options.indexOf('TOOLTIPS');assert.equal(opts.tooltips,1);
 action();assert.equal(opts.tooltips,0);
 change(-1);assert.equal(opts.tooltips,1);
 back();assert.equal(page,'home');
 menu('unavailable');action();assert.equal(asked,2);assert.equal(invitation,null);
 invitation='ABCDEFGHJKLMNPQR';
 action();assert.equal(asked,3);assert.equal(invitation,'ABCDEFGHJKLMNPQR');
 sel=1;action();assert.equal(page,'home');
 console.log('Public menu, options and connection retry passed')
`);
require('./simulation.cjs')(`
 const saved=new Map([['riftburn.tooltips','0']]);
 const localStorage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)};
 const defaults={...opts,tooltips:1,scenery:15},speaking=null;
 function load(offline){
  Object.assign(opts,defaults);showMap=true;
  ${menus}
  ${settings}
  return {settings,change,toggleMap}
 }
 load(false);
 assert.equal(25+opts.scenery*5,100,'Public matches start at full resolution');
 saved.set('riftburn.scenery','5');load(false);
 assert.equal(opts.scenery,5,'Keep an explicitly saved 50% setting');
 saved.delete('riftburn.scenery');
 const first=load(true);
 assert.equal(opts.crt,1,'Subtle is the default');
 assert.equal(25+opts.scenery*5,100,'Solo matches start at full resolution');
 assert.deepEqual(opts,{...defaults,tooltips:0});
 const expected={skill:2,sens:0,sound:0,music:0,shake:0,voice:0,autoEquip:0,tooltips:1,crt:1,scenery:12};
 for(const [i,[key]] of first.settings.entries()){
  sel=i;first.change(expected[key]-opts[key])
 }
 first.toggleMap();
 load(true);assert.deepEqual(opts,expected);assert.equal(showMap,false);
 const publicMenu=load(false);
 assert.deepEqual(opts,{...expected,skill:defaults.skill});
 assert(!publicMenu.settings.some(([key])=>key==='skill'));
 sel=publicMenu.settings.findIndex(([key])=>key==='scenery');
 publicMenu.change(100);assert.equal(opts.scenery,15);
 publicMenu.change(-100);assert.equal(opts.scenery,0);
 publicMenu.change(12);
 sel=publicMenu.settings.findIndex(([key])=>key==='crt');
 let display;
 screenEl.setAttribute=(key,value)=>{if(key==='data-crt')display=value};
 for(const [delta,mode] of [[1,2],[1,0],[-1,2]]){
  publicMenu.change(delta);
  assert.equal(display,mode);assert.equal(saved.get('riftburn.crt'),String(mode));
 }
 display=null;load(true);assert.equal(display,2);
 saved.set('riftburn.crt','0');load(false);assert.equal(display,0);
 saved.set('riftburn.crt','3');load(false);assert.equal(display,1,'Retired Split falls back to Subtle');
 saved.set('riftburn.crt','1');
 publicMenu.toggleMap();
 saved.set('riftburn.sens','6');saved.set('riftburn.sound','-1');
 saved.set('riftburn.music','');saved.set('riftburn.voice','0.5');
 load(true);assert.equal(showMap,true);
 assert.deepEqual(opts,{...expected,sens:defaults.sens,sound:defaults.sound,music:defaults.music,voice:defaults.voice});
 localStorage.getItem=localStorage.setItem=()=>{throw Error('Storage disabled')};
 const blocked=load(false);assert.deepEqual(opts,defaults);
 sel=0;blocked.change(1);blocked.toggleMap();
 assert.equal(opts.sens,defaults.sens+1);assert.equal(showMap,false);
 console.log('Options and minimap survive reloads, respect offline difficulty and tolerate unavailable storage')
`);
const combatOverlay=source.slice(source.lastIndexOf(' if(showHeat&&!p.pound){'),source.indexOf(' if(showMap&&!arenaWaiting())'));
require('./simulation.cjs')(`
 const offline=true,localStorage={getItem:key=>key==='riftburn.tooltips'?'0':null,setItem:(key,value)=>{
  assert.equal(key,'riftburn.tooltips');assert.equal(value,'1')
 }};
 let from='home';
 function audioInit(){}
 ${menus}
 ${settings}
 ${actions}
 startMatch();pause();sel=names.pause.indexOf('OPTIONS');action();
 assert.equal(page,'options');assert.equal(opts.tooltips,0);
 const ready={fixed:true,ledge:true},h=310,W=640,showHeat=true,p=me,viewTime=0;
 const meleeReady=false,focus=false,close=false,rect=()=>{},txt=()=>{};
 const combatHint=()=> 'tip',shown=[];
 const scenery={drawCombatHud(g,p,w,h,time,aim,hint){assert.equal(aim,ready);shown.push(!!hint)}};
 function draw(){${combatOverlay}}
 draw();sel=names.options.indexOf('TOOLTIPS');action();draw();
 assert.deepEqual(shown,[false,true]);
 back();assert.equal(page,'pause');
 console.log('Saved tooltip setting and pause menu preserve grapple aim cues')
`);
const resize=source.slice(source.indexOf('let g=ctx,'),source.indexOf('if(!showcase){resize();addEventListener'));
const point=source.slice(source.indexOf('function point(e)'),source.indexOf('function locate(e)'));
require('./simulation.cjs')(`
 const ctx={scale(x,y){this.detail=x;this.sy=y}};
 const layer={setTransform(...args){this.transform=args}};
 document.getElementById=id=>{assert.equal(id,'hud');return {getContext:()=>layer}};
 document.createElement=()=>({getContext(){return {canvas:this,scale(x,y){this.scaleXY=[x,y]}}}});
 let devicePixelRatio=1;
 ${resize}
 ${point}
 for(const [width,height] of [[1387,773],[998,540],[880,585],[1024,768],[844,390]]){
  screenEl.clientWidth=width;screenEl.clientHeight=height;
  screenEl.getBoundingClientRect=()=>({left:0,top:0,width,height});
  for(const menu of [true,false,true]){
   menuCanvas=menu;resize();
   assert.equal(ctx.imageSmoothingEnabled,false);
   if(menu){
    assert.deepEqual([screenEl.width,screenEl.height],[width,height]);
    assert.equal(ctx.detail,width/W);assert.equal(ctx.sy,height/H);
    assert(hudCanvas.hidden);assert.equal(overlay,ctx);
    assert(W>=640&&H>=360);
    assert(Number.isInteger(OX)&&Number.isInteger(OY));
    const [x,y]=point({clientX:(OX+120)*width/W,clientY:(OY+171)*height/H});
    assert(abs(x-120)<1e-6&&abs(y-171)<1e-6)
   }else{
    assert.equal(H,round(max(360,550/(width/height))));
    assert.equal(W,round(H*(width/height)))
    assert.equal(scene.canvas.width,W);
    assert.equal(scene.canvas.height,H);
    assert.equal(screenEl.width,W*ctx.detail);
    assert.equal(screenEl.height,H*ctx.detail);
    assert.equal(scene.imageSmoothingEnabled,false);
   }
  }
 }
 menuCanvas=false;
 screenEl.clientWidth=640;screenEl.clientHeight=360;
 for(const density of [1,2,3,4,1]){
  devicePixelRatio=density;resize();
  assert.equal(ctx.detail,min(3,density));
  assert.equal(scene===ctx,density===1);
  assert.equal(W,640);assert.equal(H,360)
 }
 // The weapon pass stays capped as the display changes underneath it.
 screenEl.clientWidth=1512;screenEl.clientHeight=982;
 for(const dpr of [2,1.5,2,1]){
  devicePixelRatio=dpr;resize();
  const width=round(1512*dpr),height=round(982*dpr);
  assert.equal(ctx.detail,3);
  assert.equal(statusWidth,max(2111,width));
  assert.equal(hudCanvas.hidden,dpr===1);
  if(dpr===1){assert.equal(overlay,ctx);assert.equal(hudCanvas.width,1);continue}
  assert.equal(overlay,layer);
  assert.deepEqual([hudCanvas.width,hudCanvas.height],[width,height]);
  assert.deepEqual(layer.transform,[width/W,0,0,height/H,0,0]);
  const clock=uiSurface(180,60);
  assert(clock.canvas.width>=180*width/W&&clock.canvas.height>=60*height/H);
  assert.deepEqual(clock.scaleXY,[uiDetail,uiDetail])
 }
 devicePixelRatio=2;screenEl.clientWidth=2560;screenEl.clientHeight=1440;resize();
 assert.deepEqual([hudCanvas.width,hudCanvas.height,statusWidth],[5120,2880,5120]);
 showingRecap=true;resize();assert(hudCanvas.hidden);assert.equal(overlay,ctx);
 showingRecap=false;devicePixelRatio=4;resize();
 assert(hudCanvas.width*hudCanvas.height<=15000000&&statusWidth<=6144);
 menuCanvas=true;
 screenEl.clientWidth=1728;screenEl.clientHeight=900;
 screenEl.getBoundingClientRect=()=>({left:11,top:21,width:1728,height:900});
 for(const dpr of [2,1.25,1]){
  devicePixelRatio=dpr;resize();
  assert.deepEqual([screenEl.width,screenEl.height],[1728*dpr,900*dpr]);
  assert.equal(overlay,ctx);assert(hudCanvas.hidden);
  const left=OX-round(OX/2);
  menuTransform={transformPoint:({x,y})=>({x:x/ctx.detail-left,y:y/ctx.sy-OY})};
  const [x,y]=point({clientX:11+(left+75)*1728/W,clientY:21+(OY+210)*900/H});
  assert(abs(x-75)<1e-6&&abs(y-210)<1e-6)
 }
 console.log('Whole-pixel menus, pointer mapping and gameplay resolution passed')
`);

// A five-cell stroke must be contiguous even on translated, fractional scales.
require('./simulation.cjs')(`
 const letters={'-':[0,0,0,31,0,0,0]},edges=[];
 const a=3024/2111,d=288/201,e=.4,f=.8;
 const g={getTransform:()=>({a,d,e,f}),fillRect(x,y,w,h){
  const box=[x*a+e,y*d+f,(x+w)*a+e,(y+h)*d+f];
  assert(box.every(v=>abs(v-round(v))<1e-8));
  edges.push(box.map(round))
 }};
 const pixelText=new WeakSet([g]);
 ${source.slice(source.indexOf('function txt('),source.indexOf('function heavy('))}
 txt('-',12,15,2.8,'gold');
 assert.equal(edges.length,5);
 for(let i=1;i<edges.length;i++)assert.equal(edges[i-1][2],edges[i][0])
`);

require('./simulation.cjs')(`
 const ctx={},OX=0,OY=0;
 let g=ctx,records,desktop,uiDetail=2;
 screenEl.after=c=>{assert(!desktop);desktop=c};
 function uiSurface(w,h,width,height){
  return {canvas:{width,height,style:{},setAttribute(){},remove(){desktop=null}},sx:width/w,sy:height/h}
 }
 function checkScale(rows,message,w,h){
  const scale=recordScale();
  assert.equal(g.sx,scale);assert.equal(g.sy,scale);
  assert.equal(g.canvas.width,w*scale);assert.equal(g.canvas.height,h*scale)
 }
 const scoreStrip=checkScale;
 ${source.slice(source.indexOf('const recordScale='),source.indexOf('async function loadRecords('))}
 showRecords(null,'LOADING SCORES');
 page='controls';layoutRecords();
 showRecords([{name:'ACE',kills:4}]);
 assert(desktop.hidden);assert.equal(g,ctx);
 page='home';layoutRecords();
 assert(!desktop.hidden);assert.equal(desktop.width,620);assert.equal(desktop.height,164);
 assert.equal(parseFloat(desktop.style.width)*W/100,310);
 uiDetail=5;layoutRecords();
 assert.equal(desktop.width,1550);assert.equal(desktop.height,410);
 assert.equal(parseFloat(desktop.style.width)*W/100,310);
`);

require('./simulation.cjs')(`
 // The status canvas scales all sprite and label coordinates together.
 // Verify actual draw calls in the native 2111 x 201 atlas space.
 startMatch();
 {
  const calls=[],keys=[],values=[];
  function statusPlate(g,hp,armor){assert.equal(hp,1);assert.equal(armor,1)}
  function statusCounter(...args){values.push(args)}
  const collectibles={ammo:Array(6).fill({width:187,height:193})};
  const g={drawImage(icon,x,y,w,h){assert(x>141&&x+w<212&&y>=103&&y+h<=149)}};
  const txt=(label,x,y)=>{if(y===167)keys.push([label,x]);else calls.push(label)};
  const heavy=label=>calls.push(label),bevel=()=>{},rect=()=>{},dim='',bone='',tierColors=[];
  ${panelSource.slice(panelSource.indexOf('function paintStatus('),panelSource.indexOf('function statusPlate('))}
  Object.assign(me,{hp:150,armor:200,kills:-128});streak=100;
  paintStatus(g,me,150,streak,collectibles.ammo);
  assert.deepEqual(keys,slots.map((_,j)=>[j,172+38*j]));
  assert.deepEqual(calls,['/36']);
  assert.deepEqual(values.map(v=>v.slice(1,3)),[[12,null],[150,'HEALTH'],[200,'ARMOR'],[-128,'100 STREAK']]);
  me.mag[1]=0;paintStatus(g,me,150,streak,collectibles.ammo);
  me.gun=fang;paintStatus(g,me,150,streak,collectibles.ammo);
  assert.deepEqual(calls,['/36','RELOAD','MELEE'])
 }
 const rect=(x,y,w,h,color)=>{
  assert(x>=0&&y>=0&&x+w<=29&&y+h<=30&&color);
  pixels.push(color)
 };
 let pixels;
 function sprite(w,h,paint){pixels=[];paint();return pixels}
 ${panelSource.slice(panelSource.indexOf('const grapnel='),panelSource.indexOf('function paintStatus('))}
 const panel={grapnel};
 assert.equal(grapnel[0].length,grapnel[1].length);
 assert(grapnel[1].includes('#ffdc73')&&!grapnel[0].includes('#ffdc73'));
 startMatch();room={ready:true};nextIn=4;
 const h=310,icons=[],gauges=[],glow=()=>{};
 const g={drawImage(icon,x,y,w,h){
  assert.equal(x+w/2,1771);
  assert(y>=103&&y+h<=150);
  icons.push(icon)
 }};
 const scenery={drawMeters(_ctx,p,t,delay,danger,showHeat){gauges.push(showHeat)}};
 function drawStatus(p,showHeat){
  ${source.slice(source.indexOf(' if(showHeat||arenaWaiting()'),source.indexOf(' g.restore();g=previous;',source.indexOf(' if(showHeat||arenaWaiting()')))}
 }
 function status(){
  ${source.slice(source.indexOf(' const p=me,showHeat='),source.indexOf(' // Keep the grab clear'))}
 }
 me.dead=true;me.hookReady=clock+1;status();
 room.ready=false;me.hookReady=undefined;status();
 nextIn=0;room.ready=true;me.dead=false;status();
 drawStatus(me,false);
 assert.deepEqual(icons,[grapnel[0],grapnel[1],grapnel[1],grapnel[1]]);
 assert.deepEqual(gauges,[false,false,true,false]);
 console.log('HUD counters, meters and grapnel stay aligned and survive arena transitions')
`);

require('./simulation.cjs')(`
 startMatch();room={ready:true};activeLevel.cells=[];
 let g={drawImage(){composites++}},frames=0,composites=0,menuCanvas=false,restore,portraitReady=false;
 let statusWidth=2111;
 const portraitPage={peek:page=>page===0||portraitReady};
 const uiSurface=(w,h,width,height)=>({canvas:{width,height},sx:width/w,sy:height/h});
 const bar={clearRect(){frames++},drawImage(){},save(){},restore(){},scale(x,y){
  assert.equal(x,statusStrip.sx);assert.equal(y,statusStrip.sy)
 }};
 const statusCanvas={width:2111,height:201,addEventListener(type,fn){assert.equal(type,'contextrestored');restore=fn},getContext:()=>bar};
 const statusHeight=()=>50,collectibles={},rect=()=>{},glow=()=>{},scenery={drawMeters(){}};
 ${source.slice(source.indexOf('let statusStrip,'),source.indexOf('function drawResults('))}
 let strips=0,portraits=0;
 const pilotRow=()=>{portraits++};
 panel={paintStatus(){strips++},portrait(){},grapnel:[]};
 const draws=(expected=1,showHeat=true)=>{
  const before=frames;drawStatus(me,showHeat);
  assert.equal(frames-before,expected)
 };
 Object.assign(me,{peer:'local',suit:0,burst:0,angle:0,gun:1,mag:[0,5]});
 const previous=g;
 drawStatus(me,false,true);
 assert.equal(g,previous);assert.equal(frames,0);assert.equal(portraits,1);
 draws();draws(0);assert.equal(strips,1);
 statusWidth=3024;draws();draws(0);
 assert.deepEqual(statusStrip.canvas,{width:3024,height:288});
 statusWidth=2111;draws();draws(0);
 me.angle=.01;draws(0);
 me.burst=.02;draws();me.burst=0;draws();
 smirk=.2;draws();smirk=0;draws();
 pain=.1;yawHit=0;draws();me.angle=.4;draws(0);me.angle=-.2;draws();pain=0;draws();
 me.mag[1]=0;me.cool=reloadTime(me);draws();draws(0);
 me.cool*=.5;draws();me.hookReady=clock+1;draws();
 draws(1,false);draws(0,false);
 me={...me};draws(1,false);
 restore();draws(1,false);
 menuCanvas=true;draws();draws();assert.equal(composites,2);
 menuCanvas=false;me.suit=4;draws();draws();portraitReady=true;draws();draws(0);
 room=null;draws();draws();
 console.log('Online status reuse preserves predicted changes, fresh packets, portraits and menu composition')
`);

require('./simulation.cjs')(`
 ${source.slice(source.indexOf('function rayProfile('),source.indexOf('function world('))}
 ${source.slice(source.indexOf('function dropBearing('),source.indexOf('function drawDrop('))}
 for(const [w,h] of [[640,310],[550,500],[860,310]]){
  const level=lens(w,h,0);
  for(const slope of [-6,-1,-.2,0,.2,1,6]){
   const camera=lens(w,h,slope);
   assert.equal(camera.f,level.f);
   const {c,s,mid,f}=camera;
   // A point a fixed angle off the crosshair stays the same distance
   // from it on screen, even for rays past the vertical.
   for(const [u,v] of [[0,0],[.4,.15],[-.35,-.3]]){
    const point=camera.project(c+v*s,u,s-v*c);
    assert(abs(point.X-w/2-f*u)<1e-8);
    assert(abs(point.Y-mid-f*v)<1e-8);
    assert(abs(point.d-1)<1e-8)
   }
  }
 }
 for(let id=0;id<layouts.length;id++){
  startMatch(id);
  const cells=Array.from(terrain,(_,i)=>({top:surfaceZ((i%D+.5)/2,(floor(i/D)+.5)/2)}));
  const ray=rayProfile(),full=rayProfile(),highest=max(...cells.map(c=>c.top));
  for(let i=0;i<64;i++){
   const angle=i*TAU/64;
   // No surface or lighting from the last frame can cover the first sample.
   ray.low=-Infinity;ray.high=Infinity;
   traceProfile(ray,me,me.z+.55,cos(angle),sin(angle),cells,highest);
   traceProfile(full,me,me.z+.55,cos(angle),sin(angle),cells,Infinity);
   assert(ray.low>ray.high);
   let k=0;
   while(ray.cell[k]>=0){
    assert(Number.isFinite(ray.slope[k]));
    if(k)assert(ray.slope[k]>ray.slope[k-1]);
    k++
   }
   assert(k>0);assert.equal(ray.slope[k],Infinity);
   assert.equal(full.cell[k],-1);
   for(const key of ['cell','slope','front'])assert.deepEqual(ray[key].subarray(0,k),full[key].subarray(0,k))
  }
 }
 // Splitting, replacing or merging intervals must keep signed depth and
 // cell IDs aligned, including the final sky interval.
 for(const [lo,hi] of [[.1,.2],[0,.5],[0,2.5],[-Infinity,2.5],[-1,3],[.5,2]]){
  const ray=rayProfile();
  const source=[[-1,1,-2],[0,2,3],[.5,3,-4],[1,4,0],[2,5,6],[3,6,-7],[Infinity,-1,0]];
  source.forEach(([slope,id,face],i)=>{
   ray.slope[i]=slope;ray.cell[i]=id;ray.front[i]=face
  });
  const n=coverRun(ray,source.length-1,lo,hi,7,-8);
  assert.equal(ray.slope[n],Infinity);
  for(let i=1;i<=n;i++)assert(ray.slope[i-1]<ray.slope[i]);
  for(const pitch of [-5,-1,-.8,0,.1,.15,.2,.3,.5,1,1.5,2,2.5,3,6,Infinity]){
   const i=ray.slope.findIndex(s=>pitch<=s);
   const expected=pitch>lo&&pitch<=hi?[7,-8]:source.find(([s])=>pitch<=s).slice(1);
   assert.deepEqual([ray.cell[i],ray.front[i]],expected)
  }
 }
 // Check the actual renderer against collision on both sides of each slab.
 // A ray must be clear until the painted depth, then hit solid material.
 const plates=[1,2,3,4],fieldArt=plates.map(pixels=>({pixels}));
 const probes=[
  [[17.1,17.2,-.72],[18.6,20.2,-.72],[21.5,9.3,0],
   [11.3,11.1,.18],[22.8,17,-.18],[17.4,17.2,.72],[27.5,21.5,1.44],
   [29.5,24.5,0],[18.75,9.23,1.44],[18.3,10.6,0],[13.2,17.3,2.16]],
  [[17.3,17.2,-1.44],[17.3,17.2,1.44],[11.3,11.6,-.36],[15.8,11.2,-1.44],
   [18.2,8.7,1.44],[28.2,14.4,0],[30.4,12.6,2.52]],
  [[10.3,13.2,0],[10.3,13.2,1.8],[19.1,15.2,2.16],[21.2,22.4,0],
   [25.3,16.3,.72],[25.3,16.3,4.68],[23.6,20.7,0],[23.6,20.7,5.04]],
  [[18.3,12.4,0],[18.3,12.4,2.16],[9.3,23.4,0],[9.3,23.4,2.16]],
  [[11.3,12.4,0],[11.3,12.4,2.16],[11.3,24.4,0],[11.3,24.4,2.16]],
  [[18.3,18.4,0],[18.3,24.4,1.08],[7.3,19.4,1.08],[7.3,19.4,3.24]]
 ];
 for(const [id,points] of probes.entries()){
  startMatch(id);
  const cells=renderCells(activeLevel),ray=rayProfile();
  for(const [x,y,z] of points){
   const eye=z+.55;
   for(let a=.03;a<TAU;a+=.173){
    const dx=cos(a),dy=sin(a);
    traceProfile(ray,{x,y},eye,dx,dy,cells,activeLevel.highest);
    for(const pitch of [-5,-1.24,-.56,-.1,.001,.12,.43,1,3.8]){
     let n=0;
     while(ray.slope[n]<pitch)n++;
     const i=ray.cell[n],d=i<0?Infinity:abs(ray.front[n])||(profileCell(cells,i).top-eye)/pitch;
     const exit=min((dx>0?N-x:-x)/dx,(dy>0?N-y:-y)/dy);
     const open=t=>sight({x,y,z:eye},{x:x+t*dx,y:y+t*dy,z:eye+pitch*t},0);
     assert(open(min(exit,d)-.0001));
     if(d<exit)assert(!open(d+.0001))
    }
   }
  }
 }
 startMatch(0);
 const p={x:3.5,y:1.5,z:ground(3.5,1.5),angle:0};
 const drop={x:8.5,y:1.5,until:20};
 const marker=()=>dropBearing(p,drop,640,310);
 assert.equal(marker().x,320);assert.equal(marker().distance,5);
 p.x+=2;assert.equal(marker().distance,3);
 p.angle=2;assert.equal(marker().side,-1);
 p.angle=-2;assert.equal(marker().side,1);
 p.dead=1;assert(!marker());p.dead=0;clock=20;assert(!marker());
 assert(!dropBearing(p,{holder:p,until:30},640,310));
 assert(!dropBearing(p,{until:30},640,310));
 console.log('Fixed focal length, steep projection, terrain profiles and drop navigation passed')
`);

require('./simulation.cjs')(`
 ${source.slice(source.indexOf('function projectOrb('),source.indexOf('function drawSprite('))}
 let rect;
 ${source.slice(source.indexOf('function boltArt('),source.indexOf('// Fixed silhouettes'))}
 function sprite(w,h,draw){
  const pixels=Array(w*h).fill(null);
  function paint(x,y,width,height,color){pixels[y*w+x]=color}
  rect=paint;draw();return {w,h,pixels}
 }
 assert.equal(new Set(boltsByTheme.map(({frames})=>JSON.stringify(frames[0].pixels.map(Boolean)))).size,6);
 for(const {frames} of boltsByTheme){
  assert.equal(new Set(frames.map(f=>JSON.stringify(f.pixels))).size,6)
 }
 ${powerSource}
 const effects=createPowerEffects((width,height)=>({canvas:{width,height},fillRect(){}}),powers);
 const loop=key=>Array.from({length:8},(_,i)=>key+i);
 const currentArt={rocket:'rocket',flashes:[]};
 const items={judge:loop('judge'),orrery:loop('orrery'),round:loop('round'),nozzle:loop('exhaust'),mantaBlades:[loop('crystalL'),loop('crystalR')],
  crescent:[loop('left'),loop('right')],iceShard:loop('ice'),sun:loop('sun')};
 let viewTime=0;
 function images(gun,owner=players[1],shape,wing=1){
  const shots=[];
  projectOrb({gun,owner,shape,wing,x:1,y:2,z:3,vx:7,vy:0,vz:0},(p,z,size,img,extra)=>{
   if(!shots.length){
    assert.equal(!!extra.rocket,gun===2);
    assert.equal(extra.threat,owner===me?null:p)
   }
   shots.push(img)
  },me);
  return shots
 }
 for(const map of [0,1,2,3,4,5,0]){
  startMatch(map);
  const {frames}=boltsByTheme[map];
  viewTime=0;
  assert.equal(images(1)[0],frames[0]);
  viewTime=.08;
  assert.deepEqual(images(1),[frames[1]]);
  assert.deepEqual(images(2),['rocket']);
  assert.deepEqual(images(2,me),['rocket',...items.nozzle.slice(2,6)]);
  layouts[map].art={attacks:{blades:loop('blade')}};
  for(const shape of shotKinds){
   const seen=new Set();
   for(let i=0;i<8;i++){
    viewTime=i/16;
    const shots=images(1,players[1],shape);
    assert.equal(shots.length,1);assert(shots[0]);seen.add(shots[0]);
    if(shape==='mintmaster')assert.equal(shots[0],'blade'+i);
    if(shape==='manta'||shape==='the-widow'){
     const pair=shape==='manta'?items.mantaBlades:items.crescent;
     assert.equal(shots[0],pair[0][i]);
     assert.equal(images(1,players[1],shape,-1)[0],pair[1][i])
    }
    const head={'high-judge':'judge',orrery:'orrery',foreman:'round','the-astronomer':'sun'}[shape];
    if(head)assert.equal(shots[0],head+i);
    viewTime+=.06;
    assert.equal(images(1,players[1],shape)[0],shots[0])
   }
   assert.equal(seen.size,8)
  }
 }
 console.log('Each hostile projectile has one head, with separate exhaust only for the viewer')
 const rocketNose={},rocketMotor={},aspect=354/150;
 const camera=lens(640,310,0);
 const view=(vx,vy,vz)=>rocketView({vx,vy,vz},1,0,camera,5,0,0,aspect);
 for(const sign of [-1,1]){
  const end=view(sign*10,0,0);
  assert.equal(end.end,sign<0?rocketNose:rocketMotor);
  assert.equal(end.exposure,0);assert.equal(end.width,1);
  const vertical=view(0,0,sign*10);
  assert.equal(vertical.angle,-sign*Math.PI/2);
  assert.equal(vertical.height,aspect);
  const cross=view(0,sign*10,0);
  assert.equal(cos(cross.angle),sign);assert.equal(cross.width,aspect);
  assert.equal(cross.exposure,4)
 }
 // Compare with two points on a moving rocket, off-center and at steep pitch.
 for(const pitch of [-6,-.5,0,.5,6]){
  const lensView=lens(640,310,pitch),{c,s}=lensView;
  const f=5*c+s,r=2,h=5*s-c,shot={vx:-3,vy:4,vz:5};
  const pose=rocketView(shot,0,1,lensView,f,r,h,aspect);
  const a=lensView.project(f,r,h),b=lensView.project(f+.04,r+.03,h+.05);
  assert(abs(wrap(pose.angle-atan2(b.Y-a.Y,b.X-a.X)))<1e-8);
  const incoming=rocketView({vx:r,vy:-f,vz:-h},0,1,lensView,f,r,h,aspect);
  assert.equal(incoming.end,rocketNose);assert.equal(incoming.exposure,0);
  const trail=o=>effects.shotTrail(o,lensView,0,1,f,r,h,a,24);
  assert.equal(trail({vx:r,vy:-f,vz:-h}),undefined);
  const t=trail(shot);
  assert(t.length>0&&t.length<=36);
  assert(abs(wrap(atan2(-t.y,-t.x)-pose.angle))<1e-8)
 }
 const blade=age=>effects.shotTrail({vx:-6,vy:0,vz:0,curve:{angle:0,wing:1,age,time:1}},
  camera,1,0,4,0,0,camera.project(4,0,0),18);
 assert(blade(0).x<0&&blade(1).x>0);
 console.log('Rocket bounds and short trails follow the projected flight path and blade turns')
`);

const lightingSource=require('node:fs').readFileSync('src/lighting.js','utf8').replaceAll('export ','')+
 'const lightSize=N*lightScale,combatLights=weaponLights(lightSize);'+
 source.slice(source.indexOf('const neutralLight='),source.indexOf('function sprite('));
require('./simulation.cjs')(`
 ${lightingSource}
 const heights=new Float32Array(16*16);
 heights[4*16+4]=2;
 const baked=bakeLights(0,heights,[]),red=(x,y)=>baked.floor[y*64+x]&1023;
 // Shadow extends southeast, then clears. The other side has only contact shade.
 assert(red(25,21)<red(7,21));
 assert.equal(red(48,33),red(7,21));
 assert(red(15,18)<red(14,18)&&red(14,18)<red(12,18));
 assert.equal(red(16,16),red(7,21));
 const source={x:4,y:4,color:'fire',radius:2,strength:1};
 for(let id=0;id<layouts.length;id++){
  const bright=bakeLights(id,heights,[source]),plain=bakeLights(id,heights,[]);
  const i=32*64+32,spill=bright.floor[i]-plain.floor[i];
  assert.equal(bright.floor[0],plain.floor[0]);
  assert(id===1?spill>>20>(spill&1023):(spill&1023)>spill>>20)
 }
 const lights=weaponLights(64);
 for(let i=20;i>=0;i--)lights.add(4,4,.5,[1,.5,0],150,i);
 let visits=0;
 const field=lights.paint(heights,()=>++visits);
 assert.equal(visits,6);assert(field[32*64+32]>0);assert.equal(field[0],0);
 assert(lights.active);
 lights.add(4,4,.5,[1,1,1],100,1);
 assert(!lights.paint(heights,()=>false).some(Boolean));
 assert(!lights.active,'Occluded lights leave the scenery cache available');
 lights.add(4,4,8,[1,1,1],100,1);
 assert(!lights.paint(heights,()=>true).some(Boolean));
 assert(!lights.active,'A light out of vertical range has no effect');
 lights.add(4,4,.5,[1,1,1],100,1);
 assert(lights.paint(heights,()=>true).some(Boolean));
 assert(lights.active,'A visible light after a hidden one invalidates the cache');
 assert(!lights.paint(heights).some(Boolean));
 assert(!lights.active);
 startMatch(0);players=[me];me.burst=0;
 const terrainLight=lighting(activeLevel);
 const combat=()=>lightCombat(me,terrainLight.heights);
 const rocket={x:me.x,y:me.y,z:me.z+.54,gun:2,owner:me};
 orbs=[rocket];assert(combat().some(Boolean));
 orbs=[];assert(!combat().some(Boolean),'Removing a projectile is not a detonation');
 rocketImpact(rocket);assert(combat().some(Boolean));
 advanceRocketBursts(.2);assert(!combat().some(Boolean));
 me.burst=.09;me.gun=3;
 const beam=combat().find(Boolean);
 assert(beam>>20>(beam&1023));
 me.burst=0;assert(!combat().some(Boolean));
 console.log('Directional shade, contact bands, colored spill, bounded weapon lights and impact fade passed')
`);

require('./simulation.cjs')(`
 ${source.slice(source.indexOf('function projectRocketBurst('),source.indexOf('const laneFlash='))}
 startMatch();
 const items={fireball:Array.from({length:11},()=>({})),nozzle:Array(8).fill({})};
 const origin={x:4.4,y:3.75,z:.54};
 for(const compact of [false,true])for(const age of Array.from({length:11},(_,i)=>.02+i*.04)){
  let core=false,edge=0;
  const project=(p,z,size,img)=>{
   assert(img);
   if(dist(p,origin)===0&&z===origin.z){
    assert.equal(img,items.fireball[floor(age/.04)]);
    assert.equal(size,2.1);
    core=true
   }
  };
  const segment=(last,x,y,z,tint)=>{
   const point={x,y,z};
   if(tint==='#ff650b'){
    assert(z<origin.z);
    if(last)edge=max(edge,dist(origin,point));
    point.z=origin.z
   }
   assert(sight(origin,point,0),'The blast stops at cover');
   assert(hypot(dist(origin,point),point.z-origin.z)<=rocketRadius+1e-8);
   return point
  };
  projectRocketBurst({...origin,age},segment,project,compact);
  assert(core&&edge>0);
  assert(age<.12?edge<rocketRadius:abs(edge-2.65)<1e-8)
 }
 const floorHit={...origin,z:ground(origin.x,origin.y),age:.12};
 let visible=false;
 projectRocketBurst(floorHit,(last,x,y,z,tint)=>{
  if(tint==='#ff650b'&&last&&z>floorHit.z)visible=true;
  return {x,y,z}
 },()=>{},false);
 assert(visible,'A floor impact rounded to ground level still has a visible ring');
 console.log('Full and reduced explosions expand to the splash boundary and respect walls')
`);

require('./simulation.cjs')(`
 ${source.slice(source.indexOf('function floorArc('),source.indexOf('function projectRocketBurst('))}
 ${source.slice(source.indexOf('function projectStrike('),source.indexOf('function projectTorch('))}
 const actor={x:4,y:3,z:0,angle:0};
 for(const kind of ['skitter','clamp','wick','penitent','tusk','piston','whiteout','high-judge','foreman','rotary']){
  actor.strike={kind,age:-.05};
  let marks=0;
  projectStrike(actor,(last,x,y,z)=>{
   assert(z<.1,'Only floor warnings belong outside the attack pose');
   marks++;return {x,y,z}
  },()=>assert.fail('Unexpected floating sprite during '+kind),false);
  assert.equal(marks>0,kind==='piston')
 }
 console.log('Painted windups preserve the charge lane and slam warning without floating weapons')
`);

require('./simulation.cjs')(`
 ${source.slice(source.indexOf('function floorArc('),source.indexOf('function projectRocketBurst('))}
 ${source.slice(source.indexOf('const laneFlash='),source.indexOf('function projectTorch('))}
 startMatch(5);
 const viewTime=1,items={sun:Array(8).fill('sun'),fireball:Array(11).fill('fire'),corona:Array(8).fill('solar'),nozzle:Array(8).fill('nozzle'),exhaust:Array(8).fill('exhaust')};

 const actor={x:27.5,y:28.5,z:ground(27.5,28.5),angle:0};
 const mark={...actor,x:31.5,kind:'the-astronomer',fromX:actor.x,fromY:actor.y};
 let shots=[];
 function sprite(p,z,size,img,options){
  assert(img&&options.jet&&options.bodyAlpha>0&&options.bodyAlpha<=1);
  shots.push({...p,z,size,img})
 }
 const segment=(last,x,y,z)=>({x,y,z});
 for(const compact of [false,true]){
  function sweep(age){
   shots=[];
   actor.strike={kind:'pendulum',age};
   projectStrike(actor,segment,sprite,compact);
   return shots.find(q=>q.img==='sun'&&q.size>.5)
  }
  sweep(-.001);assert(!shots.length);
  assert(sweep(0).y<actor.y-2);
  assert(shots.some(q=>q.img==='fire'&&q.y>actor.y+2),'Both edges flare on contact');
  assert(abs(sweep(.16).y-actor.y)<1e-6);
  assert(sweep(.29).y>actor.y+1.6);
  const clear=sight;
  sight=(p,q,h)=>{assert.equal(h,.35);return q.x<=p.x+1};
  assert(!sweep(.16));assert(shots.every(q=>q.x<=actor.x+1));
  sight=clear;
  // Sample a clear deck, then put cover across the outer half.
  const elevation=surfaceZ;
  surfaceZ=()=>actor.z;
  actor.strike={kind:'bellows',age:.08};
  for(const reach of [6,3]){
   sight=(p,q)=>dist(p,q)<=reach;
   shots=[];
   projectStrike(actor,segment,sprite,compact);
   assert(shots.every(q=>dist(actor,q)<=min(reach,5.8)&&q.x-actor.x>=.86*dist(actor,q)));
   if(reach===6){
    for(const side of [-1,1])assert(shots.some(q=>side*(q.y-actor.y)>2.35));
    assert(shots.some(q=>abs(q.y-actor.y)<.6&&q.x-actor.x>4))
   }else assert(shots.length)
  }
  surfaceZ=elevation;
  sight=clear;
  function lanes(age){
   clock=10+age;shots=[];
   zones=age<.65?[{...mark,age}]:[];
   let links=0;
   projectZones((last,x,y,z,tint,width,alpha,core,beam)=>{
    if(last&&beam){assert.equal(y,last.y);assert(abs(x-last.x)<=.251);links++}
    return segment(last,x,y,z)
   },sprite,compact);
   assert(shots.every(q=>q.img==='solar'||q.img==='sun'&&abs(q.x-mark.x)===3));
   assert.equal(links,24*new Set(shots.map(q=>q.y)).size);
   return [...new Set(shots.map(q=>round((q.y-mark.y)*10)))].sort((a,b)=>a-b)
  }
  assert.deepEqual(lanes(-.01),[]);
  for(const age of [0,.28])assert.deepEqual(lanes(age),[-12,12]);
  assert.deepEqual(lanes(.52),[]);
  assert.deepEqual(lanes(.55),[0]);
  assert.deepEqual(lanes(.83),[0]);
  assert.deepEqual(lanes(.96),[]);
  assert(!meridianFlare)
 }
 console.log('Meridian impacts match the fan and both lane strikes at full and reduced detail')
`);

require('./simulation.cjs')(`
 ${powerSource}
 ${source.slice(source.indexOf('function floorArc('),source.indexOf('function projectRocketBurst('))}
 ${source.slice(source.indexOf('const laneFlash='),source.indexOf('function projectStrike('))}
 const powerArt=createPowerEffects((width,height)=>({canvas:{width,height},fillRect(){}}),powers,{chargeTrack});
 {
  // Forward warnings repeat the same moving pattern in four palettes.
  const {tuskLane,groundWarnings,warningPixel}=powerArt;
  const D=40,cells=Array.from({length:D*D},()=>({top:0}));
  function sample(kind,age){
   const p={x:5,y:5,z:0,angle:0,strike:{kind,age}};
   if(kind==='tusk')return tuskLane(p,1,chargeTrack.ramSpeed*attacks.tusk[1],()=>true);
   const {marked}=groundWarnings([],[p],p,{}, {[kind]:[1]},cells,D,()=>true);
   return (x,y,z,base=0)=>warningPixel(marked[Math.floor(x*2)+D*Math.floor(y*2)]||[],x,y,base)
  }
  // Compare the entire track width before and after the crest.
  // Number colors in order of appearance to compare the art without its tint.
  const colors=new Set();
  for(const age of [-1,-.05]){
   let reference;
   for(const kind of ['tusk','tine','striker','penitent']){
    const pixel=sample(kind,age),palette=new Map();
    // Sample the shaft shared by even the shortest punch.
    const pattern=Array.from({length:18*60},(_,i)=>{
     const color=pixel(5.31+(i%18)/100,4.41+Math.floor(i/18)*.02,0);
     assert.ok(color);
     if(!palette.has(color))palette.set(color,palette.size);
     return palette.get(color)
    });
    assert.ok(palette.size>=6);
    if(age===-1)colors.add([...palette.keys()].join());
    reference??=pattern;
    assert.deepEqual(pattern,reference,kind)
   }
  }
  assert.equal(colors.size,4);
  for(const [kind,length] of Object.entries({tusk:7.04,...chargeTrack.reach})){
   const pixel=sample(kind,-.5),end=5+length;
   const dark=0xff121212,light=0xffeeeeee;
   // The floor shows through the shaft and tip. The point has stronger
   // color than its flanks and never extends past the attack.
   for(const x of [5.4,end-.12]){
    const a=pixel(x,5,0,dark)>>>0,b=pixel(x,5,0,light)>>>0;
    assert.notEqual(a,dark,kind);
    assert.notEqual(b,light,kind);
    assert.notEqual(a,b,kind)
   }
   const tip=pixel(end-.06,5,0,dark)&255;
   for(const side of [-.4,.4])assert(tip>(pixel(end-.06,5+side,0,dark)&255),kind);
   assert.equal(pixel(end+.001,5,0),0,kind)
  }
  // The pointed end is a crop of the moving tile, with no separate emblem.
  for(const age of [-1,-.75,-.05]){
   const pixel=sample('tine',age);
   for(const side of [-.16,0,.16])for(let i=0;i<18;i++){
    const x=8-.31-i*.01;
    assert.equal(pixel(x,5+side,0),pixel(x-.72,5+side,0))
   }
  }
 }

 {
  // Tusk paints the swept width only up to the first blocker on its own level
  const {tuskLane}=powerArt;
  const p={x:2,y:3,z:0,angle:0,strike:{age:-.48}};
  const sample=()=>tuskLane(p,.48,7.04,x=>x<5);
  const mark=sample();
  assert(mark(3.75,3,0));
  assert(mark(3.75,3.59,0));
  assert.equal(mark(3.75,3.61,0),0);
  assert.equal(mark(3.75,3,1),0);
  assert.equal(mark(1.75,3,0),0);
  assert.equal(mark(5.75,3,0),0);
  const slowRange=chargeTrack.ramSpeed*attacks.tusk[1]*frostSpeed;
  const slowed=tuskLane(p,.48,slowRange,()=>true);
  assert(slowed(2+slowRange-.001,3,0));
  assert.equal(slowed(2+slowRange+.001,3,0),0);
  // A moving highlight can revisit a single color. Compare a whole row.
  const row=paint=>Array.from({length:72},(_,i)=>paint(3.4+i/100,3,0));
  p.strike.age=-.2;
  assert.notDeepEqual(row(sample()),row(mark));
  p.angle=Math.PI/2;
  const turned=tuskLane(p,.48,2,()=>true);
  assert(turned(2,4.75,0));assert.equal(turned(2,5.75,0),0)
 }

 // Verify the visible footprint and the underfoot cue with the same rules.
 const center={x:5,y:5,z:0};
 const cells=Array.from({length:D*D},()=>({top:0,lower:{top:-2}}));
 const zone=(kind,age=-.2)=>({...center,kind,age,fromX:0,fromY:5});
 function warning(areas,x=0,y=0,actors=[],clear=()=>true){
  return powerArt.groundWarnings(areas,actors,{x:5+x,y:5+y,z:0},hazards,attacks,cells,D,clear)
 }
 const ring=zone('vesper');
 assert(!warning([ring]).inside);
 assert(warning([ring],1.3).inside);
 assert(!warning([ring],2.3).inside);
 const i=indexAt(6.3,5);
 const single=warning([ring],1.3).marked;
 assert(!single[i+D*D]?.length);
 const ink=0xff606060;
 assert.equal(powerArt.warningPixel(single[indexAt(5,5)],5,5,ink),ink);
 const red=powerArt.warningPixel(single[i],6.3,5,ink);
 assert.notEqual(red,ink);
 assert.equal(powerArt.warningPixel(warning([ring,ring]).marked[i],6.3,5,ink),red);
 const covered=warning([ring],1.3,0,[],(o,p)=>p.x<6);
 assert(!covered.inside&&!covered.marked[i]?.length);
 assert(!warning([zone('the-astronomer')]).inside);
 assert(warning([zone('the-astronomer')],0,1.2).inside);
 assert(warning([zone('the-astronomer',.1)]).inside);
 assert(!warning([zone('the-astronomer',.1)],0,1.2).inside);
 assert(!warning([zone('the-astronomer',.6)]));
 assert(warning([zone('thurible',.3)]).inside);
 assert(!warning([zone('foreman',.1)]));
 assert(!warning([zone('piston',.4)]).inside);
 assert(warning([zone('piston',.4)],2).inside);
 const tine={...center,angle:0,strike:{kind:'tine',age:-.3}};
 assert(warning([],2,0,[tine]).inside);
 assert(!warning([],3.1,0,[tine]).inside);
 for(const side of [-1,1]){
  assert(warning([],2,side*.59,[tine]).inside);
  assert(!warning([],2,side*.61,[tine]).inside);
  assert(!warning([],2,side*.75,[tine]).inside)
 }
 const luminance=c=>{
  const channel=n=>n<=10?n/3294.6:((n/255+.055)/1.055)**2.4;
  return .2126*channel(c&255)+.7152*channel(c>>8&255)+.0722*channel(c>>16&255)
 };
 const contrast=(a,b)=>(max(a,b)+.05)/(min(a,b)+.05);
 for(const floorColor of [0xff000000,0xff2712aa,0xff4433ff,0xff857962,0xffffffbb,0xffffffff]){
  for(const age of [-.65,-.32,-.001]){
   tine.strike.age=age;
   const marks=warning([],2,0,[tine]).marked;
   const sample=(x,y)=>powerArt.warningPixel(marks[indexAt(x,y)]||[],x,y,floorColor);
   assert.notEqual(sample(7,5),floorColor);
   for(const side of [-1,1]){
    assert.equal(sample(7,5+side*.75),floorColor);
    const edge=luminance(sample(7,5+side*.59)),core=luminance(sample(7,5+side*.53));
    assert(contrast(edge,core)>10);
    assert(max(contrast(edge,luminance(floorColor)),contrast(core,luminance(floorColor)))>4);
    const strip=new Set(Array.from({length:24},(_,k)=>sample(5.1+k*.12,5+side*.25)));
    assert(strip.size>=3,'Keep the chevrons distinct from the lane')
   }
  }
  const patch=warning([ring]).marked;
  const band=Array.from({length:20},(_,k)=>powerArt.warningPixel(patch[i],6.15+k*.04,5,floorColor));
  assert(band.some(c=>contrast(luminance(c),luminance(floorColor))>=3))
 }
 // Every cast has its own artwork. The portal also turns while open.
 const printed=new Set();
 for(const kind of ['vesper','the-widow','tally','mintmaster','high-judge','foreman','thurible','whiteout','the-astronomer','pendulum','bellows']){
  const fan=kind==='pendulum'||kind==='bellows';
  const marks=fan?warning([],0,0,[{...center,angle:0,strike:{kind,age:-.3}}]):warning([zone(kind)]);
  const {offset,size}=marks.marked[indexAt(5,5)][0].art;
  assert(size>0&&offset>=0&&offset+size*size<=powerArt.trackArt.engravings.pixels.length);
  assert(!printed.has(offset),kind);
  printed.add(offset)
 }
 const portal=t=>Array.from({length:50},(_,i)=>powerArt.portalPixel(i/50,0,t));
 assert.notDeepEqual(portal(.25),portal(.5));
 assert(!warning([]));
 console.log('Danger zones preserve cover, lower decks, timing, safe centers and gaps')
 const spikes=type=>[0,1,2].map(j=>Array.from({length:8},(_,i)=>type+j+'-'+i));
 const items={thorns:spikes('thorn'),spires:spikes('ice'),briars:spikes('briar')};
 for(const compact of [false,true])for(const kind of ['vesper','the-widow']){
  const frames=kind==='vesper'?items.thorns:items.briars;
  const shots=[];
  projectZone(zone(kind,.08),()=>{},(p,z,size,img)=>shots.push(img),compact);
  assert.equal(shots.length,compact?16:32);
  shots.forEach((img,i)=>assert.equal(img,frames[i%3][kind==='vesper'?4:3]))
 }
 const die=kind=>({press:kind,strike:Array.from({length:5},(_,i)=>kind+i)});
 activeLevel={art:{attacks:{tally:die('tally'),mintmaster:die('mintmaster')}}};
 // At half windup the thin circle is halfway across the marked area.
 for(const compact of [false,true])for(const kind of ['vesper','tally']){
  const circles=[];
  projectZone(zone(kind,-hazards[kind].delay/2),(last,x,y,z,color,width,alpha)=>{
   if(!last)circles.push([+Math.hypot(x-center.x,y-center.y).toFixed(3),color,width,alpha]);
   return {x,y,z}
  },()=>{},compact);
  assert.deepEqual(circles,kind==='vesper'?
   [[1,'#ceff38',.05,1],[2.2,'#ceff38',.05,1],[1.6,'#fff797',.014,.72]]:
   [[1.04,'#ffc01b',.05,1],[.52,'#fff797',.014,.72]])
 }
 for(const kind of ['mintmaster','tally']){
  function drop(age){
   const shots=[];
   projectZone(zone(kind,age),()=>{},(p,z,size,img)=>shots.push({z,size,img}),false);
   assert.equal(shots.length,1);
   return shots[0]
  }
  const before=drop(-1e-10),hit=drop(0);
  assert.equal(before.img,kind);assert.equal(hit.img,kind+'0');
  assert(drop(-hazards[kind].delay).z>before.z);
  assert(abs(before.z-before.size/2)<1e-8);
  assert(abs(hit.z-hit.size/4)<1e-8);
  assert.equal(before.size,hit.size*48/64);
  assert.equal(drop(hazards[kind].duration-.001).img,kind+'4')
 }
 const origin={kind:'piston',x:3,y:4,z:0};
 // Block the east half of the wave. No stroke should bridge that gap.
 sight=(o,p,h)=>{assert.equal(h,.18);return p.x<=o.x+1e-8};
 for(const compact of [false,true])for(const age of [.08,.32,.72,.91]){
  let edge=0,crests=0,chips=0;
  const check=p=>{
   assert(p.x<=origin.x+1e-8);
   assert(dist(origin,p)<=age*5+1e-8)
  };
  function segment(last,x,y,z){
   const point={x,y,z};check(point);
   if(last){
    assert(dist(last,point)<1,'A shockwave must break at cover');
    edge=max(edge,dist(origin,point))
   }
   return point
  }
  function project(p,z,size,img,options){
   check(p);assert(size>0&&z>origin.z);
   if(options.jet){assert(abs(dist(origin,p)-age*5)<1e-8);crests++}
   if(options.fragment&&img)chips++
  }
  projectZone({...origin,age},segment,project,compact);
  assert(abs(edge-age*5)<1e-8&&crests>0);
  assert.equal(chips>0,age<.64)
 }
 console.log('Piston shockwaves track the damaging edge and stop at cover in both quality modes')
`);

// Tag the four corners and a gold chevron to check the sheet's orientation
// and the illumination of a stationary plate across the animation cycle.
{
 const assert=require('node:assert/strict');
 const {launchArt}=require('../src/launch-art.js');
 const atlas=new Uint32Array(256*256);
 atlas[0]=1;atlas[128]=2;atlas[128*256]=3;atlas[128*256+128]=4;
 atlas[(128+20)*256+128+64]=0xff0099ff;
 const gradient=()=>({addColorStop(){}});
 const surface=(width,height)=>new Proxy({
  canvas:{width,height,markers:0},getImageData(){return {data:atlas}},
  createRadialGradient:gradient,createLinearGradient:gradient,
  translate(){this.canvas.markers++}
 },{get:(obj,key)=>obj[key]??(()=>{})});
 const lifts=[null,...['#69ff82','#4eacff','#e067ff'].map(color=>({color}))];
 const {plates,fieldArt}=launchArt({width:256,height:256},surface,lifts);
 for(let tier=1;tier<=3;tier++){
  const {pixels,frames}=fieldArt[tier];
  assert.equal(frames.length,24);
  assert(frames.every(c=>c.markers===tier));
  assert(pixels.every(frame=>frame.length===128*128&&frame[0]===tier))
 }
 for(const [i,corner] of [127,16383,16256,0].entries()){
  assert(plates[i].every(frame=>frame[corner]===4))
 }
 const north=plates[3].map(frame=>frame[20*128+64]);
 assert(new Set(north).size>2);
 assert.deepEqual(plates[0].map(frame=>frame[64*128+107]),north);
 console.log('Lift markers match all three tiers and animated ramp textures turn with the launch direction')
}

// Baking the next map must not activate it or read geometry from this one.
require('./simulation.cjs')(`
 ${lightingSource}
 ${source.slice(source.indexOf('function renderCells('),source.indexOf('function traceProfile('))}
 const plates=[1,2,3,4],fieldArt=[0,1,2,3].map(pixels=>({pixels}));
 const current=activeLevel,originalSeed=seed;
 function checkBakedMap(id){
  for(const crowded of layouts[id].pillars?[false,true]:[false]){
   const level=prepareMap(id,crowded);
   const baked=lighting(level),cells=renderCells(level);
   assert.equal(level.highest,max(...cells.map(c=>c.top)));
   assert.equal(activeLevel,current);
   assert.equal(seed,originalSeed);
   for(let i=0;i<cells.length;i++){
    assert.equal(cells[i].top,surfaceZ((i%D+.5)/2,(floor(i/D)+.5)/2,level))
   }
   activateMap(id,crowded);
   assert.deepEqual(lighting(activeLevel),baked);
   assert.deepEqual(renderCells(activeLevel),cells);
   activateMap(current.id,current.crowded)
  }
 }
`, ...require('../src/arenas.json').map((_,id)=>`checkBakedMap(${id})`), `
 console.log('Preparing future maps preserves active geometry, lighting and RNG')
`);

// The clock is composed once per displayed second, even when the center
// moves as a second player column appears.
require('./simulation.cjs')(`
 let paints=0,draws=0;
 const gScreen={drawImage(canvas,x,y){draws++;assert.equal(x%1,0);assert.equal(y,0)}};
 let g=gScreen;
 let uiDetail=1;
 const uiSurface=(w,h)=>({canvas:{width:w*uiDetail,height:h*uiDetail},clearRect(){}});
 ${source.slice(source.indexOf('let clockPanel,clockKey'),source.indexOf('function paintClock('))}
 function paintClock(x){paints++;assert(g!==gScreen);assert(x===90||x===90.5)}
 drawClock(320,'Arena','1:01','gold',true);
 assert.equal(paints,1);assert.equal(draws,0);assert.equal(g,gScreen);
 drawClock(320,'Arena','1:01','gold');
 drawClock(300,'Arena','1:01','gold');
 assert.equal(paints,1);
 drawClock(300.5,'Arena','1:01','gold');
 drawClock(300.5,'Arena','1:00','gold');
 drawClock(300.5,'Arena','1:00','red');
 drawClock(300.5,'Next','1:00','red');
 assert.equal(paints,5);assert.equal(draws,6);assert.equal(g,gScreen);
 uiDetail=5;drawClock(300.5,'Next','1:00','red');
 assert.equal(paints,6);assert.equal(clockPanel.canvas.width,900)
`);

// A snapshot can replace every player without changing any visible score.
// Repaint on a visible change, including identity, order or local highlight.
require('./simulation.cjs')(`
 ${source.slice(source.indexOf('let scorePanel,scoreKey;'),source.indexOf('function paintStandings('))}
 let paints=0,draws=0,W=640,g={drawImage(){draws++}};
 let uiDetail=1;
 const uiSurface=(w,h)=>({canvas:{width:w*uiDetail,height:h*uiDetail},clearRect(){}});
 function paintStandings(){paints++}
 room={ready:true};
 let order=Array.from({length:20},(_,slot)=>({slot,peer:'p'+slot,name:'P'+slot,kills:0}));
 me=order[1];leaderboard(order,true);
 assert.equal(paints,1);assert.equal(draws,0);
 leaderboard(order);assert.equal(draws,1);
 assert.equal(scorePanel.canvas.width,206);
 order=order.map(q=>({...q}));me=order[1];leaderboard(order);
 assert.equal(paints,1);
 order[1].kills++;leaderboard(order);
 order[2].name='NEW';leaderboard(order);
 order.reverse();leaderboard(order);
 me=order[0];leaderboard(order);
 assert.equal(paints,5);
 leaderboard(order.slice(0,5));
 assert.equal(scorePanel.canvas.width,103);
 assert.equal(scorePanel.canvas.height,75);
 uiDetail=5;leaderboard(order.slice(0,5));
 assert.equal(scorePanel.canvas.width,515);assert.equal(scorePanel.canvas.height,375)
`);

require('./simulation.cjs')(`
 ${source.slice(source.indexOf('function plasmaBall('),source.indexOf('function drawLightning('))}
 ${source.slice(source.indexOf('function chargeDisplay('),source.indexOf('let lavaSea,'))}
 ${powerSource}
 const powerArt=createPowerEffects((width,height)=>({canvas:{width,height},fillRect(){}}),powers,{chargeTrack});
 const viewTime=3,currentArt={flashes:{5:'#c34aff'}},beam={addColorStop(){}};
 assert.notEqual(powerArt.plasmaFrame(0),powerArt.plasmaFrame(.05));
 assert.equal(powerArt.plasmaFrame(0),powerArt.plasmaFrame(10/24));
 let diameter,width,rings=0,strokes=0,depth=0;
 const g={save(){depth++},restore(){depth--},beginPath(){},arc(){rings++},stroke(){strokes++},
  moveTo(){},lineTo(){},fill(){},fillRect(){},
  createLinearGradient(){return beam},
  drawImage(img,x,y,w,h){assert.equal(w,h);diameter=w}};
 function glow(){}
 function rect(){}
 function line(x,y,u,v,color,w){if(color===beam)width=w}
 for(const scale of [1,2]){
  chargeDisplay({gun:3,charge:.65},320,310,scale,200);
  const half=diameter;
  chargeDisplay({gun:3,charge:1.2},320,310,scale,200);
  assert(diameter>half&&diameter>=50*scale);
  const full=diameter;
  for(const age of [0,.08,.17]){
   railDischarge({age,range:20,charge:1},320,200,330,160,scale);
   if(age===0)assert.equal(diameter,full);
   else assert.equal(width,diameter)
  }
 }
 assert(strokes>0);assert.equal(rings,0);
 railDischarge({age:.25,range:10,charge:1},320,200,330,160,1);
 assert.equal(rings,1);assert.equal(depth,0);
 console.log('Kingslayer matches charge and trail diameters and sends a shockwave only on impact')
`);

require('./simulation.cjs')(`
 ${source.slice(source.indexOf('function drawLightning('),source.indexOf('function chargeDisplay('))}
 const paths=[],tips=[],currentArt={flashes:{4:'#ff3529'}};
 const g={save(){},restore(){},beginPath(){paths.push([])},stroke(){},
  moveTo(x,y){paths.at(-1).push([x,y])},lineTo(x,y){paths.at(-1).push([x,y])}};
 const glow=(x,y)=>tips.push([x,y]);
 let depthAt=()=>Infinity;
 startMatch();players=players.slice(0,4);
 for(const [i,p] of players.entries()){
  spawn(p,{x:i?5.5:2.5,y:i?.5+i:2.5});p.immune=0
 }
 me.gun=4;me.ammo[4]=2;me.cool=0;shoot(me,0);
 const camera=lens(640,310,0);
 const draw=(cs=1,sn=0)=>drawLightning(camera,me,cs,sn,.54,320,202,1);
 draw();assert.equal(paths.length,3);assert.equal(tips.length,3);
 for(const path of paths){
  assert.deepEqual(path[0],[320,202]);assert(path.length>=7);
  assert(path.slice(1,-1).some(([x])=>abs(x-320)>1))
 }
 for(const side of [-1,0,1]){
  const {X,Y}=camera.project(3,side,0);
  assert(tips.some(([x,y])=>abs(x-X)<.01&&abs(y-Y)<.01))
 }
 depthAt=()=>1;draw();assert.equal(paths.length,3);
 depthAt=()=>Infinity;
 // Turning during the flash should never draw a bolt to the screen edge.
 draw(-1,0);draw(0,1);
 assert.equal(paths.length,3);
 tick(.2);draw();assert.equal(paths.length,3);
 console.log('Lightning paths leave the orb, strike each projected target, respect depth and fade')
`);

const renderFixture=`
 ${powerSource}
 const powerArt=createPowerEffects((width,height)=>({canvas:{width,height},fillRect(){}}),powers,{chargeTrack});
 class ImageData{
  constructor(data,width,height){
   assert.equal(data.length,width*height*4);
   Object.assign(this,{data,width,height})
  }
 }
 const W=550,H=360,ctx={canvas:{width:W*3},createImageData:(w,h)=>new ImageData(new Uint8ClampedArray(w*h*4),w,h)};
 let g,overlay=ctx;
 const tile=Uint32Array.from({length:8192},(_,i)=>0xff103000+i);
 const plates=Array(4).fill(Array(12).fill(new Uint32Array(128*128).fill(0xff001122))),fieldArt=plates.map(pixels=>({pixels}));
 const portals=new Uint32Array(768*736);
 const tex=new Proxy({}, {get:()=>tile});
 const horizon={width:2048,height:512,repeats:1,pixels:Uint32Array.from({length:2048*512},(_,i)=>0xff000000+i)};
 for(const layout of layouts)layout.art={tex,horizon,paintTrees(){}};
 layouts[3].art.watcher=(${require('../src/rotation-art.js').sluiceEye})(tile);
 let uploads=0;
 const surface=(width,height)=>({canvas:{width,height},putImageData(){uploads++}}),scenery={depthLookup:${require('../src/render-scale.js').depthLookup}};
 ${lightingSource}
 ${source.slice(source.indexOf('let frame,depth'),source.indexOf('// Art follows activation'))}
 resolution={forView:()=>.4};
 ${source.slice(source.indexOf('const testColor='),source.indexOf('function drawBadges'))}
 ${source.slice(source.indexOf('let lavaSea,'),source.indexOf(' g=scene;'))}
 }
 ${require('node:fs').readFileSync('src/blood.js','utf8').replace('export ','')}
 bloodArt=createBlood(D,surfaceZ);
 lavaSea=()=>0xff553311;
`;
require('./simulation.cjs')(`
 ${renderFixture}
 startMatch(4);
 activeLevel.lighting=lighting(activeLevel);
 activeLevel.cells=renderCells(activeLevel);
 renderView(me,.2,.55);
 const original=pixels.slice(),distances=depth.slice(),canvas=reduced;
 const stores=()=>[pixels,depth,bearingKeys,skyRows,rises,slopes].map(a=>a.buffer);
 const buffers=stores(),large=frame;
 for(const scale of [.4,.25,.4,.55]){
  renderView(me,.2,scale);
  assert.equal(reduced,canvas);
  assert.equal(pixels.length,fw*fh);
  assert.equal(depth.length,fw*fh);
  assert.equal(frame.width,fw);assert.equal(frame.height,fh);
  stores().forEach((b,i)=>assert.equal(b,buffers[i]))
 }
 assert.notEqual(frame,large,'Old scene cache cannot survive a scale change');
 assert.deepEqual(pixels,original);
 assert.deepEqual(depth,distances);
 console.log('Adaptive scale reuses backing stores and redraws matching colors and depths')
`);
// The Glory Kill camera scales one actor independently of the floor.
{
 const assert=require('node:assert/strict');
 const project=new Function('victim','q','lock','floorVisible',`
  const viewX=0,viewY=0,cs=1,sn=0,eye=.55,w=640,h=310,H=360,f=320;
  const list=[],activeLevel={},surfaceZ=()=>0;
  const closeup={X:320,Y:155,s:350};
  const camera={project(x,y,z){
   if(!floorVisible&&z===-eye)return;
   return {X:300,Y:150-z*100,d:x}
  }};
  ${source.slice(source.indexOf('function project(p,z,size,img,extra='),source.indexOf('// Position the landmark'))}
  project(q,.6,1,{}, {q,shadow:true});
  return list[0]
 `);
 const target={x:2,y:0,z:0},other={x:3,y:0,z:0};
 for(const lock of [0,.5,1]){
  const sprite=project(target,target,lock,true);
  assert(!sprite.shadow);
  assert.equal(sprite.s,160+190*lock);
  assert(project(target,other,lock,true).shadow);
  assert(!project(target,other,lock,false).shadow)
 }
}

const webgpu=require('node:fs').readFileSync('src/webgpu.js','utf8');
// Read the upload with the same unsigned texel bounds as the shader.
// Check the unpainted rows too, including a face recycled for another wall.
{
 const assert=require('node:assert/strict');
 const {createBlood}=require('../src/blood.js');
 const width=16,count=width*width,level={cells:Array(count).fill({solid:true,base:0,top:2}),spans:[]};
 const stains=createBlood(width,()=>0),theme=2;
 let atlas;
 const paint=new Function('map','theme','queue',`
  const marks={},patches=new Uint32Array(2*1024*1024);
  ${webgpu.slice(webgpu.indexOf(' let revision=-1;'),webgpu.indexOf(' // Each half-tile'))}
  return paint
 `)(level.cells,theme,{writeBuffer(_,offset,data,start,length){atlas=data.slice(start,start+length)}});
 function check(){
  paint(stains);
  for(const [layer,faces] of [[4,stains.walls],[5,stains.wallBlood]]){
   for(const [face,pixels] of faces){
    const offset=atlas[layer*count+face],span=atlas[offset];
    assert(offset&&span);
    for(let i=0;i<pixels.length;i++){
     const j=(i-(span&65535))>>>0,u=pixels[i];
     const expected=layer===4||!u?u:(stains.palette(theme).wall[u&255]&0xffffff)|((u>>8)<<24);
     assert.equal(j<(span>>>16)?atlas[offset+1+j]:0,expected>>>0)
    }
   }
  }
 }
 const hit=(x,y,z,kind)=>stains.mark(level,{theme},x,y,z,.1,0,kind);
 hit(1.01,.5,1,1);hit(1.01,.5,1,'blood');
 stains.mark(level,{theme},1.01,.9,1,.1,0,'blood',stains.pilot());check();
 assert(atlas.length<6*count+64*40);
 stains.advance(1,level,2);
 hit(1.01,.02,0,2);hit(1.01,.99,2,'blood');check();
 for(let i=0;i<49;i++)hit(i%7+.01,Math.floor(i/7)+1.5,1,1);
 check();
 assert.equal(stains.walls.size,48);
 assert([...stains.walls.values()].every(p=>stains.wallSpan(p).length===9*64));
 stains.advance(6,level,2);check();
 assert.equal(atlas.length,6*count);assert(!atlas.some(Boolean))
}
require('./simulation.cjs')(`
 ${renderFixture}
 ${webgpu.slice(webgpu.indexOf('function visibility('))}
 startMatch(4);
 activeLevel.lighting=lighting(activeLevel);
 const cells=renderCells(activeLevel),draws=[],masks=[];
 let overflow=false;
 gpu={
  draw(input){draws.push(input);return overflow?null:{}},
  visibility(input){masks.push(input.s);return visibility(input)}
 };
 delete opts.scenery;
 renderView(me,.25,.3,cells);
 assert.equal(draws.length,0,'Calibration keeps the Canvas fallback available');
 renderView(me,0,.3,cells,'spawn');
 assert.equal(activeLevel.cells,undefined);
 assert.equal(draws.length,1);
 assert.equal(draws[0].cells,cells);
 assert.equal(draws[0].detail,3);
 assert.equal(draws[0].scale,1,'The GPU preview defaults to full resolution');
 assert(masks[0]>0);assert.equal(masks[1],0);
 depthAt.prepare(0,0,fw-1,fh-1);
 const opening=depth.slice();
 activeLevel.cells=cells;
 clock+=.25;world();
 assert.equal(draws.length,2,'Animated textures still refresh');
 assert.equal(masks.length,2,'The prepared mask matches the stationary camera');
 assert.deepEqual(depth,opening);
 look=.12;world();
 assert.equal(masks.length,3);
 depthAt.prepare(0,0,fw-1,fh-1);
 assert.notDeepEqual(depth,opening);
 me.angle+=.01;world();
 me.x+=.01;world();
 cameraZ+=.01;world();
 assert.equal(masks.length,6);
 depthAt.prepare(0,0,fw-1,fh-1);
 const tilted=depth.slice();
 overflow=true;world();
 assert.equal(uploads,1);
 assert(!depthAt.prepare,'Canvas fallback must not consult the previous camera');
 overflow=false;world();
 assert.equal(masks.length,7,'Canvas fallback invalidates the GPU mask');
 depthAt.prepare(0,0,fw-1,fh-1);
 assert.deepEqual(depth,tilted);
 opts.scenery=0;world();
 assert.equal(masks.length,8);
 assert.equal(fw,round(W*.25));
 console.log('GPU preview, camera changes, fallback and resized actor masks passed')
`);
require('./simulation.cjs')(`
 ${renderFixture}
 ${webgpu.slice(webgpu.indexOf('function visibility('))}
 for(let id=0;id<layouts.length;id++){
  startMatch(id);
  activeLevel.lighting=lighting(activeLevel);
  const cells=activeLevel.cells=renderCells(activeLevel);
  // A GPU color frame must refresh the Canvas mask at the same camera.
  // Match the native renderer's depth to within 2 mm on every map.
  opts.scenery=5;
  for(const pitch of [0,.28,-.45,2]){
   look=pitch;world();
   const expected=depth.slice();
   let request;
   gpu={draw(input){request=input;return {}},visibility};
   depth.fill(NaN);world();
   assert.equal(request.cells,cells);
   assert.equal(request.scale,.5);
   // Sample out of order, including the final partial tile. The sky and
   // empty floor stay untouched until a sprite needs their depth.
   assert(depth.every(Number.isNaN));
   assert(Number.isFinite(depthAt(W-1,H-1)));
   assert(Number.isFinite(depthAt(0,0)));
   assert(Number.isNaN(depth[fw*(fh>>1)+(fw>>1)]));
   if(!pitch){
    assert(Number.isFinite(depth[fw*(fh-1)]),'Level aim shares a whole column');
    assert(Number.isNaN(depth[1]),'Neighboring columns stay lazy')
   }
   depthAt.clipActor({save(){},beginPath(){},rect(){}},0,W,0,H,1);
   assert(depth.every((d,i)=>abs(d-expected[i])<.002));
   gpu=null
  }
 }
 console.log('WebGPU sprite occlusion matches Canvas across all maps')
`);

// An infinitesimal tilt selects the general projection without moving a
// sampled texel. Compare both color and occlusion across camera changes.
require('./simulation.cjs')(`
 ${renderFixture}
 // Interpolate across the wrap and clamp the poles to the outer rows.
 const sky={width:2,height:2,repeats:1,pixels:[0xff000000,0xfffc0000,0xff00fc00,0xff0000fc]};
 assert.equal(sampleSky(sky,.25,-1)>>>0,0xff000000);
 assert.equal(sampleSky(sky,.75,2)>>>0,0xff0000fc);
 assert.equal(sampleSky(sky,0,0)>>>0,0xff7e0000);
 assert.equal(sampleSky(sky,.5,.5)>>>0,0xff3f3f3f);
 for(const repeats of [1,3,4]){
  sky.repeats=repeats;
  assert.equal(sampleSky(sky,-.25/repeats,.25)>>>0,0xfffc0000);
  assert.equal(sampleSky(sky,1/repeats,0),sampleSky(sky,0,0))
 }
 for(let i=0;i<24;i++){
  const start=(i%6)*128+floor(i/6)*184*768;
  assert.equal(portalOffset(i/16),start);
  assert.equal(portalOffset((i+24)/16),start)
 }
 // Time each arena independently, keeping the previous arena's caches
 // so a stale frame or depth buffer can still fail the transition.
 function checkView(id){
  startMatch(id);
  activeLevel.lighting=lighting(activeLevel);
  const cells=renderCells(activeLevel);
  const initial=[look,walk,cameraZ,clock,seed,me.angle,me.x,me.y];
  for(const pitch of [0,.25,-.25]){
   renderView(me,pitch,.3,cells);
   assert.equal(backdrop.frame,null);
   assert.equal(activeLevel.cells,undefined);
   assert.equal(cachedPitch,pitch);
   assert.deepEqual([look,walk,cameraZ,clock,seed,me.angle,me.x,me.y],initial)
  }
  const before=uploads;
  // The chosen scenery cap can be below the adaptive startup scale.
  const capped=id===4;
  if(capped){opts.scenery=5;resolution.forView=()=>2/3}
  renderView(me,0,capped?2/3:.4,cells,'spawn');
  if(capped)assert.equal(fw,round(W*.5));
  assert.equal(uploads,before+1);
  assert.equal(activeLevel.cells,undefined);
  const opening=pixels.slice(),openingDepth=depth.slice();
  bloodArt.clear();
  activeLevel.cells=cells;
  world();
  if(id===4)assert.equal(uploads,before+1,'Orchard reuses the clean spawn view');
  backdrop.frame=null;world();
  assert.deepEqual(pixels,opening);
  assert.deepEqual(depth,openingDepth);
  const drawn=uploads;
  me.angle+=.2;world();
  assert.equal(uploads,drawn+1,'An immediate turn replaces the prepared scenery');
  if(capped)resolution.forView=()=>.4;
  if(id===2){
   // The Cinder spawn faces a bank of glowing windows during this turn.
   // A transparent damage layer forces the full wall sampler on those faces.
   Object.assign(me,{x:12.5,y:20.5,z:.72,angle:-.903});cameraZ=me.z;
   const marks=new Uint32Array(64*128);
   for(const pitch of [0,.117]){
    look=pitch;world();
    const clean=pixels.slice(),distances=depth.slice();
    for(const cell of cells)if(cell.emissive){
     for(let side=0;side<4;side++)bloodArt.walls.set(cell.tileIndex*4+side,marks)
    }
    backdrop.frame=null;world();
    assert.deepEqual(pixels,clean);
    assert.deepEqual(depth,distances);
    marks.fill(0x00112233);backdrop.frame=null;world();
    assert.notDeepEqual(pixels,clean);
    assert.deepEqual(depth,distances);
    marks.fill(0);bloodArt.clear()
   }
  }
  assert(bloodArt.tiles.every(p=>!p),'A fresh match has no old blood');
  const lane=id===1?11.5:3.5;
  const site={x:lane+2,y:1.5,z:ground(lane+2,1.5)};
  Object.assign(me,{x:lane,y:1.5,angle:0});cameraZ=site.z;
  for(const pitch of [0,-.24]){
   look=pitch;world();
   const bare=pixels.slice(),distances=depth.slice(),beforeSeed=seed;
   if(!id&&pitch){
    const cover=locations.find(q=>dist(me,q)<11&&!sight(me,q));
    assert(cover);
    orbs=[{x:cover.x,y:cover.y,z:ground(cover.x,cover.y)+.54,gun:2}];
    world();
    assert(!viewProfiles.some(ray=>ray?.stamp===viewId),'A hidden projectile preserves the cached view');
    assert.deepEqual(pixels,bare);
    orbs=[{x:me.x,y:me.y,z:me.z+.54,gun:2}];
    world();
    assert(viewProfiles.some(ray=>ray?.stamp===viewId),'A visible projectile relights the scene immediately');
    assert.notDeepEqual(pixels,bare);
    orbs=[];world();
    assert.deepEqual(pixels,bare);
    assert.deepEqual(depth,distances)
   }
   zones=[{...site,kind:'the-widow',age:-.3}];
   world();
   assert.notDeepEqual(pixels,bare);
   assert.deepEqual(depth,distances);
   zones=[];world();assert.deepEqual(pixels,bare);
   bloodArt.stain(site,activeLevel);
   world();
   assert.equal(seed,beforeSeed);
   assert.deepEqual(depth,distances);
   let count=0;
   for(let i=0;i<bare.length;i++)if(pixels[i]!==bare[i]){
    assert((pixels[i]&255)>(pixels[i]>>8&255),'Floor marks are red under arena lighting');
    count++
   }
   assert(count>30,'The floor texture updates even with a stationary camera');
   function checkFade(background,hold){
    const fresh=pixels.slice();
    assert.notDeepEqual(fresh,background);
    advanceRemains(hold);world();assert.deepEqual(pixels,fresh);
    advanceRemains(1);world();
    assert.notDeepEqual(pixels,fresh);assert.notDeepEqual(pixels,background);
    for(let i=0;i<background.length;i++)if(fresh[i]!==background[i]){
     for(const shift of [0,8,16]){
      const expected=((fresh[i]>>shift&255)+(background[i]>>shift&255))/2;
      assert(Math.abs((pixels[i]>>shift&255)-expected)<=.5)
     }
    }
    advanceRemains(1);world();assert.deepEqual(pixels,background)
   }
   checkFade(bare,2);
   if(id===0&&!pitch){
    bloodArt.debris(site,activeLevel,'blast');world();
    const burn=pixels.slice();
    assert.notDeepEqual(burn,bare);
    bloodArt.stain(site,activeLevel);world();
    checkFade(burn,2);
    checkFade(bare,0);
    me.angle=-Math.PI/2;world();
    const wall=pixels.slice();
    bloodArt.mark(activeLevel,layouts[id].art,lane,.99,.54,0,-.1,1);world();
    checkFade(wall,4);
    me.angle=0;world()
   }
   assert.deepEqual(depth,distances)
  }
  const spanIndex=activeLevel.spans.findIndex(Boolean);
  if(spanIndex>=0){
   const {top,low}=activeLevel.spans[spanIndex],x=(spanIndex%D+.5)/2,y=(floor(spanIndex/D)+.5)/2;
   bloodArt.stain({x,y,z:low},activeLevel);
   assert(bloodArt.tiles[spanIndex+D*D]&&!bloodArt.tiles[spanIndex]);
   bloodArt.clear();bloodArt.stain({x,y,z:top+1},activeLevel);
   assert(bloodArt.tiles[spanIndex]&&!bloodArt.tiles[spanIndex+D*D]);
   bloodArt.clear()
  }
  const views=[
   [[17.1,17.2,-.72,1.4],[19.1,9.3,0,.4],[19.1,9.3,1.44,.2],
    [3.5,14,0,0],[12.25,11.5,.18,-1.5],[29.5,22.5,0,-1.4]],
   [[17.5,17.5,-1.44,-1.57],[12.5,17.5,1.44,0],[15.5,11.5,-1.44,0],[29,14.5,0,.4]],
   [[10.5,19.5,.72,-1.57],[15.5,15.5,2.16,0],[23.5,20.5,5.04,3.14],[21,22.5,0,3.14]],
   [[18.5,23.5,2.16,-1.57],[8.5,13.5,0,1.57],[28.5,21.5,1.62,-2.4],[18.5,9.5,.54,1.57]],
   [[11.5,24.5,2.16,-1.57],[18.5,19.5,0,-1.57],[11.5,18.5,2.16,0],[33.5,12.5,0,1.57]],
   [[18.5,24.5,1.08,-1.57],[5.5,18.5,1.08,0],[24.5,18.5,1.08,3.14],[18.5,8.5,2.16,-1.57]]
  ];
  for(const [x,y,z,angle] of views[id]){
   Object.assign(me,{x,y,z,angle});cameraZ=z;
   for(const pitch of [0,.62,-.8,6,-6]){
    look=pitch;world();
    assert(depth.every(d=>Number.isFinite(d)&&d>0));
    assert(pixels.every(p=>p>>>24===255))
   }
  }
  for(const height of [0,4]){
   cameraZ=height;
   me.angle+=.93;
   look=0;world();
   const colors=pixels.slice(),distances=depth.slice();
   look=1e-30;world();
   assert.deepEqual(pixels,colors);
   assert.deepEqual(depth,distances)
  }
  // Pitch through the poles, then look back. A reused ray must agree
  // with a fresh trace, even if its slope was previously inside a wall.
  for(const pitch of [.23,-1.55,1.63,.23]){
   me.angle+=.45;look=pitch;world();
   const colors=pixels.slice(),distances=depth.slice();
   viewProfiles.length=0;backdrop.frame=null;world();
   assert.deepEqual(depth,distances);assert.deepEqual(pixels,colors)
  }
  // Travel portals change only the pixels on the chosen wall plane.
  for(const [x,y,dx,dy] of layouts[id].portals){
   const gate=travel[x+y*N],z=ground(gate.x,gate.y);
   // Cross the portal's upper edge on the first downward look from a jump.
   for(const [pitch,offset,lift] of [[0,0,0],[.12,.34,0],[-.65,.18,1.6]]){
    spawn(me,{x:gate.x-dx+dy*offset,y:gate.y-dy+dx*offset});
    me.angle=atan2(dy,dx);cameraZ=z+lift;look=pitch;
    clock=1.5;portals.fill(0);world();
    const bare=pixels.slice(),distances=depth.slice();
    // Paint only the last tile. A wrong stride or adjacent frame leaks wall pixels.
    clock=23/16;
    const start=portalOffset(clock);
    for(let j=0;j<184;j++)portals.fill(0xff00fe77,start+j*768,start+j*768+128);
    world();
    assert.deepEqual(depth,distances);
    const {f,mid,c,s}=lens(W,H-50,pitch);
    let visible=0;
    for(let i=0;i<pixels.length;i++)if(pixels[i]!==bare[i]){
     const down=((floor(i/fw)+.5)*H/fh-mid)/f;
     assert(abs(depth[i]*(c+down*s)-1.5)<.001);
     const height=lift+.55+depth[i]*(s-down*c);
     assert(height>=0&&height<=1.44);
     assert.equal(pixels[i],0xff00fe77);visible++
    }
    assert(visible>100);
    clock=1.5;world();assert.deepEqual(pixels,bare)
   }
   portals.fill(0)
  }
  if(layouts[id].theme===4){
   // The centered antler track must stay visible even in the smallest
   // world buffer, without changing depth.
   Object.assign(me,{x:2.5,y:2.5,z:0,angle:0});cameraZ=0;
   const stag=players[1];
   Object.assign(stag,{x:7.5,y:2.5,z:0,angle:Math.PI,id:ravagerId,dead:0});
   for(const density of [.15,.4,1])for(const pitch of [0,-.15]){
    stag.strike=null;renderView(me,pitch,density);
    const bare=pixels.slice(),distances=depth.slice();
    stag.strike={kind:'tine',age:-.57};renderView(me,pitch,density);
    assert.deepEqual(depth,distances);
    const spans=[0,0,0];
    for(let k=0;k<pixels.length;k++)if(bare[k]!==pixels[k]){
     const u=(k%fw+.5)/fw-.5;
     spans[abs(u)<=.025?1:u<0?0:2]++
    }
    assert(spans.every(n=>n>8),'The antler lane must cover the center and both sides')
   }
  }
  // Enemy portals still fit on a single level floor tile.
  for(const {x,y} of starts)for(const u of [-.49,.49])for(const v of [-.49,.49]){
   // Arcade starts use the lower surface beneath a solid roof.
   assert.equal(surfaceZ(x+u,y+v,activeLevel,ground(x,y)),ground(x,y));
   assert(!travel[floor(x)+N*floor(y)])
  }
 }
`, ...require('../src/arenas.json').map((_,id)=>`checkView(${id})`), `
 // Compare the rendered opening to a world-space circle, including an
 // off-axis view. The floor depth buffer must be identical with it open.
 const point=starts[0],angle=spawnAngle(point);
 spawn(me,{x:point.x+2*cos(angle),y:point.y+2*sin(angle)});
 me.angle=angle+Math.PI+.18;
 const arrivals=Array.from({length:13},(_,i)=>riftSurface({rift:{point,remaining:riftTime*(1-i/12)}}));
 assert.deepEqual(arrivals.map(r=>r.anim),[0,0,0,0,.5,1,1.5,2,2.5,3,3.5,4,4]);
 assert.equal(arrivals.at(-1).open,0);
 const foe=players[1];foe.dead=riftTime/2;
 for(const [height,pitch] of [[0,0],[1.3,-.82],[4,-2.1]]){
  cameraZ=ground(point.x,point.y)+height;look=pitch;
  foe.rift=null;world();
  const bare=pixels.slice(),distances=depth.slice();
  foe.rift={point,id:foe.id};world();
  assert.deepEqual(depth,distances);
  const {f,mid,c,s}=lens(W,H-50,pitch);
  let visible=0;
  for(let i=0;i<pixels.length;i++){
   const right=((i%fw+.5)*W/fw-W/2)/f,down=((floor(i/fw)+.5)*H/fh-mid)/f;
   const forward=c+down*s;
   const x=me.x+depth[i]*(cos(me.angle)*forward-sin(me.angle)*right);
   const y=me.y+depth[i]*(sin(me.angle)*forward+cos(me.angle)*right);
   const radius=hypot(x-point.x,y-point.y);
   if(pixels[i]!==bare[i]){assert(radius<.481);visible++}
   if(radius<.479)assert.notEqual(pixels[i],bare[i])
  }
  assert(visible>100)
 }
 console.log('Level and tilted views preserve depth for travel portals on walls and enemy portals on floors')
`);
