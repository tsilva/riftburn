// Black Foundry lives in a separate Vite chunk until a match has music on.
// Offline builds replace just the import with the same embedded MP3.
export function createScore(load=()=>import('./black-foundry.mp3?inline')){
 let buffer,source,gain,loading=false,level=0,offset=0,started=0;
 async function decode(ac){
  loading=true;
  try{
   const {default:url}=await load();
   const data=atob(url.slice(url.indexOf(',')+1));
   const bytes=new Uint8Array(data.length);
   for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i);
   buffer=await ac.decodeAudioData(bytes.buffer)
  }catch{
   // Leave effects working. Retry only after a pause or the next match.
   return
  }finally{loading=false}
  // The next game frame checks visibility and volume before starting.
  level=0
 }
 return function update(ac,bus,volume){
  if(volume===level)return;
  level=volume;
  const now=ac.currentTime;
  if(!volume){
   if(!source)return;
   offset=(offset+now-started)%buffer.duration;
   gain.gain.setTargetAtTime(0,now,.008);
   const oldGain=gain;
   source.onended=()=>oldGain.disconnect();
   source.stop(now+.045);source=gain=null;
   return
  }
  if(!buffer){if(!loading)decode(ac);return}
  if(!source){
   source=ac.createBufferSource();source.buffer=buffer;source.loop=true;
   gain=ac.createGain();gain.gain.value=0;
   source.connect(gain);gain.connect(bus);
   started=now;source.start(now,offset)
  }
  gain.gain.setTargetAtTime(volume*.094,now,.012)
 }
}
