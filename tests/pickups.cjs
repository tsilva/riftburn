require('./simulation.cjs')(`
 startMatch();
 const fresh=p=>{
  assert.equal(rank(p.gun),1);
  assert.equal(p.owned,2);
  assert.deepEqual(p.ammo,[0,48,0,0,0,0])
 };
 players.forEach(fresh);
 clock=70;advanceWeapons();
 const counts=[0,0,0,0,0,0];
 for(let n=0;n<100;n++)counts[rank(rollGun(n+.5))-1]++;
 assert.deepEqual(counts,[0,54,28,14,1,3]);
 for(let i=1;i<6;i++){
  const k=ranks[i],prev=ranks[i-1];
  assert(power[k]>power[prev]);
  assert(power[k]/cooldown[k]>power[prev]/cooldown[prev]);
  selectGun(k);assert.equal(me.gun,1);
 }
 assert(!replenish(me,3));takeWeapon(me,3);me.ammo[3]=1;me.cool=0;shoot(me,me.angle);
 assert.equal(me.gun,1);assert.equal(me.ammo[1],48);
 me.ammo[1]=24;assert(replenish(me,1));assert.equal(me.ammo[3],0);
 assert(replenish(me,3));assert.equal(me.ammo[3],2);
 selectGun(3);assert.equal(me.gun,3);assert.equal(me.ammo[1],48);
 const remaining=players;players=[me];
 const vest=drops.find(d=>d.k==='a'&&d.y===inset+18.5);
 Object.assign(me,{x:vest.x,y:vest.y-.7,z:ground(vest.x,vest.y)});
 tick(.01);assert.equal(me.armor,75);assert.equal(notice,'ARMOR +50');
 tick(.01);assert.equal(me.armor,75);
 vest.t=0;me.z=.92;me.air=true;tick(.01);assert.equal(me.armor,125);
 vest.t=0;me.z=0;me.air=false;me.armor=180;tick(.01);
 assert.equal(me.armor,200);assert.equal(notice,'ARMOR +20');
 vest.t=0;tick(.01);assert.equal(vest.t,0);assert.equal(me.armor,200);
 spawn(me,starts[0]);assert.equal(me.armor,25);
 for(let i=1;i<6;i++){
  const k=ranks[i],d=caches[0];d.gun=k;d.t=0;
  Object.assign(me,{x:d.x,y:d.y,z:ground(d.x,d.y),vx:0,vy:0,air:false});
  tick(.01);assert.equal(me.gun,k);assert(me.owned&(1<<k));assert(me.ammo[k]>0);
  assert(d.t>=6&&d.t<10);
  selectGun(1);assert.equal(me.gun,1);
  me.ammo[k]=1;takeWeapon(me,k);assert.equal(me.gun,1);
  const old={...d};d.t=.01;tick(.02);assert(dist(old,d)>2.5);
 }
 players=remaining;
 spawn(me);fresh(me);
 const positions=new Set();
 for(let i=0;i<100;i++){
  resetLoot();assert.equal(caches.length,10);
  const court=caches.filter(d=>!d.outer),wings=caches.filter(d=>d.outer);
  for(const tier of [2,3,4])assert(court.some(d=>rank(d.gun)===tier));
  for(const tier of [5,6])assert(wings.some(d=>rank(d.gun)===tier&&!d.t));
  assert.equal(caches.filter(d=>max(abs(d.x-N/2),abs(d.y-N/2))>=10).length,6);
  for(const d of caches){
   assert(free(d.x,d.y));assert(!steps[indexAt(d.x,d.y)]);
   assert(starts.every(p=>dist(p,d)>1.65));assert(caches.every(q=>q===d||dist(d,q)>4));
   positions.add(d.x+','+d.y)
  }
 }
 assert(positions.size>40);
 arena.roster('host',[['second',{suit:2}]]);
 const other=players.find(p=>p.peer==='second');fresh(other);
 const snap=JSON.parse(JSON.stringify(arena.snapshot()));
 resetLoot();assert(arena.receive('second',snap));
 assert.deepEqual(arena.snapshot().loot,snap.loot);
 assert.deepEqual(arena.snapshot().moreLoot,snap.moreLoot);
 assert.equal(snap.loot.length+snap.moreLoot.length,10);
 assert(!arena.receive('second',{...snap,moreLoot:[[0,0,6,0]]}));
 const legacy={...snap};delete legacy.moreLoot;
 assert(arena.receive('second',legacy));assert(caches.slice(3).every(d=>d.t>0));
 const row=snap.p.find(p=>p[1]==='second');
 row[3][packed.indexOf('armor')]=75;
 assert(arena.receive('second',snap));assert.equal(me.armor,75);
 assert.equal(notice,'ARMOR +50');assert(flash>0);
 assert(!arena.receive('second',{...snap,loot:[[0,0,6]]}));
 console.log('Spawn loadout, ammo locks, rarity weights, growing damage, auto-equip and shared crate positions passed')
`);

require('./simulation.cjs')(`
 startMatch();players=[me];me.owned=63;
 assert.equal(rank(fang),0);
 // Fire the last round of each gun, including the projectile and lightning paths.
 for(const [i,k] of ranks.entries()){
  me.gun=k;me.cool=0;me.ammo=capacities.slice();me.ammo[k]=1;
  shoot(me,me.angle);
  assert.equal(me.ammo[k],0);
  assert.equal(me.gun,ranks[(i+1)%6]);
  assert.equal(visibleGun(me),k);
  assert.equal(me.ready[k],clock+cooldown[k]);
  assert.equal(me.cool,max(.105,me.ready[me.gun]-clock));
  assert.equal(me.ammo[me.gun],capacities[me.gun]);
 }
 assert.equal(rails.length,1);assert.equal(orbs.length,1);
 me.ammo.fill(0);me.ammo[3]=me.ammo[1]=me.ammo[4]=1;
 me.gun=3;me.cool=0;
 trigger(me,1.2,true,false);assert.equal(me.charge,1.2);
 trigger(me,.01,false,false);
 assert.equal(rails.at(-1).charge,1);assert.equal(me.charge,0);
 assert.equal(me.gun,1);assert.equal(me.ammo[1],1);
 me.cool=0;shoot(me,0);assert.equal(me.gun,4);
 me.cool=0;shoot(me,0);assert.equal(me.gun,fang);
 assert(me.ammo.every(n=>n===0));
 cycleWeapon(1);assert.equal(me.gun,fang);
 assert(replenish(me,1));assert.equal(me.gun,1);
 assert(replenish(me,2));assert.equal(me.gun,1);
 cycleWeapon(-1);assert.equal(me.gun,fang);
 cycleWeapon(-1);assert.equal(me.gun,2);
 cycleWeapon(1);assert.equal(me.gun,fang);
 // Manual selection survives duplicate pickups while a gun is loaded.
 takeWeapon(me,3);assert.equal(me.gun,fang);
 me.ammo.fill(0);takeWeapon(me,3);assert.equal(me.gun,3);
 selectGun(fang);spawn(me);assert.equal(me.gun,1);
 console.log('Final shots cycle forward, wrap, fall back to Fang and recover on resupply')
`);

require('./simulation.cjs')(`
 startMatch();
 const [,near,far]=players;players=[me,far,near];
 const x=10.5+inset,y=15.5+inset;
 spawn(me,{x,y});selectGun(fang);
 const place=(p,dx,dy,z=0)=>Object.assign(p,{x:x+dx,y:y+dy,z:me.z+z,hp:100,armor:0,immune:0});
 place(near,.25,.7);place(far,0,1.2);
 const ammo=me.ammo.slice(),slash=()=>{me.cool=0;shoot(me,Math.PI/2)};
 slash();assert.equal(near.hp,55);assert.equal(far.hp,100);
 assert.equal(me.immune,0);assert.equal(me.cool,.46);
 shoot(me,Math.PI/2);assert.equal(near.hp,55);
 assert.deepEqual(me.ammo,ammo);assert(!orbs.length&&!rails.length);
 players=[me,near];
 for(const [dx,dy,z] of [[0,-.7,0],[1,.3,0],[0,1.5,0],[0,.8,.9]]){
  place(near,dx,dy,z);slash();assert.equal(near.hp,100)
 }
 place(near,0,.8);near.immune=1;slash();assert.equal(near.hp,100);
 near.immune=0;near.hp=45;slash();assert(near.dead);assert.equal(me.kills,1);
 assert.deepEqual(me.ammo,ammo);
 // Both stand within reach, on opposite sides of the same solid corner.
 spawn(me,{x:18.68,y:3.5});spawn(near,{x:19.5,y:2.68});
 near.immune=near.armor=0;near.hp=100;
 assert(dist(me,near)<1.35&&!sight(me,near));
 selectGun(fang);me.cool=0;shoot(me,-Math.PI/4);assert.equal(near.hp,100);
 console.log('Fang hits only the nearest exposed opponent in reach and respects shield and recovery')
`);

require('./simulation.cjs')(`
 for(const id of [0,1,2]){
  startMatch(id);players=[me];
  const stations=drops.filter(d=>d.k==='i');
  assert.equal(stations.length,[20,20,23][id]);
  for(const k of ranks){
   const group=stations.filter(d=>d.gun===k);
   const outer=d=>max(abs(d.x-N/2),abs(d.y-N/2))>=10;
   assert(group.some(outer)&&group.some(d=>!outer(d)));
   if(k===1||k===3)for(const p of starts)assert(group.some(d=>route(p,d).length<=24));
   for(const d of group){
    assert(free(d.x,d.y));assert(route(starts[0],d).length||!dist(starts[0],d));
    spawn(me,{x:d.x,y:d.y});me.owned=63;me.ammo=capacities.slice();
    tick(.01);assert.equal(d.t,0);
    me.owned&=~(1<<k);me.ammo[k]=0;tick(.01);assert.equal(d.t,0);assert.equal(me.ammo[k],0);
    me.owned=63;me.gun=fang;me.ammo.fill(0);tick(.01);
    const expected=[0,0,0,0,0,0];expected[k]=[3,24,1,2,3,16][k];
    assert.deepEqual(me.ammo,expected);assert.equal(me.gun,k);
    assert.equal(notice,weaponNames[k]+' +'+expected[k]);assert(d.t>0);
    d.t=.001;me.ammo[k]=capacities[k]-1;tick(.01);
    assert.equal(me.ammo[k],capacities[k]);assert.equal(notice,weaponNames[k]+' +1')
   }
  }
 }
 console.log('All 63 ammo stations cover the court and wings, respect ownership and refill one gun')
`);

require('./simulation.cjs')(`
 startMatch();room={};arena.roster('host',[['second',{suit:2}]]);
 const other=players.find(p=>p.peer==='second');
 const d=drops.find(d=>d.k==='i'&&d.gun===3);
 spawn(other,{x:d.x,y:d.y});takeWeapon(other,3);other.ammo[3]=0;other.gun=1;
 const before=JSON.parse(JSON.stringify(arena.snapshot()));
 tick(.01);const after=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(arena.receive('second',before));assert.equal(me.ammo[3],0);assert.equal(d.t,0);
 assert(arena.receive('second',after));assert.equal(me.ammo[3],2);assert.equal(d.gun,3);
 assert.equal(notice,'KINGSLAYER +2');assert(d.t>0);assert.equal(me.gun,1);
 console.log('Remote ammo, cooldown and pickup notice agree with the shared arena')
`);

require('./simulation.cjs')(`
 startMatch();
 const odds=()=>{
  const counts={none:0,h:0,i:0};
  for(let i=0;i<10000;i++){
   const d=enemyReward(me,(i+.5)/10000);
   counts[d?.k??'none']++;
   if(d?.k==='i')assert(needsAmmo(me,d.gun))
  }
  return counts
 };
 assert.equal(odds().i,0);takeWeapon(me,3);me.gun=1;me.ammo[3]=2;
 assert.equal(odds().i,648);
 me.ammo[3]=capacities[3];
 assert.deepEqual(odds(),{none:10000,h:0,i:0});
 me.hp=60;assert.equal(odds().h,1375);
 me.hp=20;assert.equal(odds().h,5500);
 me.hp=100;me.ammo[3]=0;assert.equal(odds().i,1800);
 me.ammo[1]=5;assert(odds().i>3000);
 me.ammo.fill(0);me.gun=fang;assert.equal(odds().i,5200);
 assert.equal(enemyReward(me,.3).gun,1);
 me.hp=15;const both=odds();
 assert.equal(both.none,3500);assert(both.h>both.i&&both.i>3000);
 me.hp=100;me.owned=63;
 for(const k of ranks){
  me.ammo=capacities.slice();me.ammo[k]=0;
  assert.equal(enemyReward(me,.1).gun,k);
  assert(takeSupply(me,{k:'i',gun:k,until:10}));
  assert.equal(me.ammo[k],Math.ceil(refills[k]/2))
 }
 me.gun=3;me.ammo=capacities.slice();me.ammo[3]=me.ammo[1]=0;
 assert.equal(enemyReward(me,.08).gun,3);
 console.log('Enemy drops scale with missing health and ammunition and favor the equipped gun')
`);

require('./simulation.cjs')(`
 for(const online of [false,true]){
  room=null;startMatch();
  if(online){room={};arena.roster('host',[])}
  const enemy=players.find(p=>!human(p));
  // A roll that misses every ordinary drop still pays out on elite kills.
  Math.random=()=>.99;
  for(const id of [bastionId,skeletonId]){
   enemy.id=id;me.hp=100;me.ammo[1]=capacities[1];
   dropFromEnemy(me,enemy);assert.equal(enemyDrops.length,0);
   me.hp=75;dropFromEnemy(me,enemy);assert.equal(enemyDrops.pop().k,'h');
   me.hp=100;me.ammo[1]--;dropFromEnemy(me,enemy);
   assert.equal(enemyDrops.pop().gun,1);
   enemy.id=ravagerId;dropFromEnemy(me,enemy);assert.equal(enemyDrops.length,0)
  }
 }
 console.log('Elite rewards cover missing supplies in solo and online play')
`);

require('./simulation.cjs')(`
 const roll=enemyReward;enemyReward=p=>roll(p,0);
 for(const id of [0,1,2]){
  startMatch(id);const [pilot,enemy,rival]=players;
  players=[me,enemy,rival];me.hp=20;
  const spot=starts[2];
  spawn(enemy,spot);damage(enemy,me,300);damage(enemy,me,300);
  assert.equal(enemyDrops.length,1);assert.equal(enemyDrops[0].k,'h');
  assert.equal(dist(enemyDrops[0],spot),0);assert.equal(me.hp,20);
  rival.id=veilId;spawn(rival,spot);rival.hp=25;tick(.01);
  assert.equal(rival.hp,25);assert.equal(enemyDrops.length,1);
  players=[me];spawn(me,spot);tick(.01);assert.equal(enemyDrops.length,1);
  me.hp=35;tick(.01);assert.equal(me.hp,55);assert.equal(notice,'HEALTH +20');
  assert(!enemyDrops.length);tick(.01);assert.equal(me.hp,55);
  me.hp=100;me.ammo.fill(0);me.gun=fang;
  enemy.id=bastionId;spawn(enemy,starts[3]);enemy.immune=0;
  // A rocket in flight still earns a normal drop after auto-switching to Fang.
  damage(enemy,me,300,false,{gun:2});
  Object.assign(enemy,{x:1.5,y:.5,z:8});damage(enemy,me,300,false,{owner:me,life:me.deaths,gun:2});
  const d=enemyDrops[0];assert(free(d.x,d.y));assert.equal(d.gun,1);
  assert(!travel[floor(d.x)+N*floor(d.y)]);
  Object.assign(me,{x:d.x,y:d.y,z:ground(d.x,d.y)});tick(.01);
  assert.equal(me.gun,1);assert.equal(me.ammo[1],12);assert(!enemyDrops.length);
  me.hp=20;
  for(const tile of travel.filter(Boolean)){
   dropFromEnemy(me,tile);
   const item=enemyDrops.at(-1);
   assert(free(item.x,item.y));assert(!travel[floor(item.x)+N*floor(item.y)])
  }
  assert(enemyDrops.length<=enemyDropLimit);
  clock+=enemyDropLife;tick(.01);assert(!enemyDrops.length);
  dropFromEnemy(me,enemy);startMatch(id);assert(!enemyDrops.length)
 }
 console.log('One-use rewards, bot exclusion, accessible flight drops, expiry and rematches passed')
`);

require('./simulation.cjs')(`
 startMatch();room={};arena.roster('host',[['second',{suit:2}]]);
 const other=players.find(p=>p.peer==='second'),[a,b]=players.filter(p=>!human(p));
 const roll=enemyReward;enemyReward=p=>roll(p,0);
 a.hp=other.hp=me.hp=20;
 dropFromEnemy(a,b);dropFromEnemy(me,other);dropFromEnemy(me,me);
 assert(!enemyDrops.length);
 const spot=starts[3];spawn(a,spot);damage(a,other,14);damage(a,other,300);
 assert.equal(enemyDrops.length,1);
 other.hp=100;takeWeapon(other,3);other.ammo[3]=0;dropFromEnemy(other,starts[4]);
 const before=JSON.parse(JSON.stringify(arena.snapshot()));
 assert.deepEqual(before.enemyDrops.map(v=>v[2]),[-1,3]);
 players=[me,other];spawn(me,spot);spawn(other,spot);me.hp=other.hp=95;
 tick(.01);assert.equal(me.hp+other.hp,195);assert.equal(enemyDrops.length,1);
 const after=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(arena.receive('second',before));assert.equal(enemyDrops.length,2);
 const good=before.enemyDrops[0];
 for(const invalid of [42,[[]],Array(17).fill(good),[[0,0,-1,3]],
   [[good[0],good[1],6,1]],[[good[0],good[1],1,11]],[[good[0],good[1],1,-1]]]){
  assert(!arena.receive('second',{...before,enemyDrops:invalid}));
  assert.deepEqual(arena.snapshot().enemyDrops,before.enemyDrops)
 }
 assert(arena.receive('second',after));assert.deepEqual(arena.snapshot().enemyDrops,after.enemyDrops);
 delete after.enemyDrops;assert(arena.receive('second',after));assert(!enemyDrops.length);
 dropFromEnemy(me,b);resetArena();assert(!enemyDrops.length);
 console.log('Shared enemy loot, human kill rules, snapshot validation and old frames passed')
`);

require('./simulation.cjs')(`
 startMatch();
 me.hp=100;me.armor=armorCap;me.ammo=capacities.slice();
 for(const d of [{k:'h'},{k:'a'},{k:'i',gun:1}])assert(!takeSupply(me,d));
 assert(!me.supplyPickup);
 me.ammo[1]=1;replenish(me,1);assert(!me.supplyPickup);
 takeSupply(me,{k:'w',gun:3});assert(!me.supplyPickup);
 me.hp=40;me.armor=0;
 for(const [k,item,kind] of [['h',-1,'health'],['a',-2,'armor']]){
  assert(takeSupply(me,{k,until:k==='h'?10:undefined}));
  assert.deepEqual(me.supplyPickup,{kind,item,gun:me.gun,elapsed:0})
 }
 me.owned=63;me.gun=1;me.ammo.fill(2);
 for(const gun of ranks){
  const before=me.mag[1];
  assert(takeSupply(me,{k:'i',gun,until:10}));
  assert.deepEqual(me.supplyPickup,{kind:'ammo',item:gun,gun:1,elapsed:0});
  assert.equal(me.mag[1],before)
 }
 spawn(me);assert(!me.supplyPickup&&!me.collection);
 console.log('Only successful pack and vest pickups cue the local hand, including enemy drops')
`);

require('./simulation.cjs')(`
 startMatch();room={ready:true};arena.roster('self',[['other',{suit:1,nickname:'RUBY'}]]);
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 const other=players.find(p=>p.peer==='other');
 clock=2;other.hp=40;other.armor=0;other.ammo[1]=1;
 const before=snap();
 assert(takeSupply(other,{k:'h',until:10}));const kit=snap();
 clock=2.2;assert(takeSupply(other,{k:'a'}));const armor=snap();
 clock=2.6;assert(takeSupply(other,{k:'i',gun:1}));const ammo=snap();
 assert.deepEqual(kit.collections,[[other.slot,2,-1]]);
 assert.deepEqual(armor.collections,[[other.slot,2.2,-2]]);
 assert.deepEqual(ammo.collections,[[other.slot,2.6,1]]);
 clock=3.3;assert.equal(snap().collections.length,0);
 assert(arena.receive('self',before));assert(arena.receive('self',kit));assert(!me.supplyPickup);
 assert(arena.receive('other',kit));assert(!me.supplyPickup);
 assert(arena.receive('other',kit));assert(!me.supplyPickup);
 assert(arena.receive('other',before));
 for(const [state,kind] of [[kit,'health'],[armor,'armor'],[ammo,'ammo']]){
  assert(arena.receive('other',{...state,t:state.t+.1}));
  const cue=me.supplyPickup;
  assert.equal(cue.kind,kind);assert(abs(cue.elapsed-.1)<1e-6);
  assert(arena.receive('other',{...state,t:state.t+.15}));assert.equal(me.supplyPickup,cue)
 }
 const row=ammo.collections[0],prior=me;
 for(const collections of [1,[row,row],[[31,2.6,1]],[[other.slot,2.7,1]],[[other.slot,1,1]],
  [[other.slot,2.6,-3]],[[other.slot,2.6,fang]],[[other.slot,2.6,.5]],[[other.slot,2.6]]]){
  assert(!arena.receive('other',{...ammo,collections}));assert.equal(me,prior)
 }
 assert(arena.receive('other',{...ammo,collections:undefined}));assert(!me.supplyPickup);
 assert(arena.receive('other',{...ammo,r:ammo.r+1}));assert(!me.supplyPickup);
 console.log('Network collections play once for the collector, skip joins and validate before replacing the world')
`);

require('./simulation.cjs')(`
 for(const online of [false,true])for(let m=0;m<layouts.length;m++){
  room=null;startMatch(m);
  if(online){room={ready:true};arena.roster('host',[])}
  clock=70;secondsLeft=50;advanceWeapons();
  const q=players.find(p=>!human(p));
  const site=locations.find(d=>!travel[navIndex(d)]&&dist(me,d)>3);
  const kill=id=>{
   q.id=id;spawn(q,site);q.immune=0;
   damage(q,me,500,false,{gun:fang});assert(executable(q));
   damage(q,me,500,false,{gun:fang});
  };
  kill(ravagerId);kill(veilId);
  assert([0,5].includes(enemyDrops[0].gun));assert.equal(enemyDrops[1].gun,5);
  assert(enemyDrops.every(d=>d.k==='w'&&inReach({...me,peer:'pilot',...site,z:ground(site.x,site.y)},d)));
  kill(bastionId);assert.equal(powerDrop.kind,'HASTE');assert.equal(dist(powerDrop,site),0);
  const orb=powerDrop;
  kill(skeletonId);assert.equal(powerDrop,orb);
  const rewards=enemyDrops.map(d=>d.gun);assert([4,2,3].includes(rewards[2]));
  if(online){
   const state=JSON.parse(JSON.stringify(arena.snapshot()));
   assert.deepEqual(state.weaponDrops,[0,1,2]);
   for(const weaponDrops of [[0,0],[3],['1'],[-1]])assert(!arena.receive('host',{...state,weaponDrops}));
   assert(arena.receive('host',state));assert(enemyDrops.every(d=>d.k==='w'));
   assert.equal(powerDrop.kind,'HASTE');
   delete state.weaponDrops;assert(arena.receive('host',state));
   assert(enemyDrops.every(d=>d.k==='i'))
  }else{
   players=[me];spawn(me,site);tick(.01);
   assert(hasPower(me,'HASTE')&&rewards.every(k=>available(me,k)));
   assert.equal(enemyDrops.length,0);
   kill(bastionId);assert(hasPower(me,'HASTE'));assert([4,2].includes(enemyDrops[0].gun));
   nextDrop=clock+1;clock=powerDrop.until;updatePowerDrop();assert(!powerDrop);
   updatePowerDrop();assert.equal(powerDrop.until,clock+dropWarning);
   powerDrop=null;kill(skeletonId);assert.equal(powerDrop.kind,'OVERDRIVE');
   claimPower(me);assert(boosted(me))
  }
 }
 console.log('Monster weapons, contested elite powers, heavy fallbacks and legacy snapshots passed')
`);
