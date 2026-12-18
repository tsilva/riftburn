require('./simulation.cjs')(`
 startMatch();
 const fresh=p=>{
  const player=human(p);
  assert.equal(rank(p.gun),player?5:1);
  assert.equal(p.owned,player?10:2);
  assert.deepEqual(p.ammo,[0,48,0,player?5:0,0,0])
 };
 players.forEach(fresh);
 const counts=[0,0,0,0,0,0];
 for(let n=0;n<100;n++)counts[rank(rollGun(n+.5))-1]++;
 assert.deepEqual(counts,[0,45,28,16,8,3]);
 for(let i=1;i<6;i++){
  const k=ranks[i],prev=ranks[i-1];
  assert(power[k]>power[prev]);
  assert(power[k]/cooldown[k]>power[prev]/cooldown[prev]);
  selectGun(k);assert.equal(me.gun,3);
 }
 me.ammo[3]=0;me.cool=0;shoot(me,me.angle);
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
  if(k===3)me.ammo[k]=0; // A Railgun pickup now refills an owned weapon.
  Object.assign(me,{x:d.x,y:d.y,z:ground(d.x,d.y),vx:0,vy:0,air:false});
  tick(.01);assert.equal(me.gun,k===3?1:k);assert(me.owned&(1<<k));assert(me.ammo[k]>0);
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
 // Fire the last round of each gun, including the projectile and chain paths.
 for(const [i,k] of ranks.entries()){
  me.gun=k;me.cool=0;me.ammo=capacities.slice();me.ammo[k]=1;
  shoot(me,me.angle);
  assert.equal(me.ammo[k],0);
  assert.equal(me.gun,ranks[(i+1)%6]);
  assert.equal(visibleGun(me),k);
  assert.equal(me.cool,cooldown[k]);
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
 selectGun(fang);spawn(me);assert.equal(me.gun,3);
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
 spawn(other,{x:d.x,y:d.y});other.ammo[3]=0;other.gun=1;
 const before=JSON.parse(JSON.stringify(arena.snapshot()));
 tick(.01);const after=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(arena.receive('second',before));assert.equal(me.ammo[3],0);assert.equal(d.t,0);
 assert(arena.receive('second',after));assert.equal(me.ammo[3],2);assert.equal(d.gun,3);
 assert.equal(notice,'RAILGUN +2');assert(d.t>0);assert.equal(me.gun,1);
 console.log('Remote ammo, cooldown and pickup notice agree with the shared arena')
`);
