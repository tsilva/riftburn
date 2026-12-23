import test from 'node:test';
import assert from 'node:assert/strict';
import {touchControls,mobileDevice} from '../src/touch.js';

function setup(coarse=true,vertical=false,fullscreen=true){
 const view=new EventTarget(),stage=new EventTarget(),rotate=new EventTarget();
 const orientation=new EventTarget();
 orientation.matches=vertical;
 view.matchMedia=query=>query.includes('portrait')?orientation:{matches:coarse};
 view.navigator={maxTouchPoints:0};
 const doc=stage.ownerDocument=Object.assign(new EventTarget(),{
  defaultView:view,getElementById:()=>rotate,documentElement:{}
 });
 if(fullscreen){
  doc.documentElement.requestFullscreen=function(){
   if(fullscreen==='deny')return Promise.reject(new Error('Denied'));
   doc.fullscreenElement=this;
   doc.dispatchEvent(new Event('fullscreenchange'))
  };
  doc.exitFullscreen=()=>{
   doc.fullscreenElement=null;
   doc.dispatchEvent(new Event('fullscreenchange'))
  }
 }
 rotate.back={};
 rotate.querySelector=()=>rotate.back;
 rotate.open=false;
 rotate.showModal=()=>rotate.open=true;
 rotate.close=()=>rotate.open=false;
 const buttons={};
 for(const kind of ['hook','fang','dash','stick','turn','fire','swap','jump','map','pause','fullscreen']){
  const classes=new Set();
  buttons[kind]=Object.assign(new EventTarget(),{
   dataset:{pad:kind},firstElementChild:{style:{}},clientWidth:100,
   getBoundingClientRect:()=>({left:0,top:0,width:100,height:100}),
   setAttribute(key,value){this[key]=value},
   classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),
    toggle:(k,on)=>on?classes.add(k):classes.delete(k)}
  })
 }
 const pad={querySelector:s=>buttons[/data-pad=(\w+)/.exec(s)[1]]};
 stage.querySelector=()=>pad;
 stage.setPointerCapture=()=>{};
 const state={playing:true,fire:false,map:true,jumps:0,swaps:0};
 const controller=touchControls(stage,{
  playing:()=>state.playing,
  browsing:()=>state.browsing,
  showHome(touch){state.home=touch&&state.browsing},
  pause(){state.playing=false;controller.sync()},
  turn(dir){state.turn=dir},
  hint(message){state.hint=message},
  move(x,y,run){state.motion=[x,y,run]},
  fire(down,cancel){state.fire=down;state.cancel=cancel},
  toggleMap(){state.map=!state.map;controller.sync()},
  mapVisible:()=>state.map,
  look(x,y){state.look=[x,y]},
  release(){state.released=true},
  hook(){state.hooking=!state.hooking},cancelHook(){state.hooking=false},
  fang(){state.cut=true},dash(){state.dashed=true},
  jump(){state.jumps++},swap(){state.swaps++}
 });
 function pointer(type,id,kind,x=50,y=50){
  stage.closest=()=>buttons[kind];
  stage.dispatchEvent(Object.assign(new Event(type),{
   pointerId:id,pointerType:'touch',button:0,clientX:x,clientY:y
  }))
 }
 function turn(portrait){
  orientation.matches=portrait;
  orientation.dispatchEvent(new Event('change'))
 }
 return {pointer,state,pad,controller,turn,buttons,rotate}
}

test('independent fingers move, sprint, aim, fire and jump without stealing input',()=>{
 const {pointer,state,buttons}=setup();
 pointer('pointerdown',1,'stick');
 assert.deepEqual(state.motion,[0,0,false]);
 pointer('pointermove',1,null,60,40);
 assert.deepEqual(state.motion,[1,-1,false]);
 pointer('pointermove',1,null,50,-40);
 assert.deepEqual(state.motion,[0,-1,true]);
 pointer('pointerdown',2,'fire');
 pointer('pointermove',2,null,71,43);
 pointer('pointerdown',3,'jump');
 pointer('pointerup',3);
 assert.deepEqual(state.look,[21,-7]);
 assert.equal(state.jumps,1);
 pointer('pointercancel',1);
 assert.deepEqual(state.motion,[0,0,false]);
 assert.equal(state.fire,true);
 pointer('lostpointercapture',2);
 assert.equal(state.cancel,true);
 pointer('pointerdown',7,'fire');
 pointer('pointerup',7);
 assert.equal(state.cancel,false);
 assert.equal(state.fire,false);
 pointer('pointerdown',4,null);
 pointer('pointermove',4,null,20,20);
 assert.deepEqual(state.look,[-30,-30]);
 assert.equal(state.fire,false);
 pointer('pointerdown',5,'swap');
 pointer('pointerdown',6,'map');
 assert.equal(state.swaps,1);
 assert.equal(buttons.map['aria-pressed'],'false')
});

test('touch map control follows restored and keyboard-toggled minimap visibility',()=>{
 const {state,controller,buttons,pointer}=setup();
 state.map=false;controller.sync();
 assert.equal(buttons.map['aria-pressed'],'false');
 pointer('pointerdown',1,'map');
 assert.equal(buttons.map['aria-pressed'],'true')
});

test('portrait blocks play, drops held inputs and restores controls only during gameplay',()=>{
 const {pointer,state,pad,controller,turn,rotate}=setup(true,true);
 assert(controller.blocked&&pad.hidden);
 assert.equal(rotate.dispatchEvent(new Event('cancel',{cancelable:true})),false);
 pointer('pointerdown',1,'fire');
 assert.equal(state.fire,false);
 turn(false);
 assert(!controller.blocked&&!pad.hidden);
 pointer('pointerdown',2,'fire');
 pointer('pointerdown',3,'stick',0,50);
 assert(state.fire);
 turn(true);
 assert(!state.fire&&state.released&&pad.hidden);
 assert.deepEqual(state.motion,[0,0,false]);
 turn(false);
 pointer('pointermove',3,null,100,100);
 assert.deepEqual(state.motion,[0,0,false]);
 pointer('pointerdown',4,'pause');
 turn(true);turn(false);
 assert(!state.playing&&pad.hidden)
});

test('portrait menus stay usable and only a pending start continues on rotation',()=>{
 const {controller,state,turn,rotate,pad}=setup();
 state.playing=false;
 state.browsing=true;
 turn(true);
 assert(state.home&&pad.hidden&&!controller.blocked);
 let starts=0;
 const start=()=>{starts++;state.browsing=false;state.playing=true;controller.sync()};
 controller.inLandscape(start);
 assert(controller.blocked&&!rotate.back.hidden);
 rotate.back.onclick();
 assert(!controller.blocked);
 turn(false);
 assert.equal(starts,0);
 turn(true);
 controller.inLandscape(start);
 rotate.dispatchEvent(new Event('cancel',{cancelable:true}));
 assert(!controller.blocked);
 controller.inLandscape(start);
 assert.equal(starts,0);
 turn(false);
 assert.equal(starts,1);
 assert(!state.home&&!pad.hidden&&!controller.blocked);
 turn(true);
 assert(controller.blocked&&rotate.back.hidden);
 turn(false);
 assert.equal(starts,1)
});

test('desktop windows stay playable in portrait without overlay buttons',()=>{
 const {pad,controller}=setup(false,true);
 assert(pad.hidden&&!controller.enabled&&!controller.blocked);
 let started=false;
 controller.inLandscape(()=>started=true);
 assert(started)
});

test('turn in place, reverse while moving, and stop on release or interrupted input',()=>{
 const {pointer,state,turn}=setup();
 pointer('pointerdown',1,'turn',5);
 assert.equal(state.turn,-1);
 assert.equal(state.motion,undefined);
 assert.equal(state.fire,false);
 pointer('pointermove',1,null,50);
 assert.equal(state.turn,0);
 pointer('pointermove',1,null,95);
 pointer('pointerdown',2,'stick',100);
 assert.equal(state.turn,1);
 assert.deepEqual(state.motion,[1,0,true]);
 pointer('pointerup',1);
 assert.equal(state.turn,0);
 assert.deepEqual(state.motion,[1,0,true]);
 pointer('pointerdown',3,'turn',90);
 pointer('pointercancel',3);
 assert.equal(state.turn,0);
 pointer('pointerdown',4,'turn',20);
 turn(true);
 assert.equal(state.turn,0)
});

test('fullscreen entry, idempotent retries, button exit, denial and unsupported devices',async()=>{
 const {controller,buttons}=setup();
 const full=buttons.fullscreen;
 assert(!full.hidden);
 await controller.fullscreen(true);
 await controller.fullscreen(true);
 assert.equal(full['aria-label'],'Exit fullscreen');
 full.dispatchEvent(new Event('click'));
 assert.equal(full['aria-label'],'Enter fullscreen');
 const denied=setup(true,false,'deny');
 await denied.controller.fullscreen(true);
 assert.equal(denied.state.hint,'FULLSCREEN UNAVAILABLE');
 assert(denied.state.playing);
 const unavailable=setup(true,false,false);
 assert(unavailable.buttons.fullscreen.hidden);
 await unavailable.controller.fullscreen(true);
 assert(unavailable.state.playing)
});

test('one tap grapples, a second releases and touch cancellation stops a new cast',()=>{
 const {pointer,state}=setup();
 pointer('pointerdown',1,'hook');
 pointer('pointerdown',2,'fang');
 pointer('pointerdown',3,'dash');
 assert(state.hooking&&state.cut&&state.dashed);
 pointer('pointerup',1);pointer('lostpointercapture',1);
 assert(state.hooking);
 pointer('pointerdown',4,'hook');pointer('pointerup',4);
 assert.equal(state.hooking,false);
 pointer('pointerdown',5,'hook');assert(state.hooking);
 pointer('pointercancel',5);assert.equal(state.hooking,false)
});

test('mobile preview follows device type, independent of orientation or viewport width',()=>{
 const mobile=(navigator,coarse=false,fine=false)=>mobileDevice({
  navigator,matchMedia:query=>({matches:query==='(pointer: coarse)'?coarse:fine})
 });
 assert.equal(mobile({userAgent:'Mozilla/5.0 (Android 16)'}),true);
 assert.equal(mobile({userAgent:'Mozilla/5.0 (iPhone)'}),true);
 assert.equal(mobile({platform:'MacIntel',maxTouchPoints:5},false,true),true);
 assert.equal(mobile({userAgentData:{mobile:true}}),true);
 assert.equal(mobile({},true),true);
 assert.equal(mobile({platform:'MacIntel',maxTouchPoints:0},false,true),false);
 assert.equal(mobile({platform:'Win32',maxTouchPoints:10},true,true),false);
 assert.equal(mobile({}),false)
});
