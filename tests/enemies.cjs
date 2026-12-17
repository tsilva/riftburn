require('./simulation.cjs')(`
 startMatch();
 const [pilot,ravager,bastion,veil]=players;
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
 assert(ravager.rush>2);assert(ravager.y<y-.2);
 ravager.rush=1;
 const before=ravager.y;
 bot(ravager,.05);assert(before-ravager.y<.14);
 face(bastion,5);
 bot(bastion,.01);assert.equal(bastion.salvo,1);
 const first=bastion.cool;assert(bastion.air&&bastion.z>ground(bastion.x,bastion.y));
 for(let i=2;i<=3;i++){
  const before=bastion.y;bastion.cool=0;bot(bastion,.01);
  assert(bastion.y<before);assert.equal(bastion.salvo,i%3)
 }
 assert.equal(bastion.ammo[1],45);assert(bastion.cool>first+.25);
 assert.equal(bastion.target,pilot);
 face(veil,3);bot(veil,.05);
 assert(veil.y>y);assert.equal(veil.strafe,-1);assert(veil.cool>first);
 for(const p of [ravager,bastion,veil]){
  p.armor=0;p.rush=1;p.salvo=2;
  spawn(p,starts[1]);assert.equal(p.rush,0);assert.equal(p.salvo,0);
  assert.equal(p.armor,botRoles[p.id].armor)
 }
 startMatch();room={};
 arena.roster('one',[]);
 const roster=arena.snapshot();
 assert.equal(new Set(roster.p.filter(row=>!row[1]).map(row=>row[2])).size,4);
 assert(arena.receive('one',roster));
 for(const p of players)assert.equal(p.armor,p.peer?25:botRoles[p.id].armor);
 console.log('Bot rush, flying volley, retreat, respawn and arena roles passed')
`);

require('./simulation.cjs')(`
 for(const skill of [0,1,2])for(let map=0;map<layouts.length;map++){
  opts.skill=skill;startMatch(map);
  const imp=players.find(p=>p.id===impId);
  assert.equal(players.length,5);
  assert(free(imp.x,imp.y)&&sight(me,imp));
  assert.equal(imp.hp,14);assert.equal(imp.armor,0);assert.equal(imp.immune,0);
  me.cool=0;shoot(me,atan2(imp.y-me.y,imp.x-me.x));
  assert.equal(me.kills,1);assert.equal(imp.hp,0);
  spawn(imp);assert.equal(imp.immune,0);assert.equal(imp.hp,14);
  players=[me,imp];
  for(const kind of ['a','w','h','i']){
   const item=drops.find(d=>d.k===kind);
   Object.assign(imp,{x:item.x,y:item.y,z:ground(item.x,item.y)});
   tick(.01);assert.equal(item.t,0);
   assert.equal(imp.hp,14);assert.equal(imp.armor,0);assert.equal(imp.owned,2)
  }
  damage(imp,me,power[1]);assert.equal(me.kills,2)
 }
 startMatch();room={};
 arena.roster('one',[['two',{suit:0,nickname:'IMP'}]]);
 const update=JSON.parse(JSON.stringify(arena.snapshot()));
 const row=update.p.find(r=>!r[1]&&r[6]===impTag);
 assert.equal(row[2],sentryId);assert.equal(row[7],'');
 assert(arena.receive('two',update));
 assert.equal(me.id,0);assert.equal(me.name,'IMP');
 assert.equal(players.find(p=>p.slot===row[0]).id,impId);
 row[6]=-1;
 assert(arena.receive('two',update));
 assert.equal(players.find(p=>p.slot===row[0]).id,sentryId);
 console.log('One-hit Imp on every map and skill, pickup limits, respawn and legacy skins passed')
`);

require('./simulation.cjs')(`
 startMatch();
 const imp=players[4];players=[me,imp];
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
  players=[me,hunter,decoy];clock=4;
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
for(let id=0;id<3;id++)require('./simulation.cjs')(`
 startMatch(${id});
 const hunter=players[2];players=[me,hunter];
 let checked=0;
 for(let x=1.5;x<N-1;x++)for(let y=1.5;y<N-1;y++){
  if(!free(x,y))continue;
  spawn(me,{x,y});spawn(hunter,starts[0]);
  for(let i=0;i<200;i++){
   bot(hunter,.05);
   assert(aloft(hunter)||free(hunter.x,hunter.y));
   if(dist(me,hunter)<3&&abs(me.z-hunter.z)<1.2&&sight(hunter,me))break;
   assert(i<199,layouts[mapId].name+' stranded above '+x+','+y)
  }
  checked++
 }
 console.log(layouts[mapId].name,'Bastion closed on all',checked,'open tiles')
`);
