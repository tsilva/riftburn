// Reduce scenery detail quickly during combat. Require sustained headroom
// before raising it again to avoid bouncing between two resolutions.
export function renderScale(touch=false){
 const sizes=[1,.8,2/3,.55,.4,.3,.25,.2,.15];
 let level=touch?4:2,count=0,slow=0,fast=0,headroom=0,starting=true,stalls=0,rapid=0;
 let tiltedLevel=level,levelFrames=0,tight=0,rapidTight=0,wasLevel=false,timely=0,rapidFast=0;
 const refresh=1000/120;
 let previousWork=0,lastWindowRapid=false;
 return {
  get value(){return sizes[level]},
  // Level views shade whole spans. Don't carry a promotion earned there
  // into the first per-pixel frame unless there was ample time to spare.
  forView(tilted){
   if(tilted&&wasLevel){
    if(level<tiltedLevel){
     level=tiltedLevel;
     previousWork=0;
     count=slow=fast=rapidFast=rapid=timely=stalls=headroom=0;
     starting=false
    }
    wasLevel=false;levelFrames=tight=rapidTight=0
   }
   return sizes[level]
  },
  // The three probes trace scenery at 30%. Use their median to ignore
  // one compilation stall. Reserve half the frame for actors and UI.
  warmup(times,highRefresh=false){
   const median=[...times].sort((a,b)=>a-b)[1];
   const budget=highRefresh?4:8;
   const floor=times.every(ms=>ms>(highRefresh?budget:1000/60))?.25:.3;
   while(sizes[level]>floor&&median*(sizes[level]/.3)**2>budget)level++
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
    // At 120 Hz, even two expensive frames can be every server update
    // in the window. Leave room for per-pixel shading during those turns.
    if(work>budget*.55)tight++;
    if(work>7.5*.45)rapidTight++;
    if(levelFrames===12){
     const reserve=highRefresh&&level<4?rapidTight>=2:tight>=5;
     tiltedLevel=level+(reserve&&sizes[level]>.3?1:0);
     levelFrames=tight=rapidTight=0
    }
   }else tiltedLevel=level;
   if(work>budget||late)slow++;
   // Above 40%, reserve another millisecond for a crowd changing poses
   // together. A 40% to 55% promotion nearly doubles the pixel count.
   const target=level<=4?6.5:7.5;
   // Score the whole window against both budgets. The first snapshot
   // often precedes the second interval that identifies a fast display.
   if(interval>0&&interval<19){
    if(work<(sizes[level]===.15?7:touch?6:level===4?9:7))fast++;
    if(level&&work<target*(sizes[level]/sizes[level-1])**2)rapidFast++
   }
   count++;
   // A double-length frame followed by two more missed refreshes is
   // sustained pressure even if the second and third frames cost less.
   // A single long pause followed by normal work must not lower detail.
   if(work<=1000/60)stalls=0;
   else if(stalls||work>1000/30)stalls++;
   // At 120 Hz two consecutive overruns can already put the next draw
   // half a refresh behind. Keep the pair across a sample boundary, but
   // never charge a late browser callback or reuse work from a larger grid.
   // Carry the previous cadence through the first pair unless both
   // intervals already look like a slower display.
   const fastDisplay=highRefresh||(lastWindowRapid&&(count===1||count===2&&rapid>0));
   const burst=fastDisplay&&previousWork>refresh&&work>refresh&&
    previousWork+work>2.5*refresh;
   previousWork=work;
   const urgent=(stalls>=3||burst)&&sizes[level]>.2;
   // A short pitch change can be over before five expensive frames arrive.
   // At the larger sizes, react to three in a window at either refresh rate.
   const overloaded=urgent||slow>=(emergency?5:touch||timely>=2&&level<4?3:5);
   if(count<12&&!urgent&&!(touch&&!emergency&&overloaded))return;
   if(overloaded&&level<sizes.length-1){
    level++;starting=false;headroom=stalls=previousWork=0
   }else{
    // At 120 Hz a pair of costly frames can be every snapshot in the
    // window. Don't double the scenery work on those same snapshots.
    const spare=highRefresh?rapidFast:fast;
    const clear=highRefresh&&level===4?spare>=11&&!slow:spare>=10&&slow<=1;
    headroom=clear?headroom+1:0;
    const recover=starting||(!touch&&level===4)?1:10;
    if(level&&headroom>=recover){
     level--;headroom=stalls=previousWork=0
    }
    starting=starting&&level>0&&clear
   }
   lastWindowRapid=highRefresh;
   count=slow=fast=rapidFast=rapid=timely=0
  }
 }
}

// Sample the same texel as nearest-neighbor enlargement of the world.
// All sprite, weapon and badge coordinates stay on the original canvas.
export function depthLookup(buffer,width,height,w,h){
 const xs=new Uint32Array(w),ys=new Uint32Array(h);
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
 for(let x=w-1;x>=0;x--){
  xs[x]=Math.floor((x+.5)*width/w);
  ends[x]=xs[x]===xs[x+1]?ends[x+1]:x+1
 }
 get.ends=ends;
 // A bridge, a tree or a pitched view can put cover *between* two visible
 // parts of a fighter. Keep every visible run, sampling each depth texel once.
 const rows=new Uint32Array(h);
 for(let y=h-1;y>=0;y--){
  ys[y]=Math.floor((y+.5)*height/h)*width;
  rows[y]=ys[y]===ys[y+1]?rows[y+1]:y+1
 }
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
