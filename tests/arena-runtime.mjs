// Loopback only. Exercise the built Worker with real, in-memory Durable Objects.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {createInterface} from 'node:readline';

const runtime=spawn(process.env.WORKERD||'workerd',['serve','tests/arena.capnp','--control-fd=3'],
  {stdio:['ignore','ignore','inherit','pipe']});
const sockets=[];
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
        ws.id=first.id;
        if(query)ws.send('{"nickname":"SIRGOOSE","random":true}');
        return;
      }
      if(ws.frames++%5===0)ws.state=JSON.parse(data);
    };
    return ws;
  }
  const legacy=open('');
  await until(()=>legacy.frames,'Legacy player never received a snapshot');
  legacy.send('[1,0,0,0.789,0,1,1,0]');
  await until(()=>legacy.state.p.some(p=>p[1]===legacy.id&&p[3][3]===.789&&p[4][1]<48),
    'Server never applied the supplied angle and fire command');
  legacy.send('invalid');
  await until(()=>legacy.code,'Invalid input left socket open');
  assert.equal(legacy.code,4002);

  const first=Array.from({length:32},()=>open());
  await until(()=>first.every(ws=>ws.state?.p.length===32),'First room did not fill');
  const ids=new Set(first.map(ws=>ws.id));
  assert.equal(ids.size,32);
  for(const ws of first){
    assert.deepEqual(new Set(ws.state.p.map(row=>row[1])),ids);
    assert.equal(new Set(ws.state.p.map(row=>row[7])).size,32);
  }
  const start=Date.now();
  const duration=process.argv.includes('--rotation')?135000:3000;
  let samples=0;
  while(Date.now()-start<duration){
    for(const ws of first){
      assert.equal(ws.readyState,WebSocket.OPEN);
      ws.send(JSON.stringify([1,0,0,Math.sin(samples/20),0,1,+(samples%8<3),0]));
    }
    samples++;
    await delay(50);
  }
  assert(first.every(ws=>ws.frames>duration/100));
  if(duration>125000)assert(first.every(ws=>ws.state.r===2&&ws.state.m===1));
  console.log('32 sessions received at least',Math.min(...first.map(ws=>ws.frames)),'frames over',duration/1000,'seconds');

  for(let i=1;i<10;i++){
    const group=Array.from({length:32},()=>open());
    try{
      await until(()=>group.every(ws=>ws.id),'Reserved room did not admit its players');
    }catch(error){
      console.error('Group',i+1,'unadmitted sockets',group.filter(ws=>!ws.id)
        .map(ws=>ws.failure||ws.code||ws.readyState));
      throw error;
    }
  }
  const overflow=open();
  await until(()=>overflow.code,'No overflow response');
  assert(overflow.full);assert.equal(overflow.code,4001);
  first[0].close();
  await until(()=>first[1].state.p.length===31,'Closed session retained its seat',4000);
  const replacement=open();
  await until(()=>replacement.state?.p.length===32,'Vacated seat not reassigned',4000);
  assert(replacement.state.p.some(row=>row[1]===first[1].id));
  assert(!replacement.state.p.some(row=>row[1]===first[0].id));
  console.log('320 seats, overflow, disposal and vacancy routing passed');
}finally{
  for(const socket of sockets)socket.close();
  stop();
  await exit;
  process.removeListener('exit',stop);
}
