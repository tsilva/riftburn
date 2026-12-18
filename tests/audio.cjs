const fs=require('node:fs');
const simulate=require('./simulation.cjs');
const source=fs.readFileSync('src/game.js','utf8');
// The rail discharge starts with the trigger and the tail spans the next shot.
const samples=require('../src/sounds.json');
const [origin,rate,level,tail,data]=samples.railgun;
const pcm=Buffer.from(data,'base64');
const assert=require('node:assert/strict');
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
simulate(`
 ${source.slice(begin,end)}
 const bus={},muffled={},events=[];
 const soundBank=new Map([...weaponSounds,'begin','thump'].map(key=>[key,{level:1,tail:1,buffer:{duration:1}}]));
 const ac={
  currentTime:1,
  createBufferSource(){
   const event={peak:0,pan:0};events.push(event);
   return {connect(){},start(){event.started=true}}
  },
  createGain(){
   const event=events.at(-1);
   return {gain:{setValueAtTime(){},linearRampToValueAtTime(v){event.peak=max(event.peak,v)}},
    connect(output){event.output=output}}
  },
  createStereoPanner(){
   const event=events.at(-1);
   return {pan:{value:0},connect(output){event.output=output;event.pan=this.pan.value}}
  }
 };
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
 assert.equal(near.output,bus);assert.equal(wallShot.output,muffled);
 assert(wallShot.peak>0&&wallShot.peak<near.peak*.4);
 assert(near.pan>0&&wallShot.pan<0);
 const before=events.length;
 shot(23.5);shot(25.5);opts.sound=0;shot(11.5);opts.sound=4;
 assert.equal(events.length,before);
 delete ac.createStereoPanner;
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
 const events=[],navigator={userActivation:{hasBeenActive:false}};
 let ac;
 function audioInit(){ac??={state:'running'}}
 function sound(name){events.push(name)}
 moveCursor(1,true);assert.equal(ac,undefined);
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
 console.log('Audio cache reuses unchanged recordings and handles replacement, corruption and unavailable storage')
}
testTrackCache().catch(error=>{console.error(error);process.exitCode=1});
