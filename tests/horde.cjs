const simulate=require('./simulation.cjs');
simulate(`
 const day='2026-12-18';
 const initial=()=>JSON.stringify([mapId,players.map(p=>[p.id,p.x,p.y]),caches.map(c=>[c.x,c.y,c.gun])]);
 startHorde(day);const first=initial();
 for(let i=0;i<60;i++)tick(1/90);
 startHorde(day);assert.equal(initial(),first);assert.equal(players.length,7);
 assert(me.ammo.every(n=>n>0));
 for(let wave=1;wave<=11;wave++){
  assert.equal(horde.wave,wave);
  assert.equal(players.filter(p=>p.boss).length,+(wave%5===0));
  assert.equal(mode,'play');
  for(const p of players.slice(1)){
   p.immune=0;damage(p,me,1500)
  }
  assert(!winner);assert(horde.score>=me.kills*100);
  checkWave();assert(horde.clearAt>clock);
  clock=horde.clearAt;checkWave();
  if(wave%2===0&&wave<=8){
   assert.equal(page,'upgrade');assert.equal(new Set(horde.choices).size,3);
   for(const id of horde.choices)assert(!horde.upgrades.has(id));
   horde.upgrades.add(horde.choices[0]);beginWave()
  }
 }
 assert.equal(horde.upgrades.size,4);
 me.hp=1;me.safeUntil=me.immune=me.armor=0;
 damage(me,players[1],99);checkWave();
 assert.equal(page,'defeat');assert.equal(horde.board[0].score,horde.score);
 startHorde(day);assert.equal(initial(),first);assert.equal(horde.score,0);
 assert(!horde.upgrades.size);assert(!winner);
 for(let i=0;i<90*90&&!winner;i++)tick(1/90);
 assert(winner,'The horde must find an idle player');
 disconnect();assert.equal(horde,null);
 console.log('Daily repeatability, eleven waves, upgrades, kings, death and retry passed')
`);
simulate(`
 startHorde('2026-12-18');activateMap(0);
 const [,q]=players;players=[me,q];
 const reset=(id,dx=.9)=>{
  q.id=id;spawn(q,{x:3.5+dx,y:1.5});
  Object.assign(me,{x:3.5,y:1.5,z:0,angle:0,immune:0,cool:0});
  q.immune=0;q.z=0;look=0
 };
 clock=3;reset(impId);me.hp=20;me.ammo[1]=0;
 quickFang();assert(q.dead);assert.equal(me.hp,45);assert.equal(me.gun,3);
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
 const cmd=[0,0,0,Math.PI,0,3|quickBit,0,0];
 arena.input('second',cmd);remote(other,.01);
 assert.equal(other.gun,3);assert.equal(me.hp,74);
 assert.equal(other.ammo[3],2);
 arena.input('second',cmd);remote(other,.01);assert.equal(me.hp,74);
 const state=arena.snapshot();
 assert.deepEqual(state.cuts,[other.slot]);assert.equal(state.impacts[0][1],1);
 assert(!arena.receive('second',{...state,cuts:[other.slot,other.slot]}));
 assert(!arena.receive('second',{...state,impacts:[[other.slot,9,.2]]}));
 assert(arena.receive('second',state));quickFang();
 assert.equal(arena.controls()[5],3|quickBit);assert.equal(arena.controls()[5],3);
 assert(arena.receive('second',{...state,cuts:undefined}));quickFang();
 assert.equal(arena.controls()[5],3);
 console.log('Server quick melee, recovery, impact markers and legacy controls passed')
`);
simulate(`
 startMatch();const q=players[1];players=[me,q];
 me.cool=0;me.ammo[3]=3;shoot(me,me.angle);
 equip(me,1);assert.equal(me.cool,.105);
 clock+=.12;equip(me,3);assert(Math.abs(me.cool-.49)<1e-8);
 me.gun=1;me.heat=0;clock=2;Object.assign(q,{id:ravagerId,immune:0,hp:100,armor:0});
 damage(q,me,14);clock+=.2;me.gun=0;damage(q,me,45);
 assert.equal(me.heat,10);
 clock+=3.5;tick(.01);assert(me.heat<10);
 console.log('Switching preserves per-weapon recovery and combos earn heat')
`);
simulate(`
 const localStorage={getItem:k=>localStorage[k],setItem:(k,v)=>{localStorage[k]=v}};
 for(const score of [50,70,10,110,30,90])hordeBoard('',{score,wave:1});
 assert.deepEqual(hordeBoard('').map(r=>r.score),[110,90,70,50,30]);
 hordeBoard('2026-12-18',{wave:5,score:3400});
 assert.equal(hordeBoard('2026-12-18')[0].score,3400);
 assert.equal(hordeBoard('2026-12-19').length,0);
 assert.equal(hordeBoard('')[0].score,110);
 console.log('Daily and Survival top fives remain separate and rotate by date')
`);
