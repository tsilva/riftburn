import {pageCache} from './page-cache.js';

export async function decodeSheet(url){
 // Image.decode() can still leave the first CPU tile read paying for a
 // second WebP decode. Keep the decoded pixels for the life of the atlas.
 const comma=url.indexOf(',');
 if(globalThis.createImageBitmap&&Uint8Array.fromBase64&&comma>=0&&url.slice(0,comma)==='data:image/webp;base64'){
  try{
   const bytes=Uint8Array.fromBase64(url.slice(comma+1));
   return await createImageBitmap(new Blob([bytes],{type:'image/webp'}))
  }catch{
   // Some browsers can display WebP but cannot make a bitmap from it.
  }
 }
 const image=new Image();
 image.src=url;
 await image.decode();
 return image
}

// Only the shared arsenal is predictable before the server chooses a map.
const loadWeapons=()=>import('./kings-arsenal.webp?inline').then(m=>m.default);
export function rosterLoader(crop,surface,loaders,decode=decodeSheet,weapons=loadWeapons){
 let gear;
 function arsenal(){
  return gear??=weapons().then(decode).catch(error=>{gear=null;throw error})
 }
 const load=pageCache(2,async id=>{
  const enemies=typeof loaders==='function'?loaders(id):loaders[id]();
  const [mobs,guns]=await Promise.all([enemies.then(m=>decode(m.enemies)),arsenal()]);
  return crop(id,mobs,guns,surface)
 });
 load.arsenal=arsenal;
 return load
}
