import {DurableObject,RpcTarget} from 'cloudflare:workers';

// NICKNAME_POLICY

// ACTIVITY_HISTORY

// The build inlines the same rules as Solo Match without the rendering loop.
export function createMatch(now=Date.now,onFinish=()=>{},publicArena=false,scoreFloor=()=>0,roomIndex=0,report=()=>{},fixedMap,mapPool,duration){
  const gold='#ffb549',fire='#ff4a21',sound=()=>{};
  // GAME_SIMULATION
  // Use a neutral listener for spatial effects. Every human is remote.
  me={x:N/2,y:N/2};room={privateMatch:!publicArena};
  if(!publicArena&&roundDurations.includes(duration))room.duration=duration;
  const roundMs=roundLength()*1000;
  const connected=p=>p?.peer&&!aiPilot(p);
  function event(type,p,target){
    if(!publicArena||!connected(p))return;
    const entry={type,arena:roomIndex,map:mapId,name:p.name,avatar:p.suit};
    if(target)entry.target=connected(target)?target.name:'BOT';
    report(entry);
  }
  if(publicArena)room.onFrag=(p,q)=>event('frag',p,q);
  const validMap=id=>Number.isInteger(id)&&id>=0&&id<layouts.length;
  const pool=!publicArena&&Array.isArray(mapPool)&&mapPool.length>0&&mapPool.length<=layouts.length&&
    mapPool.every(validMap)&&new Set(mapPool).size===mapPool.length?mapPool.slice():null;
  if(pool?.length===1)room.fixedMap=pool[0];
  else if(!publicArena&&!pool&&validMap(fixedMap))room.fixedMap=fixedMap;
  const remaining=[];
  function drawMap(previous){
    if(!remaining.length)remaining.push(...pool);
    // At a cycle boundary, keep the last map in the bag for a later round.
    const options=remaining.filter(id=>id!==previous);
    const id=choice(options);
    remaining.splice(remaining.indexOf(id),1);
    return id
  }
  const openingMap=publicArena?undefined:room.fixedMap??(pool?drawMap():floor(rand()*layouts.length));
  const visitors=publicArena?pilotVisits(roomIndex):null;
  const period=(roundSeconds+breakSeconds)*1000;
  // Wall time drives the deadline even when physics has to skip a slow frame.
  let deadline,mixed=false;
  function begin(time,map,elapsed=0){
    resetArena(map,elapsed);
    // Reserve the next map once, so every client previews the same destination.
    if(pool?.length>1)room.upNext=drawMap(mapId);
    for(const p of players)if(aiPilot(p))p.idleMs=0;
    mixed=false;
    deadline=time+roundMs;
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
    presence(type,id){event(type,players.find(p=>p.peer===id))},
    status(){
      return {map:mapId,humans:players.filter(connected).length,endsAt:deadline,results:!!nextIn}
    },
    pilotScores(){
      return {start:deadline-roundMs,closedAt:min(now(),deadline),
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
        deadline=time+roundMs;
        return arena.snapshot()
      }
      if(time>=deadline&&!nextIn){
        finishArena();
        event('win',winner);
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
// Keep the existing leaderboard's identity. Concurrent matches and their
// input sessions accrue duration on this one object.
const host=rooms=>rooms.get(rooms.idFromName('matchmaker'));
const privateKeys='ABCDEFGHIJKLMNOPQRST',privateSeats=32,privateIdleMs=5*60000;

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
  const scores=await host(rooms).readScores(category);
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

// Drop bursts before forwarding the upgrade. The matchmaker repeats this
// check because separate Worker isolates don't share their counters.
const edgeCreates=new Map();
function allowCreate(attempts,ip){
  if(!ip)return false;
  const cutoff=Date.now()-60000;
  // Entries are ordered by most recent accepted attempt. Bound memory
  // even when a burst arrives from many different addresses.
  for(const [key,times] of attempts){
    if(times.at(-1)>cutoff)break;
    attempts.delete(key);
  }
  const recent=(attempts.get(ip)??[]).filter(time=>time>cutoff);
  if(recent.length>=3||(!recent.length&&attempts.size>=4096))return false;
  attempts.delete(ip);
  attempts.set(ip,[...recent,Date.now()]);
  return true;
}

// Forward only the join fields. Room selection and the primary
// WebSocket upgrade happen together in one request to the shared object.
async function connect(request,rooms,url){
  const params=url.searchParams;
  const query=new URLSearchParams({suit:params.get('suit')||'0',join:params.get('join')==='1'?'1':'0'});
  if(params.get('probe')==='host')query.set('probe','host');
  const headers={Upgrade:'websocket'};
  const friends=url.pathname==='/friends';
  if(friends){
    const protocol=request.headers.get('Sec-WebSocket-Protocol');
    const action=params.get('action')||'legacy';
    const valid=action==='legacy'?/^riftburn-[A-HJ-NP-Z2-9]{8}$/:
      /^(create|join)$/.test(action)?/^riftburn-[A-HJ-NP-Z2-9]{16}$/:null;
    if(!valid?.test(protocol))return new Response(null,{status:400});
    // Legacy players can implicitly open a room. Explicit joins and
    // read-only spectators can never create one.
    if(action!=='join'&&params.get('watch')!=='1'){
      const ip=request.headers.get('CF-Connecting-IP');
      if(!allowCreate(edgeCreates,ip))return full('RATE LIMITED',protocol);
      headers['X-Creator-IP']=ip;
    }
    headers['Sec-WebSocket-Protocol']=protocol;
    query.set('action',action);
    query.set('watch',params.get('watch')==='1'?'1':'0');
    query.set('join','1');
  }
  if(params.get('resume')==='1'&&(!friends||query.get('action')==='join'&&query.get('watch')==='0'))
    query.set('resume','1');
  const path=friends?'friends':'match';
  return host(rooms).fetch('https://arena.internal/'+path+'?'+query,{headers});
}

// The input channel reuses one RPC session. Closing this target must
// never evict a player or interrupt the room's snapshot stream.
class Controls extends RpcTarget {
  constructor(room,id,key){super();this.room=room;this.id=id;this.key=key}
  input(data){
    return this.room.clients.get(this.id)?.key===this.key&&this.room.control(this.id,data,true)
  }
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
        if(connecting||!/^[0-9A-T]:[a-f0-9-]{36}$/.test(data))return finish(4002);
        connecting=true;
        const target=await host(rooms).attachInput(data);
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

// The static site can serve the lock screen to anyone. Only the match
// host can issue a session or authorize a read, including on workers.dev.
async function statsRequest(request,url,rooms){
  const origin='https://riftburn.tsilva.eu';
  const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':origin,
    'Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers':'Authorization','Access-Control-Max-Age':'600'};
  const reject=status=>new Response(null,{status,headers});
  if(request.headers.has('Origin')&&request.headers.get('Origin')!==origin)return reject(403);
  if(request.method==='OPTIONS')return reject(204);
  const session=url.pathname==='/stats/session';
  try{
    if(session&&request.method==='POST'){
      const length=Number(request.headers.get('Content-Length'));
      if(!/^text\/plain(?:;|$)/i.test(request.headers.get('Content-Type')??'')||
         !Number.isInteger(length)||length<12||length>32)return reject(400);
      const pin=await request.text();
      if(!/^[0-9]{12,32}$/.test(pin))return reject(400);
      const result=await host(rooms).openStats(pin);
      return result.status?reject(result.status):Response.json(result,{headers});
    }
    if(request.method!==(session?'DELETE':'GET'))return reject(405);
    const auth=request.headers.get('Authorization')?.match(/^Bearer ([0-9a-f-]{36})$/);
    if(!auth)return reject(401);
    const data=await host(rooms).authorizedStats(auth[1],url.pathname);
    if(data===null)return reject(401);
    return session?reject(204):Response.json(data,{headers});
  }catch{return reject(503)}
}

export default {
  fetch(request,env,ctx){
    const url=new URL(request.url);
    if(['/scores','/scores/mixed','/scores/players'].includes(url.pathname)&&request.method==='GET'){
      return highScores(url,env.ROOM,ctx).catch(()=>new Response(null,{status:503,headers:{'Cache-Control':'no-store'}}));
    }
    if(['/stats','/stats/history','/stats/session'].includes(url.pathname)){
      return statsRequest(request,url,env.ROOM)
    }
    if(url.pathname==='/health')return Response.json({arenas:arenaCount,capacity,protocol:1,transport:'split'},{headers:{'Cache-Control':'no-store'}});
    if(!['/ws','/input','/friends'].includes(url.pathname))return new Response(null,{status:404});
    const origin=request.headers.get('Origin');
    if(origin&&origin!=='https://riftburn.tsilva.eu')return new Response(null,{status:403});
    if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')
      return new Response(null,{status:426});
    if(url.pathname==='/input')return inputs(env.ROOM);
    return connect(request,env.ROOM,url).catch(()=>new Response(null,{status:503}));
  }
};

export class Crucible extends DurableObject {
  rooms=new Map();
  creates=new Map();
  sessions=new Map();
  failures=[];
  openStats(pin){
    const secret=this.env?.RIFTBURN_STATS_PIN;
    if(typeof secret!=='string'||!/^[0-9]{12,32}$/.test(secret))return {status:503};
    const now=Date.now();
    // Bound guesses across the entire account, independent of source IP.
    this.failures=this.failures.filter(at=>now-at<60000);
    if(this.failures.length>=8)return {status:429};
    const bytes=new TextEncoder();
    if(!crypto.subtle.timingSafeEqual(bytes.encode(pin.padEnd(32)),bytes.encode(secret.padEnd(32)))){
      this.failures.push(now);
      return {status:401}
    }
    for(const [key,until] of this.sessions)if(until<=now)this.sessions.delete(key);
    if(this.sessions.size>=16)this.sessions.delete(this.sessions.keys().next().value);
    const token=crypto.randomUUID(),ttl=30*60000;
    this.sessions.set(token,now+ttl);
    return {token,ttl}
  }
  async authorizedStats(token,path){
    if(!(this.sessions.get(token)>Date.now()))return null;
    if(path==='/stats/session')return this.sessions.delete(token);
    if(path==='/stats/history')return this.readHistory();
    if(path!=='/stats')return null;
    const privateArenas=[];
    for(const arena of privateKeys){
      const room=this.rooms.get(arena);
      if(!room?.match||!room.invite)continue;
      const {map,humans}=room.match.status();
      if(humans)privateArenas.push({arena,map,humans,code:room.invite.slice('riftburn-'.length)});
    }
    return {...await this.readStats(),privateArenas}
  }
  history=new ActivityHistory(this.ctx.storage.kv);
  online=0;
  sample(now,joined=false){
    try{
      this.history.sample(now,this.online,joined);
    }catch{
      // Do not block gameplay or present incomplete history as zero.
      this.historyFailed=true;
    }
  }
  async readHistory(){
    if(this.historyFailed)throw Error('History unavailable');
    return this.history.read(Date.now())
  }
  // Keep only recent public events in memory. A busy room can fill the feed
  // in under a minute, so count frags independently in one-second buckets.
  events=[];
  frags=new Map();
  prune(now){
    while(this.events.length&&this.events.at(-1).at<=now-300000)this.events.pop();
    for(const second of this.frags.keys()){
      if(second>Math.floor(now/1000)-60)break;
      this.frags.delete(second);
    }
  }
  recordEvent(entry){
    const at=Date.now();
    this.prune(at);
    this.events.unshift({...entry,at});
    if(this.events.length>100)this.events.pop();
    if(entry.type==='frag'){
      const second=Math.floor(at/1000);
      this.frags.set(second,(this.frags.get(second)??0)+1);
    }
  }
  async readStats(){
    const now=Date.now();
    this.prune(now);
    // Reading the dashboard must never reserve a seat or start a match.
    const arenas=Array.from({length:arenaCount},(_,i)=>
      this.rooms.get(String(i))?.match?.status()??{humans:0});
    return {now,capacity,arenas,events:this.events.slice(),frags:[...this.frags.values()].reduce((a,b)=>a+b,0)};
  }
  room(key){
    if(!this.rooms.has(key)){
      const room=new Arena(this,()=>this.rooms.delete(key));
      this.rooms.set(key,room);
    }
    return this.rooms.get(key);
  }
  attachInput(key){return this.rooms.get(key[0])?.attachInput(key)??null}
  // The host serializes these synchronous reservations. Include pending
  // handshakes, fill the busiest open room and prefer lower indices on ties.
  publicSeat(){
    let best=-1,largest=-1;
    for(let i=0;i<arenaCount;i++){
      const count=this.rooms.get(String(i))?.clients.size??0;
      if(count<capacity&&count>largest){best=i;largest=count}
    }
    if(best<0)return null;
    if(this.floor==null){
      try{this.floor=lowestScore(this.ctx.storage.kv.get('highScores')??[])}
      catch{console.warn('High scores unavailable')}
    }
    return this.room(String(best)).reservePublic(best)
  }
  findSeat(code,watch,action='legacy'){
    // An invite lives exactly as long as its room. Never write a private
    // directory to storage or keep a separate object awake to resolve it.
    let index=-1,empty=-1,players=0,partySize=0;
    for(let i=0;i<privateKeys.length;i++){
      const room=this.rooms.get(privateKeys[i]);
      if(!room){
        if(empty<0)empty=i;
        continue
      }
      let size=0;
      for(const client of room.clients.values())if(!client.watch)size++;
      players+=size;
      if(room.invite===code){index=i;partySize=size}
    }
    if(index<0){
      if(watch||action==='join')return {reason:'NO PLAYERS'};
      if(empty<0)return {reason:'ROOMS BUSY'};
      index=empty;
    }else if(action==='create')return {reason:'ROOMS BUSY'};
    if(!watch&&players>=privateSeats)return {reason:partySize>=privateCapacity?'ROOM FULL':'ROOMS BUSY'};
    return this.room(privateKeys[index]).reservePrivate(watch,index,code,action);
  }
  async readScores(category){
    if(category!==undefined&&!['mixed','players'].includes(category))throw Error('Unknown score category');
    const rows=await this.ctx.storage.get(category?'highScores/'+category:'highScores')??[];
    return rows.filter(row=>allowedName(row.name)).map(scoreFields);
  }
  async recordScores(round,category){
    // Called locally on public round completion. No submission endpoint.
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
    this.floor=floor;
    return floor;
  }
  // Reclaim before matchmaking, even if the room has since filled up.
  // Only the original browser gets the capability, in a private frame.
  resume(params,protocol){
    const [client,ws]=Object.values(new WebSocketPair());
    ws.accept();
    let pending=true;
    const timer=setTimeout(()=>{pending=false;ws.close(4000)},5000);
    const cancel=()=>{pending=false;clearTimeout(timer)};
    ws.addEventListener('close',cancel);
    ws.addEventListener('error',cancel);
    ws.addEventListener('message',({data})=>{
      if(!pending)return;
      cancel();
      const room=typeof data==='string'&&data.length===38&&this.rooms.get(data[0]);
      if(room&&room.resume(data,ws,params,protocol))return;
      ws.send('{"resume":false}');ws.close(4001)
    },{once:true});
    ws.send('{"resume":true}');
    return new Response(null,{status:101,webSocket:client,headers:protocol?{'Sec-WebSocket-Protocol':protocol}:{}})
  }
  fetch(request){
    const {pathname,searchParams}=new URL(request.url);
    let seat,protocol;
    if(pathname==='/match'){
      if(searchParams.get('resume')==='1')return this.resume(searchParams);
      seat=this.publicSeat();
      if(!seat)return full();
    }else if(pathname==='/friends'){
      protocol=request.headers.get('Sec-WebSocket-Protocol');
      const watch=searchParams.get('watch')==='1',action=searchParams.get('action');
      if(!watch&&action!=='join'&&!allowCreate(this.creates,request.headers.get('X-Creator-IP')))
        return full('RATE LIMITED',protocol);
      if(protocol&&!watch&&action==='join'&&searchParams.get('resume')==='1')return this.resume(searchParams,protocol);
      seat=this.findSeat(protocol,watch,action);
      if(seat.reason)return full(seat.reason,protocol);
    }else return new Response(null,{status:404});
    return this.rooms.get(String(seat.room)).play(seat.id,searchParams,protocol);
  }
}

// Never share a roster, timer, input capability or snapshot across rooms.
class Arena {
  clients=new Map();
  constructor(host,dispose){
    this.host=host;this.ctx=host.ctx;this.dispose=dispose;
  }
  reservePublic(index){
    if(this.clients.size>=capacity)return null;
    return this.reserve(index,false);
  }
  reservePrivate(watch,index=0,code,action='legacy'){
    if((watch||action==='join')&&![...this.clients.values()].some(p=>!p.pending&&!p.watch))
      return {reason:'NO PLAYERS'};
    const spectators=[...this.clients.values()].filter(p=>p.watch).length;
    if(watch?spectators>=8:this.clients.size-spectators>=privateCapacity)return {reason:'ROOM FULL'};
    // Hold the opening round until the first gameplay input or a second arrival.
    if(action==='create')this.waiting=true;
    this.invite=code;
    const seat=this.reserve(privateKeys[index],watch,true);
    this.clients.get(seat.id).creator=action==='create';
    return seat;
  }
  publishScores(scores,category){
    this.ctx.waitUntil(this.host.recordScores(scores,category)
      .catch(()=>console.warn('High scores unavailable')));
  }
  closeAll(idle=false){
    for(const c of this.clients.values()){
      if(idle)try{c.ws?.send(JSON.stringify({full:true,reason:'ARENA IDLE'}))}catch{}
      try{c.ws?.close(idle?4003:1000)}catch{}
    }
    this.clients.clear();
    clearInterval(this.timer);
    this.dispose();
    this.match=null;
    this.invite=null;this.waiting=false;this.lastActivity=null;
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
    if(!participants.length||(!active.length&&this.match&&participants[0].privateMatch))return this.closeAll();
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
        !privateMatch,()=>this.host.floor??0,active[0].room,event=>this.host.recordEvent(event),
        active[0].fixedMap,active[0].mapPool,active[0].duration);
      this.last=Date.now();
      if(privateMatch)this.lastActivity=this.last;
    }
    if(active.length>1)this.waiting=false;
    this.match.roster(active.map(p=>[p.id,{suit:p.suit,color:p.color,nickname:p.nickname,random:p.random,impSeats:p.impSeats}]),saved);
  }
  remove(id,code=1000){
    const c=this.clients.get(id);
    if(!c)return;
    if(!c.pending&&!c.privateMatch){
      this.host.sample(Date.now());
      this.host.online--;
      this.match?.presence('leave',id);
    }
    this.clients.delete(id);
    try{c.ws?.close(code)}catch{}
    this.sync();
  }
  frame(){
    const now=Date.now();
    if(this.lastActivity!=null&&now-this.lastActivity>=privateIdleMs)return this.closeAll(true);
    for(const [id,c] of this.clients)if(now-c.last>(c.pending?5000:22000))this.remove(id,4000);
    if(!this.clients.size)return;
    if(![...this.clients.values()].some(p=>!p.pending&&!p.watch))return;
    if(this.scoreKey)this.host.sample(now);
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
    if(!c.watch)c.resume=c.room+':'+crypto.randomUUID();
    c.pending=pending&&!c.watch;c.suit=suit;c.sequence=0;c.delivered=c.last=Date.now();
    if(!pending)this.admit(c);
    return c.key??true;
  }
  admit(c){
    this.sync();
    if(!c.privateMatch){
      this.host.online++;
      this.host.sample(Date.now(),true);
      this.match.presence('join',c.id);
    }
  }
  attachInput(key){
    for(const c of this.clients.values()){
      if(c.ws&&!c.pending&&c.key&&c.key===key)return new Controls(this,c.id,key);
    }
    return null;
  }
  resume(token,ws,params,protocol){
    for(const c of this.clients.values()){
      if(!c.ws||c.pending||c.watch||!c.resume||c.resume!==token||Date.now()-c.last>22000||
         (c.privateMatch?this.invite!==protocol:!!protocol))continue;
      // Retain the player, score and room membership. Fence off both old
      // channels before closing the previous socket, including its callbacks.
      const old=c.ws;
      c.ws=ws;c.key=c.room+':'+crypto.randomUUID();c.sequence=0;
      c.last=c.delivered=Date.now();
      try{old.close(1000)}catch{}
      this.listen(c.id,ws,params,true);
      return true
    }
    return false
  }
  play(id,params,protocol){
    const [client,ws]=Object.values(new WebSocketPair());
    const suit=Number(params.get('suit'));
    const key=this.attach(id,ws,params.get('join')==='1',Number.isInteger(suit)&&suit>=0&&suit<avatarCount?suit:0);
    if(!key)return new Response(null,{status:503});
    ws.accept();
    this.listen(id,ws,params,false);
    const headers=protocol?{'Sec-WebSocket-Protocol':protocol}:{};
    return new Response(null,{status:101,webSocket:client,headers});
  }
  listen(id,ws,params,resumed){
    let last=-Infinity;
    ws.addEventListener('message',({data})=>{
      if(this.clients.get(id)?.ws!==ws)return;
      // Only a private creator's first message can include a 100-map pool.
      const seat=this.clients.get(id);
      if(typeof data!=='string'||data.length>(seat?.pending&&seat.creator?512:180))return this.remove(id,4002);
      const now=Date.now();
      if(now-last<15)return;
      if(!seat?.pending)last=now;
      this.control(id,data);
    });
    for(const event of ['close','error'])ws.addEventListener(event,()=>{
      if(this.clients.get(id)?.ws===ws)this.remove(id)
    });
    const {key,resume}=this.clients.get(id);
    const hello={id,input:key,resume,resumed};
    // Compare overlapping connections without exposing the durable ID.
    // This random marker lives only on the current Crucible instance.
    if(params.get('probe')==='host')hello.host=this.host.probeId??=crypto.randomUUID();
    ws.send(JSON.stringify(hello));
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
      if(c.creator){
        c.fixedMap=command?.fixedMap;
        c.mapPool=command?.mapPool;
        c.duration=command?.duration;
      }
      if(Number.isInteger(command?.color)&&command.color>=0&&command.color<32)c.color=command.color;
      c.random=command?.random===true;
      c.impSeats=!c.privateMatch&&command?.impSeats===true;
      c.pending=false;c.delivered=c.last=Date.now();this.admit(c);return true;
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
    if(this.match.input(id,command)&&c.privateMatch)this.lastActivity=c.last;
    return true;
  }
  reserve(room,watch,privateMatch=false){
    const id=crypto.randomUUID();
    this.clients.set(id,{id,room,watch,privateMatch,pending:true,last:Date.now()});
    if(this.clients.size===1)this.timer=setInterval(()=>this.frame(),50);
    return {room,id};
  }
}
