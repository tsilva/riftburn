// One public mesh. Only its elected host simulates damage, bots, loot and the round.
export async function connectRoom(api) {
  const {joinRoom,getRelaySockets}=await import('trystero');
  const room=joinRoom({appId:location.host,identity:'none',maxReceiveBytes:24576,trickleIce:true},'the-crucible-v2');
  return attachRoom(room,api,()=>Object.values(getRelaySockets()).some(s=>s.readyState===1));
}

export async function attachRoom(room,api,connected=()=>true) {
  let self;
  try { self=(await room.getSelf()).peerId } catch(error) { await room.leave(); throw error }
  const peers=new Map(), born=Date.now();
  const hello=room.makeAction('hello'), control=room.makeAction('input'), state=room.makeAction('arena');
  let host=self, last=0, ping=0, closed=false, seq=0, lastSeen=-1, pending=false;
  // Same-browser peers may have no routable ICE candidate. Use the same ephemeral
  // room identity for both transports to avoid double-joining when ICE completes.
  const local=typeof window!=='undefined'&&window.BroadcastChannel?new window.BroadcastChannel('riftburn-crucible-v2'):null;
  const near=new Set(), actions=[hello,control,state],handlers=[];
  const listen=(action,fn)=>{handlers[actions.indexOf(action)]=fn;action.onMessage((d,info)=>{
    if(!near.has(info.peerId))fn(d,info)
  })};
  const send=async(stream,msg,target)=>{
    if(local&&(!target||near.has(target)))local.postMessage([self,target,actions.indexOf(stream),msg]);
    const targets=target?[target]:Object.keys(room.getPeers());
    const remote=targets.filter(t=>!near.has(t));
    if(remote.length)await stream.send(msg,{target:remote}).catch(()=>{});
  };
  if(local)local.onmessage=({data})=>{
    if(closed||!Array.isArray(data))return;
    const [peerId,target,index,msg]=data;
    if((target&&target!==self)||peerId===self||typeof peerId!=='string'||peerId.length>160)return;
    if(index===-1){recentlyLocal.set(peerId,Date.now()+90000);near.delete(peerId);peers.delete(peerId);elect();return}
    if(index===0)near.add(peerId);
    if(near.has(peerId)&&[0,1,2].includes(index))handlers[index]?.(msg,{peerId})
  };
  // An ICE attempt can time out even after the same peer joined locally.
  // Never label a healthy session or a normal departure as a connection failure.
  const recentlyLocal=new Map();
  let failedUntil=0;
  room.onError(({code,peerId})=>{
    if(closed||code!=='peer-connect-failed'||near.has(peerId)||peers.has(peerId))return;
    if((recentlyLocal.get(peerId)||0)>Date.now())return;
    failedUntil=Date.now()+6000;
  });
  function elect(){
    const now=Date.now();
    for(const [id,end] of recentlyLocal)if(end<=now)recentlyLocal.delete(id);
    for(const [id,p] of peers)if(now-p.stamp>12000){peers.delete(id);near.delete(id)}
    const eligible=[...peers].filter(([,p])=>now-p.stamp<4500&&!p.hidden);
    if(!api.hidden()||!eligible.length)eligible.push([self,{born}]);
    eligible.sort(([a,p],[b,q])=>p.born-q.born||(a<b?-1:a>b?1:0));
    const next=eligible[0][0];
    if(next!==host){host=next;lastSeen=-1;pending=false}
    if(host===self)api.roster(self,[...peers].filter(([,v])=>now-v.stamp<10000));
  }
  function announce(target){
    if(!closed)send(hello,[born,api.suit(),+api.hidden()],target);
  }
  room.onPeerJoin(({peerId})=>announce(peerId));
  room.onPeerLeave(({peerId})=>{if(!closed&&!near.has(peerId)){peers.delete(peerId);elect()}});
  listen(hello,(data,{peerId})=>{
    if(closed||!Array.isArray(data)||data.length!==3||!Number.isSafeInteger(data[0])||
       !Number.isInteger(data[1])||data[1]<0||data[1]>3||![0,1].includes(data[2]))return;
    failedUntil=0;
    const prev=peers.get(peerId);
    if(prev&&Date.now()-prev.stamp<150)return;
    peers.set(peerId,{born:prev?.born??data[0],suit:data[1],hidden:data[2],stamp:Date.now(),input:prev?.input??0});
    if(!prev)announce(peerId);
    elect();
  });
  listen(control,(data,{peerId})=>{
    const peer=peers.get(peerId);
    if(closed||host!==self||!peer||Date.now()-peer.input<12)return;
    peer.input=Date.now();api.input(peerId,data);
  });
  listen(state,(msg,{peerId})=>{
    if(closed||host===self||peerId!==host||!Array.isArray(msg)||!Number.isSafeInteger(msg[0])||msg[0]<=lastSeen)return;
    if(api.receive(self,msg[1]))lastSeen=msg[0];
  });
  elect();
  announce();
  const heartbeat=setInterval(()=>{if(!closed){announce();elect()}},1500);
  return {
    get host(){return host===self},
    get ready(){return host===self||lastSeen>=0},
    get status(){return peers.size?(lastSeen<0&&host!==self?'SYNCING':(1+peers.size)+' ONLINE'):Date.now()<failedUntil?'PEER UNREACHABLE':connected()?'1 ONLINE':'CONNECTING'},
    update(time){
      if(closed)return;
      if(time-ping>=1000||!ping){ping=time;announce();elect()}
      if(!peers.size||time-last<40||pending)return;
      last=time;pending=true;
      const task=host===self?send(state,[++seq,api.snapshot()]):send(control,api.controls(),host);
      task.finally(()=>{pending=false});
    },
    leave(){if(closed)return;closed=true;clearInterval(heartbeat);local?.postMessage([self,null,-1]);local?.close();room.leave().catch(()=>{})}
  };
}
