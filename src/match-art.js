// The server chooses the arena. Download one pair only after that choice.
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
export function rosterLoader(crop,surface,loaders=artSources,decode=decodeSheet){
 const pending=[];
 return id=>pending[id]??=loaders[id]().then(async({enemies,weapons})=>{
  const [mobs,guns]=await Promise.all([decode(enemies),decode(weapons)]);
  return crop(id,mobs,guns,surface)
 }).catch(error=>{
  pending[id]=null;
  throw error
 })
}
