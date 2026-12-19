// Reduce scenery detail quickly during combat. Require sustained headroom
// before raising it again to avoid bouncing between two resolutions.
export function renderScale(touch=false){
 const sizes=[1,.8,2/3,.55,.4,.3,.25,.2,.15];
 let level=touch?4:2,count=0,slow=0,fast=0,headroom=0,starting=true;
 return {
  get value(){return sizes[level]},
  sample(work,interval){
   const highRefresh=interval>0&&interval<13;
   // Leave time for composition, input and 20 Hz server snapshots. A slow
   // background timer alone should neither downgrade nor restore detail.
   const late=interval>19&&work>(touch?6:8.5);
   // Only spend time below 20% if a full window shows sustained pressure.
   const emergency=sizes[level]===.2;
   const budget=emergency?12:touch?10.5:level>=2?15:highRefresh?9:12;
   if(work>budget||late)slow++;
   const spare=sizes[level]===.15?7:touch?6:level===4?9:highRefresh?5.5:7;
   if(work<spare&&interval>0&&interval<19)fast++;
   count++;
   const overloaded=slow>=(emergency?5:touch?3:5);
   if(count<12&&!(touch&&!emergency&&overloaded))return;
   if(overloaded&&level<sizes.length-1){
    level++;starting=false;headroom=0
   }else{
    const clear=fast>=10&&slow<=1;
    headroom=clear?headroom+1:0;
    const recover=starting||(!touch&&level===4)?1:10;
    if(level&&headroom>=recover){
     level--;headroom=0
    }
    starting=starting&&level>0&&clear
   }
   count=slow=fast=0
  }
 }
}

// Sample the same texel as nearest-neighbor enlargement of the world.
// All sprite, weapon and badge coordinates stay on the original canvas.
export function depthLookup(buffer,width,height,w,h){
 const xs=Uint32Array.from({length:w},(_,x)=>Math.floor((x+.5)*width/w));
 const ys=Uint32Array.from({length:h},(_,y)=>Math.floor((y+.5)*height/h)*width);
 const get=width===w&&height===h?(x,y)=>buffer[y*w+x]:(x,y)=>buffer[ys[y]+xs[x]];
 // Consecutive screen columns often see exactly the same depth samples.
 // Test the column once and extend its clip rectangle across those pixels.
 const ends=new Uint32Array(w);
 for(let x=w-1;x>=0;x--)ends[x]=xs[x]===xs[x+1]?ends[x+1]:x+1;
 get.ends=ends;
 get.bottom=(x,top,bottom,d)=>{
  const col=xs[x];
  while(top<bottom){
   const y=(top+bottom)>>1;
   if(buffer[ys[y]+col]+.002>=d)top=y+1;
   else bottom=y
  }
  return top
 };
 return get
}
