require('./simulation.cjs')(`
 startMatch();
 const monster=players[1];
 for(const online of [false,true]){
  if(online){room={ready:true};arena.roster('host',[['other',{suit:1}]])}
  const pilot=online?players.find(p=>p.peer==='other'):me;
  players=[pilot,monster];
  spawn(pilot,{x:4.5,y:2.5});spawn(monster,{x:4.8,y:2.5});
  drive(pilot,.01,0,0,false);
  assert.equal(pilot.x,4.5,'Contact must not move an idle player');
  move(pilot,.1,0);
  assert.equal(pilot.x,4.6,'Contact must not fight player input');
  move(monster,0,0);
  assert(monster.x>4.8,'Monsters still make room for players')
 }
 console.log('Close contact preserves solo and online player movement')
`);

// Both ends of these moves are open. A point-only test misses the wall.
require('./simulation.cjs')(`
 for(let id=0;id<layouts.length;id++){
  startMatch(id);
  const enemy=players[1];players=[enemy];
  let corners=0,walls=0;
  for(let i=2;i<N-2;i++)for(let j=2;j<N-2;j++){
   if(!wall(i,j)||wall(i-1,j))continue;
   const top=surfaceZ(i+.5,j+.5);
   if(!wall(i+1,j)&&ground(i-.5,j+.5)===ground(i+1.5,j+.5)){
    const start={x:i-.5,y:j+.5,z:ground(i-.5,j+.5)};
    Object.assign(enemy,start,{peer:'',air:false});
    move(enemy,2,0);
    assert(enemy.x<i-playerRadius&&free(enemy.x,enemy.y));
    assert(!wallPath(start,i+1.5,start.y,top-.01));
    assert(wallPath(start,i+1.5,start.y,top+.01));
    walls++
   }
   if(wall(i-1,j-1)||wall(i,j-1))continue;
   const x=i-playerRadius,y=j-playerRadius,z=ground(x,y);
   if(z!==ground(i+.5,j-.5)||z!==ground(i-.5,j+.5)||top<=z+.181)continue;
   const start={x:x+.13,y:y-.07,z},end={x:x-.07,y:y+.13,z};
   assert(free(start.x,start.y)&&free(end.x,end.y)&&!free(x+.03,y+.03));
   assert(!wallPath(start,end.x,end.y)&&!wallPath(end,start.x,start.y));
   assert(wallPath({x:x+.07,y:y-.13},x-.13,y+.07),'A near miss should stay clear');
   for(const peer of ['','pilot:0:1']){
    Object.assign(enemy,start,{peer,air:false});
    move(enemy,-.2,.2);
    assert(wallPath(start,enemy.x,enemy.y),'Diagonal corner cut on '+layouts[id].name);
    assert(enemy.x<start.x,'Keep sliding on the open axis')
   }
   if(id===1){
    Object.assign(enemy,start,{peer:'',id:ravagerId,angle:3*Math.PI/4,strike:{kind:'tusk',age:.1}});
    advanceStrike(enemy,Math.SQRT2*.2/8);
    assert(!enemy.strike&&enemy.stagger>clock&&dist(start,enemy)===0)
   }
   corners++
  }
  assert(corners&&walls,layouts[id].name)
 }
 console.log('Monsters, AI pilots and rams respect swept wall corners and roof clearance on every map')
`);

require('./simulation.cjs')(`
 startMatch();
 const [pilot,ravager,bastion,veil]=players;
 for(const [p,id] of [[ravager,ravagerId],[bastion,bastionId],[veil,veilId]]){
  p.id=id;spawn(p,starts[p.slot])
 }
 assert.equal(pilot.armor,25);
 assert.equal(ravager.armor,10);
 assert.equal(bastion.armor,65);
 assert.equal(veil.armor,15);
 const x=10.5+inset,y=15.5+inset;
 function face(p,d){
  players=[pilot,p];clock=4;
  spawn(pilot,{x,y:y-d});spawn(p,{x,y});
  Object.assign(pilot,{immune:0});
  Object.assign(p,{think:1,react:0,cool:0,immune:0,target:pilot});
  assert(sight(p,pilot))
 }
 face(ravager,3);
 bot(ravager,.05);
 assert(ravager.windup>0);assert.equal(ravager.rush,0);assert.equal(ravager.y,y);
 for(let i=0;i<6;i++)bot(ravager,.05);
 assert(ravager.rush>2);assert(ravager.y<y-.2);
 ravager.rush=1;
 const before=ravager.y;
 bot(ravager,.05);assert(before-ravager.y<.14);
 face(bastion,5);
 bot(bastion,.01);assert.equal(zones.length,1);
 assert(bastion.air&&bastion.z>ground(bastion.x,bastion.y));
 assert.equal(zones[0].kind,'thurible');assert.equal(zones[0].y,pilot.y);
 const beforeBomb=bastion.y;bot(bastion,.01);
 assert(bastion.y<beforeBomb&&zones.length===1);
 assert.equal(bastion.ammo[1],47);assert(bastion.cool>1.5);
 assert.equal(bastion.target,pilot);
 face(veil,3);bot(veil,.05);assert(veil.aimLock);
 clock=veil.intent.at;bot(veil,.01);bot(veil,.05);
 assert(veil.y>y);assert.equal(veil.strafe,-1);assert(veil.cool>.25);
 for(const p of [ravager,bastion,veil]){
  p.armor=0;p.rush=1;p.salvo=2;
  spawn(p,starts[1]);assert.equal(p.rush,0);assert.equal(p.salvo,0);
  assert.equal(p.armor,botRoles[p.id].armor)
 }
 startMatch();room={};
 arena.roster('one',[]);
 // Make this packet cover every legacy skin, including a real skeleton.
 for(const [i,p] of players.filter(q=>!q.peer).entries()){
  p.id=[impId,ravagerId,bastionId,veilId,skeletonId,impId,ravagerId][i];
  spawn(p,starts[p.slot])
 }
 const roster=arena.snapshot();
 assert.equal(new Set(roster.p.filter(row=>!row[1]).map(row=>row[2])).size,4);
 assert(arena.receive('one',roster));
 for(const p of players)assert.equal(p.armor,p.peer?25:botRoles[p.id].armor);
 console.log('Bot rush, flying bomb, retreat, respawn and arena roles passed')
`);

require('./simulation.cjs')(`
 for(const skill of [0,1,2])for(let map=0;map<layouts.length;map++){
  opts.skill=skill;
  startMatch(map);
  assert(players.slice(1).every(p=>p.id===impId));
  const imp=players[1];
  assert.equal(players.length,8);
  assert(free(imp.x,imp.y)&&sight(me,imp));
  assert.equal(imp.hp,28);assert.equal(imp.armor,0);assert.equal(imp.immune,0);
  selectGun(1);me.cool=0;shoot(me,atan2(imp.y-me.y,imp.x-me.x));
  assert.equal(me.kills,0);assert.equal(imp.hp,14);assert(executable(imp));
  me.cool=0;shoot(me,atan2(imp.y-me.y,imp.x-me.x));
  assert.equal(me.kills,1);assert.equal(imp.hp,0);
  spawn(imp);assert.equal(imp.immune,0);assert.equal(imp.hp,28);
  players=[me,imp];
  for(const kind of ['a','w','h','i']){
   const item=drops.find(d=>d.k===kind);
   Object.assign(imp,{x:item.x,y:item.y,z:ground(item.x,item.y)});
   tick(.01);assert.equal(item.t,0);
   assert.equal(imp.hp,28);assert.equal(imp.armor,0);assert.equal(imp.owned,2)
  }
  damage(imp,me,power[fang],false,{gun:fang});
  assert(imp.dead&&!imp.stagger);assert.equal(me.kills,2)
 }
 startMatch();room={};
 arena.roster('one',[['two',{suit:0,nickname:'IMP'}]]);
 const chosen=players.find(p=>!p.peer);chosen.id=impId;spawn(chosen,starts[chosen.slot]);
 const update=JSON.parse(JSON.stringify(arena.snapshot()));
 const row=update.p.find(r=>!r[1]&&r[6]===impTag);
 assert.equal(row[2],skeletonId);assert.equal(row[7],'');
 assert(arena.receive('two',update));
 assert.equal(me.id,0);assert.equal(me.name,'IMP');
 assert.equal(players.find(p=>p.slot===row[0]).id,impId);
 row[6]=-1;
 assert(arena.receive('two',update));
 assert.equal(players.find(p=>p.slot===row[0]).id,skeletonId);
 console.log('Two-shot swarm on every map and skill, pickup limits, respawn and legacy skins passed')
`);

require('./simulation.cjs')(`
 startMatch();
 const imp=players[4];imp.id=impId;spawn(imp,{x:me.x+.95,y:me.y-3});players=[me,imp];
 me.immune=0;clock=4;imp.cool=0;
 const ammo=imp.ammo[1],initial=dist(imp,me);
 bot(imp,.05);
 assert.equal(imp.target,me);assert(dist(imp,me)<initial);
 assert(imp.burst<0);assert.equal(me.hp,100);
 shoot(imp,imp.angle);assert.equal(imp.ammo[1],ammo);
 for(let i=0;i<80&&me.hp===100;i++)tick(.02);
 assert(me.hp<100&&dist(imp,me)<=.83);assert.equal(imp.ammo[1],ammo);
 const hp=me.hp;
 Object.assign(me,{z:imp.z+1});imp.cool=0;
 bot(imp,.02);assert.equal(me.hp,hp);
 spawn(me,starts[4]);assert(!sight(imp,me));
 const before={x:imp.x,y:imp.y};
 for(let i=0;i<8;i++)bot(imp,.03);
 assert(!imp.target&&!imp.path.length&&dist(before,imp)>.05);
 assert.equal(imp.ammo[1],ammo);assert(!orbs.length);
 console.log('Imp wanders without sight and can only hit at claw range')
`);

require('./simulation.cjs')(`
 for(let id=0;id<layouts.length;id++){
  startMatch(id);
  const hunter=players[2],decoy=players[1];
  hunter.id=bastionId;decoy.id=ravagerId;players=[me,hunter,decoy];clock=4;
  spawn(me,starts[4]);spawn(hunter,starts[5]);
  spawn(decoy,starts[5]);hunter.cool=100;
  let crossed=false;
  for(let i=0;i<260;i++){
   bot(hunter,.05);assert.equal(hunter.target,me);
   assert(aloft(hunter)||free(hunter.x,hunter.y));
   if(!free(hunter.x,hunter.y))crossed=true;
   if(dist(hunter,me)<3&&hunter.z<2.1&&sight(hunter,me))break
  }
  assert(crossed&&dist(hunter,me)<3&&sight(hunter,me),layouts[id].name);
  // Retain the same target after an instant relocation and a Sky Lift.
  Object.assign(me,starts[1],{z:11,lift:3,air:true});
  for(let i=0;i<250;i++)bot(hunter,.05);
  assert(aloft(hunter)&&hunter.z>10&&dist(hunter,me)<3);
  assert(sight(hunter,me));hunter.ammo[1]=0;hunter.cool=0;
  me.immune=0;hunter.react=0;bot(hunter,.01);
  if(id===2){
   assert.equal(hunter.strike.kind,'bellows');
   assert.equal(hunter.ammo[1],capacities[1]);
   for(let i=0;i<13;i++)bot(hunter,.05)
  }
  if(hunter.aimLock){clock=hunter.intent.at;bot(hunter,.01)}
  assert.equal(hunter.ammo[1],capacities[1]-1);
  me.peer='pilot';const state=JSON.parse(JSON.stringify(arena.snapshot()));
  const row=state.p.find(r=>r[0]===hunter.slot);
  assert(Array.isArray(row[5])&&row[5][2]>10&&row[3][2]===5);
  assert(free(row[3][0],row[3][1],.2));
 }
 console.log('Bastion retains its quarry across walls, elevation changes and airborne snapshots')
`);

// A clear straight line can still end on the wrong side of a ledge.
// Test the actual flight controller against every playable tile center.
for(let id=0;id<require('../src/arenas.json').length;id++)require('./simulation.cjs')(`
 startMatch(${id});
 const hunter=players[2];hunter.id=bastionId;players=[me,hunter];
 let checked=0;
 for(let x=.5;x<N;x++)for(let y=.5;y<N;y++){
  const roof=wall(x,y);
  spawn(me,{x,y});me.z=surfaceZ(x,y);spawn(hunter,starts[0]);
  for(let i=0;i<200;i++){
   bot(hunter,.05);
   assert(aloft(hunter)||free(hunter.x,hunter.y)||roof&&hunter.z>=standingZ(hunter.x,hunter.y));
   if(dist(me,hunter)<3&&abs(me.z-hunter.z)<1.2&&sight(hunter,me))break;
   assert(i<199,layouts[mapId].name+' stranded above '+x+','+y)
  }
  checked++
 }
 console.log(layouts[mapId].name,'Bastion closed on all',checked,'floor and roof tiles')
`);

require('./simulation.cjs')(`
 startMatch();
 const [pilot,king,heavy]=players;
 players=[pilot];pilot.id=skeletonId;clock=60;
 const counts=byDifficulty.map(()=>0);
 for(let i=0;i<100;i++)counts[byDifficulty.indexOf(rollBot(null,(i+.5)/100))]++;
 assert.deepEqual(counts,[45,28,16,8,3]);
 assert.equal(fighterLabel(pilot),'YOU');
 king.id=skeletonId;heavy.id=bastionId;
 players.push(king,heavy);
 for(const p of players)spawn(p,starts[p.slot]);
 assert.equal(fighterLabel(king),'5 HIGH JUDGE');
 for(let i=0;i<100;i++)assert(![skeletonId,bastionId].includes(rollBot(null,(i+.5)/100)));
 assert.equal(rollBot(king,.999),skeletonId);
 king.immune=pilot.immune=0;
 pilot.armor=140;damage(king,pilot,100);damage(pilot,pilot,100);
 assert.equal(king.hp,60);assert.equal(king.armor,80);
 assert.equal(pilot.armor,98);assert.equal(pilot.hp,42);
 spawn(king,starts[1]);king.immune=0;
 for(let i=0;i<16;i++)damage(king,pilot,power[1]);
 assert(king.hp>0);damage(king,pilot,power[1]);assert(king.dead);
 // A seat keeps its score but rolls for each life. Check simultaneous
 // deaths, human suit 0 and both online and offline rounds.
 for(const online of [false,true]){
  startMatch();if(online){room={};arena.roster('pilot',[])}
  const skin=me.id,seen=new Set();
  for(let n=0;n<200;n++){
   if(online&&n%20===0)resetArena();
   clock=60;secondsLeft=roundSeconds-60;
   for(const p of players)if(p!==me){p.dead=.01;p.kills=3;p.deaths=4}
   tick(.02);assert.equal(me.id,skin);
   const live=players.filter(p=>p!==me);
   for(const p of live){
    seen.add(p.id);assert.equal(p.kills,3);assert.equal(p.deaths,4);
    assert.equal(p.armor,botRoles[p.id].armor);assert.equal(p.hp,p.id===impId?28:100)
   }
   for(const id of [bastionId,skeletonId])assert(live.filter(p=>p.id===id).length<=1)
  }
  assert.equal(seen.size,5)
 }
 console.log('Weighted lives, elite limits, skeleton armor and seat continuity passed')
`);

require('./simulation.cjs')(`
 startMatch();
 const [pilot,king,rival]=players;
 players=[pilot,king,rival];clock=4;
 const x=10.5+inset,y=15.5+inset;
 king.id=skeletonId;rival.peer='other';
 spawn(king,{x,y});spawn(pilot,{x,y:y-3});spawn(rival,{x,y:y-4});
 for(const p of players)p.immune=0;
 rival.hp=13;rival.burst=.09;
 bot(king,.01);
 assert.equal(king.target,rival);assert(king.dodge>0);assert(king.y<y);
 assert.equal(king.strafe,-1);
 king.react=0;king.cool=0;
 const ammo=king.ammo[1];
 for(let i=1;i<=4;i++){
  if(i===1){king.cool=0;fireAtTarget(king,pilot,3,-Math.PI/2)}
  clock=king.intent.at;king.cool=0;bot(king,.01);
  assert.equal(king.salvo,i%4);
  assert(i===4?king.cool>.4:king.cool<.2)
 }
 assert.equal(king.ammo[1],ammo-4);
 king.cool=0;king.ammo[2]=1;pilot.vx=4;
 fireAtTarget(king,pilot,3,-Math.PI/2);
 clock=king.intent.at;bot(king,.01);
 assert.equal(orbs.length,5);assert(orbs.slice(0,4).every(o=>o.gun===1));
 assert(orbs[4].gun===2&&orbs[4].vx>0&&orbs[4].vy<0);
 console.log('Skeleton prioritizes wounded players, dodges, fires bursts and leads rockets')
`);

require('./simulation.cjs')(`
 for(const online of [false,true]){
  room=null;startMatch();
  if(online){room={};arena.roster('me',[]);resetArena()}
  for(const [elapsed,count] of [[0,1],[7.99,1],[8,2],[19.99,2],[20,3],[39.99,3],[40,4],[59.99,4],[60,5]]){
   clock=online?2:elapsed;secondsLeft=roundSeconds-floor(elapsed);
   const bots=players.filter(p=>!human(p));
   for(const p of bots)p.dead=.001;
   const picks=new Set();
   for(let i=0;i<100;i++)picks.add(rollBot(null,(i+.5)/100));
   assert.deepEqual([...picks],byDifficulty.slice(0,count));
   tick(.002);assert(bots.every(p=>picks.has(p.id)))
  }
  if(online){
   resetArena();
   assert(players.filter(p=>!human(p)).every(p=>p.id===impId));
   arena.roster('me',Array.from({length:7},(_,i)=>['peer'+i,{suit:1}]));
   arena.roster('me',[]);
   assert(players.filter(p=>!human(p)).every(p=>p.id===impId))
  }
 }
 console.log('Solo and server clocks unlock one tier at a time and reset on map change')
`);

require('./simulation.cjs')(`
 startMatch();clock=12;
 const beast=players[1];players=[me,beast];beast.id=me.id=ravagerId;
 const x=10.5+inset,y=15.5+inset;
 spawn(me,{x,y:y-3});spawn(beast,{x,y});
 assert(!melee(me)&&melee(beast));
 me.immune=beast.immune=me.cool=beast.cool=0;
 shoot(beast,-Math.PI/2);assert.equal(beast.ammo[1],48);
 selectGun(1);me.cool=0;shoot(me,Math.PI/2);assert.equal(me.ammo[1],47);
 for(let i=0;i<150&&me.hp===100;i++)tick(.02);
 assert(me.hp<100&&dist(me,beast)<=1.1);assert.equal(beast.ammo[1],48);
 assert(beast.burst>0);const hp=me.hp;
 swipe(beast,me);assert.equal(me.hp,hp);
 beast.cool=0;me.z=beast.z+1;swipe(beast,me);assert.equal(me.hp,hp);
 me.z=beast.z;me.immune=1;swipe(beast,me);assert.equal(me.hp,hp);
 for(const d of [caches[0],drops.find(d=>d.k==='i')]){
  spawn(beast,{x:d.x,y:d.y});beast.ammo[1]=1;tick(.01);
  assert.equal(d.t,0);assert.equal(beast.owned,2);assert.equal(beast.ammo[1],1)
 }
 console.log('Penitent closes for a haymaker, respects cooldown and elevation, and leaves guns for shooters')
`);

require('./simulation.cjs')(`
 for(let map=0;map<layouts.length;map++){
  startMatch(map);
  // Keep the entire encounter on a flat lane outside the new stairwells.
  const x=map<3?[18.5,11.5,19.5][map]:4.5,y=map<3?26.5:1.5;
  const [pilot,a,b]=players;
  players=[a,b,pilot];
  for(const first of byDifficulty)for(const second of byDifficulty){
   a.id=first;b.id=second;
   spawn(a,{x,y});spawn(b,{x:x-1,y});spawn(pilot,{x:x+4,y});
   pilot.dead=1;a.immune=b.immune=0;b.hp=1;b.armor=0;
   const pair=[botRoles[first].tier,botRoles[second].tier].sort().join('');
   const enemies=['12','25','34'].includes(pair);
   bot(a,.01);
   assert.equal(a.target??null,enemies?b:null,pair);
   pilot.dead=pilot.immune=0;
   if(!enemies)a.think=0;
   bot(a,.01);
   assert.equal(a.target,pilot,pair);
   damage(b,a,300);assert(!b.stagger);
   assert.equal(b.hp,enemies?0:1,pair)
  }
 }
 console.log('Every species pairing respects mutual feuds and switches to visible players on all maps')
`);

require('./simulation.cjs')(`
 startMatch();room={};arena.roster('host',[['peer',{suit:1}]]);
 const peer=players.find(q=>q.peer==='peer'),[imp,rival]=players.filter(q=>!human(q));
 players=[me,imp,rival,peer];
 const x=3.5,y=1.5;
 rival.id=ravagerId;
 spawn(imp,{x,y});spawn(rival,{x:x-1,y});rival.immune=0;
 spawn(me,starts[0]);me.immune=0;assert(!sight(imp,me));
 spawn(peer,{x:x+3,y});
 bot(imp,.01);assert.equal(imp.target,rival);
 peer.immune=0;bot(imp,.01);assert.equal(imp.target,peer);
 spawn(peer,starts[0]);imp.think=0;bot(imp,.01);assert.equal(imp.target,rival);
 console.log('Opening swarm respects cover and spawn shields and prioritizes a visible remote player')
`);

require('./simulation.cjs')(`
 startMatch();clock=4;
 const [pilot,shooter,ally,neutral,rival]=players;
 players=[pilot,shooter,ally,neutral,rival];
 const line=x=>({x,y:1.5});
 for(const id of [veilId,bastionId,skeletonId]){
  shooter.id=ally.id=id;neutral.id=id===skeletonId?bastionId:impId;rival.id=ravagerId;
  spawn(shooter,line(2));spawn(ally,line(3));spawn(neutral,line(4));
  spawn(pilot,line(5));spawn(rival,line(6));
  for(const p of players){p.immune=0;p.stagger=clock+1}
  const armor=ally.armor,health=neutral.hp+neutral.armor;
  shooter.cool=0;shooter.target=pilot;
  if(id===skeletonId){shooter.gun=2;shooter.ammo[2]=1}
  shoot(shooter,0);
  if(id===skeletonId){
   // The old rocket must still hurt chargers and spare gunships.
   shooter.deaths++;shooter.id=veilId;spawn(shooter,line(2));shooter.stagger=clock+1
  }
  for(let i=0;i<60&&orbs.length;i++)tick(.01);
  assert(pilot.hp<100);assert.equal(ally.hp,100);assert.equal(ally.armor,armor);
  assert.equal(neutral.hp+neutral.armor,health);
  assert.equal(rival.hp<100,id===skeletonId)
 }
 console.log('Allies and neutrals are safe from instant shots, bolts and delayed rocket splash')
`);

require('./simulation.cjs')(`
 startMatch();const imp=players[1];players=[me,imp];room={};clock=2;
 function mix(elapsed){
  secondsLeft=roundSeconds-elapsed;
  const counts=byDifficulty.map(()=>0);
  for(let i=0;i<200;i++)counts[byDifficulty.indexOf(rollBot(null,(i+.5)/200))]++;
  return counts
 }
 assert.deepEqual(mix(60),[90,56,32,16,6]);
 assert.deepEqual(mix(85),[75,54,39,22,10]);
 assert.deepEqual(mix(110),[60,52,46,28,14]);
 assert.deepEqual(mix(119),mix(110));
 const health={k:'h'},armor={k:'a'},pulse={k:'i',gun:1},nova={k:'i',gun:2};
 const times=()=>[health,armor,pulse,nova].map(supplyDelay);
 secondsLeft=120;
 assert.deepEqual(times(),[8,11,5,11]);
 damage(imp,me,14);damage(imp,me,300);assert.equal(imp.dead,1.25);
 spawn(imp,starts[1]);secondsLeft=0;
 assert.deepEqual(times(),[5,9,3,9]);
 damage(imp,me,14);damage(imp,me,300);assert.equal(imp.dead,.75);
 me.immune=0;damage(me,me,300);assert.equal(me.dead,1.65);
 arena.roster('me',Array.from({length:31},(_,i)=>['peer'+i,{suit:1}]));
 assert.equal(supplyDelay(health),5*.65);assert.equal(supplyDelay(pulse),3*.65);
 resetArena();assert.equal(pressure(),0);
 room=null;startMatch();me.kills=18;
 assert.equal(pressure(),.9);assert.equal(rollBot(null,.999),impId);
 console.log('Final-minute mix, respawn pacing, crowded room supply floor and solo gates passed')
`);

require('./simulation.cjs')(`
 for(const online of [false,true]){
  room=null;startMatch();if(online)room={};
  const b=players[1];players=[me,b];b.id=bastionId;clock=5;
  spawn(me,{x:3.5,y:1.5});me.immune=0;
  spawn(b,{x:me.x,y:me.y});b.z=6.7;b.target=me;b.cool=b.react=0;
  for(let i=0;i<130;i++){
   bot(b,.01);
   if(dist(b,me)<2.4||b.z-me.z>dist(b,me)*.32)assert.equal(b.ammo[1],48);
  }
  assert(dist(b,me)>=2.4);assert.equal(me.hp,100);
  for(let i=0;i<90;i++)bot(b,.01);
  assert(b.ammo[1]<48,'Bastion resumes fire from a visible angle');
  b.cool=b.react=0;b.x=me.x;b.y=me.y;b.z=me.z+.42;
  const shots=b.ammo[1];bot(b,.01);
  assert.equal(b.ammo[1],shots);assert(b.react>0);
 }
 console.log('Bastion backs out of overhead positions before firing')
`);

require('./simulation.cjs')(`
 for(const id of [skeletonId,veilId]){
  for(const dodge of [false,true]){
   startMatch();clock=5;room={ready:true};arena.roster('pilot',[]);
   const enemy=players[1];players=[me,enemy];enemy.id=id;
   spawn(enemy,{x:20.5,y:2.5});spawn(me,{x:25.5,y:2.5});
   Object.assign(enemy,{react:0,cool:0,target:me});me.immune=0;
   assert(!takeSupply(enemy,{k:'w',gun:3}));
   // Test range and dodging without random aim error from earlier loot rolls.
   const random=Math.random;Math.random=()=>.5;
   if(id===veilId){
    fireAtTarget(enemy,me,5,0);
    assert.equal(enemy.ammo[1],48);assert.equal(me.hp,100);
    me.x-=2;fireAtTarget(enemy,me,3,0);clock=enemy.intent.at;bot(enemy,.01);Math.random=random;
    assert.equal(me.hp,100);assert(orbs[0].wave)
   }else{
    fireAtTarget(enemy,me,5,0);clock=enemy.intent.at;bot(enemy,.01);Math.random=random
   }
   assert.equal(me.hp,100);assert.equal(orbs.length,1);
   const packet=JSON.parse(JSON.stringify(arena.snapshot()));
   const shot=orbs[0];enemy.cool=10;
   // Wait a quarter of a second, then strafe out of the original path.
   me.angle=0;
   for(let i=0;i<90;i++){
    if(i===23&&dodge)keys.KeyD=true;
    tick(1/90)
   }
   keys={};assert.equal(me.hp===100,dodge);
   assert.equal(shot.y,2.5);assert.equal(me.armor===25,dodge);
   assert(!arena.receive('pilot',{...packet,bolts:[1]}));
   assert(!arena.receive('pilot',{...packet,waves:[1]}));
   assert(arena.receive('pilot',packet));assert.equal(orbs[0].gun,1);
   assert.equal(orbs[0].wave,id===veilId)
  }
 }
 // A missed bolt disappears at the wall without any splash damage.
 room=null;startMatch();clock=5;
 const shooter=players[1];players=[me,shooter];shooter.id=bastionId;
 spawn(shooter,{x:6.5,y:1.5});spawn(me,{x:7.6,y:2.5});
 me.immune=shooter.cool=0;shoot(shooter,0);shooter.cool=10;
 assert.equal(orbs.length,1);
 for(let i=0;i<30;i++)tick(1/90);
 assert(!orbs.length);assert.equal(me.hp,100);assert.equal(me.armor,25);
 console.log('Dodgeable Cantor waves and Judge firebolts passed')
`);

require('./simulation.cjs')(`
 function setup(map,online){
  room=null;startMatch(map);
  if(online){room={ready:true};arena.roster('pilot',[])}
  clock=5;
  const p=players[1],x=map===1?8.5:20.5,y=2.5;
  players=[me,p];p.id=veilId;
  spawn(p,{x,y});spawn(me,{x:x+3,y});
  Object.assign(p,{react:0,cool:0,immune:0,target:me,think:2});
  me.immune=0;
  assert(sight(p,me));
  return p
 }
 for(const online of [false,true])for(const dodge of [false,true]){
  const p=setup(1,online);
  bot(p,.01);assert(p.laser);assert.equal(p.ammo[1],48);
  const snap=online&&arena.snapshot();
  const x=p.x,y=p.y;
  clock+=.6;bot(p,.01);
  assert.equal(me.hp,100);assert(p.threat>0);
  if(dodge)me.y++;
  clock+=.11;bot(p,.01);
  assert.equal(p.x,x);assert.equal(p.y,y);assert.equal(p.ammo[1],47);
  assert.equal(me.hp===100,dodge);assert.equal(p.laser.range,dodge?4:3);
  const hp=me.hp;
  clock+=.2;bot(p,.01);assert(!p.laser);assert.equal(me.hp,hp);
  if(online){
   assert(!arena.receive('pilot',{...snap,lasers:[[p.slot,1,1,0,4,.7]]}));
   assert(!arena.receive('pilot',{...snap,lasers:[[me.slot,1,0,0,4,.7]]}));
   assert(arena.receive('pilot',snap));
   assert.equal(players[1].laser.at,5.7);
   assert(arena.receive('pilot',{...snap,lasers:undefined}));assert(!players[1].laser)
  }
 }
 const mirror=setup(1,false);
 bot(mirror,.01);damage(mirror,me,14);
 assert(!mirror.laser);clock+=.8;bot(mirror,.01);
 assert.equal(me.hp,100);assert.equal(mirror.ammo[1],48);
 for(const map of [0,1]){
  const p=setup(map,false),x=map?11.5:17.5,y=3.5;
  Object.assign(p,{x,y});Object.assign(me,{x:x+1,y});
  assert(sight(p,me));bot(p,.01);
  if(map)assert(p.laser.range>1&&p.laser.range<1.51);
  else{clock=p.intent.at;bot(p,.01);assert(orbs[0].wave)}
  me.x=x+3;assert(!sight(p,me));
  for(let i=0;i<80;i++)tick(.01);
  assert(!orbs.length);assert.equal(me.hp+me.armor,125)
 }
 const cantor=setup(0,false);
 cantor.fired=true;bot(cantor,.01);assert(!orbs.length);
 clock+=.71;bot(cantor,.01);
 const wave=orbs[0],radius=waveRadius(wave);
 assert(wave.charged);assert(!cantor.charged);
 for(let i=0;i<35;i++)tick(.01);
 assert(waveRadius(wave)>radius);assert.equal(me.hp,100);
 me.y+=.55;
 for(let i=0;i<25;i++)tick(.01);
 assert(!orbs.length);assert.equal(me.hp+me.armor,125-round(power[1]*.78*challenge[difficulty()].damage*1.9));
 const welder=setup(2,false);
 bot(welder,.01);assert.equal(welder.torch.phase,'prime');assert.equal(me.hp,100);
 for(let i=0;i<110;i++){clock+=.01;bot(welder,.01)}
 assert.equal(welder.torch.phase,'burn');assert(me.hp<100&&!orbs.length&&!welder.laser);
 clock+=.61;bot(welder,.01);assert.equal(welder.torch.phase,'vent');
 const hp=me.hp;
 clock+=.86;bot(welder,.01);assert(!welder.torch);assert.equal(me.hp,hp);
 for(const online of [false,true])for(const dodge of ['stand','jump','retreat','cover']){
  const p=setup(2,online);
  if(dodge==='cover'){
   Object.assign(p,{x:22.5,y:4.5});Object.assign(me,{x:23.5,y:4.5});assert(sight(p,me))
  }
  bot(p,.01);
  assert.equal(p.ammo[1],48);
  const prime=online&&arena.snapshot();
  let hits=0,health=125,burn,vent;
  for(let i=0;i<270;i++){
   if(i===35&&dodge==='retreat')me.x=p.x+4.4;
   if(i===35&&dodge==='cover'){me.x=p.x+3;assert(!sight(p,me))}
   if(i===79&&dodge==='jump')assert(jump(me));
   tick(.01);
   if(i===60)assert(p.angle<0);
   if(i===110){
    burn=online&&arena.snapshot();
    assert.equal(p.torch.phase,'burn');
    assert.equal(p.ammo[1],47);
    if(dodge==='cover')assert(p.torch.range<1.51)
   }
   if(i===155)assert(p.angle>0);
   if(i===180){vent=online&&arena.snapshot();assert.equal(p.torch.phase,'vent')}
   if(me.hp+me.armor!==health){
    assert.equal(p.torch.phase,'burn');
    health=me.hp+me.armor;hits++
   }
  }
  assert(!p.torch&&!orbs.length);assert.equal(p.ammo[1],47);
  if(dodge==='stand')assert(hits>=2&&hits<=5);
  else assert.equal(hits,0,dodge);
  if(online&&dodge==='stand'){
   for(const row of [[me.slot,0,0,4],[p.slot,-1,0,0],[p.slot,.4,0,5]]){
    assert(!arena.receive('pilot',{...burn,torches:[row]}))
   }
   for(const [snap,phase] of [[prime,'prime'],[burn,'burn'],[vent,'vent']]){
    assert(arena.receive('pilot',snap));assert.equal(players[1].torch.phase,phase)
   }
   assert(arena.receive('pilot',{...burn,torches:undefined}));assert(!players[1].torch)
  }
 }
 const interrupted=setup(2,false);
 bot(interrupted,.01);damage(interrupted,me,14);
 assert(!interrupted.torch);assert(interrupted.cool>1);
 console.log('Mirror lock, dodge, interrupt and snapshots, expanding charged wave and Welder sweep passed')
`);

require('./simulation.cjs')(`
 for(const id of [0,1,2]){
  room=null;startMatch(id);
  const {edge,body}=boltPalettes[layouts[id].theme];
  function checkImpact(){
   assert.equal(particles.filter(p=>p.origin).length,1);
   assert(particles.every(p=>p.impact===layouts[id].theme&&p.life>=p.t));
   assert.deepEqual(particles.map(p=>p.c).sort(),expected)
  }
  const expected=[edge,edge,edge,edge,body,body].sort();
  const x=map[1].indexOf('.')+.5,y=1.02,z=ground(x,y)+.54;
  orbs=[{owner:players[1],gun:1,x,y,z,vx:0,vy:-7,vz:0,t:1}];
  tick(.01);
  assert.equal(orbs.length,0);
  checkImpact();

  // Two shots from one volley can occupy adjacent snapshot rows. Only the
  // disappearing bolt should spark, even when the remaining row moves up.
  startMatch(id);room={ready:true};arena.roster('self',[]);
  const packet=arena.snapshot(),slot=players[1].slot;
  const receive=(t,...lifetimes)=>arena.receive('self',{...packet,t,
   o:lifetimes.map(life=>[slot,x,y+life*7,z,0,-7,0,life]),
   bolts:lifetimes.map((_,i)=>i)});
  assert(receive(1,.08,.23));
  assert(receive(1.05,.03,.18));
  assert.equal(particles.length,0);
  assert(receive(1.1,.13));
  checkImpact();
  assert(receive(1.1,.13));
  assert(receive(2));
  checkImpact()
 }
 console.log('Solo and online impacts use the active bolt palette once per hit')
`);

require('./simulation.cjs')(`
 function checkOpening(count){
  const [pilot,...bots]=players;
  assert.equal(bots.length,count);
  assert.equal(contacts(pilot),2);
  for(const [i,p] of bots.entries()){
   assert.equal(p.id,impId);
   if(i<2){
    assert(sight(pilot,p));
    assert(abs(wrap(atan2(p.y-pilot.y,p.x-pilot.x)-pilot.angle))<Math.PI/7)
   }else assert(dist(pilot,p)>12||!sight(pilot,p));
   assert(free(p.x,p.y)&&!travel[floor(p.x)+floor(p.y)*N]);
   assert(players.every(q=>q===p||dist(p,q)>=1.5));
   if(room)assert(dist(pilot,p)>=5&&starts.every(s=>dist(s,p)>1.5))
  }
 }
 for(let m=0;m<layouts.length;m++){startMatch(m);checkOpening(7)}
 room={};me={x:N/2,y:N/2};players=[];
 arena.roster(null,[['one',{suit:0,impSeats:true}]]);
 for(let m=0;m<layouts.length;m++){
  resetArena();assert.equal(mapId,m);checkOpening(11);
  const [pilot,a,b,c]=players;
  for(const p of players.slice(1))p.dead=riftTime;
  for(const p of [a,b,c])openRift(p,impId);
  const points=[a,b,c].map(p=>p.rift.point);
  assert.equal(new Set(points).size,3);
  const angle=q=>atan2(q.y-pilot.y,q.x-pilot.x);
  for(const point of points){
   assert(starts.includes(point)&&dist(point,pilot)>=5);
  }
  assert(abs(wrap(angle(points[1])-angle(points[0])))<=Math.PI/5);
  assert(!sight(pilot,points[2])&&dist(pilot,points[2])>=9);
  assert(arena.snapshot().rifts.every(([,index])=>index>=0))
 }
 console.log('Solo and arena swarms open in pairs and stage further arrivals behind cover')
`);

require('./simulation.cjs')(`
 // Sample the join roll evenly. A separate arrival has open starts on the far side.
 for(let m=0;m<layouts.length;m++){
  startMatch(m);
  const [pilot,a,b]=players;players=[pilot,a,b];
  a.dead=b.dead=riftTime;
  const pairs=[impId,ravagerId,veilId,bastionId].map(id=>{
   let joined=0;
   for(let i=0;i<10;i++){
    Math.random=()=>(i+.5)/10;
    packsByEnemy.clear();a.rift=b.rift=null;
    openRift(a,id);openRift(b,id===bastionId?skeletonId:id);
    if(dist(a.rift.point,b.rift.point)<=9)joined++
   }
   return joined
  });
  assert.deepEqual(pairs,[10,4,1,0]);
  // A later death can follow a living leader after its warning has closed.
  a.rift=b.rift=null;openRift(a,impId);spawn(a);
  clock=1;openRift(b,impId);
  assert(dist(a,b.rift.point)>=1.5&&dist(a,b.rift.point)<=9);
  // An independent portal can still be nearby when this is the quietest lane.
  const pair=packsByEnemy.get(impId);assert.equal(pair.size,2);
  b.rift=null;openRift(b,impId);
  const single=packsByEnemy.get(impId);
  assert.notEqual(single,pair);assert.equal(single.size,1);
  clock=5;b.rift=null;openRift(b,impId);
  assert.notEqual(packsByEnemy.get(impId),single);
  assert.equal(packsByEnemy.get(impId).size,1)
 }
 console.log('Reinforcement grouping declines with tier and expires after a short run')
`);

require('./simulation.cjs')(`
 for(let map=0;map<layouts.length;map++){
  startMatch(map);clock=5;
  const [pilot,a,b]=players;players=[pilot,a,b];
  assert(players.every(q=>!q.rift));
  // Leave only exposed starts. Even simultaneous reinforcements need a
  // distinct warning, and neither can be hit or move before activation.
  const exposed=spot=>starts.filter(pt=>sight(spot,pt)&&dist(spot,pt)>1);
  spawn(pilot,starts.find(spot=>exposed(spot).length>=2));
  starts=exposed(pilot);
  assert(starts.length>=2);
  for(const p of [a,b]){damage(p,pilot,14);damage(p,pilot,100);assert(p.dead>riftTime)}
  const before=a.dead;
  tick(before-riftTime-.01);assert(!a.rift);
  tick(.02);
  const target=a.rift.point,other=b.rift.point;
  assert.notEqual(target,other);assert(sight(pilot,target));
  damage(a,pilot,100,true);assert.equal(pilot.kills,2);
  const at=[a.x,a.y];tick(.25);
  assert.deepEqual([a.x,a.y],at);assert.equal(a.hp,0);assert.equal(a.rift.point,target);
  tick(a.dead+.001);
  assert.equal(dist(a,target),0);assert.equal(dist(b,other),0);
  assert(!a.dead&&!a.rift&&!b.rift);assert.equal(a.immune,0);
  assert(Math.abs(clock-5-before-.001)<1e-8);
  damage(a,pilot,14);damage(a,pilot,14);assert.equal(pilot.kills,3)
 }
 startMatch();clock=10;
 const enemy=players[1];players=[me,enemy];
 enemy.dead=.6;tick(.01);
 const first=enemy.rift;
 spawn(me,first.point);
 tick(.6);assert.equal(enemy.dead,riftTime);
 assert.notEqual(enemy.rift.point,first.point);assert.equal(enemy.rift.id,first.id);
 tick(riftTime);assert(!enemy.dead&&!enemy.rift);
 console.log('Exposed starts, simultaneous portals, spawn timing and occupied openings passed')
`);

require('./simulation.cjs')(`
 startMatch();room={ready:true};arena.roster('one',[]);clock=70;secondsLeft=50;
 const [pilot,a,b]=players;
 a.dead=b.dead=.6;openRift(a,skeletonId);openRift(b,bastionId);
 for(let i=0;i<100;i++)assert(!botRoles[rollBot(null,i/100)].unique);
 const snap=JSON.parse(JSON.stringify(arena.snapshot()));
 assert.equal(snap.rifts.length,2);
 const [slot,index,id]=snap.rifts[0];
 for(const invalid of [[[pilot.slot,index,id]],[[slot,-1,id]],[[slot,index,99]],
   [[slot,index,id],[slot,index,id]],[[slot,index,id],[b.slot,index,bastionId]]]){
  assert(!arena.receive('one',{...snap,rifts:invalid}));assert.equal(me,pilot)
 }
 assert(arena.receive('one',{...snap,rifts:undefined}));assert(!players[1].rift);
 assert(arena.receive('one',snap));
 const arriving=players[1];
 assert.equal(arriving.rift.point,starts[index]);assert.equal(arriving.rift.id,id);
 predict(.05);assert(arriving.rift.remaining<arriving.dead);assert.equal(arriving.dead,.6);
 resetArena();assert(players.every(p=>!p.rift));
 // A player leaving during combat opens a bot seat. Reclaiming the seat
 // before the warning finishes must also remove the portal.
 clock=10;
 const peers=Array.from({length:7},(_,i)=>['peer'+i,{suit:0}]);
 arena.roster('one',peers);arena.roster('one',peers.slice(1));
 const replacement=players.find(p=>!p.peer);
 assert(replacement.rift&&replacement.dead===riftTime);assert.equal(replacement.hp,0);
 arena.roster('one',peers);assert.equal(arena.snapshot().rifts.length,0);
 console.log('Portal snapshots, elite reservations, map changes and replacement seats passed')
`);

require('./simulation.cjs')(`
 startMatch();
 const foe=players[1],x=10.5+inset,y=15.5+inset;
 players=[me,foe];
 function ready(id,distance){
  clock=4;foe.id=id;
  spawn(me,{x,y:y-distance});me.immune=0;
  spawn(foe,{x,y});assert.equal(foe.threat,0);
  Object.assign(foe,{think:1,react:0,cool:0,immune:0,target:me});
  assert(sight(foe,me))
 }
 ready(impId,1.5);
 const hp=me.hp;
 bot(foe,.01);
 const approach=foe.threat;
 assert(approach>0&&approach<.5);
 bot(foe,.15);assert(foe.threat>approach);assert.equal(me.hp,hp);
 bot(foe,.12);assert(foe.strike.age>0&&me.hp===hp);
 bot(foe,.09);assert(me.hp<hp);assert.equal(foe.threat,0);
 bot(foe,.01);assert.equal(foe.threat,0);
 ready(ravagerId,3);
 bot(foe,.05);const rush=foe.threat;
 bot(foe,.18);assert(rush>0&&foe.threat>rush&&foe.windup>0);
 foe.target=null;bot(foe,.01);assert.equal(foe.threat,0);
 for(const id of [veilId,bastionId,skeletonId]){
  ready(id,3);foe.cool=.24;
  bot(foe,.01);const early=foe.threat;
  assert(early>0&&early<.3);
  foe.cool=.04;bot(foe,.01);
  assert(foe.threat>.8&&foe.burst<0);
  foe.cool=0;bot(foe,.01);
  if(foe.aimLock){clock=foe.intent.at;bot(foe,.01)}
  assert(foe.burst>0);assert.equal(foe.threat,0)
 }
 ready(veilId,3);foe.fired=true;foe.cool=.05;
 bot(foe,.01);assert.equal(foe.threat,0);
 foe.cool=0;bot(foe,.01);assert.equal(foe.threat,0);
 clock=foe.charging-.08;bot(foe,.01);assert(foe.threat>.7);
 counterHit(foe,1,me);assert.equal(foe.threat,0);
 console.log('Enemy lights anticipate bites, rushes, volleys and interruptible shots')
`);

require('./simulation.cjs')(`
 startMatch();room={ready:true};arena.roster('self',[]);
 const enemy=players.find(p=>!p.peer);
 enemy.threat=.6;
 const state=JSON.parse(JSON.stringify(arena.snapshot()));
 assert.deepEqual(state.threats,[[enemy.slot,153]]);
 const [entry]=state.threats;
 for(const threats of [[entry,entry],[[me.slot,1]],[[enemy.slot,256]],[[enemy.slot,0]],[[enemy.slot,2.4]],[[32,4]],'x']){
  assert(!arena.receive('self',{...state,threats}))
 }
 assert(arena.receive('self',state));
 assert.equal(players.find(p=>p.slot===enemy.slot).threat,.6);
 delete state.threats;
 assert(arena.receive('self',state));
 assert(!players.find(p=>p.slot===enemy.slot).threat);
 console.log('Attack light replication, invalid entries and legacy snapshots passed')
`);

require('./simulation.cjs')(`
 ${require('node:fs').readFileSync('arena/pilots.js','utf8')}
 startMatch();room={};
 arena.roster('self',[['pilot:1',{suit:0}]]);
 const p=players.find(aiPilot);
 players=[me,p];clock=4;
 const x=10.5+inset,y=15.5+inset;
 spawn(me,{x,y:y-3});me.immune=0;
 const [rookie,regular,veteran]=pilotSkills.map(skill=>pilotProfile(pilotStyles[2],skill));
 function engage(profile){
  spawn(p,{x,y});p.angle=-TAU/4;
  Math.random=()=>.2;
  pilotInput(p,profile,.05);
  assert.equal(p.brain.target,me);
  assert.equal(p.cmd[6],0);
  return p.brain
 }
 const slow=engage(rookie),mid=engage(regular),fast=engage(veteran);
 assert(slow.ready-clock>rookie.reaction); // Hesitation on the first aim.
 assert(slow.ready>mid.ready&&mid.ready>fast.ready);
 assert(abs(slow.error)>abs(mid.error)&&abs(mid.error)>abs(fast.error));
 assert(abs(slow.overshoot)>abs(fast.overshoot));
 p.gun=5;p.owned|=1<<5;p.ammo[5]=12;p.mag[5]=0;p.ready[5]=clock+1;
 assert.equal(pilotGun(p,slow,4),5);
 assert.equal(pilotGun(p,fast,4),1);
 Math.random=()=>.99;
 assert.equal(pilotGun(p,slow,4),5);
 p.ready[5]+=2;
 assert.equal(pilotGun(p,slow,4),1);

 // Equidistant supplies, with the favorite weapon available on both sides.
 const profile={...regular,sector:0};
 const home=engage(profile);
 home.memory.supplies.clear();
 drops=[-2,2].map(offset=>({x:p.x+offset,y:p.y-1,t:0,k:'w',gun:profile.gun}));
 assert(drops.every(d=>sight(p,d)));
 home.seenUntil=0;pilotRoute(p,home,profile);
 assert.equal(home.path.at(-1).x,p.x+2);
 p.deaths++;
 const once=engage(profile);
 assert.deepEqual(once.sector,home.sector);
 p.deaths++;
 const adapted=engage(profile);
 assert.equal(adapted.style.side,-profile.side);
 assert(adapted.style.retreat>profile.retreat);
 assert(adapted.style.range>profile.range);
 assert.equal(adapted.style.gun,profile.gun);
 adapted.seenUntil=0;pilotRoute(p,adapted,adapted.style);
 assert.equal(adapted.path.at(-1).x,p.x-2);
 p.kills++;p.deaths++;
 assert.equal(engage(profile).style,profile);
 p.deaths++;engage(profile);p.deaths++;
 assert.equal(engage(profile).losses,2);
 roundId++;p.deaths=p.kills=0;
 const reset=engage(profile);
 assert.equal(reset.style,profile);
 assert.deepEqual(reset.sector,home.sector);
 console.log('Pilot reaction, aim, reload decisions, favorite routes and tactical recovery passed')
`);

require('./simulation.cjs')(`
 ${require('node:fs').readFileSync('arena/pilots.js','utf8')}
 startMatch();room={};
 arena.roster('self',[['pilot:1',{suit:0}],['other',{suit:1}]]);
 const p=players.find(aiPilot),other=players.find(q=>q.peer==='other');
 const monster=players.find(q=>!q.peer);
 const x=10.5+inset,y=15.5+inset;
 const profile=pilotProfile(pilotStyles[2],pilotSkills[1]);
 const personality=name=>({...profile,...pilotPersonalities.find(t=>t.persona===name)});
 const avenger=personality('avenger'),camper=personality('camper');
 function place(q,dx,dy){
  spawn(q,{x:x+dx,y:y+dy});
  q.immune=0;q.angle=-TAU/4
 }
 clock=5;secondsLeft=115;players=[p,me];
 place(p,0,0);place(me,0,3);
 Math.random=()=>.5;
 me.burst=.09;
 pilotInput(p,avenger,.05);
 const b=p.brain;
 assert(!b.target&&b.listenAt>clock);
 assert.equal(p.cmd[6],0);
 assert(abs(wrap(b.bearing-TAU/4))<.01);
 const bearing=b.bearing;
 me.burst=0;me.x++;
 clock=b.listenAt+.01;
 pilotInput(p,avenger,.05);
 assert.equal(b.bearing,bearing); // A footstep cannot update the old shot.
 assert(!b.target&&p.cmd[6]===0);
 assert(abs(wrap(p.cmd[3]-bearing))<abs(wrap(p.angle-bearing)));
 place(me,0,-3);clock+=.3;
 pilotInput(p,avenger,.05);
 assert.equal(b.target,me);
 const seen={...b.lastSeen};
 place(me,-3,-4); // Behind the southwest buttress, clear of the crypt roof.
 assert(!sight(p,me));
 clock+=.4;pilotInput(p,avenger,.05);
 assert(!b.target&&p.cmd[6]===0);
 assert.deepEqual(b.lastSeen,seen);
 place(me,3,-1);
 Math.random=()=>.1;
 assert(!pilotTarget(p,b)); // Miss a peripheral movement.
 Math.random=()=>.95;
 assert.equal(pilotTarget(p,b),me);
 place(other,0,-2);players.push(other);
 b.target=other;Math.random=()=>.6;
 assert.equal(pilotTarget(p,b),other);
 assert.equal(b.threats,1);
 b.target=null;pilotTarget(p,b);
 assert.equal(b.threats,2);

 // The killer moves after the frag. Only the death site survives respawn.
 place(me,0,-4);p.hp=1;p.armor=0;
 damage(p,me,100);
 assert(p.dead&&p.killedBy===me);
 rememberKiller(p);
 place(me,-3,-4);place(p,0,0);
 const rematch=pilotLife(p,avenger);
 assert.equal(rematch.rival.peer,me.peer);
 assert.equal(rematch.rival.x,x);assert.equal(rematch.rival.y,y);
 assert.equal(pilotTarget(p,rematch),other);
 place(me,0,-4);
 assert.equal(pilotTarget(p,rematch),me);
 assert.equal(pilotTarget(p,pilotLife(p,camper)),other);
 trackPost(me,0);trackPost(me,4);
 assert.equal(pilotTarget(p,pilotLife(p,camper)),me);
 me.post=null;
 const expired=pilotLife(p,avenger),departed=pilotLife(p,avenger);
 players=[p,other];pilotTarget(p,departed);assert(!departed.rival);
 players.push(me);
 me.dead=1;me.killedBy=p;
 pilotTarget(p,rematch);assert(!rematch.rival);
 place(me,0,-4);
 clock=expired.rival.until;pilotTarget(p,expired);assert(!expired.rival);
 roundId++;assert(!pilotLife(p,avenger).rival);

 // Late risks follow the scoreboard, including ties and the death tiebreak.
 players.push(monster);monster.kills=99;
 p.kills=me.kills=5;p.deaths=1;me.deaths=2;
 assert.equal(pilotScore(p,b),0);
 secondsLeft=30;
 assert.equal(pilotScore(p,pilotLife(p,personality('tryhard'))),-1);
 assert.equal(pilotScore(p,b),0);
 secondsLeft=20;assert.equal(pilotScore(p,b),-1);
 me.deaths=1;assert.equal(pilotScore(p,b),1);
 me.kills++;assert.equal(pilotScore(p,b),1);
 p.hp=35;p.armor=0;
 b.threats=1;b.push=-1;assert(pilotRetreat(p,b));
 b.push=1;assert(!pilotRetreat(p,b));
 b.push=0;
 assert(pilotRetreat(p,pilotLife(p,camper)));
 assert(!pilotRetreat(p,pilotLife(p,personality('daredevil'))));
 me.hp=10;
 players=[p,me,other];
 assert.equal(pilotTarget(p,pilotLife(p,personality('opportunist'))),me);

 // Escape under fire, then prefer healing over a gun within arm's reach.
 secondsLeft=60;place(p,0,0);place(me,0,-3);p.hp=65;p.armor=0;
 pilotInput(p,avenger,.05);
 const run=p.brain;
 assert(run.retreat&&run.threats===2&&p.cmd[2]===1);
 assert(!sight(run.lastSeen,run.path.at(-1)));
 assert(run.path.every(point=>dist(point,run.lastSeen)>=dist(p,run.lastSeen)-.3));
 players=[p];clock+=.3;pilotInput(p,avenger,.05);
 assert(run.retreat);
 run.memory.supplies.clear();
 drops=[{x:x+1,y,k:'w',gun:avenger.gun,t:0},{x,y:y-3,k:'h',t:0}];
 pilotRoute(p,run,avenger);
 assert.equal(run.path.at(-1).y,y-3);
 clock+=2;pilotInput(p,avenger,.05);
 assert(!run.retreat);
 console.log('Pilot attention, sound bearings, grudges, scoreboard tactics, personalities and escape paths passed')
`);

require('./simulation.cjs')(`
 ${require('node:fs').readFileSync('arena/pilots.js','utf8')}
 startMatch();room={};
 arena.roster('self',[['pilot:1',{suit:0}],['other',{suit:1}]]);
 const p=players.find(aiPilot),other=players.find(q=>q.peer==='other');
 const x=10.5+inset,y=15.5+inset;
 const profile={...pilotProfile(pilotStyles[2],pilotSkills[2]),
   ...pilotPersonalities.find(t=>t.persona==='opportunist')};
 function place(q,dx=0,dy=0){
  spawn(q,{x:x+dx,y:y+dy});
  q.immune=0;q.angle=-TAU/4
 }
 clock=10;players=[p];place(p);
 Math.random=()=>.01;
 const turn={x,y:y-1};
 const movement=pilotLife(p,profile);
 p.vx=5;
 assert.equal(pilotTravel(p,movement,turn),0);
 clock+=.2;
 assert.equal(pilotTravel(p,movement,turn),-TAU/4);
 movement.sprint=false;movement.glanceAt=clock;movement.path=[turn];movement.think=clock+1;
 p.cmd=[];p.brain=movement;
 pilotInput(p,profile,.05);
 assert(movement.glanceUntil>clock&&p.cmd[3]!==p.angle);
 assert.deepEqual(p.cmd.slice(0,2),[0,0]);
 movement.retreat=true;
 pilotInput(p,profile,.05);
 assert.equal(movement.glanceUntil,0);
 assert.equal(p.cmd[0],1);
 movement.retreat=false;movement.check=movement.think=clock;
 pilotInput(p,profile,.05);
 assert(movement.unstickUntil>clock);
 assert(p.cmd[0]<0);

 // Previous deaths change risk for a short time without changing the profile.
 const aggressive={...profile,...pilotPersonalities.find(t=>t.persona==='avenger')};
 p.deaths++;p.brain=pilotLife(p,aggressive);
 p.deaths++;const mood=pilotLife(p,aggressive);
 pilotMood(p,mood);
 assert(mood.reckless);
 p.kills++;pilotMood(p,mood);
 assert(!mood.reckless);
 const first=mood.confidence;
 p.kills++;pilotMood(p,mood);
 assert(mood.confidence>first);
 p.hp=45;p.armor=0;assert(!pilotRetreat(p,mood));
 clock+=8;pilotMood(p,mood);
 assert.equal(mood.boldness,0);assert(pilotRetreat(p,mood));

 // A visible firefight gives the opportunist a reason to hold fire.
 players=[p,me,other];place(p);place(me,0,-4);place(other,1,-4);
 me.angle=0;me.discharge={gun:1,at:clock};other.hp=80;
 Math.random=()=>.5;
 pilotInput(p,profile,.05);
 const ambush=p.brain;
 assert.equal(ambush.target,other);
 assert(ambush.waitUntil>clock);
 clock+=.4;me.discharge.at=clock;p.angle=atan2(other.y-p.y,other.x-p.x);
 pilotInput(p,profile,.05);
 assert(clock>=ambush.ready&&p.cmd[6]===0);
 other.hp=30;clock+=.25;me.discharge.at=clock;
 pilotInput(p,profile,.05);
 assert.equal(p.cmd[6],1);
 assert.equal(ambush.waitUntil,0);
 const alert=pilotLife(p,profile);
 me.angle=TAU/4;
 pilotTarget(p,alert);assert.equal(alert.waitUntil,0);
 place(other,-3,-4);me.angle=TAU/2;
 pilotTarget(p,alert);assert.equal(alert.waitUntil,0);
 const shooter={id:skeletonId,slot:3,kills:0,deaths:0};
 place(shooter,1,-4);players=[p,me,shooter];
 me.angle=0;me.discharge.at=clock;
 const watching=pilotLife(p,profile);
 pilotTarget(p,watching);assert(watching.waitUntil>clock);
 me.discharge=null;
 pilotTarget(p,watching);assert(watching.waitUntil>clock);
 shooter.angle=atan2(p.y-shooter.y,p.x-shooter.x);shooter.burst=.09;
 pilotTarget(p,watching);assert.equal(watching.waitUntil,0);

 // Moving an unseen cache must not move its remembered position.
 players=[p];place(p);p.brain=null;
 const memory=pilotLife(p,profile);
 const cache={x,y:y-3,k:'w',gun:0,t:0};
 drops=[cache,{x:x-3,y:y-4,k:'h',t:0}];
 assert(!sight(p,drops[1]));
 pilotSupplies(p,memory);
 assert.equal(memory.memory.supplies.size,2);
 const novice=pilotLife(p,{...profile,...pilotSkills[0]});
 pilotSupplies(p,novice);
 assert.equal(novice.memory.supplies.size,1);
 p.angle=TAU/4;cache.x=x-3;cache.y=y-4;
 pilotSupplies(p,memory);
 assert.equal(memory.memory.supplies.get(x+(y-3)*N).x,x);
 clock+=6;pilotSupplies(p,novice);
 assert.equal(novice.memory.supplies.size,0);
 p.brain=memory;p.incoming={yaw:1,at:clock};p.killedBy=me;
 rememberKiller(p);place(p);
 const again=pilotLife(p,profile);
 assert.equal(again.memory,memory.memory);
 pilotTravel(p,again,turn);
 assert.equal(again.glance,1);assert(again.glanceUntil>clock);
 pilotSupplies(p,again);
 assert(!again.memory.supplies.has(x+(y-3)*N));
 roundId++;
 assert.equal(pilotLife(p,profile).memory.supplies.size,0);

 // An actual discharge counts once across repeated control frames.
 function experiment(){
  place(p);p.owned|=1<<0;p.ammo[0]=6;
  const b=p.brain=pilotLife(p,profile);
  p.cmd=[];b.tryAt=clock;b.think=clock+5;
  Math.random=()=>.01;
  assert.equal(pilotGun(p,b,4),0);
  assert.equal(b.trial.gun,0);
  for(let i=1;i<=3;i++){
   clock+=.5;p.discharge={gun:0,at:clock};
   pilotInput(p,profile,.05);pilotInput(p,profile,.05);
   assert.equal(b.trial.shots,i)
  }
  return b
 }
 const missed=experiment();
 clock+=.4;assert.equal(pilotGun(p,missed,4),1);
 assert.equal(missed.rejected,0);
 const hitTrial=experiment();
 p.markerUntil=clock+.17;pilotInput(p,profile,.05);
 clock+=.4;assert.equal(pilotGun(p,hitTrial,4),0);
 assert(hitTrial.trial.hit);
 p.ammo[0]=0;assert.equal(pilotGun(p,hitTrial,4),1);
 p.owned|=1<<2;p.ammo[2]=2;hitTrial.tryAt=clock;
 assert.equal(pilotGun(p,hitTrial,2),1);
 console.log('Pilot movement, confidence, third-party fights, map memory and weapon experiments passed')
`);

require('./simulation.cjs')(`
 ${require('node:fs').readFileSync('arena/pilots.js','utf8')}
 startMatch();room={};
 arena.roster('self',[['pilot:1',{suit:0}]]);
 const p=players.find(aiPilot),profile=pilotProfile(pilotStyles[2],pilotSkills[2]);
 players=[p,me];clock=10;
 const x=10.5+inset,y=15.5+inset;
 spawn(me,{x,y:y-3});me.immune=0;
 function settled(kills,cutoff){
  const b={nerves:0};
  for(let i=0;i<500;i++)pilotNerves(b,kills,cutoff,.05);
  return b.nerves
 }
 assert.equal(settled(80,0),0);
 assert.equal(settled(-1,23),0);
 const curve=Array.from({length:26},(_,i)=>settled(i,23));
 assert.equal(curve[0],0);
 for(let i=1;i<=23;i++){
  assert(curve[i]>curve[i-1]);
  assert(curve[i]-curve[i-1]<.066)
 }
 assert(curve[23]-curve[22]<.006);
 assert.equal(curve[23],curve[25]);
 assert(abs(settled(12,24)-.5)<.001);
 const b={nerves:0};
 pilotNerves(b,10,1,.05);assert(b.nerves>0&&b.nerves<.04);
 const previous=b.nerves;
 pilotNerves(b,10,0,.05);assert(b.nerves>0&&b.nerves<previous);

 // The same reaction and aim rolls produce progressively larger mistakes.
 function encounter(kills){
  spawn(p,{x,y});p.angle=-TAU/4;p.kills=kills;
  p.brain=null;
  Math.random=()=>.75;
  const brain=p.brain=pilotLife(p,profile);
  p.cmd=[];brain.nerves=settled(kills,24);
  pilotInput(p,profile,.05,24);
  assert.equal(brain.target,me);assert.equal(p.kills,kills);
  return brain
 }
 const early=encounter(0),halfway=encounter(12),late=encounter(24);
 assert(early.ready<halfway.ready&&halfway.ready<late.ready);
 assert(early.error<halfway.error&&halfway.error<late.error);
 assert.equal(early.style.turn,late.style.turn);
 p.deaths++;
 assert.equal(pilotLife(p,profile).nerves,late.nerves);
 roundId++;
 assert.equal(pilotLife(p,profile).nerves,0);
 console.log('Progressive pilot errors, smooth score changes, respawns and new rounds passed')
`);

require('./simulation.cjs')(`
 for(let m=0;m<layouts.length;m++){
  startMatch(m);
  const p=players[1],walk=activeLevel.links;
  players=[p];clock=4;
  let previous=0;
  // Execute every new edge using the same collision and gravity as a match.
  for(const tier of [1,2,3,5]){
   const graph=climbingLinks(walk,tier);
   let count=0;
   for(let i=0;i<graph.length;i++)for(const j of graph[i]){
    if(walk[i].includes(j))continue;
    const a=navPoint(i),b=navPoint(j);
    assert(b.z>a.z+.181&&b.z-a.z<=tier*.72+.001);
    assert(walk[j].includes(i));
    assert.notEqual(route(a,b).length,1);
    p.id=byDifficulty[tier-1];spawn(p,a);p.z=a.z;
    p.path=route(p,b,tier);
    assert.equal(p.path.length,1);assert(p.path[0].leap);
    follow(p,1/30,3);assert(p.air&&p.vz>0);
    for(let f=0;f<60&&p.landing;f++){
     bot(p,1/30);gravity(p,1/30);
     assert(free(p.x,p.y)&&p.z<=headroom(p.x,p.y,p.z)+.001);
     assert(p.z>=standingZ(p.x,p.y,activeLevel,playerRadius,p.z)-.001)
    }
    assert(!p.air&&abs(p.z-b.z)<.001&&dist(p,b)<.2);
    count++
   }
   assert(count>previous);previous=count
  }
  seed=230;opts.skill=1;startMatch(m);clock=4;
  nextGunship=clock+21; // Isolate walking routes so a gunship cannot score the first hit.
  const [x,y]=[[11.5,18.5],[20.5,17.5],[25.5,20.5],[27.5,15.5],[18.5,18.5],[18.5,6.5]][m];
  spawn(me,{x,y});me.immune=0;
  const height=me.z;
  for(let f=0;f<900&&me.armor===25;f++)tick(1/45);
  assert(me.armor<25&&me.z===height);
  assert(players.some(p=>p!==me&&p.id===impId&&(!p.air||['skitter','pip'].includes(p.strike?.kind))&&abs(p.z-height)<.56&&dist(p,me)<1))
 }
 console.log('Tiered jumps clear every legal ledge and swarm patrols reach all upper decks')
`);

require('./simulation.cjs')(`
 for(const id of layouts.keys()){
  startMatch(id);
  const hunter=players[1];players=[me,hunter];hunter.id=bastionId;
  let checked=0;
  for(let x=.5;x<N;x++)for(let y=.5;y<N;y++){
   const z=surfaceZ(x,y);
   if(z<=1.08)continue;
   clock=4;spawn(me,{x,y});me.z=z;me.immune=0;
   trackPost(me,0);trackPost(me,4);
   spawn(hunter,spawnPoint(hunter,bastionId,1));orbs=[];zones=[];
   const attacking=()=>orbs.length||zones.length||hunter.strike;
   for(let i=0;i<140&&!attacking();i++){
    clock+=.05;hunter.cool-=.05;bot(hunter,.05)
   }
   assert(attacking()&&hunter.target===me&&sight(hunter,me),layouts[id].name+' missed perch '+x+','+y);
   assert(dist(hunter,me)>=botRoles[bastionId].minRange);
   checked++
  }
  console.log(layouts[id].name,'gunship reached a firing angle on',checked,'high tiles')
 }
`);

require('./simulation.cjs')(`
 for(const online of [false,true]){
  room=null;startMatch();clock=4;
  if(online){room={ready:true};arena.roster('host',[])}
  const seat=players[1];players=[me,seat];seat.id=impId;
  const perch=locations.find(q=>ground(q.x,q.y)>1.08);
  spawn(me,perch);me.immune=0;
  spawn(seat,starts.find(q=>dist(me,q)>12));
  me.angle=atan2(me.y-seat.y,me.x-seat.x);
  trackPost(me,0);trackPost(me,campDelay(me.z)+.9);callGunship();
  assert(camping(me)&&!seat.rift);
  trackPost(me,.2);assert.equal(reinforcement(seat),bastionId);
  assert.equal(reinforcement({slot:arenaMinimum}),impId);
  assert.equal(rollBot(null,.99),impId,'Ordinary roll stays locked');
  powerDrop={kind:'PHANTOM',holder:me,until:20};
  callGunship();assert(!seat.rift);powerDrop=null;
  callGunship();assert.equal(seat.rift.id,bastionId);
  assert.equal(seat.dead,riftTime);assert.equal(seat.deaths,0);assert(!canCallGunship());
  assert(dist(seat.rift.point,me)>=4);
  const portal=online&&arena.snapshot();
  tick(riftTime);assert(!seat.dead&&seat.id===bastionId);
  assert(!canCallGunship());bot(seat,.05);assert.equal(seat.target,me);
  const arrived=online&&arena.snapshot();
  seat.immune=0;damage(seat,me,999);assert(seat.dead&&!seat.stagger);
  assert(!canCallGunship());clock+=12;assert(canCallGunship());
  if(online){
   assert(arena.receive('host',portal));assert(arena.receive('host',arrived));
   assert.equal(players[1].id,bastionId)
  }
 }
 console.log('Early gunships respect grace, Phantom, portals, cooldown, seats and arena snapshots')
`);

require('./simulation.cjs')(`
 startMatch();room={ready:true};arena.roster('host',[['second',{suit:1}]]);
 const other=players.find(p=>p.peer==='second'),flyer=players.find(p=>!human(p));
 players=[me,other,flyer];flyer.id=bastionId;
 spawn(flyer,{x:2.5,y:2.5});spawn(other,{x:4.5,y:2.5});spawn(me,{x:7.5,y:2.5});
 me.immune=other.immune=0;
 trackPost(me,0);trackPost(me,4);
 assert.equal(chooseTarget(flyer,q=>dist(flyer,q),true),me);
 flyer.target=other;flyBastion(flyer,.01);assert.equal(flyer.target,me);
 me.z=1.44;trackPost(me,.01);trackPost(me,4);flyer.think=0;
 flyBastion(flyer,.01);assert(flyer.hunting&&flyer.target===me);
 me.z=0;trackPost(me,.01);flyer.think=0;
 flyBastion(flyer,.01);assert(!flyer.hunting&&flyer.target===other);
 room.privateMatch=true;assert(!canCallGunship());
 console.log('Visible campers draw hostile fire and high campers break a gunship lock until they relocate')
`);

require('./simulation.cjs')(`
 startMatch();room={ready:true};arena.roster('host',[['second',{suit:1}]]);
 const other=players.find(p=>p.peer==='second');
 for(const [z,delay] of [[0,3.6],[1.44,2.8],[2.16,2.4],[5.76,2]]){
  spawn(me,{x:2.5,y:2.5});me.immune=0;me.z=z;
  trackPost(me,0);trackPost(me,delay-.05);assert(!camping(me));
  trackPost(me,.1);assert(camping(me)&&!perchedPilot());
  trackPost(me,1);assert.equal(perchedPilot(),z?me:undefined)
 }
 spawn(other,{x:4.5,y:2.5});other.immune=0;other.z=1.44;
 trackPost(me,.8);trackPost(other,0);trackPost(other,3.9);
 assert.equal(perchedPilot(),me,'Higher perch takes priority at similar exposure');
 trackPost(other,1);assert.equal(perchedPilot(),other,'Longer stay outweighs extra height');
 other.x+=3;trackPost(other,.05);
 me.x+=3;me.air=true;me.z=8;trackPost(me,.05);
 assert(!perchedPilot()&&!me.post);
 me.z=3;me.air=false;trackPost(me,0);
 me.movingUntil=clock+4;trackPost(me,3.5);
 assert(!camping(me),'Active strafing buys time');
 me.movingUntil=0;trackPost(me,1.3);assert.equal(perchedPilot(),me);
 for(let i=0;i<10;i++){
  me.x+=3;trackPost(me,.5);trackPost(me,.5);assert(!camping(me))
 }
 console.log('Ground, deck and roof pressure scales with height, time and movement')
`);

require('./simulation.cjs')(`
 function duel(id,tier,d,special=false,online=false){
  room=null;startMatch(id);
  if(online){room={ready:true};arena.roster('pilot',[])}
  clock=5;
  const x=id===1?8.5:id===4?3.5:id===5?13.5:20.5,y=id===1&&tier===4?3.5:2.5;
  const p=players[1];players=[me,p];p.id=byDifficulty[tier-1];
  spawn(p,{x,y});spawn(me,{x:x+d,y});
  Object.assign(p,{react:0,cool:0,immune:0,target:me,think:2,specialAt:special?1:0});
  me.immune=0;me.angle=Math.PI;
  for(const drop of drops)drop.t=10;
  bot(p,.01);
  if(p.aimLock){clock=p.intent.at;bot(p,.01)}
  return p
 }
 function run(n){for(let i=0;i<n;i++)tick(.01)}
 const health=()=>me.hp+me.armor;
 for(const dodge of [false,true]){
  const fist=duel(0,2,.95);
  assert.equal(fist.strike.kind,'penitent');
  run(32);assert.equal(health(),125);
  if(dodge)me.x+=.6;
  run(13);assert.equal(health()===125,dodge);
  const bull=duel(1,2,3);
  assert.equal(bull.strike.kind,'tusk');
  const start=bull.x;run(44);assert.equal(bull.x,start);
  if(dodge)me.y+=1.2;
  run(90);assert.equal(health()===125,dodge);
  if(dodge){
   assert(bull.stagger>clock&&bull.x>start+5&&free(bull.x,bull.y));
   assert.equal(bull.y,2.5);assert(!bull.strike&&me.speedUntil>clock&&bull.exposed>clock)
  }
  duel(2,2,3);run(84);
  assert.equal(zones[0].kind,'piston');assert.equal(health(),125);
  if(dodge)jump(me);
  run(42);assert.equal(health()===125,dodge);
  const remaining=health();run(30);assert.equal(health(),remaining);
  const punch=duel(3,2,.95);
  assert.equal(punch.strike.kind,'striker');
  run(40);assert.equal(health(),125);
  if(dodge)me.y+=.7;
  run(20);assert.equal(health()===125,dodge);
  for(const id of [0,1,2,3,4,5]){
   const p=duel(id,1,[1.45,2.7,.8,.8,1.45,1.45][id]);
   assert.equal(p.strike.kind,['wick','skitter','clamp','clink','pip','tick'][id]);
   const x=p.x;run(16);assert.equal(p.x,x);assert.equal(health(),125);
   if(dodge){
    if(id===1)me.y+=1.15;
    else me.x+=.95
   }
   run(23);
   if(id===1)assert(p.air&&p.vz>0);
   if(id===0)assert(p.x>x);
   if(id===2)assert.equal(p.x,x);
   run(58);assert.equal(health()===125,dodge)
  }
  duel(0,4,4);
  assert(zones[0].age<0);run(55);assert.equal(health(),125);
  if(dodge)me.x+=1.6;
  run(42);assert.equal(health()===125,dodge);
  const impact=health();run(46);assert.equal(health()===impact,dodge);
  duel(1,4,4);assert.equal(orbs.length,2);
  run(25);assert(orbs[0].y<2.8&&orbs[1].y>4.2);
  if(dodge)me.y-=1.3;
  run(42);assert.equal(health()===125,dodge);
  const ship=duel(2,4,4),base=ship.z;
  run(31);assert(ship.z>base+.4);assert.equal(health(),125);
  if(dodge)me.x+=2;
  const initial={x:me.x,y:me.y};
  run(50);assert.equal(health()===125,dodge);
  assert.equal(dist(me,initial),0,'Bellows exhaust must not displace the player');
  if(!dodge)assert(ship.z<base+.25)
 }
 console.log('Charger and swarm commitments, wall stun, jump, burning pool, wing convergence and exhaust damage passed');

 const judge=duel(0,5,4);
 assert.equal(orbs[0].shape,'high-judge');run(52);assert.equal(judge.ammo[1],44);
 const ice=duel(1,5,3);
 assert.equal(orbs.length,5);assert(orbs.every(o=>o.shape==='whiteout'&&o.pierce===orbs[0].pierce));
 const second={...me,peer:'second',slot:2,x:me.x+1.2,cmd:null,ammo:[...me.ammo],ready:[...me.ready]};
 players.push(second);ice.cool=5;run(61);
 assert(health()<125);assert.equal(health(),second.hp+second.armor);
 const cannon=duel(2,5,4);assert.equal(cannon.strike.kind,'rotary');
 run(51);assert(!orbs.length);run(83);assert.equal(cannon.ammo[1],39);
 for(const id of [0,1,2]){
  const caster=duel(id,5,4,true);
  run(53);assert(zones.length>0&&zones.every(o=>o.age<0));
  const first=zones[0],x=me.x;
  if(id===1){
   assert(zones.length>4&&zones.every((o,i)=>!i||o.x>zones[i-1].x&&o.age<zones[i-1].age));
   assert(zones.every(o=>o.x<15),'Ice stops at the wall');
   me.y+=1.1;run(70);assert.equal(health(),125)
  }else{
   me.x+=1.7;run(19);
   assert.equal(first.x,x);assert.equal(zones[1].x,me.x);
   run(id===0?41:72);
   assert.equal(zones.length,id===0?3:4);
   assert.equal(health(),125);run(38);assert(health()<125)
  }
  const broken=duel(id,5,4,true);
  look=.35/dist(me,broken);counterHit(broken,1,me);look=0;assert(broken.broken&&!broken.strike);
  run(50);assert(!zones.length)
 }
 console.log('Golden burst, piercing shard fan, rotary spin, sequential runes, ice front and marked artillery passed');

 duel(3,4,4);
 assert.equal(zones.length,2);
 assert(zones.every(z=>z.kind==='tally'));
 assert(abs(zones[0].age-zones[1].age-.4)<.001);
 duel(3,5,4);
 assert.equal(orbs.length,3);assert(orbs.every(o=>o.shape==='mintmaster'));
 duel(3,5,4,true);run(55);
 assert.equal(zones.length,2);assert(zones.every(z=>z.kind==='mintmaster'));
 assert.equal(zones[0].age,zones[1].age);
 const shears=duel(4,3,3);
 assert(abs(shears.laser.at-clock-.6)<.001);
 for(const dodge of [false,true]){
  const stag=duel(4,2,2.6);
  assert.equal(stag.strike.kind,'tine');
  assert(abs(stag.angle)<.001,'Tine centers the lane on its target');
  run(56);assert.equal(health(),125);
  if(dodge)me.y+=.75;
  run(14);assert.equal(health()===125,dodge);
  duel(4,4,4);assert.equal(zones[0].kind,'vesper');
  if(!dodge)me.x+=1.4;
  run(93);assert.equal(health()===125,dodge)
 }
 for(const [id,distance] of [[0,.85],[1,3],[3,.95],[4,2.6]])for(const offset of [-.61,-.59,.59,.61]){
  duel(id,2,distance);
  me.y+=offset;
  run(id===1?95:70);
  assert.equal(health()<125,abs(offset)<.6,'Charger lane on map '+id+' at offset '+offset)
 }
 duel(4,5,4);assert.equal(orbs.length,2);
 assert(orbs.every(o=>o.shape==='the-widow'&&o.curve));
 duel(4,5,4,true);run(44);
 assert.equal(zones.length,1);const first=me.x;
 me.x+=1.5;run(51);
 assert.equal(zones.length,2);assert.equal(zones[0].x,first);assert.equal(zones[1].x,me.x);
 assert(abs(zones[0].age-zones[1].age)<.001);
 // The Meridian's aim follows a moving pilot for 0.4 seconds, then freezes.
 const parallax=duel(5,3,3,false,true);
 assert(abs(parallax.laser.at-clock-.75)<.001);assert(!activeWarning(parallax));
 const aimFrame=JSON.parse(JSON.stringify(arena.snapshot()));
 me.y+=.4;run(42);
 assert(activeWarning(parallax));
 const locked=parallax.laser.dy;
 assert(locked>.08);
 me.y-=.8;run(20);assert.equal(parallax.laser.dy,locked);
 assert(arena.receive('pilot',aimFrame));
 for(const dodge of [false,true]){
  const guard=duel(5,2,2);
  assert.equal(guard.strike.kind,'pendulum');
  run(56);assert.equal(health(),125);
  if(dodge)jump(me);
  run(12);assert.equal(health()===125,dodge)
 }
 duel(5,4,4);
 assert.equal(orbs.length,1);const bearing=orbs[0].vy;
 me.y+=1;run(23);assert.equal(orbs.length,2);
 run(22);assert.equal(orbs.length,3);
 assert(orbs[1].vy<bearing&&orbs[2].vy>bearing);
 for(const step of ['stay','cross','early']){
  duel(5,5,4,true);run(20);
  assert.equal(zones.length,1);
  const mark=zones[0];
  assert.equal(mark.kind,'the-astronomer');
  if(step==='early')me.y+=1.2;
  run(91);
  assert.equal(health()===125,step!=='early');
  const after=health();
  if(step==='cross')me.y+=1.2;
  if(step==='early')me.y-=1.2;
  run(56);
  assert.equal(health()<after,step==='stay')
 }
 const clerk=duel(3,3,3);
 assert(abs(clerk.laser.at-clock-.65)<.001);
 for(let id=0;id<layouts.length;id++)for(const [tier,d,special] of [
  [1,[1.45,2.7,.8,.8,1.45,1.45][id]],[2,[.94,3,3,.94,2.6,2][id]],[4,4],[5,4],[5,4,true]
 ]){
  const p=duel(id,tier,d,special,true);
  if(special||tier===2&&id===2)run(60);
  const snapshot=JSON.parse(JSON.stringify(arena.snapshot()));
  const field=['strikes','zones','shapes'].find(k=>snapshot[k].length);
  assert(field);
  for(const key of ['strikes','zones','shapes'])if(snapshot[key].length){
   const bad=snapshot[key][0].slice();bad[1]=999;
   assert(!arena.receive('pilot',{...snapshot,[key]:[bad]}))
  }
  assert(arena.receive('pilot',snapshot));
  assert.equal(players[1].strike?.kind,p.strike?.kind);
  assert.equal(zones.length,snapshot.zones.length);
  if(id===5&&special){
   // The center has its own release. Repeated snapshots and fading
   // flames must not replay either sound.
   const playZone=zoneSound,beats=[];
   zoneSound=o=>beats.push(o.age);
   const start=snapshot.t-snapshot.zones[0][2];
   for(const age of [-.25,-.05,.01,.06,.26,.46,.54,.56,.56,.61]){
    snapshot.t=quant(start+age);snapshot.zones[0][2]=age;
    assert(arena.receive('pilot',snapshot))
   }
   zoneSound=playZone;
   assert.deepEqual(beats,[.01,.56])
  }
  for(const [index,kind,wing] of snapshot.shapes){
   assert.equal(orbs[index].shape,shotKinds[kind]);assert.equal(orbs[index].wing,wing)
  }
  if(snapshot.shapes.some(row=>row[2])){
   const next=JSON.parse(JSON.stringify(snapshot));
   next.t+=.05;
   for(const [index,,wing] of next.shapes){
    next.o[index][1]+=wing*.1;
    next.o[index][7]-=.05
   }
   assert(arena.receive('pilot',next));
   for(const shot of orbs)assert(abs(shot.travel.vx-shot.wing*2)<.001);
   snapshot.t=next.t
  }
  assert(arena.receive('pilot',{...snapshot,strikes:undefined,zones:undefined,shapes:undefined}));
  assert(!players[1].strike&&!zones.length&&orbs.every(o=>!o.shape))
 }
 console.log('Online attack poses, floor hazards, projectile shapes and legacy snapshots passed')
`);

require('./simulation.cjs')(`
 // Monsters and visiting pilots share the same two openings per player.
 startMatch();room={ready:true};arena.roster('self',[['pilot:1',{suit:1}],['guest',{suit:2}]]);
 const ai=players.find(aiPilot),guest=players.find(p=>p.peer==='guest');
 const [a,b,c]=players.filter(p=>!human(p));
 clock=5;me.immune=guest.immune=0;
 assert(commitAttack(a,me,'close',.32));
 assert(!commitAttack(b,me,'close',.32));
 assert(commitAttack(c,guest,'heavy',.5));
 clock+=.17;
 assert(!commitAttack(ai,me,'shot',.17),'same release time');
 assert(commitAttack(ai,me,'shot',.32));
 clock+=.17;
 assert(!commitAttack(b,me,'close',.32),'two active attackers');
 clock+=.31;
 assert(commitAttack(b,me,'close',.32));
 const snap=JSON.parse(JSON.stringify(arena.snapshot()));
 assert.equal(snap.warnings.length,1);
 const [row]=snap.warnings;
 assert.deepEqual(row,[b.slot,me.slot,0,quant(clock+.32)]);
 for(const warnings of [[row,row],[[guest.slot,me.slot,2,row[3]]],
    [[b.slot,me.slot,4,row[3]]],[[b.slot,me.slot,0,clock+2]],[[b.slot,ai.slot,0,clock+.1]]])
  assert(!arena.receive('self',{...snap,warnings}));
 assert(arena.receive('self',snap));
 const attacker=players.find(p=>p.slot===b.slot);
 assert(activeWarning(attacker)&&attacker.intent.target===me);
 predict(.33);assert(!attacker.intent);
 assert(arena.receive('self',{...snap,warnings:undefined}));
 assert(!players.some(p=>p.intent));
 console.log('Shared attack limits, staggered starts and releases, warning validation and expiry passed')
`);

require('./simulation.cjs')(`
 for(const gun of [1,2,3])for(const dodge of [false,true]){
  room=null;startMatch();room={ready:true};arena.roster('self',[['pilot:1',{suit:1}]]);
  const ai=players.find(aiPilot);
  players=[me,ai];clock=4;
  spawn(me,{x:6.5,y:1.5});spawn(ai,{x:3.5,y:1.5});
  me.immune=ai.immune=ai.cool=0;
  ai.brain={target:me};ai.gun=gun;ai.ammo[gun]=3;ai.owned|=1<<gun;
  const input=(angle,fire)=>arena.input(ai.peer,[0,0,0,angle,0,gun,fire,0]);
  if(gun===3){input(0,1);remote(ai,.01)}
  input(0,gun===3?0:1);remote(ai,.01);
  assert(ai.aimLock);assert.equal(ai.ammo[gun],3);
  assert.equal(ai.intent.kind,gun===1?'shot':'heavy');
  const at=ai.intent.at;
  if(dodge){me.y+=1;me.z+=.6;input(.32,1)}
  clock=at-.01;remote(ai,.01);assert.equal(ai.ammo[gun],3);
  clock=at;remote(ai,.01);assert.equal(ai.ammo[gun],2);
  assert(!ai.aimLock);
  if(gun===1)assert.equal(me.hp===100,dodge);
  if(gun===2){assert.equal(orbs[0].vy,0);assert.equal(orbs[0].vz,0)}
  if(gun===3){
   assert.equal(rails[0].dy,0);assert.equal(rails[0].slope,0);
   advanceRails(.2);assert.equal(me.hp,dodge?100:15)
  }
 }
 console.log('AI pilot taps, rockets and rail releases keep the announced yaw and pitch')
`);

require('./simulation.cjs')(`
 startMatch();clock=4;
 const king=players[1];players=[me,king];
 king.id=skeletonId;
 spawn(king,{x:3.5,y:1.5});spawn(me,{x:6.5,y:1.5});
 Object.assign(king,{target:me,cool:0,react:0});
 me.immune=0;Math.random=()=>.5;
 fireAtTarget(king,me,3,0);
 assert(activeWarning(king)&&!orbs.length);
 me.y+=.8;me.z+=.4;
 for(let i=0;i<4;i++){
  clock=king.intent.at;king.cool=0;bot(king,.01);
  assert.equal(orbs[i].vy,0);assert.equal(orbs[i].vz,0)
 }
 assert(!king.aimLock);
 king.cool=0;fireAtTarget(king,me,3,0);
 assert(king.aimLock);spawn(me,starts[0]);bot(king,.01);
 assert(!king.aimLock&&!king.intent);
 console.log('Dodging the first hunter bolt clears its entire volley and respawning breaks the lock')
`);

require('./simulation.cjs')(`
 // Leave enough time for a player starting at rest to accelerate out
 // of a pistol shot, even with a quarter second of input and network delay.
 for(const dodge of [false,true]){
  room=null;startMatch();room={ready:true};arena.roster('self',[['pilot:1',{suit:1}]]);
  const ai=players.find(aiPilot);
  players=[me,ai];clock=4;drops=[];Math.random=()=>.5;
  spawn(me,{x:6.5,y:1.5});spawn(ai,{x:3.5,y:1.5});
  me.immune=ai.immune=ai.cool=me.angle=0;ai.brain={target:me};
  const aim=()=>arena.input(ai.peer,[0,0,0,atan2(me.y-ai.y,me.x-ai.x),0,1,1,0]);
  aim();tick(1/90);const opened=clock;
  assert(activeWarning(ai));
  while(!ai.discharge&&clock<5){
   keys.KeyD=dodge&&clock-opened>=.25;
   aim();tick(1/90)
  }
  assert(ai.discharge&&abs(clock-opened-.42)<1/90);
  assert.equal(me.hp+me.armor,dodge?125:111);
  keys={}
 }
 console.log('A normal strafe starting 250 ms into an AI pistol warning clears the shot')
`);
