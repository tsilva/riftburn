const fs=require('node:fs');
const simulate=require('./simulation.cjs');
const source=fs.readFileSync('src/game.js','utf8');
const begin=source.indexOf('function sound('),end=source.indexOf('function music()',begin);
if(begin<0||end<=begin)throw Error('Missing audio mixer');

// Capture the scheduled Web Audio envelope and routing without a sound device.
simulate(`
 ${source.slice(begin,end)}
 const bus={},muffled={},events=[];
 const soundBank=new Map([...weaponSounds,'begin'].map(key=>[key,{level:1,tail:1,buffer:{duration:1}}]));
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
