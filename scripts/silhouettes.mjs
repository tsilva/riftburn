import assert from 'node:assert/strict';

// Compare visible contours, ignoring color and the position in the cell.
export function checkSilhouettes(pixels,enemies){
 assert.equal(pixels.length,3200*1920*4);
 for(const [row,name] of enemies.entries()){
  const seen=new Map();
  for(let i=0;i<60;i++){
   const tile=row*60+i,points=[];
   let left=160,top=128;
   for(let y=0;y<128;y++)for(let x=0;x<160;x++){
    const at=(Math.floor(tile/20)*128+y)*3200+tile%20*160+x;
    if(pixels[at*4+3]<128)continue;
    if(!x||!y||x===159||y===127)assert.fail(name+' touches the edge of tile '+i);
    left=Math.min(x,left);top=Math.min(y,top);
    points.push(y*160+x)
   }
   if(i===59){assert.equal(points.length,0,name+' reserved tile');continue}
   assert(points.length>500,name+' empty pose '+i);
   const mask=Buffer.alloc(160*128/8);
   for(const pos of points){
    const j=pos-top*160-left;
    mask[j>>3]|=1<<(j&7)
   }
   const key=mask.toString('base64');
   assert(!seen.has(key),name+' duplicate poses '+seen.get(key)+' and '+i);
   seen.set(key,i)
  }
  assert.equal(seen.size,59)
 }
}
