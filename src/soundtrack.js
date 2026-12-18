// Map order matches layouts. Only load a track once its arena is playable.
const mapTracks=[
 ()=>import('./black-foundry.mp3?inline'),
 ()=>import('./whiteout.mp3?inline'),
 ()=>import('./slagstorm.mp3?inline')
];
// Parallel processing keeps the filtered ambience, guitar doubles and
// percussion on the same downbeat, using one decoded track per map.
function adaptiveMix(ac,source,gain,id,now,offset){
 const filter=ac.createBiquadFilter();filter.type='lowpass';filter.Q.value=.55;
 source.connect(filter);filter.connect(gain);
 const grit=ac.createWaveShaper(),doubler=ac.createDelay(.1),guitar=ac.createGain();
 grit.curve=Float32Array.from({length:257},(_,i)=>Math.tanh((i-128)/32));
 doubler.delayTime.value=.017;guitar.gain.value=0;
 source.connect(grit);grit.connect(doubler);doubler.connect(guitar);guitar.connect(gain);
 const beat=[.4,.375,.3125][id],rate=24000;
 const clip=ac.createBuffer(1,Math.round(rate*beat*4),rate),out=clip.getChannelData(0);
 for(const step of [0,1.5,2,2.5,3.5]){
  let phase=0;
  for(let i=0;i<rate*.15;i++){
   const t=i/rate;
   phase+=Math.PI*2*(48+129*Math.exp(-t*48))/rate;
   out[Math.round(rate*beat*step)+i]=Math.sin(phase)*Math.exp(-t*25)
  }
 }
 const drums=ac.createBufferSource(),kick=ac.createGain();
 drums.buffer=clip;drums.loop=true;kick.gain.value=0;
 drums.connect(kick);kick.connect(gain);drums.start(now,offset%clip.duration);
 return {
  change(level,t){
   filter.frequency.setTargetAtTime([490,4100,14000,17000,16000][level],t,.16);
   guitar.gain.setTargetAtTime([0,0,.035,.15,.22][level],t,.12);
   kick.gain.setTargetAtTime([0,.08,.14,.18,.38][level],t,.1)
  },
  stop(t){drums.stop(t)}
 }
}
export function createScore(load=id=>mapTracks[id]()){
 let mix,intensity=-1,buffer,source,gain,track=-1,level=0,offset=0,started=0,loading=false;
 async function decode(ac,id){
  loading=true;
  try{
   const {default:url}=await load(id);
   if(track!==id)return;
   const encoded=url.slice(url.indexOf(',')+1);
   let bytes;
   if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(encoded);
   else{
    const data=atob(encoded);
    bytes=new Uint8Array(data.length);
    for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i)
   }
   const clip=await ac.decodeAudioData(bytes.buffer);
   if(track===id)buffer=clip
  }catch{
   // Leave effects working. Retry on the next pause/resume or map change.
  }finally{
   loading=false;
   // Recheck the latest map and volume on the next game frame. Never start
   // music from an async callback while the game is paused.
   if(buffer||track!==id)level=0
  }
 }
 return function update(ac,bus,volume,id=0,energy=2){
  if(energy===intensity&&volume===level&&(!volume||id===track))return;
  level=volume;intensity=energy;
  const now=ac.currentTime;
  if(source&&(!volume||id!==track)){
   offset=(offset+now-started)%buffer.duration;
   gain.gain.setTargetAtTime(0,now,.008);
   const oldGain=gain;
   source.onended=()=>oldGain.disconnect();
   mix?.stop(now+.045);mix=null;source.stop(now+.045);source=gain=null
  }
  if(!volume)return;
  if(id!==track){
   // Release the previous decoded audio, which can occupy tens of MB.
   buffer=null;track=id;offset=0
  }
  if(!buffer){if(!loading)decode(ac,id);return}
  if(!source){
   source=ac.createBufferSource();source.buffer=buffer;source.loop=true;
   gain=ac.createGain();gain.gain.value=0;
   if(ac.createWaveShaper)mix=adaptiveMix(ac,source,gain,id,now,offset);
   else source.connect(gain);
   gain.connect(bus);
   started=now;source.start(now,offset)
  }
  mix?.change(energy,now);
  gain.gain.setTargetAtTime(volume*(mix?[.045,.078,.09,.094,.1][energy]:.094),now,.08)
 }
}
