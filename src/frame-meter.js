import {createFrameTrace} from './frame-trace.js';

// Count animation intervals only within uninterrupted visible gameplay.
// The display clock and actual callback entry can diverge during a stall.
export function createFrameMeter(search,doc=document,recovery){
 const params=new URLSearchParams(search),option=params.get('fps');
 if(option===null||option==='0')return;
 const trace=option==='trace'?createFrameTrace(doc,refresh,recovery.enabled):null;
 const detail=option==='detail';
 const panel=doc.createElement('div');
 panel.id='fps';
 panel.hidden=true;
 doc.getElementById('stage').append(panel);
 let active=false,timer,beat,silence,previous,entry,work,windowStart,count;
 let elapsed=0,frames=0,late=0,over=0,peak=0,worst=0,report='';
 const opening=detail?new Uint16Array(30):null;
 let readout;
 function refresh(){
  panel.textContent=trace?readout+'\n'+trace.label:readout
 }
 let longest=0,longTask=0,longTaskObserver;
 if((detail||trace)&&globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
  longTaskObserver=new PerformanceObserver(list=>{
   for(const event of list.getEntries()){
    longTask=Math.max(longTask,event.duration);
    trace?.longTask(event)
   }
  });
 }
 const ms=value=>value.toFixed(1);
 function stop(){
  if(!active)return;
  active=false;
  clearInterval(timer);
  if(trace&&longTaskObserver)for(const event of longTaskObserver.takeRecords())trace.longTask(event);
  longTaskObserver?.disconnect();
  trace?.stop();
  panel.hidden=true
 }
 doc.addEventListener('visibilitychange',stop);
 function pulse(){
  const now=performance.now();
  silence=Math.max(silence,now-beat);
  beat=now
 }
 function sample(time,began,cost,snapshot,gpu){
  if(doc.hidden)return stop();
  trace?.sample(time,began,cost,snapshot,Math.max(silence,began-beat));
  // Keep the on-screen FPS and worst gap tied to actual browser callbacks.
  if(recovery?.timerFrame)return;
  if(!active){
   active=true;
   previous=windowStart=time;
   entry=beat=began;
   work=cost;
   silence=count=0;
   if(detail||trace)timer=setInterval(pulse,12);
   longTaskObserver?.observe({type:'longtask'});
   panel.hidden=false;
   readout='… FPS';refresh()
  }else{
   const interval=time-previous,gap=began-entry;
   if(opening&&elapsed<30000)opening[Math.floor(elapsed/1000)]++;
   elapsed+=interval;
   longest=Math.max(longest,interval);
   frames++;
   count++;
   if(interval>12.5)late++;
   if(gap>worst){
    worst=gap;
    if(detail){
     // Count only work inside this gap. This callback's draw comes later.
     report='Gap at '+ms(elapsed/1000)+'s  ·  prior work '+ms(work)+' ms  ·  updates '+ms(snapshot)+' ms'+
      '\nTimer gap '+ms(Math.max(silence,began-beat))+' ms  ·  callback lag '+ms(began-time)+' ms'
    }
   }
   previous=time;
   entry=beat=began;
   work=cost;
   silence=0
  }
  peak=Math.max(peak,cost+snapshot);
  if(cost+snapshot>1000/120)over++;
  const span=time-windowStart;
  if(span<1000)return;
  const fps=count*1000/span;
  let text=Math.round(fps)+' FPS  ·  max gap '+ms(worst)+' ms';
  if(trace)text+='  ·  '+(gpu?'WebGPU':'Canvas');
  else if(detail){
   text+='\n'+(gpu?'WebGPU':'Canvas')+'  ·  '+frames+' frames / '+ms(elapsed/1000)+'s  ·  '+ms(frames*1000/elapsed)+' FPS'+
    '\nIntervals >12.5 ms  '+late+'  ·  max '+ms(longest)+' ms'+
    '\nWork >8.33 ms  '+over+'  ·  peak '+ms(peak)+' ms\n'+report;
   if(longTaskObserver)text+='\nLongest task ≥50 ms  ·  '+(longTask?ms(longTask)+' ms':'none');
   if(elapsed>=30000)text+='\nOpening '+ms(opening.reduce((n,x)=>n+x,0)/30)+' FPS  ·  '+
    opening.filter(x=>x>60).length+'/30 seconds >60'
  }
  readout=text;refresh();
  count=0;
  windowStart=time
 }
 return {sample,stop,trace}
}
