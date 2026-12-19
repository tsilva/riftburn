import {trackBytes,unpackTrack} from './track-cache.js';
async function recording(id){
 const {trackHashes,media}=await import('./media.js');
 // Keep the original numbered cache slots across the migration to named songs.
 const slot=Object.keys(trackHashes).indexOf(id);
 return trackBytes(slot,trackHashes[id],()=>media(id))
}
export function createScore(load){
 let buffer,source,gain,track=-1,level=0,offset=0,started=0,loading=false;
 async function decode(ac,id){
  loading=true;
  try{
   const bytes=load?unpackTrack(await load(id)):await recording(id);
   if(track!==id)return;
   const clip=await ac.decodeAudioData(bytes);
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
 return function update(ac,bus,volume,id=0){
  if(volume===level&&(!volume||id===track))return;
  level=volume;
  const now=ac.currentTime;
  if(source&&(!volume||id!==track)){
   offset=(offset+now-started)%buffer.duration;
   gain.gain.setTargetAtTime(0,now,.008);
   const oldGain=gain;
   source.onended=()=>oldGain.disconnect();
   source.stop(now+.045);source=gain=null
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
   source.connect(gain);
   gain.connect(bus);
   started=now;source.start(now,offset)
  }
  // Bypass the effects compressor so gunfire never ducks the track.
  gain.gain.setTargetAtTime(volume*.041,now,.08)
 }
}
