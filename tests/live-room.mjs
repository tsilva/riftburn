// Run concurrently on two machines with Node 22+. No browser or tab storage.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

async function read(url){
  const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(10000)});
  assert.equal(res.status,200);
  return res.text();
}
const page=await read('https://riftburn.tsilva.eu/');
const bundle=page.match(/<script type="module"[^>]+src="(https:\/\/assets-riftburn\.tsilva\.eu\/[^"]+)"/)?.[1];
assert(bundle,'No production bundle');
const client=await read(bundle);
const endpoint='wss://riftburn-arena.eng-tiago-silva.workers.dev/ws';
assert(client.includes(endpoint),'This release does not point to the arena');
const socket=new WebSocket(endpoint+'?suit=2&join=1');
let id,start,shared=0,frames=0;
const seen=new Set();
const timer=setTimeout(()=>{socket.close();process.exitCode=1;console.error('No shared match')},25000);
socket.addEventListener('message',({data})=>{
  const state=JSON.parse(data);
  if(!id){assert(state.id);id=state.id;socket.send(JSON.stringify({nickname:'RIFTQA'}));return}
  const humans=state.p.filter(p=>p[1]);
  const self=humans.find(p=>p[1]===id);
  assert(self);assert.match(self[7],/^RIFTQA[0-9]*$/);
  if(!start){start=self[3].slice(0,2);console.log('Connected',self[0],self[7])}
  if(frames++%5===0)socket.send(JSON.stringify([+!!(shared&&shared<12),0,0,self[3][3],0,1,0,+(shared>=6)]));
  if(humans.length<2||shared>=60)return;
  if(shared++===0)console.log('Together',humans.map(p=>[p[0],p[7]]));
  if(Math.floor(state.t*10)%10===0&&!seen.has(Math.floor(state.t))){
    seen.add(Math.floor(state.t));
    console.log('Round',state.r,'time',state.t,'state',createHash('sha256').update(data).digest('hex').slice(0,16));
  }
  if(shared===60){
    clearTimeout(timer);
    console.log('Shared frames',shared,'movement',Math.hypot(self[3][0]-start[0],self[3][1]-start[1]).toFixed(2));
    setTimeout(()=>socket.close(1000),500);
  }
});
socket.addEventListener('error',()=>{clearTimeout(timer);process.exitCode=1;console.error('Arena connection failed')});
socket.addEventListener('close',()=>{clearTimeout(timer);if(shared<60)process.exitCode=1});
