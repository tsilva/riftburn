import {DurableObject,RpcTarget} from 'cloudflare:workers';

// NICKNAME_POLICY

// The build inlines the same rules as Solo Match without the rendering loop.
export function createMatch(now=Date.now,onFinish=()=>{},publicArena=false,scoreFloor=()=>0,roomIndex=0){
  const gold='#ffb549',fire='#ff4a21',sound=()=>{};
  // GAME_SIMULATION
  // Use a neutral listener for spatial effects. Every human is remote.
  me={x:N/2,y:N/2};room={privateMatch:!publicArena};
  const openingMap=publicArena?undefined:floor(rand()*layouts.length);
  const visitors=publicArena?pilotVisits(roomIndex):null;
  const period=(roundSeconds+breakSeconds)*1000;
  // Wall time drives the deadline even when physics has to skip a slow frame.
  let deadline,mixed=false;
  function begin(time,map,elapsed=0){
    resetArena(map,elapsed);
    for(const p of players)if(aiPilot(p))p.idleMs=0;
    mixed=false;
    deadline=time+roundSeconds*1000;
  }
  function advance(time,elapsed){
    secondsLeft=Math.ceil((deadline-time)/1000);
    visitors?.update(time,elapsed,scoreFloor());
    // A single bot-active interval makes the entire round mixed.
    if(players.some(p=>!p.peer||aiPilot(p)))mixed=true;
    for(let t=Math.min(.12,elapsed);t>0;t-=1/90)tick(Math.min(t,1/90));
  }
  function publicRound(time){
    // Stagger rooms and keep the rotation anchored to wall time across
    // disposals, including joins during the five-second results screen.
    const offset=floor(roomIndex*period/arenaCount);
    const round=floor((time+offset)/period);
    const start=round*period-offset;
    const map=(round+roomIndex)%layouts.length;
    return {start,map}
  }
  function open({start,map},end,peers,saved){
    // Never replay combat already counted on the last live scoreboard.
    const resume=saved?.start===start;
    const duration=resume?0:min(5000,end-start);
    if(peers.length>1||!duration){
      begin(start,map,(end-start)/1000);
      if(resume)visitors.seedScores(start,end,saved);
      return
    }
    // Reserve the player's seat, but keep them out of combat and loot
    // collection until the same 20 Hz simulation reaches the join time.
    const index=players.findIndex(p=>p.peer===peers[0][0]);
    const [entrant]=players.splice(index,1);
    begin(start,map,(end-duration-start)/1000);
    visitors.seedScores(start,end-duration);
    for(let t=0;t<duration;){
      const step=min(50,duration-t);
      t+=step;
      advance(end-duration+t,step/1000)
    }
    players.splice(index,0,entrant);
    spawn(entrant)
  }
  return {
    pilotScores(){
      return {start:deadline-roundSeconds*1000,closedAt:min(now(),deadline),
        scores:players.filter(aiPilot).map(p=>[p.peer,[p.kills,p.deaths,p.idleMs??0]])}
    },
    roster(peers,saved){
      const time=now();
      if(visitors){
        const round=publicRound(time);
        // Freeze the roster alongside the scores during intermission.
        const end=min(time,round.start+roundSeconds*1000);
        visitors.roster(peers,end);
        if(!roundId&&peers.length)open(round,end,peers,saved)
      }else{
        arena.roster(null,peers);
        if(!roundId&&peers.length)begin(time,openingMap)
      }
    },
    input:arena.input,
    step(elapsed,waiting=false){
      const time=now();
      if(waiting){
        deadline=time+roundSeconds*1000;
        return arena.snapshot()
      }
      if(time>=deadline&&!nextIn){
        finishArena();
        const scores=topFive([],players.filter(p=>p.peer&&!aiPilot(p)&&p.kills>0))
          .map(({name,kills,id,suit,color})=>scoreFields({name,kills,suit:id,color,avatar:suit}));
        if(scores.length)onFinish(scores,mixed?'mixed':'players');
      }
      if(time>=deadline+breakSeconds*1000){
        if(visitors){
          const {start,map}=publicRound(time);
          begin(start,map,min(roundSeconds,(time-start)/1000));
          if(time>=deadline)finishArena()
        }else begin(time);
      }else if(time<deadline)advance(time,elapsed);
      if(time>=deadline){
        nextIn=Math.ceil((deadline+breakSeconds*1000-time)/1000);
      }
      return arena.snapshot();
    }
  };
}

const avatarCount=__AVATAR_COUNT__;
const capacity=20,privateCapacity=32,arenaCount=10;
const lobby='matchmaker';
// Share duration across independent simulations. The first public pair and
// first party land together even on a quiet day. No host exceeds 72 seats.
const privateKeys='ABCDEFGH',privateSlots=privateKeys.length;
const privateHosts=[0,1,2,3,5,5,6,6];
const publicHost=i=>Math.floor(i/2);
function host(rooms,n){
  return rooms.get(rooms.idFromName('games-'+n));
}
function privateRoom(rooms,index){
  return host(rooms,privateHosts[index]);
}

// Tied frags preserve existing records, then roster order within a round.
// Live match standings have a separate tie-break.
function topFive(previous,round){
  const sorted=previous.concat(round).sort((a,b)=>b.kills-a.kills);
  return sorted.filter((row,i)=>sorted.findIndex(r=>r.name===row.name)===i).slice(0,5);
}

// Use the last occupied place on the title screen, including a partial board.
function lowestScore(rows){
  const scores=rows.filter(row=>allowedName(row.name)&&Number.isInteger(row.kills)&&row.kills>0);
  return scores.length?Math.min(...scores.map(row=>row.kills)):0
}

// Older records and in-flight rounds can still include deaths.
function scoreFields({name,kills,suit,color,avatar}){
  const row={name,kills,suit};
  if(color!==undefined)row.color=color;
  if(avatar>=4)row.avatar=avatar;
  return row;
}

async function highScores(url,rooms,ctx){
  // Three allowlisted public paths, independent of query and cookies.
  const key=url.origin+url.pathname;
  const category=url.pathname.split('/')[2];
  const cache=globalThis.caches?.default;
  const hit=await cache?.match(key).catch(()=>null);
  if(hit)return hit;
  const scores=await rooms.get(rooms.idFromName(lobby)).readScores(category);
  const response=Response.json(scores,{headers:{
    'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=60'
  }});
  if(cache)ctx.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
  return response;
}

function full(reason,protocol){
  const [client,ws]=Object.values(new WebSocketPair());
  ws.accept();
  ws.send(JSON.stringify({full:true,reason}));ws.close(4001);
  return new Response(null,{status:101,webSocket:client,headers:protocol?{'Sec-WebSocket-Protocol':protocol}:{}});
}

// The lobby never holds a player's RPC session.
class Matchmaker {
  constructor(storage,namespace){
    this.storage=storage;
    this.fullUntil=new Map();
    this.revision=0;
    this.namespace=namespace;
    this.admissions=new Set();
  }
  vacant(i){
    this.revision++;
    this.fullUntil.delete(i);
  }
  async census(){
    // Let earlier reservations reach their rooms before asking for live counts.
    // Simultaneous joins share this read and reserve seats synchronously below.
    await Promise.allSettled([...this.admissions]);
    const active=this.active??=await this.storage.get('active')??[];
    // Load once per cold lobby. A missing score read must not block a join.
    if(this.floor==null){
      try{
        const rows=await this.storage.get('highScores');
        this.floor??=lowestScore(rows??[])
      }catch{console.warn('High scores unavailable')}
    }
    const counts=Array(arenaCount).fill(0);
    const now=Date.now(),revision=this.revision;
    // One probe per host, even if both rooms need a live count.
    const probes=new Set();
    for(const i of active){
      if(this.fullUntil.get(i)>now)counts[i]=capacity;
      else probes.add(publicHost(i));
    }
    const results=await Promise.allSettled([...probes].map(async n=>{
      // Skip both rooms on an unreachable host for just this census.
      const indices=[2*n,2*n+1];
      for(const i of indices)counts[i]=capacity;
      const reply=await host(this.namespace,n).fetch('https://arena.internal/count');
      if(!reply.ok)throw Error('Arena unavailable');
      const pair=await reply.json();
      if(!Array.isArray(pair)||pair.length!==2||!pair.every(c=>Number.isInteger(c)&&c>=0&&c<=capacity))
        throw Error('Invalid occupancy');
      for(const i of indices){
        counts[i]=pair[i%2];
        if(counts[i]!==capacity)this.fullUntil.delete(i);
        else if(this.revision===revision)this.fullUntil.set(i,now+5000);
      }
    }));
    const occupied=counts.flatMap((count,i)=>count?[i]:[]);
    if(occupied.length!==active.length||occupied.some(i=>!active.includes(i)))await this.save(occupied);
    return {counts,occupied,unreachable:results.some(r=>r.status==='rejected')};
  }
  async save(occupied){
    const active=[...occupied];
    await this.storage.put('active',active);
    this.active=active;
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
      batch.saved=this.save(occupied);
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
    return host(this.namespace,publicHost(i)).fetch('https://arena.internal/reserve',{
      headers:{'X-Room':String(i),'X-Score-Floor':String(this.floor??0)}
    });
  }
}

// Return the room's upgrade unchanged. The public Worker never handles
// snapshots, and the seat lives as long as this primary socket.
async function connect(params,rooms){
  const reservation=await rooms.get(rooms.idFromName(lobby)).fetch('https://arena.internal/match');
  if(reservation.status===409)return full();
  if(!reservation.ok)return new Response(null,{status:503});
  const {room,id}=await reservation.json();
  const target=host(rooms,publicHost(room));
  const query=new URLSearchParams({id,room,join:params.get('join')==='1'?'1':'0',suit:params.get('suit')||'0'});
  return target.fetch('https://arena.internal/play?'+query,{headers:{Upgrade:'websocket'}});
}

// A separate bounded pool keeps private rooms out of matchmaking and high scores.
// Persist only code digests and slot numbers across directory eviction.
async function friends(request,rooms,url){
  // Carry the invitation in the upgrade headers, outside URLs and snapshots.
  const protocol=request.headers.get('Sec-WebSocket-Protocol');
  const action=url.searchParams.get('action')||'legacy';
  const valid=action==='legacy'?/^riftburn-[A-HJ-NP-Z2-9]{8}$/:
    /^(create|join)$/.test(action)?/^riftburn-[A-HJ-NP-Z2-9]{16}$/:null;
  if(!valid?.test(protocol))return new Response(null,{status:400});
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(protocol));
  const code=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  const watch=url.searchParams.get('watch')==='1';
  const directory=rooms.get(rooms.idFromName('friends-directory'));
  const seat=await directory.findSeat(code,watch,action);
  if(seat.reason)return full(seat.reason,protocol);
  const query=new URLSearchParams({id:seat.id,room:privateKeys[seat.index],join:'1',suit:url.searchParams.get('suit')||'0'});
  return privateRoom(rooms,seat.index).fetch('https://arena.internal/play?'+query,
    {headers:{Upgrade:'websocket','Sec-WebSocket-Protocol':protocol}});
}

// Only the low-volume input channel uses RPC. Closing this target must
// never evict a player or interrupt the room's snapshot stream.
class Controls extends RpcTarget {
  constructor(room,id){super();this.room=room;this.id=id}
  input(data){return this.room.control(this.id,data,true)}
}

function inputs(rooms){
  const [client,ws]=Object.values(new WebSocketPair());
  ws.accept();
  let session,connecting=false,closed=false,last=-Infinity,inFlight=0,count=0;
  let timer=setTimeout(()=>finish(4000),5000);
  // A stranded input socket must not pin an empty host through its RPC
  // target. Check at the idle deadline, without a timer reset per control.
  function expire(){
    const remaining=22000-(Date.now()-last);
    if(remaining<=0)finish(4000);
    else timer=setTimeout(expire,remaining);
  }
  function finish(code){
    if(closed)return;
    closed=true;clearTimeout(timer);
    try{ws.close(code)}catch{}
    session?.[Symbol.dispose]();
  }
  ws.addEventListener('close',()=>finish(1000));
  ws.addEventListener('error',()=>finish(4000));
  ws.addEventListener('message',async({data})=>{
    if(closed)return;
    if(typeof data!=='string'||data.length>180)return finish(4002);
    try{
      if(!session){
        // The private seat key is sent only in a frame, never in a URL
        // or a shared game snapshot. An input socket cannot reserve a seat.
        if(connecting||!/^[0-9A-H]:[a-f0-9-]{36}$/.test(data))return finish(4002);
        connecting=true;
        const index=privateKeys.indexOf(data[0]);
        const room=index<0?host(rooms,publicHost(Number(data[0]))):privateRoom(rooms,index);
        const target=await room.attachInput(data);
        if(!target)return finish(4002);
        if(closed){target[Symbol.dispose]();return}
        session=target;clearTimeout(timer);timer=setTimeout(expire,22000);
        ws.send('ready');return;
      }
      const now=Date.now();
      if(now-last<15)return;
      if(inFlight>=16||++count>1024)return finish(4000);
      last=now;inFlight++;
      const accepted=await session.input(data);
      inFlight--;
      if(!accepted)finish(4000);
    }catch{finish(4000)}
  });
  return new Response(null,{status:101,webSocket:client});
}

export default {
  fetch(request,env,ctx){
    const url=new URL(request.url);
    if(['/scores','/scores/mixed','/scores/players'].includes(url.pathname)&&request.method==='GET'){
      return highScores(url,env.ROOM,ctx).catch(()=>new Response(null,{status:503,headers:{'Cache-Control':'no-store'}}));
    }
    if(url.pathname==='/health')return Response.json({arenas:arenaCount,capacity,protocol:1,transport:'split'},{headers:{'Cache-Control':'no-store'}});
    if(!['/ws','/input','/friends'].includes(url.pathname))return new Response(null,{status:404});
    const origin=request.headers.get('Origin');
    if(origin&&origin!=='https://riftburn.tsilva.eu')return new Response(null,{status:403});
    if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')
      return new Response(null,{status:426});
    if(url.pathname==='/input')return inputs(env.ROOM);
    if(url.pathname==='/friends')return friends(request,env.ROOM,url).catch(()=>new Response(null,{status:503}));
    return connect(url.searchParams,env.ROOM).catch(()=>new Response(null,{status:503}));
  }
};

export class Crucible extends DurableObject {
  rooms=new Map();
  room(key){
    if(!this.rooms.has(key)){
      const room=new Arena(this.ctx,this.env,()=>this.rooms.delete(key));
      this.rooms.set(key,room);
    }
    return this.rooms.get(key);
  }
  attachInput(key){return this.rooms.get(key[0])?.attachInput(key)??null}
  occupied(index){return !!this.rooms.get(privateKeys[index])?.clients.size}
  reservePrivate(watch,index,code,action){
    const key=privateKeys[index];
    if(!this.rooms.has(key)&&(watch||action==='join'))return {reason:'NO PLAYERS'};
    return this.room(key).reservePrivate(watch,index,code,action);
  }
  async slots(){
    return [...(this.directory??=await this.ctx.storage.get('friends')??[])];
  }
  async saveSlots(slots){
    await this.ctx.storage.put('friends',slots);
    this.directory=slots;
  }
  // Serialize releases with reservations, including across asynchronous RPCs.
  inDirectory(operation){
    const result=(this.queue??Promise.resolve()).then(operation);
    this.queue=result.catch(()=>{});
    return result;
  }
  releaseRoom(index,code){
    return this.inDirectory(async()=>{
      const slots=await this.slots();
      if(slots?.[index]!==code||await privateRoom(this.env.ROOM,index).occupied(index))return;
      slots[index]=null;
      await this.saveSlots(slots);
    });
  }
  findSeat(code,watch,action='legacy'){
    return this.inDirectory(async()=>{
      const slots=await this.slots();
      let index=slots.indexOf(code);
      if(index<0){
        if(watch||action==='join')return {reason:'NO PLAYERS'};
        index=slots.indexOf(null);
        if(index<0&&slots.length<privateSlots)index=slots.length;
        if(index<0){
          // Recover slots after a lost release notification or object restart.
          const busy=await Promise.all(slots.map((_,i)=>privateRoom(this.env.ROOM,i).occupied(i)));
          index=busy.indexOf(false);
          if(index<0)return {reason:'ROOMS BUSY'};
        }
        slots[index]=code;
        await this.saveSlots(slots);
      }else if(action==='create')return {reason:'ROOMS BUSY'};
      const seat=await privateRoom(this.env.ROOM,index).reservePrivate(watch,index,code,action);
      return {index,...seat};
    });
  }
  async readScores(category){
    if(category!==undefined&&!['mixed','players'].includes(category))throw Error('Unknown score category');
    const rows=await this.ctx.storage.get(category?'highScores/'+category:'highScores')??[];
    return rows.filter(row=>allowedName(row.name)).map(scoreFields);
  }
  async recordScores(round,category){
    // Only arena objects call this RPC. No public submission endpoint.
    const floor=await this.ctx.storage.transaction(async tx=>{
      let overall;
      const keys=['highScores'];
      if(category==='mixed'||category==='players')keys.push('highScores/'+category);
      for(const key of keys){
        const previous=await tx.get(key)??[];
        const clean=row=>allowedName(row.name);
        const scores=topFive(previous.filter(clean),round.filter(clean));
        if(key==='highScores')overall=lowestScore(scores);
        if(scores.length!==previous.length||scores.some((row,i)=>row!==previous[i]))await tx.put(key,scores.map(scoreFields));
      }
      return overall;
    });
    if(this.lobby)this.lobby.floor=floor;
    return floor;
  }
  fetch(request){
    const url=new URL(request.url),path=url.pathname;
    if(path==='/vacant'){
      this.lobby?.vacant(Number(url.searchParams.get('room')));
      return new Response(null,{status:204});
    }
    if(path==='/match'){
      this.lobby??=new Matchmaker(this.ctx.storage,this.env.ROOM);
      return this.lobby.join();
    }
    if(path==='/play'){
      const room=this.rooms.get(url.searchParams.get('room'));
      return room?.play(url.searchParams,request.headers.get('Sec-WebSocket-Protocol'))??new Response(null,{status:503});
    }
    if(path==='/count'){
      const counts=[0,0];
      for(const [key,room] of this.rooms)if(!privateKeys.includes(key))counts[Number(key)%2]=room.clients.size;
      return Response.json(counts);
    }
    if(path!=='/reserve')return new Response(null,{status:404});
    const index=Number(request.headers.get('X-Room'));
    return this.room(String(index)).reservePublic(index,Number(request.headers.get('X-Score-Floor')));
  }
}

// Never share a roster, timer, input capability or snapshot across rooms.
class Arena {
  clients=new Map();
  constructor(ctx,env,dispose){
    this.ctx=ctx;this.env=env;this.dispose=dispose;
  }
  reservePublic(index,floor=0){
    if(this.clients.size>=capacity)return new Response(null,{status:409});
    this.scoreFloor=floor;
    return Response.json(this.reserve(index,false));
  }
  reservePrivate(watch,index=0,code,action='legacy'){
    if((watch||action==='join')&&![...this.clients.values()].some(p=>!p.pending&&!p.watch))
      return {reason:'NO PLAYERS'};
    const spectators=[...this.clients.values()].filter(p=>p.watch).length;
    if(watch?spectators>=8:this.clients.size-spectators>=privateCapacity)return {reason:'ROOM FULL'};
    // Hold only the opening round while the creator is copying the link.
    if(action==='create')this.waiting=true;
    this.directoryEntry={index,code};
    return this.reserve(privateKeys[index],watch,true);
  }
  publishScores(scores,category){
    const rooms=this.env.ROOM;
    const lobbyStub=rooms.get(rooms.idFromName(lobby));
    this.ctx.waitUntil(lobbyStub.recordScores(scores,category)
      .then(floor=>{this.scoreFloor=floor})
      .catch(()=>console.warn('High scores unavailable')));
  }
  sync(){
    const participants=[...this.clients.values()].filter(p=>!p.watch);
    const active=participants.filter(p=>!p.pending);
    // Pending reservations don't keep combat alive. Store only public AI
    // standings, overwriting one key per room on the last active departure.
    if(!active.length&&this.match&&this.scoreKey){
      this.ctx.storage.kv.put(this.scoreKey,this.match.pilotScores());
      this.match=null
    }
    // A spectator or incomplete join cannot keep a vacated match alive.
    if(!participants.length||(!active.length&&this.match&&this.directoryEntry)){
      for(const [id,p] of this.clients){
        this.clients.delete(id);
        try{p.ws?.close(1000)}catch{}
      }
    }
    if(this.clients.size){
      const {privateMatch}=participants[0];
      // A pending handshake reserves a seat but doesn't keep an empty
      // public match alive or start its clock before the first player.
      if(!active.length)return;
      let saved;
      if(!this.match){
        if(!privateMatch){
          this.scoreKey='pilots/'+active[0].room;
          saved=this.ctx.storage.kv.get(this.scoreKey)
        }
        this.match=createMatch(Date.now,privateMatch?undefined:(scores,category)=>this.publishScores(scores,category),
          !privateMatch,()=>this.scoreFloor,active[0].room);
        this.last=Date.now();
      }
      if(active.length>1)this.waiting=false;
      this.match.roster(active.map(p=>[p.id,{suit:p.suit,color:p.color,nickname:p.nickname,random:p.random,impSeats:p.impSeats}]),saved);
    }else{
      clearInterval(this.timer);
      this.dispose();
      this.match=null;
      const entry=this.directoryEntry;
      this.directoryEntry=null;this.waiting=false;
      if(entry?.code&&this.ctx.waitUntil){
        const rooms=this.env.ROOM;
        this.ctx.waitUntil(rooms.get(rooms.idFromName('friends-directory'))
          .releaseRoom(entry.index,entry.code).catch(()=>console.warn('Room release delayed')));
      }
    }
  }
  remove(id,code=1000){
    const c=this.clients.get(id);
    if(!c)return;
    this.clients.delete(id);
    if(!c.privateMatch&&this.clients.size===capacity-1){
      // Only the first departure from a full room needs to wake the lobby.
      const rooms=this.env.ROOM;
      const lobbyStub=rooms.get(rooms.idFromName(lobby));
      this.ctx.waitUntil(lobbyStub.fetch('https://arena.internal/vacant?room='+c.room)
        .catch(()=>{}));
    }
    try{c.ws?.close(code)}catch{}
    this.sync();
  }
  frame(){
    const now=Date.now();
    for(const [id,c] of this.clients)if(now-c.last>(c.pending?5000:22000))this.remove(id,4000);
    if(!this.clients.size)return;
    if(![...this.clients.values()].some(p=>!p.pending&&!p.watch))return;
    const snapshot=this.match.step((now-this.last)/1000,this.waiting);
    this.last=now;
    // Acknowledge the most recent control on the already scheduled frame.
    // The client can detect a silent input failure even while frames flow.
    snapshot.ack=snapshot.p.map(row=>this.clients.get(row[1])?.sequence||0);
    const state=JSON.stringify(snapshot);
    for(const [id,c] of this.clients){
      if(c.pending)continue;
      if(c.ws.bufferedAmount>256*1024){
        if(now-c.delivered>5000)this.remove(id,4000);
        continue;
      }
      try{c.ws.send(state);c.delivered=now}catch{this.remove(id,4000)}
    }
  }
  attach(id,ws,pending,suit){
    const c=this.clients.get(id);
    if(!c||c.ws||Date.now()-c.last>5000)return null;
    c.ws=ws;c.key=c.watch?undefined:c.room+':'+crypto.randomUUID();
    c.pending=pending&&!c.watch;c.suit=suit;c.sequence=0;c.delivered=c.last=Date.now();
    if(!pending)this.sync();
    return c.key??true;
  }
  attachInput(key){
    for(const c of this.clients.values()){
      if(c.ws&&!c.pending&&c.key&&c.key===key)return new Controls(this,c.id);
    }
    return null;
  }
  play(params,protocol){
    const [client,ws]=Object.values(new WebSocketPair());
    const id=params.get('id'),suit=Number(params.get('suit'));
    const key=this.attach(id,ws,params.get('join')==='1',Number.isInteger(suit)&&suit>=0&&suit<avatarCount?suit:0);
    if(!key)return new Response(null,{status:503});
    ws.accept();
    let last=-Infinity;
    ws.addEventListener('message',({data})=>{
      if(typeof data!=='string'||data.length>180)return this.remove(id,4002);
      const now=Date.now();
      if(now-last<15)return;
      if(!this.clients.get(id)?.pending)last=now;
      this.control(id,data);
    });
    for(const event of ['close','error'])ws.addEventListener(event,()=>this.remove(id));
    ws.send(JSON.stringify({id,input:this.clients.get(id).key}));
    const headers=protocol?{'Sec-WebSocket-Protocol':protocol}:{};
    return new Response(null,{status:101,webSocket:client,headers});
  }
  control(id,data,secondary=false){
    const c=this.clients.get(id);
    if(!c?.ws)return false;
    if(c.watch){
      if(data!=='ping')return false;
      c.last=Date.now();return true;
    }
    let command;
    try{command=JSON.parse(data)}catch{
      if(!secondary)this.remove(id,4002);
      return false;
    }
    if(c.pending){
      c.nickname=command?.nickname;
      if(Number.isInteger(command?.color)&&command.color>=0&&command.color<32)c.color=command.color;
      c.random=command?.random===true;
      c.impSeats=!c.privateMatch&&command?.impSeats===true;
      c.pending=false;c.delivered=c.last=Date.now();this.sync();return true;
    }
    // Sequenced controls have eight fields plus optional coil viewport dimensions.
    if(Array.isArray(command)&&(command.length===9||command.length===11)){
      const sequence=command.pop();
      if(!Number.isSafeInteger(sequence)||sequence<1)return false;
      if(sequence<=c.sequence)return true;
      c.sequence=sequence;
    }else if(secondary||c.sequence)return false;
    c.last=Date.now();
    if(Array.isArray(command)&&command[2]!==4)this.waiting=false;
    this.match.input(id,command);
    return true;
  }
  reserve(room,watch,privateMatch=false){
    const id=crypto.randomUUID();
    this.clients.set(id,{id,room,watch,privateMatch,pending:true,last:Date.now()});
    if(this.clients.size===1)this.timer=setInterval(()=>this.frame(),50);
    return {room,id};
  }
}
