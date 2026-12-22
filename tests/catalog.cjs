const simulate=require('./simulation.cjs');

simulate(`
 assert.deepEqual(byDifficulty,[4,1,3,2,0]);
 assert.deepEqual(slots,[6,1,5,0,4,3,2]);
 assert.deepEqual(byDifficulty.map(id=>botRoles[id].delivery),
  ['melee','melee','wave','projectile','projectile']);
 assert.deepEqual(byDifficulty.filter(id=>botRoles[id].movement==='flying'),[bastionId]);
 assert.deepEqual(slots.map(id=>arsenal[id].delivery),
  ['melee','hitscan','hitscan','hitscan','area','projectile','projectile']);
 assert.deepEqual(slots.map(id=>arsenal[id].band),
  ['melee','long','medium','short','short','long','long']);
 assert.deepEqual(weaponRange,[6,12,16,Infinity,5,9,1.35]);
 assert.deepEqual(cacheWeights,[54,82,96,99,100]);
 for(const [kind,catalog] of [['enemies',enemies],['weapons',weapons]]){
  // Validate even variants that no map has selected yet.
  for(const [key,{tier}] of Object.entries(catalog)){
   const {botRoles,arsenal}=combatRoster({[kind]:{[tier]:key}});
   const entry=(kind==='enemies'?botRoles:arsenal).find(e=>e.key===key);
   assert(entry&&entry.type&&entry.name&&entry.range>0,key);
   if(kind==='enemies'){
    assert(['basic','reactive','tactical','adaptive'].includes(entry.intelligence));
    assert.equal(entry.delivery==='melee',!entry.loadout.length);
    assert(entry.loadout.every(slot=>arsenal[slots[slot]]));
    assert.equal(['wave','projectile'].includes(entry.delivery),entry.boltSpeed>0)
   }else{
    assert(entry.power>0&&entry.cooldown>0&&entry.sound);
    if(tier)assert(entry.capacity>=entry.pack&&entry.refill>0&&entry.ammoDelay>2)
   }
  }
 }
 console.log('Enemy and weapon classifications, loadouts and stable IDs passed')
`);

simulate(`
 // Synthetic map replacements keep the same seats, slots and draw boundaries.
 enemies.frostwing={tier:4,name:'FROSTWING',armor:70,range:9};
 weapons.snowblast={tier:3,name:'SNOWBLAST',range:7,power:60,refill:4};
 layouts[1].roster={enemies:{4:'frostwing'},weapons:{3:'snowblast'}};
 const original=botRoles[bastionId];
 prepareMap(1);
 assert.equal(botRoles[bastionId],original);
 startMatch(1);
 const role=botRoles[bastionId],gun=slots[3];
 assert.equal(role.label,'4 FROSTWING');
 assert.equal(role.movement,'flying');assert.equal(role.band,'medium');
 assert.equal(role.unlock,40);assert(role.unique);
 assert.equal(role.weight,8);assert.equal(role.late,14);
 assert.equal(weaponNames[gun],'SNOWBLAST');assert.equal(weaponRange[gun],7);
 assert.equal(power[gun],60);assert.equal(refills[gun],4);
 clock=25;advanceWeapons();
 assert.equal(rollGun(54),gun);assert.equal(rollGun(81.99),gun);
 assert.equal(rollGun(82),slots[4]);
 clock=60;
 assert.equal(rollBot(null,.90),bastionId);
 const flyer=players[1];flyer.id=bastionId;spawn(flyer,starts[1]);
 assert.equal(flyer.armor,70);assert.equal(combatName(flyer),'FROSTWING');
 for(let i=0;i<100;i++)assert.notEqual(rollBot(null,i/100),bastionId);
 startMatch(2);
 assert.equal(botRoles[bastionId].key,'bellows');
 assert.equal(weaponNames[gun],'GRAVEBELL');assert.equal(power[gun],63);
 startMatch(1);
 assert.equal(arsenal[gun].key,'snowblast');
 room={};arena.roster('host',[['guest',{suit:2}]]);
 const snapshot=JSON.parse(JSON.stringify(arena.snapshot()));
 activateMap(0);
 assert(arena.receive('guest',snapshot));
 assert.equal(mapId,1);
 assert.equal(botRoles[bastionId].key,'frostwing');
 assert.equal(weaponNames[gun],'SNOWBLAST');
 assert.throws(()=>combatRoster({enemies:{2:'veil'}}),/Invalid tier/);
 assert.throws(()=>combatRoster({weapons:{3:'missing'}}),/Invalid tier/);
 assert.throws(()=>combatRoster({weapons:{7:'snowblast'}}),/Unknown combat tier/);
 enemies.fault={tier:2,name:'FAULT',weight:99};
 assert.throws(()=>combatRoster({enemies:{2:'fault'}}),/Unknown field/);
 weapons.fault={tier:3,name:'FAULT',delivery:'projectile'};
 assert.throws(()=>combatRoster({weapons:{3:'fault'}}),/Unsupported delivery/);
 weapons.fault={tier:3,name:'FAULT',cooldown:0};
 assert.throws(()=>combatRoster({weapons:{3:'fault'}}),/Invalid cooldown/);
 console.log('Per-map tier swaps, selection odds, isolation and invalid rosters passed')
`);

simulate(`
 const enemyKeys=[
  ['wick','penitent','cantor','thurible','high-judge'],
  ['skitter','tusk','mirror','manta','whiteout'],
  ['clamp','piston','welder','bellows','foreman'],
  ['clink','striker','scrivener','tally','mintmaster'],
  ['pip','tine','grafter','vesper','the-widow'],
  ['tick','pendulum','parallax','orrery','the-astronomer']
 ];
 const names=['CHAINBREAKER','GHOSTLIGHT','SPITE & MALICE','GRAVEBELL','BLACK HALO','KINGSLAYER','HELLMOUTH'];
 const base=combatRoster();
 const patterns=new Set();
 for(const map of [0,1,2,3,4,5,0]){
  startMatch(map);
  assert.deepEqual(byDifficulty.map(id=>botRoles[id].key),enemyKeys[map]);
  assert.deepEqual(slots.map(id=>arsenal[id].name),names);
  assert.deepEqual(arsenal,base.arsenal);
  const expected=base.botRoles.slice();
  expected[veilId]={...expected[veilId],delivery:['wave','laser','torch','laser','laser','laser'][map]};
  if(map===0)expected[veilId].boltSpeed=5.5;
  for(const [entries,defaults] of [[botRoles,expected],[arsenal,base.arsenal]]){
   const stats=({key,name,label,...stats})=>stats;
   assert.deepEqual(entries.map(stats),defaults.map(stats))
  }
  assert(players.slice(1).every(p=>combatName(p)===enemyKeys[map][0].toUpperCase()));
  const counts=slots.map(()=>0);
  clock=70;advanceWeapons();
  for(let i=0;i<100;i++)counts[rank(rollGun(i+.5))]++;
  assert.deepEqual(counts,[0,0,54,28,14,1,3]);
  for(const [time,expected] of [[60,[45,28,16,8,3]],[110,[30,26,23,14,7]]]){
   clock=time;
   const mix=byDifficulty.map(()=>0);
   for(let i=0;i<100;i++)mix[byDifficulty.indexOf(rollBot(null,(i+.5)/100))]++;
   assert.deepEqual(mix,expected)
  }
  const offsets=Array.from({length:10},(_,i)=>pelletOffset(i,0));
  assert(abs(offsets.reduce((sum,n)=>sum+n,0))<1e-8);
  patterns.add(offsets.join(','))
 }
 assert.equal(patterns.size,1);
 console.log('All 30 enemies and seven shared weapons retain inherited stats, base and late spawns, and cache odds')
`);

{
 const assert=require('node:assert/strict');
 const fs=require('node:fs');
 const templates=require('../src/arenas.json');
 const maps=Array.from({length:256},(_,i)=>({...templates[i%templates.length],
  name:'Arena '+i,enemies:Array.from({length:5},(_,t)=>'enemy-'+i+'-'+t)}));
 const simulation=require('../scripts/simulation.cjs')(maps,512);
 const worker=fs.readFileSync('arena/worker.mjs','utf8').replace('  // GAME_SIMULATION',
  ()=>simulation+'\n'+fs.readFileSync('arena/pilots.js','utf8'));
 assert(Buffer.byteLength(worker)<500000);
 new Function('assert','maps','screenEl','sound','document','gold',simulation+`
  assert.equal(avatarCount,512);
  assert.equal(Object.keys(enemies).length,10);
  startMatch();room={};
  arena.roster('one',[['two',{suit:511,nickname:'PILOT'}]]);
  for(let id=0;id<maps.length;id++){
   activateMap(id);
   assert.deepEqual(map,maps[id].tiles);
   assert.equal(botRoles[impId].key,'enemy-'+id+'-0');
   assert.equal(botRoles[skeletonId].key,'enemy-'+id+'-4');
   const next=prepareMap(nextMap());
   assert.equal(prepareMap(id),activeLevel);
   assert.equal(residentMaps.size,2);
   if(id>0)assert(!layouts[id-1].geometry);
   assert.equal(next.id,(id+1)%maps.length)
  }
  resetArena(255);
  const state=arena.snapshot();
  assert(state.avatars.includes(511));
  assert(arena.receive('two',state));
  assert.equal(me.suit,511);
  assert(!arena.receive('two',{...state,avatars:state.avatars.map(()=>512)}))
 `)(assert,maps,{style:{},setAttribute(){}},()=>{},{},'gold');
 console.log('256 packed layouts, 1,280 variants, two resident maps and 512 avatar IDs passed')
}
