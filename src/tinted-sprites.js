// Tint just the requested expression strip or body tile, never the full
// player sheet for every color in a crowded match.
export function tintedSprites(image,surface,height=image.height,width=image.width,top=0,left=0,columns=image.width/width){
 const sheets=new Map(),masks=new Map();
 return (palette,index=0)=>{
  const key=index+'/'+palette[0]+'/'+palette[1];
  if(sheets.has(key))return sheets.get(key);
  const row=surface(width,height);
  // Multiple players can use the same stride in different colors. Reuse
  // the source pixels and dye mask, never the previous player's tint.
  let mask=masks.get(index);
  if(!mask){
   row.drawImage(image,left+index%columns*width,top+Math.floor(index/columns)*height,width,height,0,0,width,height);
   const pixels=row.getImageData(0,0,width,height),data=pixels.data;
   mask={pixels,original:data};
   if(height===128){
    const indices=[];
    for(let i=0;i<data.length;i+=4){
     if(data[i+2]-Math.max(data[i],data[i+1])>6)indices.push(i)
    }
    mask.original=data.slice();
    mask.indices=Uint32Array.from(indices);
    if(masks.size>=16)masks.delete(masks.keys().next().value);
    masks.set(index,mask)
   }
  }
  const {pixels,indices,original}=mask,data=pixels.data;
  const paint=parseInt(palette[0].slice(1),16),rim=parseInt(palette[1].slice(1),16);
  const count=indices?indices.length:data.length/4;
  for(let n=0;n<count;n++){
   const i=indices?indices[n]:n*4;
   const blue=original[i+2],chroma=blue-Math.max(original[i],original[i+1]);
   if(chroma<=6)continue;
   const light=Math.min(1,blue/145),shine=Math.max(0,(blue-145)/110),mix=Math.min(1,chroma/32);
   for(let j=0;j<3;j++){
    const shift=16-8*j;
    const tone=((paint>>shift)&255)*light*(1-shine)+((rim>>shift)&255)*shine;
    data[i+j]=original[i+j]+(tone-original[i+j])*mix
   }
  }
  row.putImageData(pixels,0,0);
  if(sheets.size>=(height===40?16:96))sheets.delete(sheets.keys().next().value);
  sheets.set(key,row.canvas);
  return row.canvas
 }
}
