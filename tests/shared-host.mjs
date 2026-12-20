// Six short-lived, non-firing clients. Never print input keys or invitations.
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import {connectRoom} from '../src/room.js';

export async function verifySharedHost(Socket){
  const players=[];
  function join(nickname,invite){
    const p={turn:0,seen:new Set(),inputs:0,connections:0};
    class Probe extends Socket{
      constructor(address,protocol){
        const aux=address.endsWith('/input');
        super(aux?address:address+'&probe=host',protocol);
        this.inputChannel=aux;
        if(!aux){
          p.connections++;
          this.addEventListener('message',({data})=>{p.host=JSON.parse(data).host},{once:true});
        }
      }
      send(data){
        if(this.inputChannel&&data.startsWith('['))p.inputs++;
        super.send(data);
      }
    }
    p.link=connectRoom({
      suit:()=>1,hidden:()=>false,controls:()=>[0,0,0,p.turn++%2?.6:1,0,1,0,0],
      receive(id,state){
        const index=state.p.findIndex(row=>row[1]===id);
        if(index<0)return false;
        p.id=id;
        p.ack=state.ack[index];
        p.members=state.p.map(row=>row[1]);
        p.seen.add(createHash('sha256').update(JSON.stringify(state)).digest('hex'));
        return true;
      }
    },{Socket:Probe,nickname,invite,onInvite:code=>p.code=code,onUnavailable:()=>p.failed=true});
    players.push(p);
    return p;
  }
  const deadline=Date.now()+15000;
  async function until(ready){
    while(!ready()){
      assert(Date.now()<deadline&&!players.some(p=>p.failed),'Could not establish three simultaneous matches');
      for(const p of players)p.link.update(performance.now());
      await delay(55);
    }
  }
  const shared=([a,b])=>[...a.seen].filter(frame=>b.seen.has(frame)).length;
  try{
    const publicPair=[join('RIFTQA'),join('SPARKQA')];
    const a=join('FLUXQA','create'),b=join('DUSKQA','create');
    await until(()=>a.code&&b.code);
    assert(a.code!==b.code);
    const groups=[publicPair,[a,join('NOVAQA',a.code)],[b,join('TORCHQA',b.code)]];
    await until(()=>groups.every(pair=>shared(pair)>=20)&&players.every(p=>p.inputs>=5&&p.ack>=5));
    assert.equal(new Set(players.map(p=>p.id)).size,6);
    for(const group of groups)for(const p of group){
      assert.equal(p.connections,1);
      assert.match(p.host,/^[a-f0-9-]{36}$/);
      assert(p.code===group[0].code);
      for(const q of players)assert.equal(p.members.includes(q.id),group.includes(q));
    }
    const hosts=new Set(players.map(p=>p.host));
    assert.equal(hosts.size,1,'Matches reached different Durable Object instances');
    console.log('Six players, three isolated matches, one host. Matching frames per pair',
      groups.map(shared),'input acknowledgements',players.map(p=>p.ack));
  }finally{
    for(const p of players)p.link.leave();
  }
}

if(import.meta.main){
  assert(process.argv.includes('--live'),'Use --live only for an authorized production check');
  await verifySharedHost(WebSocket);
}
