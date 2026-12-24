import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mobileDevice,previewMode,toggleFullscreen} from '../src/device.js';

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
