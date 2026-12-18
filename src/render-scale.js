// Judge sustained work against a 60 Hz budget. Brief stalls, map changes and
// one expensive pose shouldn't change the picture. Recover more cautiously.
export function renderScale(){
 const sizes=[1,.8,2/3,.55];
 // Start at two thirds while the renderer and pose caches are cold.
 // Probe higher detail promptly on fast devices, then use longer windows.
 let level=2,count=0,slow=0,fast=0,headroom=0,starting=true;
 return {
  get value(){return sizes[level]},
  sample(work,interval){
   // Reserve time for compositing and input. Only use the last step
   // when long frames persist at two-thirds resolution.
   const late=interval>19&&work>8.5;
   if(work>(level>=2?16:12)||late)slow++;
   if(work<7&&interval<19)fast++;
   if(++count<12)return;
   if(starting){
    if(fast>=10)level--;
    else if(slow>=6)level++;
    starting=level===1&&fast>=10;
    count=slow=fast=0;
    return
   }
   headroom=fast>=10?headroom+1:0;
   if(slow>=6&&level<sizes.length-1){
    level++;headroom=0
   }else if(headroom>=10&&level){
    level--;headroom=0
   }
   count=slow=fast=0
  }
 }
}

// Sample the same texel as nearest-neighbor enlargement of the world.
// All sprite, weapon and badge coordinates stay on the original canvas.
export function depthLookup(buffer,width,height,w,h){
 if(width===w&&height===h)return (x,y)=>buffer[y*w+x];
 const xs=Uint32Array.from({length:w},(_,x)=>Math.floor((x+.5)*width/w));
 const ys=Uint32Array.from({length:h},(_,y)=>Math.floor((y+.5)*height/h)*width);
 return (x,y)=>buffer[ys[y]+xs[x]]
}
