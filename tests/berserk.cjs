const simulate=require('./simulation.cjs');
const source=require('node:fs').readFileSync('src/game.js','utf8');

// Pin just the next roll so placement and subsequent timers still use the simulation RNG.
const rollNext=`
 function rollNext(value){
  const random=Math.random;
  Math.random=()=>{Math.random=random;return value}
 }
`;

simulate(`
 ${rollNext}
 for(let map=0;map<layouts.length;map++){
  startMatch(map);
  players=[me];
  const first=nextDrop;
  assert(first>=6&&first<=10);
  for(let i=0;i<first*90-1;i++)tick(1/90);
  assert.equal(powerDrop,null);
  rollNext(.9);tick(1/90);assert.equal(powerDrop.until,first+3);assert.equal(powerDrop.x,undefined);
  assert(nextDrop>=46&&nextDrop<=50);
  for(let i=0;i<269;i++)tick(1/90);
  assert.equal(powerDrop.x,undefined);
  tick(1/90);
  const {x,y,until}=powerDrop;
  assert.equal(until,first+23);
  assert(free(x,y)&&!travel[floor(x)+floor(y)*N]);
  assert(drops.every(d=>dist(d,powerDrop)>1));
  assert(dist(me,powerDrop)>2);
  clock=until;updatePowerDrop();assert.equal(powerDrop,null);
  rollNext(0);clock=nextDrop;updatePowerDrop();assert.equal(powerDrop.until,clock+3);
  clock+=3;updatePowerDrop();
  Object.assign(me,{x:powerDrop.x,y:powerDrop.y,z:ground(powerDrop.x,powerDrop.y)});
  tick(1/90);assert(empowered(me));assert.equal(powerDrop.until,clock+12);
 }
 startMatch();assert.equal(powerDrop,null);assert(nextDrop>=6&&nextDrop<=10);
 nextDrop=20;rollNext(0);clock=23;updatePowerDrop();
 const monster=players[1],spot={x:powerDrop.x,y:powerDrop.y,z:ground(powerDrop.x,powerDrop.y)};
 Object.assign(monster,spot);claimPower(monster);assert(!empowered(monster));
 Object.assign(me,spot);claimPower(me);
 me.armor=0;opts.skill=1;
 damage(me,monster,40);assert.equal(me.hp,100-round(40*.65*challenge[1].damage));
 clock=34.99;updatePowerDrop();assert(empowered(me));
 const hp=me.hp;
 clock=35;updatePowerDrop();assert(!empowered(me));damage(me,monster,40);
 assert.equal(me.hp,hp-round(40*challenge[1].damage));
 console.log('Berserk timing, placement, human pickup, protection and expiry passed')
`);

simulate(`
 ${rollNext}
 for(const gun of slots){
  startMatch();
  const enemy=players[1];players=[me,enemy];
  Object.assign(me,{x:9.5,y:9.5,z:0,angle:0,gun,cool:0,immune:0});
  Object.assign(enemy,{id:skeletonId,peer:null,grounded:1,x:10.6,y:9.5,z:0,hp:100,armor:200,immune:0});
  if(gun!==fang)me.ammo[gun]=2;
  powerDrop={kind:'BERSERK',holder:me,until:.001};
  shoot(me,0);
  // Projectiles must retain the power of the shot across expiry.
  for(let i=0;i<12&&!enemy.dead;i++)tick(1/90);
  if(gun===3)assert(enemy.dead&&!enemy.stagger);
  else{
   assert(executable(enemy),weaponNames[gun]);assert.equal(enemy.hp,1);
   assert(enemy.armor<=20);assert.equal(me.kills,0);
   damage(enemy,me,14)
  }
  assert(enemy.dead,weaponNames[gun]);assert.equal(me.kills,1);
 }
 startMatch();room={ready:true};arena.roster('self',[['other',{suit:1,nickname:'RUBY'}]]);
 const rival=players.find(p=>p.peer==='other');
 nextDrop=20;rollNext(0);clock=20;updatePowerDrop();
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 const warning=snap();
 clock=23;updatePowerDrop();
 const drop=snap();
 for(const p of [rival,me]){
  Object.assign(p,{x:powerDrop.x??rival.x,y:powerDrop.y??rival.y});
  p.z=ground(p.x,p.y);claimPower(p)
 }
 assert(empowered(rival)&&!empowered(me));
 const active=snap();
 assert.equal(active.berserk.until,active.t+10);
 assert(arena.receive('self',{...active,berserk:{holder:rival.slot,until:33}}));
 assert.equal(powerDrop.until,33);assert.equal(powerDrop.life,10);
 for(const state of [warning,drop,active,active])assert(arena.receive('self',state));
 assert.equal(powerDrop.until,35);assert.equal(powerDrop.life,12);
 assert(!arena.receive('self',{...active,berserk:{...active.berserk,endsAt:36}}));
 const owner=players.find(p=>p.peer==='other');
 assert(empowered(owner));
 me.immune=2;me.armor=0;damage(me,owner,500);assert.equal(me.hp,100);
 me.immune=-5;damage(me,owner,20);assert.equal(me.hp,70);
 owner.immune=-5;owner.armor=0;damage(owner,me,20);assert.equal(owner.hp,87);
 damage(owner,me,200);assert(owner.dead&&!powerDrop);
 for(const bad of [{until:999},{until:26,x:-2,y:1},{until:24,holder:99},{until:25,holder:owner.slot,x:2,y:3}])
  assert(!arena.receive('self',{...active,berserk:bad}));
 assert(arena.receive('self',{...active,berserk:undefined}));assert.equal(powerDrop,null);
 assert(arena.receive('self',active));arena.roster('self',[]);assert.equal(powerDrop,null);
 resetArena();assert(nextDrop>=10&&nextDrop<=14);assert.equal(powerDrop,null);
 console.log('Berserk all weapons, shields, rival ownership, legacy snapshots and disconnect passed')
`);

simulate(`
 ${rollNext}
 const calls=${JSON.stringify(Object.keys(require('../src/announcer.json')))};
 const played=[],bus={},ac={state:'running',createGain:()=>({gain:{},connect(){}}),
  createBufferSource:()=>({connect(){},start(){played.push(this.buffer)},stop(){}})};
 ${source.slice(source.indexOf('const voices=new Map()'),source.indexOf('function loadSamples('))}
 for(const key of calls)voices.set(key,key);
 startMatch();nextDrop=20;rollNext(0);clock=20;updatePowerDrop();callAnnouncer();callAnnouncer();
 medal={title:'REVENGE',time:20};callAnnouncer();
 clock=23;updatePowerDrop();callAnnouncer();
 Object.assign(me,{x:powerDrop.x,y:powerDrop.y,z:ground(powerDrop.x,powerDrop.y)});
 claimPower(me);callAnnouncer();callAnnouncer();
 assert.deepEqual(played,['DROP INBOUND','BERSERK']);
 assert(showPowerStatus());
 for(const kind of powerKinds){
  powerDrop=null;callAnnouncer();
  powerDrop={kind,holder:{peer:'pilot:1:2'},life:powers[kind].life,until:clock+powers[kind].life};
  assert(!showPowerStatus());callAnnouncer();assert.equal(lastDropCall,null)
 }
 assert.deepEqual(played,['DROP INBOUND','BERSERK'],'No global calls for rival pickups');
 opts.voice=0;powerDrop=null;callAnnouncer();powerDrop={kind:'BERSERK',until:26};callAnnouncer();
 assert.equal(played.length,2);
 console.log('Berserk calls play once, take priority over medals and respect voice settings')
`);

simulate(`
 ${source.slice(source.indexOf('function berserkPulse('),source.indexOf('function world('))}
 const pulse=Array.from({length:90},(_,i)=>berserkPulse(i/120));
 const peaks=pulse.filter((v,i)=>v>pulse[i-1]&&v>pulse[i+1]);
 assert.equal(peaks.length,2);
 assert(peaks[0]>peaks[1]&&peaks[1]>0);
 assert(pulse.every(v=>v>=0&&v<=1));
 assert(pulse.slice(60).every(v=>v===0));
 assert(Math.abs(berserkPulse(.84)-peaks[0])<.01);
 console.log('Berserk heartbeat has a strong beat, softer beat and rest')
`);

simulate(`
 ${rollNext}
 startMatch();
 for(const [roll,time] of [[0,6],[.5,8],[.999,10]]){
  rollNext(roll);resetLoot();assert.equal(nextDrop,time)
 }
 const kinds=Object.keys(powers);assert.equal(kinds.length,6);
 for(const i of [5,4,3,2,1,0,5]){
  clock=nextDrop;rollNext(.999);updatePowerDrop();
  const kind=kinds[i];assert.equal(powerDrop.kind,kind);
  clock+=3;updatePowerDrop();assert.equal(powerDrop.kind,kind);
  Object.assign(me,{x:powerDrop.x,y:powerDrop.y,z:ground(powerDrop.x,powerDrop.y)});
  claimPower(me);assert(hasPower(me,kind));
  assert.equal(powerDrop.until,clock+(['PHANTOM','HASTE'].includes(kind)?10:12));
  clock=powerDrop.until;updatePowerDrop();assert.equal(powerDrop,null)
 }
 assert.equal(new Set(Object.values(powers).map(p=>p.color)).size,6);
 console.log('Random first warning, six distinct powers and deck refill passed')
`);

simulate(`
 ${rollNext}
 startMatch();room={};arena.roster('host',[]);
 resetArena();rollNext(.999);resetLoot();assert.equal(nextDrop,14);
 const seen=new Set();
 for(const period of [0,40,80]){
  assert(nextDrop>=period+10&&nextDrop<=period+14);
  // Force the longest power, then the earliest next warning.
  clock=nextDrop;Math.random=()=>0;updatePowerDrop();
  assert(!seen.has(powerDrop.kind));seen.add(powerDrop.kind);
  clock+=3;updatePowerDrop();
  clock=powerDrop.until-.01;
  Object.assign(me,{x:powerDrop.x,y:powerDrop.y,z:ground(powerDrop.x,powerDrop.y)});
  claimPower(me);assert(holdsPower(me));
  assert(powerDrop.until<nextDrop);
  clock=powerDrop.until;updatePowerDrop();assert.equal(powerDrop,null)
 }
 assert(nextDrop>roundSeconds);
 resetArena(1,79);updatePowerDrop();assert.equal(powerDrop,null);
 assert.equal(nextDrop,90);
 resetArena(2,95);updatePowerDrop();assert.equal(powerDrop.until,113);
 assert(Number.isFinite(powerDrop.x));
 console.log('Three distinct online drops, late claims and mid-round arena starts passed')
`);

simulate(`
 for(const gun of ranks){
  startMatch();players=[me];drops=[];clock=23;
  Object.assign(me,{gun,owned:63});me.ammo.fill(0);
  powerDrop={kind:'OVERDRIVE',x:me.x,y:me.y};claimPower(me);
  const {magazine,reload}=arsenal[gun];
  for(let n=0;n<magazine;n++){
   me.cool=0;shoot(me,0);
   assert.equal(me.cool,n===magazine-1?reload/4:cooldown[gun]/1.5);
   assert.equal(loaded(me,gun),magazine-n-1)
  }
  assert.equal(me.ammo[gun],0);assert(reloading(me));
  while(clock<23+reload/4)tick(.01);
  assert.equal(loaded(me,gun),magazine);
  replenish(me,gun,1);shoot(me,0);
  assert.equal(me.ammo[gun],1);
  clock=35;updatePowerDrop();assert.equal(supply(me,gun),1);
  assert(!available(me,ranks.find(k=>k!==gun)))
 }
 startMatch();me.mag[1]=1;me.cool=0;shoot(me,0);
 const wait=me.cool,reserve=me.ammo[1];
 powerDrop={kind:'OVERDRIVE',x:me.x,y:me.y};claimPower(me);
 assert.equal(me.cool,wait/4);assert.equal(me.ammo[1],reserve);
 console.log('Overdrive speeds up active and new reloads, revives dry guns and preserves ammo')
`);

simulate(`
 startMatch();const enemy=players[1];players=[me,enemy];
 spawn(enemy,starts[1]);Object.assign(enemy,{hp:100,immune:0,armor:20});me.hp=20;
 powerDrop={kind:'VAMPIRE',holder:me,until:12};
 damage(enemy,me,25);assert.equal(me.hp,30);
 me.immune=0;me.armor=0;damage(me,me,10);assert.equal(me.hp,20);
 damage(enemy,me,10,false,{gun:1,owner:me,life:me.deaths-1});assert.equal(me.hp,20);
 me.hp=me.spawnHealth-1;damage(enemy,me,10);assert.equal(me.hp,me.spawnHealth);
 me.hp=20;enemy.armor=0;enemy.hp=5;damage(enemy,me,100);assert.equal(me.hp,22);
 console.log('Vampire counts armor, excludes overkill, self and stale hits, and respects health caps')
`);

simulate(`
 startMatch();const enemy=players[1];players=[me,enemy];
 const x=10.5+inset,y=15.5+inset;
 spawn(me,{x,y:y-3});me.immune=0;
 powerDrop={kind:'PHANTOM',holder:me,until:10};
 for(const id of [impId,ravagerId,bastionId,veilId,skeletonId]){
  enemy.id=id;spawn(enemy,{x,y});
  Object.assign(enemy,{target:me,think:1,windup:.2,salvo:1,charging:2,rush:2});
  bot(enemy,.01);
  assert(!enemy.target&&!enemy.windup&&!enemy.salvo&&!enemy.charging&&!enemy.rush);
  assert(!chooseTarget(enemy,q=>dist(q,enemy),false))
 }
 shoot(me,0);assert(cloaked(me));
 quickStrike(me);assert(cloaked(me));
 me.cool=0;shoot(me,0);assert(!cloaked(me));assert(phantom(me));
 assert.equal(chooseTarget(enemy,q=>1,true),me);
 clock=.8;assert(cloaked(me));
 assert(!chooseTarget(enemy,q=>1,true));
 enemy.peer='rival';damage(me,enemy,20);assert(me.hp<me.spawnHealth);
 damage(me,enemy,999);assert.equal(powerDrop,null);
 console.log('Phantom breaks every bot lock, exposes real attacks and leaves PvP damage intact')
`);

simulate(`
 startMatch();players=[me];const x=10.5+inset,y=15.5+inset;
 function distance(){
  Object.assign(me,{x,y,z:ground(x,y),angle:0,vx:0,vy:0});
  drive(me,.025,1,0,false);return me.x-x
 }
 const normal=distance();assert(normal>0);
 powerDrop={kind:'HASTE',holder:me,until:10};
 assert(abs(distance()-2*normal)<1e-8);
 me.air=true;assert(airDash(me,1,0,0));assert(!airDash(me,1,0,0));
 me.dash.t=0;assert(airDash(me,1,0,0));
 clock=10;me.dash.t=0;assert(!airDash(me,1,0,0));
 me.dash=null;me.air=false;me.immune=0;
 const shooter={...me,peer:'other'};
 powerDrop={kind:'FROSTBITE',holder:shooter,until:12};
 damage(me,shooter,5);assert(abs(distance()-.2*normal)<1e-8);
 clock=11;damage(me,shooter,5);assert(abs(distance()-.2*normal)<1e-8);clock=12;updatePowerDrop();
 assert(chilled(me));clock=13;assert(!chilled(me));assert.equal(distance(),normal);
 console.log('Haste doubles speed and chains air dashes. Frostbite refreshes without stacking')
`);

simulate(`
 startMatch();
 const enemy=players[1],x=10.5+inset,y=15.5+inset;
 players=[me,enemy];spawn(me,{x,y:y-5});
 powerDrop={kind:'FROSTBITE',holder:me,until:12};
 for(const id of [ravagerId,bastionId]){
  enemy.id=id;spawn(enemy,{x,y});enemy.immune=0;
  const z=enemy.z;
  function travelStep(){
   Object.assign(enemy,{x,y,z,think:1,target:me,react:1});
   if(id===bastionId)flyBastion(enemy,.01);
   else move(enemy,.06,-.08);
   return [hypot(enemy.x-x,enemy.y-y),enemy.z-z]
  }
  const normal=travelStep();assert(normal[0]>0);
  if(id===bastionId)assert(normal[1]>0);
  damage(enemy,me,5);assert(chilled(enemy));
  const slow=travelStep();
  for(let i=0;i<2;i++)assert(abs(slow[i]-.2*normal[i])<1e-8);
  clock+=2;assert.deepEqual(travelStep(),normal)
 }
 console.log('Frostbite reduces ground movement, flight and climb speed by 80%')
`);

simulate(`
 startMatch();room={ready:true};arena.roster('self',[['other',{suit:1,nickname:'RUBY'}]]);
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 for(const kind of ['OVERDRIVE','PHANTOM','HASTE','VAMPIRE','FROSTBITE']){
  powerDrop={kind,holder:me,until:powers[kind].life};
  if(kind==='PHANTOM')powerDrop.reveal=.8;
  players.find(p=>p.peer==='other').frostUntil=2;
  const state=snap();
  assert(arena.receive('self',state),kind);assert(hasPower(me,kind));
  assert(chilled(players.find(p=>p.peer==='other')));
  if(kind==='PHANTOM')assert(!cloaked(me));
  for(const power of [{kind:'UNKNOWN',until:1},{...state.power,holder:999},{...state.power,reveal:2}])
   assert(!arena.receive('self',{...state,power}));
  assert(!arena.receive('self',{...state,berserk:{until:1}}));
  assert(!arena.receive('self',{...state,frost:[[me.slot,3]]}))
 }
 console.log('New powers, reveal and slow timers survive snapshot round trips and reject malformed frames')
`);

simulate(`
 startMatch();
 for(const kind of powerKinds){
  powerDrop={kind,x:me.x,y:me.y};
  claimPower(me);
  assert.deepEqual(powerDrop.pickup,{kind,gun:me.gun,color:powers[kind].color,elapsed:0});
  assert(!JSON.stringify(arena.snapshot()).includes('pickup'));
 }
 powerDrop=null;
 room={ready:true};arena.roster('self',[['other',{suit:1,nickname:'RUBY'}]]);
 const state=JSON.parse(JSON.stringify(arena.snapshot()));
 const other=players.find(p=>p.peer==='other');
 ${source.slice(source.indexOf('function showPowerStatus('),source.indexOf('function callAnnouncer('))}
 for(const kind of powerKinds){
  const effect={holder:me.slot,until:state.t+powers[kind].life};
  const frame=kind==='BERSERK'?{...state,berserk:{...effect,endsAt:effect.until,until:state.t+10}}:
   {...state,power:{...effect,kind}};
  me.synced=false;
  assert(arena.receive('self',frame));assert(!powerDrop.pickup);
  assert(arena.receive('self',frame));assert(!powerDrop.pickup);
  assert(arena.receive('self',state));
  const delayed={...frame,t:state.t+.125};
  assert(arena.receive('self',delayed));const cue=powerDrop.pickup;
  assert.deepEqual(cue,{kind,gun:me.gun,color:powers[kind].color,elapsed:.125});
  for(let i=1;i<=12;i++){
   assert(arena.receive('self',{...frame,t:state.t+.125+i*.05}));
   assert.equal(powerDrop.pickup,cue)
  }
  assert(arena.receive('self',state));assert(!powerDrop);
  assert(arena.receive('self',{...frame,t:state.t+1}));assert(!powerDrop.pickup);
  assert(arena.receive('self',state));
  assert(arena.receive('self',frame));assert(powerDrop.pickup&&powerDrop.pickup!==cue);
  const field=kind==='BERSERK'?'berserk':'power';
  assert(arena.receive('self',{...frame,[field]:{...frame[field],holder:other.slot}}));
  assert(!powerDrop.pickup&&!showPowerStatus());
  assert(holdsPower(players.find(p=>p.slot===other.slot)));
  clock=powerDrop.until;
  assert(!holdsPower(powerDrop.holder))
 }
 console.log('Six local pickups survive repeated snapshots, skip reconnects and exclude rival claims')
`);

simulate(`
 for(const shield of [true,false]){
  startMatch();room={ready:true};arena.roster('self',[['other',{suit:1}]]);
  const rival=players.find(p=>p.peer==='other');
  players=[me,rival];clock=5;
  spawn(me,{x:3.5,y:1.5});spawn(rival,{x:6.5,y:1.5});
  me.immune=-5;rival.immune=shield?2:-5;rival.armor=0;
  powerDrop={kind:'BERSERK',holder:me,until:5.01};
  const bolt=launchOrb(me,2,0,0,10,16);
  clock=5.1;updatePowerDrop();assert(!empowered(me));
  damage(rival,me,20,bolt.berserkShot,bolt);
  assert.equal(rival.hp,shield?100:70);
  rival.hp=rival.spawnHealth;rival.immune=-5;rival.armor=25;
  damage(rival,me,230,bolt.berserkShot,bolt);
  assert.equal(rival.hp,10);assert.equal(rival.armor,0);
  assert.equal(rival.incoming.amount,115);
  damage(rival,me,14);assert(rival.dead)
 }
 console.log('Delayed Berserk shots respect shields, retain the bonus and leave a full pilot able to respond')
`);
