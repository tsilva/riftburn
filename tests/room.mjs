import test from 'node:test';
import {createPilotMotion} from '../src/weapon-view.js';
import assert from 'node:assert/strict';
import {allowedName} from '../src/nicknames.js';
import {timingSafeEqual,randomInt} from 'node:crypto';
import {readStats,readHistory,openSession} from '../src/stats-data.js';
import {connectRoom,endpoint,readHighScores,inviteCode} from '../src/room.js';
import {mapCatalog} from '../src/map-picker.js';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import simulate from './simulation.cjs';
import maps from '../src/arenas.json' with {type:'json'};
import roster from '../image-assets/avatars/roster.json' with {type:'json'};
const avatarCount=4+roster.characters.length;

// Node supplies the base classes only. tests/arena-runtime.mjs exercises
// the same built module with real control sessions and WebSocket upgrades.
const hooks=registerHooks({resolve(specifier,context,next){
  if(specifier!=='cloudflare:workers')return next(specifier,context);
  return {shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(`
    export class RpcTarget {}
    export class DurableObject {
      constructor(ctx,env){
        const data=new Map();
        ctx.storage??={};
        ctx.storage.kv??={get:key=>structuredClone(data.get(key)),put:(key,value)=>data.set(key,structuredClone(value))};
        this.ctx=ctx;this.env=env
      }
    }
  `)};
}});
const {default:worker,createMatch,Crucible}=await import('../arena-build/arena.mjs');
hooks.deregister();
const publicSeats=20;
// Workers' timingSafeEqual is exposed under subtle. Use Node's equivalent.
if(!crypto.subtle.timingSafeEqual)crypto.subtle.timingSafeEqual=timingSafeEqual;
const fakePin=()=>Array.from({length:16},()=>randomInt(10)).join('');
function statsHeaders(lobby){
  const pin=fakePin();
  lobby.env={RIFTBURN_STATS_PIN:pin};
  return {Authorization:'Bearer '+lobby.openStats(pin).token}
}

test('only the matchmaker can select an arena',async()=>{
  const seen=[];
  const ROOM={idFromName:name=>name,get:id=>({fetch(url){
    seen.push([id,url]);return new Response(null,{status:503})
  }})};
  for(const query of ['?suit=0','?room=elsewhere&suit=2']){
    const req=new Request('https://arena.example/ws'+query,{headers:{Upgrade:'websocket',Origin:'https://riftburn.tsilva.eu'}});
    assert.equal((await worker.fetch(req,{ROOM})).status,503);
    req.headers.set('Origin','https://other.example');
    assert.equal(worker.fetch(req,{ROOM}).status,403);
  }
  assert.equal(worker.fetch(new Request('https://arena.example/input'),{ROOM}).status,426);
  assert.equal(worker.fetch(new Request('https://arena.example/input',{headers:{Upgrade:'websocket',Origin:'https://other.example'}}),{ROOM}).status,403);
  for(const path of ['/count','/play','/vacant','/reserve','/match','/attach']){
    assert.equal(worker.fetch(new Request('https://arena.example'+path),{ROOM}).status,404);
  }
  assert.deepEqual(seen,[0,2].map(suit=>['matchmaker','https://arena.internal/match?suit='+suit+'&join=0']));
  assert.deepEqual(await worker.fetch(new Request('https://arena.example/health'),{ROOM}).json(),
    {arenas:10,capacity:publicSeats,protocol:1,transport:'split'});
});

test('authorized stats separate private matches and keep AI and spectators out of counts',async t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  const lobby=new Crucible({});
  const ROOM={idFromName:name=>name,get:key=>{assert.equal(key,'matchmaker');return lobby}};
  const headers=statsHeaders(lobby);
  const request=async()=>{
    const res=await worker.fetch(new Request('https://arena.example/stats?room=A',{headers}),{ROOM});
    assert.equal(res.headers.get('cache-control'),'no-store');
    assert.equal(res.headers.get('access-control-allow-origin'),'https://riftburn.tsilva.eu');
    return readStats(maps.length,(url,options)=>{
      assert.equal(url.href,endpoint.replace('wss:','https:').replace('/ws','/stats'));
      assert.equal(options.credentials,'omit');
      return res
    })
  };
  const blank=await request();
  assert.equal(lobby.rooms.size,0);
  for(const entry of [{name:'<html>'},{type:'unknown'},{arena:-1},{map:maps.length},{avatar:avatarCount},{type:'frag',target:'<a>'}]){
    const events=[{name:'ACE',type:'join',at:100,arena:0,map:0,avatar:1,...entry}];
    await assert.rejects(readStats(maps.length,()=>Response.json({...blank,events})),/Invalid stats/);
  }
  assert.deepEqual(blank,{now:100,arenas:Array(10).fill({humans:0}),capacity:20,events:[],frags:0,privateArenas:[]});
  const invite='riftburn-ABCDEFGHJKLMNPQR';
  const guest=lobby.findSeat(invite,false);
  const friends=lobby.rooms.get('A');
  friends.attach(guest.id,receiver(),true,1);
  friends.control(guest.id,'{"nickname":"PRIVATE"}');
  const viewer=lobby.findSeat(invite,true);
  friends.attach(viewer.id,receiver(),false,0);
  const seat=lobby.publicSeat(),room=lobby.rooms.get('0'),client=receiver();
  room.attach(seat.id,client,true,5);
  const privateArenas=[{arena:'A',map:friends.match.status().map,humans:1,code:invite.slice(9)}];
  assert.deepEqual(await request(),{...blank,privateArenas});
  const lastMap={...privateArenas[0],map:maps.length-1};
  const minted=await readStats(maps.length,()=>Response.json({...blank,privateArenas:[lastMap]}));
  assert.deepEqual(minted.privateArenas,[lastMap]);
  room.control(seat.id,'{"nickname":"ACE","impSeats":true}');
  t.mock.timers.tick(50);
  assert(client.state.p.some(p=>p[1].startsWith('pilot:')));
  const stats=await request();
  assert.deepEqual(stats.arenas,[{humans:1,map:0,endsAt:120000,results:false},...blank.arenas.slice(1)]);
  const join={name:'ACE',avatar:5,type:'join',arena:0,map:0,at:100};
  assert.deepEqual(stats.events,[join]);
  const duplicate=lobby.publicSeat();
  room.attach(duplicate.id,receiver(),true,3);
  room.control(duplicate.id,'{"nickname":"ACE"}');
  assert.equal((await request()).events[0].name,'ACE2');
  room.remove(duplicate.id);
  room.remove(seat.id);
  room.remove(seat.id);
  friends.remove(guest.id);
  const final=await request();
  assert.deepEqual(final.arenas,blank.arenas);
  assert.deepEqual(final.privateArenas,[]);
  assert.deepEqual(final.events.map(e=>e.type),['leave','leave','join','join']);
  assert.deepEqual(final.events[0],{...join,type:'leave',at:150});
  assert.equal((await worker.fetch(new Request('https://arena.example/stats',{method:'POST'}),{ROOM})).status,405)
});

test('feed and rolling human frag counts expire independently without persistent writes',async t=>{
  t.mock.timers.enable({apis:['Date'],now:0});
  const lobby=new Crucible({});
  for(let i=0;i<110;i++)lobby.recordEvent({type:'frag',name:'ACE',target:'BOT'});
  t.mock.timers.tick(55000);
  lobby.recordEvent({type:'frag',name:'ACE',target:'RUNE'});
  const recent=await lobby.readStats();
  assert.equal(recent.events.length,100);
  assert.equal(recent.frags,111);
  assert.equal(recent.events[0].target,'RUNE');
  t.mock.timers.tick(5000);
  assert.equal((await lobby.readStats()).frags,1);
  t.mock.timers.tick(240000);
  assert.deepEqual((await lobby.readStats()).events,[recent.events[0]]);
  t.mock.timers.tick(55000);
  assert.equal((await lobby.readStats()).events.length,0);
  assert.equal(lobby.frags.size,0)
});

test('high scores keep the best five distinct names across rooms and restarts',async()=>{
  const data=new Map();
  let writes=0;
  const storage={
    transaction:callback=>callback(storage),get:key=>data.get(key),
    put(key,value){writes++;data.set(key,structuredClone(value))}
  };
  const lobby=new Crucible({storage});
  const row=(name,kills,suit=0)=>({name,kills,suit});
  assert.deepEqual(await lobby.readScores(),[]);
  await lobby.recordScores([row('GOOSE',12),row('RAT',5),row('OWL',7),row('BEAN',9),row('FROG',4)]);
  await lobby.recordScores([row('RAT',12,1),row('PIE',7),row('OWL',7,3),row('DOG',1)]);
  const expected=[row('GOOSE',12),row('RAT',12,1),row('BEAN',9),row('OWL',7),row('PIE',7)];
  await lobby.recordScores([row('RAT',12,3),row('GOOSE',8),row('ELF',7)]);
  assert.equal(writes,2);
  const restored=new Crucible({storage});
  assert.deepEqual(await restored.readScores(),expected);
  const ROOM={idFromName:name=>name,get:name=>{assert.equal(name,'matchmaker');return restored}};
  const load=(url,options)=>{
    assert.equal(options.credentials,'omit');
    assert.equal(url,'https://riftburn-arena.eng-tiago-silva.workers.dev/scores');
    return worker.fetch(new Request(url),{ROOM});
  };
  assert.deepEqual(await readHighScores(load),expected);
  const latest={...row('MOTH',50,3),avatar:35,color:17};
  await lobby.recordScores([latest]);
  assert.deepEqual((await readHighScores(load))[0],latest);
  for(const avatar of [-1,0,4,34,avatarCount,avatarCount+3,'35'])await assert.rejects(
    readHighScores(async()=>Response.json([{...latest,avatar}])),/Invalid scores/);
  for(const path of ['/recordScores','/scores']){
    assert.equal(worker.fetch(new Request('https://arena.example'+path,{method:'POST'}),{ROOM}).status,404);
  }
  for(const invalid of [null,[row('X',0)],[row('<script>',20)],[row('OWL',1,9)],Array(6).fill(row('F',7))])
    await assert.rejects(readHighScores(async()=>Response.json(invalid)),/Invalid scores/);
  await assert.rejects(readHighScores(async()=>new Response(null,{status:503})),/unavailable/);
});

test('public pilots use the lowest displayed overall score and refresh it without per-frame reads',async t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  const row=(name,kills)=>({name,kills,suit:0});
  const data=new Map([['highScores',[row('ACE',36),row('FOX',23),row('BOT',2)]],
    ['highScores/mixed',[row('RAT',5)]]]);
  let reads=0;
  const storage={
    transaction:callback=>callback(storage),
    get(key){if(key==='highScores')reads++;return data.get(key)},
    put(key,value){data.set(key,value)}
  };
  const tasks=[];
  storage.kv={get:key=>storage.get(key),put:(key,value)=>data.set(key,value)};
  const host=new Crucible({storage,waitUntil:p=>tasks.push(p)});
  const first=host.publicSeat(),room=host.room('0');
  assert.equal(host.floor,23);
  const client=receiver();
  room.attach(first.id,client,false,0);
  for(let i=0;i<5;i++)room.frame();
  const second=host.publicSeat();
  assert.equal(reads,1);
  assert(!('scoreFloor' in client.state));
  room.publishScores([row('OWL',32),row('ANT',30),row('PIE',26),row('CAT',24)],'mixed');
  await Promise.all(tasks);
  assert.equal(host.floor,24);
  const third=host.publicSeat();
  assert.equal(host.floor,24);assert.equal(reads,2);
  for(const seat of [first,second,third])room.remove(seat.id);
  data.clear();
  const cold=new Crucible({storage});
  const empty=cold.publicSeat();
  assert.equal(cold.floor,0);
  cold.room('0').remove(empty.id)
});

test('one object handles both upgrades and scores without forwarding arbitrary fields',async()=>{
  const calls=[];
  const ROOM={idFromName:name=>name,get(name){
    assert.equal(name,'matchmaker');
    return {
      fetch(url,{headers}){calls.push([url,headers]);return new Response(null,{status:503})},
      readScores(){calls.push('scores');return []}
    }
  }};
  const protocol='riftburn-ABCDEFGHJKLMNPQR';
  const headers={Upgrade:'websocket','Sec-WebSocket-Protocol':protocol};
  const upgrade=path=>worker.fetch(new Request('https://arena.example/'+path,{headers}),{ROOM});
  await upgrade('ws?room=4&join=1&id=wrong');
  await upgrade('friends?action=join&room=F&id=wrong');
  assert.equal((await upgrade('friends?action=invalid')).status,400);
  await worker.fetch(new Request('https://arena.example/scores'),{ROOM});
  assert.deepEqual(calls,[
    ['https://arena.internal/match?suit=0&join=1',{Upgrade:'websocket'}],
    ['https://arena.internal/friends?suit=0&join=1&action=join&watch=0',headers],
    'scores'
  ])
});

test('creation has a rolling IP budget at the edge and across isolates on the matchmaker',async t=>{
  t.mock.timers.enable({apis:['Date'],now:100});
  const forwarded=[],ip='192.0.2.1',protocol='riftburn-ABCDEFGHJKLMNPQR';
  const ROOM={idFromName:name=>name,get:()=>({fetch(url,{headers}){
    forwarded.push(headers);
    return {status:101}
  }})};
  // Node's Response does not implement WebSocket upgrades.
  globalThis.WebSocketPair=class{client={};server={accept(){},send:data=>this.client.sent=JSON.parse(data),close(){}}};
  t.after(()=>delete globalThis.WebSocketPair);
  t.mock.method(globalThis,'Response',class{
    constructor(_,init){return init}
  });
  const request=(query,source=ip,code=protocol)=>worker.fetch(new Request('https://arena.example/friends?'+query,
    {headers:{Upgrade:'websocket','Sec-WebSocket-Protocol':code,'CF-Connecting-IP':source,'X-Creator-IP':'forged'}}),{ROOM});
  const create=()=>request('action=create');
  await create();
  t.mock.timers.setTime(10100);
  await request('',ip,'riftburn-ABCDEFGH');
  await create();
  assert.equal((await create()).webSocket.sent.reason,'RATE LIMITED');
  assert.equal((await request('',ip,'riftburn-ABCDEFGH')).webSocket.sent.reason,'RATE LIMITED');
  assert.equal(forwarded.length,3);
  assert(forwarded.every(h=>h['X-Creator-IP']===ip));
  await request('action=join');
  await request('watch=1',ip,'riftburn-ABCDEFGH');
  assert.equal(forwarded.length,5);
  assert(forwarded.slice(3).every(h=>!('X-Creator-IP' in h)));
  await request('action=create','192.0.2.2');
  assert.equal(forwarded.length,6);
  t.mock.timers.setTime(60100);
  await create();
  assert.equal(forwarded.length,7);
  assert.equal((await create()).webSocket.sent.reason,'RATE LIMITED');

  const host=new Crucible({});
  let reservations=0;
  host.findSeat=()=>{reservations++;return {reason:'ROOMS BUSY'}};
  const direct=()=>host.fetch(new Request('https://arena.internal/friends?action=create',{headers:forwarded[0]}));
  for(let i=0;i<3;i++)assert.equal(direct().webSocket.sent.reason,'ROOMS BUSY');
  assert.equal(direct().webSocket.sent.reason,'RATE LIMITED');
  assert.equal(reservations,3)
});

test('public reservations fill each room once and reuse vacancies without probing other objects',t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  const host=new Crucible({});
  const seats=Array.from({length:200},()=>host.publicSeat());
  assert.equal(new Set(seats.map(s=>s.id)).size,200);
  assert.deepEqual(seats.map(s=>s.room),seats.map((_,i)=>Math.floor(i/publicSeats)));
  assert.equal(host.publicSeat(),null);
  assert.equal(host.rooms.size,10);
  const remove=i=>host.rooms.get(String(seats[i].room)).remove(seats[i].id);
  remove(0);remove(1);remove(180);
  assert.equal(host.publicSeat().room,9);
  remove(180); // Late closes cannot evict a replacement.
  assert.equal(host.publicSeat().room,0);
  remove(20);
  assert.equal(host.publicSeat().room,0);
  assert.equal(host.publicSeat().room,1);
  assert.equal(host.publicSeat(),null);
  t.mock.timers.tick(5100);
  assert.equal(host.rooms.size,0);
  assert.equal(host.publicSeat().room,0)
});

test('every split of twenty seats fits on one object with no private storage or routing calls',t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  for(let n=0;n<=20;n++){
    const host=new Crucible({});
    const clients=Array.from({length:20},(_,i)=>i<n?host.publicSeat():host.findSeat('party'+i,false,'create'));
    assert.equal(host.rooms.size,20-n+Number(n>0));
    assert.equal(new Set(clients.map(s=>s.id)).size,20);
    assert.equal(host.rooms.get('0')?.clients.size??0,n);
    for(const seat of clients)host.rooms.get(String(seat.room)).remove(seat.id);
    assert.equal(host.rooms.size,0)
  }
});

test('full arenas show a retry status until a seat becomes available',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let socket;
  class Socket{
    constructor(){socket=this}
    close(){this.onclose?.()}
    message(state){this.onmessage({data:JSON.stringify(state)})}
  }
  const link=connectRoom({suit:()=>0,receive:()=>true},{Socket,jitter:()=>.5});
  for(const ms of [12500,22500,42500,42500,42500]){
    const last=socket;
    socket.message({full:true});
    assert.equal(link.status,'ALL ARENAS FULL');
    t.mock.timers.tick(ms-1);
    assert.equal(last,socket);
    t.mock.timers.tick(1);
    assert.notEqual(last,socket);
  }
  socket.message({id:'player'});socket.message({p:[]});
  assert(link.ready);assert.equal(link.status,'');
  link.leave();
});

test('repeated handshake failures signal unavailability once and stop automatic attempts',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let attempts=0,fallback=0,ws;
  class Socket{
    constructor(){attempts++;ws=this}
    close(){this.onclose?.()}
  }
  const link=connectRoom({suit:()=>0},{Socket,onUnavailable:()=>fallback++});
  assert.equal(link.attemptLimit,4);
  assert.equal(link.attempt,1);
  for(const delay of [750,1500,3000]){
    ws.onerror();t.mock.timers.tick(delay);
    assert.equal(link.attempt,attempts);
    assert.equal(fallback,0);
  }
  ws.onerror();ws.onclose();t.mock.timers.tick(60000);
  assert.equal(attempts,4);assert.equal(fallback,1);assert(!link.ready);
  assert.equal(link.status,'ARENA UNAVAILABLE');
  link.leave();
});

function receiver(){
  return {
    send(data){this.state=JSON.parse(data)},
    close(code){this.code=code}
  };
}
async function reserve(room){
  return room.reservePublic(0);
}

test('public reservations and private player and spectator limits are independent',async t=>{
  t.mock.timers.enable({apis:['setInterval']});
  const arena=new Crucible({}).room('0');
  for(let i=0;i<publicSeats;i++)assert((await reserve(arena)).id);
  assert.equal(arena.reservePublic(0),null);

  const friends=new Crucible({}).room('A');
  const host=friends.reservePrivate(false);
  assert(friends.attach(host.id,receiver(),false,0));
  for(let i=0;i<8;i++)assert(friends.reservePrivate(true).id);
  assert.equal(friends.reservePrivate(true).reason,'ROOM FULL');
  for(let i=1;i<32;i++)assert(friends.reservePrivate(false).id);
  assert.equal(friends.reservePrivate(false).reason,'ROOM FULL');
  assert.equal(friends.clients.size,40);
});

test('only the private input key controls the seat and only the primary socket owns it',async t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:5000});
  const room=new Crucible({}).room('0');
  const a=receiver(),b=receiver();
  const first=await reserve(room),second=await reserve(room);
  const keyA=room.attach(first.id,a,false,1),keyB=room.attach(second.id,b,true,1);
  assert.notEqual(keyA,keyB);
  assert.equal(room.attachInput(first.id),null);
  assert.equal(room.attachInput(keyB),null);
  assert.equal(room.attach(first.id,b,false,1),null);
  assert.equal(room.attach('invalid',b,false,1),null);
  room.frame();
  assert.equal(b.state,undefined);
  room.control(second.id,'{"nickname":"BASIL"}');
  room.last-=50;room.frame();
  assert.deepEqual(a.state,b.state);
  assert(!JSON.stringify(a.state).includes(keyA));
  assert(!JSON.stringify(a.state).includes(keyB));
  const two=room.attachInput(keyB);
  const player=s=>s.p.find(x=>x[1]===second.id);
  const start=player(a.state);
  assert.equal(start[7],'BASIL');
  assert(two.input('[1,0,0,1.57,0,1,1,0,1]'));
  assert(room.control(second.id,'[1,0,0,1.57,0,1,1,0,3]'));
  // An earlier RPC finishing late must not reverse the direct input.
  assert(two.input('[-1,0,0,0,0,1,0,0,2]'));
  assert.equal(two.input('{'),false);
  assert.equal(room.clients.size,2);
  for(let i=0;i<8;i++){room.last-=50;room.frame();await Promise.resolve()}
  assert.deepEqual(a.state,b.state);
  assert(player(a.state)[3][1]>start[3][1]);
  assert(player(a.state)[4][1]<48);
  assert.equal(player(a.state)[3][3],1.57);
  assert.equal(a.state.ack[a.state.p.indexOf(player(a.state))],3);
  assert(two.input('[0,0,0,0,0,4,1,0,640,310,4]'));
  assert.equal(room.clients.get(second.id).sequence,4);
  const prev=b.state;
  room.remove(first.id);room.remove(first.id);
  assert.equal(a.code,1000);
  room.last-=50;room.frame();
  assert.equal(player(b.state)[6],start[6]);
  assert.deepEqual(b.state.p.filter(p=>p[1]&&!p[1].startsWith('pilot:')).map(p=>p[1]),[second.id]);
  assert(b.state.t>prev.t);
  room.remove(second.id);assert.equal(room.match,null);assert.equal(b.code,1000);
  assert.equal(room.attachInput(keyB),null);
  two.input('[1,0,0,1,0,1,0,0]');
  assert.equal(room.clients.size,0);
});

test('unclaimed, malformed and idle sessions expire without leaving a simulation running',async t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  const room=new Crucible({}).room('0');
  const a=receiver(),b=receiver(),c=receiver();
  const abandoned=await reserve(room);
  room.attach((await reserve(room)).id,a,true,0);
  const bad=await reserve(room);
  room.attach(bad.id,b,false,0);room.control(bad.id,'{');
  assert.equal(b.code,4002);
  assert.equal(room.clients.has(bad.id),false);
  t.mock.timers.setTime(5101);room.frame();
  assert.equal(room.attach(abandoned.id,c,false,0),null);
  assert.equal(a.code,4000);
  assert.equal(room.match,null);
  room.attach((await reserve(room)).id,c,false,0);
  t.mock.timers.setTime(28000);room.frame();
  assert.equal(c.code,4000);
  assert.equal(room.match,null);
});

test('a congested primary socket never holds up the room',async t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  const room=new Crucible({}).room('0');
  const slow=receiver(),fast=receiver();
  slow.bufferedAmount=300000;
  room.attach((await reserve(room)).id,slow,false,0);
  room.attach((await reserve(room)).id,fast,false,1);
  for(let i=1;i<=12;i++){
    t.mock.timers.setTime(100+50*i);room.frame();await Promise.resolve();
  }
  assert.equal(slow.state,undefined);
  const time=fast.state.t;
  t.mock.timers.setTime(5300);room.frame();
  assert.equal(slow.code,4000);
  assert(fast.state.t>time);
  assert.equal(room.clients.size,1);
});

test('only accepted live snapshots charge the next animation frame, once',t=>{
  let socket,now=0;
  t.mock.method(performance,'now',()=>now);
  class Socket {
    constructor(){socket=this}
    message(state){this.onmessage({data:JSON.stringify(state)})}
    close(){}
  }
  const link=connectRoom({suit:()=>0,receive(_,state){now+=state.cost;return state.valid}},{Socket});
  t.after(()=>link.leave());
  socket.message({id:'player'});
  socket.message({valid:true,cost:100});
  assert.equal(link.takeSnapshotWork(),0);
  socket.message({valid:true,cost:3});
  now+=40;
  socket.message({valid:false,cost:7});
  socket.message({valid:true,cost:2});
  const timing={atMs:now+8};
  assert.equal(link.takeSnapshotWork(timing),5);
  assert.equal(timing.updates,2);
  assert.equal(timing.updateAgeMs,10);
  assert.equal(link.takeSnapshotWork(timing),0);
  assert.equal(timing.updates,0)
});

test('a silent input session falls back in place, retries and closes with its primary',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const sockets=[];
  class Socket {
    constructor(url){this.url=url;sockets.push(this)}
    readyState=1;bufferedAmount=0;sent=[];
    send(data){this.sent.push(data)}
    close(){this.readyState=3;this.onclose?.()}
    message(state){this.onmessage({data:JSON.stringify(state)})}
  }
  const api={suit:()=>1,hidden:()=>false,controls:()=>[1,0,0,0,0,1,1,0],receive:()=>true};
  const link=connectRoom(api,{Socket});
  const primary=sockets[0];
  primary.message({id:'player',input:'private-key'});
  const frame=n=>primary.message({p:[[0,'player']],ack:[n]});
  frame(0);
  const aux=sockets[1];
  assert.equal(aux.url,endpoint.replace('/ws','/input'));
  aux.onopen();assert.deepEqual(aux.sent,['private-key']);
  link.update(0);assert.equal(JSON.parse(primary.sent[0])[8],1);
  frame(1);aux.onmessage({data:'ready'});
  link.update(500);assert.equal(JSON.parse(aux.sent[1])[8],2);
  t.mock.timers.tick(750);
  assert.equal(primary.sent[1],aux.sent[1]);
  assert.equal(aux.readyState,3);assert(link.ready);
  frame(2);link.update(1000);
  assert.equal(JSON.parse(primary.sent[2])[8],3);
  t.mock.timers.tick(1000);
  const next=sockets[2];next.onopen();next.onmessage({data:'ready'});
  frame(3);link.update(1500);
  assert.equal(JSON.parse(next.sent[1])[8],4);
  frame(4);next.close();
  assert.equal(primary.sent.length,3);
  link.leave();t.mock.timers.tick(60000);
  assert.equal(sockets.length,3);
  assert(sockets.every(s=>s.readyState===3));
});

test('client waits for server membership, sends changed controls and reconnects',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let ws,accepted=false;
  class Socket {
    constructor(url){assert.equal(url,endpoint+'?suit=2');ws=this}
    readyState=1;bufferedAmount=0;sent=[];
    send(data){this.sent.push(data)}
    close(){this.onclose?.()}
    message(data){this.onmessage({data:JSON.stringify(data)})}
  }
  const link=connectRoom({suit:()=>2,hidden:()=>false,controls:()=>[1,0,0,0,0,1,0,0],
    receive:(id,s)=>id==='a'&&accepted},{Socket});
  const first=ws;
  const state={p:[[0,'a'],[1,'b'],[2,'']]};
  ws.message({id:'a'});ws.message(state);assert(!link.ready);
  accepted=true;ws.message(state);assert(link.ready);assert.equal(link.status,'');
  link.update(0);link.update(60);assert.equal(ws.sent.length,1);
  t.mock.timers.tick(5001);assert(!link.ready);assert.equal(link.status,'RECONNECTING');
  t.mock.timers.tick(800);assert.notEqual(first,ws);
  first.message(state);assert(!link.ready);assert.equal(link.attempt,2);
  ws.message({id:'a'});ws.message(state);assert(link.ready);assert.equal(link.attempt,1);
  link.leave();const last=ws;t.mock.timers.tick(20000);assert.equal(last,ws);
});

function controlsLink(controls,extra={}){
  const sent=[];
  let socket;
  class Socket{
    constructor(){socket=this}
    readyState=1;bufferedAmount=0;
    send(data){sent.push(JSON.parse(data))}
    close(){}
    message(state){this.onmessage({data:JSON.stringify(state)})}
  }
  const link=connectRoom({suit:()=>0,hidden:()=>false,receive:()=>true,controls,...extra},{Socket});
  socket.message({id:'player'});socket.message({p:[]});
  return {link,sent};
}

test('remote humans and AI share smooth motion at 60 and 120 Hz without moving hit targets',()=>{
  const motion=createPilotMotion();
  const local={slot:0,peer:'player'},monster={slot:1,peer:''};
  for(const fps of [60,120]){
    let pilots;
    for(let i=0;i<=fps;i++){
      const time=i/fps;
      if(i%(fps/20)===0){
        pilots=['human','pilot:1'].map((peer,k)=>Object.freeze({
          slot:k+2,peer,x:5*time,y:10-time,z:2*time,angle:Math.atan2(Math.sin(3+time),Math.cos(3+time)),
          anim:10*time,vx:5,vy:-1,air:false
        }));
        motion.receive([local,monster,...pilots],local,time,i===0,time)
      }
      motion.frame(time);
      assert.equal(motion.pose(local),local);
      assert.equal(motion.pose(monster),monster);
      const shown=Math.max(0,time-.06);
      for(const player of pilots){
        const pose=motion.pose(player);
        assert.ok(Math.abs(pose.x-5*shown)<1e-8);
        assert.ok(Math.abs(pose.y-(10-shown))<1e-8);
        assert.ok(Math.abs(pose.z-2*shown)<1e-8);
        assert.ok(Math.abs(Math.cos(pose.angle-3-shown)-1)<1e-8);
        assert.ok(Math.abs(pose.anim-10*shown)<1e-8)
      }
    }
  }
});

test('a charging monster plays the intervening half steps without delaying its aim or position',()=>{
  const motion=createPilotMotion();
  const start={slot:1,peer:'',id:2,x:0,y:0,z:0,angle:0,anim:0};
  const end={...start,x:.5,angle:1,anim:1.5};
  motion.receive([start],null,0,true,0);
  motion.receive([end],null,.05,false,.05);
  for(const [time,step] of [[.06,0],[.08,1],[.1,2],[.12,3]]){
    motion.frame(time);
    assert.equal(Math.floor(motion.phase(end)*2),step);
    assert.equal(motion.pose(end),end);
    assert.equal(end.anim,1.5)
  }
  const next={...end,id:3,anim:0};
  motion.receive([next],null,.1,false,.1);
  motion.frame(.12);
  assert.equal(motion.phase(next),0)
});

test('remote poses hold on stalls and snap across lives, portals and seat changes',()=>{
  const motion=createPilotMotion();
  function update(time,x,changes={},reset=false,now=time){
    const p={slot:1,peer:'pilot:1',deaths:0,x,y:5,z:0,angle:0,anim:x,vx:5,vy:0,...changes};
    motion.receive([p],null,time,reset,now);
    motion.frame(now);
    return p
  }
  update(0,0);
  const p=update(.05,.25);
  motion.frame(.09);
  assert.ok(Math.abs(motion.pose(p).x-.15)<1e-8);
  const late=update(.1,.5,{},false,.106);
  assert.ok(motion.pose(late).x>.15&&motion.pose(late).x<.25);
  motion.frame(.4);
  assert.equal(motion.pose(late).x,.5);
  assert.equal(motion.pose(late).anim,.5);
  const snap=(time,x,...args)=>assert.equal(motion.pose(update(time,x,...args)).x,x);
  snap(.45,.75);
  snap(.5,25);
  snap(.55,24,{deaths:1});
  const dead=update(.6,23,{deaths:1,dead:1});
  assert.equal(motion.pose(dead),dead);
  snap(.65,22,{deaths:1});
  snap(.7,21,{peer:'human',deaths:1});
  snap(.75,20,{peer:'human',deaths:1},true)
});

test('all action edges and held-fire aim use the current 50 ms sample',t=>{
  const state=[0,0,0,0,0,1,0,0];
  const {link,sent}=controlsLink(()=>state.slice());
  t.after(()=>link.leave());
  link.update(0);
  let time=0;
  for(const [index,value] of [[0,1],[1,-1],[2,1],[7,1],[5,4],[6,1],[4,.01],[3,.01],[6,0],[1,0],[0,0],[2,0]]){
    state[index]=value;
    const before=sent.length;
    link.update(time+49);assert.equal(sent.length,before);
    link.update(time+=50);assert.equal(sent.length,before+1);
    assert.deepEqual(sent.at(-1),state);
  }
  state.push(640,310);link.update(time+=50);
  state[8]=800;link.update(time+=50);
  assert.deepEqual(sent.at(-1),state);
});

test('rail edges bypass the normal sample interval but respect socket spacing',t=>{
  const state=[0,0,0,0,0,3,0,0];
  let samples=0;
  const {link,sent}=controlsLink(()=>{samples++;return state.slice()},
    {railEdge:previous=>previous[6]!==state[6]});
  t.after(()=>link.leave());
  link.update(0);
  state[6]=1;
  link.update(8);link.update(17);
  assert.equal(samples,1);
  link.update(25);
  state[3]=.23;state[4]=.1;
  link.update(46);
  assert.equal(samples,2,'held aim keeps its normal cadence');
  state[6]=0;
  link.update(47);
  assert.deepEqual(sent.map(row=>row[6]),[0,1,0]);
  assert.deepEqual(sent.at(-1),state)
});

test('small turns coalesce across the yaw wrap, flicks and shots use exact aim',t=>{
  const state=[1,0,0,3.14,0,1,0,0];
  const {link,sent}=controlsLink(()=>state.slice());
  t.after(()=>link.leave());
  link.update(0);
  state[3]=-3.14;link.update(50);
  state[4]=.03;link.update(100);assert.equal(sent.length,1);
  link.update(150);assert.deepEqual(sent.at(-1),state);
  state[3]=-1;link.update(200);assert.deepEqual(sent.at(-1),state);
  state[3]=-.999;state[4]=.041;state[6]=1;
  link.update(250);assert.deepEqual(sent.at(-1),state);
});

test('held commands stay fresh, spawn resends unchanged controls and hidden tabs stop movement',t=>{
  let paused=false,hidden=false;
  const {link,sent}=controlsLink(()=>[1,0,1,0,0,1,1,0],{suspended:()=>paused,hidden:()=>hidden});
  t.after(()=>link.leave());
  for(let i=0;i<=1000;i+=50)link.update(i);
  assert.equal(sent.length,3);
  paused=true;
  link.update(1050);
  paused=false;link.update(1100);assert.equal(sent.length,4);
  hidden=true;link.update(1150);assert.deepEqual(sent.at(-1),[0,0,0,0,0,1,0,0]);
  link.update(11100);assert.equal(sent.length,5);
  link.update(11150);assert.equal(sent.length,6);
});

test('menu changes reach the arena during death and on tab hide without replaying controls',t=>{
  let paused=false,dead=false,hidden=false;
  const {link,sent}=controlsLink(()=>[1,0,3,0,0,3,1,0],{
    paused:()=>paused,suspended:()=>dead,hidden:()=>hidden
  });
  t.after(()=>link.leave());
  link.update(0);
  paused=hidden=true;link.update(10);
  assert.deepEqual(sent.at(-1),[0,0,4,0,0,3,0,0]);
  hidden=false;dead=true;link.update(3000);assert.equal(sent.length,2);
  link.update(10010);assert.deepEqual(sent[2],sent[1]);
  paused=false;link.update(10060);
  assert.deepEqual(sent[3],[0,0,0,0,0,3,0,0]);
  paused=true;link.update(10110);assert.deepEqual(sent[4],sent[1]);
  paused=false;link.update(10160);assert.deepEqual(sent[5],sent[3]);
  dead=false;link.update(10210);assert.deepEqual(sent[6],sent[0]);
});

test('four rounds at 60 fps stay below seven mixed messages/s with full combat input',t=>{
  let time=0,yaw=0;
  const {link,sent}=controlsLink(()=>{
    if(time%125>=120)return [0,0,0,yaw,0,1,0,0];
    if(time%2<1)yaw=Math.sin(time);
    return [+(time%4<3),+(time%3<.5),0,yaw,0,1,+(time%2.6<.6),Math.floor(time/12)];
  });
  t.after(()=>link.leave());
  for(let frame=0;frame<500*60;frame++){
    const ms=Math.round(1000*frame/60);
    time=ms/1000;link.update(ms);
    if(frame%3===0&&time%125<120){
      const last=sent.at(-1);
      assert.equal(last[6],+(time%2.6<.6));
      if(last[6])assert.equal(last[3],yaw);
      if(last[0]||last[1])assert(Math.abs(last[3]-yaw)<.085);
    }
  }
  assert(sent.length/500<7);
});

test('all 32 human slots have unique identities',()=>{
  const match=createMatch();
  match.roster(Array.from({length:32},(_,i)=>['id'+i,{suit:0}]));
  const {p}=match.step(.05);
  assert.equal(p.length,32);
  for(const k of [0,1,6])assert.equal(new Set(p.map(row=>row[k])).size,32);
});

test('names are sent once per connection, never in the address',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let ws;
  class Socket {
    constructor(url){assert.equal(url,endpoint+'?suit=0&join=1');ws=this}
    sent=[];
    send(data){this.sent.push(JSON.parse(data))}
    close(){}
  }
  const link=connectRoom({suit:()=>0},{Socket,nickname:'FROST9',color:0});
  for(let i=0;i<2;i++){
    assert.deepEqual(ws.sent,[]);
    ws.onmessage({data:JSON.stringify({id:'player'+i})});
    assert.deepEqual(ws.sent,[{nickname:'FROST9',color:0,impSeats:true}]);
    ws.onclose();t.mock.timers.tick(2000)
  }
  link.leave()
});

test('the arena keeps chosen suits and resolves color conflicts without moving anyone',async t=>{
  t.mock.timers.enable({apis:['setInterval']});
  // Use the private pool so the three requested colors have no other claimants.
  const room=new Crucible({}).room('A');
  const a=receiver(),b=receiver(),c=receiver();
  for(const [client,suit,color] of [[a,3,17],[b,2,17],[c,0,'17']]){
    const {id}=room.reservePrivate(false);
    room.attach(id,client,true,suit);
    room.control(id,JSON.stringify({nickname:'TEST'+suit,color}))
  }
  room.frame();
  const {p,colors}=a.state;
  assert.deepEqual(b.state.colors,colors);
  const second=colors[p.findIndex(row=>row[0]===1)];
  assert([4,30].includes(second)); // The two closest reds straddle the hue boundary.
  assert.deepEqual(p.flatMap((row,i)=>row[1]?[[row[0],row[2],colors[i]]]:[]),[[0,3,17],[1,2,second],[2,0,2]]);
  room.remove(p[0][1]);
  room.frame();
  assert.equal(b.state.colors[b.state.p.findIndex(row=>row[0]===1)],second);
});

test('all characters survive map changes with four compatible body IDs',()=>{
  for(let suit=0;suit<avatarCount;suit++){
    let now=0;
    const match=createMatch(()=>now);
    match.roster([['one',{suit}]]);
    for(now of [0,125000]){
      const state=match.step(.01),i=state.p.findIndex(row=>row[1]==='one');
      assert.equal(state.p[i][2],suit%4);
      assert.equal(state.avatars?.[i]??state.p[i][2],suit)
    }
  }
});

test('a full room asking for one color gets distinct shades across map changes',()=>{
  let now=0;
  const match=createMatch(()=>now);
  match.roster(Array.from({length:32},(_,i)=>['id'+i,{suit:i%4,color:0}]));
  const {colors}=match.step(.01);
  assert.equal(new Set(colors).size,32);
  assert.equal(colors[0],0);
  now=125000;
  assert.deepEqual(match.step(.01).colors,colors)
});

test('duplicate rolls get fresh names, including after a player leaves',()=>{
  const match=createMatch();
  const peers=Array.from({length:32},(_,i)=>['p'+i,{suit:0,nickname:'MADTOFU',random:true}]);
  match.roster(peers);
  const names=match.step(.05).p.map(p=>p[7]);
  assert.equal(names[0],'MADTOFU');
  assert.equal(new Set(names).size,32);
  assert(names.every(n=>/^[A-Z]{1,8}$/.test(n)));
  match.roster(peers.slice(1));
  match.roster([...peers.slice(1),['new',peers[0][1]]]);
  const next=match.step(.05).p.find(p=>p[1]==='new');
  assert(!names.includes(next[7]));
});

test('same-name players remain distinct across roster changes and legacy clients',()=>{
  const match=createMatch();
  const peers=Array.from({length:32},(_,i)=>['id'+i,{suit:i%4,nickname:'LONGNAME'}]);
  match.roster(peers);
  const state=match.step(.05);
  assert.equal(state.p[0][7],'LONGNAME');
  assert.equal(state.p[1][7],'LONGNAM2');
  assert.equal(new Set(state.p.map(p=>p[7])).size,32);
  assert.equal(new Set(state.p.map(p=>p[6])).size,32);
  assert(state.p.every(p=>p[7].length<=8));
  match.roster(peers.slice(1));
  assert.equal(match.step(.05).p.find(p=>p[1]==='id1')[7],'LONGNAM2');
  const malformed=createMatch();
  malformed.roster(['BOT','YOU','<script>','bad name',123,undefined].map((nickname,i)=>['m'+i,{nickname,suit:1}]));
  assert(malformed.step(.05).p.filter(p=>p[1]).every(p=>/^[A-Z0-9]{1,8}$/.test(p[7])&&!['BOT','YOU'].includes(p[7])))
});

test('one power drop countdown and landing spot for the whole arena, including late arrivals',()=>{
  let now=0;
  const match=createMatch(()=>now);
  const alice=['a',{suit:2,nickname:'ORBIT'}],bob=['b',{suit:3,nickname:'DAWN'}];
  match.roster([alice]);
  function until(ms){
    let state;
    while(now<ms){now+=50;state=match.step(.05)}
    return state
  }
  const dropOf=s=>s.power??s.berserk;
  assert.equal(dropOf(until(9950)),undefined);
  let warning;
  while(!warning&&now<14000)warning=dropOf(until(now+50));
  assert(warning);
  assert.equal(warning.until,now/1000+3);
  assert.equal(warning.x,undefined);
  const landing=warning.until*1000;
  assert.deepEqual(dropOf(until(landing-50)),warning);
  const orb=dropOf(until(landing));
  assert.equal(orb.kind,warning.kind);
  assert(Number.isFinite(orb.x)&&Number.isFinite(orb.y));
  assert.equal(orb.until,warning.until+20);
  match.roster([alice,bob]);
  assert.deepEqual(dropOf(until(landing+50)),orb);
  now=125000;
  assert.equal(dropOf(match.step(.05)),undefined)
});

const pilots=s=>s.p.filter(row=>row[1].startsWith('pilot:'));
const pilotScores=s=>pilots(s).map(row=>[row[1],...row[3].slice(7,9)]);
const identities=s=>pilots(s).map(row=>{
  const i=s.p.indexOf(row);
  return [row[1],row[7],s.avatars?.[i]??row[2],s.colors?.[i]??row[0]]
});

test('public rooms reconstruct visits and rotation without retaining a match or ticking while empty',t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:62000});
  const host=new Crucible({});
  function join(index,name){
    const room=host.room(String(index)),{id}=room.reserve(index),client=receiver();
    room.attach(id,client,true,0);
    room.control(id,JSON.stringify({nickname:name,color:17,impSeats:true}));
    room.frame();
    return {room,id,client}
  }
  const a=join(0,'ACE'),first=a.client.state;
  const lineup=identities(first);
  assert(lineup.length>0);
  assert(pilots(first).some(row=>row[3][7]>0));
  const b=join(0,'BASIL');
  assert.equal(a.room.match,b.room.match);
  t.mock.timers.tick(250);
  assert.deepEqual(a.client.state,b.client.state);
  assert.deepEqual(identities(b.client.state),lineup);
  a.room.remove(a.id);
  t.mock.timers.tick(750);
  assert.equal(b.client.state.left,first.left-1);
  assert.deepEqual(identities(b.client.state),lineup);
  b.room.remove(b.id);
  assert.equal(host.rooms.size,0);
  assert.equal(b.room.match,null);
  const idle=t.mock.method(b.room,'frame');
  t.mock.timers.tick(5000);
  assert.equal(idle.mock.callCount(),0);
  const back=join(0,'CARL'),state=back.client.state;
  assert.notEqual(back.room,b.room);
  assert.deepEqual(identities(state),lineup);
  assert.deepEqual(pilotScores(state),pilotScores(b.client.state));
  assert.deepEqual([state.m,state.left],[first.m,first.left-6]);
  assert.equal(state.p.find(p=>p[1]===back.id)[3][7],0);
  back.room.remove(back.id);
  const other=join(1,'ACE');
  assert.notDeepEqual(identities(other.client.state).map(p=>p.slice(1)),lineup.map(p=>p.slice(1)));
  other.room.remove(other.id);
  t.mock.timers.tick(54000);
  const results=join(0,'ACE');
  assert.deepEqual([results.client.state.left,results.client.state.nextIn],[0,3]);
  const [id,kills,deaths]=pilotScores(state)[0];
  // The room was empty for 5 + 52 seconds. Intermission adds no combat.
  const [returning,finalKills,finalDeaths]=pilotScores(results.client.state)[0];
  assert.equal(returning,id);
  assert(finalKills>kills);
  assert(finalDeaths>deaths);
  assert(identities(results.client.state).length>lineup.length);
  results.room.remove(results.id);
  t.mock.timers.tick(3000);
  const next=join(0,'ACE');
  assert.deepEqual(identities(next.client.state),identities(results.client.state));
  assert.deepEqual([next.client.state.m,next.client.state.left],[(first.m+1)%maps.length,120]);
  assert(next.client.state.p.every(row=>row[3][7]===0));
  next.room.remove(next.id);
  t.mock.timers.tick(15*60000);
  const later=join(0,'ACE');
  assert(pilots(later.client.state).every(p=>!lineup.some(([id])=>id===p[1])));
  later.room.remove(later.id)
});

test('public pilot frags and deaths survive room switches, host eviction and repeated returns until rotation',t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:98000});
  const data=new Map();
  const storage={kv:{get:key=>structuredClone(data.get(key)),put:(key,value)=>data.set(key,structuredClone(value))}};
  function join(index){
    const room=new Crucible({storage}).room(String(index)),{id}=room.reserve(index),client=receiver();
    room.attach(id,client,true,0);
    room.control(id,'{"nickname":"ACE","impSeats":true}');
    room.frame();
    assert.deepEqual(client.state.p.find(row=>row[1]===id)[3].slice(7,9),[0,0]);
    return {room,id,client}
  }
  const first=join(0);
  t.mock.timers.tick(10000);
  const scores=pilotScores(first.client.state);
  assert(scores.some(([,kills,deaths])=>kills>0&&deaths>0));
  assert.equal([...data.keys()].filter(k=>k.startsWith('pilots/')).length,0);
  first.room.remove(first.id);
  const other=join(1);
  other.room.remove(other.id);
  let finalScores;
  for(const time of [108000,111000,120000,124999]){
    t.mock.timers.tick(time-Date.now());
    const back=join(0);
    const current=pilotScores(back.client.state);
    if(time<120000)assert.deepEqual(current,scores);
    else if(time===120000){
      finalScores=current;
      for(const [i,[id,kills,deaths]] of current.entries()){
        assert.equal(id,scores[i][0]);
        assert(kills>scores[i][1]);
        const addedDeaths=deaths-scores[i][2];
        assert(addedDeaths>=0&&addedDeaths<=2);
        if(id==='pilot:0:0')assert(addedDeaths>=1)
      }
    }else assert.deepEqual(current,finalScores);
    back.room.remove(back.id)
  }
  assert.equal([...data.keys()].filter(k=>k.startsWith('pilots/')).length,2);
  t.mock.timers.tick(1);
  const next=join(0);
  assert(pilotScores(next.client.state).every(([,kills,deaths])=>!kills&&!deaths));
  next.room.remove(next.id)
});

test('a minute away advances only returning pilots by their idle time, even across short visits',()=>{
  let now=20000;
  const enter=saved=>{
    const match=createMatch(()=>now,undefined,true);
    match.roster([['human',{suit:0,nickname:'ACE',impSeats:true}]],saved);
    const state=match.step(0);
    assert.deepEqual(state.p.find(row=>row[1]==='human')[3].slice(7,9),[0,0]);
    assert.equal(state.p.reduce((sum,row)=>sum+row[3][7]-row[3][8],0),0);
    return {scores:pilotScores(state),saved:match.pilotScores()}
  };
  const first=enter();
  const [id,kills,deaths]=first.scores.at(-1);
  now+=60000;
  const minute=enter(first.saved);
  const [[returning,frags,losses],[arrival,newFrags,newDeaths]]=minute.scores;
  assert.equal(returning,id);
  assert(frags>kills);
  assert(losses>deaths);
  assert.equal(arrival,'pilot:0:1');
  assert(newFrags>=1&&newFrags<=2);
  assert(newDeaths===0||newDeaths===1);
  assert.deepEqual(enter(first.saved).scores,minute.scores);
  assert.deepEqual(enter(minute.saved).scores,minute.scores);
  let split=first;
  for(now=25000;now<=80000;now+=5000)split=enter(split.saved);
  assert.deepEqual(split.scores,minute.scores);
  // Old checkpoints did not record when the room emptied.
  now=21000;
  const legacy={start:first.saved.start,scores:first.saved.scores.map(([key,row])=>[key,row.slice(0,2)])};
  assert.deepEqual(enter(legacy).scores,first.scores)
});

test('idle frags and deaths vary independently around each skill level’s average pace',()=>{
  const gains=[[],[],[]];
  for(let round=0;round<120;round++){
    const start=round*125000;
    const match=createMatch(()=>start+80000,undefined,true);
    // Sample enough rounds for each skill after excluding skipped slots
    // and visits that expired before the room reopened.
    const index=Math.floor(start/60000),id='pilot:0:'+index;
    match.roster([['human',{suit:0,impSeats:true}]],{start,closedAt:start+20000,scores:[[id,[10,0,0]]]});
    const pilot=pilotScores(match.step(0)).find(row=>row[0]===id);
    if(pilot)gains[(index+Math.floor(index/6))%3].push([pilot[1]-10,pilot[2]])
  }
  function checkPace(values,seconds){
    assert(new Set(values).size>=3);
    const average=values.reduce((sum,n)=>sum+n,0)/values.length;
    assert(Math.abs(average-60/seconds)<1)
  }
  for(const [level,results] of gains.entries()){
    checkPace(results.map(([kills])=>kills),[12,9,7][level]);
    checkPace(results.map(([,deaths])=>deaths),[12,15,17][level]);
    // Rookies have identical average intervals but separate event times.
    assert(results.some(([kills,deaths])=>kills!==deaths))
  }
});

test('a 100-map catalog keeps original IDs across searches, saved edits and cancellations',()=>{
  const layouts=Array.from({length:100},(_,id)=>({name:id===99?'The Widow’s Orchard':'Arena '+(id+1)}));
  const {selected,selectAll,matches,save,restore,rotation}=mapCatalog(layouts);
  assert.deepEqual(matches('',false),[...layouts.keys()]);
  assert.equal(rotation().length,100);
  selectAll(false);
  assert.deepEqual(matches('',true),[]);
  save();
  assert.equal(rotation().length,100);
  for(const id of [0,10,99])selected.add(id);
  assert.deepEqual(matches('',true),[0,10,99]);
  assert.deepEqual(matches("widow's",true),[99]);
  assert.deepEqual(matches('#01',false),[0]);
  assert.deepEqual(matches('1',false),[0]);
  assert.deepEqual(matches('100',false),[99]);
  assert.deepEqual(matches('unknown',false),[]);
  save();
  selectAll(true);
  assert.deepEqual(rotation(),[0,10,99]);
  restore();
  assert.deepEqual([...selected],[0,10,99]);
  selected.delete(0);selected.delete(10);save();
  assert.deepEqual(rotation(),[99]);
  restore(true);
  assert.deepEqual(rotation(),[...layouts.keys()])
});

test('only the initial private creator frame has room for 100 map IDs',t=>{
  t.mock.timers.enable({apis:['Date','setInterval'],now:100});
  globalThis.WebSocketPair=class{
    client={};
    server={...receiver(),accept(){},addEventListener:(type,fn)=>this.client[type]=fn};
  };
  t.after(()=>delete globalThis.WebSocketPair);
  t.mock.method(globalThis,'Response',class{constructor(_,init){return init}});
  const host=new Crucible({});
  function open(action){
    const {id,room:key}=host.findSeat('friends',false,action);
    const room=host.rooms.get(key);
    const {webSocket}=room.play(id,new URLSearchParams('join=1'));
    return {room,id,send:data=>webSocket.message({data})}
  }
  const mapPool=Array.from({length:100},(_,id)=>id);
  const data=JSON.stringify({nickname:'TESTNAME',random:false,color:31,impSeats:true,mapPool,duration:600});
  assert(data.length>180);
  const owner=open('create');
  owner.send(data);
  assert.deepEqual(owner.room.clients.get(owner.id).mapPool,mapPool);
  const guest=open('join');
  guest.send(data);
  assert(!guest.room.clients.has(guest.id));
  owner.send(data);
  assert(!owner.room.clients.has(owner.id));
  const oversized=open('create');
  oversized.send(data.padEnd(513));
  assert(!oversized.room.clients.has(oversized.id))
});

test('only the creator selects a fixed map and it survives a change of players',t=>{
  t.mock.timers.enable({apis:['Date','setInterval'],now:100});
  const host=new Crucible({});
  for(const id of maps.keys()){
    const owner=host.findSeat('friends',false,'create');
    const room=host.rooms.get(owner.room);
    room.attach(owner.id,receiver(),true,0);
    room.control(owner.id,JSON.stringify({nickname:'ACE',fixedMap:id}));
    const start=Date.now();
    const first=room.match.step(.05,true);
    assert.deepEqual([first.m,first.fixedMap,first.left],[id,id,120]);
    const guest=host.findSeat('friends',false,'join');
    room.attach(guest.id,receiver(),true,1);
    room.control(guest.id,JSON.stringify({nickname:'RAY',fixedMap:(id+1)%maps.length}));
    room.remove(owner.id);
    t.mock.timers.setTime(start+120000);
    const end=room.match.step(.05);
    assert.deepEqual([end.m,end.fixedMap,end.nextIn],[id,id,5]);
    t.mock.timers.setTime(start+125000);
    const next=room.match.step(.05);
    assert.deepEqual([next.r,next.m,next.fixedMap,next.left],[2,id,id,120]);
    assert.deepEqual(next.p.map(row=>row[1]),[guest.id]);
    room.remove(guest.id)
  }
});

test('private round duration survives waiting, new players, creator departure and map changes',t=>{
  t.mock.timers.enable({apis:['Date','setInterval'],now:100});
  const host=new Crucible({});
  for(const duration of [60,120,180,300,600]){
    const owner=host.findSeat('friends',false,'create');
    const room=host.rooms.get(owner.room);
    room.attach(owner.id,receiver(),true,0);
    room.control(owner.id,JSON.stringify({nickname:'ACE',duration,mapPool:[1,3]}));
    const start=Date.now()+15000;
    t.mock.timers.setTime(start);
    const first=room.match.step(.05,true);
    assert.equal(first.duration,duration);
    assert.equal(first.remaining??first.left,duration);
    assert.equal(first.left,Math.min(duration,120));
    t.mock.timers.setTime(start+10000);
    room.match.step(.05);
    const guest=host.findSeat('friends',false,'join');
    room.attach(guest.id,receiver(),true,1);
    room.control(guest.id,JSON.stringify({nickname:'RAY',duration:duration===60?600:60}));
    room.remove(owner.id);
    const joined=room.match.step(.05);
    assert.equal(joined.remaining??joined.left,duration-10);
    t.mock.timers.setTime(start+duration*1000-1);
    assert.equal(room.match.step(.05).left,1);
    t.mock.timers.setTime(start+duration*1000);
    const end=room.match.step(.05);
    assert.deepEqual([end.left,end.nextIn],[0,5]);
    t.mock.timers.setTime(start+duration*1000+5000);
    const next=room.match.step(.05);
    assert.deepEqual([next.r,next.m,next.remaining??next.left],[2,first.upNext,duration]);
    room.remove(guest.id)
  }
});

test('public arenas and unsupported private durations keep the two-minute clock',()=>{
  for(const duration of [undefined,null,0,90,'60',-60,601,60]){
    const match=createMatch(()=>0,undefined,duration===60,undefined,0,undefined,1,undefined,duration);
    match.roster([['one',{suit:0,nickname:'ACE'}]]);
    const first=match.step(.05);
    assert.deepEqual([first.left,first.duration,first.remaining],[120,undefined,undefined]);
    assert.equal(match.status().endsAt,120000)
  }
});

test('private shuffles preview each pick once per cycle and survive creator departure',t=>{
  t.mock.timers.enable({apis:['Date','setInterval'],now:100});
  const host=new Crucible({});
  for(const mapPool of [[0,3],[1,2,5],[...maps.keys()]]){
    const owner=host.findSeat('friends',false,'create');
    const room=host.rooms.get(owner.room);
    room.attach(owner.id,receiver(),true,0);
    room.control(owner.id,JSON.stringify({nickname:'ACE',mapPool}));
    const opening=room.match.step(.05,true);
    const guest=host.findSeat('friends',false,'join');
    room.attach(guest.id,receiver(),true,1);
    room.control(guest.id,JSON.stringify({nickname:'RAY',mapPool:[4]}));
    room.remove(owner.id);
    let expected=opening.m;
    for(let cycle=0;cycle<4;cycle++){
      const played=[];
      for(let i=0;i<mapPool.length;i++){
        const start=Date.now(),state=room.match.step(.05);
        assert.equal(state.m,expected);
        if(!cycle&&!i)assert.equal(state.upNext,opening.upNext);
        assert.notEqual(state.m,state.upNext);
        assert(mapPool.includes(state.upNext));
        played.push(state.m);
        expected=state.upNext;
        t.mock.timers.setTime(start+120000);
        const end=room.match.step(.05);
        assert.deepEqual([end.nextIn,end.m,end.upNext],[5,state.m,expected]);
        t.mock.timers.setTime(start+125000)
      }
      assert.deepEqual(new Set(played),new Set(mapPool))
    }
    room.remove(guest.id)
  }
});

test('invalid pools cannot change rotation and public rooms ignore private selections',()=>{
  const invalid=[[],[1,1],[0,-1],[0,maps.length],[0,1.5],[0,'1'],'01',null,[...maps.keys(),0]];
  for(const [isPublic,mapPool] of [...invalid.map(ids=>[false,ids]),[true,[0,1]]]){
    let now=0;
    const match=createMatch(()=>now,undefined,isPublic,undefined,0,undefined,undefined,mapPool);
    match.roster([['a',{suit:0,nickname:'ACE'}]]);
    const first=match.step(.05);
    assert.equal(first.fixedMap,undefined);
    assert.equal(first.upNext,undefined);
    now=125000;
    assert.equal(match.step(.05).m,(first.m+1)%maps.length)
  }
});

test('invalid map choices and public rooms retain normal rotation',()=>{
  for(const [isPublic,id] of [[false,-1],[false,maps.length],[false,1.5],[false,'0'],[true,0]]){
    let now=0;
    const match=createMatch(()=>now,undefined,isPublic,undefined,0,undefined,id);
    match.roster([['a',{suit:0,nickname:'ACE'}]]);
    const first=match.step(.05);
    assert.equal(first.fixedMap,undefined);
    now=125000;
    assert.equal(match.step(.05).m,(first.m+1)%maps.length)
  }
});

test('private arenas keep only connected players across late joins, departures and a full map cycle',()=>{
  let now=1000;
  const match=createMatch(()=>now);
  const a=['a',{suit:2,nickname:'ORBIT'}],b=['b',{suit:3,nickname:'DAWN'}];
  match.roster([a]);
  const first=match.step(.05);
  assert.deepEqual(first.p.map(p=>p[1]),['a']);
  function checkLoadout(row){
    assert.equal(row[3][6],1);
    assert.equal(row[3][18],2);
    assert.deepEqual(row[4],[0,48,0,0,0,0]);
  }
  first.p.forEach(checkLoadout);
  assert.equal(first.left,120);
  assert(maps[first.m]);
  for(let i=0;i<maps.length;i++){
    const start=now;
    now=start+87321;
    match.roster([a,b]);
    const joined=match.step(.05);
    assert.deepEqual(joined.p.map(p=>p[1]),['a','b']);
    checkLoadout(joined.p.find(p=>p[1]==='b'));
    assert.deepEqual([joined.m,joined.r,joined.left],[(first.m+i)%maps.length,i+1,33]);
    now=start+119999;
    assert.equal(match.step(.05).left,1);
    now++;
    const end=match.step(.05);
    assert.deepEqual([end.left,end.nextIn,end.w,end.champion],[0,5,-1,null]);
    now+=3999;
    const frozen=match.step(.05);
    assert.deepEqual(frozen.p,end.p);
    assert.equal(frozen.nextIn,2);
    match.roster([a]);
    now+=1000;
    const alone=match.step(.05);
    assert.equal(alone.nextIn,1);
    assert.deepEqual(alone.p.map(p=>p[1]),['a']);
    match.roster([a,b]);
    now++;
    const next=match.step(.05);
    assert.deepEqual([next.r,next.m,next.left,next.nextIn],[i+2,(first.m+i+1)%maps.length,120,0]);
    assert.deepEqual(next.p.map(p=>[p[1],p[2],p[7]]),[['a',2,'ORBIT'],['b',3,'DAWN']]);
    next.p.forEach(checkLoadout);
    assert(next.p.every(p=>p[3][7]===0&&p[3][8]===0));
    assert(!next.o.length&&!next.f.length);
  }
});

test('foreground markers fade for visible fighters without revealing anyone behind cover',async()=>{
  const {markerOpacity}=await import('../src/badges.js');
  const fighter={X:100,Y:90,s:50,d:8};
  const sample=(x,depth=Infinity,actors=[fighter])=>markerOpacity(x,90,40,30,actors,()=>depth,320,180);
  assert.equal(sample(100,5),1);
  assert.equal(sample(100,Infinity,[]),1);
  assert.equal(sample(150),1);
  assert(sample(100)>0&&sample(100)<.5);
  assert(sample(100)<sample(130)&&sample(130)<1);
  assert.equal(sample(100,Infinity,[fighter,{...fighter,X:130}]),sample(100))
});

test('badges stay legible at range, stack and disappear behind cover',async()=>{
  const {badgeAnchor,badgeBoxes}=await import('../src/badges.js');
  const w=640,h=310,depth=new Float32Array(w*h).fill(100);
  const depthAt=(x,y)=>depth[y*w+x];
  const far=badgeAnchor(320,150,12,30,depthAt,w,h);
  assert(far);
  assert.equal(badgeAnchor(320,150,12,30,depthAt,w,h,[{X:320,Y:150,s:80}]),undefined);
  depth.fill(2);
  assert.equal(badgeAnchor(320,150,80,5,depthAt,w,h),undefined);
  depth.fill(100,0,130*w);
  const helmet=badgeAnchor(320,150,80,5,depthAt,w,h);
  assert(helmet);
  const add=(anchor,name)=>({anchor,q:{name}});
  const labels=[add(far,'FROST123'),add(far,'STONE'),add(helmet,'GLASS'),{...add({x:1,y:0},'EMBER'),marked:true}];
  const boxes=badgeBoxes(labels,w,h);
  assert.equal(boxes.length,labels.length);
  for(const a of boxes){
    assert(a.w>=a.q.name.length*7+51+(a.marked?10:0));
    assert(a.x>=0&&a.x+a.w<=w&&a.y>=0&&a.y+a.h<=h);
    for(const b of boxes)if(a!==b)assert(a.x>=b.x+b.w||b.x>=a.x+a.w||a.y>=b.y+b.h||b.y>=a.y+a.h);
  }
});

test('a badge shows the assigned color, avatar and equipped weapon from every angle',async()=>{
 const {badgeLoadout}=await import('../src/badges.js');
 const art={profiles:Array.from({length:7},(_,i)=>'gun'+i),spite:'ivory'};
 const armor={base:color=>[color,0],faces:(color,row)=>[color,row+4]};
 const {default:roster}=await import('../image-assets/avatars/roster.json',{with:{type:'json'}});
 for(let suit=0;suit<4+roster.characters.length;suit++)for(let tier=0;tier<7;tier++){
  const calls=[],paint=['#123456','#abcdef'];
  const g={drawImage(...args){calls.push(args)}};
  badgeLoadout(g,0,0,80,{id:suit%4,suit},paint,armor,art,tier);
  const [head,...weapons]=calls;
  assert.deepEqual(head.slice(0,5),[[paint,suit<4?0:suit],suit<4?suit*40:0,0,40,40]);
  assert.deepEqual(weapons.map(([image])=>image),tier===2?['ivory','gun2']:['gun'+tier])
 }
});

test('public bots fill eight seats, step aside for humans and return without resetting the match',()=>{
  let now=0;
  const match=createMatch(()=>now,undefined,true);
  const people=Array.from({length:32},(_,i)=>['id'+i,{suit:i%4,nickname:'ACE'+i}]);
  const check=peers=>{
    match.roster(peers);
    const state=match.step(.05);
    const bots=state.p.filter(p=>!p[1]),humans=state.p.filter(p=>p[1]);
    assert.equal(state.p.length,Math.max(8,peers.length));
    assert.equal(bots.length,Math.max(0,8-peers.length));
    assert.equal(new Set(state.p.map(p=>p[0])).size,state.p.length);
    assert(bots.every(p=>p[0]<8&&p[2]>=0&&p[2]<4&&p[7]===''));
    assert.deepEqual(humans.map(p=>p[1]).sort(),peers.map(([id])=>id).sort());
    return state
  };
  // Open with two people so the solo opening doesn't add AI pilots.
  for(const n of [2,1,2,3,4,5,6,7,8,9])assert.equal(check(people.slice(0,n)).r,1);
  check(people);
  now=42000;
  // A human in a high slot must stay put when lower slots become vacant.
  const remaining=people.slice(-3);
  const survivor=state=>state.p.find(p=>p[1]==='id31');
  const before=check(remaining);
  assert.equal(survivor(before)[0],31);
  assert.equal(before.left,78);
  match.input('id31',[0,0,0,0,0,1,1,0]);
  for(let i=0;i<8;i++)match.step(.05);
  const after=check([...remaining,...people.slice(0,6)]);
  assert.equal(survivor(after)[0],31);
  assert.equal(survivor(after)[7],'ACE31');
  assert(survivor(after)[4][1]<48);
  assert.equal(after.left,78);
  assert.equal(after.r,1);
  const solo=check(people.slice(-1));
  assert.equal(survivor(solo)[0],31);
  now=125000;
  const rotated=check(people.slice(-1));
  assert.equal(rotated.r,2);
  assert.equal(survivor(rotated)[0],31);
});

test('32 private seats include pending players across rooms and never consume public seats',t=>{
  t.mock.timers.enable({apis:['setInterval']});
  const host=new Crucible({});
  const seats=Array.from({length:32},(_,i)=>host.findSeat(i%2?'a':'b',false));
  assert(seats.every(s=>s.id));
  assert.equal(host.findSeat('a',false).reason,'ROOMS BUSY');
  assert.equal(host.findSeat('c',false,'create').reason,'ROOMS BUSY');
  assert.equal(host.rooms.size,2);
  for(let i=0;i<200;i++)assert(host.publicSeat().id);
  host.rooms.get(seats[0].room).remove(seats[0].id);
  assert(host.findSeat('c',false,'create').id);
  assert.equal(host.findSeat('b',false).reason,'ROOMS BUSY')
});

test('twenty private slots recycle only after the last seat leaves',t=>{
  t.mock.timers.enable({apis:['setInterval']});
  const host=new Crucible({});
  const a=host.findSeat('a',false),b=host.findSeat('a',false);
  assert.equal(a.room,b.room);
  assert.notEqual(a.id,b.id);
  assert.equal(host.findSeat('a',false,'create').reason,'ROOMS BUSY');
  for(let i=1;i<20;i++)assert.equal(host.findSeat(String(i),false).room,String.fromCharCode(65+i));
  assert.equal(host.findSeat('other',false).reason,'ROOMS BUSY');
  const room=host.rooms.get('A');
  room.remove(a.id);
  assert.equal(host.findSeat('other',false).reason,'ROOMS BUSY');
  room.remove(b.id);
  assert.equal(host.findSeat('other',false).room,'A');
  assert.equal(host.findSeat('a',true).reason,'NO PLAYERS')
});

test('private spectators cannot send a move, hold a player seat or keep an empty room running',t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  const room=new Crucible({}).room('A');
  const player=room.reservePrivate(false);
  assert(room.attach(player.id,receiver(),false,0));
  const viewers=Array.from({length:8},()=>room.reservePrivate(true));
  assert.equal(room.reservePrivate(true).reason,'ROOM FULL');
  const observer=receiver();
  room.attach(viewers[0].id,observer,true,0);
  assert(!room.control(viewers[0].id,'[1,0,0,0,0,1,1,0]'));
  assert(room.control(viewers[0].id,'ping'));
  t.mock.timers.tick(8000);
  assert.equal(observer.state.p.filter(row=>row[1]).length,1);
  room.remove(player.id);assert.equal(room.clients.size,0);assert.equal(room.match,null)
});

test('mixed and human-only boards stay separate while legacy records survive',async()=>{
  const data=new Map();
  const storage={get:key=>data.get(key),put:(key,v)=>data.set(key,v),transaction:fn=>fn(storage)};
  const lobby=new Crucible({storage});
  const row=(name,kills)=>({name,kills,suit:1});
  data.set('highScores',[{...row('OLD',40),deaths:9}]);
  assert.deepEqual(await lobby.readScores(),[row('OLD',40)]);
  await lobby.recordScores([{...row('TIED',40),deaths:0},{...row('OLD',40),suit:2,deaths:0}]);
  assert.deepEqual(data.get('highScores'),[row('OLD',40),row('TIED',40)]);
  await lobby.recordScores([row('ONE',30)],'mixed');
  await lobby.recordScores([row('ONE',11),row('TWO',15)],'players');
  const rooms={idFromName:s=>s,get:()=>lobby};
  const get=url=>worker.fetch(new Request(url+'?ignored=1'),{ROOM:rooms});
  assert.deepEqual(await readHighScores(get),[row('OLD',40),row('TIED',40),row('ONE',30),row('TWO',15)]);
  assert.deepEqual(await readHighScores(get,'mixed'),[row('ONE',30)]);
  assert.deepEqual(await readHighScores(get,'players'),[row('TWO',15),row('ONE',11)]);
  await assert.rejects(readHighScores(get,'other'));
  assert.equal((await get('https://arena.example/scores/secret')).status,404);
  assert.equal((await get('https://arena.example/scores/mixed')).headers.get('cache-control'),'public, max-age=60')
});

test('one bot interval classifies the round even after the eighth human joins',t=>{
  const peers=Array.from({length:8},(_,i)=>['id'+i,{suit:i%4,nickname:'P'+i}]);
  const random=t.mock.method(Math,'random');
  for(const size of [7,8]){
    let now=0,kind,scores;
    random.mock.mockImplementationOnce(()=>0); // The Crucible's galleries.
    const events=[];
    const match=createMatch(()=>now,(rows,category)=>{scores=rows;kind=category},true,undefined,0,e=>events.push(e));
    match.roster(peers.slice(0,size));match.step(.05);match.roster(peers);
    // Close the 14 m gap between galleries before firing Pulse.
    for(let i=1;i<=130;i++){
      now=i*50;
      match.input('id2',[i<=13?1:0,0,0,0,.1,1,i>13?1:0,0]);
      match.step(.05)
    }
    now=120000;const end=match.step(.05);
    assert.equal(kind,size===7?'mixed':'players');
    assert(scores.length>0);
    for(const score of scores)assert.deepEqual(Object.keys(score).sort(),['color','kills','name','suit']);
    assert(end.split.some(([slot,h])=>slot===2&&h>0));
    assert(events.some(e=>e.type==='frag'&&e.name==='P2'&&e.target.startsWith('P')));
    match.step(.05);
    assert.deepEqual(events.filter(e=>e.type==='win').map(e=>e.name),[end.champion]);
  }
});

test('public arenas thin the swarm as players join and restore it as they leave',()=>{
  const match=createMatch(()=>0,undefined,true);
  const people=Array.from({length:publicSeats},(_,i)=>['id'+i,{suit:i%4,nickname:'P'+i,impSeats:true}]);
  const check=(peers,expected)=>{
    match.roster(peers);
    const {p,r}=match.step(.01);
    const bots=p.filter(row=>!row[1]);
    assert.equal(r,1);
    assert.equal(p.length,peers.length+expected);
    assert.equal(bots.length,expected);
    assert(bots.every(row=>row[6]===-2));
    assert.equal(new Set(p.map(row=>row[0])).size,p.length);
    return p;
  };
  const counts=[11,9,7,5,3,2,1,0];
  for(const n of [2,3,4,5,6,7,8,9,12,20,7,6,5,4,3,2,1]){
    const p=check(people.slice(0,n),counts[n-1]??0);
    const first=p.find(row=>row[1]==='id0');
    assert.equal(first[0],0);
    assert.equal(first[3][4],100);
  }
  // The last player from a full room keeps their high slot during backfill.
  check(people,0);
  for(const n of [1,2,4,8]){
    const p=check(people.slice(-n),counts[n-1]);
    assert.equal(p.find(row=>row[1]==='id19')[0],19);
  }
  check([people[0]],11);
  const mixed=check([people[0],['old',{suit:2}]],6);
  assert(mixed.every(row=>row[0]<8));
  check(people.slice(0,2),9);
  check([people[0]],11);
});

test('empty public arenas simulate combat before the first spawn exactly once, even across repeated joins',t=>{
  let seed=100;
  t.mock.method(Math,'random',()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296));
  const people=[['one',{suit:0,impSeats:true}],['two',{suit:1,impSeats:true}]];
  for(const now of [5000,62000,119000]){
    const match=createMatch(()=>now,undefined,true);
    if(now===119000)match.roster([]); // Existing swarm seats precede the entrant.
    match.roster(people.slice(0,1));
    const first=match.step(0);
    const scores=s=>s.p.filter(row=>row[1].startsWith('pilot:')).map(row=>[row[1],row[3][7]]);
    const opening=scores(first);
    const count=opening.length;
    assert(count>=1&&count<=3);
    assert.equal(first.t,now/1000);
    assert.equal(first.left,120-first.t);
    assert.equal(first.p.filter(row=>!row[1]).length,11-count);
    const total=index=>first.p.reduce((sum,row)=>sum+row[3][index],0);
    assert(total(8)>0);
    assert.equal(total(7),total(8));
    const entrant=first.p.find(row=>row[1]==='one');
    assert.deepEqual(entrant[3].slice(4,11),[100,25,1,0,0,0,2.5]);
    assert.deepEqual(entrant[4],[0,48,0,0,0,0]);
    assert(first.f.every(([killer,victim])=>killer!==entrant[0]&&victim!==entrant[0]));
    simulate(`
      startMatch();room={};
      assert(arena.receive('one',${JSON.stringify(first)}));
      assert.equal(me.kills,0);assert.equal(me.deaths,0);
      assert.equal(clock,${first.t});
    `);
    for(const roster of [people.slice(0,1),people,people.slice(1)]){
      match.roster(roster);
      const state=match.step(0);
      assert.equal(state.t,first.t);
      assert.deepEqual(scores(state),opening);
      for(const [id] of roster)assert.equal(state.p.find(row=>row[1]===id)[3][7],0)
    }
  }
});

test('a pending seat does not keep an empty public match alive',t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:50100});
  const room=new Crucible({}).room('0');
  const a=room.reserve(0),b=room.reserve(0),client=receiver();
  room.attach(a.id,receiver(),false,0);
  room.attach(b.id,client,true,0);
  const previous=room.match;
  const scores=pilotScores(previous.step(0));
  room.remove(a.id);
  assert.equal(room.match,null);
  room.control(b.id,'{"nickname":"ACE","impSeats":true}');
  t.mock.timers.tick(50);
  assert.notEqual(room.match,previous);
  assert.deepEqual(pilotScores(client.state),scores);
  assert(client.state.p.some(row=>row[1].startsWith('pilot:')));
  assert(client.state.left<120);
  room.remove(b.id)
});

test('public rooms can go quiet between visits and stay quiet on reentry',()=>{
  let now=300000;
  const people=[['one',{suit:0,impSeats:true}],['two',{suit:1,impSeats:true}]];
  function enter(saved){
    const match=createMatch(()=>now,undefined,true);
    match.roster(people.slice(0,1),saved);
    return match
  }
  const live=enter();
  assert.equal(pilots(live.step(0)).length,1);
  now=330000;
  const quiet=live.step(0);
  assert.deepEqual(quiet.p.map(row=>row[1]).filter(Boolean),['one']);
  assert.equal(quiet.p.length,12);
  assert.deepEqual(live.pilotScores().scores,[]);
  const reopened=enter(live.pilotScores());
  reopened.roster(people);
  now=350000;
  assert.deepEqual(reopened.step(0).p.map(row=>row[1]).filter(Boolean),['one','two']);
  assert.equal(pilots(enter().step(0)).length,0);
  now=364000;
  const returned=identities(live.step(0));
  assert.equal(returned.length,1);
  assert.deepEqual(identities(reopened.step(0)),returned);
  assert.deepEqual(identities(enter().step(0)),returned)
});

test('public pilots stagger visits, keep their identity across maps and yield to people gradually',()=>{
  let now=0;
  const match=createMatch(()=>now,undefined,true);
  const people=Array.from({length:20},(_,i)=>['id'+i,{suit:0,nickname:'P'+i,impSeats:true}]);
  const at=time=>{now=time;return match.step(.05)};
  match.roster(people.slice(0,1));
  const start=at(0),opening=identities(start);
  assert.equal(start.p.length,12);
  const joined=at(15000);
  assert.deepEqual(identities(joined).slice(0,-1),opening);
  assert.equal(pilots(joined).at(-1)[3][7],0);
  assert.equal(joined.p.length,12);
  const left=at(30000);
  assert.deepEqual(identities(left),identities(joined).slice(1));
  assert.equal(left.p.length,12);
  simulate(`
    startMatch();room={};
    assert(arena.receive('id0',${JSON.stringify(start)}));
    assert.equal(activity.length,0);
    assert(arena.receive('id0',${JSON.stringify(joined)}));
    assert(arena.receive('id0',${JSON.stringify(left)}));
    assert.deepEqual(activity.map(e=>[e.name,e.action]),
      [['${pilots(joined).at(-1)[7]}','JOINED'],['${opening[0][1]}','LEFT']]);
  `);
  assert.deepEqual(identities(at(65000)),identities(left).slice(1));
  const later=at(80000);
  assert.deepEqual(identities(later).slice(0,-1),identities(left).slice(1));
  assert.equal(at(120000).nextIn,5);
  const reset=at(125000);
  assert.deepEqual([reset.left,reset.t,reset.r],[120,0,2]);
  assert.deepEqual(identities(reset),identities(later));
  assert(reset.p.every(row=>row[3][7]===0));
  const ids=pilots(reset).map(row=>row[1]);
  match.roster(people);
  const full=at(125050);
  assert.deepEqual(pilots(full).map(row=>row[1]),ids);
  assert.equal(full.p.length,people.length+ids.length);
  assert(people.every(([id])=>full.p.some(row=>row[1]===id)));
  // The earlier visit ends on schedule even before the crowd timeout.
  assert.deepEqual(pilots(at(135000)).map(row=>row[1]),ids.slice(1));
  let count=ids.length-1;
  for(let t=136000;t<=249000;t+=1000){
    const current=pilots(at(t)).length;
    assert(count-current===0||count-current===1);
    count=current
  }
  assert.equal(count,0);
  match.roster(people.slice(0,1));
  at(250000);
  const replacement=pilots(at(257000));
  assert.equal(replacement.length,1);
  assert(!ids.includes(replacement[0][1]))
});

test('public pilots compete with player gear without taking a connection or a high score',t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  const room=new Crucible({}).room('0');
  const client=receiver(),{id}=room.reserve(0);
  room.attach(id,client,true,0);
  room.control(id,'{"nickname":"ACE","impSeats":true}');
  t.mock.timers.tick(50);
  assert.equal(room.clients.size,1);
  const pilot=client.state.p.find(row=>row[1].startsWith('pilot:'));
  assert(pilot);
  assert.equal(room.attachInput(pilot[1]),null);
  room.remove(id);
  assert.equal(room.match,null);

  let now=0,seed=353;
  const original=Math.random;
  Math.random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  try{
    const published=[],events=[];
    const match=createMatch(()=>now,(scores,category)=>published.push({scores,category}),true,undefined,0,e=>events.push(e));
    match.roster([['one',{suit:0,nickname:'ACE',impSeats:true}]]);
    const openingScores=new Map();
    let shots=false,looted=false,jumped=false;
    let state=match.step(0);
    const deadline=state.left*1000;
    for(;now<deadline;now+=50){
      // Aim from the previous snapshot so a human frag doesn't depend on
      // a pilot wandering into a fixed firing pattern.
      const [x,y,z]=state.p.find(row=>row[1]==='one')[3];
      let yaw=0,pitch=0,nearest=Infinity;
      for(const [,id,,v] of state.p){
        if(id==='one'||v[9]||v[10]>0)continue;
        const distance=Math.hypot(v[0]-x,v[1]-y);
        if(distance>=nearest)continue;
        nearest=distance;yaw=Math.atan2(v[1]-y,v[0]-x);
        pitch=Math.max(-6,Math.min(6,(v[2]-z)/Math.max(.5,distance)))
      }
      match.input('one',[1,0,0,yaw,pitch,1,1,0]);
      state=match.step(.05);
      for(const row of state.p)if(row[1].startsWith('pilot:')){
        if(!now)openingScores.set(row[1],row[3][7]);
        shots||=state.discharges.some(([slot])=>slot===row[0]);
        looted||=row[3][18]>2;
        jumped||=row[3][17]>11
      }
    }
    const end=match.step(.05);
    assert(shots&&looted&&jumped);
    assert(events.length>0&&events.every(e=>e.name==='ACE'));
    assert.equal(events.filter(e=>e.type==='frag'&&e.target==='BOT').length,end.split[0][2]);
    assert(end.p.some(row=>row[1].startsWith('pilot:')&&row[3][7]>(openingScores.get(row[1])??0)));
    assert.deepEqual(end.split.map(row=>row[0]),[0]);
    assert.deepEqual(published.map(r=>[r.category,r.scores.map(s=>s.name)]),[['mixed',['ACE']]])
  }finally{Math.random=original}
});

test('moderation applies to assigned names, legacy scores and new records',async()=>{
  const rejected=['<b>','A\nB','NΑME','SH1T','FUCK','NAZ1','HITLER','BOT','YOU','LENGTH123',null];
  assert(rejected.every(n=>!allowedName(n)));
  const match=createMatch();
  match.roster(rejected.map((nickname,i)=>['user'+i,{nickname,suit:0}]));
  assert(match.step(.05).p.every(p=>allowedName(p[7])));
  const clean={name:'CLASSIC',kills:4,suit:1},blocked={...clean,name:'SH1T',kills:99};
  const data=new Map([['highScores',[blocked,clean]]]);
  const storage={get:k=>data.get(k),put:(k,v)=>data.set(k,v),transaction:fn=>fn(storage)};
  const lobby=new Crucible({storage});
  assert.deepEqual(await lobby.readScores(),[clean]);
  await lobby.recordScores([blocked,clean],'mixed');
  assert.deepEqual(data.get('highScores'),[clean]);
  assert.deepEqual(data.get('highScores/mixed'),[clean]);
  assert.deepEqual(await readHighScores(async()=>Response.json([blocked,clean])),[clean])
});

for(const mapPool of [[0],[0,2,4]])
test('private link sends '+mapPool.length+' map choices on creation only and stays out of WebSocket URLs',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let ws,shown=0,error;
  class Socket{
    constructor(url,protocol){ws=this;this.url=url;this.protocol=protocol}
    send(data){this.handshake=JSON.parse(data)}
    close(){}
  }
  const link=connectRoom({suit:()=>1,receive:()=>true},{Socket,invite:'create',nickname:'ACE',mapPool,duration:300,
    onInvite:code=>{assert.equal(code,link.code);shown++},onUnavailable:r=>error=r});
  assert.equal(inviteCode('#room/'+link.code),link.code);
  for(const hash of ['#room/',' #room/'+link.code,'#room/'+link.code+'!','#room/<script>'])assert.equal(inviteCode(hash),null);
  for(const action of ['create','join']){
    assert.equal(ws.protocol,'riftburn-'+link.code);
    assert.equal(ws.url,endpoint.replace('/ws','/friends')+'?suit=1&join=1&action='+action);
    ws.onmessage({data:'{"id":"a"}'});ws.onmessage({data:'{}'});
    const selection=mapPool.length===1?{fixedMap:0}:{mapPool};
    assert.deepEqual(ws.handshake,{nickname:'ACE',impSeats:true,...(action==='create'?{...selection,duration:300}:{})});
    assert.equal(shown,1);
    ws.onclose();t.mock.timers.tick(1000)
  }
  ws.onmessage({data:'{"full":true,"reason":"NO PLAYERS"}'});
  assert.equal(error,'INVITE EXPIRED');
  link.leave()
});

test('invite stays available until the current room link is read back exactly',async()=>{
  const source=readFileSync(new URL('../src/game.js',import.meta.url),'utf8');
  const banner={hidden:true,classList:new Set(),querySelector:name=>fields[name]};
  banner.classList.remove=banner.classList.delete;
  banner.classList.contains=banner.classList.has;
  const fields={button:{},p:{},'code span':{},'code b':{}};
  const field={focus(){},select(){this.selected=true}},label={},copy={querySelector:()=>label};
  const dialog={querySelector:()=>field,querySelectorAll:()=>[copy,{}],showModal(){this.open=true}};
  let value,reads=0;
  const clipboard={async writeText(text){value=text},async readText(){reads++;return value}};
  const context={
    room:{code:'ABCDEFGHJKLMNPQR'},mode:'play',players:[{}],keys:{},me:{},mouse:false,
    document:{getElementById:id=>id==='invite'?dialog:banner},navigator:{clipboard},
    location:new URL('https://arena.example/game/?tracking=123'),activeLevel:{cells:true},
    arenaWaiting:()=>false,pilotRow:null,arenaHeading(){},pause(){},notify(){},capture(){}
  };
  const {show,update}=runInNewContext(
    source.slice(source.indexOf('const inviteDialog='),source.indexOf('function askName('))+
    '\n({show:prepareInviteBanner,update(){if(invitePending)updateInviteBanner()}})',context);
  show(context.room.code);update();
  assert.equal(banner.hidden,false);
  assert.equal(reads,0);
  const read=clipboard.readText;
  clipboard.readText=async()=>value+' ';
  await fields.button.onclick();
  assert.equal(value,'https://arena.example/game/#room/ABCDEFGHJKLMNPQR');
  assert.equal(banner.hidden,false);
  clipboard.readText=async()=>{throw Error('Read denied')};
  await fields.button.onclick();
  assert.equal(banner.hidden,false);
  const pending=Promise.withResolvers();
  clipboard.readText=()=>pending.promise;
  const old=fields.button.onclick();
  await Promise.resolve();
  context.room={code:'23456789ABCDEFGH'};
  show(context.room.code);update();
  pending.resolve(value);
  await old;
  assert.equal(banner.hidden,false);
  clipboard.readText=read;
  await fields.button.onclick();
  update();
  assert.equal(reads,1);
  assert.equal(banner.hidden,true);
  show(context.room.code);update();
  const write=clipboard.writeText;
  clipboard.writeText=async()=>{throw Error('Write denied')};
  await fields.button.onclick();
  assert.equal(reads,1);
  assert(field.selected&&dialog.open);
  assert.equal(field.value,'https://arena.example/game/#room/23456789ABCDEFGH');
  assert.equal(banner.hidden,false);
  clipboard.writeText=write;
  await copy.onclick();
  assert.equal(label.textContent,'Copied!');
  assert.equal(banner.hidden,true)
});

test('only an admitted private guest gets a shareable code on the first valid frame',()=>{
  const code='ABCDEFGHJKLMNPQR';
  for(const invite of [code,undefined]){
    let ws;
    class Socket{
      constructor(){ws=this}
      close(){}
      message(data){this.onmessage({data:JSON.stringify(data)})}
    }
    const shared=[];
    const link=connectRoom({suit:()=>1,receive:(_,frame)=>frame.valid},
      {Socket,invite,onInvite:value=>shared.push(value)});
    try{
      ws.message({id:'player'});
      ws.message({valid:false});
      assert.deepEqual(shared,[]);
      ws.message({valid:true});
      ws.message({valid:true});
      assert.deepEqual(shared,invite?[code]:[])
    }finally{link.leave()}
  }
});

test('private admission drops pending guests and expires the invite on disposal',t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  const host=new Crucible({});
  const seat=(code,action='join')=>host.findSeat(code,false,action);
  assert.equal(seat('old').reason,'NO PLAYERS');
  const first=seat('old','create'),room=host.rooms.get('A');
  assert.equal(seat('old').reason,'NO PLAYERS');
  assert(room.attach(first.id,receiver(),false,0));
  const guest=seat('old');
  assert(room.attach(guest.id,receiver(),false,0));
  room.remove(first.id);
  const pending=seat('old');
  assert(pending.id);
  room.remove(guest.id);
  assert.equal(room.match,null);
  assert.equal(room.clients.size,0);
  assert.equal(host.rooms.size,0);
  assert.equal(seat('old').reason,'NO PLAYERS');
  const other=seat('new','create');
  assert.equal(other.room,'A');
  room.remove(pending.id);
  assert.equal(host.rooms.get('A').invite,'new');
  t.mock.timers.tick(5100);
  assert.equal(host.rooms.size,0)
});

test('idle private rooms expire even while paused or rotating, closing viewers and pending joins',t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  const host=new Crucible({});
  for(const paused of [true,false]){
    const start=Date.now(),seat=host.findSeat('code',false,'create'),room=host.rooms.get(seat.room);
    const a=receiver(),b=receiver(),pending=receiver();
    const input=room.attachInput(room.attach(seat.id,a,false,0));
    const viewer=host.findSeat('code',true,'join');
    room.attach(viewer.id,b,false,0);
    for(let i=1;i<=29;i++){
      t.mock.timers.setTime(start+i*10000);
      assert(input.input(JSON.stringify([0,0,paused?4:0,1,0,1,0,7,i])));
      room.control(viewer.id,'ping');
      room.frame();
      assert.equal(host.rooms.size,1)
    }
    t.mock.timers.setTime(start+299999);
    room.attach(host.findSeat('code',false,'join').id,pending,true,1);
    room.control(seat.id,'[1,0,0,0,0,1,1,0,29]'); // stale
    room.control(seat.id,'[1,0,0,999,0,1,1,0,30]'); // invalid
    room.frame();
    assert.equal(room.clients.size,3);
    t.mock.timers.setTime(start+300000);
    room.frame();
    for(const ws of [a,b,pending]){
      assert.equal(ws.code,4003);
      assert.equal(ws.state.reason,'ARENA IDLE');
    }
    assert.equal(input.input('[1,0,0,0,0,1,0,0,31]'),false);
    assert.equal(host.rooms.size,0);
    assert.equal(host.findSeat('code',false,'join').reason,'NO PLAYERS')
  }
});

test('either player can renew the whole room through primary or split input',t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  const host=new Crucible({}),a=host.findSeat('friends',false,'create'),room=host.rooms.get(a.room);
  room.attach(a.id,receiver(),false,0);
  const b=host.findSeat('friends',false,'join');
  const input=room.attachInput(room.attach(b.id,receiver(),false,1));
  room.control(a.id,'[0,0,0,0,0,1,0,0]');
  t.mock.timers.setTime(290100);
  room.control(a.id,'[0,0,0,1,0,1,0,0]');
  assert.equal(room.lastActivity,290100);
  t.mock.timers.setTime(300100);
  input.input('[1,0,0,0,0,1,0,0,1]');
  room.frame();
  assert.equal(room.lastActivity,300100);
  assert.equal(room.clients.size,2);
  t.mock.timers.setTime(590100);
  room.control(a.id,'[0,0,4,0,0,1,0,0]');
  input.input('[0,0,4,0,0,1,0,0,2]');
  room.frame();
  assert.equal(room.clients.size,2);
  t.mock.timers.setTime(600100);
  room.frame();
  assert.equal(host.rooms.size,0)
});

test('private cooldown and inactivity are terminal without automatic retries',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  for(const reason of ['RATE LIMITED','ARENA IDLE']){
    let connections=0,error,ws;
    class Socket{
      constructor(){ws=this;connections++}
      close(){}
    }
    const link=connectRoom({suit:()=>1,receive:()=>true},{Socket,invite:'create',onUnavailable:r=>error=r});
    ws.onmessage({data:JSON.stringify({full:true,reason})});
    ws.onclose();
    t.mock.timers.tick(60000);
    assert.equal(connections,1);
    assert.equal(error,reason);
    assert(!link.ready)
  }
});

test('private opening waits for Play or a second participant, then never pauses again',t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  for(const solo of [true,false]){
    const room=new Crucible({}).room('A');
    const host=room.reservePrivate(false,0,'code','create'),client=receiver();
    room.attach(host.id,client,false,0);
    const paused='[0,0,4,0,0,1,0,0]';
    room.control(host.id,paused);
    t.mock.timers.tick(5000);
    assert.deepEqual([client.state.left,client.state.t],[120,0]);
    assert.deepEqual(client.state.p.map(row=>row[1]),[host.id]);
    if(solo)room.control(host.id,'[0,0,0,0,0,1,0,0]');
    else{
      const guest=room.reservePrivate(false,0,'code','join');
      room.attach(guest.id,receiver(),false,0);
      room.remove(guest.id)
    }
    room.control(host.id,paused);
    t.mock.timers.tick(2000);
    assert.equal(client.state.left,118);
    assert.deepEqual(client.state.p.map(row=>row[1]),[host.id]);
    room.remove(host.id)
  }
});

test('one host keeps two public matches and a private match isolated and disposes them separately',async t=>{
  t.mock.timers.enable({apis:['Date','setInterval'],now:100});
  const host=new Crucible({});
  const seats=[host.room('0').reservePublic(0),host.room('1').reservePublic(1),host.findSeat('party',false,'create')];
  const clients=seats.map(()=>receiver());
  const keys=seats.map(({room,id},i)=>host.rooms.get(String(room)).attach(id,clients[i],false,0));
  assert.equal(host.rooms.size,3);
  assert(host.rooms.has('A'));
  assert.equal(host.attachInput('A'+keys[0].slice(1)),null);
  const control=host.attachInput(keys[2]);
  assert(control.input('[1,0,0,0,0,1,0,0,7]'));
  t.mock.timers.tick(100);
  for(const [i,{id}] of seats.entries()){
    const {p,ack}=clients[i].state;
    assert.equal(ack[p.findIndex(row=>row[1]===id)],i===2?7:0);
    for(const other of seats)if(other.id!==id)assert(!p.some(row=>row[1]===other.id));
  }
  host.rooms.get('A').remove(seats[2].id);
  assert(!host.rooms.has('A'));
  assert(!control.input('[1,0,0,0,0,1,0,0,8]'));
  assert.equal(host.rooms.size,2);
  assert.equal(host.findSeat('party',false,'join').reason,'NO PLAYERS');
  assert.equal(host.rooms.size,2);
  host.rooms.get('0').remove(seats[0].id);
  assert.deepEqual([...host.rooms.keys()],['1']);
  host.rooms.get('1').remove(seats[1].id);
  assert.equal(host.rooms.size,0);
});

test('a creator paused before the first gameplay sample needs only one socket',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let paused=true;
  const sockets=[];
  class Socket {
    constructor(url){this.url=url;sockets.push(this)}
    readyState=1;bufferedAmount=0;sent=[];
    send(data){this.sent.push(data)}
    close(){this.readyState=3}
    message(state){this.onmessage({data:JSON.stringify(state)})}
  }
  const link=connectRoom({suit:()=>0,receive:()=>true,hidden:()=>false,paused:()=>paused,
    controls:()=>[1,0,0,0,0,1,0,0]},{Socket,invite:'create'});
  const primary=sockets[0];
  primary.message({id:'player',input:'private-key'});
  primary.message({p:[[0,'player']],ack:[0]});
  link.update(0);link.update(10000);
  assert.equal(sockets.length,1);
  assert.deepEqual(primary.sent.map(data=>JSON.parse(data)[2]),[4,4]);
  paused=false;link.update(10050);
  assert.equal(sockets.length,2);
  assert.equal(JSON.parse(primary.sent[2])[8],3);
  link.leave();
});

test('hidden tabs defer matchmaking and reconnects until visible, and leaving cancels retries',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let hidden=false;
  const sockets=[];
  class Socket{
    constructor(){sockets.push(this)}
    close(){this.onclose?.()}
    message(state){this.onmessage({data:JSON.stringify(state)})}
  }
  const link=connectRoom({suit:()=>0,hidden:()=>hidden,receive:()=>true},{Socket,jitter:()=>0});
  sockets[0].message({full:true});
  hidden=true;
  t.mock.timers.tick(60000);
  link.update(60000);
  assert.equal(sockets.length,1);
  hidden=false;link.update(60100);link.update(60200);
  assert.equal(sockets.length,2);
  sockets[1].message({id:'player'});sockets[1].message({p:[]});
  hidden=true;sockets[1].close();
  t.mock.timers.tick(60000);
  assert.equal(sockets.length,2);
  hidden=false;link.update(120200);
  assert.equal(sockets.length,3);
  hidden=true;sockets[2].close();t.mock.timers.tick(5000);
  link.leave();hidden=false;link.update(125500);
  assert.equal(sockets.length,3);
});

test('a hidden input channel waits for gameplay before reconnecting',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let hidden=false;
  const sockets=[];
  class Socket{
    constructor(){sockets.push(this)}
    readyState=1;bufferedAmount=0;sent=[];
    send(data){this.sent.push(data)}
    close(){this.readyState=3;this.onclose?.()}
    message(state){this.onmessage({data:JSON.stringify(state)})}
  }
  const link=connectRoom({suit:()=>0,hidden:()=>hidden,paused:()=>hidden,receive:()=>true,
    controls:()=>[1,0,0,0,0,1,0,0]},{Socket});
  sockets[0].message({id:'player',input:'key'});
  sockets[0].message({p:[[0,'player']],ack:[0]});
  hidden=true;sockets[1].close();
  t.mock.timers.tick(2000);link.update(2000);
  assert.equal(sockets.length,2);
  assert.equal(JSON.parse(sockets[0].sent[0])[2],4);
  hidden=false;link.update(2100);
  assert.equal(sockets.length,3);
  assert.equal(JSON.parse(sockets[0].sent[1])[0],1);
  link.leave()
});

test('history captures brief simultaneous public seats and ignores pending, private, AI and spectators',async t=>{
  const minute=60000;
  t.mock.timers.enable({apis:['Date','setInterval'],now:minute-100});
  const data=new Map();
  const storage={kv:{get:k=>structuredClone(data.get(k)),put:(k,v)=>data.set(k,structuredClone(v))}};
  const lobby=new Crucible({storage});
  const ROOM={idFromName:name=>name,get:()=>lobby};
  const headers=statsHeaders(lobby);
  const get=()=>readHistory(async(url,options)=>{
    assert.equal(url.pathname,'/stats/history');
    assert.equal(options.credentials,'omit');
    const res=await worker.fetch(new Request(url,{headers}),{ROOM});
    assert.equal(res.headers.get('cache-control'),'no-store');
    return res
  });
  const guest=lobby.findSeat('secret',false);
  const friends=lobby.rooms.get('A');
  friends.attach(guest.id,receiver(),false,0);
  friends.attach(lobby.findSeat('secret',true).id,receiver(),false,0);
  const pending=lobby.publicSeat();
  const a=lobby.rooms.get('0'),b=lobby.room('1');
  const key=a.attach(pending.id,receiver(),true,1);
  const empty=await get();
  assert.equal(empty.day.length,24);
  assert.equal(empty.week.length,28);
  assert.deepEqual(empty.day.at(-1),[0,0]);
  assert.equal(lobby.rooms.size,3);
  a.control(pending.id,'{"nickname":"PILOT","impSeats":true}');
  const next=b.reservePublic(1);
  b.attach(next.id,receiver(),false,1);
  b.remove(next.id);
  b.remove(next.id);
  const replacement=b.reservePublic(1);
  b.attach(replacement.id,receiver(),false,2);
  b.remove(replacement.id);
  t.mock.timers.tick(150);
  a.remove(pending.id);
  friends.remove(guest.id);
  assert.equal(lobby.online,0);
  const result=await get();
  assert.deepEqual(result.day.at(-1),[2,3]);
  assert.deepEqual(result.week.at(-1),[2,3]);
  assert(!JSON.stringify(result).includes(key));
  assert.deepEqual([...data.get('activity/0').values.slice(0,4)],[2,3,1,0]);
  const restored=new Crucible({storage});
  assert.deepEqual(await restored.readHistory(),result);
  assert.equal(restored.online,0);
  t.mock.timers.tick(1439*minute);
  const shifted=await restored.readHistory();
  assert.deepEqual(shifted.day[0],[1,0]);
  assert.deepEqual(shifted.week.at(-5),[2,3]);
  t.mock.timers.tick(6*24*60*minute);
  assert.deepEqual((await restored.readHistory()).week[0],[1,0]);
  t.mock.timers.tick(minute);
  assert((await restored.readHistory()).week.every(([peak,sessions])=>!peak&&!sessions));
  assert.equal((await worker.fetch(new Request('https://arena.example/stats/history',{method:'POST'}),{ROOM})).status,405);
  await assert.rejects(readHistory(()=>Response.json({...result,week:[[0,-1]]})),/Invalid history/)
});

test('minute pages wrap without reusing stale totals or writing every frame',async t=>{
  const hour=3600000;
  t.mock.timers.enable({apis:['Date'],now:0});
  const data=new Map();
  let writes=0;
  const storage={kv:{get:k=>structuredClone(data.get(k)),put:(k,v)=>{writes++;data.set(k,structuredClone(v))}}};
  const lobby=new Crucible({storage});
  lobby.online=3;
  lobby.sample(0,true);
  for(let i=1;i<1000;i++)lobby.sample(i);
  assert.equal(writes,2);
  for(let i=1;i<=169;i++){
    t.mock.timers.tick(hour);
    lobby.online=1;
    lobby.sample(Date.now())
  }
  assert.equal(data.size,170);
  const result=await new Crucible({storage}).readHistory();
  assert(result.week.every(([peak,sessions])=>peak===1&&sessions===0));
  const failed=new Crucible({storage:{kv:{get(){throw Error('offline')}}}});
  failed.sample(Date.now(),true);
  await assert.rejects(failed.readHistory(),/unavailable/)
});

test('stats require a server PIN and a live session on every data route',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:1000});
  const pin=fakePin(),lobby=new Crucible({});
  const ROOM={idFromName:name=>name,get:()=>lobby};
  const fetchWorker=(path,init)=>worker.fetch(new Request('https://arena.example'+path,init),{ROOM});
  const login=body=>fetchWorker('/stats/session',{method:'POST',body,headers:{'Content-Length':String(body.length)}});
  for(const path of ['/stats','/stats/history']){
    assert.equal((await fetchWorker(path)).status,401);
    assert.equal((await fetchWorker(path+'?pin='+pin)).status,401);
    assert.equal((await fetchWorker(path,{headers:{Authorization:'Bearer '+crypto.randomUUID()}})).status,401);
    assert.equal((await fetchWorker(path,{headers:{Origin:'https://other.example'}})).status,403);
    const preflight=await fetchWorker(path,{method:'OPTIONS',headers:{Origin:'https://riftburn.tsilva.eu'}});
    assert.equal(preflight.status,204);
    assert.equal(preflight.headers.get('access-control-allow-headers'),'Authorization')
  }
  assert.equal((await login(pin)).status,503);
  lobby.env={RIFTBURN_STATS_PIN:pin};
  assert.equal((await login('123')).status,400);
  const wrong=(pin[0]==='1'?'2':'1')+pin.slice(1);
  for(let n=0;n<8;n++)assert.equal((await login(wrong)).status,401);
  assert.equal((await login(pin)).status,429);
  t.mock.timers.tick(60001);
  const response=await login(pin);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  const {token,ttl}=await response.json();
  const headers={Authorization:'Bearer '+token};
  for(const path of ['/stats','/stats/history'])assert.equal((await fetchWorker(path,{headers})).status,200);
  t.mock.timers.tick(ttl);
  assert.equal((await fetchWorker('/stats',{headers})).status,401);
  const second=await (await login(pin)).json();
  headers.Authorization='Bearer '+second.token;
  assert.equal((await fetchWorker('/stats/session',{method:'DELETE',headers})).status,204);
  assert.equal((await fetchWorker('/stats/history',{headers})).status,401);
  const failed=await openSession(wrong,(url,options)=>{
    assert.equal(url.search,'');
    assert.equal(options.method,'POST');
    assert.equal(options.redirect,'error');
    assert.equal(options.referrerPolicy,'no-referrer');
    return login(options.body)
  });
  assert.match(failed.error,/Incorrect/)
});

test('a fragment PIN is exchanged once and only the session authorizes subsequent reads',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:1000});
  const pin=fakePin(),lobby=new Crucible({},{RIFTBURN_STATS_PIN:pin});
  const ROOM={idFromName:name=>name,get:()=>lobby};
  const calls=[];
  const request=(target,options)=>{
    const headers=new Headers(options.headers);
    headers.set('Origin','https://riftburn.tsilva.eu');
    assert.equal(target.search+target.hash,'');
    assert.equal(options.cache,'no-store');
    if(options.method==='POST'){
      assert.equal(headers.has('Authorization'),false);
      headers.set('Content-Length',String(options.body.length))
    }else{
      assert.equal(options.body,undefined);
      assert.ok(headers.has('Authorization'))
    }
    calls.push(target.pathname);
    return worker.fetch(new Request(target,{...options,headers}),{ROOM})
  };
  const previous=globalThis.addEventListener;
  globalThis.addEventListener=()=>{};
  t.after(()=>{if(previous)globalThis.addEventListener=previous;else delete globalThis.addEventListener});
  const session=await openSession(pin,request);
  assert.equal((await readStats(maps.length,session.request)).arenas.length,10);
  assert.equal((await readHistory(session.request)).day.length,24);
  await assert.rejects(session.request(new URL('https://other.example/stats')),/Invalid session/);
  assert.deepEqual(calls,['/stats/session','/stats','/stats/history'])
});

test('local corrections preserve input and stop at walls, teleports and life or arena changes',()=>{
 const motion=createPilotMotion();
 const clear=()=>true;
 const start={x:3,y:5,z:0,slot:1,peer:'self',deaths:1};
 function receive(p,t,reset=false){motion.receive([p],p,t,reset,t)}
 receive(start,0,true);
 const p={...start,x:2.7};
 receive(p,.05);
 assert.equal(motion.camera(p,clear,.05).x,3);
 p.x+=.08;
 assert.equal(motion.camera(p,clear,.05).x,3.08);
 assert.equal(motion.camera(p,()=>false,.06),p);
 assert.equal(motion.camera(p,clear,.07),p);
 receive(start,0,true);
 receive(p,.05);
 const confirmed={...p};
 receive(confirmed,.1);
 assert.equal(motion.camera(confirmed,clear,.171),confirmed);
 for(const change of [{x:15},{z:2},{dead:1},{deaths:2},{peer:'new'},{lift:3},{finish:{}},{pound:true}]){
  receive(start,0,true);
  const after={...start,x:2.7,...change};
  receive(after,.05);
  assert.equal(motion.camera(after,clear,.05),after)
 }
 receive(start,0,true);
 receive(p,.05,true);
 assert.equal(motion.camera(p,clear,.05),p);
 receive(start,.1);
 motion.resetCamera();
 assert.equal(motion.camera(start,clear,.1),start);
 const jump={...start,air:true,z:1};
 receive(jump,.15,true);
 const airborne={...jump,z:.8};
 receive(airborne,.2);
 assert.equal(motion.camera(airborne,clear,.2).z,1);
 const late={...airborne,x:2.1};
 receive(late,.25);
 const view=motion.camera(late,clear,.25);
 assert(Math.hypot(view.x-late.x,view.z-late.z)<=.450001)
});

test('reclaiming a public seat revokes old controls and ignores late socket events',t=>{
 const host=new Crucible({waitUntil(){}},{}),room=host.room('0');
 t.after(()=>room.closeAll());
 const params=new URLSearchParams();
 function socket(){
  const listeners={};
  return {...receiver(),addEventListener(name,fn){listeners[name]=fn},listeners}
 }
 const first=socket(),second=socket(),{id}=room.reservePublic(0);
 const key=room.attach(id,first,false,1);
 room.listen(id,first,params,false);
 const token=first.state.resume,stale=room.attachInput(key);
 assert(token&&token!==key);
 const match=room.match,online=host.online;
 assert(!room.resume(key,second,params));
 assert(!room.resume(token,second,params,'riftburn-ABCDEFGHJKLMNPQR'));
 assert(room.resume(token,second,params));
 assert.equal(second.state.id,id);
 assert.equal(first.code,1000);
 assert.equal(room.attachInput(key),null);
 assert.equal(stale.input('[1,0,0,0,0,1,0,0,4]'),false);
 first.listeners.message({data:'[1,0,0,0,0,1,0,0,5]'});
 first.listeners.close();first.listeners.error();
 assert.equal(room.clients.get(id).sequence,0);
 assert.equal(room.clients.size,1);
 assert.equal(host.online,online);
 assert.equal(room.match,match);
 assert(room.attachInput(second.state.input).input('[1,0,0,0,0,1,0,0,1]'));
 room.last-=50;room.frame();
 assert(!JSON.stringify(second.state).includes(token));
 assert.equal(second.state.ack[second.state.p.findIndex(row=>row[1]===id)],1)
});

test('a released seat falls back to one normal join and keeps the resume token out of URLs',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const sockets=[];
 class Socket{
  constructor(url){this.url=url;sockets.push(this)}
  readyState=1;bufferedAmount=0;sent=[];
  send(data){this.sent.push(data)}
  close(){this.onclose?.()}
  message(data){this.onmessage({data:JSON.stringify(data)})}
 }
 const link=connectRoom({suit:()=>1,receive:()=>true},{Socket,nickname:'ACE'});
 t.after(()=>link.leave());
 const first=sockets[0],token='0:'+crypto.randomUUID();
 first.message({id:'old',resume:token});first.message({p:[[0,'old']]});
 first.onerror();t.mock.timers.tick(750);
 const retry=sockets[1];
 assert(retry.url.endsWith('&resume=1'));
 retry.message({resume:true});assert.deepEqual(retry.sent,[token]);
 retry.message({resume:false});
 assert.equal(sockets.length,3);
 const fresh=sockets[2];
 assert.equal(fresh.url,first.url);
 assert(sockets.every(s=>!s.url.includes(token)));
 fresh.message({id:'new'});fresh.message({p:[[0,'new']]});
 assert.equal(JSON.parse(fresh.sent[0]).nickname,'ACE');
 assert(link.ready)
});
