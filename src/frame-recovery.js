// Keep the browser's single animation request pending. During a stall a
// timer may run the game loop, but it never requests another animation.
export function createFrameRecovery(doc,watch,enabled=true){
 let timer,lastAnimation,lastFrame,probe,timerFrame=false;
 function pulse(){
  const now=performance.now();
  if(now-lastAnimation<64||now-lastFrame<32||doc.hidden||!doc.hasFocus()||!watch.active())return;
  // Check only after a missed callback. Completion of a submission does
  // not guarantee that the browser has presented the canvas.
  if(!probe){
   const check=probe={state:'pending',waitMs:null};
   const pending=watch.submitted();
   if(pending)pending.then(()=>{
    check.state='done';
    check.waitMs=Math.round((performance.now()-now)*100)/100
   },()=>{check.state='failed'});
   else check.state='canvas'
  }
  // Bound blind simulation and never add work behind a busy GPU.
  if(!enabled||now-lastAnimation>1500||!['done','canvas'].includes(probe.state))return;
  timerFrame=true;
  try{watch.draw(now)}finally{timerFrame=false}
 }
 function sample(began,timing){
  if(doc.hidden)return stop();
  if(timing){
   timing.timerFrame=timerFrame;
   timing.sinceAnimationMs=lastAnimation===undefined?null:Math.round((began-lastAnimation)*100)/100;
   timing.queueState=probe?.state??null;
   timing.queueWaitMs=probe?.waitMs??null
  }
  probe=undefined;
  lastFrame=began;
  if(!timerFrame)lastAnimation=began;
  if(timer===undefined)timer=doc.defaultView.setInterval(pulse,12)
 }
 function stop(){
  if(timer===undefined)return;
  doc.defaultView.clearInterval(timer);
  timer=lastAnimation=lastFrame=probe=undefined
 }
 doc.addEventListener('visibilitychange',stop);
 return {sample,stop,enabled,get timerFrame(){return timerFrame}}
}
