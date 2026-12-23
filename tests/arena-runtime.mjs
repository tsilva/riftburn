// Loopback only. Keep SQLite records across object eviction within this run.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {createInterface} from 'node:readline';
import maps from '../src/arenas.json' with {type:'json'};
import {connectRoom,endpoint} from '../src/room.js';
import {verifySharedHost} from './shared-host.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const storage=mkdtempSync(join(tmpdir(),'riftburn-test-'));
const runtime=spawn(process.env.WORKERD||'workerd',['serve','tests/arena.capnp','--control-fd=3','--directory-path=storage='+storage],
  {stdio:['ignore','ignore','inherit','pipe']});
const sockets=[];
const links=[];
const exit=once(runtime,'exit');
const stop=()=>runtime.kill('SIGTERM');
process.once('exit',stop);

async function until(check,message,timeout=5000){
  const end=Date.now()+timeout;
  while(!check()){
    assert(Date.now()<end,message);
    await delay(20);
  }
}

try{
  const control=createInterface({input:runtime.stdio[3]});
  const [line]=await Promise.race([once(control,'line',{signal:AbortSignal.timeout(10000)}),
    exit.then(()=>{throw Error('workerd exited before listening')})]);
  const {port}=JSON.parse(line);
  assert(Number.isInteger(port)&&port>0);
  const url='ws://127.0.0.1:'+port+'/ws';
  const {capacity,arenas}=await (await fetch('http://127.0.0.1:'+port+'/health')).json();
  assert.equal(arenas,10);
  const scoreURL='http://127.0.0.1:'+port+'/scores';
  async function scores(){
    const response=await fetch(scoreURL);
    assert.equal(response.status,200);
    assert.equal(response.headers.get('access-control-allow-origin'),'*');
    assert.equal(response.headers.get('cache-control'),'public, max-age=60');
    return response.json();
  }
  assert.deepEqual(await scores(),[]);
  assert.equal((await fetch(scoreURL,{method:'POST',body:'[]'})).status,404);

  class LocalSocket extends WebSocket {
    constructor(address,protocol){
      super(address.replace(endpoint.slice(0,-3),url.slice(0,-3)),protocol);
      sockets.push(this);
      this.aux=address.endsWith('/input');
      this.controls=0;
    }
    send(data){
      if(data.startsWith('['))this.controls++;
      super.send(data);
    }
  }
  function open(query='?join=1'){
    const ws=new WebSocket(url+query);
    sockets.push(ws);
    ws.frames=0;
    ws.onerror=event=>{ws.failure=event.message};
    ws.onclose=event=>{ws.code=event.code};
    ws.onmessage=({data})=>{
      if(!ws.id){
        const first=JSON.parse(data);
        if(first.full){ws.full=true;return}
        assert(first.id);
        assert(!('host' in first));
        ws.id=first.id;
        if(query)ws.send('{"nickname":"SIRGOOSE","random":true}');
        return;
      }
      if(ws.frames++%5===0)ws.state=JSON.parse(data);
    };
    return ws;
  }
  function friend(code,watch=false){
    // Exercise older private clients and their read-only spectator path.
    const player={},ws=new LocalSocket(endpoint.replace('/ws','/friends')+'?watch='+Number(watch),'riftburn-'+code);
    let input;
    ws.onmessage=({data})=>{
      const state=JSON.parse(data);
      if(state.full){player.error=state.reason;return}
      if(player.id){player.state=state;return}
      player.id=state.id;
      if(watch){assert(!state.input);return}
      ws.send('{"nickname":"FOX"}');
      input=new LocalSocket(endpoint.replace('/ws','/input'));
      input.onopen=()=>input.send(state.input);
      input.onmessage=({data})=>{player.ready=data==='ready'};
    };
    const link={
      update(){if(watch)ws.send('ping');else input.send('[0,0,0,0,0,1,0,0,1]')},
      leave(){input?.close();ws.close()}
    };
    links.push(link);
    return Object.assign(player,{link});
  }
  const a=friend('ABCD2345'),b=friend('ABCD2345'),c=friend('ABCD2346');
  const isPilot=row=>row[1].startsWith('pilot:');
  const humans=p=>p.state?.p.filter(row=>row[1]&&!isPilot(row)).map(row=>row[1])??[];
  await until(()=>humans(a).includes(b.id)&&humans(c).length===1,'Private routing');
  const spectator=friend('ABCD2345',true),empty=friend('ABCD2347',true);
  await until(()=>humans(spectator).includes(b.id)&&empty.error==='NO PLAYERS','Spectating');
  assert.deepEqual(humans(a),humans(spectator));
  assert.equal(humans(a).length,2);
  assert(!a.state.p.some(isPilot)&&!c.state.p.some(isPilot));
  assert(!humans(c).includes(b.id));
  await until(()=>[a,b,c].every(p=>p.ready),'Private input sockets');
  for(const p of [a,b,c,spectator])p.link.update(performance.now());
  await until(()=>a.state.ack.some(seq=>seq>0)&&b.state.ack.some(seq=>seq>0)&&c.state.ack.some(seq=>seq>0),'Private controls');
  for(const p of [a,b,c,spectator])p.link.leave()
  console.log('Private rooms, code isolation and read-only spectators passed');
  const legacy=open('');
  await until(()=>legacy.frames,'Legacy player never received a snapshot');
  // A public opening can land on the results screen or the last few
  // seconds. Leave time for the legacy shot and a scored first round.
  await until(()=>legacy.state.left>=16,'Public clock failed to rotate',22000);
  legacy.send('[1,0,0,0.789,0,1,1,0]');
  await until(()=>legacy.state.p.some(p=>p[1]===legacy.id&&p[3][3]===.789&&p[4][1]<48),
    'Server never applied the supplied angle and fire command');
  legacy.send('invalid');
  await until(()=>legacy.code,'Invalid input left socket open');
  assert.equal(legacy.code,4002);

  function player(invite,burst=false){
    const ws={frames:0,sockets:[],turn:0};
    class TrackedSocket extends LocalSocket {
      constructor(address,protocol){
        super(burst&&protocol?address+'&burst':address,protocol);
        ws.sockets.push(this)
      }
    }
    ws.link=connectRoom({
      suit:()=>35,hidden:()=>false,controls:()=>[1,0,0,ws.turn,0,1,+(samples%8<3),0],
      receive(id,state){
        if(ws.id)assert.equal(id,ws.id);
        ws.id=id;ws.frames++;ws.state=state;
        return true;
      }
    },{Socket:TrackedSocket,invite,onInvite:code=>ws.created=code,onUnavailable:reason=>ws.error=reason,nickname:'SIRGOOSE',random:true,color:17});
    links.push(ws.link);
    return ws;
  }
  let samples=0;
  const host=player('create');
  await until(()=>host.created,'No private invitation');
  const guest=player(host.created);
  await until(()=>humans(host).includes(guest.id),'Guest missing');
  assert.equal(guest.link.code,host.created);
  // A network switch can strand the primary while the browser retries.
  // Suppress its local close so the real host still sees both transports.
  const abandoned=guest.sockets[0],seat=guest.id;
  abandoned.close=()=>{};
  abandoned.onerror();
  assert(!guest.link.ready);
  await until(()=>guest.link.ready&&abandoned.readyState===WebSocket.CLOSED,'Seat handoff failed');
  guest.turn=.42;guest.link.update(1000);
  await until(()=>host.state.p.some(p=>p[1]===seat&&p[3][3]===.42),'Reclaimed seat ignored input');
  assert.deepEqual(new Set(humans(host)),new Set([seat,host.id]));
  assert.equal(guest.id,seat);
  console.log('Private reconnect replaced the stranded socket and preserved both seats');
  host.link.leave();
  await until(()=>humans(guest).length===1,'Host did not leave');
  const third=player(guest.link.code);
  await until(()=>humans(guest).includes(third.id)&&humans(third).includes(guest.id),'Forwarded invitation failed');
  assert.equal(guest.state.m,third.state.m);
  guest.link.leave();third.link.leave();
  await delay(250);
  const expired=player(host.created);
  await until(()=>expired.error,'Empty room accepted an old invite');
  assert.equal(expired.error,'INVITE EXPIRED');
  assert.deepEqual(await scores(),[]);
  console.log('Private links, host departure, forwarding and expiration passed');
  const burst=Array.from({length:3},()=>player('create',true));
  await until(()=>burst.every(p=>p.created),'Expected three creation attempts');
  const limited=player('create',true),allowed=player(burst[0].created,true);
  await until(()=>limited.error&&allowed.created,'Creation cooldown blocked a join or failed to reject a create');
  assert.equal(limited.error,'RATE LIMITED');
  for(const p of [...burst,allowed])p.link.leave();
  await until(()=>[...burst,allowed].every(p=>p.sockets.every(s=>s.readyState===WebSocket.CLOSED)),'Burst test left sockets open');
  console.log('Private creation cooldown and same-address joins passed');
  if(process.argv.includes('--split')){
    await verifySharedHost(LocalSocket);
    // Use real WebSocket upgrades and RPC controls, including seat prefix T.
    // Keep the first public match test below independent of these sessions.
    for(const [people,parties] of [[0,20],[0,10],[8,6]]){
      const groups=Array.from({length:parties},()=>[player('create')]);
      await until(()=>groups.every(([p])=>p.created),'Private creator did not get a link');
      if(parties===20){
        const extra=player('create');
        await until(()=>extra.error,'Missing private room limit');
        assert.equal(extra.error,'ROOMS BUSY');
      }else for(const group of groups)group.push(player(group[0].created));
      if(people)groups.push(Array.from({length:people},()=>player()));
      const all=groups.flat();
      assert.equal(all.length,20);
      await until(()=>groups.every(group=>group.every(p=>humans(p).length===group.length)),'Missing player');
      assert.equal(new Set(all.map(p=>p.id)).size,20);
      console.log(people,'public players and',parties,'private rooms');
      await exercise(all,50);
      for(const group of groups){
        const ids=new Set(group.map(p=>p.id));
        for(const p of group){
          assert.deepEqual(new Set(humans(p)),ids);
          assert(p.sockets.some(s=>s.aux&&s.controls>0));
          assert.equal(p.created,group[0].created);
          p.link.leave()
        }
      }
      await until(()=>all.every(p=>p.sockets.every(s=>s.readyState===WebSocket.CLOSED)),'Clients failed to close');
      const gone=player(groups[0][0].created);
      await until(()=>gone.error,'Vacated room still accepted joins');
      assert.equal(gone.error,'INVITE EXPIRED')
    }
    samples=0; // Schedule the forced input disconnect relative to the public match.
  }
  const first=[player()];
  await until(()=>first[0].state?.p.length===12,'Extra Imp seats missing');
  const opening=first[0].state.p;
  const openingMap=first[0].state.m;
  assert(maps[openingMap]);
  assert.equal(first[0].state.avatars[opening.findIndex(p=>p[1]===first[0].id)],35);
  assert.equal(first[0].state.colors[opening.findIndex(p=>p[1]===first[0].id)],17);
  const visitors=opening.filter(isPilot);
  assert(visitors.length>=1&&visitors.length<=4);
  assert(Math.abs(first[0].state.t+first[0].state.left-120)<1.1);
  assert(opening.reduce((sum,row)=>sum+row[3][7]-row[3][8],0)<=0);
  assert.equal(opening.filter(p=>!p[1]).length,11-visitors.length);
  assert.equal(opening.find(p=>p[1]===first[0].id)[3][7],0);
  assert.deepEqual(opening.find(p=>p[1]===first[0].id)[4],[0,48,0,0,0,0]);
  first.push(...Array.from({length:capacity-1},player));
  await until(()=>first.every(ws=>humans(ws).length===capacity),'First room did not fill');
  const ids=new Set(first.map(ws=>ws.id));
  assert.equal(ids.size,capacity);
  for(const ws of first){
    assert.equal(ws.state.m,openingMap);
    assert.deepEqual(new Set(humans(ws)),ids);
    const roster=state=>state.p.filter(isPilot).map(row=>[row[1],row[7]]);
    assert.deepEqual(roster(ws.state),roster(first[0].state));
    assert.equal(new Set(ws.state.colors).size,ws.state.p.length);
    assert.deepEqual(ws.state.colors,first[0].state.colors);
    assert.equal(new Set(ws.state.p.map(row=>row[7])).size,ws.state.p.length);
  }
  await until(()=>first.every(ws=>ws.sockets[1]?.readyState===WebSocket.OPEN),'No input channel');
  const start=Date.now();
  const duration=process.argv.includes('--rotation')?135000:3000;
  let finalScores;
  while(Date.now()-start<duration){
    if(first[0].state.nextIn&&!finalScores){
      const {p:rows,colors}=first[0].state;
      finalScores=rows.filter(p=>p[1]&&!isPilot(p)&&p[3][7]>0)
        .sort((a,b)=>b[3][7]-a[3][7]).slice(0,5)
        .map(p=>({name:p[7],kills:p[3][7],suit:p[2],avatar:35,color:colors?.[rows.indexOf(p)]??p[0]}));
    }
    for(const ws of first){
      assert(ws.link.ready);
      ws.turn=Math.sin(samples/20);
      ws.link.update(performance.now());
    }
    if(samples===16)first[0].sockets[1].close();
    samples++;
    await delay(50);
  }
  assert(first.every(ws=>ws.frames>duration/100));
  for(const ws of first){
    const inputs=ws.sockets.filter(s=>s.aux);
    assert.equal(ws.sockets.filter(s=>!s.aux).length,1);
    assert(inputs.every(s=>s.controls<=1000));
    assert(inputs.at(-1).controls>0&&inputs.at(-1).readyState===WebSocket.OPEN);
    assert(ws.state.ack[ws.state.p.findIndex(row=>row[1]===ws.id)]>20);
    if(ws!==first[0])assert(ws.sockets[0].controls<samples*.1);
    if(duration>125000)assert(inputs.length>=2);
  }
  assert(first[0].sockets[0].controls>0);
  assert(first[0].sockets.length>=3);
  console.log('Input fallback and recovery passed. Primary samples',first[1].sockets[0].controls,
    'RPC samples by session',first[1].sockets.slice(1).map(s=>s.controls));
  if(duration>125000){
    assert(first.every(ws=>ws.state.r===2&&ws.state.m===(openingMap+1)%maps.length));
    assert(finalScores?.length>0);
    assert.deepEqual(await scores(),finalScores);
    console.log('Stored high scores match the frag totals of round one');
  }
  console.log(capacity,'sessions received at least',Math.min(...first.map(ws=>ws.frames)),'frames over',duration/1000,'seconds');

  const saturation=process.argv.includes('--capacity');
  async function exercise(all,period){
    const ack=p=>p.state.ack[p.state.p.findIndex(row=>row[1]===p.id)];
    const previous=all.map(p=>p.frames),before=all.map(ack),started=Date.now();
    // Exercise every control path while all room timers run concurrently.
    while(Date.now()-started<4000){
      const time=performance.now();
      for(const p of all){
        p.turn=Math.sin(samples/20);
        p.link.update(time);
      }
      samples++;
      await delay(period);
    }
    const minFrames=Math.min(...all.map((p,i)=>p.frames-previous[i]));
    const minInputs=Math.min(...all.map((p,i)=>ack(p)-before[i]));
    console.log(all.length,'seats over',Date.now()-started,'ms, minimum frames',minFrames,'minimum input advance',minInputs);
    assert(minInputs>=15,'Every seat must receive fresh acknowledgements');
    // Measure saturation separately from the steady-play target.
    if(all.length<=72)assert(minFrames>=40,'Shared host below 10 snapshots/s');
    else if(minFrames<40)console.warn('Saturated host below 10 snapshots/s on this machine');
    assert(all.every(p=>p.sockets.filter(s=>!s.aux).length===1));
  }
  async function privateParty(i){
    const owner=player('create');
    await until(()=>owner.created,'Cannot open private room '+i);
    const party=[owner,...Array.from({length:31},()=>player(owner.created))];
    await until(()=>party.every(p=>humans(p).length===32),'Private seats missing');
    const members=new Set(party.map(p=>p.id));
    for(const p of party)assert.deepEqual(new Set(humans(p)),members);
    return party;
  }
  const parties=[];
  const publicClients=first.slice(1);
  for(let i=1;i<arenas;i++){
    const group=Array.from({length:capacity},()=>saturation?player():open());
    publicClients.push(...group);
    try{
      await until(()=>group.every(ws=>ws.id),'Reserved room did not admit its players');
    }catch(error){
      console.error('Group',i+1,'unadmitted sockets',group.filter(ws=>!ws.id)
        .map(ws=>ws.failure||ws.code||ws.readyState));
      throw error;
    }
    if(saturation&&i===1){
      parties.push(...await privateParty(0));
      await exercise([...first,...group,...parties],50);
    }
  }
  const overflow=open();
  await until(()=>overflow.code,'No overflow response');
  assert(overflow.full);assert.equal(overflow.code,4001);
  first[0].link.leave();
  await until(()=>humans(first[1]).length===capacity-1,'Closed session retained its seat',4000);
  const replacement=saturation?player():open();
  await until(()=>humans(replacement).length===capacity,'Vacated seat not reassigned',4000);
  assert(replacement.state.p.some(row=>row[1]===first[1].id));
  assert(!replacement.state.p.some(row=>row[1]===first[0].id));
  console.log(capacity*arenas,'seats, overflow, disposal and vacancy routing passed');
  if(saturation){
    publicClients.push(replacement);
    const extra=player('create'),full=player(parties[0].created);
    await until(()=>extra.error&&full.error,'Missing private overflow response');
    assert.equal(extra.error,'ROOMS BUSY');
    assert.equal(full.error,'ROOM FULL');
    const all=[...publicClients,...parties],previous=all.map(p=>p.frames);
    assert.equal(new Set(all.map(p=>p.id)).size,232);
    await until(()=>all.every((p,i)=>p.frames>previous[i]),'Missing concurrent snapshots');
    await exercise(all,150);
    console.log('200 public and 32 private players received concurrent frames, both private limits enforced')
  }
}finally{
  for(const link of links)link.leave();
  for(const socket of sockets)socket.close();
  stop();
  try{await exit}finally{
    process.removeListener('exit',stop);
    rmSync(storage,{recursive:true,force:true});
  }
}
