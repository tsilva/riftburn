import {pageCache} from './page-cache.js';

async function decodeSheet(url){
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
