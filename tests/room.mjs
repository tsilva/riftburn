import test from 'node:test';
import assert from 'node:assert/strict';
import {connectRoom,endpoint} from '../src/room.js';
import {registerHooks} from 'node:module';

// Node supplies the base classes only. tests/arena-runtime.mjs exercises
// the same built module with real RPC lifetimes and WebSocket upgrades.
const hooks=registerHooks({resolve(specifier,context,next){
  if(specifier!=='cloudflare:workers')return next(specifier,context);
  return {shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(`
    export class RpcTarget {}
    export class DurableObject {constructor(ctx,env){this.ctx=ctx;this.env=env}}
  `)};
}});
const {default:worker,createMatch,Crucible}=await import('../arena-build/arena.mjs');
hooks.deregister();

test('only the matchmaker can select an arena or inspect its occupancy',async()=>{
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
  for(const path of ['/count','/play','/vacant','/reserve','/match','/attach']){
    assert.equal(worker.fetch(new Request('https://arena.example'+path),{ROOM}).status,404);
  }
  assert.deepEqual(seen,Array(2).fill(['matchmaker','https://arena.internal/match']));
  assert.deepEqual(await worker.fetch(new Request('https://arena.example/health'),{ROOM}).json(),
    {arenas:10,capacity:32,protocol:1,transport:'rpc'});
});

function matchmaking(){
  const storage=new Map(),rooms=new Map(),probes=[],offline=new Set();
  storage.put=storage.set;
  const ROOM={
    idFromName:name=>name,
    get(name){
      assert.match(name,/^arena-([1-9]|10)$/);
      if(!rooms.has(name))rooms.set(name,0);
      return {async fetch(input){
        const path=new URL(input.url??input).pathname;
        if(path==='/count'){
          probes.push(name);
          if(offline.has(name))throw Error('Unavailable');
          return {ok:true,json:async()=>rooms.get(name)};
        }
        assert.equal(input,'https://arena.internal/reserve');
        await new Promise(resolve=>setImmediate(resolve));
        if(rooms.get(name)===32)return new Response(null,{status:409});
        rooms.set(name,rooms.get(name)+1);
        return name;
      }};
    }
  };
  const restart=()=>new Crucible({storage},{ROOM});
  let lobby=restart();
  const vacant=name=>lobby.fetch(new Request('https://arena.internal/vacant?id='+name));
  const join=(target=lobby)=>target.fetch(new Request('https://arena.internal/match'));
  return {rooms,probes,join,restart:()=>lobby=restart(),offline,vacant};
}

test('simultaneous arrivals fill ten independent rooms, reserving each slot once',async()=>{
  const {join,rooms,probes,vacant}=matchmaking();
  assert.equal(rooms.size,0);
  const first=Array.from({length:31},()=>join());
  await new Promise(resolve=>setImmediate(resolve));
  const overlap=Array.from({length:289},()=>join());
  const results=await Promise.all([...first,...overlap]);
  assert.deepEqual(results,Array.from({length:320},(_,i)=>'arena-'+(1+Math.floor(i/32))));
  assert.deepEqual([...rooms.values()],Array(10).fill(32));
  assert.deepEqual(probes,['arena-1']);
  assert.equal((await join()).status,409);
  assert.equal(rooms.size,10);
  probes.length=0;
  await join();
  assert.deepEqual(probes,[]);
  rooms.set('arena-9',31);
  await vacant('arena-9');
  assert.equal(await join(),'arena-9');
  assert.deepEqual(probes,['arena-9']);
});

test('a cold lobby recovers from an occupied room discovered at reservation time',async()=>{
  const {rooms,join}=matchmaking();
  rooms.set('arena-1',32);
  rooms.set('arena-2',32);
  const arrivals=await Promise.all(Array.from({length:32},()=>join()));
  assert(arrivals.every(name=>name==='arena-3'));
  assert.deepEqual([...rooms.values()],[32,32,32]);
});

test('a cold lobby confirms overflow only after checking all ten rooms',async()=>{
  const {rooms,join,probes}=matchmaking();
  for(let i=1;i<=10;i++)rooms.set('arena-'+i,32);
  assert.equal((await join()).status,409);
  assert.deepEqual(probes,[...rooms.keys()]);
});

test('a missed vacancy notice expires and partial rooms are always ranked live',async t=>{
  t.mock.timers.enable({apis:['Date'],now:100});
  const {join,rooms,probes}=matchmaking();
  await join();
  rooms.set('arena-1',32);
  assert.equal(await join(),'arena-2');
  rooms.set('arena-1',31);
  probes.length=0;
  await join();
  assert.deepEqual(probes,['arena-2']);
  t.mock.timers.tick(5000);
  assert.equal(await join(),'arena-1');
});

test('only the first departure from a full room notifies the lobby',async()=>{
  const requests=[],tasks=[];
  const ROOM={idFromName:name=>name,get:id=>{
    assert.equal(id,'matchmaker');
    return {fetch:async url=>requests.push(url)};
  }};
  const room=new Crucible({id:'arena-3',waitUntil:p=>tasks.push(p)},{ROOM});
  for(let i=0;i<32;i++)room.clients.set(i,{pending:true});
  room.remove(1);room.remove(2);room.remove(1);
  await Promise.all(tasks);
  assert.deepEqual(requests,['https://arena.internal/vacant?id=arena-3']);
});

test('fullest non-full room wins across departures, ties, eviction and idle cleanup',async()=>{
  const {rooms,join,probes,restart}=matchmaking();
  await join();
  assert.equal(rooms.size,1);
  rooms.set('arena-1',32);
  assert.equal(await join(),'arena-2');
  rooms.set('arena-1',4);
  rooms.set('arena-2',6);
  assert.equal(await join(restart()),'arena-2');
  rooms.set('arena-1',7);
  assert.equal(await join(),'arena-1');
  rooms.set('arena-1',0);
  assert.equal(await join(),'arena-2');
  probes.length=0;
  assert.equal(await join(),'arena-2');
  assert.deepEqual(probes,['arena-2']);
  rooms.set('arena-2',0);
  assert.equal(await join(),'arena-1');
});

test('one unavailable room does not block the rest and is checked again',async()=>{
  const {rooms,join,offline}=matchmaking();
  await join();
  rooms.set('arena-1',22);
  offline.add('arena-1');
  assert.equal(await join(),'arena-2');
  offline.clear();
  assert.equal(await join(),'arena-1');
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

test('repeated handshake failures offer Solo once and stop automatic attempts',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let attempts=0,fallback=0,ws;
  class Socket{
    constructor(){attempts++;ws=this}
    close(){this.onclose?.()}
  }
  const link=connectRoom({suit:()=>0},{Socket,onUnavailable:()=>fallback++});
  for(const delay of [750,1500,3000]){
    ws.onerror();t.mock.timers.tick(delay);
    assert.equal(fallback,0);
  }
  ws.onerror();ws.onclose();t.mock.timers.tick(60000);
  assert.equal(attempts,4);assert.equal(fallback,1);assert(!link.ready);
  assert.equal(link.status,'ARENA UNAVAILABLE');
  link.leave();
});

function receiver(){
  return {
    dup(){return this},
    async send(data){this.state=JSON.parse(data)},
    async close(code){this.code=code},
    [Symbol.dispose](){this.disposed=true}
  };
}
async function reserve(room){
  return (await room.fetch(new Request('https://arena.internal/reserve'))).json();
}

test('a session controls only its reserved seat and disposal releases it',async t=>{
  t.mock.timers.enable({apis:['setInterval']});
  const room=new Crucible({id:'arena-1'});
  const a=receiver(),b=receiver();
  const first=await reserve(room),second=await reserve(room);
  const one=room.attach(first.id,a,false,1),two=room.attach(second.id,b,true,1);
  assert.equal(room.attach(first.id,b,false,1),null);
  assert.equal(room.attach('invalid',b,false,1),null);
  room.frame();
  assert.equal(b.state,undefined);
  two.input('{"nickname":"BASIL"}');
  room.last-=50;room.frame();
  assert.deepEqual(a.state,b.state);
  const player=s=>s.p.find(x=>x[1]===second.id);
  const start=player(a.state);
  assert.equal(start[7],'BASIL');
  two.input('[1,0,0,1.57,0,1,1,0]');
  for(let i=0;i<8;i++){room.last-=50;room.frame();await Promise.resolve()}
  assert.deepEqual(a.state,b.state);
  assert(player(a.state)[3][1]>start[3][1]);
  assert(player(a.state)[4][1]<48);
  const prev=b.state;
  one[Symbol.dispose]();one[Symbol.dispose]();
  assert(a.disposed);
  room.last-=50;room.frame();
  assert.equal(player(b.state)[6],start[6]);
  assert.equal(b.state.p.filter(p=>p[1]).length,1);
  assert(b.state.t>prev.t);
  two[Symbol.dispose]();assert.equal(room.match,null);assert(b.disposed);
  two.input('[1,0,0,1,0,1,0,0]');
  assert.equal(room.clients.size,0);
});

test('unclaimed, malformed and idle sessions expire without leaving a simulation running',async t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  const room=new Crucible({id:'arena-1'});
  const a=receiver(),b=receiver(),c=receiver();
  const abandoned=await reserve(room);
  room.attach((await reserve(room)).id,a,true,0);
  room.attach((await reserve(room)).id,b,false,0).input('{');
  assert.equal(b.code,4002);
  assert(b.disposed);
  t.mock.timers.setTime(5101);room.frame();
  assert.equal(room.attach(abandoned.id,c,false,0),null);
  assert.equal(a.code,4000);
  assert.equal(room.match,null);
  room.attach((await reserve(room)).id,c,false,0);
  t.mock.timers.setTime(28000);room.frame();
  assert.equal(c.code,4000);
  assert.equal(room.match,null);
});

test('stalled RPC receivers have bounded pending frames and never hold up the room',async t=>{
  t.mock.timers.enable({apis:['setInterval','Date'],now:100});
  const room=new Crucible({id:'arena-1'});
  const slow=receiver(),fast=receiver();
  let pending=0;
  slow.send=()=>{pending++;return new Promise(()=>{})};
  room.attach((await reserve(room)).id,slow,false,0);
  room.attach((await reserve(room)).id,fast,false,1);
  for(let i=1;i<=12;i++){
    t.mock.timers.setTime(100+50*i);room.frame();await Promise.resolve();
  }
  assert.equal(pending,8);
  const time=fast.state.t;
  t.mock.timers.setTime(5300);room.frame();
  assert.equal(slow.code,4000);
  assert(slow.disposed);assert(fast.state.t>time);
  assert.equal(room.clients.size,1);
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
  first.message(state);assert(!link.ready);
  ws.message({id:'a'});ws.message(state);assert(link.ready);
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
  const link=connectRoom({suit:()=>0},{Socket,nickname:'FROST9'});
  for(let i=0;i<2;i++){
    assert.deepEqual(ws.sent,[]);
    ws.onmessage({data:JSON.stringify({id:'player'+i})});
    assert.deepEqual(ws.sent,[{nickname:'FROST9'}]);
    ws.onclose();t.mock.timers.tick(2000)
  }
  link.leave()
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

test('one deadline across late joins, intermission, departures and a full map cycle',()=>{
  let now=1000;
  const match=createMatch(()=>now);
  const a=['a',{suit:2,nickname:'ORBIT'}],b=['b',{suit:3,nickname:'DAWN'}];
  match.roster([a]);
  const first=match.step(.05);
  assert.equal(first.left,120);
  assert.equal(first.m,0);
  for(let i=0;i<3;i++){
    const start=now;
    now=start+87321;
    match.roster([a,b]);
    const joined=match.step(.05);
    assert.deepEqual([joined.m,joined.r,joined.left],[i,i+1,33]);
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
    assert.equal(match.step(.05).nextIn,1);
    match.roster([a,b]);
    now++;
    const next=match.step(.05);
    assert.deepEqual([next.r,next.m,next.left,next.nextIn],[i+2,(i+1)%3,120,0]);
    assert.deepEqual(next.p.filter(p=>p[1]).map(p=>[p[1],p[2],p[7]]),[['a',2,'ORBIT'],['b',3,'DAWN']]);
    assert(next.p.every(p=>p[3][6]===1&&p[3][7]===0&&p[3][8]===0&&p[3][18]===2));
    assert(!next.o.length&&!next.f.length);
  }
});

test('badges stay legible at range, stack and disappear behind cover',async()=>{
  const {badgeAnchor,badgeBoxes}=await import('../src/badges.js');
  const w=640,h=310,depth=new Float32Array(w*h).fill(100);
  const far=badgeAnchor(320,150,12,30,depth,w,h);
  assert(far);
  assert.equal(badgeAnchor(320,150,12,30,depth,w,h,[{X:320,Y:150,s:80}]),undefined);
  depth.fill(2);
  assert.equal(badgeAnchor(320,150,80,5,depth,w,h),undefined);
  depth.fill(100,0,130*w);
  const helmet=badgeAnchor(320,150,80,5,depth,w,h);
  assert(helmet);
  const add=(anchor,name)=>({anchor,q:{name}});
  const labels=[add(far,'FROST123'),add(far,'STONE'),add(helmet,'GLASS'),add({x:1,y:0},'EMBER')];
  const boxes=badgeBoxes(labels,w,h);
  assert.equal(boxes.length,labels.length);
  for(const a of boxes){
    assert(a.x>=0&&a.x+a.w<=w&&a.y>=0&&a.y+a.h<=h);
    for(const b of boxes)if(a!==b)assert(a.x>=b.x+b.w||b.x>=a.x+a.w||a.y>=b.y+b.h||b.y>=a.y+a.h);
  }
});

test('online bots fill eight seats, step aside for humans and return without resetting the match',()=>{
  let now=0;
  const match=createMatch(()=>now);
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
  for(let n=1;n<=9;n++)assert.equal(check(people.slice(0,n)).r,1);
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
