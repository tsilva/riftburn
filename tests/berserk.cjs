const simulate=require('./simulation.cjs');
const source=require('node:fs').readFileSync('src/game.js','utf8');

simulate(`
 for(let map=0;map<layouts.length;map++){
  startMatch(map);
  players=[me];
  for(let i=0;i<1799;i++)tick(1/90);
  assert.equal(berserk,null);
  tick(1/90);assert.equal(berserk.until,23);assert.equal(berserk.x,undefined);
  assert(nextDrop>=75&&nextDrop<=100);
  for(let i=0;i<269;i++)tick(1/90);
  assert.equal(berserk.x,undefined);
  tick(1/90);
  const {x,y,until}=berserk;
  assert.equal(until,43);
  assert(free(x,y)&&!travel[floor(x)+floor(y)*N]);
  assert(drops.every(d=>dist(d,berserk)>1));
  assert(dist(me,berserk)>2);
  clock=43;updateBerserk();assert.equal(berserk,null);
  clock=nextDrop;updateBerserk();assert.equal(berserk.until,clock+3);
  clock+=3;updateBerserk();
  Object.assign(me,{x:berserk.x,y:berserk.y,z:ground(berserk.x,berserk.y)});
  tick(1/90);assert(empowered(me));assert.equal(berserk.until,clock+10);
 }
 startMatch();assert.equal(berserk,null);assert.equal(nextDrop,20);
 clock=23;updateBerserk();
 const monster=players[1],spot={x:berserk.x,y:berserk.y,z:ground(berserk.x,berserk.y)};
 Object.assign(monster,spot);claimBerserk(monster);assert(!empowered(monster));
 Object.assign(me,spot);claimBerserk(me);
 const hp=me.hp,armor=me.armor;
 damage(me,monster,999);damage(me,me,999);assert.equal(me.hp,hp);assert.equal(me.armor,armor);
 clock=33;updateBerserk();assert(!empowered(me));damage(me,monster,40);assert(me.hp<hp);
 console.log('Berserk timing, placement, human pickup, protection and expiry passed')
`);

simulate(`
 for(const gun of slots){
  startMatch();
  const enemy=players[1];players=[me,enemy];
  Object.assign(me,{x:9.5,y:9.5,z:0,angle:0,gun,cool:0,immune:0});
  Object.assign(enemy,{id:skeletonId,peer:gun===2?'target':null,x:10.6,y:9.5,z:0,hp:100,armor:200,immune:2});
  if(gun!==fang)me.ammo[gun]=2;
  berserk={holder:me,until:.001};
  shoot(me,0);
  // Projectiles must retain the power of the shot across expiry.
  for(let i=0;i<12&&!enemy.dead;i++)tick(1/90);
  assert(enemy.dead,weaponNames[gun]);assert.equal(me.kills,1);
 }
 startMatch();room={ready:true};arena.roster('self',[['other',{suit:1,nickname:'RUBY'}]]);
 const rival=players.find(p=>p.peer==='other');
 clock=20;updateBerserk();
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 const warning=snap();
 clock=23;updateBerserk();
 const drop=snap();
 for(const p of [rival,me]){
  Object.assign(p,{x:berserk.x??rival.x,y:berserk.y??rival.y});
  p.z=ground(p.x,p.y);claimBerserk(p)
 }
 assert(empowered(rival)&&!empowered(me));
 const active=snap();
 for(const state of [warning,drop,active,active])assert(arena.receive('self',state));
 const owner=players.find(p=>p.peer==='other');
 assert(empowered(owner));
 me.immune=2;me.armor=200;damage(me,owner,1);assert(me.dead);
 for(const bad of [{until:999},{until:26,x:-2,y:1},{until:24,holder:99},{until:25,holder:owner.slot,x:2,y:3}])
  assert(!arena.receive('self',{...active,berserk:bad}));
 assert(arena.receive('self',{...active,berserk:undefined}));assert.equal(berserk,null);
 assert(arena.receive('self',active));arena.roster('self',[]);assert.equal(berserk,null);
 resetArena();assert.equal(nextDrop,20);assert.equal(berserk,null);
 console.log('Berserk all weapons, shields, rival ownership, legacy snapshots and disconnect passed')
`);

simulate(`
 const calls=${JSON.stringify(Object.keys(require('../src/announcer.json')))};
 const played=[],bus={},ac={state:'running',createGain:()=>({gain:{},connect(){}}),
  createBufferSource:()=>({connect(){},start(){played.push(this.buffer)},stop(){}})};
 ${source.slice(source.indexOf('const voices=new Map()'),source.indexOf('function loadSamples('))}
 for(const key of calls)voices.set(key,key);
 startMatch();clock=20;updateBerserk();callAnnouncer();callAnnouncer();
 medal={title:'REVENGE',time:20};callAnnouncer();
 clock=23;updateBerserk();callAnnouncer();
 berserk={holder:me,until:33};callAnnouncer();callAnnouncer();
 assert.deepEqual(played,['DROP INBOUND','BERSERK']);
 opts.voice=0;berserk=null;callAnnouncer();berserk={until:26};callAnnouncer();
 assert.equal(played.length,2);
 console.log('Berserk calls play once, take priority over medals and respect voice settings')
`);
