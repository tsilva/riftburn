const fs=require('node:fs');
const simulate=require('./simulation.cjs');
const source=fs.readFileSync('src/game.js','utf8');
// The rail discharge starts with the trigger and the tail spans the next shot.
const samples=require('../src/sounds.json');
const [origin,rate,level,tail,data]=samples.railgun;
const pcm=Buffer.from(data,'base64');
const assert=require('node:assert/strict');
const countdown=require('../src/countdown.json');
const milestones=[40,30,20,10,9,8,7,6,5,4,3,2,1].map(n=>'TIME '+n);
const endings=["TIME'S UP!",'MATCH OVER!','ROUND COMPLETE!','CEASE FIRE!'];
assert.deepEqual(Object.keys(countdown),[...milestones,...endings]);
assert.equal(new Set(Object.values(countdown)).size,milestones.length+endings.length);
simulate(`
 const calls=${JSON.stringify(milestones)},events=[],bus={},ac={state:'running',currentTime:1,
  createGain:()=>({gain:{},connect(){}}),
  createBufferSource:()=>({connect(){},start(){events.push(this.buffer.title)},stop(){}})};
 ${source.slice(source.indexOf('const voices=new Map()'),source.indexOf('function loadSamples('))}
 for(const title of [...calls,'REVENGE','DROP INBOUND'])voices.set(title,{title,duration:.7});
 startMatch();secondsLeft=40;callAnnouncer();assert.equal(events.length,0);
 room={ready:true};roundId=3;
 for(secondsLeft=41;secondsLeft>=0;secondsLeft--){
  if(secondsLeft===10)medal={title:'REVENGE',time:clock,pierced:3};
  if(secondsLeft===5)powerDrop={kind:'BERSERK',until:clock+dropWarning};
  callAnnouncer();callAnnouncer()
 }
 assert.deepEqual(events,calls);
 nextIn=4;secondsLeft=3;callAnnouncer();assert.deepEqual(events,calls);
 nextIn=0;roundId++;powerDrop=null;medal=null;events.length=0;
 for(const left of [31,29,30,21,20,8,7,6,5,4,3,2,1]){
  secondsLeft=left;opts.voice=left===7?0:1;opts.sound=left===5?0:1;
  document.hidden=left===3;ac.state=left===2?'suspended':'running';
  callAnnouncer()
 }
 assert.deepEqual(events,['TIME 20','TIME 8','TIME 6','TIME 4','TIME 1']);
 console.log('Timed calls follow the online clock once per second, skip stale updates and respect mute')
`);
simulate(`
 const endings=${JSON.stringify(endings)},events=[],bus={},ac={state:'running',currentTime:1,
  createGain:()=>({gain:{},connect(){}}),
  createBufferSource:()=>({connect(){},start(){events.push(this)},stop(){this.stopped=true}})};
 ${source.slice(source.indexOf('const voices=new Map()'),source.indexOf('function loadSamples('))}
 const track=()=>{};
 ${source.slice(source.indexOf('let completed=false,countdownAudio;'),source.indexOf('const sparks=Array.from'))}
 countdownAudio=Promise.resolve();
 for(const title of [...endings,'TIME 1'])voices.set(title,{title,duration:1});
 startMatch();room={ready:true};
 arena.roster('self',[['other',{suit:1,nickname:'FOX'}]]);
 const state=JSON.parse(JSON.stringify(arena.snapshot()));
 function receive(left,nextIn){
  assert(arena.receive('self',{...state,left,nextIn}));
  callAnnouncer()
 }
 receive(0,5);assert.equal(events.length,0);
 const results=[];
 for(let i=0;i<12;i++){
  state.r++;receive(1,0);
  assert.equal(events.at(-1).buffer.title,'TIME 1');
  receive(0,5);receive(0,5);receive(0,4);
  assert.equal(events.length,2*(i+1));
  const last=events.at(-1);
  assert(!last.stopped);
  assert.notEqual(last.buffer.title,results.at(-1));
  results.push(last.buffer.title);
  if(results.length%4===0)assert.deepEqual(new Set(results.slice(-4)),new Set(endings));
  last.onended()
 }
 const count=events.length;
 state.r++;receive(2,0);opts.voice=0;receive(0,5);opts.voice=1;receive(0,4);
 state.r++;receive(2,0);document.hidden=true;receive(0,5);document.hidden=false;receive(0,4);
 state.r++;receive(2,0);receive(0,3);
 assert.equal(events.length,count);
 console.log('Round endings shuffle once per result and skip late joins, muted or missed calls')
`);
assert.equal(origin,'RIFTBURN_RAILGUN');
assert.equal(pcm.length,Math.round(rate*tail));
assert(level>0&&pcm.subarray(0,rate*.01).some(v=>Math.abs(v-128)>80));
simulate(`
 assert.equal(weaponSounds[3],'railgun');
 assert(${tail}>cooldown[3]);
`);

const begin=source.indexOf('function sound('),end=source.indexOf('function music()',begin);
if(begin<0||end<=begin)throw Error('Missing audio mixer');

// Capture the scheduled Web Audio envelope and routing without a sound device.
const mixer=`
 const recordings=${fs.readFileSync('src/enemy-samples.json','utf8')};
 ${fs.readFileSync('src/weapon-audio.js','utf8').replace('export ','')}
 ${source.slice(begin,end)}
 const bus={},muffled={},events=[];
 const soundBank=new Map([...weaponSounds,'begin','thump'].map(key=>[key,{level:1,tail:1,buffer:{duration:1}}]));
 ${fs.readFileSync('src/enemy-audio.js','utf8').replace('export ','')}
 ${fs.readFileSync('src/spatial-audio.js','utf8').replace('export ','')}
 ${source.slice(source.indexOf('let spatialAudio;'),begin)}
 function loadSamples(){
  for(const name of weaponSounds)soundBank.set(name,{level:1,tail:1,buffer:ac.createBuffer(1,22050,22050)})
 }
 const ac={
  currentTime:1,state:'running',
  createBuffer(ch,n,hz){
   const data=new Float32Array(n);
   return {duration:n/hz,sampleRate:hz,getChannelData:()=>data}
  },
  createBufferSource(){
   const event={peak:0,pan:0};events.push(event);
   return {playbackRate:{value:1},connect(){},
    start(t,offset){Object.assign(event,{started:true,buffer:this.buffer,offset,speed:this.playbackRate.value,loop:this.loop})},
    stop(t){event.stop=t}}
  },
  createGain(){
   const event=events.at(-1);
   return {gain:{setValueAtTime(){},linearRampToValueAtTime(v){event.peak=max(event.peak,v)},
    setTargetAtTime(v){event.level=v}},
    connect(output){event.output=output}}
  },
  createStereoPanner(){
   const event=events.at(-1);
   return {pan:{value:0},connect(output){event.output=output;event.pan=this.pan.value}}
  }
 };
`;
simulate(mixer+`
 // Place the listener in a clear east-west lane with a wall to the west.
 startMatch();
 Object.assign(me,{x:9.5,y:9.5,z:0,angle:-Math.PI/2});
 function shot(x,z=0){
  shotSound({x,y:9.5,z,gun:1},me);
  return events.at(-1)
 }
 shotSound(me,me);
 const own=events.at(-1),near=shot(11.5),far=shot(17.5),wallShot=shot(7.5);
 assert.equal(own.peak,opts.sound*.23);assert.equal(own.pan,0);
 assert(own.peak>near.peak&&near.peak>far.peak*5&&far.peak>0);
 assert(shot(11.5,2).peak<near.peak);
 me.finish={};const during=shot(11.5);me.finish=null;
 assert.equal(during.output,muffled);assert(during.peak<near.peak*.3);
 assert.equal(shot(11.5).peak,near.peak);
 assert.equal(near.output,bus);assert.equal(wallShot.output,muffled);
 assert(wallShot.peak>0&&wallShot.peak<near.peak*.4);
 assert(near.pan>0&&wallShot.pan<0);
 const before=events.length;
 shot(23.5);shot(25.5);opts.sound=0;shot(11.5);opts.sound=4;
 assert.equal(events.length,before);
 loadEffects({bakeSpatialSounds,createEnemyAudio,recordings,calls:{},samples:{},forgeShot});
 const layers=weaponSounds.map(name=>soundBank.get(name).buffer.getChannelData(0));
 assert.equal(layers.length,7);
 for(const clip of layers){
  assert(clip.every(x=>Number.isFinite(x)&&abs(x)<=1));
  assert(clip.some(x=>abs(x)>.1));
 }
 assert.equal(new Set(layers.map(clip=>clip.slice(0,2205).join())).size,7);
 const front=soundBank.get('rift').buffer,rear=soundBank.get('riftRear').buffer;
 assert(front.duration<riftTime&&front.duration===rear.duration);
 const a=front.getChannelData(0),b=rear.getChannelData(0);
 assert(a.every(v=>Number.isFinite(v)&&abs(v)<=1));
 assert(b.every(v=>Number.isFinite(v)&&abs(v)<=1));
 const sample=t=>round(t*front.sampleRate);
 const energy=(data,t)=>data.slice(sample(t),sample(t+.05)).reduce((sum,v)=>sum+v*v,0);
 assert.deepEqual(a.slice(0,sample(.18)),b.slice(0,sample(.18)));
 // Rear openings have a distinct second pulse after the initial swell fades.
 assert(energy(b,.215)>3*energy(b,.14));
 assert(energy(b,.215)>4*energy(a,.215));
 assert(energy(b,.215)>.3*energy(b,.025));
 const opening=(x,y)=>{ac.currentTime+=1;riftSound({x,y},me);return events.at(-1)};
 me.angle=0;
 assert.equal(opening(11.5,9.5).buffer,front);
 assert.equal(opening(7.5,9.5).buffer,rear);
 assert.equal(events.at(-1).output,muffled);
 assert(opening(7.5,8.5).pan<0&&opening(7.5,10.5).pan>0);
 assert(opening(17.5,9.5).peak>far.peak);
 const count=events.length;
 opening(29.5,9.5);opts.sound=0;opening(7.5,9.5);opts.sound=4;
 assert.equal(events.length,count);
 delete ac.createStereoPanner;
 assert.equal(opening(7.5,9.5).buffer,rear);
 me.angle=Math.PI;assert.equal(opening(7.5,9.5).buffer,front);
 assert.equal(shot(17.5).peak,far.peak);
 assert.equal(shot(7.5).output,muffled);
 assert(events.every(e=>e.started));

 // The incoming listener is a new object. Test a portal-sized displacement
 // with the remote shooter first in the roster, and both shooters firing.
 room={};arena.roster('self',[['other',{suit:1}]]);
 const snap=arena.snapshot();
 const mine=snap.p.find(p=>p[1]==='self'),other=snap.p.find(p=>p[1]==='other');
 snap.p=[other,mine];
 function place(row,x){
  row[3][0]=x;row[3][1]=9.5;row[3][2]=0;row[3][11]=0;row[3][13]=0
 }
 place(mine,25.5);place(other,11.5);
 assert(arena.receive('self',snap));
 place(mine,9.5);
 for(const row of snap.p){row[3][11]=.2;row[3][13]=.08}
 events.length=0;
 assert(arena.receive('self',snap));
 assert.deepEqual(events.map(e=>e.peak),[near.peak,own.peak]);
 assert(arena.receive('self',snap));assert.equal(events.length,2);
 console.log('Positional shots, cover, stereo, mono, mute, culling and online listener passed')
`);

simulate(mixer+`
 loadEffects({bakeSpatialSounds,createEnemyAudio,recordings,calls:{},samples:{},forgeShot});
 const fire='orange',boots=soundBank.get('boots').buffer;
 for(const {theme} of layouts)for(let tier=1;tier<=5;tier++){
  assert(soundBank.has('move'+theme+'-'+tier),'Missing movement cue for theme '+theme)
 }
 for(const name of ['jump','land'])soundBank.set(name,{level:1,tail:1,buffer:{duration:1}});
 const sounds=new Set();
 for(let id=0;id<layouts.length;id++){
  startMatch(id);
  const bot=players[1];
  events.length=0;
  const shooter={id:veilId,x:me.x+1,y:me.y,z:me.z,slot:1,gun:1};
  shotSound(shooter,me);
  if(id===2){
   assert.equal(events.length,0);
   players=[me,shooter];
   for(const phase of ['prime','burn','burn','vent']){
    shooter.torch={phase};clock+=.2;
    const count=events.length;
    movementSounds();movementSounds();
    assert.equal(events.length,count+1);
    assert.equal(events.at(-1).buffer,soundBank.get('torch-'+phase).buffer)
   }
  }else assert.equal(events.at(-1).buffer,soundBank.get(id?'laser':'wave').buffer);
  for(const {buffer} of events){
   const samples=buffer.getChannelData(0);
   assert(samples.every(v=>Number.isFinite(v)&&abs(v)<=1)&&samples.some(v=>abs(v)>.1))
  }
  for(const [enemyId,role] of botRoles.entries()){
   Object.assign(me,{x:9.5,y:9.5,z:0,angle:-Math.PI/2});
   Object.assign(bot,{id:enemyId,x:14,y:9.5,z:0,air:role.movement==='flying'});
   players=[bot,me];roundId++;events.length=0;
   movementSounds();
   for(let i=0;i<8;i++){
    bot.x-=.4;clock+=.1;ac.currentTime+=.1;movementSounds();movementSounds()
   }
   const first=events[0],last=events.at(-1);
   assert(events.length>=2&&events.length<=5,role.key);
   assert(first.pan>.7&&last.peak>first.peak);
   assert.equal(first.buffer,soundBank.get('move'+id+'-'+role.tier).buffer);
   const data=first.buffer.getChannelData(0);
   assert(data.every(v=>Number.isFinite(v)&&abs(v)<=1)&&data.some(v=>abs(v)>.2));
   sounds.add(data.slice(0,200).join(','));
   events.length=0;
   for(let i=0;i<10;i++){clock+=.1;ac.currentTime+=.1;bot.angle+=.5;movementSounds()}
   assert.equal(events.length,0)
  }
 }
 assert.equal(sounds.size,layouts.length*5);
 startMatch();room={ready:true};arena.roster('self',[['other',{suit:1}]]);
 const snap=arena.snapshot();
 const mine=snap.p.find(p=>p[1]==='self'),other=snap.p.find(p=>p[1]==='other');
 snap.p=[mine,other];
 function frame(x){
  snap.t+=.1;ac.currentTime+=.1;
  for(const row of snap.p){
   row[3][0]=row===mine?9.5:x;row[3][1]=9.5;row[3][2]=0;row[3][3]=-Math.PI/2
  }
  assert(arena.receive('self',snap));movementSounds();
  assert(arena.receive('self',snap));movementSounds()
 }
 frame(13);events.length=0;
 frame(12.5);assert.equal(events.length,1);
 assert.equal(events[0].buffer,boots);assert(events[0].pan>.7);
 me.angle=Math.PI/2;frame(12);frame(11.5);frame(11);
 assert.equal(events.length,2);assert(events[1].pan<-.7);
 // Teleports, midair suits, dead players, mute and reconnects stay silent.
 frame(16);other[5]=1;other[3][17]=5;frame(15.5);
 assert.equal(events.at(-1).buffer,soundBank.get('jump').buffer);
 assert(events.at(-1).pan<-.7);
 other[3][17]=-4;frame(15);
 other[5]=0;other[3][17]=0;frame(14.5);
 assert.equal(events.at(-1).buffer,soundBank.get('land').buffer);
 assert(events.at(-1).pan<-.7);
 other[3][9]=1;frame(14);
 other[3][9]=0;opts.sound=0;frame(13.5);frame(13);
 opts.sound=4;frame(12.5);snap.r++;frame(12);
 assert.equal(events.filter(e=>e.buffer===boots).length,2);
 console.log('All 30 enemy movement sounds, approach distance, stereo turns and online bootsteps passed')
`);

simulate(mixer+`
 startMatch();loadEffects({bakeSpatialSounds,createEnemyAudio,recordings,calls:{},samples:{},forgeShot});
 Object.assign(me,{x:11.5,y:9.5,z:0,angle:-Math.PI/2});
 const left={x:10.5,y:9.5,z:0},right={x:12.5,y:9.5,z:0};
 function playAt(name,volume,p){
  sound(name,volume,p,me);
  return events.at(-1).peak
 }
 const gun=playAt('pulse',.36,left);
 const step=playAt('boots',.57,left);
 assert(step>0&&step<gun*.55);
 let total=step;
 for(let i=0;i<19;i++)total+=playAt('move0-2',.57,left);
 assert(total<gun&&total>step);
 assert.equal(playAt('boots',.57,right),step);
 const portal=playAt('rift',.9,left);
 assert(portal>step&&portal<opts.sound*.23*.51);
 assert(playAt('rift',.9,left)<portal*.5);
 assert.equal(playAt('rift',.9,right),portal);
 assert.equal(playAt('pulse',.36,left),gun);
 ac.currentTime+=.5;
 assert(playAt('boots',.57,left)>step*.99);
 assert(playAt('rift',.9,left)>portal*.9);
 console.log('Crowd mix limits overlapping cues independently per side and leaves gunfire unchanged')
`);

simulate(`
 const heard=[];
 function sound(name,vol,point,listener){
  if(name==='rift')heard.push({point,listener})
 }
 startMatch();clock=4;
 const enemy=players[1];players=[me,enemy];
 enemy.dead=riftTime+.02;
 tick(.01);assert.equal(heard.length,0);
 tick(.02);tick(.02);
 assert.equal(heard.length,1);assert.equal(heard[0].listener,me);
 assert.equal(dist(heard[0].point,enemy.rift.point),0);
 assert.equal(heard[0].point.z,ground(enemy.rift.point.x,enemy.rift.point.y));
 spawn(me,enemy.rift.point);tick(1);
 assert.equal(heard.length,2);assert.equal(dist(heard[1].point,enemy.rift.point),0);
 assert(dist(heard[1].point,heard[0].point)>0);

 startMatch();room={ready:true};arena.roster('self',[]);
 const snap=arena.snapshot(),botRow=snap.p[1],slot=botRow[0];
 botRow[3][packed.indexOf('dead')]=.65;
 snap.p.reverse();
 heard.length=0;
 assert(arena.receive('self',snap));assert.equal(heard.length,0);
 snap.rifts=[[slot,2,impId]];
 assert(arena.receive('self',snap));assert.equal(heard.length,1);
 assert.equal(heard[0].listener,me);assert.equal(dist(heard[0].point,starts[2]),0);
 predict(.03);assert(arena.receive('self',snap));assert.equal(heard.length,1);
 snap.rifts=[[slot,3,impId]];
 assert(arena.receive('self',snap));assert.equal(heard.length,2);
 assert.equal(dist(heard[1].point,starts[3]),0);
 assert(arena.receive('self',{...snap,p:snap.p.filter(row=>row!==botRow),rifts:[]}));
 assert(arena.receive('self',snap));assert.equal(heard.length,3);
 assert(arena.receive('self',{...snap,r:snap.r+1}));assert.equal(heard.length,3);
 console.log('Portal cues follow openings, relocations and new seats without snapshot repeats')
`);

simulate(mixer+`
 ${source.slice(end,source.indexOf('let completed=false,countdownAudio;'))}
 function updateScore(){}
 function browsing(){return false}
 loadEffects({bakeSpatialSounds,createEnemyAudio,recordings,calls:{},samples:{},forgeShot});
 for(const name of ['jump','pick','land'])soundBank.set(name,{level:1,tail:1,buffer:{duration:1}});
 startMatch();players=[me];spawn(me,{x:18.5,y:2.5});me.angle=look=0;clock=2;
 clickHook();events.length=0;
 const step=()=>{
  clock+=1/90;ac.currentTime+=1/90;
  drive(me,1/90,0,0,false);gravity(me,1/90);music()
 };
 for(let i=0;i<32&&me.cable.age+1/90<me.cable.cast;i++)step();
 assert.equal(events.length,0);
 step();
 assert.equal(events.length,1);
 const reel=events.at(-1),data=reel.buffer.getChannelData(0);
 assert(reel.loop&&reel.speed===1&&reel.level>0&&reel.output===bus&&reel.offset<.02);
 assert(data.every(v=>Number.isFinite(v)&&abs(v)<=1));
 // Check the spacing across the loop boundary as well as within each turn.
 const period=reel.buffer.sampleRate/30;
 assert.equal(data.length%period,0);
 for(let i=0;i<data.length;i+=period){
  assert(data.subarray(i,i+12).some(v=>abs(v)>.4));
  assert(data.subarray(i+period/2,i+period).every(v=>abs(v)<.25));
 }
 for(let i=0;i<120&&me.hook;i++){me.cable={...me.cable};step()}
 assert(!me.hook&&reel.stop>ac.currentTime&&reel.level===0);
 assert.equal(events.filter(e=>e.buffer===reel.buffer).length,1);

 // Join a pull in progress, then let go while the cable data still exists.
 me.hook={fixed:true};me.cable={cast:.25,age:.45,reel:.5};
 events.length=0;opts.sound=0;music();assert.equal(events.length,0);
 opts.sound=2;music();const short=events[0];
 assert(short.loop&&short.speed===1&&short.buffer===reel.buffer);
 assert(abs(short.offset-.2)<.001);
 hook(false);music();assert(short.stop&&short.level===0);
 // A much longer recoil uses the same loop and never restarts between turns.
 me.hook={fixed:true};me.cable={cast:.25,age:1.55,reel:5};music();
 const long=events[1];
 assert(long.loop&&long.speed===1&&long.buffer===short.buffer);
 assert(abs(long.offset-1.3%long.buffer.duration)<.001);
 for(let i=0;i<30;i++){ac.currentTime+=.1;me.cable.age+=.1;music()}
 assert(!long.stop);document.hidden=true;music();
 assert.equal(events.length,2);assert(events[1].stop);
 console.log('Grapple reel loops at a fixed rate across pull lengths, snapshots, release, mute and visibility')
`);

for(const blocked of [false,true])simulate(`
 let ac,bus,muffled,spatialAudio,from='home',last,click,created=0,resumes=0,gesture=false;
 const soundBank=new Map(),menuSound={};
 function loadSamples(){}
 function makeCursorSound(){}
 class AudioContext{
  constructor(){created++;this.state=${blocked}?'suspended':'running'}
  createGain(){return {gain:{},connect(){}}}
  createBiquadFilter(){return {frequency:{},connect(){}}}
  createDynamicsCompressor(){return {connect(){}}}
  resume(){resumes++;if(gesture)this.state='running';return Promise.resolve()}
 }
 const window={AudioContext};
 document.addEventListener=(name,fn,options)=>{
  if(name==='click'){assert(options.capture);click=fn}
 };
 ${source.slice(source.indexOf('function audioInit()'),source.indexOf('const soundBank='))}
 ${source.slice(source.indexOf('let chargingTone;'),source.indexOf('let completed=false,countdownAudio;'))}
 ${source.slice(source.indexOf('function browsing()'),source.indexOf('function change(delta)'))}
 function updateScore(context,bus,level,id){last=[level,id]}
 function check(level,id){music();assert.deepEqual(last,[level,id])}
 opts.sound=0;
 check(${blocked}?0:.8,'iron-vespers');
 music();assert.equal(resumes,${blocked}?1:0);
 gesture=true;click();click();check(.8,'iron-vespers');
 assert.equal(created,1);assert.equal(resumes,${blocked}?2:0);
 menu('controls');check(.8,'iron-vespers');
 menu('options');opts.music=0;check(0,'iron-vespers');
 opts.music=3;check(3*.4,'iron-vespers');
 document.hidden=true;check(0,'iron-vespers');
 document.hidden=false;ac.state='suspended';check(0,'iron-vespers');
 ac.state='running';startMatch();activeLevel.cells={};check(3,layouts[0].track);
 pause();check(0,layouts[0].track);
 from='pause';menu('options');check(0,layouts[0].track);
 play();check(3,layouts[0].track);
 menu();check(3*.4,'iron-vespers');
 console.log('Quiet title music with ${blocked?'click fallback':'autoplay'}, mute, visibility and match transitions')
`);

// Drive the actual music controller with a delayed decode and a virtual clock.
async function testScore(){
 const {createScore}=await import('../src/soundtrack.js');
 const assert=require('node:assert/strict');
 let finish,loads=0;
 const tracks=[],levels=[],bus={};
 const ac={
  currentTime:0,
  decodeAudioData(bytes){
   assert.equal(bytes.byteLength,3);
   return new Promise(resolve=>{finish=resolve})
  },
  createBufferSource(){
   const track={connect(){},start(t,offset){this.offset=offset},stop(t){this.stopTime=t}};
   tracks.push(track);return track
  },
  createGain(){
   return {gain:{setTargetAtTime(v){levels.push(v)}},connect(b){assert.equal(b,bus)}}
  }
 };
 const requested=[];
 const update=createScore(async id=>{requested.push(id);loads++;return {default:'data:audio/mpeg;base64,AQID'}});
 update(ac,bus,0);assert.equal(loads,0);
 update(ac,bus,2);update(ac,bus,2);assert.equal(loads,1);
 update(ac,bus,0);
 await Promise.resolve();
 finish({duration:12});await Promise.resolve();
 update(ac,bus,0);assert.equal(tracks.length,0);
 update(ac,bus,2);
 for(let i=0;i<100;i++)update(ac,bus,2,0,i%5);
 assert.deepEqual(levels,[.082]);
 update(ac,bus,4);
 assert.equal(tracks.length,1);assert(tracks[0].loop);assert.equal(levels[1],levels[0]*2);
 ac.currentTime=14;update(ac,bus,0);
 assert.equal(levels.at(-1),0);assert(tracks[0].stopTime<14.1);
 ac.currentTime=60;update(ac,bus,3);
 assert.equal(tracks[1].offset,2);assert.equal(loads,1);
 update(ac,bus,3,1);assert(tracks[1].stopTime>60);
 await Promise.resolve();
 update(ac,bus,3,2);finish({duration:72});await Promise.resolve();
 update(ac,bus,3,2);await Promise.resolve();
 assert.equal(tracks.length,2);
 finish({duration:80});await Promise.resolve();
 update(ac,bus,3,2);assert.equal(tracks[2].buffer.duration,80);
 assert.equal(tracks[2].offset,0);assert.deepEqual(requested,[0,1,2]);
 update(ac,bus,0,0);assert.equal(requested.length,3);
 console.log('Music loads on demand, loops, pauses during decode, adjusts volume and resumes in time')
}
testScore().catch(error=>{console.error(error);process.exitCode=1});

simulate(`
 const calls=${JSON.stringify(Object.keys(require('../src/announcer.json')))};
 const events=[],bus={},ac={state:'running',currentTime:1,
  createGain:()=>({gain:{},connect(){}}),
  createBufferSource:()=>({connect(){},start(t){this.time=t;events.push(this)},stop(){this.stopped=true}})};
 ${source.slice(source.indexOf('const voices=new Map()'),source.indexOf('function loadSamples('))}
 for(const key of calls)voices.set(key,{title:key,duration:1.1});
 startMatch();
 for(let n=1;n<=3;n++){
  clock=ac.currentTime+=.02;
  earnedFrag(players[n],clock,true,n);callAnnouncer();callAnnouncer()
 }
 const active=events.filter(e=>!e.stopped);
 assert.deepEqual(active.map(e=>e.buffer.title),['TRIPLE KILL','DEATH FROM ABOVE']);
 assert(active[1].time>active[0].time+active[0].buffer.duration);
 assert(events.slice(0,-2).every(e=>e.stopped&&e.time>ac.currentTime));
 const count=events.length;
 active[1].onended();opts.voice=0;
 earnedFrag(players[1],clock+4,true);callAnnouncer();assert.equal(events.length,count);
 console.log('A piercing triple replaces pending calls, plays both voices in order and respects mute')
`);

simulate(`
 ${source.slice(source.indexOf('function makeCursorSound'),source.indexOf('function audioInit()'))}
 const samples=makeCursorSound({createBuffer(ch,n,hz){
  assert.equal(ch,1);assert.equal(hz,11025);
  const pcm=new Float32Array(n);
  return {duration:n/hz,getChannelData:()=>pcm}
 }}).buffer.getChannelData(0);
 assert(samples.length<2200&&samples.every(v=>Number.isFinite(v)&&abs(v)<1));
 assert(samples.some(v=>abs(v)>.55));assert(samples.slice(-50).every(v=>abs(v)<.02));
 const events=[];
 let ac;
 function audioInit(){ac={state:'running'}}
 function sound(name){events.push(name)}
 ac={state:'suspended'};moveCursor(1,true);assert.equal(ac.state,'suspended');
 moveCursor(2);moveCursor(2,true);moveCursor(3,true);moveCursor(0);
 assert.deepEqual(events,['cursor','cursor','cursor']);
 page='options';moveCursor(1);assert.equal(sel,1);assert.equal(events.length,3);
 console.log('Cursor plays once per main-menu movement and ignores locked hover')
`);

async function testTrackCache(){
 const {trackBytes}=await import('../src/track-cache.js');
 const {createHash}=require('node:crypto');
 const hash=data=>createHash('sha256').update(data).digest('hex');
 const a=Buffer.from('first mp3'),b=Buffer.from('new recording');
 const entries=new Map();
 const storage=()=>({open:async()=>({
  match:async key=>entries.get(key)?.clone(),
  keys:async()=>Array.from(entries.keys()),
  delete:async key=>entries.delete(key),
  put:async(key,value)=>entries.set(key,value)
 })});
 let downloads=0;
 const read=async(id,data,store=storage)=>{
  const bytes=await trackBytes(id,hash(data),async()=>{
   downloads++;
   return {default:'data:audio/mpeg;base64,'+data.toString('base64')}
  },store);
  assert.deepEqual(Buffer.from(bytes),data);
  structuredClone(bytes,{transfer:[bytes]})
 };
 await read(0,a);await read(0,a);
 assert.equal(downloads,1);
 await read(1,a);await read(0,b);await read(0,b);
 assert.equal(downloads,3);assert.equal(entries.size,2);
 entries.set('/riftburn-music/0.mp3',new Response('bad'));
 await read(0,b);assert.equal(downloads,4);
 await read(0,b,()=>{throw Error('disabled')});
 await read(0,b,()=>({open:async()=>({match:async()=>null,put:async()=>{throw Error('quota')}})}));
 assert.equal(downloads,6);
 for(let i=2;i<16;i++)await read(i,a);
 assert.equal(entries.size,6);
 assert(!entries.has('/riftburn-music/0.mp3'));
 assert(entries.has('/riftburn-music/15.mp3'));
 console.log('Audio cache reuses unchanged recordings and handles replacement, corruption and unavailable storage')
}
testTrackCache().catch(error=>{console.error(error);process.exitCode=1});

simulate(mixer+`
 startMatch();loadEffects({bakeSpatialSounds,createEnemyAudio,recordings,calls:{},samples:{},forgeShot});
 const crush=soundBank.get('crush').buffer.getChannelData(0);
 assert(crush.every(v=>Number.isFinite(v)&&abs(v)<=1));
 assert(crush.slice(0,600).some(v=>abs(v)>.4));
 assert(crush.slice(1800,3000).some(v=>abs(v)>.25)&&abs(crush.at(-1))<.001);
 const voices=new Set();
 for(let map=0;map<layouts.length;map++)for(let tier=1;tier<=5;tier++){
  for(const event of ['stun','death']){
   const data=enemyAudio.clip(layouts[map].enemies[tier-1],event).buffer.getChannelData(0);
   assert(data.every(v=>Number.isFinite(v)&&abs(v)<=1));
   assert(data.some(v=>abs(v)>.2)&&abs(data.at(-1))<.001);
   voices.add(data.slice(0,200).join(','))
  }
 }
 assert.equal(voices.size,layouts.length*10);
 assert(soundBank.get('splash').buffer.getChannelData(0).some(v=>abs(v)>.2))
`);

simulate(`
 const heard=[];
 function sound(name){
  if(/^(enemy|fall|gib|hurt)/.test(name))heard.push(name)
 }
 for(let map=0;map<layouts.length;map++)for(const id of byDifficulty){
  startMatch(map);clock=5;
  const q=players[1];players=[me,q];q.id=id;
  spawn(q,starts[1]);q.immune=0;heard.length=0;
  const key='enemy/'+botRoles[id].key+'/';
  damage(q,me,500,false,{gun:2});
  assert.deepEqual(heard,[key+'rupture',key+'death']);
  spawn(q,starts[1]);q.immune=q.armor=0;heard.length=0;
  damage(q,me,q.hp-1);damage(q,me,1);
  assert.deepEqual(heard,[key+'stun',key+'death'])
 }
 startMatch(0);clock=5;room={ready:true};arena.roster('host',[]);
 const q=players.find(p=>!human(p));q.id=impId;
 spawn(me,{x:3.5,y:2.5});me.angle=0;spawn(q,{x:4.5,y:2.5});
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 const before=snap();damage(q,me,power[1]);const stun=snap();
 quickStrike(me);clock+=.4;advanceFinish(me,.02);assert(q.executed);
 const after=snap();heard.length=0;
 for(const s of [before,stun,stun,after,after])assert(arena.receive('host',s));
 assert.deepEqual(heard,['enemy/wick/stun','enemy/wick/rupture','enemy/wick/death']);
 console.log('Every monster uses its own voice, including a single impact on repeated arena frames')
`);

simulate(mixer+`
 ${source.slice(source.indexOf('const warningVoices='),source.indexOf('function damageCue('))}
 startMatch();loadEffects({bakeSpatialSounds,createEnemyAudio,recordings,calls:{},samples:{},forgeShot});
 assert(!soundBank.has('warn-shot'));
 const voicesByKind=['close','heavy'].map(kind=>soundBank.get('warn-'+kind).buffer.getChannelData(0));
 assert.equal(new Set(voicesByKind.map(data=>data.slice(0,512).join())).size,2);
 for(const data of voicesByKind){
  assert(data.every(v=>Number.isFinite(v)&&abs(v)<1));
  assert(data.some(v=>abs(v)>.4))
 }
 const rotations=[],colors=[],g={save(){},restore(){},translate(){},scale(){},rotate(a){rotations.push(a)}};
 const poly=color=>colors.push(color);
 let viewTime=1;
 const enemy=players[1];
 players=[me,enemy];clock=4;opts.shake=0;opts.sound=4;
 spawn(me,{x:6.5,y:1.5});spawn(enemy,{x:3.5,y:1.5});
 me.immune=0;me.angle=0;events.length=0;
 assert(commitAttack(enemy,me,'heavy',.4));
 const scenery={drawAttackChevron:${require('../src/combat-hints.js').drawAttackChevron}};
 const draw=()=>drawAttackWarnings(me,640,310);
 draw();assert.equal(abs(rotations[0]),Math.PI);
 assert.equal(colors.filter(c=>c==='#ff842f').length,2);
 assert.equal(events.length,1);assert.equal(events[0].speed,.76);
 assert.equal(events[0].buffer,soundBank.get('warn-heavy').buffer);
 me.angle=Math.PI/2;viewTime+=.05;draw();
 assert.equal(rotations[1],Math.PI/2);assert.equal(events.length,1);
 clock+=.5;viewTime+=.5;draw();assert.equal(rotations.length,2);
 commitAttack(enemy,me,'close',.3);draw();
 assert(events[1].pan>.7);assert.equal(events[1].buffer,soundBank.get('warn-close').buffer);
 for(const angle of [0,Math.PI]){
  me.angle=angle;viewTime++;clock++;colors.length=0;
  assert(commitAttack(enemy,me,'shot',.3));draw();
  assert(colors.includes('#ffdc52'));assert.equal(events.length,2);
  assert(warningVoices.get(enemy.slot).last<viewTime)
 }
 opts.sound=0;viewTime++;clock++;
 commitAttack(enemy,me,'heavy',.3);draw();assert.equal(events.length,2);
 assert.equal(rotations.length,6);
 enemy.intent=null;
 const projectile=launchOrb(enemy,2,0,0,10,16);
 assert.equal(attackWarnings(me)[0].kind,'heavy');
 projectile.vx=-10;assert(!attackWarnings(me).length);
 projectile.vx=10;projectile.owner=me;assert(!attackWarnings(me).length);
 projectile.owner=enemy;me.immune=1;assert(!attackWarnings(me).length);
 console.log('Shot arrows stay silent in both directions while lunges and heavy attacks keep directional audio')
`);

simulate(mixer+`
 startMatch();opts.sound=4;
 const grunts=${fs.readFileSync('src/pilot-grunts.json','utf8')};
 const deaths=${fs.readFileSync('src/pilot-deaths.json','utf8')};
 assert.deepEqual(Object.keys(deaths).sort(),Object.keys(grunts).sort());
 assert.equal(new Set([...Object.values(deaths),...Object.values(grunts)]).size,24);
 let decoded=0;
 ac.decodeAudioData=bytes=>{
  decoded++;
  assert(bytes.byteLength>900);
  return {then(fn){fn(ac.createBuffer(1,6400,16000));return {catch(){}}}}
 };
 let offline=false;
 assert.equal(pilotVoices.length,avatarCount);
 const profiles=new Set(),voicesUsed=new Set();
 for(suit=0;suit<avatarCount;suit++){
  loadPilotVoices({grunts,deaths});
  const [voice,rate]=pilotVoices[suit],clip=soundBank.get('hurt-'+voice);
  assert(clip);
  profiles.add(voice+'-'+rate);voicesUsed.add(voice);
  Object.assign(me,{suit,id:suit%4,dead:0,hp:80,angle:0});
  ac.currentTime++;events.length=0;
  reactToHit(me,{yaw:Math.PI,amount:20});
  assert.equal(pain,.32);assert.equal(yawHit,Math.PI);
  assert.equal(events.length,1);assert.equal(events[0].buffer,clip.buffer);
  assert.equal(events[0].speed,rate);assert.equal(events[0].pan,0);
  ac.currentTime+=.28;reactToHit(me,null);assert.equal(events.length,1);
  ac.currentTime+=.35;reactToHit(me,null);assert.equal(events.length,2);
  assert.equal(decoded,voicesUsed.size+Object.keys(deaths).length);
  const death=soundBank.get('death-'+voice);
  for(const name of ['fall','gib']){
   sound(name,1,me);
   assert.equal(events.at(-1).buffer,death.buffer);
   assert.equal(events.at(-1).speed,rate);assert.equal(events.at(-1).offset,undefined)
  }
  assert.equal(events[1].stop,ac.currentTime);
 }
 assert.equal(profiles.size,avatarCount);assert.equal(voicesUsed.size,Object.keys(grunts).length);
 ac.currentTime++;events.length=0;opts.sound=0;reactToHit(me,null);sound('fall',1,me);
 opts.sound=4;me.hp=0;reactToHit(me,null);assert.equal(events.length,0);
 Object.assign(me,{x:9.5,y:9.5,z:0,angle:-Math.PI/2,suit:0,hp:80});
 sound('hurt',1,null,me);
 const peer={...me,suit:34,id:2,x:10.5};
 sound('fall',.42,peer,me);
 assert.equal(events.length,2);assert.equal(events[0].stop,undefined);
 assert.equal(events[1].buffer,soundBank.get('death-wolf').buffer);
 assert.equal(events[1].speed,.9);assert(events[1].pan>0);
 sound('fall',.42,{...peer,x:30},me);assert.equal(events.length,2);
 offline=true;soundBank.clear();loadPilotVoices({grunts,deaths});
 assert.equal(soundBank.size,8);
 for(const [voice] of pilotVoices.slice(0,4)){
  assert(soundBank.has('hurt-'+voice));assert(soundBank.has('death-'+voice))
 }
 console.log('All 36 portraits share voice and pitch between pain and death, with mute and cooldown respected')
`);

simulate(`
 const heard=[];
 function sound(name,volume,source,listener){
  if(name==='hurt')heard.push(listener.suit);
  if(name==='fall')heard.push('death-'+source.suit)
 }
 startMatch();clock=5;room={ready:true};arena.roster('host',[]);
 const q=players.find(p=>!human(p));q.id=impId;
 spawn(me,{x:4.15,y:2.5});spawn(q,{x:3.5,y:2.5});
 me.suit=34;me.id=2;me.immune=me.armor=q.immune=0;
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 const before=snap();clock+=.2;damage(me,q,10);const hitFrame=snap();
 clock+=.6;me.hp=1;damage(me,q,10);assert(me.dead);
 const lethal=snap();heard.length=0;
 for(const frame of [before,hitFrame,hitFrame,lethal,lethal])assert(arena.receive('host',frame));
 assert.deepEqual(heard,[34,'death-34']);
 console.log('Online damage uses the full avatar once across repeated hits and death snapshots')
`);

simulate(`
 const heard=[];
 function sound(name,volume,source){
  if(name.startsWith('enemy/')||name==='hit')heard.push([name,source?.slot])
 }
 for(const map of layouts.keys()){
  startMatch(map);clock=5;
  const p=players[1];players=[me,p];p.id=impId;
  const key='enemy/'+botRoles[p.id].key+'/';
  for(const miss of [true,false]){
   spawn(p,{x:3.5,y:2.5});spawn(me,{x:4.15,y:2.5});
   p.target=me;p.cool=p.react=p.immune=me.immune=me.armor=0;
   heard.length=0;assert(beginStrike(p,botRoles[p.id].key,0));
   if(miss)me.y+=6;
   for(let i=0;i<80&&p.strike;i++){clock+=.016;advanceStrike(p,.016)}
   const expected=[[key+'wind',p.slot],[key+'release',p.slot]];
   if(!miss)expected.push([key+'impact',me.slot]);
   assert.deepEqual(heard,expected,key)
  }
 }
 startMatch();clock=5;
 const q=players[1];players=[me,q];q.id=ravagerId;
 spawn(q,{x:3.5,y:2.5});spawn(me,{x:4.15,y:2.5});
 q.immune=me.immune=q.armor=0;heard.length=0;
 const name=event=>'enemy/penitent/'+event;
 q.target=me;monsterBreath(q);monsterBreath(q);
 q.target=null;monsterBreath(q);q.target=me;monsterBreath(q);
 assert.deepEqual(heard.splice(0),[[name('alert'),q.slot]]);
 clock+=5;q.hurt=-1;monsterBreath(q);
 assert.deepEqual(heard.splice(0),[[name('chase'),q.slot]]);
 const before=seed;voiceRoll(q);
 assert.equal(seed,before,'audio must not advance the simulation RNG');
 q.voiceSeed=1;
 damage(q,me,1);damage(q,me,1);
 assert.equal(heard.filter(([n])=>n===name('pain')).length,1);
 heard.length=0;damage(q,me,q.hp-1);
 assert.deepEqual(heard.filter(([n])=>n.startsWith('enemy/')),[[name('stun'),q.slot]]);
 heard.length=0;clock=q.stagger+.01;q.hurt=-1;monsterBreath(q);monsterBreath(q);
 clock+=3;monsterBreath(q);
 assert.deepEqual(heard.splice(0),[[name('recover'),q.slot],[name('wounded'),q.slot]]);
 damage(me,q,12);assert.deepEqual(heard,[[name('armor'),me.slot]]);
 console.log('Six swarm lunges distinguish evasion, flesh and armor. Calls respect cooldowns and stagger recovery')
`);

simulate(`
 const heard=[];
 function sound(name,volume,source){
  if(name.startsWith('enemy/'))heard.push([name,source.slot])
 }
 startMatch();clock=5;room={ready:true};arena.roster('host',[]);
 const q=players.find(p=>!human(p));q.id=impId;
 spawn(me,{x:4.15,y:2.5});spawn(q,{x:3.5,y:2.5});
 me.immune=me.armor=q.immune=q.cool=q.react=0;q.target=me;
 const snap=()=>JSON.parse(JSON.stringify(arena.snapshot()));
 const before=snap();assert(beginStrike(q,'wick',0));const wind=snap();
 clock+=.23;advanceStrike(q,.23);
 const landed=snap();assert.equal(landed.monsterCues.length,3);
 assert(arena.receive('host',before));heard.length=0;
 const [row]=wind.monsterCues;
 for(const invalid of [[row,row],[[q.slot,42,clock,q.slot]],[[q.slot,0,-1,q.slot]],[[me.slot,0,5,q.slot]],[[q.slot,0,5,33]]]){
  assert(!arena.receive('host',{...wind,monsterCues:invalid}))
 }
 for(const frame of [wind,wind,landed,landed])assert(arena.receive('host',frame));
 assert.deepEqual(heard,[['enemy/wick/wind',q.slot],['enemy/wick/release',q.slot],['enemy/wick/impact',me.slot]]);
 heard.length=0;
 assert(arena.receive('host',landed,true));assert(arena.receive('host',landed));
 assert.equal(heard.length,0);
 console.log('Monster calls survive repeated snapshots without repeating on reconnect')
`);

simulate(mixer+`
 startMatch();loadEffects({bakeSpatialSounds,createEnemyAudio,recordings,calls:{},samples:{},forgeShot});
 Object.assign(me,{x:11.5,y:9.5,z:0,angle:-Math.PI/2});
 const p=players[1];Object.assign(p,{id:impId,x:10.5,y:9.5,z:0});
 events.length=0;monsterSound(p,me,'alert');monsterSound(p,me,'alert');
 assert(events[0].pan<-.7&&events[1].peak<events[0].peak*.3);
 assert.notEqual(events[0].buffer,events[1].buffer);
 monsterSound(p,me,'wind');assert(events[2].peak>events[1].peak);
 p.x=12.5;monsterSound(p,me,'alert');assert(events[3].pan>.7);
 assert.equal(events[3].buffer,events[0].buffer);
 p.x+=16;monsterSound(p,me,'pain');
 p.x-=16;opts.sound=0;monsterSound(p,me,'death');
 opts.sound=4;document.hidden=true;monsterSound(p,me,'death');
 assert.equal(events.length,4)
`);

simulate(mixer+`
 ${source.slice(end,source.indexOf('let completed=false,countdownAudio;'))}
 let score;
 function updateScore(context,output,volume,id){score=volume}
 function browsing(){return false}
 startMatch();loadEffects({bakeSpatialSounds,createEnemyAudio,recordings,calls:{},samples:{},forgeShot});
 activeLevel.cells={};opts.music=2;opts.sound=4;
 const q=players[1];
 Object.assign(me,{x:3.5,y:2.5,z:0});
 Object.assign(q,{x:9.5,y:2.5,z:0,id:ravagerId});
 function sight(){return true}
 const check=volume=>{music();assert.equal(score,volume)};
 check(2);
 monsterSound(q,me,'death');const death=events.at(-1).peak;check(2);
 monsterSound(q,me,'alert');check(1.44);
 assert(events.at(-1).peak>death*2,'A distant alert carries farther than a death');
 ac.currentTime+=.25;monsterSound(q,me,'wind');
 ac.currentTime+=.15;check(1.44);
 opts.sound=0;check(2);opts.sound=4;
 ac.currentTime+=.15;check(2);
 q.x+=10;monsterSound(q,me,'alert');check(2);
 q.x-=10;monsterSound(q,me,'alert');spatialAudio.reset();check(2);
 console.log('Monster calls carry over combat and briefly lower the score without affecting mute or distant sources')
`);

async function verifyPackedAudio(){
 const {deltaSamples}=await import('../scripts/media.mjs');
 const {createEnemyAudio}=await import('../src/enemy-audio.js');
 const ac={createBuffer(ch,n,hz){
  const data=new Float32Array(n);
  return {duration:n/hz,getChannelData:()=>data}
 }};
 const soundBank=new Map();
 const load=new Function('ac','soundBank',source.slice(source.indexOf('function loadSamples('),
  source.indexOf('let spatialAudio;'))+';return loadSamples')(ac,soundBank);
 load(deltaSamples());
 for(const [key,[,hz,,,data]] of Object.entries(samples)){
  const raw=Buffer.from(data,'base64'),{buffer}=soundBank.get(key);
  assert.equal(buffer.duration,raw.length/hz);
  assert.deepEqual(buffer.getChannelData(0),Float32Array.from(raw,v=>(v-128)/128),key)
 }
 const full=require('../src/enemy-samples.json');
 let allocations=0;
 const prepared=createEnemyAudio({createBuffer(...args){
  allocations++;
  return ac.createBuffer(...args)
 }},full);
 let previous,first;
 for(const {enemies} of require('../src/arenas.json')){
  const bank={},voices=createEnemyAudio(ac,bank),roles=enemies.map(key=>({key}));
  voices.warm(roles);
  await voices.prepare(roles,async()=>assert.fail('Incomplete samples must not start mixing'));
  assert.equal(voices.clip(enemies[0],'alert'),undefined);
  for(const name of voices.required(enemies))bank[name]=full[name];
  voices.warm(roles);
  if(!previous)prepared.warm(roles);
  await prepared.prepare(roles,async()=>{});
  if(previous)assert.equal(prepared.clip(previous,'alert'),first,'Preloading kept the active arena');
  prepared.warm(roles);
  const before=allocations;
  for(const key of enemies)for(const event of ['alert','chase','wounded','recover','wind','release',
   'impact','armor','crash','pain','stun','death','rupture']){
   for(let take=0;take<2;take++){
    const actual=prepared.clip(key,event),expected=voices.clip(key,event);
    if(!take&&key===enemies[0]&&event==='alert')first=actual;
    assert(actual.buffer.duration>0,key+' '+event);
    assert.deepEqual(actual.buffer.getChannelData(0),expected.buffer.getChannelData(0))
   }
  }
  assert.equal(allocations,before,'No new audio buffers during combat');
  previous=enemies[0]
 }
 console.log('Web audio preserves every shared PCM sample and each arena can play its full roster independently')
}

async function verifyBatchedEffects(){
 const {bakeSpatialSounds}=await import('../src/spatial-audio.js');
 const {forgeShot}=await import('../src/weapon-audio.js');
 const {createEnemyAudio}=await import('../src/enemy-audio.js');
 const {weapons}=await import('../src/combat-catalog.js');
 const layouts=require('../src/arenas.json'),names=Object.values(weapons).map(w=>w.sound);
 const effects={bakeSpatialSounds,forgeShot,createEnemyAudio,calls:{},samples,recordings:{}};
 const prepare=new Function('layouts','weaponSounds','soundBank',`
  const {max,sin}=Math,TAU=2*Math.PI,botRoles=[],sound=()=>{};
  let time=0;
  const performance={now:()=>time+=4};
  const ac={createBuffer(ch,n,sampleRate){
   const data=new Float32Array(n);
   return {sampleRate,duration:n/sampleRate,getChannelData:()=>data}
  }};
  ${source.slice(source.indexOf('function loadSamples('),begin)}
  return loadEffects
 `);
 const direct=new Map(),sliced=new Map();
 assert.equal(prepare(layouts,names,direct)(effects),undefined);
 let pauses=0;
 const pending=prepare(layouts,names,sliced)(effects,async()=>{pauses++});
 assert(!sliced.has('thump'));
 await pending;
 assert(pauses>names.length);
 assert.deepEqual([...sliced.keys()],[...direct.keys()]);
 for(const [name,clip] of direct){
  assert.deepEqual(sliced.get(name).buffer.getChannelData(0),clip.buffer.getChannelData(0),name)
 }
 console.log('Cooperative match audio preserves every sample and finishes before play')
}
verifyPackedAudio().then(verifyBatchedEffects).catch(error=>{console.error(error);process.exitCode=1});
