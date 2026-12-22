const simulate=require('./simulation.cjs');
const bloodSource=require('node:fs').readFileSync('src/blood.js','utf8').replace('export ','');
simulate(`
 ${bloodSource}
 bloodArt=createBlood(D,surfaceZ);
 const marks=[],g={fillRect(...box){marks.push(box)}};
 bloodArt.portrait(g,100);assert(!marks.length);
 bloodArt.portrait(g,10);bloodArt.wounds(g,26.8,73.4,86.2,.3);
 bloodArt.drop(g,31.2,15.7,7.2,'#e32812');bloodArt.hit(g,551,363,1.1);
 assert(marks.length>100&&marks.every(([x,y,w,h])=>[x,y,w,h].every(Number.isInteger)&&w>0&&h>0));
 startMatch();clock=4;
 const q=players[1];players=[me,q];q.id=impId;
 spawn(q,{x:4.5,y:1.5});q.immune=q.armor=0;
 damage(q,me,14);
 assert(particles.some(p=>p.blood)&&bloodArt.tiles.every(p=>!p));
 damage(q,me,14);assert(q.dead&&!q.executed);
 const mark=bloodArt.tiles[indexAt(q.x,q.y)];
 assert(mark&&mark.some(Boolean));
 predict(11);assert(!corpses.length&&bloodArt.tiles.includes(mark));
 startMatch();assert(bloodArt.tiles.every(p=>!p));
 console.log('Pixel wounds, hit spray and persistent kill stains passed')
`);
simulate(`
 ${bloodSource}
 bloodArt=createBlood(D,surfaceZ);
 const shades=new Set();
 for(let map=0;map<layouts.length;map++){
  startMatch(map);
  const chamber=bloodArt.palette(layouts[map].theme);
  assert.equal(bloodFor(),chamber);
  for(const id of byDifficulty){
   const q={...players[1],id},ink=bloodFor();
   assert.equal(ink,chamber);
   shades.add(ink.bright);
   particles=[];bloodArt.clear();
   hitSpray(q,1);killSpray(q);
   assert.equal(particles[0].c,ink.body);
   assert.equal(particles[1].c,ink.dark);
   assert.equal(particles.at(-1).c,ink.bright);
   assert(particles.every(p=>p.blood===ink));
   assert(bloodArt.tiles.some(patch=>patch?.includes(ink.pool)));
   const colors=new Set(),g={fillRect(){colors.add(this.fillStyle)}};
   bloodArt.wounds(g,0,0,80,.2,ink);bloodArt.drop(g,0,0,6,ink.body,ink);
   assert.deepEqual(colors,new Set([ink.rim,ink.bright,ink.body,ink.glint]))
  }
 }
 assert.equal(shades.size,layouts.length);
 const marks=createBlood(8,x=>x>=1?2:0),ink=marks.palette(2);
 const level={art:{theme:2},spans:[],cells:Array(64).fill({solid:true,base:0,top:2})};
 marks.stain({x:.5,y:.5,z:0},level,ink);
 assert(marks.wallBlood.get(4).some(Boolean));
 assert.equal(ink.wall[1],0xff000000+ink.pool);
 console.log('Chamber-specific fluids match wounds, spray, floor pools and wall stains')
`);

simulate(`
 ${bloodSource}
 bloodArt=createBlood(D,surfaceZ);
 for(const move of ['slice','cleave','signature','uppercut']){
  startMatch(1);clock=4;
  assert.equal(bloodArt.halves.length,0);
  const q=players[1];players=[me,q];
  const {x,y}=locations.find(({x,y})=>[0,.5,1,1.5,2].every(dx=>[-1,0,1].every(dy=>
    !wall(x+dx,y+dy)&&surfaceZ(x+dx,y+dy)===ground(x,y))));
  spawn(me,{x,y});me.angle=me.immune=0;
  q.id=impId;spawn(q,{x:x+.9,y});q.immune=0;q.stagger=clock+1;
  lastFinishMove=null;finishRoll=()=>(finishMoves.indexOf(move)+.5)/4;
  quickStrike(me);assert.equal(me.finish.move,move);
  clock+=.37;advanceFinish(me,.01);assert.equal(bloodArt.halves.length,0);
  clock+=.02;advanceFinish(me,.02);assert(q.executed);
  if(move==='signature'||move==='uppercut'){assert(!bloodArt.halves.length);continue}
  const halves=bloodArt.halves,ink=bloodFor();
  assert.equal(halves.length,2);assert(!corpses.length);
  assert(halves.every(h=>h.angle===me.finish.angle&&h.ink===ink&&!h.radius));
  const [upper,lower]=halves;
  tick(.1);assert(upper.lift>upper.height&&lower.lift>lower.height);
  assert(dist(upper,lower)>0);
  tick(.34);assert(lower.radius>0&&!upper.radius);
  const small=lower.radius;
  tick(.28);assert(upper.radius>0&&lower.radius>small);
  tick(.7);
  assert(dist(upper,lower)>1);
  for(const h of halves){
   assert.equal(h.lift,0);assert.equal(h.radius,7);
   const patch=bloodArt.tiles[indexAt(h.x,h.y)];
   const pixel=patch[(floor(h.x*16)&7)+8*(floor(h.y*16)&7)];
   assert([ink.pool,ink.wet].includes(pixel))
  }
  const revision=bloodArt.revision,paint=bloodArt.tiles.map(p=>p?.slice());
  predict(8);assert.equal(halves.length,2);
  predict(1);assert.equal(halves.length,0);assert.equal(bloodArt.revision,revision);
  assert.deepEqual(bloodArt.tiles.map(p=>p?.slice()),paint)
 }
 console.log('Both cut planes leave two growing pools after the halves fade')
`);

simulate(`
 ${bloodSource}
 bloodArt=createBlood(D,surfaceZ);
 for(const id of layouts.keys()){
  startMatch(id);clock=4;
  assert.equal(bloodArt.halves.length,0);
  const q=players[1];players=[me,q];
  const {x,y}=locations.find(({x,y})=>[0,.5,1,1.5,2,2.5].every(dx=>[-1.5,-1,0,1,1.5].every(dy=>
    !wall(x+dx,y+dy)&&surfaceZ(x+dx,y+dy)===ground(x,y))));
  spawn(me,{x,y});me.angle=me.immune=0;
  q.id=veilId;spawn(q,{x:x+.9,y});q.immune=0;q.stagger=clock+1;
  lastFinishMove=null;finishRoll=()=>0;
  quickStrike(me);assert.equal(me.finish.move,'signature');
  clock+=.39;advanceFinish(me,.02);
  assert(q.executed&&!corpses.length);
  const [head,body]=bloodArt.halves,ink=bloodFor();
  assert.deepEqual(bloodArt.halves.map(h=>h.kind),['head','body']);
  tick(.25);assert(head.lift>0&&!body.lift&&body.progress>0&&body.progress<1);
  tick(.45);assert.equal(body.progress,1);assert(body.radius&&!head.radius);
  const before={...head},small=body.radius;
  assert.equal(head.lift,0);
  predict(.32);
  assert(dist(head,before)>.05&&head.spin<before.spin&&!head.radius);
  assert(body.radius>small);
  predict(1);
  assert(dist(head,body)>1&&head.radius<body.radius);
  for(const part of [head,body]){
   assert(part.radius&&part.ink===ink&&!part.lift);
   const patch=bloodArt.tiles[indexAt(part.x,part.y)];
   const pixel=patch[(floor(part.x*16)&7)+8*(floor(part.y*16)&7)];
   assert([ink.pool,ink.wet].includes(pixel))
  }
  const revision=bloodArt.revision;
  predict(15);assert.equal(bloodArt.revision,revision);
  assert.equal(bloodArt.halves.length,0)
 }
 console.log('Skirmisher heads roll to a stop and both pieces keep separate pools on every map')
`);

simulate(`
 ${bloodSource}
 bloodArt=createBlood(D,surfaceZ);
 for(const map of layouts.keys())for(const id of [impId,ravagerId,bastionId,skeletonId]){
  startMatch(map);clock=4;
  assert(!bloodArt.launched.length&&!bloodArt.halves.length);
  const q=players[1];players=[me,q];
  const {x,y}=locations.find(({x,y})=>[0,.5,1,1.5,2,2.5].every(dx=>[-1.5,-1,0,1,1.5].every(dy=>
    !wall(x+dx,y+dy)&&surfaceZ(x+dx,y+dy)===ground(x,y)&&headroom(x+dx,y+dy,ground(x,y))===Infinity)));
  spawn(me,{x,y});me.angle=me.immune=0;
  q.id=id;spawn(q,{x:x+.9,y});q.immune=0;q.stagger=clock+1;
  lastFinishMove=null;finishRoll=()=>0;quickStrike(me);
  assert.equal(me.finish.move,'signature');
  clock+=.39;advanceFinish(me,.02);
  assert(q.executed&&!corpses.length);
  const wreck=id===bastionId,parts=wreck?bloodArt.halves:bloodArt.launched;
  assert.equal(parts.length,wreck?4:1);
  const [body]=parts,ink=bloodFor();
  tick(.3);
  assert(parts.every(p=>!p.radius&&p.ink===ink));
  if(id===impId)assert(body.spin<0&&body.y<y&&body.lift>0);
  if(id===ravagerId)assert(body.spin>0&&body.y>y&&body.lift>0);
  if(id===skeletonId)assert(!body.lift&&body.t>0&&body.t<body.lifetime);
  if(wreck){
   assert.deepEqual(parts.map(p=>p.piece),[0,1,2,3]);
   assert(body.y<y&&parts[3].y>y&&body.lift<parts[1].lift)
  }
  predict(.39);
  assert.equal(body.radius>0,id!==skeletonId);
  predict(1.4);
  for(const p of parts){
   assert.equal(p.radius,p.poolSize);assert.equal(p.lift,0);
   if(!wreck)assert.equal(p.t,0);
   const patch=bloodArt.tiles[indexAt(p.x,p.y)];
   const pixel=patch[(floor(p.x*16)&7)+8*(floor(p.y*16)&7)];
   assert([ink.pool,ink.wet].includes(pixel))
  }
  const revision=bloodArt.revision,position={...body};
  predict(15);assert.equal(bloodArt.revision,revision);
  if(wreck)assert(!parts.length);
  else assert.deepEqual(parts,[position])
 }
 console.log('Cross, jaw stab, hull slam and chest stab each leave their own grounded poses and pools')
`);

simulate(`
 ${bloodSource}
 bloodArt=createBlood(D,surfaceZ);
 let impacts=0;
 sound=(name,volume,source)=>{if(name==='thump'&&source?.kind==='whole')impacts++};
 for(const map of layouts.keys())for(const id of byDifficulty){
  startMatch(map);clock=4;
  assert.equal(bloodArt.launched.length,0);
  const q=players[1];players=[me,q];
  const {x,y}=locations.find(({x,y})=>[0,.5,1,1.5,2,2.5,3,3.5].every(dx=>[-1,0,1].every(dy=>
    !wall(x+dx,y+dy)&&surfaceZ(x+dx,y+dy)===ground(x,y)&&headroom(x+dx,y+dy,ground(x,y))===Infinity)));
  spawn(me,{x,y});me.angle=me.immune=0;
  q.id=id;spawn(q,{x:x+.9,y});q.immune=0;q.stagger=clock+1;
  lastFinishMove=null;finishRoll=()=>.625;quickStrike(me);
  assert.equal(me.finish.move,'uppercut');
  clock+=.37;advanceFinish(me,.01);assert(!bloodArt.launched.length);
  clock+=.02;advanceFinish(me,.02);
  assert(q.executed&&!corpses.length&&!bloodArt.halves.length);
  assert.equal(bloodArt.launched.length,1);
  const [body]=bloodArt.launched,ink=bloodFor(),before=impacts;
  tick(.25);const rising=body.lift;
  tick(.32);assert(body.lift>rising&&body.lift>1);
  predict(.35);assert(body.lift<rising&&!body.radius&&body.spin>0);
  assert.equal(impacts,before);
  predict(.21);assert.equal(impacts,before+1);
  assert(particles.some(p=>p.blood===ink&&p.x===body.x&&p.y===body.y));
  const small=body.radius;assert(small>0&&dist(body,q)>1);
  predict(1);assert(body.radius>small&&!body.lift&&!body.t);
  const patch=bloodArt.tiles[indexAt(body.x,body.y)];
  const pixel=patch[(floor(body.x*16)&7)+8*(floor(body.y*16)&7)];
  assert([ink.pool,ink.wet].includes(pixel));
  const settled={...body},revision=bloodArt.revision;
  predict(15);assert.equal(impacts,before+1);assert.equal(bloodArt.revision,revision);
  assert.deepEqual(bloodArt.launched,[settled])
 }
 console.log('All 20 uppercuts launch, crash once and leave a prone body in its own pool until reset')
`);

simulate(`
 ${bloodSource}
 bloodArt=createBlood(D,surfaceZ);
 for(const map of layouts.keys()){
  startMatch(map);
  let under=0;
  for(const [cell,span] of activeLevel.spans.entries()){
   if(!span)continue;
   const x=(cell%D+.5)/2,y=(floor(cell/D)+.5)/2,z=span.low;
   if(wall(x,y)||surfaceZ(x,y,activeLevel,z)!==z)continue;
   bloodArt.clear();
   const pilot={x:x-.85,y,finish:{move:'uppercut'}};
   bloodArt.finish({x,y,z,slot:1},activeLevel,bloodArt.palette(0),pilot,1,0,headroom);
   const [body]=bloodArt.launched;
   while(!body.radius&&body.age<2){
    bloodArt.advance(.02,activeLevel);
    assert(body.z+body.lift+bodyHeight<=span.bottom+.0001);
    assert.equal(surfaceZ(body.x,body.y,activeLevel,z),z)
   }
   assert(body.radius);
   const at=indexAt(body.x,body.y);
   if(activeLevel.spans[at]?.top>z){
    assert(bloodArt.tiles[at+D*D]&&!bloodArt.tiles[at]);
    under++
   }
  }
  assert(under>0)
 }
 console.log('Uppercuts under bridges keep the flight and landing pool on the lower level')
`);

simulate(`
 startMatch();finishSeed=42;
 const before=seed,moves=['signature','slice','uppercut','cleave'];
 for(const last of [undefined,...moves]){
  lastFinishMove=last;
  const seen=new Set();
  for(let i=0;i<64;i++){
   me.finish={target:players[1],start:i};
   prepareFinish(me);
   seen.add(me.finish.move)
  }
  assert.deepEqual(seen,new Set(moves.filter(move=>move!==last)))
 }
 assert.equal(seed,before);
 console.log('Every eligible finisher can roll without repeating the previous move or changing match randomness')
`);

simulate(`
 startMatch();const target=players[1],before=seed;
 function swing(angle,start){
  const p={x:target.x-1,y:target.y,angle,finish:{target,start}};
  prepareFinish(p);
  return p.finish.angle
 }
 for(const roll of [.375,.875]){
  finishRoll=()=>roll;
  const left=swing(-.6,3),right=swing(.6,3);
  assert(left>right);assert.equal(swing(-.6,3),left);
  assert.notEqual(swing(0,3),swing(0,4))
 }
 assert.equal(seed,before);
 console.log('Blade angle follows approach and timing without advancing match randomness')
`);

simulate(`
 startMatch();
 const [,q]=players;players=[me,q];
 const reset=(id,dx=.9)=>{
  q.id=id;spawn(q,{x:3.5+dx,y:1.5});
  Object.assign(me,{x:3.5,y:1.5,z:0,angle:0,immune:0,cool:0});
  q.immune=0;q.z=0;look=0
 };
 clock=3;reset(impId);me.hp=20;me.ammo[1]=0;
 damage(q,me,power[1]);quickFang();assert(me.finish&&!q.dead);
 for(let i=0;i<20;i++)tick(.02);
 assert(q.dead&&q.executed);assert.equal(me.hp,45);assert.equal(me.gun,1);
 assert.equal(me.ammo[1],12);assert(me.finish.landed);assert.equal(me.heat,25);
 for(let i=0;i<13;i++)tick(.02);assert(!me.finish);clock++;reset(ravagerId);q.armor=0;
 damage(q,me,80);assert(executable(q));quickFang();for(let i=0;i<32;i++)tick(.02);assert(q.dead);assert.equal(me.hp,70);
 clock++;reset(veilId,3);q.charging=clock+.5;me.gun=1;damage(q,me,14);
 assert.equal(q.charging,0);assert(q.cool>=1);
 reset(bastionId,3);look=-.1;damage(q,me,14);
 assert(q.grounded>clock);bot(q,.01);assert.equal(q.z,standingZ(q.x,q.y));
 reset(skeletonId,3);look=.12;damage(q,me,14);assert(q.broken);assert.equal(q.armor,0);
 reset(ravagerId,3);q.rushLine={x:q.x,y:q.y,angle:Math.PI,near:true};me.y++;
 bot(q,.01);assert(q.exposed>clock&&me.speedUntil>clock);
 reset(impId,3);hook(true);assert.equal(me.hook,q);assert(learnedMoves.has('grapple'));
 for(let i=0;i<30;i++)drive(me,.01,0,0,false);
 hook(false);assert(me.vx>4&&!me.hook);
 airDash(me,1,0,0);damage(q,me,14);damage(q,me,14);assert(me.refunded&&!me.dash);
 reset(impId,3);airDash(me,1,0,0);damage(q,me,14);damage(q,me,14);assert(me.dash);
 gainHeat(100);assert(frenzy()&&me.blast);reset(impId);quickFang();
 for(let i=0;i<45&&me.pound;i++)tick(.01);
 assert(!me.blast&&!me.heat&&heatBonus(me)===100);
 clock+=10;reset(ravagerId);tick(.01);assert(!frenzy()&&!me.heat);
 me.gun=0;me.armor=0;q.armor=0;damage(q,me,90);damage(q,me,63);assert.equal(me.armor,15);
 me.air=me.airJumped=true;me.x=1.27;me.y=1.5;me.z=.2;
 assert(jump(me));assert(me.vx>0);assert(!jump(me));
 console.log('Executions, stagger, counters, grapple, wall jump, dash cap, armor and frenzy passed')
`);
for(const online of [false,true])simulate(`
 startMatch();clock=4;
 if(${online}){room={ready:true};arena.roster('host',[['peer',{suit:0}]])}
 const p=room?players.find(q=>q.peer==='peer'):me,q=players.find(q=>!human(q));
 spawn(p,{x:3.5,y:1.5});p.angle=p.immune=0;
 function target(){
  q.id=impId;spawn(q,{x:4.5,y:1.5});q.immune=q.armor=0
 }
 target();gainHeat(100,p);const end=p.frenzyUntil;
 quickStrike(p);for(let i=0;i<40;i++)tick(.02);
 assert(p.slam&&!p.blast&&!p.heat&&frenzy(p));
 target();damage(q,p,14);quickStrike(p);assert(p.finish);
 clock+=.4;advanceFinish(p,.02);
 assert(q.executed&&p.heat===25&&!p.blast&&frenzy(p));
 clock+=.24;advanceFinish(p,.02);assert.equal(p.frenzyUntil,end);
 if(room){
  assert(arena.receive('peer',arena.snapshot()));
  assert(me.heat===25&&frenzy()&&!me.blast)
 }
 clock=end;tick(.01);assert(!frenzy()&&me.heat===25);
`);
simulate(`
 for(const id of layouts.keys()){
  startMatch(id);clock=4;drops=[];
  const q=players[1];players=[me,q];q.id=ravagerId;
  spawn(me,{x:3.5,y:2.5});spawn(q,{x:7.3,y:2.5});
  me.angle=me.immune=q.immune=q.armor=0;me.hp=30;
  damage(q,me,80);gainHeat(100);
  assert.equal(finishTarget(me),q);
  quickFang();assert(me.finish&&!q.dead&&me.blast);
  tick(.02);assert(me.x>3.5&&me.x<4.1&&!q.dead);
  for(let i=0;i<19;i++)tick(.02);
  assert(q.dead&&q.executed&&me.finish.landed&&me.blast);
  assert.equal(me.hp,55);assert(!showingSlash(me)&&me.cut>clock);
  assert(dist(q,me)>.6&&dist(q,me)<=weaponRange[fang]);
  assert(learnedMoves.has('execute')&&!learnedMoves.has('blast'));
  particles=[];killSpray(q);const spraySize=particles.length;
  particles=[];killSpray({...q,executed:false});assert(spraySize>2*particles.length)
 }
 startMatch(0);const q=players[1];players=[me,q];q.id=ravagerId;
 spawn(me,{x:7.5,y:1.5});spawn(q,{x:8.5,y:3.5});me.angle=1;
 q.stagger=clock+1;q.immune=0;
 assert(!sight(me,q)&&!finishTarget(me),'Walls block the lunge');
 spawn(me,{x:3.5,y:2.5});spawn(q,{x:7.3,y:2.5});
 q.immune=0;q.stagger=clock+1;me.angle=Math.PI;assert(!finishTarget(me));
 me.angle=0;quickFang();assert(me.finish);
 q.dead=1;tick(.02);assert(!me.finish&&!me.cut&&!me.kills);
 console.log('Stunned targets, safe approach, execution rewards, blood and interrupted slashes passed')
`);

simulate(`
 // Run after the shotgun unlock so the charger doesn't also drop dual pistols.
 startMatch(0);clock=10;drops=[];
 const q=players[1];players=[me,q];q.id=ravagerId;
 spawn(me,{x:1.5,y:3.5});spawn(q,{x:8.51,y:3.5});
 me.immune=me.angle=q.immune=q.armor=0;
 me.owned|=1<<5;me.gun=5;me.ammo[5]=3;me.ammo[1]=0;
 q.windup=.3;damage(q,me,80);
 assert(!q.windup&&!finishTarget(me),'Seven meters is the limit');
 q.x=8.5;
 const pose=q.anim;tick(.01);assert.equal(q.anim,pose);
 clock=q.stagger-.001;quickFang();assert(me.finish);
 for(let i=0;i<20;i++)tick(.02);
 assert(q.executed&&q.dead&&me.cut>clock&&me.finish.landed,'A last-frame press completes the dash');
 const pack=enemyDrops.find(d=>d.k==='i');
 assert.equal(pack.gun,5,'Drop matches the equipped gun, even when another gun needs more ammo');
 assert.equal(me.ammo[1],12,'Keep the normal melee refill');
 assert(!inReach(me,pack),'Let the pack bounce before collecting it');
 me.x=q.x;
 for(let i=0;i<24;i++)tick(.02);
 assert(!enemyDrops.includes(pack));assert.equal(me.ammo[5],11);
 spawn(me,{x:1.5,y:2.5});q.id=impId;spawn(q,{x:2.5,y:2.5});
 me.angle=0;enemyDrops=[];damage(q,me,14);quickFang();for(let i=0;i<20;i++)tick(.02);
 assert(q.executed&&me.hp===100);
 assert.deepEqual(enemyDrops.map(d=>d.k),['h'],'Even at full supplies a glory kill leaves a pack');
 console.log('Seven-meter glory kill, late input, matching ammo and guaranteed full-supply loot passed')
`);

simulate(`
 startMatch();clock=3;drops=[];
 const q=players[1];players=[me,q];
 spawn(me,{x:3.5,y:2.5});me.angle=0;me.immune=0;
 const cues=[];
 sound=(name,volume,source,listener,pitch)=>{if(!source)cues.push([name,pitch])};
 function execute(id,cancel=false){
  clock+=1;q.id=id;spawn(q,{x:4.4,y:2.5});
  q.immune=0;q.stagger=clock+1;
  quickStrike(me);const {move}=me.finish;
  if(cancel)q.dead=1;
  cues.length=0;clock+=.39;advanceFinish(me,.02);
  if(cancel){assert(!me.finish);return move}
  assert(q.executed&&me.finish.landed);
  assert.equal(me.finish.move,move);
  if(move==='uppercut')assert(cues.some(([name,pitch])=>name==='fracture'&&pitch===1.26));
  if(move==='slice')assert(cues.some(([name,pitch])=>name==='slash'&&pitch===1.42));
  if(move==='slice'||move==='cleave')assert(Number.isFinite(me.finish.angle));
  if(move==='cleave')assert(cues.some(([name,pitch])=>name==='slash'&&pitch===1.18));
  clock+=.24;advanceFinish(me,.02);assert(!me.finish);
  return move
 }
 // A slice can come first. The same roll after a cancelled grab still
 // excludes the last landed move, including on a different monster.
 finishRoll=()=>.375;
 assert.equal(execute(impId),'slice');assert.equal(me.heat,25);
 assert.equal(execute(impId,true),'uppercut');assert.equal(me.heat,25);
 assert.equal(lastFinishMove,'slice');
 clock+=8;tick(.02);assert.equal(me.heat,25,'Partial charge survives quiet periods');
 assert.equal(execute(ravagerId),'uppercut');
 finishRoll=()=>.99;
 assert.equal(execute(impId),'cleave');
 assert.equal(execute(impId),'uppercut');
 assert(frenzy()&&me.blast&&me.heat===100);
 const end=me.frenzyUntil;
 finishRoll=()=>0;
 assert.equal(execute(impId),'signature');
 assert.equal(me.frenzyUntil,end);assert(me.blast);
 clock=end;tick(.02);assert(!frenzy()&&me.blast&&me.heat===100);
 assert.equal(heatBonus(me),0,'Storing a blast must not extend combat bonuses');
 execute(impId);assert(me.blast&&me.heat===100&&me.frenzyUntil===end);
 console.log('Random glory kills exclude the last confirmed move across monsters and interruptions')
`);

simulate(`
 startMatch();room={ready:true};arena.roster('host',[['peer',{suit:1}]]);
 const p=players.find(q=>q.peer==='peer'),q=players.find(q=>!human(q));clock=4;
 players=[me,p,q];q.id=ravagerId;
 spawn(me,{x:1.5,y:1.5});spawn(p,{x:1.5,y:3.5});spawn(q,{x:8.5,y:3.5});
 q.immune=q.armor=p.immune=p.angle=0;damage(q,p,80);p.hp=35;
 const before=arena.snapshot();
 arena.input('peer',[0,0,0,0,0,1|quickBit,0,0]);
 arena.input('peer',[0,0,0,Math.PI,0,1,0,0]);tick(.02);
 assert(p.finish&&arena.snapshot().meleeLocks.includes(p.slot));
 const rushing=arena.snapshot();
 for(let i=0;i<20;i++)tick(.02);
 assert(q.dead&&p.hp===60&&p.cut>clock);
 assert(enemyDrops.some(d=>d.k==='h'&&dist(d,q)<.01));
 const after=arena.snapshot();assert.deepEqual(after.executions,[q.slot]);
 ${bloodSource}
 bloodArt=createBlood(D,surfaceZ);
 assert(arena.receive('peer',before));
 let rolls=0;finishRoll=()=>{rolls++;return .375};
 assert(arena.receive('peer',rushing));assert(me.finish&&!me.finish.landed);
 const angle=me.finish.angle;assert(Number.isFinite(angle));
 const row=rushing.finishes[0];
 assert.equal(me.finish.move,'slice');assert.equal(me.finish.angle,angle);
 assert(arena.receive('peer',rushing));assert.equal(me.finish.move,'slice');assert.equal(me.finish.angle,angle);
 for(const finishes of [[row,row],[[q.slot,p.slot,4,0]],[[p.slot,q.slot,4,1]],[[p.slot,q.slot,5,0]]]){
  assert(!arena.receive('peer',{...rushing,finishes}))
 }
 assert(!arena.receive('peer',{...after,executions:[p.slot]}));
 assert(!arena.receive('peer',{...after,executions:[q.slot,q.slot]}));
 assert(arena.receive('peer',after));assert(me.finish.landed&&me.meleeLocked&&learnedMoves.has('execute'));
 assert(enemyDrops.some(d=>d.k==='h'),'The arena sends the guaranteed medkit');
 const bloodCount=()=>particles.filter(b=>b.c==='#ff1b19').length;
 const count=bloodCount(),revision=bloodArt.revision;assert(count>30);
 assert(bloodArt.tiles[indexAt(q.x,q.y)]&&!corpses.length);
 assert(arena.receive('peer',after));assert.equal(bloodCount(),count);
 assert.equal(bloodArt.revision,revision,'Repeated snapshots do not repaint a kill');
 assert.equal(me.finish.move,'slice');assert.equal(me.finish.angle,angle);
 assert.equal(rolls,1);assert.equal(lastFinishMove,'slice');assert.equal(me.heat,25);
 assert.equal(bloodArt.halves.length,2,'Duplicate snapshots cannot duplicate remains');
 predict(1.5);
 assert(bloodArt.halves.every(h=>h.angle===angle&&h.radius===7&&h.lift===0));
 assert(arena.receive('peer',{...after,finishes:undefined,executions:undefined,meleeLocks:undefined,campers:undefined}));
 console.log('Arena lunge honors the press direction, validates cues and emits one execution burst')
`);

simulate(`
 startMatch();const q=players[1];players=[me,q];q.id=ravagerId;
 spawn(me,{x:3.5,y:2.5});spawn(q,{x:11.5,y:2.5});
 me.immune=me.armor=q.immune=q.armor=0;
 me.z=2.16;me.heat=50;
 trackPost(me,0);
 for(let i=0;i<47;i++){me.x=i%2?3.5:5;trackPost(me,.05)}
 assert(!camping(me));me.air=true;me.z+=2;trackPost(me,.1);assert(camping(me));
 assert(underPressure(me));assert.equal(me.heat,50);
 damage(q,me,40);assert.equal(q.hp,60);
 me.x=6.1;trackPost(me,.01);assert(!camping(me));
 damage(q,me,40);assert.equal(q.hp,20);
 spawn(me,{x:3.5,y:2.5});me.immune=0;trackPost(me,0);
 trackPost(me,3);assert(!camping(me));trackPost(me,.7);assert(camping(me));
 me.heat=60;tick(.02);assert.equal(me.heat,60);
 room={ready:true};arena.roster('host',[['peer',{suit:1}]]);
 const p=players.find(q=>q.peer==='peer');spawn(p,{x:3.5,y:2.5});
 p.immune=p.armor=0;trackPost(p,0);trackPost(p,4);damage(p,me,10);
 assert.equal(p.hp,90);assert(arena.snapshot().campers.includes(p.slot));
 spawn(p,{x:3.5,y:2.5});assert(!camping(p));
 console.log('Camping survives shuffling, clears on relocation and never changes damage or Heat')
`);

simulate(`
 startMatch();clock=4;drops=[]; // Keep random weapon pickups off the landing tile.
 const [,front,rear,guard]=players;players=[me,front,rear,guard];
 const place=(p,x,y=1.5)=>{
  if(p!==me)p.id=ravagerId;
  spawn(p,{x,y});Object.assign(p,{angle:0,immune:0,hp:250,armor:0,cool:0})
 };
 place(me,7.5);place(front,8.5,3.5);place(rear,3.8);place(guard,6.5);guard.immune=2;
 assert(!sight(me,front)&&dist(me,front)<blastRadius);
 gainHeat(100);clock+=30;tick(.01);quickFang();
 assert(me.blast&&!me.slam,'Cover, range and spawn shields protect the charge');
 clock++;place(front,6.5);place(rear,3.5);place(guard,4.5);guard.immune=2;
 me.x=5.5;quickFang();
 assert(me.pound&&me.air&&me.vz>0&&me.blast&&!me.slam);
 assert(!jump(me)&&!airDash(me,1,0,0)&&!hookTarget(me,0));
 assert.equal(heldWeapon(me),fang);
 front.stagger=rear.stagger=guard.stagger=clock+1;
 let peak=0,dived=false;
 for(let i=0;i<45&&me.pound;i++){
  assert.equal(front.hp,250);assert.equal(rear.hp,250);
  peak=Math.max(peak,me.z);if(me.vz<-10)dived=true;
  tick(.01)
 }
 assert(peak>.9&&dived&&!me.air&&me.z===0);
 assert(me.slam&&!me.blast&&!me.heat&&me.gun===1);
 assert.equal(front.hp,70);assert.equal(rear.hp,155);assert.equal(guard.hp,250);
 assert(front.shove&&!guard.shove&&rear.shove);
 assert(particles.some(b=>b.c==='#fff496'));
 tick(.02);assert(front.x>6.5&&rear.x<3.5);
 place(front,6.5);assert(!front.shove);
 clock++;quickFang();assert(!me.slam&&front.hp===205,'Only the first hit slams');
 gainHeat(25);assert.equal(me.heat,25);
 console.log('Chainbreaker preserves misses, blasts in all directions and pushes survivors')
`);
simulate(`
 startMatch();clock=4;
 const q=players[1];players=[me,q];
 spawn(me,{x:3.5,y:1.5});q.id=ravagerId;spawn(q,{x:5.5,y:1.5});
 me.gun=fang;me.angle=me.cool=me.immune=q.immune=0;
 q.armor=0;q.hp=250;q.stagger=clock+4;
 gainHeat(100);shoot(me,0);
 assert(me.pound&&me.vz>0);
 q.x=7.5;
 for(let i=0;i<45&&me.pound;i++)tick(.01);
 assert(!me.air&&!me.pound&&me.blast&&me.heat===100&&!me.slam&&q.hp===250);
 // An airborne attack should plunge from its current height, even on a rising jump.
 clock++;me.cool=0;q.x=5.5;me.air=true;me.z=1;me.vz=12;
 shoot(me,0);assert(me.pound&&me.vz<0);
 for(let i=0;i<12&&me.pound;i++)tick(.01);
 assert(me.slam&&!me.air&&!me.blast&&q.hp<250);
 spawn(me,{x:3.5,y:1.5});me.cool=me.immune=0;me.gun=fang;
 gainHeat(100);shoot(me,0);assert(me.pound);
 me.hp=1;me.armor=0;damage(me,q,100);
 assert(me.dead&&!me.pound&&!me.slam);
 console.log('Dodge, airborne plunge and interrupted pound preserve landing rules')
`);
simulate(`
 startMatch();room={ready:true};arena.roster('host',[['peer',{suit:1}]]);
 const p=players.find(q=>q.peer==='peer');players=[me,p];clock=4;
 spawn(p,{x:3.5,y:1.5});spawn(me,{x:5.5,y:1.5});
 me.immune=p.immune=0;gainHeat(100,p);
 clock+=15;tick(.01);assert(!frenzy(p)&&p.blast);
 const before=arena.snapshot();
 clock+=.1;arena.input('peer',[0,0,0,0,0,1|quickBit,0,0]);remote(p,.01);
 assert(p.pound&&!p.slam&&p.blast&&!me.shove);
 tick(.05);
 const rising=arena.snapshot();assert.deepEqual(rising.pounds,[p.slot]);
 for(let i=0;i<45&&p.pound;i++)tick(.01);
 assert(p.slam&&me.shove&&me.hp<100);
 const after=arena.snapshot();assert.deepEqual(after.slams,[p.slot]);
 assert(arena.receive('peer',before));assert(me.blast&&me.heat===100&&!frenzy());
 for(const pounds of [[p.slot,p.slot],[99],[0.2],false])assert(!arena.receive('peer',{...rising,pounds}));
 assert(!arena.receive('peer',{...before,pounds:[p.slot]}));
 assert(arena.receive('peer',rising));assert(me.pound&&me.blast&&!me.slam);
 predict(.3);assert(me.blast&&!me.slam);
 for(const slams of [[p.slot,p.slot],[99],[0.2],false])assert(!arena.receive('peer',{...after,slams}));
 assert(arena.receive('peer',after));assert(me.slam&&!me.blast&&!me.heat);
 const sparks=()=>particles.filter(b=>b.c==='#fff496').length;
 const count=sparks();assert(count>0);
 assert(arena.receive('peer',after));assert.equal(sparks(),count);
 assert(arena.receive('peer',{...after,slams:undefined}));
 console.log('Arena slam snapshots validate and replay each shockwave only once')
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
 assert.deepEqual(notice,[[{key:'0'}],'EQUIP '+weaponNames[fang]]);
 pad={enabled:true};quickFang();
 assert.deepEqual(notice,[[{icon:'swap'}],'EQUIP '+weaponNames[fang]]);
 console.log('Server quick melee, recovery, impact markers and legacy controls passed')
`);
simulate(`
 startMatch();const q=players[1];players=[me,q];
 takeWeapon(me,3);me.cool=0;shoot(me,me.angle);
 equip(me,1);assert.equal(me.cool,.105);
 clock+=.12;equip(me,3);assert(Math.abs(me.cool-.49)<1e-8);
 me.gun=1;me.heat=0;clock=2;Object.assign(q,{id:ravagerId,immune:0,hp:100,armor:0});
 damage(q,me,14);clock+=.2;me.gun=0;damage(q,me,45);
 assert.equal(me.heat,0);
 console.log('Switching preserves per-weapon recovery and combos grant no Heat')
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
 shoot(me,0);advanceRails(1);assert(q.dead&&!q.stagger);
 players=[me];me.gun=2;me.cool=0;shoot(me,0);
 const rocket=orbs[0];
 for(let i=0;i<150;i++)tick(1/90);
 assert(!orbs.length);assert(abs(rocket.x-34.5)<.001);
 assert.equal(rocketBursts.length,1);assert.equal(rocketBursts[0].x,rocket.x);
 console.log('Weapon reach, unrestricted Railgun and Nova detonation distance passed')
`);

simulate(`
 for(const online of [false,true]){
  startMatch();
  if(online){room={ready:true};arena.roster('self',[['other',{suit:2}]])}
  const [direct,near,edge,out,hidden]=players.filter(q=>q!==me&&!q.peer);
  players=[me,direct,near,edge,out,hidden];
  // Hold the targets still. The rocket strikes at (4.4, 3.75), beside a corner.
  spawn(me,{x:1.5,y:3.75});
  for(const [q,x,y] of [[direct,4.8,3.75],[near,4.4,2.1],[edge,7.04,3.75],
                       [out,6.41,2],[hidden,3.75,4.4]]){
   q.id=ravagerId;spawn(q,{x,y});
   Object.assign(q,{immune:0,hp:100,armor:0,grounded:clock+1})
  }
  me.gun=slots[6];me.ammo=capacities.slice();me.cool=0;shoot(me,0);
  const rocket=orbs[0];
  for(let i=0;i<60&&orbs.length;i++)tick(.01);
  assert(!orbs.length);
  const blast={...rocket,z:rocket.z-.53};
  assert.equal(rocketBursts.length,1);
  assert.equal(dist(rocketBursts[0],rocket),0);assert.equal(rocketBursts[0].z,rocket.z);
  assert(abs(dist(edge,blast)-2.64)<1e-6);
  assert(dist(out,blast)>2.65&&dist(out,blast)<2.67&&sight(blast,out));
  assert(dist(hidden,blast)<1&&!sight(blast,hidden));
  assert(direct.hp<near.hp&&near.hp<edge.hp&&edge.hp<100);
  assert.equal(out.hp,100);assert.equal(hidden.hp,100)
 }
 console.log('Hellmouth splash falls off across exposed targets and stops at cover or 2.65 m')
`);

simulate(`
 startMatch();room={ready:true};arena.roster('self',[]);
 const before=arena.snapshot();
 // Close floor hit. No snapshot ever contains the flying rocket.
 const shot=launchOrb(me,2,0,-6,10,16);
 for(let i=0;i<10&&orbs.length;i++)tick(.01);
 const after=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(!after.o.length&&after.rocketBursts.length===1);
 assert(arena.receive('self',before));assert(!rocketBursts.length);
 assert(!arena.receive('self',{...after,rocketBursts:[[after.t,1,1,1,0,0,100]]}));
 assert(!arena.receive('self',{...after,rocketBursts:[[after.t+1,1,1,1,0,0,0]]}));
 assert(arena.receive('self',after));assert.equal(rocketBursts.length,1);
 const burst=rocketBursts[0];
 assert(dist(burst,shot)<.002&&abs(burst.z-shot.z)<.001);
 predict(.08);
 assert(arena.receive('self',{...after,t:after.t+.08}));
 assert.equal(rocketBursts.length,1);assert.equal(rocketBursts[0],burst);
 assert(burst.age>=.08);
 predict(rocketBurstTime);assert(!rocketBursts.length);
 const legacy={...after,rocketBursts:undefined};
 assert(arena.receive('self',{...legacy,t:1,o:[[me.slot,3,2,.54,10,0,0,.4]]}));
 assert(arena.receive('self',{...legacy,t:1.05}));
 assert.equal(rocketBursts.length,1);assert.equal(rocketBursts[0].x,3);
 startMatch();assert(!rocketBursts.length);
 console.log('Arena floor impacts survive skipped shots, expire once and support legacy rooms')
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
 shield.immune=1;a.hp=14;a.stagger=clock+1;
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
 W=550;H=550;screenEl.width=screenEl.height=1100;
 const narrow=arena.controls();assert.deepEqual(narrow.slice(8),[550,500]);
 arena.input('other',narrow);remote(shooter,.01);
 assert.equal(me.hp,100);assert.equal(shooter.arc.targets.length,0);
 W=640;H=360;screenEl.width=1920;screenEl.height=1080;shooter.cool=0;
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
  assert(mobile(me));damage(q,me,14);me.mag[1]=1;me.ammo[1]=8;
  shoot(me,0);
  assert(q.dead);assert.equal(me.hp,55);assert.equal(me.mag[1],1);
  assert.equal(me.ammo[1],8);assert.equal(me.cool,cooldown[1]);
  q.id=ravagerId;spawn(q,{x:7.5,y:2.5});q.immune=q.armor=0;
  jump(me);me.mag[1]=2;me.hookReady=clock+2;me.cool=0;shoot(me,0);
  assert.equal(q.hp,82);damage(q,me,81);me.cool=0;shoot(me,0);
  assert(q.dead);assert.equal(me.hp,64);assert.equal(me.hookReady,0);
  spawn(q,{x:7.5,y:2.5});damage(me,q,50);
  assert.equal(me.hp,34);assert(!me.finish);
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
  // Keep a random weapon cache from auto-equipping during the pistol check.
  for(const cache of caches)cache.t=5;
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
  assert.equal(p.hookReady,0);assert.equal(p.heat,0);assert.equal(q.heat,0);
  assert.equal(p.owned,2);assert.equal(enemyDrops.length,0);
  const state=JSON.parse(JSON.stringify(arena.snapshot()));
  assert(arena.receive('one',state));assert.equal(me.hp,54);assert.equal(me.heat,0);
  assert.equal(loaded(me,1),1);assert(!me.hookReady);
  // The server omits idle pilots with no Heat or active effects.
  const entry=state.combat.find(row=>row[0]===p.slot)??[p.slot,0,0,0,-1,0,0,0,0,0,0];
  for(const [index,value] of [[0,99],[1,101],[2,clock+7],[3,8],[4,p.slot],[4,q.slot],[6,clock+3]]){
   const invalid=entry.slice();invalid[index]=value;
   assert(!arena.receive('one',{...state,combat:[invalid]}));
   assert.equal(me.heat,0)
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
 p.angle=0;quickStrike(p);clock+=.4;advanceFinish(p,.02);
 clock+=.24;advanceFinish(p,.02);assert(!p.finish);
 assert.equal(p.hp,60);assert.equal(p.ammo[1],17);assert.equal(p.heat,25);
 reset(me,ravagerId);damage(me,p,80);assert(!executable(me)&&!me.stagger);
 damage(p,me,10);assert.equal(p.hp,50);
 damage(me,p,45,false,{gun:fang});
 assert.equal(p.hp,50);assert.equal(p.heat,25);
 reset(monster,impId);damage(monster,p,14,false,{gun:0});damage(monster,p,80,false,{gun:0});
 assert.equal(p.armor,15);assert.equal(p.heat,25);
 // Ordinary chain kills, melee and weapon swaps leave the first quarter intact.
 for(const expected of [50,75,100]){
  clock+=1;reset(monster,impId);damage(monster,p,14);
  quickStrike(p);assert(p.finish);assert.equal(p.heat,expected-25);
  clock+=.4;advanceFinish(p,.02);assert.equal(p.heat,expected);
  assert.equal(p.blast,expected===100);
  clock+=.24;advanceFinish(p,.02)
 }
 assert(frenzy(p)&&p.blast&&!frenzy(me));
 const state=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(arena.receive('peer',state));assert(frenzy()&&me.blast&&me.heat===100);
 const rival=players.find(q=>q.peer==='host');
 spawn(me,{x:3.5,y:1.5});me.hp=40;me.deaths++;me.movingUntil=clock+.2;
 assert(!me.heat&&!me.blast&&!me.hookReady&&!me.wallUsed);
 reset(rival,veilId);damage(rival,me,200,false,{gun:2,owner:me,life:me.deaths-1,air:true});
 assert.equal(me.hp,40);assert.equal(me.heat,0);
 me.immune=0;damage(me,me,500);assert.equal(me.heat,0);
 console.log('Per-pilot armor, melee supplies, monster executions, Glory Kill Heat and stale projectile isolation passed')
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
 assert(p.speedUntil>clock&&q.exposed>clock&&p.heat===0&&!me.heat);
 const dodge=JSON.parse(JSON.stringify(arena.snapshot()));
 assert(arena.receive('peer',kicked));assert(me.wallUsed&&!jump(me));
 assert(arena.receive('peer',peak));assert.equal(me.z,14);
 assert(arena.receive('peer',dodge));assert(me.speedUntil>clock&&!me.wallUsed);
 assert(players.find(t=>t.slot===q.slot).exposed>clock);
 assert(!arena.receive('peer',{...dodge,openings:[[me.slot,0,clock+1]]}));
 console.log('Online wall kick limits, network ceiling and targeted dodge rewards passed')
`);

simulate(`
 // A single middle press extends, reels in, and lands on the platform without another input.
 for(const [id,x,y,angle,pitch,top] of [
  [0,3.5,2.5,0,0,1.55],
  [0,18.5,2.5,0,0,2.58], // A distant wall, beyond the original 14 m limit.
  [0,19.5,12.5,-Math.PI/2,.32,1.44],
  [0,19.5,12.5,-Math.PI/2,.37,1.44], // Just above the choir crossing.
  [1,30.5,17.5,-Math.PI/2,.35,3.24],
  [2,18.5,19.5,0,.4,5.76],
  [2,18.5,20.5,0,.97,5.04]
 ]){
  startMatch(id);players=[me];spawn(me,{x,y});me.angle=angle;look=pitch;clock=2;
  const marked=hookTarget(me,look);clickHook();const q=me.hook;
  assert.deepEqual(marked,q);assert(!hookTarget(me,look));
  assert(hookHeld&&me.cable.cast>=.22&&me.cable.reel>=.43);
  assert(q?.fixed);assert.equal(q.z,top);
  assert.equal(me.hookReady,4.5);
  for(let n=0;n<144;n++){
   clock+=1/90;drive(me,1/90,0,0,false);gravity(me,1/90);
   if(n<18)assert(me.x===x&&me.y===y&&!me.air);
   if(n===38)assert(me.hook&&me.air&&dist(me,q)<hypot(q.x-x,q.y-y));
   assert(me.z<=headroom(me.x,me.y,me.z)+.001)
  }
  assert(!me.air&&!me.hook);assert.equal(me.z,top);assert(dist(me,q)<1.9);
  assert(!hookTarget(me,look),'No lock during recharge');
  assert.equal(me.angle,angle);assert.equal(look,pitch);
  hook(false);hook(true);assert(!me.hook);hook(false)
 }
 startMatch();players=[me];
 spawn(me,{x:19.5,y:9.5});me.angle=0;look=1;hook(true);
 assert(me.hook.tow&&me.hook.z===1.18);
 for(let i=0;i<100;i++){
  clock+=.01;drive(me,.01,0,0,false);gravity(me,.01);
  assert(me.z<=headroom(me.x,me.y,me.z)+.001)
 }
 assert(me.x>20&&!me.hook&&me.z===0,'Pull along the tunnel without crossing the ceiling');
 spawn(me,{x:18.5,y:2.5});me.angle=0;
 for(look of [5,-5]){
  assert(!hookTarget(me,look));clickHook();
  assert(!me.hook&&!hookHeld&&!me.air&&!me.vx&&!me.vz&&!me.hookReady)
 }
 const lost={x:22.5,y:2.5,z:0};players.push(lost);
 look=0;clickHook();assert.equal(me.hook,lost);lost.dead=true;pull(me,.01);
 assert(!me.hook&&!me.cable&&!me.air&&!me.vz&&!me.vx);players=[me];
 spawn(me,{x:3.5,y:2.5});me.angle=look=0;clock=5;
 clickHook();for(let n=0;n<40;n++)drive(me,.01,0,0,false);
 clickHook();assert(me.vx>5&&!me.hook&&!hookHeld);
 rewardKill(me,{},1,true,false);
 assert.equal(me.hookReady,7.5,'Air kills cannot bypass the terrain cooldown');
 hook(true);assert(!me.hook);hook(false);
 clock=7.5;hook(true);assert(me.hook?.fixed);
 startMatch(2);players=[me];spawn(me,{x:5.5,y:33.5});me.angle=-1.62;look=.17;
 clickHook();assert(me.hook.tow);
 for(let n=0;n<120;n++){clock+=.01;drive(me,.01,0,0,false);gravity(me,.01)}
 assert(!me.hook&&me.y<27&&me.y>25,'Pull up to the obstruction without tunneling');
 console.log('Grapple lock, landing, partial travel, missed casts and recharge passed on all maps')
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
  assert.deepEqual(state.lines,[[p.slot,24,19.5,2.75]],'The hook stays on the visible face');
  const due=p.hookReady;
  input(0);tick(.01);input(hookBit);tick(.01);
  assert(!p.hook&&p.hookReady===due);
  hookHeld=true;
  assert(arena.receive('one',state));assert(me.hook?.fixed);
  for(const invalid of [[anchor,anchor],[[31,1,1,0]],[[p.slot,24.25,19.75,10]],[[p.slot,-1,1,0]]]){
   assert(!arena.receive('one',{...state,anchors:invalid}))
  }
  hook(false);assert(!me.hook);
  assert(arena.receive('one',{...state,lines:undefined,anchors:undefined,cables:undefined}));assert(!canAnchor&&!me.hook)
 }
 console.log('Public and private arena hooks validate fixed anchors and accept older snapshots')
`);

{
 const assert=require('node:assert/strict');
 const {highlightEnemy,bloodSplash,createBlood}=require('../src/environments.js');
 const ink=createBlood(1,()=>0).palette('manta');
 const shades=[],marks=[],glows=[];
 const g={save(){},restore(){},fillRect(...r){marks.push(r)}};
 function highlight(blast,stunned,focus,time=1){
  return highlightEnemy(g,(x,y,r,c)=>glows.push(c),()=>shades.push(g.shadowColor),{},160,90,52,60,time,blast,stunned,focus)
 }
 highlight(true,false,false);assert.equal(shades[0],'#ffb518');assert(!marks.length);
 highlight(false,true,false);assert.equal(shades[2],'#ff590b');assert(!marks.length);
 highlight(true,true,true);assert.equal(shades.at(-1),'#ff9b27');assert(marks.length&&glows.includes('#ffb208f5'));
 const stunFilter=t=>highlight(false,true,false,t);
 assert.notEqual(stunFilter(.125),stunFilter(.375));
 assert.equal(stunFilter(.125),stunFilter(.625));
 for(const [w,h] of [[640,310],[551,363],[1280,620]]){
  const pixel=Math.max(2,Math.round(h/96));
  marks.length=0;bloodSplash(g,w,h,.4,ink);assert.equal(g.fillStyle,ink.glint);
  assert(marks.length>30&&marks.every(r=>r.every(v=>Number.isInteger(v)&&v%pixel===0)));
  assert(marks.some(([x,y,a,b])=>a===pixel&&b>2*pixel),'Blood drips are one cell wide')
 }
 const {combatHints,drawCombatHud}=require('../src/combat-hints.js');
 for(const touch of [false,true]){
  const learned=new Set(),hint=combatHints(learned),p={heat:100,blast:true,frenzyUntil:6,hookReady:2.5};
  const action=hint(p,0,touch,null,true,false,true);
  const melee=touch?'MELEE':'E';
  assert.deepEqual(action,[[{key:melee}],'GROUND POUND','CHAINBREAKER / GET CLOSER']);
  assert.equal(hint(p,30,touch,null,false,false,true,true)[2],'CHAINBREAKER / IN RANGE');
  const words=[];
  drawCombatHud({rect(){},txt(s){words.push(s)}},p,550,310,0,false,action);
  assert.deepEqual(words,[action[2],melee,action[1]]);
  p.blast=false;
  assert.equal(hint(p,1,touch,false,false,true,true)[1],'GLORY KILL');
  const ledge={fixed:true,ledge:true};
  const hook=touch?[{key:'HOOK'}]:[{key:'R'},{icon:'middle'}];
  const prompt=[hook,'GRAPPLE'];
  const labels=touch?['HOOK']:['R','OR'];
  for(const blast of [false,true]){
   const both=hint({...p,blast},1.5,touch,ledge,false,!blast,true);
   const lines=[],boxes=[];
   drawCombatHud({rect(...box){boxes.push(box)},txt(s,x,y){lines.push([s,y])}},p,550,310,3,ledge,both);
   assert.deepEqual(lines.map(([text])=>text),[...(blast?words:[melee,'GLORY KILL']),...labels,prompt[1]]);
   const [,y,width]=boxes.filter(box=>box[4]==='#10050cf2').at(-1);
   assert(width<230);
   const caps=boxes.filter(box=>box[1]===y+2&&box[3]===15);
   assert.equal(caps.length,touch?1:2);
   const wheel=boxes.find(box=>box[4]==='#ffb549');
   if(touch)assert(!wheel);
   else assert(wheel&&wheel[0]>caps[1][0]&&wheel[0]+wheel[2]<caps[1][0]+caps[1][2],'Highlighted wheel inside mouse cap');
   assert(lines.at(-1)[1]-lines[0][1]>=19);
  }
  const targets=[ledge,{fixed:true,tow:true},{}];
  for(const target of targets)assert.deepEqual(hint(p,2,touch,target),prompt);
  assert(!hint(p,2.1,touch,{fixed:true}),'No prompt on a flat floor');
  assert(!hint({...p,camped:true},2.2,touch,null));
  for(const first of [...targets,{fixed:true}]){
   const lesson=combatHints();
   assert(!lesson({...p,hook:first,cable:{age:.4,cast:.24}},3,touch,null));
   for(const target of targets)assert(!lesson(p,120,touch,target));
  }
  assert.deepEqual(hint({...p,air:true},120.5,touch,ledge),prompt);
  learned.add('grapple');
  for(const target of targets)assert(!hint(p,151,touch,target));
  const jump=touch?[{icon:'jump'}]:[{key:'SPACE'}];
  hint({...p,slam:true,cut:2},152,touch);
  assert(!hint({...p,blast:true},152.2,touch,ledge,false,false,true),'A used blast keeps the glow only');
  assert.deepEqual(hint(p,152.4,touch,ledge,false,true,false),[[{key:melee}],'GLORY KILL']);
  assert.equal(combatHints()({...p,blast:true},0,touch,false,false,true,true)[1],'GLORY KILL');
  p.air=p.airJumped=true;
  assert.equal(hint(p,153,touch,false,true)[1],'WALL KICK');
  p.wallUsed=true;assert(!hint(p,154,touch,false,true));
  const air=combatHints();
  assert.deepEqual(air({air:true},1,touch),[jump,'DOUBLE JUMP']);
  assert.equal(air({air:true,airJumped:true},6,touch)[1],'KICK OFF A WALL');
  assert.deepEqual(air({air:true,airJumped:true},11,touch),[[{key:touch?'DASH':'SHIFT'}],'AIR DASH']);
  assert.equal(air({air:true,airJumped:true},11.1,touch,false,true)[1],'WALL KICK');
 }
 console.log('Context prompts prioritize melee attacks, follow input type and retire learned moves')
}

simulate(`
 startMatch(0);players=[me];
 const aim=()=>{
  spawn(me,{x:19.5,y:12.5});me.angle=-Math.PI/2;look=.32;
  assert(hookTarget(me,look).ledge)
 };
 spawn(me,{x:18.5,y:2.5});me.angle=0;look=5;
 const previousNotice=notice;
 clickHook();assert.equal(notice,previousNotice);
 assert(!me.hook&&!me.air&&!learnedMoves.has('grapple'));
 aim();me.hookReady=clock+1;clickHook();assert(!learnedMoves.has('grapple'));
 spawn(me,{x:19.5,y:9.5});me.angle=0;look=1;clickHook();
 assert(me.hook.tow&&learnedMoves.has('grapple'));
 pause();play();aim();assert(learnedMoves.has('grapple'));
 startMatch(1);assert(learnedMoves.has('grapple'));
 disconnect();startMatch(0);players=[me];aim();
 assert.equal(learnedMoves.size,0);
 room={ready:true,leave(){}};canGrapple=canAnchor=canTow=true;
 clickHook();assert(me.hook.ledge&&learnedMoves.has('grapple'));
 for(let i=0;i<10;i++)arena.controls();
 assert.equal(learnedMoves.size,1);
 disconnect();assert.equal(learnedMoves.size,0);
 console.log('One successful grapple teaches its control until the next session')
`);

simulate(`
 // Reaching an overhang or a portal during the throw used to strand
 // sprinting players below the marked top or send them across the map.
 for(const [id,x,y,angle,pitch] of [[0,20.5,11.5,-1.42,.14],[1,11.5,5.5,1.96,-.16],
   [2,16.5,13.5,-1.87,.24],[2,6.5,4.5,-2.44,.2]]){
  startMatch(id);players=[me];spawn(me,{x,y});look=pitch;
  Object.assign(me,{angle,vx:cos(angle)*6.6,vy:sin(angle)*6.6});
  clickHook();const roof=me.hook;
  assert(roof.fixed&&!roof.tow);
  for(let n=0;n<150;n++){
   clock+=1/90;drive(me,1/90,n<25?1:0,0,true);gravity(me,1/90);
   assert(me.z<=headroom(me.x,me.y,me.z)+.001)
  }
  assert(!me.air&&!me.hook&&dist(me,roof)<1.9&&me.z===roof.z)
 }
 console.log('Sprinting under a grapple target preserves the landing on the original three maps')
`);

simulate(`
 for(const [id,x,y,angle,pitch] of [[0,19.5,12.5,-Math.PI/2,.32],[1,30.5,17.5,-Math.PI/2,.35],[2,18.5,19.5,0,.4]]){
  for(const timing of ['queued','late','run','brake']){
   startMatch(id);players=[me];spawn(me,{x,y});me.angle=angle;look=pitch;clock=2;
   const step=(f=0)=>{clock+=1/90;drive(me,1/90,f,0,false);gravity(me,1/90)};
   clickHook();const roof=me.hook;
   for(let i=0;i<140&&me.hook;i++){
    if(timing==='queued'&&i===40){
     me.airJumped=true;assert(jump(me));assert(!jump(me));assert(me.hook)
    }
    step()
   }
   const speed=hypot(me.vx,me.vy);
   assert(speed>5&&speed<=exitLimit);assert(dist(roof,me)<.1);
   if(timing==='run'||timing==='brake'){
    for(let i=0;i<10;i++)step(timing==='run'?1:-1);
    if(timing==='run')assert(dist(roof,me)>.45&&hypot(me.vx,me.vy)>5);
    else assert(hypot(me.vx,me.vy)<3&&!me.grappleExit);
    assert.equal(me.hookReady,4.5);continue
   }
   if(timing==='late'){
    for(let i=0;i<15;i++)step();
    assert(!me.air&&jump(me))
   }
   assert(me.air&&!me.airJumped&&!me.hook&&me.vz>16);
   assert(hypot(me.vx,me.vy)>=speed-.01);
   assert(Math.abs(me.hookReady-clock-.38)<.001);
   clickHook();assert(!me.hook);
   for(let i=0;i<36;i++)step();
   assert(me.air&&hypot(me.vx,me.vy)>2.8);
   look=-1.5;clickHook();assert(me.hook&&me.hookReady===clock+2.5);
  }
 }
 console.log('Grapple speed, buffered jumps, late jumps, braking and midair chains passed')
`);

simulate(`
 for(const privateMatch of [false,true]){
  room={privateMatch,ready:true};me={x:N/2,y:N/2};players=[];
  arena.roster(null,[['one',{suit:0}],['two',{suit:1}]]);
  resetArena(0);clock=5;
  const [p,q]=players;players=[p,q];
  spawn(p,{x:19.5,y:12.5});spawn(q,{x:4.5,y:2.5});
  const input=(flags,jumps,pitch=.32)=>arena.input('one',[0,0,0,-Math.PI/2,pitch,1|flags,0,jumps]);
  const states=[];
  const run=n=>{for(let i=0;i<n;i++){tick(.01);states.push(JSON.parse(JSON.stringify(arena.snapshot())))}};
  input(hookBit,0);run(45);input(hookBit,1);run(30);
  assert(!p.hook&&p.air&&p.vz>12&&p.vy< -5&&!p.airJumped);
  input(0,1);run(40);assert(p.hookReady<clock&&p.air);
  input(hookBit,1,-.6);run(1);assert(p.hook);
  for(const s of states)assert(arena.receive('one',s),'Rejected chain at '+s.t)
 }
 console.log('Arena jump input chains into a second midair grapple')
`);

simulate(`
 room={privateMatch:true,ready:true};me={x:N/2,y:N/2};players=[];
 arena.roster(null,[['one',{suit:0}],['two',{suit:1}]]);
 resetArena(2);clock=5;
 const [p,q]=players;players=[p,q];
 spawn(p,{x:5.5,y:33.5});spawn(q,{x:18.5,y:21.5});
 const before=JSON.parse(JSON.stringify(arena.snapshot()));
 const sample=[0,0,0,-1.62,.17,1|hookBit,0,0];
 arena.input('one',sample);
 arena.input('one',[0,0,0,1,1,1|hookBit,0,0]);tick(.01);
 assert(p.hook.tow&&p.angle===1,'Select the target from the press, then allow free look');
 const pulling=JSON.parse(JSON.stringify(arena.snapshot()));
 assert.equal(pulling.lines[0].length,8);
 assert(!pulling.cables.length&&!pulling.anchors.length);
 assert(arena.receive('one',before));me.angle=-1.62;look=.17;
 clickHook();assert(me.hook.tow);
 me.angle=1;look=1;
 assert(arena.receive('one',before));
 assert(me.hook?.tow&&hookHeld,'A delayed pre-click frame must not disarm the grapple');
 assert.deepEqual(arena.controls().slice(3,6),sample.slice(3,6));
 assert.deepEqual(arena.controls().slice(3,5),[1,1]);
 assert(arena.receive('one',pulling));assert(me.hook.tow);
 const row=pulling.lines[0];
 for(const lines of [[row,row],[[p.slot,-2,...row.slice(2)]],[row.slice(0,5)],[[...row.slice(0,7),8]]]){
  assert(!arena.receive('one',{...pulling,lines}))
 }
 hook(false);assert(arena.receive('one',{...pulling,lines:undefined}));
 console.log('Partial pulls preserve click-time aim, delayed input and legacy snapshots')
`);

simulate(`
 // Moving toward a ledge during a normal fall must not interrupt gravity.
 startMatch();players=[me];spawn(me,{x:19.5,y:10.35});
 Object.assign(me,{angle:-Math.PI/2,z:.97,vz:-1,air:true});
 for(let i=0;i<30;i++){drive(me,.01,1,0,false);gravity(me,.01)}
 assert(!me.air&&me.z===0);assert.equal(look,0);
 console.log('Falling along a ledge preserves movement and aim')
`);

simulate(`
 // The server carries a stationary player onto the rim with no jump command.
 for(const privateMatch of [false,true]){
  room={privateMatch,ready:true};me={x:N/2,y:N/2};players=[];
  arena.roster(null,[['one',{suit:0}],['two',{suit:1}]]);
  resetArena(0);clock=5;
  const [p,q]=players;players=[p,q];
  spawn(p,{x:19.5,y:12.5});spawn(q,{x:4.5,y:2.5});
  const input=flags=>arena.input('one',[0,0,0,-Math.PI/2,.32,1|flags,0,0]);
  const states=[];
  const run=n=>{
   for(let i=0;i<n;i++){tick(.01);states.push(JSON.parse(JSON.stringify(arena.snapshot())))}
  };
  input(hookBit);run(20);
  assert(p.hook&&p.cable.age<p.cable.cast&&!p.air);
  run(100);assert(!p.air&&!p.hook);assert.equal(p.z,1.44);
  assert(p.x>19.75&&p.y<9.5&&p.y>9,'Coast onto the bridge without running off it');
  input(0);run(20);
  hookHeld=true;
  const first=states[0];
  const landing=states.find(s=>s.grappleExits.length);
  assert(landing);
  assert(!arena.receive('one',{...landing,grappleExits:[[p.slot,landing.t+.3,0,0]]}));
  assert(!arena.receive('one',{...landing,grappleExits:[[p.slot,landing.t+.1,20,0]]}));
  assert.deepEqual(first.cables[0].slice(4,6),[0,0]);
  assert(!arena.receive('one',{...first,cables:[first.cables[0],first.cables[0]]}));
  for(const s of states){
   assert(arena.receive('one',s),'Rejected movement at '+s.t);
   assert(!('grips' in s))
  }
  assert(!me.air&&me.z===1.44)
 }
 console.log('Online cast, direct landing and synchronized platform height passed')
`);

{
 const assert=require('node:assert/strict');
 const {drawCombatHud,drawMeters}=require('../src/combat-hints.js');
 const meters=(heat,hookReady,blast=false,frenzyUntil=0)=>{
  const bars=[],lights=[];
  drawMeters({rect(...args){bars.push(args)},glow(...args){lights.push(args)}},{heat,hookReady,blast,frenzyUntil},0,2.5,false,true);
  assert(bars.every(([x,y,w,h])=>x>=950&&x+w<=1839&&y>=0&&y+h<=201));
  return {bars,lights}
 };
 const partial=meters(50,1.25),full=meters(100,0,true);
 assert.deepEqual(full,meters(100,0,true,3),'A stored blast keeps the full border after Riftburn');
 assert.deepEqual(meters(0,0,false,3),meters(0,0),'Spending a blast empties the border immediately');
 const cells=bars=>bars.filter(([x,y,w,h,c])=>y===166&&h===20&&c!=='#36323b').map(b=>b[2]);
 assert.deepEqual(cells(partial.bars),[30,30,0,0]);
 assert.deepEqual(cells(full.bars),[30,30,30,30]);
 assert.deepEqual(cells(meters(0,2.5).bars),[0,0,0,0]);
 assert(full.bars.some(([x,y,w,h,c])=>x===1704&&y===166&&w===30&&h===20&&c==='#f9a526'));
 assert(full.bars.some(([x,y,w])=>x===1056&&y===28&&w===80));
 assert(!partial.lights.length&&full.lights.length===6);
 assert(!partial.bars.some(([x,y,w,h,c])=>y===28&&c==='#b3330b'));
 const {drawCable}=require('../src/grapple-view.js');
 const cues=(ready,remaining=0,hook=null,width=640,height=310)=>{
  const words=[],boxes=[];
  drawCombatHud({rect(...box){boxes.push(box)},txt(s){words.push(s)}},
   {heat:0,hookReady:remaining,hook},width,height,0,ready,null);
  assert.deepEqual(words,[]);
  const cx=Math.round(width/2),cy=Math.round(height*.51);
  for(const [x,y,w,h,color] of boxes){
   // Reflect the entire rectangle about the center of the one-pixel dot.
   for(const [u,v] of [[2*cx+1-x-w,y],[x,2*cy+1-y-h]]){
    assert(boxes.some(([a,b,c,d,t])=>a===u&&b===v&&c===w&&d===h&&t===color))
   }
  }
  return boxes.map(box=>box[4])
 };
 assert(cues({fixed:true}).includes('#7efaff99'));
 assert(cues({peer:'rival'},0,null,551,363).includes('#7efaff99'));
 assert(cues({fixed:true,tow:true}).includes('#ffe89a'));
 assert(!cues(null).length&&!cues({fixed:true},0,{fixed:true}).length);
 assert(!cues({fixed:true},1.22).length);
 const tips=[],poses=[],glove={width:223,height:212};
 let saves=0;
 const noop=()=>{};
 let angle;
 const g={save(){saves++},restore(){saves--},translate(...args){poses.push(args)},
  drawImage(frame){assert.equal(frame,glove)},rotate(a){angle=a},scale:noop,fillRect:noop,stroke:noop,closePath:noop,fill:noop,
  beginPath:noop,moveTo:noop,lineTo:noop,bezierCurveTo(a,b,c,d,length){
   if(tips.length===frame){
    const [x,y]=poses[0];
    tips.push([Math.round(x+length*Math.cos(angle)),Math.round(y+length*Math.sin(angle))])
   }
  }};
 let frame=0;
 for(const age of [.05,.14,.25,.6,.81]){
  poses.length=0;
  drawCable(g,640,310,{X:320,Y:120},{age,cast:.25,reel:.6},noop,glove);
  frame++
 }
 assert(tips[0][1]>tips[1][1]&&tips[1][1]>tips[2][1]);
 assert.deepEqual(tips.slice(2),[[320,120],[320,120],[320,120]]);
 assert.equal(saves,0);
 console.log('Grapple reticle corners and cable flight passed')
}

{
 // Mouse down also arrives while the primary fire button is held.
 const {readFileSync}=require('node:fs');
 const source=readFileSync('src/game.js','utf8'),client=readFileSync('src/room.js','utf8');
 simulate(`
  const handlers={};screenEl.addEventListener=(kind,fn)=>handlers[kind]=fn;
  const addEventListener=document.addEventListener=screenEl.addEventListener;
  pad={blocked:false,reset(){},sync(){}};
  document.pointerLockElement=screenEl;
  const loading={},inviteDialog={},joinDialog={},mobileHome={hidden:true};
  ${source.slice(source.indexOf("document.addEventListener('keydown'"),source.indexOf("document.addEventListener('mousemove'"))}
  ${source.slice(source.indexOf("let wheelDelta="),source.indexOf("screenEl.addEventListener('pointercancel'"))}
  ${client.slice(client.indexOf('function needsUpdate'),client.indexOf('// The primary socket owns'))}
  startMatch(0);players=[me];spawn(me,{x:3.5,y:2.5});me.angle=look=0;
  let canceled=0;
  const send=(button,kind='mousedown')=>handlers[kind]({button,timeStamp:100,preventDefault(){canceled++}});
  const wheel=(timeStamp,deltaY,deltaMode=0,buttons=0)=>handlers.wheel({timeStamp,deltaY,deltaMode,buttons,preventDefault(){}});
  wheel(25,100);stepWheel(90);assert.equal(me.gun,1);
  send(0);send(2);assert(!me.hook&&canceled===0);
  mouse=true;send(1);send(1,'auxclick');assert(me.hook&&mouse&&canceled===2);
  stepWheel(120);wheel(140,100);handlers.mouseup({button:1,timeStamp:140});
  wheel(375,100);stepWheel(480);assert.equal(me.gun,1);
  wheel(510,15);wheel(520,25);stepWheel(620);assert.equal(me.gun,1);
  wheel(800,100);wheel(812,100);stepWheel(895);assert.equal(me.gun,fang);
  wheel(910,100);stepWheel(1010);assert.equal(me.gun,fang);
  wheel(1060,-3,1);stepWheel(1150);assert.equal(me.gun,1);
  room={ready:true};canGrapple=true;
  const sample=arena.controls();
  assert(sample[5]&hookBit);assert.equal(sample[6],1);
  assert(!needsUpdate(sample,sample,450)&&needsUpdate(sample,sample,500));
  clock+=.4;assert(arena.controls()[5]&hookBit);
  send(1);assert(!me.hook&&!(arena.controls()[5]&hookBit));
  mouse=false;clock=me.hookReady+.1;canAnchor=canTow=true;
  handlers.keydown({code:'KeyR'});
  handlers.keydown({code:'KeyR',repeat:true});
  handlers.keyup({code:'KeyR'});
  assert(me.hook?.fixed&&hookHeld&&clickUntil>clock&&(arena.controls()[5]&hookBit));
  const target=me.hook;
  for(let n=0;n<45;n++){clock+=1/90;drive(me,1/90,0,0,false);gravity(me,1/90)}
  assert(me.air&&dist(me,target)<hypot(target.x-3.5,target.y-2.5));
  assert(arena.controls()[5]&hookBit);
  handlers.keydown({code:'KeyR'});handlers.keyup({code:'KeyR'});
  assert(!hookHeld&&!me.hook&&!(arena.controls()[5]&hookBit));
  console.log('Middle click and R toggle the grapple, ignore key repeats and preserve fire and heartbeat')
 `)
}

simulate(`
 // Only the contextual quick strike can award an execution, even at contact.
 startMatch();clock=3;drops=[];
 const q=players[1];players=[me,q];
 function reset(distance=1){
  spawn(me,{x:1.5,y:3.5});q.id=impId;spawn(q,{x:1.5+distance,y:3.5});
  me.angle=me.cool=me.immune=me.armor=0;me.hp=40;enemyDrops=[];clock++
 }
 reset();assert(!finishTarget(me));quickFang();
 assert(executable(q)&&!q.executed&&!me.finish&&!me.cut&&me.hp===40&&!me.heat);
 assert(!notice.includes('GLORY KILL')&&!enemyDrops.length);
 reset();damage(q,me,14);clock=q.stagger;quickFang();
 assert(q.dead&&!q.executed&&!me.cut&&me.hp===40);
 reset();damage(q,me,14);assert(finishTarget(me));me.gun=fang;shoot(me,0);
 assert(q.dead&&!q.executed&&!me.cut&&me.hp===40);
 reset();damage(q,me,14);me.angle=Math.PI;gainHeat(100);quickFang();
 for(let i=0;i<45&&me.pound;i++)tick(.01);
 assert(q.dead&&me.slam&&!q.executed&&!me.cut&&!me.finish);
 reset(7.01);damage(q,me,14);quickFang();
 assert(!me.finish&&!q.dead&&executable(q));
 reset();q.z=.66;damage(q,me,14);assert(!finishTarget(me));
 q.z=0;q.immune=1;assert(!finishTarget(me));
 reset();me.gun=0;me.ammo[0]=6;shoot(me,0);
 assert(q.hp===1&&executable(q),'All pellets count as one opening shot');
 reset();damage(q,me,999,true);assert(executable(q)&&q.hp===1);
 reset(7);damage(q,me,14);me.frostUntil=clock+1;quickFang();
 assert(me.finish&&!q.dead);
 const rival={peer:'other',x:me.x,y:me.y,z:0,angle:0,gun:0};
 assert(!finishTarget(rival),'Two pilots cannot grab the same monster');
 for(let i=0;i<37;i++)tick(.01);
 assert(!q.dead&&!me.cut);
 damage(me,rival,999,true);assert.equal(me.hp,40);
 for(let i=0;i<5;i++)tick(.01);
 assert(me.finish.landed&&q.executed&&me.hp===65);
 damage(me,rival,999,true);assert.equal(me.hp,65);
 for(let i=0;i<22;i++)tick(.01);
 assert(!me.finish);damage(me,rival,5);assert.equal(me.hp,60);
 console.log('Only in-range stunned targets trigger executions, with protection from rush through release')
`);

simulate(`
 for(const online of [false,true])for(let map=0;map<layouts.length;map++)for(const id of byDifficulty){
  room=null;startMatch(map);clock=3;
  if(online){room={ready:true};arena.roster('host',[])}
  const q=players.find(p=>!human(p));q.id=id;players=[me,q];drops=[];
  const reset=()=>{
   spawn(me,{x:3.5,y:2.5});me.angle=0;spawn(q,{x:4.5,y:2.5});q.immune=0;
   assert(!executable(q)&&!q.stagger)
  };
  reset();
  damage(q,me,999,false,{gun:fang});
  assert.equal(q.hp,1);assert.equal(q.stagger,clock+1.6);
  assert(!q.dead&&!me.kills&&!enemyDrops.length&&finishTarget(me)===q);
  if(online)assert.deepEqual(arena.snapshot().openings,[[q.slot,4.6,0]]);
  quickStrike(me);assert(me.finish);
  damage(q,{peer:'crossfire',gun:1},999);assert(!q.dead);
  clock+=.4;advanceFinish(me,.01);
  assert(q.dead&&q.executed&&me.kills===1&&enemyDrops.length);
  reset();q.armor=0;
  if(id!==impId){damage(q,me,74);assert(!executable(q))}
  damage(q,me,1);assert(executable(q));
  const until=q.stagger;damage(q,me,1);assert.equal(q.stagger,until);
  clock=until;assert(!finishTarget(me));damage(q,me,999);
  assert(q.dead&&!q.executed&&me.kills===2)
 }
 console.log('All 20 monsters offer one stun per life in solo and arena, even on lethal melee')
`);
