import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mobileDevice,previewMode,toggleFullscreen} from '../src/device.js';
import {setupInstall} from '../src/install.js';
import {createFrameMeter} from '../src/frame-meter.js';

function frameFixture(search){
 const doc=new EventTarget();
 doc.createElement=()=>({});
 doc.getElementById=()=>({append(panel){doc.panel=panel}});
 return {doc,meter:createFrameMeter(search,doc)}
}

test('frame readout is opt-in and excludes paused and hidden time',()=>{
 for(const query of ['','?room=1','?fps=0']){
  assert.equal(frameFixture(query).doc.panel,undefined)
 }
 const {doc,meter}=frameFixture('?fps');
 assert(doc.panel.hidden);
 for(const start of [0,5000,10000]){
  for(let i=0;i<=120;i++){
   const time=start+i*1000/120;
   meter.sample(time,time+.5,2,0,true)
  }
  assert.equal(doc.panel.textContent,'120 FPS  ·  max gap 8.3 ms');
  if(start===0)meter.stop();
  else{
   doc.hidden=true;
   doc.dispatchEvent(new Event('visibilitychange'));
   meter.sample(start+3000,start+3000,70,0,true);
   doc.hidden=false
  }
  assert(doc.panel.hidden)
 }
});

test('detailed meter separates draw work, snapshot costs and callback delay',t=>{
 const {doc,meter}=frameFixture('?fps=detail');
 t.after(meter.stop);
 meter.sample(0,1,3,0,false);
 meter.sample(10,11,4,0,false);
 meter.sample(20,181,9,2,false);
 for(let i=19;i<=3000;i++)meter.sample(i*10,i*10+1,2,0,false);
 const text=doc.panel.textContent;
 assert.match(text,/max gap 170.0 ms/);
 assert.match(text,/Canvas .* 2984 frames/);
 assert.match(text,/Intervals >12\.5 ms  1/);
 assert.match(text,/Work >8\.33 ms  1 .* peak 11\.0 ms/);
 assert.match(text,/prior work 4\.0 ms .* updates 2\.0 ms/);
 assert.match(text,/callback lag 161.0 ms/);
 assert.match(text,/Opening 99.5 FPS .* 30\/30 seconds >60/)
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

test('switching device mode after startup changes route, resizing alone does not',()=>{
 const view=new EventTarget(),coarse=new EventTarget(),fine=new EventTarget();
 let reloads=0;
 view.location={reload(){reloads++}};
 view.navigator={platform:'MacIntel',maxTouchPoints:0};
 view.matchMedia=query=>query==='(pointer: coarse)'?coarse:fine;
 coarse.matches=false;fine.matches=true;
 assert.equal(previewMode(view),false);
 view.innerWidth=390;view.innerHeight=844;
 view.dispatchEvent(new Event('resize'));
 assert.equal(reloads,0);
 view.navigator.maxTouchPoints=5;
 coarse.matches=true;
 coarse.dispatchEvent(new Event('change'));
 view.dispatchEvent(new Event('resize'));
 assert.equal(reloads,1);
});

test('phone rotation keeps the preview, returning to desktop restarts the page',()=>{
 const view=new EventTarget(),pointer=new EventTarget();
 let reloads=0;
 view.location={reload(){reloads++}};
 view.navigator={userAgentData:{mobile:true}};
 view.matchMedia=()=>pointer;
 assert.equal(previewMode(view),true);
 view.innerWidth=844;view.innerHeight=390;
 view.dispatchEvent(new Event('resize'));
 assert.equal(reloads,0);
 view.navigator.userAgentData.mobile=false;
 view.dispatchEvent(new Event('resize'));
 assert.equal(reloads,1)
});

test('the game has no mobile play menu, rotation dialog or touch pad',()=>{
 const html=readFileSync('index.html','utf8');
 assert.doesNotMatch(html,/mobile-home|id="(?:rotate|pad)"|data-pad=|landscape to play/i);
});

function installFixture({embedded=false,standalone=false}={}){
 const view=new EventTarget(),button=new EventTarget();
 view.top=embedded?{}:view;
 view.matchMedia=query=>({matches:standalone&&query==='(display-mode: standalone)'});
 button.hidden=true;
 setupInstall(view,button);
 function offer(prompt){
  const event=Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{prompt});
  view.dispatchEvent(event);
  return event.defaultPrevented
 }
 return {view,button,offer,click:()=>button.dispatchEvent(new Event('click'))}
}

test('install waits for an actionable offer and consumes it once per user choice',async()=>{
 const {button,offer,click}=installFixture();
 let calls=0;
 assert.equal(offer(undefined),false);
 assert(button.hidden);
 assert(offer(async()=>{calls++;return {outcome:'dismissed'}}));
 assert(!button.hidden);
 assert.equal(calls,0);
 click();click();
 await Promise.resolve();
 assert.equal(calls,1);
 assert(button.hidden);
 assert(offer(async()=>{calls++;throw Error('withdrawn')}));
 click();
 await Promise.resolve();
 assert.equal(calls,2);
 assert(button.hidden)
});

test('browser installation clears pending offers and embedded or installed games ignore them',()=>{
 const {view,button,offer,click}=installFixture();
 let calls=0;
 const prompt=()=>calls++;
 assert(offer(prompt));
 view.dispatchEvent(new Event('appinstalled'));
 assert(button.hidden);
 click();
 assert.equal(calls,0);
 for(const options of [{embedded:true},{standalone:true}]){
  const game=installFixture(options);
  assert.equal(game.offer(prompt),false);
  assert(game.button.hidden)
 }
});

test('keyboard fullscreen supports entry, exit, denied and unavailable requests',async()=>{
 const doc={
  documentElement:{requestFullscreen(){doc.fullscreenElement=this}},
  exitFullscreen(){doc.fullscreenElement=null}
 };
 await toggleFullscreen(doc);
 assert.equal(doc.fullscreenElement,doc.documentElement);
 await toggleFullscreen(doc);
 assert.equal(doc.fullscreenElement,null);
 doc.documentElement.requestFullscreen=async()=>{throw new Error('Denied')};
 await toggleFullscreen(doc);
 await toggleFullscreen({documentElement:{}});
 assert.equal(doc.fullscreenElement,null)
});

test('touching a desktop screen cannot select a menu item or fire',()=>{
 const source=readFileSync('src/game.js','utf8');
 const start=source.indexOf("screenEl.addEventListener('pointerdown'");
 const end=source.indexOf('// The wheel rocks',start);
 const run=new Function('screenEl','tapMenu','mode',`
  const joinDialog={open:false},document={pointerLockElement:screenEl};
  let mouse=false,held=false;
  ${source.slice(start,end)}
  return ()=>mouse&&held
 `);
 const screen=new EventTarget();
 let selections=0;
 const fire=run(screen,()=>selections++,'play');
 run(screen,()=>selections++,'menu');
 const press=pointerType=>screen.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerType,button:0}));
 press('touch');
 assert.equal(selections,0);assert.equal(fire(),false);
 press('mouse');
 assert.equal(selections,1);assert.equal(fire(),true)
});
