// The server chooses the arena. Load the shared arsenal alongside the selected enemies.
const artSources=[
 ()=>import('./crucible-art.js'),
 ()=>import('./frost-art.js'),
 ()=>import('./cinder-art.js')
];
async function decodeSheet(url){
 const image=new Image();
 image.src=url;
 await image.decode();
 return image
}

// Geometry variants share art. Do not bind a speculative load to the live HUD.
const loadWeapons=()=>import('./kings-arsenal.webp?inline').then(m=>m.default);
export function rosterLoader(crop,surface,loaders=artSources,decode=decodeSheet,weapons=loadWeapons){
 const pending=[];
 let gear;
 function arsenal(){
  return gear??=weapons().then(decode).catch(error=>{gear=null;throw error})
 }
 return id=>pending[id]??=Promise.all([loaders[id]().then(m=>decode(m.enemies)),arsenal()])
  .then(([mobs,guns])=>crop(id,mobs,guns,surface))
  .catch(error=>{pending[id]=null;throw error})
}
