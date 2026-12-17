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

// Only the lobby handles public upgrades. Each room runs its own clock and
// simulation. Keep just the set of rooms worth checking across lobby evictions.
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
    // Let earlier upgrades reach their rooms before asking for live counts.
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
  async join(request){
    this.reading??=this.census().finally(()=>{this.reading=null});
    const batch=await this.reading;
    const {counts,occupied}=batch;
    let best=-1;
    for(let i=0;i<counts.length;i++){
      if(counts[i]<capacity&&(best<0||counts[i]>counts[best]))best=i;
    }
    if(best<0)return batch.unreachable?new Response(null,{status:503}):full();
    if(counts[best]++===0){
      occupied.push(best);
      // Persist before forwarding, including other joins in this batch.
      batch.saved=this.storage.put('active',[...occupied]);
    }
    const admission=this.forward(best,request,batch.saved);
    this.admissions.add(admission);
    try{return await admission}finally{this.admissions.delete(admission)}
  }
  async forward(i,request,saved){
    await saved;
    const url=new URL(request.url);
    url.pathname='/play';
    return this.rooms[i]().fetch(new Request(url,request));
  }
}

export default {
  fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==='/health')return Response.json({arenas:arenaCount,capacity,protocol:1},{headers:{'Cache-Control':'no-store'}});
    if(url.pathname!=='/ws')return new Response(null,{status:404});
    const origin=request.headers.get('Origin');
    if(origin&&origin!=='https://riftburn.tsilva.eu')return new Response(null,{status:403});
    if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')
      return new Response(null,{status:426});
    return env.ROOM.get(env.ROOM.idFromName(lobby)).fetch(request);
  }
};

export class Crucible {
  constructor(ctx,env){
    this.ctx=ctx;this.env=env;
  }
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
  remove(ws,code=1000){
    if(!this.clients.delete(ws))return;
    if(this.clients.size===capacity-1){
      // Only the first departure from a full room needs to wake the lobby.
      const rooms=this.env.ROOM;
      const lobbyStub=rooms.get(rooms.idFromName(lobby));
      this.ctx.waitUntil(lobbyStub.fetch('https://arena.internal/vacant?id='+this.ctx.id)
        .catch(()=>{}));
    }
    try{ws.close(code)}catch{}
    this.sync();
  }
  frame(){
    const now=Date.now();
    for(const [ws,c] of this.clients)if(now-c.last>(c.pending?5000:22000))this.remove(ws,4000);
    if(!this.clients.size)return;
    if(![...this.clients.values()].some(p=>!p.pending))return;
    const state=JSON.stringify(this.match.step((now-this.last)/1000));
    this.last=now;
    for(const [ws,c] of this.clients){
      if(c.pending)continue;
      try{ws.send(state)}catch{this.remove(ws)}
    }
  }
  fetch(request){
    const url=new URL(request.url),path=url.pathname;
    if(path==='/vacant'){
      this.lobby?.vacant(url.searchParams.get('id'));
      return new Response(null,{status:204});
    }
    if(path==='/ws'){
      this.lobby??=new Matchmaker(this.ctx.storage,this.env.ROOM);
      return this.lobby.join(request);
    }
    if(path==='/count')return Response.json(this.clients.size);
    if(path!=='/play')return new Response(null,{status:404});
    if(this.clients.size>=capacity)return full();
    const [client,ws]=Object.values(new WebSocketPair());
    const response=new Response(null,{status:101,webSocket:client});
    ws.accept();
    const params=new URL(request.url).searchParams,suit=Number(params.get('suit'));
    const c={id:crypto.randomUUID(),pending:params.get('join')==='1',suit:[0,1,2,3].includes(suit)?suit:0,last:Date.now(),input:0};
    this.clients.set(ws,c);
    if(!this.match){
      this.match=createMatch();this.last=c.last;
      this.timer=setInterval(()=>this.frame(),50);
    }
    if(!c.pending)this.sync();
    ws.addEventListener('message',({data})=>{
      if(!this.clients.has(ws))return;
      if(typeof data!=='string'||data.length>180)return this.remove(ws,4002);
      const now=Date.now();
      if(now-c.input<15)return;
      c.last=c.input=now;
      let command;
      try{command=JSON.parse(data)}catch{return this.remove(ws,4002)}
      if(c.pending){
        c.nickname=command?.nickname;
        c.random=command?.random===true;
        c.pending=false;c.input=0;this.sync();return
      }
      this.match.input(c.id,command);
    });
    for(const event of ['close','error'])ws.addEventListener(event,()=>this.remove(ws));
    ws.send(JSON.stringify({id:c.id}));
    return response;
  }
}
