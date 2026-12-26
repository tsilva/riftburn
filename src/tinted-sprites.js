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

// Keep the enamel loop separate from canvas allocation and wound painting.
// Both solid and partly dyed pixels round only on the final channel write.
function enamel(data,original,tones,indices){
 const count=indices?indices.length:original.length/4;
 for(let n=0;n<count;n++){
  const i=(indices?indices[n]:n)*4;
  const red=original[i],green=original[i+1],blue=original[i+2];
  const chroma=blue-Math.max(red,green);
  if(chroma<=6)continue;
  const mix=Math.min(1,chroma/32),base=blue*3;
  data[i]=red+(tones[base]-red)*mix;
  data[i+1]=green+(tones[base+1]-green)*mix;
  data[i+2]=blue+(tones[base+2]-blue)*mix
 }
}

// Tint just the requested expression strip or body tile, never the full
// player sheet for every color in a crowded match.
export function tintedSprites(image,surface,height=image.height,width=image.width,top=0,left=0,columns=image.width/width){
 const sheets=new Map(),masks=new Map(),spare=[];
 // A body tile has 20,480 pixels. Store pixel indices rather than byte
 // offsets so each fits in 16 bits, including the bottom rows.
 const Index=width*height<=65536?Uint16Array:Uint32Array;
 const body=height===128;
 // The four original helmets share one strip across all 32 pilot colors.
 const helmets=height===40&&(width===320||width===120||width===80);
 let scratch=body||helmets?new Index(width*height):null;
 const capacity=body?96:helmets&&(width===320||image.width===120)?32:16;
 let output;
 function readMask(row,index){
  row.drawImage(image,left+index%columns*width,top+Math.floor(index/columns)*height,width,height,0,0,width,height);
  const pixels=row.getImageData(0,0,width,height),data=pixels.data;
  const mask={pixels,original:data};
  if(scratch){
   let used=0;
   for(let i=0;i<data.length;i+=4){
    if(data[i+2]-Math.max(data[i],data[i+1])>6)scratch[used++]=i>>2
   }
   // putImageData copies the result. Share one output across poses.
   output??=row.createImageData(width,height);
   mask.pixels=output;
   mask.indices=scratch.slice(0,used);
  }
  return mask
 }
 function tint(palette,index=0,overlay){
  const key=index+'/'+palette[0]+'/'+palette[1]+(overlay?'/'+overlay.key:'');
  const hit=sheets.get(key);
  if(hit){
   sheets.delete(key);sheets.set(key,hit);
   return hit.canvas
  }
  // Suit tiles are copied into a finished pose or badge immediately.
  // Keep active strides hot and reuse the oldest backing store.
  let row;
  if(sheets.size>=capacity){
   const oldest=sheets.keys().next().value;
   if(body||helmets)row=sheets.get(oldest);
   sheets.delete(oldest)
  }
  row??=spare.pop();
  const recycled=!!row;
  row??=surface(width,height);
  let mask=masks.get(index);
  if(!mask){
   if(recycled)row.clearRect(0,0,width,height);
   mask=readMask(row,index);
   if(scratch){
    if(masks.size>=30)masks.delete(masks.keys().next().value);
    masks.set(index,mask)
   }
  }else if(image){
   masks.delete(index);masks.set(index,mask)
  }
  const {pixels,indices,original}=mask,data=pixels.data;
  if(indices)data.set(original);
  enamel(data,original,tintRamp(palette),indices);
  // Mask the tinted copy only. The original stays clean for other pilots.
  overlay?.draw(pixels,index);
  row.putImageData(pixels,0,0);
  sheets.set(key,row);
  return row.canvas
 }
 // The shared suit atlas can be released once both its body and helmet
 // tiles are decoded. Only the neutral source is shared across pilots.
 if(scratch)tint.prepare=async(count,yieldPaint)=>{
  let began=performance.now();
  // Reuse the readback canvases for tinting. Touch the remaining slots
  // too, since a new canvas can defer allocation until its first write.
  for(let i=0;i<count||spare.length+sheets.size<capacity;i++){
   const row=surface(width,height);
   if(i<count)masks.set(i,readMask(row,i));
   else row.fillRect(0,0,1,1);
   if(spare.length+sheets.size<capacity)spare.push(row);
   if(performance.now()-began>3){
    await yieldPaint();
    began=performance.now()
   }
  }
  image=scratch=null
 };
 return tint
}
