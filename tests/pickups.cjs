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
 me.ammo[1]=24;assert(replenish(me));assert.equal(me.ammo[3],1);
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
