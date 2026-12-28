// Reuse rows while playing. Copy and serialize only after a marked window.
export function createFrameTrace(doc,notify,recover){
 // Keep one spare slot for a frame that begins but never completes on pause.
 const capacity=4096,ring=new Array(capacity+1),reports=[],tasks=[];
 const local=doc.querySelector('meta[name="riftburn-local-trace"]')!==null;
 const round=n=>Math.round(n*100)/100;
 let count=0,start,mark,previousTime,number=0,status='',reportMs=0;
 function begin(began){
  start=began;
  const row=ring[count%ring.length]??={};
  row.atMs=began;
  row.hitPauseMs=0;
  row.steps=0;
  row.updates=0;
  row.updateAgeMs=null;
  return row
 }
 function split(){
  const now=performance.now(),duration=now-start;
  start=now;
  return round(duration)
 }
 function message(text){
  status=text;
  notify()
 }
 function bookmark(){
  if(!count||mark!==undefined)return;
  mark=performance.now();
  number++;
  message('Marked #'+number+' · capturing…')
 }
 function sample(time,began,cost,snapshot,silence){
  const row=ring[count%ring.length];
  row.workMs=round(cost);
  row.updatesMs=round(snapshot);
  if(row.updateAgeMs!==null)row.updateAgeMs=round(row.updateAgeMs);
  row.hitPauseMs=round(row.hitPauseMs);
  row.callbackLagMs=round(began-time);
  row.gapMs=count?round(began-ring[(count-1)%ring.length].atMs):null;
  row.intervalMs=count?round(time-previousTime):null;
  row.timerGapMs=count?round(silence):null;
  row.reportMs=round(reportMs);
  reportMs=0;
  previousTime=time;
  count++;
  if(mark!==undefined&&began>=mark+2000)finish()
 }
 function longTask(event){
  if(tasks.length===256)tasks.shift();
  tasks.push({atMs:event.startTime,durationMs:event.duration})
 }
 async function save(report){
  try{
   const response=await fetch('/__riftburn_trace',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(report),credentials:'omit'});
   if(!response.ok)throw Error();
   if(number===report.number)message('Saved locally #'+number)
  }catch{
   if(number===report.number)message('Save failed · L to download')
  }
 }
 function finish(){
  if(mark===undefined)return;
  const began=performance.now(),frames=[];
  for(let i=Math.max(0,count-capacity);i<count;i++){
   const row=ring[i%ring.length];
   if(row.atMs<mark-8000)continue;
   frames.push({...row,atMs:round(row.atMs-mark)})
  }
  const longTasks=tasks.filter(t=>t.atMs+t.durationMs>=mark-8000)
   .map(t=>({atMs:round(t.atMs-mark),durationMs:round(t.durationMs)}));
  const report={version:1,number,recover,markedAt:new Date(performance.timeOrigin+mark).toISOString(),
   release:doc.documentElement.dataset.dplId??null,longTasks,frames};
  mark=undefined;
  if(reports.length===5)reports.shift();
  reports.push(report);
  if(local){
   message('Saving #'+number);
   save(report)
  }else message('Captured #'+number+' · L to download');
  // Copying and starting the local save ran inside the next callback gap.
  reportMs+=performance.now()-began
 }
 function stop(){
  finish();
  count=tasks.length=reportMs=0
 }
 function download(){
  finish();
  if(!reports.length)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(reports)],{type:'application/json'}));
  const link=doc.createElement('a');
  link.href=url;
  link.download='riftburn-fps-'+Date.now()+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 return {begin,split,sample,longTask,bookmark,stop,download,
  get label(){return (recover?'Recovery · ':'')+'B mark drop · '+(status||(local?'local save':'L download'))}}
}
