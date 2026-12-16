// Each contact owns its action until release, even if it crosses another button.
export function touchControls(stage,actions){
 const pad=stage.querySelector('#pad'),stick=pad.querySelector('[data-pad=stick]');
 const map=pad.querySelector('[data-pad=map]'),knob=stick.firstElementChild;
 const view=stage.ownerDocument.defaultView;
 const rotate=stage.ownerDocument.getElementById('rotate');
 const portrait=view.matchMedia('(orientation: portrait)');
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
 function end(id){
  const c=contacts.get(id);
  if(!c)return;
  contacts.delete(id);
  c.button?.classList.remove('pressed');
  if(c.kind==='fire')actions.fire(false);
  if(c.kind==='stick')moveStick(0,0)
 }
 function reset(){
  for(const id of contacts.keys())end(id)
 }
 function sync(){
  const blocked=enabled&&portrait.matches;
  if(blocked!==rotate.open){
   reset();actions.release();
   if(blocked)rotate.showModal();else rotate.close()
  }
  pad.hidden=!enabled||blocked||!actions.playing();
  if(pad.hidden)reset()
 }
 rotate.addEventListener('cancel',e=>e.preventDefault());
 portrait.addEventListener('change',sync);
 view.addEventListener('resize',()=>{reset();sync()});
 view.addEventListener('pointerdown',e=>{
  if(!enabled&&e.pointerType==='touch'){enabled=true;sync()}
 },true);
 stage.addEventListener('pointerdown',e=>{
  if(pad.hidden||e.button!==0)return;
  const button=e.target.closest('[data-pad]');
  if(!button&&e.pointerType==='mouse')return;
  e.preventDefault();
  const kind=button?.dataset.pad||'look';
  if([...contacts.values()].some(c=>c.kind===kind))return;
  stage.setPointerCapture(e.pointerId);
  contacts.set(e.pointerId,{kind,button,x:e.clientX,y:e.clientY});
  button?.classList.add('pressed');
  if(kind==='stick'){
   const box=stick.getBoundingClientRect();
   const c=contacts.get(e.pointerId);
   c.x=box.left+box.width/2;c.y=box.top+box.height/2;
   moveStick(e.clientX-c.x,e.clientY-c.y)
  }else if(kind==='fire')actions.fire(true);
  else if(kind==='map')map.setAttribute('aria-pressed',String(actions.toggleMap()));
  else if(kind==='jump')actions.jump();
  else if(kind==='swap')actions.swap();
  else if(kind==='pause')actions.pause()
 });
 stage.addEventListener('pointermove',e=>{
  const c=contacts.get(e.pointerId);
  if(!c)return;
  const x=e.clientX-c.x,y=e.clientY-c.y;
  if(c.kind==='stick')moveStick(x,y);
  if(c.kind==='look'||c.kind==='fire'){
   actions.look(x,y);
   c.x=e.clientX;c.y=e.clientY
  }
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture']){
  stage.addEventListener(type,e=>end(e.pointerId))
 }
 sync();
 return {sync,reset,get enabled(){return enabled},get blocked(){return rotate.open}}
}
