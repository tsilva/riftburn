// Reduce scenery detail quickly during combat. Require sustained headroom
// before raising it again to avoid bouncing between two resolutions.
export function renderScale(touch=false){
 const sizes=[1,.8,2/3,.55,.4,.3,.25,.2,.15];
 let level=touch?4:2,count=0,slow=0,fast=0,headroom=0,starting=true,stalls=0,rapid=0;
 let tiltedLevel=level,levelFrames=0,tight=0,wasLevel=false,timely=0;
 return {
  get value(){return sizes[level]},
  // Level views shade whole spans. Don't carry a promotion earned there
  // into the first per-pixel frame unless there was ample time to spare.
  forView(tilted){
   if(tilted&&wasLevel){
    if(level<tiltedLevel){
     level=tiltedLevel;
     count=slow=fast=rapid=timely=stalls=headroom=0;
     starting=false
    }
    wasLevel=false;levelFrames=tight=0
   }
   return sizes[level]
  },
  // The three probes trace scenery at 30%. Use their median to ignore
  // one compilation stall. Reserve half the frame for actors and UI.
  warmup(times){
   const median=[...times].sort((a,b)=>a-b)[1];
   const floor=times.every(ms=>ms>1000/60)?.25:.3;
   while(sizes[level]>floor&&median*(sizes[level]/.3)**2>8)level++
  },
  sample(work,interval,levelView=false){
   // A missed 120 Hz refresh looks like a normal 60 Hz frame. After
   // two fast intervals keep the shorter budget for this sample window.
   if(interval>0&&interval<19){
    timely++;
    if(interval<13)rapid++
   }
   const highRefresh=rapid>=2&&sizes[level]>.2;
   // Leave time for composition, input and 20 Hz server snapshots. A slow
   // background timer alone should neither downgrade nor restore detail.
   const late=interval>19&&work>(touch?6:8.5);
   // Only spend time below 20% if a full window shows sustained pressure.
   const emergency=sizes[level]===.2;
   const budget=emergency?12:highRefresh?7.5:touch?10.5:level>=2?15:12;
   if(levelView){
    wasLevel=true;
    // Reserve room for the more expensive pitch projection. Require a
    // run of level frames so crossing the horizon cannot ratchet down.
    levelFrames++;
    if(work>budget*.55)tight++;
    if(levelFrames===12){
     tiltedLevel=level+(tight>=5&&sizes[level]>.3?1:0);
     levelFrames=tight=0
    }
   }else tiltedLevel=level;
   if(work>budget||late)slow++;
   // Above 40%, reserve another millisecond for a crowd changing poses
   // together. A 40% to 55% promotion nearly doubles the pixel count.
   const target=level<=4?6.5:7.5;
   const spare=highRefresh&&level?target*(sizes[level]/sizes[level-1])**2:
    sizes[level]===.15?7:touch?6:level===4?9:7;
   if(work<spare&&interval>0&&interval<19)fast++;
   count++;
   // Three consecutive frames over two refreshes at 60 Hz already cost
   // 100 ms. Don't wait for the rest of the window to reduce the load.
   stalls=work>1000/30?stalls+1:0;
   const urgent=stalls>=3&&sizes[level]>.2;
   // A short pitch change can be over before five expensive frames arrive.
   // At the larger sizes, react to three in a window at either refresh rate.
   const overloaded=urgent||slow>=(emergency?5:touch||timely>=2&&level<4?3:5);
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
   count=slow=fast=rapid=timely=0
  }
 }
}

// Sample the same texel as nearest-neighbor enlargement of the world.
// All sprite, weapon and badge coordinates stay on the original canvas.
export function depthLookup(buffer,width,height,w,h){
 const xs=Uint32Array.from({length:w},(_,x)=>Math.floor((x+.5)*width/w));
 const ys=Uint32Array.from({length:h},(_,y)=>Math.floor((y+.5)*height/h)*width);
 // A tilted GPU view supplies depth on demand. Queries cover the first
 // and last sampled texels, including both endpoints at fractional scales.
 const get=(x,y)=>{
  const col=xs[x],row=ys[y];
  if(get.prepare&&col!==undefined&&row!==undefined)get.prepare(col,row/width,col,row/width);
  return buffer[row+col]
 };
 get.prepare=null;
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
  get.prepare?.(xs[left],ys[top]/width,xs[right-1],ys[bottom-1]/width);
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
  get.prepare?.(col,ys[top]/width,col,ys[bottom-1]/width);
  while(top<bottom){
   const y=(top+bottom)>>1;
   if(buffer[ys[y]+col]+.002>=d)top=y+1;
   else bottom=y
  }
  return top
 };
 return get
}
