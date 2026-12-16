import test from 'node:test';
import assert from 'node:assert/strict';
import {touchControls} from '../src/touch.js';

function setup(coarse=true,vertical=false){
 const view=new EventTarget(),stage=new EventTarget(),rotate=new EventTarget();
 const orientation=new EventTarget();
 orientation.matches=vertical;
 view.matchMedia=query=>query.includes('portrait')?orientation:{matches:coarse};
 view.navigator={maxTouchPoints:0};
 stage.ownerDocument={defaultView:view,getElementById:()=>rotate};
 rotate.open=false;
 rotate.showModal=()=>rotate.open=true;
 rotate.close=()=>rotate.open=false;
 const buttons={};
 for(const kind of ['stick','fire','swap','jump','map','pause']){
  const classes=new Set();
  buttons[kind]={
   dataset:{pad:kind},firstElementChild:{style:{}},clientWidth:100,
   getBoundingClientRect:()=>({left:0,top:0,width:100,height:100}),
   setAttribute(key,value){this[key]=value},
   classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),
    toggle:(k,on)=>on?classes.add(k):classes.delete(k)}
  }
 }
 const pad={querySelector:s=>s.includes('stick')?buttons.stick:buttons.map};
 stage.querySelector=()=>pad;
 stage.setPointerCapture=()=>{};
 const state={playing:true,fire:false,map:true,jumps:0,swaps:0};
 const controller=touchControls(stage,{
  playing:()=>state.playing,
  pause(){state.playing=false;controller.sync()},
  move(x,y,run){state.motion=[x,y,run]},
  fire(down){state.fire=down},
  toggleMap(){return state.map=!state.map},
  look(x,y){state.look=[x,y]},
  release(){state.released=true},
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

test('desktop windows stay playable in portrait without overlay buttons',()=>{
 const {pad,controller}=setup(false,true);
 assert(pad.hidden&&!controller.enabled&&!controller.blocked)
});
