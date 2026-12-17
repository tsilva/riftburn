import {DurableObject,RpcTarget} from 'cloudflare:workers';

// The build inlines the same rules as Solo Match without the rendering loop.
export function createMatch(now=Date.now){
  const gold='#ffb549',fire='#ff4a21',sound=()=>{};
  // GAME_SIMULATION
  // Use a neutral listener for spatial effects. Every human is remote.
  me={x:N/2,y:N/2};room={};
  // Wall time drives the deadline even when physics has to skip a slow frame.
  let deadline;
  function begin(time){
    resetArena();
    deadline=time+roundSeconds*1000;
  }
  return {
    roster(peers){
      arena.roster(null,peers);
      if(!roundId)begin(now());
    },
    input:arena.input,
    step(elapsed){
      const time=now();
      if(time>=deadline+breakSeconds*1000){
        begin(time);
      }else if(time>=deadline){
        if(!nextIn)finishArena();
        nextIn=Math.ceil((deadline+breakSeconds*1000-time)/1000);
      }else{
        secondsLeft=Math.ceil((deadline-time)/1000);
        for(let t=Math.min(.12,elapsed);t>0;t-=1/90)tick(Math.min(t,1/90));
      }
      return arena.snapshot();
    }
  };
}

const capacity=32,arenaCount=10;
const lobby='matchmaker';
const names=Array.from({length:arenaCount},(_,i)=>'arena-'+(i+1));

function full(){
  const [client,ws]=Object.values(new WebSocketPair());
  ws.accept();
  ws.send('{"full":true}');ws.close(4001);
  return new Response(null,{status:101,webSocket:client});
}

// The lobby only reserves seats. It never holds a player's RPC session.
class Matchmaker {
  constructor(storage,namespace){
    this.storage=storage;
    this.fullUntil=new Map();
    this.revision=0;
    this.ids=names.map(name=>namespace.idFromName(name));
    this.rooms=this.ids.map(id=>()=>namespace.get(id));
    this.admissions=new Set();
  }
  vacant(id){
    const i=this.ids.findIndex(key=>key.toString()===id);
    if(i<0)return;
    this.revision++;
    this.fullUntil.delete(i);
  }
  async census(){
    // Let earlier reservations reach their rooms before asking for live counts.
    // Simultaneous joins share this read and reserve seats synchronously below.
    await Promise.allSettled([...this.admissions]);
    const active=await this.storage.get('active')??[];
    const counts=names.map(()=>0);
    // An unreachable room still owns its seats. Skip it for this batch and
    // check it again on the next join instead of blocking every other arena.
    const now=Date.now(),revision=this.revision;
    const results=await Promise.allSettled(active.map(async i=>{
      // Only a full room can be skipped without ranking partial rooms by
      // stale counts. A vacancy clears the hint. Expiry covers lost notices.
      if(this.fullUntil.get(i)>now){counts[i]=capacity;return}
      const reply=await this.rooms[i]().fetch('https://arena.internal/count');
      if(!reply.ok)throw Error('Arena unavailable');
      const count=await reply.json();
      if(!Number.isInteger(count)||count<0||count>capacity)throw Error('Invalid occupancy');
      counts[i]=count;
      if(count===capacity&&this.revision===revision)this.fullUntil.set(i,now+5000);
    }));
    results.forEach((result,j)=>{
      if(result.status==='rejected')counts[active[j]]=capacity;
    });
    const occupied=active.filter(i=>counts[i]);
    if(occupied.length!==active.length)await this.storage.put('active',occupied);
    return {counts,occupied,unreachable:results.some(r=>r.status==='rejected')};
  }
  async join(attempt=0){
    this.reading??=this.census().finally(()=>{this.reading=null});
    const batch=await this.reading;
    const {counts,occupied}=batch;
    let best=-1;
    for(let i=0;i<counts.length;i++){
      if(counts[i]<capacity&&(best<0||counts[i]>counts[best]))best=i;
    }
    if(best<0)return new Response(null,{status:batch.unreachable?503:409});
    if(counts[best]++===0){
      occupied.push(best);
      // Persist before forwarding, including other joins in this batch.
      batch.saved=this.storage.put('active',[...occupied]);
    }
    const admission=this.reserve(best,batch.saved);
    this.admissions.add(admission);
    let response;
    try{response=await admission}finally{this.admissions.delete(admission)}
    // A cold lobby can discover an already occupied room while reserving.
    // Only the census can declare all arenas full. Release this admission
    // before repeating it, since the next census waits for earlier arrivals.
    if(response.status!==409)return response;
    // Allow a final census even after discovering ten occupied rooms.
    if(attempt>=arenaCount)return new Response(null,{status:503});
    return this.join(attempt+1);
  }
  async reserve(i,saved){
    await saved;
    return this.rooms[i]().fetch('https://arena.internal/reserve');
  }
}

// One callback per browser. The room retains a duplicate only while the
// player occupies a seat. Never let a delayed frame precede the handshake.
class Browser extends RpcTarget {
  constructor(ws){super();this.ws=ws}
  send(state){
    if(!this.ready)return;
    if(this.ws.bufferedAmount>256*1024)throw Error('Slow client');
    this.ws.send(state);
  }
  close(code){try{this.ws.close(code)}catch{}}
}

// Calls on this returned target share the original attach() RPC session.
// Its identity is fixed by the reservation, never by browser input.
class Player extends RpcTarget {
  constructor(room,id){super();this.room=room;this.id=id}
  input(data){this.room.control(this.id,data)}
  [Symbol.dispose](){this.room.remove(this.id)}
}

async function connect(params,rooms){
  const reservation=await rooms.get(rooms.idFromName(lobby)).fetch('https://arena.internal/match');
  if(reservation.status===409)return full();
  if(!reservation.ok)return new Response(null,{status:503});
  const {room,id}=await reservation.json();
  const target=rooms.get(rooms.idFromString(room));
  const [client,ws]=Object.values(new WebSocketPair());
  const browser=new Browser(ws);
  let pending=params.get('join')==='1';
  const suit=Number(params.get('suit'));
  const session=await target.attach(id,browser,pending,[0,1,2,3].includes(suit)?suit:0);
  if(!session)return new Response(null,{status:503});
  ws.accept();
  let closed=false,last=-Infinity,inFlight=0;
  function finish(code){
    if(closed)return;
    closed=true;
    browser.close(code);
    session[Symbol.dispose]();
  }
  ws.addEventListener('close',()=>finish(1000));
  ws.addEventListener('error',()=>finish(4000));
  ws.addEventListener('message',({data})=>{
    if(closed)return;
    if(typeof data!=='string'||data.length>180)return finish(4002);
    const now=Date.now();
    if(now-last<15)return;
    if(inFlight>=16)return finish(4000);
    if(!pending)last=now;
    pending=false;
    inFlight++;
    session.input(data).then(()=>inFlight--,()=>finish(4000));
  });
  ws.send(JSON.stringify({id}));
  browser.ready=true;
  return new Response(null,{status:101,webSocket:client});
}

export default {
  fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==='/health')return Response.json({arenas:arenaCount,capacity,protocol:1,transport:'rpc'},{headers:{'Cache-Control':'no-store'}});
    if(url.pathname!=='/ws')return new Response(null,{status:404});
    const origin=request.headers.get('Origin');
    if(origin&&origin!=='https://riftburn.tsilva.eu')return new Response(null,{status:403});
    if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')
      return new Response(null,{status:426});
    return connect(url.searchParams,env.ROOM).catch(()=>new Response(null,{status:503}));
  }
};

export class Crucible extends DurableObject {
  clients=new Map();
  sync(){
    if(this.clients.size){
      const active=[...this.clients.values()].filter(p=>!p.pending);
      if(active.length)this.match.roster(active.map(p=>[p.id,{suit:p.suit,nickname:p.nickname,random:p.random}]));
    }else{
      clearInterval(this.timer);
      this.match=null;
    }
  }
  remove(id,code=1000){
    const c=this.clients.get(id);
    if(!c)return;
    this.clients.delete(id);
    if(this.clients.size===capacity-1){
      // Only the first departure from a full room needs to wake the lobby.
      const rooms=this.env.ROOM;
      const lobbyStub=rooms.get(rooms.idFromName(lobby));
      this.ctx.waitUntil(lobbyStub.fetch('https://arena.internal/vacant?id='+this.ctx.id)
        .catch(()=>{}));
    }
    if(c.browser){
      const browser=c.browser;
      if(code!==1000)browser.close(code).catch(()=>{});
      browser[Symbol.dispose]();
    }
    this.sync();
  }
  frame(){
    const now=Date.now();
    for(const [id,c] of this.clients)if(now-c.last>(c.pending?5000:22000))this.remove(id,4000);
    if(!this.clients.size)return;
    if(![...this.clients.values()].some(p=>!p.pending))return;
    const state=JSON.stringify(this.match.step((now-this.last)/1000));
    this.last=now;
    for(const [id,c] of this.clients){
      if(c.pending)continue;
      // Drop obsolete frames for a slow receiver without blocking the room.
      if(c.inFlight>=8){
        if(now-c.delivered>5000)this.remove(id,4000);
        continue;
      }
      c.inFlight++;
      c.browser.send(state).then(()=>{
        c.inFlight--;c.delivered=Date.now();
      },()=>this.remove(id,4000));
    }
  }
  attach(id,browser,pending,suit){
    const c=this.clients.get(id);
    if(!c||c.browser||Date.now()-c.last>5000)return null;
    c.browser=browser.dup();
    c.pending=pending;c.suit=suit;c.inFlight=0;c.delivered=c.last=Date.now();
    if(!pending)this.sync();
    return new Player(this,id);
  }
  control(id,data){
    const c=this.clients.get(id);
    if(!c?.browser)return;
    let command;
    try{command=JSON.parse(data)}catch{return this.remove(id,4002)}
    c.last=Date.now();
    if(c.pending){
      c.nickname=command?.nickname;
      c.random=command?.random===true;
      c.pending=false;c.delivered=c.last;this.sync();return
    }
    this.match.input(id,command);
  }
  fetch(request){
    const url=new URL(request.url),path=url.pathname;
    if(path==='/vacant'){
      this.lobby?.vacant(url.searchParams.get('id'));
      return new Response(null,{status:204});
    }
    if(path==='/match'){
      this.lobby??=new Matchmaker(this.ctx.storage,this.env.ROOM);
      return this.lobby.join();
    }
    if(path==='/count')return Response.json(this.clients.size);
    if(path!=='/reserve')return new Response(null,{status:404});
    if(this.clients.size>=capacity)return new Response(null,{status:409});
    const id=crypto.randomUUID();
    this.clients.set(id,{id,pending:true,last:Date.now()});
    if(!this.match){
      this.match=createMatch();this.last=Date.now();
      this.timer=setInterval(()=>this.frame(),50);
    }
    return Response.json({room:this.ctx.id.toString(),id});
  }
}
