import test from 'node:test';
import assert from 'node:assert/strict';
import {connectRoom,endpoint} from '../src/room.js';
import worker,{createMatch,Crucible} from '../arena-build/arena.mjs';

test('only the matchmaker can select an arena or inspect its occupancy',async()=>{
  const seen=[];
  const ROOM={idFromName:name=>name,get:id=>({fetch(){seen.push(id)}})};
  for(const query of ['?suit=0','?room=elsewhere&suit=2']){
    const req=new Request('https://arena.example/ws'+query,{headers:{Upgrade:'websocket',Origin:'https://riftburn.tsilva.eu'}});
    await worker.fetch(req,{ROOM});
    req.headers.set('Origin','https://other.example');
    assert.equal(worker.fetch(req,{ROOM}).status,403);
  }
  for(const path of ['/count','/play']){
    assert.equal(worker.fetch(new Request('https://arena.example'+path),{ROOM}).status,404);
  }
  assert.deepEqual(seen,['matchmaker','matchmaker']);
  assert.deepEqual(await worker.fetch(new Request('https://arena.example/health'),{ROOM}).json(),
    {arenas:10,capacity:32,protocol:1});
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
        assert.equal(path,'/play');
        assert.equal(new URL(input.url).search,'?join=1&suit=2');
        assert.equal(input.headers.get('Upgrade'),'websocket');
        await new Promise(resolve=>setImmediate(resolve));
        assert(rooms.get(name)<32);
        rooms.set(name,rooms.get(name)+1);
        return name;
      }};
    }
  };
  const restart=()=>new Crucible({storage},{ROOM});
  const lobby=restart();
  const join=(target=lobby)=>target.fetch(new Request('https://arena.example/ws?join=1&suit=2',
    {headers:{Upgrade:'websocket'}}));
  return {rooms,probes,join,restart,offline};
}

test('simultaneous arrivals fill ten independent rooms, reserving each slot once',async t=>{
  const {join,rooms,probes}=matchmaking();
  assert.equal(rooms.size,0);
  const first=Array.from({length:31},()=>join());
  await new Promise(resolve=>setImmediate(resolve));
  const overlap=Array.from({length:289},()=>join());
  const results=await Promise.all([...first,...overlap]);
  assert.deepEqual(results,Array.from({length:320},(_,i)=>'arena-'+(1+Math.floor(i/32))));
  assert.deepEqual([...rooms.values()],Array(10).fill(32));
  assert.deepEqual(probes,['arena-1']);
  // Node's Response cannot represent a WebSocket upgrade.
  const original=globalThis.WebSocketPair,events=[];
  globalThis.WebSocketPair=class{constructor(){
    return [{},{accept(){},send(data){events.push(JSON.parse(data))},close(code){events.push(code)}}];
  }};
  t.after(()=>{if(original)globalThis.WebSocketPair=original;else delete globalThis.WebSocketPair});
  t.mock.method(globalThis,'Response',function(body,init){return init});
  assert.equal((await join()).status,101);
  assert.deepEqual(events,[{full:true},4001]);
  assert.equal(rooms.size,10);
  rooms.set('arena-9',31);
  assert.equal(await join(),'arena-9');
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
  const link=connectRoom({suit:()=>0,receive:()=>true},{Socket});
  for(const ms of [750,1500,3000,6000,10000,10000]){
    const last=socket;
    socket.message({full:true});
    assert.equal(link.status,'ALL ARENAS FULL');
    t.mock.timers.tick(ms);
    assert.notEqual(last,socket);
  }
  socket.message({id:'player'});socket.message({p:[]});
  assert(link.ready);assert.equal(link.status,'');
  link.leave();
});

test('one simulation accepts controls, survives the first departure and resets when empty',()=>{
  const room=new Crucible();
  const a={send(data){this.state=JSON.parse(data)}},b={...a};
  room.match=createMatch();room.last=Date.now()-50;
  for(const [ws,id] of [[a,'a'],[b,'b']])room.clients.set(ws,{id,suit:1,last:Date.now()});
  room.sync();room.frame();
  assert.deepEqual(a.state,b.state);
  const player=s=>s.p.find(x=>x[1]==='b');
  const start=player(a.state);
  room.match.input('b',[1,0,0,1.57,0,1,1,0]);
  for(let i=0;i<8;i++){room.last-=50;room.frame()}
  assert.deepEqual(a.state,b.state);
  assert(player(a.state)[3][1]>start[3][1]);
  assert(player(a.state)[4][1]<48);
  const prev=b.state;
  room.remove(a);room.last-=50;room.frame();
  assert.equal(player(b.state)[6],start[6]);
  assert.equal(b.state.p.filter(p=>p[1]).length,1);
  assert(b.state.t>prev.t);
  room.remove(b);assert.equal(room.match,null);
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
