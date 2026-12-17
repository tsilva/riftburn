require('./simulation.cjs')(`
 const dt=1/120;
 function reset(x,y,a=0){
  startMatch();players=[me];spawn(me,{x:x+inset,y:y+inset});me.angle=a;return me
 }
 function run(seconds,keysNow={}){
  keys=keysNow;
  for(let i=0;i<Math.round(seconds/dt);i++){
   tick(dt);assert(me.z+1e-6>=ground(me.x,me.y));assert(free(me.x,me.y));
  }
 }
 for(let x of [2.5,10.5,18.5])for(let dir of [-1,1]){
  const center=x===10.5;
  reset(x,10.5-(center?7:9)*dir,dir*Math.PI/2);
  run(center?1.31:1.55,{KeyW:true});run(.2);
  assert(Math.abs(me.z-(center?.72:1.44))<.001);
  assert(!me.air);console.log('climb',x,me.y.toFixed(2),me.z);
  run(center?1.24:1.49,{KeyS:true});run(.39);assert.equal(me.z,0);
 }
 reset(10.5,10.5);jump(me);run(.32);let peak=me.z;assert(peak>1.61);
 let old=me.vz;jump(me);assert.equal(me.vz,old);run(.53);assert.equal(me.z,.72);
 reset(5.8,10.5);run(.13,{KeyW:true});assert(me.air);run(.5);assert(!me.air);assert.equal(me.z,0);
 reset(5.8,10.5);jump(me);run(.68,{KeyW:true});run(.4);assert(!me.air);assert.equal(me.z,.72);
 reset(7,10.5);run(.6,{KeyW:true});assert(me.x<8+inset);jump(me);run(.55,{KeyW:true});run(.4);assert.equal(me.z,.72);
 reset(6.75,10.5,Math.PI);jump(me);run(.6,{KeyW:true});run(.38);assert.equal(me.z,0);
 reset(8.13,10.5,Math.PI);jump(me);run(.61,{KeyW:true});run(.4);assert.equal(me.z,1.44);
 reset(5.8,10.5,0);jump(me);run(.85);assert.equal(me.z,1.44);
 assert(!sight({x:10.5+inset,y:inset+17.5},{x:10.5+inset,y:inset+3.5}));
 assert(sight({x:10.5+inset,y:inset+17.5},{x:10.5+inset,y:inset+10.5}));
 for(let i=0;i<starts.length;i++)for(let j=0;j<starts.length;j++)if(i!==j)assert(route(starts[i],starts[j]).length);
 console.log('Walk down, jump in place, no double jump, ledge drops, wall limits, jumps both ways between decks, sight and spawn paths passed');
  startMatch();
 const [hero,a,b,c]=players;hero.owned=63;hero.ammo=capacities.slice();
 function state(p,x,y){x+=inset;y+=inset;Object.assign(p,{x,y,z:ground(x,y),immune:0,hp:100,armor:0,cool:0,dead:0})}
 state(hero,10.5,17.5);state(a,10.5,11.5);state(b,10.5,10.3);state(c,4.5,11.5);
 hero.gun=3;shoot(hero,-Math.PI/2);assert.equal(a.hp,0);assert.equal(b.hp,0);assert.equal(c.hp,100);
 state(a,10.5,11.5);state(b,11.7,11.5);hero.gun=4;hero.cool=0;shoot(hero,-Math.PI/2);assert.equal(a.hp,30);assert.equal(b.hp,60);
 state(hero,10.5,3.5);state(a,10.5,17.5);state(b,10.5,16.5);hero.gun=3;shoot(hero,Math.PI/2);assert.equal(a.hp,100);assert.equal(b.hp,100);
 for(let start of starts){spawn(hero,start);assert(free(hero.x+Math.cos(hero.angle)*1.25,hero.y+Math.sin(hero.angle)*1.25,.1))}
 console.log('Cross-level damage, chain, piercing, cover and spawn headings passed');
`);

require('./simulation.cjs')(`
 const dt=1/90;
 function advance(p,forward,sprint=false){
  drive(p,dt,forward,0,sprint);gravity(p,dt);
  assert(free(p.x,p.y));assert(p.z>=ground(p.x,p.y)-.001)
 }
 for(let id=0;id<layouts.length;id++){
  startMatch(id);players=[me];
  assert.equal(layouts[id].ramps.length,2);
  assert.equal(layouts[id].portals.length,2);
  assert(!drops.some(p=>travel[floor(p.x)+floor(p.y)*N]));
  assert(!starts.some(p=>travel[floor(p.x)+floor(p.y)*N]));
  for(const [x,y,dx,dy] of layouts[id].ramps){
   for(const action of ['coast','run','sprint']){
    spawn(me,{x:x+.5-dx,y:y+.5-dy});me.angle=atan2(dy,dx);
    const startZ=me.z;
    for(let i=0;i<45&&!me.air;i++)advance(me,1,action==='sprint');
    assert(me.boost&&me.air);
    const rise=me.vz;jump(me);assert.equal(me.vz,rise);
    for(let i=0;i<120&&me.air;i++)advance(me,action==='coast'?0:1,action==='sprint');
    assert(!me.air&&!me.boost);
    assert(me.z>startZ,'ramp missed its raised landing on '+layouts[id].name);
   }
  }
  for(const [x,y] of layouts[id].portals){
   const {exit}=travel[x+y*N];
   const offset=[1,-1].find(dx=>free(x+.5+dx,y+.5));
   spawn(me,{x:x+.5+offset,y:y+.5});me.angle=offset===1?Math.PI:0;
   for(let i=0;i<45&&dist(me,exit)>1;i++)advance(me,1);
   assert(dist(me,exit)<.05);assert.equal(me.z,ground(exit.x,exit.y));
   assert.equal(me.hp,100);assert.equal(me.kills,0);
   for(let i=0;i<180;i++)advance(me,0);
   assert(dist(me,exit)<.5,'portal bounced the player back');
  }
  spawn(me,starts[0]);me.gun=2;me.ammo[2]=3;me.cool=0;look=-.52;
  const z=me.z;shoot(me,me.angle);
  let peak=z;
  for(let i=0;i<155;i++){tick(dt);peak=max(peak,me.z);assert(me.z<=5)}
  assert(peak>z+2);assert(me.hp<100&&me.hp>0);
  assert.equal(me.ammo[2],2);assert(!me.air&&!me.boost);
 }
 console.log('Six ramps, two-way portals and Nova self-blast jumps passed on every map')
`);
