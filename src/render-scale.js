// Reduce scenery detail quickly during combat. Require sustained headroom
// before raising it again to avoid bouncing between two resolutions.
export function renderScale(touch=false){
 const sizes=[1,.8,2/3,.55,.4,.3,.25,.2,.15];
 let level=touch?4:2,count=0,slow=0,fast=0,headroom=0,starting=true,stalls=0,rapid=0;
 return {
  get value(){return sizes[level]},
  // The three probes trace scenery at 30%. Use their median to ignore
  // one compilation stall. Reserve half the frame for actors and UI.
  warmup(times){
   const median=[...times].sort((a,b)=>a-b)[1];
   const floor=times.every(ms=>ms>1000/60)?.25:.3;
   while(sizes[level]>floor&&median*(sizes[level]/.3)**2>8)level++
  },
  sample(work,interval){
   // A missed 120 Hz refresh looks like a normal 60 Hz frame. After
   // two fast intervals keep the shorter budget for this sample window.
   if(interval>0&&interval<13)rapid++;
   const highRefresh=rapid>=2&&sizes[level]>.2;
   // Leave time for composition, input and 20 Hz server snapshots. A slow
   // background timer alone should neither downgrade nor restore detail.
   const late=interval>19&&work>(touch?6:8.5);
   // Only spend time below 20% if a full window shows sustained pressure.
   const emergency=sizes[level]===.2;
   const budget=emergency?12:highRefresh?7.5:touch?10.5:level>=2?15:12;
   if(work>budget||late)slow++;
   // Don't jump from 40% to 55% (almost twice as many pixels) when
   // the previous size already uses most of an 8.3 ms frame.
   const spare=highRefresh&&level?7.5*(sizes[level]/sizes[level-1])**2:
    sizes[level]===.15?7:touch?6:level===4?9:7;
   if(work<spare&&interval>0&&interval<19)fast++;
   count++;
   // Three consecutive frames over two refreshes at 60 Hz already cost
   // 100 ms. Don't wait for the rest of the window to reduce the load.
   stalls=work>1000/30?stalls+1:0;
   const urgent=stalls>=3&&sizes[level]>.2;
   const overloaded=urgent||slow>=(emergency?5:touch?3:5);
   if(count<12&&!urgent&&!(touch&&!emergency&&overloaded))return;
   if(overloaded&&level<sizes.length-1){
    level++;starting=false;headroom=stalls=0
   }else{
    const clear=fast>=10&&slow<=1;
    headroom=clear?headroom+1:0;
    const recover=starting||(!touch&&level===4)?1:10;
    if(level&&headroom>=recover){
     level--;headroom=stalls=0
    }
    starting=starting&&level>0&&clear
   }
   count=slow=fast=rapid=0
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
 // A bridge, a tree or a pitched view can put cover *between* two visible
 // parts of a fighter. Keep every visible run, sampling each depth texel once.
 const rows=new Uint32Array(h);
 for(let y=h-1;y>=0;y--)rows[y]=ys[y]===ys[y+1]?rows[y+1]:y+1;
 get.clipActor=(g,left,right,top,bottom,d)=>{
  let visible=false,from=left,lo=top,hi=top;
  function flush(x){
   if(hi<=lo)return;
   if(!visible){g.save();g.beginPath();visible=true}
   g.rect(from,lo,x-from,hi-lo)
  }
  for(let x=left;x<right;x=ends[x]){
   const col=xs[x];
   let y=top;
   do{
    while(y<bottom&&!(buffer[ys[y]+col]+.002>=d))y=rows[y];
    const start=y;
    while(y<bottom&&buffer[ys[y]+col]+.002>=d)y=rows[y];
    const end=Math.min(y,bottom);
    if(start!==lo||end!==hi){
     flush(x);from=x;lo=start;hi=end
    }
    if(y<bottom){
     flush(Math.min(ends[x],right));lo=hi=top
    }
   }while(y<bottom)
  }
  flush(right);
  return visible
 };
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
