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
 reset(impId,3);hook(true);assert.equal(me.hook,q);
 for(let i=0;i<30;i++)drive(me,.01,0,0,false);
 hook(false);assert(me.vx>4&&!me.hook);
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
 const [a,b,far,shield,behind,hidden]=players.filter(q=>!q.peer);
 // One off-axis kill and two hits along the same bearing, up to exactly 5 m.
 for(const [q,x,y] of [[me,4.4,3.75],[other,6,3.75],[a,6.5,2.25],[b,9.4,3.75],
     [far,9.42,3.75],[shield,6,3],[behind,1.5,3.75],[hidden,3.75,4.4]]){
  spawn(q,{x,y});Object.assign(q,{immune:0,hp:100,armor:0})
 }
 assert(!sight(me,hidden));assert(sight(me,b));assert(sight(me,behind));
 shield.immune=1;a.hp=14;
 takeWeapon(me,4);me.cool=0;me.ammo[4]=1;shoot(me,0);
 assert.equal(me.ammo[4],0);assert.equal(me.hp,100);
 assert(a.dead);assert.equal(b.hp,30);assert.equal(other.hp,30);
 for(const q of [far,shield,behind,hidden])assert.equal(q.hp,100);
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
 console.log('Arc hits every opponent in view and range once and shares exact targets across snapshots')
`);

simulate(`
 startMatch();const q=players[1];players=[me,q];
 spawn(me,{x:4.4,y:3.75});takeWeapon(me,4);
 function check(x,y,z,angle,pitch,hit){
  Object.assign(q,{x,y,z,immune:0,hp:100,armor:0});
  look=pitch;fireGun(me,angle,4);
  assert.equal(q.hp,hit?30:100);
  assert.equal(me.arc.targets.includes(q),hit)
 }
 check(3.75,4.4,0,Math.PI*.75,0,false); // Centered but behind the corner.
 check(5.5,2.5,0,0,0,false); // In front but beyond the left edge.
 check(5.5,2.5,0,-.8,0,true);
 check(6.4,3.75,2,0,0,false);
 check(6.4,3.75,2,0,1,true);
 check(6.4,3.75,0,0,1,false);
 check(7.5,3.75,4,0,1,false); // Inside the view but beyond the 3D radius.
 console.log('Arc respects cover, horizontal and vertical view limits and 3D range')
`);

simulate(`
 startMatch();room={ready:true};arena.roster('self',[['other',{suit:2}]]);
 const snap=arena.snapshot();
 assert(arena.receive('self',{...snap,arcView:undefined}));
 me.gun=4;assert.equal(arena.controls().length,8);
 assert(arena.receive('self',snap));
 const shooter=players.find(p=>p.peer==='other');players=[me,shooter];
 spawn(shooter,{x:4.4,y:3.75});spawn(me,{x:6.4,y:2.15});
 takeWeapon(shooter,4);shooter.cool=me.immune=me.armor=0;
 me.gun=4;me.angle=0;keys.KeyJ=true;
 // Same shot on a narrow canvas and a standard landscape canvas.
 screenEl.width=550;screenEl.height=550;
 const narrow=arena.controls();assert.deepEqual(narrow.slice(8),[550,500]);
 arena.input('other',narrow);remote(shooter,.01);
 assert.equal(me.hp,100);assert.equal(shooter.arc.targets.length,0);
 screenEl.width=640;screenEl.height=360;shooter.cool=0;
 arena.input('other',arena.controls());remote(shooter,.01);
 assert.equal(me.hp,30);assert(shooter.arc.targets.includes(me));
 console.log('Arena uses the coil shooter’s viewport and preserves legacy controls')
`);

simulate(`
 for(let map=0;map<layouts.length;map++){
  for(const k of ranks){
   startMatch(map);players=[me];drops=[];me.owned=63;
   const {magazine,reload,capacity}=arsenal[k];
   assert(Number.isInteger(magazine)&&magazine>0&&magazine<capacity&&reload>cooldown[k]);
   me.gun=k;me.ammo[k]=capacity;
   for(let n=0;n<magazine;n++){
    me.cool=0;shoot(me,0);
    assert.equal(loaded(me,k),magazine-n-1);
    assert.equal(me.cool,n===magazine-1?reload:cooldown[k])
   }
   const reserve=capacity-magazine;
   assert.equal(me.ammo[k],reserve);assert.equal(me.gun,k);
   const deadline=clock+reload;
   equip(me,fang);equip(me,k);
   assert.equal(me.ready[k],deadline);
   while(clock+.011<deadline)tick(.01);
   trigger(me,.005,true,true);
   assert.equal(me.charge,0);assert.equal(me.ammo[k],reserve);
   tick(.012);
   assert.equal(loaded(me,k),min(magazine,reserve));
   assert.equal(me.ammo[k],reserve);
   shoot(me,0);assert.equal(me.ammo[k],reserve-1)
  }
 }
 console.log('Timed magazines, reserve conservation and switch protection passed on all maps')
`);

simulate(`
 startMatch();room={ready:true};arena.roster('self',[['other',{suit:1,nickname:'RUBY'}]]);
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 const initial=snap();
 for(let i=0;i<arsenal[1].magazine;i++){me.cool=0;shoot(me,0)}
 const pending=snap();
 assert.equal(loaded(me,1),0);
 replenish(me,1);assert.equal(loaded(me,1),0);
 const total=me.ammo[1];
 equip(me,fang);quickStrike(me);
 for(let i=0;i<150;i++)tick(1/90);
 equip(me,1);assert.equal(loaded(me,1),arsenal[1].magazine);
 assert.equal(me.ammo[1],total);
 spawn(me);assert.equal(loaded(me,1),arsenal[1].magazine);
 assert(arena.receive('self',pending));assert.equal(loaded(me,1),0);
 assert.equal(me.cool,arsenal[1].reload);
 assert(!arena.receive('self',{...pending,magazines:[-1]}));
 assert(arena.receive('self',{...initial,magazines:undefined}));
 assert(!me.mag);
 console.log('Holstered reload, pickups, spawn and arena magazine snapshots passed')
`);

simulate(`
 for(let m=0;m<layouts.length;m++){
  startMatch(m);clock=4;opts.skill=1;
  const q=players[1];players=[me,q];
  const lane={x:3.5,y:2.5};
  spawn(me,lane);me.immune=me.cool=me.armor=me.angle=0;me.hp=50;
  spawn(q,{x:7.5,y:2.5});
  for(let i=0;i<10;i++){clock+=.02;drive(me,.02,1,0,true)}
  assert(mobile(me));me.mag[1]=1;me.ammo[1]=8;
  shoot(me,0);
  assert(q.dead);assert.equal(me.hp,55);assert.equal(me.mag[1],1);
  assert.equal(me.ammo[1],8);assert.equal(me.cool,cooldown[1]);
  q.id=ravagerId;spawn(q,{x:7.5,y:2.5});q.immune=q.armor=0;
  jump(me);me.mag[1]=2;me.hookReady=clock+2;me.cool=0;shoot(me,0);
  assert.equal(q.hp,82);q.hp=1;me.cool=0;shoot(me,0);
  assert(q.dead);assert.equal(me.hp,64);assert.equal(me.hookReady,0);
  spawn(q,{x:7.5,y:2.5});damage(me,q,50);
  assert.equal(me.hp,34);assert(!me.safeUntil);
  clock+=2;assert(pinned(me)&&!mobile(me));
  damage(me,q,50);assert(me.dead);
  spawn(me,{x:m===1?3.24:1.24,y:2.5});me.angle=Math.PI;
  for(let i=0;i<120;i++){clock+=.02;drive(me,.02,1,0,true)}
  assert(pinned(me)&&!mobile(me));
  spawn(me,lane);assert(!pinned(me)&&!mobile(me))
 }
 console.log('Moving shots sustain the magazine, air kills refresh the hook, and wall pushing cannot earn protection')
`);

simulate(`
 // Use the Worker arrangement. The listener is not a fighter and both
 // pilots play through submitted controls, even in a two-person room.
 for(const privateMatch of [false,true])for(let m=0;m<layouts.length;m++){
  room={privateMatch,ready:true};me={x:N/2,y:N/2};players=[];
  arena.roster(null,[['one',{suit:0}],['two',{suit:1}]]);
  resetArena(m);clock=4;
  const [p,q]=players;
  players=[p,q];
  const lane={x:3.5,y:2.5},spot={x:7.5,y:2.5};
  spawn(p,lane);spawn(q,spot);
  p.hp=45;p.mag[1]=1;p.ammo[1]=8;
  p.cool=p.immune=q.immune=q.armor=0;
  const input=(flags,fire=0)=>arena.input('one',[0,0,0,0,0,1|flags,fire,0]);
  input(hookBit);tick(.01);
  assert(!p.air&&p.x===lane.x&&p.hook===q);
  for(let i=0;i<30;i++)tick(.01);
  input(hookBit,1);tick(.01);
  assert.equal(p.hook,q);assert(p.air&&p.x>lane.x&&mobile(p));
  assert.equal(q.hp,82);assert.equal(p.hp,45);assert.equal(p.heat,0);
  const due=p.hookReady;
  input(0);tick(.01);assert(!p.hook);
  input(hookBit);tick(.01);assert(!p.hook);assert.equal(p.hookReady,due);
  q.hp=14;p.mag[1]=1;p.cool=0;
  input(0,1);tick(.01);
  assert(q.dead);assert.equal(p.hp,54);assert.equal(p.mag[1],1);assert.equal(p.ammo[1],7);
  assert.equal(p.hookReady,0);assert.equal(p.heat,25);assert.equal(q.heat,0);
  assert.equal(p.owned,2);assert.equal(enemyDrops.length,0);
  const state=JSON.parse(JSON.stringify(arena.snapshot()));
  assert(arena.receive('one',state));assert.equal(me.hp,54);assert.equal(me.heat,25);
  assert.equal(loaded(me,1),1);assert(!me.hookReady);
  const entry=state.combat[0];
  for(const [index,value] of [[0,99],[1,101],[2,clock+7],[3,8],[4,p.slot],[4,q.slot],[6,clock+3]]){
   const invalid=entry.slice();invalid[index]=value;
   assert(!arena.receive('one',{...state,combat:[invalid]}));
   assert.equal(me.heat,25)
  }
  assert(!arena.receive('one',{...state,combat:[entry,entry]}));
  hook(true);assert(arena.controls()[5]&hookBit);
  hook(false);assert(!(arena.controls()[5]&hookBit));
  delete state.combat;assert(arena.receive('one',state));
  hook(true);assert(!(arena.controls()[5]&hookBit));hook(false)
 }
 console.log('Shared arena grapple, airborne damage, final-round refunds, Heat and old controls passed')
`);

simulate(`
 startMatch();room={ready:true};arena.roster('host',[['peer',{suit:0}]]);
 const p=players.find(q=>q.peer==='peer'),monster=players.find(q=>!human(q));
 clock=5;
 const reset=(q,id)=>{
  q.id=id;spawn(q,{x:4.5,y:1.5});q.immune=q.armor=0
 };
 spawn(p,{x:3.5,y:1.5});p.hp=35;p.armor=0;p.ammo[1]=5;p.immune=0;
 reset(monster,ravagerId);damage(monster,p,80);
 assert(executable(monster));assert.equal(arena.snapshot().openings.length,1);
 damage(monster,p,45,false,{gun:fang});
 assert.equal(p.hp,60);assert.equal(p.ammo[1],17);assert.equal(p.heat,35);
 reset(me,ravagerId);damage(me,p,80);assert(!executable(me)&&!me.stagger);
 damage(p,me,10);assert.equal(p.hp,50);
 damage(me,p,45,false,{gun:fang});
 assert.equal(p.hp,50);assert.equal(p.heat,75);
 reset(monster,impId);damage(monster,p,80,false,{gun:0});
 assert.equal(p.armor,15);assert.equal(p.heat,100);
 reset(monster,impId);damage(monster,p,80,false,{gun:0});
 assert(frenzy(p)&&p.blast&&!frenzy(me));
 const state=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(arena.receive('peer',state));assert(frenzy()&&me.blast&&me.heat===100);
 const rival=players.find(q=>q.peer==='host');
 spawn(me,{x:3.5,y:1.5});me.hp=40;me.deaths++;me.movingUntil=clock+.2;
 assert(!me.heat&&!me.blast&&!me.hookReady&&!me.wallUsed);
 reset(rival,veilId);damage(rival,me,200,false,{gun:2,owner:me,life:me.deaths-1,air:true});
 assert.equal(me.hp,40);assert.equal(me.heat,0);
 me.immune=0;damage(me,me,500);assert.equal(me.heat,0);
 console.log('Per-pilot armor, melee supplies, monster executions, combo Heat and stale projectile isolation passed')
`);

simulate(`
 startMatch();room={ready:true};arena.roster('host',[['peer',{suit:0}]]);
 const p=players.find(q=>q.peer==='peer'),q=players.find(q=>!human(q));
 clock=5;spawn(p,{x:1.24,y:1.5});
 Object.assign(p,{z:.2,air:true,airJumped:true,lastJump:0});
 arena.input('peer',[0,0,0,0,0,1,0,1]);remote(p,.01);
 assert(p.wallUsed&&p.vx>0&&p.vz===14&&!jump(p));
 const kicked=JSON.parse(JSON.stringify(arena.snapshot()));
 // Taking off from a high ledge and chaining boosts must never break the
 // whole room's altitude validation, including on the way back down.
 p.z=13.95;gravity(p,.01);assert.equal(p.z,14);assert.equal(p.vz,0);
 const peak=JSON.parse(JSON.stringify(arena.snapshot()));
 gravity(p,.01);assert(p.z<14);
 spawn(p,{x:4.5,y:1.5});q.id=ravagerId;spawn(q,{x:3.5,y:1.5});
 p.immune=0;q.rush=1.6;q.rushLine={x:q.x,y:q.y,angle:Math.PI/2,near:true,pilot:p};
 bot(q,.01);
 assert(p.speedUntil>clock&&q.exposed>clock&&p.heat===10&&!me.heat);
 const dodge=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(arena.receive('peer',kicked));assert(me.wallUsed&&!jump(me));
 assert(arena.receive('peer',peak));assert.equal(me.z,14);
 assert(arena.receive('peer',dodge));assert(me.speedUntil>clock&&!me.wallUsed);
 assert(players.find(t=>t.slot===q.slot).exposed>clock);
 assert(!arena.receive('peer',{...dodge,openings:[[me.slot,0,clock+1]]}));
 console.log('Online wall kick limits, network ceiling and targeted dodge rewards passed')
`);

simulate(`
 // A single middle press extends, reels in, then stops at the exposed lip.
 for(const [id,x,y,angle,pitch,top] of [
  [0,3.5,2.5,0,0,1.55],
  [0,19.5,12.5,-Math.PI/2,.32,1.44],
  [1,30.5,17.5,-Math.PI/2,.35,3.24],
  [2,18.5,19.5,0,.4,5.76],
  [2,18.5,20.5,0,.97,5.04]
 ]){
  startMatch(id);players=[me];spawn(me,{x,y});me.angle=angle;look=pitch;clock=2;
  clickHook();const q=me.hook;
  assert(hookHeld&&me.cable.cast>=.22&&me.cable.reel>=.43);
  assert(q?.fixed);assert.equal(q.z,top);
  assert.equal(me.hookReady,4.5);
  for(let n=0;n<144;n++){
   clock+=1/90;drive(me,1/90,0,0,false);gravity(me,1/90);
   if(n<18)assert(me.x===x&&me.y===y&&!me.air);
   if(n===38)assert(me.hook&&me.air&&!me.grip&&dist(me,q)<hypot(q.x-x,q.y-y));
   assert(me.z<=headroom(me.x,me.y,me.z)+.001)
  }
  assert(me.air&&!me.hook&&me.grip);assert.equal(me.z,top-hangDepth);
  hook(false);assert(me.grip);assert(!airDash(me,1,0,0));
  const ammo=me.ammo[1];me.cool=0;shoot(me,me.angle);assert.equal(me.ammo[1],ammo);
  assert(jump(me));assert(!jump(me));
  for(let n=0;n<40;n++){clock+=1/90;drive(me,1/90,0,0,false);gravity(me,1/90)}
  assert(!me.air&&!me.grip);assert.equal(me.z,top);assert(dist(me,q)<.2);
  hook(false);hook(true);assert(!me.hook);hook(false)
 }
 startMatch();players=[me];
 spawn(me,{x:19.5,y:9.5});me.angle=0;look=1;hook(true);
 assert(!me.hook&&!me.hookReady,'Bridge underside must block the hook');
 spawn(me,{x:18.5,y:2.5});me.angle=0;
 for(const pitch of [0,5]){
  look=pitch;hook(true);assert(!me.hook&&!me.hookReady,'No charge for distant walls or sky')
 }
 spawn(me,{x:3.5,y:2.5});me.angle=look=0;clock=5;
 clickHook();for(let n=0;n<40;n++)drive(me,.01,0,0,false);
 clickHook();assert(me.vx>5&&!me.hook&&!hookHeld);
 rewardKill(me,{},1,true,false);
 assert.equal(me.hookReady,7.5,'Air kills cannot bypass the terrain cooldown');
 hook(true);assert(!me.hook);hook(false);
 clock=7.5;hook(true);assert(me.hook?.fixed);
 console.log('Middle-click cast, reel, hang and manual climb respect cover and recharge on all three maps')
`);

simulate(`
 for(const privateMatch of [false,true]){
  room={privateMatch,ready:true};me={x:N/2,y:N/2};players=[];
  arena.roster(null,[['one',{suit:0}],['two',{suit:1}]]);
  resetArena(2);clock=5;
  const [p,q]=players;players=[p,q];
  spawn(p,{x:18.5,y:19.5});spawn(q,{x:18.5,y:21.5});
  const input=flags=>arena.input('one',[0,0,0,0,.4,1|flags,0,0]);
  input(hookBit);tick(.01);assert(p.hook?.fixed);
  const state=JSON.parse(JSON.stringify(arena.snapshot()));
  const [anchor]=state.anchors;assert.deepEqual(anchor,[p.slot,24.25,19.75,5.76]);
  const due=p.hookReady;
  input(0);tick(.01);input(hookBit);tick(.01);
  assert(!p.hook&&p.hookReady===due);
  hookHeld=true;
  assert(arena.receive('one',state));assert(me.hook?.fixed);
  for(const invalid of [[anchor,anchor],[[31,1,1,0]],[[p.slot,24.25,19.75,10]],[[p.slot,-1,1,0]]]){
   assert(!arena.receive('one',{...state,anchors:invalid}))
  }
  hook(false);assert(!me.hook);
  assert(arena.receive('one',{...state,anchors:undefined,cables:undefined,grips:undefined}));assert(!canAnchor&&!me.hook)
 }
 console.log('Public and private arena hooks validate fixed anchors and accept older snapshots')
`);

{
 const assert=require('node:assert/strict');
 const {combatHints,drawCombatHud}=require('../src/combat-hints.js');
 for(const touch of [false,true]){
  const hint=combatHints(),p={heat:100,blast:true,frenzyUntil:6,hookReady:2.5};
  const action=hint(p,0,touch,true,true,true,5.8);
  assert.deepEqual(action,[touch?'TAP MELEE':'PRESS E','CHAINBREAKER BLAST','6S']);
  const words=[];
  drawCombatHud({rect(){},txt(s){words.push(s)}},p,550,310,0,2.5,false,false,action);
  for(const label of [...action,'RIFTBURN','RAPID FIRE','HOOK 2.5S'])assert(words.includes(label));
  p.blast=false;
  assert.equal(hint(p,1,touch,false,false,true,5)[1],'EXECUTE +HP');
  assert.equal(hint(p,2,touch,{fixed:true})[0],touch?'HOLD HOOK':'MIDDLE CLICK');
  assert(!hint(p,2.1,touch,false));
  p.hook={fixed:true};assert(!hint(p,3,touch,false));p.hook=null;
  assert(!hint(p,19,touch,{fixed:true}),'Stop teaching a successful grapple');
  assert.equal(hint(p,20,touch,{})[1],'GRAPPLE TO ENEMY');
  p.air=p.airJumped=true;
  assert.equal(hint(p,21,touch,false,true)[1],'WALL KICK');
  p.wallUsed=true;assert(!hint(p,22,touch,false,true));
  const air=combatHints();
  assert.equal(air({air:true},1,touch)[1],'DOUBLE JUMP');
  assert.equal(air({air:true,airJumped:true},6,touch)[1],'KICK OFF A WALL');
  assert.equal(air({air:true,airJumped:true},11,touch)[1],'AIR DASH');
  assert.equal(air({air:true,airJumped:true},11.1,touch,false,true)[1],'WALL KICK');
 }
 console.log('Context prompts prioritize timed attacks, follow input type and retire learned moves')
}

simulate(`
 // Falling toward the choir crossing can also catch it without a hook.
 startMatch();players=[me];spawn(me,{x:19.5,y:10.35});
 Object.assign(me,{angle:-Math.PI/2,z:.97,vz:-1,air:true});
 drive(me,.01,0,0,false);assert(!me.grip);
 drive(me,.01,1,0,false);assert(me.grip&&!me.hookReady);
 const edge=me.y;
 for(let i=0;i<20;i++){drive(me,.01,-1,0,false);gravity(me,.01)}
 assert(!me.grip&&!me.air&&me.z===0&&me.y>edge);
 console.log('Forward aerial catch and backwards drop passed')
`);

simulate(`
 // Exercise a full round trip across the wire, including reversing along
 // the rim and the final climb, in both public and private rooms.
 for(const privateMatch of [false,true]){
  room={privateMatch,ready:true};me={x:N/2,y:N/2};players=[];
  arena.roster(null,[['one',{suit:0}],['two',{suit:1}]]);
  resetArena(0);clock=5;
  const [p,q]=players;players=[p,q];
  spawn(p,{x:19.5,y:12.5});spawn(q,{x:4.5,y:2.5});
  const input=(flags,l=0,j=0)=>arena.input('one',[0,l,0,-Math.PI/2,.32,1|flags,0,j]);
  const states=[];
  const run=n=>{
   for(let i=0;i<n;i++){tick(.01);states.push(JSON.parse(JSON.stringify(arena.snapshot())))}
  };
  input(hookBit);run(20);
  assert(p.hook&&p.cable.age<p.cable.cast&&!p.air);
  run(80);assert(p.grip);
  const x=p.x;
  input(0,1);run(55);assert(p.x>x+1);
  input(0,-1);run(260);assert(p.x<x-1&&p.grip);
  const stop=p.x;run(15);assert.equal(p.x,stop,'Stop before the gap');
  input(0,0,1);run(15);assert(p.grip.climb>0);
  run(25);assert(!p.grip&&!p.air);assert.equal(p.z,1.44);
  hookHeld=true;
  const first=states[0],hanging=states[120];
  assert(!arena.receive('one',{...first,cables:[first.cables[0],first.cables[0]]}));
  assert(!arena.receive('one',{...hanging,grips:[[p.slot,1,1,1,0,1,-1]]}));
  for(const s of states){
   assert(arena.receive('one',s),'Rejected movement at '+s.t);
   assert.equal(!!me.grip,!!s.grips.length)
  }
  assert(!me.grip&&!me.air&&me.z===1.44)
 }
 console.log('Online cast, grip, lateral movement, edge stop and climb snapshots passed')
`);

{
 const assert=require('node:assert/strict');
 const {combatHints}=require('../src/combat-hints.js');
 const {drawCable,drawGrip}=require('../src/grapple-view.js');
 const hint=combatHints();
 const player={grip:{climb:-1},blast:true};
 assert.deepEqual(hint(player,1,false,null,null,null,3),['SPACE','CLIMB / A D SLIDE / S DROP']);
 assert.equal(hint(player,1,true)[0],'TAP UP');
 player.grip.climb=.1;assert.equal(hint(player,1,false),null);
 const tips=[],poses=[],palette=['#467af1','#aceaff'];
 let saves=0;
 const noop=()=>{};
 const g={save(){saves++},restore(){saves--},translate(...args){poses.push(args)},
  rotate:noop,scale:noop,fillRect:noop,setLineDash:noop,stroke:noop,
  beginPath:noop,moveTo:noop,quadraticCurveTo(a,b,x,y){tips.push([x,y])}};
 for(const age of [.05,.14,.25,.6])drawCable(g,640,310,{X:320,Y:120},{age,cast:.25},noop,palette);
 assert(tips[0][1]>tips[1][1]&&tips[1][1]>tips[2][1]);
 assert.deepEqual(tips[2],[320,120]);assert.deepEqual(tips[2],tips[3]);
 poses.length=0;drawGrip(g,640,310,180,0,-1,palette);
 assert(poses[0][0]<320&&poses[1][0]>320);
 drawGrip(g,640,310,180,Math.PI/2,-1,palette);
 assert.notEqual(poses[2][1],poses[3][1]);assert.equal(saves,0);
 console.log('Ledge control prompts, cable flight and alternating hand poses passed')
}

{
 // Mouse down also arrives while the primary fire button is held.
 const {readFileSync}=require('node:fs');
 const source=readFileSync('src/game.js','utf8'),client=readFileSync('src/room.js','utf8');
 simulate(`
  const handlers={};screenEl.addEventListener=(kind,fn)=>handlers[kind]=fn;
  pad={blocked:false,reset(){},sync(){}};
  document.pointerLockElement=screenEl;
  ${source.slice(source.indexOf("screenEl.addEventListener('mousedown'"),source.indexOf("document.addEventListener('mouseup'"))}
  ${client.slice(client.indexOf('function needsUpdate'),client.indexOf('// The primary socket owns'))}
  startMatch(0);players=[me];spawn(me,{x:3.5,y:2.5});me.angle=look=0;
  let canceled=0;
  const send=(button,kind='mousedown')=>handlers[kind]({button,preventDefault(){canceled++}});
  send(0);send(2);assert(!me.hook&&canceled===0);
  mouse=true;send(1);send(1,'auxclick');assert(me.hook&&mouse&&canceled===2);
  room={ready:true};canGrapple=true;
  const sample=arena.controls();
  assert(sample[5]&hookBit);assert.equal(sample[6],1);
  assert(!needsUpdate(sample,sample,450)&&needsUpdate(sample,sample,500));
  clock+=.4;assert(arena.controls()[5]&hookBit);
  send(1);assert(!me.hook&&!(arena.controls()[5]&hookBit));
  console.log('Middle click, cancellation, simultaneous fire and stationary grapple heartbeat passed')
 `)
}
