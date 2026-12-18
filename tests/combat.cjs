const simulate=require('./simulation.cjs');
simulate(`
 startMatch();
 const [,q]=players;players=[me,q];
 const reset=(id,dx=.9)=>{
  q.id=id;spawn(q,{x:3.5+dx,y:1.5});
  Object.assign(me,{x:3.5,y:1.5,z:0,angle:0,immune:0,cool:0});
  q.immune=0;q.z=0;look=0
 };
 clock=3;reset(impId);me.hp=20;me.ammo[1]=0;
 quickFang();assert(q.dead);assert.equal(me.hp,45);assert.equal(me.gun,1);
 assert.equal(me.ammo[1],12);assert(me.safeUntil>clock);assert.equal(me.heat,25);
 clock++;reset(ravagerId);q.armor=0;
 damage(q,me,80);assert(executable(q));quickFang();assert(q.dead);assert.equal(me.hp,70);
 clock++;reset(veilId,3);q.charging=clock+.5;me.gun=1;damage(q,me,14);
 assert.equal(q.charging,0);assert(q.cool>=1);
 reset(bastionId,3);look=-.1;damage(q,me,14);
 assert(q.grounded>clock);bot(q,.01);assert.equal(q.z,standingZ(q.x,q.y));
 reset(skeletonId,3);look=.12;damage(q,me,14);assert(q.broken);assert.equal(q.armor,0);
 reset(ravagerId,3);q.rushLine={x:q.x,y:q.y,angle:Math.PI,near:true};me.y++;
 bot(q,.01);assert(q.exposed>clock&&me.speedUntil>clock);
 reset(impId,3);hook(true);assert.equal(me.hook,q);drive(me,.01,0,0,false);hook(false);
 assert(me.vx>10&&!me.hook);
 airDash(me,1,0,0);damage(q,me,14);assert(me.refunded&&!me.dash);
 reset(impId,3);airDash(me,1,0,0);damage(q,me,14);assert(me.dash);
 gainHeat(100);assert(frenzy()&&me.blast);reset(impId);quickFang();assert(!me.blast);
 clock+=10;reset(ravagerId);tick(.01);assert(!frenzy()&&!me.heat);
 me.gun=0;me.armor=0;q.hp=10;q.armor=0;damage(q,me,63);assert.equal(me.armor,15);
 me.air=me.airJumped=true;me.x=1.27;me.y=1.5;me.z=.2;
 assert(jump(me));assert(me.vx>0);assert(!jump(me));
 console.log('Executions, stagger, counters, grapple, wall jump, dash cap, armor and frenzy passed')
`);
simulate(`
 startMatch();room={ready:true};arena.roster('host',[['second',{suit:1}]]);
 const other=players.find(p=>p.peer==='second');
 players=[me,other];clock=4;
 spawn(me,{x:1.5,y:1.5});spawn(other,{x:2.4,y:1.5});
 me.immune=other.immune=other.cool=0;
 const cmd=[0,0,0,Math.PI,0,1|quickBit,0,0];
 arena.input('second',cmd);remote(other,.01);
 assert.equal(other.gun,1);assert.equal(me.hp,74);
 assert.equal(other.ammo[3],0);
 arena.input('second',cmd);remote(other,.01);assert.equal(me.hp,74);
 const state=arena.snapshot();
 assert.deepEqual(state.cuts,[other.slot]);assert.equal(state.impacts[0][1],1);
 assert(!arena.receive('second',{...state,cuts:[other.slot,other.slot]}));
 assert(!arena.receive('second',{...state,impacts:[[other.slot,9,.2]]}));
 assert(arena.receive('second',state));quickFang();
 assert.equal(arena.controls()[5],1|quickBit);assert.equal(arena.controls()[5],1);
 assert(arena.receive('second',{...state,cuts:undefined}));quickFang();
 assert.equal(arena.controls()[5],1);
 console.log('Server quick melee, recovery, impact markers and legacy controls passed')
`);
simulate(`
 startMatch();const q=players[1];players=[me,q];
 takeWeapon(me,3);me.cool=0;shoot(me,me.angle);
 equip(me,1);assert.equal(me.cool,.105);
 clock+=.12;equip(me,3);assert(Math.abs(me.cool-.49)<1e-8);
 me.gun=1;me.heat=0;clock=2;Object.assign(q,{id:ravagerId,immune:0,hp:100,armor:0});
 damage(q,me,14);clock+=.2;me.gun=0;damage(q,me,45);
 assert.equal(me.heat,10);
 clock+=3.5;tick(.01);assert(me.heat<10);
 console.log('Switching preserves per-weapon recovery and combos earn heat')
`);
simulate(`
 // An unobstructed lane with a wall beyond every short-range weapon.
 for(const [gun,reach] of [[0,6],[1,12],[5,9],[4,5],[fang,1.35]]){
  for(const distance of [reach-.01,reach+.01]){
   startMatch();const q=players[1];players=[me,q];
   spawn(me,{x:18.5,y:2.5});spawn(q,{x:me.x+distance,y:me.y});
   Object.assign(q,{immune:0,hp:100,armor:0});
   me.gun=gun;me.ammo=capacities.slice();me.cool=0;
   assert(sight(me,q));shoot(me,0);
   assert.equal(q.hp<100,distance<reach,weaponNames[gun]+' at '+distance)
  }
 }
 startMatch();const q=players[1];players=[me,q];
 spawn(me,{x:18.5,y:2.5});spawn(q,{x:35.5,y:2.5});
 q.immune=0;me.ammo=capacities.slice();me.gun=3;me.cool=0;
 shoot(me,0);advanceRails(1);assert(q.dead);
 players=[me];me.gun=2;me.cool=0;shoot(me,0);
 const rocket=orbs[0];
 for(let i=0;i<150;i++)tick(1/90);
 assert(!orbs.length);assert(abs(rocket.x-34.5)<.001);
 console.log('Weapon reach, unrestricted Railgun and Nova detonation distance passed')
`);

simulate(`
 startMatch();room={ready:true};arena.roster('self',[['other',{suit:2}]]);
 const other=players.find(p=>p.peer==='other');
 const [a,b,far,shield,high,hidden]=players.filter(q=>!q.peer);
 // The near corner blocks a target less than a meter away. The others
 // include a fighter behind the shooter and two in the same direction.
 for(const [q,x,y] of [[me,4.4,3.75],[other,6,3.75],[a,1.5,3.75],[b,9.4,3.75],
     [far,9.42,3.75],[shield,4.6,3],[high,4.5,3],[hidden,3.75,4.4]]){
  spawn(q,{x,y});Object.assign(q,{immune:0,hp:100,armor:0})
 }
 assert(!sight(me,hidden));assert(sight(me,b));
 high.z=5;shield.immune=1;a.hp=14;
 takeWeapon(me,4);me.cool=0;me.ammo[4]=1;look=3;shoot(me,Math.PI/2);
 assert.equal(me.ammo[4],0);assert.equal(me.hp,100);
 assert(a.dead);assert.equal(b.hp,30);assert.equal(other.hp,30);
 for(const q of [far,shield,high,hidden])assert.equal(q.hp,100);
 assert.equal(me.arc.targets.length,3);
 const snap=JSON.parse(JSON.stringify(arena.snapshot()));
 for(const bad of [[me.slot,.1,me.slot],[me.slot,.1,31],[me.slot,.1,a.slot,a.slot],[me.slot,1,b.slot]]){
  assert(!arena.receive('self',{...snap,arcs:[bad]}))
 }
 assert(arena.receive('other',snap));
 const owner=players.find(q=>q.peer==='self');
 assert(owner.arc.targets.includes(me));assert(owner.arc.targets.some(q=>q.dead));
 assert.equal(owner.arc.targets.length,3);
 predict(.2);assert(!owner.arc);
 assert(arena.receive('self',{...snap,arcs:undefined,bolts:undefined}));assert(!me.arc);
 console.log('Arc hits every exposed opponent once and shares exact targets across snapshots')
`);
