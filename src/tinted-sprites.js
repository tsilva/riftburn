const tintRamps=new Map();
// Every tile of a suit uses the same enamel and rim. Keep the unrounded
// channels so the final chroma blend still rounds exactly once.
function tintRamp(palette){
 const key=palette[0]+'/'+palette[1];
 if(tintRamps.has(key))return tintRamps.get(key);
 const paint=parseInt(palette[0].slice(1),16),rim=parseInt(palette[1].slice(1),16);
 const tones=new Float64Array(256*3);
 for(let blue=0;blue<256;blue++){
  const light=Math.min(1,blue/145),shine=Math.max(0,(blue-145)/110);
  for(let j=0;j<3;j++){
   const shift=16-8*j;
   tones[3*blue+j]=((paint>>shift)&255)*light*(1-shine)+((rim>>shift)&255)*shine
  }
 }
 if(tintRamps.size>=32)tintRamps.delete(tintRamps.keys().next().value);
 tintRamps.set(key,tones);
 return tones
}

// Tint just the requested expression strip or body tile, never the full
// player sheet for every color in a crowded match.
export function tintedSprites(image,surface,height=image.height,width=image.width,top=0,left=0,columns=image.width/width){
 const sheets=new Map(),masks=new Map();
 // A body tile has 20,480 pixels. Store pixel indices rather than byte
 // offsets so each fits in 16 bits, including the bottom rows.
 const Index=width*height<=65536?Uint16Array:Uint32Array;
 const scratch=height===128?new Index(width*height):null;
 let output;
 return (palette,index=0,overlay)=>{
  const key=index+'/'+palette[0]+'/'+palette[1]+(overlay?'/'+overlay.key:'');
  if(sheets.has(key))return sheets.get(key);
  const row=surface(width,height);
  // Multiple players can use the same stride in different colors. Reuse
  // the source pixels and dye mask, never the previous player's tint.
  let mask=masks.get(index);
  if(mask){
   masks.delete(index);masks.set(index,mask)
  }else{
   row.drawImage(image,left+index%columns*width,top+Math.floor(index/columns)*height,width,height,0,0,width,height);
   const pixels=row.getImageData(0,0,width,height),data=pixels.data;
   mask={pixels,original:data};
   if(scratch){
    let used=0;
    for(let i=0;i<data.length;i+=4){
     if(data[i+2]-Math.max(data[i],data[i+1])>6)scratch[used++]=i>>2
    }
    // putImageData copies the result. Share one output across poses
    // so 30 source masks fit in the former 16-mask memory budget.
    output??=row.createImageData(width,height);
    mask.pixels=output;
    mask.indices=scratch.slice(0,used);
    if(masks.size>=30)masks.delete(masks.keys().next().value);
    masks.set(index,mask)
   }
  }
  const {pixels,indices,original}=mask,data=pixels.data;
  if(indices)data.set(original);
  const tones=tintRamp(palette);
  const count=indices?indices.length:data.length/4;
  for(let n=0;n<count;n++){
   const i=(indices?indices[n]:n)*4;
   const blue=original[i+2],chroma=blue-Math.max(original[i],original[i+1]);
   if(chroma<=6)continue;
   const mix=Math.min(1,chroma/32),base=blue*3;
   for(let j=0;j<3;j++)data[i+j]=original[i+j]+(tones[base+j]-original[i+j])*mix
  }
  // Mask the tinted copy only. The original stays clean for other pilots.
  overlay?.draw(pixels,index);
  row.putImageData(pixels,0,0);
  if(sheets.size>=(height===128?96:16))sheets.delete(sheets.keys().next().value);
  sheets.set(key,row.canvas);
  return row.canvas
 }
}
