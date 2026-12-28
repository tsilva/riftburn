import {endpoint} from './lobby.js';
export {endpoint,readHighScores,inviteCode} from './lobby.js';

// Preserve the full input sample on every action edge and while tracking a
// target with fire held. Only non-firing camera changes may be coalesced.
function needsUpdate(input,previous,elapsed){
  if(!previous)return true;
  const [forward,strafe,sprint,yaw,pitch,gun,fire,jump]=input;
  if(forward!==previous[0]||strafe!==previous[1]||sprint!==previous[2]||
     gun!==previous[5]||fire!==previous[6]||jump!==previous[7]||
     input[8]!==previous[8]||input[9]!==previous[9])return true;
  // A long grapple needs a heartbeat even with the movement keys released.
  const moving=forward||strafe||(gun&32);
  // The arena stops driving after 850 ms and drops silent sockets after 22 s.
  if(elapsed>=(moving||fire>0?500:10000))return true;
  if(yaw===previous[3]&&pitch===previous[4])return false;
  if(fire)return true;
  const delta=Math.abs(yaw-previous[3]);
  // Pitch only affects shots. Yaw also steers movement on the server.
  const threshold=moving ? .085 : .20;
  return Math.min(delta,2*Math.PI-delta)>=threshold||elapsed>=(moving?150:250);
}

// The primary socket owns the seat and works on its own. Use a separate
// input session for frequent changes, bounded by work rather than elapsed
// time. An idle client doesn't need to renew its input connection.
function inputChannel(primary,key,Socket,deferred,hidden,sent){
  let link,active=false,closed=false,retry,handshake,watchdog;
  let count=0,sequence=0,ack=0,latest,failed=0,renewAt=0;
  function reset(){
    clearTimeout(handshake);clearTimeout(watchdog);watchdog=null;
    const old=link;link=null;active=false;renewAt=0;
    try{old?.close()}catch{}
  }
  function fallback(){
    if(closed||retry)return;
    reset();
    // Resend only the newest unconfirmed sample, with the same sequence.
    // Duplicate delivery must not cause another shot or jump.
    if(ack<sequence&&primary.readyState===1){
      try{primary.send(latest)}catch{}
    }
    retry=setTimeout(open,Math.min(30000,1000*2**Math.min(failed++,5)));
  }
  function open(){
    retry=null;
    if(closed)return;
    if(hidden?.()){deferred=true;return}
    let ws;
    try{ws=link=new Socket(endpoint.replace(/\/ws$/,'/input'))}
    catch{return fallback()}
    handshake=setTimeout(fallback,5000);
    ws.onopen=()=>{if(link===ws)try{ws.send(key)}catch{fallback()}};
    ws.onmessage=({data})=>{
      if(link!==ws||active)return;
      if(data!=='ready')return fallback();
      clearTimeout(handshake);active=true;count=0;
    };
    ws.onerror=ws.onclose=()=>{if(link===ws)fallback()};
  }
  if(!deferred)open();
  return {
    send(input){
      // A creator paused before playing only sends menu heartbeats. Keep them
      // on the primary socket until the first gameplay sample.
      if(deferred&&input[2]!==4){deferred=false;open()}
      latest=JSON.stringify([...input,++sequence]);
      sent?.(sequence,input);
      if(!active||renewAt)return primary.send(latest);
      if(link.readyState!==1||link.bufferedAmount>4096)return fallback();
      try{link.send(latest)}catch{return fallback()}
      // Start a fresh session before the room's limit. Send the next
      // controls directly while the replacement connects, without waiting.
      if(++count===1000)renewAt=sequence;
      watchdog??=setTimeout(fallback,750);
    },
    confirm(n){
      if(!Number.isSafeInteger(n)||n<=ack||n>sequence)return;
      ack=n;
      if(!active)return;
      failed=0;clearTimeout(watchdog);
      if(renewAt&&ack>=renewAt){reset();open();return}
      watchdog=ack<sequence?setTimeout(fallback,750):null;
    },
    close(){closed=true;clearTimeout(retry);reset()}
  };
}

const attemptLimit=4;
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function connectRoom(api,{Socket=WebSocket,nickname,random,color,invite,fixedMap,mapPool,duration,onInvite,onUnavailable,jitter=Math.random}={}){
  let creating=invite==='create';
  // Keep the original single-map handshake compatible with older hosts.
  const selection=mapPool?.length===1?{fixedMap:mapPool[0]}:mapPool?{mapPool}:{fixedMap};
  const code=creating?Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>alphabet[b%32]).join(''):invite;
  let channel,resume,snapshotWork=0,snapshotCount=0,lastSnapshot;
  let socket,closed=false,ready=false,label='CONNECTING',failures=0,fullAttempts=0,timer;
  let previous,last=0,sent=0,suspended=false,retryOnReturn=false;
  function retry(ws,reason){
    if(closed||ws!==socket)return;
    channel?.close();channel=null;
    socket=null;ready=false;label=reason;snapshotWork=snapshotCount=0;lastSnapshot=undefined;
    clearTimeout(timer);
    try{ws?.close()}catch{}
    if(code&&reason!=='RECONNECTING'){
      closed=true;onUnavailable?.(reason);
    }else if(reason==='ALL ARENAS FULL'){
      failures=0;
      // Spread returning clients over time instead of synchronizing a rush.
      timer=setTimeout(open,10000*2**Math.min(fullAttempts++,2)+5000*jitter());
    }else if(++failures>=attemptLimit){
      closed=true;label='ARENA UNAVAILABLE';
      onUnavailable?.();
    }else timer=setTimeout(open,750*2**(failures-1));
  }
  function open(){
    if(closed)return;
    // A background tab can lose its seat when animation frames stop.
    // Don't keep reserving seats or waking empty hosts while it's hidden.
    if((failures||fullAttempts)&&api.hidden?.()){retryOnReturn=true;return}
    let ws;
    try{
      const query='?suit='+api.suit()+(nickname?'&join=1':'')+(resume?'&resume=1':'');
      ws=socket=code?new Socket(endpoint.replace('/ws','/friends')+query+
        '&action='+(creating&&!resume?'create':'join'),'riftburn-'+code):new Socket(endpoint+query)
    }
    catch{return retry(socket,'RECONNECTING')}
    let self,key,resumed,offered=false;
    const timeout=()=>retry(ws,'RECONNECTING');
    timer=setTimeout(timeout,9000);
    ws.onclose=event=>retry(ws,code&&event?.code===4003?'ARENA IDLE':'RECONNECTING');
    ws.onerror=timeout;
    ws.onmessage=({data})=>{
      if(closed||ws!==socket)return;
      const began=performance.now();
      let state;
      try{state=JSON.parse(data)}catch{return timeout()}
      if(state?.full){
        const reason=state.reason==='NO PLAYERS'?'INVITE EXPIRED':
          ['ROOM FULL','RATE LIMITED','ARENA IDLE'].includes(state.reason)?state.reason:'ROOMS BUSY';
        return retry(ws,code?reason:'ALL ARENAS FULL')
      }
      if(!self){
        if(resume&&state?.resume===true&&!offered){
          offered=true;ws.send(resume);return
        }
        if(offered&&state?.resume===false){
          // The old seat was already removed. Follow normal admission.
          resume=null;socket=null;clearTimeout(timer);
          try{ws.close()}catch{}
          open();return
        }
        if(typeof state?.id!=='string'||!state.id)return timeout();
        self=state.id;
        key=state.input;
        resumed=offered&&state.resumed===true;
        resume=typeof state.resume==='string'?state.resume:null;
        if(nickname&&!resumed)ws.send(JSON.stringify({nickname,random,color,impSeats:true,...(creating&&{...selection,duration})}));
        return;
      }
      if(!api.receive(self,state,resumed&&!ready))return;
      // Parsing and reconciliation run between animation callbacks.
      // Count all accepted updates since the last frame, except the join.
      if(ready){
        snapshotWork+=performance.now()-began;
        snapshotCount++
      }
      lastSnapshot=began;
      if(!ready){
        previous=null;last=sent=-Infinity;suspended=false;
        if(typeof key==='string')channel=inputChannel(ws,key,Socket,creating,api.hidden,api.sent);
      }
      if(channel)channel.confirm(state.ack?.[state.p.findIndex(row=>row[1]===self)]);
      ready=true;failures=fullAttempts=0;
      label='';
      if(code&&onInvite){
        const joined=onInvite;onInvite=null;
        joined(code)
      }
      creating=false;
      clearTimeout(timer);timer=setTimeout(timeout,5000);
    };
  }
  open();
  return {
    code,
    get ready(){return ready},
    get status(){return label},
    get attempt(){return Math.min(failures+1,attemptLimit)},
    attemptLimit,nickname,color,
    takeSnapshotWork(timing){
      if(timing){
        timing.updates=snapshotCount;
        if(lastSnapshot!==undefined)timing.updateAgeMs=timing.atMs-lastSnapshot
      }
      const work=snapshotWork;
      snapshotWork=snapshotCount=0;
      return work
    },
    update(time){
      if(retryOnReturn&&!closed&&!api.hidden()){
        retryOnReturn=false;open();return;
      }
      if(!ready||socket.readyState!==1||socket.bufferedAmount>4096)return;
      // Sample rail trigger edges early, without consuming other latched
      // controls on every frame. Leave room for the arena's 15 ms guard.
      // A hidden tab may not get another animation frame to cancel fire.
      if(time-last<50&&!api.hidden()&&
         (time-sent<20||!api.railEdge?.(previous)))return;
      last=time;
      const input=api.controls();
      // Consume taps during death or intermission, but never replay them.
      // A fresh spawn needs its controls even if the keys haven't changed.
      const paused=!!api.paused?.(),inactive=api.suspended?.();
      if(inactive||paused){
        suspended=true;
        // Use 4 in the sprint/dash field for the menu. Both transitions
        // must reach the arena even while normal input is suppressed.
        if(paused===(previous?.[2]===4)&&time-sent<10000)return;
        input[0]=input[1]=input[6]=0;
        input[2]=paused?4:0;
      }
      if(!paused&&api.hidden()){input[0]=input[1]=input[2]=0;input[6]=(input[5]&7)===3?-1:0}
      if(!suspended&&!needsUpdate(input,previous,time-sent))return;
      try{
        if(channel)channel.send(input);else socket.send(JSON.stringify(input));
        previous=input;sent=time;suspended=inactive||paused
      }
      catch{retry(socket,'RECONNECTING')}
    },
    leave(){
      closed=true;ready=false;clearTimeout(timer);channel?.close();socket?.close();
    }
  };
}
