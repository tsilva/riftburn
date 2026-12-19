// Cache only compressed audio, never executable modules. The sealed Vite
// graph URL changes with each release, but an unchanged MP3 keeps its hash.
export function unpackTrack({default:url}){
 const encoded=url.slice(url.indexOf(',')+1);
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded).buffer;
 const data=atob(encoded),bytes=new Uint8Array(data.length);
 for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i);
 return bytes.buffer
}

export async function trackBytes(id,hash,load,storage=()=>globalThis.caches){
 // Replace the previous version in the same slot, even across deployments.
 const key='/riftburn-music/'+id+'.mp3';
 let cache;
 if(hash&&globalThis.crypto?.subtle){
  try{
   cache=await storage().open('riftburn-music-v1');
   const saved=await cache.match(key);
   if(saved){
    const bytes=await saved.arrayBuffer();
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const actual=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    if(actual===hash)return bytes
   }
  }catch{
   // Storage can be unavailable or evicted. The normal import still works.
  }
 }
 const bytes=unpackTrack(await load());
 if(cache){
  // Response copies the bytes before decodeAudioData detaches the buffer.
  // Never wait on a disk write to start playback.
  try{
   const audio=new Response(bytes,{headers:{'Content-Type':'audio/mpeg'}});
   cache.put(key,audio).then(async()=>{
    // Bound disk use as the rotation grows. Only touch this game's cache.
    const keys=await cache.keys();
    for(const old of keys.slice(0,-6))await cache.delete(old)
   }).catch(()=>{})
  }catch{}
 }
 return bytes
}
