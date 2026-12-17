// The server chooses the room. No device discovery or client-hosted matches.
export const endpoint='wss://riftburn-arena.eng-tiago-silva.workers.dev/ws';

// Preserve the full input sample on every action edge and while tracking a
// target with fire held. Only non-firing camera changes may be coalesced.
function needsUpdate(input,previous,elapsed){
  if(!previous)return true;
  const [forward,strafe,sprint,yaw,pitch,gun,fire,jump]=input;
  if(forward!==previous[0]||strafe!==previous[1]||sprint!==previous[2]||
     gun!==previous[5]||fire!==previous[6]||jump!==previous[7])return true;
  const moving=forward||strafe;
  // The arena stops driving after 850 ms and drops silent sockets after 22 s.
  if(elapsed>=(moving||fire?500:10000))return true;
  if(yaw===previous[3]&&pitch===previous[4])return false;
  if(fire)return true;
  const delta=Math.abs(yaw-previous[3]);
  // Pitch only affects shots. Yaw also steers movement on the server.
  const threshold=moving ? .085 : .20;
  return Math.min(delta,2*Math.PI-delta)>=threshold||elapsed>=(moving?150:250);
}

export function connectRoom(api,{Socket=WebSocket,nickname,random,onUnavailable,jitter=Math.random}={}){
  let socket,closed=false,ready=false,label='CONNECTING',failures=0,fullAttempts=0,timer;
  let previous,last=0,sent=0,suspended=false;
  function retry(ws,reason){
    if(closed||ws!==socket)return;
    socket=null;ready=false;label=reason;
    clearTimeout(timer);
    try{ws?.close()}catch{}
    if(reason==='ALL ARENAS FULL'){
      failures=0;
      // Spread returning clients over time instead of synchronizing a rush.
      timer=setTimeout(open,10000*2**Math.min(fullAttempts++,2)+5000*jitter());
    }else if(++failures>=4){
      closed=true;label='ARENA UNAVAILABLE';
      onUnavailable?.();
    }else timer=setTimeout(open,750*2**(failures-1));
  }
  function open(){
    if(closed)return;
    let ws;
    try{ws=socket=new Socket(endpoint+'?suit='+api.suit()+(nickname?'&join=1':''))}
    catch{return retry(socket,'RECONNECTING')}
    let self;
    const timeout=()=>retry(ws,'RECONNECTING');
    timer=setTimeout(timeout,9000);
    ws.onclose=()=>retry(ws,'RECONNECTING');
    ws.onerror=timeout;
    ws.onmessage=({data})=>{
      if(closed||ws!==socket)return;
      let state;
      try{state=JSON.parse(data)}catch{return timeout()}
      if(state?.full)return retry(ws,'ALL ARENAS FULL');
      if(!self){
        if(typeof state?.id!=='string'||!state.id)return timeout();
        self=state.id;
        if(nickname)ws.send(JSON.stringify({nickname,random}));
        return;
      }
      if(!api.receive(self,state))return;
      if(!ready){previous=null;last=sent=-Infinity;suspended=false}
      ready=true;failures=fullAttempts=0;
      label='';
      clearTimeout(timer);timer=setTimeout(timeout,5000);
    };
  }
  open();
  return {
    get ready(){return ready},
    get status(){return label},
    update(time){
      if(!ready||time-last<50||socket.readyState!==1||socket.bufferedAmount>4096)return;
      last=time;
      const input=api.controls();
      // Consume taps during death or intermission, but never replay them.
      // A fresh spawn needs its controls even if the keys haven't changed.
      const paused=api.suspended?.();
      if(paused){
        suspended=true;
        if(time-sent<10000)return;
        input[0]=input[1]=input[2]=input[6]=0;
      }
      if(api.hidden())input[0]=input[1]=input[2]=input[6]=0;
      if(!suspended&&!needsUpdate(input,previous,time-sent))return;
      try{socket.send(JSON.stringify(input));previous=input;sent=time;suspended=paused}
      catch{retry(socket,'RECONNECTING')}
    },
    leave(){
      closed=true;ready=false;clearTimeout(timer);socket?.close();
    }
  };
}
