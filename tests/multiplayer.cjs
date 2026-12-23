require('./simulation.cjs')(`
 startMatch();room={ready:true};
 arena.roster('self',[['other',{suit:1}],['active',{suit:2}]]);
 const other=players.find(p=>p.peer==='other'),active=players.find(p=>p.peer==='active');
 const setPaused=paused=>arena.input('other',[0,0,paused?4:0,0,0,1,0,0]);
 const kill=p=>{p.immune=0;p.hp=50;damage(p,me,300)};
 const advance=n=>{for(let i=0;i<n;i++)tick(.01)};
 pause();assert(arena.paused());menu('options');assert(arena.paused());play();assert(!arena.paused());
 setPaused(true);kill(other);kill(active);
 assert.equal(other.deaths,1);
 advance(350);
 assert.equal(active.dead,0);assert.equal(other.hp,0);assert(other.dead);
 const snapshot=arena.snapshot();
 assert(snapshot.p.find(row=>row[1]==='other')[3][packed.indexOf('dead')]);
 setPaused(false);tick(.01);
 assert.equal(other.dead,0);assert.equal(other.hp,100);assert.equal(other.immune,spawnShield);
 assert.equal(other.deaths,1);

 // Pausing during the countdown and resuming early cannot shorten the delay.
 kill(other);advance(50);setPaused(true);advance(50);setPaused(false);
 advance(64);assert(other.dead>0);advance(2);assert.equal(other.dead,0);
 setPaused(true);kill(other);resetArena();
 assert(other.dead);assert.equal(other.deaths,0);
 setPaused(false);tick(.01);assert.equal(other.dead,0);assert.equal(other.immune,spawnShield);
 console.log('Online menu holds only the paused respawn, including across map changes')
`);

require('./simulation.cjs')(`
 startMatch();room={ready:true};
 arena.roster('self',[['other',{suit:1}]]);
 const packet=JSON.parse(JSON.stringify(arena.snapshot()));
 const row=packet.p.find(row=>row[1]==='other');
 const [x,y]=row[3];
 // Use distinct values so an index swap is visible even for idle timers.
 row[3]=[x,y,.17,1.3,77,33,1,7,9,0,.62,.18,.11,.08,.75,-2.5,4.2,3.8,6];
 assert(arena.receive('self',packet));
 const decodedPilot=players.find(p=>p.peer==='other');
 assert.deepEqual(packed.map(key=>decodedPilot[key]),row[3]);
 console.log('The fixed player decoder matches every packed field')
`);

require('./simulation.cjs')(`
 ${require('node:fs').readFileSync('src/pilot-motion.js','utf8').replace('export ','')}
 startMatch();
 let now=0;
 const performance={now:()=>now},motion=createPilotMotion();
 room={ready:true,motion};
 arena.roster('self',[['other',{suit:1}],['pilot:1',{suit:2}]]);
 const packet=JSON.parse(JSON.stringify(arena.snapshot()));
 const pilots=packet.p.filter(row=>row[1]&&row[1]!=='self');
 for(const row of pilots){
  row[3][packed.indexOf('anim')]=.8;
  row[3][packed.indexOf('vx')]=5
 }
 assert(arena.receive('self',packet));
 now=50;packet.t+=.05;
 for(const row of pilots){
  row[3][0]+=.1;
  row[3][packed.indexOf('anim')]=1.3
 }
 assert(arena.receive('self',packet));
 now=85;motion.frame();
 assert.equal(renderPose(me),me);
 for(const p of players){
  if(!p.peer){assert.equal(renderPose(p),p);continue}
  if(p===me)continue;
  assert(abs(renderPose(p).x-(p.x-.05))<1e-8);
  assert(abs(renderPose(p).anim-1.05)<1e-8);
  assert.equal(p.anim,1.3)
 }
 packet.r++;
 assert(arena.receive('self',packet));
 motion.frame();
 for(const p of players)assert.equal(renderPose(p).x,p.x);
 console.log('Accepted snapshots smooth both kinds of pilot without altering game state')
`);

require('./simulation.cjs')(`
 const rolls=new Set();
 assert(nicknames.length>5000);
 for(let i=0;i<nicknames.length;i++){
  const rolled=rollName();
  assert(validName(rolled));
  assert(!rolls.has(rolled));
  rolls.add(rolled)
 }
 assert(rolls.has(rollName()));
 console.log(rolls.size,'unique nickname suggestions before deck refill')
`);

require('./simulation.cjs')(`
 const colors=Array.from({length:4},()=>['#000','#fff']);
 const fire='#ff3212';
 // The simulation harness seeds the random stream, so this sequence is repeatable.
 const assigned=new Set();
 for(let i=0;i<32;i++){
  startMatch();
  const skin=arena.suit();
  assigned.add(skin);
  assert.equal(me.id,skin);
  spawn(me);
  assert.equal(me.id,skin);
  assert.equal(arena.suit(),skin);
 }
 assert.deepEqual([...assigned].sort(),[0,1,2,3]);
 startMatch();
 assert(players.slice(1).every(p=>p.name==='BOT'));
 players[1].immune=0;damage(players[1],me,14);damage(players[1],me,300);
 assert.equal(notice,'FRAGGED A WICK');
 assert.equal(feed[0].victim,'WICK');
 players[1].id=bastionId;
 assert.equal(feed[0].victim,'WICK');
 for(const [id,type] of [[skeletonId,'A HIGH JUDGE'],[ravagerId,'A PENITENT'],[bastionId,'A THURIBLE'],[veilId,'A CANTOR'],[impId,'A WICK']]){
  assert.equal(fragNotice({id}),'FRAGGED '+type)
 }
 assert.equal(fragNotice(null),'FRAG');
 startMatch();room={host:true};
 arena.roster('host',[['second',{suit:0}]]);
 const other=players.find(p=>p.peer==='second');
 assert.notEqual(other.name,me.name);
 assert.equal(others(),6);
 function others(){return players.filter(p=>!p.peer).length}
 assert.notEqual(palette(other)[0],palette(me)[0]);
 assert.equal(new Set(humanColors.map(c=>c[0])).size,humanColors.length);
 const old=other.y;
 // Fire into the floor to avoid killing a swarm enemy before the scripted frag.
 arena.input('second',[1,0,0,Math.PI/2,-.5,1,1,0]);
 for(let i=0;i<30;i++)tick(.01);
 assert(other.y>old);
 assert(other.ammo[1]<48);
 arena.input('second',[1,0,0,Math.PI/2,0,1,0,1]);
 tick(.01);assert(other.air);
 const snap=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(!arena.receive('second',{...snap,p:[snap.p[0],snap.p[0]]}));
 assert(!arena.receive('second',{...snap,d:[]}));
 const invalidBot=JSON.parse(JSON.stringify(snap));
 invalidBot.p.find(row=>!row[1])[0]=12;
 assert(!arena.receive('second',invalidBot));
 assert(!arena.receive('second',{...snap,p:[...snap.p,[null]]}));
 assert(!arena.receive('unregistered',snap));
 assert(arena.receive('second',snap));
 assert.equal(me.name,other.name);
 const tag=me.name,slot=me.slot;
 const botTarget=players.find(p=>!p.peer),rival=players.find(p=>p.peer==='host');
 assert.equal(botTarget.name,'BOT');
 const frag=(victim,count)=>{
  const update=JSON.parse(JSON.stringify(snap));
  update.p.find(row=>row[1]==='second')[3][packed.indexOf('kills')]=count;
  update.f=[[slot,victim.slot,3]];
  assert(arena.receive('second',update));
  assert.equal(rankedPlayers()[0],me);
  assert.equal(me.kills,count);
 };
 frag(botTarget,1);assert.equal(notice,'FRAGGED A WICK');assert(smirk>0);
 assert.equal(feed[0].victim,'WICK');
 const respawn=JSON.parse(JSON.stringify(arena.snapshot()));
 const row=respawn.p.find(p=>p[0]===botTarget.slot);
 row[2]=bastionId;row[6]=-1;
 assert(arena.receive('second',respawn));assert.equal(feed[0].victim,'WICK');
 frag(rival,2);assert.equal(notice,'FRAGGED '+rival.name);
 assert.deepEqual(rankedPlayers().map(p=>p.name).filter(n=>n==='BOT'),Array(6).fill('BOT'));
 arena.roster('second',[]);
 assert.equal(others(),7);assert.equal(me.name,tag);assert.equal(me.slot,slot);
 assert.equal(players.length,8);
 arena.roster('second',Array.from({length:7},(_,i)=>['peer'+i,{suit:0}]));
 assert.equal(players.length,8);
 assert.equal(new Set(players.map(p=>p.name)).size,8);
 assert.equal(new Set(players.map(p=>palette(p)[0])).size,8);
 const target=players.find(p=>p!==me);target.immune=0;
 me.kills=9;target.hp=50;damage(target,me,180);
 assert.equal(me.kills,10);assert.equal(winner,null);
 finishArena();assert.equal(winner,me);assert.equal(champion,tag);
 assert.equal(mode,'play');
 resetArena();assert(!winner);assert.equal(me.name,tag);assert.equal(me.kills,0);
 assert(arena.receive('peer2',JSON.parse(JSON.stringify(arena.snapshot()))));
 console.log('Online movement, loadout, jump, score, identities, validation, migration and restart passed')
`);

require('./simulation.cjs')(`
 startMatch();room={};
 arena.roster('me',[['other',{suit:3,nickname:'WRAITH8'}]]);
 const remotePlayer=players.find(p=>p.peer==='other');
 for(const k of ranks.slice(1)){
  remotePlayer.owned&=~(1<<k);remotePlayer.ammo[k]=0;
  takeWeapon(remotePlayer,k);
  const snapshot=JSON.parse(JSON.stringify(arena.snapshot()));
  assert(arena.receive('me',snapshot));
  const visible=players.find(p=>p.peer==='other');
  assert.equal(visible.gun,k);
  assert.equal(visible.name,'WRAITH8');
  assert.equal(visible.id,3);
  const index=players.indexOf(visible);players[index]=remotePlayer
 }
 const bad=JSON.parse(JSON.stringify(arena.snapshot()));
 bad.p.find(row=>row[1]==='other')[7]='BOT';
 assert(!arena.receive('me',bad));
 for(const row of bad.p)row.pop();
 assert(arena.receive('me',bad));
 console.log('Custom names and remote equipment survive snapshot updates')
`);

require('./simulation.cjs')(`
 startMatch();room={};
 arena.roster('one',[['two',{suit:2,nickname:'PILOT'}]]);
 const snapshots=[];
 for(const [id,layout] of layouts.entries()){
  resetArena();assert.equal(mapId,id);
  assert.equal(map.length,N);
  assert.equal(new Set(starts.map(p=>p.x+','+p.y)).size,32);
  assert(map.join('').replace(/[#PBWT]/g,'').length>=800);
  for(const [x,y] of layout.wings){
   const wing={x:x+.5,y:y+.5};
   assert(route(wing,starts[0]).length&&route(starts[0],wing).length)
  }
  assert(map.every(row=>row.length===N));
  assert(starts.every(p=>free(p.x,p.y)&&!steps[indexAt(p.x,p.y)]));
  for(const start of starts){
   const actor={};spawn(actor,start);
   assert(free(actor.x+cos(actor.angle)*1.25,actor.y+sin(actor.angle)*1.25,.1))
  }
  assert(drops.filter(d=>d.k==='h').length>=6);
  assert(terrain.includes(.72)&&terrain.includes(1.44));
  assert(steps.includes(1));
  if(id)assert(steps.includes(2));
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   if(!x||!y||x===N-1||y===N-1)assert(wall(x,y));
   if(wall(x,y))continue;
   const pt={x:x+.5,y:y+.5};
   if(!dist(me,pt))continue;
   assert(route(me,pt).length&&route(pt,me).length,layout.name+' tile '+x+','+y)
  }
  for(const d of drops){
   assert(free(d.x,d.y));
   assert.equal(d.t,d.k==='w'?weaponTiers[rank(d.gun)].unlock:0)
  }
  assert(caches.every(d=>locations.some(p=>dist(p,d)===0)));
  snapshots.push(JSON.parse(JSON.stringify(arena.snapshot())))
 }
 for(const snap of snapshots){
  const before=mapId;
  assert(!arena.receive('two',{...snap,m:layouts.length}));
  assert(!arena.receive('two',{...snap,left:-1}));
  assert(!arena.receive('two',{...snap,p:[]}));
  assert.equal(mapId,before);
  particles=[{}];corpses=[{}];land=1;
  assert(arena.receive('two',snap));
  assert.equal(mapId,snap.m);assert.equal(me.name,'PILOT');
  assert.deepEqual(caches.filter(d=>!d.t).map(d=>rank(d.gun)),[2,2,2,2,2,2]);
  assert.equal(cameraZ,ground(me.x,me.y));
  assert(!particles.length&&!corpses.length&&!land)
 }
 for(const snap of snapshots){
  assert(arena.receive('two',{...snap,fixedMap:snap.m}));
  assert.equal(nextMap(),snap.m);
  assert(!arena.receive('two',{...snap,fixedMap:(snap.m+1)%layouts.length}));
  assert.equal(nextMap(),snap.m);
  const upNext=(snap.m+2)%layouts.length;
  assert(arena.receive('two',{...snap,upNext}));
  assert.equal(nextMap(),upNext);
  for(const bad of [snap.m,-1,layouts.length,1.5,'1',null]){
   assert(!arena.receive('two',{...snap,upNext:bad}));
   assert.equal(nextMap(),upNext)
  }
  assert(!arena.receive('two',{...snap,upNext,fixedMap:snap.m}));
  assert(arena.receive('two',snap));
  assert.equal(nextMap(),(snap.m+1)%layouts.length)
 }
 const timed={...snapshots[0],duration:600,left:120,remaining:300};
 assert(arena.receive('two',timed));
 assert.equal(secondsLeft,300);assert.equal(roundElapsed(),300);assert.equal(pressure(),.5);
 for(const change of [{duration:301},{duration:'600'},{remaining:601},{remaining:120},{left:60}]){
  assert(!arena.receive('two',{...timed,...change}));
  assert.equal(secondsLeft,300);assert.equal(roundLength(),600)
 }
 assert(arena.receive('two',{...snapshots[0],duration:60,left:10}));
 assert.equal(roundElapsed(),50);
 assert(arena.receive('two',snapshots[0]));
 assert.equal(roundLength(),120);
 console.log('All maps have connected routes, valid spawns, pickups and atomic snapshot transitions')
`);

require('./simulation.cjs')(`
 startMatch();room={};
 arena.roster('one',[['two',{suit:2,nickname:'PILOT'}]]);
 const other=players.find(q=>q.peer==='two'),enemy=players.find(q=>!q.peer);
 for(const player of [me,other]){
  spawn(player);assert.equal(player.immune,2.5);
  damage(player,enemy,230);assert.equal(player.hp,100);
  player.cool=0;shoot(player,player.angle);assert.equal(player.immune,0);
  for(const [skill,hp] of [[0,48],[1,28],[2,2]]){
   opts.skill=skill;player.hp=100;player.armor=0;
   damage(player,enemy,230);assert.equal(player.hp,hp)
  }
 }
 me.hp=100;me.armor=0;opts.skill=1;
 damage(me,other,70);assert.equal(me.hp,30);
 const health=drops.find(d=>d.k==='h');
 Object.assign(me,{x:health.x,y:health.y,z:ground(health.x,health.y)});
 tick(.01);assert.equal(me.hp,70);assert.equal(health.t,8*.965);
 console.log('Shield cancellation, solo and remote bot damage limits, human damage and recovery passed')
`);

require('./simulation.cjs')(`
 startMatch();room={};
 arena.roster('self',[['blue',{suit:0,nickname:'BLUE'}]]);
 const initial=JSON.parse(JSON.stringify(arena.snapshot()));
 const messages=()=>activity.map(e=>e.name+' '+e.action).join(',');
 assert(arena.receive('self',initial));
 assert.equal(messages(),'');
 const changed=JSON.parse(JSON.stringify(initial));
 const peerRow=changed.p.find(p=>p[1]==='blue');
 peerRow[1]='red';peerRow[7]='RED';
 assert(!arena.receive('self',{...changed,p:[peerRow,peerRow]}));
 assert.equal(messages(),'');
 assert(arena.receive('self',changed));
 assert.equal(messages(),'BLUE LEFT,RED JOINED');
 assert(arena.receive('self',changed));
 assert(arena.receive('self',{...changed,r:changed.r+1}));
 assert.equal(messages(),'BLUE LEFT,RED JOINED');
 assert(arena.receive('self',initial));
 assert.equal(messages(),'RED JOINED,RED LEFT,BLUE JOINED');
 for(let i=0;i<280;i++)predict(1/90);
 assert.equal(messages(),'');
 const withBot=JSON.parse(JSON.stringify(initial));
 const replaced=withBot.p.find(p=>p[1]==='blue');
 replaced[1]='';replaced[6]=-1;replaced[7]='';
 assert(arena.receive('self',withBot));
 assert.equal(messages(),'BLUE LEFT');
 assert(arena.receive('self',initial));
 assert.equal(messages(),'BLUE LEFT,BLUE JOINED');
 assert(arena.receive('blue',initial));
 assert.equal(messages(),'');
 console.log('Room activity ignores initial rosters, reconnects, bot names and round resets')
`);

require('./simulation.cjs')(`
 startMatch();
 const firstBot=players[1],second=players[2];
 function frag(p,time){
  clock=time;spawn(p,starts[p.slot]);p.immune=0;damage(p,me,250);damage(p,me,250)
 }
 frag(firstBot,1);assert.equal(streak,1);assert.equal(medal,null);
 frag(second,3);assert.equal(medal.title,'DOUBLE KILL');
 frag(firstBot,6);assert.equal(medal.title,'TRIPLE KILL');
 frag(second,7);assert.equal(medal.title,'SLAUGHTER');
 frag(firstBot,14);assert.equal(medal.title,'RAMPAGE');
 for(let i=6;i<=8;i++)frag(firstBot,i*4);
 assert.equal(medal.title,'UNSTOPPABLE');
 me.hp=1;me.armor=0;me.immune=0;damage(me,firstBot,40);
 assert.equal(streak,0);assert.equal(medal,null);assert.equal(revengeTarget,firstBot.slot);
 spawn(me);frag(second,36);assert.equal(revengeTarget,firstBot.slot);
 frag(firstBot,42);assert.equal(medal.title,'REVENGE');assert.equal(revengeTarget,null);
 assert.equal(me.kills,10);assert.equal(winner,null);
 me.kills=limit-1;frag(second,46);assert.equal(winner,me);
 startMatch();assert.equal(medal,null);assert.equal(streak,0);
 me.hp=1;me.armor=0;me.immune=0;damage(me,me,5);
 assert.equal(revengeTarget,null);assert.equal(me.kills,-1);
 console.log('Solo streaks, multikills, revenge, suicide and normal win scoring passed')
`);

require('./simulation.cjs')(`
 const fire='#ff3212';startMatch();room={};
 arena.roster('self',[['other',{suit:2,nickname:'VIPER'}]]);
 const state=JSON.parse(JSON.stringify(arena.snapshot()));
 const self=state.p[0],other=state.p.find(r=>r[1]==='other');
 function accept(){assert(arena.receive('self',state))}
 accept();state.t=1;self[3][7]=3;state.f=[[self[0],other[0],3.08]];
 accept();assert.equal(streak,3);assert.equal(medal.title,'TRIPLE KILL');
 const award=medal;
 accept();assert.equal(streak,3);assert.equal(medal,award);
 state.t=2;self[3][8]=1;self[3][9]=2;state.f=[[other[0],self[0],3.08]];
 accept();assert.equal(revengeTarget,'other');assert.equal(streak,0);
 state.t=5;self[3][9]=0;state.f=[];accept();
 assert.equal(revengeTarget,'other');
 state.t=6;self[3][7]++;state.f=[[self[0],other[0],3.09]];
 accept();assert.equal(medal.title,'REVENGE');assert.equal(revengeTarget,null);
 state.t=7;self[3][8]++;self[3][9]=2;state.f=[[other[0],self[0],3.08]];
 accept();assert.equal(revengeTarget,'other');
 other[1]='replacement';state.f=[];accept();assert.equal(revengeTarget,null);
 self[3][9]=0;state.t=12;
 for(let i=0;i<3;i++){state.t+=4;self[3][7]++;accept()}
 assert.equal(medal.title,'KILLING SPREE');
 state.r++;accept();assert.equal(streak,0);assert.equal(medal,null);
 self[5]=2;accept();assert(me.air&&me.boost);
 assert.equal(arena.snapshot().p[0][5],2);
 self[5]=1;accept();assert(me.air&&!me.boost);
 console.log('Snapshot awards, slot reuse, hidden feed events and airborne compatibility passed')
`);

require('./simulation.cjs')(`
 const fire='#ff3212';
 startMatch();room={};
 arena.roster('self',[['other',{suit:2,nickname:'VIPER'}]]);
 const initial=JSON.parse(JSON.stringify(arena.snapshot()));
 const opponents=players.slice(1);
 const attacker=opponents.find(p=>p.peer);
 for(const p of [me,...opponents.filter(p=>!p.peer).slice(0,3)]){p.immune=p.armor=0;damage(p,attacker,14);damage(p,attacker,300)}
 const crowded=JSON.parse(JSON.stringify(arena.snapshot()));
 assert.equal(crowded.f.length,3);
 assert.equal(crowded.p[0][8],attacker.slot);
 assert(!crowded.f.some(([,victim])=>victim===me.slot));
 assert(arena.receive('self',initial));assert(arena.receive('self',crowded));
 assert.equal(revengeTarget,'other');assert.equal(deathBy,'VIPER');
 const comeback=JSON.parse(JSON.stringify(initial));
 comeback.t=3;comeback.p[0][3][8]=1;assert(arena.receive('self',comeback));
 comeback.t=4;comeback.p[0][3][7]=1;
 const victim=comeback.p.find(row=>row[1]==='other');
 victim[3][8]=1;victim[3][9]=2;victim[8]=33;
 assert(!arena.receive('self',comeback));assert.equal(revengeTarget,'other');
 victim[8]=me.slot;
 assert(arena.receive('self',comeback));assert.equal(medal.title,'REVENGE');
 console.log('Revenge survives simultaneous kills that overflow the public feed')
`);

require('./simulation.cjs')(`
 for(let id=0;id<layouts.length;id++){
  startMatch(id);room={};
  arena.roster('self',[['other',{suit:2,nickname:'PILOT'}]]);
  for(const gate of travel.filter(t=>t?.exit)){
   const {x,y,dx,dy,exit}=gate;
   spawn(me,{x,y});
   me.cmd=[1,0,1,atan2(dy,dx),0,me.gun,0,0];me.at=Date.now();
   for(let i=0;i<15&&dist(me,exit)>1;i++)remote(me,1/60);
   assert.equal(dist(me,exit),0);
   assert(arena.receive('self',JSON.parse(JSON.stringify(arena.snapshot()))));
   assert.equal(dist(me,exit),0);
   predict(1/60);assert(dist(me,exit)<.2)
  }
  for(const field of travel.filter(t=>t?.tier)){
   spawn(me,{x:field.x,y:field.y});traverse(me,field);
   for(let i=0;i<60;i++)gravity(me,1/90);
   const update=JSON.parse(JSON.stringify(arena.snapshot()));
   assert(arena.receive('self',update));
   assert(me.air&&me.lift===field.tier)
  }
  const sky=travel.find(t=>t?.tier===3);
  spawn(me,{x:sky.x,y:sky.y});traverse(me,sky);
  const y=map.findIndex((row,j)=>j>2&&row.split('').some((_,i)=>i>2&&i<N-3&&wall(i,j)));
  const x=map[y].split('').findIndex((_,i)=>i>2&&i<N-3&&wall(i,y));
  Object.assign(me,{x:x+.5,y:y+.5,z:10,vz:-7,cool:0});
  assert(aloft(me)&&!free(me.x,me.y));
  const above={x:me.x+1,y:me.y,z:10,lift:3};
  assert(sight(above,me)&&sight(me,above));
  const ammo=me.ammo[me.gun];shoot(me,me.angle);assert.equal(me.ammo[me.gun],ammo-1);
  const snap=JSON.parse(JSON.stringify(arena.snapshot()));
  const row=snap.p.find(r=>r[1]==='self');
  assert(free(row[3][0],row[3][1],.2)&&row[3][2]===5);
  const position=row[5];
  for(const bad of [[1,1],[x,y,5.5],[1,1,15],[-1,y,10],[x,null,10],6]){
   row[5]=bad;assert(!arena.receive('self',snap))
  }
  row[5]=position;assert(arena.receive('self',snap));
  assert(aloft(me)&&me.x===x+.5&&me.y===y+.5&&me.z===10);
  for(let i=0;i<200&&me.air;i++)predict(1/90);
  assert(!me.air&&!me.lift&&wall(me.x,me.y));
  assert.equal(me.x,x+.5);assert.equal(me.y,y+.5);
  assert.equal(me.z,surfaceZ(me.x,me.y));
  const roof=JSON.parse(JSON.stringify(arena.snapshot()));
  const entry=roof.elevated.find(v=>v[0]===me.slot);
  assert(entry&&arena.receive('self',roof));
  assert(!me.air&&wall(me.x,me.y));
  for(const bad of [[me.slot,me.x,me.y,0],[me.slot,-1,1,7],[me.slot,me.x,me.y,16],[32,5,5,5]]){
   assert(!arena.receive('self',{...roof,elevated:[bad]}))
  }
  assert(!arena.receive('self',{...roof,elevated:[entry,entry]}));
  traverse(me,sky);spawn(me);assert(!me.air&&!me.lift)
 }
 console.log('Gravity field snapshots, legacy positions and safe wall landings passed')
`);

require('./simulation.cjs')(`
 startMatch();
 const [pilot,a,b]=players;
 assert.deepEqual(playerScores(),[pilot]);
 a.id=ravagerId;spawn(a,starts[1]);
 a.immune=b.immune=0;damage(b,a,300);damage(b,a,300);
 assert.equal(feed.length,0);assert.equal(a.kills,1);
 assert.equal(rankedPlayers()[0],a);
 assert.deepEqual(playerScores(),[pilot]);
 damage(a,pilot,300);damage(a,pilot,300);assert.equal(feed.length,1);
 startMatch();room={};arena.roster('self',[['other',{suit:1,nickname:'RUBY'}]]);
 const bots=players.filter(p=>!human(p)),peer=players.find(p=>p.peer==='other');
 bots[0].id=ravagerId;spawn(bots[0],starts[bots[0].slot]);
 peer.kills=3;bots[0].kills=8;
 assert.deepEqual(playerScores(),[peer,me]);
 me.hp=1;me.immune=0;damage(me,bots[0],300);
 for(const q of bots.slice(1,5)){q.immune=0;damage(q,bots[0],300);damage(q,bots[0],300)}
 assert.equal(bots[0].kills,13);
 const snap=JSON.parse(JSON.stringify(arena.snapshot()));
 assert.equal(snap.f.length,1);
 snap.f.unshift([bots[0].slot,bots[1].slot,3.1]);
 assert(arena.receive('self',snap));assert.equal(feed.length,1);
 assert.equal(feed[0].q,me);assert.equal(feed[0].p.peer,'');
 assert.deepEqual(playerScores().map(p=>p.peer),['other','self']);
 console.log('Human-only scores and mixed kill feed retain player events through bot fights')
`);

require('./simulation.cjs')(`
 startMatch();room={};
 arena.roster('self',[['other',{suit:2,nickname:'RUBY'}]]);
 const victim=players.find(q=>q.peer==='other');
 players=[me,victim];
 spawn(me,{x:3.5,y:1.5});spawn(victim,{x:6.5,y:1.5});
 assert.equal(me.gun,1);assert.equal(victim.gun,1);takeWeapon(me,3);me.ammo[3]=2;me.cool=0;victim.immune=0;
 shoot(me,0);assert.equal(rails.length,1);assert.equal(me.ammo[3],1);
 advanceRails(.02);assert.equal(victim.hp,100);
 const snap=JSON.parse(JSON.stringify(arena.snapshot()));
 assert.equal(snap.rails.length,1);
 victim.y+=1;advanceRails(.13);assert.equal(victim.hp,100);
 assert(arena.receive('self',snap));assert.equal(rails[0].owner,me);
 assert.equal(rails[0].age,.02);predict(.01);assert.equal(rails[0].age,.03);
 assert(!arena.receive('self',{...snap,rails:[[0,1]]}));
 assert(!arena.receive('self',{...snap,rails:[[0,0,0,0,0,0,0,999,1]]}));
 const legacy={...snap};delete legacy.rails;delete legacy.railPower;delete legacy.charging;
 assert(arena.receive('self',legacy));assert.equal(rails.length,0);
 assert(arena.receive('self',snap));resetArena();assert.equal(rails.length,0);
 console.log('Railgun motion, evasion, snapshot compatibility and round cleanup passed')
`);

require('./simulation.cjs')(`
 startMatch();room={};
 arena.roster('self',[['other',{suit:2,nickname:'RUBY'}]]);
 const shooter=players.find(q=>q.peer==='other');
 players=[me,shooter];
 const press=fire=>arena.input('other',[0,0,0,0,0,3,fire,0]);
 let snap;
 for(const [ticks,damage] of [[0,110],[65,165],[180,220]]){
  spawn(shooter,{x:3.5,y:1.5});spawn(me,{x:6.5,y:1.5});
  takeWeapon(shooter,3);shooter.ammo[3]=2;me.hp=300;me.immune=me.armor=shooter.cool=0;
  press(1);
  for(let i=0;i<ticks;i++)remote(shooter,.01);
  assert.equal(shooter.ammo[3],2);assert.equal(rails.length,0);
  assert.equal(shooter.charge>0,!!ticks);
  if(ticks>120)assert.deepEqual(arena.snapshot().charging,[[shooter.slot,1.2]]);
  press(0);remote(shooter,.01);remote(shooter,.01);
  assert.equal(rails.length,1);assert.equal(shooter.ammo[3],1);
  snap=arena.snapshot();
  advanceRails(.03);assert.equal(me.hp,300);
  advanceRails(.5);assert.equal(me.hp,300-damage);
  assert.equal(rails.length,0)
 }
 assert.deepEqual(snap.railPower,[1]);
 press(1);remote(shooter,.05);press(-1);remote(shooter,.05);
 assert(!shooter.charge&&!rails.length);
 press(1);remote(shooter,.05);shooter.at-=900;remote(shooter,.05);
 assert(!shooter.charge&&!rails.length);
 assert(!arena.receive('self',{...snap,railPower:[1.1]}));
 assert(!arena.receive('self',{...snap,charging:[[shooter.slot,1.21]]}));
 assert(arena.receive('self',snap));assert.equal(rails[0].charge,1);
 startMatch();players=[me];takeWeapon(me,3);me.ammo[3]=2;held=true;
 for(let i=0;i<35;i++)tick(.01);
 assert.equal(me.ammo[3],1);assert.equal(rails.length,1);
 keys.KeyJ=true;
 for(let i=0;i<140;i++)tick(.01);
 assert.equal(me.ammo[3],1);assert.equal(me.charge,1.2);
 release();tick(.01);assert.equal(me.ammo[3],1);assert.equal(me.charge,0);
 console.log('Railgun taps, charge damage, release, cancellation and server snapshots passed')
`);

require('./simulation.cjs')(`
 startMatch();room={ready:true};
 arena.roster('self',[['other',{suit:2,nickname:'RUBY'}]]);
 const shooter=players.find(q=>q.peer==='other');
 players=[me,shooter];
 spawn(me,{x:6.5,y:1.5});takeWeapon(me,3);
 const ready=()=>{
  spawn(shooter,{x:3.5,y:1.5});takeWeapon(shooter,3);
  shooter.cool=0;shooter.ammo[3]=3;rails=[];
 };
 ready();
 // A tap between samples still sends down then up, with the original aim.
 mouse=held=true;me.angle=.25;look=.1;mouse=false;releaseRail();
 me.angle=-1;look=-.2;
 const down=arena.controls(),up=arena.controls();
 assert.equal(down[6],1);assert.equal(up[6],0);
 assert.deepEqual(up.slice(3,5),[.25,.1]);
 assert(!arena.railEdge(up));
 arena.input('other',down);arena.input('other',up);
 arena.input('other',[0,0,0,-1,-.2,3,1,0]);
 remote(shooter,.01);
 assert.equal(rails.length,1);assert.equal(rails[0].slope,.1);
 assert.equal(rails[0].dx,cos(.25));assert.equal(shooter.angle,-1);
 remote(shooter,.01);assert(shooter.charge>0);
 // Let the client see a second press before it samples the first release.
 mouse=held=true;arena.controls();mouse=false;releaseRail();mouse=held=true;
 assert.equal(arena.controls()[6],0);assert.equal(arena.controls()[6],1);
 mouse=false;releaseRail();cancelTrigger();
 assert.equal(arena.controls()[6],-1);
 for(const cancel of [[0,0,0,0,0,3,-1,0],[0,0,4,0,0,3,0,0],[0,0,0,0,0,1,0,0]]){
  ready();arena.input('other',down);remote(shooter,.01);
  arena.input('other',up);arena.input('other',cancel);remote(shooter,.01);
  assert.equal(rails.length,0);assert(!shooter.railRelease)
 }
 console.log('Rail release survives a fast re-press and clears on cancel, pause or weapon change')
`);

require('./simulation.cjs')(`
 startMatch();room={ready:true};
 arena.roster('self',[['other',{suit:2,nickname:'RUBY'}]]);
 const snap=arena.snapshot();
 assert(arena.receive('self',{...snap,steepAim:undefined}));
 look=-maxSlope;assert.equal(arena.controls()[4],-.52);
 assert(arena.receive('self',snap));
 const shooter=players.find(p=>p.peer==='other');
 players=[me,shooter];
 for(const slope of [-maxSlope,maxSlope]){
  spawn(shooter,{x:3.5,y:1.5});spawn(me,{x:4.5,y:1.5});
  takeWeapon(shooter,3);takeWeapon(me,3);shooter.z=max(0,-slope);me.z=max(0,slope);
  shooter.air=shooter.z>0;shooter.cool=me.immune=me.armor=0;
  me.angle=0;look=slope;
  const cmd=arena.controls();
  assert.equal(cmd[4],slope);
  arena.input('other',cmd);
  arena.input('other',[...cmd.slice(0,4),slope*2,3,0,0]);
  assert.equal(shooter.cmd[4],slope);
  arena.input('other',[...cmd.slice(0,6),1,0]);
  arena.input('other',cmd);remote(shooter,.01);
  assert.equal(rails[0].slope,slope);
  advanceRails(.5);assert.equal(me.hp,10)
 }
 console.log('Arena accepts steep shots both ways and rejects out-of-range pitch')
`);

require('./simulation.cjs')(`
 // Rejoin from a populated match. Neither its enemies nor solo's starter
 // Imp should appear before the first valid arena frame arrives.
 function connectRoom(){return {ready:false,leave(){}}}
 startMatch();assert.equal(players.length,8);
 arena.roster('self',[]);
 const live=arena.snapshot();
 online('PILOT',false);
 assert(arenaWaiting());assert.deepEqual(players,[me]);
 assert(!arena.receive('self',{...live,p:[]}));
 assert(arenaWaiting());assert.deepEqual(players,[me]);
 requestJump();assert(!me.air);
 assert(arena.receive('self',live));room.ready=true;
 assert(!arenaWaiting());assert.equal(players.length,8);
 room.ready=false;assert(arenaWaiting());room.ready=true;
 assert(arena.receive('self',{...live,left:0,nextIn:5}));
 assert(arenaWaiting());requestJump();assert(!me.air);
 resetArena();assert(arena.receive('self',arena.snapshot()));
 assert(!arenaWaiting());assert.equal(players.length,8);
 disconnect();startMatch();assert(!arenaWaiting());assert.equal(players.length,8);
 console.log('Joining, reconnecting and map countdowns wait for live fighters')
`);

require('./simulation.cjs')(`
 startMatch();room={ready:true};arena.roster('self',[['other',{suit:1,nickname:'ACE'}]]);
 const remotePlayer=players.find(p=>p.peer==='other');
 const press=n=>arena.input('other',[0,0,0,0,0,3,0,n]);
 press(0);remote(remotePlayer,.01);
 press(1);for(let i=0;i<33;i++)tick(1/90);
 assert(remotePlayer.air&&!remotePlayer.airJumped);
 press(2);tick(1/90);assert(remotePlayer.airJumped);
 const snap=arena.snapshot(),v=remotePlayer.vz;
 press(3);tick(1/90);assert(remotePlayer.vz<v);
 assert(!arena.receive('other',{...snap,airJumps:[me.slot]}));
 assert(!arena.receive('other',{...snap,airJumps:[remotePlayer.slot,remotePlayer.slot]}));
 assert(arena.receive('other',snap));assert(me.airJumped);
 const seq=jumpSeq;requestJump();assert.equal(jumpSeq,seq);
 for(let i=0;i<110;i++)predict(1/90);
 assert(!me.air&&!me.airJumped);
 requestJump();assert.equal(jumpSeq,seq+1);
 console.log('Double jump survives snapshots, rejects a third press and resets on landing')
`);

require('./simulation.cjs')(`
 for(const charge of [0,1]){
  startMatch();
  const [,front,middle,back,behindWall]=players;
  players=players.slice(0,5);spawn(me,{x:1.5,y:1.5});takeWeapon(me,3);me.cool=0;
  // A glancing hit on the first fighter must not pull the bolt sideways.
  function target(p,x,y){Object.assign(p,{x,y,z:0,immune:0,armor:0,hp:300})}
  target(front,2.5,1.8);target(middle,4.5,1.25);
  target(back,7.5,1.5);target(behindWall,18.5,1.5);
  shoot(me,0,charge);advanceRails(.03);
  assert.equal(front.hp,0);assert.equal(middle.hp,300);
  advanceRails(.4);
  assert.equal(rails.length,0);
  assert.deepEqual(players.slice(1).map(p=>p.hp),[0,0,0,300]);
 }
 for(const [charge,radius] of [[0,.8],[.5,1.4],[1,2]]){
  startMatch();clock=4;
  const monsters=players.slice(1,6),outside=players[6],shielded=players[7];
  spawn(me,{x:18.5,y:2.5});takeWeapon(me,3);
  Object.assign(me,{angle:0,charge:.1+1.1*charge,cool:0});
  for(const [i,q] of monsters.entries()){
   q.id=byDifficulty[i];
   spawn(q,{x:20.5+i*2,y:2.5+(i%2?.72:-.72)});
   Object.assign(q,{hp:500,armor:200,immune:0})
  }
  // Keep the edge probes in open space even at the full four-meter width.
  Object.assign(monsters[4],{x:25.5,y:2.5+radius-.01});
  spawn(outside,{x:30.5,y:2.5+radius+.01});outside.immune=0;
  spawn(shielded,{x:32.5,y:2.5});shielded.immune=1;
  assert(free(monsters[4].x,monsters[4].y)&&free(outside.x,outside.y));
  assert.equal(railLineup(me,0),3);
  shoot(me,0,charge);
  assert.equal(rails[0].dy,0);
  me.gun=1;advanceRails(.5);
  assert(monsters.every(q=>q.dead&&!q.stagger));
  assert.equal(me.kills,5);
  assert(!outside.dead&&!shielded.dead)
 }
 // The visible fireball also catches an airborne enemy. A target past
 // its round edge is safe even if both offsets are less than the radius.
 const muzzle={x:18.5,y:2.5,z:.54};
 const distance=(side,z,charge)=>plasmaDistance(muzzle,1,0,0,{x:25.5,y:2.5+side,z},charge);
 assert.equal(distance(0,1.9,.5),Infinity);
 assert.equal(distance(0,1.9,1),7);
 assert.equal(distance(1.5,1.5,1),Infinity);
 assert.equal(distance(1.3,1.3,1),7);
 console.log('Plasma pierces all five monster tiers without a stun and respects charge width, shields and cover')
`);

require('./simulation.cjs')(`
 startMatch();room={};arena.roster('host',[['second',{suit:1}]]);
 const other=players.find(p=>p.peer==='second');
 players=[me,other];
 const x=10.5+inset,y=15.5+inset;
 spawn(me,{x,y:y+1});spawn(other,{x,y});me.immune=me.armor=0;
 const input=(k,fire)=>arena.input('second',[0,0,0,Math.PI/2,0,k,fire,0]);
 other.ammo.fill(0);other.ammo[1]=1;other.cool=0;other.gun=1;
 input(1,1);tick(.01);assert.equal(other.gun,fang);assert.equal(me.hp,86);
 // The server continues held fire even while the old gun request is in flight.
 for(let i=0;i<24;i++)tick(.01);
 assert.equal(me.hp,41);assert(other.ammo.every(n=>n===0));
 input(1,0);tick(.01);assert.equal(other.gun,fang);
 replenish(other,1);assert.equal(other.gun,1);
 input(fang,0);tick(.01);assert.equal(other.gun,fang);
 const snap=JSON.parse(JSON.stringify(arena.snapshot()));
 assert.deepEqual(snap.blades,[other.slot]);
 assert.equal(snap.p[1][3][6],1);assert.equal(snap.p[1][4].length,6);
 assert(!arena.receive('second',{...snap,blades:[other.slot,other.slot]}));
 assert(!arena.receive('second',{...snap,blades:[34]}));
 assert(arena.receive('second',snap));assert.equal(me.gun,fang);
 assert.equal(arena.controls()[5],fang);
 delete snap.blades;assert(arena.receive('second',snap));assert.equal(me.gun,1);
 console.log('Arena handles held fire into melee, direct selection and legacy snapshots')
`);

require('./simulation.cjs')(`
 startMatch();room={ready:true};arena.roster('self',[['other',{suit:1,nickname:'ACE'}]]);
 const pilot=players.find(p=>p.peer==='other');
 spawn(pilot,{x:2.5,y:1.5});
 const send=(flag,n)=>arena.input('other',[0,0,flag,0,0,3,0,n]);
 send(1,0);remote(pilot,.01);
 send(1,1);remote(pilot,.01);assert(!pilot.dash);
 send(2,1);send(0,1);remote(pilot,.01);
 assert(pilot.dash.t>0&&pilot.x>2.5);
 const snap=arena.snapshot();
 send(3,1);remote(pilot,.01);
 assert(pilot.dash.t<snap.airDashes[0][3]);
 for(let i=0;i<18;i++)remote(pilot,.01);
 assert(abs(pilot.x-5.7)<.001);assert.equal(pilot.dash.t,0);
 assert(arena.receive('other',snap));assert(me.dash?.t>0);
 const dash=snap.airDashes[0];
 for(const invalid of [[dash,dash],[[me.slot,2,0,.1]],[[me.slot,0,1,.5]],[[42,1,0,.1]]]){
  assert(!arena.receive('other',{...snap,airDashes:invalid}))
 }
 for(let i=0;i<20;i++)predict(.01);
 assert(abs(me.x-5.7)<.002);assert.equal(me.dash.t,0);
 spawn(me,starts[0]);requestJump();keys.ShiftRight=true;requestDash();keys.ShiftRight=false;
 assert.equal(arena.controls()[2],2);assert.equal(arena.controls()[2],0);
 room.ready=false;spawn(me,starts[0]);jump(me);requestDash();assert(!me.dash);
 console.log('Server consumes one dash per flight, respects taps and validates predicted dash state')
`);

require('./simulation.cjs')(`
 // Strafe onto the Crucible's Sky Lift, brake, dash sideways, then fire
 // through three stationary fighters on the way down.
 startMatch();
 players=players.slice(0,4);
 spawn(me,{x:16.55,y:18.5});takeWeapon(me,3);me.ammo[3]=2;
 me.angle=Math.PI/2;
 bot=()=>{};
 for(const [i,p] of players.slice(1).entries()){
  spawn(p,{x:18.5,y:24.15+i*.7});
  Object.assign(p,{hp:100,armor:25,immune:0})
 }
 let flight=0;
 for(let i=0;i<320;i++){
  if(flight===150)assert(airDash(me,0,1,me.angle));
  keys={KeyA:i<37,KeyD:flight>=55&&flight<67,KeyJ:i<265};
  look=-me.z/6.35;
  if(i===265){
   assert(me.air&&me.dash&&me.lift===3);
   assert.equal(railStrength(me),1);
   assert.equal(railLineup(me,look),3);
   players[1].immune=1;assert.equal(railLineup(me,look),2);
   players[1].immune=0
  }
  tick(.01);
  if(me.air)flight++
 }
 assert.equal(me.kills,3);assert.equal(me.ammo[3],1);
 assert.equal(medal.title,'TRIPLE KILL');assert(medal.aerial);assert.equal(medal.pierced,3);
 me.cool=0;shoot(me,me.angle);assert.equal(me.gun,1);assert.equal(me.ammo[1],48);
 spawn(me);assert.equal(me.ammo[3],0);assert.equal(me.airFrag,null);
 console.log('Sky Lift, sideways dash, fully charged airborne triple and Pulse fallback passed')
`);

require('./simulation.cjs')(`
 const fire='#ff5514';
 for(const airborne of [false,true]){
  startMatch();room={ready:true};arena.roster('self',[]);
  players=players.slice(0,4);
  spawn(me,{x:1.5,y:1.5});takeWeapon(me,3);me.cool=0;me.angle=0;
  for(const [i,p] of players.slice(1).entries()){
   spawn(p,{x:3.5+i*2,y:1.5});p.immune=p.armor=0;damage(p,me,14)
  }
  const snapshot=()=>JSON.parse(JSON.stringify(arena.snapshot()));
  const start=snapshot();
  me.air=airborne;shoot(me,0,1);me.air=!airborne;
  advanceRails(.06);const first=snapshot();
  advanceRails(.1);const third=snapshot();third.f=[];
  assert.equal(me.kills,3);assert.equal(medal.aerial,airborne);
  assert(arena.receive('self',start));
  assert(arena.receive('self',first));
  assert.equal(medal?.title,airborne?aerialTitle:undefined);
  assert(!arena.receive('self',{...third,airFrags:[[me.slot,3,33]]}));
  assert(arena.receive('self',third));
  assert.equal(medal.title,'TRIPLE KILL');assert.equal(medal.aerial,airborne);
  assert.equal(medal.pierced,airborne?3:0);
  const once=medal;assert(arena.receive('self',third));assert.equal(medal,once);
  resetArena();assert.deepEqual(arena.snapshot().airFrags,[]);
  room=null
 }
 console.log('Aerial medals use launch state across snapshots, landing, lost feed and repeated frames')
`);

require('./simulation.cjs')(`
 preparePlayer(0);room={ready:true};me={x:N/2,y:N/2};players=[];
 arena.roster(null,[['self',{suit:1,impSeats:true}]]);
 resetArena();
 const extras=players.filter(p=>p.slot>=8);
 assert.equal(extras.length,4);
 secondsLeft=12;
 for(const p of extras){
  assert.equal(reinforcement(p),impId);
  p.dead=.001
 }
 tick(.01);
 const snap=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(arena.receive('self',snap));
 assert.equal(players.length,12);assert.equal(me.owned,2);
 assert.equal(playerRespawnDelay(),1.65);
 me.immune=0;assert.equal(spawnGuard(me),0);
 const extra=snap.p.find(p=>p[0]===8);
 extra[6]=-1;
 assert(!arena.receive('self',snap));
 console.log('Extra Imp reinforcements, snapshot validation and solo arena pressure passed')
`);

{
 const source=require('node:fs').readFileSync('src/game.js','utf8');
 require('./simulation.cjs')(`
  const roster=${JSON.stringify(require('../image-assets/avatars/roster.json'))};
  ${source.slice(source.indexOf('const profileKey='),source.indexOf('const joinForm='))}
  let stored;
  const localStorage={getItem:()=>stored,setItem:(key,value)=>{assert.equal(key,profileKey);stored=value}};
  const suits=new Set(),paints=new Set();
  let last={};
  for(let i=0;i<avatarCount*32;i++){
   const next=rollPlayer(last);
   assert(validName(next.nickname));
   for(const key of ['nickname','suit','color'])assert.notEqual(next[key],last[key]);
   suits.add(next.suit);paints.add(next.color);
   savePlayer(next);assert.deepEqual(savedPlayer(),next);last=next
  }
  assert.equal(suits.size,avatarCount);assert.equal(paints.size,8);
  for(const bad of [{nickname:'BOT'},{suit:'0'},{suit:avatarCount},{suit:-1},{color:-1},{color:32},{color:1.2}]){
   stored=JSON.stringify({...last,...bad});assert.equal(savedPlayer(),undefined)
  }
  stored='{';assert.equal(savedPlayer(),undefined);
  localStorage.getItem=localStorage.setItem=()=>{throw Error('disabled')};
  assert.equal(savedPlayer(),undefined);savePlayer(last);
  console.log('Player setup rolls all choices, remembers them and tolerates unavailable storage')
 `)
}

require('./simulation.cjs')(`
 function connectRoom(api,opts){
  assert.equal(api.suit(),35);assert.equal(opts.color,0);
  return {ready:true,leave(){}}
 }
 online('PILOT',false,35,0);
 assert.equal(me.id,3);assert.equal(me.suit,35);
 arena.roster('self',[['other',{suit:34,color:17}]]);
 resetArena();
 const snap=arena.snapshot();
 assert(arena.receive('self',snap));
 assert.equal(me.color,0);assert.equal(me.id,3);assert.equal(me.suit,35);
 const other=players.find(p=>p.peer==='other');
 assert.equal(palette(other),humanColors[17]);
 leaveRemains(other);assert.equal(palette(corpses.at(-1)),humanColors[17]);
 assert.equal(corpses.at(-1).suit,34);
 for(const avatars of [[],null,{},snap.avatars.map(()=>avatarCount),snap.avatars.map(()=>-1),snap.avatars.map(()=>1)]){
  assert(!arena.receive('self',{...snap,avatars}))
 }
 assert(arena.receive('self',{...snap,avatars:undefined}));
 assert.equal(me.suit,me.id);
 for(const invalid of [[],null,{},snap.colors.map(()=>0),snap.colors.map(()=>-1),snap.colors.map(()=>32)]){
  assert(!arena.receive('self',{...snap,colors:invalid}))
 }
 assert(arena.receive('self',{...snap,colors:undefined}));
 for(const p of players.filter(p=>p.peer))assert.equal(palette(p),humanColors[p.slot]);
 console.log('Chosen avatar and colors, corpse tint, invalid and legacy snapshots passed')
`);

require('./simulation.cjs')(`
 const fighter={gun:3,lastGun:0,burst:.05};
 assert.equal(heldWeapon(fighter),0);
 fighter.burst=-.02;assert.equal(heldWeapon(fighter),3);
 fighter.lastGun=fang;assert.equal(heldWeapon(fighter),fang);
 fighter.burst=-.18;assert.equal(heldWeapon(fighter),3);
 console.log('Player sprites and badges finish the outgoing shot and quick melee swing before changing weapons')
`);

require('./simulation.cjs')(`
 startMatch();
 const attacker=players[1],right=Math.PI/2;
 me.angle=0;me.immune=1;
 damage(me,attacker,5);
 assert(!me.flinch);
 me.immune=0;
 const bolt={owner:attacker,gun:1,vx:0,vy:1};
 damage(me,attacker,5,false,bolt);
 assert.equal(me.flinch.angle,-right);
 assert.equal(me.flinch.power,.55);
 me.angle=1;tick(.04);
 assert.equal(me.flinch.angle,-right);
 assert.equal(me.flinch.age,.04);
 assert.equal(hitBearing(me,attacker,{owner:attacker,gun:3,dx:0,dy:-1}),right);
 damage(me,me,30,false,{owner:me,gun:2,x:me.x,y:me.y+1});
 assert.equal(me.flinch.angle,right-1);
 assert(Math.abs(me.flinch.power-1.3)<1e-6);
 spawn(me,starts[0]);
 assert(!me.flinch&&!me.incoming);
 console.log('Solo impact direction follows incoming bolts, rails and self blasts and resets on spawn')
`);

require('./simulation.cjs')(`
 startMatch();room={ready:true};
 arena.roster('self',[['other',{suit:1,nickname:'ACE'}]]);
 const pilot=players.find(p=>p.peer==='other');
 pilot.angle=0;pilot.immune=0;
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 const initial=snap();
 clock=.1;
 damage(pilot,me,20,false,{owner:me,gun:1,vx:0,vy:-2});
 const first=snap();
 assert.deepEqual(first.incoming,[[pilot.slot,.1,1.571,20]]);
 clock=.2;
 damage(pilot,me,5,false,{owner:me,gun:3,dx:0,dy:1});
 const second=snap();
 clock=.5;assert.deepEqual(snap().incoming,[]);
 assert(arena.receive('other',initial));
 const row=first.incoming[0];
 for(const incoming of [[row,row],[[-1,.1,0,20]],[[pilot.slot,.1,4,20]],[[pilot.slot,.1,0,0]],
    [[pilot.slot,.2,0,10]],[[pilot.slot,.1,NaN,2]],{}]){
  assert(!arena.receive('other',{...first,incoming}));assert(!me.flinch)
 }
 assert(arena.receive('other',first));
 assert(Math.abs(me.flinch.angle-1.571)<.001);assert.equal(me.flinch.power,1);
 predict(.05);me.angle=.4;
 assert(arena.receive('other',first));assert.equal(me.flinch.age,.05);
 assert(Math.abs(me.flinch.angle-1.571)<.001);
 assert(arena.receive('other',second));
 assert(Math.abs(me.flinch.angle+1.971)<.001);assert.equal(me.flinch.age,0);
 for(let i=0;i<10;i++)predict(.05);
 assert(!me.flinch);
 assert(arena.receive('other',second));assert(!me.flinch);
 assert(arena.receive('other',initial));
 assert(arena.receive('other',{...first,incoming:undefined}));
 assert(!me.flinch&&ouch>0);
 console.log('Network impacts validate, trigger once, preserve local facing and support older arenas')
`);

require('./simulation.cjs')(`
 const fire='#ff3212';
 startMatch();room={ready:true};
 arena.roster('self',[['other',{suit:2,nickname:'ACE'}]]);
 const pilot=players.find(p=>p.peer==='other');
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 pilot.angle=0;pilot.immune=0;
 const initial=snap();
 clock=.1;damage(pilot,me,20,false,{owner:me,gun:1,vx:0,vy:-2});
 const struck=snap();
 clock=.25;pilot.angle=2;pilot.hurt=-.03;
 const recovery=snap();
 clock=.3;pilot.air=true;pilot.z=2;
 damage(pilot,me,300,false,{owner:me,gun:1,vx:0,vy:2});
 const killed=snap();
 const observerView=()=>players.find(p=>p.peer==='other');
 assert(arena.receive('self',initial));assert.equal(observerView().hitAngle,undefined);
 assert(arena.receive('self',struck));const direction=observerView().hitAngle;
 assert(Math.abs(direction-1.571)<.001);
 assert(arena.receive('self',recovery));assert.equal(observerView().hitAngle,direction);
 assert(arena.receive('self',killed));assert.equal(corpses.length,1);
 const body=corpses[0];
 assert.equal(body.hitAngle,wrap(-1.571-2));
 assert.equal(body.angle,2);assert.equal(body.startZ,2);
 assert.equal(body.z,surfaceZ(body.x,body.y));
 predict(.25);assert(arena.receive('self',killed));
 assert.equal(corpses.length,1);assert.equal(body.lifetime-body.t,.25);
 predict(1.25);assert.equal(corpses.length,1);
 assert.equal(remainsOpacity(body.lifetime-body.t),.5);
 predict(.5);assert.equal(corpses.length,0);
 assert(arena.receive('self',initial));assert.equal(observerView().hitAngle,undefined);
 assert(arena.receive('self',{...struck,incoming:undefined}));
 assert(arena.receive('self',{...recovery,incoming:undefined}));
 assert.equal(observerView().hitAngle,0);
 console.log('Remote hit direction, recovery, airborne death and remains lifetime passed')
`);

require('./simulation.cjs')(`
 startMatch();me.immune=0;me.angle=0;me.gun=1;me.lastGun=fang;me.burst=-.1;
 const delay=playerRespawnDelay();
 damage(me,me,300,false,{owner:me,gun:2,x:me.x-1,y:me.y});
 assert.equal(me.dead,delay);assert.equal(me.flinch.gun,fang);
 assert.equal(me.flinch.angle,Math.PI);assert.equal(me.flinch.power,1.3);
 for(let i=0;i<14;i++)tick(.05);
 assert(Math.abs(me.flinch.age-.7)<1e-6);
 tick(.06);assert(!me.flinch);assert(Math.abs(me.dead-(delay-.76))<1e-6);
 spawn(me,starts[0]);assert(!me.flinch);
 console.log('Solo death retains quick melee through a rear blast without extending respawn')
`);

require('./simulation.cjs')(`
 const fire='#ff4a21';
 startMatch();room={ready:true};
 arena.roster('self',[['other',{suit:1,nickname:'ACE'}]]);
 const pilot=players.find(p=>p.peer==='other');
 pilot.immune=0;pilot.angle=-1;pilot.hp=50;
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 const initial=snap();
 clock=.1;damage(pilot,me,300,false,{owner:me,gun:1,vx:0,vy:-2});
 const fatal=snap();
 clock=.45;const late=snap();assert.equal(late.incoming.length,0);
 spawn(pilot,starts[1]);const respawn=snap();
 assert(arena.receive('other',initial));
 me.angle=.5;me.lastGun=3;me.burst=.06;
 assert(arena.receive('other',fatal));
 assert(me.dead);assert.equal(me.flinch.gun,3);
 assert(Math.abs(me.flinch.angle-1.071)<.001);
 const fall=me.flinch;
 for(let i=1;i<=16;i++){
  predict(.05);assert(arena.receive('other',i<6?fatal:late));
  if(i<15){
   assert.equal(me.flinch,fall);
   assert(Math.abs(me.flinch.age-i*.05)<1e-6)
  }
 }
 assert(!me.flinch);
 assert(arena.receive('other',respawn));assert(!me.dead&&!me.flinch);
 assert(arena.receive('other',initial));
 assert(arena.receive('other',{...fatal,incoming:undefined}));
 assert(me.dead);assert.equal(me.flinch.power,0);
 assert(arena.receive('other',respawn));assert(!me.flinch&&!ouch);
 me.synced=false;
 assert(arena.receive('other',fatal));assert(!me.flinch);
 console.log('One fall per death across repeated hits, late frames, legacy rooms and reconnects')
`);

require('./simulation.cjs')(`
 const heard=[];
 sound=(name,volume,source,listener,pitch)=>{
  if(source?.peer==='shooter'&&listener?.peer==='watch')heard.push([name,pitch])
 };
 for(const id of layouts.keys())for(const k of [...slots,'quick','last']){
  room=null;startMatch(id);room={};
  arena.roster('watch',[['shooter',{suit:1}]]);
  players=players.filter(p=>p.peer);
  const remotePilot=()=>players.find(p=>p.peer==='shooter');
  const p=remotePilot(),gun=k==='quick'?fang:k==='last'?2:k;
  Object.assign(p,{gun:k==='quick'?1:gun,owned:63,ammo:capacities.slice(),cool:0,immune:0});
  if(k==='last')p.ammo[2]=1;
  const snapshot=()=>JSON.parse(JSON.stringify(arena.snapshot()));
  const initial=snapshot();
  clock=1;
  const bearing=p.angle;
  if(k==='quick')quickStrike(p);
  else shoot(p,bearing);
  p.angle=wrap(bearing+Math.PI/2);
  // Miss both initial updates. The raw flash and the outgoing gun may be gone.
  clock+=.12;p.burst-=.12;p.cool-=.12;
  const late=snapshot();
  assert(p.burst<0);
  if(k==='last')assert.notEqual(p.gun,gun);
  assert(arena.receive('watch',initial));
  heard.length=0;
  const [row]=late.discharges;
  assert.equal(row[2],gun);
  assert.equal(row.length,4);
  if(gun!==fang){
   assert.deepEqual(late.shotAngles,[[p.slot,quant(wrap(bearing))]]);
   for(const invalid of [[[p.slot,4]],[[p.slot,0],[p.slot,1]],[[p.slot,null]],[[99,0]]])
    assert(!arena.receive('watch',{...late,shotAngles:invalid}))
  }
  for(const malformed of [[row,row],[[p.slot,1,7,0]],[[p.slot,2,gun,0]],[[p.slot,1,gun,2]]])
   assert(!arena.receive('watch',{...late,discharges:malformed}));
  assert(arena.receive('watch',late));
  assert.equal(heldWeapon(remotePilot()),gun);
  assert.equal(remotePilot().burst,flashTime(gun));
  if(gun!==fang){
   const pose={angle:bearing-Math.PI/2};
   for(const frame of [0,1,2])assert.equal(pilotFacing(remotePilot(),pose,gun,frame),quant(wrap(bearing)));
   assert.equal(pilotFacing(remotePilot(),pose,gun,3),pose.angle);
   assert.equal(pilotFacing({...remotePilot(),shotAngle:undefined},pose,gun,0),remotePilot().angle)
  }
  predict(.03);
  const afterPrediction=remotePilot().burst;
  assert(arena.receive('watch',late));
  assert.equal(remotePilot().burst,afterPrediction);
  assert(arena.receive('watch',{...late,t:late.t+.05}));
  assert(remotePilot().burst<flashTime(gun));
  assert.deepEqual(heard,[[weaponSounds[gun],gun===5?1.189:1]]);
  // An observer joining mid-shot must not replay it on the next update.
  me.synced=false;heard.length=0;
  assert(arena.receive('watch',late));assert(arena.receive('watch',late));
  assert.equal(heard.length,0)
 }
 console.log('Remote fire, quick strikes and last shots survive skipped and repeated updates on every map')
`);

require('./simulation.cjs')(`
 const fire='#ff4a21';
 startMatch();
 const opening=me.arrival;
 assert.deepEqual(opening,{respawn:false,gun:1});
 assert.equal(me.cool,.28);assert.equal(me.immune,spawnShield);
 assert(players.every(q=>q===me||!q.arrival));
 spawn(me);
 assert.notEqual(me.arrival,opening);assert.deepEqual(me.arrival,{respawn:true,gun:1});
 assert.equal(me.cool,.28);assert.equal(me.immune,spawnShield);
 room={ready:true};arena.roster('self',[['other',{suit:1,nickname:'ACE'}]]);
 const pilot=players.find(p=>p.peer==='other');
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 const join=snap();
 assert(!JSON.stringify(join).includes('arrival'));
 pilot.immune=0;pilot.hp=50;damage(pilot,me,300);const dead=snap();
 spawn(pilot);const alive=snap();
 assert(arena.receive('other',join));const first=me.arrival;
 assert.deepEqual(first,{respawn:false,gun:1});
 assert(arena.receive('other',join));assert.equal(me.arrival,first);
 assert(arena.receive('other',dead));assert(!me.arrival);
 assert(arena.receive('other',alive));const again=me.arrival;
 assert.deepEqual(again,{respawn:true,gun:1});
 assert(arena.receive('other',alive));assert.equal(me.arrival,again);
 assert(arena.receive('other',{...alive,left:0,nextIn:3}));assert(!me.arrival);
 assert(arena.receive('other',{...join,r:join.r+1}));
 assert.deepEqual(me.arrival,{respawn:false,gun:1});
 assert(arena.receive('other',{...alive,r:join.r+1}));assert(me.arrival.respawn);
 console.log('Solo and network arrivals follow each life exactly once, including missed death frames')
`);

require('./simulation.cjs')(`
 ${require('node:fs').readFileSync('arena/pilots.js','utf8')}
 me={x:N/2,y:N/2};room={};
 const visits=pilotVisits(),peers=[['real',{suit:0,nickname:'ACE',impSeats:true}]];
 const profiles=new Map(),control=pilotInput;
 pilotInput=(p,profile,dt)=>{
  if(profiles.has(p.peer))assert.equal(profile,profiles.get(p.peer));
  else profiles.set(p.peer,profile);
  control(p,profile,dt)
 };
 visits.roster(peers,0);resetArena();
 let peak=0;
 for(let ms=1000;ms<=900000;ms+=1000){
  if(ms%125000===0)resetArena();
  if(ms%30000===0)visits.roster(peers,ms);
  visits.update(ms,.05);tick(.01);
  const visitors=players.filter(aiPilot);
  assert(visitors.length<=3);
  assert.equal(new Set(visitors.map(p=>profiles.get(p.peer).style)).size,visitors.length);
  peak=max(peak,visitors.length);
  if(ms%20000===0)for(const p of visitors)spawn(p)
 }
 assert.equal(peak,3);
 assert(profiles.size>4);
 const pilot=players.find(aiPilot),ace=players.find(p=>p.peer==='real');
 pilot.immune=0;pilot.hp=50;damage(pilot,ace,300);
 assert.equal(ace.botFrags,1);assert.equal(ace.humanFrags,0);
 const state=JSON.parse(JSON.stringify(arena.snapshot()));
 preparePlayer(0,0);
 assert(arena.receive('real',state));
 assert(standings().some(p=>aiPilot(p)&&p.name===pilot.name));
 console.log('AI profiles stay distinct across visits and persist through deaths and map rotation')
`);

require('./simulation.cjs')(`
 ${require('node:fs').readFileSync('arena/pilots.js','utf8')}
 me={x:N/2,y:N/2};room={};
 // Exercise the real visit scheduler without simulating hours of combat.
 pilotInput=()=>{};
 let total=0,arrivals=0,departures=0;
 const duration=3600;
 for(let index=0;index<10;index++){
  players=[];roundId=0;
  const visits=pilotVisits(index);
  visits.roster([['real',{suit:0,nickname:'ACE',impSeats:true}]],0);
  resetArena();
  const ids=()=>players.filter(aiPilot).map(p=>p.peer);
  let previous=ids(),sum=0,joined=0,left=0,alone=0;
  for(let second=1;second<=duration;second++){
   const phase=(second+index*12.5)%125;
   if(phase<1)resetArena();
   if(phase<120)visits.update(second*1000,.05);
   const current=ids();
   assert(current.length<=3);
   if(!current.length)alone++;
   const added=current.filter(id=>!previous.includes(id)).length;
   const gone=previous.filter(id=>!current.includes(id)).length;
   assert(added+gone<=1);
   joined+=added;left+=gone;sum+=current.length;
   previous=current
  }
  // The hour can cut through a pair of skipped slots at either end.
  assert(Math.abs(joined-48)<=2&&Math.abs(left-48)<=2);
  assert(Math.abs(alone/duration-.1)<.05);
  assert(Math.abs(sum/duration-1.6)<.15);
  total+=sum;arrivals+=joined;departures+=left
 }
 console.log('Public AI over ten room-hours:',total/(10*duration),'average,',arrivals,'joined,',departures,'left')
`);
require('./simulation.cjs')(`
 startMatch(0);room={};arena.roster('self',[['other',{suit:2}]]);
 const q=players.find(p=>p.peer==='other');
 Object.assign(me,{x:17.5,y:17.5,z:-.72});
 Object.assign(q,{x:17.5,y:17.5,z:.72});
 enemyDrops=[{x:17.5,y:17.5,z:-.72,k:'h',until:clock+2}];
 const snapshot=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(arena.receive('self',snapshot));
 const upper=players.find(p=>p.peer==='other');
 assert.equal(me.z,-.72);assert.equal(upper.z,.72);
 assert(!sight(me,upper));assert(inReach(me,enemyDrops[0]));assert(!inReach(upper,enemyDrops[0]));
 for(const [x,y,z] of [[17.5,17.5,-.73],[17.5,17.5,-.1],[12.5,10.5,-.72],[19.5,9.5,1.3]]){
  assert(!arena.receive('self',{...snapshot,elevated:[[me.slot,x,y,z]]}));
  assert.equal(me.z,-.72)
 }
 assert(!arena.receive('self',{...snapshot,alternateDrops:[1]}));
 Object.assign(me,{x:19.5,y:9.5,z:1.44});Object.assign(upper,{x:19.5,y:9.5,z:0});
 enemyDrops=[{x:19.5,y:9.5,z:1.44,k:'h',until:clock+2}];
 assert(arena.receive('self',JSON.parse(JSON.stringify(arena.snapshot()))));
 assert.equal(me.z,1.44);assert.equal(enemyDrops[0].z,1.44);
 assert(!inReach(players.find(p=>p.peer==='other'),enemyDrops[0]));
 console.log('Stacked players and supply drops preserve their floor across snapshots')
`);

require('./simulation.cjs')(`
 for(const [id,x,y,low,top] of [[1,17.5,17.5,-1.44,1.44],[2,23.5,20.5,0,5.04]]){
  startMatch(id);room={};arena.roster('self',[['other',{suit:2}]]);
  const q=players.find(p=>p.peer==='other');
  Object.assign(me,{x,y,z:low});Object.assign(q,{x,y,z:top});
  const snapshot=JSON.parse(JSON.stringify(arena.snapshot()));
  assert(arena.receive('self',snapshot));
  assert.equal(me.z,low);
  const upper=players.find(p=>p.peer==='other');
  assert.equal(upper.z,top);assert(!sight(me,upper));
  if(id===2){
   const crown=caches.find(d=>d.x===x&&d.y===y);
   assert(crown&&rank(crown.gun)===4&&crown.t===25);
   assert(!inReach(me,crown));assert(inReach(upper,crown))
  }
  for(const z of [low-.1,top-.1]){
   assert(!arena.receive('self',{...snapshot,elevated:[[me.slot,x,y,z]]}));
   assert.equal(me.z,low)
  }
  room=null
 }
 console.log('Ravine and Crown heights, cover and weapon access survive multiplayer snapshots')
`);

require('./simulation.cjs')(`
 ${require('node:fs').readFileSync('src/pilot-motion.js','utf8').replace('export ','')}
 startMatch();
 let now=0;
 const performance={now:()=>now},motion=createPilotMotion();
 room={ready:true,motion};
 arena.roster('self',[]);
 const packet=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(arena.receive('self',packet));
 const start={x:me.x,y:me.y};
 keys.KeyW=true;
 for(let i=0;i<15;i++){now+=10;predict(.01)}
 keys.KeyW=false;
 const predicted={x:me.x,y:me.y};
 assert(dist(start,predicted)>.4);
 // Simulate a 150 ms stall followed by three public-room snapshots
 // that haven't seen the forward input yet.
 ${require('node:fs').readFileSync('src/game.js','utf8').match(/function chargeClear[\s\S]*?\n}/)[0]}
 const camera=()=>motion.camera(me,chargeClear);
 for(let i=0;i<3;i++){
  packet.t+=.05;assert(arena.receive('self',packet));
  assert(dist(camera(),predicted)<1e-8);
  assert.equal(renderPose(me),me)
 }
 const correction=dist(me,predicted);
 assert(correction>.35&&correction<.36);
 const position={x:me.x,y:me.y};
 for(let i=1;i<=12;i++){
  now+=10;
  assert(Math.abs(dist(me,camera())-correction*(1-i/12))<1e-8);
  assert.equal(dist(me,position),0)
 }
 now++;assert.equal(camera(),me);
 console.log('Bunched snapshots correct the simulation immediately and the camera over 120 ms')
`);

require('./simulation.cjs')(`
 ${require('node:fs').readFileSync('src/pilot-motion.js','utf8').replace('export ','')}
 let now=0;
 const performance={now:()=>now};
 startMatch();room={ready:true};arena.roster('self',[]);
 const base=JSON.parse(JSON.stringify(arena.snapshot()));
 const index=base.p.findIndex(p=>p[1]==='self');
 const clear=(x,y)=>free(x,y);
 for(const [latency,bunched,reverse] of [[100],[200],[300],[400],[200,true],[200,true,true]]){
  const motion=createPilotMotion();room.motion=motion;
  now=0;
  const packet=JSON.parse(JSON.stringify(base));
  const v=packet.p[index][3];v[0]=18;v[1]=2.5;v[2]=0;v[3]=0;
  const server={...me,peer:'self',x:18,y:2.5,z:0,vx:0,vy:0,angle:0};
  const at=t=>t>=100&&t<600?1:reverse&&t>=600&&t<900?-1:0;
  const changes=reverse?[0,100,600,900]:[0,100,600];
  let seq=0,t=0;
  packet.ack=packet.p.map(()=>0);
  me.synced=false;
  assert(arena.receive('self',packet));
  // Run the same half-second walk with delayed movement acknowledgments.
  // The server applies the latest command over the preceding 50 ms tick.
  const positions=[];
  for(now=0;now<=1400;now+=10){
   if(now>0)predict(.01);
   if(now%50===0){
    // In the jitter case, delay every third frame until two more queue up.
    while(t+latency+(bunched&&t%150===0?100:0)<=now){
     const saved=players;players=[server];
     for(let i=0;i<5;i++)drive(server,.01,at(t),0,false);
     players=saved;
     if(changes.includes(t))seq++;
     packet.ack[index]=seq;
     packet.t+=.05;
     v[0]=quant(server.x);v[15]=quant(server.vx);
     assert(arena.receive('self',packet));t+=50;
    }
    keys.KeyW=at(now)>0;keys.KeyS=at(now)<0;
    if(changes.includes(now))arena.sent(changes.indexOf(now)+1,arena.controls());
   }
   positions.push(motion.camera(me,clear).x-18)
  }
  for(let i=11;i<=60;i++)assert(positions[i]>positions[i-1],'Held movement must not reverse or stall');
  assert(positions[60]>1.95&&positions[60]<2.1);
  if(reverse){
   for(let i=68;i<=90;i++)assert(positions[i]<positions[i-1],'Old commands must not undo a reversal');
  }else assert(Math.abs(positions[80]-2.325)<.04,'Stale movement must not restart a stopped pilot');
  assert(Math.abs(me.x-server.x)<.01)
 }
 console.log('Local walks and stops survive queued updates and 100 to 400 ms command delays')
`);
