// Do not reroute a desktop when its window is narrow or a laptop has touch.
// iPadOS can present a Mac user agent even with a trackpad connected.
export function mobileDevice(view){
 const {userAgent='',userAgentData,platform,maxTouchPoints=0}=view.navigator;
 return !!userAgentData?.mobile||/Android|iPhone|iPad|iPod|Mobile|Silk\//i.test(userAgent)||
  (platform==='MacIntel'&&maxTouchPoints>1)||
  (view.matchMedia('(pointer: coarse)').matches&&!view.matchMedia('(any-pointer: fine)').matches)
}

// Each contact owns its action until release, even if it crosses another button.
export function touchControls(stage,actions){
 const pad=stage.querySelector('#pad'),stick=pad.querySelector('[data-pad=stick]');
 const map=pad.querySelector('[data-pad=map]'),knob=stick.firstElementChild;
 const doc=stage.ownerDocument,view=doc.defaultView;
 const full=pad.querySelector('[data-pad=fullscreen]');
 const root=doc.documentElement;
 const request=root.requestFullscreen||root.webkitRequestFullscreen;
 const exit=doc.exitFullscreen||doc.webkitExitFullscreen;
 const isFull=()=>!!(doc.fullscreenElement||doc.webkitFullscreenElement);
 full.hidden=!(request&&exit&&(doc.fullscreenEnabled??doc.webkitFullscreenEnabled??true));
 function showFullState(){
  full.setAttribute('aria-pressed',String(isFull()));
  full.setAttribute('aria-label',isFull()?'Exit fullscreen':'Enter fullscreen')
 }
 async function fullscreen(enter=!isFull()){
  if(full.hidden||enter===isFull())return;
  try{
   if(enter)await request.call(root,{navigationUI:'hide'});
   else await exit.call(doc)
  }catch{
   // A denied or unsupported request must leave the match playable.
   if(enabled)actions.hint('FULLSCREEN UNAVAILABLE')
  }
 }
 full.addEventListener('click',()=>fullscreen());
 for(const event of ['fullscreenchange','webkitfullscreenchange'])doc.addEventListener(event,showFullState);
 showFullState();
 const rotate=doc.getElementById('rotate');
 const back=rotate.querySelector('button');
 const portrait=view.matchMedia('(orientation: portrait)');
 let pendingStart;
 const contacts=new Map();
 let enabled=view.matchMedia('(pointer: coarse)').matches||
  (view.navigator.maxTouchPoints>0&&!view.matchMedia('(hover: hover)').matches);
 function moveStick(x,y){
  const limit=stick.clientWidth*.32,distance=Math.hypot(x,y);
  const scale=Math.min(1,limit/Math.max(1,distance));
  knob.style.transform='translate('+x*scale+'px,'+y*scale+'px)';
  const running=distance>=limit*.85;
  stick.classList.toggle('sprint',running);
  // Match the eight directions the shared arena accepts.
  const axis=v=>Math.abs(v)>Math.max(limit*.22,distance*.38)?Math.sign(v):0;
  actions.move(axis(x),axis(y),running)
 }
 const dial=pad.querySelector('[data-pad=turn]');
 function steer(x){
  const offset=x/Math.max(1,dial.clientWidth);
  const dir=Math.abs(offset)<.07?0:Math.sign(offset);
  dial.dataset.dir=dir<0?'left':dir>0?'right':'';
  actions.turn(dir)
 }
 function end(id,cancel=false){
  const c=contacts.get(id);
  if(!c)return;
  contacts.delete(id);
  c.button?.classList.remove('pressed');
  if(c.kind==='hook'&&cancel)actions.cancelHook();
  if(c.kind==='fire')actions.fire(false,cancel);
  if(c.kind==='stick')moveStick(0,0);
  if(c.kind==='turn')steer(0)
 }
 function reset(){
  for(const id of contacts.keys())end(id,true)
 }
 function sync(){
  map.setAttribute('aria-pressed',String(actions.mapVisible()));
  const blocked=enabled&&portrait.matches&&(!actions.browsing()||!!pendingStart);
  back.hidden=!pendingStart;
  actions.showHome(enabled);
  if(blocked!==rotate.open){
   reset();actions.release();
   if(blocked)rotate.showModal();else rotate.close()
  }
  pad.hidden=!enabled||blocked||!actions.playing();
  if(pad.hidden)reset();
  if(pendingStart&&!portrait.matches){
   const start=pendingStart;
   pendingStart=null;
   start()
  }
 }
 function inLandscape(start){
  if(!enabled||!portrait.matches)return start();
  pendingStart=start;
  sync()
 }
 back.onclick=()=>{pendingStart=null;sync()};
 rotate.addEventListener('cancel',e=>{
  e.preventDefault();
  if(pendingStart)back.onclick()
 });
 portrait.addEventListener('change',sync);
 view.addEventListener('resize',()=>{reset();sync()});
 view.addEventListener('pointerdown',e=>{
  if(!enabled&&e.pointerType==='touch'){enabled=true;sync()}
 },true);
 stage.addEventListener('pointerdown',e=>{
  if(pad.hidden||e.button!==0)return;
  const button=e.target.closest('[data-pad]');
  if(button===full||(!button&&e.pointerType==='mouse'))return;
  e.preventDefault();
  const kind=button?.dataset.pad||'look';
  if([...contacts.values()].some(c=>c.kind===kind))return;
  stage.setPointerCapture(e.pointerId);
  contacts.set(e.pointerId,{kind,button,x:e.clientX,y:e.clientY});
  button?.classList.add('pressed');
  if(kind==='stick'||kind==='turn'){
   const box=button.getBoundingClientRect();
   const c=contacts.get(e.pointerId);
   c.x=box.left+box.width/2;c.y=box.top+box.height/2;
   if(kind==='stick')moveStick(e.clientX-c.x,e.clientY-c.y);
   else steer(e.clientX-c.x)
  }else if(kind==='fire')actions.fire(true);
  else if(kind==='map')actions.toggleMap();
  else if(kind==='jump')actions.jump();
  else if(kind==='swap')actions.swap();
  else if(kind==='fang')actions.fang();
  else if(kind==='hook')actions.hook();
  else if(kind==='dash')actions.dash();
  else if(kind==='pause')actions.pause()
 });
 stage.addEventListener('pointermove',e=>{
  const c=contacts.get(e.pointerId);
  if(!c)return;
  const x=e.clientX-c.x,y=e.clientY-c.y;
  if(c.kind==='stick')moveStick(x,y);
  if(c.kind==='turn')steer(x);
  if(c.kind==='look'||c.kind==='fire'){
   actions.look(x,y);
   c.x=e.clientX;c.y=e.clientY
  }
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  stage.addEventListener(type,e=>end(e.pointerId,type!=='pointerup'))
 }
 sync();
 return {sync,reset,fullscreen,inLandscape,get enabled(){return enabled},get blocked(){return rotate.open}}
}
