import test from 'node:test';
import assert from 'node:assert/strict';
import {connectRoom,endpoint} from '../src/room.js';
import worker,{createMatch,Crucible} from '../arena-build/arena.mjs';

test('device, query and region cannot select a different arena',async()=>{
  const seen=[];
  const ROOM={idFromName:name=>name,get:id=>({fetch(){seen.push(id)}})};
  for(const query of ['?suit=0','?room=elsewhere&suit=2']){
    const req=new Request('https://arena.example/ws'+query,{headers:{Upgrade:'websocket',Origin:'https://riftburn.tsilva.eu'}});
    await worker.fetch(req,{ROOM});
    req.headers.set('Origin','https://other.example');
    assert.equal(worker.fetch(req,{ROOM}).status,403);
  }
  assert.deepEqual(seen,['the-crucible','the-crucible']);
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
