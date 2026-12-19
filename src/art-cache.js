// Cache WebP data only. The import map changes with every Vite graph, even
// when the actual artwork and its digest have not changed.
export async function cachedArt(name,digest,download,storage=()=>globalThis.caches){
 const key='/riftburn-art/'+name;
 let cache;
 if(digest&&globalThis.crypto?.subtle){
  try{
   cache=await storage().open('riftburn-art-v1');
   const saved=await cache.match(key);
   if(saved){
    const data=await saved.text();
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data));
    const actual=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    if(actual===digest)return {default:data}
   }
  }catch{
   // Blocked or evicted storage must not prevent a match from starting.
  }
 }
 const asset=await download();
 if(cache){
  // Replace this slot on artwork changes. Bound obsolete slots too.
  try{
   cache.put(key,new Response(asset.default)).then(async()=>{
    const keys=await cache.keys();
    for(const old of keys.slice(0,-16))await cache.delete(old)
   }).catch(()=>{})
  }catch{}
 }
 return asset
}
