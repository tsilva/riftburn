// Scenery alone scales. Use recent work and presentation intervals together:
// a background tab or a single long callback is not evidence of renderer load.
export function renderScale(){
 const sizes=[1,.8,2/3,.55,.4];
 let level=2,count=0,slow=0,fast=0,overload=0,headroom=0,starting=true;
 return {
  get value(){return sizes[level]},
  sample(work,interval){
   // On a high-refresh display leave enough time to present the next frame.
   const highRefresh=interval>0&&interval<13;
   const late=interval>19&&work>8.5;
   if(work>(level>=2?16:highRefresh?9:12)||late)slow++;
   if(work>18&&interval>25)overload++;
   const spare=level===4?9:highRefresh?5.5:7;
   if(work<spare&&interval<19)fast++;
   if(++count<12)return;
   headroom=fast>=10?headroom+1:0;
   // Only spend time below 55% while frame work itself is still very slow.
   if((level===3&&overload>=8)||(level<3&&slow>=5)){
    level++;headroom=0
   }else if(level&&headroom>=(starting||level===4?1:10)){
    level--;headroom=0
   }
   starting=starting&&level===1&&fast>=10;
   count=slow=fast=overload=0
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
