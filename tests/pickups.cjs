require('./simulation.cjs')(`
 startMatch();
 const fresh=p=>{assert.equal(rank(p.gun),1);assert.equal(p.owned,2);assert.equal(p.ammo.filter(Boolean).length,1)};
 players.forEach(fresh);
 const counts=[0,0,0,0,0,0];
 for(let n=0;n<100;n++)counts[rank(rollGun(n+.5))-1]++;
 assert.deepEqual(counts,[0,45,28,16,8,3]);
 for(let i=1;i<6;i++){
  const k=ranks[i],prev=ranks[i-1];
  assert(power[k]>power[prev]);
  assert(power[k]/cooldown[k]>power[prev]/cooldown[prev]);
  selectGun(k);assert.equal(me.gun,ranks[0]);
 }
 me.ammo[1]=0;assert(replenish(me));fresh(me);
 const remaining=players;players=[me];
 for(let i=1;i<6;i++){
  const k=ranks[i],d=caches[0];d.gun=k;d.t=0;
  Object.assign(me,{x:d.x,y:d.y,z:ground(d.x,d.y),vx:0,vy:0,air:false});
  tick(.01);assert.equal(me.gun,k);assert(me.owned&(1<<k));assert(me.ammo[k]>0);
  assert(d.t>=12&&d.t<22);
  selectGun(1);assert.equal(me.gun,1);
  me.ammo[k]=1;takeWeapon(me,k);assert.equal(me.gun,1);
  const old={...d};d.t=.01;tick(.02);assert(dist(old,d)>2.5);
 }
 players=remaining;
 spawn(me);fresh(me);
 const positions=new Set();
 for(let i=0;i<100;i++){
  resetLoot();assert.equal(caches.length,3);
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
 assert(!arena.receive('second',{...snap,loot:[[0,0,6]]}));
 console.log('Spawn loadout, ammo locks, rarity weights, growing damage, auto-equip and shared crate positions passed')
`);
