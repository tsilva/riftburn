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
 players[1].immune=0;damage(players[1],me,200);
 assert.equal(notice,'FRAGGED A BOT');
 startMatch();room={host:true};
 arena.roster('host',[['second',{suit:0}]]);
 const other=players.find(p=>p.peer==='second');
 assert.notEqual(other.name,me.name);
 assert.equal(others(),2);
 function others(){return players.filter(p=>!p.peer).length}
 assert.notEqual(palette(other)[0],palette(me)[0]);
 assert.equal(new Set(humanColors.map(c=>c[0])).size,humanColors.length);
 const old=other.y;
 arena.input('second',[1,0,0,Math.PI/2,0,1,1,0]);
 for(let i=0;i<30;i++)tick(.01);
 assert(other.y>old);
 assert(other.ammo[1]<48);
 arena.input('second',[1,0,0,Math.PI/2,0,1,0,1]);
 tick(.01);assert(other.air);
 const snap=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(!arena.receive('second',{...snap,p:[snap.p[0],snap.p[0]]}));
 assert(!arena.receive('second',{...snap,d:[]}));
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
 frag(botTarget,1);assert.equal(notice,'FRAGGED A BOT');assert(smirk>0);
 frag(rival,2);assert.equal(notice,'FRAGGED '+rival.name);
 assert.deepEqual(rankedPlayers().map(p=>p.name).filter(n=>n==='BOT'),['BOT','BOT']);
 arena.roster('second',[]);
 assert.equal(others(),3);assert.equal(me.name,tag);assert.equal(me.slot,slot);
 assert.equal(players.length,4);
 arena.roster('second',Array.from({length:7},(_,i)=>['peer'+i,{suit:0}]));
 assert.equal(players.length,8);
 assert.equal(new Set(players.map(p=>p.name)).size,8);
 assert.equal(new Set(players.map(p=>palette(p)[0])).size,8);
 const target=players.find(p=>p!==me);target.immune=0;
 me.kills=9;damage(target,me,180);assert.equal(winner,me);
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
  remotePlayer.ammo[k]=0;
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
