// Compare the actual collision maps, ignoring art, items and enemy rosters.
// Check floor heights and stacked routes separately from the wall footprints.
require('./simulation.cjs')(`
 for(const crowded of [false,true]){
  const maps=layouts.map((layout,id)=>prepareMap(id,crowded&&!!layout.pillars));
  let closest=Infinity;
  for(const [id,a] of maps.entries())for(const b of maps.slice(0,id)){
   const pair=layouts[id].name+' and '+layouts[b.id].name;
   for(let transform=0;transform<8;transform++){
    let walls=0,heights=0,decks=0;
    for(let y=2;y<D-2;y++)for(let x=2;x<D-2;x++){
     let u=transform&1?y:x,v=transform&1?x:y;
     if(transform&2)u=D-1-u;
     if(transform&4)v=D-1-v;
     const blocked=wall(x/2,y/2,a.map);
     if(blocked!==wall(u/2,v/2,b.map)){walls++;continue}
     if(blocked)continue;
     const i=y*D+x,j=v*D+u;
     if(a.terrain[i]!==b.terrain[j])heights++;
     if(!!a.spans[i]!==!!b.spans[j])decks++
    }
    assert(walls>0,pair+' share a wall layout');
    assert(heights>0,pair+' share a floor layout');
    assert(decks>0,pair+' share the same stacked routes');
    closest=min(closest,walls/4)
   }
  }
  console.log(crowded?'Crowded':'Standard','arenas differ by at least',closest,'interior wall tiles across rotations and reflections')
 }
`);

// Cross each stacked route through the same movement functions as a live pilot.
require('./simulation.cjs')(`
 startMatch(0);players=[me];
 const dt=1/120;
 function walkTo(x,y,z,drop=false){
  const start=me.z;
  for(let i=0;i<700&&dist(me,{x,y})>.021;i++){
   const d=dist(me,{x,y}),step=min(.04,d)/d;
   move(me,(x-me.x)*step,(y-me.y)*step);gravity(me,dt);
   assert(drop||!me.air,'unexpected fall at '+me.x+','+me.y);
   assert(me.z<=headroom(me.x,me.y,me.z)+.001)
  }
  assert(dist(me,{x,y})<.022,'stuck at '+me.x+','+me.y+' heading to '+x+','+y);
  if(drop)for(let i=0;i<90&&me.air;i++)gravity(me,dt);
  assert(abs(me.z-z)<.001,'expected '+z+', reached '+me.z+' from '+start)
 }
 spawn(me,{x:3.5,y:14});
 walkTo(13,14,1.44);walkTo(13,17.5,2.16);
 walkTo(13,14,1.44);walkTo(3.5,14,0);
 spawn(me,{x:12.5,y:9.5});
 walkTo(19,9.5,1.44);walkTo(27.5,9.5,0);
 spawn(me,{x:21.5,y:8.5});walkTo(21.5,9.5,0);
 assert(jump(me));gravity(me,.05);assert(me.z<.27);
 for(let i=0;i<60;i++)gravity(me,dt);
 walkTo(21.5,10.5,0);
 spawn(me,{x:12.5,y:10.5});walkTo(12.5,11.5,.18);walkTo(12.5,12.5,0);
 spawn(me,{x:27.5,y:20.5});walkTo(27.5,21.5,1.44);
 walkTo(29.5,21.5,1.44);walkTo(29.5,24.5,0,true);walkTo(29.5,21.5,0);
 spawn(me,{x:14.25,y:18.5});walkTo(14.25,17,-.18);
 walkTo(17,17,-.72);walkTo(17,20,-.72);walkTo(19.75,20,-.72);
 walkTo(19.75,17,-.72);walkTo(22.75,17,-.18);walkTo(22.75,18.5,0);
 for(const crowded of [false,true]){
  activateMap(0,crowded);
  for(const [x,y,z,top] of [[17.5,17.5,-.72,.72],[19.5,9.5,0,1.44],[29.5,21.5,0,1.44]]){
   const low={x,y,z},high={x,y,z:top};
   assert(!sight(low,high)&&!sight(high,low));
   assert(blocksShot(x,y,top-.08)&&!blocksShot(x,y,z+.54)&&!blocksShot(x,y,top+.54));
   assert(railRange(low,1,0,6)<.2);
   for(const [a,b] of [[low,high],[high,low]]){
    const path=route(a,b);
    assert(path.length>1&&path.every(q=>q.y<N));
    assert.deepEqual(path.at(-1),b)
   }
  }
 }
 const west={x:17,y:17,z:-.72},east={x:20,y:17,z:-.72};
 assert(!sight(west,east));assert(sight(west,{...west,y:20}));
 assert(route(west,east).some(p=>p.y>19&&p.z<0));
 console.log('Grand stair, pulpit, choir crossing, windows, balcony drop and crypt passed')
 for(const crowded of [true,false]){
  activateMap(1,crowded);
  spawn(me,{x:12.5,y:17.5});
  walkTo(24.5,17.5,1.44);walkTo(24.5,22.5,0);
  // Pass below the knife, turn under the shelf and climb behind the ridge.
  spawn(me,{x:17.5,y:18.5});
  walkTo(17.5,11.5,-1.44);walkTo(15.5,11.5,-1.44);
  walkTo(15.5,7.5,-1.44);walkTo(9.5,7.5,-1.44);
  walkTo(9.5,17.5,1.44);
  walkTo(9.5,11.75,-.36);walkTo(13.5,11.75,-.36);
  Object.assign(me,{x:18.5,y:11.5,z:-1.44});
  walkTo(29.5,11.5,0);
  spawn(me,{x:22.5,y:29.5});
  walkTo(22.5,23.5,-1.44);
 }
 activateMap(2);
 spawn(me,{x:6.5,y:21.5});
 walkTo(10.5,21.5,.72);walkTo(10.5,9.5,2.16);
 walkTo(25.5,9.5,3.6);walkTo(25.5,20.5,5.04);
 walkTo(22.5,20.5,0,true);walkTo(22.5,22.5,0);
 walkTo(15.5,22.5,0);walkTo(15.5,21.5,0);walkTo(12.5,21.5,.72);
 spawn(me,{x:15.5,y:10.5});
 walkTo(15.5,15.5,2.16);walkTo(19.8,15.5,2.16);
 me.angle=0;assert(jump(me));assert(airDash(me,1,0,0));
 for(let i=0;i<120&&me.air;i++){drive(me,dt,1,0,true);gravity(me,dt)}
 assert(!me.air&&me.z===4.5&&me.x>25&&me.x<27);
 for(const [id,x,y,z,top] of [[1,17,17,-1.44,1.44],[1,15,11,-1.44,1.44],
   [2,18,22,0,1.44],[2,23,20,0,5.04],[2,15,14,0,2.16]]){
  activateMap(id);
  const low={x:x+.5,y:y+.5,z},high={...low,z:top};
  assert(!sight(low,high)&&!sight(high,low));
  assert.deepEqual(route(low,high).at(-1),high);
  assert.deepEqual(route(high,low).at(-1),low)
 }
 console.log('Glacier fork, rear ascent, ice knife, gantry climb, Crown drop, service tunnel and crane dash passed')

 // Cross both locks from the west bank, then follow the flooded U below.
 for(const crowded of [false,true]){
  activateMap(3,crowded);
  for(const y of [13.5,23.5]){
   spawn(me,{x:1.5,y});
   walkTo(18.5,y,2.16);walkTo(27.5,y,1.62);walkTo(1.5,y,.54)
  }
  spawn(me,{x:18.5,y:9.5});
  walkTo(18.5,12.5,0);walkTo(9.5,12.5,0);
  walkTo(9.5,24.5,0);walkTo(18.5,24.5,0);walkTo(18.5,27.5,.54)
 }
 // Take either nursery to Heart Bridge or pass under its western branches.
 activateMap(4);
 for(const dir of [-1,1]){
  spawn(me,{x:12.5,y:18.5+dir*12});
  walkTo(12.5,18.5+dir*7,2.16);walkTo(9.5,18.5+dir*2,2.16);
  walkTo(9.5,18.5,2.16);walkTo(18.5,18.5,2.16);
  spawn(me,{x:9.5,y:18.5+dir*6});
  walkTo(13.5,18.5+dir*6,0)
 }
 // Circle the dial without losing height, then cut through all four stairs.
 activateMap(5);
 spawn(me,{x:18.5,y:24.5});
 for(const [x,y] of [[22,24],[24,22],[24,14],[22,12],[14,12],[12,14],
   [12,22],[14,24],[18,24]])walkTo(x+.5,y+.5,1.08);
 walkTo(18.5,18.5,0);walkTo(18.5,8.5,2.16);
 walkTo(18.5,18.5,0);walkTo(12.5,18.5,1.08);
 walkTo(18.5,18.5,0);walkTo(24.5,18.5,1.08);
 console.log('Mint bridges and sluice, Orchard boughs and Meridian ring and spokes passed')
`);

// Standard matches already check each authored tile. Check the other side
// of playable decks too, plus the lanes around the Mint's extra pillars.
require('./simulation.cjs')(`
 for(const [id,crowded] of [[3,false],[3,true],[4,false],[5,false]]){
  activateMap(id,crowded);
  const start=starts[0];
  for(let i=0;i<layerSize;i++){
   const point=navPoint(i),{x,y}=point;
   if(wall(x,y))continue;
   const span=activeLevel.spans[indexAt(x,y)];
   if(crowded&&dist(start,point))assert(route(start,point).length&&route(point,start).length,
    'Crowded Mint lane at '+x+','+y);
   if(span&&span.kind!=='arch'){
    const other=navPoint(i+layerSize);
    assert(route(point,other).length&&route(other,point).length,layouts[id].name+' crossing at '+x+','+y)
   }
  }
 }
`);

require('./simulation.cjs')(`
 const dt=1/120;
 function reset(x,y,a=0){
  startMatch();players=[me];spawn(me,{x:x+inset,y:y+inset});me.angle=a;return me
 }
 function run(seconds,keysNow={}){
  keys=keysNow;
  for(let i=0;i<Math.round(seconds/dt);i++){
   tick(dt);assert(me.z+1e-6>=ground(me.x,me.y));assert(free(me.x,me.y));
  }
 }
 reset(10.5,10.5);
 keys={KeyW:true};predict(dt);
 const phase=walk,step=me.anim;
 assert(phase>0&&step>0&&walkSpeed(me)>0);
 requestJump();
 assert.equal(walkSpeed(me),0);
 keys={KeyD:true,ShiftLeft:true};
 const takeoff=me.y;
 for(let i=0;i<30;i++)predict(dt);
 assert(me.air&&me.y>takeoff);
 assert.equal(walkSpeed(me),0);
 assert.equal(walk,phase);assert.equal(me.anim,step);
 keys={KeyA:true};
 for(let i=0;i<180&&me.air;i++)predict(dt);
 assert(!me.air);predict(dt);
 assert(walkSpeed(me)>0&&walk>phase&&me.anim>step);
 console.log('Air steering preserves the walk cycle until landing');
 for(let x of [2.5,10.5,18.5])for(let dir of [-1,1]){
  if(x===2.5&&dir===1)continue; // The west flight now starts in the outer nave.
  const center=x===10.5;
  reset(x,10.5-(center?7:9)*dir,dir*Math.PI/2);
  run(center?1.31:1.55,{KeyW:true});run(.2);
  assert(Math.abs(me.z-(center?.72:1.44))<.001);
  assert(!me.air);console.log('climb',x,me.y.toFixed(2),me.z);
  run(center?1.24:dir===1?1.35:1.49,{KeyS:true});run(.39);assert.equal(me.z,0);
 }
 reset(10.5,10.5);assert(jump(me));run(.37);
 assert(me.z>.72+3&&me.z<.72+3.3);
 assert(jump(me));run(.37);assert(me.z>.72+6);
 const old=me.vz;assert(!jump(me));assert.equal(me.vz,old);
 run(.62);assert.equal(me.z,.72);assert(jump(me));
 run(.52);assert(me.vz<0);assert(jump(me));assert(me.vz>0);
 run(1);assert(!me.air&&!me.airJumped);
 reset(5.8,10.5);run(.13,{KeyW:true});assert(me.air);run(.5);assert(!me.air);assert.equal(me.z,0);
 reset(5.8,10.5);jump(me);run(.68,{KeyW:true});run(.55);assert(!me.air);assert.equal(me.z,.72);
 reset(7,10.5);run(.6,{KeyW:true});assert(me.x<8+inset);jump(me);run(.55,{KeyW:true});run(.55);assert.equal(me.z,.72);
 reset(6.75,10.5,Math.PI);jump(me);run(.6,{KeyW:true});run(.6);assert.equal(me.z,1.44);
 reset(8.13,10.5,Math.PI);jump(me);run(.61,{KeyW:true});run(.55);assert.equal(me.z,1.44);
 reset(5.8,10.5,0);jump(me);run(1.1);assert.equal(me.z,1.44);
 assert(!sight({x:10.5+inset,y:inset+17.5},{x:10.5+inset,y:inset+3.5}));
 assert(sight({x:10.5+inset,y:inset+17.5},{x:10.5+inset,y:inset+10.5}));
 for(let i=0;i<starts.length;i++)for(let j=0;j<starts.length;j++)if(i!==j)assert(route(starts[i],starts[j]).length);
 console.log('Walk down, jump in place, one midair jump per landing, ledge drops, wall limits, jumps both ways between decks, sight and spawn paths passed');
  startMatch();
 const [hero,a,b,c]=players;hero.owned=63;hero.ammo=capacities.slice();
 function state(p,x,y){x+=inset;y+=inset;Object.assign(p,{x,y,z:ground(x,y),immune:0,hp:100,armor:0,cool:0,dead:0})}
 state(hero,10.5,17.5);state(a,10.5,11.5);state(b,10.5,10.3);state(c,4.5,11.5);
 hero.gun=3;shoot(hero,-Math.PI/2);assert.equal(a.hp,100);assert.equal(b.hp,100);
 advanceRails(.1);assert.equal(a.hp,100);
 advanceRails(.03);assert(a.dead&&!a.stagger);assert.equal(b.hp,100);
 advanceRails(.05);assert(b.dead&&!b.stagger);assert.equal(c.hp,100);
 advanceRails(1);assert.equal(rails.length,0);
 state(a,10.5,11.5);state(b,11.7,11.5);hero.gun=4;hero.cool=0;shoot(hero,-Math.PI/2);
 assert.equal(a.hp,100);assert.equal(b.hp,100);
 state(hero,10.5,15.5);shoot(hero,-Math.PI/2);assert.equal(a.hp,30);assert.equal(b.hp,30);
 state(hero,10.5,3.5);state(a,10.5,17.5);state(b,10.5,16.5);hero.gun=3;shoot(hero,Math.PI/2);advanceRails(1);assert.equal(a.hp,100);assert.equal(b.hp,100);
 for(let start of starts){spawn(hero,start);assert(free(hero.x+Math.cos(hero.angle)*1.25,hero.y+Math.sin(hero.angle)*1.25,.1))}
 console.log('Cross-level damage, lightning, piercing, cover and spawn headings passed');
`);

require('./simulation.cjs')(`
 // One tile horizontally from an exposed roof edge on each map.
 for(const [id,x,y] of [[0,28,20],[1,13,14],[2,4,24]]){
  startMatch(id);takeWeapon(me,3);
  const target=players[1];
  players=[me,target];
  const roof={x:x+.96,y:y+.5,z:standingZ(x+.96,y+.5)};
  const base={x:x+1.96,y:y+.5,z:standingZ(x+1.96,y+.5)};
  assert(roof.z-base.z>3);
  const hidden={...roof,x:x+.55};
  assert(!sight(hidden,base)&&!sight(base,hidden));
  for(const [from,to] of [[roof,base],[base,roof]]){
   Object.assign(me,from,{angle:from===roof?0:Math.PI,cool:0});
   Object.assign(target,to,{dead:0,hp:200,armor:0,immune:0});
   const slope=(to.z-from.z)/dist(me,target);
   look=0;aimBy(0,-Math.atan(slope)/.7,1);
   assert(abs(look-slope)<1e-8);
   assert.equal(railLineup(me,look),1);
   shoot(me,me.angle);
   assert.equal(rails[0].slope,look);
   advanceRails(1);assert(target.dead&&!target.stagger)
  }
 }
 // A nearer opponent at ground level must not attract a shot aimed above them.
 startMatch();
 const [,near,high]=players;players=[me,near,high];
 Object.assign(me,{x:3.5,y:1.5,z:0,angle:0,gun:1,cool:0});
 Object.assign(near,{x:4.5,y:1.5,z:0,immune:0,hp:100,armor:0});
 Object.assign(high,{x:5.5,y:1.5,z:4,immune:0,hp:100,armor:0,air:true});
 look=2;shoot(me,me.angle);
 assert.equal(near.hp,100);assert.equal(high.hp,100-power[1]);
 startMatch();players=[me];takeWeapon(me,3);me.cool=0;
 aimBy(0,-100,1);assert.equal(look,maxSlope);
 jump(me);gravity(me,.1);aimBy(0,100,1);
 assert.equal(look,-maxSlope);
 gravity(me,.1);shoot(me,me.angle);
 assert(rails[0].air);assert.equal(rails[0].slope,-maxSlope);
 console.log('Steep shots in both directions, roof cover and steady midair aim passed')
`);

require('./simulation.cjs')(`
 const dt=1/90;
 function advance(p,forward,sprint=false){
  drive(p,dt,forward,0,sprint);gravity(p,dt);
  assert(p.z>=standingZ(p.x,p.y,activeLevel,playerRadius,p.z)-.001)
 }
 for(let id=0;id<layouts.length;id++){
  startMatch(id);players=[me];
  assert.equal(layouts[id].ramps.length,2);
  assert.equal(layouts[id].portals.length,2);
  assert(!drops.some(p=>travel[floor(p.x)+floor(p.y)*N]));
  assert(!starts.some(p=>travel[floor(p.x)+floor(p.y)*N]));
  for(const [x,y,dx,dy] of layouts[id].ramps){
   for(const action of ['coast','run','sprint']){
    spawn(me,{x:x+.5-dx,y:y+.5-dy});me.angle=atan2(dy,dx);
    const startZ=me.z;
    for(let i=0;i<45&&!me.air;i++)advance(me,1,action==='sprint');
    assert(me.boost&&me.air);
    assert(!me.airJumped);
    for(let i=0;i<120&&me.air;i++)advance(me,action==='coast'?0:1,action==='sprint');
    assert(!me.air&&!me.boost);
    if(layouts[id].theme===4){
     assert.equal(me.z,2.16);assert(me.y>=17&&me.y<=20)
    }else if(layouts[id].theme===3){
     assert(me.x>=14&&me.x<=23&&me.z===.54,'Mint ramps must land inside the court');
     assert(dx>0?me.z>startZ:me.z<startZ)
    }else assert(me.z>startZ,'ramp missed its raised landing on '+layouts[id].name);
   }
  }
  for(const [x,y,dx,dy] of layouts[id].portals){
   const gate=travel[x+y*N],{exit}=gate;
   const other=travel[floor(exit.x)+floor(exit.y)*N];
   assert(dx===-other.dx&&dy===-other.dy);
   assert(wall(x+dx,y+dy)&&free(gate.x,gate.y)&&free(exit.x,exit.y));
   assert.equal(ground(gate.x+dx,gate.y+dy),ground(gate.x,gate.y));
   assert(surfaceZ(x+dx,y+dy)>=ground(gate.x,gate.y)+1.44);
   // Cross the approach tile sideways, including the space in front of the portal.
   const side=[1,-1].find(k=>free(gate.x+k*dy,gate.y+k*dx));
   spawn(me,{x:gate.x+dy*side,y:gate.y+dx*side});me.angle=atan2(-dx*side,-dy*side);
   for(let i=0;i<23;i++)advance(me,1);
   assert(dist(me,gate)<.3);
   spawn(me,{x:gate.x-dx,y:gate.y-dy});const heading=me.angle=atan2(dy,dx);
   let approached=false;
   for(let i=0;i<45&&dist(me,exit)>1;i++){
    advance(me,1);
    if(dist(me,gate)<.12)approached=true
   }
   assert(approached);assert.equal(me.angle,heading);assert(me.vx*dx+me.vy*dy>4);
   assert(dist(me,exit)<.05);assert.equal(me.z,ground(exit.x,exit.y));
   assert.equal(me.hp,100);assert.equal(me.kills,0);
   for(let i=0;i<180;i++)advance(me,0);
   assert(dist(me,exit)<.5,'portal bounced the player back');
  }
  for(const slope of [-.52,-maxSlope]){
   spawn(me,starts[0]);me.gun=2;me.ammo[2]=3;me.cool=0;look=slope;
   const z=me.z;shoot(me,me.angle);
   let peak=z;
   for(let i=0;i<155;i++){tick(dt);peak=max(peak,me.z);assert(me.z<=5)}
   assert(peak>z+2);assert(me.hp<100&&me.hp>0);
   assert.equal(me.ammo[2],2);assert(!me.air&&!me.boost);
  }
 }
 console.log('Twelve ramps, two-way portals and Nova self-blast jumps passed on every map')
`);

require('./simulation.cjs')(`
 const dt=1/90;
 for(let id=0;id<layouts.length;id++){
  startMatch(id);players=[me];
  const fields=travel.filter(tile=>tile?.tier);
  assert.deepEqual(fields.map(t=>t.tier).sort(),[1,1,1,2,2,3]);
  const peaks=[];
  for(const field of fields){
   assert(free(field.x,field.y));
   assert(!steps[indexAt(field.x,field.y)]);
   // A lift can border a drop from the bridge. Approach on its own level.
   const dx=[-1,1].find(i=>free(field.x+i,field.y)&&ground(field.x+i,field.y)===ground(field.x,field.y));
   const dy=dx?0:[-1,1].find(i=>free(field.x,field.y+i));
   spawn(me,{x:field.x+(dx||0),y:field.y+dy});
   // Strafe or backpedal into a lift. Camera yaw must not set the launch.
   const heading=atan2(-dy,-(dx||0)),strafe=field.tier!==2;
   me.angle=heading-(strafe?Math.PI/2:Math.PI);
   for(let i=0;i<45&&!me.air;i++){drive(me,dt,strafe?0:-1,strafe?1:0,false);gravity(me,dt)}
   assert.equal(me.lift,field.tier);
   assert(abs(wrap(atan2(me.vy,me.vx)-heading))<.001);
   const from={x:me.x,y:me.y};
   me.angle+=Math.PI/3;
   let peak=0;
   for(let i=0;i<400;i++){
    drive(me,dt,0,0,false);gravity(me,dt);
    if(i===6)assert((me.x-from.x)*cos(heading)+(me.y-from.y)*sin(heading)>.38);
    peak=max(peak,me.z-ground(field.x,field.y))
   }
   assert(!me.air&&!me.lift);assert.equal(me.z,standingZ(me.x,me.y));
   peaks[field.tier]=peak
  }
  assert(peaks[1]>2&&peaks[2]>peaks[1]);
  assert(abs(peaks[3]-9.34)<.05);
  const sky=fields.find(tile=>tile.tier===3);
  const center=floor(sky.x)+floor(sky.y)*N;
  const entries=[[-1,0],[1,0],[0,-1],[0,1]].filter(([dx,dy])=>
    free(sky.x-dx,sky.y-dy)&&canWalk(center-dx-dy*N,center));
  let count=0;
  for(let y=1.5;y<N-1;y++)for(let x=1.5;x<N-1;x++){
   if(wall(x,y))continue;
   // Sprint onto the pad from the best walkable approach for this target.
   const score=([dx,dy])=>dx*(x-sky.x)+dy*(y-sky.y);
   const [dx,dy]=entries.sort((a,b)=>score(b)-score(a))[0];
   spawn(me,{x:sky.x-dx,y:sky.y-dy});
   me.angle=atan2(dy,dx);
   for(let i=0;i<32&&!me.air;i++){drive(me,dt,1,0,true);gravity(me,dt)}
   assert.equal(me.lift,3);
   for(let i=0;i<280&&me.air;i++){
    // Countersteer to bleed off momentum as the landing tile approaches.
    const ax=(x-me.x)*6-me.vx,ay=(y-me.y)*6-me.vy;
    me.angle=atan2(ay,ax);
    drive(me,dt,+(hypot(ax,ay)>.28),0,true);
    gravity(me,dt)
   }
   assert(!me.air&&free(me.x,me.y)&&me.z===surfaceZ(me.x,me.y));
   assert.equal(floor(me.x),floor(x));assert.equal(floor(me.y),floor(y));count++
  }
  console.log(layouts[id].name,count,'open landing tiles reached by steering')
 }
`);

// Expand from open tiles by physically jumping to each neighboring roof.
// Include the perimeter and columns surrounded on every side by other walls.
require('./simulation.cjs')(`
 const dt=1/90;
 for(let id=0;id<layouts.length;id++){
  startMatch(id);players=[me];
  const reached=new Set(),queue=[];
  for(let y=.5;y<N;y++)for(let x=.5;x<N;x++)if(free(x,y)){
   reached.add(x+y*N);queue.push({x,y})
  }
  const open=queue.length;
  for(const from of queue)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const x=from.x+dx,y=from.y+dy;
   if(x<0||y<0||x>=N||y>=N||reached.has(x+y*N))continue;
   Object.assign(me,from,{z:surfaceZ(from.x,from.y),vx:0,vy:0,vz:0,angle:atan2(dy,dx)});
   jump(me);
   for(let i=0;i<155&&me.air;i++){
    if(i===33&&surfaceZ(x,y)>me.z)assert(jump(me));
    drive(me,dt,+(dist(me,{x,y})>.33),0,false);gravity(me,dt)
   }
   assert(!me.air&&dist(me,{x,y})<.45,layouts[id].name+' missed roof '+x+','+y);
   assert.equal(me.z,surfaceZ(x,y));
   assert(!blocksShot(me.x,me.y,me.z+.54));
   reached.add(x+y*N);queue.push({x,y})
  }
  assert.equal(reached.size,N*N);
  console.log(layouts[id].name,reached.size-open,'roof tiles reached with at most two jumps')
 }
`);

require('./simulation.cjs')(`
 const dt=1/90;
 startMatch();players=[me];
 const start={x:2.5,y:1.5};
 spawn(me,start);me.angle=0;
 keys={ShiftLeft:true};
 requestDash();assert(!me.dash);
 requestJump();tick(dt);assert(!me.dash,'sprinting into a jump must not spend the dash');
 const rise=me.vz;
 requestDash();assert.equal(me.vz,rise);
 assert(me.dash.t>0);
 for(let i=0;i<16;i++)tick(dt);
 assert(abs(me.x-start.x-3.2)<.001);assert.equal(me.dash.t,0);
 requestJump();assert(me.airJumped);requestDash();assert.equal(me.dash.t,0);
 for(let i=0;i<120;i++)tick(dt);
 assert(!me.air&&!me.dash);
 requestJump();requestJump();requestDash();assert(me.dash.t>0);
 spawn(me,start);assert(!me.dash);
 // A diagonal dash covers the same ground as a straight dash and stays
 // on its original bearing if the player turns during the burst.
 me.angle=Math.PI/4;keys={KeyD:true,KeyW:true};
 requestJump();requestDash();keys={};me.angle=0;
 for(let i=0;i<16;i++)tick(dt);
 assert(abs(me.y-start.y-3.2)<.001&&abs(me.x-start.x)<.001);
 spawn(me,{x:7.5,y:1.5});me.angle=0;jump(me);
 assert(airDash(me,1,0,0));drive(me,dt,0,0,false);drive(me,dt,0,0,false);
 assert(me.x<7.77&&free(me.x,me.y),'dash through wall');
 me.dead=1;me.dash=null;assert(!airDash(me,1,0,0));
 console.log('Air dash distance, direction, sprint, double jump, landing and wall collision passed')
`);

require('./simulation.cjs')(`
 startMatch(5);
 assert.equal(nextMap(4),5);assert.equal(nextMap(),0);
 for(const [index,slot,height] of [[1,3,1.08],[5,5,3.24]]){
  const item=caches[index],{x,y}=item;
  assert.equal(item.gun,slots[slot]);
  assert.equal(ground(x,y),height);
  const low={x,y,z:1.08},high={x,y,z:3.24};
  assert(!sight(low,high));
  assert.equal(inReach(low,item),slot===3);
  assert.equal(inReach(high,item),slot===5);
  for(const p of [low,high]){
   assert(route(me,p).length);
   assert(route(p,me).length)
  }
 }
 console.log('West Passage and High Gallery have distinct pickup and combat surfaces')
`);
