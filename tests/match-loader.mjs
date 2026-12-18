import test from 'node:test';
import assert from 'node:assert/strict';
import {matchLoader} from '../src/match-loader.js';

function setup(){
 const status={},button={},dialog=Object.assign(new EventTarget(),{
  open:false,
  querySelector:name=>name==='p'?status:button,
  showModal(){this.open=true},
  close(){this.open=false;this.dispatchEvent(new Event('close'))}
 });
 const loads=[],games=[];
 const loader=matchLoader(()=>{
  const load=Promise.withResolvers();
  loads.push(load);
  return load.promise
 },dialog);
 return {dialog,status,button,loads,games,warm:loader.warm,start:()=>loader.start(data=>games.push(data))}
}

test('match assets load once on intent and are reused on replay',async()=>{
 const {dialog,loads,games,warm,start}=setup();
 assert.equal(loads.length,0);
 const wait=warm();
 assert.equal(warm(),wait);
 const game=start();
 assert.equal(dialog.open,true);
 assert.deepEqual(games,[]);
 loads[0].resolve('assets');
 await game;
 assert.equal(dialog.open,false);
 await start();
 assert.deepEqual(games,['assets','assets']);
 assert.equal(loads.length,1)
});

test('returning to the menu cancels pending play without wasting the download',async()=>{
 const {button,loads,games,start}=setup();
 const game=start();
 button.onclick();
 loads[0].resolve('assets');
 await game;
 assert.deepEqual(games,[]);
 await start();
 assert.deepEqual(games,['assets']);
 assert.equal(loads.length,1)
});

test('preparation failure offers a way back and allows a fresh attempt',async()=>{
 const {status,button,loads,games,start}=setup();
 const game=start();
 loads[0].reject(new Error('offline'));
 await game;
 assert.match(status.textContent,/try again/);
 assert.deepEqual(games,[]);
 button.onclick();
 const next=start();
 loads[1].resolve('retry');
 await next;
 assert.deepEqual(games,['retry'])
});
