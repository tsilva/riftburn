import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFrameRecovery} from '../src/frame-recovery.js';
import {createFrameMeter} from '../src/frame-meter.js';
import {traceServer} from '../scripts/trace-server.mjs';

function fixture(t,local=false,watch,recover=false){
 const doc=new EventTarget(),panel={};
 let now=0,download;
 t.mock.method(performance,'now',()=>now);
 t.mock.method(URL,'createObjectURL',blob=>{download=blob;return 'blob:test'});
 doc.createElement=tag=>tag==='a'?{click(){}}:panel;
 doc.documentElement={dataset:{dplId:'release'}};
 doc.getElementById=()=>({append(){}});
 doc.querySelector=()=>local?{}:null;
 doc.hasFocus=()=>true;
 let pulse;
 doc.defaultView={setInterval(fn){pulse=fn;return 1},clearInterval(){pulse=undefined}};
 const recovery=createFrameRecovery(doc,watch,recover);
 t.after(recovery.stop);
 const meter=createFrameMeter('?fps=trace',doc,recovery);
 t.after(meter.stop);
 const {trace}=meter;
 function frame(time,cost=2,lag=0,updates=0){
  now=time;
  const row=trace.begin(now);
  now+=cost/2;
  row.actorsMs=trace.split();
  now+=cost/2;
  recovery.sample(time,row);
  meter.sample(time-lag,time,cost,updates,true)
 }
 return {doc,panel,frame,trace,pulse(time){now=time;pulse()},mark(time){now=time;trace.bookmark()},
  async read(){trace.download();return JSON.parse(await download.text())}}
}

test('ordinary play recovers without the FPS panel and stops on pause or visibility change',t=>{
 const doc=new EventTarget(),draws=[];
 doc.hasFocus=()=>true;
 let pulse,now=0;
 t.mock.method(performance,'now',()=>now);
 doc.defaultView={
  setInterval(fn,delay){assert.equal(delay,12);assert.equal(pulse,undefined);pulse=fn;return 1},
  clearInterval(){pulse=undefined}
 };
 const recovery=createFrameRecovery(doc,{
  active:()=>true,submitted:()=>undefined,
  draw(time){draws.push(time);recovery.sample(time)}
 });
 assert.equal(createFrameMeter('',doc,recovery),undefined);
 assert.equal(pulse,undefined);
 recovery.sample(0);
 now=60;pulse();
 now=72;pulse();
 now=84;pulse();
 assert.deepEqual(draws,[72]);
 recovery.sample(86);
 now=96;pulse();
 assert.deepEqual(draws,[72]);
 recovery.stop();assert.equal(pulse,undefined);
 recovery.sample(100);
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
 assert.equal(pulse,undefined);
 recovery.sample(130);
 assert.equal(pulse,undefined)
});

test('mark retains the preceding work and next callback separately across ring wrap',async t=>{
 const {frame,mark,trace,read,panel}=fixture(t);
 for(let i=0;i<5000;i++)frame(i*5);
 frame(25000,60);
 trace.longTask({startTime:25000,duration:61,name:'excluded'});
 mark(25062);mark(25063);
 frame(25090,3,70,7);
 frame(27062);
 assert.match(panel.textContent,/Captured #1/);
 const [report]=await read(),rows=report.frames;
 assert.equal(report.release,'release');
 assert.equal(rows[0].atMs,-7997);
 assert.deepEqual(report.longTasks,[{atMs:-62,durationMs:61}]);
 assert.equal(rows.at(-3).actorsMs,30);
 assert.equal(rows.at(-3).workMs,60);
 assert.equal(rows.at(-2).gapMs,90);
 assert.equal(rows.at(-2).intervalMs,20);
 assert.equal(rows.at(-2).callbackLagMs,70);
 assert.equal(rows.at(-2).updatesMs,7);
 assert.equal(rows.at(-2).workMs,3);
 assert.equal(rows.at(-1).atMs,2000)
});

test('pausing after a long session excludes the uncommitted frame',async t=>{
 const {trace,mark,frame,read}=fixture(t);
 for(let i=0;i<5000;i++)frame(i);
 mark(5000);
 trace.begin(5001);
 trace.stop();
 const [{frames}]=await read();
 assert.equal(frames.length,4096);
 assert.equal(frames[0].atMs,-4096);
 assert.equal(frames.at(-1).atMs,-1)
});

test('hidden gameplay finishes pending marks, resets gaps and retains five independent captures',async t=>{
 const {doc,frame,mark,read}=fixture(t);
 for(let i=1;i<=6;i++){
  frame(i*1000);mark(i*1000+5);
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  doc.hidden=false;
  mark(i*1000+20)
 }
 const reports=await read();
 assert.deepEqual(reports.map(r=>r.number),[2,3,4,5,6]);
 for(const {frames} of reports){
  assert.equal(frames.length,1);
  assert.equal(frames[0].atMs,-5);
  assert.equal(frames[0].gapMs,null)
 }
});

test('diagnostic opt-out probes WebGPU once without running timer draws',async t=>{
 let checks=0;
 const {frame,pulse,mark,read}=fixture(t,false,{
  active:()=>true,submitted(){checks++;return Promise.resolve()},draw:()=>assert.fail('unexpected timer draw')
 });
 frame(0);pulse(60);assert.equal(checks,0);
 pulse(72);await Promise.resolve();pulse(84);
 frame(1040);mark(1050);
 const [report]=await read();
 assert.equal(checks,1);
 assert.equal(report.frames[1].queueState,'done');
 assert.equal(report.frames[1].sinceAnimationMs,1040)
});

test('recovery waits for the queue, limits fallback draws and preserves the actual callback gap',async t=>{
 const draws=[];
 let complete,playing=true;
 const {frame,pulse,mark,read,doc}=fixture(t,false,{
  active:()=>playing,submitted:()=>new Promise(resolve=>{complete=resolve}),
  draw(time){draws.push(time);frame(time)}
 },true);
 frame(0);
 pulse(72);pulse(84);pulse(96);
 complete();await Promise.resolve();
 doc.hidden=true;pulse(108);doc.hidden=false;
 doc.hasFocus=()=>false;pulse(120);doc.hasFocus=()=>true;
 playing=false;pulse(132);playing=true;
 pulse(144);pulse(156);pulse(168);
 assert.deepEqual(draws,[144]);
 frame(1040.5);pulse(1056);
 mark(1464.5);
 pulse(2600);complete();await Promise.resolve();pulse(2612);
 assert.deepEqual(draws,[144]);
 const [report]=await read();
 assert.equal(report.recover,true);
 const [,timer,resumed]=report.frames;
 assert.equal(timer.timerFrame,true);
 assert.equal(timer.queueWaitMs,24);
 assert.equal(resumed.timerFrame,false);
 assert.equal(resumed.sinceAnimationMs,1040.5);
 assert.equal(resumed.gapMs,896.5)
});

test('the recorded one-second interruption resumes ordinary cadence without further timer draws',async t=>{
 const draws=[];
 const {frame,pulse,mark,read}=fixture(t,false,{
  active:()=>true,submitted:()=>Promise.resolve(),
  draw(time){draws.push(time);frame(time,1.5)}
 },true);
 frame(0,1.5);
 for(let now=12;now<1040;now+=12){pulse(now);await Promise.resolve()}
 frame(1040.5,3.3,7.3);
 for(let now=1057;now<1500;now+=17){pulse(now);frame(now)}
 mark(1500);
 const [report]=await read();
 assert(draws.length>15&&draws.length<32);
 assert.equal(report.frames.filter(r=>r.timerFrame).length,draws.length);
 assert.equal(Math.max(...report.frames.map(r=>r.sinceAnimationMs)),1040.5);
 assert(Math.max(...report.frames.map(r=>r.gapMs))<=84)
});

test('loopback trace server accepts local marks only and leaves failed saves downloadable',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'riftburn-traces-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const server=createServer();
 traceServer(dir).configureServer({middlewares:{use(path,handler){
  assert.equal(path,'/__riftburn_trace');
  server.on('request',handler)
 }}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const origin='http://127.0.0.1:'+server.address().port;
 const request=globalThis.fetch;
 let saved;
 t.mock.method(globalThis,'fetch',(path,options)=>{
  assert.equal(path,'/__riftburn_trace');
  return saved=request(origin+path,{...options,headers:{...options.headers,origin}})
 });
 const {frame,mark,read,panel}=fixture(t,true);
 frame(0);mark(1);frame(2001);
 assert.equal((await saved).status,201);
 assert.match(panel.textContent,/Saved locally #1/);
 const [file]=await readdir(dir);
 assert.deepEqual(JSON.parse(await readFile(join(dir,file),'utf8')),(await read())[0]);
 const rejected=await request(origin,{method:'POST',headers:{origin:'https://example.org','content-type':'application/json'},body:'{}'});
 assert.equal(rejected.status,403);
 assert.deepEqual(await readdir(dir),[file]);
 globalThis.fetch.mock.mockImplementation(async()=>({ok:false}));
 mark(2010);frame(4010);
 await Promise.resolve();
 assert.match(panel.textContent,/Save failed/);
 assert.equal((await read()).length,2)
});
