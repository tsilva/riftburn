const simulate=require('./simulation.cjs');

simulate(`
 for(let map=0;map<layouts.length;map++){
  startMatch(map);
  const [pilot,a,b]=players;
  players=[pilot,a,b];pilot.immune=0;
  const remote=starts.filter(s=>dist(s,pilot)>14&&!sight(s,pilot));
  spawn(a,remote[0]);spawn(b,remote[1]);
  clock=1;patrolQuietLane();
  const scouts=[a,b].filter(p=>p.path.length);
  assert.equal(scouts.length,1);
  const scout=scouts[0];
  assert(!scout.target&&sight(scout.path.at(-1),pilot));
  // Neither damaged nor grappled monsters can be pulled away for a new rift.
  clock=4;a.hp--;pilot.hook=b;patrolQuietLane();
  assert(!a.dead&&!b.dead);
  pilot.hook=null;b.kills=3;
  patrolQuietLane();
  assert(!a.dead&&b.dead===riftTime&&b.rift.id===impId);
  assert(starts.includes(b.rift.point));
  assert(dist(b.rift.point,pilot)>=5&&dist(b.rift.point,pilot)<=10);
  assert.equal(b.kills,3);assert.equal(b.deaths,0);assert.equal(pilot.kills,0);
  a.hp=a.spawnHealth;clock+=.5;patrolQuietLane();assert(!a.dead);
  for(let f=0;f<22;f++)tick(1/30);
  assert(!b.dead&&b.kills===3&&b.hp===b.spawnHealth);
  assert.equal(players.length,3)
 }
 console.log('Quiet lanes get one patrol, then a warned return without a frag or extra enemy')
`);

simulate(`
 const availableTiers=()=>[...new Set(caches.filter(d=>!d.t).map(d=>rank(d.gun)))].sort();
 const stages=[[3,10,3],[4,25,7],[6,45,11],[5,70,15]];
 for(let map=0;map<layouts.length;map++){
  for(const online of [false,true]){
   room=null;startMatch(map);
   if(online){room={};arena.roster('host',[]);resetArena(map)}
   assert.deepEqual(availableTiers(),[2]);
   assert.equal(caches.filter(d=>!d.t).length,6);
   const bot=players.find(p=>!human(p));
   bot.id=ravagerId;bot.immune=0;
   damage(bot,me,500);damage(bot,me,500);
   assert.equal(me.gun,slots[2]);
   me.ammo[slots[2]]=capacities[slots[2]];
   dropFromEnemy(me,bot,{gear:true,supplies:false});
   assert.equal(enemyDrops.pop().gun,slots[2]);
   powerDrop={kind:'HASTE'};bot.id=skeletonId;
   const tiers=[2];
   for(const [tier,time,kills] of stages){
    if(online){secondsLeft=roundSeconds-time+1;me.kills=20;clock=100}
    else me.kills=kills-1;
    advanceWeapons();assert.deepEqual(availableTiers(),tiers);
    dropFromEnemy(me,bot,{gear:true,supplies:false});
    assert(tiers.includes(rank(enemyDrops.pop().gun)));
    for(let i=0;i<100;i++)assert(tiers.includes(rank(rollGun())));
    if(online)secondsLeft--;else me.kills++;
    advanceWeapons();tiers.push(tier);tiers.sort();
    assert.deepEqual(availableTiers(),tiers);
    assert.equal(caches.find(d=>rank(d.gun)===tier).outer,tier>=5);
    spawn(me);me.kills--;advanceWeapons();
    assert.deepEqual(availableTiers(),tiers)
   }
  }
  resetArena(map,45);assert.deepEqual(availableTiers(),[2,3,4,6]);
  resetArena(map);assert.deepEqual(availableTiers(),[2]);
  room=null;startMatch(map);clock=9.99;tick(.02);
  assert.deepEqual(availableTiers(),[2,3]);
  const shotgun=caches[1];shotgun.t=.01;const before={...shotgun};
  tick(.02);assert(dist(shotgun,before)>2.5&&rank(shotgun.gun)<=3)
 }
 console.log('Round time, offline frags, enemy gear, cache returns and late joins respect weapon progression')
`);

simulate(`
 const order=[2,3,4,6,5];
 const weights=[54,28,14,3,1];
 function draws(total,draw){
  const counts=order.map(()=>0);
  for(let i=0;i<total;i++)counts[order.indexOf(rank(draw(i+.5)))]++;
  return counts
 }
 startMatch();
 for(const [stage,time] of [0,10,25,45,70].entries()){
  clock=time;advanceWeapons();
  const expected=weights.map((n,i)=>i<=stage?n:0);
  const total=expected.reduce((a,b)=>a+b);
  assert.deepEqual(draws(total,rollGun),expected);
  assert.equal(rank(enemyGun(me,skeletonId,.9999)),order[stage]);
  assert.equal(rank(enemyGun(me,bastionId,.9999)),order[min(stage,3)])
 }
 for(const [id,total,counts] of [
  [veilId,54,[54,0,0,0,0]],
  [ravagerId,82,[54,28,0,0,0]],
  [bastionId,17,[0,0,14,3,0]],
  [skeletonId,18,[0,0,14,3,1]]
 ])assert.deepEqual(draws(total,n=>enemyGun(me,id,n/total)),counts);
 const times=order.map(t=>supplyDelay({k:'i',gun:slots[t]}));
 assert(times.every((delay,i)=>!i||delay>times[i-1]));
 me.ammo=capacities.slice();me.ammo[slots[5]]=0;
 assert.equal(enemyGun(me,skeletonId,0),slots[4]);
 assert.equal(enemyGun(me,bastionId,1-Number.EPSILON),slots[6]);
 me.ammo[slots[3]]=0;
 assert.equal(enemyGun(me,skeletonId,0),slots[3]);
 console.log('Cache and monster odds follow unlock order, with no promotion from full ammo')
`);

simulate(`
 for(let id=0;id<layouts.length;id++){
  room=null;startMatch(id);
  const early=players.slice(1,4).map(bot=>route(bot,me).length);
  assert(early.every(n=>n>0&&n<=12));
  for(const bot of players.slice(1)){
   assert.equal(walkCosts(me,true)[navIndex(bot)],route(bot,me).length)
  }
  const sites=new Set();
  for(let trial=0;trial<32;trial++){
   seed=51000+trial;resetLoot();
   const gun=caches[0],distance=route(me,gun).length;
   assert(distance>0&&distance<=8&&sight(me,gun));
   assert(abs(wrap(atan2(gun.y-me.y,gun.x-me.x)-me.angle))<.8);
   for(const d of caches)sites.add(navIndex(d))
  }
  assert(sites.size>40);
  room={privateMatch:true};me={x:N/2,y:N/2};players=[];
  arena.roster(null,Array.from({length:20},(_,i)=>['id'+i,{suit:i%4,nickname:'TEST'+i}]));
  resetArena(id);
  assert.equal(new Set(Array.from({length:32},(_,i)=>openingStart(i))).size,32);
  for(const p of players){
   assert(players.every(q=>q===p||dist(p,q)>=4||!sight(p,q)));
   for(const d of caches)assert.equal(walkCosts(p)[navIndex(d)],min(16,route(p,d).length))
  }
  let total=0,ready=0;
  for(let trial=0;trial<32;trial++){
   seed=51000+trial;resetLoot();
   for(const p of players){
    const cost=walkCosts(p);
    total+=min(...caches.map(d=>cost[navIndex(d)]))
    ready+=min(...caches.filter(d=>!d.t).map(d=>cost[navIndex(d)]))
   }
  }
  assert(total/(32*players.length)<7);
  assert(ready/(32*players.length)<10);
  // Respawning with the pistol should favor a ready upgrade over an
  // equally safe start next to a weapon that is still on cooldown.
  players=[players[0]];
  const all=starts;starts=[all[0],all[1]];
  for(const d of caches)d.t=5;
  const nearby=locations.find(d=>!travel[navIndex(d)]&&walkCosts(starts[1])[navIndex(d)]<8&&walkCosts(starts[0])[navIndex(d)]>=10);
  assert(nearby);
  assert.equal(spawnPoint(players[0],players[0].id,1),starts[0]);
  Object.assign(caches[0],nearby,{t:0});
  assert.equal(spawnPoint(players[0],players[0].id,1),starts[1]);
  // Avoid a heavy weapon within four steps, even if its start wins a tie.
  starts.reverse();
  const heavy=locations.find(d=>walkCosts(starts[0])[navIndex(d)]<=4&&walkCosts(starts[1])[navIndex(d)]>4);
  Object.assign(caches[0],heavy,{gun:slots[6]});
  assert.equal(spawnPoint(players[0],players[0].id,1),starts[1]);
  starts=all
 }
 console.log('Opening sightlines, upgrade distances, swarm routes and covered resupply passed')
`);

simulate(`
 for(const [id,tier] of [[ravagerId,3],[veilId,2]]){
  for(const auto of [0,1]){
   opts.autoEquip=auto;startMatch();clock=10;advanceWeapons();
   const q=players[1],gun=slots[tier];players=[me,q];
   spawn(me,{x:3.5,y:1.5});q.id=id;spawn(q,{x:5.5,y:1.5});
   q.immune=me.cool=0;q.armor=0;damage(q,me,99);
   shoot(me,0);assert(q.dead);
   assert.equal(me.gun,auto?gun:1);assert.equal(me.ammo[gun],packs[gun]);
   assert.equal(notice,'GOT '+weaponNames[gun]);
   me.ammo[gun]=1;selectGun(1);spawn(q,{x:5.5,y:1.5});q.immune=0;
   damage(q,me,300);damage(q,me,300);assert.equal(me.ammo[gun],1);
   spawn(me,{x:3.5,y:1.5});me.ammo[1]=1;me.cool=0;
   spawn(q,{x:5.5,y:1.5});q.immune=q.armor=0;damage(q,me,99);
   shoot(me,0);assert.equal(me.gun,gun);assert.equal(me.ammo[1],0)
  }
 }
 startMatch();room={};arena.roster('host',[]);secondsLeft=110;advanceWeapons();
 const q=players.find(p=>!human(p));q.id=ravagerId;q.immune=0;
 damage(q,me,300);damage(q,me,300);assert(available(me,slots[3]));
 assert(!enemyDrops.some(d=>d.k==='w'));
 console.log('Pistol finishers respect auto equip, the last shot and one upgrade in either mode')
`);

simulate(`
 for(let id=0;id<layouts.length;id++){
  room=null;startMatch(id);players=[me];
  const near=locations.find(d=>dist(me,d)>=4&&dist(me,d)<=9&&sight(me,d));
  const far=locations.find(d=>dist(me,d)>15);
  assert(near&&far);assert.equal(powerLocation([far,near]),near);
  room={privateMatch:true};arena.roster('host',[['second',{suit:1}]]);
  const other=players.find(p=>p.peer==='second');
  Object.assign(other,starts[1]);
  const shared=locations.find(d=>[me,other].every(p=>dist(p,d)>=4&&dist(p,d)<=11));
  assert(shared);assert.equal(powerLocation([far,shared]),shared);
  assert.equal(powerLocation([far]),far);
  const spot=spawnPoint(me,me.id,2);
  assert(dist(spot,other)>=6&&dist(spot,other)<=11&&!sight(other,spot));
 }
 console.log('Visible solo powers, contested private drops and covered small-room respawns passed')
`);

simulate(`
 // These center shots originally hit on Pulse in just one direction.
 const corners=[[[0,3],[1,2],[18,24],[26,1],[26,2],[31,21]],
   [[14,20],[19,28],[24,1],[24,2],[24,18],[26,29],[0,2],[11,25]],[[3,10],[3,9],[9,18]]];
 for(let m=0;m<3;m++){
  startMatch(m);
  const target=players[1];target.peer='peer';target.id=0;players=[me,target];
  for(let i=0;i<starts.length;i++)for(let j=i+1;j<starts.length;j++){
   const a=starts[i];
   for(const delta of [0,.001,-.001]){
    const b={x:starts[j].x+delta,y:starts[j].y};
    assert.equal(sight(a,b),sight(b,a),layouts[m].name+' '+i+' '+j)
   }
  }
  for(const [a,b] of corners[m])for(const [i,j] of [[a,b],[b,a]])for(const gun of [1,3]){
   spawn(me,starts[i]);spawn(target,starts[j]);
   if(gun===3)takeWeapon(me,3);me.cool=target.immune=0;me.gun=gun;
   look=(target.z-me.z)/dist(me,target);
   shoot(me,atan2(target.y-me.y,target.x-me.x));advanceRails(1);
   const inRange=hypot(dist(me,target),target.z-me.z)<=weaponRange[gun];
   // The pulpit, northern shelf and service roof now block these angles.
   const screened=m===0?b===2&&(a===1||a===26):m===1?a===24:a===3&&b===10;
   if(screened)assert(!sight(me,target));
   assert.equal(125-target.hp-target.armor,inRange&&!screened?power[gun]:0)
  }
 }
 startMatch(0);
 assert.equal(route({x:30.5,y:31.5},{x:25.5,y:26.5}).length,10);
 for(const p of starts.slice(0,4))assert(drops.filter(d=>d.k==='a').every(d=>route(p,d).length>=3));
 startMatch(2);
 const path=route({x:6.5,y:21.5},{x:10.5,y:21.5});
 assert.equal(path.length,4);
 spawn(me,{x:6.5,y:21.5});me.angle=0;
 for(let f=0;f<77;f++){drive(me,1/90,1,0,false);gravity(me,1/90)}
 assert(me.x>9.5&&me.z===.72&&!me.air);
 console.log('Reversible corner fire, vest placement and walking shortcuts passed')
`);

simulate(`
 for(const skill of [0,1,2]){
  opts.skill=skill;startMatch();const bot=players[1];
  me.kills=3;me.immune=0;clock=2;
  const life=()=>{bot.dead=.001;tick(.002);return bot.id};
  assert.equal(life(),skill?ravagerId:impId);
  me.kills=4;assert.equal(life(),veilId);
  me.kills=7;me.immune=1;assert.equal(life(),ravagerId);
  me.immune=0;
  const elite=skill===2?skeletonId:bastionId;
  assert.equal(life(),skill?elite:ravagerId);
  if(skill){
   assert(alertText.includes(combatName(bot)));
   assert.equal(life(),ravagerId)
  }
  me.kills=8;
  for(const p of players.slice(2)){
   assert.equal(reinforcement(p),p.slot<=skill+1?veilId:impId)
  }
  const name=seatName(bot);
  bot.kills=limit-2;me.immune=0;me.hp=1;damage(me,bot,30);
  assert.equal(bot.kills,limit-1);assert.equal(standings()[0],bot);
  assert.equal(alertText,'MATCH POINT / '+name);
  assert.equal(standings().length,8);
  startMatch();assert(!matchPoint&&!alertText&&introduced.size===1)
 }
 me.kills=8;me.immune=0;room={};assert.equal(reinforcement(players[1]),impId);
 room=null;startMatch();clock=4;me.cool=0;me.gun=1;
 shoot(me,0);const location={...lastShot};me.x=10.5;
 const [a,b]=players.slice(1);
 Object.assign(a,{x:13.5,y:25.5,quietSince:0});investigate(a);investigate(b);
 assert.equal(investigator,a);assert(a.path.length>0&&a.path.length<=6);
 assert(!b.path.length);assert.equal(location.x,lastShot.x);
 clock+=11;investigate(a);assert(!investigator&&!lastShot&&!a.path.length);
 console.log('Score milestones, mode boundaries, stable rivals and one bounded gunfire response passed')
`);

simulate(`
 startMatch();players=[me,players[1]];
 const q=players[1];q.peer='peer';q.id=0;
 spawn(me,{x:3.5,y:1.5});spawn(q,{x:5.5,y:1.5});q.immune=0;
 me.gun=0;me.ammo[0]=2;me.owned|=1;
 for(let i=0;i<2;i++){me.cool=0;shoot(me,0);if(!i)assert.equal(q.hp,46)}
 assert(q.dead&&me.humanFrags===1);
 const item={x:4.6,y:1.5,until:10,k:'h'};
 assert(inReach(me,item)&&!inReach(me,{...item,until:undefined}));
 assert(!inReach(me,{...item,x:4.7}));
 const corner={x:3.75,y:4.4,until:10,k:'h'};
 Object.assign(me,{x:4.4,y:3.75});
 assert(free(me.x,me.y)&&free(corner.x,corner.y)&&dist(me,corner)<1.15);
 assert(!sight(me,corner)&&!inReach(me,corner));
 startMatch();opts.autoEquip=0;takeWeapon(me,5);
 assert.equal(me.gun,1);assert(available(me,5));
 me.gun=fang;me.ammo.fill(0);takeWeapon(me,0);assert.equal(me.gun,0);
 startMatch();room={};arena.roster('self',[['peer',{suit:2,nickname:'RED'}]]);
 const remotePlayer=players.find(p=>p.peer==='peer'),opponent=players.find(p=>!human(p));
 assert.equal(seatName(opponent),'BOT 3');
 opponent.kills=3;assert.equal(rankedPlayers()[0],opponent);
 assert.deepEqual(standings(),[me,remotePlayer]);
 arena.input('peer',[0,0,0,0,0,1+manualPickupBit,0,0]);
 takeWeapon(remotePlayer,5);assert.equal(remotePlayer.gun,1);assert.equal(remotePlayer.cmd[5],1);
 opponent.immune=me.immune=0;
 damage(opponent,remotePlayer,500);damage(opponent,remotePlayer,500);me.hp=50;damage(me,remotePlayer,500);
 finishArena();const snap=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(!arena.receive('peer',{...snap,split:[[remotePlayer.slot,-1,0]]}));
 assert(!arena.receive('peer',{...snap,rushing:[remotePlayer.slot]}));
 assert(arena.receive('peer',snap));
 assert.equal(seatName(winner),'RED');assert.deepEqual(standings().map(p=>p.peer),['peer','self']);
 assert.equal(me.humanFrags,1);assert.equal(me.botFrags,1);
 assert.equal(arena.controls()[5],1+manualPickupBit);
 resetArena();assert.equal(me.humanFrags+me.botFrags,0);
 console.log('Scatter, clear pickup paths, optional equipping and personal online score breakdown passed')
`);

simulate(`
 // Exercise the server roster, including peers added together mid-round.
 preparePlayer(0);room={};me={x:N/2,y:N/2};players=[];
 const roster=n=>arena.roster(null,Array.from({length:n},(_,i)=>['id'+i,{suit:i%4}]));
 const check=(p,hp,armor)=>{
  assert.equal(p.hp,hp);assert.equal(p.armor,armor);
  assert.equal(p.immune,2.5);assert.equal(p.ammo[3],0);assert.equal(p.owned,2);assert.equal(p.gun,1)
 };
 roster(8);resetArena();
 for(const p of players)check(p,100,25);
 const [pilot,a,b]=players;
 pilot.immune=0;assert.equal(spawnGuard(pilot),0);
 clock=1;pilot.hp=65;roster(16);
 assert.equal(pilot.hp,65);
 assert(Math.abs(playerRespawnDelay()-1.4714)<.0001);
 for(const p of players.slice(8))check(p,116,33);
 players[8].immune=0;assert.equal(spawnGuard(players[8]),.5);
 roster(20);assert(Math.abs(playerRespawnDelay()-.9571)<.0001);
 roster(22);assert.equal(playerRespawnDelay(),.775);
 roster(24);assert.equal(playerRespawnDelay(),.75);
 roster(28);assert.equal(playerRespawnDelay(),.7);
 roster(32);
 for(const p of players.slice(28))check(p,150,50);
 resetArena();
 for(const p of players)check(p,150,50);
 const pack={k:'h'};
 assert(!takeSupply(pilot,pack));assert.equal(pilot.hp,150);
 damage(pilot,a,220);assert.equal(pilot.hp,150);
 pilot.cool=0;pilot.gun=1;shoot(pilot,0);assert.equal(pilot.immune,0);
 assert.equal(spawnGuard(pilot),.75);
 damage(pilot,a,120);assert.equal(pilot.hp+pilot.armor,170);
 pilot.immune=-2.5;pilot.cool=0;shoot(pilot,0);
 assert.equal(spawnGuard(pilot),.375); // firing again never refreshes it
 damage(pilot,b,80);assert.equal(pilot.hp+pilot.armor,120);
 damage(pilot,pilot,20);assert.equal(pilot.hp+pilot.armor,100);
 // At four seconds the remaining 15% still cushions a second attacker.
 pilot.immune=-4;damage(pilot,b,100);assert.equal(pilot.hp+pilot.armor,15);
 spawn(pilot);pilot.immune=.01;tick(.01);
 assert.equal(spawnGuard(pilot),.75);
 damage(pilot,a,40,true);assert.equal(pilot.hp+pilot.armor,185); // Guard also absorbs Berserk
 pilot.hp=1;damage(pilot,a,100,true);assert.equal(pilot.dead,.7);
 for(let i=0;i<62;i++)tick(1/90);
 assert(pilot.dead>0);tick(1/90);tick(1/90);
 assert(!pilot.dead&&pilot.immune>2.47);
 pilot.immune=-5;
 assert.equal(spawnGuard(pilot),0);
 // Check the original health and armor breakpoints outside the guard.
 damage(pilot,a,120);damage(pilot,b,14);assert.equal(pilot.hp,66);
 assert(takeSupply(pilot,pack));assert.equal(pilot.hp,100);
 spawn(pilot);check(pilot,150,50);
 pilot.immune=-5;damage(pilot,a,220);assert.equal(pilot.hp,10);damage(pilot,a,10);assert.equal(pilot.dead,.7);
 roster(8);pilot.dead=.001;tick(.01);check(pilot,100,25);
 pilot.immune=0;damage(pilot,a,220);assert.equal(pilot.hp,10);damage(pilot,a,10);assert.equal(pilot.dead,1.65);
 console.log('Crowded starts, late joins, crossfire, healing and respawns passed')
`);

simulate(`
 preparePlayer(0);room={ready:true};me={x:N/2,y:N/2};players=[];
 arena.roster(null,Array.from({length:20},(_,i)=>['id'+i,{suit:i%4}]));
 resetArena();
 const [pilot,a,b]=players;
 pilot.immune=.005;a.immune=-2.5;b.immune=-5;
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 const before=snap();
 tick(.01);
 const after=snap();
 assert(arena.receive('id0',before));
 assert.equal(spawnGuard(me),0);
 assert.equal(spawnGuard(players[1]),.375);
 assert.equal(spawnGuard(players[2]),0);
 assert(arena.receive('id0',after));
 assert(spawnGuard(me)>.74&&spawnGuard(me)<.75);
 assert(spawnGuard(players[1])<.375);
 console.log('Shield expiry and fading Guard agree across arena snapshots')
`);

simulate(`
 preparePlayer(0);room={ready:true};me={x:N/2,y:N/2};players=[];
 const roster=n=>arena.roster(null,Array.from({length:n},(_,i)=>['id'+i,{suit:i%4}]));
 roster(8);resetArena();
 const [pilot,a,b,c]=players;
 a.immune=-5;damage(a,pilot,100);
 assert.equal(pilot.recovery,0);assert.equal(arena.snapshot().recovery,undefined);
 roster(32);resetArena();
 pilot.immune=-5;pilot.hp=20;pilot.armor=0;
 damage(a,pilot,100);damage(pilot,pilot,5);
 assert.equal(pilot.recovery,0);assert.equal(pilot.hp,15);
 a.immune=0;damage(a,pilot,120);assert.equal(pilot.recovery,30);
 // Count armor lost but exclude overkill and Berserk damage.
 b.immune=-5;b.hp=10;b.armor=5;damage(b,pilot,220);
 assert.equal(pilot.recovery,45);
 damage(c,pilot,1,true);assert.equal(pilot.recovery,45);
 a.immune=-5;damage(a,pilot,154);assert.equal(pilot.recovery,199);
 assert.equal(pilot.hp,15);
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 const before=snap();
 damage(a,pilot,1);assert(!a.dead);
 assert.equal(pilot.hp,150);assert.equal(pilot.armor,0);
 assert.equal(pilot.recovery,200);assert.equal(pilot.immune,-5);
 const after=snap();
 pilot.hp=40;damage(a,pilot,99);assert.equal(pilot.hp,40);
 launchRail(pilot,0,0,0);
 const bolt=rails.pop();
 damage(pilot,players[4],100);assert(pilot.dead);
 players[5].immune=-5;
 damage(players[5],pilot,100,false,bolt);
 assert.equal(pilot.recovery,200);
 spawn(pilot);assert.equal(pilot.recovery,0);
 damage(players[5],pilot,50,false,bolt);assert.equal(pilot.recovery,0);
 // Mid-sized rooms grant less health and roster changes never lift the life cap.
 roster(19);resetArena();pilot.hp=15;a.immune=-5;b.immune=-5;
 damage(a,pilot,100);damage(b,pilot,100);assert.equal(pilot.hp,15);
 assert.equal(pilot.recovery,0);assert.equal(arena.snapshot().recovery,undefined);
 roster(20);resetArena();pilot.hp=15;a.immune=-5;b.immune=-5;
 damage(a,pilot,100);roster(19);
 damage(b,pilot,10);assert.equal(pilot.recovery,100);
 roster(20);damage(b,pilot,100);assert.equal(pilot.hp,90);
 spawn(pilot);pilot.hp=50;roster(32);
 players[6].immune=-5;players[7].immune=-5;
 damage(players[6],pilot,100);damage(players[7],pilot,100);
 assert.equal(pilot.hp,126);
 assert(arena.receive('id0',before));assert.equal(me.recovery,199);
 for(const bad of [[],[201,...before.recovery.slice(1)],[.5,...before.recovery.slice(1)]]){
  assert(!arena.receive('id0',{...after,recovery:bad}));assert.equal(me.recovery,199)
 }
 assert(arena.receive('id0',after));assert.equal(me.hp,150);assert.equal(me.recovery,200);
 assert.equal(notice,'SECOND WIND +135');
 assert(arena.receive('id0',{...after,recovery:undefined}));
 assert.equal(me.recovery,undefined);
 console.log('Second Wind damage accounting, once-per-life recovery and snapshots passed')
`);

simulate(`
 preparePlayer(0);room={};me={x:N/2,y:N/2};players=[];
 const roster=n=>arena.roster(null,Array.from({length:n},(_,i)=>['id'+i,{suit:i%4,nickname:'TEST'+i}]));
 const snapshots=[];
 roster(27);resetArena();assert(!activeLevel.crowded);
 clock=1;roster(32);assert(!activeLevel.crowded);
 for(let id=0;id<2;id++){
  if(!id)roundId=0;
  roster(id?28:32);resetArena();
  assert.equal(mapId,id);assert(activeLevel.crowded);
  const normal=prepareMap(id),layout=layouts[id];
  for(const [x,y] of layout.pillars){
   assert.equal(normal.map[y][x],'.');assert(wall(x,y));
   assert(!travel[x+y*N]);assert(!locations.some(p=>p.x===x+.5&&p.y===y+.5))
  }
  for(const pt of starts){
   const p={};spawn(p,pt);
   assert(free(p.x,p.y)&&free(p.x+cos(p.angle)*1.25,p.y+sin(p.angle)*1.25,.1))
  }
  for(const d of drops)assert(free(d.x,d.y));
  for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){
   const pt={x:x+.5,y:y+.5};
   if(wall(x,y)||!dist(pt,starts[0]))continue;
   assert(route(starts[0],pt).length&&route(pt,starts[0]).length,layout.name+' '+x+','+y)
  }
  const [pilot,...rivals]=players;
  // Isolate an inner start that wins on distance and a clear outer one.
  const all=starts;starts=[all[0],all[4]];
  for(const p of rivals)Object.assign(p,all[1]);
  spawn(pilot,undefined,27);assert.equal(dist(pilot,all[0]),0);
  spawn(pilot,undefined,28);assert.equal(dist(pilot,all[4]),0);
  starts=all;
  for(const p of rivals){p.x=N/2;p.y=N/2}
  spawn(pilot);
  assert(max(abs(pilot.x-N/2),abs(pilot.y-N/2))>=14);
  // Occupied perimeter starts must lose priority.
  starts.filter(p=>max(abs(p.x-N/2),abs(p.y-N/2))>=14)
    .forEach((pt,i)=>Object.assign(rivals[i],pt));
  spawn(pilot);assert(rivals.every(p=>dist(p,pilot)>=3));
  clock=1;roster(8);assert(activeLevel.crowded);
  const [x,y]=layout.pillars[0];
  Object.assign(pilot,{x:x+.5,y:y+.5,z:surfaceZ(x+.5,y+.5)});
  snapshots.push(JSON.parse(JSON.stringify(arena.snapshot())))
 }
 roster(32);resetArena();assert.equal(mapId,2);assert(!activeLevel.crowded);
 for(const s of snapshots){
  activateMap(s.m);const original=activeLevel;
  assert(!arena.receive('id0',{...s,crowded:1}));
  assert(!arena.receive('id0',{...s,m:2}));
  const [slot,x,y]=s.elevated[0];
  // A floor-level player inside a new pillar is invalid, even while the
  // receiver is still on the standard layout.
  assert(!arena.receive('id0',{...s,elevated:[[slot,x,y,ground(x,y)]]}));
  assert.equal(activeLevel,original);
  assert(arena.receive('id0',s));assert(activeLevel.crowded);
  assert(wall(me.x,me.y));assert.equal(me.z,standingZ(me.x,me.y));
  assert(arena.receive('id0',{...s,crowded:undefined,elevated:[]}));
  assert.equal(activeLevel,original)
 }
 console.log('Crowded cover, navigation, spawn spacing and late join snapshots passed')
`);

require('./simulation.cjs')(`
 startMatch();room={};
 arena.roster('self',[['pilot:1',{suit:1,nickname:'RUBY'}]]);
 const rival=players.find(aiPilot),monster=players.find(p=>!human(p));
 monster.kills=20;
 me.kills=rival.kills=4;
 finishArena();assert.equal(winner,null);assert.equal(champion,null);
 me.deaths=1;
 finishArena();assert.equal(winner,rival);assert.equal(champion,'RUBY');
 me.kills=5;
 finishArena();assert.equal(winner,me);
 console.log('Online winners and ties use only the displayed pilots')
`);
